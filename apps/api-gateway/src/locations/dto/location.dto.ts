import { IsString, IsOptional, IsBoolean, IsObject, MaxLength } from 'class-validator';
import { IsE164Phone } from '../../common/validators/phone.validator.js';

export class CreateLocationDto {
  @IsString()
  @MaxLength(255)
  name!: string;

  @IsOptional()
  @IsString()
  address?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  @IsE164Phone({ message: 'phoneNumber must be in E.164 format (e.g., +1234567890)' })
  phoneNumber?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  timezone?: string;

  @IsOptional()
  @IsObject()
  settings?: Record<string, unknown>;

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

export class UpdateLocationDto {
  @IsOptional()
  @IsString()
  @MaxLength(255)
  name?: string;

  @IsOptional()
  @IsString()
  address?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  @IsE164Phone({ message: 'phoneNumber must be in E.164 format (e.g., +1234567890)' })
  phoneNumber?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  timezone?: string;

  @IsOptional()
  @IsObject()
  settings?: Record<string, unknown>;

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

export interface LocationResponse {
  id: string;
  tenantId: string;
  name: string;
  address: string | null;
  phoneNumber: string | null;
  timezone: string | null;
  settings: Record<string, unknown>;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface LocationListResponse {
  data: LocationResponse[];
  total: number;
  page: number;
  limit: number;
}
