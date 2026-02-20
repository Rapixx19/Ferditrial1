import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ContextModule } from './context/context.module';
import { HealthModule } from './health/health.module';
import { MetricsModule } from './metrics/metrics.module';

/**
 * Root application module for Context Service
 * Provides unified customer context management across all channels
 */
@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', '../../.env'],
    }),
    // Prometheus metrics (global)
    MetricsModule,
    ContextModule,
    HealthModule,
  ],
})
export class AppModule {}
