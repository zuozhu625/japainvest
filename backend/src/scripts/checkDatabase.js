/**
 * 数据库连接检查脚本
 */

import { PrismaClient } from '@prisma/client';
import logger from '../utils/logger.js';

const prisma = new PrismaClient();

async function checkDatabase() {
  try {
    // 测试数据库连接
    await prisma.$queryRaw`SELECT 1`;
    logger.info('✅ 数据库连接正常');
    
    // 检查表是否存在
    const tables = await prisma.$queryRaw`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
      AND table_name LIKE 'dim_%' OR table_name LIKE 'fact_%' OR table_name LIKE 'map_%'
      ORDER BY table_name
    `;
    
    if (tables.length > 0) {
      logger.info(`📊 找到 ${tables.length} 个相关表:`);
      tables.forEach(table => {
        logger.info(`  - ${table.table_name}`);
      });
    } else {
      logger.warn('⚠️ 未找到相关数据表，可能需要运行初始化');
    }
    
    process.exit(0);
    
  } catch (error) {
    logger.error('❌ 数据库检查失败:', error.message);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

checkDatabase();

