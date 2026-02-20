import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { CsvParserService } from './csv-parser.service.js';

describe('CsvParserService', () => {
  let service: CsvParserService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [CsvParserService],
    }).compile();

    service = module.get<CsvParserService>(CsvParserService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('parseCSVString', () => {
    it('should parse valid CSV with standard headers', () => {
      const csv = [
        'name,email,phone',
        'John Doe,john@example.com,+1234567890',
        'Jane Smith,jane@example.com,+0987654321',
      ].join('\n');

      const result = service.parseCSVString(csv);

      expect(result).toHaveLength(2);
      expect(result[0].name).toBe('John Doe');
      expect(result[0].email).toBe('john@example.com');
      expect(result[0].phone).toBe('+1234567890');
      expect(result[0].isValid).toBe(true);
    });

    it('should parse CSV with separate first/last name columns', () => {
      const csv = [
        'first_name,last_name,email',
        'John,Doe,john@example.com',
      ].join('\n');

      const result = service.parseCSVString(csv);

      expect(result[0].name).toBe('John Doe');
      expect(result[0].firstName).toBe('John');
      expect(result[0].lastName).toBe('Doe');
    });

    it('should handle first name only', () => {
      const csv = ['first_name,email', 'John,john@example.com'].join('\n');

      const result = service.parseCSVString(csv);

      expect(result[0].name).toBe('John');
    });

    it('should parse tags from comma-separated values', () => {
      const csv = [
        'name,email,tags',
        'John Doe,john@example.com,"premium,loyal,vip"',
      ].join('\n');

      const result = service.parseCSVString(csv);

      expect(result[0].tags).toEqual(['premium', 'loyal', 'vip']);
    });

    it('should parse tags separated by semicolons', () => {
      const csv = [
        'name,email,tags',
        'John Doe,john@example.com,"premium;loyal"',
      ].join('\n');

      const result = service.parseCSVString(csv);

      expect(result[0].tags).toEqual(['premium', 'loyal']);
    });

    it('should parse VIP status from various truthy values', () => {
      const csv = [
        'name,email,vip',
        'A,a@a.com,true',
        'B,b@b.com,yes',
        'C,c@c.com,1',
        'D,d@d.com,false',
        'E,e@e.com,no',
      ].join('\n');

      const result = service.parseCSVString(csv);

      expect(result[0].vip).toBe(true);
      expect(result[1].vip).toBe(true);
      expect(result[2].vip).toBe(true);
      expect(result[3].vip).toBe(false);
      expect(result[4].vip).toBe(false);
    });

    it('should validate email format', () => {
      const csv = [
        'name,email',
        'John Doe,not-an-email',
      ].join('\n');

      const result = service.parseCSVString(csv);

      expect(result[0].isValid).toBe(false);
      expect(result[0].validationErrors.length).toBeGreaterThan(0);
      expect(result[0].validationErrors[0]).toContain('Invalid email format');
    });

    it('should skip email validation when disabled', () => {
      const csv = [
        'name,email',
        'John Doe,not-an-email',
      ].join('\n');

      const result = service.parseCSVString(csv, { validateEmailFormat: false });

      expect(result[0].isValid).toBe(true);
    });

    it('should validate phone format', () => {
      const csv = [
        'name,phone',
        'John Doe,12345',
      ].join('\n');

      const result = service.parseCSVString(csv);

      expect(result[0].isValid).toBe(false);
      expect(result[0].validationErrors[0]).toContain('Invalid phone format');
    });

    it('should skip phone validation when disabled', () => {
      const csv = [
        'name,phone',
        'John Doe,12345',
      ].join('\n');

      const result = service.parseCSVString(csv, { validatePhoneFormat: false });

      expect(result[0].isValid).toBe(true);
    });

    it('should mark rows without identifiers as invalid', () => {
      const csv = [
        'tags,notes',
        'premium,Some note',
      ].join('\n');

      const result = service.parseCSVString(csv);

      expect(result[0].isValid).toBe(false);
      expect(result[0].validationErrors[0]).toContain(
        'at least a name, email, or phone',
      );
    });

    it('should throw BadRequestException for invalid CSV', () => {
      const invalidCsv = '"unclosed quote';

      expect(() => {
        service.parseCSVString(invalidCsv);
      }).toThrow(BadRequestException);
    });

    it('should throw BadRequestException for empty CSV', () => {
      const emptyCsv = 'name,email,phone\n';

      expect(() => {
        service.parseCSVString(emptyCsv);
      }).toThrow(BadRequestException);
    });

    it('should include row numbers starting from 2', () => {
      const csv = [
        'name,email',
        'Alice,alice@example.com',
        'Bob,bob@example.com',
      ].join('\n');

      const result = service.parseCSVString(csv);

      expect(result[0].rowNumber).toBe(2); // Header is row 1
      expect(result[1].rowNumber).toBe(3);
    });

    it('should include raw data for each record', () => {
      const csv = ['name,email', 'John Doe,john@example.com'].join('\n');

      const result = service.parseCSVString(csv);

      expect(result[0].rawData).toEqual({
        name: 'John Doe',
        email: 'john@example.com',
      });
    });

    it('should use default language preference when not specified', () => {
      const csv = ['name,email', 'John,john@example.com'].join('\n');

      const result = service.parseCSVString(csv);

      expect(result[0].languagePreference).toBe('en');
    });

    it('should use custom default language from options', () => {
      const csv = ['name,email', 'John,john@example.com'].join('\n');

      const result = service.parseCSVString(csv, { defaultLanguage: 'de' });

      expect(result[0].languagePreference).toBe('de');
    });

    it('should handle alternative column name aliases', () => {
      const csv = [
        'full_name,email_address,telephone',
        'John Doe,john@example.com,+1234567890',
      ].join('\n');

      const result = service.parseCSVString(csv);

      expect(result[0].name).toBe('John Doe');
      expect(result[0].email).toBe('john@example.com');
      expect(result[0].phone).toBe('+1234567890');
    });

    it('should normalize email to lowercase', () => {
      const csv = [
        'name,email',
        'John,JOHN@Example.COM',
      ].join('\n');

      const result = service.parseCSVString(csv);

      expect(result[0].email).toBe('john@example.com');
    });

    it('should extract notes field', () => {
      const csv = [
        'name,email,notes',
        'John,john@example.com,VIP customer',
      ].join('\n');

      const result = service.parseCSVString(csv);

      expect(result[0].notes).toBe('VIP customer');
    });
  });

  describe('parseCSV', () => {
    it('should parse Buffer input', () => {
      const csv = 'name,email\nJohn,john@example.com';
      const buffer = Buffer.from(csv, 'utf-8');

      const result = service.parseCSV(buffer);

      expect(result).toHaveLength(1);
      expect(result[0].name).toBe('John');
    });
  });

  describe('normalizePhone', () => {
    it('should return empty string for empty input', () => {
      expect(service.normalizePhone('')).toBe('');
    });

    it('should keep valid E.164 numbers unchanged', () => {
      expect(service.normalizePhone('+1234567890')).toBe('+1234567890');
    });

    it('should convert 10-digit US number', () => {
      expect(service.normalizePhone('1234567890')).toBe('+11234567890');
    });

    it('should convert 11-digit US number starting with 1', () => {
      expect(service.normalizePhone('11234567890')).toBe('+11234567890');
    });

    it('should remove dashes and spaces', () => {
      expect(service.normalizePhone('+1 234-567-8901')).toBe('+12345678901');
    });

    it('should remove parentheses', () => {
      expect(service.normalizePhone('(123) 456-7890')).toBe('+11234567890');
    });

    it('should handle international format starting with 00', () => {
      expect(service.normalizePhone('0044207123456')).toBe('+44207123456');
    });

    it('should remove dots from phone numbers', () => {
      expect(service.normalizePhone('123.456.7890')).toBe('+11234567890');
    });
  });

  describe('generateTemplate', () => {
    it('should return CSV with header and example row', () => {
      const template = service.generateTemplate();
      const lines = template.split('\n');

      expect(lines).toHaveLength(2);
      expect(lines[0]).toContain('name');
      expect(lines[0]).toContain('email');
      expect(lines[0]).toContain('phone');
      expect(lines[1]).toContain('John Doe');
    });
  });

  describe('generateTemplateWithSeparateNames', () => {
    it('should return CSV with first_name and last_name columns', () => {
      const template = service.generateTemplateWithSeparateNames();
      const lines = template.split('\n');

      expect(lines[0]).toContain('first_name');
      expect(lines[0]).toContain('last_name');
      expect(lines[1]).toContain('John');
      expect(lines[1]).toContain('Doe');
    });
  });

  describe('validateHeaders', () => {
    it('should return valid when required columns present', () => {
      const result = service.validateHeaders(['name', 'email', 'phone']);

      expect(result.valid).toBe(true);
    });

    it('should return valid with just name column', () => {
      const result = service.validateHeaders(['name']);

      expect(result.valid).toBe(true);
    });

    it('should return valid with just email column', () => {
      const result = service.validateHeaders(['email']);

      expect(result.valid).toBe(true);
    });

    it('should return valid with just phone column', () => {
      const result = service.validateHeaders(['phone']);

      expect(result.valid).toBe(true);
    });

    it('should return valid with first_name column', () => {
      const result = service.validateHeaders(['first_name', 'last_name']);

      expect(result.valid).toBe(true);
    });

    it('should return invalid when no identifier columns present', () => {
      const result = service.validateHeaders(['tags', 'notes']);

      expect(result.valid).toBe(false);
      expect(result.warnings.length).toBeGreaterThan(0);
    });

    it('should warn about unknown columns', () => {
      const result = service.validateHeaders([
        'name',
        'email',
        'custom_field',
      ]);

      expect(result.valid).toBe(true);
      expect(result.warnings.some((w) => w.includes('Unknown columns'))).toBe(
        true,
      );
    });
  });
});
