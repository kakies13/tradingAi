# Quick deployment script for Windows

@echo off
echo 🚀 Intelligent Trading Bot - Quick Deploy
echo ========================================

REM Check if Docker is installed
docker --version >nul 2>&1
if %errorlevel% neq 0 (
    echo ❌ Docker is not installed. Please install Docker Desktop first.
    pause
    exit /b 1
)

REM Check if Docker Compose is installed
docker-compose --version >nul 2>&1
if %errorlevel% neq 0 (
    echo ❌ Docker Compose is not installed. Please install Docker Compose first.
    pause
    exit /b 1
)

echo ✅ Docker and Docker Compose are installed

REM Create necessary directories
echo 📁 Creating necessary directories...
if not exist "data" mkdir data
if not exist "models" mkdir models
if not exist "logs" mkdir logs
if not exist "backend\configs" mkdir backend\configs

REM Copy configuration file if it doesn't exist
if not exist "backend\configs\config-web.json" (
    echo 📝 Please configure your API keys in backend\configs\config-web.json
    echo Copy from backend\configs\config-web.json.example and update with your keys
)

REM Build and start services
echo 🏗️  Building Docker images...
docker-compose build

echo 🚀 Starting services...
docker-compose up -d

REM Wait for services to be ready
echo ⏳ Waiting for services to be ready...
timeout /t 15 /nobreak >nul

REM Check if services are running
echo 🔍 Checking service status...
docker-compose ps

echo.
echo 🎉 Intelligent Trading Bot is ready!
echo.
echo 🌐 Web Interface: http://localhost
echo 🔧 API Endpoint: http://localhost:5000/api
echo 📊 Health Check: http://localhost:5000/api/health
echo.
echo 📋 Next steps:
echo 1. Configure your Binance API keys in backend\configs\config-web.json
echo 2. Restart the backend service: docker-compose restart backend
echo 3. Open http://localhost in your browser
echo 4. Click 'Start Bot' to begin trading
echo.
echo 📝 View logs: docker-compose logs -f
echo 🛑 Stop services: docker-compose down
echo.
pause
