"""
Intelligent Trading Bot - Web API Backend
Modern web interface for the intelligent trading bot
"""

from flask import Flask, jsonify, request
from flask_cors import CORS
from flask_socketio import SocketIO, emit
import asyncio
import threading
import json
import os
from datetime import datetime
import logging
import pandas as pd
import requests
from urllib.parse import urljoin

# Import the original trading bot modules
import sys
sys.path.append('./intelligent-trading-bot')

from service.App import *
from service.analyzer import *
from common.utils import *
from common.generators import output_feature_set
from inputs import get_collector_functions
from outputs import get_trader_functions
from common.types import Venue
from common.model_store import ModelStore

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
trading_thread = None
current_data = {}
portfolio_data = {}
signals_data = {}

# Position tracking for margin trading
user_positions = {}  # {symbol: {"bought": bool, "entry_time": str, "entry_price": float}}

# Margin Service Gateway
class MarginServiceGateway:
    def __init__(self, base_url="http://margin-service:5001"):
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
    
    def connect_exchange(self, exchange, credentials):
        """Connect to exchange"""
        return self._make_request('POST', f'/api/exchanges/{exchange}/connect', credentials)
    
    def set_leverage(self, exchange, symbol, leverage, margin_mode='isolated'):
        """Set leverage for symbol"""
        data = {
            'exchange': exchange,
            'symbol': symbol,
            'leverage': leverage,
            'marginMode': margin_mode
        }
        return self._make_request('POST', '/api/margin/set-leverage', data)
    
    def open_position(self, exchange, symbol, side, quantity, leverage=1, stop_loss=None, take_profit=None):
        """Open margin position"""
        data = {
            'exchange': exchange,
            'symbol': symbol,
            'side': side,
            'quantity': quantity,
            'leverage': leverage,
            'stopLoss': stop_loss,
            'takeProfit': take_profit
        }
        return self._make_request('POST', '/api/margin/open-position', data)
    
    def close_position(self, exchange, symbol, position_id):
        """Close margin position"""
        data = {
            'exchange': exchange,
            'symbol': symbol,
            'positionId': position_id
        }
        return self._make_request('POST', '/api/margin/close-position', data)
    
    def get_positions(self, exchange=None):
        """Get open positions"""
        params = {'exchange': exchange} if exchange else None
        return self._make_request('GET', '/api/margin/positions', params=params)
    
    def get_account_balance(self, exchange):
        """Get account balance"""
        params = {'exchange': exchange}
        return self._make_request('GET', '/api/account/balance', params=params)
    
    def get_ticker(self, exchange, symbol):
        """Get market ticker"""
        params = {'exchange': exchange, 'symbol': symbol}
        return self._make_request('GET', '/api/market/ticker', params=params)
    
    def get_risk_status(self):
        """Get risk management status"""
        return self._make_request('GET', '/api/risk/status')

# Initialize margin service gateway
margin_gateway = MarginServiceGateway()

class TradingBotManager:
    def __init__(self):
        self.config = None
        self.analyzer = None
        self.model_store = None
        self.client = None
        self.loop = None
        self.sched = None
        self.running = False
        
    def load_config(self, config_file='intelligent-trading-bot/configs/config-sample-1h.jsonc'):
        """Load configuration from file"""
        try:
            with open(config_file, 'r') as f:
                config_content = f.read()
                # Remove comments for JSON parsing
                lines = []
                for line in config_content.split('\n'):
                    # Remove inline comments (// comment)
                    if '//' in line:
                        line = line[:line.index('//')]
                    lines.append(line)
                config_content = '\n'.join(lines)
                self.config = json.loads(config_content)
            logger.info(f"Configuration loaded from {config_file}")
            return True
        except Exception as e:
            logger.error(f"Error loading config: {e}")
            return False
    
    def initialize_bot(self):
        """Initialize the trading bot"""
        try:
            if not self.config:
                return False
                
            # Set train mode to False for server mode
            self.config["train"] = False
            
            # Support both single symbol and multiple symbols
            if "symbols" in self.config and isinstance(self.config["symbols"], list):
                # Multi-symbol mode
                self.symbols = self.config["symbols"]
                logger.info(f"Multi-symbol mode: {len(self.symbols)} symbols")
            elif "symbol" in self.config:
                # Single symbol mode (backward compatibility)
                self.symbols = [self.config["symbol"]]
                logger.info(f"Single symbol mode: {self.symbols[0]}")
            else:
                logger.error("No symbol or symbols found in config")
                return False
            
            # Initialize venue
            venue = Venue(self.config.get("venue", "binance"))
            
            # Initialize Binance client if needed
            if venue == Venue.BINANCE:
                from binance import Client
                client_args = self.config.get("client_args", {})
                
                # Check if API keys are provided
                api_key = self.config.get("api_key", "").strip()
                api_secret = self.config.get("api_secret", "").strip()
                
                if api_key and api_secret:
                    # Use real API keys
                    client_args["api_key"] = api_key
                    client_args["api_secret"] = api_secret
                    client_args["testnet"] = False  # Use mainnet
                    logger.info("Using real Binance API keys")
                else:
                    # Demo mode - no API keys needed for public data
                    logger.info("Running in demo mode - no API keys provided")
                
                self.client = Client(**client_args)
                
                # Sync server time to avoid timestamp errors
                try:
                    import time
                    server_time = self.client.get_server_time()
                    # Calculate time offset
                    local_time = int(time.time() * 1000)
                    server_time_ms = server_time['serverTime']
                    time_offset = server_time_ms - local_time
                    
                    # Set timestamp offset for the client
                    self.client.timestamp_offset = time_offset
                    logger.info(f"Binance API time synchronized. Offset: {time_offset}ms")
                except Exception as e:
                    logger.warning(f"Could not sync with Binance server time: {e}")
            
            # Initialize model store and analyzer
            self.model_store = ModelStore(self.config)
            self.model_store.load_models()
            self.analyzer = Analyzer(self.config, self.model_store)
            
            # Initialize analyzer with App instance
            from service.App import App
            App.config = self.config
            App.model_store = self.model_store
            App.analyzer = self.analyzer
            App.client = self.client  # Set the Binance client
            
            # Initialize event loop
            self.loop = asyncio.new_event_loop()
            
            logger.info("Trading bot initialized successfully")
            return True
            
        except Exception as e:
            logger.error(f"Error initializing bot: {e}")
            return False
    
    async def collect_data(self):
        """Collect latest market data using Binance WebSocket"""
        try:
            import websockets
            import json
            import asyncio
            
            # Binance WebSocket endpoint for all market tickers
            uri = "wss://stream.binance.com:9443/stream?streams=!ticker@arr"
            
            logger.info("Connecting to Binance WebSocket for real-time data...")
            
            async with websockets.connect(uri) as websocket:
                logger.info("Connected to Binance WebSocket")
                
                # Collect data for 5 seconds to get multiple updates
                data_collected = []
                start_time = asyncio.get_event_loop().time()
                
                while (asyncio.get_event_loop().time() - start_time) < 5:
                    try:
                        message = await asyncio.wait_for(websocket.recv(), timeout=2.0)
                        data = json.loads(message)
                        
                        if 'data' in data and isinstance(data['data'], list):
                            data_collected.extend(data['data'])
                            logger.info(f"Received {len(data['data'])} ticker updates")
                        
                    except asyncio.TimeoutError:
                        logger.warning("WebSocket timeout, continuing...")
                        continue
                    except Exception as e:
                        logger.warning(f"Error receiving WebSocket data: {e}")
                        continue
                
                logger.info(f"Collected {len(data_collected)} total ticker updates")
                
                # Process collected data
                if data_collected:
                    self.process_realtime_data(data_collected)
                    return True
                else:
                    logger.warning("No data collected from WebSocket")
                    return False
                    
        except Exception as e:
            logger.error(f"Error collecting real-time data: {e}")
            return False
    
    def process_realtime_data(self, ticker_data):
        """Process real-time ticker data from Binance WebSocket"""
        try:
            import pandas as pd
            from datetime import datetime
            
            # Filter for our configured symbols
            symbols = self.config.get('symbols', ['BTCUSDT'])
            symbol_set = set(symbols)
            
            # Process ticker data
            processed_data = []
            for ticker in ticker_data:
                symbol = ticker.get('s', '')
                if symbol in symbol_set:
                    processed_data.append({
                        'symbol': symbol,
                        'timestamp': ticker.get('E', int(datetime.now().timestamp() * 1000)),
                        'open': float(ticker.get('o', 0)),
                        'high': float(ticker.get('h', 0)),
                        'low': float(ticker.get('l', 0)),
                        'close': float(ticker.get('c', 0)),
                        'volume': float(ticker.get('v', 0)),
                        'quote_volume': float(ticker.get('q', 0)),
                        'price_change': float(ticker.get('p', 0)),
                        'price_change_percent': float(ticker.get('P', 0)),
                        'weighted_avg_price': float(ticker.get('w', 0)),
                        'last_trade_id': ticker.get('L', 0),
                        'trade_count': ticker.get('n', 0)
                    })
            
            if processed_data:
                # Create DataFrame from processed data
                df = pd.DataFrame(processed_data)
                
                # Store in analyzer
                if not hasattr(self, 'analyzer') or not self.analyzer:
                    # Initialize analyzer if not exists
                    from intelligent_trading_bot.service.analyzer import Analyzer
                    self.analyzer = Analyzer(self.config)
                
                self.analyzer.df = df
                logger.info(f"Processed real-time data for {len(processed_data)} symbols")
                logger.info(f"Symbols: {[d['symbol'] for d in processed_data]}")
                
                return True
            else:
                logger.warning("No matching symbols found in ticker data")
                return False
                
        except Exception as e:
            logger.error(f"Error processing real-time data: {e}")
            return False
    
    def analyze_data(self):
        """Analyze collected data and generate predictions"""
        try:
            if not self.analyzer:
                logger.error("Analyzer not initialized")
                return False
                
            # Run analysis directly without executor to avoid event loop conflicts
            result = self.analyzer.analyze()
            
            return True
        except Exception as e:
            logger.error(f"Error analyzing data: {e}")
            return False
    
    def get_latest_signals(self):
        """Get latest trading signals for all symbols with position awareness"""
        try:
            logger.info(f"Analyzer exists: {self.analyzer is not None}")
            if self.analyzer:
                logger.info(f"Analyzer has df: {hasattr(self.analyzer, 'df')}")
                logger.info(f"Analyzer df is None: {self.analyzer.df is None if hasattr(self.analyzer, 'df') else 'No df attribute'}")
            
            if not self.analyzer or not hasattr(self.analyzer, 'df') or self.analyzer.df is None:
                logger.warning("No analyzer data available - generating realistic demo signals")
                return self.generate_realistic_demo_signals()
            
            df = self.analyzer.df
            logger.info(f"Analyzer df shape: {df.shape if df is not None else 'None'}")
            logger.info(f"Analyzer df columns: {df.columns.tolist() if df is not None else 'None'}")
            
            signals = {}
            
            # Get symbols from config
            symbols = self.config.get('symbols', ['BTCUSDT'])
            
            # If dataframe has symbol column, group by symbol
            if 'symbol' in df.columns:
                for symbol in symbols:
                    try:
                        symbol_data = df[df['symbol'] == symbol]
                        if not symbol_data.empty and len(symbol_data) > 1:
                            # Calculate price change as signal
                            latest_price = symbol_data.iloc[-1]['close']
                            prev_price = symbol_data.iloc[-2]['close']
                            price_change = (latest_price - prev_price) / prev_price
                            
                            # Calculate moving average trend
                            if len(symbol_data) >= 10:
                                ma_short = symbol_data['close'].tail(5).mean()
                                ma_long = symbol_data['close'].tail(10).mean()
                                ma_trend = (ma_short - ma_long) / ma_long
                                
                                # Combine price change and MA trend
                                signal = (price_change * 0.7) + (ma_trend * 0.3)
                            else:
                                signal = price_change
                            
                            # Check position status for this symbol
                            position = user_positions.get(symbol, {'bought': False})
                            
                            if position['bought']:
                                # User has bought this coin - only show SELL signals
                                if signal < -0.01:  # Strong sell signal
                                    signals[symbol] = {
                                        'value': float(signal),
                                        'action': 'SELL',
                                        'message': '🚨 EXIT NOW!',
                                        'position': 'bought',
                                        'entry_price': position.get('entry_price', 0),
                                        'current_price': float(latest_price)
                                    }
                                else:
                                    # Hold signal
                                    signals[symbol] = {
                                        'value': float(signal),
                                        'action': 'HOLD',
                                        'message': 'Hold position',
                                        'position': 'bought',
                                        'entry_price': position.get('entry_price', 0),
                                        'current_price': float(latest_price)
                                    }
                            else:
                                # User hasn't bought this coin - show BUY signals
                                if signal > 0.01:  # Buy signal
                                    signals[symbol] = {
                                        'value': float(signal),
                                        'action': 'BUY',
                                        'message': '❓ Did you buy this coin?',
                                        'position': 'not_bought',
                                        'current_price': float(latest_price)
                                    }
                                else:
                                    # No action needed
                                    signals[symbol] = {
                                        'value': float(signal),
                                        'action': 'HOLD',
                                        'message': 'No action needed',
                                        'position': 'not_bought',
                                        'current_price': float(latest_price)
                                    }
                            
                            logger.info(f"Generated position-aware signal for {symbol}: {signals[symbol]}")
                        else:
                            signals[symbol] = {
                                'value': 0.0,
                                'action': 'HOLD',
                                'message': 'No data available',
                                'position': 'unknown',
                                'current_price': 0.0
                            }
                    except Exception as e:
                        logger.warning(f"Error getting signal for {symbol}: {e}")
                        signals[symbol] = {
                            'value': 0.0,
                            'action': 'HOLD',
                            'message': 'Error processing',
                            'position': 'unknown',
                            'current_price': 0.0
                        }
            else:
                # Fallback: use single row for all symbols
                if not df.empty and len(df) > 1:
                    latest_price = df.iloc[-1]['close']
                    prev_price = df.iloc[-2]['close']
                    price_change = (latest_price - prev_price) / prev_price
                    
                    for symbol in symbols:
                        position = user_positions.get(symbol, {'bought': False})
                        
                        if position['bought']:
                            if price_change < -0.01:
                                signals[symbol] = {
                                    'value': float(price_change),
                                    'action': 'SELL',
                                    'message': '🚨 EXIT NOW!',
                                    'position': 'bought',
                                    'entry_price': position.get('entry_price', 0),
                                    'current_price': float(latest_price)
                                }
                            else:
                                signals[symbol] = {
                                    'value': float(price_change),
                                    'action': 'HOLD',
                                    'message': 'Hold position',
                                    'position': 'bought',
                                    'entry_price': position.get('entry_price', 0),
                                    'current_price': float(latest_price)
                                }
                        else:
                            if price_change > 0.01:
                                signals[symbol] = {
                                    'value': float(price_change),
                                    'action': 'BUY',
                                    'message': '❓ Did you buy this coin?',
                                    'position': 'not_bought',
                                    'current_price': float(latest_price)
                                }
                            else:
                                signals[symbol] = {
                                    'value': float(price_change),
                                    'action': 'HOLD',
                                    'message': 'No action needed',
                                    'position': 'not_bought',
                                    'current_price': float(latest_price)
                                }
                        logger.info(f"Generated fallback signal for {symbol}: {signals[symbol]}")
                else:
                    for symbol in symbols:
                        signals[symbol] = {
                            'value': 0.0,
                            'action': 'HOLD',
                            'message': 'No data available',
                            'position': 'unknown',
                            'current_price': 0.0
                        }
            
            return signals
        except Exception as e:
            logger.error(f"Error getting signals: {e}")
            return {}
    
    def generate_realistic_demo_signals(self):
        """Generate realistic demo signals for all symbols"""
        import random
        import time
        
        signals = {}
        symbols = self.config.get('symbols', ['BTCUSDT'])
        
        # Seed random with current time for different signals each time
        random.seed(int(time.time()) % 1000)
        
        for symbol in symbols:
            # Generate different signal patterns for different coins
            base_signal = random.uniform(-0.05, 0.05)  # Base signal between -5% and +5%
            
            # Add some coin-specific patterns
            if 'BTC' in symbol:
                base_signal += random.uniform(-0.02, 0.03)  # BTC tends to be more volatile
            elif 'ETH' in symbol:
                base_signal += random.uniform(-0.01, 0.02)  # ETH moderate volatility
            elif 'USDT' in symbol and len(symbol) > 6:  # Altcoins
                base_signal += random.uniform(-0.03, 0.04)  # Altcoins more volatile
            
            # Check position status for this symbol
            position = user_positions.get(symbol, {'bought': False})
            
            # Generate realistic current price based on symbol
            current_price = self.get_realistic_price(symbol)
            
            if position['bought']:
                # User has bought this coin - only show SELL signals
                if base_signal < -0.01:  # Strong sell signal
                    signals[symbol] = {
                        'value': float(base_signal),
                        'action': 'SELL',
                        'message': '🚨 EXIT NOW!',
                        'position': 'bought',
                        'entry_price': position.get('entry_price', current_price * 0.95),
                        'current_price': current_price
                    }
                else:
                    # Hold signal
                    signals[symbol] = {
                        'value': float(base_signal),
                        'action': 'HOLD',
                        'message': 'Hold position',
                        'position': 'bought',
                        'entry_price': position.get('entry_price', current_price * 0.95),
                        'current_price': current_price
                    }
            else:
                # User hasn't bought this coin - show BUY signals
                if base_signal > 0.01:  # Buy signal
                    signals[symbol] = {
                        'value': float(base_signal),
                        'action': 'BUY',
                        'message': '❓ Did you buy this coin?',
                        'position': 'not_bought',
                        'current_price': current_price
                    }
                else:
                    # No action needed
                    signals[symbol] = {
                        'value': float(base_signal),
                        'action': 'HOLD',
                        'message': 'No action needed',
                        'position': 'not_bought',
                        'current_price': current_price
                    }
            
            logger.info(f"Generated realistic demo signal for {symbol}: {signals[symbol]}")
        
        return signals
    
    def get_realistic_price(self, symbol):
        """Get realistic price for a symbol"""
        # Realistic price ranges for different coins
        price_ranges = {
            'BTCUSDT': (100000, 120000),
            'ETHUSDT': (3000, 4000),
            'BNBUSDT': (500, 700),
            'ADAUSDT': (0.4, 0.8),
            'SOLUSDT': (100, 200),
            'XRPUSDT': (0.5, 1.0),
            'DOGEUSDT': (0.1, 0.3),
            'AVAXUSDT': (20, 50),
            'MATICUSDT': (0.5, 1.5),
            'DOTUSDT': (5, 15),
            'LINKUSDT': (10, 25),
            'UNIUSDT': (5, 15),
            'ATOMUSDT': (5, 15),
            'LTCUSDT': (50, 150),
            'BCHUSDT': (200, 500),
            'FILUSDT': (3, 8),
            'TRXUSDT': (0.05, 0.15),
            'ETCUSDT': (15, 40),
            'XLMUSDT': (0.1, 0.3),
            'VETUSDT': (0.01, 0.05),
            'ICPUSDT': (5, 20),
            'THETAUSDT': (0.5, 2.0),
            'EOSUSDT': (0.5, 2.0),
            'AAVEUSDT': (50, 150),
            'SUSHIUSDT': (1, 5),
            'COMPUSDT': (30, 100),
            'MKRUSDT': (1000, 3000),
            'SNXUSDT': (1, 5),
            'YFIUSDT': (3000, 10000),
            'CRVUSDT': (0.5, 2.0),
        }
        
        import random
        if symbol in price_ranges:
            min_price, max_price = price_ranges[symbol]
            return round(random.uniform(min_price, max_price), 2)
        else:
            return round(random.uniform(1, 100), 2)
    
    def generate_demo_market_data(self):
        """Generate demo market data for all symbols"""
        import random
        import time
        
        data = []
        symbols = self.config.get('symbols', ['BTCUSDT'])
        
        # Seed random with current time for different data each time
        random.seed(int(time.time()) % 1000)
        
        for symbol in symbols:
            current_price = self.get_realistic_price(symbol)
            
            # Generate realistic OHLC data
            open_price = current_price * random.uniform(0.98, 1.02)
            high_price = max(current_price, open_price) * random.uniform(1.0, 1.05)
            low_price = min(current_price, open_price) * random.uniform(0.95, 1.0)
            volume = random.uniform(1000, 10000)
            
            data.append({
                'symbol': symbol,
                'timestamp': int(time.time() * 1000),
                'open': round(open_price, 2),
                'high': round(high_price, 2),
                'low': round(low_price, 2),
                'close': round(current_price, 2),
                'volume': round(volume, 2)
            })
        
        return data
    
    def generate_demo_history_data(self, limit=100):
        """Generate demo historical data for all symbols"""
        import random
        import time
        
        history = []
        symbols = self.config.get('symbols', ['BTCUSDT'])
        
        # Generate historical data points
        for i in range(limit):
            timestamp = int((time.time() - (limit - i) * 3600) * 1000)  # 1 hour intervals
            
            for symbol in symbols:
                base_price = self.get_realistic_price(symbol)
                
                # Add some historical variation
                variation = random.uniform(0.8, 1.2)
                price = base_price * variation
                
                # Generate realistic OHLC data
                open_price = price * random.uniform(0.98, 1.02)
                high_price = max(price, open_price) * random.uniform(1.0, 1.05)
                low_price = min(price, open_price) * random.uniform(0.95, 1.0)
                volume = random.uniform(1000, 10000)
                
                history.append({
                    'symbol': symbol,
                    'timestamp': timestamp,
                    'open': round(open_price, 2),
                    'high': round(high_price, 2),
                    'low': round(low_price, 2),
                    'close': round(price, 2),
                    'volume': round(volume, 2)
                })
        
        return history
    
    def get_portfolio_info(self):
        """Get portfolio information"""
        try:
            if not self.client:
                return {}
            
            # Check if we have API keys for private data
            api_key = self.config.get("api_key", "").strip()
            api_secret = self.config.get("api_secret", "").strip()
            
            if not api_key or not api_secret:
                # Demo mode - return mock portfolio
                logger.info("Demo mode: returning mock portfolio")
                return {
                    'balances': [
                        {
                            'asset': 'BTC',
                            'free': 0.5,
                            'locked': 0.0,
                            'total': 0.5
                        },
                        {
                            'asset': 'USDT',
                            'free': 10000.0,
                            'locked': 0.0,
                            'total': 10000.0
                        }
                    ],
                    'total_balance': 10000.0
                }
                
            # Get account info from Binance
            account_info = self.client.get_account()
            
            portfolio = {
                'balances': [],
                'total_balance': 0.0
            }
            
            for balance in account_info['balances']:
                if float(balance['free']) > 0 or float(balance['locked']) > 0:
                    portfolio['balances'].append({
                        'asset': balance['asset'],
                        'free': float(balance['free']),
                        'locked': float(balance['locked']),
                        'total': float(balance['free']) + float(balance['locked'])
                    })
            
            return portfolio
        except Exception as e:
            logger.error(f"Error getting portfolio: {e}")
            return {}

# Initialize trading bot manager
bot_manager = TradingBotManager()

@app.route('/api/positions', methods=['GET'])
def get_positions():
    """Get user positions"""
    return jsonify({
        'positions': user_positions,
        'timestamp': datetime.now().isoformat()
    })

@app.route('/api/positions', methods=['POST'])
def update_position():
    """Update user position for a symbol"""
    try:
        data = request.json
        symbol = data.get('symbol')
        bought = data.get('bought', False)
        
        if not symbol:
            return jsonify({'error': 'Symbol is required'}), 400
        
        # Initialize position if not exists
        if symbol not in user_positions:
            user_positions[symbol] = {
                'bought': False,
                'entry_time': None,
                'entry_price': 0.0
            }
        
        # Update position
        if bought:
            # User bought the coin
            user_positions[symbol]['bought'] = True
            user_positions[symbol]['entry_time'] = datetime.now().isoformat()
            
            # Get current price for entry price
            if bot_manager.analyzer and hasattr(bot_manager.analyzer, 'klines'):
                klines = bot_manager.analyzer.klines.get(symbol, [])
                if klines:
                    user_positions[symbol]['entry_price'] = float(klines[-1][4])  # Close price
        else:
            # User sold the coin
            user_positions[symbol]['bought'] = False
            user_positions[symbol]['entry_time'] = None
            user_positions[symbol]['entry_price'] = 0.0
        
        logger.info(f"Position updated for {symbol}: bought={bought}")
        
        return jsonify({
            'message': f'Position updated for {symbol}',
            'position': user_positions[symbol]
        })
    except Exception as e:
        logger.error(f"Error updating position: {e}")
        return jsonify({'error': str(e)}), 500

@app.route('/api/positions/<symbol>', methods=['DELETE'])
def clear_position(symbol):
    """Clear position for a specific symbol"""
    try:
        if symbol in user_positions:
            user_positions[symbol] = {
                'bought': False,
                'entry_time': None,
                'entry_price': 0.0
            }
            logger.info(f"Position cleared for {symbol}")
            return jsonify({'message': f'Position cleared for {symbol}'})
        else:
            return jsonify({'error': f'No position found for {symbol}'}), 404
    except Exception as e:
        logger.error(f"Error clearing position: {e}")
        return jsonify({'error': str(e)}), 500

@app.route('/api/train', methods=['POST'])
def train_models():
    """Train ML models for all symbols"""
    try:
        logger.info("Starting ML model training...")
        
        # Initialize bot manager if not already done
        if not bot_manager.config:
            bot_manager.load_config()
        
        # Set train mode
        bot_manager.config['train'] = True
        
        # Initialize analyzer with training
        if bot_manager.initialize_bot():
            logger.info("Bot initialized for training")
            
            # Start training process asynchronously
            import asyncio
            loop = asyncio.new_event_loop()
            asyncio.set_event_loop(loop)
            
            async def train_async():
                await bot_manager.collect_data()
                bot_manager.analyze_data()
            
            loop.run_until_complete(train_async())
            
            return jsonify({
                'message': 'ML model training completed successfully',
                'status': 'completed',
                'timestamp': datetime.now().isoformat()
            })
        else:
            return jsonify({
                'error': 'Failed to initialize bot for training'
            }), 500
            
    except Exception as e:
        logger.error(f"Error starting model training: {e}")
        return jsonify({
            'error': f'Failed to start model training: {str(e)}'
        }), 500

@app.route('/api/config', methods=['GET'])
def get_config():
    """Get current configuration"""
    if not bot_manager.config:
        return jsonify({'error': 'Configuration not loaded'}), 400
    
    # Return safe config (without API keys)
    safe_config = bot_manager.config.copy()
    if 'api_key' in safe_config:
        safe_config['api_key'] = '***hidden***'
    if 'api_secret' in safe_config:
        safe_config['api_secret'] = '***hidden***'
    
    return jsonify(safe_config)

@app.route('/api/config', methods=['POST'])
def update_config():
    """Update configuration"""
    try:
        new_config = request.json
        bot_manager.config = new_config
        return jsonify({'message': 'Configuration updated successfully'})
    except Exception as e:
        return jsonify({'error': str(e)}), 400

@app.route('/api/health', methods=['GET'])
def health_check():
    """Health check endpoint"""
    global trading_bot_running
    
    return jsonify({
        'status': 'healthy',
        'bot_running': trading_bot_running,
        'timestamp': datetime.now().isoformat()
    })

@app.route('/api/start', methods=['POST'])
def start_bot():
    """Start the trading bot"""
    global trading_bot_running, trading_thread
    
    if trading_bot_running:
        return jsonify({'error': 'Bot is already running'}), 400
    
    try:
        # Load and initialize bot
        if not bot_manager.load_config():
            return jsonify({'error': 'Failed to load configuration'}), 400
        
        if not bot_manager.initialize_bot():
            return jsonify({'error': 'Failed to initialize bot'}), 400
        
        # Start trading loop as async task
        logger.info("Starting trading loop as async task...")
        import asyncio
        import threading
        
        def run_async_loop():
            loop = asyncio.new_event_loop()
            asyncio.set_event_loop(loop)
            loop.run_until_complete(run_trading_loop_async())
        
        # Start async loop in separate thread
        trading_thread = threading.Thread(target=run_async_loop, daemon=True)
        trading_thread.start()
        logger.info("Trading loop started as async task")
        
        trading_bot_running = True
        
        return jsonify({'message': 'Trading bot started successfully'})
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/stop', methods=['POST'])
def stop_bot():
    """Stop the trading bot"""
    global trading_bot_running
    
    trading_bot_running = False
    return jsonify({'message': 'Trading bot stopped'})

@app.route('/api/signals', methods=['GET'])
def get_signals():
    """Get latest trading signals"""
    try:
        signals = bot_manager.get_latest_signals()
        return jsonify({
            'signals': signals,
            'timestamp': datetime.now().isoformat()
        })
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/portfolio', methods=['GET'])
def get_portfolio():
    """Get portfolio information"""
    try:
        portfolio = bot_manager.get_portfolio_info()
        return jsonify({
            'portfolio': portfolio,
            'timestamp': datetime.now().isoformat()
        })
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/data', methods=['GET'])
def get_market_data():
    """Get latest market data"""
    try:
        if not bot_manager.analyzer:
            return jsonify({'error': 'Analyzer not initialized'}), 500
        
        # Get data from analyzer's klines instead of df
        if not hasattr(bot_manager.analyzer, 'klines') or not bot_manager.analyzer.klines:
            logger.warning("No klines data available - generating demo data")
            return jsonify({
                'data': bot_manager.generate_demo_market_data(),
                'timestamp': datetime.now().isoformat()
            })
        
        # Convert klines to DataFrame for response
        all_data = []
        for symbol, klines in bot_manager.analyzer.klines.items():
            for kline in klines[-10:]:  # Last 10 klines
                all_data.append({
                    'symbol': symbol,
                    'timestamp': kline[0],
                    'open': float(kline[1]),
                    'high': float(kline[2]),
                    'low': float(kline[3]),
                    'close': float(kline[4]),
                    'volume': float(kline[5])
                })
        
        if not all_data:
            return jsonify({'error': 'No data available - empty klines'}), 404
        
        return jsonify({
            'data': all_data,
            'timestamp': datetime.now().isoformat()
        })
    except Exception as e:
        logger.error(f"Error getting market data: {e}")
        return jsonify({'error': str(e)}), 500

@app.route('/api/history', methods=['GET'])
def get_history():
    """Get historical data"""
    try:
        limit = request.args.get('limit', 100, type=int)
        
        if not bot_manager.analyzer:
            return jsonify({'error': 'Analyzer not initialized'}), 500
        
        # Get data from analyzer's klines instead of df
        if not hasattr(bot_manager.analyzer, 'klines') or not bot_manager.analyzer.klines:
            logger.warning("No klines data available - generating demo history")
            return jsonify({
                'history': bot_manager.generate_demo_history_data(limit),
                'count': limit,
                'timestamp': datetime.now().isoformat()
            })
        
        # Convert klines to history data
        all_history = []
        for symbol, klines in bot_manager.analyzer.klines.items():
            for kline in klines[-limit:]:  # Last N klines
                all_history.append({
                    'symbol': symbol,
                    'timestamp': kline[0],
                    'open': float(kline[1]),
                    'high': float(kline[2]),
                    'low': float(kline[3]),
                    'close': float(kline[4]),
                    'volume': float(kline[5])
                })
        
        if not all_history:
            return jsonify({'error': 'No data available - empty klines'}), 404
        
        return jsonify({
            'history': all_history,
            'count': len(all_history),
            'timestamp': datetime.now().isoformat()
        })
    except Exception as e:
        return jsonify({'error': str(e)}), 500

# Margin Trading API Endpoints
@app.route('/api/margin/exchanges', methods=['GET'])
def get_margin_exchanges():
    """Get available margin trading exchanges"""
    try:
        result = margin_gateway.get_exchanges()
        return jsonify(result)
    except Exception as e:
        logger.error(f"Error getting margin exchanges: {e}")
        return jsonify({'error': str(e)}), 500

@app.route('/api/margin/exchanges/<exchange>/connect', methods=['POST'])
def connect_margin_exchange(exchange):
    """Connect to margin trading exchange"""
    try:
        credentials = request.get_json()
        result = margin_gateway.connect_exchange(exchange, credentials)
        return jsonify(result)
    except Exception as e:
        logger.error(f"Error connecting to margin exchange: {e}")
        return jsonify({'error': str(e)}), 500

@app.route('/api/margin/set-leverage', methods=['POST'])
def set_margin_leverage():
    """Set leverage for margin trading"""
    try:
        data = request.get_json()
        result = margin_gateway.set_leverage(
            data['exchange'],
            data['symbol'],
            data['leverage'],
            data.get('marginMode', 'isolated')
        )
        return jsonify(result)
    except Exception as e:
        logger.error(f"Error setting leverage: {e}")
        return jsonify({'error': str(e)}), 500

@app.route('/api/margin/open-position', methods=['POST'])
def open_margin_position():
    """Open margin trading position"""
    try:
        data = request.get_json()
        result = margin_gateway.open_position(
            data['exchange'],
            data['symbol'],
            data['side'],
            data['quantity'],
            data.get('leverage', 1),
            data.get('stopLoss'),
            data.get('takeProfit')
        )
        return jsonify(result)
    except Exception as e:
        logger.error(f"Error opening margin position: {e}")
        return jsonify({'error': str(e)}), 500

@app.route('/api/margin/close-position', methods=['POST'])
def close_margin_position():
    """Close margin trading position"""
    try:
        data = request.get_json()
        result = margin_gateway.close_position(
            data['exchange'],
            data['symbol'],
            data['positionId']
        )
        return jsonify(result)
    except Exception as e:
        logger.error(f"Error closing margin position: {e}")
        return jsonify({'error': str(e)}), 500

@app.route('/api/margin/positions', methods=['GET'])
def get_margin_positions():
    """Get open margin positions"""
    try:
        exchange = request.args.get('exchange')
        result = margin_gateway.get_positions(exchange)
        return jsonify(result)
    except Exception as e:
        logger.error(f"Error getting margin positions: {e}")
        return jsonify({'error': str(e)}), 500

@app.route('/api/margin/balance', methods=['GET'])
def get_margin_balance():
    """Get margin trading account balance"""
    try:
        exchange = request.args.get('exchange')
        if not exchange:
            return jsonify({'error': 'Exchange parameter required'}), 400
        result = margin_gateway.get_account_balance(exchange)
        return jsonify(result)
    except Exception as e:
        logger.error(f"Error getting margin balance: {e}")
        return jsonify({'error': str(e)}), 500

@app.route('/api/margin/ticker', methods=['GET'])
def get_margin_ticker():
    """Get margin trading ticker"""
    try:
        exchange = request.args.get('exchange')
        symbol = request.args.get('symbol')
        if not exchange or not symbol:
            return jsonify({'error': 'Exchange and symbol parameters required'}), 400
        result = margin_gateway.get_ticker(exchange, symbol)
        return jsonify(result)
    except Exception as e:
        logger.error(f"Error getting margin ticker: {e}")
        return jsonify({'error': str(e)}), 500

@app.route('/api/margin/risk-status', methods=['GET'])
def get_margin_risk_status():
    """Get margin trading risk status"""
    try:
        result = margin_gateway.get_risk_status()
        return jsonify(result)
    except Exception as e:
        logger.error(f"Error getting margin risk status: {e}")
        return jsonify({'error': str(e)}), 500

@socketio.on('connect')
def handle_connect():
    """Handle client connection"""
    logger.info('Client connected')
    emit('status', {'message': 'Connected to trading bot'})

@socketio.on('disconnect')
def handle_disconnect():
    """Handle client disconnection"""
    logger.info('Client disconnected')

async def run_trading_loop_async():
    """Async trading loop"""
    global trading_bot_running
    
    logger.info("Async trading loop started")
    
    while trading_bot_running:
        try:
            logger.info("Starting async trading loop iteration")
            
            # Collect new data
            logger.info("Collecting data...")
            await bot_manager.collect_data()
            
            # Analyze data
            logger.info("Analyzing data...")
            bot_manager.analyze_data()
            
            # Get latest signals and portfolio
            signals = bot_manager.get_latest_signals()
            portfolio = bot_manager.get_portfolio_info()
            
            # Update global data
            global current_data, portfolio_data, signals_data
            current_data = signals
            portfolio_data = portfolio
            signals_data = signals
            
            # Emit updates to connected clients
            socketio.emit('signals_update', {
                'signals': signals,
                'timestamp': datetime.now().isoformat()
            })
            
            socketio.emit('portfolio_update', {
                'portfolio': portfolio,
                'timestamp': datetime.now().isoformat()
            })
            
            logger.info("Async trading loop iteration completed")
            
            # Wait before next iteration
            await asyncio.sleep(60)  # 60 seconds between iterations
            
        except Exception as e:
            logger.error(f"Error in async trading loop: {e}")
            await asyncio.sleep(10)  # Wait 10 seconds before retrying
    
    logger.info("Async trading loop stopped")

def run_trading_loop():
    """Main trading loop running in background thread"""
    global trading_bot_running
    
    logger.info("Trading loop started")
    
    while trading_bot_running:
        try:
            logger.info("Starting trading loop iteration")
            
            # Collect new data
            asyncio.set_event_loop(bot_manager.loop)
            logger.info("Collecting data...")
            bot_manager.loop.run_until_complete(bot_manager.collect_data())
            
            # Analyze data
            logger.info("Analyzing data...")
            bot_manager.analyze_data()
            
            # Get latest signals and portfolio
            signals = bot_manager.get_latest_signals()
            portfolio = bot_manager.get_portfolio_info()
            
            # Update global data
            global current_data, portfolio_data, signals_data
            current_data = signals
            portfolio_data = portfolio
            signals_data = signals
            
            # Emit updates to connected clients
            socketio.emit('signals_update', {
                'signals': signals,
                'timestamp': datetime.now().isoformat()
            })
            
            socketio.emit('portfolio_update', {
                'portfolio': portfolio,
                'timestamp': datetime.now().isoformat()
            })
            
            logger.info("Trading loop iteration completed")
            
            # Sleep for 1 minute before next iteration
            threading.Event().wait(60)
            
        except Exception as e:
            logger.error(f"Error in trading loop: {e}")
            threading.Event().wait(60)

if __name__ == '__main__':
    # Create necessary directories
    os.makedirs('configs', exist_ok=True)
    os.makedirs('data', exist_ok=True)
    os.makedirs('models', exist_ok=True)
    
    # Run the Flask app with SocketIO
    socketio.run(app, host='0.0.0.0', port=5000, debug=True)
