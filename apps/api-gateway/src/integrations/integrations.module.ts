import { Module } from '@nestjs/common';
import { ElevenLabsService } from './elevenlabs.service.js';
import { TwilioService } from './twilio.service.js';
import { N8nService } from './n8n.service.js';
import { IntegrationRateLimiterService } from './integration-rate-limiter.service.js';
import { CacheModule } from '../cache/cache.module.js';

@Module({
  imports: [CacheModule],
  providers: [
    ElevenLabsService,
    TwilioService,
    N8nService,
    IntegrationRateLimiterService,
  ],
  exports: [
    ElevenLabsService,
    TwilioService,
    N8nService,
    IntegrationRateLimiterService,
  ],
})
export class IntegrationsModule {}
