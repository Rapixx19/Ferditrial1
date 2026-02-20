import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { AppointmentReminderService } from './appointment-reminder.service.js';
import { IntegrationsModule } from '../integrations/integrations.module.js';
import { DatabaseModule } from '../database/database.module.js';
import { NotificationsModule } from '../notifications/notifications.module.js';

@Module({
  imports: [ScheduleModule.forRoot(), IntegrationsModule, DatabaseModule, NotificationsModule],
  providers: [AppointmentReminderService],
  exports: [AppointmentReminderService],
})
export class SchedulerModule {}
