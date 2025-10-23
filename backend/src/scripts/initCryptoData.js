/**
 * 数字货币数据系统初始化脚本
 * 执行数据库迁移、种子数据导入、初始数据收集等
 */

import { PrismaClient } from '@prisma/client';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import CryptoDataService from '../services/CryptoDataService.js';
import logger from '../utils/logger.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const prisma = new PrismaClient();

class CryptoDataInitializer {
  constructor() {
    this.cryptoDataService = new CryptoDataService();
  }

  /**
   * 执行完整初始化流程
   */
  async initialize() {
    logger.info('🚀 开始数字货币数据系统初始化...');
    
    try {
      // 1. 检查数据库连接
      await this.checkDatabaseConnection();
      
      // 2. 执行数据库迁移
      await this.runMigrations();
      
      // 3. 导入种子数据
      await this.importSeedData();
      
      // 4. 验证数据完整性
      await this.validateData();
      
      // 5. 执行初始数据收集
      await this.performInitialDataCollection();
      
      // 6. 验证系统功能
      await this.validateSystemFunctionality();
      
      logger.info('✅ 数字货币数据系统初始化完成');
      
    } catch (error) {
      logger.error('❌ 初始化失败:', error);
      throw error;
    } finally {
      await this.cleanup();
    }
  }

  /**
   * 检查数据库连接
   */
  async checkDatabaseConnection() {
    logger.info('🔍 检查数据库连接...');
    
    try {
      await prisma.$queryRaw`SELECT 1`;
      logger.info('✅ 数据库连接正常');
    } catch (error) {
      throw new Error(`数据库连接失败: ${error.message}`);
    }
  }

  /**
   * 执行数据库迁移
   */
  async runMigrations() {
    logger.info('📊 执行数据库迁移...');
    
    try {
      // 读取迁移SQL文件
      const migrationPath = path.join(__dirname, '../../prisma/migrations/20241017140000_crypto_data_schema/migration.sql');
      
      if (fs.existsSync(migrationPath)) {
        const migrationSQL = fs.readFileSync(migrationPath, 'utf8');
        
        // 分割SQL语句并执行
        const statements = migrationSQL
          .split(';')
          .map(stmt => stmt.trim())
          .filter(stmt => stmt.length > 0);
        
        for (const statement of statements) {
          if (statement.toUpperCase().startsWith('CREATE') || 
              statement.toUpperCase().startsWith('ALTER') ||
              statement.toUpperCase().startsWith('INSERT')) {
            try {
              await prisma.$executeRawUnsafe(statement);
            } catch (error) {
              // 忽略已存在的表/索引错误
              if (!error.message.includes('already exists')) {
                logger.warn(`⚠️ SQL执行警告: ${error.message}`);
              }
            }
          }
        }
        
        logger.info('✅ 数据库迁移完成');
      } else {
        logger.warn('⚠️ 未找到迁移文件，跳过迁移步骤');
      }
      
    } catch (error) {
      throw new Error(`数据库迁移失败: ${error.message}`);
    }
  }

  /**
   * 导入种子数据
   */
  async importSeedData() {
    logger.info('🌱 导入种子数据...');
    
    try {
      // 读取种子数据SQL文件
      const seedPath = path.join(__dirname, '../data/crypto-sectors-seed.sql');
      
      if (fs.existsSync(seedPath)) {
        const seedSQL = fs.readFileSync(seedPath, 'utf8');
        
        // 分割SQL语句并执行
        const statements = seedSQL
          .split(';')
          .map(stmt => stmt.trim())
          .filter(stmt => stmt.length > 0 && !stmt.startsWith('--'));
        
        for (const statement of statements) {
          if (statement.toUpperCase().startsWith('INSERT')) {
            try {
              await prisma.$executeRawUnsafe(statement);
            } catch (error) {
              // 忽略重复键错误
              if (!error.message.includes('duplicate key') && 
                  !error.message.includes('UNIQUE constraint')) {
                logger.warn(`⚠️ 种子数据导入警告: ${error.message}`);
              }
            }
          }
        }
        
        logger.info('✅ 种子数据导入完成');
      } else {
        logger.warn('⚠️ 未找到种子数据文件，跳过种子数据导入');
      }
      
    } catch (error) {
      throw new Error(`种子数据导入失败: ${error.message}`);
    }
  }

  /**
   * 验证数据完整性
   */
  async validateData() {
    logger.info('🔍 验证数据完整性...');
    
    try {
      // 检查维度表数据
      const assetCount = await prisma.dim_crypto_asset.count({ where: { is_active: true } });
      const sectorCount = await prisma.dim_crypto_sector.count({ where: { is_active: true } });
      const mappingCount = await prisma.map_asset_sector.count();
      const sourceCount = await prisma.dim_source.count({ where: { is_active: true } });
      
      logger.info(`📊 数据统计:`);
      logger.info(`  - 活跃资产: ${assetCount}`);
      logger.info(`  - 活跃板块: ${sectorCount}`);
      logger.info(`  - 资产映射: ${mappingCount}`);
      logger.info(`  - 数据源: ${sourceCount}`);
      
      // 验证最小数据要求
      if (assetCount < 10) {
        throw new Error(`资产数量不足: ${assetCount} < 10`);
      }
      
      if (sectorCount < 5) {
        throw new Error(`板块数量不足: ${sectorCount} < 5`);
      }
      
      if (mappingCount < 10) {
        throw new Error(`映射关系不足: ${mappingCount} < 10`);
      }
      
      if (sourceCount === 0) {
        throw new Error('缺少数据源配置');
      }
      
      // 验证映射关系完整性
      const orphanMappings = await prisma.map_asset_sector.count({
        where: {
          OR: [
            { dim_crypto_asset: null },
            { dim_crypto_sector: null }
          ]
        }
      });
      
      if (orphanMappings > 0) {
        logger.warn(`⚠️ 发现 ${orphanMappings} 个孤立映射关系`);
      }
      
      logger.info('✅ 数据完整性验证通过');
      
    } catch (error) {
      throw new Error(`数据验证失败: ${error.message}`);
    }
  }

  /**
   * 执行初始数据收集
   */
  async performInitialDataCollection() {
    logger.info('📡 执行初始数据收集...');
    
    try {
      const result = await this.cryptoDataService.executeDataCollection();
      
      logger.info(`✅ 初始数据收集完成:`);
      logger.info(`  - 耗时: ${result.duration}ms`);
      logger.info(`  - 时间戳: ${result.timestamp}`);
      
      // 验证收集到的数据
      const assetDataCount = await prisma.fact_crypto_asset_intraday.count({
        where: { as_of: result.timestamp }
      });
      
      const sectorDataCount = await prisma.fact_crypto_sector_intraday.count({
        where: { as_of: result.timestamp }
      });
      
      logger.info(`📊 收集数据统计:`);
      logger.info(`  - 资产记录: ${assetDataCount}`);
      logger.info(`  - 板块记录: ${sectorDataCount}`);
      
      if (assetDataCount === 0) {
        throw new Error('未收集到任何资产数据');
      }
      
    } catch (error) {
      throw new Error(`初始数据收集失败: ${error.message}`);
    }
  }

  /**
   * 验证系统功能
   */
  async validateSystemFunctionality() {
    logger.info('🧪 验证系统功能...');
    
    try {
      // 测试Redis连接
      const redis = this.cryptoDataService.redis;
      await redis.set('test_key', 'test_value', 'EX', 10);
      const testValue = await redis.get('test_key');
      
      if (testValue !== 'test_value') {
        throw new Error('Redis缓存功能异常');
      }
      
      await redis.del('test_key');
      logger.info('✅ Redis缓存功能正常');
      
      // 测试API数据获取
      try {
        await this.cryptoDataService.fetchMarketSnapshot();
        logger.info('✅ API数据获取功能正常');
      } catch (error) {
        logger.warn(`⚠️ API数据获取测试失败: ${error.message}`);
        logger.warn('这可能是由于API限制或网络问题，系统仍可正常运行');
      }
      
      // 测试板块聚合计算
      const testAsOf = new Date();
      await this.cryptoDataService.calculateSectorAggregates(testAsOf);
      logger.info('✅ 板块聚合计算功能正常');
      
      logger.info('✅ 系统功能验证完成');
      
    } catch (error) {
      throw new Error(`系统功能验证失败: ${error.message}`);
    }
  }

  /**
   * 清理资源
   */
  async cleanup() {
    try {
      await this.cryptoDataService.cleanup();
      await prisma.$disconnect();
      logger.info('🧹 资源清理完成');
    } catch (error) {
      logger.warn('⚠️ 资源清理警告:', error.message);
    }
  }

  /**
   * 重置系统 (危险操作)
   */
  async reset() {
    logger.warn('⚠️ 执行系统重置 (这将删除所有数据)...');
    
    try {
      // 删除事实表数据
      await prisma.raw_api_response.deleteMany();
      await prisma.fact_crypto_market_daily.deleteMany();
      await prisma.fact_crypto_sector_daily.deleteMany();
      await prisma.fact_crypto_asset_daily.deleteMany();
      await prisma.fact_crypto_sector_intraday.deleteMany();
      await prisma.fact_crypto_onchain_intraday.deleteMany();
      await prisma.fact_crypto_exchange_intraday.deleteMany();
      await prisma.fact_crypto_deriv_intraday.deleteMany();
      await prisma.fact_crypto_asset_intraday.deleteMany();
      
      // 删除映射关系
      await prisma.map_asset_sector.deleteMany();
      
      // 删除维度表数据
      await prisma.dim_exchange.deleteMany();
      await prisma.dim_source.deleteMany();
      await prisma.dim_crypto_sector.deleteMany();
      await prisma.dim_crypto_asset.deleteMany();
      
      logger.info('✅ 系统重置完成');
      
    } catch (error) {
      throw new Error(`系统重置失败: ${error.message}`);
    }
  }
}

// 命令行执行
if (import.meta.url === `file://${process.argv[1]}`) {
  const initializer = new CryptoDataInitializer();
  
  const command = process.argv[2];
  
  switch (command) {
    case 'init':
      initializer.initialize()
        .then(() => {
          logger.info('🎉 初始化成功完成');
          process.exit(0);
        })
        .catch((error) => {
          logger.error('💥 初始化失败:', error);
          process.exit(1);
        });
      break;
      
    case 'reset':
      initializer.reset()
        .then(() => {
          logger.info('🎉 重置成功完成');
          process.exit(0);
        })
        .catch((error) => {
          logger.error('💥 重置失败:', error);
          process.exit(1);
        });
      break;
      
    default:
      console.log('用法:');
      console.log('  node initCryptoData.js init   - 初始化系统');
      console.log('  node initCryptoData.js reset  - 重置系统 (危险)');
      process.exit(1);
  }
}

export default CryptoDataInitializer;

