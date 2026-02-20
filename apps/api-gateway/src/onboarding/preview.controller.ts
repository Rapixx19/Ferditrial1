import 'reflect-metadata';
import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Public } from '../auth/decorators/public.decorator.js';
import { AuthRateLimitGuard } from '../auth/guards/auth-rate-limit.guard.js';
import { RateLimit } from '../auth/decorators/rate-limit.decorator.js';
import { AdminOnboardingService } from './admin-onboarding.service.js';
import { TenantPreviewData } from './dto/admin-onboarding.dto.js';

@ApiTags('Preview')
@Controller('preview')
export class PreviewController {
  constructor(
    private readonly adminOnboardingService: AdminOnboardingService,
  ) {}

  /**
   * Public endpoint to validate a preview token and return tenant config summary.
   * No authentication required — the token IS the auth.
   * Rate limited to prevent abuse.
   */
  @Public()
  @Get(':token')
  @UseGuards(AuthRateLimitGuard)
  @RateLimit({ limit: 10, ttl: 60 }) // 10 requests per minute
  async getPreview(
    @Param('token') token: string,
  ): Promise<TenantPreviewData> {
    return this.adminOnboardingService.getPreviewData(token);
  }
}
