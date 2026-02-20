"""Structured logging configuration for the AI NLP Service.

Provides:
- JSON-formatted logs in production
- Pretty console logs in development
- Correlation ID tracking for request tracing
- Performance timing instrumentation
"""

import logging
import sys
from typing import Optional

import structlog
from structlog.contextvars import bind_contextvars, clear_contextvars, get_contextvars

from .config import settings


def configure_logging() -> None:
    """Configure structured logging for the application.

    In production, outputs JSON-formatted logs for easy parsing by log aggregators.
    In development, outputs colorized, human-readable logs.
    """
    # Configure standard library logging
    logging.basicConfig(
        format="%(message)s",
        stream=sys.stdout,
        level=getattr(logging, settings.log_level.upper(), logging.INFO),
    )

    # Shared processors for all environments
    shared_processors = [
        structlog.contextvars.merge_contextvars,
        structlog.stdlib.add_log_level,
        structlog.stdlib.add_logger_name,
        structlog.processors.TimeStamper(fmt="iso"),
        structlog.processors.StackInfoRenderer(),
        structlog.processors.UnicodeDecoder(),
    ]

    if settings.environment == "production":
        # Production: JSON output for log aggregators
        processors = shared_processors + [
            structlog.processors.format_exc_info,
            structlog.processors.JSONRenderer(),
        ]
    else:
        # Development: colorized console output
        processors = shared_processors + [
            structlog.processors.format_exc_info,
            structlog.dev.ConsoleRenderer(
                colors=True,
                exception_formatter=structlog.dev.rich_traceback
                if settings.environment == "development"
                else structlog.dev.plain_traceback,
            ),
        ]

    structlog.configure(
        processors=processors,
        context_class=dict,
        logger_factory=structlog.stdlib.LoggerFactory(),
        wrapper_class=structlog.stdlib.BoundLogger,
        cache_logger_on_first_use=True,
    )


def get_logger(name: Optional[str] = None) -> structlog.stdlib.BoundLogger:
    """Get a structured logger instance.

    Args:
        name: Logger name (usually __name__ of the module)

    Returns:
        Configured structlog logger
    """
    return structlog.get_logger(name)


def bind_correlation_id(correlation_id: str) -> None:
    """Bind a correlation ID to the current context.

    This ID will be included in all subsequent log messages
    until clear_context() is called.

    Args:
        correlation_id: Unique identifier for request tracing
    """
    bind_contextvars(correlation_id=correlation_id)


def bind_tenant_id(tenant_id: str) -> None:
    """Bind a tenant ID to the current context.

    Args:
        tenant_id: Tenant identifier
    """
    bind_contextvars(tenant_id=tenant_id)


def bind_request_context(
    correlation_id: str,
    tenant_id: Optional[str] = None,
    user_id: Optional[str] = None,
    operation: Optional[str] = None,
) -> None:
    """Bind multiple context values at once.

    Args:
        correlation_id: Request correlation ID
        tenant_id: Tenant identifier
        user_id: User identifier
        operation: Operation being performed
    """
    context = {"correlation_id": correlation_id}
    if tenant_id:
        context["tenant_id"] = tenant_id
    if user_id:
        context["user_id"] = user_id
    if operation:
        context["operation"] = operation
    bind_contextvars(**context)


def clear_context() -> None:
    """Clear all context variables.

    Should be called at the end of each request to prevent
    context leakage between requests.
    """
    clear_contextvars()


def get_current_context() -> dict:
    """Get the current logging context.

    Returns:
        Dictionary of current context variables
    """
    return get_contextvars()


class PerformanceLogger:
    """Context manager for logging performance metrics.

    Usage:
        with PerformanceLogger("openai_api_call", {"model": "gpt-4"}) as perf:
            response = await openai.complete(...)
            perf.add_metric("tokens", response.usage.total_tokens)
    """

    def __init__(
        self,
        operation: str,
        extra: Optional[dict] = None,
        logger: Optional[structlog.stdlib.BoundLogger] = None,
    ):
        """Initialize performance logger.

        Args:
            operation: Name of the operation being measured
            extra: Additional context to include in logs
            logger: Logger instance to use (defaults to module logger)
        """
        self.operation = operation
        self.extra = extra or {}
        self.logger = logger or get_logger(__name__)
        self.metrics: dict = {}
        self._start_time: float = 0

    def add_metric(self, name: str, value: float | int | str) -> None:
        """Add a metric to be included in the completion log.

        Args:
            name: Metric name
            value: Metric value
        """
        self.metrics[name] = value

    def __enter__(self) -> "PerformanceLogger":
        import time
        self._start_time = time.perf_counter()
        self.logger.debug(
            "operation_started",
            operation=self.operation,
            **self.extra,
        )
        return self

    def __exit__(self, exc_type, exc_val, exc_tb) -> None:
        import time
        duration_ms = (time.perf_counter() - self._start_time) * 1000

        log_data = {
            "operation": self.operation,
            "duration_ms": round(duration_ms, 2),
            **self.extra,
            **self.metrics,
        }

        if exc_type:
            self.logger.error(
                "operation_failed",
                error_type=exc_type.__name__,
                error_message=str(exc_val),
                **log_data,
            )
        else:
            self.logger.info(
                "operation_completed",
                **log_data,
            )


# Convenience function for one-off performance logging
def log_performance(
    operation: str,
    duration_ms: float,
    success: bool = True,
    extra: Optional[dict] = None,
    logger: Optional[structlog.stdlib.BoundLogger] = None,
) -> None:
    """Log a performance metric.

    Args:
        operation: Name of the operation
        duration_ms: Duration in milliseconds
        success: Whether the operation succeeded
        extra: Additional context
        logger: Logger to use
    """
    log = logger or get_logger(__name__)
    log_data = {
        "operation": operation,
        "duration_ms": round(duration_ms, 2),
        "success": success,
        **(extra or {}),
    }

    if success:
        log.info("operation_completed", **log_data)
    else:
        log.warning("operation_failed", **log_data)
