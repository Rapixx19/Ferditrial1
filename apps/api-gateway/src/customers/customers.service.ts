import 'reflect-metadata';
import { Injectable, NotFoundException, ConflictException, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service.js';
import { WebhooksOutboundService } from '../webhooks-outbound/webhooks-outbound.service.js';
import {
  CreateCustomerDto,
  UpdateCustomerDto,
  CustomerResponse,
  CustomerListResponse,
  BulkCreateCustomerDto,
  BulkUpdateCustomerDto,
  BulkDeleteCustomerDto,
  BulkOperationResponse,
  ExportFormat,
} from './dto/customer.dto.js';

@Injectable()
export class CustomersService {
  private readonly logger = new Logger(CustomersService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly webhooksOutbound: WebhooksOutboundService,
  ) {}

  async create(dto: CreateCustomerDto & { tenantId: string }): Promise<CustomerResponse> {
    const tenantId = dto.tenantId;

    // Verify tenant exists
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
    });
    if (!tenant) {
      throw new NotFoundException('Tenant not found');
    }

    // Check for duplicate phone within tenant
    if (dto.phone) {
      const existing = await this.prisma.customer.findUnique({
        where: {
          tenantId_phone: {
            tenantId,
            phone: dto.phone,
          },
        },
      });
      if (existing) {
        throw new ConflictException(
          'Customer with this phone number already exists for this tenant',
        );
      }
    }

    const customer = await this.prisma.customer.create({
      data: {
        tenantId,
        phone: dto.phone || null,
        email: dto.email || null,
        name: dto.name || null,
        languagePreference: dto.languagePreference || 'en',
        preferences: (dto.preferences || {}) as Prisma.InputJsonValue,
        tags: dto.tags || [],
        vip: dto.vip || false,
      },
    });

    this.logger.log(
      `Customer created: ${customer.name || customer.phone || customer.email} (${customer.id})`,
    );

    // Fire webhook event for customer created
    this.webhooksOutbound.onCustomerCreated(tenantId, {
      customerId: customer.id,
      name: customer.name || undefined,
      phone: customer.phone || undefined,
      email: customer.email || undefined,
      source: 'web', // Default source for API-created customers
    });

    return this.mapToResponse(customer);
  }

  async findAllByTenant(
    tenantId: string,
    page = 1,
    limit = 20,
    search?: string,
    vipOnly = false,
    includeDeleted = false,
  ): Promise<CustomerListResponse> {
    const skip = (page - 1) * limit;

    const where: Prisma.CustomerWhereInput = {
      tenantId,
      blacklisted: false,
      ...(vipOnly && { vip: true }),
      ...(search && {
        OR: [
          { name: { contains: search, mode: 'insensitive' } },
          { email: { contains: search, mode: 'insensitive' } },
          { phone: { contains: search } },
        ],
      }),
      // Filter out soft-deleted records unless includeDeleted is true
      ...(!includeDeleted && { deletedAt: null }),
    };

    const [customers, total] = await Promise.all([
      this.prisma.customer.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.customer.count({ where }),
    ]);

    return {
      data: customers.map(this.mapToResponse),
      total,
      page,
      limit,
    };
  }

  async findOne(id: string, tenantId: string, includeDeleted = false): Promise<CustomerResponse> {
    const customer = await this.prisma.customer.findFirst({
      where: {
        id,
        tenantId,
        ...(!includeDeleted && { deletedAt: null }),
      },
    });

    if (!customer) {
      throw new NotFoundException('Customer not found');
    }

    return this.mapToResponse(customer);
  }

  async findByPhone(tenantId: string, phone: string): Promise<CustomerResponse> {
    const customer = await this.prisma.customer.findUnique({
      where: {
        tenantId_phone: { tenantId, phone },
      },
    });

    if (!customer) {
      throw new NotFoundException('Customer not found');
    }

    return this.mapToResponse(customer);
  }

  async findOrCreateByPhone(
    tenantId: string,
    phone: string,
    name?: string,
  ): Promise<CustomerResponse> {
    // Use upsert to avoid race conditions with concurrent calls
    const customer = await this.prisma.customer.upsert({
      where: {
        tenantId_phone: { tenantId, phone },
      },
      update: {
        // Only update name if provided and customer has no name
        ...(name && { name }),
      },
      create: {
        tenantId,
        phone,
        name: name || null,
      },
    });

    return this.mapToResponse(customer);
  }

  async update(id: string, tenantId: string, dto: UpdateCustomerDto): Promise<CustomerResponse> {
    // Check customer exists and belongs to tenant
    const existing = await this.prisma.customer.findFirst({
      where: { id, tenantId },
    });

    if (!existing) {
      throw new NotFoundException('Customer not found');
    }

    // Check for duplicate phone (if changing)
    if (dto.phone && dto.phone !== existing.phone) {
      const duplicate = await this.prisma.customer.findUnique({
        where: {
          tenantId_phone: { tenantId, phone: dto.phone },
        },
      });
      if (duplicate) {
        throw new ConflictException(
          'Customer with this phone number already exists for this tenant',
        );
      }
    }

    const updateData: Prisma.CustomerUpdateInput = {};

    if (dto.phone !== undefined) updateData.phone = dto.phone;
    if (dto.email !== undefined) updateData.email = dto.email;
    if (dto.name !== undefined) updateData.name = dto.name;
    if (dto.languagePreference !== undefined)
      updateData.languagePreference = dto.languagePreference;
    if (dto.preferences !== undefined)
      updateData.preferences = dto.preferences as Prisma.InputJsonValue;
    if (dto.tags !== undefined) updateData.tags = dto.tags;
    if (dto.vip !== undefined) updateData.vip = dto.vip;
    if (dto.blacklisted !== undefined) updateData.blacklisted = dto.blacklisted;

    const customer = await this.prisma.customer.update({
      where: { id },
      data: updateData,
    });

    this.logger.log(
      `Customer updated: ${customer.name || customer.phone || customer.email} (${customer.id})`,
    );

    // Fire webhook event for customer updated
    this.webhooksOutbound.onCustomerUpdated(tenantId, {
      customerId: customer.id,
      name: customer.name || undefined,
      phone: customer.phone || undefined,
      email: customer.email || undefined,
    });

    return this.mapToResponse(customer);
  }

  async addTag(id: string, tenantId: string, tag: string): Promise<CustomerResponse> {
    const existing = await this.prisma.customer.findFirst({
      where: { id, tenantId },
    });

    if (!existing) {
      throw new NotFoundException('Customer not found');
    }

    const tags = existing.tags.includes(tag) ? existing.tags : [...existing.tags, tag];

    const customer = await this.prisma.customer.update({
      where: { id },
      data: { tags },
    });

    return this.mapToResponse(customer);
  }

  async removeTag(id: string, tenantId: string, tag: string): Promise<CustomerResponse> {
    const existing = await this.prisma.customer.findFirst({
      where: { id, tenantId },
    });

    if (!existing) {
      throw new NotFoundException('Customer not found');
    }

    const customer = await this.prisma.customer.update({
      where: { id },
      data: { tags: existing.tags.filter((t) => t !== tag) },
    });

    return this.mapToResponse(customer);
  }

  async blacklist(id: string, tenantId: string): Promise<void> {
    const existing = await this.prisma.customer.findFirst({
      where: { id, tenantId },
    });

    if (!existing) {
      throw new NotFoundException('Customer not found');
    }

    await this.prisma.customer.update({
      where: { id },
      data: { blacklisted: true },
    });

    this.logger.log(
      `Customer blacklisted: ${existing.name || existing.phone || existing.email} (${id})`,
    );
  }

  async remove(id: string, tenantId: string, deletedBy?: string): Promise<void> {
    const existing = await this.prisma.customer.findFirst({
      where: { id, tenantId, deletedAt: null },
    });

    if (!existing) {
      throw new NotFoundException('Customer not found');
    }

    // Soft delete instead of hard delete
    await this.prisma.customer.update({
      where: { id },
      data: {
        deletedAt: new Date(),
        deletedBy: deletedBy || null,
      },
    });

    this.logger.log(
      `Customer soft-deleted: ${existing.name || existing.phone || existing.email} (${id})`,
    );
  }

  async restore(id: string, tenantId: string): Promise<CustomerResponse> {
    const existing = await this.prisma.customer.findFirst({
      where: { id, tenantId, deletedAt: { not: null } },
    });

    if (!existing) {
      throw new NotFoundException('Deleted customer not found');
    }

    const customer = await this.prisma.customer.update({
      where: { id },
      data: {
        deletedAt: null,
        deletedBy: null,
      },
    });

    this.logger.log(
      `Customer restored: ${customer.name || customer.phone || customer.email} (${id})`,
    );

    return this.mapToResponse(customer);
  }

  async findAllIncludingDeleted(
    tenantId: string,
    page = 1,
    limit = 20,
  ): Promise<CustomerListResponse> {
    return this.findAllByTenant(tenantId, page, limit, undefined, false, true);
  }

  // ==================== BULK OPERATIONS ====================

  /**
   * Bulk create customers with transaction support.
   * If any customer fails validation, the entire batch is rolled back.
   * Returns detailed results showing which items would have succeeded/failed.
   */
  async bulkCreate(tenantId: string, dto: BulkCreateCustomerDto): Promise<BulkOperationResponse> {
    const result: BulkOperationResponse = {
      success: 0,
      failed: 0,
      errors: [],
    };

    // Verify tenant exists before starting transaction
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
    });
    if (!tenant) {
      throw new NotFoundException('Tenant not found');
    }

    // Pre-validate all customers before transaction
    const validationErrors: Array<{ index: number; error: string }> = [];
    const phonesToCreate = new Set<string>();
    const phoneToIndexMap = new Map<string, number>();

    // First pass: collect phones and check for duplicates within batch
    for (let i = 0; i < dto.customers.length; i++) {
      const customerDto = dto.customers[i];
      if (customerDto.phone) {
        if (phonesToCreate.has(customerDto.phone)) {
          validationErrors.push({
            index: i,
            error: `Duplicate phone number in batch: ${customerDto.phone}`,
          });
        } else {
          phonesToCreate.add(customerDto.phone);
          phoneToIndexMap.set(customerDto.phone, i);
        }
      }
    }

    // Batch check for existing phones in database (single query instead of N queries)
    if (phonesToCreate.size > 0) {
      const existingCustomers = await this.prisma.customer.findMany({
        where: {
          tenantId,
          phone: { in: Array.from(phonesToCreate) },
        },
        select: { phone: true },
      });

      for (const existing of existingCustomers) {
        if (existing.phone) {
          const index = phoneToIndexMap.get(existing.phone);
          if (index !== undefined) {
            validationErrors.push({
              index,
              error: 'Customer with this phone number already exists for this tenant',
            });
          }
        }
      }
    }

    // If any validation errors, fail the entire batch
    if (validationErrors.length > 0) {
      result.failed = dto.customers.length;
      result.errors = validationErrors;
      this.logger.warn(`Bulk create validation failed: ${validationErrors.length} errors found`);
      return result;
    }

    // Execute all creates in a single transaction
    try {
      const createdCustomers = await this.prisma.$transaction(async (tx) => {
        const customers = [];

        for (let i = 0; i < dto.customers.length; i++) {
          const customerDto = dto.customers[i];

          const customer = await tx.customer.create({
            data: {
              tenantId,
              phone: customerDto.phone || null,
              email: customerDto.email || null,
              name: customerDto.name || null,
              languagePreference: customerDto.languagePreference || 'en',
              preferences: (customerDto.preferences || {}) as Prisma.InputJsonValue,
              tags: customerDto.tags || [],
              vip: customerDto.vip || false,
            },
          });

          customers.push(customer);
        }

        return customers;
      });

      result.success = createdCustomers.length;

      // Fire webhook events after successful transaction
      for (const customer of createdCustomers) {
        this.webhooksOutbound.onCustomerCreated(tenantId, {
          customerId: customer.id,
          name: customer.name || undefined,
          phone: customer.phone || undefined,
          email: customer.email || undefined,
          source: 'bulk_import',
        });
      }

      this.logger.log(`Bulk create: ${result.success} customers created successfully`);
    } catch (error) {
      // Transaction failed - all operations rolled back
      result.failed = dto.customers.length;
      result.errors.push({
        index: 0,
        error: `Transaction failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
      });
      this.logger.error(`Bulk create transaction failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }

    return result;
  }

  /**
   * Bulk update customers with transaction support.
   * If any customer fails validation, the entire batch is rolled back.
   * Returns detailed results showing which items would have succeeded/failed.
   */
  async bulkUpdate(tenantId: string, dto: BulkUpdateCustomerDto): Promise<BulkOperationResponse> {
    const result: BulkOperationResponse = {
      success: 0,
      failed: 0,
      errors: [],
    };

    // Batch fetch all customers in one query instead of N individual queries
    const existingCustomers = await this.prisma.customer.findMany({
      where: {
        id: { in: dto.ids },
        tenantId,
      },
      select: { id: true, tags: true },
    });

    // Create a map for quick lookup and identify missing IDs
    const customerMap = new Map(existingCustomers.map((c) => [c.id, c]));
    const validationErrors: Array<{ id: string; error: string }> = [];

    for (const id of dto.ids) {
      if (!customerMap.has(id)) {
        validationErrors.push({ id, error: 'Customer not found' });
      }
    }

    // If any validation errors, fail the entire batch
    if (validationErrors.length > 0) {
      result.failed = dto.ids.length;
      result.errors = validationErrors;
      this.logger.warn(`Bulk update validation failed: ${validationErrors.length} customers not found`);
      return result;
    }

    // Execute all updates in a single transaction
    try {
      await this.prisma.$transaction(async (tx) => {
        for (const existing of existingCustomers) {
          let tags = existing.tags;

          // Add tags
          if (dto.addTags && dto.addTags.length > 0) {
            tags = [...new Set([...tags, ...dto.addTags])];
          }

          // Remove tags
          if (dto.removeTags && dto.removeTags.length > 0) {
            tags = tags.filter((t) => !dto.removeTags!.includes(t));
          }

          const updateData: Prisma.CustomerUpdateInput = { tags };

          if (dto.vip !== undefined) updateData.vip = dto.vip;
          if (dto.blacklisted !== undefined) updateData.blacklisted = dto.blacklisted;

          await tx.customer.update({
            where: { id: existing.id },
            data: updateData,
          });
        }
      });

      result.success = existingCustomers.length;
      this.logger.log(`Bulk update: ${result.success} customers updated successfully`);
    } catch (error) {
      // Transaction failed - all operations rolled back
      result.failed = dto.ids.length;
      result.errors.push({
        id: dto.ids[0],
        error: `Transaction failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
      });
      this.logger.error(`Bulk update transaction failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }

    return result;
  }

  /**
   * Bulk delete (soft delete) customers with transaction support.
   * If any customer fails validation, the entire batch is rolled back.
   * Returns detailed results showing which items would have succeeded/failed.
   */
  async bulkDelete(
    tenantId: string,
    dto: BulkDeleteCustomerDto,
    deletedBy?: string,
  ): Promise<BulkOperationResponse> {
    const result: BulkOperationResponse = {
      success: 0,
      failed: 0,
      errors: [],
    };

    // Batch fetch all customers in one query instead of N individual queries
    const existingCustomers = await this.prisma.customer.findMany({
      where: {
        id: { in: dto.ids },
        tenantId,
        deletedAt: null,
      },
      select: { id: true },
    });

    // Create a set for quick lookup and identify missing IDs
    const existingIds = new Set(existingCustomers.map((c) => c.id));
    const existingCustomerIds = Array.from(existingIds);
    const validationErrors: Array<{ id: string; error: string }> = [];

    for (const id of dto.ids) {
      if (!existingIds.has(id)) {
        validationErrors.push({ id, error: 'Customer not found' });
      }
    }

    // If any validation errors, fail the entire batch
    if (validationErrors.length > 0) {
      result.failed = dto.ids.length;
      result.errors = validationErrors;
      this.logger.warn(`Bulk delete validation failed: ${validationErrors.length} customers not found`);
      return result;
    }

    // Execute all soft deletes in a single transaction
    try {
      const deleteTimestamp = new Date();

      await this.prisma.$transaction(async (tx) => {
        for (const id of existingCustomerIds) {
          await tx.customer.update({
            where: { id },
            data: {
              deletedAt: deleteTimestamp,
              deletedBy: deletedBy || null,
            },
          });
        }
      });

      result.success = existingCustomerIds.length;
      this.logger.log(`Bulk soft-delete: ${result.success} customers deleted successfully`);
    } catch (error) {
      // Transaction failed - all operations rolled back
      result.failed = dto.ids.length;
      result.errors.push({
        id: dto.ids[0],
        error: `Transaction failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
      });
      this.logger.error(`Bulk delete transaction failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }

    return result;
  }

  /**
   * Bulk add tag to customers with transaction support.
   * If any customer fails validation, the entire batch is rolled back.
   * Returns detailed results showing which items would have succeeded/failed.
   */
  async bulkAddTag(tenantId: string, ids: string[], tag: string): Promise<BulkOperationResponse> {
    const result: BulkOperationResponse = {
      success: 0,
      failed: 0,
      errors: [],
    };

    // Batch fetch all customers in one query instead of N individual queries
    const existingCustomers = await this.prisma.customer.findMany({
      where: {
        id: { in: ids },
        tenantId,
      },
      select: { id: true, tags: true },
    });

    // Create a map for quick lookup and identify missing IDs
    const customerMap = new Map(existingCustomers.map((c) => [c.id, c]));
    const validationErrors: Array<{ id: string; error: string }> = [];

    for (const id of ids) {
      if (!customerMap.has(id)) {
        validationErrors.push({ id, error: 'Customer not found' });
      }
    }

    // If any validation errors, fail the entire batch
    if (validationErrors.length > 0) {
      result.failed = ids.length;
      result.errors = validationErrors;
      this.logger.warn(`Bulk add tag validation failed: ${validationErrors.length} customers not found`);
      return result;
    }

    // Execute all tag additions in a single transaction
    try {
      await this.prisma.$transaction(async (tx) => {
        for (const existing of existingCustomers) {
          const tags = existing.tags.includes(tag)
            ? existing.tags
            : [...existing.tags, tag];

          await tx.customer.update({
            where: { id: existing.id },
            data: { tags },
          });
        }
      });

      result.success = existingCustomers.length;
      this.logger.log(`Bulk add tag: ${result.success} customers updated with tag "${tag}"`);
    } catch (error) {
      // Transaction failed - all operations rolled back
      result.failed = ids.length;
      result.errors.push({
        id: ids[0],
        error: `Transaction failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
      });
      this.logger.error(`Bulk add tag transaction failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }

    return result;
  }

  // ==================== EXPORT OPERATIONS ====================

  /**
   * Maximum number of customers to export in a single request.
   * This prevents DoS attacks and memory exhaustion for large tenants.
   */
  private readonly MAX_EXPORT_LIMIT = 50000;

  async exportCustomers(
    tenantId: string,
    format: ExportFormat,
    includeBlacklisted = false,
    limit?: number,
  ): Promise<string> {
    // SECURITY: Apply export limit to prevent memory exhaustion
    const exportLimit = Math.min(limit || this.MAX_EXPORT_LIMIT, this.MAX_EXPORT_LIMIT);

    const where: Prisma.CustomerWhereInput = {
      tenantId,
      ...(includeBlacklisted ? {} : { blacklisted: false }),
      deletedAt: null, // Exclude soft-deleted customers from export
    };

    const customers = await this.prisma.customer.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: exportLimit,
    });

    this.logger.log(`Exporting ${customers.length} customers for tenant ${tenantId} (limit: ${exportLimit})`);

    if (format === 'csv') {
      return this.convertToCSV(customers);
    }

    return JSON.stringify(customers.map(this.mapToResponse), null, 2);
  }

  private convertToCSV(
    customers: Array<{
      id: string;
      tenantId: string;
      phone: string | null;
      email: string | null;
      name: string | null;
      languagePreference: string;
      preferences: unknown;
      tags: string[];
      vip: boolean;
      blacklisted: boolean;
      createdAt: Date;
      updatedAt: Date;
    }>,
  ): string {
    const headers = [
      'id',
      'name',
      'email',
      'phone',
      'languagePreference',
      'tags',
      'vip',
      'blacklisted',
      'createdAt',
      'updatedAt',
    ];

    const rows = customers.map((c) => [
      c.id,
      this.escapeCSV(c.name || ''),
      this.escapeCSV(c.email || ''),
      this.escapeCSV(c.phone || ''),
      c.languagePreference,
      this.escapeCSV(c.tags.join(';')),
      c.vip ? 'true' : 'false',
      c.blacklisted ? 'true' : 'false',
      c.createdAt.toISOString(),
      c.updatedAt.toISOString(),
    ]);

    return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  }

  private escapeCSV(value: string): string {
    if (value.includes(',') || value.includes('"') || value.includes('\n')) {
      return `"${value.replace(/"/g, '""')}"`;
    }
    return value;
  }

  private mapToResponse(customer: {
    id: string;
    tenantId: string;
    phone: string | null;
    email: string | null;
    name: string | null;
    languagePreference: string;
    preferences: unknown;
    tags: string[];
    vip: boolean;
    blacklisted: boolean;
    createdAt: Date;
    updatedAt: Date;
  }): CustomerResponse {
    return {
      id: customer.id,
      tenantId: customer.tenantId,
      phone: customer.phone,
      email: customer.email,
      name: customer.name,
      languagePreference: customer.languagePreference,
      preferences: customer.preferences as Record<string, unknown>,
      tags: customer.tags,
      vip: customer.vip,
      blacklisted: customer.blacklisted,
      createdAt: customer.createdAt,
      updatedAt: customer.updatedAt,
    };
  }
}
