import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, ConflictException, BadRequestException } from '@nestjs/common';
import { AppointmentsService } from './appointments.service.js';
import { PrismaService } from '../database/prisma.service.js';
import { RealtimeService } from '../realtime/realtime.service.js';
import { StaffService } from '../staff/staff.service.js';
import { WebhooksOutboundService } from '../webhooks-outbound/webhooks-outbound.service.js';
import { AppointmentNotificationService } from './appointment-notification.service.js';
import { AvailabilitySlot } from './dto/appointment.dto.js';
import {
  MockedPrismaService,
  createMockPrismaService,
} from '../common/testing/mock-prisma.types.js';

// Mock Prisma types
const mockTenant = {
  id: 'tenant-123',
  name: 'Test Tenant',
  subdomain: 'test',
};

const mockAppointment = {
  id: 'apt-123',
  tenantId: 'tenant-123',
  locationId: null,
  customerId: 'customer-123',
  serviceId: 'service-123',
  staffId: 'staff-123',
  startTime: new Date('2025-01-20T10:00:00Z'),
  endTime: new Date('2025-01-20T11:00:00Z'),
  status: 'scheduled',
  confirmationStatus: null,
  reminderSent: false,
  reminderSentAt: null,
  notes: null,
  price: { toNumber: () => 50 },
  metadata: {},
  createdAt: new Date(),
  updatedAt: new Date(),
};

const mockService = {
  id: 'service-123',
  tenantId: 'tenant-123',
  name: 'Haircut',
  durationMinutes: 60,
  price: { toNumber: () => 50 },
};

const mockStaff = {
  id: 'staff-123',
  tenantId: 'tenant-123',
  locationId: null,
  userId: null,
  name: 'John Doe',
  role: 'Stylist',
  email: 'john@test.com',
  phone: null,
  specialties: ['haircut'],
  availabilityRules: {
    monday: { start: '09:00', end: '17:00', closed: false },
    tuesday: { start: '09:00', end: '17:00', closed: false },
    wednesday: { start: '09:00', end: '17:00', closed: false },
    thursday: { start: '09:00', end: '17:00', closed: false },
    friday: { start: '09:00', end: '17:00', closed: false },
    saturday: { start: '10:00', end: '14:00', closed: false },
    sunday: { closed: true },
  },
  active: true,
  createdAt: new Date(),
  updatedAt: new Date(),
};

describe('AppointmentsService', () => {
  let service: AppointmentsService;
  let prismaService: MockedPrismaService;

  beforeEach(async () => {
    prismaService = createMockPrismaService();

    // Create a mock transaction client that mirrors the main prisma mock
    const createMockTransactionClient = () => ({
      appointment: {
        create: jest.fn(),
        findMany: jest.fn(),
        findFirst: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
        count: jest.fn(),
      },
      $queryRaw: jest.fn().mockResolvedValue([]), // No overlapping appointments by default
    });

    // Mock $transaction to execute the callback with a mock transaction client
    prismaService.$transaction.mockImplementation(
      async (callback: (tx: unknown) => Promise<unknown>) => {
        const txClient = createMockTransactionClient();
        // Copy the mock implementations from the main service
        txClient.appointment.create.mockImplementation(prismaService.appointment.create);
        txClient.appointment.update.mockImplementation(prismaService.appointment.update);
        return callback(txClient);
      },
    );

    const mockRealtimeService = {
      broadcastAppointmentUpdate: jest.fn(),
      emitToTenant: jest.fn(),
    };

    const mockStaffService = {
      findOne: jest.fn().mockResolvedValue(mockStaff),
    };

    const mockWebhooksOutboundService = {
      onAppointmentCreated: jest.fn().mockResolvedValue(undefined),
      onAppointmentUpdated: jest.fn().mockResolvedValue(undefined),
      onAppointmentCancelled: jest.fn().mockResolvedValue(undefined),
      onAppointmentConfirmed: jest.fn().mockResolvedValue(undefined),
    };

    const mockNotificationService = {
      notifyAppointmentCreated: jest.fn().mockResolvedValue({ allSuccessful: true, results: [] }),
      notifyAppointmentConfirmed: jest.fn().mockResolvedValue({ allSuccessful: true, results: [] }),
      notifyAppointmentCancelled: jest.fn().mockResolvedValue({ allSuccessful: true, results: [] }),
      notifyAppointmentRescheduled: jest
        .fn()
        .mockResolvedValue({ allSuccessful: true, results: [] }),
      notifyAppointmentCompleted: jest.fn().mockResolvedValue({ allSuccessful: true, results: [] }),
      sendReminder: jest.fn().mockResolvedValue({ allSuccessful: true, results: [] }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AppointmentsService,
        {
          provide: PrismaService,
          useValue: prismaService,
        },
        {
          provide: RealtimeService,
          useValue: mockRealtimeService,
        },
        {
          provide: StaffService,
          useValue: mockStaffService,
        },
        {
          provide: WebhooksOutboundService,
          useValue: mockWebhooksOutboundService,
        },
        {
          provide: AppointmentNotificationService,
          useValue: mockNotificationService,
        },
      ],
    }).compile();

    service = module.get<AppointmentsService>(AppointmentsService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('create', () => {
    const createDto = {
      tenantId: 'tenant-123',
      customerId: 'customer-123',
      serviceId: 'service-123',
      staffId: 'staff-123',
      startTime: '2025-01-20T10:00:00Z',
      endTime: '2025-01-20T11:00:00Z',
    };

    it('should create an appointment successfully', async () => {
      prismaService.tenant.findUnique.mockResolvedValue(mockTenant);
      prismaService.appointment.create.mockResolvedValue(mockAppointment);

      const result = await service.create(createDto);

      expect(result).toBeDefined();
      expect(result.id).toBe('apt-123');
      expect(result.tenantId).toBe('tenant-123');
      expect(prismaService.$transaction).toHaveBeenCalled();
    });

    it('should throw NotFoundException when tenant does not exist', async () => {
      prismaService.tenant.findUnique.mockResolvedValue(null);

      await expect(service.create(createDto)).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException when start time is after end time', async () => {
      prismaService.tenant.findUnique.mockResolvedValue(mockTenant);

      const invalidDto = {
        ...createDto,
        startTime: '2025-01-20T12:00:00Z',
        endTime: '2025-01-20T10:00:00Z',
      };

      await expect(service.create(invalidDto)).rejects.toThrow(BadRequestException);
    });

    it('should throw ConflictException when staff has overlapping appointment', async () => {
      prismaService.tenant.findUnique.mockResolvedValue(mockTenant);
      // Mock transaction to return overlapping appointment from raw query
      prismaService.$transaction.mockImplementationOnce(
        async (callback: (tx: unknown) => Promise<unknown>) => {
          const txClient = {
            appointment: { create: jest.fn() },
            $queryRaw: jest.fn().mockResolvedValue([{ id: 'existing-apt' }]), // Has overlapping
          };
          return callback(txClient);
        },
      );

      await expect(service.create(createDto)).rejects.toThrow(ConflictException);
    });

    it('should create appointment without staff overlap check when no staffId', async () => {
      prismaService.tenant.findUnique.mockResolvedValue(mockTenant);
      const queryRawMock = jest.fn().mockResolvedValue([]);
      prismaService.$transaction.mockImplementationOnce(
        async (callback: (tx: unknown) => Promise<unknown>) => {
          const txClient = {
            appointment: {
              create: jest.fn().mockResolvedValue({ ...mockAppointment, staffId: null }),
            },
            $queryRaw: queryRawMock,
          };
          return callback(txClient);
        },
      );

      const dtoWithoutStaff = { ...createDto, staffId: undefined };
      const result = await service.create(dtoWithoutStaff);

      expect(result).toBeDefined();
      // Should not check for overlapping appointments via raw query
      expect(queryRawMock).not.toHaveBeenCalled();
    });
  });

  describe('findOne', () => {
    it('should return an appointment by id', async () => {
      prismaService.appointment.findFirst.mockResolvedValue(mockAppointment);

      const result = await service.findOne('apt-123', 'tenant-123');

      expect(result).toBeDefined();
      expect(result.id).toBe('apt-123');
    });

    it('should throw NotFoundException when appointment not found', async () => {
      prismaService.appointment.findFirst.mockResolvedValue(null);

      await expect(service.findOne('apt-invalid', 'tenant-123')).rejects.toThrow(NotFoundException);
    });
  });

  describe('findAllByTenant', () => {
    it('should return paginated appointments', async () => {
      const appointments = [mockAppointment];
      prismaService.appointment.findMany.mockResolvedValue(appointments);
      prismaService.appointment.count.mockResolvedValue(1);

      const result = await service.findAllByTenant('tenant-123', 1, 20);

      expect(result.data).toHaveLength(1);
      expect(result.total).toBe(1);
      expect(result.page).toBe(1);
      expect(result.limit).toBe(20);
    });

    it('should filter by date range', async () => {
      prismaService.appointment.findMany.mockResolvedValue([]);
      prismaService.appointment.count.mockResolvedValue(0);

      await service.findAllByTenant('tenant-123', 1, 20, '2025-01-01', '2025-01-31');

      expect(prismaService.appointment.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            startTime: expect.any(Object),
            endTime: expect.any(Object),
          }),
        }),
      );
    });

    it('should filter by status', async () => {
      prismaService.appointment.findMany.mockResolvedValue([]);
      prismaService.appointment.count.mockResolvedValue(0);

      await service.findAllByTenant('tenant-123', 1, 20, undefined, undefined, 'confirmed');

      expect(prismaService.appointment.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            status: 'confirmed',
          }),
        }),
      );
    });
  });

  describe('update', () => {
    it('should update an appointment', async () => {
      prismaService.appointment.findFirst.mockResolvedValue(mockAppointment);
      prismaService.$transaction.mockImplementationOnce(
        async (callback: (tx: unknown) => Promise<unknown>) => {
          const txClient = {
            appointment: {
              update: jest.fn().mockResolvedValue({
                ...mockAppointment,
                notes: 'Updated notes',
              }),
            },
            $queryRaw: jest.fn().mockResolvedValue([]),
          };
          return callback(txClient);
        },
      );

      const result = await service.update('apt-123', 'tenant-123', {
        notes: 'Updated notes',
      });

      expect(result.notes).toBe('Updated notes');
    });

    it('should throw NotFoundException when appointment not found', async () => {
      prismaService.appointment.findFirst.mockResolvedValue(null);

      await expect(service.update('apt-invalid', 'tenant-123', { notes: 'test' })).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should check for overlap when changing times', async () => {
      prismaService.appointment.findFirst.mockResolvedValue(mockAppointment); // Find existing

      const queryRawMock = jest.fn().mockResolvedValue([]); // No overlapping
      prismaService.$transaction.mockImplementationOnce(
        async (callback: (tx: unknown) => Promise<unknown>) => {
          const txClient = {
            appointment: {
              update: jest.fn().mockResolvedValue({
                ...mockAppointment,
                startTime: new Date('2025-01-20T14:00:00Z'),
                endTime: new Date('2025-01-20T15:00:00Z'),
              }),
            },
            $queryRaw: queryRawMock,
          };
          return callback(txClient);
        },
      );

      // Update both start and end time to ensure validity
      await service.update('apt-123', 'tenant-123', {
        startTime: '2025-01-20T14:00:00Z',
        endTime: '2025-01-20T15:00:00Z',
      });

      // Should have checked for overlapping appointments via raw query with FOR UPDATE
      expect(queryRawMock).toHaveBeenCalled();
    });
  });

  describe('getAvailability', () => {
    it('should return available time slots', async () => {
      prismaService.appointment.findMany.mockResolvedValue([]); // No existing appointments

      const result = await service.getAvailability('tenant-123', '2025-01-20');

      expect(result).toBeInstanceOf(Array);
      expect(result.length).toBeGreaterThan(0);
      // First slot should start at 9 AM
      expect(result[0].startTime.getHours()).toBe(9);
    });

    it('should exclude time slots with existing appointments', async () => {
      // Appointment from 10:00 to 11:00
      prismaService.appointment.findMany.mockResolvedValue([mockAppointment]);

      const result = await service.getAvailability('tenant-123', '2025-01-20');

      // Should not include slots overlapping with 10:00-11:00
      const hasConflictingSlot = result.some((slot: AvailabilitySlot) => {
        const slotStart = slot.startTime;
        const slotEnd = slot.endTime;
        const apptStart = mockAppointment.startTime;
        const apptEnd = mockAppointment.endTime;
        return (
          (slotStart >= apptStart && slotStart < apptEnd) ||
          (slotEnd > apptStart && slotEnd <= apptEnd)
        );
      });

      expect(hasConflictingSlot).toBe(false);
    });

    it('should use service duration for slot size', async () => {
      prismaService.service.findUnique.mockResolvedValue(mockService);
      prismaService.appointment.findMany.mockResolvedValue([]);

      const result = await service.getAvailability('tenant-123', '2025-01-20', 'service-123');

      // Each slot should be 60 minutes (service duration)
      if (result.length > 0) {
        const slotDuration = (result[0].endTime.getTime() - result[0].startTime.getTime()) / 60000;
        expect(slotDuration).toBe(60);
      }
    });
  });

  describe('status transitions', () => {
    it('should confirm an appointment', async () => {
      prismaService.appointment.findFirst.mockResolvedValue(mockAppointment);
      prismaService.$transaction.mockImplementationOnce(
        async (callback: (tx: unknown) => Promise<unknown>) => {
          const txClient = {
            appointment: {
              update: jest.fn().mockResolvedValue({
                ...mockAppointment,
                status: 'confirmed',
                confirmationStatus: 'confirmed',
              }),
            },
            $queryRaw: jest.fn().mockResolvedValue([]),
          };
          return callback(txClient);
        },
      );

      const result = await service.confirm('apt-123', 'tenant-123');

      expect(result.status).toBe('confirmed');
      expect(result.confirmationStatus).toBe('confirmed');
    });

    it('should cancel an appointment', async () => {
      prismaService.appointment.findFirst.mockResolvedValue(mockAppointment);
      prismaService.$transaction.mockImplementationOnce(
        async (callback: (tx: unknown) => Promise<unknown>) => {
          const txClient = {
            appointment: {
              update: jest.fn().mockResolvedValue({
                ...mockAppointment,
                status: 'cancelled',
              }),
            },
            $queryRaw: jest.fn().mockResolvedValue([]),
          };
          return callback(txClient);
        },
      );

      const result = await service.cancel('apt-123', 'tenant-123');

      expect(result.status).toBe('cancelled');
    });

    it('should complete an appointment', async () => {
      prismaService.appointment.findFirst.mockResolvedValue(mockAppointment);
      prismaService.$transaction.mockImplementationOnce(
        async (callback: (tx: unknown) => Promise<unknown>) => {
          const txClient = {
            appointment: {
              update: jest.fn().mockResolvedValue({
                ...mockAppointment,
                status: 'completed',
              }),
            },
            $queryRaw: jest.fn().mockResolvedValue([]),
          };
          return callback(txClient);
        },
      );

      const result = await service.complete('apt-123', 'tenant-123');

      expect(result.status).toBe('completed');
    });

    it('should mark appointment as no-show', async () => {
      prismaService.appointment.findFirst.mockResolvedValue(mockAppointment);
      prismaService.$transaction.mockImplementationOnce(
        async (callback: (tx: unknown) => Promise<unknown>) => {
          const txClient = {
            appointment: {
              update: jest.fn().mockResolvedValue({
                ...mockAppointment,
                status: 'no_show',
              }),
            },
            $queryRaw: jest.fn().mockResolvedValue([]),
          };
          return callback(txClient);
        },
      );

      const result = await service.markNoShow('apt-123', 'tenant-123');

      expect(result.status).toBe('no_show');
    });
  });

  describe('remove', () => {
    it('should soft delete an appointment', async () => {
      prismaService.appointment.findFirst.mockResolvedValue(mockAppointment);
      prismaService.appointment.update.mockResolvedValue({
        ...mockAppointment,
        deletedAt: new Date(),
      });

      await expect(service.remove('apt-123', 'tenant-123')).resolves.not.toThrow();

      expect(prismaService.appointment.update).toHaveBeenCalledWith({
        where: { id: 'apt-123' },
        data: expect.objectContaining({
          deletedAt: expect.any(Date),
        }),
      });
    });

    it('should throw NotFoundException when appointment not found', async () => {
      prismaService.appointment.findFirst.mockResolvedValue(null);

      await expect(service.remove('apt-invalid', 'tenant-123')).rejects.toThrow(NotFoundException);
    });
  });
});
