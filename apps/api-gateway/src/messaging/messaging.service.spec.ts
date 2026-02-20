import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { MessagingService } from './messaging.service.js';
import { PrismaService } from '../database/prisma.service.js';
import { TwilioService } from '../integrations/twilio.service.js';
import { MessageTemplatesService } from './message-templates.service.js';
import { SmsResult, BulkSmsResult } from '../integrations/dto/sms.dto.js';
import { WhatsAppResult } from '../integrations/dto/whatsapp.dto.js';
import {
  MockedPrismaService,
  createMockPrismaService,
} from '../common/testing/mock-prisma.types.js';

// Mock data
const mockTenant = {
  id: 'tenant-123',
  name: 'Test Tenant',
  subdomain: 'test',
  phoneNumber: '+1234567890',
  whatsappNumber: '+1234567891',
  settings: {
    twilioAccountSid: 'AC123',
    twilioAuthToken: 'auth-token-123',
    twilioPhoneNumber: '+1234567890',
    twilioWhatsAppNumber: '+1234567891',
  },
  active: true,
};

const mockInactiveTenant = {
  ...mockTenant,
  id: 'tenant-inactive',
  active: false,
};

const mockCustomer = {
  id: 'customer-123',
  tenantId: 'tenant-123',
  firstName: 'John',
  lastName: 'Doe',
  phone: '+1987654321',
  email: 'john@example.com',
};

const mockMessage = {
  id: 'msg-123',
  tenantId: 'tenant-123',
  customerId: 'customer-123',
  channel: 'sms',
  direction: 'outbound',
  content: 'Hello, this is a test message.',
  status: 'queued',
  externalMessageId: 'SM123456789',
  metadata: {
    to: '+1987654321',
    from: '+1234567890',
    sentAt: '2025-01-20T10:00:00Z',
  },
  createdAt: new Date(),
  updatedAt: new Date(),
};

const mockSmsResult: SmsResult = {
  success: true,
  messageSid: 'SM123456789',
  to: '+1987654321',
  from: '+1234567890',
  status: 'queued',
  segments: 1,
};

const mockSmsFailedResult: SmsResult = {
  success: false,
  messageSid: null,
  to: '+1987654321',
  from: '+1234567890',
  status: 'failed',
  error: 'Invalid phone number',
  errorCode: 21211,
};

const mockWhatsAppResult: WhatsAppResult = {
  success: true,
  messageSid: 'WA123456789',
  to: '+1987654321',
  from: '+1234567890',
  status: 'queued',
};

const mockWhatsAppFailedResult: WhatsAppResult = {
  success: false,
  messageSid: null,
  to: '+1987654321',
  from: '+1234567890',
  status: 'failed',
  error: 'WhatsApp not configured for this number',
  errorCode: 63007,
};

const mockBulkSmsResult: BulkSmsResult = {
  totalRequested: 3,
  successful: 2,
  failed: 1,
  results: [
    {
      success: true,
      messageSid: 'SM111',
      to: '+1111111111',
      from: '+1234567890',
      status: 'queued',
    },
    {
      success: true,
      messageSid: 'SM222',
      to: '+2222222222',
      from: '+1234567890',
      status: 'queued',
    },
    {
      success: false,
      messageSid: null,
      to: '+3333333333',
      from: '+1234567890',
      status: 'failed',
      error: 'Invalid number',
    },
  ],
};

const mockMessageStatus = {
  status: 'delivered',
  errorCode: undefined,
  errorMessage: undefined,
};

describe('MessagingService', () => {
  let service: MessagingService;
  let prismaService: MockedPrismaService;
  let twilioService: jest.Mocked<TwilioService>;

  beforeEach(async () => {
    prismaService = createMockPrismaService();

    const mockTwilioService = {
      sendSms: jest.fn(),
      sendWhatsApp: jest.fn(),
      sendBulkSms: jest.fn(),
      getMessageStatus: jest.fn(),
      isConfigured: jest.fn().mockReturnValue(true),
      validateTwilioCredentials: jest.fn(), // Validates credentials before send
    };

    const mockTemplateService = {
      findOne: jest.fn(),
      findByCategory: jest.fn(),
      renderById: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MessagingService,
        {
          provide: PrismaService,
          useValue: prismaService,
        },
        {
          provide: TwilioService,
          useValue: mockTwilioService,
        },
        {
          provide: MessageTemplatesService,
          useValue: mockTemplateService,
        },
      ],
    }).compile();

    service = module.get<MessagingService>(MessagingService);
    twilioService = module.get(TwilioService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // ============================================================================
  // sendSms() Tests
  // ============================================================================

  describe('sendSms', () => {
    const sendSmsDto = {
      to: '+1987654321',
      body: 'Hello, this is a test message.',
      from: '+1234567890',
    };

    it('should send SMS successfully', async () => {
      prismaService.tenant.findUnique.mockResolvedValue(mockTenant);
      prismaService.customer.findFirst.mockResolvedValue(mockCustomer);
      prismaService.message.create.mockResolvedValue(mockMessage);
      twilioService.sendSms.mockResolvedValue(mockSmsResult);

      const result = await service.sendSms('tenant-123', sendSmsDto);

      expect(result).toEqual(mockSmsResult);
      expect(result.success).toBe(true);
      expect(result.messageSid).toBe('SM123456789');
      expect(result.status).toBe('queued');
      expect(twilioService.sendSms).toHaveBeenCalledWith(
        sendSmsDto.to,
        sendSmsDto.body,
        sendSmsDto.from,
        expect.objectContaining({
          twilioAccountSid: 'AC123',
          twilioAuthToken: 'auth-token-123',
        }),
      );
    });

    it('should send SMS without explicit from number', async () => {
      const dtoWithoutFrom = {
        to: '+1987654321',
        body: 'Hello, this is a test message.',
      };

      prismaService.tenant.findUnique.mockResolvedValue(mockTenant);
      prismaService.customer.findFirst.mockResolvedValue(mockCustomer);
      prismaService.message.create.mockResolvedValue(mockMessage);
      twilioService.sendSms.mockResolvedValue(mockSmsResult);

      const result = await service.sendSms('tenant-123', dtoWithoutFrom);

      expect(result.success).toBe(true);
      expect(twilioService.sendSms).toHaveBeenCalledWith(
        dtoWithoutFrom.to,
        dtoWithoutFrom.body,
        undefined,
        expect.any(Object),
      );
    });

    it('should throw NotFoundException when tenant does not exist', async () => {
      prismaService.tenant.findUnique.mockResolvedValue(null);

      await expect(service.sendSms('nonexistent-tenant', sendSmsDto)).rejects.toThrow(
        NotFoundException,
      );
      expect(twilioService.sendSms).not.toHaveBeenCalled();
    });

    it('should throw BadRequestException when tenant is inactive', async () => {
      prismaService.tenant.findUnique.mockResolvedValue(mockInactiveTenant);

      await expect(service.sendSms('tenant-inactive', sendSmsDto)).rejects.toThrow(
        BadRequestException,
      );
      expect(twilioService.sendSms).not.toHaveBeenCalled();
    });

    it('should handle SMS send failure gracefully', async () => {
      prismaService.tenant.findUnique.mockResolvedValue(mockTenant);
      prismaService.customer.findFirst.mockResolvedValue(mockCustomer);
      prismaService.message.create.mockResolvedValue(mockMessage);
      twilioService.sendSms.mockResolvedValue(mockSmsFailedResult);

      const result = await service.sendSms('tenant-123', sendSmsDto);

      expect(result.success).toBe(false);
      expect(result.status).toBe('failed');
      expect(result.error).toBe('Invalid phone number');
      expect(result.errorCode).toBe(21211);
    });

    it('should log message even when customer is not found', async () => {
      prismaService.tenant.findUnique.mockResolvedValue(mockTenant);
      prismaService.customer.findFirst.mockResolvedValue(null);
      prismaService.message.create.mockResolvedValue(mockMessage);
      twilioService.sendSms.mockResolvedValue(mockSmsResult);

      const result = await service.sendSms('tenant-123', sendSmsDto);

      expect(result.success).toBe(true);
      expect(prismaService.message.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            customerId: null,
            channel: 'sms',
            direction: 'outbound',
          }),
        }),
      );
    });

    it('should associate message with customer when found by phone', async () => {
      prismaService.tenant.findUnique.mockResolvedValue(mockTenant);
      prismaService.customer.findFirst.mockResolvedValue(mockCustomer);
      prismaService.message.create.mockResolvedValue(mockMessage);
      twilioService.sendSms.mockResolvedValue(mockSmsResult);

      await service.sendSms('tenant-123', sendSmsDto);

      expect(prismaService.customer.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            tenantId: 'tenant-123',
            phone: sendSmsDto.to,
          },
        }),
      );
      expect(prismaService.message.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            customerId: 'customer-123',
          }),
        }),
      );
    });

    it('should continue sending even if message logging fails', async () => {
      prismaService.tenant.findUnique.mockResolvedValue(mockTenant);
      prismaService.customer.findFirst.mockResolvedValue(mockCustomer);
      prismaService.message.create.mockRejectedValue(new Error('Database error'));
      twilioService.sendSms.mockResolvedValue(mockSmsResult);

      const result = await service.sendSms('tenant-123', sendSmsDto);

      expect(result.success).toBe(true);
      expect(result.messageSid).toBe('SM123456789');
    });

    it('should use tenant settings for Twilio configuration', async () => {
      const tenantWithCustomTwilio = {
        ...mockTenant,
        settings: {
          twilioAccountSid: 'CUSTOM_SID',
          twilioAuthToken: 'CUSTOM_TOKEN',
          twilioPhoneNumber: '+9999999999',
        },
      };
      prismaService.tenant.findUnique.mockResolvedValue(tenantWithCustomTwilio);
      prismaService.customer.findFirst.mockResolvedValue(null);
      prismaService.message.create.mockResolvedValue(mockMessage);
      twilioService.sendSms.mockResolvedValue(mockSmsResult);

      await service.sendSms('tenant-123', sendSmsDto);

      expect(twilioService.sendSms).toHaveBeenCalledWith(
        sendSmsDto.to,
        sendSmsDto.body,
        sendSmsDto.from,
        expect.objectContaining({
          twilioAccountSid: 'CUSTOM_SID',
          twilioAuthToken: 'CUSTOM_TOKEN',
          twilioPhoneNumber: '+9999999999',
        }),
      );
    });
  });

  // ============================================================================
  // sendWhatsApp() Tests
  // ============================================================================

  describe('sendWhatsApp', () => {
    const sendWhatsAppDto = {
      to: '+1987654321',
      body: 'Hello via WhatsApp!',
      from: '+1234567891',
    };

    it('should send WhatsApp message successfully', async () => {
      prismaService.tenant.findUnique.mockResolvedValue(mockTenant);
      prismaService.customer.findFirst.mockResolvedValue(mockCustomer);
      prismaService.message.create.mockResolvedValue(mockMessage);
      twilioService.sendWhatsApp.mockResolvedValue(mockWhatsAppResult);

      const result = await service.sendWhatsApp('tenant-123', sendWhatsAppDto);

      expect(result).toEqual(mockWhatsAppResult);
      expect(result.success).toBe(true);
      expect(result.messageSid).toBe('WA123456789');
      expect(twilioService.sendWhatsApp).toHaveBeenCalledWith(
        sendWhatsAppDto.to,
        sendWhatsAppDto.body,
        sendWhatsAppDto.from,
        expect.any(Object),
        undefined,
      );
    });

    it('should send WhatsApp message with media URL', async () => {
      const dtoWithMedia = {
        ...sendWhatsAppDto,
        mediaUrl: 'https://example.com/image.jpg',
      };

      prismaService.tenant.findUnique.mockResolvedValue(mockTenant);
      prismaService.customer.findFirst.mockResolvedValue(mockCustomer);
      prismaService.message.create.mockResolvedValue(mockMessage);
      twilioService.sendWhatsApp.mockResolvedValue(mockWhatsAppResult);

      await service.sendWhatsApp('tenant-123', dtoWithMedia);

      expect(twilioService.sendWhatsApp).toHaveBeenCalledWith(
        dtoWithMedia.to,
        dtoWithMedia.body,
        dtoWithMedia.from,
        expect.any(Object),
        'https://example.com/image.jpg',
      );
    });

    it('should throw NotFoundException when tenant does not exist', async () => {
      prismaService.tenant.findUnique.mockResolvedValue(null);

      await expect(service.sendWhatsApp('nonexistent-tenant', sendWhatsAppDto)).rejects.toThrow(
        NotFoundException,
      );
      expect(twilioService.sendWhatsApp).not.toHaveBeenCalled();
    });

    it('should throw BadRequestException when tenant is inactive', async () => {
      prismaService.tenant.findUnique.mockResolvedValue(mockInactiveTenant);

      await expect(service.sendWhatsApp('tenant-inactive', sendWhatsAppDto)).rejects.toThrow(
        BadRequestException,
      );
      expect(twilioService.sendWhatsApp).not.toHaveBeenCalled();
    });

    it('should handle WhatsApp send failure gracefully', async () => {
      prismaService.tenant.findUnique.mockResolvedValue(mockTenant);
      prismaService.customer.findFirst.mockResolvedValue(mockCustomer);
      prismaService.message.create.mockResolvedValue(mockMessage);
      twilioService.sendWhatsApp.mockResolvedValue(mockWhatsAppFailedResult);

      const result = await service.sendWhatsApp('tenant-123', sendWhatsAppDto);

      expect(result.success).toBe(false);
      expect(result.status).toBe('failed');
      expect(result.error).toBe('WhatsApp not configured for this number');
      expect(result.errorCode).toBe(63007);
    });

    it('should log WhatsApp message with correct channel', async () => {
      prismaService.tenant.findUnique.mockResolvedValue(mockTenant);
      prismaService.customer.findFirst.mockResolvedValue(mockCustomer);
      prismaService.message.create.mockResolvedValue(mockMessage);
      twilioService.sendWhatsApp.mockResolvedValue(mockWhatsAppResult);

      await service.sendWhatsApp('tenant-123', sendWhatsAppDto);

      expect(prismaService.message.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            channel: 'whatsapp',
            direction: 'outbound',
            tenantId: 'tenant-123',
          }),
        }),
      );
    });

    it('should use tenant WhatsApp number from settings', async () => {
      const tenantWithWhatsApp = {
        ...mockTenant,
        whatsappNumber: '+5555555555',
        settings: {
          ...mockTenant.settings,
          twilioWhatsAppNumber: '+5555555555',
        },
      };
      prismaService.tenant.findUnique.mockResolvedValue(tenantWithWhatsApp);
      prismaService.customer.findFirst.mockResolvedValue(null);
      prismaService.message.create.mockResolvedValue(mockMessage);
      twilioService.sendWhatsApp.mockResolvedValue(mockWhatsAppResult);

      await service.sendWhatsApp('tenant-123', { to: '+1987654321', body: 'Test' });

      expect(twilioService.sendWhatsApp).toHaveBeenCalledWith(
        '+1987654321',
        'Test',
        undefined,
        expect.objectContaining({
          twilioWhatsAppNumber: '+5555555555',
        }),
        undefined,
      );
    });
  });

  // ============================================================================
  // sendBulkSms() Tests
  // ============================================================================

  describe('sendBulkSms', () => {
    const bulkSmsDto = {
      recipients: ['+1111111111', '+2222222222', '+3333333333'],
      body: 'Bulk message to all recipients',
      from: '+1234567890',
    };

    it('should send bulk SMS successfully', async () => {
      prismaService.tenant.findUnique.mockResolvedValue(mockTenant);
      prismaService.customer.findFirst.mockResolvedValue(null);
      prismaService.message.create.mockResolvedValue(mockMessage);
      twilioService.sendBulkSms.mockResolvedValue(mockBulkSmsResult);

      const result = await service.sendBulkSms('tenant-123', bulkSmsDto);

      expect(result.totalRequested).toBe(3);
      expect(result.successful).toBe(2);
      expect(result.failed).toBe(1);
      expect(result.results).toHaveLength(3);
      expect(twilioService.sendBulkSms).toHaveBeenCalledWith(
        bulkSmsDto.recipients,
        bulkSmsDto.body,
        bulkSmsDto.from,
        expect.any(Object),
      );
    });

    it('should throw NotFoundException when tenant does not exist', async () => {
      prismaService.tenant.findUnique.mockResolvedValue(null);

      await expect(service.sendBulkSms('nonexistent-tenant', bulkSmsDto)).rejects.toThrow(
        NotFoundException,
      );
      expect(twilioService.sendBulkSms).not.toHaveBeenCalled();
    });

    it('should throw BadRequestException when tenant is inactive', async () => {
      prismaService.tenant.findUnique.mockResolvedValue(mockInactiveTenant);

      await expect(service.sendBulkSms('tenant-inactive', bulkSmsDto)).rejects.toThrow(
        BadRequestException,
      );
      expect(twilioService.sendBulkSms).not.toHaveBeenCalled();
    });

    it('should log each message in bulk send', async () => {
      prismaService.tenant.findUnique.mockResolvedValue(mockTenant);
      prismaService.customer.findFirst.mockResolvedValue(null);
      prismaService.message.create.mockResolvedValue(mockMessage);
      twilioService.sendBulkSms.mockResolvedValue(mockBulkSmsResult);

      await service.sendBulkSms('tenant-123', bulkSmsDto);

      // Should call message.create for each result
      expect(prismaService.message.create).toHaveBeenCalledTimes(3);
    });

    it('should look up customer for each recipient', async () => {
      prismaService.tenant.findUnique.mockResolvedValue(mockTenant);
      prismaService.customer.findFirst
        .mockResolvedValueOnce({ id: 'customer-1' })
        .mockResolvedValueOnce({ id: 'customer-2' })
        .mockResolvedValueOnce(null);
      prismaService.message.create.mockResolvedValue(mockMessage);
      twilioService.sendBulkSms.mockResolvedValue(mockBulkSmsResult);

      await service.sendBulkSms('tenant-123', bulkSmsDto);

      expect(prismaService.customer.findFirst).toHaveBeenCalledTimes(3);
    });

    it('should handle partial bulk send success', async () => {
      const partialResult: BulkSmsResult = {
        totalRequested: 3,
        successful: 1,
        failed: 2,
        results: [
          {
            success: true,
            messageSid: 'SM111',
            to: '+1111111111',
            from: '+1234567890',
            status: 'queued',
          },
          {
            success: false,
            messageSid: null,
            to: '+2222222222',
            from: '+1234567890',
            status: 'failed',
            error: 'Invalid number',
          },
          {
            success: false,
            messageSid: null,
            to: '+3333333333',
            from: '+1234567890',
            status: 'failed',
            error: 'Number blocked',
          },
        ],
      };

      prismaService.tenant.findUnique.mockResolvedValue(mockTenant);
      prismaService.customer.findFirst.mockResolvedValue(null);
      prismaService.message.create.mockResolvedValue(mockMessage);
      twilioService.sendBulkSms.mockResolvedValue(partialResult);

      const result = await service.sendBulkSms('tenant-123', bulkSmsDto);

      expect(result.successful).toBe(1);
      expect(result.failed).toBe(2);
      expect(result.results.filter((r) => r.success)).toHaveLength(1);
      expect(result.results.filter((r) => !r.success)).toHaveLength(2);
    });

    it('should send bulk SMS without explicit from number', async () => {
      const dtoWithoutFrom = {
        recipients: ['+1111111111', '+2222222222'],
        body: 'Bulk message',
      };

      prismaService.tenant.findUnique.mockResolvedValue(mockTenant);
      prismaService.customer.findFirst.mockResolvedValue(null);
      prismaService.message.create.mockResolvedValue(mockMessage);
      twilioService.sendBulkSms.mockResolvedValue({
        totalRequested: 2,
        successful: 2,
        failed: 0,
        results: [
          {
            success: true,
            messageSid: 'SM1',
            to: '+1111111111',
            from: '+1234567890',
            status: 'queued',
          },
          {
            success: true,
            messageSid: 'SM2',
            to: '+2222222222',
            from: '+1234567890',
            status: 'queued',
          },
        ],
      });

      const result = await service.sendBulkSms('tenant-123', dtoWithoutFrom);

      expect(result.successful).toBe(2);
      expect(twilioService.sendBulkSms).toHaveBeenCalledWith(
        dtoWithoutFrom.recipients,
        dtoWithoutFrom.body,
        undefined,
        expect.any(Object),
      );
    });
  });

  // ============================================================================
  // getMessageStatus() Tests
  // ============================================================================

  describe('getMessageStatus', () => {
    it('should return message status successfully', async () => {
      prismaService.tenant.findUnique.mockResolvedValue(mockTenant);
      twilioService.getMessageStatus.mockResolvedValue(mockMessageStatus);

      const result = await service.getMessageStatus('tenant-123', 'SM123456789');

      expect(result).toEqual(mockMessageStatus);
      expect(result?.status).toBe('delivered');
      expect(twilioService.getMessageStatus).toHaveBeenCalledWith(
        'SM123456789',
        expect.any(Object),
      );
    });

    it('should throw NotFoundException when tenant does not exist', async () => {
      prismaService.tenant.findUnique.mockResolvedValue(null);

      await expect(service.getMessageStatus('nonexistent-tenant', 'SM123')).rejects.toThrow(
        NotFoundException,
      );
      expect(twilioService.getMessageStatus).not.toHaveBeenCalled();
    });

    it('should throw BadRequestException when tenant is inactive', async () => {
      prismaService.tenant.findUnique.mockResolvedValue(mockInactiveTenant);

      await expect(service.getMessageStatus('tenant-inactive', 'SM123')).rejects.toThrow(
        BadRequestException,
      );
      expect(twilioService.getMessageStatus).not.toHaveBeenCalled();
    });

    it('should return null when message not found', async () => {
      prismaService.tenant.findUnique.mockResolvedValue(mockTenant);
      twilioService.getMessageStatus.mockResolvedValue(null);

      const result = await service.getMessageStatus('tenant-123', 'SM_INVALID');

      expect(result).toBeNull();
    });

    it('should return status with error details for failed message', async () => {
      const failedStatus = {
        status: 'failed',
        errorCode: 30003,
        errorMessage: 'Unreachable destination handset',
      };
      prismaService.tenant.findUnique.mockResolvedValue(mockTenant);
      twilioService.getMessageStatus.mockResolvedValue(failedStatus);

      const result = await service.getMessageStatus('tenant-123', 'SM_FAILED');

      expect(result?.status).toBe('failed');
      expect(result?.errorCode).toBe(30003);
      expect(result?.errorMessage).toBe('Unreachable destination handset');
    });
  });

  // ============================================================================
  // Tenant Settings Tests
  // ============================================================================

  describe('tenant settings handling', () => {
    it('should handle tenant with no settings object', async () => {
      const tenantNoSettings = {
        ...mockTenant,
        settings: null,
      };
      prismaService.tenant.findUnique.mockResolvedValue(tenantNoSettings);
      prismaService.customer.findFirst.mockResolvedValue(null);
      prismaService.message.create.mockResolvedValue(mockMessage);
      twilioService.sendSms.mockResolvedValue(mockSmsResult);

      const result = await service.sendSms('tenant-123', { to: '+1987654321', body: 'Test' });

      expect(result.success).toBe(true);
      expect(twilioService.sendSms).toHaveBeenCalledWith(
        '+1987654321',
        'Test',
        undefined,
        expect.objectContaining({
          twilioPhoneNumber: '+1234567890',
        }),
      );
    });

    it('should fall back to tenant phone number when settings phone is not set', async () => {
      const tenantPartialSettings = {
        ...mockTenant,
        phoneNumber: '+9876543210',
        settings: {
          twilioAccountSid: 'AC123',
          twilioAuthToken: 'token',
          // No twilioPhoneNumber
        },
      };
      prismaService.tenant.findUnique.mockResolvedValue(tenantPartialSettings);
      prismaService.customer.findFirst.mockResolvedValue(null);
      prismaService.message.create.mockResolvedValue(mockMessage);
      twilioService.sendSms.mockResolvedValue(mockSmsResult);

      await service.sendSms('tenant-123', { to: '+1987654321', body: 'Test' });

      expect(twilioService.sendSms).toHaveBeenCalledWith(
        '+1987654321',
        'Test',
        undefined,
        expect.objectContaining({
          twilioPhoneNumber: '+9876543210',
        }),
      );
    });

    it('should fall back to tenant WhatsApp number when settings WhatsApp is not set', async () => {
      const tenantPartialSettings = {
        ...mockTenant,
        whatsappNumber: '+8888888888',
        settings: {
          twilioAccountSid: 'AC123',
          twilioAuthToken: 'token',
          // No twilioWhatsAppNumber
        },
      };
      prismaService.tenant.findUnique.mockResolvedValue(tenantPartialSettings);
      prismaService.customer.findFirst.mockResolvedValue(null);
      prismaService.message.create.mockResolvedValue(mockMessage);
      twilioService.sendWhatsApp.mockResolvedValue(mockWhatsAppResult);

      await service.sendWhatsApp('tenant-123', { to: '+1987654321', body: 'Test' });

      expect(twilioService.sendWhatsApp).toHaveBeenCalledWith(
        '+1987654321',
        'Test',
        undefined,
        expect.objectContaining({
          twilioWhatsAppNumber: '+8888888888',
        }),
        undefined,
      );
    });
  });

  // ============================================================================
  // Message Logging Tests
  // ============================================================================

  describe('message logging', () => {
    it('should log SMS message with correct metadata', async () => {
      prismaService.tenant.findUnique.mockResolvedValue(mockTenant);
      prismaService.customer.findFirst.mockResolvedValue(mockCustomer);
      prismaService.message.create.mockResolvedValue(mockMessage);
      twilioService.sendSms.mockResolvedValue(mockSmsResult);

      await service.sendSms('tenant-123', { to: '+1987654321', body: 'Test message' });

      expect(prismaService.message.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenantId: 'tenant-123',
          customerId: 'customer-123',
          channel: 'sms',
          direction: 'outbound',
          content: 'Test message',
          status: 'queued',
          externalMessageId: 'SM123456789',
          metadata: expect.objectContaining({
            to: '+1987654321',
            from: '+1234567890',
            sentAt: expect.any(String),
          }),
        }),
      });
    });

    it('should log WhatsApp message with correct metadata', async () => {
      prismaService.tenant.findUnique.mockResolvedValue(mockTenant);
      prismaService.customer.findFirst.mockResolvedValue(mockCustomer);
      prismaService.message.create.mockResolvedValue(mockMessage);
      twilioService.sendWhatsApp.mockResolvedValue(mockWhatsAppResult);

      await service.sendWhatsApp('tenant-123', { to: '+1987654321', body: 'WhatsApp test' });

      expect(prismaService.message.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          channel: 'whatsapp',
          direction: 'outbound',
          content: 'WhatsApp test',
          externalMessageId: 'WA123456789',
        }),
      });
    });

    it('should log failed message status', async () => {
      prismaService.tenant.findUnique.mockResolvedValue(mockTenant);
      prismaService.customer.findFirst.mockResolvedValue(null);
      prismaService.message.create.mockResolvedValue(mockMessage);
      twilioService.sendSms.mockResolvedValue(mockSmsFailedResult);

      await service.sendSms('tenant-123', { to: '+1987654321', body: 'Test' });

      expect(prismaService.message.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          status: 'failed',
          externalMessageId: null,
        }),
      });
    });

    it('should not fail send operation if logging throws', async () => {
      prismaService.tenant.findUnique.mockResolvedValue(mockTenant);
      prismaService.customer.findFirst.mockResolvedValue(null);
      prismaService.message.create.mockRejectedValue(new Error('DB connection failed'));
      twilioService.sendSms.mockResolvedValue(mockSmsResult);

      const result = await service.sendSms('tenant-123', { to: '+1987654321', body: 'Test' });

      // Should still return successful result
      expect(result.success).toBe(true);
      expect(result.messageSid).toBe('SM123456789');
    });
  });

  // ============================================================================
  // Error Handling Tests
  // ============================================================================

  describe('error handling', () => {
    it('should handle Twilio service throwing an error', async () => {
      prismaService.tenant.findUnique.mockResolvedValue(mockTenant);
      twilioService.sendSms.mockRejectedValue(new Error('Twilio API error'));

      await expect(
        service.sendSms('tenant-123', { to: '+1987654321', body: 'Test' }),
      ).rejects.toThrow('Twilio API error');
    });

    it('should handle database error when fetching tenant', async () => {
      prismaService.tenant.findUnique.mockRejectedValue(new Error('Database connection failed'));

      await expect(
        service.sendSms('tenant-123', { to: '+1987654321', body: 'Test' }),
      ).rejects.toThrow('Database connection failed');
    });

    it('should handle Twilio bulk SMS service error', async () => {
      prismaService.tenant.findUnique.mockResolvedValue(mockTenant);
      twilioService.sendBulkSms.mockRejectedValue(new Error('Rate limit exceeded'));

      await expect(
        service.sendBulkSms('tenant-123', {
          recipients: ['+1111111111'],
          body: 'Test',
        }),
      ).rejects.toThrow('Rate limit exceeded');
    });

    it('should handle WhatsApp service error', async () => {
      prismaService.tenant.findUnique.mockResolvedValue(mockTenant);
      twilioService.sendWhatsApp.mockRejectedValue(new Error('WhatsApp sandbox expired'));

      await expect(
        service.sendWhatsApp('tenant-123', { to: '+1987654321', body: 'Test' }),
      ).rejects.toThrow('WhatsApp sandbox expired');
    });
  });
});
