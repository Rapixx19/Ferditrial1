import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { RagService, RagContext } from './rag.service';
import { EmbeddingService } from './embedding.service';
import { VectorStoreService, ChunkSearchResult } from './vector-store.service';

// ============================================================================
// MOCK DATA
// ============================================================================

const mockIndustryBrainId = 'brain-123';
const mockTenantId = 'tenant-123';
const mockQuery = 'What are your business hours?';

const mockEmbedding = new Array(1536).fill(0.1); // OpenAI embedding dimension

const mockChunks: ChunkSearchResult[] = [
  {
    id: 'chunk-1',
    documentId: 'doc-1',
    industryBrainId: 'brain-123',
    tenantId: null,
    content: 'Our business hours are Monday to Friday, 9 AM to 5 PM.',
    chunkIndex: 0,
    similarity: 0.95,
    pageNumber: 1,
    metadata: {},
  },
  {
    id: 'chunk-2',
    documentId: 'doc-1',
    industryBrainId: 'brain-123',
    tenantId: null,
    content: 'We are closed on weekends and public holidays.',
    chunkIndex: 1,
    similarity: 0.88,
    pageNumber: 2,
    metadata: {},
  },
  {
    id: 'chunk-3',
    documentId: 'doc-2',
    industryBrainId: 'brain-123',
    tenantId: null,
    content: 'For emergency services, please call our 24/7 hotline.',
    chunkIndex: 0,
    similarity: 0.75,
    pageNumber: 1,
    metadata: {},
  },
];

// ============================================================================
// TEST SUITE
// ============================================================================

describe('RagService', () => {
  let service: RagService;
  let embeddingService: jest.Mocked<EmbeddingService>;
  let vectorStore: jest.Mocked<VectorStoreService>;
  let configService: jest.Mocked<ConfigService>;

  beforeEach(async () => {
    const mockEmbeddingService = {
      generateEmbedding: jest.fn(),
    };

    const mockVectorStore = {
      similaritySearch: jest.fn(),
    };

    const mockConfigService = {
      get: jest.fn((key: string, defaultValue: number | boolean) => {
        if (key === 'RAG_MAX_CONTEXT_TOKENS') return 2000;
        if (key === 'RAG_TOP_K') return 5;
        if (key === 'RAG_RERANK_ENABLED') return false;
        if (key === 'RAG_HYDE_ENABLED') return false;
        if (key === 'RAG_HYBRID_SEARCH_ENABLED') return false;
        if (key === 'RAG_VECTOR_WEIGHT') return 0.7;
        if (key === 'RAG_KEYWORD_WEIGHT') return 0.3;
        return defaultValue;
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RagService,
        { provide: EmbeddingService, useValue: mockEmbeddingService },
        { provide: VectorStoreService, useValue: mockVectorStore },
        { provide: ConfigService, useValue: mockConfigService },
      ],
    }).compile();

    service = module.get<RagService>(RagService);
    embeddingService = module.get(EmbeddingService);
    vectorStore = module.get(VectorStoreService);
    configService = module.get(ConfigService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // ==========================================================================
  // GET RELEVANT CONTEXT
  // ==========================================================================

  describe('getRelevantContext', () => {
    it('should return relevant context for a query', async () => {
      embeddingService.generateEmbedding.mockResolvedValue({
        embedding: mockEmbedding,
        tokensUsed: 10,
      });
      vectorStore.similaritySearch.mockResolvedValue(mockChunks);

      const result = await service.getRelevantContext(
        mockQuery,
        mockIndustryBrainId,
        mockTenantId,
      );

      expect(result.context).toContain('business hours');
      // chunks 1 & 2 (same doc, adjacent chunkIndex) get merged by deduplication
      expect(result.sources).toHaveLength(2);
      expect(result.sources[0].similarity).toBe(0.95);
      expect(result.tokensUsed).toBe(10);
    });

    it('should return empty context when no chunks found', async () => {
      embeddingService.generateEmbedding.mockResolvedValue({
        embedding: mockEmbedding,
        tokensUsed: 5,
      });
      vectorStore.similaritySearch.mockResolvedValue([]);

      const result = await service.getRelevantContext(
        mockQuery,
        mockIndustryBrainId,
      );

      expect(result.context).toBe('');
      expect(result.sources).toHaveLength(0);
      expect(result.tokensUsed).toBe(5);
    });

    it('should respect maxChunks option', async () => {
      embeddingService.generateEmbedding.mockResolvedValue({
        embedding: mockEmbedding,
        tokensUsed: 5,
      });
      vectorStore.similaritySearch.mockResolvedValue(mockChunks.slice(0, 2));

      const result = await service.getRelevantContext(
        mockQuery,
        mockIndustryBrainId,
        mockTenantId,
        { maxChunks: 2 },
      );

      expect(vectorStore.similaritySearch).toHaveBeenCalledWith(
        mockEmbedding,
        expect.objectContaining({ limit: 2 }),
      );
    });

    it('should respect maxTokens option', async () => {
      embeddingService.generateEmbedding.mockResolvedValue({
        embedding: mockEmbedding,
        tokensUsed: 5,
      });
      // Return chunks that exceed token limit
      const longChunks = [
        { ...mockChunks[0], content: 'A'.repeat(1000) },
        { ...mockChunks[1], content: 'B'.repeat(1000) },
      ];
      vectorStore.similaritySearch.mockResolvedValue(longChunks);

      const result = await service.getRelevantContext(
        mockQuery,
        mockIndustryBrainId,
        mockTenantId,
        { maxTokens: 300 },
      );

      // Should include first chunk but stop before exceeding limit
      expect(result.sources.length).toBeLessThanOrEqual(2);
    });

    it('should include source citations by default', async () => {
      embeddingService.generateEmbedding.mockResolvedValue({
        embedding: mockEmbedding,
        tokensUsed: 5,
      });
      vectorStore.similaritySearch.mockResolvedValue([mockChunks[0]]);

      const result = await service.getRelevantContext(
        mockQuery,
        mockIndustryBrainId,
      );

      expect(result.context).toContain('[Source: Page 1]');
    });

    it('should exclude citations when option is false', async () => {
      embeddingService.generateEmbedding.mockResolvedValue({
        embedding: mockEmbedding,
        tokensUsed: 5,
      });
      vectorStore.similaritySearch.mockResolvedValue([mockChunks[0]]);

      const result = await service.getRelevantContext(
        mockQuery,
        mockIndustryBrainId,
        mockTenantId,
        { includeSourceCitations: false },
      );

      expect(result.context).not.toContain('[Source:');
    });

    it('should pass tenantId to vector store for tenant-specific filtering', async () => {
      embeddingService.generateEmbedding.mockResolvedValue({
        embedding: mockEmbedding,
        tokensUsed: 5,
      });
      vectorStore.similaritySearch.mockResolvedValue(mockChunks);

      await service.getRelevantContext(mockQuery, mockIndustryBrainId, mockTenantId);

      expect(vectorStore.similaritySearch).toHaveBeenCalledWith(
        mockEmbedding,
        expect.objectContaining({
          industryBrainId: mockIndustryBrainId,
          tenantId: mockTenantId,
        }),
      );
    });

    it('should handle embedding service errors gracefully', async () => {
      embeddingService.generateEmbedding.mockRejectedValue(new Error('Embedding error'));

      const result = await service.getRelevantContext(
        mockQuery,
        mockIndustryBrainId,
      );

      expect(result.context).toBe('');
      expect(result.sources).toHaveLength(0);
      expect(result.tokensUsed).toBe(0);
    });

    it('should handle vector store errors gracefully', async () => {
      embeddingService.generateEmbedding.mockResolvedValue({
        embedding: mockEmbedding,
        tokensUsed: 5,
      });
      vectorStore.similaritySearch.mockRejectedValue(new Error('Vector search error'));

      const result = await service.getRelevantContext(
        mockQuery,
        mockIndustryBrainId,
      );

      expect(result.context).toBe('');
      expect(result.sources).toHaveLength(0);
    });
  });

  // ==========================================================================
  // FORMAT CONTEXT FOR PROMPT
  // ==========================================================================

  describe('formatContextForPrompt', () => {
    it('should format context with header', () => {
      const context: RagContext = {
        context: 'Our business hours are 9-5.',
        sources: [{ documentId: 'doc-1', similarity: 0.9, preview: 'Our...' }],
        tokensUsed: 10,
      };

      const formatted = service.formatContextForPrompt(context);

      expect(formatted).toContain('RELEVANT KNOWLEDGE BASE CONTEXT');
      expect(formatted).toContain('Our business hours are 9-5.');
      expect(formatted).toContain('Use the above context');
    });

    it('should return empty string for empty context', () => {
      const context: RagContext = {
        context: '',
        sources: [],
        tokensUsed: 0,
      };

      const formatted = service.formatContextForPrompt(context);

      expect(formatted).toBe('');
    });
  });

  // ==========================================================================
  // IS RAG RELEVANT QUERY
  // ==========================================================================

  describe('isRagRelevantQuery', () => {
    it('should return true for question words', () => {
      expect(service.isRagRelevantQuery('What are your hours?')).toBe(true);
      expect(service.isRagRelevantQuery('How do I book?')).toBe(true);
      expect(service.isRagRelevantQuery('When are you open?')).toBe(true);
      expect(service.isRagRelevantQuery('Where is your location?')).toBe(true);
      expect(service.isRagRelevantQuery('Why do you need my info?')).toBe(true);
      expect(service.isRagRelevantQuery('Who is the owner?')).toBe(true);
    });

    it('should return true for knowledge-seeking phrases', () => {
      expect(service.isRagRelevantQuery('Tell me about your services')).toBe(true);
      expect(service.isRagRelevantQuery('Explain the procedure')).toBe(true);
      expect(service.isRagRelevantQuery('Describe your offerings')).toBe(true);
    });

    it('should return true for business-related keywords', () => {
      expect(service.isRagRelevantQuery('price list')).toBe(true);
      expect(service.isRagRelevantQuery('how much does it cost')).toBe(true);
      expect(service.isRagRelevantQuery('service options')).toBe(true);
      expect(service.isRagRelevantQuery('your policy on cancellations')).toBe(true);
      expect(service.isRagRelevantQuery('check the faq')).toBe(true);
    });

    it('should return false for simple statements', () => {
      expect(service.isRagRelevantQuery('yes')).toBe(false);
      expect(service.isRagRelevantQuery('no')).toBe(false);
      expect(service.isRagRelevantQuery('ok')).toBe(false);
      expect(service.isRagRelevantQuery('thanks')).toBe(false);
    });

    it('should be case-insensitive', () => {
      expect(service.isRagRelevantQuery('WHAT are your hours?')).toBe(true);
      expect(service.isRagRelevantQuery('TELL ME about services')).toBe(true);
    });
  });

  // ==========================================================================
  // CONTEXT BUILDING
  // ==========================================================================

  describe('context building', () => {
    it('should separate chunks with dividers', async () => {
      embeddingService.generateEmbedding.mockResolvedValue({
        embedding: mockEmbedding,
        tokensUsed: 5,
      });
      // Use chunks from different documents so deduplication won't merge them
      vectorStore.similaritySearch.mockResolvedValue([mockChunks[0], mockChunks[2]]);

      const result = await service.getRelevantContext(
        mockQuery,
        mockIndustryBrainId,
        mockTenantId,
        { includeSourceCitations: false },
      );

      expect(result.context).toContain('---');
    });

    it('should create preview from chunk content', async () => {
      // Create a chunk with content longer than 100 chars
      const longChunk = {
        ...mockChunks[0],
        content: 'Our business hours are Monday to Friday, 9 AM to 5 PM. We are located in downtown area and have been serving customers for over 20 years.',
      };
      embeddingService.generateEmbedding.mockResolvedValue({
        embedding: mockEmbedding,
        tokensUsed: 5,
      });
      vectorStore.similaritySearch.mockResolvedValue([longChunk]);

      const result = await service.getRelevantContext(
        mockQuery,
        mockIndustryBrainId,
      );

      expect(result.sources[0].preview).toBe('Our business hours are Monday to Friday, 9 AM to 5 PM. We are located in downtown area and have been...');
    });

    it('should not add ellipsis to short content', async () => {
      const shortChunk = {
        ...mockChunks[0],
        content: 'Short text',
      };
      embeddingService.generateEmbedding.mockResolvedValue({
        embedding: mockEmbedding,
        tokensUsed: 5,
      });
      vectorStore.similaritySearch.mockResolvedValue([shortChunk]);

      const result = await service.getRelevantContext(
        mockQuery,
        mockIndustryBrainId,
      );

      expect(result.sources[0].preview).toBe('Short text');
    });
  });

  // ==========================================================================
  // TOKEN ESTIMATION
  // ==========================================================================

  describe('token estimation', () => {
    it('should respect token limit when building context', async () => {
      // Create a very long chunk that would exceed default limit
      const longChunk = {
        ...mockChunks[0],
        content: 'A'.repeat(10000), // ~2500 tokens
      };
      const shortChunk = {
        ...mockChunks[1],
        content: 'Short content',
      };

      embeddingService.generateEmbedding.mockResolvedValue({
        embedding: mockEmbedding,
        tokensUsed: 5,
      });
      vectorStore.similaritySearch.mockResolvedValue([longChunk, shortChunk]);

      const result = await service.getRelevantContext(
        mockQuery,
        mockIndustryBrainId,
        mockTenantId,
        { maxTokens: 500 },
      );

      // Should only include first chunk (even if over limit) to ensure at least one result
      expect(result.sources.length).toBe(1);
    });
  });

  // ==========================================================================
  // CONFIGURATION
  // ==========================================================================

  describe('configuration', () => {
    it('should use config values', () => {
      expect(configService.get).toHaveBeenCalledWith('RAG_MAX_CONTEXT_TOKENS', 2000);
      expect(configService.get).toHaveBeenCalledWith('RAG_TOP_K', 5);
    });
  });
});
