import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';

// Mock IndustryBrainService to avoid pdf-parse DOMMatrix issue in test environment
jest.mock('../industry-brain/industry-brain.service.js', () => ({
  IndustryBrainService: jest.fn().mockImplementation(() => ({
    getIndustryBrainForTenant: jest.fn(),
  })),
}));

import { VapiService } from './vapi.service.js';
import { LanguageService } from '../common/language/language.service.js';
import { IndustryBrainService } from '../industry-brain/industry-brain.service.js';

// ============================================================================
// MOCK DATA
// ============================================================================

const mockApiKey = 'vapi_test_key_123';
const mockWebhookSecret = 'webhook_secret_456';

const mockAssistant = {
  id: 'assistant-123',
  name: 'Test AI Receptionist',
  model: { provider: 'openai', model: 'gpt-4-turbo' },
  voice: { provider: 'elevenlabs', voiceId: 'voice-123' },
};

const mockPhoneNumber = {
  id: 'phone-123',
  number: '+1234567890',
  provider: 'vapi',
  assistantId: 'assistant-123',
};

const mockCall = {
  id: 'call-123',
  status: 'queued',
  phoneNumberId: 'phone-123',
  assistantId: 'assistant-123',
  customer: { number: '+0987654321', name: 'Test Customer' },
};

// ============================================================================
// TEST SUITE
// ============================================================================

describe('VapiService', () => {
  let service: VapiService;
  let languageService: jest.Mocked<LanguageService>;

  // Mock fetch globally
  const mockFetch = jest.fn();
  global.fetch = mockFetch;

  describe('when Vapi is configured', () => {
    beforeEach(async () => {
      const mockConfigService = {
        get: jest.fn((key: string, defaultValue?: string) => {
          if (key === 'VAPI_API_KEY') return mockApiKey;
          if (key === 'VAPI_WEBHOOK_SECRET') return mockWebhookSecret;
          if (key === 'VAPI_DEFAULT_VOICE_ID') return 'default-voice-123';
          return defaultValue;
        }),
      };

      const mockLanguageService = {
        getVoiceConfig: jest.fn().mockReturnValue({
          elevenLabs: { voiceId: 'lang-voice-123', model: 'eleven_multilingual_v2' },
          deepgram: { model: 'nova-2' },
        }),
        getConfig: jest.fn().mockReturnValue({
          name: 'English',
          nativeName: 'English',
          deepgram: 'en',
        }),
        getCurrentTimeOfDay: jest.fn().mockReturnValue('morning'),
        getVoicePrompt: jest.fn().mockReturnValue('Good morning, welcome to Test Business!'),
        getVapiToolMessage: jest.fn().mockReturnValue('Let me check that for you...'),
      };

      const mockIndustryBrainService = {
        getIndustryBrainForTenant: jest.fn().mockResolvedValue(null),
      };

      const module: TestingModule = await Test.createTestingModule({
        providers: [
          VapiService,
          { provide: ConfigService, useValue: mockConfigService },
          { provide: LanguageService, useValue: mockLanguageService },
          { provide: IndustryBrainService, useValue: mockIndustryBrainService },
        ],
      }).compile();

      service = module.get<VapiService>(VapiService);
      languageService = module.get(LanguageService);

      mockFetch.mockReset();
    });

    afterEach(() => {
      jest.clearAllMocks();
    });

    // ==========================================================================
    // CONFIGURATION
    // ==========================================================================

    describe('isConfigured', () => {
      it('should return true when API key is set', () => {
        expect(service.isConfigured()).toBe(true);
      });
    });

    // ==========================================================================
    // ASSISTANT MANAGEMENT
    // ==========================================================================

    describe('createAssistant', () => {
      it('should create a new assistant', async () => {
        mockFetch.mockResolvedValueOnce({
          ok: true,
          text: async () => JSON.stringify(mockAssistant),
        });

        const result = await service.createAssistant({
          name: 'Test AI Receptionist',
          model: { provider: 'openai', model: 'gpt-4-turbo' },
        });

        expect(result).toBe('assistant-123');
        expect(mockFetch).toHaveBeenCalledWith(
          'https://api.vapi.ai/assistant',
          expect.objectContaining({
            method: 'POST',
            headers: expect.objectContaining({
              Authorization: `Bearer ${mockApiKey}`,
            }),
          }),
        );
      });

      it('should throw error on API failure', async () => {
        mockFetch.mockResolvedValueOnce({
          ok: false,
          status: 400,
          text: async () => 'Bad request',
        });

        await expect(
          service.createAssistant({ name: 'Test' }),
        ).rejects.toThrow('Vapi API error: 400');
      });
    });

    describe('getAssistant', () => {
      it('should retrieve an assistant by ID', async () => {
        mockFetch.mockResolvedValueOnce({
          ok: true,
          text: async () => JSON.stringify(mockAssistant),
        });

        const result = await service.getAssistant('assistant-123');

        expect(result.id).toBe('assistant-123');
        expect(mockFetch).toHaveBeenCalledWith(
          'https://api.vapi.ai/assistant/assistant-123',
          expect.any(Object),
        );
      });
    });

    describe('updateAssistant', () => {
      it('should update an assistant', async () => {
        mockFetch.mockResolvedValueOnce({
          ok: true,
          text: async () => JSON.stringify({ ...mockAssistant, name: 'Updated Name' }),
        });

        await service.updateAssistant('assistant-123', { name: 'Updated Name' });

        expect(mockFetch).toHaveBeenCalledWith(
          'https://api.vapi.ai/assistant/assistant-123',
          expect.objectContaining({ method: 'PATCH' }),
        );
      });
    });

    describe('deleteAssistant', () => {
      it('should delete an assistant', async () => {
        mockFetch.mockResolvedValueOnce({
          ok: true,
          text: async () => '',
        });

        await service.deleteAssistant('assistant-123');

        expect(mockFetch).toHaveBeenCalledWith(
          'https://api.vapi.ai/assistant/assistant-123',
          expect.objectContaining({ method: 'DELETE' }),
        );
      });
    });

    // ==========================================================================
    // PHONE NUMBER MANAGEMENT
    // ==========================================================================

    describe('listPhoneNumbers', () => {
      it('should list all phone numbers', async () => {
        mockFetch.mockResolvedValueOnce({
          ok: true,
          text: async () => JSON.stringify([mockPhoneNumber]),
        });

        const result = await service.listPhoneNumbers();

        expect(result).toHaveLength(1);
        expect(result[0].number).toBe('+1234567890');
      });
    });

    describe('buyPhoneNumber', () => {
      it('should purchase a new phone number', async () => {
        mockFetch.mockResolvedValueOnce({
          ok: true,
          text: async () => JSON.stringify(mockPhoneNumber),
        });

        const result = await service.buyPhoneNumber();

        expect(result.number).toBe('+1234567890');
        expect(mockFetch).toHaveBeenCalledWith(
          'https://api.vapi.ai/phone-number',
          expect.objectContaining({ method: 'POST' }),
        );
      });

      it('should log area code when provided', async () => {
        mockFetch.mockResolvedValueOnce({
          ok: true,
          text: async () => JSON.stringify(mockPhoneNumber),
        });

        await service.buyPhoneNumber('212');

        expect(mockFetch).toHaveBeenCalled();
      });
    });

    describe('importTwilioNumber', () => {
      it('should import a Twilio phone number', async () => {
        mockFetch.mockResolvedValueOnce({
          ok: true,
          text: async () => JSON.stringify(mockPhoneNumber),
        });

        const result = await service.importTwilioNumber(
          'twilio_sid',
          'twilio_token',
          '+1234567890',
          'assistant-123',
        );

        expect(result.number).toBe('+1234567890');
        expect(mockFetch).toHaveBeenCalledWith(
          'https://api.vapi.ai/phone-number',
          expect.objectContaining({
            method: 'POST',
            body: expect.stringContaining('twilio'),
          }),
        );
      });
    });

    describe('assignAssistantToPhone', () => {
      it('should assign an assistant to a phone number', async () => {
        mockFetch.mockResolvedValueOnce({
          ok: true,
          text: async () => JSON.stringify(mockPhoneNumber),
        });

        await service.assignAssistantToPhone('phone-123', 'assistant-123');

        expect(mockFetch).toHaveBeenCalledWith(
          'https://api.vapi.ai/phone-number/phone-123',
          expect.objectContaining({
            method: 'PATCH',
            body: expect.stringContaining('assistant-123'),
          }),
        );
      });
    });

    // ==========================================================================
    // CALL MANAGEMENT
    // ==========================================================================

    describe('createOutboundCall', () => {
      it('should create an outbound call', async () => {
        mockFetch.mockResolvedValueOnce({
          ok: true,
          text: async () => JSON.stringify(mockCall),
        });

        const result = await service.createOutboundCall(
          'phone-123',
          '+0987654321',
          'assistant-123',
          'Test Customer',
        );

        expect(result.id).toBe('call-123');
        expect(mockFetch).toHaveBeenCalledWith(
          'https://api.vapi.ai/call/phone',
          expect.objectContaining({
            method: 'POST',
            body: expect.stringContaining('+0987654321'),
          }),
        );
      });
    });

    describe('createOutboundCallWithOverrides', () => {
      it('should create an outbound call with assistant overrides', async () => {
        mockFetch.mockResolvedValueOnce({
          ok: true,
          text: async () => JSON.stringify(mockCall),
        });

        const result = await service.createOutboundCallWithOverrides(
          'phone-123',
          '+0987654321',
          'assistant-123',
          { firstMessage: 'Custom greeting!' },
          'Test Customer',
        );

        expect(result.id).toBe('call-123');
        expect(mockFetch).toHaveBeenCalledWith(
          'https://api.vapi.ai/call/phone',
          expect.objectContaining({
            body: expect.stringContaining('assistantOverrides'),
          }),
        );
      });
    });

    describe('getCall', () => {
      it('should retrieve a call by ID', async () => {
        mockFetch.mockResolvedValueOnce({
          ok: true,
          text: async () => JSON.stringify(mockCall),
        });

        const result = await service.getCall('call-123');

        expect(result.id).toBe('call-123');
      });
    });

    describe('listCalls', () => {
      it('should list calls with filters', async () => {
        mockFetch.mockResolvedValueOnce({
          ok: true,
          text: async () => JSON.stringify([mockCall]),
        });

        const result = await service.listCalls({
          assistantId: 'assistant-123',
          limit: 10,
        });

        expect(result).toHaveLength(1);
        expect(mockFetch).toHaveBeenCalledWith(
          expect.stringContaining('assistantId=assistant-123'),
          expect.any(Object),
        );
      });

      it('should list calls without filters', async () => {
        mockFetch.mockResolvedValueOnce({
          ok: true,
          text: async () => JSON.stringify([mockCall]),
        });

        await service.listCalls();

        expect(mockFetch).toHaveBeenCalledWith(
          'https://api.vapi.ai/call',
          expect.any(Object),
        );
      });
    });

    // ==========================================================================
    // WEBHOOK VERIFICATION
    // ==========================================================================

    describe('verifyWebhookSignature', () => {
      it('should verify valid signature', () => {
        const payload = '{"test":"data"}';
        const crypto = require('crypto');
        const expectedSignature = crypto
          .createHmac('sha256', mockWebhookSecret)
          .update(payload)
          .digest('hex');

        const result = service.verifyWebhookSignature(payload, expectedSignature);

        expect(result).toBe(true);
      });

      it('should reject invalid signature', () => {
        const payload = '{"test":"data"}';
        const invalidSignature = 'invalid_signature_123';

        const result = service.verifyWebhookSignature(payload, invalidSignature);

        expect(result).toBe(false);
      });

      it('should reject signature with different length', () => {
        const payload = '{"test":"data"}';
        const shortSignature = 'short';

        const result = service.verifyWebhookSignature(payload, shortSignature);

        expect(result).toBe(false);
      });
    });

    // ==========================================================================
    // ASSISTANT CONFIG BUILDER
    // ==========================================================================

    describe('buildAssistantConfig', () => {
      it('should build assistant configuration', async () => {
        const config = await service.buildAssistantConfig(
          'Test Business',
          {
            greeting: 'Hello!',
            voiceId: 'custom-voice',
          },
          'https://example.com/webhook',
        );

        expect(config.name).toBe('Test Business AI Receptionist');
        expect(config.voice.voiceId).toBe('custom-voice');
        expect(config.firstMessage).toBe('Hello!');
        expect(config.serverUrl).toBe('https://example.com/webhook');
        expect(config.tools).toBeDefined();
        expect(config.tools!.length).toBeGreaterThan(0);
      });

      it('should use language-specific voice when no custom voice', async () => {
        const config = await service.buildAssistantConfig(
          'Test Business',
          {},
          'https://example.com/webhook',
        );

        expect(config.voice.voiceId).toBe('default-voice-123');
      });

      it('should use language-specific greeting when no custom greeting', async () => {
        const config = await service.buildAssistantConfig(
          'Test Business',
          {},
          'https://example.com/webhook',
        );

        expect(config.firstMessage).toBe('Good morning, welcome to Test Business!');
        expect(languageService.getVoicePrompt).toHaveBeenCalledWith(
          undefined,
          'greeting',
          expect.objectContaining({ business: 'Test Business' }),
        );
      });

      it('should include default tools', async () => {
        const config = await service.buildAssistantConfig(
          'Test Business',
          {},
          'https://example.com/webhook',
        );

        const toolNames = config.tools!.map((t) => t.function!.name);
        expect(toolNames).toContain('check_availability');
        expect(toolNames).toContain('book_appointment');
        expect(toolNames).toContain('cancel_appointment');
        expect(toolNames).toContain('get_business_hours');
        expect(toolNames).toContain('transfer_to_human');
        expect(toolNames).toContain('get_customer_info');
        expect(toolNames).toContain('query_knowledge');
      });
    });
  });

  describe('when Vapi is not configured', () => {
    beforeEach(async () => {
      const mockConfigService = {
        get: jest.fn().mockReturnValue(undefined),
      };

      const mockLanguageService = {
        getVoiceConfig: jest.fn().mockReturnValue({
          elevenLabs: { voiceId: 'lang-voice-123', model: 'eleven_multilingual_v2' },
          deepgram: { model: 'nova-2' },
        }),
        getConfig: jest.fn().mockReturnValue({
          name: 'English',
          nativeName: 'English',
          deepgram: 'en',
        }),
        getCurrentTimeOfDay: jest.fn().mockReturnValue('morning'),
        getVoicePrompt: jest.fn().mockReturnValue('Good morning!'),
        getVapiToolMessage: jest.fn().mockReturnValue('Checking...'),
      };

      const mockIndustryBrainService = {
        getIndustryBrainForTenant: jest.fn().mockResolvedValue(null),
      };

      const module: TestingModule = await Test.createTestingModule({
        providers: [
          VapiService,
          { provide: ConfigService, useValue: mockConfigService },
          { provide: LanguageService, useValue: mockLanguageService },
          { provide: IndustryBrainService, useValue: mockIndustryBrainService },
        ],
      }).compile();

      service = module.get<VapiService>(VapiService);
    });

    describe('isConfigured', () => {
      it('should return false when API key is not set', () => {
        expect(service.isConfigured()).toBe(false);
      });
    });

    describe('createAssistant', () => {
      it('should throw error when not configured', async () => {
        await expect(
          service.createAssistant({ name: 'Test' }),
        ).rejects.toThrow('Vapi API key not configured');
      });
    });

    describe('verifyWebhookSignature', () => {
      it('should return false when webhook secret is not configured (security improvement)', () => {
        const result = service.verifyWebhookSignature('payload', 'signature');

        // SECURITY: When webhook secret is not configured, verification should fail
        // to prevent bypassing security. This is a change from the previous behavior
        // that allowed bypassing verification when secret was not set.
        expect(result).toBe(false);
      });
    });
  });
});
