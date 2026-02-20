import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { WebhookConfigsService } from './webhook-configs.service';
import { PrismaService } from '../database/prisma.service';
import { WEBHOOK_EVENTS } from './dto/webhook-config.dto';

// ============================================================================
// MOCK DATA
// ============================================================================

const mockTenantId = 'tenant-123';
const mockConfigId = 'config-123';

const mockWebhookConfig = {
  id: mockConfigId,
  tenantId: mockTenantId,
  url: 'https://example.com/webhook',
  events: ['appointment.created', 'appointment.updated'],
  secret: 'test-secret-key',
  active: true,
  retryCount: 3,
  createdAt: new Date('2024-01-01T00:00:00Z'),
  updatedAt: new Date('2024-01-15T10:00:00Z'),
};

const mockWebhookConfigNoSecret = {
  ...mockWebhookConfig,
  id: 'config-456',
  secret: null,
};

// ============================================================================
// TEST SUITE
// ============================================================================

type MockPrismaService = {
  webhookConfig: {
    create: jest.Mock;
    findMany: jest.Mock;
    findFirst: jest.Mock;
    count: jest.Mock;
    update: jest.Mock;
    delete: jest.Mock;
  };
};

describe('WebhookConfigsService', () => {
  let service: WebhookConfigsService;
  let prisma: MockPrismaService;
  let mockFetch: jest.Mock;

  beforeEach(async () => {
    const mockPrisma = {
      webhookConfig: {
        create: jest.fn(),
        findMany: jest.fn(),
        findFirst: jest.fn(),
        count: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
    };

    // Mock global fetch
    mockFetch = jest.fn();
    global.fetch = mockFetch;

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        WebhookConfigsService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<WebhookConfigsService>(WebhookConfigsService);
    prisma = module.get<PrismaService>(PrismaService) as unknown as MockPrismaService;
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // ==========================================================================
  // CREATE
  // ==========================================================================

  describe('create', () => {
    it('should create a webhook config', async () => {
      prisma.webhookConfig.create.mockResolvedValue(mockWebhookConfig);

      const dto = {
        url: 'https://example.com/webhook',
        events: ['appointment.created', 'appointment.updated'],
        secret: 'test-secret-key',
      };

      const result = await service.create(mockTenantId, dto);

      expect(result.id).toBe(mockConfigId);
      expect(result.url).toBe(dto.url);
      expect(result.events).toEqual(dto.events);
      expect(result.hasSecret).toBe(true);
      expect(prisma.webhookConfig.create).toHaveBeenCalledWith({
        data: {
          tenantId: mockTenantId,
          url: dto.url,
          events: dto.events,
          secret: dto.secret,
          active: true,
          retryCount: 3,
        },
      });
    });

    it('should create config without secret', async () => {
      prisma.webhookConfig.create.mockResolvedValue(mockWebhookConfigNoSecret);

      const dto = {
        url: 'https://example.com/webhook',
        events: ['appointment.created'],
      };

      const result = await service.create(mockTenantId, dto);

      expect(result.hasSecret).toBe(false);
      expect(prisma.webhookConfig.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          secret: null,
        }),
      });
    });

    it('should throw BadRequestException for invalid events', async () => {
      const dto = {
        url: 'https://example.com/webhook',
        events: ['invalid.event', 'another.invalid'],
      };

      await expect(service.create(mockTenantId, dto)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should throw BadRequestException with invalid event names in message', async () => {
      const dto = {
        url: 'https://example.com/webhook',
        events: ['bad.event'],
      };

      await expect(service.create(mockTenantId, dto)).rejects.toThrow(
        /bad\.event/,
      );
    });

    it('should use default values for optional fields', async () => {
      prisma.webhookConfig.create.mockResolvedValue({
        ...mockWebhookConfig,
        active: true,
        retryCount: 3,
      });

      const dto = {
        url: 'https://example.com/webhook',
        events: ['appointment.created'],
      };

      await service.create(mockTenantId, dto);

      expect(prisma.webhookConfig.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          active: true,
          retryCount: 3,
        }),
      });
    });

    it('should allow custom active and retryCount', async () => {
      prisma.webhookConfig.create.mockResolvedValue({
        ...mockWebhookConfig,
        active: false,
        retryCount: 5,
      });

      const dto = {
        url: 'https://example.com/webhook',
        events: ['appointment.created'],
        active: false,
        retryCount: 5,
      };

      await service.create(mockTenantId, dto);

      expect(prisma.webhookConfig.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          active: false,
          retryCount: 5,
        }),
      });
    });
  });

  // ==========================================================================
  // FIND ALL
  // ==========================================================================

  describe('findAll', () => {
    it('should return paginated webhook configs', async () => {
      prisma.webhookConfig.findMany.mockResolvedValue([mockWebhookConfig]);
      prisma.webhookConfig.count.mockResolvedValue(1);

      const result = await service.findAll(mockTenantId, 1, 20);

      expect(result.data).toHaveLength(1);
      expect(result.total).toBe(1);
      expect(result.page).toBe(1);
      expect(result.limit).toBe(20);
      expect(prisma.webhookConfig.findMany).toHaveBeenCalledWith({
        where: { tenantId: mockTenantId },
        skip: 0,
        take: 20,
        orderBy: { createdAt: 'desc' },
      });
    });

    it('should calculate skip correctly for pagination', async () => {
      prisma.webhookConfig.findMany.mockResolvedValue([]);
      prisma.webhookConfig.count.mockResolvedValue(0);

      await service.findAll(mockTenantId, 3, 10);

      expect(prisma.webhookConfig.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: 20,
          take: 10,
        }),
      );
    });

    it('should filter by activeOnly', async () => {
      prisma.webhookConfig.findMany.mockResolvedValue([mockWebhookConfig]);
      prisma.webhookConfig.count.mockResolvedValue(1);

      await service.findAll(mockTenantId, 1, 20, true);

      expect(prisma.webhookConfig.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenantId: mockTenantId, active: true },
        }),
      );
    });

    it('should return empty data when no configs found', async () => {
      prisma.webhookConfig.findMany.mockResolvedValue([]);
      prisma.webhookConfig.count.mockResolvedValue(0);

      const result = await service.findAll(mockTenantId);

      expect(result.data).toHaveLength(0);
      expect(result.total).toBe(0);
    });
  });

  // ==========================================================================
  // FIND ONE
  // ==========================================================================

  describe('findOne', () => {
    it('should return webhook config by id', async () => {
      prisma.webhookConfig.findFirst.mockResolvedValue(mockWebhookConfig);

      const result = await service.findOne(mockConfigId, mockTenantId);

      expect(result.id).toBe(mockConfigId);
      expect(result.url).toBe(mockWebhookConfig.url);
      expect(prisma.webhookConfig.findFirst).toHaveBeenCalledWith({
        where: { id: mockConfigId, tenantId: mockTenantId },
      });
    });

    it('should throw NotFoundException when config not found', async () => {
      prisma.webhookConfig.findFirst.mockResolvedValue(null);

      await expect(service.findOne('invalid-id', mockTenantId)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should enforce tenant isolation', async () => {
      prisma.webhookConfig.findFirst.mockResolvedValue(null);

      await expect(service.findOne(mockConfigId, 'other-tenant')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ==========================================================================
  // FIND BY EVENT
  // ==========================================================================

  describe('findByEvent', () => {
    it('should return configs listening to specific event', async () => {
      prisma.webhookConfig.findMany.mockResolvedValue([mockWebhookConfig]);

      const result = await service.findByEvent(mockTenantId, 'appointment.created');

      expect(result).toHaveLength(1);
      expect(prisma.webhookConfig.findMany).toHaveBeenCalledWith({
        where: {
          tenantId: mockTenantId,
          active: true,
          events: { has: 'appointment.created' },
        },
      });
    });

    it('should return empty array when no configs match event', async () => {
      prisma.webhookConfig.findMany.mockResolvedValue([]);

      const result = await service.findByEvent(mockTenantId, 'customer.created');

      expect(result).toHaveLength(0);
    });

    it('should only return active configs', async () => {
      prisma.webhookConfig.findMany.mockResolvedValue([]);

      await service.findByEvent(mockTenantId, 'appointment.created');

      expect(prisma.webhookConfig.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ active: true }),
        }),
      );
    });
  });

  // ==========================================================================
  // UPDATE
  // ==========================================================================

  describe('update', () => {
    it('should update webhook config', async () => {
      prisma.webhookConfig.findFirst.mockResolvedValue(mockWebhookConfig);
      prisma.webhookConfig.update.mockResolvedValue({
        ...mockWebhookConfig,
        url: 'https://new-url.com/webhook',
      });

      const dto = { url: 'https://new-url.com/webhook' };

      const result = await service.update(mockConfigId, mockTenantId, dto);

      expect(result.url).toBe('https://new-url.com/webhook');
      expect(prisma.webhookConfig.update).toHaveBeenCalledWith({
        where: { id: mockConfigId },
        data: { url: 'https://new-url.com/webhook' },
      });
    });

    it('should throw NotFoundException when config not found', async () => {
      prisma.webhookConfig.findFirst.mockResolvedValue(null);

      await expect(
        service.update('invalid-id', mockTenantId, { url: 'https://test.com' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException for invalid events on update', async () => {
      prisma.webhookConfig.findFirst.mockResolvedValue(mockWebhookConfig);

      const dto = { events: ['invalid.event'] };

      await expect(service.update(mockConfigId, mockTenantId, dto)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should update multiple fields at once', async () => {
      prisma.webhookConfig.findFirst.mockResolvedValue(mockWebhookConfig);
      prisma.webhookConfig.update.mockResolvedValue({
        ...mockWebhookConfig,
        url: 'https://new.com',
        active: false,
        retryCount: 5,
      });

      const dto = {
        url: 'https://new.com',
        active: false,
        retryCount: 5,
      };

      await service.update(mockConfigId, mockTenantId, dto);

      expect(prisma.webhookConfig.update).toHaveBeenCalledWith({
        where: { id: mockConfigId },
        data: {
          url: 'https://new.com',
          active: false,
          retryCount: 5,
        },
      });
    });

    it('should update events with valid event list', async () => {
      prisma.webhookConfig.findFirst.mockResolvedValue(mockWebhookConfig);
      prisma.webhookConfig.update.mockResolvedValue({
        ...mockWebhookConfig,
        events: ['customer.created'],
      });

      const dto = { events: ['customer.created'] };

      const result = await service.update(mockConfigId, mockTenantId, dto);

      expect(result.events).toEqual(['customer.created']);
    });

    it('should update secret', async () => {
      prisma.webhookConfig.findFirst.mockResolvedValue(mockWebhookConfig);
      prisma.webhookConfig.update.mockResolvedValue({
        ...mockWebhookConfig,
        secret: 'new-secret',
      });

      const dto = { secret: 'new-secret' };

      await service.update(mockConfigId, mockTenantId, dto);

      expect(prisma.webhookConfig.update).toHaveBeenCalledWith({
        where: { id: mockConfigId },
        data: { secret: 'new-secret' },
      });
    });
  });

  // ==========================================================================
  // REGENERATE SECRET
  // ==========================================================================

  describe('regenerateSecret', () => {
    it('should generate new secret', async () => {
      prisma.webhookConfig.findFirst.mockResolvedValue(mockWebhookConfig);
      prisma.webhookConfig.update.mockResolvedValue(mockWebhookConfig);

      const result = await service.regenerateSecret(mockConfigId, mockTenantId);

      expect(result.secret).toBeDefined();
      expect(result.secret).toHaveLength(64); // 32 bytes = 64 hex characters
      expect(prisma.webhookConfig.update).toHaveBeenCalledWith({
        where: { id: mockConfigId },
        data: { secret: expect.any(String) },
      });
    });

    it('should throw NotFoundException when config not found', async () => {
      prisma.webhookConfig.findFirst.mockResolvedValue(null);

      await expect(
        service.regenerateSecret('invalid-id', mockTenantId),
      ).rejects.toThrow(NotFoundException);
    });

    it('should generate unique secrets on multiple calls', async () => {
      prisma.webhookConfig.findFirst.mockResolvedValue(mockWebhookConfig);
      prisma.webhookConfig.update.mockResolvedValue(mockWebhookConfig);

      const result1 = await service.regenerateSecret(mockConfigId, mockTenantId);
      const result2 = await service.regenerateSecret(mockConfigId, mockTenantId);

      expect(result1.secret).not.toBe(result2.secret);
    });
  });

  // ==========================================================================
  // TEST WEBHOOK
  // ==========================================================================

  describe('testWebhook', () => {
    it('should send test webhook successfully', async () => {
      prisma.webhookConfig.findFirst.mockResolvedValue(mockWebhookConfig);
      mockFetch.mockResolvedValue({
        ok: true,
        status: 200,
      });

      const result = await service.testWebhook(mockConfigId, mockTenantId);

      expect(result.success).toBe(true);
      expect(result.statusCode).toBe(200);
      expect(mockFetch).toHaveBeenCalledWith(
        mockWebhookConfig.url,
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({
            'Content-Type': 'application/json',
            'X-Webhook-Event': 'test',
            'X-Webhook-Signature': expect.stringMatching(/^sha256=/),
          }),
          body: expect.any(String),
        }),
      );
    });

    it('should include signature header when secret exists', async () => {
      prisma.webhookConfig.findFirst.mockResolvedValue(mockWebhookConfig);
      mockFetch.mockResolvedValue({ ok: true, status: 200 });

      await service.testWebhook(mockConfigId, mockTenantId);

      expect(mockFetch).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          headers: expect.objectContaining({
            'X-Webhook-Signature': expect.stringMatching(/^sha256=/),
          }),
        }),
      );
    });

    it('should not include signature when no secret', async () => {
      prisma.webhookConfig.findFirst.mockResolvedValue(mockWebhookConfigNoSecret);
      mockFetch.mockResolvedValue({ ok: true, status: 200 });

      await service.testWebhook('config-456', mockTenantId);

      const callArgs = mockFetch.mock.calls[0][1];
      expect(callArgs.headers['X-Webhook-Signature']).toBeUndefined();
    });

    it('should return failure for non-200 status', async () => {
      prisma.webhookConfig.findFirst.mockResolvedValue(mockWebhookConfig);
      mockFetch.mockResolvedValue({
        ok: false,
        status: 500,
      });

      const result = await service.testWebhook(mockConfigId, mockTenantId);

      expect(result.success).toBe(false);
      expect(result.statusCode).toBe(500);
    });

    it('should handle fetch errors gracefully', async () => {
      prisma.webhookConfig.findFirst.mockResolvedValue(mockWebhookConfig);
      mockFetch.mockRejectedValue(new Error('Network error'));

      const result = await service.testWebhook(mockConfigId, mockTenantId);

      expect(result.success).toBe(false);
      expect(result.error).toBe('Network error');
    });

    it('should handle unknown errors', async () => {
      prisma.webhookConfig.findFirst.mockResolvedValue(mockWebhookConfig);
      mockFetch.mockRejectedValue('Unknown error type');

      const result = await service.testWebhook(mockConfigId, mockTenantId);

      expect(result.success).toBe(false);
      expect(result.error).toBe('Unknown error');
    });

    it('should throw NotFoundException when config not found', async () => {
      prisma.webhookConfig.findFirst.mockResolvedValue(null);

      await expect(service.testWebhook('invalid-id', mockTenantId)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should send correct test payload structure', async () => {
      prisma.webhookConfig.findFirst.mockResolvedValue(mockWebhookConfig);
      mockFetch.mockResolvedValue({ ok: true, status: 200 });

      await service.testWebhook(mockConfigId, mockTenantId);

      const bodyArg = JSON.parse(mockFetch.mock.calls[0][1].body);
      expect(bodyArg.event).toBe('test');
      expect(bodyArg.timestamp).toBeDefined();
      expect(bodyArg.data.message).toBe('Test webhook from VECTERAI');
    });
  });

  // ==========================================================================
  // REMOVE
  // ==========================================================================

  describe('remove', () => {
    it('should delete existing config', async () => {
      prisma.webhookConfig.findFirst.mockResolvedValue(mockWebhookConfig);
      prisma.webhookConfig.delete.mockResolvedValue(mockWebhookConfig);

      await service.remove(mockConfigId, mockTenantId);

      expect(prisma.webhookConfig.delete).toHaveBeenCalledWith({
        where: { id: mockConfigId },
      });
    });

    it('should throw NotFoundException when config not found', async () => {
      prisma.webhookConfig.findFirst.mockResolvedValue(null);

      await expect(service.remove('invalid-id', mockTenantId)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should enforce tenant isolation', async () => {
      prisma.webhookConfig.findFirst.mockResolvedValue(null);

      await expect(service.remove(mockConfigId, 'other-tenant')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ==========================================================================
  // GET AVAILABLE EVENTS
  // ==========================================================================

  describe('getAvailableEvents', () => {
    it('should return all webhook events', async () => {
      const result = await service.getAvailableEvents();

      expect(result).toEqual(WEBHOOK_EVENTS);
      expect(result.length).toBeGreaterThan(0);
    });

    it('should return a copy of events array', async () => {
      const result1 = await service.getAvailableEvents();
      const result2 = await service.getAvailableEvents();

      expect(result1).not.toBe(result2);
      expect(result1).toEqual(result2);
    });
  });

  // ==========================================================================
  // RESPONSE MAPPING
  // ==========================================================================

  describe('response mapping', () => {
    it('should map hasSecret correctly when secret exists', async () => {
      prisma.webhookConfig.findFirst.mockResolvedValue(mockWebhookConfig);

      const result = await service.findOne(mockConfigId, mockTenantId);

      expect(result.hasSecret).toBe(true);
    });

    it('should map hasSecret correctly when no secret', async () => {
      prisma.webhookConfig.findFirst.mockResolvedValue(mockWebhookConfigNoSecret);

      const result = await service.findOne('config-456', mockTenantId);

      expect(result.hasSecret).toBe(false);
    });

    it('should not expose actual secret value', async () => {
      prisma.webhookConfig.findFirst.mockResolvedValue(mockWebhookConfig);

      const result = await service.findOne(mockConfigId, mockTenantId);

      expect((result as any).secret).toBeUndefined();
    });

    it('should include all required fields', async () => {
      prisma.webhookConfig.findFirst.mockResolvedValue(mockWebhookConfig);

      const result = await service.findOne(mockConfigId, mockTenantId);

      expect(result.id).toBeDefined();
      expect(result.tenantId).toBeDefined();
      expect(result.url).toBeDefined();
      expect(result.events).toBeDefined();
      expect(result.hasSecret).toBeDefined();
      expect(result.active).toBeDefined();
      expect(result.retryCount).toBeDefined();
      expect(result.createdAt).toBeDefined();
      expect(result.updatedAt).toBeDefined();
    });
  });
});
