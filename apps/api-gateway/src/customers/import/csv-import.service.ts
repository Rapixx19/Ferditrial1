import { Injectable, Logger, BadRequestException, ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service.js';
import { CsvParserService } from './csv-parser.service.js';
import { CsvImportDto, DuplicateHandling, DuplicateMatchField } from './dto/csv-import.dto.js';
import type { CsvImportResult, ParsedCustomerRecord } from './dto/csv-import.dto.js';

/**
 * Service for orchestrating CSV customer imports.
 * Uses atomic transactions to ensure all-or-nothing import behavior.
 */
@Injectable()
export class CsvImportService {
  private readonly logger = new Logger(CsvImportService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly csvParser: CsvParserService,
  ) {}

  /**
   * Import customers from a CSV buffer
   */
  async importFromBuffer(
    tenantId: string,
    csvBuffer: Buffer,
    options: CsvImportDto = {},
  ): Promise<CsvImportResult> {
    const startTime = Date.now();

    // Verify tenant exists
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
    });
    if (!tenant) {
      throw new BadRequestException('Tenant not found');
    }

    // Parse CSV
    const parsedRecords = this.csvParser.parseCSV(csvBuffer, options);

    // Process records
    const result = await this.processRecords(tenantId, parsedRecords, options);

    const durationMs = Date.now() - startTime;
    result.durationMs = durationMs;
    result.message = this.generateResultMessage(result);

    this.logger.log(
      `Import completed for tenant ${tenantId}: ${result.created} created, ${result.updated} updated, ` +
        `${result.skipped} skipped, ${result.failed} failed in ${durationMs}ms`,
    );

    return result;
  }

  /**
   * Import customers from a CSV string
   */
  async importFromString(
    tenantId: string,
    csvString: string,
    options: CsvImportDto = {},
  ): Promise<CsvImportResult> {
    return this.importFromBuffer(tenantId, Buffer.from(csvString, 'utf-8'), options);
  }

  /**
   * Process parsed records and import them into the database.
   * Uses atomic transaction - if any record fails, the entire import is rolled back.
   */
  private async processRecords(
    tenantId: string,
    records: ParsedCustomerRecord[],
    options: CsvImportDto,
  ): Promise<CsvImportResult> {
    const result: CsvImportResult = {
      success: true,
      created: 0,
      updated: 0,
      skipped: 0,
      failed: 0,
      totalRows: records.length,
      errors: [],
      durationMs: 0,
      message: '',
    };

    // Filter out invalid records if skipInvalidRows is enabled
    const recordsToProcess =
      options.skipInvalidRows !== false ? records.filter((r) => r.isValid) : records;

    // Add validation errors to result for invalid records
    for (const record of records) {
      if (!record.isValid) {
        if (options.skipInvalidRows !== false) {
          result.skipped++;
          result.errors.push({
            rowNumber: record.rowNumber,
            rowData: record.rawData,
            error: record.validationErrors.join('; '),
          });
        } else {
          // If skipInvalidRows is false, fail the entire import on first invalid row
          result.failed = records.length;
          result.success = false;
          result.errors.push({
            rowNumber: record.rowNumber,
            rowData: record.rawData,
            error: `Validation failed: ${record.validationErrors.join('; ')}`,
          });
          return result;
        }
      }
    }

    if (recordsToProcess.length === 0) {
      result.success = result.skipped > 0;
      return result;
    }

    // Process all records atomically in a single transaction
    try {
      await this.processAllRecordsAtomically(tenantId, recordsToProcess, options, result);
      result.success = result.failed === 0;
    } catch (error) {
      // Transaction failed - all operations rolled back
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      this.logger.error(`CSV import transaction failed: ${errorMessage}`);

      result.failed = recordsToProcess.length;
      result.created = 0;
      result.updated = 0;
      result.success = false;
      result.errors.push({
        rowNumber: 0,
        rowData: {},
        error: `Transaction failed - all changes rolled back: ${errorMessage}`,
      });
    }

    return result;
  }

  /**
   * Process all records within a single atomic transaction.
   * If any record fails, the entire import is rolled back.
   */
  private async processAllRecordsAtomically(
    tenantId: string,
    records: ParsedCustomerRecord[],
    options: CsvImportDto,
    result: CsvImportResult,
  ): Promise<void> {
    const duplicateHandling = options.duplicateHandling || DuplicateHandling.SKIP;
    const matchField = options.duplicateMatchField || DuplicateMatchField.PHONE;

    await this.prisma.$transaction(async (tx) => {
      for (const record of records) {
        // Check for existing customer based on match field
        const existingCustomer = await this.findExistingCustomerInTransaction(
          tx,
          tenantId,
          record,
          matchField,
        );

        if (existingCustomer) {
          switch (duplicateHandling) {
            case DuplicateHandling.SKIP:
              result.skipped++;
              break;

            case DuplicateHandling.UPDATE:
              await this.updateCustomerInTransaction(tx, existingCustomer.id, record);
              result.updated++;
              break;

            case DuplicateHandling.ERROR:
              throw new ConflictException(
                `Duplicate customer found (ID: ${existingCustomer.id}) for row ${record.rowNumber}`,
              );
          }
        } else {
          // Create new customer
          await this.createCustomerInTransaction(tx, tenantId, record);
          result.created++;
        }
      }
    });
  }

  /**
   * Find existing customer within a transaction context
   */
  private async findExistingCustomerInTransaction(
    tx: Prisma.TransactionClient,
    tenantId: string,
    record: ParsedCustomerRecord,
    matchField: DuplicateMatchField,
  ): Promise<{ id: string } | null> {
    const orConditions: Prisma.CustomerWhereInput[] = [];

    if (
      matchField === DuplicateMatchField.PHONE ||
      matchField === DuplicateMatchField.PHONE_OR_EMAIL
    ) {
      if (record.phone) {
        orConditions.push({ phone: record.phone });
      }
    }

    if (
      matchField === DuplicateMatchField.EMAIL ||
      matchField === DuplicateMatchField.PHONE_OR_EMAIL
    ) {
      if (record.email) {
        orConditions.push({ email: record.email });
      }
    }

    if (orConditions.length === 0) {
      return null;
    }

    return tx.customer.findFirst({
      where: {
        tenantId,
        OR: orConditions,
        deletedAt: null,
      },
      select: { id: true },
    });
  }

  /**
   * Create a customer within a transaction context
   */
  private async createCustomerInTransaction(
    tx: Prisma.TransactionClient,
    tenantId: string,
    record: ParsedCustomerRecord,
  ): Promise<void> {
    const preferences: Record<string, unknown> = {};
    if (record.notes) {
      preferences.notes = record.notes;
    }

    await tx.customer.create({
      data: {
        tenantId,
        name: record.name || null,
        email: record.email || null,
        phone: record.phone || null,
        languagePreference: record.languagePreference || 'en',
        tags: record.tags || [],
        vip: record.vip || false,
        preferences: preferences as Prisma.InputJsonValue,
      },
    });
  }

  /**
   * Update a customer within a transaction context
   */
  private async updateCustomerInTransaction(
    tx: Prisma.TransactionClient,
    customerId: string,
    record: ParsedCustomerRecord,
  ): Promise<void> {
    const updateData: Prisma.CustomerUpdateInput = {};

    if (record.name) updateData.name = record.name;
    if (record.email) updateData.email = record.email;
    if (record.phone) updateData.phone = record.phone;
    if (record.languagePreference) updateData.languagePreference = record.languagePreference;
    if (record.tags && record.tags.length > 0) updateData.tags = record.tags;
    if (record.vip !== undefined) updateData.vip = record.vip;

    if (record.notes) {
      // Merge with existing preferences
      const existing = await tx.customer.findUnique({
        where: { id: customerId },
        select: { preferences: true },
      });
      const existingPrefs = (existing?.preferences as Record<string, unknown>) || {};
      updateData.preferences = {
        ...existingPrefs,
        notes: record.notes,
      } as Prisma.InputJsonValue;
    }

    await tx.customer.update({
      where: { id: customerId },
      data: updateData,
    });
  }

  /**
   * Find existing customer based on match field (for dry run - non-transactional)
   */
  private async findExistingCustomer(
    tenantId: string,
    record: ParsedCustomerRecord,
    matchField: DuplicateMatchField,
  ): Promise<{ id: string } | null> {
    const orConditions: Prisma.CustomerWhereInput[] = [];

    if (
      matchField === DuplicateMatchField.PHONE ||
      matchField === DuplicateMatchField.PHONE_OR_EMAIL
    ) {
      if (record.phone) {
        orConditions.push({ phone: record.phone });
      }
    }

    if (
      matchField === DuplicateMatchField.EMAIL ||
      matchField === DuplicateMatchField.PHONE_OR_EMAIL
    ) {
      if (record.email) {
        orConditions.push({ email: record.email });
      }
    }

    if (orConditions.length === 0) {
      return null;
    }

    return this.prisma.customer.findFirst({
      where: {
        tenantId,
        OR: orConditions,
        deletedAt: null,
      },
      select: { id: true },
    });
  }

  /**
   * Generate a human-readable result message
   */
  private generateResultMessage(result: CsvImportResult): string {
    const parts: string[] = [];

    if (result.created > 0) {
      parts.push(`${result.created} customer${result.created !== 1 ? 's' : ''} created`);
    }
    if (result.updated > 0) {
      parts.push(`${result.updated} customer${result.updated !== 1 ? 's' : ''} updated`);
    }
    if (result.skipped > 0) {
      parts.push(`${result.skipped} row${result.skipped !== 1 ? 's' : ''} skipped`);
    }
    if (result.failed > 0) {
      parts.push(`${result.failed} row${result.failed !== 1 ? 's' : ''} failed`);
    }

    if (parts.length === 0) {
      return 'No records were processed';
    }

    return `Import completed: ${parts.join(', ')}`;
  }

  /**
   * Perform a dry run of the import without making database changes
   */
  async dryRun(
    tenantId: string,
    csvBuffer: Buffer,
    options: CsvImportDto = {},
  ): Promise<CsvImportResult> {
    const startTime = Date.now();

    // Parse CSV
    const parsedRecords = this.csvParser.parseCSV(csvBuffer, options);

    const result: CsvImportResult = {
      success: true,
      created: 0,
      updated: 0,
      skipped: 0,
      failed: 0,
      totalRows: parsedRecords.length,
      errors: [],
      durationMs: 0,
      message: '',
    };

    const duplicateHandling = options.duplicateHandling || DuplicateHandling.SKIP;
    const matchField = options.duplicateMatchField || DuplicateMatchField.PHONE;

    for (const record of parsedRecords) {
      if (!record.isValid) {
        if (options.skipInvalidRows !== false) {
          result.skipped++;
          result.errors.push({
            rowNumber: record.rowNumber,
            rowData: record.rawData,
            error: record.validationErrors.join('; '),
          });
        } else {
          result.failed++;
          result.errors.push({
            rowNumber: record.rowNumber,
            rowData: record.rawData,
            error: record.validationErrors.join('; '),
          });
        }
        continue;
      }

      // Check for duplicates
      const existingCustomer = await this.findExistingCustomer(tenantId, record, matchField);

      if (existingCustomer) {
        switch (duplicateHandling) {
          case DuplicateHandling.SKIP:
            result.skipped++;
            break;
          case DuplicateHandling.UPDATE:
            result.updated++;
            break;
          case DuplicateHandling.ERROR:
            result.failed++;
            result.errors.push({
              rowNumber: record.rowNumber,
              rowData: record.rawData,
              error: `Duplicate customer found (ID: ${existingCustomer.id})`,
            });
            break;
        }
      } else {
        result.created++;
      }
    }

    result.durationMs = Date.now() - startTime;
    result.success = result.failed === 0 || result.created + result.updated > 0;
    result.message = `Dry run completed: ${this.generateResultMessage(result).replace('Import completed', 'Would import')}`;

    return result;
  }
}
