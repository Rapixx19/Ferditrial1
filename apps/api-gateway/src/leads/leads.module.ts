import { Module } from '@nestjs/common';
import { LeadsController } from './leads.controller.js';
import { LeadsService } from './leads.service.js';
import { WebhooksOutboundModule } from '../webhooks-outbound/webhooks-outbound.module.js';

@Module({
  imports: [WebhooksOutboundModule],
  controllers: [LeadsController],
  providers: [LeadsService],
  exports: [LeadsService],
})
export class LeadsModule {}
