"""
Intelligent Trading Bot - Web API Backend (Test Version)
Modern web interface for the intelligent trading bot
"""

from flask import Flask, jsonify, request
from flask_cors import CORS
from flask_socketio import SocketIO, emit
import json
import os
from datetime import datetime
import logging
import requests
from urllib.parse import urljoin

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Initialize Flask app
app = Flask(__name__)
app.config['SECRET_KEY'] = 'intelligent_trading_bot_secret_key'
CORS(app)
socketio = SocketIO(app, cors_allowed_origins="*")

# Global variables for trading bot state
trading_bot_running = False
current_data = {}
portfolio_data = {}
signals_data = {}

# Margin Service Gateway
class MarginServiceGateway:
    def __init__(self, base_url="http://localhost:5001"):
        self.base_url = base_url
        self.session = requests.Session()
        self.session.headers.update({
            'Content-Type': 'application/json',
            'Accept': 'application/json'
        })
    
    def _make_request(self, method, endpoint, data=None, params=None):
        """Make HTTP request to margin service"""
        try:
            url = urljoin(self.base_url, endpoint)
            response = self.session.request(
                method=method,
                url=url,
                json=data,
                params=params,
                timeout=10
            )
            response.raise_for_status()
            return response.json()
        except requests.exceptions.RequestException as e:
            logger.error(f"Margin service request failed: {e}")
            return {"success": False, "error": str(e)}
    
    def get_exchanges(self):
        """Get available exchanges"""
        return self._make_request('GET', '/api/exchanges')
    
    def get_risk_status(self):
        """Get risk management status"""
        return self._make_request('GET', '/api/risk/status')

# Initialize margin service gateway
margin_gateway = MarginServiceGateway()

# Health check endpoint
@app.route('/api/health', methods=['GET'])
def health_check():
    """Health check endpoint"""
    return jsonify({
        'status': 'healthy',
        'bot_running': trading_bot_running,
        'timestamp': datetime.now().isoformat(),
        'service': 'intelligent-trading-bot-backend',
        'version': '1.0.0'
    })

# Bot control endpoints
@app.route('/api/start', methods=['POST'])
def start_bot():
    """Start the trading bot"""
    global trading_bot_running
    try:
        if trading_bot_running:
            return jsonify({'error': 'Bot is already running'}), 400
        
        trading_bot_running = True
        logger.info('Trading bot started')
        
        return jsonify({
            'message': 'Trading bot started successfully',
            'status': 'running',
            'timestamp': datetime.now().isoformat()
        })
    except Exception as e:
        logger.error(f"Error starting bot: {e}")
        return jsonify({'error': str(e)}), 500

@app.route('/api/stop', methods=['POST'])
def stop_bot():
    """Stop the trading bot"""
    global trading_bot_running
    try:
        if not trading_bot_running:
            return jsonify({'error': 'Bot is not running'}), 400
        
        trading_bot_running = False
        logger.info('Trading bot stopped')
        
        return jsonify({
            'message': 'Trading bot stopped successfully',
            'status': 'stopped',
            'timestamp': datetime.now().isoformat()
        })
    except Exception as e:
        logger.error(f"Error stopping bot: {e}")
        return jsonify({'error': str(e)}), 500

# Data endpoints
@app.route('/api/signals', methods=['GET'])
def get_signals():
    """Get current trading signals"""
    try:
        # Top 20 most secure coins
        secure_coins = [
            'BTCUSDT', 'ETHUSDT', 'BNBUSDT', 'ADAUSDT', 'SOLUSDT',
            'XRPUSDT', 'DOTUSDT', 'AVAXUSDT', 'MATICUSDT', 'LTCUSDT',
            'UNIUSDT', 'LINKUSDT', 'ATOMUSDT', 'FILUSDT', 'XLMUSDT',
            'VETUSDT', 'ICPUSDT', 'AAVEUSDT', 'MKRUSDT', 'CRVUSDT'
        ]
        
        signals = {}
        
        # Get ONLY real price data - NO DEMO MODE
        import requests
        failed_coins = []
        
        for symbol in secure_coins:
            try:
                response = requests.get(f'https://api.binance.com/api/v3/ticker/24hr?symbol={symbol}', timeout=5)
                if response.status_code == 200:
                    data = response.json()
                    current_price = float(data['lastPrice'])
                    price_change_percent = float(data['priceChangePercent'])
                    volume = float(data['volume'])
                    high_price = float(data['highPrice'])
                    low_price = float(data['lowPrice'])
                    
                    # Generate intelligent signal
                    signal = generate_intelligent_signal(
                        symbol, current_price, price_change_percent, volume, high_price, low_price
                    )
                    signals[symbol] = signal
                    logger.info(f"Real {symbol} signal: {signal['action']} at {current_price}")
                    
                else:
                    failed_coins.append(symbol)
                    logger.error(f"Binance API error for {symbol}: {response.status_code}")
                    
            except Exception as coin_error:
                failed_coins.append(symbol)
                logger.error(f"Failed to fetch {symbol}: {coin_error}")
        
        # If some coins failed, log the error but continue with successful ones
        if failed_coins:
            logger.warning(f"Failed to fetch data for coins: {failed_coins}")
        
        # Ensure we have at least some signals
        if not signals:
            raise Exception("No signals could be generated from Binance API")
        
        return jsonify({
            'signals': signals,
            'timestamp': datetime.now().isoformat()
        })
    except Exception as e:
        logger.error(f"Error getting signals: {e}")
        return jsonify({'error': str(e)}), 500

def generate_intelligent_signal(symbol, current_price, price_change, volume, high_price, low_price):
    """Generate intelligent trading signal based on multiple factors"""
    
    # Calculate volatility
    volatility = ((high_price - low_price) / current_price) * 100
    
    # Volume analysis
    volume_score = min(volume / 1000000, 10)  # Normalize volume
    
    # Price momentum analysis
    momentum_score = abs(price_change)
    
    # Risk assessment
    risk_level = "LOW"
    if volatility > 10:
        risk_level = "HIGH"
    elif volatility > 5:
        risk_level = "MEDIUM"
    
    # Generate signal based on multiple factors
    if price_change > 8 and volume_score > 5 and volatility < 15:
        action = 'BUY'
        position = 'LONG'
        confidence = min(95, 70 + momentum_score + volume_score)
        message = f'🚀 GÜÇLÜ LONG SİNYALİ! Fiyat %{price_change:.1f} arttı, hacim yüksek'
        exit_suggestion = f'Çıkış: +{price_change + 5:.1f}% civarında (yaklaşık {price_change + 5:.0f} saat)'
        
    elif price_change > 3 and volume_score > 3:
        action = 'BUY'
        position = 'LONG'
        confidence = min(85, 60 + momentum_score + volume_score)
        message = f'📈 LONG SİNYALİ! Fiyat %{price_change:.1f} arttı'
        exit_suggestion = f'Çıkış: +{price_change + 3:.1f}% civarında (yaklaşık {price_change + 3:.0f} saat)'
        
    elif price_change < -8 and volume_score > 5 and volatility < 15:
        action = 'SELL'
        position = 'SHORT'
        confidence = min(95, 70 + momentum_score + volume_score)
        message = f'📉 GÜÇLÜ SHORT SİNYALİ! Fiyat %{price_change:.1f} düştü, hacim yüksek'
        exit_suggestion = f'Çıkış: {price_change - 3:.1f}% civarında (yaklaşık {abs(price_change - 3):.0f} saat)'
        
    elif price_change < -3 and volume_score > 3:
        action = 'SELL'
        position = 'SHORT'
        confidence = min(85, 60 + momentum_score + volume_score)
        message = f'📉 SHORT SİNYALİ! Fiyat %{price_change:.1f} düştü'
        exit_suggestion = f'Çıkış: {price_change - 2:.1f}% civarında (yaklaşık {abs(price_change - 2):.0f} saat)'
        
    else:
        action = 'HOLD'
        position = 'NEUTRAL'
        confidence = 50
        message = f'⏳ BEKLE! Fiyat %{price_change:.1f} değişti, volatilite: %{volatility:.1f}'
        exit_suggestion = 'Sinyal bekleniyor...'
    
    return {
        'action': action,
        'position': position,
        'value': price_change,
        'message': message,
        'current_price': current_price,
        'entry_price': current_price * (0.98 if action == 'BUY' else 1.02),  # Better entry simulation
        'volume': volume,
        'volatility': volatility,
        'confidence': confidence,
        'risk_level': risk_level,
        'exit_suggestion': exit_suggestion,
        'timestamp': datetime.now().isoformat()
    }


@app.route('/api/portfolio', methods=['GET'])
def get_portfolio():
    """Get portfolio information"""
    try:
        # Demo portfolio
        demo_portfolio = {
            'balances': [
                {'asset': 'USDT', 'free': 1000.0, 'locked': 0.0, 'total': 1000.0},
                {'asset': 'BTC', 'free': 0.1, 'locked': 0.0, 'total': 0.1},
                {'asset': 'ETH', 'free': 2.5, 'locked': 0.0, 'total': 2.5}
            ],
            'total_balance': 1000.0
        }
        
        return jsonify({
            'portfolio': demo_portfolio,
            'timestamp': datetime.now().isoformat()
        })
    except Exception as e:
        logger.error(f"Error getting portfolio: {e}")
        return jsonify({'error': str(e)}), 500

@app.route('/api/data', methods=['GET'])
def get_market_data():
    """Get market data"""
    try:
        # Get ONLY real data from Binance API - NO DEMO MODE
        import requests
        response = requests.get('https://api.binance.com/api/v3/ticker/24hr?symbol=BTCUSDT', timeout=5)
        if response.status_code == 200:
            data = response.json()
            real_data = {
                'close': float(data['lastPrice']),
                'high': float(data['highPrice']),
                'low': float(data['lowPrice']),
                'volume': float(data['volume']),
                'priceChange': float(data['priceChange']),
                'priceChangePercent': float(data['priceChangePercent']),
                'timestamp': datetime.now().isoformat()
            }
            logger.info(f"Real BTC price: {real_data['close']}")
            return jsonify({
                'data': real_data,
                'timestamp': datetime.now().isoformat()
            })
        else:
            raise Exception(f"Binance API error: {response.status_code}")
    except Exception as e:
        logger.error(f"Error getting market data: {e}")
        return jsonify({'error': str(e)}), 500

@app.route('/api/history', methods=['GET'])
def get_history():
    """Get historical data"""
    try:
        limit = request.args.get('limit', 100, type=int)
        
        # Get ONLY real historical data from Binance API - NO DEMO MODE
        import requests
        response = requests.get(f'https://api.binance.com/api/v3/klines?symbol=BTCUSDT&interval=1h&limit={limit}', timeout=5)
        if response.status_code == 200:
            klines = response.json()
            real_history = []
            for kline in klines:
                real_history.append({
                    'symbol': 'BTCUSDT',
                    'timestamp': int(kline[0]),
                    'open': float(kline[1]),
                    'high': float(kline[2]),
                    'low': float(kline[3]),
                    'close': float(kline[4]),
                    'volume': float(kline[5])
                })
            logger.info(f"Fetched {len(real_history)} real historical candles")
            return jsonify({
                'history': real_history,
                'count': len(real_history),
                'timestamp': datetime.now().isoformat()
            })
        else:
            raise Exception(f"Binance API error: {response.status_code}")
    except Exception as e:
        logger.error(f"Error getting history: {e}")
        return jsonify({'error': str(e)}), 500

@app.route('/api/positions', methods=['GET'])
def get_positions():
    """Get current positions"""
    try:
        # Demo positions
        demo_positions = {
            'BTCUSDT': {'bought': True, 'entry_time': '2024-01-01T10:00:00Z', 'entry_price': 45000.0},
            'ETHUSDT': {'bought': False, 'entry_time': None, 'entry_price': 0.0}
        }
        
        return jsonify({
            'positions': demo_positions,
            'timestamp': datetime.now().isoformat()
        })
    except Exception as e:
        logger.error(f"Error getting positions: {e}")
        return jsonify({'error': str(e)}), 500

@app.route('/api/positions', methods=['POST'])
def update_position():
    """Update position"""
    try:
        data = request.get_json()
        symbol = data.get('symbol')
        bought = data.get('bought')
        
        logger.info(f"Position updated: {symbol} = {bought}")
        
        return jsonify({
            'message': f'Position updated for {symbol}',
            'symbol': symbol,
            'bought': bought,
            'timestamp': datetime.now().isoformat()
        })
    except Exception as e:
        logger.error(f"Error updating position: {e}")
        return jsonify({'error': str(e)}), 500

@app.route('/api/margin/positions', methods=['GET'])
def get_margin_positions():
    """Get open margin positions"""
    try:
        exchange = request.args.get('exchange')
        # Demo margin positions
        demo_positions = [
            {
                'id': 'pos_123456789',
                'exchange': 'bybit',
                'symbol': 'BTCUSDT',
                'side': 'buy',
                'quantity': 0.001,
                'leverage': 10,
                'entryPrice': 108000.0,
                'currentPrice': 108954.32,
                'pnl': 0.95,
                'pnlPercentage': 0.88,
                'status': 'OPEN',
                'createdAt': datetime.now().isoformat()
            }
        ]
        
        filtered_positions = [pos for pos in demo_positions if pos['exchange'] == exchange] if exchange else demo_positions
        
        return jsonify({
            'success': True,
            'data': filtered_positions,
            'timestamp': datetime.now().isoformat()
        })
    except Exception as e:
        logger.error(f"Error getting margin positions: {e}")
        return jsonify({'error': str(e)}), 500

@app.route('/api/margin/exchanges', methods=['GET'])
def get_margin_exchanges():
    """Get available margin trading exchanges"""
    try:
        exchanges = [
            {
                'id': 'bybit',
                'name': 'Bybit',
                'supportsMargin': True,
                'maxLeverage': 100,
                'features': ['futures', 'spot', 'margin', 'options'],
                'connected': False
            },
            {
                'id': 'okx',
                'name': 'OKX',
                'supportsMargin': True,
                'maxLeverage': 125,
                'features': ['futures', 'spot', 'margin', 'options', 'perpetual'],
                'connected': False
            },
            {
                'id': 'gateio',
                'name': 'Gate.io',
                'supportsMargin': True,
                'maxLeverage': 10,
                'features': ['futures', 'spot', 'margin'],
                'connected': False
            },
            {
                'id': 'bitget',
                'name': 'Bitget',
                'supportsMargin': True,
                'maxLeverage': 125,
                'features': ['futures', 'spot', 'margin'],
                'connected': False
            },
            {
                'id': 'kucoin',
                'name': 'KuCoin',
                'supportsMargin': True,
                'maxLeverage': 20,
                'features': ['futures', 'spot', 'margin'],
                'connected': False
            }
        ]
        
        return jsonify({
            'success': True,
            'data': exchanges,
            'timestamp': datetime.now().isoformat()
        })
    except Exception as e:
        logger.error(f"Error getting margin exchanges: {e}")
        return jsonify({'error': str(e)}), 500

@app.route('/api/margin/risk-status', methods=['GET'])
def get_margin_risk_status():
    """Get margin trading risk status"""
    try:
        status = {
            'totalExposure': 0.1,
            'dailyPnL': 0.05,
            'openPositions': 1,
            'maxDrawdown': -0.02,
            'maxLeverage': 10,
            'maxPositionSize': 0.1,
            'stopLossPercentage': 0.02,
            'maxDailyLoss': 0.05,
            'riskLevel': 'LOW'
        }
        
        return jsonify({
            'success': True,
            'data': status,
            'timestamp': datetime.now().isoformat()
        })
    except Exception as e:
        logger.error(f"Error getting margin risk status: {e}")
        return jsonify({'error': str(e)}), 500

@app.route('/api/margin/balance', methods=['GET'])
def get_margin_balance():
    """Get margin trading account balance"""
    try:
        exchange = request.args.get('exchange')
        if not exchange:
            return jsonify({'error': 'Exchange parameter required'}), 400
        
        # Demo balance
        balance = {
            'USDT': 1000.0,
            'BTC': 0.1,
            'ETH': 2.5
        }
        
        return jsonify({
            'success': True,
            'data': balance,
            'timestamp': datetime.now().isoformat()
        })
    except Exception as e:
        logger.error(f"Error getting margin balance: {e}")
        return jsonify({'error': str(e)}), 500

# Socket.IO events
@socketio.on('connect')
def handle_connect():
    """Handle client connection"""
    logger.info('Client connected')
    emit('status', {'message': 'Connected to trading bot'})

@socketio.on('disconnect')
def handle_disconnect():
    """Handle client disconnection"""
    logger.info('Client disconnected')

if __name__ == '__main__':
    # Create necessary directories
    os.makedirs('configs', exist_ok=True)
    os.makedirs('data', exist_ok=True)
    os.makedirs('models', exist_ok=True)
    
    logger.info('Starting Intelligent Trading Bot Backend...')
    logger.info('Backend will be available at: http://localhost:5000')
    logger.info('Margin Service should be running at: http://localhost:5001')
    
    # Run the Flask app with SocketIO
    socketio.run(app, host='0.0.0.0', port=5000, debug=True)
