/**
 * A股市场配置
 * 中国大陆股票市场 (上海证券交易所 + 深圳证券交易所)
 */

// A股观察池 - 沪深300成分股 + 科创板热门股
export const CN_WATCHLIST = [
  // 沪深300权重股 (前100只)
  '000001.SZ', // 平安银行
  '000002.SZ', // 万科A
  '000858.SZ', // 五粮液
  '000895.SZ', // 双汇发展
  '002415.SZ', // 海康威视
  '002594.SZ', // 比亚迪
  '002714.SZ', // 牧原股份
  '300059.SZ', // 东方财富
  '300750.SZ', // 宁德时代
  '600000.SH', // 浦发银行
  
  // 科技龙头股
  '600036.SH', // 招商银行
  '600519.SH', // 贵州茅台
  '600887.SH', // 伊利股份
  '000858.SZ', // 五粮液
  '002304.SZ', // 洋河股份
  '600276.SH', // 恒瑞医药
  '000568.SZ', // 泸州老窖
  '002352.SZ', // 顺丰控股
  '000063.SZ', // 中兴通讯
  '002230.SZ', // 科大讯飞
  
  // 新能源汽车产业链
  '002594.SZ', // 比亚迪
  '300750.SZ', // 宁德时代
  '002460.SZ', // 赣锋锂业
  '300014.SZ', // 亿纬锂能
  '002812.SZ', // 恩捷股份
  '300207.SZ', // 欣旺达
  '688981.SH', // 中芯国际
  '688036.SH', // 传音控股
  '688599.SH', // 天合光能
  '688223.SH', // 晶科能源
  
  // 医药生物
  '600276.SH', // 恒瑞医药
  '000661.SZ', // 长春高新
  '300760.SZ', // 迈瑞医疗
  '002821.SZ', // 凯莱英
  '300122.SZ', // 智飞生物
  '603259.SH', // 药明康德
  '688111.SH', // 金山办公
  '300015.SZ', // 爱尔眼科
  '002007.SZ', // 华兰生物
  '300142.SZ', // 沃森生物
  
  // 消费股
  '600519.SH', // 贵州茅台
  '000858.SZ', // 五粮液
  '600887.SH', // 伊利股份
  '000568.SZ', // 泸州老窖
  '002304.SZ', // 洋河股份
  '600809.SH', // 山西汾酒
  '000596.SZ', // 古井贡酒
  '603288.SH', // 海天味业
  '002508.SZ', // 老板电器
  '000895.SZ', // 双汇发展
  
  // 金融股
  '600036.SH', // 招商银行
  '000001.SZ', // 平安银行
  '600000.SH', // 浦发银行
  '601318.SH', // 中国平安
  '601166.SH', // 兴业银行
  '000002.SZ', // 万科A
  '600030.SH', // 中信证券
  '000776.SZ', // 广发证券
  '002736.SZ', // 国信证券
  '600837.SH', // 海通证券
  
  // 科创板明星股
  '688981.SH', // 中芯国际
  '688111.SH', // 金山办公
  '688036.SH', // 传音控股
  '688599.SH', // 天合光能
  '688223.SH', // 晶科能源
  '688169.SH', // 石头科技
  '688396.SH', // 华润微
  '688012.SH', // 中微公司
  '688126.SH', // 沪硅产业
  '688561.SH', // 奇安信
  
  // 互联网科技
  '000063.SZ', // 中兴通讯
  '002230.SZ', // 科大讯飞
  '300059.SZ', // 东方财富
  '002475.SZ', // 立讯精密
  '002241.SZ', // 歌尔股份
  '300454.SZ', // 深信服
  '300496.SZ', // 中科创达
  '002938.SZ', // 鹏鼎控股
  '300782.SZ', // 卓胜微
  '688088.SH', // 虹软科技
  
  // 新材料
  '002812.SZ', // 恩捷股份
  '300207.SZ', // 欣旺达
  '002460.SZ', // 赣锋锂业
  '300014.SZ', // 亿纬锂能
  '002709.SZ', // 天赐材料
  '300073.SZ', // 当升科技
  '300568.SZ', // 星源材质
  '002466.SZ', // 天齐锂业
  '300750.SZ', // 宁德时代
  '688005.SH', // 容百科技
  
  // 基建地产
  '000002.SZ', // 万科A
  '000001.SZ', // 平安银行
  '600048.SH', // 保利发展
  '001979.SZ', // 招商蛇口
  '600383.SH', // 金地集团
  '000069.SZ', // 华侨城A
  '600340.SH', // 华夏幸福
  '002142.SZ', // 宁波银行
  '600926.SH', // 杭州银行
  '002142.SZ'  // 宁波银行
];

// 主要指数
export const CN_INDICES = [
  { code: 'SHCOMP', name: '上证综合指数', symbol: '000001.SS', description: '上证综指' },
  { code: 'SZCOMP', name: '深证成份指数', symbol: '399001.SZ', description: '深证成指' },
  { code: 'CSI300', name: '沪深300指数', symbol: '000300.SS', description: '沪深300' },
  { code: 'CSI500', name: '中证500指数', symbol: '000905.SS', description: '中证500' },
  { code: 'CHINEXT', name: '创业板指数', symbol: '399006.SZ', description: '创业板指' },
  { code: 'STAR50', name: '科创50指数', symbol: '000688.SS', description: '科创50' }
];

// 主要ETF
export const CN_ETFS = [
  { ticker: '510300.SH', name: '华泰柏瑞沪深300ETF', index: 'CSI300', description: '沪深300ETF' },
  { ticker: '159919.SZ', name: '嘉实沪深300ETF', index: 'CSI300', description: '沪深300ETF' },
  { ticker: '510500.SH', name: '南方中证500ETF', index: 'CSI500', description: '中证500ETF' },
  { ticker: '159915.SZ', name: '易方达创业板ETF', index: 'CHINEXT', description: '创业板ETF' },
  { ticker: '588000.SH', name: '华夏科创50ETF', index: 'STAR50', description: '科创50ETF' },
  { ticker: '512100.SH', name: '南方中证1000ETF', index: 'CSI1000', description: '中证1000ETF' }
];

// 主要板块分类 (申万一级行业)
export const CN_SECTORS = [
  { sectorId: 'AGRICULTURE', sectorName: '农林牧渔', description: '农业、林业、畜牧业、渔业' },
  { sectorId: 'MINING', sectorName: '采掘', description: '煤炭开采、石油开采、有色金属开采等' },
  { sectorId: 'CHEMICALS', sectorName: '化工', description: '基础化工、化学制品等' },
  { sectorId: 'STEEL', sectorName: '钢铁', description: '钢铁冶炼及压延加工' },
  { sectorId: 'NONFERROUS', sectorName: '有色金属', description: '有色金属冶炼及压延加工' },
  { sectorId: 'ELECTRONICS', sectorName: '电子', description: '电子元器件、电子设备制造' },
  { sectorId: 'HOME_APPLIANCES', sectorName: '家用电器', description: '白色家电、小家电等' },
  { sectorId: 'FOOD_BEVERAGE', sectorName: '食品饮料', description: '食品加工、饮料制造' },
  { sectorId: 'TEXTILES', sectorName: '纺织服装', description: '纺织业、服装制造' },
  { sectorId: 'LIGHT_MANUFACTURING', sectorName: '轻工制造', description: '造纸、包装印刷等' },
  { sectorId: 'MEDICINE', sectorName: '医药生物', description: '化学制药、生物制药、医疗器械' },
  { sectorId: 'UTILITIES', sectorName: '公用事业', description: '电力、燃气、水务' },
  { sectorId: 'TRANSPORTATION', sectorName: '交通运输', description: '铁路、公路、航空、港口' },
  { sectorId: 'REAL_ESTATE', sectorName: '房地产', description: '房地产开发、物业管理' },
  { sectorId: 'COMMERCE_TRADE', sectorName: '商业贸易', description: '零售、批发贸易' },
  { sectorId: 'LEISURE_SERVICES', sectorName: '休闲服务', description: '旅游、餐饮、娱乐' },
  { sectorId: 'COMPREHENSIVE', sectorName: '综合', description: '多元化经营' },
  { sectorId: 'CONSTRUCTION', sectorName: '建筑材料', description: '水泥、玻璃、建筑装饰' },
  { sectorId: 'MACHINERY', sectorName: '机械设备', description: '通用设备、专用设备' },
  { sectorId: 'DEFENSE', sectorName: '国防军工', description: '航空航天、兵器装备' },
  { sectorId: 'COMPUTER', sectorName: '计算机', description: '计算机设备、软件开发' },
  { sectorId: 'MEDIA', sectorName: '传媒', description: '互联网传媒、文化传媒' },
  { sectorId: 'TELECOM', sectorName: '通信', description: '通信设备、通信运营' },
  { sectorId: 'BANKING', sectorName: '银行', description: '商业银行' },
  { sectorId: 'NON_BANK_FINANCE', sectorName: '非银金融', description: '证券、保险、信托等' },
  { sectorId: 'AUTOMOTIVE', sectorName: '汽车', description: '汽车整车、汽车零部件' },
  { sectorId: 'CONSTRUCTION_DECORATION', sectorName: '建筑装饰', description: '建筑施工、装饰装修' },
  { sectorId: 'ENVIRONMENTAL', sectorName: '环保', description: '环保设备、环保服务' },
  { sectorId: 'BEAUTY_CARE', sectorName: '美容护理', description: '化妆品、个人护理' }
];

// 数据源优先级配置
export const CN_DATA_SOURCES = {
  primary: 'sina',       // 新浪财经
  fallback: 'yahoo',     // Yahoo Finance
  alternative: 'tencent' // 腾讯财经
};

// 调度配置 (北京时间)
export const CN_SCHEDULE_CONFIG = {
  // 市场总览数据收集
  marketOverview: {
    cron: '0 9,10,11,13,14,15 * * 1-5', // 9:00, 10:00, 11:00, 13:00, 14:00, 15:00
    timezone: 'Asia/Shanghai'
  },
  
  // 个股数据收集
  stockData: {
    cron: '30 9,10,11,13,14 * * 1-5', // 9:30, 10:30, 11:30, 13:30, 14:30
    timezone: 'Asia/Shanghai'
  },
  
  // 技术指标计算
  technicals: {
    cron: '45 10,11,14,15 * * 1-5',
    timezone: 'Asia/Shanghai'
  },
  
  // 日度数据归档 - 收盘后
  dailyArchive: {
    cron: '30 15 * * 1-5', // 15:30 (收盘后30分钟)
    timezone: 'Asia/Shanghai'
  }
};

export default {
  market: 'CN',
  watchlist: CN_WATCHLIST,
  indices: CN_INDICES,
  etfs: CN_ETFS,
  sectors: CN_SECTORS,
  dataSources: CN_DATA_SOURCES,
  scheduleConfig: CN_SCHEDULE_CONFIG
};
