import 'reflect-metadata';
import { Controller, Get, Post, Body, UseGuards, Request } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { OnboardingService } from './onboarding.service.js';
import {
  CompleteOnboardingDto,
  OnboardingStatusResponse,
  OnboardingCompleteResponse,
} from './dto/onboarding.dto.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { SkipRolesCheck } from '../common/decorators/skip-roles-check.decorator.js';

interface AuthenticatedRequest {
  user: {
    id: string;
    email: string;
    role: string;
    tenantId: string | null;
  };
}

/**
 * Controller for the business onboarding flow.
 *
 * Provides endpoints for:
 * - Checking onboarding status
 * - Completing onboarding (creating a business)
 */
@ApiTags('Onboarding')
@Controller('onboarding')
@UseGuards(JwtAuthGuard)
@SkipRolesCheck()
export class OnboardingController {
  constructor(private readonly onboardingService: OnboardingService) {}

  /**
   * Gets the current user's onboarding status.
   * Returns whether the user needs to complete onboarding.
   */
  @Get('status')
  async getStatus(@Request() req: AuthenticatedRequest): Promise<OnboardingStatusResponse> {
    return this.onboardingService.getStatus(req.user.id);
  }

  /**
   * Completes the onboarding flow by creating a business.
   * Creates a tenant and makes the current user the business owner.
   */
  @Post('complete')
  async completeOnboarding(
    @Request() req: AuthenticatedRequest,
    @Body() dto: CompleteOnboardingDto,
  ): Promise<OnboardingCompleteResponse> {
    return this.onboardingService.completeOnboarding(req.user.id, dto);
  }
}
