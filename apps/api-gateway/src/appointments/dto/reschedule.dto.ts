import 'reflect-metadata';
import { IsDateString, IsOptional, IsString, MaxLength } from 'class-validator';
import { IsNotPastDate, IsAfterDate } from '../../common/validators/date.validator.js';

/**
 * DTO for rescheduling an existing appointment
 */
export class RescheduleAppointmentDto {
  @IsDateString()
  @IsNotPastDate({ message: 'New start time cannot be in the past' })
  newStartTime!: string;

  @IsDateString()
  @IsAfterDate('newStartTime', { message: 'New end time must be after new start time' })
  newEndTime!: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  rescheduleReason?: string;

  @IsOptional()
  @IsString()
  notifyCustomer?: boolean;
}

/**
 * Response for a rescheduled appointment including original date info
 */
export interface RescheduleAppointmentResponse {
  id: string;
  tenantId: string;
  locationId: string | null;
  customerId: string | null;
  serviceId: string | null;
  staffId: string | null;
  startTime: Date;
  endTime: Date;
  originalStartTime: Date;
  originalEndTime: Date;
  status: string;
  confirmationStatus: string | null;
  reminderSent: boolean;
  reminderSentAt: Date | null;
  notes: string | null;
  price: number | null;
  metadata: Record<string, unknown>;
  rescheduleCount: number;
  lastRescheduledAt: Date;
  createdAt: Date;
  updatedAt: Date;
}
