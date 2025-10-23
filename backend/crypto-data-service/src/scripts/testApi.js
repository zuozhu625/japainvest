/**
 * API测试脚本
 */

import axios from 'axios';
import logger from '../utils/logger.js';

const BASE_URL = 'http://localhost:8092';

async function testAPI() {
  logger.info('🧪 开始API测试...');
  
  const tests = [
    {
      name: '服务信息',
      url: '/',
      method: 'GET'
    },
    {
      name: '健康检查',
      url: '/api/health',
      method: 'GET'
    },
    {
      name: '市场概览',
      url: '/api/overview',
      method: 'GET'
    },
    {
      name: '板块排行',
      url: '/api/sectors/rankings?limit=5',
      method: 'GET'
    },
    {
      name: '资产排行',
      url: '/api/assets/rankings?limit=5',
      method: 'GET'
    },
    {
      name: '调度器状态',
      url: '/scheduler/status',
      method: 'GET'
    }
  ];
  
  let passedTests = 0;
  
  for (const test of tests) {
    try {
      logger.info(`🔍 测试: ${test.name}`);
      
      const response = await axios({
        method: test.method,
        url: `${BASE_URL}${test.url}`,
        timeout: 10000
      });
      
      if (response.status === 200) {
        logger.success(`✅ ${test.name} - 通过`);
        
        // 显示部分响应数据
        if (response.data && typeof response.data === 'object') {
          const keys = Object.keys(response.data).slice(0, 3);
          logger.debug(`   响应字段: ${keys.join(', ')}`);
        }
        
        passedTests++;
      } else {
        logger.warn(`⚠️ ${test.name} - 状态码: ${response.status}`);
      }
      
    } catch (error) {
      if (error.code === 'ECONNREFUSED') {
        logger.error(`❌ ${test.name} - 服务未启动`);
      } else if (error.response) {
        logger.error(`❌ ${test.name} - HTTP ${error.response.status}: ${error.response.statusText}`);
      } else {
        logger.error(`❌ ${test.name} - ${error.message}`);
      }
    }
    
    // 测试间隔
    await new Promise(resolve => setTimeout(resolve, 500));
  }
  
  logger.info(`📊 测试结果: ${passedTests}/${tests.length} 通过`);
  
  if (passedTests === tests.length) {
    logger.success('🎉 所有测试通过！');
    process.exit(0);
  } else {
    logger.error('💥 部分测试失败');
    process.exit(1);
  }
}

testAPI();
