import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { DocumentsService } from './documents.service';
import { PrismaService } from '../database/prisma.service';
import { StorageService } from '../storage/storage.service';
import { DocumentType } from './dto/index';

describe('DocumentsService', () => {
  let service: DocumentsService;
  let prisma: any;
  let storage: jest.Mocked<StorageService>;

  const tenantId = 'tenant-123';

  const mockDocument = {
    id: 'doc-1',
    tenantId,
    title: 'Test Doc',
    extractedText: 'Some content',
    type: DocumentType.PDF,
    fileUrl: 'https://storage/file.pdf',
    active: true,
    terminology: {},
    uploadedAt: new Date(),
  };

  const mockFaq = {
    id: 'faq-1',
    tenantId,
    title: 'How to book?',
    extractedText: 'Click the book button.',
    type: DocumentType.FAQ,
    fileUrl: null,
    active: true,
    terminology: { question: 'How to book?', answer: 'Click the book button.', category: 'booking' },
    uploadedAt: new Date(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DocumentsService,
        {
          provide: PrismaService,
          useValue: {
            knowledgeDocument: {
              create: jest.fn(),
              findMany: jest.fn(),
              findFirst: jest.fn(),
              update: jest.fn(),
            },
          },
        },
        {
          provide: StorageService,
          useValue: {
            uploadFile: jest.fn().mockResolvedValue('https://storage/uploaded.pdf'),
            deleteFile: jest.fn().mockResolvedValue(undefined),
            getFileUrl: jest.fn().mockResolvedValue('https://storage/presigned-url'),
          },
        },
      ],
    }).compile();

    service = module.get<DocumentsService>(DocumentsService);
    prisma = module.get(PrismaService);
    storage = module.get(StorageService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // ======================== Document CRUD ========================

  describe('createDocument', () => {
    it('should create a document record', async () => {
      prisma.knowledgeDocument.create.mockResolvedValue(mockDocument);

      const result = await service.createDocument({
        tenantId,
        title: 'Test Doc',
        extractedText: 'Some content',
        type: DocumentType.PDF,
      } as any);

      expect(result).toEqual(mockDocument);
      expect(prisma.knowledgeDocument.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ tenantId, title: 'Test Doc', active: true }),
        }),
      );
    });
  });

  describe('uploadPdf', () => {
    it('should upload file and create document', async () => {
      prisma.knowledgeDocument.create.mockResolvedValue(mockDocument);
      const file = {
        originalname: 'test.pdf',
        buffer: Buffer.from('fake pdf'),
        mimetype: 'application/pdf',
        size: 100,
      } as Express.Multer.File;

      const result = await service.uploadPdf(tenantId, file);

      expect(storage.uploadFile).toHaveBeenCalledWith(tenantId, 'test.pdf', file.buffer, 'application/pdf');
      expect(prisma.knowledgeDocument.create).toHaveBeenCalled();
      expect(result).toEqual(mockDocument);
    });
  });

  describe('findAllByTenant', () => {
    it('should return active documents for tenant', async () => {
      prisma.knowledgeDocument.findMany.mockResolvedValue([mockDocument]);

      const result = await service.findAllByTenant(tenantId);

      expect(result).toEqual([mockDocument]);
      expect(prisma.knowledgeDocument.findMany).toHaveBeenCalledWith({
        where: { tenantId, active: true },
        orderBy: { uploadedAt: 'desc' },
      });
    });
  });

  describe('findOne', () => {
    it('should return document when found', async () => {
      prisma.knowledgeDocument.findFirst.mockResolvedValue(mockDocument);

      const result = await service.findOne('doc-1', tenantId);

      expect(result).toEqual(mockDocument);
    });

    it('should throw NotFoundException when not found', async () => {
      prisma.knowledgeDocument.findFirst.mockResolvedValue(null);

      await expect(service.findOne('doc-999', tenantId)).rejects.toThrow(NotFoundException);
    });
  });

  describe('updateDocument', () => {
    it('should update document after verifying existence', async () => {
      prisma.knowledgeDocument.findFirst.mockResolvedValue(mockDocument);
      prisma.knowledgeDocument.update.mockResolvedValue({ ...mockDocument, title: 'Updated' });

      const result = await service.updateDocument('doc-1', tenantId, { title: 'Updated' } as any);

      expect(result.title).toBe('Updated');
      expect(prisma.knowledgeDocument.update).toHaveBeenCalledWith({
        where: { id: 'doc-1' },
        data: expect.any(Object),
      });
    });

    it('should throw NotFoundException if document does not exist', async () => {
      prisma.knowledgeDocument.findFirst.mockResolvedValue(null);

      await expect(service.updateDocument('doc-999', tenantId, {} as any)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('deleteDocument', () => {
    it('should soft-delete document and remove from storage', async () => {
      prisma.knowledgeDocument.findFirst.mockResolvedValue(mockDocument);
      prisma.knowledgeDocument.update.mockResolvedValue({ ...mockDocument, active: false });

      const result = await service.deleteDocument('doc-1', tenantId);

      expect(storage.deleteFile).toHaveBeenCalledWith(mockDocument.fileUrl);
      expect(prisma.knowledgeDocument.update).toHaveBeenCalledWith({
        where: { id: 'doc-1' },
        data: { active: false },
      });
      expect(result.active).toBe(false);
    });

    it('should not call storage.deleteFile when no fileUrl', async () => {
      prisma.knowledgeDocument.findFirst.mockResolvedValue({ ...mockDocument, fileUrl: null });
      prisma.knowledgeDocument.update.mockResolvedValue({ ...mockDocument, active: false });

      await service.deleteDocument('doc-1', tenantId);

      expect(storage.deleteFile).not.toHaveBeenCalled();
    });

    it('should continue soft-delete even if storage deletion fails', async () => {
      prisma.knowledgeDocument.findFirst.mockResolvedValue(mockDocument);
      prisma.knowledgeDocument.update.mockResolvedValue({ ...mockDocument, active: false });
      storage.deleteFile.mockRejectedValue(new Error('Storage error'));

      const result = await service.deleteDocument('doc-1', tenantId);

      expect(result.active).toBe(false);
    });
  });

  describe('getDocumentDownloadUrl', () => {
    it('should return presigned URL', async () => {
      prisma.knowledgeDocument.findFirst.mockResolvedValue(mockDocument);

      const result = await service.getDocumentDownloadUrl('doc-1', tenantId);

      expect(result).toBe('https://storage/presigned-url');
      expect(storage.getFileUrl).toHaveBeenCalledWith(mockDocument.fileUrl);
    });

    it('should throw NotFoundException when document has no file', async () => {
      prisma.knowledgeDocument.findFirst.mockResolvedValue({ ...mockDocument, fileUrl: null });

      await expect(service.getDocumentDownloadUrl('doc-1', tenantId)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ======================== FAQ CRUD ========================

  describe('createFaq', () => {
    it('should create FAQ document', async () => {
      prisma.knowledgeDocument.create.mockResolvedValue(mockFaq);

      const result = await service.createFaq({
        tenantId,
        question: 'How to book?',
        answer: 'Click the book button.',
        category: 'booking',
      } as any);

      expect(result).toEqual(mockFaq);
      expect(prisma.knowledgeDocument.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ type: DocumentType.FAQ }),
        }),
      );
    });
  });

  describe('findAllFaqsByTenant', () => {
    it('should return all FAQs without category filter', async () => {
      prisma.knowledgeDocument.findMany.mockResolvedValue([mockFaq]);

      const result = await service.findAllFaqsByTenant(tenantId);

      expect(result).toEqual([mockFaq]);
    });

    it('should filter by category when provided', async () => {
      prisma.knowledgeDocument.findMany.mockResolvedValue([
        mockFaq,
        { ...mockFaq, id: 'faq-2', terminology: { category: 'pricing' } },
      ]);

      const result = await service.findAllFaqsByTenant(tenantId, 'booking');

      expect(result).toHaveLength(1);
      expect(result[0].id).toBe('faq-1');
    });
  });

  describe('updateFaq', () => {
    it('should update FAQ fields and terminology', async () => {
      prisma.knowledgeDocument.findFirst.mockResolvedValue(mockFaq);
      prisma.knowledgeDocument.update.mockResolvedValue({ ...mockFaq, title: 'Updated Q' });

      const result = await service.updateFaq('faq-1', tenantId, {
        question: 'Updated Q',
        answer: 'Updated A',
      } as any);

      expect(prisma.knowledgeDocument.update).toHaveBeenCalledWith({
        where: { id: 'faq-1' },
        data: expect.objectContaining({
          title: 'Updated Q',
          extractedText: 'Updated A',
        }),
      });
    });
  });

  // ======================== Search ========================

  describe('searchDocuments', () => {
    it('should search by title and text', async () => {
      prisma.knowledgeDocument.findMany.mockResolvedValue([mockDocument]);

      const result = await service.searchDocuments(tenantId, 'test');

      expect(result).toEqual([mockDocument]);
      expect(prisma.knowledgeDocument.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenantId,
            active: true,
            OR: expect.any(Array),
          }),
          take: 10,
        }),
      );
    });

    it('should respect custom limit', async () => {
      prisma.knowledgeDocument.findMany.mockResolvedValue([]);

      await service.searchDocuments(tenantId, 'query', 5);

      expect(prisma.knowledgeDocument.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 5 }),
      );
    });
  });

  describe('getKnowledgeContext', () => {
    it('should return formatted context for AI consumption', async () => {
      prisma.knowledgeDocument.findMany.mockResolvedValue([mockFaq, mockDocument]);

      const result = await service.getKnowledgeContext(tenantId, 'book');

      expect(result.documents).toHaveLength(2);
      expect(result.formattedContext).toContain('Q:');
      expect(result.formattedContext).toContain('Document:');
    });

    it('should return empty context when no results', async () => {
      prisma.knowledgeDocument.findMany.mockResolvedValue([]);

      const result = await service.getKnowledgeContext(tenantId, 'nonexistent');

      expect(result.documents).toHaveLength(0);
      expect(result.formattedContext).toBe('');
    });
  });
});
