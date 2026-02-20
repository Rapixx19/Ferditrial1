import { Injectable, NotFoundException, ConflictException, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service.js';
import {
  CreateServiceDto,
  UpdateServiceDto,
  ServiceResponse,
  ServiceListResponse,
} from './dto/service.dto.js';

@Injectable()
export class ServicesService {
  private readonly logger = new Logger(ServicesService.name);

  constructor(private readonly prisma: PrismaService) {}

  async create(tenantId: string, dto: CreateServiceDto): Promise<ServiceResponse> {
    // Check for duplicate service name within tenant
    const existing = await this.prisma.service.findFirst({
      where: { tenantId, name: dto.name },
    });
    if (existing) {
      throw new ConflictException('Service with this name already exists');
    }

    const service = await this.prisma.service.create({
      data: {
        tenantId,
        name: dto.name,
        description: dto.description || null,
        durationMinutes: dto.durationMinutes,
        price: dto.price ? new Prisma.Decimal(dto.price) : null,
        category: dto.category || null,
        requiresStaff: dto.requiresStaff ?? false,
        bufferBeforeMinutes: dto.bufferBeforeMinutes ?? 0,
        bufferAfterMinutes: dto.bufferAfterMinutes ?? 0,
        active: dto.active ?? true,
        metadata: (dto.metadata || {}) as Prisma.InputJsonValue,
      },
    });

    this.logger.log(`Service created: ${service.id} for tenant ${tenantId}`);
    return this.mapToResponse(service);
  }

  async findAll(
    tenantId: string,
    page = 1,
    limit = 20,
    category?: string,
    activeOnly = true,
    includeDeleted = false,
  ): Promise<ServiceListResponse> {
    const skip = (page - 1) * limit;

    const where: Prisma.ServiceWhereInput = {
      tenantId,
      ...(category && { category }),
      ...(activeOnly && { active: true }),
      // Filter out soft-deleted records unless includeDeleted is true
      ...(!includeDeleted && { deletedAt: null }),
    };

    const [services, total] = await Promise.all([
      this.prisma.service.findMany({
        where,
        skip,
        take: limit,
        orderBy: { name: 'asc' },
      }),
      this.prisma.service.count({ where }),
    ]);

    return {
      data: services.map(this.mapToResponse),
      total,
      page,
      limit,
    };
  }

  async findOne(id: string, tenantId: string, includeDeleted = false): Promise<ServiceResponse> {
    const service = await this.prisma.service.findFirst({
      where: {
        id,
        tenantId,
        ...(!includeDeleted && { deletedAt: null }),
      },
    });

    if (!service) {
      throw new NotFoundException('Service not found');
    }

    return this.mapToResponse(service);
  }

  async findByCategory(
    tenantId: string,
    category: string,
    includeDeleted = false,
  ): Promise<ServiceResponse[]> {
    const services = await this.prisma.service.findMany({
      where: {
        tenantId,
        category,
        active: true,
        ...(!includeDeleted && { deletedAt: null }),
      },
      orderBy: { name: 'asc' },
    });

    return services.map(this.mapToResponse);
  }

  async update(id: string, tenantId: string, dto: UpdateServiceDto): Promise<ServiceResponse> {
    const existing = await this.prisma.service.findFirst({
      where: { id, tenantId },
    });

    if (!existing) {
      throw new NotFoundException('Service not found');
    }

    // Check for duplicate name if name is being changed
    if (dto.name && dto.name !== existing.name) {
      const duplicate = await this.prisma.service.findFirst({
        where: { tenantId, name: dto.name, id: { not: id } },
      });
      if (duplicate) {
        throw new ConflictException('Service with this name already exists');
      }
    }

    const updateData: Prisma.ServiceUpdateInput = {};

    if (dto.name !== undefined) updateData.name = dto.name;
    if (dto.description !== undefined) updateData.description = dto.description;
    if (dto.durationMinutes !== undefined) updateData.durationMinutes = dto.durationMinutes;
    if (dto.price !== undefined) updateData.price = new Prisma.Decimal(dto.price);
    if (dto.category !== undefined) updateData.category = dto.category;
    if (dto.requiresStaff !== undefined) updateData.requiresStaff = dto.requiresStaff;
    if (dto.bufferBeforeMinutes !== undefined)
      updateData.bufferBeforeMinutes = dto.bufferBeforeMinutes;
    if (dto.bufferAfterMinutes !== undefined)
      updateData.bufferAfterMinutes = dto.bufferAfterMinutes;
    if (dto.active !== undefined) updateData.active = dto.active;
    if (dto.metadata !== undefined) updateData.metadata = dto.metadata as Prisma.InputJsonValue;

    const service = await this.prisma.service.update({
      where: { id },
      data: updateData,
    });

    this.logger.log(`Service updated: ${id}`);
    return this.mapToResponse(service);
  }

  async remove(id: string, tenantId: string, deletedBy?: string): Promise<void> {
    const existing = await this.prisma.service.findFirst({
      where: { id, tenantId, deletedAt: null },
    });

    if (!existing) {
      throw new NotFoundException('Service not found');
    }

    // Soft delete instead of hard delete
    await this.prisma.service.update({
      where: { id },
      data: {
        deletedAt: new Date(),
        deletedBy: deletedBy || null,
      },
    });

    this.logger.log(`Service soft-deleted: ${id}`);
  }

  async restore(id: string, tenantId: string): Promise<ServiceResponse> {
    const existing = await this.prisma.service.findFirst({
      where: { id, tenantId, deletedAt: { not: null } },
    });

    if (!existing) {
      throw new NotFoundException('Deleted service not found');
    }

    const service = await this.prisma.service.update({
      where: { id },
      data: {
        deletedAt: null,
        deletedBy: null,
      },
    });

    this.logger.log(`Service restored: ${id}`);

    return this.mapToResponse(service);
  }

  async findAllIncludingDeleted(
    tenantId: string,
    page = 1,
    limit = 20,
  ): Promise<ServiceListResponse> {
    return this.findAll(tenantId, page, limit, undefined, false, true);
  }

  async createBulk(tenantId: string, dtos: CreateServiceDto[]): Promise<ServiceResponse[]> {
    const items = await Promise.all(dtos.map((dto) => this.create(tenantId, dto)));
    return items;
  }

  async removeBulk(ids: string[], tenantId: string, deletedBy?: string): Promise<void> {
    // Soft delete instead of hard delete
    await this.prisma.service.updateMany({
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
    this.logger.log(`Bulk soft-deleted ${ids.length} services for tenant ${tenantId}`);
  }

  private mapToResponse(service: {
    id: string;
    tenantId: string;
    name: string;
    description: string | null;
    durationMinutes: number;
    price: Prisma.Decimal | null;
    category: string | null;
    requiresStaff: boolean;
    bufferBeforeMinutes: number;
    bufferAfterMinutes: number;
    active: boolean;
    metadata: unknown;
    createdAt: Date;
    updatedAt: Date;
  }): ServiceResponse {
    return {
      id: service.id,
      tenantId: service.tenantId,
      name: service.name,
      description: service.description,
      durationMinutes: service.durationMinutes,
      price: service.price ? Number(service.price) : null,
      category: service.category,
      requiresStaff: service.requiresStaff,
      bufferBeforeMinutes: service.bufferBeforeMinutes,
      bufferAfterMinutes: service.bufferAfterMinutes,
      active: service.active,
      metadata: service.metadata as Record<string, unknown>,
      createdAt: service.createdAt,
      updatedAt: service.updatedAt,
    };
  }
}
