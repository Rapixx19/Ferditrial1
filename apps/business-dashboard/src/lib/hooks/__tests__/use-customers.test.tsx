/**
 * Tests for the useCustomers hook
 */

import React from 'react';
import { renderHook, act, waitFor } from '@testing-library/react';

// Mock the auth hook
jest.mock('../use-auth', () => ({
  useTenantId: () => null, // null triggers demo mode
}));

// Mock the customers API
const mockList = jest.fn();
const mockGet = jest.fn();
const mockCreate = jest.fn();
const mockUpdate = jest.fn();
const mockDeleteFn = jest.fn();
const mockAddTag = jest.fn();
const mockRemoveTag = jest.fn();
const mockBlacklist = jest.fn();

jest.mock('../../api/customers', () => ({
  customersApi: {
    list: (...args: unknown[]) => mockList(...args),
    get: (...args: unknown[]) => mockGet(...args),
    create: (...args: unknown[]) => mockCreate(...args),
    update: (...args: unknown[]) => mockUpdate(...args),
    delete: (...args: unknown[]) => mockDeleteFn(...args),
    addTag: (...args: unknown[]) => mockAddTag(...args),
    removeTag: (...args: unknown[]) => mockRemoveTag(...args),
    blacklist: (...args: unknown[]) => mockBlacklist(...args),
    context: {
      get: jest.fn(),
      update: jest.fn(),
    },
  },
}));

import { useCustomers } from '../use-customers';

describe('useCustomers', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    process.env.NEXT_PUBLIC_DEMO_MODE = 'true';
  });

  afterEach(() => {
    delete (process.env as Record<string, string | undefined>).NEXT_PUBLIC_DEMO_MODE;
  });

  it('returns initial loading state', () => {
    const { result } = renderHook(() => useCustomers());

    expect(result.current.isLoading).toBe(true);
    expect(result.current.customers).toEqual([]);
  });

  it('loads demo customers when tenantId is null', async () => {
    const { result } = renderHook(() => useCustomers());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.customers.length).toBeGreaterThan(0);
    expect(result.current.stats.total).toBeGreaterThan(0);
  });

  it('provides customer stats with correct structure', async () => {
    const { result } = renderHook(() => useCustomers());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.stats).toHaveProperty('total');
    expect(result.current.stats).toHaveProperty('vip');
    expect(result.current.stats).toHaveProperty('newThisMonth');
    expect(result.current.stats).toHaveProperty('blacklisted');
    expect(result.current.stats).toHaveProperty('activeConversations');
    expect(result.current.stats).toHaveProperty('tagCounts');
  });

  it('enriches customers with computed fields', async () => {
    const { result } = renderHook(() => useCustomers());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    const customer = result.current.customers[0];
    expect(customer).toHaveProperty('displayName');
    expect(customer).toHaveProperty('lastContactDate');
    expect(customer).toHaveProperty('daysSinceLastContact');
  });

  it('provides allTags derived from customers', async () => {
    const { result } = renderHook(() => useCustomers());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(Array.isArray(result.current.allTags)).toBe(true);
    expect(result.current.allTags.length).toBeGreaterThan(0);
  });

  it('provides filter state and updateFilters', async () => {
    const { result } = renderHook(() => useCustomers());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.filters).toEqual({
      search: '',
      tags: [],
      vip: 'all',
      status: 'all',
      includeDeleted: false,
    });

    act(() => {
      result.current.updateFilters({ vip: 'vip' });
    });

    expect(result.current.filters.vip).toBe('vip');
  });

  it('resetFilters restores default filters', async () => {
    const { result } = renderHook(() => useCustomers());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    act(() => {
      result.current.updateFilters({ vip: 'vip', search: 'test' });
    });

    act(() => {
      result.current.resetFilters();
    });

    expect(result.current.filters.vip).toBe('all');
    expect(result.current.filters.search).toBe('');
  });

  it('creates a customer in demo mode', async () => {
    const { result } = renderHook(() => useCustomers());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    const initialTotal = result.current.total;

    let created: unknown;
    await act(async () => {
      created = await result.current.createCustomer({
        name: 'New Customer',
        email: 'new@test.com',
        phone: '+1555',
      } as never);
    });

    expect(created).not.toBeNull();
    expect(result.current.total).toBe(initialTotal + 1);
  });

  it('deletes a customer in demo mode', async () => {
    const { result } = renderHook(() => useCustomers());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    const initialTotal = result.current.total;
    const customerId = result.current.customers[0].id;

    await act(async () => {
      await result.current.deleteCustomer(customerId);
    });

    expect(result.current.total).toBe(initialTotal - 1);
  });

  it('adds a tag to customer in demo mode', async () => {
    const { result } = renderHook(() => useCustomers());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    const customerId = result.current.customers[0].id;
    const initialTags = result.current.customers[0].tags.length;

    await act(async () => {
      await result.current.addTag(customerId, 'NewTag');
    });

    const updated = result.current.customers.find((c) => c.id === customerId);
    expect(updated?.tags.length).toBe(initialTags + 1);
    expect(updated?.tags).toContain('NewTag');
  });

  it('paginates results', async () => {
    const { result } = renderHook(() => useCustomers({ initialLimit: 5 }));

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.limit).toBe(5);
    expect(result.current.customers.length).toBeLessThanOrEqual(5);
    expect(result.current.totalPages).toBeGreaterThanOrEqual(1);
  });
});
