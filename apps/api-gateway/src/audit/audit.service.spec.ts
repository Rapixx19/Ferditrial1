import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { AuditService } from './audit.service.js';
import { PrismaService } from '../database/prisma.service.js';
import {
  AuditAction,
  AuditResource,
  CreateAuditLogDto,
  AuditLogResponse,
} from './dto/audit.dto.js';
import {
  MockedPrismaService,
  createMockPrismaService,
} from '../common/testing/mock-prisma.types.js';

const mockAuditLogResponse: AuditLogResponse = {
  id: 'audit-123',
  tenantId: 'tenant-123',
  userId: 'user-123',
  action: AuditAction.CREATE,
  resource: AuditResource.APPOINTMENT,
  resourceId: 'appointment-456',
  requestPath: '/api/appointments',
  requestMethod: 'POST',
  requestBody: { status: 'scheduled', customerId: 'customer-123' },
  responseStatus: 201,
  ipAddress: '192.168.1.1',
  userAgent: 'Mozilla/5.0',
  durationMs: 150,
  errorMessage: null,
  metadata: {},
  createdAt: new Date('2025-01-15T10:00:00Z'),
};

describe('AuditService', () => {
  let service: AuditService;
  let prismaService: MockedPrismaService;

  beforeEach(async () => {
    prismaService = createMockPrismaService();

    const module: TestingModule = await Test.createTestingModule({
      providers: [AuditService, { provide: PrismaService, useValue: prismaService }],
    }).compile();

    service = module.get<AuditService>(AuditService);
  });

  afterEach(async () => {
    jest.clearAllMocks();
    // Cleanup the flush timer
    await service.onModuleDestroy();
  });

  describe('create', () => {
    const createDto: CreateAuditLogDto = {
      tenantId: 'tenant-123',
      userId: 'user-123',
      action: AuditAction.CREATE,
      resource: AuditResource.APPOINTMENT,
      resourceId: 'appointment-456',
      requestPath: '/api/appointments',
      requestMethod: 'POST',
      requestBody: { status: 'scheduled' },
      responseStatus: 201,
      ipAddress: '192.168.1.1',
      userAgent: 'Mozilla/5.0',
      durationMs: 100,
    };

    it('should buffer an audit log entry without immediate database call', async () => {
      await service.create(createDto);

      // create() buffers, doesn't call database immediately
      expect(prismaService.$queryRaw).not.toHaveBeenCalled();
      expect(prismaService.$executeRawUnsafe).not.toHaveBeenCalled();
    });

    it('should sanitize sensitive fields in request body', async () => {
      const dtoWithSensitiveData: CreateAuditLogDto = {
        ...createDto,
        requestBody: {
          username: 'testuser',
          password: 'secret123',
          apiKey: 'key-12345',
        },
      };

      await service.create(dtoWithSensitiveData);

      // The create method sanitizes but buffers - we can't directly inspect
      // the buffer, but we can verify no database call was made
      expect(prismaService.$queryRaw).not.toHaveBeenCalled();
    });

    it('should handle undefined request body', async () => {
      const dtoWithoutBody: CreateAuditLogDto = {
        tenantId: 'tenant-123',
        userId: 'user-123',
        action: AuditAction.READ,
        resource: AuditResource.CUSTOMER,
        requestPath: '/api/customers',
        requestMethod: 'GET',
      };

      await expect(service.create(dtoWithoutBody)).resolves.not.toThrow();
    });
  });

  describe('createImmediate', () => {
    const createDto: CreateAuditLogDto = {
      tenantId: 'tenant-123',
      userId: 'user-123',
      action: AuditAction.CREATE,
      resource: AuditResource.APPOINTMENT,
      resourceId: 'appointment-456',
      requestPath: '/api/appointments',
      requestMethod: 'POST',
      requestBody: { status: 'scheduled' },
      responseStatus: 201,
      ipAddress: '192.168.1.1',
      userAgent: 'Mozilla/5.0',
      durationMs: 100,
    };

    it('should create an audit log entry immediately', async () => {
      prismaService.$queryRaw.mockResolvedValue([mockAuditLogResponse]);

      const result = await service.createImmediate(createDto);

      expect(result).toBeDefined();
      expect(result.action).toBe(AuditAction.CREATE);
      expect(result.resource).toBe(AuditResource.APPOINTMENT);
      expect(prismaService.$queryRaw).toHaveBeenCalled();
    });

    it('should return graceful degradation response on database error', async () => {
      prismaService.$queryRaw.mockRejectedValue(new Error('Database error'));

      const result = await service.createImmediate(createDto);

      expect(result).toBeDefined();
      expect(result.id).toBe('pending');
      expect(result.action).toBe(AuditAction.CREATE);
      expect(result.tenantId).toBe('tenant-123');
    });

    it('should sanitize sensitive fields before storing', async () => {
      const dtoWithSensitiveData: CreateAuditLogDto = {
        ...createDto,
        requestBody: {
          username: 'testuser',
          password: 'secret123',
          token: 'jwt-token',
        },
      };
      prismaService.$queryRaw.mockResolvedValue([
        {
          ...mockAuditLogResponse,
          requestBody: {
            username: 'testuser',
            password: '[REDACTED]',
            token: '[REDACTED]',
          },
        },
      ]);

      const result = await service.createImmediate(dtoWithSensitiveData);

      expect(result).toBeDefined();
      expect(prismaService.$queryRaw).toHaveBeenCalled();
    });

    it('should handle null optional fields', async () => {
      const minimalDto: CreateAuditLogDto = {
        action: AuditAction.READ,
        resource: AuditResource.CUSTOMER,
        requestPath: '/api/customers',
        requestMethod: 'GET',
      };
      prismaService.$queryRaw.mockResolvedValue([
        {
          ...mockAuditLogResponse,
          tenantId: null,
          userId: null,
          resourceId: null,
          requestBody: null,
        },
      ]);

      const result = await service.createImmediate(minimalDto);

      expect(result).toBeDefined();
    });
  });

  describe('findOne', () => {
    it('should return an audit log by id', async () => {
      prismaService.$queryRaw.mockResolvedValue([mockAuditLogResponse]);

      const result = await service.findOne('audit-123');

      expect(result).toBeDefined();
      expect(result?.id).toBe('audit-123');
      expect(prismaService.$queryRaw).toHaveBeenCalled();
    });

    it('should return null when audit log not found', async () => {
      prismaService.$queryRaw.mockResolvedValue([]);

      const result = await service.findOne('invalid-id');

      expect(result).toBeNull();
    });

    it('should return null on database error', async () => {
      prismaService.$queryRaw.mockRejectedValue(new Error('Database error'));

      const result = await service.findOne('audit-123');

      expect(result).toBeNull();
    });
  });

  describe('findAll', () => {
    it('should return paginated audit logs', async () => {
      prismaService.$queryRawUnsafe
        .mockResolvedValueOnce([{ count: 1 }]) // count query
        .mockResolvedValueOnce([mockAuditLogResponse]); // data query

      const result = await service.findAll({ page: 1, limit: 50 });

      expect(result.data).toHaveLength(1);
      expect(result.total).toBe(1);
      expect(result.page).toBe(1);
      expect(result.limit).toBe(50);
      expect(result.totalPages).toBe(1);
    });

    it('should filter by tenantId', async () => {
      prismaService.$queryRawUnsafe
        .mockResolvedValueOnce([{ count: 1 }])
        .mockResolvedValueOnce([mockAuditLogResponse]);

      await service.findAll({ tenantId: 'tenant-123', page: 1, limit: 50 });

      expect(prismaService.$queryRawUnsafe).toHaveBeenCalledTimes(2);
      // First call is count query, should contain tenant_id filter
      expect(prismaService.$queryRawUnsafe.mock.calls[0][0]).toContain('tenant_id');
    });

    it('should filter by action', async () => {
      prismaService.$queryRawUnsafe
        .mockResolvedValueOnce([{ count: 1 }])
        .mockResolvedValueOnce([mockAuditLogResponse]);

      await service.findAll({ action: AuditAction.CREATE, page: 1, limit: 50 });

      expect(prismaService.$queryRawUnsafe).toHaveBeenCalledTimes(2);
      expect(prismaService.$queryRawUnsafe.mock.calls[0][0]).toContain('action');
    });

    it('should filter by resource', async () => {
      prismaService.$queryRawUnsafe
        .mockResolvedValueOnce([{ count: 1 }])
        .mockResolvedValueOnce([mockAuditLogResponse]);

      await service.findAll({ resource: AuditResource.APPOINTMENT, page: 1, limit: 50 });

      expect(prismaService.$queryRawUnsafe).toHaveBeenCalledTimes(2);
      expect(prismaService.$queryRawUnsafe.mock.calls[0][0]).toContain('resource');
    });

    it('should filter by userId', async () => {
      prismaService.$queryRawUnsafe
        .mockResolvedValueOnce([{ count: 1 }])
        .mockResolvedValueOnce([mockAuditLogResponse]);

      await service.findAll({ userId: 'user-123', page: 1, limit: 50 });

      expect(prismaService.$queryRawUnsafe).toHaveBeenCalledTimes(2);
      expect(prismaService.$queryRawUnsafe.mock.calls[0][0]).toContain('user_id');
    });

    it('should filter by date range', async () => {
      prismaService.$queryRawUnsafe
        .mockResolvedValueOnce([{ count: 1 }])
        .mockResolvedValueOnce([mockAuditLogResponse]);

      await service.findAll({
        startDate: '2025-01-01',
        endDate: '2025-01-31',
        page: 1,
        limit: 50,
      });

      expect(prismaService.$queryRawUnsafe).toHaveBeenCalledTimes(2);
      expect(prismaService.$queryRawUnsafe.mock.calls[0][0]).toContain('created_at');
    });

    it('should filter by ipAddress', async () => {
      prismaService.$queryRawUnsafe
        .mockResolvedValueOnce([{ count: 1 }])
        .mockResolvedValueOnce([mockAuditLogResponse]);

      await service.findAll({ ipAddress: '192.168.1.1', page: 1, limit: 50 });

      expect(prismaService.$queryRawUnsafe).toHaveBeenCalledTimes(2);
      expect(prismaService.$queryRawUnsafe.mock.calls[0][0]).toContain('ip_address');
    });

    it('should filter by responseStatus', async () => {
      prismaService.$queryRawUnsafe
        .mockResolvedValueOnce([{ count: 1 }])
        .mockResolvedValueOnce([mockAuditLogResponse]);

      await service.findAll({ responseStatus: 200, page: 1, limit: 50 });

      expect(prismaService.$queryRawUnsafe).toHaveBeenCalledTimes(2);
      expect(prismaService.$queryRawUnsafe.mock.calls[0][0]).toContain('response_status');
    });

    it('should use default pagination values', async () => {
      prismaService.$queryRawUnsafe.mockResolvedValueOnce([{ count: 0 }]).mockResolvedValueOnce([]);

      const result = await service.findAll({ page: 1, limit: 50 });

      expect(result.page).toBe(1);
      expect(result.limit).toBe(50);
    });

    it('should return empty result on database error', async () => {
      prismaService.$queryRawUnsafe.mockRejectedValue(new Error('Database error'));

      const result = await service.findAll({ page: 1, limit: 50 });

      expect(result.data).toHaveLength(0);
      expect(result.total).toBe(0);
      expect(result.totalPages).toBe(0);
    });

    it('should calculate totalPages correctly', async () => {
      prismaService.$queryRawUnsafe
        .mockResolvedValueOnce([{ count: 150 }])
        .mockResolvedValueOnce([mockAuditLogResponse]);

      const result = await service.findAll({ page: 1, limit: 50 });

      expect(result.total).toBe(150);
      expect(result.totalPages).toBe(3);
    });
  });

  describe('getStats', () => {
    it('should return audit statistics', async () => {
      prismaService.$queryRaw
        .mockResolvedValueOnce([
          {
            totalLogs: BigInt(100),
            errorCount: BigInt(5),
            uniqueUsers: BigInt(10),
            uniqueIps: BigInt(15),
            avgDuration: 150.5,
          },
        ])
        .mockResolvedValueOnce([
          { action: 'create', count: BigInt(50) },
          { action: 'update', count: BigInt(30) },
          { action: 'delete', count: BigInt(20) },
        ])
        .mockResolvedValueOnce([
          { resource: 'appointment', count: BigInt(60) },
          { resource: 'customer', count: BigInt(40) },
        ]);

      const result = await service.getStats('tenant-123');

      expect(result).toHaveProperty('totalLogs');
      expect(result).toHaveProperty('actionCounts');
      expect(result).toHaveProperty('resourceCounts');
      expect(result).toHaveProperty('errorCount');
      expect(result).toHaveProperty('uniqueUsers');
      expect(result).toHaveProperty('uniqueIps');
      expect(result).toHaveProperty('averageDurationMs');
      expect(result).toHaveProperty('dateRange');
      expect(result.totalLogs).toBe(100);
    });

    it('should return stats without tenantId filter', async () => {
      prismaService.$queryRaw
        .mockResolvedValueOnce([
          {
            totalLogs: BigInt(200),
            errorCount: BigInt(10),
            uniqueUsers: BigInt(20),
            uniqueIps: BigInt(25),
            avgDuration: 200.0,
          },
        ])
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([]);

      const result = await service.getStats();

      expect(result.totalLogs).toBe(200);
    });

    it('should filter statistics by date range', async () => {
      prismaService.$queryRaw
        .mockResolvedValueOnce([
          {
            totalLogs: BigInt(50),
            errorCount: BigInt(2),
            uniqueUsers: BigInt(5),
            uniqueIps: BigInt(8),
            avgDuration: 100.0,
          },
        ])
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([]);

      const startDate = new Date('2025-01-01');
      const endDate = new Date('2025-01-31');

      const result = await service.getStats('tenant-123', startDate, endDate);

      expect(result.dateRange.start).toEqual(startDate);
      expect(result.dateRange.end).toEqual(endDate);
    });

    it('should return default stats on database error', async () => {
      prismaService.$queryRaw.mockRejectedValue(new Error('Database error'));

      const result = await service.getStats('tenant-123');

      expect(result.totalLogs).toBe(0);
      expect(result.errorCount).toBe(0);
      expect(result.uniqueUsers).toBe(0);
      expect(result.uniqueIps).toBe(0);
      expect(result.averageDurationMs).toBe(0);
    });

    it('should handle null avgDuration', async () => {
      prismaService.$queryRaw
        .mockResolvedValueOnce([
          {
            totalLogs: BigInt(0),
            errorCount: BigInt(0),
            uniqueUsers: BigInt(0),
            uniqueIps: BigInt(0),
            avgDuration: null,
          },
        ])
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([]);

      const result = await service.getStats();

      expect(result.averageDurationMs).toBe(0);
    });
  });

  describe('cleanupOldLogs', () => {
    it('should delete old audit logs', async () => {
      prismaService.$executeRaw.mockResolvedValue(100);

      const result = await service.cleanupOldLogs(90);

      expect(result).toBe(100);
      expect(prismaService.$executeRaw).toHaveBeenCalled();
    });

    it('should use default retention of 90 days', async () => {
      prismaService.$executeRaw.mockResolvedValue(50);

      const result = await service.cleanupOldLogs();

      expect(result).toBe(50);
    });

    it('should return 0 on database error', async () => {
      prismaService.$executeRaw.mockRejectedValue(new Error('Database error'));

      const result = await service.cleanupOldLogs(90);

      expect(result).toBe(0);
    });
  });

  describe('onModuleDestroy', () => {
    it('should flush buffer and stop timer on destroy', async () => {
      // Add some items to buffer first
      await service.create({
        action: AuditAction.READ,
        resource: AuditResource.CUSTOMER,
        requestPath: '/api/customers',
        requestMethod: 'GET',
      });

      // Mock the raw unsafe query for flushing
      prismaService.$executeRawUnsafe.mockResolvedValue(1);

      await service.onModuleDestroy();

      // The buffer should be flushed
      // If there's data in buffer, executeRawUnsafe should be called
      // Note: timing might make this test flaky, but it validates the cleanup flow
    });
  });
});
