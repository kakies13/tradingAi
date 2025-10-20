# Test script for the trading bot web interface

import requests
import time
import json

# Configuration
BASE_URL = "http://localhost:5000/api"
FRONTEND_URL = "http://localhost"

def test_api_endpoints():
    """Test all API endpoints"""
    print("🧪 Testing API Endpoints...")
    
    # Test health endpoint
    try:
        response = requests.get(f"{BASE_URL}/health")
        if response.status_code == 200:
            print("✅ Health check passed")
        else:
            print(f"❌ Health check failed: {response.status_code}")
    except Exception as e:
        print(f"❌ Health check error: {e}")
    
    # Test config endpoint
    try:
        response = requests.get(f"{BASE_URL}/config")
        if response.status_code == 200:
            print("✅ Config endpoint working")
        else:
            print(f"❌ Config endpoint failed: {response.status_code}")
    except Exception as e:
        print(f"❌ Config endpoint error: {e}")
    
    # Test signals endpoint
    try:
        response = requests.get(f"{BASE_URL}/signals")
        if response.status_code == 200:
            print("✅ Signals endpoint working")
        else:
            print(f"❌ Signals endpoint failed: {response.status_code}")
    except Exception as e:
        print(f"❌ Signals endpoint error: {e}")
    
    # Test portfolio endpoint
    try:
        response = requests.get(f"{BASE_URL}/portfolio")
        if response.status_code == 200:
            print("✅ Portfolio endpoint working")
        else:
            print(f"❌ Portfolio endpoint failed: {response.status_code}")
    except Exception as e:
        print(f"❌ Portfolio endpoint error: {e}")

def test_bot_control():
    """Test bot start/stop functionality"""
    print("\n🤖 Testing Bot Control...")
    
    # Test bot start
    try:
        response = requests.post(f"{BASE_URL}/start")
        if response.status_code == 200:
            print("✅ Bot start command sent")
            time.sleep(2)
            
            # Test bot stop
            response = requests.post(f"{BASE_URL}/stop")
            if response.status_code == 200:
                print("✅ Bot stop command sent")
            else:
                print(f"❌ Bot stop failed: {response.status_code}")
        else:
            print(f"❌ Bot start failed: {response.status_code}")
    except Exception as e:
        print(f"❌ Bot control error: {e}")

def test_frontend():
    """Test frontend accessibility"""
    print("\n🌐 Testing Frontend...")
    
    try:
        response = requests.get(FRONTEND_URL)
        if response.status_code == 200:
            print("✅ Frontend is accessible")
        else:
            print(f"❌ Frontend failed: {response.status_code}")
    except Exception as e:
        print(f"❌ Frontend error: {e}")

def test_websocket():
    """Test WebSocket connection"""
    print("\n🔌 Testing WebSocket...")
    
    try:
        import socketio
        
        sio = socketio.Client()
        
        @sio.event
        def connect():
            print("✅ WebSocket connected")
            sio.disconnect()
        
        @sio.event
        def disconnect():
            print("✅ WebSocket disconnected")
        
        sio.connect('http://localhost:5000')
        time.sleep(1)
        
    except ImportError:
        print("⚠️  python-socketio not installed, skipping WebSocket test")
    except Exception as e:
        print(f"❌ WebSocket error: {e}")

def main():
    """Run all tests"""
    print("🚀 Starting Intelligent Trading Bot Tests")
    print("=" * 50)
    
    test_api_endpoints()
    test_bot_control()
    test_frontend()
    test_websocket()
    
    print("\n" + "=" * 50)
    print("🎉 Tests completed!")
    print("\n📋 Next steps:")
    print("1. Configure your Binance API keys")
    print("2. Start the bot from the web interface")
    print("3. Monitor the dashboard for signals")

if __name__ == "__main__":
    main()
