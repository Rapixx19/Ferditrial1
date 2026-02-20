/**
 * VecteraAI Environment Variable Schema
 *
 * Comprehensive schema defining all environment variables with:
 * - Required vs optional designation
 * - Format validation (url, email, base64, port, etc.)
 * - Minimum length requirements
 * - Production-only requirements
 * - Category grouping for organization
 */

export type EnvVarFormat =
  | 'string'
  | 'url'
  | 'email'
  | 'base64'
  | 'port'
  | 'number'
  | 'boolean'
  | 'comma-separated'
  | 'alphanumeric'
  | 'hex';

export type EnvVarCategory =
  | 'database'
  | 'auth'
  | 'external-service'
  | 'ai'
  | 'voice'
  | 'email'
  | 'monitoring'
  | 'urls'
  | 'security'
  | 'redis'
  | 'internal';

export interface EnvVarDefinition {
  name: string;
  description: string;
  category: EnvVarCategory;
  required: boolean;
  productionOnly?: boolean;
  format?: EnvVarFormat;
  minLength?: number;
  pattern?: RegExp;
  defaultValue?: string;
  example?: string;
  canAutoGenerate?: boolean;
  generateType?: 'jwt-secret' | 'encryption-key' | 'api-key';
}

/**
 * Complete environment variable schema for VecteraAI platform
 */
export const ENV_SCHEMA: EnvVarDefinition[] = [
  // ============================================
  // DATABASE
  // ============================================
  {
    name: 'DATABASE_URL',
    description: 'PostgreSQL connection string (pooled)',
    category: 'database',
    required: true,
    format: 'url',
    example: 'postgresql://user:pass@host:5432/dbname?pgbouncer=true',
  },
  {
    name: 'DIRECT_URL',
    description: 'Direct PostgreSQL connection for migrations',
    category: 'database',
    required: true,
    format: 'url',
    example: 'postgresql://user:pass@host:5432/dbname',
  },

  // ============================================
  // AUTHENTICATION
  // ============================================
  {
    name: 'JWT_SECRET',
    description: 'Secret for signing JWT access tokens',
    category: 'auth',
    required: true,
    format: 'base64',
    minLength: 64,
    canAutoGenerate: true,
    generateType: 'jwt-secret',
    example: 'Generated with: openssl rand -base64 64',
  },
  {
    name: 'JWT_REFRESH_SECRET',
    description: 'Secret for signing JWT refresh tokens',
    category: 'auth',
    required: true,
    format: 'base64',
    minLength: 64,
    canAutoGenerate: true,
    generateType: 'jwt-secret',
    example: 'Generated with: openssl rand -base64 64',
  },
  {
    name: 'JWT_EXPIRES_IN',
    description: 'Access token expiration time',
    category: 'auth',
    required: false,
    format: 'string',
    defaultValue: '15m',
    example: '15m',
  },
  {
    name: 'JWT_REFRESH_EXPIRES_IN',
    description: 'Refresh token expiration time',
    category: 'auth',
    required: false,
    format: 'string',
    defaultValue: '7d',
    example: '7d',
  },
  {
    name: 'BCRYPT_ROUNDS',
    description: 'Bcrypt hashing rounds',
    category: 'auth',
    required: false,
    format: 'number',
    defaultValue: '12',
    example: '12',
  },
  {
    name: 'MAX_SESSIONS_PER_USER',
    description: 'Maximum concurrent sessions per user',
    category: 'auth',
    required: false,
    format: 'number',
    defaultValue: '5',
    example: '5',
  },

  // ============================================
  // SECURITY & ENCRYPTION
  // ============================================
  {
    name: 'CRM_ENCRYPTION_KEY',
    description: 'AES-256 key for CRM credential encryption',
    category: 'security',
    required: true,
    format: 'base64',
    minLength: 32,
    canAutoGenerate: true,
    generateType: 'encryption-key',
    example: 'Generated with: openssl rand -base64 32',
  },
  {
    name: 'CALENDAR_ENCRYPTION_KEY',
    description: 'AES-256 key for calendar token encryption',
    category: 'security',
    required: true,
    format: 'base64',
    minLength: 32,
    canAutoGenerate: true,
    generateType: 'encryption-key',
    example: 'Generated with: openssl rand -base64 32',
  },
  {
    name: 'INTERNAL_API_KEY',
    description: 'API key for service-to-service communication',
    category: 'internal',
    required: true,
    format: 'alphanumeric',
    minLength: 32,
    canAutoGenerate: true,
    generateType: 'api-key',
    example: 'Generated with: openssl rand -base64 32',
  },

  // ============================================
  // URLS & CORS
  // ============================================
  {
    name: 'API_BASE_URL',
    description: 'Public API Gateway URL',
    category: 'urls',
    required: true,
    productionOnly: true,
    format: 'url',
    example: 'https://api.yourdomain.com',
  },
  {
    name: 'FRONTEND_URL',
    description: 'Business dashboard URL',
    category: 'urls',
    required: true,
    productionOnly: true,
    format: 'url',
    example: 'https://app.yourdomain.com',
  },
  {
    name: 'BUSINESS_DASHBOARD_URL',
    description: 'Business dashboard URL (alias)',
    category: 'urls',
    required: false,
    format: 'url',
    example: 'https://app.yourdomain.com',
  },
  {
    name: 'ADMIN_DASHBOARD_URL',
    description: 'Admin dashboard URL',
    category: 'urls',
    required: false,
    format: 'url',
    example: 'https://admin.yourdomain.com',
  },
  {
    name: 'CORS_ORIGINS',
    description: 'Allowed CORS origins (comma-separated)',
    category: 'urls',
    required: true,
    productionOnly: true,
    format: 'comma-separated',
    example: 'https://app.yourdomain.com,https://admin.yourdomain.com',
  },
  {
    name: 'WEBHOOK_BASE_URL',
    description: 'Base URL for webhook callbacks',
    category: 'urls',
    required: false,
    format: 'url',
    example: 'https://api.yourdomain.com',
  },

  // ============================================
  // REDIS
  // ============================================
  {
    name: 'REDIS_URL',
    description: 'Redis connection URL',
    category: 'redis',
    required: false,
    format: 'url',
    example: 'redis://localhost:6379',
  },
  {
    name: 'REDIS_HOST',
    description: 'Redis host',
    category: 'redis',
    required: false,
    format: 'string',
    defaultValue: 'localhost',
    example: 'redis.example.com',
  },
  {
    name: 'REDIS_PORT',
    description: 'Redis port',
    category: 'redis',
    required: false,
    format: 'port',
    defaultValue: '6379',
    example: '6379',
  },
  {
    name: 'REDIS_PASSWORD',
    description: 'Redis password',
    category: 'redis',
    required: false,
    format: 'string',
    example: 'your-redis-password',
  },

  // ============================================
  // AI SERVICES
  // ============================================
  {
    name: 'OPENAI_API_KEY',
    description: 'OpenAI API key for LLM and embeddings',
    category: 'ai',
    required: true,
    format: 'string',
    pattern: /^sk-/,
    example: 'sk-...',
  },
  {
    name: 'OPENAI_MODEL',
    description: 'Default OpenAI model',
    category: 'ai',
    required: false,
    format: 'string',
    defaultValue: 'gpt-4o',
    example: 'gpt-4o',
  },
  {
    name: 'OPENAI_EMBEDDING_MODEL',
    description: 'OpenAI embedding model',
    category: 'ai',
    required: false,
    format: 'string',
    defaultValue: 'text-embedding-3-small',
    example: 'text-embedding-3-small',
  },
  {
    name: 'ANTHROPIC_API_KEY',
    description: 'Anthropic API key (optional, for Claude)',
    category: 'ai',
    required: false,
    format: 'string',
    pattern: /^sk-ant-/,
    example: 'sk-ant-...',
  },

  // ============================================
  // VOICE (VAPI)
  // ============================================
  {
    name: 'VAPI_API_KEY',
    description: 'Vapi API key for voice features',
    category: 'voice',
    required: true,
    format: 'string',
    example: 'vapi-...',
  },
  {
    name: 'VAPI_WEBHOOK_SECRET',
    description: 'Vapi webhook signature secret',
    category: 'voice',
    required: true,
    productionOnly: true,
    format: 'string',
    minLength: 16,
    example: 'your-webhook-secret',
  },
  {
    name: 'VAPI_WEBHOOK_VERIFICATION_ENABLED',
    description: 'Enable Vapi webhook verification',
    category: 'voice',
    required: false,
    format: 'boolean',
    defaultValue: 'true',
    example: 'true',
  },
  {
    name: 'VAPI_SERVER_URL',
    description: 'Vapi server URL for webhooks',
    category: 'voice',
    required: false,
    format: 'url',
    example: 'https://api.yourdomain.com/webhooks/vapi',
  },

  // ============================================
  // SMS/VOICE (TWILIO)
  // ============================================
  {
    name: 'TWILIO_ACCOUNT_SID',
    description: 'Twilio Account SID',
    category: 'voice',
    required: false,
    format: 'string',
    pattern: /^AC/,
    example: 'ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx',
  },
  {
    name: 'TWILIO_AUTH_TOKEN',
    description: 'Twilio Auth Token',
    category: 'voice',
    required: false,
    format: 'string',
    minLength: 32,
    example: 'your-auth-token',
  },
  {
    name: 'TWILIO_PHONE_NUMBER',
    description: 'Twilio phone number for SMS/Voice',
    category: 'voice',
    required: false,
    format: 'string',
    pattern: /^\+/,
    example: '+1234567890',
  },
  {
    name: 'TWILIO_WEBHOOK_VERIFICATION_ENABLED',
    description: 'Enable Twilio webhook verification',
    category: 'voice',
    required: false,
    format: 'boolean',
    defaultValue: 'true',
    example: 'true',
  },

  // ============================================
  // EMAIL (RESEND)
  // ============================================
  {
    name: 'RESEND_API_KEY',
    description: 'Resend API key for email sending',
    category: 'email',
    required: true,
    format: 'string',
    pattern: /^re_/,
    example: 're_...',
  },
  {
    name: 'EMAIL_FROM_ADDRESS',
    description: 'Default sender email address',
    category: 'email',
    required: false,
    format: 'email',
    defaultValue: 'noreply@yourdomain.com',
    example: 'noreply@yourdomain.com',
  },
  {
    name: 'EMAIL_FROM_NAME',
    description: 'Default sender name',
    category: 'email',
    required: false,
    format: 'string',
    defaultValue: 'VecteraAI',
    example: 'VecteraAI',
  },

  // ============================================
  // ELEVENLABS (Voice Synthesis)
  // ============================================
  {
    name: 'ELEVENLABS_API_KEY',
    description: 'ElevenLabs API key for voice synthesis',
    category: 'voice',
    required: false,
    format: 'string',
    example: 'your-elevenlabs-key',
  },

  // ============================================
  // MONITORING & OBSERVABILITY
  // ============================================
  {
    name: 'SENTRY_DSN',
    description: 'Sentry DSN for error tracking',
    category: 'monitoring',
    required: true,
    productionOnly: true,
    format: 'url',
    example: 'https://xxx@sentry.io/xxx',
  },
  {
    name: 'SENTRY_ENVIRONMENT',
    description: 'Sentry environment name',
    category: 'monitoring',
    required: false,
    format: 'string',
    defaultValue: 'production',
    example: 'production',
  },
  {
    name: 'SENTRY_TRACES_SAMPLE_RATE',
    description: 'Sentry traces sample rate (0-1)',
    category: 'monitoring',
    required: false,
    format: 'number',
    defaultValue: '0.1',
    example: '0.1',
  },
  {
    name: 'LOG_LEVEL',
    description: 'Application log level',
    category: 'monitoring',
    required: false,
    format: 'string',
    defaultValue: 'info',
    example: 'info',
  },
  {
    name: 'METRICS_ENABLED',
    description: 'Enable Prometheus metrics',
    category: 'monitoring',
    required: false,
    format: 'boolean',
    defaultValue: 'true',
    example: 'true',
  },

  // ============================================
  // EXTERNAL SERVICES
  // ============================================
  {
    name: 'GOOGLE_CLIENT_ID',
    description: 'Google OAuth client ID',
    category: 'external-service',
    required: false,
    format: 'string',
    example: 'xxx.apps.googleusercontent.com',
  },
  {
    name: 'GOOGLE_CLIENT_SECRET',
    description: 'Google OAuth client secret',
    category: 'external-service',
    required: false,
    format: 'string',
    example: 'your-client-secret',
  },
  {
    name: 'HUBSPOT_API_KEY',
    description: 'HubSpot API key for CRM integration',
    category: 'external-service',
    required: false,
    format: 'string',
    example: 'your-hubspot-key',
  },
  {
    name: 'SALESFORCE_CLIENT_ID',
    description: 'Salesforce OAuth client ID',
    category: 'external-service',
    required: false,
    format: 'string',
    example: 'your-salesforce-client-id',
  },
  {
    name: 'SALESFORCE_CLIENT_SECRET',
    description: 'Salesforce OAuth client secret',
    category: 'external-service',
    required: false,
    format: 'string',
    example: 'your-salesforce-secret',
  },
  {
    name: 'STRIPE_SECRET_KEY',
    description: 'Stripe secret key for payments',
    category: 'external-service',
    required: false,
    format: 'string',
    pattern: /^sk_/,
    example: 'sk_live_...',
  },
  {
    name: 'STRIPE_WEBHOOK_SECRET',
    description: 'Stripe webhook signing secret',
    category: 'external-service',
    required: false,
    format: 'string',
    pattern: /^whsec_/,
    example: 'whsec_...',
  },
  {
    name: 'N8N_WEBHOOK_URL',
    description: 'n8n webhook URL for workflow automation',
    category: 'external-service',
    required: false,
    format: 'url',
    example: 'https://n8n.yourdomain.com/webhook/xxx',
  },

  // ============================================
  // INTERNAL SERVICES
  // ============================================
  {
    name: 'KNOWLEDGE_SERVICE_URL',
    description: 'Internal Knowledge Service URL',
    category: 'internal',
    required: false,
    format: 'url',
    defaultValue: 'http://localhost:3002',
    example: 'http://knowledge-service:3002',
  },
  {
    name: 'CONTEXT_SERVICE_URL',
    description: 'Internal Context Service URL',
    category: 'internal',
    required: false,
    format: 'url',
    defaultValue: 'http://localhost:3003',
    example: 'http://context-service:3003',
  },

  // ============================================
  // APPLICATION CONFIG
  // ============================================
  {
    name: 'NODE_ENV',
    description: 'Node environment',
    category: 'internal',
    required: true,
    format: 'string',
    example: 'production',
  },
  {
    name: 'PORT',
    description: 'API Gateway port',
    category: 'internal',
    required: false,
    format: 'port',
    defaultValue: '3001',
    example: '3001',
  },
  {
    name: 'SKIP_DEMO_SEED',
    description: 'Skip demo data seeding in production',
    category: 'internal',
    required: false,
    format: 'boolean',
    defaultValue: 'false',
    example: 'true',
  },
  {
    name: 'ENABLE_SWAGGER',
    description: 'Enable Swagger documentation',
    category: 'internal',
    required: false,
    format: 'boolean',
    defaultValue: 'false',
    example: 'false',
  },

  // ============================================
  // ALERTS & NOTIFICATIONS
  // ============================================
  {
    name: 'SLACK_ALERTS_WEBHOOK_URL',
    description: 'Slack webhook for alerts',
    category: 'monitoring',
    required: false,
    format: 'url',
    example: 'https://hooks.slack.com/services/xxx/xxx/xxx',
  },
  {
    name: 'ALERT_EMAIL_RECIPIENTS',
    description: 'Email recipients for alerts (comma-separated)',
    category: 'monitoring',
    required: false,
    format: 'comma-separated',
    example: 'ops@yourdomain.com,alerts@yourdomain.com',
  },
];

/**
 * Get all required environment variables
 */
export function getRequiredVars(): EnvVarDefinition[] {
  return ENV_SCHEMA.filter((v) => v.required);
}

/**
 * Get environment variables by category
 */
export function getVarsByCategory(category: EnvVarCategory): EnvVarDefinition[] {
  return ENV_SCHEMA.filter((v) => v.category === category);
}

/**
 * Get auto-generatable environment variables
 */
export function getAutoGeneratableVars(): EnvVarDefinition[] {
  return ENV_SCHEMA.filter((v) => v.canAutoGenerate);
}

/**
 * Get production-only required variables
 */
export function getProductionOnlyVars(): EnvVarDefinition[] {
  return ENV_SCHEMA.filter((v) => v.productionOnly);
}

/**
 * Validate a single environment variable value
 */
export function validateEnvVar(
  definition: EnvVarDefinition,
  value: string | undefined,
): { valid: boolean; message: string } {
  // Check if required
  if (!value) {
    if (definition.required) {
      return { valid: false, message: 'Required but not set' };
    }
    return { valid: true, message: 'Optional, not set' };
  }

  // Check minimum length
  if (definition.minLength && value.length < definition.minLength) {
    return {
      valid: false,
      message: `Length ${value.length} is less than required ${definition.minLength}`,
    };
  }

  // Check pattern
  if (definition.pattern && !definition.pattern.test(value)) {
    return {
      valid: false,
      message: `Value does not match required pattern`,
    };
  }

  // Format-specific validation
  switch (definition.format) {
    case 'url':
      try {
        new URL(value);
      } catch {
        return { valid: false, message: 'Invalid URL format' };
      }
      break;

    case 'email':
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
        return { valid: false, message: 'Invalid email format' };
      }
      break;

    case 'port':
      const port = parseInt(value, 10);
      if (isNaN(port) || port < 1 || port > 65535) {
        return { valid: false, message: 'Invalid port number' };
      }
      break;

    case 'number':
      if (isNaN(parseFloat(value))) {
        return { valid: false, message: 'Invalid number format' };
      }
      break;

    case 'boolean':
      if (!['true', 'false', '1', '0'].includes(value.toLowerCase())) {
        return { valid: false, message: 'Invalid boolean format' };
      }
      break;

    case 'base64':
      // Basic base64 validation
      if (!/^[A-Za-z0-9+/=]+$/.test(value)) {
        return { valid: false, message: 'Invalid base64 format' };
      }
      break;
  }

  return { valid: true, message: 'Valid' };
}

/**
 * Get all categories with their variables
 */
export function getSchemaByCategory(): Map<EnvVarCategory, EnvVarDefinition[]> {
  const map = new Map<EnvVarCategory, EnvVarDefinition[]>();

  for (const varDef of ENV_SCHEMA) {
    const existing = map.get(varDef.category) || [];
    existing.push(varDef);
    map.set(varDef.category, existing);
  }

  return map;
}
