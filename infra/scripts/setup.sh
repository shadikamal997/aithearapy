#!/bin/bash

# Development setup script for therapy platform

set -e

echo "🚀 Setting up Therapy Platform Development Environment..."

# Check for Node.js
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js 18+ first."
    exit 1
fi

# Check for pnpm
if ! command -v pnpm &> /dev/null; then
    echo "📦 Installing pnpm..."
    npm install -g pnpm
fi

# Install dependencies
echo "📥 Installing dependencies..."
pnpm install

# Setup environment files
if [ ! -f .env ]; then
    echo "📝 Creating .env file from .env.example..."
    cp .env.example .env
    echo "⚠️  Please edit .env with your configuration"
fi

# Build shared package
echo "🔨 Building shared types package..."
cd packages/shared
pnpm build
cd ../..

# Start Docker services
if command -v docker &> /dev/null; then
    echo "🐳 Starting Docker services (PostgreSQL, Redis)..."
    cd infra/docker
    docker-compose up -d
    cd ../..
    echo "✅ Docker services started"
else
    echo "⚠️  Docker not found. Please install Docker and run 'docker-compose up' in infra/docker/"
fi

echo ""
echo "✨ Setup complete!"
echo ""
echo "Next steps:"
echo "1. Edit .env with your configuration"
echo "2. Run 'pnpm dev' to start development servers"
echo "3. Frontend: http://localhost:3000"
echo "4. Backend API: http://localhost:3001"
echo ""
