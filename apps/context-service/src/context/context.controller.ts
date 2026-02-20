import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Headers,
  UseGuards,
  HttpCode,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { ContextService } from './context.service';
import { TenantGuard } from './guards/tenant.guard';
import {
  UpdateConversationStateDto,
  EndConversationDto,
  SetFollowUpDto,
  UpdateReminderPreferencesDto,
} from './dto/context.dto';

/**
 * Context Controller - REST API for customer context management
 *
 * All endpoints require X-Tenant-ID header for multi-tenant isolation
 */
@Controller('context')
@UseGuards(TenantGuard)
export class ContextController {
  private readonly logger = new Logger(ContextController.name);

  constructor(private readonly contextService: ContextService) {}

  /**
   * Get or create customer context
   * GET /api/v1/context/:customerId
   */
  @Get(':customerId')
  async getContext(
    @Param('customerId') customerId: string,
    @Headers('x-tenant-id') tenantId: string,
  ) {
    this.logger.log(`GET context for customer ${customerId}`);
    return this.contextService.getOrCreateContext(tenantId, customerId);
  }

  /**
   * Create new customer context
   * POST /api/v1/context/:customerId
   */
  @Post(':customerId')
  @HttpCode(HttpStatus.CREATED)
  async createContext(
    @Param('customerId') customerId: string,
    @Headers('x-tenant-id') tenantId: string,
  ) {
    this.logger.log(`POST create context for customer ${customerId}`);
    return this.contextService.createContext(tenantId, customerId);
  }

  /**
   * Update conversation state
   * PUT /api/v1/context/:customerId/state
   */
  @Put(':customerId/state')
  async updateConversationState(
    @Param('customerId') customerId: string,
    @Headers('x-tenant-id') tenantId: string,
    @Body() dto: UpdateConversationStateDto,
  ) {
    this.logger.log(`PUT update state for customer ${customerId}`);
    return this.contextService.updateConversationState(tenantId, customerId, dto);
  }

  /**
   * Start a new conversation
   * POST /api/v1/context/:customerId/conversation/start
   */
  @Post(':customerId/conversation/start')
  async startConversation(
    @Param('customerId') customerId: string,
    @Headers('x-tenant-id') tenantId: string,
    @Body() dto: { channel: string },
  ) {
    this.logger.log(`POST start conversation for customer ${customerId} on ${dto.channel}`);
    return this.contextService.updateConversationState(tenantId, customerId, {
      activeConversation: true,
      channel: dto.channel as 'call' | 'whatsapp' | 'sms' | 'email',
      intent: null,
      sentiment: null,
      entities: {},
      awaitingInput: null,
    });
  }

  /**
   * End active conversation
   * POST /api/v1/context/:customerId/conversation/end
   */
  @Post(':customerId/conversation/end')
  async endConversation(
    @Param('customerId') customerId: string,
    @Headers('x-tenant-id') tenantId: string,
    @Body() dto: EndConversationDto,
  ) {
    this.logger.log(`POST end conversation for customer ${customerId}`);
    return this.contextService.endConversation(
      tenantId,
      customerId,
      dto.outcome,
      dto.summary,
      dto.interactionId,
    );
  }

  /**
   * Increment booking count
   * POST /api/v1/context/:customerId/booking
   */
  @Post(':customerId/booking')
  async incrementBooking(
    @Param('customerId') customerId: string,
    @Headers('x-tenant-id') tenantId: string,
  ) {
    this.logger.log(`POST increment booking for customer ${customerId}`);
    return this.contextService.incrementBookingCount(tenantId, customerId);
  }

  /**
   * Set follow-up flag
   * POST /api/v1/context/:customerId/follow-up
   */
  @Post(':customerId/follow-up')
  async setFollowUp(
    @Param('customerId') customerId: string,
    @Headers('x-tenant-id') tenantId: string,
    @Body() dto: SetFollowUpDto,
  ) {
    this.logger.log(`POST set follow-up for customer ${customerId}`);
    return this.contextService.setFollowUp(tenantId, customerId, dto.reason, dto.deadline);
  }

  /**
   * Clear follow-up flag
   * DELETE /api/v1/context/:customerId/follow-up
   */
  @Delete(':customerId/follow-up')
  async clearFollowUp(
    @Param('customerId') customerId: string,
    @Headers('x-tenant-id') tenantId: string,
  ) {
    this.logger.log(`DELETE clear follow-up for customer ${customerId}`);
    return this.contextService.clearFollowUp(tenantId, customerId);
  }

  /**
   * Update reminder preferences
   * PUT /api/v1/context/:customerId/reminders
   */
  @Put(':customerId/reminders')
  async updateReminderPreferences(
    @Param('customerId') customerId: string,
    @Headers('x-tenant-id') tenantId: string,
    @Body() dto: UpdateReminderPreferencesDto,
  ) {
    this.logger.log(`PUT update reminders for customer ${customerId}`);
    return this.contextService.updateReminderPreferences(tenantId, customerId, dto);
  }

  /**
   * Get all customers needing follow-up
   * GET /api/v1/context/follow-ups
   */
  @Get('follow-ups/list')
  async getFollowUpList(@Headers('x-tenant-id') tenantId: string) {
    this.logger.log(`GET follow-up list for tenant ${tenantId}`);
    return this.contextService.getFollowUpList(tenantId);
  }

  /**
   * Get all active conversations
   * GET /api/v1/context/active
   */
  @Get('active/list')
  async getActiveConversations(@Headers('x-tenant-id') tenantId: string) {
    this.logger.log(`GET active conversations for tenant ${tenantId}`);
    return this.contextService.getActiveConversations(tenantId);
  }

  /**
   * Delete customer context (GDPR)
   * DELETE /api/v1/context/:customerId
   */
  @Delete(':customerId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteContext(
    @Param('customerId') customerId: string,
    @Headers('x-tenant-id') tenantId: string,
  ) {
    this.logger.log(`DELETE context for customer ${customerId}`);
    await this.contextService.deleteContext(tenantId, customerId);
  }
}
