// Module
export { CalendarSyncModule } from './calendar-sync.module.js';

// Services
export { CalendarSyncService } from './calendar-sync.service.js';

// Controller
export { CalendarSyncController } from './calendar-sync.controller.js';

// Adapters
export { GoogleCalendarAdapter } from './adapters/index.js';

export type { GoogleTokens, GoogleUserInfo } from './adapters/index.js';

// DTOs
export {
  // Enums
  SyncDirection,
  SyncStatus,
  ConflictResolution,
  // OAuth DTOs
  InitiateOAuthDto,
  OAuthCallbackDto,
  // Calendar DTOs
  CalendarDto,
  SelectCalendarDto,
  // Sync Settings DTOs
  CreateSyncSettingsDto,
  UpdateSyncSettingsDto,
  // Sync Operation DTOs
  TriggerSyncDto,
  // Event DTOs
  CreateGoogleEventDto,
  UpdateGoogleEventDto,
  // Webhook DTOs
  SetupWebhookDto,
  WebhookNotificationDto,
} from './dto/index.js';

export type {
  // OAuth Types
  OAuthUrlResponse,
  OAuthTokenResponse,
  // Calendar Types
  CalendarListResponse,
  // Sync Settings Types
  SyncFilterSettings,
  SyncSettingsResponse,
  // Sync Operation Types
  SyncResultResponse,
  SyncStats,
  SyncError,
  // Event Types
  GoogleEventResponse,
  EventAttendee,
  // Webhook Types
  WebhookSetupResponse,
  // Mapping Types
  CalendarSyncMapping,
  // Status Types
  CalendarConnectionStatus,
  DisconnectResponse,
} from './dto/index.js';
