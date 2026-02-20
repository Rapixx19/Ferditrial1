#!/bin/bash

# =============================================================================
# VECTERAI Pre-Launch Verification Script
# =============================================================================
# This script performs comprehensive pre-launch verification checks for
# the VECTERAI platform deployment.
#
# Usage: ./scripts/verify-prelaunch.sh [API_DOMAIN]
#
# Environment: Requires the following env vars or .env file:
# - DATABASE_URL
# - JWT_SECRET, JWT_REFRESH_SECRET
# - VAPI_API_KEY, VAPI_WEBHOOK_SECRET
# - TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN
# - OPENAI_API_KEY
# - RESEND_API_KEY (or SENDGRID_API_KEY)
# - SENTRY_DSN
# =============================================================================

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Counters
PASS_COUNT=0
WARN_COUNT=0
FAIL_COUNT=0

# Print functions
print_header() {
    echo ""
    echo -e "${BLUE}============================================================${NC}"
    echo -e "${BLUE}$1${NC}"
    echo -e "${BLUE}============================================================${NC}"
}

print_section() {
    echo ""
    echo -e "${YELLOW}--- $1 ---${NC}"
}

print_pass() {
    echo -e "${GREEN}[PASS]${NC} $1"
    ((PASS_COUNT++))
}

print_warn() {
    echo -e "${YELLOW}[WARN]${NC} $1"
    ((WARN_COUNT++))
}

print_fail() {
    echo -e "${RED}[FAIL]${NC} $1"
    ((FAIL_COUNT++))
}

print_info() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

# Get API domain from argument or environment
API_DOMAIN="${1:-${API_BASE_URL:-http://localhost:3000}}"

print_header "VECTERAI Pre-Launch Verification"
echo "API Domain: $API_DOMAIN"
echo "Date: $(date)"

# =============================================================================
# 1. ENVIRONMENT VARIABLES CHECK
# =============================================================================
print_header "1. Environment Variables Check"

# Load .env file if it exists
if [ -f "apps/api-gateway/.env" ]; then
    print_info "Loading environment from apps/api-gateway/.env"
    export $(grep -v '^#' apps/api-gateway/.env | xargs)
elif [ -f ".env" ]; then
    print_info "Loading environment from .env"
    export $(grep -v '^#' .env | xargs)
fi

# Required variables
REQUIRED_VARS=(
    "DATABASE_URL"
    "DIRECT_URL"
    "JWT_SECRET"
    "JWT_REFRESH_SECRET"
    "CRM_ENCRYPTION_KEY"
)

# Optional but recommended variables
RECOMMENDED_VARS=(
    "VAPI_API_KEY"
    "VAPI_WEBHOOK_SECRET"
    "TWILIO_ACCOUNT_SID"
    "TWILIO_AUTH_TOKEN"
    "TWILIO_PHONE_NUMBER"
    "RESEND_API_KEY"
    "OPENAI_API_KEY"
    "SENTRY_DSN"
    "REDIS_HOST"
)

print_section "Required Variables"
for var in "${REQUIRED_VARS[@]}"; do
    if [ -n "${!var}" ]; then
        # Mask the value for security
        VALUE="${!var}"
        if [ ${#VALUE} -gt 10 ]; then
            MASKED="${VALUE:0:4}...${VALUE: -4}"
        else
            MASKED="[set]"
        fi
        print_pass "$var = $MASKED"
    else
        print_fail "$var is NOT SET"
    fi
done

print_section "Recommended Variables"
for var in "${RECOMMENDED_VARS[@]}"; do
    if [ -n "${!var}" ]; then
        print_pass "$var is set"
    else
        print_warn "$var is NOT SET (optional)"
    fi
done

# Check JWT secret length
if [ -n "$JWT_SECRET" ]; then
    JWT_LEN=${#JWT_SECRET}
    if [ $JWT_LEN -ge 64 ]; then
        print_pass "JWT_SECRET length: $JWT_LEN chars (>= 64 required)"
    else
        print_warn "JWT_SECRET length: $JWT_LEN chars (64+ recommended for production)"
    fi
fi

# Check production settings
if [ "$NODE_ENV" = "production" ]; then
    print_pass "NODE_ENV = production"
else
    print_warn "NODE_ENV = ${NODE_ENV:-development} (should be 'production' for deployment)"
fi

# =============================================================================
# 2. DATABASE CONNECTION CHECK
# =============================================================================
print_header "2. Database Connection Check"

if [ -n "$DATABASE_URL" ]; then
    print_info "Checking database connectivity..."

    # Try to run prisma db pull to verify connection
    if cd packages/database && npx prisma db pull --schema=prisma/schema.prisma 2>/dev/null; then
        print_pass "Database connection successful"
        cd ../..
    else
        print_fail "Database connection failed"
        cd ../..
    fi
else
    print_fail "DATABASE_URL not set - cannot check database"
fi

# Check migration status
print_section "Migration Status"
if [ -f "packages/database/prisma/schema.prisma" ]; then
    cd packages/database
    if npx prisma migrate status --schema=prisma/schema.prisma 2>&1 | grep -q "All migrations have been applied"; then
        print_pass "All migrations have been applied"
    else
        print_warn "Some migrations may be pending - run 'npx prisma migrate deploy'"
    fi
    cd ../..
else
    print_fail "Prisma schema not found"
fi

# =============================================================================
# 3. API HEALTH CHECK
# =============================================================================
print_header "3. API Health Check"

print_info "Checking API health endpoints..."

# Liveness check
if curl -sf "$API_DOMAIN/health" > /dev/null 2>&1; then
    HEALTH_RESPONSE=$(curl -s "$API_DOMAIN/health")
    print_pass "Liveness check: $API_DOMAIN/health"
    echo "  Response: $HEALTH_RESPONSE"
else
    print_warn "Liveness check failed (API may not be running)"
fi

# Readiness check
if curl -sf "$API_DOMAIN/health/ready" > /dev/null 2>&1; then
    READY_RESPONSE=$(curl -s "$API_DOMAIN/health/ready")
    print_pass "Readiness check: $API_DOMAIN/health/ready"
    echo "  Response: $READY_RESPONSE"
else
    print_warn "Readiness check failed"
fi

# =============================================================================
# 4. WEBHOOK CONFIGURATION
# =============================================================================
print_header "4. Webhook Configuration"

print_section "Twilio Webhooks"
if [ -n "$TWILIO_WEBHOOK_VERIFICATION_ENABLED" ]; then
    if [ "$TWILIO_WEBHOOK_VERIFICATION_ENABLED" = "true" ]; then
        print_pass "Twilio webhook verification: ENABLED"
    else
        print_warn "Twilio webhook verification: DISABLED (should be 'true' for production)"
    fi
else
    print_info "Twilio webhook verification: Using default (enabled)"
fi

echo ""
echo "Configure these URLs in Twilio Console:"
echo "  Voice Inbound: $API_DOMAIN/api/webhooks/voice/inbound"
echo "  Voice Status:  $API_DOMAIN/api/webhooks/voice/status"
echo "  SMS Inbound:   $API_DOMAIN/api/webhooks/sms/inbound"
echo "  SMS Status:    $API_DOMAIN/api/webhooks/sms/status"

print_section "Vapi Webhooks"
if [ -n "$VAPI_WEBHOOK_VERIFICATION_ENABLED" ]; then
    if [ "$VAPI_WEBHOOK_VERIFICATION_ENABLED" = "true" ]; then
        print_pass "Vapi webhook verification: ENABLED"
    else
        print_warn "Vapi webhook verification: DISABLED (should be 'true' for production)"
    fi
else
    print_info "Vapi webhook verification: Using default (enabled)"
fi

echo ""
echo "Configure this URL in Vapi Dashboard:"
echo "  Server URL: $API_DOMAIN/api/webhooks/vapi"

# =============================================================================
# 5. EMAIL CONFIGURATION
# =============================================================================
print_header "5. Email Configuration"

EMAIL_CONFIGURED=false
if [ -n "$RESEND_API_KEY" ]; then
    print_pass "Resend configured (primary)"
    EMAIL_CONFIGURED=true
fi
if [ -n "$SENDGRID_API_KEY" ]; then
    print_pass "SendGrid configured (fallback)"
    EMAIL_CONFIGURED=true
fi
if [ -n "$MAILGUN_API_KEY" ]; then
    print_pass "Mailgun configured (fallback)"
    EMAIL_CONFIGURED=true
fi

if [ "$EMAIL_CONFIGURED" = false ]; then
    print_warn "No email provider configured"
fi

if [ -n "$EMAIL_DEFAULT_FROM" ]; then
    print_pass "Default sender: $EMAIL_DEFAULT_FROM"
else
    print_warn "EMAIL_DEFAULT_FROM not set"
fi

# =============================================================================
# 6. SENTRY CONFIGURATION
# =============================================================================
print_header "6. Sentry Error Tracking"

if [ -n "$SENTRY_DSN" ]; then
    print_pass "Sentry DSN configured"
    if [ -n "$SENTRY_ENVIRONMENT" ]; then
        print_pass "Sentry environment: $SENTRY_ENVIRONMENT"
    else
        print_info "Sentry environment will use NODE_ENV"
    fi
else
    print_warn "Sentry DSN not configured - error tracking disabled"
fi

# =============================================================================
# 7. SSL/HTTPS CHECK
# =============================================================================
print_header "7. SSL/HTTPS Check"

# Extract domain from API_DOMAIN
DOMAIN=$(echo "$API_DOMAIN" | sed 's|https\?://||' | sed 's|/.*||')

if [[ "$API_DOMAIN" == https://* ]]; then
    print_pass "API URL uses HTTPS"

    # Check certificate
    print_info "Checking SSL certificate for $DOMAIN..."
    if echo | openssl s_client -servername "$DOMAIN" -connect "$DOMAIN:443" 2>/dev/null | openssl x509 -noout -dates 2>/dev/null; then
        CERT_DATES=$(echo | openssl s_client -servername "$DOMAIN" -connect "$DOMAIN:443" 2>/dev/null | openssl x509 -noout -dates 2>/dev/null)
        print_pass "SSL certificate valid"
        echo "  $CERT_DATES"
    else
        print_warn "Could not verify SSL certificate"
    fi

    # Check security headers
    print_section "Security Headers"
    HEADERS=$(curl -sI "$API_DOMAIN/health" 2>/dev/null)

    if echo "$HEADERS" | grep -qi "strict-transport-security"; then
        print_pass "HSTS header present"
    else
        print_warn "HSTS header missing"
    fi

    if echo "$HEADERS" | grep -qi "x-frame-options"; then
        print_pass "X-Frame-Options header present"
    else
        print_warn "X-Frame-Options header missing"
    fi

    if echo "$HEADERS" | grep -qi "x-content-type-options"; then
        print_pass "X-Content-Type-Options header present"
    else
        print_warn "X-Content-Type-Options header missing"
    fi
else
    print_warn "API URL does not use HTTPS (should use HTTPS in production)"
fi

# =============================================================================
# 8. FEATURE FLAGS
# =============================================================================
print_header "8. Feature Flags"

FEATURES=(
    "FEATURE_VOICE_AI"
    "FEATURE_WHATSAPP"
    "FEATURE_SMS"
    "FEATURE_CRM_SYNC"
    "FEATURE_ANALYTICS"
    "FEATURE_VAPI"
)

for feature in "${FEATURES[@]}"; do
    VALUE="${!feature}"
    if [ "$VALUE" = "true" ]; then
        print_pass "$feature: enabled"
    elif [ "$VALUE" = "false" ]; then
        print_info "$feature: disabled"
    else
        print_info "$feature: not set (using default)"
    fi
done

# =============================================================================
# SUMMARY
# =============================================================================
print_header "VERIFICATION SUMMARY"

TOTAL=$((PASS_COUNT + WARN_COUNT + FAIL_COUNT))

echo ""
echo -e "  ${GREEN}Passed:${NC}   $PASS_COUNT"
echo -e "  ${YELLOW}Warnings:${NC} $WARN_COUNT"
echo -e "  ${RED}Failed:${NC}   $FAIL_COUNT"
echo ""

if [ $FAIL_COUNT -eq 0 ]; then
    if [ $WARN_COUNT -eq 0 ]; then
        echo -e "${GREEN}All checks passed! Ready for production deployment.${NC}"
        exit 0
    else
        echo -e "${YELLOW}All required checks passed with $WARN_COUNT warnings.${NC}"
        echo -e "${YELLOW}Review warnings before production deployment.${NC}"
        exit 0
    fi
else
    echo -e "${RED}$FAIL_COUNT critical check(s) failed.${NC}"
    echo -e "${RED}Please fix the issues before deploying to production.${NC}"
    exit 1
fi
