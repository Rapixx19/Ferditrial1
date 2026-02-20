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
import { ApiTags } from '@nestjs/swagger';
import { TenantsService } from './tenants.service.js';
import {
  CreateTenantDto,
  UpdateTenantDto,
  TenantResponse,
  TenantListResponse,
} from './dto/tenant.dto.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { Roles, UserRoles } from '../common/decorators/roles.decorator.js';

@ApiTags('Tenants')
@Controller('tenants')
@UseGuards(JwtAuthGuard)
export class TenantsController {
  constructor(private readonly tenantsService: TenantsService) {}

  @Post()
  @Roles(UserRoles.BUSINESS_OWNER)
  async create(@Body() dto: CreateTenantDto): Promise<TenantResponse> {
    return this.tenantsService.create(dto);
  }

  @Get()
  @Roles(UserRoles.PLATFORM_ADMIN, UserRoles.BUSINESS_OWNER)
  async findAll(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('activeOnly') activeOnly?: string,
  ): Promise<TenantListResponse> {
    return this.tenantsService.findAll(
      page ? parseInt(page, 10) : 1,
      limit ? parseInt(limit, 10) : 20,
      activeOnly !== 'false',
    );
  }

  // Specific routes must come BEFORE generic :id route
  @Get('subdomain/:subdomain')
  @Roles(UserRoles.PLATFORM_ADMIN, UserRoles.BUSINESS_OWNER)
  async findBySubdomain(@Param('subdomain') subdomain: string): Promise<TenantResponse> {
    return this.tenantsService.findBySubdomain(subdomain);
  }

  @Get('phone/:phoneNumber')
  @Roles(UserRoles.PLATFORM_ADMIN, UserRoles.BUSINESS_OWNER)
  async findByPhoneNumber(@Param('phoneNumber') phoneNumber: string): Promise<TenantResponse> {
    return this.tenantsService.findByPhoneNumber(phoneNumber);
  }

  @Get(':id')
  @Roles(UserRoles.PLATFORM_ADMIN, UserRoles.BUSINESS_OWNER)
  async findOne(@Param('id', ParseUUIDPipe) id: string): Promise<TenantResponse> {
    return this.tenantsService.findOne(id);
  }

  @Put(':id')
  @Roles(UserRoles.BUSINESS_OWNER)
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateTenantDto,
  ): Promise<TenantResponse> {
    return this.tenantsService.update(id, dto);
  }

  @Delete(':id')
  @Roles(UserRoles.PLATFORM_ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.tenantsService.remove(id);
  }

  @Delete(':id/permanent')
  @Roles(UserRoles.PLATFORM_ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  async hardDelete(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.tenantsService.hardDelete(id);
  }
}
