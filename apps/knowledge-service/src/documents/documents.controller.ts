import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  UploadedFile,
  UseInterceptors,
  ParseUUIDPipe,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { DocumentsService } from './documents.service.js';
import { CreateDocumentDto, CreateFaqDto, UpdateDocumentDto, UpdateFaqDto } from './dto/index.js';

@Controller('documents')
export class DocumentsController {
  constructor(private readonly documentsService: DocumentsService) {}

  // ==================== DOCUMENT ENDPOINTS ====================

  @Post()
  async createDocument(@Body() dto: CreateDocumentDto) {
    return this.documentsService.createDocument(dto);
  }

  @Post('upload/:tenantId')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
      fileFilter: (_req, file, cb) => {
        if (file.mimetype === 'application/pdf') {
          cb(null, true);
        } else {
          cb(new Error('Only PDF files are allowed'), false);
        }
      },
    }),
  )
  async uploadPdf(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    return this.documentsService.uploadPdf(tenantId, file);
  }

  @Get('tenant/:tenantId')
  async findAllByTenant(@Param('tenantId', ParseUUIDPipe) tenantId: string) {
    return this.documentsService.findAllByTenant(tenantId);
  }

  @Get(':id/tenant/:tenantId')
  async findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
  ) {
    return this.documentsService.findOne(id, tenantId);
  }

  @Put(':id/tenant/:tenantId')
  async updateDocument(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Body() dto: UpdateDocumentDto,
  ) {
    return this.documentsService.updateDocument(id, tenantId, dto);
  }

  @Delete(':id/tenant/:tenantId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteDocument(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
  ) {
    await this.documentsService.deleteDocument(id, tenantId);
  }

  @Get(':id/tenant/:tenantId/download')
  async getDownloadUrl(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
  ) {
    const url = await this.documentsService.getDocumentDownloadUrl(id, tenantId);
    return { url };
  }

  // ==================== FAQ ENDPOINTS ====================

  @Post('faqs')
  async createFaq(@Body() dto: CreateFaqDto) {
    return this.documentsService.createFaq(dto);
  }

  @Get('faqs/tenant/:tenantId')
  async findAllFaqs(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Query('category') category?: string,
  ) {
    return this.documentsService.findAllFaqsByTenant(tenantId, category);
  }

  @Put('faqs/:id/tenant/:tenantId')
  async updateFaq(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Body() dto: UpdateFaqDto,
  ) {
    return this.documentsService.updateFaq(id, tenantId, dto);
  }

  // ==================== SEARCH & CONTEXT ====================

  @Get('search/:tenantId')
  async searchDocuments(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Query('q') query: string,
    @Query('limit') limit?: string,
  ) {
    return this.documentsService.searchDocuments(tenantId, query, limit ? parseInt(limit, 10) : 10);
  }

  @Get('context/:tenantId')
  async getKnowledgeContext(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Query('q') query: string,
  ) {
    return this.documentsService.getKnowledgeContext(tenantId, query);
  }
}
