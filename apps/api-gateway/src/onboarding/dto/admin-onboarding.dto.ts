import 'reflect-metadata';
import {
  IsString,
  IsOptional,
  IsUUID,
  IsObject,
  IsArray,
  IsNumber,
  IsEmail,
  IsUrl,
  IsIn,
  MaxLength,
  Min,
  Max,
} from 'class-validator';
import { IsE164Phone } from '../../common/validators/phone.validator.js';

// =============================================================================
// Deployment Status
// =============================================================================

export type DeploymentStatus = 'draft' | 'qa_ready' | 'preview' | 'live';

export const DEPLOYMENT_STATUSES: DeploymentStatus[] = [
  'draft',
  'qa_ready',
  'preview',
  'live',
];

// =============================================================================
// Request DTOs
// =============================================================================

export class CreateTenantShellDto {
  @IsString()
  @MaxLength(255)
  businessName!: string;

  @IsEmail()
  ownerEmail!: string;

  @IsString()
  @MaxLength(255)
  ownerName!: string;

  @IsOptional()
  @IsUUID()
  industryId?: string;

  @IsOptional()
  @IsString()
  @IsE164Phone({ message: 'phoneNumber must be in E.164 format (e.g., +1234567890)' })
  phoneNumber?: string;
}

export class ConfigureTenantDto {
  @IsOptional()
  @IsObject()
  businessHours?: Record<string, { open: string; close: string }>;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  timezone?: string;

  @IsOptional()
  @IsString()
  @IsIn(['en', 'es', 'de'])
  language?: string;

  @IsOptional()
  @IsString()
  @IsIn(['professional', 'friendly', 'casual'])
  tone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  greeting?: string;

  @IsOptional()
  @IsString()
  @IsE164Phone({ message: 'transferNumber must be in E.164 format (e.g., +1234567890)' })
  transferNumber?: string;

  @IsOptional()
  @IsObject()
  escalationRules?: Record<string, unknown>;

  @IsOptional()
  @IsObject()
  toolToggles?: Record<string, boolean>;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  @IsUrl({ require_protocol: true }, { message: 'website must be a valid URL with protocol' })
  website?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  address?: string;
}

export class UpdateAiConfigDto {
  @IsOptional()
  @IsString()
  @MaxLength(10000)
  systemPromptOverride?: string;

  @IsOptional()
  @IsString()
  voiceId?: string;

  @IsOptional()
  @IsObject()
  voiceSettings?: Record<string, unknown>;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  toolsEnabled?: string[];
}

export class QaSimulationRequestDto {
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  scenarioIds?: string[];

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  accuracyThreshold?: number;
}

// =============================================================================
// Response Interfaces
// =============================================================================

export interface TenantShellResponse {
  id: string;
  name: string;
  subdomain: string | null;
  ownerEmail: string;
  ownerName: string;
  deploymentStatus: DeploymentStatus;
  createdAt: string;
}

export interface DeploymentStatusResponse {
  tenantId: string;
  tenantName: string;
  deploymentStatus: DeploymentStatus;
  checklist: {
    tenantCreated: boolean;
    ownerAssigned: boolean;
    settingsConfigured: boolean;
    aiProvisioned: boolean;
    phoneAssigned: boolean;
    knowledgeSeeded: boolean;
    qaCompleted: boolean;
    previewGenerated: boolean;
  };
  vapiAssistantId: string | null;
  phoneNumber: string | null;
  lastUpdated: string;
}

export interface QaScenarioResult {
  scenarioId: string;
  scenarioName: string;
  passed: boolean;
  intentAnalysis: {
    detected: string;
    expected: string;
    match: boolean;
    confidence: number;
  };
  sentimentAnalysis: {
    detected: string;
    expected: string;
    match: boolean;
    confidence: number;
  };
  overallConfidence: number;
  processingTimeMs: number;
  errors?: string[];
}

export interface QaSimulationResultDto {
  tenantId: string;
  scenarios: QaScenarioResult[];
  overallPassRate: number;
  averageConfidence: number;
  meetsThreshold: boolean;
  threshold: number;
  timestamp: string;
}

export interface PreviewTokenResponse {
  token: string;
  expiresAt: string;
  previewUrl: string;
}

export interface TenantPreviewData {
  tenantId: string;
  businessName: string;
  industryId: string | null;
  phoneNumber: string | null;
  language: string | null;
  tone: string | null;
  greeting: string | null;
  businessHours: Record<string, { open: string; close: string }> | null;
  services: Array<{ id: string; name: string; duration: number; price: number }>;
  staffCount: number;
}
