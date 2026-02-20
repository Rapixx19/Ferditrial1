import {
  Controller,
  Get,
  Patch,
  Post,
  Body,
  Param,
  UseGuards,
  HttpCode,
  HttpStatus,
  ForbiddenException,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { TenantSettingsService } from './tenant-settings.service.js';
import {
  UpdateTenantSettingsDto,
  TenantSettingsResponse,
} from './dto/tenant-settings.dto.js';
import type { SettingsCategory } from './dto/tenant-settings.dto.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../common/guards/roles.guard.js';
import { Roles, UserRoles } from '../common/decorators/roles.decorator.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';

interface AuthenticatedUser {
  id: string;
  tenantId: string;
  role: string;
}

/**
 * Controller for managing tenant settings.
 * All endpoints require authentication and admin role.
 */
@ApiTags('Tenant Settings')
@Controller('tenants/:tenantId/settings')
@UseGuards(JwtAuthGuard, RolesGuard)
export class TenantSettingsController {
  constructor(private readonly settingsService: TenantSettingsService) {}

  /**
   * Get all settings for a tenant
   */
  @Get()
  @Roles(UserRoles.PLATFORM_ADMIN, UserRoles.BUSINESS_OWNER)
  async getSettings(
    @Param('tenantId') tenantId: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<TenantSettingsResponse> {
    // Verify user belongs to this tenant
    this.verifyTenantAccess(user, tenantId);
    return this.settingsService.getSettings(tenantId);
  }

  /**
   * Get settings for a specific category
   */
  @Get(':category')
  @Roles(UserRoles.PLATFORM_ADMIN, UserRoles.BUSINESS_OWNER)
  async getSettingsByCategory(
    @Param('tenantId') tenantId: string,
    @Param('category') category: SettingsCategory,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<Record<string, unknown>> {
    this.verifyTenantAccess(user, tenantId);
    return this.settingsService.getSettingsByCategory(tenantId, category);
  }

  /**
   * Update tenant settings
   */
  @Patch()
  @Roles(UserRoles.PLATFORM_ADMIN, UserRoles.BUSINESS_OWNER)
  async updateSettings(
    @Param('tenantId') tenantId: string,
    @Body() dto: UpdateTenantSettingsDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<TenantSettingsResponse> {
    this.verifyTenantAccess(user, tenantId);
    return this.settingsService.updateSettings(tenantId, dto);
  }

  /**
   * Update settings for a specific category
   */
  @Patch(':category')
  @Roles(UserRoles.PLATFORM_ADMIN, UserRoles.BUSINESS_OWNER)
  async updateSettingsByCategory(
    @Param('tenantId') tenantId: string,
    @Param('category') category: SettingsCategory,
    @Body() settings: Record<string, unknown>,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<TenantSettingsResponse> {
    this.verifyTenantAccess(user, tenantId);
    return this.settingsService.updateSettingsByCategory(
      tenantId,
      category,
      settings,
    );
  }

  /**
   * Reset settings to defaults
   */
  @Post('reset')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRoles.PLATFORM_ADMIN, UserRoles.BUSINESS_OWNER)
  async resetSettings(
    @Param('tenantId') tenantId: string,
    @Body() body: { categories?: SettingsCategory[] },
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<TenantSettingsResponse> {
    this.verifyTenantAccess(user, tenantId);
    return this.settingsService.resetSettings(tenantId, body.categories);
  }

  /**
   * Verify user has access to the specified tenant
   */
  private verifyTenantAccess(user: AuthenticatedUser, tenantId: string): void {
    if (user.tenantId !== tenantId) {
      throw new ForbiddenException('Access denied: User does not belong to this tenant');
    }
  }
}
