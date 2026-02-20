import 'reflect-metadata';
import { IsBoolean, IsOptional, IsString, IsEnum } from 'class-validator';

/**
 * Duplicate handling strategy during CSV import
 */
export enum DuplicateHandling {
  /** Skip rows that match existing records */
  SKIP = 'skip',
  /** Update existing records with new data */
  UPDATE = 'update',
  /** Treat duplicates as errors */
  ERROR = 'error',
}

/**
 * Field used for detecting duplicates
 */
export enum DuplicateMatchField {
  PHONE = 'phone',
  EMAIL = 'email',
  PHONE_OR_EMAIL = 'phone_or_email',
}

/**
 * DTO for CSV import options
 */
export class CsvImportDto {
  @IsOptional()
  @IsEnum(DuplicateHandling)
  duplicateHandling?: DuplicateHandling = DuplicateHandling.SKIP;

  @IsOptional()
  @IsEnum(DuplicateMatchField)
  duplicateMatchField?: DuplicateMatchField = DuplicateMatchField.PHONE;

  @IsOptional()
  @IsBoolean()
  validatePhoneFormat?: boolean = true;

  @IsOptional()
  @IsBoolean()
  validateEmailFormat?: boolean = true;

  @IsOptional()
  @IsString()
  defaultLanguage?: string = 'en';

  @IsOptional()
  @IsBoolean()
  skipInvalidRows?: boolean = true;

  @IsOptional()
  @IsBoolean()
  trimWhitespace?: boolean = true;
}

/**
 * Error detail for a single row
 */
export interface CsvImportRowError {
  /** Row number in the CSV (1-indexed, excluding header) */
  rowNumber: number;
  /** Original row data */
  rowData: Record<string, string>;
  /** Error message */
  error: string;
  /** Field that caused the error (if applicable) */
  field?: string;
}

/**
 * Result of CSV import operation
 */
export interface CsvImportResult {
  /** Whether the import completed successfully */
  success: boolean;
  /** Number of customers created */
  created: number;
  /** Number of customers updated */
  updated: number;
  /** Number of rows skipped (duplicates or empty) */
  skipped: number;
  /** Number of rows that failed validation */
  failed: number;
  /** Total rows processed */
  totalRows: number;
  /** Detailed errors for failed rows */
  errors: CsvImportRowError[];
  /** Import duration in milliseconds */
  durationMs: number;
  /** Summary message */
  message: string;
}

/**
 * Parsed customer record from CSV
 */
export interface ParsedCustomerRecord {
  /** Row number in the original CSV */
  rowNumber: number;
  /** Customer name */
  name?: string;
  /** First name (if separate columns) */
  firstName?: string;
  /** Last name (if separate columns) */
  lastName?: string;
  /** Email address */
  email?: string;
  /** Phone number */
  phone?: string;
  /** Language preference */
  languagePreference?: string;
  /** Tags (comma-separated in CSV) */
  tags?: string[];
  /** VIP status */
  vip?: boolean;
  /** Notes (stored in preferences.notes) */
  notes?: string;
  /** Original raw row data */
  rawData: Record<string, string>;
  /** Validation errors for this record */
  validationErrors: string[];
  /** Whether this record is valid */
  isValid: boolean;
}

/**
 * Column mapping configuration for CSV import
 */
export interface CsvColumnMapping {
  /** CSV column name -> internal field name mapping */
  [csvColumn: string]: string | undefined;
}

/**
 * Default column mappings (supports various CSV formats)
 */
export const DEFAULT_COLUMN_MAPPINGS: Record<string, string[]> = {
  name: ['name', 'full_name', 'fullname', 'customer_name', 'customername'],
  firstName: ['first_name', 'firstname', 'given_name', 'givenname', 'fname'],
  lastName: ['last_name', 'lastname', 'family_name', 'familyname', 'surname', 'lname'],
  email: ['email', 'email_address', 'emailaddress', 'e-mail', 'e_mail'],
  phone: [
    'phone',
    'phone_number',
    'phonenumber',
    'telephone',
    'tel',
    'mobile',
    'cell',
    'cellphone',
  ],
  languagePreference: ['language', 'language_preference', 'languagepreference', 'lang', 'locale'],
  tags: ['tags', 'tag', 'labels', 'label', 'categories', 'category'],
  vip: ['vip', 'is_vip', 'isvip', 'vip_status', 'vipstatus', 'priority'],
  notes: ['notes', 'note', 'comments', 'comment', 'description', 'memo'],
};
