import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseInterceptors,
  UploadedFile,
  ParseUUIDPipe,
  HttpCode,
  HttpStatus,
  UseGuards,
  SetMetadata,
} from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { Roles, UserRoles } from '../common/decorators/roles.decorator.js';
import { SKIP_TENANT_CHECK_KEY } from '../common/guards/tenant.guard.js';
import { IndustryBrainService } from '../industry-brain/industry-brain.service.js';

// Decorator to skip tenant check for admin endpoints
const SkipTenantCheck = () => SetMetadata(SKIP_TENANT_CHECK_KEY, true);

interface IndustryBrainListItem {
  id: string;
  industryId: string;
  industryName: string;
  systemPrompt: string;
  personality: Record<string, unknown>;
  documentCount: number;
  chunkCount: number;
  status: 'active' | 'inactive';
  lastUpdated: string;
  createdAt: string;
}

interface BrainDocument {
  id: string;
  brainId: string;
  filename: string;
  fileType: string;
  fileSize: number;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  chunkCount: number;
  error?: string;
  uploadedAt: string;
  processedAt?: string;
}

interface KnowledgeEntry {
  id: string;
  brainId: string;
  type: 'faq' | 'terminology' | 'procedure' | 'general';
  question?: string;
  answer?: string;
  term?: string;
  definition?: string;
  content?: string;
  createdAt: string;
  updatedAt: string;
}

interface IndustryBrainDetail extends IndustryBrainListItem {
  documents: BrainDocument[];
  knowledgeEntries: KnowledgeEntry[];
}

interface UpdateBrainDto {
  systemPrompt?: string;
  personality?: Record<string, unknown>;
}

interface AddKnowledgeDto {
  type: 'faq' | 'terminology' | 'procedure' | 'general';
  question?: string;
  answer?: string;
  term?: string;
  definition?: string;
  content?: string;
}

interface TestQueryDto {
  query: string;
}

interface TestQueryResponse {
  answer: string;
  sources: string[];
}

interface TenantInfo {
  id: string;
  name: string;
  subdomain: string | null;
  active: boolean;
}

interface TenantDocument {
  id: string;
  title: string;
  type: string | null;
  status: string;
  chunkCount: number;
  uploadedAt: string;
}

interface TenantWithDocuments {
  tenant: TenantInfo;
  documents: TenantDocument[];
  totalChunks: number;
}

interface TenantDocumentsResponse {
  industryBrainId: string;
  industryId: string;
  totalTenants: number;
  tenantsWithDocuments: number;
  tenants: TenantWithDocuments[];
}

/**
 * Admin Industry Brains Controller
 * Provides admin-specific endpoints for managing industry brains
 */
@ApiTags('Admin - Industry Brains')
@Controller('admin/industry-brains')
@UseGuards(JwtAuthGuard)
@SkipTenantCheck()
export class AdminIndustryBrainsController {
  constructor(private readonly industryBrainService: IndustryBrainService) {}

  /**
   * List all industry brains
   */
  @Get()
  @Roles(UserRoles.PLATFORM_OWNER, UserRoles.PLATFORM_ADMIN, UserRoles.ADMIN_OPERATIONS)
  @ApiOperation({ summary: 'List all industry brains' })
  async findAll(): Promise<IndustryBrainListItem[]> {
    const brains = await this.industryBrainService.findAll();

    return brains.map((brain) => ({
      id: brain.id,
      industryId: brain.industryId,
      industryName: brain.industry?.name || 'Unknown',
      systemPrompt: brain.systemPrompt || '',
      personality: (brain.personality as Record<string, unknown>) || {},
      documentCount: brain._count?.chunks || 0,
      chunkCount: brain._count?.chunks || 0,
      status: brain.isActive ? 'active' : 'inactive',
      lastUpdated: brain.updatedAt.toISOString(),
      createdAt: brain.createdAt.toISOString(),
    }));
  }

  /**
   * Get industry brain detail
   */
  @Get(':id')
  @Roles(UserRoles.PLATFORM_OWNER, UserRoles.PLATFORM_ADMIN, UserRoles.ADMIN_OPERATIONS)
  @ApiOperation({ summary: 'Get industry brain detail' })
  async findOne(@Param('id', ParseUUIDPipe) id: string): Promise<IndustryBrainDetail> {
    const brain = await this.industryBrainService.findById(id);
    const documents = await this.industryBrainService.listDocuments(id);

    return {
      id: brain.id,
      industryId: brain.industryId,
      industryName: brain.industry?.name || 'Unknown',
      systemPrompt: brain.systemPrompt || '',
      personality: (brain.personality as Record<string, unknown>) || {},
      documentCount: documents.length,
      chunkCount: brain._count?.chunks || 0,
      status: brain.isActive ? 'active' : 'inactive',
      lastUpdated: brain.updatedAt.toISOString(),
      createdAt: brain.createdAt.toISOString(),
      documents: documents.map((doc) => ({
        id: doc.id,
        brainId: id,
        filename: doc.title || 'Unknown',
        fileType: doc.type || 'application/octet-stream',
        fileSize: 0, // Not stored in schema
        status: doc.active
          ? 'completed'
          : ('pending' as 'pending' | 'processing' | 'completed' | 'failed'),
        chunkCount: 0, // Would need to query chunks separately
        error: undefined,
        uploadedAt: doc.uploadedAt.toISOString(),
        processedAt: doc.embeddedAt?.toISOString(),
      })),
      knowledgeEntries: [], // Would load from knowledge entries table
    };
  }

  /**
   * Update industry brain
   */
  @Patch(':id')
  @Roles(UserRoles.PLATFORM_OWNER, UserRoles.PLATFORM_ADMIN, UserRoles.ADMIN_OPERATIONS)
  @ApiOperation({ summary: 'Update industry brain' })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateBrainDto,
  ): Promise<{ success: boolean }> {
    await this.industryBrainService.update(id, {
      systemPrompt: dto.systemPrompt,
      personality: dto.personality,
    });
    return { success: true };
  }

  /**
   * Upload document to industry brain
   */
  @Post(':id/documents')
  @Roles(UserRoles.PLATFORM_OWNER, UserRoles.PLATFORM_ADMIN, UserRoles.ADMIN_OPERATIONS)
  @UseInterceptors(FileInterceptor('file'))
  @ApiOperation({ summary: 'Upload document to industry brain' })
  async uploadDocument(
    @Param('id', ParseUUIDPipe) id: string,
    @UploadedFile() file: Express.Multer.File,
  ): Promise<BrainDocument> {
    const doc = await this.industryBrainService.uploadDocument(file, {
      industryBrainId: id,
      title: file.originalname,
    });

    return {
      id: doc.id,
      brainId: id,
      filename: doc.title || file.originalname,
      fileType: file.mimetype,
      fileSize: file.size,
      status: 'processing', // Just uploaded, processing
      chunkCount: 0,
      error: undefined,
      uploadedAt: new Date().toISOString(),
      processedAt: undefined,
    };
  }

  /**
   * Delete document from industry brain
   */
  @Delete(':id/documents/:documentId')
  @Roles(UserRoles.PLATFORM_OWNER, UserRoles.PLATFORM_ADMIN, UserRoles.ADMIN_OPERATIONS)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete document from industry brain' })
  async deleteDocument(
    @Param('id', ParseUUIDPipe) _id: string,
    @Param('documentId', ParseUUIDPipe) documentId: string,
  ): Promise<void> {
    await this.industryBrainService.deleteDocument(documentId);
  }

  /**
   * Add knowledge entry to industry brain
   */
  @Post(':id/knowledge')
  @Roles(UserRoles.PLATFORM_OWNER, UserRoles.PLATFORM_ADMIN, UserRoles.ADMIN_OPERATIONS)
  @ApiOperation({ summary: 'Add knowledge entry to industry brain' })
  async addKnowledgeEntry(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AddKnowledgeDto,
  ): Promise<KnowledgeEntry> {
    // For now, return a mock response - would integrate with knowledge entry service
    const now = new Date().toISOString();
    return {
      id: `ke-${Date.now()}`,
      brainId: id,
      type: dto.type,
      question: dto.question,
      answer: dto.answer,
      term: dto.term,
      definition: dto.definition,
      content: dto.content,
      createdAt: now,
      updatedAt: now,
    };
  }

  /**
   * Test query against industry brain
   */
  @Post(':id/test-query')
  @Roles(UserRoles.PLATFORM_OWNER, UserRoles.PLATFORM_ADMIN, UserRoles.ADMIN_OPERATIONS)
  @ApiOperation({ summary: 'Test query against industry brain' })
  async testQuery(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: TestQueryDto,
  ): Promise<TestQueryResponse> {
    const result = await this.industryBrainService.searchKnowledge(dto.query, id);

    return {
      answer:
        result.results.length > 0
          ? result.results.map((r) => r.preview).join('\n\n')
          : 'No relevant information found.',
      sources: result.results.map((r) => r.documentId || 'Unknown'),
    };
  }

  /**
   * Sync industry brain to all tenants in industry
   */
  @Post(':id/sync')
  @Roles(UserRoles.PLATFORM_OWNER, UserRoles.PLATFORM_ADMIN, UserRoles.ADMIN_OPERATIONS)
  @ApiOperation({ summary: 'Sync industry brain to all tenants' })
  async syncToTenants(
    @Param('id', ParseUUIDPipe) _id: string,
  ): Promise<{ success: boolean; tenantsUpdated: number }> {
    // Would implement actual sync logic
    return { success: true, tenantsUpdated: 0 };
  }

  /**
   * Get all tenants in industry with their documents
   */
  @Get(':id/tenant-documents')
  @Roles(UserRoles.PLATFORM_OWNER, UserRoles.PLATFORM_ADMIN, UserRoles.ADMIN_OPERATIONS)
  @ApiOperation({ summary: 'Get all tenants with their documents' })
  async getTenantDocuments(
    @Param('id', ParseUUIDPipe) id: string,
    @Query('includeEmpty') includeEmpty?: string,
  ): Promise<TenantDocumentsResponse> {
    const includeEmptyBool = includeEmpty === 'true';
    return this.industryBrainService.getTenantsWithDocuments(id, includeEmptyBool);
  }

  /**
   * Upload document for a specific tenant
   */
  @Post(':id/tenant/:tenantId/documents')
  @Roles(UserRoles.PLATFORM_OWNER, UserRoles.PLATFORM_ADMIN, UserRoles.ADMIN_OPERATIONS)
  @UseInterceptors(FileInterceptor('file'))
  @ApiOperation({ summary: 'Upload document for a specific tenant' })
  async uploadDocumentForTenant(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @UploadedFile() file: Express.Multer.File,
  ): Promise<BrainDocument> {
    const doc = await this.industryBrainService.uploadDocumentForTenant(id, tenantId, file);

    return {
      id: doc.id,
      brainId: id,
      filename: doc.title || file.originalname,
      fileType: file.mimetype,
      fileSize: file.size,
      status: 'processing',
      chunkCount: 0,
      error: undefined,
      uploadedAt: new Date().toISOString(),
      processedAt: undefined,
    };
  }
}
