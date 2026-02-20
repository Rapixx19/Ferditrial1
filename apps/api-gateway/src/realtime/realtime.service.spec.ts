import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { RealtimeService } from './realtime.service.js';
import { RealtimeEventType } from './dto/realtime-events.dto.js';
import type {
  AppointmentEventPayload,
  MessageEventPayload,
  CallEventPayload,
  CustomerEventPayload,
  SyncCompletedEventPayload,
  HumanTakeoverEventPayload,
  HumanMessageEventPayload,
} from './dto/realtime-events.dto.js';

const createMockServer = () => {
  const mockEmit = jest.fn();
  const mockTo = jest.fn().mockReturnValue({ emit: mockEmit });
  const mockFetchSockets = jest.fn().mockResolvedValue([]);
  const mockIn = jest.fn().mockReturnValue({ fetchSockets: mockFetchSockets });

  return {
    to: mockTo,
    emit: mockEmit,
    in: mockIn,
    fetchSockets: mockFetchSockets,
    _mockEmit: mockEmit,
    _mockTo: mockTo,
    _mockFetchSockets: mockFetchSockets,
    _mockIn: mockIn,
  };
};

describe('RealtimeService', () => {
  let service: RealtimeService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [RealtimeService],
    }).compile();

    service = module.get<RealtimeService>(RealtimeService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('setServer', () => {
    it('should store the server instance', () => {
      const mockServer = createMockServer();

      service.setServer(mockServer as never);

      // Verify by calling a method that uses the server
      service.emitToTenant('tenant-1', 'test', {});
      expect(mockServer._mockTo).toHaveBeenCalled();
    });
  });

  describe('emitToTenant', () => {
    it('should emit event to tenant room', () => {
      const mockServer = createMockServer();
      service.setServer(mockServer as never);

      service.emitToTenant('tenant-123', 'test.event', { foo: 'bar' });

      expect(mockServer._mockTo).toHaveBeenCalledWith('tenant:tenant-123');
      expect(mockServer._mockEmit).toHaveBeenCalledWith(
        'test.event',
        expect.objectContaining({
          event: 'test.event',
          tenantId: 'tenant-123',
          data: { foo: 'bar' },
          timestamp: expect.any(String),
        }),
      );
    });

    it('should not emit when server is not set', () => {
      // No server set - should log warning and return silently
      expect(() => {
        service.emitToTenant('tenant-123', 'test.event', {});
      }).not.toThrow();
    });
  });

  describe('emitToUser', () => {
    it('should emit event to user room', () => {
      const mockServer = createMockServer();
      service.setServer(mockServer as never);

      service.emitToUser('user-456', 'test.event', { data: 'value' });

      expect(mockServer._mockTo).toHaveBeenCalledWith('user:user-456');
      expect(mockServer._mockEmit).toHaveBeenCalledWith(
        'test.event',
        expect.objectContaining({
          event: 'test.event',
          data: { data: 'value' },
        }),
      );
    });

    it('should not include tenantId for user events', () => {
      const mockServer = createMockServer();
      service.setServer(mockServer as never);

      service.emitToUser('user-456', 'test.event', {});

      const payload = mockServer._mockEmit.mock.calls[0][1];
      expect(payload.tenantId).toBeUndefined();
    });
  });

  describe('emitToRoom', () => {
    it('should emit event to custom room', () => {
      const mockServer = createMockServer();
      service.setServer(mockServer as never);

      service.emitToRoom('custom-room', 'test.event', { x: 1 });

      expect(mockServer._mockTo).toHaveBeenCalledWith('custom-room');
    });
  });

  describe('broadcast', () => {
    it('should broadcast to all clients', () => {
      const mockServer = createMockServer();
      service.setServer(mockServer as never);

      service.broadcast('system.event', { message: 'hello' });

      // broadcast uses server.emit directly (not server.to(...).emit)
      expect(mockServer.emit).toHaveBeenCalledWith(
        'system.event',
        expect.objectContaining({
          event: 'system.event',
          data: { message: 'hello' },
        }),
      );
    });

    it('should not broadcast when server is not set', () => {
      expect(() => {
        service.broadcast('event', {});
      }).not.toThrow();
    });
  });

  describe('convenience methods', () => {
    let mockServer: ReturnType<typeof createMockServer>;

    beforeEach(() => {
      mockServer = createMockServer();
      service.setServer(mockServer as never);
    });

    it('should emit appointment created event', () => {
      const appointment: AppointmentEventPayload = {
        id: 'apt-1',
        tenantId: 'tenant-1',
        customerId: 'cust-1',
        serviceId: 'svc-1',
        staffId: 'staff-1',
        locationId: 'loc-1',
        startTime: '2025-01-20T10:00:00Z',
        endTime: '2025-01-20T11:00:00Z',
        status: 'scheduled',
        notes: null,
      };

      service.emitAppointmentCreated('tenant-1', appointment);

      expect(mockServer._mockEmit).toHaveBeenCalledWith(
        RealtimeEventType.APPOINTMENT_CREATED,
        expect.objectContaining({
          data: appointment,
        }),
      );
    });

    it('should emit appointment updated event with changed fields', () => {
      const appointment: AppointmentEventPayload = {
        id: 'apt-1',
        tenantId: 'tenant-1',
        customerId: 'cust-1',
        serviceId: 'svc-1',
        staffId: 'staff-1',
        locationId: 'loc-1',
        startTime: '2025-01-20T10:00:00Z',
        endTime: '2025-01-20T11:00:00Z',
        status: 'confirmed',
        notes: null,
      };

      service.emitAppointmentUpdated('tenant-1', appointment, ['status']);

      expect(mockServer._mockEmit).toHaveBeenCalledWith(
        RealtimeEventType.APPOINTMENT_UPDATED,
        expect.objectContaining({
          data: expect.objectContaining({
            ...appointment,
            changedFields: ['status'],
          }),
        }),
      );
    });

    it('should emit appointment cancelled event', () => {
      service.emitAppointmentCancelled('tenant-1', 'apt-1', 'cust-1', 'Customer request');

      expect(mockServer._mockEmit).toHaveBeenCalledWith(
        RealtimeEventType.APPOINTMENT_CANCELLED,
        expect.objectContaining({
          data: expect.objectContaining({
            id: 'apt-1',
            customerId: 'cust-1',
            reason: 'Customer request',
          }),
        }),
      );
    });

    it('should emit message received event', () => {
      const message: MessageEventPayload = {
        id: 'msg-1',
        tenantId: 'tenant-1',
        customerId: 'cust-1',
        interactionId: 'int-1',
        channel: 'sms',
        direction: 'inbound',
        content: 'Hello',
        status: 'delivered',
        externalMessageId: 'ext-1',
      };

      service.emitMessageReceived('tenant-1', message);

      expect(mockServer._mockEmit).toHaveBeenCalledWith(
        RealtimeEventType.MESSAGE_RECEIVED,
        expect.objectContaining({ data: message }),
      );
    });

    it('should emit call started event', () => {
      const call: CallEventPayload = {
        id: 'call-1',
        tenantId: 'tenant-1',
        customerId: 'cust-1',
        interactionId: 'int-1',
        direction: 'inbound',
        status: 'ringing',
        phoneNumber: '+1234567890',
        externalCallId: 'ext-call-1',
      };

      service.emitCallStarted('tenant-1', call);

      expect(mockServer._mockEmit).toHaveBeenCalledWith(
        RealtimeEventType.CALL_STARTED,
        expect.objectContaining({ data: call }),
      );
    });

    it('should emit call ended event with duration', () => {
      const call: CallEventPayload & { durationSeconds: number } = {
        id: 'call-1',
        tenantId: 'tenant-1',
        customerId: 'cust-1',
        interactionId: 'int-1',
        direction: 'inbound',
        status: 'completed',
        phoneNumber: '+1234567890',
        externalCallId: 'ext-call-1',
        durationSeconds: 120,
      };

      service.emitCallEnded('tenant-1', call, 'customer-hangup');

      expect(mockServer._mockEmit).toHaveBeenCalledWith(
        RealtimeEventType.CALL_ENDED,
        expect.objectContaining({
          data: expect.objectContaining({
            durationSeconds: 120,
            endReason: 'customer-hangup',
          }),
        }),
      );
    });

    it('should emit customer updated event', () => {
      const customer: CustomerEventPayload = {
        id: 'cust-1',
        tenantId: 'tenant-1',
        name: 'John Doe',
        email: 'john@example.com',
        phone: '+1234567890',
      };

      service.emitCustomerUpdated('tenant-1', customer, ['name']);

      expect(mockServer._mockEmit).toHaveBeenCalledWith(
        RealtimeEventType.CUSTOMER_UPDATED,
        expect.objectContaining({
          data: expect.objectContaining({
            ...customer,
            changedFields: ['name'],
          }),
        }),
      );
    });

    it('should emit sync completed event', () => {
      const syncData: SyncCompletedEventPayload = {
        tenantId: 'tenant-1',
        syncType: 'crm',
        recordCount: 50,
        success: true,
      };

      service.emitSyncCompleted('tenant-1', syncData);

      expect(mockServer._mockEmit).toHaveBeenCalledWith(
        RealtimeEventType.SYNC_COMPLETED,
        expect.objectContaining({ data: syncData }),
      );
    });

    it('should emit human takeover initiated event', () => {
      const payload: HumanTakeoverEventPayload = {
        customerId: 'cust-1',
        customerName: 'John Doe',
        customerPhone: '+1234567890',
        agentId: 'agent-1',
        agentName: 'Jane Smith',
        reason: 'Complex issue',
      };

      service.emitHumanTakeoverInitiated('tenant-1', payload);

      expect(mockServer._mockEmit).toHaveBeenCalledWith(
        RealtimeEventType.HUMAN_TAKEOVER_INITIATED,
        expect.objectContaining({ data: payload }),
      );
    });

    it('should emit human takeover released event', () => {
      service.emitHumanTakeoverReleased('tenant-1', 'cust-1');

      expect(mockServer._mockEmit).toHaveBeenCalledWith(
        RealtimeEventType.HUMAN_TAKEOVER_RELEASED,
        expect.objectContaining({
          data: { customerId: 'cust-1' },
        }),
      );
    });

    it('should emit human message received event', () => {
      const payload: HumanMessageEventPayload = {
        customerId: 'cust-1',
        customerName: 'John',
        message: 'Hello from agent',
        direction: 'outbound',
        channel: 'sms',
        timestamp: '2025-01-20T10:00:00Z',
      };

      service.emitHumanMessageReceived('tenant-1', payload);

      expect(mockServer._mockEmit).toHaveBeenCalledWith(
        RealtimeEventType.HUMAN_MESSAGE_RECEIVED,
        expect.objectContaining({ data: payload }),
      );
    });
  });

  describe('getRoomSize', () => {
    it('should return 0 when server is not set', async () => {
      const result = await service.getRoomSize('tenant:123');

      expect(result).toBe(0);
    });

    it('should return count of sockets in room', async () => {
      const mockSockets = [{ id: 's1' }, { id: 's2' }, { id: 's3' }];
      const mockServer = createMockServer();
      mockServer._mockFetchSockets.mockResolvedValue(mockSockets);
      // Need to set up the in() chain for getRoomSize
      mockServer._mockIn.mockReturnValue({ fetchSockets: jest.fn().mockResolvedValue(mockSockets) });
      service.setServer(mockServer as never);

      const result = await service.getRoomSize('tenant:123');

      expect(result).toBe(3);
    });
  });

  describe('getTotalConnections', () => {
    it('should return 0 when server is not set', async () => {
      const result = await service.getTotalConnections();

      expect(result).toBe(0);
    });

    it('should return total connected sockets count', async () => {
      const mockSockets = [{ id: 's1' }, { id: 's2' }];
      const mockServer = createMockServer();
      mockServer.fetchSockets = jest.fn().mockResolvedValue(mockSockets);
      service.setServer(mockServer as never);

      const result = await service.getTotalConnections();

      expect(result).toBe(2);
    });
  });
});
