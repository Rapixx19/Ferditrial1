import {
  Controller,
  Post,
  Get,
  Body,
  Param,
  UseGuards,
  ParseUUIDPipe,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { Roles, UserRoles } from '../common/decorators/roles.decorator.js';
import { MessagingService } from './messaging.service.js';
import { SendSmsDto, BulkSmsDto, SmsResult, BulkSmsResult } from '../integrations/dto/sms.dto.js';
import { SendWhatsAppDto, WhatsAppResult } from '../integrations/dto/whatsapp.dto.js';
import { SendWhatsAppTemplateDto, SendTemplateResult } from './dto/message-template.dto.js';

@ApiTags('Messaging')
@Controller('tenants/:tenantId/messaging')
@UseGuards(JwtAuthGuard)
export class MessagingController {
  constructor(private readonly messagingService: MessagingService) {}

  /**
   * Send a single SMS message
   * POST /api/tenants/:tenantId/messaging/sms
   */
  @Post('sms')
  @Roles(UserRoles.BUSINESS_OWNER)
  @HttpCode(HttpStatus.OK)
  async sendSms(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Body() dto: SendSmsDto,
  ): Promise<SmsResult> {
    return this.messagingService.sendSms(tenantId, dto);
  }

  /**
   * Send a WhatsApp message
   * POST /api/tenants/:tenantId/messaging/whatsapp
   */
  @Post('whatsapp')
  @Roles(UserRoles.BUSINESS_OWNER)
  @HttpCode(HttpStatus.OK)
  async sendWhatsApp(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Body() dto: SendWhatsAppDto,
  ): Promise<WhatsAppResult> {
    return this.messagingService.sendWhatsApp(tenantId, dto);
  }

  /**
   * Send bulk SMS messages
   * POST /api/tenants/:tenantId/messaging/bulk-sms
   */
  @Post('bulk-sms')
  @Roles(UserRoles.BUSINESS_OWNER)
  @HttpCode(HttpStatus.OK)
  async sendBulkSms(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Body() dto: BulkSmsDto,
  ): Promise<BulkSmsResult> {
    return this.messagingService.sendBulkSms(tenantId, dto);
  }

  /**
   * Get message status by message SID
   * GET /api/tenants/:tenantId/messaging/status/:messageSid
   */
  @Get('status/:messageSid')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async getMessageStatus(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('messageSid') messageSid: string,
  ): Promise<{ status: string; errorCode?: number; errorMessage?: string } | null> {
    return this.messagingService.getMessageStatus(tenantId, messageSid);
  }

  /**
   * Send a WhatsApp message using a template
   * POST /api/tenants/:tenantId/messaging/whatsapp-template
   */
  @Post('whatsapp-template')
  @Roles(UserRoles.BUSINESS_OWNER)
  @HttpCode(HttpStatus.OK)
  async sendWhatsAppWithTemplate(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Body() dto: SendWhatsAppTemplateDto,
  ): Promise<SendTemplateResult> {
    return this.messagingService.sendWhatsAppWithTemplate(tenantId, dto);
  }
}
