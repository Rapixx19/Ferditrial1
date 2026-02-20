-- AlterTable for Appointment (add restaurant-specific fields)
ALTER TABLE "appointments" ADD COLUMN IF NOT EXISTS "party_size" INTEGER;
ALTER TABLE "appointments" ADD COLUMN IF NOT EXISTS "special_requests" TEXT;
ALTER TABLE "appointments" ADD COLUMN IF NOT EXISTS "table_preference" VARCHAR(50);

-- CreateIndex for party size
CREATE INDEX IF NOT EXISTS "appointments_tenant_id_party_size_idx" ON "appointments"("tenant_id", "party_size");

-- AlterTable for MenuItem (add allergen and dietary fields)
ALTER TABLE "menu_items" ADD COLUMN IF NOT EXISTS "allergens" TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "menu_items" ADD COLUMN IF NOT EXISTS "preparation_time" INTEGER;
ALTER TABLE "menu_items" ADD COLUMN IF NOT EXISTS "is_vegetarian" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "menu_items" ADD COLUMN IF NOT EXISTS "is_vegan" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "menu_items" ADD COLUMN IF NOT EXISTS "is_gluten_free" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex for dietary filters
CREATE INDEX IF NOT EXISTS "menu_items_tenant_id_is_vegetarian_idx" ON "menu_items"("tenant_id", "is_vegetarian");
CREATE INDEX IF NOT EXISTS "menu_items_tenant_id_is_vegan_idx" ON "menu_items"("tenant_id", "is_vegan");
CREATE INDEX IF NOT EXISTS "menu_items_tenant_id_is_gluten_free_idx" ON "menu_items"("tenant_id", "is_gluten_free");
