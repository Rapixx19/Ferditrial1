import 'reflect-metadata';
import {
  IsString,
  IsOptional,
  IsBoolean,
  IsArray,
  IsObject,
  MaxLength,
  IsIn,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

/**
 * Supported rule operators
 */
export type RuleOperator =
  | 'equals'
  | 'not_equals'
  | 'contains'
  | 'not_contains'
  | 'greater_than'
  | 'less_than'
  | 'between'
  | 'is_null'
  | 'is_not_null'
  | 'in'
  | 'not_in'
  | 'array_contains'
  | 'array_not_contains';

/**
 * Supported fields for segmentation rules
 */
export type SegmentField =
  | 'tags'
  | 'vip'
  | 'blacklisted'
  | 'languagePreference'
  | 'createdAt'
  | 'totalAppointments'
  | 'lastAppointmentDate'
  | 'email'
  | 'phone'
  | 'name';

/**
 * DTO for a single segment rule
 */
export class SegmentRuleDto {
  @IsString()
  @IsIn([
    'tags',
    'vip',
    'blacklisted',
    'languagePreference',
    'createdAt',
    'totalAppointments',
    'lastAppointmentDate',
    'email',
    'phone',
    'name',
  ])
  field!: SegmentField;

  @IsString()
  @IsIn([
    'equals',
    'not_equals',
    'contains',
    'not_contains',
    'greater_than',
    'less_than',
    'between',
    'is_null',
    'is_not_null',
    'in',
    'not_in',
    'array_contains',
    'array_not_contains',
  ])
  operator!: RuleOperator;

  @IsOptional()
  value?: string | number | boolean | string[] | number[] | null;

  @IsOptional()
  value2?: string | number; // For 'between' operator
}

/**
 * DTO for creating a customer segment
 */
export class CreateSegmentDto {
  @IsString()
  @MaxLength(255)
  name!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SegmentRuleDto)
  rules!: SegmentRuleDto[];

  @IsOptional()
  @IsBoolean()
  isStatic?: boolean;

  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}

/**
 * DTO for updating a customer segment
 */
export class UpdateSegmentDto {
  @IsOptional()
  @IsString()
  @MaxLength(255)
  name?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SegmentRuleDto)
  rules?: SegmentRuleDto[];

  @IsOptional()
  @IsBoolean()
  isStatic?: boolean;

  @IsOptional()
  @IsBoolean()
  active?: boolean;

  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}

/**
 * DTO for adding customers to a static segment
 */
export class AddCustomersToSegmentDto {
  @IsArray()
  @IsString({ each: true })
  customerIds!: string[];
}

/**
 * DTO for removing customers from a static segment
 */
export class RemoveCustomersFromSegmentDto {
  @IsArray()
  @IsString({ each: true })
  customerIds!: string[];
}

/**
 * Segment response interface
 */
export interface SegmentResponse {
  id: string;
  tenantId: string;
  name: string;
  description: string | null;
  rules: SegmentRuleDto[];
  isStatic: boolean;
  memberCount: number;
  lastRefresh: Date | null;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Segment list response interface
 */
export interface SegmentListResponse {
  data: SegmentResponse[];
  total: number;
  page: number;
  limit: number;
}

/**
 * Segment member response interface
 */
export interface SegmentMemberResponse {
  id: string;
  customerId: string;
  customer: {
    id: string;
    name: string | null;
    email: string | null;
    phone: string | null;
    vip: boolean;
    tags: string[];
  };
  addedAt: Date;
}

/**
 * Segment members list response interface
 */
export interface SegmentMembersResponse {
  segmentId: string;
  segmentName: string;
  members: SegmentMemberResponse[];
  total: number;
  page: number;
  limit: number;
}

/**
 * Segment refresh result interface
 */
export interface SegmentRefreshResult {
  segmentId: string;
  previousCount: number;
  newCount: number;
  added: number;
  removed: number;
  refreshedAt: Date;
}

/**
 * Segment export result interface
 */
export interface SegmentExportResult {
  segmentId: string;
  segmentName: string;
  memberCount: number;
  format: 'csv' | 'json';
  content?: string;
  downloadUrl?: string;
}
