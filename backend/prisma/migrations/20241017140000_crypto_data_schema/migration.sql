-- 数字货币数据抓取与缓存系统数据库结构

-- 1. 维度表

-- 数字货币资产维度表
CREATE TABLE dim_crypto_asset (
    symbol VARCHAR(20) PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    base_chain VARCHAR(50),
    launch_year INTEGER,
    is_active BOOLEAN DEFAULT true,
    min_liquidity_threshold DECIMAL(15,2) DEFAULT 2000000, -- 最小流动性阈值 (USD)
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 板块/赛道维度表
CREATE TABLE dim_crypto_sector (
    sector_id VARCHAR(50) PRIMARY KEY,
    sector_name VARCHAR(100) NOT NULL,
    parent_sector_id VARCHAR(50),
    description TEXT,
    sort_order INTEGER DEFAULT 0,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (parent_sector_id) REFERENCES dim_crypto_sector(sector_id)
);

-- 资产-板块映射表
CREATE TABLE map_asset_sector (
    id SERIAL PRIMARY KEY,
    symbol VARCHAR(20) NOT NULL,
    sector_id VARCHAR(50) NOT NULL,
    weight_rule VARCHAR(20) DEFAULT 'cap_weight', -- cap_weight/equal_weight/custom
    custom_weight DECIMAL(5,4) DEFAULT 1.0,
    note TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (symbol) REFERENCES dim_crypto_asset(symbol),
    FOREIGN KEY (sector_id) REFERENCES dim_crypto_sector(sector_id),
    UNIQUE(symbol, sector_id)
);

-- 交易所维度表
CREATE TABLE dim_exchange (
    exchange_id VARCHAR(50) PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    type VARCHAR(20) DEFAULT 'spot', -- spot/derivatives/both
    country VARCHAR(50),
    is_trusted BOOLEAN DEFAULT true,
    api_limit_per_minute INTEGER DEFAULT 60,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 数据源维度表
CREATE TABLE dim_source (
    source_id VARCHAR(50) PRIMARY KEY,
    provider VARCHAR(100) NOT NULL,
    endpoint VARCHAR(500),
    limit_policy JSONB, -- {"qps": 10, "daily_quota": 10000}
    api_key_required BOOLEAN DEFAULT false,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 2. 事实表 (盘中快照)

-- 资产层盘中快照
CREATE TABLE fact_crypto_asset_intraday (
    as_of TIMESTAMP NOT NULL,
    symbol VARCHAR(20) NOT NULL,
    price_usd DECIMAL(20,8),
    mcap_usd DECIMAL(20,2),
    volume_24h_usd DECIMAL(20,2),
    chg_1h_pct DECIMAL(8,4),
    chg_24h_pct DECIMAL(8,4),
    chg_7d_pct DECIMAL(8,4),
    circulating_supply DECIMAL(25,2),
    dominance_pct DECIMAL(6,4), -- BTC/ETH dominance
    source_id VARCHAR(50),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (symbol, as_of),
    FOREIGN KEY (symbol) REFERENCES dim_crypto_asset(symbol),
    FOREIGN KEY (source_id) REFERENCES dim_source(source_id)
);

-- 衍生品层盘中快照
CREATE TABLE fact_crypto_deriv_intraday (
    as_of TIMESTAMP NOT NULL,
    symbol VARCHAR(20) NOT NULL,
    funding_rate DECIMAL(8,6),
    funding_next_ts TIMESTAMP,
    oi_usd DECIMAL(20,2), -- Open Interest
    oi_chg_24h_pct DECIMAL(8,4),
    source_id VARCHAR(50),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (symbol, as_of),
    FOREIGN KEY (symbol) REFERENCES dim_crypto_asset(symbol),
    FOREIGN KEY (source_id) REFERENCES dim_source(source_id)
);

-- 交易所层盘中快照
CREATE TABLE fact_crypto_exchange_intraday (
    as_of TIMESTAMP NOT NULL,
    exchange_id VARCHAR(50) NOT NULL,
    spot_volume_24h_usd DECIMAL(20,2),
    deriv_volume_24h_usd DECIMAL(20,2),
    open_interest_usd DECIMAL(20,2),
    market_share_pct DECIMAL(6,4),
    source_id VARCHAR(50),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (exchange_id, as_of),
    FOREIGN KEY (exchange_id) REFERENCES dim_exchange(exchange_id),
    FOREIGN KEY (source_id) REFERENCES dim_source(source_id)
);

-- 链上/稳定币层盘中快照
CREATE TABLE fact_crypto_onchain_intraday (
    as_of TIMESTAMP NOT NULL,
    metric VARCHAR(50) NOT NULL, -- stablecoin_supply/ex_netflow/active_addr
    asset VARCHAR(20) NOT NULL, -- USDT/USDC/BTC/ETH
    value_usd DECIMAL(20,2),
    value_native DECIMAL(25,8),
    source_id VARCHAR(50),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (metric, asset, as_of),
    FOREIGN KEY (source_id) REFERENCES dim_source(source_id)
);

-- 3. 衍生事实表 (板块/赛道层)

-- 板块层盘中快照
CREATE TABLE fact_crypto_sector_intraday (
    as_of TIMESTAMP NOT NULL,
    sector_id VARCHAR(50) NOT NULL,
    return_1h_capw DECIMAL(8,4), -- 1小时市值加权收益
    return_24h_capw DECIMAL(8,4), -- 24小时市值加权收益
    return_7d_capw DECIMAL(8,4), -- 7天市值加权收益
    return_1h_eqw DECIMAL(8,4), -- 1小时等权收益
    return_24h_eqw DECIMAL(8,4), -- 24小时等权收益
    return_7d_eqw DECIMAL(8,4), -- 7天等权收益
    turnover_24h_usd DECIMAL(20,2), -- 24小时成交额
    flow_proxy_pct DECIMAL(8,4), -- 成交偏离度%
    sample_size INTEGER, -- 样本数量
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (sector_id, as_of),
    FOREIGN KEY (sector_id) REFERENCES dim_crypto_sector(sector_id)
);

-- 4. 日度归档表

-- 资产层日度归档
CREATE TABLE fact_crypto_asset_daily (
    date DATE NOT NULL,
    symbol VARCHAR(20) NOT NULL,
    close_usd DECIMAL(20,8),
    ret_1d_pct DECIMAL(8,4),
    volume_usd DECIMAL(20,2),
    oi_usd DECIMAL(20,2),
    funding_avg DECIMAL(8,6),
    source VARCHAR(50),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (symbol, date),
    FOREIGN KEY (symbol) REFERENCES dim_crypto_asset(symbol)
);

-- 板块层日度归档
CREATE TABLE fact_crypto_sector_daily (
    date DATE NOT NULL,
    sector_id VARCHAR(50) NOT NULL,
    ret_1d_capw DECIMAL(8,4),
    ret_1d_eqw DECIMAL(8,4),
    turnover_usd DECIMAL(20,2),
    flow_proxy_pct DECIMAL(8,4),
    top_gainers JSONB, -- [{"symbol": "BTC", "return": 5.2}]
    top_losers JSONB,
    sample_size INTEGER,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (sector_id, date),
    FOREIGN KEY (sector_id) REFERENCES dim_crypto_sector(sector_id)
);

-- 市场层日度归档
CREATE TABLE fact_crypto_market_daily (
    date DATE PRIMARY KEY,
    btc_dominance DECIMAL(6,4),
    eth_dominance DECIMAL(6,4),
    stablecoin_supply_total_usd DECIMAL(20,2),
    ex_netflow_total_usd DECIMAL(20,2),
    total_mcap_usd DECIMAL(25,2),
    total_volume_usd DECIMAL(25,2),
    breadth_adv_pct DECIMAL(6,4), -- 上涨资产占比
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 5. 原始响应与审计表

-- API原始响应审计
CREATE TABLE raw_api_response (
    id SERIAL PRIMARY KEY,
    as_of TIMESTAMP NOT NULL,
    source_id VARCHAR(50) NOT NULL,
    endpoint VARCHAR(500) NOT NULL,
    params_hash VARCHAR(64), -- MD5 of parameters
    payload_json JSONB,
    status INTEGER, -- HTTP status code
    latency_ms INTEGER,
    error_message TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (source_id) REFERENCES dim_source(source_id)
);

-- 6. 索引优化

-- 时间序列查询优化
CREATE INDEX idx_asset_intraday_as_of ON fact_crypto_asset_intraday(as_of DESC);
CREATE INDEX idx_asset_intraday_symbol_time ON fact_crypto_asset_intraday(symbol, as_of DESC);
CREATE INDEX idx_sector_intraday_as_of ON fact_crypto_sector_intraday(as_of DESC);
CREATE INDEX idx_sector_intraday_sector_time ON fact_crypto_sector_intraday(sector_id, as_of DESC);

-- 日度数据查询优化
CREATE INDEX idx_asset_daily_date ON fact_crypto_asset_daily(date DESC);
CREATE INDEX idx_sector_daily_date ON fact_crypto_sector_daily(date DESC);

-- API审计查询优化
CREATE INDEX idx_raw_api_as_of ON raw_api_response(as_of DESC);
CREATE INDEX idx_raw_api_source ON raw_api_response(source_id, as_of DESC);

-- 7. 触发器 (更新时间戳)

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_dim_crypto_asset_updated_at 
    BEFORE UPDATE ON dim_crypto_asset 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
