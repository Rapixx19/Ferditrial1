/**
 * React Query configuration and query key factories
 */

import { QueryClient } from '@tanstack/react-query';

/**
 * Create a configured QueryClient instance
 */
export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 5 * 60 * 1000, // 5 minutes
        gcTime: 10 * 60 * 1000, // 10 minutes (garbage collection)
        retry: 1,
        refetchOnWindowFocus: false,
      },
      mutations: {
        retry: 1,
      },
    },
  });
}

/**
 * Query key factory for consistent cache key management
 * Uses a hierarchical structure for easy invalidation:
 * - Invalidate all: queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all })
 * - Invalidate specific: queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.stats(['7d']) })
 */
export const queryKeys = {
  // Dashboard queries
  dashboard: {
    all: ['dashboard'] as const,
    stats: (params: [dateRange: string]) => ['dashboard', 'stats', ...params] as const,
    trends: (params: [dateRange: string]) => ['dashboard', 'trends', ...params] as const,
    appointments: () => ['dashboard', 'appointments'] as const,
    calls: () => ['dashboard', 'calls'] as const,
    activities: () => ['dashboard', 'activities'] as const,
  },

  // Customer queries
  customers: {
    all: ['customers'] as const,
    list: (filters: Record<string, unknown>) => ['customers', 'list', filters] as const,
    detail: (id: string) => ['customers', 'detail', id] as const,
    context: (id: string) => ['customers', 'context', id] as const,
    stats: () => ['customers', 'stats'] as const,
    tags: () => ['customers', 'tags'] as const,
  },

  // Lead queries
  leads: {
    all: ['leads'] as const,
    list: (filters: Record<string, unknown>) => ['leads', 'list', filters] as const,
    detail: (id: string) => ['leads', 'detail', id] as const,
    stats: (pipelineId?: string) => ['leads', 'stats', pipelineId] as const,
    pipeline: (id?: string) => ['leads', 'pipeline', id] as const,
    pipelines: () => ['leads', 'pipelines'] as const,
    stages: (pipelineId: string) => ['leads', 'stages', pipelineId] as const,
    byStage: (pipelineId: string) => ['leads', 'byStage', pipelineId] as const,
  },

  // Staff queries
  staff: {
    all: ['staff'] as const,
    list: (filters?: Record<string, unknown>) => ['staff', 'list', filters] as const,
    detail: (id: string) => ['staff', 'detail', id] as const,
    availability: (id: string, date?: string) => ['staff', 'availability', id, date] as const,
  },

  // Appointment queries
  appointments: {
    all: ['appointments'] as const,
    list: (filters: Record<string, unknown>) => ['appointments', 'list', filters] as const,
    detail: (id: string) => ['appointments', 'detail', id] as const,
    upcoming: () => ['appointments', 'upcoming'] as const,
    today: () => ['appointments', 'today'] as const,
  },

  // Service queries
  services: {
    all: ['services'] as const,
    list: (filters?: Record<string, unknown>) => ['services', 'list', filters] as const,
    detail: (id: string) => ['services', 'detail', id] as const,
    categories: () => ['services', 'categories'] as const,
  },

  // Location queries
  locations: {
    all: ['locations'] as const,
    list: (filters?: Record<string, unknown>) => ['locations', 'list', filters] as const,
    detail: (id: string) => ['locations', 'detail', id] as const,
    hours: (id: string) => ['locations', 'hours', id] as const,
  },

  // Integration queries
  integrations: {
    all: ['integrations'] as const,
    list: () => ['integrations', 'list'] as const,
    detail: (id: string) => ['integrations', 'detail', id] as const,
    available: () => ['integrations', 'available'] as const,
    webhooks: () => ['integrations', 'webhooks'] as const,
    webhook: (id: string) => ['integrations', 'webhook', id] as const,
  },

  // Knowledge base queries
  knowledge: {
    all: ['knowledge'] as const,
    documents: (filters?: Record<string, unknown>) => ['knowledge', 'documents', filters] as const,
    document: (id: string) => ['knowledge', 'document', id] as const,
    faqs: (filters?: Record<string, unknown>) => ['knowledge', 'faqs', filters] as const,
    faq: (id: string) => ['knowledge', 'faq', id] as const,
    categories: () => ['knowledge', 'categories'] as const,
    stats: () => ['knowledge', 'stats'] as const,
  },

  // Order queries
  orders: {
    all: ['orders'] as const,
    list: (filters: Record<string, unknown>) => ['orders', 'list', filters] as const,
    detail: (id: string) => ['orders', 'detail', id] as const,
    kanban: () => ['orders', 'kanban'] as const,
    stats: (startDate?: string, endDate?: string) => ['orders', 'stats', startDate, endDate] as const,
  },

  // Call queries
  calls: {
    all: ['calls'] as const,
    list: (filters: Record<string, unknown>) => ['calls', 'list', filters] as const,
    detail: (id: string) => ['calls', 'detail', id] as const,
    stats: (dateRange?: string) => ['calls', 'stats', dateRange] as const,
  },

  // Message queries
  messages: {
    all: ['messages'] as const,
    conversations: (filters?: Record<string, unknown>) => ['messages', 'conversations', filters] as const,
    conversation: (id: string) => ['messages', 'conversation', id] as const,
    stats: () => ['messages', 'stats'] as const,
  },

  // Analytics queries
  analytics: {
    all: ['analytics'] as const,
    overview: (dateRange: string) => ['analytics', 'overview', dateRange] as const,
    calls: (dateRange: string) => ['analytics', 'calls', dateRange] as const,
    appointments: (dateRange: string) => ['analytics', 'appointments', dateRange] as const,
    messages: (dateRange: string) => ['analytics', 'messages', dateRange] as const,
    leads: (dateRange: string) => ['analytics', 'leads', dateRange] as const,
  },

  // Settings queries
  settings: {
    all: ['settings'] as const,
    general: () => ['settings', 'general'] as const,
    notifications: () => ['settings', 'notifications'] as const,
    security: () => ['settings', 'security'] as const,
    billing: () => ['settings', 'billing'] as const,
  },
} as const;

/**
 * Type helper for extracting query key types
 */
export type QueryKeys = typeof queryKeys;
