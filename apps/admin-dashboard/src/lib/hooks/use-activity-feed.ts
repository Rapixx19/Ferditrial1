'use client';

import { useState, useEffect, useCallback } from 'react';
import { apiClient, isDemoMode } from '../api/client';

export interface ActivityItem {
  id: string;
  type: 'call' | 'appointment' | 'order' | 'signup';
  title: string;
  description: string;
  tenantId?: string;
  tenantName?: string;
  createdAt: string;
  metadata?: Record<string, unknown>;
}

export interface ActivityFeed {
  activities: ActivityItem[];
  hasMore: boolean;
}

// Demo data
const demoActivity: ActivityFeed = {
  activities: [
    {
      id: 'call-1',
      type: 'call',
      title: 'Phone Call',
      description: 'Inbound call (3m)',
      tenantId: 'tenant-1',
      tenantName: 'Wellness Spa Center',
      createdAt: new Date(Date.now() - 5 * 60 * 1000).toISOString(),
      metadata: { direction: 'inbound', duration: 180 },
    },
    {
      id: 'appointment-1',
      type: 'appointment',
      title: 'New Appointment',
      description: 'Sarah Johnson booked an appointment',
      tenantId: 'tenant-2',
      tenantName: 'Downtown Dental',
      createdAt: new Date(Date.now() - 12 * 60 * 1000).toISOString(),
    },
    {
      id: 'order-1',
      type: 'order',
      title: 'New Order',
      description: 'Order #a4b2c1 from Mike Chen',
      tenantId: 'tenant-3',
      tenantName: 'Pizza Palace',
      createdAt: new Date(Date.now() - 18 * 60 * 1000).toISOString(),
      metadata: { total: 45.99, status: 'pending' },
    },
    {
      id: 'call-2',
      type: 'call',
      title: 'Phone Call',
      description: 'Outbound call (5m)',
      tenantId: 'tenant-1',
      tenantName: 'Wellness Spa Center',
      createdAt: new Date(Date.now() - 25 * 60 * 1000).toISOString(),
      metadata: { direction: 'outbound', duration: 300 },
    },
    {
      id: 'signup-1',
      type: 'signup',
      title: 'New Business',
      description: 'Elite Fitness Studio joined the platform',
      tenantId: 'tenant-4',
      tenantName: 'Elite Fitness Studio',
      createdAt: new Date(Date.now() - 45 * 60 * 1000).toISOString(),
      metadata: { industryId: 'fitness' },
    },
    {
      id: 'appointment-2',
      type: 'appointment',
      title: 'New Appointment',
      description: 'John Smith booked an appointment',
      tenantId: 'tenant-2',
      tenantName: 'Downtown Dental',
      createdAt: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
    },
    {
      id: 'call-3',
      type: 'call',
      title: 'Phone Call',
      description: 'Inbound call (2m)',
      tenantId: 'tenant-5',
      tenantName: 'Metro Hair Salon',
      createdAt: new Date(Date.now() - 75 * 60 * 1000).toISOString(),
      metadata: { direction: 'inbound', duration: 120 },
    },
    {
      id: 'order-2',
      type: 'order',
      title: 'New Order',
      description: 'Order #e5f3g2 from Lisa Park',
      tenantId: 'tenant-3',
      tenantName: 'Pizza Palace',
      createdAt: new Date(Date.now() - 90 * 60 * 1000).toISOString(),
      metadata: { total: 28.50, status: 'completed' },
    },
  ],
  hasMore: true,
};

export function useActivityFeed(refreshInterval = 30000) {
  const [data, setData] = useState<ActivityFeed | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchActivity = useCallback(async () => {
    if (isDemoMode) {
      await new Promise((resolve) => setTimeout(resolve, 300));
      // Add some randomness to demo data timestamps
      const activities = demoActivity.activities.map((a, i) => ({
        ...a,
        createdAt: new Date(Date.now() - (i + 1) * 5 * 60 * 1000 - Math.random() * 5 * 60 * 1000).toISOString(),
      }));
      setData({ ...demoActivity, activities });
      setIsLoading(false);
      return;
    }

    try {
      const response = await apiClient.get<ActivityFeed>('/api/v1/admin/activity');
      setData(response);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load activity feed');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchActivity();
    const interval = setInterval(fetchActivity, refreshInterval);
    return () => clearInterval(interval);
  }, [fetchActivity, refreshInterval]);

  return { data, isLoading, error, refresh: fetchActivity };
}
