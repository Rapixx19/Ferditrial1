/**
 * Tests for the Admin Dashboard API Client
 *
 * Tests cover:
 * - Basic request methods (GET, POST, PUT, PATCH, DELETE)
 * - Timeout handling
 * - Retry logic for transient failures
 * - Error parsing (JSON and non-JSON)
 * - Token management
 * - 401 handling and token refresh
 * - Query parameter building
 */

const originalFetch = global.fetch;

beforeEach(() => {
  jest.useFakeTimers({ advanceTimers: true });
  global.fetch = jest.fn();
});

afterEach(() => {
  jest.useRealTimers();
  global.fetch = originalFetch;
  jest.restoreAllMocks();
});

function createMockResponse(
  body: unknown,
  options: { status?: number; headers?: Record<string, string> } = {}
): Response {
  const { status = 200, headers = { 'content-type': 'application/json' } } = options;
  const responseHeaders = new Headers(headers);
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: responseHeaders,
    json: jest.fn().mockResolvedValue(body),
    text: jest.fn().mockResolvedValue(typeof body === 'string' ? body : JSON.stringify(body)),
    blob: jest.fn().mockResolvedValue(new Blob()),
  } as unknown as Response;
}

describe('ApiError', () => {
  let ApiError: typeof import('../client').ApiError;
  let NetworkError: typeof import('../client').NetworkError;
  let TimeoutError: typeof import('../client').TimeoutError;

  beforeAll(async () => {
    const mod = await import('../client');
    ApiError = mod.ApiError;
    NetworkError = mod.NetworkError;
    TimeoutError = mod.TimeoutError;
  });

  it('creates an ApiError with correct properties', () => {
    const error = new ApiError(404, 'Not found', 'NOT_FOUND', { field: 'id' });
    expect(error.statusCode).toBe(404);
    expect(error.message).toBe('Not found');
    expect(error.error).toBe('NOT_FOUND');
    expect(error.details).toEqual({ field: 'id' });
    expect(error.name).toBe('ApiError');
  });

  it('identifies client errors (4xx)', () => {
    const error = new ApiError(422, 'Validation error');
    expect(error.isClientError()).toBe(true);
    expect(error.isServerError()).toBe(false);
  });

  it('identifies server errors (5xx)', () => {
    const error = new ApiError(500, 'Internal server error');
    expect(error.isClientError()).toBe(false);
    expect(error.isServerError()).toBe(true);
  });

  it('identifies retryable errors', () => {
    expect(new ApiError(408, 'Timeout').isRetryable()).toBe(true);
    expect(new ApiError(429, 'Rate limited').isRetryable()).toBe(true);
    expect(new ApiError(500, 'Server error').isRetryable()).toBe(true);
    expect(new ApiError(502, 'Bad gateway').isRetryable()).toBe(true);
    expect(new ApiError(503, 'Unavailable').isRetryable()).toBe(true);
    expect(new ApiError(504, 'Gateway timeout').isRetryable()).toBe(true);
    expect(new ApiError(404, 'Not found').isRetryable()).toBe(false);
    expect(new ApiError(401, 'Unauthorized').isRetryable()).toBe(false);
  });

  it('creates a NetworkError', () => {
    const original = new TypeError('fetch failed');
    const error = new NetworkError('Network request failed', original);
    expect(error.name).toBe('NetworkError');
    expect(error.message).toBe('Network request failed');
    expect(error.originalError).toBe(original);
  });

  it('creates a TimeoutError', () => {
    const error = new TimeoutError(30000);
    expect(error.name).toBe('TimeoutError');
    expect(error.timeoutMs).toBe(30000);
    expect(error.message).toBe('Request timed out after 30000ms');
  });
});

describe('adminApiClient', () => {
  let apiClient: typeof import('../client').apiClient;
  let ApiError: typeof import('../client').ApiError;

  beforeEach(async () => {
    const mod = await import('../client');
    apiClient = mod.apiClient;
    ApiError = mod.ApiError;
    apiClient.setAccessToken(null);
  });

  describe('token management', () => {
    it('stores and retrieves access token', () => {
      expect(apiClient.getAccessToken()).toBeNull();
      expect(apiClient.isAuthenticated()).toBe(false);

      apiClient.setAccessToken('admin-token');
      expect(apiClient.getAccessToken()).toBe('admin-token');
      expect(apiClient.isAuthenticated()).toBe(true);

      apiClient.setAccessToken(null);
      expect(apiClient.getAccessToken()).toBeNull();
      expect(apiClient.isAuthenticated()).toBe(false);
    });
  });

  describe('GET requests', () => {
    it('makes a GET request and returns JSON data', async () => {
      const mockData = { tenants: [], total: 0 };
      (global.fetch as jest.Mock).mockResolvedValue(createMockResponse(mockData));

      const result = await apiClient.get('/api/v1/admin/tenants');

      expect(result).toEqual(mockData);
      expect(global.fetch).toHaveBeenCalledTimes(1);
    });

    it('appends query parameters to URL', async () => {
      (global.fetch as jest.Mock).mockResolvedValue(
        createMockResponse({ data: [] })
      );

      await apiClient.get('/api/v1/admin/tenants', { page: 1, limit: 25, active: true });

      const [url] = (global.fetch as jest.Mock).mock.calls[0];
      expect(url).toContain('page=1');
      expect(url).toContain('limit=25');
      expect(url).toContain('active=true');
    });

    it('handles array query parameters', async () => {
      (global.fetch as jest.Mock).mockResolvedValue(
        createMockResponse({ data: [] })
      );

      await apiClient.get('/api/v1/admin/users', { roles: ['platform_admin', 'business_owner'] });

      const [url] = (global.fetch as jest.Mock).mock.calls[0];
      expect(url).toContain('roles=platform_admin');
      expect(url).toContain('roles=business_owner');
    });
  });

  describe('POST requests', () => {
    it('sends POST request with JSON body', async () => {
      const responseData = { id: 'tenant-123', name: 'New Tenant' };
      (global.fetch as jest.Mock).mockResolvedValue(createMockResponse(responseData));

      const result = await apiClient.post('/api/v1/admin/tenants', { name: 'New Tenant' });

      expect(result).toEqual(responseData);
      const [, options] = (global.fetch as jest.Mock).mock.calls[0];
      expect(options.method).toBe('POST');
      expect(options.body).toBe(JSON.stringify({ name: 'New Tenant' }));
    });
  });

  describe('PUT requests', () => {
    it('sends PUT request with JSON body', async () => {
      (global.fetch as jest.Mock).mockResolvedValue(
        createMockResponse({ id: 'tenant-123', name: 'Updated Tenant' })
      );

      await apiClient.put('/api/v1/admin/tenants/tenant-123', { name: 'Updated Tenant' });

      const [, options] = (global.fetch as jest.Mock).mock.calls[0];
      expect(options.method).toBe('PUT');
    });
  });

  describe('DELETE requests', () => {
    it('sends DELETE request', async () => {
      (global.fetch as jest.Mock).mockResolvedValue(
        createMockResponse(undefined, { status: 204 })
      );

      await apiClient.delete('/api/v1/admin/tenants/tenant-123');

      const [, options] = (global.fetch as jest.Mock).mock.calls[0];
      expect(options.method).toBe('DELETE');
    });
  });

  describe('authentication headers', () => {
    it('includes Authorization header when token is set', async () => {
      apiClient.setAccessToken('admin-secret-token');
      (global.fetch as jest.Mock).mockResolvedValue(createMockResponse({ ok: true }));

      await apiClient.get('/api/v1/admin/dashboard');

      const [, options] = (global.fetch as jest.Mock).mock.calls[0];
      expect(options.headers['Authorization']).toBe('Bearer admin-secret-token');
    });

    it('does not include Authorization header without token', async () => {
      apiClient.setAccessToken(null);
      (global.fetch as jest.Mock).mockResolvedValue(createMockResponse({ ok: true }));

      await apiClient.get('/api/health');

      const [, options] = (global.fetch as jest.Mock).mock.calls[0];
      expect(options.headers['Authorization']).toBeUndefined();
    });
  });

  describe('error handling', () => {
    it('throws ApiError on non-2xx JSON response', async () => {
      (global.fetch as jest.Mock).mockResolvedValue(
        createMockResponse(
          { message: 'Forbidden', error: 'Access denied' },
          { status: 403 }
        )
      );

      await expect(
        apiClient.get('/api/v1/admin/restricted')
      ).rejects.toThrow(ApiError);

      try {
        await apiClient.get('/api/v1/admin/restricted');
      } catch (e) {
        expect(e).toBeInstanceOf(ApiError);
        const apiError = e as InstanceType<typeof ApiError>;
        expect(apiError.statusCode).toBe(403);
        expect(apiError.message).toBe('Forbidden');
      }
    });

    it('handles non-JSON error responses', async () => {
      (global.fetch as jest.Mock).mockResolvedValue(
        createMockResponse('Bad Gateway', {
          status: 502,
          headers: { 'content-type': 'text/plain' },
        })
      );

      await expect(
        apiClient.get('/api/v1/admin/dashboard')
      ).rejects.toThrow(ApiError);
    });

    it('handles 204 No Content response', async () => {
      (global.fetch as jest.Mock).mockResolvedValue(
        createMockResponse(undefined, { status: 204 })
      );

      const result = await apiClient.delete('/api/v1/admin/tenants/123');
      expect(result).toBeUndefined();
    });
  });

  describe('retry logic', () => {
    it('retries GET requests on 503 status', async () => {
      (global.fetch as jest.Mock)
        .mockResolvedValueOnce(
          createMockResponse({ message: 'Service Unavailable' }, { status: 503 })
        )
        .mockResolvedValueOnce(createMockResponse({ data: 'recovered' }));

      const resultPromise = apiClient.get('/api/v1/admin/tenants');

      await jest.advanceTimersByTimeAsync(2000);

      const result = await resultPromise;
      expect(result).toEqual({ data: 'recovered' });
      expect(global.fetch).toHaveBeenCalledTimes(2);
    });

    it('does not retry POST requests by default', async () => {
      (global.fetch as jest.Mock).mockResolvedValue(
        createMockResponse({ message: 'Service Unavailable' }, { status: 503 })
      );

      await expect(
        apiClient.post('/api/v1/admin/tenants', { name: 'test' })
      ).rejects.toThrow(ApiError);

      expect(global.fetch).toHaveBeenCalledTimes(1);
    });

    it('does not retry non-retryable status codes', async () => {
      (global.fetch as jest.Mock).mockResolvedValue(
        createMockResponse({ message: 'Not Found' }, { status: 404 })
      );

      await expect(apiClient.get('/api/v1/admin/missing')).rejects.toThrow(ApiError);
      expect(global.fetch).toHaveBeenCalledTimes(1);
    });
  });

  describe('timeout handling', () => {
    it('throws TimeoutError when request exceeds timeout', async () => {
      (global.fetch as jest.Mock).mockImplementation(
        (_url: string, options: { signal: AbortSignal }) => {
          return new Promise((resolve, reject) => {
            options.signal.addEventListener('abort', () => {
              reject(new DOMException('The operation was aborted', 'AbortError'));
            });
          });
        }
      );

      const promise = apiClient.request('/api/v1/admin/slow', { timeout: 5000, retries: 0 });

      await jest.advanceTimersByTimeAsync(6000);

      const { TimeoutError } = await import('../client');
      await expect(promise).rejects.toThrow(TimeoutError);
    });
  });

  describe('token refresh on 401', () => {
    it('attempts token refresh on 401 response', async () => {
      apiClient.setAccessToken('expired-admin-token');

      (global.fetch as jest.Mock)
        .mockResolvedValueOnce(
          createMockResponse({ message: 'Unauthorized' }, { status: 401 })
        )
        .mockResolvedValueOnce(
          createMockResponse({ accessToken: 'refreshed-admin-token' })
        )
        .mockResolvedValueOnce(
          createMockResponse({ tenants: [], total: 0 })
        );

      const result = await apiClient.get('/api/v1/admin/tenants');

      expect(result).toEqual({ tenants: [], total: 0 });
      expect(global.fetch).toHaveBeenCalledTimes(3);
    });

    it('does not attempt refresh when no token is set', async () => {
      apiClient.setAccessToken(null);

      (global.fetch as jest.Mock).mockResolvedValue(
        createMockResponse({ message: 'Unauthorized' }, { status: 401 })
      );

      await expect(
        apiClient.get('/api/v1/admin/protected')
      ).rejects.toThrow(ApiError);

      // Only 1 call - no refresh attempt
      expect(global.fetch).toHaveBeenCalledTimes(1);
    });
  });

  describe('API_CONFIG export', () => {
    it('exports configuration constants', async () => {
      const { API_CONFIG } = await import('../client');

      expect(API_CONFIG.defaultTimeout).toBe(30000);
      expect(API_CONFIG.maxRetries).toBe(3);
      expect(API_CONFIG.retryDelay).toBe(1000);
      expect(API_CONFIG.retryableStatusCodes).toEqual([408, 429, 500, 502, 503, 504]);
      expect(typeof API_CONFIG.baseUrl).toBe('string');
    });
  });
});
