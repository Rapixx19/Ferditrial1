import 'reflect-metadata';
import {
  IsString,
  IsOptional,
  IsUUID,
  IsDateString,
  IsNumber,
  IsObject,
  MaxLength,
  IsIn,
  IsInt,
  Min,
  Max,
  ValidateIf,
  IsBoolean,
} from 'class-validator';
import { IsNotPastDate, IsAfterDate } from '../../common/validators/date.validator.js';
import type { AppointmentResponse } from './appointment.dto.js';

/**
 * Recurrence frequency types
 */
export type RecurrenceFrequency = 'daily' | 'weekly' | 'biweekly' | 'monthly';

/**
 * DTO for creating a recurring appointment series
 */
export class CreateRecurringAppointmentDto {
  @IsOptional()
  @IsUUID()
  tenantId?: string;

  @IsOptional()
  @IsUUID()
  locationId?: string;

  @IsOptional()
  @IsUUID()
  customerId?: string;

  @IsOptional()
  @IsUUID()
  serviceId?: string;

  @IsOptional()
  @IsUUID()
  staffId?: string;

  @IsDateString()
  @IsNotPastDate({ message: 'First appointment start time cannot be in the past' })
  startTime!: string;

  @IsDateString()
  @IsAfterDate('startTime', { message: 'End time must be after start time' })
  endTime!: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  @IsIn(['scheduled', 'confirmed'])
  status?: string;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsOptional()
  @IsNumber()
  price?: number;

  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;

  // Recurrence configuration
  @IsString()
  @IsIn(['daily', 'weekly', 'biweekly', 'monthly'])
  recurrenceFrequency!: RecurrenceFrequency;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(52)
  occurrenceCount?: number;

  @ValidateIf((o) => !o.occurrenceCount)
  @IsDateString()
  recurrenceEndDate?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  seriesName?: string;

  /**
   * Timezone for the appointment times (IANA format, e.g., 'America/New_York').
   * If provided, startTime and endTime are interpreted as local times in this timezone.
   * If not provided, times are interpreted as UTC or the location's timezone is used.
   */
  @IsOptional()
  @IsString()
  @MaxLength(50)
  timezone?: string;

  /**
   * If true, the input times are already in UTC and should not be converted.
   * Defaults to false (times are in local timezone and will be converted to UTC for storage).
   */
  @IsOptional()
  @IsBoolean()
  timesAreUtc?: boolean;
}

/**
 * DTO for updating recurring appointment settings
 */
export class UpdateRecurringAppointmentDto {
  @IsOptional()
  @IsUUID()
  locationId?: string;

  @IsOptional()
  @IsUUID()
  customerId?: string;

  @IsOptional()
  @IsUUID()
  serviceId?: string;

  @IsOptional()
  @IsUUID()
  staffId?: string;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsOptional()
  @IsNumber()
  price?: number;

  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;

  @IsOptional()
  @IsString()
  @IsIn(['daily', 'weekly', 'biweekly', 'monthly'])
  recurrenceFrequency?: RecurrenceFrequency;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(52)
  occurrenceCount?: number;

  @IsOptional()
  @IsDateString()
  recurrenceEndDate?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  seriesName?: string;
}

/**
 * DTO for cancelling a recurring series
 */
export class CancelRecurringSeriesDto {
  @IsOptional()
  @IsString()
  @MaxLength(500)
  cancellationReason?: string;

  @IsOptional()
  @IsIn(['all', 'future'])
  cancelScope?: 'all' | 'future';
}

/**
 * Recurring appointment group/series information
 */
export interface RecurringSeriesInfo {
  groupId: string;
  seriesName: string | null;
  recurrenceFrequency: RecurrenceFrequency;
  recurrenceEndDate: Date | null;
  occurrenceCount: number;
  createdCount: number;
  activeCount: number;
  cancelledCount: number;
  firstAppointmentDate: Date;
  lastAppointmentDate: Date;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Response for recurring appointment series creation
 */
export interface RecurringAppointmentSeriesResponse {
  groupId: string;
  seriesName: string | null;
  recurrenceFrequency: RecurrenceFrequency;
  appointments: AppointmentResponse[];
  totalCreated: number;
  firstAppointment: Date;
  lastAppointment: Date;
}

/**
 * Response for series appointments list
 */
export interface RecurringSeriesAppointmentsResponse {
  groupId: string;
  seriesInfo: RecurringSeriesInfo;
  appointments: AppointmentResponse[];
  total: number;
  page: number;
  limit: number;
}

/**
 * Response for cancelling a series
 */
export interface CancelSeriesResponse {
  groupId: string;
  cancelledCount: number;
  remainingCount: number;
  cancelScope: 'all' | 'future';
}

// ============================================
// Extended Recurring Appointments DTOs
// ============================================

/**
 * DTO for adding an exception date to a recurring series (skip specific occurrence)
 */
export class AddRecurrenceExceptionDto {
  @IsDateString()
  exceptionDate!: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}

/**
 * DTO for modifying a series from a specific date onwards
 */
export class ModifySeriesFromDto {
  @IsOptional()
  @IsUUID()
  locationId?: string;

  @IsOptional()
  @IsUUID()
  customerId?: string;

  @IsOptional()
  @IsUUID()
  serviceId?: string;

  @IsOptional()
  @IsUUID()
  staffId?: string;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsOptional()
  @IsNumber()
  price?: number;

  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;

  @IsOptional()
  @IsString()
  @IsIn(['scheduled', 'confirmed'])
  status?: string;
}

/**
 * DTO for terminating a recurring series at a specific date
 */
export class TerminateSeriesDto {
  @IsDateString()
  terminateAfterDate!: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;

  @IsOptional()
  @IsIn(['cancel', 'delete'])
  terminationAction?: 'cancel' | 'delete';
}

/**
 * DTO for updating a single occurrence without affecting the rest of the series
 */
export class UpdateSingleOccurrenceDto {
  @IsOptional()
  @IsUUID()
  locationId?: string;

  @IsOptional()
  @IsUUID()
  customerId?: string;

  @IsOptional()
  @IsUUID()
  serviceId?: string;

  @IsOptional()
  @IsUUID()
  staffId?: string;

  @IsOptional()
  @IsDateString()
  startTime?: string;

  @IsOptional()
  @IsDateString()
  endTime?: string;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsOptional()
  @IsNumber()
  price?: number;

  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;

  @IsOptional()
  @IsString()
  @IsIn(['scheduled', 'confirmed'])
  status?: string;

  /**
   * Timezone for the appointment times (IANA format, e.g., 'America/New_York').
   * If provided, startTime and endTime are interpreted as local times in this timezone.
   */
  @IsOptional()
  @IsString()
  @MaxLength(50)
  timezone?: string;

  /**
   * If true, the input times are already in UTC and should not be converted.
   */
  @IsOptional()
  @IsBoolean()
  timesAreUtc?: boolean;
}

/**
 * Response for exception operations
 */
export interface ExceptionResponse {
  groupId: string;
  exceptionDate: string;
  reason: string | null;
  addedAt: Date;
}

/**
 * Response for list of exceptions
 */
export interface ExceptionListResponse {
  groupId: string;
  exceptions: ExceptionResponse[];
  total: number;
}

/**
 * Response for modifying series from a date
 */
export interface ModifySeriesFromResponse {
  groupId: string;
  modifiedFrom: Date;
  modifiedCount: number;
  appointments: AppointmentResponse[];
}

/**
 * Response for terminating a series
 */
export interface TerminateSeriesResponse {
  groupId: string;
  terminatedAfter: Date;
  terminatedCount: number;
  remainingCount: number;
  terminationAction: 'cancel' | 'delete';
}

/**
 * Response for updating a single occurrence
 */
export interface UpdateSingleOccurrenceResponse {
  appointment: AppointmentResponse;
  isOverridden: boolean;
  overriddenAt: Date;
}
