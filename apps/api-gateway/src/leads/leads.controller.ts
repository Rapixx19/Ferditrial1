import 'reflect-metadata';
import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Patch,
  Body,
  Param,
  Query,
  ParseUUIDPipe,
  HttpCode,
  HttpStatus,
  Request,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiParam } from '@nestjs/swagger';
import { LeadsService } from './leads.service.js';
import {
  CreateLeadDto,
  UpdateLeadDto,
  CreateLeadActivityDto,
  MoveLeadToStageDto,
  AssignLeadDto,
  ConvertLeadDto,
  BulkUpdateLeadsDto,
  BulkDeleteLeadsDto,
  LeadFilterDto,
  LeadResponse,
  LeadListResponse,
  LeadActivityResponse,
  LeadStatsResponse,
  BulkOperationResponse,
} from './dto/lead.dto.js';
import { DualAuth } from '../auth/decorators/dual-auth.decorator.js';
import { RequireScopes } from '../auth/decorators/require-scopes.decorator.js';
import { Roles, UserRoles } from '../common/decorators/roles.decorator.js';
import { PaginationDto } from '../common/dto/pagination.dto.js';

interface RequestWithUser extends Request {
  user?: {
    sub: string;
    tenantId?: string;
    staffId?: string;
  };
}

@ApiTags('Leads')
@ApiBearerAuth()
@Controller('tenants/:tenantId/leads')
@DualAuth()
export class LeadsController {
  constructor(private readonly leadsService: LeadsService) {}

  // ==================== CRUD ENDPOINTS ====================

  @Post()
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  @RequireScopes('write:customers')
  @ApiOperation({ summary: 'Create a new lead', description: 'Creates a new lead for the tenant' })
  @ApiParam({ name: 'tenantId', description: 'Tenant UUID' })
  @ApiResponse({ status: 201, description: 'Lead created successfully' })
  @ApiResponse({ status: 400, description: 'Invalid request data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async create(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Body() dto: CreateLeadDto,
  ): Promise<LeadResponse> {
    return this.leadsService.create({ ...dto, tenantId });
  }

  @Get()
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  @RequireScopes('read:customers')
  async findAll(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Query() pagination: PaginationDto,
    @Query() filters: LeadFilterDto,
  ): Promise<LeadListResponse> {
    return this.leadsService.findAllByTenant(tenantId, pagination.page, pagination.limit, filters);
  }

  @Get('stats')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  @RequireScopes('read:customers')
  async getStats(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Query('pipelineId') pipelineId?: string,
  ): Promise<LeadStatsResponse> {
    return this.leadsService.getStats(tenantId, pipelineId);
  }

  @Get(':id')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  @RequireScopes('read:customers')
  async findOne(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<LeadResponse> {
    return this.leadsService.findOne(id, tenantId);
  }

  @Put(':id')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  @RequireScopes('write:customers')
  async update(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateLeadDto,
  ): Promise<LeadResponse> {
    return this.leadsService.update(id, tenantId, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  @RequireScopes('write:customers')
  async remove(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.leadsService.remove(id, tenantId);
  }

  // ==================== STAGE MOVEMENT ====================

  @Post(':id/move')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  @RequireScopes('write:customers')
  async moveToStage(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: MoveLeadToStageDto,
    @Request() req: RequestWithUser,
  ): Promise<LeadResponse> {
    return this.leadsService.moveToStage(id, tenantId, dto, req.user?.staffId);
  }

  // ==================== ASSIGNMENT ====================

  @Post(':id/assign')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  @RequireScopes('write:customers')
  async assignToStaff(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AssignLeadDto,
    @Request() req: RequestWithUser,
  ): Promise<LeadResponse> {
    return this.leadsService.assignToStaff(id, tenantId, dto, req.user?.staffId);
  }

  // ==================== CONVERSION ====================

  @Post(':id/convert')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  @RequireScopes('write:customers')
  async convertToCustomer(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ConvertLeadDto,
  ): Promise<{ lead: LeadResponse; customerId?: string }> {
    return this.leadsService.convertToCustomer(id, tenantId, dto);
  }

  // ==================== ACTIVITIES ====================

  @Get(':id/activities')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  @RequireScopes('read:customers')
  async getActivities(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() pagination: PaginationDto,
  ): Promise<{ data: LeadActivityResponse[]; total: number; page: number; limit: number }> {
    return this.leadsService.getActivities(id, tenantId, pagination.page, pagination.limit);
  }

  @Post(':id/activities')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  @RequireScopes('write:customers')
  async addActivity(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateLeadActivityDto,
    @Request() req: RequestWithUser,
  ): Promise<LeadActivityResponse> {
    return this.leadsService.addActivity(id, tenantId, dto, req.user?.staffId);
  }

  // ==================== SCORING ====================

  @Patch(':id/score')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  @RequireScopes('write:customers')
  async updateScore(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body('score') score: number,
  ): Promise<LeadResponse> {
    return this.leadsService.updateScore(id, tenantId, score);
  }

  // ==================== BULK OPERATIONS ====================

  @Put('bulk/update')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  @RequireScopes('write:customers')
  async bulkUpdate(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Body() dto: BulkUpdateLeadsDto,
  ): Promise<BulkOperationResponse> {
    return this.leadsService.bulkUpdate(tenantId, dto);
  }

  @Post('bulk/delete')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  @RequireScopes('write:customers')
  async bulkDelete(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Body() dto: BulkDeleteLeadsDto,
  ): Promise<BulkOperationResponse> {
    return this.leadsService.bulkDelete(tenantId, dto);
  }
}
