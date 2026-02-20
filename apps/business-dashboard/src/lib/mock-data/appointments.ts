/**
 * Mock appointment data for demo mode (re-exported from dashboard for consistency)
 */

export { getMockAppointments } from './dashboard';
export type { Appointment } from '@/types';

export interface AppointmentFilters {
  status?: string;
  staffId?: string;
  locationId?: string;
  serviceId?: string;
  startDate?: string;
  endDate?: string;
  page?: number;
  limit?: number;
}

export interface AppointmentStats {
  total: number;
  today: number;
  upcoming: number;
  completed: number;
  cancelled: number;
  noShow: number;
  byStatus: Record<string, number>;
  byService: Record<string, number>;
  byStaff: Record<string, number>;
}

export function calculateAppointmentStats(appointments: { status: string; serviceId?: string; staffId?: string }[]): AppointmentStats {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  const byStatus: Record<string, number> = {};
  const byService: Record<string, number> = {};
  const byStaff: Record<string, number> = {};

  appointments.forEach((apt) => {
    byStatus[apt.status] = (byStatus[apt.status] || 0) + 1;
    if (apt.serviceId) {
      byService[apt.serviceId] = (byService[apt.serviceId] || 0) + 1;
    }
    if (apt.staffId) {
      byStaff[apt.staffId] = (byStaff[apt.staffId] || 0) + 1;
    }
  });

  return {
    total: appointments.length,
    today: byStatus['scheduled'] || 0 + (byStatus['confirmed'] || 0),
    upcoming: appointments.filter((a) => ['scheduled', 'confirmed'].includes(a.status)).length,
    completed: byStatus['completed'] || 0,
    cancelled: byStatus['cancelled'] || 0,
    noShow: byStatus['no_show'] || 0,
    byStatus,
    byService,
    byStaff,
  };
}
