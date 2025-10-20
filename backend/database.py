import sqlite3
import json
from datetime import datetime
from typing import Dict, List, Optional, Any
import logging

logger = logging.getLogger(__name__)

class DatabaseManager:
    def __init__(self, db_path: str = "trading_bot.db"):
        self.db_path = db_path
        self.init_database()
    
    def init_database(self):
        """Initialize database tables"""
        try:
            conn = sqlite3.connect(self.db_path)
            cursor = conn.cursor()
            
            # Create signals table
            cursor.execute('''
                CREATE TABLE IF NOT EXISTS signals (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
                    symbol TEXT NOT NULL,
                    signal_name TEXT NOT NULL,
                    signal_value REAL NOT NULL,
                    signal_text TEXT,
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
                )
            ''')
            
            # Create market_data table
            cursor.execute('''
                CREATE TABLE IF NOT EXISTS market_data (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
                    symbol TEXT NOT NULL,
                    open_price REAL,
                    high_price REAL,
                    low_price REAL,
                    close_price REAL,
                    volume REAL,
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
                )
            ''')
            
            # Create portfolio table
            cursor.execute('''
                CREATE TABLE IF NOT EXISTS portfolio (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
                    asset TEXT NOT NULL,
                    free_balance REAL NOT NULL,
                    locked_balance REAL NOT NULL,
                    total_balance REAL NOT NULL,
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
                )
            ''')
            
            # Create trades table
            cursor.execute('''
                CREATE TABLE IF NOT EXISTS trades (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
                    symbol TEXT NOT NULL,
                    side TEXT NOT NULL,
                    quantity REAL NOT NULL,
                    price REAL NOT NULL,
                    status TEXT DEFAULT 'pending',
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
                )
            ''')
            
            # Create bot_logs table
            cursor.execute('''
                CREATE TABLE IF NOT EXISTS bot_logs (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
                    level TEXT NOT NULL,
                    message TEXT NOT NULL,
                    module TEXT,
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
                )
            ''')
            
            conn.commit()
            conn.close()
            logger.info("Database initialized successfully")
            
        except Exception as e:
            logger.error(f"Error initializing database: {e}")
    
    def save_signal(self, symbol: str, signal_name: str, signal_value: float, signal_text: str = None):
        """Save trading signal to database"""
        try:
            conn = sqlite3.connect(self.db_path)
            cursor = conn.cursor()
            
            cursor.execute('''
                INSERT INTO signals (symbol, signal_name, signal_value, signal_text)
                VALUES (?, ?, ?, ?)
            ''', (symbol, signal_name, signal_value, signal_text))
            
            conn.commit()
            conn.close()
            logger.debug(f"Signal saved: {signal_name} = {signal_value}")
            
        except Exception as e:
            logger.error(f"Error saving signal: {e}")
    
    def save_market_data(self, symbol: str, market_data: Dict[str, Any]):
        """Save market data to database"""
        try:
            conn = sqlite3.connect(self.db_path)
            cursor = conn.cursor()
            
            cursor.execute('''
                INSERT INTO market_data (symbol, open_price, high_price, low_price, close_price, volume)
                VALUES (?, ?, ?, ?, ?, ?)
            ''', (
                symbol,
                market_data.get('open'),
                market_data.get('high'),
                market_data.get('low'),
                market_data.get('close'),
                market_data.get('volume')
            ))
            
            conn.commit()
            conn.close()
            logger.debug(f"Market data saved for {symbol}")
            
        except Exception as e:
            logger.error(f"Error saving market data: {e}")
    
    def save_portfolio(self, portfolio_data: List[Dict[str, Any]]):
        """Save portfolio data to database"""
        try:
            conn = sqlite3.connect(self.db_path)
            cursor = conn.cursor()
            
            for balance in portfolio_data:
                cursor.execute('''
                    INSERT INTO portfolio (asset, free_balance, locked_balance, total_balance)
                    VALUES (?, ?, ?, ?)
                ''', (
                    balance['asset'],
                    balance['free'],
                    balance['locked'],
                    balance['total']
                ))
            
            conn.commit()
            conn.close()
            logger.debug("Portfolio data saved")
            
        except Exception as e:
            logger.error(f"Error saving portfolio: {e}")
    
    def save_trade(self, symbol: str, side: str, quantity: float, price: float, status: str = 'pending'):
        """Save trade to database"""
        try:
            conn = sqlite3.connect(self.db_path)
            cursor = conn.cursor()
            
            cursor.execute('''
                INSERT INTO trades (symbol, side, quantity, price, status)
                VALUES (?, ?, ?, ?, ?)
            ''', (symbol, side, quantity, price, status))
            
            conn.commit()
            conn.close()
            logger.info(f"Trade saved: {side} {quantity} {symbol} at {price}")
            
        except Exception as e:
            logger.error(f"Error saving trade: {e}")
    
    def save_log(self, level: str, message: str, module: str = None):
        """Save log entry to database"""
        try:
            conn = sqlite3.connect(self.db_path)
            cursor = conn.cursor()
            
            cursor.execute('''
                INSERT INTO bot_logs (level, message, module)
                VALUES (?, ?, ?)
            ''', (level, message, module))
            
            conn.commit()
            conn.close()
            
        except Exception as e:
            logger.error(f"Error saving log: {e}")
    
    def get_signals(self, limit: int = 100, symbol: str = None) -> List[Dict[str, Any]]:
        """Get recent signals from database"""
        try:
            conn = sqlite3.connect(self.db_path)
            cursor = conn.cursor()
            
            if symbol:
                cursor.execute('''
                    SELECT * FROM signals 
                    WHERE symbol = ? 
                    ORDER BY created_at DESC 
                    LIMIT ?
                ''', (symbol, limit))
            else:
                cursor.execute('''
                    SELECT * FROM signals 
                    ORDER BY created_at DESC 
                    LIMIT ?
                ''', (limit,))
            
            columns = [description[0] for description in cursor.description]
            results = [dict(zip(columns, row)) for row in cursor.fetchall()]
            
            conn.close()
            return results
            
        except Exception as e:
            logger.error(f"Error getting signals: {e}")
            return []
    
    def get_market_data(self, limit: int = 100, symbol: str = None) -> List[Dict[str, Any]]:
        """Get recent market data from database"""
        try:
            conn = sqlite3.connect(self.db_path)
            cursor = conn.cursor()
            
            if symbol:
                cursor.execute('''
                    SELECT * FROM market_data 
                    WHERE symbol = ? 
                    ORDER BY created_at DESC 
                    LIMIT ?
                ''', (symbol, limit))
            else:
                cursor.execute('''
                    SELECT * FROM market_data 
                    ORDER BY created_at DESC 
                    LIMIT ?
                ''', (limit,))
            
            columns = [description[0] for description in cursor.description]
            results = [dict(zip(columns, row)) for row in cursor.fetchall()]
            
            conn.close()
            return results
            
        except Exception as e:
            logger.error(f"Error getting market data: {e}")
            return []
    
    def get_portfolio(self, limit: int = 50) -> List[Dict[str, Any]]:
        """Get recent portfolio data from database"""
        try:
            conn = sqlite3.connect(self.db_path)
            cursor = conn.cursor()
            
            cursor.execute('''
                SELECT * FROM portfolio 
                ORDER BY created_at DESC 
                LIMIT ?
            ''', (limit,))
            
            columns = [description[0] for description in cursor.description]
            results = [dict(zip(columns, row)) for row in cursor.fetchall()]
            
            conn.close()
            return results
            
        except Exception as e:
            logger.error(f"Error getting portfolio: {e}")
            return []
    
    def get_trades(self, limit: int = 100, symbol: str = None) -> List[Dict[str, Any]]:
        """Get recent trades from database"""
        try:
            conn = sqlite3.connect(self.db_path)
            cursor = conn.cursor()
            
            if symbol:
                cursor.execute('''
                    SELECT * FROM trades 
                    WHERE symbol = ? 
                    ORDER BY created_at DESC 
                    LIMIT ?
                ''', (symbol, limit))
            else:
                cursor.execute('''
                    SELECT * FROM trades 
                    ORDER BY created_at DESC 
                    LIMIT ?
                ''', (limit,))
            
            columns = [description[0] for description in cursor.description]
            results = [dict(zip(columns, row)) for row in cursor.fetchall()]
            
            conn.close()
            return results
            
        except Exception as e:
            logger.error(f"Error getting trades: {e}")
            return []
    
    def get_logs(self, limit: int = 1000, level: str = None) -> List[Dict[str, Any]]:
        """Get recent logs from database"""
        try:
            conn = sqlite3.connect(self.db_path)
            cursor = conn.cursor()
            
            if level:
                cursor.execute('''
                    SELECT * FROM bot_logs 
                    WHERE level = ? 
                    ORDER BY created_at DESC 
                    LIMIT ?
                ''', (level, limit))
            else:
                cursor.execute('''
                    SELECT * FROM bot_logs 
                    ORDER BY created_at DESC 
                    LIMIT ?
                ''', (limit,))
            
            columns = [description[0] for description in cursor.description]
            results = [dict(zip(columns, row)) for row in cursor.fetchall()]
            
            conn.close()
            return results
            
        except Exception as e:
            logger.error(f"Error getting logs: {e}")
            return []
    
    def cleanup_old_data(self, days: int = 30):
        """Clean up old data from database"""
        try:
            conn = sqlite3.connect(self.db_path)
            cursor = conn.cursor()
            
            # Delete old signals
            cursor.execute('''
                DELETE FROM signals 
                WHERE created_at < datetime('now', '-{} days')
            '''.format(days))
            
            # Delete old market data
            cursor.execute('''
                DELETE FROM market_data 
                WHERE created_at < datetime('now', '-{} days')
            '''.format(days))
            
            # Delete old portfolio data
            cursor.execute('''
                DELETE FROM portfolio 
                WHERE created_at < datetime('now', '-{} days')
            '''.format(days))
            
            # Delete old logs (keep more logs)
            cursor.execute('''
                DELETE FROM bot_logs 
                WHERE created_at < datetime('now', '-{} days')
            '''.format(days * 2))
            
            conn.commit()
            conn.close()
            logger.info(f"Cleaned up data older than {days} days")
            
        except Exception as e:
            logger.error(f"Error cleaning up old data: {e}")

# Global database manager instance
db_manager = DatabaseManager()
