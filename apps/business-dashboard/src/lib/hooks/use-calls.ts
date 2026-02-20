'use client';

import { useState, useCallback, useEffect, useRef } from 'react';
import { callsApi } from '../api/calls';
import { customersApi } from '../api/customers';
import { useTenantId } from './use-auth';
import type { Call, Customer, CallFilters, MessageDirection } from '@/types';

// Check if demo mode is enabled
const isDemoMode = (): boolean => {
  return process.env.NEXT_PUBLIC_DEMO_MODE === 'true';
};

// Call status type (derived from outcome)
export type CallStatus = 'completed' | 'missed' | 'in_progress' | 'voicemail';

// Extended call type with status and customer data
export interface CallWithDetails extends Call {
  status: CallStatus;
  customer?: Customer;
}

// Structured transcript message
export interface TranscriptMessage {
  role: 'assistant' | 'user';
  text: string;
  timestamp?: string;
}

// Stats response type
export interface CallStatsData {
  total: number;
  avgDuration: number;
  completedPercent: number;
  missed: number;
  totalCost: number;
}

// Filter state
export interface CallsFilterState {
  search: string;
  dateRange: 'today' | '7days' | '30days' | 'all';
  status: 'all' | CallStatus;
  direction: 'all' | MessageDirection;
}

// Mock customers for demo
const mockCustomers: Customer[] = [
  {
    id: 'cust-1',
    tenantId: 'tenant-1',
    phone: '+1 (555) 123-4567',
    email: 'sarah.johnson@example.com',
    name: 'Sarah Johnson',
    languagePreference: 'en',
    preferences: {},
    tags: ['VIP', 'Premium'],
    vip: true,
    blacklisted: false,
    createdAt: '2025-06-15T08:00:00Z',
    updatedAt: '2026-01-19T10:30:00Z',
  },
  {
    id: 'cust-2',
    tenantId: 'tenant-1',
    phone: '+1 (555) 234-5678',
    email: 'michael.chen@example.com',
    name: 'Michael Chen',
    languagePreference: 'en',
    preferences: {},
    tags: ['New Lead'],
    vip: false,
    blacklisted: false,
    createdAt: '2026-01-10T12:00:00Z',
    updatedAt: '2026-01-18T14:45:00Z',
  },
  {
    id: 'cust-3',
    tenantId: 'tenant-1',
    phone: '+1 (555) 345-6789',
    email: 'emily.davis@example.com',
    name: 'Emily Davis',
    languagePreference: 'en',
    preferences: {},
    tags: ['Corporate'],
    vip: true,
    blacklisted: false,
    createdAt: '2024-11-20T10:00:00Z',
    updatedAt: '2026-01-17T09:15:00Z',
  },
  {
    id: 'cust-4',
    tenantId: 'tenant-1',
    phone: '+1 (555) 456-7890',
    email: 'james.wilson@example.com',
    name: 'James Wilson',
    languagePreference: 'en',
    preferences: {},
    tags: ['Returning'],
    vip: false,
    blacklisted: false,
    createdAt: '2025-08-05T14:00:00Z',
    updatedAt: '2026-01-15T16:20:00Z',
  },
  {
    id: 'cust-5',
    tenantId: 'tenant-1',
    phone: '+1 (555) 567-8901',
    email: 'lisa.anderson@example.com',
    name: 'Lisa Anderson',
    languagePreference: 'en',
    preferences: {},
    tags: [],
    vip: false,
    blacklisted: false,
    createdAt: '2025-03-12T09:00:00Z',
    updatedAt: '2026-01-10T11:00:00Z',
  },
];

// Mock calls data for demo mode
function getMockCalls(): CallWithDetails[] {
  return [
    {
      id: 'call-1',
      tenantId: 'tenant-1',
      customerId: 'cust-1',
      interactionId: 'int-1',
      twilioCallSid: null,
      vapiCallId: 'vapi-call-001',
      phoneNumber: '+1 (555) 123-4567',
      direction: 'inbound',
      durationSeconds: 245,
      recordingUrl: 'https://example.com/recordings/call-1.mp3',
      transcript: 'Customer: Hi, I would like to book an appointment for next week...',
      intent: 'appointment_booking',
      sentiment: 'positive',
      confidenceScore: 0.92,
      outcome: 'appointment_booked',
      voiceProvider: 'vapi',
      vapiCost: 0.15,
      vapiSummary: 'Customer Sarah Johnson called to book a haircut appointment. She requested a slot on Tuesday at 2 PM. The appointment was successfully scheduled with stylist Emma for a haircut and color service. Customer expressed satisfaction with the booking process.',
      vapiEndReason: 'completed',
      createdAt: '2026-01-19T14:30:00Z',
      status: 'completed',
      customer: mockCustomers[0],
    },
    {
      id: 'call-2',
      tenantId: 'tenant-1',
      customerId: 'cust-2',
      interactionId: 'int-2',
      twilioCallSid: null,
      vapiCallId: 'vapi-call-002',
      phoneNumber: '+1 (555) 234-5678',
      direction: 'inbound',
      durationSeconds: 0,
      recordingUrl: null,
      transcript: null,
      intent: null,
      sentiment: null,
      confidenceScore: null,
      outcome: 'missed',
      voiceProvider: 'vapi',
      vapiCost: null,
      vapiSummary: null,
      vapiEndReason: 'no_answer',
      createdAt: '2026-01-19T13:15:00Z',
      status: 'missed',
      customer: mockCustomers[1],
    },
    {
      id: 'call-3',
      tenantId: 'tenant-1',
      customerId: 'cust-3',
      interactionId: 'int-3',
      twilioCallSid: null,
      vapiCallId: 'vapi-call-003',
      phoneNumber: '+1 (555) 345-6789',
      direction: 'outbound',
      durationSeconds: 180,
      recordingUrl: 'https://example.com/recordings/call-3.mp3',
      transcript: 'AI: Hello, this is a reminder about your upcoming appointment...',
      intent: 'appointment_reminder',
      sentiment: 'neutral',
      confidenceScore: 0.88,
      outcome: 'confirmed',
      voiceProvider: 'vapi',
      vapiCost: 0.12,
      vapiSummary: 'Automated outbound call to remind Emily Davis about her appointment tomorrow at 10 AM. Customer confirmed attendance and requested a slight time change to 10:30 AM. Appointment was rescheduled successfully.',
      vapiEndReason: 'completed',
      createdAt: '2026-01-19T11:00:00Z',
      status: 'completed',
      customer: mockCustomers[2],
    },
    {
      id: 'call-4',
      tenantId: 'tenant-1',
      customerId: 'cust-4',
      interactionId: 'int-4',
      twilioCallSid: null,
      vapiCallId: 'vapi-call-004',
      phoneNumber: '+1 (555) 456-7890',
      direction: 'inbound',
      durationSeconds: 45,
      recordingUrl: 'https://example.com/recordings/call-4.mp3',
      transcript: 'Customer left a voicemail message...',
      intent: 'inquiry',
      sentiment: 'neutral',
      confidenceScore: 0.75,
      outcome: 'voicemail',
      voiceProvider: 'vapi',
      vapiCost: 0.05,
      vapiSummary: 'Customer James Wilson left a voicemail inquiring about pricing for premium services. Requested a callback during business hours.',
      vapiEndReason: 'voicemail',
      createdAt: '2026-01-19T09:45:00Z',
      status: 'voicemail',
      customer: mockCustomers[3],
    },
    {
      id: 'call-5',
      tenantId: 'tenant-1',
      customerId: 'cust-5',
      interactionId: 'int-5',
      twilioCallSid: null,
      vapiCallId: 'vapi-call-005',
      phoneNumber: '+1 (555) 567-8901',
      direction: 'inbound',
      durationSeconds: 320,
      recordingUrl: 'https://example.com/recordings/call-5.mp3',
      transcript: 'Customer: I have some concerns about my recent appointment...',
      intent: 'complaint',
      sentiment: 'negative',
      confidenceScore: 0.85,
      outcome: 'escalated',
      voiceProvider: 'vapi',
      vapiCost: 0.18,
      vapiSummary: 'Customer Lisa Anderson called with a complaint about her recent service. She was unhappy with the results and requested a refund. The AI attempted to address her concerns but the customer requested to speak with a manager. Call was escalated to human support.',
      vapiEndReason: 'transferred',
      createdAt: '2026-01-18T16:20:00Z',
      status: 'completed',
      customer: mockCustomers[4],
    },
    {
      id: 'call-6',
      tenantId: 'tenant-1',
      customerId: 'cust-1',
      interactionId: 'int-6',
      twilioCallSid: null,
      vapiCallId: 'vapi-call-006',
      phoneNumber: '+1 (555) 123-4567',
      direction: 'inbound',
      durationSeconds: 0,
      recordingUrl: null,
      transcript: null,
      intent: null,
      sentiment: null,
      confidenceScore: null,
      outcome: 'missed',
      voiceProvider: 'vapi',
      vapiCost: null,
      vapiSummary: null,
      vapiEndReason: 'no_answer',
      createdAt: '2026-01-18T14:00:00Z',
      status: 'missed',
      customer: mockCustomers[0],
    },
    {
      id: 'call-7',
      tenantId: 'tenant-1',
      customerId: 'cust-2',
      interactionId: 'int-7',
      twilioCallSid: null,
      vapiCallId: 'vapi-call-007',
      phoneNumber: '+1 (555) 234-5678',
      direction: 'outbound',
      durationSeconds: 150,
      recordingUrl: 'https://example.com/recordings/call-7.mp3',
      transcript: 'AI: Hello, this is a follow-up call regarding your inquiry...',
      intent: 'follow_up',
      sentiment: 'positive',
      confidenceScore: 0.90,
      outcome: 'appointment_booked',
      voiceProvider: 'vapi',
      vapiCost: 0.10,
      vapiSummary: 'Follow-up call to Michael Chen regarding his earlier inquiry about services. Customer was interested and booked an initial consultation for Friday at 3 PM. Very positive interaction.',
      vapiEndReason: 'completed',
      createdAt: '2026-01-18T10:30:00Z',
      status: 'completed',
      customer: mockCustomers[1],
    },
    {
      id: 'call-8',
      tenantId: 'tenant-1',
      customerId: 'cust-3',
      interactionId: 'int-8',
      twilioCallSid: null,
      vapiCallId: 'vapi-call-008',
      phoneNumber: '+1 (555) 345-6789',
      direction: 'inbound',
      durationSeconds: 95,
      recordingUrl: 'https://example.com/recordings/call-8.mp3',
      transcript: 'Customer: I need to cancel my appointment for tomorrow...',
      intent: 'cancellation',
      sentiment: 'neutral',
      confidenceScore: 0.95,
      outcome: 'cancelled',
      voiceProvider: 'vapi',
      vapiCost: 0.08,
      vapiSummary: 'Emily Davis called to cancel her appointment scheduled for tomorrow due to a work conflict. Cancellation was processed and the customer was offered alternative dates. She will call back to reschedule.',
      vapiEndReason: 'completed',
      createdAt: '2026-01-17T15:45:00Z',
      status: 'completed',
      customer: mockCustomers[2],
    },
    {
      id: 'call-9',
      tenantId: 'tenant-1',
      customerId: 'cust-4',
      interactionId: 'int-9',
      twilioCallSid: null,
      vapiCallId: 'vapi-call-009',
      phoneNumber: '+1 (555) 456-7890',
      direction: 'inbound',
      durationSeconds: 280,
      recordingUrl: 'https://example.com/recordings/call-9.mp3',
      transcript: 'Customer: Hi, I have some questions about your services...',
      intent: 'inquiry',
      sentiment: 'positive',
      confidenceScore: 0.87,
      outcome: 'information_provided',
      voiceProvider: 'vapi',
      vapiCost: 0.16,
      vapiSummary: 'James Wilson called with questions about service packages and pricing. The AI provided detailed information about available options, including the premium package. Customer seemed satisfied with the information and mentioned he would discuss with his spouse before booking.',
      vapiEndReason: 'completed',
      createdAt: '2026-01-17T11:20:00Z',
      status: 'completed',
      customer: mockCustomers[3],
    },
    {
      id: 'call-10',
      tenantId: 'tenant-1',
      customerId: null,
      interactionId: 'int-10',
      twilioCallSid: null,
      vapiCallId: 'vapi-call-010',
      phoneNumber: '+1 (555) 999-8888',
      direction: 'inbound',
      durationSeconds: 60,
      recordingUrl: 'https://example.com/recordings/call-10.mp3',
      transcript: 'Caller left a voicemail...',
      intent: 'new_customer',
      sentiment: 'neutral',
      confidenceScore: 0.70,
      outcome: 'voicemail',
      voiceProvider: 'vapi',
      vapiCost: 0.05,
      vapiSummary: 'New caller (unknown customer) left a voicemail asking about business hours and location. No customer record found - potential new lead.',
      vapiEndReason: 'voicemail',
      createdAt: '2026-01-16T17:00:00Z',
      status: 'voicemail',
      customer: undefined,
    },
    {
      id: 'call-11',
      tenantId: 'tenant-1',
      customerId: 'cust-5',
      interactionId: 'int-11',
      twilioCallSid: null,
      vapiCallId: 'vapi-call-011',
      phoneNumber: '+1 (555) 567-8901',
      direction: 'outbound',
      durationSeconds: 0,
      recordingUrl: null,
      transcript: null,
      intent: 'follow_up',
      sentiment: null,
      confidenceScore: null,
      outcome: 'missed',
      voiceProvider: 'vapi',
      vapiCost: null,
      vapiSummary: null,
      vapiEndReason: 'no_answer',
      createdAt: '2026-01-16T14:30:00Z',
      status: 'missed',
      customer: mockCustomers[4],
    },
    {
      id: 'call-12',
      tenantId: 'tenant-1',
      customerId: 'cust-1',
      interactionId: 'int-12',
      twilioCallSid: null,
      vapiCallId: 'vapi-call-012',
      phoneNumber: '+1 (555) 123-4567',
      direction: 'inbound',
      durationSeconds: 200,
      recordingUrl: 'https://example.com/recordings/call-12.mp3',
      transcript: 'Customer: I would like to change my appointment time...',
      intent: 'reschedule',
      sentiment: 'positive',
      confidenceScore: 0.91,
      outcome: 'rescheduled',
      voiceProvider: 'vapi',
      vapiCost: 0.12,
      vapiSummary: 'Sarah Johnson called to reschedule her appointment from Tuesday to Wednesday at the same time. Change was processed successfully. Customer also inquired about adding a manicure service to her appointment.',
      vapiEndReason: 'completed',
      createdAt: '2026-01-15T13:00:00Z',
      status: 'completed',
      customer: mockCustomers[0],
    },
  ];
}

// Derive call status from outcome
function deriveCallStatus(outcome: string | null, vapiEndReason: string | null): CallStatus {
  if (!outcome) {
    if (vapiEndReason === 'no_answer' || vapiEndReason === 'busy') return 'missed';
    if (vapiEndReason === 'voicemail') return 'voicemail';
    return 'missed';
  }

  const lowerOutcome = outcome.toLowerCase();
  if (lowerOutcome === 'missed' || lowerOutcome === 'no_answer') return 'missed';
  if (lowerOutcome === 'voicemail') return 'voicemail';
  if (lowerOutcome === 'in_progress' || lowerOutcome === 'active') return 'in_progress';
  return 'completed';
}

// Calculate date range for API query
function getDateRangeForFilter(range: CallsFilterState['dateRange']): { startDate?: string; endDate?: string } {
  const now = new Date();
  const endDate = now.toISOString();

  switch (range) {
    case 'today': {
      const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      return { startDate: startOfDay.toISOString(), endDate };
    }
    case '7days': {
      const start = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      return { startDate: start.toISOString(), endDate };
    }
    case '30days': {
      const start = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      return { startDate: start.toISOString(), endDate };
    }
    case 'all':
    default:
      return {};
  }
}

interface UseCallsState {
  calls: CallWithDetails[];
  stats: CallStatsData;
  total: number;
  isLoading: boolean;
  isLoadingStats: boolean;
  error: Error | null;
}

interface UseCallsOptions {
  initialPage?: number;
  initialLimit?: number;
}

export function useCalls(options: UseCallsOptions = {}) {
  const tenantId = useTenantId();
  const { initialPage = 1, initialLimit = 10 } = options;

  // Pagination state
  const [page, setPage] = useState(initialPage);
  const [limit, setLimit] = useState(initialLimit);

  // Filter state
  const [filters, setFilters] = useState<CallsFilterState>({
    search: '',
    dateRange: '7days',
    status: 'all',
    direction: 'all',
  });

  // Data state
  const [state, setState] = useState<UseCallsState>({
    calls: [],
    stats: { total: 0, avgDuration: 0, completedPercent: 0, missed: 0, totalCost: 0 },
    total: 0,
    isLoading: true,
    isLoadingStats: true,
    error: null,
  });

  // Customer cache for enriching call data
  const customerCacheRef = useRef<Map<string, Customer>>(new Map());

  // Fetch calls from API
  const fetchCalls = useCallback(async () => {
    const useMockData = !tenantId || isDemoMode();

    if (useMockData) {
      setState((prev) => ({ ...prev, isLoading: true, error: null }));

      // Simulate loading delay
      await new Promise((resolve) => setTimeout(resolve, 300));

      let calls = getMockCalls();

      // Apply filters client-side for mock data
      if (filters.dateRange !== 'all') {
        const { startDate } = getDateRangeForFilter(filters.dateRange);
        if (startDate) {
          const startTime = new Date(startDate).getTime();
          calls = calls.filter((c) => new Date(c.createdAt).getTime() >= startTime);
        }
      }

      if (filters.status !== 'all') {
        calls = calls.filter((c) => c.status === filters.status);
      }

      if (filters.direction !== 'all') {
        calls = calls.filter((c) => c.direction === filters.direction);
      }

      if (filters.search) {
        const query = filters.search.toLowerCase();
        calls = calls.filter(
          (c) =>
            c.customer?.name?.toLowerCase().includes(query) ||
            c.phoneNumber?.includes(query) ||
            c.vapiSummary?.toLowerCase().includes(query)
        );
      }

      // Calculate mock stats
      const total = calls.length;
      const completed = calls.filter((c) => c.status === 'completed').length;
      const missed = calls.filter((c) => c.status === 'missed').length;
      const totalDuration = calls.reduce((sum, c) => sum + (c.durationSeconds || 0), 0);
      const callsWithDuration = calls.filter((c) => c.durationSeconds && c.durationSeconds > 0);
      const avgDuration = callsWithDuration.length > 0 ? Math.round(totalDuration / callsWithDuration.length) : 0;
      const completedPercent = total > 0 ? Math.round((completed / total) * 100) : 0;
      const totalCost = calls.reduce((sum, c) => sum + (c.vapiCost || 0), 0);

      // Paginate
      const start = (page - 1) * limit;
      const paginatedCalls = calls.slice(start, start + limit);

      setState({
        calls: paginatedCalls,
        stats: { total, avgDuration, completedPercent, missed, totalCost },
        total: calls.length,
        isLoading: false,
        isLoadingStats: false,
        error: null,
      });

      return;
    }

    setState((prev) => ({ ...prev, isLoading: true, error: null }));

    try {
      // Build API filters
      const dateRange = getDateRangeForFilter(filters.dateRange);
      const apiFilters: CallFilters = {
        page,
        limit,
        ...dateRange,
        ...(filters.direction !== 'all' && { direction: filters.direction }),
      };

      // Fetch calls
      const response = await callsApi.list(tenantId, apiFilters);
      const rawCalls = response.data || [];

      // Collect unique customer IDs to fetch
      const customerIds = [...new Set(rawCalls.map((c) => c.customerId).filter(Boolean))] as string[];

      // Fetch customers not in cache
      const missingCustomerIds = customerIds.filter((id) => !customerCacheRef.current.has(id));
      if (missingCustomerIds.length > 0) {
        try {
          const customerPromises = missingCustomerIds.map((id) =>
            customersApi.get(tenantId, id).catch(() => null)
          );
          const customers = await Promise.all(customerPromises);
          customers.forEach((customer) => {
            if (customer) {
              customerCacheRef.current.set(customer.id, customer);
            }
          });
        } catch {
          // Ignore customer fetch errors
        }
      }

      // Enrich calls with customer data and derived status
      const enrichedCalls: CallWithDetails[] = rawCalls.map((call) => ({
        ...call,
        status: deriveCallStatus(call.outcome, call.vapiEndReason),
        customer: call.customerId ? customerCacheRef.current.get(call.customerId) : undefined,
      }));

      // Apply client-side filters that API doesn't support
      let filteredCalls = enrichedCalls;

      if (filters.status !== 'all') {
        filteredCalls = filteredCalls.filter((c) => c.status === filters.status);
      }

      if (filters.search) {
        const query = filters.search.toLowerCase();
        filteredCalls = filteredCalls.filter(
          (c) =>
            c.customer?.name?.toLowerCase().includes(query) ||
            c.phoneNumber?.includes(query) ||
            c.vapiSummary?.toLowerCase().includes(query)
        );
      }

      setState((prev) => ({
        ...prev,
        calls: filteredCalls,
        total: response.total || filteredCalls.length,
        isLoading: false,
        error: null,
      }));
    } catch (err) {
      setState((prev) => ({
        ...prev,
        isLoading: false,
        error: err instanceof Error ? err : new Error('Failed to fetch calls'),
      }));
    }
  }, [tenantId, page, limit, filters]);

  // Fetch stats from API
  const fetchStats = useCallback(async () => {
    const useMockData = !tenantId || isDemoMode();

    if (useMockData) {
      // Stats are calculated in fetchCalls for mock data
      return;
    }

    setState((prev) => ({ ...prev, isLoadingStats: true }));

    try {
      const dateRange = getDateRangeForFilter(filters.dateRange);
      const stats = await callsApi.getStats(tenantId, dateRange.startDate, dateRange.endDate);

      const total = stats.totalCalls;
      const completed = Object.entries(stats.callsByOutcome || {})
        .filter(([key]) => !['missed', 'voicemail', 'no_answer'].includes(key.toLowerCase()))
        .reduce((sum, [, count]) => sum + count, 0);
      const missed = (stats.callsByOutcome?.['missed'] || 0) + (stats.callsByOutcome?.['no_answer'] || 0);

      setState((prev) => ({
        ...prev,
        stats: {
          total,
          avgDuration: stats.averageDurationSeconds || 0,
          completedPercent: total > 0 ? Math.round((completed / total) * 100) : 0,
          missed,
          totalCost: stats.totalCost || 0,
        },
        isLoadingStats: false,
      }));
    } catch {
      setState((prev) => ({ ...prev, isLoadingStats: false }));
    }
  }, [tenantId, filters.dateRange]);

  // Fetch data on mount and when dependencies change
  useEffect(() => {
    fetchCalls();
  }, [fetchCalls]);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  // Update filters
  const updateFilters = useCallback((newFilters: Partial<CallsFilterState>) => {
    setFilters((prev) => ({ ...prev, ...newFilters }));
    setPage(1); // Reset to first page when filters change
  }, []);

  // Refresh function
  const refresh = useCallback(() => {
    fetchCalls();
    fetchStats();
  }, [fetchCalls, fetchStats]);

  const totalPages = Math.ceil(state.total / limit);

  return {
    // Data
    calls: state.calls,
    stats: state.stats,

    // Pagination
    page,
    limit,
    total: state.total,
    totalPages,
    setPage,
    setLimit: (newLimit: number) => {
      setLimit(newLimit);
      setPage(1);
    },

    // Filters
    filters,
    updateFilters,

    // State
    isLoading: state.isLoading,
    isLoadingStats: state.isLoadingStats,
    error: state.error,

    // Actions
    refresh,
  };
}

// Hook for fetching a single call with full details
export function useCallDetail(callId: string | null) {
  const tenantId = useTenantId();
  const [call, setCall] = useState<CallWithDetails | null>(null);
  const [transcript, setTranscript] = useState<TranscriptMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const fetchCallDetail = useCallback(async () => {
    if (!callId) {
      setCall(null);
      setTranscript([]);
      return;
    }

    const useMockData = !tenantId || isDemoMode();

    if (useMockData) {
      setIsLoading(true);
      await new Promise((resolve) => setTimeout(resolve, 200));

      const mockCalls = getMockCalls();
      const foundCall = mockCalls.find((c) => c.id === callId);

      if (foundCall) {
        setCall(foundCall);
        // Generate mock structured transcript
        if (foundCall.transcript) {
          setTranscript([
            { role: 'assistant', text: 'Hello! How can I help you today?', timestamp: foundCall.createdAt },
            { role: 'user', text: foundCall.transcript, timestamp: foundCall.createdAt },
            { role: 'assistant', text: 'I understand. Let me help you with that.', timestamp: foundCall.createdAt },
          ]);
        } else {
          setTranscript([]);
        }
      } else {
        setCall(null);
        setTranscript([]);
      }

      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      // Fetch call details and transcript in parallel
      const [callDetail, transcriptData] = await Promise.all([
        callsApi.get(tenantId, callId),
        callsApi.getTranscript(tenantId, callId).catch(() => []),
      ]);

      // Fetch customer if exists
      let customer: Customer | undefined;
      if (callDetail.customerId) {
        try {
          customer = await customersApi.get(tenantId, callDetail.customerId);
        } catch {
          // Ignore customer fetch errors
        }
      }

      setCall({
        ...callDetail,
        status: deriveCallStatus(callDetail.outcome, callDetail.vapiEndReason),
        customer,
      });

      setTranscript(transcriptData as TranscriptMessage[]);
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Failed to fetch call details'));
    } finally {
      setIsLoading(false);
    }
  }, [callId, tenantId]);

  useEffect(() => {
    fetchCallDetail();
  }, [fetchCallDetail]);

  return {
    call,
    transcript,
    isLoading,
    error,
    refresh: fetchCallDetail,
  };
}

export default useCalls;
