import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { WebhooksOutboundService } from './webhooks-outbound.service.js';
import { PrismaService } from '../database/prisma.service.js';
import {
  MockedPrismaService,
  createMockPrismaService,
} from '../common/testing/mock-prisma.types.js';

// Mock fetch globally
const mockFetch = jest.fn();
global.fetch = mockFetch;

describe('WebhooksOutboundService', () => {
  let service: WebhooksOutboundService;
  let prismaService: MockedPrismaService;

  const mockWebhookConfig = {
    id: 'webhook-123',
    tenantId: 'tenant-123',
    url: 'https://example.com/webhook',
    events: ['call.ended', 'appointment.created'],
    secret: 'test-secret',
    active: true,
    retryCount: 3,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(async () => {
    prismaService = createMockPrismaService();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        WebhooksOutboundService,
        {
          provide: PrismaService,
          useValue: prismaService,
        },
      ],
    }).compile();

    service = module.get<WebhooksOutboundService>(WebhooksOutboundService);

    // Reset fetch mock
    mockFetch.mockReset();
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('fireEvent', () => {
    it('should not fire webhooks when no configs match event', async () => {
      prismaService.webhookConfig.findMany.mockResolvedValue([]);

      await service.fireEvent('tenant-123', 'call.ended', { callId: '123' });

      expect(mockFetch).not.toHaveBeenCalled();
    });

    it('should fire webhooks to matching configs', async () => {
      prismaService.webhookConfig.findMany.mockResolvedValue([mockWebhookConfig]);
      mockFetch.mockResolvedValue({
        ok: true,
        status: 200,
      });

      await service.fireEvent('tenant-123', 'call.ended', { callId: '123' });

      // Wait for async webhook delivery
      await new Promise((resolve) => setTimeout(resolve, 100));

      expect(mockFetch).toHaveBeenCalledWith(
        'https://example.com/webhook',
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({
            'Content-Type': 'application/json',
            'X-Webhook-Event': 'call.ended',
          }),
        }),
      );
    });

    it('should include signature header when secret is configured', async () => {
      prismaService.webhookConfig.findMany.mockResolvedValue([mockWebhookConfig]);
      mockFetch.mockResolvedValue({
        ok: true,
        status: 200,
      });

      await service.fireEvent('tenant-123', 'call.ended', { callId: '123' });

      // Wait for async webhook delivery
      await new Promise((resolve) => setTimeout(resolve, 100));

      expect(mockFetch).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          headers: expect.objectContaining({
            'X-Webhook-Signature': expect.stringMatching(/^sha256=/),
          }),
        }),
      );
    });
  });

  describe('verifySignature', () => {
    it('should verify valid signature', () => {
      const payload = '{"test": "data"}';
      const secret = 'test-secret';

      // Generate a valid signature
      const signature = service['generateSignature'](payload, secret);

      const isValid = service.verifySignature(payload, signature, secret);

      expect(isValid).toBe(true);
    });

    it('should reject invalid signature', () => {
      const payload = '{"test": "data"}';
      const secret = 'test-secret';
      const invalidSignature = 'sha256=invalid';

      const isValid = service.verifySignature(payload, invalidSignature, secret);

      expect(isValid).toBe(false);
    });

    it('should reject signature with wrong secret', () => {
      const payload = '{"test": "data"}';
      const signature = service['generateSignature'](payload, 'secret-1');

      const isValid = service.verifySignature(payload, signature, 'secret-2');

      expect(isValid).toBe(false);
    });
  });

  describe('convenience methods', () => {
    beforeEach(() => {
      prismaService.webhookConfig.findMany.mockResolvedValue([]);
    });

    it('should fire call.ended event', async () => {
      const spy = jest.spyOn(service, 'fireEvent');

      await service.onCallEnded('tenant-123', {
        callId: 'call-123',
        customerPhone: '+1234567890',
        duration: 120,
        intent: 'booking.new',
      });

      expect(spy).toHaveBeenCalledWith('tenant-123', 'call.ended', {
        callId: 'call-123',
        customerPhone: '+1234567890',
        duration: 120,
        intent: 'booking.new',
      });
    });

    it('should fire appointment.created event', async () => {
      const spy = jest.spyOn(service, 'fireEvent');

      await service.onAppointmentCreated('tenant-123', {
        appointmentId: 'apt-123',
        customerId: 'cust-123',
        startTime: '2025-01-20T10:00:00Z',
        endTime: '2025-01-20T11:00:00Z',
        status: 'scheduled',
      });

      expect(spy).toHaveBeenCalledWith('tenant-123', 'appointment.created', {
        appointmentId: 'apt-123',
        customerId: 'cust-123',
        startTime: '2025-01-20T10:00:00Z',
        endTime: '2025-01-20T11:00:00Z',
        status: 'scheduled',
      });
    });

    it('should fire appointment.cancelled event', async () => {
      const spy = jest.spyOn(service, 'fireEvent');

      await service.onAppointmentCancelled('tenant-123', {
        appointmentId: 'apt-123',
        customerId: 'cust-123',
        startTime: '2025-01-20T10:00:00Z',
        reason: 'Customer request',
      });

      expect(spy).toHaveBeenCalledWith('tenant-123', 'appointment.cancelled', {
        appointmentId: 'apt-123',
        customerId: 'cust-123',
        startTime: '2025-01-20T10:00:00Z',
        reason: 'Customer request',
      });
    });

    it('should fire customer.created event', async () => {
      const spy = jest.spyOn(service, 'fireEvent');

      await service.onCustomerCreated('tenant-123', {
        customerId: 'cust-123',
        name: 'John Doe',
        phone: '+1234567890',
        source: 'whatsapp',
      });

      expect(spy).toHaveBeenCalledWith('tenant-123', 'customer.created', {
        customerId: 'cust-123',
        name: 'John Doe',
        phone: '+1234567890',
        source: 'whatsapp',
      });
    });
  });

  describe('retry logic', () => {
    it('should retry on server error (5xx)', async () => {
      prismaService.webhookConfig.findMany.mockResolvedValue([
        { ...mockWebhookConfig, retryCount: 1 },
      ]);

      // First call fails with 500, second succeeds
      mockFetch
        .mockResolvedValueOnce({ ok: false, status: 500 })
        .mockResolvedValueOnce({ ok: true, status: 200 });

      await service.fireEvent('tenant-123', 'call.ended', { callId: '123' });

      // Wait for retries
      await new Promise((resolve) => setTimeout(resolve, 2000));

      expect(mockFetch).toHaveBeenCalledTimes(2);
    }, 10000);

    it('should not retry on client error (4xx except 429)', async () => {
      prismaService.webhookConfig.findMany.mockResolvedValue([
        { ...mockWebhookConfig, retryCount: 3 },
      ]);

      // Returns 400 Bad Request
      mockFetch.mockResolvedValue({ ok: false, status: 400 });

      await service.fireEvent('tenant-123', 'call.ended', { callId: '123' });

      // Wait a bit
      await new Promise((resolve) => setTimeout(resolve, 500));

      // Should only call once (no retry on 4xx)
      expect(mockFetch).toHaveBeenCalledTimes(1);
    });
  });
});
