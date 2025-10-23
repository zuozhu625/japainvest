-- 数字货币板块/赛道分类种子数据

-- 插入数据源配置
INSERT INTO dim_source (source_id, provider, endpoint, limit_policy, api_key_required, is_active) VALUES
('coingecko_free', 'CoinGecko', 'https://api.coingecko.com/api/v3', '{"qps": 10, "daily_quota": 10000}', false, true),
('coingecko_pro', 'CoinGecko Pro', 'https://pro-api.coingecko.com/api/v3', '{"qps": 50, "daily_quota": 50000}', true, false),
('coinmarketcap', 'CoinMarketCap', 'https://pro-api.coinmarketcap.com/v1', '{"qps": 30, "daily_quota": 10000}', true, false);

-- 插入板块分类 (一级目录)
INSERT INTO dim_crypto_sector (sector_id, sector_name, parent_sector_id, description, sort_order) VALUES
-- Layer-1 主网
('layer1', 'Layer-1 Blockchains', NULL, 'Layer-1区块链主网代币', 1),
('btc', 'Bitcoin', 'layer1', 'Bitcoin生态', 11),
('eth', 'Ethereum', 'layer1', 'Ethereum生态', 12),
('sol', 'Solana', 'layer1', 'Solana生态', 13),
('ada', 'Cardano', 'layer1', 'Cardano生态', 14),
('avax', 'Avalanche', 'layer1', 'Avalanche生态', 15),
('ton', 'TON', 'layer1', 'TON生态', 16),
('near', 'NEAR Protocol', 'layer1', 'NEAR生态', 17),
('apt', 'Aptos', 'layer1', 'Aptos生态', 18),
('sui', 'Sui', 'layer1', 'Sui生态', 19),

-- Layer-2 扩容方案
('layer2', 'Layer-2 & Scaling', NULL, 'Layer-2扩容解决方案', 2),
('arbitrum', 'Arbitrum Ecosystem', 'layer2', 'Arbitrum生态代币', 21),
('optimism', 'Optimism Ecosystem', 'layer2', 'Optimism生态代币', 22),
('base', 'Base Ecosystem', 'layer2', 'Base生态代币', 23),
('zksync', 'zkSync Ecosystem', 'layer2', 'zkSync生态代币', 24),
('starknet', 'Starknet Ecosystem', 'layer2', 'Starknet生态代币', 25),

-- DeFi 去中心化金融
('defi', 'DeFi', NULL, '去中心化金融', 3),
('dex', 'Decentralized Exchanges', 'defi', '去中心化交易所', 31),
('lending', 'Lending & Borrowing', 'defi', '借贷协议', 32),
('lsd', 'Liquid Staking Derivatives', 'defi', '流动性质押衍生品', 33),
('rwa', 'Real World Assets', 'defi', '现实世界资产', 34),
('yield', 'Yield Farming', 'defi', '收益农场', 35),

-- 基础设施
('infrastructure', 'Infrastructure', NULL, '区块链基础设施', 4),
('oracle', 'Oracles', 'infrastructure', '预言机', 41),
('data', 'Data & Indexing', 'infrastructure', '数据与索引', 42),
('bridge', 'Cross-chain & Bridges', 'infrastructure', '跨链与桥接', 43),
('storage', 'Decentralized Storage', 'infrastructure', '去中心化存储', 44),

-- AI与计算
('ai_compute', 'AI & Compute', NULL, 'AI与计算', 5),
('ai_tokens', 'AI Tokens', 'ai_compute', 'AI相关代币', 51),
('compute', 'Decentralized Compute', 'ai_compute', '去中心化计算', 52),

-- 游戏与元宇宙
('gaming', 'GameFi & Metaverse', NULL, '游戏金融与元宇宙', 6),
('gamefi', 'GameFi', 'gaming', '游戏金融', 61),
('metaverse', 'Metaverse', 'gaming', '元宇宙', 62),
('nft', 'NFT', 'gaming', 'NFT相关', 63),

-- 隐私币
('privacy', 'Privacy Coins', NULL, '隐私币', 7),

-- Meme币
('meme', 'Meme Coins', NULL, 'Meme币', 8),

-- 稳定币
('stablecoin', 'Stablecoins', NULL, '稳定币', 9),

-- 其他
('others', 'Others', NULL, '其他', 10);

-- 插入主要数字货币资产
INSERT INTO dim_crypto_asset (symbol, name, base_chain, launch_year, is_active, min_liquidity_threshold) VALUES
-- Layer-1
('BTC', 'Bitcoin', 'Bitcoin', 2009, true, 50000000),
('ETH', 'Ethereum', 'Ethereum', 2015, true, 20000000),
('SOL', 'Solana', 'Solana', 2020, true, 5000000),
('ADA', 'Cardano', 'Cardano', 2017, true, 3000000),
('AVAX', 'Avalanche', 'Avalanche', 2020, true, 2000000),
('TON', 'Toncoin', 'TON', 2018, true, 1000000),
('NEAR', 'NEAR Protocol', 'NEAR', 2020, true, 1000000),
('APT', 'Aptos', 'Aptos', 2022, true, 1000000),
('SUI', 'Sui', 'Sui', 2023, true, 500000),

-- Layer-2
('ARB', 'Arbitrum', 'Arbitrum', 2021, true, 1000000),
('OP', 'Optimism', 'Optimism', 2022, true, 1000000),
('MATIC', 'Polygon', 'Polygon', 2017, true, 2000000),
('LRC', 'Loopring', 'Ethereum', 2017, true, 100000),

-- DeFi - DEX
('UNI', 'Uniswap', 'Ethereum', 2018, true, 2000000),
('CAKE', 'PancakeSwap', 'BSC', 2020, true, 500000),
('SUSHI', 'SushiSwap', 'Ethereum', 2020, true, 300000),
('1INCH', '1inch', 'Ethereum', 2020, true, 200000),
('DYDX', 'dYdX', 'Ethereum', 2017, true, 300000),

-- DeFi - Lending
('AAVE', 'Aave', 'Ethereum', 2017, true, 1000000),
('COMP', 'Compound', 'Ethereum', 2018, true, 500000),
('MKR', 'Maker', 'Ethereum', 2015, true, 800000),

-- DeFi - LSD
('LDO', 'Lido DAO', 'Ethereum', 2020, true, 1000000),
('RPL', 'Rocket Pool', 'Ethereum', 2016, true, 200000),
('STETH', 'Lido Staked Ether', 'Ethereum', 2020, true, 500000),

-- DeFi - RWA
('ONDO', 'Ondo Finance', 'Ethereum', 2021, true, 100000),
('RWA', 'Real World Assets', 'Ethereum', 2023, true, 50000),

-- Infrastructure - Oracle
('LINK', 'Chainlink', 'Ethereum', 2017, true, 3000000),
('BAND', 'Band Protocol', 'Cosmos', 2019, true, 100000),
('API3', 'API3', 'Ethereum', 2020, true, 50000),

-- Infrastructure - Data
('GRT', 'The Graph', 'Ethereum', 2020, true, 300000),
('OCEAN', 'Ocean Protocol', 'Ethereum', 2017, true, 100000),

-- Infrastructure - Bridge
('RUNE', 'THORChain', 'THORChain', 2018, true, 200000),
('MULTI', 'Multichain', 'Ethereum', 2020, true, 50000),

-- AI & Compute
('RNDR', 'Render Token', 'Ethereum', 2017, true, 500000),
('AKT', 'Akash Network', 'Cosmos', 2015, true, 100000),
('TAO', 'Bittensor', 'Bittensor', 2021, true, 200000),
('FET', 'Fetch.ai', 'Ethereum', 2017, true, 200000),

-- Gaming & Metaverse
('AXS', 'Axie Infinity', 'Ethereum', 2018, true, 300000),
('SAND', 'The Sandbox', 'Ethereum', 2011, true, 400000),
('MANA', 'Decentraland', 'Ethereum', 2015, true, 300000),
('ENJ', 'Enjin Coin', 'Ethereum', 2009, true, 200000),

-- Privacy
('XMR', 'Monero', 'Monero', 2014, true, 1000000),
('ZEC', 'Zcash', 'Zcash', 2016, true, 300000),
('SCRT', 'Secret', 'Secret', 2020, true, 50000),

-- Meme
('DOGE', 'Dogecoin', 'Dogecoin', 2013, true, 2000000),
('SHIB', 'Shiba Inu', 'Ethereum', 2020, true, 1000000),
('PEPE', 'Pepe', 'Ethereum', 2023, true, 200000),
('WIF', 'dogwifhat', 'Solana', 2023, true, 100000),

-- Stablecoins
('USDT', 'Tether', 'Multi-chain', 2014, true, 100000000),
('USDC', 'USD Coin', 'Multi-chain', 2018, true, 50000000),
('DAI', 'Dai', 'Ethereum', 2017, true, 10000000),
('FDUSD', 'First Digital USD', 'Multi-chain', 2023, true, 5000000);

-- 资产-板块映射关系
INSERT INTO map_asset_sector (symbol, sector_id, weight_rule, custom_weight) VALUES
-- Layer-1 映射
('BTC', 'btc', 'cap_weight', 1.0),
('ETH', 'eth', 'cap_weight', 1.0),
('SOL', 'sol', 'cap_weight', 1.0),
('ADA', 'ada', 'cap_weight', 1.0),
('AVAX', 'avax', 'cap_weight', 1.0),
('TON', 'ton', 'cap_weight', 1.0),
('NEAR', 'near', 'cap_weight', 1.0),
('APT', 'apt', 'cap_weight', 1.0),
('SUI', 'sui', 'cap_weight', 1.0),

-- Layer-2 映射
('ARB', 'arbitrum', 'cap_weight', 1.0),
('OP', 'optimism', 'cap_weight', 1.0),
('MATIC', 'layer2', 'cap_weight', 1.0),
('LRC', 'layer2', 'cap_weight', 1.0),

-- DeFi DEX 映射
('UNI', 'dex', 'cap_weight', 1.0),
('CAKE', 'dex', 'cap_weight', 1.0),
('SUSHI', 'dex', 'cap_weight', 1.0),
('1INCH', 'dex', 'cap_weight', 1.0),
('DYDX', 'dex', 'cap_weight', 1.0),

-- DeFi Lending 映射
('AAVE', 'lending', 'cap_weight', 1.0),
('COMP', 'lending', 'cap_weight', 1.0),
('MKR', 'lending', 'cap_weight', 1.0),

-- DeFi LSD 映射
('LDO', 'lsd', 'cap_weight', 1.0),
('RPL', 'lsd', 'cap_weight', 1.0),
('STETH', 'lsd', 'cap_weight', 1.0),

-- DeFi RWA 映射
('ONDO', 'rwa', 'cap_weight', 1.0),
('RWA', 'rwa', 'cap_weight', 1.0),

-- Infrastructure Oracle 映射
('LINK', 'oracle', 'cap_weight', 1.0),
('BAND', 'oracle', 'cap_weight', 1.0),
('API3', 'oracle', 'cap_weight', 1.0),

-- Infrastructure Data 映射
('GRT', 'data', 'cap_weight', 1.0),
('OCEAN', 'data', 'cap_weight', 1.0),

-- Infrastructure Bridge 映射
('RUNE', 'bridge', 'cap_weight', 1.0),
('MULTI', 'bridge', 'cap_weight', 1.0),

-- AI & Compute 映射
('RNDR', 'ai_tokens', 'cap_weight', 1.0),
('AKT', 'compute', 'cap_weight', 1.0),
('TAO', 'ai_tokens', 'cap_weight', 1.0),
('FET', 'ai_tokens', 'cap_weight', 1.0),

-- Gaming & Metaverse 映射
('AXS', 'gamefi', 'cap_weight', 1.0),
('SAND', 'metaverse', 'cap_weight', 1.0),
('MANA', 'metaverse', 'cap_weight', 1.0),
('ENJ', 'nft', 'cap_weight', 1.0),

-- Privacy 映射
('XMR', 'privacy', 'cap_weight', 1.0),
('ZEC', 'privacy', 'cap_weight', 1.0),
('SCRT', 'privacy', 'cap_weight', 1.0),

-- Meme 映射
('DOGE', 'meme', 'cap_weight', 1.0),
('SHIB', 'meme', 'cap_weight', 1.0),
('PEPE', 'meme', 'cap_weight', 1.0),
('WIF', 'meme', 'cap_weight', 1.0),

-- Stablecoin 映射
('USDT', 'stablecoin', 'cap_weight', 1.0),
('USDC', 'stablecoin', 'cap_weight', 1.0),
('DAI', 'stablecoin', 'cap_weight', 1.0),
('FDUSD', 'stablecoin', 'cap_weight', 1.0);

-- 插入主要交易所
INSERT INTO dim_exchange (exchange_id, name, type, country, is_trusted, api_limit_per_minute) VALUES
('binance', 'Binance', 'both', 'Global', true, 1200),
('coinbase', 'Coinbase', 'spot', 'US', true, 600),
('okx', 'OKX', 'both', 'Seychelles', true, 600),
('bybit', 'Bybit', 'derivatives', 'Singapore', true, 600),
('kraken', 'Kraken', 'both', 'US', true, 300),
('huobi', 'Huobi', 'both', 'Seychelles', true, 300),
('kucoin', 'KuCoin', 'both', 'Seychelles', true, 300);

