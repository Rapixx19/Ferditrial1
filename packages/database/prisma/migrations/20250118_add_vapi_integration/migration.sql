-- Add Vapi integration fields to tenants table
ALTER TABLE "tenants" ADD COLUMN IF NOT EXISTS "vapi_assistant_id" VARCHAR(255);
ALTER TABLE "tenants" ADD COLUMN IF NOT EXISTS "vapi_phone_number_id" VARCHAR(255);
ALTER TABLE "tenants" ADD COLUMN IF NOT EXISTS "voice_provider" VARCHAR(20) NOT NULL DEFAULT 'twilio';

-- Add Vapi fields to calls table
ALTER TABLE "calls" ADD COLUMN IF NOT EXISTS "vapi_call_id" VARCHAR(255);
ALTER TABLE "calls" ADD COLUMN IF NOT EXISTS "voice_provider" VARCHAR(20);
ALTER TABLE "calls" ADD COLUMN IF NOT EXISTS "vapi_cost" DECIMAL(10, 4);
ALTER TABLE "calls" ADD COLUMN IF NOT EXISTS "vapi_summary" TEXT;
ALTER TABLE "calls" ADD COLUMN IF NOT EXISTS "vapi_end_reason" VARCHAR(50);

-- Create unique index on vapi_call_id
CREATE UNIQUE INDEX IF NOT EXISTS "calls_vapi_call_id_key" ON "calls"("vapi_call_id");

-- Create index on vapi_call_id for faster lookups
CREATE INDEX IF NOT EXISTS "calls_vapi_call_id_idx" ON "calls"("vapi_call_id");

-- Create vapi_calls table for extended Vapi call data
CREATE TABLE IF NOT EXISTS "vapi_calls" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "call_id" UUID NOT NULL,
    "vapi_call_id" VARCHAR(255) NOT NULL,
    "assistant_id" VARCHAR(255) NOT NULL,
    "transcript" JSONB NOT NULL DEFAULT '[]',
    "messages" JSONB NOT NULL DEFAULT '[]',
    "tool_calls" JSONB NOT NULL DEFAULT '[]',
    "analysis" JSONB NOT NULL DEFAULT '{}',
    "cost" DECIMAL(10, 4),
    "end_reason" VARCHAR(50),
    "summary" TEXT,
    "metadata" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "vapi_calls_pkey" PRIMARY KEY ("id")
);

-- Create unique constraints on vapi_calls
CREATE UNIQUE INDEX IF NOT EXISTS "vapi_calls_call_id_key" ON "vapi_calls"("call_id");
CREATE UNIQUE INDEX IF NOT EXISTS "vapi_calls_vapi_call_id_key" ON "vapi_calls"("vapi_call_id");

-- Create index on vapi_call_id for faster lookups
CREATE INDEX IF NOT EXISTS "vapi_calls_vapi_call_id_idx" ON "vapi_calls"("vapi_call_id");

-- Add foreign key constraint
ALTER TABLE "vapi_calls" ADD CONSTRAINT "vapi_calls_call_id_fkey"
    FOREIGN KEY ("call_id") REFERENCES "calls"("id") ON DELETE CASCADE ON UPDATE CASCADE;
