/**
 * apps/api-gateway/src/widget/dto/widget.dto.ts
 *
 * Purpose: Data transfer objects for widget endpoints
 * Responsibilities:
 *   - Define request/response shapes for widget init
 *   - Provide validation rules for widget operations
 *   - Define widget configuration types
 */

import { IsString, IsUUID, IsBoolean, IsArray, IsOptional, ArrayMaxSize } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * Request body for widget initialization
 */
export class WidgetInitRequestDto {
  @ApiProperty({
    description: 'Restaurant ID for the widget',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID()
  restaurantId: string;
}

/**
 * Widget feature configuration
 */
export interface WidgetFeatures {
  booking: boolean;
  faq: boolean;
  chat: boolean;
  calls: boolean;
}

/**
 * Widget configuration returned to client
 */
export interface WidgetConfig {
  restaurantId: string;
  restaurantName: string;
  theme: string;
  features: WidgetFeatures;
  settings: Record<string, unknown>;
}

/**
 * Response for successful widget initialization
 */
export class WidgetInitResponseDto {
  @ApiProperty({
    description: 'Signed widget session token',
    example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
  })
  token: string;

  @ApiProperty({
    description: 'Widget configuration',
  })
  config: WidgetConfig;
}

/**
 * DTO for updating widget installation settings
 */
export class UpdateWidgetInstallationDto {
  @ApiPropertyOptional({
    description: 'List of allowed domains for the widget',
    example: ['https://example.com', 'https://www.example.com'],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  @ArrayMaxSize(20)
  allowedDomains?: string[];

  @ApiPropertyOptional({
    description: 'Whether the widget is active',
    example: true,
  })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({
    description: 'Widget theme',
    example: 'light',
  })
  @IsOptional()
  @IsString()
  theme?: string;
}

/**
 * Response for widget installation data
 */
export class WidgetInstallationResponseDto {
  @ApiProperty({ description: 'Installation ID' })
  id: string;

  @ApiProperty({ description: 'Tenant ID' })
  tenantId: string;

  @ApiProperty({ description: 'Allowed domains', type: [String] })
  allowedDomains: string[];

  @ApiProperty({ description: 'Whether widget is active' })
  isActive: boolean;

  @ApiProperty({ description: 'Widget theme' })
  theme: string;

  @ApiProperty({ description: 'Additional settings' })
  settings: Record<string, unknown>;

  @ApiProperty({ description: 'Embed script URL' })
  embedScript: string;

  @ApiProperty({ description: 'Created timestamp' })
  createdAt: Date;

  @ApiProperty({ description: 'Updated timestamp' })
  updatedAt: Date;
}

/**
 * Widget token payload structure
 */
export interface WidgetTokenPayload {
  /** Tenant ID */
  tenantId: string;
  /** Session ID (unique per widget init) */
  sessionId: string;
  /** Origin domain that initialized the widget */
  origin: string;
  /** Token issued at timestamp */
  iat: number;
  /** Token expiration timestamp */
  exp: number;
}
