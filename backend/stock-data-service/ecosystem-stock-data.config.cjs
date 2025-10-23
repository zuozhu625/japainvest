/**
 * PM2配置文件 - 多市场股票数据服务
 * 管理两个独立进程:
 * 1. API服务器 (start-api-server.js) - 提供HTTP API接口
 * 2. 数据收集器 (start-data-collector.js) - 后台定时数据收集 (每20分钟)
 * 
 * 支持市场: 美股(US)、日股(JP)、港股(HK)、A股(CN)
 */

module.exports = {
  apps: [
    {
      // API服务器
      name: 'stock-data-api',
      script: 'start-api-server.js',
      cwd: '/root/日本金融项目/backend/stock-data-service',
      instances: 1,
      exec_mode: 'fork',
      watch: false,
      max_memory_restart: '1G',
      env: {
        NODE_ENV: 'production',
        STOCK_DATA_SERVICE_PORT: 8094,
        STOCK_DATA_SERVICE_HOST: '0.0.0.0',
        RATE_LIMIT_MAX: 1000,
        CORS_ORIGIN: '*',
        EODHD_API_KEY: '68f33dad298029.29751574',
        DATABASE_URL: 'postgresql://financial_user:financial_password@localhost:5433/financial_db'
      },
      error_file: '/root/日本金融项目/backend/stock-data-service/logs/stock-data-api-error.log',
      out_file: '/root/日本金融项目/backend/stock-data-service/logs/stock-data-api-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
      merge_logs: true,
      // 重启策略
      exp_backoff_restart_delay: 100,
      max_restarts: 10,
      min_uptime: '10s',
      // 健康检查
      health_check_http: {
        url: 'http://localhost:8094/health',
        interval: 30000,
        timeout: 5000,
        max_failures: 3
      }
    },
    {
      // 数据收集器
      name: 'stock-data-collector',
      script: 'start-data-collector.js',
      cwd: '/root/日本金融项目/backend/stock-data-service',
      instances: 1,
      exec_mode: 'fork',
      watch: false,
      max_memory_restart: '1G',
      env: {
        NODE_ENV: 'production',
        TZ: 'Asia/Shanghai', // 中国时间
        EODHD_API_KEY: '68f33dad298029.29751574',
        DATABASE_URL: 'postgresql://financial_user:financial_password@localhost:5433/financial_db',
        COLLECTION_INTERVAL_MINUTES: '20'
      },
      error_file: '/root/日本金融项目/backend/stock-data-service/logs/stock-data-collector-error.log',
      out_file: '/root/日本金融项目/backend/stock-data-service/logs/stock-data-collector-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
      merge_logs: true,
      // 重启策略
      exp_backoff_restart_delay: 100,
      max_restarts: 10,
      min_uptime: '10s',
      // 定时任务不需要HTTP健康检查
      autorestart: true,
      restart_delay: 5000
    }
  ]
};
