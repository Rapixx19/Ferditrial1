/**
 * apps/api-gateway/src/widget/services/widget-config.service.ts
 *
 * Purpose: Widget configuration retrieval service
 * Responsibilities:
 *   - Build widget configuration for client
 *   - Determine enabled features based on tenant settings
 *   - Provide theme and UI configuration
 */

import { Injectable, Logger } from '@nestjs/common';
import type { WidgetConfig, WidgetFeatures } from '../dto/widget.dto.js';

/**
 * Tenant data needed for widget config
 */
interface TenantInfo {
  id: string;
  name: string;
  settings: Record<string, unknown>;
}

/**
 * Widget installation data
 */
interface WidgetInstallationInfo {
  theme: string;
  settings: Record<string, unknown>;
}

/**
 * Service for building widget configuration.
 * Returns the configuration that will be sent to the widget client.
 */
@Injectable()
export class WidgetConfigService {
  private readonly logger = new Logger(WidgetConfigService.name);

  /**
   * Builds the widget configuration for a tenant.
   *
   * @param tenant - Tenant information
   * @param installation - Widget installation settings
   * @returns Widget configuration object
   */
  getWidgetConfig(tenant: TenantInfo, installation: WidgetInstallationInfo): WidgetConfig {
    const features = this.determineFeatures(tenant.settings, installation.settings);
    const theme = this.normalizeTheme(installation.theme);

    // Merge tenant and installation settings for widget-specific config
    const widgetSettings = this.buildWidgetSettings(tenant.settings, installation.settings);

    this.logger.debug(
      `Widget config built for restaurant ${tenant.id}: theme=${theme}, features=${JSON.stringify(features)}`,
    );

    return {
      restaurantId: tenant.id,
      restaurantName: tenant.name,
      theme,
      features,
      settings: widgetSettings,
    };
  }

  /**
   * Determines which features are enabled for the widget.
   * Features can be enabled/disabled at tenant or installation level.
   *
   * @param tenantSettings - Tenant-level settings
   * @param installationSettings - Widget installation settings
   * @returns Feature flags for the widget
   */
  private determineFeatures(
    tenantSettings: Record<string, unknown>,
    installationSettings: Record<string, unknown>,
  ): WidgetFeatures {
    // Default features - most are enabled by default
    const defaults: WidgetFeatures = {
      booking: true,
      faq: true,
      chat: true,
      calls: false, // Calls require additional setup
    };

    // Check tenant settings for feature overrides
    const tenantFeatures = (tenantSettings.widgetFeatures || {}) as Partial<WidgetFeatures>;

    // Check installation settings for feature overrides
    const installationFeatures = (installationSettings.features || {}) as Partial<WidgetFeatures>;

    // Merge: installation settings override tenant settings override defaults
    return {
      booking: this.resolveFeature('booking', defaults, tenantFeatures, installationFeatures),
      faq: this.resolveFeature('faq', defaults, tenantFeatures, installationFeatures),
      chat: this.resolveFeature('chat', defaults, tenantFeatures, installationFeatures),
      calls: this.resolveFeature('calls', defaults, tenantFeatures, installationFeatures),
    };
  }

  /**
   * Resolves a feature flag from multiple sources.
   * Priority: installation > tenant > default
   */
  private resolveFeature(
    feature: keyof WidgetFeatures,
    defaults: WidgetFeatures,
    tenantFeatures: Partial<WidgetFeatures>,
    installationFeatures: Partial<WidgetFeatures>,
  ): boolean {
    if (typeof installationFeatures[feature] === 'boolean') {
      return installationFeatures[feature];
    }
    if (typeof tenantFeatures[feature] === 'boolean') {
      return tenantFeatures[feature];
    }
    return defaults[feature];
  }

  /**
   * Normalizes theme value to valid options.
   */
  private normalizeTheme(theme: string): string {
    const validThemes = ['light', 'dark', 'auto'];
    const normalized = theme?.toLowerCase() || 'light';
    return validThemes.includes(normalized) ? normalized : 'light';
  }

  /**
   * Builds widget-specific settings from tenant and installation config.
   * Only includes settings that are safe to expose to the client.
   */
  private buildWidgetSettings(
    tenantSettings: Record<string, unknown>,
    installationSettings: Record<string, unknown>,
  ): Record<string, unknown> {
    // Only include safe, client-facing settings
    const safeSettings: Record<string, unknown> = {};

    // Branding settings
    if (tenantSettings.branding && typeof tenantSettings.branding === 'object') {
      const branding = tenantSettings.branding as Record<string, unknown>;
      safeSettings.branding = {
        primaryColor: branding.primaryColor || '#3B82F6',
        logoUrl: branding.logoUrl,
        companyName: branding.companyName,
      };
    }

    // Widget UI settings
    if (installationSettings.ui && typeof installationSettings.ui === 'object') {
      const ui = installationSettings.ui as Record<string, unknown>;
      safeSettings.ui = {
        position: ui.position || 'bottom-right',
        greeting: ui.greeting,
        placeholder: ui.placeholder,
      };
    }

    // Business hours (if configured)
    if (tenantSettings.businessHours) {
      safeSettings.businessHours = tenantSettings.businessHours;
    }

    // Locale settings
    safeSettings.locale = tenantSettings.locale || 'en';
    safeSettings.timezone = tenantSettings.timezone || 'UTC';

    return safeSettings;
  }
}
