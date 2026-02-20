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
  Req,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiParam, ApiQuery } from '@nestjs/swagger';
import { Request } from 'express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { Roles, UserRoles } from '../common/decorators/roles.decorator.js';
import { UsersService } from './users.service.js';
import {
  CreateUserDto,
  UpdateUserDto,
  UserResponse,
  UserListResponse,
  TENANT_ROLES,
} from './dto/user.dto.js';

interface AuthenticatedRequest extends Request {
  user: { id: string; role: string; tenantId?: string };
}

/**
 * Tenant-scoped user management
 * For managing users within a specific tenant (business_owner and staff roles)
 */
@ApiTags('Users')
@Controller('tenants/:tenantId/users')
@UseGuards(JwtAuthGuard)
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Post()
  @Roles(UserRoles.BUSINESS_OWNER)
  @ApiOperation({ summary: 'Create a new user in the tenant' })
  @ApiParam({ name: 'tenantId', description: 'Tenant UUID' })
  async create(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Body() dto: CreateUserDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<UserResponse> {
    return this.usersService.create(tenantId, dto, req.user.id);
  }

  @Get()
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.STAFF_MANAGER)
  @ApiOperation({ summary: 'List all users in the tenant' })
  @ApiParam({ name: 'tenantId', description: 'Tenant UUID' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'role', required: false, type: String })
  @ApiQuery({ name: 'activeOnly', required: false, type: Boolean })
  async findAll(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('role') role?: string,
    @Query('activeOnly') activeOnly?: string,
  ): Promise<UserListResponse> {
    return this.usersService.findAll(
      tenantId,
      page ? parseInt(page, 10) : 1,
      limit ? parseInt(limit, 10) : 20,
      role,
      activeOnly === 'true',
    );
  }

  @Get('roles')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.STAFF_MANAGER)
  @ApiOperation({ summary: 'Get available tenant roles' })
  async getAvailableRoles() {
    // For tenant-scoped users, only return tenant roles
    return {
      roles: [...TENANT_ROLES],
      descriptions: {
        business_owner: 'Full tenant access - manage everything',
        staff_manager: 'Manage staff, AI config, view analytics',
        staff_receptionist: 'Handle calls, messages, bookings',
        staff_sales: 'Handle leads, orders, sales',
        staff_viewer: 'Read-only access to tenant data',
      },
    };
  }

  @Get(':id')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.STAFF_MANAGER)
  @ApiOperation({ summary: 'Get a specific user' })
  async findOne(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<UserResponse> {
    return this.usersService.findOne(id, tenantId);
  }

  @Put(':id')
  @Roles(UserRoles.BUSINESS_OWNER)
  @ApiOperation({ summary: 'Update a user' })
  async update(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateUserDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<UserResponse> {
    return this.usersService.update(id, tenantId, dto, req.user.id);
  }

  @Post(':id/deactivate')
  @Roles(UserRoles.BUSINESS_OWNER)
  @ApiOperation({ summary: 'Deactivate a user' })
  async deactivate(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<UserResponse> {
    return this.usersService.deactivate(id, tenantId);
  }

  @Post(':id/activate')
  @Roles(UserRoles.BUSINESS_OWNER)
  @ApiOperation({ summary: 'Activate a user' })
  async activate(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<UserResponse> {
    return this.usersService.activate(id, tenantId);
  }

  @Delete(':id')
  @Roles(UserRoles.BUSINESS_OWNER)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a user' })
  async remove(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.usersService.remove(id, tenantId);
  }
}
