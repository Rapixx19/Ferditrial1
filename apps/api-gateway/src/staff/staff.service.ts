import { Injectable, NotFoundException, ConflictException, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service.js';
import {
  CreateStaffDto,
  UpdateStaffDto,
  StaffResponse,
  StaffListResponse,
} from './dto/staff.dto.js';

@Injectable()
export class StaffService {
  private readonly logger = new Logger(StaffService.name);

  constructor(private readonly prisma: PrismaService) {}

  async create(tenantId: string, dto: CreateStaffDto): Promise<StaffResponse> {
    // Check for duplicate email within tenant
    if (dto.email) {
      const existingByEmail = await this.prisma.staff.findFirst({
        where: { tenantId, email: dto.email },
      });
      if (existingByEmail) {
        throw new ConflictException('Staff member with this email already exists');
      }
    }

    // Validate location belongs to tenant
    if (dto.locationId) {
      const location = await this.prisma.location.findFirst({
        where: { id: dto.locationId, tenantId },
      });
      if (!location) {
        throw new NotFoundException('Location not found');
      }
    }

    // Validate user exists and belongs to tenant
    if (dto.userId) {
      const user = await this.prisma.user.findFirst({
        where: { id: dto.userId, tenantId },
      });
      if (!user) {
        throw new NotFoundException('User not found');
      }
      // Check if user is already linked to staff
      const existingStaff = await this.prisma.staff.findFirst({
        where: { userId: dto.userId },
      });
      if (existingStaff) {
        throw new ConflictException('User is already linked to another staff member');
      }
    }

    const staff = await this.prisma.staff.create({
      data: {
        tenantId,
        locationId: dto.locationId || null,
        userId: dto.userId || null,
        name: dto.name,
        role: dto.role || null,
        email: dto.email || null,
        phone: dto.phone || null,
        specialties: dto.specialties || [],
        availabilityRules: (dto.availabilityRules || {}) as Prisma.InputJsonValue,
        active: dto.active ?? true,
      },
    });

    this.logger.log(`Staff created: ${staff.id} for tenant ${tenantId}`);
    return this.mapToResponse(staff);
  }

  async findAll(
    tenantId: string,
    page = 1,
    limit = 20,
    locationId?: string,
    activeOnly = true,
    includeDeleted = false,
  ): Promise<StaffListResponse> {
    const skip = (page - 1) * limit;

    const where: Prisma.StaffWhereInput = {
      tenantId,
      ...(locationId && { locationId }),
      ...(activeOnly && { active: true }),
      // Filter out soft-deleted records unless includeDeleted is true
      ...(!includeDeleted && { deletedAt: null }),
    };

    const [staff, total] = await Promise.all([
      this.prisma.staff.findMany({
        where,
        skip,
        take: limit,
        orderBy: { name: 'asc' },
      }),
      this.prisma.staff.count({ where }),
    ]);

    return {
      data: staff.map(this.mapToResponse),
      total,
      page,
      limit,
    };
  }

  async findOne(id: string, tenantId: string, includeDeleted = false): Promise<StaffResponse> {
    const staff = await this.prisma.staff.findFirst({
      where: {
        id,
        tenantId,
        ...(!includeDeleted && { deletedAt: null }),
      },
    });

    if (!staff) {
      throw new NotFoundException('Staff member not found');
    }

    return this.mapToResponse(staff);
  }

  async findBySpecialty(
    tenantId: string,
    specialty: string,
    includeDeleted = false,
  ): Promise<StaffResponse[]> {
    const staff = await this.prisma.staff.findMany({
      where: {
        tenantId,
        active: true,
        specialties: { has: specialty },
        ...(!includeDeleted && { deletedAt: null }),
      },
      orderBy: { name: 'asc' },
    });

    return staff.map(this.mapToResponse);
  }

  async getAvailability(
    id: string,
    tenantId: string,
    date: string,
  ): Promise<{ available: boolean; slots: Array<{ start: string; end: string }> }> {
    const staff = await this.prisma.staff.findFirst({
      where: { id, tenantId, active: true },
    });

    if (!staff) {
      throw new NotFoundException('Staff member not found');
    }

    // Get existing appointments for this staff on the date
    const startOfDay = new Date(date);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(date);
    endOfDay.setHours(23, 59, 59, 999);

    const appointments = await this.prisma.appointment.findMany({
      where: {
        staffId: id,
        startTime: { gte: startOfDay, lte: endOfDay },
        status: { notIn: ['cancelled', 'no_show'] },
      },
      orderBy: { startTime: 'asc' },
    });

    // Parse availability rules
    const rules = (staff.availabilityRules as Record<string, unknown>) || {};
    const dayOfWeek = startOfDay.toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase();
    const dayRules = rules[dayOfWeek] as
      | { start?: string; end?: string; closed?: boolean }
      | undefined;

    if (!dayRules || dayRules.closed) {
      return { available: false, slots: [] };
    }

    const workStart = dayRules.start || '09:00';
    const workEnd = dayRules.end || '17:00';

    // Generate available slots (30 min increments)
    const slots: Array<{ start: string; end: string }> = [];
    const [startHour, startMin] = workStart.split(':').map(Number);
    const [endHour, endMin] = workEnd.split(':').map(Number);

    let currentTime = startHour * 60 + startMin;
    const endTime = endHour * 60 + endMin;

    while (currentTime + 30 <= endTime) {
      const slotStart = new Date(startOfDay);
      slotStart.setHours(Math.floor(currentTime / 60), currentTime % 60);
      const slotEnd = new Date(slotStart);
      slotEnd.setMinutes(slotEnd.getMinutes() + 30);

      // Check if slot overlaps with any appointment
      const hasOverlap = appointments.some((apt) => {
        return slotStart < apt.endTime && slotEnd > apt.startTime;
      });

      if (!hasOverlap) {
        slots.push({
          start: slotStart.toISOString(),
          end: slotEnd.toISOString(),
        });
      }

      currentTime += 30;
    }

    return { available: slots.length > 0, slots };
  }

  async update(id: string, tenantId: string, dto: UpdateStaffDto): Promise<StaffResponse> {
    const existing = await this.prisma.staff.findFirst({
      where: { id, tenantId },
    });

    if (!existing) {
      throw new NotFoundException('Staff member not found');
    }

    // Check for duplicate email
    if (dto.email && dto.email !== existing.email) {
      const duplicate = await this.prisma.staff.findFirst({
        where: { tenantId, email: dto.email, id: { not: id } },
      });
      if (duplicate) {
        throw new ConflictException('Staff member with this email already exists');
      }
    }

    // Validate location
    if (dto.locationId) {
      const location = await this.prisma.location.findFirst({
        where: { id: dto.locationId, tenantId },
      });
      if (!location) {
        throw new NotFoundException('Location not found');
      }
    }

    // Validate user
    if (dto.userId) {
      const user = await this.prisma.user.findFirst({
        where: { id: dto.userId, tenantId },
      });
      if (!user) {
        throw new NotFoundException('User not found');
      }
      const existingStaff = await this.prisma.staff.findFirst({
        where: { userId: dto.userId, id: { not: id } },
      });
      if (existingStaff) {
        throw new ConflictException('User is already linked to another staff member');
      }
    }

    const updateData: Prisma.StaffUpdateInput = {};

    if (dto.name !== undefined) updateData.name = dto.name;
    if (dto.locationId !== undefined) {
      updateData.location = dto.locationId
        ? { connect: { id: dto.locationId } }
        : { disconnect: true };
    }
    if (dto.userId !== undefined) {
      updateData.user = dto.userId ? { connect: { id: dto.userId } } : { disconnect: true };
    }
    if (dto.role !== undefined) updateData.role = dto.role;
    if (dto.email !== undefined) updateData.email = dto.email;
    if (dto.phone !== undefined) updateData.phone = dto.phone;
    if (dto.specialties !== undefined) updateData.specialties = dto.specialties;
    if (dto.availabilityRules !== undefined)
      updateData.availabilityRules = dto.availabilityRules as Prisma.InputJsonValue;
    if (dto.active !== undefined) updateData.active = dto.active;

    const staff = await this.prisma.staff.update({
      where: { id },
      data: updateData,
    });

    this.logger.log(`Staff updated: ${id}`);
    return this.mapToResponse(staff);
  }

  async remove(id: string, tenantId: string, deletedBy?: string): Promise<void> {
    const existing = await this.prisma.staff.findFirst({
      where: { id, tenantId, deletedAt: null },
    });

    if (!existing) {
      throw new NotFoundException('Staff member not found');
    }

    // Soft delete instead of hard delete
    await this.prisma.staff.update({
      where: { id },
      data: {
        deletedAt: new Date(),
        deletedBy: deletedBy || null,
      },
    });

    this.logger.log(`Staff soft-deleted: ${id}`);
  }

  async restore(id: string, tenantId: string): Promise<StaffResponse> {
    const existing = await this.prisma.staff.findFirst({
      where: { id, tenantId, deletedAt: { not: null } },
    });

    if (!existing) {
      throw new NotFoundException('Deleted staff member not found');
    }

    const staff = await this.prisma.staff.update({
      where: { id },
      data: {
        deletedAt: null,
        deletedBy: null,
      },
    });

    this.logger.log(`Staff restored: ${id}`);

    return this.mapToResponse(staff);
  }

  async findAllIncludingDeleted(
    tenantId: string,
    page = 1,
    limit = 20,
  ): Promise<StaffListResponse> {
    return this.findAll(tenantId, page, limit, undefined, false, true);
  }

  async createBulk(tenantId: string, dtos: CreateStaffDto[]): Promise<StaffResponse[]> {
    const items = await Promise.all(dtos.map((dto) => this.create(tenantId, dto)));
    return items;
  }

  async removeBulk(ids: string[], tenantId: string, deletedBy?: string): Promise<void> {
    // Soft delete instead of hard delete
    await this.prisma.staff.updateMany({
      where: {
        id: { in: ids },
        tenantId,
        deletedAt: null,
      },
      data: {
        deletedAt: new Date(),
        deletedBy: deletedBy || null,
      },
    });
    this.logger.log(`Bulk soft-deleted ${ids.length} staff members for tenant ${tenantId}`);
  }

  private mapToResponse(staff: {
    id: string;
    tenantId: string;
    locationId: string | null;
    userId: string | null;
    name: string;
    role: string | null;
    email: string | null;
    phone: string | null;
    specialties: string[];
    availabilityRules: unknown;
    active: boolean;
    createdAt: Date;
    updatedAt: Date;
  }): StaffResponse {
    return {
      id: staff.id,
      tenantId: staff.tenantId,
      locationId: staff.locationId,
      userId: staff.userId,
      name: staff.name,
      role: staff.role,
      email: staff.email,
      phone: staff.phone,
      specialties: staff.specialties,
      availabilityRules: staff.availabilityRules as Record<string, unknown>,
      active: staff.active,
      createdAt: staff.createdAt,
      updatedAt: staff.updatedAt,
    };
  }
}
