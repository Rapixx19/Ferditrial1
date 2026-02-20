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
import { ServicesService } from './services.service.js';
import {
  CreateServiceDto,
  UpdateServiceDto,
  ServiceResponse,
  ServiceListResponse,
} from './dto/service.dto.js';

@ApiTags('Services')
@Controller('tenants/:tenantId/services')
@UseGuards(JwtAuthGuard)
export class ServicesController {
  constructor(private readonly servicesService: ServicesService) {}

  @Post()
  @Roles(UserRoles.BUSINESS_OWNER)
  async create(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Body() dto: CreateServiceDto,
  ): Promise<ServiceResponse> {
    return this.servicesService.create(tenantId, dto);
  }

  @Post('bulk')
  @Roles(UserRoles.BUSINESS_OWNER)
  async createBulk(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Body() dtos: CreateServiceDto[],
  ): Promise<ServiceResponse[]> {
    return this.servicesService.createBulk(tenantId, dtos);
  }

  @Get()
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async findAll(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('category') category?: string,
    @Query('activeOnly') activeOnly?: string,
    @Query('includeDeleted') includeDeleted?: string,
  ): Promise<ServiceListResponse> {
    return this.servicesService.findAll(
      tenantId,
      page ? parseInt(page, 10) : 1,
      limit ? parseInt(limit, 10) : 20,
      category,
      activeOnly !== 'false',
      includeDeleted === 'true',
    );
  }

  @Get('category/:category')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async findByCategory(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('category') category: string,
  ): Promise<ServiceResponse[]> {
    return this.servicesService.findByCategory(tenantId, category);
  }

  @Get(':id')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async findOne(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<ServiceResponse> {
    return this.servicesService.findOne(id, tenantId);
  }

  @Put(':id')
  @Roles(UserRoles.BUSINESS_OWNER)
  async update(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateServiceDto,
  ): Promise<ServiceResponse> {
    return this.servicesService.update(id, tenantId, dto);
  }

  @Patch(':id')
  @Roles(UserRoles.BUSINESS_OWNER)
  async patch(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateServiceDto,
  ): Promise<ServiceResponse> {
    return this.servicesService.update(id, tenantId, dto);
  }

  @Delete(':id')
  @Roles(UserRoles.BUSINESS_OWNER)
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.servicesService.remove(id, tenantId);
  }

  @Post(':id/restore')
  @Roles(UserRoles.BUSINESS_OWNER)
  async restore(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<ServiceResponse> {
    return this.servicesService.restore(id, tenantId);
  }

  @Delete('bulk')
  @Roles(UserRoles.BUSINESS_OWNER)
  @HttpCode(HttpStatus.NO_CONTENT)
  async removeBulk(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Body('ids') ids: string[],
  ): Promise<void> {
    return this.servicesService.removeBulk(ids, tenantId);
  }
}
