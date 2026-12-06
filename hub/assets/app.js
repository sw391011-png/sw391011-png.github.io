/* 웹서비스 통합 관리 대시보드 */
(function () {
  'use strict';

  var C = window.HUB_CATALOG;
  var LS = 'hubDashboard.v2';

  var CATS = {
    fin:    { name: '금융·계산',      color: '#7aa2ff' },
    shop:   { name: '쇼핑·혜택',      color: '#f0a4ff' },
    life:   { name: '생활·체크리스트', color: '#5eead4' },
    invest: { name: '투자·시세',      color: '#ffd166' },
    ai:     { name: 'AI·메모·업무',   color: '#a78bfa' }
  };
  var STATUS = {
    live: { label: '운영 중' },
    fix:  { label: '수정 중' },
    hold: { label: '보류' }
  };
  var CAT_ORDER = ['fin', 'shop', 'life', 'invest', 'ai'];

  var state = { ov: {}, custom: [], checks: {}, ui: { q: '', cat: '', status: '', tags: [] } };
  var nodes = Object.create(null);   // id -> { svc, el, parts... }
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
        if (p.ui && typeof p.ui === 'object') {
          state.ui.q      = typeof p.ui.q === 'string' ? p.ui.q : '';
          state.ui.cat    = typeof p.ui.cat === 'string' ? p.ui.cat : '';
          state.ui.status = typeof p.ui.status === 'string' ? p.ui.status : '';
          state.ui.tags   = Array.isArray(p.ui.tags) ? p.ui.tags : [];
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
    try { localStorage.setItem(LS, JSON.stringify(state)); }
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
    if (s.id === 'life-tools-kr') return C.base + '/life-tools-kr/';
    return C.base + '/' + s.id + '/';
  }
  function repoUrl(s) {
    if (s.custom) return '';
    if (s.repo === 'terms') return C.repos.terms;
    if (s.repo === 'life')  return C.repos.life;
    return C.repos.root + '/tree/main/' + s.id;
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

  /* ───────── 유틸 ───────── */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (m) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m];
    });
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

  /* ───────── 카드 ───────── */
  function buildCard(svc) {
    var id = svc.id;
    var url = urlOf(svc);
    var card = el('article', 'card');
    card.dataset.id = id;

    /* 상단: 이름 + 상태 */
    var top = el('div', 'card-top');
    var titles = el('div', 'titles');
    var h3 = el('h3', null, nameOf(svc));
    var desc = el('p', 'desc', svc.desc || '');
    titles.appendChild(h3);
    if (svc.desc) titles.appendChild(desc);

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
    top.appendChild(titles);
    top.appendChild(sw);
    card.appendChild(top);

    /* 배지 */
    var badges = el('div', 'badges');
    var catBadge = el('span', 'badge cat', CATS[svc.cat] ? CATS[svc.cat].name : '기타');
    catBadge.style.setProperty('--c', CATS[svc.cat] ? CATS[svc.cat].color : '#889');
    badges.appendChild(catBadge);
    var adsBadge = el('span', 'badge ads', '애드센스');
    var autoBadge = svc.auto ? el('span', 'badge auto', '자동 갱신') : null;
    if (autoBadge) autoBadge.title = svc.auto;
    var blog = blogOf(svc);
    var blogBadge = blog ? el('span', 'badge blog', '블로그') : null;
    if (blogBadge) blogBadge.title = blog.name;
    var mineBadge = svc.custom ? el('span', 'badge mine', '직접 추가') : null;
    if (!adsOf(svc)) adsBadge.hidden = true;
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
    var code = el('code', null, url.replace(/^https?:\/\//, ''));
    code.title = url;
    var copyBtn = el('button', 'copy-mini');
    copyBtn.type = 'button';
    copyBtn.setAttribute('aria-label', '주소 복사');
    copyBtn.innerHTML = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h8"/></svg>';
    urow.appendChild(code);
    urow.appendChild(copyBtn);
    card.appendChild(urow);

    /* 액션 */
    var acts = el('div', 'actions');
    var open = el('a', 'act primary', '라이브 열기');
    open.href = url; open.target = '_blank'; open.rel = 'noopener noreferrer';
    acts.appendChild(open);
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
      if (show) { paintMemo(); ta.focus(); }
      paintMemo();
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
      state.ov[id] = state.ov[id] || {};
      state.ov[id].status = sel.value;
      sel.dataset.s = sel.value;
      card.dataset.status = sel.value;
      save(true);
      updateStats();
      applyFilters();
    });
    card.dataset.status = statusOf(svc);

    copyBtn.addEventListener('click', function () {
      copyText(url).then(function () { toast('주소를 복사했습니다'); })
        .catch(function () { toast('복사하지 못했습니다 — 주소를 직접 선택해 주세요'); });
    });
    probe.addEventListener('click', function () {
      probeCheck(svc.id, probe);
    });

    return {
      el: card,
      sel: sel, adsBadge: adsBadge, h3: h3,
      dot: dot, ms: ms, when: when, probe: probe,
      paintMemo: paintMemo, ta: ta
    };
  }

  function render() {
    var grid = $('#grid');
    grid.textContent = '';
    nodes = Object.create(null);
    var list = allServices();

    /* 카테고리 순 → 이름 순 기본 정렬 */
    var baseOrder = list.slice().sort(function (a, b) {
      var ca = CAT_ORDER.indexOf(a.cat), cb = CAT_ORDER.indexOf(b.cat);
      if (ca !== cb) return ca - cb;
      return a.name.localeCompare(b.name, 'ko');
    });
    baseOrder.forEach(function (s, i) { order[s.id] = i; });

    list.forEach(function (s) {
      var n = buildCard(s);
      nodes[s.id] = n;
      nodes[s.id].svc = s;
      grid.appendChild(n.el);
    });

    $('#brandCount').textContent = list.length;
    updateStats();
    applyFilters();
    restoreChecks();
  }

  function svcById(id) {
    var n = nodes[id];
    return n ? n.svc : null;
  }

  /* ───────── 필터/정렬 ───────── */
  function matches(svc) {
    var ui = state.ui;
    if (ui.cat && svc.cat !== ui.cat) return false;
    if (ui.status && statusOf(svc) !== ui.status) return false;
    var tags = ui.tags;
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

  function applyFilters() {
    var shown = [];
    for (var id in nodes) {
      var n = nodes[id];
      var ok = matches(n.svc);
      n.el.hidden = false;
      n.el.classList.toggle('is-hidden', !ok);
      if (ok) shown.push(n);
    }
    /* 정렬 */
    var mode = $('#sort').value;
    var ranked = shown.slice();
    if (mode === 'name') {
      ranked.sort(function (a, b) { return nameOf(a.svc).localeCompare(nameOf(b.svc), 'ko'); });
    } else if (mode === 'status') {
      var rank = { fix: 0, hold: 1, live: 2 };
      ranked.sort(function (a, b) {
        var ra = rank[statusOf(a.svc)], rb = rank[statusOf(b.svc)];
        if (ra !== rb) return ra - rb;
        return order[a.svc.id] - order[b.svc.id];
      });
    } else if (mode === 'slow') {
      ranked.sort(function (a, b) {
        var ca = state.checks[a.svc.id], cb = state.checks[b.svc.id];
        var ma = ca && ca.ms ? ca.ms : -1, mb = cb && cb.ms ? cb.ms : -1;
        return mb - ma;
      });
    } else {
      ranked.sort(function (a, b) { return order[a.svc.id] - order[b.svc.id]; });
    }
    ranked.forEach(function (n, i) { n.el.style.order = String(i); });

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
    if (!r) { n.ms.textContent = '미확인'; n.when.textContent = ''; return; }
    if (r.ok) {
      n.dot.classList.add(r.cors === false ? 'warn' : 'ok');
      n.ms.textContent = (r.code ? r.code + ' · ' : '응답 · ') + r.ms + 'ms';
      n.when.textContent = r.cors === false ? 'CORS 제한 사이트' : fmtTime(r.at);
    } else {
      n.dot.classList.add('bad');
      n.ms.textContent = r.err || '응답 실패';
      n.ms.style.color = '#f8a5a5';
      n.when.textContent = fmtTime(r.at);
    }
    if (r.ok) n.ms.style.color = '';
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
    save(true);
    render();
    toast('삭제했습니다');
  }

  /* ───────── 백업 ───────── */
  function exportJson() {
    var payload = {
      app: 'web-service-hub',
      version: 2,
      exportedAt: new Date().toISOString(),
      services: allServices().map(function (s) {
        return {
          id: s.id, name: nameOf(s), url: urlOf(s), cat: s.cat,
          status: statusOf(s), ads: adsOf(s), memo: memoOf(s),
          blog: (blogOf(s) || {}).url || '', custom: !!s.custom
        };
      }),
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
        var r = state.checks[s.id];
        var st = r ? (r.ok ? (r.ms + 'ms') : (r.err || '실패')) : '미확인';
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

    $('#checkAll').addEventListener('click', checkAll);
    $('#addApp').addEventListener('click', openAdd);
    $('#addForm').addEventListener('submit', submitAdd);
    $$('[data-close="add"]').forEach(function (b) { b.addEventListener('click', closeAdd); });

    $('#exportJson').addEventListener('click', function () { closeMenu(); exportJson(); });
    $('#importJson').addEventListener('click', function () { closeMenu(); $('#importFile').click(); });
    $('#copyReport').addEventListener('click', function () { closeMenu(); copyReport(); });
    $('#resetUi').addEventListener('click', function () {
      closeMenu();
      state.ui = { q: '', cat: '', status: '', tags: [] };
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
  function $$(sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); }

  /* ───────── 랭킹킹 방문자 통계 (Supabase get_visit_stats) ───────── */
  var VIS = {
    url: 'https://tzhbjhojehlomjwqyufi.supabase.co/rest/v1/rpc/get_visit_stats',
    key: 'sb_publishable_pirg3EnA1JhTNSN9CVRE7g_MhNz2Niu',
    site: 'daiso',
    data: null,
    busy: false,
    at: 0
  };
  var PAGE_LABEL = {
    'index': '메인', 'index.html': '메인',
    'seller.html': '셀러', 'ott.html': 'OTT',
    'guide.html': '가이드', 'privacy.html': '정책'
  };

  function vnum(v) {
    var n = Number(v);
    if (!isFinite(n)) n = 0;
    return n.toLocaleString('ko-KR');
  }
  function pageLabel(p) {
    if (!p) return '기타';
    return PAGE_LABEL[String(p).toLowerCase()] || String(p).replace(/^\//, '');
  }
  function visStamp(text, isErr) {
    var s = $('#visUpdated');
    if (!s) return;
    s.textContent = text;
    s.classList.toggle('is-err', !!isErr);
  }

  function paintVisits(d) {
    var t = d || {};
    $('#visTodayUv').textContent = vnum(t.today_uv);
    $('#visTodayPv').textContent = vnum(t.today_pv);
    $('#visTotalUv').textContent = vnum(t.total_uv);
    $('#visTotalPv').textContent = vnum(t.total_pv);
    var now = new Date();
    var hm = pad(now.getHours()) + ':' + pad(now.getMinutes());
    visStamp(hm + ' 갱신' + (t.date ? ' · ' + String(t.date).slice(5).replace('-', '/') + ' 기준' : ''), false);

    /* 최근 7일 막대 */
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
      col.appendChild(el('span', 'vbar-val', uvN ? vnum(uvN) : ''));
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

    /* 페이지별 */
    var pages = Array.isArray(t.pages) ? t.pages : [];
    var box = $('#visPages');
    box.textContent = '';
    if (!pages.length) {
      box.appendChild(el('li', 'vis-empty', '아직 기록이 없습니다 — 랭킹킹에 방문이 쌓이면 표시됩니다'));
    } else {
      var pmax = 1;
      pages.forEach(function (p) { pmax = Math.max(pmax, Number(p.pv) || 0); });
      pages.forEach(function (p) {
        var li = el('li', 'vp');
        li.appendChild(el('span', 'vp-name', pageLabel(p.page)));
        var bar = el('span', 'vp-bar');
        var fill = el('span', 'vp-fill');
        fill.style.width = Math.max(3, Math.round((Number(p.pv) || 0) / pmax * 100)) + '%';
        bar.appendChild(fill);
        li.appendChild(bar);
        var cnt = el('span', 'vp-num', vnum(p.pv));
        if (Number(p.today_pv) > 0) cnt.appendChild(el('em', 'vp-today', '오늘 ' + vnum(p.today_pv)));
        li.appendChild(cnt);
        box.appendChild(li);
      });
    }

    /* 랭킹킹 카드 배지 */
    var n = nodes['daiso'];
    if (n) {
      var badges = n.el.querySelector('.badges');
      if (badges) {
        var b = badges.querySelector('.badge.vis');
        if (!b) {
          b = el('span', 'badge vis');
          badges.insertBefore(b, badges.firstChild);
        }
        b.textContent = '오늘 방문 ' + vnum(t.today_uv) + ' · 조회 ' + vnum(t.today_pv);
        b.title = '랭킹킹 오늘 방문자(UV)와 조회수(PV)';
      }
    }
  }

  function loadVisits(silent) {
    if (VIS.busy) return;
    VIS.busy = true;
    var btn = $('#visRefresh');
    if (btn && !silent) btn.classList.add('is-busy');
    if (!VIS.data && !silent) visStamp('불러오는 중…', false);

    fetch(VIS.url, {
      method: 'POST',
      cache: 'no-store',
      headers: {
        'apikey': VIS.key,
        'Authorization': 'Bearer ' + VIS.key,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ p_site: VIS.site })
    }).then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    }).then(function (d) {
      VIS.data = d || {};
      VIS.at = Date.now();
      paintVisits(VIS.data);
    }).catch(function () {
      visStamp(VIS.data ? '갱신 실패 · 이전 숫자 표시 중' : '통계를 불러오지 못했습니다', true);
      var box = $('#visPages');
      if (box && !VIS.data) {
        box.textContent = '';
        box.appendChild(el('li', 'vis-empty', '통계를 불러오지 못했습니다 — 새로고침을 눌러 주세요'));
      }
    }).then(function () {
      VIS.busy = false;
      if (btn) btn.classList.remove('is-busy');
    });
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
    bind();
    render();
    loadVisits(false);
    $('#visRefresh').addEventListener('click', function () { loadVisits(false); });
    setInterval(function () {
      if (!document.hidden) loadVisits(true);
    }, 60000);
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden && Date.now() - VIS.at > 30000) loadVisits(true);
    });
  });
})();
