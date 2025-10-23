/**
 * 多市场配置统一导出
 */

import baseConfig from './base.js';
import usConfig from './markets/us.js';
import jpConfig from './markets/jp.js';
import hkConfig from './markets/hk.js';
import cnConfig from './markets/cn.js';

// 市场配置映射
export const MARKET_CONFIGS = {
  US: usConfig,
  JP: jpConfig,
  HK: hkConfig,
  CN: cnConfig
};

// 获取指定市场配置
export function getMarketConfig(market) {
  const config = MARKET_CONFIGS[market?.toUpperCase()];
  if (!config) {
    throw new Error(`Unsupported market: ${market}`);
  }
  return config;
}

// 获取所有支持的市场
export function getSupportedMarkets() {
  return Object.keys(MARKET_CONFIGS);
}

// 获取市场基础信息
export function getMarketInfo(market) {
  const marketCode = market?.toUpperCase();
  const marketInfo = baseConfig.SUPPORTED_MARKETS[marketCode];
  if (!marketInfo) {
    throw new Error(`Unsupported market: ${market}`);
  }
  return marketInfo;
}

// 检查市场是否在交易时间
export function isMarketOpen(market) {
  const marketInfo = getMarketInfo(market);
  const now = new Date();
  const marketTime = new Date(now.toLocaleString("en-US", {timeZone: marketInfo.timezone}));
  
  const currentDay = marketTime.getDay();
  const currentTime = marketTime.getHours() * 100 + marketTime.getMinutes();
  
  // 检查是否为交易日
  if (!marketInfo.tradingHours.days.includes(currentDay)) {
    return false;
  }
  
  // 检查交易时间
  if (marketInfo.tradingHours.open && marketInfo.tradingHours.close) {
    // 连续交易时间 (如美股)
    const openTime = parseInt(marketInfo.tradingHours.open.replace(':', ''));
    const closeTime = parseInt(marketInfo.tradingHours.close.replace(':', ''));
    return currentTime >= openTime && currentTime <= closeTime;
  } else if (marketInfo.tradingHours.morning && marketInfo.tradingHours.afternoon) {
    // 分段交易时间 (如亚洲市场)
    const morningOpen = parseInt(marketInfo.tradingHours.morning.open.replace(':', ''));
    const morningClose = parseInt(marketInfo.tradingHours.morning.close.replace(':', ''));
    const afternoonOpen = parseInt(marketInfo.tradingHours.afternoon.open.replace(':', ''));
    const afternoonClose = parseInt(marketInfo.tradingHours.afternoon.close.replace(':', ''));
    
    return (currentTime >= morningOpen && currentTime <= morningClose) ||
           (currentTime >= afternoonOpen && currentTime <= afternoonClose);
  }
  
  return false;
}

// 获取市场当前状态
export function getMarketStatus(market) {
  const marketInfo = getMarketInfo(market);
  const isOpen = isMarketOpen(market);
  const now = new Date();
  const marketTime = new Date(now.toLocaleString("en-US", {timeZone: marketInfo.timezone}));
  
  return {
    market: market.toUpperCase(),
    name: marketInfo.name,
    isOpen,
    timezone: marketInfo.timezone,
    localTime: marketTime.toISOString(),
    currency: marketInfo.currency,
    tradingHours: marketInfo.tradingHours
  };
}

// 获取所有市场状态
export function getAllMarketsStatus() {
  return getSupportedMarkets().map(market => getMarketStatus(market));
}

// 导出基础配置
export { baseConfig };

// 导出各市场配置
export { usConfig, jpConfig, hkConfig, cnConfig };

export default {
  baseConfig,
  MARKET_CONFIGS,
  getMarketConfig,
  getSupportedMarkets,
  getMarketInfo,
  isMarketOpen,
  getMarketStatus,
  getAllMarketsStatus
};
