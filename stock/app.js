/* ==========================================================================
   app.js — 주식 터미널 UI
   · 데이터: data/*.json (10분 주기 수집 · GitHub Pages 동일 오리진)
   · 시장 모드(전체/국장/미장) 버튼 하나로 전환
   ========================================================================== */

import {
  rsi, macd, bollinger, atr, trendOf, volumeRatio, percentile, classifyVolume,
  stochRsi, pivotLevels, rangePosition
} from './js/indicators.js';
import { TerminalChart } from './js/chart.js';

/* ---------- 상수 ---------- */
const MARKETS = {
  all: { label: '전체', sub: '국장 + 미장', flag: '🌐' },
  kr: { label: '국장', sub: '코스피 · KRW', flag: '🇰🇷' },
  us: { label: '미장', sub: '나스닥 · USD', flag: '🇺🇸' }
};
const MARKET_CYCLE = ['all', 'kr', 'us'];

const KR_LIST = [
  ['005930', '삼성전자'], ['000660', 'SK하이닉스'], ['047810', '한국항공우주'],
  ['005380', '현대차'], ['035420', 'NAVER'], ['012450', '한화에어로스페이스'],
  ['064350', '현대로템'], ['010120', 'LS ELECTRIC'], ['267260', 'HD현대일렉트릭'],
  ['298040', '효성중공업']
];
const US_LIST = [['NVDA', '엔비디아'], ['TSLA', '테슬라'], ['AAPL', '애플'],
  ['MSFT', '마이크로소프트'], ['AMZN', '아마존'], ['PLTR', '팔란티어']];
const ALL_LIST = [...KR_LIST, ...US_LIST];
const KR_TICKERS = new Set(KR_LIST.map((x) => x[0]));
const US_TICKERS = new Set(US_LIST.map((x) => x[0]));
const NAME_MAP = new Map(ALL_LIST);

const IDX_BY_MARKET = {
  all: ['KOSPI', 'KOSDAQ', '^IXIC', '^GSPC', '^VIX', 'KRW=X'],
  kr: ['KOSPI', 'KOSDAQ', 'KRW=X'],
  us: ['^IXIC', '^GSPC', '^VIX', 'KRW=X']
};
const BASIS_INDEX = { all: ['KOSPI', '^IXIC'], kr: ['KOSPI'], us: ['^IXIC'] };
const TF_LABEL = { '1d': '일봉', '1w': '주봉' };
const STORE = { market: 'stock.market', symbol: 'stock.lastSymbol', settings: 'stock.settings', compare: 'stock.compare', watch: 'stock.watch' };
const CONCURRENCY = 4;

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

/* ---------- 상태 ---------- */
const state = {
  mode: 'all',
  selected: null,
  tf: '1d',
  range: 132,
  filter: 'all',
  search: '',
  sort: null,
  settings: { theme: 'dark', updown: 'kr', autoInt: 60 },
  lastSymbol: { all: '005930', kr: '005930', us: 'NVDA' },
  compare: [],
  watchCustom: [],
  quotes: new Map(),
  indices: new Map(),
  fund: new Map(),
  flows: new Map(),
  candleIndex: {},
  candles: new Map(),      // ticker -> {bars, at}
  metrics: new Map(),      // ticker -> {rsi, trend, vr, spark}
  status: null,
  chartBars: [],
  chartView: null,
  chartTicker: null,
  candleLoading: new Set(),
  statusTimer: null,
  refreshTimer: null,
  lastGeneratedAt: ''
};

/* ---------- 저장 ---------- */
function loadStore() {
  try {
    const m = localStorage.getItem(STORE.market);
    if (MARKET_CYCLE.includes(m)) state.mode = m;
    const s = JSON.parse(localStorage.getItem(STORE.symbol) || 'null');
    if (s && typeof s === 'object') {
      MARKET_CYCLE.forEach((k) => { if (typeof s[k] === 'string') state.lastSymbol[k] = s[k]; });
    }
    const cp = JSON.parse(localStorage.getItem(STORE.compare) || '[]');
    if (Array.isArray(cp)) state.compare = cp.filter((t) => NAME_MAP.has(t)).slice(0, 3);
    const wc = JSON.parse(localStorage.getItem(STORE.watch) || '[]');
    if (Array.isArray(wc)) state.watchCustom = wc.filter((t) => NAME_MAP.has(t)).slice(0, 16);
    const g = JSON.parse(localStorage.getItem(STORE.settings) || 'null');
    if (g && typeof g === 'object') {
      if (['dark', 'light'].includes(g.theme)) state.settings.theme = g.theme;
      if (['kr', 'global'].includes(g.updown)) state.settings.updown = g.updown;
      if ([0, 60, 180, 600].includes(g.autoInt)) state.settings.autoInt = g.autoInt;
    }
  } catch (e) { /* noop */ }
}
function saveMode() {
  try { localStorage.setItem(STORE.market, state.mode); } catch (e) { /* noop */ }
}
function saveSymbols() {
  try { localStorage.setItem(STORE.symbol, JSON.stringify(state.lastSymbol)); } catch (e) { /* noop */ }
}
function saveSettings() {
  try { localStorage.setItem(STORE.settings, JSON.stringify(state.settings)); } catch (e) { /* noop */ }
}
function saveCompare() {
  try { localStorage.setItem(STORE.compare, JSON.stringify(state.compare)); } catch (e) { /* noop */ }
}
function saveWatch() {
  try { localStorage.setItem(STORE.watch, JSON.stringify(state.watchCustom)); } catch (e) { /* noop */ }
}

/* ---------- URL 상태 ---------- */
function readUrl() {
  const p = new URLSearchParams(location.search);
  const m = p.get('market');
  if (MARKET_CYCLE.includes(m)) state.mode = m;
  const sym = p.get('symbol');
  if (sym) state.selected = sym;
}
function writeUrl() {
  const p = new URLSearchParams(location.search);
  p.set('market', state.mode);
  if (state.selected) p.set('symbol', state.selected); else p.delete('symbol');
  const url = `${location.pathname}?${p.toString()}${location.hash || ''}`;
  history.replaceState(null, '', url);
}

/* ---------- 포맷 ---------- */
function nf(v, digits = 0) {
  if (!Number.isFinite(v)) return '—';
  return new Intl.NumberFormat('ko-KR', { maximumFractionDigits: digits, minimumFractionDigits: 0 }).format(v);
}
function fmtPrice(v, currency = 'KRW') {
  if (!Number.isFinite(v)) return '—';
  if (currency === 'USD') return new Intl.NumberFormat('ko-KR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v);
  if (currency === 'KRW') return new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 0 }).format(v);
  return new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 2 }).format(v);
}
function fmtPct(v, digits = 2) {
  if (!Number.isFinite(v)) return '—';
  return `${v > 0 ? '+' : ''}${v.toFixed(digits)}%`;
}
function fmtSigned(v, currency = 'KRW') {
  if (!Number.isFinite(v)) return '—';
  return `${v > 0 ? '+' : ''}${fmtPrice(v, currency)}`;
}
function fmtCompact(v) {
  if (!Number.isFinite(v)) return '—';
  const a = Math.abs(v);
  if (a >= 1e12) return (v / 1e12).toFixed(2).replace(/\.00$/, '') + '조';
  if (a >= 1e8) return (v / 1e8).toFixed(1).replace(/\.0$/, '') + '억';
  if (a >= 1e4) return Math.round(v / 1e4).toLocaleString('ko-KR') + '만';
  return nf(v, a < 10 ? 1 : 0);
}
function fmtShares(v) {
  if (!Number.isFinite(v)) return '—';
  const sign = v > 0 ? '+' : v < 0 ? '−' : '';
  const a = Math.abs(v);
  if (a >= 1e8) return sign + (a / 1e8).toFixed(2) + '억주';
  if (a >= 1e4) return sign + Math.round(a / 1e4).toLocaleString('ko-KR') + '만주';
  return sign + nf(a, 0);
}
function fmtUsdCap(v) {
  if (!Number.isFinite(v)) return '—';
  if (v >= 1e12) return '$' + (v / 1e12).toFixed(2) + 'T';
  if (v >= 1e9) return '$' + (v / 1e9).toFixed(1) + 'B';
  if (v >= 1e6) return '$' + (v / 1e6).toFixed(1) + 'M';
  return '$' + nf(v, 0);
}
function classOf(v) { return v > 0 ? 'up' : v < 0 ? 'down' : 'flat'; }
function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function parseBarDate(s) {
  if (typeof s === 'number') return s;
  if (/^\d{8}$/.test(s)) return Date.UTC(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8));
  const t = Date.parse(s + (s.length <= 10 ? 'T00:00:00Z' : ''));
  return Number.isFinite(t) ? t : Date.now();
}
function toBars(rows) {
  if (!Array.isArray(rows)) return [];
  return rows.map((r) => ({ t: parseBarDate(r[0]), o: +r[1], h: +r[2], l: +r[3], c: +r[4], v: +(r[5] || 0) }))
    .filter((b) => [b.o, b.h, b.l, b.c].every(Number.isFinite));
}
function weekKey(t) {
  return Math.floor((t - Date.UTC(1970, 0, 5)) / 604800000);
}
function aggregateWeekly(bars) {
  const out = [];
  let cur = null;
  for (const b of bars) {
    const k = weekKey(b.t);
    if (!cur || cur.k !== k) {
      if (cur) out.push(cur.bar);
      cur = { k, bar: { t: b.t, o: b.o, h: b.h, l: b.l, c: b.c, v: b.v } };
    } else {
      const w = cur.bar;
      w.h = Math.max(w.h, b.h);
      w.l = Math.min(w.l, b.l);
      w.c = b.c;
      w.v += b.v;
    }
  }
  if (cur) out.push(cur.bar);
  return out;
}
function kstDate(v) {
  return new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(v));
}
function kstDay(v) {
  return new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', month: '2-digit', day: '2-digit' }).format(new Date(v));
}
function tzDateStr(tz, t = Date.now()) {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(t));
  } catch (e) {
    return new Date(t).toISOString().slice(0, 10);
  }
}

/** 장중에는 일봉 파일이 확정 종가가 아니므로, 지금 시세로 당일 봉을 채워 차트에 보여 준다. */
function mergeLiveBar(bars, sym) {
  if (!Array.isArray(bars) || !bars.length) return bars;
  if (!KR_TICKERS.has(sym) && !US_TICKERS.has(sym)) return bars;
  const q = state.quotes.get(sym);
  if (!q || !Number.isFinite(q.price) || !Number.isFinite(bars[bars.length - 1].c)) return bars;
  const isKR = q.market === 'KR';
  const today = tzDateStr(isKR ? 'Asia/Seoul' : 'America/New_York');
  const last = bars[bars.length - 1];
  const lastStr = new Date(last.t).toISOString().slice(0, 10);
  const st = isKR ? krState() : usState();
  const live = st.key === 'open' || st.key === 'after';
  const px = q.price;
  const open = Number.isFinite(q.open) ? q.open : px;
  const high = Number.isFinite(q.dayHigh) ? Math.max(q.dayHigh, px) : Math.max(last.h, px);
  const low = Number.isFinite(q.dayLow) ? Math.min(q.dayLow, px) : Math.min(last.l, px);
  if (lastStr === today) {
    bars[bars.length - 1] = {
      t: last.t, o: open,
      h: Math.max(high, last.h), l: Math.min(low, last.l), c: px,
      v: Number.isFinite(q.volume) ? q.volume : last.v
    };
  } else if (lastStr < today && live) {
    bars.push({ t: Date.parse(today + 'T00:00:00Z'), o: open, h: high, l: low, c: px,
      v: Number.isFinite(q.volume) ? q.volume : 0 });
  }
  return bars;
}

function relativeTime(ms) {
  if (!Number.isFinite(ms)) return '—';
  const m = Math.floor(Math.max(0, ms) / 60000);
  if (m < 1) return '방금';
  if (m < 60) return `${m}분 전`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}시간 ${m % 60}분 전`;
  return `${Math.floor(h / 24)}일 전`;
}

/* ---------- 시장 상태 ---------- */
function krState() {
  const now = new Date();
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Seoul', weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false
  }).formatToParts(now).reduce((a, p) => (a[p.type] = p.value, a), {});
  const wd = parts.weekday;
  const mins = +parts.hour * 60 + +parts.minute;
  if (wd === 'Sat' || wd === 'Sun') return { key: 'closed', label: '휴장' };
  if (mins >= 9 * 60 && mins < 15 * 60 + 30) return { key: 'open', label: '장중' };
  if (mins >= 8 * 60 + 30 && mins < 9 * 60) return { key: 'pre', label: '장전' };
  if (mins >= 15 * 60 + 30 && mins < 18 * 60) return { key: 'after', label: '장마감' };
  return { key: 'closed', label: '휴장' };
}
function usState() {
  const now = new Date();
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York', weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false
  }).formatToParts(now).reduce((a, p) => (a[p.type] = p.value, a), {});
  const wd = parts.weekday;
  const mins = +parts.hour * 60 + +parts.minute;
  if (wd === 'Sat' || wd === 'Sun') return { key: 'closed', label: '휴장' };
  if (mins >= 9 * 60 + 30 && mins < 16 * 60) return { key: 'open', label: '장중' };
  if (mins >= 4 * 60 && mins < 9 * 60 + 30) return { key: 'pre', label: '프리마켓' };
  if (mins >= 16 * 60 && mins < 20 * 60) return { key: 'after', label: '애프터' };
  return { key: 'closed', label: '휴장' };
}

/* ---------- 테마 ---------- */
function applyTheme() {
  document.documentElement.setAttribute('data-theme', state.settings.theme);
  document.documentElement.setAttribute('data-updown', state.settings.updown);
  const icon = $('#themeBtn use');
  if (icon) icon.setAttribute('href', state.settings.theme === 'dark' ? '#i-sun' : '#i-moon');
  $$('#themeSeg button').forEach((b) => b.classList.toggle('active', b.dataset.themeOpt === state.settings.theme));
  $$('#updownSeg button').forEach((b) => b.classList.toggle('active', b.dataset.updownOpt === state.settings.updown));
  $$('#intervalSeg button').forEach((b) => b.classList.toggle('active', +b.dataset.int === state.settings.autoInt));
  if (chart) chart.refreshColors();
}

/* ---------- 데이터 로드 ---------- */
async function fetchJson(path) {
  const url = `${path}${path.includes('?') ? '&' : '?'}t=${Date.now()}`;
  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) throw new Error(`${path} ${res.status}`);
  return res.json();
}

function fillMap(map, items) {
  items.forEach((it) => map.set(it.ticker, it));
}

async function loadCore() {
  const [quotes, indices, fund, flows, status, cindex] = await Promise.all([
    fetchJson('data/quotes.json').catch(() => null),
    fetchJson('data/indices.json').catch(() => null),
    fetchJson('data/fundamentals.json').catch(() => null),
    fetchJson('data/flows.json').catch(() => null),
    fetchJson('data/status.json').catch(() => null),
    fetchJson('data/candles/index.json').catch(() => null)
  ]);
  if (quotes) fillMap(state.quotes, quotes.items || []);
  if (indices) fillMap(state.indices, indices.items || []);
  if (fund) fillMap(state.fund, fund.items || []);
  if (flows) fillMap(state.flows, flows.items || []);
  if (cindex) state.candleIndex = cindex.items || {};
  if (status) state.status = status;
  if (!quotes && !indices) throw new Error('시세 데이터를 불러오지 못했습니다');
}

async function loadCandles(ticker, { force = false } = {}) {
  const hit = state.candles.get(ticker);
  if (!force && hit) return hit.bars;
  if (state.candleLoading.has(ticker)) {
    for (let i = 0; i < 60; i++) {
      await new Promise((r) => setTimeout(r, 120));
      const again = state.candles.get(ticker);
      if (again) return again.bars;
      if (!state.candleLoading.has(ticker)) break;
    }
    return state.candles.get(ticker)?.bars || [];
  }
  state.candleLoading.add(ticker);
  try {
    const file = state.candleIndex[ticker];
    if (!file) return [];
    const d = await fetchJson(`data/candles/${file}`);
    const bars = toBars(d.bars);
    state.candles.set(ticker, { bars, at: Date.now() });
    return bars;
  } catch (e) {
    return state.candles.get(ticker)?.bars || [];
  } finally {
    state.candleLoading.delete(ticker);
  }
}

async function ensureAllCandles() {
  const all = ALL_LIST.map((x) => x[0]);
  all.forEach((t) => {
    const hit = state.candles.get(t);
    if (hit && !state.metrics.has(t)) rememberMetrics(t, mergeLiveBar(hit.bars, t));
  });
  const missing = all.filter((t) => !state.metrics.has(t) && !state.candleLoading.has(t));
  let i = 0;
  const worker = async () => {
    while (i < missing.length) {
      const t = missing[i++];
      const bars = await loadCandles(t);
      rememberMetrics(t, mergeLiveBar(bars, t));
      renderScannerRowsOnly(t);
    }
  };
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, missing.length) }, worker));
}

/* ---------- 지표/스캐너 계산 ---------- */
function rememberMetrics(ticker, bars) {
  if (!bars || bars.length < 30) return;
  const closes = bars.map((b) => b.c);
  const r = rsi(closes, 14);
  const rsiNow = [...r].reverse().find((v) => v !== null) ?? null;
  const trend = trendOf(closes, { fast: 20, slow: 60, long: 120 });
  const vr = volumeRatio(bars, 20);
  state.metrics.set(ticker, { rsi: rsiNow, trend: trend.state, vr, closes: closes.slice(-66) });
}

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

/* ---------- 차트 ---------- */
let chart = null;

function initChart() {
  chart = new TerminalChart($('#chart'), {
    tooltip: $('#chartTip'),
    onViewChange: (view) => { state.chartView = view; updateRefStrip(); }
  });
  chart.setOverlays({ ma5: true, ma20: true, ma60: true, ma120: false, bb: false, volume: true, pivot: false });
  chart.observeResize();
}

function barsForTf(bars) {
  return state.tf === '1w' ? aggregateWeekly(bars) : bars;
}

function renderLegend() {
  if (!chart || !chart.series || !chart.bars.length) return;
  const i = chart.bars.length - 1;
  const s = chart.series;
  const cur = chart.currency;
  const set = (sel, v, digits = 0) => {
    const el = $(sel + ' b');
    if (el) el.textContent = Number.isFinite(v) ? fmtPrice(v, cur) : '—';
  };
  set('.chart-legend .ma5', s.ma5[i]);
  set('.chart-legend .ma20', s.ma20[i]);
  set('.chart-legend .ma60', s.ma60[i]);
  set('.chart-legend .ma120', s.ma120[i]);
  const bbEl = $('.chart-legend .bb b');
  if (bbEl) bbEl.textContent = Number.isFinite(s.bb.upper[i]) ? `${fmtPrice(s.bb.lower[i], cur)}~${fmtPrice(s.bb.upper[i], cur)}` : '—';
  const rEl = $('.chart-legend .rsi b');
  const rv = [...s.rsi].reverse().find((v) => v !== null);
  if (rEl) rEl.textContent = Number.isFinite(rv) ? rv.toFixed(1) : '—';
  const mEl = $('.chart-legend .macd b');
  if (mEl) mEl.textContent = Number.isFinite(s.macd.hist[i]) ? fmtPrice(s.macd.hist[i], cur) : '—';
}

function headerMeta(sym) {
  const q = state.quotes.get(sym);
  const ix = state.indices.get(sym);
  if (ix) return `${ix.market === 'FX' ? '환율' : ix.market === 'KR' ? '국내 지수' : '미국 지수'} · ${ix.currency === 'PT' ? '지수' : ix.currency} · 지연 시세`;
  if (!q) return '지연 시세';
  return `${q.market === 'KR' ? '코스피' : '나스닥'} · ${q.currency === 'KRW' ? '원화' : '달러'} · 지연 시세`;
}

async function loadChart({ silent = false } = {}) {
  const sym = state.selected;
  if (!sym) return;
  const barsRaw = await loadCandles(sym);
  if (!barsRaw.length) {
    $('#chartState').hidden = false;
    $('#chartState').classList.add('error');
    $('#chartState').textContent = '차트 데이터를 불러오지 못했습니다. 잠시 후 새로고침해 주세요.';
    return;
  }
  mergeLiveBar(barsRaw, sym);
  rememberMetrics(sym, barsRaw);
  const bars = barsForTf(barsRaw);
  state.chartBars = bars;
  state.chartTicker = sym;
  const q = state.quotes.get(sym);
  const ix = state.indices.get(sym);
  const currency = (q || ix)?.currency || (KR_TICKERS.has(sym) ? 'KRW' : 'USD');
  const name = (q || ix)?.name || NAME_MAP.get(sym) || sym;
  chart.setData(bars, { tf: state.tf, symbol: sym, name, currency });
  $('#chartState').hidden = true;
  $('#chartState').classList.remove('error');
  const range = state.range === 0 ? bars.length : Math.min(bars.length, state.tf === '1w' ? Math.max(4, Math.round(state.range / 5)) : state.range);
  chart.setViewCount(range);
  if (!silent) updateChartHeader();
  updateAnalysis(bars, state.tf, sym);
  renderLegend();
  updateRefStrip();
}

function updateChartHeader() {
  const sym = state.selected;
  if (!sym) return;
  const q = state.quotes.get(sym);
  const ix = state.indices.get(sym);
  const cur = (q || ix)?.currency || (KR_TICKERS.has(sym) ? 'KRW' : 'USD');
  const name = (q || ix)?.name || NAME_MAP.get(sym) || sym;
  $('#chartSymbol').textContent = sym;
  $('#chartName').textContent = name;
  $('#chartMeta').textContent = headerMeta(sym);
  $('#chartPrice').textContent = (q || ix)?.price != null ? fmtPrice((q || ix).price, cur) : '—';
  const chg = (q || ix)?.changePct;
  const chgEl = $('#chartChange');
  chgEl.textContent = Number.isFinite(chg) ? `${fmtSigned((q || ix).change, cur)} (${fmtPct(chg)})` : '—';
  chgEl.className = 'change ' + classOf(chg);
  $('#factPrev').textContent = Number.isFinite((q || ix)?.prevClose) ? fmtPrice((q || ix).prevClose, cur) : '—';
  $('#factOpen').textContent = Number.isFinite(q?.open) ? fmtPrice(q.open, cur) : '—';
  $('#factRange').textContent = q && Number.isFinite(q.dayHigh) && Number.isFinite(q.dayLow)
    ? `${fmtPrice(q.dayHigh, cur)} / ${fmtPrice(q.dayLow, cur)}` : '—';
  $('#factVolume').textContent = Number.isFinite(q?.volume) ? fmtCompact(q.volume) : '—';
  if (ix) {
    $('#factOpen').textContent = '—';
    $('#factRange').textContent = '—';
    $('#factVolume').textContent = '—';
  }
  renderWatch();
  renderScanner();
}

/* ---------- 참고 스트립 ---------- */
function updateRefStrip() {
  const sym = state.selected;
  const bars = state.chartBars;
  if (!sym || !bars.length) return;
  const q = state.quotes.get(sym);
  const cur = (q || state.indices.get(sym))?.currency || 'KRW';
  const price = q?.price ?? bars[bars.length - 1].c;

  /* 가격 위치 (보이는 구간) */
  const view = state.chartView || { start: Math.max(0, bars.length - 120), end: bars.length };
  const slice = bars.slice(view.start, view.end);
  const rp = rangePosition(slice, price);
  if (rp) {
    $('#refPosValue').textContent = `${rp.pos.toFixed(0)}%`;
    $('#refPosMark').style.left = `${Math.max(0, Math.min(100, rp.pos))}%`;
    $('#refPosNote').textContent = `고점 ${fmtPrice(rp.high, cur)} · 저점 ${fmtPrice(rp.low, cur)}`;
    $('#refPosTf').textContent = `${slice.length}봉`;
  }

  /* 피벗 */
  const pv = pivotLevels(bars);
  if (pv) {
    $('#refPivotValue').textContent = `P ${fmtPrice(pv.p, cur)}`;
    $('#refPivotNote').textContent = `R1 ${fmtPrice(pv.r1, cur)} · S1 ${fmtPrice(pv.s1, cur)}`;
  }

  /* 52주 */
  const high = q?.high52w ?? state.fund.get(sym)?.high52w;
  const low = q?.low52w ?? state.fund.get(sym)?.low52w;
  if (Number.isFinite(high) && Number.isFinite(low) && high > low) {
    const pos = Math.max(0, Math.min(100, ((price - low) / (high - low)) * 100));
    $('#ref52Value').textContent = `${pos.toFixed(0)}%`;
    $('#ref52Mark').style.left = `${pos}%`;
    $('#ref52Note').textContent = `${fmtPrice(low, cur)} ~ ${fmtPrice(high, cur)}`;
  } else {
    $('#ref52Value').textContent = '—';
    $('#ref52Note').textContent = '데이터 없음';
  }

  /* 거래량 */
  const daily = state.candles.get(sym)?.bars || bars;
  const vr = volumeRatio(daily, 20);
  const vc = classifyVolume(vr);
  const map = { low: '감소', normal: '보통', high: '증가', surge: '급증', unknown: '—' };
  $('#refVolumeValue').textContent = Number.isFinite(vr) ? `${vr.toFixed(2)}배` : '—';
  $('#refVolumeValue').className = 'ref-value ' + (vc.key === 'surge' ? 'up' : vc.key === 'low' ? 'down' : '');
  $('#refVolumeNote').textContent = `${map[vc.key]} · 최근 일봉 ${fmtCompact(daily[daily.length - 1]?.v)}`;
}

/* ---------- 분석 패널 ---------- */
function updateAnalysis(bars, tf, sym) {
  if (!bars || bars.length < 30) return;
  const closes = bars.map((b) => b.c);
  const last = bars[bars.length - 1];
  const cur = state.quotes.get(sym)?.currency || state.indices.get(sym)?.currency || 'KRW';
  const price = state.quotes.get(sym)?.price ?? last.c;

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
  const trend = trendOf(closes, { fast: 20, slow: 60, long: 120 });
  const vr = volumeRatio(bars, 20);
  const fund = state.fund.get(sym) || {};
  const flow = state.flows.get(sym) || null;

  $('#analysisTf').textContent = TF_LABEL[tf] || tf;

  const setAxis = (axis, label, cls, note) => {
    const row = $(`.axis-row[data-axis="${axis}"]`);
    if (!row) return;
    const badge = row.querySelector('.axis-badge');
    badge.textContent = label;
    badge.className = 'axis-badge ' + (cls || '');
    row.querySelector('.axis-note').textContent = note;
  };

  /* 1) 추세 */
  const tr = trendMeta(trend.state);
  const maNote = trend.fast !== null && trend.slow !== null
    ? `현재가 ${trend.price > trend.fast ? '>' : '<'} MA20 · MA20 ${trend.fast > trend.slow ? '>' : '<'} MA60`
    : '이동평균 계산 중';
  setAxis('trend', tr.label, tr.cls, maNote);

  /* 2) 모멘텀 */
  let momLabel = '중립';
  let momCls = '';
  if (Number.isFinite(r) && Number.isFinite(histVal)) {
    if (r >= 55 && histVal > 0) { momLabel = '상승 우세'; momCls = 'up'; }
    else if (r <= 45 && histVal < 0) { momLabel = '하락 우세'; momCls = 'down'; }
    else if (r >= 55) { momLabel = '상승 우세'; momCls = 'up'; }
    else if (r <= 45) { momLabel = '하락 우세'; momCls = 'down'; }
  }
  setAxis('momentum', momLabel, momCls, `RSI ${Number.isFinite(r) ? r.toFixed(1) : '—'} · MACD ${Number.isFinite(histVal) ? (histVal > 0 ? '+' : '') + fmtPrice(histVal, cur) : '—'}`);

  /* 3) 변동성 */
  let volLabel = '보통';
  let volCls = '';
  if (Number.isFinite(widthPct)) {
    if (widthPct >= 70) { volLabel = '확대'; volCls = 'warn'; }
    else if (widthPct <= 30) { volLabel = '수축'; volCls = ''; }
  }
  setAxis('volatility', volLabel, volCls, `밴드폭 ${Number.isFinite(width) ? width.toFixed(2) + '%' : '—'} · 최근 120봉 상위 ${Number.isFinite(widthPct) ? Math.round(widthPct) : '—'}%`);

  /* 4) 수급 */
  if (flow && (Number.isFinite(flow.foreign) || Number.isFinite(flow.organ))) {
    const net = (flow.foreign || 0) + (flow.organ || 0);
    let label = '중립';
    let cls = '';
    if (net > 0) { label = '순매수'; cls = 'up'; }
    else if (net < 0) { label = '순매도'; cls = 'down'; }
    setAxis('supply', label, cls, `외국인 ${fmtShares(flow.foreign)} · 기관 ${fmtShares(flow.organ)}`);
  } else {
    setAxis('supply', '—', '', '미장 수급 데이터 없음');
  }

  /* 5) 가치 */
  let valLabel = '—';
  let valCls = '';
  let valNote = '재무 데이터 없음';
  const per = fund.per;
  if (Number.isFinite(per) && per > 0) {
    if (per <= 10) { valLabel = '저평가'; valCls = 'up'; }
    else if (per <= 20) { valLabel = '적정'; valCls = ''; }
    else if (per <= 40) { valLabel = '다소 높음'; valCls = 'warn'; }
    else { valLabel = '고평가'; valCls = 'warn'; }
    valNote = `PER ${per.toFixed(1)} · PBR ${Number.isFinite(fund.pbr) ? fund.pbr.toFixed(2) : '—'}`;
    if (Number.isFinite(fund.cnsPer) && fund.cnsPer > 0) valNote += ` · 추정PER ${fund.cnsPer.toFixed(1)}`;
  } else if (Number.isFinite(per)) {
    valLabel = '적자';
    valCls = 'warn';
    valNote = `PER ${per.toFixed(1)} (음수) · PBR ${Number.isFinite(fund.pbr) ? fund.pbr.toFixed(2) : '—'}`;
  }
  if (Number.isFinite(fund.targetPrice) && Number.isFinite(price) && price > 0) {
    const up = (fund.targetPrice / price - 1) * 100;
    valNote += ` · 목표가 ${up > 0 ? '+' : ''}${up.toFixed(1)}%`;
  }
  setAxis('value', valLabel, valCls, valNote);

  /* 요약 */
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
  if (valLabel !== '—') parts.push(`밸류에이션은 ${valLabel} 구간입니다.`);
  $('#axisSummary').textContent = parts.join(' ');

  /* RSI 게이지 */
  if (Number.isFinite(r)) {
    const deg = r * 1.8 - 90;
    $('#rsiNeedle').setAttribute('transform', `rotate(${deg} 100 100)`);
    const rad = (deg * Math.PI) / 180;
    $('#rsiKnob').setAttribute('cx', (100 + 66 * Math.sin(rad)).toFixed(2));
    $('#rsiKnob').setAttribute('cy', (100 - 66 * Math.cos(rad)).toFixed(2));
    $('#rsiValue').textContent = r.toFixed(1);
    $('#rsiValue').className = r >= 70 ? 'up' : r <= 30 ? 'down' : '';
    $('#rsiNote').textContent = r >= 70
      ? '70 이상 과매수 구간입니다. 강한 상승 추세에서는 이 상태가 길게 이어질 수 있어 단독 매도 신호로 쓰지 않습니다.'
      : r <= 30
        ? '30 이하 과매도 구간입니다. 하락 추세에서는 반등 없이 이어질 수 있어 거래량·추세 확인이 필요합니다.'
        : '30~70 중립 구간입니다. 방향성은 MACD와 이동평균 배열로 함께 판단합니다.';
  } else {
    $('#rsiValue').textContent = '—';
  }

  /* MACD · 볼린저 · ATR · 스토캐스틱 */
  $('#macdValue').textContent = Number.isFinite(macdVal) ? fmtPrice(macdVal, cur) : '—';
  $('#macdValue').className = Number.isFinite(histVal) ? classOf(histVal) : '';
  $('#macdSignal').textContent = Number.isFinite(signalVal)
    ? `시그널 ${fmtPrice(signalVal, cur)} · 히스토 ${Number.isFinite(histVal) ? (histVal > 0 ? '+' : '') + fmtPrice(histVal, cur) : '—'}` : '—';

  $('#bbValue').textContent = Number.isFinite(percentB) ? (percentB * 100).toFixed(0) + '%' : '—';
  $('#bbValue').className = Number.isFinite(percentB) ? (percentB > 1 ? 'up' : percentB < 0 ? 'down' : '') : '';
  $('#bbNote').textContent = Number.isFinite(percentB)
    ? (percentB > 1 ? '상단 밴드 돌파' : percentB < 0 ? '하단 밴드 이탈' : percentB >= 0.8 ? '상단 근접' : percentB <= 0.2 ? '하단 근접' : '밴드 중간')
    : '—';
  $('#bbWidth').textContent = Number.isFinite(width) ? width.toFixed(2) + '%' : '—';
  $('#bbWidthNote').textContent = Number.isFinite(widthPct) ? `최근 120봉 중 상위 ${Math.round(widthPct)}%` : '—';

  $('#atrValue').textContent = Number.isFinite(atrVal) ? fmtPrice(atrVal, cur) : '—';
  $('#atrNote').textContent = Number.isFinite(atrVal) && price ? `현재가의 ${((atrVal / price) * 100).toFixed(2)}%` : '—';

  const st = stochRsi(closes, 14, 14, 3, 3);
  const kNow = [...st.k].reverse().find((v) => v !== null);
  const dNow = [...st.d].reverse().find((v) => v !== null);
  if (Number.isFinite(kNow)) {
    $('#stochValue').textContent = `K ${kNow.toFixed(1)}`;
    $('#stochValue').className = kNow >= 80 ? 'up' : kNow <= 20 ? 'down' : '';
    $('#stochNote').textContent = Number.isFinite(dNow)
      ? `D ${dNow.toFixed(1)} · ${kNow >= 80 ? '과매수권' : kNow <= 20 ? '과매도권' : '중립'} · ${kNow >= dNow ? 'K>D' : 'K<D'}`
      : '—';
  } else {
    $('#stochValue').textContent = '—';
    $('#stochValue').className = '';
    $('#stochNote').textContent = '봉 부족';
  }

  /* 기간 수익률 (일봉 기준) */
  const daily = state.candles.get(sym)?.bars || bars;
  const rets = [['1d', 1], ['1w', 5], ['1m', 22], ['3m', 66], ['6m', 132], ['1y', 252]];
  const lastD = daily[daily.length - 1];
  rets.forEach(([key, n]) => {
    const cell = $(`#perfRow [data-perf="${key}"]`);
    if (!cell) return;
    const b = cell.querySelector('b');
    const from = daily[daily.length - 1 - n];
    if (!from || !lastD) { b.textContent = '—'; cell.className = ''; return; }
    const qChange = state.quotes.get(sym)?.changePct;
    const pct = key === '1d' && Number.isFinite(qChange) ? qChange : (lastD.c / from.c - 1) * 100;
    b.textContent = fmtPct(pct, 1);
    cell.className = classOf(pct);
  });
  $('#perfAt').textContent = lastD ? kstDay(lastD.t) + ' 기준' : '—';

  /* 기업 가치 */
  const q = state.quotes.get(sym);
  const mcapKrw = marketCapKrw(sym);
  $('#fundMcap').textContent = q?.market === 'KR'
    ? (q.marketValue || '—')
    : (Number.isFinite(fund.marketCap) ? fmtUsdCap(fund.marketCap) : (mcapKrw ? fmtCompact(mcapKrw) + '원' : '—'));
  const perEl = $('#fundPer');
  perEl.textContent = Number.isFinite(per) ? per.toFixed(2) : 'N/A';
  perEl.className = Number.isFinite(per) && per < 0 ? 'down' : '';
  $('#fundPerNote').textContent = Number.isFinite(fund.cnsPer) ? `추정 ${fund.cnsPer.toFixed(2)}` : '—';
  $('#fundPbr').textContent = Number.isFinite(fund.pbr) ? fund.pbr.toFixed(2) : 'N/A';
  $('#fundEps').textContent = Number.isFinite(fund.eps) ? fmtPrice(fund.eps, cur === 'USD' ? 'USD' : 'KRW') : 'N/A';
  $('#fundDiv').textContent = Number.isFinite(fund.divYield) ? fund.divYield.toFixed(2) + '%' : '—';
  const hi = q?.high52w ?? fund.high52w;
  const lo = q?.low52w ?? fund.low52w;
  $('#fundHigh').textContent = Number.isFinite(hi) ? fmtPrice(hi, cur) : '—';
  $('#fundLow').textContent = Number.isFinite(lo) ? fmtPrice(lo, cur) : '—';
  const tgt = fund.targetPrice;
  $('#fundTarget').textContent = Number.isFinite(tgt) ? fmtPrice(tgt, cur) + (cur === 'KRW' ? '원' : '') : '—';
  $('#fundTargetNote').textContent = Number.isFinite(tgt) && price
    ? `현재가 대비 ${((tgt / price - 1) * 100).toFixed(1)}%` : (fund.recommend ? `투자의견 ${fund.recommend}/5` : '국장만 제공');

  /* 수급 카드 */
  const flowCard = $('#flowCard');
  if (flow && (Number.isFinite(flow.foreign) || Number.isFinite(flow.organ))) {
    flowCard.hidden = false;
    $('#flowDate').textContent = flow.date ? String(flow.date).replace(/(\d{4})(\d{2})(\d{2})/, '$1.$2.$3') : '';
    const fv = flow.foreign;
    const ov = flow.organ;
    const iv = flow.individual;
    $('#flowForeign').textContent = fmtShares(fv);
    $('#flowForeign').className = classOf(fv);
    $('#flowForeignNote').textContent = Number.isFinite(flow.foreignHoldRatio) ? `보유율 ${flow.foreignHoldRatio.toFixed(2)}%` : '—';
    $('#flowOrgan').textContent = fmtShares(ov);
    $('#flowOrgan').className = classOf(ov);
    $('#flowOrganNote').textContent = '순매수 주수';
    $('#flowIndiv').textContent = fmtShares(iv);
    $('#flowIndiv').className = classOf(iv);
    $('#flowIndivNote').textContent = '순매수 주수';
    const total = Math.abs(fv || 0) + Math.abs(ov || 0);
    const fp = total ? (Math.abs(fv || 0) / total) * 100 : 50;
    $('#flowBarF').style.width = `${fp}%`;
    $('#flowBarO').style.width = `${100 - fp}%`;
    $('#flowHint').textContent = '네이버 금융 투자자별 순매수(잠정) · 외국인·기관 기준 막대';
  } else {
    flowCard.hidden = true;
  }

  renderLegend();
}

function parseKrMcap(s) {
  if (typeof s !== 'string') return null;
  const t = s.replace(/,/g, '');
  let total = 0;
  const jo = t.match(/([\d.]+)\s*조/);
  const eok = t.match(/([\d.]+)\s*억/);
  if (jo) total += parseFloat(jo[1]) * 1e12;
  if (eok) total += parseFloat(eok[1]) * 1e8;
  return total || null;
}
function usdKrwRate() {
  const ix = state.indices.get('KRW=X');
  return Number.isFinite(ix?.price) ? ix.price : 1350;
}
function marketCapKrw(sym) {
  const q = state.quotes.get(sym);
  const fund = state.fund.get(sym) || {};
  if (q?.market === 'KR') return parseKrMcap(q.marketValue);
  if (Number.isFinite(fund.marketCap)) return fund.marketCap * usdKrwRate();
  return null;
}

/* ---------- 시장 요약 바 ---------- */
function renderMarketBar() {
  const bar = $('#marketBar');
  const list = IDX_BY_MARKET[state.mode];
  const basis = BASIS_INDEX[state.mode] || [];
  const chips = list.map((t) => {
    const ix = state.indices.get(t);
    if (!ix) return '';
    const cur = ix.currency === 'PT' ? 'PT' : ix.currency;
    const label = t === 'KRW=X' ? 'USD/KRW' : t === '^IXIC' ? '나스닥' : t === '^GSPC' ? 'S&P 500' : t === '^VIX' ? 'VIX' : ix.name;
    const isBasis = basis.includes(t);
    return `<button class="mkt-chip${isBasis ? ' is-basis' : ''}" data-index="${esc(t)}" title="${esc(label)} 차트 보기">
      <span class="mkt-label">${isBasis ? '<i>기준</i>' : ''}${esc(label)}</span>
      <strong class="mkt-value">${fmtPrice(ix.price, cur)}</strong>
      <span class="mkt-sub ${classOf(ix.changePct)}">${fmtSigned(ix.change, cur)} (${fmtPct(ix.changePct)})</span>
    </button>`;
  }).join('');

  const tickers = state.mode === 'kr' ? KR_LIST : state.mode === 'us' ? US_LIST : ALL_LIST;
  let up = 0;
  let down = 0;
  tickers.forEach(([t]) => {
    const q = state.quotes.get(t);
    if (!q || !Number.isFinite(q.changePct)) return;
    if (q.changePct > 0) up++; else if (q.changePct < 0) down++;
  });
  const breadth = `<div class="mkt-chip breadth">
    <span class="mkt-label">${state.mode === 'kr' ? '국장' : state.mode === 'us' ? '미장' : '국장+미장'} 상승/하락</span>
    <strong class="mkt-value"><span class="up">${up}</span> <span class="br-sep">/</span> <span class="down">${down}</span></strong>
    <span class="mkt-sub">${tickers.length}종목 중</span>
  </div>`;

  const kr = krState();
  const us = usState();
  const stateChip = `<div class="mkt-chip state">
    <span class="mkt-label">장 상태</span>
    <strong class="mkt-value">🇰🇷 ${kr.label} · 🇺🇸 ${us.label}</strong>
    <span class="mkt-sub">한국 09:00–15:30 · 미국 23:30–06:00(KST)</span>
  </div>`;

  bar.innerHTML = (chips + breadth + stateChip) || '<div class="mkt-chip"><span class="mkt-label">시장 요약</span><strong class="mkt-value">—</strong></div>';
}

/* ---------- 관심종목 ---------- */
function watchTickers() {
  const base = state.mode === 'kr' ? KR_LIST : state.mode === 'us' ? US_LIST : ALL_LIST;
  const q = $('#watchFilter')?.value.trim().toLowerCase() || '';
  const matchQ = ([t, n]) => !q || n.toLowerCase().includes(q) || t.toLowerCase().includes(q);
  const allowed = new Set(base.map(([t]) => t));
  const pinned = (state.watchCustom || [])
    .filter((t) => allowed.has(t) && NAME_MAP.has(t))
    .map((t) => [t, NAME_MAP.get(t)])
    .filter(matchQ);
  const pinnedSet = new Set(pinned.map(([t]) => t));
  return [...pinned, ...base.filter((x) => !pinnedSet.has(x[0]) && matchQ(x))];
}

function addWatch(t) {
  if (!NAME_MAP.has(t)) return;
  state.watchCustom = [t, ...(state.watchCustom || []).filter((x) => x !== t)];
  saveWatch();
  renderWatch();
}
function removeWatch(t) {
  state.watchCustom = (state.watchCustom || []).filter((x) => x !== t);
  saveWatch();
  renderWatch();
}

function renderWatch() {
  const list = $('#watchList');
  if (!list) return;
  const items = watchTickers();
  $('#watchCount').textContent = items.length;
  if (!items.length) {
    list.innerHTML = '<li class="empty-note">해당하는 종목이 없습니다.</li>';
    return;
  }
  list.innerHTML = items.map(([t, name]) => {
    const q = state.quotes.get(t);
    const cur = q?.currency || (KR_TICKERS.has(t) ? 'KRW' : 'USD');
    const active = state.selected === t ? ' active' : '';
    const pinned = (state.watchCustom || []).includes(t);
    const label = esc(q?.name || name);
    return `<li class="watch-row${pinned ? ' is-pinned' : ''}"><button class="watch-chip${active}" data-symbol="${esc(t)}">
      <span class="chip-line">
        <span class="watch-sym">${esc(t)}</span>
        <span class="watch-name">${label}</span>
      </span>
      <span class="chip-line fig">
        <span class="watch-price">${q ? fmtPrice(q.price, cur) : '—'}</span>
        <span class="watch-change ${classOf(q?.changePct)}">${q ? fmtPct(q.changePct, 1) : '—'}</span>
      </span>
    </button>${pinned
      ? `<button type="button" class="watch-star on" data-unpin="${esc(t)}" aria-label="${label} 관심 고정 해제" title="관심 고정 해제">★</button>`
      : `<button type="button" class="watch-star" data-pin="${esc(t)}" aria-label="${label} 맨 앞에 관심 고정" title="맨 앞에 고정">☆</button>`}</li>`;
  }).join('');
  /* 모바일에서 선택된 칩이 화면 밖이면 가로 스크롤로 보이게 */
  if (window.matchMedia('(max-width: 899px)').matches) {
    const active = list.querySelector('.watch-chip.active');
    if (active) active.scrollIntoView({ block: 'nearest', inline: 'center' });
  }
}

/* ---------- 스캐너 ---------- */
function scannerRows() {
  let rows = ALL_LIST.map(([t, n]) => ({ ticker: t, name: n }));
  if (state.mode === 'kr') rows = rows.filter((r) => KR_TICKERS.has(r.ticker));
  else if (state.mode === 'us') rows = rows.filter((r) => US_TICKERS.has(r.ticker));
  if (state.filter === 'kr') rows = rows.filter((r) => KR_TICKERS.has(r.ticker));
  else if (state.filter === 'us') rows = rows.filter((r) => US_TICKERS.has(r.ticker));
  else if (state.filter === 'oversold') rows = rows.filter((r) => (state.metrics.get(r.ticker)?.rsi ?? 999) <= 30);
  else if (state.filter === 'overbought') rows = rows.filter((r) => (state.metrics.get(r.ticker)?.rsi ?? -1) >= 70);
  else if (state.filter === 'surge') rows = rows.filter((r) => (state.metrics.get(r.ticker)?.vr ?? 0) >= 1.8);
  else if (state.filter === 'uptrend') rows = rows.filter((r) => ['up', 'weak-up'].includes(state.metrics.get(r.ticker)?.trend));
  const q = state.search.trim().toLowerCase();
  if (q) rows = rows.filter((r) => r.name.toLowerCase().includes(q) || r.ticker.toLowerCase().includes(q));

  if (state.sort) {
    const { key, dir } = state.sort;
    const val = (r) => {
      const quote = state.quotes.get(r.ticker) || {};
      const m = state.metrics.get(r.ticker) || {};
      switch (key) {
        case 'name': return r.name;
        case 'price': return quote.price ?? 0;
        case 'changePct': return quote.changePct ?? -999;
        case 'volume': return quote.volume ?? 0;
        case 'marketValue': return marketCapKrw(r.ticker) ?? 0;
        case 'rsi': return m.rsi ?? -999;
        case 'trend': return ['down', 'weak-down', 'mixed', 'weak-up', 'up', 'unknown'].indexOf(m.trend || 'unknown');
        case 'volratio': return m.vr ?? 0;
        default: return 0;
      }
    };
    rows.sort((a, b) => {
      const va = val(a);
      const vb = val(b);
      if (typeof va === 'string' || typeof vb === 'string') return String(va).localeCompare(String(vb), 'ko') * dir;
      return (va - vb) * dir;
    });
  }
  return rows;
}

function sparkSvg(ticker) {
  const m = state.metrics.get(ticker);
  if (!m || !m.closes || m.closes.length < 2) return '<canvas class="spark-canvas" data-spark="' + esc(ticker) + '"></canvas>';
  return `<canvas class="spark-canvas" data-spark="${esc(ticker)}" width="96" height="26"></canvas>`;
}

function renderScanner() {
  const body = $('#scannerBody');
  if (!body) return;
  const rows = scannerRows();
  const sub = $('#scannerSub');
  if (sub) {
    const total = state.mode === 'kr' ? KR_LIST.length : state.mode === 'us' ? US_LIST.length : ALL_LIST.length;
    sub.innerHTML = `관심종목 ${total}개 중 ${rows.length}개 표시 · 기술적 지표는 <b>일봉</b> 기준 · 지연 시세`;
  }
  if (!rows.length) {
    body.innerHTML = '<tr><td colspan="10" class="empty-note">조건에 맞는 종목이 없습니다.</td></tr>';
    return;
  }
  body.innerHTML = rows.map((r) => {
    const q = state.quotes.get(r.ticker) || {};
    const m = state.metrics.get(r.ticker);
    const cur = q.currency || (KR_TICKERS.has(r.ticker) ? 'KRW' : 'USD');
    const tr = trendMeta(m?.trend);
    const vr = m?.vr;
    const rsi = m?.rsi;
    const mcap = q.market === 'KR' ? (q.marketValue || '—') : (Number.isFinite(state.fund.get(r.ticker)?.marketCap) ? fmtUsdCap(state.fund.get(r.ticker).marketCap) : '—');
    const active = state.selected === r.ticker ? ' class="active"' : '';
    const cmpOn = (state.compare || []).includes(r.ticker);
    return `<tr data-symbol="${esc(r.ticker)}"${active}>
      <td><span class="td-coin"><span class="sym">${esc(r.ticker)}</span><span class="nm"><b>${esc(q.name || r.name)}</b><small>${q.market === 'KR' ? '코스피' : '나스닥'} · ${cur === 'KRW' ? '원' : 'USD'}</small></span></span></td>
      <td class="num">${q.price != null ? fmtPrice(q.price, cur) : '…'}</td>
      <td class="num"><span class="pct-badge ${classOf(q.changePct)}">${q.changePct != null ? fmtPct(q.changePct) : '…'}</span></td>
      <td class="num">${Number.isFinite(q.volume) ? fmtCompact(q.volume) : '—'}</td>
      <td class="num">${mcap}</td>
      <td class="num">${Number.isFinite(rsi) ? `<span class="rsi-cell"><span class="rsi-bar"><i class="${rsi >= 70 ? 'up' : rsi <= 30 ? 'down' : ''}" style="width:${Math.max(3, Math.min(100, rsi))}%"></i></span>${rsi.toFixed(0)}</span>` : '…'}</td>
      <td>${m ? `<span class="trend-chip ${tr.cls}">${tr.label}</span>` : '<span class="skel"></span>'}</td>
      <td class="num">${Number.isFinite(vr) ? `<span class="vol-cell"><span class="bar"><i style="width:${Math.min(100, (vr / 3) * 100)}%"></i></span>${vr.toFixed(2)}x</span>` : '…'}</td>
      <td>${sparkSvg(r.ticker)}</td>
      <td class="cmp-cell"><button type="button" class="cmp-btn${cmpOn ? ' on' : ''}" data-act="cmp" data-symbol="${esc(r.ticker)}" aria-pressed="${cmpOn ? 'true' : 'false'}" aria-label="${esc(q.name || r.name)} 비교에 ${cmpOn ? '빼기' : '담기'}">${cmpOn ? '✓' : '＋'}</button></td>
    </tr>`;
  }).join('');
  drawSparks();
  renderCompare();
}

/* ---------- 종목 비교 (최대 3종목) ---------- */
function toggleCompare(t) {
  if (!NAME_MAP.has(t)) return;
  const i = state.compare.indexOf(t);
  if (i >= 0) { state.compare.splice(i, 1); }
  else if (state.compare.length >= 3) { showCompareMsg('최대 3종목까지 비교할 수 있어요. 하나를 빼고 담아 주세요.'); return; }
  else { state.compare.push(t); }
  hideCompareMsg();
  saveCompare();
  renderScanner();
}
let compareMsgTimer = null;
function showCompareMsg(msg) {
  const n = $('#compareMsg');
  if (!n) return;
  n.textContent = msg; n.hidden = false;
  clearTimeout(compareMsgTimer);
  compareMsgTimer = setTimeout(() => { n.hidden = true; }, 3200);
}
function hideCompareMsg() { const n = $('#compareMsg'); if (n) n.hidden = true; }

function retPct(ticker, days) {
  const m = state.metrics.get(ticker);
  if (!m || !m.closes || m.closes.length <= days) return null;
  const c = m.closes;
  const a = c[c.length - 1 - days], b = c[c.length - 1];
  return a > 0 ? (b / a - 1) * 100 : null;
}
function fmtRet(v) {
  if (v == null) return '—';
  return `<span class="${classOf(v)}">${v >= 0 ? '+' : ''}${v.toFixed(1)}%</span>`;
}
function renderCompare() {
  const card = $('#compareCard');
  if (!card) return;
  const list = (state.compare || []).filter((t) => NAME_MAP.has(t));
  const cnt = $('#compareCount');
  if (cnt) cnt.textContent = list.length + '/3';
  if (!list.length) { card.hidden = true; return; }
  card.hidden = false;
  const head = list.map((t) => `<th scope="col">${esc(NAME_MAP.get(t) || t)}<small>${esc(t)}</small></th>`).join('');
  const row = (label, fn) => `<tr><th scope="row">${label}</th>${list.map((t) => `<td>${fn(t)}</td>`).join('')}</tr>`;
  const priceFn = (t) => {
    const q = state.quotes.get(t);
    const cur = q?.currency || (KR_TICKERS.has(t) ? 'KRW' : 'USD');
    return q && q.price != null ? fmtPrice(q.price, cur) : '—';
  };
  const per = (t) => { const f = state.fund.get(t) || {}; return Number.isFinite(f.per) ? (f.per < 0 ? `<span class="down">${f.per.toFixed(1)}</span>` : f.per.toFixed(1)) : '—'; };
  const pbr = (t) => { const f = state.fund.get(t) || {}; return Number.isFinite(f.pbr) ? f.pbr.toFixed(2) : '—'; };
  const div = (t) => { const f = state.fund.get(t) || {}; return Number.isFinite(f.divYield) ? f.divYield.toFixed(2) + '%' : '—'; };
  const rsiFn = (t) => { const m = state.metrics.get(t); return m && Number.isFinite(m.rsi) ? `<span class="${m.rsi >= 70 ? 'up' : m.rsi <= 30 ? 'down' : ''}">${m.rsi.toFixed(1)}</span>` : '…'; };
  const vr = (t) => { const m = state.metrics.get(t); return m && Number.isFinite(m.vr) ? m.vr.toFixed(2) + 'x' : '…'; };
  const table = $('#compareTable');
  if (table) {
    table.innerHTML = `<thead><tr><th scope="col">지표</th>${head}</tr></thead><tbody>` +
      row('현재가', priceFn) +
      row('1개월 수익률', (t) => fmtRet(retPct(t, 21))) +
      row('3개월 수익률', (t) => fmtRet(retPct(t, 63))) +
      row('PER', per) +
      row('PBR', pbr) +
      row('배당수익률', div) +
      row('RSI(14)', rsiFn) +
      row('거래량 비율', vr) +
      '</tbody>';
  }
}

let scannerRerenderTimer = null;
function renderScannerRowsOnly() {
  if (scannerRerenderTimer) return;
  scannerRerenderTimer = setTimeout(() => { scannerRerenderTimer = null; renderScanner(); }, 180);
}

function drawSparks() {
  $$('#scannerBody canvas[data-spark]').forEach((cv) => {
    const m = state.metrics.get(cv.dataset.spark);
    if (!m || !m.closes || m.closes.length < 2) return;
    const len = m.closes.length;
    const varName = m.closes[len - 1] >= m.closes[0] ? '--up' : '--down';
    const stroke = getComputedStyle(document.documentElement).getPropertyValue(varName).trim() || '#888';
    TerminalChart.sparkline(cv, m.closes, stroke, null);
  });
}

/* ---------- 지연 시세 스트립 ---------- */
function updateDataStrip() {
  const gen = state.status?.generatedAt;
  const t = gen ? Date.parse(gen) : NaN;
  const elapsed = Date.now() - t;
  const stale = Number.isFinite(elapsed) && elapsed > 30 * 60 * 1000;
  $('#dsText').textContent = Number.isFinite(t)
    ? `마지막 수집 ${kstDate(t)} (${relativeTime(elapsed)})`
    : '마지막 수집 시각 확인 불가 · 갱신 지연';
  const kr = krState();
  const us = usState();
  $('#dsMarket').textContent = `🇰🇷 코스피 ${kr.label} · 🇺🇸 나스닥 ${us.label}`;
  $('#dsWarn').hidden = !stale;
  $('#dataStrip').dataset.stale = String(stale || !Number.isFinite(t));
  $('#statusUpdate').textContent = Number.isFinite(t) ? `마지막 수집 ${kstDate(t)} · ${relativeTime(elapsed)}` : '마지막 수집 —';
  $('#statusSource').textContent = '지연 시세 · 참고용 지표 시각화';
  $('#statusAuto').textContent = state.settings.autoInt ? `자동 확인 ${state.settings.autoInt < 60 ? state.settings.autoInt + '초' : Math.round(state.settings.autoInt / 60) + '분'}` : '자동 확인 꺼짐';
  if (stale) {
    $('#chartSource').hidden = false;
    $('#chartSource').textContent = '갱신 지연 · 마지막 정상 데이터';
  } else if (!$('#chartSource').hidden) {
    $('#chartSource').hidden = true;
    $('#chartSource').textContent = '';
  }
}

/* ---------- 시장 모드 ---------- */
function applyMarket(mode, { silent = false } = {}) {
  if (!MARKET_CYCLE.includes(mode)) mode = 'all';
  state.mode = mode;
  saveMode();
  const m = MARKETS[mode];
  const btn = $('#marketToggle');
  btn.dataset.market = mode;
  $('#mtFlag').textContent = m.flag;
  $('#mtLabel').textContent = m.label;
  $('#mtSub').textContent = m.sub;
  btn.setAttribute('aria-label', `시장 전환: 현재 ${m.label}`);
  btn.classList.remove('swap');
  void btn.offsetWidth;
  btn.classList.add('swap');

  const allowed = mode === 'kr' ? KR_TICKERS : mode === 'us' ? US_TICKERS : null;
  const current = state.selected;
  const valid = current && (state.indices.has(current) || (allowed ? allowed.has(current) : true));
  if (!valid) {
    const fallback = state.lastSymbol[mode] || (mode === 'us' ? 'NVDA' : '005930');
    state.selected = allowed && allowed.has(fallback) ? fallback : (mode === 'us' ? 'NVDA' : '005930');
  }
  /* 국장/미장 필터 칩은 전체 모드에서만 의미가 있다 */
  $$('#scannerFilters [data-filter="kr"], #scannerFilters [data-filter="us"]')
    .forEach((b) => { b.hidden = mode !== 'all'; });
  if (mode !== 'all' && ['kr', 'us'].includes(state.filter)) {
    state.filter = 'all';
    $$('#scannerFilters button').forEach((x) => x.classList.toggle('on', x.dataset.filter === 'all'));
  }
  writeUrl();
  renderMarketBar();
  renderWatch();
  renderScanner();
  updateChartHeader();
  if (!silent) loadChart();
}

function cycleMarket() {
  const i = MARKET_CYCLE.indexOf(state.mode);
  applyMarket(MARKET_CYCLE[(i + 1) % MARKET_CYCLE.length]);
}

function selectSymbol(sym, { scroll = false } = {}) {
  if (!sym) return;
  state.selected = sym;
  if (KR_TICKERS.has(sym) || US_TICKERS.has(sym)) {
    if (state.mode === 'all' || (state.mode === 'kr' && KR_TICKERS.has(sym)) || (state.mode === 'us' && US_TICKERS.has(sym))) {
      state.lastSymbol[state.mode] = sym;
      saveSymbols();
    }
  }
  writeUrl();
  renderWatch();
  renderScanner();
  updateChartHeader();
  loadChart();
  if (scroll && window.matchMedia('(max-width: 899px)').matches) {
    $('#chartPanel').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

/* ---------- 이벤트 ---------- */
function bindEvents() {
  $('#marketToggle').addEventListener('click', cycleMarket);

  $('#watchList').addEventListener('click', (e) => {
    const pin = e.target.closest('[data-pin]');
    if (pin) { addWatch(pin.dataset.pin); return; }
    const unpin = e.target.closest('[data-unpin]');
    if (unpin) { removeWatch(unpin.dataset.unpin); return; }
    const b = e.target.closest('[data-symbol]');
    if (b) selectSymbol(b.dataset.symbol, { scroll: true });
  });

  $('#watchFilter').addEventListener('input', renderWatch);

  $('#watchAddBtn').addEventListener('click', () => {
    const row = $('#watchAddRow');
    row.hidden = !row.hidden;
    $('#watchAddBtn').setAttribute('aria-expanded', String(!row.hidden));
    if (!row.hidden) {
      $('#watchAddHint').textContent = '수집 중인 16개 종목 중에서 골라 맨 앞에 고정해요. 입력값은 이 브라우저(localStorage)에 저장돼요.';
      $('#watchAddInput').focus();
    }
  });
  function confirmWatchAdd() {
    const inp = $('#watchAddInput');
    const hint = $('#watchAddHint');
    const q = inp.value.trim().toLowerCase();
    if (!q) { hint.textContent = '종목명이나 코드를 입력해 주세요.'; inp.focus(); return; }
    const exact = ALL_LIST.find(([t, n]) => t.toLowerCase() === q || n.toLowerCase() === q);
    const matches = exact ? [exact] : ALL_LIST.filter(([t, n]) => t.toLowerCase().includes(q) || n.toLowerCase().includes(q));
    if (!matches.length) {
      hint.textContent = '지금은 지연 시세를 수집하는 16개 종목만 추가할 수 있어요. 이 종목은 수집 스크립트(collect_stock.py)의 유니버스에 넣어야 데이터가 생겨요.';
      return;
    }
    if (matches.length > 1) {
      hint.textContent = '여러 종목이 찾아졌어요: ' + matches.map(([t, n]) => n + '(' + t + ')').join(', ') + ' — 코드를 넣으면 정확히 골라요.';
      return;
    }
    addWatch(matches[0][0]);
    inp.value = '';
    hint.textContent = matches[0][1] + '(' + matches[0][0] + ')을(를) 관심종목 맨 앞에 고정했어요.';
  }
  $('#watchAddConfirm').addEventListener('click', confirmWatchAdd);
  $('#watchAddInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); confirmWatchAdd(); } });

  $('#marketBar').addEventListener('click', (e) => {
    const b = e.target.closest('[data-index]');
    if (b) selectSymbol(b.dataset.index);
  });

  $('#scannerBody').addEventListener('click', (e) => {
    const cmp = e.target.closest('[data-act="cmp"]');
    if (cmp) { toggleCompare(cmp.dataset.symbol); return; }
    const tr = e.target.closest('tr[data-symbol]');
    if (tr) selectSymbol(tr.dataset.symbol, { scroll: true });
  });
  $('#compareClear').addEventListener('click', () => { state.compare = []; hideCompareMsg(); saveCompare(); renderScanner(); });

  $('#scannerFilters').addEventListener('click', (e) => {
    const b = e.target.closest('[data-filter]');
    if (!b) return;
    state.filter = b.dataset.filter;
    $$('#scannerFilters button').forEach((x) => x.classList.toggle('on', x === b));
    renderScanner();
  });

  $('#scannerFilter').addEventListener('input', (e) => {
    state.search = e.target.value;
    renderScanner();
  });

  $$('#scannerTable th.sortable').forEach((th) => {
    th.addEventListener('click', () => {
      const key = th.dataset.sort;
      if (state.sort && state.sort.key === key) {
        state.sort = state.sort.dir === 1 ? { key, dir: -1 } : null;
      } else {
        state.sort = { key, dir: key === 'name' || key === 'trend' ? 1 : -1 };
      }
      $$('#scannerTable th').forEach((x) => { x.removeAttribute('data-dir'); x.setAttribute('aria-sort', 'none'); });
      if (state.sort) {
        th.dataset.dir = state.sort.dir === 1 ? 'asc' : 'desc';
        th.setAttribute('aria-sort', state.sort.dir === 1 ? 'ascending' : 'descending');
      }
      renderScanner();
    });
  });

  $$('#tfTabs button').forEach((b) => {
    b.addEventListener('click', () => {
      if (state.tf === b.dataset.tf) return;
      state.tf = b.dataset.tf;
      $$('#tfTabs button').forEach((x) => {
        const on = x === b;
        x.classList.toggle('active', on);
        x.setAttribute('aria-selected', String(on));
      });
      loadChart();
    });
  });

  $$('#rangeTabs button').forEach((b) => {
    b.addEventListener('click', () => {
      state.range = +b.dataset.range;
      $$('#rangeTabs button').forEach((x) => x.classList.toggle('active', x === b));
      const n = state.range === 0 ? state.chartBars.length : Math.min(state.chartBars.length, state.tf === '1w' ? Math.max(4, Math.round(state.range / 5)) : state.range);
      chart.setViewCount(n || 20);
    });
  });

  $('#overlayToggles').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    b.classList.toggle('on');
    if (b.dataset.ma) {
      chart.setOverlays({ ['ma' + b.dataset.ma]: b.classList.contains('on') });
    } else if (b.dataset.ind === 'bb') {
      chart.setOverlays({ bb: b.classList.contains('on') });
    } else if (b.dataset.ind === 'pivot') {
      chart.setOverlays({ pivot: b.classList.contains('on') });
    } else if (b.dataset.ind === 'volume') {
      chart.setOverlays({ volume: b.classList.contains('on') });
    }
    setTimeout(updateRefStrip, 40);
  });

  $('#chartReset').addEventListener('click', () => {
    const n = state.range === 0 ? chart.bars.length : Math.min(chart.bars.length, state.range);
    chart.setViewCount(n);
    updateRefStrip();
  });

  $('#refreshBtn').addEventListener('click', async () => {
    $('#refreshBtn').classList.add('spin');
    try {
      state.candles.delete(state.selected);
      await loadCore();
      await loadCandles(state.selected, { force: true });
      renderMarketBar();
      updateChartHeader();
      await loadChart();
      ensureAllCandles();
      updateDataStrip();
    } catch (e) {
      updateDataStrip();
    } finally {
      setTimeout(() => $('#refreshBtn').classList.remove('spin'), 600);
    }
  });

  $('#themeBtn').addEventListener('click', () => {
    state.settings.theme = state.settings.theme === 'dark' ? 'light' : 'dark';
    saveSettings();
    applyTheme();
    drawSparks();
  });

  $('#settingsBtn').addEventListener('click', () => { $('#settingsModal').hidden = false; });
  $$('[data-close]').forEach((b) => b.addEventListener('click', () => { b.closest('.modal').hidden = true; }));
  $('#settingsModal').addEventListener('click', (e) => { if (e.target.id === 'settingsModal') e.target.hidden = true; });

  $('#themeSeg').addEventListener('click', (e) => {
    const b = e.target.closest('[data-theme-opt]');
    if (!b) return;
    state.settings.theme = b.dataset.themeOpt;
    saveSettings();
    applyTheme();
    drawSparks();
  });
  $('#updownSeg').addEventListener('click', (e) => {
    const b = e.target.closest('[data-updown-opt]');
    if (!b) return;
    state.settings.updown = b.dataset.updownOpt;
    saveSettings();
    applyTheme();
    drawSparks();
    renderMarketBar();
    renderScanner();
    renderWatch();
  });
  $('#intervalSeg').addEventListener('click', (e) => {
    const b = e.target.closest('[data-int]');
    if (!b) return;
    state.settings.autoInt = +b.dataset.int;
    saveSettings();
    applyTheme();
    startAutoRefresh();
    updateDataStrip();
  });
  $('#resetSettings').addEventListener('click', () => {
    state.settings = { theme: 'dark', updown: 'kr', autoInt: 60 };
    state.mode = 'all';
    state.filter = 'all';
    saveSettings();
    applyTheme();
    startAutoRefresh();
    applyMarket('all');
    $$('#scannerFilters button').forEach((x) => x.classList.toggle('on', x.dataset.filter === 'all'));
  });

  $$('.mobile-nav button').forEach((btn) => {
    btn.addEventListener('click', () => {
      $$('.mobile-nav button').forEach((b) => b.classList.toggle('active', b === btn));
      const target = btn.dataset.view === 'chart' ? '#chartPanel' : btn.dataset.view === 'analysis' ? '#analysisPanel' : '#scannerPanel';
      $(target)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });

  window.addEventListener('resize', () => { if (chart) chart.render(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) pollStatus(true); });
}

/* ---------- 자동 확인 ---------- */
async function pollStatus(force = false) {
  if (force && Date.now() - (state.lastPollAt || 0) < 60000) return;
  state.lastPollAt = Date.now();
  try {
    const status = await fetchJson('data/status.json');
    const gen = status?.generatedAt || '';
    if (force || (gen && gen !== state.lastGeneratedAt)) {
      const first = !state.lastGeneratedAt;
      state.lastGeneratedAt = gen;
      state.status = status;
      await loadCore();
      state.candles.clear();
      state.metrics.clear();
      await loadCandles(state.selected, { force: true });
      renderMarketBar();
      updateChartHeader();
      await loadChart({ silent: true });
      ensureAllCandles();
      if (first) updateDataStrip();
    }
    updateDataStrip();
  } catch (e) {
    updateDataStrip();
  }
}

function startAutoRefresh() {
  if (state.refreshTimer) clearInterval(state.refreshTimer);
  state.refreshTimer = null;
  if (!state.settings.autoInt) return;
  state.refreshTimer = setInterval(() => { if (!document.hidden) pollStatus(); }, state.settings.autoInt * 1000);
  state.statusTimer = setInterval(updateDataStrip, 30000);
}

/* ---------- 초기화 ---------- */
async function boot() {
  loadStore();
  readUrl();
  applyTheme();
  initChart();
  bindEvents();
  renderWatch();
  renderScanner();
  updateDataStrip();

  try {
    await loadCore();
    state.lastGeneratedAt = state.status?.generatedAt || '';
    /* 선택 종목 결정: URL → 저장값 → 시장 기본값 */
    const allowed = state.mode === 'kr' ? KR_TICKERS : state.mode === 'us' ? US_TICKERS : null;
    if (!state.selected || (!state.indices.has(state.selected) && allowed && !allowed.has(state.selected))) {
      state.selected = state.lastSymbol[state.mode] || (state.mode === 'us' ? 'NVDA' : '005930');
    }
    if (!state.quotes.has(state.selected) && !state.indices.has(state.selected) && state.quotes.size) {
      state.selected = state.mode === 'us' ? 'NVDA' : '005930';
    }
    applyMarket(state.mode, { silent: true });
    renderMarketBar();
    updateChartHeader();
    await loadCandles(state.selected);
    await loadChart();
    updateDataStrip();
    ensureAllCandles();
    startAutoRefresh();
  } catch (e) {
    $('#chartState').hidden = false;
    $('#chartState').classList.add('error');
    $('#chartState').textContent = '시세 데이터를 불러오지 못했습니다. 연결을 확인한 뒤 새로고침해 주세요.';
    updateDataStrip();
    startAutoRefresh();
  }

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }
}

boot();
