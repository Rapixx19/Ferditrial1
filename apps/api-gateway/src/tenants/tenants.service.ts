import 'reflect-metadata';
import { Injectable, NotFoundException, ConflictException, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service.js';
import {
  CreateTenantDto,
  UpdateTenantDto,
  TenantResponse,
  TenantListResponse,
} from './dto/tenant.dto.js';

@Injectable()
export class TenantsService {
  private readonly logger = new Logger(TenantsService.name);

  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateTenantDto): Promise<TenantResponse> {
    // Check for duplicate subdomain
    if (dto.subdomain) {
      const existing = await this.prisma.tenant.findUnique({
        where: { subdomain: dto.subdomain },
      });
      if (existing) {
        throw new ConflictException('Subdomain already exists');
      }
    }

    // Check for duplicate phone number
    if (dto.phoneNumber) {
      const existing = await this.prisma.tenant.findUnique({
        where: { phoneNumber: dto.phoneNumber },
      });
      if (existing) {
        throw new ConflictException('Phone number already in use');
      }
    }

    // Check for duplicate WhatsApp number
    if (dto.whatsappNumber) {
      const existing = await this.prisma.tenant.findUnique({
        where: { whatsappNumber: dto.whatsappNumber },
      });
      if (existing) {
        throw new ConflictException('WhatsApp number already in use');
      }
    }

    const tenant = await this.prisma.tenant.create({
      data: {
        name: dto.name,
        subdomain: dto.subdomain || null,
        industryId: dto.industryId || null,
        phoneNumber: dto.phoneNumber || null,
        whatsappNumber: dto.whatsappNumber || null,
        settings: (dto.settings || {}) as Prisma.InputJsonValue,
      },
    });

    this.logger.log(`Tenant created: ${tenant.name} (${tenant.id})`);

    return this.mapToResponse(tenant);
  }

  async findAll(page = 1, limit = 20, activeOnly = true): Promise<TenantListResponse> {
    const skip = (page - 1) * limit;

    const where = activeOnly ? { active: true } : {};

    const [tenants, total] = await Promise.all([
      this.prisma.tenant.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.tenant.count({ where }),
    ]);

    return {
      data: tenants.map(this.mapToResponse),
      total,
      page,
      limit,
    };
  }

  async findOne(id: string): Promise<TenantResponse> {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id },
    });

    if (!tenant) {
      throw new NotFoundException('Tenant not found');
    }

    return this.mapToResponse(tenant);
  }

  async findBySubdomain(subdomain: string): Promise<TenantResponse> {
    const tenant = await this.prisma.tenant.findUnique({
      where: { subdomain },
    });

    if (!tenant) {
      throw new NotFoundException('Tenant not found');
    }

    return this.mapToResponse(tenant);
  }

  async findByPhoneNumber(phoneNumber: string): Promise<TenantResponse> {
    const tenant = await this.prisma.tenant.findUnique({
      where: { phoneNumber },
    });

    if (!tenant) {
      throw new NotFoundException('Tenant not found');
    }

    return this.mapToResponse(tenant);
  }

  async update(id: string, dto: UpdateTenantDto): Promise<TenantResponse> {
    // Check tenant exists
    const existing = await this.prisma.tenant.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new NotFoundException('Tenant not found');
    }

    // Check for duplicate subdomain (if changing)
    if (dto.subdomain && dto.subdomain !== existing.subdomain) {
      const duplicate = await this.prisma.tenant.findUnique({
        where: { subdomain: dto.subdomain },
      });
      if (duplicate) {
        throw new ConflictException('Subdomain already exists');
      }
    }

    // Check for duplicate phone number (if changing)
    if (dto.phoneNumber && dto.phoneNumber !== existing.phoneNumber) {
      const duplicate = await this.prisma.tenant.findUnique({
        where: { phoneNumber: dto.phoneNumber },
      });
      if (duplicate) {
        throw new ConflictException('Phone number already in use');
      }
    }

    // Check for duplicate WhatsApp number (if changing)
    if (dto.whatsappNumber && dto.whatsappNumber !== existing.whatsappNumber) {
      const duplicate = await this.prisma.tenant.findUnique({
        where: { whatsappNumber: dto.whatsappNumber },
      });
      if (duplicate) {
        throw new ConflictException('WhatsApp number already in use');
      }
    }

    const updateData: Prisma.TenantUpdateInput = {};

    if (dto.name !== undefined) updateData.name = dto.name;
    if (dto.subdomain !== undefined) updateData.subdomain = dto.subdomain;
    if (dto.phoneNumber !== undefined) updateData.phoneNumber = dto.phoneNumber;
    if (dto.whatsappNumber !== undefined) updateData.whatsappNumber = dto.whatsappNumber;
    if (dto.active !== undefined) updateData.active = dto.active;
    if (dto.settings !== undefined) updateData.settings = dto.settings as Prisma.InputJsonValue;
    if (dto.industryId !== undefined) {
      updateData.industry = dto.industryId
        ? { connect: { id: dto.industryId } }
        : { disconnect: true };
    }

    const tenant = await this.prisma.tenant.update({
      where: { id },
      data: updateData,
    });

    this.logger.log(`Tenant updated: ${tenant.name} (${tenant.id})`);

    return this.mapToResponse(tenant);
  }

  async remove(id: string): Promise<void> {
    const existing = await this.prisma.tenant.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new NotFoundException('Tenant not found');
    }

    // Soft delete by setting active to false
    await this.prisma.tenant.update({
      where: { id },
      data: { active: false },
    });

    this.logger.log(`Tenant deactivated: ${existing.name} (${id})`);
  }

  async hardDelete(id: string): Promise<void> {
    const existing = await this.prisma.tenant.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new NotFoundException('Tenant not found');
    }

    // Hard delete - cascades to related records
    await this.prisma.tenant.delete({
      where: { id },
    });

    this.logger.log(`Tenant permanently deleted: ${existing.name} (${id})`);
  }

  private mapToResponse(tenant: {
    id: string;
    name: string;
    subdomain: string | null;
    industryId: string | null;
    phoneNumber: string | null;
    whatsappNumber: string | null;
    settings: unknown;
    active: boolean;
    createdAt: Date;
    updatedAt: Date;
  }): TenantResponse {
    return {
      id: tenant.id,
      name: tenant.name,
      subdomain: tenant.subdomain,
      industryId: tenant.industryId,
      phoneNumber: tenant.phoneNumber,
      whatsappNumber: tenant.whatsappNumber,
      settings: tenant.settings as Record<string, unknown>,
      active: tenant.active,
      createdAt: tenant.createdAt,
      updatedAt: tenant.updatedAt,
    };
  }
}
