'use client';

import { useCallback } from 'react';
import {
  useQuery,
  useMutation,
  useQueryClient,
  type QueryKey,
} from '@tanstack/react-query';
import { shouldUseMockData, demoDelay } from '../demo-mode';
import { useTenantId } from './use-auth';
import { toast } from './use-toast';
import { getErrorMessage } from '../error-utils';

/**
 * Options for the base query hook
 */
interface UseDataQueryOptions<TData, TMockData = TData> {
  /** Query key for caching */
  queryKey: QueryKey;
  /** Function to fetch real data from API */
  queryFn: () => Promise<TData>;
  /** Function to get mock data for demo mode */
  mockFn: () => TMockData | Promise<TMockData>;
  /** Whether to enable the query (defaults to true) */
  enabled?: boolean;
  /** Time in ms before data is considered stale (defaults to 5min) */
  staleTime?: number;
  /** Time in ms to keep unused data in cache (defaults to 10min) */
  gcTime?: number;
  /** Custom select function to transform data */
  select?: (data: TData | TMockData) => TData;
}

/**
 * Base query hook that handles demo mode and provides consistent error handling
 *
 * @example
 * const { data, isLoading, error } = useDataQuery({
 *   queryKey: queryKeys.customers.list(filters),
 *   queryFn: () => customersApi.list(tenantId, filters),
 *   mockFn: () => getMockCustomers(),
 * });
 */
export function useDataQuery<TData, TMockData = TData>(
  options: UseDataQueryOptions<TData, TMockData>
) {
  const tenantId = useTenantId();
  const useMockData = shouldUseMockData(tenantId);

  const {
    queryKey,
    queryFn,
    mockFn,
    enabled = true,
    staleTime,
    gcTime,
    select,
  } = options;

  return useQuery<TData | TMockData, Error>({
    queryKey,
    queryFn: async () => {
      if (useMockData) {
        // Add realistic delay for demo mode
        await demoDelay(300);
        return mockFn();
      }
      return queryFn();
    },
    enabled,
    staleTime,
    gcTime,
    select: select as ((data: TData | TMockData) => TData | TMockData) | undefined,
  });
}

/**
 * Options for the base mutation hook
 */
interface UseDataMutationOptions<TData, TVariables, TContext = unknown> {
  /** Function to perform the mutation */
  mutationFn: (variables: TVariables) => Promise<TData>;
  /** Function to handle mutation in demo mode */
  mockFn?: (variables: TVariables) => TData | Promise<TData>;
  /** Query keys to invalidate on success */
  invalidateKeys?: QueryKey[];
  /** Success message to show in toast */
  successMessage?: string | ((data: TData, variables: TVariables) => string);
  /** Error message to show in toast (or function to generate it) */
  errorMessage?: string | ((error: Error, variables: TVariables) => string);
  /** Callback on success */
  onSuccess?: (data: TData, variables: TVariables, context: TContext | undefined) => void | Promise<void>;
  /** Callback on error */
  onError?: (error: Error, variables: TVariables, context: TContext | undefined) => void;
  /** Callback on mutation start (for optimistic updates) */
  onMutate?: (variables: TVariables) => TContext | Promise<TContext>;
  /** Callback on settlement (success or error) */
  onSettled?: (
    data: TData | undefined,
    error: Error | null,
    variables: TVariables,
    context: TContext | undefined
  ) => void;
}

/**
 * Base mutation hook that handles demo mode, cache invalidation, and toast notifications
 *
 * @example
 * const { mutate, isPending } = useDataMutation({
 *   mutationFn: (data) => customersApi.create(tenantId, data),
 *   mockFn: (data) => ({ id: 'mock-id', ...data }),
 *   invalidateKeys: [queryKeys.customers.all],
 *   successMessage: 'Customer created successfully',
 *   errorMessage: 'Failed to create customer',
 * });
 */
export function useDataMutation<TData, TVariables, TContext = unknown>(
  options: UseDataMutationOptions<TData, TVariables, TContext>
) {
  const tenantId = useTenantId();
  const queryClient = useQueryClient();
  const useMockData = shouldUseMockData(tenantId);

  const {
    mutationFn,
    mockFn,
    invalidateKeys = [],
    successMessage,
    errorMessage,
    onSuccess,
    onError,
    onMutate,
    onSettled,
  } = options;

  return useMutation<TData, Error, TVariables, TContext>({
    mutationFn: async (variables) => {
      if (useMockData && mockFn) {
        await demoDelay(300);
        return mockFn(variables);
      }
      return mutationFn(variables);
    },
    onMutate,
    onSuccess: async (data, variables, context) => {
      // Invalidate related queries
      for (const key of invalidateKeys) {
        await queryClient.invalidateQueries({ queryKey: key });
      }

      // Show success toast
      if (successMessage) {
        const message =
          typeof successMessage === 'function'
            ? successMessage(data, variables)
            : successMessage;
        toast.success(message);
      }

      // Call custom onSuccess
      if (onSuccess) {
        await onSuccess(data, variables, context);
      }
    },
    onError: (error, variables, context) => {
      // Show error toast
      const message =
        typeof errorMessage === 'function'
          ? errorMessage(error, variables)
          : errorMessage || getErrorMessage(error);
      toast.error('Error', message);

      // Call custom onError
      if (onError) {
        onError(error, variables, context);
      }
    },
    onSettled,
  });
}

/**
 * Hook for optimistic updates with automatic rollback on error
 *
 * @example
 * const optimistic = useOptimisticUpdate(queryKeys.customers.list(filters));
 *
 * const { mutate } = useDataMutation({
 *   mutationFn: (data) => customersApi.update(tenantId, id, data),
 *   onMutate: async (newData) => {
 *     return optimistic.update((old) => ({
 *       ...old,
 *       customers: old.customers.map(c => c.id === id ? { ...c, ...newData } : c)
 *     }));
 *   },
 *   onError: (err, vars, context) => {
 *     if (context) optimistic.rollback(context);
 *   },
 * });
 */
export function useOptimisticUpdate<TData>(queryKey: QueryKey) {
  const queryClient = useQueryClient();

  const update = useCallback(
    async (updater: (old: TData | undefined) => TData) => {
      // Cancel any outgoing refetches
      await queryClient.cancelQueries({ queryKey });

      // Snapshot the previous value
      const previousData = queryClient.getQueryData<TData>(queryKey);

      // Optimistically update
      queryClient.setQueryData<TData>(queryKey, updater);

      // Return context with previous data for rollback
      return previousData;
    },
    [queryClient, queryKey]
  );

  const rollback = useCallback(
    (previousData: TData | undefined) => {
      queryClient.setQueryData<TData>(queryKey, previousData);
    },
    [queryClient, queryKey]
  );

  return { update, rollback };
}

/**
 * Hook to prefetch data for better UX
 *
 * @example
 * const prefetch = usePrefetch();
 *
 * // Prefetch on hover
 * onMouseEnter={() => prefetch(
 *   queryKeys.customers.detail(id),
 *   () => customersApi.get(tenantId, id)
 * )}
 */
export function usePrefetch() {
  const queryClient = useQueryClient();
  const tenantId = useTenantId();
  const useMockData = shouldUseMockData(tenantId);

  return useCallback(
    <TData>(
      queryKey: QueryKey,
      queryFn: () => Promise<TData>,
      mockFn?: () => TData | Promise<TData>
    ) => {
      queryClient.prefetchQuery({
        queryKey,
        queryFn: async () => {
          if (useMockData && mockFn) {
            await demoDelay(300);
            return mockFn();
          }
          return queryFn();
        },
      });
    },
    [queryClient, useMockData]
  );
}
