// 힐링 사운드 믹서 엔진 — 모든 소리를 기기에서 실시간 합성해요. 외부 음원 파일이 없어 오프라인에서도 동작해요.
const FILTERS = {
  rain: [{ type: 'highpass', frequency: 420, Q: 0.6 }, { type: 'lowpass', frequency: 7200 }],
  fire: [{ type: 'lowpass', frequency: 1080, Q: 0.4 }, { type: 'highpass', frequency: 42 }],
  wave: [{ type: 'lowpass', frequency: 780, Q: 0.5 }, { type: 'highpass', frequency: 32 }],
  night: [{ type: 'highpass', frequency: 760 }, { type: 'lowpass', frequency: 9200 }],
  noise: [{ type: 'lowpass', frequency: 8200 }, { type: 'highpass', frequency: 150 }]
};
const buffers = new Map();
const layers = new Map();
let ctx = null, master = null, fade = null, compressor = null, listener = null, timer = null;

const gainOf = level => Math.pow(Math.max(0, Math.min(100, Number(level) || 0)) / 100, 1.5) * 0.55;
const emit = () => { try { listener?.(); } catch {} };

export function supported() {
  return Boolean(window.AudioContext || window.webkitAudioContext);
}
export function setListener(fn) { listener = fn; }
export function active() { return [...layers.keys()]; }
export function isOn(type) { return layers.has(type); }

async function ensure() {
  if (!ctx) {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) throw new Error('unsupported');
    ctx = new Audio();
    compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -16;
    compressor.knee.value = 20;
    compressor.ratio.value = 4;
    compressor.attack.value = 0.01;
    compressor.release.value = 0.3;
    fade = ctx.createGain();
    fade.gain.value = 1;
    master = ctx.createGain();
    master.gain.value = 0.7;
    master.connect(fade).connect(compressor).connect(ctx.destination);
  }
  if (ctx.state !== 'running') {
    try { await ctx.resume(); } catch {}
  }
  return ctx;
}

// --- 합성 ------------------------------------------------------------
function fillRain(data, sr) {
  let brown = 0, p0 = 0, p1 = 0, p2 = 0, drop = 0;
  for (let i = 0; i < data.length; i++) {
    const white = Math.random() * 2 - 1;
    brown = (brown + 0.018 * white) / 1.018;
    p0 = 0.99765 * p0 + white * 0.099046;
    p1 = 0.963 * p1 + white * 0.2965164;
    p2 = 0.57 * p2 + white * 1.0526913;
    drop *= 0.9994;
    if (Math.random() < 0.00055) drop = (Math.random() * 2 - 1) * 0.55;
    data[i] = (p0 + p1 + p2 + white * 0.1848) * 0.045 + brown * 0.4 + drop;
  }
}
function fillFire(data) {
  let brown = 0, crackle = 0;
  for (let i = 0; i < data.length; i++) {
    const white = Math.random() * 2 - 1;
    brown = (brown + 0.028 * white) / 1.028;
    crackle *= 0.9975;
    if (Math.random() < 0.00022) crackle = (Math.random() * 2 - 1) * 0.9;
    data[i] = brown * 1.05 + crackle * 0.55;
  }
}
function fillWave(data, sr) {
  let brown = 0;
  const period = sr * 6;
  for (let i = 0; i < data.length; i++) {
    const white = Math.random() * 2 - 1;
    brown = (brown + 0.02 * white) / 1.02;
    const swell = 0.18 + 0.82 * Math.pow(0.5 + 0.5 * Math.sin((2 * Math.PI * i) / period - Math.PI / 2), 2);
    data[i] = brown * 2.6 * swell + white * 0.02;
  }
}
function chirp(data, sr, startSec, base, pulses) {
  const start = Math.floor(startSec * sr);
  const pulse = Math.floor(0.032 * sr);
  for (let p = 0; p < pulses; p++) {
    const offset = start + p * pulse * 2;
    for (let i = 0; i < pulse && offset + i < data.length; i++) {
      const env = Math.sin((Math.PI * i) / pulse);
      data[offset + i] += Math.sin((2 * Math.PI * (base + p * 60) * i) / sr) * env * 0.22;
    }
  }
}
function fillNight(data, sr) {
  let brown = 0;
  for (let i = 0; i < data.length; i++) {
    const white = Math.random() * 2 - 1;
    brown = (brown + 0.015 * white) / 1.015;
    data[i] = brown * 0.5 + white * 0.012;
  }
  const lengthSec = data.length / sr;
  for (let t = 0.6; t < lengthSec - 0.4; t += 1.45) chirp(data, sr, t, 4300, 3);
  for (let t = 1.3; t < lengthSec - 0.4; t += 2.9) chirp(data, sr, t, 5100, 2);
  for (let t = 2.1; t < lengthSec - 0.4; t += 5.3) chirp(data, sr, t, 3650, 4);
}
function fillNoise(data) {
  let brown = 0;
  for (let i = 0; i < data.length; i++) {
    const white = Math.random() * 2 - 1;
    brown = (brown + 0.02 * white) / 1.02;
    data[i] = white * 0.3 + brown * 0.18;
  }
}
const GENERATORS = { rain: fillRain, fire: fillFire, wave: fillWave, night: fillNight, noise: fillNoise };
const LENGTH = { rain: 12, fire: 12, wave: 12, night: 16, noise: 10 };

function bufferOf(type) {
  if (buffers.has(type)) return buffers.get(type);
  const sr = ctx.sampleRate;
  const length = Math.floor(sr * (LENGTH[type] || 12));
  const buffer = ctx.createBuffer(2, length, sr);
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel);
    GENERATORS[type](data, sr, channel);
  }
  buffers.set(type, buffer);
  return buffer;
}

// --- 재생 ------------------------------------------------------------
export async function toggle(type, level = 45) {
  await ensure();
  if (layers.has(type)) { off(type); return false; }
  const source = ctx.createBufferSource();
  source.buffer = bufferOf(type);
  source.loop = true;
  let node = source;
  for (const spec of FILTERS[type] || []) {
    const filter = ctx.createBiquadFilter();
    filter.type = spec.type;
    filter.frequency.value = spec.frequency;
    if (spec.Q) filter.Q.value = spec.Q;
    node.connect(filter);
    node = filter;
  }
  const gain = ctx.createGain();
  gain.gain.value = 0.0001;
  node.connect(gain).connect(master);
  source.start();
  gain.gain.setTargetAtTime(gainOf(level), ctx.currentTime, 0.3);
  layers.set(type, { source, gain, level: Number(level) || 0 });
  emit();
  return true;
}

export function off(type, fadeSeconds = 0.5) {
  const layer = layers.get(type);
  if (!layer || !ctx) return;
  layers.delete(type);
  const now = ctx.currentTime;
  const gain = layer.gain.gain;
  gain.cancelScheduledValues(now);
  gain.setValueAtTime(Math.max(0.0001, gain.value), now);
  gain.linearRampToValueAtTime(0.0001, now + fadeSeconds);
  try { layer.source.stop(now + fadeSeconds + 0.08); } catch {}
  emit();
}

export function setLevel(type, level) {
  const layer = layers.get(type);
  if (!layer) return;
  layer.level = Number(level) || 0;
  layer.gain.gain.setTargetAtTime(gainOf(level), ctx.currentTime, 0.08);
}

export function setMaster(level) {
  if (!master) return;
  master.gain.setTargetAtTime(Math.max(0, Math.min(100, Number(level) || 0)) / 100 * 0.95, ctx.currentTime, 0.08);
}

export function stopAll(fadeSeconds = 0.6) {
  for (const type of [...layers.keys()]) off(type, fadeSeconds);
  resetFade();
  stopTimer();
}

// --- 수면 타이머 -------------------------------------------------------
function resetFade() {
  if (!ctx || !fade) return;
  const now = ctx.currentTime;
  fade.gain.cancelScheduledValues(now);
  fade.gain.setValueAtTime(1, now);
}

export function startTimer(minutes, { onTick, onEnd } = {}) {
  stopTimer();
  const ms = Number(minutes) * 60000;
  if (!ms) return;
  const now = Date.now();
  const fadeMs = Math.min(20000, Math.max(5000, ms * 0.04));
  timer = { end: now + ms, onTick, onEnd, interval: null };
  if (ctx) {
    const at = ctx.currentTime;
    fade.gain.cancelScheduledValues(at);
    fade.gain.setValueAtTime(1, at);
    fade.gain.setValueAtTime(1, at + Math.max(0, ms - fadeMs) / 1000);
    fade.gain.linearRampToValueAtTime(0.0001, at + ms / 1000);
  }
  timer.interval = setInterval(() => {
    if (!timer) return;
    const left = timer.end - Date.now();
    timer.onTick?.(Math.max(0, left));
    if (left <= 0) {
      const done = timer.onEnd;
      stopTimer();
      stopAll(0.05);
      done?.();
    }
  }, 1000);
  timer.onTick?.(ms);
}

export function stopTimer() {
  if (timer) clearInterval(timer.interval);
  timer = null;
  resetFade();
}
export function timerLeft() {
  return timer ? Math.max(0, timer.end - Date.now()) : 0;
}
export function timerRunning() {
  return Boolean(timer);
}
export const clock = ms => {
  const total = Math.ceil(ms / 1000);
  return String(Math.floor(total / 60)).padStart(2, '0') + ':' + String(total % 60).padStart(2, '0');
};
