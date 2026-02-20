import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  ParseUUIDPipe,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { Roles, UserRoles } from '../common/decorators/roles.decorator.js';
import { MessageTemplatesService } from './message-templates.service.js';
import { MessagingService } from './messaging.service.js';
import {
  CreateMessageTemplateDto,
  UpdateMessageTemplateDto,
  SendWhatsAppTemplateDto,
  PreviewTemplateDto,
  TemplateCategory,
  MessageTemplateResponse,
  MessageTemplateListResponse,
  TemplatePreviewResponse,
  SendTemplateResult,
} from './dto/message-template.dto.js';

@ApiTags('Message Templates')
@Controller('tenants/:tenantId/messaging/templates')
@UseGuards(JwtAuthGuard)
export class MessageTemplatesController {
  constructor(
    private readonly templatesService: MessageTemplatesService,
    private readonly messagingService: MessagingService,
  ) {}

  // ============================================================================
  // TEMPLATE CRUD OPERATIONS
  // ============================================================================

  /**
   * Create a new message template
   * POST /api/tenants/:tenantId/messaging/templates
   */
  @Post()
  @Roles(UserRoles.BUSINESS_OWNER)
  @HttpCode(HttpStatus.CREATED)
  async create(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Body() dto: CreateMessageTemplateDto,
  ): Promise<MessageTemplateResponse> {
    return this.templatesService.create(tenantId, dto);
  }

  /**
   * Get all templates for a tenant
   * GET /api/tenants/:tenantId/messaging/templates
   */
  @Get()
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async findAll(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Query('category') category?: TemplateCategory,
    @Query('active') active?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ): Promise<MessageTemplateListResponse> {
    return this.templatesService.findAll(tenantId, {
      category,
      active: active !== undefined ? active === 'true' : undefined,
      page: page ? parseInt(page, 10) : undefined,
      limit: limit ? parseInt(limit, 10) : undefined,
    });
  }

  /**
   * Get pre-built template definitions (without creating them)
   * GET /api/tenants/:tenantId/messaging/templates/prebuilt
   */
  @Get('prebuilt')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  getPrebuiltTemplates(): {
    name: string;
    description: string;
    category: TemplateCategory;
    content: string;
  }[] {
    return this.templatesService.getPreBuiltTemplateDefinitions();
  }

  /**
   * Seed pre-built templates for a tenant
   * POST /api/tenants/:tenantId/messaging/templates/seed
   */
  @Post('seed')
  @Roles(UserRoles.BUSINESS_OWNER)
  @HttpCode(HttpStatus.CREATED)
  async seedPrebuiltTemplates(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
  ): Promise<{ seeded: number; templates: MessageTemplateResponse[] }> {
    const templates = await this.templatesService.seedPreBuiltTemplates(tenantId);
    return {
      seeded: templates.length,
      templates,
    };
  }

  /**
   * Get a single template by ID
   * GET /api/tenants/:tenantId/messaging/templates/:templateId
   */
  @Get(':templateId')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async findOne(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('templateId', ParseUUIDPipe) templateId: string,
  ): Promise<MessageTemplateResponse> {
    return this.templatesService.findOne(tenantId, templateId);
  }

  /**
   * Update a template
   * PUT /api/tenants/:tenantId/messaging/templates/:templateId
   */
  @Put(':templateId')
  @Roles(UserRoles.BUSINESS_OWNER)
  async update(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('templateId', ParseUUIDPipe) templateId: string,
    @Body() dto: UpdateMessageTemplateDto,
  ): Promise<MessageTemplateResponse> {
    return this.templatesService.update(tenantId, templateId, dto);
  }

  /**
   * Delete a template
   * DELETE /api/tenants/:tenantId/messaging/templates/:templateId
   */
  @Delete(':templateId')
  @Roles(UserRoles.BUSINESS_OWNER)
  @HttpCode(HttpStatus.NO_CONTENT)
  async delete(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('templateId', ParseUUIDPipe) templateId: string,
  ): Promise<void> {
    return this.templatesService.delete(tenantId, templateId);
  }

  // ============================================================================
  // TEMPLATE PREVIEW AND SEND
  // ============================================================================

  /**
   * Preview a template with variable substitution
   * POST /api/tenants/:tenantId/messaging/templates/:templateId/preview
   */
  @Post(':templateId/preview')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  @HttpCode(HttpStatus.OK)
  async preview(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('templateId', ParseUUIDPipe) templateId: string,
    @Body() dto: PreviewTemplateDto,
  ): Promise<TemplatePreviewResponse> {
    return this.templatesService.preview(tenantId, templateId, dto.variables);
  }

  /**
   * Send a WhatsApp message using a template
   * POST /api/tenants/:tenantId/messaging/templates/:templateId/send
   */
  @Post(':templateId/send')
  @Roles(UserRoles.BUSINESS_OWNER)
  @HttpCode(HttpStatus.OK)
  async sendWithTemplate(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('templateId', ParseUUIDPipe) templateId: string,
    @Body() dto: Omit<SendWhatsAppTemplateDto, 'templateId'>,
  ): Promise<SendTemplateResult> {
    return this.messagingService.sendWhatsAppWithTemplate(tenantId, {
      ...dto,
      templateId,
    });
  }
}
