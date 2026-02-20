import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { AppointmentNotificationService } from './appointment-notification.service';
import { PrismaService } from '../database/prisma.service';
import { EmailService } from '../notifications/email.service';
import { MessagingService } from '../messaging/messaging.service';
import { NotificationChannel, NotificationEventType } from './dto/notification-settings.dto';

// ============================================================================
// MOCK DATA
// ============================================================================

const mockTenantId = 'tenant-123';
const mockAppointmentId = 'appointment-123';

const mockTenant = {
  id: mockTenantId,
  name: 'Test Business',
  settings: {
    notificationSettings: {
      enabled: true,
      defaultChannels: [NotificationChannel.EMAIL, NotificationChannel.SMS],
      email: { enabled: true },
      sms: { enabled: true },
      whatsapp: { enabled: false },
      appointmentCreated: { enabled: true, channels: [NotificationChannel.EMAIL, NotificationChannel.SMS] },
      appointmentConfirmed: { enabled: true, channels: [NotificationChannel.EMAIL] },
      appointmentCancelled: { enabled: true, channels: [NotificationChannel.EMAIL, NotificationChannel.SMS] },
      appointmentRescheduled: { enabled: true, channels: [NotificationChannel.EMAIL] },
      appointmentCompleted: { enabled: false },
      noShow: { enabled: false },
    },
  },
};

const mockCustomer = {
  id: 'customer-123',
  name: 'John Doe',
  email: 'john@example.com',
  phone: '+1234567890',
};

const mockService = {
  id: 'service-123',
  name: 'Haircut',
  durationMinutes: 30,
};

const mockLocation = {
  id: 'location-123',
  name: 'Main Branch',
  address: '123 Main St',
  timezone: 'America/New_York',
};

const mockAppointment = {
  id: mockAppointmentId,
  tenantId: mockTenantId,
  customerId: 'customer-123',
  serviceId: 'service-123',
  startTime: new Date('2024-01-20T10:00:00Z'),
  endTime: new Date('2024-01-20T10:30:00Z'),
  metadata: { timezone: 'America/New_York' },
  customer: mockCustomer,
  service: mockService,
  location: mockLocation,
  staff: { name: 'Jane Staff' },
  tenant: mockTenant,
};

const mockCustomerContext = {
  customerId: 'customer-123',
  reminderPreferences: {
    channels: { email: true, sms: true },
    unsubscribed: false,
  },
};

// ============================================================================
// TEST SUITE
// ============================================================================

// Mock types
type MockPrismaService = {
  appointment: { findFirst: jest.Mock };
  tenant: { findUnique: jest.Mock };
  customerContext: { findUnique: jest.Mock };
};

type MockEmailService = {
  sendAppointmentConfirmation: jest.Mock;
  sendAppointmentReminder: jest.Mock;
  sendEmail: jest.Mock;
};

type MockMessagingService = {
  sendSms: jest.Mock;
  sendWhatsAppByCategory: jest.Mock;
};

describe('AppointmentNotificationService', () => {
  let service: AppointmentNotificationService;
  let prisma: MockPrismaService;
  let emailService: MockEmailService;
  let messagingService: MockMessagingService;

  beforeEach(async () => {
    const mockPrisma: MockPrismaService = {
      appointment: { findFirst: jest.fn() },
      tenant: { findUnique: jest.fn() },
      customerContext: { findUnique: jest.fn() },
    };

    const mockEmailService: MockEmailService = {
      sendAppointmentConfirmation: jest.fn(),
      sendAppointmentReminder: jest.fn(),
      sendEmail: jest.fn(),
    };

    const mockMessagingService: MockMessagingService = {
      sendSms: jest.fn(),
      sendWhatsAppByCategory: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AppointmentNotificationService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: EmailService, useValue: mockEmailService },
        { provide: MessagingService, useValue: mockMessagingService },
      ],
    }).compile();

    service = module.get<AppointmentNotificationService>(AppointmentNotificationService);
    prisma = module.get<PrismaService>(PrismaService) as unknown as MockPrismaService;
    emailService = module.get<EmailService>(EmailService) as unknown as MockEmailService;
    messagingService = module.get<MessagingService>(MessagingService) as unknown as MockMessagingService;
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // ==========================================================================
  // NOTIFY APPOINTMENT CREATED
  // ==========================================================================

  describe('notifyAppointmentCreated', () => {
    it('should send email and SMS notifications', async () => {
      prisma.appointment.findFirst.mockResolvedValue(mockAppointment as any);
      prisma.tenant.findUnique.mockResolvedValue(mockTenant as any);
      prisma.customerContext.findUnique.mockResolvedValue(mockCustomerContext as any);
      emailService.sendAppointmentConfirmation.mockResolvedValue({ success: true, messageId: 'email-123' });
      messagingService.sendSms.mockResolvedValue({ status: 'sent', messageSid: 'sms-123' });

      const result = await service.notifyAppointmentCreated(mockAppointmentId, mockTenantId);

      expect(result.appointmentId).toBe(mockAppointmentId);
      expect(result.eventType).toBe(NotificationEventType.APPOINTMENT_CREATED);
      expect(result.results.length).toBeGreaterThan(0);
      expect(emailService.sendAppointmentConfirmation).toHaveBeenCalled();
    });

    it('should return error result when appointment not found', async () => {
      prisma.appointment.findFirst.mockResolvedValue(null);

      const result = await service.notifyAppointmentCreated(mockAppointmentId, mockTenantId);

      expect(result.allSuccessful).toBe(false);
      expect(result.results[0].error).toContain('Appointment not found');
    });

    it('should skip notifications when globally disabled', async () => {
      prisma.appointment.findFirst.mockResolvedValue(mockAppointment as any);
      prisma.tenant.findUnique.mockResolvedValue({
        ...mockTenant,
        settings: { notificationSettings: { enabled: false } },
      } as any);

      const result = await service.notifyAppointmentCreated(mockAppointmentId, mockTenantId);

      expect(result.results).toHaveLength(0);
      expect(result.allSuccessful).toBe(true);
    });

    it('should respect customer opt-out preferences', async () => {
      prisma.appointment.findFirst.mockResolvedValue(mockAppointment as any);
      prisma.tenant.findUnique.mockResolvedValue(mockTenant as any);
      prisma.customerContext.findUnique.mockResolvedValue({
        ...mockCustomerContext,
        reminderPreferences: { unsubscribed: true },
      } as any);

      const result = await service.notifyAppointmentCreated(mockAppointmentId, mockTenantId);

      expect(result.results).toHaveLength(0);
      expect(result.allSuccessful).toBe(true);
    });

    it('should skip channel when customer opts out', async () => {
      prisma.appointment.findFirst.mockResolvedValue(mockAppointment as any);
      prisma.tenant.findUnique.mockResolvedValue(mockTenant as any);
      prisma.customerContext.findUnique.mockResolvedValue({
        ...mockCustomerContext,
        reminderPreferences: { channels: { email: false, sms: true } },
      } as any);
      messagingService.sendSms.mockResolvedValue({ status: 'sent' });

      const result = await service.notifyAppointmentCreated(mockAppointmentId, mockTenantId);

      expect(emailService.sendAppointmentConfirmation).not.toHaveBeenCalled();
      expect(messagingService.sendSms).toHaveBeenCalled();
    });
  });

  // ==========================================================================
  // NOTIFY APPOINTMENT CONFIRMED
  // ==========================================================================

  describe('notifyAppointmentConfirmed', () => {
    it('should send confirmation notification', async () => {
      prisma.appointment.findFirst.mockResolvedValue(mockAppointment as any);
      prisma.tenant.findUnique.mockResolvedValue(mockTenant as any);
      prisma.customerContext.findUnique.mockResolvedValue(mockCustomerContext as any);
      emailService.sendAppointmentConfirmation.mockResolvedValue({ success: true });

      const result = await service.notifyAppointmentConfirmed(mockAppointmentId, mockTenantId);

      expect(result.eventType).toBe(NotificationEventType.APPOINTMENT_CONFIRMED);
      expect(emailService.sendAppointmentConfirmation).toHaveBeenCalled();
    });
  });

  // ==========================================================================
  // NOTIFY APPOINTMENT CANCELLED
  // ==========================================================================

  describe('notifyAppointmentCancelled', () => {
    it('should send cancellation notification', async () => {
      prisma.appointment.findFirst.mockResolvedValue(mockAppointment as any);
      prisma.tenant.findUnique.mockResolvedValue(mockTenant as any);
      prisma.customerContext.findUnique.mockResolvedValue(mockCustomerContext as any);
      emailService.sendEmail.mockResolvedValue({ success: true });
      messagingService.sendSms.mockResolvedValue({ status: 'sent' });

      const result = await service.notifyAppointmentCancelled(mockAppointmentId, mockTenantId);

      expect(result.eventType).toBe(NotificationEventType.APPOINTMENT_CANCELLED);
      expect(emailService.sendEmail).toHaveBeenCalled();
    });
  });

  // ==========================================================================
  // NOTIFY APPOINTMENT RESCHEDULED
  // ==========================================================================

  describe('notifyAppointmentRescheduled', () => {
    it('should send reschedule notification with previous times', async () => {
      prisma.appointment.findFirst.mockResolvedValue(mockAppointment as any);
      prisma.tenant.findUnique.mockResolvedValue(mockTenant as any);
      prisma.customerContext.findUnique.mockResolvedValue(mockCustomerContext as any);
      emailService.sendEmail.mockResolvedValue({ success: true });

      const previousStart = new Date('2024-01-19T10:00:00Z');
      const previousEnd = new Date('2024-01-19T10:30:00Z');

      const result = await service.notifyAppointmentRescheduled(
        mockAppointmentId,
        mockTenantId,
        previousStart,
        previousEnd,
      );

      expect(result.eventType).toBe(NotificationEventType.APPOINTMENT_RESCHEDULED);
    });
  });

  // ==========================================================================
  // SEND REMINDER
  // ==========================================================================

  describe('sendReminder', () => {
    it('should send 24-hour reminder', async () => {
      prisma.appointment.findFirst.mockResolvedValue(mockAppointment as any);
      prisma.tenant.findUnique.mockResolvedValue(mockTenant as any);
      prisma.customerContext.findUnique.mockResolvedValue(mockCustomerContext as any);
      emailService.sendAppointmentReminder.mockResolvedValue({ success: true });

      const result = await service.sendReminder(mockAppointmentId, mockTenantId, 24);

      expect(result.eventType).toBe(NotificationEventType.APPOINTMENT_REMINDER_24H);
      expect(emailService.sendAppointmentReminder).toHaveBeenCalled();
    });

    it('should send 2-hour reminder', async () => {
      prisma.appointment.findFirst.mockResolvedValue(mockAppointment as any);
      prisma.tenant.findUnique.mockResolvedValue(mockTenant as any);
      prisma.customerContext.findUnique.mockResolvedValue(mockCustomerContext as any);
      emailService.sendAppointmentReminder.mockResolvedValue({ success: true });

      const result = await service.sendReminder(mockAppointmentId, mockTenantId, 2);

      expect(result.eventType).toBe(NotificationEventType.APPOINTMENT_REMINDER_2H);
    });
  });

  // ==========================================================================
  // CHANNEL-SPECIFIC TESTS
  // ==========================================================================

  describe('email notifications', () => {
    it('should skip email when customer has no email', async () => {
      const appointmentNoEmail = {
        ...mockAppointment,
        customer: { ...mockCustomer, email: null },
      };
      prisma.appointment.findFirst.mockResolvedValue(appointmentNoEmail as any);
      prisma.tenant.findUnique.mockResolvedValue(mockTenant as any);
      prisma.customerContext.findUnique.mockResolvedValue(mockCustomerContext as any);
      messagingService.sendSms.mockResolvedValue({ status: 'sent' });

      await service.notifyAppointmentCreated(mockAppointmentId, mockTenantId);

      expect(emailService.sendAppointmentConfirmation).not.toHaveBeenCalled();
    });

    it('should handle email service failure gracefully', async () => {
      prisma.appointment.findFirst.mockResolvedValue(mockAppointment as any);
      prisma.tenant.findUnique.mockResolvedValue(mockTenant as any);
      prisma.customerContext.findUnique.mockResolvedValue(mockCustomerContext as any);
      emailService.sendAppointmentConfirmation.mockRejectedValue(new Error('SMTP error'));
      messagingService.sendSms.mockResolvedValue({ status: 'sent' });

      const result = await service.notifyAppointmentCreated(mockAppointmentId, mockTenantId);

      const emailResult = result.results.find(r => r.channel === NotificationChannel.EMAIL);
      expect(emailResult?.success).toBe(false);
      expect(emailResult?.error).toContain('SMTP error');
    });
  });

  describe('SMS notifications', () => {
    it('should skip SMS when customer has no phone', async () => {
      const appointmentNoPhone = {
        ...mockAppointment,
        customer: { ...mockCustomer, phone: null },
      };
      prisma.appointment.findFirst.mockResolvedValue(appointmentNoPhone as any);
      prisma.tenant.findUnique.mockResolvedValue(mockTenant as any);
      prisma.customerContext.findUnique.mockResolvedValue(mockCustomerContext as any);
      emailService.sendAppointmentConfirmation.mockResolvedValue({ success: true });

      await service.notifyAppointmentCreated(mockAppointmentId, mockTenantId);

      expect(messagingService.sendSms).not.toHaveBeenCalled();
    });

    it('should handle SMS service failure gracefully', async () => {
      prisma.appointment.findFirst.mockResolvedValue(mockAppointment as any);
      prisma.tenant.findUnique.mockResolvedValue(mockTenant as any);
      prisma.customerContext.findUnique.mockResolvedValue(mockCustomerContext as any);
      emailService.sendAppointmentConfirmation.mockResolvedValue({ success: true });
      messagingService.sendSms.mockRejectedValue(new Error('Twilio error'));

      const result = await service.notifyAppointmentCreated(mockAppointmentId, mockTenantId);

      const smsResult = result.results.find(r => r.channel === NotificationChannel.SMS);
      expect(smsResult?.success).toBe(false);
    });
  });

  describe('WhatsApp notifications', () => {
    it('should send WhatsApp when enabled', async () => {
      const tenantWithWhatsApp = {
        ...mockTenant,
        settings: {
          notificationSettings: {
            enabled: true,
            defaultChannels: [NotificationChannel.WHATSAPP],
            whatsapp: { enabled: true },
            appointmentCreated: { enabled: true, channels: [NotificationChannel.WHATSAPP] },
          },
        },
      };
      prisma.appointment.findFirst.mockResolvedValue(mockAppointment as any);
      prisma.tenant.findUnique.mockResolvedValue(tenantWithWhatsApp as any);
      prisma.customerContext.findUnique.mockResolvedValue(mockCustomerContext as any);
      messagingService.sendWhatsAppByCategory.mockResolvedValue({ success: true });

      await service.notifyAppointmentCreated(mockAppointmentId, mockTenantId);

      expect(messagingService.sendWhatsAppByCategory).toHaveBeenCalled();
    });

    it('should handle missing WhatsApp template gracefully', async () => {
      const tenantWithWhatsApp = {
        ...mockTenant,
        settings: {
          notificationSettings: {
            enabled: true,
            defaultChannels: [NotificationChannel.WHATSAPP],
            whatsapp: { enabled: true },
            appointmentCreated: { enabled: true, channels: [NotificationChannel.WHATSAPP] },
          },
        },
      };
      prisma.appointment.findFirst.mockResolvedValue(mockAppointment as any);
      prisma.tenant.findUnique.mockResolvedValue(tenantWithWhatsApp as any);
      prisma.customerContext.findUnique.mockResolvedValue(mockCustomerContext as any);
      messagingService.sendWhatsAppByCategory.mockRejectedValue(new Error('No active template'));

      const result = await service.notifyAppointmentCreated(mockAppointmentId, mockTenantId);

      const whatsappResult = result.results.find(r => r.channel === NotificationChannel.WHATSAPP);
      expect(whatsappResult?.success).toBe(false);
      expect(whatsappResult?.error).toContain('Template not configured');
    });
  });

  // ==========================================================================
  // DEFAULT SETTINGS FALLBACK
  // ==========================================================================

  describe('default settings', () => {
    it('should use default settings when tenant has no notification settings', async () => {
      prisma.appointment.findFirst.mockResolvedValue(mockAppointment as any);
      prisma.tenant.findUnique.mockResolvedValue({
        id: mockTenantId,
        name: 'Test Business',
        settings: {},
      } as any);
      prisma.customerContext.findUnique.mockResolvedValue(mockCustomerContext as any);

      const result = await service.notifyAppointmentCreated(mockAppointmentId, mockTenantId);

      // Should apply default settings which have email enabled
      expect(result).toBeDefined();
    });
  });

  // ==========================================================================
  // ERROR HANDLING
  // ==========================================================================

  describe('error handling', () => {
    it('should catch and return errors gracefully', async () => {
      prisma.appointment.findFirst.mockRejectedValue(new Error('Database error'));

      const result = await service.notifyAppointmentCreated(mockAppointmentId, mockTenantId);

      expect(result.allSuccessful).toBe(false);
      expect(result.results[0].error).toContain('Database error');
    });
  });
});
