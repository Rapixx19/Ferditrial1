import 'reflect-metadata';
import {
  IsString,
  IsOptional,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsUrl,
  IsObject,
  IsArray,
  MaxLength,
  MinLength,
} from 'class-validator';

// ============================================================================
// ENUMS
// ============================================================================

export enum SyncDirection {
  TO_GOOGLE = 'to_google',
  FROM_GOOGLE = 'from_google',
  BIDIRECTIONAL = 'bidirectional',
}

export enum SyncStatus {
  IDLE = 'idle',
  IN_PROGRESS = 'in_progress',
  COMPLETED = 'completed',
  FAILED = 'failed',
}

export enum ConflictResolution {
  LOCAL_WINS = 'local_wins',
  GOOGLE_WINS = 'google_wins',
  MOST_RECENT_WINS = 'most_recent_wins',
}

// ============================================================================
// OAUTH DTOs
// ============================================================================

export class InitiateOAuthDto {
  @IsOptional()
  @IsString()
  @MaxLength(500)
  redirectUri?: string;

  @IsOptional()
  @IsString()
  state?: string;
}

export class OAuthCallbackDto {
  @IsString()
  @MinLength(1)
  code!: string;

  @IsOptional()
  @IsString()
  state?: string;

  @IsOptional()
  @IsString()
  error?: string;

  @IsOptional()
  @IsString()
  errorDescription?: string;
}

export interface OAuthUrlResponse {
  url: string;
  state: string;
}

export interface OAuthTokenResponse {
  success: boolean;
  message: string;
  userId?: string;
  email?: string;
}

// ============================================================================
// CALENDAR DTOs
// ============================================================================

export class CalendarDto {
  @IsString()
  id!: string;

  @IsString()
  summary!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  timeZone?: string;

  @IsOptional()
  @IsString()
  backgroundColor?: string;

  @IsOptional()
  @IsBoolean()
  primary?: boolean;

  @IsOptional()
  @IsString()
  accessRole?: string;
}

export interface CalendarListResponse {
  calendars: CalendarDto[];
  total: number;
}

export class SelectCalendarDto {
  @IsString()
  @MinLength(1)
  calendarId!: string;
}

// ============================================================================
// SYNC SETTINGS DTOs
// ============================================================================

export class CreateSyncSettingsDto {
  @IsOptional()
  @IsString()
  calendarId?: string;

  @IsOptional()
  @IsEnum(SyncDirection)
  syncDirection?: SyncDirection;

  @IsOptional()
  @IsEnum(ConflictResolution)
  conflictResolution?: ConflictResolution;

  @IsOptional()
  @IsBoolean()
  syncEnabled?: boolean;

  @IsOptional()
  @IsBoolean()
  autoSync?: boolean;

  @IsOptional()
  @IsObject()
  filterSettings?: SyncFilterSettings;
}

export class UpdateSyncSettingsDto {
  @IsOptional()
  @IsString()
  calendarId?: string;

  @IsOptional()
  @IsEnum(SyncDirection)
  syncDirection?: SyncDirection;

  @IsOptional()
  @IsEnum(ConflictResolution)
  conflictResolution?: ConflictResolution;

  @IsOptional()
  @IsBoolean()
  syncEnabled?: boolean;

  @IsOptional()
  @IsBoolean()
  autoSync?: boolean;

  @IsOptional()
  @IsObject()
  filterSettings?: SyncFilterSettings;
}

export interface SyncFilterSettings {
  includeStatuses?: string[];
  excludeStatuses?: string[];
  staffIds?: string[];
  serviceIds?: string[];
  locationIds?: string[];
}

export interface SyncSettingsResponse {
  id: string;
  userId: string;
  tenantId: string;
  calendarId: string | null;
  calendarName: string | null;
  syncDirection: SyncDirection;
  conflictResolution: ConflictResolution;
  syncEnabled: boolean;
  autoSync: boolean;
  lastSyncAt: Date | null;
  lastSyncStatus: SyncStatus;
  lastSyncError: string | null;
  filterSettings: SyncFilterSettings;
  webhookChannelId: string | null;
  webhookExpiration: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

// ============================================================================
// SYNC OPERATION DTOs
// ============================================================================

export class TriggerSyncDto {
  @IsOptional()
  @IsEnum(SyncDirection)
  direction?: SyncDirection;

  @IsOptional()
  @IsDateString()
  fromDate?: string;

  @IsOptional()
  @IsDateString()
  toDate?: string;

  @IsOptional()
  @IsBoolean()
  fullSync?: boolean;
}

export interface SyncResultResponse {
  success: boolean;
  message: string;
  syncId?: string;
  direction: SyncDirection;
  stats: SyncStats;
  errors: SyncError[];
  startedAt: Date;
  completedAt: Date;
}

export interface SyncStats {
  appointmentsCreated: number;
  appointmentsUpdated: number;
  appointmentsDeleted: number;
  eventsCreated: number;
  eventsUpdated: number;
  eventsDeleted: number;
  conflictsResolved: number;
  skipped: number;
}

export interface SyncError {
  type: 'appointment' | 'event';
  id: string;
  error: string;
  timestamp: Date;
}

// ============================================================================
// EVENT DTOs
// ============================================================================

export class CreateGoogleEventDto {
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  summary!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsDateString()
  startTime!: string;

  @IsDateString()
  endTime!: string;

  @IsOptional()
  @IsString()
  location?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  attendeeEmails?: string[];

  @IsOptional()
  @IsObject()
  reminders?: {
    useDefault: boolean;
    overrides?: { method: string; minutes: number }[];
  };
}

export class UpdateGoogleEventDto {
  @IsOptional()
  @IsString()
  @MaxLength(255)
  summary?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsDateString()
  startTime?: string;

  @IsOptional()
  @IsDateString()
  endTime?: string;

  @IsOptional()
  @IsString()
  location?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  attendeeEmails?: string[];
}

export interface GoogleEventResponse {
  id: string;
  calendarId: string;
  summary: string;
  description: string | null;
  startTime: Date;
  endTime: Date;
  location: string | null;
  status: string;
  htmlLink: string;
  attendees: EventAttendee[];
  created: Date;
  updated: Date;
}

export interface EventAttendee {
  email: string;
  displayName?: string;
  responseStatus?: string;
}

// ============================================================================
// WEBHOOK DTOs
// ============================================================================

export class SetupWebhookDto {
  @IsOptional()
  @IsUrl()
  callbackUrl?: string;
}

export class WebhookNotificationDto {
  @IsString()
  channelId!: string;

  @IsString()
  resourceId!: string;

  @IsOptional()
  @IsString()
  resourceState?: string;

  @IsOptional()
  @IsString()
  expiration?: string;
}

export interface WebhookSetupResponse {
  success: boolean;
  channelId: string;
  resourceId: string;
  expiration: Date;
}

// ============================================================================
// SYNC MAPPING DTOs
// ============================================================================

export interface CalendarSyncMapping {
  id: string;
  userId: string;
  tenantId: string;
  appointmentId: string;
  googleEventId: string;
  calendarId: string;
  lastLocalUpdate: Date;
  lastGoogleUpdate: Date;
  syncHash: string;
  createdAt: Date;
  updatedAt: Date;
}

// ============================================================================
// STATUS DTOs
// ============================================================================

export interface CalendarConnectionStatus {
  connected: boolean;
  email: string | null;
  calendarId: string | null;
  calendarName: string | null;
  syncEnabled: boolean;
  lastSyncAt: Date | null;
  lastSyncStatus: SyncStatus;
  webhookActive: boolean;
  webhookExpiration: Date | null;
}

export interface DisconnectResponse {
  success: boolean;
  message: string;
}
