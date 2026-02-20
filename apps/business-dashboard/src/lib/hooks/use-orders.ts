'use client';

import { useState, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ordersApi } from '@/lib/api/orders';
import { useTenantId } from './use-auth';
import { shouldUseMockData, demoDelay, generateDemoId } from '../demo-mode';
import { queryKeys } from '../query-client';
import { toast } from './use-toast';
import type {
  Order,
  OrderFilters,
  CreateOrderInput,
  UpdateOrderInput,
  OrderStatus,
} from '@vecterai/shared-types';

// =============================================================================
// MOCK DATA
// =============================================================================

function getMockOrders(): Order[] {
  const now = new Date();
  return [
    {
      id: 'order-1',
      tenantId: 'demo-tenant',
      orderNumber: 'ORD-001',
      customerId: 'cust-1',
      orderType: 'delivery',
      status: 'pending',
      customerName: 'John Smith',
      customerPhone: '+1234567890',
      customerEmail: 'john@example.com',
      deliveryAddress: '123 Main St, City',
      subtotal: 150,
      taxAmount: 12,
      deliveryFee: 5,
      tipAmount: 10,
      totalAmount: 177,
      notes: 'Priority order',
      items: [
        {
          id: 'item-1',
          orderId: 'order-1',
          itemName: 'Premium Service',
          quantity: 1,
          unitPrice: 150,
          totalPrice: 150,
          customizations: [],
          createdAt: new Date(now.getTime() - 30 * 60 * 1000).toISOString(),
        },
      ],
      createdAt: new Date(now.getTime() - 30 * 60 * 1000).toISOString(),
      updatedAt: new Date(now.getTime() - 30 * 60 * 1000).toISOString(),
    },
    {
      id: 'order-2',
      tenantId: 'demo-tenant',
      orderNumber: 'ORD-002',
      customerId: 'cust-2',
      orderType: 'pickup',
      status: 'preparing',
      customerName: 'Jane Doe',
      customerPhone: '+1987654321',
      customerEmail: 'jane@example.com',
      subtotal: 150,
      taxAmount: 12,
      deliveryFee: 0,
      tipAmount: 5,
      totalAmount: 167,
      notes: null,
      items: [
        {
          id: 'item-2',
          orderId: 'order-2',
          itemName: 'Quick Service',
          quantity: 2,
          unitPrice: 75,
          totalPrice: 150,
          customizations: [],
          createdAt: new Date(now.getTime() - 2 * 60 * 60 * 1000).toISOString(),
        },
      ],
      createdAt: new Date(now.getTime() - 2 * 60 * 60 * 1000).toISOString(),
      updatedAt: new Date(now.getTime() - 1 * 60 * 60 * 1000).toISOString(),
    },
    {
      id: 'order-3',
      tenantId: 'demo-tenant',
      orderNumber: 'ORD-003',
      customerId: 'cust-3',
      orderType: 'delivery',
      status: 'completed',
      customerName: 'Bob Wilson',
      customerPhone: '+1122334455',
      customerEmail: 'bob@example.com',
      deliveryAddress: '456 Oak Ave, Town',
      subtotal: 100,
      taxAmount: 8,
      deliveryFee: 5,
      tipAmount: 0,
      totalAmount: 113,
      notes: null,
      items: [
        {
          id: 'item-3',
          orderId: 'order-3',
          itemName: 'Standard Service',
          quantity: 1,
          unitPrice: 100,
          totalPrice: 100,
          customizations: [],
          createdAt: new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString(),
        },
      ],
      createdAt: new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString(),
      updatedAt: new Date(now.getTime() - 20 * 60 * 60 * 1000).toISOString(),
    },
  ];
}

function getMockKanbanData() {
  const orders = getMockOrders();
  const statuses: OrderStatus[] = ['pending', 'confirmed', 'preparing', 'ready', 'completed', 'cancelled'];
  const statusColors: Record<OrderStatus, string> = {
    pending: '#FCD34D',
    confirmed: '#A78BFA',
    preparing: '#60A5FA',
    ready: '#34D399',
    out_for_delivery: '#FB923C',
    delivered: '#14B8A6',
    completed: '#10B981',
    cancelled: '#EF4444',
  };

  return {
    columns: statuses.map((status) => {
      const statusOrders = orders.filter((o) => o.status === status);
      return {
        id: status,
        title: status.charAt(0).toUpperCase() + status.slice(1).replace(/_/g, ' '),
        status: status,
        color: statusColors[status],
        orders: statusOrders,
        count: statusOrders.length,
      };
    }),
    totalOrders: orders.length,
    lastUpdated: new Date().toISOString(),
  };
}

function getMockOrderStats() {
  return {
    totalOrders: 156,
    pendingOrders: 12,
    completedOrders: 125,
    cancelledOrders: 6,
    averageOrderValue: 118.27,
    totalRevenue: 18450,
    ordersByType: { delivery: 100, pickup: 56 },
    ordersByStatus: {
      pending: 12,
      confirmed: 5,
      preparing: 8,
      ready: 5,
      out_for_delivery: 3,
      delivered: 2,
      completed: 115,
      cancelled: 6,
    },
    averagePrepTime: 25,
    averageDeliveryTime: 35,
  };
}

// =============================================================================
// ORDERS LIST HOOK
// =============================================================================

export function useOrders(initialFilters?: OrderFilters) {
  const tenantId = useTenantId();
  const queryClient = useQueryClient();
  const useMockData = shouldUseMockData(tenantId);

  const [filters, setFilters] = useState<OrderFilters>(initialFilters || { page: 1, limit: 20 });

  const updateFilters = useCallback((newFilters: Partial<OrderFilters>) => {
    setFilters((prev) => ({ ...prev, ...newFilters, page: newFilters.page || 1 }));
  }, []);

  const ordersQuery = useQuery({
    queryKey: queryKeys.orders.list(filters as Record<string, unknown>),
    queryFn: async () => {
      if (useMockData) {
        await demoDelay(300);
        const orders = getMockOrders();
        return {
          data: orders,
          total: orders.length,
          page: filters.page || 1,
          limit: filters.limit || 20,
        };
      }
      return ordersApi.getAll(filters);
    },
    staleTime: 30 * 1000, // 30 seconds
  });

  const createMutation = useMutation({
    mutationFn: async (data: CreateOrderInput) => {
      if (useMockData) {
        await demoDelay(300);
        const newOrder = {
          id: generateDemoId('order'),
          tenantId: 'demo-tenant',
          orderNumber: `ORD-${Date.now()}`,
          status: 'pending' as OrderStatus,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          ...data,
        } as Order;
        return newOrder;
      }
      return ordersApi.create(data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.orders.all });
      toast.success('Order created successfully');
    },
    onError: () => {
      toast.error('Error', 'Failed to create order');
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateOrderInput }) => {
      if (useMockData) {
        await demoDelay(300);
        return { id, ...data } as Order;
      }
      return ordersApi.update(id, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.orders.all });
      toast.success('Order updated successfully');
    },
    onError: () => {
      toast.error('Error', 'Failed to update order');
    },
  });

  const updateStatusMutation = useMutation({
    mutationFn: async ({
      id,
      status,
      changedBy,
    }: {
      id: string;
      status: OrderStatus;
      changedBy?: string;
    }) => {
      if (useMockData) {
        await demoDelay(200);
        return { id, status } as Order;
      }
      return ordersApi.updateStatus(id, { status, changedBy });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.orders.all });
      toast.success('Order status updated');
    },
    onError: () => {
      toast.error('Error', 'Failed to update order status');
    },
  });

  const cancelMutation = useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason?: string }) => {
      if (useMockData) {
        await demoDelay(200);
        return { id, status: 'cancelled' as OrderStatus } as Order;
      }
      return ordersApi.cancel(id, { reason });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.orders.all });
      toast.success('Order cancelled');
    },
    onError: () => {
      toast.error('Error', 'Failed to cancel order');
    },
  });

  return {
    orders: ordersQuery.data?.data || [],
    total: ordersQuery.data?.total || 0,
    page: ordersQuery.data?.page || filters.page || 1,
    limit: ordersQuery.data?.limit || filters.limit || 20,
    totalPages: ordersQuery.data
      ? Math.ceil(ordersQuery.data.total / ordersQuery.data.limit)
      : 1,
    filters,
    updateFilters,
    isLoading: ordersQuery.isLoading,
    isMutating:
      createMutation.isPending ||
      updateMutation.isPending ||
      updateStatusMutation.isPending ||
      cancelMutation.isPending,
    error: ordersQuery.error,
    createOrder: createMutation.mutateAsync,
    updateOrder: useCallback(
      (id: string, data: UpdateOrderInput) => updateMutation.mutateAsync({ id, data }),
      [updateMutation]
    ),
    updateOrderStatus: useCallback(
      (id: string, status: OrderStatus, changedBy?: string) =>
        updateStatusMutation.mutateAsync({ id, status, changedBy }),
      [updateStatusMutation]
    ),
    cancelOrder: useCallback(
      (id: string, reason?: string) => cancelMutation.mutateAsync({ id, reason }),
      [cancelMutation]
    ),
    refresh: ordersQuery.refetch,
  };
}

// =============================================================================
// KANBAN HOOK
// =============================================================================

export function useKanban() {
  const tenantId = useTenantId();
  const queryClient = useQueryClient();
  const useMockData = shouldUseMockData(tenantId);

  const kanbanQuery = useQuery({
    queryKey: queryKeys.orders.kanban(),
    queryFn: async () => {
      if (useMockData) {
        await demoDelay(300);
        return getMockKanbanData();
      }
      return ordersApi.getKanban();
    },
    staleTime: 30 * 1000, // 30 seconds
    refetchInterval: 30 * 1000, // Auto-refresh every 30 seconds
  });

  const updateStatusMutation = useMutation({
    mutationFn: async ({
      id,
      status,
      changedBy,
    }: {
      id: string;
      status: OrderStatus;
      changedBy?: string;
    }) => {
      if (useMockData) {
        await demoDelay(200);
        return { id, status } as Order;
      }
      return ordersApi.updateStatus(id, { status, changedBy });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.orders.all });
    },
    onError: () => {
      toast.error('Error', 'Failed to update order status');
    },
  });

  const cancelMutation = useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason?: string }) => {
      if (useMockData) {
        await demoDelay(200);
        return { id, status: 'cancelled' as OrderStatus } as Order;
      }
      return ordersApi.cancel(id, { reason });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.orders.all });
    },
    onError: () => {
      toast.error('Error', 'Failed to cancel order');
    },
  });

  return {
    kanbanData: kanbanQuery.data,
    columns: kanbanQuery.data?.columns || [],
    totalOrders: kanbanQuery.data?.totalOrders || 0,
    lastUpdated: kanbanQuery.data?.lastUpdated,
    isLoading: kanbanQuery.isLoading,
    isMutating: updateStatusMutation.isPending || cancelMutation.isPending,
    error: kanbanQuery.error,
    updateOrderStatus: useCallback(
      (id: string, status: OrderStatus, changedBy?: string) =>
        updateStatusMutation.mutateAsync({ id, status, changedBy }),
      [updateStatusMutation]
    ),
    cancelOrder: useCallback(
      (id: string, reason?: string) => cancelMutation.mutateAsync({ id, reason }),
      [cancelMutation]
    ),
    refresh: kanbanQuery.refetch,
  };
}

// =============================================================================
// ORDER STATS HOOK
// =============================================================================

export function useOrderStats(startDate?: string, endDate?: string) {
  const tenantId = useTenantId();
  const useMockData = shouldUseMockData(tenantId);

  const statsQuery = useQuery({
    queryKey: queryKeys.orders.stats(startDate, endDate),
    queryFn: async () => {
      if (useMockData) {
        await demoDelay(200);
        return getMockOrderStats();
      }
      return ordersApi.getStats(startDate, endDate);
    },
    staleTime: 60 * 1000, // 1 minute
  });

  return {
    stats: statsQuery.data,
    isLoading: statsQuery.isLoading,
    error: statsQuery.error,
    refresh: statsQuery.refetch,
  };
}

// =============================================================================
// SINGLE ORDER HOOK
// =============================================================================

export function useOrder(id: string | null) {
  const tenantId = useTenantId();
  const useMockData = shouldUseMockData(tenantId);

  const orderQuery = useQuery({
    queryKey: queryKeys.orders.detail(id || ''),
    queryFn: async () => {
      if (!id) return null;
      if (useMockData) {
        await demoDelay(200);
        return getMockOrders().find((o) => o.id === id) || null;
      }
      return ordersApi.getOne(id);
    },
    enabled: !!id,
    staleTime: 30 * 1000, // 30 seconds
  });

  return {
    order: orderQuery.data,
    isLoading: orderQuery.isLoading,
    error: orderQuery.error,
    refresh: orderQuery.refetch,
  };
}

// =============================================================================
// REALTIME HOOK FOR ORDER EVENTS (placeholder)
// =============================================================================

export function useOrderRealtime(_onOrderEvent?: (event: string, data: unknown) => void) {
  // Real-time updates are handled by React Query's refetchInterval
  // This hook is kept for API compatibility and future WebSocket integration
}
