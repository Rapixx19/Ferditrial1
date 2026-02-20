/**
 * VECTERAI API Client
 * Centralized HTTP client with authentication and error handling
 *
 * Features:
 * - Automatic token refresh on 401 responses
 * - Request timeout with configurable duration
 * - Retry logic for transient failures
 * - Proper error handling and parsing
 * - File upload support
 */

// Validate and normalize the API base URL
const normalizeBaseUrl = (url: string): string => {
  // Remove trailing slash
  const normalized = url.replace(/\/+$/, '');
  // Validate URL format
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

const API_BASE_URL = normalizeBaseUrl(
  process.env.NEXT_PUBLIC_API_URL ||
    (process.env.NODE_ENV === 'production' ? '' : 'http://localhost:3000'),
);

// Configuration constants
const DEFAULT_TIMEOUT_MS = 30000; // 30 seconds
const MAX_RETRIES = 3;
const RETRY_DELAY_MS = 1000;
const RETRYABLE_STATUS_CODES = [408, 429, 500, 502, 503, 504];

export class ApiError extends Error {
  constructor(
    public statusCode: number,
    message: string,
    public error?: string,
    public details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'ApiError';
    // Capture stack trace
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, ApiError);
    }
  }

  /**
   * Check if error is a client error (4xx)
   */
  isClientError(): boolean {
    return this.statusCode >= 400 && this.statusCode < 500;
  }

  /**
   * Check if error is a server error (5xx)
   */
  isServerError(): boolean {
    return this.statusCode >= 500;
  }

  /**
   * Check if this error type is retryable
   */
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

class ApiClient {
  private baseUrl: string;
  private accessToken: string | null = null;
  private isRefreshing = false;
  private refreshPromise: Promise<boolean> | null = null;

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl;
  }

  /**
   * Get the current API base URL
   */
  getBaseUrl(): string {
    return this.baseUrl;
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

  /**
   * Check if user is authenticated (has access token in memory)
   */
  isAuthenticated(): boolean {
    return !!this.accessToken;
  }

  private buildUrl(endpoint: string, params?: QueryParams): string {
    // Handle both absolute paths (/api/...) and relative paths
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

  /**
   * Sleep utility for retry delays
   */
  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * Refresh access token - handles concurrent refresh requests
   */
  async refreshAccessToken(): Promise<boolean> {
    // If already refreshing, wait for the existing promise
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
        // Timeout - don't clear on network issues
      }
      this.clearTokens();
      return false;
    }
  }

  /**
   * Redirect to login page
   */
  private redirectToLogin(): void {
    if (typeof window !== 'undefined') {
      // Store the current URL to redirect back after login
      const currentPath = window.location.pathname + window.location.search;
      if (currentPath !== '/login') {
        sessionStorage.setItem('redirectAfterLogin', currentPath);
      }
      window.location.href = '/login';
    }
  }

  /**
   * Parse error response from API
   */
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
      // Handle non-JSON error responses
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

  /**
   * Main request method with timeout, retry, and token refresh support
   */
  async request<T>(endpoint: string, config: RequestConfig = {}): Promise<T> {
    const {
      params,
      timeout = DEFAULT_TIMEOUT_MS,
      retries: configRetries,
      skipAuth = false,
      ...fetchConfig
    } = config;

    // Enable retries for GET requests by default
    const method = (fetchConfig.method || 'GET').toUpperCase();
    const retries = configRetries ?? (method === 'GET' ? MAX_RETRIES : 0);

    const url = this.buildUrl(endpoint, params);

    const headers: Record<string, string> = {
      ...(config.headers as Record<string, string>),
    };

    // Only set Content-Type for non-FormData bodies
    if (!(fetchConfig.body instanceof FormData)) {
      headers['Content-Type'] = headers['Content-Type'] || 'application/json';
    }

    // Add authorization header unless explicitly skipped
    if (!skipAuth) {
      const accessToken = this.getAccessToken();
      if (accessToken) {
        headers['Authorization'] = `Bearer ${accessToken}`;
      }
    }

    let lastError: Error | null = null;
    let attempt = 0;
    const maxAttempts = retries + 1;

    while (attempt < maxAttempts) {
      // Create a new AbortController for each attempt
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

        // Handle token refresh on 401 (only if we had a token)
        if (response.status === 401 && !skipAuth && this.getAccessToken()) {
          const refreshed = await this.refreshAccessToken();
          if (refreshed) {
            // Retry with new token and fresh timeout
            headers['Authorization'] = `Bearer ${this.getAccessToken()}`;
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
            // Redirect to login
            this.redirectToLogin();
            throw new ApiError(401, 'Session expired. Please log in again.');
          }
        }

        // Success - return response
        if (response.ok) {
          // Handle 204 No Content
          if (response.status === 204) {
            return undefined as T;
          }

          // Parse JSON response
          const contentType = response.headers.get('content-type');
          if (contentType && contentType.includes('application/json')) {
            return response.json();
          }

          // Handle non-JSON success responses
          return undefined as T;
        }

        // Parse error response
        const errorData = await this.parseErrorResponse(response);
        const error = new ApiError(
          response.status,
          errorData.message,
          errorData.error,
          errorData.details,
        );

        // Check if error is retryable
        if (error.isRetryable() && attempt < maxAttempts - 1) {
          lastError = error;
          attempt++;
          await this.sleep(RETRY_DELAY_MS * Math.pow(2, attempt - 1)); // Exponential backoff
          continue;
        }

        throw error;
      } catch (error) {
        clearTimeout(timeoutId);

        // Handle abort/timeout
        if (error instanceof DOMException && error.name === 'AbortError') {
          throw new TimeoutError(timeout);
        }

        // Handle network errors
        if (error instanceof TypeError && error.message.includes('fetch')) {
          const networkError = new NetworkError(
            'Network request failed. Please check your connection.',
            error,
          );

          // Retry on network errors
          if (attempt < maxAttempts - 1) {
            lastError = networkError;
            attempt++;
            await this.sleep(RETRY_DELAY_MS * Math.pow(2, attempt - 1));
            continue;
          }

          throw networkError;
        }

        // Re-throw ApiError and other known errors
        if (error instanceof ApiError || error instanceof TimeoutError) {
          throw error;
        }

        // Wrap unknown errors
        throw new NetworkError(
          error instanceof Error ? error.message : 'An unexpected error occurred',
          error instanceof Error ? error : undefined,
        );
      }
    }

    // This shouldn't happen, but just in case
    throw lastError || new Error('Request failed after all retries');
  }

  /**
   * GET request
   */
  async get<T>(
    endpoint: string,
    params?: QueryParams,
    config?: Omit<RequestConfig, 'method' | 'params' | 'body'>,
  ): Promise<T> {
    return this.request<T>(endpoint, { ...config, method: 'GET', params });
  }

  /**
   * POST request
   */
  async post<T>(
    endpoint: string,
    data?: unknown,
    config?: Omit<RequestConfig, 'method' | 'body'>,
  ): Promise<T> {
    return this.request<T>(endpoint, {
      ...config,
      method: 'POST',
      body: data ? JSON.stringify(data) : undefined,
    });
  }

  /**
   * PUT request
   */
  async put<T>(
    endpoint: string,
    data?: unknown,
    config?: Omit<RequestConfig, 'method' | 'body'>,
  ): Promise<T> {
    return this.request<T>(endpoint, {
      ...config,
      method: 'PUT',
      body: data ? JSON.stringify(data) : undefined,
    });
  }

  /**
   * PATCH request
   */
  async patch<T>(
    endpoint: string,
    data?: unknown,
    config?: Omit<RequestConfig, 'method' | 'body'>,
  ): Promise<T> {
    return this.request<T>(endpoint, {
      ...config,
      method: 'PATCH',
      body: data ? JSON.stringify(data) : undefined,
    });
  }

  /**
   * DELETE request
   */
  async delete<T>(endpoint: string, config?: Omit<RequestConfig, 'method' | 'body'>): Promise<T> {
    return this.request<T>(endpoint, { ...config, method: 'DELETE' });
  }

  /**
   * File upload with multipart/form-data
   * Includes token refresh support for 401 responses
   */
  async upload<T>(
    endpoint: string,
    file: File,
    additionalData?: Record<string, string>,
    options?: { timeout?: number; onProgress?: (progress: number) => void },
  ): Promise<T> {
    const { timeout = 120000 } = options || {}; // 2 minute default for uploads

    const formData = new FormData();
    formData.append('file', file);
    if (additionalData) {
      Object.entries(additionalData).forEach(([key, value]) => {
        formData.append(key, value);
      });
    }

    const makeRequest = async (): Promise<Response> => {
      const accessToken = this.getAccessToken();
      const headers: Record<string, string> = {};
      if (accessToken) {
        headers['Authorization'] = `Bearer ${accessToken}`;
      }

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), timeout);

      try {
        const response = await fetch(`${this.baseUrl}${endpoint}`, {
          method: 'POST',
          headers,
          body: formData,
          signal: controller.signal,
        });

        clearTimeout(timeoutId);
        return response;
      } catch (error) {
        clearTimeout(timeoutId);
        if (error instanceof DOMException && error.name === 'AbortError') {
          throw new TimeoutError(timeout);
        }
        throw error;
      }
    };

    let response = await makeRequest();

    // Handle token refresh on 401
    if (response.status === 401 && this.getAccessToken()) {
      const refreshed = await this.refreshAccessToken();
      if (refreshed) {
        // Retry upload with new token
        response = await makeRequest();
      } else {
        this.redirectToLogin();
        throw new ApiError(401, 'Session expired. Please log in again.');
      }
    }

    if (!response.ok) {
      const errorData = await this.parseErrorResponse(response);
      throw new ApiError(
        response.status,
        errorData.message || 'Upload failed',
        errorData.error,
        errorData.details,
      );
    }

    // Handle 204 No Content
    if (response.status === 204) {
      return undefined as T;
    }

    return response.json();
  }

  /**
   * Download a file from the API
   */
  async download(endpoint: string, filename?: string): Promise<Blob> {
    const url = this.buildUrl(endpoint);
    const accessToken = this.getAccessToken();
    const headers: Record<string, string> = {};
    if (accessToken) {
      headers['Authorization'] = `Bearer ${accessToken}`;
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 120000); // 2 minutes for downloads

    try {
      let response = await fetch(url, {
        method: 'GET',
        headers,
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      // Handle token refresh on 401
      if (response.status === 401 && this.getAccessToken()) {
        const refreshed = await this.refreshAccessToken();
        if (refreshed) {
          headers['Authorization'] = `Bearer ${this.getAccessToken()}`;
          response = await fetch(url, {
            method: 'GET',
            headers,
          });
        } else {
          this.redirectToLogin();
          throw new ApiError(401, 'Session expired. Please log in again.');
        }
      }

      if (!response.ok) {
        const errorData = await this.parseErrorResponse(response);
        throw new ApiError(
          response.status,
          errorData.message || 'Download failed',
          errorData.error,
        );
      }

      const blob = await response.blob();

      // Trigger download if filename provided
      if (filename && typeof window !== 'undefined') {
        const downloadUrl = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = downloadUrl;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(downloadUrl);
      }

      return blob;
    } catch (error) {
      clearTimeout(timeoutId);
      if (error instanceof DOMException && error.name === 'AbortError') {
        throw new TimeoutError(120000);
      }
      throw error;
    }
  }
}

// Create and export the singleton API client instance
export const apiClient = new ApiClient(API_BASE_URL);

// Export configuration constants for testing/debugging
export const API_CONFIG = {
  baseUrl: API_BASE_URL,
  defaultTimeout: DEFAULT_TIMEOUT_MS,
  maxRetries: MAX_RETRIES,
  retryDelay: RETRY_DELAY_MS,
  retryableStatusCodes: RETRYABLE_STATUS_CODES,
} as const;

export default apiClient;
