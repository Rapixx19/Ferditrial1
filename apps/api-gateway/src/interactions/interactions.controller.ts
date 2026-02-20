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
import { InteractionsService } from './interactions.service.js';
import {
  CreateInteractionDto,
  UpdateInteractionDto,
  InteractionResponse,
  InteractionDetailResponse,
  InteractionListResponse,
  InteractionStatsResponse,
} from './dto/interaction.dto.js';

@ApiTags('Interactions')
@Controller('tenants/:tenantId/interactions')
@UseGuards(JwtAuthGuard)
export class InteractionsController {
  constructor(private readonly interactionsService: InteractionsService) {}

  @Post()
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async create(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Body() dto: CreateInteractionDto,
  ): Promise<InteractionResponse> {
    return this.interactionsService.create(tenantId, dto);
  }

  @Get()
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async findAll(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('customerId') customerId?: string,
    @Query('type') type?: string,
    @Query('status') status?: string,
    @Query('escalated') escalated?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ): Promise<InteractionListResponse> {
    return this.interactionsService.findAll(
      tenantId,
      page ? parseInt(page, 10) : 1,
      limit ? parseInt(limit, 10) : 20,
      customerId,
      type,
      status,
      escalated !== undefined ? escalated === 'true' : undefined,
      startDate,
      endDate,
    );
  }

  @Get('stats')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async getStats(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ): Promise<InteractionStatsResponse> {
    return this.interactionsService.getStats(tenantId, startDate, endDate);
  }

  @Get('escalated')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async getEscalated(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ): Promise<InteractionListResponse> {
    return this.interactionsService.getEscalated(
      tenantId,
      page ? parseInt(page, 10) : 1,
      limit ? parseInt(limit, 10) : 20,
    );
  }

  @Get('customer/:customerId')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async findByCustomer(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('customerId', ParseUUIDPipe) customerId: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ): Promise<InteractionListResponse> {
    return this.interactionsService.findByCustomer(
      tenantId,
      customerId,
      page ? parseInt(page, 10) : 1,
      limit ? parseInt(limit, 10) : 20,
    );
  }

  @Get(':id')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async findOne(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<InteractionDetailResponse> {
    return this.interactionsService.findOne(id, tenantId);
  }

  @Put(':id')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async update(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateInteractionDto,
  ): Promise<InteractionResponse> {
    return this.interactionsService.update(id, tenantId, dto);
  }

  @Post(':id/escalate')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async escalate(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body('staffId', ParseUUIDPipe) staffId: string,
    @Body('reason') reason?: string,
  ): Promise<InteractionResponse> {
    return this.interactionsService.escalate(id, tenantId, staffId, reason);
  }

  @Post(':id/complete')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async complete(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body('summary') summary?: string,
  ): Promise<InteractionResponse> {
    return this.interactionsService.complete(id, tenantId, summary);
  }

  @Delete(':id')
  @Roles(UserRoles.BUSINESS_OWNER)
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.interactionsService.remove(id, tenantId);
  }
}
