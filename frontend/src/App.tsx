import React, { useState, useEffect } from 'react';
import {
  Box,
  Container,
  Typography,
  Card,
  CardContent,
  Grid,
  Paper,
  Tabs,
  Tab,
  Chip,
  Button,
  CircularProgress,
  Alert,
  AppBar,
  Toolbar,
  Avatar,
  Stack
} from '@mui/material';
import {
  TrendingUp,
  TrendingDown,
  SignalCellularAlt,
  CheckCircle,
  Home,
  Dashboard,
  PlayArrow
} from '@mui/icons-material';
import Homepage from './components/Homepage';

// 20 Güvenli Coin Listesi
const popularCoins = [
  { symbol: 'BTCUSDT', name: 'Bitcoin', color: '#f7931a' },
  { symbol: 'ETHUSDT', name: 'Ethereum', color: '#627eea' },
  { symbol: 'BNBUSDT', name: 'BNB', color: '#f3ba2f' },
  { symbol: 'ADAUSDT', name: 'Cardano', color: '#0033ad' },
  { symbol: 'SOLUSDT', name: 'Solana', color: '#9945ff' },
  { symbol: 'XRPUSDT', name: 'XRP', color: '#23292f' },
  { symbol: 'DOTUSDT', name: 'Polkadot', color: '#e6007a' },
  { symbol: 'AVAXUSDT', name: 'Avalanche', color: '#e84142' },
  { symbol: 'MATICUSDT', name: 'Polygon', color: '#8247e5' },
  { symbol: 'LTCUSDT', name: 'Litecoin', color: '#bfbbbb' },
  { symbol: 'UNIUSDT', name: 'Uniswap', color: '#ff007a' },
  { symbol: 'LINKUSDT', name: 'Chainlink', color: '#2a5ada' },
  { symbol: 'ATOMUSDT', name: 'Cosmos', color: '#2e3148' },
  { symbol: 'FILUSDT', name: 'Filecoin', color: '#0090ff' },
  { symbol: 'XLMUSDT', name: 'Stellar', color: '#7d00ff' },
  { symbol: 'VETUSDT', name: 'VeChain', color: '#15bdff' },
  { symbol: 'ICPUSDT', name: 'Internet Computer', color: '#29b4ff' },
  { symbol: 'AAVEUSDT', name: 'Aave', color: '#b6509e' },
  { symbol: 'MKRUSDT', name: 'Maker', color: '#1aab9b' },
  { symbol: 'CRVUSDT', name: 'Curve', color: '#40649f' }
];

interface SignalData {
  action: string;
  value: number;
  message: string;
  position: string;
  entry_price?: number;
  current_price: number;
  exit_suggestion?: string;
}

interface Position {
  bought: boolean;
  entry_price: number;
  pnl: number;
}

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState(0);
  const [signals, setSignals] = useState<Record<string, SignalData>>({});
  const [positions, setPositions] = useState<Record<string, Position>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showHomepage, setShowHomepage] = useState(true);

  // Local storage'dan pozisyonları yükle
  useEffect(() => {
    const savedPositions = localStorage.getItem('tradingPositions');
    if (savedPositions) {
      setPositions(JSON.parse(savedPositions));
    }
  }, []);

  // Pozisyonları local storage'a kaydet
  useEffect(() => {
    localStorage.setItem('tradingPositions', JSON.stringify(positions));
  }, [positions]);

  // Sinyalleri çek
  const fetchSignals = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch('http://localhost:5000/api/signals');
      if (!response.ok) {
        throw new Error('Sinyaller yüklenemedi');
      }
      const data = await response.json();
      setSignals(data.signals || {});
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Bilinmeyen hata');
    } finally {
      setLoading(false);
    }
  };

  // Otomatik sinyal güncelleme
  useEffect(() => {
    fetchSignals();
    const interval = setInterval(fetchSignals, 30000); // 30 saniyede bir güncelle
    return () => clearInterval(interval);
  }, []);

  // Pozisyon güncelleme
  const updatePosition = (symbol: string, bought: boolean) => {
    const signalData = signals[symbol];
    if (!signalData) return;

    const entryPrice = signalData.current_price;
    const currentPrice = signalData.current_price;
    const pnl = bought ? ((currentPrice - entryPrice) / entryPrice) * 100 : 0;

    setPositions(prev => ({
      ...prev,
      [symbol]: {
        bought,
        entry_price: entryPrice,
        pnl
      }
    }));
  };

  // Fiyat formatı
  const formatPrice = (price: number): string => {
    if (price >= 1) {
      return price.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    } else {
      return price.toFixed(6);
    }
  };

  // Coin adını al
  const getCoinName = (symbol: string): string => {
    const coin = popularCoins.find(c => c.symbol === symbol);
    return coin ? coin.name : symbol;
  };

  // Coin rengini al
  const getCoinColor = (symbol: string): string => {
    const coin = popularCoins.find(c => c.symbol === symbol);
    return coin ? coin.color : '#666';
  };

  // Sinyal rengini al
  const getSignalColor = (action: string): 'success' | 'error' | 'default' => {
    switch (action) {
      case 'BUY': return 'success';
      case 'SELL': return 'error';
      default: return 'default';
    }
  };

  // Homepage gösterimi
  if (showHomepage) {
    return <Homepage onLaunchDashboard={() => setShowHomepage(false)} />;
  }

  return (
    <Box sx={{ 
      backgroundColor: '#0a0a0a', 
      minHeight: '100vh',
      color: 'white'
    }}>
      {/* Modern AppBar */}
      <AppBar 
        position="static" 
        sx={{ 
          background: 'rgba(255,255,255,0.05)',
          backdropFilter: 'blur(10px)',
          borderBottom: '1px solid rgba(255,255,255,0.1)',
          boxShadow: 'none'
        }}
      >
        <Toolbar sx={{ justifyContent: 'space-between' }}>
          <Box sx={{ display: 'flex', alignItems: 'center' }}>
            <Avatar sx={{ 
              background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
              mr: 2,
              width: 40,
              height: 40
            }}>
              <Dashboard />
            </Avatar>
            <Typography variant="h6" sx={{ fontWeight: 'bold' }}>
              🚀 Trading Bot
            </Typography>
          </Box>
          <Stack direction="row" spacing={2}>
            <Button
              startIcon={<Home />}
              onClick={() => setShowHomepage(true)}
              sx={{ 
                color: 'white',
                '&:hover': {
                  backgroundColor: 'rgba(255,255,255,0.1)'
                }
              }}
            >
              Home
            </Button>
            <Button
              startIcon={<PlayArrow />}
              onClick={fetchSignals}
              disabled={loading}
              sx={{ 
                color: 'white',
                '&:hover': {
                  backgroundColor: 'rgba(255,255,255,0.1)'
                }
              }}
            >
              {loading ? <CircularProgress size={20} /> : 'Refresh'}
            </Button>
          </Stack>
        </Toolbar>
      </AppBar>

      <Container maxWidth="xl" sx={{ py: 3 }}>
        {/* Header */}
        <Card sx={{ 
          mb: 3, 
          background: 'rgba(255,255,255,0.05)',
          backdropFilter: 'blur(10px)',
          border: '1px solid rgba(255,255,255,0.1)',
          borderRadius: '20px',
          color: 'white' 
        }}>
          <CardContent>
            <Typography variant="h4" component="h1" gutterBottom sx={{ fontWeight: 'bold' }}>
              📊 Trading Dashboard
            </Typography>
            <Typography variant="h6" sx={{ opacity: 0.9 }}>
              Real-Time Data Signal System - Binance API Connection
            </Typography>
            <Typography variant="body2" sx={{ opacity: 0.8, mt: 1 }}>
              Live prices and Short/Long signals for 20 secure cryptocurrencies
            </Typography>
          </CardContent>
        </Card>

        {/* Error Alert */}
        {error && (
          <Alert severity="error" sx={{ mb: 3 }} onClose={() => setError(null)}>
            {error}
          </Alert>
        )}

        {/* Main Content Tabs */}
        <Paper sx={{ 
          mb: 3,
          background: 'rgba(255,255,255,0.05)',
          backdropFilter: 'blur(10px)',
          border: '1px solid rgba(255,255,255,0.1)',
          borderRadius: '20px'
        }}>
          <Tabs 
            value={activeTab} 
            onChange={(e, newValue) => setActiveTab(newValue)}
            sx={{
              '& .MuiTab-root': {
                color: 'rgba(255,255,255,0.7)',
                fontWeight: 'bold',
                '&.Mui-selected': {
                  color: '#00d4ff'
                }
              },
              '& .MuiTabs-indicator': {
                backgroundColor: '#00d4ff'
              }
            }}
          >
            <Tab label="Dashboard" />
            <Tab label="Signals" />
          </Tabs>
        </Paper>

        {/* Dashboard Tab */}
        {activeTab === 0 && (
          <Grid container spacing={3}>
            {/* Real-time Coin Prices */}
            <Grid item xs={12}>
              <Card sx={{
                background: 'rgba(255,255,255,0.05)',
                backdropFilter: 'blur(10px)',
                border: '1px solid rgba(255,255,255,0.1)',
                borderRadius: '20px',
                color: 'white'
              }}>
                <CardContent>
                  <Typography variant="h6" gutterBottom sx={{ mb: 3, color: 'white' }}>
                    <TrendingUp sx={{ mr: 1, color: '#00d4ff' }} />
                    20 Güvenli Coin - Anlık Fiyatlar
                  </Typography>
                  {loading ? (
                    <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
                      <CircularProgress />
                    </Box>
                  ) : (
                    <Grid container spacing={2}>
                      {popularCoins.map((coin) => {
                        const signalData = signals[coin.symbol];
                        const currentPrice = signalData?.current_price || 0;
                        const priceChange = signalData?.value || 0;
                        const coinColor = coin.color;
                        
                        return (
                          <Grid item xs={12} sm={6} md={4} lg={3} key={coin.symbol}>
                            <Paper sx={{ 
                              p: 2, 
                              border: `2px solid ${coinColor}`,
                              borderRadius: '15px',
                              background: 'rgba(255,255,255,0.05)',
                              backdropFilter: 'blur(10px)',
                              color: 'white',
                              transition: 'all 0.3s ease',
                              '&:hover': {
                                transform: 'translateY(-5px)',
                                boxShadow: `0 10px 30px ${coinColor}40`,
                                border: `2px solid ${coinColor}80`
                              }
                            }}>
                              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
                                <Box 
                                  sx={{ 
                                    width: 16, 
                                    height: 16, 
                                    borderRadius: '50%', 
                                    backgroundColor: coinColor,
                                    border: '2px solid white',
                                    boxShadow: 1
                                  }} 
                                />
                              <Typography variant="h6" sx={{ fontWeight: 'bold', color: 'white' }}>
                                {coin.name}
                              </Typography>
                            </Box>
                            
                            <Typography variant="body2" sx={{ mb: 1, color: 'rgba(255,255,255,0.7)' }}>
                              {coin.symbol}
                            </Typography>
                            
                            <Typography variant="h5" sx={{ fontWeight: 'bold', mb: 1, color: 'white' }}>
                              {formatPrice(currentPrice)}
                            </Typography>
                              
                              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                <Typography 
                                  variant="body2" 
                                  sx={{ 
                                    color: priceChange >= 0 ? 'success.main' : 'error.main',
                                    fontWeight: 'bold'
                                  }}
                                >
                                  {priceChange >= 0 ? '+' : ''}{priceChange.toFixed(2)}%
                                </Typography>
                                {priceChange >= 0 ? (
                                  <TrendingUp sx={{ color: 'success.main', fontSize: 16 }} />
                                ) : (
                                  <TrendingDown sx={{ color: 'error.main', fontSize: 16 }} />
                                )}
                              </Box>
                            </Paper>
                          </Grid>
                        );
                      })}
                    </Grid>
                  )}
                </CardContent>
              </Card>
            </Grid>
          </Grid>
        )}

        {/* Signals Tab */}
        {activeTab === 1 && (
          <Grid container spacing={3}>
            {/* Signal Summary */}
            <Grid item xs={12}>
              <Card sx={{
                background: 'rgba(255,255,255,0.05)',
                backdropFilter: 'blur(10px)',
                border: '1px solid rgba(255,255,255,0.1)',
                borderRadius: '20px',
                color: 'white'
              }}>
                <CardContent>
                  <Typography variant="h6" gutterBottom sx={{ color: 'white' }}>
                    <SignalCellularAlt sx={{ mr: 1, color: '#00d4ff' }} />
                    📊 Gerçek Veri Sinyal Sistemi
                  </Typography>
                  <Typography variant="body2" sx={{ mb: 2, color: 'rgba(255,255,255,0.8)' }}>
                    Binance API'den gerçek coin fiyatlarını analiz ederek otomatik Short/Long sinyalleri üretir.
                    %100 gerçek veri, demo mod yok.
                  </Typography>
                  
                  <Box sx={{ display: 'flex', gap: 2, mb: 3 }}>
                    <Button
                      variant="contained"
                      onClick={fetchSignals}
                      disabled={loading}
                      startIcon={loading ? <CircularProgress size={20} /> : <SignalCellularAlt />}
                      sx={{
                        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                        '&:hover': {
                          background: 'linear-gradient(135deg, #5a6fd8 0%, #6a4190 100%)'
                        }
                      }}
                    >
                      {loading ? 'Yükleniyor...' : 'Sinyalleri Yenile'}
                    </Button>
                  </Box>
                </CardContent>
              </Card>
            </Grid>

            {/* Signal Cards */}
            <Grid item xs={12}>
              <Grid container spacing={2}>
                {Object.entries(signals).map(([symbol, signalData]) => {
                  const coinName = getCoinName(symbol);
                  const coinColor = getCoinColor(symbol);
                  const position = positions[symbol] || { bought: false, entry_price: 0, pnl: 0 };
                  
                  return (
                    <Grid item xs={12} sm={6} md={4} key={symbol}>
                      <Card sx={{ 
                        border: `2px solid ${coinColor}`,
                        borderRadius: '20px',
                        background: 'rgba(255,255,255,0.05)',
                        backdropFilter: 'blur(10px)',
                        color: 'white',
                        transition: 'all 0.3s ease',
                        '&:hover': {
                          transform: 'translateY(-5px)',
                          boxShadow: `0 15px 35px ${coinColor}40`,
                          border: `2px solid ${coinColor}80`
                        }
                      }}>
                        <CardContent>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
                            <Box 
                              sx={{ 
                                width: 16, 
                                height: 16, 
                                borderRadius: '50%', 
                                backgroundColor: coinColor,
                                border: '2px solid white',
                                boxShadow: 1
                              }} 
                            />
                            <Typography variant="h6" sx={{ fontWeight: 'bold', color: 'white' }}>
                              {coinName}
                            </Typography>
                          </Box>
                          
                          <Typography variant="body2" sx={{ mb: 1, color: 'rgba(255,255,255,0.7)' }}>
                            {symbol}
                          </Typography>
                          
                          <Typography variant="h4" sx={{ fontWeight: 'bold', mb: 2, color: coinColor }}>
                            {formatPrice(signalData.current_price)}
                          </Typography>
                          
                          <Chip 
                            label={`${signalData.action} (${signalData.position})`}
                            color={getSignalColor(signalData.action)}
                            sx={{ 
                              backgroundColor: getSignalColor(signalData.action) === 'success' ? '#4caf50' : 
                                             getSignalColor(signalData.action) === 'error' ? '#f44336' : '#9e9e9e',
                              color: 'white',
                              fontWeight: 'bold',
                              mb: 2
                            }}
                          />
                          
                          <Typography variant="body2" sx={{ mb: 2, color: 'rgba(255,255,255,0.8)' }}>
                            {signalData.message}
                          </Typography>
                          
                          {signalData.exit_suggestion && (
                            <Box sx={{ mb: 2 }}>
                              <Typography variant="body2" sx={{ fontWeight: 'bold', color: '#00d4ff' }}>
                                💡 Çıkış Önerisi:
                              </Typography>
                              <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.8)' }}>
                                {signalData.exit_suggestion}
                              </Typography>
                            </Box>
                          )}
                          
                          {signalData.action === 'BUY' && !position.bought && (
                            <Button
                              fullWidth
                              variant="contained"
                              onClick={() => updatePosition(symbol, true)}
                              startIcon={<CheckCircle />}
                              sx={{
                                background: 'linear-gradient(135deg, #4caf50 0%, #45a049 100%)',
                                '&:hover': {
                                  background: 'linear-gradient(135deg, #45a049 0%, #3d8b40 100%)'
                                }
                              }}
                            >
                              ✓ LONG Pozisyonu Aldım
                            </Button>
                          )}
                          
                          {signalData.action === 'SELL' && !position.bought && (
                            <Button
                              fullWidth
                              variant="contained"
                              onClick={() => updatePosition(symbol, true)}
                              startIcon={<CheckCircle />}
                              sx={{
                                background: 'linear-gradient(135deg, #f44336 0%, #d32f2f 100%)',
                                '&:hover': {
                                  background: 'linear-gradient(135deg, #d32f2f 0%, #c62828 100%)'
                                }
                              }}
                            >
                              ✓ SHORT Pozisyonu Aldım
                            </Button>
                          )}
                          
                          {position.bought && (
                            <Box sx={{ mt: 2 }}>
                              <Typography variant="body2" sx={{ fontWeight: 'bold', color: '#4caf50' }}>
                                ✅ Pozisyon Aktif
                              </Typography>
                              <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.8)' }}>
                                Giriş: {formatPrice(position.entry_price)}
                              </Typography>
                              <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.8)' }}>
                                P&L: {position.pnl >= 0 ? '+' : ''}{position.pnl.toFixed(2)}%
                              </Typography>
                              <Button
                                fullWidth
                                variant="outlined"
                                onClick={() => updatePosition(symbol, false)}
                                sx={{ 
                                  mt: 1,
                                  borderColor: '#f44336',
                                  color: '#f44336',
                                  '&:hover': {
                                    borderColor: '#d32f2f',
                                    backgroundColor: 'rgba(244, 67, 54, 0.1)'
                                  }
                                }}
                              >
                                Pozisyonu Kapat
                              </Button>
                            </Box>
                          )}
                        </CardContent>
                      </Card>
                    </Grid>
                  );
                })}
              </Grid>
            </Grid>
          </Grid>
        )}
      </Container>
    </Box>
  );
};

export default App;