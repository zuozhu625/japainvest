/**
 * 港股市场配置
 * 香港股票市场 (香港交易所)
 */

// 港股观察池 - 恒生指数成分股 + 热门中概股
export const HK_WATCHLIST = [
  // 恒生指数权重股
  '0700.HK',  // 腾讯控股 (Tencent)
  '0941.HK',  // 中国移动 (China Mobile)
  '0005.HK',  // 汇丰控股 (HSBC Holdings)
  '1299.HK',  // 友邦保险 (AIA Group)
  '2318.HK',  // 中国平安 (Ping An Insurance)
  '1398.HK',  // 工商银行 (ICBC)
  '0388.HK',  // 香港交易所 (HKEX)
  '3690.HK',  // 美团-W (Meituan)
  '2628.HK',  // 中国人寿 (China Life Insurance)
  '0883.HK',  // 中国海洋石油 (CNOOC)
  
  // 科技股
  '9988.HK',  // 阿里巴巴-SW (Alibaba)
  '1810.HK',  // 小米集团-W (Xiaomi)
  '0992.HK',  // 联想集团 (Lenovo Group)
  '1024.HK',  // 快手-W (Kuaishou)
  '2382.HK',  // 舜宇光学科技 (Sunny Optical)
  '0981.HK',  // 中芯国际 (SMIC)
  '2020.HK',  // 安踏体育 (ANTA Sports)
  '1833.HK',  // 平安好医生 (Ping An Good Doctor)
  '6618.HK',  // 京东健康 (JD Health)
  '9618.HK',  // 京东集团-SW (JD.com)
  
  // 金融股
  '0939.HK',  // 建设银行 (CCB)
  '3988.HK',  // 中国银行 (Bank of China)
  '2388.HK',  // 中银香港 (BOC Hong Kong)
  '0011.HK',  // 恒生银行 (Hang Seng Bank)
  '2328.HK',  // 中国财险 (PICC P&C)
  '6030.HK',  // 中信证券 (CITIC Securities)
  '2899.HK',  // 紫金矿业 (Zijin Mining)
  '1288.HK',  // 农业银行 (ABC)
  '2018.HK',  // 瑞声科技 (AAC Technologies)
  '1109.HK',  // 华润置地 (China Resources Land)
  
  // 地产股
  '0016.HK',  // 新鸿基地产 (Sun Hung Kai Properties)
  '1997.HK',  // 九龙仓置业 (Wharf REIC)
  '0012.HK',  // 恒基地产 (Henderson Land)
  '0101.HK',  // 恒隆地产 (Hang Lung Properties)
  '0017.HK',  // 新世界发展 (New World Development)
  
  // 能源股
  '0857.HK',  // 中国石油股份 (PetroChina)
  '0386.HK',  // 中国石油化工股份 (Sinopec Corp)
  '2688.HK',  // 新奥能源 (ENN Energy)
  '1088.HK',  // 中国神华 (China Shenhua Energy)
  
  // 消费股
  '0291.HK',  // 华润啤酒 (China Resources Beer)
  '0151.HK',  // 中国旺旺 (Want Want China)
  '1044.HK',  // 恒安国际 (Hengan International)
  '2319.HK',  // 蒙牛乳业 (China Mengniu Dairy)
  '1177.HK',  // 中国生物制药 (China Biologic Products)
  
  // 工业股
  '0175.HK',  // 吉利汽车 (Geely Automobile)
  '2333.HK',  // 长城汽车 (Great Wall Motor)
  '1211.HK',  // 比亚迪股份 (BYD Company)
  '0868.HK',  // 信义玻璃 (Xinyi Glass)
  '1919.HK',  // 中远海控 (COSCO SHIPPING Holdings)
  
  // 医药股
  '1093.HK',  // 石药集团 (CSPC Pharmaceutical Group)
  '3323.HK',  // 中国建材 (China National Building Material)
  '0267.HK',  // 中信股份 (CITIC)
  '1928.HK',  // 金沙中国有限公司 (Sands China)
  '0027.HK'   // 银河娱乐 (Galaxy Entertainment Group)
];

// 主要指数
export const HK_INDICES = [
  { code: 'HSI', name: '恒生指数', symbol: '^HSI', description: '恒生指数' },
  { code: 'HSCEI', name: '恒生国企指数', symbol: '^HSCE', description: '恒生中国企业指数' },
  { code: 'HSTECH', name: '恒生科技指数', symbol: 'HSTECH.HI', description: '恒生科技指数' },
  { code: 'HSMB', name: '恒生中型股指数', symbol: 'HSMB.HI', description: '恒生中型股指数' },
  { code: 'HSSI', name: '恒生小型股指数', symbol: 'HSSI.HI', description: '恒生小型股指数' }
];

// 主要ETF
export const HK_ETFS = [
  { ticker: '2800.HK', name: '盈富基金', index: 'HSI', description: '恒生指数ETF' },
  { ticker: '2828.HK', name: '恒生H股ETF', index: 'HSCEI', description: '恒生国企指数ETF' },
  { ticker: '3188.HK', name: 'CAM恒生指数ETF', index: 'HSI', description: '恒生指数ETF' },
  { ticker: '2822.HK', name: 'CSOP恒生指数ETF', index: 'HSI', description: '恒生指数ETF' },
  { ticker: '3067.HK', name: 'SPDR金ETF', index: 'GOLD', description: '黄金ETF' }
];

// 主要板块分类 (港交所行业分类)
export const HK_SECTORS = [
  { sectorId: 'ENERGY', sectorName: '能源业', description: '石油天然气、煤炭等' },
  { sectorId: 'MATERIALS', sectorName: '原材料业', description: '化工、钢铁、有色金属等' },
  { sectorId: 'INDUSTRIALS', sectorName: '工业', description: '机械、运输、建筑等' },
  { sectorId: 'CONSUMER_DISCRETIONARY', sectorName: '非必需消费品', description: '汽车、零售、娱乐等' },
  { sectorId: 'CONSUMER_STAPLES', sectorName: '必需消费品', description: '食品饮料、日用品等' },
  { sectorId: 'HEALTHCARE', sectorName: '医疗保健', description: '医药、医疗设备等' },
  { sectorId: 'FINANCIALS', sectorName: '金融业', description: '银行、保险、证券等' },
  { sectorId: 'INFORMATION_TECHNOLOGY', sectorName: '资讯科技业', description: '软件、硬件、互联网等' },
  { sectorId: 'TELECOMMUNICATION', sectorName: '电讯业', description: '电信运营商等' },
  { sectorId: 'UTILITIES', sectorName: '公用事业', description: '电力、燃气、水务等' },
  { sectorId: 'REAL_ESTATE', sectorName: '地产建筑业', description: '房地产开发、建筑等' }
];

// 股票与板块映射
export const HK_STOCK_SECTOR_MAPPING = {
  // 科技股
  '0700.HK': 'INFORMATION_TECHNOLOGY',  // 腾讯
  '9988.HK': 'INFORMATION_TECHNOLOGY',  // 阿里巴巴
  '3690.HK': 'INFORMATION_TECHNOLOGY',  // 美团
  '1810.HK': 'INFORMATION_TECHNOLOGY',  // 小米
  '1024.HK': 'INFORMATION_TECHNOLOGY',  // 快手
  
  // 金融股
  '0005.HK': 'FINANCIALS',  // 汇丰
  '1398.HK': 'FINANCIALS',  // 工商银行
  '0939.HK': 'FINANCIALS',  // 建设银行
  '2318.HK': 'FINANCIALS',  // 中国平安
  '1299.HK': 'FINANCIALS',  // 友邦保险
  
  // 能源股
  '0857.HK': 'ENERGY',      // 中石油
  '0386.HK': 'ENERGY',      // 中石化
  '0883.HK': 'ENERGY',      // 中海油
  
  // 地产股
  '0016.HK': 'REAL_ESTATE', // 新鸿基地产
  '0012.HK': 'REAL_ESTATE', // 恒基地产
  '1109.HK': 'REAL_ESTATE', // 华润置地
  
  // 消费股
  '0291.HK': 'CONSUMER_STAPLES',        // 华润啤酒
  '2319.HK': 'CONSUMER_STAPLES',        // 蒙牛乳业
  '0151.HK': 'CONSUMER_STAPLES',        // 中国旺旺
  
  // 工业股
  '0175.HK': 'CONSUMER_DISCRETIONARY',  // 吉利汽车
  '1211.HK': 'CONSUMER_DISCRETIONARY',  // 比亚迪
  '2333.HK': 'CONSUMER_DISCRETIONARY'   // 长城汽车
};

// 数据源优先级配置
export const HK_DATA_SOURCES = {
  primary: 'yahoo',      // Yahoo Finance
  fallback: 'sina',      // 新浪财经
  alternative: 'alpha'   // Alpha Vantage
};

// 调度配置 (香港时间)
export const HK_SCHEDULE_CONFIG = {
  // 市场总览数据收集
  marketOverview: {
    cron: '0 9,10,11,13,14,15,16 * * 1-5', // 9:00, 10:00, 11:00, 13:00, 14:00, 15:00, 16:00
    timezone: 'Asia/Hong_Kong'
  },
  
  // 个股数据收集
  stockData: {
    cron: '30 9,10,11,13,14,15 * * 1-5', // 9:30, 10:30, 11:30, 13:30, 14:30, 15:30
    timezone: 'Asia/Hong_Kong'
  },
  
  // 技术指标计算
  technicals: {
    cron: '45 10,11,14,15 * * 1-5',
    timezone: 'Asia/Hong_Kong'
  },
  
  // 日度数据归档 - 收盘后
  dailyArchive: {
    cron: '30 16 * * 1-5', // 16:30 (收盘后30分钟)
    timezone: 'Asia/Hong_Kong'
  }
};

export default {
  market: 'HK',
  watchlist: HK_WATCHLIST,
  indices: HK_INDICES,
  etfs: HK_ETFS,
  sectors: HK_SECTORS,
  stockSectorMapping: HK_STOCK_SECTOR_MAPPING,
  dataSources: HK_DATA_SOURCES,
  scheduleConfig: HK_SCHEDULE_CONFIG
};
