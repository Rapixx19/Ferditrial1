"""
VECTERAI AI/NLP Service
FastAPI application for intent classification, sentiment analysis, and response generation.
"""

import uuid
from fastapi import FastAPI, HTTPException, Depends, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from contextlib import asynccontextmanager
import httpx
import structlog

from slowapi import Limiter
from slowapi.util import get_remote_address
from slowapi.errors import RateLimitExceeded

from prometheus_fastapi_instrumentator import Instrumentator

from .config import settings
from .logging_config import (
    configure_logging,
    get_logger,
    bind_request_context,
    clear_context,
    PerformanceLogger,
)
from .metrics import (
    initialize_metrics,
    HTTP_REQUESTS_TOTAL,
    TENANT_REQUESTS_TOTAL,
)
from .cache import get_cache
from .circuit_breaker import get_all_circuit_breaker_status
from .models import (
    IntentClassificationRequest,
    IntentClassificationResponse,
    SentimentAnalysisRequest,
    SentimentAnalysisResponse,
    EntityExtractionRequest,
    EntityExtractionResponse,
    ResponseGenerationRequest,
    ResponseGenerationResponse,
    ConversationSummaryRequest,
    ConversationSummaryResponse,
    FullAnalysisRequest,
    FullAnalysisResponse,
)
from .ai_service import ai_service


# Configure structured logging
configure_logging()
logger = get_logger(__name__)


# ==================== RATE LIMITER ====================

limiter = Limiter(
    key_func=get_remote_address,
    enabled=settings.rate_limit_enabled,
)
rate_limit_string = f"{settings.rate_limit_requests}/{settings.rate_limit_window}seconds"


# ==================== API KEY AUTH ====================

async def verify_api_key(request: Request):
    """Verify the X-API-Key header against the configured key.

    In production, authentication is mandatory.
    In development, skips auth if no key is configured.
    """
    # In production, API key is always required
    if settings.is_production():
        api_key = request.headers.get("X-API-Key")
        if api_key != settings.ai_nlp_api_key:
            logger.warning(
                "authentication_failed",
                ip=get_remote_address(request),
                path=request.url.path,
            )
            raise HTTPException(
                status_code=401,
                detail="Invalid or missing API key",
            )
        return

    # In development, skip auth if no key configured
    if not settings.ai_nlp_api_key:
        return

    api_key = request.headers.get("X-API-Key")
    if api_key != settings.ai_nlp_api_key:
        raise HTTPException(
            status_code=401,
            detail="Invalid or missing API key",
        )


# ==================== INPUT VALIDATION ====================

def validate_text_input(text: str, max_length: int = None) -> str:
    """Validate and sanitize text input.

    Args:
        text: Input text to validate
        max_length: Maximum allowed length (defaults to config value)

    Returns:
        Validated text

    Raises:
        HTTPException: If validation fails
    """
    max_len = max_length or settings.max_text_length

    if not text or not text.strip():
        raise HTTPException(
            status_code=400,
            detail="Text input cannot be empty",
        )

    if len(text) > max_len:
        raise HTTPException(
            status_code=400,
            detail=f"Text exceeds maximum length of {max_len} characters",
        )

    return text.strip()


# ==================== APP SETUP ====================

@asynccontextmanager
async def lifespan(app: FastAPI):
    """Startup and shutdown events."""
    # Startup
    initialize_metrics(settings.version, settings.environment)
    logger.info(
        "service_starting",
        service=settings.service_name,
        port=settings.port,
        environment=settings.environment,
        ai_provider=settings.ai_provider,
        openai_configured=bool(settings.openai_api_key),
        anthropic_configured=bool(settings.anthropic_api_key),
        auth_enabled=bool(settings.ai_nlp_api_key) or settings.is_production(),
        cache_enabled=settings.cache_enabled,
        metrics_enabled=settings.metrics_enabled,
    )
    yield
    # Shutdown
    logger.info("service_shutting_down", service=settings.service_name)


app = FastAPI(
    title="VECTERAI AI/NLP Service",
    description="AI-powered intent classification, sentiment analysis, and response generation",
    version=settings.version,
    lifespan=lifespan,
)

app.state.limiter = limiter


# ==================== MIDDLEWARE ====================

@app.middleware("http")
async def logging_middleware(request: Request, call_next):
    """Add correlation ID and log all requests."""
    # Get or generate correlation ID
    correlation_id = request.headers.get("X-Correlation-ID", str(uuid.uuid4()))
    tenant_id = request.headers.get("X-Tenant-ID")

    # Bind context for all logs in this request
    bind_request_context(
        correlation_id=correlation_id,
        tenant_id=tenant_id,
        operation=request.url.path,
    )

    # Log request start
    logger.info(
        "request_started",
        method=request.method,
        path=request.url.path,
        client_ip=get_remote_address(request),
    )

    # Track tenant requests
    if tenant_id:
        TENANT_REQUESTS_TOTAL.labels(
            tenant_id=tenant_id,
            operation=request.url.path,
        ).inc()

    try:
        response = await call_next(request)

        # Log request completion
        logger.info(
            "request_completed",
            method=request.method,
            path=request.url.path,
            status_code=response.status_code,
        )

        # Track HTTP metrics
        HTTP_REQUESTS_TOTAL.labels(
            method=request.method,
            endpoint=request.url.path,
            status_code=response.status_code,
        ).inc()

        # Add correlation ID to response headers
        response.headers["X-Correlation-ID"] = correlation_id

        return response

    except Exception as e:
        logger.error(
            "request_failed",
            method=request.method,
            path=request.url.path,
            error=str(e),
            error_type=type(e).__name__,
        )
        raise

    finally:
        clear_context()


@app.exception_handler(RateLimitExceeded)
async def rate_limit_exceeded_handler(request: Request, exc: RateLimitExceeded):
    logger.warning(
        "rate_limit_exceeded",
        client_ip=get_remote_address(request),
        path=request.url.path,
    )
    return JSONResponse(
        status_code=429,
        content={"detail": "Rate limit exceeded. Please try again later."},
    )


# CORS middleware (use configured origins)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.get_allowed_origins_list(),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Prometheus metrics instrumentation
if settings.metrics_enabled:
    Instrumentator().instrument(app).expose(app, endpoint=settings.metrics_endpoint)


# ==================== HEALTH CHECK ====================

@app.get("/health")
async def health_check():
    """Health check endpoint with circuit breaker status."""
    cache = get_cache()
    circuit_breakers = get_all_circuit_breaker_status()

    return {
        "status": "healthy",
        "service": settings.service_name,
        "version": settings.version,
        "environment": settings.environment,
        "ai_provider": settings.ai_provider,
        "openai_configured": bool(settings.openai_api_key),
        "anthropic_configured": bool(settings.anthropic_api_key),
        "cache": {
            "enabled": settings.cache_enabled,
            "available": cache.is_available(),
            "type": "redis" if cache.redis else "local",
        },
        "circuit_breakers": circuit_breakers,
    }


@app.get("/health/live")
async def liveness_check():
    """Kubernetes liveness probe."""
    return {"status": "alive"}


@app.get("/health/ready")
async def readiness_check():
    """Kubernetes readiness probe."""
    # Check if at least one AI provider is configured
    has_ai_provider = bool(settings.openai_api_key) or bool(settings.anthropic_api_key)

    if not has_ai_provider and settings.is_production():
        return JSONResponse(
            status_code=503,
            content={"status": "not_ready", "reason": "No AI provider configured"},
        )

    return {"status": "ready"}


# ==================== INTENT CLASSIFICATION ====================

@app.post(
    "/ai/classify-intent",
    response_model=IntentClassificationResponse,
    dependencies=[Depends(verify_api_key)],
)
@limiter.limit(rate_limit_string)
async def classify_intent(request: IntentClassificationRequest, req: Request):
    """Classify customer intent from text."""
    validate_text_input(request.text)

    with PerformanceLogger("classify_intent", {"tenant_id": request.tenant_id}):
        try:
            return await ai_service.classify_intent(request)
        except Exception as e:
            logger.error("classify_intent_failed", error=str(e))
            raise HTTPException(status_code=500, detail=str(e))


# ==================== SENTIMENT ANALYSIS ====================

@app.post(
    "/ai/analyze-sentiment",
    response_model=SentimentAnalysisResponse,
    dependencies=[Depends(verify_api_key)],
)
@limiter.limit(rate_limit_string)
async def analyze_sentiment(request: SentimentAnalysisRequest, req: Request):
    """Analyze sentiment of customer text."""
    validate_text_input(request.text)

    with PerformanceLogger("analyze_sentiment", {"tenant_id": request.tenant_id}):
        try:
            return await ai_service.analyze_sentiment(request)
        except Exception as e:
            logger.error("analyze_sentiment_failed", error=str(e))
            raise HTTPException(status_code=500, detail=str(e))


# ==================== ENTITY EXTRACTION ====================

@app.post(
    "/ai/extract-entities",
    response_model=EntityExtractionResponse,
    dependencies=[Depends(verify_api_key)],
)
@limiter.limit(rate_limit_string)
async def extract_entities(request: EntityExtractionRequest, req: Request):
    """Extract named entities (dates, times, services, names) from text."""
    validate_text_input(request.text)

    with PerformanceLogger("extract_entities", {"tenant_id": request.tenant_id}):
        try:
            return await ai_service.extract_entities(request)
        except Exception as e:
            logger.error("extract_entities_failed", error=str(e))
            raise HTTPException(status_code=500, detail=str(e))


# ==================== RESPONSE GENERATION ====================

@app.post(
    "/ai/generate-response",
    response_model=ResponseGenerationResponse,
    dependencies=[Depends(verify_api_key)],
)
@limiter.limit(rate_limit_string)
async def generate_response(request: ResponseGenerationRequest, req: Request):
    """Generate AI response based on intent and context."""
    with PerformanceLogger("generate_response", {"tenant_id": request.tenant_id}):
        try:
            return await ai_service.generate_response(request)
        except Exception as e:
            logger.error("generate_response_failed", error=str(e))
            raise HTTPException(status_code=500, detail=str(e))


# ==================== CONVERSATION SUMMARIZATION ====================

@app.post(
    "/ai/summarize-conversation",
    response_model=ConversationSummaryResponse,
    dependencies=[Depends(verify_api_key)],
)
@limiter.limit(rate_limit_string)
async def summarize_conversation(request: ConversationSummaryRequest, req: Request):
    """Generate summary of a conversation transcript."""
    validate_text_input(request.transcript)

    with PerformanceLogger("summarize_conversation", {"tenant_id": request.tenant_id}):
        try:
            return await ai_service.summarize_conversation(request)
        except Exception as e:
            logger.error("summarize_conversation_failed", error=str(e))
            raise HTTPException(status_code=500, detail=str(e))


# ==================== FULL ANALYSIS ====================

@app.post(
    "/ai/analyze",
    response_model=FullAnalysisResponse,
    dependencies=[Depends(verify_api_key)],
)
@limiter.limit(rate_limit_string)
async def full_analysis(request: FullAnalysisRequest, req: Request):
    """
    Perform complete analysis of a customer message.

    Combines intent classification, sentiment analysis, entity extraction,
    and optionally generates a response - all in one call.
    """
    validate_text_input(request.text)

    with PerformanceLogger("full_analysis", {"tenant_id": request.tenant_id}):
        try:
            return await ai_service.full_analysis(request)
        except Exception as e:
            logger.error("full_analysis_failed", error=str(e))
            raise HTTPException(status_code=500, detail=str(e))


# ==================== KNOWLEDGE CONTEXT HELPER ====================

@app.get("/ai/knowledge-context/{tenant_id}", dependencies=[Depends(verify_api_key)])
@limiter.limit(rate_limit_string)
async def get_knowledge_context(tenant_id: str, query: str, request: Request):
    """Fetch relevant knowledge context from Knowledge Service."""
    validate_text_input(query)

    with PerformanceLogger("get_knowledge_context", {"tenant_id": tenant_id}):
        try:
            async with httpx.AsyncClient() as client:
                response = await client.get(
                    f"{settings.knowledge_service_url}/api/documents/context/{tenant_id}",
                    params={"q": query},
                    timeout=10.0,
                )
                if response.status_code == 200:
                    return response.json()
                raise HTTPException(
                    status_code=response.status_code,
                    detail="Knowledge service unavailable",
                )
        except HTTPException:
            raise
        except Exception as e:
            logger.error("get_knowledge_context_failed", error=str(e))
            raise HTTPException(status_code=500, detail=str(e))


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        "src.main:app",
        host=settings.host,
        port=settings.port,
        reload=settings.debug,
    )
