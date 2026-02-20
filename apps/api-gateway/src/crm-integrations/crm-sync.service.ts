import { Injectable, NotFoundException, BadRequestException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../database/prisma.service.js';
import {
  CrmAdapter,
  CrmCredentials,
  CrmContact,
  SyncResult,
} from './adapters/crm-adapter.interface.js';
import { HubSpotAdapter } from './adapters/hubspot.adapter.js';
import { SalesforceAdapter } from './adapters/salesforce.adapter.js';
import { ZohoAdapter } from './adapters/zoho.adapter.js';
import { PipedriveAdapter } from './adapters/pipedrive.adapter.js';
import * as crypto from 'crypto';

export interface SyncOptions {
  direction?: 'push' | 'pull' | 'bidirectional';
  since?: Date;
  syncContacts?: boolean;
  syncAppointments?: boolean;
}

export interface CustomerSyncResult {
  created: number;
  updated: number;
  errors: string[];
}

@Injectable()
export class CrmSyncService {
  private readonly logger = new Logger(CrmSyncService.name);
  private readonly adapters: Map<string, CrmAdapter>;
  private readonly encryptionKey: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
    hubSpotAdapter: HubSpotAdapter,
    salesforceAdapter: SalesforceAdapter,
    zohoAdapter: ZohoAdapter,
    pipedriveAdapter: PipedriveAdapter,
  ) {
    // SECURITY: Encryption key must be set via ConfigService
    const envKey = this.configService.get<string>('CRM_ENCRYPTION_KEY');
    const isProduction = this.configService.get<string>('NODE_ENV') === 'production';

    if (!envKey) {
      if (isProduction) {
        throw new Error('CRM_ENCRYPTION_KEY environment variable is required in production');
      }
      this.logger.warn(
        'CRM_ENCRYPTION_KEY not set - using development fallback. DO NOT USE IN PRODUCTION!',
      );
      this.encryptionKey = 'dev-only-key-not-for-production!!';
    } else {
      if (envKey.length < 32) {
        throw new Error('CRM_ENCRYPTION_KEY must be at least 32 characters');
      }
      this.encryptionKey = envKey;
    }

    this.adapters = new Map<string, CrmAdapter>([
      ['hubspot', hubSpotAdapter],
      ['salesforce', salesforceAdapter],
      ['zoho', zohoAdapter],
      ['pipedrive', pipedriveAdapter],
    ]);
  }

  /**
   * Get available CRM adapters
   */
  getAvailableAdapters(): string[] {
    return Array.from(this.adapters.keys());
  }

  /**
   * Get adapter for a specific provider
   */
  getAdapter(provider: string): CrmAdapter {
    const adapter = this.adapters.get(provider.toLowerCase());
    if (!adapter) {
      throw new BadRequestException(`Unsupported CRM provider: ${provider}`);
    }
    return adapter;
  }

  /**
   * Test connection for a CRM integration
   */
  async testConnection(
    integrationId: string,
    tenantId: string,
  ): Promise<{ success: boolean; message: string }> {
    const integration = await this.prisma.crmIntegration.findFirst({
      where: { id: integrationId, tenantId },
    });

    if (!integration) {
      throw new NotFoundException('CRM integration not found');
    }

    if (!integration.credentialsEncrypted || !integration.provider) {
      return { success: false, message: 'No credentials configured' };
    }

    const adapter = this.getAdapter(integration.provider);
    const credentials = this.decryptCredentials(integration.credentialsEncrypted);

    return adapter.testConnection(credentials);
  }

  /**
   * Sync customers from CRM to local database
   */
  async syncCustomersFromCrm(
    integrationId: string,
    tenantId: string,
    since?: Date,
  ): Promise<CustomerSyncResult> {
    const integration = await this.prisma.crmIntegration.findFirst({
      where: { id: integrationId, tenantId },
    });

    if (!integration) {
      throw new NotFoundException('CRM integration not found');
    }

    if (!integration.credentialsEncrypted || !integration.provider) {
      throw new BadRequestException('No credentials configured');
    }

    if (!integration.syncEnabled) {
      throw new BadRequestException('Sync is disabled for this integration');
    }

    const adapter = this.getAdapter(integration.provider);
    const credentials = this.decryptCredentials(integration.credentialsEncrypted);
    const fieldMappings = (integration.fieldMappings as Record<string, string>) || {};

    // Update sync status
    await this.prisma.crmIntegration.update({
      where: { id: integrationId },
      data: { syncStatus: 'in_progress', lastSyncAt: new Date() },
    });

    const result: CustomerSyncResult = { created: 0, updated: 0, errors: [] };

    try {
      const contacts = await adapter.fetchContacts(credentials, since);

      for (const contact of contacts) {
        try {
          await this.upsertCustomerFromContact(tenantId, contact, fieldMappings, result);
        } catch (err) {
          result.errors.push(`Failed to sync contact ${contact.externalId}: ${err}`);
        }
      }

      // Update sync status
      await this.prisma.crmIntegration.update({
        where: { id: integrationId },
        data: { syncStatus: result.errors.length === 0 ? 'completed' : 'completed_with_errors' },
      });

      this.logger.log(
        `CRM sync completed: ${result.created} created, ${result.updated} updated, ${result.errors.length} errors`,
      );
    } catch (error) {
      await this.prisma.crmIntegration.update({
        where: { id: integrationId },
        data: { syncStatus: 'failed' },
      });
      throw error;
    }

    return result;
  }

  /**
   * Push a customer to the CRM
   */
  async pushCustomerToCrm(
    integrationId: string,
    tenantId: string,
    customerId: string,
  ): Promise<CrmContact> {
    const integration = await this.prisma.crmIntegration.findFirst({
      where: { id: integrationId, tenantId },
    });

    if (!integration) {
      throw new NotFoundException('CRM integration not found');
    }

    if (!integration.credentialsEncrypted || !integration.provider) {
      throw new BadRequestException('No credentials configured');
    }

    const customer = await this.prisma.customer.findFirst({
      where: { id: customerId, tenantId },
    });

    if (!customer) {
      throw new NotFoundException('Customer not found');
    }

    const adapter = this.getAdapter(integration.provider);
    const credentials = this.decryptCredentials(integration.credentialsEncrypted);

    // Check if customer already has a CRM ID in preferences
    const preferences = (customer.preferences as Record<string, unknown>) || {};
    const crmIds = (preferences.crmIds as Record<string, string>) || {};
    const existingCrmId = crmIds[integration.provider];

    let crmContact: CrmContact;

    if (existingCrmId) {
      crmContact = await adapter.updateContact(credentials, existingCrmId, {
        name: customer.name || undefined,
        email: customer.email,
        phone: customer.phone,
      });
    } else {
      crmContact = await adapter.pushContact(credentials, {
        name: customer.name || 'Unknown',
        email: customer.email,
        phone: customer.phone,
      });

      // Store the CRM ID in customer preferences
      await this.prisma.customer.update({
        where: { id: customerId },
        data: {
          preferences: {
            ...preferences,
            crmIds: { ...crmIds, [integration.provider]: crmContact.externalId },
          },
        },
      });
    }

    return crmContact;
  }

  /**
   * Full sync operation
   */
  async fullSync(
    integrationId: string,
    tenantId: string,
    options?: SyncOptions,
  ): Promise<SyncResult> {
    const integration = await this.prisma.crmIntegration.findFirst({
      where: { id: integrationId, tenantId },
    });

    if (!integration) {
      throw new NotFoundException('CRM integration not found');
    }

    if (!integration.credentialsEncrypted || !integration.provider) {
      throw new BadRequestException('No credentials configured');
    }

    const adapter = this.getAdapter(integration.provider);
    const credentials = this.decryptCredentials(integration.credentialsEncrypted);
    const fieldMappings = (integration.fieldMappings as Record<string, string>) || {};

    return adapter.sync(credentials, {
      direction: options?.direction,
      since: options?.since,
      fieldMappings,
    });
  }

  private async upsertCustomerFromContact(
    tenantId: string,
    contact: CrmContact,
    _fieldMappings: Record<string, string>,
    result: CustomerSyncResult,
  ): Promise<void> {
    // Try to find existing customer by email
    let customer = contact.email
      ? await this.prisma.customer.findFirst({
          where: { tenantId, email: contact.email },
        })
      : null;

    // If not found by email, try by phone
    if (!customer && contact.phone) {
      customer = await this.prisma.customer.findFirst({
        where: { tenantId, phone: contact.phone },
      });
    }

    if (customer) {
      // Update existing customer
      await this.prisma.customer.update({
        where: { id: customer.id },
        data: {
          name: contact.name,
          email: contact.email,
          phone: contact.phone,
        },
      });
      result.updated++;
    } else {
      // Create new customer
      await this.prisma.customer.create({
        data: {
          tenantId,
          name: contact.name,
          email: contact.email,
          phone: contact.phone,
          preferences: {
            crmExternalId: contact.externalId,
            crmSource: 'crm_sync',
          },
        },
      });
      result.created++;
    }
  }

  private decryptCredentials(encryptedCredentials: string): CrmCredentials {
    try {
      const [ivHex, encrypted] = encryptedCredentials.split(':');
      const iv = Buffer.from(ivHex, 'hex');
      const key = crypto.scryptSync(this.encryptionKey, 'salt', 32);
      const decipher = crypto.createDecipheriv('aes-256-cbc', key, iv);
      let decrypted = decipher.update(encrypted, 'hex', 'utf8');
      decrypted += decipher.final('utf8');
      return JSON.parse(decrypted);
    } catch {
      throw new BadRequestException('Failed to decrypt credentials');
    }
  }
}
