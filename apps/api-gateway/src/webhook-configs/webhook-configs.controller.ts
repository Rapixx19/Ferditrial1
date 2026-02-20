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
import { WebhookConfigsService } from './webhook-configs.service.js';
import {
  CreateWebhookConfigDto,
  UpdateWebhookConfigDto,
  WebhookConfigResponse,
  WebhookConfigListResponse,
} from './dto/webhook-config.dto.js';

@ApiTags('Webhook Configs')
@Controller('tenants/:tenantId/webhooks')
@UseGuards(JwtAuthGuard)
export class WebhookConfigsController {
  constructor(private readonly webhookConfigsService: WebhookConfigsService) {}

  @Post()
  @Roles(UserRoles.BUSINESS_OWNER)
  async create(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Body() dto: CreateWebhookConfigDto,
  ): Promise<WebhookConfigResponse> {
    return this.webhookConfigsService.create(tenantId, dto);
  }

  @Get()
  @Roles(UserRoles.BUSINESS_OWNER)
  async findAll(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('activeOnly') activeOnly?: string,
  ): Promise<WebhookConfigListResponse> {
    return this.webhookConfigsService.findAll(
      tenantId,
      page ? parseInt(page, 10) : 1,
      limit ? parseInt(limit, 10) : 20,
      activeOnly === 'true',
    );
  }

  @Get('events')
  @Roles(UserRoles.BUSINESS_OWNER)
  async getAvailableEvents(): Promise<string[]> {
    return this.webhookConfigsService.getAvailableEvents();
  }

  @Get(':id')
  @Roles(UserRoles.BUSINESS_OWNER)
  async findOne(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<WebhookConfigResponse> {
    return this.webhookConfigsService.findOne(id, tenantId);
  }

  @Put(':id')
  @Roles(UserRoles.BUSINESS_OWNER)
  async update(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateWebhookConfigDto,
  ): Promise<WebhookConfigResponse> {
    return this.webhookConfigsService.update(id, tenantId, dto);
  }

  @Post(':id/regenerate-secret')
  @Roles(UserRoles.BUSINESS_OWNER)
  async regenerateSecret(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<{ secret: string }> {
    return this.webhookConfigsService.regenerateSecret(id, tenantId);
  }

  @Post(':id/test')
  @Roles(UserRoles.BUSINESS_OWNER)
  async testWebhook(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<{ success: boolean; statusCode?: number; error?: string }> {
    return this.webhookConfigsService.testWebhook(id, tenantId);
  }

  @Delete(':id')
  @Roles(UserRoles.BUSINESS_OWNER)
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.webhookConfigsService.remove(id, tenantId);
  }
}
