"""Prometheus metrics for the AI NLP Service.

Provides comprehensive observability for:
- Request counts and latencies
- AI provider performance
- Circuit breaker states
- Cache hit/miss rates
- Token usage tracking
"""

from prometheus_client import Counter, Histogram, Gauge, Summary, Info

# =============================================================================
# Application Info
# =============================================================================

APP_INFO = Info(
    "ai_nlp_service",
    "AI NLP Service application information",
)

# =============================================================================
# Request Metrics
# =============================================================================

# Total requests by endpoint and status
HTTP_REQUESTS_TOTAL = Counter(
    "http_requests_total",
    "Total HTTP requests",
    ["method", "endpoint", "status_code"],
)

# Request latency histogram (in seconds)
HTTP_REQUEST_DURATION_SECONDS = Histogram(
    "http_request_duration_seconds",
    "HTTP request latency in seconds",
    ["method", "endpoint"],
    buckets=[0.01, 0.05, 0.1, 0.25, 0.5, 1.0, 2.5, 5.0, 10.0],
)

# Active requests gauge
HTTP_REQUESTS_IN_PROGRESS = Gauge(
    "http_requests_in_progress",
    "Number of HTTP requests currently being processed",
    ["method", "endpoint"],
)

# =============================================================================
# AI Provider Metrics
# =============================================================================

# AI requests by operation and provider
AI_REQUESTS_TOTAL = Counter(
    "ai_requests_total",
    "Total AI provider API requests",
    ["operation", "provider", "status"],
)

# AI request latency
AI_REQUEST_DURATION_SECONDS = Histogram(
    "ai_request_duration_seconds",
    "AI provider API request latency in seconds",
    ["operation", "provider"],
    buckets=[0.1, 0.25, 0.5, 1.0, 2.0, 5.0, 10.0, 30.0, 60.0],
)

# Token usage by provider and operation
AI_TOKENS_USED = Counter(
    "ai_tokens_used_total",
    "Total tokens used in AI operations",
    ["provider", "operation", "token_type"],  # token_type: input, output, total
)

# AI operation costs (estimated)
AI_OPERATION_COST_DOLLARS = Counter(
    "ai_operation_cost_dollars_total",
    "Estimated cost of AI operations in dollars",
    ["provider", "operation"],
)

# =============================================================================
# Circuit Breaker Metrics
# =============================================================================

# Circuit breaker state (0=closed, 1=open, 2=half-open)
CIRCUIT_BREAKER_STATE = Gauge(
    "circuit_breaker_state",
    "Circuit breaker state (0=closed, 1=open, 2=half-open)",
    ["provider"],
)

# Circuit breaker trips
CIRCUIT_BREAKER_TRIPS_TOTAL = Counter(
    "circuit_breaker_trips_total",
    "Total number of times circuit breaker has tripped",
    ["provider"],
)

# Circuit breaker failures
CIRCUIT_BREAKER_FAILURES_TOTAL = Counter(
    "circuit_breaker_failures_total",
    "Total failures tracked by circuit breaker",
    ["provider"],
)

# =============================================================================
# Cache Metrics
# =============================================================================

# Cache operations
CACHE_OPERATIONS_TOTAL = Counter(
    "cache_operations_total",
    "Total cache operations",
    ["operation", "result"],  # operation: get, set, delete; result: hit, miss, success, error
)

# Cache latency
CACHE_OPERATION_DURATION_SECONDS = Histogram(
    "cache_operation_duration_seconds",
    "Cache operation latency in seconds",
    ["operation"],
    buckets=[0.001, 0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5],
)

# Cached items count
CACHE_ITEMS_COUNT = Gauge(
    "cache_items_count",
    "Number of items currently in cache",
    ["cache_type"],
)

# =============================================================================
# Intent Classification Metrics
# =============================================================================

# Intent classification results
INTENT_CLASSIFICATION_TOTAL = Counter(
    "intent_classification_total",
    "Total intent classifications",
    ["intent", "category"],
)

# Intent classification confidence scores
INTENT_CONFIDENCE_SCORE = Summary(
    "intent_confidence_score",
    "Intent classification confidence scores",
    ["category"],
)

# Human escalation requests
HUMAN_ESCALATION_REQUESTS_TOTAL = Counter(
    "human_escalation_requests_total",
    "Total requests flagged for human escalation",
    ["reason"],
)

# =============================================================================
# Sentiment Analysis Metrics
# =============================================================================

# Sentiment analysis results
SENTIMENT_ANALYSIS_TOTAL = Counter(
    "sentiment_analysis_total",
    "Total sentiment analyses",
    ["sentiment"],
)

# Escalation risk detections
ESCALATION_RISK_TOTAL = Counter(
    "escalation_risk_total",
    "Total high escalation risk detections",
)

# =============================================================================
# Error Metrics
# =============================================================================

# Application errors
ERRORS_TOTAL = Counter(
    "errors_total",
    "Total application errors",
    ["error_type", "operation"],
)

# Provider errors (rate limiting, auth, etc.)
PROVIDER_ERRORS_TOTAL = Counter(
    "provider_errors_total",
    "Total provider-specific errors",
    ["provider", "error_type"],
)

# =============================================================================
# Tenant Metrics
# =============================================================================

# Requests per tenant
TENANT_REQUESTS_TOTAL = Counter(
    "tenant_requests_total",
    "Total requests per tenant",
    ["tenant_id", "operation"],
)

# =============================================================================
# Helper Functions
# =============================================================================


def record_ai_request(
    operation: str,
    provider: str,
    status: str,
    duration_seconds: float,
    input_tokens: int = 0,
    output_tokens: int = 0,
) -> None:
    """Record metrics for an AI provider request.

    Args:
        operation: Type of AI operation (e.g., "intent_classification")
        provider: AI provider name (e.g., "openai", "anthropic")
        status: Request status ("success", "error", "timeout")
        duration_seconds: Request duration
        input_tokens: Number of input tokens used
        output_tokens: Number of output tokens generated
    """
    AI_REQUESTS_TOTAL.labels(
        operation=operation,
        provider=provider,
        status=status,
    ).inc()

    AI_REQUEST_DURATION_SECONDS.labels(
        operation=operation,
        provider=provider,
    ).observe(duration_seconds)

    if input_tokens > 0:
        AI_TOKENS_USED.labels(
            provider=provider,
            operation=operation,
            token_type="input",
        ).inc(input_tokens)

    if output_tokens > 0:
        AI_TOKENS_USED.labels(
            provider=provider,
            operation=operation,
            token_type="output",
        ).inc(output_tokens)

    total_tokens = input_tokens + output_tokens
    if total_tokens > 0:
        AI_TOKENS_USED.labels(
            provider=provider,
            operation=operation,
            token_type="total",
        ).inc(total_tokens)


def record_cache_operation(
    operation: str,
    result: str,
    duration_seconds: float,
) -> None:
    """Record cache operation metrics.

    Args:
        operation: Cache operation (get, set, delete)
        result: Operation result (hit, miss, success, error)
        duration_seconds: Operation duration
    """
    CACHE_OPERATIONS_TOTAL.labels(
        operation=operation,
        result=result,
    ).inc()

    CACHE_OPERATION_DURATION_SECONDS.labels(
        operation=operation,
    ).observe(duration_seconds)


def update_circuit_breaker_state(provider: str, state: str) -> None:
    """Update circuit breaker state metric.

    Args:
        provider: Provider name
        state: Circuit breaker state ("closed", "open", "half_open")
    """
    state_map = {"closed": 0, "open": 1, "half_open": 2}
    CIRCUIT_BREAKER_STATE.labels(provider=provider).set(
        state_map.get(state, 0)
    )


def record_intent_classification(
    intent: str,
    category: str,
    confidence: float,
    requires_human: bool,
) -> None:
    """Record intent classification metrics.

    Args:
        intent: Detected intent
        category: Intent category
        confidence: Confidence score (0-1)
        requires_human: Whether human escalation is required
    """
    INTENT_CLASSIFICATION_TOTAL.labels(
        intent=intent,
        category=category,
    ).inc()

    INTENT_CONFIDENCE_SCORE.labels(
        category=category,
    ).observe(confidence)

    if requires_human:
        HUMAN_ESCALATION_REQUESTS_TOTAL.labels(
            reason="low_confidence" if confidence < 0.5 else "intent_escalation",
        ).inc()


def record_sentiment_analysis(
    sentiment: str,
    escalation_risk: bool,
) -> None:
    """Record sentiment analysis metrics.

    Args:
        sentiment: Detected sentiment
        escalation_risk: Whether escalation risk is high
    """
    SENTIMENT_ANALYSIS_TOTAL.labels(sentiment=sentiment).inc()

    if escalation_risk:
        ESCALATION_RISK_TOTAL.inc()


def initialize_metrics(version: str, environment: str) -> None:
    """Initialize application info metrics.

    Args:
        version: Application version
        environment: Deployment environment
    """
    APP_INFO.info({
        "version": version,
        "environment": environment,
    })
