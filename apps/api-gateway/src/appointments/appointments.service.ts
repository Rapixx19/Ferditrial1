import 'reflect-metadata';
import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';
import { PrismaService } from '../database/prisma.service.js';
import { RealtimeService } from '../realtime/realtime.service.js';
import { WebhooksOutboundService } from '../webhooks-outbound/webhooks-outbound.service.js';
import { StaffService } from '../staff/staff.service.js';
import {
  CreateAppointmentDto,
  UpdateAppointmentDto,
  AppointmentResponse,
  AppointmentListResponse,
  AvailabilitySlot,
} from './dto/appointment.dto.js';
import { RescheduleAppointmentDto, RescheduleAppointmentResponse } from './dto/reschedule.dto.js';
import {
  BusinessHoursConfig,
  DayBusinessHours,
  DEFAULT_BUSINESS_HOURS,
} from '../tenants/dto/tenant.dto.js';
import {
  timezoneToUtc,
  utcToTimezone,
  isValidTimezone,
  getTimezoneInfo,
  getDayOfWeekInTimezone,
  createDateInTimezone,
  startOfDayInTimezone,
  endOfDayInTimezone,
  DEFAULT_TIMEZONE,
} from '../common/utils/timezone.util.js';

// Type for Prisma transaction client
type TransactionClient = Omit<
  PrismaClient,
  '$connect' | '$disconnect' | '$on' | '$transaction' | '$use' | '$extends'
>;

/**
 * Parsed business hours with Date objects for a specific day
 */
interface ParsedBusinessHours {
  start: Date;
  end: Date;
  closed: boolean;
}

/**
 * Interface representing a staff break period
 */
interface StaffBreak {
  start: string; // HH:mm format
  end: string; // HH:mm format
}

/**
 * Interface representing staff availability rules for a specific day
 */
interface StaffDayAvailability {
  start?: string; // Working hours start (HH:mm)
  end?: string; // Working hours end (HH:mm)
  closed?: boolean; // Whether staff is unavailable this day
  breaks?: StaffBreak[]; // Break periods during the day
}

/**
 * Result of staff availability validation
 */
interface StaffAvailabilityValidation {
  isAvailable: boolean;
  reason?: string;
}

@Injectable()
export class AppointmentsService {
  private readonly logger = new Logger(AppointmentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly realtimeService: RealtimeService,
    private readonly webhooksOutbound: WebhooksOutboundService,
    private readonly staffService: StaffService,
  ) {}

  async create(dto: CreateAppointmentDto & { tenantId: string }): Promise<AppointmentResponse> {
    const tenantId = dto.tenantId;

    // Validate timezone if explicitly provided (quick sync check)
    if (dto.timezone && !isValidTimezone(dto.timezone)) {
      throw new BadRequestException(
        `Invalid timezone: ${dto.timezone}. Use IANA timezone format (e.g., 'America/New_York')`,
      );
    }

    // Build parallel queries for initial data fetching to reduce round trips
    // Fetch tenant (with settings for timezone), location (for timezone), and service (for buffers) in parallel
    const [tenant, location, service] = await Promise.all([
      // Always fetch tenant with settings for timezone resolution
      this.prisma.tenant.findUnique({
        where: { id: tenantId },
        select: { id: true, settings: true },
      }),
      // Fetch location if provided (for timezone)
      dto.locationId
        ? this.prisma.location.findUnique({
            where: { id: dto.locationId },
            select: { id: true, timezone: true },
          })
        : Promise.resolve(null),
      // Fetch service if provided (for buffer times)
      dto.serviceId
        ? this.prisma.service.findUnique({
            where: { id: dto.serviceId },
            select: { id: true, bufferBeforeMinutes: true, bufferAfterMinutes: true },
          })
        : Promise.resolve(null),
    ]);

    // Verify tenant exists
    if (!tenant) {
      throw new NotFoundException('Tenant not found');
    }

    // Resolve timezone using pre-fetched data (no additional queries needed)
    let appointmentTimezone = DEFAULT_TIMEZONE;
    if (dto.timezone && isValidTimezone(dto.timezone)) {
      appointmentTimezone = dto.timezone;
    } else if (location?.timezone && isValidTimezone(location.timezone)) {
      appointmentTimezone = location.timezone;
    } else {
      const settings = (tenant.settings as Record<string, unknown>) || {};
      const tenantTimezone = settings.timezone as string | undefined;
      if (tenantTimezone && isValidTimezone(tenantTimezone)) {
        appointmentTimezone = tenantTimezone;
      }
    }

    // Convert times to UTC if they're in local timezone
    let startTime: Date;
    let endTime: Date;

    if (dto.timesAreUtc) {
      // Times are already in UTC
      startTime = new Date(dto.startTime);
      endTime = new Date(dto.endTime);
    } else {
      // Times are in local timezone, convert to UTC
      startTime = timezoneToUtc(dto.startTime, appointmentTimezone);
      endTime = timezoneToUtc(dto.endTime, appointmentTimezone);
    }

    // Validate start time is before end time
    if (startTime >= endTime) {
      throw new BadRequestException('Start time must be before end time');
    }

    // Validate staff availability if staff is specified
    if (dto.staffId) {
      await this.ensureStaffAvailable(dto.staffId, tenantId, startTime, endTime);
    }

    // Get service buffer times from pre-fetched service data
    const bufferBefore = service?.bufferBeforeMinutes || 0;
    const bufferAfter = service?.bufferAfterMinutes || 0;

    // Calculate effective time range including buffers
    const effectiveStart = new Date(startTime.getTime() - bufferBefore * 60000);
    const effectiveEnd = new Date(endTime.getTime() + bufferAfter * 60000);

    // Use a serializable transaction with row-level locking to prevent race conditions
    // This ensures atomic check-then-insert for overlapping appointment prevention
    const appointment = await this.prisma.$transaction(
      async (tx) => {
        // Check for overlapping appointments with FOR UPDATE lock (if staff is specified)
        if (dto.staffId) {
          await this.checkOverlappingAppointmentsWithLock(
            tx,
            tenantId,
            dto.staffId,
            effectiveStart,
            effectiveEnd,
            null, // No appointment to exclude (new appointment)
          );
        }

        // Create the appointment within the same transaction
        // Store timezone in metadata for later reference
        const appointmentMetadata = {
          ...(dto.metadata || {}),
          timezone: appointmentTimezone,
        };

        return tx.appointment.create({
          data: {
            tenantId,
            locationId: dto.locationId || null,
            customerId: dto.customerId || null,
            serviceId: dto.serviceId || null,
            staffId: dto.staffId || null,
            startTime,
            endTime,
            status: dto.status || 'scheduled',
            notes: dto.notes || null,
            price: dto.price ? new Prisma.Decimal(dto.price) : null,
            metadata: appointmentMetadata as Prisma.InputJsonValue,
          },
        });
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        timeout: 10000, // 10 second timeout
      },
    );

    this.logger.log(
      `Appointment created: ${appointment.id} at ${startTime.toISOString()} (timezone: ${appointmentTimezone})`,
    );

    // Fire webhook event for appointment created
    this.webhooksOutbound.onAppointmentCreated(tenantId, {
      appointmentId: appointment.id,
      customerId: appointment.customerId || '',
      serviceId: appointment.serviceId || undefined,
      staffId: appointment.staffId || undefined,
      startTime: appointment.startTime.toISOString(),
      endTime: appointment.endTime.toISOString(),
      status: appointment.status,
    });

    return this.mapToResponseWithTimezone(appointment, appointmentTimezone);
  }

  async findAllByTenant(
    tenantId: string,
    page = 1,
    limit = 20,
    startDate?: string,
    endDate?: string,
    status?: string,
    customerId?: string,
    staffId?: string,
    includeDeleted = false,
  ): Promise<AppointmentListResponse> {
    const skip = (page - 1) * limit;

    const where: Prisma.AppointmentWhereInput = {
      tenantId,
      ...(startDate && { startTime: { gte: new Date(startDate) } }),
      ...(endDate && { endTime: { lte: new Date(endDate) } }),
      ...(status && { status }),
      ...(customerId && { customerId }),
      ...(staffId && { staffId }),
      // Filter out soft-deleted records unless includeDeleted is true
      ...(!includeDeleted && { deletedAt: null }),
    };

    const [appointments, total] = await Promise.all([
      this.prisma.appointment.findMany({
        where,
        skip,
        take: limit,
        orderBy: { startTime: 'asc' },
        include: { location: true },
      }),
      this.prisma.appointment.count({ where }),
    ]);

    return {
      data: appointments.map((appt) => {
        const timezone = this.extractTimezoneFromAppointment(appt, appt.location?.timezone);
        return this.mapToResponseWithTimezone(appt, timezone);
      }),
      total,
      page,
      limit,
    };
  }

  async findOne(
    id: string,
    tenantId: string,
    includeDeleted = false,
  ): Promise<AppointmentResponse> {
    const appointment = await this.prisma.appointment.findFirst({
      where: {
        id,
        tenantId,
        ...(!includeDeleted && { deletedAt: null }),
      },
      include: { location: true },
    });

    if (!appointment) {
      throw new NotFoundException('Appointment not found');
    }

    const timezone = this.extractTimezoneFromAppointment(
      appointment,
      appointment.location?.timezone,
    );
    return this.mapToResponseWithTimezone(appointment, timezone);
  }

  async findByCustomer(
    tenantId: string,
    customerId: string,
    page = 1,
    limit = 20,
    includeDeleted = false,
  ): Promise<AppointmentListResponse> {
    const skip = (page - 1) * limit;

    const where: Prisma.AppointmentWhereInput = {
      tenantId,
      customerId,
      ...(!includeDeleted && { deletedAt: null }),
    };

    const [appointments, total] = await Promise.all([
      this.prisma.appointment.findMany({
        where,
        skip,
        take: limit,
        orderBy: { startTime: 'desc' },
        include: { location: true },
      }),
      this.prisma.appointment.count({ where }),
    ]);

    return {
      data: appointments.map((appt) => {
        const timezone = this.extractTimezoneFromAppointment(appt, appt.location?.timezone);
        return this.mapToResponseWithTimezone(appt, timezone);
      }),
      total,
      page,
      limit,
    };
  }

  async getUpcoming(tenantId: string, customerId: string): Promise<AppointmentResponse[]> {
    const now = new Date();

    const appointments = await this.prisma.appointment.findMany({
      where: {
        tenantId,
        customerId,
        startTime: { gte: now },
        status: { in: ['scheduled', 'confirmed'] },
        deletedAt: null,
      },
      orderBy: { startTime: 'asc' },
      take: 5,
      include: { location: true },
    });

    return appointments.map((appt) => {
      const timezone = this.extractTimezoneFromAppointment(appt, appt.location?.timezone);
      return this.mapToResponseWithTimezone(appt, timezone);
    });
  }

  async update(
    id: string,
    tenantId: string,
    dto: UpdateAppointmentDto,
  ): Promise<AppointmentResponse> {
    const existing = await this.prisma.appointment.findFirst({
      where: { id, tenantId },
      include: { location: true },
    });

    if (!existing) {
      throw new NotFoundException('Appointment not found');
    }

    // Determine the timezone to use for this update
    const updateTimezone = await this.resolveAppointmentTimezone(
      dto.timezone,
      dto.locationId || existing.locationId,
      tenantId,
    );

    // Validate timezone if explicitly provided
    if (dto.timezone && !isValidTimezone(dto.timezone)) {
      throw new BadRequestException(
        `Invalid timezone: ${dto.timezone}. Use IANA timezone format (e.g., 'America/New_York')`,
      );
    }

    // Convert times to UTC if they're in local timezone
    let startTime: Date;
    let endTime: Date;

    if (dto.startTime) {
      startTime = dto.timesAreUtc
        ? new Date(dto.startTime)
        : timezoneToUtc(dto.startTime, updateTimezone);
    } else {
      startTime = existing.startTime;
    }

    if (dto.endTime) {
      endTime = dto.timesAreUtc
        ? new Date(dto.endTime)
        : timezoneToUtc(dto.endTime, updateTimezone);
    } else {
      endTime = existing.endTime;
    }

    // Validate times
    if (startTime >= endTime) {
      throw new BadRequestException('Start time must be before end time');
    }

    // Validate staff availability if staff is assigned and time/staff is being changed
    const staffIdToCheck = dto.staffId !== undefined ? dto.staffId : existing.staffId;
    const needsAvailabilityCheck = staffIdToCheck && (dto.staffId || dto.startTime || dto.endTime);
    if (needsAvailabilityCheck && staffIdToCheck) {
      await this.ensureStaffAvailable(staffIdToCheck, tenantId, startTime, endTime);
    }

    // Get service buffer times
    const serviceId = dto.serviceId !== undefined ? dto.serviceId : existing.serviceId;
    let bufferBefore = 0;
    let bufferAfter = 0;
    if (serviceId) {
      const service = await this.prisma.service.findUnique({
        where: { id: serviceId },
      });
      if (service) {
        bufferBefore = service.bufferBeforeMinutes;
        bufferAfter = service.bufferAfterMinutes;
      }
    }

    // Calculate effective time range including buffers
    const effectiveStart = new Date(startTime.getTime() - bufferBefore * 60000);
    const effectiveEnd = new Date(endTime.getTime() + bufferAfter * 60000);

    // Determine if we need to check for overlaps (staff or time is being changed)
    const staffId = dto.staffId !== undefined ? dto.staffId : existing.staffId;
    const needsOverlapCheck =
      staffId && (dto.staffId || dto.startTime || dto.endTime || dto.serviceId);

    // Build update data
    const updateData: Prisma.AppointmentUpdateInput = {};

    if (dto.locationId !== undefined)
      updateData.location = dto.locationId
        ? { connect: { id: dto.locationId } }
        : { disconnect: true };
    if (dto.customerId !== undefined)
      updateData.customer = dto.customerId
        ? { connect: { id: dto.customerId } }
        : { disconnect: true };
    if (dto.serviceId !== undefined)
      updateData.service = dto.serviceId
        ? { connect: { id: dto.serviceId } }
        : { disconnect: true };
    if (dto.staffId !== undefined)
      updateData.staff = dto.staffId ? { connect: { id: dto.staffId } } : { disconnect: true };
    if (dto.startTime !== undefined) updateData.startTime = startTime;
    if (dto.endTime !== undefined) updateData.endTime = endTime;
    if (dto.status !== undefined) updateData.status = dto.status;
    if (dto.confirmationStatus !== undefined)
      updateData.confirmationStatus = dto.confirmationStatus;
    if (dto.notes !== undefined) updateData.notes = dto.notes;
    if (dto.price !== undefined) updateData.price = new Prisma.Decimal(dto.price);

    // Update metadata with timezone if times are being updated
    const existingMetadata = (existing.metadata as Record<string, unknown>) || {};
    const newMetadata = {
      ...existingMetadata,
      ...(dto.metadata || {}),
      ...(dto.startTime || dto.endTime ? { timezone: updateTimezone } : {}),
    };
    updateData.metadata = newMetadata as Prisma.InputJsonValue;

    // Use a serializable transaction with row-level locking to prevent race conditions
    const appointment = await this.prisma.$transaction(
      async (tx) => {
        // Check for overlapping appointments with FOR UPDATE lock if needed
        if (needsOverlapCheck && staffId) {
          await this.checkOverlappingAppointmentsWithLock(
            tx,
            tenantId,
            staffId,
            effectiveStart,
            effectiveEnd,
            id, // Exclude the current appointment being updated
          );
        }

        // Update the appointment within the same transaction
        return tx.appointment.update({
          where: { id },
          data: updateData,
        });
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        timeout: 10000, // 10 second timeout
      },
    );

    this.logger.log(`Appointment updated: ${appointment.id}`);

    // Fire webhook event for appointment updated
    // Check if this is a cancellation
    if (dto.status === 'cancelled') {
      this.webhooksOutbound.onAppointmentCancelled(tenantId, {
        appointmentId: appointment.id,
        customerId: appointment.customerId || '',
        startTime: appointment.startTime.toISOString(),
      });
    } else if (dto.status === 'confirmed' || dto.confirmationStatus === 'confirmed') {
      this.webhooksOutbound.onAppointmentConfirmed(tenantId, {
        appointmentId: appointment.id,
        customerId: appointment.customerId || '',
        startTime: appointment.startTime.toISOString(),
        confirmedAt: new Date().toISOString(),
      });
    } else {
      this.webhooksOutbound.onAppointmentUpdated(tenantId, {
        appointmentId: appointment.id,
        customerId: appointment.customerId || undefined,
        serviceId: appointment.serviceId || undefined,
        staffId: appointment.staffId || undefined,
        startTime: appointment.startTime.toISOString(),
        endTime: appointment.endTime.toISOString(),
        status: appointment.status,
      });
    }

    const responseTimezone = this.extractTimezoneFromAppointment(
      appointment,
      existing.location?.timezone,
    );
    return this.mapToResponseWithTimezone(appointment, responseTimezone);
  }

  async confirm(id: string, tenantId: string): Promise<AppointmentResponse> {
    return this.update(id, tenantId, { status: 'confirmed', confirmationStatus: 'confirmed' });
  }

  async cancel(id: string, tenantId: string): Promise<AppointmentResponse> {
    return this.update(id, tenantId, { status: 'cancelled' });
  }

  async complete(id: string, tenantId: string): Promise<AppointmentResponse> {
    return this.update(id, tenantId, { status: 'completed' });
  }

  async markNoShow(id: string, tenantId: string): Promise<AppointmentResponse> {
    return this.update(id, tenantId, { status: 'no_show' });
  }

  /**
   * Reschedules an appointment to a new date/time.
   * Tracks the original appointment date in metadata and emits a real-time event.
   * Uses atomic transaction with row-level locking to prevent race conditions.
   *
   * @param id - The appointment ID to reschedule
   * @param tenantId - The tenant ID
   * @param dto - The reschedule details including new times
   * @returns The rescheduled appointment with original date info
   */
  async reschedule(
    id: string,
    tenantId: string,
    dto: RescheduleAppointmentDto,
  ): Promise<RescheduleAppointmentResponse> {
    const existing = await this.prisma.appointment.findFirst({
      where: { id, tenantId },
    });

    if (!existing) {
      throw new NotFoundException('Appointment not found');
    }

    // Validate the appointment can be rescheduled
    if (['cancelled', 'completed', 'no_show'].includes(existing.status)) {
      throw new BadRequestException(
        `Cannot reschedule appointment with status: ${existing.status}`,
      );
    }

    const newStartTime = new Date(dto.newStartTime);
    const newEndTime = new Date(dto.newEndTime);

    // Validate new times
    if (newStartTime >= newEndTime) {
      throw new BadRequestException('New start time must be before new end time');
    }

    // Validate staff availability for the new time slot if staff is assigned
    if (existing.staffId) {
      await this.ensureStaffAvailable(existing.staffId, tenantId, newStartTime, newEndTime);
    }

    // Get service buffer times if service is specified
    let bufferBefore = 0;
    let bufferAfter = 0;
    if (existing.serviceId) {
      const service = await this.prisma.service.findUnique({
        where: { id: existing.serviceId },
      });
      if (service) {
        bufferBefore = service.bufferBeforeMinutes;
        bufferAfter = service.bufferAfterMinutes;
      }
    }

    // Calculate effective time range including buffers
    const effectiveStart = new Date(newStartTime.getTime() - bufferBefore * 60000);
    const effectiveEnd = new Date(newEndTime.getTime() + bufferAfter * 60000);

    // Get existing metadata and update reschedule tracking
    const existingMetadata = (existing.metadata as Record<string, unknown>) || {};
    const rescheduleHistory =
      (existingMetadata.rescheduleHistory as Array<{
        originalStartTime: string;
        originalEndTime: string;
        rescheduledAt: string;
        reason?: string;
      }>) || [];

    // Track original dates (use existing original if this is a re-reschedule)
    const originalStartTime = existingMetadata.originalStartTime
      ? new Date(existingMetadata.originalStartTime as string)
      : existing.startTime;
    const originalEndTime = existingMetadata.originalEndTime
      ? new Date(existingMetadata.originalEndTime as string)
      : existing.endTime;

    // Add to reschedule history
    rescheduleHistory.push({
      originalStartTime: existing.startTime.toISOString(),
      originalEndTime: existing.endTime.toISOString(),
      rescheduledAt: new Date().toISOString(),
      reason: dto.rescheduleReason,
    });

    const rescheduleCount = rescheduleHistory.length;

    // Use a serializable transaction with row-level locking to prevent race conditions
    const updatedAppointment = await this.prisma.$transaction(
      async (tx) => {
        // Check for overlapping appointments with FOR UPDATE lock if staff is assigned
        if (existing.staffId) {
          await this.checkOverlappingAppointmentsWithLock(
            tx,
            tenantId,
            existing.staffId,
            effectiveStart,
            effectiveEnd,
            id, // Exclude the current appointment being rescheduled
          );
        }

        // Update the appointment within the same transaction
        return tx.appointment.update({
          where: { id },
          data: {
            startTime: newStartTime,
            endTime: newEndTime,
            confirmationStatus: 'pending', // Reset confirmation status
            metadata: {
              ...existingMetadata,
              originalStartTime: originalStartTime.toISOString(),
              originalEndTime: originalEndTime.toISOString(),
              rescheduleHistory,
              rescheduleCount,
              lastRescheduledAt: new Date().toISOString(),
            } as Prisma.InputJsonValue,
          },
        });
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        timeout: 10000, // 10 second timeout
      },
    );

    this.logger.log(
      `Appointment ${id} rescheduled from ${existing.startTime.toISOString()} to ${newStartTime.toISOString()}`,
    );

    // Emit real-time event for the reschedule
    this.realtimeService.emitToTenant(tenantId, 'appointment.rescheduled', {
      id: updatedAppointment.id,
      tenantId,
      customerId: updatedAppointment.customerId,
      serviceId: updatedAppointment.serviceId,
      staffId: updatedAppointment.staffId,
      locationId: updatedAppointment.locationId,
      previousStartTime: existing.startTime.toISOString(),
      previousEndTime: existing.endTime.toISOString(),
      newStartTime: newStartTime.toISOString(),
      newEndTime: newEndTime.toISOString(),
      rescheduleCount,
      reason: dto.rescheduleReason,
    });

    return {
      id: updatedAppointment.id,
      tenantId: updatedAppointment.tenantId,
      locationId: updatedAppointment.locationId,
      customerId: updatedAppointment.customerId,
      serviceId: updatedAppointment.serviceId,
      staffId: updatedAppointment.staffId,
      startTime: updatedAppointment.startTime,
      endTime: updatedAppointment.endTime,
      originalStartTime,
      originalEndTime,
      status: updatedAppointment.status,
      confirmationStatus: updatedAppointment.confirmationStatus,
      reminderSent: updatedAppointment.reminderSent,
      reminderSentAt: updatedAppointment.reminderSentAt,
      notes: updatedAppointment.notes,
      price: updatedAppointment.price ? Number(updatedAppointment.price) : null,
      metadata: updatedAppointment.metadata as Record<string, unknown>,
      rescheduleCount,
      lastRescheduledAt: new Date(),
      createdAt: updatedAppointment.createdAt,
      updatedAt: updatedAppointment.updatedAt,
    };
  }

  /**
   * Fetches business hours configuration for a tenant.
   * Falls back to default hours if not configured.
   * Supports day-of-week specific hours.
   * Now timezone-aware: returns UTC times based on the business timezone.
   *
   * @param tenantId - The tenant ID to fetch business hours for
   * @param date - The date to get business hours for (YYYY-MM-DD format or full date string)
   * @param timezone - Optional timezone override. If not provided, uses tenant/location timezone
   * @returns Parsed business hours with start/end times as UTC Date objects
   */
  async getBusinessHours(
    tenantId: string,
    date: string,
    timezone?: string,
  ): Promise<ParsedBusinessHours & { timezone: string }> {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { settings: true },
    });

    // Get business hours and timezone from tenant settings or use defaults
    const settings = (tenant?.settings as Record<string, unknown>) || {};
    const businessHours = (settings.businessHours as BusinessHoursConfig) || DEFAULT_BUSINESS_HOURS;
    const businessTimezone = timezone || (settings.timezone as string) || DEFAULT_TIMEZONE;

    // Parse date and get day of week in the business timezone
    const dateObj = new Date(date);
    const dayOfWeek = getDayOfWeekInTimezone(
      dateObj,
      businessTimezone,
    ) as keyof BusinessHoursConfig;

    // Get hours for the specific day, falling back to default
    const dayHours: DayBusinessHours = businessHours[dayOfWeek] ||
      DEFAULT_BUSINESS_HOURS[dayOfWeek] || {
        open: '09:00',
        close: '17:00',
      };

    // Extract just the date portion for creating times in business timezone
    const dateString = date.split('T')[0] || date;

    // Check if business is closed on this day
    if (dayHours.closed) {
      return {
        start: dateObj,
        end: dateObj,
        closed: true,
        timezone: businessTimezone,
      };
    }

    // Create UTC times for business hours in the specified timezone
    const openTime = dayHours.open || '09:00';
    const closeTime = dayHours.close || '17:00';

    const start = createDateInTimezone(dateString, openTime, businessTimezone);
    const end = createDateInTimezone(dateString, closeTime, businessTimezone);

    return {
      start,
      end,
      closed: false,
      timezone: businessTimezone,
    };
  }

  async getAvailability(
    tenantId: string,
    date: string,
    serviceId?: string,
    staffId?: string,
    timezone?: string,
  ): Promise<AvailabilitySlot[]> {
    // Get tenant's business hours for the specified date (timezone-aware)
    const businessHours = await this.getBusinessHours(tenantId, date, timezone);
    const businessTimezone = businessHours.timezone;

    // Return empty slots if business is closed on this day
    if (businessHours.closed) {
      this.logger.debug(`Business is closed on ${date} for tenant ${tenantId}`);
      return [];
    }

    // Calculate day boundaries in the business timezone (for querying appointments)
    const dayStartUtc = startOfDayInTimezone(new Date(date), businessTimezone);
    const dayEndUtc = endOfDayInTimezone(new Date(date), businessTimezone);

    // Get service duration and buffer times if specified
    let serviceDuration = 60; // default 60 minutes
    let bufferBefore = 0;
    let bufferAfter = 0;
    if (serviceId) {
      const service = await this.prisma.service.findUnique({
        where: { id: serviceId },
      });
      if (service) {
        serviceDuration = service.durationMinutes;
        bufferBefore = service.bufferBeforeMinutes;
        bufferAfter = service.bufferAfterMinutes;
      }
    }

    // Get existing appointments for the day (include appointments with services to get their buffers)
    const appointments = await this.prisma.appointment.findMany({
      where: {
        tenantId,
        startTime: { gte: dayStartUtc, lte: dayEndUtc },
        status: { notIn: ['cancelled', 'no_show'] },
        ...(staffId && { staffId }),
      },
      include: { service: true },
      orderBy: { startTime: 'asc' },
    });

    // Generate available slots using tenant's configured business hours
    const slots: AvailabilitySlot[] = [];
    const businessStart = businessHours.start;
    const businessEnd = businessHours.end;

    let currentSlotStart = new Date(businessStart);

    while (currentSlotStart < businessEnd) {
      const currentSlotEnd = new Date(currentSlotStart.getTime() + serviceDuration * 60000);

      if (currentSlotEnd > businessEnd) break;

      // Calculate effective slot times including buffers for the new appointment
      const effectiveSlotStart = new Date(currentSlotStart.getTime() - bufferBefore * 60000);
      const effectiveSlotEnd = new Date(currentSlotEnd.getTime() + bufferAfter * 60000);

      // Check if this slot overlaps with any existing appointment (including their buffers)
      const hasOverlap = appointments.some((appt) => {
        const apptBufferBefore = appt.service?.bufferBeforeMinutes || 0;
        const apptBufferAfter = appt.service?.bufferAfterMinutes || 0;
        const apptEffectiveStart = new Date(appt.startTime.getTime() - apptBufferBefore * 60000);
        const apptEffectiveEnd = new Date(appt.endTime.getTime() + apptBufferAfter * 60000);
        return (
          (effectiveSlotStart >= apptEffectiveStart && effectiveSlotStart < apptEffectiveEnd) ||
          (effectiveSlotEnd > apptEffectiveStart && effectiveSlotEnd <= apptEffectiveEnd) ||
          (effectiveSlotStart <= apptEffectiveStart && effectiveSlotEnd >= apptEffectiveEnd)
        );
      });

      if (!hasOverlap) {
        slots.push({
          startTime: new Date(currentSlotStart),
          endTime: new Date(currentSlotEnd),
          ...(staffId && { staffId }),
          // Include local time representations for convenience
          localStartTime: utcToTimezone(currentSlotStart, businessTimezone),
          localEndTime: utcToTimezone(currentSlotEnd, businessTimezone),
          timezone: businessTimezone,
        });
      }

      // Move to next slot (30-minute increments)
      currentSlotStart = new Date(currentSlotStart.getTime() + 30 * 60000);
    }

    return slots;
  }

  async remove(id: string, tenantId: string, deletedBy?: string): Promise<void> {
    const existing = await this.prisma.appointment.findFirst({
      where: { id, tenantId, deletedAt: null },
    });

    if (!existing) {
      throw new NotFoundException('Appointment not found');
    }

    // Soft delete instead of hard delete
    await this.prisma.appointment.update({
      where: { id },
      data: {
        deletedAt: new Date(),
        deletedBy: deletedBy || null,
      },
    });

    this.logger.log(`Appointment soft-deleted: ${id}`);
  }

  async restore(id: string, tenantId: string): Promise<AppointmentResponse> {
    const existing = await this.prisma.appointment.findFirst({
      where: { id, tenantId, deletedAt: { not: null } },
      include: { location: true },
    });

    if (!existing) {
      throw new NotFoundException('Deleted appointment not found');
    }

    const appointment = await this.prisma.appointment.update({
      where: { id },
      data: {
        deletedAt: null,
        deletedBy: null,
      },
    });

    this.logger.log(`Appointment restored: ${id}`);

    const timezone = this.extractTimezoneFromAppointment(appointment, existing.location?.timezone);
    return this.mapToResponseWithTimezone(appointment, timezone);
  }

  async findAllIncludingDeleted(
    tenantId: string,
    page = 1,
    limit = 20,
  ): Promise<AppointmentListResponse> {
    return this.findAllByTenant(
      tenantId,
      page,
      limit,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      true,
    );
  }

  async createBulk(tenantId: string, dtos: CreateAppointmentDto[]): Promise<AppointmentResponse[]> {
    if (dtos.length === 0) {
      return [];
    }

    // Pre-fetch shared data to avoid N+1 queries:
    // 1. Verify tenant exists once for all appointments
    // 2. Batch fetch all unique locations
    // 3. Batch fetch all unique services
    const uniqueLocationIds = [...new Set(dtos.map((d) => d.locationId).filter(Boolean))] as string[];
    const uniqueServiceIds = [...new Set(dtos.map((d) => d.serviceId).filter(Boolean))] as string[];

    const [tenant, locations, services] = await Promise.all([
      this.prisma.tenant.findUnique({
        where: { id: tenantId },
        select: { id: true, settings: true },
      }),
      uniqueLocationIds.length > 0
        ? this.prisma.location.findMany({
            where: { id: { in: uniqueLocationIds } },
            select: { id: true, timezone: true },
          })
        : Promise.resolve([]),
      uniqueServiceIds.length > 0
        ? this.prisma.service.findMany({
            where: { id: { in: uniqueServiceIds } },
            select: { id: true, bufferBeforeMinutes: true, bufferAfterMinutes: true },
          })
        : Promise.resolve([]),
    ]);

    if (!tenant) {
      throw new NotFoundException('Tenant not found');
    }

    // Create lookup maps for O(1) access
    const locationMap = new Map(locations.map((l) => [l.id, l]));
    const serviceMap = new Map(services.map((s) => [s.id, s]));

    // Create appointments in parallel, using pre-fetched data
    const createPromises = dtos.map(async (dto) => {
      // Validate timezone if explicitly provided
      if (dto.timezone && !isValidTimezone(dto.timezone)) {
        throw new BadRequestException(
          `Invalid timezone: ${dto.timezone}. Use IANA timezone format (e.g., 'America/New_York')`,
        );
      }

      // Resolve timezone using pre-fetched data
      let appointmentTimezone = DEFAULT_TIMEZONE;
      if (dto.timezone && isValidTimezone(dto.timezone)) {
        appointmentTimezone = dto.timezone;
      } else if (dto.locationId) {
        const location = locationMap.get(dto.locationId);
        if (location?.timezone && isValidTimezone(location.timezone)) {
          appointmentTimezone = location.timezone;
        }
      }
      if (appointmentTimezone === DEFAULT_TIMEZONE) {
        const settings = (tenant.settings as Record<string, unknown>) || {};
        const tenantTimezone = settings.timezone as string | undefined;
        if (tenantTimezone && isValidTimezone(tenantTimezone)) {
          appointmentTimezone = tenantTimezone;
        }
      }

      // Convert times to UTC
      let startTime: Date;
      let endTime: Date;
      if (dto.timesAreUtc) {
        startTime = new Date(dto.startTime);
        endTime = new Date(dto.endTime);
      } else {
        startTime = timezoneToUtc(dto.startTime, appointmentTimezone);
        endTime = timezoneToUtc(dto.endTime, appointmentTimezone);
      }

      if (startTime >= endTime) {
        throw new BadRequestException('Start time must be before end time');
      }

      // Validate staff availability if staff is specified
      if (dto.staffId) {
        await this.ensureStaffAvailable(dto.staffId, tenantId, startTime, endTime);
      }

      // Get service buffer times from pre-fetched data
      const service = dto.serviceId ? serviceMap.get(dto.serviceId) : null;
      const bufferBefore = service?.bufferBeforeMinutes || 0;
      const bufferAfter = service?.bufferAfterMinutes || 0;

      const effectiveStart = new Date(startTime.getTime() - bufferBefore * 60000);
      const effectiveEnd = new Date(endTime.getTime() + bufferAfter * 60000);

      // Use serializable transaction for each appointment to prevent double-booking
      const appointment = await this.prisma.$transaction(
        async (tx) => {
          if (dto.staffId) {
            await this.checkOverlappingAppointmentsWithLock(
              tx,
              tenantId,
              dto.staffId,
              effectiveStart,
              effectiveEnd,
              null,
            );
          }

          const appointmentMetadata = {
            ...(dto.metadata || {}),
            timezone: appointmentTimezone,
          };

          return tx.appointment.create({
            data: {
              tenantId,
              locationId: dto.locationId || null,
              customerId: dto.customerId || null,
              serviceId: dto.serviceId || null,
              staffId: dto.staffId || null,
              startTime,
              endTime,
              status: dto.status || 'scheduled',
              notes: dto.notes || null,
              price: dto.price ? new Prisma.Decimal(dto.price) : null,
              metadata: appointmentMetadata as Prisma.InputJsonValue,
            },
          });
        },
        {
          isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
          timeout: 10000,
        },
      );

      // Fire webhook event
      this.webhooksOutbound.onAppointmentCreated(tenantId, {
        appointmentId: appointment.id,
        customerId: appointment.customerId || '',
        serviceId: appointment.serviceId || undefined,
        staffId: appointment.staffId || undefined,
        startTime: appointment.startTime.toISOString(),
        endTime: appointment.endTime.toISOString(),
        status: appointment.status,
      });

      return this.mapToResponseWithTimezone(appointment, appointmentTimezone);
    });

    const items = await Promise.all(createPromises);
    this.logger.log(`Bulk created ${items.length} appointments for tenant ${tenantId}`);
    return items;
  }

  async updateBulkStatus(
    ids: string[],
    tenantId: string,
    status: string,
  ): Promise<AppointmentResponse[]> {
    await this.prisma.appointment.updateMany({
      where: {
        id: { in: ids },
        tenantId,
      },
      data: { status },
    });

    const appointments = await this.prisma.appointment.findMany({
      where: {
        id: { in: ids },
        tenantId,
      },
    });

    this.logger.log(`Bulk updated ${ids.length} appointments to status: ${status}`);
    return appointments.map(this.mapToResponse);
  }

  async removeBulk(ids: string[], tenantId: string, deletedBy?: string): Promise<void> {
    // Soft delete instead of hard delete
    await this.prisma.appointment.updateMany({
      where: {
        id: { in: ids },
        tenantId,
        deletedAt: null,
      },
      data: {
        deletedAt: new Date(),
        deletedBy: deletedBy || null,
      },
    });
    this.logger.log(`Bulk soft-deleted ${ids.length} appointments for tenant ${tenantId}`);
  }

  /**
   * Validates that the requested appointment time falls within staff working hours
   * and does not conflict with staff break times.
   *
   * @param staffId - The staff member ID to check availability for
   * @param tenantId - The tenant ID
   * @param startTime - The appointment start time
   * @param endTime - The appointment end time
   * @returns Validation result with availability status and optional reason
   */
  private async validateStaffAvailability(
    staffId: string,
    tenantId: string,
    startTime: Date,
    endTime: Date,
  ): Promise<StaffAvailabilityValidation> {
    // Fetch staff member with availability rules
    let staff;
    try {
      staff = await this.staffService.findOne(staffId, tenantId);
    } catch (error) {
      if (error instanceof NotFoundException) {
        return {
          isAvailable: false,
          reason: 'Staff member not found',
        };
      }
      throw error;
    }

    // Check if staff is active
    if (!staff.active) {
      return {
        isAvailable: false,
        reason: 'Staff member is not active and cannot accept appointments',
      };
    }

    // Get availability rules for the staff
    const availabilityRules = staff.availabilityRules || {};

    // Determine day of week for the appointment
    const dayOfWeek = startTime.toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase();
    const dayRules = availabilityRules[dayOfWeek] as StaffDayAvailability | undefined;

    // If no rules defined for this day, use default working hours (9:00-17:00)
    const workStart = dayRules?.start || '09:00';
    const workEnd = dayRules?.end || '17:00';
    const isClosed = dayRules?.closed ?? false;
    const breaks = dayRules?.breaks || [];

    // Check if staff is available on this day
    if (isClosed) {
      const formattedDay = dayOfWeek.charAt(0).toUpperCase() + dayOfWeek.slice(1);
      return {
        isAvailable: false,
        reason: `Staff member is not available on ${formattedDay}`,
      };
    }

    // Parse working hours
    const [startHour, startMin] = workStart.split(':').map(Number);
    const [endHour, endMin] = workEnd.split(':').map(Number);

    // Create Date objects for working hours on the appointment day
    const workingStart = new Date(startTime);
    workingStart.setHours(startHour, startMin, 0, 0);

    const workingEnd = new Date(startTime);
    workingEnd.setHours(endHour, endMin, 0, 0);

    // Check if appointment starts before working hours
    if (startTime < workingStart) {
      return {
        isAvailable: false,
        reason: `Staff member's working hours start at ${workStart}. The requested appointment starts before this time.`,
      };
    }

    // Check if appointment ends after working hours
    if (endTime > workingEnd) {
      return {
        isAvailable: false,
        reason: `Staff member's working hours end at ${workEnd}. The requested appointment extends beyond this time.`,
      };
    }

    // Check if appointment conflicts with any break times
    for (const breakPeriod of breaks) {
      const [breakStartHour, breakStartMin] = breakPeriod.start.split(':').map(Number);
      const [breakEndHour, breakEndMin] = breakPeriod.end.split(':').map(Number);

      const breakStart = new Date(startTime);
      breakStart.setHours(breakStartHour, breakStartMin, 0, 0);

      const breakEnd = new Date(startTime);
      breakEnd.setHours(breakEndHour, breakEndMin, 0, 0);

      // Check for overlap with break time
      const overlapsBreak = startTime < breakEnd && endTime > breakStart;

      if (overlapsBreak) {
        return {
          isAvailable: false,
          reason: `The requested time slot conflicts with staff member's break time (${breakPeriod.start} - ${breakPeriod.end})`,
        };
      }
    }

    return { isAvailable: true };
  }

  /**
   * Validates staff availability and throws BadRequestException if not available.
   * This is a convenience wrapper around validateStaffAvailability.
   *
   * @param staffId - The staff member ID to check availability for
   * @param tenantId - The tenant ID
   * @param startTime - The appointment start time
   * @param endTime - The appointment end time
   * @throws BadRequestException if staff is not available
   */
  private async ensureStaffAvailable(
    staffId: string,
    tenantId: string,
    startTime: Date,
    endTime: Date,
  ): Promise<void> {
    const validation = await this.validateStaffAvailability(staffId, tenantId, startTime, endTime);

    if (!validation.isAvailable) {
      throw new BadRequestException(
        validation.reason || 'Staff member is not available at the requested time',
      );
    }
  }

  /**
   * Checks for overlapping appointments using row-level locking within a transaction.
   * Uses SELECT FOR UPDATE to prevent race conditions when multiple concurrent requests
   * attempt to book the same time slot.
   *
   * This method uses a raw SQL query with FOR UPDATE to acquire exclusive locks on
   * potentially overlapping appointments, ensuring atomicity of the check-then-insert pattern.
   *
   * @param tx - The Prisma transaction client
   * @param tenantId - The tenant ID
   * @param staffId - The staff member ID to check for conflicts
   * @param effectiveStart - The effective start time (including buffer)
   * @param effectiveEnd - The effective end time (including buffer)
   * @param excludeAppointmentId - Optional appointment ID to exclude (for updates/reschedules)
   * @throws ConflictException if an overlapping appointment is found
   */
  private async checkOverlappingAppointmentsWithLock(
    tx: TransactionClient,
    tenantId: string,
    staffId: string,
    effectiveStart: Date,
    effectiveEnd: Date,
    excludeAppointmentId: string | null,
  ): Promise<void> {
    // Use raw SQL with FOR UPDATE to acquire exclusive locks on overlapping rows
    // This prevents other transactions from reading/modifying these rows until this transaction completes
    const overlappingAppointments = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT id FROM appointments
      WHERE tenant_id = ${tenantId}::uuid
        AND staff_id = ${staffId}::uuid
        AND status NOT IN ('cancelled', 'no_show')
        AND deleted_at IS NULL
        ${excludeAppointmentId ? Prisma.sql`AND id != ${excludeAppointmentId}::uuid` : Prisma.empty}
        AND (
          -- New appointment starts during existing appointment
          (start_time <= ${effectiveStart} AND end_time > ${effectiveStart})
          -- New appointment ends during existing appointment
          OR (start_time < ${effectiveEnd} AND end_time >= ${effectiveEnd})
          -- New appointment completely contains existing appointment
          OR (start_time >= ${effectiveStart} AND end_time <= ${effectiveEnd})
        )
      FOR UPDATE
      LIMIT 1
    `;

    if (overlappingAppointments.length > 0) {
      throw new ConflictException(
        'Staff member has an overlapping appointment (including buffer time)',
      );
    }
  }

  private mapToResponse(appointment: {
    id: string;
    tenantId: string;
    locationId: string | null;
    customerId: string | null;
    serviceId: string | null;
    staffId: string | null;
    startTime: Date;
    endTime: Date;
    status: string;
    confirmationStatus: string | null;
    reminderSent: boolean;
    reminderSentAt: Date | null;
    notes: string | null;
    price: Prisma.Decimal | null;
    metadata: unknown;
    createdAt: Date;
    updatedAt: Date;
  }): AppointmentResponse {
    return {
      id: appointment.id,
      tenantId: appointment.tenantId,
      locationId: appointment.locationId,
      customerId: appointment.customerId,
      serviceId: appointment.serviceId,
      staffId: appointment.staffId,
      startTime: appointment.startTime,
      endTime: appointment.endTime,
      status: appointment.status,
      confirmationStatus: appointment.confirmationStatus,
      reminderSent: appointment.reminderSent,
      reminderSentAt: appointment.reminderSentAt,
      notes: appointment.notes,
      price: appointment.price ? Number(appointment.price) : null,
      metadata: appointment.metadata as Record<string, unknown>,
      createdAt: appointment.createdAt,
      updatedAt: appointment.updatedAt,
    };
  }

  /**
   * Maps an appointment to response format with timezone information included
   * @param appointment - The appointment data
   * @param timezone - The timezone to use for local time display
   * @returns AppointmentResponse with timezoneInfo populated
   */
  private mapToResponseWithTimezone(
    appointment: {
      id: string;
      tenantId: string;
      locationId: string | null;
      customerId: string | null;
      serviceId: string | null;
      staffId: string | null;
      startTime: Date;
      endTime: Date;
      status: string;
      confirmationStatus: string | null;
      reminderSent: boolean;
      reminderSentAt: Date | null;
      notes: string | null;
      price: Prisma.Decimal | null;
      metadata: unknown;
      createdAt: Date;
      updatedAt: Date;
    },
    timezone: string,
  ): AppointmentResponse {
    const baseResponse = this.mapToResponse(appointment);
    const tzInfo = getTimezoneInfo(timezone, appointment.startTime);

    return {
      ...baseResponse,
      timezoneInfo: {
        timezone: tzInfo.timezone,
        utcOffset: tzInfo.utcOffset,
        displayName: tzInfo.displayName,
        localStartTime: utcToTimezone(appointment.startTime, timezone),
        localEndTime: utcToTimezone(appointment.endTime, timezone),
      },
    };
  }

  /**
   * Resolves the timezone to use for an appointment based on:
   * 1. Explicitly provided timezone
   * 2. Location's timezone
   * 3. Tenant's default timezone
   * 4. Fallback to UTC
   *
   * @param explicitTimezone - Timezone explicitly provided in the request
   * @param locationId - Location ID to get timezone from
   * @param tenantId - Tenant ID to get default timezone from
   * @returns The resolved timezone string
   */
  private async resolveAppointmentTimezone(
    explicitTimezone?: string,
    locationId?: string | null,
    tenantId?: string,
  ): Promise<string> {
    // Priority 1: Explicit timezone from request
    if (explicitTimezone && isValidTimezone(explicitTimezone)) {
      return explicitTimezone;
    }

    // Priority 2: Location's timezone
    if (locationId) {
      const location = await this.prisma.location.findUnique({
        where: { id: locationId },
        select: { timezone: true },
      });
      if (location?.timezone && isValidTimezone(location.timezone)) {
        return location.timezone;
      }
    }

    // Priority 3: Tenant's default timezone from settings
    if (tenantId) {
      const tenant = await this.prisma.tenant.findUnique({
        where: { id: tenantId },
        select: { settings: true },
      });
      const settings = (tenant?.settings as Record<string, unknown>) || {};
      const tenantTimezone = settings.timezone as string | undefined;
      if (tenantTimezone && isValidTimezone(tenantTimezone)) {
        return tenantTimezone;
      }
    }

    // Priority 4: Default to UTC
    return DEFAULT_TIMEZONE;
  }

  /**
   * Extracts the timezone from an appointment's metadata or falls back to provided default
   * @param appointment - The appointment with metadata
   * @param fallbackTimezone - Fallback timezone if not found in metadata
   * @returns The timezone string
   */
  private extractTimezoneFromAppointment(
    appointment: { metadata: unknown },
    fallbackTimezone?: string | null,
  ): string {
    const metadata = appointment.metadata as Record<string, unknown> | null;
    const metadataTimezone = metadata?.timezone as string | undefined;

    if (metadataTimezone && isValidTimezone(metadataTimezone)) {
      return metadataTimezone;
    }

    if (fallbackTimezone && isValidTimezone(fallbackTimezone)) {
      return fallbackTimezone;
    }

    return DEFAULT_TIMEZONE;
  }
}
