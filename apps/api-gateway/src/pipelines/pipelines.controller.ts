import 'reflect-metadata';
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
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiParam } from '@nestjs/swagger';
import { PipelinesService } from './pipelines.service.js';
import {
  CreatePipelineDto,
  UpdatePipelineDto,
  CreateStageDto,
  UpdateStageDto,
  ReorderStagesDto,
  PipelineResponse,
  PipelineListResponse,
  StageResponse,
  PipelineWithStatsResponse,
  StageLeadsResponse,
} from './dto/pipeline.dto.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { Roles, UserRoles } from '../common/decorators/roles.decorator.js';
import { PaginationDto } from '../common/dto/pagination.dto.js';

@ApiTags('Pipelines')
@ApiBearerAuth()
@Controller('tenants/:tenantId/pipelines')
@UseGuards(JwtAuthGuard)
export class PipelinesController {
  constructor(private readonly pipelinesService: PipelinesService) {}

  // ==================== PIPELINE ENDPOINTS ====================

  @Post()
  @Roles(UserRoles.BUSINESS_OWNER)
  @ApiOperation({
    summary: 'Create a new pipeline',
    description: 'Creates a new sales pipeline for the tenant',
  })
  @ApiParam({ name: 'tenantId', description: 'Tenant UUID' })
  @ApiResponse({ status: 201, description: 'Pipeline created successfully' })
  @ApiResponse({ status: 400, description: 'Invalid request data' })
  async create(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Body() dto: CreatePipelineDto,
  ): Promise<PipelineResponse> {
    return this.pipelinesService.create({ ...dto, tenantId });
  }

  @Get()
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async findAll(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Query() pagination: PaginationDto,
    @Query('includeInactive') includeInactive?: string,
  ): Promise<PipelineListResponse> {
    return this.pipelinesService.findAllByTenant(
      tenantId,
      pagination.page,
      pagination.limit,
      includeInactive === 'true',
    );
  }

  @Get('default')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async findDefault(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
  ): Promise<PipelineResponse | null> {
    return this.pipelinesService.findDefault(tenantId);
  }

  @Get(':id')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async findOne(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<PipelineResponse> {
    return this.pipelinesService.findOne(id, tenantId);
  }

  @Get(':id/stats')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async getWithStats(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<PipelineWithStatsResponse> {
    return this.pipelinesService.getWithStats(id, tenantId);
  }

  @Put(':id')
  @Roles(UserRoles.BUSINESS_OWNER)
  async update(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdatePipelineDto,
  ): Promise<PipelineResponse> {
    return this.pipelinesService.update(id, tenantId, dto);
  }

  @Post(':id/set-default')
  @Roles(UserRoles.BUSINESS_OWNER)
  async setDefault(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<PipelineResponse> {
    return this.pipelinesService.setDefault(id, tenantId);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles(UserRoles.BUSINESS_OWNER)
  async remove(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.pipelinesService.remove(id, tenantId);
  }

  // ==================== STAGE ENDPOINTS ====================

  @Post(':id/stages')
  @Roles(UserRoles.BUSINESS_OWNER)
  async addStage(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) pipelineId: string,
    @Body() dto: CreateStageDto,
  ): Promise<StageResponse> {
    return this.pipelinesService.addStage(pipelineId, tenantId, dto);
  }

  @Put(':id/stages/:stageId')
  @Roles(UserRoles.BUSINESS_OWNER)
  async updateStage(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) pipelineId: string,
    @Param('stageId', ParseUUIDPipe) stageId: string,
    @Body() dto: UpdateStageDto,
  ): Promise<StageResponse> {
    return this.pipelinesService.updateStage(pipelineId, stageId, tenantId, dto);
  }

  @Delete(':id/stages/:stageId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles(UserRoles.BUSINESS_OWNER)
  async removeStage(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) pipelineId: string,
    @Param('stageId', ParseUUIDPipe) stageId: string,
  ): Promise<void> {
    return this.pipelinesService.removeStage(pipelineId, stageId, tenantId);
  }

  @Post(':id/stages/reorder')
  @Roles(UserRoles.BUSINESS_OWNER)
  async reorderStages(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) pipelineId: string,
    @Body() dto: ReorderStagesDto,
  ): Promise<StageResponse[]> {
    return this.pipelinesService.reorderStages(pipelineId, tenantId, dto);
  }

  @Get(':id/stages/:stageId/leads')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async getLeadsByStage(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) pipelineId: string,
    @Param('stageId', ParseUUIDPipe) stageId: string,
    @Query() pagination: PaginationDto,
  ): Promise<StageLeadsResponse> {
    return this.pipelinesService.getLeadsByStage(
      pipelineId,
      stageId,
      tenantId,
      pagination.page,
      pagination.limit,
    );
  }
}
