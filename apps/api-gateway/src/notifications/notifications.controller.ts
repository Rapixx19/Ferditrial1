import {
  Controller,
  Get,
  Post,
  Body,
  UseGuards,
  HttpCode,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { EmailService } from './email.service.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { Roles, UserRoles } from '../common/decorators/roles.decorator.js';
import { SendEmailDto, EmailSendResult } from './dto/email.dto.js';

interface ProviderTestResult {
  provider: string;
  success: boolean;
  message: string;
}

@ApiTags('Notifications')
@Controller('notifications')
export class NotificationsController {
  private readonly logger = new Logger(NotificationsController.name);

  constructor(private readonly emailService: EmailService) {}

  /**
   * Test all configured email providers.
   * Used during pre-launch verification to confirm email providers are properly configured.
   * Only accessible to platform admins.
   *
   * GET /notifications/email/test-providers
   */
  @Get('email/test-providers')
  @UseGuards(JwtAuthGuard)
  @Roles(UserRoles.PLATFORM_ADMIN, UserRoles.BUSINESS_OWNER)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Test email provider connections',
    description: 'Tests all configured email providers and returns their status.',
  })
  @ApiResponse({
    status: 200,
    description: 'Provider test results',
    schema: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          provider: { type: 'string', example: 'resend' },
          success: { type: 'boolean', example: true },
          message: { type: 'string', example: 'Connected' },
        },
      },
    },
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async testEmailProviders(): Promise<ProviderTestResult[]> {
    this.logger.log('Testing email providers...');
    const results = await this.emailService.testProviders();

    // Log results
    for (const result of results) {
      if (result.success) {
        this.logger.log(`Email provider ${result.provider}: OK`);
      } else {
        this.logger.warn(`Email provider ${result.provider}: ${result.message}`);
      }
    }

    return results;
  }

  /**
   * Get email service configuration status.
   * Returns information about configured providers without exposing sensitive details.
   *
   * GET /notifications/email/status
   */
  @Get('email/status')
  @UseGuards(JwtAuthGuard)
  @Roles(UserRoles.PLATFORM_ADMIN, UserRoles.BUSINESS_OWNER)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Get email service status',
    description: 'Returns email service configuration status.',
  })
  @ApiResponse({
    status: 200,
    description: 'Email service status',
    schema: {
      type: 'object',
      properties: {
        configured: { type: 'boolean', example: true },
        providers: { type: 'array', items: { type: 'string' }, example: ['resend', 'sendgrid'] },
      },
    },
  })
  getEmailStatus(): { configured: boolean; providers: string[] } {
    return {
      configured: this.emailService.isConfigured(),
      providers: this.emailService.getAvailableProviders(),
    };
  }

  /**
   * Send a test email.
   * Used during pre-launch verification to confirm email sending works end-to-end.
   * Only accessible to platform admins.
   *
   * POST /notifications/email/send
   */
  @Post('email/send')
  @UseGuards(JwtAuthGuard)
  @Roles(UserRoles.PLATFORM_ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Send an email',
    description: 'Sends an email using the configured providers. Admin only.',
  })
  @ApiResponse({
    status: 200,
    description: 'Email send result',
    schema: {
      type: 'object',
      properties: {
        success: { type: 'boolean', example: true },
        messageId: { type: 'string', example: 'msg_123' },
        provider: { type: 'string', example: 'resend' },
      },
    },
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - admin only' })
  async sendEmail(@Body() dto: SendEmailDto): Promise<EmailSendResult> {
    this.logger.log(`Sending email to ${dto.to.join(', ')}`);
    return this.emailService.sendEmail(dto);
  }

  /**
   * Get recent email logs.
   * Used for debugging and monitoring email delivery.
   * Only accessible to platform admins.
   *
   * GET /notifications/email/logs
   */
  @Get('email/logs')
  @UseGuards(JwtAuthGuard)
  @Roles(UserRoles.PLATFORM_ADMIN)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Get recent email logs',
    description: 'Returns recent email send logs for debugging. Admin only.',
  })
  @ApiResponse({
    status: 200,
    description: 'Recent email logs',
    schema: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          to: { type: 'array', items: { type: 'string' } },
          subject: { type: 'string' },
          status: { type: 'string', enum: ['pending', 'sent', 'failed'] },
          provider: { type: 'string' },
          createdAt: { type: 'string', format: 'date-time' },
        },
      },
    },
  })
  getEmailLogs() {
    return this.emailService.getRecentLogs(50);
  }
}
