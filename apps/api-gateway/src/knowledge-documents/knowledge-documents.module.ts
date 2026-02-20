import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { KnowledgeDocumentsController } from './knowledge-documents.controller.js';
import { KnowledgeDocumentsService } from './knowledge-documents.service.js';
import { EmbeddingService } from './embedding.service.js';
import { SummarizationService } from './summarization.service.js';

@Module({
  imports: [ConfigModule],
  controllers: [KnowledgeDocumentsController],
  providers: [KnowledgeDocumentsService, EmbeddingService, SummarizationService],
  exports: [KnowledgeDocumentsService, EmbeddingService, SummarizationService],
})
export class KnowledgeDocumentsModule {}
