import { PrismaClient } from '@prisma/client';
import { logger } from '../src/utils/logger.js';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 开始数据库seed...');

  try {
    // 创建作者
    const authors = await Promise.all([
      prisma.author.upsert({
        where: { email: 'tanaka@financial.jp' },
        update: {},
        create: {
          name: '田中太郎',
          email: 'tanaka@financial.jp',
          title: '暗号通貨アナリスト',
          company: 'Financial Insight JP',
          bio: '10年以上の金融市場経験を持つベテランアナリスト。暗号通貨とブロックチェーン技術に精通。',
          expertise: ['暗号通貨', 'ブロックチェーン', '市場分析'],
          verified: true,
        },
      }),
      prisma.author.upsert({
        where: { email: 'yamada@financial.jp' },
        update: {},
        create: {
          name: '山田花子',
          email: 'yamada@financial.jp',
          title: '株式アナリスト',
          company: 'Financial Insight JP',
          bio: '東京証券取引所の株式分析のエキスパート。テクニカル分析とファンダメンタル分析を融合した独自の手法。',
          expertise: ['株式分析', 'テクニカル分析', '日本市場'],
          verified: true,
        },
      }),
      prisma.author.upsert({
        where: { email: 'ai-bot@financial.jp' },
        update: {},
        create: {
          name: 'AI アナリスト',
          email: 'ai-bot@financial.jp',
          title: 'AI 金融分析システム',
          company: 'Financial Insight JP',
          bio: 'LangChain + GPT-4を活用した次世代AI分析システム。最新の市場データとニュースを24時間分析。',
          expertise: ['AI分析', 'リアルタイム分析', 'データサイエンス'],
          verified: true,
        },
      }),
    ]);

    console.log(`✅ ${authors.length}人の作者を作成しました`);

    // 創建标签
    const tags = await Promise.all([
      prisma.tag.upsert({
        where: { slug: 'bitcoin' },
        update: {},
        create: {
          name: 'Bitcoin',
          slug: 'bitcoin',
          description: 'ビットコイン関連の記事',
          color: '#F7931A',
          category: 'crypto',
        },
      }),
      prisma.tag.upsert({
        where: { slug: 'ethereum' },
        update: {},
        create: {
          name: 'Ethereum',
          slug: 'ethereum',
          description: 'イーサリアム関連の記事',
          color: '#627EEA',
          category: 'crypto',
        },
      }),
      prisma.tag.upsert({
        where: { slug: 'market-analysis' },
        update: {},
        create: {
          name: '市場分析',
          slug: 'market-analysis',
          description: '市場分析記事',
          color: '#10B981',
          category: 'analysis',
        },
      }),
      prisma.tag.upsert({
        where: { slug: 'technical-analysis' },
        update: {},
        create: {
          name: 'テクニカル分析',
          slug: 'technical-analysis',
          description: 'テクニカル分析記事',
          color: '#3B82F6',
          category: 'analysis',
        },
      }),
      prisma.tag.upsert({
        where: { slug: 'investment-strategy' },
        update: {},
        create: {
          name: '投資戦略',
          slug: 'investment-strategy',
          description: '投資戦略記事',
          color: '#8B5CF6',
          category: 'strategy',
        },
      }),
    ]);

    console.log(`✅ ${tags.length}個のタグを作成しました`);

    // 創建示例文章
    const articles = await Promise.all([
      prisma.article.create({
        data: {
          title: 'ビットコイン、45,000ドル突破 - 機関投資家の参入が加速',
          slug: 'bitcoin-breaks-45000-institutional-investment-accelerates',
          content: `
# ビットコイン、45,000ドル突破

ビットコインが本日、45,000ドルの大台を突破しました。この急騰は、大手機関投資家の参入が加速していることが主な要因とみられています。

## 主要なポイント

- 機関投資家の資金流入が過去最高を記録
- 取引量が前日比30%増加
- テクニカル指標も強気のシグナルを示している

## アナリストの見解

専門家は、この上昇トレンドが今後数週間続く可能性が高いと分析しています。しかし、利確売りによる調整局面にも注意が必要です。

## 今後の展望

短期的には50,000ドルが次の重要な抵抗線となるでしょう。市場のセンチメントは強気ですが、慎重な投資判断が求められます。
          `,
          summary: 'ビットコインが45,000ドルを突破。機関投資家の参入加速が背景に。専門家は強気見通しを維持。',
          category: 'crypto-news',
          subcategory: '市場動向',
          status: 'published',
          featured: true,
          metaTitle: 'ビットコイン45,000ドル突破 | 最新市場分析',
          metaDescription: 'ビットコインが45,000ドルの大台突破。機関投資家の動向と今後の展望を詳しく解説。',
          keywords: ['ビットコイン', 'BTC', '機関投資家', '暗号通貨', '市場分析'],
          marketTrend: 'up',
          readingTime: 3,
          authorId: authors[0].id,
          publishedAt: new Date(),
          tags: {
            connect: [
              { id: tags[0].id }, // Bitcoin
              { id: tags[2].id }, // Market Analysis
            ],
          },
        },
      }),
      prisma.article.create({
        data: {
          title: 'イーサリアムのアップデート完了 - スケーラビリティが大幅改善',
          slug: 'ethereum-upgrade-complete-scalability-improved',
          content: `
# イーサリアム、大型アップデート完了

イーサリアムネットワークが予定されていた大型アップデートを無事完了しました。このアップデートにより、ネットワークのスケーラビリティが大幅に改善されました。

## アップデートの詳細

- トランザクション処理速度が3倍に向上
- ガス代が平均60%削減
- セキュリティも強化

## 市場への影響

このニュースを受けて、イーサリアムの価格は5%上昇しています。開発者コミュニティからも歓迎の声が上がっています。

## DeFiエコシステムへの影響

DeFiプロジェクトは、このアップグレードにより、より効率的なサービス提供が可能になります。
          `,
          summary: 'イーサリアムの大型アップデート完了。スケーラビリティとガス代削減を実現。',
          category: 'crypto-news',
          subcategory: '技術動向',
          status: 'published',
          featured: true,
          metaTitle: 'イーサリアム大型アップデート完了 | 技術分析',
          metaDescription: 'イーサリアムのアップデートが完了。スケーラビリティ改善とガス代削減の詳細。',
          keywords: ['イーサリアム', 'ETH', 'アップデート', 'スケーラビリティ', 'DeFi'],
          marketTrend: 'up',
          readingTime: 4,
          authorId: authors[0].id,
          publishedAt: new Date(Date.now() - 3600000), // 1小时前
          tags: {
            connect: [
              { id: tags[1].id }, // Ethereum
              { id: tags[3].id }, // Technical Analysis
            ],
          },
        },
      }),
      prisma.article.create({
        data: {
          title: 'トヨタ自動車、2024年第3四半期決算 - 過去最高益を更新',
          slug: 'toyota-q3-2024-record-profit',
          content: `
# トヨタ自動車、過去最高益を達成

トヨタ自動車が発表した2024年第3四半期決算は、市場予想を上回る好調な業績となりました。

## 決算ハイライト

- 売上高: 前年同期比15%増
- 営業利益: 前年同期比20%増
- 純利益: 過去最高を更新

## 成長の要因

1. ハイブリッド車の販売好調
2. 北米市場での強い需要
3. コスト削減施策の効果

## アナリストの評価

複数のアナリストが目標株価を引き上げており、今後の株価上昇が期待されています。
          `,
          summary: 'トヨタ自動車が第3四半期決算で過去最高益を達成。ハイブリッド車好調が貢献。',
          category: 'stock-news',
          subcategory: '企業決算',
          status: 'published',
          featured: false,
          metaTitle: 'トヨタ自動車Q3決算 | 過去最高益達成',
          metaDescription: 'トヨタ自動車の第3四半期決算分析。過去最高益の要因と今後の展望。',
          keywords: ['トヨタ自動車', '7203', '決算', '自動車', '株式'],
          marketTrend: 'up',
          priceTarget: 3500,
          readingTime: 3,
          authorId: authors[1].id,
          publishedAt: new Date(Date.now() - 7200000), // 2小时前
          tags: {
            connect: [
              { id: tags[2].id }, // Market Analysis
            ],
          },
        },
      }),
    ]);

    console.log(`✅ ${articles.length}記事を作成しました`);

    // 創建分析報告
    const analyses = await Promise.all([
      prisma.analysis.create({
        data: {
          title: 'ビットコイン短期分析レポート - 目標価格50,000ドル',
          content: `
# ビットコイン短期分析

## テクニカル分析

現在のビットコインは強い上昇トレンドにあり、主要なテクニカル指標も買いシグナルを示しています。

### 主要指標
- RSI: 65（買われ過ぎではない）
- MACD: ゴールデンクロス発生
- 移動平均線: 全て上向き

## 価格予測

短期的には50,000ドルが目標価格となります。サポートラインは43,000ドル。

## リスク要因
- マクロ経済の不確実性
- 規制リスク
- 短期的な利確売り

## 投資推奨

現在の価格水準でのポジション構築を推奨します。ただし、リスク管理は必須です。
          `,
          summary: 'ビットコインは強い上昇トレンド。テクニカル分析では50,000ドルが目標価格。',
          type: 'crypto-analysis',
          symbol: 'BTC',
          symbolName: 'Bitcoin',
          recommendation: 'buy',
          priceTarget: 50000,
          currentPrice: 45000,
          confidence: 78,
          riskLevel: 'medium',
          aiModel: 'gpt-4-langchain-v1.0',
          dataSource: ['CoinGecko', 'TradingView', 'CryptoCompare'],
          marketCap: 880000000000,
          volume24h: 32000000000,
          priceChange24h: 5.2,
          technicalIndicators: {
            rsi: 65,
            macd: 'bullish',
            movingAverages: {
              ma20: 43500,
              ma50: 42000,
              ma200: 38000,
            },
          },
          status: 'active',
          featured: true,
          authorId: authors[2].id,
          publishedAt: new Date(),
        },
      }),
      prisma.analysis.create({
        data: {
          title: 'イーサリアム中期分析 - DeFi成長が追い風',
          content: `
# イーサリアム中期分析

## ファンダメンタル分析

イーサリアムのエコシステムは引き続き成長しており、特にDeFi分野での活用が拡大しています。

### 成長要因
- DeFiのTVL増加
- NFT市場の拡大
- 機関投資家の参入

## 価格見通し

中期的には3,200ドルが目標価格です。現在の価格は割安と判断されます。

## 投資戦略

分散投資の一環として、ポートフォリオに組み入れることを推奨します。
          `,
          summary: 'イーサリアムはDeFi成長に支えられ、中期的に上昇が期待される。目標価格3,200ドル。',
          type: 'crypto-analysis',
          symbol: 'ETH',
          symbolName: 'Ethereum',
          recommendation: 'buy',
          priceTarget: 3200,
          currentPrice: 2400,
          confidence: 72,
          riskLevel: 'medium',
          aiModel: 'gpt-4-langchain-v1.0',
          dataSource: ['CoinGecko', 'DefiLlama', 'Dune Analytics'],
          marketCap: 288000000000,
          volume24h: 15000000000,
          priceChange24h: 3.5,
          technicalIndicators: {
            rsi: 58,
            macd: 'neutral',
            movingAverages: {
              ma20: 2350,
              ma50: 2280,
              ma200: 2100,
            },
          },
          status: 'active',
          featured: false,
          authorId: authors[2].id,
          publishedAt: new Date(Date.now() - 3600000),
        },
      }),
    ]);

    console.log(`✅ ${analyses.length}分析レポートを作成しました`);

    // 更新统计
    await Promise.all(
      tags.map((tag) => prisma.tag.update({
        where: { id: tag.id },
        data: {
          articleCount: {
            increment: 1,
          },
        },
      }))
    );

    console.log('✅ タグの統計を更新しました');

    console.log('\n🎉 シードデータの作成が完了しました！');
    console.log(`📊 統計:
- 作者: ${authors.length}人
- タグ: ${tags.length}個
- 記事: ${articles.length}件
- 分析: ${analyses.length}件
    `);

  } catch (error) {
    console.error('❌ シード中にエラーが発生しました:', error);
    throw error;
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

