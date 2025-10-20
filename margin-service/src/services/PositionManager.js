class PositionManager {
  constructor(logger) {
    this.logger = logger;
    this.positions = new Map();
    this.positionHistory = [];
  }

  async addPosition(positionData) {
    const positionId = this.generatePositionId();
    const timestamp = new Date().toISOString();
    
    const position = {
      id: positionId,
      ...positionData,
      status: 'OPEN',
      createdAt: timestamp,
      updatedAt: timestamp,
      pnl: 0,
      pnlPercentage: 0
    };
    
    this.positions.set(positionId, position);
    this.logger.info(`Position added: ${positionId}`, position);
    
    return position;
  }

  async updatePosition(positionId, updateData) {
    const position = this.positions.get(positionId);
    if (!position) {
      throw new Error(`Position ${positionId} not found`);
    }
    
    const updatedPosition = {
      ...position,
      ...updateData,
      updatedAt: new Date().toISOString()
    };
    
    this.positions.set(positionId, updatedPosition);
    this.logger.info(`Position updated: ${positionId}`, updateData);
    
    return updatedPosition;
  }

  async closePosition(positionId, closeData = {}) {
    const position = this.positions.get(positionId);
    if (!position) {
      throw new Error(`Position ${positionId} not found`);
    }
    
    const closedPosition = {
      ...position,
      ...closeData,
      status: 'CLOSED',
      closedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    
    // Move to history
    this.positionHistory.push(closedPosition);
    this.positions.delete(positionId);
    
    this.logger.info(`Position closed: ${positionId}`, closeData);
    
    return closedPosition;
  }

  async getPosition(positionId) {
    return this.positions.get(positionId);
  }

  async getPositions(exchange = null) {
    let positions = Array.from(this.positions.values());
    
    if (exchange) {
      positions = positions.filter(pos => pos.exchange === exchange);
    }
    
    return positions;
  }

  async getPositionHistory(exchange = null, limit = 100) {
    let history = this.positionHistory;
    
    if (exchange) {
      history = history.filter(pos => pos.exchange === exchange);
    }
    
    return history.slice(-limit);
  }

  async calculatePnL(positionId, currentPrice) {
    const position = this.positions.get(positionId);
    if (!position) {
      throw new Error(`Position ${positionId} not found`);
    }
    
    const { entryPrice, quantity, side, leverage } = position;
    let pnl = 0;
    
    if (side.toLowerCase() === 'buy' || side.toLowerCase() === 'long') {
      pnl = (currentPrice - entryPrice) * quantity * leverage;
    } else {
      pnl = (entryPrice - currentPrice) * quantity * leverage;
    }
    
    const pnlPercentage = (pnl / (entryPrice * quantity)) * 100;
    
    // Update position with current PnL
    await this.updatePosition(positionId, {
      pnl: pnl,
      pnlPercentage: pnlPercentage,
      currentPrice: currentPrice
    });
    
    return { pnl, pnlPercentage };
  }

  async getPortfolioSummary() {
    const openPositions = Array.from(this.positions.values());
    const totalPnL = openPositions.reduce((sum, pos) => sum + pos.pnl, 0);
    const totalExposure = openPositions.reduce((sum, pos) => sum + (pos.quantity * pos.leverage), 0);
    
    const exchangeBreakdown = {};
    openPositions.forEach(pos => {
      if (!exchangeBreakdown[pos.exchange]) {
        exchangeBreakdown[pos.exchange] = {
          positions: 0,
          pnl: 0,
          exposure: 0
        };
      }
      exchangeBreakdown[pos.exchange].positions += 1;
      exchangeBreakdown[pos.exchange].pnl += pos.pnl;
      exchangeBreakdown[pos.exchange].exposure += pos.quantity * pos.leverage;
    });
    
    return {
      totalPositions: openPositions.length,
      totalPnL: totalPnL,
      totalExposure: totalExposure,
      exchangeBreakdown: exchangeBreakdown,
      averageLeverage: openPositions.length > 0 ? 
        openPositions.reduce((sum, pos) => sum + pos.leverage, 0) / openPositions.length : 0
    };
  }

  async checkStopLoss(positionId, currentPrice) {
    const position = this.positions.get(positionId);
    if (!position || !position.stopLoss) {
      return false;
    }
    
    const { side, stopLoss } = position;
    
    if (side.toLowerCase() === 'buy' || side.toLowerCase() === 'long') {
      return currentPrice <= stopLoss;
    } else {
      return currentPrice >= stopLoss;
    }
  }

  async checkTakeProfit(positionId, currentPrice) {
    const position = this.positions.get(positionId);
    if (!position || !position.takeProfit) {
      return false;
    }
    
    const { side, takeProfit } = position;
    
    if (side.toLowerCase() === 'buy' || side.toLowerCase() === 'long') {
      return currentPrice >= takeProfit;
    } else {
      return currentPrice <= takeProfit;
    }
  }

  generatePositionId() {
    const timestamp = Date.now();
    const random = Math.random().toString(36).substr(2, 9);
    return `pos_${timestamp}_${random}`;
  }

  async getPositionsBySymbol(symbol) {
    const positions = Array.from(this.positions.values());
    return positions.filter(pos => pos.symbol === symbol);
  }

  async getPositionsBySide(side) {
    const positions = Array.from(this.positions.values());
    return positions.filter(pos => pos.side.toLowerCase() === side.toLowerCase());
  }

  async getRiskMetrics() {
    const openPositions = Array.from(this.positions.values());
    
    const metrics = {
      totalPositions: openPositions.length,
      totalExposure: 0,
      totalLeverage: 0,
      longPositions: 0,
      shortPositions: 0,
      averageLeverage: 0,
      maxLeverage: 0,
      positionsAtRisk: 0
    };
    
    if (openPositions.length === 0) {
      return metrics;
    }
    
    openPositions.forEach(pos => {
      metrics.totalExposure += pos.quantity * pos.leverage;
      metrics.totalLeverage += pos.leverage;
      metrics.maxLeverage = Math.max(metrics.maxLeverage, pos.leverage);
      
      if (pos.side.toLowerCase() === 'buy' || pos.side.toLowerCase() === 'long') {
        metrics.longPositions++;
      } else {
        metrics.shortPositions++;
      }
      
      // Check if position is at risk (negative PnL > 5%)
      if (pos.pnlPercentage < -5) {
        metrics.positionsAtRisk++;
      }
    });
    
    metrics.averageLeverage = metrics.totalLeverage / openPositions.length;
    
    return metrics;
  }
}

module.exports = PositionManager;
