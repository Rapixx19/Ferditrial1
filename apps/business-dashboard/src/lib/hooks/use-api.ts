'use client';

import { useState, useCallback, useEffect, useRef } from 'react';

interface UseApiState<T> {
  data: T | null;
  error: Error | null;
  isLoading: boolean;
}

interface UseApiOptions {
  immediate?: boolean;
  onSuccess?: (data: unknown) => void;
  onError?: (error: Error) => void;
}

/**
 * Generic hook for API calls with loading and error states
 */
export function useApi<T, Args extends unknown[] = []>(
  apiFunction: (...args: Args) => Promise<T>,
  options: UseApiOptions = {},
) {
  const { immediate = false, onSuccess, onError } = options;
  const [state, setState] = useState<UseApiState<T>>({
    data: null,
    error: null,
    isLoading: immediate,
  });

  const execute = useCallback(
    async (...args: Args): Promise<T | null> => {
      setState((prev) => ({ ...prev, isLoading: true, error: null }));
      try {
        const data = await apiFunction(...args);
        setState({ data, error: null, isLoading: false });
        onSuccess?.(data);
        return data;
      } catch (err) {
        const error = err instanceof Error ? err : new Error('Unknown error');
        setState((prev) => ({ ...prev, error, isLoading: false }));
        onError?.(error);
        return null;
      }
    },
    [apiFunction, onSuccess, onError],
  );

  const reset = useCallback(() => {
    setState({ data: null, error: null, isLoading: false });
  }, []);

  return { ...state, execute, reset };
}

/**
 * Hook for paginated API calls
 */
export function usePaginatedApi<T>(
  apiFunction: (
    page: number,
    limit: number,
  ) => Promise<{ data: T[]; total: number; page: number; limit: number; totalPages: number }>,
  initialLimit = 10,
) {
  const [data, setData] = useState<T[]>([]);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(initialLimit);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const fetch = useCallback(
    async (newPage?: number, newLimit?: number) => {
      const targetPage = newPage ?? page;
      const targetLimit = newLimit ?? limit;

      setIsLoading(true);
      setError(null);

      try {
        const response = await apiFunction(targetPage, targetLimit);
        setData(response.data);
        setPage(response.page);
        setTotal(response.total);
        setTotalPages(response.totalPages);
        if (newLimit) setLimit(newLimit);
      } catch (err) {
        setError(err instanceof Error ? err : new Error('Unknown error'));
      } finally {
        setIsLoading(false);
      }
    },
    [apiFunction, page, limit],
  );

  const nextPage = useCallback(() => {
    if (page < totalPages) {
      fetch(page + 1);
    }
  }, [page, totalPages, fetch]);

  const prevPage = useCallback(() => {
    if (page > 1) {
      fetch(page - 1);
    }
  }, [page, fetch]);

  const goToPage = useCallback(
    (newPage: number) => {
      if (newPage >= 1 && newPage <= totalPages) {
        fetch(newPage);
      }
    },
    [totalPages, fetch],
  );

  const changeLimit = useCallback(
    (newLimit: number) => {
      fetch(1, newLimit);
    },
    [fetch],
  );

  const refresh = useCallback(() => {
    fetch(page);
  }, [fetch, page]);

  return {
    data,
    page,
    limit,
    total,
    totalPages,
    isLoading,
    error,
    fetch,
    nextPage,
    prevPage,
    goToPage,
    changeLimit,
    refresh,
    hasNextPage: page < totalPages,
    hasPrevPage: page > 1,
  };
}

/**
 * Hook for infinite scroll / load more pattern
 */
export function useInfiniteApi<T>(
  apiFunction: (
    page: number,
    limit: number,
  ) => Promise<{ data: T[]; total: number; page: number; totalPages: number }>,
  limit = 20,
) {
  const [data, setData] = useState<T[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const loadInitial = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await apiFunction(1, limit);
      setData(response.data);
      setPage(1);
      setHasMore(response.page < response.totalPages);
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Unknown error'));
    } finally {
      setIsLoading(false);
    }
  }, [apiFunction, limit]);

  const loadMore = useCallback(async () => {
    if (isLoadingMore || !hasMore) return;

    setIsLoadingMore(true);
    setError(null);

    try {
      const nextPage = page + 1;
      const response = await apiFunction(nextPage, limit);
      setData((prev) => [...prev, ...response.data]);
      setPage(nextPage);
      setHasMore(response.page < response.totalPages);
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Unknown error'));
    } finally {
      setIsLoadingMore(false);
    }
  }, [apiFunction, limit, page, hasMore, isLoadingMore]);

  const refresh = useCallback(async () => {
    await loadInitial();
  }, [loadInitial]);

  return {
    data,
    isLoading,
    isLoadingMore,
    error,
    hasMore,
    loadInitial,
    loadMore,
    refresh,
  };
}

/**
 * Hook for mutation operations (create, update, delete)
 */
export function useMutation<T, Args extends unknown[] = []>(
  mutationFn: (...args: Args) => Promise<T>,
  options: {
    onSuccess?: (data: T) => void;
    onError?: (error: Error) => void;
    onSettled?: () => void;
  } = {},
) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [data, setData] = useState<T | null>(null);

  const mutate = useCallback(
    async (...args: Args): Promise<T | null> => {
      setIsLoading(true);
      setError(null);

      try {
        const result = await mutationFn(...args);
        setData(result);
        options.onSuccess?.(result);
        return result;
      } catch (err) {
        const error = err instanceof Error ? err : new Error('Unknown error');
        setError(error);
        options.onError?.(error);
        return null;
      } finally {
        setIsLoading(false);
        options.onSettled?.();
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [mutationFn],
  );

  const reset = useCallback(() => {
    setIsLoading(false);
    setError(null);
    setData(null);
  }, []);

  return { mutate, isLoading, error, data, reset };
}

/**
 * Hook for debounced search
 */
export function useDebounce<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);

    return () => {
      clearTimeout(timer);
    };
  }, [value, delay]);

  return debouncedValue;
}

/**
 * Hook for polling data at intervals
 */
export function usePolling<T>(
  apiFunction: () => Promise<T>,
  interval: number,
  options: { enabled?: boolean; onData?: (data: T) => void } = {},
) {
  const { enabled = true, onData } = options;
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const savedCallback = useRef(apiFunction);
  const onDataRef = useRef(onData);

  useEffect(() => {
    savedCallback.current = apiFunction;
  }, [apiFunction]);

  useEffect(() => {
    onDataRef.current = onData;
  }, [onData]);

  useEffect(() => {
    if (!enabled) return;

    const fetchData = async () => {
      try {
        const result = await savedCallback.current();
        setData(result);
        setError(null);
        onDataRef.current?.(result);
      } catch (err) {
        setError(err instanceof Error ? err : new Error('Unknown error'));
      }
    };

    fetchData();
    const id = setInterval(fetchData, interval);

    return () => clearInterval(id);
  }, [interval, enabled]);

  return { data, error };
}
