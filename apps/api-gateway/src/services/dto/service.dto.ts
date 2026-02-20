import {
  IsString,
  IsNumber,
  IsOptional,
  IsBoolean,
  IsObject,
  Min,
  Max,
  MaxLength,
} from 'class-validator';

export class CreateServiceDto {
  @IsString()
  @MaxLength(255)
  name!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsNumber()
  @Min(5)
  @Max(480)
  durationMinutes!: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(99999999.99, { message: 'Price cannot exceed $99,999,999.99' })
  price?: number;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  category?: string;

  @IsOptional()
  @IsBoolean()
  requiresStaff?: boolean;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(60)
  bufferBeforeMinutes?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(60)
  bufferAfterMinutes?: number;

  @IsOptional()
  @IsBoolean()
  active?: boolean;

  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}

export class UpdateServiceDto {
  @IsOptional()
  @IsString()
  @MaxLength(255)
  name?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsNumber()
  @Min(5)
  @Max(480)
  durationMinutes?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(99999999.99, { message: 'Price cannot exceed $99,999,999.99' })
  price?: number;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  category?: string;

  @IsOptional()
  @IsBoolean()
  requiresStaff?: boolean;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(60)
  bufferBeforeMinutes?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(60)
  bufferAfterMinutes?: number;

  @IsOptional()
  @IsBoolean()
  active?: boolean;

  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}

export interface ServiceResponse {
  id: string;
  tenantId: string;
  name: string;
  description: string | null;
  durationMinutes: number;
  price: number | null;
  category: string | null;
  requiresStaff: boolean;
  bufferBeforeMinutes: number;
  bufferAfterMinutes: number;
  active: boolean;
  metadata: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

export interface ServiceListResponse {
  data: ServiceResponse[];
  total: number;
  page: number;
  limit: number;
}
