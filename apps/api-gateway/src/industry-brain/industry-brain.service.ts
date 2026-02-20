import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
  Optional,
} from '@nestjs/common';
import { PrismaService } from '../database/prisma.service.js';
import { DocumentProcessorService } from './document-processor.service.js';
import { RagService, RagContext } from './rag.service.js';
import { VectorStoreService } from './vector-store.service.js';
import { AutoRagInjectionService } from './auto-rag-injection.service.js';

// Internal interfaces for service operations (DTOs are imported from dto/ in controller)
interface CreateBrainInput {
  industryId: string;
  name: string;
  systemPrompt: string;
  personality?: Record<string, unknown>;
  isActive?: boolean;
}

interface UpdateBrainInput {
  name?: string;
  systemPrompt?: string;
  personality?: Record<string, unknown>;
  isActive?: boolean;
}

interface UploadDocInput {
  industryBrainId?: string;
  tenantId?: string;
  title: string;
  type?: string;
}

@Injectable()
export class IndustryBrainService {
  private readonly logger = new Logger(IndustryBrainService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly documentProcessor: DocumentProcessorService,
    private readonly ragService: RagService,
    private readonly vectorStore: VectorStoreService,
    @Optional() private readonly autoRagInjection?: AutoRagInjectionService,
  ) {}

  // ============================================================================
  // INDUSTRY BRAIN CRUD
  // ============================================================================

  async create(dto: CreateBrainInput) {
    // Check if brain already exists for this industry
    const existing = await this.prisma.industryBrain.findUnique({
      where: { industryId: dto.industryId },
    });

    if (existing) {
      throw new BadRequestException('Industry brain already exists for this industry');
    }

    // Verify industry exists
    const industry = await this.prisma.industry.findUnique({
      where: { id: dto.industryId },
    });

    if (!industry) {
      throw new NotFoundException('Industry not found');
    }

    const brain = await this.prisma.industryBrain.create({
      data: {
        industryId: dto.industryId,
        name: dto.name,
        systemPrompt: dto.systemPrompt,
        personality: (dto.personality || {}) as object,
        isActive: dto.isActive ?? true,
      },
      include: { industry: true },
    });

    this.logger.log(`Created industry brain ${brain.id} for industry ${industry.name}`);
    return brain;
  }

  async findById(id: string) {
    const brain = await this.prisma.industryBrain.findUnique({
      where: { id },
      include: {
        industry: true,
        _count: {
          select: { chunks: true },
        },
      },
    });

    if (!brain) {
      throw new NotFoundException('Industry brain not found');
    }

    return brain;
  }

  async findByIndustryId(industryId: string) {
    const brain = await this.prisma.industryBrain.findUnique({
      where: { industryId },
      include: {
        industry: true,
        _count: {
          select: { chunks: true },
        },
      },
    });

    return brain;
  }

  async findAll() {
    return this.prisma.industryBrain.findMany({
      include: {
        industry: true,
        _count: {
          select: { chunks: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Find industry brains accessible to a specific tenant.
   * Returns only the brain for the tenant's industry (if any).
   */
  async findAllForTenant(tenantId?: string) {
    if (!tenantId) {
      return [];
    }

    // Get tenant's industry
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { industryId: true },
    });

    if (!tenant?.industryId) {
      return [];
    }

    // Return only the brain for the tenant's industry
    const brain = await this.prisma.industryBrain.findUnique({
      where: { industryId: tenant.industryId },
      include: {
        industry: true,
        _count: {
          select: { chunks: true },
        },
      },
    });

    return brain ? [brain] : [];
  }

  async update(id: string, dto: UpdateBrainInput) {
    // Verify brain exists
    await this.findById(id);

    const updated = await this.prisma.industryBrain.update({
      where: { id },
      data: {
        ...(dto.name && { name: dto.name }),
        ...(dto.systemPrompt && { systemPrompt: dto.systemPrompt }),
        ...(dto.personality && { personality: dto.personality as object }),
        ...(dto.isActive !== undefined && { isActive: dto.isActive }),
      },
      include: { industry: true },
    });

    this.logger.log(`Updated industry brain ${id}`);
    return updated;
  }

  async delete(id: string) {
    // Verify brain exists
    await this.findById(id);

    // Delete all chunks first
    await this.vectorStore.deleteByIndustryBrain(id);

    await this.prisma.industryBrain.delete({
      where: { id },
    });

    this.logger.log(`Deleted industry brain ${id}`);
  }

  // ============================================================================
  // DOCUMENT MANAGEMENT
  // ============================================================================

  async uploadDocument(
    file: { buffer: Buffer; originalname: string; mimetype: string },
    dto: UploadDocInput,
  ) {
    // Validate file type
    const allowedTypes = ['application/pdf', 'text/plain'];
    if (!allowedTypes.includes(file.mimetype)) {
      throw new BadRequestException(`Unsupported file type: ${file.mimetype}`);
    }

    // Get industry ID from brain if provided
    let industryId: string | undefined;
    if (dto.industryBrainId) {
      const brain = await this.findById(dto.industryBrainId);
      industryId = brain.industryId;
    }

    // Create document record
    const document = await this.prisma.knowledgeDocument.create({
      data: {
        title: dto.title || file.originalname,
        type: dto.type || this.getDocumentType(file.mimetype),
        industryId,
        tenantId: dto.tenantId,
        fileUrl: `pending-upload-${Date.now()}`, // Placeholder, would be S3/MinIO URL
      },
    });

    // Process document asynchronously
    // In production, this would be queued
    this.documentProcessor
      .processDocument(document.id, file.buffer, file.mimetype)
      .catch((err) => this.logger.error(`Failed to process document ${document.id}: ${err}`));

    // Invalidate auto-RAG initial context cache so new content is picked up
    if (this.autoRagInjection && dto.tenantId && dto.industryBrainId) {
      this.autoRagInjection
        .invalidateInitialContext(dto.tenantId, dto.industryBrainId)
        .catch((err) => this.logger.warn(`Failed to invalidate initial context cache: ${err}`));
    }

    this.logger.log(`Document ${document.id} uploaded and queued for processing`);

    return {
      id: document.id,
      title: document.title,
      status: 'processing',
    };
  }

  async listDocuments(industryBrainId: string) {
    const brain = await this.findById(industryBrainId);

    return this.prisma.knowledgeDocument.findMany({
      where: {
        industryId: brain.industryId,
        tenantId: null, // Industry-level documents only
        deletedAt: null,
      },
      orderBy: { uploadedAt: 'desc' },
    });
  }

  async listTenantDocuments(tenantId: string) {
    return this.prisma.knowledgeDocument.findMany({
      where: {
        tenantId,
        deletedAt: null,
      },
      orderBy: { uploadedAt: 'desc' },
    });
  }

  async getDocumentStatus(documentId: string) {
    const document = await this.prisma.knowledgeDocument.findUnique({
      where: { id: documentId },
    });

    if (!document) {
      throw new NotFoundException('Document not found');
    }

    const progress = await this.documentProcessor.getProgress(documentId);
    const chunkCount = await this.vectorStore.getChunkCount(documentId);

    return {
      id: document.id,
      title: document.title,
      status: progress?.status || (document.embeddedAt ? 'completed' : 'pending'),
      progress: progress?.progress || (document.embeddedAt ? 100 : 0),
      chunksTotal: progress?.chunksTotal || chunkCount,
      chunksProcessed: progress?.chunksProcessed || chunkCount,
      error: progress?.error,
      embeddedAt: document.embeddedAt,
    };
  }

  async deleteDocument(documentId: string) {
    const document = await this.prisma.knowledgeDocument.findUnique({
      where: { id: documentId },
    });

    if (!document) {
      throw new NotFoundException('Document not found');
    }

    // Delete chunks
    await this.vectorStore.deleteByDocument(documentId);

    // Soft delete document
    await this.prisma.knowledgeDocument.update({
      where: { id: documentId },
      data: { deletedAt: new Date() },
    });

    // Invalidate auto-RAG initial context cache
    if (this.autoRagInjection && document.tenantId && document.industryId) {
      const brain = await this.prisma.industryBrain.findUnique({
        where: { industryId: document.industryId },
      });
      if (brain) {
        this.autoRagInjection
          .invalidateInitialContext(document.tenantId, brain.id)
          .catch((err) => this.logger.warn(`Failed to invalidate initial context cache: ${err}`));
      }
    }

    this.logger.log(`Deleted document ${documentId}`);
  }

  // ============================================================================
  // RAG CONTEXT
  // ============================================================================

  async getEnhancedContext(
    query: string,
    industryBrainId: string,
    tenantId?: string,
  ): Promise<RagContext & { systemPrompt: string }> {
    const brain = await this.findById(industryBrainId);

    const ragContext = await this.ragService.getRelevantContext(query, industryBrainId, tenantId);

    return {
      ...ragContext,
      systemPrompt: brain.systemPrompt,
    };
  }

  async searchKnowledge(query: string, industryBrainId: string, tenantId?: string, limit?: number) {
    const context = await this.ragService.getRelevantContext(query, industryBrainId, tenantId, {
      maxChunks: limit,
    });

    return {
      query,
      results: context.sources,
      totalResults: context.sources.length,
    };
  }

  // ============================================================================
  // HELPERS
  // ============================================================================

  private getDocumentType(mimetype: string): string {
    switch (mimetype) {
      case 'application/pdf':
        return 'pdf';
      case 'text/plain':
        return 'txt';
      case 'application/vnd.openxmlformats-officedocument.wordprocessingml.document':
        return 'docx';
      default:
        return 'unknown';
    }
  }

  /**
   * Get all tenants in an industry with their documents
   */
  async getTenantsWithDocuments(industryBrainId: string, includeEmpty = false) {
    // Get the brain to find industryId
    const brain = await this.findById(industryBrainId);

    // Get all tenants in this industry
    const tenants = await this.prisma.tenant.findMany({
      where: {
        industryId: brain.industryId,
      },
      select: {
        id: true,
        name: true,
        subdomain: true,
        active: true,
      },
      orderBy: { name: 'asc' },
    });

    const tenantIds = tenants.map((t) => t.id);

    // Get all tenant-specific documents for these tenants
    const documents = await this.prisma.knowledgeDocument.findMany({
      where: {
        tenantId: { in: tenantIds },
        deletedAt: null,
      },
      include: {
        _count: {
          select: { chunks: true },
        },
      },
      orderBy: { uploadedAt: 'desc' },
    });

    // Group documents by tenant
    const documentsByTenant = new Map<string, typeof documents>();
    for (const doc of documents) {
      if (doc.tenantId) {
        const existing = documentsByTenant.get(doc.tenantId) || [];
        existing.push(doc);
        documentsByTenant.set(doc.tenantId, existing);
      }
    }

    // Build tenant results
    const tenantResults = tenants
      .map((tenant) => {
        const tenantDocs = documentsByTenant.get(tenant.id) || [];
        const totalChunks = tenantDocs.reduce((sum, d) => sum + (d._count?.chunks || 0), 0);

        return {
          tenant: {
            id: tenant.id,
            name: tenant.name,
            subdomain: tenant.subdomain,
            active: tenant.active,
          },
          documents: tenantDocs.map((doc) => ({
            id: doc.id,
            title: doc.title,
            type: doc.type,
            status: doc.embeddedAt ? 'completed' : doc.active ? 'processing' : 'pending',
            chunkCount: doc._count?.chunks || 0,
            uploadedAt: doc.uploadedAt.toISOString(),
          })),
          totalChunks,
        };
      })
      .filter((t) => includeEmpty || t.documents.length > 0);

    const tenantsWithDocs = tenantResults.filter((t) => t.documents.length > 0).length;

    return {
      industryBrainId,
      industryId: brain.industryId,
      totalTenants: tenants.length,
      tenantsWithDocuments: tenantsWithDocs,
      tenants: tenantResults,
    };
  }

  /**
   * Upload a document for a specific tenant from admin panel
   */
  async uploadDocumentForTenant(
    industryBrainId: string,
    tenantId: string,
    file: { buffer: Buffer; originalname: string; mimetype: string },
  ) {
    // Verify brain exists and get industryId
    const brain = await this.findById(industryBrainId);

    // Verify tenant exists and belongs to this industry
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
    });

    if (!tenant) {
      throw new NotFoundException('Tenant not found');
    }

    if (tenant.industryId !== brain.industryId) {
      throw new BadRequestException('Tenant does not belong to this industry');
    }

    // Use existing uploadDocument with tenantId
    return this.uploadDocument(file, {
      industryBrainId,
      tenantId,
      title: file.originalname,
    });
  }

  /**
   * Get industry brain for a tenant (via industry relation)
   */
  async getIndustryBrainForTenant(tenantId: string) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      include: {
        industry: {
          include: {
            brain: true,
          },
        },
      },
    });

    if (!tenant?.industry?.brain) {
      return null;
    }

    return tenant.industry.brain;
  }
}
