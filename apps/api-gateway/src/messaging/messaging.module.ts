import { Module } from '@nestjs/common';
import { MessagingController } from './messaging.controller.js';
import { MessagingService } from './messaging.service.js';
import { MessageTemplatesController } from './message-templates.controller.js';
import { MessageTemplatesService } from './message-templates.service.js';
import { IntegrationsModule } from '../integrations/integrations.module.js';
import { MESSAGING_SERVICE } from '@vecterai/domain-communications';

@Module({
  imports: [IntegrationsModule],
  controllers: [MessagingController, MessageTemplatesController],
  providers: [
    MessagingService,
    {
      provide: MESSAGING_SERVICE,
      useExisting: MessagingService,
    },
    MessageTemplatesService,
  ],
  exports: [MessagingService, MESSAGING_SERVICE, MessageTemplatesService],
})
export class MessagingModule {}
