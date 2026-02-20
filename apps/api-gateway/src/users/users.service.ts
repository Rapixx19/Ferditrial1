import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../database/prisma.service.js';
import {
  CreateUserDto,
  UpdateUserDto,
  UserResponse,
  UserListResponse,
  USER_ROLES,
  PLATFORM_ROLES,
  TENANT_ROLES,
  isPlatformRole,
  isTenantRole,
  normalizeRole,
} from './dto/user.dto.js';

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(private readonly prisma: PrismaService) {}

  async create(
    tenantId: string | null,
    dto: CreateUserDto,
    assignedBy?: string,
  ): Promise<UserResponse> {
    // Normalize role (handle legacy role names)
    const role = normalizeRole(dto.role);

    // Validate role
    if (!(USER_ROLES as readonly string[]).includes(role as (typeof USER_ROLES)[number])) {
      throw new BadRequestException(
        `Invalid role: ${dto.role}. Valid roles: ${USER_ROLES.join(', ')}`,
      );
    }

    // Validate tenant requirement based on role type
    if (isTenantRole(role) && !tenantId) {
      throw new BadRequestException(
        `Tenant ID is required for tenant role: ${role}. Tenant roles: ${TENANT_ROLES.join(', ')}`,
      );
    }

    if (isPlatformRole(role) && tenantId) {
      this.logger.warn(
        `Platform role ${role} assigned with tenantId ${tenantId}. TenantId will be ignored.`,
      );
    }

    // Check for duplicate email
    const existing = await this.prisma.user.findUnique({
      where: { email: dto.email.toLowerCase() },
    });
    if (existing) {
      throw new ConflictException('User with this email already exists');
    }

    // Hash password
    const passwordHash = await bcrypt.hash(dto.password, 12);
    const now = new Date();

    const user = await this.prisma.user.create({
      data: {
        email: dto.email.toLowerCase(),
        passwordHash,
        role,
        tenantId: isPlatformRole(role) ? null : tenantId,
        name: dto.name || null,
        active: dto.active ?? true,
        roleAssignedAt: now,
        roleAssignedBy: assignedBy || null,
      },
    });

    this.logger.log(
      `User created: ${user.id} with role ${role}${tenantId ? ` for tenant ${tenantId}` : ' (platform-level)'}`,
    );
    return this.mapToResponse(user);
  }

  /**
   * Create a platform-level user (admin roles)
   * Only platform_owner or admin_operations can create platform users
   */
  async createPlatformUser(dto: CreateUserDto, assignedBy?: string): Promise<UserResponse> {
    const role = normalizeRole(dto.role);

    if (!isPlatformRole(role)) {
      throw new BadRequestException(
        `Invalid platform role: ${dto.role}. Valid platform roles: ${PLATFORM_ROLES.join(', ')}`,
      );
    }

    return this.create(null, { ...dto, role }, assignedBy);
  }

  async findAll(
    tenantId: string,
    page = 1,
    limit = 20,
    role?: string,
    activeOnly = false,
  ): Promise<UserListResponse> {
    const skip = (page - 1) * limit;

    const where: Prisma.UserWhereInput = {
      tenantId,
      ...(role && { role }),
      ...(activeOnly && { active: true }),
    };

    const [users, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.user.count({ where }),
    ]);

    return {
      data: users.map(this.mapToResponse),
      total,
      page,
      limit,
    };
  }

  async findOne(id: string, tenantId: string): Promise<UserResponse> {
    const user = await this.prisma.user.findFirst({
      where: { id, tenantId },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return this.mapToResponse(user);
  }

  async findByEmail(email: string): Promise<UserResponse | null> {
    const user = await this.prisma.user.findUnique({
      where: { email },
    });

    return user ? this.mapToResponse(user) : null;
  }

  async update(
    id: string,
    tenantId: string | null,
    dto: UpdateUserDto,
    updatedBy?: string,
  ): Promise<UserResponse> {
    // For platform users (tenantId = null), we need a different query
    const existing = tenantId
      ? await this.prisma.user.findFirst({ where: { id, tenantId } })
      : await this.prisma.user.findFirst({ where: { id, tenantId: null } });

    if (!existing) {
      throw new NotFoundException('User not found');
    }

    // Validate and normalize role if provided
    let newRole: string | undefined;
    if (dto.role) {
      newRole = normalizeRole(dto.role);
      if (!(USER_ROLES as readonly string[]).includes(newRole as (typeof USER_ROLES)[number])) {
        throw new BadRequestException(`Invalid role: ${dto.role}. Valid roles: ${USER_ROLES.join(', ')}`);
      }

      // Prevent changing between platform and tenant roles without proper tenant handling
      if (isPlatformRole(newRole) && existing.tenantId) {
        this.logger.warn(
          `Changing user ${id} from tenant role to platform role. Removing tenant association.`,
        );
      }
      if (isTenantRole(newRole) && !existing.tenantId && !tenantId) {
        throw new BadRequestException(
          `Cannot assign tenant role ${newRole} to user without tenant. Assign a tenant first.`,
        );
      }
    }

    // Check for duplicate email if being changed
    if (dto.email && dto.email.toLowerCase() !== existing.email.toLowerCase()) {
      const duplicate = await this.prisma.user.findUnique({
        where: { email: dto.email.toLowerCase() },
      });
      if (duplicate) {
        throw new ConflictException('User with this email already exists');
      }
    }

    const updateData: Prisma.UserUpdateInput = {};

    if (dto.email !== undefined) updateData.email = dto.email.toLowerCase();
    if (dto.password !== undefined) updateData.passwordHash = await bcrypt.hash(dto.password, 12);
    if (newRole !== undefined) {
      updateData.role = newRole;
      updateData.roleAssignedAt = new Date();
      updateData.roleAssignedBy = updatedBy || null;
      // Clear tenant if becoming a platform role
      if (isPlatformRole(newRole)) {
        updateData.tenant = { disconnect: true };
      }
    }
    if (dto.name !== undefined) updateData.name = dto.name;
    if (dto.active !== undefined) updateData.active = dto.active;

    const user = await this.prisma.user.update({
      where: { id },
      data: updateData,
    });

    this.logger.log(`User updated: ${id}${newRole ? ` (role changed to ${newRole})` : ''}`);
    return this.mapToResponse(user);
  }

  async updateLastLogin(id: string): Promise<void> {
    await this.prisma.user.update({
      where: { id },
      data: { lastLogin: new Date() },
    });
  }

  async deactivate(id: string, tenantId: string): Promise<UserResponse> {
    const existing = await this.prisma.user.findFirst({
      where: { id, tenantId },
    });

    if (!existing) {
      throw new NotFoundException('User not found');
    }

    const user = await this.prisma.user.update({
      where: { id },
      data: { active: false },
    });

    this.logger.log(`User deactivated: ${id}`);
    return this.mapToResponse(user);
  }

  async activate(id: string, tenantId: string): Promise<UserResponse> {
    const existing = await this.prisma.user.findFirst({
      where: { id, tenantId },
    });

    if (!existing) {
      throw new NotFoundException('User not found');
    }

    const user = await this.prisma.user.update({
      where: { id },
      data: { active: true },
    });

    this.logger.log(`User activated: ${id}`);
    return this.mapToResponse(user);
  }

  async remove(id: string, tenantId: string): Promise<void> {
    const existing = await this.prisma.user.findFirst({
      where: { id, tenantId },
    });

    if (!existing) {
      throw new NotFoundException('User not found');
    }

    // Check if user has linked staff
    const linkedStaff = await this.prisma.staff.findFirst({
      where: { userId: id },
    });

    if (linkedStaff) {
      // Unlink staff before deleting
      await this.prisma.staff.update({
        where: { id: linkedStaff.id },
        data: { userId: null },
      });
    }

    await this.prisma.user.delete({
      where: { id },
    });

    this.logger.log(`User deleted: ${id}`);
  }

  async getAvailableRoles(): Promise<{
    platformRoles: readonly string[];
    tenantRoles: readonly string[];
    allRoles: readonly string[];
  }> {
    return {
      platformRoles: PLATFORM_ROLES,
      tenantRoles: TENANT_ROLES,
      allRoles: USER_ROLES,
    };
  }

  /**
   * Find all platform-level users (admins)
   */
  async findAllPlatformUsers(
    page = 1,
    limit = 20,
    role?: string,
    activeOnly = false,
  ): Promise<UserListResponse> {
    const skip = (page - 1) * limit;

    const where: Prisma.UserWhereInput = {
      tenantId: null,
      role: role ? normalizeRole(role) : { in: [...PLATFORM_ROLES] },
      ...(activeOnly && { active: true }),
    };

    const [users, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.user.count({ where }),
    ]);

    return {
      data: users.map(this.mapToResponse),
      total,
      page,
      limit,
    };
  }

  private mapToResponse(user: {
    id: string;
    email: string;
    role: string;
    tenantId: string | null;
    name: string | null;
    active: boolean;
    lastLogin: Date | null;
    createdAt: Date;
    updatedAt: Date;
  }): UserResponse {
    return {
      id: user.id,
      email: user.email,
      role: user.role,
      tenantId: user.tenantId,
      name: user.name,
      active: user.active,
      lastLogin: user.lastLogin,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }
}
