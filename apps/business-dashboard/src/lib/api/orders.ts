import { apiClient } from './client';
import type {
  Order,
  OrderFilters,
  CreateOrderInput,
  UpdateOrderInput,
  OrderStats,
  KanbanData,
  PaginatedList,
} from '@vecterai/shared-types';

export interface OrdersResponse extends PaginatedList<Order> {}

export interface UpdateOrderStatusInput {
  status: string;
  changedBy?: string;
  reason?: string;
}

export interface CancelOrderInput {
  reason?: string;
}

export const ordersApi = {
  /**
   * Get all orders with optional filters
   */
  getAll: async (filters?: OrderFilters): Promise<OrdersResponse> => {
    const params = new URLSearchParams();
    if (filters?.orderType) params.set('orderType', filters.orderType);
    if (filters?.status) params.set('status', filters.status);
    if (filters?.statuses?.length) params.set('statuses', filters.statuses.join(','));
    if (filters?.startDate) params.set('startDate', filters.startDate);
    if (filters?.endDate) params.set('endDate', filters.endDate);
    if (filters?.search) params.set('search', filters.search);
    if (filters?.customerId) params.set('customerId', filters.customerId);
    if (filters?.assignedStaffId) params.set('assignedStaffId', filters.assignedStaffId);
    if (filters?.page) params.set('page', String(filters.page));
    if (filters?.limit) params.set('limit', String(filters.limit));

    const queryString = params.toString();
    const url = queryString ? `/api/orders?${queryString}` : '/api/v1/orders';
    return apiClient.get<OrdersResponse>(url);
  },

  /**
   * Get Kanban board data with orders grouped by status
   */
  getKanban: async (): Promise<KanbanData> => {
    return apiClient.get<KanbanData>('/api/v1/orders/kanban');
  },

  /**
   * Get a single order by ID
   */
  getOne: async (id: string): Promise<Order> => {
    return apiClient.get<Order>(`/api/orders/${id}`);
  },

  /**
   * Create a new order
   */
  create: async (data: CreateOrderInput): Promise<Order> => {
    return apiClient.post<Order>('/api/v1/orders', data);
  },

  /**
   * Update an existing order
   */
  update: async (id: string, data: UpdateOrderInput): Promise<Order> => {
    return apiClient.patch<Order>(`/api/orders/${id}`, data);
  },

  /**
   * Update order status
   */
  updateStatus: async (id: string, data: UpdateOrderStatusInput): Promise<Order> => {
    return apiClient.patch<Order>(`/api/orders/${id}/status`, data);
  },

  /**
   * Cancel an order
   */
  cancel: async (id: string, data?: CancelOrderInput): Promise<Order> => {
    return apiClient.post<Order>(`/api/orders/${id}/cancel`, data || {});
  },

  /**
   * Get order statistics
   */
  getStats: async (startDate?: string, endDate?: string): Promise<OrderStats> => {
    const params = new URLSearchParams();
    if (startDate) params.set('startDate', startDate);
    if (endDate) params.set('endDate', endDate);
    const queryString = params.toString();
    const url = queryString ? `/api/orders/stats?${queryString}` : '/api/v1/orders/stats';
    return apiClient.get<OrderStats>(url);
  },
};

export default ordersApi;
