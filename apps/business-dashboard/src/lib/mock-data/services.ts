/**
 * Mock service data for demo mode
 */

import type { Service } from '@/types';

export interface ServiceWithDetails extends Service {
  staffCount?: number;
  appointmentCount?: number;
}

export function getMockServices(): ServiceWithDetails[] {
  return [
    {
      id: 'svc-1',
      tenantId: 'tenant-1',
      name: 'Premium Consultation',
      description: 'Full consultation service with comprehensive review and recommendations',
      durationMinutes: 60,
      price: 150,
      category: 'consultation',
      requiresStaff: true,
      bufferBeforeMinutes: 15,
      bufferAfterMinutes: 15,
      active: true,
      metadata: {},
      createdAt: '2025-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
      staffCount: 3,
      appointmentCount: 234,
    },
    {
      id: 'svc-2',
      tenantId: 'tenant-1',
      name: 'Quick Check-up',
      description: 'Brief consultation for quick questions and follow-ups',
      durationMinutes: 30,
      price: 75,
      category: 'consultation',
      requiresStaff: true,
      bufferBeforeMinutes: 5,
      bufferAfterMinutes: 5,
      active: true,
      metadata: {},
      createdAt: '2025-01-15T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
      staffCount: 2,
      appointmentCount: 156,
    },
    {
      id: 'svc-3',
      tenantId: 'tenant-1',
      name: 'Onboarding Session',
      description: 'Complete onboarding for new clients with full system walkthrough',
      durationMinutes: 120,
      price: 200,
      category: 'onboarding',
      requiresStaff: true,
      bufferBeforeMinutes: 15,
      bufferAfterMinutes: 30,
      active: true,
      metadata: {},
      createdAt: '2025-02-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
      staffCount: 1,
      appointmentCount: 89,
    },
    {
      id: 'svc-4',
      tenantId: 'tenant-1',
      name: 'Strategy Session',
      description: 'In-depth strategy planning and roadmap development',
      durationMinutes: 90,
      price: 250,
      category: 'consultation',
      requiresStaff: true,
      bufferBeforeMinutes: 15,
      bufferAfterMinutes: 15,
      active: true,
      metadata: {},
      createdAt: '2025-03-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
      staffCount: 2,
      appointmentCount: 67,
    },
    {
      id: 'svc-5',
      tenantId: 'tenant-1',
      name: 'Training Workshop',
      description: 'Group training session for team members',
      durationMinutes: 180,
      price: 400,
      category: 'training',
      requiresStaff: true,
      bufferBeforeMinutes: 30,
      bufferAfterMinutes: 30,
      active: false,
      metadata: {},
      createdAt: '2025-04-01T00:00:00Z',
      updatedAt: '2025-12-01T00:00:00Z',
      staffCount: 1,
      appointmentCount: 12,
    },
  ];
}

export interface ServiceStats {
  total: number;
  active: number;
  inactive: number;
  byCategory: Record<string, number>;
  totalRevenue: number;
  avgPrice: number;
}

export function calculateServiceStats(services: ServiceWithDetails[]): ServiceStats {
  const byCategory: Record<string, number> = {};
  let totalRevenue = 0;

  services.forEach((s) => {
    const category = s.category || 'Uncategorized';
    byCategory[category] = (byCategory[category] || 0) + 1;
    totalRevenue += (s.price || 0) * (s.appointmentCount || 0);
  });

  const activeServices = services.filter((s) => s.active);
  const avgPrice = activeServices.length > 0
    ? activeServices.reduce((sum, s) => sum + (s.price || 0), 0) / activeServices.length
    : 0;

  return {
    total: services.length,
    active: activeServices.length,
    inactive: services.filter((s) => !s.active).length,
    byCategory,
    totalRevenue,
    avgPrice: Math.round(avgPrice * 100) / 100,
  };
}
