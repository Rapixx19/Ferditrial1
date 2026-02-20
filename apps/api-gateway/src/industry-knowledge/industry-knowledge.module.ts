import { Module } from '@nestjs/common';
import { IndustryKnowledgeController } from './industry-knowledge.controller.js';
import { IndustryKnowledgeService } from './industry-knowledge.service.js';

@Module({
  controllers: [IndustryKnowledgeController],
  providers: [IndustryKnowledgeService],
  exports: [IndustryKnowledgeService],
})
export class IndustryKnowledgeModule {}
