/**
 * 日语报告生成器
 * 将分析结果转换为符合要求的日语JSON格式报告
 */

import moment from 'moment';
import 'moment/locale/ja.js';

class ReportGeneratorService {
  constructor() {
    this.authors = [
      "高橋美咲", "佐藤健", "中村遙", "田中陽介", "鈴木彩",
      "山本直樹", "小林優", "斎藤凛", "松本光", "加藤玲奈",
      "伊藤翼", "渡辺海斗", "石井琴音", "森田悠", "清水葵",
      "阿部徹", "橋本紗季", "岡本玲央", "長谷川潤", "近藤陽"
    ];
    
    moment.locale('ja');
  }

  /**
   * 生成完整的日语分析报告
   * @param {Object} analysisResults - 分析结果
   * @returns {Object} JSON格式的日语报告
   */
  generateReport(analysisResults) {
    try {
      const { date, marketAnalysis, coreAssetsAnalysis, sectorAnalysis, 
              rankingAnalysis, fundFlowAnalysis, riskAnalysis, dataIntegrity } = analysisResults;

      // 格式化日期
      const formattedDate = this.formatJapaneseDate(date);
      
      // 生成标题
      const title = this.generateTitle(formattedDate, marketAnalysis, coreAssetsAnalysis);
      
      // 生成摘要
      const summary = this.generateSummary(marketAnalysis, coreAssetsAnalysis, sectorAnalysis, fundFlowAnalysis);
      
      // 生成正文内容
      const content = this.generateContent(
        formattedDate, marketAnalysis, coreAssetsAnalysis, 
        sectorAnalysis, rankingAnalysis, fundFlowAnalysis, 
        riskAnalysis, dataIntegrity
      );
      
      // 随机选择作者
      const author = this.getRandomAuthor();

      return {
        title,
        summary,
        content,
        author
      };

    } catch (error) {
      console.error('❌ 报告生成失败:', error);
      throw error;
    }
  }

  /**
   * 生成标题
   * @param {string} formattedDate - 格式化的日期
   * @param {Object} marketAnalysis - 市场分析
   * @param {Object} coreAssetsAnalysis - 核心资产分析
   * @returns {string} 标题
   */
  generateTitle(formattedDate, marketAnalysis, coreAssetsAnalysis) {
    let keyPoints = [];

    // 从市场分析提取关键点
    if (marketAnalysis.details.btcDominance) {
      const btcDom = parseFloat(marketAnalysis.details.btcDominance.replace('%', ''));
      if (btcDom > 60) {
        keyPoints.push('BTC支配度高水準');
      } else if (btcDom < 40) {
        keyPoints.push('アルト優勢');
      }
    }

    // 从核心资产分析提取关键点
    if (coreAssetsAnalysis.assets && coreAssetsAnalysis.assets.length > 0) {
      const btcAsset = coreAssetsAnalysis.assets.find(a => a.symbol === 'BTC');
      if (btcAsset) {
        if (btcAsset.trendStatus.includes('EMA20上回り')) {
          keyPoints.push('BTC上昇トレンド');
        } else if (btcAsset.trendStatus.includes('EMA20下回り')) {
          keyPoints.push('BTC調整局面');
        }
      }
    }

    // 如果没有关键点，使用默认描述
    if (keyPoints.length === 0) {
      keyPoints.push('市場動向分析');
    }

    return `暗号資産デイリー｜${formattedDate}：${keyPoints.join('、')}`;
  }

  /**
   * 生成摘要
   * @param {Object} marketAnalysis - 市场分析
   * @param {Object} coreAssetsAnalysis - 核心资产分析
   * @param {Object} sectorAnalysis - 板块分析
   * @param {Object} fundFlowAnalysis - 资金流向分析
   * @returns {string} 摘要
   */
  generateSummary(marketAnalysis, coreAssetsAnalysis, sectorAnalysis, fundFlowAnalysis) {
    let summaryParts = [];

    // 市场概况
    if (marketAnalysis.details) {
      summaryParts.push(`時価総額は${marketAnalysis.details.totalMarketCap}、24時間出来高は${marketAnalysis.details.totalVolume}`);
    }

    // 核心资产表现
    if (coreAssetsAnalysis.assets) {
      const btc = coreAssetsAnalysis.assets.find(a => a.symbol === 'BTC');
      const eth = coreAssetsAnalysis.assets.find(a => a.symbol === 'ETH');
      
      if (btc) {
        summaryParts.push(`BTCは${btc.change1d}で${btc.trendStatus.split('、')[0]}`);
      }
      if (eth) {
        summaryParts.push(`ETHは${eth.change1d}で${eth.trendStatus.split('、')[0]}`);
      }
    }

    // 板块动向
    if (sectorAnalysis.insights && sectorAnalysis.insights.length > 0) {
      summaryParts.push(sectorAnalysis.insights[0]);
    }

    // 资金流向
    if (fundFlowAnalysis.triangleConsistency) {
      summaryParts.push(fundFlowAnalysis.triangleConsistency.split('：')[1] || fundFlowAnalysis.triangleConsistency);
    }

    return summaryParts.join('。') + '。';
  }

  /**
   * 生成正文内容
   */
  generateContent(formattedDate, marketAnalysis, coreAssetsAnalysis, sectorAnalysis, 
                  rankingAnalysis, fundFlowAnalysis, riskAnalysis, dataIntegrity) {
    let content = '';

    // 市场概况
    content += '## 市場概況\n\n';
    content += marketAnalysis.summary + '\n\n';
    if (marketAnalysis.details) {
      content += `BTC支配度は${marketAnalysis.details.btcDominance}、騰落比率は${marketAnalysis.details.breadthAdvPct}となっている。`;
      if (marketAnalysis.details.stablecoinDelta !== 'N/A') {
        content += `ステーブルコイン供給量は24時間で${marketAnalysis.details.stablecoinDelta}の変動。`;
      }
      content += '\n\n';
    }

    // 核心资产
    content += '## コア資産\n\n';
    if (coreAssetsAnalysis.assets && coreAssetsAnalysis.assets.length > 0) {
      coreAssetsAnalysis.assets.forEach(asset => {
        content += `**${asset.symbol}**: ${asset.change1d}（${asset.price}）。${asset.technicalSummary}\n\n`;
      });
    }

    // 板块动向
    content += '## セクター動向\n\n';
    if (sectorAnalysis.sectors && sectorAnalysis.sectors.length > 0) {
      content += '| セクター | 加重収益率 | 等権収益率 | Flow Proxy | 出来高 |\n';
      content += '|---------|-----------|-----------|------------|--------|\n';
      sectorAnalysis.sectors.slice(0, 10).forEach(sector => {
        content += `| ${sector.name} | ${sector.retCapW} | ${sector.retEqW} | ${sector.flowProxy} | ${sector.turnover} |\n`;
      });
      content += '\n';
      
      if (sectorAnalysis.insights) {
        sectorAnalysis.insights.forEach(insight => {
          content += `${insight}。`;
        });
        content += '\n\n';
      }
    }

    // 涨跌幅排行榜
    content += '## 騰落ランキング\n\n';
    
    if (rankingAnalysis.topGainers && rankingAnalysis.topGainers.length > 0) {
      content += '### 上昇Top10\n\n';
      content += '| Symbol | 1D変化率 | 出来高 | RV20 |\n';
      content += '|--------|----------|--------|------|\n';
      rankingAnalysis.topGainers.forEach(gainer => {
        content += `| ${gainer.symbol} | ${gainer.change1d} | ${gainer.volume} | ${gainer.rv20} |\n`;
      });
      content += '\n';
    }

    if (rankingAnalysis.topLosers && rankingAnalysis.topLosers.length > 0) {
      content += '### 下落Top10\n\n';
      content += '| Symbol | 1D変化率 | 出来高 | RV20 |\n';
      content += '|--------|----------|--------|------|\n';
      rankingAnalysis.topLosers.forEach(loser => {
        content += `| ${loser.symbol} | ${loser.change1d} | ${loser.volume} | ${loser.rv20} |\n`;
      });
      content += '\n';
    }

    // 资金流向
    content += '## 資金フロー\n\n';
    content += fundFlowAnalysis.summary + '\n\n';
    if (fundFlowAnalysis.triangleConsistency) {
      content += `**三角分析**: ${fundFlowAnalysis.triangleConsistency}\n\n`;
    }

    // 风险与注意点
    content += '## リスクと留意点\n\n';
    content += `**リスクレベル**: ${riskAnalysis.riskLevel}\n\n`;
    if (riskAnalysis.risks && riskAnalysis.risks.length > 0) {
      riskAnalysis.risks.forEach((risk, index) => {
        content += `${index + 1}. ${risk}\n`;
      });
      content += '\n';
    }

    // 数据完整性说明
    if (!dataIntegrity.marketData || !dataIntegrity.coreAssets) {
      content += '※一部指標は前日データを参照（insufficient public data）\n\n';
    }

    // 合规声明
    content += '---\n\n';
    content += '本レポートは情報提供であり、投資助言ではありません。';

    return content;
  }

  /**
   * 格式化日期为日语格式
   * @param {string} date - 日期字符串 (YYYY-MM-DD)
   * @returns {string} 日语格式的日期
   */
  formatJapaneseDate(date) {
    const momentDate = moment(date);
    return momentDate.format('YYYY年M月D日（ddd）JST');
  }

  /**
   * 随机选择作者
   * @returns {string} 作者名
   */
  getRandomAuthor() {
    const randomIndex = Math.floor(Math.random() * this.authors.length);
    return this.authors[randomIndex];
  }

  /**
   * 验证报告格式
   * @param {Object} report - 生成的报告
   * @returns {boolean} 是否符合格式要求
   */
  validateReport(report) {
    const requiredFields = ['title', 'summary', 'content', 'author'];
    
    for (const field of requiredFields) {
      if (!report[field] || typeof report[field] !== 'string') {
        console.error(`❌ 报告验证失败: 缺少或无效的字段 ${field}`);
        return false;
      }
    }

    // 检查摘要长度
    if (report.summary.length < 150 || report.summary.length > 220) {
      console.warn(`⚠️ 摘要长度不符合要求: ${report.summary.length} 字符（推荐150-220字符）`);
    }

    // 检查正文长度
    if (report.content.length < 600 || report.content.length > 1200) {
      console.warn(`⚠️ 正文长度不符合要求: ${report.content.length} 字符（推荐600-1200字符）`);
    }

    // 检查作者是否在列表中
    if (!this.authors.includes(report.author)) {
      console.error(`❌ 作者不在预定义列表中: ${report.author}`);
      return false;
    }

    // 检查是否包含投资建议
    const investmentAdviceKeywords = ['投資', '購入', '売却', '推奨', 'おすすめ', '買い', '売り'];
    const hasInvestmentAdvice = investmentAdviceKeywords.some(keyword => 
      report.content.includes(keyword) || report.summary.includes(keyword)
    );

    if (hasInvestmentAdvice) {
      console.warn('⚠️ 报告可能包含投资建议，请检查内容');
    }

    console.log('✅ 报告格式验证通过');
    return true;
  }

  /**
   * 生成报告统计信息
   * @param {Object} report - 生成的报告
   * @returns {Object} 统计信息
   */
  generateReportStats(report) {
    return {
      titleLength: report.title.length,
      summaryLength: report.summary.length,
      contentLength: report.content.length,
      totalLength: report.title.length + report.summary.length + report.content.length,
      author: report.author,
      generatedAt: new Date().toISOString(),
      language: 'ja'
    };
  }
}

export default ReportGeneratorService;