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

const mockEmbeddingResponse = {
  data: [
    {
      embedding: new Array(1536).fill(0.01),
      index: 0,
    },
  ],
  model: 'text-embedding-ada-002',
  usage: {
    prompt_tokens: 10,
    total_tokens: 10,
  },
};

const mockBatchEmbeddingResponse = {
  data: [
    { embedding: new Array(1536).fill(0.01), index: 0 },
    { embedding: new Array(1536).fill(0.02), index: 1 },
    { embedding: new Array(1536).fill(0.03), index: 2 },
  ],
  model: 'text-embedding-ada-002',
  usage: {
    prompt_tokens: 30,
    total_tokens: 30,
  },
};

// ============================================================================
// TEST SUITE
// ============================================================================

describe('EmbeddingService (knowledge-documents)', () => {
  let service: EmbeddingService;
  let configService: jest.Mocked<ConfigService>;

  beforeEach(async () => {
    const mockConfigService = {
      get: jest.fn((key: string, defaultValue: string | number) => {
        if (key === 'OPENAI_API_KEY') return 'test-api-key';
        if (key === 'OPENAI_EMBEDDING_MODEL') return 'text-embedding-ada-002';
        if (key === 'OPENAI_EMBEDDING_DIMENSIONS') return 1536;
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
    configService = module.get(ConfigService);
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
      expect(unconfiguredService.isConfigured()).toBe(false);
    });
  });

  // ==========================================================================
  // GET CONFIG
  // ==========================================================================

  describe('getConfig', () => {
    it('should return embedding configuration', () => {
      const config = service.getConfig();

      expect(config.model).toBe('text-embedding-ada-002');
      expect(config.dimensions).toBe(1536);
    });
  });

  // ==========================================================================
  // GENERATE EMBEDDING
  // ==========================================================================

  describe('generateEmbedding', () => {
    it('should generate embedding for valid text', async () => {
      global.fetch = mockFetchResponse(mockEmbeddingResponse);

      const result = await service.generateEmbedding('Test text for embedding');

      expect(result).not.toBeNull();
      expect(result!.embedding).toHaveLength(1536);
      expect(result!.model).toBe('text-embedding-ada-002');
      expect(result!.tokensUsed).toBe(10);
    });

    it('should return null when not configured', async () => {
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
      const result = await unconfiguredService.generateEmbedding('test');

      expect(result).toBeNull();
    });

    it('should return null for empty text', async () => {
      const result = await service.generateEmbedding('');

      expect(result).toBeNull();
    });

    it('should return null for whitespace-only text', async () => {
      const result = await service.generateEmbedding('   ');

      expect(result).toBeNull();
    });

    it('should return null when API returns error', async () => {
      global.fetch = mockFetchResponse({ error: 'Rate limited' }, false, 429);

      const result = await service.generateEmbedding('test text');

      expect(result).toBeNull();
    });

    it('should return null when API returns invalid data', async () => {
      global.fetch = mockFetchResponse({ data: [] });

      const result = await service.generateEmbedding('test text');

      expect(result).toBeNull();
    });

    it('should call OpenAI API with correct parameters', async () => {
      global.fetch = mockFetchResponse(mockEmbeddingResponse);

      await service.generateEmbedding('Hello world');

      expect(global.fetch).toHaveBeenCalledWith(
        'https://api.openai.com/v1/embeddings',
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({
            'Content-Type': 'application/json',
            Authorization: 'Bearer test-api-key',
          }),
        }),
      );
    });

    it('should handle fetch network errors gracefully', async () => {
      global.fetch = jest.fn().mockRejectedValue(new Error('Network error'));

      const result = await service.generateEmbedding('test');

      expect(result).toBeNull();
    });
  });

  // ==========================================================================
  // GENERATE EMBEDDINGS (BATCH)
  // ==========================================================================

  describe('generateEmbeddings', () => {
    it('should generate embeddings for multiple texts', async () => {
      global.fetch = mockFetchResponse(mockBatchEmbeddingResponse);

      const results = await service.generateEmbeddings(['text 1', 'text 2', 'text 3']);

      expect(results).toHaveLength(3);
      expect(results[0]).not.toBeNull();
      expect(results[1]).not.toBeNull();
      expect(results[2]).not.toBeNull();
    });

    it('should return all nulls when not configured', async () => {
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
      const results = await unconfiguredService.generateEmbeddings(['a', 'b']);

      expect(results).toEqual([null, null]);
    });

    it('should handle empty texts in batch by returning null for them', async () => {
      const responseWithTwo = {
        data: [
          { embedding: new Array(1536).fill(0.01), index: 0 },
          { embedding: new Array(1536).fill(0.02), index: 1 },
        ],
        model: 'text-embedding-ada-002',
        usage: { prompt_tokens: 20, total_tokens: 20 },
      };
      global.fetch = mockFetchResponse(responseWithTwo);

      const results = await service.generateEmbeddings(['valid', '', 'also valid']);

      // Empty text should return null, valid texts should have embeddings
      expect(results[1]).toBeNull();
    });

    it('should return all nulls when all texts are empty', async () => {
      const results = await service.generateEmbeddings(['', '   ', '']);

      expect(results).toEqual([null, null, null]);
    });

    it('should return all nulls on API error', async () => {
      global.fetch = mockFetchResponse({ error: 'Server error' }, false, 500);

      const results = await service.generateEmbeddings(['a', 'b']);

      expect(results).toEqual([null, null]);
    });
  });

  // ==========================================================================
  // COSINE SIMILARITY
  // ==========================================================================

  describe('cosineSimilarity', () => {
    it('should return 1 for identical vectors', () => {
      const vec = [1, 0, 0];
      const similarity = service.cosineSimilarity(vec, vec);

      expect(similarity).toBeCloseTo(1, 5);
    });

    it('should return 0 for orthogonal vectors', () => {
      const vecA = [1, 0, 0];
      const vecB = [0, 1, 0];
      const similarity = service.cosineSimilarity(vecA, vecB);

      expect(similarity).toBeCloseTo(0, 5);
    });

    it('should return -1 for opposite vectors', () => {
      const vecA = [1, 0, 0];
      const vecB = [-1, 0, 0];
      const similarity = service.cosineSimilarity(vecA, vecB);

      expect(similarity).toBeCloseTo(-1, 5);
    });

    it('should throw for vectors of different dimensions', () => {
      expect(() => {
        service.cosineSimilarity([1, 2, 3], [1, 2]);
      }).toThrow('Vectors must have the same dimensions');
    });

    it('should return 0 for zero vectors', () => {
      const similarity = service.cosineSimilarity([0, 0, 0], [1, 2, 3]);

      expect(similarity).toBe(0);
    });

    it('should handle high-dimensional vectors', () => {
      const vecA = new Array(1536).fill(0.1);
      const vecB = new Array(1536).fill(0.1);
      const similarity = service.cosineSimilarity(vecA, vecB);

      expect(similarity).toBeCloseTo(1, 5);
    });
  });

  // ==========================================================================
  // SEMANTIC SEARCH
  // ==========================================================================

  describe('semanticSearch', () => {
    const items = [
      { item: { id: 'a', text: 'Healthcare' }, embedding: [1, 0, 0] },
      { item: { id: 'b', text: 'Finance' }, embedding: [0, 1, 0] },
      { item: { id: 'c', text: 'Tech' }, embedding: [0, 0, 1] },
    ];

    it('should return items sorted by similarity (highest first)', () => {
      const queryEmbedding = [1, 0, 0]; // Same direction as 'Healthcare'

      const results = service.semanticSearch(queryEmbedding, items);

      expect(results[0].item.id).toBe('a');
      expect(results[0].score).toBeCloseTo(1, 5);
    });

    it('should respect limit option', () => {
      const results = service.semanticSearch([1, 1, 1], items, { limit: 2 });

      expect(results).toHaveLength(2);
    });

    it('should respect minScore option', () => {
      const queryEmbedding = [1, 0, 0];

      const results = service.semanticSearch(queryEmbedding, items, { minScore: 0.5 });

      // Only 'Healthcare' should pass the 0.5 threshold
      expect(results).toHaveLength(1);
      expect(results[0].item.id).toBe('a');
    });

    it('should return all results when limit is 0', () => {
      const results = service.semanticSearch([1, 1, 1], items, { limit: 0 });

      expect(results).toHaveLength(3);
    });

    it('should handle empty items array', () => {
      const results = service.semanticSearch([1, 0, 0], []);

      expect(results).toHaveLength(0);
    });
  });

  // ==========================================================================
  // CREATE SEARCHABLE TEXT
  // ==========================================================================

  describe('createSearchableText', () => {
    it('should combine title and content', () => {
      const result = service.createSearchableText('My Doc', 'This is the content.');

      expect(result).toContain('Title: My Doc');
      expect(result).toContain('Content: This is the content.');
    });

    it('should handle title only', () => {
      const result = service.createSearchableText('My Doc', null);

      expect(result).toBe('Title: My Doc');
    });

    it('should skip base64 encoded content', () => {
      const base64Content = 'A'.repeat(200); // Looks like base64

      const result = service.createSearchableText('Doc', base64Content);

      expect(result).toBe('Title: Doc');
    });

    it('should include normal text content', () => {
      const result = service.createSearchableText(
        'FAQ',
        'What are your hours? We are open 9-5 Monday through Friday.',
      );

      expect(result).toContain('Content:');
      expect(result).toContain('What are your hours?');
    });

    it('should include client-edited summary when provided', () => {
      const result = service.createSearchableText(
        'Policies',
        'Full text content here.',
        'Client-verified summary of policies.',
      );

      expect(result).toContain('Title: Policies');
      expect(result).toContain('Summary (verified): Client-verified summary of policies.');
      expect(result).toContain('Content: Full text content here.');
    });

    it('should place client summary between title and content', () => {
      const result = service.createSearchableText(
        'Doc',
        'Content text.',
        'Summary text.',
      );

      const titleIndex = result.indexOf('Title: Doc');
      const summaryIndex = result.indexOf('Summary (verified): Summary text.');
      const contentIndex = result.indexOf('Content: Content text.');

      expect(titleIndex).toBeLessThan(summaryIndex);
      expect(summaryIndex).toBeLessThan(contentIndex);
    });

    it('should not include summary section when clientEditedSummary is null', () => {
      const result = service.createSearchableText('Doc', 'Content.', null);

      expect(result).not.toContain('Summary (verified)');
      expect(result).toContain('Title: Doc');
      expect(result).toContain('Content: Content.');
    });

    it('should not include summary section when clientEditedSummary is undefined', () => {
      const result = service.createSearchableText('Doc', 'Content.');

      expect(result).not.toContain('Summary (verified)');
    });

    it('should handle all three params with base64 content (skip content, include summary)', () => {
      const base64Content = 'A'.repeat(200);
      const result = service.createSearchableText(
        'Binary Doc',
        base64Content,
        'Human-readable summary of binary doc.',
      );

      expect(result).toContain('Title: Binary Doc');
      expect(result).toContain('Summary (verified): Human-readable summary of binary doc.');
      expect(result).not.toContain('Content:');
    });
  });
});
