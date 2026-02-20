"""Circuit breaker implementation for AI provider resilience.

Provides:
- Per-provider circuit breakers
- Configurable failure thresholds
- Automatic recovery with half-open state
- Prometheus metrics integration
- Fallback handling
"""

import asyncio
import time
from enum import Enum
from typing import Any, Callable, Optional, TypeVar, Awaitable
from functools import wraps

from .logging_config import get_logger
from .metrics import (
    update_circuit_breaker_state,
    CIRCUIT_BREAKER_TRIPS_TOTAL,
    CIRCUIT_BREAKER_FAILURES_TOTAL,
)

logger = get_logger(__name__)

T = TypeVar("T")


class CircuitState(Enum):
    """Circuit breaker states."""
    CLOSED = "closed"       # Normal operation
    OPEN = "open"           # Failing, rejecting requests
    HALF_OPEN = "half_open" # Testing recovery


class CircuitBreakerError(Exception):
    """Raised when circuit breaker is open."""

    def __init__(self, provider: str, retry_after: float):
        self.provider = provider
        self.retry_after = retry_after
        super().__init__(
            f"Circuit breaker open for {provider}. "
            f"Retry after {retry_after:.1f} seconds."
        )


class CircuitBreaker:
    """Circuit breaker for external service calls.

    Implements the circuit breaker pattern to prevent cascading failures
    when external services are unavailable.

    States:
    - CLOSED: Normal operation. Failures are counted.
    - OPEN: Service is unavailable. Requests fail fast.
    - HALF_OPEN: Testing if service recovered. Limited requests allowed.
    """

    def __init__(
        self,
        name: str,
        failure_threshold: int = 5,
        success_threshold: int = 2,
        reset_timeout: float = 60.0,
        half_open_max_calls: int = 3,
    ):
        """Initialize circuit breaker.

        Args:
            name: Identifier for this circuit breaker (e.g., provider name)
            failure_threshold: Failures needed to open circuit
            success_threshold: Successes in half-open state to close circuit
            reset_timeout: Seconds before attempting recovery
            half_open_max_calls: Max concurrent calls in half-open state
        """
        self.name = name
        self.failure_threshold = failure_threshold
        self.success_threshold = success_threshold
        self.reset_timeout = reset_timeout
        self.half_open_max_calls = half_open_max_calls

        self._state = CircuitState.CLOSED
        self._failure_count = 0
        self._success_count = 0
        self._last_failure_time: Optional[float] = None
        self._half_open_calls = 0
        self._lock = asyncio.Lock()

        # Initialize metrics
        update_circuit_breaker_state(name, self._state.value)

    @property
    def state(self) -> CircuitState:
        """Get current circuit state, checking for auto-recovery."""
        if self._state == CircuitState.OPEN:
            if self._should_attempt_recovery():
                self._transition_to_half_open()
        return self._state

    def _should_attempt_recovery(self) -> bool:
        """Check if enough time has passed to attempt recovery."""
        if self._last_failure_time is None:
            return False
        return time.time() - self._last_failure_time >= self.reset_timeout

    def _transition_to_half_open(self) -> None:
        """Transition to half-open state."""
        self._state = CircuitState.HALF_OPEN
        self._half_open_calls = 0
        self._success_count = 0
        update_circuit_breaker_state(self.name, self._state.value)
        logger.info(
            "circuit_breaker_half_open",
            provider=self.name,
        )

    def _transition_to_open(self) -> None:
        """Transition to open state."""
        self._state = CircuitState.OPEN
        self._last_failure_time = time.time()
        update_circuit_breaker_state(self.name, self._state.value)
        CIRCUIT_BREAKER_TRIPS_TOTAL.labels(provider=self.name).inc()
        logger.warning(
            "circuit_breaker_opened",
            provider=self.name,
            failures=self._failure_count,
        )

    def _transition_to_closed(self) -> None:
        """Transition to closed state."""
        self._state = CircuitState.CLOSED
        self._failure_count = 0
        self._success_count = 0
        self._half_open_calls = 0
        update_circuit_breaker_state(self.name, self._state.value)
        logger.info(
            "circuit_breaker_closed",
            provider=self.name,
        )

    def record_success(self) -> None:
        """Record a successful call."""
        if self._state == CircuitState.HALF_OPEN:
            self._success_count += 1
            if self._success_count >= self.success_threshold:
                self._transition_to_closed()
        elif self._state == CircuitState.CLOSED:
            # Reset failure count on success
            self._failure_count = 0

    def record_failure(self) -> None:
        """Record a failed call."""
        CIRCUIT_BREAKER_FAILURES_TOTAL.labels(provider=self.name).inc()

        if self._state == CircuitState.HALF_OPEN:
            # Any failure in half-open state reopens the circuit
            self._transition_to_open()
        elif self._state == CircuitState.CLOSED:
            self._failure_count += 1
            if self._failure_count >= self.failure_threshold:
                self._transition_to_open()

    async def can_execute(self) -> bool:
        """Check if a call can be executed.

        Returns:
            True if call is allowed, False otherwise.

        Raises:
            CircuitBreakerError: If circuit is open.
        """
        async with self._lock:
            state = self.state

            if state == CircuitState.CLOSED:
                return True

            if state == CircuitState.OPEN:
                retry_after = (
                    self.reset_timeout
                    - (time.time() - (self._last_failure_time or 0))
                )
                raise CircuitBreakerError(self.name, max(0, retry_after))

            if state == CircuitState.HALF_OPEN:
                if self._half_open_calls >= self.half_open_max_calls:
                    raise CircuitBreakerError(self.name, 1.0)
                self._half_open_calls += 1
                return True

            return False

    async def execute(
        self,
        func: Callable[..., Awaitable[T]],
        *args: Any,
        **kwargs: Any,
    ) -> T:
        """Execute a function through the circuit breaker.

        Args:
            func: Async function to execute
            *args: Positional arguments for func
            **kwargs: Keyword arguments for func

        Returns:
            Result of func

        Raises:
            CircuitBreakerError: If circuit is open
            Exception: Any exception from func
        """
        await self.can_execute()

        try:
            result = await func(*args, **kwargs)
            self.record_success()
            return result
        except Exception as e:
            self.record_failure()
            raise

    def get_status(self) -> dict:
        """Get current circuit breaker status.

        Returns:
            Status dictionary
        """
        return {
            "name": self.name,
            "state": self.state.value,
            "failure_count": self._failure_count,
            "success_count": self._success_count,
            "failure_threshold": self.failure_threshold,
            "success_threshold": self.success_threshold,
            "reset_timeout": self.reset_timeout,
            "time_since_last_failure": (
                time.time() - self._last_failure_time
                if self._last_failure_time
                else None
            ),
        }


# Provider-specific circuit breakers
openai_breaker = CircuitBreaker(
    name="openai",
    failure_threshold=5,
    reset_timeout=60.0,
)

anthropic_breaker = CircuitBreaker(
    name="anthropic",
    failure_threshold=5,
    reset_timeout=60.0,
)

cohere_breaker = CircuitBreaker(
    name="cohere",
    failure_threshold=5,
    reset_timeout=60.0,
)


def get_circuit_breaker(provider: str) -> CircuitBreaker:
    """Get circuit breaker for a provider.

    Args:
        provider: Provider name

    Returns:
        CircuitBreaker instance
    """
    breakers = {
        "openai": openai_breaker,
        "anthropic": anthropic_breaker,
        "cohere": cohere_breaker,
    }
    return breakers.get(provider.lower(), openai_breaker)


def with_circuit_breaker(
    provider: str,
    fallback: Optional[Callable[..., Awaitable[T]]] = None,
) -> Callable:
    """Decorator to wrap async functions with circuit breaker.

    Args:
        provider: Provider name for circuit breaker
        fallback: Optional fallback function when circuit is open

    Returns:
        Decorator function
    """
    def decorator(func: Callable[..., Awaitable[T]]) -> Callable[..., Awaitable[T]]:
        @wraps(func)
        async def wrapper(*args: Any, **kwargs: Any) -> T:
            breaker = get_circuit_breaker(provider)
            try:
                return await breaker.execute(func, *args, **kwargs)
            except CircuitBreakerError:
                if fallback:
                    logger.warning(
                        "circuit_breaker_fallback",
                        provider=provider,
                        function=func.__name__,
                    )
                    return await fallback(*args, **kwargs)
                raise
        return wrapper
    return decorator


def get_all_circuit_breaker_status() -> dict:
    """Get status of all circuit breakers.

    Returns:
        Dictionary of circuit breaker statuses
    """
    return {
        "openai": openai_breaker.get_status(),
        "anthropic": anthropic_breaker.get_status(),
        "cohere": cohere_breaker.get_status(),
    }
