"""Pydantic models for request/response schemas."""
from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any
from enum import Enum


# ==================== ENUMS ====================

class IntentCategory(str, Enum):
    """High-level intent categories."""
    BOOKING = "booking"
    INFO = "info"
    SUPPORT = "support"
    ESCALATION = "escalation"
    GREETING = "greeting"
    GOODBYE = "goodbye"
    UNKNOWN = "unknown"


class Sentiment(str, Enum):
    """Sentiment categories."""
    POSITIVE = "positive"
    NEGATIVE = "negative"
    NEUTRAL = "neutral"
    FRUSTRATED = "frustrated"


# ==================== INTENT CLASSIFICATION ====================

class IntentClassificationRequest(BaseModel):
    """Request for intent classification."""
    text: str = Field(..., description="Customer's message text")
    tenant_id: str = Field(..., description="Tenant UUID")
    context: Optional[Dict[str, Any]] = Field(
        default=None,
        description="Additional context (conversation history, customer info)"
    )
    language: str = Field(default="en", description="Language code")


class IntentClassificationResponse(BaseModel):
    """Response from intent classification."""
    intent: str = Field(..., description="Primary intent (e.g., booking.new)")
    category: IntentCategory = Field(..., description="Intent category")
    confidence: float = Field(..., ge=0, le=1, description="Confidence score")
    sub_intents: Optional[List[str]] = Field(
        default=None,
        description="Secondary intents detected"
    )
    entities: Optional[Dict[str, Any]] = Field(
        default=None,
        description="Extracted entities (dates, times, names, etc.)"
    )
    requires_human: bool = Field(
        default=False,
        description="Whether this needs human escalation"
    )


# ==================== SENTIMENT ANALYSIS ====================

class SentimentAnalysisRequest(BaseModel):
    """Request for sentiment analysis."""
    text: str = Field(..., description="Text to analyze")
    tenant_id: str = Field(..., description="Tenant UUID")


class SentimentAnalysisResponse(BaseModel):
    """Response from sentiment analysis."""
    sentiment: Sentiment = Field(..., description="Overall sentiment")
    confidence: float = Field(..., ge=0, le=1, description="Confidence score")
    emotions: Optional[Dict[str, float]] = Field(
        default=None,
        description="Detected emotions with scores"
    )
    escalation_risk: bool = Field(
        default=False,
        description="High risk of needing escalation"
    )


# ==================== ENTITY EXTRACTION ====================

class EntityExtractionRequest(BaseModel):
    """Request for entity extraction."""
    text: str = Field(..., description="Text to extract entities from")
    tenant_id: str = Field(..., description="Tenant UUID")
    entity_types: Optional[List[str]] = Field(
        default=None,
        description="Specific entity types to extract"
    )


class ExtractedEntity(BaseModel):
    """A single extracted entity."""
    type: str = Field(..., description="Entity type (date, time, name, etc.)")
    value: str = Field(..., description="Extracted value")
    normalized_value: Optional[str] = Field(
        default=None,
        description="Normalized value (e.g., ISO date format)"
    )
    confidence: float = Field(..., ge=0, le=1)


class EntityExtractionResponse(BaseModel):
    """Response from entity extraction."""
    entities: List[ExtractedEntity] = Field(
        default_factory=list,
        description="List of extracted entities"
    )
    raw_entities: Dict[str, Any] = Field(
        default_factory=dict,
        description="Entities as key-value pairs"
    )


# ==================== RESPONSE GENERATION ====================

class ResponseGenerationRequest(BaseModel):
    """Request for AI response generation."""
    intent: str = Field(..., description="Detected intent")
    context: Dict[str, Any] = Field(..., description="Conversation context")
    tenant_id: str = Field(..., description="Tenant UUID")
    customer_context: Optional[Dict[str, Any]] = Field(
        default=None,
        description="Customer history and preferences"
    )
    knowledge_context: Optional[str] = Field(
        default=None,
        description="Relevant knowledge base content"
    )
    tone: str = Field(default="professional", description="Response tone")


class ResponseGenerationResponse(BaseModel):
    """Response from AI response generation."""
    response: str = Field(..., description="Generated response text")
    suggested_actions: Optional[List[str]] = Field(
        default=None,
        description="Suggested next actions"
    )
    requires_confirmation: bool = Field(
        default=False,
        description="Whether action needs user confirmation"
    )
    twiml_hint: Optional[str] = Field(
        default=None,
        description="Hint for TwiML generation (e.g., gather digits)"
    )


# ==================== CONVERSATION SUMMARY ====================

class ConversationSummaryRequest(BaseModel):
    """Request for conversation summarization."""
    transcript: str = Field(..., description="Full conversation transcript")
    tenant_id: str = Field(..., description="Tenant UUID")
    include_action_items: bool = Field(default=True)


class ConversationSummaryResponse(BaseModel):
    """Response from conversation summarization."""
    summary: str = Field(..., description="Brief summary")
    key_points: List[str] = Field(default_factory=list)
    action_items: List[str] = Field(default_factory=list)
    customer_sentiment: Sentiment = Field(default=Sentiment.NEUTRAL)
    needs_follow_up: bool = Field(default=False)
    follow_up_reason: Optional[str] = Field(default=None)
    tags: List[str] = Field(default_factory=list)


# ==================== FULL ANALYSIS ====================

class FullAnalysisRequest(BaseModel):
    """Request for complete message analysis (intent + sentiment + entities)."""
    text: str = Field(..., description="Customer's message")
    tenant_id: str = Field(..., description="Tenant UUID")
    context: Optional[Dict[str, Any]] = Field(default=None)
    generate_response: bool = Field(
        default=True,
        description="Also generate a response"
    )


class FullAnalysisResponse(BaseModel):
    """Complete analysis of a customer message."""
    intent: IntentClassificationResponse
    sentiment: SentimentAnalysisResponse
    entities: EntityExtractionResponse
    suggested_response: Optional[ResponseGenerationResponse] = None
