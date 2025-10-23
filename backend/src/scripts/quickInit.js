/**
 * 快速初始化脚本 - 直接通过Prisma插入种子数据
 */

import { PrismaClient } from '@prisma/client';
import logger from '../utils/logger.js';

const prisma = new PrismaClient();

async function quickInit() {
  try {
    logger.info('🚀 开始快速初始化数字货币数据系统...');

    // 1. 插入数据源
    await prisma.dimSource.createMany({
      data: [
        {
          sourceId: 'coingecko_free',
          provider: 'CoinGecko',
          endpoint: 'https://api.coingecko.com/api/v3',
          limitPolicy: { qps: 10, daily_quota: 10000 },
          apiKeyRequired: false,
          isActive: true
        }
      ],
      skipDuplicates: true
    });

    // 2. 插入板块分类
    const sectors = [
      { sectorId: 'layer1', sectorName: 'Layer-1 Blockchains', parentSectorId: null, description: 'Layer-1区块链主网代币', sortOrder: 1 },
      { sectorId: 'btc', sectorName: 'Bitcoin', parentSectorId: 'layer1', description: 'Bitcoin生态', sortOrder: 11 },
      { sectorId: 'eth', sectorName: 'Ethereum', parentSectorId: 'layer1', description: 'Ethereum生态', sortOrder: 12 },
      { sectorId: 'defi', sectorName: 'DeFi', parentSectorId: null, description: '去中心化金融', sortOrder: 3 },
      { sectorId: 'dex', sectorName: 'Decentralized Exchanges', parentSectorId: 'defi', description: '去中心化交易所', sortOrder: 31 },
      { sectorId: 'meme', sectorName: 'Meme Coins', parentSectorId: null, description: 'Meme币', sortOrder: 8 }
    ];

    await prisma.dimCryptoSector.createMany({
      data: sectors,
      skipDuplicates: true
    });

    // 3. 插入主要资产
    const assets = [
      { symbol: 'BTC', name: 'Bitcoin', baseChain: 'Bitcoin', launchYear: 2009, isActive: true, minLiquidityThreshold: 50000000 },
      { symbol: 'ETH', name: 'Ethereum', baseChain: 'Ethereum', launchYear: 2015, isActive: true, minLiquidityThreshold: 20000000 },
      { symbol: 'SOL', name: 'Solana', baseChain: 'Solana', launchYear: 2020, isActive: true, minLiquidityThreshold: 5000000 },
      { symbol: 'UNI', name: 'Uniswap', baseChain: 'Ethereum', launchYear: 2018, isActive: true, minLiquidityThreshold: 2000000 },
      { symbol: 'DOGE', name: 'Dogecoin', baseChain: 'Dogecoin', launchYear: 2013, isActive: true, minLiquidityThreshold: 2000000 }
    ];

    await prisma.dimCryptoAsset.createMany({
      data: assets,
      skipDuplicates: true
    });

    // 4. 插入资产-板块映射
    const mappings = [
      { symbol: 'BTC', sectorId: 'btc', weightRule: 'cap_weight', customWeight: 1.0 },
      { symbol: 'ETH', sectorId: 'eth', weightRule: 'cap_weight', customWeight: 1.0 },
      { symbol: 'SOL', sectorId: 'layer1', weightRule: 'cap_weight', customWeight: 1.0 },
      { symbol: 'UNI', sectorId: 'dex', weightRule: 'cap_weight', customWeight: 1.0 },
      { symbol: 'DOGE', sectorId: 'meme', weightRule: 'cap_weight', customWeight: 1.0 }
    ];

    await prisma.mapAssetSector.createMany({
      data: mappings,
      skipDuplicates: true
    });

    // 5. 验证数据
    const assetCount = await prisma.dimCryptoAsset.count();
    const sectorCount = await prisma.dimCryptoSector.count();
    const mappingCount = await prisma.mapAssetSector.count();

    logger.info(`✅ 快速初始化完成:`);
    logger.info(`  - 资产: ${assetCount} 个`);
    logger.info(`  - 板块: ${sectorCount} 个`);
    logger.info(`  - 映射: ${mappingCount} 个`);

    process.exit(0);

  } catch (error) {
    logger.error('❌ 快速初始化失败:', error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

quickInit();
