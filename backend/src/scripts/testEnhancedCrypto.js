/**
 * 测试增强版数字货币数据收集
 */

import EnhancedCryptoService from '../services/EnhancedCryptoService.js';
import logger from '../utils/logger.js';

async function testEnhancedCrypto() {
  logger.info('🧪 开始测试增强版数字货币数据收集...');
  
  const service = new EnhancedCryptoService();
  
  try {
    // 执行增强数据收集
    const result = await service.executeEnhancedCollection();
    
    if (result.success) {
      logger.success('✅ 增强数据收集测试成功!');
      logger.info(`📊 收集结果:`);
      logger.info(`   - 总资产数: ${result.totalAssets}`);
      logger.info(`   - 热门池: ${result.hot200Count} 个币种`);
      logger.info(`   - 新兴池: ${result.emergingCount} 个币种`);
      logger.info(`   - 耗时: ${result.duration}ms`);
      
      // 获取池状态
      const poolStatus = await service.getPoolStatus();
      if (poolStatus) {
        logger.info(`🔥 当前池状态:`);
        logger.info(`   - 热门200池: ${poolStatus.hot200Count} 个币种`);
        logger.info(`   - 新兴大波动池: ${poolStatus.emergingCount} 个币种`);
      }
      
    } else {
      logger.error('❌ 增强数据收集测试失败:', result.error);
    }
    
  } catch (error) {
    logger.error('❌ 测试过程中发生异常:', error.message);
  } finally {
    await service.cleanup();
  }
}

// 运行测试
testEnhancedCrypto().then(() => {
  logger.info('🏁 测试完成');
  process.exit(0);
}).catch(error => {
  logger.error('💥 测试失败:', error);
  process.exit(1);
});




