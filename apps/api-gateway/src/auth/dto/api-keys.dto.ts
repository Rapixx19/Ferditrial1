import 'reflect-metadata';
import {
  IsString,
  IsOptional,
  IsArray,
  IsDateString,
  IsNumber,
  Min,
  Max,
  MaxLength,
} from 'class-validator';

/**
 * DTO for creating a new API key
 */
export class CreateApiKeyDto {
  @IsString()
  @MaxLength(100)
  name!: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  permissions?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  scopes?: string[];

  @IsOptional()
  @IsDateString()
  expiresAt?: string;

  @IsOptional()
  @IsNumber()
  @Min(10)
  @Max(1000)
  rateLimit?: number; // Requests per minute
}

/**
 * DTO for updating an API key
 */
export class UpdateApiKeyDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  name?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  permissions?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  scopes?: string[];

  @IsOptional()
  @IsNumber()
  @Min(10)
  @Max(1000)
  rateLimit?: number;
}

/**
 * API key response (without the actual key)
 */
export interface ApiKeyResponse {
  id: string;
  tenantId: string;
  userId: string;
  name: string;
  keyPrefix: string;
  permissions: string[];
  scopes: string[];
  expiresAt: Date | null;
  lastUsedAt: Date | null;
  usageCount: number;
  rateLimit: number | null;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Response when creating a new API key (includes the full key)
 * The full key is only returned once on creation
 */
export interface ApiKeyCreatedResponse extends ApiKeyResponse {
  key: string; // Full API key - only returned once!
}

/**
 * List response for API keys
 */
export interface ApiKeyListResponse {
  data: ApiKeyResponse[];
  total: number;
}

/**
 * Available API scopes
 */
export const API_SCOPES = [
  'read:customers',
  'write:customers',
  'read:appointments',
  'write:appointments',
  'read:orders',
  'write:orders',
  'read:messages',
  'write:messages',
  'read:analytics',
  'admin:settings',
  'admin:users',
] as const;

export type ApiScope = (typeof API_SCOPES)[number];

/**
 * Available permissions
 */
export const API_PERMISSIONS = [
  'api:read',
  'api:write',
  'api:delete',
  'webhooks:manage',
  'integrations:manage',
] as const;

export type ApiPermission = (typeof API_PERMISSIONS)[number];
