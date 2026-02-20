-- Enable pgvector extension for vector similarity search
-- This migration adds vector search capabilities for the Industry Brain RAG system

-- Step 1: Enable the pgvector extension
-- This must be done by a superuser or a user with CREATE EXTENSION privileges
CREATE EXTENSION IF NOT EXISTS vector;

-- Step 2: Add embedding column to knowledge_chunks table
-- Using vector(1536) for OpenAI text-embedding-ada-002 embeddings
-- This column is NOT managed by Prisma (added via raw SQL in VectorStoreService)
DO $$
BEGIN
    -- Check if the embedding column already exists
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'knowledge_chunks'
        AND column_name = 'embedding'
    ) THEN
        -- Add the embedding column with vector type
        ALTER TABLE knowledge_chunks
        ADD COLUMN embedding vector(1536);

        RAISE NOTICE 'Added embedding column to knowledge_chunks table';
    ELSE
        RAISE NOTICE 'embedding column already exists in knowledge_chunks table';
    END IF;
END $$;

-- Step 3: Create IVFFlat index for fast approximate nearest neighbor search
-- Lists=100 is good for datasets up to ~100k vectors
-- For larger datasets, increase lists (sqrt of expected rows is a good rule)
DO $$
BEGIN
    -- Check if the index already exists
    IF NOT EXISTS (
        SELECT 1 FROM pg_indexes
        WHERE tablename = 'knowledge_chunks'
        AND indexname = 'knowledge_chunks_embedding_idx'
    ) THEN
        -- Create the index using cosine similarity operator
        CREATE INDEX knowledge_chunks_embedding_idx
        ON knowledge_chunks
        USING ivfflat (embedding vector_cosine_ops)
        WITH (lists = 100);

        RAISE NOTICE 'Created IVFFlat index on knowledge_chunks.embedding';
    ELSE
        RAISE NOTICE 'Index knowledge_chunks_embedding_idx already exists';
    END IF;
END $$;

-- Step 4: Grant usage permissions (for non-superuser roles)
-- Uncomment if needed for your database setup
-- GRANT USAGE ON SCHEMA public TO your_app_user;

-- Verify the extension is enabled
DO $$
DECLARE
    ext_exists boolean;
BEGIN
    SELECT EXISTS(SELECT 1 FROM pg_extension WHERE extname = 'vector') INTO ext_exists;
    IF ext_exists THEN
        RAISE NOTICE 'pgvector extension is enabled successfully';
    ELSE
        RAISE EXCEPTION 'Failed to enable pgvector extension';
    END IF;
END $$;
