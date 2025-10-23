module.exports = {
  level: process.env.LOG_LEVEL || 'info',
  format: 'combined',
  datePattern: 'YYYY-MM-DD',
  maxSize: '20m',
  maxFiles: '14d',
  
  // 文件日志配置
  files: {
    error: 'logs/error.log',
    combined: 'logs/combined.log',
    analysis: 'logs/analysis.log'
  },
  
  // 控制台输出配置
  console: {
    level: 'debug',
    colorize: true,
    timestamp: true
  }
};