const { BybitApi } = require('bybit-api');
const { OkxApi } = require('okx-api');
const { GateioApi } = require('gateio-api');
const { BitgetApi } = require('bitget-api');
const { KucoinApi } = require('kucoin-api');
const { CoinbaseApi } = require('coinbase-api');
const { BitmartApi } = require('bitmart-api');

class ExchangeManager {
  constructor(logger) {
    this.logger = logger;
    this.exchanges = new Map();
    this.initializeExchanges();
  }

  initializeExchanges() {
    // Exchange configurations
    this.exchangeConfigs = {
      bybit: {
        name: 'Bybit',
        supportsMargin: true,
        maxLeverage: 100,
        features: ['futures', 'spot', 'margin', 'options']
      },
      okx: {
        name: 'OKX',
        supportsMargin: true,
        maxLeverage: 125,
        features: ['futures', 'spot', 'margin', 'options', 'perpetual']
      },
      gateio: {
        name: 'Gate.io',
        supportsMargin: true,
        maxLeverage: 10,
        features: ['futures', 'spot', 'margin']
      },
      bitget: {
        name: 'Bitget',
        supportsMargin: true,
        maxLeverage: 125,
        features: ['futures', 'spot', 'margin']
      },
      kucoin: {
        name: 'KuCoin',
        supportsMargin: true,
        maxLeverage: 20,
        features: ['futures', 'spot', 'margin']
      },
      coinbase: {
        name: 'Coinbase',
        supportsMargin: false,
        maxLeverage: 1,
        features: ['spot']
      },
      bitmart: {
        name: 'BitMart',
        supportsMargin: false,
        maxLeverage: 1,
        features: ['spot']
      }
    };
  }

  async connectExchange(exchangeName, credentials) {
    try {
      const { apiKey, apiSecret, testnet = true } = credentials;
      
      let exchangeClient;
      
      switch (exchangeName.toLowerCase()) {
        case 'bybit':
          exchangeClient = new BybitApi({
            key: apiKey,
            secret: apiSecret,
            testnet: testnet,
            baseURL: testnet ? 'https://api-testnet.bybit.com' : 'https://api.bybit.com'
          });
          break;
          
        case 'okx':
          exchangeClient = new OkxApi({
            apiKey: apiKey,
            apiSecret: apiSecret,
            passphrase: credentials.passphrase || '',
            sandbox: testnet
          });
          break;
          
        case 'gateio':
          exchangeClient = new GateioApi({
            apiKey: apiKey,
            apiSecret: apiSecret,
            sandbox: testnet
          });
          break;
          
        case 'bitget':
          exchangeClient = new BitgetApi({
            apiKey: apiKey,
            apiSecret: apiSecret,
            passphrase: credentials.passphrase || '',
            sandbox: testnet
          });
          break;
          
        case 'kucoin':
          exchangeClient = new KucoinApi({
            apiKey: apiKey,
            apiSecret: apiSecret,
            passphrase: credentials.passphrase || '',
            sandbox: testnet
          });
          break;
          
        case 'coinbase':
          exchangeClient = new CoinbaseApi({
            apiKey: apiKey,
            apiSecret: apiSecret,
            sandbox: testnet
          });
          break;
          
        case 'bitmart':
          exchangeClient = new BitmartApi({
            apiKey: apiKey,
            apiSecret: apiSecret,
            sandbox: testnet
          });
          break;
          
        default:
          throw new Error(`Unsupported exchange: ${exchangeName}`);
      }

      // Test connection
      await this.testConnection(exchangeClient, exchangeName);
      
      // Store exchange client
      this.exchanges.set(exchangeName.toLowerCase(), {
        client: exchangeClient,
        config: this.exchangeConfigs[exchangeName.toLowerCase()],
        connected: true,
        connectedAt: new Date()
      });

      this.logger.info(`Successfully connected to ${exchangeName}`);
      
      return {
        exchange: exchangeName,
        connected: true,
        features: this.exchangeConfigs[exchangeName.toLowerCase()].features,
        maxLeverage: this.exchangeConfigs[exchangeName.toLowerCase()].maxLeverage
      };
      
    } catch (error) {
      this.logger.error(`Failed to connect to ${exchangeName}:`, error);
      throw new Error(`Connection failed: ${error.message}`);
    }
  }

  async testConnection(exchangeClient, exchangeName) {
    try {
      switch (exchangeName.toLowerCase()) {
        case 'bybit':
          await exchangeClient.getServerTime();
          break;
        case 'okx':
          await exchangeClient.getSystemTime();
          break;
        case 'gateio':
          await exchangeClient.getServerTime();
          break;
        case 'bitget':
          await exchangeClient.getServerTime();
          break;
        case 'kucoin':
          await exchangeClient.getServerTime();
          break;
        case 'coinbase':
          await exchangeClient.getServerTime();
          break;
        case 'bitmart':
          await exchangeClient.getServerTime();
          break;
      }
    } catch (error) {
      throw new Error(`Connection test failed: ${error.message}`);
    }
  }

  async getAvailableExchanges() {
    return Object.entries(this.exchangeConfigs).map(([key, config]) => ({
      id: key,
      name: config.name,
      supportsMargin: config.supportsMargin,
      maxLeverage: config.maxLeverage,
      features: config.features,
      connected: this.exchanges.has(key)
    }));
  }

  async setLeverage(exchangeName, params) {
    const exchange = this.exchanges.get(exchangeName.toLowerCase());
    if (!exchange) {
      throw new Error(`Exchange ${exchangeName} not connected`);
    }

    const { symbol, leverage, marginMode = 'isolated' } = params;
    
    try {
      switch (exchangeName.toLowerCase()) {
        case 'bybit':
          return await exchange.client.setLeverage({
            symbol: symbol,
            buyLeverage: leverage.toString(),
            sellLeverage: leverage.toString()
          });
          
        case 'okx':
          return await exchange.client.setLeverage({
            instId: symbol,
            lever: leverage.toString(),
            mgnMode: marginMode
          });
          
        case 'gateio':
          return await exchange.client.setLeverage({
            contract: symbol,
            leverage: leverage.toString(),
            cross_leverage_limit: marginMode === 'cross' ? '1' : '0'
          });
          
        case 'bitget':
          return await exchange.client.setLeverage({
            symbol: symbol,
            marginCoin: 'USDT',
            leverage: leverage.toString()
          });
          
        case 'kucoin':
          return await exchange.client.setLeverage({
            symbol: symbol,
            leverage: leverage.toString()
          });
          
        default:
          throw new Error(`Leverage setting not supported for ${exchangeName}`);
      }
    } catch (error) {
      this.logger.error(`Error setting leverage for ${exchangeName}:`, error);
      throw error;
    }
  }

  async openPosition(exchangeName, params) {
    const exchange = this.exchanges.get(exchangeName.toLowerCase());
    if (!exchange) {
      throw new Error(`Exchange ${exchangeName} not connected`);
    }

    const { 
      symbol, 
      side, 
      quantity, 
      leverage = 1,
      stopLoss,
      takeProfit,
      marginMode = 'isolated'
    } = params;
    
    try {
      switch (exchangeName.toLowerCase()) {
        case 'bybit':
          const bybitOrder = await exchange.client.submitOrder({
            symbol: symbol,
            side: side.toUpperCase(),
            orderType: 'Market',
            qty: quantity.toString(),
            timeInForce: 'IOC'
          });
          
          return {
            orderId: bybitOrder.orderId,
            symbol: symbol,
            side: side,
            quantity: quantity,
            price: bybitOrder.avgPrice || bybitOrder.price,
            status: bybitOrder.orderStatus,
            exchange: 'bybit'
          };
          
        case 'okx':
          const okxOrder = await exchange.client.placeOrder({
            instId: symbol,
            tdMode: marginMode,
            side: side.toLowerCase(),
            ordType: 'market',
            sz: quantity.toString()
          });
          
          return {
            orderId: okxOrder.ordId,
            symbol: symbol,
            side: side,
            quantity: quantity,
            price: okxOrder.avgPx || okxOrder.px,
            status: okxOrder.state,
            exchange: 'okx'
          };
          
        default:
          throw new Error(`Position opening not supported for ${exchangeName}`);
      }
    } catch (error) {
      this.logger.error(`Error opening position for ${exchangeName}:`, error);
      throw error;
    }
  }

  async closePosition(exchangeName, params) {
    const exchange = this.exchanges.get(exchangeName.toLowerCase());
    if (!exchange) {
      throw new Error(`Exchange ${exchangeName} not connected`);
    }

    const { symbol, positionId } = params;
    
    try {
      switch (exchangeName.toLowerCase()) {
        case 'bybit':
          return await exchange.client.submitOrder({
            symbol: symbol,
            side: 'Sell', // Close position
            orderType: 'Market',
            qty: '0', // Close all
            timeInForce: 'IOC'
          });
          
        case 'okx':
          return await exchange.client.closePosition({
            instId: symbol,
            mgnMode: 'cross'
          });
          
        default:
          throw new Error(`Position closing not supported for ${exchangeName}`);
      }
    } catch (error) {
      this.logger.error(`Error closing position for ${exchangeName}:`, error);
      throw error;
    }
  }

  async getAccountBalance(exchangeName) {
    const exchange = this.exchanges.get(exchangeName.toLowerCase());
    if (!exchange) {
      throw new Error(`Exchange ${exchangeName} not connected`);
    }

    try {
      switch (exchangeName.toLowerCase()) {
        case 'bybit':
          const bybitBalance = await exchange.client.getWalletBalance({
            accountType: 'UNIFIED'
          });
          return bybitBalance;
          
        case 'okx':
          const okxBalance = await exchange.client.getAccountBalance({
            ccy: 'USDT'
          });
          return okxBalance;
          
        default:
          throw new Error(`Balance fetching not supported for ${exchangeName}`);
      }
    } catch (error) {
      this.logger.error(`Error fetching balance for ${exchangeName}:`, error);
      throw error;
    }
  }

  async getTicker(exchangeName, symbol) {
    const exchange = this.exchanges.get(exchangeName.toLowerCase());
    if (!exchange) {
      throw new Error(`Exchange ${exchangeName} not connected`);
    }

    try {
      switch (exchangeName.toLowerCase()) {
        case 'bybit':
          return await exchange.client.getTickers({
            symbol: symbol
          });
          
        case 'okx':
          return await exchange.client.getTicker({
            instId: symbol
          });
          
        default:
          throw new Error(`Ticker fetching not supported for ${exchangeName}`);
      }
    } catch (error) {
      this.logger.error(`Error fetching ticker for ${exchangeName}:`, error);
      throw error;
    }
  }
}

module.exports = ExchangeManager;
