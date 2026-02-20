import 'reflect-metadata';
import {
  IsString,
  IsOptional,
  IsBoolean,
  IsUUID,
  IsInt,
  IsArray,
  MaxLength,
  Min,
  Max,
  ValidateNested,
  Matches,
} from 'class-validator';
import { Type } from 'class-transformer';

// ==================== PIPELINE DTOs ====================

export class CreatePipelineDto {
  @IsString()
  @MaxLength(255)
  name!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateStageDto)
  stages?: CreateStageDto[];
}

export class UpdatePipelineDto {
  @IsOptional()
  @IsString()
  @MaxLength(255)
  name?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

// ==================== STAGE DTOs ====================

export class CreateStageDto {
  @IsString()
  @MaxLength(100)
  name!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  @Matches(/^#[0-9A-Fa-f]{6}$/, { message: 'color must be a valid hex color (e.g., #FF5733)' })
  color?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  position?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  probability?: number;
}

export class UpdateStageDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  name?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  @Matches(/^#[0-9A-Fa-f]{6}$/, { message: 'color must be a valid hex color (e.g., #FF5733)' })
  color?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  probability?: number;

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

export class ReorderStagesDto {
  @IsArray()
  @IsUUID('all', { each: true })
  stageIds!: string[];
}

// ==================== RESPONSE INTERFACES ====================

export interface StageResponse {
  id: string;
  pipelineId: string;
  name: string;
  description: string | null;
  color: string | null;
  position: number;
  probability: number;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
  leadCount?: number;
}

export interface PipelineResponse {
  id: string;
  tenantId: string;
  name: string;
  description: string | null;
  isDefault: boolean;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
  stages?: StageResponse[];
}

export interface PipelineListResponse {
  data: PipelineResponse[];
  total: number;
  page: number;
  limit: number;
}

export interface PipelineWithStatsResponse extends PipelineResponse {
  totalLeads: number;
  totalValue: number;
  stageStats: Array<{
    stageId: string;
    stageName: string;
    leadCount: number;
    totalValue: number;
  }>;
}

export interface StageLeadsResponse {
  stage: StageResponse;
  leads: Array<{
    id: string;
    firstName: string | null;
    lastName: string | null;
    email: string | null;
    company: string | null;
    value: number | null;
    score: number;
    createdAt: Date;
  }>;
  total: number;
  page: number;
  limit: number;
}
