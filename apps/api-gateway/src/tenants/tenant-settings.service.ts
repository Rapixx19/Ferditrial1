import { Injectable, Logger, NotFoundException, Optional } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service.js';
import { CacheService } from '../cache/cache.service.js';
import {
  UpdateTenantSettingsDto,
  TenantSettingsResponse,
  DEFAULT_TENANT_SETTINGS,
  SettingsCategory,
} from './dto/tenant-settings.dto.js';

/** Cache TTL for tenant settings (5 minutes) */
const SETTINGS_CACHE_TTL = 300;

/** Cache key prefix for tenant settings */
const SETTINGS_CACHE_PREFIX = 'tenant_settings';

/**
 * Service for managing tenant settings.
 * Settings are stored in the tenant's `settings` JSON column.
 * Includes caching for improved read performance.
 */
@Injectable()
export class TenantSettingsService {
  private readonly logger = new Logger(TenantSettingsService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly cacheService?: CacheService,
  ) {}

  /**
   * Generate cache key for tenant settings
   */
  private getCacheKey(tenantId: string): string {
    return `${SETTINGS_CACHE_PREFIX}:${tenantId}`;
  }

  /**
   * Invalidate cached settings for a tenant
   */
  private async invalidateCache(tenantId: string): Promise<void> {
    if (!this.cacheService) return;
    try {
      await this.cacheService.del(this.getCacheKey(tenantId));
      this.logger.debug(`Invalidated settings cache for tenant ${tenantId}`);
    } catch (error) {
      this.logger.warn(`Failed to invalidate settings cache for tenant ${tenantId}: ${error}`);
    }
  }

  /**
   * Get all settings for a tenant (with caching)
   */
  async getSettings(tenantId: string): Promise<TenantSettingsResponse> {
    // Try to get from cache first
    if (this.cacheService) {
      try {
        const cached = await this.cacheService.get(this.getCacheKey(tenantId));
        if (cached) {
          this.logger.debug(`Settings cache hit for tenant ${tenantId}`);
          return JSON.parse(cached);
        }
      } catch (error) {
        this.logger.warn(`Failed to get settings from cache: ${error}`);
      }
    }

    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { id: true, settings: true, updatedAt: true },
    });

    if (!tenant) {
      throw new NotFoundException('Tenant not found');
    }

    const storedSettings = (tenant.settings as Record<string, unknown>) || {};

    // Merge stored settings with defaults
    const settings: TenantSettingsResponse = {
      tenantId: tenant.id,
      general: {
        ...DEFAULT_TENANT_SETTINGS.general,
        ...((storedSettings.general as Record<string, unknown>) || {}),
      },
      notifications: {
        ...DEFAULT_TENANT_SETTINGS.notifications,
        ...((storedSettings.notifications as Record<string, unknown>) || {}),
      },
      ai: {
        ...DEFAULT_TENANT_SETTINGS.ai,
        ...((storedSettings.ai as Record<string, unknown>) || {}),
      },
      branding: {
        ...DEFAULT_TENANT_SETTINGS.branding,
        ...((storedSettings.branding as Record<string, unknown>) || {}),
      },
      security: {
        ...DEFAULT_TENANT_SETTINGS.security,
        ...((storedSettings.security as Record<string, unknown>) || {}),
      },
      custom: (storedSettings.custom as Record<string, unknown>) || {},
      updatedAt: tenant.updatedAt,
    };

    // Cache the result
    if (this.cacheService) {
      try {
        await this.cacheService.set(
          this.getCacheKey(tenantId),
          JSON.stringify(settings),
          SETTINGS_CACHE_TTL,
        );
        this.logger.debug(`Settings cached for tenant ${tenantId}`);
      } catch (error) {
        this.logger.warn(`Failed to cache settings: ${error}`);
      }
    }

    return settings;
  }

  /**
   * Get settings for a specific category
   */
  async getSettingsByCategory(
    tenantId: string,
    category: SettingsCategory,
  ): Promise<Record<string, unknown>> {
    const settings = await this.getSettings(tenantId);

    // Type-safe category access
    const settingsRecord = settings as unknown as Record<string, unknown>;
    return settingsRecord[category] as Record<string, unknown>;
  }

  /**
   * Update tenant settings
   */
  async updateSettings(
    tenantId: string,
    dto: UpdateTenantSettingsDto,
  ): Promise<TenantSettingsResponse> {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { id: true, settings: true },
    });

    if (!tenant) {
      throw new NotFoundException('Tenant not found');
    }

    const currentSettings = (tenant.settings as Record<string, unknown>) || {};

    // Deep merge the updates with current settings
    const updatedSettings: Record<string, unknown> = { ...currentSettings };

    if (dto.general) {
      updatedSettings.general = {
        ...((currentSettings.general as Record<string, unknown>) || {}),
        ...dto.general,
      };
    }

    if (dto.notifications) {
      updatedSettings.notifications = {
        ...((currentSettings.notifications as Record<string, unknown>) || {}),
        ...dto.notifications,
      };
    }

    if (dto.ai) {
      updatedSettings.ai = {
        ...((currentSettings.ai as Record<string, unknown>) || {}),
        ...dto.ai,
      };
    }

    if (dto.branding) {
      updatedSettings.branding = {
        ...((currentSettings.branding as Record<string, unknown>) || {}),
        ...dto.branding,
      };
    }

    if (dto.security) {
      updatedSettings.security = {
        ...((currentSettings.security as Record<string, unknown>) || {}),
        ...dto.security,
      };
    }

    if (dto.custom) {
      updatedSettings.custom = {
        ...((currentSettings.custom as Record<string, unknown>) || {}),
        ...dto.custom,
      };
    }

    // Update the tenant
    await this.prisma.tenant.update({
      where: { id: tenantId },
      data: { settings: updatedSettings as Prisma.InputJsonValue },
    });

    // Invalidate cache after update
    await this.invalidateCache(tenantId);

    this.logger.log(`Settings updated for tenant ${tenantId}`);

    return this.getSettings(tenantId);
  }

  /**
   * Update a specific setting category
   */
  async updateSettingsByCategory(
    tenantId: string,
    category: SettingsCategory,
    settings: Record<string, unknown>,
  ): Promise<TenantSettingsResponse> {
    const dto: UpdateTenantSettingsDto = {
      [category]: settings,
    };

    return this.updateSettings(tenantId, dto);
  }

  /**
   * Reset settings to defaults
   */
  async resetSettings(
    tenantId: string,
    categories?: SettingsCategory[],
  ): Promise<TenantSettingsResponse> {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { id: true, settings: true },
    });

    if (!tenant) {
      throw new NotFoundException('Tenant not found');
    }

    const currentSettings = (tenant.settings as Record<string, unknown>) || {};
    let updatedSettings: Record<string, unknown>;

    if (categories && categories.length > 0) {
      // Reset only specified categories
      updatedSettings = { ...currentSettings };
      const defaults = DEFAULT_TENANT_SETTINGS as Record<string, unknown>;
      for (const category of categories) {
        if (category === 'custom') {
          updatedSettings.custom = {};
        } else {
          updatedSettings[category] = defaults[category];
        }
      }
    } else {
      // Reset all settings
      updatedSettings = { ...DEFAULT_TENANT_SETTINGS, custom: {} };
    }

    await this.prisma.tenant.update({
      where: { id: tenantId },
      data: { settings: updatedSettings as Prisma.InputJsonValue },
    });

    // Invalidate cache after reset
    await this.invalidateCache(tenantId);

    this.logger.log(
      `Settings reset for tenant ${tenantId} (categories: ${categories?.join(', ') || 'all'})`,
    );

    return this.getSettings(tenantId);
  }
}
