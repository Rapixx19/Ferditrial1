import { Controller, Get, Param, Query, UseGuards, ParseUUIDPipe } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { Roles, UserRoles } from '../common/decorators/roles.decorator.js';
import { PaginationDto } from '../common/dto/pagination.dto.js';
import { CallsService } from './calls.service.js';
import {
  CallsQueryDto,
  CallStatsQueryDto,
  CallDetailResponse,
  CallListResponse,
  CallStatsResponse,
  VapiCallDetailResponse,
} from './dto/call.dto.js';

@ApiTags('Calls')
@Controller('tenants/:tenantId/calls')
@UseGuards(JwtAuthGuard)
export class CallsController {
  constructor(private readonly callsService: CallsService) {}

  @Get()
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async findAll(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Query() query: CallsQueryDto,
  ): Promise<CallListResponse> {
    return this.callsService.findAll(
      tenantId,
      query.page,
      query.limit,
      query.customerId,
      query.direction,
      query.startDate,
      query.endDate,
    );
  }

  @Get('stats')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async getStats(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Query() query: CallStatsQueryDto,
  ): Promise<CallStatsResponse> {
    return this.callsService.getStats(tenantId, query.startDate, query.endDate);
  }

  @Get('customer/:customerId')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async findByCustomer(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('customerId', ParseUUIDPipe) customerId: string,
    @Query() pagination: PaginationDto,
  ): Promise<CallListResponse> {
    return this.callsService.findByCustomer(
      tenantId,
      customerId,
      pagination.page,
      pagination.limit,
    );
  }

  @Get(':id')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async findOne(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<CallDetailResponse> {
    return this.callsService.findOne(id, tenantId);
  }

  @Get(':id/vapi-details')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async getVapiDetails(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<VapiCallDetailResponse> {
    return this.callsService.getVapiDetails(id, tenantId);
  }

  @Get(':id/transcript')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async getTranscript(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<unknown[]> {
    return this.callsService.getTranscript(id, tenantId);
  }

  @Get(':id/tool-calls')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async getToolCalls(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<unknown[]> {
    return this.callsService.getToolCalls(id, tenantId);
  }

  @Get(':id/analysis')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async getAnalysis(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<Record<string, unknown>> {
    return this.callsService.getAnalysis(id, tenantId);
  }
}
