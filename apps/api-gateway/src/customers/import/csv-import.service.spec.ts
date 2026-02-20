import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, ConflictException } from '@nestjs/common';
import { CsvImportService } from './csv-import.service';
import { CsvParserService } from './csv-parser.service';
import { PrismaService } from '../../database/prisma.service';
import { DuplicateHandling, DuplicateMatchField, ParsedCustomerRecord } from './dto/csv-import.dto';

// ============================================================================
// MOCK DATA
// ============================================================================

const mockTenantId = 'tenant-123';

const mockTenant = {
  id: mockTenantId,
  name: 'Test Business',
};

const mockCustomer = {
  id: 'customer-123',
  tenantId: mockTenantId,
  name: 'John Doe',
  email: 'john@example.com',
  phone: '+1234567890',
  preferences: {},
};

const validParsedRecord: ParsedCustomerRecord = {
  rowNumber: 1,
  isValid: true,
  validationErrors: [],
  name: 'John Doe',
  email: 'john@example.com',
  phone: '+1234567890',
  languagePreference: 'en',
  tags: ['vip'],
  vip: true,
  notes: 'Important customer',
  rawData: { name: 'John Doe', email: 'john@example.com', phone: '+1234567890' },
};

const invalidParsedRecord: ParsedCustomerRecord = {
  rowNumber: 2,
  isValid: false,
  validationErrors: ['Invalid email format'],
  name: 'Jane Doe',
  email: 'invalid-email',
  phone: '+0987654321',
  rawData: { name: 'Jane Doe', email: 'invalid-email', phone: '+0987654321' },
};

// ============================================================================
// TEST SUITE
// ============================================================================

type MockTxClient = {
  customer: {
    findFirst: jest.Mock;
    findUnique: jest.Mock;
    create: jest.Mock;
    update: jest.Mock;
  };
};

type MockPrismaService = {
  tenant: { findUnique: jest.Mock };
  customer: {
    findFirst: jest.Mock;
    findUnique: jest.Mock;
    create: jest.Mock;
    update: jest.Mock;
  };
  $transaction: jest.Mock;
  _txClient: MockTxClient;
};

type MockCsvParserService = {
  parseCSV: jest.Mock;
};

describe('CsvImportService', () => {
  let service: CsvImportService;
  let prisma: MockPrismaService;
  let csvParser: MockCsvParserService;

  // Helper to get the transaction client mock
  const getTxClient = () => prisma._txClient;

  beforeEach(async () => {
    // Create a mock transaction client that mirrors prisma's structure
    const mockTxClient: MockTxClient = {
      customer: {
        findFirst: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
    };

    const mockPrisma = {
      tenant: { findUnique: jest.fn() },
      customer: {
        findFirst: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      // Mock $transaction to execute the callback with our mock tx client
      $transaction: jest.fn().mockImplementation(async (callback: (tx: MockTxClient) => Promise<void>) => {
        return callback(mockTxClient);
      }),
      // Expose the tx client for test assertions
      _txClient: mockTxClient,
    };

    const mockCsvParser = {
      parseCSV: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CsvImportService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: CsvParserService, useValue: mockCsvParser },
      ],
    }).compile();

    service = module.get<CsvImportService>(CsvImportService);
    prisma = module.get<PrismaService>(PrismaService) as unknown as MockPrismaService;
    csvParser = module.get<CsvParserService>(CsvParserService) as unknown as MockCsvParserService;
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // ==========================================================================
  // IMPORT FROM BUFFER
  // ==========================================================================

  describe('importFromBuffer', () => {
    it('should import valid customers successfully', async () => {
      const txClient = getTxClient();
      prisma.tenant.findUnique.mockResolvedValue(mockTenant as any);
      csvParser.parseCSV.mockReturnValue([validParsedRecord]);
      txClient.customer.findFirst.mockResolvedValue(null);
      txClient.customer.create.mockResolvedValue(mockCustomer as any);

      const buffer = Buffer.from('name,email,phone\nJohn Doe,john@example.com,+1234567890');
      const result = await service.importFromBuffer(mockTenantId, buffer);

      expect(result.success).toBe(true);
      expect(result.created).toBe(1);
      expect(result.totalRows).toBe(1);
      expect(txClient.customer.create).toHaveBeenCalled();
    });

    it('should throw BadRequestException when tenant not found', async () => {
      prisma.tenant.findUnique.mockResolvedValue(null);

      const buffer = Buffer.from('name,email,phone');

      await expect(service.importFromBuffer(mockTenantId, buffer)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should skip invalid rows when skipInvalidRows is true', async () => {
      const txClient = getTxClient();
      prisma.tenant.findUnique.mockResolvedValue(mockTenant as any);
      csvParser.parseCSV.mockReturnValue([validParsedRecord, invalidParsedRecord]);
      txClient.customer.findFirst.mockResolvedValue(null);
      txClient.customer.create.mockResolvedValue(mockCustomer as any);

      const buffer = Buffer.from('csv data');
      const result = await service.importFromBuffer(mockTenantId, buffer, {
        skipInvalidRows: true,
      });

      expect(result.created).toBe(1);
      expect(result.skipped).toBe(1);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0].error).toContain('Invalid email format');
    });

    it('should include duration in result', async () => {
      const txClient = getTxClient();
      prisma.tenant.findUnique.mockResolvedValue(mockTenant as any);
      csvParser.parseCSV.mockReturnValue([validParsedRecord]);
      txClient.customer.findFirst.mockResolvedValue(null);
      txClient.customer.create.mockResolvedValue(mockCustomer as any);

      const buffer = Buffer.from('csv data');
      const result = await service.importFromBuffer(mockTenantId, buffer);

      expect(result.durationMs).toBeGreaterThanOrEqual(0);
    });
  });

  // ==========================================================================
  // IMPORT FROM STRING
  // ==========================================================================

  describe('importFromString', () => {
    it('should import from CSV string', async () => {
      const txClient = getTxClient();
      prisma.tenant.findUnique.mockResolvedValue(mockTenant as any);
      csvParser.parseCSV.mockReturnValue([validParsedRecord]);
      txClient.customer.findFirst.mockResolvedValue(null);
      txClient.customer.create.mockResolvedValue(mockCustomer as any);

      const csvString = 'name,email,phone\nJohn Doe,john@example.com,+1234567890';
      const result = await service.importFromString(mockTenantId, csvString);

      expect(result.success).toBe(true);
      expect(result.created).toBe(1);
    });
  });

  // ==========================================================================
  // DUPLICATE HANDLING
  // ==========================================================================

  describe('duplicate handling', () => {
    describe('DuplicateHandling.SKIP', () => {
      it('should skip duplicate customers', async () => {
        const txClient = getTxClient();
        prisma.tenant.findUnique.mockResolvedValue(mockTenant as any);
        csvParser.parseCSV.mockReturnValue([validParsedRecord]);
        txClient.customer.findFirst.mockResolvedValue(mockCustomer as any);

        const buffer = Buffer.from('csv data');
        const result = await service.importFromBuffer(mockTenantId, buffer, {
          duplicateHandling: DuplicateHandling.SKIP,
        });

        expect(result.skipped).toBe(1);
        expect(result.created).toBe(0);
        expect(txClient.customer.create).not.toHaveBeenCalled();
      });
    });

    describe('DuplicateHandling.UPDATE', () => {
      it('should update duplicate customers', async () => {
        const txClient = getTxClient();
        prisma.tenant.findUnique.mockResolvedValue(mockTenant as any);
        csvParser.parseCSV.mockReturnValue([validParsedRecord]);
        txClient.customer.findFirst.mockResolvedValue(mockCustomer as any);
        txClient.customer.findUnique.mockResolvedValue(mockCustomer as any);
        txClient.customer.update.mockResolvedValue(mockCustomer as any);

        const buffer = Buffer.from('csv data');
        const result = await service.importFromBuffer(mockTenantId, buffer, {
          duplicateHandling: DuplicateHandling.UPDATE,
        });

        expect(result.updated).toBe(1);
        expect(result.created).toBe(0);
        expect(txClient.customer.update).toHaveBeenCalled();
      });
    });

    describe('DuplicateHandling.ERROR', () => {
      it('should fail on duplicate customers', async () => {
        const txClient = getTxClient();
        prisma.tenant.findUnique.mockResolvedValue(mockTenant as any);
        csvParser.parseCSV.mockReturnValue([validParsedRecord]);
        txClient.customer.findFirst.mockResolvedValue(mockCustomer as any);

        const buffer = Buffer.from('csv data');
        const result = await service.importFromBuffer(mockTenantId, buffer, {
          duplicateHandling: DuplicateHandling.ERROR,
        });

        expect(result.failed).toBe(1);
        expect(result.errors).toHaveLength(1);
        expect(result.errors[0].error).toContain('Duplicate');
      });
    });
  });

  // ==========================================================================
  // DUPLICATE MATCH FIELD
  // ==========================================================================

  describe('duplicate match field', () => {
    it('should match by phone number', async () => {
      const txClient = getTxClient();
      prisma.tenant.findUnique.mockResolvedValue(mockTenant as any);
      csvParser.parseCSV.mockReturnValue([validParsedRecord]);
      txClient.customer.findFirst.mockResolvedValue(mockCustomer as any);

      const buffer = Buffer.from('csv data');
      await service.importFromBuffer(mockTenantId, buffer, {
        duplicateMatchField: DuplicateMatchField.PHONE,
      });

      expect(txClient.customer.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            OR: expect.arrayContaining([{ phone: validParsedRecord.phone }]),
          }),
        }),
      );
    });

    it('should match by email', async () => {
      const txClient = getTxClient();
      prisma.tenant.findUnique.mockResolvedValue(mockTenant as any);
      csvParser.parseCSV.mockReturnValue([validParsedRecord]);
      txClient.customer.findFirst.mockResolvedValue(null);
      txClient.customer.create.mockResolvedValue(mockCustomer as any);

      const buffer = Buffer.from('csv data');
      await service.importFromBuffer(mockTenantId, buffer, {
        duplicateMatchField: DuplicateMatchField.EMAIL,
      });

      expect(txClient.customer.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            OR: expect.arrayContaining([{ email: validParsedRecord.email }]),
          }),
        }),
      );
    });

    it('should match by phone or email', async () => {
      const txClient = getTxClient();
      prisma.tenant.findUnique.mockResolvedValue(mockTenant as any);
      csvParser.parseCSV.mockReturnValue([validParsedRecord]);
      txClient.customer.findFirst.mockResolvedValue(null);
      txClient.customer.create.mockResolvedValue(mockCustomer as any);

      const buffer = Buffer.from('csv data');
      await service.importFromBuffer(mockTenantId, buffer, {
        duplicateMatchField: DuplicateMatchField.PHONE_OR_EMAIL,
      });

      expect(txClient.customer.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            OR: expect.arrayContaining([
              { phone: validParsedRecord.phone },
              { email: validParsedRecord.email },
            ]),
          }),
        }),
      );
    });
  });

  // ==========================================================================
  // CUSTOMER CREATION
  // ==========================================================================

  describe('customer creation', () => {
    it('should create customer with all fields', async () => {
      const txClient = getTxClient();
      prisma.tenant.findUnique.mockResolvedValue(mockTenant as any);
      csvParser.parseCSV.mockReturnValue([validParsedRecord]);
      txClient.customer.findFirst.mockResolvedValue(null);
      txClient.customer.create.mockResolvedValue(mockCustomer as any);

      const buffer = Buffer.from('csv data');
      await service.importFromBuffer(mockTenantId, buffer);

      expect(txClient.customer.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenantId: mockTenantId,
          name: validParsedRecord.name,
          email: validParsedRecord.email,
          phone: validParsedRecord.phone,
          languagePreference: validParsedRecord.languagePreference,
          tags: validParsedRecord.tags,
          vip: validParsedRecord.vip,
          preferences: expect.objectContaining({
            notes: validParsedRecord.notes,
          }),
        }),
      });
    });

    it('should handle creation errors', async () => {
      const txClient = getTxClient();
      prisma.tenant.findUnique.mockResolvedValue(mockTenant as any);
      csvParser.parseCSV.mockReturnValue([validParsedRecord]);
      txClient.customer.findFirst.mockResolvedValue(null);
      txClient.customer.create.mockRejectedValue(new Error('Database error'));

      const buffer = Buffer.from('csv data');
      const result = await service.importFromBuffer(mockTenantId, buffer);

      expect(result.failed).toBe(1);
      expect(result.errors[0].error).toContain('Database error');
    });
  });

  // ==========================================================================
  // DRY RUN
  // ==========================================================================

  describe('dryRun', () => {
    it('should perform dry run without database changes', async () => {
      csvParser.parseCSV.mockReturnValue([validParsedRecord]);
      prisma.customer.findFirst.mockResolvedValue(null);

      const buffer = Buffer.from('csv data');
      const result = await service.dryRun(mockTenantId, buffer);

      expect(result.created).toBe(1);
      expect(result.message).toContain('Dry run');
      expect(prisma.customer.create).not.toHaveBeenCalled();
    });

    it('should detect duplicates in dry run', async () => {
      csvParser.parseCSV.mockReturnValue([validParsedRecord]);
      prisma.customer.findFirst.mockResolvedValue(mockCustomer as any);

      const buffer = Buffer.from('csv data');
      const result = await service.dryRun(mockTenantId, buffer, {
        duplicateHandling: DuplicateHandling.SKIP,
      });

      expect(result.skipped).toBe(1);
      expect(result.created).toBe(0);
    });

    it('should count updates in dry run', async () => {
      csvParser.parseCSV.mockReturnValue([validParsedRecord]);
      prisma.customer.findFirst.mockResolvedValue(mockCustomer as any);

      const buffer = Buffer.from('csv data');
      const result = await service.dryRun(mockTenantId, buffer, {
        duplicateHandling: DuplicateHandling.UPDATE,
      });

      expect(result.updated).toBe(1);
    });

    it('should report errors in dry run', async () => {
      csvParser.parseCSV.mockReturnValue([validParsedRecord]);
      prisma.customer.findFirst.mockResolvedValue(mockCustomer as any);

      const buffer = Buffer.from('csv data');
      const result = await service.dryRun(mockTenantId, buffer, {
        duplicateHandling: DuplicateHandling.ERROR,
      });

      expect(result.failed).toBe(1);
      expect(result.errors).toHaveLength(1);
    });
  });

  // ==========================================================================
  // BATCH PROCESSING
  // ==========================================================================

  describe('batch processing', () => {
    it('should process records in batches', async () => {
      const txClient = getTxClient();
      // Create 150 records to test batching (BATCH_SIZE is 100)
      const manyRecords = Array.from({ length: 150 }, (_, i) => ({
        ...validParsedRecord,
        rowNumber: i + 1,
        email: `user${i}@example.com`,
        phone: `+100000000${i.toString().padStart(2, '0')}`,
      }));

      prisma.tenant.findUnique.mockResolvedValue(mockTenant as any);
      csvParser.parseCSV.mockReturnValue(manyRecords);
      txClient.customer.findFirst.mockResolvedValue(null);
      txClient.customer.create.mockResolvedValue(mockCustomer as any);

      const buffer = Buffer.from('csv data');
      const result = await service.importFromBuffer(mockTenantId, buffer);

      expect(result.created).toBe(150);
      expect(txClient.customer.create).toHaveBeenCalledTimes(150);
    });
  });

  // ==========================================================================
  // RESULT MESSAGE
  // ==========================================================================

  describe('result message', () => {
    it('should generate appropriate success message', async () => {
      const txClient = getTxClient();
      prisma.tenant.findUnique.mockResolvedValue(mockTenant as any);
      csvParser.parseCSV.mockReturnValue([validParsedRecord]);
      txClient.customer.findFirst.mockResolvedValue(null);
      txClient.customer.create.mockResolvedValue(mockCustomer as any);

      const buffer = Buffer.from('csv data');
      const result = await service.importFromBuffer(mockTenantId, buffer);

      expect(result.message).toContain('1 customer created');
    });

    it('should handle plural forms correctly', async () => {
      const txClient = getTxClient();
      const twoRecords = [
        { ...validParsedRecord, email: 'a@example.com', phone: '+1' },
        { ...validParsedRecord, rowNumber: 2, email: 'b@example.com', phone: '+2' },
      ];

      prisma.tenant.findUnique.mockResolvedValue(mockTenant as any);
      csvParser.parseCSV.mockReturnValue(twoRecords);
      txClient.customer.findFirst.mockResolvedValue(null);
      txClient.customer.create.mockResolvedValue(mockCustomer as any);

      const buffer = Buffer.from('csv data');
      const result = await service.importFromBuffer(mockTenantId, buffer);

      expect(result.message).toContain('2 customers created');
    });

    it('should indicate no records processed', async () => {
      prisma.tenant.findUnique.mockResolvedValue(mockTenant as any);
      csvParser.parseCSV.mockReturnValue([]);

      const buffer = Buffer.from('csv data');
      const result = await service.importFromBuffer(mockTenantId, buffer);

      expect(result.message).toContain('No records were processed');
    });
  });
});
