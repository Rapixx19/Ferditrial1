'use client';

import { useState, useCallback } from 'react';
import useSWR, { mutate } from 'swr';
import { menuItemsApi } from '@/lib/api/menu-items';
import type {
  MenuItem,
  MenuItemFilters,
  CreateMenuItemInput,
  UpdateMenuItemInput,
} from '@vecterai/shared-types';

// =============================================================================
// MENU ITEMS LIST HOOK
// =============================================================================

export function useMenuItems(initialFilters?: MenuItemFilters) {
  const [filters, setFilters] = useState<MenuItemFilters>(initialFilters || { page: 1, limit: 50 });
  const [isMutating, setIsMutating] = useState(false);

  const { data, error, isLoading, mutate: revalidate } = useSWR(
    ['menu-items', filters],
    () => menuItemsApi.getAll(filters),
    {
      revalidateOnFocus: false,
      dedupingInterval: 5000,
    }
  );

  const updateFilters = useCallback((newFilters: Partial<MenuItemFilters>) => {
    setFilters((prev) => ({ ...prev, ...newFilters, page: newFilters.page || 1 }));
  }, []);

  const createMenuItem = useCallback(async (data: CreateMenuItemInput): Promise<MenuItem> => {
    setIsMutating(true);
    try {
      const item = await menuItemsApi.create(data);
      await revalidate();
      mutate(['menu-categories']);
      return item;
    } finally {
      setIsMutating(false);
    }
  }, [revalidate]);

  const updateMenuItem = useCallback(async (id: string, data: UpdateMenuItemInput): Promise<MenuItem> => {
    setIsMutating(true);
    try {
      const item = await menuItemsApi.update(id, data);
      await revalidate();
      return item;
    } finally {
      setIsMutating(false);
    }
  }, [revalidate]);

  const toggleAvailability = useCallback(async (id: string, isAvailable: boolean): Promise<MenuItem> => {
    setIsMutating(true);
    try {
      const item = await menuItemsApi.toggleAvailability(id, isAvailable);
      await revalidate();
      return item;
    } finally {
      setIsMutating(false);
    }
  }, [revalidate]);

  const deleteMenuItem = useCallback(async (id: string): Promise<MenuItem> => {
    setIsMutating(true);
    try {
      const item = await menuItemsApi.delete(id);
      await revalidate();
      return item;
    } finally {
      setIsMutating(false);
    }
  }, [revalidate]);

  const restoreMenuItem = useCallback(async (id: string): Promise<MenuItem> => {
    setIsMutating(true);
    try {
      const item = await menuItemsApi.restore(id);
      await revalidate();
      return item;
    } finally {
      setIsMutating(false);
    }
  }, [revalidate]);

  return {
    items: data?.data || [],
    total: data?.total || 0,
    page: data?.page || filters.page || 1,
    limit: data?.limit || filters.limit || 50,
    totalPages: data ? Math.ceil(data.total / data.limit) : 1,
    filters,
    updateFilters,
    isLoading,
    isMutating,
    error,
    createMenuItem,
    updateMenuItem,
    toggleAvailability,
    deleteMenuItem,
    restoreMenuItem,
    refresh: revalidate,
  };
}

// =============================================================================
// MENU CATEGORIES HOOK
// =============================================================================

export function useMenuCategories() {
  const { data, error, isLoading, mutate: revalidate } = useSWR(
    ['menu-categories'],
    () => menuItemsApi.getCategories(),
    {
      revalidateOnFocus: false,
    }
  );

  return {
    categories: data || [],
    isLoading,
    error,
    refresh: revalidate,
  };
}

// =============================================================================
// AVAILABLE MENU ITEMS HOOK
// =============================================================================

export function useAvailableMenuItems(category?: string) {
  const { data, error, isLoading, mutate: revalidate } = useSWR(
    ['menu-items-available', category],
    () => menuItemsApi.getAvailable(category),
    {
      revalidateOnFocus: false,
    }
  );

  return {
    items: data || [],
    isLoading,
    error,
    refresh: revalidate,
  };
}

// =============================================================================
// SINGLE MENU ITEM HOOK
// =============================================================================

export function useMenuItem(id: string | null) {
  const { data, error, isLoading, mutate: revalidate } = useSWR(
    id ? ['menu-item', id] : null,
    () => (id ? menuItemsApi.getOne(id) : null),
    {
      revalidateOnFocus: false,
    }
  );

  return {
    item: data,
    isLoading,
    error,
    refresh: revalidate,
  };
}
