/**
 * 智能体配置常量
 * 消除魔法数字，统一配置管理
 */

// 热度评分权重
export const HEAT_SCORE_WEIGHTS = {
  // 股票热度评分权重
  EQUITY: {
    RETURN_STD: 0.35,
    RV20: 0.35,
    TURNOVER_STD: 0.20,
    GAP_PCT: 0.10
  },
  
  // 数字货币热度评分权重
  CRYPTO: {
    RET_1H_STD: 0.40,
    VOLATILITY_STD: 0.30,
    TURNOVER_STD: 0.20,
    RELATIVE_VOL_STD: 0.10
  }
};

// 数据阈值
export const DATA_THRESHOLDS = {
  // 最少历史数据天数
  MIN_HISTORICAL_DAYS: 5,
  MIN_HISTORICAL_DAYS_CRYPTO: 3,
  
  // 候选数量限制
  MAX_CANDIDATES: 100,
  
  // 报告长度限制
  MIN_REPORT_CONTENT_LENGTH: 300,
  RECOMMENDED_REPORT_LENGTH: {
    MIN: 600,
    MAX: 1200
  }
};

// 市场配置
export const MARKET_CONFIG = {
  // 股票市场
  EQUITY: {
    US: {
      name: '美股',
      currency: 'USD',
      minMcap: 0, // 临时设为0，因为snapshot表mcapUsd字段为null
      minTurnover: 0, // 临时设为0，因为snapshot表turnoverUsd字段为null
      timezone: 'America/New_York',
      tradingHours: { open: '09:30', close: '16:00' }
    },
    JP: {
      name: '日股',
      currency: 'JPY',
      minMcap: 100000000000, // ¥100B
      minTurnover: 1000000000, // ¥1B
      timezone: 'Asia/Tokyo',
      tradingHours: { open: '09:00', close: '15:00' }
    },
    HK: {
      name: '港股',
      currency: 'HKD',
      minMcap: 5000000000, // HK$5B
      minTurnover: 20000000, // HK$20M
      timezone: 'Asia/Hong_Kong',
      tradingHours: { open: '09:30', close: '16:00' }
    }
  },
  
  // 数字货币市场
  CRYPTO: {
    minMcapUsd: 50000000, // $50M
    minVolumeUsd: 2000000, // $2M
    timezone: 'Asia/Tokyo'
  }
};

// 数据表映射 (Prisma Client使用camelCase访问model)
export const TABLE_MAPPING = {
  EQUITY: {
    US: {
      snapshot: 'factUsStockSnapshot',
      daily: 'factUsStockDaily',
      technical: 'factUsStockTechnical',
      kline: 'factUsStockKline',
      dimension: 'dimUsStock',
      fundamental: null,  // 基本面数据表暂未创建
      event: null         // 事件数据表暂未创建
    },
    JP: {
      snapshot: 'factJpStockSnapshot',
      daily: 'factJpStockDaily',
      technical: 'factJpStockTechnical',
      kline: 'factJpStockKline',
      dimension: 'dimJpStock',
      fundamental: null,  // 基本面数据表暂未创建
      event: null         // 事件数据表暂未创建
    },
    HK: {
      snapshot: 'factHkStockSnapshot',
      daily: 'factHkStockDaily',
      technical: 'factHkStockTechnical',
      kline: 'factHkStockKline',
      dimension: 'dimHkStock',
      fundamental: null,  // 基本面数据表暂未创建
      event: null         // 事件数据表暂未创建
    }
  },
  CRYPTO: {
    daily: 'factCryptoAssetDaily',
    intraday: 'factCryptoAssetIntradayExtended',
    technical: 'cryptoTechnicalIndicator',
    derivatives: 'factCryptoDeriv',
    onchain: 'factCryptoOnchainIntraday',
    events: 'article'
  }
};

// 字段映射（解决不同市场字段名不一致问题）
export const FIELD_MAPPING = {
  EQUITY: {
    US: {
      // Daily表字段
      close: 'closeUsd',
      turnover: 'turnover1d',
      mcap: 'mcapUsd',
      // Snapshot表字段
      currentPrice: 'last',
      turnoverSnapshot: 'turnoverUsd',
      mcapSnapshot: 'mcapUsd'
    },
    JP: {
      // Daily表字段
      close: 'closeJpy',
      turnover: 'turnoverJpy',
      mcap: 'mcapJpy',
      // Snapshot表字段
      currentPrice: 'currentPrice',
      turnoverSnapshot: 'turnoverJpy',
      mcapSnapshot: 'marketCap'
    },
    HK: {
      // Daily表字段
      close: 'closeHkd',
      turnover: 'turnoverHkd',
      mcap: 'mcapHkd',
      // Snapshot表字段
      currentPrice: 'currentPrice',
      turnoverSnapshot: 'turnoverHkd',
      mcapSnapshot: 'marketCap'
    }
  }
};

// 核心资产列表
export const CORE_ASSETS = {
  EQUITY: {
    US: ['AAPL', 'MSFT', 'NVDA', 'AMZN', 'GOOGL', 'META', 'TSLA', 'AVGO', 'AMD'],
    JP: ['7203', '6758', '9984', '6861', '8306', '9433', '6501', '6902'],
    HK: ['0700', '0941', '1299', '2318', '3690', '1810', '2382', '9988']
  },
  CRYPTO: ['BTC', 'ETH', 'BNB', 'SOL', 'XRP', 'ADA', 'AVAX', 'TON', 'DOGE']
};

// 技术指标阈值
export const TECHNICAL_THRESHOLDS = {
  RSI: {
    OVERBOUGHT: 70,
    OVERSOLD: 30
  },
  BB_WIDTH: {
    NARROW: 0.02,
    WIDE: 0.10
  },
  VOLUME: {
    HIGH_MULTIPLE: 2.0,
    LOW_MULTIPLE: 0.5
  }
};

// 作者池
export const AUTHOR_POOLS = {
  EQUITY: [
    '田中 太郎', '佐藤 花子', '鈴木 一郎', '高橋 美咲',
    '山田 健太', '伊藤 由美', '渡辺 正雄', '中村 真理',
    '小林 直樹', '加藤 恵子', '吉田 慎一', '山本 優子'
  ],
  CRYPTO: [
    'デジタルアセットアナリスト',
    '暗号通貨市場専門家',
    'ブロックチェーン技術アナリスト',
    'デジタル資産リサーチャー',
    '暗号通貨投資アドバイザー'
  ]
};

// 缓存配置
export const CACHE_CONFIG = {
  TTL: {
    SHORT: 300,      // 5分钟
    MEDIUM: 1800,    // 30分钟
    LONG: 3600,      // 1小时
    DAILY: 86400     // 24小时
  },
  KEYS: {
    HOT_STOCK: 'stock:hot:',
    HOT_CRYPTO: 'crypto:hot:',
    MARKET_DATA: 'market:data:',
    TECHNICAL_DATA: 'technical:',
    FUNDAMENTAL_DATA: 'fundamental:'
  }
};

// 分析周期
export const ANALYSIS_PERIODS = {
  LOOKBACK_DAYS: {
    SHORT: 7,
    MEDIUM: 30,
    LONG: 90
  },
  HOT_SELECTION_DAYS: 7
};

export default {
  HEAT_SCORE_WEIGHTS,
  DATA_THRESHOLDS,
  MARKET_CONFIG,
  TABLE_MAPPING,
  FIELD_MAPPING,
  CORE_ASSETS,
  TECHNICAL_THRESHOLDS,
  AUTHOR_POOLS,
  CACHE_CONFIG,
  ANALYSIS_PERIODS
};

