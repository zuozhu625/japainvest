import winston from 'winston';
import fs from 'fs';
import path from 'path';

// 简化配置，移除外部依赖
const logConfig = {
  level: process.env.LOG_LEVEL || 'info',
  file: process.env.LOG_FILE_PATH || './logs/us-stock-service.log'
};

// 确保日志目录存在
const logDir = path.dirname(logConfig.file);
if (!fs.existsSync(logDir)) {
  fs.mkdirSync(logDir, { recursive: true });
}

// 自定义日志格式
const logFormat = winston.format.combine(
  winston.format.timestamp({
    format: 'YYYY-MM-DD HH:mm:ss'
  }),
  winston.format.errors({ stack: true }),
  winston.format.json(),
  winston.format.printf(({ timestamp, level, message, stack, ...meta }) => {
    let log = `${timestamp} [${level.toUpperCase()}]: ${message}`;
    
    if (stack) {
      log += `\n${stack}`;
    }
    
    if (Object.keys(meta).length > 0) {
      try {
        log += `\n${JSON.stringify(meta, null, 2)}`;
      } catch (error) {
        // 处理循环引用
        log += `\n${JSON.stringify(meta, (key, value) => {
          if (key === 'socket' || key === '_httpMessage' || key === 'req' || key === 'res') {
            return '[Circular]';
          }
          return value;
        }, 2)}`;
      }
    }
    
    return log;
  })
);

// 控制台格式
const consoleFormat = winston.format.combine(
  winston.format.colorize(),
  winston.format.timestamp({
    format: 'HH:mm:ss'
  }),
  winston.format.printf(({ timestamp, level, message, stack }) => {
    let log = `${timestamp} ${level}: ${message}`;
    if (stack) {
      log += `\n${stack}`;
    }
    return log;
  })
);

// 创建传输器
const transports = [
  // 控制台输出
  new winston.transports.Console({
    level: process.env.NODE_ENV === 'development' ? 'debug' : 'info',
    format: consoleFormat
  }),
  
  // 文件输出 - 所有日志
  new winston.transports.File({
    filename: logConfig.file,
    level: logConfig.level,
    format: logFormat,
    maxsize: 5242880, // 5MB
    maxFiles: 5
  }),
  
  // 文件输出 - 错误日志
  new winston.transports.File({
    filename: path.join(logDir, 'error.log'),
    level: 'error',
    format: logFormat,
    maxsize: 5242880, // 5MB
    maxFiles: 5
  })
];

// 创建logger实例
export const logger = winston.createLogger({
  level: logConfig.level,
  format: logFormat,
  transports,
  exitOnError: false
});

// 开发环境下添加调试信息
if (process.env.NODE_ENV === 'development') {
  logger.debug('Logger initialized in development mode');
}

// 导出便捷方法
export const logRequest = (req, res, next) => {
  const start = Date.now();
  
  res.on('finish', () => {
    const duration = Date.now() - start;
    const { method, url, ip } = req;
    const { statusCode } = res;
    
    const logData = {
      method,
      url,
      statusCode,
      duration: `${duration}ms`,
      ip,
      userAgent: req.get('User-Agent')
    };
    
    if (statusCode >= 400) {
      logger.warn('HTTP Request', logData);
    } else {
      logger.info('HTTP Request', logData);
    }
  });
  
  next();
};

// 数据库查询日志
export const logQuery = (query, params, duration) => {
  logger.debug('Database Query', {
    query: query.replace(/\s+/g, ' ').trim(),
    params,
    duration: `${duration}ms`
  });
};

// API错误日志
export const logApiError = (error, req) => {
  logger.error('API Error', {
    error: error.message,
    stack: error.stack,
    method: req.method,
    url: req.url,
    body: req.body,
    params: req.params,
    query: req.query,
    ip: req.ip,
    userAgent: req.get('User-Agent')
  });
};

export default logger;