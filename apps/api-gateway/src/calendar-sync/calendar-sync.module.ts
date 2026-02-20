import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import {
  CalendarSyncController,
  CalendarSyncWebhookController,
} from './calendar-sync.controller.js';
import { CalendarSyncService } from './calendar-sync.service.js';
import { GoogleCalendarAdapter } from './adapters/google-calendar.adapter.js';
import { MicrosoftCalendarAdapter } from './adapters/microsoft-calendar.adapter.js';
import { DatabaseModule } from '../database/database.module.js';

@Module({
  imports: [ConfigModule, DatabaseModule],
  controllers: [CalendarSyncController, CalendarSyncWebhookController],
  providers: [CalendarSyncService, GoogleCalendarAdapter, MicrosoftCalendarAdapter],
  exports: [CalendarSyncService, GoogleCalendarAdapter, MicrosoftCalendarAdapter],
})
export class CalendarSyncModule {}
