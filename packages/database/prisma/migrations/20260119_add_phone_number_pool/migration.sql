-- CreateTable: phone_number_pool
-- Manages phone numbers with lifecycle tracking (available -> assigned -> cooling_off -> available)
CREATE TABLE IF NOT EXISTS "phone_number_pool" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "phone_number" VARCHAR(20) NOT NULL,
  "type" VARCHAR(20) NOT NULL,
  "status" VARCHAR(20) NOT NULL DEFAULT 'available',
  "current_tenant_id" UUID,
  "assigned_at" TIMESTAMPTZ,
  "released_at" TIMESTAMPTZ,
  "cooling_off_until" TIMESTAMPTZ,
  "previous_tenants" JSONB NOT NULL DEFAULT '[]',
  "provider" VARCHAR(20) NOT NULL DEFAULT 'twilio',
  "country" VARCHAR(2),
  "capabilities" JSONB NOT NULL DEFAULT '{}',
  "monthly_fee" DECIMAL(10, 2),
  "metadata" JSONB NOT NULL DEFAULT '{}',
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "phone_number_pool_pkey" PRIMARY KEY ("id")
);

-- CreateIndex: phone_number_pool unique constraint
CREATE UNIQUE INDEX IF NOT EXISTS "phone_number_pool_phone_number_key" ON "phone_number_pool"("phone_number");

-- CreateIndex: phone_number_pool status index
CREATE INDEX IF NOT EXISTS "phone_number_pool_status_idx" ON "phone_number_pool"("status");

-- CreateIndex: phone_number_pool current_tenant_id index
CREATE INDEX IF NOT EXISTS "phone_number_pool_current_tenant_id_idx" ON "phone_number_pool"("current_tenant_id");

-- CreateIndex: phone_number_pool cooling_off_until index
CREATE INDEX IF NOT EXISTS "phone_number_pool_cooling_off_until_idx" ON "phone_number_pool"("cooling_off_until");

-- CreateIndex: phone_number_pool type index
CREATE INDEX IF NOT EXISTS "phone_number_pool_type_idx" ON "phone_number_pool"("type");

-- CreateTable: archived_conversations
-- Stores conversation history when phone numbers are released (GDPR compliant)
CREATE TABLE IF NOT EXISTS "archived_conversations" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "original_tenant_id" UUID NOT NULL,
  "original_tenant_name" VARCHAR(255) NOT NULL,
  "phone_number" VARCHAR(20) NOT NULL,
  "customer_phone" VARCHAR(20) NOT NULL,
  "customer_name" VARCHAR(255),
  "messages" JSONB NOT NULL DEFAULT '[]',
  "message_count" INTEGER NOT NULL DEFAULT 0,
  "first_message_at" TIMESTAMPTZ NOT NULL,
  "last_message_at" TIMESTAMPTZ NOT NULL,
  "archived_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "archived_reason" VARCHAR(50) NOT NULL,
  "retention_until" TIMESTAMPTZ NOT NULL,
  "metadata" JSONB NOT NULL DEFAULT '{}',

  CONSTRAINT "archived_conversations_pkey" PRIMARY KEY ("id")
);

-- CreateIndex: archived_conversations original_tenant_id index
CREATE INDEX IF NOT EXISTS "archived_conversations_original_tenant_id_idx" ON "archived_conversations"("original_tenant_id");

-- CreateIndex: archived_conversations phone_number index
CREATE INDEX IF NOT EXISTS "archived_conversations_phone_number_idx" ON "archived_conversations"("phone_number");

-- CreateIndex: archived_conversations customer_phone index
CREATE INDEX IF NOT EXISTS "archived_conversations_customer_phone_idx" ON "archived_conversations"("customer_phone");

-- CreateIndex: archived_conversations retention_until index
CREATE INDEX IF NOT EXISTS "archived_conversations_retention_until_idx" ON "archived_conversations"("retention_until");
