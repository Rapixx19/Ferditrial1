import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { KnowledgeDocumentsService } from './knowledge-documents.service.js';
import { PrismaService } from '../database/prisma.service.js';
import { EmbeddingService } from './embedding.service.js';
import { SummarizationService } from './summarization.service.js';

type MockPrismaService = {
  knowledgeDocument: {
    findMany: jest.Mock;
    findFirst: jest.Mock;
    findUnique: jest.Mock;
    create: jest.Mock;
    update: jest.Mock;
    delete: jest.Mock;
    count: jest.Mock;
  };
};

type MockEmbeddingService = {
  isConfigured: jest.Mock;
  createSearchableText: jest.Mock;
  generateEmbedding: jest.Mock;
  semanticSearch: jest.Mock;
};

type MockSummarizationService = {
  isConfigured: jest.Mock;
  generateSummary: jest.Mock;
};

describe('KnowledgeDocumentsService', () => {
  let service: KnowledgeDocumentsService;
  let prisma: MockPrismaService;
  let embeddingService: MockEmbeddingService;
  let summarizationService: MockSummarizationService;

  const mockDocument = {
    id: 'doc-1',
    tenantId: 'tenant-1',
    industryId: 'industry-1',
    title: 'Test Document',
    type: 'pdf',
    fileUrl: 'https://example.com/doc.pdf',
    extractedText: 'This is extracted text content.',
    terminology: { key: 'value' },
    version: 1,
    active: true,
    uploadedAt: new Date('2024-01-15T10:00:00Z'),
    updatedAt: new Date('2024-01-15T10:00:00Z'),
    embedding: null,
    embeddingModel: null,
    embeddedAt: null,
    deletedAt: null,
    deletedBy: null,
    aiSummary: null,
    clientEditedSummary: null,
    summaryEditedAt: null,
    summaryEditedBy: null,
  };

  beforeEach(async () => {
    const mockPrisma = {
      knowledgeDocument: {
        findMany: jest.fn(),
        findFirst: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
        count: jest.fn(),
      },
    };

    const mockEmbeddingService = {
      isConfigured: jest.fn(),
      createSearchableText: jest.fn(),
      generateEmbedding: jest.fn(),
      semanticSearch: jest.fn(),
    };

    const mockSummarizationService = {
      isConfigured: jest.fn(),
      generateSummary: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        KnowledgeDocumentsService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: EmbeddingService, useValue: mockEmbeddingService },
        { provide: SummarizationService, useValue: mockSummarizationService },
      ],
    }).compile();

    service = module.get<KnowledgeDocumentsService>(KnowledgeDocumentsService);
    prisma = module.get<PrismaService>(PrismaService) as unknown as MockPrismaService;
    embeddingService = module.get<EmbeddingService>(EmbeddingService) as unknown as MockEmbeddingService;
    summarizationService = module.get<SummarizationService>(SummarizationService) as unknown as MockSummarizationService;
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('create', () => {
    const createDto = {
      title: 'New Document',
      type: 'pdf',
      extractedText: 'Content here',
      industryId: 'industry-1',
    };

    it('should create a document without embedding when service is not configured', async () => {
      embeddingService.isConfigured.mockReturnValue(false);
      prisma.knowledgeDocument.create.mockResolvedValue({
        ...mockDocument,
        title: createDto.title,
        type: createDto.type,
        extractedText: createDto.extractedText,
      });

      const result = await service.create('tenant-1', createDto);

      expect(result.title).toBe(createDto.title);
      expect(prisma.knowledgeDocument.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenantId: 'tenant-1',
          title: createDto.title,
          type: createDto.type,
          embedding: null,
          embeddingModel: null,
          embeddedAt: null,
        }),
      });
    });

    it('should create a document with embedding when service is configured', async () => {
      embeddingService.isConfigured.mockReturnValue(true);
      embeddingService.createSearchableText.mockReturnValue('New Document Content here');
      embeddingService.generateEmbedding.mockResolvedValue({
        embedding: [0.1, 0.2, 0.3],
        model: 'text-embedding-ada-002',
      });
      prisma.knowledgeDocument.create.mockResolvedValue({
        ...mockDocument,
        title: createDto.title,
        embedding: [0.1, 0.2, 0.3],
        embeddingModel: 'text-embedding-ada-002',
        embeddedAt: new Date(),
      });

      const result = await service.create('tenant-1', createDto);

      expect(result.title).toBe(createDto.title);
      expect(embeddingService.createSearchableText).toHaveBeenCalledWith(
        createDto.title,
        createDto.extractedText,
      );
      expect(embeddingService.generateEmbedding).toHaveBeenCalled();
      expect(prisma.knowledgeDocument.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          embedding: [0.1, 0.2, 0.3],
          embeddingModel: 'text-embedding-ada-002',
        }),
      });
    });

    it('should create document with default values for optional fields', async () => {
      embeddingService.isConfigured.mockReturnValue(false);
      prisma.knowledgeDocument.create.mockResolvedValue({
        ...mockDocument,
        title: 'Minimal Doc',
        type: null,
        industryId: null,
        extractedText: null,
      });

      const result = await service.create('tenant-1', { title: 'Minimal Doc' });

      expect(result.title).toBe('Minimal Doc');
      expect(prisma.knowledgeDocument.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          type: null,
          industryId: null,
          extractedText: null,
          active: true,
        }),
      });
    });

    it('should handle embedding generation failure gracefully', async () => {
      embeddingService.isConfigured.mockReturnValue(true);
      embeddingService.createSearchableText.mockReturnValue('Title Content');
      embeddingService.generateEmbedding.mockResolvedValue(null);
      prisma.knowledgeDocument.create.mockResolvedValue({
        ...mockDocument,
        embedding: null,
        embeddingModel: null,
      });

      const result = await service.create('tenant-1', createDto);

      expect(result).toBeDefined();
      expect(prisma.knowledgeDocument.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          embedding: null,
          embeddingModel: null,
          embeddedAt: null,
        }),
      });
    });
  });

  describe('findAll', () => {
    it('should return paginated documents', async () => {
      const documents = [mockDocument, { ...mockDocument, id: 'doc-2', title: 'Second Doc' }];
      prisma.knowledgeDocument.findMany.mockResolvedValue(documents);
      prisma.knowledgeDocument.count.mockResolvedValue(2);

      const result = await service.findAll('tenant-1', 1, 20);

      expect(result.data).toHaveLength(2);
      expect(result.total).toBe(2);
      expect(result.page).toBe(1);
      expect(result.limit).toBe(20);
    });

    it('should filter by type', async () => {
      prisma.knowledgeDocument.findMany.mockResolvedValue([mockDocument]);
      prisma.knowledgeDocument.count.mockResolvedValue(1);

      await service.findAll('tenant-1', 1, 20, 'pdf');

      expect(prisma.knowledgeDocument.findMany).toHaveBeenCalledWith({
        where: expect.objectContaining({
          tenantId: 'tenant-1',
          type: 'pdf',
          active: true,
          deletedAt: null,
        }),
        skip: 0,
        take: 20,
        orderBy: { uploadedAt: 'desc' },
      });
    });

    it('should include inactive documents when activeOnly is false', async () => {
      prisma.knowledgeDocument.findMany.mockResolvedValue([
        { ...mockDocument, active: false },
      ]);
      prisma.knowledgeDocument.count.mockResolvedValue(1);

      await service.findAll('tenant-1', 1, 20, undefined, false);

      expect(prisma.knowledgeDocument.findMany).toHaveBeenCalledWith({
        where: expect.objectContaining({
          tenantId: 'tenant-1',
          deletedAt: null,
        }),
        skip: 0,
        take: 20,
        orderBy: { uploadedAt: 'desc' },
      });
      // Should NOT have active: true in where clause
      expect(prisma.knowledgeDocument.findMany).not.toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ active: true }),
        }),
      );
    });

    it('should include deleted documents when includeDeleted is true', async () => {
      prisma.knowledgeDocument.findMany.mockResolvedValue([
        { ...mockDocument, deletedAt: new Date() },
      ]);
      prisma.knowledgeDocument.count.mockResolvedValue(1);

      await service.findAll('tenant-1', 1, 20, undefined, true, true);

      expect(prisma.knowledgeDocument.findMany).toHaveBeenCalledWith({
        where: expect.objectContaining({
          tenantId: 'tenant-1',
          active: true,
        }),
        skip: 0,
        take: 20,
        orderBy: { uploadedAt: 'desc' },
      });
    });

    it('should handle pagination correctly', async () => {
      prisma.knowledgeDocument.findMany.mockResolvedValue([mockDocument]);
      prisma.knowledgeDocument.count.mockResolvedValue(25);

      const result = await service.findAll('tenant-1', 2, 10);

      expect(result.page).toBe(2);
      expect(result.limit).toBe(10);
      expect(prisma.knowledgeDocument.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: 10,
          take: 10,
        }),
      );
    });

    it('should return empty list when no documents found', async () => {
      prisma.knowledgeDocument.findMany.mockResolvedValue([]);
      prisma.knowledgeDocument.count.mockResolvedValue(0);

      const result = await service.findAll('tenant-1');

      expect(result.data).toHaveLength(0);
      expect(result.total).toBe(0);
    });
  });

  describe('findOne', () => {
    it('should return a document by id', async () => {
      prisma.knowledgeDocument.findFirst.mockResolvedValue(mockDocument);

      const result = await service.findOne('doc-1', 'tenant-1');

      expect(result.id).toBe('doc-1');
      expect(result.title).toBe('Test Document');
      expect(prisma.knowledgeDocument.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'doc-1',
          tenantId: 'tenant-1',
          deletedAt: null,
        },
      });
    });

    it('should throw NotFoundException when document not found', async () => {
      prisma.knowledgeDocument.findFirst.mockResolvedValue(null);

      await expect(service.findOne('invalid-id', 'tenant-1')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should find soft-deleted document when includeDeleted is true', async () => {
      prisma.knowledgeDocument.findFirst.mockResolvedValue({
        ...mockDocument,
        deletedAt: new Date(),
      });

      const result = await service.findOne('doc-1', 'tenant-1', true);

      expect(result.id).toBe('doc-1');
      expect(prisma.knowledgeDocument.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'doc-1',
          tenantId: 'tenant-1',
        },
      });
    });
  });

  describe('findByType', () => {
    it('should return documents filtered by type', async () => {
      const pdfDocs = [mockDocument, { ...mockDocument, id: 'doc-2' }];
      prisma.knowledgeDocument.findMany.mockResolvedValue(pdfDocs);

      const result = await service.findByType('tenant-1', 'pdf');

      expect(result).toHaveLength(2);
      expect(prisma.knowledgeDocument.findMany).toHaveBeenCalledWith({
        where: {
          tenantId: 'tenant-1',
          type: 'pdf',
          active: true,
          deletedAt: null,
        },
        orderBy: { title: 'asc' },
      });
    });

    it('should return empty array when no documents of type exist', async () => {
      prisma.knowledgeDocument.findMany.mockResolvedValue([]);

      const result = await service.findByType('tenant-1', 'video');

      expect(result).toHaveLength(0);
    });

    it('should include deleted documents when includeDeleted is true', async () => {
      prisma.knowledgeDocument.findMany.mockResolvedValue([mockDocument]);

      await service.findByType('tenant-1', 'pdf', true);

      expect(prisma.knowledgeDocument.findMany).toHaveBeenCalledWith({
        where: {
          tenantId: 'tenant-1',
          type: 'pdf',
          active: true,
        },
        orderBy: { title: 'asc' },
      });
    });
  });

  describe('search', () => {
    it('should search documents by keyword in title and extractedText', async () => {
      prisma.knowledgeDocument.findMany.mockResolvedValue([mockDocument]);

      const result = await service.search('tenant-1', 'test');

      expect(result).toHaveLength(1);
      expect(prisma.knowledgeDocument.findMany).toHaveBeenCalledWith({
        where: {
          tenantId: 'tenant-1',
          active: true,
          OR: [
            { title: { contains: 'test', mode: 'insensitive' } },
            { extractedText: { contains: 'test', mode: 'insensitive' } },
          ],
          deletedAt: null,
        },
        take: 20,
        orderBy: { uploadedAt: 'desc' },
      });
    });

    it('should return empty array when no matches found', async () => {
      prisma.knowledgeDocument.findMany.mockResolvedValue([]);

      const result = await service.search('tenant-1', 'nonexistent');

      expect(result).toHaveLength(0);
    });

    it('should include deleted documents when includeDeleted is true', async () => {
      prisma.knowledgeDocument.findMany.mockResolvedValue([mockDocument]);

      await service.search('tenant-1', 'test', true);

      expect(prisma.knowledgeDocument.findMany).toHaveBeenCalledWith({
        where: expect.objectContaining({
          tenantId: 'tenant-1',
          active: true,
          OR: expect.any(Array),
        }),
        take: 20,
        orderBy: { uploadedAt: 'desc' },
      });
    });
  });

  describe('update', () => {
    const updateDto = {
      title: 'Updated Title',
      extractedText: 'Updated content',
    };

    it('should update a document', async () => {
      prisma.knowledgeDocument.findFirst.mockResolvedValue(mockDocument);
      prisma.knowledgeDocument.update.mockResolvedValue({
        ...mockDocument,
        title: updateDto.title,
        extractedText: updateDto.extractedText,
        version: 2,
      });
      embeddingService.isConfigured.mockReturnValue(false);

      const result = await service.update('doc-1', 'tenant-1', updateDto);

      expect(result.title).toBe('Updated Title');
      expect(prisma.knowledgeDocument.update).toHaveBeenCalledWith({
        where: { id: 'doc-1' },
        data: expect.objectContaining({
          title: updateDto.title,
          extractedText: updateDto.extractedText,
          version: { increment: 1 },
        }),
      });
    });

    it('should throw NotFoundException when document not found', async () => {
      prisma.knowledgeDocument.findFirst.mockResolvedValue(null);

      await expect(service.update('invalid-id', 'tenant-1', updateDto)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should regenerate embedding when title or extractedText changes', async () => {
      prisma.knowledgeDocument.findFirst.mockResolvedValue(mockDocument);
      embeddingService.isConfigured.mockReturnValue(true);
      embeddingService.createSearchableText.mockReturnValue('Updated Title Updated content');
      embeddingService.generateEmbedding.mockResolvedValue({
        embedding: [0.4, 0.5, 0.6],
        model: 'text-embedding-ada-002',
      });
      prisma.knowledgeDocument.update.mockResolvedValue({
        ...mockDocument,
        title: updateDto.title,
        embedding: [0.4, 0.5, 0.6],
      });

      await service.update('doc-1', 'tenant-1', updateDto);

      expect(embeddingService.generateEmbedding).toHaveBeenCalled();
      expect(prisma.knowledgeDocument.update).toHaveBeenCalledWith({
        where: { id: 'doc-1' },
        data: expect.objectContaining({
          embedding: [0.4, 0.5, 0.6],
          embeddingModel: 'text-embedding-ada-002',
        }),
      });
    });

    it('should not regenerate embedding when only other fields change', async () => {
      prisma.knowledgeDocument.findFirst.mockResolvedValue(mockDocument);
      embeddingService.isConfigured.mockReturnValue(true);
      prisma.knowledgeDocument.update.mockResolvedValue({
        ...mockDocument,
        active: false,
      });

      await service.update('doc-1', 'tenant-1', { active: false });

      expect(embeddingService.generateEmbedding).not.toHaveBeenCalled();
    });

    it('should update terminology as JSON', async () => {
      prisma.knowledgeDocument.findFirst.mockResolvedValue(mockDocument);
      embeddingService.isConfigured.mockReturnValue(false);
      prisma.knowledgeDocument.update.mockResolvedValue({
        ...mockDocument,
        terminology: { newKey: 'newValue' },
      });

      await service.update('doc-1', 'tenant-1', {
        terminology: { newKey: 'newValue' },
      });

      expect(prisma.knowledgeDocument.update).toHaveBeenCalledWith({
        where: { id: 'doc-1' },
        data: expect.objectContaining({
          terminology: { newKey: 'newValue' },
        }),
      });
    });
  });

  describe('remove', () => {
    it('should soft delete a document', async () => {
      prisma.knowledgeDocument.findFirst.mockResolvedValue(mockDocument);
      prisma.knowledgeDocument.update.mockResolvedValue({
        ...mockDocument,
        deletedAt: new Date(),
        deletedBy: 'user-1',
      });

      await service.remove('doc-1', 'tenant-1', 'user-1');

      expect(prisma.knowledgeDocument.update).toHaveBeenCalledWith({
        where: { id: 'doc-1' },
        data: {
          deletedAt: expect.any(Date),
          deletedBy: 'user-1',
        },
      });
    });

    it('should throw NotFoundException when document not found', async () => {
      prisma.knowledgeDocument.findFirst.mockResolvedValue(null);

      await expect(service.remove('invalid-id', 'tenant-1')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should soft delete without deletedBy when not provided', async () => {
      prisma.knowledgeDocument.findFirst.mockResolvedValue(mockDocument);
      prisma.knowledgeDocument.update.mockResolvedValue({
        ...mockDocument,
        deletedAt: new Date(),
      });

      await service.remove('doc-1', 'tenant-1');

      expect(prisma.knowledgeDocument.update).toHaveBeenCalledWith({
        where: { id: 'doc-1' },
        data: {
          deletedAt: expect.any(Date),
          deletedBy: null,
        },
      });
    });
  });

  describe('restore', () => {
    it('should restore a soft-deleted document', async () => {
      const deletedDoc = { ...mockDocument, deletedAt: new Date(), deletedBy: 'user-1' };
      prisma.knowledgeDocument.findFirst.mockResolvedValue(deletedDoc);
      prisma.knowledgeDocument.update.mockResolvedValue({
        ...mockDocument,
        deletedAt: null,
        deletedBy: null,
      });

      const result = await service.restore('doc-1', 'tenant-1');

      expect(result.id).toBe('doc-1');
      expect(prisma.knowledgeDocument.update).toHaveBeenCalledWith({
        where: { id: 'doc-1' },
        data: {
          deletedAt: null,
          deletedBy: null,
        },
      });
    });

    it('should throw NotFoundException when deleted document not found', async () => {
      prisma.knowledgeDocument.findFirst.mockResolvedValue(null);

      await expect(service.restore('invalid-id', 'tenant-1')).rejects.toThrow(
        new NotFoundException('Deleted knowledge document not found'),
      );
    });

    it('should not restore a non-deleted document', async () => {
      // The findFirst query specifically looks for deletedAt: { not: null }
      prisma.knowledgeDocument.findFirst.mockResolvedValue(null);

      await expect(service.restore('doc-1', 'tenant-1')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('findAllIncludingDeleted', () => {
    it('should call findAll with includeDeleted=true', async () => {
      prisma.knowledgeDocument.findMany.mockResolvedValue([
        mockDocument,
        { ...mockDocument, id: 'doc-2', deletedAt: new Date() },
      ]);
      prisma.knowledgeDocument.count.mockResolvedValue(2);

      const result = await service.findAllIncludingDeleted('tenant-1', 1, 20);

      expect(result.data).toHaveLength(2);
    });
  });

  describe('uploadDocument', () => {
    const mockFile = {
      buffer: Buffer.from('file content'),
      originalname: 'test.pdf',
      mimetype: 'application/pdf',
      size: 1024,
    };

    it('should upload a document with base64 content', async () => {
      embeddingService.isConfigured.mockReturnValue(false);
      prisma.knowledgeDocument.create.mockResolvedValue({
        ...mockDocument,
        title: 'Uploaded Document',
        type: 'pdf',
        extractedText: Buffer.from('file content').toString('base64'),
        terminology: {
          originalName: 'test.pdf',
          mimeType: 'application/pdf',
          size: 1024,
          storageType: 'base64',
        },
      });

      const result = await service.uploadDocument('tenant-1', mockFile, 'Uploaded Document');

      expect(result.title).toBe('Uploaded Document');
      expect(prisma.knowledgeDocument.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenantId: 'tenant-1',
          title: 'Uploaded Document',
          type: 'pdf',
          extractedText: expect.any(String),
          terminology: {
            originalName: 'test.pdf',
            mimeType: 'application/pdf',
            size: 1024,
            storageType: 'base64',
          },
        }),
      });
    });

    it('should generate embedding for text-based content', async () => {
      embeddingService.isConfigured.mockReturnValue(true);
      embeddingService.createSearchableText.mockReturnValue('Test Title');
      embeddingService.generateEmbedding.mockResolvedValue({
        embedding: [0.1, 0.2, 0.3],
        model: 'text-embedding-ada-002',
      });
      prisma.knowledgeDocument.create.mockResolvedValue({
        ...mockDocument,
        embedding: [0.1, 0.2, 0.3],
      });

      await service.uploadDocument('tenant-1', mockFile, 'Test Title');

      expect(embeddingService.generateEmbedding).toHaveBeenCalled();
    });

    it('should not generate embedding for non-text content', async () => {
      embeddingService.isConfigured.mockReturnValue(true);
      const imageFile = {
        buffer: Buffer.from('image data'),
        originalname: 'image.png',
        mimetype: 'image/png',
        size: 2048,
      };
      prisma.knowledgeDocument.create.mockResolvedValue({
        ...mockDocument,
        type: 'file',
      });

      await service.uploadDocument('tenant-1', imageFile, 'Image');

      expect(embeddingService.generateEmbedding).not.toHaveBeenCalled();
    });

    it('should use provided type over inferred type', async () => {
      embeddingService.isConfigured.mockReturnValue(false);
      prisma.knowledgeDocument.create.mockResolvedValue({
        ...mockDocument,
        type: 'manual',
      });

      await service.uploadDocument('tenant-1', mockFile, 'Doc', 'manual');

      expect(prisma.knowledgeDocument.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          type: 'manual',
        }),
      });
    });

    it('should infer type from mime type when not provided', async () => {
      embeddingService.isConfigured.mockReturnValue(false);
      const textFile = {
        buffer: Buffer.from('text content'),
        originalname: 'readme.txt',
        mimetype: 'text/plain',
        size: 512,
      };
      prisma.knowledgeDocument.create.mockResolvedValue({
        ...mockDocument,
        type: 'text',
      });

      await service.uploadDocument('tenant-1', textFile, 'Readme');

      expect(prisma.knowledgeDocument.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          type: 'text',
        }),
      });
    });

    it('should handle word document type inference', async () => {
      embeddingService.isConfigured.mockReturnValue(true);
      embeddingService.createSearchableText.mockReturnValue('Word Doc');
      embeddingService.generateEmbedding.mockResolvedValue(null);
      const wordFile = {
        buffer: Buffer.from('word content'),
        originalname: 'doc.docx',
        mimetype: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        size: 3072,
      };
      prisma.knowledgeDocument.create.mockResolvedValue({
        ...mockDocument,
        type: 'document',
      });

      await service.uploadDocument('tenant-1', wordFile, 'Word Doc');

      expect(prisma.knowledgeDocument.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          type: 'document',
        }),
      });
    });
  });

  describe('getDocumentFile', () => {
    it('should return file content as buffer', async () => {
      const base64Content = Buffer.from('file content').toString('base64');
      prisma.knowledgeDocument.findFirst.mockResolvedValue({
        ...mockDocument,
        extractedText: base64Content,
        terminology: {
          originalName: 'test.pdf',
          mimeType: 'application/pdf',
        },
      });

      const result = await service.getDocumentFile('doc-1', 'tenant-1');

      expect(result.buffer).toEqual(Buffer.from('file content'));
      expect(result.mimeType).toBe('application/pdf');
      expect(result.originalName).toBe('test.pdf');
    });

    it('should throw NotFoundException when document not found', async () => {
      prisma.knowledgeDocument.findFirst.mockResolvedValue(null);

      await expect(service.getDocumentFile('invalid-id', 'tenant-1')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should use default values when metadata is missing', async () => {
      prisma.knowledgeDocument.findFirst.mockResolvedValue({
        ...mockDocument,
        extractedText: null,
        terminology: null,
      });

      const result = await service.getDocumentFile('doc-1', 'tenant-1');

      expect(result.buffer).toEqual(Buffer.from(''));
      expect(result.mimeType).toBe('application/octet-stream');
      expect(result.originalName).toBe('document');
    });
  });

  describe('semanticSearch', () => {
    it('should fall back to keyword search when embedding service is not configured', async () => {
      embeddingService.isConfigured.mockReturnValue(false);
      prisma.knowledgeDocument.findMany.mockResolvedValue([mockDocument]);

      const result = await service.semanticSearch('tenant-1', 'test query');

      expect(result.searchType).toBe('keyword');
      expect(result.results).toHaveLength(1);
      expect(result.results[0].matchType).toBe('keyword');
      expect(result.results[0].score).toBe(0.5);
    });

    it('should fall back to keyword search when embedding generation fails', async () => {
      embeddingService.isConfigured.mockReturnValue(true);
      embeddingService.generateEmbedding.mockResolvedValue(null);
      prisma.knowledgeDocument.findMany.mockResolvedValue([mockDocument]);

      const result = await service.semanticSearch('tenant-1', 'test query');

      expect(result.searchType).toBe('keyword');
    });

    it('should perform semantic search when embedding service is available', async () => {
      embeddingService.isConfigured.mockReturnValue(true);
      embeddingService.generateEmbedding.mockResolvedValue({
        embedding: [0.1, 0.2, 0.3],
        model: 'text-embedding-ada-002',
      });
      const docWithEmbedding = { ...mockDocument, embedding: [0.1, 0.2, 0.3] };
      prisma.knowledgeDocument.findMany.mockResolvedValue([docWithEmbedding]);
      embeddingService.semanticSearch.mockReturnValue([
        { item: docWithEmbedding, score: 0.9 },
      ]);

      const result = await service.semanticSearch('tenant-1', 'test query');

      expect(result.searchType).toBe('semantic');
      expect(result.results).toHaveLength(1);
      expect(result.results[0].matchType).toBe('semantic');
      expect(result.results[0].score).toBe(0.9);
      expect(result.embeddingModel).toBe('text-embedding-ada-002');
    });

    it('should filter by type when specified', async () => {
      embeddingService.isConfigured.mockReturnValue(true);
      embeddingService.generateEmbedding.mockResolvedValue({
        embedding: [0.1, 0.2, 0.3],
        model: 'text-embedding-ada-002',
      });
      prisma.knowledgeDocument.findMany.mockResolvedValue([]);
      embeddingService.semanticSearch.mockReturnValue([]);

      await service.semanticSearch('tenant-1', 'query', { type: 'pdf' });

      expect(prisma.knowledgeDocument.findMany).toHaveBeenCalledWith({
        where: expect.objectContaining({
          type: 'pdf',
        }),
      });
    });

    it('should include keyword fallback results when semantic results are less than limit', async () => {
      embeddingService.isConfigured.mockReturnValue(true);
      embeddingService.generateEmbedding.mockResolvedValue({
        embedding: [0.1, 0.2, 0.3],
        model: 'text-embedding-ada-002',
      });
      const docWithEmbedding = { ...mockDocument, id: 'doc-1', embedding: [0.1, 0.2, 0.3] };
      const keywordDoc = { ...mockDocument, id: 'doc-2', title: 'Keyword Match' };
      prisma.knowledgeDocument.findMany
        .mockResolvedValueOnce([docWithEmbedding]) // For semantic search
        .mockResolvedValueOnce([keywordDoc]); // For keyword fallback
      embeddingService.semanticSearch.mockReturnValue([
        { item: docWithEmbedding, score: 0.9 },
      ]);

      const result = await service.semanticSearch('tenant-1', 'query', {
        limit: 10,
        includeKeywordFallback: true,
      });

      expect(result.results.length).toBeGreaterThanOrEqual(1);
    });

    it('should not include duplicate results from keyword fallback', async () => {
      embeddingService.isConfigured.mockReturnValue(true);
      embeddingService.generateEmbedding.mockResolvedValue({
        embedding: [0.1, 0.2, 0.3],
        model: 'text-embedding-ada-002',
      });
      const doc = { ...mockDocument, embedding: [0.1, 0.2, 0.3] };
      prisma.knowledgeDocument.findMany.mockResolvedValue([doc]);
      embeddingService.semanticSearch.mockReturnValue([{ item: doc, score: 0.9 }]);

      const result = await service.semanticSearch('tenant-1', 'query', {
        limit: 10,
        includeKeywordFallback: true,
      });

      // Should not have duplicates
      const ids = result.results.map((r) => r.document.id);
      const uniqueIds = [...new Set(ids)];
      expect(ids.length).toBe(uniqueIds.length);
    });

    it('should respect minScore option', async () => {
      embeddingService.isConfigured.mockReturnValue(true);
      embeddingService.generateEmbedding.mockResolvedValue({
        embedding: [0.1, 0.2, 0.3],
        model: 'text-embedding-ada-002',
      });
      prisma.knowledgeDocument.findMany.mockResolvedValue([]);
      embeddingService.semanticSearch.mockReturnValue([]);

      await service.semanticSearch('tenant-1', 'query', { minScore: 0.8 });

      expect(embeddingService.semanticSearch).toHaveBeenCalledWith(
        [0.1, 0.2, 0.3],
        [],
        { limit: 10, minScore: 0.8 },
      );
    });
  });

  describe('generateMissingEmbeddings', () => {
    it('should throw error when embedding service is not configured', async () => {
      embeddingService.isConfigured.mockReturnValue(false);

      await expect(service.generateMissingEmbeddings('tenant-1')).rejects.toThrow(
        'Embedding service is not configured',
      );
    });

    it('should process documents without embeddings', async () => {
      embeddingService.isConfigured.mockReturnValue(true);
      const docsWithoutEmbeddings = [
        { ...mockDocument, id: 'doc-1', embedding: null },
        { ...mockDocument, id: 'doc-2', embedding: null },
      ];
      prisma.knowledgeDocument.findMany.mockResolvedValue(docsWithoutEmbeddings);
      embeddingService.createSearchableText.mockReturnValue('searchable text');
      embeddingService.generateEmbedding.mockResolvedValue({
        embedding: [0.1, 0.2, 0.3],
        model: 'text-embedding-ada-002',
      });
      prisma.knowledgeDocument.update.mockResolvedValue(mockDocument);

      const result = await service.generateMissingEmbeddings('tenant-1');

      expect(result.processed).toBe(2);
      expect(result.succeeded).toBe(2);
      expect(result.failed).toBe(0);
      expect(prisma.knowledgeDocument.update).toHaveBeenCalledTimes(2);
    });

    it('should count failures when embedding generation fails', async () => {
      embeddingService.isConfigured.mockReturnValue(true);
      prisma.knowledgeDocument.findMany.mockResolvedValue([
        { ...mockDocument, id: 'doc-1', embedding: null },
      ]);
      embeddingService.createSearchableText.mockReturnValue('searchable text');
      embeddingService.generateEmbedding.mockResolvedValue(null);

      const result = await service.generateMissingEmbeddings('tenant-1');

      expect(result.processed).toBe(1);
      expect(result.succeeded).toBe(0);
      expect(result.failed).toBe(1);
    });

    it('should handle errors during processing', async () => {
      embeddingService.isConfigured.mockReturnValue(true);
      prisma.knowledgeDocument.findMany.mockResolvedValue([
        { ...mockDocument, id: 'doc-1', embedding: null },
      ]);
      embeddingService.createSearchableText.mockReturnValue('searchable text');
      embeddingService.generateEmbedding.mockRejectedValue(new Error('API error'));

      const result = await service.generateMissingEmbeddings('tenant-1');

      expect(result.processed).toBe(1);
      expect(result.succeeded).toBe(0);
      expect(result.failed).toBe(1);
    });

    it('should return zeros when no documents need embedding', async () => {
      embeddingService.isConfigured.mockReturnValue(true);
      prisma.knowledgeDocument.findMany.mockResolvedValue([]);

      const result = await service.generateMissingEmbeddings('tenant-1');

      expect(result.processed).toBe(0);
      expect(result.succeeded).toBe(0);
      expect(result.failed).toBe(0);
    });
  });

  describe('getEmbeddingStats', () => {
    it('should return embedding statistics', async () => {
      prisma.knowledgeDocument.count
        .mockResolvedValueOnce(10) // total
        .mockResolvedValueOnce(7); // withEmbeddings
      prisma.knowledgeDocument.findMany.mockResolvedValue([
        { embeddingModel: 'text-embedding-ada-002' },
        { embeddingModel: 'text-embedding-ada-002' },
        { embeddingModel: 'text-embedding-3-small' },
      ]);

      const result = await service.getEmbeddingStats('tenant-1');

      expect(result.total).toBe(10);
      expect(result.withEmbeddings).toBe(7);
      expect(result.withoutEmbeddings).toBe(3);
      expect(result.embeddingModels).toEqual({
        'text-embedding-ada-002': 2,
        'text-embedding-3-small': 1,
      });
    });

    it('should return zeros when no documents exist', async () => {
      prisma.knowledgeDocument.count.mockResolvedValue(0);
      prisma.knowledgeDocument.findMany.mockResolvedValue([]);

      const result = await service.getEmbeddingStats('tenant-1');

      expect(result.total).toBe(0);
      expect(result.withEmbeddings).toBe(0);
      expect(result.withoutEmbeddings).toBe(0);
      expect(result.embeddingModels).toEqual({});
    });

    it('should handle null embedding models', async () => {
      prisma.knowledgeDocument.count
        .mockResolvedValueOnce(5)
        .mockResolvedValueOnce(3);
      prisma.knowledgeDocument.findMany.mockResolvedValue([
        { embeddingModel: 'text-embedding-ada-002' },
        { embeddingModel: null },
        { embeddingModel: 'text-embedding-ada-002' },
      ]);

      const result = await service.getEmbeddingStats('tenant-1');

      expect(result.embeddingModels).toEqual({
        'text-embedding-ada-002': 2,
      });
    });
  });

  // ===========================================================================
  // AI SUMMARY GENERATION (in create)
  // ===========================================================================

  describe('create with AI summary', () => {
    const createDto = {
      title: 'Policies',
      type: 'pdf',
      extractedText: 'Company policies about conduct and leave.',
    };

    it('should generate AI summary when summarization service is configured', async () => {
      embeddingService.isConfigured.mockReturnValue(false);
      summarizationService.isConfigured.mockReturnValue(true);
      summarizationService.generateSummary.mockResolvedValue('AI-generated summary of policies.');

      prisma.knowledgeDocument.create.mockResolvedValue({
        ...mockDocument,
        title: createDto.title,
        aiSummary: 'AI-generated summary of policies.',
      });

      const result = await service.create('tenant-1', createDto);

      expect(summarizationService.generateSummary).toHaveBeenCalledWith(
        createDto.title,
        createDto.extractedText,
      );
      expect(prisma.knowledgeDocument.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          aiSummary: 'AI-generated summary of policies.',
        }),
      });
      expect(result.aiSummary).toBe('AI-generated summary of policies.');
    });

    it('should set aiSummary to null when summarization service is not configured', async () => {
      embeddingService.isConfigured.mockReturnValue(false);
      summarizationService.isConfigured.mockReturnValue(false);

      prisma.knowledgeDocument.create.mockResolvedValue({
        ...mockDocument,
        title: createDto.title,
        aiSummary: null,
      });

      await service.create('tenant-1', createDto);

      expect(summarizationService.generateSummary).not.toHaveBeenCalled();
      expect(prisma.knowledgeDocument.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          aiSummary: null,
        }),
      });
    });

    it('should set aiSummary to null when no extractedText is provided', async () => {
      embeddingService.isConfigured.mockReturnValue(false);
      summarizationService.isConfigured.mockReturnValue(true);

      prisma.knowledgeDocument.create.mockResolvedValue({
        ...mockDocument,
        title: 'No Content',
        aiSummary: null,
      });

      await service.create('tenant-1', { title: 'No Content' });

      expect(summarizationService.generateSummary).not.toHaveBeenCalled();
    });

    it('should handle summarization failure gracefully (null)', async () => {
      embeddingService.isConfigured.mockReturnValue(false);
      summarizationService.isConfigured.mockReturnValue(true);
      summarizationService.generateSummary.mockResolvedValue(null);

      prisma.knowledgeDocument.create.mockResolvedValue({
        ...mockDocument,
        aiSummary: null,
      });

      const result = await service.create('tenant-1', createDto);

      expect(result.aiSummary).toBeNull();
    });
  });

  // ===========================================================================
  // UPDATE SUMMARY
  // ===========================================================================

  describe('updateSummary', () => {
    it('should update clientEditedSummary and tracking fields', async () => {
      prisma.knowledgeDocument.findFirst
        .mockResolvedValueOnce(mockDocument) // For the initial lookup
        .mockResolvedValueOnce({
          ...mockDocument,
          clientEditedSummary: 'My edited summary',
          summaryEditedAt: new Date(),
          summaryEditedBy: 'user-1',
          version: 2,
        }); // For the re-fetch after update

      prisma.knowledgeDocument.update.mockResolvedValue({
        ...mockDocument,
        clientEditedSummary: 'My edited summary',
        summaryEditedAt: new Date(),
        summaryEditedBy: 'user-1',
        version: 2,
      });

      embeddingService.isConfigured.mockReturnValue(false);

      const result = await service.updateSummary('doc-1', 'tenant-1', 'My edited summary', 'user-1');

      expect(prisma.knowledgeDocument.update).toHaveBeenCalledWith({
        where: { id: 'doc-1' },
        data: {
          clientEditedSummary: 'My edited summary',
          summaryEditedAt: expect.any(Date),
          summaryEditedBy: 'user-1',
          version: { increment: 1 },
        },
      });
      expect(result.clientEditedSummary).toBe('My edited summary');
      expect(result.summaryEditedBy).toBe('user-1');
    });

    it('should throw NotFoundException when document not found', async () => {
      prisma.knowledgeDocument.findFirst.mockResolvedValue(null);

      await expect(
        service.updateSummary('invalid-id', 'tenant-1', 'summary', 'user-1'),
      ).rejects.toThrow(NotFoundException);
    });

    it('should regenerate embedding incorporating client summary', async () => {
      prisma.knowledgeDocument.findFirst
        .mockResolvedValueOnce(mockDocument)
        .mockResolvedValueOnce({
          ...mockDocument,
          clientEditedSummary: 'Client summary',
          version: 2,
        });

      prisma.knowledgeDocument.update.mockResolvedValue({
        ...mockDocument,
        clientEditedSummary: 'Client summary',
        version: 2,
      });

      embeddingService.isConfigured.mockReturnValue(true);
      embeddingService.createSearchableText.mockReturnValue('Title with summary and content');
      embeddingService.generateEmbedding.mockResolvedValue({
        embedding: [0.5, 0.6, 0.7],
        model: 'text-embedding-ada-002',
        tokensUsed: 15,
      });

      await service.updateSummary('doc-1', 'tenant-1', 'Client summary', 'user-1');

      expect(embeddingService.createSearchableText).toHaveBeenCalledWith(
        mockDocument.title,
        mockDocument.extractedText,
        'Client summary',
      );
      expect(embeddingService.generateEmbedding).toHaveBeenCalled();
      // Should have been called twice: once for summary update, once for embedding update
      expect(prisma.knowledgeDocument.update).toHaveBeenCalledTimes(2);
      expect(prisma.knowledgeDocument.update).toHaveBeenCalledWith({
        where: { id: 'doc-1' },
        data: expect.objectContaining({
          embedding: [0.5, 0.6, 0.7],
          embeddingModel: 'text-embedding-ada-002',
          embeddedAt: expect.any(Date),
        }),
      });
    });

    it('should not regenerate embedding when embedding service is not configured', async () => {
      prisma.knowledgeDocument.findFirst
        .mockResolvedValueOnce(mockDocument)
        .mockResolvedValueOnce({
          ...mockDocument,
          clientEditedSummary: 'Client summary',
        });

      prisma.knowledgeDocument.update.mockResolvedValue({
        ...mockDocument,
        clientEditedSummary: 'Client summary',
      });

      embeddingService.isConfigured.mockReturnValue(false);

      await service.updateSummary('doc-1', 'tenant-1', 'Client summary', 'user-1');

      expect(embeddingService.generateEmbedding).not.toHaveBeenCalled();
      // Only the summary update, no embedding update
      expect(prisma.knowledgeDocument.update).toHaveBeenCalledTimes(1);
    });

    it('should preserve aiSummary when updating clientEditedSummary', async () => {
      const docWithAiSummary = {
        ...mockDocument,
        aiSummary: 'Original AI summary',
      };

      prisma.knowledgeDocument.findFirst
        .mockResolvedValueOnce(docWithAiSummary)
        .mockResolvedValueOnce({
          ...docWithAiSummary,
          clientEditedSummary: 'Client version',
          summaryEditedAt: new Date(),
          summaryEditedBy: 'user-1',
        });

      prisma.knowledgeDocument.update.mockResolvedValue({
        ...docWithAiSummary,
        clientEditedSummary: 'Client version',
        summaryEditedAt: new Date(),
        summaryEditedBy: 'user-1',
      });

      embeddingService.isConfigured.mockReturnValue(false);

      const result = await service.updateSummary('doc-1', 'tenant-1', 'Client version', 'user-1');

      // The update should NOT overwrite aiSummary
      expect(prisma.knowledgeDocument.update).toHaveBeenCalledWith({
        where: { id: 'doc-1' },
        data: {
          clientEditedSummary: 'Client version',
          summaryEditedAt: expect.any(Date),
          summaryEditedBy: 'user-1',
          version: { increment: 1 },
        },
      });
      expect(result.aiSummary).toBe('Original AI summary');
      expect(result.clientEditedSummary).toBe('Client version');
    });
  });

  // ===========================================================================
  // MAP TO RESPONSE — summary fields
  // ===========================================================================

  describe('mapToResponse summary fields', () => {
    it('should return all 4 summary fields', async () => {
      const docWithSummaries = {
        ...mockDocument,
        aiSummary: 'AI generated text',
        clientEditedSummary: 'Client edited text',
        summaryEditedAt: new Date('2026-01-20T10:00:00Z'),
        summaryEditedBy: 'user-123',
      };

      prisma.knowledgeDocument.findFirst.mockResolvedValue(docWithSummaries);

      const result = await service.findOne('doc-1', 'tenant-1');

      expect(result.aiSummary).toBe('AI generated text');
      expect(result.clientEditedSummary).toBe('Client edited text');
      expect(result.summaryEditedAt).toEqual(new Date('2026-01-20T10:00:00Z'));
      expect(result.summaryEditedBy).toBe('user-123');
    });

    it('should default summary fields to null when not present on document', async () => {
      prisma.knowledgeDocument.findFirst.mockResolvedValue(mockDocument);

      const result = await service.findOne('doc-1', 'tenant-1');

      expect(result.aiSummary).toBeNull();
      expect(result.clientEditedSummary).toBeNull();
      expect(result.summaryEditedAt).toBeNull();
      expect(result.summaryEditedBy).toBeNull();
    });
  });

  describe('service without embedding service', () => {
    let serviceWithoutEmbedding: KnowledgeDocumentsService;

    beforeEach(async () => {
      const mockPrisma = {
        knowledgeDocument: {
          findMany: jest.fn(),
          findFirst: jest.fn(),
          create: jest.fn(),
          update: jest.fn(),
          count: jest.fn(),
        },
      };

      const module: TestingModule = await Test.createTestingModule({
        providers: [
          KnowledgeDocumentsService,
          { provide: PrismaService, useValue: mockPrisma },
        ],
      }).compile();

      serviceWithoutEmbedding = module.get<KnowledgeDocumentsService>(
        KnowledgeDocumentsService,
      );
      prisma = module.get(PrismaService);
    });

    it('should create document without embedding when service not injected', async () => {
      prisma.knowledgeDocument.create.mockResolvedValue(mockDocument);

      const result = await serviceWithoutEmbedding.create('tenant-1', {
        title: 'Test',
      });

      expect(result).toBeDefined();
      expect(prisma.knowledgeDocument.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          embedding: null,
          embeddingModel: null,
          embeddedAt: null,
        }),
      });
    });

    it('should fall back to keyword search when embedding service not injected', async () => {
      prisma.knowledgeDocument.findMany.mockResolvedValue([mockDocument]);

      const result = await serviceWithoutEmbedding.semanticSearch('tenant-1', 'query');

      expect(result.searchType).toBe('keyword');
    });
  });
});
