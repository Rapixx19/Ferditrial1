// Module
export { KnowledgeDocumentsModule } from './knowledge-documents.module.js';

// Services
export { KnowledgeDocumentsService } from './knowledge-documents.service.js';
export { EmbeddingService } from './embedding.service.js';

// Controller
export { KnowledgeDocumentsController } from './knowledge-documents.controller.js';

// DTOs
export {
  CreateKnowledgeDocumentDto,
  UpdateKnowledgeDocumentDto,
  type KnowledgeDocumentResponse,
  type KnowledgeDocumentListResponse,
  type SemanticSearchOptions,
  type SemanticSearchResultItem,
  type SemanticSearchResponse,
  type EmbeddingBackfillResponse,
  type EmbeddingStatsResponse,
} from './dto/index.js';
