/* ==========================================================================
   indicators.js — 기술적 지표 계산
   · RSI: Wilder 평활
   · MACD: EMA(12,26) − 시그널 EMA(9)
   · 볼린저: 단순이동평균 ± 2 × 모집단 표준편차
   · 데이터가 부족한 구간은 0 이 아닌 null
   ========================================================================== */

export function sma(values, period) {
  const out = new Array(values.length).fill(null);
  if (period <= 0) return out;
  let sum = 0;
  for (let i = 0; i < values.length; i++) {
    const v = values[i];
    sum += v;
    if (i >= period) sum -= values[i - period];
    if (i >= period - 1) out[i] = sum / period;
  }
  return out;
}

export function ema(values, period) {
  const out = new Array(values.length).fill(null);
  if (!values.length || period <= 0) return out;
  const k = 2 / (period + 1);
  let prev = null;
  for (let i = 0; i < values.length; i++) {
    const v = values[i];
    if (prev === null) {
      if (i >= period - 1) {
        let s = 0;
        for (let j = i - period + 1; j <= i; j++) s += values[j];
        prev = s / period;
        out[i] = prev;
      }
    } else {
      prev = v * k + prev * (1 - k);
      out[i] = prev;
    }
  }
  return out;
}

export function rsi(closes, period = 14) {
  const out = new Array(closes.length).fill(null);
  if (closes.length <= period) return out;
  let gain = 0;
  let loss = 0;
  for (let i = 1; i <= period; i++) {
    const d = closes[i] - closes[i - 1];
    if (d >= 0) gain += d; else loss -= d;
  }
  let avgGain = gain / period;
  let avgLoss = loss / period;
  out[period] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
  for (let i = period + 1; i < closes.length; i++) {
    const d = closes[i] - closes[i - 1];
    const g = d > 0 ? d : 0;
    const l = d < 0 ? -d : 0;
    avgGain = (avgGain * (period - 1) + g) / period;
    avgLoss = (avgLoss * (period - 1) + l) / period;
    out[i] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
  }
  return out;
}

export function macd(closes, fast = 12, slow = 26, signalPeriod = 9) {
  const fastEma = ema(closes, fast);
  const slowEma = ema(closes, slow);
  const macdLine = closes.map((_, i) => (fastEma[i] !== null && slowEma[i] !== null ? fastEma[i] - slowEma[i] : null));
  const valid = macdLine.filter((v) => v !== null);
  const signalValid = ema(valid, signalPeriod);
  const signalLine = new Array(closes.length).fill(null);
  let idx = 0;
  for (let i = 0; i < macdLine.length; i++) {
    if (macdLine[i] !== null) {
      signalLine[i] = signalValid[idx] !== undefined ? signalValid[idx] : null;
      idx++;
    }
  }
  const hist = closes.map((_, i) => (macdLine[i] !== null && signalLine[i] !== null ? macdLine[i] - signalLine[i] : null));
  return { macd: macdLine, signal: signalLine, hist };
}

export function stddevPopulation(values, period) {
  const out = new Array(values.length).fill(null);
  for (let i = period - 1; i < values.length; i++) {
    const slice = values.slice(i - period + 1, i + 1);
    const mean = slice.reduce((a, b) => a + b, 0) / period;
    const variance = slice.reduce((a, b) => a + (b - mean) ** 2, 0) / period;
    out[i] = Math.sqrt(variance);
  }
  return out;
}

export function bollinger(closes, period = 20, mult = 2) {
  const mid = sma(closes, period);
  const sd = stddevPopulation(closes, period);
  const upper = closes.map((_, i) => (mid[i] !== null && sd[i] !== null ? mid[i] + mult * sd[i] : null));
  const lower = closes.map((_, i) => (mid[i] !== null && sd[i] !== null ? mid[i] - mult * sd[i] : null));
  const bandwidth = closes.map((_, i) => {
    if (mid[i] === null || upper[i] === null || lower[i] === null || mid[i] === 0) return null;
    return ((upper[i] - lower[i]) / mid[i]) * 100;
  });
  const percentB = closes.map((_, i) => {
    if (upper[i] === null || lower[i] === null) return null;
    const span = upper[i] - lower[i];
    if (span === 0) return 0.5;
    return (closes[i] - lower[i]) / span;
  });
  return { mid, upper, lower, bandwidth, percentB };
}

export function atr(bars, period = 14) {
  const out = new Array(bars.length).fill(null);
  if (bars.length <= period) return out;
  const trs = bars.map((b, i) => {
    if (i === 0) return b.h - b.l;
    const prev = bars[i - 1].c;
    return Math.max(b.h - b.l, Math.abs(b.h - prev), Math.abs(b.l - prev));
  });
  let sum = 0;
  for (let i = 1; i <= period; i++) sum += trs[i];
  let prev = sum / period;
  out[period] = prev;
  for (let i = period + 1; i < bars.length; i++) {
    prev = (prev * (period - 1) + trs[i]) / period;
    out[i] = prev;
  }
  return out;
}

/** 거래량 비율: 마지막 확정봉 거래량 / 직전 20봉 평균 */
export function volumeRatio(bars, lookback = 20) {
  if (bars.length < lookback + 2) return null;
  const last = bars[bars.length - 1];
  const slice = bars.slice(bars.length - 1 - lookback, bars.length - 1);
  const avg = slice.reduce((s, b) => s + b.v, 0) / slice.length;
  if (!avg) return null;
  return last.v / avg;
}

/** 백분위(0~100): 현재값이 과거 값들 중 어느 위치인지 */
export function percentile(values, current) {
  const clean = values.filter((v) => v !== null && Number.isFinite(v));
  if (!clean.length || !Number.isFinite(current)) return null;
  const below = clean.filter((v) => v < current).length;
  return (below / clean.length) * 100;
}

/** 이동평균 배열로 추세 판정 */
export function trendOf(closes, { fast = 20, slow = 60, long = 120 } = {}) {
  const maFast = sma(closes, fast);
  const maSlow = sma(closes, slow);
  const maLong = sma(closes, long);
  const last = closes.length - 1;
  const price = closes[last];
  const f = maFast[last];
  const s = maSlow[last];
  const l = maLong[last];
  if (f === null || s === null) return { state: 'unknown', price, fast: f, slow: s, long: l };
  const slopeRef = maFast[last - 5];
  const slope = slopeRef !== null ? ((f - slopeRef) / slopeRef) * 100 : 0;
  let score = 0;
  if (price > f) score += 1; else score -= 1;
  if (f > s) score += 1; else score -= 1;
  if (l !== null && s > l) score += 1; else if (l !== null) score -= 1;
  if (slope > 0.3) score += 1; else if (slope < -0.3) score -= 1;

  let state = 'mixed';
  if (score >= 3) state = 'up';
  else if (score <= -3) state = 'down';
  else if (score >= 1) state = 'weak-up';
  else if (score <= -1) state = 'weak-down';
  return { state, price, fast: f, slow: s, long: l, slope };
}

function smoothNulls(values, period) {
  const out = new Array(values.length).fill(null);
  if (period <= 1) return values.slice();
  for (let i = 0; i < values.length; i++) {
    if (values[i] === null) continue;
    const from = i - period + 1;
    if (from < 0) continue;
    let sum = 0;
    let ok = true;
    for (let j = from; j <= i; j++) {
      if (values[j] === null) { ok = false; break; }
      sum += values[j];
    }
    if (ok) out[i] = sum / period;
  }
  return out;
}

/** 스토캐스틱 RSI: RSI(14)를 다시 14구간으로 정규화한 뒤 %K·%D를 3봉 평활 */
export function stochRsi(closes, rsiPeriod = 14, stochPeriod = 14, kSmooth = 3, dSmooth = 3) {
  const r = rsi(closes, rsiPeriod);
  const raw = new Array(closes.length).fill(null);
  for (let i = 0; i < r.length; i++) {
    if (r[i] === null) continue;
    const from = i - stochPeriod + 1;
    if (from < 0) continue;
    let min = Infinity;
    let max = -Infinity;
    let ok = true;
    for (let j = from; j <= i; j++) {
      const v = r[j];
      if (v === null) { ok = false; break; }
      if (v < min) min = v;
      if (v > max) max = v;
    }
    if (!ok) continue;
    raw[i] = max === min ? 50 : ((r[i] - min) / (max - min)) * 100;
  }
  const k = smoothNulls(raw, kSmooth);
  const d = smoothNulls(k, dSmooth);
  return { k, d, raw };
}

/** 클래식 피벗: 직전 확정봉(마지막 봉 직전)의 고가·저가·종가 기준 */
export function pivotLevels(bars) {
  if (!Array.isArray(bars) || bars.length < 2) return null;
  const b = bars[bars.length - 2];
  const { h, l, c } = b;
  if (![h, l, c].every((v) => Number.isFinite(v))) return null;
  const p = (h + l + c) / 3;
  const range = h - l;
  return {
    p,
    r1: 2 * p - l,
    r2: p + range,
    s1: 2 * p - h,
    s2: p - range,
    high: h,
    low: l,
    close: c,
    t: b.t
  };
}

/** 최근 구간(기본 = 전달받은 봉 전체) 고점·저점 대비 현재 위치 */
export function rangePosition(bars, price) {
  if (!Array.isArray(bars) || bars.length < 5) return null;
  let high = -Infinity;
  let low = Infinity;
  bars.forEach((b) => {
    if (Number.isFinite(b.h) && b.h > high) high = b.h;
    if (Number.isFinite(b.l) && b.l < low) low = b.l;
  });
  const cur = Number.isFinite(price) ? price : bars[bars.length - 1].c;
  const span = high - low;
  if (!Number.isFinite(span) || span <= 0 || !Number.isFinite(cur)) return null;
  return {
    high,
    low,
    price: cur,
    pos: ((cur - low) / span) * 100,
    fromHigh: (cur / high - 1) * 100,
    fromLow: (cur / low - 1) * 100
  };
}

export function classifyVolume(ratio) {
  if (ratio === null || !Number.isFinite(ratio)) return { key: 'unknown', label: '—' };
  if (ratio < 0.5) return { key: 'low', label: '감소' };
  if (ratio < 1.2) return { key: 'normal', label: '보통' };
  if (ratio < 2) return { key: 'high', label: '증가' };
  return { key: 'surge', label: '급증' };
}
