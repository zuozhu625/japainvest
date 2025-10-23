/**
 * 数字货币分析服务
 * 实现每日数字货币行情分析的核心逻辑
 * 包括大盘分析、核心币种分析、板块分析等
 */

import DatabaseService from './database.service.js';

class CryptoAnalysisService {
  constructor(databaseService, config = {}) {
    this.dbService = databaseService || new DatabaseService();
    this.config = {
      coreSymbols: config.coreSymbols || ['BTC', 'ETH', 'BNB', 'SOL', 'XRP', 'ADA', 'AVAX', 'TON', 'DOGE'],
      focusSectors: config.focusSectors || 10,
      topNGainers: config.topNGainers || 10,
      topNLosers: config.topNLosers || 10,
      minMcapUsd: config.minMcapUsd || 50000000,
      minVolumeUsd: config.minVolumeUsd || 2000000,
      outputLanguage: config.outputLanguage || 'ja',
      dateFormat: config.dateFormat || 'YYYY年M月D日（ddd）JST',
      fundFlowMethodLabel: config.fundFlowMethodLabel || 'Flow Proxy（当日出来高 / 7日平均 − 1）'
    };
  }

  /**
   * 执行完整的每日分析
   * @param {string} asOfDate - 分析日期 (YYYY-MM-DD)
   * @returns {Object} 完整的分析结果
   */
  async performDailyAnalysis(asOfDate) {
    try {
      console.log(`🔍 开始执行 ${asOfDate} 的每日分析...`);

      // Step 1: 数据完整性检查
      const dataIntegrity = await this.dbService.checkDataIntegrity(asOfDate);
      console.log('📊 数据完整性检查:', dataIntegrity);

      // Step 2: 加载所有必要数据
      const [
        marketOverview,
        coreAssetsData,
        sectorData,
        topGainersLosers,
        fundFlowData
      ] = await Promise.all([
        this.dbService.getMarketOverview(asOfDate),
        this.dbService.getCoreAssetsData(asOfDate, this.config.coreSymbols),
        this.dbService.getSectorData(asOfDate, this.config.focusSectors),
        this.dbService.getTopGainersLosers(asOfDate, this.config.topNGainers, this.config.minMcapUsd, this.config.minVolumeUsd),
        this.dbService.getFundFlowData(asOfDate)
      ]);

      // Step 3: 执行各项分析
      const analysisResults = {
        date: asOfDate,
        marketAnalysis: this.analyzeMarket(marketOverview),
        coreAssetsAnalysis: this.analyzeCoreAssets(coreAssetsData),
        sectorAnalysis: this.analyzeSectors(sectorData),
        rankingAnalysis: this.analyzeRankings(topGainersLosers),
        fundFlowAnalysis: this.analyzeFundFlow(fundFlowData),
        riskAnalysis: this.analyzeRisks(marketOverview, coreAssetsData, fundFlowData),
        dataIntegrity: dataIntegrity
      };

      console.log('✅ 每日分析完成');
      return analysisResults;

    } catch (error) {
      console.error('❌ 每日分析失败:', error);
      throw error;
    }
  }

  /**
   * 大盘分析
   * @param {Object} marketData - 市场数据
   * @returns {Object} 大盘分析结果
   */
  analyzeMarket(marketData) {
    if (!marketData) {
      return {
        summary: '市場データが不足しています',
        details: {},
        alerts: ['市場データが取得できませんでした']
      };
    }

    const analysis = {
      summary: '',
      details: {
        totalMarketCap: this.formatCurrency(marketData.total_mcap_usd),
        totalVolume: this.formatCurrency(marketData.total_volume_usd),
        btcDominance: this.formatPercent(marketData.btc_dominance),
        breadthAdvPct: this.formatPercent(marketData.breadth_adv_pct),
        stablecoinSupply: this.formatCurrency(marketData.stablecoin_supply_usd),
        stablecoinDelta: this.formatCurrency(marketData.stablecoin_delta_24h_usd),
        exchangeNetflow: this.formatCurrency(marketData.ex_netflow_total_usd)
      },
      alerts: []
    };

    // 生成市场概况总结
    const mcapChange = marketData.total_mcap_usd > 0 ? '上昇' : '下落';
    const volumeLevel = marketData.total_volume_usd > 50000000000 ? '高水準' : '低水準';
    const breadthStatus = marketData.breadth_adv_pct > 50 ? '普及上昇' : '集中下落';

    analysis.summary = `時価総額${analysis.details.totalMarketCap}（${mcapChange}）、24時間出来高${analysis.details.totalVolume}（${volumeLevel}）。BTC支配度${analysis.details.btcDominance}、騰落比率${analysis.details.breadthAdvPct}（${breadthStatus}）。`;

    // 风险警报
    if (marketData.breadth_adv_pct < 30) {
      analysis.alerts.push('騰落比率が30%を下回り、市場の下落圧力が強い');
    }
    if (Math.abs(marketData.stablecoin_delta_24h_usd) > 1000000000) {
      analysis.alerts.push('ステーブルコイン供給量の大幅な変動を検出');
    }

    return analysis;
  }

  /**
   * 核心币种分析
   * @param {Array} coreAssetsData - 核心币种数据
   * @returns {Object} 核心币种分析结果
   */
  analyzeCoreAssets(coreAssetsData) {
    if (!coreAssetsData || coreAssetsData.length === 0) {
      return {
        summary: 'コア資産データが不足しています',
        assets: [],
        alerts: ['コア資産データが取得できませんでした']
      };
    }

    const assetsAnalysis = coreAssetsData.map(asset => {
      const analysis = {
        symbol: asset.symbol,
        price: this.formatCurrency(asset.close_usd),
        change1d: this.formatPercent(asset.ret_1d_pct),
        volume: this.formatCurrency(asset.volume_usd),
        technicalSummary: '',
        trendStatus: '',
        momentum: '',
        volatility: '',
        alerts: []
      };

      // 趋势分析
      if (asset.ema20 && asset.ema50 && asset.ema200) {
        if (asset.close_usd > asset.ema20 && asset.ema20 > asset.ema50) {
          analysis.trendStatus = 'EMA20上回り、短期上昇トレンド';
        } else if (asset.close_usd < asset.ema20 && asset.ema20 < asset.ema50) {
          analysis.trendStatus = 'EMA20下回り、短期下落トレンド';
        } else {
          analysis.trendStatus = 'EMA20付近、方向感不明';
        }
      }

      // 动能分析
      if (asset.macd_hist) {
        if (asset.macd_hist > 0) {
          analysis.momentum = `MACD上昇（${asset.macd_hist.toFixed(4)}）`;
        } else {
          analysis.momentum = `MACD下落（${asset.macd_hist.toFixed(4)}）`;
        }
      }

      // RSI分析
      if (asset.rsi14) {
        if (asset.rsi14 > 70) {
          analysis.alerts.push(`RSI過熱圏（${asset.rsi14.toFixed(1)}）`);
        } else if (asset.rsi14 < 30) {
          analysis.alerts.push(`RSI過売圏（${asset.rsi14.toFixed(1)}）`);
        }
      }

      // 波动性分析
      if (asset.bb_width && asset.atr14) {
        const volatilityLevel = asset.bb_width > 0.1 ? '高' : '低';
        analysis.volatility = `ボラティリティ${volatilityLevel}（BB幅:${(asset.bb_width * 100).toFixed(2)}%）`;
      }

      // 生成技术总结
      analysis.technicalSummary = `${analysis.trendStatus}。${analysis.momentum}。${analysis.volatility}`;

      return analysis;
    });

    return {
      summary: `${assetsAnalysis.length}銘柄のコア資産を分析`,
      assets: assetsAnalysis,
      alerts: assetsAnalysis.flatMap(a => a.alerts)
    };
  }

  /**
   * 板块分析
   * @param {Array} sectorData - 板块数据
   * @returns {Object} 板块分析结果
   */
  analyzeSectors(sectorData) {
    if (!sectorData || sectorData.length === 0) {
      return {
        summary: 'セクターデータが不足しています',
        sectors: [],
        insights: []
      };
    }

    const sectorsAnalysis = sectorData.map(sector => ({
      name: sector.sector_name,
      retCapW: this.formatPercent(sector.ret_1d_capw),
      retEqW: this.formatPercent(sector.ret_1d_eqw),
      flowProxy: this.formatPercent(sector.flow_proxy_pct),
      turnover: this.formatCurrency(sector.turnover_usd),
      sampleSize: sector.sample_size,
      interpretation: this.interpretSectorPerformance(sector)
    }));

    // 生成洞察
    const insights = [];
    const avgCapW = sectorData.reduce((sum, s) => sum + (s.ret_1d_capw || 0), 0) / sectorData.length;
    const avgEqW = sectorData.reduce((sum, s) => sum + (s.ret_1d_eqw || 0), 0) / sectorData.length;

    if (avgEqW > avgCapW) {
      insights.push('等権重 > 加重平均：小型銘柄主導の普及上昇');
    } else if (avgCapW > avgEqW) {
      insights.push('加重平均 > 等権重：大型銘柄主導の集中上昇');
    }

    const positiveFlowSectors = sectorData.filter(s => s.flow_proxy_pct > 0).length;
    insights.push(`${positiveFlowSectors}/${sectorData.length}セクターで資金流入（${this.config.fundFlowMethodLabel}）`);

    return {
      summary: `${sectorData.length}セクターを分析、上位パフォーマンス`,
      sectors: sectorsAnalysis,
      insights: insights
    };
  }

  /**
   * 涨跌幅排行分析
   * @param {Object} rankingData - 排行数据
   * @returns {Object} 排行分析结果
   */
  analyzeRankings(rankingData) {
    const { gainers = [], losers = [] } = rankingData;

    const gainersFormatted = gainers.map(g => ({
      symbol: g.symbol,
      change1d: this.formatPercent(g.ret_1d_pct),
      volume: this.formatCurrency(g.volume_usd),
      rv20: g.rv20 ? g.rv20.toFixed(2) : 'N/A'
    }));

    const losersFormatted = losers.map(l => ({
      symbol: l.symbol,
      change1d: this.formatPercent(l.ret_1d_pct),
      volume: this.formatCurrency(l.volume_usd),
      rv20: l.rv20 ? l.rv20.toFixed(2) : 'N/A'
    }));

    return {
      summary: `上昇${gainers.length}銘柄、下落${losers.length}銘柄（最小時価総額$${this.config.minMcapUsd / 1000000}M、最小出来高$${this.config.minVolumeUsd / 1000000}M）`,
      topGainers: gainersFormatted,
      topLosers: losersFormatted
    };
  }

  /**
   * 资金流向分析
   * @param {Object} fundFlowData - 资金流向数据
   * @returns {Object} 资金流向分析结果
   */
  analyzeFundFlow(fundFlowData) {
    const { market = {}, contracts = {} } = fundFlowData;

    const analysis = {
      summary: '',
      stablecoinFlow: '',
      exchangeFlow: '',
      contractsFlow: '',
      triangleConsistency: '',
      alerts: []
    };

    // 稳定币流向分析
    if (market.stablecoin_delta_24h_usd) {
      const delta = market.stablecoin_delta_24h_usd;
      const direction = delta > 0 ? '流入' : '流出';
      analysis.stablecoinFlow = `ステーブルコイン${direction}${this.formatCurrency(Math.abs(delta))}`;
    }

    // 交易所净流分析
    if (market.ex_netflow_total_usd) {
      const netflow = market.ex_netflow_total_usd;
      const direction = netflow > 0 ? '流入' : '流出';
      analysis.exchangeFlow = `取引所${direction}${this.formatCurrency(Math.abs(netflow))}`;
    }

    // 合约层分析
    if (contracts.avg_funding_rate !== undefined) {
      const fundingStatus = contracts.avg_funding_rate > 0.01 ? '強気' : 
                           contracts.avg_funding_rate < -0.01 ? '弱気' : '中立';
      analysis.contractsFlow = `資金調達率${this.formatPercent(contracts.avg_funding_rate)}（${fundingStatus}）、OI${this.formatCurrency(contracts.total_oi_usd)}`;
    }

    // 三角一致性分析
    const stablecoinPositive = market.stablecoin_delta_24h_usd > 0;
    const exchangePositive = market.ex_netflow_total_usd > 0;
    const contractsPositive = contracts.avg_oi_change_pct > 0;

    if (stablecoinPositive && exchangePositive && contractsPositive) {
      analysis.triangleConsistency = '三角一致：ステーブルコイン増 + 取引所流入 + OI上昇 → リスク選好上昇';
    } else if (!stablecoinPositive && !exchangePositive && !contractsPositive) {
      analysis.triangleConsistency = '三角一致：ステーブルコイン減 + 取引所流出 + OI下落 → リスク回避';
    } else {
      analysis.triangleConsistency = '三角背離：資金フローに不一致、注意が必要';
      analysis.alerts.push('資金フロー指標間で背離を検出');
    }

    analysis.summary = `${analysis.stablecoinFlow}、${analysis.exchangeFlow}。${analysis.contractsFlow}。${analysis.triangleConsistency}`;

    return analysis;
  }

  /**
   * 风险分析
   * @param {Object} marketData - 市场数据
   * @param {Array} coreAssetsData - 核心资产数据
   * @param {Object} fundFlowData - 资金流向数据
   * @returns {Object} 风险分析结果
   */
  analyzeRisks(marketData, coreAssetsData, fundFlowData) {
    const risks = [];
    const { contracts = {} } = fundFlowData;

    // 技术指标风险
    if (coreAssetsData) {
      const overheatedAssets = coreAssetsData.filter(asset => asset.rsi14 > 70);
      if (overheatedAssets.length > 0) {
        risks.push(`${overheatedAssets.map(a => a.symbol).join(', ')}でRSI過熱圏（>70）`);
      }

      const highVolatilityAssets = coreAssetsData.filter(asset => asset.bb_width > 0.15);
      if (highVolatilityAssets.length > 0) {
        risks.push(`${highVolatilityAssets.map(a => a.symbol).join(', ')}で高ボラティリティ（BB幅>15%）`);
      }
    }

    // 市场广度风险
    if (marketData && marketData.breadth_adv_pct < 30) {
      risks.push('市場の騰落比率30%未満、下落圧力強い');
    }

    // 合约风险
    if (contracts.avg_funding_rate > 0.02) {
      risks.push('資金調達率高水準（>2%）、ロングポジション過熱');
    }

    // 流动性风险
    if (marketData && marketData.total_volume_usd < 30000000000) {
      risks.push('24時間出来高$30B未満、流動性不足');
    }

    return {
      summary: risks.length > 0 ? `${risks.length}項目のリスク要因を検出` : 'リスク要因は限定的',
      risks: risks,
      riskLevel: risks.length > 3 ? '高' : risks.length > 1 ? '中' : '低'
    };
  }

  /**
   * 板块表现解读
   * @param {Object} sector - 板块数据
   * @returns {string} 解读结果
   */
  interpretSectorPerformance(sector) {
    const capW = sector.ret_1d_capw || 0;
    const eqW = sector.ret_1d_eqw || 0;
    const flow = sector.flow_proxy_pct || 0;

    if (eqW > capW && flow > 0) {
      return '小型銘柄主導、資金流入';
    } else if (capW > eqW && flow > 0) {
      return '大型銘柄主導、資金流入';
    } else if (flow < 0) {
      return '資金流出圧力';
    } else {
      return '方向感不明';
    }
  }

  /**
   * 格式化货币
   * @param {number} value - 数值
   * @returns {string} 格式化后的货币字符串
   */
  formatCurrency(value) {
    if (!value || isNaN(value)) return 'N/A';
    
    if (Math.abs(value) >= 1e12) {
      return `$${(value / 1e12).toFixed(1)}T`;
    } else if (Math.abs(value) >= 1e9) {
      return `$${(value / 1e9).toFixed(1)}B`;
    } else if (Math.abs(value) >= 1e6) {
      return `$${(value / 1e6).toFixed(1)}M`;
    } else if (Math.abs(value) >= 1e3) {
      return `$${(value / 1e3).toFixed(1)}K`;
    } else {
      return `$${value.toFixed(2)}`;
    }
  }

  /**
   * 格式化百分比
   * @param {number} value - 数值
   * @returns {string} 格式化后的百分比字符串
   */
  formatPercent(value) {
    if (!value || isNaN(value)) return 'N/A';
    return `${value.toFixed(2)}%`;
  }

  /**
   * 关闭服务
   */
  async close() {
    await this.dbService.disconnect();
  }
}

export default CryptoAnalysisService;