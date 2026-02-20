"""AI Service for interacting with OpenAI/Anthropic APIs."""
import json
import logging
import asyncio
from typing import Optional, Dict, Any
from openai import AsyncOpenAI
from anthropic import AsyncAnthropic, APIStatusError, APIConnectionError

logger = logging.getLogger(__name__)

from .config import settings
from .models import (
    IntentCategory,
    Sentiment,
    IntentClassificationRequest,
    IntentClassificationResponse,
    SentimentAnalysisRequest,
    SentimentAnalysisResponse,
    EntityExtractionRequest,
    EntityExtractionResponse,
    ExtractedEntity,
    ResponseGenerationRequest,
    ResponseGenerationResponse,
    ConversationSummaryRequest,
    ConversationSummaryResponse,
    FullAnalysisRequest,
    FullAnalysisResponse,
)


# System prompts for different tasks
INTENT_CLASSIFICATION_PROMPT = """You are an AI assistant for a business receptionist system. Analyze the customer message and classify their intent.

Intent Categories and Sub-intents:
- booking.new: Customer wants to schedule a new appointment
- booking.reschedule: Customer wants to change existing appointment
- booking.cancel: Customer wants to cancel appointment
- booking.check_status: Customer asking about their appointment
- info.hours: Asking about business hours
- info.location: Asking about address/directions
- info.services: Asking what services are offered
- info.pricing: Asking about costs/prices
- support.complaint: Customer has a complaint
- support.feedback: Customer giving feedback
- support.technical: Technical issue
- escalation.speak_to_human: Wants to talk to a real person
- escalation.emergency: Urgent/emergency situation
- greeting: Simple greeting/hello
- goodbye: Ending conversation
- unknown: Cannot determine intent

Also extract any entities (dates, times, names, services mentioned).

Respond in JSON format:
{
  "intent": "category.sub_intent",
  "category": "category",
  "confidence": 0.0-1.0,
  "sub_intents": ["other", "intents"],
  "entities": {"date": "...", "time": "...", "service": "...", "name": "..."},
  "requires_human": false
}"""

SENTIMENT_ANALYSIS_PROMPT = """Analyze the sentiment of this customer message. Consider:
- Overall tone (positive, negative, neutral, frustrated)
- Emotional indicators
- Whether this customer might need immediate escalation

Respond in JSON format:
{
  "sentiment": "positive|negative|neutral|frustrated",
  "confidence": 0.0-1.0,
  "emotions": {"satisfaction": 0.0-1.0, "frustration": 0.0-1.0, "urgency": 0.0-1.0},
  "escalation_risk": false
}"""

ENTITY_EXTRACTION_PROMPT = """Extract named entities from this message. Look for:
- Dates (convert to ISO format if possible)
- Times (convert to 24h format)
- Names (person names)
- Services (what service they want)
- Phone numbers
- Email addresses
- Addresses

Respond in JSON format:
{
  "entities": [
    {"type": "date", "value": "original text", "normalized_value": "2024-01-20", "confidence": 0.9},
    {"type": "time", "value": "2pm", "normalized_value": "14:00", "confidence": 0.95}
  ]
}"""


class AIService:
    """Service for AI-powered text analysis and generation."""

    def __init__(self):
        self.openai_client: Optional[AsyncOpenAI] = None
        self.anthropic_client: Optional[AsyncAnthropic] = None
        self._init_clients()

    def _init_clients(self):
        """Initialize AI clients based on available API keys."""
        if settings.openai_api_key:
            self.openai_client = AsyncOpenAI(api_key=settings.openai_api_key)
        if settings.anthropic_api_key:
            self.anthropic_client = AsyncAnthropic(api_key=settings.anthropic_api_key)

    async def _call_openai_with_retry(
        self,
        system_prompt: str,
        user_message: str,
        temperature: float = 0.3,
    ) -> str:
        """Call OpenAI API with retry logic for transient errors."""
        if not self.openai_client:
            raise ValueError("OpenAI API key not configured")

        last_error = None
        for attempt in range(3):
            try:
                response = await self.openai_client.chat.completions.create(
                    model=settings.openai_model,
                    messages=[
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": user_message},
                    ],
                    temperature=temperature,
                    response_format={"type": "json_object"},
                )
                return response.choices[0].message.content or "{}"
            except Exception as e:
                last_error = e
                error_str = str(e).lower()
                # Retry on transient errors (500, 502, 503, 504, rate limits)
                if any(code in error_str for code in ["500", "502", "503", "504", "rate", "overloaded"]):
                    wait_time = (2 ** attempt) + 1  # Exponential backoff
                    logger.warning(f"OpenAI API error (attempt {attempt + 1}/3): {e}. Retrying in {wait_time}s...")
                    await asyncio.sleep(wait_time)
                    continue
                # Don't retry on auth errors or bad requests
                raise
        raise last_error or Exception("OpenAI API call failed after retries")

    async def _call_openai(
        self,
        system_prompt: str,
        user_message: str,
        temperature: float = 0.3,
    ) -> str:
        """Call OpenAI API."""
        return await self._call_openai_with_retry(system_prompt, user_message, temperature)

    async def _call_anthropic_with_retry(
        self,
        system_prompt: str,
        user_message: str,
        temperature: float = 0.3,
    ) -> str:
        """Call Anthropic API with retry logic for transient errors."""
        if not self.anthropic_client:
            raise ValueError("Anthropic API key not configured")

        last_error = None
        for attempt in range(3):
            try:
                response = await self.anthropic_client.messages.create(
                    model=settings.anthropic_model,
                    max_tokens=1024,
                    system=system_prompt,
                    messages=[{"role": "user", "content": user_message}],
                    temperature=temperature,
                )
                return response.content[0].text if response.content else "{}"
            except APIStatusError as e:
                last_error = e
                # Retry on 500, 502, 503, 504, 529 (overloaded)
                if e.status_code in (500, 502, 503, 504, 529):
                    wait_time = (2 ** attempt) + 1  # Exponential backoff
                    logger.warning(f"Anthropic API error (attempt {attempt + 1}/3): {e.status_code} - {e.message}. Retrying in {wait_time}s...")
                    await asyncio.sleep(wait_time)
                    continue
                # Don't retry on auth errors (401), bad requests (400), or rate limits without header
                raise
            except APIConnectionError as e:
                last_error = e
                wait_time = (2 ** attempt) + 1
                logger.warning(f"Anthropic connection error (attempt {attempt + 1}/3): {e}. Retrying in {wait_time}s...")
                await asyncio.sleep(wait_time)
                continue
            except Exception as e:
                last_error = e
                error_str = str(e).lower()
                # Generic retry for known transient patterns
                if any(pattern in error_str for pattern in ["internal server error", "overloaded", "temporarily unavailable"]):
                    wait_time = (2 ** attempt) + 1
                    logger.warning(f"Anthropic API error (attempt {attempt + 1}/3): {e}. Retrying in {wait_time}s...")
                    await asyncio.sleep(wait_time)
                    continue
                raise
        raise last_error or Exception("Anthropic API call failed after retries")

    async def _call_anthropic(
        self,
        system_prompt: str,
        user_message: str,
        temperature: float = 0.3,
    ) -> str:
        """Call Anthropic API."""
        return await self._call_anthropic_with_retry(system_prompt, user_message, temperature)

    async def _call_ai(
        self,
        system_prompt: str,
        user_message: str,
        temperature: float = 0.3,
    ) -> Dict[str, Any]:
        """Call the configured AI provider and parse JSON response."""
        provider = settings.ai_provider
        try:
            if provider == "anthropic" and self.anthropic_client:
                result = await self._call_anthropic(system_prompt, user_message, temperature)
            elif self.openai_client:
                result = await self._call_openai(system_prompt, user_message, temperature)
            else:
                logger.warning("No AI provider configured, using mock response")
                return self._mock_response(system_prompt)

            return json.loads(result)
        except json.JSONDecodeError as e:
            logger.warning(f"Failed to parse AI response as JSON: {e}")
            return self._mock_response(system_prompt)
        except Exception as e:
            logger.error(f"AI call failed after retries ({provider}): {e}", exc_info=True)
            return self._mock_response(system_prompt)

    def _mock_response(self, prompt_type: str) -> Dict[str, Any]:
        """Return mock response when AI is not available."""
        if "intent" in prompt_type.lower():
            return {
                "intent": "unknown",
                "category": "unknown",
                "confidence": 0.5,
                "sub_intents": [],
                "entities": {},
                "requires_human": False,
            }
        elif "sentiment" in prompt_type.lower():
            return {
                "sentiment": "neutral",
                "confidence": 0.5,
                "emotions": {},
                "escalation_risk": False,
            }
        elif "entity" in prompt_type.lower():
            return {"entities": []}
        return {}

    async def classify_intent(
        self, request: IntentClassificationRequest
    ) -> IntentClassificationResponse:
        """Classify the intent of a customer message."""
        context_str = ""
        if request.context:
            context_str = f"\n\nConversation context: {json.dumps(request.context)}"

        user_message = f"Customer message: {request.text}{context_str}"
        result = await self._call_ai(INTENT_CLASSIFICATION_PROMPT, user_message)

        # Parse category from intent string
        category_str = result.get("category", result.get("intent", "unknown").split(".")[0])
        try:
            category = IntentCategory(category_str)
        except ValueError:
            category = IntentCategory.UNKNOWN

        return IntentClassificationResponse(
            intent=result.get("intent", "unknown"),
            category=category,
            confidence=result.get("confidence", 0.5),
            sub_intents=result.get("sub_intents"),
            entities=result.get("entities"),
            requires_human=result.get("requires_human", False),
        )

    async def analyze_sentiment(
        self, request: SentimentAnalysisRequest
    ) -> SentimentAnalysisResponse:
        """Analyze sentiment of customer message."""
        result = await self._call_ai(
            SENTIMENT_ANALYSIS_PROMPT,
            f"Message: {request.text}",
        )

        try:
            sentiment = Sentiment(result.get("sentiment", "neutral"))
        except ValueError:
            sentiment = Sentiment.NEUTRAL

        return SentimentAnalysisResponse(
            sentiment=sentiment,
            confidence=result.get("confidence", 0.5),
            emotions=result.get("emotions"),
            escalation_risk=result.get("escalation_risk", False),
        )

    async def extract_entities(
        self, request: EntityExtractionRequest
    ) -> EntityExtractionResponse:
        """Extract entities from customer message."""
        prompt = ENTITY_EXTRACTION_PROMPT
        if request.entity_types:
            prompt += f"\n\nFocus on these entity types: {', '.join(request.entity_types)}"

        result = await self._call_ai(prompt, f"Message: {request.text}")

        entities = []
        raw_entities = {}

        for entity in result.get("entities", []):
            entities.append(
                ExtractedEntity(
                    type=entity.get("type", "unknown"),
                    value=entity.get("value", ""),
                    normalized_value=entity.get("normalized_value"),
                    confidence=entity.get("confidence", 0.5),
                )
            )
            raw_entities[entity.get("type", "unknown")] = entity.get(
                "normalized_value", entity.get("value", "")
            )

        return EntityExtractionResponse(entities=entities, raw_entities=raw_entities)

    async def generate_response(
        self, request: ResponseGenerationRequest
    ) -> ResponseGenerationResponse:
        """Generate an AI response based on intent and context."""
        system_prompt = f"""You are a friendly, professional AI receptionist. Generate a helpful response.

Tone: {request.tone}
Intent detected: {request.intent}

Guidelines:
- Be concise but helpful
- If booking, confirm details
- If asking for info, provide it clearly
- If frustrated, be empathetic
- Never make up information
- If unsure, offer to connect with a human

{f"Knowledge context: {request.knowledge_context}" if request.knowledge_context else ""}

Respond in JSON:
{{"response": "your response text", "suggested_actions": ["action1"], "requires_confirmation": false, "twiml_hint": null}}"""

        user_message = f"Context: {json.dumps(request.context)}"
        if request.customer_context:
            user_message += f"\nCustomer history: {json.dumps(request.customer_context)}"

        result = await self._call_ai(system_prompt, user_message, temperature=0.7)

        return ResponseGenerationResponse(
            response=result.get(
                "response",
                "I'm sorry, I couldn't process that. Would you like to speak with someone?",
            ),
            suggested_actions=result.get("suggested_actions"),
            requires_confirmation=result.get("requires_confirmation", False),
            twiml_hint=result.get("twiml_hint"),
        )

    async def summarize_conversation(
        self, request: ConversationSummaryRequest
    ) -> ConversationSummaryResponse:
        """Summarize a conversation transcript."""
        system_prompt = """Summarize this conversation between a customer and AI receptionist.

Extract:
- Brief summary (1-2 sentences)
- Key points discussed
- Any action items
- Customer's overall sentiment
- Whether follow-up is needed

Respond in JSON:
{
  "summary": "...",
  "key_points": ["point1", "point2"],
  "action_items": ["action1"],
  "customer_sentiment": "positive|negative|neutral|frustrated",
  "needs_follow_up": false,
  "follow_up_reason": null,
  "tags": ["booking", "new-customer"]
}"""

        result = await self._call_ai(system_prompt, f"Transcript:\n{request.transcript}")

        try:
            sentiment = Sentiment(result.get("customer_sentiment", "neutral"))
        except ValueError:
            sentiment = Sentiment.NEUTRAL

        return ConversationSummaryResponse(
            summary=result.get("summary", "Conversation summary unavailable"),
            key_points=result.get("key_points", []),
            action_items=result.get("action_items", []),
            customer_sentiment=sentiment,
            needs_follow_up=result.get("needs_follow_up", False),
            follow_up_reason=result.get("follow_up_reason"),
            tags=result.get("tags", []),
        )

    async def full_analysis(
        self, request: FullAnalysisRequest
    ) -> FullAnalysisResponse:
        """Perform complete analysis of a customer message."""
        # Run intent, sentiment, and entity extraction in parallel
        intent_req = IntentClassificationRequest(
            text=request.text,
            tenant_id=request.tenant_id,
            context=request.context,
        )
        sentiment_req = SentimentAnalysisRequest(
            text=request.text,
            tenant_id=request.tenant_id,
        )
        entity_req = EntityExtractionRequest(
            text=request.text,
            tenant_id=request.tenant_id,
        )

        intent_result = await self.classify_intent(intent_req)
        sentiment_result = await self.analyze_sentiment(sentiment_req)
        entity_result = await self.extract_entities(entity_req)

        response_result = None
        if request.generate_response:
            response_req = ResponseGenerationRequest(
                intent=intent_result.intent,
                context=request.context or {},
                tenant_id=request.tenant_id,
            )
            response_result = await self.generate_response(response_req)

        return FullAnalysisResponse(
            intent=intent_result,
            sentiment=sentiment_result,
            entities=entity_result,
            suggested_response=response_result,
        )


# Singleton instance
ai_service = AIService()
