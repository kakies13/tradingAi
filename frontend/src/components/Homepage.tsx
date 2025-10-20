import React from 'react';
import {
  Box,
  Container,
  Typography,
  Card,
  CardContent,
  Grid,
  Paper,
  Button,
  Chip,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  Divider,
  Avatar,
  Stack,
  IconButton
} from '@mui/material';
import {
  TrendingUp,
  TrendingDown,
  Speed,
  Security,
  Schedule,
  Analytics,
  CheckCircle,
  ArrowForward,
  Dashboard,
  SignalCellularAlt,
  Timeline,
  PlayArrow,
  GitHub,
  Twitter,
  LinkedIn
} from '@mui/icons-material';

interface HomepageProps {
  onLaunchDashboard?: () => void;
}

const Homepage: React.FC<HomepageProps> = ({ onLaunchDashboard }) => {
  const features = [
    {
      icon: <Schedule sx={{ fontSize: 40, color: '#00d4ff' }} />,
      title: 'Real-Time Data',
      description: 'Live cryptocurrency prices from Binance API with 30-second updates',
      gradient: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)'
    },
    {
      icon: <SignalCellularAlt sx={{ fontSize: 40, color: '#ff6b6b' }} />,
      title: 'AI Signals',
      description: 'Intelligent LONG/SHORT signals powered by advanced algorithms',
      gradient: 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)'
    },
    {
      icon: <Security sx={{ fontSize: 40, color: '#4ecdc4' }} />,
      title: 'Secure Trading',
      description: 'Top 20 most secure cryptocurrencies with proven track records',
      gradient: 'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)'
    },
    {
      icon: <Analytics sx={{ fontSize: 40, color: '#45b7d1' }} />,
      title: 'Risk Management',
      description: 'Built-in risk assessment and position tracking with P&L',
      gradient: 'linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)'
    },
    {
      icon: <Speed sx={{ fontSize: 40, color: '#f093fb' }} />,
      title: 'Fast Execution',
      description: 'Lightning-fast signal generation and instant updates',
      gradient: 'linear-gradient(135deg, #fa709a 0%, #fee140 100%)'
    },
    {
      icon: <Dashboard sx={{ fontSize: 40, color: '#a8edea' }} />,
      title: 'Modern UI',
      description: 'Beautiful, responsive design with intuitive navigation',
      gradient: 'linear-gradient(135deg, #d299c2 0%, #fef9d7 100%)'
    }
  ];

  const stats = [
    { label: 'Coins Tracked', value: '20', color: '#00d4ff', icon: <Dashboard /> },
    { label: 'Update Speed', value: '30s', color: '#ff6b6b', icon: <Speed /> },
    { label: 'Signal Types', value: 'LONG/SHORT', color: '#4ecdc4', icon: <SignalCellularAlt /> },
    { label: 'Data Source', value: 'Binance', color: '#45b7d1', icon: <Security /> }
  ];

  const benefits = [
    'Professional-grade trading signals',
    'Real-time market data analysis',
    'Risk-reward optimization',
    'No demo mode - 100% real data',
    'Position tracking and P&L monitoring',
    'Exit strategy recommendations',
    'Multi-timeframe analysis',
    'Volume and volatility indicators'
  ];

  return (
    <Box sx={{ 
      backgroundColor: '#0a0a0a', 
      minHeight: '100vh',
      color: 'white',
      overflow: 'hidden'
    }}>
      {/* Hero Section */}
      <Box sx={{ 
        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 50%, #f093fb 100%)',
        position: 'relative',
        overflow: 'hidden',
        '&::before': {
          content: '""',
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'radial-gradient(circle at 20% 80%, rgba(120, 119, 198, 0.3) 0%, transparent 50%), radial-gradient(circle at 80% 20%, rgba(255, 119, 198, 0.3) 0%, transparent 50%)',
          zIndex: 1
        }
      }}>
        <Container maxWidth="lg" sx={{ position: 'relative', zIndex: 2, py: 8 }}>
          <Box sx={{ textAlign: 'center', mb: 6 }}>
            <Typography variant="h2" component="h1" gutterBottom sx={{ 
              fontWeight: 900, 
              mb: 2,
              fontSize: { xs: '2rem', md: '3rem' },
              background: 'linear-gradient(45deg, #fff 30%, #00d4ff 90%)',
              backgroundClip: 'text',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent'
            }}>
              🚀 Intelligent Trading Bot
            </Typography>
            <Typography variant="h6" sx={{ 
              opacity: 0.9, 
              mb: 3, 
              maxWidth: '700px', 
              mx: 'auto',
              fontWeight: 300,
              lineHeight: 1.5
            }}>
              Professional cryptocurrency trading signals powered by real-time market data and advanced AI algorithms
            </Typography>
            <Stack direction="row" spacing={2} justifyContent="center" sx={{ mb: 4, flexWrap: 'wrap' }}>
              <Chip 
                label="Real-Time Data" 
                sx={{ 
                  backgroundColor: 'rgba(255,255,255,0.2)', 
                  color: 'white', 
                  fontWeight: 'bold',
                  backdropFilter: 'blur(10px)',
                  border: '1px solid rgba(255,255,255,0.3)'
                }}
              />
              <Chip 
                label="AI-Powered Signals" 
                sx={{ 
                  backgroundColor: 'rgba(255,255,255,0.2)', 
                  color: 'white', 
                  fontWeight: 'bold',
                  backdropFilter: 'blur(10px)',
                  border: '1px solid rgba(255,255,255,0.3)'
                }}
              />
              <Chip 
                label="Risk Management" 
                sx={{ 
                  backgroundColor: 'rgba(255,255,255,0.2)', 
                  color: 'white', 
                  fontWeight: 'bold',
                  backdropFilter: 'blur(10px)',
                  border: '1px solid rgba(255,255,255,0.3)'
                }}
              />
            </Stack>
            <Button
              variant="contained"
              size="large"
              onClick={onLaunchDashboard}
              sx={{ 
                backgroundColor: 'rgba(255,255,255,0.2)', 
                color: 'white',
                px: 4,
                py: 1.5,
                fontSize: '1rem',
                fontWeight: 'bold',
                backdropFilter: 'blur(10px)',
                border: '1px solid rgba(255,255,255,0.3)',
                borderRadius: '50px',
                '&:hover': {
                  backgroundColor: 'rgba(255,255,255,0.3)',
                  transform: 'translateY(-2px)',
                  boxShadow: '0 10px 30px rgba(0,0,0,0.3)'
                },
                transition: 'all 0.3s ease'
              }}
              endIcon={<PlayArrow />}
            >
              Launch Dashboard
            </Button>
          </Box>
        </Container>
      </Box>

      {/* Stats Section */}
      <Container maxWidth="lg" sx={{ py: 6, position: 'relative' }}>
        <Grid container spacing={3} sx={{ mb: 8 }}>
          {stats.map((stat, index) => (
            <Grid item xs={12} sm={6} md={3} key={index}>
              <Card sx={{ 
                textAlign: 'center', 
                height: '100%',
                background: 'rgba(255,255,255,0.05)',
                backdropFilter: 'blur(10px)',
                border: '1px solid rgba(255,255,255,0.1)',
                borderRadius: '20px',
                transition: 'all 0.3s ease',
                '&:hover': {
                  transform: 'translateY(-10px)',
                  boxShadow: '0 20px 40px rgba(0,0,0,0.3)'
                }
              }}>
                <CardContent sx={{ p: 3 }}>
                  <Avatar sx={{ 
                    backgroundColor: stat.color, 
                    width: 50, 
                    height: 50, 
                    mx: 'auto', 
                    mb: 2,
                    boxShadow: `0 10px 30px ${stat.color}40`
                  }}>
                    {stat.icon}
                  </Avatar>
                  <Typography variant="h4" sx={{ 
                    color: stat.color, 
                    fontWeight: 'bold', 
                    mb: 1,
                    fontSize: '2rem'
                  }}>
                    {stat.value}
                  </Typography>
                  <Typography variant="body1" sx={{ color: 'rgba(255,255,255,0.8)' }}>
                    {stat.label}
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>

        {/* Features Section */}
        <Typography variant="h3" component="h2" gutterBottom sx={{ 
          textAlign: 'center', 
          mb: 6, 
          fontWeight: 'bold',
          background: 'linear-gradient(45deg, #fff 30%, #00d4ff 90%)',
          backgroundClip: 'text',
          WebkitBackgroundClip: 'text',
          WebkitTextFillColor: 'transparent'
        }}>
          Key Features
        </Typography>
        <Grid container spacing={3} sx={{ mb: 8 }}>
          {features.map((feature, index) => (
            <Grid item xs={12} md={6} lg={4} key={index}>
              <Card sx={{ 
                height: '100%', 
                background: 'rgba(255,255,255,0.05)',
                backdropFilter: 'blur(10px)',
                border: '1px solid rgba(255,255,255,0.1)',
                borderRadius: '20px',
                transition: 'all 0.3s ease',
                '&:hover': { 
                  transform: 'translateY(-10px)',
                  boxShadow: '0 20px 40px rgba(0,0,0,0.3)'
                }
              }}>
                <CardContent sx={{ textAlign: 'center', p: 3 }}>
                  <Box sx={{ 
                    mb: 2,
                    p: 1.5,
                    borderRadius: '15px',
                    background: feature.gradient,
                    display: 'inline-block'
                  }}>
                    {feature.icon}
                  </Box>
                  <Typography variant="h6" component="h3" gutterBottom sx={{ 
                    fontWeight: 'bold',
                    mb: 1
                  }}>
                    {feature.title}
                  </Typography>
                  <Typography variant="body2" sx={{ 
                    color: 'rgba(255,255,255,0.8)',
                    lineHeight: 1.5
                  }}>
                    {feature.description}
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>

        {/* Benefits Section */}
        <Grid container spacing={4} sx={{ mb: 8 }}>
          <Grid item xs={12} md={6}>
            <Paper sx={{ 
              p: 4, 
              height: '100%',
              background: 'rgba(255,255,255,0.05)',
              backdropFilter: 'blur(10px)',
              border: '1px solid rgba(255,255,255,0.1)',
              borderRadius: '20px'
            }}>
              <Typography variant="h4" component="h3" gutterBottom sx={{ 
                fontWeight: 'bold', 
                mb: 3,
                background: 'linear-gradient(45deg, #fff 30%, #4ecdc4 90%)',
                backgroundClip: 'text',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent'
              }}>
                Why Choose Our Platform?
              </Typography>
              <List>
                {benefits.map((benefit, index) => (
                  <ListItem key={index} sx={{ px: 0, py: 1 }}>
                    <ListItemIcon>
                      <CheckCircle sx={{ color: '#4ecdc4' }} />
                    </ListItemIcon>
                    <ListItemText 
                      primary={benefit} 
                      sx={{ color: 'rgba(255,255,255,0.9)' }}
                    />
                  </ListItem>
                ))}
              </List>
            </Paper>
          </Grid>
          <Grid item xs={12} md={6}>
            <Paper sx={{ 
              p: 4, 
              height: '100%', 
              background: 'linear-gradient(135deg, #667eea 0%, #764ba2 50%, #f093fb 100%)',
              color: 'white',
              borderRadius: '20px',
              position: 'relative',
              overflow: 'hidden',
              '&::before': {
                content: '""',
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                background: 'radial-gradient(circle at 30% 70%, rgba(255,255,255,0.1) 0%, transparent 50%)',
                zIndex: 1
              }
            }}>
              <Box sx={{ position: 'relative', zIndex: 2 }}>
                <Typography variant="h4" component="h3" gutterBottom sx={{ 
                  fontWeight: 'bold', 
                  mb: 3 
                }}>
                  Trading Strategy
                </Typography>
                <Box sx={{ mb: 3 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                    <TrendingUp sx={{ mr: 1, color: '#4ecdc4', fontSize: 24 }} />
                    <Typography variant="h6" sx={{ fontWeight: 'bold' }}>
                      LONG Signals
                    </Typography>
                  </Box>
                  <Typography variant="body2" sx={{ 
                    opacity: 0.9, 
                    ml: 4,
                    lineHeight: 1.4
                  }}>
                    Generated when coins show strong upward momentum with high volume and low volatility
                  </Typography>
                </Box>
                <Box sx={{ mb: 3 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                    <TrendingDown sx={{ mr: 1, color: '#ff6b6b', fontSize: 24 }} />
                    <Typography variant="h6" sx={{ fontWeight: 'bold' }}>
                      SHORT Signals
                    </Typography>
                  </Box>
                  <Typography variant="body2" sx={{ 
                    opacity: 0.9, 
                    ml: 4,
                    lineHeight: 1.4
                  }}>
                    Triggered by significant downward price movements with high trading volume
                  </Typography>
                </Box>
                <Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                    <Timeline sx={{ mr: 1, color: '#ffd93d', fontSize: 24 }} />
                    <Typography variant="h6" sx={{ fontWeight: 'bold' }}>
                      Risk Management
                    </Typography>
                  </Box>
                  <Typography variant="body2" sx={{ 
                    opacity: 0.9, 
                    ml: 4,
                    lineHeight: 1.4
                  }}>
                    Built-in stop-loss recommendations and position sizing guidelines
                  </Typography>
                </Box>
              </Box>
            </Paper>
          </Grid>
        </Grid>

        {/* CTA Section */}
        <Paper sx={{ 
          p: 6, 
          textAlign: 'center', 
          background: 'linear-gradient(135deg, #4caf50 0%, #45a049 50%, #2e7d32 100%)',
          color: 'white',
          borderRadius: '30px',
          position: 'relative',
          overflow: 'hidden',
          '&::before': {
            content: '""',
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: 'radial-gradient(circle at 50% 50%, rgba(255,255,255,0.1) 0%, transparent 70%)',
            zIndex: 1
          }
        }}>
          <Box sx={{ position: 'relative', zIndex: 2 }}>
            <Typography variant="h3" component="h2" gutterBottom sx={{ 
              fontWeight: 'bold', 
              mb: 2,
              fontSize: { xs: '1.8rem', md: '2.5rem' }
            }}>
              Ready to Start Trading?
            </Typography>
            <Typography variant="h6" sx={{ 
              opacity: 0.9, 
              mb: 4, 
              maxWidth: '600px', 
              mx: 'auto',
              fontWeight: 300,
              lineHeight: 1.5
            }}>
              Access professional-grade trading signals and real-time market analysis
            </Typography>
            <Button
              variant="contained"
              size="large"
              onClick={onLaunchDashboard}
              sx={{ 
                backgroundColor: 'white', 
                color: '#4caf50',
                px: 4,
                py: 1.5,
                fontSize: '1rem',
                fontWeight: 'bold',
                borderRadius: '50px',
                '&:hover': {
                  backgroundColor: '#f5f5f5',
                  transform: 'translateY(-3px)',
                  boxShadow: '0 15px 35px rgba(0,0,0,0.3)'
                },
                transition: 'all 0.3s ease'
              }}
              endIcon={<ArrowForward />}
            >
              Launch Trading Dashboard
            </Button>
          </Box>
        </Paper>

        {/* Footer */}
        <Box sx={{ textAlign: 'center', py: 6, mt: 8 }}>
          <Divider sx={{ 
            mb: 4, 
            borderColor: 'rgba(255,255,255,0.2)' 
          }} />
          <Stack direction="row" spacing={2} justifyContent="center" sx={{ mb: 3 }}>
            <IconButton sx={{ color: 'rgba(255,255,255,0.7)' }}>
              <GitHub />
            </IconButton>
            <IconButton sx={{ color: 'rgba(255,255,255,0.7)' }}>
              <Twitter />
            </IconButton>
            <IconButton sx={{ color: 'rgba(255,255,255,0.7)' }}>
              <LinkedIn />
            </IconButton>
          </Stack>
          <Typography variant="body2" sx={{ 
            color: 'rgba(255,255,255,0.6)',
            mb: 1
          }}>
            © 2025 Intelligent Trading Bot. Professional cryptocurrency trading signals.
          </Typography>
          <Typography variant="body2" sx={{ 
            color: 'rgba(255,255,255,0.6)'
          }}>
            Powered by Binance API • Real-time data • AI-driven analysis
          </Typography>
        </Box>
      </Container>
    </Box>
  );
};

export default Homepage;
