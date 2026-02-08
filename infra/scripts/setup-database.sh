#!/bin/bash

# Database Setup Script
# Automates the complete database setup process

set -e

echo "🗄️  Setting up Therapy Platform Database..."
echo ""

# Colors
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

# Check if .env exists
if [ ! -f ".env" ]; then
    echo -e "${YELLOW}⚠️  .env file not found${NC}"
    echo "Creating from .env.example..."
    cp .env.example .env
    echo -e "${RED}❗ Please edit .env with your database credentials before continuing${NC}"
    exit 1
fi

# Check if DATABASE_URL is set
if ! grep -q "DATABASE_URL=" .env; then
    echo -e "${RED}✗${NC} DATABASE_URL not found in .env"
    exit 1
fi

echo -e "${GREEN}✓${NC} .env file found"

# Check Docker
if command -v docker &> /dev/null; then
    echo ""
    echo "🐳 Starting Docker services (PostgreSQL + Redis)..."
    cd infra/docker
    docker-compose up -d
    cd ../..
    
    # Wait for PostgreSQL
    echo "⏳ Waiting for PostgreSQL to be ready..."
    sleep 5
    
    echo -e "${GREEN}✓${NC} Docker services started"
else
    echo -e "${YELLOW}⚠${NC}  Docker not found. Make sure PostgreSQL is running manually."
fi

echo ""
echo "📦 Installing dependencies..."
cd apps/api
pnpm install

echo ""
echo "🔨 Generating Prisma Client..."
pnpm prisma:generate

echo ""
echo "📋 Running database migrations..."
pnpm prisma:migrate --name init

echo ""
echo "🌱 Seeding database with demo data..."
pnpm prisma:seed

echo ""
echo -e "${GREEN}✅ Database setup complete!${NC}"
echo ""
echo "📊 Demo credentials:"
echo "  Admin:     admin@therapy-platform.com / admin123!"
echo "  Therapist: therapist@therapy-platform.com / therapist123!"
echo "  Client:    client@therapy-platform.com / client123!"
echo ""
echo "🔍 Verify setup:"
echo "  curl http://localhost:3000/health"
echo "  curl http://localhost:3000/stats"
echo ""
echo "💡 Open Prisma Studio:"
echo "  cd apps/api && pnpm prisma:studio"
echo ""
