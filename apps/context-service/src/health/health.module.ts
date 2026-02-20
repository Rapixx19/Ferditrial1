import { Module } from '@nestjs/common';
import { HealthController } from './health.controller';

/**
 * Health check module for service monitoring
 */
@Module({
  controllers: [HealthController],
})
export class HealthModule {}
