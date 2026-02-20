import { Controller, Get, Param, Query, ParseUUIDPipe } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { DualAuth } from '../auth/decorators/dual-auth.decorator.js';
import { RequireScopes } from '../auth/decorators/require-scopes.decorator.js';
import { Roles, UserRoles } from '../common/decorators/roles.decorator.js';
import { PaginationDto } from '../common/dto/pagination.dto.js';
import { MessagesService } from './messages.service.js';
import { MessageResponse, MessageListResponse, MessageStatsResponse } from './dto/message.dto.js';

@ApiTags('Messages')
@Controller('tenants/:tenantId/messages')
@DualAuth()
export class MessagesController {
  constructor(private readonly messagesService: MessagesService) {}

  @Get()
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  @RequireScopes('read:messages')
  async findAll(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Query() pagination: PaginationDto,
    @Query('customerId') customerId?: string,
    @Query('channel') channel?: string,
    @Query('direction') direction?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ): Promise<MessageListResponse> {
    return this.messagesService.findAll(
      tenantId,
      pagination.page,
      pagination.limit,
      customerId,
      channel,
      direction,
      startDate,
      endDate,
    );
  }

  @Get('stats')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  @RequireScopes('read:messages')
  async getStats(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ): Promise<MessageStatsResponse> {
    return this.messagesService.getStats(tenantId, startDate, endDate);
  }

  @Get('customer/:customerId')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  @RequireScopes('read:messages')
  async findByCustomer(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('customerId', ParseUUIDPipe) customerId: string,
    @Query() pagination: PaginationDto,
    @Query('channel') channel?: string,
  ): Promise<MessageListResponse> {
    return this.messagesService.findByCustomer(
      tenantId,
      customerId,
      pagination.page,
      pagination.limit,
      channel,
    );
  }

  @Get('customer/:customerId/thread/:channel')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  @RequireScopes('read:messages')
  async getConversationThread(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('customerId', ParseUUIDPipe) customerId: string,
    @Param('channel') channel: string,
    @Query('limit') limit?: string,
  ): Promise<MessageResponse[]> {
    return this.messagesService.getConversationThread(
      tenantId,
      customerId,
      channel,
      limit ? parseInt(limit, 10) : 50,
    );
  }

  @Get(':id')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  @RequireScopes('read:messages')
  async findOne(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<MessageResponse> {
    return this.messagesService.findOne(id, tenantId);
  }
}
