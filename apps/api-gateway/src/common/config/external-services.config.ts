import { registerAs } from '@nestjs/config';

/**
 * External services configuration.
 *
 * Centralizes all external service URLs to allow:
 * - Environment-specific overrides
 * - Easy testing with mock servers
 * - Consistent URL management across the application
 *
 * Usage:
 * ```typescript
 * @Injectable()
 * export class MyService {
 *   constructor(private configService: ConfigService) {
 *     const openaiUrl = this.configService.get('externalServices.openai.baseUrl');
 *   }
 * }
 * ```
 *
 * Or with dependency injection:
 * ```typescript
 * @Module({
 *   imports: [ConfigModule.forFeature(externalServicesConfig)],
 * })
 * ```
 */
export default registerAs('externalServices', () => ({
  /**
   * OpenAI API configuration
   */
  openai: {
    baseUrl: process.env.OPENAI_API_BASE_URL || 'https://api.openai.com/v1',
    embeddingsEndpoint: process.env.OPENAI_EMBEDDINGS_ENDPOINT || '/embeddings',
    chatEndpoint: process.env.OPENAI_CHAT_ENDPOINT || '/chat/completions',
  },

  /**
   * ElevenLabs Text-to-Speech configuration
   */
  elevenlabs: {
    baseUrl: process.env.ELEVENLABS_API_BASE_URL || 'https://api.elevenlabs.io/v1',
    textToSpeechEndpoint: process.env.ELEVENLABS_TTS_ENDPOINT || '/text-to-speech',
  },

  /**
   * Vapi Voice AI configuration
   */
  vapi: {
    baseUrl: process.env.VAPI_API_BASE_URL || 'https://api.vapi.ai',
    callsEndpoint: process.env.VAPI_CALLS_ENDPOINT || '/call',
    assistantsEndpoint: process.env.VAPI_ASSISTANTS_ENDPOINT || '/assistant',
    phoneNumbersEndpoint: process.env.VAPI_PHONE_NUMBERS_ENDPOINT || '/phone-number',
  },

  /**
   * Twilio configuration
   */
  twilio: {
    baseUrl: process.env.TWILIO_API_BASE_URL || 'https://api.twilio.com/2010-04-01',
  },

  /**
   * CRM integrations
   */
  crm: {
    hubspot: {
      baseUrl: process.env.HUBSPOT_API_BASE_URL || 'https://api.hubapi.com',
      contactsEndpoint: '/crm/v3/objects/contacts',
      dealsEndpoint: '/crm/v3/objects/deals',
    },
    salesforce: {
      baseUrl: process.env.SALESFORCE_API_BASE_URL, // Must be configured per instance
      version: process.env.SALESFORCE_API_VERSION || 'v59.0',
    },
    pipedrive: {
      baseUrl: process.env.PIPEDRIVE_API_BASE_URL || 'https://api.pipedrive.com/v1',
    },
    zoho: {
      baseUrl: process.env.ZOHO_API_BASE_URL || 'https://www.zohoapis.com/crm/v2',
    },
  },

  /**
   * Email service providers
   */
  email: {
    resend: {
      baseUrl: process.env.RESEND_API_BASE_URL || 'https://api.resend.com',
    },
    sendgrid: {
      baseUrl: process.env.SENDGRID_API_BASE_URL || 'https://api.sendgrid.com/v3',
    },
    mailgun: {
      baseUrl: process.env.MAILGUN_API_BASE_URL || 'https://api.mailgun.net/v3',
    },
  },

  /**
   * Calendar integrations
   */
  calendar: {
    google: {
      baseUrl: process.env.GOOGLE_CALENDAR_API_BASE_URL || 'https://www.googleapis.com/calendar/v3',
      oauthUrl: process.env.GOOGLE_OAUTH_URL || 'https://oauth2.googleapis.com',
    },
    microsoft: {
      baseUrl: process.env.MICROSOFT_GRAPH_BASE_URL || 'https://graph.microsoft.com/v1.0',
      oauthUrl: process.env.MICROSOFT_OAUTH_URL || 'https://login.microsoftonline.com',
    },
  },

  /**
   * N8N workflow automation
   * Note: No localhost fallback - N8N_BASE_URL must be explicitly configured
   */
  n8n: {
    baseUrl: process.env.N8N_BASE_URL || undefined,
    webhookPath: process.env.N8N_WEBHOOK_PATH || '/webhook',
  },

  /**
   * AI/NLP services
   * Note: No localhost fallback for nlpService - AI_NLP_SERVICE_URL must be explicitly configured
   */
  aiServices: {
    nlpService: {
      baseUrl: process.env.AI_NLP_SERVICE_URL || undefined,
    },
    embeddingService: {
      baseUrl: process.env.AI_EMBEDDING_SERVICE_URL || process.env.OPENAI_API_BASE_URL || 'https://api.openai.com/v1',
    },
  },

  /**
   * Payment processing
   */
  payments: {
    stripe: {
      baseUrl: process.env.STRIPE_API_BASE_URL || 'https://api.stripe.com/v1',
    },
  },

  /**
   * Monitoring and analytics
   */
  monitoring: {
    sentry: {
      dsn: process.env.SENTRY_DSN,
    },
  },
}));

/**
 * Type definition for external services configuration
 */
export interface ExternalServicesConfig {
  openai: {
    baseUrl: string;
    embeddingsEndpoint: string;
    chatEndpoint: string;
  };
  elevenlabs: {
    baseUrl: string;
    textToSpeechEndpoint: string;
  };
  vapi: {
    baseUrl: string;
    callsEndpoint: string;
    assistantsEndpoint: string;
    phoneNumbersEndpoint: string;
  };
  twilio: {
    baseUrl: string;
  };
  crm: {
    hubspot: {
      baseUrl: string;
      contactsEndpoint: string;
      dealsEndpoint: string;
    };
    salesforce: {
      baseUrl: string | undefined;
      version: string;
    };
    pipedrive: {
      baseUrl: string;
    };
    zoho: {
      baseUrl: string;
    };
  };
  email: {
    resend: {
      baseUrl: string;
    };
    sendgrid: {
      baseUrl: string;
    };
    mailgun: {
      baseUrl: string;
    };
  };
  calendar: {
    google: {
      baseUrl: string;
      oauthUrl: string;
    };
    microsoft: {
      baseUrl: string;
      oauthUrl: string;
    };
  };
  n8n: {
    baseUrl: string | undefined;
    webhookPath: string;
  };
  aiServices: {
    nlpService: {
      baseUrl: string | undefined;
    };
    embeddingService: {
      baseUrl: string;
    };
  };
  payments: {
    stripe: {
      baseUrl: string;
    };
  };
  monitoring: {
    sentry: {
      dsn: string | undefined;
    };
  };
}
