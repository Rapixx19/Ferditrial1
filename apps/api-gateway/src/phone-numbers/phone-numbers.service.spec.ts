import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { NotFoundException, ConflictException, BadRequestException } from '@nestjs/common';
import { PhoneNumbersService } from './phone-numbers.service.js';
import { PrismaService } from '../database/prisma.service.js';
import { PhoneNumberStatuses } from './dto/phone-number.dto.js';
import {
  MockedPrismaService,
  createMockPrismaService,
} from '../common/testing/mock-prisma.types.js';

describe('PhoneNumbersService', () => {
  let service: PhoneNumbersService;
  let prismaService: MockedPrismaService;

  const mockPhoneNumber = {
    id: 'phone-1',
    phoneNumber: '+14155551234',
    type: 'voice',
    status: 'available',
    currentTenantId: null,
    assignedAt: null,
    releasedAt: null,
    coolingOffUntil: null,
    previousTenants: [],
    provider: 'twilio',
    country: 'US',
    capabilities: { voice: true, sms: true },
    monthlyFee: null,
    metadata: {},
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const mockTenant = {
    id: 'tenant-1',
    name: 'Test Business',
    email: 'test@example.com',
    phoneNumber: null,
  };

  beforeEach(async () => {
    prismaService = createMockPrismaService();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PhoneNumbersService,
        {
          provide: PrismaService,
          useValue: prismaService,
        },
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn().mockReturnValue(90),
          },
        },
      ],
    }).compile();

    service = module.get<PhoneNumbersService>(PhoneNumbersService);
  });

  describe('findAll', () => {
    it('should return paginated phone numbers', async () => {
      const phoneNumbers = [mockPhoneNumber];
      prismaService.phoneNumberPool.findMany.mockResolvedValue(phoneNumbers);
      prismaService.phoneNumberPool.count.mockResolvedValue(1);

      const result = await service.findAll(1, 20);

      expect(result.data).toHaveLength(1);
      expect(result.total).toBe(1);
      expect(result.page).toBe(1);
      expect(result.limit).toBe(20);
    });

    it('should filter by status', async () => {
      prismaService.phoneNumberPool.findMany.mockResolvedValue([]);
      prismaService.phoneNumberPool.count.mockResolvedValue(0);

      await service.findAll(1, 20, 'available');

      expect(prismaService.phoneNumberPool.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { status: 'available' },
        }),
      );
    });

    it('should filter by type', async () => {
      prismaService.phoneNumberPool.findMany.mockResolvedValue([]);
      prismaService.phoneNumberPool.count.mockResolvedValue(0);

      await service.findAll(1, 20, undefined, 'voice');

      expect(prismaService.phoneNumberPool.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { type: 'voice' },
        }),
      );
    });
  });

  describe('getAvailableNumbers', () => {
    it('should return only available numbers', async () => {
      prismaService.phoneNumberPool.findMany.mockResolvedValue([mockPhoneNumber]);

      const result = await service.getAvailableNumbers();

      expect(prismaService.phoneNumberPool.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { status: PhoneNumberStatuses.AVAILABLE },
        }),
      );
      expect(result).toHaveLength(1);
    });

    it('should filter by type when provided', async () => {
      prismaService.phoneNumberPool.findMany.mockResolvedValue([]);

      await service.getAvailableNumbers('whatsapp');

      expect(prismaService.phoneNumberPool.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { status: PhoneNumberStatuses.AVAILABLE, type: 'whatsapp' },
        }),
      );
    });
  });

  describe('getNumberByPhone', () => {
    it('should return a phone number by its E.164 format', async () => {
      prismaService.phoneNumberPool.findUnique.mockResolvedValue(mockPhoneNumber);

      const result = await service.getNumberByPhone('+14155551234');

      expect(result.phoneNumber).toBe('+14155551234');
    });

    it('should throw NotFoundException if not found', async () => {
      prismaService.phoneNumberPool.findUnique.mockResolvedValue(null);

      await expect(service.getNumberByPhone('+19999999999')).rejects.toThrow(NotFoundException);
    });
  });

  describe('addNumberToPool', () => {
    it('should add a new phone number to the pool', async () => {
      prismaService.phoneNumberPool.findUnique.mockResolvedValue(null);
      prismaService.phoneNumberPool.create.mockResolvedValue(mockPhoneNumber);

      const result = await service.addNumberToPool({
        phoneNumber: '+14155551234',
        type: 'voice',
      });

      expect(result.phoneNumber).toBe('+14155551234');
      expect(prismaService.phoneNumberPool.create).toHaveBeenCalled();
    });

    it('should throw ConflictException if number already exists', async () => {
      prismaService.phoneNumberPool.findUnique.mockResolvedValue(mockPhoneNumber);

      await expect(
        service.addNumberToPool({
          phoneNumber: '+14155551234',
          type: 'voice',
        }),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('assignNumberToTenant', () => {
    it('should assign an available number to a tenant', async () => {
      const availableNumber = { ...mockPhoneNumber, status: 'available' };
      const assignedNumber = {
        ...mockPhoneNumber,
        status: 'assigned',
        currentTenantId: 'tenant-1',
        assignedAt: new Date(),
      };

      prismaService.phoneNumberPool.findUnique.mockResolvedValue(availableNumber);
      prismaService.tenant.findUnique.mockResolvedValue(mockTenant);
      prismaService.phoneNumberPool.update.mockResolvedValue(assignedNumber);
      prismaService.tenant.update.mockResolvedValue({ ...mockTenant, phoneNumber: '+14155551234' });

      const result = await service.assignNumberToTenant('+14155551234', 'tenant-1');

      expect(result.status).toBe('assigned');
      expect(result.currentTenantId).toBe('tenant-1');
    });

    it('should throw NotFoundException if phone number not found', async () => {
      prismaService.phoneNumberPool.findUnique.mockResolvedValue(null);

      await expect(service.assignNumberToTenant('+19999999999', 'tenant-1')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw BadRequestException if number is not available', async () => {
      const assignedNumber = { ...mockPhoneNumber, status: 'assigned' };
      prismaService.phoneNumberPool.findUnique.mockResolvedValue(assignedNumber);

      await expect(service.assignNumberToTenant('+14155551234', 'tenant-1')).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should throw NotFoundException if tenant not found', async () => {
      prismaService.phoneNumberPool.findUnique.mockResolvedValue(mockPhoneNumber);
      prismaService.tenant.findUnique.mockResolvedValue(null);

      await expect(service.assignNumberToTenant('+14155551234', 'invalid-tenant')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('releaseNumberFromTenant', () => {
    it('should release a number and start cooling-off period', async () => {
      const assignedNumber = {
        ...mockPhoneNumber,
        status: 'assigned',
        currentTenantId: 'tenant-1',
        assignedAt: new Date(),
      };
      const releasedNumber = {
        ...mockPhoneNumber,
        status: 'cooling_off',
        currentTenantId: null,
        releasedAt: new Date(),
        coolingOffUntil: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000),
      };

      prismaService.phoneNumberPool.findUnique.mockResolvedValue(assignedNumber);
      prismaService.tenant.findUnique.mockResolvedValue(mockTenant);
      prismaService.phoneNumberPool.update.mockResolvedValue(releasedNumber);
      prismaService.tenant.update.mockResolvedValue({ ...mockTenant, phoneNumber: null });

      const result = await service.releaseNumberFromTenant('+14155551234', 'cancellation');

      expect(result.status).toBe('cooling_off');
      expect(result.currentTenantId).toBeNull();
    });

    it('should throw NotFoundException if phone number not found', async () => {
      prismaService.phoneNumberPool.findUnique.mockResolvedValue(null);

      await expect(service.releaseNumberFromTenant('+19999999999', 'cancellation')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw BadRequestException if number is not assigned', async () => {
      prismaService.phoneNumberPool.findUnique.mockResolvedValue(mockPhoneNumber);

      await expect(service.releaseNumberFromTenant('+14155551234', 'cancellation')).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('processCoolingOffNumbers', () => {
    it('should make expired cooling-off numbers available', async () => {
      prismaService.phoneNumberPool.updateMany.mockResolvedValue({ count: 3 });

      const result = await service.processCoolingOffNumbers();

      expect(result).toBe(3);
      expect(prismaService.phoneNumberPool.updateMany).toHaveBeenCalledWith({
        where: {
          status: PhoneNumberStatuses.COOLING_OFF,
          coolingOffUntil: { lte: expect.any(Date) },
        },
        data: {
          status: PhoneNumberStatuses.AVAILABLE,
          coolingOffUntil: null,
        },
      });
    });

    it('should return 0 when no numbers to process', async () => {
      prismaService.phoneNumberPool.updateMany.mockResolvedValue({ count: 0 });

      const result = await service.processCoolingOffNumbers();

      expect(result).toBe(0);
    });
  });

  describe('retireNumber', () => {
    it('should retire an available phone number', async () => {
      prismaService.phoneNumberPool.findUnique.mockResolvedValue(mockPhoneNumber);
      prismaService.phoneNumberPool.update.mockResolvedValue({
        ...mockPhoneNumber,
        status: 'retired',
      });

      await service.retireNumber('+14155551234');

      expect(prismaService.phoneNumberPool.update).toHaveBeenCalledWith({
        where: { phoneNumber: '+14155551234' },
        data: { status: PhoneNumberStatuses.RETIRED },
      });
    });

    it('should throw NotFoundException if phone number not found', async () => {
      prismaService.phoneNumberPool.findUnique.mockResolvedValue(null);

      await expect(service.retireNumber('+19999999999')).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException if number is assigned', async () => {
      const assignedNumber = { ...mockPhoneNumber, status: 'assigned' };
      prismaService.phoneNumberPool.findUnique.mockResolvedValue(assignedNumber);

      await expect(service.retireNumber('+14155551234')).rejects.toThrow(BadRequestException);
    });
  });

  describe('getNumberHistory', () => {
    it('should return the assignment history of a phone number', async () => {
      const numberWithHistory = {
        ...mockPhoneNumber,
        previousTenants: [
          {
            tenantId: 'tenant-old',
            tenantName: 'Old Business',
            assignedAt: '2024-01-01T00:00:00Z',
            releasedAt: '2024-06-01T00:00:00Z',
            reason: 'cancellation',
          },
        ],
      };
      prismaService.phoneNumberPool.findUnique.mockResolvedValue(numberWithHistory);

      const result = await service.getNumberHistory('+14155551234');

      expect(result.phoneNumber).toBe('+14155551234');
      expect(result.previousTenants).toHaveLength(1);
    });

    it('should throw NotFoundException if phone number not found', async () => {
      prismaService.phoneNumberPool.findUnique.mockResolvedValue(null);

      await expect(service.getNumberHistory('+19999999999')).rejects.toThrow(NotFoundException);
    });
  });
});
