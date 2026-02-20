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
  IsBoolean,
  IsInt,
  Min,
  Max,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotPastDate, IsAfterDate } from '../../common/validators/date.validator.js';

export class CreateAppointmentDto {
  @ApiPropertyOptional({
    description: 'Tenant ID (automatically set from authenticated user context)',
    example: 'f47ac10b-58cc-4372-a567-0e02b2c3d479',
  })
  @IsOptional()
  @IsUUID()
  tenantId?: string;

  @ApiPropertyOptional({
    description: 'Location ID where the appointment takes place',
    example: 'loc-123e4567-e89b-12d3-a456-426614174000',
  })
  @IsOptional()
  @IsUUID()
  locationId?: string;

  @ApiPropertyOptional({
    description: 'Customer ID for the appointment',
    example: 'cust-123e4567-e89b-12d3-a456-426614174000',
  })
  @IsOptional()
  @IsUUID()
  customerId?: string;

  @ApiPropertyOptional({
    description: 'Service ID being booked',
    example: 'svc-123e4567-e89b-12d3-a456-426614174000',
  })
  @IsOptional()
  @IsUUID()
  serviceId?: string;

  @ApiPropertyOptional({
    description: 'Staff member ID assigned to the appointment',
    example: 'staff-123e4567-e89b-12d3-a456-426614174000',
  })
  @IsOptional()
  @IsUUID()
  staffId?: string;

  @ApiProperty({
    description: 'Appointment start time in ISO 8601 format',
    example: '2026-02-15T10:00:00Z',
  })
  @IsDateString()
  @IsNotPastDate({ message: 'startTime cannot be in the past' })
  startTime!: string;

  @ApiProperty({
    description: 'Appointment end time in ISO 8601 format',
    example: '2026-02-15T11:00:00Z',
  })
  @IsDateString()
  @IsAfterDate('startTime', { message: 'endTime must be after startTime' })
  endTime!: string;

  @ApiPropertyOptional({
    description: 'Appointment status',
    example: 'scheduled',
    enum: ['scheduled', 'confirmed', 'completed', 'cancelled', 'no_show'],
    default: 'scheduled',
  })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  @IsIn(['scheduled', 'confirmed', 'completed', 'cancelled', 'no_show'])
  status?: string;

  @ApiPropertyOptional({
    description: 'Additional notes about the appointment',
    example: 'Customer requested a quiet room',
  })
  @IsOptional()
  @IsString()
  notes?: string;

  @ApiPropertyOptional({
    description: 'Appointment price in cents',
    example: 5000,
  })
  @IsOptional()
  @IsNumber()
  price?: number;

  @ApiPropertyOptional({
    description: 'Additional metadata for the appointment',
    example: { source: 'phone_call', bookedBy: 'ai_receptionist' },
  })
  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;

  @ApiPropertyOptional({
    description:
      'Timezone for the appointment times (IANA format). If provided, times are interpreted as local times in this timezone.',
    example: 'America/New_York',
  })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  timezone?: string;

  @ApiPropertyOptional({
    description: 'If true, the input times are already in UTC and should not be converted',
    example: false,
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  timesAreUtc?: boolean;

  // Restaurant-specific fields
  @ApiPropertyOptional({
    description: 'Number of guests for restaurant reservations (1-50)',
    example: 4,
    minimum: 1,
    maximum: 50,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(50)
  partySize?: number;

  @ApiPropertyOptional({
    description: 'Special requests for the reservation (allergies, celebrations, dietary needs)',
    example: 'Birthday celebration, nut allergy',
  })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  specialRequests?: string;

  @ApiPropertyOptional({
    description: 'Table preference for restaurant reservations',
    example: 'outdoor',
    enum: ['indoor', 'outdoor', 'booth', 'bar', 'window', 'private'],
  })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  @IsIn(['indoor', 'outdoor', 'booth', 'bar', 'window', 'private'])
  tablePreference?: string;
}

export class UpdateAppointmentDto {
  @ApiPropertyOptional({
    description: 'Location ID where the appointment takes place',
    example: 'loc-123e4567-e89b-12d3-a456-426614174000',
  })
  @IsOptional()
  @IsUUID()
  locationId?: string;

  @ApiPropertyOptional({
    description: 'Customer ID for the appointment',
    example: 'cust-123e4567-e89b-12d3-a456-426614174000',
  })
  @IsOptional()
  @IsUUID()
  customerId?: string;

  @ApiPropertyOptional({
    description: 'Service ID being booked',
    example: 'svc-123e4567-e89b-12d3-a456-426614174000',
  })
  @IsOptional()
  @IsUUID()
  serviceId?: string;

  @ApiPropertyOptional({
    description: 'Staff member ID assigned to the appointment',
    example: 'staff-123e4567-e89b-12d3-a456-426614174000',
  })
  @IsOptional()
  @IsUUID()
  staffId?: string;

  @ApiPropertyOptional({
    description: 'Appointment start time in ISO 8601 format',
    example: '2026-02-15T10:00:00Z',
  })
  @IsOptional()
  @IsDateString()
  @IsNotPastDate({ message: 'startTime cannot be in the past when rescheduling' })
  startTime?: string;

  @ApiPropertyOptional({
    description: 'Appointment end time in ISO 8601 format',
    example: '2026-02-15T11:00:00Z',
  })
  @IsOptional()
  @IsDateString()
  @IsAfterDate('startTime', { message: 'endTime must be after startTime' })
  endTime?: string;

  @ApiPropertyOptional({
    description: 'Appointment status',
    example: 'confirmed',
    enum: ['scheduled', 'confirmed', 'completed', 'cancelled', 'no_show'],
  })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  @IsIn(['scheduled', 'confirmed', 'completed', 'cancelled', 'no_show'])
  status?: string;

  @ApiPropertyOptional({
    description: 'Customer confirmation status',
    example: 'confirmed',
    enum: ['pending', 'confirmed', 'declined'],
  })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  @IsIn(['pending', 'confirmed', 'declined'])
  confirmationStatus?: string;

  @ApiPropertyOptional({
    description: 'Additional notes about the appointment',
    example: 'Customer requested a quiet room',
  })
  @IsOptional()
  @IsString()
  notes?: string;

  @ApiPropertyOptional({
    description: 'Appointment price in cents',
    example: 5000,
  })
  @IsOptional()
  @IsNumber()
  price?: number;

  @ApiPropertyOptional({
    description: 'Additional metadata for the appointment',
    example: { source: 'phone_call', bookedBy: 'ai_receptionist' },
  })
  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;

  @ApiPropertyOptional({
    description: 'Timezone for the appointment times (IANA format)',
    example: 'America/New_York',
  })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  timezone?: string;

  @ApiPropertyOptional({
    description: 'If true, the input times are already in UTC and should not be converted',
    example: false,
  })
  @IsOptional()
  @IsBoolean()
  timesAreUtc?: boolean;

  // Restaurant-specific fields
  @ApiPropertyOptional({
    description: 'Number of guests for restaurant reservations (1-50)',
    example: 4,
    minimum: 1,
    maximum: 50,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(50)
  partySize?: number;

  @ApiPropertyOptional({
    description: 'Special requests for the reservation (allergies, celebrations, dietary needs)',
    example: 'Birthday celebration, nut allergy',
  })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  specialRequests?: string;

  @ApiPropertyOptional({
    description: 'Table preference for restaurant reservations',
    example: 'outdoor',
    enum: ['indoor', 'outdoor', 'booth', 'bar', 'window', 'private'],
  })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  @IsIn(['indoor', 'outdoor', 'booth', 'bar', 'window', 'private'])
  tablePreference?: string;
}

/**
 * Timezone information included in appointment responses
 */
export interface AppointmentTimezoneInfo {
  /** The timezone used for this appointment (IANA format) */
  timezone: string;
  /** UTC offset at the appointment start time (e.g., '-05:00') */
  utcOffset: string;
  /** Human-readable timezone name (e.g., 'Eastern Standard Time') */
  displayName: string;
  /** Start time formatted in the local timezone */
  localStartTime: string;
  /** End time formatted in the local timezone */
  localEndTime: string;
}

export interface AppointmentResponse {
  id: string;
  tenantId: string;
  locationId: string | null;
  customerId: string | null;
  serviceId: string | null;
  staffId: string | null;
  /** Start time in UTC */
  startTime: Date;
  /** End time in UTC */
  endTime: Date;
  status: string;
  confirmationStatus: string | null;
  reminderSent: boolean;
  reminderSentAt: Date | null;
  notes: string | null;
  price: number | null;
  metadata: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
  /** Timezone information for display purposes */
  timezoneInfo?: AppointmentTimezoneInfo;
  // Restaurant-specific fields
  /** Number of guests for restaurant reservations */
  partySize?: number | null;
  /** Special requests (allergies, celebrations, etc.) */
  specialRequests?: string | null;
  /** Table preference (indoor, outdoor, booth, bar, window, private) */
  tablePreference?: string | null;
}

export interface AppointmentListResponse {
  data: AppointmentResponse[];
  total: number;
  page: number;
  limit: number;
}

export interface AvailabilitySlot {
  /** Slot start time in UTC */
  startTime: Date;
  /** Slot end time in UTC */
  endTime: Date;
  staffId?: string;
  staffName?: string;
  /** Local start time in the business timezone (e.g., '2024-03-15T10:00:00') */
  localStartTime?: string;
  /** Local end time in the business timezone (e.g., '2024-03-15T11:00:00') */
  localEndTime?: string;
  /** The timezone used for local times */
  timezone?: string;
}
