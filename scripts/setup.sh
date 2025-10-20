#!/bin/bash

# Intelligent Trading Bot - Web Interface Setup Script

echo "🚀 Intelligent Trading Bot Web Interface Setup"
echo "=============================================="

# Check if Docker is installed
if ! command -v docker &> /dev/null; then
    echo "❌ Docker is not installed. Please install Docker first."
    exit 1
fi

# Check if Docker Compose is installed
if ! command -v docker-compose &> /dev/null; then
    echo "❌ Docker Compose is not installed. Please install Docker Compose first."
    exit 1
fi

echo "✅ Docker and Docker Compose are installed"

# Create necessary directories
echo "📁 Creating necessary directories..."
mkdir -p data models logs backend/configs

# Copy configuration file if it doesn't exist
if [ ! -f "backend/configs/config-web.json" ]; then
    echo "📝 Creating default configuration..."
    cp backend/configs/config-web.json.example backend/configs/config-web.json 2>/dev/null || echo "⚠️  Please configure your API keys in backend/configs/config-web.json"
fi

# Set permissions
echo "🔐 Setting permissions..."
chmod +x scripts/*.sh 2>/dev/null || true

# Build and start services
echo "🏗️  Building Docker images..."
docker-compose build

echo "🚀 Starting services..."
docker-compose up -d

# Wait for services to be ready
echo "⏳ Waiting for services to be ready..."
sleep 10

# Check if services are running
echo "🔍 Checking service status..."
if docker-compose ps | grep -q "Up"; then
    echo "✅ Services are running successfully!"
    echo ""
    echo "🌐 Web Interface: http://localhost"
    echo "🔧 API Endpoint: http://localhost:5000/api"
    echo "📊 Health Check: http://localhost:5000/api/health"
    echo ""
    echo "📋 Next steps:"
    echo "1. Configure your Binance API keys in backend/configs/config-web.json"
    echo "2. Restart the backend service: docker-compose restart backend"
    echo "3. Open http://localhost in your browser"
    echo "4. Click 'Start Bot' to begin trading"
    echo ""
    echo "📝 View logs: docker-compose logs -f"
    echo "🛑 Stop services: docker-compose down"
else
    echo "❌ Some services failed to start. Check logs:"
    docker-compose logs
    exit 1
fi

echo "🎉 Setup completed successfully!"
