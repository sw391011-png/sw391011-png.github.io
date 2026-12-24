/* ==========================================================================
   trade.js — 매매 도구 4종
   ① 목표가·손절가 도달 알림  ② 손익비·포지션 / 물타기 계산기
   ③ 실시간 10호가·체결강도    ④ 내 보유 평단·평가손익·매매 일지
   · 모든 기록은 이 브라우저(localStorage)에만 저장합니다. 거래소 주문은 하지 않습니다.
   ========================================================================== */

import { atr, pivotLevels } from './indicators.js?v=1.0.45';
import { fetchScheduled } from './api.js?v=1.0.45';

const FEE = 0.0005; // 업비트 원화 마켓 매수·매도 수수료 0.05%
const WS_COOLDOWN_MS = 60000; // 업비트 Origin 정책(10초당 1회)을 지키기 위한 WebSocket 재시도 간격
const STORE = {
  alerts: 'coin.alerts',
  holds: 'coin.holds',
  journal: 'coin.journal',
  calc: 'coin.calc',
  sound: 'coin.sound',
  fee: 'coin.feeOn',
  tab: 'coin.tradeTab'
};
const BOOK_MS = 5000; // WebSocket 대체 경로의 REST 호가 주기

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const v = JSON.parse(raw);
    return v == null ? fallback : v;
  } catch (e) { return fallback; }
}
function writeJSON(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* noop */ }
}

function fmtPrice(v) {
  if (!Number.isFinite(v)) return '—';
  const a = Math.abs(v);
  let d = 0;
  if (a < 1) d = 4; else if (a < 10) d = 3; else if (a < 100) d = 2; else if (a < 1000) d = 1;
  return new Intl.NumberFormat('ko-KR', { maximumFractionDigits: d }).format(v);
}
function fmtWon(v) {
  if (!Number.isFinite(v)) return '—';
  return Math.round(v).toLocaleString('ko-KR') + '원';
}
function fmtQty(v) {
  if (!Number.isFinite(v)) return '—';
  const a = Math.abs(v);
  const d = a >= 1000 ? 2 : a >= 1 ? 4 : 6;
  return new Intl.NumberFormat('ko-KR', { maximumFractionDigits: d }).format(v);
}
function fmtPct(v, digits = 2) {
  if (!Number.isFinite(v)) return '—';
  return `${v > 0 ? '+' : ''}${v.toFixed(digits)}%`;
}
function classOf(v) { return v > 0 ? 'up' : v < 0 ? 'down' : 'flat'; }
function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function nowTime(ts = Date.now()) {
  return new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).format(new Date(ts));
}
function nowDate(ts = Date.now()) {
  return new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(ts));
}
function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

export class TradeDesk {
  constructor(hooks) {
    this.hooks = hooks;
    this.alerts = [];
    this.holds = [];
    this.journal = [];
    this.tab = 'alert';
    this.calcTab = 'pos';
    this.journalSide = 'buy';
    this.feeOn = true;
    this.soundMuted = false;
    this.editingSym = null;
    this.audio = null;
    this.book = { sym: null, at: 0, data: null, trades: null, error: null, cycle: 0, source: null, wsFails: 0, wsBlockedUntil: 0, wsReason: '', wsState: 'idle', nextAt: 0, fails: 0, tradeError: null, tradesAt: 0, busy: false };
    this.bookTimer = null;
    this.uiTimer = null;
    this.lastGuides = '';
    this.autoEntry = true;
    this.lastPrice = new Map();
  }

  /* ================= 초기화 ================= */
  init() {
    this.load();
    this.bind();
    this.setTab(this.tab, { silent: true });
    this.renderAlerts();
    this.renderCalc();
    this.renderHolds();
    this.renderJournal();
    this.setSoundButton();
    this.setNotifyButton();
    this.setCoin(this.hooks.getSelected(), { fillEntry: true });
    this.startBookLoop();
    this.importAlertsFromUrl();
    this.updateWatchStatus();
  }

  /* 알림 조건을 URL(?alerts=SYM:type:price,...)로 불러오고 내보낸다 */
  importAlertsFromUrl() {
    let raw = '';
    try { raw = new URLSearchParams(location.search).get('alerts') || ''; } catch (e) { raw = ''; }
    if (!raw) return;
    const added = [];
    raw.split(',').forEach((part) => {
      const bits = String(part).split(':');
      if (bits.length !== 3) return;
      const sym = bits[0].trim().toUpperCase();
      const type = bits[1].trim();
      const price = Number(bits[2]);
      if (!sym || (type !== 'target' && type !== 'stop') || !Number.isFinite(price) || price <= 0) return;
      if (this.alerts.some((a) => a.sym === sym && a.type === type && Math.abs(a.price - price) < 1e-9 && !a.firedAt)) return;
      this.alerts.push({ id: uid(), sym, type, price, createdAt: Date.now(), firedAt: null, firedPrice: null });
      added.push(sym + (type === 'target' ? ' 상한 ' : ' 하한 ') + fmtPrice(price) + '원');
    });
    try {
      const url = new URL(location.href);
      url.searchParams.delete('alerts');
      history.replaceState(null, '', url.pathname + (url.search ? url.search : '') + url.hash);
    } catch (e) { /* noop */ }
    if (!added.length) return;
    this.saveAlerts();
    this.renderAlerts();
    this.syncGuides();
    this.toast(`링크에서 알림 조건 ${added.length}개를 불러왔습니다: ${esc(added.join(' · '))}`, 'ok');
  }

  buildAlertLink() {
    const armed = this.alerts.filter((a) => !a.firedAt);
    if (!armed.length) return '';
    const param = armed.map((a) => `${a.sym}:${a.type}:${a.price}`).join(',');
    const url = new URL(location.href);
    url.searchParams.set('alerts', param);
    url.hash = '';
    return url.toString();
  }

  load() {
    const a = readJSON(STORE.alerts, []);
    if (Array.isArray(a)) {
      this.alerts = a.filter((x) => x && typeof x.sym === 'string' && Number.isFinite(Number(x.price)) && (x.type === 'target' || x.type === 'stop'))
        .map((x) => ({ id: x.id || uid(), sym: x.sym, type: x.type, price: Number(x.price), createdAt: x.createdAt || Date.now(), firedAt: x.firedAt || null, firedPrice: Number.isFinite(x.firedPrice) ? x.firedPrice : null }));
    }
    const h = readJSON(STORE.holds, []);
    if (Array.isArray(h)) {
      this.holds = h.filter((x) => x && typeof x.sym === 'string' && Number.isFinite(Number(x.avg)) && Number.isFinite(Number(x.qty)) && Number(x.qty) > 0)
        .map((x) => ({ sym: x.sym, avg: Number(x.avg), qty: Number(x.qty), memo: typeof x.memo === 'string' ? x.memo : '', updatedAt: x.updatedAt || Date.now() }));
    }
    const j = readJSON(STORE.journal, []);
    if (Array.isArray(j)) {
      this.journal = j.filter((x) => x && typeof x.sym === 'string' && Number.isFinite(Number(x.price)) && Number.isFinite(Number(x.qty)))
        .map((x) => ({ id: x.id || uid(), sym: x.sym, side: x.side === 'sell' ? 'sell' : 'buy', price: Number(x.price), qty: Number(x.qty), at: x.at || Date.now(), memo: typeof x.memo === 'string' ? x.memo : '' }));
    }
    if (typeof localStorage.getItem(STORE.sound) === 'string') this.soundMuted = localStorage.getItem(STORE.sound) === '1';
    if (typeof localStorage.getItem(STORE.fee) === 'string') this.feeOn = localStorage.getItem(STORE.fee) !== '0';
    const tab = localStorage.getItem(STORE.tab);
    if (['alert', 'calc', 'book', 'hold','portfolio'].includes(tab)) this.tab = tab;
    const c = readJSON(STORE.calc, null);
    if (c && typeof c === 'object') {
      const set = (id, v) => { const el = $('#' + id); if (el && Number.isFinite(Number(v)) && Number(v) !== 0) el.value = String(v); };
      set('cpSeed', c.seed); set('cpRisk', c.risk); set('cpStop', c.stop); set('cpTarget', c.target);
      set('caAvg', c.avg); set('caQty', c.qty); set('caAmount', c.amount);
    }
  }

  saveAlerts() { writeJSON(STORE.alerts, this.alerts); }
  saveHolds() { writeJSON(STORE.holds, this.holds); }
  saveJournal() { writeJSON(STORE.journal, this.journal); }

  /** 설정 모달의 '매매 기록 초기화' */
  resetAll() {
    this.alerts = [];
    this.holds = [];
    this.journal = [];
    this.editingSym = null;
    this.saveAlerts(); this.saveHolds(); this.saveJournal();
    this.renderAlerts();
    this.renderHolds();
    this.renderJournal();
    this.setCoin(this.hooks.getSelected());
    this.syncGuides();
    this.toast('가격 알림·보유·매매 일지 기록을 모두 지웠습니다.', 'ok');
  }

  cssVar(name, fallback) {
    const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return v || fallback;
  }

  /* ================= 공용 ================= */
  priceOf(sym) {
    const p = this.hooks.priceOf(sym);
    return Number.isFinite(p) && p > 0 ? p : null;
  }
  nameOf(sym) { return this.hooks.nameOf ? this.hooks.nameOf(sym) : sym; }

  /** 시세 조회에 함께 넣을 종목(알림·보유) — 관심종목 밖 종목도 갱신되게 */
  extraSymbols() {
    const set = new Set();
    this.alerts.forEach((a) => { if (!a.firedAt) set.add(a.sym); });
    this.holds.forEach((h) => set.add(h.sym));
    return [...set];
  }

  toast(message, kind = '') {
    let host = $('#toastHost');
    if (!host) {
      host = document.createElement('div');
      host.id = 'toastHost';
      host.className = 'toast-host';
      document.body.appendChild(host);
    }
    const el = document.createElement('div');
    el.className = 'toast ' + kind;
    el.innerHTML = message;
    el.addEventListener('click', () => el.remove());
    host.appendChild(el);
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 400); }, 6000);
    while (host.children.length > 4) host.firstElementChild.remove();
  }

  /* ---------- 소리 ---------- */
  beep(kind = 'target') {
    if (this.soundMuted) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.audio = this.audio || new AC();
      const ac = this.audio;
      if (ac.state === 'suspended') ac.resume();
      const seq = kind === 'stop' ? [[740, 0], [520, 0.18], [400, 0.36]] : [[660, 0], [880, 0.16], [1180, 0.32]];
      const t0 = ac.currentTime + 0.02;
      seq.forEach(([freq, off]) => {
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = kind === 'stop' ? 'triangle' : 'sine';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.0001, t0 + off);
        gain.gain.exponentialRampToValueAtTime(0.16, t0 + off + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + off + 0.28);
        osc.connect(gain).connect(ac.destination);
        osc.start(t0 + off);
        osc.stop(t0 + off + 0.3);
      });
    } catch (e) { /* 소리 실패는 무시 */ }
  }

  setSoundButton() {
    const btn = $('#alertSoundBtn');
    if (!btn) return;
    btn.textContent = this.soundMuted ? '🔕 소리 꺼짐' : '🔔 소리 켜짐';
    btn.setAttribute('aria-pressed', String(!this.soundMuted));
    btn.classList.toggle('on', !this.soundMuted);
  }

  /* ---------- 브라우저 알림 ---------- */
  setNotifyButton() {
    const btn = $('#alertNotifyBtn');
    if (!btn) return;
    const supported = 'Notification' in window;
    if (!supported) {
      btn.textContent = '알림 미지원';
      btn.disabled = true;
      return;
    }
    const perm = Notification.permission;
    btn.disabled = perm === 'granted';
    btn.textContent = perm === 'granted' ? '🔔 알림 허용됨' : perm === 'denied' ? '🔕 알림 차단됨' : '브라우저 알림 허용';
    btn.title = perm === 'denied'
      ? '주소창 왼쪽 자물쇠 → 알림 → 허용으로 바꾸면 다시 쓸 수 있습니다.'
      : '알림을 허용하면 다른 탭을 보고 있을 때도 알려 드립니다.';
    this.updateWatchStatus();
  }

  askNotify() {
    if (!('Notification' in window)) {
      this.toast('이 브라우저는 알림을 지원하지 않습니다. 화면 알림과 소리는 그대로 동작합니다.', 'warn');
      return;
    }
    if (Notification.permission === 'granted') {
      this.toast('브라우저 알림이 이미 허용되어 있습니다.', 'target');
      return;
    }
    if (Notification.permission === 'denied') {
      this.toast('브라우저가 알림을 차단하고 있습니다. 주소창 왼쪽 자물쇠에서 알림을 허용으로 바꿔 주세요.', 'stop');
      return;
    }
    Notification.requestPermission().then(() => {
      this.setNotifyButton();
      if (Notification.permission === 'granted') this.toast('브라우저 알림을 켰습니다.', 'target');
    }).catch(() => {});
  }

  /** 안드로이드 Chrome은 new Notification 생성자를 지원하지 않아 서비스워커 showNotification을 사용한다 */
  async notify(title, body) {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    const options = { body, icon: 'icon-192.png', badge: 'icon-192.png', tag: 'coin-' + title + body, data: { url: location.href } };
    try {
      if ('serviceWorker' in navigator) {
        const reg = await Promise.race([navigator.serviceWorker.ready, new Promise((res) => setTimeout(() => res(null), 1500))]);
        if (reg && reg.showNotification) { await reg.showNotification(title, options); return; }
      }
    } catch (e) { /* 아래 생성자 방식으로 폴백 */ }
    try {
      const n = new Notification(title, options);
      n.onclick = () => { window.focus(); n.close(); };
      setTimeout(() => n.close(), 12000);
    } catch (e) { /* noop */ }
  }

  /** 알림 탭 하단 상태: 권한 · 감시 개수 · 마지막/다음 확인 · 탭을 닫으면 중단 */
  updateWatchStatus() {
    const el = $('#alertWatchStatus');
    if (!el) return;
    const armed = this.alerts.filter((a) => !a.firedAt).length;
    const perm = ('Notification' in window) ? Notification.permission : 'unsupported';
    const permKo = perm === 'granted' ? '허용' : perm === 'denied' ? '차단' : perm === 'unsupported' ? '미지원' : '기본(허용 전)';
    const info = this.hooks.getTickInfo ? this.hooks.getTickInfo() : { lastTickAt: 0, intervalSec: 10 };
    const interval = info.intervalSec || 10;
    const next = info.lastTickAt ? Math.max(0, Math.ceil((info.lastTickAt + interval * 1000 - Date.now()) / 1000)) : null;
    el.textContent = `브라우저 알림 권한: ${permKo} · 감시 ${armed}개 · ${info.lastTickAt ? `마지막 확인 ${nowTime(info.lastTickAt)}` : '확인 대기'}${next != null ? ` · 다음 확인 ${next}초 후` : ''} · 직접 API의 최근 시세로만 감시(스냅샷·시세 확인 실패 시 판정 보류) · 탭을 닫으면 감시가 멈춥니다 · 주문을 실행하지 않습니다`;
  }

  /** 호가 상태(상태 시트 표시용) */
  bookStatus() {
    const b = this.book;
    const live = this.wsLive();
    const kind = live ? 'ok' : (b.data ? 'fallback' : (b.error ? 'offline' : 'idle'));
    return {
      state: kind,
      source: live ? '업비트 WebSocket' : (b.source === 'bithumb' ? '빗썸 호가·체결(대체)' : '—'),
      at: b.at || 0,
      detail: live ? 'WebSocket 수신 중' : (b.wsReason || b.error || (b.source === 'bithumb' ? '업비트 WS 연결 제한으로 빗썸 REST 대체' : ''))
    };
  }

  /* ================= ① 알림 ================= */
  bindAlerts() {
    const add = $('#alertAddBtn');
    if (add) add.addEventListener('click', () => this.addAlerts());
    $('#alertList')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-alert-act]');
      if (!btn) return;
      const id = btn.dataset.alertId;
      if (btn.dataset.alertAct === 'del') {
        this.alerts = this.alerts.filter((a) => a.id !== id);
        this.saveAlerts();
        this.renderAlerts();
        this.syncGuides();
        this.toast('알림을 삭제했습니다.', '');
      } else if (btn.dataset.alertAct === 'rearm') {
        const a = this.alerts.find((x) => x.id === id);
        if (a) { a.firedAt = null; a.firedPrice = null; this.saveAlerts(); this.renderAlerts(); this.syncGuides(); }
      }
    });
    $('#alertClearBtn')?.addEventListener('click', () => {
      const before = this.alerts.length;
      this.alerts = this.alerts.filter((a) => !a.firedAt);
      this.saveAlerts();
      this.renderAlerts();
      this.syncGuides();
      this.toast(before === this.alerts.length ? '지울 도달 알림이 없습니다.' : '도달한 알림을 정리했습니다.', '');
    });
    $('#alertSoundBtn')?.addEventListener('click', () => {
      this.soundMuted = !this.soundMuted;
      try { localStorage.setItem(STORE.sound, this.soundMuted ? '1' : '0'); } catch (e) { /* noop */ }
      this.setSoundButton();
      if (!this.soundMuted) this.beep('target');
    });
    $('#alertNotifyBtn')?.addEventListener('click', () => this.askNotify());
    $('#alertShareBtn')?.addEventListener('click', () => {
      const status = $('#alertShareStatus');
      const link = this.buildAlertLink();
      if (!link) {
        if (status) status.textContent = '등록된(감시 중인) 알림이 없어요.';
        this.toast('먼저 알림을 등록해 주세요.', 'warn');
        return;
      }
      const done = () => {
        if (status) status.textContent = '조건 링크를 복사했어요 — 다른 기기·브라우저에서 열면 알림이 복원돼요.';
        this.toast('알림 조건 링크를 복사했습니다.', 'ok');
      };
      const fail = () => {
        if (status) status.textContent = '복사가 안 되면 아래 주소를 직접 복사하세요: ' + link;
        try { prompt('아래 주소를 복사하세요', link); } catch (e) { /* noop */ }
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(link).then(done, fail);
      } else { fail(); }
    });
    $('#alertTestBtn')?.addEventListener('click', () => {
      const sym = this.hooks.getSelected();
      this.toast(`<b>${esc(this.nameOf(sym))}</b> 알림 테스트 — 이렇게 표시됩니다.`, 'target');
      this.beep('target');
      if (document.hidden) this.notify('알림 테스트', this.nameOf(sym) + ' 알림이 이렇게 도착합니다.');
    });
    $$('[data-fill-price]').forEach((btn) => {
      if (btn.dataset.fillPrice !== 'alertTarget' && btn.dataset.fillPrice !== 'alertStop') return;
      btn.addEventListener('click', () => {
        const p = this.priceOf(this.hooks.getSelected());
        if (!p) { this.toast('현재가를 아직 받지 못했습니다.', 'warn'); return; }
        $('#' + btn.dataset.fillPrice).value = String(Math.round(p));
      });
    });
  }

  addAlerts() {
    const sym = this.hooks.getSelected();
    const tEl = $('#alertTarget');
    const sEl = $('#alertStop');
    const target = Number.isFinite(tEl.valueAsNumber) ? tEl.valueAsNumber : null;
    const stop = Number.isFinite(sEl.valueAsNumber) ? sEl.valueAsNumber : null;
    if (target == null && stop == null) {
      this.toast('알림 가격(상한)이나 알림 가격(하한) 중 하나는 입력해 주세요.', 'warn');
      tEl.focus();
      return;
    }
    if ((target != null && target <= 0) || (stop != null && stop <= 0)) {
      this.toast('0보다 큰 가격을 입력해 주세요.', 'warn');
      return;
    }
    const price = this.priceOf(sym);
    const added = [];
    const push = (type, v) => {
      if (v == null) return;
      const dup = this.alerts.find((a) => a.sym === sym && a.type === type && Math.abs(a.price - v) < 1e-9 && !a.firedAt);
      if (dup) return;
      this.alerts.push({ id: uid(), sym, type, price: v, createdAt: Date.now(), firedAt: null, firedPrice: null });
      added.push({ type, v });
    };
    push('target', target);
    push('stop', stop);
    this.saveAlerts();
    this.renderAlerts();
    this.syncGuides();
    tEl.value = '';
    sEl.value = '';
    if (!added.length) {
      this.toast('이미 등록된 같은 가격 알림이 있습니다.', 'warn');
      return;
    }
    const label = added.map((a) => a.type === 'target' ? `알림 가격(상한) ${fmtPrice(a.v)}원` : `알림 가격(하한) ${fmtPrice(a.v)}원`).join(' · ');
    this.toast(`<b>${esc(this.nameOf(sym))}</b> ${label} 알림을 등록했습니다.${price ? ` (현재 ${fmtPrice(price)}원)` : ''} · 주문을 실행하지 않습니다.`, 'ok');
    if (price) {
      if (target != null && price >= target) this.toast('현재가가 이미 알림 가격(상한) 이상입니다 — 다음 시세 갱신 때 도달로 표시됩니다.', 'warn');
      if (stop != null && price <= stop) this.toast('현재가가 이미 알림 가격(하한) 이하입니다 — 다음 시세 갱신 때 도달로 표시됩니다.', 'warn');
    }
  }

  renderAlerts() {
    const list = $('#alertList');
    if (!list) return;
    $('#alertCount').textContent = String(this.alerts.length);
    const armed = this.alerts.filter((a) => !a.firedAt).length;
    const hint = $('#alertStatusHint');
    if (hint) hint.textContent = this.alerts.length ? (armed ? `${armed}개 감시 중` : '모두 도달') : '감시 없음';
    this.updateWatchStatus();
    if (!this.alerts.length) {
      list.innerHTML = '<li class="empty-note">등록된 알림이 없습니다. 위에서 목표가·손절가를 넣어 보세요.</li>';
      return;
    }
    const items = [...this.alerts].sort((a, b) => (a.firedAt ? 1 : 0) - (b.firedAt ? 1 : 0) || a.sym.localeCompare(b.sym) || a.price - b.price);
    list.innerHTML = items.map((a) => {
      const price = this.priceOf(a.sym);
      const dist = price ? (a.price / price - 1) * 100 : null;
      const fired = !!a.firedAt;
      return `<li class="alert-row${fired ? ' fired' : ''}">
        <div class="ar-top">
          <span class="ar-sym">${esc(a.sym)}</span>
          <span class="ar-name">${esc(this.nameOf(a.sym))}</span>
          <span class="ar-type ${a.type}">${a.type === 'target' ? '상한 이상' : '하한 이하'}</span>
        </div>
        <div class="ar-fig">
          <b class="ar-price num">${fmtPrice(a.price)}원</b>
          ${fired
            ? `<span class="ar-fired">도달 ${nowTime(a.firedAt)}${Number.isFinite(a.firedPrice) ? ` · ${fmtPrice(a.firedPrice)}원` : ''}</span>`
            : `<span class="ar-dist num">현재 ${price ? fmtPrice(price) + '원 ' : '— '}<em class="${dist == null ? '' : classOf(dist)}">${dist == null ? '' : fmtPct(dist, 1)}</em></span>`}
        </div>
        <div class="ar-acts">
          ${fired ? `<button class="mini-btn" data-alert-act="rearm" data-alert-id="${a.id}">다시 감시</button>` : ''}
          <button class="icon-mini" data-alert-act="del" data-alert-id="${a.id}" aria-label="알림 삭제" title="알림 삭제">✕</button>
        </div>
      </li>`;
    }).join('');
  }

  checkAlerts() {
    let changed = false;
    this.alerts.forEach((a) => {
      if (a.firedAt) return;
      const price = this.hooks.alertPriceOf ? this.hooks.alertPriceOf(a.sym) : this.priceOf(a.sym);
      if (!price) return;
      const hit = a.type === 'target' ? price >= a.price : price <= a.price;
      if (!hit) return;
      a.firedAt = Date.now();
      a.firedPrice = price;
      changed = true;
      const isTarget = a.type === 'target';
      const gap = (price / a.price - 1) * 100;
      this.toast(
        `<b>${esc(this.nameOf(a.sym))} ${esc(a.sym)}</b> ${isTarget ? '알림 가격(상한)' : '알림 가격(하한)'} ${fmtPrice(a.price)}원 도달<br>` +
        `<span class="toast-sub">현재 ${fmtPrice(price)}원 · ${fmtPct(gap, 2)} · ${nowTime()} · 참고용 알림이며 주문을 실행하지 않습니다</span>`,
        isTarget ? 'target' : 'stop'
      );
      this.beep(isTarget ? 'target' : 'stop');
      this.notify(
        `${this.nameOf(a.sym)} ${a.sym} ${isTarget ? '알림 가격(상한)' : '알림 가격(하한)'} 도달`,
        `설정 ${fmtPrice(a.price)}원 · 현재 ${fmtPrice(price)}원 (${fmtPct(gap, 2)}) · 참고용 알림(주문 실행 안 함)`
      );
      $('body').classList.add(isTarget ? 'alert-flash-up' : 'alert-flash-down');
      setTimeout(() => $('body').classList.remove('alert-flash-up', 'alert-flash-down'), 900);
    });
    if (changed) {
      this.saveAlerts();
      this.renderAlerts();
      this.syncGuides();
    }
  }

  /* ================= ② 계산기 ================= */
  bindCalc() {
    $$('#calcTabs button').forEach((b) => b.addEventListener('click', () => {
      this.calcTab = b.dataset.ctab;
      $$('#calcTabs button').forEach((x) => x.classList.toggle('active', x === b));
      $('#calcPos').hidden = this.calcTab !== 'pos';
      $('#calcAvg').hidden = this.calcTab !== 'avg';
      this.renderCalc();
    }));

    ['cpSeed', 'cpRisk', 'cpEntry', 'cpStop', 'cpTarget', 'caAvg', 'caQty', 'caAmount', 'caPrice'].forEach((id) => {
      const el = $('#' + id);
      if (!el) return;
      el.addEventListener('input', () => {
        if (id === 'cpEntry') this.autoEntry = false;
        this.renderCalc();
        this.saveCalc();
      });
    });

    $('#cpStopAtr')?.addEventListener('click', () => {
      const bars = this.hooks.bars ? this.hooks.bars() : [];
      if (!bars || bars.length < 20) { this.toast('차트 봉이 아직 부족해 ATR을 계산하지 못했습니다.', 'warn'); return; }
      const entry = Number.isFinite($('#cpEntry').valueAsNumber) ? $('#cpEntry').valueAsNumber : this.priceOf(this.hooks.getSelected());
      const a = atr(bars, 14);
      const last = a && Number.isFinite(a[a.length - 1]) ? a[a.length - 1] : null;
      if (!last || !entry) { this.toast('ATR을 계산하지 못했습니다.', 'warn'); return; }
      const stop = entry - last * 1.5;
      if (stop <= 0) { this.toast('ATR 1.5배 손절가가 0 이하입니다.', 'warn'); return; }
      $('#cpStop').value = String(Math.round(stop));
      this.renderCalc();
      this.saveCalc();
      this.toast(`ATR(14) ${fmtPrice(last)} × 1.5 → 손절가 ${fmtPrice(Math.round(stop))}원`, 'ok');
    });

    $$('[data-pivot-fill]').forEach((btn) => btn.addEventListener('click', () => {
      const bars = this.hooks.bars ? this.hooks.bars() : [];
      const pv = bars && bars.length ? pivotLevels(bars) : null;
      if (!pv) { this.toast('피벗을 계산할 봉이 부족합니다.', 'warn'); return; }
      const v = btn.dataset.pivot === 's1' ? pv.s1 : pv.r1;
      if (!Number.isFinite(v)) { this.toast('피벗 값을 계산하지 못했습니다.', 'warn'); return; }
      $('#' + btn.dataset.pivotFill).value = String(Math.round(v));
      this.renderCalc();
      this.saveCalc();
      this.toast(`직전 확정봉 피벗 ${btn.dataset.pivot.toUpperCase()} ${fmtPrice(Math.round(v))}원`, 'ok');
    }));

    $$('[data-pct-fill]').forEach((btn) => btn.addEventListener('click', () => {
      const base = Number.isFinite($('#cpEntry').valueAsNumber) ? $('#cpEntry').valueAsNumber : this.priceOf(this.hooks.getSelected());
      if (!base) { this.toast('진입가를 먼저 입력해 주세요.', 'warn'); return; }
      const v = base * (1 + Number(btn.dataset.pct) / 100);
      $('#' + btn.dataset.pctFill).value = String(Math.round(v));
      this.renderCalc();
      this.saveCalc();
    }));

    $('#cpRR2')?.addEventListener('click', () => {
      const entry = $('#cpEntry').valueAsNumber;
      const stop = $('#cpStop').valueAsNumber;
      if (!Number.isFinite(entry) || !Number.isFinite(stop) || entry <= stop) {
        this.toast('진입가와 손절가를 먼저 넣어 주세요. (손절가 < 진입가)', 'warn');
        return;
      }
      const target = entry + (entry - stop) * 2;
      $('#cpTarget').value = String(Math.round(target));
      this.renderCalc();
      this.saveCalc();
      this.toast(`손익비 2:1 목표가 ${fmtPrice(Math.round(target))}원`, 'ok');
    });

    $$('[data-fill-price]').forEach((btn) => {
      const id = btn.dataset.fillPrice;
      if (!['cpEntry', 'caPrice', 'hdAvg', 'jrPrice'].includes(id)) return;
      btn.addEventListener('click', () => {
        const p = this.priceOf(this.hooks.getSelected());
        if (!p) { this.toast('현재가를 아직 받지 못했습니다.', 'warn'); return; }
        $('#' + id).value = String(Math.round(p));
        if (id === 'cpEntry') this.autoEntry = false;
        this.renderCalc();
        this.renderHolds();
        this.saveCalc();
      });
    });
  }

  saveCalc() {
    const v = (id) => { const el = $('#' + id); return el && Number.isFinite(el.valueAsNumber) ? el.valueAsNumber : null; };
    writeJSON(STORE.calc, {
      seed: v('cpSeed'), risk: v('cpRisk'), entry: v('cpEntry'), stop: v('cpStop'), target: v('cpTarget'),
      avg: v('caAvg'), qty: v('caQty'), amount: v('caAmount')
    });
  }

  renderCalc() {
    if (this.calcTab === 'pos') this.renderPosition(); else this.renderAverage();
  }

  renderPosition() {
    const box = $('#cpResult');
    if (!box) return;
    const seed = $('#cpSeed').valueAsNumber;
    const riskPct = $('#cpRisk').valueAsNumber;
    const entry = $('#cpEntry').valueAsNumber;
    const stop = $('#cpStop').valueAsNumber;
    const target = $('#cpTarget').valueAsNumber;
    const row = (label, value, note = '', cls = '') =>
      `<div class="res-row ${cls}"><span>${label}</span><b class="num">${value}</b>${note ? `<em>${note}</em>` : ''}</div>`;

    if (!Number.isFinite(seed) || seed <= 0 || !Number.isFinite(riskPct) || riskPct <= 0 || !Number.isFinite(entry) || entry <= 0) {
      box.innerHTML = `<h3>계산 결과</h3><p class="calc-empty">투자 시드·허용 손실·진입가를 입력하면 적정 매수 금액과 수량을 계산합니다.</p>`;
      return;
    }
    if (!Number.isFinite(stop) || stop <= 0) {
      box.innerHTML = `<h3>계산 결과</h3><p class="calc-empty">손절가를 입력하면(또는 ATR·피벗 버튼) 손실 한도 안의 수량을 계산합니다.</p>`;
      return;
    }
    if (stop >= entry) {
      box.innerHTML = `<h3>계산 결과</h3><p class="calc-empty warn">손절가는 진입가보다 낮아야 합니다. (진입 ${fmtPrice(entry)}원 · 손절 ${fmtPrice(stop)}원)</p>`;
      return;
    }

    const riskAmount = seed * (riskPct / 100);
    const perUnit = entry - stop;
    const qtyByRisk = riskAmount / perUnit;
    const maxQty = seed / (entry * (1 + FEE));
    const capped = qtyByRisk > maxQty;
    const qty = Math.min(qtyByRisk, maxQty);
    const invest = qty * entry;
    const lossGross = qty * perUnit;
    const lossNet = lossGross + (invest + qty * stop) * FEE;
    const profitGross = Number.isFinite(target) && target > 0 ? qty * (target - entry) : null;
    const profitNet = profitGross == null ? null : profitGross - (invest + qty * target) * FEE;
    const rrGross = Number.isFinite(target) && target > 0 ? (target - entry) / perUnit : null;
    const rrNet = profitNet == null ? null : profitNet / lossNet;
    const weight = (invest / seed) * 100;

    let html = '<h3>계산 결과</h3>';
    html += row('적정 매수 금액', fmtWon(invest), `시드의 ${weight.toFixed(1)}%${capped ? ' · 시드 한도로 조정' : ''}`);
    html += row('매수 수량', fmtQty(qty), `${fmtPrice(entry)}원 기준`);
    html += row('예상 손실 (손절 시)', `<span class="down">${fmtWon(lossNet)}</span>`, `가격 손실 ${fmtWon(lossGross)} + 수수료 ${fmtWon(lossNet - lossGross)}`);
    if (profitNet != null) {
      html += row('예상 수익 (목표 시)', `<span class="up">${fmtWon(profitNet)}</span>`, `가격 이익 ${fmtWon(profitGross)} − 수수료 ${fmtWon(profitGross - profitNet)}`);
      html += row('손익비 (수수료 반영)', `<b class="rr">1 : ${rrNet.toFixed(2)}</b>`, `가격 기준 1 : ${rrGross.toFixed(2)}`);
    } else {
      html += row('예상 수익 (목표 시)', '—', '목표가를 넣거나 "손익비 2:1" 버튼을 눌러 주세요.');
    }
    html += row('허용 손실 한도', fmtWon(riskAmount), `시드 ${fmtWon(seed)}의 ${riskPct}%`);
    html += row('손절·목표 폭', `${fmtPct((stop / entry - 1) * 100, 2)} / ${Number.isFinite(target) && target > 0 ? fmtPct((target / entry - 1) * 100, 2) : '—'}`, '진입가 대비');
    html += row('총 수수료 (왕복)', fmtWon((invest + qty * (profitNet != null ? target : stop)) * FEE), '업비트 0.05% × 매수·매도');

    if (capped) {
      html += `<p class="calc-note">손실 한도(${fmtWon(riskAmount)})로 계산한 수량이 시드보다 커서, 시드 한도(${fmtWon(seed)})로 줄였습니다. 손절이 타이트할수록 이 한도에 먼저 걸립니다.</p>`;
    } else {
      html += `<p class="calc-note">손실 한도 ${fmtWon(riskAmount)} 안에서 손절가까지 ${fmtPct((stop / entry - 1) * 100, 2)}를 견디는 수량입니다. 진입 직후 수수료만큼은 손실로 시작합니다.</p>`;
    }
    box.innerHTML = html;
  }

  renderAverage() {
    const box = $('#caResult');
    if (!box) return;
    const avg = $('#caAvg').valueAsNumber;
    const qty = $('#caQty').valueAsNumber;
    const amount = $('#caAmount').valueAsNumber;
    const addPrice = $('#caPrice').valueAsNumber;
    const current = this.priceOf(this.hooks.getSelected());

    if (!Number.isFinite(addPrice) || addPrice <= 0) {
      box.innerHTML = `<h3>계산 결과</h3><p class="calc-empty">추가 매수가를 입력하면(또는 [현재가]) 새 평균단가와 본전가를 계산합니다.</p>`;
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      box.innerHTML = `<h3>계산 결과</h3><p class="calc-empty">추가 매수 금액을 입력해 주세요.</p>`;
      return;
    }
    const hasOld = Number.isFinite(avg) && avg > 0 && Number.isFinite(qty) && qty > 0;
    const oldQty = hasOld ? qty : 0;
    const oldAvg = hasOld ? avg : 0;
    const addQty = amount / addPrice;
    const newQty = oldQty + addQty;
    const newAvg = (oldAvg * oldQty + addPrice * addQty) / newQty;
    const invest = oldAvg * oldQty + addPrice * addQty;
    const buyFee = (oldAvg * oldQty + addPrice * addQty) * FEE;
    const breakEven = (invest + buyFee) / (newQty * (1 - FEE));
    const riseFromAvg = (breakEven / newAvg - 1) * 100;
    const riseFromNow = current ? (breakEven / current - 1) * 100 : null;
    const dropPct = hasOld ? (addPrice / oldAvg - 1) * 100 : null;

    const row = (label, value, note = '') => `<div class="res-row"><span>${label}</span><b class="num">${value}</b>${note ? `<em>${note}</em>` : ''}</div>`;
    let html = '<h3>계산 결과</h3>';
    html += row('추가 매수 수량', fmtQty(addQty), `${fmtWon(amount)} ÷ ${fmtPrice(addPrice)}원`);
    html += row('새 평균단가', `${fmtPrice(newAvg)}원`, hasOld ? `기존 ${fmtPrice(oldAvg)}원 → ${fmtPct((newAvg / oldAvg - 1) * 100, 2)}` : '신규 매수');
    html += row('총 보유 수량', fmtQty(newQty), hasOld ? `기존 ${fmtQty(oldQty)} + ${fmtQty(addQty)}` : '');
    html += row('총 보유금액', fmtWon(newQty * newAvg), '평단 기준(매수 수수료 별도)');
    html += row('본전가 (수수료 포함)', `${fmtPrice(breakEven)}원`, '매수 0.05% + 매도 0.05%');
    html += row('본전까지 상승률', `<b class="${classOf(riseFromAvg)}">${fmtPct(riseFromAvg, 2)}</b>`, '새 평단 대비');
    if (riseFromNow != null) html += row('현재가에서 본전까지', fmtPct(riseFromNow, 2), `현재 ${fmtPrice(current)}원`);
    if (dropPct != null) html += row('기존 평단 대비 추가가', fmtPct(dropPct, 2), dropPct < 0 ? '물타기(평단 하락)' : '불타기(평단 상승)');
    html += `<p class="calc-note">수수료를 빼면 본전가는 ${fmtPrice(invest / newQty)}원입니다. 실제 주문은 호가 단위로 반올림됩니다.</p>`;
    box.innerHTML = html;
  }

  /* ================= ③ 호가·체결 ================= */
  startBookLoop() {
    if (this.bookTimer) clearInterval(this.bookTimer);
    if (this.uiTimer) clearInterval(this.uiTimer);
    // WebSocket이 실시간 호가·체결을 받아오고, 연결이 막히면 빗썸 공개 호가·체결(5초)로 대체한다
    this.bookTimer = setInterval(() => {
      if (this.tab !== 'book' || document.hidden) return;
      if (this.wsLive()) return;
      // 쿨다운(60초)이 지나면 WebSocket 재연결을 한 번 시도한다
      if (!this.ws && Date.now() >= (this.book.wsBlockedUntil || 0)) {
        this.openBookWS();
        if (this.ws && this.ws.readyState === 0) return; // 연결 시도 중에는 REST를 잠시 멈춤
      }
      this.refreshBook();
    }, BOOK_MS);
    // 1초마다 재시도 카운트다운·지연 오버레이·알림 감시 상태를 갱신
    this.uiTimer = setInterval(() => this.tickUi(), 1000);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.closeBookWS();
      else if (this.tab === 'book') this.openBookWS();
    });
  }

  tickUi() {
    const now = Date.now();
    if (this.tab === 'book') {
      const box = $('#orderbook');
      const staleEl = $('#bookStale');
      const live = this.wsLive();
      if (box && this.book.data && !live) {
        const age = now - this.book.at;
        const stale = age > 15000;
        box.classList.toggle('is-stale', stale);
        if (staleEl) {
          staleEl.hidden = !stale;
          if (stale) staleEl.textContent = `지연 ${Math.floor(age / 1000)}초 · 마지막 수신 ${nowTime(this.book.at)} — 새 데이터를 기다리는 중`;
        }
      } else {
        box?.classList.remove('is-stale');
        if (staleEl) staleEl.hidden = true;
      }
      if (this.ws && this.ws.readyState === 0) this.setBookState('connecting');
      else if (live) this.setBookState('live');
      else if (this.book.data) this.setBookState('fallback');
      else if (this.book.error) this.setBookState('error');
    }
    if (this.tab === 'alert') this.updateWatchStatus();
  }

  wsLive() {
    return !!(this.ws && this.ws.readyState === 1 && this.wsCodes === this.hooks.getSelected());
  }

  closeBookWS() {
    const ws = this.ws;
    this.ws = null;
    if (!ws) return;
    ws.onopen = null; ws.onmessage = null; ws.onerror = null; ws.onclose = null;
    try { ws.close(); } catch (e) { /* noop */ }
  }

  openBookWS() {
    if (this.tab !== 'book' || document.hidden) return;
    this.book.wsTryAt = Date.now();
    const sym = this.hooks.getSelected();
    const codes = [sym];
    const key = sym;
    // 이미 같은 종목을 구독 중이면 종목을 바꿔도 연결을 유지한다
    if (this.ws && (this.ws.readyState === 1 || this.ws.readyState === 0) && this.wsCodes === key) return;
    if (!navigator.onLine) { this.book.wsReason = '오프라인'; this.setBookState('blocked'); return; }
    // 업비트 WebSocket도 Origin 10초당 1회 제한 대상 → 실패 후 60초 동안은 재시도하지 않고 빗썸 호가로 대체
    if (this.book.wsBlockedUntil && Date.now() < this.book.wsBlockedUntil) {
      this.closeBookWS();
      this.setBookState(this.book.data ? 'fallback' : 'connecting');
      this.refreshBook({ force: true });
      return;
    }
    this.closeBookWS();
    this.wsCodes = key;
    if (typeof WebSocket === 'undefined') {
      this.book.wsReason = 'WebSocket 미지원 브라우저';
      this.book.wsBlockedUntil = Date.now() + WS_COOLDOWN_MS;
      this.setBookState('fallback');
      this.refreshBook({ force: true });
      return;
    }
    let ws;
    try {
      ws = new WebSocket('wss://api.upbit.com/websocket/v1');
    } catch (e) {
      this.book.wsReason = 'WebSocket 연결 생성 실패';
      this.book.wsBlockedUntil = Date.now() + WS_COOLDOWN_MS;
      this.setBookState('fallback');
      this.refreshBook({ force: true });
      return;
    }
    ws.binaryType = 'arraybuffer';
    if (this.book.sym !== sym) {
      this.book.sym = sym; this.book.data = null; this.book.trades = null;
      this.book.at = 0; this.book.tradesAt = 0; this.book.error = null; this.book.tradeError = null; this.book.source = null;
      this.renderBook();
    }
    this.book.openAt = Date.now();
    this.book.wsState = 'connecting';
    this.setBookState('connecting');
    ws.onopen = () => {
      if (this.ws !== ws) return;
      this.book.wsFails = 0;
      this.book.wsReason = '';
      this.book.wsBlockedUntil = 0;
      this.book.wsState = 'live';
      this.setBookState('live');
      try {
        ws.send(JSON.stringify([
          { ticket: 'coin-terminal-' + Date.now() },
          { type: 'orderbook', codes: codes.map((c) => 'KRW-' + c), is_only_snapshot: false },
          { type: 'trade', codes: codes.map((c) => 'KRW-' + c) }
        ]));
      } catch (e) { /* noop */ }
    };
    ws.onmessage = (ev) => {
      if (this.ws !== ws) return;
      this.onBookMessage(ev);
    };
    ws.onerror = () => { /* onclose가 뒤따른다 */ };
    ws.onclose = (ev) => {
      if (this.ws !== ws) return;
      this.ws = null;
      const wasLive = this.book.wsState === 'live';
      this.book.wsState = 'error';
      if (wasLive) {
        this.book.wsReason = `연결 끊김${ev && ev.code ? ' (code ' + ev.code + ')' : ''}`;
        this.book.wsBlockedUntil = Date.now() + 5000;
      } else {
        // 핸드셰이크 실패: 업비트 Origin 요청 한도(10초 1회)일 가능성이 가장 크다
        this.book.wsFails = (this.book.wsFails || 0) + 1;
        this.book.wsReason = '업비트 WebSocket 연결 제한(HTTP 429 추정)';
        this.book.wsBlockedUntil = Date.now() + WS_COOLDOWN_MS;
      }
      if (this.tab === 'book' && !document.hidden) {
        this.setBookState(this.book.data ? 'fallback' : 'error');
        this.refreshBook({ force: true });
      }
    };
    this.ws = ws;
  }

  onBookMessage(ev) {
    const data = ev.data;
    if (!(data instanceof ArrayBuffer)) return;
    let msg;
    try { msg = JSON.parse(new TextDecoder('utf-8').decode(data)); } catch (e) { return; }
    if (!msg || msg.code !== 'KRW-' + this.hooks.getSelected()) return;
    if (msg.type === 'orderbook' && Array.isArray(msg.orderbook_units)) {
      this.book.data = msg;
      this.book.at = Date.now();
      this.book.error = null;
      this.scheduleBookRender();
    } else if (msg.type === 'trade' && Number.isFinite(Number(msg.trade_price))) {
      const t = {
        trade_price: Number(msg.trade_price),
        trade_volume: Number(msg.trade_volume),
        ask_bid: msg.ask_bid,
        time: this.wsTime(msg.trade_timestamp || msg.timestamp)
      };
      this.book.trades = [t, ...(this.book.trades || [])].slice(0, 50);
      this.book.tradesAt = Date.now();
      this.book.tradeError = null;
      this.scheduleBookRender();
    }
  }

  wsTime(ts) {
    if (!Number.isFinite(Number(ts))) return '';
    return new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).format(new Date(Number(ts)));
  }

  scheduleBookRender() {
    if (this.bookRenderTimer || this.tab !== 'book') return;
    this.bookRenderTimer = setTimeout(() => {
      this.bookRenderTimer = null;
      this.renderBook();
    }, 260);
  }

  /** WebSocket을 못 쓸 때의 대체 경로: 빗썸 공개 호가·체결(5초) — 업비트 REST는 10초/1회 한도 때문에 쓰지 않는다 */
  async refreshBook({ force = false } = {}) {
    if (this.tab !== 'book' || document.hidden || !$('#orderbook')) return;
    if (this.book.busy) return;
    if (this.wsLive()) return;
    if (this.ws && this.ws.readyState === 0 && Date.now() - (this.book.openAt || 0) < 4000) return; // 연결 시도 중
    const now = Date.now();
    if (!force && this.book.nextAt && now < this.book.nextAt) return;
    const sym = this.hooks.getSelected();
    if (sym !== this.book.sym) {
      this.book.sym = sym; this.book.data = null; this.book.trades = null; this.book.cycle = 0;
      this.book.error = null; this.book.tradeError = null; this.book.source = null; this.renderBook();
    }
    this.book.busy = true;
    this.book.cycle = (this.book.cycle || 0) + 1;
    const wantTrades = force || !this.book.trades || this.book.cycle % 2 === 0;
    let obOk = false;
    try {
      const res = await fetchScheduled(`https://api.bithumb.com/public/orderbook/${sym}_KRW`, { priority: 1, retries: 1, backoff: 700, timeout: 8000 });
      if (this.book.sym !== sym) { this.book.busy = false; return; }
      const d = res && res.status === '0000' ? res.data : null;
      if (!d || !Array.isArray(d.bids) || !Array.isArray(d.asks)) throw new Error('호가 형식 오류');
      const asks = d.asks.map((u) => ({ price: Number(u.price), size: Number(u.quantity) })).filter((u) => Number.isFinite(u.price) && u.price > 0).sort((a, b) => a.price - b.price);
      const bids = d.bids.map((u) => ({ price: Number(u.price), size: Number(u.quantity) })).filter((u) => Number.isFinite(u.price) && u.price > 0).sort((a, b) => b.price - a.price);
      const topAsks = asks.slice(0, 10);
      const topBids = bids.slice(0, 10);
      this.book.data = {
        orderbook_units: topAsks.map((a, i) => ({
          ask_price: a.price, ask_size: a.size,
          bid_price: topBids[i] ? topBids[i].price : null, bid_size: topBids[i] ? topBids[i].size : 0
        })),
        total_ask_size: topAsks.reduce((s, u) => s + u.size, 0),
        total_bid_size: topBids.reduce((s, u) => s + u.size, 0),
        timestamp: Number(d.timestamp) || Date.now(),
        _source: 'bithumb'
      };
      this.book.at = Date.now();
      this.book.source = 'bithumb';
      this.book.error = null;
      this.book.fails = 0;
      obOk = true;
    } catch (err) {
      this.book.fails = (this.book.fails || 0) + 1;
      this.book.error = (err && err.message) || '요청 실패';
      this.book.source = null;
    }
    if (wantTrades && obOk) {
      try {
        const res = await fetchScheduled(`https://api.bithumb.com/public/transaction_history/${sym}_KRW`, { priority: 1, retries: 1, backoff: 700, timeout: 8000 });
        const rows = res && res.status === '0000' && Array.isArray(res.data) ? res.data : [];
        if (this.book.sym === sym && rows.length) {
          this.book.trades = rows.slice(0, 50).map((r) => ({
            trade_price: Number(r.price),
            trade_volume: Number(r.units_traded),
            ask_bid: r.type === 'bid' ? 'BID' : 'ASK',
            time: String(r.transaction_date || '').slice(11, 19)
          })).filter((t) => Number.isFinite(t.trade_price));
          this.book.tradesAt = Date.now();
          this.book.tradeError = null;
        }
      } catch (err) {
        this.book.tradeError = (err && err.message) || '체결 요청 실패';
      }
    }
    // 연속 실패하면 간격을 늘린다(기본 5초 → 12~30초)
    this.book.nextAt = Date.now() + (this.book.fails >= 3 ? 30000 : this.book.fails >= 1 ? 12000 : BOOK_MS);
    this.renderBook();
    this.setBookState(obOk ? (this.book.data ? 'fallback' : 'error') : 'error');
    this.book.busy = false;
  }

  setBookState(stateName) {
    const el = $('#bookState');
    if (!el) return;
    el.dataset.state = stateName;
    const now = Date.now();
    const wsIn = this.book.wsBlockedUntil > now ? Math.ceil((this.book.wsBlockedUntil - now) / 1000) : 0;
    const nextIn = this.book.nextAt > now ? Math.ceil((this.book.nextAt - now) / 1000) : 0;
    let label = '대기';
    if (stateName === 'live') label = '실시간(WebSocket)';
    else if (stateName === 'fallback') label = `빗썸 호가(대체)${wsIn ? ` · WS 재시도 ${wsIn}초 후` : ''}`;
    else if (stateName === 'error') label = `불러오지 못함${nextIn ? ` · ${nextIn}초 후 재시도` : ''}`;
    else if (stateName === 'connecting') label = 'WebSocket 연결 시도';
    else if (stateName === 'blocked') label = '오프라인';
    else if (stateName === 'rest') label = 'REST 대체';
    el.textContent = label;
    const detail = $('#bookStateDetail');
    const parts = [];
    if (stateName === 'live') parts.push('업비트 WebSocket 수신 중');
    else if (stateName === 'fallback') parts.push(this.book.wsReason || '업비트 WebSocket 연결 제한', '빗썸 공개 호가로 대체');
    else if (stateName === 'error') parts.push(this.book.error ? `사유: ${this.book.error}` : (this.book.wsReason || '요청 실패'));
    else if (stateName === 'connecting') parts.push('업비트 WebSocket 연결을 시도합니다');
    else if (stateName === 'blocked') parts.push(this.book.wsReason || '네트워크 연결 없음');
    if (this.book.at) parts.push(`마지막 수신 ${nowTime(this.book.at)}`);
    if (stateName !== 'live' && wsIn) parts.push(`WebSocket 재시도까지 ${wsIn}초`);
    if (detail) detail.textContent = parts.join(' · ');
    el.title = parts.join(' · ');
  }

  renderBook() {
    const book = this.book.data;
    const sym = this.hooks.getSelected();
    const coinEl = $('#bookCoin');
    if (coinEl) coinEl.textContent = this.nameOf(sym) === sym ? sym : `${sym} ${this.nameOf(sym)}`;
    const asOf = $('#bookAsOf');
    if (asOf) {
      asOf.textContent = this.book.at
        ? `${this.wsLive() ? '업비트 WebSocket' : (this.book.source === 'bithumb' ? '빗썸 호가(대체)' : '호가')} · ${nowTime(this.book.at)}${this.book.tradesAt ? ` · 체결 ${nowTime(this.book.tradesAt)}` : ''}`
        : '호가·체결 대기';
    }
    const box = $('#orderbook');
    if (!box) return;
    if (!book || !Array.isArray(book.orderbook_units) || !book.orderbook_units.length) {
      const retryIn = this.book.nextAt > Date.now() ? Math.ceil((this.book.nextAt - Date.now()) / 1000) : 0;
      if (this.book.error) {
        box.innerHTML = `<div class="state-card"><b>호가를 불러오지 못했습니다</b><span>사유: ${esc(this.book.error)}${retryIn ? ` · ${retryIn}초 후 자동 재시도` : ''}</span><button type="button" class="mini-btn" data-book-retry>다시 시도</button></div>`;
      } else {
        box.innerHTML = `<div class="state-card"><span>${this.wsLive() ? '호가를 기다리는 중…' : (this.ws && this.ws.readyState === 0 ? '업비트 WebSocket 연결을 시도하고 있습니다…' : '빗썸 호가를 불러오는 중…')}</span></div>`;
      }
      return;
    }
    const units = book.orderbook_units.slice(0, 10);
    const maxSize = Math.max(1e-12, ...units.map((u) => Math.max(u.ask_size || 0, u.bid_size || 0)));
    const mid = units[0] && units[0].bid_price && units[0].ask_price ? (units[0].bid_price + units[0].ask_price) / 2 : null;

    // 매도: 아래(1호가) → 위(10호가)
    const asks = units.map((u, i) => ({ i: i + 1, price: u.ask_price, size: u.ask_size })).reverse();
    const bids = units.map((u, i) => ({ i: i + 1, price: u.bid_price, size: u.bid_size }));
    const row = (kind, r) => `<div class="ob-row ${kind}">
        <span class="ob-px num ${kind === 'ask' ? 'down' : 'up'}">${fmtPrice(r.price)}</span>
        <span class="ob-sz num">${fmtQty(r.size)}</span>
        <i class="ob-bar" style="width:${Math.min(100, (r.size / maxSize) * 100).toFixed(1)}%"></i>
      </div>`;
    const spread = units[0] ? units[0].ask_price - units[0].bid_price : null;
    box.innerHTML = `
      <div class="ob-list">${asks.map((r) => row('ask', r)).join('')}</div>
      <div class="ob-mid">${mid ? `중간 ${fmtPrice(mid)}원 · 스프레드 ${fmtPrice(spread)}원 (${((spread / mid) * 100).toFixed(3)}%)` : ''}</div>
      <div class="ob-list">${bids.map((r) => row('bid', r)).join('')}</div>`;

    /* --- 잔량 비율 --- */
    const askTotal = Number(book.total_ask_size) || units.reduce((s, u) => s + (u.ask_size || 0), 0);
    const bidTotal = Number(book.total_bid_size) || units.reduce((s, u) => s + (u.bid_size || 0), 0);
    const sum = askTotal + bidTotal || 1;
    const bidPct = (bidTotal / sum) * 100;

    /* --- 체결강도 (최근 50건, 같은 양쪽 합) --- */
    const ticks = this.book.trades || [];
    let buyVol = 0;
    let sellVol = 0;
    ticks.forEach((t) => {
      const v = Number(t.trade_volume) || 0;
      if (t.ask_bid === 'BID') buyVol += v; else if (t.ask_bid === 'ASK') sellVol += v;
    });
    const tapeSum = buyVol + sellVol;
    const strength = tapeSum > 0 ? (buyVol / tapeSum) * 100 : null;
    const strengthTxt = strength == null ? '—' : strength.toFixed(0) + '%';
    const strengthCls = strength == null ? '' : strength >= 55 ? 'up' : strength <= 45 ? 'down' : '';
    const summary = $('#bookSummary');
    if (summary) {
      const strengthBlock = strength == null
        ? `<div class="book-kpi">
             <span>체결강도 (최근 50건)</span>
             <b class="num">—</b>
             <em>${this.book.tradeError ? `체결 내역 지연(${esc(this.book.tradeError)}) — 자동 재시도합니다.` : '체결 내역을 기다리는 중…'}</em>
           </div>`
        : `<div class="book-kpi">
             <span>체결강도 (최근 ${ticks.length}건)</span>
             <b class="num ${strengthCls}">${strengthTxt}</b>
             <div class="ratio-bar" aria-hidden="true"><i class="bid" style="width:${strength.toFixed(1)}%"></i><i class="ask" style="width:${(100 - strength).toFixed(1)}%"></i></div>
             <em class="num">매수 체결 ${fmtQty(buyVol)} · 매도 체결 ${fmtQty(sellVol)}</em>
           </div>`;
      summary.innerHTML = `
        <div class="book-kpi">
          <span>잔량 비율 (전체 호가)</span>
          <b class="num">매수 ${bidPct.toFixed(1)}% : 매도 ${(100 - bidPct).toFixed(1)}%</b>
          <div class="ratio-bar" aria-hidden="true"><i class="bid" style="width:${bidPct.toFixed(1)}%"></i><i class="ask" style="width:${(100 - bidPct).toFixed(1)}%"></i></div>
          <em class="num">매수 ${fmtQty(bidTotal)} · 매도 ${fmtQty(askTotal)}</em>
        </div>
        ${strengthBlock}`;
    }

    const tape = $('#tradeTape');
    if (tape) {
      tape.innerHTML = ticks.length
        ? ticks.slice(0, 14).map((t) => {
          const buy = t.ask_bid === 'BID';
          const px = Number(t.trade_price);
          return `<li class="${buy ? 'up' : 'down'}">
            <span class="tp-time num">${t.time || (t.trade_time_utc || '').slice(0, 8)}</span>
            <span class="tp-px num">${fmtPrice(px)}</span>
            <span class="tp-vol num">${fmtQty(Number(t.trade_volume))}</span>
            <span class="tp-side">${buy ? '매수' : '매도'}</span>
          </li>`;
        }).join('')
        : `<li class="empty-note">${this.book.tradeError ? `최근 체결을 불러오지 못했습니다(사유: ${esc(this.book.tradeError)}). 다음 확인 때 자동으로 다시 시도합니다.` : (this.book.data ? '최근 체결 내역을 기다리는 중…' : '체결 내역을 불러오는 중…')}</li>`;
    }
    const asOfEl = $('#bookAsOf');
    if (asOfEl && this.book.tradesAt && !this.book.at) {
      asOfEl.textContent = `빗썸 체결 ${nowTime(this.book.tradesAt)}`;
    }
  }

  /* ================= ④ 보유·일지 ================= */
  bindHolds() {
    $('#hdSaveBtn')?.addEventListener('click', () => this.saveHolding());
    $('#hdDeleteBtn')?.addEventListener('click', () => this.deleteHolding());
    $('#holdFee')?.addEventListener('change', (e) => {
      this.feeOn = !!e.target.checked;
      try { localStorage.setItem(STORE.fee, this.feeOn ? '1' : '0'); } catch (err) { /* noop */ }
      this.renderHolds();
    });
    $('#holdTable')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-hold-act]');
      if (!btn) return;
      const sym = btn.dataset.sym;
      if (btn.dataset.holdAct === 'del') {
        this.holds = this.holds.filter((h) => h.sym !== sym);
        this.saveHolds();
        this.renderHolds();
        this.syncGuides();
        this.toast(`${sym} 보유 기록을 삭제했습니다.`, '');
      } else if (btn.dataset.holdAct === 'edit') {
        this.editingSym = sym;
        this.fillHoldForm(sym);
        $('#hdAvg')?.focus();
      }
    });
    $$('#journalSide button').forEach((b) => b.addEventListener('click', () => {
      this.journalSide = b.dataset.side;
      $$('#journalSide button').forEach((x) => x.classList.toggle('active', x === b));
    }));
    $('#jrAddBtn')?.addEventListener('click', () => this.addJournal());
    $('#journalList')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-journal-del]');
      if (!btn) return;
      this.journal = this.journal.filter((j) => j.id !== btn.dataset.journalDel);
      this.saveJournal();
      this.renderJournal();
    });
  }

  fillHoldForm(sym) {
    const h = this.holds.find((x) => x.sym === sym);
    $('#hdAvg').value = h ? String(h.avg) : '';
    $('#hdQty').value = h ? String(h.qty) : '';
    $('#hdMemo').value = h ? h.memo : '';
  }

  saveHolding() {
    const sym = this.hooks.getSelected();
    const avg = $('#hdAvg').valueAsNumber;
    const qty = $('#hdQty').valueAsNumber;
    const memo = ($('#hdMemo').value || '').trim().slice(0, 60);
    if (!Number.isFinite(avg) || avg <= 0 || !Number.isFinite(qty) || qty <= 0) {
      this.toast('매수 평단과 수량을 0보다 크게 입력해 주세요.', 'warn');
      return;
    }
    const existing = this.holds.find((h) => h.sym === sym);
    if (existing) {
      existing.avg = avg; existing.qty = qty; existing.memo = memo; existing.updatedAt = Date.now();
    } else {
      this.holds.push({ sym, avg, qty, memo, updatedAt: Date.now() });
    }
    this.saveHolds();
    this.editingSym = sym;
    this.renderHolds();
    this.syncGuides();
    this.toast(`<b>${esc(this.nameOf(sym))}</b> 보유 평단 ${fmtPrice(avg)}원 · ${fmtQty(qty)}개를 저장했습니다.`, 'ok');
  }

  deleteHolding() {
    const sym = this.editingSym || this.hooks.getSelected();
    if (!this.holds.some((h) => h.sym === sym)) {
      this.toast('삭제할 보유 기록이 없습니다.', 'warn');
      return;
    }
    this.holds = this.holds.filter((h) => h.sym !== sym);
    this.saveHolds();
    this.renderHolds();
    this.syncGuides();
    this.toast(`${sym} 보유 기록을 삭제했습니다.`, '');
  }

  addJournal() {
    const sym = this.hooks.getSelected();
    const price = $('#jrPrice').valueAsNumber;
    const qty = $('#jrQty').valueAsNumber;
    const memo = ($('#jrMemo').value || '').trim().slice(0, 60);
    if (!Number.isFinite(price) || price <= 0 || !Number.isFinite(qty) || qty <= 0) {
      this.toast('가격과 수량을 0보다 크게 입력해 주세요.', 'warn');
      return;
    }
    this.journal.push({ id: uid(), sym, side: this.journalSide, price, qty, at: Date.now(), memo });
    this.saveJournal();
    $('#jrPrice').value = '';
    $('#jrQty').value = '';
    $('#jrMemo').value = '';
    this.renderJournal();
    this.renderHolds();
    this.toast(`${sym} ${this.journalSide === 'buy' ? '매수' : '매도'} ${fmtQty(qty)}개 @ ${fmtPrice(price)}원을 기록했습니다.`, 'ok');
  }

  holdingStat(h) {
    const price = this.priceOf(h.sym);
    const cost = h.avg * h.qty;
    const value = price ? price * h.qty : null;
    let pl = null;
    let plPct = null;
    let basis = cost;
    if (value != null) {
      if (this.feeOn) {
        basis = cost * (1 + FEE);
        pl = value * (1 - FEE) - basis;
      } else {
        pl = value - cost;
      }
      plPct = basis ? (pl / basis) * 100 : null;
    }
    return { price, cost, value, pl, plPct };
  }

  renderHolds() {
    const feeEl = $('#holdFee');
    if (feeEl) feeEl.checked = this.feeOn;
    const table = $('#holdTable');
    const countEl = $('#holdCount');
    if (countEl) countEl.textContent = String(this.holds.length);
    const summary = $('#holdSummary');
    let totalValue = 0;
    let totalCost = 0;
    let valued = 0;
    this.holds.forEach((h) => {
      const st = this.holdingStat(h);
      totalCost += st.cost * (this.feeOn ? 1 + FEE : 1);
      if (st.value != null) { totalValue += this.feeOn ? st.value * (1 - FEE) : st.value; valued += 1; }
    });
    const pl = totalValue - totalCost;
    const plPct = totalCost ? (pl / totalCost) * 100 : null;
    if (summary) {
      summary.innerHTML = `
        <div class="hs-cell"><span>총 평가금액</span><b class="num">${this.holds.length && valued ? fmtWon(totalValue) : '—'}</b><em>${this.feeOn ? '매도 수수료 반영' : '수수료 미반영'}</em></div>
        <div class="hs-cell"><span>총 매입금액</span><b class="num">${this.holds.length ? fmtWon(totalCost) : '—'}</b><em>${this.feeOn ? '매수 수수료 반영' : '평단 × 수량'}</em></div>
        <div class="hs-cell"><span>평가손익</span><b class="num ${classOf(pl)}">${this.holds.length && valued ? fmtWon(pl) : '—'}</b><em class="${classOf(pl)}">${plPct == null ? '—' : fmtPct(plPct)}</em></div>
        <div class="hs-cell"><span>기록한 종목</span><b class="num">${this.holds.length}개</b><em>${valued < this.holds.length ? '시세 없는 종목 제외' : '실시간 시세 연동'}</em></div>`;
    }
    if (!table) return;
    if (!this.holds.length) {
      table.innerHTML = '<tr><td colspan="7" class="empty-note">보유 종목을 추가하면 실시간 평가손익이 표시됩니다.</td></tr>';
      return;
    }
    const sorted = [...this.holds].sort((a, b) => (this.holdingStat(b).value || 0) - (this.holdingStat(a).value || 0));
    table.innerHTML = sorted.map((h) => {
      const st = this.holdingStat(h);
      const active = h.sym === this.hooks.getSelected();
      return `<tr class="${active ? 'is-now' : ''}">
        <td class="h-sym"><b>${esc(h.sym)}</b><small>${esc(this.nameOf(h.sym))}</small>${h.memo ? `<em>${esc(h.memo)}</em>` : ''}</td>
        <td class="num">${fmtPrice(h.avg)}</td>
        <td class="num">${fmtQty(h.qty)}</td>
        <td class="num">${st.price ? fmtPrice(st.price) : '—'}</td>
        <td class="num">${st.value == null ? '—' : fmtWon(st.value)}</td>
        <td class="num ${classOf(st.pl)}">${st.pl == null ? '—' : `${fmtWon(st.pl)}<small>${fmtPct(st.plPct)}</small>`}</td>
        <td class="h-acts">
          <button class="icon-mini" data-hold-act="edit" data-sym="${h.sym}" aria-label="${esc(h.sym)} 수정" title="수정">✎</button>
          <button class="icon-mini" data-hold-act="del" data-sym="${h.sym}" aria-label="${esc(h.sym)} 삭제" title="삭제">✕</button>
        </td>
      </tr>`;
    }).join('');
  }

  renderJournal() {
    const list = $('#journalList');
    const count = $('#journalCount');
    if (count) count.textContent = String(this.journal.length);
    if (!list) return;
    if (!this.journal.length) {
      list.innerHTML = '<li class="empty-note">매수·매도 기록이 없습니다. 위에서 한 줄씩 남겨 보세요.</li>';
      return;
    }
    const items = [...this.journal].sort((a, b) => b.at - a.at).slice(0, 40);
    list.innerHTML = items.map((j) => {
      const amount = j.price * j.qty;
      return `<li class="journal-row">
        <span class="jr-side ${j.side}">${j.side === 'buy' ? '매수' : '매도'}</span>
        <span class="jr-sym">${esc(j.sym)}</span>
        <span class="jr-fig num">${fmtPrice(j.price)}원 × ${fmtQty(j.qty)}</span>
        <span class="jr-amt num">${fmtWon(amount)}</span>
        <span class="jr-date">${nowDate(j.at)}</span>
        ${j.memo ? `<span class="jr-memo">${esc(j.memo)}</span>` : ''}
        <button class="icon-mini" data-journal-del="${j.id}" aria-label="기록 삭제" title="기록 삭제">✕</button>
      </li>`;
    }).join('');
  }

  /* ================= 차트 가이드 ================= */
  guides() {
    const sym = this.hooks.getSelected();
    const list = [];
    this.alerts.filter((a) => a.sym === sym && !a.firedAt).forEach((a) => {
      list.push({
        price: a.price,
        color: a.type === 'target' ? this.cssVar('--up', '#f04452') : this.cssVar('--down', '#2f7bff'),
        label: `${a.type === 'target' ? '상한' : '하한'} ${fmtPrice(a.price)}`,
        symbol: sym
      });
    });
    const h = this.holds.find((x) => x.sym === sym);
    if (h) list.push({ price: h.avg, color: this.cssVar('--accent', '#6b9bff'), label: `평단 ${fmtPrice(h.avg)}`, symbol: sym, dash: [7, 3] });
    return list;
  }

  syncGuides() {
    if (!this.hooks.setGuides) return;
    const list = this.guides();
    const key = JSON.stringify(list);
    if (key === this.lastGuides) return;
    this.lastGuides = key;
    this.hooks.setGuides(list);
  }

  /* ================= 탭·종목 연동 ================= */
  setTab(name, { silent = false } = {}) {
    this.tab = name;
    $$('#tradeTabs button').forEach((b) => {
      const on = b.dataset.ttab === name;
      b.classList.toggle('active', on);
      b.setAttribute('aria-selected', String(on));
    });
    [['alert', '#tabAlert'], ['calc', '#tabCalc'], ['book', '#tabBook'], ['hold', '#tabHold'], ['portfolio','#tabPortfolio']].forEach(([key, sel]) => {
      const el = $(sel);
      if (el) el.hidden = key !== name;
    });
    if (!silent) { try { localStorage.setItem(STORE.tab, name); } catch (e) { /* noop */ } }
    if (name === 'book') this.openBookWS();
    if (name !== 'book') this.closeBookWS();
    if (name === 'hold') { this.renderHolds(); this.renderJournal(); }
    if (name === 'alert') this.renderAlerts();
    if (name === 'calc') this.renderCalc();
    if (name === 'portfolio') window.CryptoPortfolio?.refresh?.();
  }

  setCoin(sym, { fillEntry = false } = {}) {
    const nameEl = $('#tradeCoin');
    if (nameEl) nameEl.textContent = sym;
    const alertName = $('#alertCoinName');
    if (alertName) alertName.textContent = `${this.nameOf(sym)} · ${sym}`;
    const holdCoin = $('#holdCoin');
    if (holdCoin) holdCoin.textContent = `${sym} · ${this.nameOf(sym)}`;
    const price = this.priceOf(sym);
    const targetEl = $('#alertTarget');
    const stopEl = $('#alertStop');
    if (targetEl && !targetEl.value) targetEl.placeholder = `예: ${fmtPrice(Math.round((price || 0) * 1.03))}`;
    if (stopEl && !stopEl.value) stopEl.placeholder = `예: ${fmtPrice(Math.round((price || 0) * 0.97))}`;
    const entryEl = $('#cpEntry');
    if (entryEl && price && (fillEntry || this.autoEntry || !entryEl.value)) {
      entryEl.value = String(Math.round(price));
      this.autoEntry = true;
      this.renderCalc();
    }
    if (this.editingSym !== sym) {
      this.editingSym = this.holds.some((h) => h.sym === sym) ? sym : null;
      this.fillHoldForm(sym);
    }
    this.renderAlerts();
    this.renderHolds();
    if (this.tab === 'book') {
      if (this.book.sym !== sym) {
        this.book.sym = sym; this.book.data = null; this.book.trades = null;
        this.book.at = 0; this.book.tradesAt = 0; this.book.error = null; this.book.tradeError = null; this.book.source = null;
        this.book.nextAt = 0;
        this.renderBook();
      }
      this.openBookWS();
    }
    this.syncGuides();
  }

  /** 시세 갱신 때 호출 (10초 간격) */
  onTick() {
    const price = this.priceOf(this.hooks.getSelected());
    const entryEl = $('#cpEntry');
    if (entryEl && !entryEl.value && price) {
      entryEl.value = String(Math.round(price));
      this.autoEntry = true;
    }
    const avgEl = $('#caPrice');
    if (avgEl && !avgEl.value && price) avgEl.value = String(Math.round(price));
    this.checkAlerts();
    if (this.tab === 'hold') this.renderHolds();
    if (this.tab === 'alert') this.renderAlerts();
    if (this.tab === 'calc') this.renderCalc();
  }

  onSelect() {
    this.setCoin(this.hooks.getSelected(), { fillEntry: true });
  }

  /* ================= 이벤트 연결 ================= */
  bind() {
    // 호가 다시 시도 버튼
    document.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-book-retry]');
      if (!btn) return;
      this.book.nextAt = 0;
      if (!this.ws && Date.now() >= (this.book.wsBlockedUntil || 0)) this.openBookWS();
      this.refreshBook({ force: true });
    });
    $('#tradeTabs')?.addEventListener('click', (e) => {
      const b = e.target.closest('[data-ttab]');
      if (b) this.setTab(b.dataset.ttab);
    });
    $('#tradeTabs')?.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      const order = ['alert', 'calc', 'book', 'hold','portfolio'];
      const i = order.indexOf(this.tab);
      const next = order[(i + (e.key === 'ArrowRight' ? 1 : -1) + order.length) % order.length];
      this.setTab(next);
      $(`#tradeTabs button[data-ttab="${next}"]`)?.focus();
    });
    this.bindAlerts();
    this.bindCalc();
    this.bindHolds();
  }
}
