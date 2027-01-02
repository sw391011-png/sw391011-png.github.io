/* ==========================================================================
   app.js — 코인 터미널 UI (2026-12-24 P0 개편)
   · 정직한 4단계 상태(정상·지연·대체·오프라인) + 모듈별 출처·기준 시각
   · 기준 거래소(자동=빗썸 우선) 통일 · 김프 계산 근거 표시
   · 모바일 4탭 실제 화면 전환(시장·차트·지표·매매) · 접기 · 지연 로딩
   ========================================================================== */

import {
  getMarkets, getTickers, getCandles, getFx, getFearGreed, getUsdPrices,
  getBithumbCandles, getBithumbAll, getAllKrwTickers, getGlobal, pruneCache, aggregate,
  getOkxFutures, getOkxLiquidations, setPreferredSource, getPreferredSource, primaryDomestic,
  getOtherTicker, subscribeApiHealth, getApiHealth, getApiStats, fetchScheduled
} from './js/api.js?v=1.0.45';
import {
  rsi, macd, bollinger, atr, trendOf, volumeRatio, percentile, classifyVolume,
  stochRsi, pivotLevels, rangePosition
} from './js/indicators.js?v=1.0.45';
import { TerminalChart } from './js/chart.js?v=1.0.45';
import { ProTerminalChart } from './js/funnest-chart.js?v=1.0.45';
import { BTC_HOLDERS, HOLDER_CATS, BTC_SUPPLY_CAP } from './js/holders.js?v=1.0.45';
import { TradeDesk } from './js/trade.js?v=1.0.46';

/* ---------- 상수 ---------- */
const BASE_COINS = ['BTC', 'ETH', 'XRP', 'DOGE', 'XLM', 'A', 'SOL'];
const EXTRA_COINS = ['ADA', 'SUI', 'AVAX', 'TRX', 'LINK'];
const TF_LABEL = { '15m': '15분봉', '1h': '1시간봉', '4h': '4시간봉', '1d': '일봉', '1w': '주봉' };
const STORE = { watch: 'coin.watch', favs: 'coin.favs', settings: 'coin.settings', mview: 'coin.mobileView', source: 'coin.sourcePref' };
const MVIEWS = ['market', 'chart', 'analysis', 'trade'];
const STATE_LABEL = { ok: '정상', stale: '지연', fallback: '대체', offline: '오프라인', idle: '대기', connecting: '연결 중' };

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

/* ---------- 상태 ---------- */
const state = {
  watch: [...BASE_COINS, ...EXTRA_COINS],
  favs: new Set(BASE_COINS),
  selected: 'BTC',
  tf: '1h',
  scannerTf: '1d',
  filter: 'all',
  sort: null,
  filterText: '',
  markets: [],
  marketMap: new Map(),
  tickers: new Map(),
  metrics: new Map(),
  fng: null,
  fx: null,
  usd: new Map(),
  global: null,
  breadth: null,
  allMarkets: null,
  bithumb: null,
  radarView: 'all',
  radarAt: 0,
  marketSource: 'bithumb',
  marketRetried: false,
  futures: null,
  liquidations: null,
  lastFutAt: 0,
  lastMarketAt: 0,
  lastCompareAt: 0,
  lastMetricsRefresh: 0,
  lastOtherRefresh: 0,
  autoInt: 10,
  theme: 'dark',
  updown: 'kr',
  sourcePref: 'auto',
  timer: null,
  badgeTimer: null,
  chartBars: [],
  chartBusy: false,
  chartSource: 'bithumb',
  chartAt: 0,
  chartFallback: false,
  chartStale: false,
  lastTickAt: 0,
  tickerSnapshot: false, tickerSnapshotAt: 0, tickerMixed: false, tickerOfflineSnapshot: false, alertTickers: new Map(),
  tickerSource: 'bithumb',
  tickerFallback: false,
  tickerStale: false,
  liveKind: 'connecting',
  failures: 0,
  holderCat: 'all',
  holderAll: false,
  holderOpen: new Set(),
  mview: 'market',
  scannerVisible: false,
  metricsRunning: false,
  futuresVisible: false,
  futuresLoaded: false,
  futuresAt: 0,
  otherTicker: null,
  otherTickerFor: null,
  otherTickerBusy: false,
  otherTickerTimer: null,
  health: {},
  tabLeader: true,
  booted: false
};

/* ---------- 저장 ---------- */
function loadStore() {
  try {
    const w = JSON.parse(localStorage.getItem(STORE.watch) || 'null');
    if (Array.isArray(w) && w.length) state.watch = w.filter((s) => typeof s === 'string').slice(0, 60);
    const f = JSON.parse(localStorage.getItem(STORE.favs) || 'null');
    if (Array.isArray(f)) state.favs = new Set(f);
    const s = JSON.parse(localStorage.getItem(STORE.settings) || 'null');
    if (s && typeof s === 'object') {
      if (['dark', 'light'].includes(s.theme)) state.theme = s.theme;
      if (['kr', 'global'].includes(s.updown)) state.updown = s.updown;
      if ([0, 10, 15, 30].includes(s.autoInt)) state.autoInt = s.autoInt;
    }
    const sp = localStorage.getItem(STORE.source);
    if (['auto', 'upbit', 'bithumb'].includes(sp)) state.sourcePref = sp;
    const mv = localStorage.getItem(STORE.mview);
    if (MVIEWS.includes(mv)) state.mview = mv;
  } catch (e) { /* noop */ }
}

function saveWatch() {
  try { localStorage.setItem(STORE.watch, JSON.stringify(state.watch)); } catch (e) { /* noop */ }
}
function saveFavs() {
  try { localStorage.setItem(STORE.favs, JSON.stringify([...state.favs])); } catch (e) { /* noop */ }
}
function saveSettings() {
  try {
    localStorage.setItem(STORE.settings, JSON.stringify({ theme: state.theme, updown: state.updown, autoInt: state.autoInt }));
    localStorage.setItem(STORE.source, state.sourcePref);
  } catch (e) { /* noop */ }
}
function saveMobileView() {
  try { localStorage.setItem(STORE.mview, state.mview); } catch (e) { /* noop */ }
}

/* ---------- 포맷 ---------- */
function fmtPrice(v) {
  if (!Number.isFinite(v)) return '—';
  const a = Math.abs(v);
  let d = 0;
  if (a < 1) d = 4; else if (a < 10) d = 3; else if (a < 100) d = 2; else if (a < 1000) d = 1;
  return new Intl.NumberFormat('ko-KR', { maximumFractionDigits: d }).format(v);
}
function fmtPct(v, digits = 2) {
  if (!Number.isFinite(v)) return '—';
  return `${v > 0 ? '+' : ''}${v.toFixed(digits)}%`;
}
function fmtValue(v) {
  if (!Number.isFinite(v)) return '—';
  if (v >= 1e12) return (v / 1e12).toFixed(2) + '조';
  if (v >= 1e8) return Math.round(v / 1e8).toLocaleString('ko-KR') + '억';
  if (v >= 1e4) return Math.round(v / 1e4).toLocaleString('ko-KR') + '만';
  return Math.round(v).toLocaleString('ko-KR');
}
function fmtCompact(v) {
  if (!Number.isFinite(v)) return '—';
  const a = Math.abs(v);
  if (a >= 1e8) return (v / 1e8).toFixed(2) + '억';
  if (a >= 1e4) return (v / 1e4).toFixed(1) + '만';
  if (a >= 100) return v.toFixed(0);
  if (a >= 1) return v.toFixed(2);
  return v.toFixed(4);
}
function fmtTime(date = new Date()) {
  return new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).format(date);
}
function fmtStamp(ts) {
  if (!ts) return '—';
  return fmtTime(new Date(ts));
}
function classOf(v) { return v > 0 ? 'up' : v < 0 ? 'down' : 'flat'; }
function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function pctClass(v) { return v > 0 ? 'up' : v < 0 ? 'down' : 'flat'; }
function sourceName(src) { return src === 'upbit' ? '업비트' : src === 'bithumb' ? '빗썸' : src === 'coingecko' ? 'CoinGecko' : src === 'coinpaprika' ? 'CoinPaprika' : src === 'coinbase' ? 'Coinbase' : src === 'okx' ? 'OKX' : src === 'open.er-api' ? 'open.er-api' : src === 'upbit-usdt' ? '업비트 USDT' : src === 'alternative.me' ? 'Alternative.me' : (src || '—'); }
function usdSourceLabel(src) { return src === 'coingecko' ? 'CoinGecko' : src === 'coinbase' ? 'Coinbase' : src === 'upbit-usdt' ? '업비트 USDT' : (src || '—'); }
function fxSourceLabel(src) { return src === 'open.er-api' ? 'open.er-api(달러/원)' : src === 'upbit-usdt' ? '업비트 KRW-USDT' : (src || '—'); }
function isMobile() { return window.matchMedia('(max-width: 899px)').matches; }

function coinName(sym) {
  const m = state.marketMap.get('KRW-' + sym);
  return m ? m.korean : (state.tickers.get('KRW-' + sym)?.korean || sym);
}
function coinEnglish(sym) {
  const m = state.marketMap.get('KRW-' + sym);
  return m ? m.english : (state.tickers.get('KRW-' + sym)?.english || '');
}
function nameHtml(sym) { return esc(coinName(sym)); }
function englishHtml(sym) { return esc(coinEnglish(sym)); }

function sparkColor(sym) {
  const m = state.metrics.get(sym);
  if (!m || !m.spark || m.spark.length < 2) return null;
  const rising = m.spark[m.spark.length - 1] >= m.spark[0];
  return getComputedStyle(document.documentElement).getPropertyValue(rising ? '--up' : '--down').trim() || '#6b9bff';
}

function drawSpark(cv) {
  const sym = cv.dataset.spark;
  const m = state.metrics.get(sym);
  if (!m || !m.spark || m.spark.length < 3) return;
  const color = sparkColor(sym);
  if (!color) return;
  TerminalChart.sparkline(cv, m.spark, color, null);
}
function tickerOf(sym) { return state.tickers.get('KRW-' + sym) || null; }
function snapshotStamp(at) {
  if (!at) return '—';
  const parts=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(at));
  return parts+' KST';
}
function quoteBasis() {
  if (state.tickerSnapshot) return `${state.tickerOfflineSnapshot?'오프라인 스냅샷':state.tickerStale?'지연 스냅샷':'스냅샷'}${state.tickerMixed?' + 직접 API':''} · 업데이트 ${snapshotStamp(state.tickerSnapshotAt)} (10분 수집, 지연 가능)`;
  return `${state.tickerStale?'지연(캐시)':'실시간 API'} · ${sourceName(state.tickerSource)}${state.tickerFallback?'(대체)':''} · ${snapshotStamp(state.lastTickAt)}`;
}
window.CryptoExistingPrice = function(sym){
  const t=tickerOf(sym);
  if(!t || !Number.isFinite(t.price) || t.price<=0 || !t.fetchedAt || t.offline || t.stale) return null;
  const limit=t.snapshot?20*60000:120000;
  if(Date.now()-t.fetchedAt>limit)return null;
  return {price:t.price,source:t.source,updated_at:new Date(t.fetchedAt).toISOString(),snapshot:!!t.snapshot,label:sourceName(t.source)+(t.snapshot?' 스냅샷':' 직접 API')};
};
window.CryptoFetchScheduled = (url) => fetchScheduled(url,{priority:1,retries:0,timeout:8000,failFast:true});
window.CryptoOpenChart = function(sym){
  if(typeof sym==='string'&&/^[A-Z0-9]{1,12}$/.test(sym)) selectCoin(sym,{scroll:true,gotoChart:true});
};
window.addEventListener('crypto:metrics', (event)=>{
  const f=event.detail?.fng;
  if(f) state.fng={now:{value:f.current,label:f.classification},history:f.history.map(x=>({value:x.value,t:x.timestamp,label:x.classification||f.classification})),at:f.observedAt,stale:false};
  else state.fng=null;
});
window.addEventListener('crypto:portfolio-change',()=>{if(state.booted)refreshTickers();});


/** 24h 등락률: 거래소 시세 우선, 없으면 같은 거래소(빗썸) 시간봉에서 계산한 값 */
function changeOf(sym) {
  const t = tickerOf(sym);
  if (t && Number.isFinite(t.changeRate)) return t.changeRate;
  const m = state.metrics.get(sym);
  if (m && Number.isFinite(m.change24h)) return m.change24h;
  return null;
}

/* ---------- 김치프리미엄 (근거·시간차 가드 포함) ---------- */
function kimchiOf(sym) {
  const t = tickerOf(sym);
  const usd = state.usd.get(sym);
  const fx = state.fx;
  if (!t || !usd || !fx || !fx.rate) return null;
  const usdAt = usd.at || 0;
  const fxAt = fx.at || 0;
  const tickAt = t.fetchedAt || state.lastTickAt || t.time || 0;
  const now = Date.now();
  const converted = usd.usd * fx.rate;
  if (!converted) return null;
  let staleReason = '';
  if (!usdAt || now - usdAt > 5 * 60 * 1000) staleReason = '해외 가격 5분 경과';
  else if (!fxAt || now - fxAt > 24 * 3600 * 1000) staleReason = '환율 24시간 경과';
  else if (!tickAt || now - tickAt > 120000) staleReason = '국내 시세 2분 경과';
  const pct = ((t.price / converted) - 1) * 100;
  const method = (usd.source === 'upbit-usdt' || fx.source === 'upbit-usdt') ? 'USDT' : 'USD';
  return { pct, usd: usd.usd, usdSource: usd.source, usdAt, rate: fx.rate, fxSource: fx.source, fxAt, tickAt, stale: !!staleReason, staleReason, method, price: t.price, priceSource: t.source };
}

function kimchiDetailText(k) {
  if (!k) return '김치프리미엄을 계산할 해외 가격·환율이 아직 없습니다.';
  const usdTxt = `${usdSourceLabel(k.usdSource)} ${k.method} $${fmtPrice(k.usd)}`;
  return `${sourceName(k.priceSource)} ${fmtPrice(k.price)}원 ÷ (${usdTxt} × ${fxSourceLabel(k.fxSource)} ${fmtPrice(k.rate)}원) − 1 = ${fmtPct(k.pct)}${k.stale ? ` · 지연(${k.staleReason})` : ''} · 해외 ${fmtStamp(k.usdAt)} · 환율 ${fmtStamp(k.fxAt)} · 시세 ${fmtStamp(k.tickAt)}`;
}

function renderKimchiBasis() {
  const el = $('#kimchiBasis');
  if (!el) return;
  const k = kimchiOf(state.selected);
  if (!k) {
    el.innerHTML = '<b>김프 계산 근거</b> — 해외 USD 가격·환율을 불러오면 이 자리에 계산식과 기준 시각이 표시됩니다.';
    el.dataset.state = 'idle';
    return;
  }
  if (k.stale) {
    el.dataset.state = 'stale';
    el.innerHTML = `<b>김프 지연</b> — ${esc(k.staleReason)} · 해외 ${fmtStamp(k.usdAt)} · 환율 ${fmtStamp(k.fxAt)} · 시세 ${fmtStamp(k.tickAt)} · 숫자를 표시하지 않습니다`;
    return;
  }
  el.dataset.state = k.method === 'USDT' ? 'fallback' : 'ok';
  el.innerHTML = `<b>김프 계산 근거</b> (${k.method} 기준) = (${esc(sourceName(k.priceSource))} ${fmtPrice(k.price)}원 ÷ (${esc(usdSourceLabel(k.usdSource))} ${k.method} $${fmtPrice(k.usd)} × ${esc(fxSourceLabel(k.fxSource))} ${fmtPrice(k.rate)}원) − 1) × 100 = <b class="${classOf(k.pct)}">${fmtPct(k.pct)}</b> · 해외 ${fmtStamp(k.usdAt)} · 환율 ${fmtStamp(k.fxAt)} · 시세 ${fmtStamp(k.tickAt)} · 참고용(수수료·전송 비용 미반영) · 투자 판단 아님`;
}

/* ---------- 데이터 상태 배지 ---------- */
function setLive(kind, detail) {
  state.liveKind = kind;
  const el = $('#liveState');
  if (!el) return;
  const src = state.tickerSource ? sourceName(state.tickerSource) : '';
  let text = STATE_LABEL[kind] || kind;
  if (state.tickerSnapshot && kind !== 'connecting') text = state.tickerOfflineSnapshot || kind === 'offline' ? '오프라인 스냅샷' : state.tickerStale ? '지연 스냅샷' : '스냅샷';
  else if (kind === 'ok' && src) text = `정상·${src}`;
  else if (kind === 'fallback' && src) text = `대체·${src}`;
  else if (kind === 'stale' && src) text = `지연·${src}`;
  else if (kind === 'offline') text = '오프라인';
  el.dataset.state = kind;
  $('#liveText').textContent = text;
  el.title = detail || liveDetailText();
  el.setAttribute('aria-label', `데이터 상태 ${text.replace('·', ' ')}. 눌러서 모듈별 출처와 기준 시각 보기`);
}

function liveDetailText() {
  const kind = state.liveKind;
  const src = sourceName(state.tickerSource);
  const at = fmtStamp(state.lastTickAt);
  if (state.tickerSnapshot) return quoteBasis()+' · 스냅샷은 현재 체결가가 아니며 실시간 알림 판단에 사용하지 않습니다.';
  if (kind === 'ok') return `${src} 시세 ${at} 기준 · 자동 갱신 ${state.autoInt}초`;
  if (kind === 'stale') return `마지막 시세 갱신 ${at} · 지연 표시 중`;
  if (kind === 'fallback') return `업비트 요청 한도로 ${src} 시세로 대체 · ${at} 기준`;
  if (kind === 'offline') return '네트워크 연결 없음 · 마지막 정상 데이터를 표시 중';
  return '데이터를 불러오는 중입니다';
}

function refreshLiveBadge() {
  if (!navigator.onLine) { setLive('offline'); return; }
  if (!state.lastTickAt) { if (state.liveKind !== 'connecting') setLive('connecting'); return; }
  const age = Date.now() - state.lastTickAt;
  if (state.tickerSnapshot) { if(state.tickerOfflineSnapshot||state.tickerStale||Date.now()-state.tickerSnapshotAt>20*60000)setLive('stale',quoteBasis()); else setLive('fallback',quoteBasis()); return; }
  if (state.tickerFallback) { setLive('fallback'); return; }
  if (state.tickerStale || age > 45000) {
    if (state.tickerSource === 'bithumb' && age <= 45000) setLive('ok');
    else setLive('stale');
    return;
  }
  setLive('ok');
}

/* ---------- 테마 ---------- */
function applyTheme() {
  document.documentElement.dataset.theme = state.theme;
  document.documentElement.dataset.updown = state.updown;
  const themeBtn = $('#themeBtn');
  themeBtn.innerHTML = `<svg width="18" height="18"><use href="#i-${state.theme === 'dark' ? 'sun' : 'moon'}"/></svg>`;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', state.theme === 'dark' ? '#0b0f16' : '#f4f6fa');
  $$('#themeSeg button').forEach((b) => b.classList.toggle('active', b.dataset.themeOpt === state.theme));
  $$('#updownSeg button').forEach((b) => b.classList.toggle('active', b.dataset.updownOpt === state.updown));
  $$('#intervalSeg button').forEach((b) => b.classList.toggle('active', Number(b.dataset.int) === state.autoInt));
  $$('#sourceSeg button').forEach((b) => b.classList.toggle('active', b.dataset.sourceOpt === state.sourcePref));
  if (chart) chart.refreshColors();
}

/* ---------- 차트 ---------- */
let chart = null;
let trade = null;

function initChart() {
  chart = new ProTerminalChart($('#chart'), { tooltip: $('#chartTip'), onHover: renderLegend });
  chart.observeResize();
}

/* 매매 도구(알림·계산기·호가·보유) — 앱 상태를 읽기 전용으로 넘긴다 */
function initTrade() {
  trade = new TradeDesk({
    getSelected: () => state.selected,
    priceOf: (sym) => { const t = tickerOf(sym); return t && Number.isFinite(t.price) ? t.price : null; },
    alertPriceOf: (sym) => { const t=state.alertTickers.get('KRW-'+sym); return t&&!t.snapshot&&!t.stale&&t.fetchedAt&&Date.now()-t.fetchedAt<=45000&&Number.isFinite(t.price)?t.price:null; },
    nameOf: (sym) => coinName(sym),
    bars: () => state.chartBars,
    setGuides: (guides) => chart.setGuides(guides),
    getTickInfo: () => {
      const active=trade?.alerts?.filter(a=>!a.firedAt)||[];
      const times=active.map(a=>{const t=state.alertTickers.get('KRW-'+a.sym);return t&&!t.stale&&t.fetchedAt&&Date.now()-t.fetchedAt<=45000?t.fetchedAt:0});
      return {lastTickAt:times.length&&times.every(Boolean)?Math.min(...times):0,intervalSec:state.autoInt||10};
    }
  });
  trade.init();
}

function renderLegend() {
  if (!chart || !chart.series) return;
  const s = chart.series;
  const i = chart.hover && chart.hover.index !== null ? chart.hover.index : chart.bars.length - 1;
  const pick = (arr) => (arr && arr[i] !== null && arr[i] !== undefined ? fmtPrice(arr[i]) : '—');
  const set = (cls, val) => {
    const el = $(`.chart-legend .${cls} b`);
    if (el) el.textContent = val;
  };
  set('ma5', pick(s.ma5));
  set('ma20', pick(s.ma20));
  set('ma60', pick(s.ma60));
  set('ma120', pick(s.ma120));
  set('bb', pick(s.bb.percentB) !== '—' ? (s.bb.percentB[i] * 100).toFixed(0) + '%B' : '—');
  set('rsi', pick(s.rsi));
  set('macd', pick(s.macd.hist));
}

/* ---------- 차트 로드 ---------- */
let chartLoadSequence = 0;
let chartLoadKey = null;

function chartErrorText(err) {
  if (!navigator.onLine) return '인터넷 연결이 끊겨 있습니다. 연결 후 다시 시도해 주세요.';
  if (err && (err.status === 429 || err.code === 'RATE_LIMIT' || err.code === 'CIRCUIT_OPEN')) {
    return '거래소 요청 한도로 잠시 지연되고 있습니다. 자동으로 다시 시도합니다.';
  }
  return '거래소 응답이 없습니다. 잠시 후 다시 시도해 주세요.';
}

function renderChartError(err) {
  const stateEl = $('#chartState');
  if (!stateEl) return;
  stateEl.hidden = false;
  stateEl.classList.add('error');
  stateEl.innerHTML = `<div class="state-card"><b>차트 데이터를 불러오지 못했습니다</b><span>${esc(chartErrorText(err))}</span><button type="button" class="mini-btn" data-retry="chart">다시 시도</button></div>`;
}

async function loadChart({ force = false, silent = false } = {}) {
  const sym = state.selected;
  const market = 'KRW-' + sym;
  const tf = state.tf;
  const key = `${sym}|${tf}`;
  if (state.chartBusy && chartLoadKey === key && !force) return;
  const requestId = ++chartLoadSequence;
  chartLoadKey = key;
  state.chartBusy = true;
  const stateEl = $('#chartState');
  if (!silent) {
    stateEl.hidden = false;
    stateEl.classList.remove('error');
    stateEl.textContent = '차트를 불러오는 중입니다…';
  }
  try {
    const res = await getCandles(market, tf, { force });
    if (requestId !== chartLoadSequence || state.selected !== sym || state.tf !== tf) return;
    state.chartBars = res.bars;
    state.chartSource = res.source;
    state.chartAt = res.at || Date.now();
    state.chartFallback = !!res.fallback;
    state.chartStale = !!res.stale;
    chart.setTimeframe(tf);
    chart.setData(res.bars, { tf, symbol: sym });
    stateEl.hidden = true;
    stateEl.classList.remove('error');
    stateEl.textContent = '';
    const srcEl = $('#chartSource');
    if (srcEl) {
      srcEl.hidden = false;
      const when = fmtStamp(state.chartAt);
      if (res.stale) {
        srcEl.dataset.state = 'stale';
        srcEl.textContent = `지연 · ${sourceName(res.source)} 캔들 · 마지막 ${when}`;
      } else {
        srcEl.dataset.state = res.fallback ? 'fallback' : 'ok';
        srcEl.textContent = `${res.fallback ? '대체 · ' : ''}${sourceName(res.source)} 캔들 · ${when}`;
      }
    }
    state.failures = 0;
    renderLegend();
    updateAnalysis(res.bars, tf);
    updateRefStrip(res.bars, tf);
    updateChartHeader();
  } catch (err) {
    if (requestId !== chartLoadSequence) return;
    renderChartError(err);
  } finally {
    if (requestId === chartLoadSequence) { state.chartBusy = false; chartLoadKey = null; }
  }
}

/* ---------- 헤더 ---------- */
function updateChartHeader() {
  const sym = state.selected;
  const t = tickerOf(sym);
  $('#chartSymbol').textContent = sym;
  $('#chartName').textContent = coinName(sym);
  const cs = state.chartSource || (t && t.source) || 'bithumb';
  const fb = state.chartFallback || !!(t && t.fallback);
  $('#chartMeta').textContent = `기준: ${sourceName(cs)}${fb ? '(대체)' : ''} · 원화 (KRW)`;
  if (t) {
    $('#chartPrice').textContent = fmtPrice(t.price);
    const chEl = $('#chartChange');
    const chg = changeOf(sym);
    const diff = Number.isFinite(t.changePrice) ? t.changePrice : null;
    chEl.textContent = Number.isFinite(chg)
      ? `${fmtPct(chg)}  ${diff > 0 ? '▲' : diff < 0 ? '▼' : ''} ${diff === null ? '' : fmtPrice(Math.abs(diff))}`
      : '—';
    chEl.className = 'change ' + classOf(chg);
    $('#factHigh').textContent = fmtPrice(t.high);
    $('#factLow').textContent = fmtPrice(t.low);
    $('#factValue').textContent = fmtValue(t.value24h) + '원';
    const k = kimchiOf(sym);
    const kEl = $('#factKimchi');
    if (k) {
      kEl.textContent = k.stale ? '지연' : `${fmtPct(k.pct)}${k.method === 'USDT' ? ' (USDT)' : ''}`;
      kEl.className = k.stale ? '' : classOf(k.pct);
      kEl.title = kimchiDetailText(k);
    } else {
      kEl.textContent = '—';
      kEl.className = '';
      kEl.title = '해외 가격·환율을 불러오면 표시됩니다';
    }
  }
  renderKimchiBasis();
}

/* ---------- 관심종목 ---------- */
function watchRowHtml(sym) {
  const t = tickerOf(sym);
  const active = sym === state.selected;
  const fav = state.favs.has(sym);
  const ch = t ? changeOf(sym) : null;
  const price = t ? fmtPrice(t.price) : '<span class="skel"></span>';
  const change = t ? fmtPct(ch) : '—';
  return `<li class="watch-row">
    <button class="watch-chip${active ? ' active' : ''}" data-sym="${sym}" aria-pressed="${active}" title="${nameHtml(sym)} ${englishHtml(sym)}">
      <span class="chip-line"><span class="watch-sym">${esc(sym)}</span><b class="watch-name">${nameHtml(sym)}</b></span>
      <span class="chip-line fig"><b class="watch-price">${price}</b><small class="watch-change ${t ? pctClass(ch) : ''}">${change}</small></span>
    </button>
    <button class="chip-star${fav ? ' on' : ''}" data-star="${sym}" aria-label="${nameHtml(sym)} 관심 고정" aria-pressed="${fav}" title="스캐너 상단에 고정">
      <svg width="12" height="12"><use href="#i-star"/></svg>
    </button>
  </li>`;
}

function renderWatch() {
  const q = state.filterText.trim().toLowerCase();
  const list = state.watch.filter((sym) => {
    if (!q) return true;
    return sym.toLowerCase().includes(q) || coinName(sym).toLowerCase().includes(q) || coinEnglish(sym).toLowerCase().includes(q);
  });
  $('#watchList').innerHTML = list.map(watchRowHtml).join('') || '<li class="empty-note">검색 결과가 없습니다.</li>';
  $('#watchCount').textContent = String(state.watch.length);
  const st = $('#watchStamp');
  if (st) {
    st.textContent = state.lastTickAt
      ? quoteBasis()
      : '불러오는 중';
  }
  balanceWatchGrid();
}

/** 데스크톱: 칩 줄이 마지막에 하나만 남지 않도록 열 수를 맞춘다(예: 13개 → 5·5·3) */
function balanceWatchGrid() {
  const list = $('#watchList');
  const n = list.querySelectorAll('.watch-row').length;
  if (!n) { list.style.gridTemplateColumns = ''; return; }
  const maxCols = window.matchMedia('(min-width: 1700px)').matches ? 6 : window.matchMedia('(min-width: 900px)').matches ? 4 : 0;
  if (!maxCols) { list.style.gridTemplateColumns = ''; return; }
  const rows = Math.ceil(n / maxCols);
  const cols = Math.ceil(n / rows);
  list.style.gridTemplateColumns = `repeat(${cols}, minmax(0, 1fr))`;
}

function patchWatchRow(sym) {
  const current = $(`#watchList .watch-chip[data-sym="${sym}"]`);
  if (!current) return;
  const t = tickerOf(sym);
  if (!t) return;
  const priceEl = current.querySelector('.watch-price');
  const changeEl = current.querySelector('.watch-change');
  if (priceEl) priceEl.textContent = fmtPrice(t.price);
  if (changeEl) {
    const ch = changeOf(sym);
    changeEl.textContent = fmtPct(ch);
    changeEl.className = 'watch-change ' + pctClass(ch);
  }
}

/* ---------- 시장 요약 ---------- */
function updateMarketBar() {
  ['BTC', 'ETH'].forEach((sym) => {
    const chip = $(sym === 'BTC' ? '#chipBtc' : '#chipEth');
    const t = tickerOf(sym);
    if (!t) {chip.querySelector('[data-price]').textContent='—';chip.querySelector('[data-change]').textContent='—';return;}
    chip.querySelector('[data-price]').textContent = fmtPrice(t.price) + '원';
    const c = chip.querySelector('[data-change]');
    const ch = changeOf(sym);
    c.textContent = fmtPct(ch);
    c.className = 'mkt-sub ' + pctClass(ch);
    chip.title = `${sourceName(t.source)}${t.fallback ? '(대체)' : ''}${t.snapshot?' 스냅샷':''}${t.stale?' · 지연':''} · ${snapshotStamp(t.fetchedAt || state.lastTickAt)} 기준`;
  });

  const fng = state.fng;
  if (fng && !window.CryptoMetrics) {
    $('#chipFng [data-value]').textContent = String(fng.now.value);
    const cls = fng.now.value >= 55 ? 'up' : fng.now.value <= 45 ? 'down' : '';
    $('#chipFng [data-value]').className = 'mkt-value ' + cls;
    $('#chipFng [data-label]').textContent = `${fngLabel(fng.now.label).ko}${fng.stale ? ' · 지연' : ''}`;
    $('#chipFng').title = `Alternative.me 공포·탐욕 지수 · ${fmtStamp(fng.at)} 기준 · ${fng.now.value}점`;
  }

  if (state.fx && state.fx.rate) {
    $('#chipFx [data-value]').textContent = fmtPrice(state.fx.rate) + '원';
    const fxSub = $('#chipFx [data-label]');
    fxSub.textContent = state.fx.source === 'upbit-usdt' ? '업비트 USDT(대체)' : 'open.er-api';
    $('#chipFx').title = `${fxSourceLabel(state.fx.source)} · ${fmtStamp(state.fx.at)} 기준${state.fx.stale ? ' · 지연(캐시)' : ''}${state.fx.source === 'upbit-usdt' ? ' · 달러 대신 테더 원화가로 환산한 참고값' : ''}`;
  }

  const k = kimchiOf('BTC');
  if(!window.CryptoMetrics){
  const kVal = $('#chipKimchi [data-value]');
  const kSub = $('#chipKimchi [data-label]');
  if (k) {
    kVal.textContent = k.stale ? '지연' : fmtPct(k.pct);
    kVal.className = 'mkt-value ' + (k.stale ? '' : classOf(k.pct));
    kSub.textContent = k.stale ? `기준 시각 경과` : `${k.method} 기준 · ${k.usdSource === 'coingecko' ? 'CoinGecko' : k.usdSource === 'coinbase' ? 'Coinbase' : '업비트 USDT'}`;
    $('#chipKimchi').title = kimchiDetailText(k);
  } else {
    kVal.textContent = '—';
    kSub.textContent = '해외가·환율 대기';
  }
  }

  updateMarketChips();
  updateCycle();
  if ($('#holdersBody') && !$('#holdersBody').hidden) updateHolderValues();
}

/* ---------- 시장 전체 온도 (도미넌스·시총·상승하락) ---------- */
function fmtJo(v) {
  if (!Number.isFinite(v)) return '—';
  if (v >= 1e12) return Math.round(v / 1e12).toLocaleString('ko-KR') + '조';
  if (v >= 1e8) return Math.round(v / 1e8).toLocaleString('ko-KR') + '억';
  return '—';
}

function updateMarketChips() {
  const g = state.global;
  if (g && Number.isFinite(g.btcDom)) {
    $('#chipDom [data-value]').textContent = g.btcDom.toFixed(1) + '%';
    $('#chipDom [data-label]').textContent = Number.isFinite(g.ethDom) ? `ETH ${g.ethDom.toFixed(1)}%` : '시총 비중';
    $('#chipDom').title = `${sourceName(g.source)} 전체 시장 집계 · ${fmtStamp(g.at)} 기준${g.stale ? ' · 지연(캐시)' : (g.fallback ? ' · 대체' : '')} · BTC 도미넌스 ${g.btcDom.toFixed(1)}%${Number.isFinite(g.ethDom) ? ' / ETH ' + g.ethDom.toFixed(1) + '%' : ''}`;
  }
  if (g && Number.isFinite(g.mcapUsd) && g.mcapUsd > 0) {
    const rate = state.fx && state.fx.rate ? state.fx.rate : 0;
    $('#chipMcap [data-value]').textContent = rate ? fmtJo(g.mcapUsd * rate) : `$${(g.mcapUsd / 1e12).toFixed(2)}T`;
    const sub = $('#chipMcap [data-label]');
    if (Number.isFinite(g.mcapChange24h)) {
      sub.textContent = `24h ${fmtPct(g.mcapChange24h)}${g.stale ? ' · 지연' : g.fallback ? ' · 대체' : ''}`;
      sub.className = 'mkt-sub ' + classOf(g.mcapChange24h);
    } else {
      sub.textContent = `전체 시가총액${g.fallback ? ' · ' + sourceName(g.source) : ''}`;
    }
    $('#chipMcap').title = `${sourceName(g.source)} 전체 시가총액 $${Math.round(g.mcapUsd).toLocaleString('en-US')} × 환율 ${fmtPrice(rate)}원 · ${fmtStamp(g.at)} 기준${g.stale ? ' · 지연(캐시)' : (g.fallback ? ' · 대체' : '')}`;
  }
  const b = state.breadth;
  if (b) {
    $('#chipBreadth [data-value]').innerHTML = `<b class="up">${b.up}</b><span class="mkt-slash">/</span><b class="down">${b.down}</b>`;
    $('#chipBreadth [data-label]').textContent = `상승 ${b.upPct.toFixed(0)}% · 보합 ${b.flat}`;
    $('#chipBreadth').title = `${sourceName(state.marketSource)} 원화 ${b.total}종목 중 상승 ${b.up} · 하락 ${b.down} · 보합 ${b.flat} · ${fmtStamp(state.radarAt)} 기준`;
  }
}

function applyMarketRows(rows) {
  state.allMarkets = rows;
  state.marketSource = rows.source || 'bithumb';
  state.marketFallback = !!rows.fallback;
  const up = rows.filter((r) => r.changeRate > 0).length;
  const down = rows.filter((r) => r.changeRate < 0).length;
  state.breadth = {
    up, down,
    flat: rows.length - up - down,
    total: rows.length,
    upPct: (up / rows.length) * 100
  };
  state.radarAt = Date.now();
  renderRadar();
}

async function refreshMarket({ force = false } = {}) {
  // 시장 전체 집계(빗썸 1회 호출·캐시)와 글로벌 통계(CoinGecko→CoinPaprika)를 분리한다.
  // 글로벌 통계가 느리거나 요청 한도에 걸려도 레이더·상승/하락·거래대금은 먼저 표시된다.
  const allP = getAllKrwTickers({ force }).then((rows) => {
    if (Array.isArray(rows) && rows.length) applyMarketRows(rows);
    else {
      const note = $('#radarNote');
      if (note && !state.allMarkets) note.textContent = '시장 전체 시세를 불러오지 못했습니다 · 잠시 후 자동 재시도';
    }
  }).catch(() => {});
  const globalP = getGlobal().then((g) => { if (g) { state.global = g; updateMarketChips(); } }).catch(() => {});
  await Promise.allSettled([allP, globalP]);
  updateMarketChips();
  updateCompare();
}

/* ---------- 시장 레이더 (거래대금·급등·급락 TOP 5) ---------- */
function radarItems() {
  const all = (state.allMarkets || []).filter((r) => Number.isFinite(r.price) && Number.isFinite(r.value24h) && r.value24h >= 1e8);
  const byValue = [...all].sort((a, b) => b.value24h - a.value24h).slice(0, 5);
  const byUp = [...all].filter((r) => Number.isFinite(r.changeRate)).sort((a, b) => b.changeRate - a.changeRate).slice(0, 5);
  const byDown = [...all].filter((r) => Number.isFinite(r.changeRate)).sort((a, b) => a.changeRate - b.changeRate).slice(0, 5);
  return { value: byValue, up: byUp, down: byDown };
}

function radarRowHtml(r, i, mode) {
  const m = state.marketMap.get('KRW-' + r.symbol);
  const name = m ? m.korean : r.symbol;
  const fig = mode === 'value' ? fmtValue(r.value24h) : fmtPrice(r.price);
  return `<li><button data-rank-sym="${esc(r.symbol)}" title="${esc(name)} · ${fmtPrice(r.price)}원">
    <span class="rk">${i + 1}</span><span class="sym">${esc(r.symbol)}</span><span class="nm">${esc(name)}</span>
    <span class="pr">${fig}</span><span class="pct ${pctClass(r.changeRate)}">${fmtPct(r.changeRate)}</span>
  </button></li>`;
}

function renderRadar() {
  const items = radarItems();
  [['value', '#radarValue'], ['up', '#radarUp'], ['down', '#radarDown']].forEach(([mode, sel]) => {
    const box = $(sel);
    if (!box) return;
    const list = items[mode];
    box.innerHTML = list.length
      ? list.map((r, i) => radarRowHtml(r, i, mode)).join('')
      : '<li class="radar-empty">집계 중…</li>';
  });
  const note = $('#radarNote');
  if (note && state.allMarkets) {
    note.textContent = `${sourceName(state.marketSource)}${state.marketFallback ? '(대체)' : ''} 원화 ${state.allMarkets.length}종목 · 24h 거래대금 1억 이상${state.radarAt ? ' · ' + fmtStamp(state.radarAt) + ' 갱신' : ''}`;
  }
}

function setRadarView(view) {
  const radar = $('#marketRadar');
  if (!radar) return;
  state.radarView = view;
  radar.dataset.view = view;
  $$('#radarTabs button').forEach((b) => {
    const on = b.dataset.rank === view;
    b.classList.toggle('active', on);
    b.setAttribute('aria-selected', String(on));
  });
  $$('#radarGrid .radar-col').forEach((col) => {
    col.classList.toggle('is-active', view === 'all' || col.dataset.col === view);
  });
}

/* ---------- 거래소 비교 · 참고 스트립 ---------- */
async function refreshCompare() {
  try {
    const map = await getBithumbAll(45000);
    if (map && map.size) state.bithumb = map;
  } catch (e) { /* noop */ }
  updateCompare();
}

/** 기준 거래소의 반대 거래소(업비트/빗썸) 현재가 — 업비트는 10초 1회 한도를 지켜 천천히 조회 */
function scheduleOtherExchange(delay = 0) {
  if (state.otherTickerTimer) clearTimeout(state.otherTickerTimer);
  state.otherTickerTimer = setTimeout(fetchOtherExchange, Math.max(0, delay));
}
async function fetchOtherExchange() {
  if (state.otherTickerBusy || document.hidden) return;
  const sym = state.selected;
  const base = state.chartSource || primaryDomestic();
  state.otherTickerBusy = true;
  try {
    const res = await getOtherTicker(sym, base === 'upbit' ? 'upbit' : 'bithumb');
    if (state.selected !== sym) return;
    state.otherTicker = res;
    state.otherTickerFor = sym;
    state.lastOtherRefresh = Date.now();
  } catch (e) {
    state.otherTicker = null;
  } finally {
    state.otherTickerBusy = false;
    updateCompare();
  }
}

function updateCompare() {
  const sym = state.selected;
  const t = tickerOf(sym);
  const base = t && Number.isFinite(t.price) ? t.price : null;
  const baseSrc = t ? t.source : (state.chartSource || 'bithumb');
  const usd = state.usd.get(sym);
  const fx = state.fx;
  const overseas = usd && fx && fx.rate ? usd.usd * fx.rate : null;

  // 다른 거래소 칸: 기준이 빗썸이면 업비트, 기준이 업비트면 빗썸
  const otherEl = $('#refOther');
  const otherLabel = $('#refOtherLabel');
  const otherVal = $('#refOtherValue');
  const otherNote = $('#refOtherNote');
  if (otherEl && otherVal) {
    const otherName = baseSrc === 'bithumb' ? '업비트' : '빗썸';
    if (otherLabel) otherLabel.innerHTML = `${otherName} <em>기준 대비</em>`;
    const ot = state.otherTicker && state.otherTickerFor === sym ? state.otherTicker : null;
    if (ot && Number.isFinite(ot.price) && base) {
      const d = (ot.price / base - 1) * 100;
      otherVal.textContent = fmtPrice(ot.price) + '원';
      otherNote.textContent = `기준 대비 ${fmtPct(d)}`;
      otherNote.className = 'ref-sub ' + classOf(d);
      otherEl.title = `${sourceName(ot.source)} ${fmtPrice(ot.price)}원 · ${sourceName(baseSrc)} ${fmtPrice(base)}원 대비 ${fmtPct(d)} · ${fmtStamp(ot.at)} 기준${ot.source === 'upbit' ? ' · 업비트는 10초 1회 한도 안에서 조회' : ''}`;
    } else {
      otherVal.textContent = '—';
      otherNote.textContent = `${otherName} 조회 대기`;
      otherNote.className = 'ref-sub';
      otherEl.title = baseSrc === 'bithumb' ? '업비트 공개 API는 요청 10초당 1회 제한이 있어 천천히 조회합니다.' : '빗썸 시세를 불러오면 표시됩니다.';
    }
  }

  const oVal = $('#refOverseasValue');
  const oNote = $('#refOverseasNote');
  if (Number.isFinite(overseas) && base) {
    const usdAt = usd.at || 0;
    const staleUsd = Date.now() - usdAt > 5 * 60 * 1000;
    oVal.textContent = fmtPrice(overseas) + '원';
    if (staleUsd) {
      oNote.textContent = `해외가 지연 · ${fmtStamp(usdAt)}`;
      oNote.className = 'ref-sub';
    } else {
      const d = (base / overseas - 1) * 100;
      oNote.textContent = `기준 대비 ${fmtPct(d)}`;
      oNote.className = 'ref-sub ' + classOf(d);
    }
    $('#refOverseas').title = `${usdSourceLabel(usd.source)} ${usd.source === 'upbit-usdt' ? 'USDT' : 'USD'} $${fmtPrice(usd.usd)} × ${fxSourceLabel(fx.source)} ${fmtPrice(fx.rate)}원 · 해외 ${fmtStamp(usdAt)} · 환율 ${fmtStamp(fx.at)}${usd.source === 'upbit-usdt' || fx.source === 'upbit-usdt' ? ' · USDT 기준(테더 괴리 포함 참고값)' : ''}`;
  } else {
    oVal.textContent = '—';
    oNote.textContent = '해외 가격 없음';
    oNote.className = 'ref-sub';
  }
}

function updateRefStrip(bars, tf) {
  const list = bars && bars.length ? bars : state.chartBars;
  if (!list || !list.length) return;
  const t = tickerOf(state.selected);
  const price = t && Number.isFinite(t.price) ? t.price : list[list.length - 1].c;
  const tfLabel = TF_LABEL[tf] || tf;

  const rp = rangePosition(list, price);
  $('#refPosTf').textContent = `${list.length}봉 · ${tfLabel}`;
  if (rp) {
    $('#refPosValue').textContent = `${Math.max(0, Math.round(rp.pos))}%`;
    $('#refPosValue').className = 'ref-value ' + (rp.pos >= 80 ? 'up' : rp.pos <= 20 ? 'down' : '');
    $('#refPosMark').style.left = `${Math.max(0, Math.min(100, rp.pos))}%`;
    $('#refPosNote').textContent = `고점 ${fmtPct(rp.fromHigh)} · 저점 ${fmtPct(rp.fromLow)}`;
    $('#refPos').title = `${list.length}봉 최고 ${fmtPrice(rp.high)}원 · 최저 ${fmtPrice(rp.low)}원 · 현재 ${fmtPrice(price)}원`;
  } else {
    $('#refPosValue').textContent = '—';
    $('#refPosNote').textContent = '데이터 부족';
  }

  const pv = pivotLevels(list);
  $('#refPivotTf').textContent = `직전 ${tfLabel}`;
  if (pv) {
    $('#refPivotValue').textContent = `R1 ${fmtPrice(pv.r1)}`;
    $('#refPivotNote').textContent = `S1 ${fmtPrice(pv.s1)} · P ${fmtPrice(pv.p)}`;
    $('#refPivot').title = `R2 ${fmtPrice(pv.r2)} · R1 ${fmtPrice(pv.r1)} · P ${fmtPrice(pv.p)} · S1 ${fmtPrice(pv.s1)} · S2 ${fmtPrice(pv.s2)} (직전 ${tfLabel} 고·저·종가 기준)`;
  } else {
    $('#refPivotValue').textContent = '—';
    $('#refPivotNote').textContent = '데이터 부족';
  }

  updateCompare();
}

/* ---------- 선물 · 청산 (OKX) — 패널이 보일 때만 호출 ---------- */
const FUT_COINS = ['BTC', 'ETH', 'SOL', 'XRP', 'DOGE'];

function fmtUsd(v) {
  if (!Number.isFinite(v)) return '—';
  if (v >= 1e9) return '$' + (v / 1e9).toFixed(2) + 'B';
  if (v >= 1e6) return '$' + (v / 1e6).toFixed(2) + 'M';
  if (v >= 1e3) return '$' + (v / 1e3).toFixed(1) + 'K';
  return '$' + Math.round(v).toLocaleString('ko-KR');
}

function remainText(ts) {
  if (!Number.isFinite(ts)) return '';
  const diff = ts - Date.now();
  if (diff <= 0) return '정산 임박';
  const h = Math.floor(diff / 3600000);
  const m = Math.round((diff % 3600000) / 60000);
  return h >= 1 ? `약 ${h}시간 ${m}분 후` : `약 ${m}분 후`;
}

function renderFutures() {
  const f = state.futures;
  $('#futSymbol').textContent = state.selected;
  const rate = f && Number.isFinite(f.fundingRate) ? f.fundingRate * 100 : null;
  const el = $('#futFundingRate');
  if (rate !== null) {
    el.textContent = `${rate > 0 ? '+' : ''}${rate.toFixed(4)}%`;
    el.className = rate > 0 ? 'up' : rate < 0 ? 'down' : '';
    $('#futFundingNote').textContent = f.fundingTime ? `다음 정산 ${fmtTime(new Date(f.fundingTime))} · ${remainText(f.fundingTime)}` : 'OKX USDT 무기한';
  } else {
    el.textContent = '—';
    el.className = '';
    $('#futFundingNote').textContent = f && f.at ? 'OKX에 이 종목 선물 없음' : '불러오는 중';
  }
  const oi = f && Number.isFinite(f.oiUsd) ? f.oiUsd : null;
  $('#futOi').textContent = oi !== null ? fmtUsd(oi) : '—';
  $('#futOiNote').textContent = oi !== null ? `OKX USDT 무기한 · ${f.at ? fmtStamp(f.at) : ''} 기준` : 'OKX USDT 무기한';
  const premEl = $('#futPremium');
  if (premEl) {
    const prem = f && Number.isFinite(f.premium) ? f.premium * 100 : null;
    premEl.textContent = prem !== null ? `${prem > 0 ? '+' : ''}${prem.toFixed(4)}%` : '—';
    premEl.className = prem !== null ? (prem > 0 ? 'up' : prem < 0 ? 'down' : '') : '';
  }
}

function renderLiquidations() {
  const data = state.liquidations;
  const feed = $('#futFeed');
  if (!data || !Array.isArray(data.rows)) {
    feed.innerHTML = '<li class="fut-empty">청산 데이터를 불러오지 못했습니다. 잠시 후 자동으로 다시 시도합니다.</li>';
    return;
  }
  const now = data.at || Date.now();
  const rows = data.rows.filter((r) => now - r.t <= 3600000);
  const longs = rows.filter((r) => r.side === 'long');
  const shorts = rows.filter((r) => r.side === 'short');
  const sum = (arr) => arr.reduce((s, r) => s + (Number.isFinite(r.usd) ? r.usd : 0), 0);
  const lUsd = sum(longs);
  const sUsd = sum(shorts);
  const total = lUsd + sUsd;
  $('#futLongUsd').textContent = fmtUsd(lUsd);
  $('#futShortUsd').textContent = fmtUsd(sUsd);
  $('#futLongCnt').textContent = `${longs.length}건`;
  $('#futShortCnt').textContent = `${shorts.length}건`;
  const lPct = total > 0 ? (lUsd / total) * 100 : 50;
  $('#futLongBar').style.width = `${lPct.toFixed(1)}%`;
  $('#futShortBar').style.width = `${(100 - lPct).toFixed(1)}%`;
  $('#futCoins').textContent = (data.coins || FUT_COINS).join('·');
  $('#futSummaryNote').textContent = total > 0
    ? `최근 1시간 ${rows.length}건 · 롱 ${lPct.toFixed(0)}% / 숏 ${(100 - lPct).toFixed(0)}% · OKX 청산 주문(체결) 기준, 거래소 전체 합산이 아닙니다.`
    : '최근 1시간 청산 주문이 없습니다 · OKX 청산 주문(체결) 기준';

  const top = rows.slice().sort((a, b) => (b.usd || 0) - (a.usd || 0)).slice(0, 8);
  feed.innerHTML = top.length
    ? top.map((r) => `<li><button data-fut-sym="${esc(r.coin)}" title="${r.side === 'long' ? '롱' : '숏'} 청산 · ${fmtUsd(r.usd)} · ${fmtPrice(r.px)} USDT">
        <span class="t">${fmtTime(new Date(r.t)).slice(0, 5)}</span><span class="c">${esc(r.coin)}</span>
        <span class="s ${r.side}">${r.side === 'long' ? '롱' : '숏'}</span>
        <span class="p">$${fmtPrice(r.px)}</span>
        <span class="a ${r.side === 'long' ? 'down' : 'up'}">${fmtUsd(r.usd)}</span>
      </button></li>`).join('')
    : '<li class="fut-empty">최근 1시간 청산 없음</li>';

  const stamp = $('#futUpdated');
  if (stamp) stamp.textContent = `OKX · ${fmtStamp(now)} 갱신`;
}

async function refreshFutures() {
  if (!state.futuresVisible && state.futuresLoaded) return;
  const sym = state.selected;
  try {
    const fut = await getOkxFutures(sym);
    if (sym === state.selected) {
      state.futures = fut;
      renderFutures();
    }
  } catch (e) { /* noop */ }
  try {
    state.liquidations = await getOkxLiquidations(FUT_COINS);
    renderLiquidations();
  } catch (e) {
    if (!state.liquidations) renderLiquidations();
  }
  state.futuresLoaded = true;
  state.futuresAt = Date.now();
  state.lastFutAt = Date.now();
  if ($('#statusModal') && !$('#statusModal').hidden) renderStatusSheet();
}

/* ---------- 역대 BTC 사이클 & 연도별 패턴 ---------- */
const CYCLE = {
  halvingAt: Date.parse('2024-04-20T00:00:00Z'),
  athUsd: 126198,
  athAt: Date.parse('2025-10-06T00:00:00Z'),
  close2025Usd: 87509,
  low2026Usd: 50785,
  modeKey: 'coin.analysisMode'
};

/* 연도별 확정치 (CoinGlass·CoinGecko 2026-12-04 조회, 일봉 종가 기준) */
const CYCLE_YEARS = [
  { y: 2013, open: 13.55, close: 754.01, pct: 5463, high: 1156, highAt: '11/30', low: 11.59, lowAt: '1/13', tag: '1차 반감기 후 과열' },
  { y: 2014, open: 754.97, close: 320.19, pct: -57.6, high: 1017, highAt: '1/6', low: 289, lowAt: '10/5', tag: 'Mt.Gox 붕괴 후 하락' },
  { y: 2015, open: 320.43, close: 430.57, pct: 34.4, high: 496, highAt: '11/4', low: 172, lowAt: '1/14', tag: '바닥 다지기 → 회복' },
  { y: 2016, open: 430.72, close: 963.74, pct: 123.8, high: 979, highAt: '12/29', low: 355, lowAt: '1/16', tag: '2차 반감기(7/9) · 재상승', halving: true },
  { y: 2017, open: 963.66, close: 14156, pct: 1369, high: 20089, highAt: '12/17', low: 756, lowAt: '1/12', tag: '2차 반감기 후 대과열' },
  { y: 2018, open: 14112, close: 3743, pct: -73.5, high: 17712, highAt: '1/6', low: 3191, lowAt: '12/15', tag: '장기 하락' },
  { y: 2019, open: 3747, close: 7194, pct: 92.0, high: 13797, highAt: '6/26', low: 3391, lowAt: '2/8', tag: '회복 반등' },
  { y: 2020, open: 7195, close: 29002, pct: 303.1, high: 29245, highAt: '12/31', low: 4107, lowAt: '3/13', tag: '코로나 급락 → 3차 반감기(5/11)', halving: true },
  { y: 2021, open: 28994, close: 46306, pct: 59.7, high: 68790, highAt: '11/10', low: 28723, lowAt: '1/4', tag: '3차 반감기 후 고점' },
  { y: 2022, open: 46312, close: 16548, pct: -64.3, high: 48087, highAt: '3/28', low: 15599, lowAt: '11/21', tag: 'LUNA·FTX 붕괴' },
  { y: 2023, open: 16548, close: 42265, pct: 155.4, high: 44706, highAt: '12/8', low: 16521, lowAt: '1/1', tag: '회복' },
  { y: 2024, open: 42280, close: 93429, pct: 121.0, high: 108268, highAt: '12/17', low: 38522, lowAt: '1/23', tag: '현물 ETF(1/10) · 4차 반감기(4/20)', halving: true },
  { y: 2025, open: 93425, close: 87509, pct: -6.3, high: 126198, highAt: '10/6 ATH', low: 74437, lowAt: '4/7', tag: '신고가 → 반락 · 첫 마이너스 반감기 해' },
  { y: 2026, open: 87508, close: null, pct: null, high: 97861, highAt: '1/14', low: 50785, lowAt: '12/3', tag: '하락 지속', live: true }
];

const CYC_POS_MAX = Math.log10(1 + 5463);
const CYC_NEG_MAX = Math.log10(1 + 73.5);

function usdAmt(v) {
  if (!Number.isFinite(v)) return '—';
  if (v >= 1000) return '$' + Math.round(v).toLocaleString('en-US');
  if (v >= 1) return '$' + v.toLocaleString('en-US', { maximumFractionDigits: 2 });
  return '$' + v.toFixed(2);
}

function btcUsdNow() {
  const u = state.usd.get('BTC');
  if (u && Number.isFinite(u.usd) && u.usd > 0) return u.usd;
  const t = tickerOf('BTC');
  const rate = state.fx && state.fx.rate;
  if (t && Number.isFinite(t.price) && rate) return t.price / rate;
  return null;
}

function cycBarWidth(pct) {
  if (!Number.isFinite(pct)) return 0;
  const max = pct >= 0 ? CYC_POS_MAX : CYC_NEG_MAX;
  return Math.max(1.5, Math.min(50, (Math.log10(1 + Math.abs(pct)) / max) * 50));
}

function cycYearStats(row) {
  const usd = btcUsdNow();
  if (!row.live) return { pct: row.pct, close: row.close, low: row.low, live: false };
  return {
    pct: usd ? (usd / CYCLE.close2025Usd - 1) * 100 : null,
    close: usd,
    low: usd ? Math.min(row.low, usd) : row.low,
    live: true
  };
}

function renderCycleYears() {
  const box = $('#cycYears');
  if (!box) return;
  box.innerHTML = CYCLE_YEARS.map((row) => {
    const s = cycYearStats(row);
    const cls = s.pct === null ? 'flat' : s.pct >= 0 ? 'up' : 'down';
    const barCls = s.pct === null ? '' : s.pct >= 0 ? 'pos' : 'neg';
    const pctText = s.pct === null ? '—' : `${s.pct > 0 ? '+' : ''}${s.pct.toFixed(1)}%`;
    const closeText = Number.isFinite(s.close) ? usdAmt(s.close) : '—';
    return `<details class="cyc-year"${s.live ? ' id="cycYearNow"' : ''}>
      <summary>
        <span class="cyc-y">${row.y}${row.halving ? '<i title="반감기 해">◇</i>' : ''}</span>
        <span class="cyc-bar"><i class="${barCls}" style="width:${cycBarWidth(s.pct).toFixed(1)}%"${s.live ? ' data-live="bar"' : ''}></i></span>
        <span class="cyc-pct ${cls}"${s.live ? ' data-live="pct"' : ''}>${pctText}</span>
      </summary>
      <div class="cyc-year-detail">
        <span>시가 <b>${usdAmt(row.open)}</b></span>
        <span>종가 <b${s.live ? ' data-live="close"' : ''}>${closeText}</b></span>
        <span>연중 고 <b>${usdAmt(row.high)}<em>${row.highAt}</em></b></span>
        <span>연중 저 <b${s.live ? ' data-live="low"' : ''}>${usdAmt(s.low)}<em>${row.lowAt}</em></b></span>
        <span class="full">${row.tag}${s.live ? ' · 현재 YTD' : ''}</span>
      </div>
    </details>`;
  }).join('');
}

function updateCycle() {
  const ddEl = $('#cycDd');
  if (!ddEl) return;
  const usd = btcUsdNow();
  const dd = usd ? (usd / CYCLE.athUsd - 1) * 100 : null;
  const ytd = usd ? (usd / CYCLE.close2025Usd - 1) * 100 : null;
  const days = Math.max(0, Math.floor((Date.now() - CYCLE.halvingAt) / 86400000));
  const months = days / 30.4375;
  const peakDays = Math.max(0, Math.floor((Date.now() - CYCLE.athAt) / 86400000));

  ddEl.textContent = dd === null ? '—' : fmtPct(dd, 1);
  ddEl.className = dd === null ? '' : classOf(dd);
  const ddSub = $('#cycDdSub');
  if (ddSub) ddSub.textContent = usd ? `현재 ${usdAmt(usd)}` : '장중 최고 $126,198';

  const ytdEl = $('#cycYtd');
  if (ytdEl) {
    ytdEl.textContent = ytd === null ? '—' : fmtPct(ytd, 1);
    ytdEl.className = ytd === null ? '' : classOf(ytd);
  }
  const monthsEl = $('#cycMonths');
  if (monthsEl) monthsEl.textContent = `${months.toFixed(1)}개월`;
  const daysEl = $('#cycDays');
  if (daysEl) daysEl.textContent = `${days.toLocaleString('ko-KR')}일 경과`;
  const peakEl = $('#cycPeakDays');
  if (peakEl) peakEl.textContent = `${peakDays.toLocaleString('ko-KR')}일`;

  const step = days < 365 ? 0 : days < 548 ? 1 : 2;
  $$('#cycSteps li').forEach((li) => {
    const i = Number(li.dataset.step);
    li.classList.toggle('is-done', i < step);
    li.classList.toggle('is-now', i === step);
    li.classList.toggle('is-next', i > step);
  });

  let zone;
  if (step === 0) zone = '과거 사이클의 상승 구간(반감기 후 0~12개월)입니다.';
  else if (step === 1) zone = '과거 사이클의 고점 형성 구간(반감기 후 12~18개월)입니다.';
  else if (months < 26) zone = '과거 사이클의 하락·저점 탐색 구간(반감기 후 18~30개월)에 있습니다.';
  else if (months <= 30.5) zone = '과거 저점 형성 시기(반감기 후 26~30개월)에 들어선 구간입니다.';
  else zone = '과거 저점 형성 시기(26~30개월)를 지난 구간입니다.';
  const statusEl = $('#cycStatus');
  if (statusEl) {
    const head = dd === null ? `${months.toFixed(1)}개월` : `${months.toFixed(1)}개월 · ATH 대비 ${fmtPct(dd, 1)}`;
    statusEl.textContent = `${head} — ${zone} 저점은 사후에만 확정됩니다.`;
  }

  const badge = $('#modeCycleDd');
  if (badge) {
    badge.textContent = dd === null ? '—' : fmtPct(dd, 1);
    badge.closest('button')?.setAttribute('title', '사이클 탭 · ATH 대비 현재 낙폭(USD)');
  }

  const nowRow = $('#cycYearNow');
  if (nowRow && usd) {
    const pct = (usd / CYCLE.close2025Usd - 1) * 100;
    const pctEl = nowRow.querySelector('[data-live="pct"]');
    if (pctEl) {
      pctEl.textContent = `${pct > 0 ? '+' : ''}${pct.toFixed(1)}%`;
      pctEl.className = 'cyc-pct ' + pctClass(pct);
    }
    const bar = nowRow.querySelector('[data-live="bar"]');
    if (bar) {
      bar.className = pct >= 0 ? 'pos' : 'neg';
      bar.style.width = `${cycBarWidth(pct).toFixed(1)}%`;
    }
    const closeEl = nowRow.querySelector('[data-live="close"]');
    if (closeEl) closeEl.textContent = usdAmt(usd);
    const lowEl = nowRow.querySelector('[data-live="low"]');
    if (lowEl) lowEl.textContent = usdAmt(Math.min(CYCLE.low2026Usd, usd));
  }
}

/* ---------- 비트코인 보유 순위 ---------- */
const HOLDER_LIMIT = 10;
const HOLDER_MODE_ORDER = ['tech', 'cycle', 'holders'];

const HOLDER_RANK = (() => {
  const map = new Map();
  const byCat = new Map();
  BTC_HOLDERS.forEach((h) => {
    if (!byCat.has(h.cat)) byCat.set(h.cat, []);
    byCat.get(h.cat).push(h);
  });
  byCat.forEach((rows) => {
    rows.slice().sort((a, b) => b.btc - a.btc).forEach((h, i) => map.set(h, i + 1));
  });
  return map;
})();
const HOLDER_ORDER = [...BTC_HOLDERS].sort((a, b) => b.btc - a.btc);

function fmtBtcAmt(v) {
  if (!Number.isFinite(v)) return '—';
  if (Math.abs(v) >= 1000) return Math.round(v).toLocaleString('en-US');
  return v.toFixed(1);
}

function fmtUsdCompact(v) {
  if (!Number.isFinite(v)) return '—';
  if (v >= 1e9) return '$' + (v / 1e9).toFixed(1) + 'B';
  if (v >= 1e6) return '$' + (v / 1e6).toFixed(0) + 'M';
  if (v >= 1e3) return '$' + Math.round(v / 1e3) + 'K';
  return '$' + Math.round(v);
}

function fmtShare(btc) {
  const pct = (btc / BTC_SUPPLY_CAP) * 100;
  if (!Number.isFinite(pct)) return '—';
  if (pct > 0 && pct < 0.01) return '<0.01%';
  return pct.toFixed(2) + '%';
}

function holderRowsFor(cat) {
  return cat === 'all' ? HOLDER_ORDER : HOLDER_ORDER.filter((h) => h.cat === cat);
}

function renderHolderCards() {
  const box = $('#holdCards');
  if (!box) return;
  box.innerHTML = ['company', 'etf', 'country', 'other'].map((key) => {
    const c = HOLDER_CATS[key];
    const count = c.count ? `${c.count}${c.unit}` : `주요 ${BTC_HOLDERS.filter((h) => h.cat === key).length}곳`;
    return `<button type="button" class="hold-card" data-hcat="${key}">
      <span class="hc-top"><b>${c.label}</b><em>${count}</em></span>
      <strong class="hc-btc">${fmtBtcAmt(c.total)}</strong>
      <span class="hc-sub"><i>${fmtShare(c.total)}</i><em data-hcard-val="${key}">—</em></span>
    </button>`;
  }).join('');
}

function renderHolderSource() {
  const dl = $('#holdSrcList');
  if (!dl) return;
  dl.innerHTML = ['company', 'etf', 'country', 'other'].map((key) => {
    const c = HOLDER_CATS[key];
    return `<div><dt>${c.label}</dt><dd><a href="${c.url}" target="_blank" rel="noopener noreferrer">${c.source}</a><br>${c.totalLabel} ${fmtBtcAmt(c.total)} BTC · ${c.asOf}</dd></div>`;
  }).join('');
}

function updateHolderAsOf() {
  const el = $('#holdAsOf');
  if (!el) return;
  if (state.holderCat === 'all') {
    el.innerHTML = '<b>범주별 출처·기준일이 다릅니다</b> · 보유량 내림차순';
    return;
  }
  const c = HOLDER_CATS[state.holderCat];
  el.innerHTML = `<b>${c.source}</b> · 기준일 ${c.asOf} · 보유량 내림차순`;
}

function renderHolderList() {
  const list = $('#holdList');
  if (!list) return;
  const rows = holderRowsFor(state.holderCat);
  const shown = state.holderAll ? rows.length : Math.min(rows.length, HOLDER_LIMIT);
  const all = state.holderCat === 'all';
  list.innerHTML = rows.slice(0, shown).map((h, i) => {
    const cat = HOLDER_CATS[h.cat];
    const idx = BTC_HOLDERS.indexOf(h);
    const open = state.holderOpen.has(h);
    const badge = all
      ? `<i class="hr-type is-${h.cat}">${cat.label}</i>`
      : (h.ticker ? `<em class="hr-ticker">${h.ticker}</em>` : '');
    return `<li class="hold-item${open ? ' is-open' : ''}" data-cat="${h.cat}">
      <button type="button" class="hold-row" data-holder="${idx}" aria-expanded="${open ? 'true' : 'false'}">
        <span class="hr-rank">${all ? i + 1 : HOLDER_RANK.get(h)}</span>
        <span class="hr-name"><span class="hr-title">${h.name}</span>${badge}</span>
        <span class="hr-btc">${fmtBtcAmt(h.btc)}</span>
      </button>
      <div class="hold-detail"${open ? '' : ' hidden'}>
        <dl>
          <div><dt>유형</dt><dd>${cat.label}${h.ticker ? ' · ' + h.ticker : ''}</dd></div>
          <div><dt>보유 성격</dt><dd>${h.kind || '—'}</dd></div>
          <div><dt>21M 대비</dt><dd>${fmtShare(h.btc)}</dd></div>
          <div><dt>평가액</dt><dd data-hval="${idx}">—</dd></div>
          <div><dt>출처</dt><dd>${cat.source}</dd></div>
          <div><dt>기준일</dt><dd>${cat.asOf}</dd></div>
        </dl>
        ${h.note ? `<p class="hd-note">${h.note}</p>` : ''}
      </div>
    </li>`;
  }).join('');
  const more = $('#holdMore');
  if (more) {
    const rest = rows.length - shown;
    more.hidden = state.holderAll || rest <= 0;
    more.textContent = `더 보기 (${rest}곳)`;
  }
  updateHolderValues();
}

function updateHolderValues() {
  const usd = btcUsdNow();
  $$('[data-hcard-val]').forEach((el) => {
    const c = HOLDER_CATS[el.dataset.hcardVal];
    el.textContent = usd && c ? fmtUsdCompact(c.total * usd) : '—';
  });
  $$('[data-hval]').forEach((el) => {
    const h = BTC_HOLDERS[Number(el.dataset.hval)];
    el.textContent = usd && h ? fmtUsdCompact(h.btc * usd) : '—';
  });
}

function renderHolders() {
  if (!$('#holdersBody')) return;
  const cards = $('#holdCards');
  if (cards && !cards.childElementCount) renderHolderCards();
  const src = $('#holdSrcList');
  if (src && !src.childElementCount) renderHolderSource();
  $$('#holdFilters button').forEach((b) => b.classList.toggle('on', b.dataset.hcat === state.holderCat));
  $$('#holdCards .hold-card').forEach((b) => b.classList.toggle('on', b.dataset.hcat === state.holderCat));
  updateHolderAsOf();
  renderHolderList();
}

function setAnalysisMode(mode) {
  const panel = $('#analysisPanel');
  if (!panel) return;
  const m = HOLDER_MODE_ORDER.includes(mode) ? mode : 'tech';
  panel.dataset.mode = m;
  $$('#analysisMode button').forEach((b) => {
    const on = b.dataset.mode === m;
    b.classList.toggle('active', on);
    b.setAttribute('aria-selected', on ? 'true' : 'false');
  });
  const tech = $('#techBody');
  const cyc = $('#cycleBody');
  const hold = $('#holdersBody');
  if (tech) tech.hidden = m !== 'tech';
  if (cyc) cyc.hidden = m !== 'cycle';
  if (hold) hold.hidden = m !== 'holders';
  try { localStorage.setItem(CYCLE.modeKey, m); } catch (e) { /* noop */ }
  if (m === 'cycle') updateCycle();
  if (m === 'holders') renderHolders();
}

function savedAnalysisMode() {
  try {
    const v = localStorage.getItem(CYCLE.modeKey);
    return HOLDER_MODE_ORDER.includes(v) ? v : 'tech';
  } catch (e) { return 'tech'; }
}

function fngLabel(raw) {
  const map = {
    'Extreme Fear': { ko: '극단적 공포', band: 'extreme-fear' },
    Fear: { ko: '공포', band: 'fear' },
    Neutral: { ko: '중립', band: 'neutral' },
    Greed: { ko: '탐욕', band: 'greed' },
    'Extreme Greed': { ko: '극단적 탐욕', band: 'extreme-greed' }
  };
  return map[raw] || { ko: raw || '—', band: 'neutral' };
}

/* ---------- 스캐너 ---------- */
function trendMeta(t) {
  const map = {
    up: { label: '상승', cls: 'up' },
    'weak-up': { label: '약상승', cls: 'up' },
    mixed: { label: '혼조', cls: 'mixed' },
    'weak-down': { label: '약하락', cls: 'down' },
    down: { label: '하락', cls: 'down' },
    unknown: { label: '—', cls: 'mixed' }
  };
  return map[t] || map.unknown;
}

function scannerRows() {
  let rows = state.watch.slice();
  const m = state.metrics;
  if (state.filter === 'fav') rows = rows.filter((s) => state.favs.has(s));
  else if (state.filter === 'oversold') rows = rows.filter((s) => (m.get(s)?.rsi ?? 999) <= 30);
  else if (state.filter === 'overbought') rows = rows.filter((s) => (m.get(s)?.rsi ?? -1) >= 70);
  else if (state.filter === 'surge') rows = rows.filter((s) => (m.get(s)?.volRatio ?? 0) >= 2);
  else if (state.filter === 'uptrend') rows = rows.filter((s) => ['up', 'weak-up'].includes(m.get(s)?.trend));

  if (state.sort) {
    const { key, dir } = state.sort;
    const sign = dir === 'asc' ? 1 : -1;
    rows.sort((a, b) => {
      const ta = tickerOf(a);
      const tb = tickerOf(b);
      const ma = m.get(a) || {};
      const mb = m.get(b) || {};
      let va;
      let vb;
      switch (key) {
        case 'symbol': va = a; vb = b; break;
        case 'price': va = ta?.price ?? -1; vb = tb?.price ?? -1; break;
        case 'change': va = changeOf(a) ?? -999; vb = changeOf(b) ?? -999; break;
        case 'value': va = ta?.value24h ?? -1; vb = tb?.value24h ?? -1; break;
        case 'kimchi': va = kimchiOf(a)?.pct ?? -999; vb = kimchiOf(b)?.pct ?? -999; break;
        case 'rsi': va = ma.rsi ?? -1; vb = mb.rsi ?? -1; break;
        case 'trend': va = ma.trend || ''; vb = mb.trend || ''; break;
        case 'volratio': va = ma.volRatio ?? -1; vb = mb.volRatio ?? -1; break;
        default: va = 0; vb = 0;
      }
      if (typeof va === 'string' || typeof vb === 'string') return String(va).localeCompare(String(vb)) * sign;
      return (va - vb) * sign;
    });
  } else {
    rows.sort((a, b) => {
      const fa = state.favs.has(a) ? 0 : 1;
      const fb = state.favs.has(b) ? 0 : 1;
      if (fa !== fb) return fa - fb;
      return state.watch.indexOf(a) - state.watch.indexOf(b);
    });
  }
  return rows;
}

function scannerRowHtml(sym) {
  const t = tickerOf(sym);
  const m = state.metrics.get(sym) || {};
  const k = kimchiOf(sym);
  const active = sym === state.selected;
  const fav = state.favs.has(sym);

  const price = t ? fmtPrice(t.price) : '<span class="skel"></span>';
  const ch = changeOf(sym);
  const change = t ? `<span class="pct-badge ${pctClass(ch)}">${fmtPct(ch)}</span>` : '<span class="skel"></span>';
  const value = t && Number.isFinite(t.value24h) ? fmtValue(t.value24h) : (t ? '—' : '<span class="skel"></span>');
  const kimchi = k && !k.stale ? `<span class="pct-badge ${classOf(k.pct)}">${fmtPct(k.pct)}</span>` : `<span class="flat">${k && k.stale ? '지연' : '—'}</span>`;

  const rsiCell = Number.isFinite(m.rsi)
    ? `<span class="rsi-cell"><span class="rsi-bar"><i class="${m.rsi >= 70 ? 'up' : m.rsi <= 30 ? 'down' : ''}" style="width:${Math.round(m.rsi)}%"></i></span>${m.rsi.toFixed(1)}</span>`
    : '<span class="skel"></span>';

  const tr = m.trend ? trendMeta(m.trend) : null;
  const trendCell = tr ? `<span class="trend-chip ${tr.cls}">${tr.label}</span>` : '<span class="skel"></span>';

  const vr = Number.isFinite(m.volRatio) ? m.volRatio : null;
  const volCell = vr !== null
    ? `<span class="vol-cell"><span class="bar"><i style="width:${Math.min(100, Math.round((vr / 3) * 100))}%"></i></span>${vr.toFixed(2)}×</span>`
    : '<span class="skel"></span>';

  return `<tr data-sym="${sym}" class="${active ? 'active' : ''}">
    <td><button class="star-btn${fav ? ' on' : ''}" data-star="${sym}" aria-label="${nameHtml(sym)} 관심 고정" aria-pressed="${fav}"><svg width="13" height="13"><use href="#i-star"/></svg></button></td>
    <td><div class="td-coin"><span class="sym">${esc(sym)}</span><span class="nm"><b>${nameHtml(sym)}</b><small>${englishHtml(sym)}</small></span></div></td>
    <td class="num"><b>${price}</b></td>
    <td class="num">${change}</td>
    <td class="num">${value}</td>
    <td class="num">${kimchi}</td>
    <td class="num">${rsiCell}</td>
    <td>${trendCell}</td>
    <td class="num">${volCell}</td>
    <td><canvas class="spark-canvas" data-spark="${sym}" width="96" height="26"></canvas></td>
  </tr>`;
}

function scannerTfLabel(tf) {
  return tf === '1d' ? '일봉' : tf === '4h' ? '4시간봉' : '1시간봉';
}

function renderScanner() {
  const rows = scannerRows();
  $('#scannerBody').innerHTML = rows.map(scannerRowHtml).join('');
  drawSparks();
  const basis = scannerTfLabel(state.scannerTf);
  const basisEl = $('#scannerBasis');
  if (basisEl) basisEl.textContent = `빗썸 ${basis}`;
  const qb = $('#scannerQuoteBasis');
  if (qb) qb.textContent = quoteBasis();
  const fc = $('#scannerFoldCount');
  if (fc) fc.textContent = `${rows.length}개`;
  const note = $('#scannerNote');
  if (note) {
    note.textContent = `관심종목 ${state.watch.length}개 · 업비트 원화 마켓 ${state.markets.length || '—'}개 중 검색으로 추가 · 지표 기준: 빗썸 ${basis}(시세 기준 ${sourceName(state.tickerSource)}) · 지표는 표가 화면에 보일 때 순차로 불러옵니다.`;
  }
  $$('#scannerTable th.sortable').forEach((th) => {
    th.removeAttribute('data-dir');
    if (state.sort && state.sort.key === th.dataset.sort) th.dataset.dir = state.sort.dir;
  });
}

function drawSparks() {
  $$('#scannerBody canvas[data-spark]').forEach(drawSpark);
}

function patchScannerRow(sym) {
  const row = $(`#scannerBody tr[data-sym="${sym}"]`);
  if (!row) return;
  const tmp = document.createElement('tbody');
  tmp.innerHTML = scannerRowHtml(sym);
  const next = tmp.firstElementChild;
  if (next) row.replaceWith(next);
  const cv = $(`#scannerBody canvas[data-spark="${sym}"]`);
  if (cv) drawSpark(cv);
}

/* ---------- 지표 계산 ---------- */
function trendFor(closes) {
  // 봉이 적으면 짧은 이동평균으로 추세를 판정(60봉 미만에서도 유효)
  const opts = closes.length < 80 ? { fast: 5, slow: 20, long: 60 } : { fast: 20, slow: 60, long: 120 };
  return trendOf(closes, opts);
}

function limited(items, limit, worker) {
  let idx = 0;
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (idx < items.length) {
      const item = items[idx++];
      try { await worker(item); } catch (e) { /* 개별 실패는 건너뜀 */ }
    }
  });
  return Promise.all(runners);
}

async function computeMetrics(sym, tf) {
  const interval = tf === '1d' ? '24h' : '1h';
  const base = await getBithumbCandles(sym, interval);
  const bars = tf === '4h' ? aggregate(base, 4) : base;
  const closes = bars.map((b) => b.c);
  const rsiSeries = rsi(closes, 14);
  const r = [...rsiSeries].reverse().find((v) => v !== null);
  const trend = trendFor(closes).state;
  const vr = volumeRatio(bars);
  // 스파크라인은 같은 캔들의 최근 24봉(추가 요청 없음)
  const spark = bars.slice(-24).map((b) => b.c);
  const t = tickerOf(sym);
  const change24h = t && Number.isFinite(t.changeRate) ? t.changeRate : null;
  return {
    rsi: Number.isFinite(r) ? r : null,
    trend,
    volRatio: vr,
    spark,
    change24h,
    at: Date.now()
  };
}

async function refreshMetrics({ force = false } = {}) {
  if (!state.scannerVisible && !force) return;
  if (state.metricsRunning) return;
  state.metricsRunning = true;
  try {
    const symbols = state.watch.slice();
    const tf = state.scannerTf;
    await limited(symbols, 2, async (sym) => {
      const cached = state.metrics.get(sym);
      if (!force && cached && cached.tf === tf && Date.now() - cached.at < 180000) return;
      try {
        const m = await computeMetrics(sym, tf);
        state.metrics.set(sym, { ...m, tf });
        patchScannerRow(sym);
      } catch (e) { /* 개별 실패는 다음 주기 */ }
    });
    state.lastMetricsRefresh = Date.now();
  } finally {
    state.metricsRunning = false;
    if ($('#statusModal') && !$('#statusModal').hidden) renderStatusSheet();
  }
}

/* ---------- 분석 패널 ---------- */
let lastAnalysis = null;

function updateAnalysis(bars, tf) {
  if (!bars || bars.length < 30) return;
  const closes = bars.map((b) => b.c);
  const last = bars[bars.length - 1];
  const rsiSeries = rsi(closes, 14);
  const r = [...rsiSeries].reverse().find((v) => v !== null) ?? null;
  const macdRes = macd(closes);
  const mi = closes.length - 1;
  const macdVal = macdRes.macd[mi];
  const signalVal = macdRes.signal[mi];
  const histVal = macdRes.hist[mi];
  const bb = bollinger(closes, 20, 2);
  const percentB = bb.percentB[mi];
  const width = bb.bandwidth[mi];
  const widthPct = percentile(bb.bandwidth.slice(-120), width);
  const atrSeries = atr(bars, 14);
  const atrVal = [...atrSeries].reverse().find((v) => v !== null) ?? null;
  const trend = trendFor(closes);
  const vr = volumeRatio(bars, 20);
  const fng = state.fng;

  lastAnalysis = { r, macdVal, signalVal, histVal, percentB, width, widthPct, atrVal, trend, vr, tf, price: last.c };
  $('#analysisTf').textContent = TF_LABEL[tf] || tf;
  const srcLine = $('#analysisSource');
  if (srcLine) {
    srcLine.textContent = `기준 ${sourceName(state.chartSource)} ${TF_LABEL[tf] || tf} 캔들 ${fmtStamp(state.chartAt)}${state.chartFallback ? ' (대체)' : ''}${state.chartStale ? ' · 지연(마지막 정상값)' : ''} · 자동 계산된 상태 요약이며 매매 신호가 아닙니다`;
  }

  /* 5축 */
  const setAxis = (axis, label, cls, note) => {
    const row = $(`.axis-row[data-axis="${axis}"]`);
    if (!row) return;
    const badge = row.querySelector('.axis-badge');
    badge.textContent = label;
    badge.className = 'axis-badge ' + (cls || '');
    row.querySelector('.axis-note').textContent = note;
  };

  const tr = trendMeta(trend.state);
  const maNote = trend.fast !== null && trend.slow !== null
    ? `현재가 ${trend.price > trend.fast ? '>' : '<'} MA20 ${trend.fast > trend.slow ? '>' : '<'} MA60`
    : '이동평균 계산 중';
  setAxis('trend', tr.label, tr.cls, maNote);

  let momLabel = '중립 구간';
  let momCls = '';
  if (Number.isFinite(r) && Number.isFinite(histVal)) {
    if (r >= 55 && histVal > 0) { momLabel = '상승 구간'; momCls = 'up'; }
    else if (r <= 45 && histVal < 0) { momLabel = '하락 구간'; momCls = 'down'; }
    else if (r >= 55) { momLabel = '상승 구간'; momCls = 'up'; }
    else if (r <= 45) { momLabel = '하락 구간'; momCls = 'down'; }
  }
  setAxis('momentum', momLabel, momCls, `RSI ${Number.isFinite(r) ? r.toFixed(1) : '—'} · MACD ${Number.isFinite(histVal) ? (histVal > 0 ? '+' : '') + fmtCompact(histVal) : '—'}`);

  let volLabel = '보통';
  let volCls = '';
  if (Number.isFinite(widthPct)) {
    if (widthPct >= 70) { volLabel = '확대'; volCls = 'warn'; }
    else if (widthPct <= 30) { volLabel = '수축'; volCls = ''; }
  }
  setAxis('volatility', volLabel, volCls, `밴드폭 ${Number.isFinite(width) ? width.toFixed(2) + '%' : '—'} · 상위 ${Number.isFinite(widthPct) ? Math.round(widthPct) : '—'}%`);

  const vc = classifyVolume(vr);
  const volMap = { low: { cls: 'down', label: '감소' }, normal: { cls: '', label: '보통' }, high: { cls: 'up', label: '증가' }, surge: { cls: 'warn', label: '급증' }, unknown: { cls: '', label: '—' } };
  setAxis('volume', volMap[vc.key].label, volMap[vc.key].cls, Number.isFinite(vr) ? `20봉 평균 대비 ${vr.toFixed(2)}배` : '거래량 부족');

  if (fng) {
    const fl = fngLabel(fng.now.label);
    const cls = fng.now.value >= 55 ? 'up' : fng.now.value <= 45 ? 'down' : '';
    setAxis('sentiment', fl.ko, cls, `시장 전체 ${fng.now.value}점`);
  }

  /* 요약 문장 */
  const parts = [];
  parts.push(`이동평균 배열은 ${tr.label} 흐름입니다.`);
  if (Number.isFinite(r)) {
    if (r >= 70) parts.push(`RSI ${r.toFixed(1)}로 과매수 구간이지만 강한 추세에서는 오래 지속될 수 있습니다.`);
    else if (r <= 30) parts.push(`RSI ${r.toFixed(1)}로 과매도 구간이며 반등 여부는 거래량으로 확인해야 합니다.`);
    else parts.push(`RSI ${r.toFixed(1)}는 중립권입니다.`);
  }
  if (Number.isFinite(histVal)) parts.push(`MACD 히스토그램은 ${histVal > 0 ? '양수' : histVal < 0 ? '음수' : '0'}로 ${histVal > 0 ? '단기 상승 압력' : '단기 하락 압력'}을 보입니다.`);
  if (Number.isFinite(vr)) parts.push(`거래량은 20봉 평균의 ${vr.toFixed(2)}배입니다.`);
  if (Number.isFinite(widthPct)) parts.push(`변동성은 최근 대비 ${volLabel} 상태입니다.`);
  $('#axisSummary').textContent = parts.join(' ');

  /* RSI 게이지 */
  if (Number.isFinite(r)) {
    const deg = r * 1.8 - 90;
    $('#rsiNeedle').setAttribute('transform', `rotate(${deg} 100 100)`);
    const rad = (deg * Math.PI) / 180;
    const knob = $('#rsiKnob');
    knob.setAttribute('cx', (100 + 66 * Math.sin(rad)).toFixed(2));
    knob.setAttribute('cy', (100 - 66 * Math.cos(rad)).toFixed(2));
    $('#rsiValue').textContent = r.toFixed(1);
    $('#rsiValue').className = r >= 70 ? 'up' : r <= 30 ? 'down' : '';
    $('#rsiNote').textContent = r >= 70
      ? '70 이상 과매수 구간입니다. 강한 상승 추세에서는 이 상태가 길게 이어질 수 있어 단독 판단 근거로 쓰지 않습니다.'
      : r <= 30
        ? '30 이하 과매도 구간입니다. 하락 추세에서는 반등 없이 이어질 수 있어 거래량·추세 확인이 필요합니다.'
        : '30~70 중립 구간입니다. 방향성은 MACD와 이동평균 배열로 함께 확인합니다.';
  } else {
    $('#rsiValue').textContent = '—';
  }

  /* MACD · 볼린저 · ATR */
  const macdEl = $('#macdValue');
  macdEl.textContent = Number.isFinite(macdVal) ? fmtCompact(macdVal) : '—';
  macdEl.className = Number.isFinite(histVal) ? classOf(histVal) : '';
  $('#macdSignal').textContent = Number.isFinite(signalVal) ? `시그널 ${fmtCompact(signalVal)} · 히스토 ${Number.isFinite(histVal) ? (histVal > 0 ? '+' : '') + fmtCompact(histVal) : '—'}` : '—';

  const bbEl = $('#bbValue');
  bbEl.textContent = Number.isFinite(percentB) ? (percentB * 100).toFixed(0) + '%' : '—';
  bbEl.className = Number.isFinite(percentB) ? (percentB > 1 ? 'up' : percentB < 0 ? 'down' : '') : '';
  $('#bbNote').textContent = Number.isFinite(percentB)
    ? (percentB > 1 ? '상단 밴드 돌파' : percentB < 0 ? '하단 밴드 이탈' : percentB >= 0.8 ? '상단 근접' : percentB <= 0.2 ? '하단 근접' : '밴드 중간')
    : '—';
  $('#bbWidth').textContent = Number.isFinite(width) ? width.toFixed(2) + '%' : '—';
  $('#bbWidthNote').textContent = Number.isFinite(widthPct) ? `최근 120봉 중 상위 ${Math.round(widthPct)}%` : '—';

  $('#atrValue').textContent = Number.isFinite(atrVal) ? fmtPrice(atrVal) : '—';
  $('#atrNote').textContent = Number.isFinite(atrVal) && last.c ? `현재가의 ${((atrVal / last.c) * 100).toFixed(2)}%` : '—';

  /* 스토캐스틱 RSI */
  const st = stochRsi(closes, 14, 14, 3, 3);
  const kNow = [...st.k].reverse().find((v) => v !== null);
  const dNow = [...st.d].reverse().find((v) => v !== null);
  const stochEl = $('#stochValue');
  if (stochEl) {
    if (Number.isFinite(kNow)) {
      stochEl.textContent = `K ${kNow.toFixed(1)}`;
      stochEl.className = kNow >= 80 ? 'up' : kNow <= 20 ? 'down' : '';
      $('#stochNote').textContent = Number.isFinite(dNow)
        ? `D ${dNow.toFixed(1)} · ${kNow >= 80 ? '과매수권' : kNow <= 20 ? '과매도권' : '중립'} · ${kNow >= dNow ? 'K>D' : 'K<D'}`
        : '—';
      $('#stochValue').title = 'RSI(14)를 14구간으로 정규화한 %K를 3봉 평활, %D는 %K를 다시 3봉 평활한 값(14·14·3·3).';
    } else {
      stochEl.textContent = '—';
      stochEl.className = '';
      $('#stochNote').textContent = '봉 부족';
    }
  }

  /* 공포·탐욕 */
  if (fng && !window.CryptoMetrics) {
    $('#fngValue').textContent = `${fng.now.value} · ${fngLabel(fng.now.label).ko}${fng.stale ? ' (지연)' : ''}`;
    $('#fngNeedle').style.left = `${Math.max(2, Math.min(98, fng.now.value))}%`;
    $('#fngHistory').innerHTML = fng.history.map((d) => {
      const band = fngLabel(d.label).band;
      return `<i data-band="${band}" style="height:${Math.max(6, d.value)}%" title="${new Date(d.t).toLocaleDateString('ko-KR')} · ${d.value} ${fngLabel(d.label).ko}"></i>`;
    }).join('');
  }

  renderLegend();
}

/* ---------- 멀티 타임프레임 ---------- */
async function loadMtf(sym) {
  const chips = $$('#mtfRow span');
  chips.forEach((c) => { c.className = ''; c.querySelector('b').textContent = '…'; });
  try {
    const h1 = await getBithumbCandles(sym, '1h');
    const sets = { '1h': h1, '4h': aggregate(h1, 4) };
    try {
      const d1 = await getBithumbCandles(sym, '24h');
      sets['1d'] = d1;
      sets['1w'] = aggregate(d1, 7);
    } catch (e) { /* 일봉 없으면 생략 */ }
    if (state.selected !== sym) return;
    chips.forEach((chip) => {
      const bars = sets[chip.dataset.mtf];
      if (!bars || bars.length < 25) { chip.querySelector('b').textContent = '—'; return; }
      const t = trendFor(bars.map((b) => b.c));
      const meta = trendMeta(t.state);
      chip.className = meta.cls;
      chip.querySelector('b').textContent = meta.label;
    });
  } catch (e) {
    chips.forEach((c) => { c.querySelector('b').textContent = '—'; });
  }
}

/* ---------- 시세 ---------- */
// Render available snapshot rows immediately; absent symbols may still await direct API.
function applyTickerView(map,markets,partial=false){
  if(partial){
    map.forEach((v,k)=>state.tickers.set(k,v));
    state.tickerSource=map.source||state.tickerSource;state.tickerFallback=!!map.fallback;
    state.tickerStale=!!map.stale;state.tickerSnapshot=!!map.snapshot;
    state.tickerSnapshotAt=map.snapshotAt||0;state.tickerMixed=!!map.mixed;state.tickerOfflineSnapshot=!!map.offline;
    state.lastTickAt=map.fetchedAt||state.lastTickAt;
    refreshLiveBadge();state.watch.forEach(sym=>{patchWatchRow(sym);patchScannerRow(sym)});
    updateMarketBar();updateChartHeader();
    const stamp=$('#watchStamp');if(stamp)stamp.textContent=quoteBasis();
    window.CryptoPortfolio?.refresh?.();return;
  }
    for(const m of markets){if(!map.has(m)&&state.tickers.has(m)){const old=state.tickers.get(m);state.tickers.set(m,{...old,stale:true});}}
    map.forEach((v, k) => state.tickers.set(k, v));
    state.tickerSource = map.source || (map.values().next().value?.source) || 'bithumb';
    state.tickerFallback = !!map.fallback;
    state.tickerStale = !!map.stale;
    state.tickerSnapshot = !!map.snapshot; state.tickerSnapshotAt=map.snapshotAt||0; state.tickerMixed=!!map.mixed; state.tickerOfflineSnapshot=!!map.offline;
    state.failures = 0;
    state.lastTickAt = map.fetchedAt || Math.min(...[...map.values()].map(t=>t.fetchedAt||Date.now()));
    refreshLiveBadge();
    state.watch.forEach((sym) => { patchWatchRow(sym); patchScannerRow(sym); });
    updateMarketBar();
    updateChartHeader();
    const st = $('#watchStamp');
    if (st) st.textContent = quoteBasis();
    const su = $('#statusUpdate');
    if (su) su.textContent = quoteBasis();
    const ss = $('#statusSource');
    if (ss) ss.textContent = `출처 ${quoteBasis()} · 차트 ${sourceName(state.chartSource)}${state.chartFallback ? '(대체)' : ''}`;
 }
async function refreshTickers({ force = false } = {}) {
  const extra = trade ? trade.extraSymbols() : [];
  const portfolio = window.CryptoPortfolio?.symbols?.() || [];
  const markets = [...new Set([...state.watch, ...extra, ...portfolio, state.selected])].map((s) => 'KRW-' + s);
  try {
    const map = window.CryptoSnapshot ? await window.CryptoSnapshot.loadTickers(markets, state.marketMap, state.sourcePref, getTickers, {force,onPartial:map=>applyTickerView(map,markets,true)}) : await getTickers(markets, state.marketMap);
    if (!map || !map.size) throw new Error('시세 없음');
    applyTickerView(map,markets);
    // 캔들과 같은 거래소 시세일 때만 마지막 봉을 실시간으로 갱신(거래소 혼합 방지)
    if (chart && state.chartBars.length) {
      const t = tickerOf(state.selected);
      if (t && !t.snapshot && !t.stale && t.source === state.chartSource && !state.chartStale && chart.symbol === state.selected && chart.tf === state.tf) {
        chart.updateLastPrice(t.price);
        renderLegend();
      }
    }
    if (state.chartBars.length) updateRefStrip(state.chartBars, state.tf);
    updateCompare();
    // Existing threshold alerts must use recent directly fetched quotes, never a 10-minute snapshot.
    if (trade) {
      state.alertTickers = new Map([...map].filter(([,v])=>!v.snapshot&&!v.stale));
      const alertMarkets=[...new Set(trade.alerts.filter(a=>!a.firedAt).map(a=>'KRW-'+a.sym))].filter(m=>!state.alertTickers.has(m));
      if(alertMarkets.length) { try { const live=await getTickers(alertMarkets,state.marketMap); if(!live.stale)live.forEach((t,m)=>state.alertTickers.set(m,t)); } catch(e){} }
      trade.onTick();
    }
    window.CryptoPortfolio?.refresh?.();
    if ($('#statusModal') && !$('#statusModal').hidden) renderStatusSheet();
  } catch (e) {
    state.failures++;
    state.alertTickers.clear();
    state.tickers.forEach((t,m)=>state.tickers.set(m,{...t,stale:true}));
    window.CryptoPortfolio?.refresh?.();
    if (!navigator.onLine) setLive('offline');
    else if (state.failures > 2) setLive('stale', '시세 갱신이 지연되고 있습니다. 자동으로 다시 시도합니다.');
    else setLive('stale', '시세 갱신에 실패해 마지막 값을 유지합니다. 자동으로 다시 시도합니다.');
  }
}

/* ---------- 부가 데이터 ---------- */
async function loadExtras() {
  try { const snap=await window.CryptoSnapshot?.load?.();const f=snap?.fx;const at=Date.parse(f?.updated_at);if(Number.isFinite(f?.usd_krw)&&f.usd_krw>0&&Number.isFinite(at)&&Date.now()-at<=48*3600000&&at<=Date.now()+60000)state.fx={rate:f.usd_krw,at,source:'open.er-api',stale:Date.now()-at>24*3600000};else state.fx=await getFx(); } catch(e){}
  if(!window.CryptoMetrics)try { state.fng = await getFearGreed(); } catch (e) { /* noop */ }
  await refreshUsd();
  updateMarketBar();
  updateCompare();
  if (state.chartBars.length) {
    updateAnalysis(state.chartBars, state.tf);
    updateChartHeader();
  }
}

async function refreshUsd() {
  try {
    const next = await getUsdPrices(state.watch);
    if (next && next.size) state.usd = next;
  } catch (e) { /* noop */ }
  state.watch.forEach((sym) => patchScannerRow(sym));
  updateMarketBar();
  updateChartHeader();
  if (state.chartBars.length) updateRefStrip(state.chartBars, state.tf);
  if ($('#statusModal') && !$('#statusModal').hidden) renderStatusSheet();
}

/* ---------- 모바일 화면 전환 ---------- */
function setMobileView(view, { scroll = true } = {}) {
  if (!MVIEWS.includes(view)) view = 'market';
  state.mview = view;
  document.body.dataset.mview = view;
  $$('.mobile-nav button').forEach((b) => {
    const on = b.dataset.view === view;
    b.classList.toggle('active', on);
    b.setAttribute('aria-current', on ? 'page' : 'false');
  });
  saveMobileView();
  if (isMobile()) {
    if (view === 'chart' && chart) {
      setTimeout(() => { try { chart._resize(); chart.render(); } catch (e) { /* noop */ } }, 30);
    }
    if (view === 'analysis' && !state.futuresLoaded) {
      // 분석 탭에 들어오면 선물 패널이 보이는지 관찰자가 판단한다
    }
    if (scroll) window.scrollTo({ top: 0, behavior: 'auto' });
  }
  try {
    const url = new URL(location.href);
    if (isMobile()) url.searchParams.set('view', view); else url.searchParams.delete('view');
    history.replaceState(null, '', url.pathname + (url.search || '') + url.hash);
  } catch (e) { /* noop */ }
}

/* ---------- 접기(모바일) ---------- */
function syncMobileFolds() {
  const mobile = isMobile();
  $$('details.fold-mobile').forEach((d) => {
    if (!mobile) { d.open = true; return; }
    if (!d.dataset.userSet) d.open = false;
  });
}

/* ---------- URL 파라미터 (?coin=BTC&tf=1h&mode=pro · #scanner) ---------- */
function applyUrlParams() {
  let params;
  try { params = new URLSearchParams(location.search); } catch (e) { return; }
  const coin = (params.get('coin') || params.get('symbol') || '').trim().toUpperCase();
  const tf = params.get('tf');
  if (tf && TF_LABEL[tf]) {
    state.tf = tf;
    $$('#tfTabs button').forEach((b) => { const on = b.dataset.tf === tf; b.classList.toggle('active', on); b.setAttribute('aria-selected', String(on)); });
  }
  const mode = params.get('mode');
  if (mode === 'pro' || mode === 'classic') {
    setTimeout(() => { try { chart.setMode(mode, { save: true }); } catch (e) { /* noop */ } }, 0);
  }
  const view = params.get('view');
  if (view && MVIEWS.includes(view)) state.mview = view;
  if(params.get('tab')==='portfolio'&&trade){trade.setTab('portfolio');state.mview='trade';}
  if (coin && /^[A-Z0-9]{1,12}$/.test(coin)) {
    state.selected = coin;
    if (!state.watch.includes(coin)) { state.watch.unshift(coin); saveWatch(); }
  }
  if (location.hash === '#scanner') {
    state.mview = 'market';
    setTimeout(() => { $('#scannerPanel')?.scrollIntoView({ block: 'start' }); }, 120);
  }
  document.body.dataset.mview = state.mview;
}

function syncUrl() {
  try {
    const url = new URL(location.href);
    url.searchParams.set('coin', state.selected);
    url.searchParams.set('tf', state.tf);
    if (isMobile() && state.mview) url.searchParams.set('view', state.mview);
    else url.searchParams.delete('view');
    history.replaceState(null, '', url.pathname + (url.search || '') + url.hash);
  } catch (e) { /* noop */ }
}

/* ---------- 코인 선택 ---------- */
function selectCoin(sym, { scroll = false, gotoChart = false } = {}) {
  if (!sym) return;
  state.selected = sym;
  state.otherTicker = null;
  state.otherTickerFor = null;
  renderWatch();
  renderScanner();
  updateChartHeader();
  updateCompare();
  loadChart();
  loadMtf(sym);
  scheduleOtherExchange(1200);
  if (state.futuresVisible) refreshFutures();
  if (trade) trade.onSelect();
  syncUrl();
  if (gotoChart && isMobile()) {
    setMobileView('chart', { scroll: true });
  } else if (scroll && isMobile()) {
    setMobileView('chart', { scroll: true });
  } else if (scroll) {
    $('#chartPanel').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

function addCoin(sym) {
  if (!state.watch.includes(sym)) {
    state.watch.push(sym);
    saveWatch();
  }
  state.favs.add(sym);
  saveFavs();
  renderWatch();
  refreshTickers();
  if (state.scannerVisible) refreshMetrics();
  refreshUsd();
  selectCoin(sym, { gotoChart: true });
}

function removeCoin(sym) {
  state.watch = state.watch.filter((s) => s !== sym);
  state.favs.delete(sym);
  saveWatch();
  saveFavs();
  if (state.selected === sym) state.selected = state.watch[0] || 'BTC';
  renderWatch();
  renderScanner();
  selectCoin(state.selected);
}

function toggleFav(sym) {
  if (state.favs.has(sym)) state.favs.delete(sym); else state.favs.add(sym);
  saveFavs();
  renderWatch();
  renderScanner();
}

/* ---------- 모달 ---------- */
function openModal(id) {
  const m = $(id);
  m.hidden = false;
  const focusable = m.querySelector('input, button, select');
  if (focusable) setTimeout(() => focusable.focus(), 30);
}
function closeModal(m) { m.hidden = true; }

function renderSearchResults(q = '') {
  const query = q.trim().toLowerCase();
  const list = state.markets
    .filter((m) => !query || m.symbol.toLowerCase().includes(query) || m.korean.toLowerCase().includes(query) || m.english.toLowerCase().includes(query))
    .sort((a, b) => a.korean.localeCompare(b.korean, 'ko'))
    .slice(0, 80);
  const box = $('#searchResults');
  if (!list.length) {
    box.innerHTML = '<li class="empty-note">검색 결과가 없습니다. 심볼(예: SUI)이나 한글 이름으로 검색해 보세요.</li>';
    return;
  }
  box.innerHTML = list.map((m) => {
    const inWatch = state.watch.includes(m.symbol);
    const t = tickerOf(m.symbol);
    return `<li><button data-add="${inWatch ? '' : esc(m.symbol)}" data-remove="${inWatch ? esc(m.symbol) : ''}">
      <span class="sym">${esc(m.symbol)}</span>
      <span class="nm"><b>${esc(m.korean)}</b><small>${esc(m.english)} · KRW</small></span>
      <span class="pr">${inWatch ? '관심종목 · 제거' : t ? fmtPrice(t.price) : '추가'}</span>
    </button></li>`;
  }).join('');
}

/* ---------- 상태 시트 ---------- */
function stateBadge(kind) {
  return `<span class="st-badge st-${kind}">${STATE_LABEL[kind] || kind}</span>`;
}

function renderStatusSheet() {
  const box = $('#statusList');
  if (!box) return;
  const now = Date.now();
  const rows = [];
  const add = (label, kind, source, at, note = '') => rows.push({ label, kind, source, at, note });
  const fresh = (at, limitMs) => (at ? (now - at > limitMs ? 'stale' : 'ok') : 'idle');

  add('관심종목 시세', state.liveKind, state.tickerSource ? quoteBasis() : '—', state.lastTickAt,
    state.tickerStale ? '마지막 정상값(지연)' : `자동 갱신 ${state.autoInt ? state.autoInt + '초' : '꺼짐'}`);
  add('차트 캔들', state.chartStale ? 'stale' : state.chartFallback ? 'fallback' : (state.chartBars.length ? 'ok' : 'idle'), sourceName(state.chartSource),
    state.chartAt, state.chartStale ? '마지막 정상 캔들 표시 중' : (TF_LABEL[state.tf] || state.tf));

  const metricAt = Math.max(0, ...[...state.metrics.values()].map((m) => m.at || 0));
  add('스캐너 지표', fresh(metricAt, 10 * 60 * 1000), '빗썸 캔들', metricAt, metricAt ? `${scannerTfLabel(state.scannerTf)} · ${state.metrics.size}종목` : '표가 화면에 보일 때 불러옴');

  const usdEntries = [...state.usd.values()].filter((e) => e && e.at);
  const usdAt = usdEntries.length ? Math.max(...usdEntries.map((e) => e.at)) : 0;
  const usdSrc = usdEntries.length ? [...new Set(usdEntries.map((e) => usdSourceLabel(e.source)))].join('·') : '—';
  add('해외 USD 가격', fresh(usdAt, 5 * 60 * 1000), usdSrc, usdAt, usdSrc.includes('USDT') ? 'USDT 기준 포함(테더 괴리)' : '');

  add('USD/KRW 환율', state.fx && state.fx.rate ? (state.fx.stale ? 'stale' : 'ok') : 'idle', state.fx ? fxSourceLabel(state.fx.source) : '—', state.fx ? state.fx.at : 0,
    state.fx && state.fx.source === 'upbit-usdt' ? '달러 대신 업비트 USDT 원화가(대체)' : '1시간 캐시');
  add('공포·탐욕 지수', state.fng ? (state.fng.stale ? 'stale' : 'ok') : 'idle', 'Alternative.me', state.fng ? state.fng.at : 0, '30분 갱신');
  add('전체 시장(도미넌스·시총)', state.global ? (state.global.stale ? 'stale' : state.global.fallback ? 'fallback' : 'ok') : 'idle', state.global ? sourceName(state.global.source) : 'CoinGecko', state.global ? state.global.at : 0, state.global && state.global.fallback ? 'CoinGecko 한도 시 대체 · 12분 캐시' : '12분 캐시');
  add('선물·청산', state.futuresAt ? fresh(state.futuresAt, 5 * 60 * 1000) : 'idle', 'OKX', state.futuresAt || 0, state.futuresLoaded ? 'OKX 한 거래소 기준' : '패널이 보일 때 호출');

  const bs = trade && trade.bookStatus ? trade.bookStatus() : null;
  if (bs) add('호가·체결', bs.state, bs.source, bs.at, bs.detail);

  const health = state.health && Object.keys(state.health).length ? state.health : getApiHealth();
  Object.values(health).forEach((h) => {
    const kind = h.state === 'ok' ? 'ok' : h.state === 'limited' ? 'fallback' : h.state === 'error' ? 'offline' : 'idle';
    let note = h.lastError || '';
    if (h.blockedUntil > now) note = `요청 한도로 ${Math.ceil((h.blockedUntil - now) / 1000)}초간 쉬는 중 · 자동 재시도`;
    else if (h.host === 'api.upbit.com') note = (note ? note + ' · ' : '') + '정책상 10초당 1회만 호출';
    add(`${h.label} API`, kind, `요청 ${h.requests}회 · 실패 ${h.failures}회`, h.lastOk, note);
  });

  box.innerHTML = rows.map((r) => `<div class="st-row">
    <div class="st-main"><b>${esc(r.label)}</b>${stateBadge(r.kind)}</div>
    <div class="st-sub"><span>${esc(r.source)}</span><span>${r.at ? fmtStamp(r.at) : '기록 없음'}</span></div>
    ${r.note ? `<div class="st-note">${esc(r.note)}</div>` : ''}
  </div>`).join('');
}

/* ---------- 초기화 ---------- */
function bindEvents() {
  $('#liveState').addEventListener('click', () => {
    renderStatusSheet();
    openModal('#statusModal');
  });
  $('#openStatusInline')?.addEventListener('click', () => {
    renderStatusSheet();
    openModal('#statusModal');
  });

  $('#watchList').addEventListener('click', (e) => {
    const star = e.target.closest('[data-star]');
    if (star) { e.stopPropagation(); toggleFav(star.dataset.star); return; }
    const item = e.target.closest('[data-sym]');
    if (item) selectCoin(item.dataset.sym, { gotoChart: isMobile() });
  });

  $('#scannerBody').addEventListener('click', (e) => {
    const star = e.target.closest('[data-star]');
    if (star) { e.stopPropagation(); toggleFav(star.dataset.star); return; }
    const row = e.target.closest('tr[data-sym]');
    if (row) selectCoin(row.dataset.sym, { scroll: true });
  });

  $('#watchFilter').addEventListener('input', (e) => {
    state.filterText = e.target.value;
    renderWatch();
  });

  $('#tfTabs').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-tf]');
    if (!btn) return;
    state.tf = btn.dataset.tf;
    $$('#tfTabs button').forEach((b) => { b.classList.toggle('active', b === btn); b.setAttribute('aria-selected', String(b === btn)); });
    loadChart();
    syncUrl();
  });

  $('#overlayToggles').addEventListener('click', (e) => {
    const btn = e.target.closest('button');
    if (!btn) return;
    btn.classList.toggle('on');
    const on = btn.classList.contains('on');
    if (btn.dataset.ma) {
      chart.setOverlays({ ['ma' + btn.dataset.ma]: on });
    } else if (btn.dataset.ind === 'bb') {
      chart.setOverlays({ bb: on });
    } else if (btn.dataset.ind === 'pivot') {
      chart.setOverlays({ pivot: on });
    } else if (btn.dataset.ind === 'volume') {
      chart.setOverlays({ volume: on });
      chart._resize();
      chart.render();
    }
    renderLegend();
  });

  $('#chartReset').addEventListener('click', () => chart.resetView());

  // 다시 시도 버튼(차트·상태 카드)
  document.addEventListener('click', (e) => {
    const retry = e.target.closest('[data-retry]');
    if (!retry) return;
    const what = retry.dataset.retry;
    if (what === 'chart') loadChart({ force: true });
    else if (what === 'tickers') refreshTickers({ force: true });
    else if (what === 'futures') refreshFutures();
  });

  $('#radarTabs').addEventListener('click', (e) => {
    const b = e.target.closest('[data-rank]');
    if (!b) return;
    setRadarView(b.dataset.rank);
  });

  $('#radarGrid').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-rank-sym]');
    if (!btn) return;
    const sym = btn.dataset.rankSym;
    if (state.watch.includes(sym)) selectCoin(sym, { scroll: true });
    else addCoin(sym);
  });

  $('#futFeed').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-fut-sym]');
    if (!btn) return;
    const sym = btn.dataset.futSym;
    if (state.watch.includes(sym)) selectCoin(sym, { scroll: true });
    else addCoin(sym);
  });

  $('#refreshBtn').addEventListener('click', async () => {
    const btn = $('#refreshBtn');
    btn.classList.add('spin');
    setLive('connecting');
    await refreshTickers({ force: true });
    await loadChart({ force: true });
    if (state.scannerVisible) await refreshMetrics({ force: true });
    await refreshUsd();
    refreshMarket({ force: true });
    if (state.futuresVisible) refreshFutures();
    scheduleOtherExchange(0);
    updateMarketBar();
    updateChartHeader();
    refreshLiveBadge();
    setTimeout(() => btn.classList.remove('spin'), 600);
  });

  $('#themeBtn').addEventListener('click', () => {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    saveSettings();
    applyTheme();
  });

  $('#settingsBtn').addEventListener('click', () => openModal('#settingsModal'));
  $('#searchBtn').addEventListener('click', () => { openModal('#searchModal'); renderSearchResults($('#searchInput').value); });
  $('#addCoinBtn').addEventListener('click', () => { openModal('#searchModal'); renderSearchResults(''); });

  $$('[data-close]').forEach((b) => b.addEventListener('click', () => closeModal(b.closest('.modal'))));
  $$('.modal').forEach((m) => m.addEventListener('click', (e) => { if (e.target === m) closeModal(m); }));

  $('#searchInput').addEventListener('input', (e) => renderSearchResults(e.target.value));
  $('#searchResults').addEventListener('click', (e) => {
    const btn = e.target.closest('button');
    if (!btn) return;
    if (btn.dataset.add) { addCoin(btn.dataset.add); closeModal($('#searchModal')); }
    else if (btn.dataset.remove) { removeCoin(btn.dataset.remove); renderSearchResults($('#searchInput').value); }
  });

  $('#analysisMode').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-mode]');
    if (b) setAnalysisMode(b.dataset.mode);
  });
  $('#analysisMode').addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const cur = $('#analysisPanel').dataset.mode || 'tech';
    const i = HOLDER_MODE_ORDER.indexOf(cur);
    const step = e.key === 'ArrowRight' ? 1 : -1;
    setAnalysisMode(HOLDER_MODE_ORDER[(i + step + HOLDER_MODE_ORDER.length) % HOLDER_MODE_ORDER.length]);
    $('#analysisMode button.active')?.focus();
  });

  $('#holdFilters').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-hcat]');
    if (!b) return;
    state.holderCat = b.dataset.hcat;
    state.holderAll = false;
    state.holderOpen.clear();
    renderHolders();
  });

  $('#holdCards').addEventListener('click', (e) => {
    const b = e.target.closest('[data-hcat]');
    if (!b) return;
    state.holderCat = state.holderCat === b.dataset.hcat ? 'all' : b.dataset.hcat;
    state.holderAll = false;
    state.holderOpen.clear();
    renderHolders();
  });

  $('#holdList').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-holder]');
    if (!btn) return;
    const h = BTC_HOLDERS[Number(btn.dataset.holder)];
    if (!h) return;
    if (state.holderOpen.has(h)) state.holderOpen.delete(h);
    else state.holderOpen.add(h);
    renderHolderList();
  });

  $('#holdMore').addEventListener('click', () => {
    state.holderAll = true;
    renderHolderList();
  });

  $('#themeSeg').addEventListener('click', (e) => {
    const b = e.target.closest('[data-theme-opt]');
    if (!b) return;
    state.theme = b.dataset.themeOpt;
    saveSettings(); applyTheme();
  });
  $('#updownSeg').addEventListener('click', (e) => {
    const b = e.target.closest('[data-updown-opt]');
    if (!b) return;
    state.updown = b.dataset.updownOpt;
    saveSettings(); applyTheme();
    renderScanner(); drawSparks();
  });
  $('#intervalSeg').addEventListener('click', (e) => {
    const b = e.target.closest('[data-int]');
    if (!b) return;
    state.autoInt = Number(b.dataset.int);
    saveSettings(); applyTheme(); startTimer();
    refreshLiveBadge();
  });
  $('#sourceSeg')?.addEventListener('click', (e) => {
    const b = e.target.closest('[data-source-opt]');
    if (!b) return;
    state.sourcePref = b.dataset.sourceOpt;
    saveSettings();
    applyTheme();
    applySourceChange();
  });

  $('#resetSettings').addEventListener('click', () => {
    state.watch = [...BASE_COINS, ...EXTRA_COINS];
    state.favs = new Set(BASE_COINS);
    state.selected = 'BTC';
    saveWatch(); saveFavs();
    renderWatch(); renderScanner(); selectCoin('BTC');
  });

  $('#resetTrade').addEventListener('click', () => {
    if (!trade) return;
    const ok = window.confirm('가격 알림·보유 평단·매매 일지 기록을 모두 지웁니다. 되돌릴 수 없습니다. 계속할까요?');
    if (!ok) return;
    trade.resetAll();
    closeModal($('#settingsModal'));
  });

  $('#scannerFilters').addEventListener('click', (e) => {
    const b = e.target.closest('[data-filter]');
    if (!b) return;
    state.filter = b.dataset.filter;
    $$('#scannerFilters button').forEach((x) => x.classList.toggle('on', x === b));
    renderScanner();
  });

  $('#scannerTf').addEventListener('click', (e) => {
    const b = e.target.closest('[data-stf]');
    if (!b) return;
    state.scannerTf = b.dataset.stf;
    $$('#scannerTf button').forEach((x) => { x.classList.toggle('active', x === b); x.setAttribute('aria-selected', String(x === b)); });
    state.metrics.clear();
    renderScanner();
    if (state.scannerVisible) refreshMetrics({ force: true });
  });

  $('#scannerTable thead').addEventListener('click', (e) => {
    const th = e.target.closest('th.sortable');
    if (!th) return;
    const key = th.dataset.sort;
    const dir = state.sort && state.sort.key === key && state.sort.dir === 'desc' ? 'asc' : 'desc';
    state.sort = { key, dir };
    renderScanner();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') $$('.modal').forEach((m) => { m.hidden = true; });
    if (e.key === '/' && !['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) {
      e.preventDefault();
      openModal('#searchModal');
      renderSearchResults('');
    }
  });

  $$('.mobile-nav button').forEach((btn) => {
    btn.addEventListener('click', () => setMobileView(btn.dataset.view, { scroll: true }));
  });

  $$('details.fold-mobile > summary').forEach((s) => {
    s.addEventListener('click', () => { s.parentElement.dataset.userSet = '1'; });
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      clearInterval(state.timer);
      state.timer = null;
    } else {
      startTimer();
      refreshTickers();
      refreshLiveBadge();
    }
  });

  window.addEventListener('online', () => { refreshLiveBadge(); refreshTickers(); });
  window.addEventListener('offline', () => setLive('offline'));

  window.addEventListener('resize', () => {
    if ($('#chartWrap')) renderLegend();
    balanceWatchGrid();
    syncMobileFolds();
  });

  const mq = window.matchMedia('(max-width: 899px)');
  const onMq = () => { syncMobileFolds(); if (chart) { try { chart._resize(); chart.render(); } catch (e) { /* noop */ } } };
  if (mq.addEventListener) mq.addEventListener('change', onMq); else if (mq.addListener) mq.addListener(onMq);
}

/** 기준 거래소를 바꾼 뒤 화면 전체를 같은 기준으로 다시 불러온다 */
async function applySourceChange() {
  setPreferredSource(state.sourcePref);
  state.metrics.clear();
  renderScanner();
  renderWatch();
  updateMarketBar();
  const prefName = state.sourcePref === 'auto' ? '자동(빗썸 우선)' : sourceName(state.sourcePref);
  setLive('connecting', `기준 거래소를 ${prefName}로 바꾸는 중 · 업비트는 10초당 1회 한도 안에서 순서대로 반영됩니다`);
  loadChart({ force: true });
  refreshTickers({ force: true });
  loadMtf(state.selected);
  refreshMarket({ force: true });
  refreshCompare();
  state.otherTicker = null;
  state.otherTickerFor = null;
  scheduleOtherExchange(300);
  if (state.scannerVisible) refreshMetrics({ force: true });
  if (trade && trade.hooks && trade.hooks.toast) trade.hooks.toast(`기준 거래소를 ${prefName}(으)로 바꿨습니다.`, 'ok');
}

function startTimer() {
  if (state.timer) clearInterval(state.timer);
  $('#statusAuto').textContent = state.autoInt ? `자동 갱신 ${state.autoInt}초` : '자동 갱신 꺼짐';
  if (!state.autoInt) { state.timer = null; return; }
  state.timer = setInterval(async () => {
    if (document.hidden) return;
    if (!state.tabLeader) { refreshLiveBadge(); return; }
    await refreshTickers();
    if (Date.now() - state.lastMarketAt > 120000) {
      state.lastMarketAt = Date.now();
      refreshMarket();
    }
    if (Date.now() - state.lastCompareAt > 60000) {
      state.lastCompareAt = Date.now();
      refreshCompare();
    }
    if (state.futuresVisible && Date.now() - state.lastFutAt > 60000) {
      state.lastFutAt = Date.now();
      refreshFutures();
    }
    if (Date.now() - (state.lastChartRefresh || 0) > 25000) {
      state.lastChartRefresh = Date.now();
      loadChart({ silent: true });
    }
    if (state.scannerVisible && Date.now() - state.lastMetricsRefresh > 60000) {
      state.lastMetricsRefresh = Date.now();
      refreshMetrics();
    }
    if (Date.now() - state.lastOtherRefresh > 60000) {
      state.lastOtherRefresh = Date.now();
      scheduleOtherExchange(0);
    }
  }, state.autoInt * 1000);
}

/* ---------- 다중 탭: 리더 한 탭만 주기 갱신 ---------- */
function initTabSync() {
  if (!('BroadcastChannel' in window)) return;
  const id = Math.random().toString(36).slice(2);
  let bc;
  try { bc = new BroadcastChannel('coin-terminal'); } catch (e) { return; }
  bc.onmessage = (ev) => {
    const msg = ev.data || {};
    if (msg.id === id) return;
    if (msg.type === 'ping') bc.postMessage({ type: 'pong', id, leader: state.tabLeader });
    else if (msg.type === 'pong' && msg.leader) state.tabLeader = false;
    else if (msg.type === 'leader') state.tabLeader = false;
    else if (msg.type === 'bye') state.tabLeader = true;
  };
  bc.postMessage({ type: 'ping', id });
  setTimeout(() => { if (state.tabLeader) bc.postMessage({ type: 'leader', id, leader: true }); }, 250);
  window.addEventListener('pagehide', () => { try { bc.postMessage({ type: 'bye', id }); } catch (e) { /* noop */ } });
}

/* ---------- 보이는 섹션만 지연 로딩 ---------- */
function observeSections() {
  if ('IntersectionObserver' in window) {
    // 접기(details) 안의 표를 관찰해야 접힌 상태에서 지표를 미리 요청하지 않는다
    const scTarget = $('#scannerFold') ? $('#scannerFold .table-scroll') : $('#scannerPanel');
    if (scTarget) {
      const io = new IntersectionObserver((entries) => {
        entries.forEach((en) => {
          if (en.target !== scTarget) return;
          state.scannerVisible = en.isIntersecting;
          if (en.isIntersecting) refreshMetrics();
        });
      }, { rootMargin: '0px', threshold: 0.04 });
      io.observe(scTarget);
    }
    const fp = $('#futuresPanel');
    if (fp) {
      const io2 = new IntersectionObserver((entries) => {
        entries.forEach((en) => {
          state.futuresVisible = en.isIntersecting;
          if (en.isIntersecting) refreshFutures();
        });
      }, { rootMargin: '80px', threshold: 0.02 });
      io2.observe(fp);
    }
  } else {
    state.scannerVisible = true;
    state.futuresVisible = true;
    refreshMetrics();
  }
}

async function boot() {
  loadStore();
  setPreferredSource(state.sourcePref);
  applyTheme();
  initChart();
  bindEvents();
  initTrade();
  if(window.CryptoMetrics && $('#legacyFngCard')) $('#legacyFngCard').hidden=true;
  applyUrlParams();
  syncMobileFolds();
  document.body.dataset.mview = state.mview;
  $$('.mobile-nav button').forEach((b) => {
    const on = b.dataset.view === state.mview;
    b.classList.toggle('active', on);
    b.setAttribute('aria-current', on ? 'page' : 'false');
  });
  initTabSync();
  renderWatch();
  renderScanner();
  renderCycleYears();
  setAnalysisMode(savedAnalysisMode());
  setLive('connecting');
  $('#chartMeta').textContent = `기준: ${sourceName(primaryDomestic())} · 원화 (KRW)`;
  startTimer();
  pruneCache();
  observeSections();

  subscribeApiHealth((h) => {
    state.health = h;
    if ($('#statusModal') && !$('#statusModal').hidden) renderStatusSheet();
  });
  state.health = getApiHealth();
  if (state.badgeTimer) clearInterval(state.badgeTimer);
  state.badgeTimer = setInterval(refreshLiveBadge, 5000);

  // 첫 화면: 차트(기준 거래소) → 멀티 타임프레임 → 시세/마켓/부가 데이터
  loadChart();
  loadMtf(state.selected);

  getMarkets().then((list) => {
    state.markets = list;
    state.marketMap = new Map(list.map((m) => [m.market, m]));
    // URL·저장값의 종목이 목록에 없으면 BTC로
    if (list.length && !state.marketMap.has('KRW-' + state.selected) && !state.watch.includes(state.selected)) {
      state.selected = 'BTC';
    }
    renderSearchResults($('#searchInput').value);
    renderWatch();
    renderRadar();
    refreshTickers();
    if (trade) trade.setCoin(state.selected);
    const note = $('#scannerNote');
    if (note) note.textContent = `관심종목 ${state.watch.length}개 · 원화 마켓 ${list.length}개 중 검색으로 추가 · 지표는 표가 화면에 보일 때 순차로 불러옵니다.`;
  }).catch(() => { /* 목록 실패는 치명적이지 않음 */ });

  refreshTickers();
  state.lastMarketAt = Date.now();
  state.lastCompareAt = Date.now();
  // 첫 화면(차트·관심종목) 요청이 끝난 뒤 시장 전체 집계(시세 호출 1회로 합쳐짐)
  setTimeout(() => { state.lastMarketAt = Date.now(); refreshMarket(); }, 1200);
  setTimeout(() => { state.lastCompareAt = Date.now(); refreshCompare(); }, 1800);
  // 업비트 다른 거래소 비교는 첫 로드가 끝나고 한참 뒤에(10초 한도 준수)
  scheduleOtherExchange(12000);

  loadExtras().then(() => updateChartHeader());
  if (isMobile()) setRadarView('value');

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    });
  }
  state.booted = true;
}

boot();
