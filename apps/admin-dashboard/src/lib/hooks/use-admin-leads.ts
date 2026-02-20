'use client';

import { useState, useEffect, useCallback } from 'react';
import { apiClient, isDemoMode } from '../api/client';

export type LeadStage = 'new' | 'contacted' | 'qualified' | 'converted' | 'lost';
export type LeadSource = 'phone' | 'web' | 'referral' | 'social' | 'other';

export interface PlatformLead {
  id: string;
  tenantId: string;
  tenantName: string;
  name: string;
  email: string | null;
  phone: string | null;
  source: string | null;
  stage: string;
  assignedTo: string | null;
  assignedUserName: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface LeadStats {
  total: number;
  byStage: Record<string, number>;
  bySource: Record<string, number>;
  newThisWeek: number;
  convertedThisMonth: number;
}

export interface LeadFilters {
  stage?: LeadStage;
  source?: LeadSource;
  tenantId?: string;
  startDate?: string;
  endDate?: string;
  search?: string;
}

interface LeadsResponse {
  data: PlatformLead[];
  stats: LeadStats;
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

// Demo data
const demoLeads: PlatformLead[] = [
  {
    id: '1',
    tenantId: 'tenant-1',
    tenantName: 'Wellness Spa Center',
    name: 'Alice Johnson',
    email: 'alice.johnson@email.com',
    phone: '+1 (555) 111-2222',
    source: 'phone',
    stage: 'new',
    assignedTo: null,
    assignedUserName: null,
    notes: 'Interested in monthly massage packages',
    createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
    updatedAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: '2',
    tenantId: 'tenant-2',
    tenantName: 'Downtown Dental',
    name: 'Bob Smith',
    email: 'bob.smith@email.com',
    phone: '+1 (555) 222-3333',
    source: 'web',
    stage: 'contacted',
    assignedTo: 'user-1',
    assignedUserName: 'Sarah Wilson',
    notes: 'Looking for teeth whitening services',
    createdAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString(),
    updatedAt: new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: '3',
    tenantId: 'tenant-3',
    tenantName: 'Elite Fitness Studio',
    name: 'Carol Williams',
    email: 'carol.w@email.com',
    phone: '+1 (555) 333-4444',
    source: 'referral',
    stage: 'qualified',
    assignedTo: 'user-2',
    assignedUserName: 'Mike Johnson',
    notes: 'Referred by existing member, interested in personal training',
    createdAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
    updatedAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: '4',
    tenantId: 'tenant-1',
    tenantName: 'Wellness Spa Center',
    name: 'David Brown',
    email: 'david.b@email.com',
    phone: '+1 (555) 444-5555',
    source: 'social',
    stage: 'converted',
    assignedTo: 'user-3',
    assignedUserName: 'Emily Davis',
    notes: 'Converted to premium membership',
    createdAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
    updatedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: '5',
    tenantId: 'tenant-2',
    tenantName: 'Downtown Dental',
    name: 'Emma Davis',
    email: 'emma.davis@email.com',
    phone: null,
    source: 'web',
    stage: 'new',
    assignedTo: null,
    assignedUserName: null,
    notes: 'Submitted inquiry form for dental checkup',
    createdAt: new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString(),
    updatedAt: new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: '6',
    tenantId: 'tenant-4',
    tenantName: 'The Gourmet Kitchen',
    name: 'Frank Miller',
    email: 'frank.m@email.com',
    phone: '+1 (555) 555-6666',
    source: 'phone',
    stage: 'contacted',
    assignedTo: 'user-4',
    assignedUserName: 'James Wilson',
    notes: 'Called about catering services for corporate event',
    createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
    updatedAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: '7',
    tenantId: 'tenant-3',
    tenantName: 'Elite Fitness Studio',
    name: 'Grace Lee',
    email: 'grace.lee@email.com',
    phone: '+1 (555) 666-7777',
    source: 'other',
    stage: 'lost',
    assignedTo: 'user-2',
    assignedUserName: 'Mike Johnson',
    notes: 'Went with competitor due to location',
    createdAt: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString(),
    updatedAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(),
  },
];

const demoStats: LeadStats = {
  total: 7,
  byStage: {
    new: 2,
    contacted: 2,
    qualified: 1,
    converted: 1,
    lost: 1,
  },
  bySource: {
    phone: 2,
    web: 2,
    referral: 1,
    social: 1,
    other: 1,
  },
  newThisWeek: 3,
  convertedThisMonth: 1,
};

export function useAdminLeads(filters: LeadFilters = {}) {
  const [leads, setLeads] = useState<PlatformLead[]>([]);
  const [stats, setStats] = useState<LeadStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const fetchLeads = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    if (isDemoMode) {
      await new Promise((resolve) => setTimeout(resolve, 500));

      let filtered = [...demoLeads];

      if (filters.stage) {
        filtered = filtered.filter((l) => l.stage === filters.stage);
      }
      if (filters.source) {
        filtered = filtered.filter((l) => l.source === filters.source);
      }
      if (filters.tenantId) {
        filtered = filtered.filter((l) => l.tenantId === filters.tenantId);
      }
      if (filters.search) {
        const search = filters.search.toLowerCase();
        filtered = filtered.filter(
          (l) =>
            l.name.toLowerCase().includes(search) ||
            l.email?.toLowerCase().includes(search) ||
            l.tenantName.toLowerCase().includes(search)
        );
      }

      setLeads(filtered);
      setStats(demoStats);
      setTotalPages(1);
      setIsLoading(false);
      return;
    }

    try {
      const params: Record<string, string | number> = { page, limit: 20 };
      if (filters.stage) params.stage = filters.stage;
      if (filters.source) params.source = filters.source;
      if (filters.tenantId) params.tenantId = filters.tenantId;
      if (filters.startDate) params.startDate = filters.startDate;
      if (filters.endDate) params.endDate = filters.endDate;
      if (filters.search) params.search = filters.search;

      const response = await apiClient.get<LeadsResponse>('/api/v1/admin/leads', params);

      setLeads(response.data);
      setStats(response.stats);
      setTotalPages(response.meta.totalPages);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load leads');
    } finally {
      setIsLoading(false);
    }
  }, [filters.stage, filters.source, filters.tenantId, filters.startDate, filters.endDate, filters.search, page]);

  useEffect(() => {
    fetchLeads();
  }, [fetchLeads]);

  return {
    leads,
    stats,
    isLoading,
    error,
    page,
    totalPages,
    setPage,
    refetch: fetchLeads,
  };
}
