/* PLC 닥터 — app */
(function () {
  'use strict';
  var DB = window.DB;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var LS = { saved: 'siemens.saved.v1', notes: 'siemens.notes.v1', checks: 'siemens.checks.v1', theme: 'siemens.theme.v1' };

  var META = window.DRIVE_META || { models: [], mlfb: [], counts: {} };
  DB.cards.forEach(function (c) { if (!c.models) c.models = ['plc']; c.fam = c.fam || c.cat; });
  if (window.DRIVE_CODES && window.DRIVE_CODES.length) DB.cards = DB.cards.concat(window.DRIVE_CODES);

  var state = {
    view: 'search', cat: 'all', type: 'all', model: 'all', q: '',
    savedOnly: false, sort: 'relevance', sel: null, maMode: 'ma',
    ledDev: DB.led.devices[0].id, ledState: {},
    zswBase: 'hex', triagePath: []
  };

  /* ---------------- storage ---------------- */
  function read(key, fallback) {
    try { var v = JSON.parse(localStorage.getItem(key)); return v == null ? fallback : v; } catch (e) { return fallback; }
  }
  function write(key, v) { try { localStorage.setItem(key, JSON.stringify(v)); } catch (e) {} }
  var saved = new Set(read(LS.saved, []));
  var notes = read(LS.notes, {});
  var checks = read(LS.checks, {});

  /* ---------------- utils ---------------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function norm(s) {
    return String(s || '').trim().toUpperCase()
      .replace(/\s+/g, '')
      .replace(/^(W#)?16#/, '')
      .replace(/^0X/, '')
      .replace(/H$/, '');
  }
  function toast(msg) {
    var t = $('#toast'); t.textContent = msg; t.hidden = false;
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.hidden = true; }, 1900);
  }
  function copy(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { toast('복사했습니다'); }, function () { toast('복사에 실패했습니다'); });
    } else { toast('복사를 지원하지 않는 브라우저입니다'); }
  }

  /* precompute index */
  DB.cards.forEach(function (c) {
    c._codes = (c.codes || []).map(norm);
    c._title = norm(c.title);
    c._all = norm([c.title, c.en, c.sub, c.meaning, (c.causes || []).join(' '), (c.steps || []).join(' '), (c.params || []).join(' '), (c.kw || []).join(' '), (c.codes || []).join(' '), c.slug].join(' '));
    c._byId = c.id;
  });
  var CARD = {};
  DB.cards.forEach(function (c) { CARD[c.id] = c; });

  function score(c, q) {
    if (!q) return 0;
    var s = 0;
    if (c._codes.indexOf(q) > -1) s = 140;
    else if (c._codes.some(function (x) { return x.indexOf(q) === 0; })) s = 96;
    if (c._title.indexOf(q) > -1) s = Math.max(s, 70);
    if (c._all.indexOf(q) > -1) s = Math.max(s, 24);
    return s;
  }

  function hasModel(c, m) {
    var ms = c.models || [];
    if (m === 'all') return true;
    /* G120 칩은 G120 계열 전체(모듈형 CU240B-2/E-2 + 컴팩트 G120C)를 함께 보여 줍니다.
       카드마다 어느 매뉴얼에서 확인했는지는 per[].d 로 구분해 표기합니다. */
    if (m === 'g120') return ms.indexOf('g120') > -1 || ms.indexOf('g120c') > -1;
    return ms.indexOf(m) > -1;
  }
  function filtered() {
    var q = norm(state.q);
    var list = DB.cards.filter(function (c) {
      if (state.cat !== 'all' && c.cat !== state.cat) return false;
      if (state.model !== 'all' && !hasModel(c, state.model)) return false;
      if (state.type !== 'all' && c.type !== state.type) return false;
      if (state.savedOnly && !saved.has(c.id)) return false;
      if (q && score(c, q) === 0) return false;
      return true;
    });
    if (q) {
      list.sort(function (a, b) { return score(b, q) - score(a, q) || a.title.localeCompare(b.title, 'ko'); });
    } else if (state.sort === 'cat') {
      var order = { drive: 0, comm: 1, pc: 2, et200: 3, cpu: 4, config: 5 };
      list.sort(function (a, b) { return (order[a.cat] - order[b.cat]) || a.title.localeCompare(b.title, 'ko'); });
    } else if (state.sort === 'code') {
      list.sort(function (a, b) { return (a.codes[0] || '').localeCompare(b.codes[0] || ''); });
    }
    return list;
  }

  /* ---------------- header search ---------------- */
  var qEl = $('#q');
  var qTimer;
  qEl.addEventListener('input', function () {
    clearTimeout(qTimer);
    qTimer = setTimeout(function () {
      state.q = qEl.value;
      $('#qClear').hidden = !state.q;
      if (state.view !== 'search') go('search', true);
      renderGrid();
      renderInterp();
    }, 70);
  });
  $('#qClear').addEventListener('click', function () {
    qEl.value = ''; state.q = ''; $('#qClear').hidden = true; qEl.focus(); renderGrid(); renderInterp();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === '/' && document.activeElement !== qEl && !/input|textarea|select/i.test(document.activeElement.tagName)) {
      e.preventDefault(); qEl.focus(); qEl.select();
    }
    if (e.key === 'Escape') {
      if (state.sel) closeDetail();
      else if (document.activeElement === qEl) qEl.blur();
    }
  });

  function renderInterp() {
    var box = $('#interp'), q = norm(state.q);
    if (!q || !/^[0-9A-F]{1,8}$/.test(q)) { box.hidden = true; box.innerHTML = ''; return; }
    var parts = [];
    var num = parseInt(q, 16);
    if (/^[FA]\d{5}$/.test(q)) {
      parts.push('<b>' + esc(q) + '</b> — 드라이브 ' + (q[0] === 'F' ? 'Fault' : 'Alarm') + ' 코드. 숫자만 <b>' + esc(q.slice(1)) + '</b>로 쳐도 찾습니다.');
      parts.push('<button type="button" data-setq="' + esc(q.slice(1)) + '">' + esc(q.slice(1)) + '로 검색</button>');
    } else if (/^\d{5}$/.test(q)) {
      var fcode5 = 'F' + q;
      parts.push('드라이브 코드 <b>' + esc(fcode5) + '</b> 또는 16진수 <b>16#' + esc(q) + '</b>로도 검색할 수 있습니다.');
      parts.push('<button type="button" data-setq="' + esc(fcode5) + '">' + esc(fcode5) + '</button>');
      parts.push('<button type="button" data-setq="16#' + esc(q) + '">16#' + esc(q) + '</button>');
    } else if (/^\d{1,4}$/.test(q)) {
      parts.push('입력한 <b>' + esc(q) + '</b>을(를) 10진수 <b>' + Number(q) + '</b>로도, 16진수 <b>16#' + esc(q) + '</b>(' + num + ')로도 해석해 함께 보여줍니다.');
      parts.push('<button type="button" data-setq="16#' + esc(q) + '">16#' + esc(q) + '</button>');
    } else if (/^[0-9A-F]{1,4}$/.test(q) && num <= 0xFFFF) {
      parts.push('입력한 <b>' + esc(q) + '</b>을(를) 16진수 <b>16#' + esc(q) + '</b>(' + num + ')로 해석했습니다.');
    }
    if (!parts.length) { box.hidden = true; box.innerHTML = ''; return; }
    box.innerHTML = parts.join(' ');
    box.hidden = false;
    $$('button[data-setq]', box).forEach(function (b) {
      b.addEventListener('click', function () { qEl.value = b.getAttribute('data-setq'); qEl.dispatchEvent(new Event('input')); });
    });
  }

  /* ---------------- chips & stats ---------------- */
  function counts() {
    var cat = {}, type = {};
    DB.cards.forEach(function (c) {
      if (state.type === 'all' || c.type === state.type) cat[c.cat] = (cat[c.cat] || 0) + 1;
      if (state.cat === 'all' || c.cat === state.cat) type[c.type] = (type[c.type] || 0) + 1;
    });
    return { cat: cat, type: type };
  }
  function renderChips() {
    var n = counts();
    var mc = $('#modelChips');
    if (mc && META.models && META.models.length) {
      var total = DB.cards.filter(function (x) { return state.cat === 'all' || x.cat === state.cat; }).length;
      var html = '<button type="button" class="chip' + (state.model === 'all' ? ' is-on' : '') + '" data-model="all">전체<span class="n">' + total + '</span></button>';
      META.models.forEach(function (m) {
        var num = DB.cards.filter(function (x) { return hasModel(x, m.id); }).length;
        var tip = m.id === 'g120' ? ' title="G120 계열 전체 (CU240B-2/E-2 · G120C 포함)"' : (m.id === 'g120c' ? ' title="G120C List Manual 02/2023로 확인된 코드"' : '');
        html += '<button type="button" class="chip' + (state.model === m.id ? ' is-on' : '') + '" data-model="' + m.id + '"' + tip + '>' + esc(m.label) + '<span class="n">' + num + '</span></button>';
      });
      var plc = DB.cards.filter(function (x) { return x.models && x.models.indexOf('plc') > -1; }).length;
      if (plc) html += '<button type="button" class="chip' + (state.model === 'plc' ? ' is-on' : '') + '" data-model="plc">PLC·기타<span class="n">' + plc + '</span></button>';
      mc.innerHTML = html;
      $$('#modelChips [data-model]').forEach(function (b) {
        b.addEventListener('click', function () {
          state.model = b.getAttribute('data-model');
          renderChips(); renderGrid();
        });
      });
    }
    $('#catChips').innerHTML = DB.cats.map(function (c) {
      var num = c.id === 'all' ? DB.cards.filter(function (x) { return state.type === 'all' || x.type === state.type; }).length : (n.cat[c.id] || 0);
      return '<button type="button" class="chip' + (state.cat === c.id ? ' is-on' : '') + '" data-cat="' + c.id + '">' + esc(c.label) + '<span class="n">' + num + '</span></button>';
    }).join('');
    $('#typeChips').innerHTML = DB.types.map(function (t) {
      if (t.id === 'all') return '';
      var num = n.type[t.id] || 0;
      if (!num && state.type !== t.id) return '';
      return '<button type="button" class="chip' + (state.type === t.id ? ' is-on' : '') + '" data-type="' + t.id + '">' + esc(t.label) + '</button>';
    }).join('');
    $$('#catChips [data-cat]').forEach(function (b) {
      b.addEventListener('click', function () {
        state.cat = b.getAttribute('data-cat'); state.type = 'all'; renderChips(); renderGrid();
      });
    });
    $$('#typeChips [data-type]').forEach(function (b) {
      b.addEventListener('click', function () {
        state.type = (state.type === b.getAttribute('data-type')) ? 'all' : b.getAttribute('data-type');
        renderChips(); renderGrid();
      });
    });
  }

  function heroStats() {
    var codes = 0;
    DB.cards.forEach(function (c) { codes += (c.codes || []).length; });
    var drive = DB.cards.filter(function (c) { return c.models && c.models[0] !== 'plc'; }).length;
    $('#heroStats').innerHTML =
      '<div class="stat"><b>' + codes + '</b><span>검색 코드·별칭</span></div>' +
      '<div class="stat"><b>' + drive + '</b><span>드라이브 F/A 카드</span></div>' +
      '<div class="stat"><b>' + (META.counts && META.counts.detail || 0) + '</b><span>상세 가이드</span></div>' +
      '<div class="stat"><b>' + ((META.models || []).length || 5) + '</b><span>모델 V20~G120C</span></div>';
  }

  function quickCodes() {
    var list = [['F30001', 'F30001'], ['F07011', 'F07011'], ['F07901', 'F07901'], ['F30027', 'F30027'], ['F07802', 'F07802'], ['80C4', '80C4'], ['16#8001', '16#8001'], ['S7-1200 LED', 'S7-1200 LED']];
    $('#quickCodes').innerHTML = list.map(function (x) {
      return '<button type="button" class="qc" data-q="' + esc(x[0]) + '">' + esc(x[1]) + '</button>';
    }).join('');
    $$('#quickCodes [data-q]').forEach(function (b) {
      b.addEventListener('click', function () {
        qEl.value = b.getAttribute('data-q'); state.q = qEl.value; $('#qClear').hidden = false;
        if (state.view !== 'search') go('search', true);
        renderGrid(); renderInterp();
      });
    });
  }

  /* ---------------- grid ---------------- */
  function typeLabel(t) {
    return { fault: 'Fault', alarm: 'Alarm', errorid: 'ErrorID', tech: '기술 경보', status: 'STATUS', led: 'LED', param: '파라미터', analog: '아날로그', config: '구성', event: '이벤트' }[t] || t;
  }
  function renderGrid() {
    var list = filtered();
    var q = norm(state.q);
    $('#resultCount').textContent = (q ? '검색 결과 ' : '') + list.length + '건';
    $('#queryHint').textContent = q ? '입력: ' + state.q : '';
    $('#empty').hidden = list.length > 0;
    if (window.PD3 && PD3.onEmpty) PD3.onEmpty(list.length === 0, state);
    $('#grid').innerHTML = list.map(function (c) {
      var codes = (c.codes || []).slice(0, 2).map(function (x) { return '<span class="code">' + esc(x) + '</span>'; }).join('');
      var isSaved = saved.has(c.id);
      return '<div class="card' + (state.sel === c.id ? ' is-active' : '') + '" data-cat="' + c.cat + '" data-id="' + c.id + '" role="button" tabindex="0" aria-label="' + esc(c.title) + ' 상세">' +
        '<div class="card-top"><div class="codes">' + codes + '</div><button class="star' + (isSaved ? ' on' : '') + '" type="button" data-star="' + c.id + '" aria-label="저장" title="저장">' + (isSaved ? '★' : '☆') + '</button></div>' +
        '<h3>' + esc(c.title) + '</h3>' +
        '<p class="meaning">' + esc(c.meaning) + '</p>' +
        '<div class="card-foot"><span class="tag ' + c.type + '">' + esc(typeLabel(c.type)) + '</span><span class="family">' + esc(c.sub) + '</span></div>' +
        '</div>';
    }).join('');
    $$('#grid .card').forEach(function (el) {
      el.addEventListener('click', function (e) {
        if (e.target.closest('[data-star]')) return;
        openDetail(el.getAttribute('data-id'));
      });
      el.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openDetail(el.getAttribute('data-id')); }
      });
    });
    $$('#grid [data-star]').forEach(function (b) {
      b.addEventListener('click', function (e) {
        e.stopPropagation();
        toggleSave(b.getAttribute('data-star'));
      });
    });
  }

  function toggleSave(id) {
    if (saved.has(id)) { saved.delete(id); toast('저장을 해제했습니다'); }
    else { saved.add(id); toast('내 점검에 저장했습니다'); }
    write(LS.saved, Array.from(saved));
    renderGrid(); updateBadge(); renderSaved();
    if (state.sel) renderDetailActions();
  }
  function updateBadge() {
    var b = $('#saveBadge');
    b.textContent = saved.size;
    b.hidden = saved.size === 0;
  }

  /* ---------------- detail ---------------- */
  function isDriveCard(c) {
    var ms = c.models || [];
    return ms.some(function (m) { return m === 'v20' || m === 'g120' || m === 'g120c' || m === 's120' || m === 's210' || m === 'v90'; });
  }
  function modelQuote(c, model) {
    var p = (c.per || {})[model];
    if (!p) return '';
    var label = (META.models || []).filter(function (m) { return m.id === model; })[0];
    var doc = (META.docs || {})[p.d];
    return '[' + (c.codes || [])[0] + '] ' + (label ? label.label : model) + ' — ' + (p.t || '') +
      ' (p.' + (p.pg || '미확인') + ')\n\n원인: ' + (p.c || '문서에서 확인 안 됨') +
      '\n\n조치: ' + (p.r || '문서에서 확인 안 됨') +
      '\n\n출처: ' + (doc ? doc[0] + '\n' + doc[1] : '모델별 문서 정보 미확인') +
      '\n해당 장비의 펌웨어·매뉴얼 판본 및 현장 안전 규정을 확인하세요.';
  }
  var detail = $('#detail'), overlay = $('#overlay');
  function openDetail(id) {
    var c = CARD[id]; if (!c) return;
    state.sel = id;
    $('#detailCrumb').textContent = typeLabel(c.type) + ' · ' + (DB.cats.filter(function (x) { return x.id === c.cat; })[0] || {}).label;
    var html = '';
    if (isDriveCard(c) && window.PD3DATA) html += '<div class="d-warn-shock" role="note">' + esc(window.PD3DATA.shock) + '</div>';
    html += '<div class="d-head"><div class="d-codes">' + (c.codes || []).map(function (x) { return '<span class="code">' + esc(x) + '</span>'; }).join('') + '</div>' +
      '<h2>' + esc(c.title) + '</h2><div class="d-family">' + esc(c.sub) + '</div>' +
      '<div class="d-nav"><button class="d-navbtn" id="dPrev" type="button" aria-label="이전 코드">‹ 이전</button>' +
      '<select id="dGroupSel" aria-label="코드 그룹 이동"><option value="">코드 그룹 이동</option></select>' +
      '<button class="d-navbtn" id="dNext" type="button" aria-label="다음 코드">다음 ›</button></div>' +
      '<div class="d-actions"><button class="d-action" data-act="save" type="button">☆ 저장</button>' +
      '<button class="d-action" data-act="done" type="button">✓ 점검 완료</button>' +
      '<button class="d-action" data-act="copy" type="button">⧉ 복사</button>' +
      '<button class="d-action" data-act="kakao" type="button">💬 카톡용 텍스트</button>' +
      '<button class="d-action" data-act="png" type="button">🖼 공유 카드 PNG</button></div></div>';
    if (c.en || c.cls) {
      html += '<div class="d-meta">' +
        (c.en ? '<span><b>공식 명칭</b> ' + esc(c.en) + '</span>' : '') +
        (c.cls ? '<span><b>메시지 클래스</b> ' + esc(c.cls) + '</span>' : '') +
        (c.react ? '<span><b>정지 반응</b> ' + esc(c.react) + '</span>' : '') +
        '</div>';
    }
    html += '<div class="d-sec"><h4>의미</h4><p class="d-meaning">' + esc(c.meaning) + '</p></div>';
    if (c.causes && c.causes.length) html += '<div class="d-sec"><h4>발생 원인</h4><ul class="d-list">' + c.causes.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>';
    if (c.steps && c.steps.length) html += '<div class="d-sec"><h4>현장 점검 순서</h4><ol class="d-steps">' + c.steps.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ol></div>';
    if (c.rows && c.rows.length) html += '<div class="d-sec"><h4>코드 표</h4><table class="d-table">' + c.rows.map(function (r) { return '<tr><td>' + esc(r[0]) + '</td><td>' + esc(r[1]) + '</td></tr>'; }).join('') + '</table></div>';
    html += '<div class="d-sec"><h4>TIA / PC 확인 위치</h4><p class="d-meaning" style="border-left-color:var(--teal)">' + esc(c.tia || '—') + '</p></div>';
    if (c.params && c.params.length) html += '<div class="d-sec"><h4>확인 파라미터</h4><div class="d-params">' + c.params.map(function (x) { return '<span>' + esc(x) + '</span>'; }).join('') + '</div></div>';
    if (c.per) {
      var labs = { v20: 'V20', g120c: 'G120C', g120: 'G120', s120: 'S120', s210: 'S210', v90: 'V90' };
      html += '<div class="d-sec"><h4>모델별 표기</h4><table class="d-table d-models"><tbody>' +
        ['v20', 'g120c', 'g120', 's120', 's210', 'v90'].map(function (m) {
          var p = c.per[m];
          if (!p) return '<tr><td>' + labs[m] + '</td><td colspan="2" class="faint">이 매뉴얼에는 수록 없음</td></tr>';
          return '<tr><td><b>' + labs[m] + '</b></td><td>' + esc(p.t) + '<br><span class="faint">p.' + p.pg + ' · ' + esc(p.rx || '-') + ' / ' + esc(p.ack || '-') + '</span></td><td><button type="button" class="linkbtn" data-quote="' + m + '">원문</button></td></tr>';
        }).join('') + '</tbody></table></div>';
    }
    if (c.per) {
      var fl2 = { v20: 'V20', g120c: 'G120C', g120: 'G120', s120: 'S120', s210: 'S210', v90: 'V90' };
      html += '<div class="d-sec"><h4>패밀리별 반응·확인 표</h4><div class="tbl-wrap"><table class="d-table d-family-table"><thead><tr><th scope="col">패밀리</th><th scope="col">정지 반응(rx)</th><th scope="col">확인(ack)</th><th scope="col">매뉴얼 쪽</th></tr></thead><tbody>' +
        ['v20', 'g120c', 'g120', 's120', 's210', 'v90'].map(function (m) {
          var pp = c.per[m];
          if (!pp) return '<tr><th scope="row"><b>' + fl2[m] + '</b></th><td colspan="3" class="faint">이 매뉴얼에는 수록 없음</td></tr>';
          return '<tr><th scope="row"><b>' + fl2[m] + '</b></th><td>' + esc(pp.rx || '문서에서 확인 안 됨') + '</td><td>' + esc(pp.ack || '문서에서 확인 안 됨') + '</td><td class="num">p.' + pp.pg + '</td></tr>';
        }).join('') + '</tbody></table></div></div>';
    }
    html += '<div class="d-sec"><h4>리셋 / 확인</h4><dl class="d-kv"><dt>리셋</dt><dd>' + esc(c.ack || '—') + '</dd><dt>검증일</dt><dd>' + esc(DB.verified) + '</dd></dl></div>';
    if (c.slug) {
      html += '<div class="d-sec"><h4>이 코드만 따로 보기</h4><p class="mini"><a class="btn small" href="./code/' + esc(c.slug) + '/">' + esc((c.codes || [])[0]) + ' 코드 페이지 열기</a> <button type="button" class="btn small ghost" data-copylink="' + esc(c.slug) + '">링크 복사</button></p><p class="mini">검색·공유용 정적 페이지입니다. 인쇄하면 원인·조치·매뉴얼 쪽수가 한 장으로 나옵니다.</p></div>';
    }
    if (c.warn) html += '<div class="d-warn">⚠ ' + esc(c.warn) + '</div>';
    html += '<div class="d-sec"><h4>출처</h4><div class="d-src">' + (c.src || []).map(function (s) { return '<a href="' + esc(s.u) + '" target="_blank" rel="noopener">' + esc(s.t) + '</a>'; }).join('') + '</div></div>';
    html += '<div class="d-sec"><h4>내 메모</h4><textarea class="d-note" id="dNote" placeholder="설비명, 발생 시각, 조치 내용을 남겨 두세요. 기기에만 저장됩니다."></textarea><div class="d-note-meta" id="dNoteMeta"></div></div>';
    html += '<p class="d-disclaimer">공식 매뉴얼로 확인한 내용을 현장 점검 순서로 요약했습니다. 펌웨어·제품군에 따라 반응과 문구가 다를 수 있으므로, 실제 조치는 해당 장비의 매뉴얼 판본과 현장 안전 규정을 따르세요. 활선 작업은 자격자만 수행합니다.</p>';

    $('#detailBody').innerHTML = html;
    $('#detailBody').scrollTop = 0;
    bindDetailNav();
    detail.classList.add('is-open');
    detail.setAttribute('aria-hidden', 'false');
    if (window.innerWidth <= 760) { overlay.hidden = false; document.body.classList.add('no-scroll'); }
    var note = notes[id] || { text: '', ts: 0 };
    var ta = $('#dNote');
    ta.value = note.text || '';
    $('#dNoteMeta').textContent = note.ts ? '마지막 저장 ' + new Date(note.ts).toLocaleString('ko-KR') : '저장된 메모 없음';
    ta.addEventListener('input', function () {
      clearTimeout(ta._t);
      ta._t = setTimeout(function () {
        notes[id] = { text: ta.value, ts: Date.now() };
        write(LS.notes, notes);
        $('#dNoteMeta').textContent = '저장됨 ' + new Date(notes[id].ts).toLocaleString('ko-KR');
        updateSaveMeta();
      }, 450);
    });
    renderDetailActions();
    $$('#detailBody [data-act]').forEach(function (b) {
      b.addEventListener('click', function () {
        var act = b.getAttribute('data-act');
        if (act === 'save') toggleSave(id);
        if (act === 'done') {
          checks['card:' + id] = !checks['card:' + id];
          write(LS.checks, checks); renderDetailActions(); renderSaved();
          toast(checks['card:' + id] ? '점검 완료로 표시했습니다' : '점검 완료를 해제했습니다');
        }
        if (act === 'copy') {
          var txt = '[' + (c.codes || []).join(' / ') + '] ' + c.title + '\n\n' + c.meaning + '\n\n점검 순서\n' + (c.steps || []).map(function (s, i) { return (i + 1) + '. ' + s; }).join('\n') + '\n\n출처: ' + (c.src || []).map(function (s) { return s.t; }).join(' / ');
          copy(txt);
        }
        if (act === 'kakao' && window.PD3) PD3.cardText(c);
        if (act === 'png' && window.PD3) PD3.cardImage(c);
      });
    });
    $$('#detailBody [data-quote]').forEach(function (b) {
      b.addEventListener('click', function () {
        var m = b.getAttribute('data-quote'), p = (c.per || {})[m];
        if (!p) return;
        copy(modelQuote(c, m));
      });
    });
    $$('#detailBody [data-copylink]').forEach(function (b) {
      b.addEventListener('click', function () {
        copy(location.origin + location.pathname.replace(/index\.html$/, '') + 'code/' + b.getAttribute('data-copylink') + '/');
      });
    });
    if (location.hash.indexOf('#c/') !== 0) history.replaceState(null, '', '#c/' + id);
  }
  function renderDetailActions() {
    if (!state.sel) return;
    var s = $('[data-act="save"]', $('#detailBody')), d = $('[data-act="done"]', $('#detailBody'));
    if (s) { s.textContent = saved.has(state.sel) ? '★ 저장됨' : '☆ 저장'; s.classList.toggle('on', saved.has(state.sel)); }
    if (d) { var on = !!checks['card:' + state.sel]; d.textContent = on ? '✓ 완료됨' : '✓ 점검 완료'; d.classList.toggle('on', on); }
  }
  function closeDetail() {
    state.sel = null;
    detail.classList.remove('is-open');
    detail.setAttribute('aria-hidden', 'true');
    overlay.hidden = true;
    document.body.classList.remove('no-scroll');
    if (location.hash.indexOf('#c/') === 0) history.replaceState(null, '', location.pathname + location.search);
    renderGrid();
  }
  $('#detailClose').addEventListener('click', closeDetail);
  overlay.addEventListener('click', closeDetail);

  /* ---------------- 상세: 코드 그룹·이전/다음 ---------------- */
  function codeGroupKey(c) {
    var code = (c.codes && c.codes[0]) || '';
    var m = /^([FA])(\d{2})/.exec(code);
    if (m) return m[1] + m[2] + 'xx';
    return (c.cat || '기타') + 'xx';
  }
  function bindDetailNav() {
    var list = filtered();
    var idx = -1;
    list.forEach(function (x, i) { if (x.id === state.sel) idx = i; });
    var prev = $('#dPrev'), next = $('#dNext'), sel = $('#dGroupSel');
    if (prev) { prev.disabled = idx <= 0; prev.onclick = function () { if (idx > 0) openDetail(list[idx - 1].id); }; }
    if (next) { next.disabled = idx < 0 || idx >= list.length - 1; next.onclick = function () { if (idx >= 0 && idx < list.length - 1) openDetail(list[idx + 1].id); }; }
    if (sel) {
      var groups = [];
      var counts = {};
      list.forEach(function (c) {
        var g = codeGroupKey(c);
        counts[g] = (counts[g] || 0) + 1;
        if (!groups.some(function (x) { return x.k === g; })) groups.push({ k: g, first: c.id });
      });
      var cur = idx >= 0 ? codeGroupKey(list[idx]) : '';
      var catLabel = {};
      (DB.cats || []).forEach(function (x) { catLabel[x.id] = x.label; });
      sel.innerHTML = '<option value="">코드 그룹 이동 (' + groups.length + ')</option>' + groups.map(function (g) {
        var isCode = /^[FA]/.test(g.k);
        var label = isCode ? g.k.slice(0, 3) + (g.k[0] === 'F' ? ' 고장' : ' 알람') + ' (' + counts[g.k] + ')' : (catLabel[g.k.replace(/xx$/, '')] || g.k) + ' (' + counts[g.k] + ')';
        return '<option value="' + esc(g.first) + '"' + (g.k === cur ? ' selected' : '') + '>' + esc(label) + '</option>';
      }).join('');
      sel.onchange = function () { if (sel.value && sel.value !== state.sel) openDetail(sel.value); };
    }
  }
  document.addEventListener('keydown', function (e) {
    if (!detail.classList.contains('is-open')) return;
    if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    if (e.key === 'ArrowLeft' && !$('#dPrev').disabled) { e.preventDefault(); $('#dPrev').click(); }
    if (e.key === 'ArrowRight' && !$('#dNext').disabled) { e.preventDefault(); $('#dNext').click(); }
  });

  /* ---------------- views ---------------- */
  function go(view, keepQ) {
    state.view = view;
    $$('.view').forEach(function (v) { v.hidden = true; v.classList.remove('is-on'); });
    var el = $('#view-' + view); if (el) { el.hidden = false; el.classList.add('is-on'); }
    $$('.navbtn').forEach(function (b) { b.classList.toggle('is-on', b.getAttribute('data-view') === view); });
    if (!keepQ && view !== 'search') {
      qEl.value = ''; state.q = ''; $('#qClear').hidden = true;
      $('#queryHint').textContent = '';
      renderInterp();
    }
    if (view === 'led') renderLed();
    if (view === 'triage') renderTriageStart();
    if (view === 'zsw') renderZsw();
    if (view === 'save') renderSaved();
    if (view === 'calc') renderCalc();
    if (state.sel && view !== 'search') closeDetail();
    if (window.PD3 && PD3.render) PD3.render(view);
    window.scrollTo({ top: 0, behavior: 'reduced' in window ? 'auto' : 'smooth' });
  }
  $$('.navbtn').forEach(function (b) {
    b.addEventListener('click', function () { go(b.getAttribute('data-view')); });
  });
  $$('[data-goto]').forEach(function (b) {
    b.addEventListener('click', function () { go(b.getAttribute('data-goto')); });
  });

  /* ---------------- LED ---------------- */
  function renderLed() {
    $('#ledTabs').innerHTML = DB.led.devices.map(function (d) {
      return '<button type="button" class="led-tab' + (state.ledDev === d.id ? ' is-on' : '') + '" data-led="' + d.id + '">' + esc(d.name) + '</button>';
    }).join('');
    $$('#ledTabs [data-led]').forEach(function (b) {
      b.addEventListener('click', function () {
        state.ledDev = b.getAttribute('data-led'); state.ledState = {}; renderLed();
      });
    });
    var dev = DB.led.devices.filter(function (d) { return d.id === state.ledDev; })[0];
    if (!dev) return;
    var st = state.ledState;
    $('#ledPanel').innerHTML = '<h3>' + esc(dev.name) + '</h3><p class="sub">' + esc(dev.sub) + ' — 실제 상태를 그대로 선택</p>' +
      dev.leds.map(function (l) {
        return '<div class="led-row"><div class="led-name">' + esc(l.label) + '</div><div class="led-opts">' +
          l.opts.map(function (o) {
            return '<button type="button" class="led-opt' + (st[l.id] === o[0] ? ' is-on' : '') + '" data-led-id="' + l.id + '" data-v="' + o[0] + '">' + esc(o[1]) + '</button>';
          }).join('') + '</div></div>';
      }).join('');
    $$('#ledPanel [data-led-id]').forEach(function (b) {
      b.addEventListener('click', function () {
        st[b.getAttribute('data-led-id')] = b.getAttribute('data-v');
        renderLed();
      });
    });
    renderLedResult(dev);
    $('#ledTables').innerHTML = DB.led.tables.map(function (t) {
      return '<div class="card-panel"><h3>' + esc(t.title) + ' <span class="src-tag">공식 매뉴얼</span></h3><table class="mini-table"><tbody>' +
        t.rows.map(function (r) { return '<tr><td>' + esc(r[0]) + '</td><td>' + esc(r[1]) + '</td></tr>'; }).join('') +
        '</tbody></table><p class="mini"><a href="' + esc(t.src.u) + '" target="_blank" rel="noopener">' + esc(t.src.t) + '</a></p></div>';
    }).join('');
  }
  function renderLedResult(dev) {
    var st = state.ledState;
    var any = Object.keys(st).length;
    var optional = dev.optional || [];
    var required = dev.leds.filter(function (l) { return optional.indexOf(l.id) === -1; });
    var box = $('#ledResult');
    if (!any) {
      box.innerHTML = '<div class="verdict"><b>상태를 선택하세요</b><p>LED별로 지금 보이는 상태를 하나씩 고르면 판정이 나옵니다.</p></div><p class="mini">선택값은 저장되지 않습니다. 현장에서 한 번 보고 끝나는 진단입니다.</p>';
      return;
    }
    var allRequired = required.every(function (l) { return st[l.id]; });
    var match = null;
    if (allRequired) {
      dev.combos.forEach(function (c) {
        if (match) return;
        var ok = Object.keys(c.w).every(function (k) { return st[k] === c.w[k]; });
        if (ok) match = c;
      });
    }
    if (!match) {
      var done = allRequired;
      box.innerHTML = '<div class="verdict warn"><b>' + (done ? '일치하는 조합이 없습니다' : '나머지 LED도 선택하세요') + '</b><p>' +
        (done ? '표에 없는 조합입니다. 아래 판정표와 진단 버퍼를 함께 확인하세요.' : '모든 LED 상태를 선택하면 정확한 조합으로 판정합니다.') + '</p></div>' +
        '<p class="mini">LED 조합만으로 단정하지 말고, 진단 버퍼와 실제 배선을 확인하세요.</p>';
      return;
    }
    box.innerHTML = '<div class="verdict ' + match.tone + '"><b>' + esc(match.v) + '</b><p>' + esc(match.d) + '</p></div>' +
      (match.cards.length ? '<div class="result-cards">' + match.cards.map(function (id) {
        var c = CARD[id]; if (!c) return '';
        return '<button type="button" class="result-card" data-open="' + id + '"><b>' + esc((c.codes || [])[0] || '') + '</b>' + esc(c.title) + '</button>';
      }).join('') + '</div>' : '<p class="mini">추가 조치는 없습니다. 상태를 기록해 두세요.</p>') +
      '<p class="mini">출처: ' + esc(dev.id === 'cpu1500' ? 'S7-1500 Manual Collection' : dev.id === 'v90' ? 'SINAMICS V90 Operating Instructions' : dev.id === 'et200sp' ? 'ET 200SP IM 155-6 Manual' : dev.id === 's71200' ? 'SIMATIC S7-1200 System Manual 15.1 (Table 15-1)' : 'ET 200eco PN Manual') + '</p>';
    $$('#ledResult [data-open]').forEach(function (b) {
      b.addEventListener('click', function () { openDetail(b.getAttribute('data-open')); });
    });
  }

  /* ---------------- triage ---------------- */
  function renderTriageStart() {
    state.triagePath = [];
    $('#triageBox').hidden = true;
    $('#triageStart').hidden = false;
    $('#triageStart').className = 'triage-start';
    $('#triageStart').innerHTML = DB.triage.starts.map(function (s) {
      return '<button type="button" class="triage-card" data-start="' + s.id + '"><span class="ico">' + esc(s.icon) + '</span><b>' + esc(s.title) + '</b><span>' + esc(s.desc) + '</span></button>';
    }).join('');
    $$('#triageStart [data-start]').forEach(function (b) {
      b.addEventListener('click', function () {
        state.triagePath = [b.getAttribute('data-start')];
        $('#triageStart').hidden = true;
        $('#triageBox').hidden = false;
        renderTriage();
      });
    });
  }
  function renderTriage() {
    var path = state.triagePath;
    var cur = path[path.length - 1];
    var box = $('#triageBox');
    var dots = path.map(function () { return '<span class="crumb-dot done"></span>'; }).join('') + '<span class="crumb-dot"></span>';
    if (cur.indexOf('res:') === 0) {
      var r = DB.triage.results[cur.slice(4)];
      box.innerHTML = '<div class="crumbs">' + dots + '</div><div class="triage-result"><h3>' + esc(r.title) + '</h3><p>' + esc(r.d) + '</p><div class="result-cards">' +
        r.cards.map(function (id) {
          var c = CARD[id]; if (!c) return '';
          return '<button type="button" class="result-card" data-open="' + id + '"><b>' + esc((c.codes || [])[0] || '') + '</b>' + esc(c.title) + '</button>';
        }).join('') + '</div></div><button type="button" class="triage-back" data-restart>처음부터</button>';
      $$('#triageBox [data-open]').forEach(function (b) {
        b.addEventListener('click', function () { openDetail(b.getAttribute('data-open')); });
      });
    } else {
      var n = DB.triage.nodes[cur];
      box.innerHTML = '<div class="crumbs">' + dots + '</div><p class="triage-q">' + esc(n.q) + '</p><div class="triage-opts">' +
        n.opts.map(function (o, i) { return '<button type="button" class="triage-opt" data-i="' + i + '">' + esc(o.t) + '</button>'; }).join('') +
        '</div><button type="button" class="triage-back" data-back>← 이전</button><button type="button" class="triage-back" data-restart style="margin-left:14px">처음부터</button>';
      $$('#triageBox [data-i]').forEach(function (b) {
        b.addEventListener('click', function () {
          var o = n.opts[+b.getAttribute('data-i')];
          state.triagePath.push(o.next);
          renderTriage();
        });
      });
    }
    var back = $('[data-back]', box);
    if (back) back.addEventListener('click', function () { state.triagePath.pop(); renderTriage(); });
    $('[data-restart]', box).addEventListener('click', function () { renderTriageStart(); });
  }

  /* ---------------- ZSW ---------------- */
  // Reject malformed input instead of silently removing characters and decoding a different word.
  function parseWord(raw, base) {
    var value = String(raw == null ? '' : raw).trim();
    var radix, pattern;
    if (base === 'hex') {
      value = value.replace(/^(?:W#16#|16#|0x)/i, '');
      radix = 16; pattern = /^[0-9a-f]{1,4}$/i;
    } else if (base === 'dec') {
      radix = 10; pattern = /^\d{1,5}$/;
    } else if (base === 'bin') {
      value = value.replace(/^(?:W#2#|2#|0b)/i, '');
      radix = 2; pattern = /^[01]{1,16}$/;
    } else return NaN;
    if (!pattern.test(value)) return NaN;
    var v = parseInt(value, radix);
    return v >= 0 && v <= 0xFFFF ? v : NaN;
  }
  function parseZsw() {
    return parseWord($('#zswIn').value, state.zswBase);
  }
  function renderZsw() {
    $('#zswBase').innerHTML = [['hex', 'HEX'], ['dec', 'DEC'], ['bin', 'BIN']].map(function (b) {
      return '<button type="button" data-base="' + b[0] + '" class="' + (state.zswBase === b[0] ? 'is-on' : '') + '">' + b[1] + '</button>';
    }).join('');
    $$('#zswBase [data-base]').forEach(function (b) {
      b.addEventListener('click', function () {
        var v = parseZsw();
        state.zswBase = b.getAttribute('data-base');
        if (!isNaN(v)) $('#zswIn').value = state.zswBase === 'hex' ? v.toString(16).toUpperCase() : state.zswBase === 'dec' ? String(v) : v.toString(2).padStart(16, '0');
        else $('#zswIn').value = '';
        renderZsw();
      });
    });
    var v = parseZsw();
    var bits = $('#zswBits'), legend = $('#zswLegend');
    if (isNaN(v) || v < 0 || v > 0xFFFF) {
      bits.innerHTML = '<p class="mini warn">선택한 진법의 올바른 16비트 값(0 ~ 65535)을 입력하세요. 기호·공백·잘못된 자릿수는 해석하지 않습니다.</p>';
      legend.innerHTML = ''; $('#zswFmt').textContent = '입력 오류 — 상태 해석 보류';
      $('#zswIn').setAttribute('aria-invalid', 'true');
      $('#zswTable').innerHTML = '';
      return;
    }
    $('#zswIn').removeAttribute('aria-invalid');
    $('#zswFmt').textContent = '16# ' + v.toString(16).toUpperCase().padStart(4, '0') + ' · DEC ' + v + ' · BIN ' + v.toString(2).padStart(16, '0');
    bits.innerHTML = '';
    for (var i = 15; i >= 0; i--) {
      var on = (v >> i) & 1;
      bits.innerHTML += '<div class="bit' + (on ? ' on' : '') + '"><span class="n">b' + i + '</span><span class="v">' + on + '</span></div>';
    }
    var onBits = DB.zsw1.filter(function (b) { return (v >> b[0]) & 1; });
    legend.innerHTML = onBits.length ? onBits.map(function (b) { return '<span>b' + b[0] + ' · ' + esc(b[1]) + '</span>'; }).join('') : '<span>켜진 비트가 없습니다.</span>';
    $('#zswTable').innerHTML = '<table class="mini-table"><tbody>' + DB.zsw1.map(function (b) {
      var on = (v >> b[0]) & 1;
      return '<tr><td>b' + b[0] + ' <b style="color:' + (on ? 'var(--teal)' : 'var(--faint)') + '">' + on + '</b></td><td>' + esc(b[1]) + '<br><span style="color:var(--faint)">' + esc(b[2]) + '</span></td></tr>';
    }).join('') + '</tbody></table>';
    if ($('#stwTable')) $('#stwTable').innerHTML = '<table class="mini-table"><tbody>' + DB.stw1.map(function (b) {
      return '<tr><td>b' + b[0] + '</td><td>' + esc(b[1]) + '<br><span style="color:var(--faint)">' + esc(b[2]) + '</span></td></tr>';
    }).join('') + '</tbody></table>';
  }
  $('#zswIn').addEventListener('input', function () { renderZsw(); });
  $$('#view-zsw [data-zsw]').forEach(function (b) {
    b.addEventListener('click', function () {
      state.zswBase = 'hex';
      $('#zswIn').value = b.getAttribute('data-zsw');
      renderZsw();
    });
  });

  /* ---------------- saved view ---------------- */
  function renderSaved() {
    var ids = Array.from(saved);
    $('#savedCount').textContent = ids.length;
    $('#savedList').innerHTML = ids.length ? ids.map(function (id) {
      var c = CARD[id]; if (!c) return '';
      return '<div class="saved-item"><span class="code">' + esc((c.codes || [])[0] || '') + '</span><span class="t">' + esc(c.title) + '</span>' +
        '<button type="button" data-open="' + id + '" title="열기" aria-label="열기">›</button>' +
        '<button type="button" data-unsave="' + id + '" title="삭제" aria-label="삭제">×</button></div>';
    }).join('') : '<div class="saved-empty">아직 저장한 코드가 없습니다. 카드의 ☆를 누르면 여기에 모입니다.</div>';
    $$('#savedList [data-open]').forEach(function (b) { b.addEventListener('click', function () { openDetail(b.getAttribute('data-open')); }); });
    $$('#savedList [data-unsave]').forEach(function (b) {
      b.addEventListener('click', function () { toggleSave(b.getAttribute('data-unsave')); });
    });
    $('#commonChecks').innerHTML = DB.common.map(function (x, i) {
      var k = 'common:' + i, on = !!checks[k];
      return '<label class="checkitem' + (on ? ' done' : '') + '"><input type="checkbox" data-check="' + k + '"' + (on ? ' checked' : '') + '><span><span class="lbl">' + esc(x[0]) + '</span><small>' + esc(x[1]) + '</small></span></label>';
    }).join('');
    $$('#commonChecks [data-check]').forEach(function (b) {
      b.addEventListener('change', function () {
        checks[b.getAttribute('data-check')] = b.checked;
        write(LS.checks, checks);
        b.closest('.checkitem').classList.toggle('done', b.checked);
      });
    });
    updateSaveMeta();
  }
  function updateSaveMeta() {
    var el = $('#saveMeta'); if (!el) return;
    var noteCount = Object.keys(notes).filter(function (k) { return notes[k] && notes[k].text; }).length;
    el.textContent = '저장 ' + saved.size + '개 · 메모 ' + noteCount + '개 · 이 기기에만 보관';
  }
  $('#exportBtn').addEventListener('click', function () {
    var data = { app: 'plc-doctor', version: 1, exportedAt: new Date().toISOString(), saved: Array.from(saved), notes: notes, checks: checks };
    var blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'plc-doctor-backup-' + new Date().toISOString().slice(0, 10) + '.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1500);
    toast('백업 파일을 내려받았습니다');
  });
  $('#importFile').addEventListener('change', function (e) {
    var f = e.target.files && e.target.files[0]; if (!f) return;
    var r = new FileReader();
    r.onload = function () {
      try {
        var d = JSON.parse(r.result);
        if (!d || d.app !== 'plc-doctor') throw new Error('format');
        saved = new Set(Array.isArray(d.saved) ? d.saved : []);
        notes = (d.notes && typeof d.notes === 'object') ? d.notes : {};
        checks = (d.checks && typeof d.checks === 'object') ? d.checks : {};
        write(LS.saved, Array.from(saved)); write(LS.notes, notes); write(LS.checks, checks);
        renderSaved(); renderGrid(); updateBadge();
        toast('백업을 복원했습니다');
      } catch (err) { toast('이 파일은 PLC 닥터 백업이 아닙니다'); }
      e.target.value = '';
    };
    r.readAsText(f);
  });
  $('#resetBtn').addEventListener('click', function () {
    if (!confirm('저장한 코드·메모·체크리스트를 모두 지웁니다. 계속할까요?')) return;
    saved = new Set(); notes = {}; checks = {};
    write(LS.saved, []); write(LS.notes, {}); write(LS.checks, {});
    renderSaved(); renderGrid(); updateBadge(); toast('초기화했습니다');
  });


  /* ---------------- MLFB (주문번호) 자동 인식 ---------------- */
  function detectMlfb(raw) {
    var v = String(raw || '').toUpperCase().replace(/\s+/g, '');
    if (!v) return null;
    var list = (META.mlfb || []).slice().sort(function (a, b) { return b.p.length - a.p.length; });
    for (var i = 0; i < list.length; i++) {
      if (v.indexOf(list[i].p) === 0) return list[i];
    }
    return null;
  }
  function mlfbRun() {
    var el = $('#mlfbIn'), out = $('#mlfbOut');
    if (!el || !out) return;
    var raw = el.value.trim();
    if (!raw) { out.textContent = ''; out.className = 'mlfb-out'; return; }
    var hit = detectMlfb(raw);
    if (!hit) {
      out.className = 'mlfb-out is-bad';
      out.innerHTML = '이 주문번호의 계열을 확인하지 못했습니다. <b>6SL…</b> 형식인지 확인해 주세요. 확인된 계열만 안내합니다.';
      return;
    }
    var label = (META.models.filter(function (m) { return m.id === hit.m; })[0] || {}).label || hit.m;
    state.model = hit.m;
    renderChips(); renderGrid();
    out.className = 'mlfb-out is-ok';
    out.innerHTML = '<b>' + esc(label) + '</b> — ' + esc(hit.n) + ' · 이 모델 코드만 표시합니다.';
  }
  if ($('#mlfbBtn')) $('#mlfbBtn').addEventListener('click', mlfbRun);
  if ($('#mlfbIn')) {
    $('#mlfbIn').addEventListener('input', function () {
      var hit = detectMlfb($('#mlfbIn').value);
      if (hit) mlfbRun();
      else { $('#mlfbOut').textContent = ''; $('#mlfbOut').className = 'mlfb-out'; }
    });
    $('#mlfbIn').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); mlfbRun(); } });
  }

  /* ---------------- 인쇄용 목록 ---------------- */
  if ($('#printBtn')) {
    $('#printBtn').addEventListener('click', function () {
      var bar = $('#printMeta');
      if (!bar) {
        bar = document.createElement('div');
        bar.id = 'printMeta';
        bar.className = 'print-only';
        $('#grid').parentNode.insertBefore(bar, $('#grid'));
      }
      var lab = state.model === 'all' ? '전체' : ((META.models.filter(function (m) { return m.id === state.model; })[0] || {}).label || 'PLC·기타');
      var d = new Date();
      bar.textContent = 'PLC 닥터 — 지멘스 알람 한글 해석 · 모델: ' + lab + ' · ' + filtered().length + '건 · ' + d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') + ' 인쇄';
      window.print();
    });
  }

  /* ---------------- 현장 계산기 ---------------- */
  function fmt(n, d) {
    if (!isFinite(n)) return '—';
    return Number(n).toLocaleString('ko-KR', { maximumFractionDigits: d == null ? 3 : d });
  }
  function renderCalc() {
    var isV = state.maMode === 'v';
    var lab = $('#maInLab');
    if (lab) lab.textContent = isV ? '전압 (V)' : '전류 (mA)';
    var eul = $('#euInLab');
    if (eul) eul.textContent = isV ? '공학 단위 값 → 전압 환산' : '공학 단위 값 → 전류 환산';
    var mnote = $('#maNote');
    if (mnote) mnote.textContent = isV
      ? '0V = 범위 하한, 10V = 범위 상한입니다. 0V 미만은 단선·영점 이탈, 10V 초과는 범위 초과로 봅니다.'
      : '4mA = 범위 하한, 20mA = 범위 상한입니다. 4mA 미만은 단선·저전류, 20mA 초과는 과전류로 봅니다.';
    $$('#maMode [data-mamode]').forEach(function (b) { b.classList.toggle('is-on', b.getAttribute('data-mamode') === state.maMode); });
    var lo = parseFloat($('#maLo').value), hi = parseFloat($('#maHi').value), ma = parseFloat($('#maIn').value);
    var box = $('#maOut');
    if (isFinite(lo) && isFinite(hi) && isFinite(ma)) {
      var pct, eu, warn;
      if (isV) {
        pct = ma / 10 * 100;
        eu = lo + (hi - lo) * (ma / 10);
        warn = ma < -0.15 ? ' — 0V 미만: 배선·영점을 확인합니다.' : (ma > 10.2 ? ' — 10V 초과: 범위 초과입니다.' : (ma > 10 ? ' — 10V 초과(오버레인지) 구간입니다.' : ''));
      } else {
        pct = (ma - 4) / 16 * 100;
        eu = lo + (hi - lo) * (ma - 4) / 16;
        warn = ma < 3.8 ? ' — 4mA 미만: 단선·저전류를 의심합니다.' : (ma > 20.5 ? ' — 20mA 초과: 과전류·범위 초과입니다.' : '');
      }
      box.innerHTML = '<div><b>' + fmt(pct, 2) + ' %</b> · 공학 단위 <b>' + fmt(eu, 3) + '</b>' + (warn ? '<span class="calc-warn">' + warn + '</span>' : '') + '</div>';
    } else { box.textContent = isV ? '범위와 전압을 입력하세요.' : '범위와 전류를 입력하세요.'; }

    var euIn = parseFloat($('#euIn').value), euBox = $('#euOut');
    if (isFinite(euIn) && isFinite(lo) && isFinite(hi) && hi !== lo) {
      if (isV) {
        var vOut = (euIn - lo) / (hi - lo) * 10;
        euBox.innerHTML = '<div>공학 단위 ' + fmt(euIn, 3) + ' → <b>' + fmt(vOut, 3) + ' V</b>' + (vOut < 0 || vOut > 10 ? '<span class="calc-warn"> — 0–10V 범위 밖입니다.</span>' : '') + '</div>';
      } else {
        var mA = 4 + (euIn - lo) / (hi - lo) * 16;
        euBox.innerHTML = '<div>공학 단위 ' + fmt(euIn, 3) + ' → <b>' + fmt(mA, 3) + ' mA</b>' + (mA < 4 || mA > 20 ? '<span class="calc-warn"> — 4–20mA 범위 밖입니다.</span>' : '') + '</div>';
      }
    } else { euBox.textContent = isV ? '공학 단위 값을 입력하면 전압으로 환산합니다.' : '공학 단위 값을 입력하면 전류로 환산합니다.'; }

    var mode = $('#anMode').value, raw = parseFloat($('#anRaw').value);
    var aLo = parseFloat($('#anLo').value), aHi = parseFloat($('#anHi').value);
    var aBox = $('#anOut');
    if (isFinite(raw)) {
      var span = mode === 'u' ? 27648 : 27648;
      var frac = mode === 'u' ? raw / 27648 : raw / 27648;
      var p2 = frac * 100;
      var eu2 = aLo + (aHi - aLo) * frac;
      var vv = mode === 'u' ? raw / 27648 * 10 : raw / 27648 * 10;
      var note = '';
      if (mode === 'u' && raw > 27648) note = raw >= 32512 ? ' — 과부하(오버플로우) 표시 구간입니다.' : ' — 100% 초과(오버플로우) 구간입니다.';
      if (mode === 'u' && raw < 0) note = ' — 단극에서 음수는 언더플로우입니다.';
      aBox.innerHTML = '<div>공학 단위 <b>' + fmt(eu2, 3) + '</b> · <b>' + fmt(p2, 2) + ' %</b> · 전압 환산 <b>' + fmt(vv, 3) + ' V</b>' + (note ? '<span class="calc-warn">' + note + '</span>' : '') + '</div>';
    } else { aBox.textContent = '원시값을 입력하세요.'; }

    var ph = $('#mcPhase').value, kw = parseFloat($('#mcKw').value), v = parseFloat($('#mcV').value),
        pf = parseFloat($('#mcPf').value), eff = parseFloat($('#mcEff').value);
    var mBox = $('#mcOut');
    if (isFinite(kw) && isFinite(v) && isFinite(pf) && isFinite(eff) && v > 0 && pf > 0 && eff > 0) {
      var I;
      if (ph === '3') I = kw * 1000 / (Math.sqrt(3) * v * pf * eff);
      else I = kw * 1000 / (v * pf * eff);
      var note2 = (pf < 0.5 || pf > 1 || eff > 1) ? ' — 역률·효율 값이 일반 범위를 벗어났습니다.' : '';
      mBox.innerHTML = '<div>' + (ph === '3' ? '3상' : '단상') + ' 정격전류 ≈ <b>' + fmt(I, 2) + ' A</b>' + (note2 ? '<span class="calc-warn">' + note2 + '</span>' : '') + '</div>';
    } else { mBox.textContent = '출력·전압·역률·효율을 입력하세요.'; }
  }
  ['maLo', 'maHi', 'maIn', 'euIn', 'anMode', 'anRaw', 'anLo', 'anHi', 'mcPhase', 'mcKw', 'mcV', 'mcPf', 'mcEff'].forEach(function (id2) {
    var el = document.getElementById(id2);
    if (el) {
      el.addEventListener('input', function () { if (state.view === 'calc') renderCalc(); });
      el.addEventListener('change', function () { if (state.view === 'calc') renderCalc(); });
    }
  });

  /* ---------------- theme ---------------- */
  var theme = read(LS.theme, 'dark');
  document.documentElement.setAttribute('data-theme', theme);
  $('#themeBtn').addEventListener('click', function () {
    theme = theme === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', theme);
    write(LS.theme, theme);
  });

  /* ---------------- init ---------------- */
  heroStats(); quickCodes(); renderChips(); renderGrid(); renderInterp(); updateBadge();
  $('#sortSel').addEventListener('change', function (e) { state.sort = e.target.value; renderGrid(); });
  $('#savedOnly').addEventListener('change', function (e) { state.savedOnly = e.target.checked; renderGrid(); });
  $$('#maMode [data-mamode]').forEach(function (b) {
    b.addEventListener('click', function () { state.maMode = b.getAttribute('data-mamode'); renderCalc(); });
  });

  /* hash deep link */
  function fromHash() {
    var h = location.hash || '';
    if (h.indexOf('#c/') === 0) {
      var id = h.slice(3);
      if (CARD[id]) { go('search', true); openDetail(id); return; }
    }
    if (h.indexOf('#view=') === 0) {
      var v = h.slice(6);
      if ($('#view-' + v)) go(v, true);
    }
  }
  window.addEventListener('hashchange', fromHash);
  fromHash();

  /* service worker */
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('./sw.js').catch(function () {});
    });
  }
})();
