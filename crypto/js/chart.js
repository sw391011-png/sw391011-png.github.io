/* ==========================================================================
   chart.js — Canvas 캔들 차트 엔진
   메인(캔들+거래량) / RSI / MACD 3단 팬을 하나의 캔버스에 그리고
   십자선·툴팁·휠 확대·드래그 이동·핀치 줌을 지원합니다.
   ========================================================================== */

import { sma, bollinger, rsi, macd, pivotLevels } from './indicators.js?v=1.0.34';

const TF_LABEL = { '15m': '15분', '1h': '1시간', '4h': '4시간', '1d': '일봉', '1w': '주봉' };

const timeFmt = (opts) => new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', ...opts });

function cssVar(name, fallback) {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback;
}

export class TerminalChart {
  constructor(canvas, { tooltip, onViewChange } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.tooltip = tooltip;
    this.onViewChange = onViewChange;
    this.bars = [];
    this.series = null;
    this.tf = '1h';
    this.symbol = '';
    this.overlays = { ma5: true, ma20: true, ma60: true, ma120: false, bb: false, volume: true, pivot: false };
    this.pivots = null;
    this.guides = [];
    this.view = { count: 100, end: 0 };
    this.hover = null;
    this.drag = null;
    this.pointers = new Map();
    this.pinch = null;
    this.pad = { left: 8, right: 80, top: 10, bottom: 22 };
    this.colors = this.readColors();
    this.dpr = Math.max(1, Math.min(3, window.devicePixelRatio || 1));
    this._bind();
    this._resize();
  }

  readColors() {
    return {
      up: cssVar('--up', '#f04452'),
      down: cssVar('--down', '#2f6bff'),
      text: cssVar('--text-2', '#93a1b5'),
      textStrong: cssVar('--text', '#e6edf6'),
      grid: cssVar('--grid', 'rgba(255,255,255,0.06)'),
      cross: cssVar('--cross', 'rgba(180,200,230,0.55)'),
      panel: cssVar('--panel', '#111823'),
      border: cssVar('--border', '#26303f'),
      accent: cssVar('--accent', '#6b9bff'),
      ma5: cssVar('--ma5', '#f5b544'),
      ma20: cssVar('--ma20', '#6b9bff'),
      ma60: cssVar('--ma60', '#c07dff'),
      ma120: cssVar('--ma120', '#4fd1b5'),
      rsi: cssVar('--rsi', '#8f7bff'),
      macd: cssVar('--macd', '#4fb0ff'),
      signal: cssVar('--signal', '#f5b544'),
      vol: cssVar('--vol', 'rgba(150,170,200,0.35)'),
      bbFill: cssVar('--bb-fill', 'rgba(107,155,255,0.07)')
    };
  }

  refreshColors() { this.colors = this.readColors(); this.render(); }

  /* ---------- 데이터 ---------- */
  setData(bars, { tf = this.tf, symbol = this.symbol } = {}) {
    const firstLoad = !this.bars.length || this.tf !== tf || this.symbol !== symbol;
    this.bars = bars.slice();
    this.tf = tf;
    this.symbol = symbol;
    this.computeSeries();
    if (firstLoad) {
      this.view = { count: Math.min(bars.length, bars.length > 140 ? 120 : bars.length), end: bars.length };
    } else {
      this.view.end = Math.min(this.bars.length, Math.max(this.view.count, this.view.end));
      this.view.count = Math.min(this.view.count, this.bars.length);
    }
    this.render();
  }

  /** 실시간 현재가로 마지막 봉 종가 갱신 */
  updateLastPrice(price) {
    if (!this.bars.length || !Number.isFinite(price)) return;
    const last = this.bars[this.bars.length - 1];
    last.c = price;
    if (price > last.h) last.h = price;
    if (price < last.l) last.l = price;
    this.computeSeries();
    this.render();
  }

  computeSeries() {
    const closes = this.bars.map((b) => b.c);
    this.pivots = pivotLevels(this.bars);
    this.series = {
      ma5: sma(closes, 5),
      ma20: sma(closes, 20),
      ma60: sma(closes, 60),
      ma120: sma(closes, 120),
      bb: bollinger(closes, 20, 2),
      rsi: rsi(closes, 14),
      macd: macd(closes, 12, 26, 9),
      closes
    };
  }

  setOverlays(next) {
    this.overlays = { ...this.overlays, ...next };
    this.render();
  }

  /** 목표가·손절가·평단 같은 가로 점선 안내선 (trade.js에서 설정) */
  setGuides(list) {
    this.guides = (Array.isArray(list) ? list : []).filter((g) => g && Number.isFinite(g.price)).slice(0, 6);
    this.render();
  }

  setTimeframe(tf) {
    if (this.tf === tf) return;
    this.tf = tf;
    this.view = { count: 0, end: 0 };
  }

  resetView() {
    const n = this.bars.length;
    this.view = { count: Math.min(n, n > 140 ? 120 : n), end: n };
    this.render();
  }

  /* ---------- 크기 ---------- */
  _resize() {
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(320, Math.round(rect.width));
    const h = Math.max(220, Math.round(rect.height));
    this.width = w;
    this.height = h;
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.layout = this.computeLayout();
  }

  computeLayout() {
    const { left, right, top, bottom } = this.pad;
    const w = this.width - left - right;
    const h = this.height - top - bottom;
    const gap = 8;
    const priceH = Math.round(h * 0.5);
    const volH = this.overlays.volume ? Math.round(h * 0.11) : 0;
    const rsiH = Math.round(h * 0.17);
    const macdH = h - priceH - volH - rsiH - gap * 3;
    let y = top;
    const price = { x: left, y, w, h: priceH };
    y += priceH + gap;
    const vol = { x: left, y, w, h: volH };
    y += volH + (volH ? gap : 0);
    const rsiPane = { x: left, y, w, h: rsiH };
    y += rsiH + gap;
    const macdPane = { x: left, y, w, h: Math.max(40, macdH) };
    return { plotW: w, price, vol, rsi: rsiPane, macd: macdPane };
  }

  observeResize() {
    if (this._ro) this._ro.disconnect();
    this._ro = new ResizeObserver(() => {
      const before = this.width;
      const beforeH = this.height;
      this._resize();
      if (Math.abs(before - this.width) > 1 || Math.abs(beforeH - this.height) > 1) this.render();
    });
    this._ro.observe(this.canvas);
  }

  /* ---------- 이벤트 ---------- */
  _bind() {
    const c = this.canvas;
    c.addEventListener('pointermove', (e) => this.onPointerMove(e));
    c.addEventListener('pointerleave', () => { this.hover = null; this.hideTooltip(); this.render(); });
    c.addEventListener('pointerdown', (e) => {
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.pointers.size === 2) {
        const pts = [...this.pointers.values()];
        this.pinch = { dist: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y), count: this.view.count };
        this.drag = null;
      } else {
        this.drag = { x: e.clientX, end: this.view.end, moved: false };
        c.setPointerCapture(e.pointerId);
      }
    });
    c.addEventListener('pointerup', (e) => {
      this.pointers.delete(e.pointerId);
      if (this.pointers.size < 2) this.pinch = null;
      this.drag = null;
    });
    c.addEventListener('pointercancel', (e) => {
      this.pointers.delete(e.pointerId);
      this.pinch = null;
      this.drag = null;
    });
    c.addEventListener('wheel', (e) => this.onWheel(e), { passive: false });
    c.addEventListener('dblclick', () => this.resetView());
  }

  localX(e) { return e.clientX - this.canvas.getBoundingClientRect().left; }

  onPointerMove(e) {
    const rect = this.canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    if (this.pointers.has(e.pointerId)) this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (this.pinch && this.pointers.size === 2) {
      const pts = [...this.pointers.values()];
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (this.pinch.dist > 0) {
        const ratio = dist / this.pinch.dist;
        const next = Math.round(this.pinch.count / ratio);
        this.applyZoom(next, this.width / 2);
      }
      return;
    }

    if (this.drag) {
      const dx = e.clientX - this.drag.x;
      const barW = this.view.count ? this.layout.plotW / this.view.count : 1;
      const shift = Math.round(dx / barW);
      if (Math.abs(dx) > 6) this.drag.moved = true;
      const end = Math.min(this.bars.length, Math.max(this.view.count, this.drag.end - shift));
      if (end !== this.view.end) { this.view.end = end; this.render(); }
      return;
    }

    this.hover = { x, y, index: this.indexAt(x) };
    this.render();
  }

  indexAt(x) {
    const { left } = this.pad;
    const barW = this.layout.plotW / this.view.count;
    const start = this.view.end - this.view.count;
    const i = Math.floor((x - left) / barW);
    if (i < 0 || i >= this.view.count) return null;
    return start + i;
  }

  onWheel(e) {
    e.preventDefault();
    const x = this.localX(e);
    const factor = e.deltaY > 0 ? 1.14 : 0.88;
    this.applyZoom(Math.round(this.view.count * factor), x);
  }

  applyZoom(nextCount, anchorX) {
    const total = this.bars.length;
    if (!total) return;
    const min = Math.min(total, 30);
    const count = Math.max(min, Math.min(total, nextCount));
    if (count === this.view.count) return;
    const { left } = this.pad;
    const start = this.view.end - this.view.count;
    const barWold = this.layout.plotW / this.view.count;
    const anchorIndex = start + ((anchorX - left) / barWold);
    const frac = (anchorIndex - start) / this.view.count;
    let newStart = Math.round(anchorIndex - frac * count);
    newStart = Math.max(0, Math.min(total - count, newStart));
    this.view = { count, end: newStart + count };
    this.render();
  }

  /* ---------- 그리기 ---------- */
  render() {
    if (!this.bars.length) {
      const ctx = this.ctx;
      ctx.clearRect(0, 0, this.width, this.height);
      return;
    }
    const L = this.computeLayout();
    this.layout = L;
    const count = Math.min(this.view.count || this.bars.length, this.bars.length);
    let end = this.view.end || this.bars.length;
    end = Math.max(count, Math.min(this.bars.length, end));
    this.view = { count, end };
    const start = end - count;

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);
    ctx.font = '11px Pretendard, "Inter", system-ui, sans-serif';
    ctx.textBaseline = 'middle';

    const bars = this.bars.slice(start, end);
    const barW = L.plotW / count;

    /* --- 가격 범위 --- */
    let min = Infinity;
    let max = -Infinity;
    bars.forEach((b) => { if (b.l < min) min = b.l; if (b.h > max) max = b.h; });
    const s = this.series;
    const include = (arr) => arr.slice(start, end).forEach((v) => {
      if (v === null || !Number.isFinite(v)) return;
      if (v < min) min = v;
      if (v > max) max = v;
    });
    if (this.overlays.ma5) include(s.ma5);
    if (this.overlays.ma20) include(s.ma20);
    if (this.overlays.ma60) include(s.ma60);
    if (this.overlays.ma120) include(s.ma120);
    if (this.overlays.bb) { include(s.bb.upper); include(s.bb.lower); }
    if (!Number.isFinite(min) || !Number.isFinite(max) || min === max) { min = min || 0; max = max || 1; }
    /* 안내선이 캔들 범위에서 너무 멀면 배율을 망가뜨리므로 가까운 선만 범위에 넣는다 */
    const span = max - min || max * 0.02 || 1;
    this.guides.forEach((g) => {
      if (g.symbol && this.symbol && g.symbol !== this.symbol) return;
      if (g.price < min - span * 0.6 || g.price > max + span * 0.6) return;
      if (g.price < min) min = g.price;
      if (g.price > max) max = g.price;
    });
    const padRange = (max - min) * 0.08 || max * 0.02 || 1;
    const yMin = min - padRange;
    const yMax = max + padRange;
    const priceY = (v) => L.price.y + L.price.h - ((v - yMin) / (yMax - yMin)) * L.price.h;
    const xAt = (i) => this.pad.left + (i - start + 0.5) * barW;

    /* --- 배경 그리드 --- */
    ctx.strokeStyle = this.colors.grid;
    ctx.lineWidth = 1;
    ctx.fillStyle = this.colors.text;
    ctx.textAlign = 'left';
    const rows = 5;
    for (let i = 0; i <= rows; i++) {
      const y = L.price.y + (L.price.h / rows) * i;
      ctx.beginPath();
      ctx.moveTo(this.pad.left, Math.round(y) + 0.5);
      ctx.lineTo(this.pad.left + L.plotW, Math.round(y) + 0.5);
      ctx.stroke();
      const val = yMax - ((yMax - yMin) / rows) * i;
      ctx.fillStyle = this.colors.text;
      ctx.textAlign = 'left';
      ctx.fillText(this.formatPrice(val), this.pad.left + L.plotW + 8, y);
    }

    /* --- 시간축 --- */
    const ticks = Math.max(3, Math.min(7, Math.floor(L.plotW / 90)));
    ctx.textAlign = 'center';
    for (let i = 0; i <= ticks; i++) {
      const idx = Math.min(count - 1, Math.round((count - 1) * (i / ticks)));
      const x = xAt(start + idx);
      ctx.strokeStyle = this.colors.grid;
      ctx.beginPath();
      ctx.moveTo(Math.round(x) + 0.5, L.price.y);
      ctx.lineTo(Math.round(x) + 0.5, L.macd.y + L.macd.h);
      ctx.stroke();
      ctx.fillStyle = this.colors.text;
      const labelX = Math.min(this.pad.left + L.plotW - 22, Math.max(this.pad.left + 22, x));
      ctx.fillText(this.formatTime(bars[idx].t), labelX, this.height - this.pad.bottom / 2);
    }

    /* --- 볼린저 밴드 --- */
    if (this.overlays.bb) {
      ctx.beginPath();
      let started = false;
      for (let i = start; i < end; i++) {
        const v = s.bb.upper[i];
        if (v === null) continue;
        const x = xAt(i);
        if (!started) { ctx.moveTo(x, priceY(v)); started = true; } else ctx.lineTo(x, priceY(v));
      }
      for (let i = end - 1; i >= start; i--) {
        const v = s.bb.lower[i];
        if (v === null) continue;
        ctx.lineTo(xAt(i), priceY(v));
      }
      ctx.closePath();
      ctx.fillStyle = this.colors.bbFill;
      ctx.fill();
      this.drawLine(s.bb.upper, start, end, xAt, priceY, this.colors.accent, 1, [3, 3]);
      this.drawLine(s.bb.lower, start, end, xAt, priceY, this.colors.accent, 1, [3, 3]);
    }

    /* --- 캔들 --- */
    const bodyW = Math.max(1, Math.min(14, barW * 0.66));
    for (let i = start; i < end; i++) {
      const b = this.bars[i];
      const rise = b.c >= b.o;
      const color = rise ? this.colors.up : this.colors.down;
      const x = xAt(i);
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(Math.round(x) + 0.5, priceY(b.h));
      ctx.lineTo(Math.round(x) + 0.5, priceY(b.l));
      ctx.stroke();
      const yo = priceY(b.o);
      const yc = priceY(b.c);
      const top = Math.min(yo, yc);
      const height = Math.max(1, Math.abs(yc - yo));
      ctx.fillRect(Math.round(x - bodyW / 2), Math.round(top), Math.max(1, Math.round(bodyW)), Math.round(height));
    }

    /* --- 이동평균 --- */
    if (this.overlays.ma5) this.drawLine(s.ma5, start, end, xAt, priceY, this.colors.ma5, 1.2);
    if (this.overlays.ma20) this.drawLine(s.ma20, start, end, xAt, priceY, this.colors.ma20, 1.2);
    if (this.overlays.ma60) this.drawLine(s.ma60, start, end, xAt, priceY, this.colors.ma60, 1.2);
    if (this.overlays.ma120) this.drawLine(s.ma120, start, end, xAt, priceY, this.colors.ma120, 1.2);

    /* --- 피벗 지지·저항 (직전 확정봉) — 선만 긋고 수치는 하단 카드에 표시 --- */
    if (this.overlays.pivot && this.pivots) {
      const pv = this.pivots;
      const levels = [
        [pv.r2, this.colors.up],
        [pv.r1, this.colors.up],
        [pv.p, this.colors.text],
        [pv.s1, this.colors.down],
        [pv.s2, this.colors.down]
      ].filter((l) => Number.isFinite(l[0]));
      levels.forEach(([val, color]) => {
        const y = priceY(val);
        if (y < L.price.y + 3 || y > L.price.y + L.price.h - 3) return;
        ctx.strokeStyle = this.alpha(color, val === pv.p ? 0.32 : 0.5);
        ctx.setLineDash([2, 4]);
        ctx.beginPath();
        ctx.moveTo(this.pad.left, Math.round(y) + 0.5);
        ctx.lineTo(this.pad.left + L.plotW, Math.round(y) + 0.5);
        ctx.stroke();
        ctx.setLineDash([]);
      });
    }

    /* --- 목표가·손절가·평단 안내선 (알림·보유 기록) --- */
    if (this.guides.length) {
      this.guides.forEach((g) => {
        if (g.symbol && this.symbol && g.symbol !== this.symbol) return;
        const y = priceY(g.price);
        if (y < L.price.y + 2 || y > L.price.y + L.price.h - 2) return;
        const color = g.color || this.colors.accent;
        ctx.save();
        ctx.strokeStyle = this.alpha(color, 0.85);
        ctx.lineWidth = 1.2;
        ctx.setLineDash(g.dash || [5, 4]);
        ctx.beginPath();
        ctx.moveTo(this.pad.left, Math.round(y) + 0.5);
        ctx.lineTo(this.pad.left + L.plotW, Math.round(y) + 0.5);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.font = '600 10px Pretendard, "Inter", system-ui, sans-serif';
        const text = g.label || this.formatPrice(g.price);
        const tw = ctx.measureText(text).width;
        const boxX = Math.max(this.pad.left + 4, this.pad.left + L.plotW - tw - 12);
        const boxY = Math.min(L.price.y + L.price.h - 15, Math.max(L.price.y + 1, y - 8));
        ctx.fillStyle = this.alpha(color, 0.18);
        ctx.fillRect(boxX, boxY, tw + 8, 15);
        ctx.fillStyle = color;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, boxX + 4, boxY + 8);
        ctx.restore();
      });
      ctx.font = '11px Pretendard, "Inter", system-ui, sans-serif';
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
    }

    /* --- 거래량 --- */
    if (this.overlays.volume && L.vol.h) {
      let vMax = 0;
      bars.forEach((b) => { if (b.v > vMax) vMax = b.v; });
      if (vMax <= 0) vMax = 1;
      for (let i = start; i < end; i++) {
        const b = this.bars[i];
        const h = (b.v / vMax) * (L.vol.h - 2);
        const rise = b.c >= b.o;
        ctx.fillStyle = rise ? this.alpha(this.colors.up, 0.45) : this.alpha(this.colors.down, 0.45);
        ctx.fillRect(Math.round(xAt(i) - bodyW / 2), Math.round(L.vol.y + L.vol.h - h), Math.max(1, Math.round(bodyW)), Math.round(h));
      }
      ctx.fillStyle = this.colors.text;
      ctx.textAlign = 'left';
      ctx.fillText('거래량', this.pad.left + 2, L.vol.y + 9);
    }

    /* --- RSI --- */
    this.drawPaneTitle('RSI 14', L.rsi);
    const rsiTop = L.rsi.y;
    const rsiH = L.rsi.h;
    const rsiY = (v) => rsiTop + rsiH - (Math.max(0, Math.min(100, v)) / 100) * rsiH;
    ctx.fillStyle = this.alpha(this.colors.down, 0.06);
    ctx.fillRect(this.pad.left, rsiY(100), L.plotW, rsiY(70) - rsiY(100));
    ctx.fillStyle = this.alpha(this.colors.up, 0.06);
    ctx.fillRect(this.pad.left, rsiY(30), L.plotW, rsiY(0) - rsiY(30));
    [30, 50, 70].forEach((lv) => {
      ctx.strokeStyle = lv === 50 ? this.colors.grid : this.alpha(this.colors.text, 0.3);
      ctx.setLineDash(lv === 50 ? [2, 4] : []);
      ctx.beginPath();
      ctx.moveTo(this.pad.left, Math.round(rsiY(lv)) + 0.5);
      ctx.lineTo(this.pad.left + L.plotW, Math.round(rsiY(lv)) + 0.5);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = this.colors.text;
      ctx.textAlign = 'left';
      ctx.fillText(String(lv), this.pad.left + L.plotW + 8, rsiY(lv));
    });
    this.drawLine(s.rsi, start, end, xAt, rsiY, this.colors.rsi, 1.4);

    /* --- MACD --- */
    this.drawPaneTitle('MACD 12·26·9', L.macd);
    let mMin = 0;
    let mMax = 0;
    for (let i = start; i < end; i++) {
      [s.macd.macd[i], s.macd.signal[i], s.macd.hist[i]].forEach((v) => {
        if (v === null || !Number.isFinite(v)) return;
        if (v < mMin) mMin = v;
        if (v > mMax) mMax = v;
      });
    }
    const mPad = (mMax - mMin) * 0.12 || 1;
    const macdY = (v) => L.macd.y + L.macd.h - ((v - (mMin - mPad)) / ((mMax + mPad) - (mMin - mPad))) * L.macd.h;
    ctx.strokeStyle = this.colors.grid;
    ctx.beginPath();
    ctx.moveTo(this.pad.left, Math.round(macdY(0)) + 0.5);
    ctx.lineTo(this.pad.left + L.plotW, Math.round(macdY(0)) + 0.5);
    ctx.stroke();
    for (let i = start; i < end; i++) {
      const v = s.macd.hist[i];
      if (v === null) continue;
      const y0 = macdY(0);
      const y1 = macdY(v);
      ctx.fillStyle = this.alpha(v >= 0 ? this.colors.up : this.colors.down, 0.55);
      ctx.fillRect(Math.round(xAt(i) - bodyW / 2), Math.round(Math.min(y0, y1)), Math.max(1, Math.round(bodyW)), Math.max(1, Math.abs(y1 - y0)));
    }
    this.drawLine(s.macd.macd, start, end, xAt, macdY, this.colors.macd, 1.3);
    this.drawLine(s.macd.signal, start, end, xAt, macdY, this.colors.signal, 1.3);

    /* --- 마지막 가격선 --- */
    const lastBar = this.bars[this.bars.length - 1];
    const lastY = priceY(lastBar.c);
    const lastColor = lastBar.c >= lastBar.o ? this.colors.up : this.colors.down;
    if (lastY > L.price.y && lastY < L.price.y + L.price.h) {
      ctx.strokeStyle = this.alpha(lastColor, 0.7);
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(this.pad.left, Math.round(lastY) + 0.5);
      ctx.lineTo(this.pad.left + L.plotW, Math.round(lastY) + 0.5);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    const tag = this.formatPrice(lastBar.c);
    ctx.font = '600 11px Pretendard, "Inter", system-ui, sans-serif';
    const tagW = ctx.measureText(tag).width + 10;
    ctx.fillStyle = lastColor;
    ctx.fillRect(this.pad.left + L.plotW + 2, lastY - 9, tagW, 18);
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'left';
    ctx.fillText(tag, this.pad.left + L.plotW + 7, lastY + 0.5);
    ctx.font = '11px Pretendard, "Inter", system-ui, sans-serif';

    /* --- 십자선 · 툴팁 --- */
    if (this.hover && this.hover.index !== null && this.hover.index >= start && this.hover.index < end) {
      const i = this.hover.index;
      const x = xAt(i);
      ctx.strokeStyle = this.colors.cross;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(Math.round(x) + 0.5, L.price.y);
      ctx.lineTo(Math.round(x) + 0.5, L.macd.y + L.macd.h);
      ctx.stroke();
      if (this.hover.y > L.price.y && this.hover.y < L.price.y + L.price.h) {
        const val = yMax - ((this.hover.y - L.price.y) / L.price.h) * (yMax - yMin);
        ctx.beginPath();
        ctx.moveTo(this.pad.left, Math.round(this.hover.y) + 0.5);
        ctx.lineTo(this.pad.left + L.plotW, Math.round(this.hover.y) + 0.5);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = this.colors.panel;
        ctx.strokeStyle = this.colors.border;
        const label = this.formatPrice(val);
        const lw = ctx.measureText(label).width + 10;
        ctx.fillRect(this.pad.left + L.plotW + 2, this.hover.y - 9, lw, 18);
        ctx.strokeRect(this.pad.left + L.plotW + 2.5, this.hover.y - 8.5, lw, 17);
        ctx.fillStyle = this.colors.textStrong;
        ctx.fillText(label, this.pad.left + L.plotW + 7, this.hover.y + 0.5);
      } else {
        ctx.setLineDash([]);
      }
      this.showTooltip(i, x, bars, start);
    } else {
      this.hideTooltip();
    }

    /* --- 워터마크 --- */
    ctx.fillStyle = this.alpha(this.colors.text, 0.28);
    ctx.textAlign = 'left';
    ctx.font = '600 12px Pretendard, "Inter", system-ui, sans-serif';
    ctx.fillText(`${this.symbol}/KRW · ${TF_LABEL[this.tf] || this.tf}`, this.pad.left + 2, L.price.y + 10);
    ctx.font = '11px Pretendard, "Inter", system-ui, sans-serif';

    if (this.onViewChange) this.onViewChange({ start, end, count });
  }

  drawPaneTitle(text, pane) {
    const ctx = this.ctx;
    ctx.fillStyle = this.colors.text;
    ctx.textAlign = 'left';
    ctx.fillText(text, this.pad.left + 2, pane.y + 8);
  }

  drawLine(arr, start, end, xAt, yAt, color, width = 1.2, dash = []) {
    const ctx = this.ctx;
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.setLineDash(dash);
    ctx.beginPath();
    let started = false;
    for (let i = start; i < end; i++) {
      const v = arr[i];
      if (v === null || !Number.isFinite(v)) { started = false; continue; }
      const x = xAt(i);
      const y = yAt(v);
      if (!started) { ctx.moveTo(x, y); started = true; } else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.setLineDash([]);
  }

  alpha(color, a) {
    if (color.startsWith('#')) {
      const hex = color.slice(1);
      const full = hex.length === 3 ? hex.split('').map((c) => c + c).join('') : hex;
      const r = parseInt(full.slice(0, 2), 16);
      const g = parseInt(full.slice(2, 4), 16);
      const b = parseInt(full.slice(4, 6), 16);
      return `rgba(${r},${g},${b},${a})`;
    }
    return color;
  }

  formatPrice(v) {
    if (!Number.isFinite(v)) return '—';
    const abs = Math.abs(v);
    let digits = 0;
    if (abs < 1) digits = 4; else if (abs < 10) digits = 3; else if (abs < 100) digits = 2; else if (abs < 1000) digits = 1;
    return new Intl.NumberFormat('ko-KR', { maximumFractionDigits: digits, minimumFractionDigits: 0 }).format(v);
  }

  formatTime(ts) {
    const d = new Date(ts);
    if (this.tf === '1d' || this.tf === '1w') {
      return timeFmt({ month: '2-digit', day: '2-digit' }).format(d);
    }
    if (this.tf === '4h') {
      return timeFmt({ month: '2-digit', day: '2-digit', hour: '2-digit', hour12: false }).format(d);
    }
    return timeFmt({ hour: '2-digit', minute: '2-digit', hour12: false }).format(d);
  }

  showTooltip(index, x, bars, start) {
    if (!this.tooltip) return;
    const b = this.bars[index];
    if (!b) return;
    const s = this.series;
    const rate = b.o ? ((b.c - b.o) / b.o) * 100 : 0;
    const cls = rate >= 0 ? 'up' : 'down';
    const fmt = (v) => (v === null || v === undefined || !Number.isFinite(v) ? '—' : this.formatPrice(v));
    const date = timeFmt({ year: '2-digit', month: '2-digit', day: '2-digit' }).format(new Date(b.t));
    const time = timeFmt({ hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(b.t));
    const r = s.rsi[index];
    const m = s.macd;
    this.tooltip.innerHTML = `
      <div class="tip-head">${date} ${time}</div>
      <div class="tip-grid">
        <span>시가</span><b class="${cls}">${fmt(b.o)}</b>
        <span>고가</span><b class="${cls}">${fmt(b.h)}</b>
        <span>저가</span><b class="${cls}">${fmt(b.l)}</b>
        <span>종가</span><b class="${cls}">${fmt(b.c)}</b>
        <span>등락</span><b class="${cls}">${rate >= 0 ? '+' : ''}${rate.toFixed(2)}%</b>
        <span>거래량</span><b>${this.formatCompact(b.v)}</b>
        <span>RSI</span><b>${r === null || r === undefined ? '—' : r.toFixed(1)}</b>
        <span>MACD</span><b>${fmt(m.hist[index])}</b>
      </div>`;
    const rect = this.canvas.getBoundingClientRect();
    const tipW = 172;
    const tipH = this.tooltip.offsetHeight || 150;
    let left = x + 16;
    if (left + tipW > rect.width) left = x - tipW - 16;
    let top = Math.max(6, Math.min(rect.height - tipH - 6, (this.hover ? this.hover.y : 40) - tipH / 2));
    this.tooltip.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px)`;
    this.tooltip.classList.add('show');
  }

  hideTooltip() {
    if (this.tooltip) this.tooltip.classList.remove('show');
  }

  formatCompact(v) {
    if (!Number.isFinite(v)) return '—';
    const abs = Math.abs(v);
    if (abs >= 1e8) return (v / 1e8).toFixed(2) + '억';
    if (abs >= 1e4) return (v / 1e4).toFixed(1) + '만';
    if (abs >= 1000) return v.toFixed(0);
    if (abs >= 1) return v.toFixed(2);
    return v.toFixed(4);
  }

  /** 스캐너용 미니 스파크라인 */
  static sparkline(canvas, values, color, fill) {
    const ctx = canvas.getContext('2d');
    const dpr = Math.max(1, Math.min(3, window.devicePixelRatio || 1));
    const w = canvas.clientWidth || 96;
    const h = canvas.clientHeight || 28;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const clean = values.filter((v) => Number.isFinite(v));
    if (clean.length < 2) return;
    const min = Math.min(...clean);
    const max = Math.max(...clean);
    const span = max - min || 1;
    const xAt = (i) => (i / (values.length - 1)) * (w - 2) + 1;
    const yAt = (v) => h - 2 - ((v - min) / span) * (h - 4);
    ctx.beginPath();
    let started = false;
    values.forEach((v, i) => {
      if (!Number.isFinite(v)) return;
      if (!started) { ctx.moveTo(xAt(i), yAt(v)); started = true; } else ctx.lineTo(xAt(i), yAt(v));
    });
    if (fill) {
      ctx.lineTo(xAt(values.length - 1), h);
      ctx.lineTo(xAt(0), h);
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.beginPath();
      started = false;
      values.forEach((v, i) => {
        if (!Number.isFinite(v)) return;
        if (!started) { ctx.moveTo(xAt(i), yAt(v)); started = true; } else ctx.lineTo(xAt(i), yAt(v));
      });
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.4;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
}
