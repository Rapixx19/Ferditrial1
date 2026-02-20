/**
 * Mock staff data for demo mode
 */

import type { Staff } from '@/types';

export interface StaffWithDetails extends Staff {
  appointmentCount?: number;
  serviceIds?: string[];
}

export function getMockStaff(): StaffWithDetails[] {
  return [
    {
      id: 'staff-1',
      tenantId: 'tenant-1',
      locationId: 'loc-1',
      userId: 'user-1',
      name: 'Dr. Michael Chen',
      role: 'Senior Consultant',
      email: 'michael.chen@company.com',
      phone: '+1 (555) 100-0001',
      specialties: ['consultation', 'strategy'],
      availabilityRules: {
        monday: { start: '09:00', end: '17:00' },
        tuesday: { start: '09:00', end: '17:00' },
        wednesday: { start: '09:00', end: '17:00' },
        thursday: { start: '09:00', end: '17:00' },
        friday: { start: '09:00', end: '15:00' },
      },
      active: true,
      createdAt: '2025-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
      appointmentCount: 156,
      serviceIds: ['svc-1', 'svc-3'],
    },
    {
      id: 'staff-2',
      tenantId: 'tenant-1',
      locationId: 'loc-1',
      userId: 'user-2',
      name: 'Emily Rodriguez',
      role: 'Consultant',
      email: 'emily.rodriguez@company.com',
      phone: '+1 (555) 100-0002',
      specialties: ['quick-consult', 'follow-ups'],
      availabilityRules: {
        monday: { start: '10:00', end: '18:00' },
        tuesday: { start: '10:00', end: '18:00' },
        wednesday: { start: '10:00', end: '18:00' },
        thursday: { start: '10:00', end: '18:00' },
        friday: { start: '10:00', end: '16:00' },
      },
      active: true,
      createdAt: '2025-02-15T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
      appointmentCount: 98,
      serviceIds: ['svc-2'],
    },
    {
      id: 'staff-3',
      tenantId: 'tenant-1',
      locationId: 'loc-1',
      userId: 'user-3',
      name: 'Alex Thompson',
      role: 'Onboarding Specialist',
      email: 'alex.thompson@company.com',
      phone: '+1 (555) 100-0003',
      specialties: ['onboarding', 'training'],
      availabilityRules: {
        monday: { start: '08:00', end: '16:00' },
        tuesday: { start: '08:00', end: '16:00' },
        wednesday: { start: '08:00', end: '16:00' },
        thursday: { start: '08:00', end: '16:00' },
        friday: { start: '08:00', end: '14:00' },
      },
      active: true,
      createdAt: '2025-03-10T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
      appointmentCount: 72,
      serviceIds: ['svc-3'],
    },
    {
      id: 'staff-4',
      tenantId: 'tenant-1',
      locationId: 'loc-1',
      userId: 'user-4',
      name: 'Sarah Kim',
      role: 'Support Specialist',
      email: 'sarah.kim@company.com',
      phone: '+1 (555) 100-0004',
      specialties: ['support', 'troubleshooting'],
      availabilityRules: {
        monday: { start: '09:00', end: '17:00' },
        tuesday: { start: '09:00', end: '17:00' },
        wednesday: { start: '09:00', end: '17:00' },
        thursday: { start: '09:00', end: '17:00' },
        friday: { start: '09:00', end: '17:00' },
      },
      active: true,
      createdAt: '2025-04-20T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
      appointmentCount: 45,
      serviceIds: ['svc-1', 'svc-2'],
    },
    {
      id: 'staff-5',
      tenantId: 'tenant-1',
      locationId: 'loc-2',
      userId: 'user-5',
      name: 'James Wilson',
      role: 'Senior Consultant',
      email: 'james.wilson@company.com',
      phone: '+1 (555) 100-0005',
      specialties: ['consultation', 'enterprise'],
      availabilityRules: {
        monday: { start: '08:00', end: '16:00' },
        tuesday: { start: '08:00', end: '16:00' },
        wednesday: { start: '08:00', end: '16:00' },
        thursday: { start: '08:00', end: '16:00' },
        friday: { start: '08:00', end: '12:00' },
      },
      active: false,
      createdAt: '2025-01-15T00:00:00Z',
      updatedAt: '2025-12-01T00:00:00Z',
      appointmentCount: 0,
      serviceIds: ['svc-1'],
    },
  ];
}

export interface StaffStats {
  total: number;
  active: number;
  inactive: number;
  byLocation: Record<string, number>;
  byRole: Record<string, number>;
}

export function calculateStaffStats(staff: StaffWithDetails[]): StaffStats {
  const byLocation: Record<string, number> = {};
  const byRole: Record<string, number> = {};

  staff.forEach((s) => {
    if (s.locationId) {
      byLocation[s.locationId] = (byLocation[s.locationId] || 0) + 1;
    }
    const role = s.role || 'Unassigned';
    byRole[role] = (byRole[role] || 0) + 1;
  });

  return {
    total: staff.length,
    active: staff.filter((s) => s.active).length,
    inactive: staff.filter((s) => !s.active).length,
    byLocation,
    byRole,
  };
}
