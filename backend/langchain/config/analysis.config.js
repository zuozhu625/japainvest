module.exports = {
  // 核心币种配置
  coreSymbols: [
    'BTC', 'ETH', 'BNB', 'SOL', 'XRP', 
    'ADA', 'AVAX', 'TON', 'DOGE'
  ],
  
  // 分析参数
  focusSectors: 10,
  topNGainers: 10,
  topNLosers: 10,
  minMcapUsd: 50000000,
  minVolumeUsd: 2000000,
  
  // 输出配置
  outputLanguage: 'ja',
  dateFormat: 'YYYY年M月D日（ddd）JST',
  fundFlowMethodLabel: 'Flow Proxy（当日出来高 / 7日平均 − 1）',
  
  // 报告配置
  report: {
    titleMaxLength: 100,
    summaryMinLength: 150,
    summaryMaxLength: 220,
    contentMinLength: 600,
    contentMaxLength: 1200,
    authors: [
      '高橋美咲', '佐藤健', '中村遙', '田中陽介', '鈴木彩',
      '山本直樹', '小林優', '斎藤凛', '松本光', '加藤玲奈',
      '伊藤翼', '渡辺海斗', '石井琴音', '森田悠', '清水葵',
      '阿部徹', '橋本紗季', '岡本玲央', '長谷川潤', '近藤陽'
    ]
  }
};