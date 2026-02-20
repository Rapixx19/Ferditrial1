import { Module } from '@nestjs/common';
import { WebhooksOutboundService } from './webhooks-outbound.service.js';
import { DatabaseModule } from '../database/database.module.js';

@Module({
  imports: [DatabaseModule],
  providers: [WebhooksOutboundService],
  exports: [WebhooksOutboundService],
})
export class WebhooksOutboundModule {}
