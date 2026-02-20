import { Module } from '@nestjs/common';
import { WebhookConfigsController } from './webhook-configs.controller.js';
import { WebhookConfigsService } from './webhook-configs.service.js';

@Module({
  controllers: [WebhookConfigsController],
  providers: [WebhookConfigsService],
  exports: [WebhookConfigsService],
})
export class WebhookConfigsModule {}
