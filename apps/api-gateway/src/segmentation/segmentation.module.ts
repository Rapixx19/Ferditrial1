import { Module } from '@nestjs/common';
import { SegmentationService } from './segmentation.service.js';
import { SegmentationController } from './segmentation.controller.js';
import { DatabaseModule } from '../database/database.module.js';

@Module({
  imports: [DatabaseModule],
  controllers: [SegmentationController],
  providers: [SegmentationService],
  exports: [SegmentationService],
})
export class SegmentationModule {}
