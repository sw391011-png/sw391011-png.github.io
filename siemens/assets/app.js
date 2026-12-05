/* PLC 닥터 — app */
(function () {
  'use strict';
  var DB = window.DB;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var LS = { saved: 'siemens.saved.v1', notes: 'siemens.notes.v1', checks: 'siemens.checks.v1', theme: 'siemens.theme.v1' };

  var state = {
    view: 'search', cat: 'all', type: 'all', q: '',
    savedOnly: false, sort: 'relevance', sel: null,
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
    c._all = norm([c.title, c.sub, c.meaning, (c.causes || []).join(' '), (c.steps || []).join(' '), (c.params || []).join(' '), (c.kw || []).join(' '), (c.codes || []).join(' ')].join(' '));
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

  function filtered() {
    var q = norm(state.q);
    var list = DB.cards.filter(function (c) {
      if (state.cat !== 'all' && c.cat !== state.cat) return false;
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
    $('#heroStats').innerHTML =
      '<div class="stat"><b>' + DB.cards.length + '</b><span>진단 카드</span></div>' +
      '<div class="stat"><b>' + codes + '</b><span>검색 가능 코드·별칭</span></div>' +
      '<div class="stat"><b>6</b><span>영역 (PC 포함)</span></div>' +
      '<div class="stat"><b>' + esc(DB.verified) + '</b><span>매뉴얼 검증일</span></div>';
  }

  function quickCodes() {
    var list = [['F30001', 'F30001'], ['80C4', '80C4'], ['16#8001', '16#8001'], ['BF', 'BF 점멸'], ['32767', '32767'], ['OB86', 'OB86']];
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
  var detail = $('#detail'), overlay = $('#overlay');
  function openDetail(id) {
    var c = CARD[id]; if (!c) return;
    state.sel = id;
    $('#detailCrumb').textContent = typeLabel(c.type) + ' · ' + (DB.cats.filter(function (x) { return x.id === c.cat; })[0] || {}).label;
    var html = '';
    html += '<div class="d-head"><div class="d-codes">' + (c.codes || []).map(function (x) { return '<span class="code">' + esc(x) + '</span>'; }).join('') + '</div>' +
      '<h2>' + esc(c.title) + '</h2><div class="d-family">' + esc(c.sub) + '</div>' +
      '<div class="d-actions"><button class="d-action" data-act="save" type="button">☆ 저장</button>' +
      '<button class="d-action" data-act="done" type="button">✓ 점검 완료</button>' +
      '<button class="d-action" data-act="copy" type="button">⧉ 복사</button></div></div>';
    html += '<div class="d-sec"><h4>의미</h4><p class="d-meaning">' + esc(c.meaning) + '</p></div>';
    if (c.causes && c.causes.length) html += '<div class="d-sec"><h4>발생 원인</h4><ul class="d-list">' + c.causes.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>';
    if (c.steps && c.steps.length) html += '<div class="d-sec"><h4>현장 점검 순서</h4><ol class="d-steps">' + c.steps.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ol></div>';
    if (c.rows && c.rows.length) html += '<div class="d-sec"><h4>코드 표</h4><table class="d-table">' + c.rows.map(function (r) { return '<tr><td>' + esc(r[0]) + '</td><td>' + esc(r[1]) + '</td></tr>'; }).join('') + '</table></div>';
    html += '<div class="d-sec"><h4>TIA / PC 확인 위치</h4><p class="d-meaning" style="border-left-color:var(--teal)">' + esc(c.tia || '—') + '</p></div>';
    if (c.params && c.params.length) html += '<div class="d-sec"><h4>확인 파라미터</h4><div class="d-params">' + c.params.map(function (x) { return '<span>' + esc(x) + '</span>'; }).join('') + '</div></div>';
    html += '<div class="d-sec"><h4>리셋 / 확인</h4><dl class="d-kv"><dt>리셋</dt><dd>' + esc(c.ack || '—') + '</dd><dt>검증일</dt><dd>' + esc(DB.verified) + '</dd></dl></div>';
    if (c.warn) html += '<div class="d-warn">⚠ ' + esc(c.warn) + '</div>';
    html += '<div class="d-sec"><h4>출처</h4><div class="d-src">' + (c.src || []).map(function (s) { return '<a href="' + esc(s.u) + '" target="_blank" rel="noopener">' + esc(s.t) + '</a>'; }).join('') + '</div></div>';
    html += '<div class="d-sec"><h4>내 메모</h4><textarea class="d-note" id="dNote" placeholder="설비명, 발생 시각, 조치 내용을 남겨 두세요. 기기에만 저장됩니다."></textarea><div class="d-note-meta" id="dNoteMeta"></div></div>';
    html += '<p class="d-disclaimer">공식 매뉴얼로 확인한 내용을 현장 점검 순서로 요약했습니다. 펌웨어·제품군에 따라 반응과 문구가 다를 수 있으므로, 실제 조치는 해당 장비의 매뉴얼 판본과 현장 안전 규정을 따르세요. 활선 작업은 자격자만 수행합니다.</p>';

    $('#detailBody').innerHTML = html;
    $('#detailBody').scrollTop = 0;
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
    var box = $('#ledResult');
    if (!any) {
      box.innerHTML = '<div class="verdict"><b>상태를 선택하세요</b><p>LED별로 지금 보이는 상태를 하나씩 고르면 판정이 나옵니다.</p></div><p class="mini">선택값은 저장되지 않습니다. 현장에서 한 번 보고 끝나는 진단입니다.</p>';
      return;
    }
    var match = null;
    dev.combos.forEach(function (c) {
      if (match) return;
      var ok = Object.keys(c.w).every(function (k) { return st[k] === c.w[k]; });
      if (ok) match = c;
    });
    if (!match) {
      var done = dev.leds.every(function (l) { return st[l.id]; });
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
      '<p class="mini">출처: ' + esc(dev.id === 'cpu1500' ? 'S7-1500 Manual Collection' : dev.id === 'v90' ? 'SINAMICS V90 Operating Instructions' : dev.id === 'et200sp' ? 'ET 200SP IM 155-6 Manual' : 'ET 200eco PN Manual') + '</p>';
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
  function parseZsw() {
    var raw = $('#zswIn').value.trim();
    var base = state.zswBase;
    var v = NaN;
    if (base === 'hex') {
      var s = raw.replace(/^W#16#/i, '').replace(/^16#/i, '').replace(/^0x/i, '').replace(/[^0-9a-f]/gi, '');
      if (s) v = parseInt(s, 16);
    } else if (base === 'dec') {
      var d = raw.replace(/[^0-9]/g, '');
      if (d) v = parseInt(d, 10);
    } else {
      var b = raw.replace(/[^01]/g, '');
      if (b) v = parseInt(b, 2);
    }
    return v;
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
        renderZsw();
      });
    });
    var v = parseZsw();
    var bits = $('#zswBits'), legend = $('#zswLegend');
    if (isNaN(v) || v < 0 || v > 0xFFFF) {
      bits.innerHTML = '<p class="mini warn">0 ~ 65535(16#FFFF) 범위의 값을 입력하세요.</p>';
      legend.innerHTML = ''; $('#zswFmt').textContent = '';
      return;
    }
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
    $('#stwTable').innerHTML = '<table class="mini-table"><tbody>' + DB.stw1.map(function (b) {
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
