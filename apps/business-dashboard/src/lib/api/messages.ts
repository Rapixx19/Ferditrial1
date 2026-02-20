/**
 * Messages API endpoints
 */

import apiClient from './client';
import type {
  Message,
  MessageFilters,
  MessageStats,
  MessageChannel,
  PaginatedResponse,
} from '@/types';

export interface SendMessageInput {
  customerId: string;
  channel: MessageChannel;
  content: string;
  metadata?: Record<string, unknown>;
}

export const messagesApi = {
  /**
   * List messages
   */
  list: (tenantId: string, filters?: MessageFilters): Promise<PaginatedResponse<Message>> =>
    apiClient.get(
      `/api/v1/tenants/${tenantId}/messages`,
      filters as Record<string, string | number | boolean>,
    ),

  /**
   * Get message by ID
   */
  get: (tenantId: string, messageId: string): Promise<Message> =>
    apiClient.get(`/api/v1/tenants/${tenantId}/messages/${messageId}`),

  /**
   * Get message statistics
   */
  getStats: (tenantId: string, startDate?: string, endDate?: string): Promise<MessageStats> =>
    apiClient.get(`/api/v1/tenants/${tenantId}/messages/stats`, { startDate, endDate }),

  /**
   * Get customer's messages
   */
  getByCustomer: (
    tenantId: string,
    customerId: string,
    filters?: MessageFilters,
  ): Promise<PaginatedResponse<Message>> =>
    apiClient.get(
      `/api/v1/tenants/${tenantId}/messages/customer/${customerId}`,
      filters as Record<string, string | number | boolean>,
    ),

  /**
   * Get conversation thread
   */
  getThread: (
    tenantId: string,
    customerId: string,
    channel: MessageChannel,
    limit?: number,
  ): Promise<Message[]> =>
    apiClient.get(`/api/v1/tenants/${tenantId}/messages/customer/${customerId}/thread/${channel}`, {
      limit,
    }),

  /**
   * Send a message to a customer
   */
  send: (tenantId: string, input: SendMessageInput): Promise<Message> =>
    apiClient.post(`/api/v1/tenants/${tenantId}/messages`, input),
};

export default messagesApi;
