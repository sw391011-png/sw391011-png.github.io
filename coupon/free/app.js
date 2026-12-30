/* =========================================================================
   오늘 뭐 받지? — app.js
   의존성 없는 바닐라 JS. 데이터는 benefits.json 한 곳에서만 옵니다.
   ========================================================================= */
(() => {
  'use strict';

  /* ---------------------------------------------------------------- 상수 */
  const STORAGE_KEY = 'oneul-mwo-badji:v1';
  const THEME_KEY = 'oneul-mwo-badji:theme';
  const DATA_URL = 'benefits.json';

  const NOW = new Date();
  const CURRENT_MONTH = NOW.getMonth() + 1;
  const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

  const TIERS = [
    { min: 0, label: '혜택 탐색 중', emoji: '🔍' },
    { min: 5000, label: '혜택 입문자', emoji: '🌱' },
    { min: 20000, label: '공짜 헌터', emoji: '🎯' },
    { min: 50000, label: '혜택 마스터', emoji: '👑' },
    { min: 100000, label: '절약 신화', emoji: '🏆' }
  ];

  const CATEGORY = {
    birthday: { label: '생일', emoji: '🎂' },
    membership: { label: '멤버십', emoji: '💳' },
    public: { label: '공공·무료', emoji: '🏛️' },
    culture: { label: '문화·생활', emoji: '🎟️' }
  };
  const CATEGORY_ORDER = ['birthday', 'membership', 'public', 'culture'];

  const LOGOS = {
    '스타벅스': ['스', '#00704a'],
    '투썸플레이스': ['투', '#b7202e'],
    '할리스': ['할', '#c8102e'],
    '커피빈': ['커', '#5d4037'],
    'CJ ONE': ['CJ', '#e61e25'],
    'KT 멤버십': ['KT', '#e53935'],
    'SKT T 멤버십': ['T', '#d81b60'],
    'LG U+': ['U+', '#7b1fa2'],
    '문화체육관광부': ['문', '#1a4e8a'],
    '국립현대미술관': ['M', '#1f2937'],
    '국가유산청 궁능유적본부': ['궁', '#8d6e63'],
    '경복궁': ['경', '#8d6e63'],
    '서울도서관': ['서', '#0b6e4f'],
    '국립중앙박물관': ['박', '#37474f'],
    '서울시립미술관': ['S', '#0f4c81']
  };

  const FALLBACK_COLORS = ['#334155', '#7c3aed', '#0f766e', '#b45309', '#be123c', '#1d4ed8'];

  /* ------------------------------------------------------------------ DOM */
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const el = {
    todayLabel: $('#todayLabel'),
    availableCount: $('#availableCount'),
    availableValue: $('#availableValue'),
    condList: $('#condList'),
    openSettings: $('#openSettings'),
    savedAmount: $('#savedAmount'),
    tierBadge: $('#tierBadge'),
    tierFill: $('#tierFill'),
    tierProgress: $('#tierProgress'),
    tierNext: $('#tierNext'),
    checkedCount: $('#checkedCount'),
    chartBars: $('#chartBars'),
    chartEmpty: $('#chartEmpty'),
    chartTotal: $('#chartTotal'),
    tabs: $('#tabs'),
    searchInput: $('#searchInput'),
    searchClear: $('#searchClear'),
    nowFilter: $('#nowFilter'),
    skeleton: $('#skeleton'),
    listMount: $('#listMount'),
    resultCount: $('#resultCount'),
    listSub: $('#listSub'),
    liveRegion: $('#liveRegion'),
    totalCount: $('#totalCount'),
    updatedAt: $('#updatedAt'),
    scrim: $('#scrim'),
    sheet: $('#sheet'),
    sheetKicker: $('#sheetKicker'),
    sheetTitle: $('#sheetTitle'),
    sheetBody: $('#sheetBody'),
    sheetFoot: $('#sheetFoot'),
    sheetShare: $('#sheetShare'),
    settingsModal: $('#settingsModal'),
    monthGrid: $('#monthGrid'),
    carrierSeg: $('#carrierSeg'),
    rankSeg: $('#rankSeg'),
    membershipChips: $('#membershipChips'),
    resetSettings: $('#resetSettings'),
    reportModal: $('#reportModal'),
    reportBtn: $('#reportBtn'),
    reportTitleInput: $('#reportTitleInput'),
    reportUrlInput: $('#reportUrlInput'),
    reportDescInput: $('#reportDescInput'),
    copyReport: $('#copyReport'),
    toast: $('#toast'),
    toastText: $('#toastText'),
    confetti: $('#confetti'),
    themeBtn: $('#themeBtn'),
    themeIcon: $('#themeIcon'),
    installBtn: $('#installBtn')
  };

  /* ---------------------------------------------------------------- 상태 */
  const defaultState = () => ({
    birthMonth: null,      // 1~12
    carrier: null,         // 'skt' | 'kt' | 'lgu'
    rank: null,            // 0~3
    memberships: [],       // ['starbucks', ...]
    checked: [],           // ['starbucks-birthday', ...]
    query: '',
    category: 'all',
    nowOnly: false,
    elig: 'all',
    birthDay: null
  });

  let state = loadState();
  let data = null;
  let activeBenefitId = null;
  let lastSavedValue = 0;
  let reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function loadState() {
    const base = defaultState();
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return base;
      const parsed = JSON.parse(raw);
      const next = Object.assign(base, parsed || {});
      if (!Array.isArray(next.memberships)) next.memberships = [];
      if (!Array.isArray(next.checked)) next.checked = [];
      if (typeof next.query !== 'string') next.query = '';
      if (!CATEGORY[next.category] && next.category !== 'all') next.category = 'all';
      if (typeof next.elig !== 'string') next.elig = 'all';
      return next;
    } catch (err) {
      return base;
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      /* 저장 공간이 없어도 앱은 계속 동작합니다. */
    }
  }

  /* --------------------------------------------------------------- 유틸 */
  const nf = new Intl.NumberFormat('ko-KR');

  const esc = (value = '') =>
    String(value).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));

  const won = (n) => `${nf.format(Math.round(n || 0))}원`;

  const icon = (name, extra = '') =>
    `<svg ${extra ? `class="${extra}" ` : ''}aria-hidden="true"><use href="#i-${name}"></use></svg>`;

  const logoFor = (brand) => {
    if (LOGOS[brand]) return LOGOS[brand];
    let hash = 0;
    for (let i = 0; i < brand.length; i += 1) hash = (hash * 31 + brand.charCodeAt(i)) >>> 0;
    return [brand.slice(0, 1), FALLBACK_COLORS[hash % FALLBACK_COLORS.length]];
  };

  const carrierLabel = (id) => {
    const found = data && data.carriers.find((c) => c.id === id);
    return found ? found.label : id;
  };

  const rankLabel = (value) => {
    const found = data && data.ranks.find((r) => r.value === value);
    return found ? found.label : `${value}등급`;
  };

  const debounce = (fn, wait = 140) => {
    let timer = 0;
    return (...args) => {
      clearTimeout(timer);
      timer = setTimeout(() => fn(...args), wait);
    };
  };

  /* ------------------------------------------------------------ 적합성 */
  function statusFor(b) {
    const r = b.requires || {};

    if (r.check) return { code: 'check', label: '자격 확인', cls: 'wait' };

    if (r.birth_month_only) {
      if (!state.birthMonth) return { code: 'need-birthday', label: '생일 등록', cls: 'lock' };
      if (state.birthMonth !== CURRENT_MONTH) {
        return { code: 'birthday-month', label: `${state.birthMonth}월 생일`, cls: 'wait' };
      }
    }

    if (r.carrier) {
      if (!state.carrier) return { code: 'need-carrier', label: '통신사 선택', cls: 'lock' };
      if (state.carrier !== r.carrier) {
        return { code: 'other-carrier', label: `${carrierLabel(r.carrier)} 전용`, cls: 'wait' };
      }
      if (r.min_rank && (state.rank == null || state.rank < r.min_rank)) {
        return { code: 'rank', label: `${rankLabel(r.min_rank)} 이상`, cls: 'wait' };
      }
    }

    if (r.membership && !state.memberships.includes(r.membership)) {
      const entry = data.memberships.find((m) => m.id === r.membership);
      return { code: 'membership', label: entry ? `${entry.label} 필요` : '멤버십 필요', cls: 'lock' };
    }

    return { code: 'ok', label: '지금 가능', cls: 'now' };
  }

  const statusRank = (status) => (status.code === 'ok' ? 0 : status.cls === 'wait' ? 1 : 2);

  function checkedTotal() {
    if (!data) return 0;
    return data.benefits.reduce(
      (sum, b) => (state.checked.includes(b.id) ? sum + (b.value_won || 0) : sum),
      0
    );
  }

  /* ------------------------------------------------------------- 렌더링 */
  function renderAll() {
    if (!data) return;
    renderTabs();
    renderEligFilters();
    renderBirthday();
    renderConditions();
    renderAvailableSummary();
    renderSavings();
    renderChart();
    renderList();
  }

  function renderTabs() {
    const counts = { all: data.benefits.length };
    CATEGORY_ORDER.forEach((key) => {
      counts[key] = data.benefits.filter((b) => b.category === key).length;
    });

    const order = ['all', ...CATEGORY_ORDER];
    el.tabs.innerHTML = order.map((key) => {
      const meta = key === 'all'
        ? { label: '전체', emoji: '✨' }
        : { label: CATEGORY[key].label, emoji: CATEGORY[key].emoji };
      const selected = state.category === key;
      return `<button type="button" class="tab" role="tab" id="tab-${key}" data-category="${key}"
        aria-selected="${selected}" aria-controls="benefitList" tabindex="${selected ? '0' : '-1'}">
        <span aria-hidden="true">${meta.emoji}</span>${esc(meta.label)}
        <span class="tab__count" data-count="${key}">${counts[key]}</span>
      </button>`;
    }).join('');

    const active = $(`#tab-${state.category}`, el.tabs);
    if (active && active.scrollIntoView && el.tabs.scrollWidth > el.tabs.clientWidth) {
      el.tabs.scrollTo({ left: Math.max(0, active.offsetLeft - 12), behavior: reduceMotion ? 'auto' : 'smooth' });
    }
  }

  /* ── 자격 필터 (조건 없이·생일·통신사·멤버십) ── */
  const ELIG = [
    { key: 'all', label: '전체', test: () => true },
    { key: 'anyone', label: '조건 없이 누구나', test: (b) => { const r = b.requires || {}; return !r.carrier && !r.membership && !r.birth_month_only && !r.check; } },
    { key: 'birthday', label: '생일 등록', test: (b) => !!(b.requires || {}).birth_month_only },
    { key: 'carrier', label: '통신사', test: (b) => !!(b.requires || {}).carrier },
    { key: 'membership', label: '멤버십', test: (b) => { const r = b.requires || {}; return !r.carrier && !!r.membership; } }
  ];
  function eligTest(key) {
    const found = ELIG.find((e) => e.key === key) || ELIG[0];
    return found.test;
  }
  function renderEligFilters() {
    const host = $('#eligFilters');
    if (!host) return;
    host.innerHTML = ELIG.map((e) => {
      const n = data.benefits.filter(e.test).length;
      return `<button type="button" class="elig-chip" data-elig="${e.key}" aria-pressed="${state.elig === e.key}">${esc(e.label)} <small>${n}</small></button>`;
    }).join('');
  }
  function bindElig() {
    const host = $('#eligFilters');
    if (!host) return;
    host.addEventListener('click', (ev) => {
      const btn = ev.target.closest('.elig-chip');
      if (!btn) return;
      state.elig = btn.getAttribute('data-elig') || 'all';
      saveState();
      renderEligFilters();
      renderList();
    });
  }

  /* ── 생일 D-day · 준비 타임라인 ── */
  function nextBirthday() {
    if (!state.birthMonth) return null;
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const m = state.birthMonth - 1;
    function make(y) {
      const maxD = new Date(y, m + 1, 0).getDate();
      const d = Math.min(Math.max(1, Number(state.birthDay) || 1), maxD);
      return new Date(y, m, d);
    }
    let t = make(today.getFullYear());
    if (t < today) t = make(today.getFullYear() + 1);
    const diff = Math.round((t - today) / 86400000);
    return { date: t, dday: diff };
  }
  function addDays(date, n) { const d = new Date(date); d.setDate(d.getDate() + n); return d; }
  function fmtMD(d) { return (d.getMonth() + 1) + '/' + d.getDate(); }
  function renderBirthday() {
    const body = $('#bdayBody'), mSel = $('#bdayMonthSel'), dIn = $('#bdayDayInput');
    if (!body || !mSel) return;
    if (!mSel.options.length) {
      mSel.innerHTML = '<option value="">선택 안 함</option>' + Array.from({ length: 12 }, (_, i) => `<option value="${i + 1}">${i + 1}월</option>`).join('');
      mSel.addEventListener('change', () => {
        state.birthMonth = mSel.value ? Number(mSel.value) : null;
        saveState(); renderAll();
      });
      dIn.addEventListener('change', () => {
        const v = Number(dIn.value);
        state.birthDay = v >= 1 && v <= 31 ? v : null;
        saveState(); renderAll();
      });
    }
    mSel.value = state.birthMonth ? String(state.birthMonth) : '';
    if (document.activeElement !== dIn) dIn.value = state.birthDay ? String(state.birthDay) : '';
    const nb = nextBirthday();
    if (!nb) {
      body.innerHTML = '<p class="bday-empty">태어난 달을 고르면 생일까지 남은 날짜(D-day)와 D-30·D-15·D-7·D-day·D+14 준비 타임라인을 보여 드려요.</p>';
      return;
    }
    const bday = nb.date;
    const list = data.benefits.filter((b) => b.category === 'birthday');
    const steps = [
      { off: -30, when: 'D-30', task: `생일 달 혜택 ${list.length}개 목록 확인 · 멤버십 등급 점검` },
      { off: -15, when: 'D-15', task: '생일 쿠폰 발급 확인 (스타벅스는 생일 14일 전 발급)' },
      { off: -7, when: 'D-7', task: '신분증·앱 로그인 확인 · 사용할 매장 정하기' },
      { off: 0, when: 'D-day', task: '생일 쿠폰·무료 입장 사용하기 🎉' },
      { off: 14, when: 'D+14', task: '생일 쿠폰 유효기간 마감 (생일 후 14일)' }
    ];
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const rowsHtml = steps.map((s) => {
      const dt = addDays(bday, s.off);
      const isDone = dt < today;
      const isToday = Math.round((dt - today) / 86400000) === 0 || (s.off === 0 && nb.dday === 0);
      return `<li class="${isDone ? 'is-done' : ''}${isToday ? ' is-today' : ''}">
        <span class="bt-when">${s.when}</span><span class="bt-date">${fmtMD(dt)}</span><span class="bt-task">${esc(s.task)}</span>
      </li>`;
    }).join('');
    const ddayTxt = nb.dday === 0 ? '오늘! 🎉' : 'D-' + nb.dday;
    body.innerHTML = `<div class="bday-dday"><b>${ddayTxt}</b><span>${nb.date.getFullYear()}년 ${nb.date.getMonth() + 1}월 ${nb.date.getDate()}일 · 생일 달 혜택 ${list.length}개</span></div>
      <ul class="bday-timeline">${rowsHtml}</ul>`;
  }

  function renderConditions() {
    const chips = [];
    if (state.birthMonth) {
      chips.push(`<span class="cond-chip">🎂 생일 <b>${state.birthMonth}월</b></span>`);
    }
    if (state.carrier) {
      const rank = state.rank == null ? '' : ` · ${rankLabel(state.rank)}`;
      chips.push(`<span class="cond-chip">📶 <b>${esc(carrierLabel(state.carrier))}</b>${esc(rank)}</span>`);
    }
    if (state.memberships.length) {
      const names = state.memberships
        .map((id) => (data.memberships.find((m) => m.id === id) || {}).label)
        .filter(Boolean);
      chips.push(`<span class="cond-chip">💳 멤버십 <b>${names.length}개</b></span>`);
    }
    if (!chips.length) {
      chips.push('<span class="cond-chip cond-chip--empty">아직 설정 전 — 조건을 넣으면 더 정확해져요</span>');
    }
    el.condList.innerHTML = chips.join('');
  }

  function renderAvailableSummary() {
    const available = data.benefits.filter((b) => statusFor(b).code === 'ok');
    const total = available.reduce((sum, b) => sum + (b.value_won || 0), 0);
    el.availableCount.textContent = available.length;
    el.availableValue.textContent = nf.format(total);
  }

  function animateNumber(node, from, to) {
    if (reduceMotion || from === to) {
      node.textContent = nf.format(to);
      return;
    }
    const start = performance.now();
    const dur = 520;
    const step = (now) => {
      const t = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - t, 3);
      node.textContent = nf.format(Math.round(from + (to - from) * eased));
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  function renderSavings() {
    const total = checkedTotal();
    animateNumber(el.savedAmount, lastSavedValue, total);
    lastSavedValue = total;

    let idx = 0;
    TIERS.forEach((tier, i) => { if (total >= tier.min) idx = i; });
    const current = TIERS[idx];
    const next = TIERS[idx + 1] || null;

    el.tierBadge.textContent = `${current.emoji} ${current.label}`;
    el.checkedCount.textContent = state.checked.length;

    let pct = 100;
    if (next) {
      pct = Math.min(100, Math.max(0, ((total - current.min) / (next.min - current.min)) * 100));
      el.tierNext.innerHTML = `다음 <b>${esc(next.label)}</b>까지 <b>${won(next.min - total)}</b>`;
    } else {
      el.tierNext.textContent = '최고 등급이에요. 이번 달도 알뜰하게!';
    }
    el.tierFill.style.width = `${pct}%`;
    el.tierProgress.setAttribute('aria-valuenow', String(Math.round(pct)));
    el.tierProgress.setAttribute('aria-valuetext', next
      ? `${current.label}, 다음 등급까지 ${won(next.min - total)} 남음`
      : `${current.label}, 최고 등급`);
  }

  function renderChart() {
    const sums = { birthday: 0, membership: 0, public: 0, culture: 0 };
    state.checked.forEach((id) => {
      const b = data.benefits.find((x) => x.id === id);
      if (b) sums[b.category] = (sums[b.category] || 0) + (b.value_won || 0);
    });
    const total = Object.values(sums).reduce((a, b) => a + b, 0);
    const max = Math.max(1, ...Object.values(sums));

    el.chartTotal.textContent = won(total);
    const hasAny = state.checked.length > 0;
    el.chartEmpty.classList.toggle('hidden', hasAny);
    el.chartBars.classList.toggle('hidden', !hasAny);

    el.chartBars.innerHTML = CATEGORY_ORDER.map((key) => {
      const value = sums[key] || 0;
      const width = (value / max) * 100;
      return `<div class="bar bar--${key}">
        <span class="bar__name">${CATEGORY[key].emoji} ${CATEGORY[key].label}</span>
        <span class="bar__track"><span class="bar__fill" style="width:${width}%"></span></span>
        <span class="bar__value">${value ? nf.format(value) : '–'}</span>
      </div>`;
    }).join('');
  }

  function cardHtml(b, status, index) {
    const [initial, color] = logoFor(b.brand);
    const checked = state.checked.includes(b.id);
    const cat = CATEGORY[b.category] || { label: '혜택', emoji: '🎁' };
    const badges = [
      `<span class="badge badge--${b.category}">${cat.emoji} ${esc(cat.label)}</span>`,
      status.code === 'ok'
        ? '<span class="badge badge--now">지금 가능</span>'
        : `<span class="badge badge--${status.cls}">${esc(status.label)}</span>`
    ].join('');

    const valueHtml = b.value_won > 0
      ? `<span class="value__num">약 ${won(b.value_won)}</span><span class="value__label">예상 가치</span>`
      : '<span class="value__num is-zero">상시 무료</span><span class="value__label">입장료 없음</span>';

    return `<article class="card${checked ? ' is-checked' : ''}" data-id="${esc(b.id)}" style="--d:${Math.min(index * 26, 320)}ms">
      <div class="card__body-zone">
        <div class="card__top">
          <span class="card__brand">
            <span class="card__logo" style="background:${color}" aria-hidden="true">${esc(initial)}</span>
            <span>${esc(b.brand)}</span>
          </span>
          <span class="card__badges">${badges}</span>
        </div>
        <h3 class="card__title">${esc(b.title)}</h3>
        <p class="card__summary">${esc(b.summary)}</p>
        <p class="card__cond">${icon('info')}<span>${esc(b.condition)}</span></p>
        ${b.how_to && b.how_to.length ? `<p class="card__how"><b>받는 법</b>${esc(b.how_to[0])}</p>` : ''}
      </div>
      <div class="card__foot">
        <span class="value">${valueHtml}</span>
        <button type="button" class="check" data-check="${esc(b.id)}" aria-pressed="${checked}"
          aria-label="${esc(b.title)} 받았어요 표시">
          ${icon('check')}${checked ? '받음' : '받았어요'}
        </button>
      </div>
      <button type="button" class="card__open" data-open="${esc(b.id)}"
        aria-label="${esc(b.brand)} ${esc(b.title)} 자세히 보기"></button>
    </article>`;
  }

  function stateArt(kind) {
    const common = 'width="96" height="96" viewBox="0 0 96 96" fill="none" aria-hidden="true"';
    if (kind === 'search') {
      return `<svg class="state__art" ${common}>
        <circle cx="42" cy="42" r="24" stroke="var(--line-strong)" stroke-width="4"/>
        <path d="m60 60 16 16" stroke="var(--line-strong)" stroke-width="5" stroke-linecap="round"/>
        <path d="M34 42h16" stroke="var(--ink-4)" stroke-width="4" stroke-linecap="round"/>
        <circle cx="70" cy="30" r="4" fill="var(--brand)" opacity=".7"/>
      </svg>`;
    }
    if (kind === 'error') {
      return `<svg class="state__art" ${common}>
        <rect x="22" y="26" width="52" height="44" rx="10" stroke="var(--line-strong)" stroke-width="4"/>
        <path d="M22 40h52" stroke="var(--line-strong)" stroke-width="4"/>
        <path d="M40 52h16" stroke="var(--ink-4)" stroke-width="4" stroke-linecap="round"/>
        <circle cx="76" cy="20" r="9" fill="var(--brand-soft)"/>
        <path d="M76 16v5M76 24.5v.2" stroke="var(--brand)" stroke-width="3" stroke-linecap="round"/>
      </svg>`;
    }
    return `<svg class="state__art" ${common}>
      <path d="M18 44h60v30a4 4 0 0 1-4 4H22a4 4 0 0 1-4-4z" stroke="var(--line-strong)" stroke-width="4"/>
      <path d="M14 32h68v12H14z" stroke="var(--line-strong)" stroke-width="4"/>
      <path d="M48 32v46" stroke="var(--line-strong)" stroke-width="4"/>
      <path d="M48 32S42 16 33 16a8 8 0 0 0 0 16zM48 32s6-16 15-16a8 8 0 0 1 0 16z" stroke="var(--brand)" stroke-width="4" stroke-linejoin="round"/>
    </svg>`;
  }

  function emptyState(kind, title, desc, actions) {
    return `<div class="state">
      ${stateArt(kind)}
      <p class="state__title">${esc(title)}</p>
      <p class="state__desc">${esc(desc)}</p>
      ${actions ? `<div class="state__actions">${actions}</div>` : ''}
    </div>`;
  }

  function renderList() {
    if (!data) return;

    const query = state.query.trim().toLowerCase();
    let list = data.benefits.map((b) => ({ b, status: statusFor(b) }));

    if (state.category !== 'all') list = list.filter((x) => x.b.category === state.category);
    if (state.elig && state.elig !== 'all') list = list.filter((x) => eligTest(state.elig)(x.b));
    if (state.nowOnly) list = list.filter((x) => x.status.code === 'ok');
    if (query) {
      list = list.filter(({ b }) => {
        const haystack = [b.title, b.brand, b.summary, b.condition, CATEGORY[b.category]?.label || '']
          .join(' ').toLowerCase();
        return haystack.includes(query);
      });
    }

    list.sort((a, b) => {
      const d = statusRank(a.status) - statusRank(b.status);
      if (d !== 0) return d;
      return (b.b.value_won || 0) - (a.b.value_won || 0);
    });

    el.resultCount.textContent = `${list.length}건`;
    el.listSub.textContent = query
      ? `'${state.query.trim()}' 검색 결과`
      : state.nowOnly
        ? '내 조건으로 지금 받을 수 있는 혜택만 보는 중이에요.'
        : '공식 안내로 확인한 혜택만 담았어요.';

    if (!list.length) {
      el.listMount.innerHTML = emptyState(
        query ? 'search' : 'gift',
        query ? '검색 결과가 없어요' : '조건에 맞는 혜택이 아직 없어요',
        query
          ? '브랜드 이름이나 혜택 종류를 짧게 입력해 보세요. 예: 스타벅스, 궁궐, 도서관'
          : '통신사나 멤버십 조건을 바꾸면 받을 수 있는 혜택이 늘어나요.',
        query
          ? '<button type="button" class="btn btn--soft" data-action="clear-search">검색어 지우기</button>'
          : '<button type="button" class="btn btn--soft" data-action="open-settings">내 조건 바꾸기</button>'
      );
      return;
    }

    const showGroups = !query && !state.nowOnly && list.some((x) => x.status.code !== 'ok');
    if (!showGroups) {
      el.listMount.innerHTML = `<div class="grid">${list.map((x, i) => cardHtml(x.b, x.status, i)).join('')}</div>`;
      return;
    }

    const now = list.filter((x) => x.status.code === 'ok');
    const later = list.filter((x) => x.status.code !== 'ok');
    const parts = [];

    if (now.length) {
      parts.push(`<h3 class="section-head__title" style="font-size:var(--fs-14);margin:6px 0 10px">
        지금 바로 받을 수 있어요 <span style="margin-left:8px;color:var(--ink-3);font-weight:700">${now.length}</span>
      </h3>
      <div class="grid">${now.map((x, i) => cardHtml(x.b, x.status, i)).join('')}</div>`);
    }
    if (later.length) {
      parts.push(`<h3 class="section-head__title" style="font-size:var(--fs-14);margin:22px 0 10px">
        조건을 맞추면 받을 수 있어요 <span style="margin-left:8px;color:var(--ink-3);font-weight:700">${later.length}</span>
      </h3>
      <div class="grid">${later.map((x, i) => cardHtml(x.b, x.status, now.length + i)).join('')}</div>`);
    }
    el.listMount.innerHTML = parts.join('');
  }

  /* ------------------------------------------------------------- 상세 시트 */
  function openDetail(id) {
    if (!data) return;
    const b = data.benefits.find((x) => x.id === id);
    if (!b) return;
    activeBenefitId = id;

    const status = statusFor(b);
    const cat = CATEGORY[b.category] || { label: '혜택', emoji: '🎁' };

    el.sheetKicker.innerHTML = `<span class="badge badge--${b.category}">${cat.emoji} ${esc(cat.label)}</span>
      <span>${esc(b.brand)}</span>
      <span class="badge badge--${status.cls || 'now'}">${esc(status.label)}</span>`;
    el.sheetTitle.textContent = b.title;

    const valueText = b.value_won > 0 ? `약 ${won(b.value_won)}` : '상시 무료';

    el.sheetBody.innerHTML = `
      <div class="hero-value">
        <div>
          <p class="hero-value__num">${valueText}</p>
          <p class="hero-value__label">예상 가치</p>
        </div>
        <p class="hero-value__right">공식 안내 확인<br><time datetime="${esc(b.verified_at)}">${esc(b.verified_at.replace(/-/g, '.'))}</time></p>
      </div>
      <div class="blocks">
        <section>
          <h3 class="block__title">${icon('info')}받는 조건</h3>
          <p class="block__text">${esc(b.condition)}</p>
          <p class="block__text" style="margin-top:6px;color:var(--ink-3);font-size:var(--fs-12)">${esc(b.summary)}</p>
        </section>
        <section>
          <h3 class="block__title">${icon('ticket')}받는 순서</h3>
          <ol class="steps">
            ${b.how_to.map((step, i) => `<li class="step">
              <span class="step__num" aria-hidden="true">${i + 1}</span>
              <span class="step__text">${esc(step)}</span>
            </li>`).join('')}
          </ol>
        </section>
        <section>
          <h3 class="block__title">${icon('shield')}놓치기 전에 확인하세요</h3>
          <ul class="caution-list">
            ${b.cautions.map((c) => `<li class="caution">${esc(c)}</li>`).join('')}
          </ul>
        </section>
        <div class="source">
          <span>출처 · 공식 안내 ${esc(b.verified_at.replace(/-/g, '.'))}</span>
          <a href="${esc(b.official_url)}" target="_blank" rel="noopener noreferrer">바로가기${icon('external')}</a>
        </div>
      </div>`;

    renderSheetFoot();
    openOverlay(el.sheet);

    if (history.replaceState) {
      history.replaceState(null, '', `${location.pathname}${location.search}#${encodeURIComponent(id)}`);
    }
  }

  function renderSheetFoot() {
    if (!activeBenefitId) return;
    const b = data.benefits.find((x) => x.id === activeBenefitId);
    if (!b) return;
    const checked = state.checked.includes(b.id);
    el.sheetFoot.innerHTML = `
      <button type="button" class="btn ${checked ? 'btn--soft' : 'btn--soft'}" data-check="${esc(b.id)}" aria-pressed="${checked}">
        ${icon('check')}${checked ? '받았어요 ✓' : '받았어요'}
      </button>
      <a class="btn btn--brand btn--block" href="${esc(b.official_url)}" target="_blank" rel="noopener noreferrer">
        공식 안내 열기${icon('external')}
      </a>`;
  }

  /* ------------------------------------------------------------ 체크 토글 */
  function toggleCheck(id, anchor) {
    const b = data.benefits.find((x) => x.id === id);
    if (!b) return;

    const index = state.checked.indexOf(id);
    const adding = index === -1;
    if (adding) state.checked.push(id);
    else state.checked.splice(index, 1);
    saveState();

    syncCheckUI(id);

    if (adding) {
      if (anchor) celebrate(anchor);
      toast(`${b.brand} 혜택을 기록했어요 · ${b.value_won > 0 ? `약 ${won(b.value_won)} 절약` : '무료 혜택'}`);
      announce(`${b.title} 받음으로 표시했습니다. 지금까지 ${won(checkedTotal())} 아꼈어요.`);
    } else {
      toast('체크를 해제했어요');
      announce(`${b.title} 체크를 해제했습니다.`);
    }
  }

  function syncCheckUI(id) {
    const checked = state.checked.includes(id);
    $$(`[data-check="${CSS.escape(id)}"]`).forEach((btn) => {
      btn.setAttribute('aria-pressed', String(checked));
      if (btn.classList.contains('check')) {
        btn.innerHTML = `${icon('check')}${checked ? '받음' : '받았어요'}`;
      } else {
        btn.innerHTML = `${icon('check')}${checked ? '받았어요 ✓' : '받았어요'}`;
      }
    });
    const card = $(`.card[data-id="${CSS.escape(id)}"]`);
    if (card) card.classList.toggle('is-checked', checked);
    renderSavings();
    renderChart();
  }

  /* --------------------------------------------------------------- 오버레이 */
  let activeOverlay = null;
  let lastFocused = null;
  let closeTimer = 0;

  function overlayParts(overlay) {
    return $$('button, [href], input, textarea, select, [tabindex]:not([tabindex="-1"])', overlay)
      .filter((node) => !node.disabled && node.offsetParent !== null);
  }

  function openOverlay(overlay) {
    if (!overlay) return;
    if (activeOverlay && activeOverlay !== overlay) closeOverlay(activeOverlay, false);
    clearTimeout(closeTimer);
    lastFocused = document.activeElement;

    $$('.sheet.is-open, .modal.is-open').forEach((node) => node.classList.remove('is-open'));
    activeOverlay = overlay;
    overlay.hidden = false;
    el.scrim.hidden = false;
    document.body.classList.add('is-locked');

    requestAnimationFrame(() => {
      el.scrim.classList.add('is-open');
      overlay.classList.add('is-open');
      overlay.focus({ preventScroll: true });
    });
  }

  function closeOverlay(overlay = activeOverlay, restoreFocus = true) {
    if (!overlay) return;
    overlay.classList.remove('is-open');
    activeOverlay = null;
    const scrimStillNeeded = $$('.sheet.is-open, .modal.is-open').length > 0;
    if (!scrimStillNeeded) el.scrim.classList.remove('is-open');

    if (overlay === el.sheet) {
      activeBenefitId = null;
      if (location.hash) history.replaceState(null, '', location.pathname + location.search);
    }

    closeTimer = setTimeout(() => {
      overlay.hidden = true;
      if (!$$('.sheet.is-open, .modal.is-open').length) {
        el.scrim.hidden = true;
        document.body.classList.remove('is-locked');
      }
    }, reduceMotion ? 0 : 300);

    if (restoreFocus && lastFocused && document.contains(lastFocused)) {
      lastFocused.focus({ preventScroll: true });
    }
  }

  function onKeydown(event) {
    if (!activeOverlay) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      closeOverlay();
      return;
    }
    if (event.key !== 'Tab') return;
    const parts = overlayParts(activeOverlay);
    if (!parts.length) return;
    const first = parts[0];
    const last = parts[parts.length - 1];
    if (event.shiftKey && (document.activeElement === first || document.activeElement === activeOverlay)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  /* ---------------------------------------------------------------- 토스트 */
  let toastTimer = 0;
  function toast(message) {
    el.toastText.textContent = message;
    el.toast.classList.add('is-open');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.toast.classList.remove('is-open'), 2600);
  }

  function announce(message) {
    el.liveRegion.textContent = '';
    setTimeout(() => { el.liveRegion.textContent = message; }, 30);
  }

  function celebrate(anchor) {
    if (reduceMotion || !anchor || !anchor.getBoundingClientRect) return;
    const rect = anchor.getBoundingClientRect();
    if (!rect.width) return;
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const colors = ['#ff6a3d', '#ffb26b', '#6a5cff', '#0f9f6e', '#ffd166', '#ff7aa8'];
    for (let i = 0; i < 14; i += 1) {
      const bit = document.createElement('i');
      const angle = (Math.PI * 2 * i) / 14 + Math.random() * 0.4;
      const dist = 52 + Math.random() * 74;
      bit.style.cssText = [
        `left:${cx}px`, `top:${cy}px`,
        `background:${colors[i % colors.length]}`,
        '--x0:0px', '--y0:0px',
        `--x1:${(Math.cos(angle) * dist).toFixed(1)}px`,
        `--y1:${(Math.sin(angle) * dist + 46).toFixed(1)}px`,
        `--rot:${Math.round(Math.random() * 720 - 360)}deg`,
        `--life:${Math.round(880 + Math.random() * 420)}ms`
      ].join(';');
      el.confetti.appendChild(bit);
      setTimeout(() => bit.remove(), 1400);
    }
  }

  /* ------------------------------------------------------------ 조건 모달 */
  function renderSettingsControls() {
    el.monthGrid.innerHTML = Array.from({ length: 12 }, (_, i) => i + 1)
      .map((m) => `<button type="button" class="month" data-month="${m}" aria-pressed="${state.birthMonth === m}">${m}월</button>`)
      .join('') +
      `<button type="button" class="month month--wide" data-month="0" aria-pressed="${!state.birthMonth}">선택 안 함</button>`;

    const carriers = [{ id: '', label: '없음' }, ...data.carriers.map((c) => ({ id: c.id, label: c.label }))];
    el.carrierSeg.innerHTML = carriers.map((c) =>
      `<button type="button" class="segmented__btn" data-carrier="${c.id}" aria-pressed="${(state.carrier || '') === c.id}">${esc(c.label)}</button>`
    ).join('');

    const ranks = [{ v: '', label: '모름' }, { v: '0', label: '일반' }, { v: '1', label: '실버·골드' }, { v: '2', label: 'VIP' }, { v: '3', label: 'VVIP' }];
    el.rankSeg.innerHTML = ranks.map((r) =>
      `<button type="button" class="chip-toggle" data-rank="${r.v}" aria-pressed="${String(state.rank ?? '') === r.v}">${esc(r.label)}</button>`
    ).join('');

    el.membershipChips.innerHTML = data.memberships.map((m) => {
      const on = state.memberships.includes(m.id);
      return `<button type="button" class="chip-toggle" data-membership="${m.id}" aria-pressed="${on}">
        ${icon('check')}${esc(m.label)} <small>${esc(m.note)}</small>
      </button>`;
    }).join('');
  }

  function bindSettings() {
    el.monthGrid.addEventListener('click', (event) => {
      const btn = event.target.closest('[data-month]');
      if (!btn) return;
      const month = Number(btn.dataset.month);
      state.birthMonth = month === 0 || state.birthMonth === month ? null : month;
      $$('[data-month]', el.monthGrid).forEach((node) => {
        node.setAttribute('aria-pressed', String(Number(node.dataset.month) === (state.birthMonth || 0)));
      });
      saveState();
      renderAll();
    });

    el.carrierSeg.addEventListener('click', (event) => {
      const btn = event.target.closest('[data-carrier]');
      if (!btn) return;
      const id = btn.dataset.carrier || null;
      state.carrier = state.carrier === id ? null : id;
      if (!state.carrier) state.rank = null;
      saveState();
      renderSettingsControls();
      renderAll();
    });

    el.rankSeg.addEventListener('click', (event) => {
      const btn = event.target.closest('[data-rank]');
      if (!btn) return;
      const value = btn.dataset.rank === '' ? null : Number(btn.dataset.rank);
      state.rank = state.rank === value ? null : value;
      saveState();
      renderSettingsControls();
      renderAll();
    });

    el.membershipChips.addEventListener('click', (event) => {
      const btn = event.target.closest('[data-membership]');
      if (!btn) return;
      const id = btn.dataset.membership;
      const idx = state.memberships.indexOf(id);
      if (idx === -1) state.memberships.push(id);
      else state.memberships.splice(idx, 1);
      saveState();
      btn.setAttribute('aria-pressed', String(idx === -1));
      renderAll();
    });

    el.resetSettings.addEventListener('click', () => {
      state.birthMonth = null;
      state.carrier = null;
      state.rank = null;
      state.memberships = [];
      saveState();
      renderSettingsControls();
      renderAll();
      toast('내 조건을 초기화했어요');
    });
  }

  /* -------------------------------------------------------------- 제보 모달 */
  function composeReport() {
    const title = el.reportTitleInput.value.trim();
    const url = el.reportUrlInput.value.trim();
    const desc = el.reportDescInput.value.trim();
    return [
      '[오늘 뭐 받지? 혜택 제보]',
      `혜택: ${title || '(이름 없음)'}`,
      url ? `링크: ${url}` : null,
      desc ? `설명: ${desc}` : null,
      `보낸 날짜: ${NOW.getFullYear()}-${String(CURRENT_MONTH).padStart(2, '0')}-${String(NOW.getDate()).padStart(2, '0')}`
    ].filter(Boolean).join('\n');
  }

  async function copyText(text) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (err) { /* fallback below */ }

    try {
      const area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.cssText = 'position:fixed;top:-1000px;opacity:0';
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand('copy');
      area.remove();
      return ok;
    } catch (err) {
      return false;
    }
  }

  async function handleCopyReport() {
    const title = el.reportTitleInput.value.trim();
    const desc = el.reportDescInput.value.trim();
    if (!title && !desc) {
      toast('제보할 혜택 이름을 먼저 적어주세요');
      el.reportTitleInput.focus();
      return;
    }
    const ok = await copyText(composeReport());
    if (ok) {
      toast('복사했어요. 카톡이나 메일로 붙여넣어 주세요');
      closeOverlay(el.reportModal);
      el.reportTitleInput.value = '';
      el.reportUrlInput.value = '';
      el.reportDescInput.value = '';
    } else {
      toast('복사가 막혔어요. 내용을 직접 선택해 주세요');
    }
  }

  /* ----------------------------------------------------------------- 검색 */
  function bindSearch() {
    const run = debounce(() => {
      state.query = el.searchInput.value;
      saveState();
      renderList();
    }, 130);

    el.searchInput.addEventListener('input', () => {
      el.searchClear.hidden = !el.searchInput.value;
      run();
    });

    el.searchInput.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && el.searchInput.value) {
        event.preventDefault();
        el.searchInput.value = '';
        state.query = '';
        el.searchClear.hidden = true;
        saveState();
        renderList();
      }
    });

    el.searchClear.addEventListener('click', () => {
      el.searchInput.value = '';
      state.query = '';
      el.searchClear.hidden = true;
      saveState();
      renderList();
      el.searchInput.focus();
    });

    el.nowFilter.addEventListener('click', () => {
      state.nowOnly = !state.nowOnly;
      el.nowFilter.setAttribute('aria-pressed', String(state.nowOnly));
      saveState();
      renderList();
    });
  }

  function bindTabs() {
    el.tabs.addEventListener('click', (event) => {
      const tab = event.target.closest('[data-category]');
      if (!tab) return;
      selectCategory(tab.dataset.category);
    });

    el.tabs.addEventListener('keydown', (event) => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
      const tabs = $$('[data-category]', el.tabs);
      const current = tabs.findIndex((t) => t.dataset.category === state.category);
      let next = current;
      if (event.key === 'ArrowLeft') next = (current - 1 + tabs.length) % tabs.length;
      if (event.key === 'ArrowRight') next = (current + 1) % tabs.length;
      if (event.key === 'Home') next = 0;
      if (event.key === 'End') next = tabs.length - 1;
      event.preventDefault();
      selectCategory(tabs[next].dataset.category, true);
    });
  }

  function selectCategory(category, focus = false) {
    state.category = category;
    saveState();
    renderTabs();
    renderList();
    const tab = $(`#tab-${category}`, el.tabs);
    if (tab && focus) tab.focus();
  }

  /* ----------------------------------------------------------- 목록 이벤트 */
  function bindList() {
    el.listMount.addEventListener('click', (event) => {
      const check = event.target.closest('[data-check]');
      if (check) {
        event.preventDefault();
        event.stopPropagation();
        toggleCheck(check.dataset.check, check);
        return;
      }
      const open = event.target.closest('[data-open]');
      if (open) {
        event.preventDefault();
        openDetail(open.dataset.open);
        return;
      }
      const action = event.target.closest('[data-action]');
      if (action) {
        if (action.dataset.action === 'clear-search') {
          el.searchInput.value = '';
          state.query = '';
          el.searchClear.hidden = true;
          saveState();
          renderList();
        }
        if (action.dataset.action === 'open-settings') openOverlay(el.settingsModal);
      }
    });

    el.sheetBody.addEventListener('click', (event) => {
      const check = event.target.closest('[data-check]');
      if (check) { event.preventDefault(); toggleCheck(check.dataset.check, check); }
    });

    el.sheetFoot.addEventListener('click', (event) => {
      const check = event.target.closest('[data-check]');
      if (check) { event.preventDefault(); toggleCheck(check.dataset.check, check); }
    });
  }

  /* ------------------------------------------------------------------ 공유 */
  async function shareActive() {
    const b = data.benefits.find((x) => x.id === activeBenefitId);
    if (!b) return;
    const url = `${location.origin}${location.pathname}#${encodeURIComponent(b.id)}`;
    const text = `${b.brand} — ${b.title}\n${b.value_won > 0 ? `약 ${won(b.value_won)} 상당 ` : ''}공짜 혜택이에요.`;
    if (navigator.share) {
      try {
        await navigator.share({ title: `${b.title} | 오늘 뭐 받지?`, text, url });
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }
    const ok = await copyText(`${text}\n${url}`);
    toast(ok ? '링크를 복사했어요' : '공유가 막혔어요. 주소창의 링크를 복사해 주세요');
  }

  /* ------------------------------------------------------------------ 테마 */
  function applyTheme(theme, persist = true) {
    document.documentElement.dataset.theme = theme;
    const isDark = theme === 'dark';
    el.themeBtn.setAttribute('aria-pressed', String(isDark));
    el.themeBtn.setAttribute('aria-label', isDark ? '라이트 모드로 전환' : '다크 모드로 전환');
    el.themeIcon.innerHTML = `<use href="#i-${isDark ? 'sun' : 'moon'}"></use>`;
    $$('meta[name="theme-color"]').forEach((meta) => {
      meta.setAttribute('content', isDark ? '#0d0f13' : '#f3f4f6');
    });
    if (persist) {
      try { localStorage.setItem(THEME_KEY, theme); } catch (err) { /* noop */ }
    }
  }

  function initTheme() {
    let saved = null;
    try { saved = localStorage.getItem(THEME_KEY); } catch (err) { /* noop */ }
    const theme = saved || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    applyTheme(theme, false);
    el.themeBtn.addEventListener('click', () => {
      applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
    });
  }

  /* ------------------------------------------------------------ PWA 설치 */
  let deferredPrompt = null;

  function initInstall() {
    const standalone = window.matchMedia('(display-mode: standalone)').matches ||
      window.navigator.standalone === true;
    if (standalone) {
      el.installBtn.hidden = true;
      return;
    }

    window.addEventListener('beforeinstallprompt', (event) => {
      event.preventDefault();
      deferredPrompt = event;
      el.installBtn.hidden = false;
    });

    window.addEventListener('appinstalled', () => {
      deferredPrompt = null;
      el.installBtn.hidden = true;
      toast('홈 화면에 추가했어요. 앱처럼 열려요');
    });

    el.installBtn.addEventListener('click', async () => {
      if (deferredPrompt) {
        deferredPrompt.prompt();
        try { await deferredPrompt.userChoice; } catch (err) { /* noop */ }
        deferredPrompt = null;
        el.installBtn.hidden = true;
        return;
      }
      const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
      toast(isIOS
        ? 'Safari 공유 버튼 → 홈 화면에 추가를 눌러주세요'
        : '브라우저 메뉴에서 홈 화면에 추가를 선택해 주세요');
    });
  }

  function initServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').catch(() => { /* 오프라인 캐시는 없어도 동작 */ });
    });
  }

  /* -------------------------------------------------------------- 데이터 */
  function normalize() {
    if (!data || !Array.isArray(data.benefits)) throw new Error('benefits.json 형식이 올바르지 않아요');
    data.memberships = data.memberships || [];
    data.carriers = data.carriers || [];
    data.ranks = data.ranks || [];

    const ids = new Set(data.benefits.map((b) => b.id));
    state.checked = state.checked.filter((id) => ids.has(id));
    state.memberships = state.memberships.filter((id) => data.memberships.some((m) => m.id === id));
    saveState();

    el.totalCount.textContent = data.benefits.length;
    if (data.updated_at) {
      const [y, m, d] = data.updated_at.split('-').map(Number);
      el.updatedAt.dateTime = data.updated_at;
      el.updatedAt.textContent = `${y}년 ${m}월 ${d}일`;
      el.todayLabel.textContent = `기준 ${y}년 ${m}월 ${d}일 확인 · 공식 안내 기준`;
    } else {
      el.todayLabel.textContent = '오늘의 무료 혜택 · 공식 안내 기준';
    }
  }

  async function loadData() {
    el.skeleton.classList.remove('hidden');
    el.listMount.innerHTML = '';
    el.resultCount.textContent = '–';
    try {
      const response = await fetch(DATA_URL, { cache: 'no-cache' });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      data = await response.json();
      normalize();
      el.skeleton.classList.add('hidden');
      renderSettingsControls();
      lastSavedValue = 0;
      renderAll();
      openFromHash();
    } catch (err) {
      el.skeleton.classList.add('hidden');
      el.listMount.innerHTML = emptyState(
        'error',
        '혜택 목록을 불러오지 못했어요',
        '네트워크가 잠시 끊겼거나 파일을 찾지 못했어요. 다시 시도해 주세요.',
        '<button type="button" class="btn btn--brand" data-action="retry">다시 불러오기</button>'
      );
      el.listMount.querySelector('[data-action="retry"]')?.addEventListener('click', loadData);
      el.resultCount.textContent = '0건';
    }
  }

  function openFromHash() {
    const id = decodeURIComponent(location.hash.replace('#', ''));
    if (id && data && data.benefits.some((b) => b.id === id)) {
      openDetail(id);
    }
  }

  /* ------------------------------------------------------------------ 초기화 */
  function init() {
    initTheme();
    initInstall();
    initServiceWorker();

    bindSearch();
    bindTabs();
    bindElig();
    bindList();
    bindSettings();

    el.openSettings.addEventListener('click', () => openOverlay(el.settingsModal));
    el.reportBtn.addEventListener('click', () => openOverlay(el.reportModal));
    el.copyReport.addEventListener('click', handleCopyReport);
    el.sheetShare.addEventListener('click', shareActive);

    el.scrim.addEventListener('click', () => closeOverlay());
    $$('[data-close]').forEach((btn) => {
      btn.addEventListener('click', () => closeOverlay(btn.closest('.sheet, .modal')));
    });
    document.addEventListener('keydown', onKeydown);

    el.searchInput.value = state.query || '';
    el.searchClear.hidden = !el.searchInput.value;
    el.nowFilter.setAttribute('aria-pressed', String(!!state.nowOnly));

    window.addEventListener('hashchange', () => {
      const id = decodeURIComponent(location.hash.replace('#', ''));
      if (id && data && data.benefits.some((b) => b.id === id)) openDetail(id);
      else if (!id && activeOverlay === el.sheet) closeOverlay(el.sheet, false);
    });

    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onMotionChange = (event) => { reduceMotion = event.matches; };
    if (mq.addEventListener) mq.addEventListener('change', onMotionChange);

    loadData();

    if (new URLSearchParams(location.search).get('settings') === '1') {
      setTimeout(() => {
        if (data) openOverlay(el.settingsModal);
        history.replaceState(null, '', location.pathname + location.hash);
      }, 400);
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
