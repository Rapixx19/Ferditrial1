'use client';

import { useState, useEffect } from 'react';
import { apiClient, isDemoMode } from '../api/client';
import type { AdminStats } from '@/types';

// Extended stats for overview cards
export interface OverviewStats {
  vapiNumbers: {
    available: number;
    assigned: number;
    total: number;
  };
  leads: {
    newThisWeek: number;
    total: number;
  };
  industryBrains: {
    total: number;
    documentsTotal: number;
  };
  integrations: {
    healthyCount: number;
    totalCount: number;
  };
  systemHealth: {
    status: 'healthy' | 'degraded' | 'unhealthy';
    uptimePercentage: number;
  };
}

// Demo data
const demoStats: AdminStats = {
  totalTenants: 47,
  activeTenants: 42,
  totalUsers: 156,
  activeSubscriptions: 38,
  monthlyRevenue: 18750,
  // Enhanced stats
  callsToday: 127,
  callsThisWeek: 842,
  appointmentsToday: 34,
  suspendedAiTenants: 2,
  tenantsNearUsageLimit: 5,
  recentSignups: [
    {
      id: '1',
      name: 'Wellness Spa Center',
      subdomain: 'wellness-spa',
      industryId: 'spa',
      subscriptionTier: 'professional',
      phoneNumber: '+1234567890',
      whatsappNumber: null,
      settings: {},
      active: true,
      createdAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: '2',
      name: 'Downtown Dental',
      subdomain: 'downtown-dental',
      industryId: 'dental',
      subscriptionTier: 'starter',
      phoneNumber: '+1234567891',
      whatsappNumber: null,
      settings: {},
      active: true,
      createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: '3',
      name: 'Elite Fitness Studio',
      subdomain: 'elite-fitness',
      industryId: 'fitness',
      subscriptionTier: 'professional',
      phoneNumber: '+1234567892',
      whatsappNumber: null,
      settings: {},
      active: true,
      createdAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
      updatedAt: new Date().toISOString(),
    },
  ],
};

const demoOverviewStats: OverviewStats = {
  vapiNumbers: {
    available: 2,
    assigned: 3,
    total: 6,
  },
  leads: {
    newThisWeek: 5,
    total: 23,
  },
  industryBrains: {
    total: 5,
    documentsTotal: 51,
  },
  integrations: {
    healthyCount: 7,
    totalCount: 8,
  },
  systemHealth: {
    status: 'healthy',
    uptimePercentage: 99.8,
  },
};

export function useAdminDashboard() {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [overviewStats, setOverviewStats] = useState<OverviewStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchStats = async () => {
      if (isDemoMode) {
        // Simulate loading delay
        await new Promise((resolve) => setTimeout(resolve, 500));
        setStats(demoStats);
        setOverviewStats(demoOverviewStats);
        setIsLoading(false);
        return;
      }

      try {
        const [dashboardData, overviewData] = await Promise.all([
          apiClient.get<AdminStats>('/api/v1/admin/stats'),
          apiClient.get<OverviewStats>('/api/v1/admin/overview-stats').catch(() => null),
        ]);
        setStats(dashboardData);
        setOverviewStats(overviewData || demoOverviewStats);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load dashboard stats');
      } finally {
        setIsLoading(false);
      }
    };

    fetchStats();
  }, []);

  return { stats, overviewStats, isLoading, error };
}
