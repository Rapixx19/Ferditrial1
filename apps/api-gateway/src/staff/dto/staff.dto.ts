import {
  IsString,
  IsOptional,
  IsBoolean,
  IsUUID,
  IsObject,
  IsArray,
  IsEmail,
  MaxLength,
} from 'class-validator';
import { IsE164Phone } from '../../common/validators/phone.validator.js';

export class CreateStaffDto {
  @IsString()
  @MaxLength(255)
  name!: string;

  @IsOptional()
  @IsUUID()
  locationId?: string;

  @IsOptional()
  @IsUUID()
  userId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  role?: string;

  @IsOptional()
  @IsEmail()
  @MaxLength(255)
  email?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  @IsE164Phone({ message: 'phone must be in E.164 format (e.g., +1234567890)' })
  phone?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  specialties?: string[];

  @IsOptional()
  @IsObject()
  availabilityRules?: Record<string, unknown>;

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

export class UpdateStaffDto {
  @IsOptional()
  @IsString()
  @MaxLength(255)
  name?: string;

  @IsOptional()
  @IsUUID()
  locationId?: string | null;

  @IsOptional()
  @IsUUID()
  userId?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  role?: string;

  @IsOptional()
  @IsEmail()
  @MaxLength(255)
  email?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  @IsE164Phone({ message: 'phone must be in E.164 format (e.g., +1234567890)' })
  phone?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  specialties?: string[];

  @IsOptional()
  @IsObject()
  availabilityRules?: Record<string, unknown>;

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

export interface StaffResponse {
  id: string;
  tenantId: string;
  locationId: string | null;
  userId: string | null;
  name: string;
  role: string | null;
  email: string | null;
  phone: string | null;
  specialties: string[];
  availabilityRules: Record<string, unknown>;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface StaffListResponse {
  data: StaffResponse[];
  total: number;
  page: number;
  limit: number;
}
