import {
  IsString,
  IsOptional,
  IsBoolean,
  IsObject,
  IsArray,
  IsInt,
  Min,
  MaxLength,
} from 'class-validator';

export class CreateIndustryKnowledgeDto {
  @IsString()
  @MaxLength(100)
  category!: string; // faq, terminology, procedure, compliance, script

  @IsOptional()
  @IsString()
  question?: string;

  @IsString()
  answer!: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  keywords?: string[];

  @IsOptional()
  @IsInt()
  @Min(0)
  priority?: number;

  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

export class UpdateIndustryKnowledgeDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  category?: string;

  @IsOptional()
  @IsString()
  question?: string;

  @IsOptional()
  @IsString()
  answer?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  keywords?: string[];

  @IsOptional()
  @IsInt()
  @Min(0)
  priority?: number;

  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

export interface IndustryKnowledgeResponse {
  id: string;
  industryId: string;
  category: string;
  question: string | null;
  answer: string;
  keywords: string[];
  priority: number;
  metadata: Record<string, unknown>;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface IndustryKnowledgeListResponse {
  data: IndustryKnowledgeResponse[];
  total: number;
  page: number;
  limit: number;
}

// Knowledge categories
export const KNOWLEDGE_CATEGORIES = [
  'faq',
  'terminology',
  'procedure',
  'compliance',
  'script',
] as const;
export type KnowledgeCategory = (typeof KNOWLEDGE_CATEGORIES)[number];
