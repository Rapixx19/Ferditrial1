"""Configuration settings for AI/NLP Service.

Provides:
- Environment-based configuration
- Strict validation for production settings
- Sensible defaults for development
"""

from pydantic_settings import BaseSettings
from pydantic import Field, field_validator, model_validator
from typing import Optional


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""

    # Service settings
    service_name: str = "ai-nlp-service"
    environment: str = "development"
    debug: bool = True
    log_level: str = "INFO"
    version: str = "1.0.0"

    # Server settings
    host: str = "0.0.0.0"
    port: int = 3005

    # CORS settings (restrictive by default)
    allowed_origins: str = "http://localhost:3000,http://localhost:3001"

    # AI Provider Settings
    openai_api_key: Optional[str] = None
    anthropic_api_key: Optional[str] = None

    # Default AI provider: "openai" or "anthropic"
    ai_provider: str = "openai"

    # OpenAI model settings
    openai_model: str = "gpt-4o-mini"
    openai_embedding_model: str = "text-embedding-3-small"

    # Anthropic model settings
    anthropic_model: str = "claude-3-haiku-20240307"

    # Redis settings for caching
    redis_url: Optional[str] = "redis://localhost:6379"

    # Knowledge service URL for context retrieval
    knowledge_service_url: str = "http://localhost:3004"

    # Rate limiting
    rate_limit_enabled: bool = True
    rate_limit_requests: int = 100
    rate_limit_window: int = 60  # seconds

    # API key authentication (required in production)
    ai_nlp_api_key: Optional[str] = Field(
        default=None,
        description="API key for authenticating requests. Required in production.",
    )

    # Input validation limits
    max_text_length: int = Field(
        default=10000,
        ge=100,
        le=100000,
        description="Maximum allowed text length for AI operations",
    )
    max_context_length: int = Field(
        default=5000,
        ge=100,
        le=50000,
        description="Maximum allowed context length",
    )

    # Cache settings
    cache_enabled: bool = True
    cache_default_ttl: int = Field(
        default=3600,
        ge=60,
        description="Default cache TTL in seconds",
    )
    cache_max_items: int = Field(
        default=1000,
        ge=100,
        le=100000,
        description="Maximum items in local cache",
    )

    # Circuit breaker settings
    circuit_breaker_enabled: bool = True
    circuit_breaker_failure_threshold: int = Field(
        default=5,
        ge=1,
        le=100,
        description="Failures before opening circuit",
    )
    circuit_breaker_reset_timeout: int = Field(
        default=60,
        ge=10,
        le=600,
        description="Seconds before attempting recovery",
    )

    # Metrics settings
    metrics_enabled: bool = True
    metrics_endpoint: str = "/metrics"

    @field_validator("environment")
    @classmethod
    def validate_environment(cls, v: str) -> str:
        """Validate environment is a known value."""
        allowed = {"development", "staging", "production", "test"}
        if v.lower() not in allowed:
            raise ValueError(f"environment must be one of {allowed}")
        return v.lower()

    @field_validator("ai_provider")
    @classmethod
    def validate_ai_provider(cls, v: str) -> str:
        """Validate AI provider is supported."""
        allowed = {"openai", "anthropic"}
        if v.lower() not in allowed:
            raise ValueError(f"ai_provider must be one of {allowed}")
        return v.lower()

    @field_validator("log_level")
    @classmethod
    def validate_log_level(cls, v: str) -> str:
        """Validate log level."""
        allowed = {"DEBUG", "INFO", "WARNING", "ERROR", "CRITICAL"}
        if v.upper() not in allowed:
            raise ValueError(f"log_level must be one of {allowed}")
        return v.upper()

    @model_validator(mode="after")
    def validate_production_settings(self) -> "Settings":
        """Ensure required settings are present in production."""
        if self.environment == "production":
            # API key required in production (minimum 32 characters)
            if not self.ai_nlp_api_key or len(self.ai_nlp_api_key) < 32:
                raise ValueError(
                    "ai_nlp_api_key is required in production "
                    "(minimum 32 characters)"
                )

            # At least one AI provider key required
            if not self.openai_api_key and not self.anthropic_api_key:
                raise ValueError(
                    "At least one AI provider API key "
                    "(openai_api_key or anthropic_api_key) is required in production"
                )

            # Ensure debug is off in production
            if self.debug:
                raise ValueError("debug must be False in production")

        return self

    def get_allowed_origins_list(self) -> list[str]:
        """Get CORS allowed origins as a list."""
        return [origin.strip() for origin in self.allowed_origins.split(",")]

    def is_production(self) -> bool:
        """Check if running in production environment."""
        return self.environment == "production"

    def get_ai_api_key(self) -> Optional[str]:
        """Get the API key for the configured AI provider."""
        if self.ai_provider == "openai":
            return self.openai_api_key
        elif self.ai_provider == "anthropic":
            return self.anthropic_api_key
        return None

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"
        extra = "ignore"


settings = Settings()
