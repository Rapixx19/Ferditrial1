import 'reflect-metadata';
import { IsString, IsOptional, IsUUID, IsObject, MaxLength, MinLength, Matches, IsIn, IsEmail, IsUrl } from 'class-validator';
import { IsE164Phone } from '../../common/validators/phone.validator.js';

/**
 * DTO for completing the business onboarding flow.
 * This creates a tenant, associates the user as the business owner,
 * provisions a phone number, creates a default location, and seeds
 * industry knowledge.
 */
export class CompleteOnboardingDto {
  @IsString()
  @MaxLength(255)
  businessName!: string;

  @IsOptional()
  @IsString()
  @MinLength(3, { message: 'subdomain must be at least 3 characters' })
  @MaxLength(100)
  @Matches(/^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/, {
    message: 'subdomain must start and end with a letter or number, and contain only lowercase letters, numbers, and hyphens',
  })
  subdomain?: string;

  @IsOptional()
  @IsUUID()
  industryId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  @IsE164Phone({ message: 'phoneNumber must be in E.164 format (e.g., +1234567890)' })
  phoneNumber?: string;

  @IsOptional()
  @IsObject()
  businessHours?: Record<string, { open: string; close: string }>;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  timezone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  @IsE164Phone({ message: 'transferNumber must be in E.164 format (e.g., +1234567890)' })
  transferNumber?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  address?: string;

  @IsOptional()
  @IsEmail()
  @MaxLength(255)
  email?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  @IsUrl({ require_protocol: true }, { message: 'website must be a valid URL with protocol (e.g., https://example.com)' })
  website?: string;

  @IsOptional()
  @IsString()
  @IsIn(['en', 'es', 'de'])
  language?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  greeting?: string;

  @IsOptional()
  @IsString()
  @IsIn(['professional', 'friendly', 'casual'])
  tone?: string;
}

export interface OnboardingStatusResponse {
  needsOnboarding: boolean;
  hasCompletedOnboarding: boolean;
  user: {
    id: string;
    email: string;
    name: string | null;
    role: string;
    tenantId: string | null;
  };
  tenant?: {
    id: string;
    name: string;
    subdomain: string | null;
  };
}

export interface OnboardingCompleteResponse {
  success: boolean;
  message: string;
  user: {
    id: string;
    email: string;
    name: string | null;
    role: string;
    tenantId: string;
  };
  tenant: {
    id: string;
    name: string;
    subdomain: string | null;
  };
}
