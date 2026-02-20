import 'reflect-metadata';
import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'crypto';
import { PrismaService } from '../database/prisma.service.js';
import { RealtimeService } from '../realtime/realtime.service.js';
import type { AppointmentResponse } from './dto/appointment.dto.js';
import type {
  CreateRecurringAppointmentDto,
  RecurrenceFrequency,
  RecurringAppointmentSeriesResponse,
  RecurringSeriesInfo,
  RecurringSeriesAppointmentsResponse,
  CancelSeriesResponse,
  CancelRecurringSeriesDto,
  AddRecurrenceExceptionDto,
  ModifySeriesFromDto,
  TerminateSeriesDto,
  UpdateSingleOccurrenceDto,
  ExceptionResponse,
  ExceptionListResponse,
  ModifySeriesFromResponse,
  TerminateSeriesResponse,
  UpdateSingleOccurrenceResponse,
} from './dto/recurring.dto.js';
import {
  timezoneToUtc,
  utcToTimezone,
  isValidTimezone,
  getTimezoneInfo,
  DEFAULT_TIMEZONE,
} from '../common/utils/timezone.util.js';

/**
 * Service for managing recurring appointment series.
 * Handles creation, retrieval, and cancellation of recurring appointments.
 */
@Injectable()
export class RecurringAppointmentsService {
  private readonly logger = new Logger(RecurringAppointmentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly realtimeService: RealtimeService,
  ) {}

  /**
   * Creates a series of recurring appointments based on the specified frequency.
   *
   * @param dto - The recurring appointment configuration
   * @param tenantId - The tenant ID
   * @returns The created appointment series with all individual appointments
   */
  async createRecurringSeries(
    dto: CreateRecurringAppointmentDto & { tenantId: string },
  ): Promise<RecurringAppointmentSeriesResponse> {
    const tenantId = dto.tenantId;

    // Verify tenant exists
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
    });
    if (!tenant) {
      throw new NotFoundException('Tenant not found');
    }

    // Validate recurrence configuration
    if (!dto.occurrenceCount && !dto.recurrenceEndDate) {
      throw new BadRequestException(
        'Either occurrenceCount or recurrenceEndDate must be specified',
      );
    }

    // Resolve timezone for the series
    const seriesTimezone = await this.resolveTimezone(dto.timezone, dto.locationId, tenantId);

    // Validate timezone if explicitly provided
    if (dto.timezone && !isValidTimezone(dto.timezone)) {
      throw new BadRequestException(
        `Invalid timezone: ${dto.timezone}. Use IANA timezone format (e.g., 'America/New_York')`,
      );
    }

    // Convert times to UTC if they're in local timezone
    let firstStartTime: Date;
    let firstEndTime: Date;

    if (dto.timesAreUtc) {
      firstStartTime = new Date(dto.startTime);
      firstEndTime = new Date(dto.endTime);
    } else {
      firstStartTime = timezoneToUtc(dto.startTime, seriesTimezone);
      firstEndTime = timezoneToUtc(dto.endTime, seriesTimezone);
    }

    // Convert recurrence end date if provided
    let recurrenceEndDateUtc: Date | undefined;
    if (dto.recurrenceEndDate) {
      recurrenceEndDateUtc = dto.timesAreUtc
        ? new Date(dto.recurrenceEndDate)
        : timezoneToUtc(dto.recurrenceEndDate, seriesTimezone);
    }

    // Generate unique group ID for the series
    const groupId = randomUUID();
    const seriesName = dto.seriesName || null;

    // Calculate appointment dates based on recurrence pattern (all in UTC)
    const appointmentDates = this.calculateRecurrenceDates(
      firstStartTime,
      firstEndTime,
      dto.recurrenceFrequency,
      dto.occurrenceCount,
      recurrenceEndDateUtc,
    );

    if (appointmentDates.length === 0) {
      throw new BadRequestException('No appointments could be generated with the given parameters');
    }

    this.logger.log(
      `Creating recurring series with ${appointmentDates.length} appointments for tenant ${tenantId}`,
    );

    // Create all appointments in the series
    const createdAppointments: AppointmentResponse[] = [];
    const failedDates: { date: Date; reason: string }[] = [];

    for (let i = 0; i < appointmentDates.length; i++) {
      const { startTime, endTime } = appointmentDates[i];

      try {
        const appointment = await this.prisma.appointment.create({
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
            metadata: {
              ...(dto.metadata || {}),
              timezone: seriesTimezone,
              recurring: {
                groupId,
                seriesName,
                recurrenceFrequency: dto.recurrenceFrequency,
                occurrenceIndex: i,
                totalOccurrences: appointmentDates.length,
              },
            } as Prisma.InputJsonValue,
          },
        });

        createdAppointments.push(this.mapToResponseWithTimezone(appointment, seriesTimezone));

        // Emit real-time event for each created appointment
        this.realtimeService.emitAppointmentCreated(tenantId, {
          id: appointment.id,
          tenantId,
          customerId: appointment.customerId,
          serviceId: appointment.serviceId,
          staffId: appointment.staffId,
          locationId: appointment.locationId,
          startTime: appointment.startTime.toISOString(),
          endTime: appointment.endTime.toISOString(),
          status: appointment.status,
          notes: appointment.notes,
        });
      } catch (error) {
        // Log the failure but continue creating other appointments
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        failedDates.push({ date: startTime, reason: errorMessage });
        this.logger.warn(
          `Failed to create appointment at ${startTime.toISOString()}: ${errorMessage}`,
        );
      }
    }

    if (createdAppointments.length === 0) {
      throw new BadRequestException('Failed to create any appointments in the series');
    }

    this.logger.log(
      `Created ${createdAppointments.length}/${appointmentDates.length} appointments in series ${groupId}`,
    );

    // Emit series created event
    this.realtimeService.emitToTenant(tenantId, 'appointment.series.created', {
      groupId,
      seriesName,
      recurrenceFrequency: dto.recurrenceFrequency,
      totalCreated: createdAppointments.length,
      failedCount: failedDates.length,
    });

    return {
      groupId,
      seriesName,
      recurrenceFrequency: dto.recurrenceFrequency,
      appointments: createdAppointments,
      totalCreated: createdAppointments.length,
      firstAppointment: createdAppointments[0].startTime,
      lastAppointment: createdAppointments[createdAppointments.length - 1].startTime,
    };
  }

  /**
   * Retrieves all appointments in a recurring series.
   *
   * @param groupId - The recurring series group ID
   * @param tenantId - The tenant ID
   * @param page - Page number for pagination
   * @param limit - Items per page
   * @returns The series information and appointments
   */
  async getSeriesAppointments(
    groupId: string,
    tenantId: string,
    page = 1,
    limit = 20,
  ): Promise<RecurringSeriesAppointmentsResponse> {
    const skip = (page - 1) * limit;

    // Find all appointments with this groupId in metadata
    const appointments = await this.prisma.appointment.findMany({
      where: {
        tenantId,
        metadata: {
          path: ['recurring', 'groupId'],
          equals: groupId,
        },
      },
      orderBy: { startTime: 'asc' },
      skip,
      take: limit,
    });

    if (appointments.length === 0) {
      throw new NotFoundException('Recurring series not found');
    }

    // Get total count
    const total = await this.prisma.appointment.count({
      where: {
        tenantId,
        metadata: {
          path: ['recurring', 'groupId'],
          equals: groupId,
        },
      },
    });

    // Get series statistics
    const allAppointments = await this.prisma.appointment.findMany({
      where: {
        tenantId,
        metadata: {
          path: ['recurring', 'groupId'],
          equals: groupId,
        },
      },
      orderBy: { startTime: 'asc' },
    });

    const activeCount = allAppointments.filter(
      (a) => !['cancelled', 'no_show'].includes(a.status),
    ).length;
    const cancelledCount = allAppointments.filter((a) => a.status === 'cancelled').length;

    // Extract series info from first appointment's metadata
    const firstAppointment = allAppointments[0];
    const metadata = firstAppointment.metadata as Record<string, unknown>;
    const recurringInfo = metadata?.recurring as Record<string, unknown> | undefined;

    const seriesInfo: RecurringSeriesInfo = {
      groupId,
      seriesName: (recurringInfo?.seriesName as string) || null,
      recurrenceFrequency: (recurringInfo?.recurrenceFrequency as RecurrenceFrequency) || 'weekly',
      recurrenceEndDate: null,
      occurrenceCount: total,
      createdCount: total,
      activeCount,
      cancelledCount,
      firstAppointmentDate: allAppointments[0].startTime,
      lastAppointmentDate: allAppointments[allAppointments.length - 1].startTime,
      createdAt: firstAppointment.createdAt,
      updatedAt: firstAppointment.updatedAt,
    };

    // Extract timezone from series metadata
    const seriesTimezone = this.extractTimezoneFromMetadata(firstAppointment.metadata);

    return {
      groupId,
      seriesInfo,
      appointments: appointments.map((appt) =>
        this.mapToResponseWithTimezone(appt, seriesTimezone),
      ),
      total,
      page,
      limit,
    };
  }

  /**
   * Cancels all or future appointments in a recurring series.
   *
   * @param groupId - The recurring series group ID
   * @param tenantId - The tenant ID
   * @param dto - Cancellation options
   * @returns Cancellation result with counts
   */
  async cancelSeries(
    groupId: string,
    tenantId: string,
    dto?: CancelRecurringSeriesDto,
  ): Promise<CancelSeriesResponse> {
    const cancelScope = dto?.cancelScope || 'all';
    const now = new Date();

    // Build the where clause based on cancel scope
    const whereClause: Prisma.AppointmentWhereInput = {
      tenantId,
      metadata: {
        path: ['recurring', 'groupId'],
        equals: groupId,
      },
      status: { notIn: ['cancelled', 'completed'] },
    };

    if (cancelScope === 'future') {
      whereClause.startTime = { gte: now };
    }

    // Get appointments to cancel
    const appointmentsToCancel = await this.prisma.appointment.findMany({
      where: whereClause,
    });

    if (appointmentsToCancel.length === 0) {
      throw new NotFoundException('No cancellable appointments found in series');
    }

    // Cancel the appointments
    const cancelledIds = appointmentsToCancel.map((a) => a.id);
    await this.prisma.appointment.updateMany({
      where: { id: { in: cancelledIds } },
      data: { status: 'cancelled' },
    });

    // Get remaining active count
    const remainingCount = await this.prisma.appointment.count({
      where: {
        tenantId,
        metadata: {
          path: ['recurring', 'groupId'],
          equals: groupId,
        },
        status: { notIn: ['cancelled', 'no_show'] },
      },
    });

    this.logger.log(
      `Cancelled ${cancelledIds.length} appointments in series ${groupId} (scope: ${cancelScope})`,
    );

    // Emit cancellation events
    for (const appointment of appointmentsToCancel) {
      this.realtimeService.emitAppointmentCancelled(
        tenantId,
        appointment.id,
        appointment.customerId,
        dto?.cancellationReason || 'Series cancelled',
      );
    }

    // Emit series cancelled event
    this.realtimeService.emitToTenant(tenantId, 'appointment.series.cancelled', {
      groupId,
      cancelledCount: cancelledIds.length,
      remainingCount,
      cancelScope,
      reason: dto?.cancellationReason,
    });

    return {
      groupId,
      cancelledCount: cancelledIds.length,
      remainingCount,
      cancelScope,
    };
  }

  /**
   * Calculates the dates for recurring appointments based on frequency.
   *
   * @param startTime - The first appointment start time
   * @param endTime - The first appointment end time
   * @param frequency - Recurrence frequency
   * @param occurrenceCount - Number of occurrences (optional)
   * @param endDate - End date for recurrence (optional)
   * @returns Array of start/end times for each occurrence
   */
  private calculateRecurrenceDates(
    startTime: Date,
    endTime: Date,
    frequency: RecurrenceFrequency,
    occurrenceCount?: number,
    endDate?: Date,
  ): Array<{ startTime: Date; endTime: Date }> {
    const dates: Array<{ startTime: Date; endTime: Date }> = [];
    const duration = endTime.getTime() - startTime.getTime();

    // Determine the interval in days based on frequency
    let intervalDays: number;
    switch (frequency) {
      case 'daily':
        intervalDays = 1;
        break;
      case 'weekly':
        intervalDays = 7;
        break;
      case 'biweekly':
        intervalDays = 14;
        break;
      case 'monthly':
        intervalDays = 30; // Approximate for monthly
        break;
      default:
        intervalDays = 7;
    }

    // Maximum safety limit to prevent infinite loops
    const maxOccurrences = 52;
    const targetCount = occurrenceCount
      ? Math.min(occurrenceCount, maxOccurrences)
      : maxOccurrences;

    let currentStart = new Date(startTime);
    let count = 0;

    while (count < targetCount) {
      // Check if we've passed the end date
      if (endDate && currentStart > endDate) {
        break;
      }

      const currentEnd = new Date(currentStart.getTime() + duration);

      dates.push({
        startTime: new Date(currentStart),
        endTime: new Date(currentEnd),
      });

      count++;

      // Calculate next occurrence
      if (frequency === 'monthly') {
        // For monthly, add one month
        currentStart = new Date(currentStart);
        currentStart.setMonth(currentStart.getMonth() + 1);
      } else {
        // For other frequencies, add days
        currentStart = new Date(currentStart.getTime() + intervalDays * 24 * 60 * 60 * 1000);
      }
    }

    return dates;
  }

  // ============================================
  // Extended Recurring Appointments Methods
  // ============================================

  /**
   * Adds an exception date to a recurring series (skip a specific occurrence).
   */
  async addException(
    groupId: string,
    tenantId: string,
    dto: AddRecurrenceExceptionDto,
  ): Promise<ExceptionResponse> {
    const firstAppointment = await this.prisma.appointment.findFirst({
      where: {
        tenantId,
        metadata: { path: ['recurring', 'groupId'], equals: groupId },
      },
      orderBy: { startTime: 'asc' },
    });

    if (!firstAppointment) {
      throw new NotFoundException('Recurring series not found');
    }

    const metadata = firstAppointment.metadata as Record<string, unknown>;
    const recurringInfo = (metadata?.recurring as Record<string, unknown>) || {};
    const exceptions =
      (recurringInfo.exceptionDates as Array<{
        date: string;
        reason: string | null;
        addedAt: string;
      }>) || [];

    const exceptionDate = new Date(dto.exceptionDate).toISOString().split('T')[0];
    if (exceptions.some((e) => e.date === exceptionDate)) {
      throw new BadRequestException('Exception date already exists');
    }

    const newException = {
      date: exceptionDate,
      reason: dto.reason || null,
      addedAt: new Date().toISOString(),
    };
    exceptions.push(newException);

    await this.prisma.appointment.update({
      where: { id: firstAppointment.id },
      data: {
        metadata: {
          ...metadata,
          recurring: { ...recurringInfo, exceptionDates: exceptions },
        } as Prisma.InputJsonValue,
      },
    });

    // Cancel the appointment on that date if it exists
    const appointmentOnDate = await this.prisma.appointment.findFirst({
      where: {
        tenantId,
        metadata: { path: ['recurring', 'groupId'], equals: groupId },
        startTime: {
          gte: new Date(exceptionDate),
          lt: new Date(new Date(exceptionDate).getTime() + 86400000),
        },
      },
    });

    if (appointmentOnDate) {
      await this.prisma.appointment.update({
        where: { id: appointmentOnDate.id },
        data: {
          status: 'cancelled',
          metadata: {
            ...(appointmentOnDate.metadata as Record<string, unknown>),
            isException: true,
            exceptionReason: dto.reason || 'Skipped occurrence',
          } as Prisma.InputJsonValue,
        },
      });
    }

    this.logger.log(`Added exception ${exceptionDate} to series ${groupId}`);
    return { groupId, exceptionDate, reason: dto.reason || null, addedAt: new Date() };
  }

  /**
   * Removes an exception date from a recurring series.
   */
  async removeException(groupId: string, tenantId: string, exceptionDate: string): Promise<void> {
    const firstAppointment = await this.prisma.appointment.findFirst({
      where: { tenantId, metadata: { path: ['recurring', 'groupId'], equals: groupId } },
      orderBy: { startTime: 'asc' },
    });

    if (!firstAppointment) throw new NotFoundException('Recurring series not found');

    const metadata = firstAppointment.metadata as Record<string, unknown>;
    const recurringInfo = (metadata?.recurring as Record<string, unknown>) || {};
    const exceptions =
      (recurringInfo.exceptionDates as Array<{
        date: string;
        reason: string | null;
        addedAt: string;
      }>) || [];

    const dateToRemove = new Date(exceptionDate).toISOString().split('T')[0];
    const filtered = exceptions.filter((e) => e.date !== dateToRemove);

    if (filtered.length === exceptions.length)
      throw new NotFoundException('Exception date not found');

    await this.prisma.appointment.update({
      where: { id: firstAppointment.id },
      data: {
        metadata: {
          ...metadata,
          recurring: { ...recurringInfo, exceptionDates: filtered },
        } as Prisma.InputJsonValue,
      },
    });

    this.logger.log(`Removed exception ${dateToRemove} from series ${groupId}`);
  }

  /**
   * Lists all exception dates for a recurring series.
   */
  async getExceptions(groupId: string, tenantId: string): Promise<ExceptionListResponse> {
    const firstAppointment = await this.prisma.appointment.findFirst({
      where: { tenantId, metadata: { path: ['recurring', 'groupId'], equals: groupId } },
      orderBy: { startTime: 'asc' },
    });

    if (!firstAppointment) throw new NotFoundException('Recurring series not found');

    const metadata = firstAppointment.metadata as Record<string, unknown>;
    const recurringInfo = (metadata?.recurring as Record<string, unknown>) || {};
    const exceptions =
      (recurringInfo.exceptionDates as Array<{
        date: string;
        reason: string | null;
        addedAt: string;
      }>) || [];

    return {
      groupId,
      exceptions: exceptions.map((e) => ({
        groupId,
        exceptionDate: e.date,
        reason: e.reason,
        addedAt: new Date(e.addedAt),
      })),
      total: exceptions.length,
    };
  }

  /**
   * Modifies all appointments in a series from a specific date onwards.
   */
  async modifySeriesFrom(
    groupId: string,
    tenantId: string,
    fromDate: string,
    dto: ModifySeriesFromDto,
  ): Promise<ModifySeriesFromResponse> {
    const fromDateObj = new Date(fromDate);

    const appointments = await this.prisma.appointment.findMany({
      where: {
        tenantId,
        metadata: { path: ['recurring', 'groupId'], equals: groupId },
        startTime: { gte: fromDateObj },
        status: { notIn: ['cancelled', 'completed'] },
      },
      orderBy: { startTime: 'asc' },
    });

    if (appointments.length === 0) {
      throw new NotFoundException('No modifiable appointments found from the specified date');
    }

    // Extract timezone from series metadata (from first appointment)
    const firstAppt = appointments[0];
    const seriesTimezone = this.extractTimezoneFromMetadata(firstAppt?.metadata);

    const updatedAppointments: AppointmentResponse[] = [];
    for (const appt of appointments) {
      const existingMetadata = appt.metadata as Record<string, unknown>;
      const updateData: Prisma.AppointmentUpdateInput = {
        ...(dto.notes !== undefined && { notes: dto.notes }),
        ...(dto.price !== undefined && { price: new Prisma.Decimal(dto.price) }),
        ...(dto.status !== undefined && { status: dto.status }),
        metadata: {
          ...existingMetadata,
          ...(dto.metadata || {}),
          modifiedFromDate: fromDate,
          modifiedAt: new Date().toISOString(),
        } as Prisma.InputJsonValue,
      };

      if (dto.locationId !== undefined) updateData.location = { connect: { id: dto.locationId } };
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

      const updated = await this.prisma.appointment.update({
        where: { id: appt.id },
        data: updateData,
      });
      updatedAppointments.push(this.mapToResponseWithTimezone(updated, seriesTimezone));
    }

    this.logger.log(
      `Modified ${updatedAppointments.length} appointments in series ${groupId} from ${fromDate}`,
    );
    return {
      groupId,
      modifiedFrom: fromDateObj,
      modifiedCount: updatedAppointments.length,
      appointments: updatedAppointments,
    };
  }

  /**
   * Terminates a recurring series after a specific date.
   */
  async terminateSeries(
    groupId: string,
    tenantId: string,
    dto: TerminateSeriesDto,
  ): Promise<TerminateSeriesResponse> {
    const terminateAfterDate = new Date(dto.terminateAfterDate);
    const action = dto.terminationAction || 'cancel';

    const appointmentsToTerminate = await this.prisma.appointment.findMany({
      where: {
        tenantId,
        metadata: { path: ['recurring', 'groupId'], equals: groupId },
        startTime: { gt: terminateAfterDate },
        status: { notIn: ['cancelled', 'completed'] },
      },
    });

    if (appointmentsToTerminate.length === 0) {
      throw new NotFoundException('No appointments found after the termination date');
    }

    const terminatedIds = appointmentsToTerminate.map((a) => a.id);

    if (action === 'delete') {
      await this.prisma.appointment.updateMany({
        where: { id: { in: terminatedIds } },
        data: { deletedAt: new Date() },
      });
    } else {
      await this.prisma.appointment.updateMany({
        where: { id: { in: terminatedIds } },
        data: { status: 'cancelled' },
      });
    }

    const remainingCount = await this.prisma.appointment.count({
      where: {
        tenantId,
        metadata: { path: ['recurring', 'groupId'], equals: groupId },
        status: { notIn: ['cancelled'] },
        deletedAt: null,
      },
    });

    this.logger.log(
      `Terminated ${terminatedIds.length} appointments in series ${groupId} after ${dto.terminateAfterDate}`,
    );
    return {
      groupId,
      terminatedAfter: terminateAfterDate,
      terminatedCount: terminatedIds.length,
      remainingCount,
      terminationAction: action,
    };
  }

  /**
   * Updates a single occurrence without affecting the rest of the series.
   */
  async updateSingleOccurrence(
    appointmentId: string,
    tenantId: string,
    dto: UpdateSingleOccurrenceDto,
  ): Promise<UpdateSingleOccurrenceResponse> {
    const appointment = await this.prisma.appointment.findFirst({
      where: { id: appointmentId, tenantId, deletedAt: null },
      include: { location: true },
    });

    if (!appointment) throw new NotFoundException('Appointment not found');

    const metadata = appointment.metadata as Record<string, unknown>;
    if (!metadata?.recurring)
      throw new BadRequestException('This appointment is not part of a recurring series');

    // Resolve timezone for the update
    const updateTimezone = await this.resolveTimezone(
      dto.timezone,
      dto.locationId || appointment.locationId,
      tenantId,
    );

    // Convert times to UTC if they're in local timezone
    let newStartTime: Date | undefined;
    let newEndTime: Date | undefined;

    if (dto.startTime !== undefined) {
      newStartTime = dto.timesAreUtc
        ? new Date(dto.startTime)
        : timezoneToUtc(dto.startTime, updateTimezone);
    }
    if (dto.endTime !== undefined) {
      newEndTime = dto.timesAreUtc
        ? new Date(dto.endTime)
        : timezoneToUtc(dto.endTime, updateTimezone);
    }

    const updateData: Prisma.AppointmentUpdateInput = {
      ...(newStartTime !== undefined && { startTime: newStartTime }),
      ...(newEndTime !== undefined && { endTime: newEndTime }),
      ...(dto.notes !== undefined && { notes: dto.notes }),
      ...(dto.price !== undefined && { price: new Prisma.Decimal(dto.price) }),
      ...(dto.status !== undefined && { status: dto.status }),
    };

    if (dto.locationId !== undefined) updateData.location = { connect: { id: dto.locationId } };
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

    const overriddenAt = new Date();
    updateData.metadata = {
      ...metadata,
      ...(dto.metadata || {}),
      timezone: updateTimezone,
      isOverridden: true,
      overriddenAt: overriddenAt.toISOString(),
      originalValues: {
        startTime: appointment.startTime.toISOString(),
        endTime: appointment.endTime.toISOString(),
        locationId: appointment.locationId,
        customerId: appointment.customerId,
        serviceId: appointment.serviceId,
        staffId: appointment.staffId,
        notes: appointment.notes,
      },
    } as Prisma.InputJsonValue;

    const updated = await this.prisma.appointment.update({
      where: { id: appointmentId },
      data: updateData,
    });

    this.logger.log(`Updated single occurrence ${appointmentId} in recurring series`);
    return {
      appointment: this.mapToResponseWithTimezone(updated, updateTimezone),
      isOverridden: true,
      overriddenAt,
    };
  }

  /**
   * Maps a Prisma appointment to the response format.
   */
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
   * Resolves the timezone to use for an appointment based on priority:
   * 1. Explicitly provided timezone
   * 2. Location's timezone
   * 3. Tenant's default timezone
   * 4. Fallback to UTC
   */
  private async resolveTimezone(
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
   * Extracts the timezone from an appointment's metadata
   */
  private extractTimezoneFromMetadata(metadata: unknown): string {
    const metadataObj = metadata as Record<string, unknown> | null;
    const metadataTimezone = metadataObj?.timezone as string | undefined;

    if (metadataTimezone && isValidTimezone(metadataTimezone)) {
      return metadataTimezone;
    }

    return DEFAULT_TIMEZONE;
  }
}
