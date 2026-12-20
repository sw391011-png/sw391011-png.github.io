/* 본전뽑기 — vanilla JS, localStorage only, no dependencies */
(() => {
  'use strict';

  /* ──────────────────────────── 상수 ──────────────────────────── */
  const STORAGE_KEY = 'bonjeon.v1';
  const APP_VERSION = 1;
  const SHARE_URL = 'https://sw391011-png.github.io/bonjeon/';

  const CATEGORIES = [
    { id: 'electronics', label: '전자기기', icon: '📱' },
    { id: 'home',        label: '가전·생활', icon: '🏠' },
    { id: 'fashion',     label: '패션·잡화', icon: '👟' },
    { id: 'sports',      label: '운동·취미', icon: '🎾' },
    { id: 'etc',         label: '기타',      icon: '📦' },
  ];
  const CAT_MAP = new Map(CATEGORIES.map(c => [c.id, c]));

  const TARGET_PRESETS = [
    { label: '주 3회 · 1년', value: 150 },
    { label: '매일 · 1년', value: 365 },
    { label: '100회', value: 100 },
  ];

  const GRADES = [
    { min: 0,  name: '알뜰 입문자', next: 2,  nextName: '본전 헌터' },
    { min: 2,  name: '본전 헌터',   next: 5,  nextName: '본전 마스터' },
    { min: 5,  name: '본전 마스터', next: 10, nextName: '본전 전설' },
    { min: 10, name: '본전 전설',   next: null, nextName: '' },
  ];

  const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

  /* ──────────────────────────── 상태 ──────────────────────────── */
  const state = {
    items: [],
    filter: 'all',
    sort: 'imminent',
    editingId: null,
    detailId: null,
  };
  let formCategory = 'electronics';
  let logLimit = 30;

  const $  = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const el = {
    grid: $('#itemGrid'),
    empty: $('#emptyState'),
    addCard: $('#addCard'),
    chips: $('#categoryChips'),
    resultMeta: $('#resultMeta'),
    sortSelect: $('#sortSelect'),
    detailSheet: $('#detailSheet'),
    detailBody: $('#detailBody'),
    detailTitle: $('#detailTitle'),
    detailCategory: $('#detailCategory'),
    formSheet: $('#formSheet'),
    form: $('#itemForm'),
    formTitle: $('#formTitle'),
    formSubmit: $('#formSubmit'),
    formError: $('#formError'),
    fName: $('#fName'),
    fPrice: $('#fPrice'),
    fTarget: $('#fTarget'),
    fTargetAmount: $('#fTargetAmount'),
    fResale: $('#fResale'),
    fCare: $('#fCare'),
    targetAmountHint: $('#targetAmountHint'),
    fDate: $('#fDate'),
    fMemo: $('#fMemo'),
    catOptions: $('#catOptions'),
    targetPresets: $('#targetPresets'),
    settingsSheet: $('#settingsSheet'),
    backdrop: $('#backdrop'),
    confirmDialog: $('#confirmDialog'),
    confirmTitle: $('#confirmTitle'),
    confirmMessage: $('#confirmMessage'),
    confirmOk: $('#confirmOk'),
    confirmCancel: $('#confirmCancel'),
    toasts: $('#toasts'),
    confetti: $('#confetti'),
    importFile: $('#importFile'),
    installBtn: $('#installBtn'),
    installHint: $('#installHint'),
  };

  /* ──────────────────────────── 도우미 ──────────────────────────── */
  const uid = () =>
    (crypto.randomUUID && crypto.randomUUID()) || 'i' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

  const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
  const num = (n) => Math.round(Number(n) || 0);
  const won = (n) => num(n).toLocaleString('ko-KR') + '원';

  // 실질 비용 = 구매가 + 관리비 − 예상 중고 판매가 (0원 미만은 0)
  const netCostOf = (item) => {
    const gross = num(item.price) + Math.max(0, num(item.care));
    const resale = clamp(num(item.resale), 0, gross);
    return Math.max(0, gross - resale);
  };
  // 목표 횟수: 목표 회당 금액이 있으면 ceil(실질 비용 ÷ 목표 회당 금액), 없으면 저장된 목표 횟수
  const goalOf = (item) => {
    if (num(item.targetAmount) > 0) {
      const nc = netCostOf(item);
      return clamp(Math.max(1, Math.ceil(nc / num(item.targetAmount))), 1, 99999);
    }
    return item.target;
  };
  const perUse = (item) => (item.uses.length ? netCostOf(item) / item.uses.length : netCostOf(item));
  const achievedPct = (item) => clamp((item.uses.length / goalOf(item)) * 100, 0, 100);
  const remaining = (item) => Math.max(0, goalOf(item) - item.uses.length);
  const isDone = (item) => item.uses.length >= goalOf(item);

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function localDateKey(d) {
    const dt = new Date(d);
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
  }

  function todayInputValue() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function prettyDate(iso) {
    if (!iso) return '';
    const d = new Date(iso.length <= 10 ? iso + 'T00:00:00' : iso);
    if (Number.isNaN(d.getTime())) return '';
    return `${d.getFullYear()}. ${d.getMonth() + 1}. ${d.getDate()}.`;
  }

  function shortDate(iso) {
    const d = new Date(iso.length <= 10 ? iso + 'T00:00:00' : iso);
    if (Number.isNaN(d.getTime())) return '';
    return `${d.getMonth() + 1}월 ${d.getDate()}일`;
  }

  const reduceMotion = () =>
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ──────────────────────────── 저장 ──────────────────────────── */
  function sanitizeItems(list) {
    if (!Array.isArray(list)) return [];
    return list.map(raw => {
      if (!raw || typeof raw !== 'object') return null;
      const name = String(raw.name || '').trim().slice(0, 40);
      const price = Math.round(Number(raw.price));
      const targetAmount = Math.max(0, Math.round(Number(raw.targetAmount) || 0));
      const resale = Math.max(0, Math.round(Number(raw.resale) || 0));
      const care = Math.max(0, Math.round(Number(raw.care) || 0));
      let target = Math.round(Number(raw.target));
      if (targetAmount > 0 && (!Number.isFinite(target) || target < 1)) target = 1;
      if (!name || !Number.isFinite(price) || price <= 0 || !Number.isFinite(target) || target < 1) return null;
      const cat = CAT_MAP.has(raw.category) ? raw.category : 'etc';
      let uses = Array.isArray(raw.uses) ? raw.uses : [];
      uses = uses
        .map(u => (typeof u === 'string' ? u : u && u.at))
        .filter(u => u && !Number.isNaN(new Date(u).getTime()))
        .map(u => new Date(u).toISOString())
        .sort();
      return {
        id: typeof raw.id === 'string' && raw.id ? raw.id : uid(),
        name,
        category: cat,
        price: Math.min(price, 999999999),
        target: Math.min(target, 99999),
        targetAmount: Math.min(targetAmount, 99999999),
        resale: Math.min(resale, 999999999),
        care: Math.min(care, 999999999),
        purchaseDate: typeof raw.purchaseDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.purchaseDate)
          ? raw.purchaseDate : todayInputValue(),
        memo: String(raw.memo || '').slice(0, 120),
        uses,
        createdAt: raw.createdAt && !Number.isNaN(new Date(raw.createdAt).getTime())
          ? new Date(raw.createdAt).toISOString() : new Date().toISOString(),
        completedAt: raw.completedAt && !Number.isNaN(new Date(raw.completedAt).getTime())
          ? new Date(raw.completedAt).toISOString() : null,
      };
    }).filter(Boolean).slice(0, 500);
  }

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        app: 'bonjeon', version: APP_VERSION, savedAt: new Date().toISOString(), items: state.items,
      }));
      return true;
    } catch (err) {
      toast('저장하지 못했어요', { sub: '브라우저 저장 공간이 가득 찼을 수 있어요.', icon: '⚠️' });
      return false;
    }
  }

  function load() {
    let raw = null;
    try { raw = localStorage.getItem(STORAGE_KEY); } catch (e) { raw = null; }
    if (raw === null) {
      state.items = buildSamples();
      save();
      return;
    }
    try {
      const data = JSON.parse(raw);
      const list = Array.isArray(data) ? data : (data && data.items);
      state.items = sanitizeItems(list);
      // 저장된 목록은 있는데 형식이 깨져 하나도 못 읽은 경우에만 샘플로 복구
      if (Array.isArray(list) && list.length && !state.items.length) {
        state.items = buildSamples();
        save();
      }
    } catch (e) {
      state.items = buildSamples();
      save();
    }
  }

  /* ──────────────────────────── 샘플 데이터 ──────────────────────────── */
  function spreadUses(count, purchaseDate, nowTs) {
    const start = new Date(purchaseDate + 'T09:00:00').getTime();
    const end = nowTs - 2 * 3600 * 1000;
    const span = Math.max(end - start, 86400000);
    const list = [];
    for (let i = 0; i < count; i++) {
      const base = start + span * ((i + 0.6) / count);
      const jitter = (Math.random() - 0.5) * (span / count) * 0.7;
      list.push(new Date(clamp(base + jitter, start + 60000, end)).toISOString());
    }
    return list.sort();
  }

  function daysAgo(n) {
    const d = new Date();
    d.setDate(d.getDate() - n);
    return d;
  }

  function buildSamples() {
    const now = Date.now();
    const hpDate = isoDay(daysAgo(330));
    const coffeeDate = isoDay(daysAgo(200));
    const shoeDate = isoDay(daysAgo(60));
    const hpCreated = daysAgo(330).toISOString();
    const coffeeCreated = daysAgo(200).toISOString();
    const shoeCreated = daysAgo(60).toISOString();

    return sanitizeItems([
      {
        id: 'sample-headphone', name: '무선 헤드폰', category: 'electronics', price: 300000,
        target: 150, purchaseDate: hpDate, memo: '출퇴근길 노이즈 캔슬링 필수템',
        uses: spreadUses(144, hpDate, now), createdAt: hpCreated, completedAt: null,
      },
      {
        id: 'sample-coffee', name: '캡슐 커피머신', category: 'home', price: 220000,
        target: 365, purchaseDate: coffeeDate, memo: '재택할 때 하루 두 잔',
        uses: spreadUses(180, coffeeDate, now), createdAt: coffeeCreated, completedAt: null,
      },
      {
        id: 'sample-shoes', name: '러닝화', category: 'sports', price: 169000,
        target: 100, purchaseDate: shoeDate, memo: '주 3회 5km',
        uses: spreadUses(41, shoeDate, now), createdAt: shoeCreated, completedAt: null,
      },
    ]);
  }

  function isoDay(date) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  }

  /* ──────────────────────────── 계산 ──────────────────────────── */
  function summary() {
    const items = state.items;
    const totalSpent = items.reduce((s, i) => s + i.price, 0);
    const totalUses = items.reduce((s, i) => s + i.uses.length, 0);
    const done = items.filter(isDone).length;
    const avg = items.length
      ? items.reduce((s, i) => s + Math.min(1, i.uses.length / goalOf(i)), 0) / items.length * 100
      : 0;
    return { count: items.length, totalSpent, totalUses, done, avg };
  }

  function gradeOf(done) {
    let idx = 0;
    for (let i = 0; i < GRADES.length; i++) if (done >= GRADES[i].min) idx = i;
    const g = GRADES[idx];
    const pct = g.next == null ? 100 : ((done - g.min) / (g.next - g.min)) * 100;
    return { ...g, level: idx + 1, pct: clamp(pct, 0, 100), remain: g.next == null ? 0 : g.next - done };
  }

  function sortItems(list) {
    const arr = list.slice();
    const cost = (i) => perUse(i);
    switch (state.sort) {
      case 'cost':
        return arr.sort((a, b) => cost(b) - cost(a));
      case 'recent':
        return arr.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      case 'idle': {
        const lastUse = (i) => i.uses.length ? new Date(i.uses[i.uses.length - 1]).getTime() : 0;
        return arr.sort((a, b) => lastUse(a) - lastUse(b) || new Date(a.createdAt) - new Date(b.createdAt));
      }
      case 'done':
        return arr.sort((a, b) =>
          (isDone(b) ? 1 : 0) - (isDone(a) ? 1 : 0) ||
          new Date(b.completedAt || 0) - new Date(a.completedAt || 0) ||
          cost(b) - cost(a));
      case 'imminent':
      default:
        return arr.sort((a, b) => {
          const ad = isDone(a), bd = isDone(b);
          if (ad !== bd) return ad ? 1 : -1;
          if (ad && bd) return new Date(b.completedAt || 0) - new Date(a.completedAt || 0);
          return remaining(a) - remaining(b) || cost(b) - cost(a);
        });
    }
  }

  function visibleItems() {
    const filtered = state.filter === 'all'
      ? state.items
      : state.items.filter(i => i.category === state.filter);
    return sortItems(filtered);
  }

  /* ──────────────────────────── 렌더: 히어로 ──────────────────────────── */
  function renderHero() {
    const s = summary();
    const g = gradeOf(s.done);

    $('#statItems').textContent = `${s.count}개`;
    $('#statSpent').textContent = won(s.totalSpent);
    $('#statUses').textContent = `${s.totalUses.toLocaleString('ko-KR')}회`;
    const doneEl = $('#statDone');
    doneEl.textContent = `${s.done}건`;
    doneEl.classList.toggle('is-done', s.done > 0);

    $('#gradeChip').textContent = g.name;
    $('#gradeName').textContent = `${g.name} · Lv.${g.level}`;
    $('#gradeNext').textContent = g.next == null
      ? '최고 등급이에요'
      : s.count === 0
        ? `본전 ${g.remain}건이면 ${g.nextName}`
        : `본전 ${g.remain}건 더 하면 ${g.nextName}`;
    $('#gradeBar').style.width = `${g.pct}%`;

    const pct = Math.round(s.avg);
    $('#ringValue').textContent = `${pct}%`;
    const C = 2 * Math.PI * 48;
    $('#ringArc').style.strokeDashoffset = String(C * (1 - s.avg / 100));
    $('.hero-ring').setAttribute('aria-label', `전체 물건 평균 본전 달성률 ${pct}퍼센트`);
  }

  /* ──────────────────────────── 렌더: 필터 칩 ──────────────────────────── */
  function renderChips() {
    const counts = new Map();
    state.items.forEach(i => counts.set(i.category, (counts.get(i.category) || 0) + 1));
    const chips = [{ id: 'all', label: '전체', icon: '', count: state.items.length }]
      .concat(CATEGORIES.map(c => ({ ...c, count: counts.get(c.id) || 0 })));

    el.chips.innerHTML = chips.map(c => `
      <button class="chip" role="tab" type="button" data-cat="${c.id}"
              aria-selected="${state.filter === c.id}">
        ${c.icon ? `<span aria-hidden="true">${c.icon}</span>` : ''}${esc(c.label)}
        <span class="chip-count">${c.count}</span>
      </button>`).join('');
  }

  /* ──────────────────────────── 렌더: 카드 ──────────────────────────── */
  function cardHTML(item) {
    const cat = CAT_MAP.get(item.category) || CAT_MAP.get('etc');
    const uses = item.uses.length;
    const done = isDone(item);
    const pct = achievedPct(item);
    const rem = remaining(item);
    const cost = perUse(item);
    const goal = goalOf(item);
    const nc = netCostOf(item);

    let hint;
    if (done) hint = '본전 달성! 앞으로 쓰는 만큼이 이득이에요';
    else if (uses === 0) hint = '아직 사용 기록이 없어요 · 첫 +1을 눌러 보세요';
    else hint = `본전까지 ${rem}회 남았어요`;

    return `
      <article class="card${done ? ' is-done' : ''}" data-id="${esc(item.id)}">
        <button class="card-head" type="button" data-act="detail" aria-label="${esc(item.name)} 상세 보기">
          <span class="card-top">
            <span class="cat-badge cat-${cat.id}"><span aria-hidden="true">${cat.icon}</span>${esc(cat.label)}</span>
            ${done ? `<span class="badge-done" data-done-badge><span aria-hidden="true">✓</span> 본전 달성</span>` : ''}
          </span>
          <span class="card-name">${esc(item.name)}</span>
          <span class="card-sub">${won(nc)}${nc !== item.price ? ' 실질' : ''} · 목표 ${goal.toLocaleString('ko-KR')}회${item.targetAmount > 0 ? ` · 회당 ${won(item.targetAmount)} 목표` : ''}</span>
        </button>

        <div class="card-metric">
          <span class="metric-label">1회당</span>
          <strong class="metric-value" data-cost>${won(cost)}</strong>
          <span class="delta-float" data-delta aria-hidden="true" hidden></span>
        </div>

        <div class="bar" role="progressbar" aria-label="${esc(item.name)} 본전 달성률"
             aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(pct)}">
          <span data-bar style="width:${pct}%"></span>
        </div>
        <div class="progress-meta">
          <span>${uses.toLocaleString('ko-KR')} / ${goal.toLocaleString('ko-KR')}회</span>
          <b data-pct>${Math.round(pct)}%</b>
        </div>
        <p class="card-hint" data-hint><span class="dot" aria-hidden="true"></span>${hint}</p>

        <div class="card-actions">
          <button class="minus-btn" type="button" data-act="minus"
                  aria-label="${esc(item.name)} 사용 1회 되돌리기" ${uses === 0 ? 'disabled' : ''}>−</button>
          <button class="use-btn" type="button" data-act="plus">
            <span class="plus-anim" aria-hidden="true"></span>
            오늘도 썼다 <b>+1</b>
          </button>
          <button class="link-btn" type="button" data-act="detail">상세</button>
        </div>
      </article>`;
  }

  function renderList() {
    const items = visibleItems();
    const total = state.items.length;

    if (!items.length) {
      el.grid.innerHTML = '';
      el.empty.hidden = false;
      el.addCard.hidden = state.filter !== 'all' || total === 0;
      const filteredEmpty = total > 0;
      $('.empty h2', el.empty).textContent = filteredEmpty ? '이 카테고리에는 물건이 없어요' : '아직 등록한 물건이 없어요';
      $('.empty-desc', el.empty).innerHTML = filteredEmpty
        ? '다른 카테고리를 골라 보거나<br />새 물건을 추가해 보세요.'
        : '산 물건과 목표 사용 횟수를 넣으면<br />1회당 비용이 얼마인지 바로 계산해 드려요.';
      $('#emptyAdd').textContent = filteredEmpty ? '물건 추가하기' : '첫 물건 추가하기';
      $('#emptySeed').hidden = filteredEmpty;
      el.resultMeta.textContent = filteredEmpty ? `${CAT_MAP.get(state.filter).label} 0개` : '등록된 물건 0개';
      return;
    }

    el.empty.hidden = true;
    el.addCard.hidden = false;
    el.grid.innerHTML = items.map(cardHTML).join('');

    const doneCount = items.filter(isDone).length;
    const base = state.filter === 'all' ? '전체' : CAT_MAP.get(state.filter).label;
    el.resultMeta.textContent = `${base} ${items.length}개${doneCount ? ` · 본전 ${doneCount}개 달성` : ''}`;
  }

  function renderAll() {
    renderHero();
    renderChips();
    renderList();
  }

  /* ──────────────────────────── 카드 갱신 (+1 / −1) ──────────────────────────── */
  function refreshCard(item, diff) {
    const card = el.grid.querySelector(`.card[data-id="${CSS.escape(item.id)}"]`);
    if (!card) return;

    const done = isDone(item);
    const pct = achievedPct(item);
    const uses = item.uses.length;
    const costEl = $('[data-cost]', card);

    if (costEl) {
      const to = perUse(item);
      const fmt = (v) => won(v);
      if (diff && !reduceMotion() && diff.beforeCost !== to) {
        animateNumber(costEl, diff.beforeCost, to, 520, fmt);
      } else {
        costEl.textContent = fmt(to);
      }
      costEl.classList.remove('bump');
      void costEl.offsetWidth;
      costEl.classList.add('bump');
    }

    if (diff && diff.delta) {
      const d = $('[data-delta]', card);
      if (d) {
        d.hidden = false;
        const up = diff.delta.startsWith('+');
        d.textContent = diff.delta;
        d.style.color = up ? 'var(--danger)' : 'var(--ok)';
        d.style.background = up ? 'var(--danger-soft)' : 'var(--ok-soft)';
        d.classList.remove('delta-float');
        void d.offsetWidth;
        d.classList.add('delta-float');
        d.addEventListener('animationend', () => { d.hidden = true; }, { once: true });
      }
    }

    const bar = $('[data-bar]', card);
    if (bar) bar.style.width = `${pct}%`;
    const barWrap = $('.bar', card);
    if (barWrap) barWrap.setAttribute('aria-valuenow', String(Math.round(pct)));

    const meta = $('.progress-meta', card);
    if (meta) {
      meta.innerHTML = `<span>${uses.toLocaleString('ko-KR')} / ${goalOf(item).toLocaleString('ko-KR')}회</span><b data-pct>${Math.round(pct)}%</b>`;
    }

    const hint = $('[data-hint]', card);
    if (hint) {
      hint.innerHTML = `<span class="dot" aria-hidden="true"></span>${
        done ? '본전 달성! 앞으로 쓰는 만큼이 이득이에요'
        : uses === 0 ? '아직 사용 기록이 없어요 · 첫 +1을 눌러 보세요'
        : `본전까지 ${remaining(item)}회 남았어요`}`;
    }

    const minus = $('[data-act="minus"]', card);
    if (minus) minus.disabled = uses === 0;

    card.classList.toggle('is-done', done);

    const top = $('.card-top', card);
    const badge = $('[data-done-badge]', card);
    if (done && !badge && top) {
      top.insertAdjacentHTML('beforeend', '<span class="badge-done" data-done-badge><span aria-hidden="true">✓</span> 본전 달성</span>');
    } else if (!done && badge) {
      badge.remove();
    }
  }

  function animateNumber(node, from, to, duration, fmt) {
    const start = performance.now();
    const step = (t) => {
      const p = Math.min(1, (t - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      node.textContent = fmt(from + (to - from) * eased);
      if (p < 1) requestAnimationFrame(step);
      else node.textContent = fmt(to);
    };
    requestAnimationFrame(step);
  }

  /* ──────────────────────────── +1 / −1 ──────────────────────────── */
  function getItem(id) {
    return state.items.find(i => i.id === id) || null;
  }

  function addUse(id, sourceEl) {
    const item = getItem(id);
    if (!item) return;

    const beforeUses = item.uses.length;
    const beforeCost = perUse(item);
    const wasDone = isDone(item);

    item.uses.push(new Date().toISOString());
    const afterUses = item.uses.length;
    const afterCost = perUse(item);
    const nowDone = isDone(item);

    if (nowDone && !item.completedAt) item.completedAt = new Date().toISOString();
    save();

    if (sourceEl) {
      sourceEl.classList.remove('pulse');
      void sourceEl.offsetWidth;
      sourceEl.classList.add('pulse');
    }
    if (navigator.vibrate && !reduceMotion()) {
      try { navigator.vibrate(12); } catch (e) { /* ignore */ }
    }

    const drop = Math.round(beforeCost - afterCost);
    const diff = {
      beforeCost,
      delta: drop >= 1 ? `−${won(drop)}` : null,
    };
    refreshCard(item, diff);
    renderHero();
    if (state.detailId === id && !el.detailSheet.hidden) renderDetail(item, { keepScroll: true });

    if (nowDone && !wasDone) {
      const card = el.grid.querySelector(`.card[data-id="${CSS.escape(id)}"]`);
      if (card) card.classList.add('celebrate');
      const rect = (sourceEl || card || el.confetti).getBoundingClientRect();
      confettiBurst(rect.left + rect.width / 2, rect.top + rect.height / 2);
      toast('본전 달성!', {
        sub: `${item.name} · ${goalOf(item).toLocaleString('ko-KR')}회 사용 완료`,
        icon: '🎉', gold: true, duration: 4600,
      });
    } else {
      toast(`${item.name} ${afterUses.toLocaleString('ko-KR')}회째`, {
        sub: `1회당 ${won(afterCost)}${item.uses.length > 0 ? ` · 본전까지 ${remaining(item)}회` : ''}`,
        icon: '✓', duration: 2200,
      });
    }
  }

  function removeUse(id) {
    const item = getItem(id);
    if (!item || !item.uses.length) return;

    const beforeCost = perUse(item);
    item.uses.pop();
    if (isDone(item) === false) item.completedAt = null;
    const afterCost = perUse(item);
    save();

    refreshCard(item, {
      beforeCost,
      delta: afterCost > beforeCost ? `+${won(afterCost - beforeCost)}` : null,
    });
    renderHero();
    if (state.detailId === id && !el.detailSheet.hidden) renderDetail(item, { keepScroll: true });

    toast('1회 사용을 되돌렸어요', {
      sub: `이제 ${item.uses.length.toLocaleString('ko-KR')}회 · 1회당 ${won(afterCost)}`,
      icon: '↩️', duration: 2200,
    });
  }

  /* ──────────────────────────── 상세 ──────────────────────────── */
  function groupLog(item) {
    const map = new Map();
    item.uses.forEach((iso, idx) => {
      const key = localDateKey(iso);
      const cur = map.get(key) || { key, count: 0, lastIndex: idx };
      cur.count += 1;
      cur.lastIndex = idx;
      map.set(key, cur);
    });
    return Array.from(map.values())
      .map(g => ({
        ...g,
        cost: item.price / (g.lastIndex + 1),
        date: new Date(g.key + 'T12:00:00'),
      }))
      .sort((a, b) => b.key.localeCompare(a.key));
  }

  function chartHTML(item) {
    const uses = item.uses.length;
    const goal = goalOf(item);
    const maxN = Math.max(goal, uses, 2);
    const price = netCostOf(item);
    const W = 320, H = 118, padL = 8, padR = 8, padT = 12, padB = 10;
    const lnMax = Math.log(maxN);
    const xOf = (n) => padL + ((W - padL - padR) * (lnMax === 0 ? 0 : Math.log(n) / lnMax));
    const yOf = (n) => {
      // 1회당 비용(price/n)이라 로그 눈금에서 두 점 사이를 고르게 나눈 곡선이 돼요
      const t = Math.log(n) / Math.log(maxN); // 0 at first use → 1 at max
      return padT + (H - padT - padB) * clamp(t, 0, 1);
    };

    const pts = [];
    const steps = 64;
    for (let i = 0; i <= steps; i++) {
      const n = 1 + (maxN - 1) * (i / steps);
      pts.push([xOf(n), yOf(n)]);
    }
    const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
    const area = `${line} L${xOf(maxN).toFixed(1)},${H - padB} L${xOf(1).toFixed(1)},${H - padB} Z`;

    const curN = Math.max(1, uses);
    const cx = xOf(curN), cy = yOf(curN);
    const tx = xOf(goal), ty = yOf(goal);

    return `
      <div class="chart-wrap">
        <svg viewBox="0 0 ${W} ${H}" role="img"
             aria-label="${uses
               ? `사용 ${uses.toLocaleString('ko-KR')}회 기준, 1회당 비용이 ${won(price)}에서 ${won(perUse(item))}까지 줄어드는 그래프`
               : `목표 ${goal.toLocaleString('ko-KR')}회까지 1회당 비용이 ${won(price)}에서 ${won(price / goal)}으로 줄어드는 그래프`}">
          <defs>
            <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#3182f6" stop-opacity=".22" />
              <stop offset="100%" stop-color="#3182f6" stop-opacity="0" />
            </linearGradient>
          </defs>
          <line x1="${padL}" y1="${H - padB}" x2="${W - padR}" y2="${H - padB}" stroke="#e1e6ec" stroke-width="1" />
          <path d="${area}" fill="url(#areaGrad)" />
          <path d="${line}" fill="none" stroke="#3182f6" stroke-width="2.4" stroke-linecap="round" />
          ${uses ? `
            <line x1="${tx.toFixed(1)}" y1="${padT}" x2="${tx.toFixed(1)}" y2="${H - padB}" stroke="#f5a623" stroke-width="1.2" stroke-dasharray="3 3" />
            <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="5.5" fill="#fff" stroke="#f5a623" stroke-width="2.6" />
          ` : ''}
          <circle cx="${xOf(1).toFixed(1)}" cy="${yOf(1).toFixed(1)}" r="3.2" fill="#3182f6" />
        </svg>
        <div class="chart-legend">
          <span><i style="background:#3182f6"></i>사용할수록 1회당 비용</span>
          ${uses
            ? `<span><i style="background:#f5a623"></i>지금 ${uses.toLocaleString('ko-KR')}회 · ${won(perUse(item))}</span>`
            : `<span><i style="background:#f5a623"></i>목표 ${goal.toLocaleString('ko-KR')}회면 ${won(price / goal)}</span>`}
        </div>
      </div>`;
  }

  function costChipsHTML(item) {
    const price = netCostOf(item);
    const goal = goalOf(item);
    const uses = item.uses.length;
    let chips;
    if (uses === 0) {
      chips = [1, 10].filter(n => n < goal).map(n =>
        `<span class="cost-chip">${n}회 <b>${won(price / n)}</b></span>`);
      chips.push(`<span class="cost-chip now">목표 ${goal.toLocaleString('ko-KR')}회 <b>${won(price / goal)}</b></span>`);
    } else {
      chips = [1, 10, 50, 100].filter(n => n < uses).map(n =>
        `<span class="cost-chip">${n}회 <b>${won(price / n)}</b></span>`);
      chips.push(`<span class="cost-chip now">지금 ${uses.toLocaleString('ko-KR')}회 <b>${won(perUse(item))}</b></span>`);
    }
    return `<div class="cost-chips">${chips.join('')}</div>`;
  }

  function renderDetail(item, opts = {}) {
    const cat = CAT_MAP.get(item.category) || CAT_MAP.get('etc');
    const uses = item.uses.length;
    const pct = achievedPct(item);
    const done = isDone(item);
    const cost = perUse(item);
    const goal = goalOf(item);
    const nc = netCostOf(item);
    const heldDays = item.purchaseDate ? Math.max(1, Math.floor((Date.now() - new Date(item.purchaseDate + 'T00:00:00').getTime()) / 86400000) + 1) : 0;
    const daily = heldDays ? nc / heldDays : 0;
    const log = groupLog(item);
    const shownLog = log.slice(0, logLimit);
    const moreLog = log.length - shownLog.length;
    const bodyScroll = el.detailBody.scrollTop;

    el.detailTitle.textContent = item.name;
    el.detailCategory.innerHTML = `<span aria-hidden="true">${cat.icon}</span> ${esc(cat.label)}`;

    const C = 2 * Math.PI * 32;
    const ringOffset = C * (1 - pct / 100);

    el.detailBody.innerHTML = `
      <div class="detail-hero">
        <div>
          <span class="dh-label">지금 1회당 비용</span>
          <strong class="dh-value">${won(cost)}</strong>
          <span class="dh-down${uses ? '' : ' muted'}">${uses ? `${nc !== item.price ? '실질 비용' : '구매가'} 대비 ${(100 - (cost / Math.max(1, nc)) * 100).toFixed(1)}% 절감` : '아직 사용 기록이 없어요'}</span>
        </div>
        <div class="dh-ring" role="img" aria-label="본전 달성률 ${Math.round(pct)}퍼센트">
          <svg viewBox="0 0 74 74" width="74" height="74" aria-hidden="true">
            <circle cx="37" cy="37" r="32" fill="none" stroke="#e5e8eb" stroke-width="7" />
            <circle cx="37" cy="37" r="32" fill="none" stroke="${done ? '#f5a623' : '#3182f6'}" stroke-width="7"
                    stroke-linecap="round" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${ringOffset.toFixed(1)}" />
          </svg>
          <strong aria-hidden="true">${Math.round(pct)}%</strong>
        </div>
      </div>

      <dl class="detail-stats">
        <div><dt>구매가</dt><dd>${won(item.price)}</dd></div>
        <div><dt>사용 횟수</dt><dd>${uses.toLocaleString('ko-KR')}회</dd></div>
        <div><dt>목표 횟수</dt><dd>${goal.toLocaleString('ko-KR')}회</dd></div>
        <div><dt>${done ? '본전 이후 추가' : '본전까지'}</dt><dd>${done ? `${(uses - goal).toLocaleString('ko-KR')}회` : `${remaining(item).toLocaleString('ko-KR')}회`}</dd></div>
      </dl>

      ${(item.resale > 0 || item.care > 0 || item.targetAmount > 0) ? `
      <div class="net-box">
        <h3>실질 비용 <span>중고 판매·관리비 반영</span></h3>
        <div class="net-line"><span>구매가</span><b>${won(item.price)}</b></div>
        ${item.care > 0 ? `<div class="net-line"><span>관리비·수리비</span><b>+${won(item.care)}</b></div>` : ''}
        ${item.resale > 0 ? `<div class="net-line"><span>예상 중고 판매가</span><b>−${won(item.resale)}</b></div>` : ''}
        <div class="net-line total"><span>실질 비용</span><b>${won(nc)}</b></div>
        ${heldDays ? `<div class="net-line"><span>보유 ${heldDays.toLocaleString('ko-KR')}일 · 하루 평균</span><b>${won(daily)}/일</b></div>` : ''}
        ${item.targetAmount > 0 ? `<div class="net-line"><span>목표 회당 ${won(item.targetAmount)} → 목표</span><b>${goal.toLocaleString('ko-KR')}회</b></div>` : ''}
      </div>` : ''}

      <div class="detail-progress">
        <div class="bar" role="progressbar" aria-label="본전 달성률" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(pct)}">
          <span style="width:${pct}%; background:${done ? 'linear-gradient(90deg,#ffd166,#f5a623)' : ''}"></span>
        </div>
        <div class="progress-meta">
          <span>${uses.toLocaleString('ko-KR')} / ${goal.toLocaleString('ko-KR')}회</span>
          <b style="${done ? 'color:#b26b00' : ''}">${Math.round(pct)}%</b>
        </div>
      </div>

      <div class="detail-actions">
        <button class="minus-btn" type="button" data-act="minus" aria-label="사용 1회 되돌리기" ${uses === 0 ? 'disabled' : ''}>−</button>
        <button class="use-btn" type="button" data-act="plus">
          <span class="plus-anim" aria-hidden="true"></span>오늘도 썼다 <b>+1</b>
        </button>
        <button class="ghost-btn" type="button" data-act="share" aria-label="본전 현황 공유하기" style="width:54px;padding:0;font-size:17px">↗</button>
      </div>

      ${item.memo ? `<p class="memo-box">📝 ${esc(item.memo)}</p>` : ''}

      <section class="detail-section" aria-labelledby="chartTitle">
        <h3 id="chartTitle">1회당 비용 변화 <span>${uses ? `${won(nc)} → ${won(cost)}` : `목표 ${goal.toLocaleString('ko-KR')}회까지`}</span></h3>
        ${chartHTML(item)}
        ${costChipsHTML(item)}
      </section>

      <section class="detail-section" aria-labelledby="logTitle">
        <h3 id="logTitle">사용 이력 <span>${log.length ? `${log.length}일 · ${uses}회` : '기록 없음'}</span></h3>
        ${log.length ? `
          <ul class="log">
            ${shownLog.map(g => `
              <li>
                <span class="log-date">${g.date.getMonth() + 1}월 ${g.date.getDate()}일 <small>${WEEKDAYS[g.date.getDay()]}</small></span>
                <span class="log-right">
                  <span class="log-count">${g.count}회</span>
                  <span class="log-cost">1회당 ${won(g.cost)}</span>
                </span>
              </li>`).join('')}
          </ul>
          ${moreLog ? `<button class="ghost-btn wide more-log" type="button" data-act="more-log">이전 기록 ${moreLog}일 더 보기</button>` : ''}` : `
          <div class="log">
            <div class="log-empty"><strong>아직 사용 기록이 없어요</strong>위의 “오늘도 썼다”를 누르면 오늘 날짜로 쌓여요.</div>
          </div>`}
      </section>

      <div class="detail-foot">
        <button class="ghost-btn" type="button" data-act="edit">수정</button>
        <button class="danger-btn" type="button" data-act="delete">삭제</button>
      </div>
      <p class="meta-line">${item.purchaseDate ? `${prettyDate(item.purchaseDate)} 구매 · ` : ''}1회당 비용은 (구매가${item.care > 0 ? ' + 관리비' : ''}${item.resale > 0 ? ' − 예상 판매가' : ''}) ÷ 사용 횟수로 계산해요</p>
    `;

    if (opts.keepScroll) el.detailBody.scrollTop = bodyScroll;
    else el.detailBody.scrollTop = 0;
  }

  function openDetail(id) {
    const item = getItem(id);
    if (!item) return;
    state.detailId = id;
    logLimit = 30;
    renderDetail(item);
    openSheet(el.detailSheet, { focus: true });
  }

  function closeDetail() {
    state.detailId = null;
    closeSheet(el.detailSheet);
  }

  /* ──────────────────────────── 공유 ──────────────────────────── */
  async function shareItem(item) {
    const uses = item.uses.length;
    const pct = Math.round(achievedPct(item));
    const done = isDone(item);
    const lines = [
      '🪙 본전뽑기',
      `${item.name} · ${won(item.price)}`,
      `${uses.toLocaleString('ko-KR')}회 사용 · 1회당 ${won(perUse(item))}`,
      done
        ? `본전 달성! 목표 ${goalOf(item).toLocaleString('ko-KR')}회를 넘겼어요 (${pct}%)`
        : `본전까지 ${remaining(item)}회 남았어요 (${pct}%)`,
      SHARE_URL,
    ];
    const text = lines.join('\n');

    if (navigator.share) {
      try {
        await navigator.share({ title: '본전뽑기', text, url: SHARE_URL });
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }
    const ok = await copyText(text);
    toast(ok ? '공유 문구를 복사했어요' : '공유할 수 없어요', {
      sub: ok ? '카카오톡·메시지에 붙여넣기 해 보세요.' : '브라우저가 클립보드를 막았어요.',
      icon: ok ? '📋' : '⚠️',
    });
  }

  async function copyText(text) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (e) { /* fall through */ }
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-1000px';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch (e) {
      return false;
    }
  }

  /* ──────────────────────────── 폼 ──────────────────────────── */
  function buildFormOptions() {
    el.catOptions.innerHTML = CATEGORIES.map(c => `
      <button class="cat-option" type="button" role="radio" aria-checked="${formCategory === c.id}" data-cat="${c.id}">
        <span aria-hidden="true">${c.icon}</span>${esc(c.label)}
      </button>`).join('');

    el.targetPresets.innerHTML = TARGET_PRESETS.map(p => `
      <button class="preset-btn" type="button" data-preset="${p.value}" aria-pressed="false">${esc(p.label)}</button>`).join('');
  }

  function setFormCategory(id) {
    formCategory = CAT_MAP.has(id) ? id : 'etc';
    $$('.cat-option', el.catOptions).forEach(b => {
      b.setAttribute('aria-checked', String(b.dataset.cat === formCategory));
    });
  }

  function clearErrors() {
    ['errName', 'errPrice', 'errTarget'].forEach(id => { const n = document.getElementById(id); if (n) n.hidden = true; });
    el.formError.hidden = true;
    [el.fName, el.fPrice, el.fTarget].forEach(i => i.removeAttribute('aria-invalid'));
  }

  function clearFieldError(field) {
    const map = { name: 'errName', price: 'errPrice', target: 'errTarget' };
    const node = document.getElementById(map[field]);
    if (node) node.hidden = true;
    const input = field === 'name' ? el.fName : field === 'price' ? el.fPrice : el.fTarget;
    input.removeAttribute('aria-invalid');
    el.formError.hidden = true;
  }

  function showError(field, msg) {
    const map = { name: 'errName', price: 'errPrice', target: 'errTarget' };
    const node = document.getElementById(map[field]);
    if (node) { node.textContent = msg; node.hidden = false; }
    const input = field === 'name' ? el.fName : field === 'price' ? el.fPrice : el.fTarget;
    input.setAttribute('aria-invalid', 'true');
    input.focus({ preventScroll: false });
  }

  function openForm(id) {
    state.editingId = id || null;
    const item = id ? getItem(id) : null;
    clearErrors();
    el.form.reset();

    if (item) {
      el.formTitle.textContent = '물건 수정';
      el.formSubmit.textContent = '수정 완료';
      el.fName.value = item.name;
      el.fPrice.value = Number(item.price).toLocaleString('ko-KR');
      el.fTarget.value = item.target;
      el.fTargetAmount.value = item.targetAmount ? Number(item.targetAmount).toLocaleString('ko-KR') : '';
      el.fResale.value = item.resale ? Number(item.resale).toLocaleString('ko-KR') : '';
      el.fCare.value = item.care ? Number(item.care).toLocaleString('ko-KR') : '';
      el.fDate.value = item.purchaseDate || todayInputValue();
      el.fMemo.value = item.memo || '';
      setFormCategory(item.category);
    } else {
      el.formTitle.textContent = '물건 추가';
      el.formSubmit.textContent = '저장하기';
      el.fDate.value = todayInputValue();
      setFormCategory(formCategory);
    }
    el.fDate.max = todayInputValue();
    updatePresetState();
    updateGoalPreview();
    openSheet(el.formSheet, { focus: true });
    setTimeout(() => el.fName.focus({ preventScroll: true }), 320);
  }

  function updatePresetState() {
    const val = Number(el.fTarget.value);
    $$('.preset-btn', el.targetPresets).forEach(b => {
      b.setAttribute('aria-pressed', String(Number(b.dataset.preset) === val));
    });
  }

  function rawDigits(input) { return input && input.value ? Number(input.value.replace(/[^\d]/g, '') || 0) : 0; }

  function updateGoalPreview() {
    if (!el.targetAmountHint) return;
    const price = rawDigits(el.fPrice);
    const care = rawDigits(el.fCare);
    const resale = rawDigits(el.fResale);
    const ta = rawDigits(el.fTargetAmount);
    const gross = price + care;
    const net = Math.max(0, gross - Math.min(resale, gross));
    if (ta > 0 && net > 0) {
      const n = Math.max(1, Math.ceil(net / ta));
      el.targetAmountHint.textContent = `실질 비용 ${won(net)} ÷ ${won(ta)} → 목표 ${n.toLocaleString('ko-KR')}회로 자동 계산돼요.`;
    } else {
      el.targetAmountHint.textContent = '금액으로 목표를 잡으면 “1회당 이 금액 이하”가 되도록 목표 횟수를 자동으로 계산해요. 비우면 위 목표 횟수를 써요.';
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    clearErrors();

    const name = el.fName.value.trim();
    const priceDigits = el.fPrice.value.replace(/[^\d]/g, '');
    const price = priceDigits ? Number(priceDigits) : NaN;
    const targetAmount = rawDigits(el.fTargetAmount);
    const resale = rawDigits(el.fResale);
    const care = rawDigits(el.fCare);
    const targetRaw = Math.round(Number(el.fTarget.value));
    let target = targetRaw;
    if (targetAmount > 0 && Number.isFinite(price) && price > 0) {
      const gross = price + care;
      const net = Math.max(0, gross - Math.min(resale, gross));
      target = Math.max(1, Math.ceil(net / targetAmount));
    }
    const purchaseDate = el.fDate.value || todayInputValue();
    const memo = el.fMemo.value.trim().slice(0, 120);

    let bad = false;
    if (!name) { showError('name', '물건 이름을 입력해 주세요.'); bad = true; }
    else if (name.length > 40) { showError('name', '이름은 40자까지 쓸 수 있어요.'); bad = true; }
    if (!Number.isFinite(price) || price <= 0) { showError('price', '구매가를 숫자로 입력해 주세요.'); bad = true; }
    else if (price > 999999999) { showError('price', '구매가는 9억 9,999만 원까지 넣을 수 있어요.'); bad = true; }
    if (targetAmount > 99999999) { showError('target', '목표 회당 금액은 9,999만 원까지 넣을 수 있어요.'); bad = true; }
    else if (!Number.isFinite(target) || target < 1) { showError('target', '목표 횟수나 목표 회당 금액 중 하나는 넣어 주세요.'); bad = true; }
    else if (target > 99999) { showError('target', '목표 횟수는 99,999회까지 넣을 수 있어요.'); bad = true; }
    if (bad) { el.formError.hidden = true; return; }

    if (purchaseDate > todayInputValue()) {
      el.formError.textContent = '구매일은 오늘까지만 고를 수 있어요.';
      el.formError.hidden = false;
      el.fDate.focus();
      return;
    }

    if (state.editingId) {
      const item = getItem(state.editingId);
      if (!item) return;
      item.name = name;
      item.price = Math.round(price);
      item.target = Math.round(target);
      item.targetAmount = targetAmount;
      item.resale = resale;
      item.care = care;
      item.category = formCategory;
      item.purchaseDate = purchaseDate;
      item.memo = memo;
      if (isDone(item) && !item.completedAt) item.completedAt = new Date().toISOString();
      if (!isDone(item)) item.completedAt = null;
      save();
      renderAll();
      closeSheet(el.formSheet);
      if (state.detailId) renderDetail(item);
      toast('수정했어요', { sub: `${name} · ${won(netCostOf(item))} · 목표 ${goalOf(item)}회`, icon: '✏️' });
    } else {
      const item = {
        id: uid(), name, price: Math.round(price), target: Math.round(target),
        targetAmount, resale, care,
        category: formCategory, purchaseDate, memo, uses: [],
        createdAt: new Date().toISOString(), completedAt: null,
      };
      state.items.unshift(item);
      save();
      if (state.filter !== 'all' && state.filter !== item.category) state.filter = 'all';
      renderAll();
      closeSheet(el.formSheet);
      toast('물건을 추가했어요', { sub: `${name} · 1회당 ${won(netCostOf(item))}부터 시작해요 · 목표 ${goalOf(item)}회`, icon: '🪙' });
      const card = el.grid.querySelector(`.card[data-id="${CSS.escape(item.id)}"]`);
      if (card) card.scrollIntoView({ block: 'nearest', behavior: reduceMotion() ? 'auto' : 'smooth' });
    }
  }

  /* ──────────────────────────── 삭제 / 초기화 ──────────────────────────── */
  function deleteItem(id) {
    const idx = state.items.findIndex(i => i.id === id);
    if (idx < 0) return;
    const item = state.items[idx];

    confirmAction({
      title: `“${item.name}”을 삭제할까요?`,
      message: `사용 기록 ${item.uses.length}건도 함께 지워져요.\n삭제 후 알림에서 되돌릴 수 있어요.`,
      okText: '삭제',
      danger: true,
    }).then(ok => {
      if (!ok) return;
      state.items.splice(idx, 1);
      save();
      if (state.detailId === id) closeDetail();
      renderAll();
      toast('삭제했어요', {
        sub: item.name, icon: '🗑️', duration: 5000,
        action: {
          label: '되돌리기',
          onClick: () => {
            state.items.splice(Math.min(idx, state.items.length), 0, item);
            save();
            renderAll();
            toast('되돌렸어요', { sub: item.name, icon: '↩️' });
          },
        },
      });
    });
  }

  function restoreSamples() {
    confirmAction({
      title: '샘플 3개로 되돌릴까요?',
      message: '지금 등록된 물건과 사용 기록이 모두 사라지고\n무선 헤드폰 · 캡슐 커피머신 · 러닝화 샘플로 바뀝니다.',
      okText: '되돌리기',
      danger: true,
    }).then(ok => {
      if (!ok) return;
      state.items = buildSamples();
      state.filter = 'all';
      save();
      renderAll();
      closeSheet(el.settingsSheet);
      toast('샘플로 되돌렸어요', { sub: '3개 물건 · 바로 +1을 눌러 보세요', icon: '🌱' });
    });
  }

  function resetAll() {
    confirmAction({
      title: '전체 초기화할까요?',
      message: '등록한 물건과 사용 기록이 모두 지워집니다.\n이 작업은 되돌릴 수 없어요. 필요하면 먼저 백업해 주세요.',
      okText: '모두 지우기',
      danger: true,
    }).then(ok => {
      if (!ok) return;
      state.items = [];
      state.filter = 'all';
      save();
      renderAll();
      closeSheet(el.settingsSheet);
      toast('모두 지웠어요', { icon: '🧹', duration: 3000 });
    });
  }

  /* ──────────────────────────── 백업 ──────────────────────────── */
  function exportJSON() {
    const payload = {
      app: 'bonjeon',
      version: APP_VERSION,
      exportedAt: new Date().toISOString(),
      items: state.items,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const d = new Date();
    const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
    a.href = url;
    a.download = `bonjeon-backup-${stamp}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    toast('백업 파일을 내려받았어요', { sub: `물건 ${state.items.length}개 · 사용 기록 포함`, icon: '💾', duration: 3200 });
  }

  function importJSON(file) {
    const reader = new FileReader();
    reader.onerror = () => toast('파일을 읽지 못했어요', { icon: '⚠️' });
    reader.onload = () => {
      let items;
      try {
        const data = JSON.parse(String(reader.result));
        items = sanitizeItems(Array.isArray(data) ? data : (data && data.items));
      } catch (e) {
        toast('불러올 수 없는 파일이에요', { sub: '본전뽑기에서 내보낸 JSON인지 확인해 주세요.', icon: '⚠️' });
        return;
      }
      if (!items.length) {
        toast('불러올 물건이 없어요', { sub: '빈 백업이거나 형식이 달라요.', icon: '⚠️' });
        return;
      }
      confirmAction({
        title: `물건 ${items.length}개를 불러올까요?`,
        message: `지금 등록된 물건 ${state.items.length}개는 이 백업으로 바뀝니다.`,
        okText: '불러오기',
      }).then(ok => {
        if (!ok) return;
        state.items = items;
        state.filter = 'all';
        save();
        renderAll();
        closeSheet(el.settingsSheet);
        toast('백업을 불러왔어요', { sub: `물건 ${items.length}개`, icon: '📥' });
      });
    };
    reader.readAsText(file);
  }

  /* ──────────────────────────── 시트 관리 ──────────────────────────── */
  const openSheets = [];
  const sheetFocus = new Map();

  function focusables(root) {
    return $$('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])', root)
      .filter(n => !n.disabled && n.offsetParent !== null);
  }

  function openSheet(sheet, opts = {}) {
    if (openSheets.includes(sheet)) return;
    sheetFocus.set(sheet, document.activeElement);

    el.backdrop.hidden = false;
    sheet.hidden = false;
    void sheet.offsetHeight;
    requestAnimationFrame(() => {
      el.backdrop.classList.add('open');
      sheet.classList.add('open');
    });
    openSheets.push(sheet);
    document.body.classList.add('lock');

    if (opts.focus !== false) {
      setTimeout(() => {
        const target = sheet.querySelector('[data-autofocus]') || focusables(sheet)[0];
        if (target) target.focus({ preventScroll: true });
      }, 120);
    }
  }

  function closeSheet(sheet) {
    if (!sheet || sheet.hidden) return;
    const idx = openSheets.indexOf(sheet);
    if (idx >= 0) openSheets.splice(idx, 1);
    sheet.classList.remove('open');
    if (!openSheets.length) {
      el.backdrop.classList.remove('open');
      document.body.classList.remove('lock');
      setTimeout(() => {
        if (!openSheets.length) el.backdrop.hidden = true;
      }, 240);
    }
    setTimeout(() => {
      if (!sheet.classList.contains('open')) sheet.hidden = true;
    }, 340);

    const prev = sheetFocus.get(sheet);
    sheetFocus.delete(sheet);
    if (prev && prev.focus && !sheet.contains(prev)) {
      setTimeout(() => { try { prev.focus({ preventScroll: true }); } catch (e) { /* noop */ } }, 60);
    }
  }

  function closeTopSheet() {
    if (!el.confirmDialog.hidden) { resolveConfirm(false); return; }
    const top = openSheets[openSheets.length - 1];
    if (top) {
      if (top === el.detailSheet) state.detailId = null;
      closeSheet(top);
    }
  }

  function trapFocus(e) {
    if (e.key !== 'Tab') return;
    const root = !el.confirmDialog.hidden ? el.confirmDialog : openSheets[openSheets.length - 1];
    if (!root) return;
    const list = focusables(root);
    if (!list.length) return;
    const first = list[0], last = list[list.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  /* ──────────────────────────── 확인 대화상자 ──────────────────────────── */
  let confirmResolver = null;
  let confirmFocus = null;

  function confirmAction(opts = {}) {
    return new Promise(resolve => {
      confirmResolver = resolve;
      confirmFocus = document.activeElement;
      el.confirmTitle.textContent = opts.title || '확인';
      el.confirmMessage.textContent = opts.message || '';
      el.confirmOk.textContent = opts.okText || '확인';
      el.confirmOk.classList.toggle('danger', !!opts.danger);
      el.confirmCancel.hidden = !!opts.onlyOk;
      el.confirmDialog.hidden = false;
      setTimeout(() => el.confirmOk.focus({ preventScroll: true }), 40);
    });
  }

  function resolveConfirm(value) {
    if (el.confirmDialog.hidden) return;
    el.confirmDialog.hidden = true;
    const r = confirmResolver;
    confirmResolver = null;
    if (confirmFocus && confirmFocus.focus) {
      try { confirmFocus.focus({ preventScroll: true }); } catch (e) { /* noop */ }
    }
    if (r) r(value);
  }

  /* ──────────────────────────── 토스트 ──────────────────────────── */
  function toast(title, opts = {}) {
    const node = document.createElement('div');
    node.className = 'toast' + (opts.gold ? ' gold' : '');
    node.innerHTML = `
      ${opts.icon ? `<span class="toast-icon" aria-hidden="true">${opts.icon}</span>` : ''}
      <span class="toast-text">${esc(title)}${opts.sub ? `<small>${esc(opts.sub)}</small>` : ''}</span>
      ${opts.action ? '<button class="toast-action" type="button"></button>' : ''}`;

    if (opts.action) {
      const btn = $('.toast-action', node);
      btn.textContent = opts.action.label;
      btn.addEventListener('click', () => {
        dismiss();
        opts.action.onClick();
      });
    }

    while (el.toasts.children.length >= 3) el.toasts.firstElementChild.remove();
    el.toasts.appendChild(node);

    let removed = false;
    const dismiss = () => {
      if (removed) return;
      removed = true;
      node.classList.add('leaving');
      setTimeout(() => node.remove(), 240);
    };
    setTimeout(dismiss, opts.duration || 2800);
    return dismiss;
  }

  /* ──────────────────────────── 폭죽 ──────────────────────────── */
  let confettiRAF = null;

  function confettiBurst(x, y) {
    if (reduceMotion()) return;
    const canvas = el.confetti;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(window.innerWidth * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);
    canvas.style.width = window.innerWidth + 'px';
    canvas.style.height = window.innerHeight + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const colors = ['#f5a623', '#ffd166', '#3182f6', '#4f9bff', '#0f9d6e', '#ffffff'];
    const parts = [];
    for (let i = 0; i < 90; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 3 + Math.random() * 7;
      parts.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 3,
        size: 4 + Math.random() * 6,
        color: colors[Math.floor(Math.random() * colors.length)],
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 0.35,
        life: 0,
        shape: Math.random() > 0.55 ? 'rect' : 'circle',
      });
    }

    if (confettiRAF) cancelAnimationFrame(confettiRAF);
    const start = performance.now();

    const frame = (t) => {
      const elapsed = t - start;
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      let alive = 0;
      parts.forEach(p => {
        p.vy += 0.16;
        p.vx *= 0.995;
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vr;
        p.life = elapsed;
        const alpha = Math.max(0, 1 - elapsed / 1700);
        if (alpha <= 0) return;
        alive++;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        if (p.shape === 'rect') ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        else { ctx.beginPath(); ctx.arc(0, 0, p.size / 2.4, 0, Math.PI * 2); ctx.fill(); }
        ctx.restore();
      });
      if (alive > 0 && elapsed < 1800) confettiRAF = requestAnimationFrame(frame);
      else { ctx.clearRect(0, 0, window.innerWidth, window.innerHeight); confettiRAF = null; }
    };
    confettiRAF = requestAnimationFrame(frame);
  }

  /* ──────────────────────────── 이벤트 ──────────────────────────── */
  function bindEvents() {
    // 카드 리스트: +1 / −1 / 상세
    el.grid.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-act]');
      if (!btn) return;
      const card = btn.closest('.card');
      if (!card) return;
      const id = card.dataset.id;
      const act = btn.dataset.act;
      if (act === 'plus') addUse(id, btn);
      else if (act === 'minus') removeUse(id);
      else if (act === 'detail') openDetail(id);
    });

    // 필터 칩
    el.chips.addEventListener('click', (e) => {
      const chip = e.target.closest('[data-cat]');
      if (!chip) return;
      state.filter = chip.dataset.cat;
      $$('.chip', el.chips).forEach(c => c.setAttribute('aria-selected', String(c.dataset.cat === state.filter)));
      renderList();
    });

    el.sortSelect.addEventListener('change', () => {
      state.sort = el.sortSelect.value;
      renderList();
    });

    $('#openAdd').addEventListener('click', () => openForm(null));
    el.addCard.addEventListener('click', () => openForm(null));
    $('#emptyAdd').addEventListener('click', () => openForm(null));
    $('#emptySeed').addEventListener('click', () => {
      state.items = buildSamples();
      state.filter = 'all';
      save();
      renderAll();
      toast('샘플 3개로 시작해요', { sub: '카드의 “오늘도 썼다”를 눌러 보세요', icon: '🌱' });
    });

    $('#openSettings').addEventListener('click', () => openSheet(el.settingsSheet, { focus: true }));

    // 시트 닫기
    document.addEventListener('click', (e) => {
      const closer = e.target.closest('[data-close]');
      if (closer) {
        const sheet = closer.closest('.sheet');
        if (sheet) {
          if (sheet === el.detailSheet) state.detailId = null;
          closeSheet(sheet);
        }
        return;
      }
    });

    el.backdrop.addEventListener('click', closeTopSheet);

    // 상세 액션
    el.detailBody.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-act]');
      if (!btn || !state.detailId) return;
      const id = state.detailId;
      const act = btn.dataset.act;
      if (act === 'plus') addUse(id, btn);
      else if (act === 'minus') removeUse(id);
      else if (act === 'share') { const it = getItem(id); if (it) shareItem(it); }
      else if (act === 'more-log') { logLimit += 60; renderDetail(getItem(id), { keepScroll: true }); }
      else if (act === 'edit') openForm(id);
      else if (act === 'delete') deleteItem(id);
    });

    // 폼
    el.form.addEventListener('submit', handleSubmit);
    el.fPrice.addEventListener('input', () => {
      const digits = el.fPrice.value.replace(/[^\d]/g, '').slice(0, 9);
      el.fPrice.value = digits ? Number(digits).toLocaleString('ko-KR') : '';
      clearFieldError('price');
    });
    el.fName.addEventListener('input', () => clearFieldError('name'));
    el.fTarget.addEventListener('input', () => clearFieldError('target'));
    el.fTarget.addEventListener('input', updatePresetState);
    [el.fTargetAmount, el.fResale, el.fCare].forEach((inp) => {
      if (!inp) return;
      inp.addEventListener('input', () => {
        const digits = inp.value.replace(/[^\d]/g, '').slice(0, 9);
        inp.value = digits ? Number(digits).toLocaleString('ko-KR') : '';
        clearFieldError('target');
        updateGoalPreview();
      });
    });
    el.fPrice.addEventListener('input', updateGoalPreview);
    el.targetPresets.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-preset]');
      if (!btn) return;
      el.fTarget.value = btn.dataset.preset;
      updatePresetState();
      el.fTarget.focus({ preventScroll: true });
    });
    el.catOptions.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-cat]');
      if (btn) setFormCategory(btn.dataset.cat);
    });

    // 설정
    $('#exportBtn').addEventListener('click', exportJSON);
    $('#importBtn').addEventListener('click', () => el.importFile.click());
    el.importFile.addEventListener('change', () => {
      const file = el.importFile.files && el.importFile.files[0];
      if (file) importJSON(file);
      el.importFile.value = '';
    });
    $('#seedBtn').addEventListener('click', restoreSamples);
    $('#resetBtn').addEventListener('click', resetAll);
    el.installBtn.addEventListener('click', handleInstall);

    // 확인 대화상자
    el.confirmOk.addEventListener('click', () => resolveConfirm(true));
    el.confirmCancel.addEventListener('click', () => resolveConfirm(false));
    el.confirmDialog.addEventListener('click', (e) => {
      if (e.target === el.confirmDialog) resolveConfirm(false);
    });

    // 키보드
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (!el.confirmDialog.hidden) { e.preventDefault(); resolveConfirm(false); return; }
        if (openSheets.length) { e.preventDefault(); closeTopSheet(); }
        return;
      }
      trapFocus(e);
    });

    // 창 크기 변경 시 폭죽 캔버스 정리
    window.addEventListener('resize', () => {
      if (!confettiRAF) {
        const ctx = el.confetti.getContext('2d');
        if (ctx) ctx.clearRect(0, 0, el.confetti.width, el.confetti.height);
      }
    });
  }

  /* ──────────────────────────── PWA 설치 ──────────────────────────── */
  let deferredPrompt = null;

  function isStandalone() {
    return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  }

  function updateInstallUI() {
    if (!el.installBtn) return;
    if (isStandalone()) {
      $('#installHint').textContent = '이미 앱으로 설치되어 있어요';
      el.installBtn.disabled = true;
    } else if (deferredPrompt) {
      $('#installHint').textContent = '한 번 누르면 홈 화면에 추가돼요';
      el.installBtn.disabled = false;
    } else {
      $('#installHint').textContent = '브라우저 메뉴에서 홈 화면에 추가할 수 있어요';
      el.installBtn.disabled = false;
    }
  }

  async function handleInstall() {
    if (isStandalone()) {
      toast('이미 앱으로 열려 있어요', { icon: '📲' });
      return;
    }
    if (deferredPrompt) {
      try {
        deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        if (choice && choice.outcome === 'accepted') toast('홈 화면에 추가했어요', { icon: '📲' });
        deferredPrompt = null;
        updateInstallUI();
        return;
      } catch (e) { deferredPrompt = null; }
    }
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
    const isAndroid = /Android/.test(navigator.userAgent);
    confirmAction({
      title: '홈 화면에 추가',
      message: isIOS
        ? 'Safari 아래쪽 공유 버튼을 누르고\n“홈 화면에 추가”를 선택하면 앱처럼 열려요.'
        : isAndroid
          ? 'Chrome 오른쪽 위 ⋮ 메뉴에서\n“앱 설치” 또는 “홈 화면에 추가”를 선택하세요.'
          : '주소창 오른쪽의 설치 아이콘을 누르거나,\n브라우저 메뉴에서 “앱 설치”를 선택하세요.',
      okText: '알겠어요',
      onlyOk: true,
    });
  }

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    updateInstallUI();
  });
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    updateInstallUI();
    toast('앱으로 설치됐어요', { sub: '홈 화면에서 바로 열 수 있어요', icon: '🎉' });
  });

  /* ──────────────────────────── 시작 ──────────────────────────── */
  function init() {
    load();
    buildFormOptions();
    bindEvents();
    renderAll();
    updateInstallUI();
    $('#footYear').textContent = String(new Date().getFullYear());

    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js').catch(() => { /* offline 저장은 조용히 실패 허용 */ });
      });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
