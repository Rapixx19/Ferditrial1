import 'reflect-metadata';

// Polyfill for Node.js 18 compatibility (crypto is global in Node.js 20+)
import * as crypto from 'crypto';
if (typeof globalThis.crypto === 'undefined') {
  (globalThis as unknown as { crypto: typeof crypto }).crypto = crypto;
}

import { NestFactory } from '@nestjs/core';
import { ValidationPipe, Logger, VersioningType } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import * as express from 'express';
import { join } from 'path';
import { AppModule } from './app.module.js';
import { PrismaClient } from '@prisma/client';
import { RedisIoAdapter } from './realtime/redis-io.adapter.js';

/**
 * Validates required environment variables at startup.
 * Fails fast if critical configuration is missing.
 */
function validateEnvironment(logger: Logger): void {
  const requiredVars: { name: string; description: string }[] = [
    { name: 'DATABASE_URL', description: 'PostgreSQL connection string' },
    { name: 'JWT_SECRET', description: 'JWT signing secret (min 32 chars recommended)' },
  ];

  const productionVars: { name: string; description: string }[] = [
    { name: 'CRM_ENCRYPTION_KEY', description: 'Encryption key for CRM credentials' },
    { name: 'API_BASE_URL', description: 'Public API base URL (e.g., https://api.yourdomain.com)' },
    { name: 'CORS_ORIGINS', description: 'Allowed CORS origins (comma-separated)' },
  ];

  const isProduction = process.env.NODE_ENV === 'production';
  const varsToCheck = isProduction ? [...requiredVars, ...productionVars] : requiredVars;

  const missing: string[] = [];
  const warnings: string[] = [];

  for (const { name, description } of varsToCheck) {
    const value = process.env[name];
    if (!value) {
      missing.push(`  - ${name}: ${description}`);
    }
  }

  // Validate Redis configuration
  const cacheDriver = process.env.CACHE_DRIVER;
  if (cacheDriver === 'redis' && !process.env.REDIS_URL) {
    missing.push('  - REDIS_URL: Redis connection string (required when CACHE_DRIVER=redis)');
  }

  // Warn about weak JWT_SECRET
  const jwtSecret = process.env.JWT_SECRET;
  if (jwtSecret && jwtSecret.length < 32) {
    warnings.push('JWT_SECRET is shorter than recommended 32 characters');
  }

  // Warn about default/weak values in production
  if (isProduction) {
    if (jwtSecret === 'change-me-in-production' || jwtSecret === 'secret') {
      warnings.push('JWT_SECRET appears to be a default/weak value');
    }
  }

  // Log warnings
  for (const warning of warnings) {
    logger.warn(`⚠️  ${warning}`);
  }

  // Fail if required vars are missing
  if (missing.length > 0) {
    logger.error('❌ Missing required environment variables:');
    for (const msg of missing) {
      logger.error(msg);
    }
    logger.error('Please set these environment variables and restart the application.');
    process.exit(1);
  }

  logger.log('✅ Environment validation passed');
}

/**
 * Validates database connection and schema integrity at startup.
 * Ensures all required tables exist and migrations have been applied.
 */
async function validateDatabase(logger: Logger): Promise<void> {
  const prisma = new PrismaClient({
    datasources: {
      db: {
        url: process.env.DATABASE_URL,
      },
    },
  });

  try {
    logger.log('Checking database connection and schema...');

    // Simple connection test with timeout
    await prisma.$queryRaw`SELECT 1`;

    // Test connection and verify key tables exist
    await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT 1 FROM tenants LIMIT 1`;
      await tx.$queryRaw`SELECT 1 FROM users LIMIT 1`;
      await tx.$queryRaw`SELECT 1 FROM audit_logs LIMIT 1`;
      await tx.$queryRaw`SELECT 1 FROM customers LIMIT 1`;
      await tx.$queryRaw`SELECT 1 FROM appointments LIMIT 1`;
    });

    // Check pgvector extension if enabled
    try {
      await prisma.$queryRaw`SELECT 1 FROM pg_extension WHERE extname = 'vector'`;
      logger.log('✅ pgvector extension is installed');
    } catch {
      logger.warn('⚠️  pgvector extension not detected - vector search may not work');
    }

    logger.log('✅ Database connection and schema validation passed');
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);

    // Log full error for debugging
    logger.error(`Database error details: ${message}`);

    if (message.includes('relation') && message.includes('does not exist')) {
      logger.error('❌ Database schema is missing required tables');
      logger.error('Please run: npx prisma migrate deploy');
    } else if (
      message.includes('connect') ||
      message.includes('ECONNREFUSED') ||
      message.includes('timeout')
    ) {
      logger.error('❌ Cannot connect to database');
      logger.error('Please check DATABASE_URL environment variable');
    } else {
      logger.error(`❌ Database validation failed: ${message}`);
    }

    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

async function bootstrap() {
  const logger = new Logger('Bootstrap');

  // Validate environment variables before starting
  validateEnvironment(logger);

  // Validate database connection and schema
  await validateDatabase(logger);

  // Configure logging based on environment
  const isProductionEnv = process.env.NODE_ENV === 'production';
  const logFormat = process.env.LOG_FORMAT || (isProductionEnv ? 'json' : 'pretty');

  const app = await NestFactory.create(AppModule, {
    // Use default NestJS logger levels, structured logging is handled by StructuredLoggerService
    logger: isProductionEnv
      ? ['error', 'warn', 'log']
      : ['error', 'warn', 'log', 'debug', 'verbose'],
    // Enable raw body parsing for webhook signature verification (VAPI, Stripe, etc.)
    // This preserves the original request body buffer at req.rawBody
    rawBody: true,
  });

  // Log the logging configuration
  if (logFormat === 'json') {
    logger.log('Structured JSON logging enabled for production');
  } else {
    logger.log('Pretty logging enabled for development');
  }

  const configService = app.get(ConfigService);

  // Configure WebSocket adapter with Redis support for multi-instance broadcasting
  const redisIoAdapter = new RedisIoAdapter(app, configService);
  await redisIoAdapter.connectToRedis();
  app.useWebSocketAdapter(redisIoAdapter);
  logger.log('WebSocket adapter configured');

  // Enable API versioning
  // Routes will be prefixed with /api/v1/ by default
  // Example: /api/v1/appointments, /api/v1/customers
  app.enableVersioning({
    type: VersioningType.URI,
    defaultVersion: '1',
    prefix: 'v',
  });
  logger.log('API versioning enabled (default: v1)');

  // URL-encoded body parser for Twilio webhooks (Twilio sends form data)
  app.use('/webhooks', express.urlencoded({ extended: true }));

  // Serve widget.js as a static file (for embeddable chat widget)
  // Script tags bypass CORS - no Access-Control-Allow-Origin needed
  const publicPath = join(__dirname, '..', 'public');
  app.use('/widget.js', express.static(join(publicPath, 'widget.js'), {
    setHeaders: (res) => {
      res.setHeader('Content-Type', 'application/javascript');
      res.setHeader('Cache-Control', 'public, max-age=3600'); // Cache for 1 hour
    },
  }));

  // Cookie parser for httpOnly refresh token cookies
  app.use(cookieParser());

  // Security headers via Helmet
  const helmetEnabled = configService.get<string>('HELMET_ENABLED', 'true') === 'true';
  const isProduction = configService.get<string>('NODE_ENV') === 'production';

  if (helmetEnabled) {
    app.use(
      helmet({
        contentSecurityPolicy: isProduction
          ? {
              directives: {
                defaultSrc: ["'self'"],
                styleSrc: ["'self'"],
                scriptSrc: ["'self'"],
                imgSrc: ["'self'", 'data:'],
                connectSrc: ["'self'"],
                fontSrc: ["'self'"],
                objectSrc: ["'none'"],
                frameAncestors: ["'none'"],
                upgradeInsecureRequests: [],
              },
            }
          : {
              directives: {
                defaultSrc: ["'self'"],
                styleSrc: ["'self'", "'unsafe-inline'"], // Allow inline styles for Swagger UI
                scriptSrc: ["'self'", "'unsafe-inline'", "'unsafe-eval'"], // For Swagger UI
                imgSrc: ["'self'", 'data:', 'https:'],
              },
            },
        crossOriginEmbedderPolicy: isProduction, // Strict in production
        hsts: isProduction
          ? {
              maxAge: 31536000, // 1 year
              includeSubDomains: true,
              preload: true,
            }
          : false,
        referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
      }),
    );
    logger.log(
      `Helmet security headers enabled (${isProduction ? 'production' : 'development'} mode)`,
    );
  }

  // Global exception filter is registered via DI in AppModule (with Sentry integration)

  // Global validation pipe
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: {
        // WARNING: enableImplicitConversion can cause unexpected type coercions.
        // Consider migrating to explicit @Type() decorators on query DTOs and removing this flag.
        enableImplicitConversion: true,
      },
    }),
  );

  // CORS configuration
  const corsOrigins = configService.get<string>(
    'CORS_ORIGINS',
    'http://localhost:3001,http://localhost:3004,http://localhost:4000,http://localhost:4001',
  );

  // Parse and sanitize CORS origins
  const parsedOrigins = corsOrigins
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  // Security: Reject empty CORS origins in production
  if (isProduction && parsedOrigins.length === 0) {
    logger.error('❌ CORS_ORIGINS is empty or not configured');
    logger.error('Please specify at least one origin in CORS_ORIGINS environment variable');
    process.exit(1);
  }

  // Security: Reject wildcard origins in production
  if (isProduction && parsedOrigins.includes('*')) {
    logger.error('❌ Wildcard (*) CORS origins are not allowed in production');
    logger.error('Please specify explicit origins in CORS_ORIGINS environment variable');
    process.exit(1);
  }

  app.enableCors({
    origin: parsedOrigins,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Tenant-ID'],
  });

  // Global prefix for API routes
  app.setGlobalPrefix('api', {
    exclude: [
      // Exclude health endpoints from /api prefix
      '/health',
      'health/(.*)',
      '/metrics',
      '/docs',
      '/docs-json',
      // Exclude webhooks from /api prefix for all HTTP methods (Twilio uses POST)
      'webhooks/(.*)',
    ],
  });

  // Swagger/OpenAPI documentation
  const swaggerConfig = new DocumentBuilder()
    .setTitle('VECTERAI API')
    .setDescription(
      'AI-powered receptionist platform API documentation.\n\nAll endpoints are versioned. The default version is v1.\n\nExample: `/api/v1/appointments`',
    )
    .setVersion('1.0.0')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        name: 'JWT',
        description: 'Enter JWT token',
        in: 'header',
      },
      'JWT-auth',
    )
    .addApiKey(
      {
        type: 'apiKey',
        name: 'X-API-Key',
        in: 'header',
        description:
          'API key for M2M integrations. Format: vct_xxx... Create keys at /api/v1/api-keys',
      },
      'api-key',
    )
    .addTag('Authentication', 'User authentication and authorization')
    .addTag('Tenants', 'Multi-tenant business management')
    .addTag('Customers', 'Customer management per tenant')
    .addTag('Appointments', 'Booking and scheduling')
    .addTag('Services', 'Bookable services management')
    .addTag('Staff', 'Staff member management')
    .addTag('Locations', 'Business location management')
    .addTag('Calls', 'Phone call history and analytics')
    .addTag('Messages', 'WhatsApp/SMS message history')
    .addTag('Interactions', 'All customer interactions')
    .addTag('Customer Contexts', 'Real-time conversation context')
    .addTag('Industries', 'Industry templates and configurations')
    .addTag('Knowledge Documents', 'FAQ and document storage')
    .addTag('CRM Integrations', 'CRM connection management')
    .addTag('Webhook Configs', 'Outbound webhook configuration')
    .addTag('Users', 'User management per tenant')
    .addTag('Analytics', 'Platform analytics and reporting')
    .addTag('Webhooks', 'Inbound webhooks (Twilio, Vapi)')
    .addTag('Usage', 'Plan usage tracking and limits')
    .addTag('MFA', 'Multi-factor authentication (TOTP)')
    .addTag('Leads', 'Lead management and tracking')
    .addTag('Pipelines', 'Sales pipeline management')
    .addTag('Segmentation', 'Customer segmentation')
    .addTag('Calendar Sync', 'Google Calendar synchronization')
    .addTag('Audit', 'Audit log access and export')
    .addTag('Notifications', 'Email notifications')
    .build();

  // SECURITY: Swagger is NEVER enabled in production, regardless of SWAGGER_ENABLED setting
  if (isProduction) {
    const swaggerRequested = configService.get<string>('SWAGGER_ENABLED') === 'true';
    if (swaggerRequested) {
      logger.warn('⚠️  SWAGGER_ENABLED=true ignored in production for security reasons');
    }
    logger.log('Swagger documentation disabled in production');
  } else {
    // Only check SWAGGER_ENABLED in non-production environments
    const swaggerEnabled = configService.get<string>('SWAGGER_ENABLED', 'true') === 'true';
    if (swaggerEnabled) {
      const document = SwaggerModule.createDocument(app, swaggerConfig);
      SwaggerModule.setup('docs', app, document, {
        swaggerOptions: {
          persistAuthorization: true,
          tagsSorter: 'alpha',
          operationsSorter: 'alpha',
        },
      });
      logger.log('Swagger documentation enabled at /docs');
    } else {
      logger.log('Swagger documentation disabled (SWAGGER_ENABLED=false)');
    }
  }

  // Enable graceful shutdown hooks so OnModuleDestroy lifecycle hooks fire on SIGTERM/SIGINT.
  // This ensures DB connections, WebSocket servers, and cron jobs clean up properly during deploys.
  app.enableShutdownHooks();

  const port = configService.get<number>('API_GATEWAY_PORT', 3000);

  // Bind to 0.0.0.0 to be accessible from Fly.io proxy
  await app.listen(port, '0.0.0.0');
  logger.log(`API Gateway running on http://0.0.0.0:${port}`);
  logger.log(`Health check: http://localhost:${port}/health`);
  logger.log(`API Documentation: http://localhost:${port}/docs`);
}

bootstrap().catch((error) => {
  const logger = new Logger('Bootstrap');
  logger.error('❌ Failed to start application:', error);
  process.exit(1);
});
