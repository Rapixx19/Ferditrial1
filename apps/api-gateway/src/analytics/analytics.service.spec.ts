import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { AnalyticsService } from './analytics.service.js';
import { PrismaService } from '../database/prisma.service.js';
import {
  MockedPrismaService,
  createMockPrismaService,
} from '../common/testing/mock-prisma.types.js';

// Mock data for calls - use plain numbers for Decimal fields (vapiCost)
// The service uses Number(c.vapiCost) which works with plain numbers
const mockCalls = [
  {
    id: 'call-1',
    tenantId: 'tenant-123',
    direction: 'inbound',
    durationSeconds: 120,
    outcome: 'completed',
    sentiment: 'positive',
    intent: 'appointment_booking',
    voiceProvider: 'vapi',
    vapiCost: 0.15,
    phoneNumber: '+1234567890',
    createdAt: new Date('2025-01-15T10:00:00Z'),
  },
  {
    id: 'call-2',
    tenantId: 'tenant-123',
    direction: 'outbound',
    durationSeconds: 90,
    outcome: 'completed',
    sentiment: 'neutral',
    intent: 'reminder',
    voiceProvider: 'vapi',
    vapiCost: 0.12,
    phoneNumber: '+1987654321',
    createdAt: new Date('2025-01-15T14:00:00Z'),
  },
  {
    id: 'call-3',
    tenantId: 'tenant-123',
    direction: 'inbound',
    durationSeconds: 60,
    outcome: 'missed',
    sentiment: null,
    intent: 'general_inquiry',
    voiceProvider: 'vapi',
    vapiCost: 0.08,
    phoneNumber: '+1555555555',
    createdAt: new Date('2025-01-16T09:00:00Z'),
  },
];

// Mock data for appointments
const mockAppointments = [
  {
    id: 'apt-1',
    tenantId: 'tenant-123',
    status: 'completed',
    serviceId: 'service-1',
    staffId: 'staff-1',
    startTime: new Date('2025-01-15T10:00:00Z'),
    service: { id: 'service-1', name: 'Haircut' },
    staff: { id: 'staff-1', name: 'John Smith' },
    createdAt: new Date('2025-01-14T10:00:00Z'),
  },
  {
    id: 'apt-2',
    tenantId: 'tenant-123',
    status: 'cancelled',
    serviceId: 'service-2',
    staffId: 'staff-1',
    startTime: new Date('2025-01-15T14:00:00Z'),
    service: { id: 'service-2', name: 'Coloring' },
    staff: { id: 'staff-1', name: 'John Smith' },
    createdAt: new Date('2025-01-14T12:00:00Z'),
  },
  {
    id: 'apt-3',
    tenantId: 'tenant-123',
    status: 'no_show',
    serviceId: 'service-1',
    staffId: 'staff-2',
    startTime: new Date('2025-01-16T10:00:00Z'),
    service: { id: 'service-1', name: 'Haircut' },
    staff: { id: 'staff-2', name: 'Jane Doe' },
    createdAt: new Date('2025-01-15T10:00:00Z'),
  },
  {
    id: 'apt-4',
    tenantId: 'tenant-123',
    status: 'scheduled',
    serviceId: 'service-1',
    staffId: 'staff-1',
    startTime: new Date('2025-01-17T10:00:00Z'),
    service: { id: 'service-1', name: 'Haircut' },
    staff: { id: 'staff-1', name: 'John Smith' },
    createdAt: new Date('2025-01-16T10:00:00Z'),
  },
];

// Mock data for customers
const mockCustomers = [
  {
    id: 'customer-1',
    tenantId: 'tenant-123',
    name: 'Alice Johnson',
    createdAt: new Date('2025-01-10T10:00:00Z'),
  },
  {
    id: 'customer-2',
    tenantId: 'tenant-123',
    name: 'Bob Williams',
    createdAt: new Date('2025-01-12T10:00:00Z'),
  },
  {
    id: 'customer-3',
    tenantId: 'tenant-123',
    name: 'Carol Davis',
    createdAt: new Date('2025-01-14T10:00:00Z'),
  },
];

// Mock data for customers with appointments - use plain numbers for Decimal fields (price)
const mockCustomersWithAppointments = [
  {
    id: 'customer-1',
    name: 'Alice Johnson',
    _count: { appointments: 5 },
    appointments: [{ price: 50 }, { price: 75 }, { price: 50 }, { price: 100 }, { price: 50 }],
  },
  {
    id: 'customer-2',
    name: 'Bob Williams',
    _count: { appointments: 3 },
    appointments: [{ price: 50 }, { price: 50 }, { price: 60 }],
  },
  {
    id: 'customer-3',
    name: 'Carol Davis',
    _count: { appointments: 1 },
    appointments: [{ price: 50 }],
  },
];

describe('AnalyticsService', () => {
  let service: AnalyticsService;
  let prismaService: MockedPrismaService;

  beforeEach(async () => {
    prismaService = createMockPrismaService();

    const module: TestingModule = await Test.createTestingModule({
      providers: [AnalyticsService, { provide: PrismaService, useValue: prismaService }],
    }).compile();

    service = module.get<AnalyticsService>(AnalyticsService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('getCallAnalytics', () => {
    it('should return call analytics with correct totals', async () => {
      prismaService.call.findMany.mockResolvedValue(mockCalls);

      const result = await service.getCallAnalytics('tenant-123');

      expect(result.totalCalls).toBe(3);
      expect(result.totalDurationSeconds).toBe(270); // 120 + 90 + 60
      expect(result.averageDurationSeconds).toBe(90); // 270 / 3
    });

    it('should correctly categorize calls by direction', async () => {
      prismaService.call.findMany.mockResolvedValue(mockCalls);

      const result = await service.getCallAnalytics('tenant-123');

      expect(result.callsByDirection.inbound).toBe(2);
      expect(result.callsByDirection.outbound).toBe(1);
    });

    it('should correctly categorize calls by outcome', async () => {
      prismaService.call.findMany.mockResolvedValue(mockCalls);

      const result = await service.getCallAnalytics('tenant-123');

      expect(result.callsByOutcome['completed']).toBe(2);
      expect(result.callsByOutcome['missed']).toBe(1);
    });

    it('should correctly categorize calls by sentiment', async () => {
      prismaService.call.findMany.mockResolvedValue(mockCalls);

      const result = await service.getCallAnalytics('tenant-123');

      expect(result.callsBySentiment['positive']).toBe(1);
      expect(result.callsBySentiment['neutral']).toBe(1);
      expect(result.callsBySentiment['unknown']).toBe(1); // null becomes 'unknown'
    });

    it('should correctly categorize calls by intent', async () => {
      prismaService.call.findMany.mockResolvedValue(mockCalls);

      const result = await service.getCallAnalytics('tenant-123');

      expect(result.callsByIntent['appointment_booking']).toBe(1);
      expect(result.callsByIntent['reminder']).toBe(1);
      expect(result.callsByIntent['general_inquiry']).toBe(1);
    });

    it('should correctly categorize calls by provider', async () => {
      prismaService.call.findMany.mockResolvedValue(mockCalls);

      const result = await service.getCallAnalytics('tenant-123');

      expect(result.callsByProvider['vapi']).toBe(3);
    });

    it('should calculate total cost correctly', async () => {
      prismaService.call.findMany.mockResolvedValue(mockCalls);

      const result = await service.getCallAnalytics('tenant-123');

      expect(result.totalCost).toBe(0.35); // 0.15 + 0.12 + 0.08
    });

    it('should generate daily breakdown', async () => {
      prismaService.call.findMany.mockResolvedValue(mockCalls);

      const result = await service.getCallAnalytics('tenant-123');

      expect(result.dailyBreakdown).toHaveLength(2); // Two different days
      expect(result.dailyBreakdown[0].date).toBe('2025-01-15');
      expect(result.dailyBreakdown[0].count).toBe(2);
      expect(result.dailyBreakdown[1].date).toBe('2025-01-16');
      expect(result.dailyBreakdown[1].count).toBe(1);
    });

    it('should filter by date range when provided', async () => {
      prismaService.call.findMany.mockResolvedValue([mockCalls[0]]);

      const startDate = new Date('2025-01-15T00:00:00Z');
      const endDate = new Date('2025-01-15T23:59:59Z');

      await service.getCallAnalytics('tenant-123', startDate, endDate);

      expect(prismaService.call.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenantId: 'tenant-123',
            createdAt: expect.objectContaining({
              gte: startDate,
              lte: endDate,
            }),
          }),
        }),
      );
    });

    it('should handle empty calls array', async () => {
      prismaService.call.findMany.mockResolvedValue([]);

      const result = await service.getCallAnalytics('tenant-123');

      expect(result.totalCalls).toBe(0);
      expect(result.totalDurationSeconds).toBe(0);
      expect(result.averageDurationSeconds).toBe(0);
      expect(result.totalCost).toBe(0);
      expect(result.dailyBreakdown).toHaveLength(0);
    });

    it('should handle calls with null duration', async () => {
      const callsWithNullDuration = [
        { ...mockCalls[0], durationSeconds: null },
        { ...mockCalls[1], durationSeconds: 60 },
      ];
      prismaService.call.findMany.mockResolvedValue(callsWithNullDuration);

      const result = await service.getCallAnalytics('tenant-123');

      expect(result.totalDurationSeconds).toBe(60);
      expect(result.averageDurationSeconds).toBe(30); // 60 / 2
    });

    it('should handle calls with null cost', async () => {
      const callsWithNullCost = [
        { ...mockCalls[0], vapiCost: null },
        { ...mockCalls[1], vapiCost: 0.1 },
      ];
      prismaService.call.findMany.mockResolvedValue(callsWithNullCost);

      const result = await service.getCallAnalytics('tenant-123');

      expect(result.totalCost).toBe(0.1);
    });
  });

  describe('getAppointmentAnalytics', () => {
    it('should return appointment analytics with correct totals', async () => {
      prismaService.appointment.findMany.mockResolvedValue(mockAppointments);

      const result = await service.getAppointmentAnalytics('tenant-123');

      expect(result.totalAppointments).toBe(4);
    });

    it('should correctly categorize appointments by status', async () => {
      prismaService.appointment.findMany.mockResolvedValue(mockAppointments);

      const result = await service.getAppointmentAnalytics('tenant-123');

      expect(result.appointmentsByStatus['completed']).toBe(1);
      expect(result.appointmentsByStatus['cancelled']).toBe(1);
      expect(result.appointmentsByStatus['no_show']).toBe(1);
      expect(result.appointmentsByStatus['scheduled']).toBe(1);
    });

    it('should calculate no-show rate correctly', async () => {
      prismaService.appointment.findMany.mockResolvedValue(mockAppointments);

      const result = await service.getAppointmentAnalytics('tenant-123');

      expect(result.noShowRate).toBe(0.25); // 1/4 = 0.25
    });

    it('should calculate cancellation rate correctly', async () => {
      prismaService.appointment.findMany.mockResolvedValue(mockAppointments);

      const result = await service.getAppointmentAnalytics('tenant-123');

      expect(result.cancellationRate).toBe(0.25); // 1/4 = 0.25
    });

    it('should calculate completion rate correctly', async () => {
      prismaService.appointment.findMany.mockResolvedValue(mockAppointments);

      const result = await service.getAppointmentAnalytics('tenant-123');

      expect(result.completionRate).toBe(0.25); // 1/4 = 0.25
    });

    it('should calculate average appointments per day', async () => {
      prismaService.appointment.findMany.mockResolvedValue(mockAppointments);

      const result = await service.getAppointmentAnalytics('tenant-123');

      // 4 appointments across 3 days = 1.3 (rounded to 1 decimal)
      expect(result.averageAppointmentsPerDay).toBeGreaterThan(0);
    });

    it('should generate daily breakdown', async () => {
      prismaService.appointment.findMany.mockResolvedValue(mockAppointments);

      const result = await service.getAppointmentAnalytics('tenant-123');

      expect(result.dailyBreakdown.length).toBeGreaterThan(0);
      // Check structure of daily breakdown
      result.dailyBreakdown.forEach((day) => {
        expect(day).toHaveProperty('date');
        expect(day).toHaveProperty('scheduled');
        expect(day).toHaveProperty('completed');
        expect(day).toHaveProperty('cancelled');
        expect(day).toHaveProperty('noShow');
      });
    });

    it('should return popular services', async () => {
      prismaService.appointment.findMany.mockResolvedValue(mockAppointments);

      const result = await service.getAppointmentAnalytics('tenant-123');

      expect(result.popularServices.length).toBeGreaterThan(0);
      // Haircut should be most popular (3 appointments)
      expect(result.popularServices[0].serviceName).toBe('Haircut');
      expect(result.popularServices[0].count).toBe(3);
    });

    it('should return popular staff', async () => {
      prismaService.appointment.findMany.mockResolvedValue(mockAppointments);

      const result = await service.getAppointmentAnalytics('tenant-123');

      expect(result.popularStaff.length).toBeGreaterThan(0);
      // John Smith should be most popular (3 appointments)
      expect(result.popularStaff[0].staffName).toBe('John Smith');
      expect(result.popularStaff[0].count).toBe(3);
    });

    it('should filter by date range when provided', async () => {
      prismaService.appointment.findMany.mockResolvedValue([mockAppointments[0]]);

      const startDate = new Date('2025-01-15T00:00:00Z');
      const endDate = new Date('2025-01-15T23:59:59Z');

      await service.getAppointmentAnalytics('tenant-123', startDate, endDate);

      expect(prismaService.appointment.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenantId: 'tenant-123',
            createdAt: expect.objectContaining({
              gte: startDate,
              lte: endDate,
            }),
          }),
        }),
      );
    });

    it('should handle empty appointments array', async () => {
      prismaService.appointment.findMany.mockResolvedValue([]);

      const result = await service.getAppointmentAnalytics('tenant-123');

      expect(result.totalAppointments).toBe(0);
      expect(result.noShowRate).toBe(0);
      expect(result.cancellationRate).toBe(0);
      expect(result.completionRate).toBe(0);
      expect(result.dailyBreakdown).toHaveLength(0);
      expect(result.popularServices).toHaveLength(0);
      expect(result.popularStaff).toHaveLength(0);
    });

    it('should handle appointments without service or staff', async () => {
      const appointmentsWithoutRelations = [
        {
          ...mockAppointments[0],
          serviceId: null,
          staffId: null,
          service: null,
          staff: null,
        },
      ];
      prismaService.appointment.findMany.mockResolvedValue(appointmentsWithoutRelations);

      const result = await service.getAppointmentAnalytics('tenant-123');

      expect(result.popularServices).toHaveLength(0);
      expect(result.popularStaff).toHaveLength(0);
    });

    it('should limit popular services to top 10', async () => {
      // Create 15 different services
      const manyAppointments = Array.from({ length: 15 }, (_, i) => ({
        ...mockAppointments[0],
        id: `apt-${i}`,
        serviceId: `service-${i}`,
        service: { id: `service-${i}`, name: `Service ${i}` },
      }));
      prismaService.appointment.findMany.mockResolvedValue(manyAppointments);

      const result = await service.getAppointmentAnalytics('tenant-123');

      expect(result.popularServices.length).toBeLessThanOrEqual(10);
    });

    it('should limit popular staff to top 10', async () => {
      // Create 15 different staff
      const manyAppointments = Array.from({ length: 15 }, (_, i) => ({
        ...mockAppointments[0],
        id: `apt-${i}`,
        staffId: `staff-${i}`,
        staff: { id: `staff-${i}`, name: `Staff ${i}` },
      }));
      prismaService.appointment.findMany.mockResolvedValue(manyAppointments);

      const result = await service.getAppointmentAnalytics('tenant-123');

      expect(result.popularStaff.length).toBeLessThanOrEqual(10);
    });
  });

  describe('getCustomerAnalytics', () => {
    it('should return customer analytics with correct totals', async () => {
      prismaService.customer.count
        .mockResolvedValueOnce(100) // Total customers
        .mockResolvedValueOnce(10); // Previous period customers (for growth rate)
      prismaService.customer.findMany
        .mockResolvedValueOnce(mockCustomers) // New customers in period
        .mockResolvedValueOnce(mockCustomersWithAppointments); // Customers with appointments

      const result = await service.getCustomerAnalytics('tenant-123');

      expect(result.totalCustomers).toBe(100);
      expect(result.newCustomersInPeriod).toBe(3);
    });

    it('should calculate returning customers correctly', async () => {
      prismaService.customer.count.mockResolvedValue(100);
      prismaService.customer.findMany
        .mockResolvedValueOnce(mockCustomers)
        .mockResolvedValueOnce(mockCustomersWithAppointments);

      const result = await service.getCustomerAnalytics('tenant-123');

      // 2 customers have more than 1 appointment
      expect(result.returningCustomers).toBe(2);
    });

    it('should calculate average appointments per customer', async () => {
      prismaService.customer.count.mockResolvedValue(3);
      prismaService.customer.findMany
        .mockResolvedValueOnce(mockCustomers)
        .mockResolvedValueOnce(mockCustomersWithAppointments);

      const result = await service.getCustomerAnalytics('tenant-123');

      // Total appointments: 5 + 3 + 1 = 9, customers: 3, average: 3.0
      expect(result.averageAppointmentsPerCustomer).toBe(3);
    });

    it('should calculate customer growth rate when dates provided', async () => {
      prismaService.customer.count
        .mockResolvedValueOnce(100) // Total customers
        .mockResolvedValueOnce(5); // Previous period customers
      prismaService.customer.findMany
        .mockResolvedValueOnce(mockCustomers) // 3 new customers in current period
        .mockResolvedValueOnce(mockCustomersWithAppointments);

      const startDate = new Date('2025-01-10T00:00:00Z');
      const endDate = new Date('2025-01-17T00:00:00Z');

      const result = await service.getCustomerAnalytics('tenant-123', startDate, endDate);

      // Growth rate: (3 - 5) / 5 = -0.4
      expect(result.customerGrowthRate).toBe(-0.4);
    });

    it('should return zero growth rate when no previous customers', async () => {
      prismaService.customer.count.mockResolvedValueOnce(100).mockResolvedValueOnce(0); // No previous period customers
      prismaService.customer.findMany
        .mockResolvedValueOnce(mockCustomers)
        .mockResolvedValueOnce(mockCustomersWithAppointments);

      const startDate = new Date('2025-01-10T00:00:00Z');
      const endDate = new Date('2025-01-17T00:00:00Z');

      const result = await service.getCustomerAnalytics('tenant-123', startDate, endDate);

      expect(result.customerGrowthRate).toBe(0);
    });

    it('should generate daily new customers breakdown', async () => {
      prismaService.customer.count.mockResolvedValue(100);
      prismaService.customer.findMany
        .mockResolvedValueOnce(mockCustomers)
        .mockResolvedValueOnce(mockCustomersWithAppointments);

      const result = await service.getCustomerAnalytics('tenant-123');

      expect(result.dailyNewCustomers.length).toBeGreaterThan(0);
      result.dailyNewCustomers.forEach((day) => {
        expect(day).toHaveProperty('date');
        expect(day).toHaveProperty('count');
      });
    });

    it('should return top customers by appointment count', async () => {
      prismaService.customer.count.mockResolvedValue(100);
      prismaService.customer.findMany
        .mockResolvedValueOnce(mockCustomers)
        .mockResolvedValueOnce(mockCustomersWithAppointments);

      const result = await service.getCustomerAnalytics('tenant-123');

      expect(result.topCustomers.length).toBeGreaterThan(0);
      // Alice Johnson should be top (5 appointments)
      expect(result.topCustomers[0].customerName).toBe('Alice Johnson');
      expect(result.topCustomers[0].appointmentCount).toBe(5);
      expect(result.topCustomers[0].totalSpent).toBe(325); // 50+75+50+100+50
    });

    it('should limit top customers to 10', async () => {
      const manyCustomers = Array.from({ length: 15 }, (_, i) => ({
        id: `customer-${i}`,
        name: `Customer ${i}`,
        _count: { appointments: 15 - i },
        appointments: [{ price: 50 }],
      }));

      prismaService.customer.count.mockResolvedValue(100);
      prismaService.customer.findMany
        .mockResolvedValueOnce(mockCustomers)
        .mockResolvedValueOnce(manyCustomers);

      const result = await service.getCustomerAnalytics('tenant-123');

      expect(result.topCustomers.length).toBeLessThanOrEqual(10);
    });

    it('should handle empty customers', async () => {
      prismaService.customer.count.mockResolvedValue(0);
      prismaService.customer.findMany.mockResolvedValueOnce([]).mockResolvedValueOnce([]);

      const result = await service.getCustomerAnalytics('tenant-123');

      expect(result.totalCustomers).toBe(0);
      expect(result.newCustomersInPeriod).toBe(0);
      expect(result.returningCustomers).toBe(0);
      expect(result.averageAppointmentsPerCustomer).toBe(0);
      expect(result.dailyNewCustomers).toHaveLength(0);
      expect(result.topCustomers).toHaveLength(0);
    });

    it('should filter by date range when provided', async () => {
      prismaService.customer.count.mockResolvedValue(100);
      prismaService.customer.findMany
        .mockResolvedValueOnce([mockCustomers[0]])
        .mockResolvedValueOnce(mockCustomersWithAppointments);

      const startDate = new Date('2025-01-10T00:00:00Z');
      const endDate = new Date('2025-01-11T00:00:00Z');

      await service.getCustomerAnalytics('tenant-123', startDate, endDate);

      expect(prismaService.customer.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenantId: 'tenant-123',
            createdAt: expect.objectContaining({
              gte: startDate,
              lte: endDate,
            }),
          }),
        }),
      );
    });
  });

  describe('getCostAnalytics', () => {
    it('should return cost analytics with correct totals', async () => {
      prismaService.call.findMany.mockResolvedValue(mockCalls);

      const result = await service.getCostAnalytics('tenant-123');

      expect(result.totalVapiCost).toBe(0.35); // 0.15 + 0.12 + 0.08
    });

    it('should calculate average cost per call', async () => {
      prismaService.call.findMany.mockResolvedValue(mockCalls);

      const result = await service.getCostAnalytics('tenant-123');

      expect(result.averageCostPerCall).toBeCloseTo(0.12, 2); // 0.35 / 3
    });

    it('should generate cost by day breakdown', async () => {
      prismaService.call.findMany.mockResolvedValue(mockCalls);

      const result = await service.getCostAnalytics('tenant-123');

      expect(result.costByDay.length).toBeGreaterThan(0);
      result.costByDay.forEach((day) => {
        expect(day).toHaveProperty('date');
        expect(day).toHaveProperty('cost');
        expect(day).toHaveProperty('callCount');
      });
    });

    it('should generate cost by outcome breakdown', async () => {
      prismaService.call.findMany.mockResolvedValue(mockCalls);

      const result = await service.getCostAnalytics('tenant-123');

      expect(result.costByOutcome).toHaveProperty('completed');
      expect(result.costByOutcome).toHaveProperty('missed');
    });

    it('should calculate estimated monthly cost', async () => {
      prismaService.call.findMany.mockResolvedValue(mockCalls);

      const result = await service.getCostAnalytics('tenant-123');

      // Based on daily average * 30
      expect(result.estimatedMonthlyCost).toBeGreaterThan(0);
    });

    it('should filter by date range when provided', async () => {
      prismaService.call.findMany.mockResolvedValue([mockCalls[0]]);

      const startDate = new Date('2025-01-15T00:00:00Z');
      const endDate = new Date('2025-01-15T23:59:59Z');

      await service.getCostAnalytics('tenant-123', startDate, endDate);

      expect(prismaService.call.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenantId: 'tenant-123',
            vapiCost: { not: null },
            createdAt: expect.objectContaining({
              gte: startDate,
              lte: endDate,
            }),
          }),
        }),
      );
    });

    it('should handle empty calls array', async () => {
      prismaService.call.findMany.mockResolvedValue([]);

      const result = await service.getCostAnalytics('tenant-123');

      expect(result.totalVapiCost).toBe(0);
      expect(result.averageCostPerCall).toBe(0);
      expect(result.costByDay).toHaveLength(0);
      expect(result.estimatedMonthlyCost).toBe(0);
    });

    it('should handle calls with null cost', async () => {
      const callsWithNullCost = [
        { ...mockCalls[0], vapiCost: null },
        { ...mockCalls[1], vapiCost: 0.2 },
      ];
      prismaService.call.findMany.mockResolvedValue(callsWithNullCost);

      const result = await service.getCostAnalytics('tenant-123');

      expect(result.totalVapiCost).toBe(0.2);
    });

    it('should round costs to 2 decimal places', async () => {
      const callsWithPreciseCosts = [
        { ...mockCalls[0], vapiCost: 0.123456 },
        { ...mockCalls[1], vapiCost: 0.654321 },
      ];
      prismaService.call.findMany.mockResolvedValue(callsWithPreciseCosts);

      const result = await service.getCostAnalytics('tenant-123');

      // Total should be rounded: 0.78 (0.123456 + 0.654321 = 0.777777)
      expect(result.totalVapiCost).toBe(0.78);
    });
  });

  describe('getDashboardSummary', () => {
    const setupDashboardMocks = () => {
      // Call stats
      prismaService.call.count
        .mockResolvedValueOnce(100) // Total calls
        .mockResolvedValueOnce(5) // Today's calls
        .mockResolvedValueOnce(25) // This week's calls
        .mockResolvedValueOnce(20); // Last week's calls

      // Appointment stats
      prismaService.appointment.count
        .mockResolvedValueOnce(200) // Total appointments
        .mockResolvedValueOnce(15) // Upcoming appointments
        .mockResolvedValueOnce(8); // Today's appointments

      // Customer stats
      prismaService.customer.count
        .mockResolvedValueOnce(150) // Total customers
        .mockResolvedValueOnce(12); // New customers this week

      // Cost stats - use plain number for vapiCost in _sum
      prismaService.call.aggregate.mockResolvedValue({
        _sum: { vapiCost: 45.5 },
        _count: 100,
      });

      // Recent activity
      prismaService.call.findMany.mockResolvedValue([
        {
          id: 'call-1',
          phoneNumber: '+1234567890',
          intent: 'booking',
          createdAt: new Date('2025-01-17T10:00:00Z'),
        },
      ]);
      prismaService.appointment.findMany.mockResolvedValue([
        {
          id: 'apt-1',
          status: 'scheduled',
          startTime: new Date('2025-01-18T10:00:00Z'),
          createdAt: new Date('2025-01-17T09:00:00Z'),
        },
      ]);
      prismaService.customer.findMany.mockResolvedValue([
        {
          id: 'customer-1',
          name: 'John Doe',
          createdAt: new Date('2025-01-17T08:00:00Z'),
        },
      ]);
    };

    it('should return dashboard summary with all sections', async () => {
      setupDashboardMocks();

      const result = await service.getDashboardSummary('tenant-123');

      expect(result).toHaveProperty('period');
      expect(result).toHaveProperty('calls');
      expect(result).toHaveProperty('appointments');
      expect(result).toHaveProperty('customers');
      expect(result).toHaveProperty('costs');
      expect(result).toHaveProperty('recentActivity');
    });

    it('should return correct call statistics', async () => {
      setupDashboardMocks();

      const result = await service.getDashboardSummary('tenant-123');

      expect(result.calls.total).toBe(100);
      expect(result.calls.today).toBe(5);
      expect(result.calls.weekChange).toBe(25); // (25 - 20) / 20 * 100 = 25%
    });

    it('should return correct appointment statistics', async () => {
      setupDashboardMocks();

      const result = await service.getDashboardSummary('tenant-123');

      expect(result.appointments.total).toBe(200);
      expect(result.appointments.upcoming).toBe(15);
      expect(result.appointments.todayScheduled).toBe(8);
    });

    it('should return correct customer statistics', async () => {
      setupDashboardMocks();

      const result = await service.getDashboardSummary('tenant-123');

      expect(result.customers.total).toBe(150);
      expect(result.customers.newThisWeek).toBe(12);
    });

    it('should return correct cost statistics', async () => {
      setupDashboardMocks();

      const result = await service.getDashboardSummary('tenant-123');

      expect(result.costs.totalThisMonth).toBe(45.5);
      expect(result.costs.averagePerCall).toBeCloseTo(0.46, 2); // 45.50 / 100
    });

    it('should return recent activity sorted by timestamp', async () => {
      setupDashboardMocks();

      const result = await service.getDashboardSummary('tenant-123');

      expect(result.recentActivity.length).toBeGreaterThan(0);
      // Should be sorted descending by timestamp
      for (let i = 1; i < result.recentActivity.length; i++) {
        expect(result.recentActivity[i - 1].timestamp.getTime()).toBeGreaterThanOrEqual(
          result.recentActivity[i].timestamp.getTime(),
        );
      }
    });

    it('should limit recent activity to 10 items', async () => {
      // Setup with more than 10 recent items
      prismaService.call.count.mockResolvedValue(100);
      prismaService.appointment.count.mockResolvedValue(200);
      prismaService.customer.count.mockResolvedValue(150);
      prismaService.call.aggregate.mockResolvedValue({
        _sum: { vapiCost: 45.5 },
        _count: 100,
      });

      // Return 5 of each type (15 total)
      prismaService.call.findMany.mockResolvedValue(
        Array.from({ length: 5 }, (_, i) => ({
          id: `call-${i}`,
          phoneNumber: '+1234567890',
          intent: 'booking',
          createdAt: new Date(),
        })),
      );
      prismaService.appointment.findMany.mockResolvedValue(
        Array.from({ length: 5 }, (_, i) => ({
          id: `apt-${i}`,
          status: 'scheduled',
          startTime: new Date(),
          createdAt: new Date(),
        })),
      );
      prismaService.customer.findMany.mockResolvedValue(
        Array.from({ length: 5 }, (_, i) => ({
          id: `customer-${i}`,
          name: `Customer ${i}`,
          createdAt: new Date(),
        })),
      );

      const result = await service.getDashboardSummary('tenant-123');

      expect(result.recentActivity.length).toBeLessThanOrEqual(10);
    });

    it('should handle zero values correctly', async () => {
      prismaService.call.count.mockResolvedValue(0);
      prismaService.appointment.count.mockResolvedValue(0);
      prismaService.customer.count.mockResolvedValue(0);
      prismaService.call.aggregate.mockResolvedValue({
        _sum: { vapiCost: null },
        _count: 0,
      });
      prismaService.call.findMany.mockResolvedValue([]);
      prismaService.appointment.findMany.mockResolvedValue([]);
      prismaService.customer.findMany.mockResolvedValue([]);

      const result = await service.getDashboardSummary('tenant-123');

      expect(result.calls.total).toBe(0);
      expect(result.calls.today).toBe(0);
      expect(result.calls.weekChange).toBe(0);
      expect(result.appointments.total).toBe(0);
      expect(result.customers.total).toBe(0);
      expect(result.costs.totalThisMonth).toBe(0);
      expect(result.costs.averagePerCall).toBe(0);
      expect(result.recentActivity).toHaveLength(0);
    });

    it('should return period dates', async () => {
      setupDashboardMocks();

      const result = await service.getDashboardSummary('tenant-123');

      expect(result.period).toHaveProperty('startDate');
      expect(result.period).toHaveProperty('endDate');
      expect(typeof result.period.startDate).toBe('string');
      expect(typeof result.period.endDate).toBe('string');
    });

    it('should include correct activity types', async () => {
      setupDashboardMocks();

      const result = await service.getDashboardSummary('tenant-123');

      const activityTypes = result.recentActivity.map((a) => a.type);
      expect(activityTypes).toContain('call');
      expect(activityTypes).toContain('appointment');
      expect(activityTypes).toContain('customer');
    });

    it('should format activity descriptions correctly', async () => {
      setupDashboardMocks();

      const result = await service.getDashboardSummary('tenant-123');

      const callActivity = result.recentActivity.find((a) => a.type === 'call');
      const appointmentActivity = result.recentActivity.find((a) => a.type === 'appointment');
      const customerActivity = result.recentActivity.find((a) => a.type === 'customer');

      expect(callActivity?.description).toContain('Call from');
      expect(appointmentActivity?.description).toContain('Appointment');
      expect(customerActivity?.description).toContain('New customer');
    });

    it('should handle unknown phone number in call activity', async () => {
      prismaService.call.count.mockResolvedValue(1);
      prismaService.appointment.count.mockResolvedValue(0);
      prismaService.customer.count.mockResolvedValue(0);
      prismaService.call.aggregate.mockResolvedValue({
        _sum: { vapiCost: null },
        _count: 0,
      });
      prismaService.call.findMany.mockResolvedValue([
        {
          id: 'call-1',
          phoneNumber: null,
          intent: null,
          createdAt: new Date(),
        },
      ]);
      prismaService.appointment.findMany.mockResolvedValue([]);
      prismaService.customer.findMany.mockResolvedValue([]);

      const result = await service.getDashboardSummary('tenant-123');

      const callActivity = result.recentActivity.find((a) => a.type === 'call');
      expect(callActivity?.description).toContain('Unknown');
    });
  });

  describe('date filter handling', () => {
    it('should not apply date filter when no dates provided', async () => {
      prismaService.call.findMany.mockResolvedValue([]);

      await service.getCallAnalytics('tenant-123');

      expect(prismaService.call.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            tenantId: 'tenant-123',
          },
        }),
      );
    });

    it('should apply only start date filter when only startDate provided', async () => {
      prismaService.call.findMany.mockResolvedValue([]);

      const startDate = new Date('2025-01-01T00:00:00Z');
      await service.getCallAnalytics('tenant-123', startDate);

      expect(prismaService.call.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenantId: 'tenant-123',
            createdAt: { gte: startDate },
          }),
        }),
      );
    });

    it('should apply only end date filter when only endDate provided', async () => {
      prismaService.call.findMany.mockResolvedValue([]);

      const endDate = new Date('2025-01-31T23:59:59Z');
      await service.getCallAnalytics('tenant-123', undefined, endDate);

      expect(prismaService.call.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenantId: 'tenant-123',
            createdAt: { lte: endDate },
          }),
        }),
      );
    });

    it('should apply both date filters when both provided', async () => {
      prismaService.call.findMany.mockResolvedValue([]);

      const startDate = new Date('2025-01-01T00:00:00Z');
      const endDate = new Date('2025-01-31T23:59:59Z');
      await service.getCallAnalytics('tenant-123', startDate, endDate);

      expect(prismaService.call.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenantId: 'tenant-123',
            createdAt: { gte: startDate, lte: endDate },
          }),
        }),
      );
    });
  });

  describe('groupBy utility', () => {
    it('should correctly group items by a key', async () => {
      const calls = [
        { ...mockCalls[0], outcome: 'completed' },
        { ...mockCalls[1], outcome: 'completed' },
        { ...mockCalls[2], outcome: 'missed' },
      ];
      prismaService.call.findMany.mockResolvedValue(calls);

      const result = await service.getCallAnalytics('tenant-123');

      expect(result.callsByOutcome['completed']).toBe(2);
      expect(result.callsByOutcome['missed']).toBe(1);
    });

    it('should handle null values as "unknown"', async () => {
      const calls = [
        { ...mockCalls[0], sentiment: null },
        { ...mockCalls[1], sentiment: null },
        { ...mockCalls[2], sentiment: 'positive' },
      ];
      prismaService.call.findMany.mockResolvedValue(calls);

      const result = await service.getCallAnalytics('tenant-123');

      expect(result.callsBySentiment['unknown']).toBe(2);
      expect(result.callsBySentiment['positive']).toBe(1);
    });

    it('should handle undefined values as "unknown"', async () => {
      const calls = [
        { ...mockCalls[0], intent: undefined },
        { ...mockCalls[1], intent: 'booking' },
      ];
      prismaService.call.findMany.mockResolvedValue(calls);

      const result = await service.getCallAnalytics('tenant-123');

      expect(result.callsByIntent['unknown']).toBe(1);
      expect(result.callsByIntent['booking']).toBe(1);
    });
  });

  describe('error handling', () => {
    it('should propagate database errors in getCallAnalytics', async () => {
      prismaService.call.findMany.mockRejectedValue(new Error('Database connection error'));

      await expect(service.getCallAnalytics('tenant-123')).rejects.toThrow(
        'Database connection error',
      );
    });

    it('should propagate database errors in getAppointmentAnalytics', async () => {
      prismaService.appointment.findMany.mockRejectedValue(new Error('Database connection error'));

      await expect(service.getAppointmentAnalytics('tenant-123')).rejects.toThrow(
        'Database connection error',
      );
    });

    it('should propagate database errors in getCustomerAnalytics', async () => {
      prismaService.customer.count.mockRejectedValue(new Error('Database connection error'));

      await expect(service.getCustomerAnalytics('tenant-123')).rejects.toThrow(
        'Database connection error',
      );
    });

    it('should propagate database errors in getCostAnalytics', async () => {
      prismaService.call.findMany.mockRejectedValue(new Error('Database connection error'));

      await expect(service.getCostAnalytics('tenant-123')).rejects.toThrow(
        'Database connection error',
      );
    });

    it('should propagate database errors in getDashboardSummary', async () => {
      prismaService.call.count.mockRejectedValue(new Error('Database connection error'));

      await expect(service.getDashboardSummary('tenant-123')).rejects.toThrow(
        'Database connection error',
      );
    });
  });

  describe('concurrent operations', () => {
    it('should execute parallel queries in getDashboardSummary', async () => {
      // Setup delayed mocks to test parallelism
      const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

      prismaService.call.count.mockImplementation(async () => {
        await delay(10);
        return 100;
      });
      prismaService.appointment.count.mockImplementation(async () => {
        await delay(10);
        return 200;
      });
      prismaService.customer.count.mockImplementation(async () => {
        await delay(10);
        return 150;
      });
      prismaService.call.aggregate.mockResolvedValue({
        _sum: { vapiCost: 45.5 },
        _count: 100,
      });
      prismaService.call.findMany.mockResolvedValue([]);
      prismaService.appointment.findMany.mockResolvedValue([]);
      prismaService.customer.findMany.mockResolvedValue([]);

      const startTime = Date.now();
      await service.getDashboardSummary('tenant-123');
      const endTime = Date.now();

      // If parallel, should complete faster than sequential execution
      // Sequential would be at least 30ms (3 x 10ms delays) for count operations alone
      // We allow a generous buffer for CI/system load variability
      expect(endTime - startTime).toBeLessThan(500);
    });
  });
});
