/**
 * 简化的日志工具
 */

class Logger {
  constructor() {
    this.colors = {
      reset: '\x1b[0m',
      red: '\x1b[31m',
      green: '\x1b[32m',
      yellow: '\x1b[33m',
      blue: '\x1b[34m',
      magenta: '\x1b[35m',
      cyan: '\x1b[36m'
    };
  }

  formatTime() {
    return new Date().toISOString().replace('T', ' ').slice(0, 19);
  }

  log(level, message, ...args) {
    const timestamp = this.formatTime();
    const colorMap = {
      info: this.colors.blue,
      warn: this.colors.yellow,
      error: this.colors.red,
      success: this.colors.green,
      debug: this.colors.magenta
    };
    
    const color = colorMap[level] || this.colors.reset;
    const resetColor = this.colors.reset;
    
    console.log(`${timestamp} ${color}[${level.toUpperCase()}]${resetColor} ${message}`, ...args);
  }

  info(message, ...args) {
    this.log('info', message, ...args);
  }

  warn(message, ...args) {
    this.log('warn', message, ...args);
  }

  error(message, ...args) {
    this.log('error', message, ...args);
  }

  success(message, ...args) {
    this.log('success', message, ...args);
  }

  debug(message, ...args) {
    if (process.env.LOG_LEVEL === 'debug') {
      this.log('debug', message, ...args);
    }
  }
}

const logger = new Logger();
export default logger;
