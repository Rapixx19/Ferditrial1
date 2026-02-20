import { Injectable, NotFoundException, ConflictException, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service.js';
import {
  CreateIndustryDto,
  UpdateIndustryDto,
  IndustryResponse,
  IndustryListResponse,
} from './dto/industry.dto.js';

@Injectable()
export class IndustriesService {
  private readonly logger = new Logger(IndustriesService.name);

  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateIndustryDto): Promise<IndustryResponse> {
    // Check for duplicate code
    const existing = await this.prisma.industry.findUnique({
      where: { code: dto.code },
    });
    if (existing) {
      throw new ConflictException('Industry with this code already exists');
    }

    const industry = await this.prisma.industry.create({
      data: {
        name: dto.name,
        code: dto.code,
        defaultSettings: (dto.defaultSettings || {}) as Prisma.InputJsonValue,
        callFlowConfig: (dto.callFlowConfig || {}) as Prisma.InputJsonValue,
        complianceRules: (dto.complianceRules || {}) as Prisma.InputJsonValue,
        terminology: (dto.terminology || {}) as Prisma.InputJsonValue,
        active: dto.active ?? true,
      },
    });

    this.logger.log(`Industry created: ${industry.id} (${industry.code})`);
    return this.mapToResponse(industry);
  }

  async findAll(page = 1, limit = 20, activeOnly = true): Promise<IndustryListResponse> {
    const skip = (page - 1) * limit;

    const where: Prisma.IndustryWhereInput = {
      ...(activeOnly && { active: true }),
    };

    const [industries, total] = await Promise.all([
      this.prisma.industry.findMany({
        where,
        skip,
        take: limit,
        orderBy: { name: 'asc' },
      }),
      this.prisma.industry.count({ where }),
    ]);

    return {
      data: industries.map(this.mapToResponse),
      total,
      page,
      limit,
    };
  }

  async findOne(id: string): Promise<IndustryResponse> {
    const industry = await this.prisma.industry.findUnique({
      where: { id },
    });

    if (!industry) {
      throw new NotFoundException('Industry not found');
    }

    return this.mapToResponse(industry);
  }

  async findByCode(code: string): Promise<IndustryResponse> {
    const industry = await this.prisma.industry.findUnique({
      where: { code },
    });

    if (!industry) {
      throw new NotFoundException('Industry not found');
    }

    return this.mapToResponse(industry);
  }

  async update(id: string, dto: UpdateIndustryDto): Promise<IndustryResponse> {
    const existing = await this.prisma.industry.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new NotFoundException('Industry not found');
    }

    // Check for duplicate code
    if (dto.code && dto.code !== existing.code) {
      const duplicate = await this.prisma.industry.findUnique({
        where: { code: dto.code },
      });
      if (duplicate) {
        throw new ConflictException('Industry with this code already exists');
      }
    }

    const updateData: Prisma.IndustryUpdateInput = {};

    if (dto.name !== undefined) updateData.name = dto.name;
    if (dto.code !== undefined) updateData.code = dto.code;
    if (dto.defaultSettings !== undefined)
      updateData.defaultSettings = dto.defaultSettings as Prisma.InputJsonValue;
    if (dto.callFlowConfig !== undefined)
      updateData.callFlowConfig = dto.callFlowConfig as Prisma.InputJsonValue;
    if (dto.complianceRules !== undefined)
      updateData.complianceRules = dto.complianceRules as Prisma.InputJsonValue;
    if (dto.terminology !== undefined)
      updateData.terminology = dto.terminology as Prisma.InputJsonValue;
    if (dto.active !== undefined) updateData.active = dto.active;

    const industry = await this.prisma.industry.update({
      where: { id },
      data: updateData,
    });

    this.logger.log(`Industry updated: ${id}`);
    return this.mapToResponse(industry);
  }

  async remove(id: string): Promise<void> {
    const existing = await this.prisma.industry.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new NotFoundException('Industry not found');
    }

    // Check if industry is used by tenants
    const tenantCount = await this.prisma.tenant.count({
      where: { industryId: id },
    });

    if (tenantCount > 0) {
      // Soft delete by deactivating
      await this.prisma.industry.update({
        where: { id },
        data: { active: false },
      });
      this.logger.log(`Industry soft-deleted (has tenants): ${id}`);
    } else {
      await this.prisma.industry.delete({
        where: { id },
      });
      this.logger.log(`Industry deleted: ${id}`);
    }
  }

  private mapToResponse(industry: {
    id: string;
    name: string;
    code: string;
    defaultSettings: unknown;
    callFlowConfig: unknown;
    complianceRules: unknown;
    terminology: unknown;
    active: boolean;
    createdAt: Date;
    updatedAt: Date;
  }): IndustryResponse {
    return {
      id: industry.id,
      name: industry.name,
      code: industry.code,
      defaultSettings: industry.defaultSettings as Record<string, unknown>,
      callFlowConfig: industry.callFlowConfig as Record<string, unknown>,
      complianceRules: industry.complianceRules as Record<string, unknown>,
      terminology: industry.terminology as Record<string, unknown>,
      active: industry.active,
      createdAt: industry.createdAt,
      updatedAt: industry.updatedAt,
    };
  }
}
