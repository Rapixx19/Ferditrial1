/**
 * apps/api-gateway/src/widget/widget.controller.ts
 *
 * Purpose: HTTP endpoints for widget operations
 * Responsibilities:
 *   - Public widget init endpoint
 *   - Dashboard widget management endpoints
 *   - Request validation and error handling
 */

import {
  Controller,
  Post,
  Get,
  Patch,
  Body,
  Headers,
  Req,
  Res,
  HttpCode,
  HttpStatus,
  VERSION_NEUTRAL,
} from '@nestjs/common';
import type { Response } from 'express';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiHeader } from '@nestjs/swagger';
import { SkipThrottle, Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { Public } from '../auth/decorators/public.decorator.js';
import { SkipRolesCheck } from '../common/decorators/skip-roles-check.decorator.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { Roles, UserRoles } from '../common/decorators/roles.decorator.js';
import { WidgetService } from './widget.service.js';
import {
  WidgetInitRequestDto,
  WidgetInitResponseDto,
  UpdateWidgetInstallationDto,
  WidgetInstallationResponseDto,
} from './dto/widget.dto.js';

/**
 * JWT payload structure for authenticated users
 */
interface JwtUser {
  id: string;
  email: string;
  tenantId: string | null;
  role: string;
}

@ApiTags('Widget')
@Controller({ path: 'widget', version: VERSION_NEUTRAL })
export class WidgetController {
  constructor(private readonly widgetService: WidgetService) {}

  /**
   * Initialize a widget session.
   * This is a public endpoint called by the embedded widget.
   *
   * POST /widget/init
   *
   * Security:
   * - Validates tenant exists and is active
   * - Validates widget is enabled for tenant
   * - Validates Origin header against allowed domains
   * - Returns signed short-lived session token
   */
  @Post('init')
  @Public()
  @SkipRolesCheck()
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 30, ttl: 60000 } }) // 30 requests per minute
  @ApiOperation({
    summary: 'Initialize widget session',
    description:
      'Initializes a widget session for a tenant. ' +
      'Validates the requesting domain against the allowed domains list. ' +
      'Returns a signed session token and widget configuration.',
  })
  @ApiHeader({
    name: 'Origin',
    description: 'Origin of the request (automatically sent by browsers)',
    required: true,
  })
  @ApiResponse({
    status: 200,
    description: 'Widget initialized successfully',
    type: WidgetInitResponseDto,
  })
  @ApiResponse({ status: 403, description: 'Domain not allowed or widget disabled' })
  @ApiResponse({ status: 404, description: 'Tenant not found or widget not configured' })
  @ApiResponse({ status: 429, description: 'Rate limit exceeded' })
  async initWidget(
    @Body() dto: WidgetInitRequestDto,
    @Headers('origin') origin: string | undefined,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<WidgetInitResponseDto> {
    const ipAddress = this.getClientIp(request);
    const userAgent = request.headers['user-agent'];

    // Initialize widget - this validates origin against allowed domains
    // If validation fails, it throws ForbiddenException (no CORS header set)
    const result = await this.widgetService.initializeWidget(
      dto.restaurantId,
      origin,
      ipAddress,
      userAgent,
    );

    // Only set CORS header with exact origin AFTER successful validation
    // Never use wildcard (*) - always echo back the validated origin
    if (origin) {
      response.setHeader('Access-Control-Allow-Origin', origin);
      response.setHeader('Access-Control-Allow-Credentials', 'true');
    }

    return result;
  }

  /**
   * Get widget installation for current tenant (dashboard).
   *
   * GET /api/v1/widget/installation
   */
  @Get('installation')
  @ApiBearerAuth('JWT-auth')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.STAFF_MANAGER)
  @ApiOperation({
    summary: 'Get widget installation',
    description: 'Returns the widget installation configuration for the current tenant.',
  })
  @ApiResponse({
    status: 200,
    description: 'Widget installation data',
    type: WidgetInstallationResponseDto,
  })
  @ApiResponse({ status: 404, description: 'Widget not configured' })
  async getInstallation(
    @CurrentUser() user: JwtUser,
  ): Promise<WidgetInstallationResponseDto | null> {
    if (!user.tenantId) {
      return null;
    }
    return this.widgetService.getWidgetInstallation(user.tenantId);
  }

  /**
   * Create or update widget installation (dashboard).
   *
   * PATCH /api/v1/widget/installation
   */
  @Patch('installation')
  @ApiBearerAuth('JWT-auth')
  @Roles(UserRoles.BUSINESS_OWNER)
  @ApiOperation({
    summary: 'Update widget installation',
    description:
      'Creates or updates widget installation settings. ' +
      'Only business owners can modify widget settings.',
  })
  @ApiResponse({
    status: 200,
    description: 'Widget installation updated',
    type: WidgetInstallationResponseDto,
  })
  @ApiResponse({ status: 400, description: 'Invalid domain format' })
  @ApiResponse({ status: 403, description: 'Not authorized' })
  async updateInstallation(
    @CurrentUser() user: JwtUser,
    @Body() dto: UpdateWidgetInstallationDto,
  ): Promise<WidgetInstallationResponseDto> {
    if (!user.tenantId) {
      throw new Error('Tenant ID is required');
    }
    return this.widgetService.upsertWidgetInstallation(user.tenantId, dto, user.id);
  }

  /**
   * Extracts client IP from request, handling proxies.
   */
  private getClientIp(request: Request): string {
    const forwarded = request.headers['x-forwarded-for'];
    if (typeof forwarded === 'string') {
      return forwarded.split(',')[0].trim();
    }
    if (Array.isArray(forwarded)) {
      return forwarded[0];
    }
    return request.ip || request.socket.remoteAddress || 'unknown';
  }
}
