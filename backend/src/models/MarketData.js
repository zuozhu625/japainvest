import { getPrismaClient } from '../config/database.js';

const prisma = getPrismaClient();
import { logger } from '../utils/logger.js';

export class MarketDataModel {
  // 根据交易符号和类型查找市场数据
  static async findBySymbol(symbol, type) {
    try {
      const marketData = await prisma.marketData.findFirst({
        where: {
          symbol: symbol.toUpperCase(),
          type: type.toLowerCase(),
        },
        orderBy: {
          timestamp: 'desc',
        },
      });

      return marketData;
    } catch (error) {
      logger.error('Error finding market data by symbol:', error);
      throw error;
    }
  }

  // 创建或更新市场数据
  static async upsert(symbol, type, data) {
    try {
      const marketData = await prisma.marketData.upsert({
        where: {
          symbol_type_timestamp: {
            symbol: symbol.toUpperCase(),
            type: type.toLowerCase(),
            timestamp: data.timestamp || new Date(),
          },
        },
        update: {
          name: data.name,
          price: data.price,
          priceUsd: data.priceUsd,
          marketCap: data.marketCap,
          volume24h: data.volume24h,
          change24h: data.change24h,
          changePercent: data.changePercent,
          high24h: data.high24h,
          low24h: data.low24h,
          extraData: data.extraData,
          source: data.source,
          sourceId: data.sourceId,
        },
        create: {
          symbol: symbol.toUpperCase(),
          name: data.name || symbol.toUpperCase(),
          type: type.toLowerCase(),
          price: data.price,
          priceUsd: data.priceUsd,
          marketCap: data.marketCap,
          volume24h: data.volume24h,
          change24h: data.change24h,
          changePercent: data.changePercent,
          high24h: data.high24h,
          low24h: data.low24h,
          extraData: data.extraData,
          source: data.source,
          sourceId: data.sourceId,
          timestamp: data.timestamp || new Date(),
        },
      });

      return marketData;
    } catch (error) {
      logger.error('Error upserting market data:', error);
      throw error;
    }
  }

  // 获取多个交易符号的市场数据
  static async findBySymbols(symbols, type) {
    try {
      const marketData = await prisma.marketData.findMany({
        where: {
          symbol: {
            in: symbols.map(s => s.toUpperCase()),
          },
          type: type.toLowerCase(),
        },
        orderBy: {
          timestamp: 'desc',
        },
      });

      // 按symbol分组，取最新的数据
      const latestData = {};
      marketData.forEach(data => {
        if (!latestData[data.symbol] || data.timestamp > latestData[data.symbol].timestamp) {
          latestData[data.symbol] = data;
        }
      });

      return Object.values(latestData);
    } catch (error) {
      logger.error('Error finding market data by symbols:', error);
      throw error;
    }
  }

  // 获取市场数据列表（分页）
  static async findMany(options = {}) {
    try {
      const {
        page = 1,
        limit = 20,
        type,
        symbol,
        sortBy = 'timestamp',
        sortOrder = 'desc',
      } = options;

      const where = {};
      if (type) where.type = type.toLowerCase();
      if (symbol) where.symbol = symbol.toUpperCase();

      const [marketData, total] = await Promise.all([
        prisma.marketData.findMany({
          where,
          orderBy: {
            [sortBy]: sortOrder,
          },
          skip: (page - 1) * limit,
          take: limit,
        }),
        prisma.marketData.count({ where }),
      ]);

      return {
        marketData,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit),
        },
      };
    } catch (error) {
      logger.error('Error finding market data list:', error);
      throw error;
    }
  }

  // 删除市场数据
  static async delete(symbol, type, timestamp) {
    try {
      const result = await prisma.marketData.deleteMany({
        where: {
          symbol: symbol.toUpperCase(),
          type: type.toLowerCase(),
          ...(timestamp && { timestamp }),
        },
      });

      return result.count > 0;
    } catch (error) {
      logger.error('Error deleting market data:', error);
      throw error;
    }
  }

  // 获取市场统计数据
  static async getStats() {
    try {
      const [cryptoCount, stockCount, totalRecords] = await Promise.all([
        prisma.marketData.count({
          where: { type: 'crypto' },
        }),
        prisma.marketData.count({
          where: { type: 'stock' },
        }),
        prisma.marketData.count(),
      ]);

      return {
        cryptoCount,
        stockCount,
        totalRecords,
        types: {
          crypto: cryptoCount,
          stock: stockCount,
        },
      };
    } catch (error) {
      logger.error('Error getting market data stats:', error);
      throw error;
    }
  }
}
