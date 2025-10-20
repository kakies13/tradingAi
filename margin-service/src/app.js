const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const winston = require('winston');
require('dotenv').config();

// Import exchange SDKs
const { BybitApi } = require('bybit-api');
const { OkxApi } = require('okx-api');
const { GateioApi } = require('gateio-api');
const { BitgetApi } = require('bitget-api');
const { KucoinApi } = require('kucoin-api');
const { CoinbaseApi } = require('coinbase-api');
const { BitmartApi } = require('bitmart-api');

// Import services
const MarginRiskManager = require('./src/services/MarginRiskManager');
const ExchangeManager = require('./src/services/ExchangeManager');
const PositionManager = require('./src/services/PositionManager');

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

// Initialize services
const exchangeManager = new ExchangeManager(logger);
const riskManager = new MarginRiskManager(logger);
const positionManager = new PositionManager(logger);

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
    const exchanges = await exchangeManager.getAvailableExchanges();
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
    
    const result = await exchangeManager.connectExchange(exchange, {
      apiKey,
      apiSecret,
      testnet
    });
    
    res.json({ success: true, data: result });
  } catch (error) {
    logger.error('Error connecting exchange:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Margin trading endpoints
app.post('/api/margin/set-leverage', async (req, res) => {
  try {
    const { exchange, symbol, leverage, marginMode = 'isolated' } = req.body;
    
    // Risk check
    const riskCheck = await riskManager.validateLeverage(leverage);
    if (!riskCheck.valid) {
      return res.status(400).json({ 
        success: false, 
        error: riskCheck.reason 
      });
    }
    
    const result = await exchangeManager.setLeverage(exchange, {
      symbol,
      leverage,
      marginMode
    });
    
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
    
    // Risk management
    const riskCheck = await riskManager.validatePosition({
      exchange,
      symbol,
      quantity,
      leverage,
      side
    });
    
    if (!riskCheck.valid) {
      return res.status(400).json({ 
        success: false, 
        error: riskCheck.reason 
      });
    }
    
    const result = await exchangeManager.openPosition(exchange, {
      symbol,
      side,
      quantity,
      leverage,
      stopLoss,
      takeProfit,
      marginMode
    });
    
    // Track position
    await positionManager.addPosition({
      exchange,
      symbol,
      side,
      quantity,
      leverage,
      entryPrice: result.price,
      stopLoss,
      takeProfit
    });
    
    res.json({ success: true, data: result });
  } catch (error) {
    logger.error('Error opening position:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/api/margin/positions', async (req, res) => {
  try {
    const { exchange } = req.query;
    const positions = await positionManager.getPositions(exchange);
    res.json({ success: true, data: positions });
  } catch (error) {
    logger.error('Error fetching positions:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post('/api/margin/close-position', async (req, res) => {
  try {
    const { exchange, symbol, positionId } = req.body;
    
    const result = await exchangeManager.closePosition(exchange, {
      symbol,
      positionId
    });
    
    // Update position status
    await positionManager.closePosition(positionId);
    
    res.json({ success: true, data: result });
  } catch (error) {
    logger.error('Error closing position:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Account balance endpoints
app.get('/api/account/balance', async (req, res) => {
  try {
    const { exchange } = req.query;
    const balance = await exchangeManager.getAccountBalance(exchange);
    res.json({ success: true, data: balance });
  } catch (error) {
    logger.error('Error fetching balance:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Market data endpoints
app.get('/api/market/ticker', async (req, res) => {
  try {
    const { exchange, symbol } = req.query;
    const ticker = await exchangeManager.getTicker(exchange, symbol);
    res.json({ success: true, data: ticker });
  } catch (error) {
    logger.error('Error fetching ticker:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Risk management endpoints
app.get('/api/risk/status', async (req, res) => {
  try {
    const status = await riskManager.getRiskStatus();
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
