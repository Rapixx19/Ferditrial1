import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  UseInterceptors,
  UploadedFile,
  ParseUUIDPipe,
  HttpCode,
  HttpStatus,
  UseGuards,
  Req,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Request } from 'express';
import { IndustryBrainService } from './industry-brain.service.js';
import {
  CreateIndustryBrainDto,
  UpdateIndustryBrainDto,
  UploadDocumentDto,
  SearchKnowledgeDto,
} from './dto/index.js';
import {
  Roles,
  PlatformRoles,
  TenantRoles,
  isPlatformRole,
} from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../common/guards/roles.guard.js';

interface AuthenticatedRequest extends Request {
  user: { id: string; role: string; tenantId?: string };
}

@ApiTags('Industry Brain')
@Controller('industry-brains')
@UseGuards(JwtAuthGuard, RolesGuard)
export class IndustryBrainController {
  constructor(private readonly industryBrainService: IndustryBrainService) {}

  // ============================================================================
  // INDUSTRY BRAIN CRUD
  // ============================================================================

  @Post()
  @Roles(PlatformRoles.PLATFORM_OWNER, PlatformRoles.ADMIN_OPERATIONS)
  async create(@Body() dto: CreateIndustryBrainDto) {
    return this.industryBrainService.create(dto);
  }

  @Get()
  @Roles(
    PlatformRoles.PLATFORM_OWNER,
    PlatformRoles.ADMIN_OPERATIONS,
    TenantRoles.BUSINESS_OWNER,
  )
  async findAll(@Req() req: AuthenticatedRequest) {
    const { role, tenantId } = req.user;
    // Platform admins see all brains; business owners see only their tenant's industry brain
    if (isPlatformRole(role)) {
      return this.industryBrainService.findAll();
    }
    return this.industryBrainService.findAllForTenant(tenantId);
  }

  @Get(':id')
  @Roles(
    PlatformRoles.PLATFORM_OWNER,
    PlatformRoles.ADMIN_OPERATIONS,
    TenantRoles.BUSINESS_OWNER,
  )
  async findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.industryBrainService.findById(id);
  }

  @Get('industry/:industryId')
  @Roles(
    PlatformRoles.PLATFORM_OWNER,
    PlatformRoles.ADMIN_OPERATIONS,
    TenantRoles.BUSINESS_OWNER,
  )
  async findByIndustry(@Param('industryId', ParseUUIDPipe) industryId: string) {
    return this.industryBrainService.findByIndustryId(industryId);
  }

  @Patch(':id')
  @Roles(PlatformRoles.PLATFORM_OWNER, PlatformRoles.ADMIN_OPERATIONS)
  async update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateIndustryBrainDto) {
    return this.industryBrainService.update(id, dto);
  }

  @Delete(':id')
  @Roles(PlatformRoles.PLATFORM_OWNER, PlatformRoles.ADMIN_OPERATIONS)
  @HttpCode(HttpStatus.NO_CONTENT)
  async delete(@Param('id', ParseUUIDPipe) id: string) {
    await this.industryBrainService.delete(id);
  }

  // ============================================================================
  // DOCUMENT MANAGEMENT
  // ============================================================================

  @Post(':id/documents')
  @Roles(PlatformRoles.PLATFORM_OWNER, PlatformRoles.ADMIN_OPERATIONS)
  @UseInterceptors(FileInterceptor('file'))
  async uploadDocument(
    @Param('id', ParseUUIDPipe) id: string,
    @UploadedFile() file: Express.Multer.File,
    @Body() dto: Partial<UploadDocumentDto>,
  ) {
    return this.industryBrainService.uploadDocument(file, {
      industryBrainId: id,
      title: dto.title || file.originalname,
      type: dto.type,
    });
  }

  @Get(':id/documents')
  @Roles(
    PlatformRoles.PLATFORM_OWNER,
    PlatformRoles.ADMIN_OPERATIONS,
    TenantRoles.BUSINESS_OWNER,
  )
  async listDocuments(@Param('id', ParseUUIDPipe) id: string) {
    return this.industryBrainService.listDocuments(id);
  }

  @Get(':id/documents/:docId/status')
  @Roles(
    PlatformRoles.PLATFORM_OWNER,
    PlatformRoles.ADMIN_OPERATIONS,
    TenantRoles.BUSINESS_OWNER,
  )
  async getDocumentStatus(
    @Param('id', ParseUUIDPipe) _id: string,
    @Param('docId', ParseUUIDPipe) docId: string,
  ) {
    return this.industryBrainService.getDocumentStatus(docId);
  }

  @Delete(':id/documents/:docId')
  @Roles(PlatformRoles.PLATFORM_OWNER, PlatformRoles.ADMIN_OPERATIONS)
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteDocument(
    @Param('id', ParseUUIDPipe) _id: string,
    @Param('docId', ParseUUIDPipe) docId: string,
  ) {
    await this.industryBrainService.deleteDocument(docId);
  }

  // ============================================================================
  // KNOWLEDGE SEARCH
  // ============================================================================

  @Post(':id/search')
  @Roles(
    PlatformRoles.PLATFORM_OWNER,
    PlatformRoles.ADMIN_OPERATIONS,
    TenantRoles.BUSINESS_OWNER,
  )
  async searchKnowledge(@Param('id', ParseUUIDPipe) id: string, @Body() dto: SearchKnowledgeDto) {
    return this.industryBrainService.searchKnowledge(dto.query, id, dto.tenantId, dto.limit);
  }

  // ============================================================================
  // TENANT-SPECIFIC DOCUMENTS
  // ============================================================================

  @Post('tenant/:tenantId/documents')
  @Roles(
    PlatformRoles.PLATFORM_OWNER,
    PlatformRoles.ADMIN_OPERATIONS,
    TenantRoles.BUSINESS_OWNER,
  )
  @UseInterceptors(FileInterceptor('file'))
  async uploadTenantDocument(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @UploadedFile() file: Express.Multer.File,
    @Body() dto: Partial<UploadDocumentDto>,
  ) {
    return this.industryBrainService.uploadDocument(file, {
      tenantId,
      title: dto.title || file.originalname,
      type: dto.type,
    });
  }

  @Get('tenant/:tenantId/documents')
  @Roles(
    PlatformRoles.PLATFORM_OWNER,
    PlatformRoles.ADMIN_OPERATIONS,
    TenantRoles.BUSINESS_OWNER,
  )
  async listTenantDocuments(@Param('tenantId', ParseUUIDPipe) tenantId: string) {
    return this.industryBrainService.listTenantDocuments(tenantId);
  }
}
