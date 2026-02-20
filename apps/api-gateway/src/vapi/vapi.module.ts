import { Module, forwardRef } from '@nestjs/common';
import { VapiService } from './vapi.service.js';
import { VapiWebhookController } from './vapi-webhook.controller.js';
import { VapiWebhookService } from './vapi-webhook.service.js';
import { VapiToolsService } from './vapi-tools.service.js';
import {
  VapiToolsCommonService,
  VapiAppointmentToolsService,
  VapiBusinessToolsService,
  VapiKnowledgeToolsService,
  VapiOrderToolsService,
} from './tools/index.js';
import { DatabaseModule } from '../database/database.module.js';
import { CustomersModule } from '../customers/customers.module.js';
import { AppointmentsModule } from '../appointments/appointments.module.js';
import { IntegrationsModule } from '../integrations/integrations.module.js';
import { KnowledgeModule } from '../knowledge/knowledge.module.js';
import { IndustryBrainModule } from '../industry-brain/industry-brain.module.js';
import { RealtimeModule } from '../realtime/realtime.module.js';
import { TasksModule } from '../tasks/tasks.module.js';
import { OrdersModule } from '../orders/orders.module.js';
import { VAPI_SERVICE } from '@vecterai/domain-voice';

@Module({
  imports: [
    DatabaseModule,
    forwardRef(() => CustomersModule),
    forwardRef(() => AppointmentsModule),
    IntegrationsModule,
    KnowledgeModule,
    IndustryBrainModule,
    RealtimeModule,
    forwardRef(() => TasksModule),
    forwardRef(() => OrdersModule),
  ],
  controllers: [VapiWebhookController],
  providers: [
    VapiService,
    {
      provide: VAPI_SERVICE,
      useExisting: VapiService,
    },
    VapiWebhookService,
    // Vapi tools services (split from original VapiToolsService)
    VapiToolsCommonService,
    VapiAppointmentToolsService,
    VapiBusinessToolsService,
    VapiKnowledgeToolsService,
    VapiOrderToolsService,
    VapiToolsService, // Facade for backward compatibility
  ],
  exports: [
    VapiService,
    VAPI_SERVICE,
    VapiWebhookService,
    VapiToolsService,
    // Export individual tool services for direct use
    VapiToolsCommonService,
    VapiAppointmentToolsService,
    VapiBusinessToolsService,
    VapiKnowledgeToolsService,
    VapiOrderToolsService,
  ],
})
export class VapiModule {}
