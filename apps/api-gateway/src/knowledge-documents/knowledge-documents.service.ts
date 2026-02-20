import { Injectable, NotFoundException, Logger, Optional, BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service.js';
import { EmbeddingService } from './embedding.service.js';
import { SummarizationService } from './summarization.service.js';
import {
  CreateKnowledgeDocumentDto,
  UpdateKnowledgeDocumentDto,
  KnowledgeDocumentResponse,
  KnowledgeDocumentListResponse,
  SemanticSearchOptions,
  SemanticSearchResponse,
  MAX_FILE_SIZE,
  MAX_FILE_SIZE_MB,
  MAX_EXTRACTED_TEXT_LENGTH,
  MAX_EXTRACTED_TEXT_MB,
} from './dto/knowledge-document.dto.js';

@Injectable()
export class KnowledgeDocumentsService {
  private readonly logger = new Logger(KnowledgeDocumentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly embeddingService?: EmbeddingService,
    @Optional() private readonly summarizationService?: SummarizationService,
  ) {}

  async create(
    tenantId: string,
    dto: CreateKnowledgeDocumentDto,
  ): Promise<KnowledgeDocumentResponse> {
    // Validate extracted text length if provided
    if (dto.extractedText && dto.extractedText.length > MAX_EXTRACTED_TEXT_LENGTH) {
      throw new BadRequestException(
        `Extracted text length (${(dto.extractedText.length / (1024 * 1024)).toFixed(2)}MB) exceeds maximum limit of ${MAX_EXTRACTED_TEXT_MB}MB`
      );
    }

    // Generate embedding if service is available and configured
    let embeddingData: { embedding: number[]; model: string } | null = null;
    if (this.embeddingService?.isConfigured()) {
      const searchableText = this.embeddingService.createSearchableText(
        dto.title,
        dto.extractedText,
      );
      const result = await this.embeddingService.generateEmbedding(searchableText);
      if (result) {
        embeddingData = { embedding: result.embedding, model: result.model };
        this.logger.debug(`Generated embedding for document: ${dto.title}`);
      }
    }

    // Generate AI summary if service is available
    let aiSummary: string | null = null;
    if (this.summarizationService?.isConfigured() && dto.extractedText) {
      aiSummary = await this.summarizationService.generateSummary(dto.title, dto.extractedText);
    }

    const document = await this.prisma.knowledgeDocument.create({
      data: {
        tenantId,
        industryId: dto.industryId || null,
        title: dto.title,
        type: dto.type || null,
        fileUrl: dto.fileUrl || null,
        extractedText: dto.extractedText || null,
        terminology: (dto.terminology || {}) as Prisma.InputJsonValue,
        active: dto.active ?? true,
        // Embedding fields
        embedding: (embeddingData?.embedding as Prisma.InputJsonValue) ?? null,
        embeddingModel: embeddingData?.model ?? null,
        embeddedAt: embeddingData ? new Date() : null,
        // Summary fields
        aiSummary,
      },
    });

    this.logger.log(`Knowledge document created: ${document.id} for tenant ${tenantId}`);
    return this.mapToResponse(document);
  }

  async findAll(
    tenantId: string,
    page = 1,
    limit = 20,
    type?: string,
    activeOnly = true,
    includeDeleted = false,
  ): Promise<KnowledgeDocumentListResponse> {
    const skip = (page - 1) * limit;

    const where: Prisma.KnowledgeDocumentWhereInput = {
      tenantId,
      ...(type && { type }),
      ...(activeOnly && { active: true }),
      // Filter out soft-deleted records unless includeDeleted is true
      ...(!includeDeleted && { deletedAt: null }),
    };

    const [documents, total] = await Promise.all([
      this.prisma.knowledgeDocument.findMany({
        where,
        skip,
        take: limit,
        orderBy: { uploadedAt: 'desc' },
      }),
      this.prisma.knowledgeDocument.count({ where }),
    ]);

    return {
      data: documents.map(this.mapToResponse),
      total,
      page,
      limit,
    };
  }

  async findOne(
    id: string,
    tenantId: string,
    includeDeleted = false,
  ): Promise<KnowledgeDocumentResponse> {
    const document = await this.prisma.knowledgeDocument.findFirst({
      where: {
        id,
        tenantId,
        ...(!includeDeleted && { deletedAt: null }),
      },
    });

    if (!document) {
      throw new NotFoundException('Knowledge document not found');
    }

    return this.mapToResponse(document);
  }

  async findByType(
    tenantId: string,
    type: string,
    includeDeleted = false,
  ): Promise<KnowledgeDocumentResponse[]> {
    const documents = await this.prisma.knowledgeDocument.findMany({
      where: {
        tenantId,
        type,
        active: true,
        ...(!includeDeleted && { deletedAt: null }),
      },
      orderBy: { title: 'asc' },
    });

    return documents.map(this.mapToResponse);
  }

  async search(
    tenantId: string,
    query: string,
    includeDeleted = false,
  ): Promise<KnowledgeDocumentResponse[]> {
    // Simple text search in title and extracted text
    const documents = await this.prisma.knowledgeDocument.findMany({
      where: {
        tenantId,
        active: true,
        OR: [
          { title: { contains: query, mode: 'insensitive' } },
          { extractedText: { contains: query, mode: 'insensitive' } },
        ],
        ...(!includeDeleted && { deletedAt: null }),
      },
      take: 20,
      orderBy: { uploadedAt: 'desc' },
    });

    return documents.map(this.mapToResponse);
  }

  async update(
    id: string,
    tenantId: string,
    dto: UpdateKnowledgeDocumentDto,
  ): Promise<KnowledgeDocumentResponse> {
    const existing = await this.prisma.knowledgeDocument.findFirst({
      where: { id, tenantId },
    });

    if (!existing) {
      throw new NotFoundException('Knowledge document not found');
    }

    const updateData: Prisma.KnowledgeDocumentUpdateInput = {
      version: { increment: 1 },
    };

    if (dto.title !== undefined) updateData.title = dto.title;
    if (dto.type !== undefined) updateData.type = dto.type;
    if (dto.fileUrl !== undefined) updateData.fileUrl = dto.fileUrl;
    if (dto.extractedText !== undefined) updateData.extractedText = dto.extractedText;
    if (dto.terminology !== undefined)
      updateData.terminology = dto.terminology as Prisma.InputJsonValue;
    if (dto.active !== undefined) updateData.active = dto.active;

    // Regenerate embedding if title or extractedText changed
    const needsReembedding = dto.title !== undefined || dto.extractedText !== undefined;
    if (needsReembedding && this.embeddingService?.isConfigured()) {
      const newTitle = dto.title ?? existing.title;
      const newExtractedText = dto.extractedText ?? existing.extractedText;
      const searchableText = this.embeddingService.createSearchableText(newTitle, newExtractedText, existing.clientEditedSummary);
      const result = await this.embeddingService.generateEmbedding(searchableText);
      if (result) {
        updateData.embedding = result.embedding as Prisma.InputJsonValue;
        updateData.embeddingModel = result.model;
        updateData.embeddedAt = new Date();
        this.logger.debug(`Regenerated embedding for document: ${id}`);
      }
    }

    const document = await this.prisma.knowledgeDocument.update({
      where: { id },
      data: updateData,
    });

    this.logger.log(`Knowledge document updated: ${id}`);
    return this.mapToResponse(document);
  }

  async remove(id: string, tenantId: string, deletedBy?: string): Promise<void> {
    const existing = await this.prisma.knowledgeDocument.findFirst({
      where: { id, tenantId, deletedAt: null },
    });

    if (!existing) {
      throw new NotFoundException('Knowledge document not found');
    }

    // Soft delete instead of hard delete
    await this.prisma.knowledgeDocument.update({
      where: { id },
      data: {
        deletedAt: new Date(),
        deletedBy: deletedBy || null,
      },
    });

    this.logger.log(`Knowledge document soft-deleted: ${id}`);
  }

  async restore(id: string, tenantId: string): Promise<KnowledgeDocumentResponse> {
    const existing = await this.prisma.knowledgeDocument.findFirst({
      where: { id, tenantId, deletedAt: { not: null } },
    });

    if (!existing) {
      throw new NotFoundException('Deleted knowledge document not found');
    }

    const document = await this.prisma.knowledgeDocument.update({
      where: { id },
      data: {
        deletedAt: null,
        deletedBy: null,
      },
    });

    this.logger.log(`Knowledge document restored: ${id}`);

    return this.mapToResponse(document);
  }

  async updateSummary(
    id: string,
    tenantId: string,
    clientEditedSummary: string,
    editedBy: string,
  ): Promise<KnowledgeDocumentResponse> {
    const existing = await this.prisma.knowledgeDocument.findFirst({
      where: { id, tenantId, deletedAt: null },
    });

    if (!existing) {
      throw new NotFoundException('Knowledge document not found');
    }

    const document = await this.prisma.knowledgeDocument.update({
      where: { id },
      data: {
        clientEditedSummary,
        summaryEditedAt: new Date(),
        summaryEditedBy: editedBy,
        version: { increment: 1 },
      },
    });

    // Re-generate embedding incorporating the client summary
    if (this.embeddingService?.isConfigured()) {
      const searchableText = this.embeddingService.createSearchableText(
        existing.title,
        existing.extractedText,
        clientEditedSummary,
      );
      const result = await this.embeddingService.generateEmbedding(searchableText);
      if (result) {
        await this.prisma.knowledgeDocument.update({
          where: { id },
          data: {
            embedding: result.embedding as Prisma.InputJsonValue,
            embeddingModel: result.model,
            embeddedAt: new Date(),
          },
        });
        this.logger.debug(`Regenerated embedding with client summary for document: ${id}`);
      }
    }

    // Re-fetch the updated document
    const updated = await this.prisma.knowledgeDocument.findFirst({
      where: { id },
    });

    this.logger.log(`Knowledge document summary updated: ${id}`);
    return this.mapToResponse(updated || document);
  }

  async findAllIncludingDeleted(
    tenantId: string,
    page = 1,
    limit = 20,
  ): Promise<KnowledgeDocumentListResponse> {
    return this.findAll(tenantId, page, limit, undefined, false, true);
  }

  async uploadDocument(
    tenantId: string,
    file: { buffer: Buffer; originalname: string; mimetype: string; size: number },
    title: string,
    type?: string,
  ): Promise<KnowledgeDocumentResponse> {
    // Validate file size
    if (file.size > MAX_FILE_SIZE) {
      throw new BadRequestException(
        `File size (${(file.size / (1024 * 1024)).toFixed(2)}MB) exceeds maximum limit of ${MAX_FILE_SIZE_MB}MB`
      );
    }

    // Store file content as base64 in PostgreSQL
    const extractedText = file.buffer.toString('base64');

    // Validate extracted text length (base64 increases size by ~33%)
    if (extractedText.length > MAX_EXTRACTED_TEXT_LENGTH) {
      throw new BadRequestException(
        `Extracted text length exceeds maximum limit of ${MAX_EXTRACTED_TEXT_MB}MB`
      );
    }

    // Generate embedding for the uploaded document (only for text-based content)
    let embeddingData: { embedding: number[]; model: string } | null = null;
    const isTextBasedContent =
      file.mimetype.startsWith('text/') ||
      file.mimetype === 'application/pdf' ||
      file.mimetype.includes('word');

    // For now, we only embed the title since extracted text might be base64-encoded binary
    // In a production system, you would extract actual text content from PDFs/docs
    if (this.embeddingService?.isConfigured() && isTextBasedContent) {
      const searchableText = this.embeddingService.createSearchableText(title, null);
      const result = await this.embeddingService.generateEmbedding(searchableText);
      if (result) {
        embeddingData = { embedding: result.embedding, model: result.model };
        this.logger.debug(`Generated embedding for uploaded document: ${title}`);
      }
    }

    // Generate AI summary (the service handles base64 detection)
    let aiSummary: string | null = null;
    if (this.summarizationService?.isConfigured()) {
      aiSummary = await this.summarizationService.generateSummary(title, extractedText);
    }

    const document = await this.prisma.knowledgeDocument.create({
      data: {
        tenantId,
        title,
        type: type || this.getTypeFromMimeType(file.mimetype),
        fileUrl: null,
        extractedText,
        terminology: {
          originalName: file.originalname,
          mimeType: file.mimetype,
          size: file.size,
          storageType: 'base64',
        } as Prisma.InputJsonValue,
        active: true,
        // Embedding fields
        embedding: (embeddingData?.embedding as Prisma.InputJsonValue) ?? null,
        embeddingModel: embeddingData?.model ?? null,
        embeddedAt: embeddingData ? new Date() : null,
        // Summary fields
        aiSummary,
      },
    });

    this.logger.log(`Knowledge document uploaded: ${document.id} for tenant ${tenantId}`);
    return this.mapToResponse(document);
  }

  async getDocumentFile(
    id: string,
    tenantId: string,
  ): Promise<{
    buffer: Buffer;
    mimeType: string;
    originalName: string;
  }> {
    const document = await this.prisma.knowledgeDocument.findFirst({
      where: { id, tenantId },
    });

    if (!document) {
      throw new NotFoundException('Document not found');
    }

    const metadata = document.terminology as { originalName?: string; mimeType?: string } | null;

    return {
      buffer: Buffer.from(document.extractedText || '', 'base64'),
      mimeType: metadata?.mimeType || 'application/octet-stream',
      originalName: metadata?.originalName || 'document',
    };
  }

  /**
   * Perform semantic search using vector embeddings
   * Falls back to keyword search if embeddings are not available
   */
  async semanticSearch(
    tenantId: string,
    query: string,
    options: SemanticSearchOptions = {},
  ): Promise<SemanticSearchResponse> {
    const { limit = 10, minScore = 0.5, includeKeywordFallback = true, type } = options;

    // Check if embedding service is available
    if (!this.embeddingService?.isConfigured()) {
      this.logger.warn('Embedding service not configured, falling back to keyword search');
      const keywordResults = await this.search(tenantId, query);
      return {
        results: keywordResults.map((doc) => ({
          document: doc,
          score: 0.5, // Default score for keyword matches
          matchType: 'keyword' as const,
        })),
        searchType: 'keyword',
        query,
      };
    }

    // Generate embedding for the search query
    const queryEmbeddingResult = await this.embeddingService.generateEmbedding(query);
    if (!queryEmbeddingResult) {
      this.logger.warn('Failed to generate query embedding, falling back to keyword search');
      const keywordResults = await this.search(tenantId, query);
      return {
        results: keywordResults.map((doc) => ({
          document: doc,
          score: 0.5,
          matchType: 'keyword' as const,
        })),
        searchType: 'keyword',
        query,
      };
    }

    // Fetch all documents with embeddings for the tenant
    const where: Prisma.KnowledgeDocumentWhereInput = {
      tenantId,
      active: true,
      deletedAt: null,
      embedding: { not: Prisma.JsonNull },
      ...(type && { type }),
    };

    const documentsWithEmbeddings = await this.prisma.knowledgeDocument.findMany({
      where,
    });

    // Perform semantic search using cosine similarity
    const itemsWithEmbeddings = documentsWithEmbeddings
      .filter((doc) => doc.embedding !== null)
      .map((doc) => ({
        item: doc,
        embedding: doc.embedding as number[],
      }));

    const semanticResults = this.embeddingService.semanticSearch(
      queryEmbeddingResult.embedding,
      itemsWithEmbeddings,
      { limit, minScore },
    );

    // Map to response format with union type for matchType
    const results: Array<{
      document: KnowledgeDocumentResponse;
      score: number;
      matchType: 'semantic' | 'keyword';
    }> = semanticResults.map((result) => ({
      document: this.mapToResponse(result.item),
      score: result.score,
      matchType: 'semantic' as const,
    }));

    // Optionally include keyword search results that weren't found semantically
    if (includeKeywordFallback && results.length < limit) {
      const semanticIds = new Set(results.map((r) => r.document.id));
      const keywordResults = await this.search(tenantId, query);
      const additionalResults = keywordResults
        .filter((doc) => !semanticIds.has(doc.id))
        .slice(0, limit - results.length)
        .map((doc) => ({
          document: doc,
          score: 0.3, // Lower score for keyword-only matches
          matchType: 'keyword' as const,
        }));

      results.push(...additionalResults);
    }

    return {
      results,
      searchType: 'semantic',
      query,
      embeddingModel: queryEmbeddingResult.model,
    };
  }

  /**
   * Generate embeddings for all documents that don't have them yet
   * Useful for backfilling existing documents with embeddings
   */
  async generateMissingEmbeddings(tenantId: string): Promise<{
    processed: number;
    succeeded: number;
    failed: number;
  }> {
    if (!this.embeddingService?.isConfigured()) {
      throw new Error('Embedding service is not configured');
    }

    const documentsWithoutEmbeddings = await this.prisma.knowledgeDocument.findMany({
      where: {
        tenantId,
        active: true,
        deletedAt: null,
        embedding: { equals: Prisma.JsonNull },
      },
    });

    let succeeded = 0;
    let failed = 0;

    for (const doc of documentsWithoutEmbeddings) {
      try {
        const searchableText = this.embeddingService.createSearchableText(
          doc.title,
          doc.extractedText,
          doc.clientEditedSummary,
        );
        const result = await this.embeddingService.generateEmbedding(searchableText);

        if (result) {
          await this.prisma.knowledgeDocument.update({
            where: { id: doc.id },
            data: {
              embedding: result.embedding as Prisma.InputJsonValue,
              embeddingModel: result.model,
              embeddedAt: new Date(),
            },
          });
          succeeded++;
          this.logger.debug(`Generated embedding for document: ${doc.id}`);
        } else {
          failed++;
        }
      } catch (error) {
        failed++;
        this.logger.error(`Failed to generate embedding for document ${doc.id}: ${error}`);
      }
    }

    this.logger.log(
      `Embedding backfill completed: ${succeeded} succeeded, ${failed} failed out of ${documentsWithoutEmbeddings.length}`,
    );

    return {
      processed: documentsWithoutEmbeddings.length,
      succeeded,
      failed,
    };
  }

  /**
   * Get statistics about embeddings for a tenant
   */
  async getEmbeddingStats(tenantId: string): Promise<{
    total: number;
    withEmbeddings: number;
    withoutEmbeddings: number;
    embeddingModels: Record<string, number>;
  }> {
    const total = await this.prisma.knowledgeDocument.count({
      where: { tenantId, active: true, deletedAt: null },
    });

    const withEmbeddings = await this.prisma.knowledgeDocument.count({
      where: {
        tenantId,
        active: true,
        deletedAt: null,
        embedding: { not: Prisma.JsonNull },
      },
    });

    // Get model distribution
    const documentsWithModels = await this.prisma.knowledgeDocument.findMany({
      where: {
        tenantId,
        active: true,
        deletedAt: null,
        embeddingModel: { not: null },
      },
      select: { embeddingModel: true },
    });

    const embeddingModels: Record<string, number> = {};
    for (const doc of documentsWithModels) {
      if (doc.embeddingModel) {
        embeddingModels[doc.embeddingModel] = (embeddingModels[doc.embeddingModel] || 0) + 1;
      }
    }

    return {
      total,
      withEmbeddings,
      withoutEmbeddings: total - withEmbeddings,
      embeddingModels,
    };
  }

  private getTypeFromMimeType(mimeType: string): string {
    if (mimeType === 'application/pdf') return 'pdf';
    if (mimeType.startsWith('text/')) return 'text';
    if (mimeType.includes('word')) return 'document';
    return 'file';
  }

  private mapToResponse(document: {
    id: string;
    tenantId: string | null;
    industryId: string | null;
    title: string;
    type: string | null;
    fileUrl: string | null;
    extractedText: string | null;
    terminology: unknown;
    version: number;
    active: boolean;
    uploadedAt: Date;
    updatedAt: Date;
    aiSummary?: string | null;
    clientEditedSummary?: string | null;
    summaryEditedAt?: Date | null;
    summaryEditedBy?: string | null;
  }): KnowledgeDocumentResponse {
    return {
      id: document.id,
      tenantId: document.tenantId,
      industryId: document.industryId,
      title: document.title,
      type: document.type,
      fileUrl: document.fileUrl,
      extractedText: document.extractedText,
      terminology: document.terminology as Record<string, unknown>,
      version: document.version,
      active: document.active,
      uploadedAt: document.uploadedAt,
      updatedAt: document.updatedAt,
      aiSummary: document.aiSummary ?? null,
      clientEditedSummary: document.clientEditedSummary ?? null,
      summaryEditedAt: document.summaryEditedAt ?? null,
      summaryEditedBy: document.summaryEditedBy ?? null,
    };
  }
}
