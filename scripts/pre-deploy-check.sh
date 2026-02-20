#!/bin/bash

# ============================================================================
# VECTERAI Pre-Deployment Check Script
# ============================================================================
# Run this script before deploying to ensure everything is ready.
# Usage: ./scripts/pre-deploy-check.sh
# ============================================================================

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

echo ""
echo "============================================================================"
echo "  VECTERAI Pre-Deployment Checklist"
echo "============================================================================"
echo ""

CHECKS_PASSED=0
CHECKS_FAILED=0
CHECKS_WARNED=0

# Function to check a requirement
check() {
    local check_name="$1"
    local check_cmd="$2"
    local required="${3:-true}"

    echo -n "Checking: $check_name... "

    if eval "$check_cmd" > /dev/null 2>&1; then
        echo -e "${GREEN}OK${NC}"
        ((CHECKS_PASSED++))
        return 0
    else
        if [ "$required" = "true" ]; then
            echo -e "${RED}FAILED${NC}"
            ((CHECKS_FAILED++))
            return 1
        else
            echo -e "${YELLOW}OPTIONAL${NC}"
            ((CHECKS_WARNED++))
            return 0
        fi
    fi
}

# Function to check environment variable
check_env() {
    local var_name="$1"
    local required="${2:-true}"

    echo -n "Checking: $var_name... "

    # Load .env if exists
    if [ -f .env ]; then
        source .env 2>/dev/null || true
    fi

    if [ -n "${!var_name}" ]; then
        echo -e "${GREEN}SET${NC}"
        ((CHECKS_PASSED++))
        return 0
    else
        if [ "$required" = "true" ]; then
            echo -e "${RED}NOT SET${NC}"
            ((CHECKS_FAILED++))
            return 1
        else
            echo -e "${YELLOW}OPTIONAL${NC}"
            ((CHECKS_WARNED++))
            return 0
        fi
    fi
}

echo "----------------------------------------------------------------------------"
echo "  1. DEPENDENCIES"
echo "----------------------------------------------------------------------------"

check "Node.js installed" "command -v node"
check "npm installed" "command -v npm"
check "node_modules exist" "test -d node_modules"
check "Docker installed" "command -v docker" "false"
check "Docker Compose installed" "command -v docker-compose || docker compose version" "false"

echo ""
echo "----------------------------------------------------------------------------"
echo "  2. BUILD STATUS"
echo "----------------------------------------------------------------------------"

check "TypeScript compilation" "npx nx run-many --target=build --all --skip-nx-cache 2>&1 | grep -q 'Successfully ran'"

echo ""
echo "----------------------------------------------------------------------------"
echo "  3. DATABASE"
echo "----------------------------------------------------------------------------"

check "Prisma client generated" "test -d node_modules/.prisma/client"
check "Prisma schema exists" "test -f packages/database/prisma/schema.prisma"
check "Migrations exist" "test -d packages/database/prisma/migrations"

echo ""
echo "----------------------------------------------------------------------------"
echo "  4. CONFIGURATION FILES"
echo "----------------------------------------------------------------------------"

check ".env.example exists" "test -f .env.example"
check "railway.toml exists" "test -f railway.toml"
check "docker-compose.prod.yml exists" "test -f infrastructure/docker/docker-compose.prod.yml"

echo ""
echo "----------------------------------------------------------------------------"
echo "  5. DOCKERFILES"
echo "----------------------------------------------------------------------------"

check "API Gateway Dockerfile" "test -f apps/api-gateway/Dockerfile"
check "Business Dashboard Dockerfile" "test -f apps/business-dashboard/Dockerfile"
check "Admin Dashboard Dockerfile" "test -f apps/admin-dashboard/Dockerfile"
check "Context Service Dockerfile" "test -f apps/context-service/Dockerfile"
check "Knowledge Service Dockerfile" "test -f apps/knowledge-service/Dockerfile"
check "AI NLP Service Dockerfile" "test -f apps/ai-nlp-service/Dockerfile"

echo ""
echo "----------------------------------------------------------------------------"
echo "  6. ENVIRONMENT VARIABLES (from .env file)"
echo "----------------------------------------------------------------------------"

if [ -f .env ]; then
    echo -e "${GREEN}Found .env file${NC}"
    echo ""

    # Required variables
    check_env "DATABASE_URL" "true"
    check_env "JWT_SECRET" "true"
    check_env "JWT_REFRESH_SECRET" "true"

    # External services (required for full functionality)
    check_env "VAPI_API_KEY" "true"
    check_env "OPENAI_API_KEY" "true"
    check_env "TWILIO_ACCOUNT_SID" "true"
    check_env "TWILIO_AUTH_TOKEN" "true"
    check_env "TWILIO_PHONE_NUMBER" "true"

    # Optional services
    check_env "ELEVENLABS_API_KEY" "false"
    check_env "SENDGRID_API_KEY" "false"
    check_env "RESEND_API_KEY" "false"
    check_env "SENTRY_DSN" "false"
else
    echo -e "${YELLOW}No .env file found. Create one from .env.example${NC}"
    ((CHECKS_WARNED++))
fi

echo ""
echo "----------------------------------------------------------------------------"
echo "  7. SECURITY"
echo "----------------------------------------------------------------------------"

# Check for hardcoded secrets
echo -n "Checking: No hardcoded secrets in code... "
if grep -r "sk_live_\|sk_test_\|AKIA" --include="*.ts" --include="*.tsx" --include="*.js" apps/ packages/ 2>/dev/null | grep -v node_modules | grep -v ".env"; then
    echo -e "${RED}POTENTIAL SECRETS FOUND${NC}"
    ((CHECKS_FAILED++))
else
    echo -e "${GREEN}OK${NC}"
    ((CHECKS_PASSED++))
fi

# Check .gitignore
check ".gitignore includes .env" "grep -q '^\.env' .gitignore"

echo ""
echo "============================================================================"
echo "  PRE-DEPLOYMENT SUMMARY"
echo "============================================================================"
echo ""
echo -e "Passed:   ${GREEN}$CHECKS_PASSED${NC}"
echo -e "Failed:   ${RED}$CHECKS_FAILED${NC}"
echo -e "Warnings: ${YELLOW}$CHECKS_WARNED${NC}"
echo ""

if [ $CHECKS_FAILED -eq 0 ]; then
    echo -e "${GREEN}All critical checks passed! Ready for deployment.${NC}"
    echo ""
    echo "Next steps:"
    echo "  1. Run database migrations: cd packages/database && npx prisma migrate deploy"
    echo "  2. Seed the database: npx prisma db seed"
    echo "  3. Deploy to Railway or run Docker: docker-compose -f infrastructure/docker/docker-compose.prod.yml up -d"
    echo "  4. Configure Vapi webhooks to point to your deployed API"
    echo "  5. Run verification: ./scripts/verify-deployment.sh https://api.yourdomain.com https://app.yourdomain.com"
    exit 0
else
    echo -e "${RED}Some critical checks failed. Please fix the issues above before deploying.${NC}"
    exit 1
fi
