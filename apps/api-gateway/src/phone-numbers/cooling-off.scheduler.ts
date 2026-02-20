import 'reflect-metadata';
import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PhoneNumbersService } from './phone-numbers.service.js';
import { ArchivesService } from './archives.service.js';

@Injectable()
export class CoolingOffScheduler {
  private readonly logger = new Logger(CoolingOffScheduler.name);

  constructor(
    private readonly phoneNumbersService: PhoneNumbersService,
    private readonly archivesService: ArchivesService,
  ) {}

  /**
   * Daily job to process phone numbers that have completed their cooling-off period
   * Runs at 2:00 AM every day
   */
  @Cron('0 2 * * *')
  async processCoolingOffNumbers(): Promise<void> {
    this.logger.log('Starting daily cooling-off period check...');

    try {
      const releasedCount = await this.phoneNumbersService.processCoolingOffNumbers();

      this.logger.log(`Cooling-off check completed. ${releasedCount} number(s) made available.`);
    } catch (error) {
      this.logger.error(`Cooling-off processing failed: ${error}`);
    }
  }

  /**
   * Daily job to clean up expired archived conversations
   * Runs at 3:00 AM every day (after cooling-off processing)
   */
  @Cron('0 3 * * *')
  async cleanupExpiredArchives(): Promise<void> {
    this.logger.log('Starting daily archive cleanup...');

    try {
      const deletedCount = await this.archivesService.cleanupExpiredArchives();

      this.logger.log(`Archive cleanup completed. ${deletedCount} expired archive(s) deleted.`);
    } catch (error) {
      this.logger.error(`Archive cleanup failed: ${error}`);
    }
  }

  /**
   * Manual trigger to process cooling-off numbers immediately
   * Can be called from admin endpoints or CLI
   */
  async manualProcessCoolingOff(): Promise<{ releasedCount: number }> {
    this.logger.log('Manual cooling-off processing triggered...');

    const releasedCount = await this.phoneNumbersService.processCoolingOffNumbers();

    return { releasedCount };
  }

  /**
   * Manual trigger to cleanup expired archives immediately
   * Can be called from admin endpoints or CLI
   */
  async manualCleanupArchives(): Promise<{ deletedCount: number }> {
    this.logger.log('Manual archive cleanup triggered...');

    const deletedCount = await this.archivesService.cleanupExpiredArchives();

    return { deletedCount };
  }
}
