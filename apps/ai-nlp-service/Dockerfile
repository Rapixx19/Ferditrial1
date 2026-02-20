# =============================================================================
# VECTERAI AI/NLP Service - Production Dockerfile
# =============================================================================
# Multi-stage build for optimized production image
# - Stage 1: Build dependencies and create virtual environment
# - Stage 2: Production runtime (minimal footprint)
# =============================================================================

# -----------------------------------------------------------------------------
# Stage 1: Builder
# -----------------------------------------------------------------------------
FROM python:3.11-slim AS builder

# Install build dependencies
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    curl \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Copy requirements and install dependencies
COPY apps/ai-nlp-service/requirements.txt ./requirements.txt

# Create virtual environment and install dependencies
RUN python -m venv /opt/venv
ENV PATH="/opt/venv/bin:$PATH"
RUN pip install --no-cache-dir --upgrade pip && \
    pip install --no-cache-dir -r requirements.txt

# -----------------------------------------------------------------------------
# Stage 2: Production Runtime
# -----------------------------------------------------------------------------
FROM python:3.11-slim AS runner

# Add labels for image metadata
LABEL org.opencontainers.image.title="VECTERAI AI/NLP Service"
LABEL org.opencontainers.image.description="FastAPI AI/NLP Service for VECTERAI Platform"
LABEL org.opencontainers.image.vendor="VECTERAI"
LABEL org.opencontainers.image.source="https://github.com/vecterai/vecterai"

# Install runtime dependencies
RUN apt-get update && apt-get install -y --no-install-recommends \
    curl \
    dumb-init \
    && rm -rf /var/lib/apt/lists/* \
    && apt-get clean

# Create non-root user for security
RUN groupadd --system --gid 1001 python \
    && useradd --system --uid 1001 --gid python fastapi

WORKDIR /app

# Set production environment
ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1
ENV PYTHONFAULTHANDLER=1
ENV PATH="/opt/venv/bin:$PATH"
ENV PORT=3005
ENV HOST=0.0.0.0

# Copy virtual environment from builder
COPY --from=builder --chown=fastapi:python /opt/venv /opt/venv

# Copy application source
COPY --chown=fastapi:python apps/ai-nlp-service/src ./src
COPY --chown=fastapi:python apps/ai-nlp-service/pytest.ini ./pytest.ini

# Switch to non-root user
USER fastapi

# Expose the service port
EXPOSE 3005

# Health check endpoint
HEALTHCHECK --interval=30s --timeout=10s --start-period=20s --retries=3 \
    CMD curl -f http://localhost:3005/health || exit 1

# Use dumb-init to handle signals properly
ENTRYPOINT ["dumb-init", "--"]

# Start the application with uvicorn
CMD ["python", "-m", "uvicorn", "src.main:app", "--host", "0.0.0.0", "--port", "3005", "--workers", "2"]
