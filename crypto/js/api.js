/* ==========================================================================
   api.js — 데이터 계층
   국내 시세·캔들: 업비트(1순위) / 빗썸(백업·보조지표용)
   해외 USD 가격: CoinGecko(일괄) → Coinbase(개별) → 업비트 USDT(최후)
   환율: open.er-api.com / 심리: alternative.me
   ========================================================================== */

const UPBIT = 'https://api.upbit.com';
const BITHUMB = 'https://api.bithumb.com';
const FX_URL = 'https://open.er-api.com/v6/latest/USD';
const FNG_URL = 'https://api.alternative.me/fng/?limit=30';
const CG_URL = 'https://api.coingecko.com/api/v3/simple/price';
const CG_GLOBAL_URL = 'https://api.coingecko.com/api/v3/global';

export const TIMEFRAMES = {
  '15m': { label: '15분', ms: 900000, upbit: 'minutes/15', bithumb: '5m', agg: 3, ttl: 20000 },
  '1h': { label: '1시간', ms: 3600000, upbit: 'minutes/60', bithumb: '1h', agg: 1, ttl: 30000 },
  '4h': { label: '4시간', ms: 14400000, upbit: 'minutes/240', bithumb: '1h', agg: 4, ttl: 60000 },
  '1d': { label: '일봉', ms: 86400000, upbit: 'days', bithumb: '24h', agg: 1, ttl: 120000 },
  '1w': { label: '주봉', ms: 604800000, upbit: 'weeks', bithumb: '24h', agg: 7, ttl: 300000 }
};

export const COINGECKO_IDS = {
  BTC: 'bitcoin', ETH: 'ethereum', XRP: 'ripple', DOGE: 'dogecoin', XLM: 'stellar',
  A: 'vaulta', SOL: 'solana', ADA: 'cardano', SUI: 'sui', AVAX: 'avalanche-2',
  TRX: 'tron', LINK: 'chainlink', BCH: 'bitcoin-cash', LTC: 'litecoin', ETC: 'ethereum-classic',
  XTZ: 'tezos', DOT: 'polkadot', ATOM: 'cosmos', NEAR: 'near', APT: 'aptos',
  HBAR: 'hedera-hashgraph', TON: 'the-open-network', PEPE: 'pepe', SHIB: 'shiba-inu',
  ARB: 'arbitrum', OP: 'optimism', SEI: 'sei-network', INJ: 'injective-protocol',
  STX: 'blockstack', FIL: 'filecoin', SAND: 'the-sandbox', MANA: 'decentraland',
  IMX: 'immutable-x', GALA: 'gala', WLD: 'worldcoin-wld', ONDO: 'ondo-finance',
  ENA: 'ethena', JUP: 'jupiter-exchange-solana', PYTH: 'pyth-network', RENDER: 'render-token',
  TAO: 'bittensor', ICP: 'internet-computer', KAS: 'kaspa', FLOW: 'flow',
  EGLD: 'elrond-erd-2', WAVES: 'waves', QTUM: 'qtum', BTG: 'bitcoin-gold',
  '1INCH': '1inch', AAVE: 'aave', SNX: 'havven', CRV: 'curve-dao-token',
  MKR: 'maker', COMP: 'compound-governance-token', SUSHI: 'sushi', YFI: 'yearn-finance'
};

/* ---------- 작은 도구 ---------- */
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const memory = new Map();

function cacheGet(key, ttl) {
  const hit = memory.get(key);
  if (hit && Date.now() - hit.at < ttl) return hit.value;
  try {
    const raw = localStorage.getItem('coin.cache.' + key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed.at !== 'number') return null;
    if (Date.now() - parsed.at > ttl) return null;
    memory.set(key, parsed);
    return parsed.value;
  } catch (e) { return null; }
}

function cacheSet(key, value) {
  const rec = { at: Date.now(), value };
  memory.set(key, rec);
  try { localStorage.setItem('coin.cache.' + key, JSON.stringify(rec)); } catch (e) { /* 용량 초과 무시 */ }
}

export function pruneCache(maxAge = 6 * 3600 * 1000) {
  try {
    const keys = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith('coin.cache.')) keys.push(k);
    }
    keys.forEach((k) => {
      try {
        const rec = JSON.parse(localStorage.getItem(k));
        if (!rec || Date.now() - rec.at > maxAge) localStorage.removeItem(k);
      } catch (e) { localStorage.removeItem(k); }
    });
  } catch (e) { /* noop */ }
}

/* ---------- 요율 제한을 지키는 요청 ---------- */
const pool = { active: 0, limit: 3, lastStart: 0, gap: 140 };

async function slot() {
  while (pool.active >= pool.limit) await sleep(40);
  const wait = pool.lastStart + pool.gap - Date.now();
  if (wait > 0) await sleep(wait);
  pool.active++;
  pool.lastStart = Date.now();
}
function release() { pool.active = Math.max(0, pool.active - 1); }

export function setPoolLimit(n) { pool.limit = Math.max(1, n); }

async function fetchJson(url, { retries = 2, backoff = 900, timeout = 12000 } = {}) {
  let lastError;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);
    try {
      const res = await fetch(url, { signal: controller.signal, headers: { Accept: 'application/json' }, cache: 'no-store' });
      clearTimeout(timer);
      if (res.status === 429) {
        lastError = new Error('429 요청 한도');
        await sleep(backoff * Math.pow(2, attempt));
        continue;
      }
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return await res.json();
    } catch (err) {
      clearTimeout(timer);
      lastError = err;
      if (attempt < retries) await sleep(backoff * Math.pow(2, attempt));
    }
  }
  throw lastError || new Error('요청 실패');
}

/* ---------- 마켓 목록 ---------- */
export async function getMarkets() {
  const cached = cacheGet('markets', 6 * 3600 * 1000);
  if (cached) return cached;
  const list = await fetchJson(`${UPBIT}/v1/market/all`);
  const krw = list
    .filter((m) => m.market.startsWith('KRW-'))
    .map((m) => ({
      market: m.market,
      symbol: m.market.slice(4),
      korean: m.korean_name,
      english: m.english_name || m.market.slice(4)
    }));
  cacheSet('markets', krw);
  return krw;
}

/* ---------- 현재 시세 ---------- */
function normalizeUpbitTicker(t, meta) {
  return {
    market: t.market,
    symbol: t.market.slice(4),
    price: t.trade_price,
    changeRate: t.signed_change_rate * 100,
    changePrice: t.signed_change_price,
    high: t.high_price,
    low: t.low_price,
    volume24h: t.acc_trade_volume_24h,
    value24h: t.acc_trade_price_24h,
    open24h: t.opening_price,
    high52: t.highest_52_week_price,
    low52: t.lowest_52_week_price,
    time: t.trade_timestamp,
    korean: meta ? meta.korean : t.market.slice(4),
    english: meta ? meta.english : t.market.slice(4),
    source: 'upbit'
  };
}

export async function getTickers(markets, metaMap) {
  const unique = [...new Set(markets)].filter(Boolean);
  if (!unique.length) return new Map();
  const out = new Map();
  const chunks = [];
  for (let i = 0; i < unique.length; i += 100) chunks.push(unique.slice(i, i + 100));
  let failed = 0;
  for (const chunk of chunks) {
    await slot();
    try {
      const rows = await fetchJson(`${UPBIT}/v1/ticker?markets=${chunk.join(',')}`, { retries: 1, backoff: 700 });
      rows.forEach((t) => out.set(t.market, normalizeUpbitTicker(t, metaMap && metaMap.get(t.market))));
    } catch (e) {
      failed++;
    } finally { release(); }
  }
  if (out.size) return out;

  // 업비트 전체 실패 → 빗썸 전체 시세로 대체
  const all = await getBithumbAll();
  unique.forEach((market) => {
    const sym = market.slice(4);
    const row = all.get(sym);
    if (row) out.set(market, row);
  });
  return out;
}

/* 빗썸 전체 원화 시세 (1회 호출) */
export async function getBithumbAll(ttl = 8000) {
  const cached = cacheGet('bithumb.all', ttl);
  if (cached) return new Map(cached.map((r) => [r.symbol, r]));
  await slot();
  try {
    const res = await fetchJson(`${BITHUMB}/public/ticker/ALL_KRW`, { retries: 1 });
    const data = res && res.data ? res.data : {};
    const rows = [];
    Object.keys(data).forEach((sym) => {
      if (sym === 'date') return;
      const d = data[sym];
      const price = Number(d.closing_price);
      if (!Number.isFinite(price) || price <= 0) return;
      // 빗썸 응답은 버전에 따라 24H 필드명이 다르고, 없을 때도 있어 직전 종가로 보정
      const prevClose = Number(d.prev_closing_price);
      let rate = Number(d.fluctate_rate_24H ?? d.fluctate_rate);
      let diff = Number(d.fluctate_24H ?? d.fluctate);
      if (!Number.isFinite(rate) && Number.isFinite(prevClose) && prevClose > 0) {
        diff = price - prevClose;
        rate = (diff / prevClose) * 100;
      }
      if (!Number.isFinite(diff)) diff = 0;
      rows.push({
        market: 'KRW-' + sym,
        symbol: sym,
        price,
        changeRate: Number.isFinite(rate) ? rate : null,
        changePrice: Number.isFinite(diff) ? diff : null,
        high: Number(d.max_price),
        low: Number(d.min_price),
        open24h: Number(d.opening_price),
        volume24h: Number(d.units_traded_24H ?? d.units_traded),
        value24h: Number(d.acc_trade_value_24H ?? d.acc_trade_value),
        time: Number(d.date) || Date.now(),
        source: 'bithumb'
      });
    });
    cacheSet('bithumb.all', rows);
    return new Map(rows.map((r) => [r.symbol, r]));
  } catch (e) {
    return new Map();
  } finally { release(); }
}

/* ---------- 업비트 원화 전체 시세 (전 종목 1회 호출) ---------- */
export async function getAllKrwTickers({ force = false } = {}) {
  const cached = cacheGet('upbit.all.krw', 60 * 1000);
  if (cached && !force) return cached;
  await slot();
  try {
    const rows = await fetchJson(`${UPBIT}/v1/ticker/all?quote_currencies=KRW`, { retries: 1, backoff: 900 });
    const list = (Array.isArray(rows) ? rows : [])
      .map((t) => ({
        market: t.market,
        symbol: String(t.market || '').slice(4),
        price: Number(t.trade_price),
        changeRate: Number(t.signed_change_rate) * 100,
        value24h: Number(t.acc_trade_price_24h),
        volume24h: Number(t.acc_trade_volume_24h),
        source: 'upbit'
      }))
      .filter((r) => r.symbol && Number.isFinite(r.price) && r.price > 0);
    if (!list.length) throw new Error('전체 시세 없음');
    cacheSet('upbit.all.krw', list);
    return list;
  } finally { release(); }
}

/* ---------- 전체 시장 규모 (CoinGecko /global, 12분 캐시) ---------- */
export async function getGlobal() {
  const cached = cacheGet('global.market', 12 * 60 * 1000);
  if (cached) return cached;
  await slot();
  try {
    const res = await fetchJson(CG_GLOBAL_URL, { retries: 1, backoff: 2000 });
    const d = res && res.data;
    if (!d || !d.total_market_cap) throw new Error('전체 시장 데이터 없음');
    const value = {
      mcapUsd: Number(d.total_market_cap.usd),
      volumeUsd: Number(d.total_volume && d.total_volume.usd),
      mcapChange24h: Number(d.market_cap_change_percentage_24h_usd),
      btcDom: Number(d.market_cap_percentage && d.market_cap_percentage.btc),
      ethDom: Number(d.market_cap_percentage && d.market_cap_percentage.eth),
      updatedAt: Number(d.updated_at) * 1000 || Date.now(),
      at: Date.now()
    };
    cacheSet('global.market', value);
    return value;
  } finally { release(); }
}

/* ---------- 캔들 ---------- */
const candleCache = new Map();

function candlesKey(market, tf) { return `candles.${market}.${tf}`; }

function upbitCandleToBar(c) {
  const utc = c.candle_date_time_utc ? Date.parse(c.candle_date_time_utc + 'Z') : c.timestamp;
  return {
    t: Number.isFinite(utc) ? utc : c.timestamp,
    o: c.opening_price,
    h: c.high_price,
    l: c.low_price,
    c: c.trade_price,
    v: c.candle_acc_trade_volume
  };
}

async function fetchUpbitCandles(market, tf) {
  const conf = TIMEFRAMES[tf];
  await slot();
  try {
    const url = `${UPBIT}/v1/candles/${conf.upbit}?market=${market}&count=200`;
    const rows = await fetchJson(url, { retries: 1, backoff: 1200 });
    const bars = rows.map(upbitCandleToBar).filter((b) => b && Number.isFinite(b.t));
    bars.sort((a, b) => a.t - b.t);
    return bars;
  } finally { release(); }
}

async function fetchBithumbRaw(symbol, interval) {
  await slot();
  try {
    const res = await fetchJson(`${BITHUMB}/public/candlestick/${symbol}_KRW/${interval}`, { retries: 1 });
    const rows = (res && res.data) || [];
    return rows
      .filter((r) => Array.isArray(r) && r.length >= 6)
      .map((r) => ({ t: Number(r[0]), o: Number(r[1]), c: Number(r[2]), h: Number(r[3]), l: Number(r[4]), v: Number(r[5]) }))
      .filter((b) => Number.isFinite(b.t) && b.c > 0)
      .sort((a, b) => a.t - b.t);
  } finally { release(); }
}

const bithumbCandleCache = new Map();

/** 빗썸 캔들(200봉)을 주기별로 캐시해 사용. 스캐너 지표·스파크라인 전용. */
export async function getBithumbCandles(symbol, interval, ttl = 180000) {
  const key = `bithumb.candles.${symbol}.${interval}`;
  const hit = bithumbCandleCache.get(key);
  if (hit && Date.now() - hit.at < ttl) return hit.bars;
  const stored = cacheGet(key, ttl);
  if (stored) {
    bithumbCandleCache.set(key, { at: Date.now(), bars: stored });
    return stored;
  }
  const bars = await fetchBithumbRaw(symbol, interval);
  if (!bars.length) throw new Error('빗썸 캔들 없음');
  bithumbCandleCache.set(key, { at: Date.now(), bars });
  cacheSet(key, bars);
  return bars;
}

export function aggregate(bars, factor) {
  if (factor <= 1) return bars;
  const out = [];
  for (let i = 0; i < bars.length; i += factor) {
    const group = bars.slice(i, i + factor);
    if (!group.length) continue;
    out.push({
      t: group[0].t,
      o: group[0].o,
      h: Math.max(...group.map((b) => b.h)),
      l: Math.min(...group.map((b) => b.l)),
      c: group[group.length - 1].c,
      v: group.reduce((s, b) => s + b.v, 0)
    });
  }
  return out;
}

/**
 * 캔들 조회. 업비트 우선, 실패 시 빗썸 캔들을 목표 주기로 집계해 대체.
 * @returns {Promise<{bars:Array, source:'upbit'|'bithumb', at:number}>}
 */
export async function getCandles(market, tf, { force = false } = {}) {
  const conf = TIMEFRAMES[tf];
  const key = candlesKey(market, tf);
  const hit = candleCache.get(key);
  if (!force && hit && Date.now() - hit.at < conf.ttl) return hit;

  const stored = cacheGet(key, conf.ttl);
  if (!force && stored) {
    candleCache.set(key, stored);
    return stored;
  }

  let bars = null;
  let source = 'upbit';
  try {
    bars = await fetchUpbitCandles(market, tf);
  } catch (e) {
    source = 'bithumb';
  }

  if (!bars || bars.length < 30) {
    try {
      const raw = await fetchBithumbRaw(market.slice(4), conf.bithumb);
      const agg = aggregate(raw, conf.agg);
      if (agg.length >= 20) { bars = agg; source = 'bithumb'; }
    } catch (e) { /* 아래에서 실패 처리 */ }
  }

  if (!bars || !bars.length) {
    if (hit) return hit;           // 마지막 정상 데이터 유지
    throw new Error('캔들을 불러오지 못했습니다');
  }

  const result = { bars, source, at: Date.now() };
  candleCache.set(key, result);
  cacheSet(key, result);
  return result;
}

export function getCachedCandles(market, tf) {
  const hit = candleCache.get(candlesKey(market, tf));
  return hit || null;
}

/* ---------- 환율 ---------- */
export async function getFx() {
  const cached = cacheGet('fx.usdkrw', 60 * 60 * 1000);
  if (cached) return cached;
  try {
    const res = await fetchJson(FX_URL, { retries: 1 });
    const rate = res && res.rates ? Number(res.rates.KRW) : 0;
    if (Number.isFinite(rate) && rate > 0) {
      const value = { rate, at: Date.now(), source: 'open.er-api' };
      cacheSet('fx.usdkrw', value);
      return value;
    }
  } catch (e) { /* noop */ }
  // 대체: 업비트 KRW-USDT 시세를 환율로 사용
  try {
    await slot();
    const rows = await fetchJson(`${UPBIT}/v1/ticker?markets=KRW-USDT`, { retries: 1 });
    const rate = rows && rows[0] ? Number(rows[0].trade_price) : 0;
    if (rate > 0) {
      const value = { rate, at: Date.now(), source: 'upbit-usdt' };
      cacheSet('fx.usdkrw', value);
      return value;
    }
  } catch (e) { /* noop */ } finally { release(); }
  return { rate: 0, at: 0, source: 'none' };
}

/* ---------- 공포·탐욕 지수 ---------- */
export async function getFearGreed() {
  const cached = cacheGet('fng', 30 * 60 * 1000);
  if (cached) return cached;
  const res = await fetchJson(FNG_URL, { retries: 1 });
  const rows = (res && res.data ? res.data : []).map((d) => ({
    value: Number(d.value),
    label: d.value_classification,
    t: Number(d.timestamp) * 1000
  }));
  if (!rows.length) throw new Error('심리 지수를 불러오지 못했습니다');
  const value = { now: rows[0], history: rows.slice(0, 30).reverse() };
  cacheSet('fng', value);
  return value;
}

/* ---------- 해외 USD 가격 ---------- */
export async function getUsdPrices(symbols) {
  const cached = cacheGet('usd.prices', 60 * 1000);
  const out = new Map();
  if (cached) cached.forEach(([k, v]) => out.set(k, v));

  const missing = symbols.filter((s) => !out.has(s));

  // 1) CoinGecko 일괄
  if (missing.length) {
    const ids = missing.map((s) => COINGECKO_IDS[s]).filter(Boolean);
    if (ids.length) {
      try {
        await slot();
        const url = `${CG_URL}?ids=${ids.join(',')}&vs_currencies=usd`;
        const res = await fetchJson(url, { retries: 1, backoff: 1500 });
        missing.forEach((s) => {
          const id = COINGECKO_IDS[s];
          if (id && res[id] && Number(res[id].usd) > 0) out.set(s, { usd: Number(res[id].usd), source: 'coingecko' });
        });
      } catch (e) { /* 다음 소스 */ } finally { release(); }
    }
    // 2) Coinbase 개별
    const still = missing.filter((s) => !out.has(s));
    for (const sym of still) {
      try {
        await slot();
        const res = await fetchJson(`https://api.exchange.coinbase.com/products/${sym}-USD/ticker`, { retries: 0 });
        const price = Number(res && res.price);
        if (Number.isFinite(price) && price > 0) out.set(sym, { usd: price, source: 'coinbase' });
      } catch (e) { /* 다음 소스 */ } finally { release(); }
    }
    // 3) 업비트 USDT 마켓 (최후 수단, 괴리율 성격)
    const last = missing.filter((s) => !out.has(s));
    if (last.length) {
      const markets = last.map((s) => 'USDT-' + s);
      try {
        await slot();
        const rows = await fetchJson(`${UPBIT}/v1/ticker?markets=${markets.join(',')}`, { retries: 0 });
        rows.forEach((r) => {
          const sym = r.market.slice(5);
          if (Number(r.trade_price) > 0) out.set(sym, { usd: Number(r.trade_price), source: 'upbit-usdt' });
        });
      } catch (e) { /* noop */ } finally { release(); }
    }
  }

  cacheSet('usd.prices', [...out.entries()]);
  return out;
}

/* ---------- OKX 선물·청산 ---------- */
const OKX = 'https://www.okx.com';

/** OKX 무기한 선물 계약 규격(ctVal) — 청산 규모를 USD로 환산하는 데 사용, 24시간 캐시 */
export async function getOkxInstrument(uly) {
  const key = `okx.inst.${uly}`;
  const cached = cacheGet(key, 24 * 3600 * 1000);
  if (cached) return cached;
  await slot();
  try {
    const res = await fetchJson(`${OKX}/api/v5/public/instruments?instType=SWAP&uly=${uly}-USD`, { retries: 1, backoff: 800 });
    const it = (res && res.data ? res.data[0] : null);
    if (!it) throw new Error('계약 정보 없음');
    const value = { instId: it.instId, ctVal: Number(it.ctVal), ctValCcy: it.ctValCcy, ctType: it.ctType };
    if (!Number.isFinite(value.ctVal) || value.ctVal <= 0) throw new Error('ctVal 없음');
    cacheSet(key, value);
    return value;
  } finally { release(); }
}

/** OKX 청산 주문(최근 체결) — 코인별로 조회해 합칩니다. 45초 캐시 */
export async function getOkxLiquidations(coins) {
  const cached = cacheGet('okx.liq', 45 * 1000);
  if (cached) return cached;
  const insts = {};
  for (const coin of coins) {
    try { insts[coin] = await getOkxInstrument(coin); } catch (e) { /* 규격 없으면 계약 수만 */ }
  }
  const rows = [];
  let ok = 0;
  for (const coin of coins) {
    await slot();
    try {
      const res = await fetchJson(`${OKX}/api/v5/public/liquidation-orders?instType=SWAP&state=filled&uly=${coin}-USD&limit=100`, { retries: 1, backoff: 700 });
      const group = res && res.data ? res.data[0] : null;
      const details = group && group.details ? group.details : (res && Array.isArray(res.data) ? res.data : []);
      const inst = insts[coin] || null;
      details.forEach((d) => {
        const px = Number(d.bkPx);
        const sz = Number(d.sz);
        const t = Number(d.ts || d.time);
        if (!Number.isFinite(px) || !Number.isFinite(sz) || !Number.isFinite(t)) return;
        let usd = null;
        if (inst) usd = inst.ctType === 'inverse' ? sz * inst.ctVal : sz * inst.ctVal * px;
        rows.push({ coin, instId: group && group.instId ? group.instId : `${coin}-USD-SWAP`, side: d.posSide === 'long' ? 'long' : 'short', px, sz, usd, t });
      });
      ok++;
    } catch (e) { /* 개별 코인 실패는 건너뜀 */ } finally { release(); }
  }
  if (!ok) throw new Error('청산 데이터 없음');
  rows.sort((a, b) => b.t - a.t);
  const value = { rows, coins: coins.slice(), at: Date.now() };
  cacheSet('okx.liq', value);
  return value;
}

/** OKX 펀딩비·미결제약정 (심볼별) */
export async function getOkxFutures(symbol) {
  const instId = `${symbol}-USDT-SWAP`;
  const cached = cacheGet('okx.fut.' + symbol, 45 * 1000);
  if (cached) return cached;
  const out = { instId, fundingRate: null, fundingTime: null, nextFundingTime: null, oiUsd: null, premium: null, at: Date.now() };
  await slot();
  try {
    const res = await fetchJson(`${OKX}/api/v5/public/funding-rate?instId=${instId}`, { retries: 1, backoff: 700 });
    const r = res && res.data ? res.data[0] : null;
    if (r) {
      out.fundingRate = Number(r.fundingRate);
      out.fundingTime = Number(r.fundingTime) || null;
      out.nextFundingTime = Number(r.nextFundingTime) || null;
      out.premium = Number(r.premium);
    }
  } catch (e) { /* noop */ } finally { release(); }
  await slot();
  try {
    const res = await fetchJson(`${OKX}/api/v5/public/open-interest?instType=SWAP&instId=${instId}`, { retries: 1, backoff: 700 });
    const r = res && res.data ? res.data[0] : null;
    if (r) out.oiUsd = Number(r.oiUsd);
  } catch (e) { /* noop */ } finally { release(); }
  if (out.fundingRate !== null || out.oiUsd !== null) cacheSet('okx.fut.' + symbol, out);
  return out;
}

/* ---------- 데이터 상태 ---------- */
export const apiState = {
  lastTick: 0,
  degraded: new Set(),
  note(source) {
    if (source && source !== 'upbit') this.degraded.add(source);
  }
};
