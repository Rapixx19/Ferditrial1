import { Module } from '@nestjs/common';
import { TenantsController } from './tenants.controller.js';
import { AdminTenantsController } from './admin-tenants.controller.js';
import { TenantsService } from './tenants.service.js';
import { TenantSettingsController } from './tenant-settings.controller.js';
import { TenantSettingsService } from './tenant-settings.service.js';

@Module({
  controllers: [TenantsController, AdminTenantsController, TenantSettingsController],
  providers: [TenantsService, TenantSettingsService],
  exports: [TenantsService, TenantSettingsService],
})
export class TenantsModule {}
