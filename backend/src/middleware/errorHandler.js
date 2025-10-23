import { logger, logApiError } from '../utils/logger.js';
import { config } from '../config/index.js';

// 自定义错误类
export class AppError extends Error {
  constructor(message, statusCode = 500, code = 'INTERNAL_ERROR') {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.isOperational = true;
    
    Error.captureStackTrace(this, this.constructor);
  }
}

// 验证错误类
export class ValidationError extends AppError {
  constructor(message, details = null) {
    super(message, 400, 'VALIDATION_ERROR');
    this.details = details;
  }
}

// 数据库错误类
export class DatabaseError extends AppError {
  constructor(message, originalError = null) {
    super(message, 500, 'DATABASE_ERROR');
    this.originalError = originalError;
  }
}

// 认证错误类
export class AuthenticationError extends AppError {
  constructor(message = 'Authentication failed') {
    super(message, 401, 'AUTHENTICATION_ERROR');
  }
}

// 授权错误类
export class AuthorizationError extends AppError {
  constructor(message = 'Access denied') {
    super(message, 403, 'AUTHORIZATION_ERROR');
  }
}

// 资源未找到错误类
export class NotFoundError extends AppError {
  constructor(resource = 'Resource') {
    super(`${resource} not found`, 404, 'NOT_FOUND');
  }
}

// 冲突错误类
export class ConflictError extends AppError {
  constructor(message = 'Resource conflict') {
    super(message, 409, 'CONFLICT_ERROR');
  }
}

// 处理Prisma错误
const handlePrismaError = (error) => {
  switch (error.code) {
    case 'P2002':
      return new ConflictError('A record with this data already exists');
    case 'P2025':
      return new NotFoundError('Record');
    case 'P2003':
      return new ValidationError('Foreign key constraint failed');
    case 'P2014':
      return new ValidationError('Invalid data provided');
    default:
      return new DatabaseError('Database operation failed', error);
  }
};

// 处理验证错误
const handleValidationError = (error) => {
  if (error.isJoi) {
    const details = error.details.map(detail => ({
      field: detail.path.join('.'),
      message: detail.message,
      value: detail.context?.value
    }));
    
    return new ValidationError('Validation failed', details);
  }
  
  return new ValidationError(error.message);
};

// 主错误处理中间件
export const errorHandler = (error, req, res, next) => {
  let err = error;
  
  // 记录错误日志
  logApiError(error, req);
  
  // 处理不同类型的错误
  if (error.name === 'PrismaClientKnownRequestError') {
    err = handlePrismaError(error);
  } else if (error.name === 'ValidationError' || error.isJoi) {
    err = handleValidationError(error);
  } else if (error.name === 'JsonWebTokenError') {
    err = new AuthenticationError('Invalid token');
  } else if (error.name === 'TokenExpiredError') {
    err = new AuthenticationError('Token expired');
  } else if (error.name === 'SyntaxError' && error.status === 400) {
    err = new ValidationError('Invalid JSON format');
  } else if (!error.isOperational) {
    // 未知错误，转换为通用错误
    err = new AppError(
      config.env === 'production' ? 'Something went wrong' : error.message,
      500,
      'INTERNAL_ERROR'
    );
  }
  
  // 构建错误响应
  const errorResponse = {
    success: false,
    error: {
      code: err.code || 'INTERNAL_ERROR',
      message: err.message,
      timestamp: new Date().toISOString(),
      path: req.path,
      method: req.method
    }
  };
  
  // 开发环境下包含更多调试信息
  if (config.env === 'development') {
    errorResponse.error.stack = err.stack;
    if (err.details) {
      errorResponse.error.details = err.details;
    }
    if (err.originalError) {
      errorResponse.error.originalError = err.originalError.message;
    }
  }
  
  // 发送错误响应
  res.status(err.statusCode || 500).json(errorResponse);
};

// 异步错误包装器
export const asyncHandler = (fn) => {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};

// 验证中间件
export const validate = (schema, property = 'body') => {
  return (req, res, next) => {
    const { error, value } = schema.validate(req[property], {
      abortEarly: false,
      stripUnknown: true
    });
    
    if (error) {
      return next(new ValidationError('Validation failed', error.details));
    }
    
    req[property] = value;
    next();
  };
};

export default errorHandler;