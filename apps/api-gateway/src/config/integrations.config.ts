import { registerAs } from '@nestjs/config';

/**
 * Twilio configuration for SMS and voice.
 */
export interface TwilioConfig {
  /** Twilio Account SID */
  accountSid: string;
  /** Twilio Auth Token */
  authToken: string;
  /** Default phone number for outbound messages */
  phoneNumber: string;
  /** Webhook URL for inbound messages */
  webhookUrl: string;
  /** Status callback URL */
  statusCallbackUrl: string;
}

/**
 * VAPI configuration for AI voice assistants.
 */
export interface VapiConfig {
  /** VAPI API key */
  apiKey: string;
  /** VAPI base URL */
  baseUrl: string;
  /** Webhook secret for signature verification */
  webhookSecret: string;
  /** Default voice ID for assistants */
  defaultVoiceId: string;
  /** Server URL for tool callbacks */
  serverUrl: string;
}

/**
 * ElevenLabs configuration for text-to-speech.
 */
export interface ElevenLabsConfig {
  /** ElevenLabs API key */
  apiKey: string;
  /** Default voice ID */
  defaultVoiceId: string;
  /** Default model ID */
  modelId: string;
  /** Voice stability setting (0-1) */
  stability: number;
  /** Similarity boost setting (0-1) */
  similarityBoost: number;
}

/**
 * Stripe configuration for billing.
 */
export interface StripeConfig {
  /** Stripe secret key */
  secretKey: string;
  /** Stripe publishable key (for frontend) */
  publishableKey: string;
  /** Webhook signing secret */
  webhookSecret: string;
  /** API version */
  apiVersion: string;
  /** Success URL for checkout */
  successUrl: string;
  /** Cancel URL for checkout */
  cancelUrl: string;
  /** Portal return URL */
  portalReturnUrl: string;
}

/**
 * OpenAI configuration for AI features.
 */
export interface OpenAIConfig {
  /** OpenAI API key */
  apiKey: string;
  /** Default model for chat completions */
  defaultModel: string;
  /** Default model for embeddings */
  embeddingModel: string;
  /** Embedding dimensions */
  embeddingDimensions: number;
  /** Default temperature for completions */
  defaultTemperature: number;
  /** Maximum tokens for completions */
  maxTokens: number;
  /** Organization ID (optional) */
  organizationId?: string;
}

/**
 * Google configuration for Calendar and other services.
 */
export interface GoogleConfig {
  /** Google OAuth Client ID */
  clientId: string;
  /** Google OAuth Client Secret */
  clientSecret: string;
  /** OAuth redirect URI */
  redirectUri: string;
  /** Calendar API scopes */
  calendarScopes: string[];
}

/**
 * Email configuration (SendGrid, SMTP, etc.).
 */
export interface EmailConfig {
  /** Email provider: 'sendgrid' or 'smtp' */
  provider: 'sendgrid' | 'smtp';
  /** SendGrid API key */
  sendgridApiKey: string;
  /** SMTP configuration */
  smtp: {
    host: string;
    port: number;
    secure: boolean;
    user: string;
    password: string;
  };
  /** Default from address */
  fromAddress: string;
  /** Default from name */
  fromName: string;
}

/**
 * Combined integrations configuration interface.
 */
export interface IntegrationsConfig {
  twilio: TwilioConfig;
  vapi: VapiConfig;
  elevenLabs: ElevenLabsConfig;
  stripe: StripeConfig;
  openai: OpenAIConfig;
  google: GoogleConfig;
  email: EmailConfig;
}

export const integrationsConfig = registerAs(
  'integrations',
  (): IntegrationsConfig => ({
    twilio: {
      accountSid: process.env.TWILIO_ACCOUNT_SID || '',
      authToken: process.env.TWILIO_AUTH_TOKEN || '',
      phoneNumber: process.env.TWILIO_PHONE_NUMBER || '',
      webhookUrl: process.env.TWILIO_WEBHOOK_URL || '',
      statusCallbackUrl: process.env.TWILIO_STATUS_CALLBACK_URL || '',
    },
    vapi: {
      apiKey: process.env.VAPI_API_KEY || '',
      baseUrl: process.env.VAPI_BASE_URL || 'https://api.vapi.ai',
      webhookSecret: process.env.VAPI_WEBHOOK_SECRET || '',
      defaultVoiceId: process.env.VAPI_DEFAULT_VOICE_ID || '',
      serverUrl: process.env.VAPI_SERVER_URL || '',
    },
    elevenLabs: {
      apiKey: process.env.ELEVENLABS_API_KEY || '',
      defaultVoiceId: process.env.ELEVENLABS_DEFAULT_VOICE_ID || 'EXAVITQu4vr4xnSDxMaL',
      modelId: process.env.ELEVENLABS_MODEL_ID || 'eleven_multilingual_v2',
      stability: parseFloat(process.env.ELEVENLABS_STABILITY || '0.5'),
      similarityBoost: parseFloat(process.env.ELEVENLABS_SIMILARITY_BOOST || '0.75'),
    },
    stripe: {
      secretKey: process.env.STRIPE_SECRET_KEY || '',
      publishableKey: process.env.STRIPE_PUBLISHABLE_KEY || '',
      webhookSecret: process.env.STRIPE_WEBHOOK_SECRET || '',
      apiVersion: process.env.STRIPE_API_VERSION || '2025-12-15.clover',
      successUrl: process.env.STRIPE_SUCCESS_URL || '',
      cancelUrl: process.env.STRIPE_CANCEL_URL || '',
      portalReturnUrl: process.env.STRIPE_PORTAL_RETURN_URL || '',
    },
    openai: {
      apiKey: process.env.OPENAI_API_KEY || '',
      defaultModel: process.env.OPENAI_DEFAULT_MODEL || 'gpt-4-turbo',
      embeddingModel: process.env.EMBEDDING_MODEL || 'text-embedding-3-small',
      embeddingDimensions: parseInt(process.env.EMBEDDING_DIMENSIONS || '1536', 10),
      defaultTemperature: parseFloat(process.env.OPENAI_DEFAULT_TEMPERATURE || '0.7'),
      maxTokens: parseInt(process.env.OPENAI_MAX_TOKENS || '4096', 10),
      organizationId: process.env.OPENAI_ORGANIZATION_ID || undefined,
    },
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID || '',
      clientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
      redirectUri: process.env.GOOGLE_REDIRECT_URI || '',
      calendarScopes: [
        'https://www.googleapis.com/auth/calendar',
        'https://www.googleapis.com/auth/calendar.events',
      ],
    },
    email: {
      provider: (process.env.EMAIL_PROVIDER as 'sendgrid' | 'smtp') || 'sendgrid',
      sendgridApiKey: process.env.SENDGRID_API_KEY || '',
      smtp: {
        host: process.env.SMTP_HOST || 'smtp.gmail.com',
        port: parseInt(process.env.SMTP_PORT || '587', 10),
        secure: process.env.SMTP_SECURE === 'true',
        user: process.env.SMTP_USER || '',
        password: process.env.SMTP_PASSWORD || '',
      },
      fromAddress: process.env.EMAIL_FROM_ADDRESS || 'noreply@vecterai.com',
      fromName: process.env.EMAIL_FROM_NAME || 'VECTERAI',
    },
  }),
);

export type IntegrationsConfigType = ReturnType<typeof integrationsConfig>;
