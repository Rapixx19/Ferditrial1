import {
  Controller,
  Get,
  Post,
  Put,
  Patch,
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
import { PaginationDto } from '../common/dto/pagination.dto.js';
import { StaffService } from './staff.service.js';
import {
  CreateStaffDto,
  UpdateStaffDto,
  StaffResponse,
  StaffListResponse,
} from './dto/staff.dto.js';

@ApiTags('Staff')
@Controller('tenants/:tenantId/staff')
@UseGuards(JwtAuthGuard)
export class StaffController {
  constructor(private readonly staffService: StaffService) {}

  @Post()
  @Roles(UserRoles.BUSINESS_OWNER)
  async create(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Body() dto: CreateStaffDto,
  ): Promise<StaffResponse> {
    return this.staffService.create(tenantId, dto);
  }

  @Post('bulk')
  @Roles(UserRoles.BUSINESS_OWNER)
  async createBulk(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Body() dtos: CreateStaffDto[],
  ): Promise<StaffResponse[]> {
    return this.staffService.createBulk(tenantId, dtos);
  }

  @Get()
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async findAll(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Query() pagination: PaginationDto,
    @Query('locationId') locationId?: string,
    @Query('activeOnly') activeOnly?: string,
    @Query('includeDeleted') includeDeleted?: string,
  ): Promise<StaffListResponse> {
    return this.staffService.findAll(
      tenantId,
      pagination.page,
      pagination.limit,
      locationId,
      activeOnly !== 'false',
      includeDeleted === 'true',
    );
  }

  @Get('specialty/:specialty')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async findBySpecialty(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('specialty') specialty: string,
  ): Promise<StaffResponse[]> {
    return this.staffService.findBySpecialty(tenantId, specialty);
  }

  @Get(':id')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async findOne(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<StaffResponse> {
    return this.staffService.findOne(id, tenantId);
  }

  @Get(':id/availability')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async getAvailability(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Query('date') date: string,
  ): Promise<{ available: boolean; slots: Array<{ start: string; end: string }> }> {
    return this.staffService.getAvailability(id, tenantId, date);
  }

  @Put(':id')
  @Roles(UserRoles.BUSINESS_OWNER)
  async update(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateStaffDto,
  ): Promise<StaffResponse> {
    return this.staffService.update(id, tenantId, dto);
  }

  @Patch(':id')
  @Roles(UserRoles.BUSINESS_OWNER)
  async patch(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateStaffDto,
  ): Promise<StaffResponse> {
    return this.staffService.update(id, tenantId, dto);
  }

  @Delete(':id')
  @Roles(UserRoles.BUSINESS_OWNER)
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.staffService.remove(id, tenantId);
  }

  @Post(':id/restore')
  @Roles(UserRoles.BUSINESS_OWNER)
  async restore(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<StaffResponse> {
    return this.staffService.restore(id, tenantId);
  }

  @Delete('bulk')
  @Roles(UserRoles.BUSINESS_OWNER)
  @HttpCode(HttpStatus.NO_CONTENT)
  async removeBulk(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Body('ids') ids: string[],
  ): Promise<void> {
    return this.staffService.removeBulk(ids, tenantId);
  }
}
