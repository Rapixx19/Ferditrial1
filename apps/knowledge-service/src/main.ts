import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const logger = new Logger('Bootstrap');

  // Validate required environment variables in production
  const isProduction = process.env.NODE_ENV === 'production';
  const requiredVars = ['DATABASE_URL'];
  if (isProduction) {
    const missing = requiredVars.filter((v) => !process.env[v]);
    if (missing.length > 0) {
      logger.error(`Missing required environment variables: ${missing.join(', ')}`);
      process.exit(1);
    }

    if (!process.env.CORS_ORIGINS) {
      logger.error('CORS_ORIGINS must be set in production (no wildcard fallback allowed)');
      process.exit(1);
    }
  }

  const app = await NestFactory.create(AppModule, {
    logger: ['error', 'warn', 'log', 'debug', 'verbose'],
  });

  const configService = app.get(ConfigService);

  // Global validation pipe
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  );

  // CORS configuration
  const corsOrigins = configService.get<string>(
    'CORS_ORIGINS',
    'http://localhost:3000,http://localhost:4000,http://localhost:4001',
  );
  app.enableCors({
    origin: corsOrigins.split(','),
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Tenant-ID'],
  });

  // Global prefix for API routes (exclude health and metrics endpoints)
  app.setGlobalPrefix('api', {
    exclude: ['/health', '/metrics'],
  });

  const port = configService.get<number>('KNOWLEDGE_SERVICE_PORT', 3002);

  await app.listen(port);
  logger.log(`Knowledge Service running on port ${port}`);
  logger.log(`Health check: http://localhost:${port}/health`);
}

bootstrap();
