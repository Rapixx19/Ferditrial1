-- Enable pgvector extension for vector similarity search
-- This script runs automatically when the PostgreSQL container is first initialized

-- Enable the vector extension
CREATE EXTENSION IF NOT EXISTS vector;

-- Log successful initialization
DO $$
BEGIN
    RAISE NOTICE 'pgvector extension enabled successfully';
END $$;
