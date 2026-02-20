import 'reflect-metadata';
import { IsEmail, IsString, MinLength, MaxLength, IsOptional, IsUUID, IsBoolean } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsStrongPassword, MIN_PASSWORD_LENGTH } from '../../common/validators/password.validator.js';

export class LoginDto {
  @ApiProperty({
    description: 'User email address',
    example: 'john.doe@example.com',
  })
  @IsEmail()
  email!: string;

  @ApiProperty({
    description: 'User password',
    example: 'SecureP@ss123!',
    minLength: MIN_PASSWORD_LENGTH,
  })
  @IsString()
  @MinLength(MIN_PASSWORD_LENGTH, { message: `password must be at least ${MIN_PASSWORD_LENGTH} characters` })
  @MaxLength(128, { message: 'password must not exceed 128 characters' })
  password!: string;

  @ApiPropertyOptional({
    description: 'Keep the user logged in for extended period',
    example: false,
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  rememberMe?: boolean;
}

export class RegisterDto {
  @ApiProperty({
    description: 'User email address',
    example: 'john.doe@example.com',
  })
  @IsEmail()
  email!: string;

  @ApiProperty({
    description: 'User password (must contain uppercase, lowercase, number, and special character)',
    example: 'SecureP@ss123!',
    minLength: MIN_PASSWORD_LENGTH,
  })
  @IsString()
  @MinLength(MIN_PASSWORD_LENGTH, { message: `password must be at least ${MIN_PASSWORD_LENGTH} characters` })
  @MaxLength(128, { message: 'password must not exceed 128 characters' })
  @IsStrongPassword({
    message:
      'password must contain at least one uppercase letter, one lowercase letter, one number, and one special character',
  })
  password!: string;

  @ApiProperty({
    description: 'User first name',
    example: 'John',
    minLength: 2,
  })
  @IsString()
  @MinLength(2)
  firstName!: string;

  @ApiProperty({
    description: 'User last name',
    example: 'Doe',
    minLength: 2,
  })
  @IsString()
  @MinLength(2)
  lastName!: string;

  @ApiPropertyOptional({
    description: 'Tenant ID to associate user with an existing business',
    example: 'f47ac10b-58cc-4372-a567-0e02b2c3d479',
  })
  @IsOptional()
  @IsUUID()
  tenantId?: string;
}

export class RefreshTokenDto {
  @ApiProperty({
    description: 'Refresh token to obtain new access token',
    example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
  })
  @IsString()
  refreshToken!: string;
}

export class ResetPasswordDto {
  @ApiProperty({
    description: 'Email address to send password reset link',
    example: 'john.doe@example.com',
  })
  @IsEmail()
  email!: string;
}

export class SetNewPasswordDto {
  @ApiProperty({
    description: 'Password reset token from email',
    example: 'abc123def456...',
  })
  @IsString()
  token!: string;

  @ApiProperty({
    description: 'New password (must meet strength requirements)',
    example: 'NewSecureP@ss123!',
    minLength: MIN_PASSWORD_LENGTH,
  })
  @IsString()
  @MinLength(MIN_PASSWORD_LENGTH, { message: `password must be at least ${MIN_PASSWORD_LENGTH} characters` })
  @MaxLength(128, { message: 'password must not exceed 128 characters' })
  @IsStrongPassword({
    message:
      'password must contain at least one uppercase letter, one lowercase letter, one number, and one special character',
  })
  password!: string;
}

export class ChangePasswordDto {
  @ApiProperty({
    description: 'Current password for verification',
    example: 'OldSecureP@ss123!',
  })
  @IsString()
  @MinLength(1)
  currentPassword!: string;

  @ApiProperty({
    description: 'New password (must meet strength requirements)',
    example: 'NewSecureP@ss123!',
    minLength: MIN_PASSWORD_LENGTH,
  })
  @IsString()
  @MinLength(MIN_PASSWORD_LENGTH, { message: `newPassword must be at least ${MIN_PASSWORD_LENGTH} characters` })
  @MaxLength(128, { message: 'newPassword must not exceed 128 characters' })
  @IsStrongPassword({
    message:
      'newPassword must contain at least one uppercase letter, one lowercase letter, one number, and one special character',
  })
  newPassword!: string;
}

export interface JwtPayload {
  sub: string;
  email: string;
  role: string;
  tenantId: string | null;
  iat?: number;
  exp?: number;
}

export interface AuthUserInfo {
  id: string;
  email: string;
  name: string;
  role: string;
  tenantId: string | null;
}

export interface AuthTenantInfo {
  id: string;
  name: string;
  subdomain: string | null;
  industryId: string | null;
  phoneNumber: string | null;
  whatsappNumber: string | null;
  settings: unknown;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  user: AuthUserInfo;
  tenant: AuthTenantInfo | null;
}

/**
 * Auth response without refresh token (sent via httpOnly cookie instead)
 * Used for API responses where refresh token is in cookie
 */
export type AuthResponseWithoutRefreshToken = Omit<AuthResponse, 'refreshToken'>;

/**
 * Helper function to strip refreshToken from response (type-safe)
 */
export function stripRefreshToken(response: AuthResponse): AuthResponseWithoutRefreshToken {
  const { refreshToken: _, ...rest } = response;
  return rest;
}

/**
 * Combined registration + onboarding DTO.
 * This creates a user account and immediately provisions their business.
 */
export class RegisterWithOnboardingDto {
  @ApiProperty({
    description: 'User email address',
    example: 'john.doe@example.com',
  })
  @IsEmail()
  email!: string;

  @ApiProperty({
    description: 'User password (must meet strength requirements)',
    example: 'SecureP@ss123!',
    minLength: MIN_PASSWORD_LENGTH,
  })
  @IsString()
  @MinLength(MIN_PASSWORD_LENGTH, { message: `password must be at least ${MIN_PASSWORD_LENGTH} characters` })
  @MaxLength(128, { message: 'password must not exceed 128 characters' })
  @IsStrongPassword({
    message:
      'password must contain at least one uppercase letter, one lowercase letter, one number, and one special character',
  })
  password!: string;

  @ApiProperty({
    description: 'User first name',
    example: 'John',
    minLength: 2,
  })
  @IsString()
  @MinLength(2)
  firstName!: string;

  @ApiProperty({
    description: 'User last name',
    example: 'Doe',
    minLength: 2,
  })
  @IsString()
  @MinLength(2)
  lastName!: string;

  @ApiProperty({
    description: 'Business name for the new tenant',
    example: 'Acme Dental Clinic',
    minLength: 2,
    maxLength: 255,
  })
  @IsString()
  @MinLength(2)
  @MaxLength(255)
  businessName!: string;

  @ApiPropertyOptional({
    description: 'Industry ID for business categorization',
    example: 'healthcare-dental',
  })
  @IsOptional()
  @IsString()
  industryId?: string;

  @ApiPropertyOptional({
    description: 'Business phone number',
    example: '+14155551234',
  })
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiPropertyOptional({
    description: 'Business address',
    example: '123 Main St, Suite 100, San Francisco, CA 94105',
    maxLength: 500,
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  address?: string;

  @ApiPropertyOptional({
    description: 'Preferred language code for AI interactions',
    example: 'en',
    default: 'en',
  })
  @IsOptional()
  @IsString()
  language?: string;

  @ApiPropertyOptional({
    description: 'AI conversation tone',
    example: 'professional',
    enum: ['professional', 'friendly', 'casual'],
  })
  @IsOptional()
  @IsString()
  tone?: string;

  @ApiPropertyOptional({
    description: 'Custom greeting for AI receptionist',
    example: 'Hello! Thank you for calling Acme Dental. How may I help you today?',
    maxLength: 1000,
  })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  greeting?: string;
}

/**
 * DTO for resending verification email
 */
export class SendVerificationDto {
  @ApiProperty({
    description: 'Email address to send verification email to',
    example: 'john.doe@example.com',
  })
  @IsEmail()
  email!: string;
}

/**
 * DTO for verifying email with token
 */
export class VerifyEmailDto {
  @ApiProperty({
    description: 'Email verification token',
    example: 'a1b2c3d4e5f6...',
  })
  @IsString()
  token!: string;
}

/**
 * Response for registration (before email verification)
 */
export interface RegisterResponse {
  message: string;
  userId: string;
}
