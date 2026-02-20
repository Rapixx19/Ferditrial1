import { Module, forwardRef } from '@nestjs/common';
import { UsersController } from './users.controller.js';
import { AdminUsersController } from './admin-users.controller.js';
import { AdminDashboardController } from './admin-dashboard.controller.js';
import { AdminLeadsController } from './admin-leads.controller.js';
import { AdminIntegrationsController } from './admin-integrations.controller.js';
import { AdminIndustryBrainsController } from './admin-industry-brains.controller.js';
import { AdminAuditLogsController } from './admin-audit-logs.controller.js';
import { AdminTasksController } from './admin-tasks.controller.js';
import { UsersService } from './users.service.js';
import { IndustryBrainModule } from '../industry-brain/industry-brain.module.js';

@Module({
  imports: [forwardRef(() => IndustryBrainModule)],
  controllers: [
    UsersController,
    AdminUsersController,
    AdminDashboardController,
    AdminLeadsController,
    AdminIntegrationsController,
    AdminIndustryBrainsController,
    AdminAuditLogsController,
    AdminTasksController,
  ],
  providers: [UsersService],
  exports: [UsersService],
})
export class UsersModule {}
