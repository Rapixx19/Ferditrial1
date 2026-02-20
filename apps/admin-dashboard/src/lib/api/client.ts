/**
 * Admin Dashboard API Client
 * Supports demo mode with mock data when NEXT_PUBLIC_DEMO_MODE=true
 *
 * Features:
 * - Automatic token refresh on 401 responses
 * - Request timeout with configurable duration
 * - Retry logic with exponential backoff for transient failures
 * - Proper error handling and parsing
 */

const normalizeBaseUrl = (url: string): string => {
  const normalized = url.replace(/\/+$/, '');
  try {
    new URL(normalized);
    return normalized;
  } catch {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('NEXT_PUBLIC_API_URL must be configured');
    }
    return 'http://localhost:3000';
  }
};

const API_BASE_URL = normalizeBaseUrl(process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000');

// Configuration constants
const DEFAULT_TIMEOUT_MS = 30000; // 30 seconds
const MAX_RETRIES = 3;
const RETRY_DELAY_MS = 1000;
const RETRYABLE_STATUS_CODES = [408, 429, 500, 502, 503, 504];

export const isDemoMode = process.env.NEXT_PUBLIC_DEMO_MODE === 'true';

export class ApiError extends Error {
  constructor(
    public statusCode: number,
    message: string,
    public error?: string,
    public details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'ApiError';
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, ApiError);
    }
  }

  isClientError(): boolean {
    return this.statusCode >= 400 && this.statusCode < 500;
  }

  isServerError(): boolean {
    return this.statusCode >= 500;
  }

  isRetryable(): boolean {
    return RETRYABLE_STATUS_CODES.includes(this.statusCode);
  }
}

export class NetworkError extends Error {
  constructor(
    message: string,
    public originalError?: Error,
  ) {
    super(message);
    this.name = 'NetworkError';
  }
}

export class TimeoutError extends Error {
  constructor(public timeoutMs: number) {
    super(`Request timed out after ${timeoutMs}ms`);
    this.name = 'TimeoutError';
  }
}

export type ParamValue = string | number | boolean | string[] | undefined;
export type QueryParams = Record<string, ParamValue>;

export interface RequestConfig extends RequestInit {
  params?: QueryParams;
  timeout?: number;
  retries?: number;
  skipAuth?: boolean;
}

class AdminApiClient {
  private baseUrl: string;
  private accessToken: string | null = null;
  private isRefreshing = false;
  private refreshPromise: Promise<boolean> | null = null;

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl;
  }

  getAccessToken(): string | null {
    return this.accessToken;
  }

  setAccessToken(token: string | null): void {
    this.accessToken = token;
  }

  private clearTokens(): void {
    this.accessToken = null;
  }

  isAuthenticated(): boolean {
    return !!this.accessToken;
  }

  private buildUrl(endpoint: string, params?: QueryParams): string {
    const normalizedEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
    const url = new URL(`${this.baseUrl}${normalizedEndpoint}`);
    if (params) {
      Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
          if (Array.isArray(value)) {
            value.forEach((v) => url.searchParams.append(key, v));
          } else {
            url.searchParams.append(key, String(value));
          }
        }
      });
    }
    return url.toString();
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  async refreshAccessToken(): Promise<boolean> {
    if (this.isRefreshing && this.refreshPromise) {
      return this.refreshPromise;
    }

    this.isRefreshing = true;
    this.refreshPromise = this.performTokenRefresh();

    try {
      return await this.refreshPromise;
    } finally {
      this.isRefreshing = false;
      this.refreshPromise = null;
    }
  }

  private async performTokenRefresh(): Promise<boolean> {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS);

      const response = await fetch(`${this.baseUrl}/api/v1/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        this.clearTokens();
        return false;
      }

      const data = await response.json();
      if (data.accessToken) {
        this.accessToken = data.accessToken;
        return true;
      }

      this.clearTokens();
      return false;
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        // Timeout — don't clear on network issues
      }
      this.clearTokens();
      return false;
    }
  }

  private redirectToLogin(): void {
    if (typeof window !== 'undefined') {
      const currentPath = window.location.pathname + window.location.search;
      if (currentPath !== '/login') {
        sessionStorage.setItem('redirectAfterLogin', currentPath);
      }
      window.location.href = '/login';
    }
  }

  private async parseErrorResponse(response: Response): Promise<{
    message: string;
    error?: string;
    details?: Record<string, unknown>;
  }> {
    try {
      const contentType = response.headers.get('content-type');
      if (contentType && contentType.includes('application/json')) {
        const data = await response.json();
        return {
          message: data.message || data.error || `Request failed with status ${response.status}`,
          error: data.error,
          details: data.details || data.errors,
        };
      }
      const text = await response.text();
      return {
        message: text || `Request failed with status ${response.status}`,
      };
    } catch {
      return {
        message: `Request failed with status ${response.status}`,
      };
    }
  }

  async request<T>(endpoint: string, config: RequestConfig = {}): Promise<T> {
    const {
      params,
      timeout = DEFAULT_TIMEOUT_MS,
      retries: configRetries,
      skipAuth = false,
      ...fetchConfig
    } = config;

    const method = (fetchConfig.method || 'GET').toUpperCase();
    const retries = configRetries ?? (method === 'GET' ? MAX_RETRIES : 0);

    const url = this.buildUrl(endpoint, params);

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(config.headers as Record<string, string>),
    };

    if (!skipAuth && this.accessToken) {
      headers['Authorization'] = `Bearer ${this.accessToken}`;
    }

    let lastError: Error | null = null;
    let attempt = 0;
    const maxAttempts = retries + 1;

    while (attempt < maxAttempts) {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), timeout);

      try {
        let response = await fetch(url, {
          ...fetchConfig,
          headers,
          signal: controller.signal,
          credentials: 'include',
        });

        clearTimeout(timeoutId);

        // Handle token refresh on 401
        if (response.status === 401 && !skipAuth && this.accessToken) {
          const refreshed = await this.refreshAccessToken();
          if (refreshed) {
            headers['Authorization'] = `Bearer ${this.accessToken}`;
            const retryController = new AbortController();
            const retryTimeoutId = setTimeout(() => retryController.abort(), timeout);
            response = await fetch(url, {
              ...fetchConfig,
              headers,
              signal: retryController.signal,
              credentials: 'include',
            });
            clearTimeout(retryTimeoutId);
          } else {
            this.redirectToLogin();
            throw new ApiError(401, 'Session expired. Please log in again.');
          }
        }

        if (response.ok) {
          if (response.status === 204) {
            return undefined as T;
          }
          const contentType = response.headers.get('content-type');
          if (contentType && contentType.includes('application/json')) {
            return response.json();
          }
          return undefined as T;
        }

        const errorData = await this.parseErrorResponse(response);
        const error = new ApiError(
          response.status,
          errorData.message,
          errorData.error,
          errorData.details,
        );

        if (error.isRetryable() && attempt < maxAttempts - 1) {
          lastError = error;
          attempt++;
          await this.sleep(RETRY_DELAY_MS * Math.pow(2, attempt - 1));
          continue;
        }

        throw error;
      } catch (error) {
        clearTimeout(timeoutId);

        if (error instanceof DOMException && error.name === 'AbortError') {
          throw new TimeoutError(timeout);
        }

        if (error instanceof TypeError && error.message.includes('fetch')) {
          const networkError = new NetworkError(
            'Network request failed. Please check your connection.',
            error,
          );

          if (attempt < maxAttempts - 1) {
            lastError = networkError;
            attempt++;
            await this.sleep(RETRY_DELAY_MS * Math.pow(2, attempt - 1));
            continue;
          }

          throw networkError;
        }

        if (error instanceof ApiError || error instanceof TimeoutError) {
          throw error;
        }

        throw new NetworkError(
          error instanceof Error ? error.message : 'An unexpected error occurred',
          error instanceof Error ? error : undefined,
        );
      }
    }

    throw lastError || new Error('Request failed after all retries');
  }

  async get<T>(endpoint: string, params?: QueryParams): Promise<T> {
    return this.request<T>(endpoint, { method: 'GET', params });
  }

  async post<T>(endpoint: string, data?: unknown): Promise<T> {
    return this.request<T>(endpoint, {
      method: 'POST',
      body: data ? JSON.stringify(data) : undefined,
    });
  }

  async put<T>(endpoint: string, data?: unknown): Promise<T> {
    return this.request<T>(endpoint, {
      method: 'PUT',
      body: data ? JSON.stringify(data) : undefined,
    });
  }

  async patch<T>(endpoint: string, data?: unknown): Promise<T> {
    return this.request<T>(endpoint, {
      method: 'PATCH',
      body: data ? JSON.stringify(data) : undefined,
    });
  }

  async delete<T>(endpoint: string): Promise<T> {
    return this.request<T>(endpoint, { method: 'DELETE' });
  }
}

export const apiClient = new AdminApiClient(API_BASE_URL);

export const API_CONFIG = {
  baseUrl: API_BASE_URL,
  defaultTimeout: DEFAULT_TIMEOUT_MS,
  maxRetries: MAX_RETRIES,
  retryDelay: RETRY_DELAY_MS,
  retryableStatusCodes: RETRYABLE_STATUS_CODES,
} as const;

export default apiClient;
