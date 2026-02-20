import { Injectable, NotFoundException, ConflictException, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service.js';
import {
  CreateLocationDto,
  UpdateLocationDto,
  LocationResponse,
  LocationListResponse,
} from './dto/location.dto.js';

@Injectable()
export class LocationsService {
  private readonly logger = new Logger(LocationsService.name);

  constructor(private readonly prisma: PrismaService) {}

  async create(tenantId: string, dto: CreateLocationDto): Promise<LocationResponse> {
    // Check for duplicate phone number within tenant
    if (dto.phoneNumber) {
      const existingByPhone = await this.prisma.location.findFirst({
        where: { tenantId, phoneNumber: dto.phoneNumber },
      });
      if (existingByPhone) {
        throw new ConflictException('Location with this phone number already exists');
      }
    }

    const location = await this.prisma.location.create({
      data: {
        tenantId,
        name: dto.name,
        address: dto.address || null,
        phoneNumber: dto.phoneNumber || null,
        timezone: dto.timezone || null,
        settings: (dto.settings || {}) as Prisma.InputJsonValue,
        active: dto.active ?? true,
      },
    });

    this.logger.log(`Location created: ${location.id} for tenant ${tenantId}`);
    return this.mapToResponse(location);
  }

  async findAll(
    tenantId: string,
    page = 1,
    limit = 20,
    activeOnly = true,
    includeDeleted = false,
  ): Promise<LocationListResponse> {
    const skip = (page - 1) * limit;

    const where: Prisma.LocationWhereInput = {
      tenantId,
      ...(activeOnly && { active: true }),
      // Filter out soft-deleted records unless includeDeleted is true
      ...(!includeDeleted && { deletedAt: null }),
    };

    const [locations, total] = await Promise.all([
      this.prisma.location.findMany({
        where,
        skip,
        take: limit,
        orderBy: { name: 'asc' },
      }),
      this.prisma.location.count({ where }),
    ]);

    return {
      data: locations.map(this.mapToResponse),
      total,
      page,
      limit,
    };
  }

  async findOne(id: string, tenantId: string, includeDeleted = false): Promise<LocationResponse> {
    const location = await this.prisma.location.findFirst({
      where: {
        id,
        tenantId,
        ...(!includeDeleted && { deletedAt: null }),
      },
    });

    if (!location) {
      throw new NotFoundException('Location not found');
    }

    return this.mapToResponse(location);
  }

  async findByPhone(phoneNumber: string): Promise<LocationResponse | null> {
    const location = await this.prisma.location.findFirst({
      where: { phoneNumber },
    });

    return location ? this.mapToResponse(location) : null;
  }

  async update(id: string, tenantId: string, dto: UpdateLocationDto): Promise<LocationResponse> {
    const existing = await this.prisma.location.findFirst({
      where: { id, tenantId },
    });

    if (!existing) {
      throw new NotFoundException('Location not found');
    }

    // Check for duplicate phone number within tenant
    if (dto.phoneNumber && dto.phoneNumber !== existing.phoneNumber) {
      const duplicate = await this.prisma.location.findFirst({
        where: { tenantId, phoneNumber: dto.phoneNumber },
      });
      if (duplicate && duplicate.id !== id) {
        throw new ConflictException('Location with this phone number already exists');
      }
    }

    const updateData: Prisma.LocationUpdateInput = {};

    if (dto.name !== undefined) updateData.name = dto.name;
    if (dto.address !== undefined) updateData.address = dto.address;
    if (dto.phoneNumber !== undefined) updateData.phoneNumber = dto.phoneNumber;
    if (dto.timezone !== undefined) updateData.timezone = dto.timezone;
    if (dto.settings !== undefined) updateData.settings = dto.settings as Prisma.InputJsonValue;
    if (dto.active !== undefined) updateData.active = dto.active;

    const location = await this.prisma.location.update({
      where: { id },
      data: updateData,
    });

    this.logger.log(`Location updated: ${id}`);
    return this.mapToResponse(location);
  }

  async remove(id: string, tenantId: string, deletedBy?: string): Promise<void> {
    const existing = await this.prisma.location.findFirst({
      where: { id, tenantId, deletedAt: null },
    });

    if (!existing) {
      throw new NotFoundException('Location not found');
    }

    // Soft delete instead of hard delete
    await this.prisma.location.update({
      where: { id },
      data: {
        deletedAt: new Date(),
        deletedBy: deletedBy || null,
      },
    });

    this.logger.log(`Location soft-deleted: ${id}`);
  }

  async restore(id: string, tenantId: string): Promise<LocationResponse> {
    const existing = await this.prisma.location.findFirst({
      where: { id, tenantId, deletedAt: { not: null } },
    });

    if (!existing) {
      throw new NotFoundException('Deleted location not found');
    }

    const location = await this.prisma.location.update({
      where: { id },
      data: {
        deletedAt: null,
        deletedBy: null,
      },
    });

    this.logger.log(`Location restored: ${id}`);

    return this.mapToResponse(location);
  }

  async findAllIncludingDeleted(
    tenantId: string,
    page = 1,
    limit = 20,
  ): Promise<LocationListResponse> {
    return this.findAll(tenantId, page, limit, false, true);
  }

  private mapToResponse(location: {
    id: string;
    tenantId: string;
    name: string;
    address: string | null;
    phoneNumber: string | null;
    timezone: string | null;
    settings: unknown;
    active: boolean;
    createdAt: Date;
    updatedAt: Date;
  }): LocationResponse {
    return {
      id: location.id,
      tenantId: location.tenantId,
      name: location.name,
      address: location.address,
      phoneNumber: location.phoneNumber,
      timezone: location.timezone,
      settings: location.settings as Record<string, unknown>,
      active: location.active,
      createdAt: location.createdAt,
      updatedAt: location.updatedAt,
    };
  }
}
