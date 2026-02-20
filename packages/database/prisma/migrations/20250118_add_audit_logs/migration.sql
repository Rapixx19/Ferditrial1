-- Create audit_logs table for comprehensive API audit trail
CREATE TABLE IF NOT EXISTS "audit_logs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID,
    "user_id" UUID,
    "action" VARCHAR(50) NOT NULL,
    "resource" VARCHAR(50) NOT NULL,
    "resource_id" UUID,
    "request_path" VARCHAR(500) NOT NULL,
    "request_method" VARCHAR(10) NOT NULL,
    "request_body" JSONB,
    "response_status" INTEGER,
    "ip_address" VARCHAR(45),
    "user_agent" VARCHAR(500),
    "duration_ms" INTEGER,
    "error_message" TEXT,
    "metadata" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- Create indexes for common query patterns
CREATE INDEX IF NOT EXISTS "audit_logs_tenant_id_idx" ON "audit_logs"("tenant_id");
CREATE INDEX IF NOT EXISTS "audit_logs_user_id_idx" ON "audit_logs"("user_id");
CREATE INDEX IF NOT EXISTS "audit_logs_action_idx" ON "audit_logs"("action");
CREATE INDEX IF NOT EXISTS "audit_logs_resource_idx" ON "audit_logs"("resource");
CREATE INDEX IF NOT EXISTS "audit_logs_resource_id_idx" ON "audit_logs"("resource_id");
CREATE INDEX IF NOT EXISTS "audit_logs_created_at_idx" ON "audit_logs"("created_at" DESC);
CREATE INDEX IF NOT EXISTS "audit_logs_response_status_idx" ON "audit_logs"("response_status");
CREATE INDEX IF NOT EXISTS "audit_logs_ip_address_idx" ON "audit_logs"("ip_address");

-- Composite index for common filtering patterns
CREATE INDEX IF NOT EXISTS "audit_logs_tenant_created_idx" ON "audit_logs"("tenant_id", "created_at" DESC);
CREATE INDEX IF NOT EXISTS "audit_logs_user_created_idx" ON "audit_logs"("user_id", "created_at" DESC);
CREATE INDEX IF NOT EXISTS "audit_logs_tenant_action_idx" ON "audit_logs"("tenant_id", "action");

-- Add foreign key constraints (optional - doesn't prevent logging if tenant/user doesn't exist)
-- Using NO ACTION to allow audit logs to persist even if related records are deleted
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_tenant_id_fkey"
    FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Add comment for documentation
COMMENT ON TABLE "audit_logs" IS 'Comprehensive audit trail for all API operations. Records user actions, authentication events, and system operations for security, compliance, and debugging purposes.';
COMMENT ON COLUMN "audit_logs"."action" IS 'Type of action: create, read, update, delete, login, logout, register, password_reset, sync, export, import, bulk_create, bulk_update, bulk_delete';
COMMENT ON COLUMN "audit_logs"."resource" IS 'Type of resource: user, tenant, customer, appointment, service, staff, location, call, message, interaction, webhook, crm_integration, knowledge_document, industry_knowledge, auth, analytics, unknown';
COMMENT ON COLUMN "audit_logs"."duration_ms" IS 'Request duration in milliseconds';
COMMENT ON COLUMN "audit_logs"."request_body" IS 'Sanitized request body with sensitive fields redacted';
