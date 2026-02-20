import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { EmbeddingService } from './embedding.service.js';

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

const mockSingleEmbeddingResponse = {
  data: [
    {
      embedding: new Array(1536).fill(0.01),
      index: 0,
    },
  ],
  usage: {
    prompt_tokens: 8,
    total_tokens: 8,
  },
};

const mockBatchEmbeddingResponse = {
  data: [
    { embedding: new Array(1536).fill(0.01), index: 0 },
    { embedding: new Array(1536).fill(0.02), index: 1 },
    { embedding: new Array(1536).fill(0.03), index: 2 },
  ],
  usage: {
    prompt_tokens: 24,
    total_tokens: 24,
  },
};

// ============================================================================
// TEST SUITE
// ============================================================================

describe('EmbeddingService (industry-brain)', () => {
  let service: EmbeddingService;

  beforeEach(async () => {
    const mockConfigService = {
      get: jest.fn((key: string, defaultValue: string | number) => {
        if (key === 'OPENAI_API_KEY') return 'test-api-key-123';
        if (key === 'OPENAI_EMBEDDING_MODEL') return 'text-embedding-ada-002';
        if (key === 'EMBEDDING_DIMENSIONS') return 1536;
        return defaultValue;
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EmbeddingService,
        { provide: ConfigService, useValue: mockConfigService },
      ],
    }).compile();

    service = module.get<EmbeddingService>(EmbeddingService);
  });

  afterEach(() => {
    global.fetch = originalFetch;
    jest.clearAllMocks();
  });

  // ==========================================================================
  // GENERATE EMBEDDING (SINGLE)
  // ==========================================================================

  describe('generateEmbedding', () => {
    it('should generate embedding for a text string', async () => {
      global.fetch = mockFetchResponse(mockSingleEmbeddingResponse);

      const result = await service.generateEmbedding('What are your business hours?');

      expect(result.embedding).toHaveLength(1536);
      expect(result.tokensUsed).toBe(8);
    });

    it('should call OpenAI API with correct model and input', async () => {
      global.fetch = mockFetchResponse(mockSingleEmbeddingResponse);

      await service.generateEmbedding('test input');

      expect(global.fetch).toHaveBeenCalledWith(
        'https://api.openai.com/v1/embeddings',
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({
            'Content-Type': 'application/json',
            Authorization: 'Bearer test-api-key-123',
          }),
        }),
      );

      // Verify the body contains the correct model and input
      const callArgs = (global.fetch as jest.Mock).mock.calls[0];
      const body = JSON.parse(callArgs[1].body);
      expect(body.model).toBe('text-embedding-ada-002');
      expect(body.input).toBe('test input');
    });

    it('should throw when API key is not configured', async () => {
      const mockConfig = {
        get: jest.fn((key: string, defaultValue: string | number) => {
          if (key === 'OPENAI_API_KEY') return '';
          return defaultValue;
        }),
      };

      const module = await Test.createTestingModule({
        providers: [
          EmbeddingService,
          { provide: ConfigService, useValue: mockConfig },
        ],
      }).compile();

      const unconfiguredService = module.get<EmbeddingService>(EmbeddingService);

      await expect(unconfiguredService.generateEmbedding('test')).rejects.toThrow(
        'OPENAI_API_KEY not configured',
      );
    });

    it('should throw on API error response', async () => {
      global.fetch = mockFetchResponse(
        { error: { message: 'Rate limit exceeded' } },
        false,
        429,
      );

      await expect(service.generateEmbedding('test')).rejects.toThrow('OpenAI API error');
    });

    it('should throw on network error', async () => {
      global.fetch = jest.fn().mockRejectedValue(new Error('Network failure'));

      await expect(service.generateEmbedding('test')).rejects.toThrow('Network failure');
    });
  });

  // ==========================================================================
  // GENERATE EMBEDDINGS (BATCH)
  // ==========================================================================

  describe('generateEmbeddings', () => {
    it('should generate embeddings for multiple texts', async () => {
      global.fetch = mockFetchResponse(mockBatchEmbeddingResponse);

      const results = await service.generateEmbeddings([
        'Text one',
        'Text two',
        'Text three',
      ]);

      expect(results).toHaveLength(3);
      results.forEach((result) => {
        expect(result.embedding).toHaveLength(1536);
        expect(result.tokensUsed).toBeGreaterThan(0);
      });
    });

    it('should return empty array for empty input', async () => {
      const results = await service.generateEmbeddings([]);

      expect(results).toHaveLength(0);
    });

    it('should throw when API key is not configured', async () => {
      const mockConfig = {
        get: jest.fn((key: string, defaultValue: string | number) => {
          if (key === 'OPENAI_API_KEY') return '';
          return defaultValue;
        }),
      };

      const module = await Test.createTestingModule({
        providers: [
          EmbeddingService,
          { provide: ConfigService, useValue: mockConfig },
        ],
      }).compile();

      const unconfiguredService = module.get<EmbeddingService>(EmbeddingService);

      await expect(unconfiguredService.generateEmbeddings(['test'])).rejects.toThrow(
        'OPENAI_API_KEY not configured',
      );
    });

    it('should throw on API error response', async () => {
      global.fetch = mockFetchResponse(
        { error: { message: 'Internal server error' } },
        false,
        500,
      );

      await expect(service.generateEmbeddings(['a', 'b'])).rejects.toThrow('OpenAI API error');
    });

    it('should sort results by index to maintain order', async () => {
      // Return results in reverse order
      const unorderedResponse = {
        data: [
          { embedding: new Array(1536).fill(0.03), index: 2 },
          { embedding: new Array(1536).fill(0.01), index: 0 },
          { embedding: new Array(1536).fill(0.02), index: 1 },
        ],
        usage: { prompt_tokens: 24, total_tokens: 24 },
      };
      global.fetch = mockFetchResponse(unorderedResponse);

      const results = await service.generateEmbeddings(['a', 'b', 'c']);

      // Results should be sorted by index
      expect(results[0].embedding[0]).toBe(0.01); // index 0
      expect(results[1].embedding[0]).toBe(0.02); // index 1
      expect(results[2].embedding[0]).toBe(0.03); // index 2
    });

    it('should distribute tokens evenly across results', async () => {
      global.fetch = mockFetchResponse(mockBatchEmbeddingResponse);

      const results = await service.generateEmbeddings(['a', 'b', 'c']);

      // 24 total tokens / 3 texts = 8 per text
      results.forEach((result) => {
        expect(result.tokensUsed).toBe(8);
      });
    });

    it('should pass all texts in a single API call', async () => {
      global.fetch = mockFetchResponse(mockBatchEmbeddingResponse);

      await service.generateEmbeddings(['one', 'two', 'three']);

      expect(global.fetch).toHaveBeenCalledTimes(1);

      const callArgs = (global.fetch as jest.Mock).mock.calls[0];
      const body = JSON.parse(callArgs[1].body);
      expect(body.input).toEqual(['one', 'two', 'three']);
    });

    it('should throw on network error', async () => {
      global.fetch = jest.fn().mockRejectedValue(new Error('Connection refused'));

      await expect(service.generateEmbeddings(['test'])).rejects.toThrow('Connection refused');
    });
  });

  // ==========================================================================
  // GET DIMENSIONS
  // ==========================================================================

  describe('getDimensions', () => {
    it('should return configured dimensions', () => {
      expect(service.getDimensions()).toBe(1536);
    });
  });

  // ==========================================================================
  // GET MODEL
  // ==========================================================================

  describe('getModel', () => {
    it('should return configured model name', () => {
      expect(service.getModel()).toBe('text-embedding-ada-002');
    });
  });

  // ==========================================================================
  // CONFIGURATION
  // ==========================================================================

  describe('configuration', () => {
    it('should use custom model from config', async () => {
      const customConfig = {
        get: jest.fn((key: string, defaultValue: string | number) => {
          if (key === 'OPENAI_API_KEY') return 'key';
          if (key === 'OPENAI_EMBEDDING_MODEL') return 'text-embedding-3-small';
          if (key === 'EMBEDDING_DIMENSIONS') return 1536;
          return defaultValue;
        }),
      };

      const module = await Test.createTestingModule({
        providers: [
          EmbeddingService,
          { provide: ConfigService, useValue: customConfig },
        ],
      }).compile();

      const customService = module.get<EmbeddingService>(EmbeddingService);
      expect(customService.getModel()).toBe('text-embedding-3-small');
    });

    it('should use custom dimensions from config', async () => {
      const customConfig = {
        get: jest.fn((key: string, defaultValue: string | number) => {
          if (key === 'OPENAI_API_KEY') return 'key';
          if (key === 'OPENAI_EMBEDDING_MODEL') return 'text-embedding-3-large';
          if (key === 'EMBEDDING_DIMENSIONS') return 3072;
          return defaultValue;
        }),
      };

      const module = await Test.createTestingModule({
        providers: [
          EmbeddingService,
          { provide: ConfigService, useValue: customConfig },
        ],
      }).compile();

      const customService = module.get<EmbeddingService>(EmbeddingService);
      expect(customService.getDimensions()).toBe(3072);
    });

    it('should use default values when config keys are missing', async () => {
      const emptyConfig = {
        get: jest.fn((_key: string, defaultValue: string | number) => defaultValue),
      };

      const module = await Test.createTestingModule({
        providers: [
          EmbeddingService,
          { provide: ConfigService, useValue: emptyConfig },
        ],
      }).compile();

      const defaultService = module.get<EmbeddingService>(EmbeddingService);
      expect(defaultService.getModel()).toBe('text-embedding-3-small');
      expect(defaultService.getDimensions()).toBe(1536);
    });
  });
});
