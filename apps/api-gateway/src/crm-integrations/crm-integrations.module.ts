import { Module } from '@nestjs/common';
import { CrmIntegrationsController } from './crm-integrations.controller.js';
import { CrmIntegrationsService } from './crm-integrations.service.js';
import { CrmSyncService } from './crm-sync.service.js';
import { HubSpotAdapter } from './adapters/hubspot.adapter.js';
import { SalesforceAdapter } from './adapters/salesforce.adapter.js';
import { ZohoAdapter } from './adapters/zoho.adapter.js';
import { PipedriveAdapter } from './adapters/pipedrive.adapter.js';

@Module({
  controllers: [CrmIntegrationsController],
  providers: [
    CrmIntegrationsService,
    CrmSyncService,
    HubSpotAdapter,
    SalesforceAdapter,
    ZohoAdapter,
    PipedriveAdapter,
  ],
  exports: [CrmIntegrationsService, CrmSyncService],
})
export class CrmIntegrationsModule {}
