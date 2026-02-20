import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { SummarizationService } from './summarization.service.js';

// ============================================================================
// MOCK FETCH
// ============================================================================

const originalFetch = global.fetch;

const mockFetchResponse = (data: object, ok = true, status = 200) => {
  return jest.fn().mockResolvedValue({
    ok,
    status,
    json: jest.fn().mockResolvedValue(data),
    text: jest.fn().mockResolvedValue(JSON.stringify(data)),
  });
};

// ============================================================================
// MOCK DATA
// ============================================================================

const mockChatCompletionResponse = {
  choices: [
    {
      message: {
        content:
          'Employee conduct expectations include professional behavior and adherence to dress code. Leave policies cover 20 days annual leave and 10 days sick leave.',
      },
    },
  ],
};

// ============================================================================
// TEST SUITE
// ============================================================================

describe('SummarizationService', () => {
  let service: SummarizationService;

  beforeEach(async () => {
    const mockConfigService = {
      get: jest.fn((key: string, defaultValue: string) => {
        if (key === 'OPENAI_API_KEY') return 'test-api-key';
        if (key === 'OPENAI_SUMMARIZATION_MODEL') return 'gpt-4o-mini';
        return defaultValue;
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SummarizationService,
        { provide: ConfigService, useValue: mockConfigService },
      ],
    }).compile();

    service = module.get<SummarizationService>(SummarizationService);
  });

  afterEach(() => {
    global.fetch = originalFetch;
    jest.clearAllMocks();
  });

  // ==========================================================================
  // IS CONFIGURED
  // ==========================================================================

  describe('isConfigured', () => {
    it('should return true when API key is configured', () => {
      expect(service.isConfigured()).toBe(true);
    });

    it('should return false when API key is empty', async () => {
      const mockConfig = {
        get: jest.fn((key: string, defaultValue: string) => {
          if (key === 'OPENAI_API_KEY') return '';
          return defaultValue;
        }),
      };

      const module = await Test.createTestingModule({
        providers: [
          SummarizationService,
          { provide: ConfigService, useValue: mockConfig },
        ],
      }).compile();

      const unconfiguredService =
        module.get<SummarizationService>(SummarizationService);
      expect(unconfiguredService.isConfigured()).toBe(false);
    });
  });

  // ==========================================================================
  // GENERATE SUMMARY
  // ==========================================================================

  describe('generateSummary', () => {
    it('should generate a summary for valid text content', async () => {
      global.fetch = mockFetchResponse(mockChatCompletionResponse);

      const result = await service.generateSummary(
        'Company Policies',
        'This document contains all company policies regarding employee conduct, leave policies, and workplace guidelines.',
      );

      expect(result).toBe(
        'Employee conduct expectations include professional behavior and adherence to dress code. Leave policies cover 20 days annual leave and 10 days sick leave.',
      );
    });

    it('should return null when not configured', async () => {
      const mockConfig = {
        get: jest.fn((key: string, defaultValue: string) => {
          if (key === 'OPENAI_API_KEY') return '';
          return defaultValue;
        }),
      };

      const module = await Test.createTestingModule({
        providers: [
          SummarizationService,
          { provide: ConfigService, useValue: mockConfig },
        ],
      }).compile();

      const unconfiguredService =
        module.get<SummarizationService>(SummarizationService);
      const result = await unconfiguredService.generateSummary(
        'Title',
        'Content',
      );

      expect(result).toBeNull();
    });

    it('should return null for null extractedText', async () => {
      const result = await service.generateSummary('Title', null);

      expect(result).toBeNull();
    });

    it('should return null for empty extractedText', async () => {
      const result = await service.generateSummary('Title', '');

      expect(result).toBeNull();
    });

    it('should return null for whitespace-only extractedText', async () => {
      const result = await service.generateSummary('Title', '   ');

      expect(result).toBeNull();
    });

    it('should return null for base64-encoded binary content', async () => {
      // Simulate base64-encoded PDF content (>100 chars of base64 chars)
      const base64Content = 'A'.repeat(200);

      const result = await service.generateSummary('Document', base64Content);

      expect(result).toBeNull();
    });

    it('should not skip text that looks partially like base64 but is shorter than 100 chars', async () => {
      global.fetch = mockFetchResponse(mockChatCompletionResponse);

      const shortText = 'ABCDEFabcdef0123456789+/='; // Short, looks base64-ish but < 100 chars

      const result = await service.generateSummary('Title', shortText);

      // Should still attempt to generate since text is < 100 chars
      expect(result).not.toBeNull();
      expect(global.fetch).toHaveBeenCalled();
    });

    it('should call OpenAI Chat Completions API with correct parameters', async () => {
      global.fetch = mockFetchResponse(mockChatCompletionResponse);

      await service.generateSummary('My Document', 'Document content here');

      expect(global.fetch).toHaveBeenCalledWith(
        'https://api.openai.com/v1/chat/completions',
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({
            'Content-Type': 'application/json',
            Authorization: 'Bearer test-api-key',
          }),
        }),
      );

      // Verify the body content
      const fetchCall = (global.fetch as jest.Mock).mock.calls[0];
      const body = JSON.parse(fetchCall[1].body);

      expect(body.model).toBe('gpt-4o-mini');
      expect(body.max_tokens).toBe(500);
      expect(body.temperature).toBe(0.3);
      expect(body.messages).toHaveLength(2);
      expect(body.messages[0].role).toBe('system');
      expect(body.messages[1].role).toBe('user');
      expect(body.messages[1].content).toContain('My Document');
      expect(body.messages[1].content).toContain('Document content here');
    });

    it('should truncate text to 12,000 characters', async () => {
      global.fetch = mockFetchResponse(mockChatCompletionResponse);

      // Use realistic text (not base64-looking) that exceeds 12,000 chars
      const longText = 'This is a real document sentence. '.repeat(500); // ~17,000 chars

      await service.generateSummary('Long Doc', longText);

      const fetchCall = (global.fetch as jest.Mock).mock.calls[0];
      const body = JSON.parse(fetchCall[1].body);
      const userContent: string = body.messages[1].content;

      // The content portion should be truncated to 12,000 chars + title prefix
      expect(userContent.length).toBeLessThan(13000);
      expect(userContent).toContain('Long Doc');
    });

    it('should return null when API returns error status', async () => {
      global.fetch = mockFetchResponse(
        { error: 'Rate limited' },
        false,
        429,
      );

      const result = await service.generateSummary('Title', 'Content');

      expect(result).toBeNull();
    });

    it('should return null when API returns empty choices', async () => {
      global.fetch = mockFetchResponse({ choices: [] });

      const result = await service.generateSummary('Title', 'Content');

      expect(result).toBeNull();
    });

    it('should return null when API returns empty message content', async () => {
      global.fetch = mockFetchResponse({
        choices: [{ message: { content: '' } }],
      });

      const result = await service.generateSummary('Title', 'Content');

      expect(result).toBeNull();
    });

    it('should handle network errors gracefully', async () => {
      global.fetch = jest.fn().mockRejectedValue(new Error('Network error'));

      const result = await service.generateSummary('Title', 'Content');

      expect(result).toBeNull();
    });

    it('should trim whitespace from the generated summary', async () => {
      global.fetch = mockFetchResponse({
        choices: [
          {
            message: {
              content: '  Summary with extra whitespace.  ',
            },
          },
        ],
      });

      const result = await service.generateSummary('Title', 'Content');

      expect(result).toBe('Summary with extra whitespace.');
    });
  });
});
