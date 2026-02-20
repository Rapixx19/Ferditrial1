import 'reflect-metadata';
import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ConfigService } from '@nestjs/config';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { AuthService } from './auth.service.js';
import { JwtPayload } from './dto/auth.dto.js';
import { ConfigurationException } from '../common/exceptions/business.exception.js';

/**
 * Retrieves and validates the JWT secret from environment variables.
 * This function ensures the secret is available before the strategy is initialized.
 * @param configService - The NestJS ConfigService instance
 * @returns The validated JWT secret
 * @throws Error if JWT_SECRET is not set or is invalid
 */
function getValidatedJwtSecret(configService: ConfigService): string {
  const jwtSecret = configService.get<string>('JWT_SECRET');

  const INSECURE_PLACEHOLDERS = [
    'your-super-secret-jwt-key-change-in-production',
    'change-me',
    'secret',
    'jwt-secret',
    'your-secret-key',
  ];

  if (!jwtSecret) {
    throw new ConfigurationException(
      'SECURITY ERROR: JWT_SECRET environment variable is not set. ' +
        'Please set a strong, random secret key (minimum 32 characters recommended).',
    );
  }

  if (jwtSecret.length < 32) {
    throw new ConfigurationException(
      'SECURITY ERROR: JWT_SECRET is too short. ' +
        'Please use a secret key of at least 32 characters for adequate security.',
    );
  }

  if (INSECURE_PLACEHOLDERS.includes(jwtSecret.toLowerCase())) {
    throw new ConfigurationException(
      'SECURITY ERROR: JWT_SECRET is using a default placeholder value. ' +
        'Please set a strong, unique secret key for production use.',
    );
  }

  return jwtSecret;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    private readonly authService: AuthService,
    configService: ConfigService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: getValidatedJwtSecret(configService),
    });
  }

  async validate(payload: JwtPayload) {
    return this.authService.validateUser(payload);
  }
}
