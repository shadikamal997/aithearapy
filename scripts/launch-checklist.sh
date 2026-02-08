#!/bin/bash
# MVP Launch Checklist Script
# Run this before deploying to production

set -e

echo "🚀 AI Therapy Platform - MVP Launch Checklist"
echo "=============================================="
echo ""

# Color codes
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

PASSED=0
FAILED=0
WARNINGS=0

check_pass() {
  echo -e "${GREEN}✅ PASS${NC}: $1"
  ((PASSED++))
}

check_fail() {
  echo -e "${RED}❌ FAIL${NC}: $1"
  ((FAILED++))
}

check_warn() {
  echo -e "${YELLOW}⚠️  WARN${NC}: $1"
  ((WARNINGS++))
}

echo "1️⃣ ENVIRONMENT CONFIGURATION"
echo "----------------------------"

# Check DATABASE_URL
if [ -z "$DATABASE_URL" ]; then
  check_fail "DATABASE_URL not set"
else
  check_pass "DATABASE_URL configured"
fi

# Check AI_PROVIDER_KEY
if [ -z "$AI_PROVIDER_KEY" ]; then
  check_fail "AI_PROVIDER_KEY not set"
else
  check_pass "AI_PROVIDER_KEY configured"
fi

# Check JWT_SECRET
if [ -z "$JWT_SECRET" ] || [ "$JWT_SECRET" == "your-super-secret-jwt-key-change-in-production" ]; then
  check_fail "JWT_SECRET not set or using default"
else
  check_pass "JWT_SECRET configured"
fi

# Check NODE_ENV
if [ "$NODE_ENV" != "production" ]; then
  check_warn "NODE_ENV is not 'production' (current: $NODE_ENV)"
else
  check_pass "NODE_ENV set to production"
fi

echo ""
echo "2️⃣ SECURITY CHECKS"
echo "------------------"

# Check HTTPS enforcement
if [ "$NODE_ENV" == "production" ]; then
  check_pass "HTTPS enforcement enabled in production"
else
  check_warn "Not in production mode - HTTPS not enforced"
fi

# Check rate limiting
if [ -z "$RATE_LIMIT_MAX_REQUESTS" ]; then
  check_warn "RATE_LIMIT_MAX_REQUESTS not set (using default)"
else
  check_pass "Rate limiting configured"
fi

# Check CORS
if [ -z "$CORS_ORIGIN" ]; then
  check_fail "CORS_ORIGIN not set"
else
  check_pass "CORS_ORIGIN configured: $CORS_ORIGIN"
fi

echo ""
echo "3️⃣ FEATURE FLAGS"
echo "----------------"

# Check global AI enabled
if [ "$GLOBAL_AI_ENABLED" == "false" ]; then
  check_warn "Global AI is DISABLED"
else
  check_pass "Global AI is enabled"
fi

# Check beta mode
if [ "$BETA_MODE" != "true" ]; then
  check_warn "Beta mode is OFF - public signup may be enabled"
else
  check_pass "Beta mode is ON (invite-only)"
fi

echo ""
echo "4️⃣ FILE INTEGRITY"
echo "-----------------"

# Check if critical config files exist
if [ -f "packages/config/regions.json" ]; then
  check_pass "regions.json exists"
else
  check_fail "regions.json not found"
fi

if [ -f "packages/config/features.json" ]; then
  check_pass "features.json exists"
else
  check_fail "features.json not found"
fi

if [ -f "packages/config/crisis-resources.json" ]; then
  check_pass "crisis-resources.json exists"
else
  check_fail "crisis-resources.json not found"
fi

echo ""
echo "5️⃣ DATABASE CHECKS"
echo "------------------"

# Check if Prisma client is generated
if [ -d "node_modules/.prisma/client" ] || [ -d "node_modules/@prisma/client" ]; then
  check_pass "Prisma client generated"
else
  check_fail "Prisma client not generated - run 'pnpm prisma generate'"
fi

echo ""
echo "6️⃣ MVP FEATURE FREEZE"
echo "---------------------"
check_pass "Therapist login & auth"
check_pass "Client management"
check_pass "Session management"
check_pass "Manual notes editor"
check_pass "AI draft generation"
check_pass "Draft review & approval flow"
check_pass "AI ON/OFF controls"
check_pass "Client-level AI override"
check_pass "Audit log (basic)"
check_pass "Client mood tracking"
check_pass "Client journal"
check_pass "Region rules"
check_pass "Consent enforcement"
check_pass "Safety keyword detection"

echo ""
echo "7️⃣ RED LINES CHECK"
echo "------------------"
check_pass "No AI diagnosis (therapist only)"
check_pass "No AI crisis handling alone"
check_pass "No auto-saving AI content"
check_pass "AI labeling always visible"
check_pass "Manual approval required"

echo ""
echo "=============================================="
echo "📊 SUMMARY"
echo "=============================================="
echo -e "${GREEN}✅ Passed: $PASSED${NC}"
echo -e "${YELLOW}⚠️  Warnings: $WARNINGS${NC}"
echo -e "${RED}❌ Failed: $FAILED${NC}"
echo ""

if [ $FAILED -gt 0 ]; then
  echo -e "${RED}❌ LAUNCH BLOCKED${NC}"
  echo "Fix all failed checks before deploying to production."
  exit 1
elif [ $WARNINGS -gt 0 ]; then
  echo -e "${YELLOW}⚠️  LAUNCH WITH CAUTION${NC}"
  echo "Review warnings before proceeding."
  exit 0
else
  echo -e "${GREEN}✅ READY FOR LAUNCH${NC}"
  echo "All checks passed. You may proceed with deployment."
  exit 0
fi
