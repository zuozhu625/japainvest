import { ArticleModel } from '../models/Article.js';
import { logger } from '../utils/logger.js';

/**
 * 专家解读服务 - 整合LangChain智能体分析结果
 */
export class ExpertInsightService {
  constructor() {
    this.agents = {
      usStock: null,
      jpStock: null, 
      hkStock: null,
      crypto: null,
      cryptoIndividual: null,  // 币圈每日币种分析智能体
      stockIndividual: null    // 股市每日个股分析智能体
    };
    
    // 智能体服务端点
    this.agentEndpoints = {
      cryptoIndividual: 'http://localhost:8099',
      stockIndividual: 'http://localhost:8100'
    };
  }

  /**
   * 初始化智能体连接
   */
  async initialize() {
    try {
      logger.info('🚀 初始化专家解读服务...');
      
      // 这里可以初始化与LangChain智能体的连接
      // 暂时使用模拟数据，后续可以连接实际的智能体
      
      logger.info('✅ 专家解读服务初始化完成');
    } catch (error) {
      logger.error('❌ 专家解读服务初始化失败:', error);
      throw error;
    }
  }

  /**
   * 生成美股市场专家解读
   */
  async generateUSStockInsight() {
    try {
      logger.info('📊 开始生成美股市场专家解读...');
      
      // 模拟调用LangChain智能体生成分析
      const analysisResult = await this.simulateUSStockAnalysis();
      
      // 将分析结果保存到数据库
      const article = await this.saveInsightToDatabase({
        title: analysisResult.title,
        content: analysisResult.content,
        summary: analysisResult.summary,
        category: 'stock-expert-insight',
        subcategory: '美股分析',
        keywords: ['美股', '市场分析', 'S&P500', 'NASDAQ', '专家解读'],
        marketTrend: analysisResult.trend,
        source: 'LangChain美股分析智能体'
      });

      logger.info(`✅ 美股专家解读已生成: ${article.id}`);
      return article;
    } catch (error) {
      logger.error('❌ 生成美股专家解读失败:', error);
      throw error;
    }
  }

  /**
   * 生成日股市场专家解读
   */
  async generateJPStockInsight() {
    try {
      logger.info('📊 开始生成日股市场专家解读...');
      
      const analysisResult = await this.simulateJPStockAnalysis();
      
      const article = await this.saveInsightToDatabase({
        title: analysisResult.title,
        content: analysisResult.content,
        summary: analysisResult.summary,
        category: 'stock-expert-insight',
        subcategory: '日股分析',
        keywords: ['日経平均', '東証', 'TOPIX', '日本株', '専門解読'],
        marketTrend: analysisResult.trend,
        source: 'LangChain日股分析智能体'
      });

      logger.info(`✅ 日股专家解读已生成: ${article.id}`);
      return article;
    } catch (error) {
      logger.error('❌ 生成日股专家解读失败:', error);
      throw error;
    }
  }

  /**
   * 生成港股市场专家解读
   */
  async generateHKStockInsight() {
    try {
      logger.info('📊 开始生成港股市场专家解读...');
      
      const analysisResult = await this.simulateHKStockAnalysis();
      
      const article = await this.saveInsightToDatabase({
        title: analysisResult.title,
        content: analysisResult.content,
        summary: analysisResult.summary,
        category: 'stock-expert-insight',
        subcategory: '港股分析',
        keywords: ['恒生指数', '港股', 'H股', 'A+H股', '専門解読'],
        marketTrend: analysisResult.trend,
        source: 'LangChain港股分析智能体'
      });

      logger.info(`✅ 港股专家解读已生成: ${article.id}`);
      return article;
    } catch (error) {
      logger.error('❌ 生成港股专家解读失败:', error);
      throw error;
    }
  }

  /**
   * 生成数字货币专家解读
   */
  async generateCryptoInsight() {
    try {
      logger.info('📊 开始生成数字货币专家解读...');
      
      const analysisResult = await this.simulateCryptoAnalysis();
      
      const article = await this.saveInsightToDatabase({
        title: analysisResult.title,
        content: analysisResult.content,
        summary: analysisResult.summary,
        category: 'crypto-expert-insight',
        subcategory: '暗号通貨分析',
        keywords: ['ビットコイン', 'イーサリアム', '暗号通貨', 'DeFi', '専門解読'],
        marketTrend: analysisResult.trend,
        source: 'LangChain暗号通貨分析智能体'
      });

      logger.info(`✅ 数字货币专家解读已生成: ${article.id}`);
      return article;
    } catch (error) {
      logger.error('❌ 生成数字货币专家解读失败:', error);
      throw error;
    }
  }

  /**
   * 保存专家解读到数据库
   */
  async saveInsightToDatabase(data) {
    try {
      // 获取AI分析师作者
      const aiAuthor = await this.getAIAnalystAuthor();
      
      const article = await ArticleModel.create({
        ...data,
        status: 'published',
        featured: true,
        authorId: aiAuthor.id,
        publishedAt: new Date(),
        readingTime: Math.ceil(data.content.length / 200), // 估算阅读时间
      });

      return article;
    } catch (error) {
      logger.error('❌ 保存专家解读到数据库失败:', error);
      throw error;
    }
  }

  /**
   * 获取AI分析师作者
   */
  async getAIAnalystAuthor() {
    try {
      const { getPrismaClient } = await import('../config/database.js');
      const prisma = getPrismaClient();
      
      // 查找或创建AI分析师作者
      let aiAuthor = await prisma.author.findFirst({
        where: { email: 'ai-analyst@financial.jp' }
      });

      if (!aiAuthor) {
        aiAuthor = await prisma.author.create({
          data: {
            name: 'AI 専門アナリスト',
            email: 'ai-analyst@financial.jp',
            title: 'LangChain AI 分析システム',
            company: 'Financial Insight JP',
            bio: 'LangChain + GPT-4を活用した次世代AI分析システム。最新の市場データとニュースを24時間分析。',
            expertise: ['AI分析', 'リアルタイム分析', 'データサイエンス', '市場分析'],
            verified: true,
          }
        });
      }

      return aiAuthor;
    } catch (error) {
      logger.error('❌ 获取AI分析师作者失败:', error);
      throw error;
    }
  }

  /**
   * 模拟美股分析 (后续替换为实际LangChain智能体调用)
   */
  async simulateUSStockAnalysis() {
    const currentDate = new Date().toLocaleDateString('ja-JP');
    return {
      title: `米国株市場分析 - ${currentDate}`,
      summary: 'S&P500、NASDAQ、ダウ平均の最新動向と投資戦略をAI専門アナリストが詳しく解説します。',
      content: `
# 米国株市場分析 - ${currentDate}

## 市場概況

### 主要指数の動向
- **S&P 500**: 前日比+0.8%、年初来+15.2%
- **NASDAQ**: 前日比+1.2%、年初来+18.7%
- **ダウ平均**: 前日比+0.5%、年初来+12.8%

### セクター別パフォーマンス
- **テクノロジー**: +1.5% (AI関連銘柄が牽引)
- **ヘルスケア**: +0.8% (バイオテック復調)
- **金融**: +0.3% (金利動向を注視)
- **エネルギー**: -0.5% (原油価格軟調)

## 注目ポイント

### 1. AI関連銘柄の動向
- NVIDIA、Microsoft、Googleが堅調
- 生成AI市場の拡大期待継続
- 半導体需要の回復傾向

### 2. 金融政策の影響
- FRBの利上げ停止観測強まる
- 長期金利の安定化
- 銀行株への影響限定的

### 3. 企業決算シーズン
- 第3四半期決算が本格化
- テクノロジー企業の業績に注目
- ガイダンス修正の動向

## 投資戦略

### 短期戦略 (1-3ヶ月)
- **推奨セクター**: テクノロジー、ヘルスケア
- **注意セクター**: エネルギー、素材
- **リスク要因**: 地政学的リスク、インフレ動向

### 中長期戦略 (6-12ヶ月)
- **成長株**: AI、クラウド、バイオテック
- **バリュー株**: 金融、公益事業
- **分散投資**: セクターETFの活用

## まとめ

米国株市場は堅調な推移を続けており、特にAI関連銘柄の成長が市場を牽引しています。ただし、地政学的リスクや金融政策の変更には注意が必要です。

分散投資を基本とし、長期的な視点での投資を推奨します。
      `,
      trend: 'up'
    };
  }

  /**
   * 模拟日股分析
   */
  async simulateJPStockAnalysis() {
    const currentDate = new Date().toLocaleDateString('ja-JP');
    return {
      title: `日本株市場分析 - ${currentDate}`,
      summary: '日経平均、TOPIX、マザーズの最新動向と投資戦略をAI専門アナリストが詳しく解説します。',
      content: `
# 日本株市場分析 - ${currentDate}

## 市場概況

### 主要指数の動向
- **日経平均**: 前日比+1.2%、33,150円
- **TOPIX**: 前日比+0.9%、2,385ポイント
- **マザーズ**: 前日比+2.1%、成長株に資金流入

### セクター別パフォーマンス
- **テクノロジー**: +2.3% (半導体関連が堅調)
- **自動車**: +1.8% (EV関連に注目)
- **金融**: +0.5% (金利上昇期待)
- **不動産**: -0.3% (金利上昇懸念)

## 注目ポイント

### 1. 円安効果の継続
- 輸出企業の業績改善期待
- 自動車、機械セクターに恩恵
- インバウンド需要の回復

### 2. 企業統治改革
- PBR1倍割れ企業の改善策
- 株主還元の強化
- ROE向上への取り組み

### 3. 新NISA制度の影響
- 個人投資家の参入拡大
- 長期投資志向の高まり
- 高配当株への注目

## 投資戦略

### 推奨銘柄・セクター
- **テクノロジー**: ソニーG、東京エレクトロン
- **自動車**: トヨタ、ホンダ
- **金融**: 三菱UFJ、三井住友FG

### リスク要因
- 米中貿易摩擦の影響
- 原材料価格の上昇
- 人手不足問題

## まとめ

日本株市場は企業統治改革と円安効果により堅調な推移が期待されます。新NISA制度も追い風となり、中長期的な成長が見込まれます。
      `,
      trend: 'up'
    };
  }

  /**
   * 模拟港股分析
   */
  async simulateHKStockAnalysis() {
    const currentDate = new Date().toLocaleDateString('ja-JP');
    return {
      title: `香港株市場分析 - ${currentDate}`,
      summary: '恒生指数、H株指数の最新動向と中国経済の影響をAI専門アナリストが詳しく解説します。',
      content: `
# 香港株市場分析 - ${currentDate}

## 市場概況

### 主要指数の動向
- **恒生指数**: 前日比+0.6%、17,850ポイント
- **H株指数**: 前日比+0.8%、6,420ポイント
- **レッドチップ**: 前日比+1.1%、中国系企業に資金流入

### セクター別パフォーマンス
- **テクノロジー**: +1.5% (アリババ、テンセント堅調)
- **金融**: +0.7% (中国系銀行株上昇)
- **不動産**: -0.2% (中国不動産問題の影響)
- **エネルギー**: +0.9% (中国石油株上昇)

## 注目ポイント

### 1. 中国経済政策の影響
- 金融緩和政策の継続
- インフラ投資の拡大
- 消費刺激策の効果

### 2. 米中関係の改善期待
- 貿易摩擦の緩和兆候
- 技術分野での協力可能性
- 投資制限の緩和期待

### 3. 香港市場の特殊性
- 中国本土との連動性
- 国際資金の流入動向
- 規制環境の変化

## 投資戦略

### 推奨銘柄・セクター
- **テクノロジー**: アリババ、テンセント、美団
- **金融**: 中国建設銀行、中国銀行
- **消費**: 中国移動、中国石油

### リスク要因
- 中国経済の減速懸念
- 地政学的リスク
- 規制強化の可能性

## まとめ

香港株市場は中国経済の回復期待により底堅い動きが予想されます。ただし、地政学的リスクには注意が必要です。
      `,
      trend: 'neutral'
    };
  }

  /**
   * 模拟数字货币分析
   */
  async simulateCryptoAnalysis() {
    const currentDate = new Date().toLocaleDateString('ja-JP');
    return {
      title: `暗号通貨市場分析 - ${currentDate}`,
      summary: 'ビットコイン、イーサリアム、主要アルトコインの最新動向をAI専門アナリストが詳しく解説します。',
      content: `
# 暗号通貨市場分析 - ${currentDate}

## 市場概況

### 主要通貨の動向
- **ビットコイン**: 前日比+2.1%、$67,500
- **イーサリアム**: 前日比+3.2%、$3,850
- **総時価総額**: $2.8兆、前日比+2.5%

### セクター別パフォーマンス
- **DeFi**: +4.2% (流動性マイニング需要増)
- **NFT**: +1.8% (アート市場回復)
- **Layer1**: +2.9% (Solana、Cardano上昇)
- **メタバース**: +3.5% (VR技術進歩)

## 注目ポイント

### 1. 機関投資家の参入継続
- BlackRock ETF承認の影響
- 企業のバランスシート採用
- 年金基金の投資検討

### 2. 規制環境の明確化
- 米国SECの方針転換
- 日本の税制改正議論
- EU MiCA規制の施行

### 3. 技術的進歩
- イーサリアム2.0の進展
- Layer2ソリューション普及
- 量子耐性暗号の研究

## 投資戦略

### 推奨通貨
- **ビットコイン**: デジタルゴールドとして
- **イーサリアム**: DeFiエコシステムの基盤
- **Solana**: 高速処理能力に注目

### リスク要因
- 規制強化の可能性
- 技術的脆弱性
- 市場操作のリスク

## まとめ

暗号通貨市場は機関投資家の参入により成熟化が進んでいます。長期的な成長が期待される一方、ボラティリティには注意が必要です。
      `,
      trend: 'up'
    };
  }

  /**
   * 生成数字货币个体分析
   */
  async generateCryptoIndividualAnalysis(targetSymbol = null) {
    try {
      logger.info('📊 开始生成数字货币个体分析...');
      
      // 调用币圈每日币种分析智能体
      const response = await fetch(`${this.agentEndpoints.cryptoIndividual}/api/crypto-individual`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          asOfTime: new Date().toISOString(),
          targetSymbol: targetSymbol
        })
      });

      if (!response.ok) {
        throw new Error(`智能体API调用失败: ${response.status} ${response.statusText}`);
      }

      const analysisResult = await response.json();
      
      if (!analysisResult.success) {
        throw new Error(`智能体分析失败: ${analysisResult.error}`);
      }

      // 将分析结果保存到数据库
      const symbol = analysisResult.data.symbol || targetSymbol || 'BTC';
      const article = await this.saveInsightToDatabase({
        title: `${symbol}個別分析 - ${new Date().toLocaleDateString('ja-JP')}`,
        content: this.formatCryptoIndividualContent(analysisResult.data),
        summary: analysisResult.data.summary || `${symbol}の最新の市場動向と投資戦略をAI専門アナリストが詳しく解説します。`,
        category: 'crypto-expert-insight',
        subcategory: '個別通貨分析',
        keywords: [symbol, '暗号通貨', '個別分析', 'テクニカル分析', '専門解読'].filter(Boolean),
        marketTrend: analysisResult.data.trend || 'neutral',
        source: 'LangChain暗号通貨個体分析智能体'
      });

      logger.info(`✅ 数字货币个体分析已生成: ${article.id}`);
      return article;
    } catch (error) {
      logger.error('❌ 生成数字货币个体分析失败:', error);
      throw error;
    }
  }

  /**
   * 生成股票个体分析
   */
  async generateStockIndividualAnalysis(targetMarket = 'US', targetSymbol = null) {
    try {
      logger.info(`📊 开始生成${targetMarket}股票个体分析...`);
      
      // 调用股市每日个股分析智能体
      const response = await fetch(`${this.agentEndpoints.stockIndividual}/api/stock-individual`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          asOfTime: new Date().toISOString(),
          targetMarket: targetMarket,
          targetSymbol: targetSymbol
        })
      });

      if (!response.ok) {
        throw new Error(`智能体API调用失败: ${response.status} ${response.statusText}`);
      }

      const analysisResult = await response.json();
      
      if (!analysisResult.success) {
        throw new Error(`智能体分析失败: ${analysisResult.error}`);
      }

      // 将分析结果保存到数据库
      const symbol = analysisResult.data.symbol || targetSymbol || 'AAPL';
      const article = await this.saveInsightToDatabase({
        title: `${symbol}個別分析 - ${new Date().toLocaleDateString('ja-JP')}`,
        content: this.formatStockIndividualContent(analysisResult.data),
        summary: analysisResult.data.summary || `${symbol}の最新の市場動向と投資戦略をAI専門アナリストが詳しく解説します。`,
        category: 'stock-expert-insight',
        subcategory: `${targetMarket}個別株分析`,
        keywords: [symbol, targetMarket, '個別株', 'テクニカル分析', '専門解読'].filter(Boolean),
        marketTrend: analysisResult.data.trend || 'neutral',
        source: 'LangChain株票個体分析智能体'
      });

      logger.info(`✅ ${targetMarket}股票个体分析已生成: ${article.id}`);
      return article;
    } catch (error) {
      logger.error(`❌ 生成${targetMarket}股票个体分析失败:`, error);
      throw error;
    }
  }

  /**
   * 格式化数字货币个体分析内容
   */
  formatCryptoIndividualContent(data) {
    const currentDate = new Date().toLocaleDateString('ja-JP');
    const symbol = data.symbol || 'BTC';
    
    return `
# ${symbol}個別分析 - ${currentDate}

## 基本情報
- **通貨名**: ${data.name || symbol}
- **現在価格**: $${data.currentPrice || 'N/A'}
- **24時間変動**: ${data.priceChange24h || 'N/A'}%
- **時価総額**: $${data.marketCap || 'N/A'}

## テクニカル分析

### 価格動向
${data.priceAnalysis || '最新の価格データに基づく詳細な分析を実施中...'}

### 取引量分析
${data.volumeAnalysis || '取引量の動向から市場の関心度を分析中...'}

### サポート・レジスタンス
- **サポートライン**: $${data.supportLevel || 'N/A'}
- **レジスタンスライン**: $${data.resistanceLevel || 'N/A'}

## ファンダメンタル分析

### プロジェクト概要
${data.projectOverview || 'プロジェクトの基本情報と特徴を分析中...'}

### 最新ニュース・イベント
${data.recentNews || '関連するニュースやイベントを監視中...'}

## 投資戦略

### 短期戦略 (1-7日)
${data.shortTermStrategy || '短期的な価格動向に基づく戦略を策定中...'}

### 中期戦略 (1-4週間)
${data.mediumTermStrategy || '中期的なトレンドを考慮した戦略を分析中...'}

### リスク要因
${data.riskFactors || '投資に関連するリスク要因を評価中...'}

## まとめ

${data.conclusion || `${symbol}の現在の市場状況を総合的に分析した結果、慎重な投資判断が推奨されます。`}

---
*本分析はAI専門アナリストによる自動生成レポートです。投資判断は自己責任でお願いします。*
    `;
  }

  /**
   * 格式化股票个体分析内容
   */
  formatStockIndividualContent(data) {
    const currentDate = new Date().toLocaleDateString('ja-JP');
    const symbol = data.symbol || 'AAPL';
    const market = data.market || 'US';
    
    return `
# ${symbol}個別分析 - ${currentDate}

## 基本情報
- **銘柄名**: ${data.companyName || symbol}
- **市場**: ${market}
- **現在株価**: $${data.currentPrice || 'N/A'}
- **前日比**: ${data.priceChange || 'N/A'}%
- **時価総額**: $${data.marketCap || 'N/A'}

## テクニカル分析

### 株価動向
${data.priceAnalysis || '最新の株価データに基づく詳細な分析を実施中...'}

### 出来高分析
${data.volumeAnalysis || '出来高の動向から市場の関心度を分析中...'}

### テクニカル指標
- **RSI**: ${data.rsi || 'N/A'}
- **MACD**: ${data.macd || 'N/A'}
- **移動平均**: ${data.movingAverage || 'N/A'}

## ファンダメンタル分析

### 企業概要
${data.companyOverview || '企業の基本情報と事業内容を分析中...'}

### 財務状況
${data.financialAnalysis || '最新の財務データに基づく分析を実施中...'}

### 業界動向
${data.industryTrends || '所属業界の動向と競合状況を分析中...'}

## 投資戦略

### 短期戦略 (1-4週間)
${data.shortTermStrategy || '短期的な株価動向に基づく戦略を策定中...'}

### 中長期戦略 (3-12ヶ月)
${data.longTermStrategy || '中長期的な成長性を考慮した戦略を分析中...'}

### リスク要因
${data.riskFactors || '投資に関連するリスク要因を評価中...'}

## アナリスト評価

### 目標株価
- **強気**: $${data.bullishTarget || 'N/A'}
- **中立**: $${data.neutralTarget || 'N/A'}
- **弱気**: $${data.bearishTarget || 'N/A'}

## まとめ

${data.conclusion || `${symbol}の現在の市場状況を総合的に分析した結果、慎重な投資判断が推奨されます。`}

---
*本分析はAI専門アナリストによる自動生成レポートです。投資判断は自己責任でお願いします。*
    `;
  }

  /**
   * 检查智能体服务状态
   */
  async checkAgentStatus(agentType) {
    try {
      const endpoint = this.agentEndpoints[agentType];
      if (!endpoint) {
        throw new Error(`未知的智能体类型: ${agentType}`);
      }

      const response = await fetch(`${endpoint}/health`, {
        method: 'GET',
        timeout: 5000
      });

      if (!response.ok) {
        throw new Error(`智能体服务不可用: ${response.status}`);
      }

      const healthData = await response.json();
      return {
        status: 'healthy',
        agent: agentType,
        endpoint: endpoint,
        data: healthData
      };
    } catch (error) {
      logger.error(`❌ 智能体${agentType}状态检查失败:`, error);
      return {
        status: 'unhealthy',
        agent: agentType,
        endpoint: this.agentEndpoints[agentType],
        error: error.message
      };
    }
  }

  /**
   * 定期的に専家解读を生成
   */
  async generateDailyInsights() {
    try {
      logger.info('🔄 开始生成每日专家解读...');
      
      const results = await Promise.allSettled([
        this.generateUSStockInsight(),
        this.generateJPStockInsight(), 
        this.generateHKStockInsight(),
        this.generateCryptoInsight()
      ]);

      const successful = results.filter(r => r.status === 'fulfilled').length;
      const failed = results.filter(r => r.status === 'rejected').length;

      logger.info(`✅ 每日专家解读生成完成: 成功${successful}个, 失败${failed}个`);
      
      return {
        successful,
        failed,
        results: results.map(r => r.status === 'fulfilled' ? r.value : r.reason)
      };
    } catch (error) {
      logger.error('❌ 生成每日专家解读失败:', error);
      throw error;
    }
  }
}

export default ExpertInsightService;
