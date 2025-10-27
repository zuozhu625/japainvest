/**
 * 发布时间定时管理配置
 * 用于控制专家解读和其他内容的发布时间
 * 
 * 更新日志:
 * - 2025-10-27: 统一 expert-insight 和 market-analysis，移除冗余配置
 */

const moment = require('moment-timezone');

// 定时发布配置
const publishingSchedule = {
  // 暗号通貨専門家解読 (数字货币专家解读 + 市场分析统一)
  'crypto-expert-insight': {
    enabled: true,
    publishWindow: {
      startHour: 7,      // 07:00
      endHour: 19,       // 19:00 (覆盖原有 08:00-18:00 和 07:00-19:00)
      timezone: 'Asia/Tokyo'
    },
    initialStatus: 'pending',
    autoPublish: {
      enabled: true,
      immediateInWindow: true,
      scheduleForNextWindow: true
    }
  },

  // 株式専門家解読 (股票专家解读 + 市场分析统一)
  'stock-expert-insight': {
    enabled: true,
    publishWindow: {
      startHour: 7,      // 07:00
      endHour: 19,       // 19:00 (覆盖原有 08:00-18:00 和 07:00-19:00)
      timezone: 'Asia/Tokyo'
    },
    initialStatus: 'pending',
    autoPublish: {
      enabled: true,
      immediateInWindow: true,
      scheduleForNextWindow: true
    }
  },

  // 新闻内容 (数字货币和股票新闻)
  'crypto-news': {
    enabled: true,
    publishWindow: {
      startHour: 6,
      endHour: 22,
      timezone: 'Asia/Tokyo'
    },
    initialStatus: 'pending',
    autoPublish: {
      enabled: true,
      immediateInWindow: true,
      scheduleForNextWindow: true
    }
  },

  'stock-news': {
    enabled: true,
    publishWindow: {
      startHour: 6,
      endHour: 22,
      timezone: 'Asia/Tokyo'
    },
    initialStatus: 'pending',
    autoPublish: {
      enabled: true,
      immediateInWindow: true,
      scheduleForNextWindow: true
    }
  },

  // 个体分析报告
  'crypto-individual-analysis': {
    enabled: true,
    publishWindow: {
      startHour: 8,
      endHour: 20,
      timezone: 'Asia/Tokyo'
    },
    initialStatus: 'pending',
    autoPublish: {
      enabled: true,
      immediateInWindow: true,
      scheduleForNextWindow: true
    }
  },

  'stock-individual-analysis': {
    enabled: true,
    publishWindow: {
      startHour: 8,
      endHour: 20,
      timezone: 'Asia/Tokyo'
    },
    initialStatus: 'pending',
    autoPublish: {
      enabled: true,
      immediateInWindow: true,
      scheduleForNextWindow: true
    }
  }
};

/**
 * 检查是否在发布窗口内
 */
function isInPublishWindow(category, currentDate = new Date()) {
  const config = publishingSchedule[category];
  if (!config || !config.enabled) return true;

  const jstTime = moment(currentDate).tz(config.publishWindow.timezone);
  const hour = jstTime.hour();

  return hour >= config.publishWindow.startHour && hour < config.publishWindow.endHour;
}

/**
 * 获取下一个发布窗口的开始时间
 */
function getNextPublishWindow(category, currentDate = new Date()) {
  const config = publishingSchedule[category];
  if (!config || !config.enabled) return currentDate;

  let nextWindow = moment(currentDate).tz(config.publishWindow.timezone);
  const hour = nextWindow.hour();

  if (hour < config.publishWindow.startHour) {
    nextWindow.hour(config.publishWindow.startHour).minute(0).second(0);
  } else if (hour >= config.publishWindow.endHour) {
    nextWindow.add(1, 'day').hour(config.publishWindow.startHour).minute(0).second(0);
  }

  return nextWindow.toDate();
}

/**
 * 确定文章发布时间
 */
function determinePublishTime(category, createdTime = new Date()) {
  const config = publishingSchedule[category];
  
  if (!config || !config.enabled || !config.autoPublish.enabled) {
    return {
      status: 'published',
      publishedAt: createdTime,
      scheduledFor: null
    };
  }

  const isInWindow = isInPublishWindow(category, createdTime);

  if (isInWindow && config.autoPublish.immediateInWindow) {
    return {
      status: 'published',
      publishedAt: createdTime,
      scheduledFor: null
    };
  } else if (!isInWindow && config.autoPublish.scheduleForNextWindow) {
    const nextWindow = getNextPublishWindow(category, createdTime);
    return {
      status: 'scheduled',
      publishedAt: null,
      scheduledFor: nextWindow
    };
  }

  return {
    status: 'published',
    publishedAt: createdTime,
    scheduledFor: null
  };
}

/**
 * 获取发布配置
 */
function getPublishingConfig(category) {
  return publishingSchedule[category] || null;
}

/**
 * 更新发布配置
 */
function updatePublishingConfig(category, newConfig) {
  if (publishingSchedule[category]) {
    publishingSchedule[category] = {
      ...publishingSchedule[category],
      ...newConfig
    };
    return true;
  }
  return false;
}

module.exports = {
  publishingSchedule,
  isInPublishWindow,
  getNextPublishWindow,
  determinePublishTime,
  getPublishingConfig,
  updatePublishingConfig
};
