# Industry Brain Implementation Checklist

## Overview
Add industry-specific AI "brains" that can ingest PDFs to become industry experts, providing contextual knowledge via RAG (Retrieval Augmented Generation).

## Key Concept: Automatic Industry Assignment

When onboarding a new client (tenant):
1. Admin selects the client's **industry** (e.g., "Dental", "Auto Repair")
2. Client **automatically gets access** to that industry's brain
3. All WhatsApp/Voice/Chat interactions use the industry-specific knowledge
4. Optionally, client can upload **tenant-specific documents** (their own price lists, policies)

### Knowledge Hierarchy
```
┌─────────────────────────────────────────┐
│ 1. Tenant-specific knowledge (private)  │  ← Highest priority
├─────────────────────────────────────────┤
│ 2. Industry knowledge (shared)          │  ← Fallback
├─────────────────────────────────────────┤
│ 3. General AI knowledge                 │  ← Last resort
└─────────────────────────────────────────┘
```

### Isolation Rules
- **Industry A ↔ Industry B**: Complete isolation (dental can't see auto)
- **Tenant A ↔ Tenant B** (same industry): Tenant-specific docs are private
- **Industry knowledge**: Shared by all tenants in that industry

---

## Phase 1: Database & Schema Setup

### Prisma Schema
- [ ] Add `pgvector` extension to PostgreSQL
- [ ] Create `IndustryBrain` model
  - [ ] `id` (uuid)
  - [ ] `industryId` (unique, links to Industry)
  - [ ] `name` (e.g., "Dental Expert", "Auto Shop Advisor")
  - [ ] `systemPrompt` (text - personality/expertise definition)
  - [ ] `personality` (JSON - tone, style, expertise areas)
  - [ ] `isActive` (boolean)
  - [ ] `createdAt`, `updatedAt`
- [ ] Create `KnowledgeDocument` model
  - [ ] `id` (uuid)
  - [ ] `industryBrainId` (links to IndustryBrain)
  - [ ] `tenantId` (optional - tenant-specific knowledge)
  - [ ] `filename` (original filename)
  - [ ] `fileUrl` (S3/storage URL)
  - [ ] `fileSize` (bytes)
  - [ ] `mimeType` (application/pdf, etc.)
  - [ ] `status` (pending, processing, completed, failed)
  - [ ] `chunkCount` (number of chunks created)
  - [ ] `metadata` (JSON - title, author, pages, etc.)
  - [ ] `createdAt`, `updatedAt`
- [ ] Create `KnowledgeChunk` model
  - [ ] `id` (uuid)
  - [ ] `documentId` (links to KnowledgeDocument)
  - [ ] `industryBrainId` (for faster queries)
  - [ ] `tenantId` (optional - for tenant isolation)
  - [ ] `content` (text - the actual chunk)
  - [ ] `embedding` (vector(1536) - OpenAI ada-002 dimensions)
  - [ ] `chunkIndex` (position in document)
  - [ ] `metadata` (JSON - page number, section, etc.)
  - [ ] `createdAt`
- [ ] Create vector index on `KnowledgeChunk.embedding`
- [ ] Run migration

### Database Tasks
- [ ] Enable pgvector extension in production DB
- [ ] Verify vector index performance with test data
- [ ] Set up backup strategy for vector data

---

## Phase 2: Core Services

### Embedding Service
**File:** `apps/api-gateway/src/industry-brain/embedding.service.ts`
- [ ] Create `EmbeddingService` class
- [ ] Implement `generateEmbedding(text: string): Promise<number[]>`
- [ ] Implement `generateEmbeddings(texts: string[]): Promise<number[][]>` (batch)
- [ ] Add OpenAI ada-002 integration
- [ ] Add rate limiting / retry logic
- [ ] Add caching for repeated text
- [ ] Write unit tests

### Chunking Service
**File:** `apps/api-gateway/src/industry-brain/chunking.service.ts`
- [ ] Create `ChunkingService` class
- [ ] Implement `chunkDocument(text: string, options?: ChunkOptions): string[]`
- [ ] Support chunk size config (default: 500 tokens)
- [ ] Support overlap config (default: 50 tokens)
- [ ] Implement semantic boundary detection (paragraphs, sections)
- [ ] Handle special cases (tables, lists, code blocks)
- [ ] Write unit tests

### Vector Store Service
**File:** `apps/api-gateway/src/industry-brain/vector-store.service.ts`
- [ ] Create `VectorStoreService` class
- [ ] Implement `storeChunks(chunks: ChunkWithEmbedding[]): Promise<void>`
- [ ] Implement `similaritySearch(embedding: number[], options: SearchOptions): Promise<ChunkResult[]>`
  - [ ] Filter by `industryBrainId`
  - [ ] Filter by `tenantId` (optional)
  - [ ] Limit results (top K)
  - [ ] Similarity threshold
- [ ] Implement `deleteByDocument(documentId: string): Promise<void>`
- [ ] Implement `deleteByIndustry(industryBrainId: string): Promise<void>`
- [ ] Use raw SQL for vector operations (Prisma doesn't support pgvector natively)
- [ ] Write unit tests

### Document Processor Service
**File:** `apps/api-gateway/src/industry-brain/document-processor.service.ts`
- [ ] Create `DocumentProcessorService` class
- [ ] Implement `processDocument(documentId: string): Promise<void>`
  - [ ] Download file from storage
  - [ ] Extract text (PDF, DOCX, TXT support)
  - [ ] Chunk text
  - [ ] Generate embeddings
  - [ ] Store chunks
  - [ ] Update document status
- [ ] Add queue/job processing (Bull queue)
- [ ] Add progress tracking
- [ ] Handle errors gracefully
- [ ] Write unit tests

### RAG Service
**File:** `apps/api-gateway/src/industry-brain/rag.service.ts`
- [ ] Create `RagService` class
- [ ] Implement `getRelevantContext(query: string, industryBrainId: string, tenantId?: string): Promise<RagContext>`
  - [ ] Generate query embedding
  - [ ] Search similar chunks
  - [ ] Format context for LLM
  - [ ] Include source citations
- [ ] Implement context ranking/filtering
- [ ] Add relevance threshold
- [ ] Write unit tests

### Industry Brain Service
**File:** `apps/api-gateway/src/industry-brain/industry-brain.service.ts`
- [ ] Create `IndustryBrainService` class
- [ ] Implement CRUD for IndustryBrain
  - [ ] `create(data: CreateIndustryBrainDto): Promise<IndustryBrain>`
  - [ ] `findById(id: string): Promise<IndustryBrain>`
  - [ ] `findByIndustryId(industryId: string): Promise<IndustryBrain>`
  - [ ] `update(id: string, data: UpdateIndustryBrainDto): Promise<IndustryBrain>`
  - [ ] `delete(id: string): Promise<void>`
- [ ] Implement document management
  - [ ] `uploadDocument(brainId: string, file: Express.Multer.File): Promise<KnowledgeDocument>`
  - [ ] `listDocuments(brainId: string): Promise<KnowledgeDocument[]>`
  - [ ] `deleteDocument(documentId: string): Promise<void>`
- [ ] Implement `getEnhancedPrompt(industryBrainId: string, userQuery: string, tenantId?: string): Promise<EnhancedPrompt>`
- [ ] Write unit tests

---

## Phase 3: Module Setup

### Industry Brain Module
**File:** `apps/api-gateway/src/industry-brain/industry-brain.module.ts`
- [ ] Create module with all services
- [ ] Import required modules (DatabaseModule, StorageModule, etc.)
- [ ] Export services for use in other modules

### DTOs
**File:** `apps/api-gateway/src/industry-brain/dto/`
- [ ] `create-industry-brain.dto.ts`
- [ ] `update-industry-brain.dto.ts`
- [ ] `upload-document.dto.ts`
- [ ] `search-knowledge.dto.ts`

### Types
**File:** `apps/api-gateway/src/industry-brain/types/`
- [ ] `industry-brain.types.ts` (interfaces for chunks, embeddings, context)

### Controller
**File:** `apps/api-gateway/src/industry-brain/industry-brain.controller.ts`
- [ ] Create REST endpoints
  - [ ] `POST /industry-brains` - Create brain
  - [ ] `GET /industry-brains/:id` - Get brain
  - [ ] `GET /industry-brains/industry/:industryId` - Get by industry
  - [ ] `PATCH /industry-brains/:id` - Update brain
  - [ ] `DELETE /industry-brains/:id` - Delete brain
  - [ ] `POST /industry-brains/:id/documents` - Upload document
  - [ ] `GET /industry-brains/:id/documents` - List documents
  - [ ] `DELETE /industry-brains/:id/documents/:docId` - Delete document
  - [ ] `POST /industry-brains/:id/search` - Search knowledge (for testing)
- [ ] Add authentication/authorization
- [ ] Add file upload handling (multipart)
- [ ] Add validation

---

## Phase 4: Integration with Existing Services

### AI Client Service
**File:** `apps/api-gateway/src/ai-client/ai-client.service.ts`
- [ ] Inject `IndustryBrainService`
- [ ] Modify `fullAnalysis()` to accept optional `industryBrainId`
- [ ] Add RAG context injection before LLM call
- [ ] Pass industry brain system prompt to LLM
- [ ] Update response to include source citations

### WhatsApp Service
**File:** `apps/api-gateway/src/whatsapp/whatsapp.service.ts`
- [ ] Fetch tenant's industry brain ID
- [ ] Pass industry brain ID to AI client calls
- [ ] (Optional) Add source citations to responses

### Webhooks Service (Voice)
**File:** `apps/api-gateway/src/webhooks/webhooks.service.ts`
- [ ] Fetch tenant's industry brain ID
- [ ] Pass industry brain ID to AI client calls

### VAPI Service
**File:** `apps/api-gateway/src/vapi/vapi.service.ts`
- [ ] Add industry-specific system prompts to assistant config
- [ ] Pass RAG context to VAPI tool calls

---

## Phase 5: Admin Dashboard

### Industry Brains Management Page
**Location:** `/admin/industry-brains`

- [ ] Create "Industry Brains" page in admin dashboard
- [ ] Brain list view (table)
  - [ ] Industry name
  - [ ] Brain name
  - [ ] Document count
  - [ ] Total chunks
  - [ ] Status (active/inactive)
  - [ ] Last updated
  - [ ] Actions (edit, view docs, delete)

### Brain Creation/Edit Form
- [ ] Add brain creation form
  - [ ] Name
  - [ ] Industry selection (dropdown)
  - [ ] System prompt editor (rich text)
  - [ ] Personality settings (JSON editor or form fields)
  - [ ] Active toggle

### Document Management UI (Critical for Admin Visibility)
**Location:** `/admin/industry-brains/:brainId/documents`

- [ ] **Document List Table**
  - [ ] Filename (clickable to preview/download)
  - [ ] File size (human readable: "2.4 MB")
  - [ ] Upload date
  - [ ] Uploaded by (admin name)
  - [ ] Processing status badge:
    - 🟡 `pending` - Queued for processing
    - 🔵 `processing` - Currently being processed
    - 🟢 `completed` - Ready, chunks created
    - 🔴 `failed` - Error during processing
  - [ ] Chunk count (e.g., "47 chunks")
  - [ ] Actions: Download, Delete, Reprocess (if failed)

- [ ] **Document Upload UI**
  - [ ] Drag-and-drop zone
  - [ ] File browser button
  - [ ] Supported formats indicator (PDF, DOCX, TXT)
  - [ ] Max file size indicator (e.g., "Max 50MB")
  - [ ] Upload progress bar
  - [ ] Multi-file upload support
  - [ ] Automatic processing trigger after upload

- [ ] **Document Details Modal**
  - [ ] Full filename
  - [ ] File URL (for download)
  - [ ] Metadata (pages, author, title if available)
  - [ ] Processing log/errors (if failed)
  - [ ] List of chunks with preview
  - [ ] Reprocess button

- [ ] **Bulk Operations**
  - [ ] Select multiple documents
  - [ ] Bulk delete
  - [ ] Bulk reprocess

### Tenant-Specific Documents (Per-Client View)
**Location:** `/admin/tenants/:tenantId/documents`

- [ ] Same UI as above but filtered by tenant
- [ ] Show tenant name in header
- [ ] Only show tenant's private documents
- [ ] Same upload/management capabilities

### Knowledge Search Test UI
**Location:** `/admin/industry-brains/:brainId/test`

- [ ] Query input field
- [ ] Industry brain selector (if testing across)
- [ ] Tenant selector (optional - to test tenant-specific knowledge)
- [ ] Search results:
  - [ ] Relevant chunks with similarity score
  - [ ] Source document name
  - [ ] Page number (if available)
  - [ ] Chunk preview (expandable)
- [ ] "Ask AI" button to test full RAG response

### Dashboard Statistics
- [ ] Total documents across all industries
- [ ] Documents per industry (chart)
- [ ] Processing queue status
- [ ] Storage usage
- [ ] Recent uploads (last 10)
- [ ] Failed documents (need attention)

---

## Phase 6: Testing & Verification

### Unit Tests
- [ ] EmbeddingService tests
- [ ] ChunkingService tests
- [ ] VectorStoreService tests
- [ ] DocumentProcessorService tests
- [ ] RagService tests
- [ ] IndustryBrainService tests

### Integration Tests
- [ ] Full document upload → processing → search flow
- [ ] RAG context injection in AI responses
- [ ] Multi-tenant knowledge isolation
- [ ] Industry-specific knowledge separation

### Manual Testing
- [ ] Upload a dental industry PDF
- [ ] Verify chunks are created
- [ ] Ask dental-related question via WhatsApp
- [ ] Verify response includes PDF knowledge
- [ ] Test with Spanish/German language customers
- [ ] Verify tenant A can't access tenant B's knowledge

---

## Phase 7: Production Readiness

### Performance
- [ ] Benchmark embedding generation speed
- [ ] Benchmark vector search latency
- [ ] Add caching for frequent queries
- [ ] Optimize chunk size for quality vs speed

### Monitoring
- [ ] Add logging for document processing
- [ ] Add metrics for RAG usage
- [ ] Set up alerts for processing failures

### Documentation
- [ ] API documentation for industry brain endpoints
- [ ] Admin guide for uploading knowledge
- [ ] Best practices for PDF preparation

---

## Environment Variables Needed

```env
# OpenAI (for embeddings)
OPENAI_API_KEY=sk-...

# Vector dimensions (ada-002 = 1536)
EMBEDDING_DIMENSIONS=1536

# Chunking defaults
CHUNK_SIZE_TOKENS=500
CHUNK_OVERLAP_TOKENS=50

# RAG settings
RAG_TOP_K=5
RAG_SIMILARITY_THRESHOLD=0.7
```

---

## File Structure

```
apps/api-gateway/src/industry-brain/
├── industry-brain.module.ts
├── industry-brain.controller.ts
├── industry-brain.service.ts
├── embedding.service.ts
├── chunking.service.ts
├── vector-store.service.ts
├── document-processor.service.ts
├── rag.service.ts
├── dto/
│   ├── create-industry-brain.dto.ts
│   ├── update-industry-brain.dto.ts
│   ├── upload-document.dto.ts
│   └── search-knowledge.dto.ts
├── types/
│   └── industry-brain.types.ts
└── __tests__/
    ├── embedding.service.spec.ts
    ├── chunking.service.spec.ts
    ├── vector-store.service.spec.ts
    ├── document-processor.service.spec.ts
    ├── rag.service.spec.ts
    └── industry-brain.service.spec.ts
```

---

## Estimated Implementation Order

1. **Phase 1** - Database schema (foundation)
2. **Phase 2** - Core services (the engine)
3. **Phase 3** - Module & API (exposure)
4. **Phase 4** - Integration (value delivery)
5. **Phase 6** - Testing (verification)
6. **Phase 5** - Dashboard (user experience)
7. **Phase 7** - Production (polish)

---

## Notes

- Uses `pgvector` extension (no additional infrastructure needed)
- OpenAI `text-embedding-ada-002` for embeddings (1536 dimensions)
- Bull queue recommended for async document processing
- Consider adding support for more file types (DOCX, TXT) later
- Tenant isolation is critical - never mix knowledge between tenants
