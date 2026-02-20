import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { PhoneNumbersController } from './phone-numbers.controller.js';
import { PhoneNumbersService } from './phone-numbers.service.js';
import { ArchivesService } from './archives.service.js';
import { CoolingOffScheduler } from './cooling-off.scheduler.js';

@Module({
  imports: [ScheduleModule.forRoot()],
  controllers: [PhoneNumbersController],
  providers: [PhoneNumbersService, ArchivesService, CoolingOffScheduler],
  exports: [PhoneNumbersService, ArchivesService],
})
export class PhoneNumbersModule {}
