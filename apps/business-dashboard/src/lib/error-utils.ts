/**
 * Error handling utilities for better user feedback
 */

// =============================================================================
// ERROR TYPES
// =============================================================================

export interface ApiError {
  status?: number;
  code?: string;
  message: string;
  details?: Record<string, unknown>;
}

// =============================================================================
// ERROR MESSAGE MAPPING
// =============================================================================

/**
 * Maps HTTP status codes to user-friendly messages
 */
const httpStatusMessages: Record<number, string> = {
  400: 'The request was invalid. Please check your input and try again.',
  401: 'You need to sign in to perform this action.',
  403: 'You don\'t have permission to perform this action.',
  404: 'The requested item could not be found.',
  408: 'The request timed out. Please try again.',
  409: 'This action conflicts with the current state. Please refresh and try again.',
  413: 'The file or data is too large. Please reduce the size and try again.',
  422: 'The data provided is invalid. Please check and try again.',
  429: 'Too many requests. Please wait a moment and try again.',
  500: 'Something went wrong on our end. Please try again later.',
  502: 'The server is temporarily unavailable. Please try again later.',
  503: 'The service is currently unavailable. Please try again later.',
  504: 'The request timed out. Please try again.',
};

/**
 * Maps error codes to user-friendly messages
 */
const errorCodeMessages: Record<string, string> = {
  // Authentication
  INVALID_CREDENTIALS: 'Invalid email or password.',
  SESSION_EXPIRED: 'Your session has expired. Please sign in again.',
  ACCOUNT_LOCKED: 'Your account has been locked. Please contact support.',
  EMAIL_NOT_VERIFIED: 'Please verify your email address before continuing.',
  MFA_REQUIRED: 'Two-factor authentication is required.',
  MFA_INVALID: 'Invalid verification code. Please try again.',

  // Validation
  VALIDATION_ERROR: 'Please check your input and try again.',
  REQUIRED_FIELD: 'This field is required.',
  INVALID_EMAIL: 'Please enter a valid email address.',
  INVALID_PHONE: 'Please enter a valid phone number.',
  INVALID_DATE: 'Please enter a valid date.',
  PASSWORD_TOO_WEAK: 'Password must be at least 8 characters with uppercase, lowercase, number, and special character.',

  // Resources
  NOT_FOUND: 'The requested item could not be found.',
  ALREADY_EXISTS: 'An item with this information already exists.',
  CANNOT_DELETE: 'This item cannot be deleted because it\'s being used elsewhere.',
  LIMIT_REACHED: 'You\'ve reached the limit for this feature. Please upgrade your plan.',

  // Appointments
  SLOT_NOT_AVAILABLE: 'This time slot is no longer available. Please choose another time.',
  APPOINTMENT_OVERLAP: 'This time conflicts with an existing appointment.',
  PAST_DATE: 'Cannot schedule an appointment in the past.',
  OUTSIDE_HOURS: 'This time is outside of business hours.',

  // Leads
  LEAD_ALREADY_CONVERTED: 'This lead has already been converted to a customer.',
  LEAD_ALREADY_ASSIGNED: 'This lead is already assigned to another team member.',

  // Integrations
  INTEGRATION_AUTH_FAILED: 'Failed to connect. Please check your credentials and try again.',
  INTEGRATION_SYNC_FAILED: 'Failed to sync data. Please try again later.',
  WEBHOOK_DELIVERY_FAILED: 'Failed to deliver webhook. Please check the endpoint URL.',

  // Network
  NETWORK_ERROR: 'Unable to connect. Please check your internet connection.',
  TIMEOUT: 'The request took too long. Please try again.',

  // General
  UNKNOWN_ERROR: 'Something went wrong. Please try again.',
};

// =============================================================================
// ERROR PARSING
// =============================================================================

/**
 * Parses an error and returns a user-friendly message
 */
export function getErrorMessage(error: unknown): string {
  // Handle null/undefined
  if (!error) {
    return errorCodeMessages.UNKNOWN_ERROR;
  }

  // Handle string errors
  if (typeof error === 'string') {
    return error;
  }

  // Handle Error objects
  if (error instanceof Error) {
    // Check if it's a network error
    if (error.name === 'TypeError' && error.message.includes('fetch')) {
      return errorCodeMessages.NETWORK_ERROR;
    }

    // Check if it's an abort error (timeout)
    if (error.name === 'AbortError') {
      return errorCodeMessages.TIMEOUT;
    }

    // Check for specific error codes in the message
    for (const [code, message] of Object.entries(errorCodeMessages)) {
      if (error.message.includes(code)) {
        return message;
      }
    }

    // Return the error message if it seems user-friendly (not a stack trace)
    if (!error.message.includes('at ') && error.message.length < 200) {
      return error.message;
    }
  }

  // Handle API response errors
  if (typeof error === 'object' && error !== null) {
    const apiError = error as Partial<ApiError>;

    // Check for error code
    if (apiError.code && errorCodeMessages[apiError.code]) {
      return errorCodeMessages[apiError.code];
    }

    // Check for HTTP status
    if (apiError.status && httpStatusMessages[apiError.status]) {
      return httpStatusMessages[apiError.status];
    }

    // Use the message if available
    if (apiError.message && typeof apiError.message === 'string') {
      return apiError.message;
    }

    // Check for nested error
    if ('error' in apiError && typeof apiError.error === 'object') {
      const nestedError = apiError.error as Partial<ApiError>;
      if (nestedError.message) {
        return nestedError.message;
      }
    }
  }

  return errorCodeMessages.UNKNOWN_ERROR;
}

/**
 * Gets an error message with context (e.g., "Failed to create appointment: ...")
 */
export function getContextualErrorMessage(error: unknown, action: string): string {
  const baseMessage = getErrorMessage(error);
  return `Failed to ${action}: ${baseMessage}`;
}

// =============================================================================
// ACTION-SPECIFIC ERROR MESSAGES
// =============================================================================

/**
 * Gets specific error message for appointment actions
 */
export function getAppointmentErrorMessage(error: unknown, action: 'create' | 'update' | 'delete' | 'confirm' | 'cancel'): string {
  const baseMessage = getErrorMessage(error);

  const actionMessages: Record<string, string> = {
    create: 'Failed to create appointment',
    update: 'Failed to update appointment',
    delete: 'Failed to delete appointment',
    confirm: 'Failed to confirm appointment',
    cancel: 'Failed to cancel appointment',
  };

  return `${actionMessages[action]}: ${baseMessage}`;
}

/**
 * Gets specific error message for customer actions
 */
export function getCustomerErrorMessage(error: unknown, action: 'create' | 'update' | 'delete'): string {
  const baseMessage = getErrorMessage(error);

  const actionMessages: Record<string, string> = {
    create: 'Failed to add customer',
    update: 'Failed to update customer',
    delete: 'Failed to delete customer',
  };

  return `${actionMessages[action]}: ${baseMessage}`;
}

/**
 * Gets specific error message for lead actions
 */
export function getLeadErrorMessage(error: unknown, action: 'create' | 'update' | 'delete' | 'convert' | 'move'): string {
  const baseMessage = getErrorMessage(error);

  const actionMessages: Record<string, string> = {
    create: 'Failed to add lead',
    update: 'Failed to update lead',
    delete: 'Failed to delete lead',
    convert: 'Failed to convert lead',
    move: 'Failed to move lead',
  };

  return `${actionMessages[action]}: ${baseMessage}`;
}

/**
 * Gets specific error message for integration actions
 */
export function getIntegrationErrorMessage(error: unknown, action: 'connect' | 'disconnect' | 'sync'): string {
  const baseMessage = getErrorMessage(error);

  const actionMessages: Record<string, string> = {
    connect: 'Failed to connect integration',
    disconnect: 'Failed to disconnect integration',
    sync: 'Failed to sync data',
  };

  return `${actionMessages[action]}: ${baseMessage}`;
}

// =============================================================================
// RETRY LOGIC
// =============================================================================

export interface RetryConfig {
  maxRetries?: number;
  baseDelay?: number;
  maxDelay?: number;
  backoffFactor?: number;
}

/**
 * Determines if an error is retryable
 */
export function isRetryableError(error: unknown): boolean {
  if (error instanceof Error) {
    // Network errors are retryable
    if (error.name === 'TypeError' && error.message.includes('fetch')) {
      return true;
    }
    // Timeout errors are retryable
    if (error.name === 'AbortError') {
      return true;
    }
  }

  if (typeof error === 'object' && error !== null) {
    const apiError = error as Partial<ApiError>;
    // Server errors are often retryable
    if (apiError.status && apiError.status >= 500) {
      return true;
    }
    // Rate limiting should be retried
    if (apiError.status === 429) {
      return true;
    }
  }

  return false;
}

/**
 * Calculates delay for retry with exponential backoff
 */
export function calculateRetryDelay(attempt: number, config: RetryConfig = {}): number {
  const { baseDelay = 1000, maxDelay = 30000, backoffFactor = 2 } = config;
  const delay = Math.min(baseDelay * Math.pow(backoffFactor, attempt), maxDelay);
  // Add some jitter
  const jitter = delay * 0.2 * Math.random();
  return Math.round(delay + jitter);
}

/**
 * Wraps an async function with retry logic
 */
export async function withRetry<T>(
  fn: () => Promise<T>,
  config: RetryConfig = {}
): Promise<T> {
  const { maxRetries = 3 } = config;
  let lastError: unknown;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;

      if (!isRetryableError(error) || attempt === maxRetries) {
        throw error;
      }

      const delay = calculateRetryDelay(attempt, config);
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }

  throw lastError;
}
