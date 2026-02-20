import {
  Controller,
  Get,
  Post,
  Put,
  Body,
  Param,
  Query,
  UseGuards,
  ParseUUIDPipe,
  Req,
  ForbiddenException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiQuery } from '@nestjs/swagger';
import { Request } from 'express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { Roles, UserRoles } from '../common/decorators/roles.decorator.js';
import { UsersService } from './users.service.js';
import {
  CreateUserDto,
  UpdateUserDto,
  UserResponse,
  UserListResponse,
  PLATFORM_ROLES,
  TENANT_ROLES,
} from './dto/user.dto.js';

interface AuthenticatedRequest extends Request {
  user: { id: string; role: string; tenantId?: string };
}

/**
 * Admin user management
 * For platform-level user management (platform_owner, admin_* roles)
 */
@ApiTags('Admin - Users')
@Controller('admin/users')
@UseGuards(JwtAuthGuard)
export class AdminUsersController {
  constructor(private readonly usersService: UsersService) {}

  /**
   * Create a new platform-level user (admin roles)
   * Only platform_owner and admin_operations can create platform users
   */
  @Post()
  @Roles(UserRoles.PLATFORM_OWNER, UserRoles.ADMIN_OPERATIONS)
  @ApiOperation({ summary: 'Create a new platform admin user' })
  async createPlatformUser(
    @Body() dto: CreateUserDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<UserResponse> {
    // Only platform_owner can create other platform_owners
    if (dto.role === 'platform_owner' && req.user.role !== 'platform_owner') {
      throw new ForbiddenException('Only platform_owner can create other platform_owner users');
    }

    return this.usersService.createPlatformUser(dto, req.user.id);
  }

  /**
   * Create a user for any tenant
   * For admin operations to create users on behalf of tenants
   */
  @Post('tenant/:tenantId')
  @Roles(UserRoles.PLATFORM_OWNER, UserRoles.ADMIN_OPERATIONS)
  @ApiOperation({ summary: 'Create a user for a specific tenant' })
  async createTenantUser(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Body() dto: CreateUserDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<UserResponse> {
    return this.usersService.create(tenantId, dto, req.user.id);
  }

  /**
   * List all platform-level users (admins)
   */
  @Get('platform')
  @Roles(UserRoles.PLATFORM_OWNER, UserRoles.ADMIN_OPERATIONS, UserRoles.ADMIN_SUPPORT)
  @ApiOperation({ summary: 'List all platform admin users' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'role', required: false, type: String })
  @ApiQuery({ name: 'activeOnly', required: false, type: Boolean })
  async findAllPlatformUsers(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('role') role?: string,
    @Query('activeOnly') activeOnly?: string,
  ): Promise<UserListResponse> {
    return this.usersService.findAllPlatformUsers(
      page ? parseInt(page, 10) : 1,
      limit ? parseInt(limit, 10) : 20,
      role,
      activeOnly === 'true',
    );
  }

  /**
   * List all users across all tenants
   * For platform admins to view all users
   */
  @Get()
  @Roles(UserRoles.PLATFORM_OWNER, UserRoles.ADMIN_OPERATIONS, UserRoles.ADMIN_SUPPORT)
  @ApiOperation({ summary: 'List all users across all tenants' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'role', required: false, type: String })
  @ApiQuery({ name: 'tenantId', required: false, type: String })
  @ApiQuery({ name: 'activeOnly', required: false, type: Boolean })
  @ApiQuery({ name: 'search', required: false, type: String })
  async findAllUsers(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('role') role?: string,
    @Query('tenantId') tenantId?: string,
    @Query('activeOnly') activeOnly?: string,
    @Query('search') _search?: string,
  ): Promise<UserListResponse & { tenantName?: string }> {
    // This would need a more complex implementation to search across all tenants
    // For now, if tenantId is provided, use the existing findAll
    if (tenantId) {
      return this.usersService.findAll(
        tenantId,
        page ? parseInt(page, 10) : 1,
        limit ? parseInt(limit, 10) : 20,
        role,
        activeOnly === 'true',
      );
    }

    // If no tenantId, return platform users
    return this.usersService.findAllPlatformUsers(
      page ? parseInt(page, 10) : 1,
      limit ? parseInt(limit, 10) : 20,
      role,
      activeOnly === 'true',
    );
  }

  /**
   * Get available roles with descriptions
   */
  @Get('roles')
  @Roles(UserRoles.PLATFORM_OWNER, UserRoles.ADMIN_OPERATIONS)
  @ApiOperation({ summary: 'Get all available roles' })
  async getAvailableRoles() {
    return this.usersService.getAvailableRoles();
  }

  /**
   * Get role definitions with full details
   */
  @Get('roles/details')
  @Roles(UserRoles.PLATFORM_OWNER, UserRoles.ADMIN_OPERATIONS)
  @ApiOperation({ summary: 'Get detailed role definitions' })
  async getRoleDetails() {
    return {
      platformRoles: PLATFORM_ROLES.map((role) => ({
        role,
        level: getRoleLevel(role),
        description: getRoleDescription(role),
        requiresTenant: false,
      })),
      tenantRoles: TENANT_ROLES.map((role) => ({
        role,
        level: getRoleLevel(role),
        description: getRoleDescription(role),
        requiresTenant: true,
      })),
    };
  }

  /**
   * Update a platform user
   */
  @Put(':id')
  @Roles(UserRoles.PLATFORM_OWNER, UserRoles.ADMIN_OPERATIONS)
  @ApiOperation({ summary: 'Update a platform user' })
  async updatePlatformUser(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateUserDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<UserResponse> {
    // Only platform_owner can change roles to/from platform_owner
    if (dto.role === 'platform_owner' && req.user.role !== 'platform_owner') {
      throw new ForbiddenException('Only platform_owner can assign platform_owner role');
    }

    return this.usersService.update(id, null, dto, req.user.id);
  }

  /**
   * Activate a platform user
   */
  @Post(':id/activate')
  @Roles(UserRoles.PLATFORM_OWNER, UserRoles.ADMIN_OPERATIONS)
  @ApiOperation({ summary: 'Activate a platform user' })
  async activatePlatformUser(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<UserResponse> {
    return this.usersService.activate(id, null as unknown as string);
  }

  /**
   * Deactivate a platform user
   */
  @Post(':id/deactivate')
  @Roles(UserRoles.PLATFORM_OWNER, UserRoles.ADMIN_OPERATIONS)
  @ApiOperation({ summary: 'Deactivate a platform user' })
  async deactivatePlatformUser(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<UserResponse> {
    // Prevent self-deactivation
    if (id === req.user.id) {
      throw new ForbiddenException('Cannot deactivate your own account');
    }

    return this.usersService.deactivate(id, null as unknown as string);
  }
}

// Helper functions for role details
function getRoleLevel(role: string): number {
  const levels: Record<string, number> = {
    platform_owner: 100,
    admin_support: 80,
    admin_operations: 80,
    admin_finance: 80,
    admin_technical: 80,
    business_owner: 60,
    staff_manager: 40,
    staff_receptionist: 20,
    staff_sales: 20,
    staff_viewer: 10,
  };
  return levels[role] || 0;
}

function getRoleDescription(role: string): string {
  const descriptions: Record<string, string> = {
    platform_owner: 'Absolute authority - full platform access',
    admin_support: 'Customer support - view tenants/users, manage support tickets',
    admin_operations: 'Operations - manage tenants, users, onboarding',
    admin_finance: 'Finance - billing, subscriptions, invoices',
    admin_technical: 'Technical - logs, errors, feature flags, debugging',
    business_owner: 'Full tenant access - manage everything in tenant',
    staff_manager: 'Manage staff, AI config, view analytics',
    staff_receptionist: 'Handle calls, messages, bookings',
    staff_sales: 'Handle leads, orders, sales',
    staff_viewer: 'Read-only access to tenant data',
  };
  return descriptions[role] || 'Unknown role';
}
