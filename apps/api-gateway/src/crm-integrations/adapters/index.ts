export * from './crm-adapter.interface.js';
export * from './hubspot.adapter.js';
export * from './salesforce.adapter.js';
export * from './zoho.adapter.js';
export * from './pipedrive.adapter.js';

import { CrmAdapter } from './crm-adapter.interface.js';
import { HubSpotAdapter } from './hubspot.adapter.js';
import { SalesforceAdapter } from './salesforce.adapter.js';
import { ZohoAdapter } from './zoho.adapter.js';
import { PipedriveAdapter } from './pipedrive.adapter.js';

/**
 * CRM Provider types supported by the system
 */
export type CrmProviderType = 'hubspot' | 'salesforce' | 'zoho' | 'pipedrive';

/**
 * Map of CRM provider types to their adapter classes
 * Note: These adapters require ConfigService injection via NestJS DI
 * The `any[]` for constructor args is required since TypeScript cannot express
 * "any constructor" without it in factory patterns like this.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const CRM_ADAPTER_MAP: Record<CrmProviderType, new (...args: any[]) => CrmAdapter> = {
  hubspot: HubSpotAdapter,
  salesforce: SalesforceAdapter,
  zoho: ZohoAdapter,
  pipedrive: PipedriveAdapter,
};

/**
 * Get a CRM adapter instance by provider type
 * Note: For dependency injection, prefer using NestJS module providers
 * This function is useful for dynamic adapter selection
 *
 * @param type - The CRM provider type
 * @param adapters - Map of available adapter instances
 * @returns The corresponding CRM adapter or undefined
 */
export function getCrmAdapterByType(
  type: CrmProviderType | string,
  adapters: {
    hubspot?: HubSpotAdapter;
    salesforce?: SalesforceAdapter;
    zoho?: ZohoAdapter;
    pipedrive?: PipedriveAdapter;
  },
): CrmAdapter | undefined {
  switch (type.toLowerCase()) {
    case 'hubspot':
      return adapters.hubspot;
    case 'salesforce':
      return adapters.salesforce;
    case 'zoho':
      return adapters.zoho;
    case 'pipedrive':
      return adapters.pipedrive;
    default:
      return undefined;
  }
}

/**
 * Check if a provider type is supported
 *
 * @param type - The provider type to check
 * @returns True if the provider type is supported
 */
export function isSupportedCrmProvider(type: string): type is CrmProviderType {
  return ['hubspot', 'salesforce', 'zoho', 'pipedrive'].includes(type.toLowerCase());
}

/**
 * Get all supported CRM provider types
 *
 * @returns Array of supported CRM provider types
 */
export function getSupportedCrmProviders(): CrmProviderType[] {
  return ['hubspot', 'salesforce', 'zoho', 'pipedrive'];
}
