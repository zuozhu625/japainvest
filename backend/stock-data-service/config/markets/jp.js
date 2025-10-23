/**
 * 日股市场配置
 * 日本股票市场 (东京证券交易所)
 */

// 日股观察池 - 日经225成分股 + 热门科技股
export const JP_WATCHLIST = [
  // 日经225权重股 (前50只)
  '7203.T',   // トヨタ自動車 (Toyota)
  '6758.T',   // ソニーグループ (Sony Group)
  '9984.T',   // ソフトバンクグループ (SoftBank Group)
  '6861.T',   // キーエンス (Keyence)
  '8035.T',   // 東京エレクトロン (Tokyo Electron)
  '9432.T',   // 日本電信電話 (NTT)
  '4063.T',   // 信越化学工業 (Shin-Etsu Chemical)
  '6954.T',   // ファナック (Fanuc)
  '7974.T',   // 任天堂 (Nintendo)
  '4568.T',   // 第一三共 (Daiichi Sankyo)
  
  // 大型科技股
  '6501.T',   // 日立製作所 (Hitachi)
  '6902.T',   // デンソー (Denso)
  '8058.T',   // 三菱商事 (Mitsubishi Corporation)
  '9983.T',   // ファーストリテイリング (Fast Retailing)
  '4519.T',   // 中外製薬 (Chugai Pharmaceutical)
  '6367.T',   // ダイキン工業 (Daikin Industries)
  '4502.T',   // 武田薬品工業 (Takeda Pharmaceutical)
  '8306.T',   // 三菱UFJフィナンシャル・グループ (MUFG)
  '7267.T',   // ホンダ (Honda)
  '9434.T',   // ソフトバンク (SoftBank Corp)
  
  // 中型成長股
  '4755.T',   // 楽天グループ (Rakuten Group)
  '2914.T',   // 日本たばこ産業 (Japan Tobacco)
  '8411.T',   // みずほフィナンシャルグループ (Mizuho Financial Group)
  '7751.T',   // キヤノン (Canon)
  '6752.T',   // パナソニック ホールディングス (Panasonic Holdings)
  '4523.T',   // エーザイ (Eisai)
  '7733.T',   // オリンパス (Olympus)
  '6098.T',   // リクルートホールディングス (Recruit Holdings)
  '4578.T',   // 大塚ホールディングス (Otsuka Holdings)
  '6273.T',   // SMC
  
  // 新興科技股
  '3659.T',   // ネクソン (Nexon)
  '4385.T',   // メルカリ (Mercari)
  '3765.T',   // ガンホー・オンライン・エンターテイメント (GungHo)
  '2432.T',   // ディー・エヌ・エー (DeNA)
  '3696.T',   // セレス (Ceres)
  '4751.T',   // サイバーエージェント (CyberAgent)
  '3782.T',   // ディー・ディー・エス (DDS)
  '4689.T',   // ヤフー (Yahoo Japan / Z Holdings)
  '4704.T',   // トレンドマイクロ (Trend Micro)
  '6178.T',   // 日本郵政 (Japan Post Holdings)
  
  // 金融股
  '8316.T',   // 三井住友フィナンシャルグループ (SMFG)
  '8604.T',   // 野村ホールディングス (Nomura Holdings)
  '8750.T',   // 第一生命ホールディングス (Dai-ichi Life Holdings)
  '8766.T',   // 東京海上ホールディングス (Tokio Marine Holdings)
  
  // 消费股
  '2802.T',   // 味の素 (Ajinomoto)
  '2503.T',   // キリンホールディングス (Kirin Holdings)
  '2269.T',   // 明治ホールディングス (Meiji Holdings)
  '7201.T',   // 日産自動車 (Nissan Motor)
  '7270.T',   // SUBARU
  '9020.T',   // 東日本旅客鉄道 (JR East)
  '9021.T'    // 西日本旅客鉄道 (JR West)
];

// 主要指数
export const JP_INDICES = [
  { code: 'N225', name: '日経平均株価', symbol: '^N225', description: '日経225指数' },
  { code: 'TOPX', name: '東証株価指数', symbol: '^TPX', description: 'TOPIX指数' },
  { code: 'MOTHERS', name: 'マザーズ指数', symbol: '2516.T', description: 'マザーズ市場指数' },
  { code: 'JASDAQ', name: 'JASDAQ指数', symbol: '2515.T', description: 'JASDAQ総合指数' },
  { code: 'JPX400', name: 'JPX日経400', symbol: '1364.T', description: 'JPX日経インデックス400' }
];

// 主要ETF
export const JP_ETFS = [
  { ticker: '1321.T', name: '日経225連動型上場投資信託', index: 'N225', description: '日経225ETF' },
  { ticker: '1306.T', name: 'TOPIX連動型上場投資信託', index: 'TOPX', description: 'TOPIX ETF' },
  { ticker: '1570.T', name: 'NEXT FUNDS 日経平均レバレッジ・インデックス連動型上場投信', index: 'N225', description: '日経225レバレッジETF' },
  { ticker: '1357.T', name: 'NEXT FUNDS 日経ダブルインバース上場投信', index: 'N225', description: '日経225ダブルインバースETF' },
  { ticker: '2558.T', name: 'MAXIS 米国株式(S&P500)上場投信', index: 'SPX', description: 'S&P500連動ETF' }
];

// 主要板块分类 (东证33业种分类)
export const JP_SECTORS = [
  { sectorId: 'FISHERY', sectorName: '水産・農林業', description: '渔业农林业' },
  { sectorId: 'MINING', sectorName: '鉱業', description: '矿业' },
  { sectorId: 'CONSTRUCTION', sectorName: '建設業', description: '建筑业' },
  { sectorId: 'FOODS', sectorName: '食料品', description: '食品' },
  { sectorId: 'TEXTILES', sectorName: '繊維製品', description: '纺织制品' },
  { sectorId: 'PULP_PAPER', sectorName: 'パルプ・紙', description: '纸浆纸业' },
  { sectorId: 'CHEMICALS', sectorName: '化学', description: '化学' },
  { sectorId: 'PHARMACEUTICAL', sectorName: '医薬品', description: '医药品' },
  { sectorId: 'OIL_COAL', sectorName: '石油・石炭製品', description: '石油煤炭制品' },
  { sectorId: 'RUBBER', sectorName: 'ゴム製品', description: '橡胶制品' },
  { sectorId: 'GLASS', sectorName: 'ガラス・土石製品', description: '玻璃土石制品' },
  { sectorId: 'IRON_STEEL', sectorName: '鉄鋼', description: '钢铁' },
  { sectorId: 'NONFERROUS', sectorName: '非鉄金属', description: '有色金属' },
  { sectorId: 'METAL', sectorName: '金属製品', description: '金属制品' },
  { sectorId: 'MACHINERY', sectorName: '機械', description: '机械' },
  { sectorId: 'ELECTRIC', sectorName: '電気機器', description: '电气设备' },
  { sectorId: 'TRANSPORT_EQUIP', sectorName: '輸送用機器', description: '运输设备' },
  { sectorId: 'PRECISION', sectorName: '精密機器', description: '精密仪器' },
  { sectorId: 'OTHER_PRODUCTS', sectorName: 'その他製品', description: '其他制品' },
  { sectorId: 'ELECTRIC_GAS', sectorName: '電気・ガス業', description: '电力燃气' },
  { sectorId: 'LAND_TRANSPORT', sectorName: '陸運業', description: '陆运业' },
  { sectorId: 'MARINE_TRANSPORT', sectorName: '海運業', description: '海运业' },
  { sectorId: 'AIR_TRANSPORT', sectorName: '空運業', description: '航空业' },
  { sectorId: 'WAREHOUSE', sectorName: '倉庫・運輸関連業', description: '仓储运输' },
  { sectorId: 'INFORMATION', sectorName: '情報・通信業', description: '信息通信' },
  { sectorId: 'WHOLESALE', sectorName: '卸売業', description: '批发业' },
  { sectorId: 'RETAIL', sectorName: '小売業', description: '零售业' },
  { sectorId: 'BANK', sectorName: '銀行業', description: '银行业' },
  { sectorId: 'SECURITIES', sectorName: '証券、商品先物取引業', description: '证券期货' },
  { sectorId: 'INSURANCE', sectorName: '保険業', description: '保险业' },
  { sectorId: 'OTHER_FINANCE', sectorName: 'その他金融業', description: '其他金融' },
  { sectorId: 'REAL_ESTATE', sectorName: '不動産業', description: '房地产' },
  { sectorId: 'SERVICES', sectorName: 'サービス業', description: '服务业' }
];

// 数据源优先级配置
export const JP_DATA_SOURCES = {
  primary: 'yahoo',      // Yahoo Finance Japan
  fallback: 'alpha',     // Alpha Vantage
  alternative: 'stooq'   // Stooq (免费历史数据)
};

// 调度配置 (日本时间)
export const JP_SCHEDULE_CONFIG = {
  // 市场总览数据收集
  marketOverview: {
    cron: '0 9,10,11,13,14,15 * * 1-5', // 9:00, 10:00, 11:00, 13:00, 14:00, 15:00
    timezone: 'Asia/Tokyo'
  },
  
  // 个股数据收集
  stockData: {
    cron: '30 9,10,11,13,14 * * 1-5', // 9:30, 10:30, 11:30, 13:30, 14:30
    timezone: 'Asia/Tokyo'
  },
  
  // 技术指标计算
  technicals: {
    cron: '45 10,11,14,15 * * 1-5',
    timezone: 'Asia/Tokyo'
  },
  
  // 日度数据归档 - 收盘后
  dailyArchive: {
    cron: '30 15 * * 1-5', // 15:30 (收盘后30分钟)
    timezone: 'Asia/Tokyo'
  }
};

export default {
  market: 'JP',
  watchlist: JP_WATCHLIST,
  indices: JP_INDICES,
  etfs: JP_ETFS,
  sectors: JP_SECTORS,
  dataSources: JP_DATA_SOURCES,
  scheduleConfig: JP_SCHEDULE_CONFIG
};
