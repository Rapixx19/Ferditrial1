import { Module } from '@nestjs/common';
import { HealthController } from './health.controller.js';
import { StorageModule } from '../storage/storage.module.js';

@Module({
  imports: [StorageModule],
  controllers: [HealthController],
})
export class HealthModule {}
