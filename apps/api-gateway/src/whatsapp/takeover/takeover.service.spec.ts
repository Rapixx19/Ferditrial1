import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { TakeoverService } from './takeover.service.js';
import { PrismaService } from '../../database/prisma.service.js';
import { TwilioService } from '../../integrations/twilio.service.js';
import { RealtimeService } from '../../realtime/realtime.service.js';
import {
  MockedPrismaService,
  createMockPrismaService,
} from '../../common/testing/mock-prisma.types.js';

describe('TakeoverService', () => {
  let service: TakeoverService;
  let prismaService: MockedPrismaService;
  let twilioService: jest.Mocked<TwilioService>;
  let realtimeService: jest.Mocked<RealtimeService>;

  const mockCustomer = {
    id: 'customer-1',
    tenantId: 'tenant-1',
    name: 'John Doe',
    phone: '+14155551111',
    tenant: {
      id: 'tenant-1',
      name: 'Test Business',
      whatsappNumber: '+14155551234',
      settings: {
        twilioAccountSid: 'AC123',
        twilioAuthToken: 'token123',
        twilioWhatsAppNumber: '+14155551234',
      },
    },
  };

  const mockAgent = {
    id: 'agent-1',
    tenantId: 'tenant-1',
    name: 'Jane Agent',
    email: 'jane@example.com',
  };

  const mockCustomerContext = {
    customerId: 'customer-1',
    tenantId: 'tenant-1',
    humanMode: true,
    humanTakeoverAt: new Date(),
    humanAgentId: 'agent-1',
    humanAgentName: 'Jane Agent',
    takeoverReason: 'Customer requested human',
    activeConversation: true,
    currentChannel: 'whatsapp',
    customer: {
      id: 'customer-1',
      name: 'John Doe',
      phone: '+14155551111',
    },
  };

  const mockMessage = {
    id: 'msg-1',
    tenantId: 'tenant-1',
    customerId: 'customer-1',
    channel: 'whatsapp',
    direction: 'inbound',
    content: 'Hello',
    status: 'received',
    createdAt: new Date(),
    metadata: {},
  };

  beforeEach(async () => {
    prismaService = createMockPrismaService();

    const mockTwilioService = {
      sendWhatsApp: jest.fn(),
    };

    const mockRealtimeService = {
      emitHumanTakeoverInitiated: jest.fn(),
      emitHumanTakeoverReleased: jest.fn(),
      emitHumanMessageReceived: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TakeoverService,
        {
          provide: PrismaService,
          useValue: prismaService,
        },
        {
          provide: TwilioService,
          useValue: mockTwilioService,
        },
        {
          provide: RealtimeService,
          useValue: mockRealtimeService,
        },
      ],
    }).compile();

    service = module.get<TakeoverService>(TakeoverService);
    twilioService = module.get(TwilioService);
    realtimeService = module.get(RealtimeService);
  });

  describe('initiateHumanTakeover', () => {
    it('should initiate human takeover for a customer', async () => {
      prismaService.customer.findUnique.mockResolvedValue(mockCustomer);
      prismaService.user.findUnique.mockResolvedValue(mockAgent);
      prismaService.customerContext.upsert.mockResolvedValue(mockCustomerContext);

      const result = await service.initiateHumanTakeover(
        'customer-1',
        'agent-1',
        'Customer requested human',
      );

      expect(result.humanMode).toBe(true);
      expect(result.humanAgentId).toBe('agent-1');
      expect(result.humanAgentName).toBe('Jane Agent');
      expect(realtimeService.emitHumanTakeoverInitiated).toHaveBeenCalledWith(
        'tenant-1',
        expect.objectContaining({
          customerId: 'customer-1',
          agentId: 'agent-1',
        }),
      );
    });

    it('should throw NotFoundException if customer not found', async () => {
      prismaService.customer.findUnique.mockResolvedValue(null);

      await expect(service.initiateHumanTakeover('invalid-customer', 'agent-1')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw NotFoundException if agent not found', async () => {
      prismaService.customer.findUnique.mockResolvedValue(mockCustomer);
      prismaService.user.findUnique.mockResolvedValue(null);

      await expect(service.initiateHumanTakeover('customer-1', 'invalid-agent')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw BadRequestException if agent belongs to different tenant', async () => {
      prismaService.customer.findUnique.mockResolvedValue(mockCustomer);
      prismaService.user.findUnique.mockResolvedValue({
        ...mockAgent,
        tenantId: 'different-tenant',
      });

      await expect(service.initiateHumanTakeover('customer-1', 'agent-1')).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('releaseToAI', () => {
    it('should release customer conversation back to AI', async () => {
      const releasedContext = {
        ...mockCustomerContext,
        humanMode: false,
        humanTakeoverAt: null,
        humanAgentId: null,
        humanAgentName: null,
        takeoverReason: null,
      };

      prismaService.customer.findUnique.mockResolvedValue(mockCustomer);
      prismaService.customerContext.findUnique.mockResolvedValue(mockCustomerContext);
      prismaService.customerContext.update.mockResolvedValue(releasedContext);

      const result = await service.releaseToAI('customer-1');

      expect(result.humanMode).toBe(false);
      expect(result.humanAgentId).toBeNull();
      expect(realtimeService.emitHumanTakeoverReleased).toHaveBeenCalledWith(
        'tenant-1',
        'customer-1',
      );
    });

    it('should throw NotFoundException if customer not found', async () => {
      prismaService.customer.findUnique.mockResolvedValue(null);

      await expect(service.releaseToAI('invalid-customer')).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException if no active context', async () => {
      prismaService.customer.findUnique.mockResolvedValue(mockCustomer);
      prismaService.customerContext.findUnique.mockResolvedValue(null);

      await expect(service.releaseToAI('customer-1')).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException if not in human mode', async () => {
      prismaService.customer.findUnique.mockResolvedValue(mockCustomer);
      prismaService.customerContext.findUnique.mockResolvedValue({
        ...mockCustomerContext,
        humanMode: false,
      });

      await expect(service.releaseToAI('customer-1')).rejects.toThrow(BadRequestException);
    });
  });

  describe('sendHumanMessage', () => {
    it('should send a WhatsApp message from human agent', async () => {
      prismaService.customer.findUnique.mockResolvedValue(mockCustomer);
      prismaService.customerContext.findUnique.mockResolvedValue(mockCustomerContext);
      twilioService.sendWhatsApp.mockResolvedValue({
        success: true,
        messageSid: 'SM123',
        to: '+1234567890',
        from: '+0987654321',
        status: 'queued',
      });
      prismaService.message.create.mockResolvedValue(mockMessage);

      const result = await service.sendHumanMessage(
        'customer-1',
        'agent-1',
        'Hello, how can I help?',
      );

      expect(result.success).toBe(true);
      expect(result.messageSid).toBe('SM123');
      expect(twilioService.sendWhatsApp).toHaveBeenCalledWith(
        '+14155551111',
        'Hello, how can I help?',
        '+14155551234',
        expect.any(Object),
      );
      expect(realtimeService.emitHumanMessageReceived).toHaveBeenCalled();
    });

    it('should throw NotFoundException if customer not found', async () => {
      prismaService.customer.findUnique.mockResolvedValue(null);

      await expect(
        service.sendHumanMessage('invalid-customer', 'agent-1', 'Hello'),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException if customer has no phone', async () => {
      prismaService.customer.findUnique.mockResolvedValue({
        ...mockCustomer,
        phone: null,
      });

      await expect(service.sendHumanMessage('customer-1', 'agent-1', 'Hello')).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should throw BadRequestException if not in human mode', async () => {
      prismaService.customer.findUnique.mockResolvedValue(mockCustomer);
      prismaService.customerContext.findUnique.mockResolvedValue({
        ...mockCustomerContext,
        humanMode: false,
      });

      await expect(service.sendHumanMessage('customer-1', 'agent-1', 'Hello')).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should throw BadRequestException if different agent tries to send', async () => {
      prismaService.customer.findUnique.mockResolvedValue(mockCustomer);
      prismaService.customerContext.findUnique.mockResolvedValue(mockCustomerContext);

      await expect(
        service.sendHumanMessage('customer-1', 'different-agent', 'Hello'),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('getActiveHumanConversations', () => {
    it('should return all active human takeover conversations for a tenant', async () => {
      prismaService.customerContext.findMany.mockResolvedValue([mockCustomerContext]);

      const result = await service.getActiveHumanConversations('tenant-1');

      expect(result.data).toHaveLength(1);
      expect(result.total).toBe(1);
      expect(result.data[0].humanMode).toBe(true);
    });

    it('should return empty array when no active conversations', async () => {
      prismaService.customerContext.findMany.mockResolvedValue([]);

      const result = await service.getActiveHumanConversations('tenant-1');

      expect(result.data).toHaveLength(0);
      expect(result.total).toBe(0);
    });
  });

  describe('isHumanMode', () => {
    it('should return true when customer is in human mode', async () => {
      prismaService.customerContext.findUnique.mockResolvedValue({
        humanMode: true,
      });

      const result = await service.isHumanMode('customer-1');

      expect(result).toBe(true);
    });

    it('should return false when customer is not in human mode', async () => {
      prismaService.customerContext.findUnique.mockResolvedValue({
        humanMode: false,
      });

      const result = await service.isHumanMode('customer-1');

      expect(result).toBe(false);
    });

    it('should return false when no context exists', async () => {
      prismaService.customerContext.findUnique.mockResolvedValue(null);

      const result = await service.isHumanMode('customer-1');

      expect(result).toBe(false);
    });
  });

  describe('getConversationHistory', () => {
    it('should return conversation history for a customer', async () => {
      const messages = [
        { ...mockMessage, metadata: { humanAgent: false } },
        { ...mockMessage, id: 'msg-2', metadata: { humanAgent: true } },
      ];
      prismaService.customer.findUnique.mockResolvedValue(mockCustomer);
      prismaService.message.findMany.mockResolvedValue(messages);

      const result = await service.getConversationHistory('tenant-1', 'customer-1', 50);

      expect(result.customerId).toBe('customer-1');
      expect(result.messages).toHaveLength(2);
      expect(result.total).toBe(2);
    });

    it('should throw NotFoundException if customer not found', async () => {
      prismaService.customer.findUnique.mockResolvedValue(null);

      await expect(service.getConversationHistory('tenant-1', 'invalid-customer')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw BadRequestException if customer belongs to different tenant', async () => {
      prismaService.customer.findUnique.mockResolvedValue({
        ...mockCustomer,
        tenantId: 'different-tenant',
      });

      await expect(service.getConversationHistory('tenant-1', 'customer-1')).rejects.toThrow(
        BadRequestException,
      );
    });
  });
});
