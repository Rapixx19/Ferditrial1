-- Migration: Safer Delete Constraints
-- Description: Changes cascade delete behaviors to prevent accidental data loss
--
-- Changes:
-- 1. Tenant → Child relations: Changed Cascade to Restrict (prevents tenant deletion if data exists)
-- 2. Customer → Related data: Changed to SetNull (preserves history when customer is soft-deleted)
-- 3. Invoice → Subscription: Added Restrict (preserves billing history)

-- ============================================================================
-- LOCATION: Tenant relationship - Cascade → Restrict
-- ============================================================================
ALTER TABLE "locations" DROP CONSTRAINT IF EXISTS "locations_tenant_id_fkey";
ALTER TABLE "locations" ADD CONSTRAINT "locations_tenant_id_fkey"
    FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ============================================================================
-- USER: Tenant relationship - Cascade → Restrict
-- ============================================================================
ALTER TABLE "users" DROP CONSTRAINT IF EXISTS "users_tenant_id_fkey";
ALTER TABLE "users" ADD CONSTRAINT "users_tenant_id_fkey"
    FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ============================================================================
-- STAFF: Multiple relationship changes
-- ============================================================================
-- Staff → Tenant: Cascade → Restrict
ALTER TABLE "staff" DROP CONSTRAINT IF EXISTS "staff_tenant_id_fkey";
ALTER TABLE "staff" ADD CONSTRAINT "staff_tenant_id_fkey"
    FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Staff → Location: Add SetNull
ALTER TABLE "staff" DROP CONSTRAINT IF EXISTS "staff_location_id_fkey";
ALTER TABLE "staff" ADD CONSTRAINT "staff_location_id_fkey"
    FOREIGN KEY ("location_id") REFERENCES "locations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Staff → User: Add SetNull
ALTER TABLE "staff" DROP CONSTRAINT IF EXISTS "staff_user_id_fkey";
ALTER TABLE "staff" ADD CONSTRAINT "staff_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- ============================================================================
-- CUSTOMER: Tenant relationship - Cascade → Restrict
-- ============================================================================
ALTER TABLE "customers" DROP CONSTRAINT IF EXISTS "customers_tenant_id_fkey";
ALTER TABLE "customers" ADD CONSTRAINT "customers_tenant_id_fkey"
    FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ============================================================================
-- INTERACTION: Multiple relationship changes
-- ============================================================================
-- Interaction → Tenant: Cascade → Restrict
ALTER TABLE "interactions" DROP CONSTRAINT IF EXISTS "interactions_tenant_id_fkey";
ALTER TABLE "interactions" ADD CONSTRAINT "interactions_tenant_id_fkey"
    FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Interaction → Customer: Add SetNull (preserve history)
ALTER TABLE "interactions" DROP CONSTRAINT IF EXISTS "interactions_customer_id_fkey";
ALTER TABLE "interactions" ADD CONSTRAINT "interactions_customer_id_fkey"
    FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Interaction → Staff (escalatedTo): Add SetNull
ALTER TABLE "interactions" DROP CONSTRAINT IF EXISTS "interactions_escalated_to_fkey";
ALTER TABLE "interactions" ADD CONSTRAINT "interactions_escalated_to_fkey"
    FOREIGN KEY ("escalated_to") REFERENCES "staff"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- ============================================================================
-- CALL: Multiple relationship changes
-- ============================================================================
-- Call → Interaction: Cascade → SetNull (preserve call history)
ALTER TABLE "calls" DROP CONSTRAINT IF EXISTS "calls_interaction_id_fkey";
ALTER TABLE "calls" ADD CONSTRAINT "calls_interaction_id_fkey"
    FOREIGN KEY ("interaction_id") REFERENCES "interactions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Call → Tenant: Cascade → Restrict
ALTER TABLE "calls" DROP CONSTRAINT IF EXISTS "calls_tenant_id_fkey";
ALTER TABLE "calls" ADD CONSTRAINT "calls_tenant_id_fkey"
    FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Call → Customer: Add SetNull (preserve call history)
ALTER TABLE "calls" DROP CONSTRAINT IF EXISTS "calls_customer_id_fkey";
ALTER TABLE "calls" ADD CONSTRAINT "calls_customer_id_fkey"
    FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- ============================================================================
-- MESSAGE: Multiple relationship changes
-- ============================================================================
-- Message → Interaction: Cascade → SetNull (preserve message history)
ALTER TABLE "messages" DROP CONSTRAINT IF EXISTS "messages_interaction_id_fkey";
ALTER TABLE "messages" ADD CONSTRAINT "messages_interaction_id_fkey"
    FOREIGN KEY ("interaction_id") REFERENCES "interactions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Message → Tenant: Cascade → Restrict
ALTER TABLE "messages" DROP CONSTRAINT IF EXISTS "messages_tenant_id_fkey";
ALTER TABLE "messages" ADD CONSTRAINT "messages_tenant_id_fkey"
    FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Message → Customer: Add SetNull (preserve message history)
ALTER TABLE "messages" DROP CONSTRAINT IF EXISTS "messages_customer_id_fkey";
ALTER TABLE "messages" ADD CONSTRAINT "messages_customer_id_fkey"
    FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Message → Template: Add SetNull
ALTER TABLE "messages" DROP CONSTRAINT IF EXISTS "messages_template_id_fkey";
ALTER TABLE "messages" ADD CONSTRAINT "messages_template_id_fkey"
    FOREIGN KEY ("template_id") REFERENCES "message_templates"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- ============================================================================
-- SERVICE: Tenant relationship - Cascade → Restrict
-- ============================================================================
ALTER TABLE "services" DROP CONSTRAINT IF EXISTS "services_tenant_id_fkey";
ALTER TABLE "services" ADD CONSTRAINT "services_tenant_id_fkey"
    FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ============================================================================
-- APPOINTMENT: Multiple relationship changes
-- ============================================================================
-- Appointment → Tenant: Cascade → Restrict
ALTER TABLE "appointments" DROP CONSTRAINT IF EXISTS "appointments_tenant_id_fkey";
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_tenant_id_fkey"
    FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Appointment → Location: Add SetNull
ALTER TABLE "appointments" DROP CONSTRAINT IF EXISTS "appointments_location_id_fkey";
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_location_id_fkey"
    FOREIGN KEY ("location_id") REFERENCES "locations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Appointment → Customer: Add SetNull (preserve appointment history)
ALTER TABLE "appointments" DROP CONSTRAINT IF EXISTS "appointments_customer_id_fkey";
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_customer_id_fkey"
    FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Appointment → Service: Add SetNull
ALTER TABLE "appointments" DROP CONSTRAINT IF EXISTS "appointments_service_id_fkey";
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_service_id_fkey"
    FOREIGN KEY ("service_id") REFERENCES "services"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Appointment → Staff: Add SetNull
ALTER TABLE "appointments" DROP CONSTRAINT IF EXISTS "appointments_staff_id_fkey";
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_staff_id_fkey"
    FOREIGN KEY ("staff_id") REFERENCES "staff"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- ============================================================================
-- KNOWLEDGE_DOCUMENT: Multiple relationship changes
-- ============================================================================
-- KnowledgeDocument → Tenant: Cascade → Restrict
ALTER TABLE "knowledge_documents" DROP CONSTRAINT IF EXISTS "knowledge_documents_tenant_id_fkey";
ALTER TABLE "knowledge_documents" ADD CONSTRAINT "knowledge_documents_tenant_id_fkey"
    FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- KnowledgeDocument → Industry: Add SetNull
ALTER TABLE "knowledge_documents" DROP CONSTRAINT IF EXISTS "knowledge_documents_industry_id_fkey";
ALTER TABLE "knowledge_documents" ADD CONSTRAINT "knowledge_documents_industry_id_fkey"
    FOREIGN KEY ("industry_id") REFERENCES "industries"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- ============================================================================
-- CRM_INTEGRATION: Tenant relationship - Cascade → Restrict
-- ============================================================================
ALTER TABLE "crm_integrations" DROP CONSTRAINT IF EXISTS "crm_integrations_tenant_id_fkey";
ALTER TABLE "crm_integrations" ADD CONSTRAINT "crm_integrations_tenant_id_fkey"
    FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ============================================================================
-- WEBHOOK_CONFIG: Tenant relationship - Cascade → Restrict
-- ============================================================================
ALTER TABLE "webhook_configs" DROP CONSTRAINT IF EXISTS "webhook_configs_tenant_id_fkey";
ALTER TABLE "webhook_configs" ADD CONSTRAINT "webhook_configs_tenant_id_fkey"
    FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ============================================================================
-- INVOICE: Subscription relationship - Add Restrict (preserve billing history)
-- ============================================================================
ALTER TABLE "invoices" DROP CONSTRAINT IF EXISTS "invoices_subscription_id_fkey";
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_subscription_id_fkey"
    FOREIGN KEY ("subscription_id") REFERENCES "subscriptions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ============================================================================
-- AUDIT_LOG: SetNull for tenant and user (preserve audit history)
-- ============================================================================
ALTER TABLE "audit_logs" DROP CONSTRAINT IF EXISTS "audit_logs_tenant_id_fkey";
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_tenant_id_fkey"
    FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "audit_logs" DROP CONSTRAINT IF EXISTS "audit_logs_user_id_fkey";
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
