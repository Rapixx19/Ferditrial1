/**
 * Tests for the VECTERAI API Client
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

// We need to import from the module, but the module creates a singleton
// at import time. We'll test by creating a fresh client via the class.
// First, let's mock fetch globally.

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

// Helper to create a mock Response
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
  // Import error classes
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
    // Retryable status codes: 408, 429, 500, 502, 503, 504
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

describe('apiClient', () => {
  let apiClient: typeof import('../client').apiClient;
  let ApiError: typeof import('../client').ApiError;

  beforeEach(async () => {
    // Re-import to get fresh references
    const mod = await import('../client');
    apiClient = mod.apiClient;
    ApiError = mod.ApiError;
    // Clear any stored token
    apiClient.setAccessToken(null);
  });

  describe('token management', () => {
    it('stores and retrieves access token', () => {
      expect(apiClient.getAccessToken()).toBeNull();
      expect(apiClient.isAuthenticated()).toBe(false);

      apiClient.setAccessToken('test-token');
      expect(apiClient.getAccessToken()).toBe('test-token');
      expect(apiClient.isAuthenticated()).toBe(true);

      apiClient.setAccessToken(null);
      expect(apiClient.getAccessToken()).toBeNull();
      expect(apiClient.isAuthenticated()).toBe(false);
    });
  });

  describe('GET requests', () => {
    it('makes a GET request and returns JSON data', async () => {
      const mockData = { id: 1, name: 'Test' };
      (global.fetch as jest.Mock).mockResolvedValue(createMockResponse(mockData));

      const result = await apiClient.get('/api/test');

      expect(result).toEqual(mockData);
      expect(global.fetch).toHaveBeenCalledTimes(1);
      const [url, options] = (global.fetch as jest.Mock).mock.calls[0];
      expect(url).toContain('/api/test');
      expect(options.method).toBeUndefined(); // GET is default, passed via request config
    });

    it('appends query parameters to URL', async () => {
      (global.fetch as jest.Mock).mockResolvedValue(
        createMockResponse({ data: [] })
      );

      await apiClient.get('/api/items', { page: 1, limit: 10, search: 'test' });

      const [url] = (global.fetch as jest.Mock).mock.calls[0];
      expect(url).toContain('page=1');
      expect(url).toContain('limit=10');
      expect(url).toContain('search=test');
    });

    it('handles array query parameters', async () => {
      (global.fetch as jest.Mock).mockResolvedValue(
        createMockResponse({ data: [] })
      );

      await apiClient.get('/api/items', { tags: ['a', 'b', 'c'] });

      const [url] = (global.fetch as jest.Mock).mock.calls[0];
      expect(url).toContain('tags=a');
      expect(url).toContain('tags=b');
      expect(url).toContain('tags=c');
    });

    it('skips undefined query parameters', async () => {
      (global.fetch as jest.Mock).mockResolvedValue(
        createMockResponse({ data: [] })
      );

      await apiClient.get('/api/items', { page: 1, search: undefined });

      const [url] = (global.fetch as jest.Mock).mock.calls[0];
      expect(url).toContain('page=1');
      expect(url).not.toContain('search');
    });
  });

  describe('POST requests', () => {
    it('sends POST request with JSON body', async () => {
      const responseData = { id: '123', name: 'Created' };
      (global.fetch as jest.Mock).mockResolvedValue(createMockResponse(responseData));

      const result = await apiClient.post('/api/items', { name: 'Test' });

      expect(result).toEqual(responseData);
      const [, options] = (global.fetch as jest.Mock).mock.calls[0];
      expect(options.method).toBe('POST');
      expect(options.body).toBe(JSON.stringify({ name: 'Test' }));
    });
  });

  describe('PUT requests', () => {
    it('sends PUT request with JSON body', async () => {
      (global.fetch as jest.Mock).mockResolvedValue(
        createMockResponse({ id: '123', name: 'Updated' })
      );

      await apiClient.put('/api/items/123', { name: 'Updated' });

      const [, options] = (global.fetch as jest.Mock).mock.calls[0];
      expect(options.method).toBe('PUT');
      expect(options.body).toBe(JSON.stringify({ name: 'Updated' }));
    });
  });

  describe('DELETE requests', () => {
    it('sends DELETE request', async () => {
      (global.fetch as jest.Mock).mockResolvedValue(
        createMockResponse(undefined, { status: 204 })
      );

      await apiClient.delete('/api/items/123');

      const [, options] = (global.fetch as jest.Mock).mock.calls[0];
      expect(options.method).toBe('DELETE');
    });
  });

  describe('authentication headers', () => {
    it('includes Authorization header when token is set', async () => {
      apiClient.setAccessToken('my-token');
      (global.fetch as jest.Mock).mockResolvedValue(createMockResponse({ ok: true }));

      await apiClient.get('/api/protected');

      const [, options] = (global.fetch as jest.Mock).mock.calls[0];
      expect(options.headers['Authorization']).toBe('Bearer my-token');
    });

    it('does not include Authorization header when no token', async () => {
      apiClient.setAccessToken(null);
      (global.fetch as jest.Mock).mockResolvedValue(createMockResponse({ ok: true }));

      await apiClient.get('/api/public');

      const [, options] = (global.fetch as jest.Mock).mock.calls[0];
      expect(options.headers['Authorization']).toBeUndefined();
    });
  });

  describe('error handling', () => {
    it('throws ApiError on non-2xx JSON response', async () => {
      (global.fetch as jest.Mock).mockResolvedValue(
        createMockResponse(
          { message: 'Validation failed', error: 'Bad Request' },
          { status: 400 }
        )
      );

      await expect(
        apiClient.post('/api/items', { invalid: true })
      ).rejects.toThrow(ApiError);

      try {
        await apiClient.post('/api/items', { invalid: true });
      } catch (e) {
        expect(e).toBeInstanceOf(ApiError);
        const apiError = e as InstanceType<typeof ApiError>;
        expect(apiError.statusCode).toBe(400);
        expect(apiError.message).toBe('Validation failed');
      }
    });

    it('handles non-JSON error responses', async () => {
      (global.fetch as jest.Mock).mockResolvedValue(
        createMockResponse('Internal Server Error', {
          status: 500,
          headers: { 'content-type': 'text/plain' },
        })
      );

      await expect(
        apiClient.post('/api/items', {})
      ).rejects.toThrow(ApiError);
    });

    it('handles 204 No Content response', async () => {
      (global.fetch as jest.Mock).mockResolvedValue(
        createMockResponse(undefined, { status: 204 })
      );

      const result = await apiClient.delete('/api/items/123');

      expect(result).toBeUndefined();
    });
  });

  describe('retry logic', () => {
    it('retries GET requests on 503 status', async () => {
      // First call fails with 503, second succeeds
      (global.fetch as jest.Mock)
        .mockResolvedValueOnce(
          createMockResponse({ message: 'Service Unavailable' }, { status: 503 })
        )
        .mockResolvedValueOnce(createMockResponse({ data: 'success' }));

      const resultPromise = apiClient.get('/api/test');

      // Advance timers to allow retry delay
      await jest.advanceTimersByTimeAsync(2000);

      const result = await resultPromise;
      expect(result).toEqual({ data: 'success' });
      expect(global.fetch).toHaveBeenCalledTimes(2);
    });

    it('does not retry POST requests by default', async () => {
      (global.fetch as jest.Mock).mockResolvedValue(
        createMockResponse({ message: 'Service Unavailable' }, { status: 503 })
      );

      await expect(
        apiClient.post('/api/items', { name: 'test' })
      ).rejects.toThrow(ApiError);

      // POST should not retry by default
      expect(global.fetch).toHaveBeenCalledTimes(1);
    });

    it('does not retry on non-retryable status codes', async () => {
      (global.fetch as jest.Mock).mockResolvedValue(
        createMockResponse({ message: 'Not Found' }, { status: 404 })
      );

      await expect(apiClient.get('/api/missing')).rejects.toThrow(ApiError);

      // 404 is not retryable, so only 1 attempt
      expect(global.fetch).toHaveBeenCalledTimes(1);
    });
  });

  describe('timeout handling', () => {
    it('throws TimeoutError when request takes too long', async () => {
      // Mock fetch to never resolve (simulate timeout)
      (global.fetch as jest.Mock).mockImplementation(
        (_url: string, options: { signal: AbortSignal }) => {
          return new Promise((resolve, reject) => {
            options.signal.addEventListener('abort', () => {
              reject(new DOMException('The operation was aborted', 'AbortError'));
            });
          });
        }
      );

      const promise = apiClient.request('/api/slow', { timeout: 5000, retries: 0 });

      // Advance past the timeout
      await jest.advanceTimersByTimeAsync(6000);

      const { TimeoutError } = await import('../client');
      await expect(promise).rejects.toThrow(TimeoutError);
    });
  });

  describe('token refresh on 401', () => {
    it('attempts token refresh on 401 response', async () => {
      apiClient.setAccessToken('expired-token');

      // First call returns 401
      (global.fetch as jest.Mock)
        .mockResolvedValueOnce(
          createMockResponse({ message: 'Unauthorized' }, { status: 401 })
        )
        // Refresh token call succeeds
        .mockResolvedValueOnce(
          createMockResponse({ accessToken: 'new-token' })
        )
        // Retry with new token succeeds
        .mockResolvedValueOnce(createMockResponse({ data: 'protected-data' }));

      const result = await apiClient.get('/api/protected');

      expect(result).toEqual({ data: 'protected-data' });
      // 3 calls: original, refresh, retry
      expect(global.fetch).toHaveBeenCalledTimes(3);
    });
  });
});
