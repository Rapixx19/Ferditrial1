import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { DocumentProcessorService } from './document-processor.service.js';
import { EmbeddingService } from './embedding.service.js';
import { ChunkingService } from './chunking.service.js';
import { VectorStoreService } from './vector-store.service.js';
import { PrismaService } from '../database/prisma.service.js';

// ============================================================================
// MOCK DATA
// ============================================================================

const mockDocumentId = 'doc-1';
const mockJobId = 'job-1';

const mockDocument = {
  id: mockDocumentId,
  title: 'Test Document',
  type: 'txt',
  industryId: 'industry-1',
  tenantId: null,
  fileUrl: 'pending-upload',
  extractedText: null,
  embeddedAt: null,
  deletedAt: null,
  industry: { id: 'industry-1', name: 'Healthcare' },
  tenant: null,
};

const mockIndustryBrain = {
  id: 'brain-1',
  industryId: 'industry-1',
};

const mockJob = {
  id: mockJobId,
  documentId: mockDocumentId,
  status: 'processing',
  progress: 0,
  chunksTotal: 0,
  chunksProcessed: 0,
  error: null,
  startedAt: new Date(),
  completedAt: null,
  createdAt: new Date(),
};

const mockChunks = [
  { content: 'Chunk 1 content', index: 0, startOffset: 0, endOffset: 50 },
  { content: 'Chunk 2 content', index: 1, startOffset: 40, endOffset: 90 },
  { content: 'Chunk 3 content', index: 2, startOffset: 80, endOffset: 130 },
];

const mockEmbeddingResult = {
  embedding: new Array(1536).fill(0.01),
  tokensUsed: 10,
};

// ============================================================================
// TEST SUITE
// ============================================================================

describe('DocumentProcessorService', () => {
  let service: DocumentProcessorService;
  let prisma: Record<string, any>;
  let embeddingService: jest.Mocked<EmbeddingService>;
  let chunkingService: jest.Mocked<ChunkingService>;
  let vectorStore: jest.Mocked<VectorStoreService>;

  beforeEach(async () => {
    prisma = {
      knowledgeDocument: {
        findUnique: jest.fn(),
        update: jest.fn(),
      },
      industryBrain: {
        findUnique: jest.fn(),
      },
      indexingJob: {
        findFirst: jest.fn(),
        upsert: jest.fn(),
        update: jest.fn(),
      },
    };

    const mockEmbeddingSvc = {
      generateEmbedding: jest.fn(),
      generateEmbeddings: jest.fn(),
      getModel: jest.fn().mockReturnValue('text-embedding-ada-002'),
    };

    const mockChunkingSvc = {
      chunkText: jest.fn(),
      chunkTextWithPages: jest.fn(),
      addContextualHeader: jest.fn((content: string) => content),
    };

    const mockVectorStoreSvc = {
      storeChunks: jest.fn(),
      deleteByDocument: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DocumentProcessorService,
        { provide: PrismaService, useValue: prisma },
        { provide: EmbeddingService, useValue: mockEmbeddingSvc },
        { provide: ChunkingService, useValue: mockChunkingSvc },
        { provide: VectorStoreService, useValue: mockVectorStoreSvc },
      ],
    }).compile();

    service = module.get<DocumentProcessorService>(DocumentProcessorService);
    embeddingService = module.get(EmbeddingService);
    chunkingService = module.get(ChunkingService);
    vectorStore = module.get(VectorStoreService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // ==========================================================================
  // PROCESS DOCUMENT
  // ==========================================================================

  describe('processDocument', () => {
    const setupSuccessMocks = () => {
      // Job creation
      prisma.indexingJob.findFirst.mockResolvedValue(null);
      prisma.indexingJob.upsert.mockResolvedValue(mockJob);
      prisma.indexingJob.update.mockResolvedValue(mockJob);

      // Document lookup
      prisma.knowledgeDocument.findUnique.mockResolvedValue(mockDocument);
      prisma.knowledgeDocument.update.mockResolvedValue(mockDocument);

      // Industry brain lookup
      prisma.industryBrain.findUnique.mockResolvedValue(mockIndustryBrain);

      // Chunking
      chunkingService.chunkText.mockReturnValue(mockChunks);

      // Embeddings
      embeddingService.generateEmbeddings.mockResolvedValue(
        mockChunks.map(() => mockEmbeddingResult),
      );

      // Vector store
      vectorStore.storeChunks.mockResolvedValue(['id-1', 'id-2', 'id-3']);
    };

    it('should process a text document successfully', async () => {
      setupSuccessMocks();

      const buffer = Buffer.from('This is the document text content.');
      const result = await service.processDocument(mockDocumentId, buffer, 'text/plain');

      expect(result.status).toBe('completed');
      expect(result.chunksCreated).toBe(3);
      expect(result.documentId).toBe(mockDocumentId);
    });

    it('should extract text from plain text files', async () => {
      setupSuccessMocks();

      const content = 'Hello world from the document.';
      const buffer = Buffer.from(content);

      await service.processDocument(mockDocumentId, buffer, 'text/plain');

      expect(chunkingService.chunkText).toHaveBeenCalledWith(content);
    });

    it('should chunk the extracted text', async () => {
      setupSuccessMocks();

      const buffer = Buffer.from('Document content here.');
      await service.processDocument(mockDocumentId, buffer, 'text/plain');

      expect(chunkingService.chunkText).toHaveBeenCalled();
    });

    it('should generate embeddings for all chunks', async () => {
      setupSuccessMocks();

      const buffer = Buffer.from('Document content.');
      await service.processDocument(mockDocumentId, buffer, 'text/plain');

      expect(embeddingService.generateEmbeddings).toHaveBeenCalledWith(
        mockChunks.map((c) => c.content),
      );
    });

    it('should store chunks in vector store', async () => {
      setupSuccessMocks();

      const buffer = Buffer.from('Document content.');
      await service.processDocument(mockDocumentId, buffer, 'text/plain');

      expect(vectorStore.storeChunks).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.objectContaining({
            documentId: mockDocumentId,
            industryBrainId: 'brain-1',
            content: 'Chunk 1 content',
            chunkIndex: 0,
          }),
        ]),
      );
    });

    it('should update document with extracted text and embedding info', async () => {
      setupSuccessMocks();

      const buffer = Buffer.from('Document text.');
      await service.processDocument(mockDocumentId, buffer, 'text/plain');

      expect(prisma.knowledgeDocument.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: mockDocumentId },
          data: expect.objectContaining({
            extractedText: 'Document text.',
            embeddedAt: expect.any(Date),
            embeddingModel: 'text-embedding-ada-002',
          }),
        }),
      );
    });

    it('should return failed status when no text extracted', async () => {
      prisma.indexingJob.findFirst.mockResolvedValue(null);
      prisma.indexingJob.upsert.mockResolvedValue(mockJob);
      prisma.indexingJob.update.mockResolvedValue(mockJob);

      const emptyBuffer = Buffer.from('');
      const result = await service.processDocument(mockDocumentId, emptyBuffer, 'text/plain');

      expect(result.status).toBe('failed');
      expect(result.error).toContain('No text could be extracted');
    });

    it('should return failed status when document not found', async () => {
      prisma.indexingJob.findFirst.mockResolvedValue(null);
      prisma.indexingJob.upsert.mockResolvedValue(mockJob);
      prisma.indexingJob.update.mockResolvedValue(mockJob);
      prisma.knowledgeDocument.findUnique.mockResolvedValue(null);
      chunkingService.chunkText.mockReturnValue(mockChunks);

      const buffer = Buffer.from('Some content');
      const result = await service.processDocument(mockDocumentId, buffer, 'text/plain');

      expect(result.status).toBe('failed');
      expect(result.error).toContain('Document not found');
    });

    it('should return failed status for unsupported file types', async () => {
      prisma.indexingJob.findFirst.mockResolvedValue(null);
      prisma.indexingJob.upsert.mockResolvedValue(mockJob);
      prisma.indexingJob.update.mockResolvedValue(mockJob);

      const buffer = Buffer.from('data');
      const result = await service.processDocument(mockDocumentId, buffer, 'application/zip');

      expect(result.status).toBe('failed');
      expect(result.error).toContain('Unsupported file type');
    });

    it('should handle embedding generation failure', async () => {
      prisma.indexingJob.findFirst.mockResolvedValue(null);
      prisma.indexingJob.upsert.mockResolvedValue(mockJob);
      prisma.indexingJob.update.mockResolvedValue(mockJob);
      prisma.knowledgeDocument.findUnique.mockResolvedValue(mockDocument);
      prisma.industryBrain.findUnique.mockResolvedValue(mockIndustryBrain);
      chunkingService.chunkText.mockReturnValue(mockChunks);
      embeddingService.generateEmbeddings.mockRejectedValue(new Error('API rate limit'));

      const buffer = Buffer.from('Content');
      const result = await service.processDocument(mockDocumentId, buffer, 'text/plain');

      expect(result.status).toBe('failed');
      expect(result.error).toContain('API rate limit');
    });

    it('should update job progress during processing', async () => {
      setupSuccessMocks();

      const buffer = Buffer.from('Content');
      await service.processDocument(mockDocumentId, buffer, 'text/plain');

      // Should have been called multiple times for progress updates
      expect(prisma.indexingJob.update).toHaveBeenCalled();
    });

    it('should mark job as completed on success', async () => {
      setupSuccessMocks();

      const buffer = Buffer.from('Content');
      await service.processDocument(mockDocumentId, buffer, 'text/plain');

      expect(prisma.indexingJob.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: 'completed',
            progress: 100,
          }),
        }),
      );
    });

    it('should mark job as failed on error', async () => {
      prisma.indexingJob.findFirst.mockResolvedValue(null);
      prisma.indexingJob.upsert.mockResolvedValue(mockJob);
      prisma.indexingJob.update.mockResolvedValue(mockJob);

      const buffer = Buffer.from('');
      await service.processDocument(mockDocumentId, buffer, 'text/plain');

      expect(prisma.indexingJob.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: 'failed',
            error: expect.any(String),
          }),
        }),
      );
    });

    it('should handle document without industry (tenant-only)', async () => {
      prisma.indexingJob.findFirst.mockResolvedValue(null);
      prisma.indexingJob.upsert.mockResolvedValue(mockJob);
      prisma.indexingJob.update.mockResolvedValue(mockJob);
      prisma.knowledgeDocument.findUnique.mockResolvedValue({
        ...mockDocument,
        industryId: null,
        tenantId: 'tenant-1',
        tenant: { id: 'tenant-1' },
      });
      prisma.knowledgeDocument.update.mockResolvedValue(mockDocument);
      chunkingService.chunkText.mockReturnValue(mockChunks);
      embeddingService.generateEmbeddings.mockResolvedValue(
        mockChunks.map(() => mockEmbeddingResult),
      );
      vectorStore.storeChunks.mockResolvedValue(['id-1', 'id-2', 'id-3']);

      const buffer = Buffer.from('Tenant document content');
      const result = await service.processDocument(mockDocumentId, buffer, 'text/plain');

      expect(result.status).toBe('completed');
      // Industry brain should be null for tenant-only docs
      expect(vectorStore.storeChunks).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.objectContaining({
            industryBrainId: undefined,
            tenantId: 'tenant-1',
          }),
        ]),
      );
    });
  });

  // ==========================================================================
  // GET PROGRESS
  // ==========================================================================

  describe('getProgress', () => {
    it('should return progress for an existing job', async () => {
      prisma.indexingJob.findFirst.mockResolvedValue({
        ...mockJob,
        status: 'processing',
        progress: 50,
        chunksTotal: 10,
        chunksProcessed: 5,
      });

      const progress = await service.getProgress(mockDocumentId);

      expect(progress).not.toBeNull();
      expect(progress!.status).toBe('processing');
      expect(progress!.progress).toBe(50);
      expect(progress!.chunksTotal).toBe(10);
      expect(progress!.chunksProcessed).toBe(5);
    });

    it('should return null when no job exists', async () => {
      prisma.indexingJob.findFirst.mockResolvedValue(null);

      const progress = await service.getProgress('nonexistent');

      expect(progress).toBeNull();
    });

    it('should return completed progress', async () => {
      prisma.indexingJob.findFirst.mockResolvedValue({
        ...mockJob,
        status: 'completed',
        progress: 100,
        chunksTotal: 10,
        chunksProcessed: 10,
      });

      const progress = await service.getProgress(mockDocumentId);

      expect(progress!.status).toBe('completed');
      expect(progress!.progress).toBe(100);
    });

    it('should return failed progress with error message', async () => {
      prisma.indexingJob.findFirst.mockResolvedValue({
        ...mockJob,
        status: 'failed',
        error: 'Embedding generation failed',
      });

      const progress = await service.getProgress(mockDocumentId);

      expect(progress!.status).toBe('failed');
      expect(progress!.error).toBe('Embedding generation failed');
    });

    it('should return latest job when multiple exist', async () => {
      prisma.indexingJob.findFirst.mockResolvedValue({
        ...mockJob,
        status: 'completed',
        progress: 100,
      });

      await service.getProgress(mockDocumentId);

      expect(prisma.indexingJob.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { documentId: mockDocumentId },
          orderBy: { createdAt: 'desc' },
        }),
      );
    });
  });

  // ==========================================================================
  // REPROCESS DOCUMENT
  // ==========================================================================

  describe('reprocessDocument', () => {
    it('should delete existing chunks before reprocessing', async () => {
      vectorStore.deleteByDocument.mockResolvedValue(5);

      // Setup all mocks for successful processing
      prisma.indexingJob.findFirst.mockResolvedValue(null);
      prisma.indexingJob.upsert.mockResolvedValue(mockJob);
      prisma.indexingJob.update.mockResolvedValue(mockJob);
      prisma.knowledgeDocument.findUnique.mockResolvedValue(mockDocument);
      prisma.knowledgeDocument.update.mockResolvedValue(mockDocument);
      prisma.industryBrain.findUnique.mockResolvedValue(mockIndustryBrain);
      chunkingService.chunkText.mockReturnValue(mockChunks);
      embeddingService.generateEmbeddings.mockResolvedValue(
        mockChunks.map(() => mockEmbeddingResult),
      );
      vectorStore.storeChunks.mockResolvedValue(['id-1', 'id-2', 'id-3']);

      const buffer = Buffer.from('Reprocessed content');
      await service.reprocessDocument(mockDocumentId, buffer, 'text/plain');

      expect(vectorStore.deleteByDocument).toHaveBeenCalledWith(mockDocumentId);
    });

    it('should call processDocument after deleting chunks', async () => {
      vectorStore.deleteByDocument.mockResolvedValue(0);
      prisma.indexingJob.findFirst.mockResolvedValue(null);
      prisma.indexingJob.upsert.mockResolvedValue(mockJob);
      prisma.indexingJob.update.mockResolvedValue(mockJob);
      prisma.knowledgeDocument.findUnique.mockResolvedValue(mockDocument);
      prisma.knowledgeDocument.update.mockResolvedValue(mockDocument);
      prisma.industryBrain.findUnique.mockResolvedValue(mockIndustryBrain);
      chunkingService.chunkText.mockReturnValue(mockChunks);
      embeddingService.generateEmbeddings.mockResolvedValue(
        mockChunks.map(() => mockEmbeddingResult),
      );
      vectorStore.storeChunks.mockResolvedValue(['id-1', 'id-2', 'id-3']);

      const buffer = Buffer.from('Reprocessed');
      const result = await service.reprocessDocument(mockDocumentId, buffer, 'text/plain');

      expect(result.status).toBe('completed');
    });
  });

  // ==========================================================================
  // ERROR HANDLING
  // ==========================================================================

  describe('error handling', () => {
    it('should handle database errors in getProgress gracefully', async () => {
      prisma.indexingJob.findFirst.mockRejectedValue(new Error('DB connection lost'));

      await expect(service.getProgress(mockDocumentId)).rejects.toThrow('DB connection lost');
    });

    it('should record error in job when processing fails', async () => {
      prisma.indexingJob.findFirst.mockResolvedValue(null);
      prisma.indexingJob.upsert.mockResolvedValue(mockJob);
      prisma.indexingJob.update.mockResolvedValue(mockJob);

      const buffer = Buffer.from(''); // Empty - will fail
      await service.processDocument(mockDocumentId, buffer, 'text/plain');

      expect(prisma.indexingJob.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: 'failed',
            error: expect.any(String),
          }),
        }),
      );
    });
  });
});
