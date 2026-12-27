/* 랭킹킹 8단계 — 기기 내 행동 횟수만. 기존 visit.js / GA4 설정은 그대로 둔다. */
(function (window, document) {
  'use strict';
  const KEY = 'rk_local_analytics';
  const EVENTS = Object.freeze(['outbound_click','search','wishlist_add','review_submit','compare_open','poll_vote']);
  const LABELS = Object.freeze({
    outbound_click:'공식몰 이동', search:'상품 검색', wishlist_add:'위시리스트 추가',
    review_submit:'기기 후기 작성', compare_open:'가격 비교 열기', poll_vote:'기기 투표'
  });
  const MAX_COUNT = 999999;
  const day = (t = Date.now()) => new Date(t + 9 * 3600000).toISOString().slice(0,10);
  const hosts = [
    'daisomall.co.kr','oliveyoung.co.kr','musinsa.com','kurly.com','emart.com','ssg.com',
    'costco.co.kr','naver.com','kakao.com','uniqlo.com','goodwearmall.com','nike.com',
    'samsung.com','yes24.com','aladin.co.kr','hwahae.co.kr','hanssem.com','aliexpress.com',
    'amazon.com','amazon.co.jp','kia.com','hyundai.com','hyundaimotorgroup.com','mujikorea.co.kr',
    'coupang.com','mujikorea.com'
  ];
  function enabled() {
    try {
      return !/[?&](?:notrack|nolog)=1(?:&|$)/.test(window.location.search) &&
        window.sessionStorage.getItem('hub_notrack') !== '1' &&
        window.localStorage.getItem('hub_track_off') !== '1' &&
        window.localStorage.getItem('rk_local_analytics_off') !== '1';
    } catch (_) { return false; }
  }
  function validDay(s) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
    const date = new Date(s + 'T00:00:00Z');
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0,10) === s;
  }
  function read(now = Date.now()) {
    let raw;
    try { raw = JSON.parse(window.localStorage.getItem(KEY) || '{}'); } catch (_) {}
    let days = {};
    const from = day(now - 89 * 86400000), through = day(now);
    for (const [k,v] of Object.entries(raw && raw.version === 1 && raw.days && typeof raw.days === 'object' ? raw.days : {})) {
      if (!validDay(k) || k < from || k > through || !v || typeof v !== 'object') continue;
      const counts = {};
      for (const ev of EVENTS) {
        const n = v[ev];
        if (Number.isSafeInteger(n) && n > 0) counts[ev] = Math.min(n,MAX_COUNT);
      }
      if (Object.keys(counts).length) days[k] = counts;
    }
    return {version:1, days};
  }
  function record(event, now = Date.now()) {
    if (!EVENTS.includes(event) || !enabled()) return false;
    const state = read(now), k = day(now);
    const row = state.days[k] || (state.days[k] = {});
    row[event] = Math.min(MAX_COUNT, (row[event] || 0) + 1);
    try {
      if (window.RKUI && typeof window.RKUI.write === 'function') {
        // Shared quota guard handles all module storage; no bypass on failed write.
        if (window.RKUI.write(KEY,state) === false) return false;
      } else {
        let size = 0;
        for (let i=0;i<window.localStorage.length;i++) {
          const name = window.localStorage.key(i);
          if (name !== KEY) size += 2 * (name.length + (window.localStorage.getItem(name) || '').length);
        }
        const payload = JSON.stringify(state);
        if (size + 2 * (KEY.length + payload.length) > 4.5 * 1024 * 1024) return false;
        window.localStorage.setItem(KEY,payload);
      }
      render();
      return true;
    } catch (_) { return false; }
  }
  function totals(days = 7, now = Date.now()) {
    const n = Math.min(90,Math.max(1,Math.floor(Number(days) || 7)));
    const from = day(now - (n - 1) * 86400000);
    const out = Object.fromEntries(EVENTS.map(e => [e,0]));
    for (const [d,row] of Object.entries(read(now).days)) if (d >= from)
      for (const ev of EVENTS) out[ev] += row[ev] || 0;
    return out;
  }
  function isOfficial(link) {
    if (!link) return false;
    let url;
    try { url = new URL(link.href,window.location.href); } catch (_) { return false; }
    return url.protocol === 'https:' && hosts.some(host => url.hostname === host || url.hostname.endsWith('.' + host));
  }
  let initialized = false, timer, last = '', lastAt = 0, lastDelegatedOutboundAt = -Infinity;
  function search(el) {
    if (!(el instanceof window.HTMLInputElement) || !(el.id === 'q' || el.id === 'rkq' || el.type === 'search')) return;
    const value = el.value.trim();
    if (!value || value.length < 2 || (value === last && Date.now() - lastAt < 1500)) return;
    last = value; lastAt = Date.now(); // session memory only, never storage or network
    clearTimeout(timer);
    timer = setTimeout(() => { last = ''; }, 1500);
    record('search');
  }
  function render() {
    const box = document.getElementById('rk-local-analytics');
    if (!box) return;
    const list = box.querySelector('[data-rk-analytics-counts]');
    if (!list) return;
    const vals = totals();
    list.replaceChildren(...EVENTS.map(ev => {
      const row = document.createElement('div');
      const dt = document.createElement('dt'), dd = document.createElement('dd');
      dt.textContent = LABELS[ev]; dd.textContent = vals[ev].toLocaleString('ko-KR') + '회';
      row.append(dt,dd); return row;
    }));
    const toggle = box.querySelector('[data-rk-analytics-toggle]');
    if (toggle) toggle.textContent = enabled() ? '기기 집계 끄기' : '기기 집계 켜기';
  }
  function mount() {
    if (document.getElementById('rk-local-analytics')) return;
    // Details makes the indicator unobtrusive. Only on the home app, not public SEO pages.
    const target = document.querySelector('#rk-enhancement-root,#rk-enhance-root,#rk-tools, #recommend-section');
    if (!target) return;
    const box = document.createElement('details');
    box.id = 'rk-local-analytics';
    box.className = 'rk-local-analytics';
    box.innerHTML = '<summary>이 기기의 최근 7일 활동</summary><p>아래 횟수는 이 브라우저에만 저장됩니다. 검색어 자체, 상품명, 리뷰 내용, 이름은 저장하지 않으며 랭킹킹 전체 방문자 수나 공개 통계가 아닙니다.</p><dl data-rk-analytics-counts></dl><button type="button" data-rk-analytics-toggle></button> <button type="button" data-rk-analytics-reset>기록 지우기</button>';
    box.querySelector('[data-rk-analytics-toggle]').addEventListener('click',() => {
      try {
        if (enabled()) window.localStorage.setItem('rk_local_analytics_off','1');
        else window.localStorage.removeItem('rk_local_analytics_off');
      } catch (_) {}
      render();
    });
    box.querySelector('[data-rk-analytics-reset]').addEventListener('click',() => {
      try { window.localStorage.removeItem(KEY); } catch (_) {}
      render();
    });
    target.append(box); render();
  }
  function init() {
    if (initialized) return; initialized = true;
    document.addEventListener('rk:analytics', e => {
      if (!e.detail) return;
      // One click on an official link is enough, even if its module also emits an event.
      if (e.detail.event === 'outbound_click' && Date.now() - lastDelegatedOutboundAt < 300) return;
      record(e.detail.event);
    });
    document.addEventListener('click', e => {
      const link = e.target && e.target.closest && e.target.closest('a[href]');
      if (isOfficial(link) || (link && link.dataset.rkOfficial === '1' && /^https:\/\//i.test(link.href))) {
        lastDelegatedOutboundAt = Date.now();
        record('outbound_click');
      }
    },true);
    let pending;
    document.addEventListener('input', e => {
      const el = e.target;
      if (!el || !(el.id === 'q' || el.id === 'rkq' || el.type === 'search')) return;
      clearTimeout(pending); pending = setTimeout(() => search(el),800);
    },true);
    document.addEventListener('keydown', e => {
      if (e.key === 'Enter' && e.target && (e.target.id === 'q' || e.target.id === 'rkq' || e.target.type === 'search')) {
        clearTimeout(pending); search(e.target);
      }
    },true);
    document.addEventListener('submit', e => {
      const form = e.target;
      if (form && typeof form.querySelector === 'function') {
        clearTimeout(pending);
        search(form.querySelector('input[type="search"]'));
      }
    },true);
    const initialSearch = document.getElementById('rkq');
    if (initialSearch && initialSearch.value) search(initialSearch);
    mount();
  }
  window.RKSEO = {init,record,totals,read,EVENTS,KEY,isOfficial};
  // For standalone generated landing pages, the shared rk-init is intentionally not loaded.
  if (!document.getElementById('compare-section') && !document.getElementById('recommend-section')) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',init,{once:true});
    else init();
  }
})(window,document);
