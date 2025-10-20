const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const winston = require('winston');
const axios = require('axios');
require('dotenv').config();

// Exchange SDKs
const { RestClientV5 } = require('bybit-api');

// Exchange Manager
class ExchangeManager {
  constructor() {
    this.exchanges = {
      bybit: {
        name: 'Bybit',
        client: null,
        connected: false,
        credentials: null
      }
    };
  }

  async connectBybit(apiKey, apiSecret, testnet = true) {
    try {
      this.exchanges.bybit.client = new RestClientV5({
        key: apiKey,
        secret: apiSecret,
        testnet: testnet
      });
      
      // Test connection
      const accountInfo = await this.exchanges.bybit.client.getAccountInfo();
      if (accountInfo.retCode === 0) {
        this.exchanges.bybit.connected = true;
        this.exchanges.bybit.credentials = { apiKey, apiSecret, testnet };
        logger.info('Bybit connected successfully');
        return true;
      } else {
        throw new Error(accountInfo.retMsg);
      }
    } catch (error) {
      logger.error('Bybit connection failed:', error);
      throw error;
    }
  }

  async getBybitBalance() {
    if (!this.exchanges.bybit.connected) {
      throw new Error('Bybit not connected');
    }

    try {
      const balance = await this.exchanges.bybit.client.getWalletBalance({ accountType: 'UNIFIED' });
      if (balance.retCode === 0) {
        const balances = {};
        balance.result.list[0].coin.forEach(coin => {
          balances[coin.coin] = parseFloat(coin.walletBalance);
        });
        return balances;
      } else {
        throw new Error(balance.retMsg);
      }
    } catch (error) {
      logger.error('Error fetching Bybit balance:', error);
      throw error;
    }
  }

  async getBybitPositions() {
    if (!this.exchanges.bybit.connected) {
      throw new Error('Bybit not connected');
    }

    try {
      const positions = await this.exchanges.bybit.client.getPositionInfo({ category: 'linear' });
      if (positions.retCode === 0) {
        return positions.result.list.map(pos => ({
          id: pos.positionIdx,
          symbol: pos.symbol,
          side: pos.side.toLowerCase(),
          size: parseFloat(pos.size),
          leverage: parseFloat(pos.leverage),
          entryPrice: parseFloat(pos.avgPrice),
          markPrice: parseFloat(pos.markPrice),
          pnl: parseFloat(pos.unrealisedPnl),
          pnlPercentage: parseFloat(pos.unrealisedPnl) / (parseFloat(pos.avgPrice) * parseFloat(pos.size)) * 100,
          status: 'OPEN'
        }));
      } else {
        throw new Error(positions.retMsg);
      }
    } catch (error) {
      logger.error('Error fetching Bybit positions:', error);
      throw error;
    }
  }

  async openBybitPosition(symbol, side, quantity, leverage) {
    if (!this.exchanges.bybit.connected) {
      throw new Error('Bybit not connected');
    }

    try {
      // Set leverage first
      await this.exchanges.bybit.client.setLeverage({
        category: 'linear',
        symbol: symbol,
        buyLeverage: leverage.toString(),
        sellLeverage: leverage.toString()
      });

      // Open position
      const order = await this.exchanges.bybit.client.submitOrder({
        category: 'linear',
        symbol: symbol,
        side: side,
        orderType: 'Market',
        qty: quantity.toString()
      });

      if (order.retCode === 0) {
        logger.info(`Bybit position opened: ${symbol} ${side} ${quantity} @ ${leverage}x`);
        return {
          orderId: order.result.orderId,
          symbol: symbol,
          side: side,
          quantity: quantity,
          leverage: leverage,
          status: 'FILLED'
        };
      } else {
        throw new Error(order.retMsg);
      }
    } catch (error) {
      logger.error('Error opening Bybit position:', error);
      throw error;
    }
  }

  async closeBybitPosition(symbol, side) {
    if (!this.exchanges.bybit.connected) {
      throw new Error('Bybit not connected');
    }

    try {
      const order = await this.exchanges.bybit.client.submitOrder({
        category: 'linear',
        symbol: symbol,
        side: side === 'buy' ? 'sell' : 'buy',
        orderType: 'Market',
        qty: '0', // Close all
        reduceOnly: true
      });

      if (order.retCode === 0) {
        logger.info(`Bybit position closed: ${symbol}`);
        return {
          orderId: order.result.orderId,
          symbol: symbol,
          status: 'FILLED'
        };
      } else {
        throw new Error(order.retMsg);
      }
    } catch (error) {
      logger.error('Error closing Bybit position:', error);
      throw error;
    }
  }

  async getBybitTicker(symbol) {
    try {
      const ticker = await this.exchanges.bybit.client.getTickers({ category: 'linear', symbol: symbol });
      if (ticker.retCode === 0 && ticker.result.list.length > 0) {
        const data = ticker.result.list[0];
        return {
          symbol: data.symbol,
          price: parseFloat(data.lastPrice),
          change: parseFloat(data.price24hPcnt) * parseFloat(data.lastPrice),
          changePercent: parseFloat(data.price24hPcnt) * 100,
          volume: parseFloat(data.volume24h),
          timestamp: new Date().toISOString()
        };
      } else {
        throw new Error(ticker.retMsg);
      }
    } catch (error) {
      logger.error('Error fetching Bybit ticker:', error);
      throw error;
    }
  }
}

// Initialize exchange manager
const exchangeManager = new ExchangeManager();

// Configure logger
const logger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.json()
  ),
  transports: [
    new winston.transports.File({ filename: 'logs/error.log', level: 'error' }),
    new winston.transports.File({ filename: 'logs/combined.log' }),
    new winston.transports.Console({
      format: winston.format.simple()
    })
  ]
});

const app = express();
const PORT = process.env.PORT || 5001;

// Security middleware
app.use(helmet());
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true
}));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 1000 // limit each IP to 1000 requests per windowMs
});
app.use(limiter);

// Body parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    service: 'margin-trading-service',
    version: '1.0.0'
  });
});

// Exchange management endpoints
app.get('/api/exchanges', async (req, res) => {
  try {
    const exchanges = [
      {
        id: 'bybit',
        name: 'Bybit',
        supportsMargin: true,
        maxLeverage: 100,
        features: ['futures', 'spot', 'margin', 'options'],
        connected: false
      },
      {
        id: 'okx',
        name: 'OKX',
        supportsMargin: true,
        maxLeverage: 125,
        features: ['futures', 'spot', 'margin', 'options', 'perpetual'],
        connected: false
      },
      {
        id: 'gateio',
        name: 'Gate.io',
        supportsMargin: true,
        maxLeverage: 10,
        features: ['futures', 'spot', 'margin'],
        connected: false
      },
      {
        id: 'bitget',
        name: 'Bitget',
        supportsMargin: true,
        maxLeverage: 125,
        features: ['futures', 'spot', 'margin'],
        connected: false
      },
      {
        id: 'kucoin',
        name: 'KuCoin',
        supportsMargin: true,
        maxLeverage: 20,
        features: ['futures', 'spot', 'margin'],
        connected: false
      }
    ];
    
    res.json({ success: true, data: exchanges });
  } catch (error) {
    logger.error('Error fetching exchanges:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post('/api/exchanges/:exchange/connect', async (req, res) => {
  try {
    const { exchange } = req.params;
    const { apiKey, apiSecret, testnet = true } = req.body;
    
    logger.info(`Connecting to ${exchange} with testnet: ${testnet}`);
    
    if (exchange === 'bybit') {
      // Check if it's demo mode
      if (apiKey === 'demo' && apiSecret === 'demo') {
        logger.info('Demo mode activated for Bybit');
        res.json({ 
          success: true, 
          data: {
            exchange: exchange,
            connected: true,
            features: ['futures', 'spot', 'margin'],
            maxLeverage: 100,
            testnet: true,
            demo: true
          }
        });
        return;
      }
      
      // Real API connection
      await exchangeManager.connectBybit(apiKey, apiSecret, testnet);
      res.json({ 
        success: true, 
        data: {
          exchange: exchange,
          connected: true,
          features: ['futures', 'spot', 'margin'],
          maxLeverage: 100,
          testnet: testnet,
          demo: false
        }
      });
    } else {
      res.status(400).json({ success: false, error: 'Exchange not supported' });
    }
  } catch (error) {
    logger.error('Error connecting exchange:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Margin trading endpoints
app.post('/api/margin/set-leverage', async (req, res) => {
  try {
    const { exchange, symbol, leverage, marginMode = 'isolated' } = req.body;
    
    logger.info(`Setting leverage for ${symbol} on ${exchange}: ${leverage}x`);
    
    const result = {
      exchange: exchange,
      symbol: symbol,
      leverage: leverage,
      marginMode: marginMode,
      success: true
    };
    
    res.json({ success: true, data: result });
  } catch (error) {
    logger.error('Error setting leverage:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post('/api/margin/open-position', async (req, res) => {
  try {
    const { 
      exchange, 
      symbol, 
      side, 
      quantity, 
      leverage = 1,
      stopLoss,
      takeProfit,
      marginMode = 'isolated'
    } = req.body;
    
    logger.info(`Opening ${side} position for ${symbol} on ${exchange}: ${quantity} @ ${leverage}x`);
    
    if (exchange === 'bybit') {
      // Check if it's demo mode
      if (req.headers['x-demo-mode'] === 'true') {
        const result = {
          orderId: `demo_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
          symbol: symbol,
          side: side,
          quantity: quantity,
          leverage: leverage,
          price: 45000.0, // Demo price
          status: 'FILLED',
          exchange: exchange,
          stopLoss: stopLoss,
          takeProfit: takeProfit,
          demo: true
        };
        res.json({ success: true, data: result });
        return;
      }
      
      // Real position opening
      const result = await exchangeManager.openBybitPosition(symbol, side, quantity, leverage);
      res.json({ success: true, data: result });
    } else {
      res.status(400).json({ success: false, error: 'Exchange not supported' });
    }
  } catch (error) {
    logger.error('Error opening position:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post('/api/margin/close-position', async (req, res) => {
  try {
    const { exchange, symbol, positionId } = req.body;
    
    logger.info(`Closing position ${positionId} for ${symbol} on ${exchange}`);
    
    if (exchange === 'bybit') {
      // Get current position to determine side
      const positions = await exchangeManager.getBybitPositions();
      const position = positions.find(p => p.symbol === symbol && p.id === positionId);
      
      if (!position) {
        return res.status(404).json({ success: false, error: 'Position not found' });
      }
      
      const result = await exchangeManager.closeBybitPosition(symbol, position.side);
      res.json({ success: true, data: result });
    } else {
      res.status(400).json({ success: false, error: 'Exchange not supported' });
    }
  } catch (error) {
    logger.error('Error closing position:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/api/margin/positions', async (req, res) => {
  try {
    const { exchange } = req.query;
    
    if (exchange === 'bybit') {
      const positions = await exchangeManager.getBybitPositions();
      res.json({ success: true, data: positions });
    } else {
      // Demo positions for other exchanges
      const positions = [
        {
          id: 'pos_123456789',
          exchange: exchange || 'demo',
          symbol: 'BTCUSDT',
          side: 'buy',
          quantity: 0.001,
          leverage: 10,
          entryPrice: 45000.0,
          currentPrice: 45500.0,
          pnl: 5.0,
          pnlPercentage: 1.11,
          status: 'OPEN',
          createdAt: new Date().toISOString()
        }
      ];
      
      res.json({ success: true, data: positions });
    }
  } catch (error) {
    logger.error('Error fetching positions:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/api/account/balance', async (req, res) => {
  try {
    const { exchange } = req.query;
    
    if (exchange === 'bybit') {
      const balance = await exchangeManager.getBybitBalance();
      res.json({ success: true, data: balance });
    } else {
      // Demo balance for other exchanges
      const balance = {
        USDT: 1000.0,
        BTC: 0.1,
        ETH: 2.5
      };
      res.json({ success: true, data: balance });
    }
  } catch (error) {
    logger.error('Error fetching balance:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/api/market/ticker', async (req, res) => {
  try {
    const { exchange, symbol } = req.query;
    
    if (exchange === 'bybit') {
      const ticker = await exchangeManager.getBybitTicker(symbol);
      res.json({ success: true, data: ticker });
    } else {
      // Demo ticker for other exchanges
      const ticker = {
        symbol: symbol,
        price: 45000.0,
        change: 500.0,
        changePercent: 1.11,
        volume: 1250000.0,
        timestamp: new Date().toISOString()
      };
      res.json({ success: true, data: ticker });
    }
  } catch (error) {
    logger.error('Error fetching ticker:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/api/risk/status', async (req, res) => {
  try {
    const status = {
      totalExposure: 0.1,
      dailyPnL: 0.05,
      openPositions: 1,
      maxDrawdown: -0.02,
      maxLeverage: 10,
      maxPositionSize: 0.1,
      stopLossPercentage: 0.02,
      maxDailyLoss: 0.05,
      riskLevel: 'LOW'
    };
    
    res.json({ success: true, data: status });
  } catch (error) {
    logger.error('Error fetching risk status:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Error handling middleware
app.use((error, req, res, next) => {
  logger.error('Unhandled error:', error);
  res.status(500).json({
    success: false,
    error: 'Internal server error',
    message: process.env.NODE_ENV === 'development' ? error.message : 'Something went wrong'
  });
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    error: 'Endpoint not found'
  });
});

// Start server
app.listen(PORT, () => {
  logger.info(`Margin Trading Service running on port ${PORT}`);
  logger.info(`Environment: ${process.env.NODE_ENV || 'development'}`);
});

module.exports = app;
