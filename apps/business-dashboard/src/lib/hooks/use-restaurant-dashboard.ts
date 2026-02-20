'use client';

import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTenantId } from './use-auth';
import { shouldUseMockData, demoDelay } from '../demo-mode';
import { queryKeys } from '../query-client';
import { appointmentsApi } from '../api/appointments';
import { ordersApi } from '../api/orders';
import type { Appointment, AppointmentStatus } from '@/types';
import type { Order, OrderStatus } from '@vecterai/shared-types';

// =============================================================================
// TYPES
// =============================================================================

export interface ReservationWithPartySize extends Appointment {
  partySize?: number;
  specialRequests?: string | null;
  tablePreference?: string | null;
}

export interface TimeSlotReservation {
  id: string;
  customerName: string;
  partySize: number;
  status: AppointmentStatus;
  startTime: string;
  endTime: string;
  tablePreference?: string | null;
  notes?: string | null;
}

export interface TimeSlot {
  hour: number;
  label: string;
  reservations: TimeSlotReservation[];
}

export interface CoversData {
  expected: number;
  seated: number;
  remaining: number;
  percentSeated: number;
}

export interface OrderStatusCounts {
  pending: number;
  preparing: number;
  ready: number;
  total: number;
  averageWaitMinutes: number | null;
}

export interface RestaurantDashboardData {
  timeSlots: TimeSlot[];
  covers: CoversData;
  orderStatus: OrderStatusCounts;
  todayReservations: ReservationWithPartySize[];
  activeOrders: Order[];
  isLoading: boolean;
  error: Error | null;
  refresh: () => void;
}

// =============================================================================
// MOCK DATA
// =============================================================================

function getMockTodayReservations(): ReservationWithPartySize[] {
  const today = new Date();
  const makeTime = (hour: number, minute = 0) => {
    const d = new Date(today);
    d.setHours(hour, minute, 0, 0);
    return d.toISOString();
  };

  return [
    {
      id: 'res-1',
      tenantId: 'demo-tenant',
      locationId: 'loc-1',
      customerId: 'cust-1',
      serviceId: null,
      staffId: null,
      startTime: makeTime(11, 30),
      endTime: makeTime(13, 0),
      status: 'confirmed',
      confirmationStatus: 'confirmed',
      reminderSent: true,
      reminderSentAt: null,
      notes: 'Anniversary dinner',
      price: null,
      metadata: {},
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      partySize: 4,
      specialRequests: 'Gluten-free options needed',
      tablePreference: 'window',
      customer: {
        id: 'cust-1',
        tenantId: 'demo-tenant',
        name: 'John Smith',
        email: 'john@example.com',
        phone: '+1234567890',
        languagePreference: 'en',
        preferences: {},
        tags: [],
        vip: false,
        blacklisted: false,
        createdAt: '',
        updatedAt: '',
      },
    },
    {
      id: 'res-2',
      tenantId: 'demo-tenant',
      locationId: 'loc-1',
      customerId: 'cust-2',
      serviceId: null,
      staffId: null,
      startTime: makeTime(12, 0),
      endTime: makeTime(13, 30),
      status: 'confirmed',
      confirmationStatus: 'confirmed',
      reminderSent: true,
      reminderSentAt: null,
      notes: null,
      price: null,
      metadata: {},
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      partySize: 2,
      specialRequests: null,
      tablePreference: 'booth',
      customer: {
        id: 'cust-2',
        tenantId: 'demo-tenant',
        name: 'Maria Garcia',
        email: 'maria@example.com',
        phone: '+1234567891',
        languagePreference: 'es',
        preferences: {},
        tags: ['VIP'],
        vip: true,
        blacklisted: false,
        createdAt: '',
        updatedAt: '',
      },
    },
    {
      id: 'res-3',
      tenantId: 'demo-tenant',
      locationId: 'loc-1',
      customerId: 'cust-3',
      serviceId: null,
      staffId: null,
      startTime: makeTime(13, 0),
      endTime: makeTime(14, 30),
      status: 'scheduled',
      confirmationStatus: 'pending',
      reminderSent: false,
      reminderSentAt: null,
      notes: 'Business lunch',
      price: null,
      metadata: {},
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      partySize: 6,
      specialRequests: 'Quiet table for meeting',
      tablePreference: 'private',
      customer: {
        id: 'cust-3',
        tenantId: 'demo-tenant',
        name: 'Robert Wilson',
        email: 'robert@example.com',
        phone: '+1234567892',
        languagePreference: 'en',
        preferences: {},
        tags: [],
        vip: false,
        blacklisted: false,
        createdAt: '',
        updatedAt: '',
      },
    },
    {
      id: 'res-4',
      tenantId: 'demo-tenant',
      locationId: 'loc-1',
      customerId: 'cust-4',
      serviceId: null,
      staffId: null,
      startTime: makeTime(18, 0),
      endTime: makeTime(20, 0),
      status: 'confirmed',
      confirmationStatus: 'confirmed',
      reminderSent: true,
      reminderSentAt: null,
      notes: 'Birthday celebration',
      price: null,
      metadata: {},
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      partySize: 8,
      specialRequests: 'Birthday cake to be brought out at 7:30pm',
      tablePreference: 'outdoor',
      customer: {
        id: 'cust-4',
        tenantId: 'demo-tenant',
        name: 'Jennifer Lee',
        email: 'jennifer@example.com',
        phone: '+1234567893',
        languagePreference: 'en',
        preferences: {},
        tags: [],
        vip: false,
        blacklisted: false,
        createdAt: '',
        updatedAt: '',
      },
    },
    {
      id: 'res-5',
      tenantId: 'demo-tenant',
      locationId: 'loc-1',
      customerId: 'cust-5',
      serviceId: null,
      staffId: null,
      startTime: makeTime(19, 30),
      endTime: makeTime(21, 0),
      status: 'confirmed',
      confirmationStatus: 'confirmed',
      reminderSent: true,
      reminderSentAt: null,
      notes: null,
      price: null,
      metadata: {},
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      partySize: 3,
      specialRequests: 'Vegetarian options preferred',
      tablePreference: 'indoor',
      customer: {
        id: 'cust-5',
        tenantId: 'demo-tenant',
        name: 'David Brown',
        email: 'david@example.com',
        phone: '+1234567894',
        languagePreference: 'en',
        preferences: {},
        tags: [],
        vip: false,
        blacklisted: false,
        createdAt: '',
        updatedAt: '',
      },
    },
    {
      id: 'res-6',
      tenantId: 'demo-tenant',
      locationId: 'loc-1',
      customerId: 'cust-6',
      serviceId: null,
      staffId: null,
      startTime: makeTime(20, 0),
      endTime: makeTime(22, 0),
      status: 'scheduled',
      confirmationStatus: 'pending',
      reminderSent: false,
      reminderSentAt: null,
      notes: 'Late dinner reservation',
      price: null,
      metadata: {},
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      partySize: 2,
      specialRequests: null,
      tablePreference: 'bar',
      customer: {
        id: 'cust-6',
        tenantId: 'demo-tenant',
        name: 'Emily Chen',
        email: 'emily@example.com',
        phone: '+1234567895',
        languagePreference: 'en',
        preferences: {},
        tags: [],
        vip: false,
        blacklisted: false,
        createdAt: '',
        updatedAt: '',
      },
    },
  ];
}

function getMockActiveOrders(): Order[] {
  const now = new Date();
  return [
    {
      id: 'order-1',
      tenantId: 'demo-tenant',
      orderNumber: 'ORD-101',
      customerId: 'cust-1',
      orderType: 'pickup', // Using pickup for dine-in orders in demo
      status: 'preparing' as OrderStatus,
      customerName: 'Table 5',
      customerPhone: '+1000000001', // Required field
      customerEmail: null,
      deliveryAddress: null,
      subtotal: 85,
      taxAmount: 7.65,
      deliveryFee: 0,
      tipAmount: 0,
      totalAmount: 92.65,
      notes: null,
      items: [],
      createdAt: new Date(now.getTime() - 15 * 60 * 1000).toISOString(),
      updatedAt: new Date(now.getTime() - 5 * 60 * 1000).toISOString(),
    },
    {
      id: 'order-2',
      tenantId: 'demo-tenant',
      orderNumber: 'ORD-102',
      customerId: 'cust-2',
      orderType: 'pickup', // Using pickup for dine-in orders in demo
      status: 'pending' as OrderStatus,
      customerName: 'Table 8',
      customerPhone: '+1000000002', // Required field
      customerEmail: null,
      deliveryAddress: null,
      subtotal: 120,
      taxAmount: 10.8,
      deliveryFee: 0,
      tipAmount: 0,
      totalAmount: 130.8,
      notes: 'Allergy: nuts',
      items: [],
      createdAt: new Date(now.getTime() - 5 * 60 * 1000).toISOString(),
      updatedAt: new Date(now.getTime() - 5 * 60 * 1000).toISOString(),
    },
    {
      id: 'order-3',
      tenantId: 'demo-tenant',
      orderNumber: 'ORD-103',
      customerId: 'cust-3',
      orderType: 'pickup', // Using pickup for dine-in orders in demo
      status: 'ready' as OrderStatus,
      customerName: 'Table 3',
      customerPhone: '+1000000003', // Required field
      customerEmail: null,
      deliveryAddress: null,
      subtotal: 45,
      taxAmount: 4.05,
      deliveryFee: 0,
      tipAmount: 0,
      totalAmount: 49.05,
      notes: null,
      items: [],
      createdAt: new Date(now.getTime() - 25 * 60 * 1000).toISOString(),
      updatedAt: new Date(now.getTime() - 2 * 60 * 1000).toISOString(),
    },
    {
      id: 'order-4',
      tenantId: 'demo-tenant',
      orderNumber: 'ORD-104',
      customerId: 'cust-4',
      orderType: 'delivery',
      status: 'preparing' as OrderStatus,
      customerName: 'Sarah Johnson',
      customerPhone: '+1234567890',
      customerEmail: 'sarah@example.com',
      deliveryAddress: '123 Main St, Apt 4B',
      subtotal: 65,
      taxAmount: 5.85,
      deliveryFee: 5,
      tipAmount: 0,
      totalAmount: 75.85,
      notes: 'Extra napkins please',
      items: [],
      createdAt: new Date(now.getTime() - 20 * 60 * 1000).toISOString(),
      updatedAt: new Date(now.getTime() - 10 * 60 * 1000).toISOString(),
    },
    {
      id: 'order-5',
      tenantId: 'demo-tenant',
      orderNumber: 'ORD-105',
      customerId: 'cust-5',
      orderType: 'pickup',
      status: 'ready' as OrderStatus,
      customerName: 'Michael Davis',
      customerPhone: '+1987654321',
      customerEmail: 'michael@example.com',
      deliveryAddress: null,
      subtotal: 32,
      taxAmount: 2.88,
      deliveryFee: 0,
      tipAmount: 5,
      totalAmount: 39.88,
      notes: null,
      items: [],
      createdAt: new Date(now.getTime() - 30 * 60 * 1000).toISOString(),
      updatedAt: new Date(now.getTime() - 1 * 60 * 1000).toISOString(),
    },
  ];
}

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

const RESTAURANT_HOURS = {
  start: 11, // 11 AM
  end: 22, // 10 PM
};

function generateTimeSlots(reservations: ReservationWithPartySize[]): TimeSlot[] {
  const slots: TimeSlot[] = [];

  for (let hour = RESTAURANT_HOURS.start; hour <= RESTAURANT_HOURS.end; hour++) {
    const hourLabel = hour === 12 ? '12pm' : hour > 12 ? `${hour - 12}pm` : `${hour}am`;

    const slotReservations = reservations
      .filter((res) => {
        const startHour = new Date(res.startTime).getHours();
        return startHour === hour;
      })
      .map((res) => ({
        id: res.id,
        customerName: res.customer?.name || 'Guest',
        partySize: res.partySize || 1,
        status: res.status,
        startTime: res.startTime,
        endTime: res.endTime,
        tablePreference: res.tablePreference,
        notes: res.notes,
      }));

    slots.push({
      hour,
      label: hourLabel,
      reservations: slotReservations,
    });
  }

  return slots;
}

function calculateCovers(reservations: ReservationWithPartySize[]): CoversData {
  const now = new Date();
  const currentHour = now.getHours();

  const activeStatuses: AppointmentStatus[] = ['scheduled', 'confirmed'];

  // All reservations that haven't been cancelled or marked no-show
  const validReservations = reservations.filter(
    (r) => activeStatuses.includes(r.status) || r.status === 'completed',
  );

  // Total expected covers
  const expected = validReservations.reduce((sum, r) => sum + (r.partySize || 1), 0);

  // Consider reservations as "seated" if they started before or at the current hour
  // and are confirmed or completed
  const seatedReservations = validReservations.filter((r) => {
    const startHour = new Date(r.startTime).getHours();
    return startHour <= currentHour && (r.status === 'confirmed' || r.status === 'completed');
  });

  const seated = seatedReservations.reduce((sum, r) => sum + (r.partySize || 1), 0);
  const remaining = expected - seated;
  const percentSeated = expected > 0 ? Math.round((seated / expected) * 100) : 0;

  return {
    expected,
    seated,
    remaining,
    percentSeated,
  };
}

function calculateOrderStatus(orders: Order[]): OrderStatusCounts {
  const activeStatuses: OrderStatus[] = ['pending', 'confirmed', 'preparing', 'ready'];
  const activeOrders = orders.filter((o) => activeStatuses.includes(o.status));

  const pending = activeOrders.filter(
    (o) => o.status === 'pending' || o.status === 'confirmed',
  ).length;
  const preparing = activeOrders.filter((o) => o.status === 'preparing').length;
  const ready = activeOrders.filter((o) => o.status === 'ready').length;

  // Calculate average wait time for orders in preparing status
  const preparingOrders = activeOrders.filter((o) => o.status === 'preparing');
  let averageWaitMinutes: number | null = null;

  if (preparingOrders.length > 0) {
    const now = new Date();
    const totalWaitMs = preparingOrders.reduce((sum, order) => {
      const createdAt = new Date(order.createdAt);
      return sum + (now.getTime() - createdAt.getTime());
    }, 0);
    averageWaitMinutes = Math.round(totalWaitMs / preparingOrders.length / 60000);
  }

  return {
    pending,
    preparing,
    ready,
    total: activeOrders.length,
    averageWaitMinutes,
  };
}

// =============================================================================
// MAIN HOOK
// =============================================================================

export function useRestaurantDashboard(): RestaurantDashboardData {
  const tenantId = useTenantId();
  const useMockData = shouldUseMockData(tenantId);

  // Fetch today's reservations
  const reservationsQuery = useQuery({
    queryKey: [...queryKeys.appointments.today(), 'restaurant'],
    queryFn: async () => {
      if (useMockData) {
        await demoDelay(300);
        return getMockTodayReservations();
      }

      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const tomorrow = new Date(today);
      tomorrow.setDate(tomorrow.getDate() + 1);

      const response = await appointmentsApi.list(tenantId!, {
        startDate: today.toISOString(),
        endDate: tomorrow.toISOString(),
        limit: 100,
      });

      // Map to include partySize from metadata if available
      return (response.data || []).map((apt) => ({
        ...apt,
        partySize: (apt.metadata as Record<string, unknown>)?.partySize as number | undefined,
        specialRequests: (apt.metadata as Record<string, unknown>)?.specialRequests as
          | string
          | null
          | undefined,
        tablePreference: (apt.metadata as Record<string, unknown>)?.tablePreference as
          | string
          | null
          | undefined,
      })) as ReservationWithPartySize[];
    },
    staleTime: 30 * 1000, // 30 seconds
    refetchInterval: 60 * 1000, // Auto-refresh every minute
  });

  // Fetch active orders
  const ordersQuery = useQuery({
    queryKey: [...queryKeys.orders.list({ status: 'active' }), 'restaurant'],
    queryFn: async () => {
      if (useMockData) {
        await demoDelay(200);
        return getMockActiveOrders();
      }

      const response = await ordersApi.getAll({
        statuses: ['pending', 'confirmed', 'preparing', 'ready'],
        limit: 50,
      });

      return response.data || [];
    },
    staleTime: 15 * 1000, // 15 seconds
    refetchInterval: 30 * 1000, // Auto-refresh every 30 seconds
  });

  // Memoize data to avoid dependency issues
  const todayReservations = useMemo(() => reservationsQuery.data || [], [reservationsQuery.data]);
  const activeOrders = useMemo(() => ordersQuery.data || [], [ordersQuery.data]);

  const timeSlots = useMemo(() => generateTimeSlots(todayReservations), [todayReservations]);

  const covers = useMemo(() => calculateCovers(todayReservations), [todayReservations]);

  const orderStatus = useMemo(() => calculateOrderStatus(activeOrders), [activeOrders]);

  const isLoading = reservationsQuery.isLoading || ordersQuery.isLoading;
  const error = reservationsQuery.error || ordersQuery.error;

  const refresh = () => {
    reservationsQuery.refetch();
    ordersQuery.refetch();
  };

  return {
    timeSlots,
    covers,
    orderStatus,
    todayReservations,
    activeOrders,
    isLoading,
    error: error as Error | null,
    refresh,
  };
}

export default useRestaurantDashboard;
