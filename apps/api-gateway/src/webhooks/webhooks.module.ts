import { Module } from '@nestjs/common';
import { WebhooksController } from './webhooks.controller.js';
import { WebhooksService } from './webhooks.service.js';
import { CustomersModule } from '../customers/customers.module.js';
import { AiClientModule } from '../ai-client/ai-client.module.js';
import { IntegrationsModule } from '../integrations/integrations.module.js';
import { WhatsAppModule } from '../whatsapp/whatsapp.module.js';

@Module({
  imports: [CustomersModule, AiClientModule, IntegrationsModule, WhatsAppModule],
  controllers: [WebhooksController],
  providers: [WebhooksService],
  exports: [WebhooksService],
})
export class WebhooksModule {}
