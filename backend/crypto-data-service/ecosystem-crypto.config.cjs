// PM2 配置文件 - 独立数字货币数据抓取服务
module.exports = {
  apps: [
    // 数字货币数据抓取API服务 (端口8093)
    {
      name: 'crypto-data-service',
      script: 'src/app-optimized.js',
      cwd: '/root/日本金融项目/backend/crypto-data-service',
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: '1G',
      env: {
        NODE_ENV: 'production',
        SERVICE_PORT: 8093,
        SERVICE_HOST: '0.0.0.0',
        EODHD_API_KEY: '68f33dad298029.29751574',
        DATABASE_URL: 'postgresql://financial_user:financial_password@localhost:5433/financial_db'
      },
      error_file: '/root/日本金融项目/backend/crypto-data-service/logs/crypto-data-service-error.log',
      out_file: '/root/日本金融项目/backend/crypto-data-service/logs/crypto-data-service-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
      merge_logs: true,
      // 重启策略
      exp_backoff_restart_delay: 100,
      max_restarts: 10,
      min_uptime: '10s',
      // 健康检查
      listen_timeout: 10000,
      kill_timeout: 5000
    }
  ]
};
