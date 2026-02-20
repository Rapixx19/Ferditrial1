"""
Comprehensive tests for the AI/NLP Service.
Tests cover all endpoints, AI service methods, and mock AI provider responses.
"""
import os

# Set test environment BEFORE importing the app
os.environ["ENVIRONMENT"] = "test"
os.environ["RATE_LIMIT_ENABLED"] = "false"
os.environ["CACHE_ENABLED"] = "false"
os.environ["CIRCUIT_BREAKER_ENABLED"] = "false"
os.environ["METRICS_ENABLED"] = "false"

import pytest
from unittest.mock import AsyncMock, patch, MagicMock
from fastapi.testclient import TestClient
import json

from .main import app
from .ai_service import AIService, ai_service
from .models import (
    IntentCategory,
    Sentiment,
    IntentClassificationRequest,
    SentimentAnalysisRequest,
    EntityExtractionRequest,
    ResponseGenerationRequest,
    ConversationSummaryRequest,
    FullAnalysisRequest,
)


# =============================================================================
# Test Client Setup
# =============================================================================

@pytest.fixture
def client():
    """Create a test client for the FastAPI app."""
    return TestClient(app)


@pytest.fixture
def mock_openai_response():
    """Factory for mock OpenAI responses."""
    def _create(content: dict):
        mock_response = MagicMock()
        mock_response.choices = [MagicMock()]
        mock_response.choices[0].message.content = json.dumps(content)
        return mock_response
    return _create


@pytest.fixture
def mock_anthropic_response():
    """Factory for mock Anthropic responses."""
    def _create(content: dict):
        mock_response = MagicMock()
        mock_response.content = [MagicMock()]
        mock_response.content[0].text = json.dumps(content)
        return mock_response
    return _create


# =============================================================================
# Health Check Tests
# =============================================================================

class TestHealthCheck:
    """Tests for the health check endpoint."""

    def test_health_check_returns_healthy(self, client):
        """Test that health check returns healthy status."""
        response = client.get("/health")
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "healthy"
        assert data["service"] == "ai-nlp-service"
        assert "ai_provider" in data
        assert "openai_configured" in data
        assert "anthropic_configured" in data


# =============================================================================
# Intent Classification Tests
# =============================================================================

class TestIntentClassification:
    """Tests for the intent classification endpoint."""

    def test_classify_booking_intent(self, client, mock_openai_response):
        """Test classification of booking intent."""
        mock_result = {
            "intent": "booking.new",
            "category": "booking",
            "confidence": 0.95,
            "sub_intents": [],
            "entities": {"date": "2024-02-15", "time": "14:00"},
            "requires_human": False,
        }

        with patch.object(
            ai_service, "_call_ai", new_callable=AsyncMock
        ) as mock_call:
            mock_call.return_value = mock_result

            response = client.post(
                "/ai/classify-intent",
                json={
                    "text": "I'd like to book an appointment for next Tuesday at 2pm",
                    "tenant_id": "test-tenant-123",
                }
            )

            assert response.status_code == 200
            data = response.json()
            assert data["intent"] == "booking.new"
            assert data["category"] == "booking"
            assert data["confidence"] >= 0.5

    def test_classify_info_intent(self, client):
        """Test classification of info intent."""
        mock_result = {
            "intent": "info.hours",
            "category": "info",
            "confidence": 0.92,
            "sub_intents": [],
            "entities": {},
            "requires_human": False,
        }

        with patch.object(
            ai_service, "_call_ai", new_callable=AsyncMock
        ) as mock_call:
            mock_call.return_value = mock_result

            response = client.post(
                "/ai/classify-intent",
                json={
                    "text": "What are your business hours?",
                    "tenant_id": "test-tenant-123",
                }
            )

            assert response.status_code == 200
            data = response.json()
            assert data["category"] == "info"

    def test_classify_escalation_intent(self, client):
        """Test classification of escalation intent."""
        mock_result = {
            "intent": "escalation.speak_to_human",
            "category": "escalation",
            "confidence": 0.98,
            "sub_intents": [],
            "entities": {},
            "requires_human": True,
        }

        with patch.object(
            ai_service, "_call_ai", new_callable=AsyncMock
        ) as mock_call:
            mock_call.return_value = mock_result

            response = client.post(
                "/ai/classify-intent",
                json={
                    "text": "I want to speak to a real person right now!",
                    "tenant_id": "test-tenant-123",
                }
            )

            assert response.status_code == 200
            data = response.json()
            assert data["requires_human"] is True

    def test_classify_with_context(self, client):
        """Test intent classification with conversation context."""
        mock_result = {
            "intent": "booking.reschedule",
            "category": "booking",
            "confidence": 0.88,
            "sub_intents": [],
            "entities": {},
            "requires_human": False,
        }

        with patch.object(
            ai_service, "_call_ai", new_callable=AsyncMock
        ) as mock_call:
            mock_call.return_value = mock_result

            response = client.post(
                "/ai/classify-intent",
                json={
                    "text": "Can we make it Thursday instead?",
                    "tenant_id": "test-tenant-123",
                    "context": {
                        "previous_messages": ["I have an appointment on Tuesday"],
                        "customer_id": "cust-456",
                    },
                }
            )

            assert response.status_code == 200
            data = response.json()
            assert data["intent"] == "booking.reschedule"


# =============================================================================
# Sentiment Analysis Tests
# =============================================================================

class TestSentimentAnalysis:
    """Tests for the sentiment analysis endpoint."""

    def test_analyze_positive_sentiment(self, client):
        """Test analysis of positive sentiment."""
        mock_result = {
            "sentiment": "positive",
            "confidence": 0.91,
            "emotions": {"satisfaction": 0.85, "frustration": 0.05, "urgency": 0.1},
            "escalation_risk": False,
        }

        with patch.object(
            ai_service, "_call_ai", new_callable=AsyncMock
        ) as mock_call:
            mock_call.return_value = mock_result

            response = client.post(
                "/ai/analyze-sentiment",
                json={
                    "text": "Thank you so much! You've been very helpful!",
                    "tenant_id": "test-tenant-123",
                }
            )

            assert response.status_code == 200
            data = response.json()
            assert data["sentiment"] == "positive"
            assert data["escalation_risk"] is False

    def test_analyze_frustrated_sentiment(self, client):
        """Test analysis of frustrated sentiment with escalation risk."""
        mock_result = {
            "sentiment": "frustrated",
            "confidence": 0.94,
            "emotions": {"satisfaction": 0.0, "frustration": 0.95, "urgency": 0.8},
            "escalation_risk": True,
        }

        with patch.object(
            ai_service, "_call_ai", new_callable=AsyncMock
        ) as mock_call:
            mock_call.return_value = mock_result

            response = client.post(
                "/ai/analyze-sentiment",
                json={
                    "text": "This is ridiculous! I've been waiting for hours!",
                    "tenant_id": "test-tenant-123",
                }
            )

            assert response.status_code == 200
            data = response.json()
            assert data["sentiment"] == "frustrated"
            assert data["escalation_risk"] is True

    def test_analyze_neutral_sentiment(self, client):
        """Test analysis of neutral sentiment."""
        mock_result = {
            "sentiment": "neutral",
            "confidence": 0.85,
            "emotions": {},
            "escalation_risk": False,
        }

        with patch.object(
            ai_service, "_call_ai", new_callable=AsyncMock
        ) as mock_call:
            mock_call.return_value = mock_result

            response = client.post(
                "/ai/analyze-sentiment",
                json={
                    "text": "I need to check my appointment status.",
                    "tenant_id": "test-tenant-123",
                }
            )

            assert response.status_code == 200
            data = response.json()
            assert data["sentiment"] == "neutral"


# =============================================================================
# Entity Extraction Tests
# =============================================================================

class TestEntityExtraction:
    """Tests for the entity extraction endpoint."""

    def test_extract_date_and_time_entities(self, client):
        """Test extraction of date and time entities."""
        mock_result = {
            "entities": [
                {"type": "date", "value": "next Tuesday", "normalized_value": "2024-02-20", "confidence": 0.92},
                {"type": "time", "value": "2pm", "normalized_value": "14:00", "confidence": 0.95},
            ]
        }

        with patch.object(
            ai_service, "_call_ai", new_callable=AsyncMock
        ) as mock_call:
            mock_call.return_value = mock_result

            response = client.post(
                "/ai/extract-entities",
                json={
                    "text": "I want to book for next Tuesday at 2pm",
                    "tenant_id": "test-tenant-123",
                }
            )

            assert response.status_code == 200
            data = response.json()
            assert len(data["entities"]) == 2
            assert data["raw_entities"]["date"] == "2024-02-20"
            assert data["raw_entities"]["time"] == "14:00"

    def test_extract_name_and_service_entities(self, client):
        """Test extraction of name and service entities."""
        mock_result = {
            "entities": [
                {"type": "name", "value": "John Smith", "normalized_value": "John Smith", "confidence": 0.88},
                {"type": "service", "value": "haircut", "normalized_value": "haircut", "confidence": 0.91},
            ]
        }

        with patch.object(
            ai_service, "_call_ai", new_callable=AsyncMock
        ) as mock_call:
            mock_call.return_value = mock_result

            response = client.post(
                "/ai/extract-entities",
                json={
                    "text": "This is John Smith, I'd like a haircut please",
                    "tenant_id": "test-tenant-123",
                }
            )

            assert response.status_code == 200
            data = response.json()
            assert "John Smith" in data["raw_entities"].values()

    def test_extract_with_entity_type_filter(self, client):
        """Test extraction with specific entity type filter."""
        mock_result = {
            "entities": [
                {"type": "date", "value": "tomorrow", "normalized_value": "2024-02-16", "confidence": 0.9},
            ]
        }

        with patch.object(
            ai_service, "_call_ai", new_callable=AsyncMock
        ) as mock_call:
            mock_call.return_value = mock_result

            response = client.post(
                "/ai/extract-entities",
                json={
                    "text": "Can I come in tomorrow around noon?",
                    "tenant_id": "test-tenant-123",
                    "entity_types": ["date"],
                }
            )

            assert response.status_code == 200
            data = response.json()
            assert all(e["type"] == "date" for e in data["entities"])


# =============================================================================
# Response Generation Tests
# =============================================================================

class TestResponseGeneration:
    """Tests for the response generation endpoint."""

    def test_generate_booking_response(self, client):
        """Test generation of booking confirmation response."""
        mock_result = {
            "response": "I'd be happy to help you book an appointment. I have availability on Tuesday at 2pm. Would you like me to confirm that for you?",
            "suggested_actions": ["confirm_booking", "offer_alternatives"],
            "requires_confirmation": True,
            "twiml_hint": None,
        }

        with patch.object(
            ai_service, "_call_ai", new_callable=AsyncMock
        ) as mock_call:
            mock_call.return_value = mock_result

            response = client.post(
                "/ai/generate-response",
                json={
                    "intent": "booking.new",
                    "context": {
                        "customer_message": "I want to book an appointment",
                        "available_slots": ["Tuesday 2pm", "Wednesday 10am"],
                    },
                    "tenant_id": "test-tenant-123",
                }
            )

            assert response.status_code == 200
            data = response.json()
            assert "appointment" in data["response"].lower()
            assert data["requires_confirmation"] is True

    def test_generate_info_response(self, client):
        """Test generation of informational response."""
        mock_result = {
            "response": "Our business hours are Monday to Friday, 9am to 6pm, and Saturday 10am to 4pm. We're closed on Sundays.",
            "suggested_actions": [],
            "requires_confirmation": False,
            "twiml_hint": None,
        }

        with patch.object(
            ai_service, "_call_ai", new_callable=AsyncMock
        ) as mock_call:
            mock_call.return_value = mock_result

            response = client.post(
                "/ai/generate-response",
                json={
                    "intent": "info.hours",
                    "context": {"customer_message": "What are your hours?"},
                    "tenant_id": "test-tenant-123",
                    "knowledge_context": "Hours: Mon-Fri 9am-6pm, Sat 10am-4pm, Sun closed",
                }
            )

            assert response.status_code == 200
            data = response.json()
            assert "hours" in data["response"].lower()


# =============================================================================
# Conversation Summary Tests
# =============================================================================

class TestConversationSummary:
    """Tests for the conversation summarization endpoint."""

    def test_summarize_booking_conversation(self, client):
        """Test summarization of a booking conversation."""
        mock_result = {
            "summary": "Customer successfully booked a haircut appointment for Tuesday at 2pm.",
            "key_points": ["New customer", "Haircut service requested", "Tuesday 2pm confirmed"],
            "action_items": ["Send confirmation email", "Add to calendar"],
            "customer_sentiment": "positive",
            "needs_follow_up": False,
            "follow_up_reason": None,
            "tags": ["booking", "new-customer", "haircut"],
        }

        with patch.object(
            ai_service, "_call_ai", new_callable=AsyncMock
        ) as mock_call:
            mock_call.return_value = mock_result

            transcript = """
            Customer: Hi, I'd like to book a haircut
            AI: I'd be happy to help. When would you like to come in?
            Customer: How about Tuesday at 2pm?
            AI: Tuesday at 2pm works. I've booked that for you.
            Customer: Thank you!
            """

            response = client.post(
                "/ai/summarize-conversation",
                json={
                    "transcript": transcript,
                    "tenant_id": "test-tenant-123",
                }
            )

            assert response.status_code == 200
            data = response.json()
            assert "haircut" in data["summary"].lower() or "booking" in data["summary"].lower()
            assert data["customer_sentiment"] == "positive"
            assert len(data["key_points"]) > 0

    def test_summarize_with_follow_up_needed(self, client):
        """Test summarization identifying follow-up needed."""
        mock_result = {
            "summary": "Customer inquired about pricing but did not book. Follow-up recommended.",
            "key_points": ["Pricing inquiry", "No booking made", "Customer seemed hesitant"],
            "action_items": ["Send pricing brochure", "Follow up in 2 days"],
            "customer_sentiment": "neutral",
            "needs_follow_up": True,
            "follow_up_reason": "Customer was interested but did not commit",
            "tags": ["inquiry", "pricing", "potential-lead"],
        }

        with patch.object(
            ai_service, "_call_ai", new_callable=AsyncMock
        ) as mock_call:
            mock_call.return_value = mock_result

            response = client.post(
                "/ai/summarize-conversation",
                json={
                    "transcript": "Customer: How much is a haircut?\nAI: Our haircuts start at $30.\nCustomer: I'll think about it.",
                    "tenant_id": "test-tenant-123",
                }
            )

            assert response.status_code == 200
            data = response.json()
            assert data["needs_follow_up"] is True
            assert data["follow_up_reason"] is not None


# =============================================================================
# Full Analysis Tests
# =============================================================================

class TestFullAnalysis:
    """Tests for the full analysis endpoint."""

    def test_full_analysis_with_response_generation(self, client):
        """Test full analysis including response generation."""
        intent_result = {
            "intent": "booking.new",
            "category": "booking",
            "confidence": 0.95,
            "sub_intents": [],
            "entities": {},
            "requires_human": False,
        }
        sentiment_result = {
            "sentiment": "positive",
            "confidence": 0.88,
            "emotions": {},
            "escalation_risk": False,
        }
        entity_result = {
            "entities": [
                {"type": "date", "value": "tomorrow", "normalized_value": "2024-02-16", "confidence": 0.9}
            ]
        }
        response_result = {
            "response": "I'd be happy to help you book for tomorrow!",
            "suggested_actions": [],
            "requires_confirmation": True,
            "twiml_hint": None,
        }

        # Mock each AI call in sequence
        with patch.object(ai_service, "_call_ai", new_callable=AsyncMock) as mock_call:
            mock_call.side_effect = [intent_result, sentiment_result, entity_result, response_result]

            response = client.post(
                "/ai/analyze",
                json={
                    "text": "I'd like to book an appointment for tomorrow",
                    "tenant_id": "test-tenant-123",
                    "generate_response": True,
                }
            )

            assert response.status_code == 200
            data = response.json()
            assert "intent" in data
            assert "sentiment" in data
            assert "entities" in data
            assert "suggested_response" in data
            assert data["intent"]["category"] == "booking"

    def test_full_analysis_without_response_generation(self, client):
        """Test full analysis without response generation."""
        intent_result = {
            "intent": "info.hours",
            "category": "info",
            "confidence": 0.92,
            "sub_intents": [],
            "entities": {},
            "requires_human": False,
        }
        sentiment_result = {
            "sentiment": "neutral",
            "confidence": 0.85,
            "emotions": {},
            "escalation_risk": False,
        }
        entity_result = {"entities": []}

        with patch.object(ai_service, "_call_ai", new_callable=AsyncMock) as mock_call:
            mock_call.side_effect = [intent_result, sentiment_result, entity_result]

            response = client.post(
                "/ai/analyze",
                json={
                    "text": "What time do you open?",
                    "tenant_id": "test-tenant-123",
                    "generate_response": False,
                }
            )

            assert response.status_code == 200
            data = response.json()
            assert data["suggested_response"] is None


# =============================================================================
# AIService Unit Tests
# =============================================================================

class TestAIServiceUnit:
    """Unit tests for the AIService class."""

    @pytest.mark.asyncio
    async def test_mock_response_for_intent(self):
        """Test mock response generation for intent classification."""
        service = AIService()
        result = service._mock_response("intent classification")

        assert "intent" in result
        assert "category" in result
        assert "confidence" in result
        assert result["intent"] == "unknown"

    @pytest.mark.asyncio
    async def test_mock_response_for_sentiment(self):
        """Test mock response generation for sentiment analysis."""
        service = AIService()
        result = service._mock_response("sentiment analysis")

        assert "sentiment" in result
        assert "confidence" in result
        assert result["sentiment"] == "neutral"

    @pytest.mark.asyncio
    async def test_mock_response_for_entity(self):
        """Test mock response generation for entity extraction."""
        service = AIService()
        result = service._mock_response("entity extraction")

        assert "entities" in result
        assert isinstance(result["entities"], list)

    @pytest.mark.asyncio
    async def test_call_ai_handles_json_decode_error(self):
        """Test that _call_ai handles JSON decode errors gracefully."""
        service = AIService()

        with patch.object(service, "_call_openai", new_callable=AsyncMock) as mock_openai:
            mock_openai.return_value = "not valid json {"
            service.openai_client = MagicMock()  # Pretend we have an OpenAI client

            result = await service._call_ai("test prompt", "test message")

            # On JSON error, service returns a dict (may be empty or fallback)
            # This is acceptable behavior - graceful degradation
            assert isinstance(result, dict)


# =============================================================================
# Error Handling Tests
# =============================================================================

class TestErrorHandling:
    """Tests for error handling."""

    def test_missing_required_field(self, client):
        """Test error when required field is missing."""
        response = client.post(
            "/ai/classify-intent",
            json={
                "text": "Hello",
                # Missing tenant_id
            }
        )

        assert response.status_code == 422  # Validation error

    def test_internal_error_handling(self, client):
        """Test that internal errors return 500."""
        with patch.object(
            ai_service, "classify_intent", new_callable=AsyncMock
        ) as mock_classify:
            mock_classify.side_effect = Exception("Internal AI error")

            response = client.post(
                "/ai/classify-intent",
                json={
                    "text": "Test message",
                    "tenant_id": "test-tenant-123",
                }
            )

            assert response.status_code == 500


# =============================================================================
# Integration-style Tests (with mock AI)
# =============================================================================

class TestIntegration:
    """Integration-style tests that test the full request/response flow."""

    def test_booking_flow(self, client):
        """Test a typical booking conversation flow."""
        # Step 1: Classify intent
        intent_mock = {
            "intent": "booking.new",
            "category": "booking",
            "confidence": 0.95,
            "sub_intents": [],
            "entities": {"date": "2024-02-20", "time": "14:00"},
            "requires_human": False,
        }

        with patch.object(ai_service, "_call_ai", new_callable=AsyncMock) as mock_call:
            mock_call.return_value = intent_mock

            response = client.post(
                "/ai/classify-intent",
                json={
                    "text": "I want to book a haircut for Tuesday at 2pm",
                    "tenant_id": "test-tenant-123",
                }
            )

            assert response.status_code == 200
            intent_data = response.json()
            assert intent_data["category"] == "booking"

        # Step 2: Generate response
        response_mock = {
            "response": "Great! I have Tuesday at 2pm available. Shall I confirm that appointment for a haircut?",
            "suggested_actions": ["confirm_booking"],
            "requires_confirmation": True,
            "twiml_hint": None,
        }

        with patch.object(ai_service, "_call_ai", new_callable=AsyncMock) as mock_call:
            mock_call.return_value = response_mock

            response = client.post(
                "/ai/generate-response",
                json={
                    "intent": "booking.new",
                    "context": {"customer_message": "I want to book a haircut"},
                    "tenant_id": "test-tenant-123",
                }
            )

            assert response.status_code == 200
            response_data = response.json()
            assert response_data["requires_confirmation"] is True

    def test_escalation_flow(self, client):
        """Test an escalation scenario."""
        # Frustrated customer requesting human
        sentiment_mock = {
            "sentiment": "frustrated",
            "confidence": 0.95,
            "emotions": {"frustration": 0.9, "urgency": 0.8},
            "escalation_risk": True,
        }

        intent_mock = {
            "intent": "escalation.speak_to_human",
            "category": "escalation",
            "confidence": 0.98,
            "sub_intents": [],
            "entities": {},
            "requires_human": True,
        }

        with patch.object(ai_service, "_call_ai", new_callable=AsyncMock) as mock_call:
            mock_call.return_value = sentiment_mock

            sentiment_response = client.post(
                "/ai/analyze-sentiment",
                json={
                    "text": "This is unacceptable! I need to speak to a manager NOW!",
                    "tenant_id": "test-tenant-123",
                }
            )

            assert sentiment_response.status_code == 200
            assert sentiment_response.json()["escalation_risk"] is True

        with patch.object(ai_service, "_call_ai", new_callable=AsyncMock) as mock_call:
            mock_call.return_value = intent_mock

            intent_response = client.post(
                "/ai/classify-intent",
                json={
                    "text": "This is unacceptable! I need to speak to a manager NOW!",
                    "tenant_id": "test-tenant-123",
                }
            )

            assert intent_response.status_code == 200
            assert intent_response.json()["requires_human"] is True
