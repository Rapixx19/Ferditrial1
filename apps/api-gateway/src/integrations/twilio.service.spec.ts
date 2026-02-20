import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { TwilioService } from './twilio.service.js';

// Mock the twilio module
jest.mock('twilio', () => {
  const mockMessagesCreate = jest.fn();
  const mockCallsCreate = jest.fn();
  const mockRecordingsList = jest.fn();
  const mockMessagesFetch = jest.fn();
  const mockValidateRequest = jest.fn();

  const mockClient = {
    messages: {
      create: mockMessagesCreate,
    },
    calls: {
      create: mockCallsCreate,
    },
    recordings: {
      list: mockRecordingsList,
    },
  };

  // Add fetch method to messages
  (mockClient.messages as any) = jest.fn().mockReturnValue({
    fetch: mockMessagesFetch,
  });
  mockClient.messages.create = mockMessagesCreate;

  const twilioFn = jest.fn(() => mockClient);
  (twilioFn as any).validateRequest = mockValidateRequest;

  return {
    __esModule: true,
    default: twilioFn,
  };
});

import twilio from 'twilio';

describe('TwilioService', () => {
  let service: TwilioService;
  let configService: jest.Mocked<ConfigService>;

  const mockAccountSid = 'ACtest123456789';
  const mockAuthToken = 'test-auth-token';
  const mockPhoneNumber = '+1234567890';
  const mockWhatsAppNumber = '+0987654321';
  const mockWebhookBaseUrl = 'https://api.example.com';

  beforeEach(async () => {
    jest.clearAllMocks();

    const mockConfigService = {
      get: jest.fn((key: string) => {
        switch (key) {
          case 'TWILIO_ACCOUNT_SID':
            return mockAccountSid;
          case 'TWILIO_AUTH_TOKEN':
            return mockAuthToken;
          case 'TWILIO_PHONE_NUMBER':
            return mockPhoneNumber;
          case 'TWILIO_WHATSAPP_NUMBER':
            return mockWhatsAppNumber;
          case 'WEBHOOK_BASE_URL':
            return mockWebhookBaseUrl;
          default:
            return undefined;
        }
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TwilioService,
        { provide: ConfigService, useValue: mockConfigService },
      ],
    }).compile();

    service = module.get<TwilioService>(TwilioService);
    configService = module.get(ConfigService);
  });

  describe('isConfigured', () => {
    it('should return true when Twilio is configured', () => {
      expect(service.isConfigured()).toBe(true);
    });

    it('should return false when Twilio is not configured', async () => {
      const mockConfigServiceNoTwilio = {
        get: jest.fn(() => undefined),
      };

      const module: TestingModule = await Test.createTestingModule({
        providers: [
          TwilioService,
          { provide: ConfigService, useValue: mockConfigServiceNoTwilio },
        ],
      }).compile();

      const unconfiguredService = module.get<TwilioService>(TwilioService);
      expect(unconfiguredService.isConfigured()).toBe(false);
    });
  });

  describe('sendSms', () => {
    it('should send SMS successfully', async () => {
      const mockResponse = {
        sid: 'SM123456789',
        to: '+1555123456',
        from: mockPhoneNumber,
        numSegments: '1',
        price: '0.0075',
        priceUnit: 'USD',
      };

      const twilioClient = (twilio as unknown as jest.Mock)();
      twilioClient.messages.create.mockResolvedValue(mockResponse);

      const result = await service.sendSms('+1555123456', 'Hello, World!');

      expect(result.success).toBe(true);
      expect(result.messageSid).toBe('SM123456789');
      expect(result.status).toBe('queued');
      expect(twilioClient.messages.create).toHaveBeenCalledWith(
        expect.objectContaining({
          to: '+1555123456',
          from: mockPhoneNumber,
          body: 'Hello, World!',
          statusCallback: `${mockWebhookBaseUrl}/webhooks/sms/status`,
        }),
      );
    });

    it('should return error for invalid phone number format', async () => {
      const result = await service.sendSms('invalid-number', 'Hello');

      expect(result.success).toBe(false);
      expect(result.error).toContain('Invalid phone number format');
    });

    it('should use custom from number when provided', async () => {
      const customFrom = '+1111111111';
      const mockResponse = {
        sid: 'SM123456789',
        to: '+1555123456',
        from: customFrom,
      };

      const twilioClient = (twilio as unknown as jest.Mock)();
      twilioClient.messages.create.mockResolvedValue(mockResponse);

      await service.sendSms('+1555123456', 'Hello', customFrom);

      expect(twilioClient.messages.create).toHaveBeenCalledWith(
        expect.objectContaining({
          from: customFrom,
        }),
      );
    });

    it('should use tenant-specific settings when provided', async () => {
      const tenantSettings = {
        twilioAccountSid: 'ACtenantSid',
        twilioAuthToken: 'tenant-token',
        twilioPhoneNumber: '+1999999999',
      };

      const mockResponse = {
        sid: 'SM123456789',
        to: '+1555123456',
        from: tenantSettings.twilioPhoneNumber,
      };

      const twilioClient = (twilio as unknown as jest.Mock)();
      twilioClient.messages.create.mockResolvedValue(mockResponse);

      const result = await service.sendSms('+1555123456', 'Hello', undefined, tenantSettings);

      expect(result.success).toBe(true);
      // Verify twilio was called with tenant credentials
      expect(twilio).toHaveBeenCalledWith(tenantSettings.twilioAccountSid, tenantSettings.twilioAuthToken);
    });

    it('should throw BadRequestException when Twilio is not configured', async () => {
      const mockConfigServiceNoTwilio = {
        get: jest.fn(() => undefined),
      };

      const module: TestingModule = await Test.createTestingModule({
        providers: [
          TwilioService,
          { provide: ConfigService, useValue: mockConfigServiceNoTwilio },
        ],
      }).compile();

      const unconfiguredService = module.get<TwilioService>(TwilioService);

      await expect(unconfiguredService.sendSms('+1555123456', 'Hello')).rejects.toThrow(
        'Twilio SMS not configured',
      );
    });

    it('should throw BadRequestException when no from number is available', async () => {
      const mockConfigServiceNoFrom = {
        get: jest.fn((key: string) => {
          if (key === 'TWILIO_ACCOUNT_SID') return mockAccountSid;
          if (key === 'TWILIO_AUTH_TOKEN') return mockAuthToken;
          return undefined;
        }),
      };

      const module: TestingModule = await Test.createTestingModule({
        providers: [
          TwilioService,
          { provide: ConfigService, useValue: mockConfigServiceNoFrom },
        ],
      }).compile();

      const serviceNoFrom = module.get<TwilioService>(TwilioService);

      await expect(serviceNoFrom.sendSms('+1555123456', 'Hello')).rejects.toThrow(
        'Twilio SMS phone number not configured',
      );
    });

    it('should handle Twilio API errors', async () => {
      const twilioClient = (twilio as unknown as jest.Mock)();
      twilioClient.messages.create.mockRejectedValue({
        code: 21211,
        message: 'Invalid phone number',
      });

      const result = await service.sendSms('+1555123456', 'Hello');

      expect(result.success).toBe(false);
      expect(result.error).toBe('Invalid phone number');
      expect(result.errorCode).toBe(21211);
    });
  });

  describe('sendBulkSms', () => {
    it('should send bulk SMS successfully', async () => {
      const mockResponse = {
        sid: 'SM123456789',
        to: '+1555123456',
        from: mockPhoneNumber,
      };

      const twilioClient = (twilio as unknown as jest.Mock)();
      twilioClient.messages.create.mockResolvedValue(mockResponse);

      const recipients = ['+1555111111', '+1555222222', '+1555333333'];
      const result = await service.sendBulkSms(recipients, 'Hello everyone!');

      expect(result.totalRequested).toBe(3);
      expect(result.successful).toBe(3);
      expect(result.failed).toBe(0);
      expect(result.results).toHaveLength(3);
    });

    it('should handle partial failures', async () => {
      const twilioClient = (twilio as unknown as jest.Mock)();
      twilioClient.messages.create
        .mockResolvedValueOnce({ sid: 'SM1', to: '+1555111111', from: mockPhoneNumber })
        .mockRejectedValueOnce({ message: 'Failed' })
        .mockResolvedValueOnce({ sid: 'SM3', to: '+1555333333', from: mockPhoneNumber });

      const recipients = ['+1555111111', '+1555222222', '+1555333333'];
      const result = await service.sendBulkSms(recipients, 'Hello');

      expect(result.totalRequested).toBe(3);
      expect(result.successful).toBe(2);
      expect(result.failed).toBe(1);
    });

    it('should process messages in batches', async () => {
      const twilioClient = (twilio as unknown as jest.Mock)();
      twilioClient.messages.create.mockResolvedValue({
        sid: 'SM123',
        to: '+1555123456',
        from: mockPhoneNumber,
      });

      // Create 25 recipients (should be processed in 3 batches of 10, 10, 5)
      const recipients = Array.from({ length: 25 }, (_, i) => `+155512345${i.toString().padStart(2, '0')}`);
      const result = await service.sendBulkSms(recipients, 'Hello');

      expect(result.totalRequested).toBe(25);
      expect(twilioClient.messages.create).toHaveBeenCalledTimes(25);
    });
  });

  describe('sendWhatsApp', () => {
    it('should send WhatsApp message successfully', async () => {
      const mockResponse = {
        sid: 'WA123456789',
        to: 'whatsapp:+1555123456',
        from: `whatsapp:${mockWhatsAppNumber}`,
      };

      const twilioClient = (twilio as unknown as jest.Mock)();
      twilioClient.messages.create.mockResolvedValue(mockResponse);

      const result = await service.sendWhatsApp('+1555123456', 'Hello via WhatsApp!');

      expect(result.success).toBe(true);
      expect(result.messageSid).toBe('WA123456789');
      expect(twilioClient.messages.create).toHaveBeenCalledWith(
        expect.objectContaining({
          to: 'whatsapp:+1555123456',
          from: `whatsapp:${mockWhatsAppNumber}`,
        }),
      );
    });

    it('should include media URL when provided', async () => {
      const mockResponse = {
        sid: 'WA123456789',
        to: 'whatsapp:+1555123456',
        from: `whatsapp:${mockWhatsAppNumber}`,
      };

      const twilioClient = (twilio as unknown as jest.Mock)();
      twilioClient.messages.create.mockResolvedValue(mockResponse);

      await service.sendWhatsApp(
        '+1555123456',
        'Check out this image!',
        undefined,
        undefined,
        'https://example.com/image.jpg',
      );

      expect(twilioClient.messages.create).toHaveBeenCalledWith(
        expect.objectContaining({
          mediaUrl: ['https://example.com/image.jpg'],
        }),
      );
    });

    it('should return error for invalid phone number', async () => {
      const result = await service.sendWhatsApp('invalid', 'Hello');

      expect(result.success).toBe(false);
      expect(result.error).toContain('Invalid phone number format');
    });

    it('should throw BadRequestException when Twilio is not configured', async () => {
      const mockConfigServiceNoTwilio = {
        get: jest.fn(() => undefined),
      };

      const module: TestingModule = await Test.createTestingModule({
        providers: [
          TwilioService,
          { provide: ConfigService, useValue: mockConfigServiceNoTwilio },
        ],
      }).compile();

      const unconfiguredService = module.get<TwilioService>(TwilioService);

      await expect(unconfiguredService.sendWhatsApp('+1555123456', 'Hello')).rejects.toThrow(
        'Twilio WhatsApp not configured',
      );
    });

    it('should handle Twilio API errors', async () => {
      const twilioClient = (twilio as unknown as jest.Mock)();
      twilioClient.messages.create.mockRejectedValue({
        code: 63007,
        message: 'WhatsApp template not approved',
      });

      const result = await service.sendWhatsApp('+1555123456', 'Hello');

      expect(result.success).toBe(false);
      expect(result.errorCode).toBe(63007);
    });
  });

  describe('makeCall', () => {
    it('should make call successfully', async () => {
      const mockResponse = {
        sid: 'CA123456789',
      };

      const twilioClient = (twilio as unknown as jest.Mock)();
      twilioClient.calls.create.mockResolvedValue(mockResponse);

      const result = await service.makeCall(
        '+1555123456',
        'https://example.com/twiml',
      );

      expect(result).toBe('CA123456789');
      expect(twilioClient.calls.create).toHaveBeenCalledWith(
        expect.objectContaining({
          to: '+1555123456',
          url: 'https://example.com/twiml',
        }),
      );
    });

    it('should return null when Twilio is not configured', async () => {
      const mockConfigServiceNoTwilio = {
        get: jest.fn(() => undefined),
      };

      const module: TestingModule = await Test.createTestingModule({
        providers: [
          TwilioService,
          { provide: ConfigService, useValue: mockConfigServiceNoTwilio },
        ],
      }).compile();

      const unconfiguredService = module.get<TwilioService>(TwilioService);
      const result = await unconfiguredService.makeCall('+1555123456', 'https://example.com/twiml');

      expect(result).toBeNull();
    });

    it('should return null when call fails', async () => {
      const twilioClient = (twilio as unknown as jest.Mock)();
      twilioClient.calls.create.mockRejectedValue(new Error('Call failed'));

      const result = await service.makeCall('+1555123456', 'https://example.com/twiml');

      expect(result).toBeNull();
    });
  });

  describe('getRecording', () => {
    it('should get recordings for a call', async () => {
      const mockRecordings = [
        { sid: 'RE123', duration: 60 },
        { sid: 'RE456', duration: 120 },
      ];

      const twilioClient = (twilio as unknown as jest.Mock)();
      twilioClient.recordings.list.mockResolvedValue(mockRecordings);

      const result = await service.getRecording('CA123456789');

      expect(result).toEqual(mockRecordings);
      expect(twilioClient.recordings.list).toHaveBeenCalledWith({ callSid: 'CA123456789' });
    });

    it('should return empty array when Twilio is not configured', async () => {
      const mockConfigServiceNoTwilio = {
        get: jest.fn(() => undefined),
      };

      const module: TestingModule = await Test.createTestingModule({
        providers: [
          TwilioService,
          { provide: ConfigService, useValue: mockConfigServiceNoTwilio },
        ],
      }).compile();

      const unconfiguredService = module.get<TwilioService>(TwilioService);
      const result = await unconfiguredService.getRecording('CA123456789');

      expect(result).toEqual([]);
    });

    it('should return empty array on error', async () => {
      const twilioClient = (twilio as unknown as jest.Mock)();
      twilioClient.recordings.list.mockRejectedValue(new Error('API error'));

      const result = await service.getRecording('CA123456789');

      expect(result).toEqual([]);
    });
  });

  describe('getMessageStatus', () => {
    it('should get message status', async () => {
      const mockMessage = {
        status: 'delivered',
        errorCode: null,
        errorMessage: null,
      };

      const twilioClient = (twilio as unknown as jest.Mock)();
      (twilioClient.messages as jest.Mock).mockReturnValue({
        fetch: jest.fn().mockResolvedValue(mockMessage),
      });

      const result = await service.getMessageStatus('SM123456789');

      expect(result).toEqual({ status: 'delivered' });
    });

    it('should include error details when present', async () => {
      const mockMessage = {
        status: 'failed',
        errorCode: 30001,
        errorMessage: 'Queue overflow',
      };

      const twilioClient = (twilio as unknown as jest.Mock)();
      (twilioClient.messages as jest.Mock).mockReturnValue({
        fetch: jest.fn().mockResolvedValue(mockMessage),
      });

      const result = await service.getMessageStatus('SM123456789');

      expect(result).toEqual({
        status: 'failed',
        errorCode: 30001,
        errorMessage: 'Queue overflow',
      });
    });

    it('should return null when Twilio is not configured', async () => {
      const mockConfigServiceNoTwilio = {
        get: jest.fn(() => undefined),
      };

      const module: TestingModule = await Test.createTestingModule({
        providers: [
          TwilioService,
          { provide: ConfigService, useValue: mockConfigServiceNoTwilio },
        ],
      }).compile();

      const unconfiguredService = module.get<TwilioService>(TwilioService);
      const result = await unconfiguredService.getMessageStatus('SM123456789');

      expect(result).toBeNull();
    });

    it('should return null on error', async () => {
      const twilioClient = (twilio as unknown as jest.Mock)();
      (twilioClient.messages as jest.Mock).mockReturnValue({
        fetch: jest.fn().mockRejectedValue(new Error('API error')),
      });

      const result = await service.getMessageStatus('SM123456789');

      expect(result).toBeNull();
    });
  });

  describe('validateWebhookSignature', () => {
    it('should validate webhook signature', () => {
      (twilio.validateRequest as jest.Mock).mockReturnValue(true);

      const result = service.validateWebhookSignature(
        'valid-signature',
        'https://example.com/webhook',
        { Body: 'Hello', From: '+1234567890' },
      );

      expect(result).toBe(true);
      expect(twilio.validateRequest).toHaveBeenCalledWith(
        mockAuthToken,
        'valid-signature',
        'https://example.com/webhook',
        { Body: 'Hello', From: '+1234567890' },
      );
    });

    it('should return false for invalid signature', () => {
      (twilio.validateRequest as jest.Mock).mockReturnValue(false);

      const result = service.validateWebhookSignature(
        'invalid-signature',
        'https://example.com/webhook',
        {},
      );

      expect(result).toBe(false);
    });

    it('should use tenant auth token when provided', () => {
      const tenantSettings = {
        twilioAuthToken: 'tenant-auth-token',
      };

      (twilio.validateRequest as jest.Mock).mockReturnValue(true);

      service.validateWebhookSignature(
        'signature',
        'https://example.com/webhook',
        {},
        tenantSettings,
      );

      expect(twilio.validateRequest).toHaveBeenCalledWith(
        'tenant-auth-token',
        'signature',
        'https://example.com/webhook',
        {},
      );
    });

    it('should return false when no auth token is available', async () => {
      const mockConfigServiceNoAuth = {
        get: jest.fn(() => undefined),
      };

      const module: TestingModule = await Test.createTestingModule({
        providers: [
          TwilioService,
          { provide: ConfigService, useValue: mockConfigServiceNoAuth },
        ],
      }).compile();

      const serviceNoAuth = module.get<TwilioService>(TwilioService);
      const result = serviceNoAuth.validateWebhookSignature(
        'signature',
        'https://example.com/webhook',
        {},
      );

      expect(result).toBe(false);
    });
  });
});
