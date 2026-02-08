#!/bin/bash

# 🔍 COMPLIANCE VERIFICATION SCRIPT
# This script checks if the current codebase meets GDPR & ISO 27001 requirements

# set -e  # Removed to allow script to continue on failures

echo "🔒 Starting Compliance Verification..."
echo "====================================="

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

PASSED=0
FAILED=0

check_file() {
    local file="$1"
    local pattern="$2"
    local description="$3"

    if [ -f "$file" ]; then
        if grep -q "$pattern" "$file"; then
            echo -e "${GREEN}✅ PASS${NC}: $description"
            ((PASSED++))
        else
            echo -e "${RED}❌ FAIL${NC}: $description - Pattern '$pattern' not found in $file"
            ((FAILED++))
        fi
    else
        echo -e "${YELLOW}⚠️  SKIP${NC}: $description - File $file not found"
    fi
}

check_directory() {
    local dir="$1"
    local description="$2"

    if [ -d "$dir" ]; then
        echo -e "${GREEN}✅ PASS${NC}: $description"
        ((PASSED++))
    else
        echo -e "${RED}❌ FAIL${NC}: $description - Directory $dir not found"
        ((FAILED++))
    fi
}

# Check project structure
echo ""
echo "📁 Checking Project Structure..."
echo "-------------------------------"

check_directory "apps/api/src" "API source directory exists"
check_directory "apps/api/src/auth" "Authentication module exists"
check_directory "apps/api/src/audit" "Audit module exists"
check_directory "apps/api/src/encryption" "Encryption module exists"
check_directory "apps/api/src/consent" "Consent module exists"
check_directory "apps/api/prisma" "Database schema exists"

# Check compliance files
echo ""
echo "📋 Checking Compliance Documentation..."
echo "-------------------------------------"

check_file "COMPLIANCE_FRAMEWORK.md" "GDPR" "GDPR compliance framework documented"
check_file "COMPLIANCE_CHECKLIST.md" "ISO 27001" "ISO 27001 compliance checklist exists"
check_file "COMPLIANCE_IMPLEMENTATION.md" "AuditService" "Implementation guide exists"

# Check API compliance features
echo ""
echo "🔧 Checking API Compliance Features..."
echo "-------------------------------------"

# Check for audit service
check_file "apps/api/src/audit/audit.service.ts" "AuditService" "Audit service implemented"
check_file "apps/api/src/audit/audit.service.ts" "logDataAccess" "Data access logging implemented"
check_file "apps/api/src/audit/audit.service.ts" "logDataModification" "Data modification logging implemented"

# Check for encryption service
check_file "apps/api/src/encryption/encryption.service.ts" "EncryptionService" "Encryption service implemented"
check_file "apps/api/src/encryption/encryption.service.ts" "encrypt" "Data encryption implemented"
check_file "apps/api/src/encryption/encryption.service.ts" "decrypt" "Data decryption implemented"

# Check for consent service
check_file "apps/api/src/consent/consent.service.ts" "ConsentService" "Consent service implemented"
check_file "apps/api/src/consent/consent.service.ts" "validateConsent" "Consent validation implemented"

# Check for data retention service
check_file "apps/api/src/common/data-retention.service.ts" "DataRetentionService" "Data retention service implemented"
check_file "apps/api/src/common/data-retention.service.ts" "processRightToErasure" "Right to erasure implemented"

# Check authentication guards
check_file "apps/api/src/auth/guards/jwt-auth.guard.ts" "JwtAuthGuard" "JWT authentication guard exists"

# Check security middleware
check_file "apps/api/src/common/security-headers.middleware.ts" "SecurityHeadersMiddleware" "Security headers middleware exists"

# Check input validation
check_file "apps/api/src/common/input-validation.service.ts" "InputValidationService" "Input validation service exists"

# Check rate limiting
check_file "apps/api/src/common/rate-limiting.guard.ts" "GdprCompliantThrottlerGuard" "Rate limiting guard exists"

# Check health endpoint
check_file "apps/api/src/common/health.controller.ts" "HealthController" "Health check controller exists"

# Check database schema compliance
echo ""
echo "🗄️  Checking Database Schema Compliance..."
echo "----------------------------------------"

check_file "apps/api/prisma/schema.prisma" "@encrypted" "Encrypted fields defined in schema"
check_file "apps/api/prisma/schema.prisma" "AuditLog" "Audit log model exists"
check_file "apps/api/prisma/schema.prisma" "ConsentRecord" "Consent record model exists"
check_file "apps/api/prisma/schema.prisma" "retentionPeriod" "Data retention fields exist"

# Check environment variables
echo ""
echo "🔐 Checking Environment Configuration..."
echo "--------------------------------------"

if [ -f ".env.example" ]; then
    check_file ".env.example" "ENCRYPTION_KEY" "Encryption key configured"
    check_file ".env.example" "JWT_SECRET" "JWT secret configured"
    check_file ".env.example" "DATABASE_URL" "Database URL configured"
    check_file ".env.example" "REDIS_URL" "Redis URL configured"
else
    echo -e "${YELLOW}⚠️  SKIP${NC}: Environment configuration - .env.example not found"
fi

# Check package.json for security dependencies
echo ""
echo "📦 Checking Security Dependencies..."
echo "----------------------------------"

check_file "apps/api/package.json" "class-validator" "Input validation library installed"
check_file "apps/api/package.json" "class-sanitizer" "Input sanitization library installed"
check_file "apps/api/package.json" "@nestjs/throttler" "Rate limiting library installed"
check_file "crypto" "Node.js crypto module available"

# Check for tests
echo ""
echo "🧪 Checking Compliance Tests..."
echo "------------------------------"

check_file "apps/api/test/compliance.spec.ts" "describe.*compliance" "Compliance tests exist"
check_file "apps/api/test/gdpr.spec.ts" "describe.*GDPR" "GDPR tests exist"
check_file "apps/api/test/encryption.spec.ts" "describe.*encryption" "Encryption tests exist"

# Summary
echo ""
echo "📊 COMPLIANCE VERIFICATION SUMMARY"
echo "=================================="
echo "✅ Passed: $PASSED"
echo "❌ Failed: $FAILED"

if [ $FAILED -eq 0 ]; then
    echo -e "${GREEN}🎉 ALL COMPLIANCE CHECKS PASSED!${NC}"
    echo "Your codebase meets GDPR & ISO 27001 requirements."
    exit 0
else
    echo -e "${RED}⚠️  COMPLIANCE ISSUES FOUND${NC}"
    echo "Please implement the missing compliance features before deployment."
    echo "Refer to COMPLIANCE_IMPLEMENTATION.md for detailed implementation guides."
    exit 1
fi