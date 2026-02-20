/**
 * Mock location data for demo mode
 */

import type { Location } from '@/types';

export interface LocationWithDetails extends Location {
  staffCount?: number;
  appointmentCount?: number;
}

export function getMockLocations(): LocationWithDetails[] {
  return [
    {
      id: 'loc-1',
      tenantId: 'tenant-1',
      name: 'Main Office',
      address: '123 Business Ave, San Francisco, CA 94102',
      phoneNumber: '+1 (555) 123-0001',
      timezone: 'America/Los_Angeles',
      settings: {
        businessHours: {
          monday: { open: '09:00', close: '17:00' },
          tuesday: { open: '09:00', close: '17:00' },
          wednesday: { open: '09:00', close: '17:00' },
          thursday: { open: '09:00', close: '17:00' },
          friday: { open: '09:00', close: '15:00' },
          saturday: null,
          sunday: null,
        },
        email: 'main@company.com',
      },
      active: true,
      createdAt: '2025-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
      staffCount: 4,
      appointmentCount: 456,
    },
    {
      id: 'loc-2',
      tenantId: 'tenant-1',
      name: 'Downtown Branch',
      address: '456 Market St, San Francisco, CA 94103',
      phoneNumber: '+1 (555) 123-0002',
      timezone: 'America/Los_Angeles',
      settings: {
        businessHours: {
          monday: { open: '08:00', close: '18:00' },
          tuesday: { open: '08:00', close: '18:00' },
          wednesday: { open: '08:00', close: '18:00' },
          thursday: { open: '08:00', close: '18:00' },
          friday: { open: '08:00', close: '18:00' },
          saturday: { open: '10:00', close: '14:00' },
          sunday: null,
        },
        email: 'downtown@company.com',
      },
      active: true,
      createdAt: '2025-03-15T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
      staffCount: 2,
      appointmentCount: 234,
    },
    {
      id: 'loc-3',
      tenantId: 'tenant-1',
      name: 'East Bay Office',
      address: '789 Oakland Ave, Oakland, CA 94612',
      phoneNumber: '+1 (555) 123-0003',
      timezone: 'America/Los_Angeles',
      settings: {
        businessHours: {
          monday: { open: '09:00', close: '17:00' },
          tuesday: { open: '09:00', close: '17:00' },
          wednesday: { open: '09:00', close: '17:00' },
          thursday: { open: '09:00', close: '17:00' },
          friday: { open: '09:00', close: '17:00' },
          saturday: null,
          sunday: null,
        },
        email: 'eastbay@company.com',
      },
      active: false,
      createdAt: '2025-06-01T00:00:00Z',
      updatedAt: '2025-11-15T00:00:00Z',
      staffCount: 0,
      appointmentCount: 89,
    },
  ];
}

export interface LocationStats {
  total: number;
  active: number;
  inactive: number;
  totalStaff: number;
  totalAppointments: number;
}

export function calculateLocationStats(locations: LocationWithDetails[]): LocationStats {
  return {
    total: locations.length,
    active: locations.filter((l) => l.active).length,
    inactive: locations.filter((l) => !l.active).length,
    totalStaff: locations.reduce((sum, l) => sum + (l.staffCount || 0), 0),
    totalAppointments: locations.reduce((sum, l) => sum + (l.appointmentCount || 0), 0),
  };
}
