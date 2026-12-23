/* Funnest Charts adapter — local, pinned, Apache-2.0 library. The original
   TerminalChart remains the fallback and owns the existing indicator/guide data. */
import { TerminalChart } from './chart.js?v=1.0.44';

const VENDOR = '../vendor/funnest-core-0.11.112.js';
const MODE_KEY = 'coin.chartMode';
const DRAW_KEY = 'coin.drawings.v1';

/* 작도(추세선·수평선·피보나치)를 브라우저에 보관해 새로고침 후에도 남긴다 (종목|시간봉별, 최대 30개) */
function loadDrawings() {
  try {
    const raw = JSON.parse(localStorage.getItem(DRAW_KEY) || '[]');
    if (Array.isArray(raw)) {
      const m = new Map();
      raw.forEach((pair) => { if (Array.isArray(pair) && pair.length === 2 && typeof pair[0] === 'string') m.set(pair[0], pair[1]); });
      return m;
    }
  } catch (e) { /* noop */ }
  return new Map();
}
function persistDrawings(map) {
  try {
    let entries = [...map.entries()].slice(-30);
    let raw = JSON.stringify(entries);
    while (raw.length > 180000 && entries.length > 1) { entries = entries.slice(1); raw = JSON.stringify(entries); }
    localStorage.setItem(DRAW_KEY, raw);
  } catch (e) { /* 용량 초과 시 무시 */ }
}
const PERIODS = [5, 20, 60, 120];
const CHART_TYPES = new Set(['candles', 'hollow', 'heikin', 'bars', 'line', 'area']);
const DRAW_TOOLS = new Set(['trendline', 'horizontal', 'fibonacci']);
function preference() { try { return localStorage.getItem(MODE_KEY) === 'classic' ? 'classic' : 'pro'; } catch { return 'pro'; } }
function remember(mode) { try { localStorage.setItem(MODE_KEY, mode); } catch {} }

// Existing API gives UTC epoch ms (t) and OHLCV (o,h,l,c,v). Do not create or
// interpolate missing candles or make a second request to an exchange.
export function toFunnestBars(bars) {
  const valid = new Map();
  for (const b of bars) {
    if (![b.t, b.o, b.h, b.l, b.c].every(Number.isFinite) || b.t <= 0 ||
      Math.min(b.o, b.h, b.l, b.c) <= 0 || b.h < Math.max(b.o, b.c, b.l) || b.l > Math.min(b.o, b.c)) continue;
    valid.set(b.t, { time: b.t, open: b.o, high: b.h, low: b.l, close: b.c,
      ...(Number.isFinite(b.v) && b.v >= 0 ? { volume: b.v } : {}) });
  }
  return [...valid.values()].sort((a, b) => a.time - b.time);
}

export class ProTerminalChart extends TerminalChart {
  constructor(canvas, options = {}) {
    super(canvas, options);
    this.host = document.getElementById('funnestChart');
    this.wrap = canvas.parentElement;
    this.controls = document.getElementById('proChartTools');
    this.credit = document.getElementById('funnestCredit');
    this.modeButtons = [...document.querySelectorAll('[data-chart-mode]')];
    this.status = document.getElementById('chartModeStatus');
    this.onHover = options.onHover;
    this.mode = 'classic';
    this.chartType = 'candles';
    this.loadToken = 0;
    this.drawingsByKey = loadDrawings();
    this.proKey = '';
    this._syncModeUI();
    // 작도 변경을 놓치지 않도록 포인터 종료·탭 숨김 시점에도 저장
    this.host?.addEventListener('pointerup', () => { if (this.mode === 'pro') setTimeout(() => this._saveDrawings(), 40); });
    window.addEventListener('pagehide', () => this._saveDrawings());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this._saveDrawings(); });
    this.modeButtons.forEach(b => b.addEventListener('click', () => this.setMode(b.dataset.chartMode)));
    this.controls?.addEventListener('change', e => {
      if (e.target.id === 'proChartType' && CHART_TYPES.has(e.target.value)) {
        this.chartType = e.target.value;
        this._safe(() => this.pro?.setChartType(this.chartType));
      }
    });
    this.controls?.addEventListener('click', e => {
      const b = e.target.closest('button[data-draw]');
      if (!b || !this.pro) return;
      this._safe(() => {
        const tool = b.dataset.draw;
        if (tool === 'clear') { this.pro.setDrawingTool(null); this.pro.clearDrawings(); setTimeout(() => this._saveDrawings(), 0); }
        else if (tool === 'cursor') { this.pro.setDrawingTool(null); }
        else if (DRAW_TOOLS.has(tool)) { this.pro.setDrawingTool(tool); }
      });
    });
    if (preference() === 'pro') void this.setMode('pro', { save: false });
  }

  _syncModeUI() {
    const pro = this.mode === 'pro';
    this.wrap.classList.toggle('funnest-active', pro);
    if (this.host) this.host.hidden = !pro;
    this.canvas.setAttribute('aria-hidden', String(pro));
    if (this.controls) this.controls.hidden = !pro;
    if (this.credit) this.credit.hidden = !pro;
    this.modeButtons.forEach(b => {
      const active = b.dataset.chartMode === this.mode;
      b.classList.toggle('active', active);
      b.setAttribute('aria-pressed', String(active));
    });
  }

  _saveDrawings() {
    if (this.pro && this.proKey && !this.proKey.startsWith('|')) {
      try { this.drawingsByKey.set(this.proKey, this.pro.getDrawings()); } catch (e) { return; }
      // 종목·시간봉별 작도를 최대 30개까지 보관하고 localStorage에 영속화한다.
      while (this.drawingsByKey.size > 30) this.drawingsByKey.delete(this.drawingsByKey.keys().next().value);
      persistDrawings(this.drawingsByKey);
    }
  }
  _classic(message = '', save = false) {
    ++this.loadToken;
    if (this.pro) {
      try { this._saveDrawings(); this.pro.destroy(); } catch (err) { console.warn('Funnest chart cleanup', err); }
    }
    this.pro = null;
    this.proKey = '';
    this.guideOverlay = null;
    if (this.host) this.host.replaceChildren();
    this.mode = 'classic';
    this.hover = null;
    this.hideTooltip();
    this._syncModeUI();
    if (this.status) this.status.textContent = message;
    if (save) remember('classic');
    this._resize();
    super.render();
    this.onHover?.();
  }
  _safe(fn) {
    try { return fn(); } catch (err) {
      console.warn('Funnest chart failed; keeping the existing chart', err);
      this._classic('프로 차트 오류 · 기본 차트로 전환');
    }
  }
  _theme() {
    const c = this.colors;
    return { background: c.panel, surface: c.panel, text: c.textStrong, textSecondary: c.text,
      grid: c.grid, border: c.border, crosshair: c.cross, up: c.up, down: c.down, accent: c.accent,
      fontFamily: 'Pretendard, system-ui, sans-serif', fontSize: 11, radius: 3 };
  }
  async setMode(mode, { save = true } = {}) {
    if (mode === 'classic') { this._classic('', save); return; }
    if (mode !== 'pro' || !this.host) return;
    if (this.pro) { if (save) remember('pro'); return; }
    const token = ++this.loadToken;
    if (this.status) this.status.textContent = '프로 차트 불러오는 중…';
    try {
      const { createChart } = await import(VENDOR);
      if (token !== this.loadToken) return;
      this.mode = 'pro';
      this._syncModeUI();
      this.hideTooltip();
      this.pro = createChart(this.host, {
        locale: 'ko', displayTimezone: 'Asia/Seoul', timezone: 'Asia/Seoul',
        theme: this._theme(), volume: this.overlays.volume, keyboardShortcuts: false,
        timeScale: { barSpacing: 7, minBarSpacing: 2, rightOffset: 3 },
        // Everything continues to use the terminal's existing public quote/candle feed.
        settings: { volume: this.overlays.volume }
      });
      this.pro.setChartType(this.chartType);
      this.guideOverlay = this.pro.addOverlay({ render: rc => this._drawGuides(rc) });
      this.pro.on('crosshairMove', info => {
        const index = info ? this.bars.findIndex(b => b.t === info.time) : -1;
        if (index < 0) { this.hover = null; this.hideTooltip(); }
        else {
          this.hover = { index, x: info.x, y: info.y };
          // The existing OHLC/RSI/MACD tooltip is retained, using real candles.
          this.showTooltip(index, info.x, this.bars, 0);
        }
        this.onHover?.();
      });
      this.pro.on('drawingToolChange', tool => {
        this.controls?.querySelectorAll('[data-draw]').forEach(b => {
          if (DRAW_TOOLS.has(b.dataset.draw) || b.dataset.draw === 'cursor') {
            const active = b.dataset.draw === (tool || 'cursor');
            b.classList.toggle('on', active); b.setAttribute('aria-pressed', String(active));
          }
        });
      });
      this._syncIndicators();
      this._syncData(true);
      if (this.status) this.status.textContent = '';
      if (save) remember('pro');
    } catch (err) {
      if (token !== this.loadToken) return;
      console.warn('Funnest chart could not load', err);
      this._classic('프로 차트 오류 · 기본 차트로 전환');
    }
  }
  _syncIndicators() {
    if (!this.pro) return;
    const c = this.colors;
    const enabled = PERIODS.filter(p => this.overlays[`ma${p}`]);
    const configs = [];
    if (enabled.length) configs.push({id: 'terminal-ma', type: 'ma', params: {lines: enabled.map(period => ({period, source:'close'}))},
      styles: Object.fromEntries(enabled.map((p,i) => [`l${i}`, {color:c[`ma${p}`], width:1.2}])) });
    if (this.overlays.bb) configs.push({id:'terminal-bb', type:'bb', params:{period:20,mult:2,source:'close'}});
    configs.push({id:'terminal-rsi', type:'rsi', params:{period:14,source:'close'}});
    configs.push({id:'terminal-macd', type:'macd', params:{fast:12,slow:26,signal:9,source:'close'}});
    this.pro.setIndicators(configs);
    this.pro.setVolumeVisible(this.overlays.volume);
    this.guideOverlay?.redraw();
  }
  _drawGuides({ painter, coords, palette }) {
    const lines = [];
    if (this.overlays.pivot && this.pivots) {
      for (const k of ['r2','r1','p','s1','s2']) {
        lines.push({price:this.pivots[k], color:k.startsWith('r') ? this.colors.up : k.startsWith('s') ? this.colors.down : this.colors.text, dash:[2,4]});
      }
    }
    for (const g of this.guides) if (!g.symbol || g.symbol === this.symbol) lines.push({...g, color:g.color || this.colors.accent});
    for (const g of lines) {
      if (!Number.isFinite(g.price)) continue;
      const y = coords.priceToY(g.price);
      if (!Number.isFinite(y) || y < 3 || y > coords.height - 3) continue;
      painter.hLine(y, 0, coords.plotWidth, g.color, g.dash || [5,4]);
      if (g.label) {
        const ctx = painter.ctx; ctx.save(); ctx.font = '600 10px Pretendard, system-ui, sans-serif';
        const w = painter.measure(g.label)+10;
        painter.roundRect(5, Math.max(1,Math.min(coords.height-16,y-8)), w, 16, 3, palette.background || this.colors.panel);
        painter.text(g.label, 10, Math.max(9,Math.min(coords.height-8,y)), g.color, 'left'); ctx.restore();
      }
    }
  }
  _syncData(forceReset = false) {
    if (!this.pro) return;
    const bars = toFunnestBars(this.bars);
    if (this.bars.length && !bars.length) throw new Error('Invalid OHLCV for Funnest');
    const key = `${this.symbol}|${this.tf}`;
    const changed = forceReset || key !== this.proKey;
    const wasRealtime = this.pro.isAtRealtime();
    const previous = this.pro.getVisibleTimeRange();
    if (changed) { this._saveDrawings(); this.proKey = key; this.pro.setDrawingTool(null); }
    const last = bars.at(-1);
    if (last) {
      const p = Math.abs(last.close);
      const precision = p < 1 ? 4 : p < 10 ? 3 : p < 100 ? 2 : p < 1000 ? 1 : 0;
      this.pro.setPriceFormat({ precision, tickSize: 10 ** -precision });
    }
    this.pro.setData(bars);
    if (changed) {
      this.pro.setDrawings(this.drawingsByKey.get(key) || []);
      if (bars.length > 1) {
        const count = Math.min(bars.length, this.host.clientWidth < 540 ? 60 : 120);
        const gap = Math.max(1, last.time - bars[bars.length-2].time);
        this.pro.setVisibleTimeRange({from:bars[bars.length-count].time,to:last.time+gap*2});
      }
    } else if (previous && bars.length > 1) {
      const span = previous.to - previous.from;
      if (wasRealtime && span > 0) {
        // Keep the user's selected zoom level while tracking the latest candle.
        const delta = bars.length > 1 ? Math.max(1,last.time-bars[bars.length-2].time)*2 : 0;
        this.pro.setVisibleTimeRange({from:last.time+delta-span,to:last.time+delta});
      } else if (!wasRealtime) this.pro.setVisibleTimeRange(previous);
    }
    this.guideOverlay?.redraw();
  }
  // The legacy state remains authoritative; in pro mode only the new engine renders.
  render() { if (this.mode !== 'pro' || !this.pro) super.render(); }
  setData(bars, options) { super.setData(bars, options); this._safe(() => this._syncData()); }
  updateLastPrice(price) {
    super.updateLastPrice(price);
    if (this.pro && Number.isFinite(price)) this._safe(() => {
      const last = this.bars.at(-1); const converted = last ? toFunnestBars([last])[0] : null;
      if (converted) this.pro.update(converted);
      this.guideOverlay?.redraw();
    });
  }
  setOverlays(next) { super.setOverlays(next); this._safe(() => this._syncIndicators()); }
  setGuides(list) { super.setGuides(list); this._safe(() => this.guideOverlay?.redraw()); }
  refreshColors() { super.refreshColors(); this._safe(() => { if (this.pro) { this.pro.setTheme(this._theme()); this._syncIndicators(); } }); }
  resetView() { super.resetView(); this._safe(() => this.pro?.resetView()); }
}
