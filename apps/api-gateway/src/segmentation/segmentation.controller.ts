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
  Res,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiParam } from '@nestjs/swagger';
import type { Response } from 'express';
import { SegmentationService } from './segmentation.service.js';
import {
  CreateSegmentDto,
  UpdateSegmentDto,
  AddCustomersToSegmentDto,
  RemoveCustomersFromSegmentDto,
  SegmentResponse,
  SegmentListResponse,
  SegmentMembersResponse,
  SegmentRefreshResult,
} from './dto/segment.dto.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { Roles, UserRoles } from '../common/decorators/roles.decorator.js';
import { PaginationDto } from '../common/dto/pagination.dto.js';

@ApiTags('Segmentation')
@ApiBearerAuth()
@Controller('tenants/:tenantId/segments')
@UseGuards(JwtAuthGuard)
export class SegmentationController {
  constructor(private readonly segmentationService: SegmentationService) {}

  /**
   * Creates a new customer segment.
   */
  @Post()
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  @ApiOperation({
    summary: 'Create customer segment',
    description: 'Creates a new customer segment for the tenant',
  })
  @ApiParam({ name: 'tenantId', description: 'Tenant UUID' })
  @ApiResponse({ status: 201, description: 'Segment created successfully' })
  @ApiResponse({ status: 400, description: 'Invalid request data' })
  async create(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Body() dto: CreateSegmentDto,
  ): Promise<SegmentResponse> {
    return this.segmentationService.create({ ...dto, tenantId });
  }

  /**
   * Lists all segments for a tenant.
   */
  @Get()
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async findAll(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Query() pagination: PaginationDto,
    @Query('activeOnly') activeOnly?: string,
  ): Promise<SegmentListResponse> {
    return this.segmentationService.findAllByTenant(
      tenantId,
      pagination.page,
      pagination.limit,
      activeOnly !== 'false',
    );
  }

  /**
   * Gets a segment by ID.
   */
  @Get(':id')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async findOne(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<SegmentResponse> {
    return this.segmentationService.findOne(id, tenantId);
  }

  /**
   * Updates a segment.
   */
  @Put(':id')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async update(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateSegmentDto,
  ): Promise<SegmentResponse> {
    return this.segmentationService.update(id, tenantId, dto);
  }

  /**
   * Deletes a segment.
   */
  @Delete(':id')
  @Roles(UserRoles.BUSINESS_OWNER)
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.segmentationService.remove(id, tenantId);
  }

  /**
   * Gets segment members with pagination.
   */
  @Get(':id/members')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async getMembers(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() pagination: PaginationDto,
  ): Promise<SegmentMembersResponse> {
    return this.segmentationService.getMembers(id, tenantId, pagination.page, pagination.limit);
  }

  /**
   * Refreshes segment membership (for dynamic segments).
   */
  @Post(':id/refresh')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async refresh(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<SegmentRefreshResult> {
    return this.segmentationService.refreshSegmentMembership(id, tenantId);
  }

  /**
   * Adds customers to a static segment.
   */
  @Post(':id/members')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async addCustomers(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AddCustomersToSegmentDto,
  ): Promise<{ added: number; skipped: number }> {
    return this.segmentationService.addCustomersToSegment(id, tenantId, dto.customerIds);
  }

  /**
   * Removes customers from a static segment.
   */
  @Delete(':id/members')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async removeCustomers(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RemoveCustomersFromSegmentDto,
  ): Promise<{ removed: number }> {
    return this.segmentationService.removeCustomersFromSegment(id, tenantId, dto.customerIds);
  }

  /**
   * Exports segment members as CSV or JSON.
   */
  @Get(':id/export')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async exportMembers(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Query('format') format: 'csv' | 'json' = 'csv',
    @Res() res: Response,
  ): Promise<void> {
    const result = await this.segmentationService.exportMembers(id, tenantId, format);

    if (format === 'csv') {
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${result.segmentName.replace(/[^a-z0-9]/gi, '_')}-members.csv"`,
      );
    } else {
      res.setHeader('Content-Type', 'application/json');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${result.segmentName.replace(/[^a-z0-9]/gi, '_')}-members.json"`,
      );
    }

    res.send(result.content);
  }
}
