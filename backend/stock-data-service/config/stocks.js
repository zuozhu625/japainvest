/**
 * 美股观察池配置
 * 科技权重股100只 + 主要指数ETF + 板块ETF
 */

// 科技权重股池 (前100只)
export const TECH_WATCHLIST = [
  // 超大盘科技股 (权重最高)
  'AAPL', 'MSFT', 'GOOGL', 'GOOG', 'AMZN', 'NVDA', 'META', 'TSLA',
  
  // 大盘科技股
  'NFLX', 'ADBE', 'CRM', 'ORCL', 'INTC', 'AMD', 'QCOM', 'AVGO', 'TXN', 'CSCO',
  'IBM', 'INTU', 'NOW', 'AMAT', 'MU', 'ADI', 'LRCX', 'KLAC', 'MRVL', 'SNPS',
  
  // 中盘科技成长股
  'PLTR', 'SNOW', 'CRWD', 'ZS', 'OKTA', 'DDOG', 'NET', 'FSLY', 'TWLO', 'ZM',
  'DOCN', 'GTLB', 'ESTC', 'CFLT', 'BILL', 'TEAM', 'ATLASSIAN', 'WDAY', 'VEEV', 'SPLK',
  
  // 半导体细分
  'TSM', 'ASML', 'MCHP', 'MPWR', 'SWKS', 'QRVO', 'RMBS', 'CRUS', 'SLAB', 'DIOD',
  
  // 云计算与SaaS
  'AMZN', 'MSFT', 'GOOGL', 'CRM', 'ORCL', 'SAP', 'ADBE', 'INTU', 'WDAY', 'NOW',
  
  // 电商与数字支付
  'AMZN', 'SHOP', 'PYPL', 'SQ', 'MELI', 'SE', 'BABA', 'JD', 'PDD', 'TCOM',
  
  // 新兴科技
  'RBLX', 'U', 'HOOD', 'COIN', 'RIVN', 'LCID', 'NKLA', 'SPCE', 'OPEN', 'DASH',
  
  // 生物科技
  'MRNA', 'BNTX', 'GILD', 'REGN', 'VRTX', 'BIIB', 'ILMN', 'BMRN', 'SGEN', 'ALNY'
];

// 主要指数代码
export const MAJOR_INDICES = [
  { code: 'SPX', name: 'S&P 500 Index', symbol: '^GSPC' },
  { code: 'NDX', name: 'NASDAQ 100 Index', symbol: '^NDX' },
  { code: 'DJI', name: 'Dow Jones Industrial Average', symbol: '^DJI' },
  { code: 'RUT', name: 'Russell 2000 Index', symbol: '^RUT' },
  { code: 'VIX', name: 'CBOE Volatility Index', symbol: '^VIX' }
];

// 主要ETF
export const MAJOR_ETFS = [
  { ticker: 'SPY', name: 'SPDR S&P 500 ETF Trust', index: 'SPX' },
  { ticker: 'QQQ', name: 'Invesco QQQ Trust', index: 'NDX' },
  { ticker: 'IWM', name: 'iShares Russell 2000 ETF', index: 'RUT' },
  { ticker: 'VTI', name: 'Vanguard Total Stock Market ETF', index: 'TOTAL' },
  { ticker: 'VOO', name: 'Vanguard S&P 500 ETF', index: 'SPX' }
];

// GICS 11个一级行业板块ETF
export const SECTOR_ETFS = [
  { sectorId: 'XLB', sectorName: 'Materials', gicsCode: '15' },
  { sectorId: 'XLC', sectorName: 'Communication Services', gicsCode: '50' },
  { sectorId: 'XLE', sectorName: 'Energy', gicsCode: '10' },
  { sectorId: 'XLF', sectorName: 'Financials', gicsCode: '40' },
  { sectorId: 'XLI', sectorName: 'Industrials', gicsCode: '20' },
  { sectorId: 'XLK', sectorName: 'Technology', gicsCode: '45' },
  { sectorId: 'XLP', sectorName: 'Consumer Staples', gicsCode: '30' },
  { sectorId: 'XLRE', sectorName: 'Real Estate', gicsCode: '60' },
  { sectorId: 'XLU', sectorName: 'Utilities', gicsCode: '55' },
  { sectorId: 'XLV', sectorName: 'Health Care', gicsCode: '35' },
  { sectorId: 'XLY', sectorName: 'Consumer Discretionary', gicsCode: '25' }
];

// 股票与板块映射 (简化版，实际应从数据源获取)
export const STOCK_SECTOR_MAPPING = {
  // Technology
  'AAPL': 'XLK', 'MSFT': 'XLK', 'GOOGL': 'XLK', 'GOOG': 'XLK', 'NVDA': 'XLK',
  'META': 'XLC', 'NFLX': 'XLC', 'ADBE': 'XLK', 'CRM': 'XLK', 'ORCL': 'XLK',
  
  // Consumer Discretionary
  'AMZN': 'XLY', 'TSLA': 'XLY', 'SHOP': 'XLY', 'RBLX': 'XLC',
  
  // Healthcare
  'MRNA': 'XLV', 'BNTX': 'XLV', 'GILD': 'XLV', 'REGN': 'XLV', 'VRTX': 'XLV',
  
  // Financials
  'PYPL': 'XLF', 'SQ': 'XLF', 'COIN': 'XLF',
  
  // Communication Services
  'GOOGL': 'XLC', 'META': 'XLC', 'NFLX': 'XLC', 'TWTR': 'XLC'
};

// 数据源配置
export const DATA_SOURCES = {
  YAHOO_FINANCE: {
    name: 'Yahoo Finance',
    baseUrl: 'https://query1.finance.yahoo.com',
    rateLimit: 2000, // ms between requests
    timeout: 10000
  },
  ALPHA_VANTAGE: {
    name: 'Alpha Vantage',
    baseUrl: 'https://www.alphavantage.co',
    rateLimit: 12000, // 5 requests per minute for free tier
    timeout: 15000
  },
  FINNHUB: {
    name: 'Finnhub',
    baseUrl: 'https://finnhub.io/api/v1',
    rateLimit: 1000,
    timeout: 10000
  }
};

// 技术指标参数
export const TECHNICAL_PARAMS = {
  EMA: { periods: [20, 50, 200] },
  SMA: { periods: [50, 200] },
  RSI: { period: 14 },
  MACD: { fast: 12, slow: 26, signal: 9 },
  BOLLINGER: { period: 20, stdDev: 2 },
  ATR: { period: 14 },
  VOLUME_MA: { period: 20 }
};

// 热度评分权重
export const HEAT_SCORE_WEIGHTS = {
  PRICE_CHANGE: 0.4,
  RELATIVE_VOLUME: 0.3,
  TURNOVER: 0.2,
  VOLATILITY: 0.1
};

export default {
  TECH_WATCHLIST,
  MAJOR_INDICES,
  MAJOR_ETFS,
  SECTOR_ETFS,
  STOCK_SECTOR_MAPPING,
  DATA_SOURCES,
  TECHNICAL_PARAMS,
  HEAT_SCORE_WEIGHTS
};
