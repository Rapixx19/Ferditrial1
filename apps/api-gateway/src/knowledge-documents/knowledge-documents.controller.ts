import {
  Controller,
  Get,
  Post,
  Put,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  ParseUUIDPipe,
  HttpCode,
  HttpStatus,
  UseInterceptors,
  UploadedFile,
  Res,
  BadRequestException,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { Roles, UserRoles } from '../common/decorators/roles.decorator.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { KnowledgeDocumentsService } from './knowledge-documents.service.js';
import {
  CreateKnowledgeDocumentDto,
  UpdateKnowledgeDocumentDto,
  UpdateDocumentSummaryDto,
  KnowledgeDocumentResponse,
  KnowledgeDocumentListResponse,
  SemanticSearchResponse,
  EmbeddingBackfillResponse,
  EmbeddingStatsResponse,
  MAX_FILE_SIZE,
  MAX_FILE_SIZE_MB,
} from './dto/knowledge-document.dto.js';

interface UploadedFileDto {
  buffer: Buffer;
  originalname: string;
  mimetype: string;
  size: number;
}

@ApiTags('Knowledge Documents')
@Controller('tenants/:tenantId/knowledge')
@UseGuards(JwtAuthGuard)
export class KnowledgeDocumentsController {
  constructor(private readonly knowledgeDocumentsService: KnowledgeDocumentsService) {}

  @Post()
  @Roles(UserRoles.BUSINESS_OWNER)
  async create(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Body() dto: CreateKnowledgeDocumentDto,
  ): Promise<KnowledgeDocumentResponse> {
    return this.knowledgeDocumentsService.create(tenantId, dto);
  }

  @Post('upload')
  @Roles(UserRoles.BUSINESS_OWNER)
  @UseInterceptors(FileInterceptor('file'))
  async uploadDocument(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @UploadedFile() file: UploadedFileDto,
    @Body('title') title: string,
    @Body('type') type?: string,
  ): Promise<KnowledgeDocumentResponse> {
    // Validate file exists
    if (!file) {
      throw new BadRequestException('No file provided');
    }

    // Validate file size before processing
    if (file.size > MAX_FILE_SIZE) {
      throw new BadRequestException(
        `File size (${(file.size / (1024 * 1024)).toFixed(2)}MB) exceeds maximum limit of ${MAX_FILE_SIZE_MB}MB`
      );
    }

    return this.knowledgeDocumentsService.uploadDocument(tenantId, file, title, type);
  }

  @Get()
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async findAll(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('type') type?: string,
    @Query('activeOnly') activeOnly?: string,
    @Query('includeDeleted') includeDeleted?: string,
  ): Promise<KnowledgeDocumentListResponse> {
    return this.knowledgeDocumentsService.findAll(
      tenantId,
      page ? parseInt(page, 10) : 1,
      limit ? parseInt(limit, 10) : 20,
      type,
      activeOnly !== 'false',
      includeDeleted === 'true',
    );
  }

  @Get('search')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async search(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Query('q') query: string,
  ): Promise<KnowledgeDocumentResponse[]> {
    return this.knowledgeDocumentsService.search(tenantId, query);
  }

  /**
   * Semantic search using vector embeddings
   * Falls back to keyword search if embeddings are not available
   */
  @Get('semantic-search')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async semanticSearch(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Query('q') query: string,
    @Query('limit') limit?: string,
    @Query('minScore') minScore?: string,
    @Query('type') type?: string,
    @Query('includeKeywordFallback') includeKeywordFallback?: string,
  ): Promise<SemanticSearchResponse> {
    return this.knowledgeDocumentsService.semanticSearch(tenantId, query, {
      limit: limit ? parseInt(limit, 10) : undefined,
      minScore: minScore ? parseFloat(minScore) : undefined,
      type,
      includeKeywordFallback: includeKeywordFallback !== 'false',
    });
  }

  /**
   * Get embedding statistics for the tenant
   */
  @Get('embeddings/stats')
  @Roles(UserRoles.BUSINESS_OWNER)
  async getEmbeddingStats(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
  ): Promise<EmbeddingStatsResponse> {
    return this.knowledgeDocumentsService.getEmbeddingStats(tenantId);
  }

  /**
   * Generate embeddings for all documents that don't have them yet
   * Useful for backfilling existing documents
   */
  @Post('embeddings/generate')
  @Roles(UserRoles.BUSINESS_OWNER)
  async generateMissingEmbeddings(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
  ): Promise<EmbeddingBackfillResponse> {
    return this.knowledgeDocumentsService.generateMissingEmbeddings(tenantId);
  }

  @Get('type/:type')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async findByType(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('type') type: string,
  ): Promise<KnowledgeDocumentResponse[]> {
    return this.knowledgeDocumentsService.findByType(tenantId, type);
  }

  @Get(':id')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async findOne(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<KnowledgeDocumentResponse> {
    return this.knowledgeDocumentsService.findOne(id, tenantId);
  }

  @Get(':id/download')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async downloadDocument(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Res() res: Response,
  ): Promise<void> {
    const file = await this.knowledgeDocumentsService.getDocumentFile(id, tenantId);
    res.setHeader('Content-Type', file.mimeType);
    res.setHeader('Content-Disposition', `attachment; filename="${file.originalName}"`);
    res.send(file.buffer);
  }

  @Put(':id')
  @Roles(UserRoles.BUSINESS_OWNER)
  async update(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateKnowledgeDocumentDto,
  ): Promise<KnowledgeDocumentResponse> {
    return this.knowledgeDocumentsService.update(id, tenantId, dto);
  }

  @Patch(':id/summary')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async updateSummary(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateDocumentSummaryDto,
    @CurrentUser() user: { id: string },
  ): Promise<KnowledgeDocumentResponse> {
    return this.knowledgeDocumentsService.updateSummary(id, tenantId, dto.clientEditedSummary, user.id);
  }

  @Delete(':id')
  @Roles(UserRoles.BUSINESS_OWNER)
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.knowledgeDocumentsService.remove(id, tenantId);
  }

  @Post(':id/restore')
  @Roles(UserRoles.BUSINESS_OWNER)
  async restore(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<KnowledgeDocumentResponse> {
    return this.knowledgeDocumentsService.restore(id, tenantId);
  }
}
