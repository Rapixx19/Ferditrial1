import 'reflect-metadata';
import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service.js';
import type {
  CreateSegmentDto,
  UpdateSegmentDto,
  SegmentResponse,
  SegmentListResponse,
  SegmentMembersResponse,
  SegmentRefreshResult,
  SegmentExportResult,
  SegmentRuleDto,
  RuleOperator,
} from './dto/segment.dto.js';

@Injectable()
export class SegmentationService {
  private readonly logger = new Logger(SegmentationService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Creates a new customer segment.
   */
  async create(dto: CreateSegmentDto & { tenantId: string }): Promise<SegmentResponse> {
    const segment = await this.prisma.customerSegment.create({
      data: {
        tenantId: dto.tenantId,
        name: dto.name,
        description: dto.description || null,
        rules: dto.rules as unknown as Prisma.InputJsonValue,
        isStatic: dto.isStatic || false,
        memberCount: 0,
        active: true,
      },
    });

    this.logger.log(`Segment created: ${segment.name} (${segment.id})`);

    // If dynamic segment, calculate initial membership
    if (!dto.isStatic) {
      await this.refreshSegmentMembership(segment.id, dto.tenantId);
    }

    return this.findOne(segment.id, dto.tenantId);
  }

  /**
   * Finds all segments for a tenant.
   */
  async findAllByTenant(
    tenantId: string,
    page = 1,
    limit = 20,
    activeOnly = true,
  ): Promise<SegmentListResponse> {
    const skip = (page - 1) * limit;

    const where: Prisma.CustomerSegmentWhereInput = {
      tenantId,
      ...(activeOnly && { active: true }),
    };

    const [segments, total] = await Promise.all([
      this.prisma.customerSegment.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.customerSegment.count({ where }),
    ]);

    return {
      data: segments.map(this.mapToResponse),
      total,
      page,
      limit,
    };
  }

  /**
   * Finds a segment by ID.
   */
  async findOne(id: string, tenantId: string): Promise<SegmentResponse> {
    const segment = await this.prisma.customerSegment.findFirst({
      where: { id, tenantId },
    });

    if (!segment) {
      throw new NotFoundException('Segment not found');
    }

    return this.mapToResponse(segment);
  }

  /**
   * Updates a segment.
   */
  async update(id: string, tenantId: string, dto: UpdateSegmentDto): Promise<SegmentResponse> {
    const existing = await this.prisma.customerSegment.findFirst({
      where: { id, tenantId },
    });

    if (!existing) {
      throw new NotFoundException('Segment not found');
    }

    const updateData: Prisma.CustomerSegmentUpdateInput = {};
    if (dto.name !== undefined) updateData.name = dto.name;
    if (dto.description !== undefined) updateData.description = dto.description;
    if (dto.rules !== undefined) updateData.rules = dto.rules as unknown as Prisma.InputJsonValue;
    if (dto.isStatic !== undefined) updateData.isStatic = dto.isStatic;
    if (dto.active !== undefined) updateData.active = dto.active;

    const segment = await this.prisma.customerSegment.update({
      where: { id },
      data: updateData,
    });

    this.logger.log(`Segment updated: ${segment.name} (${segment.id})`);

    // If rules changed and it's a dynamic segment, refresh membership
    if (dto.rules !== undefined && !segment.isStatic) {
      await this.refreshSegmentMembership(segment.id, tenantId);
    }

    return this.findOne(id, tenantId);
  }

  /**
   * Deletes a segment.
   */
  async remove(id: string, tenantId: string): Promise<void> {
    const existing = await this.prisma.customerSegment.findFirst({
      where: { id, tenantId },
    });

    if (!existing) {
      throw new NotFoundException('Segment not found');
    }

    // Delete memberships first
    await this.prisma.customerSegmentMembership.deleteMany({
      where: { segmentId: id },
    });

    await this.prisma.customerSegment.delete({
      where: { id },
    });

    this.logger.log(`Segment deleted: ${existing.name} (${id})`);
  }

  /**
   * Gets segment members with pagination.
   */
  async getMembers(
    segmentId: string,
    tenantId: string,
    page = 1,
    limit = 20,
  ): Promise<SegmentMembersResponse> {
    const segment = await this.prisma.customerSegment.findFirst({
      where: { id: segmentId, tenantId },
    });

    if (!segment) {
      throw new NotFoundException('Segment not found');
    }

    const skip = (page - 1) * limit;

    const [memberships, total] = await Promise.all([
      this.prisma.customerSegmentMembership.findMany({
        where: { segmentId },
        include: {
          customer: {
            select: {
              id: true,
              name: true,
              email: true,
              phone: true,
              vip: true,
              tags: true,
            },
          },
        },
        skip,
        take: limit,
        orderBy: { addedAt: 'desc' },
      }),
      this.prisma.customerSegmentMembership.count({ where: { segmentId } }),
    ]);

    return {
      segmentId,
      segmentName: segment.name,
      members: memberships.map((m) => ({
        id: m.id,
        customerId: m.customerId,
        customer: m.customer,
        addedAt: m.addedAt,
      })),
      total,
      page,
      limit,
    };
  }

  /**
   * Refreshes segment membership based on rules.
   */
  async refreshSegmentMembership(
    segmentId: string,
    tenantId: string,
  ): Promise<SegmentRefreshResult> {
    const segment = await this.prisma.customerSegment.findFirst({
      where: { id: segmentId, tenantId },
    });

    if (!segment) {
      throw new NotFoundException('Segment not found');
    }

    if (segment.isStatic) {
      throw new BadRequestException('Cannot refresh a static segment');
    }

    const previousCount = segment.memberCount;
    const rules = segment.rules as unknown as SegmentRuleDto[];

    // Build Prisma where clause from rules
    const whereClause = this.buildWhereClauseFromRules(tenantId, rules);

    // Find matching customers
    const matchingCustomers = await this.prisma.customer.findMany({
      where: whereClause,
      select: { id: true },
    });

    const matchingIds = new Set(matchingCustomers.map((c) => c.id));

    // Get current memberships
    const currentMemberships = await this.prisma.customerSegmentMembership.findMany({
      where: { segmentId },
      select: { customerId: true, id: true },
    });

    const currentIds = new Set(currentMemberships.map((m) => m.customerId));

    // Calculate additions and removals
    const toAdd = [...matchingIds].filter((id) => !currentIds.has(id));
    const toRemove = currentMemberships
      .filter((m) => !matchingIds.has(m.customerId))
      .map((m) => m.id);

    // Perform updates in a transaction
    await this.prisma.$transaction(async (tx) => {
      // Remove old memberships
      if (toRemove.length > 0) {
        await tx.customerSegmentMembership.deleteMany({
          where: { id: { in: toRemove } },
        });
      }

      // Add new memberships
      if (toAdd.length > 0) {
        await tx.customerSegmentMembership.createMany({
          data: toAdd.map((customerId) => ({
            segmentId,
            customerId,
          })),
        });
      }

      // Update segment count and refresh timestamp
      await tx.customerSegment.update({
        where: { id: segmentId },
        data: {
          memberCount: matchingIds.size,
          lastRefresh: new Date(),
        },
      });
    });

    this.logger.log(
      `Segment ${segment.name} refreshed: ${toAdd.length} added, ${toRemove.length} removed`,
    );

    return {
      segmentId,
      previousCount,
      newCount: matchingIds.size,
      added: toAdd.length,
      removed: toRemove.length,
      refreshedAt: new Date(),
    };
  }

  /**
   * Adds customers to a static segment.
   */
  async addCustomersToSegment(
    segmentId: string,
    tenantId: string,
    customerIds: string[],
  ): Promise<{ added: number; skipped: number }> {
    const segment = await this.prisma.customerSegment.findFirst({
      where: { id: segmentId, tenantId },
    });

    if (!segment) {
      throw new NotFoundException('Segment not found');
    }

    if (!segment.isStatic) {
      throw new BadRequestException('Cannot manually add customers to a dynamic segment');
    }

    // Get existing memberships
    const existing = await this.prisma.customerSegmentMembership.findMany({
      where: { segmentId, customerId: { in: customerIds } },
      select: { customerId: true },
    });

    const existingIds = new Set(existing.map((e) => e.customerId));
    const toAdd = customerIds.filter((id) => !existingIds.has(id));

    if (toAdd.length > 0) {
      await this.prisma.customerSegmentMembership.createMany({
        data: toAdd.map((customerId) => ({ segmentId, customerId })),
      });

      await this.prisma.customerSegment.update({
        where: { id: segmentId },
        data: { memberCount: { increment: toAdd.length } },
      });
    }

    return { added: toAdd.length, skipped: existingIds.size };
  }

  /**
   * Removes customers from a static segment.
   */
  async removeCustomersFromSegment(
    segmentId: string,
    tenantId: string,
    customerIds: string[],
  ): Promise<{ removed: number }> {
    const segment = await this.prisma.customerSegment.findFirst({
      where: { id: segmentId, tenantId },
    });

    if (!segment) {
      throw new NotFoundException('Segment not found');
    }

    if (!segment.isStatic) {
      throw new BadRequestException('Cannot manually remove customers from a dynamic segment');
    }

    const result = await this.prisma.customerSegmentMembership.deleteMany({
      where: { segmentId, customerId: { in: customerIds } },
    });

    if (result.count > 0) {
      await this.prisma.customerSegment.update({
        where: { id: segmentId },
        data: { memberCount: { decrement: result.count } },
      });
    }

    return { removed: result.count };
  }

  /**
   * Exports segment members.
   */
  async exportMembers(
    segmentId: string,
    tenantId: string,
    format: 'csv' | 'json' = 'csv',
  ): Promise<SegmentExportResult> {
    const segment = await this.prisma.customerSegment.findFirst({
      where: { id: segmentId, tenantId },
    });

    if (!segment) {
      throw new NotFoundException('Segment not found');
    }

    const memberships = await this.prisma.customerSegmentMembership.findMany({
      where: { segmentId },
      include: {
        customer: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            vip: true,
            tags: true,
            languagePreference: true,
            createdAt: true,
          },
        },
      },
    });

    if (format === 'csv') {
      const headers = ['id', 'name', 'email', 'phone', 'vip', 'tags', 'language', 'createdAt'];
      const rows = memberships.map((m) => [
        m.customer.id,
        this.escapeCSV(m.customer.name || ''),
        this.escapeCSV(m.customer.email || ''),
        this.escapeCSV(m.customer.phone || ''),
        m.customer.vip ? 'true' : 'false',
        this.escapeCSV(m.customer.tags.join(';')),
        m.customer.languagePreference,
        m.customer.createdAt.toISOString(),
      ]);

      const content = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');

      return {
        segmentId,
        segmentName: segment.name,
        memberCount: memberships.length,
        format: 'csv',
        content,
      };
    }

    // JSON format
    const content = JSON.stringify(
      {
        segmentId,
        segmentName: segment.name,
        exportedAt: new Date().toISOString(),
        memberCount: memberships.length,
        members: memberships.map((m) => m.customer),
      },
      null,
      2,
    );

    return {
      segmentId,
      segmentName: segment.name,
      memberCount: memberships.length,
      format: 'json',
      content,
    };
  }

  /**
   * Builds a Prisma where clause from segment rules.
   */
  private buildWhereClauseFromRules(
    tenantId: string,
    rules: SegmentRuleDto[],
  ): Prisma.CustomerWhereInput {
    const conditions: Prisma.CustomerWhereInput[] = [{ tenantId, deletedAt: null }];

    for (const rule of rules) {
      const condition = this.buildConditionFromRule(rule);
      if (condition) {
        conditions.push(condition);
      }
    }

    return { AND: conditions };
  }

  /**
   * Builds a single condition from a rule.
   */
  private buildConditionFromRule(rule: SegmentRuleDto): Prisma.CustomerWhereInput | null {
    const { field, operator, value, value2 } = rule;

    switch (field) {
      case 'vip':
      case 'blacklisted':
        return this.buildBooleanCondition(field, operator, value as boolean);

      case 'name':
      case 'email':
      case 'phone':
      case 'languagePreference':
        return this.buildStringCondition(field, operator, value as string);

      case 'tags':
        return this.buildArrayCondition(field, operator, value as string | string[]);

      case 'createdAt':
        return this.buildDateCondition(field, operator, value as string, value2 as string);

      default:
        return null;
    }
  }

  private buildBooleanCondition(
    field: string,
    operator: RuleOperator,
    value: boolean,
  ): Prisma.CustomerWhereInput {
    switch (operator) {
      case 'equals':
        return { [field]: value };
      case 'not_equals':
        return { [field]: { not: value } };
      default:
        return {};
    }
  }

  private buildStringCondition(
    field: string,
    operator: RuleOperator,
    value: string,
  ): Prisma.CustomerWhereInput {
    switch (operator) {
      case 'equals':
        return { [field]: value };
      case 'not_equals':
        return { [field]: { not: value } };
      case 'contains':
        return { [field]: { contains: value, mode: 'insensitive' } };
      case 'not_contains':
        return { NOT: { [field]: { contains: value, mode: 'insensitive' } } };
      case 'is_null':
        return { [field]: null };
      case 'is_not_null':
        return { [field]: { not: null } };
      case 'in':
        return { [field]: { in: Array.isArray(value) ? value : [value] } };
      case 'not_in':
        return { [field]: { notIn: Array.isArray(value) ? value : [value] } };
      default:
        return {};
    }
  }

  private buildArrayCondition(
    field: string,
    operator: RuleOperator,
    value: string | string[],
  ): Prisma.CustomerWhereInput {
    const values = Array.isArray(value) ? value : [value];

    switch (operator) {
      case 'array_contains':
        return { [field]: { hasSome: values } };
      case 'array_not_contains':
        return { NOT: { [field]: { hasSome: values } } };
      case 'equals':
        return { [field]: { equals: values } };
      default:
        return {};
    }
  }

  private buildDateCondition(
    field: string,
    operator: RuleOperator,
    value: string,
    value2?: string,
  ): Prisma.CustomerWhereInput {
    switch (operator) {
      case 'equals':
        return { [field]: new Date(value) };
      case 'greater_than':
        return { [field]: { gt: new Date(value) } };
      case 'less_than':
        return { [field]: { lt: new Date(value) } };
      case 'between':
        return { [field]: { gte: new Date(value), lte: new Date(value2 || value) } };
      default:
        return {};
    }
  }

  private escapeCSV(value: string): string {
    if (value.includes(',') || value.includes('"') || value.includes('\n')) {
      return `"${value.replace(/"/g, '""')}"`;
    }
    return value;
  }

  private mapToResponse(segment: {
    id: string;
    tenantId: string;
    name: string;
    description: string | null;
    rules: unknown;
    isStatic: boolean;
    memberCount: number;
    lastRefresh: Date | null;
    active: boolean;
    createdAt: Date;
    updatedAt: Date;
  }): SegmentResponse {
    return {
      id: segment.id,
      tenantId: segment.tenantId,
      name: segment.name,
      description: segment.description,
      rules: segment.rules as SegmentRuleDto[],
      isStatic: segment.isStatic,
      memberCount: segment.memberCount,
      lastRefresh: segment.lastRefresh,
      active: segment.active,
      createdAt: segment.createdAt,
      updatedAt: segment.updatedAt,
    };
  }
}
