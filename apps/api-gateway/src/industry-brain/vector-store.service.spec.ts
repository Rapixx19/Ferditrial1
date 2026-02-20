import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { VectorStoreService, ChunkWithEmbedding, SearchOptions } from './vector-store.service.js';
import { PrismaService } from '../database/prisma.service.js';

// ============================================================================
// MOCK DATA
// ============================================================================

const mockEmbedding = [0.1, 0.2, 0.3, 0.4, 0.5];

const mockChunk: ChunkWithEmbedding = {
  documentId: 'doc-1',
  industryBrainId: 'brain-1',
  tenantId: 'tenant-1',
  content: 'This is a test chunk about healthcare services.',
  chunkIndex: 0,
  pageNumber: 1,
  metadata: { section: 'introduction' },
  embedding: mockEmbedding,
};

const mockSearchResult = [
  {
    id: 'chunk-1',
    documentId: 'doc-1',
    industryBrainId: 'brain-1',
    tenantId: null,
    content: 'Healthcare services include...',
    chunkIndex: 0,
    pageNumber: 1,
    metadata: {},
    similarity: 0.92,
  },
  {
    id: 'chunk-2',
    documentId: 'doc-1',
    industryBrainId: 'brain-1',
    tenantId: 'tenant-1',
    content: 'Additional tenant-specific info...',
    chunkIndex: 1,
    pageNumber: 2,
    metadata: {},
    similarity: 0.85,
  },
];

// ============================================================================
// TEST SUITE
// ============================================================================

describe('VectorStoreService', () => {
  let service: VectorStoreService;
  let prisma: Record<string, any>;
  let mockQueryRawUnsafe: jest.Mock;

  beforeEach(async () => {
    mockQueryRawUnsafe = jest.fn();

    prisma = {
      $queryRaw: jest.fn(),
      $queryRawUnsafe: jest.fn().mockResolvedValue([{ id: 'chunk-id' }]),
      $executeRaw: jest.fn(),
      $transaction: jest.fn((cb: (tx: any) => Promise<any>) =>
        cb({
          $executeRawUnsafe: jest.fn(),
          $queryRawUnsafe: mockQueryRawUnsafe,
        }),
      ),
      knowledgeChunk: {
        count: jest.fn(),
      },
    };

    const mockConfigService = {
      get: jest.fn((key: string, defaultValue: number | boolean) => {
        if (key === 'RAG_SIMILARITY_THRESHOLD') return 0.7;
        if (key === 'RAG_TOP_K') return 5;
        if (key === 'RAG_HNSW_EF_SEARCH') return 64;
        if (key === 'RAG_ADAPTIVE_EF_SEARCH') return false;
        if (key === 'RAG_ADAPTIVE_EF_SEARCH_HIGH') return 200;
        if (key === 'RAG_ADAPTIVE_RETRY_THRESHOLD') return 0.75;
        return defaultValue;
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        VectorStoreService,
        { provide: PrismaService, useValue: prisma },
        { provide: ConfigService, useValue: mockConfigService },
      ],
    }).compile();

    service = module.get<VectorStoreService>(VectorStoreService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // ==========================================================================
  // STORE CHUNK
  // ==========================================================================

  describe('storeChunk', () => {
    it('should store a chunk and return its id', async () => {
      prisma.$queryRaw.mockResolvedValue([{ id: 'new-chunk-1' }]);

      const id = await service.storeChunk(mockChunk);

      expect(id).toBe('new-chunk-1');
      expect(prisma.$queryRaw).toHaveBeenCalled();
    });

    it('should handle chunk without optional fields', async () => {
      prisma.$queryRaw.mockResolvedValue([{ id: 'new-chunk-2' }]);

      const minimalChunk: ChunkWithEmbedding = {
        documentId: 'doc-1',
        content: 'Minimal chunk content',
        chunkIndex: 0,
        embedding: mockEmbedding,
      };

      const id = await service.storeChunk(minimalChunk);

      expect(id).toBe('new-chunk-2');
    });
  });

  // ==========================================================================
  // STORE CHUNKS (BATCH)
  // ==========================================================================

  describe('storeChunks', () => {
    it('should store multiple chunks and return all ids', async () => {
      // Mock batch insert returning all IDs at once
      prisma.$queryRawUnsafe.mockResolvedValueOnce([
        { id: 'chunk-a' },
        { id: 'chunk-b' },
        { id: 'chunk-c' },
      ]);

      const chunks: ChunkWithEmbedding[] = [
        { ...mockChunk, chunkIndex: 0 },
        { ...mockChunk, chunkIndex: 1 },
        { ...mockChunk, chunkIndex: 2 },
      ];

      const ids = await service.storeChunks(chunks);

      expect(ids).toHaveLength(3);
      expect(ids).toEqual(['chunk-a', 'chunk-b', 'chunk-c']);
      // Batch insert: one call for all 3 chunks
      expect(prisma.$queryRawUnsafe).toHaveBeenCalledTimes(1);
    });

    it('should handle empty chunks array', async () => {
      const ids = await service.storeChunks([]);

      expect(ids).toHaveLength(0);
      expect(prisma.$queryRawUnsafe).not.toHaveBeenCalled();
    });

    it('should process large batches in groups of 100', async () => {
      // Create 150 chunks - should result in 2 batches (100 + 50)
      const chunks: ChunkWithEmbedding[] = Array.from({ length: 150 }, (_, i) => ({
        ...mockChunk,
        chunkIndex: i,
      }));

      // First batch returns 100 IDs, second batch returns 50 IDs
      const batch1Ids = Array.from({ length: 100 }, (_, i) => ({ id: `chunk-${i}` }));
      const batch2Ids = Array.from({ length: 50 }, (_, i) => ({ id: `chunk-${100 + i}` }));
      prisma.$queryRawUnsafe
        .mockResolvedValueOnce(batch1Ids)
        .mockResolvedValueOnce(batch2Ids);

      const ids = await service.storeChunks(chunks);

      expect(ids).toHaveLength(150);
      // Batch insert: 2 calls (100 chunks + 50 chunks)
      expect(prisma.$queryRawUnsafe).toHaveBeenCalledTimes(2);
    });
  });

  // ==========================================================================
  // SIMILARITY SEARCH
  // ==========================================================================

  describe('similaritySearch', () => {
    it('should search with industry brain filter only (no tenant)', async () => {
      mockQueryRawUnsafe.mockResolvedValue(mockSearchResult.slice(0, 1));

      const options: SearchOptions = {
        industryBrainId: 'brain-1',
      };

      const results = await service.similaritySearch(mockEmbedding, options);

      expect(results).toHaveLength(1);
      expect(mockQueryRawUnsafe).toHaveBeenCalled();
    });

    it('should search with tenant filter when tenantId provided', async () => {
      mockQueryRawUnsafe.mockResolvedValue(mockSearchResult);

      const options: SearchOptions = {
        industryBrainId: 'brain-1',
        tenantId: 'tenant-1',
      };

      const results = await service.similaritySearch(mockEmbedding, options);

      expect(results).toHaveLength(2);
    });

    it('should use custom limit when provided', async () => {
      mockQueryRawUnsafe.mockResolvedValue([mockSearchResult[0]]);

      const options: SearchOptions = {
        industryBrainId: 'brain-1',
        limit: 1,
      };

      const results = await service.similaritySearch(mockEmbedding, options);

      expect(results).toHaveLength(1);
    });

    it('should use custom similarity threshold when provided', async () => {
      mockQueryRawUnsafe.mockResolvedValue([]);

      const options: SearchOptions = {
        industryBrainId: 'brain-1',
        similarityThreshold: 0.99,
      };

      const results = await service.similaritySearch(mockEmbedding, options);

      expect(results).toHaveLength(0);
    });

    it('should return empty array when no similar chunks found', async () => {
      mockQueryRawUnsafe.mockResolvedValue([]);

      const results = await service.similaritySearch(mockEmbedding, {
        industryBrainId: 'brain-1',
      });

      expect(results).toHaveLength(0);
    });

    it('should pass documentIds as a parameterized value', async () => {
      mockQueryRawUnsafe.mockResolvedValue([mockSearchResult[0]]);

      const options: SearchOptions = {
        industryBrainId: 'brain-1',
        documentIds: ['doc-1', 'doc-2'],
      };

      await service.similaritySearch(mockEmbedding, options);

      // Verify the SQL contains the parameterized documentIds clause
      const sql = mockQueryRawUnsafe.mock.calls[0][0] as string;
      expect(sql).toContain('document_id = ANY($');
      // Verify documentIds are passed as a parameter, not interpolated
      const params = mockQueryRawUnsafe.mock.calls[0].slice(1);
      expect(params).toContain(options.documentIds);
    });

    it('should pass metadataFilter as a parameterized value', async () => {
      mockQueryRawUnsafe.mockResolvedValue([mockSearchResult[0]]);

      const options: SearchOptions = {
        industryBrainId: 'brain-1',
        metadataFilter: { section: 'introduction' },
      };

      await service.similaritySearch(mockEmbedding, options);

      const sql = mockQueryRawUnsafe.mock.calls[0][0] as string;
      expect(sql).toContain('metadata @> $');
      const params = mockQueryRawUnsafe.mock.calls[0].slice(1);
      expect(params).toContain(JSON.stringify({ section: 'introduction' }));
    });
  });

  // ==========================================================================
  // HYBRID SEARCH
  // ==========================================================================

  describe('hybridSearch', () => {
    it('should perform hybrid search and return results', async () => {
      mockQueryRawUnsafe.mockResolvedValue(mockSearchResult);

      const results = await service.hybridSearch(
        mockEmbedding,
        'healthcare services',
        { industryBrainId: 'brain-1' },
      );

      expect(results).toHaveLength(2);
      expect(mockQueryRawUnsafe).toHaveBeenCalled();
    });

    it('should include tenant filter when tenantId is provided', async () => {
      mockQueryRawUnsafe.mockResolvedValue(mockSearchResult);

      await service.hybridSearch(
        mockEmbedding,
        'healthcare services',
        { industryBrainId: 'brain-1', tenantId: 'tenant-1' },
      );

      const sql = mockQueryRawUnsafe.mock.calls[0][0] as string;
      expect(sql).toContain('tenant_id = $');
      const params = mockQueryRawUnsafe.mock.calls[0].slice(1);
      expect(params).toContain('tenant-1');
    });

    it('should return empty array when no results found', async () => {
      mockQueryRawUnsafe.mockResolvedValue([]);

      const results = await service.hybridSearch(
        mockEmbedding,
        'obscure query',
        { industryBrainId: 'brain-1' },
      );

      expect(results).toHaveLength(0);
    });

    it('should pass weights as parameterized values', async () => {
      mockQueryRawUnsafe.mockResolvedValue([]);

      await service.hybridSearch(
        mockEmbedding,
        'healthcare',
        { industryBrainId: 'brain-1', vectorWeight: 0.6, keywordWeight: 0.4 },
      );

      const params = mockQueryRawUnsafe.mock.calls[0].slice(1);
      expect(params).toContain(0.6);
      expect(params).toContain(0.4);
    });
  });

  // ==========================================================================
  // DELETE BY DOCUMENT
  // ==========================================================================

  describe('deleteByDocument', () => {
    it('should delete all chunks for a document', async () => {
      prisma.$executeRaw.mockResolvedValue(5);

      const count = await service.deleteByDocument('doc-1');

      expect(count).toBe(5);
      expect(prisma.$executeRaw).toHaveBeenCalled();
    });

    it('should return 0 when no chunks exist for document', async () => {
      prisma.$executeRaw.mockResolvedValue(0);

      const count = await service.deleteByDocument('empty-doc');

      expect(count).toBe(0);
    });
  });

  // ==========================================================================
  // DELETE BY INDUSTRY BRAIN
  // ==========================================================================

  describe('deleteByIndustryBrain', () => {
    it('should delete all chunks for an industry brain', async () => {
      prisma.$executeRaw.mockResolvedValue(20);

      const count = await service.deleteByIndustryBrain('brain-1');

      expect(count).toBe(20);
      expect(prisma.$executeRaw).toHaveBeenCalled();
    });
  });

  // ==========================================================================
  // DELETE BY TENANT
  // ==========================================================================

  describe('deleteByTenant', () => {
    it('should delete all chunks for a tenant', async () => {
      prisma.$executeRaw.mockResolvedValue(15);

      const count = await service.deleteByTenant('tenant-1');

      expect(count).toBe(15);
      expect(prisma.$executeRaw).toHaveBeenCalled();
    });
  });

  // ==========================================================================
  // GET CHUNK COUNT
  // ==========================================================================

  describe('getChunkCount', () => {
    it('should return chunk count for a document', async () => {
      prisma.knowledgeChunk.count.mockResolvedValue(10);

      const count = await service.getChunkCount('doc-1');

      expect(count).toBe(10);
      expect(prisma.knowledgeChunk.count).toHaveBeenCalledWith({
        where: { documentId: 'doc-1' },
      });
    });

    it('should return 0 when no chunks exist', async () => {
      prisma.knowledgeChunk.count.mockResolvedValue(0);

      const count = await service.getChunkCount('empty-doc');

      expect(count).toBe(0);
    });
  });

  // ==========================================================================
  // CHECK VECTOR EXTENSION
  // ==========================================================================

  describe('checkVectorExtension', () => {
    it('should return true when pgvector is available', async () => {
      prisma.$queryRaw.mockResolvedValue([]);

      const result = await service.checkVectorExtension();

      expect(result).toBe(true);
    });

    it('should return false when pgvector is not available', async () => {
      prisma.$queryRaw.mockRejectedValue(new Error('type "vector" does not exist'));

      const result = await service.checkVectorExtension();

      expect(result).toBe(false);
    });
  });

  // ==========================================================================
  // ERROR HANDLING
  // ==========================================================================

  describe('error handling', () => {
    it('should propagate database errors in storeChunk', async () => {
      prisma.$queryRaw.mockRejectedValue(new Error('Insert failed'));

      await expect(service.storeChunk(mockChunk)).rejects.toThrow('Insert failed');
    });

    it('should propagate database errors in deleteByDocument', async () => {
      prisma.$executeRaw.mockRejectedValue(new Error('Delete failed'));

      await expect(service.deleteByDocument('doc-1')).rejects.toThrow('Delete failed');
    });

    it('should propagate database errors in similaritySearch', async () => {
      mockQueryRawUnsafe.mockRejectedValue(new Error('Search failed'));

      await expect(
        service.similaritySearch(mockEmbedding, { industryBrainId: 'brain-1' }),
      ).rejects.toThrow('Search failed');
    });

    it('should propagate database errors in hybridSearch', async () => {
      mockQueryRawUnsafe.mockRejectedValue(new Error('Hybrid search failed'));

      await expect(
        service.hybridSearch(mockEmbedding, 'test', { industryBrainId: 'brain-1' }),
      ).rejects.toThrow('Hybrid search failed');
    });
  });
});
