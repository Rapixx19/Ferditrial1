import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { WebhooksService } from './webhooks.service.js';
import { PrismaService } from '../database/prisma.service.js';
import { CustomersService } from '../customers/customers.service.js';
import { AiClientService } from '../ai-client/ai-client.service.js';
import { TwilioService } from '../integrations/twilio.service.js';
import { LanguageService } from '../common/language/language.service.js';
import { IndustryBrainService } from '../industry-brain/industry-brain.service.js';
import { ElevenLabsService } from '../integrations/elevenlabs.service.js';
import {
  MockedPrismaService,
  createMockPrismaService,
} from '../common/testing/mock-prisma.types.js';
import {
  TwilioVoiceWebhookDto,
  TwilioSmsWebhookDto,
  TwilioCallStatusDto,
  TwilioMessageStatusDto,
} from './dto/twilio.dto.js';

// ============================================================================
// Shared test fixtures
// ============================================================================

const mockTenant = {
  id: 'tenant-123',
  name: 'Test Dental Clinic',
  phoneNumber: '+15551234567',
  whatsappNumber: '+15551234567',
  active: true,
  settings: {
    voiceSettings: { greeting: 'Welcome to {business_name}!' },
    transferNumber: '+15559999999',
  },
  industry: {
    id: 'industry-1',
    name: 'dental',
    callFlowConfig: {},
  },
  industryId: 'industry-1',
};

const mockCustomer = {
  id: 'customer-456',
  tenantId: 'tenant-123',
  name: 'Jane Doe',
  phone: '+15559876543',
  languagePreference: 'en',
  context: {
    totalCalls: 3,
    totalMessages: 5,
    lastContactAt: new Date(),
  },
};

const mockCall = {
  id: 'call-789',
  tenantId: 'tenant-123',
  customerId: 'customer-456',
  twilioCallSid: 'CA-test-sid-123',
  phoneNumber: '+15559876543',
  direction: 'inbound',
  tenant: mockTenant,
  customer: mockCustomer,
};

const mockFullAnalysis = {
  intent: {
    intent: 'booking.new',
    category: 'booking',
    confidence: 0.92,
    requiresHuman: false,
  },
  sentiment: {
    sentiment: 'positive',
    confidence: 0.85,
    escalationRisk: false,
  },
  entities: {
    entities: [],
    rawEntities: {},
  },
  suggestedResponse: {
    response: 'I can help you book an appointment.',
    requiresConfirmation: false,
  },
};

const mockMessage = {
  id: 'msg-001',
  tenantId: 'tenant-123',
  customerId: 'customer-456',
  channel: 'sms',
  direction: 'outbound',
  content: 'Your appointment is confirmed.',
  status: 'sent',
  externalMessageId: 'SM-test-sid',
  interactionId: 'interaction-001',
  metadata: {},
  customer: mockCustomer,
};

describe('WebhooksService', () => {
  let service: WebhooksService;
  let prisma: MockedPrismaService;
  let mockCustomersService: Record<string, jest.Mock>;
  let mockAiClientService: Record<string, jest.Mock>;
  let mockTwilioService: Record<string, jest.Mock>;
  let mockLanguageService: Record<string, jest.Mock>;
  let mockElevenLabsService: Record<string, jest.Mock>;
  let mockIndustryBrainService: Record<string, jest.Mock>;

  beforeEach(async () => {
    prisma = createMockPrismaService();

    mockCustomersService = {
      findOrCreateByPhone: jest.fn().mockResolvedValue(mockCustomer),
    };

    mockAiClientService = {
      fullAnalysis: jest.fn().mockResolvedValue(mockFullAnalysis),
      classifyIntent: jest.fn().mockResolvedValue(mockFullAnalysis.intent),
    };

    mockTwilioService = {
      sendSms: jest.fn().mockResolvedValue('SM-sent-sid'),
    };

    mockLanguageService = {
      getVoicePrompt: jest.fn().mockReturnValue('Test voice prompt'),
      getVoiceConfig: jest.fn().mockReturnValue({
        twilio: { voice: 'Polly.Joanna-Neural' },
      }),
      getConfig: jest.fn().mockReturnValue({ twilio: 'en-US', locale: 'en-US' }),
      getTranslations: jest.fn().mockReturnValue({
        voice: {
          speechHints: 'book, cancel, reschedule',
          bookingHints: 'tomorrow, monday, 2pm',
        },
      }),
      getCurrentTimeOfDay: jest.fn().mockReturnValue('Good morning'),
      matchesCommand: jest.fn().mockReturnValue(false),
    };

    mockElevenLabsService = {
      isConfigured: jest.fn().mockReturnValue(false),
    };

    mockIndustryBrainService = {
      getIndustryBrainForTenant: jest.fn().mockResolvedValue(null),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        WebhooksService,
        { provide: PrismaService, useValue: prisma },
        { provide: CustomersService, useValue: mockCustomersService },
        { provide: AiClientService, useValue: mockAiClientService },
        { provide: TwilioService, useValue: mockTwilioService },
        { provide: LanguageService, useValue: mockLanguageService },
        { provide: ElevenLabsService, useValue: mockElevenLabsService },
        { provide: IndustryBrainService, useValue: mockIndustryBrainService },
      ],
    }).compile();

    service = module.get<WebhooksService>(WebhooksService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // ===========================================================================
  // handleInboundCall
  // ===========================================================================

  describe('handleInboundCall', () => {
    const voiceDto: TwilioVoiceWebhookDto = {
      CallSid: 'CA-inbound-001',
      AccountSid: 'AC-test',
      From: '+15559876543',
      To: '+15551234567',
      CallerName: 'Jane Doe',
      FromCity: 'New York',
      FromState: 'NY',
      FromCountry: 'US',
    };

    it('should handle an inbound call and return TwiML', async () => {
      prisma.tenant.findFirst.mockResolvedValue(mockTenant);
      prisma.call.findFirst.mockResolvedValue(null);
      prisma.call.create.mockResolvedValue({
        ...mockCall,
        twilioCallSid: voiceDto.CallSid,
      });
      prisma.interaction.create.mockResolvedValue({ id: 'interaction-new' });

      const result = await service.handleInboundCall(voiceDto);

      expect(result).toContain('<?xml');
      expect(result).toContain('<Response>');
      expect(result).toContain('<Gather');
      expect(prisma.call.create).toHaveBeenCalled();
      expect(prisma.interaction.create).toHaveBeenCalled();
    });

    it('should find or create customer by phone', async () => {
      prisma.tenant.findFirst.mockResolvedValue(mockTenant);
      prisma.call.findFirst.mockResolvedValue(null);
      prisma.call.create.mockResolvedValue(mockCall);
      prisma.interaction.create.mockResolvedValue({ id: 'int-1' });

      await service.handleInboundCall(voiceDto);

      expect(mockCustomersService.findOrCreateByPhone).toHaveBeenCalledWith(
        'tenant-123',
        '+15559876543',
        'Jane Doe',
      );
    });

    it('should return error TwiML when no tenant is found', async () => {
      prisma.tenant.findFirst.mockResolvedValue(null);

      const result = await service.handleInboundCall(voiceDto);

      expect(result).toContain('<Hangup/>');
      expect(prisma.call.create).not.toHaveBeenCalled();
    });

    it('should not create duplicate call records for Twilio retries', async () => {
      prisma.tenant.findFirst.mockResolvedValue(mockTenant);
      prisma.call.findFirst.mockResolvedValue(mockCall); // Existing call found
      prisma.interaction.create.mockResolvedValue({ id: 'int-1' });

      await service.handleInboundCall(voiceDto);

      expect(prisma.call.create).not.toHaveBeenCalled();
    });
  });

  // ===========================================================================
  // handleCallStatus
  // ===========================================================================

  describe('handleCallStatus', () => {
    const statusDto: TwilioCallStatusDto = {
      CallSid: 'CA-test-sid-123',
      CallStatus: 'completed',
      CallDuration: '120',
      RecordingUrl: 'https://api.twilio.com/recordings/RE123',
    };

    it('should update call record with status and duration', async () => {
      prisma.call.findUnique.mockResolvedValue(mockCall);
      prisma.call.update.mockResolvedValue({
        ...mockCall,
        durationSeconds: 120,
        outcome: 'completed',
      });
      prisma.interaction.findFirst.mockResolvedValue({
        id: 'interaction-001',
        tenantId: 'tenant-123',
        metadata: {},
      });
      prisma.interaction.update.mockResolvedValue({ id: 'interaction-001' });
      prisma.customerContext.upsert.mockResolvedValue({});

      await service.handleCallStatus(statusDto);

      expect(prisma.call.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'call-789' },
          data: expect.objectContaining({
            durationSeconds: 120,
            recordingUrl: 'https://api.twilio.com/recordings/RE123',
            outcome: 'completed',
          }),
        }),
      );
    });

    it('should update interaction status to completed', async () => {
      prisma.call.findUnique.mockResolvedValue(mockCall);
      prisma.call.update.mockResolvedValue(mockCall);
      prisma.interaction.findFirst.mockResolvedValue({
        id: 'interaction-001',
        tenantId: 'tenant-123',
        metadata: {},
      });
      prisma.interaction.update.mockResolvedValue({ id: 'interaction-001' });
      prisma.customerContext.upsert.mockResolvedValue({});

      await service.handleCallStatus(statusDto);

      expect(prisma.interaction.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'interaction-001' },
          data: expect.objectContaining({
            status: 'completed',
            completedAt: expect.any(Date),
          }),
        }),
      );
    });

    it('should update customer context with call count', async () => {
      prisma.call.findUnique.mockResolvedValue(mockCall);
      prisma.call.update.mockResolvedValue(mockCall);
      prisma.interaction.findFirst.mockResolvedValue(null);
      prisma.customerContext.upsert.mockResolvedValue({});

      await service.handleCallStatus(statusDto);

      expect(prisma.customerContext.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { customerId: 'customer-456' },
          update: expect.objectContaining({
            totalCalls: { increment: 1 },
            activeConversation: false,
          }),
          create: expect.objectContaining({
            tenantId: 'tenant-123',
            customerId: 'customer-456',
            totalCalls: 1,
          }),
        }),
      );
    });

    it('should handle missing call record gracefully', async () => {
      prisma.call.findUnique.mockResolvedValue(null);

      await service.handleCallStatus(statusDto);

      expect(prisma.call.update).not.toHaveBeenCalled();
    });

    it('should map different call statuses to correct outcomes', async () => {
      const statuses = [
        { callStatus: 'completed', expected: 'completed' },
        { callStatus: 'busy', expected: 'busy' },
        { callStatus: 'no-answer', expected: 'no_answer' },
        { callStatus: 'canceled', expected: 'canceled' },
        { callStatus: 'failed', expected: 'failed' },
        { callStatus: 'unknown-status', expected: 'unknown' },
      ];

      for (const { callStatus, expected } of statuses) {
        prisma.call.findUnique.mockResolvedValue(mockCall);
        prisma.call.update.mockResolvedValue(mockCall);
        prisma.interaction.findFirst.mockResolvedValue(null);
        prisma.customerContext.upsert.mockResolvedValue({});

        await service.handleCallStatus({
          CallSid: 'CA-test-sid-123',
          CallStatus: callStatus,
        });

        expect(prisma.call.update).toHaveBeenCalledWith(
          expect.objectContaining({
            data: expect.objectContaining({
              outcome: expected,
            }),
          }),
        );

        jest.clearAllMocks();
      }
    });
  });

  // ===========================================================================
  // handleMessageStatusUpdate
  // ===========================================================================

  describe('handleMessageStatusUpdate', () => {
    const messageStatusDto: TwilioMessageStatusDto = {
      MessageSid: 'SM-test-sid',
      AccountSid: 'AC-test',
      MessageStatus: 'delivered',
    };

    it('should update message status to delivered', async () => {
      prisma.message.findFirst.mockResolvedValue(mockMessage);
      prisma.message.update.mockResolvedValue({
        ...mockMessage,
        status: 'delivered',
      });
      prisma.interaction.findUnique.mockResolvedValue({
        id: 'interaction-001',
        metadata: {},
      });
      prisma.interaction.update.mockResolvedValue({ id: 'interaction-001' });
      prisma.customerContext.upsert.mockResolvedValue({});

      await service.handleMessageStatusUpdate(messageStatusDto, 'sms');

      expect(prisma.message.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'msg-001' },
          data: expect.objectContaining({
            status: 'delivered',
          }),
        }),
      );
    });

    it('should update interaction to completed on delivery', async () => {
      prisma.message.findFirst.mockResolvedValue(mockMessage);
      prisma.message.update.mockResolvedValue({ ...mockMessage, status: 'delivered' });
      prisma.interaction.findUnique.mockResolvedValue({
        id: 'interaction-001',
        metadata: {},
      });
      prisma.interaction.update.mockResolvedValue({ id: 'interaction-001' });
      prisma.customerContext.upsert.mockResolvedValue({});

      await service.handleMessageStatusUpdate(messageStatusDto, 'sms');

      expect(prisma.interaction.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: 'completed',
            completedAt: expect.any(Date),
          }),
        }),
      );
    });

    it('should update interaction to failed on message failure', async () => {
      const failedDto: TwilioMessageStatusDto = {
        MessageSid: 'SM-test-sid',
        AccountSid: 'AC-test',
        MessageStatus: 'failed',
        ErrorCode: '30003',
        ErrorMessage: 'Unreachable destination handset',
      };

      prisma.message.findFirst.mockResolvedValue(mockMessage);
      prisma.message.update.mockResolvedValue({ ...mockMessage, status: 'failed' });
      prisma.interaction.findUnique.mockResolvedValue({
        id: 'interaction-001',
        metadata: {},
      });
      prisma.interaction.update.mockResolvedValue({ id: 'interaction-001' });
      prisma.customerContext.upsert.mockResolvedValue({});

      await service.handleMessageStatusUpdate(failedDto, 'sms');

      expect(prisma.interaction.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: 'failed',
            metadata: expect.objectContaining({
              errorCode: '30003',
              errorMessage: 'Unreachable destination handset',
            }),
          }),
        }),
      );
    });

    it('should handle missing message gracefully', async () => {
      prisma.message.findFirst.mockResolvedValue(null);

      await service.handleMessageStatusUpdate(messageStatusDto, 'sms');

      expect(prisma.message.update).not.toHaveBeenCalled();
    });

    it('should track status history in message metadata', async () => {
      prisma.message.findFirst.mockResolvedValue({
        ...mockMessage,
        metadata: {
          statusHistory: [
            { status: 'queued', timestamp: '2026-01-26T10:00:00Z' },
          ],
        },
      });
      prisma.message.update.mockResolvedValue({ ...mockMessage, status: 'delivered' });
      prisma.interaction.findUnique.mockResolvedValue(null);
      prisma.customerContext.upsert.mockResolvedValue({});

      await service.handleMessageStatusUpdate(messageStatusDto, 'sms');

      const updateCall = prisma.message.update.mock.calls[0][0] as any;
      const metadata = updateCall.data.metadata;
      expect(metadata.statusHistory).toHaveLength(2);
      expect(metadata.statusHistory[1].status).toBe('delivered');
    });

    it('should map all Twilio message statuses correctly', async () => {
      const statuses = ['queued', 'sending', 'sent', 'delivered', 'read', 'undelivered', 'failed'];

      for (const status of statuses) {
        prisma.message.findFirst.mockResolvedValue(mockMessage);
        prisma.message.update.mockResolvedValue({ ...mockMessage, status });
        prisma.interaction.findUnique.mockResolvedValue(null);
        prisma.customerContext.upsert.mockResolvedValue({});

        await service.handleMessageStatusUpdate(
          { ...messageStatusDto, MessageStatus: status },
          'sms',
        );

        expect(prisma.message.update).toHaveBeenCalledWith(
          expect.objectContaining({
            data: expect.objectContaining({
              status,
            }),
          }),
        );

        jest.clearAllMocks();
      }
    });
  });

  // ===========================================================================
  // handleInboundSms
  // ===========================================================================

  describe('handleInboundSms', () => {
    const smsDto: TwilioSmsWebhookDto = {
      MessageSid: 'SM-inbound-001',
      AccountSid: 'AC-test',
      From: '+15559876543',
      To: '+15551234567',
      Body: 'I want to book an appointment',
    };

    it('should process inbound SMS and return AI-generated response', async () => {
      prisma.tenant.findFirst.mockResolvedValue(mockTenant);
      prisma.message.create.mockResolvedValue({
        id: 'msg-new',
        tenantId: 'tenant-123',
      });
      prisma.interaction.create.mockResolvedValue({ id: 'int-new' });

      const result = await service.handleInboundSms(smsDto);

      expect(result).toBe('I can help you book an appointment.');
      expect(mockAiClientService.fullAnalysis).toHaveBeenCalledWith(
        'I want to book an appointment',
        'tenant-123',
        expect.objectContaining({ channel: 'sms' }),
        true,
        undefined, // No industry brain by default
      );
    });

    it('should return empty string when no tenant is found', async () => {
      prisma.tenant.findFirst.mockResolvedValue(null);

      const result = await service.handleInboundSms(smsDto);

      expect(result).toBe('');
      expect(prisma.message.create).not.toHaveBeenCalled();
    });

    it('should create message and interaction records', async () => {
      prisma.tenant.findFirst.mockResolvedValue(mockTenant);
      prisma.message.create.mockResolvedValue({ id: 'msg-new', tenantId: 'tenant-123' });
      prisma.interaction.create.mockResolvedValue({ id: 'int-new' });

      await service.handleInboundSms(smsDto);

      expect(prisma.message.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            tenantId: 'tenant-123',
            customerId: 'customer-456',
            channel: 'sms',
            direction: 'inbound',
            content: 'I want to book an appointment',
            status: 'received',
            externalMessageId: 'SM-inbound-001',
          }),
        }),
      );

      expect(prisma.interaction.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            tenantId: 'tenant-123',
            customerId: 'customer-456',
            type: 'sms',
            direction: 'inbound',
            status: 'received',
          }),
        }),
      );
    });

    it('should use industry brain when available', async () => {
      prisma.tenant.findFirst.mockResolvedValue(mockTenant);
      prisma.message.create.mockResolvedValue({ id: 'msg-new', tenantId: 'tenant-123' });
      prisma.interaction.create.mockResolvedValue({ id: 'int-new' });
      mockIndustryBrainService.getIndustryBrainForTenant.mockResolvedValue({
        id: 'brain-1',
      });

      await service.handleInboundSms(smsDto);

      expect(mockAiClientService.fullAnalysis).toHaveBeenCalledWith(
        expect.any(String),
        'tenant-123',
        expect.any(Object),
        true,
        'brain-1',
      );
    });

    it('should fall back to generated SMS response when AI has no suggestion', async () => {
      mockAiClientService.fullAnalysis.mockResolvedValue({
        ...mockFullAnalysis,
        suggestedResponse: undefined,
        intent: { intent: 'info.hours', category: 'info', confidence: 0.9, requiresHuman: false },
      });

      prisma.tenant.findFirst.mockResolvedValue(mockTenant);
      prisma.message.create.mockResolvedValue({ id: 'msg-new', tenantId: 'tenant-123' });
      prisma.interaction.create.mockResolvedValue({ id: 'int-new' });

      const result = await service.handleInboundSms(smsDto);

      expect(result).toContain('Test Dental Clinic');
      expect(result).toContain('open');
    });

    it('should detect whatsapp channel from phone number format', async () => {
      prisma.tenant.findFirst.mockResolvedValue(mockTenant);
      prisma.message.create.mockResolvedValue({ id: 'msg-new', tenantId: 'tenant-123' });
      prisma.interaction.create.mockResolvedValue({ id: 'int-new' });

      await service.handleInboundSms({
        ...smsDto,
        To: 'whatsapp:+15551234567',
      });

      expect(prisma.message.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            channel: 'whatsapp',
          }),
        }),
      );
    });
  });

  // ===========================================================================
  // handleVoiceGather
  // ===========================================================================

  describe('handleVoiceGather', () => {
    const gatherDto: TwilioVoiceWebhookDto = {
      CallSid: 'CA-test-sid-123',
      AccountSid: 'AC-test',
      From: '+15559876543',
      To: '+15551234567',
      SpeechResult: 'I want to book an appointment for tomorrow',
    };

    it('should analyze user input and return TwiML response', async () => {
      prisma.call.findUnique.mockResolvedValue(mockCall);
      prisma.call.update.mockResolvedValue(mockCall);

      const result = await service.handleVoiceGather(gatherDto);

      expect(result).toContain('<?xml');
      expect(result).toContain('<Response>');
      expect(mockAiClientService.fullAnalysis).toHaveBeenCalledWith(
        'I want to book an appointment for tomorrow',
        'tenant-123',
        expect.objectContaining({
          channel: 'voice',
          callSid: 'CA-test-sid-123',
        }),
        true,
        undefined,
      );
    });

    it('should handle escalation when AI detects human required', async () => {
      mockAiClientService.fullAnalysis.mockResolvedValue({
        ...mockFullAnalysis,
        intent: {
          intent: 'escalation.speak_to_human',
          category: 'escalation',
          confidence: 0.95,
          requiresHuman: true,
        },
        sentiment: {
          sentiment: 'frustrated',
          confidence: 0.9,
          escalationRisk: true,
        },
      });

      prisma.call.findUnique.mockResolvedValue(mockCall);
      prisma.call.update.mockResolvedValue(mockCall);

      const result = await service.handleVoiceGather(gatherDto);

      expect(result).toContain('<Dial');
    });

    it('should return no-input prompt when speech result is empty', async () => {
      prisma.call.findUnique.mockResolvedValue(mockCall);

      const result = await service.handleVoiceGather({
        ...gatherDto,
        SpeechResult: undefined,
        Digits: undefined,
      });

      expect(result).toContain('<Gather');
      expect(mockAiClientService.fullAnalysis).not.toHaveBeenCalled();
    });

    it('should return error when call record is not found', async () => {
      prisma.call.findUnique.mockResolvedValue(null);

      const result = await service.handleVoiceGather(gatherDto);

      expect(result).toContain('<Hangup/>');
    });

    it('should update call with intent and sentiment', async () => {
      prisma.call.findUnique.mockResolvedValue(mockCall);
      prisma.call.update.mockResolvedValue(mockCall);

      await service.handleVoiceGather(gatherDto);

      expect(prisma.call.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'call-789' },
          data: expect.objectContaining({
            intent: 'booking.new',
            sentiment: 'positive',
            confidenceScore: 0.92,
          }),
        }),
      );
    });
  });

  // ===========================================================================
  // handleBookingFlow
  // ===========================================================================

  describe('handleBookingFlow', () => {
    const bookingDto: TwilioVoiceWebhookDto = {
      CallSid: 'CA-test-sid-123',
      AccountSid: 'AC-test',
      From: '+15559876543',
      To: '+15551234567',
      SpeechResult: 'tomorrow at 2 PM',
    };

    it('should ask for services when date and time are extracted', async () => {
      prisma.call.findUnique.mockResolvedValue(mockCall);
      prisma.service.findMany.mockResolvedValue([
        { id: 'svc-1', name: 'Teeth Cleaning', durationMinutes: 60, active: true },
        { id: 'svc-2', name: 'Root Canal', durationMinutes: 90, active: true },
      ]);

      const result = await service.handleBookingFlow(bookingDto);

      expect(result).toContain('tomorrow');
      expect(result).toContain('<Gather');
    });

    it('should ask for date when input has no time info', async () => {
      prisma.call.findUnique.mockResolvedValue(mockCall);

      const result = await service.handleBookingFlow({
        ...bookingDto,
        SpeechResult: 'I need an appointment',
      });

      expect(result).toContain('<Gather');
      expect(result).toContain('day and time');
    });

    it('should return error when call is not found', async () => {
      prisma.call.findUnique.mockResolvedValue(null);

      const result = await service.handleBookingFlow(bookingDto);

      expect(result).toContain('<Hangup/>');
    });
  });

  // ===========================================================================
  // handleBookingConfirmation
  // ===========================================================================

  describe('handleBookingConfirmation', () => {
    it('should create appointment and return confirmation TwiML', async () => {
      prisma.call.findUnique.mockResolvedValue({
        ...mockCall,
        customer: { ...mockCustomer, phone: '+15559876543' },
      });
      prisma.service.findMany.mockResolvedValue([
        {
          id: 'svc-1',
          name: 'Teeth Cleaning',
          durationMinutes: 60,
          active: true,
          tenantId: 'tenant-123',
        },
      ]);
      prisma.appointment.create.mockResolvedValue({
        id: 'appt-new',
        tenantId: 'tenant-123',
        status: 'scheduled',
      });

      const dto: TwilioVoiceWebhookDto = {
        CallSid: 'CA-test-sid-123',
        AccountSid: 'AC-test',
        From: '+15559876543',
        To: '+15551234567',
        Digits: '1',
      };

      const result = await service.handleBookingConfirmation(dto, 'tomorrow', '2:00 PM');

      expect(result).toContain('Teeth Cleaning');
      expect(prisma.appointment.create).toHaveBeenCalled();
    });

    it('should return error TwiML when call is not found', async () => {
      prisma.call.findUnique.mockResolvedValue(null);

      const dto: TwilioVoiceWebhookDto = {
        CallSid: 'CA-missing',
        AccountSid: 'AC-test',
        From: '+15559876543',
        To: '+15551234567',
      };

      const result = await service.handleBookingConfirmation(dto, 'today', '3 PM');

      expect(result).toContain('<Hangup/>');
    });
  });
});
