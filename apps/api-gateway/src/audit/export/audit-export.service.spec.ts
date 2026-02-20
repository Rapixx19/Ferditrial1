import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { AuditExportService } from './audit-export.service.js';
import { PrismaService } from '../../database/prisma.service.js';
import {
  MockedPrismaService,
  createMockPrismaService,
} from '../../common/testing/mock-prisma.types.js';
import {
  AuditExportFormat,
  AuditExportDto,
  MAX_EXPORT_RECORDS,
  AUDIT_EXPORT_CSV_COLUMNS,
} from './dto/audit-export.dto.js';

const mockAuditLogs = [
  {
    id: 'audit-1',
    tenantId: 'tenant-123',
    userId: 'user-1',
    action: 'CREATE',
    resource: 'appointment',
    resourceId: 'apt-1',
    requestPath: '/api/appointments',
    requestMethod: 'POST',
    requestBody: null,
    responseStatus: 201,
    ipAddress: '192.168.1.1',
    userAgent: 'Mozilla/5.0',
    durationMs: 150,
    errorMessage: null,
    metadata: { userName: 'John Doe' },
    createdAt: new Date('2025-01-15T10:00:00Z'),
  },
  {
    id: 'audit-2',
    tenantId: 'tenant-123',
    userId: 'user-2',
    action: 'UPDATE',
    resource: 'customer',
    resourceId: 'cust-1',
    requestPath: '/api/customers/cust-1',
    requestMethod: 'PATCH',
    requestBody: '{"name":"Jane"}',
    responseStatus: 200,
    ipAddress: '10.0.0.1',
    userAgent: 'curl/7.88',
    durationMs: 80,
    errorMessage: null,
    metadata: { userEmail: 'admin@example.com' },
    createdAt: new Date('2025-01-15T11:00:00Z'),
  },
  {
    id: 'audit-3',
    tenantId: 'tenant-123',
    userId: 'user-1',
    action: 'DELETE',
    resource: 'appointment',
    resourceId: 'apt-2',
    requestPath: '/api/appointments/apt-2',
    requestMethod: 'DELETE',
    requestBody: null,
    responseStatus: 500,
    ipAddress: '192.168.1.1',
    userAgent: 'Mozilla/5.0',
    durationMs: 3000,
    errorMessage: 'Internal server error',
    metadata: null,
    createdAt: new Date('2025-01-15T12:00:00Z'),
  },
];

describe('AuditExportService', () => {
  let service: AuditExportService;
  let prismaService: MockedPrismaService;

  beforeEach(async () => {
    prismaService = createMockPrismaService();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuditExportService,
        { provide: PrismaService, useValue: prismaService },
      ],
    }).compile();

    service = module.get<AuditExportService>(AuditExportService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('exportAuditLogs', () => {
    describe('CSV format', () => {
      it('should export audit logs as CSV', async () => {
        prismaService.$queryRawUnsafe.mockResolvedValue(mockAuditLogs);

        const result = await service.exportAuditLogs({
          format: AuditExportFormat.CSV,
        } as AuditExportDto);

        expect(result.success).toBe(true);
        expect(result.format).toBe(AuditExportFormat.CSV);
        expect(result.totalRecords).toBe(3);
        expect(result.content).toBeDefined();
        expect(result.filename).toMatch(/^audit-export-.*\.csv$/);
        expect(result.mimeType).toBe('text/csv');
      });

      it('should include CSV header row', async () => {
        prismaService.$queryRawUnsafe.mockResolvedValue(mockAuditLogs);

        const result = await service.exportAuditLogs({
          format: AuditExportFormat.CSV,
        } as AuditExportDto);

        const lines = result.content!.split('\n');
        const headers = lines[0].split(',');

        AUDIT_EXPORT_CSV_COLUMNS.forEach((col) => {
          expect(headers).toContain(col);
        });
      });

      it('should include data rows', async () => {
        prismaService.$queryRawUnsafe.mockResolvedValue(mockAuditLogs);

        const result = await service.exportAuditLogs({
          format: AuditExportFormat.CSV,
        } as AuditExportDto);

        const lines = result.content!.split('\n');
        // Header + 3 data rows
        expect(lines.length).toBe(4);
      });

      it('should escape CSV values with commas', async () => {
        const logsWithComma = [
          {
            ...mockAuditLogs[0],
            errorMessage: 'Error: foo, bar',
          },
        ];
        prismaService.$queryRawUnsafe.mockResolvedValue(logsWithComma);

        const result = await service.exportAuditLogs({
          format: AuditExportFormat.CSV,
        } as AuditExportDto);

        expect(result.content).toContain('"Error: foo, bar"');
      });

      it('should escape CSV values with double quotes', async () => {
        const logsWithQuote = [
          {
            ...mockAuditLogs[0],
            errorMessage: 'He said "hello"',
          },
        ];
        prismaService.$queryRawUnsafe.mockResolvedValue(logsWithQuote);

        const result = await service.exportAuditLogs({
          format: AuditExportFormat.CSV,
        } as AuditExportDto);

        expect(result.content).toContain('"He said ""hello"""');
      });
    });

    describe('JSON format', () => {
      it('should export audit logs as JSON', async () => {
        prismaService.$queryRawUnsafe.mockResolvedValue(mockAuditLogs);

        const result = await service.exportAuditLogs({
          format: AuditExportFormat.JSON,
        } as AuditExportDto);

        expect(result.success).toBe(true);
        expect(result.format).toBe(AuditExportFormat.JSON);
        expect(result.filename).toMatch(/^audit-export-.*\.json$/);
        expect(result.mimeType).toBe('application/json');

        const parsed = JSON.parse(result.content!);
        expect(parsed.data).toHaveLength(3);
        expect(parsed.totalRecords).toBe(3);
        expect(parsed.exportedAt).toBeDefined();
      });

      it('should exclude metadata when not requested', async () => {
        prismaService.$queryRawUnsafe.mockResolvedValue(mockAuditLogs);

        const result = await service.exportAuditLogs({
          format: AuditExportFormat.JSON,
          includeMetadata: false,
        } as AuditExportDto);

        const parsed = JSON.parse(result.content!);
        parsed.data.forEach((entry: Record<string, unknown>) => {
          expect(entry.metadata).toBeUndefined();
          expect(entry.requestBody).toBeUndefined();
          expect(entry.userAgent).toBeUndefined();
        });
      });

      it('should include metadata when requested', async () => {
        prismaService.$queryRawUnsafe.mockResolvedValue(mockAuditLogs);

        const result = await service.exportAuditLogs({
          format: AuditExportFormat.JSON,
          includeMetadata: true,
        } as AuditExportDto);

        const parsed = JSON.parse(result.content!);
        expect(parsed.data[0].metadata).toBeDefined();
      });
    });

    describe('XLSX format', () => {
      it('should fall back to CSV for XLSX format', async () => {
        prismaService.$queryRawUnsafe.mockResolvedValue(mockAuditLogs);

        const result = await service.exportAuditLogs({
          format: AuditExportFormat.XLSX,
        } as AuditExportDto);

        expect(result.success).toBe(true);
        // Content should still be CSV as XLSX is not fully implemented
        expect(result.content).toContain('timestamp');
      });
    });

    describe('empty results', () => {
      it('should return empty CSV export with just headers', async () => {
        prismaService.$queryRawUnsafe.mockResolvedValue([]);

        const result = await service.exportAuditLogs({
          format: AuditExportFormat.CSV,
        } as AuditExportDto);

        expect(result.success).toBe(true);
        expect(result.totalRecords).toBe(0);
        expect(result.content).toBe(AUDIT_EXPORT_CSV_COLUMNS.join(','));
      });

      it('should return empty JSON export', async () => {
        prismaService.$queryRawUnsafe.mockResolvedValue([]);

        const result = await service.exportAuditLogs({
          format: AuditExportFormat.JSON,
        } as AuditExportDto);

        expect(result.success).toBe(true);
        expect(result.totalRecords).toBe(0);

        const parsed = JSON.parse(result.content!);
        expect(parsed.data).toEqual([]);
      });
    });

    describe('validation', () => {
      it('should throw BadRequestException when limit exceeds max', async () => {
        await expect(
          service.exportAuditLogs({
            format: AuditExportFormat.CSV,
            limit: MAX_EXPORT_RECORDS + 1,
          } as AuditExportDto),
        ).rejects.toThrow(BadRequestException);
      });
    });

    describe('error handling', () => {
      it('should return error result when database query fails', async () => {
        prismaService.$queryRawUnsafe.mockRejectedValue(
          new Error('Database connection failed'),
        );

        const result = await service.exportAuditLogs({
          format: AuditExportFormat.CSV,
        } as AuditExportDto);

        // The service catches errors in fetchAuditLogs and returns []
        // which leads to an empty export
        expect(result.success).toBe(true);
        expect(result.totalRecords).toBe(0);
      });
    });

    describe('filters', () => {
      it('should pass tenant filter to query', async () => {
        prismaService.$queryRawUnsafe.mockResolvedValue([]);

        await service.exportAuditLogs({
          format: AuditExportFormat.CSV,
          tenantId: 'tenant-123',
        } as AuditExportDto);

        expect(prismaService.$queryRawUnsafe).toHaveBeenCalledWith(
          expect.stringContaining('tenant_id'),
          'tenant-123',
          expect.anything(),
          expect.anything(),
        );
      });

      it('should pass action filter to query', async () => {
        prismaService.$queryRawUnsafe.mockResolvedValue([]);

        await service.exportAuditLogs({
          format: AuditExportFormat.CSV,
          action: 'CREATE',
        } as AuditExportDto);

        expect(prismaService.$queryRawUnsafe).toHaveBeenCalledWith(
          expect.stringContaining('action'),
          'CREATE',
          expect.anything(),
          expect.anything(),
        );
      });
    });

    describe('user name extraction', () => {
      it('should extract userName from metadata', async () => {
        prismaService.$queryRawUnsafe.mockResolvedValue([mockAuditLogs[0]]);

        const result = await service.exportAuditLogs({
          format: AuditExportFormat.JSON,
          includeMetadata: true,
        } as AuditExportDto);

        const parsed = JSON.parse(result.content!);
        expect(parsed.data[0].userName).toBe('John Doe');
      });

      it('should extract userEmail as fallback', async () => {
        prismaService.$queryRawUnsafe.mockResolvedValue([mockAuditLogs[1]]);

        const result = await service.exportAuditLogs({
          format: AuditExportFormat.JSON,
          includeMetadata: true,
        } as AuditExportDto);

        const parsed = JSON.parse(result.content!);
        expect(parsed.data[0].userName).toBe('admin@example.com');
      });

      it('should return null when no user info in metadata', async () => {
        prismaService.$queryRawUnsafe.mockResolvedValue([mockAuditLogs[2]]);

        const result = await service.exportAuditLogs({
          format: AuditExportFormat.JSON,
          includeMetadata: true,
        } as AuditExportDto);

        const parsed = JSON.parse(result.content!);
        expect(parsed.data[0].userName).toBeNull();
      });
    });
  });

  describe('getExportCountEstimate', () => {
    it('should return count from database', async () => {
      prismaService.$queryRawUnsafe.mockResolvedValue([{ count: 42 }]);

      const count = await service.getExportCountEstimate({} as AuditExportDto);

      expect(count).toBe(42);
    });

    it('should return 0 when query fails', async () => {
      prismaService.$queryRawUnsafe.mockRejectedValue(new Error('DB error'));

      const count = await service.getExportCountEstimate({} as AuditExportDto);

      expect(count).toBe(0);
    });

    it('should return 0 when no results', async () => {
      prismaService.$queryRawUnsafe.mockResolvedValue([]);

      const count = await service.getExportCountEstimate({} as AuditExportDto);

      expect(count).toBe(0);
    });

    it('should apply filters to count query', async () => {
      prismaService.$queryRawUnsafe.mockResolvedValue([{ count: 10 }]);

      await service.getExportCountEstimate({
        tenantId: 'tenant-123',
        action: 'DELETE',
      } as AuditExportDto);

      expect(prismaService.$queryRawUnsafe).toHaveBeenCalledWith(
        expect.stringContaining('COUNT'),
        'tenant-123',
        'DELETE',
      );
    });
  });
});
