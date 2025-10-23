/**
 * 数据验证工具类
 * 统一的数据质量检查和验证
 */

class DataValidator {
  /**
   * 验证数据完整性
   */
  static validateDataQuality(data, options = {}) {
    const {
      requiredFields = [],
      minRecords = 1,
      dataType = 'unknown'
    } = options;

    const result = {
      valid: true,
      issues: [],
      warnings: [],
      recordCount: 0
    };

    // 检查数据是否存在
    if (!data) {
      result.valid = false;
      result.issues.push(`${dataType}数据为null或undefined`);
      return result;
    }

    // 检查数组数据
    if (Array.isArray(data)) {
      result.recordCount = data.length;

      if (data.length === 0) {
        result.valid = false;
        result.issues.push(`${dataType}数据为空数组`);
        return result;
      }

      if (data.length < minRecords) {
        result.valid = false;
        result.issues.push(`${dataType}数据记录数(${data.length})少于最低要求(${minRecords})`);
      }

      // 检查必需字段
      if (requiredFields.length > 0) {
        const sample = data[0];
        const missingFields = this.checkRequiredFields(sample, requiredFields);
        
        if (missingFields.length > 0) {
          result.valid = false;
          result.issues.push(`${dataType}数据缺少必需字段: ${missingFields.join(', ')}`);
        }

        // 检查空值比例
        const nullStats = this.analyzeNullValues(data, requiredFields);
        for (const [field, stats] of Object.entries(nullStats)) {
          if (stats.nullRatio > 0.5) { // 超过50%为空
            result.warnings.push(`字段${field}空值比例过高: ${(stats.nullRatio * 100).toFixed(1)}%`);
          }
        }
      }
    } else {
      // 单个对象
      result.recordCount = 1;
      
      if (requiredFields.length > 0) {
        const missingFields = this.checkRequiredFields(data, requiredFields);
        
        if (missingFields.length > 0) {
          result.valid = false;
          result.issues.push(`${dataType}数据缺少必需字段: ${missingFields.join(', ')}`);
        }
      }
    }

    return result;
  }

  /**
   * 检查必需字段
   */
  static checkRequiredFields(data, requiredFields) {
    const missingFields = [];
    
    for (const field of requiredFields) {
      if (data[field] === null || data[field] === undefined) {
        missingFields.push(field);
      }
    }
    
    return missingFields;
  }

  /**
   * 分析空值情况
   */
  static analyzeNullValues(dataArray, fields) {
    const stats = {};
    
    for (const field of fields) {
      let nullCount = 0;
      
      for (const item of dataArray) {
        if (item[field] === null || item[field] === undefined) {
          nullCount++;
        }
      }
      
      stats[field] = {
        nullCount,
        nullRatio: nullCount / dataArray.length,
        totalCount: dataArray.length
      };
    }
    
    return stats;
  }

  /**
   * 验证数值范围
   */
  static validateNumericRange(value, min, max, fieldName = 'value') {
    const issues = [];
    
    if (typeof value !== 'number' || isNaN(value)) {
      issues.push(`${fieldName}不是有效数字`);
      return { valid: false, issues };
    }
    
    if (value < min) {
      issues.push(`${fieldName}(${value})低于最小值(${min})`);
    }
    
    if (value > max) {
      issues.push(`${fieldName}(${value})超过最大值(${max})`);
    }
    
    return {
      valid: issues.length === 0,
      issues
    };
  }

  /**
   * 验证日期范围
   */
  static validateDateRange(date, startDate, endDate, fieldName = 'date') {
    const issues = [];
    
    const dateObj = new Date(date);
    const startObj = new Date(startDate);
    const endObj = new Date(endDate);
    
    if (isNaN(dateObj.getTime())) {
      issues.push(`${fieldName}不是有效日期`);
      return { valid: false, issues };
    }
    
    if (dateObj < startObj) {
      issues.push(`${fieldName}早于起始日期`);
    }
    
    if (dateObj > endObj) {
      issues.push(`${fieldName}晚于结束日期`);
    }
    
    return {
      valid: issues.length === 0,
      issues
    };
  }

  /**
   * 验证技术指标数据
   */
  static validateTechnicalData(data) {
    const requiredFields = ['ema20', 'ema50', 'rsi14', 'macdDif'];
    const result = this.validateDataQuality(data, {
      requiredFields,
      minRecords: 5,
      dataType: '技术指标'
    });

    // 额外的技术指标验证
    if (result.valid && Array.isArray(data) && data.length > 0) {
      const latest = data[data.length - 1];
      
      // RSI 范围检查
      if (latest.rsi14 !== null && latest.rsi14 !== undefined) {
        if (latest.rsi14 < 0 || latest.rsi14 > 100) {
          result.warnings.push(`RSI14值(${latest.rsi14})超出正常范围[0-100]`);
        }
      }
      
      // EMA顺序检查
      if (latest.ema20 && latest.ema50 && latest.ema200) {
        // 检查EMA是否合理（可选）
        if (latest.ema20 < 0 || latest.ema50 < 0 || latest.ema200 < 0) {
          result.warnings.push('EMA值存在负数');
        }
      }
    }

    return result;
  }

  /**
   * 验证价格数据
   */
  static validatePriceData(data) {
    const requiredFields = ['close', 'date'];
    const result = this.validateDataQuality(data, {
      requiredFields,
      minRecords: 1,
      dataType: '价格'
    });

    // 额外的价格数据验证
    if (result.valid && Array.isArray(data)) {
      for (let i = 0; i < data.length; i++) {
        const item = data[i];
        
        // 检查价格是否为正数
        if (item.close !== null && item.close !== undefined && item.close <= 0) {
          result.warnings.push(`第${i}条记录的收盘价(${item.close})不是正数`);
        }
        
        // 检查异常波动（可选）
        if (i > 0) {
          const prevClose = data[i-1].close;
          if (prevClose && item.close) {
            const change = Math.abs((item.close - prevClose) / prevClose);
            if (change > 0.5) { // 单日涨跌超过50%
              result.warnings.push(`第${i}条记录存在异常波动: ${(change * 100).toFixed(1)}%`);
            }
          }
        }
      }
    }

    return result;
  }

  /**
   * 生成验证报告
   */
  static generateValidationReport(validationResults) {
    const allValid = Object.values(validationResults).every(r => r.valid);
    const allIssues = Object.entries(validationResults)
      .filter(([_, r]) => r.issues.length > 0)
      .map(([key, r]) => `${key}: ${r.issues.join(', ')}`);
    const allWarnings = Object.entries(validationResults)
      .filter(([_, r]) => r.warnings && r.warnings.length > 0)
      .map(([key, r]) => `${key}: ${r.warnings.join(', ')}`);

    return {
      valid: allValid,
      summary: {
        totalChecks: Object.keys(validationResults).length,
        passedChecks: Object.values(validationResults).filter(r => r.valid).length,
        failedChecks: Object.values(validationResults).filter(r => !r.valid).length,
        totalIssues: allIssues.length,
        totalWarnings: allWarnings.length
      },
      issues: allIssues,
      warnings: allWarnings,
      details: validationResults
    };
  }

  /**
   * 记录验证结果
   */
  static logValidationResult(result, dataType = 'Data') {
    if (result.valid) {
      console.log(`✅ ${dataType}验证通过 (${result.recordCount}条记录)`);
    } else {
      console.error(`❌ ${dataType}验证失败:`);
      result.issues.forEach(issue => console.error(`  - ${issue}`));
    }
    
    if (result.warnings && result.warnings.length > 0) {
      console.warn(`⚠️  ${dataType}警告:`);
      result.warnings.forEach(warning => console.warn(`  - ${warning}`));
    }
  }
}

export default DataValidator;

