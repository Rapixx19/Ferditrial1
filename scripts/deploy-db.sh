#!/bin/bash
# =============================================================================
# VECTERAI Database Deployment Script
# =============================================================================
# Runs Prisma migrations and seeds industry data on the target database.
#
# Usage:
#   DATABASE_URL="postgresql://..." ./scripts/deploy-db.sh
#
# For Railway:
#   railway run ./scripts/deploy-db.sh
# =============================================================================

set -euo pipefail

echo "============================================"
echo "  VECTERAI Database Deployment"
echo "============================================"
echo ""

# Check DATABASE_URL is set
if [ -z "${DATABASE_URL:-}" ]; then
  echo "ERROR: DATABASE_URL environment variable is not set."
  echo "Set it or run via: railway run ./scripts/deploy-db.sh"
  exit 1
fi

echo "Step 1/3: Running Prisma migrations..."
npx prisma migrate deploy --schema=packages/database/prisma/schema.prisma
echo "  Migrations applied successfully."
echo ""

echo "Step 2/3: Generating Prisma client..."
npx prisma generate --schema=packages/database/prisma/schema.prisma
echo "  Prisma client generated."
echo ""

echo "Step 3/3: Seeding database..."
npx prisma db seed
echo "  Seed data applied."
echo ""

echo "============================================"
echo "  Database deployment complete!"
echo "============================================"
