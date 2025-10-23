/**
 * PM2 配置文件 - 市场分析调度器
 */

module.exports = {
  apps: [
    {
      name: 'market-analysis-scheduler',
      script: './start-market-scheduler.js',
      cwd: '/root/日本金融项目/backend/langchain',
      instances: 1,
      exec_mode: 'fork',
      watch: false,
      max_memory_restart: '1G',
      env: {
        NODE_ENV: 'production',
        TZ: 'Asia/Tokyo'
      },
      log_file: './logs/market-scheduler.log',
      out_file: './logs/market-scheduler-out.log',
      error_file: './logs/market-scheduler-error.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss',
      merge_logs: true,
      autorestart: true,
      restart_delay: 5000,
      max_restarts: 10,
      min_uptime: '10s'
    }
  ]
};