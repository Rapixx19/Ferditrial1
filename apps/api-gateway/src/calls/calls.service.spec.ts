import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { CallsService } from './calls.service';
import { PrismaService } from '../database/prisma.service';

// ============================================================================
// MOCK DATA
// ============================================================================

const mockTenantId = 'tenant-123';
const mockCustomerId = 'customer-123';
const mockCallId = 'call-123';

const mockCall = {
  id: mockCallId,
  tenantId: mockTenantId,
  customerId: mockCustomerId,
  interactionId: 'interaction-123',
  twilioCallSid: 'CA123456789',
  vapiCallId: 'vapi-call-123',
  phoneNumber: '+1234567890',
  direction: 'inbound',
  durationSeconds: 120,
  recordingUrl: 'https://example.com/recording.mp3',
  transcript: 'Hello, how can I help you?',
  intent: 'booking',
  sentiment: 'positive',
  confidenceScore: new Prisma.Decimal(0.95),
  outcome: 'completed',
  voiceProvider: 'vapi',
  vapiCost: new Prisma.Decimal(0.05),
  vapiSummary: 'Customer inquired about booking',
  vapiEndReason: 'customer-ended-call',
  createdAt: new Date('2024-01-15T10:00:00Z'),
};

const mockVapiDetails = {
  id: 'vapi-details-123',
  callId: mockCallId,
  vapiCallId: 'vapi-call-123',
  assistantId: 'assistant-123',
  transcript: [{ role: 'assistant', text: 'Hello!' }],
  messages: [{ role: 'assistant', content: 'Hello!' }],
  toolCalls: [{ name: 'book_appointment', args: {} }],
  analysis: { sentiment: 'positive', intent: 'booking' },
  cost: new Prisma.Decimal(0.05),
  endReason: 'customer-ended-call',
  summary: 'Customer booked an appointment',
  metadata: { custom: 'data' },
  createdAt: new Date('2024-01-15T10:00:00Z'),
};

const mockCallWithVapiDetails = {
  ...mockCall,
  vapiDetails: mockVapiDetails,
};

// ============================================================================
// TEST SUITE
// ============================================================================

// Mock type for Prisma
type MockPrismaService = {
  call: {
    findMany: jest.Mock;
    findFirst: jest.Mock;
    findUnique: jest.Mock;
    count: jest.Mock;
  };
};

describe('CallsService', () => {
  let service: CallsService;
  let prisma: MockPrismaService;

  beforeEach(async () => {
    const mockPrisma: MockPrismaService = {
      call: {
        findMany: jest.fn(),
        findFirst: jest.fn(),
        findUnique: jest.fn(),
        count: jest.fn(),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CallsService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<CallsService>(CallsService);
    prisma = module.get<PrismaService>(PrismaService) as unknown as MockPrismaService;
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // ==========================================================================
  // FIND ALL
  // ==========================================================================

  describe('findAll', () => {
    it('should return paginated calls', async () => {
      prisma.call.findMany.mockResolvedValue([mockCall]);
      prisma.call.count.mockResolvedValue(1);

      const result = await service.findAll(mockTenantId, 1, 20);

      expect(result.data).toHaveLength(1);
      expect(result.total).toBe(1);
      expect(result.page).toBe(1);
      expect(result.limit).toBe(20);
      expect(prisma.call.findMany).toHaveBeenCalledWith({
        where: { tenantId: mockTenantId },
        skip: 0,
        take: 20,
        orderBy: { createdAt: 'desc' },
      });
    });

    it('should calculate skip correctly for pagination', async () => {
      prisma.call.findMany.mockResolvedValue([]);
      prisma.call.count.mockResolvedValue(0);

      await service.findAll(mockTenantId, 3, 10);

      expect(prisma.call.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: 20,
          take: 10,
        }),
      );
    });

    it('should filter by customerId', async () => {
      prisma.call.findMany.mockResolvedValue([mockCall]);
      prisma.call.count.mockResolvedValue(1);

      await service.findAll(mockTenantId, 1, 20, mockCustomerId);

      expect(prisma.call.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ customerId: mockCustomerId }),
        }),
      );
    });

    it('should filter by direction', async () => {
      prisma.call.findMany.mockResolvedValue([mockCall]);
      prisma.call.count.mockResolvedValue(1);

      await service.findAll(mockTenantId, 1, 20, undefined, 'inbound');

      expect(prisma.call.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ direction: 'inbound' }),
        }),
      );
    });

    it('should filter by date range', async () => {
      prisma.call.findMany.mockResolvedValue([mockCall]);
      prisma.call.count.mockResolvedValue(1);

      await service.findAll(
        mockTenantId,
        1,
        20,
        undefined,
        undefined,
        '2024-01-01',
        '2024-01-31',
      );

      expect(prisma.call.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            createdAt: {
              gte: new Date('2024-01-01'),
              lte: new Date('2024-01-31'),
            },
          }),
        }),
      );
    });

    it('should filter by startDate only', async () => {
      prisma.call.findMany.mockResolvedValue([]);
      prisma.call.count.mockResolvedValue(0);

      await service.findAll(mockTenantId, 1, 20, undefined, undefined, '2024-01-01');

      expect(prisma.call.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            createdAt: { gte: new Date('2024-01-01') },
          }),
        }),
      );
    });

    it('should return empty data when no calls found', async () => {
      prisma.call.findMany.mockResolvedValue([]);
      prisma.call.count.mockResolvedValue(0);

      const result = await service.findAll(mockTenantId);

      expect(result.data).toHaveLength(0);
      expect(result.total).toBe(0);
    });

    it('should convert Decimal fields to numbers', async () => {
      prisma.call.findMany.mockResolvedValue([mockCall]);
      prisma.call.count.mockResolvedValue(1);

      const result = await service.findAll(mockTenantId);

      expect(result.data[0].confidenceScore).toBe(0.95);
      expect(result.data[0].vapiCost).toBe(0.05);
    });
  });

  // ==========================================================================
  // FIND ONE
  // ==========================================================================

  describe('findOne', () => {
    it('should return call with vapi details', async () => {
      prisma.call.findFirst.mockResolvedValue(mockCallWithVapiDetails);

      const result = await service.findOne(mockCallId, mockTenantId);

      expect(result.id).toBe(mockCallId);
      expect(result.vapiDetails).toBeDefined();
      expect(result.vapiDetails?.assistantId).toBe('assistant-123');
      expect(prisma.call.findFirst).toHaveBeenCalledWith({
        where: { id: mockCallId, tenantId: mockTenantId },
        include: { vapiDetails: true },
      });
    });

    it('should return call without vapi details', async () => {
      prisma.call.findFirst.mockResolvedValue({ ...mockCall, vapiDetails: null });

      const result = await service.findOne(mockCallId, mockTenantId);

      expect(result.id).toBe(mockCallId);
      expect(result.vapiDetails).toBeNull();
    });

    it('should throw NotFoundException when call not found', async () => {
      prisma.call.findFirst.mockResolvedValue(null);

      await expect(service.findOne('invalid-id', mockTenantId)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should enforce tenant isolation', async () => {
      prisma.call.findFirst.mockResolvedValue(null);

      await expect(service.findOne(mockCallId, 'other-tenant')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ==========================================================================
  // FIND BY TWILIO SID
  // ==========================================================================

  describe('findByTwilioSid', () => {
    it('should return call by Twilio SID', async () => {
      prisma.call.findUnique.mockResolvedValue(mockCall);

      const result = await service.findByTwilioSid('CA123456789');

      expect(result).toBeDefined();
      expect(result?.twilioCallSid).toBe('CA123456789');
      expect(prisma.call.findUnique).toHaveBeenCalledWith({
        where: { twilioCallSid: 'CA123456789' },
      });
    });

    it('should return null when not found', async () => {
      prisma.call.findUnique.mockResolvedValue(null);

      const result = await service.findByTwilioSid('invalid-sid');

      expect(result).toBeNull();
    });
  });

  // ==========================================================================
  // FIND BY VAPI CALL ID
  // ==========================================================================

  describe('findByVapiCallId', () => {
    it('should return call by VAPI call ID', async () => {
      prisma.call.findUnique.mockResolvedValue(mockCall);

      const result = await service.findByVapiCallId('vapi-call-123');

      expect(result).toBeDefined();
      expect(result?.vapiCallId).toBe('vapi-call-123');
      expect(prisma.call.findUnique).toHaveBeenCalledWith({
        where: { vapiCallId: 'vapi-call-123' },
      });
    });

    it('should return null when not found', async () => {
      prisma.call.findUnique.mockResolvedValue(null);

      const result = await service.findByVapiCallId('invalid-vapi-id');

      expect(result).toBeNull();
    });
  });

  // ==========================================================================
  // FIND BY CUSTOMER
  // ==========================================================================

  describe('findByCustomer', () => {
    it('should return paginated calls for customer', async () => {
      prisma.call.findMany.mockResolvedValue([mockCall]);
      prisma.call.count.mockResolvedValue(1);

      const result = await service.findByCustomer(mockTenantId, mockCustomerId, 1, 20);

      expect(result.data).toHaveLength(1);
      expect(result.total).toBe(1);
      expect(prisma.call.findMany).toHaveBeenCalledWith({
        where: { tenantId: mockTenantId, customerId: mockCustomerId },
        skip: 0,
        take: 20,
        orderBy: { createdAt: 'desc' },
      });
    });

    it('should return empty when customer has no calls', async () => {
      prisma.call.findMany.mockResolvedValue([]);
      prisma.call.count.mockResolvedValue(0);

      const result = await service.findByCustomer(mockTenantId, 'no-calls-customer');

      expect(result.data).toHaveLength(0);
      expect(result.total).toBe(0);
    });
  });

  // ==========================================================================
  // GET STATS
  // ==========================================================================

  describe('getStats', () => {
    it('should calculate call statistics', async () => {
      const calls = [
        { direction: 'inbound', durationSeconds: 120, outcome: 'completed', intent: 'booking', vapiCost: new Prisma.Decimal(0.05) },
        { direction: 'inbound', durationSeconds: 60, outcome: 'completed', intent: 'inquiry', vapiCost: new Prisma.Decimal(0.03) },
        { direction: 'outbound', durationSeconds: 180, outcome: 'missed', intent: 'booking', vapiCost: new Prisma.Decimal(0.07) },
      ];
      prisma.call.findMany.mockResolvedValue(calls);
      prisma.call.count.mockResolvedValue(3);

      const result = await service.getStats(mockTenantId);

      expect(result.totalCalls).toBe(3);
      expect(result.totalDurationSeconds).toBe(360);
      expect(result.averageDurationSeconds).toBe(120);
      expect(result.callsByDirection.inbound).toBe(2);
      expect(result.callsByDirection.outbound).toBe(1);
      expect(result.callsByOutcome.completed).toBe(2);
      expect(result.callsByOutcome.missed).toBe(1);
      expect(result.callsByIntent.booking).toBe(2);
      expect(result.callsByIntent.inquiry).toBe(1);
      expect(result.totalCost).toBe(0.15);
    });

    it('should handle zero calls', async () => {
      prisma.call.findMany.mockResolvedValue([]);
      prisma.call.count.mockResolvedValue(0);

      const result = await service.getStats(mockTenantId);

      expect(result.totalCalls).toBe(0);
      expect(result.totalDurationSeconds).toBe(0);
      expect(result.averageDurationSeconds).toBe(0);
      expect(result.callsByDirection.inbound).toBe(0);
      expect(result.callsByDirection.outbound).toBe(0);
      expect(result.totalCost).toBe(0);
    });

    it('should handle null duration and cost values', async () => {
      const calls = [
        { direction: 'inbound', durationSeconds: null, outcome: null, intent: null, vapiCost: null },
      ];
      prisma.call.findMany.mockResolvedValue(calls);
      prisma.call.count.mockResolvedValue(1);

      const result = await service.getStats(mockTenantId);

      expect(result.totalDurationSeconds).toBe(0);
      expect(result.totalCost).toBe(0);
      expect(result.callsByOutcome).toEqual({});
      expect(result.callsByIntent).toEqual({});
    });

    it('should filter by date range', async () => {
      prisma.call.findMany.mockResolvedValue([]);
      prisma.call.count.mockResolvedValue(0);

      await service.getStats(mockTenantId, '2024-01-01', '2024-01-31');

      expect(prisma.call.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            createdAt: {
              gte: new Date('2024-01-01'),
              lte: new Date('2024-01-31'),
            },
          }),
        }),
      );
    });

    it('should round cost to 2 decimal places', async () => {
      const calls = [
        { direction: 'inbound', durationSeconds: 60, outcome: null, intent: null, vapiCost: new Prisma.Decimal(0.123456) },
      ];
      prisma.call.findMany.mockResolvedValue(calls);
      prisma.call.count.mockResolvedValue(1);

      const result = await service.getStats(mockTenantId);

      expect(result.totalCost).toBe(0.12);
    });
  });

  // ==========================================================================
  // GET VAPI DETAILS
  // ==========================================================================

  describe('getVapiDetails', () => {
    it('should return VAPI details for call', async () => {
      prisma.call.findFirst.mockResolvedValue(mockCallWithVapiDetails);

      const result = await service.getVapiDetails(mockCallId, mockTenantId);

      expect(result.id).toBe('vapi-details-123');
      expect(result.assistantId).toBe('assistant-123');
      expect(result.transcript).toEqual([{ role: 'assistant', text: 'Hello!' }]);
      expect(result.cost).toBe(0.05);
    });

    it('should throw NotFoundException when call not found', async () => {
      prisma.call.findFirst.mockResolvedValue(null);

      await expect(service.getVapiDetails('invalid-id', mockTenantId)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw NotFoundException when VAPI details not found', async () => {
      prisma.call.findFirst.mockResolvedValue({ ...mockCall, vapiDetails: null });

      await expect(service.getVapiDetails(mockCallId, mockTenantId)).rejects.toThrow(
        new NotFoundException('Vapi details not found for this call'),
      );
    });
  });

  // ==========================================================================
  // GET TRANSCRIPT
  // ==========================================================================

  describe('getTranscript', () => {
    it('should return transcript array', async () => {
      prisma.call.findFirst.mockResolvedValue(mockCallWithVapiDetails);

      const result = await service.getTranscript(mockCallId, mockTenantId);

      expect(result).toEqual([{ role: 'assistant', text: 'Hello!' }]);
    });

    it('should throw NotFoundException when call not found', async () => {
      prisma.call.findFirst.mockResolvedValue(null);

      await expect(service.getTranscript('invalid-id', mockTenantId)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw NotFoundException when VAPI details not found', async () => {
      prisma.call.findFirst.mockResolvedValue({ ...mockCall, vapiDetails: null });

      await expect(service.getTranscript(mockCallId, mockTenantId)).rejects.toThrow(
        new NotFoundException('Vapi details not found for this call'),
      );
    });
  });

  // ==========================================================================
  // GET TOOL CALLS
  // ==========================================================================

  describe('getToolCalls', () => {
    it('should return tool calls array', async () => {
      prisma.call.findFirst.mockResolvedValue(mockCallWithVapiDetails);

      const result = await service.getToolCalls(mockCallId, mockTenantId);

      expect(result).toEqual([{ name: 'book_appointment', args: {} }]);
    });

    it('should throw NotFoundException when call not found', async () => {
      prisma.call.findFirst.mockResolvedValue(null);

      await expect(service.getToolCalls('invalid-id', mockTenantId)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw NotFoundException when VAPI details not found', async () => {
      prisma.call.findFirst.mockResolvedValue({ ...mockCall, vapiDetails: null });

      await expect(service.getToolCalls(mockCallId, mockTenantId)).rejects.toThrow(
        new NotFoundException('Vapi details not found for this call'),
      );
    });
  });

  // ==========================================================================
  // GET ANALYSIS
  // ==========================================================================

  describe('getAnalysis', () => {
    it('should return analysis object', async () => {
      prisma.call.findFirst.mockResolvedValue(mockCallWithVapiDetails);

      const result = await service.getAnalysis(mockCallId, mockTenantId);

      expect(result).toEqual({ sentiment: 'positive', intent: 'booking' });
    });

    it('should throw NotFoundException when call not found', async () => {
      prisma.call.findFirst.mockResolvedValue(null);

      await expect(service.getAnalysis('invalid-id', mockTenantId)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw NotFoundException when VAPI details not found', async () => {
      prisma.call.findFirst.mockResolvedValue({ ...mockCall, vapiDetails: null });

      await expect(service.getAnalysis(mockCallId, mockTenantId)).rejects.toThrow(
        new NotFoundException('Vapi details not found for this call'),
      );
    });
  });
});
