/**
 * VECTERAI API - Unified Export
 * All API endpoints for easy import
 */

export {
  apiClient,
  ApiError,
  NetworkError,
  TimeoutError,
  API_CONFIG,
  type ParamValue,
  type QueryParams,
  type RequestConfig,
} from './client';
export { authApi } from './auth';
export { customersApi } from './customers';
export { appointmentsApi } from './appointments';
export { leadsApi, pipelinesApi } from './leads';
export { servicesApi } from './services';
export { staffApi } from './staff';
export { locationsApi } from './locations';
export { callsApi } from './calls';
export { messagesApi } from './messages';
export { interactionsApi, type InteractionFilters } from './interactions';
export { integrationsApi } from './integrations';
export { usageApi, type UsageStats, type PlanLimits, type PlanDetails, type SubscriptionTier } from './usage';
export { analyticsApi, type DateRangeParams } from './analytics';
export { segmentsApi } from './segments';
export {
  storageApi,
  type StorageObject,
  type UploadResult,
  type PresignedUrlResult,
} from './storage';
export {
  auditApi,
  type AuditLogEntry,
  type AuditLogFilters,
  type PaginatedAuditLogs,
} from './audit';
export {
  onboardingApi,
  type OnboardingStatus,
  type CompleteOnboardingRequest,
  type OnboardingCompleteResponse,
} from './onboarding';
export {
  knowledgeApi,
  type KnowledgeListParams,
  type UploadOptions,
} from './knowledge';
export {
  widgetApi,
  type WidgetInstallation,
  type UpdateWidgetInstallationRequest,
} from './widget';
