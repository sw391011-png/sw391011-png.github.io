/* 웹서비스 통합 관리 대시보드 v2 */
(function () {
  'use strict';

  var C = window.HUB_CATALOG;
  var LS = 'hubDashboard.v2';

  var CATS = {
    fin:     { name: '금융·계산',       color: '#7aa2ff' },
    shop:    { name: '쇼핑·혜택',       color: '#f0a4ff' },
    life:    { name: '생활·체크리스트', color: '#5eead4' },
    invest:  { name: '투자·시세',       color: '#ffd166' },
    ai:      { name: 'AI·메모·업무',    color: '#a78bfa' },
    manage:  { name: '관리',            color: '#9aa9c0' }
  };
  var STATUS = {
    live: { label: '운영 중' },
    fix:  { label: '수정 중' },
    hold: { label: '보류' }
  };
  var CAT_ORDER = ['fin', 'shop', 'life', 'invest', 'ai', 'manage'];

  var state = {
    ov: {}, custom: [], checks: {}, fav: [],
    ui: { q: '', cat: '', status: '', tags: [], view: 'card' },
    tblSort: { key: '', dir: 1 },
    sel: {}
  };
  var nodes = Object.create(null);   // id -> { svc, el, ... }
  var order  = Object.create(null);

  /* ───────── 저장 ───────── */
  function load() {
    try {
      var raw = localStorage.getItem(LS);
      if (!raw) return;
      var p = JSON.parse(raw);
      if (p && typeof p === 'object') {
        state.ov     = p.ov && typeof p.ov === 'object' ? p.ov : {};
        state.custom = Array.isArray(p.custom) ? p.custom : [];
        state.checks = p.checks && typeof p.checks === 'object' ? p.checks : {};
        state.fav    = Array.isArray(p.fav) ? p.fav : [];
        if (p.ui && typeof p.ui === 'object') {
          state.ui.q      = typeof p.ui.q === 'string' ? p.ui.q : '';
          state.ui.cat    = typeof p.ui.cat === 'string' ? p.ui.cat : '';
          state.ui.status = typeof p.ui.status === 'string' ? p.ui.status : '';
          state.ui.tags   = Array.isArray(p.ui.tags) ? p.ui.tags : [];
          state.ui.view   = p.ui.view === 'table' ? 'table' : 'card';
        }
        if (p.tblSort && typeof p.tblSort === 'object') {
          state.tblSort.key = typeof p.tblSort.key === 'string' ? p.tblSort.key : '';
          state.tblSort.dir = p.tblSort.dir === -1 ? -1 : 1;
        }
      }
    } catch (e) { /* 저장소를 못 읽어도 기본 카탈로그로 동작 */ }
  }
  var saveTimer = null;
  function save(now) {
    if (now) { write(); return; }
    clearTimeout(saveTimer);
    saveTimer = setTimeout(write, 260);
  }
  function write() {
    var payload = {
      ov: state.ov, custom: state.custom, checks: state.checks, fav: state.fav,
      ui: state.ui, tblSort: state.tblSort
    };
    try { localStorage.setItem(LS, JSON.stringify(payload)); }
    catch (e) { toast('저장 공간이 부족해 변경을 저장하지 못했습니다'); }
  }

  /* ───────── 데이터 ───────── */
  function statusOf(s) {
    if (state.ov[s.id] && state.ov[s.id].status) return state.ov[s.id].status;
    return s.status || 'live';
  }
  function memoOf(s) {
    var o = state.ov[s.id];
    if (o && Object.prototype.hasOwnProperty.call(o, 'memo')) return o.memo;
    return s.memo || '';
  }
  function adsOf(s) {
    var o = state.ov[s.id];
    if (o && typeof o.ads === 'boolean') return o.ads;
    return !!s.ads;
  }
  function nameOf(s) {
    var o = state.ov[s.id];
    return (o && o.name) || s.name;
  }
  function urlOf(s) {
    if (s.custom) return s.url;
    if (s.url) return s.url;
    if (s.id === 'life-tools-kr') return C.base + '/life-tools-kr/';
    return C.base + '/' + s.id + '/';
  }
  function visitKey(s) {
    if (s.custom) return '';
    return s.visit || s.id;
  }
  function repoUrl(s) {
    if (s.custom) return '';
    if (s.repo === 'terms') return C.repos.terms;
    if (s.repo === 'life')  return C.repos.life;
    return C.repos.root + '/tree/main/' + (s.gh || s.id);
  }
  function blogOf(s) {
    if (s.custom) return s.blogUrl ? { name: '연결 글', url: s.blogUrl } : null;
    if (!s.blog) return null;
    var b = C.blogs[s.blog.kind] || { name: '블로그', url: '' };
    return { name: b.name, url: s.blog.url || b.url };
  }
  function allServices() {
    var list = C.services.map(function (s) { return Object.assign({}, s); });
    state.custom.forEach(function (c) {
      list.push(Object.assign({}, c, { custom: true, status: c.status || 'live' }));
    });
    return list;
  }
  function svcById(id) {
    var n = nodes[id];
    return n ? n.svc : null;
  }
  function isFav(id) { return state.fav.indexOf(id) > -1; }
  function favRank(id) {
    var i = state.fav.indexOf(id);
    return i === -1 ? 1e6 : i;
  }
  function toggleFav(id) {
    var i = state.fav.indexOf(id);
    if (i > -1) state.fav.splice(i, 1);
    else state.fav.push(id);
    save(true);
    paintFav(id);
    applyFilters();
    return i === -1;
  }
  function paintFav(id) {
    var n = nodes[id];
    if (!n) return;
    var on = isFav(id);
    if (n.pin) {
      n.pin.classList.toggle('is-on', on);
      n.pin.setAttribute('aria-pressed', String(on));
      n.pin.title = on ? '상단 고정 해제' : '상단 고정';
    }
    if (n.pin2) {
      n.pin2.classList.toggle('is-on', on);
      n.pin2.setAttribute('aria-pressed', String(on));
      n.pin2.title = on ? '상단 고정 해제' : '상단 고정';
    }
    if (n.row) n.row.classList.toggle('is-fav', on);
    if (n.ribbon) n.ribbon.hidden = !on;
  }

  /* ───────── 유틸 ───────── */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function fmtTime(ts) {
    if (!ts) return '';
    var d = new Date(ts);
    return pad(d.getMonth() + 1) + '/' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }
  function fmtStamp(d) {
    d = d || new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' +
           pad(d.getHours()) + ':' + pad(d.getMinutes());
  }
  function vnum(v) {
    var n = Number(v);
    if (!isFinite(n)) n = 0;
    return n.toLocaleString('ko-KR');
  }
  function shortUrl(u) { return String(u).replace(/^https?:\/\//, ''); }

  var toastTimer = null;
  function toast(msg) {
    var t = $('#toast');
    t.textContent = msg;
    t.hidden = false;
    requestAnimationFrame(function () { t.classList.add('show'); });
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      t.classList.remove('show');
      setTimeout(function () { t.hidden = true; }, 200);
    }, 2200);
  }

  function legacyCopy(text) {
    return new Promise(function (resolve, reject) {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-1000px';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      try { document.execCommand('copy') ? resolve() : reject(new Error('copy failed')); }
      catch (e) { reject(e); }
      document.body.removeChild(ta);
    });
  }
  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).catch(function () { return legacyCopy(text); });
    }
    return legacyCopy(text);
  }
  function copyUrl(svc) {
    copyText(urlOf(svc)).then(function () { toast('주소를 복사했습니다'); })
      .catch(function () { toast('복사하지 못했습니다 — 주소를 직접 선택해 주세요'); });
  }

  var ICON = {
    pin: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17v5"/><path d="M9 3h6l-1 5 3 3v3H7v-3l3-3-1-5z"/></svg>',
    copy: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h8"/></svg>',
    qr: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><path d="M14 14h3v3h-3zM20 14v3M14 20h3M20 20h1"/></svg>',
    gh: '<svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor"><path d="M12 2a10 10 0 0 0-3.16 19.49c.5.09.68-.22.68-.48v-1.7c-2.78.6-3.37-1.34-3.37-1.34-.45-1.16-1.11-1.47-1.11-1.47-.91-.62.07-.6.07-.6 1 .07 1.53 1.03 1.53 1.03.89 1.53 2.34 1.09 2.91.83.09-.65.35-1.09.63-1.34-2.22-.25-4.56-1.11-4.56-4.94 0-1.09.39-1.98 1.03-2.68-.1-.25-.45-1.27.1-2.65 0 0 .84-.27 2.75 1.02a9.4 9.4 0 0 1 5 0c1.91-1.29 2.75-1.02 2.75-1.02.55 1.38.2 2.4.1 2.65.64.7 1.03 1.59 1.03 2.68 0 3.84-2.34 4.68-4.57 4.93.36.31.68.92.68 1.86v2.75c0 .27.18.58.69.48A10 10 0 0 0 12 2z"/></svg>',
    ext: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4h6v6"/><path d="M20 4 11 13"/><path d="M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5"/></svg>'
  };

  /* ───────── 카드 ───────── */
  function buildCard(svc) {
    var id = svc.id;
    var url = urlOf(svc);
    var card = el('article', 'card');
    card.dataset.id = id;

    /* 머리: 선택 · 고정 · 상태 */
    var head = el('div', 'card-head');
    var cb = el('input', 'pick');
    cb.type = 'checkbox';
    cb.setAttribute('aria-label', nameOf(svc) + ' 선택');
    cb.checked = !!state.sel[id];
    cb.addEventListener('change', function () { setSelected(id, cb.checked); });

    var pin = el('button', 'pin');
    pin.type = 'button';
    pin.innerHTML = ICON.pin;
    pin.setAttribute('aria-pressed', String(isFav(id)));
    pin.setAttribute('aria-label', nameOf(svc) + ' 상단 고정');
    pin.addEventListener('click', function () {
      var on = toggleFav(id);
      toast(on ? '"' + nameOf(svc) + '" 상단 고정' : '고정을 해제했습니다');
    });

    var sw = el('span', 'status-wrap');
    var sel = el('select', 'status-select');
    sel.setAttribute('aria-label', nameOf(svc) + ' 운영 상태');
    ['live', 'fix', 'hold'].forEach(function (k) {
      var o = el('option', null, STATUS[k].label);
      o.value = k;
      sel.appendChild(o);
    });
    sel.value = statusOf(svc);
    sel.dataset.s = statusOf(svc);
    sw.appendChild(sel);

    head.appendChild(cb);
    head.appendChild(pin);
    head.appendChild(el('span', 'card-head-gap'));
    head.appendChild(sw);
    card.appendChild(head);

    /* 제목 */
    var titles = el('div', 'titles');
    var h3 = el('h3', null, nameOf(svc));
    titles.appendChild(h3);
    if (svc.desc) titles.appendChild(el('p', 'desc', svc.desc));
    card.appendChild(titles);

    /* 배지 */
    var badges = el('div', 'badges');
    var visBadge = el('span', 'badge vis', '오늘 – ');
    visBadge.hidden = !visitKey(svc);
    var catBadge = el('span', 'badge cat', CATS[svc.cat] ? CATS[svc.cat].name : '기타');
    catBadge.style.setProperty('--c', CATS[svc.cat] ? CATS[svc.cat].color : '#889');
    var adsBadge = el('span', 'badge ads', '애드센스');
    var autoBadge = svc.auto ? el('span', 'badge auto', '자동 갱신') : null;
    if (autoBadge) autoBadge.title = svc.auto;
    var blog = blogOf(svc);
    var blogBadge = blog ? el('span', 'badge blog', '블로그') : null;
    if (blogBadge) blogBadge.title = blog.name;
    var mineBadge = svc.custom ? el('span', 'badge mine', '직접 추가') : null;
    if (!adsOf(svc)) adsBadge.hidden = true;
    badges.appendChild(visBadge);
    badges.appendChild(catBadge);
    badges.appendChild(adsBadge);
    if (autoBadge) badges.appendChild(autoBadge);
    if (blogBadge) badges.appendChild(blogBadge);
    if (mineBadge) badges.appendChild(mineBadge);
    card.appendChild(badges);

    /* 응답 상태 */
    var check = el('div', 'checkline');
    var dot = el('span', 'dot');
    var ms = el('span', 'ms', '미확인');
    var when = el('span', 'when');
    check.appendChild(dot);
    check.appendChild(ms);
    check.appendChild(when);
    card.appendChild(check);

    /* 주소 */
    var urow = el('div', 'urlrow');
    var code = el('code', null, shortUrl(url));
    code.title = url;
    var copyBtn = el('button', 'copy-mini');
    copyBtn.type = 'button';
    copyBtn.setAttribute('aria-label', '주소 복사');
    copyBtn.title = '주소 복사';
    copyBtn.innerHTML = ICON.copy;
    copyBtn.addEventListener('click', function () { copyUrl(svc); });
    urow.appendChild(code);
    urow.appendChild(copyBtn);
    card.appendChild(urow);

    /* 액션 */
    var acts = el('div', 'actions');
    var open = el('a', 'act primary', '라이브 열기');
    open.href = url; open.target = '_blank'; open.rel = 'noopener noreferrer';
    acts.appendChild(open);

    var qrBtn = el('button', 'act', 'QR');
    qrBtn.type = 'button';
    qrBtn.title = '휴대폰으로 열기 (QR 코드)';
    qrBtn.insertAdjacentHTML('afterbegin', ICON.qr + ' ');
    qrBtn.addEventListener('click', function () { openQR(svc); });
    acts.appendChild(qrBtn);

    var codeLink = repoUrl(svc);
    if (codeLink) {
      var gh = el('a', 'act', '코드');
      gh.href = codeLink; gh.target = '_blank'; gh.rel = 'noopener noreferrer';
      gh.title = 'GitHub 폴더 열기';
      acts.appendChild(gh);
    }
    if (blog) {
      var bl = el('a', 'act', '연결 글');
      bl.href = blog.url; bl.target = '_blank'; bl.rel = 'noopener noreferrer';
      bl.title = blog.name;
      acts.appendChild(bl);
    }
    var probe = el('button', 'act', '상태 확인');
    probe.type = 'button';
    acts.appendChild(probe);
    var memoBtn = el('button', 'act', '메모');
    memoBtn.type = 'button';
    acts.appendChild(memoBtn);
    if (svc.custom) {
      var del = el('button', 'act danger', '삭제');
      del.type = 'button';
      acts.appendChild(del);
      del.addEventListener('click', function () { removeCustom(svc); });
    }
    card.appendChild(acts);

    /* 메모 */
    var wrap = el('div', 'memo-wrap');
    var toggle = el('button', 'memo-toggle');
    toggle.type = 'button';
    toggle.setAttribute('aria-expanded', 'false');
    var dotM = el('span', 'has');
    var label = el('span', null, '관리 메모');
    var chev = el('span', 'chev', '▾');
    toggle.appendChild(dotM);
    toggle.appendChild(label);
    toggle.appendChild(chev);
    var preview = el('p', 'memo-preview');
    var ta = el('textarea', 'memo');
    ta.rows = 3;
    ta.placeholder = '수정할 점, 연동 글 주소, 다음 할 일 등을 적어 두세요 (자동 저장)';
    ta.value = memoOf(svc);
    ta.hidden = true;
    wrap.appendChild(toggle);
    wrap.appendChild(preview);
    wrap.appendChild(ta);
    card.appendChild(wrap);

    /* 동작 */
    function paintMemo() {
      var v = ta.value.trim();
      dotM.style.display = v ? '' : 'none';
      label.textContent = v ? '관리 메모 · 있음' : '관리 메모';
      preview.textContent = v;
      preview.hidden = !v || !ta.hidden;
    }
    function openMemo(force) {
      var show = force != null ? force : ta.hidden;
      ta.hidden = !show;
      toggle.setAttribute('aria-expanded', String(show));
      paintMemo();
      if (show) ta.focus();
    }
    toggle.addEventListener('click', function () { openMemo(); });
    memoBtn.addEventListener('click', function () { openMemo(true); });
    ta.addEventListener('input', function () {
      state.ov[id] = state.ov[id] || {};
      state.ov[id].memo = ta.value;
      paintMemo();
      save();
    });
    ta.addEventListener('blur', function () { save(true); });
    paintMemo();

    sel.addEventListener('change', function () {
      setStatus(id, sel.value);
      toast('"' + nameOf(svc) + '" → ' + STATUS[sel.value].label);
    });
    card.dataset.status = statusOf(svc);

    probe.addEventListener('click', function () {
      probeCheck(id, probe);
    });

    return {
      el: card,
      sel: sel, cb: cb, pin: pin,
      adsBadge: adsBadge, h3: h3,
      dot: dot, ms: ms, when: when, probe: probe,
      visBadge: visBadge, paintMemo: paintMemo, ta: ta
    };
  }

  /* ───────── 표 행 ───────── */
  function buildRow(svc) {
    var id = svc.id;
    var url = urlOf(svc);
    var tr = el('tr', 'row');
    tr.dataset.id = id;
    tr.dataset.status = statusOf(svc);

    var tdC = el('td', 'c-check');
    var cb = el('input', 'pick');
    cb.type = 'checkbox';
    cb.setAttribute('aria-label', nameOf(svc) + ' 선택');
    cb.checked = !!state.sel[id];
    cb.addEventListener('change', function () { setSelected(id, cb.checked); });
    tdC.appendChild(cb);
    tr.appendChild(tdC);

    var tdF = el('td', 'c-fav');
    var pin = el('button', 'pin');
    pin.type = 'button';
    pin.innerHTML = ICON.pin;
    pin.setAttribute('aria-pressed', String(isFav(id)));
    pin.setAttribute('aria-label', nameOf(svc) + ' 상단 고정');
    pin.addEventListener('click', function () {
      var on = toggleFav(id);
      toast(on ? '"' + nameOf(svc) + '" 상단 고정' : '고정을 해제했습니다');
    });
    tdF.appendChild(pin);
    tr.appendChild(tdF);

    var tdN = el('td', 'c-name');
    var a = el('a', 'row-name', nameOf(svc));
    a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer';
    tdN.appendChild(a);
    var sub = el('span', 'row-url', shortUrl(url));
    tdN.appendChild(sub);
    if (svc.desc) {
      var d = el('span', 'row-desc', svc.desc);
      tdN.appendChild(d);
    }
    tr.appendChild(tdN);

    var tdS = el('td', 'c-status');
    var sel = el('select', 'status-select');
    sel.setAttribute('aria-label', nameOf(svc) + ' 운영 상태');
    ['live', 'fix', 'hold'].forEach(function (k) {
      var o = el('option', null, STATUS[k].label);
      o.value = k;
      sel.appendChild(o);
    });
    sel.value = statusOf(svc);
    sel.dataset.s = statusOf(svc);
    sel.addEventListener('change', function () {
      setStatus(id, sel.value);
      toast('"' + nameOf(svc) + '" → ' + STATUS[sel.value].label);
    });
    tdS.appendChild(sel);
    tr.appendChild(tdS);

    var tdCat = el('td', 'c-cat');
    var catBadge = el('span', 'badge cat', CATS[svc.cat] ? CATS[svc.cat].name : '기타');
    catBadge.style.setProperty('--c', CATS[svc.cat] ? CATS[svc.cat].color : '#889');
    tdCat.appendChild(catBadge);
    tr.appendChild(tdCat);

    var tdToday = el('td', 'c-num', '–');
    var tdTotal = el('td', 'c-num c-total', '–');
    tr.appendChild(tdToday);
    tr.appendChild(tdTotal);

    var tdMs = el('td', 'c-ms', '–');
    tr.appendChild(tdMs);

    var tdA = el('td', 'c-act');
    var mini = function (cls, label, icon, fn) {
      var b = el('button', 'ibtn ' + cls);
      b.type = 'button';
      b.title = label;
      b.setAttribute('aria-label', label);
      b.innerHTML = icon;
      b.addEventListener('click', fn);
      return b;
    };
    var openB = el('a', 'ibtn');
    openB.href = url; openB.target = '_blank'; openB.rel = 'noopener noreferrer';
    openB.title = '라이브 열기';
    openB.setAttribute('aria-label', nameOf(svc) + ' 라이브 열기');
    openB.innerHTML = ICON.ext;
    tdA.appendChild(openB);
    tdA.appendChild(mini('', '주소 복사', ICON.copy, function () { copyUrl(svc); }));
    tdA.appendChild(mini('', 'QR 코드', ICON.qr, function () { openQR(svc); }));
    var ghUrl = repoUrl(svc);
    if (ghUrl) {
      var ghA = el('a', 'ibtn');
      ghA.href = ghUrl; ghA.target = '_blank'; ghA.rel = 'noopener noreferrer';
      ghA.title = 'GitHub 폴더';
      ghA.setAttribute('aria-label', 'GitHub 폴더 열기');
      ghA.innerHTML = ICON.gh;
      tdA.appendChild(ghA);
    }
    tr.appendChild(tdA);

    return { row: tr, cb: cb, pin: pin, sel: sel, cellToday: tdToday, cellTotal: tdTotal, cellMs: tdMs };
  }

  function render() {
    var grid = $('#grid');
    var body = $('#tblBody');
    grid.textContent = '';
    body.textContent = '';
    nodes = Object.create(null);
    var list = allServices();

    /* 카테고리 순 → 이름 순 기본 정렬 */
    var baseOrder = list.slice().sort(function (a, b) {
      var ca = CAT_ORDER.indexOf(a.cat), cb = CAT_ORDER.indexOf(b.cat);
      if (ca !== cb) return ca - cb;
      return nameOf(a).localeCompare(nameOf(b), 'ko');
    });
    baseOrder.forEach(function (s, i) { order[s.id] = i; });

    list.forEach(function (s) {
      var n = buildCard(s);
      n.svc = s;
      grid.appendChild(n.el);
      nodes[s.id] = n;
      var r = buildRow(s);
      r.svc = s;
      body.appendChild(r.row);
      nodes[s.id].row = r.row;
      nodes[s.id].cb2 = r.cb;
      nodes[s.id].pin2 = r.pin;
      nodes[s.id].sel2 = r.sel;
      nodes[s.id].cellToday = r.cellToday;
      nodes[s.id].cellTotal = r.cellTotal;
      nodes[s.id].cellMs = r.cellMs;
      paintFav(s.id);
    });

    $('#brandCount').textContent = list.length;
    updateStats();
    applyFilters();
    restoreChecks();
    paintVisits(VIS.data);
  }

  /* ───────── 상태/선택 ───────── */
  function setStatus(id, st) {
    var n = nodes[id];
    if (!n) return;
    state.ov[id] = state.ov[id] || {};
    state.ov[id].status = st;
    n.el.dataset.status = st;
    n.sel.value = st;
    n.sel.dataset.s = st;
    if (n.sel2) {
      n.sel2.value = st;
      n.sel2.dataset.s = st;
    }
    if (n.row) n.row.dataset.status = st;
    save(true);
    updateStats();
    applyFilters();
  }

  function setSelected(id, on, quiet) {
    if (on) state.sel[id] = true;
    else delete state.sel[id];
    var n = nodes[id];
    if (n) {
      if (n.cb) n.cb.checked = !!on;
      if (n.cb2) n.cb2.checked = !!on;
      if (n.row) n.row.classList.toggle('is-sel', !!on);
    }
    if (!quiet) paintBulk();
  }
  function selectedIds() { return Object.keys(state.sel); }
  function clearSel() {
    selectedIds().forEach(function (id) { setSelected(id, false, true); });
    state.sel = {};
    paintBulk();
  }
  function paintBulk() {
    var ids = selectedIds();
    var bar = $('#bulkBar');
    bar.hidden = ids.length === 0;
    $('#bulkCount').textContent = ids.length + '개 선택';
    document.body.classList.toggle('has-sel', ids.length > 0);
  }

  /* ───────── 필터/정렬 ───────── */
  function matches(svc) {
    var ui = state.ui;
    if (ui.cat && svc.cat !== ui.cat) return false;
    if (ui.status && statusOf(svc) !== ui.status) return false;
    var tags = ui.tags;
    if (tags.indexOf('fav') > -1 && !isFav(svc.id)) return false;
    if (tags.indexOf('ads') > -1 && !adsOf(svc)) return false;
    if (tags.indexOf('auto') > -1 && !svc.auto) return false;
    if (tags.indexOf('blog') > -1 && !blogOf(svc)) return false;
    if (tags.indexOf('custom') > -1 && !svc.custom) return false;
    var q = ui.q.trim().toLowerCase();
    if (!q) return true;
    var blog = blogOf(svc);
    var hay = [
      nameOf(svc), svc.desc || '', svc.id, urlOf(svc), memoOf(svc),
      CATS[svc.cat] ? CATS[svc.cat].name : '',
      STATUS[statusOf(svc)].label,
      blog ? blog.name + ' ' + blog.url : '',
      svc.auto || ''
    ].join(' ').toLowerCase();
    return q.split(/\s+/).every(function (t) { return hay.indexOf(t) > -1; });
  }

  function visOf(id) {
    var n = nodes[id];
    if (!n || !n.svc) return null;
    var d = VIS.data;
    if (!d || !d.bySite) return null;
    var key = visitKey(n.svc);
    if (!key) return null;
    return d.bySite[key] || null;
  }

  function applyFilters() {
    var shown = [];
    for (var id in nodes) {
      var n = nodes[id];
      var ok = matches(n.svc);
      n.el.hidden = false;
      n.el.classList.toggle('is-hidden', !ok);
      n.row.classList.toggle('is-hidden', !ok);
      if (ok) shown.push(n);
    }

    /* 카드 정렬: 즐겨찾기 먼저 → 선택한 정렬 */
    var mode = $('#sort').value;
    var ranked = shown.slice();
    ranked.sort(function (a, b) {
      var fa = favRank(a.svc.id), fb = favRank(b.svc.id);
      if (fa !== fb) return fa - fb;
      if (mode === 'name') return nameOf(a.svc).localeCompare(nameOf(b.svc), 'ko');
      if (mode === 'status') {
        var rank = { fix: 0, hold: 1, live: 2 };
        var ra = rank[statusOf(a.svc)], rb = rank[statusOf(b.svc)];
        if (ra !== rb) return ra - rb;
        return order[a.svc.id] - order[b.svc.id];
      }
      if (mode === 'slow') {
        var ca = state.checks[a.svc.id], cb = state.checks[b.svc.id];
        var ma = ca && ca.ms ? ca.ms : -1, mb = cb && cb.ms ? cb.ms : -1;
        if (mb !== ma) return mb - ma;
        return order[a.svc.id] - order[b.svc.id];
      }
      if (mode === 'visitors') {
        var va = visOf(a.svc.id), vb = visOf(b.svc.id);
        var pa = va ? (Number(va.today_pv) || 0) * 1000 + (Number(va.total_pv) || 0) / 1000 : -1;
        var pb = vb ? (Number(vb.today_pv) || 0) * 1000 + (Number(vb.total_pv) || 0) / 1000 : -1;
        if (pb !== pa) return pb - pa;
        return order[a.svc.id] - order[b.svc.id];
      }
      return order[a.svc.id] - order[b.svc.id];
    });
    ranked.forEach(function (n, i) { n.el.style.order = String(i); });

    /* 표 정렬 */
    var tk = state.tblSort.key;
    var rows = shown.slice();
    if (tk) {
      var dir = state.tblSort.dir;
      rows.sort(function (a, b) {
        var fa = favRank(a.svc.id), fb = favRank(b.svc.id);
        if (fa !== fb) return fa - fb;
        var r = 0;
        if (tk === 'name') r = nameOf(a.svc).localeCompare(nameOf(b.svc), 'ko');
        else if (tk === 'status') {
          var rank2 = { fix: 0, hold: 1, live: 2 };
          r = rank2[statusOf(a.svc)] - rank2[statusOf(b.svc)];
        } else if (tk === 'cat') {
          r = CAT_ORDER.indexOf(a.svc.cat) - CAT_ORDER.indexOf(b.svc.cat);
          if (r === 0) r = nameOf(a.svc).localeCompare(nameOf(b.svc), 'ko');
        } else if (tk === 'today' || tk === 'totalpv') {
          var va2 = visOf(a.svc.id), vb2 = visOf(b.svc.id);
          var fa2 = va2 ? Number(va2[tk === 'today' ? 'today_pv' : 'total_pv']) || 0 : 0;
          var fb2 = vb2 ? Number(vb2[tk === 'today' ? 'today_pv' : 'total_pv']) || 0 : 0;
          r = fa2 - fb2;
        } else if (tk === 'ms') {
          var ca2 = state.checks[a.svc.id], cb2 = state.checks[b.svc.id];
          r = ((ca2 && ca2.ms) || -1) - ((cb2 && cb2.ms) || -1);
        }
        if (r === 0) r = order[a.svc.id] - order[b.svc.id];
        return r * dir;
      });
    } else {
      rows.sort(function (a, b) {
        var fa = favRank(a.svc.id), fb = favRank(b.svc.id);
        if (fa !== fb) return fa - fb;
        return order[a.svc.id] - order[b.svc.id];
      });
    }
    rows.forEach(function (n, i) { n.row.style.order = String(i); });
    /* 표는 CSS order가 먹지 않으므로 DOM 순서를 직접 바꿉니다 */
    var tbody = $('#tblBody');
    if (tbody) rows.forEach(function (n) { tbody.appendChild(n.row); });

    /* 표 정렬 표시 */
    $$('.th-sort').forEach(function (b) {
      var on = b.dataset.sort === state.tblSort.key;
      b.classList.toggle('is-sorted', on);
      b.dataset.dir = on ? (state.tblSort.dir === 1 ? 'asc' : 'desc') : '';
    });

    $('#empty').hidden = shown.length > 0;
    var total = Object.keys(nodes).length;
    $('#resultCount').textContent = shown.length === total
      ? '전체 ' + total + '개'
      : shown.length + '개 표시 · 전체 ' + total + '개';
    $('#clearQ').hidden = !state.ui.q;
  }

  function updateStats() {
    var list = allServices();
    var c = { live: 0, fix: 0, hold: 0 };
    list.forEach(function (s) { c[statusOf(s)] = (c[statusOf(s)] || 0) + 1; });
    $('#statTotal').textContent = list.length;
    $('#statLive').textContent = c.live || 0;
    $('#statFix').textContent = c.fix || 0;
    $('#statHold').textContent = c.hold || 0;

    var bad = 0, checked = 0, last = 0;
    for (var id in state.checks) {
      var r = state.checks[id];
      if (!r) continue;
      checked++;
      if (r.ok === false) bad++;
      if (r.at > last) last = r.at;
    }
    $('#statBad').textContent = bad;
    var box = document.querySelector('.stat.s-check');
    box.classList.toggle('has-bad', bad > 0);
    $('#statChecked').textContent = checked
      ? (bad ? '응답 실패 ' + bad + '개 · ' + fmtTime(last) : checked + '개 확인 · ' + fmtTime(last))
      : '미확인';
  }

  /* ───────── 라이브 상태 체크 ───────── */
  function probeOnce(url, timeout) {
    var t0 = performance.now();
    var ctrl = new AbortController();
    var timer = setTimeout(function () { ctrl.abort(); }, timeout);
    return fetch(url, { mode: 'cors', cache: 'no-store', signal: ctrl.signal, redirect: 'follow' })
      .then(function (res) {
        clearTimeout(timer);
        return { ok: res.ok, code: res.status, ms: Math.round(performance.now() - t0), cors: true, at: Date.now() };
      })
      .catch(function (err) {
        clearTimeout(timer);
        if (err && err.name === 'AbortError') {
          return { ok: false, code: 0, ms: Math.round(performance.now() - t0), err: '시간 초과', at: Date.now() };
        }
        /* CORS 헤더가 없는 사이트: 응답 자체는 오는지 no-cors로 재확인 */
        var ctrl2 = new AbortController();
        var t2 = setTimeout(function () { ctrl2.abort(); }, timeout);
        return fetch(url, { mode: 'no-cors', cache: 'no-store', signal: ctrl2.signal })
          .then(function () {
            clearTimeout(t2);
            return { ok: true, code: 0, ms: Math.round(performance.now() - t0), cors: false, at: Date.now() };
          })
          .catch(function (e2) {
            clearTimeout(t2);
            return {
              ok: false, code: 0, ms: Math.round(performance.now() - t0),
              err: e2 && e2.name === 'AbortError' ? '시간 초과' : '연결 실패', at: Date.now()
            };
          });
      });
  }

  function paintCheck(id) {
    var n = nodes[id];
    if (!n) return;
    var r = state.checks[id];
    n.dot.className = 'dot';
    n.ms.style.color = '';
    if (!r) {
      n.ms.textContent = '미확인';
      n.when.textContent = '';
      if (n.cellMs) n.cellMs.textContent = '–';
      return;
    }
    if (r.ok) {
      n.dot.classList.add(r.cors === false ? 'warn' : 'ok');
      n.ms.textContent = (r.code ? r.code + ' · ' : '응답 · ') + r.ms + 'ms';
      n.when.textContent = r.cors === false ? 'CORS 제한 사이트' : fmtTime(r.at);
      if (n.cellMs) n.cellMs.textContent = (r.cors === false ? '응답 ' : '') + r.ms + 'ms';
    } else {
      n.dot.classList.add('bad');
      n.ms.textContent = r.err || '응답 실패';
      n.ms.style.color = '#f8a5a5';
      n.when.textContent = fmtTime(r.at);
      if (n.cellMs) {
        n.cellMs.textContent = r.err || '실패';
        n.cellMs.classList.add('is-bad');
      }
    }
    if (r.ok && n.cellMs) n.cellMs.classList.remove('is-bad');
  }

  function restoreChecks() {
    for (var id in state.checks) paintCheck(id);
  }

  var checking = false;
  function probeCheck(id, btn) {
    if (checking) return;
    var svc = svcById(id);
    if (!svc) return;
    if (btn) { btn.disabled = true; btn.textContent = '확인 중…'; }
    var n = nodes[id];
    n.dot.className = 'dot warn';
    n.ms.textContent = '확인 중…';
    n.ms.style.color = '';
    n.when.textContent = '';
    if (n.cellMs) n.cellMs.textContent = '확인 중…';
    probeOnce(urlOf(svc), 9000).then(function (r) {
      state.checks[id] = r;
      save();
      paintCheck(id);
      updateStats();
      if (btn) { btn.disabled = false; btn.textContent = '상태 확인'; }
    });
  }

  function checkAll() {
    if (checking) return;
    checking = true;
    var btn = $('#checkAll');
    var label = $('#checkAllLabel');
    btn.classList.add('is-busy');
    var list = allServices();
    var queue = list.slice();
    var done = 0;
    var bar = $('#progressBar');
    var fill = $('#progressFill');
    bar.hidden = false;
    fill.style.width = '2%';
    label.textContent = '확인 중 0/' + list.length;
    list.forEach(function (s) {
      var n = nodes[s.id];
      if (!n) return;
      n.dot.className = 'dot warn';
      n.ms.textContent = '확인 중…';
      n.ms.style.color = '';
      n.when.textContent = '';
    });

    function worker() {
      var s = queue.shift();
      if (!s) return Promise.resolve();
      return probeOnce(urlOf(s), 9000).then(function (r) {
        state.checks[s.id] = r;
        done++;
        paintCheck(s.id);
        label.textContent = '확인 중 ' + done + '/' + list.length;
        fill.style.width = Math.max(2, Math.round(done / list.length * 100)) + '%';
        return worker();
      });
    }
    var pool = [];
    for (var i = 0; i < 4; i++) pool.push(worker());
    Promise.all(pool).then(function () {
      checking = false;
      btn.classList.remove('is-busy');
      label.textContent = '전체 상태 체크';
      save(true);
      updateStats();
      applyFilters();
      setTimeout(function () { bar.hidden = true; fill.style.width = '0%'; }, 450);
      var bad = 0;
      list.forEach(function (s) { var r = state.checks[s.id]; if (r && r.ok === false) bad++; });
      toast(bad ? '점검 완료 — 응답 실패 ' + bad + '개' : '점검 완료 — 모두 정상 응답');
    });
  }

  /* ───────── 직접 추가/삭제 ───────── */
  function removeCustom(svc) {
    var ok = window.confirm('"' + nameOf(svc) + '" 카드를 목록에서 삭제할까요?\n(저장한 메모와 상태도 함께 사라집니다)');
    if (!ok) return;
    state.custom = state.custom.filter(function (c) { return c.id !== svc.id; });
    delete state.ov[svc.id];
    delete state.checks[svc.id];
    delete state.sel[svc.id];
    save(true);
    render();
    paintBulk();
    toast('삭제했습니다');
  }

  /* ───────── 백업 ───────── */
  function exportJson() {
    var payload = {
      app: 'web-service-hub',
      version: 3,
      exportedAt: new Date().toISOString(),
      services: allServices().map(function (s) {
        return {
          id: s.id, name: nameOf(s), url: urlOf(s), cat: s.cat,
          status: statusOf(s), ads: adsOf(s), memo: memoOf(s),
          blog: (blogOf(s) || {}).url || '', custom: !!s.custom
        };
      }),
      fav: state.fav,
      checks: state.checks
    };
    var blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    var a = document.createElement('a');
    var d = new Date();
    a.href = URL.createObjectURL(blob);
    a.download = 'hub-backup-' + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + '-' + pad(d.getHours()) + pad(d.getMinutes()) + '.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1500);
    toast('JSON 백업을 내려받았습니다');
  }

  function importJson(file) {
    var fr = new FileReader();
    fr.onload = function () {
      var data;
      try { data = JSON.parse(String(fr.result)); }
      catch (e) { toast('JSON을 읽지 못했습니다 (형식 오류)'); return; }
      if (!data || !Array.isArray(data.services)) { toast('이 대시보드의 백업 파일이 아닙니다'); return; }
      var ok = window.confirm(
        '백업 ' + data.services.length + '건을 불러옵니다.\n현재 메모·상태를 백업 내용으로 덮어쓸까요?'
      );
      if (!ok) return;
      var customs = [];
      data.services.forEach(function (s) {
        if (!s || !s.id) return;
        state.ov[s.id] = state.ov[s.id] || {};
        if (STATUS[s.status]) state.ov[s.id].status = s.status;
        if (typeof s.memo === 'string') state.ov[s.id].memo = s.memo;
        if (typeof s.ads === 'boolean') state.ov[s.id].ads = s.ads;
        if (s.custom) {
          customs.push({
            id: s.id, name: s.name || '이름 없음', url: s.url || '',
            cat: CATS[s.cat] ? s.cat : 'life', desc: '', ads: !!s.ads,
            blogUrl: s.blog || '', status: STATUS[s.status] ? s.status : 'live',
            memo: s.memo || '', added: C.updated
          });
        }
      });
      if (customs.length) {
        var known = {};
        state.custom.forEach(function (c) { known[c.id] = true; });
        customs.forEach(function (c) { if (!known[c.id]) state.custom.push(c); });
      }
      if (Array.isArray(data.fav)) state.fav = data.fav.slice();
      if (data.checks && typeof data.checks === 'object') state.checks = data.checks;
      save(true);
      render();
      toast('백업을 불러왔습니다');
    };
    fr.onerror = function () { toast('파일을 읽지 못했습니다'); };
    fr.readAsText(file);
  }

  function copyReport() {
    var list = allServices();
    var c = { live: 0, fix: 0, hold: 0 };
    list.forEach(function (s) { c[statusOf(s)]++; });
    var lines = [];
    lines.push('# 웹서비스 현황 리포트 — ' + fmtStamp());
    lines.push('');
    lines.push('- 전체 **' + list.length + '개** · 운영 중 ' + c.live + ' · 수정 중 ' + c.fix + ' · 보류 ' + c.hold);
    var adsN = list.filter(adsOf).length;
    var autoN = list.filter(function (s) { return !!s.auto; }).length;
    var blogN = list.filter(function (s) { return !!blogOf(s); }).length;
    lines.push('- 애드센스 슬롯 ' + adsN + '개 · 자동 갱신 ' + autoN + '개 · 블로그 연동 ' + blogN + '개');
    if (VIS.data) {
      lines.push('- 방문(오늘) UV ' + vnum(VIS.data.today_uv) + ' · PV ' + vnum(VIS.data.today_pv) +
                 ' / 누적 UV ' + vnum(VIS.data.total_uv) + ' · PV ' + vnum(VIS.data.total_pv));
    }
    var checked = 0, bad = [];
    for (var id in state.checks) {
      var r = state.checks[id];
      if (!r) continue;
      checked++;
      if (r.ok === false) bad.push(id);
    }
    lines.push('- 라이브 점검 ' + (checked ? checked + '개 확인 · 실패 ' + bad.length + '개' : '미실시'));
    lines.push('');

    var fixes = list.filter(function (s) { return statusOf(s) !== 'live'; });
    lines.push('## 점검 필요 (' + fixes.length + ')');
    if (!fixes.length) lines.push('- 없음');
    fixes.forEach(function (s) {
      var m = memoOf(s).replace(/\s+/g, ' ').trim();
      lines.push('- **' + nameOf(s) + '** [' + STATUS[statusOf(s)].label + '] ' + urlOf(s) + (m ? ' — ' + m : ''));
    });
    lines.push('');

    var memoed = list.filter(function (s) { return memoOf(s).trim() && statusOf(s) === 'live'; });
    if (memoed.length) {
      lines.push('## 메모 있는 운영 서비스 (' + memoed.length + ')');
      memoed.forEach(function (s) {
        lines.push('- ' + nameOf(s) + ' — ' + memoOf(s).replace(/\s+/g, ' ').trim());
      });
      lines.push('');
    }

    lines.push('## 전체 목록');
    CAT_ORDER.forEach(function (cat) {
      var group = list.filter(function (s) { return s.cat === cat; });
      if (!group.length) return;
      lines.push('');
      lines.push('### ' + CATS[cat].name + ' (' + group.length + ')');
      group.forEach(function (s) {
        var r2 = state.checks[s.id];
        var st = r2 ? (r2.ok ? (r2.ms + 'ms') : (r2.err || '실패')) : '미확인';
        lines.push('- ' + nameOf(s) + ' · ' + STATUS[statusOf(s)].label + ' · ' + urlOf(s) + ' · ' + st);
      });
    });
    lines.push('');
    lines.push('_생성: ' + location.href + '_');

    copyText(lines.join('\n')).then(function () {
      toast('요약 리포트를 클립보드에 복사했습니다');
    }).catch(function () {
      toast('복사하지 못했습니다');
    });
  }

  /* ───────── 모달 ───────── */
  function openAdd() {
    $('#addForm').reset();
    $('#fStatus').value = 'live';
    $('#addErr').hidden = true;
    $('#addModal').hidden = false;
    setTimeout(function () { $('#fName').focus(); }, 40);
  }
  function closeAdd() { $('#addModal').hidden = true; }

  function openQR(svc) {
    var url = urlOf(svc);
    $('#qrName').textContent = nameOf(svc);
    $('#qrUrl').textContent = url;
    var box = $('#qrBox');
    box.textContent = '';
    var svg = window.HubQR ? window.HubQR.svg(url, { size: 240 }) : '';
    if (svg) box.insertAdjacentHTML('afterbegin', svg);
    else box.textContent = 'QR을 만들지 못했습니다 — 주소를 복사해 주세요.';
    $('#qrModal').hidden = false;
    $('#qrCopy').onclick = function () { copyUrl(svc); };
    setTimeout(function () { var b = $('#qrModal [data-close="qr"].btn-primary'); if (b) b.focus(); }, 40);
  }
  function closeQR() { $('#qrModal').hidden = true; }

  function submitAdd(e) {
    e.preventDefault();
    var name = $('#fName').value.trim();
    var url = $('#fUrl').value.trim();
    var err = $('#addErr');
    if (!name) { err.textContent = '이름을 입력해 주세요.'; err.hidden = false; $('#fName').focus(); return; }
    var parsed;
    try { parsed = new URL(url); }
    catch (e1) { err.textContent = '주소가 올바르지 않습니다. https:// 로 시작하는 주소를 넣어 주세요.'; err.hidden = false; $('#fUrl').focus(); return; }
    if (!/^https?:$/.test(parsed.protocol)) {
      err.textContent = 'http 또는 https 주소만 등록할 수 있습니다.'; err.hidden = false; return;
    }
    var blog = $('#fBlog').value.trim();
    if (blog) {
      try { var b = new URL(blog); if (!/^https?:$/.test(b.protocol)) throw 0; }
      catch (e2) { err.textContent = '연결 글 주소가 올바르지 않습니다.'; err.hidden = false; return; }
    }
    var id = 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
    state.custom.push({
      id: id,
      name: name,
      url: parsed.href,
      cat: $('#fCat').value,
      desc: $('#fDesc').value.trim(),
      ads: $('#fAds').checked,
      blogUrl: blog,
      status: $('#fStatus').value,
      memo: '',
      added: C.updated
    });
    save(true);
    closeAdd();
    render();
    toast('"' + name + '" 카드를 추가했습니다');
  }

  /* ───────── 퀵독 ───────── */
  function renderDock() {
    var row = $('#dockRow');
    if (!row || !Array.isArray(C.dock)) return;
    row.textContent = '';
    C.dock.forEach(function (d) {
      var a = el('a', 'dock-item');
      a.href = d.url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.title = d.url;
      a.appendChild(el('span', 'dock-ico', d.icon || '🔗'));
      a.appendChild(el('span', 'dock-txt', d.label));
      row.appendChild(a);
    });
  }

  /* ───────── 전체 방문 통계 ───────── */
  var SB = {
    rpc: 'https://tzhbjhojehlomjwqyufi.supabase.co/rest/v1/rpc/',
    key: 'sb_publishable_pirg3EnA1JhTNSN9CVRE7g_MhNz2Niu'
  };
  var VIS = { data: null, busy: false, at: 0, expanded: false };
  var PAGE_LABEL = {
    'index': '메인', 'index.html': '메인', 'root': '첫 화면',
    'total.html': '통합랭킹', 'seller.html': '셀러', 'ott.html': 'OTT',
    'guide.html': '가이드', 'privacy.html': '정책', 'about.html': '소개',
    'market-notes.html': '시장 노트'
  };

  function trackedSites() {
    var seen = {}, out = [];
    allServices().forEach(function (s) {
      var k = visitKey(s);
      if (!k || seen[k]) return;
      seen[k] = true;
      out.push(k);
    });
    return out;
  }

  function sbPost(fn, body) {
    return fetch(SB.rpc + fn, {
      method: 'POST',
      cache: 'no-store',
      headers: {
        'apikey': SB.key,
        'Authorization': 'Bearer ' + SB.key,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(body)
    }).then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    });
  }

  /* 여러 서비스 합산 → 실패하면 서비스별 함수를 나눠 호출해 같은 모양으로 합칩니다 */
  function fetchVisits(sites) {
    return sbPost('get_hub_visit_stats', { p_sites: sites }).then(function (d) {
      if (!d || !Array.isArray(d.sites)) throw new Error('shape');
      d.mode = 'multi';
      return d;
    }).catch(function () {
      return fetchVisitsPerSite(sites);
    });
  }

  function fetchVisitsPerSite(sites) {
    var out = {
      date: '', today_uv: 0, today_pv: 0, total_uv: 0, total_pv: 0,
      last_7d: [], sites: [], pages: [], mode: 'per-site'
    };
    var idx = {};
    var days = {};
    var queue = sites.slice();
    function worker() {
      var s = queue.shift();
      if (!s) return Promise.resolve();
      return sbPost('get_visit_stats', { p_site: s }).then(function (d) {
        d = d || {};
        if (d.date) out.date = d.date;
        out.today_uv += Number(d.today_uv) || 0;
        out.today_pv += Number(d.today_pv) || 0;
        out.total_uv += Number(d.total_uv) || 0;
        out.total_pv += Number(d.total_pv) || 0;
        out.sites.push({
          site: s,
          today_uv: Number(d.today_uv) || 0, today_pv: Number(d.today_pv) || 0,
          total_uv: Number(d.total_uv) || 0, total_pv: Number(d.total_pv) || 0,
          last_uv: 0, last_pv: 0
        });
        (Array.isArray(d.last_7d) ? d.last_7d : []).forEach(function (x) {
          var k = String(x.date);
          days[k] = days[k] || { date: k, uv: 0, pv: 0 };
          days[k].uv += Number(x.uv) || 0;
          days[k].pv += Number(x.pv) || 0;
        });
        (Array.isArray(d.pages) ? d.pages : []).forEach(function (p) {
          var key = s + '/' + p.page;
          idx[key] = idx[key] || { site: s, page: p.page, pv: 0, today_pv: 0 };
          idx[key].pv += Number(p.pv) || 0;
          idx[key].today_pv += Number(p.today_pv) || 0;
        });
        return worker();
      }).catch(function () { return worker(); });
    }
    var pool = [];
    for (var i = 0; i < 4; i++) pool.push(worker());
    return Promise.all(pool).then(function () {
      out.last_7d = Object.keys(days).sort().map(function (k) { return days[k]; });
      out.pages = Object.keys(idx).map(function (k) { return idx[k]; })
        .sort(function (a, b) { return b.pv - a.pv; }).slice(0, 14);
      out.sites.sort(function (a, b) { return b.today_uv - a.today_uv || b.total_uv - a.total_uv; });
      return out;
    });
  }

  function siteName(key) {
    var list = allServices();
    for (var i = 0; i < list.length; i++) {
      if (visitKey(list[i]) === key) return nameOf(list[i]);
    }
    return key;
  }

  function visStamp(text, isErr) {
    var s = $('#visUpdated');
    if (!s) return;
    s.textContent = text;
    s.classList.toggle('is-err', !!isErr);
  }

  function paintVisits(d) {
    if (!d) return;
    var t = d;
    $('#visTodayUv').textContent = vnum(t.today_uv);
    $('#visTodayPv').textContent = vnum(t.today_pv);
    $('#visTotalUv').textContent = vnum(t.total_uv);
    $('#visTotalPv').textContent = vnum(t.total_pv);

    var now = new Date();
    var hm = pad(now.getHours()) + ':' + pad(now.getMinutes());
    visStamp(hm + ' 갱신' + (t.date ? ' · ' + String(t.date).slice(5).replace('-', '/') + ' 기준' : ''), false);

    var siteRows = Array.isArray(t.sites) ? t.sites : [];
    var tracked = Object.keys(nodes).filter(function (id) { return !!visitKey(nodes[id].svc); }).length;
    var withData = siteRows.filter(function (x) { return (Number(x.total_pv) || 0) > 0; }).length;
    $('#visTracked').textContent = '집계 ' + tracked + '곳 · 기록 있음 ' + withData + '곳';

    /* 7일 막대 */
    var days = Array.isArray(t.last_7d) ? t.last_7d : [];
    var wrap = $('#visBars');
    wrap.textContent = '';
    var max = 1;
    days.forEach(function (x) {
      max = Math.max(max, Number(x.pv) || 0, Number(x.uv) || 0);
    });
    days.forEach(function (x, i) {
      var uvN = Number(x.uv) || 0, pvN = Number(x.pv) || 0;
      var col = el('div', 'vbar-col');
      if (i === days.length - 1) col.classList.add('is-today');
      col.title = x.date ? x.date + ' · 방문자 ' + vnum(uvN) + '명 · 조회수 ' + vnum(pvN) : '';
      col.appendChild(el('span', 'vbar-val', pvN ? vnum(pvN) : ''));
      var pair = el('div', 'vbar-pair');
      var bu = el('span', 'vbar uv');
      bu.style.height = Math.max(uvN ? 4 : 0, Math.round(uvN / max * 100)) + '%';
      var bp = el('span', 'vbar pv');
      bp.style.height = Math.max(pvN ? 4 : 0, Math.round(pvN / max * 100)) + '%';
      pair.appendChild(bu);
      pair.appendChild(bp);
      col.appendChild(pair);
      var ds = String(x.date || '').slice(5).replace('-', '.');
      col.appendChild(el('span', 'vbar-day', i === days.length - 1 ? '오늘' : ds));
      wrap.appendChild(col);
    });

    /* 서비스별 순위 */
    var bySite = {};
    siteRows.forEach(function (x) { bySite[x.site] = x; });
    t.bySite = bySite;
    var keys = trackedSites();
    var rank = keys.map(function (k) {
      var x = bySite[k] || { today_uv: 0, today_pv: 0, total_uv: 0, total_pv: 0, last_uv: 0, last_pv: 0 };
      return { site: k, name: siteName(k), today_uv: Number(x.today_uv) || 0, today_pv: Number(x.today_pv) || 0,
               total_uv: Number(x.total_uv) || 0, total_pv: Number(x.total_pv) || 0 };
    });
    rank.sort(function (a, b) { return b.today_pv - a.today_pv || b.total_pv - a.total_pv; });
    var pmax = 1;
    rank.forEach(function (r) { pmax = Math.max(pmax, r.today_pv, r.total_pv); });
    var box = $('#visSites');
    box.textContent = '';
    if (!rank.length) {
      box.appendChild(el('li', 'vis-empty', '집계 중인 서비스가 없습니다'));
    }
    var limit = VIS.expanded ? rank.length : Math.min(8, rank.length);
    rank.slice(0, limit).forEach(function (r, i) {
      var li = el('li', 'vs');
      if (r.today_pv > 0) li.classList.add('has');
      li.appendChild(el('span', 'vs-rank', String(i + 1)));
      li.appendChild(el('span', 'vs-name', r.name));
      var bar = el('span', 'vs-bar');
      if (r.today_pv > 0) {
        var fill = el('span', 'vs-fill');
        fill.style.width = Math.max(4, Math.round(r.today_pv / pmax * 100)) + '%';
        bar.appendChild(fill);
      }
      li.appendChild(bar);
      var num = el('span', 'vs-num', '오늘 ' + vnum(r.today_pv));
      num.appendChild(el('em', 'vs-sub', '누적 ' + vnum(r.total_pv)));
      li.appendChild(num);
      box.appendChild(li);
    });
    var allBtn = $('#visAll');
    allBtn.textContent = VIS.expanded ? '접기' : '전체 보기 (' + rank.length + ')';
    allBtn.setAttribute('aria-expanded', String(VIS.expanded));
    allBtn.hidden = rank.length <= 8 && !VIS.expanded;

    /* 페이지별 */
    var pages = Array.isArray(t.pages) ? t.pages : [];
    var pbox = $('#visPages');
    pbox.textContent = '';
    if (!pages.length) {
      pbox.appendChild(el('li', 'vis-empty', '아직 기록이 없습니다 — 서비스에 방문이 쌓이면 표시됩니다'));
      $('#visPagesTop').textContent = '';
    } else {
      var qmax = 1;
      pages.forEach(function (p) { qmax = Math.max(qmax, Number(p.pv) || 0); });
      pages.forEach(function (p) {
        var li = el('li', 'vp');
        var label = (PAGE_LABEL[String(p.page).toLowerCase()] || String(p.page).replace(/^\//, '')) || '메인';
        li.appendChild(el('span', 'vp-name', label));
        var bar2 = el('span', 'vp-bar');
        var fill2 = el('span', 'vp-fill');
        fill2.style.width = Math.max(3, Math.round((Number(p.pv) || 0) / qmax * 100)) + '%';
        bar2.appendChild(fill2);
        li.appendChild(bar2);
        var cnt = el('span', 'vp-num', vnum(p.pv));
        cnt.title = siteName(p.site) + ' · ' + p.page;
        li.appendChild(cnt);
        li.insertAdjacentHTML('afterbegin', '<span class="vp-site">' + esc(siteName(p.site)) + '</span>');
        pbox.appendChild(li);
      });
      var top = pages[0];
      $('#visPagesTop').textContent = '가장 많이 본 곳 · ' + siteName(top.site) + ' ' +
        ((PAGE_LABEL[String(top.page).toLowerCase()] || top.page)) + ' ' + vnum(top.pv) + '회';
    }

    /* 카드 배지·표 숫자 */
    for (var id in nodes) {
      var n = nodes[id];
      var key = visitKey(n.svc);
      if (!key) continue;
      var v = bySite[key];
      var tp = v ? Number(v.today_pv) || 0 : 0;
      var ap = v ? Number(v.total_pv) || 0 : 0;
      if (n.visBadge) {
        n.visBadge.hidden = false;
        n.visBadge.textContent = '오늘 ' + vnum(tp) + ' · 누적 ' + vnum(ap);
        n.visBadge.title = '오늘 조회수(PV) · 누적 조회수';
        n.visBadge.classList.toggle('is-zero', !ap);
      }
      if (n.cellToday) n.cellToday.textContent = vnum(tp);
      if (n.cellTotal) n.cellTotal.textContent = vnum(ap);
    }
  }

  function loadVisits(silent) {
    if (VIS.busy) return;
    VIS.busy = true;
    var btn = $('#visRefresh');
    if (btn && !silent) btn.classList.add('is-busy');
    if (!VIS.data && !silent) visStamp('불러오는 중…', false);
    fetchVisits(trackedSites()).then(function (d) {
      VIS.data = d || {};
      VIS.at = Date.now();
      paintVisits(VIS.data);
      applyFilters();
    }).catch(function () {
      visStamp(VIS.data ? '갱신 실패 · 이전 숫자 표시 중' : '통계를 불러오지 못했습니다', true);
      if (!VIS.data) {
        var box = $('#visSites');
        box.textContent = '';
        box.appendChild(el('li', 'vis-empty', '통계를 불러오지 못했습니다 — 새로고침을 눌러 주세요'));
      }
    }).then(function () {
      VIS.busy = false;
      if (btn) btn.classList.remove('is-busy');
    });
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (m) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m];
    });
  }

  /* ───────── 보기 전환 ───────── */
  function setView(view) {
    state.ui.view = view === 'table' ? 'table' : 'card';
    var isTable = state.ui.view === 'table';
    $('#grid').hidden = isTable;
    $('#tableWrap').hidden = !isTable;
    $$('.vt').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.view === state.ui.view));
    });
    save();
  }

  /* ───────── 이벤트 ───────── */
  function bind() {
    $('#q').addEventListener('input', function (e) {
      state.ui.q = e.target.value;
      save();
      applyFilters();
    });
    $('#clearQ').addEventListener('click', function () {
      $('#q').value = '';
      state.ui.q = '';
      save();
      applyFilters();
      $('#q').focus();
    });
    $('#sort').addEventListener('change', applyFilters);

    $('#catChips').addEventListener('click', function (e) {
      var b = e.target.closest('.chip');
      if (!b) return;
      state.ui.cat = b.dataset.cat;
      $$('#catChips .chip').forEach(function (c) {
        c.setAttribute('aria-pressed', String(c === b));
      });
      save();
      applyFilters();
    });

    document.querySelector('.chiprow.secondary').addEventListener('click', function (e) {
      var b = e.target.closest('.chip');
      if (!b) return;
      if (b.dataset.status !== undefined && b.classList.contains('chip-status')) {
        state.ui.status = b.dataset.status;
        $$('.chip-status').forEach(function (c) { c.setAttribute('aria-pressed', String(c === b)); });
      } else if (b.dataset.tag) {
        var tag = b.dataset.tag;
        var i = state.ui.tags.indexOf(tag);
        if (i > -1) state.ui.tags.splice(i, 1);
        else state.ui.tags.push(tag);
        b.setAttribute('aria-pressed', String(i === -1));
      }
      save();
      applyFilters();
    });

    $$('.vt').forEach(function (b) {
      b.addEventListener('click', function () { setView(b.dataset.view); });
    });

    $$('.th-sort').forEach(function (b) {
      b.addEventListener('click', function () {
        var key = b.dataset.sort;
        if (state.tblSort.key === key) state.tblSort.dir = state.tblSort.dir === 1 ? -1 : 1;
        else { state.tblSort.key = key; state.tblSort.dir = 1; }
        save(true);
        applyFilters();
      });
    });

    $('#checkAllRows').addEventListener('change', function (e) {
      var on = e.target.checked;
      for (var id in nodes) {
        if (nodes[id].el.classList.contains('is-hidden')) continue;
        setSelected(id, on, true);
      }
      paintBulk();
    });

    $('#bulkBar').addEventListener('click', function (e) {
      var b = e.target.closest('.bulk-btn');
      if (!b) return;
      var ids = selectedIds();
      if (b.id === 'bulkClear') { clearSel(); return; }
      if (b.id === 'bulkPin') {
        ids.forEach(function (id) { if (!isFav(id)) state.fav.push(id); });
        save(true);
        for (var i in nodes) paintFav(i);
        applyFilters();
        toast(ids.length + '개를 상단에 고정했습니다');
        return;
      }
      if (b.id === 'bulkUnpin') {
        state.fav = state.fav.filter(function (f) { return ids.indexOf(f) === -1; });
        save(true);
        for (var j in nodes) paintFav(j);
        applyFilters();
        toast(ids.length + '개의 고정을 해제했습니다');
        return;
      }
      var st = b.dataset.bulk;
      if (!STATUS[st]) return;
      ids.forEach(function (id) {
        state.ov[id] = state.ov[id] || {};
        state.ov[id].status = st;
        var n = nodes[id];
        n.el.dataset.status = st;
        n.sel.value = st; n.sel.dataset.s = st;
        if (n.sel2) { n.sel2.value = st; n.sel2.dataset.s = st; }
        if (n.row) n.row.dataset.status = st;
      });
      save(true);
      updateStats();
      applyFilters();
      toast(ids.length + '개를 "' + STATUS[st].label + '"(으)로 바꿨습니다');
    });

    $('#visAll').addEventListener('click', function () {
      VIS.expanded = !VIS.expanded;
      paintVisits(VIS.data);
    });

    $('#checkAll').addEventListener('click', checkAll);
    $('#addApp').addEventListener('click', openAdd);
    $('#addForm').addEventListener('submit', submitAdd);
    $$('[data-close="add"]').forEach(function (b) { b.addEventListener('click', closeAdd); });
    $$('[data-close="qr"]').forEach(function (b) { b.addEventListener('click', closeQR); });

    $('#exportJson').addEventListener('click', function () { closeMenu(); exportJson(); });
    $('#importJson').addEventListener('click', function () { closeMenu(); $('#importFile').click(); });
    $('#copyReport').addEventListener('click', function () { closeMenu(); copyReport(); });
    $('#resetUi').addEventListener('click', function () {
      closeMenu();
      state.ui = { q: '', cat: '', status: '', tags: [], view: state.ui.view };
      $('#q').value = '';
      $('#sort').value = 'default';
      $$('#catChips .chip').forEach(function (c) { c.setAttribute('aria-pressed', String(c.dataset.cat === '')); });
      $$('.chip-status').forEach(function (c) { c.setAttribute('aria-pressed', String(c.dataset.status === '')); });
      $$('.chip-tag').forEach(function (c) { c.setAttribute('aria-pressed', 'false'); });
      save();
      applyFilters();
      scrollTo({ top: 0, behavior: 'smooth' });
    });

    $('#importFile').addEventListener('change', function (e) {
      var f = e.target.files && e.target.files[0];
      if (f) importJson(f);
      e.target.value = '';
    });

    var moreBtn = $('#moreBtn'), panel = $('#morePanel');
    moreBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      var open = panel.hidden;
      panel.hidden = !open;
      moreBtn.setAttribute('aria-expanded', String(open));
    });
    document.addEventListener('click', function (e) {
      if (!panel.hidden && !panel.contains(e.target)) closeMenu();
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if (!$('#addModal').hidden) closeAdd();
        if (!$('#qrModal').hidden) closeQR();
        if (selectedIds().length) clearSel();
        closeMenu();
      }
      var tag = (e.target.tagName || '').toLowerCase();
      if (e.key === '/' && tag !== 'input' && tag !== 'textarea' && tag !== 'select') {
        e.preventDefault();
        $('#q').focus();
      }
    });
  }
  function closeMenu() {
    $('#morePanel').hidden = true;
    $('#moreBtn').setAttribute('aria-expanded', 'false');
  }

  /* ───────── 시작 ───────── */
  load();

  function syncTopbar() {
    var tb = document.querySelector('.topbar');
    if (tb) document.documentElement.style.setProperty('--topbar-h', tb.offsetHeight + 'px');
  }

  document.addEventListener('DOMContentLoaded', function () {
    syncTopbar();
    window.addEventListener('resize', syncTopbar);
    if (window.ResizeObserver) {
      new ResizeObserver(syncTopbar).observe(document.querySelector('.topbar'));
    }
    $('#footUpdated').textContent = C.updated;
    $('#q').value = state.ui.q;
    $('#sort').value = 'default';
    $$('#catChips .chip').forEach(function (c) {
      c.setAttribute('aria-pressed', String(c.dataset.cat === state.ui.cat));
    });
    $$('.chip-status').forEach(function (c) {
      c.setAttribute('aria-pressed', String(c.dataset.status === state.ui.status));
    });
    $$('.chip-tag').forEach(function (c) {
      c.setAttribute('aria-pressed', String(state.ui.tags.indexOf(c.dataset.tag) > -1));
    });
    renderDock();
    bind();
    render();
    setView(state.ui.view);
    loadVisits(false);
    $('#visRefresh').addEventListener('click', function () { loadVisits(false); });
    setInterval(function () {
      if (!document.hidden) loadVisits(true);
    }, 180000);
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden && Date.now() - VIS.at > 60000) loadVisits(true);
    });
  });
})();
