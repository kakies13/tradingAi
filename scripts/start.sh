#!/bin/bash

# Intelligent Trading Bot - Quick Start Script

echo "🚀 Starting Intelligent Trading Bot Web Interface..."

# Check if services are running
if docker-compose ps | grep -q "Up"; then
    echo "✅ Services are already running"
else
    echo "🏗️  Starting services..."
    docker-compose up -d
    
    echo "⏳ Waiting for services to be ready..."
    sleep 15
fi

# Check service health
echo "🔍 Checking service health..."
if curl -s http://localhost:5000/api/health > /dev/null; then
    echo "✅ Backend is healthy"
else
    echo "❌ Backend is not responding. Check logs: docker-compose logs backend"
    exit 1
fi

if curl -s http://localhost > /dev/null; then
    echo "✅ Frontend is accessible"
else
    echo "❌ Frontend is not accessible. Check logs: docker-compose logs frontend"
    exit 1
fi

echo ""
echo "🎉 Intelligent Trading Bot is ready!"
echo ""
echo "🌐 Web Interface: http://localhost"
echo "🔧 API Endpoint: http://localhost:5000/api"
echo "📊 Health Check: http://localhost:5000/api/health"
echo ""
echo "📋 Quick Commands:"
echo "  View logs: docker-compose logs -f"
echo "  Stop bot: docker-compose down"
echo "  Restart: docker-compose restart"
echo "  Update: docker-compose pull && docker-compose up -d"
echo ""
echo "⚠️  Don't forget to configure your API keys in backend/configs/config-web.json"
