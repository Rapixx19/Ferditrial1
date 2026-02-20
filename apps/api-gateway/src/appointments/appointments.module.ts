import { Module, forwardRef } from '@nestjs/common';
import { AppointmentsController } from './appointments.controller.js';
import { AppointmentsService } from './appointments.service.js';
import { RecurringAppointmentsService } from './recurring-appointments.service.js';
import { AppointmentNotificationService } from './appointment-notification.service.js';
import { RealtimeModule } from '../realtime/realtime.module.js';
import { WebhooksOutboundModule } from '../webhooks-outbound/webhooks-outbound.module.js';
import { StaffModule } from '../staff/staff.module.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { MessagingModule } from '../messaging/messaging.module.js';

@Module({
  imports: [
    forwardRef(() => RealtimeModule),
    WebhooksOutboundModule,
    StaffModule,
    NotificationsModule,
    MessagingModule,
  ],
  controllers: [AppointmentsController],
  providers: [AppointmentsService, RecurringAppointmentsService, AppointmentNotificationService],
  exports: [AppointmentsService, RecurringAppointmentsService, AppointmentNotificationService],
})
export class AppointmentsModule {}
