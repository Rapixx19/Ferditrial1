// =============================================================================
// VECTERAI Frontend TypeScript Interfaces
// Re-exported from @vecterai/shared-types for backward compatibility
// =============================================================================

export type {
  // Auth
  UserRole,
  User,
  AuthResponse,
  MfaRequiredResponse,
  LoginResponse,
  MfaSetupResponse,
  MfaVerifyResponse,
  MfaStatusResponse,
  MeResponse,
  LoginInput,
  RegisterInput,

  // Tenant
  Tenant,

  // Customer
  Customer,
  CustomerNote,
  CustomerFilters,
  CreateCustomerInput,
  UpdateCustomerInput,
  SegmentType,
  CustomerSegment,
  CreateSegmentInput,
  UpdateSegmentInput,

  // Appointments
  AppointmentStatus,
  ConfirmationStatus,
  Appointment,
  RecurringAppointmentGroup,
  AvailabilitySlot,
  AppointmentFilters,
  CreateAppointmentInput,
  UpdateAppointmentInput,

  // Services, Staff, Locations
  Service,
  CreateServiceInput,
  UpdateServiceInput,
  Staff,
  CreateStaffInput,
  UpdateStaffInput,
  Location,
  CreateLocationInput,
  UpdateLocationInput,

  // Communication
  MessageChannel,
  MessageDirection,
  MessageStatus,
  Sentiment,
  Call,
  Message,
  Interaction,
  CallFilters,
  MessageFilters,

  // Leads & Pipelines
  LeadStatus,
  LeadSource,
  Lead,
  Pipeline,
  PipelineStage,
  LeadActivity,
  LeadFilters,
  CreateLeadInput,
  UpdateLeadInput,
  CreatePipelineInput,
  UpdatePipelineInput,
  CreateStageInput,
  UpdateStageInput,

  // Integrations
  CrmProvider,
  CrmIntegration,
  WebhookConfig,
  CalendarIntegration,
  CreateWebhookInput,
  UpdateWebhookInput,

  // Analytics
  CallStats,
  MessageStats,
  LeadStats,
  DashboardStats,

  // Knowledge
  Industry,
  KnowledgeDocumentType,
  KnowledgeDocument,
  UpdateDocumentSummaryInput,
  KnowledgeDocumentListResponse,
  EmbeddingStats,
  SemanticSearchResult,
  SemanticSearchResponse,
  SemanticSearchOptions,
  UpdateKnowledgeInput,
  AuditLog,

  // API
  PaginatedResponse,
  ApiError,
  BulkOperationResult,
  PaginationParams,
} from '@vecterai/shared-types';

// Business-dashboard flat CustomerContext (differs from shared-types nested version)
export interface CustomerContext {
  id: string;
  tenantId: string;
  customerId: string;
  activeConversation: boolean;
  currentChannel: 'call' | 'whatsapp' | 'sms' | 'email' | null;
  currentIntent: string | null;
  currentSentiment: 'positive' | 'neutral' | 'negative' | 'frustrated' | null;
  currentEntities: Record<string, unknown>;
  awaitingInput: string | null;
  totalCalls: number;
  totalMessages: number;
  totalBookings: number;
  lastContactAt: string | null;
  preferredChannel: 'call' | 'whatsapp' | 'sms' | 'email' | null;
  conversationHistory: unknown[];
  reminderPreferences: Record<string, unknown>;
  needsFollowUp: boolean;
  followUpReason: string | null;
  followUpDeadline: string | null;
  lastSyncedAt: string;
  cacheVersion: number;
  createdAt: string;
  updatedAt: string;
}
