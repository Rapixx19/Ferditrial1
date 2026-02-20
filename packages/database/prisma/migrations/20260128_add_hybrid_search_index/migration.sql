-- Add generated tsvector column and GIN index for hybrid (vector + keyword) search.
-- The column is auto-maintained by PostgreSQL — no application code changes needed.

-- Add the generated tsvector column
ALTER TABLE knowledge_chunks
  ADD COLUMN IF NOT EXISTS content_tsv tsvector
  GENERATED ALWAYS AS (to_tsvector('english', content)) STORED;

-- Create GIN index for fast full-text search
CREATE INDEX IF NOT EXISTS knowledge_chunks_content_gin_idx
  ON knowledge_chunks USING gin(content_tsv);
