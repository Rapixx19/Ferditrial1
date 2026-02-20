import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service.js';
import { StorageService } from '../storage/storage.service.js';
import {
  CreateDocumentDto,
  CreateFaqDto,
  UpdateDocumentDto,
  UpdateFaqDto,
  DocumentType,
} from './dto/index.js';

// Dynamic import for pdf-parse (CommonJS module)
const loadPdfParse = async (): Promise<(buffer: Buffer) => Promise<{ text: string }>> => {
  const module = await import('pdf-parse');
  return module.default as (buffer: Buffer) => Promise<{ text: string }>;
};

@Injectable()
export class DocumentsService {
  private readonly logger = new Logger(DocumentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
  ) {}

  // ==================== DOCUMENT CRUD ====================

  async createDocument(dto: CreateDocumentDto) {
    return this.prisma.knowledgeDocument.create({
      data: {
        tenantId: dto.tenantId,
        title: dto.title,
        extractedText: dto.extractedText || '',
        type: dto.type,
        terminology: (dto.terminology || {}) as Prisma.InputJsonValue,
        active: true,
      },
    });
  }

  async uploadPdf(tenantId: string, file: Express.Multer.File) {
    // Upload to MinIO
    const fileUrl = await this.storage.uploadFile(
      tenantId,
      file.originalname,
      file.buffer,
      file.mimetype,
    );

    // Extract text from PDF
    let extractedText = '';
    try {
      const pdfParse = await loadPdfParse();
      const pdfData = await pdfParse(file.buffer);
      extractedText = pdfData.text;
      this.logger.log(`Extracted ${extractedText.length} characters from PDF`);
    } catch (error) {
      this.logger.warn(`Failed to extract PDF text: ${error}`);
    }

    // Create document record
    const document = await this.prisma.knowledgeDocument.create({
      data: {
        tenantId,
        title: file.originalname,
        extractedText,
        type: DocumentType.PDF,
        fileUrl,
        active: true,
        terminology: {
          originalName: file.originalname,
          mimeType: file.mimetype,
          size: file.size,
        },
      },
    });

    return document;
  }

  async findAllByTenant(tenantId: string) {
    return this.prisma.knowledgeDocument.findMany({
      where: { tenantId, active: true },
      orderBy: { uploadedAt: 'desc' },
    });
  }

  async findOne(id: string, tenantId: string) {
    const document = await this.prisma.knowledgeDocument.findFirst({
      where: { id, tenantId },
    });

    if (!document) {
      throw new NotFoundException(`Document ${id} not found`);
    }

    return document;
  }

  async updateDocument(id: string, tenantId: string, dto: UpdateDocumentDto) {
    await this.findOne(id, tenantId); // Verify exists

    return this.prisma.knowledgeDocument.update({
      where: { id },
      data: {
        ...dto,
        terminology: dto.terminology as Prisma.InputJsonValue,
      },
    });
  }

  async deleteDocument(id: string, tenantId: string) {
    const document = await this.findOne(id, tenantId);

    // Delete from storage if it has a file URL
    if (document.fileUrl) {
      try {
        await this.storage.deleteFile(document.fileUrl);
      } catch (error) {
        this.logger.warn(`Failed to delete file from storage: ${error}`);
      }
    }

    // Soft delete by marking inactive
    return this.prisma.knowledgeDocument.update({
      where: { id },
      data: { active: false },
    });
  }

  async getDocumentDownloadUrl(id: string, tenantId: string) {
    const document = await this.findOne(id, tenantId);

    if (!document.fileUrl) {
      throw new NotFoundException('Document has no downloadable file');
    }

    return this.storage.getFileUrl(document.fileUrl);
  }

  // ==================== FAQ CRUD ====================

  async createFaq(dto: CreateFaqDto) {
    return this.prisma.knowledgeDocument.create({
      data: {
        tenantId: dto.tenantId,
        title: dto.question,
        extractedText: dto.answer,
        type: DocumentType.FAQ,
        active: true,
        terminology: {
          question: dto.question,
          answer: dto.answer,
          category: dto.category,
        },
      },
    });
  }

  async findAllFaqsByTenant(tenantId: string, category?: string) {
    const documents = await this.prisma.knowledgeDocument.findMany({
      where: {
        tenantId,
        type: DocumentType.FAQ,
        active: true,
      },
      orderBy: { uploadedAt: 'desc' },
    });

    // Filter by category if provided (stored in terminology JSON)
    if (category) {
      return documents.filter((doc) => {
        const terminology = doc.terminology as Record<string, unknown>;
        return terminology?.category === category;
      });
    }

    return documents;
  }

  async updateFaq(id: string, tenantId: string, dto: UpdateFaqDto) {
    const existing = await this.findOne(id, tenantId);

    const data: Record<string, unknown> = {};
    const existingTerminology = (existing.terminology as Record<string, unknown>) || {};

    if (dto.question) {
      data.title = dto.question;
    }
    if (dto.answer) {
      data.extractedText = dto.answer;
    }
    if (dto.active !== undefined) {
      data.active = dto.active;
    }

    // Update terminology with new values
    data.terminology = {
      ...existingTerminology,
      ...(dto.question && { question: dto.question }),
      ...(dto.answer && { answer: dto.answer }),
      ...(dto.category && { category: dto.category }),
    };

    return this.prisma.knowledgeDocument.update({
      where: { id },
      data,
    });
  }

  // ==================== SEARCH & RETRIEVAL ====================

  async searchDocuments(tenantId: string, query: string, limit = 10) {
    // Simple text search - in production, use vector similarity search
    const documents = await this.prisma.knowledgeDocument.findMany({
      where: {
        tenantId,
        active: true,
        OR: [
          { title: { contains: query, mode: 'insensitive' } },
          { extractedText: { contains: query, mode: 'insensitive' } },
        ],
      },
      take: limit,
      orderBy: { uploadedAt: 'desc' },
    });

    return documents;
  }

  async getKnowledgeContext(tenantId: string, query: string) {
    // Get relevant FAQs and documents for AI context
    const results = await this.searchDocuments(tenantId, query, 5);

    // Format for AI consumption
    const context = results.map((doc) => {
      if (doc.type === DocumentType.FAQ) {
        const terminology = doc.terminology as Record<string, unknown>;
        return `Q: ${(terminology?.question as string) || doc.title}\nA: ${(terminology?.answer as string) || doc.extractedText}`;
      }
      return `Document: ${doc.title}\n${doc.extractedText?.substring(0, 500)}...`;
    });

    return {
      documents: results,
      formattedContext: context.join('\n\n---\n\n'),
    };
  }
}
