import { Test, TestingModule } from '@nestjs/testing';
import { ContextController } from './context.controller';
import { ContextService } from './context.service';
import { CustomerContext } from '@vecterai/shared-types';

describe('ContextController', () => {
  let controller: ContextController;
  let service: jest.Mocked<ContextService>;

  const tenantId = 'tenant-123';
  const customerId = 'customer-456';

  const mockContext: CustomerContext = {
    id: 'ctx-1',
    tenantId,
    customerId,
    currentState: {
      activeConversation: false,
      channel: null,
      intent: null,
      sentiment: null,
      entities: {},
      awaitingInput: null,
    },
    interactionSummary: {
      totalCalls: 0,
      totalMessages: 0,
      totalBookings: 0,
      lastContactAt: null,
      preferredChannel: null,
    },
    conversationHistory: [],
    reminderPreferences: { enabled: true, channels: ['sms'], advanceHours: 24 },
    flags: {
      vip: false,
      blacklisted: false,
      needsFollowUp: false,
      followUpReason: null,
      followUpDeadline: null,
    },
    cacheVersion: 1,
    lastSyncedAt: new Date(),
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ContextController],
      providers: [
        {
          provide: ContextService,
          useValue: {
            getOrCreateContext: jest.fn().mockResolvedValue(mockContext),
            createContext: jest.fn().mockResolvedValue(mockContext),
            updateConversationState: jest.fn().mockResolvedValue(mockContext),
            endConversation: jest.fn().mockResolvedValue(mockContext),
            incrementBookingCount: jest.fn().mockResolvedValue(mockContext),
            setFollowUp: jest.fn().mockResolvedValue(mockContext),
            clearFollowUp: jest.fn().mockResolvedValue(mockContext),
            updateReminderPreferences: jest.fn().mockResolvedValue(mockContext),
            getFollowUpList: jest.fn().mockResolvedValue([mockContext]),
            getActiveConversations: jest.fn().mockResolvedValue([mockContext]),
            deleteContext: jest.fn().mockResolvedValue(undefined),
          },
        },
      ],
    }).compile();

    controller = module.get<ContextController>(ContextController);
    service = module.get(ContextService);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('getContext', () => {
    it('should call getOrCreateContext with correct params', async () => {
      const result = await controller.getContext(customerId, tenantId);

      expect(result).toEqual(mockContext);
      expect(service.getOrCreateContext).toHaveBeenCalledWith(tenantId, customerId);
    });
  });

  describe('createContext', () => {
    it('should call createContext with correct params', async () => {
      const result = await controller.createContext(customerId, tenantId);

      expect(result).toEqual(mockContext);
      expect(service.createContext).toHaveBeenCalledWith(tenantId, customerId);
    });
  });

  describe('updateConversationState', () => {
    it('should delegate to service with dto', async () => {
      const dto = { intent: 'booking_new' as any };

      const result = await controller.updateConversationState(customerId, tenantId, dto as any);

      expect(result).toEqual(mockContext);
      expect(service.updateConversationState).toHaveBeenCalledWith(tenantId, customerId, dto);
    });
  });

  describe('startConversation', () => {
    it('should start conversation with full initial state', async () => {
      await controller.startConversation(customerId, tenantId, { channel: 'call' });

      expect(service.updateConversationState).toHaveBeenCalledWith(tenantId, customerId, {
        activeConversation: true,
        channel: 'call',
        intent: null,
        sentiment: null,
        entities: {},
        awaitingInput: null,
      });
    });
  });

  describe('endConversation', () => {
    it('should delegate to service', async () => {
      const dto = { outcome: 'booked', summary: 'Customer booked', interactionId: 'int-1' };

      await controller.endConversation(customerId, tenantId, dto as any);

      expect(service.endConversation).toHaveBeenCalledWith(
        tenantId,
        customerId,
        'booked',
        'Customer booked',
        'int-1',
      );
    });
  });

  describe('incrementBooking', () => {
    it('should delegate to service', async () => {
      await controller.incrementBooking(customerId, tenantId);

      expect(service.incrementBookingCount).toHaveBeenCalledWith(tenantId, customerId);
    });
  });

  describe('setFollowUp', () => {
    it('should delegate to service with reason and deadline', async () => {
      const deadline = new Date('2026-02-01');
      const dto = { reason: 'callback needed', deadline };

      await controller.setFollowUp(customerId, tenantId, dto as any);

      expect(service.setFollowUp).toHaveBeenCalledWith(tenantId, customerId, 'callback needed', deadline);
    });
  });

  describe('clearFollowUp', () => {
    it('should delegate to service', async () => {
      await controller.clearFollowUp(customerId, tenantId);

      expect(service.clearFollowUp).toHaveBeenCalledWith(tenantId, customerId);
    });
  });

  describe('updateReminderPreferences', () => {
    it('should delegate to service with dto', async () => {
      const dto = { advanceHours: 48 };

      await controller.updateReminderPreferences(customerId, tenantId, dto as any);

      expect(service.updateReminderPreferences).toHaveBeenCalledWith(tenantId, customerId, dto);
    });
  });

  describe('getFollowUpList', () => {
    it('should return follow-up list for tenant', async () => {
      const result = await controller.getFollowUpList(tenantId);

      expect(result).toEqual([mockContext]);
      expect(service.getFollowUpList).toHaveBeenCalledWith(tenantId);
    });
  });

  describe('getActiveConversations', () => {
    it('should return active conversations for tenant', async () => {
      const result = await controller.getActiveConversations(tenantId);

      expect(result).toEqual([mockContext]);
      expect(service.getActiveConversations).toHaveBeenCalledWith(tenantId);
    });
  });

  describe('deleteContext', () => {
    it('should delegate to service', async () => {
      await controller.deleteContext(customerId, tenantId);

      expect(service.deleteContext).toHaveBeenCalledWith(tenantId, customerId);
    });
  });
});
