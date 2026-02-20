import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { MulterModule } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';

import { DatabaseModule } from '../database/database.module.js';
import { IndustryBrainController } from './industry-brain.controller.js';
import { IndustryBrainService } from './industry-brain.service.js';
import { EmbeddingService } from './embedding.service.js';
import { ChunkingService } from './chunking.service.js';
import { VectorStoreService } from './vector-store.service.js';
import { DocumentProcessorService } from './document-processor.service.js';
import { RagService } from './rag.service.js';
import { AutoRagInjectionService } from './auto-rag-injection.service.js';
import { RerankerService } from './reranker.service.js';
import { QueryProcessorService } from './query-processor.service.js';
import { LanguageAwareRagService } from './language-aware-rag.service.js';
import { LanguageDetectionEvaluationModule } from '../common/language-detection/language-detection-evaluation.module.js';

@Module({
  imports: [
    ConfigModule,
    DatabaseModule,
    LanguageDetectionEvaluationModule,
    MulterModule.register({
      storage: memoryStorage(),
      limits: {
        fileSize: 50 * 1024 * 1024, // 50MB max
      },
      fileFilter: (_req, file, callback) => {
        const allowedMimes = [
          'application/pdf',
          'text/plain',
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        ];
        if (allowedMimes.includes(file.mimetype)) {
          callback(null, true);
        } else {
          callback(new Error(`Unsupported file type: ${file.mimetype}`), false);
        }
      },
    }),
  ],
  controllers: [IndustryBrainController],
  providers: [
    IndustryBrainService,
    EmbeddingService,
    ChunkingService,
    VectorStoreService,
    DocumentProcessorService,
    RagService,
    AutoRagInjectionService,
    RerankerService,
    QueryProcessorService,
    LanguageAwareRagService,
  ],
  exports: [
    IndustryBrainService,
    RagService,
    EmbeddingService,
    AutoRagInjectionService,
    RerankerService,
    QueryProcessorService,
    LanguageAwareRagService,
  ],
})
export class IndustryBrainModule {}
