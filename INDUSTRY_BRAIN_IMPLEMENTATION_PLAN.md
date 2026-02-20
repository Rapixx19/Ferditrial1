# Industry Brain Implementation Plan

## Executive Summary

This document outlines the complete implementation plan for the Industry Brain RAG system. Based on code analysis, here are the key findings and recommendations.

---

## Current Codebase Analysis

### What Already Exists

| Component | Status | Location |
|-----------|--------|----------|
| **Industry model** | ✅ Exists | `schema.prisma:19-36` |
| **Tenant-Industry relation** | ✅ Exists | `schema.prisma:57` |
| **KnowledgeDocument model** | ✅ Exists | `schema.prisma:463-491` |
| **IndustryKnowledge model** | ✅ Exists | `schema.prisma:494-513` |
| **Embedding JSON field** | ✅ Exists | `KnowledgeDocument.embedding` |
| **Storage service (MinIO)** | ✅ Exists | `knowledge-service/src/storage/storage.service.ts` |
| **AI Client service** | ✅ Exists | `api-gateway/src/ai-client/ai-client.service.ts` |
| **knowledgeContext parameter** | ✅ Exists | `generateResponse()` line 173 |

### What's Missing (Needs to be Built)

| Component | Status | Priority |
|-----------|--------|----------|
| **IndustryBrain model** | ❌ Missing | HIGH |
| **KnowledgeChunk model** | ❌ Missing | HIGH |
| **pgvector extension** | ❌ Not enabled | HIGH |
| **Embedding service** | ❌ Missing | HIGH |
| **Chunking service** | ❌ Missing | HIGH |
| **RAG service** | ❌ Missing | HIGH |
| **Vector store service** | ❌ Missing | HIGH |
| **Document processor** | ❌ Missing | HIGH |
| **Bull queue system** | ❌ Missing | MEDIUM |
| **Admin dashboard UI** | ❌ Missing | MEDIUM |

---

## Database Schema Changes

### New Models Required

```prisma
// Add to schema.prisma

/// Industry-specific AI brain configuration
model IndustryBrain {
  id           String    @id @default(uuid()) @db.Uuid
  industryId   String    @unique @map("industry_id") @db.Uuid
  name         String    @db.VarChar(255)
  systemPrompt String    @map("system_prompt") @db.Text
  personality  Json      @default("{}") // tone, style, expertise
  isActive     Boolean   @default(true) @map("is_active")
  createdAt    DateTime  @default(now()) @map("created_at")
  updatedAt    DateTime  @updatedAt @map("updated_at")

  industry Industry @relation(fields: [industryId], references: [id])
  chunks   KnowledgeChunk[]

  @@map("industry_brains")
}

/// Document chunks with vector embeddings for RAG
model KnowledgeChunk {
  id              String   @id @default(uuid()) @db.Uuid
  documentId      String   @map("document_id") @db.Uuid
  industryBrainId String?  @map("industry_brain_id") @db.Uuid
  tenantId        String?  @map("tenant_id") @db.Uuid
  content         String   @db.Text
  chunkIndex      Int      @map("chunk_index")
  pageNumber      Int?     @map("page_number")
  metadata        Json     @default("{}")
  createdAt       DateTime @default(now()) @map("created_at")

  // Vector embedding stored as array (pgvector via raw SQL)
  // Prisma doesn't support vector type, use raw queries

  document      KnowledgeDocument @relation(fields: [documentId], references: [id], onDelete: Cascade)
  industryBrain IndustryBrain?    @relation(fields: [industryBrainId], references: [id])

  @@index([documentId])
  @@index([industryBrainId])
  @@index([tenantId])
  @@map("knowledge_chunks")
}

/// Document processing job tracking
model IndexingJob {
  id           String    @id @default(uuid()) @db.Uuid
  documentId   String    @map("document_id") @db.Uuid
  status       String    @default("pending") @db.VarChar(20) // pending, processing, completed, failed
  progress     Int       @default(0) // 0-100
  chunksTotal  Int       @default(0) @map("chunks_total")
  chunksProcessed Int    @default(0) @map("chunks_processed")
  error        String?
  startedAt    DateTime? @map("started_at")
  completedAt  DateTime? @map("completed_at")
  createdAt    DateTime  @default(now()) @map("created_at")

  @@index([documentId])
  @@index([status])
  @@map("indexing_jobs")
}
```

### PostgreSQL Migration

```sql
-- Enable pgvector extension
CREATE EXTENSION IF NOT EXISTS vector;

-- Add vector column to knowledge_chunks
ALTER TABLE knowledge_chunks
ADD COLUMN embedding vector(1536);

-- Create vector index for similarity search
CREATE INDEX ON knowledge_chunks
USING ivfflat (embedding vector_cosine_ops)
WITH (lists = 100);
```

---

## Implementation Phases

### Phase 1: Database & Infrastructure (Day 1-2)

**Files to Create/Modify:**

1. **Update Prisma Schema**
   - File: `packages/database/prisma/schema.prisma`
   - Add: `IndustryBrain`, `KnowledgeChunk`, `IndexingJob` models
   - Add relation from `Industry` to `IndustryBrain`
   - Add relation from `KnowledgeDocument` to `KnowledgeChunk`

2. **Create Migration**
   ```bash
   npx prisma migrate dev --name add_industry_brain_rag
   ```

3. **Enable pgvector** (manual SQL after migration)

---

### Phase 2: Core Services (Day 3-5)

**Files to Create:**

```
apps/api-gateway/src/industry-brain/
├── industry-brain.module.ts
├── industry-brain.service.ts
├── industry-brain.controller.ts
├── embedding.service.ts        # OpenAI ada-002 integration
├── chunking.service.ts         # Text chunking with overlap
├── vector-store.service.ts     # pgvector operations (raw SQL)
├── document-processor.service.ts # Orchestrates processing
├── rag.service.ts              # Context retrieval for AI
├── dto/
│   ├── create-industry-brain.dto.ts
│   ├── update-industry-brain.dto.ts
│   ├── upload-document.dto.ts
│   └── search-knowledge.dto.ts
└── types/
    └── industry-brain.types.ts
```

**Key Service Implementations:**

#### EmbeddingService
```typescript
@Injectable()
export class EmbeddingService {
  async generateEmbedding(text: string): Promise<number[]> {
    // Call OpenAI text-embedding-ada-002
    // Return 1536-dimension vector
  }

  async generateEmbeddings(texts: string[]): Promise<number[][]> {
    // Batch embedding generation
  }
}
```

#### VectorStoreService
```typescript
@Injectable()
export class VectorStoreService {
  async storeChunk(chunk: ChunkWithEmbedding): Promise<void> {
    // Use raw SQL: INSERT INTO knowledge_chunks ... embedding = $1::vector
  }

  async similaritySearch(
    embedding: number[],
    industryBrainId: string,
    tenantId?: string,
    limit: number = 5
  ): Promise<ChunkResult[]> {
    // Raw SQL with pgvector:
    // SELECT * FROM knowledge_chunks
    // WHERE industry_brain_id = $1
    //   AND (tenant_id IS NULL OR tenant_id = $2)
    // ORDER BY embedding <=> $3::vector
    // LIMIT $4
  }
}
```

#### RagService
```typescript
@Injectable()
export class RagService {
  async getRelevantContext(
    query: string,
    industryBrainId: string,
    tenantId?: string
  ): Promise<RagContext> {
    // 1. Generate query embedding
    // 2. Search similar chunks (tenant-specific first, then industry)
    // 3. Format context with citations
    // 4. Return formatted context string
  }
}
```

---

### Phase 3: Integration (Day 6-7)

**Files to Modify:**

1. **AI Client Service**
   - File: `apps/api-gateway/src/ai-client/ai-client.service.ts`
   - Add `industryBrainId` parameter to `fullAnalysis()`
   - Inject `RagService` to get context before AI calls
   - Pass RAG context to `generateResponse()`

2. **WhatsApp Service**
   - File: `apps/api-gateway/src/whatsapp/whatsapp.service.ts`
   - Fetch tenant's industry brain ID via tenant → industry relation
   - Pass to AI client calls

3. **Webhooks Service (Voice)**
   - File: `apps/api-gateway/src/webhooks/webhooks.service.ts`
   - Same pattern as WhatsApp

4. **VAPI Service**
   - File: `apps/api-gateway/src/vapi/vapi.service.ts`
   - Pass industry brain system prompt to assistant config

---

### Phase 4: Queue Processing (Day 8)

**Option A: Use existing cron + async processing (simpler)**
- Process documents in batches using existing NestJS Schedule
- Track progress in `IndexingJob` table

**Option B: Add Bull queue (more robust)**
- Install: `npm install @nestjs/bull bull`
- Create document processing queue
- Handle retries and failures gracefully

**Recommendation:** Start with Option A, migrate to Option B if needed.

---

### Phase 5: Admin Dashboard (Day 9-12)

**Files to Create:**

```
apps/business-dashboard/src/app/(dashboard)/
├── industry-brains/
│   ├── page.tsx                    # Brain list
│   ├── [id]/
│   │   ├── page.tsx               # Brain details
│   │   ├── documents/
│   │   │   └── page.tsx           # Document management
│   │   └── test/
│   │       └── page.tsx           # Knowledge search test
│   └── new/
│       └── page.tsx               # Create brain form
└── tenants/
    └── [tenantId]/
        └── documents/
            └── page.tsx           # Tenant-specific docs
```

**API Client:**
```
apps/business-dashboard/src/lib/api/
└── industry-brain.ts              # API client for brain endpoints
```

---

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/industry-brains` | Create industry brain |
| `GET` | `/industry-brains` | List all brains |
| `GET` | `/industry-brains/:id` | Get brain by ID |
| `GET` | `/industry-brains/industry/:industryId` | Get by industry |
| `PATCH` | `/industry-brains/:id` | Update brain |
| `DELETE` | `/industry-brains/:id` | Delete brain |
| `POST` | `/industry-brains/:id/documents` | Upload document |
| `GET` | `/industry-brains/:id/documents` | List documents |
| `DELETE` | `/industry-brains/:id/documents/:docId` | Delete document |
| `POST` | `/industry-brains/:id/search` | Test knowledge search |
| `GET` | `/industry-brains/:id/documents/:docId/status` | Get processing status |

---

## Environment Variables

```env
# Add to .env.example

# OpenAI Embeddings
OPENAI_API_KEY=sk-...

# RAG Configuration
EMBEDDING_MODEL=text-embedding-ada-002
EMBEDDING_DIMENSIONS=1536
CHUNK_SIZE_TOKENS=500
CHUNK_OVERLAP_TOKENS=50
RAG_TOP_K=5
RAG_SIMILARITY_THRESHOLD=0.7
```

---

## Data Flow

```
┌─────────────────────────────────────────────────────────────────┐
│                     DOCUMENT UPLOAD FLOW                        │
└─────────────────────────────────────────────────────────────────┘

Admin uploads PDF
       │
       ▼
┌──────────────┐     ┌──────────────┐     ┌──────────────┐
│   Storage    │────▶│   Chunking   │────▶│  Embedding   │
│   (MinIO)    │     │   Service    │     │   Service    │
└──────────────┘     └──────────────┘     └──────────────┘
                                                 │
                                                 ▼
                                          ┌──────────────┐
                                          │ Vector Store │
                                          │  (pgvector)  │
                                          └──────────────┘


┌─────────────────────────────────────────────────────────────────┐
│                     QUERY FLOW (RAG)                            │
└─────────────────────────────────────────────────────────────────┘

Customer asks question (WhatsApp/Voice)
       │
       ▼
┌──────────────┐     ┌──────────────┐     ┌──────────────┐
│  RAG Service │────▶│ Vector Store │────▶│  AI Client   │
│ (get context)│     │  (search)    │     │ (+ context)  │
└──────────────┘     └──────────────┘     └──────────────┘
                                                 │
                                                 ▼
                                          ┌──────────────┐
                                          │   Response   │
                                          │ with sources │
                                          └──────────────┘
```

---

## Knowledge Hierarchy Query Logic

```typescript
async getRelevantContext(query: string, industryBrainId: string, tenantId?: string) {
  const queryEmbedding = await this.embeddingService.generateEmbedding(query);

  // Priority 1: Tenant-specific knowledge (if tenantId provided)
  const tenantChunks = tenantId
    ? await this.vectorStore.similaritySearch(queryEmbedding, industryBrainId, tenantId, 3)
    : [];

  // Priority 2: Industry knowledge (shared)
  const industryChunks = await this.vectorStore.similaritySearch(
    queryEmbedding,
    industryBrainId,
    null, // No tenant filter
    5 - tenantChunks.length
  );

  // Combine and format
  const allChunks = [...tenantChunks, ...industryChunks];
  return this.formatContextForLLM(allChunks);
}
```

---

## Security & Isolation

### Tenant Isolation Rules

1. **Read Operations:**
   - Tenant can ONLY see their own documents
   - Tenant can see industry-level documents (where `tenantId IS NULL`)
   - Tenant CANNOT see other tenants' documents

2. **Write Operations:**
   - Tenant can ONLY upload to their own namespace
   - Industry-level uploads require admin role

3. **Search Operations:**
   - Vector search always filters by `industryBrainId`
   - Additionally filters by `tenantId` for tenant-specific knowledge
   - Falls back to industry knowledge when tenant has no match

### Query Example (Safe)
```sql
SELECT * FROM knowledge_chunks
WHERE industry_brain_id = $1
  AND (tenant_id IS NULL OR tenant_id = $2)  -- $2 is current tenant
ORDER BY embedding <=> $3::vector
LIMIT 5;
```

---

## Testing Strategy

### Unit Tests
- EmbeddingService: Mock OpenAI, verify vector format
- ChunkingService: Test boundary detection, overlap
- VectorStoreService: Mock Prisma, verify SQL queries
- RagService: Mock vector store, verify context formatting

### Integration Tests
- Full upload → process → search flow
- Multi-tenant isolation verification
- Industry knowledge sharing

### Manual Testing
1. Upload dental industry PDF
2. Ask dental question via WhatsApp
3. Verify response includes PDF content
4. Verify other tenants can't access

---

## Estimated Timeline

| Phase | Duration | Dependencies |
|-------|----------|--------------|
| Phase 1: Database | 1-2 days | None |
| Phase 2: Core Services | 3-4 days | Phase 1 |
| Phase 3: Integration | 2 days | Phase 2 |
| Phase 4: Queue | 1 day | Phase 3 |
| Phase 5: Dashboard | 3-4 days | Phase 3 |
| Testing & Fixes | 2-3 days | All |
| **Total** | **12-16 days** | |

---

## Questions for Clarification

Before implementation begins, please confirm:

1. **Embedding Provider:** OpenAI ada-002 (recommended) or another provider?
2. **File Types:** Start with PDF only, or also DOCX/TXT from day one?
3. **Queue System:** Simple cron-based or full Bull queue?
4. **Admin Dashboard:** Business dashboard or separate admin dashboard?
5. **Default Industry Brains:** Should we seed any default brains?

---

## Next Steps

Once you approve this plan:

1. I'll start with Phase 1 (Database schema changes)
2. Create the migration
3. Implement core services
4. Wire up integrations
5. Build admin UI

**Ready to proceed when you approve.**
