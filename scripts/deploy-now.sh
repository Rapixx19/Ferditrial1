#!/bin/bash
# VecteraAI Production Deployment Script
# Run this script after authenticating with Railway and Vercel

set -e

echo "=============================================="
echo "VecteraAI Production Deployment"
echo "=============================================="

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Load environment variables
if [ -f .env ]; then
    export $(grep -v '^#' .env | xargs)
    echo -e "${GREEN}Loaded environment variables from .env${NC}"
else
    echo -e "${RED}Error: .env file not found${NC}"
    exit 1
fi

# Check authentication
echo ""
echo "Step 1: Checking authentication..."

if ! railway whoami &>/dev/null; then
    echo -e "${YELLOW}Railway not authenticated. Running 'railway login'...${NC}"
    railway login
fi

if ! vercel whoami &>/dev/null; then
    echo -e "${YELLOW}Vercel not authenticated. Running 'vercel login'...${NC}"
    vercel login
fi

echo -e "${GREEN}Authentication verified!${NC}"

# Step 2: Deploy API Gateway to Railway
echo ""
echo "Step 2: Deploying API Gateway to Railway..."
echo "Please select or create a Railway project when prompted."

cd apps/api-gateway

# Initialize Railway if not already done
if [ ! -f "railway.json" ]; then
    echo "Initializing Railway project..."
    railway init
fi

# Set environment variables on Railway
echo "Setting environment variables..."
railway variables set NODE_ENV=production
railway variables set DATABASE_URL="$DATABASE_URL"
railway variables set DIRECT_URL="$DIRECT_URL"
railway variables set JWT_SECRET="$JWT_SECRET"
railway variables set JWT_REFRESH_SECRET="$JWT_REFRESH_SECRET"
railway variables set CRM_ENCRYPTION_KEY="$CRM_ENCRYPTION_KEY"
railway variables set CALENDAR_ENCRYPTION_KEY="$CALENDAR_ENCRYPTION_KEY"
railway variables set INTERNAL_API_KEY="$INTERNAL_API_KEY"
railway variables set OPENAI_API_KEY="$OPENAI_API_KEY"
railway variables set VAPI_API_KEY="$VAPI_API_KEY"
railway variables set VAPI_WEBHOOK_SECRET="$VAPI_WEBHOOK_SECRET"
railway variables set RESEND_API_KEY="$RESEND_API_KEY"
railway variables set SENTRY_DSN="$SENTRY_DSN"
railway variables set CORS_ORIGINS="$CORS_ORIGINS"
railway variables set API_BASE_URL="$API_BASE_URL"
railway variables set FRONTEND_URL="$FRONTEND_URL"
railway variables set LOG_LEVEL=info
railway variables set PORT=3000

# Deploy
echo "Deploying to Railway..."
railway up --detach

cd ../..

echo -e "${GREEN}API Gateway deployment initiated!${NC}"

# Step 3: Deploy Business Dashboard to Vercel
echo ""
echo "Step 3: Deploying Business Dashboard to Vercel..."

cd apps/business-dashboard

# Deploy to Vercel
echo "Deploying to Vercel..."
vercel --prod --yes \
    -e NEXT_PUBLIC_API_URL="$API_BASE_URL" \
    -e NEXT_PUBLIC_SENTRY_DSN="$SENTRY_DSN"

cd ../..

echo -e "${GREEN}Business Dashboard deployment initiated!${NC}"

# Step 4: Deploy Admin Dashboard to Vercel
echo ""
echo "Step 4: Deploying Admin Dashboard to Vercel..."

cd apps/admin-dashboard

# Deploy to Vercel
echo "Deploying to Vercel..."
vercel --prod --yes \
    -e NEXT_PUBLIC_API_URL="$API_BASE_URL" \
    -e NEXT_PUBLIC_SENTRY_DSN="$SENTRY_DSN"

cd ../..

echo -e "${GREEN}Admin Dashboard deployment initiated!${NC}"

# Step 5: Verification
echo ""
echo "=============================================="
echo "Deployment Complete!"
echo "=============================================="
echo ""
echo "Next steps:"
echo "1. Check Railway dashboard for API Gateway URL"
echo "2. Check Vercel dashboard for dashboard URLs"
echo "3. Update .env with actual production URLs"
echo "4. Update CORS_ORIGINS with actual Vercel URLs"
echo "5. Redeploy API Gateway with updated URLs"
echo ""
echo "Verification commands:"
echo "  curl https://YOUR_RAILWAY_URL/health"
echo "  curl https://YOUR_RAILWAY_URL/health/ready"
echo ""
echo -e "${GREEN}Deployment script finished!${NC}"
