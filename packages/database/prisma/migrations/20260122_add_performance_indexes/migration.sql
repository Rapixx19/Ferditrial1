-- Performance indexes for VECTERAI database
-- Created: 2026-01-22
-- Purpose: Optimize common query patterns for better application performance

-- ============================================================================
-- 1. Vector index for KnowledgeDocument embeddings (pgvector)
-- ============================================================================
-- Note: KnowledgeDocument.embedding is stored as JSON in Prisma schema
-- This creates a vector index if the column is cast or if using raw SQL queries
-- For production, consider adding a native vector column like in knowledge_chunks
CREATE INDEX IF NOT EXISTS "KnowledgeDocument_embedding_idx"
ON "knowledge_documents" USING ivfflat (embedding vector_cosine_ops)
WITH (lists = 100);

-- ============================================================================
-- 2. Appointment availability queries
-- ============================================================================
-- Optimizes: Finding available staff slots for a tenant within a time range
-- Used by: Appointment booking flow, availability calendar
CREATE INDEX IF NOT EXISTS "Appointment_availability_idx"
ON "appointments" ("tenant_id", "staff_id", "start_time")
WHERE "deleted_at" IS NULL;

-- ============================================================================
-- 3. Appointment status filtering
-- ============================================================================
-- Optimizes: Filtering appointments by status (scheduled, confirmed, etc.)
-- Used by: Dashboard views, appointment lists, status-based queries
CREATE INDEX IF NOT EXISTS "Appointment_status_idx"
ON "appointments" ("tenant_id", "status", "start_time")
WHERE "deleted_at" IS NULL;

-- ============================================================================
-- 4. Call analytics
-- ============================================================================
-- Optimizes: Retrieving recent calls for analytics and reporting
-- Used by: Analytics dashboard, call history, reporting
CREATE INDEX IF NOT EXISTS "Call_analytics_idx"
ON "calls" ("tenant_id", "created_at" DESC);

-- ============================================================================
-- 5. Lead pipeline view
-- ============================================================================
-- Optimizes: Viewing leads organized by pipeline and stage
-- Used by: Pipeline Kanban board, lead management UI
-- Note: Lead model does not have deletedAt, so no WHERE clause
CREATE INDEX IF NOT EXISTS "Lead_pipeline_idx"
ON "leads" ("tenant_id", "pipeline_id", "stage_id");

-- ============================================================================
-- 6. Customer phone lookup
-- ============================================================================
-- Optimizes: Finding customers by phone number for incoming calls/messages
-- Used by: Caller ID lookup, WhatsApp/SMS routing, customer identification
CREATE INDEX IF NOT EXISTS "Customer_phone_idx"
ON "customers" ("tenant_id", "phone")
WHERE "phone" IS NOT NULL AND "deleted_at" IS NULL;

-- ============================================================================
-- 7. Interaction history
-- ============================================================================
-- Optimizes: Retrieving customer interaction history in chronological order
-- Used by: Customer profile, conversation history, support views
CREATE INDEX IF NOT EXISTS "Interaction_history_idx"
ON "interactions" ("tenant_id", "customer_id", "created_at" DESC);

-- ============================================================================
-- 8. Message lookup
-- ============================================================================
-- Optimizes: Retrieving message conversation threads for a customer
-- Used by: Chat interface, message history, conversation view
CREATE INDEX IF NOT EXISTS "Message_conversation_idx"
ON "messages" ("tenant_id", "customer_id", "created_at" DESC);
