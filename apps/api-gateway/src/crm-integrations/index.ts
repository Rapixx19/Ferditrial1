// Module
export { CrmIntegrationsModule } from './crm-integrations.module.js';

// Services
export { CrmIntegrationsService } from './crm-integrations.service.js';
export { CrmSyncService } from './crm-sync.service.js';

// Controller
export { CrmIntegrationsController } from './crm-integrations.controller.js';

// Adapters
export * from './adapters/index.js';

// DTOs
export {
  CreateCrmIntegrationDto,
  UpdateCrmIntegrationDto,
  SyncOptionsDto,
  CRM_PROVIDERS,
  DEFAULT_FIELD_MAPPINGS,
  type CrmProvider,
  type CrmIntegrationResponse,
  type CrmIntegrationListResponse,
} from './dto/index.js';
