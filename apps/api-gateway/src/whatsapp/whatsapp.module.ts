import { Module } from '@nestjs/common';
import { WhatsAppService } from './whatsapp.service.js';
import { WhatsAppConversationService } from './whatsapp-conversation.service.js';
import { TakeoverService } from './takeover/takeover.service.js';
import { TakeoverController } from './takeover/takeover.controller.js';
import { DatabaseModule } from '../database/database.module.js';
import { AiClientModule } from '../ai-client/ai-client.module.js';
import { IntegrationsModule } from '../integrations/integrations.module.js';
import { CustomersModule } from '../customers/customers.module.js';
import { AppointmentsModule } from '../appointments/appointments.module.js';
import { RealtimeModule } from '../realtime/realtime.module.js';
import { IndustryBrainModule } from '../industry-brain/industry-brain.module.js';
import { WHATSAPP_SERVICE } from '@vecterai/domain-communications';

@Module({
  imports: [
    DatabaseModule,
    AiClientModule,
    IntegrationsModule,
    CustomersModule,
    AppointmentsModule,
    RealtimeModule,
    IndustryBrainModule,
  ],
  controllers: [TakeoverController],
  providers: [
    WhatsAppService,
    {
      provide: WHATSAPP_SERVICE,
      useExisting: WhatsAppService,
    },
    WhatsAppConversationService,
    TakeoverService,
  ],
  exports: [WhatsAppService, WHATSAPP_SERVICE, WhatsAppConversationService, TakeoverService],
})
export class WhatsAppModule {}
