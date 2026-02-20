import 'reflect-metadata';
import { Controller, Get } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service.js';
import { StorageService } from '../storage/storage.service.js';

@Controller('health')
export class HealthController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
  ) {}

  @Get()
  async check() {
    const checks: Record<string, { status: string; message?: string }> = {
      service: { status: 'healthy' },
      database: { status: 'unknown' },
      storage: { status: 'unknown' },
    };

    // Check database
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      checks.database = { status: 'healthy' };
    } catch (error) {
      checks.database = {
        status: 'unhealthy',
        message: error instanceof Error ? error.message : 'Database connection failed',
      };
    }

    // Check MinIO storage
    try {
      const bucketExists = await this.storage.checkConnection();
      checks.storage = bucketExists
        ? { status: 'healthy' }
        : { status: 'unhealthy', message: 'Storage bucket not accessible' };
    } catch (error) {
      checks.storage = {
        status: 'unhealthy',
        message: error instanceof Error ? error.message : 'Storage connection failed',
      };
    }

    const overallStatus = Object.values(checks).every((c) => c.status === 'healthy')
      ? 'healthy'
      : 'degraded';

    return {
      status: overallStatus,
      timestamp: new Date().toISOString(),
      service: 'knowledge-service',
      checks,
    };
  }
}
