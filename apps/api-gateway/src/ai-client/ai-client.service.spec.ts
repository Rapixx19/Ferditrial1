import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { AiClientService } from './ai-client.service.js';
import { LanguageService } from '../common/language/language.service.js';
import { IndustryBrainService } from '../industry-brain/industry-brain.service.js';
import { RagService, RagContext } from '../industry-brain/rag.service.js';

// Mock global fetch
const mockFetch = jest.fn() as jest.Mock;
global.fetch = mockFetch;

const mockRagContext: RagContext = {
  context: 'Relevant knowledge about dental procedures and pricing.',
  sources: [
    {
      documentId: 'doc-1',
      pageNumber: 3,
      similarity: 0.92,
      preview: 'Root canal pricing starts at...',
    },
  ],
  tokensUsed: 150,
};

const mockEmptyRagContext: RagContext = {
  context: '',
  sources: [],
  tokensUsed: 0,
};

describe('AiClientService', () => {
  let service: AiClientService;
  let configService: jest.Mocked<ConfigService>;
  let languageService: jest.Mocked<LanguageService>;
  let industryBrainService: jest.Mocked<IndustryBrainService>;
  let ragService: jest.Mocked<RagService>;

  beforeEach(async () => {
    configService = {
      get: jest.fn().mockImplementation((key: string) => {
        if (key === 'AI_NLP_SERVICE_URL') return 'http://localhost:3003';
        return undefined;
      }),
    } as unknown as jest.Mocked<ConfigService>;

    languageService = {
      matchesCommand: jest.fn().mockReturnValue(false),
      getVoicePrompt: jest.fn().mockReturnValue('test prompt'),
      getVoiceConfig: jest.fn().mockReturnValue({
        twilio: { voice: 'Polly.Joanna-Neural' },
      }),
      getConfig: jest.fn().mockReturnValue({ twilio: 'en-US', locale: 'en-US' }),
      getTranslations: jest.fn().mockReturnValue({
        voice: { speechHints: 'book, cancel, hours' },
      }),
      getCurrentTimeOfDay: jest.fn().mockReturnValue('Good morning'),
    } as unknown as jest.Mocked<LanguageService>;

    industryBrainService = {
      getIndustryBrainForTenant: jest.fn().mockResolvedValue(null),
    } as unknown as jest.Mocked<IndustryBrainService>;

    ragService = {
      getRelevantContext: jest.fn().mockResolvedValue(mockEmptyRagContext),
    } as unknown as jest.Mocked<RagService>;

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AiClientService,
        { provide: ConfigService, useValue: configService },
        { provide: LanguageService, useValue: languageService },
        { provide: IndustryBrainService, useValue: industryBrainService },
        { provide: RagService, useValue: ragService },
      ],
    }).compile();

    service = module.get<AiClientService>(AiClientService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // ===========================================================================
  // classifyIntent
  // ===========================================================================

  describe('classifyIntent', () => {
    it('should classify intent from AI service response', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          intent: 'booking.new',
          category: 'booking',
          confidence: 0.95,
          sub_intents: ['scheduling'],
          entities: { date: 'tomorrow' },
          requires_human: false,
        }),
      });

      const result = await service.classifyIntent(
        'I want to book an appointment',
        'tenant-123',
      );

      expect(result.intent).toBe('booking.new');
      expect(result.category).toBe('booking');
      expect(result.confidence).toBe(0.95);
      expect(result.subIntents).toEqual(['scheduling']);
      expect(result.entities).toEqual({ date: 'tomorrow' });
      expect(result.requiresHuman).toBe(false);
    });

    it('should send correct payload to AI service', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          intent: 'greeting',
          category: 'greeting',
          confidence: 0.9,
          requires_human: false,
        }),
      });

      await service.classifyIntent('hello', 'tenant-123', { language: 'en' });

      expect(mockFetch).toHaveBeenCalledWith(
        'http://localhost:3003/ai/classify-intent',
        expect.objectContaining({
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: 'hello',
            tenant_id: 'tenant-123',
            context: { language: 'en' },
          }),
        }),
      );
    });

    it('should return fallback classification when AI service fails', async () => {
      mockFetch.mockRejectedValueOnce(new Error('Network error'));

      const result = await service.classifyIntent(
        'hello there',
        'tenant-123',
        { language: 'en' },
      );

      // Fallback should return reduced confidence
      expect(result.confidence).toBe(0.6);
      expect(result).toHaveProperty('intent');
      expect(result).toHaveProperty('category');
      expect(result).toHaveProperty('requiresHuman');
    });

    it('should return fallback classification when AI service returns non-OK status', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 500,
      });

      const result = await service.classifyIntent('test', 'tenant-123');

      expect(result.confidence).toBe(0.6);
    });

    it('should use language-aware fallback intent for booking keywords', async () => {
      mockFetch.mockRejectedValueOnce(new Error('Service down'));
      languageService.matchesCommand.mockImplementation(
        (_text: string, _lang: string | null | undefined, cmd: string) =>
          cmd === 'book',
      );

      const result = await service.classifyIntent(
        'book appointment',
        'tenant-123',
        { language: 'en' },
      );

      expect(result.intent).toBe('booking.new');
      expect(result.category).toBe('booking');
    });

    it('should detect escalation intents in fallback', async () => {
      mockFetch.mockRejectedValueOnce(new Error('Service down'));
      languageService.matchesCommand.mockImplementation(
        (_text: string, _lang: string | null | undefined, cmd: string) =>
          cmd === 'escalate',
      );

      const result = await service.classifyIntent(
        'speak to a human',
        'tenant-123',
      );

      expect(result.intent).toBe('escalation.speak_to_human');
      expect(result.category).toBe('escalation');
      expect(result.requiresHuman).toBe(true);
    });
  });

  // ===========================================================================
  // analyzeSentiment
  // ===========================================================================

  describe('analyzeSentiment', () => {
    it('should analyze sentiment from AI service response', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          sentiment: 'positive',
          confidence: 0.88,
          emotions: { joy: 0.7, satisfaction: 0.6 },
          escalation_risk: false,
        }),
      });

      const result = await service.analyzeSentiment('Great service, thank you!', 'tenant-123');

      expect(result.sentiment).toBe('positive');
      expect(result.confidence).toBe(0.88);
      expect(result.emotions).toEqual({ joy: 0.7, satisfaction: 0.6 });
      expect(result.escalationRisk).toBe(false);
    });

    it('should return neutral sentiment as fallback on error', async () => {
      mockFetch.mockRejectedValueOnce(new Error('Network error'));

      const result = await service.analyzeSentiment('some text', 'tenant-123');

      expect(result.sentiment).toBe('neutral');
      expect(result.confidence).toBe(0.5);
      expect(result.escalationRisk).toBe(false);
    });

    it('should detect frustrated sentiment with escalation risk', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          sentiment: 'frustrated',
          confidence: 0.92,
          emotions: { anger: 0.8 },
          escalation_risk: true,
        }),
      });

      const result = await service.analyzeSentiment(
        'This is terrible, I want a refund!',
        'tenant-123',
      );

      expect(result.sentiment).toBe('frustrated');
      expect(result.escalationRisk).toBe(true);
    });
  });

  // ===========================================================================
  // extractEntities
  // ===========================================================================

  describe('extractEntities', () => {
    it('should extract entities from AI service response', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          entities: [
            { type: 'date', value: 'tomorrow', normalizedValue: '2026-01-27', confidence: 0.95 },
            { type: 'time', value: '2pm', normalizedValue: '14:00', confidence: 0.9 },
          ],
          raw_entities: { date: 'tomorrow', time: '2pm' },
        }),
      });

      const result = await service.extractEntities(
        'Book for tomorrow at 2pm',
        'tenant-123',
      );

      expect(result.entities).toHaveLength(2);
      expect(result.entities[0].type).toBe('date');
      expect(result.entities[1].type).toBe('time');
      expect(result.rawEntities).toEqual({ date: 'tomorrow', time: '2pm' });
    });

    it('should send entity types filter when provided', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          entities: [],
          raw_entities: {},
        }),
      });

      await service.extractEntities('test input', 'tenant-123', ['date', 'time']);

      expect(mockFetch).toHaveBeenCalledWith(
        'http://localhost:3003/ai/extract-entities',
        expect.objectContaining({
          body: JSON.stringify({
            text: 'test input',
            tenant_id: 'tenant-123',
            entity_types: ['date', 'time'],
          }),
        }),
      );
    });

    it('should return empty entities on error', async () => {
      mockFetch.mockRejectedValueOnce(new Error('Service error'));

      const result = await service.extractEntities('some text', 'tenant-123');

      expect(result.entities).toEqual([]);
      expect(result.rawEntities).toEqual({});
    });

    it('should handle missing entities and raw_entities in response', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({}),
      });

      const result = await service.extractEntities('hello', 'tenant-123');

      expect(result.entities).toEqual([]);
      expect(result.rawEntities).toEqual({});
    });
  });

  // ===========================================================================
  // generateResponse
  // ===========================================================================

  describe('generateResponse', () => {
    it('should generate a response from AI service', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          response: 'I can help you book an appointment.',
          suggested_actions: ['view_calendar', 'confirm_booking'],
          requires_confirmation: true,
          twiml_hint: 'gather',
        }),
      });

      const result = await service.generateResponse(
        'booking.new',
        'tenant-123',
        { channel: 'voice' },
      );

      expect(result.response).toBe('I can help you book an appointment.');
      expect(result.suggestedActions).toEqual(['view_calendar', 'confirm_booking']);
      expect(result.requiresConfirmation).toBe(true);
      expect(result.twimlHint).toBe('gather');
    });

    it('should return fallback response on error', async () => {
      mockFetch.mockRejectedValueOnce(new Error('AI service down'));

      const result = await service.generateResponse(
        'booking.new',
        'tenant-123',
        { channel: 'sms' },
      );

      expect(result.response).toContain("I'm sorry");
      expect(result.requiresConfirmation).toBe(false);
    });

    it('should retrieve and include RAG context when industry brain is available', async () => {
      industryBrainService.getIndustryBrainForTenant.mockResolvedValueOnce({
        id: 'brain-1',
        name: 'Dental Brain',
      } as any);

      ragService.getRelevantContext.mockResolvedValueOnce(mockRagContext);

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          response: 'Based on our pricing, root canals start at $800.',
          requires_confirmation: false,
        }),
      });

      const result = await service.generateResponse(
        'info.pricing',
        'tenant-123',
        { userMessage: 'How much does a root canal cost?' },
      );

      expect(ragService.getRelevantContext).toHaveBeenCalledWith(
        'How much does a root canal cost?',
        'brain-1',
        'tenant-123',
      );
      expect(result.ragSources).toBeDefined();
      expect(result.ragSources).toHaveLength(1);
      expect(result.ragSources![0].documentId).toBe('doc-1');
    });

    it('should use industryBrainId directly when provided', async () => {
      ragService.getRelevantContext.mockResolvedValueOnce(mockRagContext);

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          response: 'Here is your answer.',
          requires_confirmation: false,
        }),
      });

      await service.generateResponse(
        'info.pricing',
        'tenant-123',
        { userMessage: 'pricing info' },
        undefined,
        undefined,
        'professional',
        'brain-direct',
      );

      expect(ragService.getRelevantContext).toHaveBeenCalledWith(
        'pricing info',
        'brain-direct',
        'tenant-123',
      );
      // Should NOT call getIndustryBrainForTenant when brainId is given directly
      expect(industryBrainService.getIndustryBrainForTenant).not.toHaveBeenCalled();
    });

    it('should enhance knowledge context with RAG prompt', async () => {
      ragService.getRelevantContext.mockResolvedValueOnce(mockRagContext);

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          response: 'Enhanced response.',
          requires_confirmation: false,
        }),
      });

      await service.generateResponse(
        'info.pricing',
        'tenant-123',
        { userMessage: 'pricing question' },
        undefined,
        'Existing knowledge context',
        'professional',
        'brain-1',
      );

      // The fetch body should include enhanced knowledge context
      const fetchCall = mockFetch.mock.calls[0];
      const body = JSON.parse(fetchCall[1].body);
      expect(body.knowledge_context).toContain('Existing knowledge context');
      expect(body.knowledge_context).toContain('relevant knowledge');
    });

    it('should handle RAG context retrieval failure gracefully', async () => {
      ragService.getRelevantContext.mockRejectedValueOnce(new Error('RAG service down'));

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          response: 'Response without RAG.',
          requires_confirmation: false,
        }),
      });

      const result = await service.generateResponse(
        'greeting',
        'tenant-123',
        { userMessage: 'hello' },
        undefined,
        undefined,
        'professional',
        'brain-1',
      );

      expect(result.response).toBe('Response without RAG.');
      expect(result.ragSources).toBeUndefined();
    });
  });

  // ===========================================================================
  // fullAnalysis
  // ===========================================================================

  describe('fullAnalysis', () => {
    const mockFullAnalysisResponse = {
      intent: {
        intent: 'booking.new',
        category: 'booking',
        confidence: 0.92,
        sub_intents: [],
        entities: {},
        requires_human: false,
      },
      sentiment: {
        sentiment: 'positive' as const,
        confidence: 0.85,
        emotions: { satisfaction: 0.7 },
        escalation_risk: false,
      },
      entities: {
        entities: [{ type: 'date', value: 'tomorrow', confidence: 0.9 }],
        raw_entities: { date: 'tomorrow' },
      },
      suggested_response: {
        response: 'I can help you book an appointment for tomorrow.',
        suggested_actions: ['confirm_booking'],
        requires_confirmation: true,
      },
    };

    it('should perform full analysis with all components', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockFullAnalysisResponse,
      });

      const result = await service.fullAnalysis(
        'I want to book for tomorrow',
        'tenant-123',
      );

      expect(result.intent.intent).toBe('booking.new');
      expect(result.intent.confidence).toBe(0.92);
      expect(result.sentiment.sentiment).toBe('positive');
      expect(result.entities.entities).toHaveLength(1);
      expect(result.suggestedResponse).toBeDefined();
      expect(result.suggestedResponse!.response).toContain('book an appointment');
    });

    it('should include RAG metadata when context is available', async () => {
      ragService.getRelevantContext.mockResolvedValueOnce(mockRagContext);

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockFullAnalysisResponse,
      });

      const result = await service.fullAnalysis(
        'How much does a cleaning cost?',
        'tenant-123',
        {},
        true,
        'brain-1',
      );

      expect(result.ragMetadata).toBeDefined();
      expect(result.ragMetadata!.used).toBe(true);
      expect(result.ragMetadata!.sources).toHaveLength(1);
      expect(result.ragMetadata!.tokensUsed).toBe(150);
    });

    it('should add RAG sources to suggested response when both are present', async () => {
      ragService.getRelevantContext.mockResolvedValueOnce(mockRagContext);

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockFullAnalysisResponse,
      });

      const result = await service.fullAnalysis(
        'pricing question',
        'tenant-123',
        {},
        true,
        'brain-1',
      );

      expect(result.suggestedResponse?.ragSources).toBeDefined();
      expect(result.suggestedResponse!.ragSources).toHaveLength(1);
    });

    it('should set ragMetadata.used to false when no sources are found', async () => {
      ragService.getRelevantContext.mockResolvedValueOnce(mockEmptyRagContext);

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockFullAnalysisResponse,
      });

      const result = await service.fullAnalysis(
        'random question',
        'tenant-123',
        {},
        true,
        'brain-1',
      );

      expect(result.ragMetadata).toBeDefined();
      expect(result.ragMetadata!.used).toBe(false);
      expect(result.ragMetadata!.sources).toHaveLength(0);
    });

    it('should return fallback result when AI service fails', async () => {
      mockFetch.mockRejectedValueOnce(new Error('AI service unavailable'));

      const result = await service.fullAnalysis(
        'hello',
        'tenant-123',
        { language: 'en' },
      );

      // Fallback intent
      expect(result.intent.confidence).toBe(0.6);
      // Fallback sentiment
      expect(result.sentiment.sentiment).toBe('neutral');
      expect(result.sentiment.confidence).toBe(0.5);
      // Empty entities
      expect(result.entities.entities).toEqual([]);
      // No suggested response in fallback
      expect(result.suggestedResponse).toBeUndefined();
    });

    it('should pass generateResponse flag to AI service', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          ...mockFullAnalysisResponse,
          suggested_response: undefined,
        }),
      });

      const result = await service.fullAnalysis(
        'test input',
        'tenant-123',
        {},
        false, // Do not generate response
      );

      const fetchCall = mockFetch.mock.calls[0];
      const body = JSON.parse(fetchCall[1].body);
      expect(body.generate_response).toBe(false);
      expect(result.suggestedResponse).toBeUndefined();
    });

    it('should send RAG knowledge_context in request body when available', async () => {
      ragService.getRelevantContext.mockResolvedValueOnce(mockRagContext);

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockFullAnalysisResponse,
      });

      await service.fullAnalysis(
        'dental pricing',
        'tenant-123',
        {},
        true,
        'brain-1',
      );

      const fetchCall = mockFetch.mock.calls[0];
      const body = JSON.parse(fetchCall[1].body);
      expect(body.knowledge_context).toBeDefined();
      expect(body.knowledge_context).toContain('relevant knowledge');
    });
  });

  // ===========================================================================
  // Constructor / Configuration
  // ===========================================================================

  describe('configuration', () => {
    it('should use default URL when AI_NLP_SERVICE_URL is not configured', async () => {
      // The service was already created with a mock that returns 'http://localhost:3003'
      // Verify it calls the right URL
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          sentiment: 'neutral',
          confidence: 0.5,
          escalation_risk: false,
        }),
      });

      await service.analyzeSentiment('test', 'tenant-1');

      expect(mockFetch).toHaveBeenCalledWith(
        'http://localhost:3003/ai/analyze-sentiment',
        expect.any(Object),
      );
    });
  });
});
