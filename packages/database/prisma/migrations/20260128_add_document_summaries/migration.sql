-- Add AI summary and client-edited summary fields to knowledge_documents
ALTER TABLE "knowledge_documents" ADD COLUMN "ai_summary" TEXT;
ALTER TABLE "knowledge_documents" ADD COLUMN "client_edited_summary" TEXT;
ALTER TABLE "knowledge_documents" ADD COLUMN "summary_edited_at" TIMESTAMP(3);
ALTER TABLE "knowledge_documents" ADD COLUMN "summary_edited_by" UUID;
