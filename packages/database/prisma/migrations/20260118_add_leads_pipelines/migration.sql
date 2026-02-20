-- Create pipelines table for sales pipeline management
CREATE TABLE IF NOT EXISTS "pipelines" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "description" TEXT,
    "is_default" BOOLEAN NOT NULL DEFAULT false,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pipelines_pkey" PRIMARY KEY ("id")
);

-- Create unique constraint for default pipeline per tenant
CREATE UNIQUE INDEX IF NOT EXISTS "tenant_default_pipeline" ON "pipelines"("tenant_id", "is_default") WHERE "is_default" = true;

-- Create index on tenant_id for pipelines
CREATE INDEX IF NOT EXISTS "pipelines_tenant_id_idx" ON "pipelines"("tenant_id");

-- Add foreign key constraint for pipeline tenant
ALTER TABLE "pipelines" ADD CONSTRAINT "pipelines_tenant_id_fkey"
    FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Create pipeline_stages table for pipeline stage management
CREATE TABLE IF NOT EXISTS "pipeline_stages" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "pipeline_id" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "description" TEXT,
    "color" VARCHAR(20),
    "position" INTEGER NOT NULL DEFAULT 0,
    "probability" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pipeline_stages_pkey" PRIMARY KEY ("id")
);

-- Create unique constraint for stage position within pipeline
CREATE UNIQUE INDEX IF NOT EXISTS "pipeline_stages_pipeline_position_key" ON "pipeline_stages"("pipeline_id", "position");

-- Create index on pipeline_id for stages
CREATE INDEX IF NOT EXISTS "pipeline_stages_pipeline_id_idx" ON "pipeline_stages"("pipeline_id");

-- Add foreign key constraint for stage pipeline
ALTER TABLE "pipeline_stages" ADD CONSTRAINT "pipeline_stages_pipeline_id_fkey"
    FOREIGN KEY ("pipeline_id") REFERENCES "pipelines"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Create leads table for lead management
CREATE TABLE IF NOT EXISTS "leads" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "pipeline_id" UUID,
    "stage_id" UUID,
    "assigned_staff_id" UUID,
    "customer_id" UUID,
    "first_name" VARCHAR(100),
    "last_name" VARCHAR(100),
    "email" VARCHAR(255),
    "phone" VARCHAR(20),
    "company" VARCHAR(255),
    "job_title" VARCHAR(100),
    "source" VARCHAR(100),
    "status" VARCHAR(50) NOT NULL DEFAULT 'new',
    "score" INTEGER NOT NULL DEFAULT 0,
    "value" DECIMAL(12, 2),
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "notes" TEXT,
    "lost_reason" TEXT,
    "converted_at" TIMESTAMP(3),
    "last_contacted_at" TIMESTAMP(3),
    "next_follow_up_at" TIMESTAMP(3),
    "metadata" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "leads_pkey" PRIMARY KEY ("id")
);

-- Create indexes for leads table
CREATE INDEX IF NOT EXISTS "leads_tenant_id_idx" ON "leads"("tenant_id");
CREATE INDEX IF NOT EXISTS "leads_pipeline_id_idx" ON "leads"("pipeline_id");
CREATE INDEX IF NOT EXISTS "leads_stage_id_idx" ON "leads"("stage_id");
CREATE INDEX IF NOT EXISTS "leads_assigned_staff_id_idx" ON "leads"("assigned_staff_id");
CREATE INDEX IF NOT EXISTS "leads_status_idx" ON "leads"("status");
CREATE INDEX IF NOT EXISTS "leads_score_idx" ON "leads"("score");
CREATE INDEX IF NOT EXISTS "leads_created_at_idx" ON "leads"("created_at" DESC);

-- Add foreign key constraints for leads
ALTER TABLE "leads" ADD CONSTRAINT "leads_pipeline_id_fkey"
    FOREIGN KEY ("pipeline_id") REFERENCES "pipelines"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "leads" ADD CONSTRAINT "leads_stage_id_fkey"
    FOREIGN KEY ("stage_id") REFERENCES "pipeline_stages"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "leads" ADD CONSTRAINT "leads_assigned_staff_id_fkey"
    FOREIGN KEY ("assigned_staff_id") REFERENCES "staff"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Create lead_activities table for activity tracking
CREATE TABLE IF NOT EXISTS "lead_activities" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "lead_id" UUID NOT NULL,
    "staff_id" UUID,
    "type" VARCHAR(50) NOT NULL,
    "title" VARCHAR(255),
    "content" TEXT,
    "from_stage_id" UUID,
    "to_stage_id" UUID,
    "metadata" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lead_activities_pkey" PRIMARY KEY ("id")
);

-- Create indexes for lead_activities table
CREATE INDEX IF NOT EXISTS "lead_activities_lead_id_idx" ON "lead_activities"("lead_id");
CREATE INDEX IF NOT EXISTS "lead_activities_type_idx" ON "lead_activities"("type");
CREATE INDEX IF NOT EXISTS "lead_activities_created_at_idx" ON "lead_activities"("created_at" DESC);

-- Add foreign key constraints for lead_activities
ALTER TABLE "lead_activities" ADD CONSTRAINT "lead_activities_lead_id_fkey"
    FOREIGN KEY ("lead_id") REFERENCES "leads"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Add comments for documentation
COMMENT ON TABLE "pipelines" IS 'Sales pipelines for lead management. Each tenant can have multiple pipelines with one default pipeline.';
COMMENT ON TABLE "pipeline_stages" IS 'Pipeline stages with ordering and win probability for forecasting. Stages are ordered by position within each pipeline.';
COMMENT ON TABLE "leads" IS 'Sales leads that can be assigned to pipeline stages and staff members. Leads can be converted to customers.';
COMMENT ON TABLE "lead_activities" IS 'Activity tracking for leads including notes, calls, emails, meetings, tasks, and stage changes.';

COMMENT ON COLUMN "pipelines"."is_default" IS 'Whether this is the default pipeline for the tenant. Only one pipeline per tenant can be default.';
COMMENT ON COLUMN "pipeline_stages"."position" IS 'Order of the stage within the pipeline (0-indexed). Lower values appear first.';
COMMENT ON COLUMN "pipeline_stages"."probability" IS 'Win probability percentage (0-100) for forecasting.';
COMMENT ON COLUMN "pipeline_stages"."color" IS 'Hex color code for UI display (e.g., #FF5733).';
COMMENT ON COLUMN "leads"."status" IS 'Lead status: new, contacted, qualified, proposal, negotiation, won, lost';
COMMENT ON COLUMN "leads"."score" IS 'Lead score from 0 to 100 for prioritization.';
COMMENT ON COLUMN "leads"."value" IS 'Estimated deal value in currency.';
COMMENT ON COLUMN "leads"."source" IS 'Lead source: website, referral, cold_call, advertisement, social_media, email_campaign, trade_show, partner, other';
COMMENT ON COLUMN "lead_activities"."type" IS 'Activity type: note, call, email, meeting, task, stage_change';
COMMENT ON COLUMN "lead_activities"."from_stage_id" IS 'Previous stage ID for stage_change activities.';
COMMENT ON COLUMN "lead_activities"."to_stage_id" IS 'New stage ID for stage_change activities.';
