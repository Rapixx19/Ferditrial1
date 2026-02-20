import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { IndustryBrainService } from './industry-brain.service.js';
import { DocumentProcessorService } from './document-processor.service.js';
import { RagService } from './rag.service.js';
import { VectorStoreService } from './vector-store.service.js';
import { PrismaService } from '../database/prisma.service.js';

// ============================================================================
// MOCK DATA
// ============================================================================

const mockIndustry = {
  id: 'industry-1',
  name: 'Healthcare',
  slug: 'healthcare',
};

const mockBrain = {
  id: 'brain-1',
  industryId: 'industry-1',
  name: 'Healthcare Brain',
  systemPrompt: 'You are a healthcare AI assistant.',
  personality: { tone: 'professional' },
  isActive: true,
  createdAt: new Date('2025-01-01'),
  updatedAt: new Date('2025-01-01'),
  industry: mockIndustry,
  _count: { chunks: 10 },
};

const mockDocument = {
  id: 'doc-1',
  title: 'Test Document',
  type: 'pdf',
  fileUrl: 'pending-upload-123',
  industryId: 'industry-1',
  tenantId: null,
  embeddedAt: null,
  deletedAt: null,
  uploadedAt: new Date('2025-01-15'),
};

const mockTenant = {
  id: 'tenant-1',
  industry: {
    brain: mockBrain,
  },
};

const mockRagContext = {
  context: 'Relevant knowledge base content',
  sources: [
    {
      documentId: 'doc-1',
      pageNumber: 1,
      similarity: 0.92,
      preview: 'Relevant knowledge...',
    },
  ],
  tokensUsed: 15,
};

// ============================================================================
// TEST SUITE
// ============================================================================

describe('IndustryBrainService', () => {
  let service: IndustryBrainService;
  let prisma: Record<string, any>;
  let documentProcessor: jest.Mocked<DocumentProcessorService>;
  let ragService: jest.Mocked<RagService>;
  let vectorStore: jest.Mocked<VectorStoreService>;

  beforeEach(async () => {
    prisma = {
      industryBrain: {
        findUnique: jest.fn(),
        findMany: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
      industry: {
        findUnique: jest.fn(),
      },
      knowledgeDocument: {
        findUnique: jest.fn(),
        findMany: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      tenant: {
        findUnique: jest.fn(),
      },
    };

    const mockDocumentProcessor = {
      processDocument: jest.fn(),
      getProgress: jest.fn(),
    };

    const mockRagService = {
      getRelevantContext: jest.fn(),
    };

    const mockVectorStore = {
      deleteByIndustryBrain: jest.fn(),
      deleteByDocument: jest.fn(),
      getChunkCount: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        IndustryBrainService,
        { provide: PrismaService, useValue: prisma },
        { provide: DocumentProcessorService, useValue: mockDocumentProcessor },
        { provide: RagService, useValue: mockRagService },
        { provide: VectorStoreService, useValue: mockVectorStore },
      ],
    }).compile();

    service = module.get<IndustryBrainService>(IndustryBrainService);
    documentProcessor = module.get(DocumentProcessorService);
    ragService = module.get(RagService);
    vectorStore = module.get(VectorStoreService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // ==========================================================================
  // CREATE
  // ==========================================================================

  describe('create', () => {
    it('should create an industry brain successfully', async () => {
      prisma.industryBrain.findUnique.mockResolvedValue(null);
      prisma.industry.findUnique.mockResolvedValue(mockIndustry);
      prisma.industryBrain.create.mockResolvedValue(mockBrain);

      const result = await service.create({
        industryId: 'industry-1',
        name: 'Healthcare Brain',
        systemPrompt: 'You are a healthcare AI assistant.',
        personality: { tone: 'professional' },
      });

      expect(result).toEqual(mockBrain);
      expect(prisma.industryBrain.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            industryId: 'industry-1',
            name: 'Healthcare Brain',
            systemPrompt: 'You are a healthcare AI assistant.',
          }),
        }),
      );
    });

    it('should throw BadRequestException if brain already exists for industry', async () => {
      prisma.industryBrain.findUnique.mockResolvedValue(mockBrain);

      await expect(
        service.create({
          industryId: 'industry-1',
          name: 'Another Brain',
          systemPrompt: 'Prompt',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw NotFoundException if industry does not exist', async () => {
      prisma.industryBrain.findUnique.mockResolvedValue(null);
      prisma.industry.findUnique.mockResolvedValue(null);

      await expect(
        service.create({
          industryId: 'nonexistent',
          name: 'Brain',
          systemPrompt: 'Prompt',
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should default isActive to true when not provided', async () => {
      prisma.industryBrain.findUnique.mockResolvedValue(null);
      prisma.industry.findUnique.mockResolvedValue(mockIndustry);
      prisma.industryBrain.create.mockResolvedValue(mockBrain);

      await service.create({
        industryId: 'industry-1',
        name: 'Brain',
        systemPrompt: 'Prompt',
      });

      expect(prisma.industryBrain.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            isActive: true,
          }),
        }),
      );
    });

    it('should default personality to empty object when not provided', async () => {
      prisma.industryBrain.findUnique.mockResolvedValue(null);
      prisma.industry.findUnique.mockResolvedValue(mockIndustry);
      prisma.industryBrain.create.mockResolvedValue(mockBrain);

      await service.create({
        industryId: 'industry-1',
        name: 'Brain',
        systemPrompt: 'Prompt',
      });

      expect(prisma.industryBrain.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            personality: {},
          }),
        }),
      );
    });
  });

  // ==========================================================================
  // FIND BY ID
  // ==========================================================================

  describe('findById', () => {
    it('should return brain when found', async () => {
      prisma.industryBrain.findUnique.mockResolvedValue(mockBrain);

      const result = await service.findById('brain-1');

      expect(result).toEqual(mockBrain);
      expect(prisma.industryBrain.findUnique).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'brain-1' },
          include: expect.objectContaining({
            industry: true,
          }),
        }),
      );
    });

    it('should throw NotFoundException when brain not found', async () => {
      prisma.industryBrain.findUnique.mockResolvedValue(null);

      await expect(service.findById('nonexistent')).rejects.toThrow(NotFoundException);
    });
  });

  // ==========================================================================
  // FIND BY INDUSTRY ID
  // ==========================================================================

  describe('findByIndustryId', () => {
    it('should return brain for industry', async () => {
      prisma.industryBrain.findUnique.mockResolvedValue(mockBrain);

      const result = await service.findByIndustryId('industry-1');

      expect(result).toEqual(mockBrain);
      expect(prisma.industryBrain.findUnique).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { industryId: 'industry-1' },
        }),
      );
    });

    it('should return null when no brain for industry', async () => {
      prisma.industryBrain.findUnique.mockResolvedValue(null);

      const result = await service.findByIndustryId('no-brain-industry');

      expect(result).toBeNull();
    });
  });

  // ==========================================================================
  // FIND ALL
  // ==========================================================================

  describe('findAll', () => {
    it('should return all industry brains ordered by createdAt desc', async () => {
      prisma.industryBrain.findMany.mockResolvedValue([mockBrain]);

      const result = await service.findAll();

      expect(result).toHaveLength(1);
      expect(prisma.industryBrain.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          orderBy: { createdAt: 'desc' },
          include: expect.objectContaining({
            industry: true,
          }),
        }),
      );
    });

    it('should return empty array when no brains exist', async () => {
      prisma.industryBrain.findMany.mockResolvedValue([]);

      const result = await service.findAll();

      expect(result).toHaveLength(0);
    });
  });

  // ==========================================================================
  // UPDATE
  // ==========================================================================

  describe('update', () => {
    it('should update brain name', async () => {
      prisma.industryBrain.findUnique.mockResolvedValue(mockBrain);
      const updatedBrain = { ...mockBrain, name: 'Updated Name' };
      prisma.industryBrain.update.mockResolvedValue(updatedBrain);

      const result = await service.update('brain-1', { name: 'Updated Name' });

      expect(result.name).toBe('Updated Name');
      expect(prisma.industryBrain.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'brain-1' },
        }),
      );
    });

    it('should throw NotFoundException when updating non-existent brain', async () => {
      prisma.industryBrain.findUnique.mockResolvedValue(null);

      await expect(
        service.update('nonexistent', { name: 'New Name' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should update isActive status', async () => {
      prisma.industryBrain.findUnique.mockResolvedValue(mockBrain);
      const updatedBrain = { ...mockBrain, isActive: false };
      prisma.industryBrain.update.mockResolvedValue(updatedBrain);

      const result = await service.update('brain-1', { isActive: false });

      expect(result.isActive).toBe(false);
    });
  });

  // ==========================================================================
  // DELETE
  // ==========================================================================

  describe('delete', () => {
    it('should delete brain and its chunks', async () => {
      prisma.industryBrain.findUnique.mockResolvedValue(mockBrain);
      vectorStore.deleteByIndustryBrain.mockResolvedValue(10);
      prisma.industryBrain.delete.mockResolvedValue(mockBrain);

      await service.delete('brain-1');

      expect(vectorStore.deleteByIndustryBrain).toHaveBeenCalledWith('brain-1');
      expect(prisma.industryBrain.delete).toHaveBeenCalledWith({
        where: { id: 'brain-1' },
      });
    });

    it('should throw NotFoundException when deleting non-existent brain', async () => {
      prisma.industryBrain.findUnique.mockResolvedValue(null);

      await expect(service.delete('nonexistent')).rejects.toThrow(NotFoundException);
    });
  });

  // ==========================================================================
  // UPLOAD DOCUMENT
  // ==========================================================================

  describe('uploadDocument', () => {
    const mockFile = {
      buffer: Buffer.from('test content'),
      originalname: 'test.pdf',
      mimetype: 'application/pdf',
    };

    it('should upload a PDF document successfully', async () => {
      prisma.industryBrain.findUnique.mockResolvedValue(mockBrain);
      prisma.knowledgeDocument.create.mockResolvedValue(mockDocument);
      documentProcessor.processDocument.mockResolvedValue({
        documentId: 'doc-1',
        chunksCreated: 5,
        status: 'completed',
      });

      const result = await service.uploadDocument(mockFile, {
        industryBrainId: 'brain-1',
        title: 'Test Document',
      });

      expect(result.id).toBe('doc-1');
      expect(result.status).toBe('processing');
      expect(prisma.knowledgeDocument.create).toHaveBeenCalled();
    });

    it('should throw BadRequestException for unsupported file type', async () => {
      const unsupportedFile = {
        buffer: Buffer.from('data'),
        originalname: 'test.xlsx',
        mimetype: 'application/vnd.ms-excel',
      };

      await expect(
        service.uploadDocument(unsupportedFile, { title: 'Test' }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should accept text/plain files', async () => {
      const textFile = {
        buffer: Buffer.from('plain text content'),
        originalname: 'readme.txt',
        mimetype: 'text/plain',
      };
      prisma.knowledgeDocument.create.mockResolvedValue({ ...mockDocument, type: 'txt' });
      documentProcessor.processDocument.mockResolvedValue({
        documentId: 'doc-1',
        chunksCreated: 1,
        status: 'completed',
      });

      const result = await service.uploadDocument(textFile, { title: 'Readme' });

      expect(result.status).toBe('processing');
    });

    it('should use original filename as title when none provided', async () => {
      prisma.knowledgeDocument.create.mockResolvedValue(mockDocument);
      documentProcessor.processDocument.mockResolvedValue({
        documentId: 'doc-1',
        chunksCreated: 1,
        status: 'completed',
      });

      await service.uploadDocument(
        { buffer: Buffer.from('x'), originalname: 'report.pdf', mimetype: 'application/pdf' },
        { title: '' },
      );

      expect(prisma.knowledgeDocument.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            title: 'report.pdf',
          }),
        }),
      );
    });
  });

  // ==========================================================================
  // LIST DOCUMENTS
  // ==========================================================================

  describe('listDocuments', () => {
    it('should list industry-level documents for a brain', async () => {
      prisma.industryBrain.findUnique.mockResolvedValue(mockBrain);
      prisma.knowledgeDocument.findMany.mockResolvedValue([mockDocument]);

      const result = await service.listDocuments('brain-1');

      expect(result).toHaveLength(1);
      expect(prisma.knowledgeDocument.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            industryId: 'industry-1',
            tenantId: null,
            deletedAt: null,
          }),
        }),
      );
    });

    it('should throw NotFoundException when brain not found', async () => {
      prisma.industryBrain.findUnique.mockResolvedValue(null);

      await expect(service.listDocuments('nonexistent')).rejects.toThrow(NotFoundException);
    });
  });

  // ==========================================================================
  // LIST TENANT DOCUMENTS
  // ==========================================================================

  describe('listTenantDocuments', () => {
    it('should list documents for a tenant', async () => {
      prisma.knowledgeDocument.findMany.mockResolvedValue([{ ...mockDocument, tenantId: 'tenant-1' }]);

      const result = await service.listTenantDocuments('tenant-1');

      expect(result).toHaveLength(1);
      expect(prisma.knowledgeDocument.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenantId: 'tenant-1',
            deletedAt: null,
          }),
        }),
      );
    });
  });

  // ==========================================================================
  // GET DOCUMENT STATUS
  // ==========================================================================

  describe('getDocumentStatus', () => {
    it('should return document status with processing progress', async () => {
      prisma.knowledgeDocument.findUnique.mockResolvedValue(mockDocument);
      documentProcessor.getProgress.mockResolvedValue({
        status: 'processing',
        progress: 50,
        chunksTotal: 10,
        chunksProcessed: 5,
      });
      vectorStore.getChunkCount.mockResolvedValue(5);

      const result = await service.getDocumentStatus('doc-1');

      expect(result.id).toBe('doc-1');
      expect(result.status).toBe('processing');
      expect(result.progress).toBe(50);
    });

    it('should return completed status when document is embedded', async () => {
      const embeddedDoc = { ...mockDocument, embeddedAt: new Date('2025-01-15') };
      prisma.knowledgeDocument.findUnique.mockResolvedValue(embeddedDoc);
      documentProcessor.getProgress.mockResolvedValue(null);
      vectorStore.getChunkCount.mockResolvedValue(10);

      const result = await service.getDocumentStatus('doc-1');

      expect(result.status).toBe('completed');
      expect(result.progress).toBe(100);
    });

    it('should return pending status when document is not embedded and no progress', async () => {
      prisma.knowledgeDocument.findUnique.mockResolvedValue(mockDocument);
      documentProcessor.getProgress.mockResolvedValue(null);
      vectorStore.getChunkCount.mockResolvedValue(0);

      const result = await service.getDocumentStatus('doc-1');

      expect(result.status).toBe('pending');
      expect(result.progress).toBe(0);
    });

    it('should throw NotFoundException when document not found', async () => {
      prisma.knowledgeDocument.findUnique.mockResolvedValue(null);

      await expect(service.getDocumentStatus('nonexistent')).rejects.toThrow(NotFoundException);
    });
  });

  // ==========================================================================
  // DELETE DOCUMENT
  // ==========================================================================

  describe('deleteDocument', () => {
    it('should soft-delete a document and its chunks', async () => {
      prisma.knowledgeDocument.findUnique.mockResolvedValue(mockDocument);
      vectorStore.deleteByDocument.mockResolvedValue(5);
      prisma.knowledgeDocument.update.mockResolvedValue({ ...mockDocument, deletedAt: new Date() });

      await service.deleteDocument('doc-1');

      expect(vectorStore.deleteByDocument).toHaveBeenCalledWith('doc-1');
      expect(prisma.knowledgeDocument.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'doc-1' },
          data: expect.objectContaining({
            deletedAt: expect.any(Date),
          }),
        }),
      );
    });

    it('should throw NotFoundException when document not found', async () => {
      prisma.knowledgeDocument.findUnique.mockResolvedValue(null);

      await expect(service.deleteDocument('nonexistent')).rejects.toThrow(NotFoundException);
    });
  });

  // ==========================================================================
  // GET ENHANCED CONTEXT
  // ==========================================================================

  describe('getEnhancedContext', () => {
    it('should return RAG context with system prompt', async () => {
      prisma.industryBrain.findUnique.mockResolvedValue(mockBrain);
      ragService.getRelevantContext.mockResolvedValue(mockRagContext);

      const result = await service.getEnhancedContext('What are your hours?', 'brain-1', 'tenant-1');

      expect(result.systemPrompt).toBe('You are a healthcare AI assistant.');
      expect(result.context).toBe('Relevant knowledge base content');
      expect(result.sources).toHaveLength(1);
    });

    it('should throw NotFoundException when brain not found', async () => {
      prisma.industryBrain.findUnique.mockResolvedValue(null);

      await expect(
        service.getEnhancedContext('query', 'nonexistent'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ==========================================================================
  // SEARCH KNOWLEDGE
  // ==========================================================================

  describe('searchKnowledge', () => {
    it('should return search results', async () => {
      ragService.getRelevantContext.mockResolvedValue(mockRagContext);

      const result = await service.searchKnowledge('hours', 'brain-1', 'tenant-1', 5);

      expect(result.query).toBe('hours');
      expect(result.results).toEqual(mockRagContext.sources);
      expect(result.totalResults).toBe(1);
    });

    it('should pass limit as maxChunks option', async () => {
      ragService.getRelevantContext.mockResolvedValue({ ...mockRagContext, sources: [] });

      await service.searchKnowledge('query', 'brain-1', undefined, 10);

      expect(ragService.getRelevantContext).toHaveBeenCalledWith(
        'query',
        'brain-1',
        undefined,
        expect.objectContaining({ maxChunks: 10 }),
      );
    });
  });

  // ==========================================================================
  // GET INDUSTRY BRAIN FOR TENANT
  // ==========================================================================

  describe('getIndustryBrainForTenant', () => {
    it('should return brain for tenant via industry relation', async () => {
      prisma.tenant.findUnique.mockResolvedValue(mockTenant);

      const result = await service.getIndustryBrainForTenant('tenant-1');

      expect(result).toEqual(mockBrain);
    });

    it('should return null when tenant has no industry', async () => {
      prisma.tenant.findUnique.mockResolvedValue({ id: 'tenant-1', industry: null });

      const result = await service.getIndustryBrainForTenant('tenant-1');

      expect(result).toBeNull();
    });

    it('should return null when industry has no brain', async () => {
      prisma.tenant.findUnique.mockResolvedValue({
        id: 'tenant-1',
        industry: { brain: null },
      });

      const result = await service.getIndustryBrainForTenant('tenant-1');

      expect(result).toBeNull();
    });

    it('should return null when tenant not found', async () => {
      prisma.tenant.findUnique.mockResolvedValue(null);

      const result = await service.getIndustryBrainForTenant('nonexistent');

      expect(result).toBeNull();
    });
  });

  // ==========================================================================
  // ERROR HANDLING
  // ==========================================================================

  describe('error handling', () => {
    it('should propagate database errors in create', async () => {
      prisma.industryBrain.findUnique.mockRejectedValue(new Error('Database error'));

      await expect(
        service.create({ industryId: 'x', name: 'y', systemPrompt: 'z' }),
      ).rejects.toThrow('Database error');
    });

    it('should propagate database errors in findAll', async () => {
      prisma.industryBrain.findMany.mockRejectedValue(new Error('Connection lost'));

      await expect(service.findAll()).rejects.toThrow('Connection lost');
    });
  });
});
