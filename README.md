# Intelligent Trading Bot - Web Interface

Bu proje, orijinal [Intelligent Trading Bot](https://github.com/asavinov/intelligent-trading-bot) projesini modern bir web arayüzü ile genişletir.

## 🚀 Özellikler

### Backend (Flask API)
- **RESTful API**: Trading bot kontrolü için tam API
- **WebSocket Desteği**: Gerçek zamanlı veri akışı
- **SQLite Database**: Sinyaller, portföy ve trade geçmişi
- **Docker Desteği**: Kolay deployment
- **Health Check**: Sistem durumu monitoring

### Frontend (React + TypeScript)
- **Modern UI**: Material-UI ile profesyonel arayüz
- **Dark Theme**: Trading için optimize edilmiş tema
- **Real-time Dashboard**: Canlı sinyaller ve grafikler
- **Responsive Design**: Mobil ve desktop uyumlu
- **Chart Integration**: Recharts ile gelişmiş grafikler

### Trading Özellikleri
- **Otomatik Sinyal Üretimi**: ML algoritmaları ile
- **Portfolio Tracking**: Gerçek zamanlı bakiye takibi
- **Risk Management**: Stop-loss ve pozisyon kontrolü
- **Multi-Exchange**: Binance ve MT5 desteği
- **Margin Trading**: Bybit, OKX, Gate.io, Bitget, KuCoin desteği
- **Leverage Trading**: 1x-100x kaldıraç desteği
- **Risk Management**: Otomatik stop-loss ve pozisyon kontrolü
- **Backtesting**: Geçmiş performans analizi

## 📦 Kurulum

### Docker ile (Önerilen)

```bash
# Projeyi klonla
git clone <repository-url>
cd intelligent-trading-bot-web

# Docker Compose ile başlat
docker-compose up -d

# Logları kontrol et
docker-compose logs -f
```

### Manuel Kurulum

#### Backend
```bash
cd backend
pip install -r requirements.txt
python app.py
```

#### Frontend
```bash
cd frontend
npm install
npm start
```

## ⚙️ Konfigürasyon

### API Anahtarları
`backend/configs/config-web.json` dosyasını düzenleyin:

```json
{
  "api_key": "YOUR_BINANCE_API_KEY",
  "api_secret": "YOUR_BINANCE_API_SECRET",
  "symbol": "BTCUSDT"
}
```

### Margin Trading Konfigürasyonu
`margin-service/env.example` dosyasını `.env` olarak kopyalayın ve API anahtarlarınızı ekleyin:

```bash
# Bybit
BYBIT_API_KEY=your_bybit_api_key
BYBIT_API_SECRET=your_bybit_api_secret
BYBIT_TESTNET=true

# OKX
OKX_API_KEY=your_okx_api_key
OKX_API_SECRET=your_okx_api_secret
OKX_PASSPHRASE=your_okx_passphrase
OKX_SANDBOX=true

# Gate.io
GATEIO_API_KEY=your_gateio_api_key
GATEIO_API_SECRET=your_gateio_api_secret
GATEIO_SANDBOX=true
```

### Trading Parametreleri
- **Sinyal Eşikleri**: Buy/Sell threshold'ları
- **Risk Yönetimi**: Pozisyon büyüklüğü
- **Timeframe**: Trading frekansı (1h, 4h, 1d)

## 🎯 Kullanım

### 1. Bot Başlatma
- Web arayüzünde "Start Bot" butonuna tıklayın
- Bot otomatik olarak piyasa verilerini toplamaya başlar
- ML modelleri ile sinyal üretimi başlar

### 2. Dashboard
- **Market Data**: Güncel fiyat bilgileri
- **Signals**: Trading sinyalleri (BUY/SELL/HOLD)
- **Portfolio**: Bakiye ve pozisyon durumu
- **Charts**: Fiyat grafikleri ve analiz

### 3. Monitoring
- Gerçek zamanlı sinyal güncellemeleri
- WebSocket ile canlı veri akışı
- Otomatik refresh (5 saniye)

### 4. Margin Trading
- **Exchange Selection**: Bybit, OKX, Gate.io, Bitget, KuCoin
- **Leverage Settings**: 1x-100x kaldıraç desteği
- **Position Management**: Long/Short pozisyon açma/kapama
- **Risk Management**: Otomatik stop-loss ve risk kontrolü
- **Real-time P&L**: Canlı kar/zarar takibi
- **Multi-Exchange**: Birden fazla exchange'de eş zamanlı trading

## 📊 API Endpoints

### Bot Control
- `POST /api/start` - Bot'u başlat
- `POST /api/stop` - Bot'u durdur
- `GET /api/health` - Sistem durumu

### Data
- `GET /api/signals` - Güncel sinyaller
- `GET /api/portfolio` - Portföy bilgisi
- `GET /api/data` - Market verisi
- `GET /api/history` - Geçmiş veriler

### Configuration
- `GET /api/config` - Mevcut konfigürasyon
- `POST /api/config` - Konfigürasyon güncelle

### Margin Trading
- `GET /api/margin/exchanges` - Mevcut exchange'ler
- `POST /api/margin/exchanges/{exchange}/connect` - Exchange'e bağlan
- `POST /api/margin/set-leverage` - Kaldıraç ayarla
- `POST /api/margin/open-position` - Pozisyon aç
- `POST /api/margin/close-position` - Pozisyon kapat
- `GET /api/margin/positions` - Açık pozisyonlar
- `GET /api/margin/balance` - Hesap bakiyesi
- `GET /api/margin/risk-status` - Risk durumu

## 🔧 Geliştirme

### Backend Geliştirme
```bash
cd backend
python -m venv venv
source venv/bin/activate  # Linux/Mac
# veya
venv\Scripts\activate     # Windows
pip install -r requirements.txt
python app.py
```

### Frontend Geliştirme
```bash
cd frontend
npm install
npm start
```

### Database
SQLite veritabanı otomatik olarak oluşturulur:
- `signals` - Trading sinyalleri
- `market_data` - Piyasa verileri
- `portfolio` - Portföy bilgileri
- `trades` - Trade geçmişi
- `bot_logs` - Sistem logları

## 🚀 Production Deployment

### Docker Compose
```bash
# Production build
docker-compose -f docker-compose.prod.yml up -d

# SSL sertifikası ile
docker-compose -f docker-compose.ssl.yml up -d
```

### Environment Variables
```bash
export BINANCE_API_KEY=your_api_key
export BINANCE_API_SECRET=your_api_secret
export FLASK_ENV=production
```

## 📈 Performance

### Optimizasyonlar
- **Async Processing**: Non-blocking I/O
- **Database Indexing**: Hızlı sorgular
- **Caching**: Redis ile cache
- **CDN**: Static dosyalar için

### Monitoring
- **Health Checks**: Otomatik sistem kontrolü
- **Logging**: Detaylı log kayıtları
- **Metrics**: Performance metrikleri

## 🔒 Güvenlik

### API Güvenliği
- **API Key Validation**: Binance API doğrulama
- **Rate Limiting**: API istek limitleri
- **CORS**: Cross-origin güvenlik

### Trading Güvenliği
- **Paper Trading**: Test modu
- **Position Limits**: Pozisyon sınırları
- **Stop Loss**: Otomatik zarar durdurma

## 🤝 Katkıda Bulunma

1. Fork yapın
2. Feature branch oluşturun (`git checkout -b feature/amazing-feature`)
3. Commit yapın (`git commit -m 'Add amazing feature'`)
4. Push yapın (`git push origin feature/amazing-feature`)
5. Pull Request oluşturun

## 📄 Lisans

Bu proje MIT lisansı altında lisanslanmıştır. Detaylar için `LICENSE` dosyasına bakın.

## 🙏 Teşekkürler

- [asavinov/intelligent-trading-bot](https://github.com/asavinov/intelligent-trading-bot) - Orijinal proje
- [Material-UI](https://mui.com/) - UI komponentleri
- [Recharts](https://recharts.org/) - Grafik kütüphanesi
- [Flask](https://flask.palletsprojects.com/) - Backend framework

## 📞 Destek

- **Issues**: GitHub Issues kullanın
- **Discussions**: GitHub Discussions
- **Email**: [your-email@example.com]

---

**⚠️ Uyarı**: Bu yazılım sadece eğitim amaçlıdır. Gerçek trading için kullanmadan önce kapsamlı testler yapın ve riskleri değerlendirin.
