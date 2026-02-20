import { apiClient } from './client';
import type {
  MenuItem,
  MenuItemFilters,
  CreateMenuItemInput,
  UpdateMenuItemInput,
  PaginatedList,
} from '@vecterai/shared-types';

export interface MenuItemsResponse extends PaginatedList<MenuItem> {}

export interface ToggleAvailabilityInput {
  isAvailable: boolean;
}

export const menuItemsApi = {
  /**
   * Get all menu items with optional filters
   */
  getAll: async (filters?: MenuItemFilters): Promise<MenuItemsResponse> => {
    const params = new URLSearchParams();
    if (filters?.category) params.set('category', filters.category);
    if (filters?.isAvailable !== undefined) params.set('isAvailable', String(filters.isAvailable));
    if (filters?.search) params.set('search', filters.search);
    if (filters?.includeDeleted) params.set('includeDeleted', 'true');
    if (filters?.page) params.set('page', String(filters.page));
    if (filters?.limit) params.set('limit', String(filters.limit));

    const queryString = params.toString();
    const url = queryString ? `/api/menu-items?${queryString}` : '/api/v1/menu-items';
    return apiClient.get<MenuItemsResponse>(url);
  },

  /**
   * Get available menu items only
   */
  getAvailable: async (category?: string): Promise<MenuItem[]> => {
    const params = new URLSearchParams();
    if (category) params.set('category', category);
    const queryString = params.toString();
    const url = queryString
      ? `/api/menu-items/available?${queryString}`
      : '/api/v1/menu-items/available';
    return apiClient.get<MenuItem[]>(url);
  },

  /**
   * Get all menu categories
   */
  getCategories: async (): Promise<string[]> => {
    return apiClient.get<string[]>('/api/v1/menu-items/categories');
  },

  /**
   * Get a single menu item by ID
   */
  getOne: async (id: string): Promise<MenuItem> => {
    return apiClient.get<MenuItem>(`/api/menu-items/${id}`);
  },

  /**
   * Create a new menu item
   */
  create: async (data: CreateMenuItemInput): Promise<MenuItem> => {
    return apiClient.post<MenuItem>('/api/v1/menu-items', data);
  },

  /**
   * Bulk create menu items
   */
  bulkCreate: async (items: CreateMenuItemInput[]): Promise<MenuItem[]> => {
    return apiClient.post<MenuItem[]>('/api/v1/menu-items/bulk', { items });
  },

  /**
   * Update a menu item
   */
  update: async (id: string, data: UpdateMenuItemInput): Promise<MenuItem> => {
    return apiClient.patch<MenuItem>(`/api/menu-items/${id}`, data);
  },

  /**
   * Toggle menu item availability
   */
  toggleAvailability: async (id: string, isAvailable: boolean): Promise<MenuItem> => {
    return apiClient.patch<MenuItem>(`/api/menu-items/${id}/availability`, { isAvailable });
  },

  /**
   * Soft delete a menu item
   */
  delete: async (id: string): Promise<MenuItem> => {
    return apiClient.delete<MenuItem>(`/api/menu-items/${id}`);
  },

  /**
   * Restore a soft-deleted menu item
   */
  restore: async (id: string): Promise<MenuItem> => {
    return apiClient.post<MenuItem>(`/api/menu-items/${id}/restore`, {});
  },

  /**
   * Check item availability by name
   */
  checkAvailability: async (itemName: string): Promise<{ available: boolean; item?: MenuItem }> => {
    return apiClient.get(`/api/menu-items/check-availability?name=${encodeURIComponent(itemName)}`);
  },
};

export default menuItemsApi;
