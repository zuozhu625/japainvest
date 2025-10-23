/**
 * 基础配置 - 所有市场通用
 */

// 支持的市场
export const SUPPORTED_MARKETS = {
  US: {
    code: 'US',
    name: '美股',
    currency: 'USD',
    timezone: 'America/New_York',
    tradingHours: {
      open: '09:30',
      close: '16:00',
      days: [1, 2, 3, 4, 5] // 周一到周五
    }
  },
  JP: {
    code: 'JP', 
    name: '日股',
    currency: 'JPY',
    timezone: 'Asia/Tokyo',
    tradingHours: {
      morning: { open: '09:00', close: '11:30' },
      afternoon: { open: '12:30', close: '15:00' },
      days: [1, 2, 3, 4, 5]
    }
  },
  HK: {
    code: 'HK',
    name: '港股', 
    currency: 'HKD',
    timezone: 'Asia/Hong_Kong',
    tradingHours: {
      morning: { open: '09:30', close: '12:00' },
      afternoon: { open: '13:00', close: '16:00' },
      days: [1, 2, 3, 4, 5]
    }
  },
  CN: {
    code: 'CN',
    name: 'A股',
    currency: 'CNY', 
    timezone: 'Asia/Shanghai',
    tradingHours: {
      morning: { open: '09:30', close: '11:30' },
      afternoon: { open: '13:00', close: '15:00' },
      days: [1, 2, 3, 4, 5]
    }
  }
};

// 通用数据源配置
export const DATA_SOURCES = {
  EODHD: {
    name: 'EODHD',
    baseUrl: 'https://eodhd.com/api',
    rateLimit: 600, // 每分钟100次调用，每天10万次 (付费版)
    timeout: 15000,
    markets: ['US', 'JP', 'HK', 'CN'], // 支持所有市场
    priority: 1 // 主要数据源
  },
  YAHOO_FINANCE: {
    name: 'Yahoo Finance',
    baseUrl: 'https://query1.finance.yahoo.com',
    rateLimit: 2000, // ms between requests
    timeout: 10000,
    markets: ['US', 'JP', 'HK', 'CN'],
    priority: 2 // 备用数据源
  },
  SINA_FINANCE: {
    name: '新浪财经',
    baseUrl: 'https://hq.sinajs.cn',
    rateLimit: 1000,
    timeout: 8000,
    markets: ['CN', 'HK'],
    priority: 3 // 中国市场备用源
  }
};

// 技术指标参数 (所有市场通用)
export const TECHNICAL_PARAMS = {
  EMA: { periods: [20, 50, 200] },
  SMA: { periods: [50, 200] },
  RSI: { period: 14 },
  MACD: { fast: 12, slow: 26, signal: 9 },
  BOLLINGER: { period: 20, stdDev: 2 },
  ATR: { period: 14 },
  VOLUME_MA: { period: 20 }
};

// 热度评分权重 (所有市场通用)
export const HEAT_SCORE_WEIGHTS = {
  PRICE_CHANGE: 0.4,
  RELATIVE_VOLUME: 0.3,
  TURNOVER: 0.2,
  VOLATILITY: 0.1
};

// 数据收集配置 - 基于EODHD付费版优化
export const COLLECTION_CONFIG = {
  // 批次大小 (EODHD支持更大批次)
  BATCH_SIZES: {
    US: 20,  // 提高批次大小
    JP: 25,
    HK: 25, 
    CN: 30
  },
  
  // 请求间隔 (毫秒) - EODHD每分钟100次，更宽松
  REQUEST_INTERVALS: {
    US: 1000,   // 1秒 (大幅减少间隔)
    JP: 1000,   // 1秒
    HK: 1000,   // 1秒
    CN: 1000    // 1秒
  },
  
  // 观察池大小限制 (可以支持更多股票)
  WATCHLIST_LIMITS: {
    US: 200,  // 增加观察池大小
    JP: 200,
    HK: 150,
    CN: 300
  },
  
  // 每日调用分配 (总共10万次)
  DAILY_CALL_ALLOCATION: {
    US: 30000,    // 30%
    JP: 20000,    // 20%
    HK: 15000,    // 15%
    CN: 25000,    // 25%
    RESERVE: 10000 // 10% 预留
  }
};

// 缓存配置
export const CACHE_CONFIG = {
  TTL: {
    SNAPSHOT: 300,      // 5分钟
    KLINE: 900,         // 15分钟
    TECHNICAL: 1800,    // 30分钟
    MARKET_OVERVIEW: 600, // 10分钟
    HOT_STOCKS: 300,    // 5分钟
    RANKINGS: 600       // 10分钟
  },
  
  KEYS: {
    SNAPSHOT: 'stock:snapshot:{market}:{symbol}',
    KLINE: 'stock:kline:{market}:{symbol}:{interval}',
    TECHNICAL: 'stock:technical:{market}:{symbol}:{interval}',
    MARKET_OVERVIEW: 'market:overview:{market}',
    HOT_STOCKS: 'market:hot:{market}',
    RANKINGS: 'market:rankings:{market}:{type}'
  }
};

export default {
  SUPPORTED_MARKETS,
  DATA_SOURCES,
  TECHNICAL_PARAMS,
  HEAT_SCORE_WEIGHTS,
  COLLECTION_CONFIG,
  CACHE_CONFIG
};
