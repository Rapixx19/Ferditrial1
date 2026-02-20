import 'reflect-metadata';
import {
  IsString,
  IsOptional,
  IsUUID,
  IsInt,
  IsBoolean,
  IsArray,
  IsDateString,
  Min,
  Max,
  MaxLength,
  MinLength,
  IsIn,
} from 'class-validator';
import { Type } from 'class-transformer';

// =============================================================================
// Tier DTOs
// =============================================================================

export class CreateTokenTierDto {
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsInt()
  monthlyTokenLimit!: number; // -1 = unlimited

  @IsInt()
  @Min(1)
  perInteractionCap!: number;

  @IsArray()
  @IsString({ each: true })
  allowedModels!: string[];

  @IsIn(['hard', 'soft'])
  enforcementMode!: 'hard' | 'soft';

  @IsArray()
  @IsInt({ each: true })
  alertThresholds!: number[];

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

export class UpdateTokenTierDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsInt()
  monthlyTokenLimit?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  perInteractionCap?: number;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  allowedModels?: string[];

  @IsOptional()
  @IsIn(['hard', 'soft'])
  enforcementMode?: 'hard' | 'soft';

  @IsOptional()
  @IsArray()
  @IsInt({ each: true })
  alertThresholds?: number[];

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

// =============================================================================
// Tenant Config DTOs
// =============================================================================

export class AssignTierDto {
  @IsUUID()
  tokenTierId!: string;

  @IsOptional()
  @IsInt()
  monthlyTokenOverride?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  perInteractionOverride?: number;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  allowedModelsOverride?: string[];
}

export class UpdateTenantTokenConfigDto {
  @IsOptional()
  @IsUUID()
  tokenTierId?: string;

  @IsOptional()
  @IsInt()
  monthlyTokenOverride?: number | null;

  @IsOptional()
  @IsInt()
  @Min(1)
  perInteractionOverride?: number | null;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  allowedModelsOverride?: string[] | null;
}

export class PauseAiDto {
  @IsString()
  @MinLength(1)
  reason!: string;
}

export class AddBonusTokensDto {
  @IsInt()
  @Min(1)
  amount!: number;
}

// =============================================================================
// Query DTOs
// =============================================================================

export class TokenUsageQueryDto {
  @IsOptional()
  @IsDateString()
  periodStart?: string;

  @IsOptional()
  @IsDateString()
  periodEnd?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @IsString()
  sortBy?: string;

  @IsOptional()
  @IsIn(['asc', 'desc'])
  sortOrder?: 'asc' | 'desc';

  @IsOptional()
  @IsString()
  search?: string;
}

// =============================================================================
// Response Interfaces
// =============================================================================

export interface TokenTierResponse {
  id: string;
  name: string;
  description: string | null;
  monthlyTokenLimit: number;
  perInteractionCap: number;
  allowedModels: string[];
  enforcementMode: 'hard' | 'soft';
  alertThresholds: number[];
  active: boolean;
  tenantCount?: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface TenantTokenConfigResponse {
  id: string;
  tenantId: string;
  tokenTierId: string;
  tierName: string;
  monthlyTokenOverride: number | null;
  perInteractionOverride: number | null;
  allowedModelsOverride: string[] | null;
  aiPaused: boolean;
  pausedAt: Date | null;
  pausedBy: string | null;
  pauseReason: string | null;
  bonusTokens: number;
  effectiveMonthlyLimit: number;
  effectivePerInteractionCap: number;
  effectiveAllowedModels: string[];
  createdAt: Date;
  updatedAt: Date;
}

export interface TokenLimitCheckResult {
  allowed: boolean;
  currentUsage: number;
  effectiveLimit: number;
  remainingTokens: number;
  percentUsed: number;
  enforcementMode: 'hard' | 'soft';
  warningMessage?: string;
  aiPaused: boolean;
}

export interface TenantTokenUsageResponse {
  tenantId: string;
  tenantName: string;
  tierName: string;
  currentUsage: number;
  effectiveLimit: number;
  bonusTokens: number;
  percentUsed: number;
  aiPaused: boolean;
  usageByOperation: Record<string, number>;
  usageByModel: Record<string, number>;
}

export interface UsageTrendResponse {
  date: string;
  tokensUsed: number;
  operationBreakdown: Record<string, number>;
}

export interface TokenGovernanceOverviewResponse {
  totalTenants: number;
  tenantsWithConfig: number;
  totalTokensUsedThisMonth: number;
  averageUsagePercent: number;
  pausedTenants: number;
  tenantsNearLimit: number;
  topConsumers: Array<{
    tenantId: string;
    tenantName: string;
    tokensUsed: number;
    percentUsed: number;
  }>;
  recentAlerts: Array<{
    tenantId: string;
    tenantName: string;
    threshold: number;
    timestamp: Date;
  }>;
}

export interface TierDistributionResponse {
  tierName: string;
  count: number;
}
