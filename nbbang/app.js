/* 딱정산 — 앱 로직 */
(function () {
  'use strict';

  var NBB = window.NBB;
  var KEY_DB = 'nbbang.db.v1';
  var KEY_LAST = 'nbbang.last.v1';
  var KEY_PAID = 'nbbang.paid.v1';
  var WEIGHTS = [0, 0.5, 1, 1.5, 2];
  var MAX_PEOPLE = 30;
  var MAX_ROUNDS = 8;

  /* ── 유틸 ─────────────────────────────────────── */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function uid(p) { return (p || 'x') + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function fmt(n) { return NBB.fmt(n); }
  function toInt(v) { return NBB.toInt(v); }
  function todayISO() {
    var d = new Date();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + m + '-' + day;
  }
  function dateObj(iso) {
    if (!iso) return null;
    var p = String(iso).split('-');
    if (p.length !== 3) return null;
    var d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    return isNaN(d.getTime()) ? null : d;
  }
  var WEEK = ['일', '월', '화', '수', '목', '금', '토'];
  function fmtDateLong(iso) {
    var d = dateObj(iso);
    if (!d) return '';
    return d.getFullYear() + '년 ' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일 (' + WEEK[d.getDay()] + ')';
  }
  function fmtDateShort(iso) {
    var d = dateObj(iso);
    if (!d) return '';
    return (d.getMonth() + 1) + '/' + d.getDate();
  }
  function initial(name) { return String(name || '?').trim().charAt(0) || '?'; }
  function avatarClass(name) {
    var h = 0, s = String(name || '');
    for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 6;
    return 'av' + h;
  }
  function debounce(fn, ms) {
    var t;
    return function () {
      var args = arguments, ctx = this;
      clearTimeout(t);
      t = setTimeout(function () { fn.apply(ctx, args); }, ms);
    };
  }
  function toast(msg) {
    var el = $('#toast');
    el.textContent = msg;
    el.classList.add('is-on');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { el.classList.remove('is-on'); }, 2400);
  }

  /* ── 저장소 ───────────────────────────────────── */
  var store = { meetings: [] };

  function readStore() {
    try {
      var raw = localStorage.getItem(KEY_DB);
      if (!raw) return { meetings: [] };
      var data = JSON.parse(raw);
      if (!data || !Array.isArray(data.meetings)) return { meetings: [] };
      return data;
    } catch (e) { return { meetings: [] }; }
  }
  function writeStore() {
    try { localStorage.setItem(KEY_DB, JSON.stringify(store)); } catch (e) { /* 저장 공간 부족 */ }
  }
  function persistMeeting() {
    if (!hasContent(state)) return;
    state.updatedAt = Date.now();
    var list = store.meetings.filter(function (m) { return m.id !== state.id; });
    list.unshift(deepCopy(state));
    list.sort(function (a, b) { return (b.updatedAt || 0) - (a.updatedAt || 0); });
    store.meetings = list.slice(0, 24);
    writeStore();
    try { localStorage.setItem(KEY_LAST, state.id); } catch (e) {}
  }
  var saveSoon = debounce(persistMeeting, 400);
  function touch() { invalidate(); saveSoon(); }
  function hasContent(m) { return !!m && ((m.people && m.people.length) || (m.rounds && m.rounds.length) || (m.name && m.name.trim())); }
  function deepCopy(o) { return JSON.parse(JSON.stringify(o)); }

  /* ── 상태 ─────────────────────────────────────── */
  function blankMeeting() {
    return {
      id: uid('m'),
      name: '',
      date: todayISO(),
      people: [],
      rounds: [],
      settings: { unit: 1, bearer: 'treasurer', treasurerId: null },
      myId: null,
      createdAt: Date.now(),
      updatedAt: Date.now()
    };
  }

  var state = blankMeeting();
  var step = 1;
  var resultCache = null;
  var expanded = {};
  var sheetReturnFocus = null;

  function invalidate() { resultCache = null; }

  function meetingForCalc() {
    var m = deepCopy(state);
    m.rounds.forEach(function (r) {
      if (!r.payers || !r.payers.length) return;
      if (r.payers.length === 1) r.payers[0].amount = toInt(r.amount);
      if (!r.alcOn) r.alcohol = 0;
    });
    return m;
  }
  function result() {
    if (!resultCache) resultCache = NBB.settle(meetingForCalc());
    return resultCache;
  }

  /* ── 송금 완료 체크 (localStorage · 모임별) ── */
  function transferKey(t) { return t.from + '>' + t.to + '>' + Math.round(t.amount); }
  function readPaidStore() {
    try { return JSON.parse(localStorage.getItem(KEY_PAID) || '{}') || {}; } catch (e) { return {}; }
  }
  function paidForMeeting() {
    var all = readPaidStore();
    return all[state.id] || {};
  }
  function setPaidFlag(key, on) {
    var all = readPaidStore();
    var map = all[state.id] || (all[state.id] = {});
    if (on) map[key] = Date.now(); else delete map[key];
    try { localStorage.setItem(KEY_PAID, JSON.stringify(all)); } catch (e) {}
  }
  function transferText(t) {
    var meet = (state.name || '').trim() || '모임';
    return '[' + meet + '] ' + t.toName + '님, 정산금 ' + fmt(t.amount) + '원 보내주세요! (보내는 사람: ' + t.fromName + ')';
  }
  function personById(id) {
    for (var i = 0; i < state.people.length; i++) if (state.people[i].id === id) return state.people[i];
    return null;
  }
  function nameOf(id) { var p = personById(id); return p ? p.name : '알 수 없음'; }
  function myId() {
    if (state.myId && personById(state.myId)) return state.myId;
    return state.people.length ? state.people[0].id : null;
  }

  /* ── 참석자·차수 만들기 ───────────────────────── */
  function addPerson(name) {
    var n = String(name || '').trim();
    if (!n) return false;
    if (state.people.length >= MAX_PEOPLE) { toast('참석자는 ' + MAX_PEOPLE + '명까지 넣을 수 있어요.'); return false; }
    if (state.people.some(function (p) { return p.name === n; })) {
      n = n + ' ' + (state.people.filter(function (p) { return p.name.indexOf(n) === 0; }).length + 1);
    }
    var p = { id: uid('p'), name: n };
    state.people.push(p);
    if (!state.myId) state.myId = p.id;
    if (!state.settings.treasurerId) state.settings.treasurerId = p.id;
    // 참석자를 늦게 넣으면 이미 만든 차수의 정산 대상에는 넣지 않는다(중간합류 기본값).
    touch();
    return true;
  }

  function blankRound(index) {
    var ids = state.people.map(function (p) { return p.id; });
    return {
      id: uid('r'),
      title: (index + 1) + '차',
      place: '',
      amount: '',
      alcohol: '',
      alcOn: false,
      payers: [{ id: uid('pay'), personId: ids[0] || null, amount: '' }],
      attendees: ids.slice(),
      weights: {},
      noAlc: []
    };
  }

  function addRound() {
    if (state.rounds.length >= MAX_ROUNDS) { toast('차수는 ' + MAX_ROUNDS + '개까지 추가할 수 있어요.'); return null; }
    var r = blankRound(nextRoundIndex());
    state.rounds.push(r);
    touch();
    render();
    var el = $('.round-card[data-rid="' + r.id + '"]');
    if (el) el.classList.add('is-new');
    return r;
  }

  function nextRoundIndex() {
    var max = -1;
    state.rounds.forEach(function (r) {
      var m = String(r.title || '').match(/(\d+)\s*차/);
      if (m) max = Math.max(max, Number(m[1]) - 1);
    });
    return Math.max(state.rounds.length, max + 1);
  }

  function removePerson(pid) {
    state.people = state.people.filter(function (p) { return p.id !== pid; });
    state.rounds.forEach(function (r) {
      r.attendees = (r.attendees || []).filter(function (id) { return id !== pid; });
      r.noAlc = (r.noAlc || []).filter(function (id) { return id !== pid; });
      if (r.weights) delete r.weights[pid];
      r.payers = (r.payers || []).filter(function (p) { return p.personId !== pid; });
      if (!r.payers.length) r.payers = [{ id: uid('pay'), personId: state.people[0] ? state.people[0].id : null, amount: '' }];
    });
    if (state.myId === pid) state.myId = state.people.length ? state.people[0].id : null;
    if (state.settings.treasurerId === pid) state.settings.treasurerId = state.people.length ? state.people[0].id : null;
    if (state.settings.bearer === pid) state.settings.bearer = 'treasurer';
    touch();
    render();
  }

  /* ── 금액 입력 ────────────────────────────────── */
  function amountText(v) {
    var n = toInt(v);
    return n ? fmt(n) : '';
  }
  function onAmountInput(e) {
    var el = e.target;
    var digits = String(el.value || '').replace(/[^\d]/g, '').slice(0, 10);
    el.value = digits ? Number(digits).toLocaleString('ko-KR') : '';
  }

  /* ── 이동 ─────────────────────────────────────── */
  function setStep(n, opts) {
    if (n === 2 && !state.people.length) {
      toast('참석자를 먼저 추가해 주세요.');
      var pi = $('#personInput');
      if (pi) pi.focus();
      return false;
    }
    if (n === 2 && !state.rounds.length) addRound();
    if (n === 3 && !state.rounds.length) {
      toast('차수를 먼저 추가해 주세요.');
      return false;
    }
    step = n;
    render();
    if (!opts || !opts.silent) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    return true;
  }

  /* ── 렌더: 공통 ───────────────────────────────── */
  function render() {
    renderStepper();
    renderStep1();
    renderStep2();
    renderResults();
    renderAside();
    renderSticky();
    $$('.step').forEach(function (sec) {
      sec.hidden = Number(sec.getAttribute('data-step')) !== step;
    });
    document.title = (state.name ? state.name + ' — ' : '') + '딱정산 · 모임 N빵 정산';
  }

  function renderStepper() {
    $$('.step-tab').forEach(function (tab) {
      var n = Number(tab.getAttribute('data-go'));
      tab.classList.toggle('is-current', n === step);
      tab.classList.toggle('is-done', n < step);
      if (n === step) tab.setAttribute('aria-current', 'step');
      else tab.removeAttribute('aria-current');
    });
  }

  /* ── 렌더: 1단계 ──────────────────────────────── */
  function renderStep1() {
    var nameEl = $('#meetingName');
    if (nameEl && nameEl.value !== state.name) nameEl.value = state.name;
    var dateEl = $('#meetingDate');
    if (dateEl && dateEl.value !== state.date) dateEl.value = state.date || '';
    $('#peopleCount').textContent = state.people.length + '명';

    var list = $('#peopleList');
    list.innerHTML = state.people.map(function (p) {
      var me = p.id === myId();
      return '<span class="person-chip' + (me ? ' is-me' : '') + '">' +
        '<button type="button" class="person-main" data-act="setMe" data-pid="' + p.id + '" aria-pressed="' + me + '" title="' + (me ? '지금 나' : '나로 지정') + '">' +
        '<span class="person-avatar ' + avatarClass(p.name) + '" aria-hidden="true">' + esc(initial(p.name)) + '</span>' +
        '<span class="person-name">' + esc(p.name) + '</span>' +
        (me ? '<span class="me-tag">나</span>' : '') +
        '</button>' +
        '<button type="button" class="person-del" data-act="delPerson" data-pid="' + p.id + '" aria-label="' + esc(p.name) + ' 삭제">×</button>' +
        '</span>';
    }).join('');

    $('#roleFields').hidden = state.people.length === 0;
    var my = $('#mySelect');
    var tr = $('#treasurerSelect');
    if (state.people.length) {
      var opts = state.people.map(function (p) {
        return '<option value="' + p.id + '">' + esc(p.name) + '</option>';
      }).join('');
      my.innerHTML = opts;
      tr.innerHTML = opts;
      my.value = myId() || '';
      tr.value = state.settings.treasurerId || (state.people[0] && state.people[0].id) || '';
    } else {
      my.innerHTML = '';
      tr.innerHTML = '';
    }
    $('#peopleEmptyNotice').hidden = state.people.length > 0;
    $('#personHint').textContent = state.people.length
      ? '이름을 넣고 Enter를 누르면 계속 추가돼요. 동명이인은 ‘지훈 2’처럼 구분해 주세요.'
      : '이름을 넣고 Enter를 누르면 계속 추가돼요. 중간에 온 사람도 모두 넣어 주세요.';

    // 이어서 하기 팁
    var resume = lastOtherMeeting();
    var tip = $('#resumeTip');
    if (resume && !hasContent(state)) {
      tip.hidden = false;
      $('#resumeName').textContent = resume.name || '최근 모임';
    } else {
      tip.hidden = true;
    }
  }

  function lastOtherMeeting() {
    var lastId = null;
    try { lastId = localStorage.getItem(KEY_LAST); } catch (e) {}
    var list = store.meetings.filter(function (m) { return m.id !== state.id; });
    if (!list.length) return null;
    if (lastId) {
      var hit = list.filter(function (m) { return m.id === lastId; })[0];
      if (hit) return hit;
    }
    return list[0];
  }

  /* ── 렌더: 2단계 ──────────────────────────────── */
  function renderStep2() {
    $('#step2Total').querySelector('strong').textContent = fmt(result().totalPaid) + '원';
    var list = $('#roundList');
    if (!state.rounds.length) {
      list.innerHTML = '<div class="empty-rounds"><strong>차수를 추가해 주세요</strong><p>1차만 있어도, 3차까지 있어도 괜찮아요.</p></div>';
      return;
    }
    list.innerHTML = state.rounds.map(roundCardHTML).join('');
  }

  function roundCardHTML(r, idx) {
    idx = state.rounds.indexOf(r);
    var people = state.people;
    var title = r.title || (idx + 1) + '차';
    var amount = toInt(r.amount);
    var alc = r.alcOn ? toInt(r.alcohol) : 0;
    var attendees = (r.attendees || []).filter(function (id) { return personById(id); });
    var noAlc = (r.noAlc || []).filter(function (id) { return attendees.indexOf(id) >= 0; });
    var multi = (r.payers || []).length > 1;

    var payerRows = (r.payers || []).map(function (p, i) {
      var options = '<option value="">결제자 선택</option>' + people.map(function (pp) {
        return '<option value="' + pp.id + '"' + (pp.id === p.personId ? ' selected' : '') + '>' + esc(pp.name) + '</option>';
      }).join('');
      return '<div class="payer-row" data-payer="' + p.id + '">' +
        '<select class="payer-select" data-act="payerPick" data-rid="' + r.id + '" data-payer="' + p.id + '" aria-label="결제한 사람 ' + (i + 1) + '">' + options + '</select>' +
        (multi
          ? '<div class="payer-amount"><input type="text" inputmode="numeric" data-act="payerAmount" data-rid="' + r.id + '" data-payer="' + p.id + '" value="' + esc(amountText(p.amount)) + '" placeholder="0" aria-label="결제 금액"><span class="won">원</span></div>' +
            '<button type="button" class="icon-btn payer-del" data-act="delPayer" data-rid="' + r.id + '" data-payer="' + p.id + '" aria-label="이 결제 줄 삭제">×</button>'
          : '') +
        '</div>';
    }).join('');

    var paidSum = 0;
    (r.payers || []).forEach(function (p) { paidSum += multi ? toInt(p.amount) : amount; });
    var remain = amount - paidSum;

    var chips = people.map(function (pp) {
      var on = attendees.indexOf(pp.id) >= 0;
      var w = (r.weights && r.weights[pp.id] != null) ? Number(r.weights[pp.id]) : 1;
      var flags = '';
      if (on && w !== 1) flags += '<span class="chip-flag">' + (w === 0 ? '면제' : w + '배') + '</span>';
      if (on && noAlc.indexOf(pp.id) >= 0) flags += '<span class="chip-flag blue">술 제외</span>';
      return '<button type="button" class="chip' + (on ? ' is-on' : '') + '" data-act="toggleAttendee" data-rid="' + r.id + '" data-pid="' + pp.id + '" aria-pressed="' + on + '">' +
        esc(pp.name) + flags + '</button>';
    }).join('');

    var per = attendees.length ? Math.round(amount / attendees.length) : 0;
    var missingAlcHint = (r.alcOn && noAlc.length && alc === 0)
      ? '<p class="alc-missing">술 제외한 사람이 있어요. 술값을 넣으면 그 금액은 마신 사람끼리만 나눠요.</p>' : '';
    var alcError = (r.alcOn && toInt(r.alcohol) > amount && amount > 0)
      ? '<p class="alc-missing">술값이 결제 금액보다 커요.</p>' : '';

    return '<article class="round-card" data-rid="' + r.id + '">' +
      '<div class="round-top">' +
        '<input class="round-title-input" type="text" value="' + esc(title) + '" maxlength="14" data-act="roundTitle" data-rid="' + r.id + '" aria-label="차수 이름">' +
        '<button type="button" class="icon-btn" data-act="roundMenu" data-rid="' + r.id + '" aria-label="' + esc(title) + ' 메뉴">⋯</button>' +
      '</div>' +
      '<div class="amount-field">' +
        '<span class="amount-label">결제 금액</span>' +
        '<span class="amount-input"><input type="text" inputmode="numeric" value="' + esc(amountText(r.amount)) + '" placeholder="0" data-act="roundAmount" data-rid="' + r.id + '" aria-label="' + esc(title) + ' 결제 금액"><span class="won">원</span></span>' +
      '</div>' +
      '<div class="sub-options">' +
        '<div class="switch-row">' +
          '<button type="button" class="switch" role="switch" aria-checked="' + (r.alcOn ? 'true' : 'false') + '" data-act="toggleAlc" data-rid="' + r.id + '">' +
            '<span class="switch-track" aria-hidden="true"></span>술값 따로' +
          '</button>' +
          '<span class="switch-hint">마신 사람끼리만 따로 나눠요</span>' +
        '</div>' +
        (r.alcOn
          ? '<div class="alc-field"><span class="amount-label">술값</span><span class="amount-input"><input type="text" inputmode="numeric" value="' + esc(amountText(r.alcohol)) + '" placeholder="0" data-act="roundAlcohol" data-rid="' + r.id + '" aria-label="술값"><span class="won">원</span></span></div>' + alcError + missingAlcHint
          : '') +
      '</div>' +
      '<div class="payer-block">' +
        '<div class="block-head"><span class="block-title">결제한 사람</span>' +
          (multi
            ? (remain === 0 ? '<span class="remain-badge is-ok">딱 맞았어요</span>' : '<span class="remain-badge">' + (remain > 0 ? '남은 금액 ' + fmt(remain) + '원' : '초과 ' + fmt(-remain) + '원') + '</span>')
            : '') +
          (!multi ? '<button type="button" class="link-btn" data-act="addPayer" data-rid="' + r.id + '">나눠 냈어요</button>' : '') +
        '</div>' +
        payerRows +
        (multi ? '<button type="button" class="link-btn" data-act="addPayer" data-rid="' + r.id + '">+ 결제자 추가</button>' : '') +
      '</div>' +
      '<div class="attend-block">' +
        '<div class="block-head"><span class="block-title">참석 <em>' + attendees.length + '명</em></span>' +
          '<button type="button" class="link-btn" data-act="attendAll" data-rid="' + r.id + '">' + (attendees.length === people.length ? '전원 해제' : '전원 선택') + '</button>' +
          (idx > 0 ? '<button type="button" class="link-btn" data-act="copyPrevAttend" data-rid="' + r.id + '">이전 차수와 같게</button>' : '') +
        '</div>' +
        '<div class="attend-chips">' + chips + '</div>' +
      '</div>' +
      '<div class="round-foot">' +
        '<span class="round-sum">' + (attendees.length ? attendees.length + '명 참석 · 1인 약 <b>' + fmt(per) + '원</b>' : '참석자를 체크해 주세요') + '</span>' +
        '<button type="button" class="link-btn" data-act="openWeights" data-rid="' + r.id + '">인원별 조정</button>' +
      '</div>' +
    '</article>';
  }

  /* ── 렌더: 3단계 ──────────────────────────────── */
  function renderResults() {
    var root = $('#resultRoot');
    var res = result();
    if (!state.rounds.length || !state.people.length) {
      root.innerHTML = '<div class="empty-rounds"><strong>아직 정산할 내용이 없어요</strong><p>참석자와 차수별 결제 금액을 넣으면 바로 정산돼요.</p></div>';
      return;
    }
    var total = res.totalPaid;
    var me = myId();
    var myRow = me ? res.people.filter(function (p) { return p.id === me; })[0] : null;
    var transferCount = res.transfers.length;
    var paidMap = res.valid ? paidForMeeting() : {};
    var doneCount = res.valid ? res.transfers.filter(function (t) { return !!paidMap[transferKey(t)]; }).length : 0;
    var unpaidCount = res.valid ? transferCount - doneCount : 0;

    var badge = res.valid
      ? (transferCount > 0 && unpaidCount > 0
        ? '<span class="hero-badge warn">미송금 ' + unpaidCount + '건</span>'
        : '<span class="hero-badge">✓ ' + (transferCount > 0 ? '모두 송금 완료' : '정산 완료') + '</span>')
      : '<span class="hero-badge warn">확인 필요</span>';

    var html = '';

    html += '<div class="result-hero">' +
      '<div class="hero-top">' + badge + '<span class="hero-date">' + esc(fmtDateLong(state.date)) + '</span></div>' +
      '<div class="hero-name">' + esc(state.name || '모임 정산') + '</div>' +
      '<div class="hero-total"><span>모임 총 결제액</span><b>' + fmt(total) + '<em>원</em></b></div>' +
      '<div class="hero-meta">' +
        '<span class="hero-pill">참석 <b>' + res.people.length + '</b>명</span>' +
        '<span class="hero-pill">차수 <b>' + res.rounds.length + '</b>개</span>' +
        '<span class="hero-pill">이체 <b>' + (res.valid ? transferCount : '–') + '</b>건</span>' +
        (res.valid && transferCount > 0 ? '<span class="hero-pill">송금 완료 <b>' + doneCount + '</b>/' + transferCount + '</span>' : '') +
      '</div>' +
    '</div>';

    if (res.blocking.length) {
      html += '<div class="issue-box"><h3>이것만 고치면 정산이 끝나요</h3>' +
        res.blocking.map(function (it) {
          return '<div class="issue-item"><span>' + esc(it.message) + '</span>' +
            (it.roundId ? '<button type="button" data-act="fixIssue" data-rid="' + it.roundId + '">수정</button>' : '') +
            '</div>';
        }).join('') + '</div>';
    }

    // 절사
    var unitLabels = { 1: '1원', 10: '10원', 100: '100원', 1000: '1,000원' };
    var bearerOpts = '<option value="treasurer"' + (state.settings.bearer === 'treasurer' ? ' selected' : '') + '>총무(' + esc(nameOf(state.settings.treasurerId || (state.people[0] && state.people[0].id))) + ')</option>' +
      state.people.map(function (p) {
        return '<option value="' + p.id + '"' + (state.settings.bearer === p.id ? ' selected' : '') + '>' + esc(p.name) + '</option>';
      }).join('');

    html += '<div class="result-card">' +
      '<div class="result-card-head"><h3>절사 설정 <span class="badge-soft">한 번만 내림</span></h3></div>' +
      '<div class="unit-seg" role="group" aria-label="절사 단위">' +
        [1, 10, 100, 1000].map(function (u) {
          return '<button type="button" data-act="setUnit" data-unit="' + u + '" class="' + (res.unit === u ? 'is-on' : '') + '">' + unitLabels[u] + '</button>';
        }).join('') +
      '</div>' +
      '<div class="bearer-row"><label for="bearerSelect">차액 부담</label>' +
        '<select id="bearerSelect" data-act="setBearer">' + bearerOpts + '</select>' +
      '</div>' +
      '<p class="round-note">' + (!res.valid
        ? '확인할 항목을 고치면 절사 차액까지 정리돼요.'
        : res.leftover > 0
          ? (res.unit === 1 ? '1원 단위로 맞춰요. ' : fmt(res.unit) + '원 단위로 내림해요. ') + '차액 <b>' + fmt(res.leftover) + '원</b>은 ' + esc(nameOf(res.bearerId)) + '님이 부담해요.'
          : (res.unit === 1 ? '1원 단위로 딱 맞췄어요.' : fmt(res.unit) + '원 단위로 내렸지만 차액이 없어요.')) +
      '</p>' +
    '</div>';

    // 내 정산
    if (res.people.length) {
      var pills = res.people.map(function (p) {
        return '<button type="button" class="person-pill' + (p.id === me ? ' is-on' : '') + '" data-act="pickMe" data-pid="' + p.id + '">' + esc(p.name) + '</button>';
      }).join('');
      var boxClass = !myRow ? 'is-even' : (myRow.net > 0 ? 'is-recv' : myRow.net < 0 ? 'is-send' : 'is-even');
      var label = !myRow ? '내 정산' : (myRow.net > 0 ? '내가 받을 돈' : myRow.net < 0 ? '내가 보낼 돈' : '정산할 돈이 없어요');
      var amt = myRow ? Math.abs(myRow.net) : 0;
      var sub = myRow ? ('냈음 ' + fmt(myRow.prepaid) + '원 · 부담 ' + fmt(myRow.share) + '원') : '';
      var myLines = '';
      if (myRow && res.valid) {
        res.transfers.forEach(function (t) {
          if (t.from === myRow.id) {
            myLines += '<div class="my-line"><span class="dir out">보냄</span><span>' + esc(t.toName) + '에게</span><b>' + fmt(t.amount) + '원</b></div>';
          } else if (t.to === myRow.id) {
            myLines += '<div class="my-line"><span class="dir in">받음</span><span>' + esc(t.fromName) + '에게서</span><b>' + fmt(t.amount) + '원</b></div>';
          }
        });
      }
      html += '<div class="result-card">' +
        '<div class="result-card-head"><h3>내 정산</h3><span class="muted">이름을 누르면 바뀌어요</span></div>' +
        '<div class="my-pick">' + pills + '</div>' +
        '<div class="my-box ' + boxClass + '">' +
          '<div class="my-label">' + label + '</div>' +
          (myRow ? '<div class="my-amount">' + fmt(amt) + '<em>원</em></div>' : '') +
          '<div class="my-sub">' + esc(sub) + '</div>' +
        '</div>' +
        (myLines ? '<div class="my-lines">' + myLines + '</div>' : '') +
      '</div>';
    }

    // 이체
    html += '<div class="result-card">' +
      '<div class="result-card-head"><h3>이체 안내</h3><span class="muted">' +
        (res.valid ? transferCount + '건 · ' + (res.exactTransfers ? '최소 횟수' : '간편 상계') : '확인 필요') + '</span></div>';
    if (!res.valid) {
      html += '<div class="zero-transfer">위의 내용을 고치면 이체 목록이 만들어져요.</div>';
    } else if (!res.transfers.length) {
      html += '<div class="zero-transfer"><b>서로 주고받을 돈이 없어요</b>이미 딱 맞게 냈어요.</div>';
    } else {
      html += '<div class="transfer-list">' + res.transfers.map(function (t) {
        var mine = t.from === me || t.to === me;
        var tk = transferKey(t);
        var isPaid = !!paidMap[tk];
        return '<div class="transfer-row' + (mine ? ' is-mine' : '') + (isPaid ? ' is-paid' : '') + '">' +
          '<span class="avatar ' + (t.from === me ? 'mine' : avatarClass(t.fromName)) + '" aria-hidden="true">' + esc(initial(t.fromName)) + '</span>' +
          '<span class="t-name">' + esc(t.fromName) + '</span>' +
          '<span class="flow" aria-hidden="true"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h15M13 6l6 6-6 6"/></svg></span>' +
          '<span class="t-name">' + esc(t.toName) + '</span>' +
          '<span class="t-amount">' + fmt(t.amount) + '<em>원</em></span>' +
          '<span class="t-actions">' +
            '<button type="button" class="t-copy" data-act="copyTransfer" data-tkey="' + esc(tk) + '" aria-label="' + esc(t.toName) + '님께 보낼 카톡 문구 복사">문구 복사</button>' +
            '<button type="button" class="t-paid" data-act="togglePaid" data-tkey="' + esc(tk) + '" aria-pressed="' + (isPaid ? 'true' : 'false') + '">' + (isPaid ? '✓ 송금 완료' : '송금 완료 체크') + '</button>' +
          '</span>' +
        '</div>';
      }).join('') + '</div>';
      html += '<p class="round-note">‘문구 복사’를 누르면 그 사람에게 보낼 카톡 문장 1건이 복사돼요. ‘송금 완료 체크’는 이 기기에만 저장되고, 완료한 건은 줄이 그어져요.</p>';
      if (!res.exactTransfers) {
        html += '<p class="round-note">인원이 많아 <b>간편 상계</b>로 정리했어요. 금액은 정확하지만 이체 횟수가 최소라는 보장은 없어요.</p>';
      }
    }
    html += '</div>';

    // 개인별 상세
    html += '<div class="result-card">' +
      '<div class="result-card-head"><h3>개인별 부담</h3><span class="muted">합계 ' + fmt(res.totalPaid) + '원</span></div>' +
      '<div class="detail-table">' + res.people.map(function (p) {
        var open = !!expanded[p.id];
        var netCls = p.net > 0 ? 'plus' : p.net < 0 ? 'minus' : 'zero';
        var netTxt = p.net > 0 ? '+' + fmt(p.net) : p.net < 0 ? '−' + fmt(-p.net) : '0';
        var body = p.details.map(function (d) {
          return '<div class="detail-line"><span>' + esc(d.title) + '</span><b>' + fmt(d.share) + '원</b></div>';
        }).join('');
        return '<div class="detail-row">' +
          '<button type="button" class="detail-sum" data-act="toggleDetail" data-pid="' + p.id + '" aria-expanded="' + open + '">' +
            '<span class="d-name">' + esc(p.name) + (p.id === me ? '<span class="badge-soft">나</span>' : '') + '</span>' +
            '<span class="d-share">' + fmt(p.share) + '원</span>' +
            '<span class="d-net ' + netCls + '">' + netTxt + '</span>' +
          '</button>' +
          (open
            ? '<div class="detail-body">' + body +
              '<div class="detail-line" style="border-top:1px dashed var(--line);padding-top:5px;margin-top:2px"><span>냈음</span><b>' + fmt(p.prepaid) + '원</b></div>' +
              '<p class="detail-foot">' + (p.net > 0 ? '받을 돈 ' + fmt(p.net) + '원' : p.net < 0 ? '보낼 돈 ' + fmt(-p.net) + '원' : '주고받을 돈 없음') + '</p>' +
              '</div>'
            : '') +
        '</div>';
      }).join('') + '</div>' +
    '</div>';

    // 공유
    var canShare = !!(navigator.share && navigator.canShare);
    html += '<div class="result-card">' +
      '<div class="result-card-head"><h3>정산 공유</h3><span class="muted">카톡에 붙여넣기</span></div>' +
      '<div class="share-actions">' +
        '<button type="button" class="btn btn-primary" data-act="copyText"' + (res.valid ? '' : ' disabled') + '>카톡용 텍스트 복사</button>' +
        '<button type="button" class="btn btn-light" data-act="copyLink"' + (res.valid ? '' : ' disabled') + '>내 정산 링크 복사</button>' +
        '<button type="button" class="btn btn-light" data-act="saveImage"' + (res.valid ? '' : ' disabled') + '>영수증 이미지 저장</button>' +
        (canShare ? '<button type="button" class="btn btn-light" data-act="shareImage"' + (res.valid ? '' : ' disabled') + '>공유하기</button>' : '') +
      '</div>' +
      '<p class="share-note">이미지는 영수증 스타일 PNG로 저장돼요. 내 정산 링크를 받은 사람은 같은 조건으로 결과를 보고 금액을 바꿔볼 수 있어요.</p>' +
    '</div>';

    root.innerHTML = html;
  }

  /* ── 렌더: 사이드 ─────────────────────────────── */
  function renderAside() {
    var aside = $('#aside');
    var res = result();
    var me = myId();
    var myRow = me ? res.people.filter(function (p) { return p.id === me; })[0] : null;

    if (!state.people.length) {
      aside.innerHTML = '<div class="side-card">' +
        '<div class="side-title"><h2>이렇게 정산해요</h2></div>' +
        '<div class="side-list">' +
          '<div class="side-row"><span>1</span><span>참석자 이름을 넣고</span></div>' +
          '<div class="side-row"><span>2</span><span>차수별로 결제한 사람·참석자를 체크</span></div>' +
          '<div class="side-row"><span>3</span><span>누가 누구에게 얼마 보낼지 확인</span></div>' +
        '</div>' +
        '<p class="side-note">중간합류·술 제외·절사까지 한 번에 맞춰요. 회원가입 없이 이 브라우저에만 저장됩니다.</p>' +
      '</div>';
      return;
    }

    var side = '<div class="side-card">' +
      '<div class="side-title"><h2>실시간 정산</h2><span class="live-dot">업데이트</span></div>' +
      '<div class="side-total">' + fmt(res.totalPaid) + '<em>원</em></div>' +
      '<div class="side-meta"><span>참석 <b>' + state.people.length + '</b>명</span><span>차수 <b>' + res.rounds.length + '</b>개</span><span>이체 <b>' + (res.valid ? res.transfers.length : '–') + '</b>건</span></div>' +
      '<div class="side-divide"></div>';

    if (myRow) {
      var cls = myRow.net > 0 ? 'plus' : myRow.net < 0 ? 'minus' : '';
      var lbl = myRow.net > 0 ? '받을 돈' : myRow.net < 0 ? '보낼 돈' : '정산 완료';
      var val = myRow.net === 0 ? '0원' : fmt(Math.abs(myRow.net)) + '원';
      side += '<div class="side-my"><span>' + esc(myRow.name) + ' · ' + lbl + '</span><strong class="' + cls + '">' + val + '</strong></div>';
    }

    if (res.valid && res.transfers.length) {
      side += '<div class="side-divide"></div><div class="side-list">' +
        res.transfers.slice(0, 4).map(function (t) {
          return '<div class="side-row"><span>' + esc(t.fromName) + ' → ' + esc(t.toName) + '</span><b>' + fmt(t.amount) + '원</b></div>';
        }).join('') +
        (res.transfers.length > 4 ? '<div class="side-row"><span>외 ' + (res.transfers.length - 4) + '건</span></div>' : '') +
        '</div>';
    }

    side += '<button type="button" class="btn ' + (step === 3 ? 'btn-dark' : 'btn-primary') + ' side-cta" data-act="' + (step === 3 ? 'copyText' : 'goStep') + '"' + (step === 3 ? (res.valid ? '' : ' disabled') : ' data-step="3"') + '>' +
      (step === 3 ? '카톡으로 복사하기' : '정산 결과 보기') + '</button>' +
      '<p class="side-note">입력한 모임은 이 브라우저에 자동 저장돼요.</p>' +
      '</div>';
    aside.innerHTML = side;
  }

  /* ── 렌더: 하단바 ─────────────────────────────── */
  function renderSticky() {
    var bar = $('#stickyBar');
    if (step === 3) { bar.hidden = true; return; }
    bar.hidden = false;
    var res = result();
    if (step === 1) {
      $('#stickyLabel').textContent = '참석자';
      $('#stickyValue').textContent = state.people.length + '명';
      $('#stickyMeta').textContent = state.people.length ? '다음은 차수별 비용' : '이름을 넣어 주세요';
      setBarBtn('차수 입력하기');
    } else {
      $('#stickyLabel').textContent = '총 결제액';
      $('#stickyValue').textContent = fmt(res.totalPaid) + '원';
      var me = myId();
      var mine = me ? res.people.filter(function (p) { return p.id === me; })[0] : null;
      $('#stickyMeta').textContent = res.rounds.length + '개 차수 · ' + res.people.length + '명' +
        (mine ? ' · ' + (mine.net > 0 ? '받을 ' + fmt(mine.net) + '원' : mine.net < 0 ? '보낼 ' + fmt(-mine.net) + '원' : '정산 완료') : '');
      setBarBtn('정산 결과 보기');
    }
  }
  function setBarBtn(label) {
    $('#stickyBtn').textContent = label;
  }

  /* ── 이벤트 ───────────────────────────────────── */
  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-act]');
    if (!el) {
      if (e.target.classList && e.target.classList.contains('overlay')) closeSheet();
      return;
    }
    var act = el.getAttribute('data-act');
    var rid = el.getAttribute('data-rid');
    var pid = el.getAttribute('data-pid');
    var round, person;

    switch (act) {
      case 'goStep': {
        var target = Number(el.getAttribute('data-step'));
        if (!target) target = step + 1;
        setStep(target);
        break;
      }
      case 'setMe':
        state.myId = pid;
        touch();
        renderStep1();
        renderResults();
        renderAside();
        toast(nameOf(pid) + '님을 나로 지정했어요.');
        break;
      case 'delPerson':
        person = personById(pid);
        if (!person) break;
        confirmSheet('참석자 빼기', '“' + esc(person.name) + '”님을 빼면 차수별 참석·결제 내역에서도 빠져요.', '빼기', function () {
          removePerson(pid);
          toast(person.name + '님을 뺐어요.');
        });
        break;
      case 'toggleAttendee': {
        round = state.rounds.filter(function (r) { return r.id === rid; })[0];
        if (!round) break;
        var on = (round.attendees || []).indexOf(pid) >= 0;
        if (on) {
          round.attendees = round.attendees.filter(function (id) { return id !== pid; });
          round.noAlc = (round.noAlc || []).filter(function (id) { return id !== pid; });
          if (round.weights) delete round.weights[pid];
        } else {
          round.attendees = (round.attendees || []).concat([pid]);
        }
        touch();
        rerenderRound(rid);
        refreshNumbers();
        break;
      }
      case 'attendAll': {
        round = state.rounds.filter(function (r) { return r.id === rid; })[0];
        if (!round) break;
        var all = state.people.map(function (p) { return p.id; });
        round.attendees = (round.attendees || []).length === all.length ? [] : all;
        round.noAlc = (round.noAlc || []).filter(function (id) { return round.attendees.indexOf(id) >= 0; });
        touch();
        rerenderRound(rid);
        refreshNumbers();
        break;
      }
      case 'copyPrevAttend': {
        var idx = state.rounds.map(function (r) { return r.id; }).indexOf(rid);
        round = state.rounds[idx];
        var prev = state.rounds[idx - 1];
        if (round && prev) {
          round.attendees = prev.attendees.slice();
          round.weights = deepCopy(prev.weights || {});
          round.noAlc = prev.noAlc.slice();
          touch();
          rerenderRound(rid);
          refreshNumbers();
          toast('이전 차수 인원으로 맞췄어요.');
        }
        break;
      }
      case 'toggleAlc': {
        round = state.rounds.filter(function (r) { return r.id === rid; })[0];
        if (!round) break;
        round.alcOn = !round.alcOn;
        if (!round.alcOn) round.alcohol = '';
        touch();
        rerenderRound(rid);
        refreshNumbers();
        break;
      }
      case 'addPayer': {
        round = state.rounds.filter(function (r) { return r.id === rid; })[0];
        if (!round) break;
        if (round.payers.length === 1) {
          // 한 명이 전액 낸 상태에서 나누면, 남은 금액을 새 줄로 넘긴다.
          var full = toInt(round.amount);
          round.payers[0].amount = full;
        }
        round.payers.push({ id: uid('pay'), personId: state.people[0] ? state.people[0].id : null, amount: '' });
        touch();
        rerenderRound(rid);
        refreshNumbers();
        break;
      }
      case 'delPayer': {
        round = state.rounds.filter(function (r) { return r.id === rid; })[0];
        if (!round) break;
        var payId = el.getAttribute('data-payer');
        round.payers = round.payers.filter(function (p) { return p.id !== payId; });
        if (!round.payers.length) round.payers = [{ id: uid('pay'), personId: state.people[0] ? state.people[0].id : null, amount: '' }];
        touch();
        rerenderRound(rid);
        refreshNumbers();
        break;
      }
      case 'roundMenu': {
        round = state.rounds.filter(function (r) { return r.id === rid; })[0];
        if (!round) break;
        openRoundMenu(round);
        break;
      }
      case 'openWeights':
        openWeights(rid);
        break;
      case 'openMatrix':
        openMatrix();
        break;
      case 'matrixToggle': {
        round = state.rounds.filter(function (r) { return r.id === rid; })[0];
        if (!round) break;
        var has = (round.attendees || []).indexOf(pid) >= 0;
        if (has) {
          round.attendees = round.attendees.filter(function (id) { return id !== pid; });
          round.noAlc = (round.noAlc || []).filter(function (id) { return id !== pid; });
          if (round.weights) delete round.weights[pid];
        } else {
          round.attendees = (round.attendees || []).concat([pid]);
        }
        touch();
        rerenderRound(rid);
        refreshNumbers();
        openMatrix(true);
        break;
      }
      case 'setWeight': {
        var w = Number(el.getAttribute('data-w'));
        round = state.rounds.filter(function (r) { return r.id === rid; })[0];
        if (!round) break;
        round.weights = round.weights || {};
        if (w === 1) delete round.weights[pid];
        else round.weights[pid] = w;
        touch();
        rerenderRound(rid);
        openWeights(rid, true);
        refreshNumbers();
        break;
      }
      case 'toggleNoAlc': {
        round = state.rounds.filter(function (r) { return r.id === rid; })[0];
        if (!round) break;
        var has = (round.noAlc || []).indexOf(pid) >= 0;
        round.noAlc = has ? round.noAlc.filter(function (id) { return id !== pid; }) : (round.noAlc || []).concat([pid]);
        if (!has && !toInt(round.alcohol)) {
          toast('이 차수는 술값이 0원이라, 술값을 입력해야 나뉘어요.');
        }
        touch();
        rerenderRound(rid);
        openWeights(rid, true);
        refreshNumbers();
        break;
      }
      case 'setUnit':
        state.settings.unit = Number(el.getAttribute('data-unit')) || 1;
        touch();
        renderResults();
        renderAside();
        break;
      case 'pickMe':
        state.myId = pid;
        touch();
        renderResults();
        renderAside();
        renderStep1();
        break;
      case 'toggleDetail':
        expanded[pid] = !expanded[pid];
        renderResults();
        break;
      case 'fixIssue': {
        var r2 = state.rounds.filter(function (r) { return r.id === rid; })[0];
        setStep(2);
        if (r2) {
          setTimeout(function () {
            var card = $('.round-card[data-rid="' + r2.id + '"]');
            if (card) {
              card.scrollIntoView({ behavior: 'smooth', block: 'center' });
              var inp = $('input[data-act="roundAmount"]', card);
              if (inp) setTimeout(function () { inp.focus(); }, 320);
            }
          }, 60);
        }
        break;
      }
      case 'copyText':
        copyResultText(true);
        break;
      case 'copyTransfer': {
        var tk2 = el.getAttribute('data-tkey');
        var tr = result().transfers.filter(function (t) { return transferKey(t) === tk2; })[0];
        if (!tr) break;
        var msgText = transferText(tr);
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(msgText).then(function () { toast(tr.toName + '님께 보낼 문구를 복사했어요. 카톡에 붙여넣으세요.'); },
            function () { fallbackCopy(msgText); toast(tr.toName + '님께 보낼 문구를 복사했어요.'); });
        } else {
          fallbackCopy(msgText);
          toast(tr.toName + '님께 보낼 문구를 복사했어요.');
        }
        break;
      }
      case 'togglePaid': {
        var tk3 = el.getAttribute('data-tkey');
        var nowOn = el.getAttribute('aria-pressed') !== 'true';
        setPaidFlag(tk3, nowOn);
        renderResults();
        renderAside();
        toast(nowOn ? '송금 완료로 체크했어요.' : '송금 완료 체크를 풀었어요.');
        break;
      }
      case 'copyLink': {
        var link = shareUrl();
        function linkDone() { toast('내 정산 링크를 복사했어요. 받은 사람은 같은 조건으로 볼 수 있어요.'); }
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(link).then(linkDone).catch(function () { fallbackCopy(link); linkDone(); });
        } else {
          fallbackCopy(link);
          linkDone();
        }
        break;
      }
      case 'saveImage':
        saveReceipt('download');
        break;
      case 'shareImage':
        saveReceipt('share');
        break;
      case 'openRecent':
        openRecent();
        break;
      case 'uploadData':
        triggerImport();
        break;
      case 'resumeMeeting': {
        var target2 = lastOtherMeeting();
        if (target2) loadMeeting(target2.id);
        break;
      }
      case 'recentOpen': {
        var mid = el.getAttribute('data-mid');
        closeSheet();
        loadMeeting(mid);
        break;
      }
      case 'recentDup': {
        var mid2 = el.getAttribute('data-mid');
        duplicateMeeting(mid2);
        break;
      }
      case 'recentDel': {
        var mid3 = el.getAttribute('data-mid');
        var mm = store.meetings.filter(function (x) { return x.id === mid3; })[0];
        if (!mm) break;
        confirmSheet('최근 모임 삭제', '“' + esc(mm.name || '이름 없는 모임') + '” 기록을 지울까요? 되돌릴 수 없어요.', '삭제', function () {
          store.meetings = store.meetings.filter(function (x) { return x.id !== mid3; });
          writeStore();
          if (state.id === mid3) { /* 지금 열린 모임은 화면에 그대로 둔다 */ }
          openRecent();
          toast('기록을 지웠어요.');
        });
        break;
      }
      case 'exportData':
        exportData();
        break;
      case 'wipeData':
        confirmSheet('저장된 모임 모두 지우기', '이 브라우저에 저장된 최근 모임 기록을 모두 지워요. 지금 화면의 모임은 그대로 남아요.', '모두 지우기', function () {
          store.meetings = [];
          writeStore();
          try { localStorage.removeItem(KEY_LAST); } catch (e2) {}
          closeSheet();
          toast('저장된 기록을 지웠어요.');
        });
        break;
      case 'addRound':
        addRound();
        break;
      case 'delRound':
        deleteRound(rid);
        break;
      case 'closeSheet':
        closeSheet();
        break;
      case 'newMeeting':
        newMeeting();
        break;
    }
  });

  // 입력 (포커스 유지가 필요한 것들)
  document.addEventListener('input', function (e) {
    var el = e.target;
    var act = el.getAttribute && el.getAttribute('data-act');
    if (!act) return;
    if (act === 'roundAmount' || act === 'roundAlcohol' || act === 'payerAmount') onAmountInput(e);

    var rid = el.getAttribute('data-rid');
    var round = rid ? state.rounds.filter(function (r) { return r.id === rid; })[0] : null;

    if (act === 'roundAmount' && round) {
      round.amount = el.value.replace(/[^\d]/g, '');
      touch(); refreshNumbers(); updateRoundFoot(round);
    } else if (act === 'roundAlcohol' && round) {
      round.alcohol = el.value.replace(/[^\d]/g, '');
      touch(); refreshNumbers(); updateRoundFoot(round);
    } else if (act === 'payerAmount' && round) {
      var payId = el.getAttribute('data-payer');
      var pay = round.payers.filter(function (p) { return p.id === payId; })[0];
      if (pay) { pay.amount = el.value.replace(/[^\d]/g, ''); touch(); updateRemain(round); refreshNumbers(); }
    } else if (act === 'roundTitle' && round) {
      round.title = el.value;
      touch();
      refreshNumbers();
    } else if (act === 'meetingName') {
      state.name = el.value;
      touch();
    }
  });

  document.addEventListener('change', function (e) {
    var el = e.target;
    var act = el.getAttribute && el.getAttribute('data-act');
    var rid = el.getAttribute && el.getAttribute('data-rid');
    if (!act) return;
    var round = rid ? state.rounds.filter(function (r) { return r.id === rid; })[0] : null;

    if (act === 'payerPick' && round) {
      var payId = el.getAttribute('data-payer');
      var pay = round.payers.filter(function (p) { return p.id === payId; })[0];
      if (pay) pay.personId = el.value || null;
      touch(); refreshNumbers();
    } else if (act === 'setBearer') {
      var v = el.value;
      state.settings.bearer = v === 'treasurer' ? 'treasurer' : v;
      touch(); renderResults(); renderAside();
    }
  });

  // 이름·날짜
  $('#meetingName').addEventListener('input', function (e) {
    state.name = e.target.value;
    touch();
    document.title = (state.name ? state.name + ' — ' : '') + '딱정산 · 모임 N빵 정산';
  });
  $('#meetingDate').addEventListener('change', function (e) {
    state.date = e.target.value;
    touch();
    renderResults();
  });
  $('#mySelect').addEventListener('change', function (e) {
    state.myId = e.target.value || null;
    touch(); renderStep1(); renderResults(); renderAside();
  });
  $('#treasurerSelect').addEventListener('change', function (e) {
    state.settings.treasurerId = e.target.value || null;
    touch(); renderResults(); renderAside();
  });

  // 참석자 추가
  $('#personForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var input = $('#personInput');
    if (addPerson(input.value)) {
      input.value = '';
      render();
      input.focus();
    } else {
      input.value = '';
      input.focus();
    }
  });

  // 스텝퍼
  $$('.step-tab').forEach(function (tab) {
    tab.addEventListener('click', function () {
      setStep(Number(tab.getAttribute('data-go')));
    });
  });

  // 헤더
  $('#btnRecent').addEventListener('click', openRecent);
  $('#btnRecent2').addEventListener('click', openRecent);
  $('#btnNew').addEventListener('click', newMeeting);
  $('#btnResume').addEventListener('click', function () {
    var m = lastOtherMeeting();
    if (m) loadMeeting(m.id);
  });
  $('#stickyBtn').addEventListener('click', function () {
    setStep(step + 1);
  });
  $('#btnAddRound').addEventListener('click', addRound);

  /* ── 부분 갱신 ────────────────────────────────── */
  function rerenderRound(rid) {
    var el = $('.round-card[data-rid="' + rid + '"]');
    var r = state.rounds.filter(function (x) { return x.id === rid; })[0];
    if (!el || !r) { renderStep2(); return; }
    var tmp = document.createElement('div');
    tmp.innerHTML = roundCardHTML(r);
    el.replaceWith(tmp.firstElementChild);
  }
  function refreshNumbers() {
    var res = result();
    $('#step2Total').querySelector('strong').textContent = fmt(res.totalPaid) + '원';
    renderAside();
    renderSticky();
    if (step === 3) renderResults();
    else {
      // 3단계 미리보기는 다음 진입 때 갱신된다
    }
    $$('.round-card').forEach(function (card) {
      var r = state.rounds.filter(function (x) { return x.id === card.getAttribute('data-rid'); })[0];
      if (r) updateRoundFoot(r, card);
    });
  }
  function updateRoundFoot(r, cardEl) {
    var card = cardEl || $('.round-card[data-rid="' + r.id + '"]');
    if (!card) return;
    var sum = $('.round-sum', card);
    if (!sum) return;
    var attendees = (r.attendees || []).filter(function (id) { return personById(id); });
    var per = attendees.length ? Math.round(toInt(r.amount) / attendees.length) : 0;
    sum.innerHTML = attendees.length
      ? attendees.length + '명 참석 · 1인 약 <b>' + fmt(per) + '원</b>'
      : '참석자를 체크해 주세요';
  }
  function updateRemain(round) {
    var card = $('.round-card[data-rid="' + round.id + '"]');
    if (!card) return;
    var badge = $('.remain-badge', card);
    if (!badge) return;
    var amount = toInt(round.amount);
    var sum = 0;
    round.payers.forEach(function (p) { sum += toInt(p.amount); });
    var remain = amount - sum;
    badge.className = 'remain-badge' + (remain === 0 ? ' is-ok' : '');
    badge.textContent = remain === 0 ? '딱 맞았어요' : (remain > 0 ? '남은 금액 ' + fmt(remain) + '원' : '초과 ' + fmt(-remain) + '원');
  }

  /* ── 모임 관리 ────────────────────────────────── */
  function newMeeting() {
    var had = hasContent(state);
    persistMeeting();
    state = blankMeeting();
    expanded = {};
    invalidate();
    step = 1;
    render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (had) toast('새 모임을 시작했어요. 이전 모임은 최근 모임에 저장됐어요.');
  }

  function loadMeeting(id) {
    var m = store.meetings.filter(function (x) { return x.id === id; })[0];
    if (!m) { toast('모임을 찾을 수 없어요.'); return; }
    persistMeeting();
    state = deepCopy(m);
    // 예전 기록 호환
    state.settings = state.settings || { unit: 1, bearer: 'treasurer', treasurerId: null };
    if (!state.settings.unit) state.settings.unit = 1;
    state.rounds = (state.rounds || []).map(function (r) {
      r.payers = (r.payers && r.payers.length) ? r.payers : [{ id: uid('pay'), personId: state.people[0] && state.people[0].id, amount: '' }];
      r.attendees = r.attendees || [];
      r.noAlc = r.noAlc || [];
      r.weights = r.weights || {};
      return r;
    });
    expanded = {};
    invalidate();
    step = state.rounds.length ? 2 : 1;
    if (state.people.length && !state.rounds.length) step = 2;
    render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    toast('“' + (state.name || '최근 모임') + '”을 불러왔어요.');
  }

  function duplicateMeeting(id) {
    var m = store.meetings.filter(function (x) { return x.id === id; })[0];
    if (!m) return;
    persistMeeting();
    var copy = deepCopy(m);
    copy.id = uid('m');
    copy.name = (m.name || '모임') + ' (복제)';
    copy.rounds.forEach(function (r) {
      r.id = uid('r');
      r.payers.forEach(function (p) { p.id = uid('pay'); });
    });
    copy.updatedAt = Date.now();
    store.meetings.unshift(copy);
    store.meetings = store.meetings.slice(0, 24);
    writeStore();
    closeSheet();
    state = deepCopy(copy);
    invalidate();
    step = 2;
    render();
    toast('모임을 복제했어요. 금액만 바꿔 쓰면 돼요.');
  }

  function deleteRound(rid) {
    var idx = state.rounds.map(function (r) { return r.id; }).indexOf(rid);
    if (idx < 0) return;
    var removed = state.rounds[idx];
    confirmSheet('차수 삭제', '“' + esc(removed.title || (idx + 1) + '차') + '”와 입력한 금액이 빠져요.', '삭제', function () {
      state.rounds.splice(idx, 1);
      touch();
      renderStep2();
      refreshNumbers();
      renderResults();
      toast('차수를 지웠어요.');
    });
  }

  /* ── 시트 ─────────────────────────────────────── */
  var overlay = $('#overlay');
  function openSheet(title, html) {
    sheetReturnFocus = document.activeElement;
    $('#sheetTitle').textContent = title;
    $('#sheetBody').innerHTML = html;
    overlay.hidden = false;
    document.body.style.overflow = 'hidden';
    setTimeout(function () {
      var first = $('#sheetBody button, #sheetBody input, #sheetBody select');
      if (first) first.focus({ preventScroll: true });
    }, 40);
  }
  function closeSheet() {
    overlay.hidden = true;
    document.body.style.overflow = '';
    $('#sheetBody').innerHTML = '';
    if (sheetReturnFocus && sheetReturnFocus.isConnected) {
      try { sheetReturnFocus.focus({ preventScroll: true }); } catch (e) {}
    }
    sheetReturnFocus = null;
  }
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !overlay.hidden) closeSheet();
  });

  function confirmSheet(title, message, label, onOk) {
    openSheet(title,
      '<p class="sheet-desc">' + message + '</p>' +
      '<div class="sheet-actions">' +
        '<button type="button" class="btn btn-light" data-act="closeSheet">취소</button>' +
        '<button type="button" class="btn btn-dark" id="confirmOk">' + esc(label) + '</button>' +
      '</div>');
    var ok = $('#confirmOk');
    if (ok) ok.addEventListener('click', function () {
      closeSheet();
      onOk();
    }, { once: true });
  }

  function openRoundMenu(round) {
    openSheet((round.title || '차수') + ' 메뉴',
      '<p class="sheet-desc">이 차수만 지우거나, 이름을 바꿀 수 있어요. 이름은 카드에서 바로 고칠 수 있어요.</p>' +
      '<div class="sheet-actions">' +
        '<button type="button" class="btn btn-light" data-act="closeSheet">닫기</button>' +
        '<button type="button" class="btn btn-dark" data-act="delRound" data-rid="' + round.id + '">이 차수 삭제</button>' +
      '</div>');
  }

  function matrixHTML() {
    var rounds = state.rounds;
    var head = '<tr><th scope="col">이름</th>' + rounds.map(function (r) {
      return '<th scope="col">' + esc((r.title || '차수').replace(/\s+/g, ' ')) + '</th>';
    }).join('') + '</tr>';
    var body = state.people.map(function (p) {
      return '<tr><th scope="row">' + esc(p.name) + '</th>' + rounds.map(function (r) {
        var on = (r.attendees || []).indexOf(p.id) >= 0;
        return '<td><button type="button" class="mtx' + (on ? ' is-on' : '') + '" data-act="matrixToggle" data-rid="' + r.id + '" data-pid="' + p.id + '" aria-pressed="' + on + '" aria-label="' + esc(p.name) + ' ' + esc(r.title || '차수') + ' 참석">✓</button></td>';
      }).join('') + '</tr>';
    }).join('');
    var foot = '<tr><th scope="row">참석 인원</th>' + rounds.map(function (r) {
      var n = (r.attendees || []).filter(function (id) { return personById(id); }).length;
      return '<td>' + n + '명</td>';
    }).join('') + '</tr>';
    return '<div class="matrix-wrap"><table class="matrix"><thead>' + head + '</thead><tbody>' + body +
      '</tbody><tfoot>' + foot + '</tfoot></table></div>' +
      '<p class="sheet-note">칸을 눌러 참석을 바꿔요. 술 제외·가중치는 각 차수의 <b>인원별 조정</b>에서 정해요.</p>';
  }

  function openMatrix(keepOpen) {
    var html = matrixHTML();
    if (keepOpen && !overlay.hidden) {
      $('#sheetBody').innerHTML = html;
    } else {
      openSheet('참석 매트릭스', html);
    }
  }

  function openWeights(rid, keepOpen) {
    var round = state.rounds.filter(function (r) { return r.id === rid; })[0];
    if (!round) return;
    var attendees = (round.attendees || []).filter(function (id) { return personById(id); });
    if (!attendees.length) {
      toast('먼저 이 차수의 참석자를 체크해 주세요.');
      return;
    }
    var html = '<p class="sheet-desc">' + esc(round.title || '차수') + '에 온 사람별로 먹은 양과 술 여부를 조정해요. 그냥 나눠 먹었다면 손대지 않아도 돼요.</p>' +
      '<div class="weight-list">' + attendees.map(function (id) {
        var w = (round.weights && round.weights[id] != null) ? Number(round.weights[id]) : 1;
        var noAlc = (round.noAlc || []).indexOf(id) >= 0;
        return '<div class="weight-row">' +
          '<div class="weight-top"><span class="weight-name">' + esc(nameOf(id)) + '</span>' +
            '<button type="button" class="noalc-toggle' + (noAlc ? ' is-on' : '') + '" data-act="toggleNoAlc" data-rid="' + rid + '" data-pid="' + id + '" aria-pressed="' + noAlc + '">술 제외</button>' +
          '</div>' +
          '<div class="seg" role="group" aria-label="' + esc(nameOf(id)) + ' 먹은 양 가중치">' + WEIGHTS.map(function (wv) {
            return '<button type="button" data-act="setWeight" data-rid="' + rid + '" data-pid="' + id + '" data-w="' + wv + '" aria-pressed="' + (w === wv) + '" class="' + (w === wv ? 'is-on' : '') + '">' + (wv === 0 ? '면제' : wv + '배') + '</button>';
          }).join('') + '</div>' +
        '</div>';
      }).join('') + '</div>' +
      '<p class="sheet-note"><b>0.5배</b>는 적게 먹은 사람, <b>1.5배</b>는 많이 먹은 사람, <b>면제</b>는 생일자처럼 안 내는 사람이에요. 술값은 ‘술 제외’한 사람을 빼고 똑같이 나눠요.</p>' +
      '<button type="button" class="btn btn-dark btn-block" data-act="closeSheet" style="margin-top:14px">완료</button>';
    if (keepOpen && !overlay.hidden) {
      $('#sheetBody').innerHTML = html;
    } else {
      openSheet('인원별 조정', html);
    }
  }

  function openRecent() {
    var list = store.meetings.slice();
    var body;
    if (!list.length) {
      body = '<div class="empty-state"><strong>저장된 모임이 없어요</strong><p>정산을 만들면 자동으로 저장돼요.</p></div>';
    } else {
      body = '<p class="sheet-desc">이 브라우저에 저장된 모임이에요. 눌러서 불러오거나 복제할 수 있어요.</p><div class="recent-list">' +
        list.map(function (m) {
          var total = 0;
          (m.rounds || []).forEach(function (r) { total += toInt(r.amount); });
          var d = m.date ? fmtDateShort(m.date) : '';
          return '<div class="recent-item">' +
            '<button type="button" class="recent-main" data-act="recentOpen" data-mid="' + m.id + '">' +
              '<span class="recent-name">' + esc(m.name || '이름 없는 모임') + '</span>' +
              '<span class="recent-meta">' + esc(d) + (d ? ' · ' : '') + (m.people || []).length + '명 · ' + fmt(total) + '원</span>' +
            '</button>' +
            '<div class="recent-actions">' +
              '<button type="button" class="icon-btn" data-act="recentDup" data-mid="' + m.id + '" aria-label="복제">' +
                '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M15 5.5A2.5 2.5 0 0 0 12.5 3H6a3 3 0 0 0-3 3v6.5A2.5 2.5 0 0 0 5.5 15"/></svg>' +
              '</button>' +
              '<button type="button" class="icon-btn" data-act="recentDel" data-mid="' + m.id + '" aria-label="삭제">' +
                '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9 7V4.5h6V7M6.5 7l.8 12.2A2 2 0 0 0 9.3 21h5.4a2 2 0 0 0 2-1.8L17.5 7"/></svg>' +
              '</button>' +
            '</div>' +
          '</div>';
        }).join('') + '</div>';
    }
    body += '<div class="sheet-actions">' +
      '<button type="button" class="btn btn-light" data-act="exportData">JSON 내보내기</button>' +
      '<button type="button" class="btn btn-light" data-act="uploadData">불러오기</button>' +
      '<button type="button" class="btn btn-light" data-act="wipeData">전체 삭제</button>' +
      '</div>' +
      '<p class="sheet-note">모임 정보는 서버로 보내지 않고 이 브라우저에만 저장돼요. 브라우저 데이터를 지우면 기록도 사라져요.</p>';
    openSheet('최근 모임', body);
  }

  /* ── 데이터 백업 ──────────────────────────────── */
  function downloadBlob(blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }
  function exportData() {
    persistMeeting();
    var data = { app: 'nbbang', version: 1, exportedAt: new Date().toISOString(), meetings: store.meetings };
    downloadBlob(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), '딱정산_백업_' + todayISO() + '.json');
    toast('JSON 파일로 내보냈어요.');
  }
  function triggerImport() {
    var input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/json,.json';
    input.addEventListener('change', function () {
      var file = input.files && input.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () {
        try {
          var data = JSON.parse(String(reader.result));
          var incoming = Array.isArray(data) ? data : (data.meetings || []);
          if (!Array.isArray(incoming)) throw new Error('format');
          var added = 0;
          incoming.forEach(function (m) {
            if (!m || !m.id || !Array.isArray(m.people)) return;
            if (store.meetings.some(function (x) { return x.id === m.id; })) m.id = uid('m');
            m.updatedAt = m.updatedAt || Date.now();
            store.meetings.push(m);
            added++;
          });
          store.meetings.sort(function (a, b) { return (b.updatedAt || 0) - (a.updatedAt || 0); });
          store.meetings = store.meetings.slice(0, 24);
          writeStore();
          closeSheet();
          toast(added ? added + '개 모임을 불러왔어요.' : '불러올 모임이 없어요.');
        } catch (err2) {
          toast('파일을 읽을 수 없어요. 딱정산 JSON 백업 파일인지 확인해 주세요.');
        }
      };
      reader.readAsText(file);
    });
    input.click();
  }

  /* ── 내 정산 링크 (URL 쿼리로 조건 직렬화·복원) ── */
  function encodeMeeting(m) {
    function pidx(id) {
      for (var i = 0; i < m.people.length; i++) if (m.people[i].id === id) return i;
      return -1;
    }
    var payload = {
      n: m.name || '',
      d: m.date || '',
      p: m.people.map(function (x) { return x.name; }),
      r: (m.rounds || []).map(function (r) {
        var w = [];
        Object.keys(r.weights || {}).forEach(function (k) {
          var i = pidx(k);
          if (i >= 0) w.push([i, r.weights[k]]);
        });
        return {
          t: r.title || '', pl: r.place || '', a: r.amount || '', al: r.alcohol || '', ao: r.alcOn ? 1 : 0,
          py: (r.payers || []).map(function (x) { return [pidx(x.personId), x.amount || '']; }),
          at: (r.attendees || []).map(pidx).filter(function (i) { return i >= 0; }),
          w: w,
          na: (r.noAlc || []).map(pidx).filter(function (i) { return i >= 0; })
        };
      }),
      u: m.settings.unit || 1,
      b: m.settings.bearer === 'treasurer' ? 'treasurer' : pidx(m.settings.bearer),
      tr: pidx(m.settings.treasurerId),
      me: pidx(m.myId)
    };
    var json = JSON.stringify(payload);
    var bytes = new TextEncoder().encode(json);
    var bin = '';
    bytes.forEach(function (b) { bin += String.fromCharCode(b); });
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function decodeMeeting(code) {
    try {
      var b64 = String(code).replace(/-/g, '+').replace(/_/g, '/');
      while (b64.length % 4) b64 += '=';
      var bin = atob(b64);
      var bytes = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      var o = JSON.parse(new TextDecoder().decode(bytes));
      if (!o || !Array.isArray(o.p) || !Array.isArray(o.r)) return null;
      var m = blankMeeting();
      m.name = String(o.n || '');
      m.date = /^\d{4}-\d{2}-\d{2}$/.test(o.d || '') ? o.d : todayISO();
      m.people = o.p.slice(0, MAX_PEOPLE).map(function (name) {
        return { id: uid('p'), name: String(name || '이름') };
      });
      var ids = m.people.map(function (p) { return p.id; });
      function pick(idx) {
        idx = Number(idx);
        return (idx >= 0 && idx < ids.length) ? ids[idx] : null;
      }
      m.rounds = o.r.slice(0, MAX_ROUNDS).map(function (r, idx) {
        var payers = (r.py || []).map(function (x) {
          return { id: uid('pay'), personId: pick(x[0]), amount: String(x[1] || '') };
        }).filter(function (x) { return x.personId; });
        var weights = {};
        (r.w || []).forEach(function (x) {
          var id = pick(x[0]);
          var w = Number(x[1]);
          if (id && isFinite(w)) weights[id] = w;
        });
        return {
          id: uid('r'),
          title: String(r.t || ((idx + 1) + '차')),
          place: String(r.pl || ''),
          amount: String(r.a || ''),
          alcohol: String(r.al || ''),
          alcOn: !!r.ao,
          payers: payers.length ? payers : [{ id: uid('pay'), personId: ids[0] || null, amount: '' }],
          attendees: (r.at || []).map(pick).filter(Boolean),
          weights: weights,
          noAlc: (r.na || []).map(pick).filter(Boolean)
        };
      });
      var unit = Number(o.u);
      m.settings = {
        unit: [1, 10, 100, 1000].indexOf(unit) >= 0 ? unit : 1,
        bearer: 'treasurer',
        treasurerId: pick(o.tr) || ids[0] || null
      };
      if (typeof o.b === 'string' && o.b === 'treasurer') m.settings.bearer = 'treasurer';
      else {
        var bearerId = pick(o.b);
        if (bearerId) m.settings.bearer = bearerId;
      }
      m.myId = pick(o.me) || ids[0] || null;
      return m;
    } catch (e) { return null; }
  }

  function shareUrl() {
    return location.origin + location.pathname + '?s=' + encodeMeeting(state);
  }

  function loadSharedFromUrl() {
    var code = null;
    try { code = new URLSearchParams(location.search).get('s'); } catch (e) { return null; }
    if (!code) return null;
    return decodeMeeting(code);
  }

  /* ── 공유 텍스트 ──────────────────────────────── */
  function payerNamesOf(r) {
    var names = (r.payers || []).map(function (p) {
      var pn = personById(p.personId);
      return pn ? pn.name : null;
    }).filter(Boolean);
    return names.length ? names.join('·') : '결제자 없음';
  }
  function buildShareText() {
    var res = result();
    if (!res.valid) return '';
    var lines = [];
    lines.push('🍻 ' + (state.name || '모임') + ' 정산' + (state.date ? ' (' + fmtDateShort(state.date) + ')' : ''));
    lines.push('');
    lines.push('총 ' + fmt(res.totalPaid) + '원 · ' + res.people.length + '명');
    if (res.rounds.length) {
      lines.push('');
      res.rounds.forEach(function (r) {
        var src = state.rounds.filter(function (x) { return x.id === r.id; })[0];
        lines.push('· ' + r.title + (r.place ? ' ' + r.place : '') + ' ' + fmt(r.amount) + '원 · ' + payerNamesOf(src) + ' · ' + r.attendees.length + '명');
      });
    }
    lines.push('');
    lines.push('[개인별 부담]');
    res.people.forEach(function (p) {
      var extra = p.prepaid > 0 ? ' (냈음 ' + fmt(p.prepaid) + '원)' : '';
      lines.push(p.name + ' ' + fmt(p.share) + '원' + extra);
    });
    if (res.transfers.length) {
      lines.push('');
      lines.push('[보낼 돈]');
      res.transfers.forEach(function (t) {
        lines.push(t.fromName + ' → ' + t.toName + ' ' + fmt(t.amount) + '원');
      });
    } else {
      lines.push('');
      lines.push('서로 주고받을 돈이 없어요.');
    }
    if (res.unit > 1 || res.leftover > 0) {
      lines.push('');
      var note = res.unit > 1 ? fmt(res.unit) + '원 단위 절사' : '1원 단위 정산';
      if (res.leftover > 0) note += ' · 차액 ' + fmt(res.leftover) + '원은 ' + nameOf(res.bearerId) + ' 부담';
      lines.push(note);
    }
    lines.push('');
    lines.push('딱정산');
    return lines.join('\n');
  }

  function copyResultText(showToast) {
    var text = buildShareText();
    if (!text) { toast('확인할 내용을 먼저 고쳐 주세요.'); return; }
    function done() { if (showToast !== false) toast('카톡에 붙여넣을 수 있게 복사했어요.'); }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(function () { fallbackCopy(text); done(); });
    } else {
      fallbackCopy(text);
      done();
    }
  }
  function fallbackCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-1000px';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch (e) {}
    ta.remove();
  }

  /* ── 영수증 이미지 ────────────────────────────── */
  function roundRect(ctx, x, y, w, h, r) {
    var rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }
  function fitText(ctx, text, maxWidth) {
    var t = String(text);
    if (ctx.measureText(t).width <= maxWidth) return t;
    while (t.length > 1 && ctx.measureText(t + '…').width > maxWidth) t = t.slice(0, -1);
    return t + '…';
  }

  function drawReceipt(res) {
    var W = 720;
    var PAD = 26;
    var CW = W - PAD * 2;
    var x0 = PAD + 32;
    var x1 = W - PAD - 32;
    var FONT = '"Pretendard Variable","Pretendard","Noto Sans KR",system-ui,sans-serif';
    var nR = res.rounds.length;
    var nP = res.people.length;
    var nT = Math.max(1, res.transfers.length);
    var H = 262 + (22 + nR * 24 + 28) + (22 + nP * 24 + 28) + (22 + nT * 24 + 28) + 26 + 34 + PAD + 6;

    var scale = Math.min(2, window.devicePixelRatio || 1);
    var out = document.createElement('canvas');
    out.width = W * scale;
    out.height = Math.ceil(H * scale);
    var ctx = out.getContext('2d');
    ctx.scale(scale, scale);

    // 배경과 종이 카드
    ctx.fillStyle = '#EFE9DD';
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.shadowColor = 'rgba(40,32,16,.16)';
    ctx.shadowBlur = 22;
    ctx.shadowOffsetY = 8;
    ctx.fillStyle = '#FFFFFF';
    roundRect(ctx, PAD, PAD - 12, CW, H - PAD * 2 + 12, 18);
    ctx.fill();
    ctx.restore();

    var y = 56;

    // 브랜드 · 날짜
    ctx.textAlign = 'left';
    ctx.fillStyle = '#182A21';
    ctx.font = '800 17px ' + FONT;
    ctx.fillText('딱정산', x0, y + 4);
    ctx.fillStyle = '#9A8F7C';
    ctx.font = '600 13px ' + FONT;
    ctx.textAlign = 'right';
    ctx.fillText(fmtDateLong(state.date), x1, y + 4);
    ctx.textAlign = 'left';

    y += 34;
    ctx.fillStyle = '#161B18';
    ctx.font = '800 32px ' + FONT;
    ctx.fillText(fitText(ctx, state.name || '모임 정산', CW - 64), x0, y + 12);
    y += 30;
    ctx.fillStyle = '#77807A';
    ctx.font = '600 15px ' + FONT;
    ctx.fillText(nP + '명 · ' + nR + '개 차수', x0, y + 4);
    y += 30;

    // 총액 박스
    ctx.fillStyle = '#182A21';
    roundRect(ctx, x0, y, x1 - x0, 86, 16);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.62)';
    ctx.font = '600 13px ' + FONT;
    ctx.fillText('모임 총 결제액', x0 + 20, y + 30);
    ctx.fillStyle = '#E9A93F';
    ctx.font = '800 34px ' + FONT;
    ctx.fillText(fmt(res.totalPaid) + '원', x0 + 20, y + 66);
    y += 112;

    function dashed(yy) {
      ctx.save();
      ctx.strokeStyle = '#DCD5C6';
      ctx.setLineDash([5, 5]);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x0, yy);
      ctx.lineTo(x1, yy);
      ctx.stroke();
      ctx.restore();
    }
    function section(title) {
      ctx.fillStyle = '#9A8F7C';
      ctx.font = '800 11.5px ' + FONT;
      ctx.fillText(title, x0, y);
      y += 22;
    }
    function row(left, right, opts) {
      opts = opts || {};
      ctx.font = '800 15px ' + FONT;
      var rightW = ctx.measureText(right).width;
      var leftMax = x1 - x0 - rightW - 16;
      ctx.fillStyle = opts.muted ? '#77807A' : '#161B18';
      ctx.font = (opts.bold ? '800 ' : '600 ') + '15px ' + FONT;
      ctx.fillText(fitText(ctx, left, leftMax), x0, y);
      ctx.textAlign = 'right';
      ctx.fillStyle = opts.accent || '#161B18';
      ctx.font = '800 15px ' + FONT;
      ctx.fillText(right, x1, y);
      ctx.textAlign = 'left';
      y += 24;
    }

    section('차수');
    res.rounds.forEach(function (r) {
      var src = state.rounds.filter(function (x) { return x.id === r.id; })[0];
      row(r.title + (r.place ? ' · ' + r.place : '') + '  ' + payerNamesOf(src), fmt(r.amount) + '원');
    });
    y += 4;
    dashed(y);
    y += 24;

    section('개인별 부담');
    res.people.forEach(function (p) {
      row(p.name + (p.prepaid > 0 ? '  (냈음 ' + fmt(p.prepaid) + ')' : ''), fmt(p.share) + '원');
    });
    y += 4;
    dashed(y);
    y += 24;

    section('이체 안내');
    if (!res.transfers.length) {
      ctx.fillStyle = '#0E7A5F';
      ctx.font = '700 15px ' + FONT;
      ctx.fillText('서로 주고받을 돈이 없어요', x0, y);
      y += 24;
    } else {
      res.transfers.forEach(function (t) {
        row(t.fromName + ' → ' + t.toName, fmt(t.amount) + '원', { accent: '#8A4A18' });
      });
    }
    y += 6;
    dashed(y);
    y += 22;

    ctx.fillStyle = '#9A8F7C';
    ctx.font = '600 12px ' + FONT;
    var note = res.leftover > 0
      ? (res.unit > 1 ? fmt(res.unit) + '원 단위 절사' : '1원 단위 정산') + ' · 차액 ' + fmt(res.leftover) + '원은 ' + nameOf(res.bearerId) + ' 부담'
      : (res.unit > 1 ? fmt(res.unit) + '원 단위 절사' : '1원 단위 정산') + ' · 차액 없음';
    ctx.fillText(fitText(ctx, note, CW - 64), x0, y);
    y += 26;
    ctx.fillStyle = '#B4AB9B';
    ctx.font = '600 12px ' + FONT;
    ctx.fillText('sw391011-png.github.io/nbbang', x0, y);

    return out;
  }

  function receiptBlob(cb) {
    var res = result();
    if (!res.valid) { toast('확인할 내용을 먼저 고쳐 주세요.'); return; }
    var ready = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    ready.then(function () {
      try {
        var canvas = drawReceipt(res);
        canvas.toBlob(function (blob) {
          if (!blob) { toast('이미지를 만들 수 없어요.'); return; }
          cb(blob);
        }, 'image/png');
      } catch (e) {
        toast('이미지를 만들 수 없어요.');
      }
    });
  }
  function receiptName() {
    var base = (state.name || '모임').replace(/[\\/:*?"<>|]/g, '').slice(0, 24);
    return '딱정산_' + base + '.png';
  }
  function saveReceipt(mode) {
    receiptBlob(function (blob) {
      var file = null;
      try { file = new File([blob], receiptName(), { type: 'image/png' }); } catch (e) {}
      if (mode === 'share' && file && navigator.canShare && navigator.canShare({ files: [file] })) {
        navigator.share({ files: [file], title: (state.name || '모임') + ' 정산', text: '딱정산으로 정리한 정산이에요.' }).catch(function () {});
        return;
      }
      downloadBlob(blob, receiptName());
      toast(mode === 'share' && !navigator.canShare ? '공유는 지원하지 않아 이미지로 저장했어요.' : '영수증 이미지를 저장했어요.');
    });
  }

  /* ── 시작 ─────────────────────────────────────── */
  function init() {
    store = readStore();
    var shared = loadSharedFromUrl();
    if (shared) {
      state = shared;
      step = 3;
    }
    render();
    function loadSplitExample() {
      if (hasContent(state)) {
        toast('입력 중인 모임을 먼저 마무리해 주세요.');
        return;
      }
      state.name = '회식 정산 예시';
      state.people = ['가람', '나래', '다온', '라온', '마루'].map(function (name) {
        return { id: uid('p'), name: name };
      });
      var ids = state.people.map(function (person) { return person.id; });
      state.myId = ids[0];
      state.settings.treasurerId = ids[0];
      var first = blankRound(0);
      first.amount = '80000';
      first.attendees = ids.slice(0, 4);
      var second = blankRound(1);
      second.amount = '80000';
      second.alcOn = true;
      second.alcohol = '30000';
      second.noAlc = [ids[3], ids[4]];
      second.payers[0].personId = ids[1];
      state.rounds = [first, second];
      invalidate();
      setStep(3);
    }
    $('#splitExample')?.addEventListener('click', loadSplitExample);
    $('#topExample')?.addEventListener('click', loadSplitExample);
    // 오프라인 설치 (PWA)
    if ('serviceWorker' in navigator && location.protocol === 'https:') {
      window.addEventListener('load', function () {
        navigator.serviceWorker.register('./sw.js').catch(function () {});
      });
    }
    // 첫 방문 안내
    setTimeout(function () {
      var pi = $('#personInput');
      if (pi && !state.people.length && window.matchMedia('(min-width:1024px)').matches) pi.focus();
    }, 300);
  }

  init();
})();
