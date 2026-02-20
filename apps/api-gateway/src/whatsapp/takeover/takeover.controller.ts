import {
  Controller,
  Get,
  Post,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  ParseUUIDPipe,
  Request,
  ForbiddenException,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard.js';
import { Roles, UserRoles } from '../../common/decorators/roles.decorator.js';
import { TakeoverService } from './takeover.service.js';
import {
  InitiateTakeoverDto,
  SendHumanMessageDto,
  TakeoverResponse,
  ActiveTakeoverListResponse,
  MessageSentResponse,
  MessageHistoryResponse,
} from './dto/takeover.dto.js';
import type { AuthResponse } from '../../auth/dto/auth.dto.js';

@ApiTags('WhatsApp Takeover')
@Controller('tenants/:tenantId/whatsapp/takeover')
@UseGuards(JwtAuthGuard)
export class TakeoverController {
  constructor(private readonly takeoverService: TakeoverService) {}

  /**
   * List all active human takeover conversations for a tenant
   */
  @Get('active')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async getActiveConversations(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Request() req: { user: AuthResponse['user'] },
  ): Promise<ActiveTakeoverListResponse> {
    // Verify user belongs to the tenant
    if (req.user.tenantId !== tenantId) {
      throw new ForbiddenException('You do not have access to this tenant');
    }
    return this.takeoverService.getActiveHumanConversations(tenantId);
  }

  /**
   * Initiate human takeover for a customer conversation
   */
  @Post(':customerId')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async initiateTakeover(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('customerId', ParseUUIDPipe) customerId: string,
    @Body() dto: InitiateTakeoverDto,
    @Request() req: { user: AuthResponse['user'] },
  ): Promise<TakeoverResponse> {
    // Verify user belongs to the tenant
    if (req.user.tenantId !== tenantId) {
      throw new ForbiddenException('You do not have access to this tenant');
    }
    return this.takeoverService.initiateHumanTakeover(customerId, req.user.id, dto.reason);
  }

  /**
   * Release customer conversation back to AI
   */
  @Delete(':customerId')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async releaseToAI(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('customerId', ParseUUIDPipe) customerId: string,
    @Request() req: { user: AuthResponse['user'] },
  ): Promise<TakeoverResponse> {
    // Verify user belongs to the tenant
    if (req.user.tenantId !== tenantId) {
      throw new ForbiddenException('You do not have access to this tenant');
    }
    return this.takeoverService.releaseToAI(customerId);
  }

  /**
   * Send a message from human agent to customer
   */
  @Post(':customerId/message')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async sendMessage(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('customerId', ParseUUIDPipe) customerId: string,
    @Body() dto: SendHumanMessageDto,
    @Request() req: { user: AuthResponse['user'] },
  ): Promise<MessageSentResponse> {
    // Verify user belongs to the tenant
    if (req.user.tenantId !== tenantId) {
      throw new ForbiddenException('You do not have access to this tenant');
    }
    return this.takeoverService.sendHumanMessage(customerId, req.user.id, dto.message);
  }

  /**
   * Get conversation history for a customer during human takeover
   */
  @Get(':customerId/messages')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async getConversationHistory(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('customerId', ParseUUIDPipe) customerId: string,
    @Query('limit') limit?: string,
    @Request() req?: { user: AuthResponse['user'] },
  ): Promise<MessageHistoryResponse> {
    // Verify user belongs to the tenant
    if (req?.user.tenantId !== tenantId) {
      throw new ForbiddenException('You do not have access to this tenant');
    }
    const parsedLimit = limit ? parseInt(limit, 10) : 50;
    return this.takeoverService.getConversationHistory(tenantId, customerId, parsedLimit);
  }
}
