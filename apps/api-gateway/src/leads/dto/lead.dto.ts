import 'reflect-metadata';
import {
  IsString,
  IsOptional,
  IsBoolean,
  IsUUID,
  IsEmail,
  IsNumber,
  IsInt,
  IsArray,
  IsDateString,
  IsEnum,
  MaxLength,
  Min,
  Max,
} from 'class-validator';
import { Type } from 'class-transformer';

// Lead status enum
export enum LeadStatus {
  NEW = 'new',
  CONTACTED = 'contacted',
  QUALIFIED = 'qualified',
  PROPOSAL = 'proposal',
  NEGOTIATION = 'negotiation',
  WON = 'won',
  LOST = 'lost',
}

// Lead source enum
export enum LeadSource {
  WEBSITE = 'website',
  REFERRAL = 'referral',
  COLD_CALL = 'cold_call',
  ADVERTISEMENT = 'advertisement',
  SOCIAL_MEDIA = 'social_media',
  EMAIL_CAMPAIGN = 'email_campaign',
  TRADE_SHOW = 'trade_show',
  PARTNER = 'partner',
  OTHER = 'other',
}

// Activity type enum
export enum ActivityType {
  NOTE = 'note',
  CALL = 'call',
  EMAIL = 'email',
  MEETING = 'meeting',
  TASK = 'task',
  STAGE_CHANGE = 'stage_change',
}

// ==================== CREATE DTOs ====================

export class CreateLeadDto {
  @IsOptional()
  @IsUUID()
  pipelineId?: string;

  @IsOptional()
  @IsUUID()
  stageId?: string;

  @IsOptional()
  @IsUUID()
  assignedStaffId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  firstName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  lastName?: string;

  @IsOptional()
  @IsEmail()
  @MaxLength(255)
  email?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  phone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  company?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  jobTitle?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  source?: string;

  @IsOptional()
  @IsEnum(LeadStatus)
  status?: LeadStatus;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  score?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  value?: number;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];

  @IsOptional()
  @IsString()
  notes?: string;

  @IsOptional()
  @IsDateString()
  nextFollowUpAt?: string;
}

export class UpdateLeadDto {
  @IsOptional()
  @IsUUID()
  pipelineId?: string;

  @IsOptional()
  @IsUUID()
  stageId?: string;

  @IsOptional()
  @IsUUID()
  assignedStaffId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  firstName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  lastName?: string;

  @IsOptional()
  @IsEmail()
  @MaxLength(255)
  email?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  phone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  company?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  jobTitle?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  source?: string;

  @IsOptional()
  @IsEnum(LeadStatus)
  status?: LeadStatus;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  score?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  value?: number;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];

  @IsOptional()
  @IsString()
  notes?: string;

  @IsOptional()
  @IsString()
  lostReason?: string;

  @IsOptional()
  @IsDateString()
  nextFollowUpAt?: string;
}

// ==================== ACTIVITY DTOs ====================

export class CreateLeadActivityDto {
  @IsEnum(ActivityType)
  type!: ActivityType;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  title?: string;

  @IsOptional()
  @IsString()
  content?: string;
}

export class LeadActivityResponse {
  id!: string;
  leadId!: string;
  staffId!: string | null;
  type!: string;
  title!: string | null;
  content!: string | null;
  fromStageId!: string | null;
  toStageId!: string | null;
  metadata!: Record<string, unknown>;
  createdAt!: Date;
}

// ==================== MOVEMENT DTOs ====================

export class MoveLeadToStageDto {
  @IsUUID()
  stageId!: string;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class AssignLeadDto {
  @IsUUID()
  staffId!: string;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class ConvertLeadDto {
  @IsOptional()
  @IsBoolean()
  createCustomer?: boolean;

  @IsOptional()
  @IsString()
  notes?: string;
}

// ==================== BULK DTOs ====================

export class BulkUpdateLeadsDto {
  @IsArray()
  @IsUUID('all', { each: true })
  ids!: string[];

  @IsOptional()
  @IsUUID()
  stageId?: string;

  @IsOptional()
  @IsUUID()
  assignedStaffId?: string;

  @IsOptional()
  @IsEnum(LeadStatus)
  status?: LeadStatus;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  addTags?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  removeTags?: string[];
}

export class BulkDeleteLeadsDto {
  @IsArray()
  @IsUUID('all', { each: true })
  ids!: string[];
}

// ==================== FILTER DTOs ====================

export class LeadFilterDto {
  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @IsUUID()
  pipelineId?: string;

  @IsOptional()
  @IsUUID()
  stageId?: string;

  @IsOptional()
  @IsUUID()
  assignedStaffId?: string;

  @IsOptional()
  @IsEnum(LeadStatus)
  status?: LeadStatus;

  @IsOptional()
  @IsString()
  source?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  minScore?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Max(100)
  maxScore?: number;

  @IsOptional()
  @IsString()
  tag?: string;

  @IsOptional()
  @IsDateString()
  createdAfter?: string;

  @IsOptional()
  @IsDateString()
  createdBefore?: string;

  @IsOptional()
  @IsString()
  sortBy?: 'createdAt' | 'updatedAt' | 'score' | 'value' | 'lastContactedAt';

  @IsOptional()
  @IsString()
  sortOrder?: 'asc' | 'desc';
}

// ==================== RESPONSE INTERFACES ====================

export interface LeadResponse {
  id: string;
  tenantId: string;
  pipelineId: string | null;
  stageId: string | null;
  assignedStaffId: string | null;
  customerId: string | null;
  firstName: string | null;
  lastName: string | null;
  email: string | null;
  phone: string | null;
  company: string | null;
  jobTitle: string | null;
  source: string | null;
  status: string;
  score: number;
  value: number | null;
  tags: string[];
  notes: string | null;
  lostReason: string | null;
  convertedAt: Date | null;
  lastContactedAt: Date | null;
  nextFollowUpAt: Date | null;
  metadata: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
  // Included relations
  pipeline?: {
    id: string;
    name: string;
  } | null;
  stage?: {
    id: string;
    name: string;
    color: string | null;
    position: number;
    probability: number;
  } | null;
  assignedTo?: {
    id: string;
    name: string;
  } | null;
}

export interface LeadListResponse {
  data: LeadResponse[];
  total: number;
  page: number;
  limit: number;
}

export interface LeadStatsResponse {
  total: number;
  byStatus: Record<string, number>;
  byStage: Array<{ stageId: string; stageName: string; count: number; value: number }>;
  bySource: Record<string, number>;
  avgScore: number;
  totalValue: number;
  wonValue: number;
  lostValue: number;
  conversionRate: number;
}

export interface BulkOperationResponse {
  success: number;
  failed: number;
  errors: Array<{ id?: string; index?: number; error: string }>;
}
