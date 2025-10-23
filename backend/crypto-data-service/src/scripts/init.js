/**
 * 初始化脚本 - 检查数据库连接和基础数据
 */

import { PrismaClient } from '@prisma/client';
import logger from '../utils/logger.js';

const prisma = new PrismaClient();

async function initialize() {
  try {
    logger.info('🔍 开始初始化检查...');
    
    // 1. 检查数据库连接
    await prisma.$queryRaw`SELECT 1`;
    logger.success('✅ 数据库连接正常');
    
    // 2. 检查基础数据
    const assetCount = await prisma.dimCryptoAsset.count({ where: { isActive: true } });
    const sectorCount = await prisma.dimCryptoSector.count({ where: { isActive: true } });
    const mappingCount = await prisma.mapAssetSector.count();
    
    logger.info(`📊 基础数据统计:`);
    logger.info(`  - 活跃资产: ${assetCount} 个`);
    logger.info(`  - 活跃板块: ${sectorCount} 个`);
    logger.info(`  - 映射关系: ${mappingCount} 个`);
    
    if (assetCount === 0) {
      logger.warn('⚠️ 缺少资产数据，请先运行主后端的初始化脚本');
    }
    
    if (sectorCount === 0) {
      logger.warn('⚠️ 缺少板块数据，请先运行主后端的初始化脚本');
    }
    
    // 3. 检查最新数据
    const latestData = await prisma.factCryptoAssetIntraday.findFirst({
      orderBy: { asOf: 'desc' }
    });
    
    if (latestData) {
      const dataAge = Math.floor((Date.now() - latestData.asOf.getTime()) / 1000 / 60);
      logger.info(`📈 最新数据: ${latestData.asOf.toISOString()} (${dataAge} 分钟前)`);
    } else {
      logger.info('📈 暂无历史数据，首次运行将开始收集');
    }
    
    logger.success('✅ 初始化检查完成，服务可以启动');
    process.exit(0);
    
  } catch (error) {
    logger.error('❌ 初始化检查失败:', error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

initialize();
