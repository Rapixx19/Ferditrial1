/**
 * Appointments API endpoints
 */

import apiClient from './client';
import type {
  Appointment,
  AppointmentFilters,
  PaginatedResponse,
  CreateAppointmentInput,
  UpdateAppointmentInput,
  AvailabilitySlot,
} from '@/types';

export const appointmentsApi = {
  /**
   * List appointments with filters
   */
  list: (tenantId: string, filters?: AppointmentFilters): Promise<PaginatedResponse<Appointment>> =>
    apiClient.get(
      `/api/v1/tenants/${tenantId}/appointments`,
      filters as Record<string, string | number | boolean>,
    ),

  /**
   * Get appointment by ID
   */
  get: (tenantId: string, appointmentId: string): Promise<Appointment> =>
    apiClient.get(`/api/v1/tenants/${tenantId}/appointments/${appointmentId}`),

  /**
   * Get customer's appointments
   */
  getByCustomer: (
    tenantId: string,
    customerId: string,
    filters?: AppointmentFilters,
  ): Promise<PaginatedResponse<Appointment>> =>
    apiClient.get(
      `/api/v1/tenants/${tenantId}/appointments/customer/${customerId}`,
      filters as Record<string, string | number | boolean>,
    ),

  /**
   * Get customer's upcoming appointments
   */
  getUpcoming: (tenantId: string, customerId: string): Promise<Appointment[]> =>
    apiClient.get(`/api/v1/tenants/${tenantId}/appointments/customer/${customerId}/upcoming`),

  /**
   * Get available time slots
   */
  getAvailability: (
    tenantId: string,
    date: string,
    serviceId?: string,
    staffId?: string,
  ): Promise<AvailabilitySlot[]> =>
    apiClient.get(`/api/v1/tenants/${tenantId}/appointments/availability`, {
      date,
      serviceId,
      staffId,
    }),

  /**
   * Create a new appointment
   */
  create: (tenantId: string, data: CreateAppointmentInput): Promise<Appointment> =>
    apiClient.post(`/api/v1/tenants/${tenantId}/appointments`, data),

  /**
   * Update appointment
   */
  update: (
    tenantId: string,
    appointmentId: string,
    data: UpdateAppointmentInput,
  ): Promise<Appointment> =>
    apiClient.put(`/api/v1/tenants/${tenantId}/appointments/${appointmentId}`, data),

  /**
   * Patch appointment (partial update)
   */
  patch: (
    tenantId: string,
    appointmentId: string,
    data: Partial<UpdateAppointmentInput>,
  ): Promise<Appointment> =>
    apiClient.patch(`/api/v1/tenants/${tenantId}/appointments/${appointmentId}`, data),

  /**
   * Delete appointment
   */
  delete: (tenantId: string, appointmentId: string): Promise<void> =>
    apiClient.delete(`/api/v1/tenants/${tenantId}/appointments/${appointmentId}`),

  /**
   * Restore deleted appointment
   */
  restore: (tenantId: string, appointmentId: string): Promise<Appointment> =>
    apiClient.post(`/api/v1/tenants/${tenantId}/appointments/${appointmentId}/restore`),

  // Status updates
  status: {
    /**
     * Confirm appointment
     */
    confirm: (tenantId: string, appointmentId: string): Promise<Appointment> =>
      apiClient.post(`/api/v1/tenants/${tenantId}/appointments/${appointmentId}/confirm`),

    /**
     * Cancel appointment
     */
    cancel: (tenantId: string, appointmentId: string): Promise<Appointment> =>
      apiClient.post(`/api/v1/tenants/${tenantId}/appointments/${appointmentId}/cancel`),

    /**
     * Mark as completed
     */
    complete: (tenantId: string, appointmentId: string): Promise<Appointment> =>
      apiClient.post(`/api/v1/tenants/${tenantId}/appointments/${appointmentId}/complete`),

    /**
     * Mark as no-show
     */
    noShow: (tenantId: string, appointmentId: string): Promise<Appointment> =>
      apiClient.post(`/api/v1/tenants/${tenantId}/appointments/${appointmentId}/no-show`),
  },

  /**
   * Reschedule appointment
   */
  reschedule: (
    tenantId: string,
    appointmentId: string,
    data: { startTime: string; endTime: string; staffId?: string },
  ): Promise<{
    originalDate: string;
    newDate: string;
    appointment: Appointment;
  }> =>
    apiClient.patch(`/api/v1/tenants/${tenantId}/appointments/${appointmentId}/reschedule`, data),

  // Recurring appointments
  recurring: {
    /**
     * Create recurring appointment series
     */
    create: (
      tenantId: string,
      data: {
        customerId: string;
        serviceId?: string;
        staffId?: string;
        startTime: string;
        recurrencePattern: string;
        endDate?: string;
      },
    ): Promise<{
      groupId: string;
      seriesId: string;
      appointments: Appointment[];
    }> => apiClient.post(`/api/v1/tenants/${tenantId}/appointments/recurring`, data),

    /**
     * Get appointments in a series
     */
    getSeries: (
      tenantId: string,
      groupId: string,
      filters?: { page?: number; limit?: number },
    ): Promise<PaginatedResponse<Appointment>> =>
      apiClient.get(`/api/v1/tenants/${tenantId}/appointments/series/${groupId}`, filters),

    /**
     * Cancel entire series
     */
    cancelSeries: (tenantId: string, groupId: string): Promise<{ cancelledCount: number }> =>
      apiClient.delete(`/api/v1/tenants/${tenantId}/appointments/series/${groupId}`),
  },

  // Bulk operations
  bulk: {
    /**
     * Bulk create appointments
     */
    create: (tenantId: string, appointments: CreateAppointmentInput[]): Promise<Appointment[]> =>
      apiClient.post(`/api/v1/tenants/${tenantId}/appointments/bulk`, appointments),

    /**
     * Bulk delete appointments
     */
    delete: (tenantId: string, ids: string[]): Promise<void> =>
      apiClient.post(`/api/v1/tenants/${tenantId}/appointments/bulk/delete`, { ids }),
  },
};

export default appointmentsApi;
