import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { AppointmentReminderService } from './appointment-reminder.service.js';
import { PrismaService } from '../database/prisma.service.js';
import { TwilioService } from '../integrations/twilio.service.js';
import { N8nService } from '../integrations/n8n.service.js';
import { CacheService } from '../cache/cache.service.js';
import { EmailService } from '../notifications/email.service.js';
import {
  MockedPrismaService,
  createMockPrismaService,
} from '../common/testing/mock-prisma.types.js';

const mockTwilioService = {
  sendSms: jest.fn(),
};

const mockN8nService = {
  triggerAppointmentReminder: jest.fn(),
};

const mockCacheService = {
  get: jest.fn(),
  set: jest.fn(),
  setNX: jest.fn().mockResolvedValue(true),
  del: jest.fn().mockResolvedValue(undefined),
  exists: jest.fn(),
  expire: jest.fn(),
  ttl: jest.fn(),
  keys: jest.fn(),
  sadd: jest.fn(),
  smembers: jest.fn(),
  srem: jest.fn(),
  expireSet: jest.fn(),
  delSet: jest.fn(),
  incr: jest.fn(),
  isConnected: jest.fn().mockReturnValue(true),
  ping: jest.fn().mockResolvedValue(true),
  disconnect: jest.fn().mockResolvedValue(undefined),
};

const mockEmailService = {
  sendEmail: jest.fn().mockResolvedValue(undefined),
};

const mockConfigService = {
  get: jest.fn((key: string) => {
    if (key === 'N8N_WEBHOOK_URL') return 'http://n8n:5678';
    return undefined;
  }),
};

describe('AppointmentReminderService', () => {
  let service: AppointmentReminderService;
  let prismaService: MockedPrismaService;

  const createMockAppointment = (overrides = {}) => ({
    id: 'apt-1',
    startTime: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24h from now
    status: 'scheduled',
    confirmationStatus: 'pending',
    reminderSent: false,
    reminderSentAt: null,
    tenant: { id: 'tenant-1', name: 'Test Business' },
    customer: {
      id: 'customer-1',
      name: 'John Doe',
      phone: '+14155551234',
      email: 'john@example.com',
    },
    service: { name: 'Haircut' },
    ...overrides,
  });

  beforeEach(async () => {
    prismaService = createMockPrismaService();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AppointmentReminderService,
        { provide: PrismaService, useValue: prismaService },
        { provide: TwilioService, useValue: mockTwilioService },
        { provide: N8nService, useValue: mockN8nService },
        { provide: CacheService, useValue: mockCacheService },
        { provide: ConfigService, useValue: mockConfigService },
        { provide: EmailService, useValue: mockEmailService },
      ],
    }).compile();

    service = module.get<AppointmentReminderService>(AppointmentReminderService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('sendAppointmentReminders', () => {
    it('should find appointments needing reminders in the 24h window', async () => {
      prismaService.appointment.findMany.mockResolvedValue([]);

      await service.sendAppointmentReminders();

      expect(prismaService.appointment.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            status: { in: ['scheduled', 'confirmed'] },
            reminderSent: false,
          }),
          include: expect.objectContaining({
            tenant: true,
            customer: true,
            service: true,
          }),
        }),
      );
    });

    it('should send SMS reminder for each appointment', async () => {
      const mockAppointment = createMockAppointment();
      prismaService.appointment.findMany.mockResolvedValue([mockAppointment] as any);
      prismaService.appointment.update.mockResolvedValue({} as any);
      mockTwilioService.sendSms.mockResolvedValue(undefined);
      mockN8nService.triggerAppointmentReminder.mockResolvedValue(undefined);

      await service.sendAppointmentReminders();

      expect(mockTwilioService.sendSms).toHaveBeenCalledWith(
        '+14155551234',
        expect.stringContaining('Reminder'),
      );
    });

    it('should mark reminder as sent after successful delivery', async () => {
      const mockAppointment = createMockAppointment();
      prismaService.appointment.findMany.mockResolvedValue([mockAppointment] as any);
      prismaService.appointment.update.mockResolvedValue({} as any);
      mockTwilioService.sendSms.mockResolvedValue(undefined);
      mockN8nService.triggerAppointmentReminder.mockResolvedValue(undefined);

      await service.sendAppointmentReminders();

      expect(prismaService.appointment.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'apt-1' },
          data: expect.objectContaining({
            reminderSent: true,
            reminderSentAt: expect.any(Date),
          }),
        }),
      );
    });

    it('should trigger n8n workflow when webhook URL is configured', async () => {
      const mockAppointment = createMockAppointment();
      prismaService.appointment.findMany.mockResolvedValue([mockAppointment] as any);
      prismaService.appointment.update.mockResolvedValue({} as any);
      mockTwilioService.sendSms.mockResolvedValue(undefined);
      mockN8nService.triggerAppointmentReminder.mockResolvedValue(undefined);

      await service.sendAppointmentReminders();

      expect(mockN8nService.triggerAppointmentReminder).toHaveBeenCalledWith(
        'tenant-1',
        expect.objectContaining({
          id: 'apt-1',
          customerName: 'John Doe',
          customerPhone: '+14155551234',
          serviceName: 'Haircut',
        }),
        'http://n8n:5678/webhook/appointment-reminder',
      );
    });

    it('should skip appointments without customer phone number', async () => {
      const mockAppointment = createMockAppointment({
        customer: { id: 'customer-1', name: 'No Phone', phone: null, email: null },
      });
      prismaService.appointment.findMany.mockResolvedValue([mockAppointment] as any);

      await service.sendAppointmentReminders();

      expect(mockTwilioService.sendSms).not.toHaveBeenCalled();
    });

    it('should skip appointments without tenant', async () => {
      const mockAppointment = createMockAppointment({ tenant: null });
      prismaService.appointment.findMany.mockResolvedValue([mockAppointment] as any);

      await service.sendAppointmentReminders();

      expect(mockTwilioService.sendSms).not.toHaveBeenCalled();
    });

    it('should continue processing remaining appointments if one fails', async () => {
      const apt1 = createMockAppointment({ id: 'apt-1' });
      const apt2 = createMockAppointment({
        id: 'apt-2',
        customer: { id: 'customer-2', name: 'Jane', phone: '+14155555678', email: null },
      });
      prismaService.appointment.findMany.mockResolvedValue([apt1, apt2] as any);
      mockTwilioService.sendSms
        .mockRejectedValueOnce(new Error('SMS failed'))
        .mockResolvedValueOnce(undefined);
      prismaService.appointment.update.mockResolvedValue({} as any);
      mockN8nService.triggerAppointmentReminder.mockResolvedValue(undefined);

      await service.sendAppointmentReminders();

      // Should have tried both
      expect(mockTwilioService.sendSms).toHaveBeenCalledTimes(2);
      // Should only update the successful one
      expect(prismaService.appointment.update).toHaveBeenCalledTimes(1);
      expect(prismaService.appointment.update).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: 'apt-2' } }),
      );
    });
  });

  describe('sendReminderForAppointment', () => {
    it('should send reminder for a specific appointment', async () => {
      const mockAppointment = createMockAppointment();
      prismaService.appointment.findUnique.mockResolvedValue(mockAppointment as any);
      prismaService.appointment.update.mockResolvedValue({} as any);
      mockTwilioService.sendSms.mockResolvedValue(undefined);
      mockN8nService.triggerAppointmentReminder.mockResolvedValue(undefined);

      const result = await service.sendReminderForAppointment('apt-1');

      expect(result).toBe(true);
      expect(mockTwilioService.sendSms).toHaveBeenCalled();
      expect(prismaService.appointment.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'apt-1' },
          data: expect.objectContaining({ reminderSent: true }),
        }),
      );
    });

    it('should return false when appointment is not found', async () => {
      prismaService.appointment.findUnique.mockResolvedValue(null);

      const result = await service.sendReminderForAppointment('nonexistent');

      expect(result).toBe(false);
      expect(mockTwilioService.sendSms).not.toHaveBeenCalled();
    });

    it('should return false when customer has no phone', async () => {
      prismaService.appointment.findUnique.mockResolvedValue(
        createMockAppointment({
          customer: { id: 'c-1', name: 'No Phone', phone: null, email: null },
        }) as any,
      );

      const result = await service.sendReminderForAppointment('apt-1');

      expect(result).toBe(false);
    });

    it('should return false when sending fails', async () => {
      prismaService.appointment.findUnique.mockResolvedValue(createMockAppointment() as any);
      mockTwilioService.sendSms.mockRejectedValue(new Error('Network error'));

      const result = await service.sendReminderForAppointment('apt-1');

      expect(result).toBe(false);
    });
  });

  describe('sendUrgentReminders', () => {
    it('should find unconfirmed appointments starting within 2 hours', async () => {
      prismaService.appointment.findMany.mockResolvedValue([]);

      await service.sendUrgentReminders();

      expect(prismaService.appointment.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            status: 'scheduled',
            confirmationStatus: 'pending',
          }),
          include: expect.objectContaining({
            tenant: true,
            customer: true,
            service: true,
          }),
        }),
      );
    });

    it('should send urgent SMS for unconfirmed appointments', async () => {
      const mockAppointment = createMockAppointment({
        startTime: new Date(Date.now() + 60 * 60 * 1000), // 1h from now
        confirmationStatus: 'pending',
      });
      prismaService.appointment.findMany.mockResolvedValue([mockAppointment] as any);
      mockTwilioService.sendSms.mockResolvedValue(undefined);

      await service.sendUrgentReminders();

      expect(mockTwilioService.sendSms).toHaveBeenCalledWith(
        '+14155551234',
        expect.stringContaining('REMINDER'),
      );
    });

    it('should skip appointments without customer phone', async () => {
      const mockAppointment = createMockAppointment({
        customer: { id: 'c-1', name: 'No Phone', phone: null, email: null },
      });
      prismaService.appointment.findMany.mockResolvedValue([mockAppointment] as any);

      await service.sendUrgentReminders();

      expect(mockTwilioService.sendSms).not.toHaveBeenCalled();
    });
  });
});
