-- Migration: Remove Stripe billing, keep usage tracking
-- All billing is now handled manually via Stripe Dashboard.
-- This migration makes Stripe IDs optional and adds admin_managed flag.

-- Make stripe_customer_id optional (drop NOT NULL)
-- Note: We keep the column and unique constraint for historical data
ALTER TABLE "subscriptions" ALTER COLUMN "stripe_customer_id" DROP NOT NULL;

-- Add admin_managed flag to indicate manual billing management
ALTER TABLE "subscriptions" ADD COLUMN IF NOT EXISTS "admin_managed" BOOLEAN DEFAULT true;

-- Update existing subscriptions to be admin-managed
UPDATE "subscriptions" SET "admin_managed" = true WHERE "admin_managed" IS NULL;

-- Add comment to document the change
COMMENT ON TABLE "subscriptions" IS 'Subscription records with usage tracking. Billing is managed via Stripe Dashboard (admin_managed = true).';
COMMENT ON COLUMN "subscriptions"."stripe_customer_id" IS 'Optional: Stripe customer ID for historical reference. May be null for new admin-created subscriptions.';
COMMENT ON COLUMN "subscriptions"."stripe_subscription_id" IS 'Optional: Stripe subscription ID for historical reference. Typically null for admin-managed subscriptions.';
COMMENT ON COLUMN "subscriptions"."admin_managed" IS 'Whether this subscription is managed manually via admin dashboard rather than through Stripe checkout.';

-- Note: Invoice and PaymentMethod tables are kept for historical data
-- They are @deprecated and not used for new billing operations
COMMENT ON TABLE "invoices" IS '@deprecated - Historical data only. New invoices are created directly in Stripe Dashboard.';
COMMENT ON TABLE "payment_methods" IS '@deprecated - Historical data only. Payment methods are managed directly in Stripe Dashboard.';
