import {
  Controller,
  Get,
  Patch,
  Param,
  Query,
  UseGuards,
  ParseUUIDPipe,
  SetMetadata,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiQuery } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { Roles, UserRoles } from '../common/decorators/roles.decorator.js';
import { SKIP_TENANT_CHECK_KEY } from '../common/guards/tenant.guard.js';
import { PrismaService } from '../database/prisma.service.js';

// Decorator to skip tenant check for admin endpoints
const SkipTenantCheck = () => SetMetadata(SKIP_TENANT_CHECK_KEY, true);

interface TenantListItem {
  id: string;
  name: string;
  subdomain: string | null;
  phoneNumber: string | null;
  industryId: string | null;
  industryName: string | null;
  active: boolean;
  createdAt: string;
  updatedAt: string;
  stats: {
    customerCount: number;
    appointmentCount: number;
    callCount: number;
  };
}

interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

/**
 * Admin Tenants Controller
 * Provides admin-specific endpoints for managing tenants across the platform
 */
@ApiTags('Admin - Tenants')
@Controller('admin/tenants')
@UseGuards(JwtAuthGuard)
@SkipTenantCheck()
export class AdminTenantsController {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * List all tenants with filtering and pagination
   */
  @Get()
  @Roles(
    UserRoles.PLATFORM_OWNER,
    UserRoles.PLATFORM_ADMIN,
    UserRoles.ADMIN_OPERATIONS,
    UserRoles.ADMIN_FINANCE,
  )
  @ApiOperation({ summary: 'List all tenants with stats' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'active', required: false, type: Boolean })
  @ApiQuery({ name: 'search', required: false, type: String })
  @ApiQuery({ name: 'industryId', required: false, type: String })
  async findAll(
    @Query('page') pageParam?: string,
    @Query('limit') limitParam?: string,
    @Query('active') activeParam?: string,
    @Query('search') search?: string,
    @Query('industryId') industryId?: string,
  ): Promise<PaginatedResponse<TenantListItem>> {
    const page = parseInt(pageParam || '1', 10);
    const limit = parseInt(limitParam || '20', 10);
    const skip = (page - 1) * limit;

    // Build where clause
    const where: Record<string, unknown> = {};

    if (activeParam !== undefined) {
      where.active = activeParam === 'true';
    }

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { subdomain: { contains: search, mode: 'insensitive' } },
        { phoneNumber: { contains: search } },
      ];
    }

    if (industryId) {
      where.industryId = industryId;
    }

    const [tenants, total] = await Promise.all([
      this.prisma.tenant.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          industry: { select: { name: true } },
          _count: {
            select: {
              customers: true,
              appointments: true,
              calls: true,
            },
          },
        },
      }),
      this.prisma.tenant.count({ where }),
    ]);

    const data: TenantListItem[] = tenants.map((tenant) => ({
      id: tenant.id,
      name: tenant.name,
      subdomain: tenant.subdomain,
      phoneNumber: tenant.phoneNumber,
      industryId: tenant.industryId,
      industryName: tenant.industry?.name || null,
      active: tenant.active,
      createdAt: tenant.createdAt.toISOString(),
      updatedAt: tenant.updatedAt.toISOString(),
      stats: {
        customerCount: tenant._count.customers,
        appointmentCount: tenant._count.appointments,
        callCount: tenant._count.calls,
      },
    }));

    return {
      data,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  /**
   * Get tenant detail
   */
  @Get(':id')
  @Roles(
    UserRoles.PLATFORM_OWNER,
    UserRoles.PLATFORM_ADMIN,
    UserRoles.ADMIN_OPERATIONS,
  )
  @ApiOperation({ summary: 'Get tenant detail' })
  async findOne(@Param('id', ParseUUIDPipe) id: string): Promise<TenantListItem> {
    const tenant = await this.prisma.tenant.findUniqueOrThrow({
      where: { id },
      include: {
        industry: { select: { name: true } },
        _count: {
          select: {
            customers: true,
            appointments: true,
            calls: true,
          },
        },
      },
    });

    return {
      id: tenant.id,
      name: tenant.name,
      subdomain: tenant.subdomain,
      phoneNumber: tenant.phoneNumber,
      industryId: tenant.industryId,
      industryName: tenant.industry?.name || null,
      active: tenant.active,
      createdAt: tenant.createdAt.toISOString(),
      updatedAt: tenant.updatedAt.toISOString(),
      stats: {
        customerCount: tenant._count.customers,
        appointmentCount: tenant._count.appointments,
        callCount: tenant._count.calls,
      },
    };
  }

  /**
   * Suspend a tenant
   */
  @Patch(':id/suspend')
  @Roles(
    UserRoles.PLATFORM_OWNER,
    UserRoles.PLATFORM_ADMIN,
  )
  @ApiOperation({ summary: 'Suspend a tenant' })
  async suspend(@Param('id', ParseUUIDPipe) id: string): Promise<{ success: boolean }> {
    await this.prisma.tenant.update({
      where: { id },
      data: { active: false },
    });
    return { success: true };
  }

  /**
   * Activate a tenant
   */
  @Patch(':id/activate')
  @Roles(
    UserRoles.PLATFORM_OWNER,
    UserRoles.PLATFORM_ADMIN,
  )
  @ApiOperation({ summary: 'Activate a tenant' })
  async activate(@Param('id', ParseUUIDPipe) id: string): Promise<{ success: boolean }> {
    await this.prisma.tenant.update({
      where: { id },
      data: { active: true },
    });
    return { success: true };
  }
}
