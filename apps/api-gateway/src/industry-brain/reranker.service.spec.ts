import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { RerankerService } from './reranker.service.js';
import { ChunkSearchResult } from './vector-store.service.js';

// Mock global fetch
const mockFetch = jest.fn();
global.fetch = mockFetch as unknown as typeof fetch;

const createChunk = (id: string, content: string, similarity: number): ChunkSearchResult => ({
  id,
  content,
  similarity,
  documentId: `doc-${id}`,
  tenantId: 'tenant-123',
  metadata: {},
});

describe('RerankerService', () => {
  let service: RerankerService;

  beforeEach(async () => {
    const mockConfigService = {
      get: jest.fn((key: string, defaultValue?: string) => {
        const config: Record<string, string> = {
          OPENAI_API_KEY: 'test-openai-key',
          RERANKER_MODEL: 'gpt-4o-mini',
        };
        return config[key] || defaultValue;
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RerankerService,
        { provide: ConfigService, useValue: mockConfigService },
      ],
    }).compile();

    service = module.get<RerankerService>(RerankerService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('rerank', () => {
    it('should return empty array when no chunks provided', async () => {
      const result = await service.rerank('test query', [], 5);
      expect(result).toEqual([]);
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it('should return chunks as-is when count is less than or equal to topK', async () => {
      const chunks = [
        createChunk('1', 'chunk one', 0.9),
        createChunk('2', 'chunk two', 0.8),
      ];

      const result = await service.rerank('test query', chunks, 5);
      expect(result).toEqual(chunks);
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it('should rerank chunks and return top K sorted by relevance score', async () => {
      const chunks = [
        createChunk('1', 'chunk one', 0.9),
        createChunk('2', 'chunk two', 0.8),
        createChunk('3', 'chunk three', 0.7),
      ];

      mockFetch.mockResolvedValue({
        ok: true,
        json: async () => ({
          choices: [
            {
              message: {
                content: JSON.stringify([
                  { index: 1, score: 3 },
                  { index: 2, score: 9 },
                  { index: 3, score: 6 },
                ]),
              },
            },
          ],
        }),
      });

      const result = await service.rerank('test query', chunks, 2);

      expect(result).toHaveLength(2);
      // chunk two scored 9, chunk three scored 6
      expect(result[0].id).toBe('2');
      expect(result[1].id).toBe('3');
    });

    it('should call OpenAI API with correct parameters', async () => {
      const chunks = [
        createChunk('1', 'chunk one', 0.9),
        createChunk('2', 'chunk two', 0.8),
        createChunk('3', 'chunk three', 0.7),
      ];

      mockFetch.mockResolvedValue({
        ok: true,
        json: async () => ({
          choices: [
            {
              message: {
                content: JSON.stringify([
                  { index: 1, score: 8 },
                  { index: 2, score: 5 },
                  { index: 3, score: 3 },
                ]),
              },
            },
          ],
        }),
      });

      await service.rerank('my query', chunks, 2);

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
    });

    it('should fall back to original order on API error', async () => {
      const chunks = [
        createChunk('1', 'chunk one', 0.9),
        createChunk('2', 'chunk two', 0.8),
        createChunk('3', 'chunk three', 0.7),
      ];

      mockFetch.mockResolvedValue({
        ok: false,
        status: 500,
        text: async () => 'Internal Server Error',
      });

      const result = await service.rerank('test query', chunks, 2);

      expect(result).toHaveLength(2);
      expect(result[0].id).toBe('1');
      expect(result[1].id).toBe('2');
    });

    it('should fall back to original order on network error', async () => {
      const chunks = [
        createChunk('1', 'chunk one', 0.9),
        createChunk('2', 'chunk two', 0.8),
        createChunk('3', 'chunk three', 0.7),
      ];

      mockFetch.mockRejectedValue(new Error('Network error'));

      const result = await service.rerank('test query', chunks, 2);

      expect(result).toHaveLength(2);
      expect(result[0].id).toBe('1');
      expect(result[1].id).toBe('2');
    });

    it('should handle invalid JSON response from LLM gracefully', async () => {
      const chunks = [
        createChunk('1', 'chunk one', 0.9),
        createChunk('2', 'chunk two', 0.8),
        createChunk('3', 'chunk three', 0.7),
      ];

      mockFetch.mockResolvedValue({
        ok: true,
        json: async () => ({
          choices: [
            {
              message: {
                content: 'not valid json at all',
              },
            },
          ],
        }),
      });

      // Should not throw — falls back to similarity-based scoring
      const result = await service.rerank('test query', chunks, 2);
      expect(result).toHaveLength(2);
    });

    it('should handle missing scores for some chunks by using similarity fallback', async () => {
      const chunks = [
        createChunk('1', 'chunk one', 0.9),
        createChunk('2', 'chunk two', 0.8),
        createChunk('3', 'chunk three', 0.7),
      ];

      mockFetch.mockResolvedValue({
        ok: true,
        json: async () => ({
          choices: [
            {
              message: {
                // Only score for index 2
                content: JSON.stringify([{ index: 2, score: 10 }]),
              },
            },
          ],
        }),
      });

      const result = await service.rerank('test query', chunks, 2);
      expect(result).toHaveLength(2);
      // chunk 2 scored 10, chunk 1 fallback = 0.9*10 = 9, chunk 3 = 0.7*10 = 7
      expect(result[0].id).toBe('2');
      expect(result[1].id).toBe('1');
    });
  });
});
