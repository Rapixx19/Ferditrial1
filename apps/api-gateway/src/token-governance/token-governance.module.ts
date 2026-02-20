import { Module } from '@nestjs/common';
import { TokenGovernanceService } from './token-governance.service.js';
import { TokenGovernanceController } from './token-governance.controller.js';
import { DatabaseModule } from '../database/database.module.js';
import { CacheModule } from '../cache/cache.module.js';
import { AuditModule } from '../audit/audit.module.js';
import { RealtimeModule } from '../realtime/realtime.module.js';
import { MetricsModule } from '../metrics/metrics.module.js';

@Module({
  imports: [DatabaseModule, CacheModule, AuditModule, RealtimeModule, MetricsModule],
  controllers: [TokenGovernanceController],
  providers: [TokenGovernanceService],
  exports: [TokenGovernanceService],
})
export class TokenGovernanceModule {}
