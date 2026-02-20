import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { HealthModule } from './health/health.module.js';
import { DatabaseModule } from './database/database.module.js';
import { StorageModule } from './storage/storage.module.js';
import { DocumentsModule } from './documents/documents.module.js';
import { MetricsModule } from './metrics/metrics.module.js';

@Module({
  imports: [
    // Global configuration
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', '../../.env'],
    }),

    // Prometheus metrics (global)
    MetricsModule,

    // Database connection
    DatabaseModule,

    // MinIO storage
    StorageModule,

    // Knowledge documents
    DocumentsModule,

    // Health check endpoint
    HealthModule,
  ],
  controllers: [],
  providers: [],
})
export class AppModule {}
