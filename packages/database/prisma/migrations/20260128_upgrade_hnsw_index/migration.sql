-- Upgrade vector indexes from IVFFlat to HNSW
-- HNSW provides better recall without retraining
--
-- IVFFlat requires periodic retraining (REINDEX) as data grows and has lower
-- recall at equivalent query speeds. HNSW is a graph-based index that maintains
-- >99% recall without retraining.
--
-- Parameters:
--   m = 16            (max connections per node; higher = better recall, more memory)
--   ef_construction = 128 (build-time search width; higher = better index quality, slower build)

-- Drop old IVFFlat index on knowledge_chunks (created in 20260121_enable_pgvector)
DROP INDEX IF EXISTS knowledge_chunks_embedding_idx;

-- Drop broken IVFFlat index on knowledge_documents (was on JSON column, created in 20260122_add_performance_indexes)
DROP INDEX IF EXISTS "KnowledgeDocument_embedding_idx";

-- Create HNSW index on knowledge_chunks.embedding
CREATE INDEX knowledge_chunks_embedding_hnsw_idx
ON knowledge_chunks USING hnsw (embedding vector_cosine_ops)
WITH (m = 16, ef_construction = 128);
