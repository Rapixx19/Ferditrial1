import {
  Controller,
  Get,
  Post,
  HttpCode,
  HttpStatus,
  Res,
  UseGuards,
  InternalServerErrorException,
  VERSION_NEUTRAL,
  SetMetadata,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import type { Response } from 'express';
import { Public } from '../auth/decorators/public.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { Roles, UserRoles } from '../common/decorators/roles.decorator.js';
import { SkipRolesCheck } from '../common/decorators/skip-roles-check.decorator.js';
import { SKIP_TENANT_CHECK_KEY } from '../common/guards/tenant.guard.js';
import { HealthService } from './health.service.js';

// Decorator to skip tenant check for health endpoints
const SkipTenantCheck = () => SetMetadata(SKIP_TENANT_CHECK_KEY, true);
import type { LivenessResponse, ReadinessResponse } from './dto/health.dto.js';

@ApiTags('Health')
@Controller({ path: 'health', version: VERSION_NEUTRAL })
@SkipThrottle()
@SkipRolesCheck()
@SkipTenantCheck()
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  /**
   * Basic liveness check endpoint
   * Returns 200 OK if the server is running
   * Used by load balancers for basic health verification
   *
   * GET /health
   */
  @Get()
  @Public()
  @HttpCode(HttpStatus.OK)
  getLiveness(): LivenessResponse {
    return this.healthService.getLiveness();
  }

  /**
   * Readiness check endpoint
   * Verifies database connectivity and memory health
   * Returns overall status and individual component statuses
   *
   * Returns 200 when healthy, 503 when unhealthy.
   * Load balancers rely on HTTP status codes to route traffic.
   *
   * GET /health/ready
   */
  @Get('ready')
  @Public()
  async getReadiness(@Res({ passthrough: true }) res: Response): Promise<ReadinessResponse> {
    const result = await this.healthService.getReadiness();

    if (result.status === 'unhealthy') {
      res.status(HttpStatus.SERVICE_UNAVAILABLE);
    }

    return result;
  }

  /**
   * Test endpoint that triggers an error for Sentry verification.
   * Only accessible to platform admins.
   * Used during pre-launch verification to confirm Sentry is capturing errors.
   *
   * POST /health/test-error
   */
  @Post('test-error')
  @UseGuards(JwtAuthGuard)
  @Roles(UserRoles.PLATFORM_ADMIN)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Trigger test error for Sentry verification',
    description: 'Throws a test error that should be captured by Sentry. Admin only.',
  })
  @ApiResponse({ status: 500, description: 'Test error thrown for Sentry' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - admin only' })
  triggerTestError(): never {
    throw new InternalServerErrorException(
      'Pre-launch verification test error - this should appear in Sentry',
    );
  }
}
