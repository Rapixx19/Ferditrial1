/**
 * apps/api-gateway/src/widget/widget.module.ts
 *
 * Purpose: Widget module configuration
 * Responsibilities:
 *   - Register widget services and controllers
 *   - Configure module dependencies
 *   - Export services for use by other modules
 */

import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { DatabaseModule } from '../database/database.module.js';
import { AuditModule } from '../audit/audit.module.js';
import { WidgetController } from './widget.controller.js';
import { WidgetService } from './widget.service.js';
import { WidgetTokenService } from './services/widget-token.service.js';
import { WidgetConfigService } from './services/widget-config.service.js';
import { WidgetAuthGuard } from './guards/widget-auth.guard.js';

@Module({
  imports: [ConfigModule, DatabaseModule, AuditModule],
  controllers: [WidgetController],
  providers: [WidgetService, WidgetTokenService, WidgetConfigService, WidgetAuthGuard],
  exports: [WidgetService, WidgetTokenService, WidgetAuthGuard],
})
export class WidgetModule {}
