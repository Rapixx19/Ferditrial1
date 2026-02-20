import { IsString, IsOptional, IsBoolean, IsObject, MaxLength } from 'class-validator';

export class CreateIndustryDto {
  @IsString()
  @MaxLength(100)
  name!: string;

  @IsString()
  @MaxLength(50)
  code!: string;

  @IsOptional()
  @IsObject()
  defaultSettings?: Record<string, unknown>;

  @IsOptional()
  @IsObject()
  callFlowConfig?: Record<string, unknown>;

  @IsOptional()
  @IsObject()
  complianceRules?: Record<string, unknown>;

  @IsOptional()
  @IsObject()
  terminology?: Record<string, unknown>;

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

export class UpdateIndustryDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  code?: string;

  @IsOptional()
  @IsObject()
  defaultSettings?: Record<string, unknown>;

  @IsOptional()
  @IsObject()
  callFlowConfig?: Record<string, unknown>;

  @IsOptional()
  @IsObject()
  complianceRules?: Record<string, unknown>;

  @IsOptional()
  @IsObject()
  terminology?: Record<string, unknown>;

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

export interface IndustryResponse {
  id: string;
  name: string;
  code: string;
  defaultSettings: Record<string, unknown>;
  callFlowConfig: Record<string, unknown>;
  complianceRules: Record<string, unknown>;
  terminology: Record<string, unknown>;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface IndustryListResponse {
  data: IndustryResponse[];
  total: number;
  page: number;
  limit: number;
}
