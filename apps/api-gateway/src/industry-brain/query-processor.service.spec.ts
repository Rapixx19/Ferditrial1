import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { QueryProcessorService } from './query-processor.service.js';
import { EmbeddingService } from './embedding.service.js';

// Mock global fetch
const mockFetch = jest.fn();
global.fetch = mockFetch as unknown as typeof fetch;

describe('QueryProcessorService', () => {
  let service: QueryProcessorService;
  let embeddingService: jest.Mocked<EmbeddingService>;

  const mockEmbedding = [0.1, 0.2, 0.3, 0.4, 0.5];

  beforeEach(async () => {
    const mockEmbeddingService = {
      generateEmbedding: jest.fn().mockResolvedValue({
        embedding: mockEmbedding,
        tokensUsed: 10,
      }),
    };

    const mockConfigService = {
      get: jest.fn((key: string, defaultValue?: string) => {
        const config: Record<string, string> = {
          OPENAI_API_KEY: 'test-openai-key',
          HYDE_MODEL: 'gpt-4o-mini',
        };
        return config[key] || defaultValue;
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        QueryProcessorService,
        { provide: ConfigService, useValue: mockConfigService },
        { provide: EmbeddingService, useValue: mockEmbeddingService },
      ],
    }).compile();

    service = module.get<QueryProcessorService>(QueryProcessorService);
    embeddingService = module.get(EmbeddingService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('processQuery', () => {
    it('should generate hypothetical answer and embed it', async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        json: async () => ({
          choices: [
            {
              message: {
                content: 'Our business hours are Monday to Friday, 9am to 5pm.',
              },
            },
          ],
        }),
      });

      const result = await service.processQuery('What are your business hours?');

      expect(result.embedding).toEqual(mockEmbedding);
      expect(result.tokensUsed).toBe(10);
      expect(result.hypotheticalAnswer).toBe(
        'Our business hours are Monday to Friday, 9am to 5pm.',
      );

      // Should embed the hypothetical answer, not the raw query
      expect(embeddingService.generateEmbedding).toHaveBeenCalledWith(
        'Our business hours are Monday to Friday, 9am to 5pm.',
      );
    });

    it('should call OpenAI with correct parameters', async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        json: async () => ({
          choices: [{ message: { content: 'A hypothetical answer.' } }],
        }),
      });

      await service.processQuery('test query');

      expect(mockFetch).toHaveBeenCalledWith(
        'https://api.openai.com/v1/chat/completions',
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({
            Authorization: 'Bearer test-openai-key',
          }),
        }),
      );

      const body = JSON.parse(mockFetch.mock.calls[0][1].body);
      expect(body.model).toBe('gpt-4o-mini');
      expect(body.temperature).toBe(0);
      expect(body.max_tokens).toBe(150);
      expect(body.messages[1].content).toBe('test query');
    });

    it('should fall back to raw query embedding on API error', async () => {
      mockFetch.mockResolvedValue({
        ok: false,
        status: 500,
        text: async () => 'Internal Server Error',
      });

      const result = await service.processQuery('fallback query');

      expect(result.embedding).toEqual(mockEmbedding);
      expect(result.tokensUsed).toBe(10);
      expect(result.hypotheticalAnswer).toBeUndefined();

      // Should embed the raw query as fallback
      expect(embeddingService.generateEmbedding).toHaveBeenCalledWith('fallback query');
    });

    it('should fall back to raw query embedding on network error', async () => {
      mockFetch.mockRejectedValue(new Error('Network error'));

      const result = await service.processQuery('network fail query');

      expect(result.embedding).toEqual(mockEmbedding);
      expect(result.hypotheticalAnswer).toBeUndefined();
      expect(embeddingService.generateEmbedding).toHaveBeenCalledWith('network fail query');
    });

    it('should use raw query when LLM returns empty content', async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        json: async () => ({
          choices: [{ message: { content: '' } }],
        }),
      });

      const result = await service.processQuery('empty response query');

      // Empty content falls back to the query string itself
      expect(embeddingService.generateEmbedding).toHaveBeenCalledWith('empty response query');
      expect(result.embedding).toEqual(mockEmbedding);
    });

    it('should use raw query when choices array is empty', async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        json: async () => ({ choices: [] }),
      });

      // The code does choices[0]?.message?.content?.trim() || query
      // With empty choices, this returns the query
      const result = await service.processQuery('no choices query');

      expect(embeddingService.generateEmbedding).toHaveBeenCalledWith('no choices query');
      expect(result.embedding).toEqual(mockEmbedding);
    });
  });
});
