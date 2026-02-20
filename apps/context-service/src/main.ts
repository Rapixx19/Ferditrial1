import { NestFactory } from '@nestjs/core';
import { ValidationPipe, Logger } from '@nestjs/common';
import { AppModule } from './app.module';

/**
 * Bootstrap the Context Service
 * Unified customer context management for VECTERAI
 */
async function bootstrap() {
  const logger = new Logger('ContextService');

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

  const app = await NestFactory.create(AppModule);

  // Global validation pipe
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  // CORS configuration
  const corsOrigins = process.env.CORS_ORIGINS?.split(',') || ['http://localhost:4000'];
  app.enableCors({
    origin: corsOrigins,
    credentials: true,
  });

  // Global prefix for API routes (exclude health and metrics endpoints)
  app.setGlobalPrefix('api/v1', {
    exclude: ['/health', '/metrics'],
  });

  const port = process.env.CONTEXT_SERVICE_PORT || 3001;
  await app.listen(port);
  logger.log(`Context Service running on port ${port}`);
}

bootstrap();
