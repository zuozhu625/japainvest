-- CreateTable
CREATE TABLE "articles" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "summary" TEXT,
    "slug" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "subcategory" TEXT,
    "language" TEXT NOT NULL DEFAULT 'ja',
    "status" TEXT NOT NULL DEFAULT 'published',
    "featured" BOOLEAN NOT NULL DEFAULT false,
    "viewCount" INTEGER NOT NULL DEFAULT 0,
    "metaTitle" TEXT,
    "metaDescription" TEXT,
    "keywords" TEXT[],
    "imageUrl" TEXT,
    "imageAlt" TEXT,
    "readingTime" INTEGER,
    "marketTrend" TEXT,
    "priceTarget" DECIMAL(15,8),
    "riskLevel" TEXT,
    "symbol" TEXT,
    "sector" TEXT,
    "companyName" TEXT,
    "externalId" TEXT,
    "url" TEXT,
    "source" TEXT,
    "authorId" TEXT NOT NULL,
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "articles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "authors" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "bio" TEXT,
    "avatar" TEXT,
    "title" TEXT,
    "company" TEXT,
    "expertise" TEXT[],
    "socialLinks" JSONB,
    "verified" BOOLEAN NOT NULL DEFAULT false,
    "articleCount" INTEGER NOT NULL DEFAULT 0,
    "totalViews" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "authors_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tags" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT,
    "color" TEXT,
    "category" TEXT,
    "articleCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tags_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "analysis" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "summary" TEXT,
    "type" TEXT NOT NULL,
    "symbol" TEXT NOT NULL,
    "symbolName" TEXT NOT NULL,
    "recommendation" TEXT,
    "priceTarget" DECIMAL(15,8),
    "currentPrice" DECIMAL(15,8),
    "targetDate" TIMESTAMP(3),
    "confidence" INTEGER,
    "riskLevel" TEXT,
    "aiModel" TEXT,
    "dataSource" TEXT[],
    "marketCap" DECIMAL(20,2),
    "volume24h" DECIMAL(20,2),
    "priceChange24h" DECIMAL(10,4),
    "technicalIndicators" JSONB,
    "authorId" TEXT,
    "externalId" TEXT,
    "analysisData" JSONB,
    "status" TEXT NOT NULL DEFAULT 'active',
    "featured" BOOLEAN NOT NULL DEFAULT false,
    "viewCount" INTEGER NOT NULL DEFAULT 0,
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "analysis_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "market_data" (
    "id" TEXT NOT NULL,
    "symbol" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "price" DECIMAL(15,8) NOT NULL,
    "priceUsd" DECIMAL(15,8),
    "marketCap" DECIMAL(20,2),
    "volume24h" DECIMAL(20,2),
    "change24h" DECIMAL(10,4),
    "changePercent" DECIMAL(10,4),
    "high24h" DECIMAL(15,8),
    "low24h" DECIMAL(15,8),
    "extraData" JSONB,
    "source" TEXT NOT NULL,
    "sourceId" TEXT,
    "timestamp" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "market_data_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "webhook_logs" (
    "id" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "endpoint" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'received',
    "errorMessage" TEXT,
    "resultId" TEXT,
    "resultType" TEXT,
    "timestamp" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "processedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "webhook_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "news_cache" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "link" TEXT NOT NULL,
    "pubDate" TIMESTAMP(3) NOT NULL,
    "sourceName" TEXT NOT NULL,
    "rssDescription" TEXT,
    "sourceLanguage" TEXT NOT NULL DEFAULT 'en',
    "sourcePriority" INTEGER NOT NULL DEFAULT 3,
    "freshnessScore" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "processed" BOOLEAN NOT NULL DEFAULT false,
    "processedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "news_cache_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dim_crypto_asset" (
    "symbol" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "baseChain" TEXT,
    "launchYear" INTEGER,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "minLiquidityThreshold" DECIMAL(15,2) NOT NULL DEFAULT 2000000,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "dim_crypto_asset_pkey" PRIMARY KEY ("symbol")
);

-- CreateTable
CREATE TABLE "dim_crypto_sector" (
    "sectorId" TEXT NOT NULL,
    "sectorName" TEXT NOT NULL,
    "parentSectorId" TEXT,
    "description" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "dim_crypto_sector_pkey" PRIMARY KEY ("sectorId")
);

-- CreateTable
CREATE TABLE "map_asset_sector" (
    "id" SERIAL NOT NULL,
    "symbol" TEXT NOT NULL,
    "sectorId" TEXT NOT NULL,
    "weightRule" TEXT NOT NULL DEFAULT 'cap_weight',
    "customWeight" DECIMAL(5,4) NOT NULL DEFAULT 1.0,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "map_asset_sector_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dim_source" (
    "sourceId" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "endpoint" TEXT,
    "limitPolicy" JSONB,
    "apiKeyRequired" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "dim_source_pkey" PRIMARY KEY ("sourceId")
);

-- CreateTable
CREATE TABLE "fact_crypto_asset_intraday" (
    "asOf" TIMESTAMP(3) NOT NULL,
    "symbol" TEXT NOT NULL,
    "priceUsd" DECIMAL(20,8),
    "mcapUsd" DECIMAL(20,2),
    "volume24hUsd" DECIMAL(20,2),
    "chg1hPct" DECIMAL(8,4),
    "chg24hPct" DECIMAL(8,4),
    "chg7dPct" DECIMAL(8,4),
    "circulatingSupply" DECIMAL(25,2),
    "dominancePct" DECIMAL(8,4),
    "sourceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "fact_crypto_asset_intraday_pkey" PRIMARY KEY ("symbol","asOf")
);

-- CreateTable
CREATE TABLE "fact_crypto_sector_intraday" (
    "asOf" TIMESTAMP(3) NOT NULL,
    "sectorId" TEXT NOT NULL,
    "return1hCapw" DECIMAL(8,4),
    "return24hCapw" DECIMAL(8,4),
    "return7dCapw" DECIMAL(8,4),
    "return1hEqw" DECIMAL(8,4),
    "return24hEqw" DECIMAL(8,4),
    "return7dEqw" DECIMAL(8,4),
    "turnover24hUsd" DECIMAL(20,2),
    "flowProxyPct" DECIMAL(8,4),
    "sampleSize" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "fact_crypto_sector_intraday_pkey" PRIMARY KEY ("sectorId","asOf")
);

-- CreateTable
CREATE TABLE "fact_crypto_deriv_intraday" (
    "asOf" TIMESTAMP(3) NOT NULL,
    "symbol" TEXT NOT NULL,
    "fundingRate" DECIMAL(8,6),
    "fundingNextTs" TIMESTAMP(3),
    "oiUsd" DECIMAL(20,2),
    "oiChg24hPct" DECIMAL(8,4),
    "sourceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "fact_crypto_deriv_intraday_pkey" PRIMARY KEY ("symbol","asOf")
);

-- CreateTable
CREATE TABLE "fact_crypto_exchange_intraday" (
    "asOf" TIMESTAMP(3) NOT NULL,
    "exchangeId" TEXT NOT NULL,
    "spotVolume24hUsd" DECIMAL(20,2),
    "derivVolume24hUsd" DECIMAL(20,2),
    "openInterestUsd" DECIMAL(20,2),
    "marketSharePct" DECIMAL(6,4),
    "sourceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "fact_crypto_exchange_intraday_pkey" PRIMARY KEY ("exchangeId","asOf")
);

-- CreateTable
CREATE TABLE "dim_exchange" (
    "exchangeId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'spot',
    "country" TEXT,
    "isTrusted" BOOLEAN NOT NULL DEFAULT true,
    "apiLimitPerMinute" INTEGER NOT NULL DEFAULT 60,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "dim_exchange_pkey" PRIMARY KEY ("exchangeId")
);

-- CreateTable
CREATE TABLE "fact_crypto_onchain_intraday" (
    "asOf" TIMESTAMP(3) NOT NULL,
    "metric" TEXT NOT NULL,
    "asset" TEXT NOT NULL,
    "valueUsd" DECIMAL(20,2),
    "valueNative" DECIMAL(25,8),
    "sourceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "fact_crypto_onchain_intraday_pkey" PRIMARY KEY ("metric","asset","asOf")
);

-- CreateTable
CREATE TABLE "fact_crypto_asset_daily" (
    "date" DATE NOT NULL,
    "symbol" TEXT NOT NULL,
    "closeUsd" DECIMAL(20,8),
    "ret1dPct" DECIMAL(8,4),
    "volumeUsd" DECIMAL(20,2),
    "oiUsd" DECIMAL(20,2),
    "fundingAvg" DECIMAL(8,6),
    "source" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "fact_crypto_asset_daily_pkey" PRIMARY KEY ("symbol","date")
);

-- CreateTable
CREATE TABLE "fact_crypto_sector_daily" (
    "date" DATE NOT NULL,
    "sectorId" TEXT NOT NULL,
    "ret1dCapw" DECIMAL(8,4),
    "ret1dEqw" DECIMAL(8,4),
    "turnoverUsd" DECIMAL(20,2),
    "flowProxyPct" DECIMAL(8,4),
    "topGainers" JSONB,
    "topLosers" JSONB,
    "sampleSize" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "fact_crypto_sector_daily_pkey" PRIMARY KEY ("sectorId","date")
);

-- CreateTable
CREATE TABLE "fact_crypto_market_daily" (
    "date" DATE NOT NULL,
    "btcDominance" DECIMAL(8,4),
    "ethDominance" DECIMAL(8,4),
    "stablecoinSupplyTotalUsd" DECIMAL(20,2),
    "exNetflowTotalUsd" DECIMAL(20,2),
    "totalMcapUsd" DECIMAL(25,2),
    "totalVolumeUsd" DECIMAL(25,2),
    "breadthAdvPct" DECIMAL(6,4),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "fact_crypto_market_daily_pkey" PRIMARY KEY ("date")
);

-- CreateTable
CREATE TABLE "crypto_watch_pool" (
    "symbol" TEXT NOT NULL,
    "poolType" TEXT NOT NULL,
    "entryDate" TIMESTAMP(3) NOT NULL,
    "exitDate" TIMESTAMP(3),
    "entryReason" TEXT,
    "exitReason" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "priority" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "crypto_watch_pool_pkey" PRIMARY KEY ("symbol")
);

-- CreateTable
CREATE TABLE "crypto_kline" (
    "symbol" TEXT NOT NULL,
    "interval" TEXT NOT NULL,
    "openTime" TIMESTAMP(3) NOT NULL,
    "closeTime" TIMESTAMP(3) NOT NULL,
    "open" DECIMAL(20,8) NOT NULL,
    "high" DECIMAL(20,8) NOT NULL,
    "low" DECIMAL(20,8) NOT NULL,
    "close" DECIMAL(20,8) NOT NULL,
    "volume" DECIMAL(25,8) NOT NULL,
    "quoteVolume" DECIMAL(25,8),
    "trades" INTEGER,
    "takerBuyVolume" DECIMAL(25,8),
    "takerBuyQuoteVolume" DECIMAL(25,8),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "crypto_kline_pkey" PRIMARY KEY ("symbol","interval","openTime")
);

-- CreateTable
CREATE TABLE "crypto_technical_indicator" (
    "symbol" TEXT NOT NULL,
    "interval" TEXT NOT NULL,
    "timestamp" TIMESTAMP(3) NOT NULL,
    "ema20" DECIMAL(20,8),
    "ema50" DECIMAL(20,8),
    "ema200" DECIMAL(20,8),
    "sma7" DECIMAL(20,8),
    "sma20" DECIMAL(20,8),
    "sma50" DECIMAL(20,8),
    "sma100" DECIMAL(20,8),
    "sma200" DECIMAL(20,8),
    "rsi14" DECIMAL(6,4),
    "macdLine" DECIMAL(20,8),
    "macdSignal" DECIMAL(20,8),
    "macdHistogram" DECIMAL(20,8),
    "bbUpper" DECIMAL(20,8),
    "bbMiddle" DECIMAL(20,8),
    "bbLower" DECIMAL(20,8),
    "bbWidth" DECIMAL(8,6),
    "bbPercentB" DECIMAL(6,4),
    "atr14" DECIMAL(20,8),
    "relativeAtr" DECIMAL(6,4),
    "vwap" DECIMAL(20,8),
    "volumeMa20" DECIMAL(25,8),
    "relativeVolume" DECIMAL(8,4),
    "hiLoRangePct" DECIMAL(8,4),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "crypto_technical_indicator_pkey" PRIMARY KEY ("symbol","interval","timestamp")
);

-- CreateTable
CREATE TABLE "fact_crypto_asset_intraday_ext" (
    "asOf" TIMESTAMP(3) NOT NULL,
    "symbol" TEXT NOT NULL,
    "priceUsd" DECIMAL(20,8),
    "mcapUsd" DECIMAL(20,2),
    "volume24hUsd" DECIMAL(20,2),
    "chg1hPct" DECIMAL(8,4),
    "chg24hPct" DECIMAL(8,4),
    "chg7dPct" DECIMAL(8,4),
    "circulatingSupply" DECIMAL(25,2),
    "dominancePct" DECIMAL(8,4),
    "high24h" DECIMAL(20,8),
    "low24h" DECIMAL(20,8),
    "hiLoRangePct" DECIMAL(8,4),
    "relativeVolume" DECIMAL(8,4),
    "volume30dAvg" DECIMAL(20,2),
    "bidAskSpread" DECIMAL(8,6),
    "liquidityScore" DECIMAL(8,4),
    "anomalyFlag" BOOLEAN NOT NULL DEFAULT false,
    "anomalyReason" TEXT,
    "sourceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "fact_crypto_asset_intraday_ext_pkey" PRIMARY KEY ("symbol","asOf")
);

-- CreateTable
CREATE TABLE "fact_crypto_market_overview" (
    "asOf" TIMESTAMP(3) NOT NULL,
    "totalMcapUsd" DECIMAL(25,2),
    "totalVolume24hUsd" DECIMAL(25,2),
    "btcDominance" DECIMAL(8,4),
    "ethDominance" DECIMAL(8,4),
    "stablecoinSupplyUsd" DECIMAL(20,2),
    "stablecoinDelta24hUsd" DECIMAL(20,2),
    "totalAssets" INTEGER,
    "assetsUp" INTEGER,
    "assetsDown" INTEGER,
    "assetsFlat" INTEGER,
    "breadthUpPct" DECIMAL(6,4),
    "breadthDownPct" DECIMAL(6,4),
    "avgVolatility24h" DECIMAL(6,4),
    "medianVolatility24h" DECIMAL(6,4),
    "volumeToMcapRatio" DECIMAL(8,6),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "fact_crypto_market_overview_pkey" PRIMARY KEY ("asOf")
);

-- CreateTable
CREATE TABLE "fact_crypto_exchange_flow" (
    "asOf" TIMESTAMP(3) NOT NULL,
    "exchangeId" TEXT NOT NULL,
    "symbol" TEXT NOT NULL,
    "inflowUsd" DECIMAL(20,2),
    "outflowUsd" DECIMAL(20,2),
    "netflowUsd" DECIMAL(20,2),
    "inflowCount" INTEGER,
    "outflowCount" INTEGER,
    "sourceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "fact_crypto_exchange_flow_pkey" PRIMARY KEY ("exchangeId","symbol","asOf")
);

-- CreateTable
CREATE TABLE "raw_api_response" (
    "id" SERIAL NOT NULL,
    "asOf" TIMESTAMP(3) NOT NULL,
    "sourceId" TEXT NOT NULL,
    "endpoint" TEXT NOT NULL,
    "paramsHash" TEXT,
    "payloadJson" JSONB,
    "status" INTEGER,
    "latencyMs" INTEGER,
    "errorMessage" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "raw_api_response_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dim_us_index" (
    "id" TEXT NOT NULL,
    "indexCode" TEXT NOT NULL,
    "indexName" TEXT NOT NULL,
    "description" TEXT,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "dim_us_index_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dim_us_sector" (
    "id" TEXT NOT NULL,
    "sectorId" TEXT NOT NULL,
    "sectorName" TEXT NOT NULL,
    "description" TEXT,
    "gicsCode" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "dim_us_sector_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dim_us_stock" (
    "id" TEXT NOT NULL,
    "symbol" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "exchange" TEXT NOT NULL,
    "country" TEXT NOT NULL DEFAULT 'US',
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "sectorId" TEXT,
    "industry" TEXT,
    "freeFloat" DECIMAL(20,0),
    "sharesOutstanding" DECIMAL(20,0),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "watchlistVersion" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "dim_us_stock_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fact_us_market_overview" (
    "id" TEXT NOT NULL,
    "asOf" TIMESTAMP(3) NOT NULL,
    "indexCode" TEXT NOT NULL,
    "last" DECIMAL(12,4),
    "chgIntradayPct" DECIMAL(8,4),
    "turnoverUsd" DECIMAL(20,2),
    "advancers" INTEGER,
    "decliners" INTEGER,
    "unchanged" INTEGER,
    "adRatio" DECIMAL(8,4),
    "newHigh52w" INTEGER,
    "newLow52w" INTEGER,
    "etfTicker" TEXT,
    "etfLast" DECIMAL(12,4),
    "etfChgPct" DECIMAL(8,4),
    "etfTurnoverUsd" DECIMAL(20,2),
    "etfFlowProxyPct" DECIMAL(8,4),
    "fundFlowUsd" DECIMAL(20,2),
    "flowMethod" TEXT,
    "sectorId" TEXT,
    "sectorReturnCapw20m" DECIMAL(8,4),
    "sectorReturnCapw24h" DECIMAL(8,4),
    "sectorReturnEqw20m" DECIMAL(8,4),
    "sectorReturnEqw24h" DECIMAL(8,4),
    "sectorTurnoverUsd20m" DECIMAL(20,2),
    "sectorTurnoverUsd1d" DECIMAL(20,2),
    "sectorFlowProxyPct20m" DECIMAL(8,4),
    "sectorAdvancers" INTEGER,
    "sectorDecliners" INTEGER,
    "putCallRatio" DECIMAL(8,4),
    "iv30d" DECIMAL(8,4),
    "skew25d" DECIMAL(8,4),
    "sourceId" TEXT,
    "payloadHash" TEXT,
    "method" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fact_us_market_overview_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fact_us_stock_snapshot" (
    "id" TEXT NOT NULL,
    "symbol" TEXT NOT NULL,
    "asOf" TIMESTAMP(3) NOT NULL,
    "last" DECIMAL(12,4),
    "chgIntradayPct" DECIMAL(8,4),
    "chg24hPct" DECIMAL(8,4),
    "gapPct" DECIMAL(8,4),
    "turnoverUsd" DECIMAL(20,2),
    "volume" DECIMAL(20,0),
    "relativeVolume" DECIMAL(8,4),
    "trades" INTEGER,
    "hiLoRangePct" DECIMAL(8,4),
    "beta" DECIMAL(8,4),
    "mcapUsd" DECIMAL(20,2),
    "sharesOutstanding" DECIMAL(20,0),
    "heatScore" DECIMAL(8,4),
    "sourceId" TEXT,
    "payloadHash" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fact_us_stock_snapshot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fact_us_stock_kline" (
    "id" TEXT NOT NULL,
    "symbol" TEXT NOT NULL,
    "interval" TEXT NOT NULL,
    "tsOpen" TIMESTAMP(3) NOT NULL,
    "open" DECIMAL(12,4) NOT NULL,
    "high" DECIMAL(12,4) NOT NULL,
    "low" DECIMAL(12,4) NOT NULL,
    "close" DECIMAL(12,4) NOT NULL,
    "volume" DECIMAL(20,0) NOT NULL,
    "turnoverUsd" DECIMAL(20,2),
    "sourceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fact_us_stock_kline_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fact_us_stock_technical" (
    "id" TEXT NOT NULL,
    "symbol" TEXT NOT NULL,
    "asOf" TIMESTAMP(3) NOT NULL,
    "interval" TEXT NOT NULL,
    "ema20" DECIMAL(12,4),
    "ema50" DECIMAL(12,4),
    "ema200" DECIMAL(12,4),
    "sma50" DECIMAL(12,4),
    "sma200" DECIMAL(12,4),
    "macdDif" DECIMAL(8,4),
    "macdDea" DECIMAL(8,4),
    "macdHist" DECIMAL(8,4),
    "rsi14" DECIMAL(8,4),
    "bbMid" DECIMAL(12,4),
    "bbUpper" DECIMAL(12,4),
    "bbLower" DECIMAL(12,4),
    "bbWidth" DECIMAL(8,4),
    "atr14" DECIMAL(8,4),
    "atrRel" DECIMAL(8,4),
    "volMa20" DECIMAL(20,0),
    "rv20" DECIMAL(8,4),
    "vwapSession" DECIMAL(12,4),
    "goldenCross" BOOLEAN DEFAULT false,
    "deathCross" BOOLEAN DEFAULT false,
    "breakoutDonchian20" BOOLEAN DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fact_us_stock_technical_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fact_us_stock_daily" (
    "id" TEXT NOT NULL,
    "symbol" TEXT NOT NULL,
    "asOf" TIMESTAMP(3) NOT NULL,
    "closeUsd" DECIMAL(12,4) NOT NULL,
    "ret1dPct" DECIMAL(8,4),
    "turnover1d" DECIMAL(20,2),
    "hi52w" BOOLEAN DEFAULT false,
    "lo52w" BOOLEAN DEFAULT false,
    "hi52wValue" DECIMAL(12,4),
    "lo52wValue" DECIMAL(12,4),
    "shortInterestPct" DECIMAL(8,4),
    "insiderTxnFlag" BOOLEAN DEFAULT false,
    "earningsDate" TIMESTAMP(3),
    "dividend" DECIMAL(8,4),
    "splits" DECIMAL(8,4),
    "iv30" DECIMAL(8,4),
    "skew25d" DECIMAL(8,4),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fact_us_stock_daily_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dim_jp_stock" (
    "id" TEXT NOT NULL,
    "symbol" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "nameEn" TEXT,
    "sectorId" TEXT,
    "sectorName" TEXT,
    "exchange" TEXT NOT NULL DEFAULT 'TSE',
    "marketSection" TEXT,
    "currency" TEXT NOT NULL DEFAULT 'JPY',
    "country" TEXT NOT NULL DEFAULT 'JP',
    "listingDate" TIMESTAMP(3),
    "sharesOutstanding" DECIMAL(20,0),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sourceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "dim_jp_stock_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dim_jp_sector" (
    "id" TEXT NOT NULL,
    "sectorId" TEXT NOT NULL,
    "sectorName" TEXT NOT NULL,
    "sectorNameEn" TEXT,
    "description" TEXT,
    "parentSector" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "dim_jp_sector_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dim_jp_index" (
    "id" TEXT NOT NULL,
    "indexCode" TEXT NOT NULL,
    "indexName" TEXT NOT NULL,
    "symbol" TEXT,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "dim_jp_index_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fact_jp_market_overview" (
    "id" TEXT NOT NULL,
    "asOf" TIMESTAMP(3) NOT NULL,
    "indexCode" TEXT,
    "indexValue" DECIMAL(12,4),
    "indexChgPct" DECIMAL(8,4),
    "totalTurnoverJpy" DECIMAL(20,2),
    "advancers" INTEGER,
    "decliners" INTEGER,
    "unchanged" INTEGER,
    "newHigh52w" INTEGER,
    "newLow52w" INTEGER,
    "sectorId" TEXT,
    "sectorRetCapw" DECIMAL(8,4),
    "sectorRetEqw" DECIMAL(8,4),
    "sectorTurnoverJpy" DECIMAL(20,2),
    "sectorFlowProxy" DECIMAL(8,4),
    "sectorSampleSize" INTEGER,
    "sourceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fact_jp_market_overview_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fact_jp_stock_snapshot" (
    "id" TEXT NOT NULL,
    "symbol" TEXT NOT NULL,
    "asOf" TIMESTAMP(3) NOT NULL,
    "currentPrice" DECIMAL(12,4),
    "previousClose" DECIMAL(12,4),
    "chgIntradayPct" DECIMAL(8,4),
    "chg24hPct" DECIMAL(8,4),
    "volume" DECIMAL(20,0),
    "turnoverJpy" DECIMAL(20,2),
    "relativeVolume" DECIMAL(8,4),
    "dayHigh" DECIMAL(12,4),
    "dayLow" DECIMAL(12,4),
    "hiLoRangePct" DECIMAL(8,4),
    "marketCap" DECIMAL(20,2),
    "rv20" DECIMAL(8,4),
    "sourceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fact_jp_stock_snapshot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fact_jp_stock_kline" (
    "id" TEXT NOT NULL,
    "symbol" TEXT NOT NULL,
    "interval" TEXT NOT NULL,
    "tsOpen" TIMESTAMP(3) NOT NULL,
    "open" DECIMAL(12,4) NOT NULL,
    "high" DECIMAL(12,4) NOT NULL,
    "low" DECIMAL(12,4) NOT NULL,
    "close" DECIMAL(12,4) NOT NULL,
    "volume" DECIMAL(20,0) NOT NULL,
    "turnoverJpy" DECIMAL(20,2),
    "adjClose" DECIMAL(12,4),
    "sourceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fact_jp_stock_kline_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fact_jp_stock_technical" (
    "id" TEXT NOT NULL,
    "symbol" TEXT NOT NULL,
    "asOf" TIMESTAMP(3) NOT NULL,
    "interval" TEXT NOT NULL,
    "ema20" DECIMAL(12,4),
    "ema50" DECIMAL(12,4),
    "ema200" DECIMAL(12,4),
    "sma50" DECIMAL(12,4),
    "sma200" DECIMAL(12,4),
    "macdDif" DECIMAL(8,4),
    "macdDea" DECIMAL(8,4),
    "macdHist" DECIMAL(8,4),
    "rsi14" DECIMAL(8,4),
    "bbMid" DECIMAL(12,4),
    "bbUpper" DECIMAL(12,4),
    "bbLower" DECIMAL(12,4),
    "bbWidth" DECIMAL(8,4),
    "atr14" DECIMAL(8,4),
    "volMa20" DECIMAL(20,0),
    "rv20" DECIMAL(8,4),
    "goldenCross" BOOLEAN DEFAULT false,
    "deathCross" BOOLEAN DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fact_jp_stock_technical_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fact_jp_stock_daily" (
    "id" TEXT NOT NULL,
    "symbol" TEXT NOT NULL,
    "asOf" TIMESTAMP(3) NOT NULL,
    "closeJpy" DECIMAL(12,4) NOT NULL,
    "ret1dPct" DECIMAL(8,4),
    "turnoverJpy" DECIMAL(20,2),
    "mcapJpy" DECIMAL(20,2),
    "hi52w" BOOLEAN DEFAULT false,
    "lo52w" BOOLEAN DEFAULT false,
    "hi52wValue" DECIMAL(12,4),
    "lo52wValue" DECIMAL(12,4),
    "rv20" DECIMAL(8,4),
    "earningsDate" TIMESTAMP(3),
    "dividend" DECIMAL(8,4),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fact_jp_stock_daily_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dim_hk_stock" (
    "id" TEXT NOT NULL,
    "symbol" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "nameEn" TEXT,
    "sectorId" TEXT,
    "sectorName" TEXT,
    "exchange" TEXT NOT NULL DEFAULT 'HKEX',
    "marketSection" TEXT,
    "currency" TEXT NOT NULL DEFAULT 'HKD',
    "country" TEXT NOT NULL DEFAULT 'HK',
    "listingDate" TIMESTAMP(3),
    "sharesOutstanding" DECIMAL(20,0),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sourceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "dim_hk_stock_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dim_hk_sector" (
    "id" TEXT NOT NULL,
    "sectorId" TEXT NOT NULL,
    "sectorName" TEXT NOT NULL,
    "sectorNameEn" TEXT,
    "description" TEXT,
    "parentSector" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "dim_hk_sector_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dim_hk_index" (
    "id" TEXT NOT NULL,
    "indexCode" TEXT NOT NULL,
    "indexName" TEXT NOT NULL,
    "symbol" TEXT,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "dim_hk_index_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fact_hk_market_overview" (
    "id" TEXT NOT NULL,
    "asOf" TIMESTAMP(3) NOT NULL,
    "indexCode" TEXT,
    "indexValue" DECIMAL(12,4),
    "indexChgPct" DECIMAL(8,4),
    "totalTurnoverHkd" DECIMAL(20,2),
    "advancers" INTEGER,
    "decliners" INTEGER,
    "unchanged" INTEGER,
    "newHigh52w" INTEGER,
    "newLow52w" INTEGER,
    "sectorId" TEXT,
    "sectorRetCapw" DECIMAL(8,4),
    "sectorRetEqw" DECIMAL(8,4),
    "sectorTurnoverHkd" DECIMAL(20,2),
    "sectorFlowProxy" DECIMAL(8,4),
    "sectorSampleSize" INTEGER,
    "sourceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fact_hk_market_overview_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fact_hk_stock_snapshot" (
    "id" TEXT NOT NULL,
    "symbol" TEXT NOT NULL,
    "asOf" TIMESTAMP(3) NOT NULL,
    "currentPrice" DECIMAL(12,4),
    "previousClose" DECIMAL(12,4),
    "chgIntradayPct" DECIMAL(8,4),
    "chg24hPct" DECIMAL(8,4),
    "volume" DECIMAL(20,0),
    "turnoverHkd" DECIMAL(20,2),
    "relativeVolume" DECIMAL(8,4),
    "dayHigh" DECIMAL(12,4),
    "dayLow" DECIMAL(12,4),
    "hiLoRangePct" DECIMAL(8,4),
    "marketCap" DECIMAL(20,2),
    "rv20" DECIMAL(8,4),
    "sourceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fact_hk_stock_snapshot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fact_hk_stock_kline" (
    "id" TEXT NOT NULL,
    "symbol" TEXT NOT NULL,
    "interval" TEXT NOT NULL,
    "tsOpen" TIMESTAMP(3) NOT NULL,
    "open" DECIMAL(12,4) NOT NULL,
    "high" DECIMAL(12,4) NOT NULL,
    "low" DECIMAL(12,4) NOT NULL,
    "close" DECIMAL(12,4) NOT NULL,
    "volume" DECIMAL(20,0) NOT NULL,
    "turnoverHkd" DECIMAL(20,2),
    "adjClose" DECIMAL(12,4),
    "sourceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fact_hk_stock_kline_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fact_hk_stock_technical" (
    "id" TEXT NOT NULL,
    "symbol" TEXT NOT NULL,
    "asOf" TIMESTAMP(3) NOT NULL,
    "interval" TEXT NOT NULL,
    "ema20" DECIMAL(12,4),
    "ema50" DECIMAL(12,4),
    "ema200" DECIMAL(12,4),
    "sma50" DECIMAL(12,4),
    "sma200" DECIMAL(12,4),
    "macdDif" DECIMAL(8,4),
    "macdDea" DECIMAL(8,4),
    "macdHist" DECIMAL(8,4),
    "rsi14" DECIMAL(8,4),
    "bbMid" DECIMAL(12,4),
    "bbUpper" DECIMAL(12,4),
    "bbLower" DECIMAL(12,4),
    "bbWidth" DECIMAL(8,4),
    "atr14" DECIMAL(8,4),
    "volMa20" DECIMAL(20,0),
    "rv20" DECIMAL(8,4),
    "goldenCross" BOOLEAN DEFAULT false,
    "deathCross" BOOLEAN DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fact_hk_stock_technical_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fact_hk_stock_daily" (
    "id" TEXT NOT NULL,
    "symbol" TEXT NOT NULL,
    "asOf" TIMESTAMP(3) NOT NULL,
    "closeHkd" DECIMAL(12,4) NOT NULL,
    "ret1dPct" DECIMAL(8,4),
    "turnoverHkd" DECIMAL(20,2),
    "mcapHkd" DECIMAL(20,2),
    "hi52w" BOOLEAN DEFAULT false,
    "lo52w" BOOLEAN DEFAULT false,
    "hi52wValue" DECIMAL(12,4),
    "lo52wValue" DECIMAL(12,4),
    "rv20" DECIMAL(8,4),
    "earningsDate" TIMESTAMP(3),
    "dividend" DECIMAL(8,4),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fact_hk_stock_daily_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dim_cn_stock" (
    "id" TEXT NOT NULL,
    "symbol" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "nameEn" TEXT,
    "sectorId" TEXT,
    "sectorName" TEXT,
    "exchange" TEXT NOT NULL,
    "marketSection" TEXT,
    "currency" TEXT NOT NULL DEFAULT 'CNY',
    "country" TEXT NOT NULL DEFAULT 'CN',
    "listingDate" TIMESTAMP(3),
    "sharesOutstanding" DECIMAL(20,0),
    "totalShares" DECIMAL(20,0),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "isSt" BOOLEAN NOT NULL DEFAULT false,
    "sourceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "dim_cn_stock_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dim_cn_sector" (
    "id" TEXT NOT NULL,
    "sectorId" TEXT NOT NULL,
    "sectorName" TEXT NOT NULL,
    "sectorNameEn" TEXT,
    "description" TEXT,
    "parentSector" TEXT,
    "sectorType" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "dim_cn_sector_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dim_cn_index" (
    "id" TEXT NOT NULL,
    "indexCode" TEXT NOT NULL,
    "indexName" TEXT NOT NULL,
    "symbol" TEXT,
    "description" TEXT,
    "indexType" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "dim_cn_index_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fact_cn_market_overview" (
    "id" TEXT NOT NULL,
    "asOf" TIMESTAMP(3) NOT NULL,
    "indexCode" TEXT,
    "indexValue" DECIMAL(12,4),
    "indexChgPct" DECIMAL(8,4),
    "totalTurnoverCny" DECIMAL(20,2),
    "advancers" INTEGER,
    "decliners" INTEGER,
    "unchanged" INTEGER,
    "limitUp" INTEGER,
    "limitDown" INTEGER,
    "newHigh52w" INTEGER,
    "newLow52w" INTEGER,
    "sectorId" TEXT,
    "sectorRetCapw" DECIMAL(8,4),
    "sectorRetEqw" DECIMAL(8,4),
    "sectorTurnoverCny" DECIMAL(20,2),
    "sectorFlowProxy" DECIMAL(8,4),
    "sectorSampleSize" INTEGER,
    "northboundFlow" DECIMAL(20,2),
    "northboundBalance" DECIMAL(20,2),
    "sourceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fact_cn_market_overview_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fact_cn_stock_snapshot" (
    "id" TEXT NOT NULL,
    "symbol" TEXT NOT NULL,
    "asOf" TIMESTAMP(3) NOT NULL,
    "currentPrice" DECIMAL(12,4),
    "previousClose" DECIMAL(12,4),
    "chgIntradayPct" DECIMAL(8,4),
    "chg24hPct" DECIMAL(8,4),
    "volume" DECIMAL(20,0),
    "turnoverCny" DECIMAL(20,2),
    "relativeVolume" DECIMAL(8,4),
    "dayHigh" DECIMAL(12,4),
    "dayLow" DECIMAL(12,4),
    "hiLoRangePct" DECIMAL(8,4),
    "marketCap" DECIMAL(20,2),
    "rv20" DECIMAL(8,4),
    "isLimitUp" BOOLEAN DEFAULT false,
    "isLimitDown" BOOLEAN DEFAULT false,
    "sourceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fact_cn_stock_snapshot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fact_cn_stock_kline" (
    "id" TEXT NOT NULL,
    "symbol" TEXT NOT NULL,
    "interval" TEXT NOT NULL,
    "tsOpen" TIMESTAMP(3) NOT NULL,
    "open" DECIMAL(12,4) NOT NULL,
    "high" DECIMAL(12,4) NOT NULL,
    "low" DECIMAL(12,4) NOT NULL,
    "close" DECIMAL(12,4) NOT NULL,
    "volume" DECIMAL(20,0) NOT NULL,
    "turnoverCny" DECIMAL(20,2),
    "adjClose" DECIMAL(12,4),
    "sourceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fact_cn_stock_kline_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fact_cn_stock_technical" (
    "id" TEXT NOT NULL,
    "symbol" TEXT NOT NULL,
    "asOf" TIMESTAMP(3) NOT NULL,
    "interval" TEXT NOT NULL,
    "ema20" DECIMAL(12,4),
    "ema50" DECIMAL(12,4),
    "ema200" DECIMAL(12,4),
    "sma50" DECIMAL(12,4),
    "sma200" DECIMAL(12,4),
    "macdDif" DECIMAL(8,4),
    "macdDea" DECIMAL(8,4),
    "macdHist" DECIMAL(8,4),
    "rsi14" DECIMAL(8,4),
    "bbMid" DECIMAL(12,4),
    "bbUpper" DECIMAL(12,4),
    "bbLower" DECIMAL(12,4),
    "bbWidth" DECIMAL(8,4),
    "atr14" DECIMAL(8,4),
    "volMa20" DECIMAL(20,0),
    "rv20" DECIMAL(8,4),
    "goldenCross" BOOLEAN DEFAULT false,
    "deathCross" BOOLEAN DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fact_cn_stock_technical_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fact_cn_stock_daily" (
    "id" TEXT NOT NULL,
    "symbol" TEXT NOT NULL,
    "asOf" TIMESTAMP(3) NOT NULL,
    "closeCny" DECIMAL(12,4) NOT NULL,
    "ret1dPct" DECIMAL(8,4),
    "turnoverCny" DECIMAL(20,2),
    "mcapCny" DECIMAL(20,2),
    "hi52w" BOOLEAN DEFAULT false,
    "lo52w" BOOLEAN DEFAULT false,
    "hi52wValue" DECIMAL(12,4),
    "lo52wValue" DECIMAL(12,4),
    "rv20" DECIMAL(8,4),
    "earningsDate" TIMESTAMP(3),
    "dividend" DECIMAL(8,4),
    "isLimitUp" BOOLEAN DEFAULT false,
    "isLimitDown" BOOLEAN DEFAULT false,
    "northboundFlow" DECIMAL(20,2),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fact_cn_stock_daily_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "_ArticleTags" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL
);

-- CreateIndex
CREATE UNIQUE INDEX "articles_slug_key" ON "articles"("slug");

-- CreateIndex
CREATE INDEX "articles_category_status_publishedAt_idx" ON "articles"("category", "status", "publishedAt");

-- CreateIndex
CREATE INDEX "articles_slug_idx" ON "articles"("slug");

-- CreateIndex
CREATE INDEX "articles_authorId_idx" ON "articles"("authorId");

-- CreateIndex
CREATE INDEX "articles_symbol_category_idx" ON "articles"("symbol", "category");

-- CreateIndex
CREATE INDEX "articles_sector_category_idx" ON "articles"("sector", "category");

-- CreateIndex
CREATE INDEX "articles_externalId_idx" ON "articles"("externalId");

-- CreateIndex
CREATE UNIQUE INDEX "authors_email_key" ON "authors"("email");

-- CreateIndex
CREATE UNIQUE INDEX "tags_name_key" ON "tags"("name");

-- CreateIndex
CREATE UNIQUE INDEX "tags_slug_key" ON "tags"("slug");

-- CreateIndex
CREATE INDEX "analysis_type_symbol_status_idx" ON "analysis"("type", "symbol", "status");

-- CreateIndex
CREATE INDEX "analysis_recommendation_publishedAt_idx" ON "analysis"("recommendation", "publishedAt");

-- CreateIndex
CREATE INDEX "analysis_externalId_idx" ON "analysis"("externalId");

-- CreateIndex
CREATE INDEX "analysis_authorId_type_idx" ON "analysis"("authorId", "type");

-- CreateIndex
CREATE INDEX "market_data_symbol_type_idx" ON "market_data"("symbol", "type");

-- CreateIndex
CREATE INDEX "market_data_timestamp_idx" ON "market_data"("timestamp");

-- CreateIndex
CREATE UNIQUE INDEX "market_data_symbol_type_timestamp_key" ON "market_data"("symbol", "type", "timestamp");

-- CreateIndex
CREATE INDEX "webhook_logs_source_status_idx" ON "webhook_logs"("source", "status");

-- CreateIndex
CREATE INDEX "webhook_logs_endpoint_status_idx" ON "webhook_logs"("endpoint", "status");

-- CreateIndex
CREATE INDEX "webhook_logs_timestamp_idx" ON "webhook_logs"("timestamp");

-- CreateIndex
CREATE INDEX "webhook_logs_createdAt_idx" ON "webhook_logs"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "news_cache_link_key" ON "news_cache"("link");

-- CreateIndex
CREATE INDEX "news_cache_processed_createdAt_idx" ON "news_cache"("processed", "createdAt");

-- CreateIndex
CREATE INDEX "news_cache_sourceName_processed_idx" ON "news_cache"("sourceName", "processed");

-- CreateIndex
CREATE INDEX "news_cache_pubDate_idx" ON "news_cache"("pubDate");

-- CreateIndex
CREATE UNIQUE INDEX "map_asset_sector_symbol_sectorId_key" ON "map_asset_sector"("symbol", "sectorId");

-- CreateIndex
CREATE INDEX "crypto_watch_pool_poolType_isActive_idx" ON "crypto_watch_pool"("poolType", "isActive");

-- CreateIndex
CREATE INDEX "crypto_kline_symbol_interval_openTime_idx" ON "crypto_kline"("symbol", "interval", "openTime");

-- CreateIndex
CREATE INDEX "crypto_technical_indicator_symbol_interval_timestamp_idx" ON "crypto_technical_indicator"("symbol", "interval", "timestamp");

-- CreateIndex
CREATE INDEX "fact_crypto_asset_intraday_ext_asOf_idx" ON "fact_crypto_asset_intraday_ext"("asOf");

-- CreateIndex
CREATE INDEX "fact_crypto_asset_intraday_ext_relativeVolume_idx" ON "fact_crypto_asset_intraday_ext"("relativeVolume");

-- CreateIndex
CREATE INDEX "fact_crypto_asset_intraday_ext_hiLoRangePct_idx" ON "fact_crypto_asset_intraday_ext"("hiLoRangePct");

-- CreateIndex
CREATE INDEX "fact_crypto_exchange_flow_asOf_idx" ON "fact_crypto_exchange_flow"("asOf");

-- CreateIndex
CREATE INDEX "fact_crypto_exchange_flow_symbol_asOf_idx" ON "fact_crypto_exchange_flow"("symbol", "asOf");

-- CreateIndex
CREATE UNIQUE INDEX "dim_us_index_indexCode_key" ON "dim_us_index"("indexCode");

-- CreateIndex
CREATE UNIQUE INDEX "dim_us_sector_sectorId_key" ON "dim_us_sector"("sectorId");

-- CreateIndex
CREATE UNIQUE INDEX "dim_us_stock_symbol_key" ON "dim_us_stock"("symbol");

-- CreateIndex
CREATE UNIQUE INDEX "fact_us_market_overview_indexCode_sectorId_asOf_key" ON "fact_us_market_overview"("indexCode", "sectorId", "asOf");

-- CreateIndex
CREATE UNIQUE INDEX "fact_us_stock_snapshot_symbol_asOf_key" ON "fact_us_stock_snapshot"("symbol", "asOf");

-- CreateIndex
CREATE UNIQUE INDEX "fact_us_stock_kline_symbol_interval_tsOpen_key" ON "fact_us_stock_kline"("symbol", "interval", "tsOpen");

-- CreateIndex
CREATE UNIQUE INDEX "fact_us_stock_technical_symbol_interval_asOf_key" ON "fact_us_stock_technical"("symbol", "interval", "asOf");

-- CreateIndex
CREATE UNIQUE INDEX "fact_us_stock_daily_symbol_asOf_key" ON "fact_us_stock_daily"("symbol", "asOf");

-- CreateIndex
CREATE UNIQUE INDEX "dim_jp_stock_symbol_key" ON "dim_jp_stock"("symbol");

-- CreateIndex
CREATE UNIQUE INDEX "dim_jp_sector_sectorId_key" ON "dim_jp_sector"("sectorId");

-- CreateIndex
CREATE UNIQUE INDEX "dim_jp_index_indexCode_key" ON "dim_jp_index"("indexCode");

-- CreateIndex
CREATE UNIQUE INDEX "fact_jp_market_overview_indexCode_sectorId_asOf_key" ON "fact_jp_market_overview"("indexCode", "sectorId", "asOf");

-- CreateIndex
CREATE UNIQUE INDEX "fact_jp_stock_snapshot_symbol_asOf_key" ON "fact_jp_stock_snapshot"("symbol", "asOf");

-- CreateIndex
CREATE UNIQUE INDEX "fact_jp_stock_kline_symbol_interval_tsOpen_key" ON "fact_jp_stock_kline"("symbol", "interval", "tsOpen");

-- CreateIndex
CREATE UNIQUE INDEX "fact_jp_stock_technical_symbol_interval_asOf_key" ON "fact_jp_stock_technical"("symbol", "interval", "asOf");

-- CreateIndex
CREATE UNIQUE INDEX "fact_jp_stock_daily_symbol_asOf_key" ON "fact_jp_stock_daily"("symbol", "asOf");

-- CreateIndex
CREATE UNIQUE INDEX "dim_hk_stock_symbol_key" ON "dim_hk_stock"("symbol");

-- CreateIndex
CREATE UNIQUE INDEX "dim_hk_sector_sectorId_key" ON "dim_hk_sector"("sectorId");

-- CreateIndex
CREATE UNIQUE INDEX "dim_hk_index_indexCode_key" ON "dim_hk_index"("indexCode");

-- CreateIndex
CREATE UNIQUE INDEX "fact_hk_market_overview_indexCode_sectorId_asOf_key" ON "fact_hk_market_overview"("indexCode", "sectorId", "asOf");

-- CreateIndex
CREATE UNIQUE INDEX "fact_hk_stock_snapshot_symbol_asOf_key" ON "fact_hk_stock_snapshot"("symbol", "asOf");

-- CreateIndex
CREATE UNIQUE INDEX "fact_hk_stock_kline_symbol_interval_tsOpen_key" ON "fact_hk_stock_kline"("symbol", "interval", "tsOpen");

-- CreateIndex
CREATE UNIQUE INDEX "fact_hk_stock_technical_symbol_interval_asOf_key" ON "fact_hk_stock_technical"("symbol", "interval", "asOf");

-- CreateIndex
CREATE UNIQUE INDEX "fact_hk_stock_daily_symbol_asOf_key" ON "fact_hk_stock_daily"("symbol", "asOf");

-- CreateIndex
CREATE UNIQUE INDEX "dim_cn_stock_symbol_key" ON "dim_cn_stock"("symbol");

-- CreateIndex
CREATE UNIQUE INDEX "dim_cn_sector_sectorId_key" ON "dim_cn_sector"("sectorId");

-- CreateIndex
CREATE UNIQUE INDEX "dim_cn_index_indexCode_key" ON "dim_cn_index"("indexCode");

-- CreateIndex
CREATE UNIQUE INDEX "fact_cn_market_overview_indexCode_sectorId_asOf_key" ON "fact_cn_market_overview"("indexCode", "sectorId", "asOf");

-- CreateIndex
CREATE UNIQUE INDEX "fact_cn_stock_snapshot_symbol_asOf_key" ON "fact_cn_stock_snapshot"("symbol", "asOf");

-- CreateIndex
CREATE UNIQUE INDEX "fact_cn_stock_kline_symbol_interval_tsOpen_key" ON "fact_cn_stock_kline"("symbol", "interval", "tsOpen");

-- CreateIndex
CREATE UNIQUE INDEX "fact_cn_stock_technical_symbol_interval_asOf_key" ON "fact_cn_stock_technical"("symbol", "interval", "asOf");

-- CreateIndex
CREATE UNIQUE INDEX "fact_cn_stock_daily_symbol_asOf_key" ON "fact_cn_stock_daily"("symbol", "asOf");

-- CreateIndex
CREATE UNIQUE INDEX "_ArticleTags_AB_unique" ON "_ArticleTags"("A", "B");

-- CreateIndex
CREATE INDEX "_ArticleTags_B_index" ON "_ArticleTags"("B");

-- AddForeignKey
ALTER TABLE "articles" ADD CONSTRAINT "articles_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "authors"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "analysis" ADD CONSTRAINT "analysis_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "authors"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dim_crypto_sector" ADD CONSTRAINT "dim_crypto_sector_parentSectorId_fkey" FOREIGN KEY ("parentSectorId") REFERENCES "dim_crypto_sector"("sectorId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "map_asset_sector" ADD CONSTRAINT "map_asset_sector_symbol_fkey" FOREIGN KEY ("symbol") REFERENCES "dim_crypto_asset"("symbol") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "map_asset_sector" ADD CONSTRAINT "map_asset_sector_sectorId_fkey" FOREIGN KEY ("sectorId") REFERENCES "dim_crypto_sector"("sectorId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fact_crypto_asset_intraday" ADD CONSTRAINT "fact_crypto_asset_intraday_symbol_fkey" FOREIGN KEY ("symbol") REFERENCES "dim_crypto_asset"("symbol") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fact_crypto_asset_intraday" ADD CONSTRAINT "fact_crypto_asset_intraday_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "dim_source"("sourceId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fact_crypto_sector_intraday" ADD CONSTRAINT "fact_crypto_sector_intraday_sectorId_fkey" FOREIGN KEY ("sectorId") REFERENCES "dim_crypto_sector"("sectorId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fact_crypto_deriv_intraday" ADD CONSTRAINT "fact_crypto_deriv_intraday_symbol_fkey" FOREIGN KEY ("symbol") REFERENCES "dim_crypto_asset"("symbol") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fact_crypto_deriv_intraday" ADD CONSTRAINT "fact_crypto_deriv_intraday_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "dim_source"("sourceId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fact_crypto_exchange_intraday" ADD CONSTRAINT "fact_crypto_exchange_intraday_exchangeId_fkey" FOREIGN KEY ("exchangeId") REFERENCES "dim_exchange"("exchangeId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fact_crypto_exchange_intraday" ADD CONSTRAINT "fact_crypto_exchange_intraday_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "dim_source"("sourceId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fact_crypto_onchain_intraday" ADD CONSTRAINT "fact_crypto_onchain_intraday_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "dim_source"("sourceId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fact_crypto_asset_daily" ADD CONSTRAINT "fact_crypto_asset_daily_symbol_fkey" FOREIGN KEY ("symbol") REFERENCES "dim_crypto_asset"("symbol") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fact_crypto_sector_daily" ADD CONSTRAINT "fact_crypto_sector_daily_sectorId_fkey" FOREIGN KEY ("sectorId") REFERENCES "dim_crypto_sector"("sectorId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "raw_api_response" ADD CONSTRAINT "raw_api_response_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "dim_source"("sourceId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dim_us_stock" ADD CONSTRAINT "dim_us_stock_sectorId_fkey" FOREIGN KEY ("sectorId") REFERENCES "dim_us_sector"("sectorId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fact_us_market_overview" ADD CONSTRAINT "fact_us_market_overview_indexCode_fkey" FOREIGN KEY ("indexCode") REFERENCES "dim_us_index"("indexCode") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fact_us_market_overview" ADD CONSTRAINT "fact_us_market_overview_sectorId_fkey" FOREIGN KEY ("sectorId") REFERENCES "dim_us_sector"("sectorId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fact_us_stock_snapshot" ADD CONSTRAINT "fact_us_stock_snapshot_symbol_fkey" FOREIGN KEY ("symbol") REFERENCES "dim_us_stock"("symbol") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fact_us_stock_kline" ADD CONSTRAINT "fact_us_stock_kline_symbol_fkey" FOREIGN KEY ("symbol") REFERENCES "dim_us_stock"("symbol") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fact_us_stock_technical" ADD CONSTRAINT "fact_us_stock_technical_symbol_fkey" FOREIGN KEY ("symbol") REFERENCES "dim_us_stock"("symbol") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fact_us_stock_daily" ADD CONSTRAINT "fact_us_stock_daily_symbol_fkey" FOREIGN KEY ("symbol") REFERENCES "dim_us_stock"("symbol") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fact_jp_market_overview" ADD CONSTRAINT "fact_jp_market_overview_indexCode_fkey" FOREIGN KEY ("indexCode") REFERENCES "dim_jp_index"("indexCode") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fact_jp_market_overview" ADD CONSTRAINT "fact_jp_market_overview_sectorId_fkey" FOREIGN KEY ("sectorId") REFERENCES "dim_jp_sector"("sectorId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fact_jp_stock_snapshot" ADD CONSTRAINT "fact_jp_stock_snapshot_symbol_fkey" FOREIGN KEY ("symbol") REFERENCES "dim_jp_stock"("symbol") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fact_jp_stock_kline" ADD CONSTRAINT "fact_jp_stock_kline_symbol_fkey" FOREIGN KEY ("symbol") REFERENCES "dim_jp_stock"("symbol") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fact_jp_stock_technical" ADD CONSTRAINT "fact_jp_stock_technical_symbol_fkey" FOREIGN KEY ("symbol") REFERENCES "dim_jp_stock"("symbol") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fact_jp_stock_daily" ADD CONSTRAINT "fact_jp_stock_daily_symbol_fkey" FOREIGN KEY ("symbol") REFERENCES "dim_jp_stock"("symbol") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fact_hk_market_overview" ADD CONSTRAINT "fact_hk_market_overview_indexCode_fkey" FOREIGN KEY ("indexCode") REFERENCES "dim_hk_index"("indexCode") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fact_hk_market_overview" ADD CONSTRAINT "fact_hk_market_overview_sectorId_fkey" FOREIGN KEY ("sectorId") REFERENCES "dim_hk_sector"("sectorId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fact_hk_stock_snapshot" ADD CONSTRAINT "fact_hk_stock_snapshot_symbol_fkey" FOREIGN KEY ("symbol") REFERENCES "dim_hk_stock"("symbol") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fact_hk_stock_kline" ADD CONSTRAINT "fact_hk_stock_kline_symbol_fkey" FOREIGN KEY ("symbol") REFERENCES "dim_hk_stock"("symbol") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fact_hk_stock_technical" ADD CONSTRAINT "fact_hk_stock_technical_symbol_fkey" FOREIGN KEY ("symbol") REFERENCES "dim_hk_stock"("symbol") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fact_hk_stock_daily" ADD CONSTRAINT "fact_hk_stock_daily_symbol_fkey" FOREIGN KEY ("symbol") REFERENCES "dim_hk_stock"("symbol") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fact_cn_market_overview" ADD CONSTRAINT "fact_cn_market_overview_indexCode_fkey" FOREIGN KEY ("indexCode") REFERENCES "dim_cn_index"("indexCode") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fact_cn_market_overview" ADD CONSTRAINT "fact_cn_market_overview_sectorId_fkey" FOREIGN KEY ("sectorId") REFERENCES "dim_cn_sector"("sectorId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fact_cn_stock_snapshot" ADD CONSTRAINT "fact_cn_stock_snapshot_symbol_fkey" FOREIGN KEY ("symbol") REFERENCES "dim_cn_stock"("symbol") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fact_cn_stock_kline" ADD CONSTRAINT "fact_cn_stock_kline_symbol_fkey" FOREIGN KEY ("symbol") REFERENCES "dim_cn_stock"("symbol") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fact_cn_stock_technical" ADD CONSTRAINT "fact_cn_stock_technical_symbol_fkey" FOREIGN KEY ("symbol") REFERENCES "dim_cn_stock"("symbol") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fact_cn_stock_daily" ADD CONSTRAINT "fact_cn_stock_daily_symbol_fkey" FOREIGN KEY ("symbol") REFERENCES "dim_cn_stock"("symbol") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_ArticleTags" ADD CONSTRAINT "_ArticleTags_A_fkey" FOREIGN KEY ("A") REFERENCES "articles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_ArticleTags" ADD CONSTRAINT "_ArticleTags_B_fkey" FOREIGN KEY ("B") REFERENCES "tags"("id") ON DELETE CASCADE ON UPDATE CASCADE;
