import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { WhatsAppService, WhatsAppInboundMessage } from './whatsapp.service.js';
import { PrismaService } from '../database/prisma.service.js';
import { CustomersService } from '../customers/customers.service.js';
import { AiClientService } from '../ai-client/ai-client.service.js';
import { RealtimeService } from '../realtime/realtime.service.js';
import { WhatsAppConversationService } from './whatsapp-conversation.service.js';
import { LanguageService } from '../common/language/language.service.js';
import {
  MockedPrismaService,
  createMockPrismaService,
} from '../common/testing/mock-prisma.types.js';

const mockCustomersService = {
  findOrCreateByPhone: jest.fn(),
};

const mockAiClient = {
  fullAnalysis: jest.fn(),
};

const mockRealtimeService = {
  emitHumanMessageReceived: jest.fn(),
};

const mockConversationService = {
  loadConversation: jest.fn(),
  getConversation: jest.fn(),
  updateConversation: jest.fn(),
  persistConversation: jest.fn(),
  clearConversation: jest.fn(),
  hasRequiredBookingData: jest.fn(),
  getNextBookingQuestion: jest.fn(),
  parseDate: jest.fn(),
  parseTime: jest.fn(),
};

const mockLanguageService = {
  getMessage: jest.fn((_lang: string | null, key: string, _vars?: Record<string, string>) => {
    const messages: Record<string, string> = {
      errorNotConfigured: 'Sorry, this number is not configured.',
      help: 'Here are things I can help with.',
      escalation: 'Let me connect you with a team member.',
      defaultResponse: 'How can I help you?',
      askDate: 'What day would you like to book?',
      noPendingBooking: 'No pending booking found.',
      bookingCancelled: 'Your booking has been cancelled.',
      noAppointmentsToCancel: 'No upcoming appointments to cancel.',
      noAppointmentsToReschedule: 'No upcoming appointments to reschedule.',
      reschedulePrompt: 'When would you like to reschedule?',
      errorNoServices: 'No services available.',
      errorBookingFailed: 'Sorry, booking failed.',
      bookingConfirmed: 'Your booking is confirmed!',
      confirmBooking: 'Please confirm your booking.',
      greeting: 'Welcome!',
      greetingWithName: 'Welcome back!',
      noUpcomingAppointments: 'No upcoming appointments.',
      appointmentsList: 'Your appointments:',
      appointmentsListItem: 'Appointment item',
      appointmentsListFooter: 'End of list.',
    };
    return messages[key] || key;
  }),
  matchesCommand: jest.fn(),
  formatDate: jest.fn(() => 'Jan 20, 2025'),
  formatTime: jest.fn(() => '2:00 PM'),
  formatDateShort: jest.fn(() => 'Jan 20'),
  getDays: jest.fn(() => ({
    today: 'today',
    tomorrow: 'tomorrow',
    weekdays: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
    weekdaysShort: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  })),
};

describe('WhatsAppService', () => {
  let service: WhatsAppService;
  let prismaService: MockedPrismaService;

  const defaultDto: WhatsAppInboundMessage = {
    From: 'whatsapp:+14155551234',
    To: 'whatsapp:+14155559999',
    Body: 'Hello',
    MessageSid: 'SM123abc',
    ProfileName: 'John Doe',
    FromCity: 'San Francisco',
    FromState: 'CA',
    FromCountry: 'US',
  };

  const mockTenant = {
    id: 'tenant-1',
    name: 'Test Business',
    settings: {},
    active: true,
    whatsappNumber: '+14155559999',
    phoneNumber: null,
  };

  const mockCustomer = {
    id: 'customer-1',
    name: 'John Doe',
    phone: '+14155551234',
    email: null,
    languagePreference: 'en',
  };

  beforeEach(async () => {
    prismaService = createMockPrismaService();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        WhatsAppService,
        { provide: PrismaService, useValue: prismaService },
        { provide: CustomersService, useValue: mockCustomersService },
        { provide: AiClientService, useValue: mockAiClient },
        { provide: RealtimeService, useValue: mockRealtimeService },
        { provide: WhatsAppConversationService, useValue: mockConversationService },
        { provide: LanguageService, useValue: mockLanguageService },
      ],
    }).compile();

    service = module.get<WhatsAppService>(WhatsAppService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('handleInboundMessage', () => {
    it('should return error message when tenant is not found', async () => {
      prismaService.tenant.findFirst.mockResolvedValue(null);

      const result = await service.handleInboundMessage(defaultDto);

      expect(result).toBe('Sorry, this number is not configured.');
    });

    it('should find or create customer by phone number', async () => {
      prismaService.tenant.findFirst.mockResolvedValue(mockTenant as any);
      mockCustomersService.findOrCreateByPhone.mockResolvedValue(mockCustomer);
      mockConversationService.loadConversation.mockResolvedValue(null);
      mockConversationService.getConversation.mockReturnValue({
        stage: 'greeting',
        collectedData: {},
        lastInteractionAt: new Date(),
        messageCount: 0,
      });
      prismaService.message.create.mockResolvedValue({ id: 'msg-1' } as any);
      prismaService.interaction.create.mockResolvedValue({ id: 'int-1' } as any);
      prismaService.customerContext.findUnique.mockResolvedValue(null);
      mockLanguageService.matchesCommand.mockReturnValue(false);
      mockAiClient.fullAnalysis.mockResolvedValue({
        intent: { intent: 'greeting', confidence: 0.9, category: 'greeting' },
        entities: { rawEntities: {} },
        sentiment: { escalationRisk: false },
        suggestedResponse: null,
      });
      mockConversationService.persistConversation.mockResolvedValue(undefined);

      await service.handleInboundMessage(defaultDto);

      expect(mockCustomersService.findOrCreateByPhone).toHaveBeenCalledWith(
        'tenant-1',
        '+14155551234',
        'John Doe',
      );
    });

    it('should create message and interaction records', async () => {
      prismaService.tenant.findFirst.mockResolvedValue(mockTenant as any);
      mockCustomersService.findOrCreateByPhone.mockResolvedValue(mockCustomer);
      mockConversationService.loadConversation.mockResolvedValue(null);
      mockConversationService.getConversation.mockReturnValue({
        stage: 'greeting',
        collectedData: {},
        lastInteractionAt: new Date(),
        messageCount: 0,
      });
      prismaService.message.create.mockResolvedValue({ id: 'msg-1' } as any);
      prismaService.interaction.create.mockResolvedValue({ id: 'int-1' } as any);
      prismaService.customerContext.findUnique.mockResolvedValue(null);
      mockLanguageService.matchesCommand.mockReturnValue(false);
      mockAiClient.fullAnalysis.mockResolvedValue({
        intent: { intent: 'greeting', confidence: 0.9, category: 'greeting' },
        entities: { rawEntities: {} },
        sentiment: { escalationRisk: false },
        suggestedResponse: null,
      });
      mockConversationService.persistConversation.mockResolvedValue(undefined);

      await service.handleInboundMessage(defaultDto);

      // Should create inbound message
      expect(prismaService.message.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            tenantId: 'tenant-1',
            customerId: 'customer-1',
            channel: 'whatsapp',
            direction: 'inbound',
            content: 'Hello',
          }),
        }),
      );

      // Should create interaction
      expect(prismaService.interaction.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            tenantId: 'tenant-1',
            customerId: 'customer-1',
            type: 'whatsapp',
            direction: 'inbound',
          }),
        }),
      );
    });

    it('should skip AI processing when customer is in human takeover mode', async () => {
      prismaService.tenant.findFirst.mockResolvedValue(mockTenant as any);
      mockCustomersService.findOrCreateByPhone.mockResolvedValue(mockCustomer);
      mockConversationService.loadConversation.mockResolvedValue(null);
      mockConversationService.getConversation.mockReturnValue({
        stage: 'greeting',
        collectedData: {},
        lastInteractionAt: new Date(),
        messageCount: 0,
      });
      prismaService.message.create.mockResolvedValue({ id: 'msg-1' } as any);
      prismaService.interaction.create.mockResolvedValue({ id: 'int-1' } as any);
      prismaService.customerContext.findUnique.mockResolvedValue({
        humanMode: true,
        humanAgentName: 'Agent Smith',
      } as any);

      const result = await service.handleInboundMessage(defaultDto);

      expect(result).toBe('');
      expect(mockRealtimeService.emitHumanMessageReceived).toHaveBeenCalledWith(
        'tenant-1',
        expect.objectContaining({
          customerId: 'customer-1',
          message: 'Hello',
          direction: 'inbound',
          channel: 'whatsapp',
        }),
      );
      expect(mockAiClient.fullAnalysis).not.toHaveBeenCalled();
    });

    it('should store outbound response message', async () => {
      prismaService.tenant.findFirst.mockResolvedValue(mockTenant as any);
      mockCustomersService.findOrCreateByPhone.mockResolvedValue(mockCustomer);
      mockConversationService.loadConversation.mockResolvedValue(null);
      mockConversationService.getConversation.mockReturnValue({
        stage: 'greeting',
        collectedData: {},
        lastInteractionAt: new Date(),
        messageCount: 0,
      });
      prismaService.message.create.mockResolvedValue({ id: 'msg-1' } as any);
      prismaService.interaction.create.mockResolvedValue({ id: 'int-1' } as any);
      prismaService.customerContext.findUnique.mockResolvedValue(null);
      mockLanguageService.matchesCommand.mockReturnValue(false);
      mockAiClient.fullAnalysis.mockResolvedValue({
        intent: { intent: 'greeting', confidence: 0.9, category: 'greeting' },
        entities: { rawEntities: {} },
        sentiment: { escalationRisk: false },
        suggestedResponse: null,
      });
      mockConversationService.persistConversation.mockResolvedValue(undefined);

      await service.handleInboundMessage(defaultDto);

      // Should create outbound message (second call to message.create)
      expect(prismaService.message.create).toHaveBeenCalledTimes(2);
      expect(prismaService.message.create).toHaveBeenLastCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            tenantId: 'tenant-1',
            customerId: 'customer-1',
            channel: 'whatsapp',
            direction: 'outbound',
          }),
        }),
      );
    });

    it('should normalize WhatsApp phone number format', async () => {
      prismaService.tenant.findFirst.mockResolvedValue(null);

      await service.handleInboundMessage({
        ...defaultDto,
        From: 'whatsapp:+14155551234',
        To: 'whatsapp:+14155559999',
      });

      // The findFirst call should use normalized numbers
      expect(prismaService.tenant.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            OR: expect.arrayContaining([
              expect.objectContaining({ whatsappNumber: '+14155559999' }),
            ]),
          }),
        }),
      );
    });
  });
});
