import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';

// Mock IndustryBrainService and AutoRagInjectionService to avoid pdf-parse DOMMatrix issue in test environment
jest.mock('../industry-brain/industry-brain.service.js', () => ({
  IndustryBrainService: jest.fn().mockImplementation(() => ({
    getIndustryBrainForTenant: jest.fn(),
  })),
}));

jest.mock('../industry-brain/auto-rag-injection.service.js', () => ({
  AutoRagInjectionService: jest.fn().mockImplementation(() => ({
    injectRagContext: jest.fn(),
  })),
}));

jest.mock('../realtime/realtime.service.js', () => ({
  RealtimeService: jest.fn().mockImplementation(() => ({
    emitCallStarted: jest.fn(),
    emitCallEnded: jest.fn(),
    emitToTenant: jest.fn(),
  })),
}));

import { VapiWebhookService } from './vapi-webhook.service';
import { PrismaService } from '../database/prisma.service';
import { CustomersService } from '../customers/customers.service';
import { VapiService } from './vapi.service';
import { N8nService } from '../integrations/n8n.service';
import { KnowledgeService } from '../knowledge/knowledge.service';
import { IndustryBrainService } from '../industry-brain/industry-brain.service';
import { RealtimeService } from '../realtime/realtime.service';
import { AutoRagInjectionService } from '../industry-brain/auto-rag-injection.service';
import { VapiServerEventDto } from './dto/vapi-event.dto';

// ============================================================================
// MOCK DATA
// ============================================================================

const mockTenant = {
  id: 'tenant-123',
  name: 'Test Business',
  active: true,
  vapiPhoneNumberId: 'phone-123',
  vapiAssistantId: null,
  industryId: 'industry-123',
  settings: {
    voiceSettings: {
      greeting: 'Hello!',
      voiceId: 'voice-123',
    },
    transferNumber: '+1234567890',
    businessHours: 'Mon-Fri 9-5',
  },
  industry: { id: 'industry-123', name: 'Healthcare' },
};

const mockCustomer = {
  id: 'customer-123',
  tenantId: 'tenant-123',
  name: 'Test Customer',
  phone: '+0987654321',
  email: 'test@example.com',
};

const mockCall = {
  id: 'call-123',
  phoneNumberId: 'phone-123',
  customer: { number: '+0987654321', name: 'Test Customer' },
  type: 'inboundPhoneCall',
  assistantId: null,
};

const mockCallRecord = {
  id: 'record-123',
  tenantId: 'tenant-123',
  customerId: 'customer-123',
  vapiCallId: 'call-123',
  phoneNumber: '+0987654321',
  direction: 'inbound',
  tenant: mockTenant,
  customer: mockCustomer,
};

// ============================================================================
// TEST SUITE
// ============================================================================

type MockPrismaService = {
  tenant: { findFirst: jest.Mock };
  call: {
    create: jest.Mock;
    findFirst: jest.Mock;
    update: jest.Mock;
    updateMany: jest.Mock;
  };
  interaction: {
    create: jest.Mock;
    updateMany: jest.Mock;
  };
  customerContext: { upsert: jest.Mock; findUnique: jest.Mock };
  vapiCall: {
    findUnique: jest.Mock;
    upsert: jest.Mock;
    update: jest.Mock;
  };
  webhookConfig: { findMany: jest.Mock };
};

type MockCustomersService = {
  findOrCreateByPhone: jest.Mock;
};

type MockVapiService = {
  buildAssistantConfig: jest.Mock;
};

type MockN8nService = {
  triggerEvent: jest.Mock;
  triggerEscalation: jest.Mock;
};

type MockKnowledgeService = {
  buildIndustryPrompt: jest.Mock;
};

describe('VapiWebhookService', () => {
  let service: VapiWebhookService;
  let prisma: MockPrismaService;
  let customersService: MockCustomersService;
  let vapiService: MockVapiService;
  let n8nService: MockN8nService;
  let knowledgeService: MockKnowledgeService;

  beforeEach(async () => {
    const mockPrisma = {
      tenant: { findFirst: jest.fn() },
      call: {
        create: jest.fn(),
        findFirst: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
      interaction: {
        create: jest.fn(),
        updateMany: jest.fn(),
      },
      customerContext: { upsert: jest.fn(), findUnique: jest.fn() },
      vapiCall: {
        findUnique: jest.fn(),
        upsert: jest.fn(),
        update: jest.fn(),
      },
      webhookConfig: { findMany: jest.fn() },
    };

    const mockCustomersService = {
      findOrCreateByPhone: jest.fn(),
    };

    const mockVapiService = {
      buildAssistantConfig: jest.fn(),
    };

    const mockN8nService = {
      triggerEvent: jest.fn(),
      triggerEscalation: jest.fn(),
    };

    const mockKnowledgeService = {
      buildIndustryPrompt: jest.fn(),
    };

    const mockIndustryBrainService = {
      getIndustryBrainForTenant: jest.fn(),
    };

    const mockRealtimeService = {
      emitCallStarted: jest.fn(),
      emitCallEnded: jest.fn(),
      emitToTenant: jest.fn(),
    };

    const mockAutoRagInjectionService = {
      injectRagContext: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        VapiWebhookService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: CustomersService, useValue: mockCustomersService },
        { provide: VapiService, useValue: mockVapiService },
        { provide: N8nService, useValue: mockN8nService },
        { provide: KnowledgeService, useValue: mockKnowledgeService },
        { provide: RealtimeService, useValue: mockRealtimeService },
        { provide: IndustryBrainService, useValue: mockIndustryBrainService },
        { provide: AutoRagInjectionService, useValue: mockAutoRagInjectionService },
      ],
    }).compile();

    service = module.get<VapiWebhookService>(VapiWebhookService);
    prisma = module.get<PrismaService>(PrismaService) as unknown as MockPrismaService;
    customersService = module.get<CustomersService>(CustomersService) as unknown as MockCustomersService;
    vapiService = module.get<VapiService>(VapiService) as unknown as MockVapiService;
    n8nService = module.get<N8nService>(N8nService) as unknown as MockN8nService;
    knowledgeService = module.get<KnowledgeService>(KnowledgeService) as unknown as MockKnowledgeService;
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // ==========================================================================
  // HANDLE SERVER EVENT
  // ==========================================================================

  describe('handleServerEvent', () => {
    it('should handle assistant-request event', async () => {
      const event: VapiServerEventDto = {
        message: {
          type: 'assistant-request',
          call: mockCall,
        },
      };

      prisma.tenant.findFirst.mockResolvedValue(mockTenant as any);
      customersService.findOrCreateByPhone.mockResolvedValue(mockCustomer as any);
      prisma.call.create.mockResolvedValue(mockCallRecord as any);
      prisma.interaction.create.mockResolvedValue({} as any);
      prisma.webhookConfig.findMany.mockResolvedValue([]);
      knowledgeService.buildIndustryPrompt.mockResolvedValue('Industry prompt');
      vapiService.buildAssistantConfig.mockResolvedValue({
        name: 'Test Assistant',
        firstMessage: 'Hello!',
        model: { provider: 'openai', model: 'gpt-4-turbo' },
        voice: { provider: 'elevenlabs', voiceId: 'voice-123' },
      });

      const result = await service.handleServerEvent(event);

      expect(result.assistant).toBeDefined();
      expect(prisma.call.create).toHaveBeenCalled();
    });

    it('should handle status-update event', async () => {
      const event: VapiServerEventDto = {
        message: {
          type: 'status-update',
          call: mockCall,
          status: 'in_progress',
        },
      };

      prisma.call.updateMany.mockResolvedValue({ count: 1 });

      const result = await service.handleServerEvent(event);

      expect(result).toEqual({});
    });

    it('should handle end-of-call-report event', async () => {
      const event: VapiServerEventDto = {
        message: {
          type: 'end-of-call-report',
          call: {
            ...mockCall,
            startedAt: new Date().toISOString(),
            endedAt: new Date().toISOString(),
          },
          transcript: 'Call transcript here',
          summary: 'Call summary',
          cost: 0.05,
          endedReason: 'customer-ended-call',
        },
      };

      prisma.call.findFirst.mockResolvedValue(mockCallRecord as any);
      prisma.call.update.mockResolvedValue(mockCallRecord as any);
      prisma.vapiCall.upsert.mockResolvedValue({} as any);
      prisma.interaction.updateMany.mockResolvedValue({ count: 1 });
      prisma.customerContext.upsert.mockResolvedValue({} as any);
      prisma.webhookConfig.findMany.mockResolvedValue([]);

      const result = await service.handleServerEvent(event);

      expect(result).toEqual({});
      expect(prisma.call.update).toHaveBeenCalled();
      expect(prisma.vapiCall.upsert).toHaveBeenCalled();
    });

    it('should handle transcript event', async () => {
      const event: VapiServerEventDto = {
        message: {
          type: 'transcript',
          call: mockCall,
          transcriptType: 'final',
          transcript: 'Hello, how can I help?',
          role: 'assistant',
        },
      };

      const result = await service.handleServerEvent(event);

      expect(result).toEqual({});
    });

    it('should handle hang event', async () => {
      const event: VapiServerEventDto = {
        message: {
          type: 'hang',
          call: mockCall,
        },
      };

      prisma.call.updateMany.mockResolvedValue({ count: 1 });

      const result = await service.handleServerEvent(event);

      expect(result).toEqual({});
      expect(prisma.call.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            outcome: 'ended',
            vapiEndReason: 'customer-ended-call',
          }),
        }),
      );
    });

    it('should handle transfer-destination-request event', async () => {
      const event: VapiServerEventDto = {
        message: {
          type: 'transfer-destination-request',
          call: mockCall,
        },
      };

      prisma.call.findFirst.mockResolvedValue(mockCallRecord as any);

      const result = await service.handleServerEvent(event);

      expect(result.destination).toBeDefined();
      expect(result.destination?.type).toBe('number');
      expect(result.destination?.number).toBe('+1234567890');
    });

    it('should handle tool-calls event', async () => {
      const event: VapiServerEventDto = {
        message: {
          type: 'tool-calls',
          call: mockCall,
          toolCalls: [
            {
              id: 'tool-call-123',
              function: {
                name: 'check_availability',
                arguments: { date: '2024-01-15' },
              },
            },
          ],
        },
      };

      prisma.call.findFirst.mockResolvedValue(mockCallRecord as any);
      prisma.vapiCall.findUnique.mockResolvedValue(null);

      const result = await service.handleServerEvent(event);

      expect(result.results).toBeDefined();
      expect(result.results).toHaveLength(1);
    });

    it('should handle function-call event (legacy)', async () => {
      const event: VapiServerEventDto = {
        message: {
          type: 'function-call',
          call: mockCall,
          functionCall: {
            name: 'book_appointment',
            parameters: { date: '2024-01-15', time: '10:00' },
          },
        },
      };

      prisma.call.findFirst.mockResolvedValue(mockCallRecord as any);
      prisma.vapiCall.findUnique.mockResolvedValue(null);

      const result = await service.handleServerEvent(event);

      expect(result.result).toBeDefined();
    });

    it('should handle unknown event type', async () => {
      const event: VapiServerEventDto = {
        message: {
          type: 'unknown-event' as any,
          call: mockCall,
        },
      };

      const result = await service.handleServerEvent(event);

      expect(result).toEqual({});
    });

    it('should return fallback assistant on exception', async () => {
      const event: VapiServerEventDto = {
        message: {
          type: 'assistant-request',
          call: mockCall,
        },
      };

      prisma.tenant.findFirst.mockRejectedValue(new Error('Database error'));

      const result = await service.handleServerEvent(event);

      // Service returns a fallback assistant when errors occur during assistant-request
      expect(result.assistant).toBeDefined();
      expect(result.assistant?.name).toBe('Fallback Assistant');
      expect(result.assistant?.firstMessage).toContain('technical difficulties');
    });
  });

  // ==========================================================================
  // ASSISTANT REQUEST HANDLING
  // ==========================================================================

  describe('assistant-request handling', () => {
    it('should return error assistant when tenant not found', async () => {
      const event: VapiServerEventDto = {
        message: {
          type: 'assistant-request',
          call: { ...mockCall, phoneNumberId: 'unknown-phone' },
        },
      };

      prisma.tenant.findFirst.mockResolvedValue(null);

      const result = await service.handleServerEvent(event);

      expect(result.assistant?.name).toBe('Error Assistant');
      expect(result.assistant?.firstMessage).toContain('not currently configured');
    });

    it('should return empty response when tenant has pre-configured assistant', async () => {
      const event: VapiServerEventDto = {
        message: {
          type: 'assistant-request',
          call: mockCall,
        },
      };

      prisma.tenant.findFirst.mockResolvedValue({
        ...mockTenant,
        vapiAssistantId: 'pre-configured-assistant',
      } as any);
      customersService.findOrCreateByPhone.mockResolvedValue(mockCustomer as any);
      prisma.call.create.mockResolvedValue(mockCallRecord as any);
      prisma.interaction.create.mockResolvedValue({} as any);
      prisma.webhookConfig.findMany.mockResolvedValue([]);

      const result = await service.handleServerEvent(event);

      expect(result).toEqual({});
    });

    it('should customize greeting for returning customers', async () => {
      const event: VapiServerEventDto = {
        message: {
          type: 'assistant-request',
          call: mockCall,
        },
      };

      prisma.tenant.findFirst.mockResolvedValue(mockTenant as any);
      customersService.findOrCreateByPhone.mockResolvedValue(mockCustomer as any);
      prisma.call.create.mockResolvedValue(mockCallRecord as any);
      prisma.interaction.create.mockResolvedValue({} as any);
      prisma.webhookConfig.findMany.mockResolvedValue([]);
      prisma.customerContext.findUnique = jest.fn().mockResolvedValue({
        customerId: 'customer-123',
        totalBookings: 5,
      });
      knowledgeService.buildIndustryPrompt.mockResolvedValue('Industry prompt');
      vapiService.buildAssistantConfig.mockResolvedValue({
        name: 'Test Assistant',
        firstMessage: 'Hello!',
        model: { provider: 'openai', model: 'gpt-4-turbo' },
        voice: { provider: 'elevenlabs', voiceId: 'voice-123' },
      });

      const result = await service.handleServerEvent(event);

      expect(result.assistant?.firstMessage).toContain('Welcome back');
    });
  });

  // ==========================================================================
  // TRANSFER DESTINATION REQUEST
  // ==========================================================================

  describe('transfer-destination-request handling', () => {
    it('should return fallback destination when call record not found', async () => {
      const event: VapiServerEventDto = {
        message: {
          type: 'transfer-destination-request',
          call: mockCall,
        },
      };

      prisma.call.findFirst.mockResolvedValue(null);

      const result = await service.handleServerEvent(event);

      // Service returns destination with fallback message when call not found
      expect(result.destination).toBeDefined();
      expect(result.destination?.message).toContain('unable to transfer');
    });

    it('should return fallback destination when no transfer number configured', async () => {
      const event: VapiServerEventDto = {
        message: {
          type: 'transfer-destination-request',
          call: mockCall,
        },
      };

      prisma.call.findFirst.mockResolvedValue({
        ...mockCallRecord,
        tenant: {
          ...mockTenant,
          settings: {},
        },
      } as any);

      const result = await service.handleServerEvent(event);

      // Service returns destination with fallback message when no transfer number
      expect(result.destination).toBeDefined();
      expect(result.destination?.message).toContain('unable to transfer');
    });
  });

  // ==========================================================================
  // END OF CALL REPORT
  // ==========================================================================

  describe('end-of-call-report handling', () => {
    it('should calculate call duration correctly', async () => {
      const startTime = new Date('2024-01-15T10:00:00Z');
      const endTime = new Date('2024-01-15T10:05:30Z');

      const event: VapiServerEventDto = {
        message: {
          type: 'end-of-call-report',
          call: {
            ...mockCall,
            startedAt: startTime.toISOString(),
            endedAt: endTime.toISOString(),
          },
          endedReason: 'customer-ended-call',
        },
      };

      prisma.call.findFirst.mockResolvedValue(mockCallRecord as any);
      prisma.call.update.mockResolvedValue(mockCallRecord as any);
      prisma.vapiCall.upsert.mockResolvedValue({} as any);
      prisma.interaction.updateMany.mockResolvedValue({ count: 1 });
      prisma.customerContext.upsert.mockResolvedValue({} as any);
      prisma.webhookConfig.findMany.mockResolvedValue([]);

      await service.handleServerEvent(event);

      expect(prisma.call.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            durationSeconds: 330, // 5 minutes 30 seconds
          }),
        }),
      );
    });

    it('should update customer context after call ends', async () => {
      const event: VapiServerEventDto = {
        message: {
          type: 'end-of-call-report',
          call: mockCall,
          endedReason: 'customer-ended-call',
        },
      };

      prisma.call.findFirst.mockResolvedValue(mockCallRecord as any);
      prisma.call.update.mockResolvedValue(mockCallRecord as any);
      prisma.vapiCall.upsert.mockResolvedValue({} as any);
      prisma.interaction.updateMany.mockResolvedValue({ count: 1 });
      prisma.customerContext.upsert.mockResolvedValue({} as any);
      prisma.webhookConfig.findMany.mockResolvedValue([]);

      await service.handleServerEvent(event);

      expect(prisma.customerContext.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          update: expect.objectContaining({
            totalCalls: { increment: 1 },
            activeConversation: false,
          }),
        }),
      );
    });
  });
});
