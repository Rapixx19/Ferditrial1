import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { RecurringAppointmentsService } from './recurring-appointments.service';
import { PrismaService } from '../database/prisma.service';
import { RealtimeService } from '../realtime/realtime.service';

// ============================================================================
// MOCK DATA
// ============================================================================

const mockTenantId = 'tenant-123';
const mockLocationId = 'location-123';
const mockCustomerId = 'customer-123';
const mockServiceId = 'service-123';
const mockStaffId = 'staff-123';
const mockGroupId = 'group-123';

const mockTenant = {
  id: mockTenantId,
  name: 'Test Salon',
  settings: { timezone: 'America/New_York' },
};

const mockLocation = {
  id: mockLocationId,
  tenantId: mockTenantId,
  name: 'Main Location',
  timezone: 'America/Los_Angeles',
};

const createMockAppointment = (overrides: Partial<{
  id: string;
  startTime: Date;
  endTime: Date;
  status: string;
  metadata: Record<string, unknown>;
}> = {}) => ({
  id: overrides.id || 'appointment-123',
  tenantId: mockTenantId,
  locationId: mockLocationId,
  customerId: mockCustomerId,
  serviceId: mockServiceId,
  staffId: mockStaffId,
  startTime: overrides.startTime || new Date('2024-01-15T10:00:00Z'),
  endTime: overrides.endTime || new Date('2024-01-15T11:00:00Z'),
  status: overrides.status || 'scheduled',
  confirmationStatus: null,
  reminderSent: false,
  reminderSentAt: null,
  notes: 'Test appointment',
  price: new Prisma.Decimal(50),
  metadata: overrides.metadata || {
    timezone: 'America/New_York',
    recurring: {
      groupId: mockGroupId,
      seriesName: 'Weekly Haircut',
      recurrenceFrequency: 'weekly',
      occurrenceIndex: 0,
      totalOccurrences: 4,
    },
  },
  createdAt: new Date('2024-01-01T00:00:00Z'),
  updatedAt: new Date('2024-01-15T10:00:00Z'),
  deletedAt: null,
});

// ============================================================================
// TEST SUITE
// ============================================================================

// Type for our mock Prisma service
type MockPrismaService = {
  tenant: {
    findUnique: jest.Mock;
  };
  location: {
    findUnique: jest.Mock;
  };
  appointment: {
    create: jest.Mock;
    findMany: jest.Mock;
    findFirst: jest.Mock;
    count: jest.Mock;
    update: jest.Mock;
    updateMany: jest.Mock;
  };
};

type MockRealtimeService = {
  emitAppointmentCreated: jest.Mock;
  emitAppointmentCancelled: jest.Mock;
  emitToTenant: jest.Mock;
};

describe('RecurringAppointmentsService', () => {
  let service: RecurringAppointmentsService;
  let prisma: MockPrismaService;
  let realtimeService: MockRealtimeService;

  beforeEach(async () => {
    const mockPrisma: MockPrismaService = {
      tenant: {
        findUnique: jest.fn(),
      },
      location: {
        findUnique: jest.fn(),
      },
      appointment: {
        create: jest.fn(),
        findMany: jest.fn(),
        findFirst: jest.fn(),
        count: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
    };

    const mockRealtimeService: MockRealtimeService = {
      emitAppointmentCreated: jest.fn(),
      emitAppointmentCancelled: jest.fn(),
      emitToTenant: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RecurringAppointmentsService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: RealtimeService, useValue: mockRealtimeService },
      ],
    }).compile();

    service = module.get<RecurringAppointmentsService>(RecurringAppointmentsService);
    prisma = module.get<PrismaService>(PrismaService) as unknown as MockPrismaService;
    realtimeService = module.get<RealtimeService>(RealtimeService) as unknown as MockRealtimeService;
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // ==========================================================================
  // CREATE RECURRING SERIES
  // ==========================================================================

  describe('createRecurringSeries', () => {
    const baseDto = {
      tenantId: mockTenantId,
      locationId: mockLocationId,
      customerId: mockCustomerId,
      serviceId: mockServiceId,
      staffId: mockStaffId,
      startTime: '2024-01-15T10:00:00Z',
      endTime: '2024-01-15T11:00:00Z',
      recurrenceFrequency: 'weekly' as const,
      occurrenceCount: 4,
      timesAreUtc: true,
    };

    it('should create a weekly recurring series', async () => {
      prisma.tenant.findUnique.mockResolvedValue(mockTenant);
      prisma.location.findUnique.mockResolvedValue(mockLocation);

      const appointments = [
        createMockAppointment({ id: 'apt-1', startTime: new Date('2024-01-15T10:00:00Z') }),
        createMockAppointment({ id: 'apt-2', startTime: new Date('2024-01-22T10:00:00Z') }),
        createMockAppointment({ id: 'apt-3', startTime: new Date('2024-01-29T10:00:00Z') }),
        createMockAppointment({ id: 'apt-4', startTime: new Date('2024-02-05T10:00:00Z') }),
      ];

      let createCallCount = 0;
      prisma.appointment.create.mockImplementation(async () => {
        return appointments[createCallCount++];
      });

      const result = await service.createRecurringSeries(baseDto);

      expect(result.appointments).toHaveLength(4);
      expect(result.totalCreated).toBe(4);
      expect(result.recurrenceFrequency).toBe('weekly');
      expect(prisma.appointment.create).toHaveBeenCalledTimes(4);
      expect(realtimeService.emitAppointmentCreated).toHaveBeenCalledTimes(4);
      expect(realtimeService.emitToTenant).toHaveBeenCalledWith(
        mockTenantId,
        'appointment.series.created',
        expect.objectContaining({
          recurrenceFrequency: 'weekly',
          totalCreated: 4,
        }),
      );
    });

    it('should throw NotFoundException when tenant not found', async () => {
      prisma.tenant.findUnique.mockResolvedValue(null);

      await expect(service.createRecurringSeries(baseDto)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw BadRequestException when no end condition specified', async () => {
      prisma.tenant.findUnique.mockResolvedValue(mockTenant);
      prisma.location.findUnique.mockResolvedValue(mockLocation);

      const dtoWithoutEnd = {
        ...baseDto,
        occurrenceCount: undefined,
        recurrenceEndDate: undefined,
      };

      await expect(service.createRecurringSeries(dtoWithoutEnd)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should throw BadRequestException for invalid timezone', async () => {
      prisma.tenant.findUnique.mockResolvedValue(mockTenant);
      prisma.location.findUnique.mockResolvedValue(mockLocation);

      const dtoWithInvalidTz = {
        ...baseDto,
        timezone: 'Invalid/Timezone',
      };

      await expect(service.createRecurringSeries(dtoWithInvalidTz)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should create daily recurring series', async () => {
      prisma.tenant.findUnique.mockResolvedValue(mockTenant);
      prisma.location.findUnique.mockResolvedValue(mockLocation);

      const dailyDto = { ...baseDto, recurrenceFrequency: 'daily' as const, occurrenceCount: 7 };

      const appointments = Array.from({ length: 7 }, (_, i) =>
        createMockAppointment({
          id: `apt-${i}`,
          startTime: new Date(Date.UTC(2024, 0, 15 + i, 10, 0, 0)),
        }),
      );

      let createCallCount = 0;
      prisma.appointment.create.mockImplementation(async () => appointments[createCallCount++]);

      const result = await service.createRecurringSeries(dailyDto);

      expect(result.appointments).toHaveLength(7);
      expect(result.recurrenceFrequency).toBe('daily');
    });

    it('should create biweekly recurring series', async () => {
      prisma.tenant.findUnique.mockResolvedValue(mockTenant);
      prisma.location.findUnique.mockResolvedValue(mockLocation);

      const biweeklyDto = { ...baseDto, recurrenceFrequency: 'biweekly' as const, occurrenceCount: 4 };

      const appointments = [
        createMockAppointment({ id: 'apt-1', startTime: new Date('2024-01-15T10:00:00Z') }),
        createMockAppointment({ id: 'apt-2', startTime: new Date('2024-01-29T10:00:00Z') }),
        createMockAppointment({ id: 'apt-3', startTime: new Date('2024-02-12T10:00:00Z') }),
        createMockAppointment({ id: 'apt-4', startTime: new Date('2024-02-26T10:00:00Z') }),
      ];

      let createCallCount = 0;
      prisma.appointment.create.mockImplementation(async () => appointments[createCallCount++]);

      const result = await service.createRecurringSeries(biweeklyDto);

      expect(result.appointments).toHaveLength(4);
      expect(result.recurrenceFrequency).toBe('biweekly');
    });

    it('should create monthly recurring series', async () => {
      prisma.tenant.findUnique.mockResolvedValue(mockTenant);
      prisma.location.findUnique.mockResolvedValue(mockLocation);

      const monthlyDto = { ...baseDto, recurrenceFrequency: 'monthly' as const, occurrenceCount: 3 };

      const appointments = [
        createMockAppointment({ id: 'apt-1', startTime: new Date('2024-01-15T10:00:00Z') }),
        createMockAppointment({ id: 'apt-2', startTime: new Date('2024-02-15T10:00:00Z') }),
        createMockAppointment({ id: 'apt-3', startTime: new Date('2024-03-15T10:00:00Z') }),
      ];

      let createCallCount = 0;
      prisma.appointment.create.mockImplementation(async () => appointments[createCallCount++]);

      const result = await service.createRecurringSeries(monthlyDto);

      expect(result.appointments).toHaveLength(3);
      expect(result.recurrenceFrequency).toBe('monthly');
    });

    it('should limit series to 52 occurrences maximum', async () => {
      prisma.tenant.findUnique.mockResolvedValue(mockTenant);
      prisma.location.findUnique.mockResolvedValue(mockLocation);

      const manyOccurrencesDto = { ...baseDto, occurrenceCount: 100 };

      // Create 52 mock appointments
      const appointments = Array.from({ length: 52 }, (_, i) =>
        createMockAppointment({ id: `apt-${i}` }),
      );

      let createCallCount = 0;
      prisma.appointment.create.mockImplementation(async () => appointments[createCallCount++]);

      const result = await service.createRecurringSeries(manyOccurrencesDto);

      expect(result.appointments).toHaveLength(52);
      expect(prisma.appointment.create).toHaveBeenCalledTimes(52);
    });

    it('should stop at recurrenceEndDate', async () => {
      prisma.tenant.findUnique.mockResolvedValue(mockTenant);
      prisma.location.findUnique.mockResolvedValue(mockLocation);

      const endDateDto = {
        ...baseDto,
        occurrenceCount: undefined,
        recurrenceEndDate: '2024-01-29T00:00:00Z',
      };

      const appointments = [
        createMockAppointment({ id: 'apt-1', startTime: new Date('2024-01-15T10:00:00Z') }),
        createMockAppointment({ id: 'apt-2', startTime: new Date('2024-01-22T10:00:00Z') }),
      ];

      let createCallCount = 0;
      prisma.appointment.create.mockImplementation(async () => appointments[createCallCount++]);

      const result = await service.createRecurringSeries(endDateDto);

      expect(result.appointments).toHaveLength(2);
    });

    it('should handle partial batch creation failures', async () => {
      prisma.tenant.findUnique.mockResolvedValue(mockTenant);
      prisma.location.findUnique.mockResolvedValue(mockLocation);

      let createCallCount = 0;
      prisma.appointment.create.mockImplementation(async () => {
        createCallCount++;
        if (createCallCount === 3) {
          throw new Error('Database constraint violation');
        }
        return createMockAppointment({ id: `apt-${createCallCount}` });
      });

      const result = await service.createRecurringSeries(baseDto);

      expect(result.appointments).toHaveLength(3);
      expect(result.totalCreated).toBe(3);
    });

    it('should throw when all creations fail', async () => {
      prisma.tenant.findUnique.mockResolvedValue(mockTenant);
      prisma.location.findUnique.mockResolvedValue(mockLocation);
      prisma.appointment.create.mockRejectedValue(new Error('All creations fail'));

      await expect(service.createRecurringSeries(baseDto)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should use location timezone when not explicitly provided', async () => {
      prisma.tenant.findUnique.mockResolvedValue(mockTenant);
      prisma.location.findUnique.mockResolvedValue(mockLocation);

      const dtoWithoutTz = { ...baseDto, timezone: undefined, timesAreUtc: false };

      let createCallCount = 0;
      const appointments = Array.from({ length: 4 }, (_, i) =>
        createMockAppointment({ id: `apt-${i}` }),
      );
      prisma.appointment.create.mockImplementation(async () => appointments[createCallCount++]);

      await service.createRecurringSeries(dtoWithoutTz);

      expect(prisma.location.findUnique).toHaveBeenCalledWith({
        where: { id: mockLocationId },
        select: { timezone: true },
      });
    });
  });

  // ==========================================================================
  // GET SERIES APPOINTMENTS
  // ==========================================================================

  describe('getSeriesAppointments', () => {
    it('should return paginated series appointments', async () => {
      const appointments = [
        createMockAppointment({ id: 'apt-1', startTime: new Date('2024-01-15T10:00:00Z') }),
        createMockAppointment({ id: 'apt-2', startTime: new Date('2024-01-22T10:00:00Z') }),
      ];

      prisma.appointment.findMany
        .mockResolvedValueOnce(appointments)  // For paginated results
        .mockResolvedValueOnce(appointments); // For all appointments (stats)
      prisma.appointment.count.mockResolvedValue(4);

      const result = await service.getSeriesAppointments(mockGroupId, mockTenantId, 1, 20);

      expect(result.groupId).toBe(mockGroupId);
      expect(result.appointments).toHaveLength(2);
      expect(result.total).toBe(4);
      expect(result.page).toBe(1);
      expect(result.limit).toBe(20);
      expect(result.seriesInfo.activeCount).toBeDefined();
      expect(result.seriesInfo.cancelledCount).toBeDefined();
    });

    it('should throw NotFoundException when series not found', async () => {
      prisma.appointment.findMany.mockResolvedValue([]);

      await expect(
        service.getSeriesAppointments('invalid-group', mockTenantId),
      ).rejects.toThrow(NotFoundException);
    });

    it('should calculate series statistics correctly', async () => {
      const appointments = [
        createMockAppointment({ id: 'apt-1', status: 'scheduled' }),
        createMockAppointment({ id: 'apt-2', status: 'completed' }),
        createMockAppointment({ id: 'apt-3', status: 'cancelled' }),
        createMockAppointment({ id: 'apt-4', status: 'no_show' }),
      ];

      prisma.appointment.findMany
        .mockResolvedValueOnce(appointments)
        .mockResolvedValueOnce(appointments);
      prisma.appointment.count.mockResolvedValue(4);

      const result = await service.getSeriesAppointments(mockGroupId, mockTenantId);

      expect(result.seriesInfo.activeCount).toBe(2); // scheduled + completed
      expect(result.seriesInfo.cancelledCount).toBe(1);
    });

    it('should order appointments by startTime ascending', async () => {
      const appointments = [
        createMockAppointment({ id: 'apt-1', startTime: new Date('2024-01-15T10:00:00Z') }),
        createMockAppointment({ id: 'apt-2', startTime: new Date('2024-01-22T10:00:00Z') }),
      ];

      prisma.appointment.findMany
        .mockResolvedValueOnce(appointments)
        .mockResolvedValueOnce(appointments);
      prisma.appointment.count.mockResolvedValue(2);

      await service.getSeriesAppointments(mockGroupId, mockTenantId);

      expect(prisma.appointment.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          orderBy: { startTime: 'asc' },
        }),
      );
    });

    it('should calculate pagination skip correctly', async () => {
      const appointments = [createMockAppointment()];

      prisma.appointment.findMany
        .mockResolvedValueOnce(appointments)
        .mockResolvedValueOnce(appointments);
      prisma.appointment.count.mockResolvedValue(20);

      await service.getSeriesAppointments(mockGroupId, mockTenantId, 3, 5);

      expect(prisma.appointment.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: 10,
          take: 5,
        }),
      );
    });
  });

  // ==========================================================================
  // CANCEL SERIES
  // ==========================================================================

  describe('cancelSeries', () => {
    it('should cancel all appointments in series', async () => {
      const appointments = [
        createMockAppointment({ id: 'apt-1', status: 'scheduled' }),
        createMockAppointment({ id: 'apt-2', status: 'scheduled' }),
      ];

      prisma.appointment.findMany.mockResolvedValue(appointments);
      prisma.appointment.updateMany.mockResolvedValue({ count: 2 });
      prisma.appointment.count.mockResolvedValue(0);

      const result = await service.cancelSeries(mockGroupId, mockTenantId);

      expect(result.cancelledCount).toBe(2);
      expect(result.remainingCount).toBe(0);
      expect(result.cancelScope).toBe('all');
      expect(prisma.appointment.updateMany).toHaveBeenCalledWith({
        where: { id: { in: ['apt-1', 'apt-2'] } },
        data: { status: 'cancelled' },
      });
      expect(realtimeService.emitAppointmentCancelled).toHaveBeenCalledTimes(2);
    });

    it('should cancel only future appointments when scope is future', async () => {
      const appointments = [
        createMockAppointment({ id: 'apt-1', startTime: new Date(Date.now() + 86400000) }),
      ];

      prisma.appointment.findMany.mockResolvedValue(appointments);
      prisma.appointment.updateMany.mockResolvedValue({ count: 1 });
      prisma.appointment.count.mockResolvedValue(2);

      const result = await service.cancelSeries(mockGroupId, mockTenantId, {
        cancelScope: 'future',
        cancellationReason: 'Schedule change',
      });

      expect(result.cancelledCount).toBe(1);
      expect(result.cancelScope).toBe('future');
      expect(prisma.appointment.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            startTime: { gte: expect.any(Date) },
          }),
        }),
      );
    });

    it('should throw NotFoundException when no cancellable appointments found', async () => {
      prisma.appointment.findMany.mockResolvedValue([]);

      await expect(service.cancelSeries(mockGroupId, mockTenantId)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should emit series cancelled event', async () => {
      const appointments = [createMockAppointment({ id: 'apt-1' })];

      prisma.appointment.findMany.mockResolvedValue(appointments);
      prisma.appointment.updateMany.mockResolvedValue({ count: 1 });
      prisma.appointment.count.mockResolvedValue(0);

      await service.cancelSeries(mockGroupId, mockTenantId, {
        cancellationReason: 'Business closed',
      });

      expect(realtimeService.emitToTenant).toHaveBeenCalledWith(
        mockTenantId,
        'appointment.series.cancelled',
        expect.objectContaining({
          groupId: mockGroupId,
          cancelledCount: 1,
          reason: 'Business closed',
        }),
      );
    });

    it('should exclude already cancelled appointments', async () => {
      prisma.appointment.findMany.mockResolvedValue([]);

      await expect(service.cancelSeries(mockGroupId, mockTenantId)).rejects.toThrow(
        NotFoundException,
      );

      expect(prisma.appointment.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            status: { notIn: ['cancelled', 'completed'] },
          }),
        }),
      );
    });
  });

  // ==========================================================================
  // ADD EXCEPTION
  // ==========================================================================

  describe('addException', () => {
    it('should add exception date to series', async () => {
      const firstAppointment = createMockAppointment({
        metadata: {
          timezone: 'America/New_York',
          recurring: {
            groupId: mockGroupId,
            exceptionDates: [],
          },
        },
      });

      prisma.appointment.findFirst
        .mockResolvedValueOnce(firstAppointment)  // For getting series
        .mockResolvedValueOnce(null);              // For finding appointment on date
      prisma.appointment.update.mockResolvedValue(firstAppointment);

      const result = await service.addException(mockGroupId, mockTenantId, {
        exceptionDate: '2024-01-22',
        reason: 'Holiday',
      });

      expect(result.groupId).toBe(mockGroupId);
      expect(result.exceptionDate).toBe('2024-01-22');
      expect(result.reason).toBe('Holiday');
      expect(prisma.appointment.update).toHaveBeenCalled();
    });

    it('should throw NotFoundException when series not found', async () => {
      prisma.appointment.findFirst.mockResolvedValue(null);

      await expect(
        service.addException('invalid-group', mockTenantId, { exceptionDate: '2024-01-22' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException for duplicate exception date', async () => {
      const firstAppointment = createMockAppointment({
        metadata: {
          timezone: 'America/New_York',
          recurring: {
            groupId: mockGroupId,
            exceptionDates: [{ date: '2024-01-22', reason: null, addedAt: '2024-01-01' }],
          },
        },
      });

      prisma.appointment.findFirst.mockResolvedValue(firstAppointment);

      await expect(
        service.addException(mockGroupId, mockTenantId, { exceptionDate: '2024-01-22' }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should cancel appointment on exception date if exists', async () => {
      const firstAppointment = createMockAppointment({
        metadata: {
          timezone: 'America/New_York',
          recurring: {
            groupId: mockGroupId,
            exceptionDates: [],
          },
        },
      });

      const appointmentOnDate = createMockAppointment({
        id: 'apt-on-date',
        startTime: new Date('2024-01-22T10:00:00Z'),
      });

      prisma.appointment.findFirst
        .mockResolvedValueOnce(firstAppointment)  // For getting series
        .mockResolvedValueOnce(appointmentOnDate); // For finding appointment on date
      prisma.appointment.update.mockResolvedValue(firstAppointment);

      await service.addException(mockGroupId, mockTenantId, { exceptionDate: '2024-01-22' });

      expect(prisma.appointment.update).toHaveBeenCalledTimes(2);
      expect(prisma.appointment.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'apt-on-date' },
          data: expect.objectContaining({
            status: 'cancelled',
          }),
        }),
      );
    });
  });

  // ==========================================================================
  // REMOVE EXCEPTION
  // ==========================================================================

  describe('removeException', () => {
    it('should remove exception date from series', async () => {
      const firstAppointment = createMockAppointment({
        metadata: {
          timezone: 'America/New_York',
          recurring: {
            groupId: mockGroupId,
            exceptionDates: [
              { date: '2024-01-22', reason: 'Holiday', addedAt: '2024-01-01' },
              { date: '2024-01-29', reason: null, addedAt: '2024-01-02' },
            ],
          },
        },
      });

      prisma.appointment.findFirst.mockResolvedValue(firstAppointment);
      prisma.appointment.update.mockResolvedValue(firstAppointment);

      await service.removeException(mockGroupId, mockTenantId, '2024-01-22');

      expect(prisma.appointment.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            metadata: expect.objectContaining({
              recurring: expect.objectContaining({
                exceptionDates: [{ date: '2024-01-29', reason: null, addedAt: '2024-01-02' }],
              }),
            }),
          }),
        }),
      );
    });

    it('should throw NotFoundException when series not found', async () => {
      prisma.appointment.findFirst.mockResolvedValue(null);

      await expect(
        service.removeException('invalid-group', mockTenantId, '2024-01-22'),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw NotFoundException when exception date not found', async () => {
      const firstAppointment = createMockAppointment({
        metadata: {
          timezone: 'America/New_York',
          recurring: {
            groupId: mockGroupId,
            exceptionDates: [],
          },
        },
      });

      prisma.appointment.findFirst.mockResolvedValue(firstAppointment);

      await expect(
        service.removeException(mockGroupId, mockTenantId, '2024-01-22'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ==========================================================================
  // GET EXCEPTIONS
  // ==========================================================================

  describe('getExceptions', () => {
    it('should return all exception dates', async () => {
      const firstAppointment = createMockAppointment({
        metadata: {
          timezone: 'America/New_York',
          recurring: {
            groupId: mockGroupId,
            exceptionDates: [
              { date: '2024-01-22', reason: 'Holiday', addedAt: '2024-01-01T00:00:00Z' },
              { date: '2024-01-29', reason: null, addedAt: '2024-01-02T00:00:00Z' },
            ],
          },
        },
      });

      prisma.appointment.findFirst.mockResolvedValue(firstAppointment);

      const result = await service.getExceptions(mockGroupId, mockTenantId);

      expect(result.groupId).toBe(mockGroupId);
      expect(result.exceptions).toHaveLength(2);
      expect(result.total).toBe(2);
      expect(result.exceptions[0].reason).toBe('Holiday');
    });

    it('should throw NotFoundException when series not found', async () => {
      prisma.appointment.findFirst.mockResolvedValue(null);

      await expect(service.getExceptions('invalid-group', mockTenantId)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should return empty array when no exceptions', async () => {
      const firstAppointment = createMockAppointment({
        metadata: {
          timezone: 'America/New_York',
          recurring: {
            groupId: mockGroupId,
          },
        },
      });

      prisma.appointment.findFirst.mockResolvedValue(firstAppointment);

      const result = await service.getExceptions(mockGroupId, mockTenantId);

      expect(result.exceptions).toHaveLength(0);
      expect(result.total).toBe(0);
    });
  });

  // ==========================================================================
  // MODIFY SERIES FROM
  // ==========================================================================

  describe('modifySeriesFrom', () => {
    it('should modify all appointments from specified date', async () => {
      const appointments = [
        createMockAppointment({ id: 'apt-1', startTime: new Date('2024-01-22T10:00:00Z') }),
        createMockAppointment({ id: 'apt-2', startTime: new Date('2024-01-29T10:00:00Z') }),
      ];

      prisma.appointment.findMany.mockResolvedValue(appointments);
      prisma.appointment.update.mockImplementation(async (args) => ({
        ...appointments[0],
        id: args.where.id as string,
        notes: 'Updated notes',
      }));

      const result = await service.modifySeriesFrom(
        mockGroupId,
        mockTenantId,
        '2024-01-22',
        { notes: 'Updated notes', price: 75 },
      );

      expect(result.modifiedCount).toBe(2);
      expect(result.groupId).toBe(mockGroupId);
      expect(prisma.appointment.update).toHaveBeenCalledTimes(2);
    });

    it('should throw NotFoundException when no appointments found from date', async () => {
      prisma.appointment.findMany.mockResolvedValue([]);

      await expect(
        service.modifySeriesFrom(mockGroupId, mockTenantId, '2024-12-01', {}),
      ).rejects.toThrow(NotFoundException);
    });

    it('should update appointment relationships', async () => {
      const appointments = [createMockAppointment({ id: 'apt-1' })];

      prisma.appointment.findMany.mockResolvedValue(appointments);
      prisma.appointment.update.mockResolvedValue(appointments[0]);

      await service.modifySeriesFrom(mockGroupId, mockTenantId, '2024-01-22', {
        staffId: 'new-staff-id',
        locationId: 'new-location-id',
      });

      expect(prisma.appointment.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            staff: { connect: { id: 'new-staff-id' } },
            location: { connect: { id: 'new-location-id' } },
          }),
        }),
      );
    });

    it('should disconnect optional relationships when null', async () => {
      const appointments = [createMockAppointment({ id: 'apt-1' })];

      prisma.appointment.findMany.mockResolvedValue(appointments);
      prisma.appointment.update.mockResolvedValue(appointments[0]);

      await service.modifySeriesFrom(mockGroupId, mockTenantId, '2024-01-22', {
        customerId: null,
        staffId: null,
      });

      expect(prisma.appointment.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            customer: { disconnect: true },
            staff: { disconnect: true },
          }),
        }),
      );
    });
  });

  // ==========================================================================
  // TERMINATE SERIES
  // ==========================================================================

  describe('terminateSeries', () => {
    it('should cancel appointments after termination date', async () => {
      const appointments = [
        createMockAppointment({ id: 'apt-1', startTime: new Date('2024-01-29T10:00:00Z') }),
        createMockAppointment({ id: 'apt-2', startTime: new Date('2024-02-05T10:00:00Z') }),
      ];

      prisma.appointment.findMany.mockResolvedValue(appointments);
      prisma.appointment.updateMany.mockResolvedValue({ count: 2 });
      prisma.appointment.count.mockResolvedValue(2);

      const result = await service.terminateSeries(mockGroupId, mockTenantId, {
        terminateAfterDate: '2024-01-22',
        terminationAction: 'cancel',
      });

      expect(result.terminatedCount).toBe(2);
      expect(result.terminationAction).toBe('cancel');
      expect(prisma.appointment.updateMany).toHaveBeenCalledWith({
        where: { id: { in: ['apt-1', 'apt-2'] } },
        data: { status: 'cancelled' },
      });
    });

    it('should soft delete appointments when action is delete', async () => {
      const appointments = [createMockAppointment({ id: 'apt-1' })];

      prisma.appointment.findMany.mockResolvedValue(appointments);
      prisma.appointment.updateMany.mockResolvedValue({ count: 1 });
      prisma.appointment.count.mockResolvedValue(0);

      const result = await service.terminateSeries(mockGroupId, mockTenantId, {
        terminateAfterDate: '2024-01-22',
        terminationAction: 'delete',
      });

      expect(result.terminationAction).toBe('delete');
      expect(prisma.appointment.updateMany).toHaveBeenCalledWith({
        where: { id: { in: ['apt-1'] } },
        data: { deletedAt: expect.any(Date) },
      });
    });

    it('should throw NotFoundException when no appointments after date', async () => {
      prisma.appointment.findMany.mockResolvedValue([]);

      await expect(
        service.terminateSeries(mockGroupId, mockTenantId, {
          terminateAfterDate: '2024-12-01',
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should default to cancel action when not specified', async () => {
      const appointments = [createMockAppointment({ id: 'apt-1' })];

      prisma.appointment.findMany.mockResolvedValue(appointments);
      prisma.appointment.updateMany.mockResolvedValue({ count: 1 });
      prisma.appointment.count.mockResolvedValue(0);

      const result = await service.terminateSeries(mockGroupId, mockTenantId, {
        terminateAfterDate: '2024-01-22',
      });

      expect(result.terminationAction).toBe('cancel');
    });
  });

  // ==========================================================================
  // UPDATE SINGLE OCCURRENCE
  // ==========================================================================

  describe('updateSingleOccurrence', () => {
    it('should update a single occurrence', async () => {
      const appointment = createMockAppointment({ id: 'apt-1' });

      prisma.appointment.findFirst.mockResolvedValue(appointment);
      prisma.location.findUnique.mockResolvedValue(mockLocation);
      prisma.appointment.update.mockResolvedValue({
        ...appointment,
        notes: 'Updated for this occurrence',
      });

      const result = await service.updateSingleOccurrence('apt-1', mockTenantId, {
        notes: 'Updated for this occurrence',
        price: 60,
      });

      expect(result.isOverridden).toBe(true);
      expect(result.appointment).toBeDefined();
      expect(prisma.appointment.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            notes: 'Updated for this occurrence',
            price: expect.any(Prisma.Decimal),
            metadata: expect.objectContaining({
              isOverridden: true,
              originalValues: expect.any(Object),
            }),
          }),
        }),
      );
    });

    it('should throw NotFoundException when appointment not found', async () => {
      prisma.appointment.findFirst.mockResolvedValue(null);

      await expect(
        service.updateSingleOccurrence('invalid-id', mockTenantId, { notes: 'Test' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException when not a recurring appointment', async () => {
      const nonRecurringAppointment = createMockAppointment({
        metadata: { timezone: 'America/New_York' }, // No recurring info
      });

      prisma.appointment.findFirst.mockResolvedValue(nonRecurringAppointment);

      await expect(
        service.updateSingleOccurrence('apt-1', mockTenantId, { notes: 'Test' }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should store original values in metadata', async () => {
      const appointment = createMockAppointment({ id: 'apt-1' });

      prisma.appointment.findFirst.mockResolvedValue(appointment);
      prisma.location.findUnique.mockResolvedValue(mockLocation);
      prisma.appointment.update.mockResolvedValue(appointment);

      await service.updateSingleOccurrence('apt-1', mockTenantId, { notes: 'New notes' });

      expect(prisma.appointment.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            metadata: expect.objectContaining({
              originalValues: expect.objectContaining({
                startTime: appointment.startTime.toISOString(),
                endTime: appointment.endTime.toISOString(),
                notes: appointment.notes,
              }),
            }),
          }),
        }),
      );
    });

    it('should convert times from local timezone when not UTC', async () => {
      const appointment = createMockAppointment({ id: 'apt-1' });

      prisma.appointment.findFirst.mockResolvedValue(appointment);
      prisma.location.findUnique.mockResolvedValue(mockLocation);
      prisma.appointment.update.mockResolvedValue(appointment);

      await service.updateSingleOccurrence('apt-1', mockTenantId, {
        startTime: '2024-01-15T10:00:00',
        endTime: '2024-01-15T11:00:00',
        timesAreUtc: false,
        timezone: 'America/New_York',
      });

      expect(prisma.appointment.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            startTime: expect.any(Date),
            endTime: expect.any(Date),
          }),
        }),
      );
    });
  });

  // ==========================================================================
  // RESPONSE MAPPING
  // ==========================================================================

  describe('response mapping', () => {
    it('should include timezone info in response', async () => {
      const appointments = [createMockAppointment({ id: 'apt-1' })];

      prisma.appointment.findMany
        .mockResolvedValueOnce(appointments)
        .mockResolvedValueOnce(appointments);
      prisma.appointment.count.mockResolvedValue(1);

      const result = await service.getSeriesAppointments(mockGroupId, mockTenantId);

      expect(result.appointments[0].timezoneInfo).toBeDefined();
      expect(result.appointments[0].timezoneInfo?.timezone).toBeDefined();
      expect(result.appointments[0].timezoneInfo?.utcOffset).toBeDefined();
    });

    it('should convert Decimal price to number', async () => {
      const appointments = [
        createMockAppointment({
          id: 'apt-1',
          metadata: {
            timezone: 'America/New_York',
            recurring: { groupId: mockGroupId },
          },
        }),
      ];

      prisma.appointment.findMany
        .mockResolvedValueOnce(appointments)
        .mockResolvedValueOnce(appointments);
      prisma.appointment.count.mockResolvedValue(1);

      const result = await service.getSeriesAppointments(mockGroupId, mockTenantId);

      expect(typeof result.appointments[0].price).toBe('number');
      expect(result.appointments[0].price).toBe(50);
    });

    it('should handle null price', async () => {
      const appointments = [
        {
          ...createMockAppointment({ id: 'apt-1' }),
          price: null,
        },
      ];

      prisma.appointment.findMany
        .mockResolvedValueOnce(appointments)
        .mockResolvedValueOnce(appointments);
      prisma.appointment.count.mockResolvedValue(1);

      const result = await service.getSeriesAppointments(mockGroupId, mockTenantId);

      expect(result.appointments[0].price).toBeNull();
    });
  });
});
