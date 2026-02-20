import 'reflect-metadata';
import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service.js';
import {
  AddPhoneNumberDto,
  PhoneNumberPoolResponse,
  PhoneNumberListResponse,
  PhoneNumberHistoryResponse,
  PhoneNumberStatuses,
  PreviousTenantEntry,
} from './dto/phone-number.dto.js';

@Injectable()
export class PhoneNumbersService {
  private readonly logger = new Logger(PhoneNumbersService.name);
  private readonly coolingOffDays: number;

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
  ) {
    this.coolingOffDays = this.configService.get<number>('PHONE_NUMBER_COOLING_OFF_DAYS', 90);
  }

  /**
   * Get all phone numbers in the pool with optional filtering
   */
  async findAll(
    page = 1,
    limit = 20,
    status?: string,
    type?: string,
  ): Promise<PhoneNumberListResponse> {
    const skip = (page - 1) * limit;

    const where: Prisma.PhoneNumberPoolWhereInput = {};
    if (status) {
      where.status = status;
    }
    if (type) {
      where.type = type;
    }

    const [numbers, total] = await Promise.all([
      this.prisma.phoneNumberPool.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.phoneNumberPool.count({ where }),
    ]);

    return {
      data: numbers.map((n) => this.mapToResponse(n)),
      total,
      page,
      limit,
    };
  }

  /**
   * Get available phone numbers, optionally filtered by type
   */
  async getAvailableNumbers(type?: string): Promise<PhoneNumberPoolResponse[]> {
    const where: Prisma.PhoneNumberPoolWhereInput = {
      status: PhoneNumberStatuses.AVAILABLE,
    };

    if (type) {
      where.type = type;
    }

    const numbers = await this.prisma.phoneNumberPool.findMany({
      where,
      orderBy: { createdAt: 'asc' },
    });

    return numbers.map((n) => this.mapToResponse(n));
  }

  /**
   * Get a phone number by its E.164 formatted number
   */
  async getNumberByPhone(phoneNumber: string): Promise<PhoneNumberPoolResponse> {
    const number = await this.prisma.phoneNumberPool.findUnique({
      where: { phoneNumber },
    });

    if (!number) {
      throw new NotFoundException(`Phone number ${phoneNumber} not found in pool`);
    }

    return this.mapToResponse(number);
  }

  /**
   * Add a new phone number to the pool
   */
  async addNumberToPool(dto: AddPhoneNumberDto): Promise<PhoneNumberPoolResponse> {
    // Check for duplicate
    const existing = await this.prisma.phoneNumberPool.findUnique({
      where: { phoneNumber: dto.phoneNumber },
    });

    if (existing) {
      throw new ConflictException(`Phone number ${dto.phoneNumber} already exists in pool`);
    }

    const number = await this.prisma.phoneNumberPool.create({
      data: {
        phoneNumber: dto.phoneNumber,
        type: dto.type,
        status: PhoneNumberStatuses.AVAILABLE,
        provider: dto.provider || 'twilio',
        country: dto.country || null,
        capabilities: (dto.capabilities || {}) as Prisma.InputJsonValue,
        monthlyFee: dto.monthlyFee || null,
        metadata: (dto.metadata || {}) as Prisma.InputJsonValue,
      },
    });

    this.logger.log(`Phone number added to pool: ${dto.phoneNumber}`);

    return this.mapToResponse(number);
  }

  /**
   * Retire a phone number from the pool (permanently remove from service)
   */
  async retireNumber(phoneNumber: string): Promise<void> {
    const number = await this.prisma.phoneNumberPool.findUnique({
      where: { phoneNumber },
    });

    if (!number) {
      throw new NotFoundException(`Phone number ${phoneNumber} not found in pool`);
    }

    if (number.status === PhoneNumberStatuses.ASSIGNED) {
      throw new BadRequestException('Cannot retire an assigned phone number. Release it first.');
    }

    await this.prisma.phoneNumberPool.update({
      where: { phoneNumber },
      data: {
        status: PhoneNumberStatuses.RETIRED,
      },
    });

    this.logger.log(`Phone number retired: ${phoneNumber}`);
  }

  /**
   * Assign a phone number to a tenant
   */
  async assignNumberToTenant(
    phoneNumber: string,
    tenantId: string,
  ): Promise<PhoneNumberPoolResponse> {
    const number = await this.prisma.phoneNumberPool.findUnique({
      where: { phoneNumber },
    });

    if (!number) {
      throw new NotFoundException(`Phone number ${phoneNumber} not found in pool`);
    }

    if (number.status !== PhoneNumberStatuses.AVAILABLE) {
      throw new BadRequestException(
        `Phone number ${phoneNumber} is not available (current status: ${number.status})`,
      );
    }

    // Verify tenant exists
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
    });

    if (!tenant) {
      throw new NotFoundException(`Tenant ${tenantId} not found`);
    }

    // Update the phone number pool entry
    const updatedNumber = await this.prisma.phoneNumberPool.update({
      where: { phoneNumber },
      data: {
        status: PhoneNumberStatuses.ASSIGNED,
        currentTenantId: tenantId,
        assignedAt: new Date(),
        releasedAt: null,
        coolingOffUntil: null,
      },
    });

    // Also update the tenant's phone number
    await this.prisma.tenant.update({
      where: { id: tenantId },
      data: { phoneNumber },
    });

    this.logger.log(`Phone number ${phoneNumber} assigned to tenant ${tenant.name} (${tenantId})`);

    return this.mapToResponse(updatedNumber);
  }

  /**
   * Release a phone number from a tenant (starts cooling-off period)
   */
  async releaseNumberFromTenant(
    phoneNumber: string,
    reason: string,
  ): Promise<PhoneNumberPoolResponse> {
    const number = await this.prisma.phoneNumberPool.findUnique({
      where: { phoneNumber },
    });

    if (!number) {
      throw new NotFoundException(`Phone number ${phoneNumber} not found in pool`);
    }

    if (number.status !== PhoneNumberStatuses.ASSIGNED) {
      throw new BadRequestException(`Phone number ${phoneNumber} is not currently assigned`);
    }

    if (!number.currentTenantId) {
      throw new BadRequestException(`Phone number ${phoneNumber} has no assigned tenant`);
    }

    // Get tenant info for history
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: number.currentTenantId },
    });

    // Calculate cooling-off end date
    const coolingOffUntil = new Date();
    coolingOffUntil.setDate(coolingOffUntil.getDate() + this.coolingOffDays);

    // Prepare previous tenant entry
    const previousTenants = (number.previousTenants as unknown as PreviousTenantEntry[]) || [];
    const newEntry: PreviousTenantEntry = {
      tenantId: number.currentTenantId,
      tenantName: tenant?.name || 'Unknown',
      assignedAt: number.assignedAt?.toISOString() || new Date().toISOString(),
      releasedAt: new Date().toISOString(),
      reason,
    };
    previousTenants.push(newEntry);

    // Update the phone number pool entry
    const updatedNumber = await this.prisma.phoneNumberPool.update({
      where: { phoneNumber },
      data: {
        status: PhoneNumberStatuses.COOLING_OFF,
        currentTenantId: null,
        releasedAt: new Date(),
        coolingOffUntil,
        previousTenants: previousTenants as unknown as Prisma.InputJsonValue,
      },
    });

    // Clear the tenant's phone number
    if (tenant) {
      await this.prisma.tenant.update({
        where: { id: tenant.id },
        data: { phoneNumber: null },
      });
    }

    this.logger.log(
      `Phone number ${phoneNumber} released from tenant ${tenant?.name || number.currentTenantId}. Cooling off until ${coolingOffUntil.toISOString()}`,
    );

    return this.mapToResponse(updatedNumber);
  }

  /**
   * Get all phone numbers assigned to a specific tenant
   */
  async getNumbersByTenant(tenantId: string): Promise<PhoneNumberPoolResponse[]> {
    const numbers = await this.prisma.phoneNumberPool.findMany({
      where: {
        currentTenantId: tenantId,
        status: PhoneNumberStatuses.ASSIGNED,
      },
    });

    return numbers.map((n) => this.mapToResponse(n));
  }

  /**
   * Get the assignment history for a phone number
   */
  async getNumberHistory(phoneNumber: string): Promise<PhoneNumberHistoryResponse> {
    const number = await this.prisma.phoneNumberPool.findUnique({
      where: { phoneNumber },
    });

    if (!number) {
      throw new NotFoundException(`Phone number ${phoneNumber} not found in pool`);
    }

    let currentTenant = null;
    if (number.currentTenantId && number.assignedAt) {
      const tenant = await this.prisma.tenant.findUnique({
        where: { id: number.currentTenantId },
      });
      if (tenant) {
        currentTenant = {
          id: tenant.id,
          name: tenant.name,
          assignedAt: number.assignedAt,
        };
      }
    }

    return {
      phoneNumber: number.phoneNumber,
      currentStatus: number.status,
      currentTenant,
      previousTenants: (number.previousTenants as unknown as PreviousTenantEntry[]) || [],
      createdAt: number.createdAt,
    };
  }

  /**
   * Get all phone numbers currently in cooling-off period
   */
  async getCoolingOffNumbers(): Promise<PhoneNumberPoolResponse[]> {
    const numbers = await this.prisma.phoneNumberPool.findMany({
      where: {
        status: PhoneNumberStatuses.COOLING_OFF,
      },
      orderBy: { coolingOffUntil: 'asc' },
    });

    return numbers.map((n) => this.mapToResponse(n));
  }

  /**
   * Process cooling-off numbers and make them available again
   * This is called by the scheduler
   */
  async processCoolingOffNumbers(): Promise<number> {
    const now = new Date();

    const result = await this.prisma.phoneNumberPool.updateMany({
      where: {
        status: PhoneNumberStatuses.COOLING_OFF,
        coolingOffUntil: {
          lte: now,
        },
      },
      data: {
        status: PhoneNumberStatuses.AVAILABLE,
        coolingOffUntil: null,
      },
    });

    if (result.count > 0) {
      this.logger.log(
        `${result.count} phone number(s) released from cooling-off and made available`,
      );
    }

    return result.count;
  }

  /**
   * Map database entity to response type
   */
  private mapToResponse(number: {
    id: string;
    phoneNumber: string;
    type: string;
    status: string;
    currentTenantId: string | null;
    assignedAt: Date | null;
    releasedAt: Date | null;
    coolingOffUntil: Date | null;
    previousTenants: unknown;
    provider: string;
    country: string | null;
    capabilities: unknown;
    monthlyFee: Prisma.Decimal | null;
    metadata: unknown;
    createdAt: Date;
    updatedAt: Date;
  }): PhoneNumberPoolResponse {
    return {
      id: number.id,
      phoneNumber: number.phoneNumber,
      type: number.type,
      status: number.status,
      currentTenantId: number.currentTenantId,
      assignedAt: number.assignedAt,
      releasedAt: number.releasedAt,
      coolingOffUntil: number.coolingOffUntil,
      previousTenants: (number.previousTenants as unknown as PreviousTenantEntry[]) || [],
      provider: number.provider,
      country: number.country,
      capabilities: number.capabilities as Record<string, unknown>,
      monthlyFee: number.monthlyFee ? Number(number.monthlyFee) : null,
      metadata: number.metadata as Record<string, unknown>,
      createdAt: number.createdAt,
      updatedAt: number.updatedAt,
    };
  }
}
