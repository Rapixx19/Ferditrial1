import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import {
  NotificationsService,
  NotificationEvent,
  NewConversationData,
  MessageReceivedData,
  EscalationData,
  TakeoverData,
  ReleasedData,
  AppointmentData,
  AppointmentChanges,
  LeadData,
} from './notifications.service.js';
import { NotificationsGateway } from './notifications.gateway.js';

describe('NotificationsService', () => {
  let service: NotificationsService;
  let mockGateway: Record<string, jest.Mock>;

  beforeEach(async () => {
    mockGateway = {
      emitToTenant: jest.fn(),
      emitToUser: jest.fn(),
      emitToAll: jest.fn(),
      getConnectedClientsCount: jest.fn().mockReturnValue(5),
      getTenantClientsCount: jest.fn().mockResolvedValue(3),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        NotificationsService,
        { provide: NotificationsGateway, useValue: mockGateway },
      ],
    }).compile();

    service = module.get<NotificationsService>(NotificationsService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // ===========================================================================
  // Conversation Notifications
  // ===========================================================================

  describe('notifyNewConversation', () => {
    it('should emit conversation.new event to tenant room', () => {
      const data: NewConversationData = {
        customerId: 'customer-1',
        customerPhone: '+15551234567',
        channel: 'sms',
        conversationId: 'conv-1',
      };

      service.notifyNewConversation('tenant-123', data);

      expect(mockGateway.emitToTenant).toHaveBeenCalledWith(
        'tenant-123',
        NotificationEvent.CONVERSATION_NEW,
        data,
      );
    });

    it('should work without optional conversationId', () => {
      const data: NewConversationData = {
        customerId: 'customer-1',
        customerPhone: '+15551234567',
        channel: 'whatsapp',
      };

      service.notifyNewConversation('tenant-456', data);

      expect(mockGateway.emitToTenant).toHaveBeenCalledWith(
        'tenant-456',
        NotificationEvent.CONVERSATION_NEW,
        data,
      );
    });
  });

  describe('notifyMessageReceived', () => {
    it('should emit conversation.message event for inbound message', () => {
      const data: MessageReceivedData = {
        customerId: 'customer-1',
        message: 'Hello, I need help',
        direction: 'inbound',
        conversationId: 'conv-1',
        messageId: 'msg-1',
      };

      service.notifyMessageReceived('tenant-123', data);

      expect(mockGateway.emitToTenant).toHaveBeenCalledWith(
        'tenant-123',
        NotificationEvent.CONVERSATION_MESSAGE,
        data,
      );
    });

    it('should emit conversation.message event for outbound message', () => {
      const data: MessageReceivedData = {
        customerId: 'customer-1',
        message: 'Here is your appointment confirmation',
        direction: 'outbound',
      };

      service.notifyMessageReceived('tenant-123', data);

      expect(mockGateway.emitToTenant).toHaveBeenCalledWith(
        'tenant-123',
        NotificationEvent.CONVERSATION_MESSAGE,
        data,
      );
    });
  });

  describe('notifyEscalation', () => {
    it('should emit conversation.escalated event', () => {
      const data: EscalationData = {
        customerId: 'customer-1',
        reason: 'Customer frustrated with billing',
        sentiment: 'frustrated',
        conversationId: 'conv-1',
      };

      service.notifyEscalation('tenant-123', data);

      expect(mockGateway.emitToTenant).toHaveBeenCalledWith(
        'tenant-123',
        NotificationEvent.CONVERSATION_ESCALATED,
        data,
      );
    });

    it('should emit escalation without optional sentiment', () => {
      const data: EscalationData = {
        customerId: 'customer-1',
        reason: 'Customer requested human agent',
      };

      service.notifyEscalation('tenant-123', data);

      expect(mockGateway.emitToTenant).toHaveBeenCalledWith(
        'tenant-123',
        NotificationEvent.CONVERSATION_ESCALATED,
        data,
      );
    });
  });

  describe('notifyTakeover', () => {
    it('should emit conversation.takeover event', () => {
      const data: TakeoverData = {
        customerId: 'customer-1',
        agentId: 'agent-1',
        agentName: 'Sarah Johnson',
        conversationId: 'conv-1',
      };

      service.notifyTakeover('tenant-123', data);

      expect(mockGateway.emitToTenant).toHaveBeenCalledWith(
        'tenant-123',
        NotificationEvent.CONVERSATION_TAKEOVER,
        data,
      );
    });
  });

  describe('notifyReleased', () => {
    it('should emit conversation.released event', () => {
      const data: ReleasedData = {
        customerId: 'customer-1',
        conversationId: 'conv-1',
      };

      service.notifyReleased('tenant-123', data);

      expect(mockGateway.emitToTenant).toHaveBeenCalledWith(
        'tenant-123',
        NotificationEvent.CONVERSATION_RELEASED,
        data,
      );
    });
  });

  // ===========================================================================
  // Appointment Notifications
  // ===========================================================================

  describe('notifyAppointmentCreated', () => {
    const appointment: AppointmentData = {
      id: 'appt-1',
      customerId: 'customer-1',
      customerName: 'Jane Doe',
      customerPhone: '+15551234567',
      serviceName: 'Teeth Cleaning',
      staffId: 'staff-1',
      staffName: 'Dr. Smith',
      startTime: '2026-01-27T14:00:00Z',
      endTime: '2026-01-27T15:00:00Z',
      status: 'scheduled',
    };

    it('should emit appointment.created event with appointment data', () => {
      service.notifyAppointmentCreated('tenant-123', appointment);

      expect(mockGateway.emitToTenant).toHaveBeenCalledWith(
        'tenant-123',
        NotificationEvent.APPOINTMENT_CREATED,
        { appointment },
      );
    });
  });

  describe('notifyAppointmentUpdated', () => {
    const appointment: AppointmentData = {
      id: 'appt-1',
      serviceName: 'Root Canal',
      startTime: '2026-01-28T10:00:00Z',
    };

    it('should emit appointment.updated event with changes', () => {
      const changes: AppointmentChanges[] = [
        { field: 'startTime', oldValue: '2026-01-27T14:00:00Z', newValue: '2026-01-28T10:00:00Z' },
        { field: 'serviceName', oldValue: 'Teeth Cleaning', newValue: 'Root Canal' },
      ];

      service.notifyAppointmentUpdated('tenant-123', appointment, changes);

      expect(mockGateway.emitToTenant).toHaveBeenCalledWith(
        'tenant-123',
        NotificationEvent.APPOINTMENT_UPDATED,
        { appointment, changes },
      );
    });
  });

  describe('notifyAppointmentCancelled', () => {
    const appointment: AppointmentData = {
      id: 'appt-1',
      serviceName: 'Teeth Cleaning',
      startTime: '2026-01-27T14:00:00Z',
      status: 'cancelled',
    };

    it('should emit appointment.cancelled event with reason', () => {
      service.notifyAppointmentCancelled('tenant-123', appointment, 'Customer requested cancellation');

      expect(mockGateway.emitToTenant).toHaveBeenCalledWith(
        'tenant-123',
        NotificationEvent.APPOINTMENT_CANCELLED,
        { appointment, reason: 'Customer requested cancellation' },
      );
    });

    it('should emit appointment.cancelled event without reason', () => {
      service.notifyAppointmentCancelled('tenant-123', appointment);

      expect(mockGateway.emitToTenant).toHaveBeenCalledWith(
        'tenant-123',
        NotificationEvent.APPOINTMENT_CANCELLED,
        { appointment, reason: undefined },
      );
    });
  });

  // ===========================================================================
  // Lead Notifications
  // ===========================================================================

  describe('notifyNewLead', () => {
    const lead: LeadData = {
      id: 'lead-1',
      name: 'Bob Smith',
      phone: '+15559876543',
      email: 'bob@example.com',
      source: 'phone_call',
      status: 'new',
      notes: 'Interested in dental services',
    };

    it('should emit lead.new event', () => {
      service.notifyNewLead('tenant-123', lead);

      expect(mockGateway.emitToTenant).toHaveBeenCalledWith(
        'tenant-123',
        NotificationEvent.LEAD_NEW,
        { lead },
      );
    });
  });

  describe('notifyLeadUpdated', () => {
    const lead: LeadData = {
      id: 'lead-1',
      name: 'Bob Smith',
      status: 'qualified',
    };

    it('should emit lead.updated event', () => {
      service.notifyLeadUpdated('tenant-123', lead);

      expect(mockGateway.emitToTenant).toHaveBeenCalledWith(
        'tenant-123',
        NotificationEvent.LEAD_UPDATED,
        { lead },
      );
    });
  });

  // ===========================================================================
  // Generic / Utility Methods
  // ===========================================================================

  describe('emitToTenant', () => {
    it('should forward custom events to the gateway', () => {
      const customData = { action: 'custom_action', payload: { key: 'value' } };

      service.emitToTenant('tenant-123', 'custom.event', customData);

      expect(mockGateway.emitToTenant).toHaveBeenCalledWith(
        'tenant-123',
        'custom.event',
        customData,
      );
    });
  });

  describe('emitToUser', () => {
    it('should forward user-specific events to the gateway', () => {
      const userData = { notification: 'You have a new message' };

      service.emitToUser('user-001', 'user.notification', userData);

      expect(mockGateway.emitToUser).toHaveBeenCalledWith(
        'user-001',
        'user.notification',
        userData,
      );
    });
  });

  describe('getConnectedClientsCount', () => {
    it('should return the count from the gateway', () => {
      const count = service.getConnectedClientsCount();

      expect(count).toBe(5);
      expect(mockGateway.getConnectedClientsCount).toHaveBeenCalled();
    });
  });

  describe('getTenantClientsCount', () => {
    it('should return the tenant-specific count from the gateway', async () => {
      const count = await service.getTenantClientsCount('tenant-123');

      expect(count).toBe(3);
      expect(mockGateway.getTenantClientsCount).toHaveBeenCalledWith('tenant-123');
    });
  });

  // ===========================================================================
  // NotificationEvent enum values
  // ===========================================================================

  describe('NotificationEvent enum', () => {
    it('should have correct event string values', () => {
      expect(NotificationEvent.CONVERSATION_NEW).toBe('conversation.new');
      expect(NotificationEvent.CONVERSATION_MESSAGE).toBe('conversation.message');
      expect(NotificationEvent.CONVERSATION_ESCALATED).toBe('conversation.escalated');
      expect(NotificationEvent.CONVERSATION_TAKEOVER).toBe('conversation.takeover');
      expect(NotificationEvent.CONVERSATION_RELEASED).toBe('conversation.released');
      expect(NotificationEvent.APPOINTMENT_CREATED).toBe('appointment.created');
      expect(NotificationEvent.APPOINTMENT_UPDATED).toBe('appointment.updated');
      expect(NotificationEvent.APPOINTMENT_CANCELLED).toBe('appointment.cancelled');
      expect(NotificationEvent.LEAD_NEW).toBe('lead.new');
      expect(NotificationEvent.LEAD_UPDATED).toBe('lead.updated');
    });
  });
});
