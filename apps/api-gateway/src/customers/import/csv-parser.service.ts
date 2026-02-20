import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { parse } from 'csv-parse/sync';
import {
  CsvImportDto,
  ParsedCustomerRecord,
  DEFAULT_COLUMN_MAPPINGS,
  CsvColumnMapping,
} from './dto/csv-import.dto.js';
import { E164_PHONE_REGEX } from '../../common/validators/phone.validator.js';

/**
 * Service for parsing and validating CSV files for customer import
 */
@Injectable()
export class CsvParserService {
  private readonly logger = new Logger(CsvParserService.name);

  /**
   * Email validation regex pattern
   */
  private readonly EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  /**
   * Parse a CSV buffer into customer records
   */
  parseCSV(csvBuffer: Buffer, options: CsvImportDto = {}): ParsedCustomerRecord[] {
    const csvString = csvBuffer.toString('utf-8');
    return this.parseCSVString(csvString, options);
  }

  /**
   * Parse a CSV string into customer records
   */
  parseCSVString(csvString: string, options: CsvImportDto = {}): ParsedCustomerRecord[] {
    const trimWhitespace = options.trimWhitespace !== false;

    // Parse CSV with headers
    let records: Record<string, string>[];
    try {
      records = parse(csvString, {
        columns: true,
        skip_empty_lines: true,
        trim: trimWhitespace,
        bom: true, // Handle BOM character
        relaxColumnCount: true, // Handle rows with inconsistent column counts
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown parsing error';
      this.logger.error(`CSV parsing failed: ${errorMessage}`);
      throw new BadRequestException(`Invalid CSV format: ${errorMessage}`);
    }

    if (records.length === 0) {
      throw new BadRequestException('CSV file is empty or contains only headers');
    }

    // Detect column mapping from headers
    const headers = Object.keys(records[0]);
    const columnMapping = this.detectColumnMapping(headers);

    this.logger.debug(`Detected column mapping: ${JSON.stringify(columnMapping)}`);

    // Parse and validate each record
    const parsedRecords: ParsedCustomerRecord[] = [];

    for (let i = 0; i < records.length; i++) {
      const record = records[i];
      const rowNumber = i + 2; // +2 because row 1 is headers, and arrays are 0-indexed

      const parsedRecord = this.parseRecord(record, rowNumber, columnMapping, options);
      parsedRecords.push(parsedRecord);
    }

    const validCount = parsedRecords.filter((r) => r.isValid).length;
    const invalidCount = parsedRecords.filter((r) => !r.isValid).length;

    this.logger.log(
      `Parsed ${parsedRecords.length} records: ${validCount} valid, ${invalidCount} invalid`,
    );

    return parsedRecords;
  }

  /**
   * Detect column mapping from CSV headers
   */
  private detectColumnMapping(headers: string[]): CsvColumnMapping {
    const mapping: CsvColumnMapping = {};
    const normalizedHeaders = headers.map((h) => h.toLowerCase().trim().replace(/\s+/g, '_'));

    for (const [fieldName, aliases] of Object.entries(DEFAULT_COLUMN_MAPPINGS)) {
      for (let i = 0; i < normalizedHeaders.length; i++) {
        if (aliases.includes(normalizedHeaders[i])) {
          mapping[headers[i]] = fieldName;
          break;
        }
      }
    }

    return mapping;
  }

  /**
   * Parse a single CSV record into a customer record
   */
  private parseRecord(
    rawData: Record<string, string>,
    rowNumber: number,
    columnMapping: CsvColumnMapping,
    options: CsvImportDto,
  ): ParsedCustomerRecord {
    const validationErrors: string[] = [];

    // Extract values using column mapping
    const getValue = (fieldName: string): string | undefined => {
      for (const [csvColumn, mappedField] of Object.entries(columnMapping)) {
        if (mappedField === fieldName && rawData[csvColumn]) {
          return rawData[csvColumn];
        }
      }
      return undefined;
    };

    // Extract name (handle both combined and separate name fields)
    let name = getValue('name');
    const firstName = getValue('firstName');
    const lastName = getValue('lastName');

    if (!name && (firstName || lastName)) {
      name = [firstName, lastName].filter(Boolean).join(' ').trim();
    }

    // Extract and normalize phone
    let phone = getValue('phone');
    if (phone) {
      phone = this.normalizePhone(phone);
      if (options.validatePhoneFormat !== false && phone && !E164_PHONE_REGEX.test(phone)) {
        validationErrors.push(
          `Invalid phone format: ${phone}. Expected E.164 format (e.g., +1234567890)`,
        );
      }
    }

    // Extract and validate email
    let email = getValue('email');
    if (email) {
      email = email.toLowerCase().trim();
      if (options.validateEmailFormat !== false && !this.EMAIL_REGEX.test(email)) {
        validationErrors.push(`Invalid email format: ${email}`);
      }
    }

    // Extract language preference
    const languagePreference = getValue('languagePreference') || options.defaultLanguage || 'en';

    // Extract and parse tags
    const tagsRaw = getValue('tags');
    const tags = tagsRaw
      ? tagsRaw
          .split(/[,;]/)
          .map((t) => t.trim())
          .filter(Boolean)
      : [];

    // Extract and parse VIP status
    const vipRaw = getValue('vip');
    const vip = this.parseBoolean(vipRaw);

    // Extract notes
    const notes = getValue('notes');

    // Validate: at least one identifier must be present
    if (!name && !email && !phone) {
      validationErrors.push('Row must have at least a name, email, or phone');
    }

    return {
      rowNumber,
      name: name || undefined,
      firstName: firstName || undefined,
      lastName: lastName || undefined,
      email: email || undefined,
      phone: phone || undefined,
      languagePreference,
      tags,
      vip,
      notes: notes || undefined,
      rawData,
      validationErrors,
      isValid: validationErrors.length === 0,
    };
  }

  /**
   * Normalize phone number to E.164 format
   * Attempts to convert various formats to E.164
   */
  normalizePhone(phone: string): string {
    if (!phone) return '';

    // Remove all whitespace, dashes, parentheses, dots
    let normalized = phone.replace(/[\s\-().]/g, '');

    // Already in E.164 format
    if (E164_PHONE_REGEX.test(normalized)) {
      return normalized;
    }

    // Handle common formats
    // US/Canada: (123) 456-7890 -> +11234567890
    if (/^1?\d{10}$/.test(normalized)) {
      if (normalized.length === 10) {
        normalized = '+1' + normalized;
      } else if (normalized.length === 11 && normalized.startsWith('1')) {
        normalized = '+' + normalized;
      }
    }
    // Already has + but with extra characters
    else if (normalized.startsWith('+')) {
      // Remove any remaining non-digit characters except +
      normalized = '+' + normalized.substring(1).replace(/\D/g, '');
    }
    // Starts with 00 (international format)
    else if (normalized.startsWith('00')) {
      normalized = '+' + normalized.substring(2);
    }

    return normalized;
  }

  /**
   * Parse boolean value from various string representations
   */
  private parseBoolean(value: string | undefined): boolean {
    if (!value) return false;
    const normalized = value.toLowerCase().trim();
    return ['true', 'yes', '1', 'y', 'on', 'vip'].includes(normalized);
  }

  /**
   * Generate a CSV template string
   */
  generateTemplate(): string {
    const headers = ['name', 'email', 'phone', 'language_preference', 'tags', 'vip', 'notes'];

    const exampleRow = [
      'John Doe',
      'john.doe@example.com',
      '+1234567890',
      'en',
      'premium,loyal',
      'true',
      'VIP customer since 2023',
    ];

    return [headers.join(','), exampleRow.join(',')].join('\n');
  }

  /**
   * Generate a CSV template with separate first/last name columns
   */
  generateTemplateWithSeparateNames(): string {
    const headers = [
      'first_name',
      'last_name',
      'email',
      'phone',
      'language_preference',
      'tags',
      'vip',
      'notes',
    ];

    const exampleRow = [
      'John',
      'Doe',
      'john.doe@example.com',
      '+1234567890',
      'en',
      'premium,loyal',
      'true',
      'VIP customer since 2023',
    ];

    return [headers.join(','), exampleRow.join(',')].join('\n');
  }

  /**
   * Validate CSV headers and return any issues
   */
  validateHeaders(headers: string[]): { valid: boolean; warnings: string[] } {
    const warnings: string[] = [];
    const normalizedHeaders = headers.map((h) => h.toLowerCase().trim().replace(/\s+/g, '_'));

    // Check for required fields (at least one identifier)
    const hasName =
      DEFAULT_COLUMN_MAPPINGS.name.some((alias) => normalizedHeaders.includes(alias)) ||
      DEFAULT_COLUMN_MAPPINGS.firstName.some((alias) => normalizedHeaders.includes(alias));
    const hasEmail = DEFAULT_COLUMN_MAPPINGS.email.some((alias) =>
      normalizedHeaders.includes(alias),
    );
    const hasPhone = DEFAULT_COLUMN_MAPPINGS.phone.some((alias) =>
      normalizedHeaders.includes(alias),
    );

    if (!hasName && !hasEmail && !hasPhone) {
      warnings.push('CSV must have at least one of: name, email, or phone columns');
      return { valid: false, warnings };
    }

    // Check for unknown columns
    const recognizedColumns = new Set<string>();
    for (const aliases of Object.values(DEFAULT_COLUMN_MAPPINGS)) {
      aliases.forEach((alias) => recognizedColumns.add(alias));
    }

    const unknownColumns = normalizedHeaders.filter((h) => !recognizedColumns.has(h));
    if (unknownColumns.length > 0) {
      warnings.push(`Unknown columns will be ignored: ${unknownColumns.join(', ')}`);
    }

    return { valid: true, warnings };
  }
}
