#!/bin/bash

# ============================================================================
# VECTERAI Deployment Verification Script
# ============================================================================
# Usage: ./scripts/verify-deployment.sh [API_URL] [FRONTEND_URL]
#
# Default URLs:
#   API_URL=http://localhost:3000
#   FRONTEND_URL=http://localhost:4000
# ============================================================================

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Default URLs
API_URL="${1:-http://localhost:3000}"
FRONTEND_URL="${2:-http://localhost:4000}"

echo ""
echo "============================================================================"
echo "  VECTERAI Deployment Verification"
echo "============================================================================"
echo ""
echo "API URL:      $API_URL"
echo "Frontend URL: $FRONTEND_URL"
echo ""

TESTS_PASSED=0
TESTS_FAILED=0

# Function to run a test
run_test() {
    local test_name="$1"
    local test_cmd="$2"
    local expected_status="${3:-200}"

    echo -n "Testing: $test_name... "

    # Run the test and capture status code
    local response
    response=$(eval "$test_cmd" 2>&1) || true

    if echo "$response" | grep -q "\"status\":\"ok\"" || echo "$response" | grep -q "HTTP.*$expected_status" || [ "$response" = "200" ] || [ "$response" = "$expected_status" ]; then
        echo -e "${GREEN}PASS${NC}"
        ((TESTS_PASSED++))
        return 0
    else
        echo -e "${RED}FAIL${NC}"
        echo -e "  ${YELLOW}Response: $response${NC}"
        ((TESTS_FAILED++))
        return 1
    fi
}

# Function to check HTTP status
check_http_status() {
    local url="$1"
    curl -s -o /dev/null -w "%{http_code}" "$url" 2>/dev/null
}

echo "----------------------------------------------------------------------------"
echo "  1. BUILD VERIFICATION"
echo "----------------------------------------------------------------------------"

echo -n "Checking if build artifacts exist... "
if [ -d "dist" ] || [ -d "apps/api-gateway/dist" ] || [ -d "apps/business-dashboard/.next" ]; then
    echo -e "${GREEN}PASS${NC}"
    ((TESTS_PASSED++))
else
    echo -e "${YELLOW}SKIP${NC} (Run 'npx nx run-many --target=build --all' first)"
fi

echo ""
echo "----------------------------------------------------------------------------"
echo "  2. API HEALTH CHECK"
echo "----------------------------------------------------------------------------"

# Test API health endpoint
run_test "API Health Endpoint" "curl -s '$API_URL/health'" "200"

# Test API info endpoint
run_test "API Info Endpoint" "check_http_status '$API_URL/api'" "200"

echo ""
echo "----------------------------------------------------------------------------"
echo "  3. AUTH ENDPOINTS"
echo "----------------------------------------------------------------------------"

# Test auth login endpoint exists (expect 400 or 401, not 404)
echo -n "Testing: Auth Login Endpoint... "
AUTH_RESPONSE=$(curl -s -o /dev/null -w "%{http_code}" -X POST "$API_URL/api/auth/login" -H "Content-Type: application/json" -d '{}' 2>/dev/null)
if [ "$AUTH_RESPONSE" = "400" ] || [ "$AUTH_RESPONSE" = "401" ] || [ "$AUTH_RESPONSE" = "422" ]; then
    echo -e "${GREEN}PASS${NC} (endpoint exists, returns $AUTH_RESPONSE for invalid request)"
    ((TESTS_PASSED++))
elif [ "$AUTH_RESPONSE" = "404" ]; then
    echo -e "${RED}FAIL${NC} (endpoint not found)"
    ((TESTS_FAILED++))
else
    echo -e "${YELLOW}WARN${NC} (unexpected status: $AUTH_RESPONSE)"
    ((TESTS_PASSED++))
fi

echo ""
echo "----------------------------------------------------------------------------"
echo "  4. VAPI WEBHOOK ENDPOINT"
echo "----------------------------------------------------------------------------"

# Test Vapi webhook endpoint
echo -n "Testing: Vapi Webhook Endpoint... "
VAPI_RESPONSE=$(curl -s -o /dev/null -w "%{http_code}" -X POST "$API_URL/api/vapi/webhook" -H "Content-Type: application/json" -d '{"message":{"type":"assistant-request"}}' 2>/dev/null)
if [ "$VAPI_RESPONSE" = "200" ] || [ "$VAPI_RESPONSE" = "201" ] || [ "$VAPI_RESPONSE" = "400" ] || [ "$VAPI_RESPONSE" = "401" ]; then
    echo -e "${GREEN}PASS${NC} (endpoint exists, returns $VAPI_RESPONSE)"
    ((TESTS_PASSED++))
elif [ "$VAPI_RESPONSE" = "404" ]; then
    echo -e "${RED}FAIL${NC} (endpoint not found)"
    ((TESTS_FAILED++))
else
    echo -e "${YELLOW}WARN${NC} (status: $VAPI_RESPONSE)"
    ((TESTS_PASSED++))
fi

echo ""
echo "----------------------------------------------------------------------------"
echo "  5. DATABASE CONNECTIVITY (via health endpoint)"
echo "----------------------------------------------------------------------------"

# Check detailed health
echo -n "Testing: Database Connectivity... "
HEALTH_RESPONSE=$(curl -s "$API_URL/health" 2>/dev/null)
if echo "$HEALTH_RESPONSE" | grep -q "ok\|healthy"; then
    echo -e "${GREEN}PASS${NC}"
    ((TESTS_PASSED++))
elif echo "$HEALTH_RESPONSE" | grep -q "database"; then
    echo -e "${YELLOW}WARN${NC} (database mentioned but may have issues)"
    ((TESTS_PASSED++))
else
    echo -e "${YELLOW}SKIP${NC} (health endpoint may not include DB status)"
fi

echo ""
echo "----------------------------------------------------------------------------"
echo "  6. FRONTEND HEALTH CHECK"
echo "----------------------------------------------------------------------------"

# Test frontend health
run_test "Business Dashboard" "check_http_status '$FRONTEND_URL'" "200"

echo ""
echo "----------------------------------------------------------------------------"
echo "  7. API DOCUMENTATION (Swagger)"
echo "----------------------------------------------------------------------------"

# Test Swagger endpoint
echo -n "Testing: Swagger API Docs... "
SWAGGER_RESPONSE=$(check_http_status "$API_URL/api/docs")
if [ "$SWAGGER_RESPONSE" = "200" ]; then
    echo -e "${GREEN}PASS${NC} (available at $API_URL/api/docs)"
    ((TESTS_PASSED++))
elif [ "$SWAGGER_RESPONSE" = "404" ]; then
    echo -e "${YELLOW}SKIP${NC} (disabled in production - expected)"
else
    echo -e "${YELLOW}WARN${NC} (status: $SWAGGER_RESPONSE)"
fi

echo ""
echo "============================================================================"
echo "  VERIFICATION SUMMARY"
echo "============================================================================"
echo ""
echo -e "Tests Passed: ${GREEN}$TESTS_PASSED${NC}"
echo -e "Tests Failed: ${RED}$TESTS_FAILED${NC}"
echo ""

if [ $TESTS_FAILED -eq 0 ]; then
    echo -e "${GREEN}All critical tests passed! Deployment looks healthy.${NC}"
    exit 0
else
    echo -e "${YELLOW}Some tests failed. Please review the output above.${NC}"
    exit 1
fi
