/* ==========================================================================
   api.js — 데이터 계층 (2026-12-24 P0 개편)
   · 중앙 요청 스케줄러: 호스트별 간격(업비트 Origin 10초 1회) · 동시 요청 수 ·
     같은 URL in-flight 합치기 · 우선순위 큐 · 탭 숨김 정지 · 지수 백오프+jitter ·
     429 회로차단(half-open 탐침) · Remaining-Req / Retry-After 해석
   · 기준 거래소(자동=빗썸 우선 / 업비트 / 빗썸): 시세·캔들·스캐너 지표를 같은 소스로
   · 모든 결과에 실제 출처(source)와 시각(at)을 붙인다. 외부 우회 프록시·스크래핑 없음.
   ========================================================================== */

const UPBIT = 'https://api.upbit.com';
const BITHUMB = 'https://api.bithumb.com';
const OKX = 'https://www.okx.com';
const FX_URL = 'https://open.er-api.com/v6/latest/USD';
const FNG_URL = 'https://api.alternative.me/fng/?limit=30';
const CG_URL = 'https://api.coingecko.com/api/v3/simple/price';
const CG_GLOBAL_URL = 'https://api.coingecko.com/api/v3/global';
const COINBASE = 'https://api.exchange.coinbase.com';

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

/* 업비트 마켓 목록을 못 불러왔을 때 쓰는 최소 한글 이름표(전체 목록 캐시가 없을 때만) */
const FALLBACK_NAMES = {
  BTC: '비트코인', ETH: '이더리움', XRP: '엑스알피(리플)', DOGE: '도지코인', XLM: '스텔라루멘',
  A: '볼타', SOL: '솔라나', ADA: '에이다', SUI: '수이', AVAX: '아발란체', TRX: '트론',
  LINK: '체인링크', USDT: '테더', BCH: '비트코인캐시', LTC: '라이트코인', ETC: '이더리움클래식',
  DOT: '폴카닷', ATOM: '코스모스', NEAR: '니어프로토콜', APT: '앱토스', HBAR: '헤데라',
  TON: '톤코인', PEPE: '페페', SHIB: '시바이누', ARB: '아비트럼', OP: '옵티미즘',
  SEI: '세이', INJ: '인젝티브', STX: '스택스', FIL: '파일코인', SAND: '샌드박스',
  MANA: '디센트럴랜드', IMX: '이뮤터블엑스', GALA: '갈라', WLD: '월드코인', ONDO: '온도파이낸스',
  ENA: '에테나', JUP: '주피터', PYTH: '피스네트워크', RENDER: '렌더토큰', TAO: '비트텐서',
  ICP: '인터넷컴퓨터', KAS: '카스파', FLOW: '플로우', AAVE: '에이브', SNX: '신세틱스',
  CRV: '커브다오토큰', MKR: '메이커', COMP: '컴파운드', SUSHI: '스시스왑', YFI: '연파이낸스',
  QTUM: '퀀텀', BTG: '비트코인골드', WAVES: '웨이브즈', EGLD: '멀티버스엑스', '1INCH': '1인치', XTZ: '테조스'
};

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ==========================================================================
   1) 호스트 정책 · 회로차단 · 중앙 스케줄러
   ========================================================================== */

const HOST_RULES = {
  'api.upbit.com': { label: '업비트', minGap: 10500, concurrency: 1, circuitAfter: 2, cooldown: 65000 },
  'api.bithumb.com': { label: '빗썸', minGap: 120, concurrency: 3, circuitAfter: 6, cooldown: 30000 },
  'api.coingecko.com': { label: 'CoinGecko', minGap: 2100, concurrency: 1, circuitAfter: 3, cooldown: 90000 },
  'api.coinpaprika.com': { label: 'CoinPaprika', minGap: 1500, concurrency: 1, circuitAfter: 2, cooldown: 60000 },
  'api.exchange.coinbase.com': { label: 'Coinbase', minGap: 320, concurrency: 2, circuitAfter: 4, cooldown: 30000 },
  'www.okx.com': { label: 'OKX', minGap: 150, concurrency: 4, circuitAfter: 6, cooldown: 30000 },
  'open.er-api.com': { label: 'open.er-api', minGap: 4000, concurrency: 1, circuitAfter: 2, cooldown: 120000 },
  'api.alternative.me': { label: 'Alternative.me', minGap: 2000, concurrency: 1, circuitAfter: 2, cooldown: 60000 }
};
const DEFAULT_RULE = { label: '기타', minGap: 400, concurrency: 2, circuitAfter: 4, cooldown: 30000 };

const hostState = new Map();
function ruleFor(url) {
  try {
    const host = new URL(url, location.href).host;
    return { host, rule: HOST_RULES[host] || { ...DEFAULT_RULE, label: host } };
  } catch (e) {
    return { host: 'unknown', rule: DEFAULT_RULE };
  }
}
function stateOf(host, rule) {
  let hs = hostState.get(host);
  if (!hs) {
    hs = {
      host, rule: rule || HOST_RULES[host] || DEFAULT_RULE,
      active: 0, lastStart: 0, nextAllowedAt: 0, blockedUntil: 0, halfOpen: false,
      consecFails: 0, consec429: 0, lastOk: 0, lastError: null, lastStatus: 0,
      requests: 0, failures: 0, last429At: 0
    };
    hostState.set(host, hs);
  }
  return hs;
}

export class HttpError extends Error {
  constructor(status, message, code) {
    super(message || ('HTTP ' + status));
    this.name = 'HttpError';
    this.status = status;
    this.code = code || (status === 429 ? 'RATE_LIMIT' : 'HTTP');
  }
}

const stats = { requests: 0, ok: 0, failed: 0, rateLimited: 0, startedAt: Date.now() };
const listeners = new Set();
let healthTimer = null;
function emitHealth() {
  if (healthTimer) return;
  healthTimer = setTimeout(() => {
    healthTimer = null;
    const health = getApiHealth();
    listeners.forEach((fn) => { try { fn(health); } catch (e) { /* noop */ } });
    try { window.dispatchEvent(new CustomEvent('coin:health', { detail: health })); } catch (e) { /* noop */ }
  }, 180);
}
export function getApiHealth() {
  const out = {};
  hostState.forEach((hs, host) => {
    const now = Date.now();
    let state = 'idle';
    if (hs.blockedUntil > now) state = 'limited';
    else if (hs.lastStatus === 429 && now - (hs.last429At || 0) < 30000) state = 'limited';
    else if (hs.lastError) state = 'error';
    else if (hs.requests > 0) state = 'ok';
    out[host] = {
      host, label: hs.rule.label || host, state,
      lastOk: hs.lastOk, lastError: hs.lastError, lastStatus: hs.lastStatus,
      blockedUntil: hs.blockedUntil, retryReadyAt: Math.max(hs.blockedUntil, hs.nextAllowedAt),
      requests: hs.requests, failures: hs.failures, active: hs.active
    };
  });
  return out;
}
export function subscribeApiHealth(fn) { listeners.add(fn); return () => listeners.delete(fn); }
export function getApiStats() {
  const byHost = {};
  hostState.forEach((hs, host) => { byHost[host] = { requests: hs.requests, failures: hs.failures, lastStatus: hs.lastStatus }; });
  return { ...stats, byHost, queued: queue.length, inflight: inflight.size };
}

let paused = false;
if (typeof document !== 'undefined') {
  paused = document.hidden;
  document.addEventListener('visibilitychange', () => { paused = document.hidden; if (!paused) pump(); });
}

const queue = [];
const inflight = new Map();
let pumpTimer = null;
let seq = 0;

function pump() {
  if (pumpTimer) { clearTimeout(pumpTimer); pumpTimer = null; }
  if (paused) return;
  const now = Date.now();
  let earliest = Infinity;
  queue.sort((a, b) => a.priority - b.priority || a.seq - b.seq);
  for (let i = 0; i < queue.length; i++) {
    const job = queue[i];
    const hs = stateOf(job.host, job.rule);
    const rule = hs.rule;
    // 회로 열림: 이 호스트 대기 작업은 즉시 실패시켜 호출부가 대체 소스로 넘어가게 한다
    if (hs.blockedUntil > now) {
      queue.splice(i, 1); i--;
      stats.failed++;
      job.reject(new HttpError(429, `${rule.label} 요청 한도로 잠시 중단(잠시 후 자동 재시도)`, 'CIRCUIT_OPEN'));
      continue;
    }
    // half-open: 탐침 1개만 허용
    const maxConc = hs.halfOpen ? 1 : rule.concurrency;
    if (hs.active >= maxConc) continue;
    const wait = Math.max(hs.lastStart + rule.minGap, hs.nextAllowedAt) - now;
    if (wait > 0) { earliest = Math.min(earliest, wait); continue; }
    queue.splice(i, 1); i--;
    runJob(job);
  }
  if (queue.length && earliest < Infinity) {
    pumpTimer = setTimeout(pump, Math.max(30, Math.min(earliest, 1200)));
  }
}

async function runJob(job) {
  const hs = stateOf(job.host, job.rule);
  const rule = hs.rule;
  hs.active++;
  hs.lastStart = Date.now();
  hs.requests++;
  stats.requests++;
  job.attempts++;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), job.timeout);
  try {
    const res = await fetch(job.url, { signal: ctrl.signal, headers: { Accept: 'application/json' }, cache: 'no-store' });
    clearTimeout(timer);
    // 업비트 Remaining-Req: group=origin; min=0 이면 다음 호출을 한 주기 뒤로
    try {
      const rem = res.headers.get('Remaining-Req');
      if (rem) {
        const m = /min=(\d+)/.exec(rem);
        if (m && Number(m[1]) <= 0) hs.nextAllowedAt = Math.max(hs.nextAllowedAt, Date.now() + rule.minGap);
      }
    } catch (e) { /* 헤더가 노출되지 않으면 무시 */ }

    if (res.status === 429) {
      stats.rateLimited++;
      hs.consec429++; hs.consecFails++; hs.failures++; hs.lastStatus = 429; hs.last429At = Date.now();
      hs.lastError = 'HTTP 429 요청 한도';
      let delay = Math.min(180000, rule.minGap * Math.pow(2, Math.min(4, hs.consec429)));
      try {
        const ra = Number(res.headers.get('Retry-After'));
        if (Number.isFinite(ra) && ra > 0) delay = Math.min(300000, ra * 1000);
      } catch (e) { /* noop */ }
      hs.nextAllowedAt = Math.max(hs.nextAllowedAt, Date.now() + delay);
      if (hs.consec429 >= rule.circuitAfter) {
        hs.blockedUntil = Date.now() + rule.cooldown;
        hs.halfOpen = true;
        hs.lastError = 'HTTP 429 반복 · 회로 차단';
      }
      throw new HttpError(429, '요청 한도(HTTP 429)', 'RATE_LIMIT');
    }
    if (!res.ok) {
      hs.consecFails++; hs.failures++; hs.lastStatus = res.status; hs.lastError = 'HTTP ' + res.status;
      throw new HttpError(res.status, 'HTTP ' + res.status);
    }
    const data = await res.json();
    hs.lastOk = Date.now(); hs.lastError = null; hs.lastStatus = 200;
    hs.consec429 = 0; hs.consecFails = 0; hs.halfOpen = false;
    stats.ok++;
    emitHealth();
    job.resolve(data);
  } catch (err) {
    clearTimeout(timer);
    const is429 = err && err.status === 429;
    const isAbort = err && err.name === 'AbortError';
    if (!is429) {
      hs.consecFails++; hs.failures++;
      hs.lastStatus = 0;
      hs.lastError = isAbort ? '응답 시간 초과' : ((err && err.message) || '네트워크 오류');
    }
    const circuitOpen = hs.blockedUntil > Date.now();
    if (job.attempts <= job.retries && !circuitOpen) {
      const base = job.backoff * Math.pow(2, job.attempts - 1);
      const delay = Math.round(base + Math.random() * base * 0.5);
      hs.nextAllowedAt = Math.max(hs.nextAllowedAt, Date.now() + delay);
      queue.push(job); // 같은 deferred로 재대기 → 호출부는 하나의 Promise만 본다
    } else {
      stats.failed++;
      emitHealth();
      job.reject(err);
    }
  } finally {
    hs.active = Math.max(0, hs.active - 1);
    pump();
  }
}

/**
 * 중앙 스케줄러를 통한 JSON 요청.
 * 같은 URL이 이미 진행 중이면 같은 Promise를 돌려준다(in-flight 합치기).
 * @param {string} url
 * @param {{priority?:number, retries?:number, backoff?:number, timeout?:number, failFast?:boolean}} opts
 */
export function fetchScheduled(url, { priority = 1, retries = 1, backoff = 800, timeout = 12000, failFast = true } = {}) {
  if (inflight.has(url)) return inflight.get(url);
  const { host, rule } = ruleFor(url);
  const hs = stateOf(host, rule);
  const now = Date.now();
  if (failFast && hs.blockedUntil > now) {
    return Promise.reject(new HttpError(429, `${rule.label} 요청 한도로 잠시 중단(잠시 후 자동 재시도)`, 'CIRCUIT_OPEN'));
  }
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
  const job = { url, host, rule, priority, retries, backoff, timeout, attempts: 0, seq: ++seq, resolve, reject };
  queue.push(job);
  inflight.set(url, promise);
  const cleanup = () => { if (inflight.get(url) === promise) inflight.delete(url); };
  promise.then(cleanup, cleanup);
  pump();
  return promise;
}

// 기존 호출부 호환용(간격 제한은 호스트 정책이 담당)
export function setPoolLimit() { /* no-op: 호스트별 정책으로 대체 */ }

/* ==========================================================================
   2) 캐시 (localStorage + 메모리) — 실패 시 마지막 정상값을 stale로 돌려준다
   ========================================================================== */

const memory = new Map();

function cacheEntry(key) {
  const hit = memory.get(key);
  if (hit) return hit;
  try {
    const raw = localStorage.getItem('coin.cache.' + key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed.at !== 'number') return null;
    memory.set(key, parsed);
    return parsed;
  } catch (e) { return null; }
}
function cacheGet(key, ttl) {
  const e = cacheEntry(key);
  if (e && Date.now() - e.at < ttl) return e.value;
  return null;
}
function cacheGetStale(key, maxAge = 24 * 3600 * 1000) {
  const e = cacheEntry(key);
  if (e && Date.now() - e.at <= maxAge) return e.value;
  return null;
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

/* ==========================================================================
   3) 기준 거래소 설정
   ========================================================================== */

export const SOURCE_LABEL = { upbit: '업비트', bithumb: '빗썸' };
let preferredSource = 'auto'; // 'auto' = 빗썸 1순위 · 'upbit' · 'bithumb'
export function setPreferredSource(pref) {
  preferredSource = ['auto', 'upbit', 'bithumb'].includes(pref) ? pref : 'auto';
}
export function getPreferredSource() { return preferredSource; }
export function primaryDomestic() { return preferredSource === 'upbit' ? 'upbit' : 'bithumb'; }

/* ==========================================================================
   4) 마켓 목록
   ========================================================================== */

export async function getMarkets() {
  const cached = cacheGet('markets', 6 * 3600 * 1000);
  if (cached && cached.length) return cached;
  try {
    const list = await fetchScheduled(`${UPBIT}/v1/market/all?is_details=false`, { priority: 0, retries: 0, failFast: true });
    const krw = (Array.isArray(list) ? list : [])
      .filter((m) => m && typeof m.market === 'string' && m.market.startsWith('KRW-'))
      .map((m) => ({
        market: m.market,
        symbol: m.market.slice(4),
        korean: m.korean_name || FALLBACK_NAMES[m.market.slice(4)] || m.market.slice(4),
        english: m.english_name || m.market.slice(4)
      }));
    if (!krw.length) throw new Error('마켓 목록 없음');
    cacheSet('markets', krw);
    return krw;
  } catch (e) {
    const stale = cacheGetStale('markets', 30 * 24 * 3600 * 1000);
    if (stale && stale.length) return stale;
    // 최후: 빗썸 전체 시세의 심볼로 목록을 구성(한글 이름은 내장표 또는 심볼)
    try {
      const all = await getBithumbAll(9000);
      const rows = [...all.values()].map((r) => ({
        market: r.market, symbol: r.symbol,
        korean: FALLBACK_NAMES[r.symbol] || r.symbol,
        english: r.symbol
      }));
      if (rows.length) return rows;
    } catch (e2) { /* noop */ }
    return [];
  }
}

/* ==========================================================================
   5) 시세
   ========================================================================== */

function normalizeUpbitTicker(t, meta, extra) {
  const sym = String(t.market || '').slice(4);
  return {
    market: t.market,
    symbol: sym,
    price: Number(t.trade_price),
    changeRate: Number(t.signed_change_rate) * 100,
    changePrice: Number(t.signed_change_price),
    high: Number(t.high_price),
    low: Number(t.low_price),
    volume24h: Number(t.acc_trade_volume_24h),
    value24h: Number(t.acc_trade_price_24h),
    open24h: Number(t.opening_price),
    high52: Number(t.highest_52_week_price),
    low52: Number(t.lowest_52_week_price),
    time: Number(t.trade_timestamp) || Date.now(),
    fetchedAt: Date.now(),
    korean: meta ? meta.korean : (FALLBACK_NAMES[sym] || sym),
    english: meta ? meta.english : sym,
    source: 'upbit',
    ...(extra || {})
  };
}

function attachMeta(row, metaMap, market) {
  const sym = String(row.symbol || market.slice(4));
  const meta = metaMap && metaMap.get(market);
  return {
    ...row,
    market,
    symbol: sym,
    korean: meta ? meta.korean : (FALLBACK_NAMES[sym] || row.korean || sym),
    english: meta ? meta.english : (row.english || sym)
  };
}

function mapFromRows(rows) {
  const map = new Map(rows.map((r) => [r.symbol, r]));
  return map;
}

/* 빗썸 전체 원화 시세 (1회 호출로 전 종목) */
export async function getBithumbAll(ttl = 9000) {
  const cached = cacheGet('bithumb.all', ttl);
  if (cached) return mapFromRows(cached);
  try {
    const res = await fetchScheduled(`${BITHUMB}/public/ticker/ALL_KRW`, { priority: 0, retries: 2, backoff: 800 });
    if (!res || res.status !== '0000' || !res.data) throw new Error('빗썸 응답 형식 오류');
    const data = res.data;
    const date = Number(data.date) || Date.now();
    const fetchedAt = Date.now();
    const rows = [];
    Object.keys(data).forEach((sym) => {
      if (sym === 'date') return;
      const d = data[sym];
      if (!d || typeof d !== 'object') return;
      const price = Number(d.closing_price);
      if (!Number.isFinite(price) || price <= 0) return;
      const prevClose = Number(d.prev_closing_price);
      let rate = Number(d.fluctate_rate_24H ?? d.fluctate_rate);
      let diff = Number(d.fluctate_24H ?? d.fluctate);
      if (!Number.isFinite(rate) && Number.isFinite(prevClose) && prevClose > 0) {
        diff = price - prevClose;
        rate = (diff / prevClose) * 100;
      }
      if (!Number.isFinite(diff)) diff = null;
      rows.push({
        market: 'KRW-' + sym,
        symbol: sym,
        price,
        changeRate: Number.isFinite(rate) ? rate : null,
        changePrice: diff,
        high: Number.isFinite(Number(d.max_price)) ? Number(d.max_price) : null,
        low: Number.isFinite(Number(d.min_price)) ? Number(d.min_price) : null,
        open24h: Number.isFinite(Number(d.opening_price)) ? Number(d.opening_price) : null,
        volume24h: Number.isFinite(Number(d.units_traded_24H ?? d.units_traded)) ? Number(d.units_traded_24H ?? d.units_traded) : null,
        value24h: Number.isFinite(Number(d.acc_trade_value_24H ?? d.acc_trade_value)) ? Number(d.acc_trade_value_24H ?? d.acc_trade_value) : null,
        time: date,
        fetchedAt,
        source: 'bithumb'
      });
    });
    if (!rows.length) throw new Error('빗썸 시세 비어 있음');
    cacheSet('bithumb.all', rows);
    return mapFromRows(rows);
  } catch (e) {
    const stale = cacheGetStale('bithumb.all', 12 * 3600 * 1000);
    if (stale && stale.length) {
      const map = mapFromRows(stale);
      map.stale = true;
      return map;
    }
    return new Map();
  }
}

/**
 * 관심종목·알림·보유 종목 시세.
 * 기준 거래소(자동=빗썸)에 맞춰 1회 호출로 받고, 실패하면 다른 거래소/캐시로 대체한다.
 * @returns {Promise<Map>} map.source · map.fallback · map.stale 메타 포함
 */
export async function getTickers(markets, metaMap) {
  const unique = [...new Set(markets)].filter(Boolean);
  const out = new Map();
  if (!unique.length) return out;
  const pref = preferredSource;
  const fromBithumb = async (fallback) => {
    const all = await getBithumbAll(9000);
    const map = new Map();
    unique.forEach((m) => {
      const row = all.get(m.slice(4));
      if (row) map.set(m, { ...attachMeta(row, metaMap, m), ...(fallback ? { fallback: true, fallbackFrom: 'upbit' } : {}) });
    });
    map.source = 'bithumb'; map.fallback = !!fallback; map.stale = !!all.stale;
    return map;
  };
  const fromUpbit = async (fallback) => {
    const chunks = [];
    for (let i = 0; i < unique.length; i += 100) chunks.push(unique.slice(i, i + 100));
    const map = new Map();
    for (const ch of chunks) {
      try {
        const rows = await fetchScheduled(`${UPBIT}/v1/ticker?markets=${ch.join(',')}`, { priority: 0, retries: 0, failFast: true });
        (Array.isArray(rows) ? rows : []).forEach((t) => {
          map.set(t.market, normalizeUpbitTicker(t, metaMap && metaMap.get(t.market), fallback ? { fallback: true, fallbackFrom: 'bithumb' } : null));
        });
      } catch (e) { /* 다음 청크 */ }
    }
    map.source = 'upbit'; map.fallback = !!fallback; map.stale = false;
    return map;
  };

  if (pref !== 'upbit') {
    const b = await fromBithumb(false);
    if (b.size) return b;
    const u = await fromUpbit(true);
    return u;
  }
  // 업비트 우선
  const u = await fromUpbit(false);
  if (u.size) return u;
  return fromBithumb(true);
}

/** 기준 거래소의 반대 거래소 현재가(비교용, 선택 종목 1개) */
export async function getOtherTicker(symbol, baseSource) {
  if (baseSource === 'bithumb') {
    try {
      const rows = await fetchScheduled(`${UPBIT}/v1/ticker?markets=KRW-${symbol}`, { priority: 2, retries: 0, failFast: true });
      const t = Array.isArray(rows) ? rows[0] : null;
      if (t && Number(t.trade_price) > 0) return { price: Number(t.trade_price), changeRate: Number(t.signed_change_rate) * 100, source: 'upbit', at: Date.now() };
    } catch (e) { /* 한도·실패 → 없음 */ }
    return null;
  }
  try {
    const all = await getBithumbAll(9000);
    const row = all.get(symbol);
    if (row) return { price: row.price, changeRate: row.changeRate, source: 'bithumb', at: row.fetchedAt || Date.now() };
  } catch (e) { /* noop */ }
  return null;
}

/* 원화 전체 시세(상승/하락 · 거래대금 순위용) */
export async function getAllKrwTickers({ force = false } = {}) {
  const cached = cacheGet('domestic.all', 30000);
  if (cached && cached.rows && cached.rows.length && !force) {
    return tagRows(cached.rows, cached.source, cached.stale, cached.fallback);
  }
  const pref = preferredSource;
  const pack = (rows, source, stale = false, fallback = false) => {
    cacheSet('domestic.all', { rows, source, stale, fallback, at: Date.now() });
    return tagRows(rows, source, stale, fallback);
  };
  if (pref === 'upbit') {
    try {
      const rows = await fetchScheduled(`${UPBIT}/v1/ticker/all?quote_currencies=KRW`, { priority: 1, retries: 0, failFast: true });
      const list = (Array.isArray(rows) ? rows : []).map((t) => ({
        market: t.market, symbol: String(t.market || '').slice(4),
        price: Number(t.trade_price), changeRate: Number(t.signed_change_rate) * 100,
        value24h: Number(t.acc_trade_price_24h), volume24h: Number(t.acc_trade_volume_24h),
        time: Number(t.trade_timestamp) || Date.now(), source: 'upbit'
      })).filter((r) => r.symbol && Number.isFinite(r.price) && r.price > 0);
      if (list.length) return pack(list, 'upbit');
    } catch (e) { /* 빗썸으로 대체 */ }
  }
  const all = await getBithumbAll(9000);
  const list = [...all.values()].map((r) => ({
    market: r.market, symbol: r.symbol, price: r.price, changeRate: r.changeRate,
    value24h: r.value24h, volume24h: r.volume24h, time: r.time, source: 'bithumb'
  }));
  if (list.length) return pack(list, 'bithumb', !!all.stale, pref === 'upbit');
  try {
    const rows = await fetchScheduled(`${UPBIT}/v1/ticker/all?quote_currencies=KRW`, { priority: 1, retries: 0, failFast: true });
    const up = (Array.isArray(rows) ? rows : []).map((t) => ({
      market: t.market, symbol: String(t.market || '').slice(4), price: Number(t.trade_price),
      changeRate: Number(t.signed_change_rate) * 100, value24h: Number(t.acc_trade_price_24h),
      volume24h: Number(t.acc_trade_volume_24h), time: Number(t.trade_timestamp) || Date.now(), source: 'upbit'
    })).filter((r) => r.symbol && Number.isFinite(r.price) && r.price > 0);
    if (up.length) return pack(up, 'upbit', false, pref !== 'upbit');
  } catch (e) { /* noop */ }
  const stale = cacheGetStale('domestic.all', 24 * 3600 * 1000);
  if (stale && stale.rows && stale.rows.length) return tagRows(stale.rows, stale.source, true, stale.fallback);
  const empty = [];
  empty.source = 'none'; empty.stale = true;
  return empty;
}
function tagRows(rows, source, stale, fallback) {
  const arr = Array.isArray(rows) ? rows.slice() : [];
  arr.source = source; arr.stale = !!stale; arr.fallback = !!fallback;
  return arr;
}

/* 전체 시장 규모 (CoinGecko /global, 12분 캐시) */
export async function getGlobal() {
  const cached = cacheGet('global.market', 12 * 60 * 1000);
  if (cached) return cached;
  try {
    const res = await fetchScheduled(CG_GLOBAL_URL, { priority: 2, retries: 1, backoff: 2500 });
    const d = res && res.data;
    if (!d || !d.total_market_cap) throw new Error('전체 시장 데이터 없음');
    const value = {
      mcapUsd: Number(d.total_market_cap.usd),
      volumeUsd: Number(d.total_volume && d.total_volume.usd),
      mcapChange24h: Number(d.market_cap_change_percentage_24h_usd),
      btcDom: Number(d.market_cap_percentage && d.market_cap_percentage.btc),
      ethDom: Number(d.market_cap_percentage && d.market_cap_percentage.eth),
      updatedAt: Number(d.updated_at) * 1000 || Date.now(),
      at: Date.now(),
      source: 'coingecko'
    };
    cacheSet('global.market', value);
    return value;
  } catch (e) {
    // 대체: CoinPaprika 전체 시장(도미넌스·시총) — CoinGecko 한도(429) 시 지연 없이 채움
    try {
      const p = await fetchScheduled('https://api.coinpaprika.com/v1/global', { priority: 2, retries: 1, backoff: 2000 });
      const cap = Number(p && p.market_cap_usd);
      if (Number.isFinite(cap) && cap > 0) {
        const value = {
          mcapUsd: cap,
          volumeUsd: Number(p.volume_24h_usd) || null,
          mcapChange24h: null,
          btcDom: Number(p.bitcoin_dominance_percentage) || null,
          ethDom: null,
          updatedAt: null,
          at: Date.now(),
          source: 'coinpaprika',
          fallback: true
        };
        cacheSet('global.market', value);
        return value;
      }
    } catch (e2) { /* stale 캐시 확인 */ }
    const stale = cacheGetStale('global.market', 24 * 3600 * 1000);
    if (stale) return { ...stale, stale: true };
    throw e;
  }
}

/* ==========================================================================
   6) 캔들
   ========================================================================== */

const candleCache = new Map();
function candlesKey(market, tf) { return `candles.${market}.${tf}`; }

function upbitCandleToBar(c) {
  const utc = c.candle_date_time_utc ? Date.parse(c.candle_date_time_utc + 'Z') : Number(c.timestamp);
  return {
    t: Number.isFinite(utc) ? utc : Number(c.timestamp),
    o: Number(c.opening_price),
    h: Number(c.high_price),
    l: Number(c.low_price),
    c: Number(c.trade_price),
    v: Number(c.candle_acc_trade_volume)
  };
}

async function fetchUpbitCandles(market, tf) {
  const conf = TIMEFRAMES[tf];
  const url = `${UPBIT}/v1/candles/${conf.upbit}?market=${market}&count=200`;
  // 차트는 사용자가 보고 있는 1종목만 → 업비트 한도(10초 1회) 안에서 가장 먼저 보낸다
  const rows = await fetchScheduled(url, { priority: -1, retries: 0, failFast: true });
  const bars = (Array.isArray(rows) ? rows : []).map(upbitCandleToBar).filter((b) => b && Number.isFinite(b.t));
  bars.sort((a, b) => a.t - b.t);
  if (bars.length < 20) throw new Error('업비트 캔들 부족');
  return bars;
}

async function fetchBithumbRaw(symbol, interval) {
  const res = await fetchScheduled(`${BITHUMB}/public/candlestick/${symbol}_KRW/${interval}`, { priority: 1, retries: 1, backoff: 900 });
  const rows = (res && res.data) || [];
  const bars = rows
    .filter((r) => Array.isArray(r) && r.length >= 6)
    .map((r) => ({ t: Number(r[0]), o: Number(r[1]), c: Number(r[2]), h: Number(r[3]), l: Number(r[4]), v: Number(r[5]) }))
    .filter((b) => Number.isFinite(b.t) && b.c > 0)
    .sort((a, b) => a.t - b.t);
  if (!bars.length) throw new Error('빗썸 캔들 없음');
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

async function fetchBithumbCandlesAgg(market, tf) {
  const conf = TIMEFRAMES[tf];
  // getBithumbCandles 캐시를 공유해 차트·멀티타임프레임·스캐너가 같은 캔들을 다시 요청하지 않게 한다
  const raw = await getBithumbCandles(market.slice(4), conf.bithumb, conf.ttl);
  const agg = aggregate(raw, conf.agg);
  if (agg.length < 20) throw new Error('빗썸 캔들 부족');
  return agg;
}

const bithumbCandleCache = new Map();

/** 빗썸 캔들(200봉). 스캐너 지표·멀티 타임프레임 전용. 실패 시 마지막 정상값. */
export async function getBithumbCandles(symbol, interval, ttl = 180000) {
  const key = `bithumb.candles.${symbol}.${interval}`;
  const hit = bithumbCandleCache.get(key);
  if (hit && Date.now() - hit.at < ttl) return hit.bars;
  const stored = cacheGet(key, ttl);
  if (stored && stored.length) {
    bithumbCandleCache.set(key, { at: Date.now(), bars: stored });
    return stored;
  }
  try {
    const bars = await fetchBithumbRaw(symbol, interval);
    bithumbCandleCache.set(key, { at: Date.now(), bars });
    cacheSet(key, bars);
    return bars;
  } catch (e) {
    const stale = cacheGetStale(key, 24 * 3600 * 1000);
    if (stale && stale.length) return stale;
    throw e;
  }
}

/**
 * 캔들 조회. 기준 거래소(자동=빗썸) 우선 → 실패 시 다른 거래소(대체) → 실패 시 마지막 캐시(지연).
 * @returns {Promise<{bars:Array, source:'upbit'|'bithumb', at:number, fallback?:boolean, stale?:boolean}>}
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

  const pref = preferredSource;
  const primary = pref === 'upbit' ? 'upbit' : 'bithumb';
  let res = null;
  if (primary === 'upbit') {
    try {
      const bars = await fetchUpbitCandles(market, tf);
      res = { bars, source: 'upbit', at: Date.now() };
    } catch (e) { /* 빗썸 대체 */ }
    if (!res) {
      try {
        const bars = await fetchBithumbCandlesAgg(market, tf);
        res = { bars, source: 'bithumb', fallback: true, at: Date.now() };
      } catch (e) { /* 실패 처리로 */ }
    }
  } else {
    try {
      const bars = await fetchBithumbCandlesAgg(market, tf);
      res = { bars, source: 'bithumb', at: Date.now() };
    } catch (e) { /* 업비트 대체 */ }
    if (!res) {
      try {
        const bars = await fetchUpbitCandles(market, tf);
        res = { bars, source: 'upbit', fallback: true, at: Date.now() };
      } catch (e) { /* 실패 처리로 */ }
    }
  }

  if (!res) {
    const stale = hit || (cacheEntry(key) ? { ...cacheEntry(key).value, at: cacheEntry(key).at } : null);
    if (stale && stale.bars && stale.bars.length) {
      const out = { ...stale, stale: true };
      candleCache.set(key, out);
      return out;
    }
    throw new Error('캔들을 불러오지 못했습니다');
  }

  candleCache.set(key, res);
  cacheSet(key, res);
  return res;
}

export function getCachedCandles(market, tf) {
  const hit = candleCache.get(candlesKey(market, tf));
  return hit || null;
}

/* ==========================================================================
   7) 환율 · 공포탐욕 · 해외 USD 가격
   ========================================================================== */

export async function getFx() {
  const cached = cacheGet('fx.usdkrw', 60 * 60 * 1000);
  if (cached) return cached;
  try {
    const res = await fetchScheduled(FX_URL, { priority: 1, retries: 1, backoff: 1500 });
    const rate = res && res.rates ? Number(res.rates.KRW) : 0;
    if (Number.isFinite(rate) && rate > 0) {
      const value = { rate, at: Date.now(), source: 'open.er-api', updatedAt: Number(res.time_last_update_unix) * 1000 || null };
      cacheSet('fx.usdkrw', value);
      return value;
    }
  } catch (e) { /* 업비트 USDT로 대체 */ }
  try {
    const rows = await fetchScheduled(`${UPBIT}/v1/ticker?markets=KRW-USDT`, { priority: 2, retries: 0, failFast: true });
    const rate = rows && rows[0] ? Number(rows[0].trade_price) : 0;
    if (rate > 0) {
      const value = { rate, at: Date.now(), source: 'upbit-usdt', updatedAt: null };
      cacheSet('fx.usdkrw', value);
      return value;
    }
  } catch (e) { /* noop */ }
  const stale = cacheGetStale('fx.usdkrw', 7 * 24 * 3600 * 1000);
  if (stale) return { ...stale, stale: true };
  return { rate: 0, at: 0, source: 'none', stale: true };
}

export async function getFearGreed() {
  const cached = cacheGet('fng', 30 * 60 * 1000);
  if (cached) return cached;
  try {
    const res = await fetchScheduled(FNG_URL, { priority: 2, retries: 1, backoff: 2000 });
    const rows = (res && res.data ? res.data : []).map((d) => ({
      value: Number(d.value),
      label: d.value_classification,
      t: Number(d.timestamp) * 1000
    }));
    if (!rows.length) throw new Error('심리 지수를 불러오지 못했습니다');
    const value = { now: rows[0], history: rows.slice(0, 30).reverse(), at: Date.now(), source: 'alternative.me' };
    cacheSet('fng', value);
    return value;
  } catch (e) {
    const stale = cacheGetStale('fng', 24 * 3600 * 1000);
    if (stale) return { ...stale, stale: true };
    throw e;
  }
}

/** 해외 USD 가격: CoinGecko 일괄 → Coinbase 개별 → 업비트 USDT(최후, USDT 기준으로 표시) */
export async function getUsdPrices(symbols) {
  const cached = cacheGet('usd.prices', 60 * 1000);
  const out = new Map();
  if (cached && Array.isArray(cached)) cached.forEach(([k, v]) => out.set(k, v));

  const missing = symbols.filter((s) => !out.has(s));
  if (missing.length) {
    const ids = missing.map((s) => COINGECKO_IDS[s]).filter(Boolean);
    if (ids.length) {
      try {
        const res = await fetchScheduled(`${CG_URL}?ids=${ids.join(',')}&vs_currencies=usd`, { priority: 1, retries: 1, backoff: 1800 });
        const at = Date.now();
        missing.forEach((s) => {
          const id = COINGECKO_IDS[s];
          if (id && res && res[id] && Number(res[id].usd) > 0) out.set(s, { usd: Number(res[id].usd), source: 'coingecko', at });
        });
      } catch (e) { /* Coinbase 다음 소스 */ }
    }
    const still = missing.filter((s) => !out.has(s)).slice(0, 15);
    for (const sym of still) {
      try {
        const res = await fetchScheduled(`${COINBASE}/products/${sym}-USD/ticker`, { priority: 1, retries: 0, failFast: true });
        const price = Number(res && res.price);
        if (Number.isFinite(price) && price > 0) out.set(sym, { usd: price, source: 'coinbase', at: Date.now() });
      } catch (e) { /* 다음 소스 */ }
    }
    const last = missing.filter((s) => !out.has(s));
    if (last.length) {
      const markets = last.map((s) => 'USDT-' + s);
      try {
        const rows = await fetchScheduled(`${UPBIT}/v1/ticker?markets=${markets.join(',')}`, { priority: 2, retries: 0, failFast: true });
        const at = Date.now();
        (Array.isArray(rows) ? rows : []).forEach((r) => {
          const sym = String(r.market).slice(5);
          if (Number(r.trade_price) > 0) out.set(sym, { usd: Number(r.trade_price), source: 'upbit-usdt', at });
        });
      } catch (e) { /* noop */ }
    }
  }

  if (out.size) cacheSet('usd.prices', [...out.entries()]);
  return out;
}

/* ==========================================================================
   8) OKX 선물 · 청산 (화면에 보일 때만 호출)
   ========================================================================== */

export async function getOkxInstrument(uly) {
  const key = `okx.inst.${uly}`;
  const cached = cacheGet(key, 24 * 3600 * 1000);
  if (cached) return cached;
  const res = await fetchScheduled(`${OKX}/api/v5/public/instruments?instType=SWAP&uly=${uly}-USD`, { priority: 2, retries: 1, backoff: 800 });
  const it = res && res.data ? res.data[0] : null;
  if (!it) throw new Error('계약 정보 없음');
  const value = { instId: it.instId, ctVal: Number(it.ctVal), ctValCcy: it.ctValCcy, ctType: it.ctType, at: Date.now() };
  if (!Number.isFinite(value.ctVal) || value.ctVal <= 0) throw new Error('ctVal 없음');
  cacheSet(key, value);
  return value;
}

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
    try {
      const res = await fetchScheduled(`${OKX}/api/v5/public/liquidation-orders?instType=SWAP&state=filled&uly=${coin}-USD&limit=100`, { priority: 2, retries: 1, backoff: 800 });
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
    } catch (e) { /* 개별 코인 실패는 건너뜀 */ }
  }
  if (!ok) throw new Error('청산 데이터 없음');
  rows.sort((a, b) => b.t - a.t);
  const value = { rows, coins: coins.slice(), at: Date.now(), source: 'okx' };
  cacheSet('okx.liq', value);
  return value;
}

export async function getOkxFutures(symbol) {
  const instId = `${symbol}-USDT-SWAP`;
  const cached = cacheGet('okx.fut.' + symbol, 45 * 1000);
  if (cached) return cached;
  const out = { instId, fundingRate: null, fundingTime: null, nextFundingTime: null, oiUsd: null, premium: null, at: Date.now(), source: 'okx' };
  try {
    const res = await fetchScheduled(`${OKX}/api/v5/public/funding-rate?instId=${instId}`, { priority: 2, retries: 1, backoff: 800 });
    const r = res && res.data ? res.data[0] : null;
    if (r) {
      out.fundingRate = Number(r.fundingRate);
      out.fundingTime = Number(r.nextFundingTime || r.fundingTime) || null;
      out.nextFundingTime = Number(r.nextFundingTime || r.fundingTime) || null;
      out.premium = Number(r.premium);
    }
  } catch (e) { /* noop */ }
  try {
    const res = await fetchScheduled(`${OKX}/api/v5/public/open-interest?instType=SWAP&instId=${instId}`, { priority: 2, retries: 1, backoff: 800 });
    const r = res && res.data ? res.data[0] : null;
    if (r) out.oiUsd = Number(r.oiUsd);
  } catch (e) { /* noop */ }
  if (out.fundingRate !== null || out.oiUsd !== null) cacheSet('okx.fut.' + symbol, out);
  return out;
}

/* ==========================================================================
   9) 상태 (기존 호출부 호환 + 디버그)
   ========================================================================== */

export const apiState = {
  lastTick: 0,
  degraded: new Set(),
  note(source) { if (source && source !== 'upbit') this.degraded.add(source); }
};

if (typeof window !== 'undefined') {
  window.__coinApi = { getHealth: getApiHealth, getStats: getApiStats, hostRules: HOST_RULES };
}
