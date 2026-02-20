import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { EmailService } from './email.service.js';
import { ResendAdapter } from './adapters/resend.adapter.js';
import { SendGridAdapter } from './adapters/sendgrid.adapter.js';
import { MailgunAdapter } from './adapters/mailgun.adapter.js';
import { SendEmailDto, EmailTemplateType } from './dto/email.dto.js';
import { EmailAdapter, EmailAdapterResponse } from './adapters/email-adapter.interface.js';

// Mock adapters
const createMockAdapter = (
  provider: string,
  configured: boolean = true,
): jest.Mocked<EmailAdapter> => ({
  provider,
  isConfigured: jest.fn().mockReturnValue(configured),
  sendEmail: jest.fn(),
  testConnection: jest.fn(),
});

describe('EmailService', () => {
  let service: EmailService;
  let resendAdapter: jest.Mocked<EmailAdapter>;
  let sendGridAdapter: jest.Mocked<EmailAdapter>;
  let mailgunAdapter: jest.Mocked<EmailAdapter>;

  const mockEmailDto: SendEmailDto = {
    to: ['test@example.com'],
    from: 'sender@example.com',
    subject: 'Test Subject',
    html: '<p>Test HTML content</p>',
    text: 'Test text content',
  };

  const mockSuccessResponse: EmailAdapterResponse = {
    success: true,
    messageId: 'msg-123',
  };

  const mockFailureResponse: EmailAdapterResponse = {
    success: false,
    error: 'Provider temporarily unavailable',
  };

  beforeEach(async () => {
    // Create fresh mock adapters for each test
    resendAdapter = createMockAdapter('resend', true);
    sendGridAdapter = createMockAdapter('sendgrid', true);
    mailgunAdapter = createMockAdapter('mailgun', true);

    const mockConfigService = {
      get: jest.fn((key: string) => {
        const config: Record<string, string> = {
          EMAIL_DEFAULT_FROM: 'default@example.com',
          EMAIL_MAX_RETRIES: '3',
          EMAIL_RETRY_DELAY_MS: '100', // Shortened for testing
          EMAIL_BACKOFF_MULTIPLIER: '2',
          EMAIL_MAX_DELAY_MS: '1000',
        };
        return config[key];
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EmailService,
        {
          provide: ConfigService,
          useValue: mockConfigService,
        },
        {
          provide: ResendAdapter,
          useValue: resendAdapter,
        },
        {
          provide: SendGridAdapter,
          useValue: sendGridAdapter,
        },
        {
          provide: MailgunAdapter,
          useValue: mailgunAdapter,
        },
      ],
    }).compile();

    service = module.get<EmailService>(EmailService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('initialization', () => {
    it('should initialize with all configured adapters', () => {
      expect(service.isConfigured()).toBe(true);
      expect(service.getAvailableProviders()).toEqual(['resend', 'sendgrid', 'mailgun']);
    });

    it('should initialize without unconfigured adapters', async () => {
      // Create adapters where only resend is configured
      const resendOnly = createMockAdapter('resend', true);
      const sendGridUnconfigured = createMockAdapter('sendgrid', false);
      const mailgunUnconfigured = createMockAdapter('mailgun', false);

      const module: TestingModule = await Test.createTestingModule({
        providers: [
          EmailService,
          {
            provide: ConfigService,
            useValue: {
              get: jest.fn((key: string) => {
                if (key === 'EMAIL_DEFAULT_FROM') return 'default@example.com';
                if (key === 'EMAIL_MAX_RETRIES') return '3';
                if (key === 'EMAIL_RETRY_DELAY_MS') return '100';
                if (key === 'EMAIL_BACKOFF_MULTIPLIER') return '2';
                if (key === 'EMAIL_MAX_DELAY_MS') return '1000';
                return undefined;
              }),
            },
          },
          { provide: ResendAdapter, useValue: resendOnly },
          { provide: SendGridAdapter, useValue: sendGridUnconfigured },
          { provide: MailgunAdapter, useValue: mailgunUnconfigured },
        ],
      }).compile();

      const serviceWithLimitedAdapters = module.get<EmailService>(EmailService);

      expect(serviceWithLimitedAdapters.isConfigured()).toBe(true);
      expect(serviceWithLimitedAdapters.getAvailableProviders()).toEqual(['resend']);
    });

    it('should report not configured when no adapters available', async () => {
      const resendUnconfigured = createMockAdapter('resend', false);
      const sendGridUnconfigured = createMockAdapter('sendgrid', false);
      const mailgunUnconfigured = createMockAdapter('mailgun', false);

      const module: TestingModule = await Test.createTestingModule({
        providers: [
          EmailService,
          {
            provide: ConfigService,
            useValue: {
              get: jest.fn(() => undefined),
            },
          },
          { provide: ResendAdapter, useValue: resendUnconfigured },
          { provide: SendGridAdapter, useValue: sendGridUnconfigured },
          { provide: MailgunAdapter, useValue: mailgunUnconfigured },
        ],
      }).compile();

      const unconfiguredService = module.get<EmailService>(EmailService);

      expect(unconfiguredService.isConfigured()).toBe(false);
      expect(unconfiguredService.getAvailableProviders()).toEqual([]);
    });
  });

  describe('sendEmail', () => {
    it('should send email successfully via primary provider', async () => {
      resendAdapter.sendEmail.mockResolvedValue(mockSuccessResponse);

      const result = await service.sendEmail(mockEmailDto);

      expect(result.success).toBe(true);
      expect(result.provider).toBe('resend');
      expect(result.messageId).toBe('msg-123');
      expect(result.retryCount).toBe(0);
      expect(resendAdapter.sendEmail).toHaveBeenCalledTimes(1);
      expect(sendGridAdapter.sendEmail).not.toHaveBeenCalled();
    });

    it('should use default from address when not provided', async () => {
      resendAdapter.sendEmail.mockResolvedValue(mockSuccessResponse);

      const dtoWithoutFrom: SendEmailDto = {
        to: ['test@example.com'],
        from: '', // Empty from, should use default
        subject: 'Test Subject',
        html: '<p>Test</p>',
      };

      await service.sendEmail(dtoWithoutFrom);

      expect(resendAdapter.sendEmail).toHaveBeenCalledWith(
        expect.objectContaining({
          from: 'default@example.com',
        }),
      );
    });

    it('should include optional fields in email payload', async () => {
      resendAdapter.sendEmail.mockResolvedValue(mockSuccessResponse);

      const fullDto: SendEmailDto = {
        to: ['primary@example.com'],
        from: 'sender@example.com',
        subject: 'Full Test',
        html: '<p>Test</p>',
        text: 'Test',
        replyTo: 'reply@example.com',
        cc: ['cc1@example.com', 'cc2@example.com'],
        bcc: ['bcc@example.com'],
        attachments: [
          {
            filename: 'test.pdf',
            content: 'base64content',
            contentType: 'application/pdf',
          },
        ],
        headers: { 'X-Custom-Header': 'value' },
        metadata: { trackingId: '12345' },
      };

      await service.sendEmail(fullDto);

      expect(resendAdapter.sendEmail).toHaveBeenCalledWith(
        expect.objectContaining({
          to: ['primary@example.com'],
          from: 'sender@example.com',
          subject: 'Full Test',
          html: '<p>Test</p>',
          text: 'Test',
          replyTo: 'reply@example.com',
          cc: ['cc1@example.com', 'cc2@example.com'],
          bcc: ['bcc@example.com'],
          attachments: [
            {
              filename: 'test.pdf',
              content: 'base64content',
              contentType: 'application/pdf',
            },
          ],
          headers: { 'X-Custom-Header': 'value' },
          metadata: { trackingId: '12345' },
        }),
      );
    });

    it('should return failure when no adapters configured', async () => {
      // Create service with no configured adapters
      const resendUnconfigured = createMockAdapter('resend', false);
      const sendGridUnconfigured = createMockAdapter('sendgrid', false);
      const mailgunUnconfigured = createMockAdapter('mailgun', false);

      const module: TestingModule = await Test.createTestingModule({
        providers: [
          EmailService,
          {
            provide: ConfigService,
            useValue: {
              get: jest.fn(() => undefined),
            },
          },
          { provide: ResendAdapter, useValue: resendUnconfigured },
          { provide: SendGridAdapter, useValue: sendGridUnconfigured },
          { provide: MailgunAdapter, useValue: mailgunUnconfigured },
        ],
      }).compile();

      const unconfiguredService = module.get<EmailService>(EmailService);

      const result = await unconfiguredService.sendEmail(mockEmailDto);

      expect(result.success).toBe(false);
      expect(result.provider).toBe('none');
      expect(result.error).toBe('No email providers configured');
    });
  });

  describe('provider failover', () => {
    it('should failover to secondary provider when primary fails', async () => {
      // Primary fails, secondary succeeds
      resendAdapter.sendEmail.mockResolvedValue(mockFailureResponse);
      sendGridAdapter.sendEmail.mockResolvedValue(mockSuccessResponse);

      const result = await service.sendEmail(mockEmailDto);

      expect(result.success).toBe(true);
      expect(result.provider).toBe('sendgrid');
      expect(resendAdapter.sendEmail).toHaveBeenCalled();
      expect(sendGridAdapter.sendEmail).toHaveBeenCalled();
    }, 15000);

    it('should failover to tertiary provider when primary and secondary fail', async () => {
      // Primary and secondary fail, tertiary succeeds
      resendAdapter.sendEmail.mockResolvedValue(mockFailureResponse);
      sendGridAdapter.sendEmail.mockResolvedValue(mockFailureResponse);
      mailgunAdapter.sendEmail.mockResolvedValue(mockSuccessResponse);

      const result = await service.sendEmail(mockEmailDto);

      expect(result.success).toBe(true);
      expect(result.provider).toBe('mailgun');
      expect(resendAdapter.sendEmail).toHaveBeenCalled();
      expect(sendGridAdapter.sendEmail).toHaveBeenCalled();
      expect(mailgunAdapter.sendEmail).toHaveBeenCalled();
    }, 30000);

    it('should return failure when all providers fail', async () => {
      resendAdapter.sendEmail.mockResolvedValue(mockFailureResponse);
      sendGridAdapter.sendEmail.mockResolvedValue(mockFailureResponse);
      mailgunAdapter.sendEmail.mockResolvedValue(mockFailureResponse);

      const result = await service.sendEmail(mockEmailDto);

      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
    }, 30000);

    it('should handle exception thrown by adapter', async () => {
      resendAdapter.sendEmail.mockRejectedValue(new Error('Network timeout'));
      sendGridAdapter.sendEmail.mockResolvedValue(mockSuccessResponse);

      const result = await service.sendEmail(mockEmailDto);

      expect(result.success).toBe(true);
      expect(result.provider).toBe('sendgrid');
    }, 15000);
  });

  describe('retry logic', () => {
    it('should retry on failure before moving to next provider', async () => {
      // First 4 calls fail (initial + 3 retries), then next provider succeeds
      resendAdapter.sendEmail.mockResolvedValue(mockFailureResponse);
      sendGridAdapter.sendEmail.mockResolvedValue(mockSuccessResponse);

      const result = await service.sendEmail(mockEmailDto);

      // Should have retried 4 times with resend (1 initial + 3 retries)
      expect(resendAdapter.sendEmail).toHaveBeenCalledTimes(4);
      expect(result.success).toBe(true);
      expect(result.provider).toBe('sendgrid');
    }, 15000);

    it('should succeed on retry without failing over', async () => {
      // Fail twice then succeed
      resendAdapter.sendEmail
        .mockResolvedValueOnce(mockFailureResponse)
        .mockResolvedValueOnce(mockFailureResponse)
        .mockResolvedValueOnce(mockSuccessResponse);

      const result = await service.sendEmail(mockEmailDto);

      expect(result.success).toBe(true);
      expect(result.provider).toBe('resend');
      expect(resendAdapter.sendEmail).toHaveBeenCalledTimes(3);
      expect(sendGridAdapter.sendEmail).not.toHaveBeenCalled();
    }, 10000);

    it('should track total retry count across all providers', async () => {
      // All providers fail
      resendAdapter.sendEmail.mockResolvedValue(mockFailureResponse);
      sendGridAdapter.sendEmail.mockResolvedValue(mockFailureResponse);
      mailgunAdapter.sendEmail.mockResolvedValue(mockFailureResponse);

      const result = await service.sendEmail(mockEmailDto);

      // Each provider retries maxRetries (3) + 1 initial attempt = 4 calls each
      // 3 providers * 4 attempts = 12 total attempts
      expect(result.retryCount).toBe(12);
      expect(result.success).toBe(false);
    }, 60000);

    it('should implement exponential backoff between retries', async () => {
      // Fail all calls to measure timing
      resendAdapter.sendEmail.mockResolvedValue(mockFailureResponse);
      sendGridAdapter.sendEmail.mockResolvedValue(mockFailureResponse);
      mailgunAdapter.sendEmail.mockResolvedValue(mockFailureResponse);

      const startTime = Date.now();
      await service.sendEmail(mockEmailDto);
      const duration = Date.now() - startTime;

      // With initialDelayMs=100 and backoffMultiplier=2, delays should be:
      // First provider: 100ms, 200ms, 400ms (after 3 retries)
      // This is a rough check - just ensure delays occurred
      expect(duration).toBeGreaterThan(600); // At least some delay occurred
    }, 60000);
  });

  describe('template-based emails', () => {
    beforeEach(() => {
      resendAdapter.sendEmail.mockResolvedValue(mockSuccessResponse);
    });

    it('should send appointment confirmation email', async () => {
      const result = await service.sendAppointmentConfirmation('customer@example.com', {
        customerName: 'John Doe',
        serviceName: 'Haircut',
        appointmentDate: '2025-01-20',
        appointmentTime: '10:00 AM',
        duration: '60 minutes',
        locationName: 'Main Salon',
        locationAddress: '123 Main St',
        staffName: 'Jane Smith',
        confirmationLink: 'https://example.com/confirm/123',
        companyName: 'Test Salon',
      });

      expect(result.success).toBe(true);
      expect(resendAdapter.sendEmail).toHaveBeenCalledWith(
        expect.objectContaining({
          to: ['customer@example.com'],
          subject: expect.stringContaining('Confirmed'),
          html: expect.stringContaining('John Doe'),
        }),
      );
    });

    it('should send appointment reminder email', async () => {
      const result = await service.sendAppointmentReminder('customer@example.com', {
        customerName: 'John Doe',
        serviceName: 'Haircut',
        appointmentDate: '2025-01-20',
        appointmentTime: '10:00 AM',
        locationName: 'Main Salon',
        locationAddress: '123 Main St',
        reminderTimeframe: 'tomorrow',
        specialInstructions: 'Please arrive 10 minutes early',
        companyName: 'Test Salon',
      });

      expect(result.success).toBe(true);
      expect(resendAdapter.sendEmail).toHaveBeenCalledWith(
        expect.objectContaining({
          to: ['customer@example.com'],
          subject: expect.stringContaining('Reminder'),
          html: expect.stringContaining('John Doe'),
        }),
      );
    });

    it('should send password reset email', async () => {
      const result = await service.sendPasswordReset('user@example.com', {
        userName: 'John Doe',
        resetLink: 'https://example.com/reset/abc123',
        expirationTime: '2 hours',
        companyName: 'Test Company',
      });

      expect(result.success).toBe(true);
      expect(resendAdapter.sendEmail).toHaveBeenCalledWith(
        expect.objectContaining({
          to: ['user@example.com'],
          subject: expect.stringContaining('Password'),
          html: expect.stringContaining('abc123'),
        }),
      );
    });

    it('should send welcome email', async () => {
      const result = await service.sendWelcomeEmail('newuser@example.com', {
        userName: 'John Doe',
        dashboardLink: 'https://example.com/dashboard',
        supportEmail: 'support@example.com',
        companyName: 'Test Company',
      });

      expect(result.success).toBe(true);
      expect(resendAdapter.sendEmail).toHaveBeenCalledWith(
        expect.objectContaining({
          to: ['newuser@example.com'],
          subject: expect.stringContaining('Welcome'),
          html: expect.stringContaining('John Doe'),
        }),
      );
    });

    it('should send template email with custom subject', async () => {
      const result = await service.sendTemplateEmail(
        EmailTemplateType.WELCOME,
        'user@example.com',
        { userName: 'Test User' },
        { subject: 'Custom Welcome Subject' },
      );

      expect(result.success).toBe(true);
      expect(resendAdapter.sendEmail).toHaveBeenCalledWith(
        expect.objectContaining({
          subject: 'Custom Welcome Subject',
        }),
      );
    });

    it('should send template email with cc and bcc', async () => {
      const result = await service.sendTemplateEmail(
        EmailTemplateType.WELCOME,
        'user@example.com',
        { userName: 'Test User' },
        {
          cc: ['cc@example.com'],
          bcc: ['bcc@example.com'],
        },
      );

      expect(result.success).toBe(true);
      expect(resendAdapter.sendEmail).toHaveBeenCalledWith(
        expect.objectContaining({
          cc: ['cc@example.com'],
          bcc: ['bcc@example.com'],
        }),
      );
    });

    it('should handle array of recipients in sendTemplateEmail', async () => {
      const result = await service.sendTemplateEmail(
        EmailTemplateType.WELCOME,
        ['user1@example.com', 'user2@example.com'],
        { userName: 'Test User' },
      );

      expect(result.success).toBe(true);
      expect(resendAdapter.sendEmail).toHaveBeenCalledWith(
        expect.objectContaining({
          to: ['user1@example.com', 'user2@example.com'],
        }),
      );
    });

    it('should process template with provided data in sendEmail', async () => {
      const dto: SendEmailDto = {
        to: ['user@example.com'],
        from: 'sender@example.com',
        subject: 'Template Test',
        html: '',
        templateId: EmailTemplateType.WELCOME,
        templateData: {
          userName: 'Template Test User',
          companyName: 'My Company',
        },
      };

      await service.sendEmail(dto);

      expect(resendAdapter.sendEmail).toHaveBeenCalledWith(
        expect.objectContaining({
          html: expect.stringContaining('Template Test User'),
        }),
      );
    });

    it('should skip template processing for CUSTOM template type', async () => {
      const dto: SendEmailDto = {
        to: ['user@example.com'],
        from: 'sender@example.com',
        subject: 'Custom Email',
        html: '<p>Custom HTML</p>',
        templateId: EmailTemplateType.CUSTOM,
      };

      await service.sendEmail(dto);

      expect(resendAdapter.sendEmail).toHaveBeenCalledWith(
        expect.objectContaining({
          html: '<p>Custom HTML</p>',
        }),
      );
    });
  });

  describe('error handling', () => {
    it('should handle adapter throwing exception', async () => {
      resendAdapter.sendEmail.mockRejectedValue(new Error('Connection refused'));
      sendGridAdapter.sendEmail.mockResolvedValue(mockSuccessResponse);

      const result = await service.sendEmail(mockEmailDto);

      expect(result.success).toBe(true);
      expect(result.provider).toBe('sendgrid');
    }, 15000);

    it('should handle unknown error type', async () => {
      resendAdapter.sendEmail.mockRejectedValue('string error');
      sendGridAdapter.sendEmail.mockResolvedValue(mockSuccessResponse);

      const result = await service.sendEmail(mockEmailDto);

      expect(result.success).toBe(true);
      expect(result.provider).toBe('sendgrid');
    }, 15000);

    it('should throw error for unknown template type', async () => {
      const dto: SendEmailDto = {
        to: ['user@example.com'],
        from: 'sender@example.com',
        subject: 'Test',
        html: '',
        templateId: 'unknown_template' as EmailTemplateType,
        templateData: {},
      };

      await expect(service.sendEmail(dto)).rejects.toThrow('Unknown email template type');
    });

    it('should capture error message in result when all providers fail', async () => {
      const errorResponse: EmailAdapterResponse = {
        success: false,
        error: 'Specific error message',
      };
      resendAdapter.sendEmail.mockResolvedValue(errorResponse);
      sendGridAdapter.sendEmail.mockResolvedValue(errorResponse);
      mailgunAdapter.sendEmail.mockResolvedValue(errorResponse);

      const result = await service.sendEmail(mockEmailDto);

      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
    }, 30000);
  });

  describe('email logs', () => {
    beforeEach(() => {
      resendAdapter.sendEmail.mockResolvedValue(mockSuccessResponse);
    });

    it('should store log entry after sending email', async () => {
      await service.sendEmail(mockEmailDto);

      const logs = service.getRecentLogs(10);

      expect(logs.length).toBe(1);
      expect(logs[0].to).toEqual(['test@example.com']);
      expect(logs[0].status).toBe('sent');
      expect(logs[0].provider).toBe('resend');
      expect(logs[0].messageId).toBe('msg-123');
    });

    it('should store failed email in logs', async () => {
      resendAdapter.sendEmail.mockResolvedValue(mockFailureResponse);
      sendGridAdapter.sendEmail.mockResolvedValue(mockFailureResponse);
      mailgunAdapter.sendEmail.mockResolvedValue(mockFailureResponse);

      await service.sendEmail(mockEmailDto);

      const logs = service.getRecentLogs(10);

      expect(logs[0].status).toBe('failed');
      expect(logs[0].error).toBeDefined();
    }, 30000);

    it('should return logs in reverse chronological order', async () => {
      await service.sendEmail({ ...mockEmailDto, subject: 'Email 1' });
      await service.sendEmail({ ...mockEmailDto, subject: 'Email 2' });
      await service.sendEmail({ ...mockEmailDto, subject: 'Email 3' });

      const logs = service.getRecentLogs(10);

      expect(logs[0].subject).toBe('Email 3');
      expect(logs[1].subject).toBe('Email 2');
      expect(logs[2].subject).toBe('Email 1');
    });

    it('should limit number of returned logs', async () => {
      // Send 5 emails
      for (let i = 0; i < 5; i++) {
        await service.sendEmail({ ...mockEmailDto, subject: `Email ${i}` });
      }

      const logs = service.getRecentLogs(3);

      expect(logs.length).toBe(3);
    });

    it('should get log by ID', async () => {
      await service.sendEmail(mockEmailDto);

      const logs = service.getRecentLogs(1);
      const logId = logs[0].id;

      const foundLog = service.getLogById(logId);

      expect(foundLog).toBeDefined();
      expect(foundLog?.id).toBe(logId);
    });

    it('should return undefined for non-existent log ID', () => {
      const foundLog = service.getLogById('non-existent-id');

      expect(foundLog).toBeUndefined();
    });

    it('should include template info in log entry', async () => {
      await service.sendTemplateEmail(EmailTemplateType.WELCOME, 'user@example.com', {
        userName: 'Test User',
      });

      const logs = service.getRecentLogs(1);

      expect(logs[0].templateId).toBe(EmailTemplateType.WELCOME);
    });

    it('should include metadata in log entry', async () => {
      await service.sendEmail({
        ...mockEmailDto,
        metadata: { campaignId: 'campaign-123' },
      });

      const logs = service.getRecentLogs(1);

      expect(logs[0].metadata).toEqual({ campaignId: 'campaign-123' });
    });
  });

  describe('testProviders', () => {
    it('should test all configured providers', async () => {
      resendAdapter.testConnection.mockResolvedValue({
        success: true,
        message: 'Connected to Resend',
      });
      sendGridAdapter.testConnection.mockResolvedValue({
        success: true,
        message: 'Connected to SendGrid',
      });
      mailgunAdapter.testConnection.mockResolvedValue({
        success: false,
        message: 'Mailgun API key invalid',
      });

      const results = await service.testProviders();

      expect(results).toHaveLength(3);
      expect(results[0]).toEqual({
        provider: 'resend',
        success: true,
        message: 'Connected to Resend',
      });
      expect(results[1]).toEqual({
        provider: 'sendgrid',
        success: true,
        message: 'Connected to SendGrid',
      });
      expect(results[2]).toEqual({
        provider: 'mailgun',
        success: false,
        message: 'Mailgun API key invalid',
      });
    });

    it('should return empty array when no providers configured', async () => {
      const resendUnconfigured = createMockAdapter('resend', false);
      const sendGridUnconfigured = createMockAdapter('sendgrid', false);
      const mailgunUnconfigured = createMockAdapter('mailgun', false);

      const module: TestingModule = await Test.createTestingModule({
        providers: [
          EmailService,
          {
            provide: ConfigService,
            useValue: {
              get: jest.fn(() => undefined),
            },
          },
          { provide: ResendAdapter, useValue: resendUnconfigured },
          { provide: SendGridAdapter, useValue: sendGridUnconfigured },
          { provide: MailgunAdapter, useValue: mailgunUnconfigured },
        ],
      }).compile();

      const unconfiguredService = module.get<EmailService>(EmailService);

      const results = await unconfiguredService.testProviders();

      expect(results).toHaveLength(0);
    });
  });

  describe('edge cases', () => {
    it('should handle empty recipient list gracefully', async () => {
      resendAdapter.sendEmail.mockResolvedValue(mockSuccessResponse);

      const dto: SendEmailDto = {
        to: [],
        from: 'sender@example.com',
        subject: 'Test',
        html: '<p>Test</p>',
      };

      // The service should still attempt to send
      await service.sendEmail(dto);

      expect(resendAdapter.sendEmail).toHaveBeenCalledWith(
        expect.objectContaining({
          to: [],
        }),
      );
    });

    it('should handle very long subject lines', async () => {
      resendAdapter.sendEmail.mockResolvedValue(mockSuccessResponse);

      const longSubject = 'A'.repeat(500);
      const dto: SendEmailDto = {
        ...mockEmailDto,
        subject: longSubject,
      };

      const result = await service.sendEmail(dto);

      expect(result.success).toBe(true);
      expect(resendAdapter.sendEmail).toHaveBeenCalledWith(
        expect.objectContaining({
          subject: longSubject,
        }),
      );
    });

    it('should handle special characters in email content', async () => {
      resendAdapter.sendEmail.mockResolvedValue(mockSuccessResponse);

      const dto: SendEmailDto = {
        ...mockEmailDto,
        subject: 'Test with special chars: <>&"\'',
        html: '<p>Content with emoji: 🎉 and unicode: 中文</p>',
      };

      const result = await service.sendEmail(dto);

      expect(result.success).toBe(true);
    });

    it('should handle concurrent email sending', async () => {
      resendAdapter.sendEmail.mockResolvedValue(mockSuccessResponse);

      const promises = Array(10)
        .fill(null)
        .map((_, i) =>
          service.sendEmail({
            ...mockEmailDto,
            subject: `Concurrent email ${i}`,
          }),
        );

      const results = await Promise.all(promises);

      expect(results.every((r) => r.success)).toBe(true);
      expect(resendAdapter.sendEmail).toHaveBeenCalledTimes(10);
    });

    it('should maintain log limit of 1000 entries', async () => {
      resendAdapter.sendEmail.mockResolvedValue(mockSuccessResponse);

      // Send more than 1000 emails
      for (let i = 0; i < 1005; i++) {
        await service.sendEmail({
          ...mockEmailDto,
          subject: `Email ${i}`,
        });
      }

      // Access internal logs via getRecentLogs with high limit
      const logs = service.getRecentLogs(2000);

      // Should be capped at 1000
      expect(logs.length).toBeLessThanOrEqual(1000);
    });
  });
});
