import { Logger } from '@nestjs/common';

/**
 * Configuration options for retry behavior
 */
export interface RetryOptions {
  /** Maximum number of retry attempts (default: 3) */
  maxRetries?: number;
  /** Initial delay in milliseconds before first retry (default: 1000) */
  initialDelayMs?: number;
  /** Maximum delay in milliseconds between retries (default: 10000) */
  maxDelayMs?: number;
  /** Multiplier for exponential backoff (default: 2) */
  backoffMultiplier?: number;
  /** HTTP status codes that should trigger a retry (default: [408, 429, 500, 502, 503, 504]) */
  retryableStatusCodes?: number[];
  /** Optional logger instance for logging retry attempts */
  logger?: Logger;
  /** Operation name for logging (default: 'operation') */
  operationName?: string;
}

const DEFAULT_RETRY_OPTIONS: Required<Omit<RetryOptions, 'logger'>> & { logger?: Logger } = {
  maxRetries: 3,
  initialDelayMs: 1000,
  maxDelayMs: 10000,
  backoffMultiplier: 2,
  retryableStatusCodes: [408, 429, 500, 502, 503, 504],
  operationName: 'operation',
};

/**
 * Sleep for a specified number of milliseconds
 */
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Calculate delay with exponential backoff and jitter
 */
function calculateDelay(attempt: number, options: Required<Omit<RetryOptions, 'logger'>>): number {
  const exponentialDelay = options.initialDelayMs * Math.pow(options.backoffMultiplier, attempt);
  const cappedDelay = Math.min(exponentialDelay, options.maxDelayMs);
  // Add jitter (±25%) to prevent thundering herd
  const jitter = cappedDelay * 0.25 * (Math.random() * 2 - 1);
  return Math.floor(cappedDelay + jitter);
}

/**
 * Check if an error is retryable
 */
function isRetryableError(error: unknown, _retryableStatusCodes: number[]): boolean {
  // Network errors are retryable
  if (error instanceof TypeError && error.message.includes('fetch')) {
    return true;
  }

  // Timeout errors are retryable
  if (error instanceof Error && error.name === 'TimeoutError') {
    return true;
  }

  // AbortError from timeout is retryable
  if (error instanceof Error && error.name === 'AbortError') {
    return true;
  }

  return false;
}

/**
 * Check if an HTTP response status is retryable
 */
function isRetryableStatus(status: number, retryableStatusCodes: number[]): boolean {
  return retryableStatusCodes.includes(status);
}

/**
 * Execute a fetch request with retry logic and exponential backoff
 *
 * @example
 * ```typescript
 * const response = await fetchWithRetry(
 *   'https://api.example.com/data',
 *   { method: 'POST', body: JSON.stringify(data) },
 *   { maxRetries: 3, logger: this.logger, operationName: 'API call' }
 * );
 * ```
 */
export async function fetchWithRetry(
  url: string,
  init?: RequestInit,
  options?: RetryOptions,
): Promise<Response> {
  const opts = { ...DEFAULT_RETRY_OPTIONS, ...options };
  let lastError: Error | undefined;

  for (let attempt = 0; attempt <= opts.maxRetries; attempt++) {
    try {
      const response = await fetch(url, init);

      // If successful or non-retryable status, return immediately
      if (response.ok || !isRetryableStatus(response.status, opts.retryableStatusCodes)) {
        return response;
      }

      // Log retryable status
      if (attempt < opts.maxRetries) {
        const delay = calculateDelay(attempt, opts);
        opts.logger?.warn(
          `${opts.operationName} failed with status ${response.status}, retrying in ${delay}ms (attempt ${attempt + 1}/${opts.maxRetries})`,
        );
        await sleep(delay);
      } else {
        // Max retries reached, return the response anyway
        return response;
      }
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));

      // Check if error is retryable
      if (!isRetryableError(error, opts.retryableStatusCodes)) {
        throw error;
      }

      // Log and retry
      if (attempt < opts.maxRetries) {
        const delay = calculateDelay(attempt, opts);
        opts.logger?.warn(
          `${opts.operationName} failed with error: ${lastError.message}, retrying in ${delay}ms (attempt ${attempt + 1}/${opts.maxRetries})`,
        );
        await sleep(delay);
      }
    }
  }

  // Max retries exhausted
  throw lastError || new Error(`${opts.operationName} failed after ${opts.maxRetries} retries`);
}

/**
 * Execute an async function with retry logic and exponential backoff
 *
 * @example
 * ```typescript
 * const result = await withRetry(
 *   async () => {
 *     return await someAsyncOperation();
 *   },
 *   { maxRetries: 3, logger: this.logger, operationName: 'Database query' }
 * );
 * ```
 */
export async function withRetry<T>(
  fn: () => Promise<T>,
  options?: RetryOptions,
): Promise<T> {
  const opts = { ...DEFAULT_RETRY_OPTIONS, ...options };
  let lastError: Error | undefined;

  for (let attempt = 0; attempt <= opts.maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));

      // Log and retry
      if (attempt < opts.maxRetries) {
        const delay = calculateDelay(attempt, opts);
        opts.logger?.warn(
          `${opts.operationName} failed with error: ${lastError.message}, retrying in ${delay}ms (attempt ${attempt + 1}/${opts.maxRetries})`,
        );
        await sleep(delay);
      }
    }
  }

  // Max retries exhausted
  throw lastError || new Error(`${opts.operationName} failed after ${opts.maxRetries} retries`);
}
