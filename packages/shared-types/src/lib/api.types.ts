// =============================================================================
// PAGINATION & API RESPONSES
// =============================================================================

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages?: number;
}

export interface ApiError {
  statusCode: number;
  message: string;
  error?: string;
  timestamp?: string;
}

export interface BulkOperationResult {
  success: number;
  failed: number;
  errors: Array<{ id?: string; index?: number; error: string }>;
}

export interface PaginationParams {
  page?: number;
  limit?: number;
  [key: string]: string | number | boolean | string[] | undefined;
}
