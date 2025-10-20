class MarginRiskManager {
  constructor(logger) {
    this.logger = logger;
    this.maxLeverage = 10; // Default max leverage
    this.maxPositionSize = 0.1; // Max 10% of portfolio per position
    this.stopLossPercentage = 0.02; // 2% stop loss
    this.maxDailyLoss = 0.05; // Max 5% daily loss
    this.riskMetrics = {
      totalExposure: 0,
      dailyPnL: 0,
      openPositions: 0,
      maxDrawdown: 0
    };
  }

  async validateLeverage(leverage) {
    if (leverage > this.maxLeverage) {
      return {
        valid: false,
        reason: `Leverage ${leverage}x exceeds maximum allowed leverage of ${this.maxLeverage}x`
      };
    }

    if (leverage < 1) {
      return {
        valid: false,
        reason: 'Leverage must be at least 1x'
      };
    }

    return { valid: true };
  }

  async validatePosition(positionData) {
    const { exchange, symbol, quantity, leverage, side } = positionData;
    
    // Check leverage
    const leverageCheck = await this.validateLeverage(leverage);
    if (!leverageCheck.valid) {
      return leverageCheck;
    }

    // Check position size
    const positionValue = quantity * leverage;
    if (positionValue > this.maxPositionSize) {
      return {
        valid: false,
        reason: `Position size ${positionValue} exceeds maximum allowed position size of ${this.maxPositionSize}`
      };
    }

    // Check daily loss limit
    if (this.riskMetrics.dailyPnL < -this.maxDailyLoss) {
      return {
        valid: false,
        reason: `Daily loss limit of ${this.maxDailyLoss * 100}% has been reached`
      };
    }

    // Check total exposure
    const newExposure = this.riskMetrics.totalExposure + positionValue;
    if (newExposure > 1.0) { // Max 100% portfolio exposure
      return {
        valid: false,
        reason: 'Total portfolio exposure would exceed 100%'
      };
    }

    return { valid: true };
  }

  calculatePositionSize(balance, leverage, riskPercentage = 0.02) {
    // Calculate position size based on risk management
    const riskAmount = balance * riskPercentage;
    const stopLossDistance = 0.02; // 2% stop loss
    const positionSize = riskAmount / stopLossDistance;
    
    // Apply leverage
    const leveragedSize = positionSize * leverage;
    
    // Ensure it doesn't exceed max position size
    const maxSize = balance * this.maxPositionSize;
    return Math.min(leveragedSize, maxSize);
  }

  calculateStopLoss(entryPrice, side, percentage = 0.02) {
    if (side.toLowerCase() === 'buy' || side.toLowerCase() === 'long') {
      return entryPrice * (1 - percentage);
    } else {
      return entryPrice * (1 + percentage);
    }
  }

  calculateTakeProfit(entryPrice, side, riskRewardRatio = 2) {
    const stopLossDistance = Math.abs(entryPrice * 0.02);
    const takeProfitDistance = stopLossDistance * riskRewardRatio;
    
    if (side.toLowerCase() === 'buy' || side.toLowerCase() === 'long') {
      return entryPrice + takeProfitDistance;
    } else {
      return entryPrice - takeProfitDistance;
    }
  }

  updateRiskMetrics(positionData) {
    const { quantity, leverage, side } = positionData;
    const positionValue = quantity * leverage;
    
    // Update total exposure
    this.riskMetrics.totalExposure += positionValue;
    
    // Update open positions count
    this.riskMetrics.openPositions += 1;
    
    this.logger.info('Risk metrics updated:', this.riskMetrics);
  }

  async getRiskStatus() {
    return {
      ...this.riskMetrics,
      maxLeverage: this.maxLeverage,
      maxPositionSize: this.maxPositionSize,
      stopLossPercentage: this.stopLossPercentage,
      maxDailyLoss: this.maxDailyLoss,
      riskLevel: this.calculateRiskLevel()
    };
  }

  calculateRiskLevel() {
    const exposureRatio = this.riskMetrics.totalExposure;
    const dailyLossRatio = Math.abs(this.riskMetrics.dailyPnL);
    
    if (exposureRatio > 0.8 || dailyLossRatio > this.maxDailyLoss * 0.8) {
      return 'HIGH';
    } else if (exposureRatio > 0.5 || dailyLossRatio > this.maxDailyLoss * 0.5) {
      return 'MEDIUM';
    } else {
      return 'LOW';
    }
  }

  async checkMarginCall(accountBalance, positionValue, leverage) {
    const marginRequired = positionValue / leverage;
    const marginRatio = accountBalance / marginRequired;
    
    if (marginRatio < 1.1) { // 10% buffer
      return {
        marginCall: true,
        marginRatio: marginRatio,
        requiredMargin: marginRequired,
        availableMargin: accountBalance
      };
    }
    
    return {
      marginCall: false,
      marginRatio: marginRatio,
      requiredMargin: marginRequired,
      availableMargin: accountBalance
    };
  }

  async calculateOptimalLeverage(accountBalance, positionSize, maxRisk = 0.02) {
    const riskAmount = accountBalance * maxRisk;
    const stopLossDistance = positionSize * 0.02; // 2% stop loss
    const optimalLeverage = Math.floor(riskAmount / stopLossDistance);
    
    return Math.min(optimalLeverage, this.maxLeverage);
  }

  resetDailyMetrics() {
    this.riskMetrics.dailyPnL = 0;
    this.logger.info('Daily risk metrics reset');
  }

  updatePnL(pnl) {
    this.riskMetrics.dailyPnL += pnl;
    
    // Update max drawdown
    if (this.riskMetrics.dailyPnL < this.riskMetrics.maxDrawdown) {
      this.riskMetrics.maxDrawdown = this.riskMetrics.dailyPnL;
    }
  }

  closePosition(positionValue) {
    this.riskMetrics.totalExposure -= positionValue;
    this.riskMetrics.openPositions -= 1;
    
    if (this.riskMetrics.openPositions < 0) {
      this.riskMetrics.openPositions = 0;
    }
    
    this.logger.info('Position closed, risk metrics updated:', this.riskMetrics);
  }
}

module.exports = MarginRiskManager;
