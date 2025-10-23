/**
 * 数据收集控制器
 * 提供数据收集调度器的管理API
 */

import logger from '../logger.js';

class DataCollectionController {
  constructor(dataScheduler) {
    this.dataScheduler = dataScheduler;
  }

  /**
   * 获取数据收集统计信息
   */
  async getStatistics(req, res) {
    try {
      const stats = this.dataScheduler.getStatistics();
      
      res.json({
        success: true,
        data: {
          ...stats,
          lastRunTimeFormatted: stats.lastRunTime ? 
            stats.lastRunTime.toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' }) : null,
          lastSuccessTimeFormatted: stats.lastSuccessTime ? 
            stats.lastSuccessTime.toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' }) : null,
          uptimeFormatted: this.formatUptime(stats.uptime)
        }
      });
      
    } catch (error) {
      logger.error('获取统计信息失败:', error);
      res.status(500).json({
        success: false,
        error: error.message
      });
    }
  }

  /**
   * 手动触发数据收集
   */
  async triggerCollection(req, res) {
    try {
      logger.info('📡 API触发数据收集...');
      
      // 异步执行数据收集，不阻塞响应
      this.dataScheduler.triggerCollection().catch(error => {
        logger.error('手动触发的数据收集失败:', error);
      });
      
      res.json({
        success: true,
        message: '数据收集已触发，请查看日志了解进度'
      });
      
    } catch (error) {
      logger.error('触发数据收集失败:', error);
      res.status(500).json({
        success: false,
        error: error.message
      });
    }
  }

  /**
   * 获取市场配置
   */
  async getMarketConfig(req, res) {
    try {
      const config = this.dataScheduler.marketConfig;
      
      res.json({
        success: true,
        data: config
      });
      
    } catch (error) {
      logger.error('获取市场配置失败:', error);
      res.status(500).json({
        success: false,
        error: error.message
      });
    }
  }

  /**
   * 更新市场配置
   */
  async updateMarketConfig(req, res) {
    try {
      const { marketCode } = req.params;
      const config = req.body;
      
      this.dataScheduler.updateMarketConfig(marketCode, config);
      
      logger.info(`✅ 市场配置已更新: ${marketCode}`, config);
      
      res.json({
        success: true,
        message: `市场 ${marketCode} 配置已更新`
      });
      
    } catch (error) {
      logger.error('更新市场配置失败:', error);
      res.status(400).json({
        success: false,
        error: error.message
      });
    }
  }

  /**
   * 启用/禁用市场
   */
  async toggleMarket(req, res) {
    try {
      const { marketCode } = req.params;
      const { enabled } = req.body;
      
      this.dataScheduler.toggleMarket(marketCode, enabled);
      
      logger.info(`${enabled ? '✅ 启用' : '❌ 禁用'} 市场: ${marketCode}`);
      
      res.json({
        success: true,
        message: `市场 ${marketCode} 已${enabled ? '启用' : '禁用'}`
      });
      
    } catch (error) {
      logger.error('切换市场状态失败:', error);
      res.status(400).json({
        success: false,
        error: error.message
      });
    }
  }

  /**
   * 获取调度器状态
   */
  async getSchedulerStatus(req, res) {
    try {
      const stats = this.dataScheduler.getStatistics();
      
      res.json({
        success: true,
        data: {
          isRunning: stats.isRunning,
          isCollecting: stats.isCollecting,
          nextRunTime: stats.nextRunTime,
          lastRunTime: stats.lastRunTime,
          lastError: stats.lastError,
          enabledMarkets: Object.entries(this.dataScheduler.marketConfig)
            .filter(([_, config]) => config.enabled)
            .map(([code, config]) => ({ code, name: config.name }))
        }
      });
      
    } catch (error) {
      logger.error('获取调度器状态失败:', error);
      res.status(500).json({
        success: false,
        error: error.message
      });
    }
  }

  /**
   * 格式化运行时间
   */
  formatUptime(ms) {
    if (!ms) return '0秒';
    
    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);
    
    if (days > 0) {
      return `${days}天${hours % 24}小时${minutes % 60}分钟`;
    } else if (hours > 0) {
      return `${hours}小时${minutes % 60}分钟`;
    } else if (minutes > 0) {
      return `${minutes}分钟${seconds % 60}秒`;
    } else {
      return `${seconds}秒`;
    }
  }
}

export default DataCollectionController;
