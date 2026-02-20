import { registerAs } from '@nestjs/config';

/**
 * Application-level configuration interface.
 * Contains server, CORS, and environment settings.
 */
export interface AppConfig {
  /** Server port */
  port: number;
  /** Node environment (development, production, test) */
  nodeEnv: string;
  /** Whether the app is running in production */
  isProduction: boolean;
  /** Whether the app is running in development */
  isDevelopment: boolean;
  /** CORS configuration */
  cors: {
    /** Allowed origins (comma-separated in env) */
    origins: string[];
    /** Allowed HTTP methods */
    methods: string[];
    /** Allowed headers */
    allowedHeaders: string[];
    /** Whether to allow credentials */
    credentials: boolean;
  };
  /** Global API prefix */
  apiPrefix: string;
  /** Helmet security headers enabled */
  helmetEnabled: boolean;
  /** Rate limiting configuration */
  rateLimit: {
    /** Short window TTL in ms */
    shortTtl: number;
    /** Short window limit */
    shortLimit: number;
    /** Medium window TTL in ms */
    mediumTtl: number;
    /** Medium window limit */
    mediumLimit: number;
    /** Long window TTL in ms */
    longTtl: number;
    /** Long window limit */
    longLimit: number;
  };
}

export const appConfig = registerAs(
  'app',
  (): AppConfig => ({
    port: parseInt(process.env.API_GATEWAY_PORT || '3000', 10),
    nodeEnv: process.env.NODE_ENV || 'development',
    isProduction: process.env.NODE_ENV === 'production',
    isDevelopment: process.env.NODE_ENV !== 'production',
    cors: {
      origins: (process.env.CORS_ORIGINS || 'http://localhost:4000,http://localhost:4001').split(','),
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Tenant-ID'],
      credentials: true,
    },
    apiPrefix: 'api',
    helmetEnabled: process.env.HELMET_ENABLED !== 'false',
    rateLimit: {
      shortTtl: parseInt(process.env.RATE_LIMIT_SHORT_TTL || '1000', 10),
      shortLimit: parseInt(process.env.RATE_LIMIT_SHORT_LIMIT || '10', 10),
      mediumTtl: parseInt(process.env.RATE_LIMIT_MEDIUM_TTL || '60000', 10),
      mediumLimit: parseInt(process.env.RATE_LIMIT_MEDIUM_LIMIT || '100', 10),
      longTtl: parseInt(process.env.RATE_LIMIT_LONG_TTL || '3600000', 10),
      longLimit: parseInt(process.env.RATE_LIMIT_LONG_LIMIT || '1000', 10),
    },
  }),
);

export type AppConfigType = ReturnType<typeof appConfig>;
