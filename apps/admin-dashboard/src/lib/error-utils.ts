/**
 * Error handling utilities for admin dashboard
 */

export interface ApiError {
  status?: number;
  code?: string;
  message: string;
  details?: Record<string, unknown>;
}

const httpStatusMessages: Record<number, string> = {
  400: 'The request was invalid. Please check your input and try again.',
  401: 'You need to sign in to perform this action.',
  403: 'You don\'t have permission to perform this action.',
  404: 'The requested item could not be found.',
  409: 'This action conflicts with the current state. Please refresh and try again.',
  422: 'The data provided is invalid. Please check and try again.',
  429: 'Too many requests. Please wait a moment and try again.',
  500: 'Something went wrong on our end. Please try again later.',
  502: 'The server is temporarily unavailable. Please try again later.',
  503: 'The service is currently unavailable. Please try again later.',
};

const errorCodeMessages: Record<string, string> = {
  NETWORK_ERROR: 'Unable to connect. Please check your internet connection.',
  TIMEOUT: 'The request took too long. Please try again.',
  UNKNOWN_ERROR: 'Something went wrong. Please try again.',
};

/**
 * Parses an error and returns a user-friendly message
 */
export function getErrorMessage(error: unknown): string {
  if (!error) {
    return errorCodeMessages.UNKNOWN_ERROR;
  }

  if (typeof error === 'string') {
    return error;
  }

  if (error instanceof Error) {
    if (error.name === 'TypeError' && error.message.includes('fetch')) {
      return errorCodeMessages.NETWORK_ERROR;
    }
    if (error.name === 'AbortError') {
      return errorCodeMessages.TIMEOUT;
    }
    if (!error.message.includes('at ') && error.message.length < 200) {
      return error.message;
    }
  }

  if (typeof error === 'object' && error !== null) {
    const apiError = error as Partial<ApiError>;

    if (apiError.code && errorCodeMessages[apiError.code]) {
      return errorCodeMessages[apiError.code];
    }

    if (apiError.status && httpStatusMessages[apiError.status]) {
      return httpStatusMessages[apiError.status];
    }

    if (apiError.message && typeof apiError.message === 'string') {
      return apiError.message;
    }
  }

  return errorCodeMessages.UNKNOWN_ERROR;
}

/**
 * Gets an error message for tenant actions
 */
export function getTenantErrorMessage(error: unknown, action: 'suspend' | 'activate' | 'load'): string {
  const baseMessage = getErrorMessage(error);
  const actionMessages: Record<string, string> = {
    suspend: 'Failed to suspend tenant',
    activate: 'Failed to activate tenant',
    load: 'Failed to load tenants',
  };
  return `${actionMessages[action]}: ${baseMessage}`;
}

/**
 * Gets an error message for user actions
 */
export function getUserErrorMessage(
  error: unknown,
  action: 'activate' | 'deactivate' | 'load' | 'create' | 'update',
): string {
  const baseMessage = getErrorMessage(error);
  const actionMessages: Record<string, string> = {
    activate: 'Failed to activate user',
    deactivate: 'Failed to deactivate user',
    load: 'Failed to load users',
    create: 'Failed to create user',
    update: 'Failed to update user',
  };
  return `${actionMessages[action]}: ${baseMessage}`;
}
