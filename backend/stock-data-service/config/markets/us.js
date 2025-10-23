/**
 * 美股市场配置
 * 基于现有stocks.js配置，适配多市场架构
 */

// 科技权重股池 (前100只)
export const US_WATCHLIST = [
  // 超大盘科技股 (权重最高)
  'AAPL', 'MSFT', 'GOOGL', 'GOOG', 'AMZN', 'NVDA', 'META', 'TSLA',
  
  // 大盘科技股
  'NFLX', 'ADBE', 'CRM', 'ORCL', 'INTC', 'AMD', 'QCOM', 'AVGO', 'TXN', 'CSCO',
  'IBM', 'INTU', 'NOW', 'AMAT', 'MU', 'ADI', 'LRCX', 'KLAC', 'MRVL', 'SNPS',
  
  // 中盘科技成长股
  'PLTR', 'SNOW', 'CRWD', 'ZS', 'OKTA', 'DDOG', 'NET', 'FSLY', 'TWLO', 'ZM',
  'DOCN', 'GTLB', 'ESTC', 'CFLT', 'BILL', 'TEAM', 'WDAY', 'VEEV', 'SPLK',
  
  // 半导体细分
  'TSM', 'ASML', 'MCHP', 'MPWR', 'SWKS', 'QRVO', 'RMBS', 'CRUS', 'SLAB', 'DIOD',
  
  // 云计算与SaaS
  'SAP', 'VMW', 'WORK', 'ZOOM', 'DOCU', 'OKTA', 'TWLO', 'DDOG', 'SNOW', 'PLTR',
  
  // 电商与数字支付
  'SHOP', 'PYPL', 'SQ', 'MELI', 'SE', 'BABA', 'JD', 'PDD', 'TCOM', 'BIDU',
  
  // 新兴科技
  'RBLX', 'U', 'HOOD', 'COIN', 'RIVN', 'LCID', 'NKLA', 'SPCE', 'OPEN', 'DASH',
  
  // 生物科技
  'MRNA', 'BNTX', 'GILD', 'REGN', 'VRTX', 'BIIB', 'ILMN', 'BMRN', 'SGEN', 'ALNY'
];

// 主要指数
export const US_INDICES = [
  { code: 'SPX', name: 'S&P 500 Index', symbol: '^GSPC', eodhd: 'GSPC.INDX' },
  { code: 'NDX', name: 'NASDAQ 100 Index', symbol: '^NDX', eodhd: 'NDX.INDX' },
  { code: 'DJI', name: 'Dow Jones Industrial Average', symbol: '^DJI', eodhd: 'DJI.INDX' },
  { code: 'RUT', name: 'Russell 2000 Index', symbol: '^RUT', eodhd: 'RUT.INDX' },
  { code: 'VIX', name: 'CBOE Volatility Index', symbol: '^VIX', eodhd: 'VIX.INDX' }
];

// 主要ETF
export const US_ETFS = [
  { ticker: 'SPY', name: 'SPDR S&P 500 ETF Trust', index: 'SPX', aum: 400000000000 },
  { ticker: 'QQQ', name: 'Invesco QQQ Trust', index: 'NDX', aum: 200000000000 },
  { ticker: 'IWM', name: 'iShares Russell 2000 ETF', index: 'RUT', aum: 60000000000 },
  { ticker: 'VTI', name: 'Vanguard Total Stock Market ETF', index: 'TOTAL', aum: 300000000000 },
  { ticker: 'VOO', name: 'Vanguard S&P 500 ETF', index: 'SPX', aum: 250000000000 }
];

// GICS 11个一级行业板块ETF
export const US_SECTORS = [
  { sectorId: 'XLB', sectorName: 'Materials', gicsCode: '15', description: '原材料' },
  { sectorId: 'XLC', sectorName: 'Communication Services', gicsCode: '50', description: '通信服务' },
  { sectorId: 'XLE', sectorName: 'Energy', gicsCode: '10', description: '能源' },
  { sectorId: 'XLF', sectorName: 'Financials', gicsCode: '40', description: '金融' },
  { sectorId: 'XLI', sectorName: 'Industrials', gicsCode: '20', description: '工业' },
  { sectorId: 'XLK', sectorName: 'Technology', gicsCode: '45', description: '科技' },
  { sectorId: 'XLP', sectorName: 'Consumer Staples', gicsCode: '30', description: '消费必需品' },
  { sectorId: 'XLRE', sectorName: 'Real Estate', gicsCode: '60', description: '房地产' },
  { sectorId: 'XLU', sectorName: 'Utilities', gicsCode: '55', description: '公用事业' },
  { sectorId: 'XLV', sectorName: 'Health Care', gicsCode: '35', description: '医疗保健' },
  { sectorId: 'XLY', sectorName: 'Consumer Discretionary', gicsCode: '25', description: '消费可选' }
];

// 股票与板块映射
export const US_STOCK_SECTOR_MAPPING = {
  // Technology
  'AAPL': 'XLK', 'MSFT': 'XLK', 'GOOGL': 'XLK', 'GOOG': 'XLK', 'NVDA': 'XLK',
  'ADBE': 'XLK', 'CRM': 'XLK', 'ORCL': 'XLK', 'INTC': 'XLK', 'AMD': 'XLK',
  
  // Communication Services
  'META': 'XLC', 'NFLX': 'XLC', 'GOOGL': 'XLC', 'TWTR': 'XLC', 'SNAP': 'XLC',
  
  // Consumer Discretionary
  'AMZN': 'XLY', 'TSLA': 'XLY', 'SHOP': 'XLY', 'HD': 'XLY', 'NKE': 'XLY',
  
  // Healthcare
  'MRNA': 'XLV', 'BNTX': 'XLV', 'GILD': 'XLV', 'REGN': 'XLV', 'VRTX': 'XLV',
  
  // Financials
  'PYPL': 'XLF', 'SQ': 'XLF', 'COIN': 'XLF', 'JPM': 'XLF', 'BAC': 'XLF'
};

// 数据源优先级配置
export const US_DATA_SOURCES = {
  primary: 'eodhd',     // 主要数据源 (付费版，每天10万次)
  fallback: 'yahoo',    // 备用数据源
  alternative: 'sina'   // 替代数据源
};

// 调度配置
export const US_SCHEDULE_CONFIG = {
  // 市场总览数据收集 - 每小时
  marketOverview: {
    cron: '0 9-16 * * 1-5', // 周一到周五，9:00-16:00，每小时
    timezone: 'America/New_York'
  },
  
  // 个股数据收集 - 每2小时
  stockData: {
    cron: '30 9,11,13,15 * * 1-5', // 9:30, 11:30, 13:30, 15:30
    timezone: 'America/New_York'
  },
  
  // 技术指标计算 - 每小时
  technicals: {
    cron: '45 9-16 * * 1-5',
    timezone: 'America/New_York'
  },
  
  // 日度数据归档 - 收盘后
  dailyArchive: {
    cron: '30 16 * * 1-5', // 16:30 (收盘后30分钟)
    timezone: 'America/New_York'
  }
};

export default {
  market: 'US',
  watchlist: US_WATCHLIST,
  indices: US_INDICES,
  etfs: US_ETFS,
  sectors: US_SECTORS,
  stockSectorMapping: US_STOCK_SECTOR_MAPPING,
  dataSources: US_DATA_SOURCES,
  scheduleConfig: US_SCHEDULE_CONFIG
};
