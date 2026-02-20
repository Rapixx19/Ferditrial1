import { Module, Global } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { RealtimeGateway } from './realtime.gateway.js';
import { RealtimeService } from './realtime.service.js';

/**
 * RealtimeModule provides WebSocket-based real-time communication capabilities.
 *
 * This module is marked as @Global so that RealtimeService can be injected
 * into any other module without explicit imports. This allows services like
 * AppointmentsService, MessagesService, etc. to emit real-time events.
 *
 * Features:
 * - JWT-authenticated WebSocket connections
 * - Tenant-specific rooms for multi-tenant isolation
 * - User-specific rooms for personal notifications
 * - Support for custom room subscriptions with access control
 *
 * Environment Variables:
 * - WS_PORT: WebSocket server port (default: 3001)
 * - JWT_SECRET: Secret key for JWT validation
 * - CORS_ORIGINS: Comma-separated list of allowed origins
 *
 * Usage in other services:
 * ```typescript
 * import { RealtimeService } from '../realtime/realtime.service';
 *
 * @Injectable()
 * export class AppointmentsService {
 *   constructor(private readonly realtimeService: RealtimeService) {}
 *
 *   async create(dto: CreateAppointmentDto) {
 *     const appointment = await this.prisma.appointment.create({ ... });
 *
 *     // Emit real-time event to all tenant users
 *     this.realtimeService.emitAppointmentCreated(appointment.tenantId, appointment);
 *
 *     return appointment;
 *   }
 * }
 * ```
 */
/**
 * Validates that the JWT_SECRET environment variable is properly configured.
 * Throws an error if the secret is missing, empty, or uses a default placeholder.
 * @param jwtSecret - The JWT secret to validate
 * @throws Error if the secret is invalid
 */
function validateJwtSecret(jwtSecret: string | undefined): string {
  const INSECURE_PLACEHOLDERS = [
    'your-super-secret-jwt-key-change-in-production',
    'change-me',
    'secret',
    'jwt-secret',
    'your-secret-key',
  ];

  if (!jwtSecret) {
    throw new Error(
      'SECURITY ERROR: JWT_SECRET environment variable is not set. ' +
        'Please set a strong, random secret key (minimum 32 characters recommended).',
    );
  }

  if (jwtSecret.length < 32) {
    throw new Error(
      'SECURITY ERROR: JWT_SECRET is too short. ' +
        'Please use a secret key of at least 32 characters for adequate security.',
    );
  }

  if (INSECURE_PLACEHOLDERS.includes(jwtSecret.toLowerCase())) {
    throw new Error(
      'SECURITY ERROR: JWT_SECRET is using a default placeholder value. ' +
        'Please set a strong, unique secret key for production use.',
    );
  }

  return jwtSecret;
}

@Global()
@Module({
  imports: [
    // JWT module for token validation in WebSocket handshake
    JwtModule.registerAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService) => {
        const jwtSecret = configService.get<string>('JWT_SECRET');
        const validatedSecret = validateJwtSecret(jwtSecret);

        return {
          secret: validatedSecret,
          signOptions: {
            expiresIn: 900, // 15 minutes - matches AuthModule config
          },
        };
      },
      inject: [ConfigService],
    }),
  ],
  providers: [RealtimeGateway, RealtimeService],
  exports: [RealtimeService],
})
export class RealtimeModule {}
