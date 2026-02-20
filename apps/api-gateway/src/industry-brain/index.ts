// Module
export { IndustryBrainModule } from './industry-brain.module.js';

// Services
export { IndustryBrainService } from './industry-brain.service.js';
export { EmbeddingService, type EmbeddingResult } from './embedding.service.js';
export { ChunkingService, type Chunk, type ChunkOptions } from './chunking.service.js';
export {
  VectorStoreService,
  type ChunkWithEmbedding,
  type ChunkSearchResult,
  type SearchOptions,
} from './vector-store.service.js';
export { DocumentProcessorService } from './document-processor.service.js';
export { RagService, type RagContext, type RagOptions } from './rag.service.js';
export {
  AutoRagInjectionService,
  type AutoRagConfig,
  type InjectedKnowledgeContext,
} from './auto-rag-injection.service.js';
export { RerankerService, type RerankResult } from './reranker.service.js';
export { QueryProcessorService, type ProcessedQuery } from './query-processor.service.js';

// Controller
export { IndustryBrainController } from './industry-brain.controller.js';

// DTOs
export {
  CreateIndustryBrainDto,
  UpdateIndustryBrainDto,
  UploadDocumentDto,
  SearchKnowledgeDto,
} from './dto/index.js';
