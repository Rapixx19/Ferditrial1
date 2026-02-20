/**
 * Hooks barrel export
 */

export { AuthProvider, useAuth, useRequireAuth, useTenantId, withAuth } from './use-auth';
export {
  useApi,
  usePaginatedApi,
  useInfiniteApi,
  useMutation,
  useDebounce,
  usePolling,
} from './use-api';
export { useToast, toast, dismissToast, dismissAllToasts, ToastContainer } from './use-toast';
export type { Toast, ToastType } from './use-toast';
export { useDashboard } from './use-dashboard';
export type { DateRangeOption, TrendData } from './use-dashboard';
export { useCalls, useCallDetail } from './use-calls';
export type {
  CallWithDetails,
  CallStatus,
  CallStatsData,
  CallsFilterState,
  TranscriptMessage,
} from './use-calls';
export { useMessages, useConversationDetail } from './use-messages';
export type {
  Conversation,
  ConversationCustomer,
  ConversationMessage,
  MessagesFilterState,
  MessagesStatsData,
  SendMessageInput,
} from './use-messages';
export { useLeads, useLeadDetail } from './use-leads';
export type {
  LeadWithDetails,
  LeadsFilterState,
  LeadsStatsData,
  StageWithStyle,
} from './use-leads';
export { useAppointments } from './use-appointments';
export type { AppointmentsFilterState, AppointmentStats } from './use-appointments';
export {
  useAppointmentOptions,
  useServices,
  useStaff,
  useCustomersForDropdown,
} from './use-appointment-options';
export { useSettings } from './use-settings';
export type {
  GeneralSettings,
  PreferencesSettings,
  NotificationSettings,
  AiSettings,
  TenantSettings,
} from './use-settings';
export { useSecurity } from './use-security';
export type {
  Session,
  LoginHistoryEntry,
  ApiKey,
  MfaStatus,
  ChangePasswordInput,
} from './use-security';
export { useUsage, planDisplayInfo } from './use-usage';
export type { Plan, FormattedUsage } from './use-usage';
export { useServicesManagement, useServiceDetail } from './use-services-management';
export type {
  ServiceWithDetails,
  ServicesFilterState,
  ServiceCategory,
  ServicesStatsData,
} from './use-services-management';
export { useLocationsManagement, useLocationDetail } from './use-locations-management';
export type {
  LocationWithDetails,
  LocationsFilterState,
  BusinessHours,
  DayHours,
  LocationsStatsData,
  CreateLocationData,
  UpdateLocationData,
} from './use-locations-management';
export { useCustomers, useCustomerDetail } from './use-customers';
export type { CustomerWithDetails, CustomersFilterState, CustomerStats } from './use-customers';
export { useStaffManagement, useStaffDetail } from './use-staff-management';
export type {
  StaffWithDetails,
  StaffFilterState,
  StaffRole,
  StaffStatus,
  WorkingHours,
  DaySchedule,
  StaffStatsData,
  CreateStaffData,
  UpdateStaffData,
  AvailabilityUpdateInput,
} from './use-staff-management';
export {
  useIntegrations,
  useCrmIntegrations,
  useCalendarIntegrations,
  useCommunicationIntegrations,
  useWebhooks,
  CRM_PROVIDERS,
  CALENDAR_PROVIDERS,
  WEBHOOK_EVENTS,
} from './use-integrations';
export type {
  IntegrationStatus,
  CrmProviderInfo,
  CrmCredentialField,
  CalendarProviderInfo,
  CalendarStatus,
  CommunicationIntegration,
  WebhookDeliveryLog,
  WebhookTestResult,
  WebhookEvent,
  CrmIntegration,
  CrmProvider,
  WebhookConfig,
  CalendarIntegration,
} from './use-integrations';
export {
  useRealtime,
  useRealtimeEvent,
  useAppointmentEvents,
  useMessageEvents,
  useCallEvents,
  useCustomerEvents,
  useSyncEvents,
  useHumanTakeoverEvents,
  useDocumentEvents,
  useRealtimeStatus,
  RealtimeProvider,
} from './use-realtime';
export type {
  ConnectionStatus,
  RealtimeConfig,
  RealtimeEventType,
  RealtimeEvent,
  AppointmentEventData,
  MessageEventData,
  CallEventData,
  CustomerEventData,
  SyncEventData,
  HumanTakeoverEventData,
  DocumentEventData,
} from './use-realtime';
export { useAnalytics } from './use-analytics';
export type { AnalyticsData, AnalyticsKPI, UseAnalyticsResult } from './use-analytics';
export { useKnowledge } from './use-knowledge';
export type { KnowledgeFilterState, KnowledgeStatsData } from './use-knowledge';
export { useRestaurantDashboard } from './use-restaurant-dashboard';
export type {
  ReservationWithPartySize,
  TimeSlotReservation,
  TimeSlot,
  CoversData,
  OrderStatusCounts,
  RestaurantDashboardData,
} from './use-restaurant-dashboard';
