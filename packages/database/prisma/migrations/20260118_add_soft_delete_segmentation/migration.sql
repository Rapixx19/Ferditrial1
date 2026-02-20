-- Add soft delete fields to customers table
ALTER TABLE "customers" ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMP(3);
ALTER TABLE "customers" ADD COLUMN IF NOT EXISTS "deleted_by" UUID;

-- Add soft delete fields to appointments table
ALTER TABLE "appointments" ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMP(3);
ALTER TABLE "appointments" ADD COLUMN IF NOT EXISTS "deleted_by" UUID;

-- Add soft delete fields to services table
ALTER TABLE "services" ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMP(3);
ALTER TABLE "services" ADD COLUMN IF NOT EXISTS "deleted_by" UUID;

-- Add soft delete fields to staff table
ALTER TABLE "staff" ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMP(3);
ALTER TABLE "staff" ADD COLUMN IF NOT EXISTS "deleted_by" UUID;

-- Add soft delete fields to locations table
ALTER TABLE "locations" ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMP(3);
ALTER TABLE "locations" ADD COLUMN IF NOT EXISTS "deleted_by" UUID;

-- Add soft delete fields to knowledge_documents table
ALTER TABLE "knowledge_documents" ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMP(3);
ALTER TABLE "knowledge_documents" ADD COLUMN IF NOT EXISTS "deleted_by" UUID;

-- Create indexes for soft delete queries
CREATE INDEX IF NOT EXISTS "customers_deleted_at_idx" ON "customers"("deleted_at");
CREATE INDEX IF NOT EXISTS "appointments_deleted_at_idx" ON "appointments"("deleted_at");
CREATE INDEX IF NOT EXISTS "services_deleted_at_idx" ON "services"("deleted_at");
CREATE INDEX IF NOT EXISTS "staff_deleted_at_idx" ON "staff"("deleted_at");
CREATE INDEX IF NOT EXISTS "locations_deleted_at_idx" ON "locations"("deleted_at");
CREATE INDEX IF NOT EXISTS "knowledge_documents_deleted_at_idx" ON "knowledge_documents"("deleted_at");

-- Create customer_segments table for customer segmentation
CREATE TABLE IF NOT EXISTS "customer_segments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "description" TEXT,
    "rules" JSONB NOT NULL DEFAULT '[]',
    "is_static" BOOLEAN NOT NULL DEFAULT false,
    "member_count" INTEGER NOT NULL DEFAULT 0,
    "last_refresh" TIMESTAMP(3),
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "customer_segments_pkey" PRIMARY KEY ("id")
);

-- Create index on tenant_id for customer_segments
CREATE INDEX IF NOT EXISTS "customer_segments_tenant_id_idx" ON "customer_segments"("tenant_id");

-- Create customer_segment_memberships table for tracking segment membership
CREATE TABLE IF NOT EXISTS "customer_segment_memberships" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "segment_id" UUID NOT NULL,
    "customer_id" UUID NOT NULL,
    "added_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "customer_segment_memberships_pkey" PRIMARY KEY ("id")
);

-- Create unique constraint for segment membership
CREATE UNIQUE INDEX IF NOT EXISTS "customer_segment_memberships_segment_customer_key" ON "customer_segment_memberships"("segment_id", "customer_id");

-- Create indexes for segment membership queries
CREATE INDEX IF NOT EXISTS "customer_segment_memberships_segment_id_idx" ON "customer_segment_memberships"("segment_id");
CREATE INDEX IF NOT EXISTS "customer_segment_memberships_customer_id_idx" ON "customer_segment_memberships"("customer_id");

-- Add foreign key constraint for segment membership
ALTER TABLE "customer_segment_memberships" ADD CONSTRAINT "customer_segment_memberships_segment_id_fkey"
    FOREIGN KEY ("segment_id") REFERENCES "customer_segments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "customer_segment_memberships" ADD CONSTRAINT "customer_segment_memberships_customer_id_fkey"
    FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Add comments for documentation
COMMENT ON TABLE "customer_segments" IS 'Customer segments for targeted marketing and filtering. Segments can be static (manually assigned) or dynamic (rule-based).';
COMMENT ON TABLE "customer_segment_memberships" IS 'Tracks which customers belong to which segments.';

COMMENT ON COLUMN "customer_segments"."rules" IS 'JSON array of rule objects with field, operator, and value for dynamic segment matching.';
COMMENT ON COLUMN "customer_segments"."is_static" IS 'If true, members are manually assigned. If false, members are determined by rules.';
COMMENT ON COLUMN "customer_segments"."member_count" IS 'Cached count of segment members for display purposes.';
COMMENT ON COLUMN "customer_segments"."last_refresh" IS 'Timestamp of last dynamic membership recalculation.';

COMMENT ON COLUMN "customers"."deleted_at" IS 'Soft delete timestamp. Non-null indicates the record is deleted.';
COMMENT ON COLUMN "customers"."deleted_by" IS 'UUID of the user who soft-deleted this record.';
COMMENT ON COLUMN "appointments"."deleted_at" IS 'Soft delete timestamp. Non-null indicates the record is deleted.';
COMMENT ON COLUMN "appointments"."deleted_by" IS 'UUID of the user who soft-deleted this record.';
