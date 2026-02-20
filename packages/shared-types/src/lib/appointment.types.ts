// =============================================================================
// APPOINTMENTS & SCHEDULING
// =============================================================================

import type { Customer } from './customer.types.js';
import type { Service } from './service.types.js';
import type { Staff } from './service.types.js';
import type { Location } from './service.types.js';

export type AppointmentStatus = 'scheduled' | 'confirmed' | 'completed' | 'cancelled' | 'no_show';
export type ConfirmationStatus = 'pending' | 'confirmed' | 'declined';

export interface Appointment {
  id: string;
  tenantId: string;
  locationId: string | null;
  customerId: string | null;
  serviceId: string | null;
  staffId: string | null;
  startTime: string;
  endTime: string;
  status: AppointmentStatus;
  confirmationStatus: ConfirmationStatus | null;
  reminderSent: boolean;
  reminderSentAt: string | null;
  notes: string | null;
  price: number | null;
  metadata: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string | null;
  customer?: Customer;
  service?: Service;
  staff?: Staff;
  location?: Location;
  /** Restaurant-specific: Number of guests for the reservation (1-50) */
  partySize?: number | null;
  /** Restaurant-specific: Special requests (allergies, celebrations, etc.) */
  specialRequests?: string | null;
  /** Restaurant-specific: Table preference (indoor, outdoor, booth, bar, window, private) */
  tablePreference?: string | null;
}

export interface RecurringAppointmentGroup {
  id: string;
  tenantId: string;
  customerId: string;
  serviceId: string | null;
  staffId: string | null;
  recurrencePattern: string;
  startDate: string;
  endDate: string | null;
  exceptions: string[];
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AvailabilitySlot {
  startTime: string;
  endTime: string;
  staffId?: string;
  staffName?: string;
}

export interface AppointmentFilters {
  page?: number;
  limit?: number;
  status?: AppointmentStatus;
  confirmationStatus?: ConfirmationStatus;
  serviceId?: string;
  staffId?: string;
  locationId?: string;
  customerId?: string;
  startDate?: string;
  endDate?: string;
  includeDeleted?: boolean;
  [key: string]: string | number | boolean | string[] | undefined;
}

export interface CreateAppointmentInput {
  customerId: string;
  serviceId?: string;
  staffId?: string;
  locationId?: string;
  startTime: string;
  endTime: string;
  notes?: string;
  price?: number;
  /** Restaurant-specific: Number of guests for the reservation (1-50) */
  partySize?: number;
  /** Restaurant-specific: Special requests (allergies, celebrations, etc.) */
  specialRequests?: string;
  /** Restaurant-specific: Table preference (indoor, outdoor, booth, bar, window, private) */
  tablePreference?: string;
}

export interface UpdateAppointmentInput extends Partial<CreateAppointmentInput> {
  status?: AppointmentStatus;
  confirmationStatus?: ConfirmationStatus;
}
