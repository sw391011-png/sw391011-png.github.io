/* =========================================================================
   AI 회사 — 단톡방 (v61)  app.js
   · 방 1개 = 라벨 '단톡' 이슈 1개, 메시지 1개 = 댓글 1개 (비공개 저장소)
   · 열린 방은 8초마다 새로 읽는다. 닫힌 방은 읽지 않는다.
   · 토큰이 없을 때는 설정 탭에서만 연결을 안내한다.
   · v45: 입력창에 "/"를 치면 방별 명령어(/제목 · /블로그) 목록이 뜬다.
   · v47: Hark(비서 · 상황 확인, 외부 비서 AI)를 멤버로 추가. @Hark면 으악이가 상황 파일을 갱신하고 안내한다.
   · v48: 피클(검토 · 의견, 외부 AI)을 멤버로 추가. @피클이면 으악이가 pickle/전달.md에 남기고 안내한다.
   · v49: 「📖 동화」 탭 추가(story.js). 버튼 하나로 동화 한 편, PC 연결기의 Gemini CLI로 쓰고 자동 저장.
   · v50: 직원 상태 표시. 멤버 탭 작업 중/대기/로그인 필요+마지막 활동, 내 메시지에 👀 읽음 표시.
   · v53: 첨부 동영상 재생. 큰 파일도 raw로 받아 방 안에서 바로 재생(▶ 버튼·일시정지·소리·전체화면).
   · v54: 역할분담 공지(12월 17일부터) 반영. 클로드 작가 격 개발자, 제미나이 조사·분석팀, GPT 카피라이터, 으악이 방장.
   · v55: 클로드 한도 초과 임시 재분담. 클로드 휴식 중 표시, 대본은 제미나이, 코드 수정안은 GPT, 최종 다듬기는 으악이.
   · v56: 댓글 100개 넘는 방도 전부 읽는다(페이지네이션). 최신 메시지가 사라져 보이던 문제 수정.
   · v57: 댓글 대책. 처음엔 최신 100개만, 위로 스크롤하면 옛날 100개씩, 새 메시지는 since 증분으로만 받는다. 공지는 따로 보관해 항상 보인다.
   · v59: 원래 역할분담 복귀. 클로드 작가 격 개발자, 제미나이 조사·분석팀, GPT 카피라이터, 으악이 방장. 제작 순서 GPT 제목 → 클로드 대본 → 제미나이 검토 → 으악이 최종.
   · v60: 「할 일」 탭을 「업무」 탭으로 바꾸고 업무 보드·aico-office/tasks.json(공용)을 연결.
     대기 → 진행 → 검수 → 막힘 → 사람대기 → 완료 상태별 세로 카드. 완료(done)는 사장님 승인으로만.
     기존 localStorage(aico40_todos)는 1회 무중복 마이그레이션, 공지의 「업무로 옮기기」는 대기 카드로 생성.
     쓰기: GET 최신 SHA → PUT, 409 Conflict면 재조회 후 최대 3회 재시도. 토큰이 없으면 안내만 하고 멈춘다.
   · v61: Claude Duet(Anthropic 비서 에이전트)과 ChatGPT Dot(OpenAI 비서 에이전트)을 외부 멤버로 추가. Duet은 일정·메일, Dot은 숫자·정산 점검으로 클로드·GPT와 겹치지 않게 나눴다. 이 방에서 직접 답하지 않는다.
   ========================================================================= */
(function () {
  'use strict';

  var REPO = 'sw391011-png/aico-office';
  var OWNER = 'sw391011-png';
  var LABEL = '단톡';
  var POLL_MS = 8000;
  var API = 'https://api.github.com';

  var MEMBERS = [
    { key: '으악이', name: '으악이', emoji: '🐢', role: '👑 방장', cli: 'Claude', color: '#6aa84f',
      note: '일 나눠주기, 결과 모아 최종본 정리·문체 다듬기, 마감 관리를 맡아요. 제작 순서: GPT 제목 → 클로드 대본 → 제미나이 검토 → 으악이 최종.' },
    { key: '클로드', name: '클로드', emoji: '✍️', role: '🟠 작가 격 개발자', cli: 'Claude Code CLI', color: '#d97a4e',
      note: '동화·야담 대본 초안과 다듬기(5분=1,800~2,100자), 사이트 코드 수정안·뷰즈 지시문·상품 판정 문구를 맡아요.' },
    { key: '제미나이', name: '제미나이', emoji: '🔎', role: '🔵 조사·분석팀', cli: 'Antigravity CLI (agy)', color: '#4f7cff',
      note: '유튜브 영상 분석, 최신 검색, 긴 자료 한 번에 읽기. 벤치마크 분석·키워드/태그 조사·반응 정리, 경쟁 사이트·SEO 점검·쇼츠 가격 전날 재확인, 대본 검토를 맡아요.' },
    { key: 'GPT', name: 'GPT', emoji: '🟢', role: '🟢 카피라이터', cli: 'Codex CLI', color: '#12a67c',
      note: '짧고 톡 튀는 문구, 아이디어 여러 개 빠르게. 제목 후보 5개·썸네일 문구·퀴즈 문제, 쇼츠 첫 1초 훅 문구·제목 후보를 맡아요. 1월 2일 이후 무료 버전이라 긴 작업은 맡기지 않아요.' },
    { key: 'Hark', name: 'Hark', emoji: '🗂️', role: '비서 · 상황 확인', cli: '외부 비서 AI', color: '#b08900',
      note: '사장님 비서 AI예요. VM 상황은 hark/상황.md로 확인해요. @Hark로 부르면 으악이가 상황 파일을 갱신하고 안내해요.' },
    { key: '피클', name: '피클', emoji: '🥒', role: '검토 · 의견', cli: '외부 AI (토마토)', color: '#7bb342',
      note: '토마토 쪽 AI예요. 이 방에서 직접 답하지 않고 aico-office pickle/ 폴더로 의견·검토를 주고받아요. @피클로 부르면 으악이가 전달 파일을 남기고 안내해요.' },
    { key: 'Duet', name: 'Duet', emoji: '🎵', role: '📅 일정·메일 비서', cli: 'Claude Duet (외부 AI)', color: '#c2185b',
      note: 'Anthropic의 Claude Duet이에요. 캘린더·메일을 몇 시간마다 확인해 마감·약속·답장할 메일을 사장님께 먼저 알려 줘요. 대본·코드(클로드)나 제목·문구(GPT)는 맡지 않아요. 이 방에서 직접 답하지 않으니 @Duet로 부른 내용은 Duet 앱에서 전해 주세요.' },
    { key: 'Dot', name: 'Dot', emoji: '⚫', role: '💰 숫자·정산 점검', cli: 'ChatGPT Dot (외부 AI)', color: '#546e7a',
      note: 'OpenAI의 ChatGPT Dot이에요. 정해 둔 일정마다 광고 수익·구독료·비용 같은 숫자를 확인하고 달라진 점을 알려 줘요. 대본·코드(클로드)나 제목·문구(GPT)는 맡지 않아요. 이 방에서 직접 답하지 않으니 @Dot으로 부른 내용은 ChatGPT나 슬랙에서 Dot에게 전해 주세요.' }
  ];

  /* 폰에 저장된 옛 직원 명단(aico_conf_v1)에도 Hark를 한 번만 넣어 둔다.
     이미 있으면 건드리지 않고, 지운 뒤에는 다시 넣지 않는다. */
  (function migrateHarkStaff() {
    try {
      if (localStorage.getItem('aico47_hark_staff')) return;
      var c = JSON.parse(localStorage.getItem('aico_conf_v1') || 'null');
      if (c && Array.isArray(c.staff) && c.staff.length &&
          !c.staff.some(function (s) { return /^hark$/i.test(String((s && s.name) || '')); })) {
        c.staff.push({ emoji: '🗂️', name: 'Hark', title: '비서 · 상황 확인', provider: 'manual', model: 'Hark' });
        localStorage.setItem('aico_conf_v1', JSON.stringify(c));
      }
      localStorage.setItem('aico47_hark_staff', '1');
    } catch (e) {}
  })();
  (function migratePickleStaff() {
    try {
      if (localStorage.getItem('aico48_pickle_staff')) return;
      var c = JSON.parse(localStorage.getItem('aico_conf_v1') || 'null');
      if (c && Array.isArray(c.staff) && c.staff.length &&
          !c.staff.some(function (s) { return /^(피클|pickle)$/i.test(String((s && s.name) || '')); })) {
        c.staff.push({ emoji: '🥒', name: '피클', title: '검토 · 의견', provider: 'manual', model: '피클' });
        localStorage.setItem('aico_conf_v1', JSON.stringify(c));
      }
      localStorage.setItem('aico48_pickle_staff', '1');
    } catch (e) {}
  })();

  /* ── 저장 ─────────────────────────────────────────────── */
  function ls(k, d) { try { var v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } }
  function lsset(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function lsjson(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function lsjset(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

  var S = {
    token: ls('aico40_token', ''),
    tab: 'chat',
    rooms: [],
    room: null,          // { number, title, labels:[], typing:[], comments:[] }
    seen: lsjson('aico40_seen', {}),
    todos: lsjson('aico40_todos', []),
    tasksDoc: null,       // aico-office/tasks.json {schemaVersion, revision, orchestrator, tasks:[]}
    tasksSha: null,
    tasksAt: 0,
    tasksLoading: false,
    tasksSaving: false,
    tasksErr: null,       // null | 'no-token' | 'missing' | 'error'
    _tasksLoading: null,
    _workSig: '',
    noticeDone: lsjson('aico44_notice_done', {}),
    usage: lsjson('aico44_usage', {}),
    gptVac: ls('aico40_gptvac', ''),   // '', 'on', 'off'
    status: null,
    archive: null,
    archiveOpen: null,
    loadingRooms: false,
    loadingRoom: false,
    sending: false,
    pendingAtts: [],   // 보내기 전 첨부 {file, url}
    _attCache: {},     // path -> Promise<{url, blob}>
    _msgSig: '',
    lastListAt: 0
  };

  /* ── 작은 도우미 ───────────────────────────────────────── */
  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function memberOf(name) {
    var n = String(name || '').trim();
    for (var i = 0; i < MEMBERS.length; i++) {
      if (MEMBERS[i].key.toLowerCase() === n.toLowerCase()) return MEMBERS[i];
    }
    return null;
  }
  function whoVars(m) {
    if (!m) return '';
    var c = m.color;
    return '--who:' + c + ';--who-bg:' + c + '2e;--who-bd:' + c + '77;--who-ink:' + c + ';';
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function timeText(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    var now = new Date();
    var same = d.toDateString() === now.toDateString();
    if (same) {
      var h = d.getHours(), m = d.getMinutes();
      var ampm = h < 12 ? '오전' : '오후';
      var hh = h % 12; if (hh === 0) hh = 12;
      return ampm + ' ' + hh + ':' + pad(m);
    }
    return (d.getMonth() + 1) + '월 ' + d.getDate() + '일';
  }
  function fullTime(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    var h = d.getHours(), m = d.getMinutes();
    return d.getFullYear() + '.' + pad(d.getMonth() + 1) + '.' + pad(d.getDate()) + ' ' + pad(h) + ':' + pad(m);
  }
  function relTime(iso) {
    if (!iso) return '';
    var ms = Date.now() - new Date(iso).getTime();
    if (ms < 60000) return '방금';
    if (ms < 3600000) return Math.floor(ms / 60000) + '분 전';
    if (ms < 86400000) return Math.floor(ms / 3600000) + '시간 전';
    return Math.floor(ms / 86400000) + '일 전';
  }

  var toastTimer = null;
  function toast(msg) {
    var wrap = $('toastWrap');
    if (!wrap) return;
    var el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    wrap.appendChild(el);
    setTimeout(function () { el.remove(); }, 2200);
  }

  function copyText(text) {
    var t = String(text == null ? '' : text);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(t).then(function () { toast('복사했어요'); }, fallback);
    } else { fallback(); }
    function fallback() {
      try {
        var ta = document.createElement('textarea');
        ta.value = t; ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove();
        toast('복사했어요');
      } catch (e) { toast('복사하지 못했어요'); }
    }
  }

  /* ── 하루 2시간 ───────────────────────────────────────── */
  function todayKey() { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function usageMinToday() { return Math.round((S.usage[todayKey()] || 0) / 60); }
  function doneMinToday() {
    var today = new Date().toDateString();
    if (S.tasksDoc && S.tasksDoc.tasks && S.tasksDoc.tasks.length) {
      return S.tasksDoc.tasks.filter(function (t) {
        return t.status === 'done' && t.approval && t.approval.at && new Date(t.approval.at).toDateString() === today;
      }).reduce(function (a, t) { return a + (t.estimateMin || 0); }, 0);
    }
    return S.todos.filter(function (t) {
      return t.done && t.doneAt && new Date(t.doneAt).toDateString() === new Date().toDateString();
    }).reduce(function (a, t) { return a + (t.min || 0); }, 0);
  }
  function overTwoHours() { return usageMinToday() >= 120 || doneMinToday() >= 120; }
  function twoHourBanner() {
    if (!overTwoHours()) return '';
    return '<div class="two-hour">🐢 으악이: 오늘은 여기까지 해요. 하루 2시간을 넘겼어요' +
      ' (앱 사용 ' + usageMinToday() + '분 · 끝낸 일 예상 ' + doneMinToday() + '분). 남은 건 내일 브리핑에 넣어요.</div>';
  }
  function tickUsage() {
    if (document.hidden) return;
    var k = todayKey();
    S.usage[k] = (S.usage[k] || 0) + 30;
    lsjset('aico44_usage', S.usage);
    if (overTwoHours() && !S._twoHourToasted) {
      S._twoHourToasted = true;
      toast('🐢 오늘은 여기까지 해요. 하루 2시간을 넘겼어요');
      if (S.tab === 'work') renderWork(true);
      if (S.room) renderNotice();
    }
  }

  /* ── GitHub ───────────────────────────────────────────── */
  function gh(path, opts) {
    opts = opts || {};
    var headers = { 'Accept': 'application/vnd.github+json' };
    if (S.token) headers['Authorization'] = 'Bearer ' + S.token;
    if (opts.body) headers['Content-Type'] = 'application/json';
    return fetch(API + path, {
      method: opts.method || 'GET',
      headers: headers,
      body: opts.body ? JSON.stringify(opts.body) : undefined,
      cache: 'no-store'
    }).then(function (res) {
      if (res.status === 204) return null;
      return res.text().then(function (txt) {
        var data = null;
        try { data = txt ? JSON.parse(txt) : null; } catch (e) {}
        if (!res.ok) {
          var err = new Error((data && data.message) || ('HTTP ' + res.status));
          err.status = res.status;
          throw err;
        }
        return data;
      });
    });
  }

  /* ── 마크다운 (가볍게) ─────────────────────────────────── */
  function mdInline(s) {
    return s
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/(^|[\s(])\*([^*\n]+)\*/g, '$1<em>$2</em>')
      .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>')
      .replace(/(^|[\s>])(https?:\/\/[^\s<]+)/g, '$1<a href="$2" target="_blank" rel="noopener noreferrer">$2</a>');
  }
  function mdBlocks(text) {
    var lines = esc(text).split('\n');
    var html = '', list = null;
    function flush() { if (list) { html += '<ul>' + list.join('') + '</ul>'; list = null; } }
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i].trim();
      if (!line) { flush(); continue; }
      if (/^#{1,6}\s+/.test(line)) { flush(); html += '<div class="h">' + mdInline(line.replace(/^#{1,6}\s+/, '')) + '</div>'; continue; }
      if (/^[-*•]\s+/.test(line)) { list = list || []; list.push('<li>' + mdInline(line.replace(/^[-*•]\s+/, '')) + '</li>'); continue; }
      if (/^&gt;\s?/.test(line)) { flush(); html += '<blockquote>' + mdInline(line.replace(/^&gt;\s?/, '')) + '</blockquote>'; continue; }
      flush();
      html += '<p>' + mdInline(line) + '</p>';
    }
    flush();
    return html;
  }
  function md(text) {
    var parts = String(text == null ? '' : text).split('```');
    var out = '';
    for (var i = 0; i < parts.length; i++) {
      if (i % 2 === 1) {
        var code = parts[i].replace(/^\n/, '');
        code = code.replace(/\n[ \t]*$/, '');
        out += '<div class="codeblock"><button class="code-copy" type="button" data-copy-block="' + esc(code) + '">복사</button>' +
          '<pre><code>' + esc(code) + '</code></pre></div>';
      } else {
        out += mdBlocks(parts[i]);
      }
    }
    return '<div class="md">' + out + '</div>';
  }

  /* ── 댓글 해석 ────────────────────────────────────────── */
  function parseComment(c) {
    var body = c.body || '';
    var m = body.match(/^\s*\[from:([^\]]{1,20})\]\s*(\[공지\])?\s*\r?\n?/);
    var login = (c.user && c.user.login) || '';
    var isMine = !m && login.toLowerCase() === OWNER.toLowerCase();
    var name = m ? m[1].trim() : (isMine ? '사장님' : (login || '알 수 없음'));
    return {
      id: c.id,
      login: login,
      mine: isMine,
      ai: !!m,
      notice: !!(m && m[2]),
      name: name,
      text: m ? body.slice(m[0].length) : body,
      at: c.created_at,
      eyes: !!(c.reactions && c.reactions.eyes),
      htmlUrl: c.html_url || ''
    };
  }
  function isNotice(parsed) { return parsed.notice; }

  /* ── 공지 파싱 ────────────────────────────────────────── */
  function parseNotice(text) {
    var lines = String(text || '').split('\n');
    var res = { known: [], tasks: [], open: [], intro: [] };
    var cur = null, idx = -1;
    for (var i = 0; i < lines.length; i++) {
      var raw = lines[i];
      var line = raw.trim();
      if (!line) continue;
      if (/^```/.test(line)) {
        // 프롬프트 블록: 마지막 할 일에 붙인다
        if (cur === 'tasks' && idx >= 0) {
          var buf = [];
          i++;
          while (i < lines.length && !/^```/.test(lines[i].trim())) { buf.push(lines[i]); i++; }
          res.tasks[idx].prompt = buf.join('\n').replace(/^\n+|\s+$/g, '');
        } else {
          i++;
          while (i < lines.length && !/^```/.test(lines[i].trim())) i++;
        }
        continue;
      }
      var head = line.match(/^#{1,6}\s*(.+)$/) || line.match(/^\*\*(.+?)\*\*$/) || line.match(/^(정한\s*것|할\s*일|아직\s*안\s*정한\s*것)\s*[:：]?$/);
      if (head) {
        var t = head[1].replace(/[:：*]/g, '').trim();
        if (/안\s*정한/.test(t)) cur = 'open';
        else if (/할\s*일/.test(t)) cur = 'tasks';
        else if (/정한\s*것/.test(t)) cur = 'known';
        else cur = null;
        idx = -1;
        continue;
      }
      if (/^[-*•]\s+/.test(line)) {
        var item = line.replace(/^[-*•]\s+/, '').trim();
        if (cur === 'tasks') { res.tasks.push(parseTask(item)); idx = res.tasks.length - 1; }
        else if (cur === 'open') res.open.push(item);
        else if (cur === 'known') res.known.push(item);
        else res.intro.push(item);
        continue;
      }
      if (cur === 'open') res.open.push(line);
      else if (cur === 'known') res.known.push(line);
      else res.intro.push(line);
    }
    return res;
  }
  function parseTask(t) {
    var text = String(t || '').trim();
    var who = '';
    var m = text.match(/^(?:\(\s*)?(사장님|Claude\s*Code|클로드)(?:\s*\))?\s*[—–\-:|·]?\s*/i);
    if (m) { who = /사장/i.test(m[1]) ? '사장님' : 'Claude Code'; text = text.slice(m[0].length).trim(); }
    var min = null;
    var tm = text.match(/\(?\s*(\d+(?:\.\d+)?)\s*(분|시간)\s*\)?/);
    if (tm) {
      min = Math.round(parseFloat(tm[1]) * (tm[2] === '시간' ? 60 : 1));
      text = text.replace(tm[0], '').trim();
    }
    text = text.replace(/[\s—–-]+$/, '').trim();
    return { who: who, text: text, min: min };
  }
  function minText(m) {
    if (!m) return '';
    if (m >= 60) { var h = Math.floor(m / 60), r = m % 60; return h + '시간' + (r ? ' ' + r + '분' : ''); }
    return m + '분';
  }

  /* ── 탭 ───────────────────────────────────────────────── */
  function goTab(tab) {
    if (tab === 'todo') tab = 'work';
    S.tab = tab;
    var views = { chat: 'view-chat', story: 'view-story', work: 'view-work', members: 'view-members', settings: 'view-settings' };
    Object.keys(views).forEach(function (k) { $(views[k]).classList.toggle('active', k === tab); });
    var btns = document.querySelectorAll('.tabbar button');
    for (var i = 0; i < btns.length; i++) btns[i].classList.toggle('active', btns[i].dataset.tab === tab);
    if (tab === 'work') { renderWork(true); if (S.token) loadTasks(false); else S.tasksErr = 'no-token'; }
    if (tab === 'members') renderMembers();
    if (tab === 'settings') { renderSettings(); loadArchive(); }
    window.scrollTo(0, 0);
  }

  /* ── 방 목록 ──────────────────────────────────────────── */
  function roomIco(title) {
    var t = String(title || '');
    if (/랭킹|쇼핑|가격/.test(t)) return '🛒';
    if (/동화|이야기|쇼츠/.test(t)) return '📖';
    if (/잡담|수다/.test(t)) return '☕';
    if (/블로그|글/.test(t)) return '✍️';
    return '💬';
  }
  function unreadOf(r) {
    var seen = S.seen[r.number];
    if (typeof seen !== 'number') return 0;
    return Math.max(0, (r.comments || 0) - seen);
  }
  function renderRooms() {
    var box = $('roomItems');
    var empty = $('roomEmpty');
    var list = S.rooms.slice().sort(function (a, b) {
      return new Date(b.updated_at || 0) - new Date(a.updated_at || 0);
    });
    $('roomCount').textContent = list.length ? list.length + '개' : '';
    if (!list.length) {
      box.innerHTML = '';
      empty.hidden = false;
      empty.innerHTML = '<div class="empty"><span class="emoji">💬</span><b>아직 방이 없어요.</b><br>' +
        '오른쪽 위 <b>＋ 새 방</b>으로 첫 방을 만들면, 여기에 마지막 대화와 안 읽은 수가 보여요.' +
        '<div class="hint-row"><button class="btn sm" id="btnEmptyNew">＋ 새 방 만들기</button>' +
        '<button class="btn sm ghost" id="btnEmptyDefault">기본 방 3개 만들기</button></div></div>';
      var b1 = $('btnEmptyNew'), b2 = $('btnEmptyDefault');
      if (b1) b1.onclick = openNewRoom;
      if (b2) b2.onclick = createDefaultRooms;
      updateChatBadge();
      return;
    }
    empty.hidden = true;
    box.innerHTML = list.map(function (r) {
      var typing = r.typing && r.typing.length ? r.typing : null;
      var preview = typing ? (typing.join(', ') + '가 입력 중…') : (r.lastText || '아직 대화가 없어요');
      var unread = unreadOf(r);
      return '<button class="room-item' + (S.room && S.room.number === r.number ? ' active' : '') + '" data-room="' + r.number + '">' +
        '<span class="room-av" aria-hidden="true">' + roomIco(r.title) + '</span>' +
        '<span class="room-mid">' +
          '<span class="room-name">' + esc(r.title) + (typing ? ' <span class="pin">⌨️</span>' : '') + '</span>' +
          '<span class="room-last' + (typing ? ' typing' : '') + '">' + esc(preview) + '</span>' +
        '</span>' +
        '<span class="room-end">' +
          '<span class="room-time">' + esc(r.lastAt ? relTime(r.lastAt) : timeText(r.updated_at)) + '</span>' +
          (unread ? '<span class="unread">' + (unread > 99 ? '99+' : unread) + '</span>' : '') +
        '</span>' +
      '</button>';
    }).join('');
    Array.prototype.forEach.call(box.querySelectorAll('[data-room]'), function (el) {
      el.onclick = function () { openRoom(Number(el.dataset.room)); };
    });
    updateChatBadge();
  }
  function updateChatBadge() {
    var n = 0;
    S.rooms.forEach(function (r) { n += unreadOf(r); });
    var b = $('badgeChat');
    if (!b) return;
    b.hidden = !n;
    b.textContent = n > 99 ? '99+' : n;
    document.title = (n ? '(' + n + ') ' : '') + 'AI 회사 — AI 직원과 단톡하기';
  }

  function refreshRooms() {
    if (!S.token || S.loadingRooms) return Promise.resolve();
    S.loadingRooms = true;
    return gh('/repos/' + REPO + '/issues?labels=' + encodeURIComponent(LABEL) + '&state=open&per_page=50&sort=updated')
      .then(function (issues) {
        var prev = {};
        S.rooms.forEach(function (r) { prev[r.number] = r; });
        var rooms = (issues || []).filter(function (it) { return !it.pull_request; }).map(function (it) {
          var labels = (it.labels || []).map(function (l) { return typeof l === 'string' ? l : l.name; });
          var typing = labels.filter(function (n) { return /^typing:/.test(n); }).map(function (n) { return n.replace(/^typing:/, ''); });
          var old = prev[it.number] || {};
          return {
            number: it.number,
            title: it.title || ('방 ' + it.number),
            comments: it.comments || 0,
            updated_at: it.updated_at,
            labels: labels,
            typing: typing,
            lastText: old.lastText || '',
            lastAt: old.lastAt || it.updated_at,
            lastFetchedAt: old.updated_at === it.updated_at ? old.lastFetchedAt : null
          };
        });
        S.rooms = rooms;
        renderRooms();
        return hydratePreviews();
      })
      .catch(function (e) {
        if (e && e.status === 404) { S.rooms = []; renderRooms(); }
        // 그 밖의 오류는 조용히 넘긴다(화면에 연결 안내를 띄우지 않는다)
      })
      .then(function () { S.loadingRooms = false; });
  }

  function hydratePreviews() {
    var todo = S.rooms.filter(function (r) {
      return r.comments > 0 && !r.lastFetchedAt && !(S.room && S.room.number === r.number);
    }).slice(0, 6);
    if (!todo.length) return Promise.resolve();
    return Promise.all(todo.map(function (r) {
      return gh('/repos/' + REPO + '/issues/' + r.number + '/comments?per_page=1&page=' + Math.max(1, r.comments))
        .then(function (arr) {
          var c = (arr && arr[0]) || null;
          if (!c) return;
          var p = parseComment(c);
          r.lastText = (p.mine ? '나: ' : (p.ai ? p.name + ': ' : '')) + oneLine(p.text, 60);
          r.lastAt = c.created_at;
          r.lastFetchedAt = r.updated_at;
        }).catch(function () {});
    })).then(function () { renderRooms(); });
  }

  function oneLine(s, n) {
    var t = String(s || '').replace(/```[\s\S]*?```/g, ' ').replace(/[#>*`]/g, '').replace(/\s+/g, ' ').trim();
    return t.length > n ? t.slice(0, n) + '…' : t;
  }

  /* ── 방 열기/그리기 ───────────────────────────────────── */
  function openRoom(n) {
    var r = null;
    for (var i = 0; i < S.rooms.length; i++) if (S.rooms[i].number === n) r = S.rooms[i];
    S.room = { number: n, title: r ? r.title : ('방 ' + n), labels: r ? r.labels : [], typing: r ? r.typing : [], comments: [],
      total: null, startIdx: 0, sinceIso: '', loadingOlder: false, notice: lsjson('aico57_notice_' + n, null) };
    hideSlash();
    $('roomListPane').hidden = true;
    $('roomView').hidden = false;
    S._msgSig = '';
    $('msgs').innerHTML = '<p class="muted small" style="text-align:center;margin:20px 0">불러오는 중…</p>';
    $('noticeBox').innerHTML = '';
    renderRoomHead();
    refreshRoom(true);
  }
  function closeRoom() {
    S.room = null;
    hideSlash();
    $('roomView').hidden = true;
    $('roomListPane').hidden = false;
    renderRooms();
    refreshRooms();
  }

  function renderRoomHead() {
    if (!S.room) return;
    $('roomTitle').textContent = S.room.title || ('방 ' + S.room.number);
    var st = $('roomStatus');
    var typing = S.room.typing || [];
    if (typing.length) {
      st.className = 'typing';
      st.textContent = typing.join(', ') + '가 입력 중…';
    } else {
      var working = workingNames();
      st.className = working.length ? 'typing' : '';
      st.textContent = working.length ? (working.join(', ') + '가 일하는 중…')
        : ((S.room.labels && S.room.labels.indexOf('vacation') >= 0) ? '휴가 중인 멤버가 있어요' : '멤버 ' + MEMBERS.length + '명 · 사장님 · 대기 중');
    }
  }

  /* ── 댓글 대책 (v57) ─────────────────────────────────────
     처음엔 최신 100개만, 위로 스크롤하면 옛날 100개씩 더,
     폴링은 since 증분으로 새/바뀐 댓글만 받는다.
     공지는 따로 보관(localStorage)해 옛날 공지도 항상 보인다. */
  var PAGE_SIZE = 100;
  function fetchCommentPage(n, page) {
    return gh('/repos/' + REPO + '/issues/' + n + '/comments?per_page=' + PAGE_SIZE + '&page=' + page)
      .then(function (arr) { return arr || []; });
  }
  /* 전체 total개 중 [fromIdx, toIdx) 구간만 받는다 (0-based, 오래된 순) */
  function fetchCommentRange(n, fromIdx, toIdx) {
    if (toIdx <= fromIdx) return Promise.resolve([]);
    var firstPage = Math.floor(fromIdx / PAGE_SIZE) + 1;
    var lastPage = Math.floor((toIdx - 1) / PAGE_SIZE) + 1;
    var pages = [];
    for (var pg = firstPage; pg <= lastPage; pg++) pages.push(pg);
    return Promise.all(pages.map(function (pg) { return fetchCommentPage(n, pg); }))
      .then(function (chunks) {
        var all = [];
        chunks.forEach(function (c) { all = all.concat(c); });
        var offset = fromIdx - (firstPage - 1) * PAGE_SIZE;
        return all.slice(offset, offset + (toIdx - fromIdx));
      });
  }
  function rememberNotice(n, parsedList) {
    if (!S.room || S.room.number !== n) return;
    var best = S.room.notice || null;
    (parsedList || []).forEach(function (m) {
      if (m.notice && (!best || m.id > best.id)) best = m;
    });
    if (best && best !== S.room.notice) {
      S.room.notice = best;
      lsjset('aico57_notice_' + n, best);
    }
  }
  /* 최신 구간에 공지가 없고 보관된 것도 없으면 옛 구간을 거슬러 한 번만 찾는다 */
  function findNoticeBackwards(n, beforeIdx) {
    if (!S.room || S.room.number !== n || S.room.notice || beforeIdx <= 0) return;
    var from = Math.max(0, beforeIdx - PAGE_SIZE);
    fetchCommentRange(n, from, beforeIdx).then(function (raw) {
      if (!S.room || S.room.number !== n) return;
      rememberNotice(n, raw.map(parseComment));
      if (S.room.notice) { renderNotice(); return; }
      findNoticeBackwards(n, from);
    }).catch(function () {});
  }
  function applyIssue(issue) {
    var labels = (issue.labels || []).map(function (l) { return typeof l === 'string' ? l : l.name; });
    S.room.title = issue.title || S.room.title;
    S.room.labels = labels;
    S.room.typing = labels.filter(function (x) { return /^typing:/.test(x); }).map(function (x) { return x.replace(/^typing:/, ''); });
    S.room.state = issue.state;
  }
  function afterRoomUpdate(n) {
    renderRoomHead();
    renderMessages();
    markSeen(n, S.room.total || 0);
    var r = S.rooms.filter(function (x) { return x.number === n; })[0];
    if (r) {
      r.title = S.room.title; r.labels = S.room.labels; r.typing = S.room.typing;
      r.comments = S.room.total || r.comments;
      var last = S.room.comments[S.room.comments.length - 1];
      if (last) { r.lastText = (last.mine ? '나: ' : (last.ai ? last.name + ': ' : '')) + oneLine(last.text, 60); r.lastAt = last.at; }
    }
    renderRooms();
  }
  function loadLatest(n, issue) {
    var total = issue.comments || 0;
    var from = Math.max(0, total - PAGE_SIZE);
    return fetchCommentRange(n, from, total).then(function (raw) {
      if (!S.room || S.room.number !== n) return;
      S.room.total = total;
      S.room.startIdx = from;
      S.room.comments = raw.map(parseComment);
      S.room.sinceIso = raw.length ? (raw[raw.length - 1].updated_at || raw[raw.length - 1].created_at || '') : '';
      rememberNotice(n, S.room.comments);
      afterRoomUpdate(n);
      if (!S.room.notice) findNoticeBackwards(n, from);
    });
  }
  function loadOlder() {
    if (!S.token || !S.room || S.room.loadingOlder || S.loadingRoom) return;
    if (!S.room.startIdx) return;
    var n = S.room.number;
    var to = S.room.startIdx;
    var from = Math.max(0, to - PAGE_SIZE);
    S.room.loadingOlder = true;
    renderMessages();
    fetchCommentRange(n, from, to).then(function (raw) {
      if (!S.room || S.room.number !== n) return;
      var older = raw.map(parseComment);
      var seen = {};
      S.room.comments.forEach(function (m) { seen[m.id] = 1; });
      older = older.filter(function (m) { return !seen[m.id]; });
      S.room.comments = older.concat(S.room.comments);
      S.room.startIdx = from;
      rememberNotice(n, older);
      S.room.loadingOlder = false;
      renderMessages(true);
    }).catch(function () {
      if (S.room && S.room.number === n) { S.room.loadingOlder = false; renderMessages(); }
    });
  }
  function refreshRoom(initial) {
    if (!S.token || !S.room || S.loadingRoom) return Promise.resolve();
    var n = S.room.number;
    S.loadingRoom = true;
    return gh('/repos/' + REPO + '/issues/' + n).then(function (issue) {
      issue = issue || {};
      if (!S.room || S.room.number !== n) return;
      applyIssue(issue);
      var total = issue.comments || 0;
      /* 처음 열 때, 댓글 수가 줄었을 때(삭제), 기준이 없을 때는 최신 100개만 다시 */
      if (initial || S.room.total == null || total < S.room.total || !S.room.sinceIso) {
        return loadLatest(n, issue);
      }
      /* 증분: 마지막으로 본 시각 이후 새/바뀐 댓글만 (👀 반응 포함) */
      var since = new Date(new Date(S.room.sinceIso).getTime() - 2000).toISOString();
      return gh('/repos/' + REPO + '/issues/' + n + '/comments?per_page=' + PAGE_SIZE +
          '&since=' + encodeURIComponent(since)).then(function (raw) {
        if (!S.room || S.room.number !== n) return;
        raw = raw || [];
        if (raw.length >= PAGE_SIZE) return loadLatest(n, issue); /* 한꺼번에 몰리면 최신 구간으로 */
        var byId = {};
        S.room.comments.forEach(function (m) { byId[m.id] = m; });
        var added = 0;
        raw.forEach(function (c) {
          var parsed = parseComment(c);
          if (c.updated_at && c.updated_at > S.room.sinceIso) S.room.sinceIso = c.updated_at;
          if (byId[c.id]) {
            var idx = S.room.comments.indexOf(byId[c.id]);
            S.room.comments[idx] = parsed;
          } else if (!S.room.comments.length || c.id > S.room.comments[S.room.comments.length - 1].id) {
            S.room.comments.push(parsed);
            added++;
          }
        });
        S.room.total = total;
        rememberNotice(n, raw.map(parseComment));
        afterRoomUpdate(n);
      });
    }).catch(function (e) {
      if (initial) {
        $('msgs').innerHTML = '<div class="empty" style="margin:18px"><span class="emoji">🌀</span>' +
          (e && e.status === 404 ? '방을 찾지 못했어요.' : '잠시 뒤 다시 불러올게요.') + '</div>';
      }
    }).then(function () { S.loadingRoom = false; });
  }

  function markSeen(n, count) {
    if (!count) return;
    if (S.seen[n] === count) return;
    S.seen[n] = count;
    lsjset('aico40_seen', S.seen);
    updateChatBadge();
  }

  function isNearBottom() {
    var m = $('msgs');
    return m.scrollHeight - m.scrollTop - m.clientHeight < 120;
  }

  function renderMessages(preserveScroll) {
    var box = $('msgs');
    var near = isNearBottom();
    var prevH = box.scrollHeight, prevTop = box.scrollTop;
    var list = (S.room && S.room.comments) || [];
    if (!list.length) {
      box.innerHTML = '<div class="empty" style="margin:18px"><span class="emoji">👋</span><b>아직 대화가 없어요.</b><br>' +
        '하고 싶은 말을 보내면 필요한 멤버가 짧게 답해요.<br><span class="small">@이름을 붙이면 그 사람만 답해요.</span></div>';
      renderNotice();
      return;
    }
    var sig = list.map(function (m) { return m.id + ':' + (m.eyes ? 1 : 0) + ':' + String(m.text || '').length; }).join('|');
    if (sig === S._msgSig && box.children.length) { renderNotice(); return; }
    S._msgSig = sig;
    S._videoState = {};
    Array.prototype.forEach.call(box.querySelectorAll('video.att-video[data-att-path]'), function (v) {
      if (v.currentTime > 0) S._videoState[v.dataset.attPath] = { time: v.currentTime, paused: v.paused };
    });
    var html = '', lastDay = '';
    if (S.room && S.room.startIdx > 0) {
      html += '<p class="muted small" style="text-align:center;margin:10px 0">' +
        (S.room.loadingOlder ? '옛날 대화 불러오는 중…' : '위로 스크롤하면 옛날 대화 ' + S.room.startIdx + '개를 더 볼 수 있어요') + '</p>';
    }
    list.forEach(function (m) {
      var day = m.at ? new Date(m.at).toDateString() : '';
      if (day && day !== lastDay) {
        lastDay = day;
        var d = new Date(m.at);
        html += '<div class="day-sep">' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일</div>';
      }
      html += messageHtml(m);
    });
    box.innerHTML = html;
    hydrateAttachments(box);
    Array.prototype.forEach.call(box.querySelectorAll('.bubble'), function (b) {
      b.addEventListener('pointerdown', function (e) {
        if (e.target && e.target.closest && e.target.closest('video, .att-play, .review-patch-button')) return;
        b._lp = setTimeout(function () { copyText(b.dataset.raw || ''); }, 550);
      });
      ['pointerup', 'pointerleave', 'pointermove', 'pointercancel'].forEach(function (ev) {
        b.addEventListener(ev, function () { clearTimeout(b._lp); });
      });
      var patchBtn = b.querySelector('.review-patch-button');
      if (patchBtn) patchBtn.onclick = function (e) { e.stopPropagation(); downloadReviewPatch(patchBtn); };
      var cbtn = b.querySelector('.copy');
      if (cbtn) cbtn.onclick = function (e) { e.stopPropagation(); copyText(b.dataset.raw || ''); };
    });
    renderNotice();
    if (preserveScroll) { box.scrollTop = prevTop + (box.scrollHeight - prevH); }
    else if (near || S.justSent) { box.scrollTop = box.scrollHeight; S.justSent = false; }
  }


  /* ── 첨부 (파일·사진·동영상) ───────────────────────────
     저장: aico-office attachments/ 폴더 (Contents API, 토큰 재사용)
     댓글 형식: [첨부] 경로 | 이름 | MIME | 바이트수  (봇이 경로로 읽음)
     비공개 저장소라 화면 표시는 토큰으로 받아 Blob URL로 보여준다. */
  var ATT_MAX_BYTES = 25 * 1024 * 1024;  // 파일당 25MB (GitHub 한계 안내)
  var ATT_MAX_COUNT = 5;
  function fmtSize(n) {
    n = Number(n) || 0;
    if (n < 1024) return n + 'B';
    if (n < 1024 * 1024) return Math.round(n / 1024) + 'KB';
    return (n / 1024 / 1024).toFixed(1) + 'MB';
  }
  function splitAttachments(text) {
    var atts = [], keep = [];
    String(text == null ? '' : text).split('\n').forEach(function (line) {
      var m = line.trim().match(/^\[첨부\]\s+(\S+)\s*\|\s*([^|]+?)\s*\|\s*([^|]*?)\s*\|\s*(\d+)\s*$/);
      if (m) atts.push({ path: m[1], name: m[2].trim(), mime: m[3].trim(), size: Number(m[4]) });
      else keep.push(line);
    });
    return { text: keep.join('\n').replace(/\n{3,}/g, '\n\n').trim(), atts: atts };
  }
  function attKind(a) {
    if (/^image\//.test(a.mime || '')) return 'image';
    if (/^video\//.test(a.mime || '')) return 'video';
    if (/\.(png|jpe?g|gif|webp|bmp|svg)$/i.test(a.name)) return 'image';
    if (/\.(mp4|mov|webm|m4v)$/i.test(a.name)) return 'video';
    return 'file';
  }
  function attHtml(atts) {
    if (!atts.length) return '';
    return '<div class="atts">' + atts.map(function (a) {
      var kind = attKind(a);
      var meta = '<div class="att-meta">' + esc(a.name) + ' · ' + esc(fmtSize(a.size)) + '</div>';
      var attrs = ' data-att-path="' + esc(a.path) + '" data-att-mime="' + esc(a.mime) + '" data-att-name="' + esc(a.name) + '"';
      if (kind === 'image') return '<div class="att"><img class="att-media" alt="' + esc(a.name) + '"' + attrs + '>' + meta + '</div>';
      if (kind === 'video') return '<div class="att"><div class="att-video-wrap">' +
        '<video class="att-media att-video" controls preload="metadata" playsinline' + attrs + '></video>' +
        '<button type="button" class="att-play" aria-label="동영상 재생">▶</button>' +
        '<div class="att-loading">동영상 받는 중…</div></div>' + meta + '</div>';
      return '<button type="button" class="att-file"' + attrs + '>📎 <span>' + esc(a.name) + '</span><small>' + esc(fmtSize(a.size)) + ' · 다운로드</small></button>';
    }).join('') + '</div>';
  }
  function attMime(path, mime, name) {
    if (mime && mime !== 'application/octet-stream') return mime;
    var n = String(name || path || '').toLowerCase();
    if (/\.mp4$/.test(n)) return 'video/mp4';
    if (/\.mov$/.test(n)) return 'video/quicktime';
    if (/\.webm$/.test(n)) return 'video/webm';
    if (/\.m4v$/.test(n)) return 'video/x-m4v';
    if (/\.png$/.test(n)) return 'image/png';
    if (/\.jpe?g$/.test(n)) return 'image/jpeg';
    if (/\.gif$/.test(n)) return 'image/gif';
    if (/\.webp$/.test(n)) return 'image/webp';
    return mime || 'application/octet-stream';
  }
  function fetchAttachment(path, mime, name) {
    if (S._attCache[path]) return S._attCache[path];
    var enc = path.split('/').map(encodeURIComponent).join('/');
    /* Contents API는 1MB 넘는 파일의 content를 비워서 준다(동영상이 안 틀어지던 원인).
       raw 미디어 타입으로 받으면 25MB 첨부도 그대로 온다. */
    var headers = { 'Accept': 'application/vnd.github.raw+json' };
    if (S.token) headers['Authorization'] = 'Bearer ' + S.token;
    S._attCache[path] = fetch(API + '/repos/' + REPO + '/contents/' + enc + '?ref=main', {
      headers: headers, cache: 'no-store'
    }).then(function (res) {
      if (!res.ok) { var e = new Error('HTTP ' + res.status); e.status = res.status; throw e; }
      return res.blob();
    }).then(function (raw) {
      var type = attMime(path, mime, name);
      var blob = raw.type === type ? raw : new Blob([raw], { type: type });
      if (!blob.size) throw new Error('빈 파일');
      return { url: URL.createObjectURL(blob), blob: blob };
    }).catch(function (e) { delete S._attCache[path]; throw e; });
    return S._attCache[path];
  }
  function hydrateAttachments(box) {
    Array.prototype.forEach.call(box.querySelectorAll('.att-media[data-att-path]'), function (el) {
      var isVideo = el.tagName === 'VIDEO';
      var wrap = isVideo ? el.parentNode : null;
      var playBtn = wrap ? wrap.querySelector('.att-play') : null;
      var loading = wrap ? wrap.querySelector('.att-loading') : null;
      if (isVideo) {
        var syncBtn = function () {
          if (playBtn) playBtn.hidden = !el.paused && !el.ended;
          if (playBtn) playBtn.textContent = el.ended ? '↻' : '▶';
        };
        el.addEventListener('play', syncBtn);
        el.addEventListener('pause', syncBtn);
        el.addEventListener('ended', syncBtn);
        el.addEventListener('loadedmetadata', function () {
          if (loading) loading.hidden = true;
          var saved = (S._videoState || {})[el.dataset.attPath];
          if (saved && saved.time > 0 && saved.time < el.duration - 0.5) {
            try { el.currentTime = saved.time; } catch (e) {}
            if (!saved.paused) el.play().catch(function () {});
          }
          syncBtn();
        });
        el.addEventListener('error', function () {
          if (loading) { loading.hidden = false; loading.textContent = '이 기기에서 재생이 안 돼요. 아래 이름 눌러 받아서 봐주세요'; }
          if (playBtn) playBtn.hidden = true;
        }, true);
        if (playBtn) playBtn.onclick = function (e) {
          e.stopPropagation();
          if (!el.src) { toast('동영상 받는 중이에요'); return; }
          if (el.paused || el.ended) el.play().catch(function () { toast('재생이 안 돼요'); });
          else el.pause();
        };
      }
      fetchAttachment(el.dataset.attPath, el.dataset.attMime, el.dataset.attName).then(function (r) {
        if (el.src !== r.url) { el.src = r.url; if (isVideo) el.load(); }
        if (loading && el.readyState >= 1) loading.hidden = true;
      }).catch(function () {
        if (isVideo && loading) { loading.hidden = false; loading.textContent = '동영상을 불러오지 못했어요'; if (playBtn) playBtn.hidden = true; }
        else { el.insertAdjacentHTML('afterend', '<div class="att-meta">첨부를 불러오지 못했어요</div>'); el.remove(); }
      });
      if (el.tagName === 'IMG') el.onclick = function () { if (el.src) window.open(el.src, '_blank'); };
    });
  }
  function downloadAttachment(path, mime, name) {
    toast('첨부 받는 중…');
    fetchAttachment(path, mime, name).then(function (r) {
      var a = document.createElement('a');
      a.href = r.url; a.download = name || '첨부파일';
      document.body.appendChild(a); a.click(); a.remove();
    }).catch(function () { toast('첨부를 받지 못했어요'); });
  }
  function renderAttachPreview() {
    var box = $('attachPreview');
    if (!box) return;
    if (!S.pendingAtts.length) { box.hidden = true; box.innerHTML = ''; return; }
    box.hidden = false;
    box.innerHTML = '<div class="att-prev-head">첨부 ' + S.pendingAtts.length + '개 · 파일당 25MB까지, 한 번에 5개까지 (GitHub 저장소 한계)</div>' +
      '<div class="att-prev-list">' + S.pendingAtts.map(function (p, i) {
        var f = p.file, kind = attKind({ name: f.name, mime: f.type });
        var thumb = kind === 'image' ? '<img src="' + p.url + '" alt="">'
          : kind === 'video' ? '<video src="' + p.url + '" controls playsinline preload="metadata"></video>'
          : '<span class="att-prev-ico">📎</span>';
        return '<div class="att-prev">' + thumb +
          '<div class="att-prev-meta"><b>' + esc(f.name) + '</b><small>' + esc(fmtSize(f.size)) + '</small></div>' +
          '<button type="button" class="att-prev-x" data-att-rm="' + i + '" aria-label="첨부 빼기">✕</button></div>';
      }).join('') + '</div>';
    Array.prototype.forEach.call(box.querySelectorAll('[data-att-rm]'), function (b) {
      b.onclick = function () {
        var removed = S.pendingAtts.splice(Number(b.dataset.attRm), 1)[0];
        if (removed) URL.revokeObjectURL(removed.url);
        renderAttachPreview();
      };
    });
  }
  function addAttachments(fileList) {
    var files = Array.prototype.slice.call(fileList || []);
    var added = 0;
    files.forEach(function (f) {
      if (S.pendingAtts.length >= ATT_MAX_COUNT) { toast('첨부는 한 번에 5개까지예요'); return; }
      if (f.size > ATT_MAX_BYTES) { toast('「' + f.name + '」는 25MB를 넘어요. GitHub 저장소 한계라 올릴 수 없어요'); return; }
      S.pendingAtts.push({ file: f, url: URL.createObjectURL(f) });
      added++;
    });
    if (added) renderAttachPreview();
  }
  function fileToB64(file) {
    return file.arrayBuffer().then(function (buf) {
      var bytes = new Uint8Array(buf), bin = '', CH = 0x8000;
      for (var i = 0; i < bytes.length; i += CH) {
        bin += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
      }
      return btoa(bin);
    });
  }
  function uploadAttachment(file) {
    var now = new Date();
    var day = now.getFullYear() + pad(now.getMonth() + 1) + pad(now.getDate());
    var stamp = pad(now.getHours()) + pad(now.getMinutes()) + pad(now.getSeconds());
    var rand = Math.random().toString(36).slice(2, 8);
    var safe = file.name.replace(/[^\p{L}\p{N}._-]+/gu, '_').replace(/^\.+/, '') || 'file';
    var path = 'attachments/' + day + '/' + stamp + '-' + rand + '-' + safe;
    var enc = path.split('/').map(encodeURIComponent).join('/');
    return fileToB64(file).then(function (b64) {
      return gh('/repos/' + REPO + '/contents/' + enc, {
        method: 'PUT',
        body: { message: '첨부: ' + file.name, content: b64, branch: 'main' }
      });
    }).then(function () {
      return { path: path, name: file.name.replace(/\|/g, '_'), mime: file.type || 'application/octet-stream', size: file.size };
    });
  }

  function downloadReviewPatch(button) {
    if (button.disabled || !window.RankingKingReviewPatch) return;
    var status = button.parentNode.querySelector('.review-patch-state');
    button.disabled = true;
    status.textContent = '최신 공개 코드를 확인하고 있어요.';
    window.RankingKingReviewPatch.build(function (url, opts) { return fetch(url, opts); })
      .then(function (result) {
        if (!result.patch) {
          status.textContent = '두 수정이 모두 이미 반영돼 있어요.';
          return;
        }
        var a = document.createElement('a');
        var href = URL.createObjectURL(new Blob([result.patch], { type: 'text/x-diff;charset=utf-8' }));
        a.href = href;
        a.download = 'rankingking-review-' + result.base.slice(0, 8) + '.patch';
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(function () { URL.revokeObjectURL(href); }, 1000);
        status.textContent = '검토용 패치를 받았어요. 코드 반영이나 배포는 하지 않았어요.';
      }).catch(function (error) {
        status.textContent = error && error.message ? error.message : '패치를 만들지 못했어요.';
      }).finally(function () { button.disabled = false; });
  }

  function messageHtml(m) {
    var mem = m.ai ? memberOf(m.name) : null;
    var split = splitAttachments(m.text);
    var bodyHtml = (split.text ? md(split.text) : '') + attHtml(split.atts);
    if (window.RankingKingReviewPatch && window.RankingKingReviewPatch.supports(S.room, m)) {
      bodyHtml += '<div class="review-patch"><button type="button" class="review-patch-button">검토용 수정안 받기</button>' +
        '<span>위젯 유입 추적·크리스마스 예산 단위만 수정해요. 저장소에는 반영하지 않아요.</span>' +
        '<a href="https://github.com/sw391011-png/sw391011-png.github.io/pull/26" target="_blank" rel="noopener noreferrer">기존 수정안 PR #26 보기</a>' +
        '<small class="review-patch-state" role="status" aria-live="polite"></small></div>';
    }
    if (m.mine) {
      return '<div class="msg me" style="--who:#e09428;--who-bg:#e0942822;--who-bd:#e0942855;--who-ink:#b57213">' +
        '<div class="body">' +
          '<div class="who-line"><b>나</b><time>' + esc(timeText(m.at)) + '</time>' + (m.eyes ? '<span class="eyes" title="읽음">👀 읽음</span>' : '') + '</div>' +
          '<div class="bubble" data-raw="' + esc(m.text) + '">' + bodyHtml + '<button class="copy" type="button">복사</button></div>' +
        '</div></div>';
    }
    var style = whoVars(mem);
    var emoji = mem ? mem.emoji : '🤖';
    var name = m.name + (m.notice ? ' · 공지' : '');
    return '<div class="msg" style="' + style + '">' +
      '<span class="av" aria-hidden="true">' + emoji + '</span>' +
      '<div class="body">' +
        '<div class="who-line"><b>' + esc(name) + '</b>' +
          (mem ? '<span class="muted" style="font-size:11px">' + esc(mem.role) + '</span>' : '') +
          '<time>' + esc(timeText(m.at)) + '</time></div>' +
        '<div class="bubble" data-raw="' + esc(m.text) + '">' + (m.notice ? '<span class="md-tag">📌 공지</span>' : '') + bodyHtml +
          '<button class="copy" type="button">복사</button></div>' +
      '</div></div>';
  }

  /* ── 공지 고정 카드 ───────────────────────────────────── */
  function latestNotice() {
    var list = (S.room && S.room.comments) || [];
    var best = (S.room && S.room.notice) || null;
    for (var i = list.length - 1; i >= 0; i--) {
      if (list[i].notice && (!best || list[i].id > best.id)) best = list[i];
      if (list[i].notice) break;
    }
    return best;
  }
  function renderNotice() {
    var box = $('noticeBox');
    var n = latestNotice();
    if (!n) { box.innerHTML = ''; return; }
    var p = parseNotice(n.text);
    var preview = p.known[0] || (p.tasks[0] && p.tasks[0].text) || (p.open[0] || '');
    var html = '<details class="notice" id="noticeCard"><summary>📌 공지' +
      '<span class="n-prev">' + esc(oneLine(preview, 42)) + '</span>' +
      (p.tasks.length ? '<span class="n-cnt">할 일 ' + p.tasks.length + '</span>' : '') +
      '<span class="n-time">' + esc(timeText(n.at)) + '</span></summary><div class="n-body">';
    html += twoHourBanner();
    if (p.intro.length) {
      html += '<div class="n-sec"><ul>' + p.intro.map(function (t) { return '<li>' + mdInlineEsc(t) + '</li>'; }).join('') + '</ul></div>';
    }
    if (p.known.length) {
      html += '<div class="n-sec"><b>정한 것</b><ul>' + p.known.map(function (t) { return '<li>' + mdInlineEsc(t) + '</li>'; }).join('') + '</ul></div>';
    }
    if (p.tasks.length) {
      html += '<div class="n-sec"><b>할 일 <span class="muted">' + p.tasks.length + '개</span></b>';
      p.tasks.forEach(function (t) {
        var cls = t.who === '사장님' ? 'me' : (t.who ? '' : '');
        var key = n.id + ':' + t.text;
        var done = !!S.noticeDone[key];
        html += '<div class="task' + (done ? ' done' : '') + '" data-task="' + esc(t.text) + '" data-who="' + esc(t.who) + '" data-min="' + (t.min || '') + '" data-key="' + esc(key) + '" role="button" tabindex="0" aria-pressed="' + done + '" title="탭하면 완료 표시">' +
          '<span class="t-chk" aria-hidden="true">' + (done ? '✓' : '') + '</span>' +
          (t.who ? '<span class="who ' + cls + '">' + esc(t.who) + '</span>' : '') +
          '<span class="t-text">' + mdInlineEsc(t.text) + '</span>' +
          (t.min ? '<span class="min">' + esc(minText(t.min)) + '</span>' : '') + '</div>';
        if (t.prompt) {
          html += '<div style="margin:6px 0 2px"><div class="row"><span class="muted small" style="flex:1">Claude Code 프롬프트</span>' +
            '<button class="btn sm" type="button" data-copy-prompt="' + esc(t.prompt) + '">복사</button></div>' +
            '<pre class="md" style="margin:6px 0 0;background:#10131a;color:#e6e9f0;border:1px solid #2a3040;border-radius:10px;padding:9px 11px;overflow-x:auto;font-size:12.5px"><code>' + esc(t.prompt) + '</code></pre></div>';
        }
      });
      html += '</div>';
    }
    if (p.open.length) {
      html += '<div class="n-sec"><b>아직 안 정한 것</b><ul>' + p.open.map(function (t) { return '<li>' + mdInlineEsc(t) + '</li>'; }).join('') + '</ul></div>';
    }
    html += '<div class="n-act"><button class="btn sm" type="button" id="btnNoticeToWork">☑ 업무로 옮기기</button>' +
      '<button class="btn sm ghost" type="button" id="btnNoticeCopy">공지 복사</button></div>';
    html += '</div></details>';
    box.innerHTML = html;
    var toWork = $('btnNoticeToWork');
    if (toWork) toWork.onclick = function () { addTasksFromNotice(p.tasks, n.id); };
    var cp = $('btnNoticeCopy');
    if (cp) cp.onclick = function () { copyText(n.text); };
    Array.prototype.forEach.call(box.querySelectorAll('[data-copy-prompt]'), function (b) {
      b.onclick = function () { copyText(b.dataset.copyPrompt); };
    });
    Array.prototype.forEach.call(box.querySelectorAll('.task[data-key]'), function (el) {
      el.onclick = function () {
        var key = el.dataset.key;
        if (S.noticeDone[key]) { delete S.noticeDone[key]; }
        else {
          S.noticeDone[key] = Date.now();
          toast('공지에서 완료로 표시했어요');
        }
        lsjset('aico44_notice_done', S.noticeDone);
        renderNotice();
      };
    });
  }
  function mdInlineEsc(t) { return mdInline(esc(t)); }

  /* ── 업무 보드 · tasks.json (v60) ─────────────────────
     비공개 저장소 aico-office 루트의 tasks.json을 읽고 쓴다.
     쓰기: GET 최신 SHA → 수정 → PUT. 409 Conflict면 재조회 후 최대 3회 재시도.
     완료(done)는 사장님 승인([검수 승인]/[완료])으로만 바뀐다. */
  var TASKS_PATH = 'tasks.json';
  var TASKS_CACHE_MS = 60000;
  var TASKS_MAX_RETRY = 3;
  var MIGRATED_KEY = 'aico41_migrated';
  var TASK_STATUSES = [
    { key: 'planned', label: '대기', emoji: '📥' },
    { key: 'in_progress', label: '진행', emoji: '🔧' },
    { key: 'in_review', label: '검수', emoji: '🔎' },
    { key: 'blocked', label: '막힘', emoji: '⛔' },
    { key: 'waiting_human', label: '사람대기', emoji: '🙋' },
    { key: 'done', label: '완료', emoji: '✅' }
  ];
  var TASK_ASSIGNEES = {
    muse:   { label: '으악이', emoji: '🐢', color: '#6aa84f' },
    claude: { label: '클로드', emoji: '✍️', color: '#d97a4e' },
    gemini: { label: '제미나이', emoji: '🔎', color: '#4f7cff' },
    gpt:    { label: 'GPT', emoji: '🟢', color: '#12a67c' },
    hark:   { label: 'Hark', emoji: '🗂️', color: '#b08900' },
    pickle: { label: '피클', emoji: '🥒', color: '#7bb342' },
    owner:  { label: '사장님', emoji: '👑', color: '#e09428' }
  };

  function nowIso() { return new Date().toISOString(); }
  function copyObj(x) {
    var o = {};
    if (x && typeof x === 'object') for (var k in x) if (Object.prototype.hasOwnProperty.call(x, k)) o[k] = x[k];
    return o;
  }
  function taskStatusMeta(key) {
    for (var i = 0; i < TASK_STATUSES.length; i++) if (TASK_STATUSES[i].key === key) return TASK_STATUSES[i];
    return TASK_STATUSES[0];
  }
  function normAssignee(name) {
    var s = String(name == null ? '' : name).trim();
    if (!s) return '';
    var l = s.toLowerCase();
    if (/사장|owner/.test(l)) return 'owner';
    if (/claude|클로드/.test(l)) return 'claude';
    if (/gemini|제미나이/.test(l)) return 'gemini';
    if (/gpt|codex/.test(l)) return 'gpt';
    if (/hark|하크/.test(l)) return 'hark';
    if (/pickle|피클/.test(l)) return 'pickle';
    if (/으악|muse|euagi|뮤즈/.test(l)) return 'muse';
    return s;
  }
  function normStatus(v) {
    var s = String(v == null ? '' : v).trim().toLowerCase();
    for (var i = 0; i < TASK_STATUSES.length; i++) if (TASK_STATUSES[i].key === s) return s;
    if (s === 'waiting' || s === 'human') return 'waiting_human';
    return 'planned';
  }
  /* 모르는 필드(나중에 VM이 붙이는 값)는 버리지 않고 그대로 둔다. */
  function normalizeTask(t) {
    var o = copyObj(t);
    var src = copyObj(o.source);
    src.issue = src.issue == null || src.issue === '' ? null : src.issue;
    src.room = src.room == null ? '' : String(src.room);
    src.commentId = src.commentId == null || src.commentId === '' ? null : src.commentId;
    o.source = src;
    var appr = copyObj(o.approval);
    appr.by = appr.by == null ? null : appr.by;
    appr.at = appr.at == null ? null : appr.at;
    o.approval = appr;
    o.id = String(o.id || '');
    o.parentId = o.parentId == null ? null : o.parentId;
    o.title = String(o.title == null ? '' : o.title);
    o.detail = o.detail == null ? '' : String(o.detail);
    o.orchestrator = o.orchestrator || 'muse';
    o.assignee = normAssignee(o.assignee);
    o.status = normStatus(o.status);
    o.priority = o.priority || 'normal';
    o.estimateMin = o.estimateMin == null || o.estimateMin === '' ? null : (Number(o.estimateMin) || null);
    o.dueAt = o.dueAt || null;
    o.dependsOn = Array.isArray(o.dependsOn) ? o.dependsOn.slice() : [];
    o.artifactIds = Array.isArray(o.artifactIds) ? o.artifactIds.slice() : [];
    o.blockedReason = o.blockedReason == null ? null : o.blockedReason;
    o.humanQuestion = o.humanQuestion == null ? null : o.humanQuestion;
    o.createdBy = o.createdBy || 'owner';
    o.updatedAt = o.updatedAt || '';
    o.logs = Array.isArray(o.logs) ? o.logs.filter(function (l) { return l && typeof l === 'object'; }) : [];
    return o;
  }
  function blankTasksDoc() {
    return { schemaVersion: 1, revision: 0, orchestrator: 'muse', updatedAt: '', tasks: [] };
  }
  function normalizeTasksDoc(o) {
    if (!o || typeof o !== 'object' || !Array.isArray(o.tasks)) return null;
    var out = copyObj(o);
    out.schemaVersion = Number(o.schemaVersion) || 1;
    out.revision = Number(o.revision) || 0;
    out.orchestrator = o.orchestrator || 'muse';
    out.updatedAt = o.updatedAt || '';
    out.tasks = o.tasks.map(normalizeTask);
    return out;
  }
  function parseTasksDoc(text) {
    try { return normalizeTasksDoc(JSON.parse(String(text || ''))); } catch (e) { return null; }
  }
  function nextTaskId(tasks) {
    var max = 0;
    (tasks || []).forEach(function (t) {
      var m = /^T-(\d+)$/.exec(String((t && t.id) || ''));
      if (m) max = Math.max(max, Number(m[1]));
    });
    var s = String(max + 1);
    while (s.length < 3) s = '0' + s;
    return 'T-' + s;
  }
  function taskFromNotice(t, room, noticeId) {
    var at = nowIso();
    return normalizeTask({
      id: '',
      parentId: null,
      source: {
        issue: room && room.number != null ? room.number : null,
        room: room ? (room.title || '') : '',
        commentId: noticeId == null ? null : noticeId
      },
      title: String((t && t.text) || '').trim(),
      detail: (t && t.prompt) || '',
      orchestrator: 'muse',
      assignee: normAssignee(t && t.who),
      status: 'planned',
      priority: 'normal',
      estimateMin: t && t.min ? t.min : null,
      dueAt: null,
      dependsOn: [],
      artifactIds: [],
      blockedReason: null,
      humanQuestion: null,
      approval: { by: null, at: null },
      createdBy: 'owner',
      updatedAt: at,
      logs: [{ at: at, by: 'owner', status: '→planned', note: '공지에서 업무로 옮김' }]
    });
  }
  function taskFromLocal(item) {
    var at = nowIso();
    var doneIso = null;
    if (item && item.doneAt) { try { doneIso = new Date(item.doneAt).toISOString(); } catch (e) { doneIso = null; } }
    var atIso = at;
    if (item && item.at) { try { atIso = new Date(item.at).toISOString(); } catch (e) { atIso = at; } }
    return normalizeTask({
      id: '',
      parentId: null,
      source: { issue: null, room: (item && item.room) || '', commentId: null },
      title: String((item && item.text) || '').trim(),
      detail: (item && item.prompt) || '',
      orchestrator: 'muse',
      assignee: normAssignee(item && item.who),
      status: item && item.done ? 'done' : 'planned',
      priority: 'normal',
      estimateMin: item && item.min ? item.min : null,
      dueAt: null,
      dependsOn: [],
      artifactIds: [],
      blockedReason: null,
      humanQuestion: null,
      approval: item && item.done ? { by: 'owner', at: doneIso || atIso } : { by: null, at: null },
      createdBy: 'owner',
      updatedAt: atIso,
      logs: [{ at: at, by: 'owner', status: '→' + (item && item.done ? 'done' : 'planned'), note: '기존 할 일에서 옮김' }]
    });
  }
  function migrateLocalTodos(doc, localTodos) {
    var out = normalizeTasksDoc(doc) || blankTasksDoc();
    var seen = {};
    out.tasks.forEach(function (t) { seen[String(t.title || '').trim()] = 1; });
    var added = 0, skipped = 0;
    (Array.isArray(localTodos) ? localTodos : []).forEach(function (item) {
      var title = String((item && item.text) || '').trim();
      if (!title || seen[title]) { skipped++; return; }
      var task = taskFromLocal(item);
      task.id = nextTaskId(out.tasks);
      out.tasks.push(task);
      seen[title] = 1;
      added++;
    });
    return { doc: out, added: added, skipped: skipped };
  }
  function textToB64(str) {
    var bytes = new TextEncoder().encode(String(str));
    var bin = '', CH = 0x8000;
    for (var i = 0; i < bytes.length; i += CH) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
    return btoa(bin);
  }
  function getTasksRaw() {
    return gh('/repos/' + REPO + '/contents/' + TASKS_PATH + '?ref=main').then(function (j) {
      if (!j || !j.content) return { doc: null, sha: (j && j.sha) || null };
      var doc = null;
      try { doc = JSON.parse(b64ToText(j.content)); } catch (e) { doc = null; }
      return { doc: doc, sha: j.sha || null };
    }).catch(function (e) {
      if (e && e.status === 404) return { doc: null, sha: null };
      throw e;
    });
  }
  /* 최신 SHA로 GET → mutator(doc) → PUT. 409(충돌)면 재조회 후 최대 3회 다시.
     mutator는 매번 새 문서에 다시 적용되므로 다른 기기의 수정이 유실되지 않는다. */
  function commitTasks(mutator, message) {
    if (!S.token) { var ne = new Error('no-token'); ne.status = 0; return Promise.reject(ne); }
    var retries = 0;
    function attempt() {
      S.tasksSaving = true;
      return getTasksRaw().then(function (got) {
        var doc = normalizeTasksDoc(got.doc) || blankTasksDoc();
        var result = mutator(doc) || {};
        if (result.changed === false) {
          S.tasksSaving = false;
          return { doc: doc, sha: got.sha, result: result, saved: false };
        }
        doc.revision = (Number(doc.revision) || 0) + 1;
        doc.orchestrator = doc.orchestrator || 'muse';
        doc.updatedAt = nowIso();
        var body = {
          message: message || 'ai-company: 업무 보드 갱신',
          branch: 'main',
          content: textToB64(JSON.stringify(doc, null, 2) + '\n')
        };
        if (got.sha) body.sha = got.sha;
        return gh('/repos/' + REPO + '/contents/' + TASKS_PATH, { method: 'PUT', body: body }).then(function (res) {
          S.tasksDoc = doc;
          S.tasksSha = (res && res.content && res.content.sha) || got.sha;
          S.tasksAt = Date.now();
          S.tasksErr = null;
          S.tasksSaving = false;
          return { doc: doc, sha: S.tasksSha, result: result, saved: true };
        });
      }).catch(function (e) {
        if (e && e.status === 409 && retries < TASKS_MAX_RETRY) {
          retries++;
          return attempt();
        }
        S.tasksSaving = false;
        throw e;
      });
    }
    return attempt();
  }
  function migrateLocalTodosIfNeeded() {
    if (ls(MIGRATED_KEY, '') === '1') return Promise.resolve(null);
    var local = lsjson('aico40_todos', []);
    if (!Array.isArray(local) || !local.length) { lsset(MIGRATED_KEY, '1'); return Promise.resolve(null); }
    return commitTasks(function (doc) {
      var m = migrateLocalTodos(doc, local);
      doc.tasks = m.doc.tasks;
      return { changed: m.added > 0, added: m.added, skipped: m.skipped };
    }, 'ai-company: 기존 할 일을 업무 보드로 옮김').then(function (res) {
      lsset(MIGRATED_KEY, '1');
      var added = res && res.result ? res.result.added : 0;
      if (added) toast('기존 할 일 ' + added + '개를 업무 보드로 옮겼어요');
      return res;
    }).catch(function () {
      /* 실패하면 깃발을 남기지 않아 다음에 다시 시도한다. localStorage 원본은 그대로 둔다. */
      return null;
    });
  }
  function loadTasks(force) {
    if (!S.token) {
      S.tasksErr = 'no-token';
      S.tasksDoc = null;
      if (S.tab === 'work') renderWork(true);
      return Promise.resolve(null);
    }
    if (S.tasksLoading) return S._tasksLoading || Promise.resolve(S.tasksDoc);
    if (!force && S.tasksDoc && S.tasksAt && Date.now() - S.tasksAt < TASKS_CACHE_MS) return Promise.resolve(S.tasksDoc);
    S.tasksLoading = true;
    S._tasksLoading = getTasksRaw().then(function (got) {
      S.tasksDoc = normalizeTasksDoc(got.doc) || blankTasksDoc();
      S.tasksSha = got.sha;
      S.tasksAt = Date.now();
      S.tasksErr = got.sha ? null : 'missing';
      return migrateLocalTodosIfNeeded().then(function () { return S.tasksDoc; });
    }).catch(function (e) {
      S.tasksErr = (e && e.status === 404) ? 'missing' : (e && e.status === 403 ? 'forbidden' : 'error');
    }).then(function (d) {
      S.tasksLoading = false;
      updateWorkBadge();
      if (S.tab === 'work') renderWork(true);
      return d || S.tasksDoc;
    });
    return S._tasksLoading;
  }
  function findTask(doc, id) {
    for (var i = 0; i < ((doc && doc.tasks) || []).length; i++) if (doc.tasks[i].id === id) return doc.tasks[i];
    return null;
  }
  function updateWorkBadge() {
    var b = $('badgeWork');
    if (!b) return;
    var n = 0;
    if (S.tasksDoc && S.tasksDoc.tasks) {
      n = S.tasksDoc.tasks.filter(function (t) { return t.status === 'blocked' || t.status === 'waiting_human'; }).length;
    }
    b.hidden = !n;
    b.textContent = n > 99 ? '99+' : String(n);
  }
  function setTaskStatus(id, next, note) {
    next = normStatus(next);
    return commitTasks(function (doc) {
      var t = findTask(doc, id);
      if (!t) return { changed: false };
      var prev = t.status;
      if (prev === next) return { changed: false };
      var at = nowIso();
      t.status = next;
      t.updatedAt = at;
      if (next === 'done') t.approval = { by: 'owner', at: at };
      else if (next === 'planned' && prev === 'done') t.approval = { by: null, at: null };
      t.logs = (t.logs || []).concat([{ at: at, by: 'owner', status: prev + '→' + next, note: note || '' }]);
      return { changed: true, prev: prev, status: next };
    }, 'ai-company: 업무 상태 ' + id + ' → ' + next).then(function (res) {
      renderWork(true);
      return res;
    }).catch(function (e) {
      toast(e && e.status === 409 ? '다른 곳에서 먼저 바뀌었어요. 다시 불러올게요' : '상태를 저장하지 못했어요. 잠시 뒤 다시 시도해 주세요');
      if (e && e.status === 409) { loadTasks(true); } else { renderWork(true); }
      throw e;
    });
  }
  function addTasksFromNotice(noticeTasks, noticeId) {
    if (!S.token) { toast('설정에서 연결을 마치면 업무를 저장할 수 있어요'); return Promise.resolve(null); }
    var tasks = (noticeTasks || []).filter(function (t) { return t && String(t.text || '').trim(); }).slice(0, 3);
    if (!tasks.length) { toast('공지에 옮길 할 일이 없어요'); return Promise.resolve(null); }
    var room = S.room ? { number: S.room.number, title: S.room.title } : null;
    return commitTasks(function (doc) {
      var added = 0;
      tasks.forEach(function (t) {
        var title = String(t.text).trim();
        var dup = doc.tasks.some(function (x) { return String(x.title || '').trim() === title && x.status !== 'done'; });
        if (dup) return;
        var task = taskFromNotice(t, room, noticeId);
        task.id = nextTaskId(doc.tasks);
        doc.tasks.push(task);
        added++;
      });
      return { changed: added > 0, added: added };
    }, 'ai-company: 공지에서 업무 추가').then(function (res) {
      var added = (res && res.result && res.result.added) || 0;
      toast(added ? '업무 보드에 ' + added + '개를 옮겼어요' : '이미 옮긴 업무예요');
      updateWorkBadge();
      if (S.tab === 'work') renderWork(true);
      return res;
    }).catch(function (e) {
      toast(e && (e.status === 403 || e.status === 404) ? '업무를 저장하지 못했어요. 설정에서 토큰 권한을 확인해 주세요' : '업무를 저장하지 못했어요. 잠시 뒤 다시 시도해 주세요');
      return null;
    });
  }
  function addManualTask(title) {
    title = String(title || '').trim();
    if (!title) return Promise.resolve(null);
    if (!S.token) { toast('설정에서 연결을 마치면 업무를 추가할 수 있어요'); return Promise.resolve(null); }
    var at = nowIso();
    return commitTasks(function (doc) {
      var task = normalizeTask({
        id: nextTaskId(doc.tasks), title: title, status: 'planned', assignee: '', createdBy: 'owner', updatedAt: at,
        logs: [{ at: at, by: 'owner', status: '→planned', note: '사장님이 직접 추가' }]
      });
      doc.tasks.push(task);
      return { changed: true, added: 1 };
    }, 'ai-company: 업무 추가').then(function () {
      toast('업무를 추가했어요');
      updateWorkBadge();
      renderWork(true);
    }).catch(function () {
      toast('업무를 추가하지 못했어요. 잠시 뒤 다시 시도해 주세요');
    });
  }
  function postRetry(task) {
    if (!task || !task.id) return Promise.resolve(false);
    if (!S.token) { toast('설정에서 연결을 마치면 재요청을 보낼 수 있어요'); return Promise.resolve(false); }
    var issueNo = task.source && task.source.issue != null && task.source.issue !== '' ? Number(task.source.issue) : null;
    if (!issueNo && task.source && task.source.room) {
      S.rooms.forEach(function (r) { if (!issueNo && r.title === task.source.room) issueNo = r.number; });
    }
    if (!issueNo) { toast('연결된 방이 없어 재요청을 보내지 못했어요'); return Promise.resolve(false); }
    var body = '[CMD:retry] ' + task.id;
    return gh('/repos/' + REPO + '/issues/' + issueNo + '/comments', { method: 'POST', body: { body: body } }).then(function () {
      toast('「' + oneLine(task.title, 18) + '」 재요청을 보냈어요');
      return true;
    }).catch(function () {
      toast('재요청을 보내지 못했어요. 잠시 뒤 다시 시도해 주세요');
      return false;
    });
  }

  function renderWork(force) {
    var sum = $('workSummary'), board = $('taskBoard'), empty = $('workEmpty'), msg = $('workMsg'), upd = $('workUpdated');
    if (!sum || !board) return;
    var tb = $('twoHourBox'); if (tb) tb.innerHTML = twoHourBanner();
    if (!S.token) {
      S._workSig = '';
      sum.innerHTML = '';
      if (upd) upd.textContent = '';
      if (msg) msg.innerHTML = '<div class="card work-note"><h3>🔗 연결이 필요해요</h3>' +
        '<p class="muted small" style="margin:0 0 10px">업무 보드는 비공개 저장소 aico-office의 tasks.json에 저장돼요. 설정에서 연결을 마치면 폰과 PC가 같은 업무 보드를 봅니다.</p>' +
        '<button class="btn sm primary work-tap" type="button" id="btnWorkConnect">설정에서 연결하기</button></div>';
      board.innerHTML = '';
      if (empty) { empty.hidden = true; empty.innerHTML = ''; }
      var c = $('btnWorkConnect'); if (c) c.onclick = function () { goTab('settings'); };
      return;
    }
    var doc = S.tasksDoc;
    if (!doc) {
      sum.innerHTML = '';
      if (upd) upd.textContent = '';
      if (msg) msg.innerHTML = (S.tasksErr === 'error' || S.tasksErr === 'forbidden')
        ? '<div class="card work-note"><p class="muted small" style="margin:0">업무 보드를 불러오지 못했어요. 잠시 뒤 다시 시도해 주세요.</p></div>'
        : '<p class="muted small" style="margin:4px 0;text-align:center">업무 보드 불러오는 중…</p>';
      board.innerHTML = '';
      if (empty) { empty.hidden = true; empty.innerHTML = ''; }
      return;
    }
    if (msg) msg.innerHTML = '';
    var tasks = doc.tasks || [];
    var sig = JSON.stringify(tasks.map(function (t) {
      return [t.id, t.status, t.title, t.assignee, t.dueAt, t.estimateMin, t.blockedReason, t.humanQuestion, t.approval && t.approval.at];
    })) + '|' + (S.tasksErr || '') + '|' + doc.revision;
    if (!force && sig === S._workSig) return;
    S._workSig = sig;
    var counts = {};
    TASK_STATUSES.forEach(function (s) { counts[s.key] = 0; });
    tasks.forEach(function (t) { var k = normStatus(t.status); counts[k] = (counts[k] || 0) + 1; });
    var human = counts.blocked + counts.waiting_human;
    sum.innerHTML = '<div class="ws-item ws-human' + (human ? ' on' : '') + '"><b>' + human + '</b><small>🙋 사람이 풀어줄 것</small></div>' +
      TASK_STATUSES.map(function (s) {
        return '<div class="ws-item ws-' + s.key + (counts[s.key] ? '' : ' zero') + '"><b>' + counts[s.key] + '</b><small>' + s.emoji + ' ' + esc(s.label) + '</small></div>';
      }).join('');
    if (upd) upd.textContent = '총 ' + tasks.length + '개 업무' + (doc.revision ? ' · rev ' + doc.revision : '') +
      (S.tasksErr === 'missing' ? ' · 저장하면 tasks.json이 만들어져요' : '');
    var html = '';
    TASK_STATUSES.forEach(function (s) {
      var group = tasks.filter(function (t) { return normStatus(t.status) === s.key; });
      if (!group.length) return;
      html += '<section class="tgroup tg-' + s.key + '" data-status="' + s.key + '" aria-label="' + esc(s.label) + '">' +
        '<div class="tgroup-head"><span class="tgroup-ic" aria-hidden="true">' + s.emoji + '</span><b>' + esc(s.label) + '</b>' +
        '<span class="tgroup-n">' + group.length + '</span></div>' +
        group.map(taskCardHtml).join('') + '</section>';
    });
    board.innerHTML = html;
    if (!tasks.length) {
      empty.hidden = false;
      empty.innerHTML = '<div class="empty"><span class="emoji">☑️</span><b>아직 업무가 없어요.</b><br>' +
        '방의 공지에서 「업무로 옮기기」를 누르거나 <b>＋ 업무</b>로 직접 추가하면 여기에 상태별로 쌓여요.</div>';
    } else if (empty) { empty.hidden = true; empty.innerHTML = ''; }
    bindWork();
    updateWorkBadge();
  }

  function taskCardHtml(t) {
    var st = taskStatusMeta(t.status);
    var key = normAssignee(t.assignee);
    var a = key && TASK_ASSIGNEES[key] ? TASK_ASSIGNEES[key] : null;
    var roomTitle = (t.source && t.source.room) || '';
    var issueNo = t.source && t.source.issue != null && t.source.issue !== '' ? t.source.issue : '';
    var chips = '';
    if (a) chips += '<span class="chip t-asg" style="--who:' + a.color + ';--who-bg:' + a.color + '22;--who-bd:' + a.color + '77">' + a.emoji + ' ' + esc(a.label) + '</span>';
    else if (t.assignee) chips += '<span class="chip">' + esc(t.assignee) + '</span>';
    if (t.estimateMin) chips += '<span class="chip">⏱ ' + esc(minText(t.estimateMin)) + '</span>';
    if (t.dueAt) chips += '<span class="chip">마감 ' + esc(timeText(t.dueAt)) + '</span>';
    if (t.priority === 'high' || t.priority === 'urgent') chips += '<span class="chip urgent">긴급</span>';
    if (t.artifactIds && t.artifactIds.length) chips += '<span class="chip">📎 산출물 ' + t.artifactIds.length + '</span>';
    var h = '<article class="task-card st-' + st.key + '" data-id="' + esc(t.id) + '">' +
      '<div class="tc-top"><span class="tc-id">' + esc(t.id) + '</span>' +
      (roomTitle ? '<button type="button" class="tc-room" data-act="open-room" data-issue="' + esc(issueNo) + '" data-room="' + esc(roomTitle) + '">' +
        roomIco(roomTitle) + ' ' + esc(roomTitle) + '</button>' : '') +
      '<span class="tc-at">' + esc(timeText(t.updatedAt)) + '</span></div>' +
      '<div class="tc-title">' + mdInline(esc(t.title)) + '</div>' +
      (chips ? '<div class="tc-chips">' + chips + '</div>' : '') +
      (t.blockedReason ? '<div class="tc-flag blocked">⛔ 막힘: ' + mdInline(esc(t.blockedReason)) + '</div>' : '') +
      (t.humanQuestion ? '<div class="tc-flag human">🙋 ' + mdInline(esc(t.humanQuestion)) + '</div>' : '');
    if (t.detail) {
      h += '<details class="tc-detail"><summary>상세·프롬프트</summary><pre>' + esc(t.detail) + '</pre></details>';
    }
    if (st.key === 'done' && t.approval && t.approval.at) {
      h += '<div class="tc-approval">✅ 사장님 승인 ' + esc(fullTime(t.approval.at)) + '</div>';
    }
    h += '<div class="tc-actions">';
    if (st.key !== 'done') {
      h += '<select class="task-status" data-act="status" data-id="' + esc(t.id) + '" aria-label="' + esc(t.id) + ' 상태">' +
        TASK_STATUSES.filter(function (s) { return s.key !== 'done'; }).map(function (s) {
          return '<option value="' + s.key + '"' + (s.key === st.key ? ' selected' : '') + '>' + s.emoji + ' ' + s.label + '</option>';
        }).join('') + '</select>';
      h += '<button type="button" class="btn sm task-btn task-retry" data-act="retry" data-id="' + esc(t.id) + '">재요청</button>';
      if (st.key === 'in_review') {
        h += '<button type="button" class="btn sm primary task-btn task-approve" data-act="approve" data-id="' + esc(t.id) + '">검수 승인</button>';
      } else {
        h += '<button type="button" class="btn sm task-btn task-done" data-act="done" data-id="' + esc(t.id) + '">완료</button>';
      }
    } else {
      h += '<button type="button" class="btn sm ghost task-btn task-reopen" data-act="reopen" data-id="' + esc(t.id) + '">재개</button>';
    }
    h += '</div></article>';
    return h;
  }

  function bindWork() {
    var board = $('taskBoard');
    if (!board) return;
    Array.prototype.forEach.call(board.querySelectorAll('select[data-act="status"]'), function (sel) {
      sel.onchange = function () {
        var id = sel.dataset.id, next = sel.value;
        sel.disabled = true;
        setTaskStatus(id, next, '사장님이 상태 변경').catch(function () {});
      };
    });
    Array.prototype.forEach.call(board.querySelectorAll('button[data-act]'), function (b) {
      var act = b.dataset.act, id = b.dataset.id;
      if (act === 'retry') {
        b.onclick = function () {
          if (b.disabled) return;
          var t = S.tasksDoc && findTask(S.tasksDoc, id);
          if (!t) return;
          b.disabled = true;
          postRetry(t).then(function () { b.disabled = false; });
        };
      } else if (act === 'approve') {
        b.onclick = function () {
          if (b.disabled || !confirm('검수 승인하고 완료로 옮길까요?')) return;
          b.disabled = true;
          setTaskStatus(id, 'done', '사장님 검수 승인').catch(function () {});
        };
      } else if (act === 'done') {
        b.onclick = function () {
          if (b.disabled || !confirm('사장님 확인으로 완료 처리할까요? 완료는 사장님 승인으로만 됩니다.')) return;
          b.disabled = true;
          setTaskStatus(id, 'done', '사장님 확인 완료').catch(function () {});
        };
      } else if (act === 'reopen') {
        b.onclick = function () {
          if (b.disabled || !confirm('이 업무를 다시 대기로 옮길까요?')) return;
          b.disabled = true;
          setTaskStatus(id, 'planned', '사장님이 재개').catch(function () {});
        };
      } else if (act === 'open-room') {
        b.onclick = function () {
          var n = b.dataset.issue ? Number(b.dataset.issue) : null;
          var title = b.dataset.room || '';
          var room = null;
          S.rooms.forEach(function (r) { if (!room && ((n && r.number === n) || (title && r.title === title))) room = r; });
          if (!room) { toast('방 목록에서 「' + title + '」 방을 찾지 못했어요'); return; }
          goTab('chat');
          openRoom(room.number);
        };
      }
    });
  }

  /* ── 멤버 ────────────────────────────────────────────── */
  function gptVacation() {
    if (S.gptVac === 'on') return true;
    if (S.gptVac === 'off') return false;
    var st = S.status || {};
    var v = st.gpt || (st.members && st.members.GPT && st.members.GPT.status) || '';
    return String(v).toLowerCase() === 'vacation' || String(v).toLowerCase() === '휴가';
  }
  function geminiLoginNeeded() {
    var st = S.status || {};
    var v = st.gemini || (st.members && st.members['제미나이'] && st.members['제미나이'].status) || '';
    v = String(v).toLowerCase();
    return v === 'login_needed' || v === 'login' || v === '로그인 필요';
  }
  function memberStatus(m) {
    var st = S.status || {};
    var entry = (st.members && st.members[m.key]) || {};
    return entry;
  }
  function workingNames() {
    var names = [];
    MEMBERS.forEach(function (m) {
      if (memberStatus(m).status === 'working') names.push(m.key);
    });
    return names;
  }
  function relTime(iso) {
    if (!iso) return '아직 기록 없음';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '아직 기록 없음';
    var diff = Math.floor((Date.now() - d.getTime()) / 1000);
    var when = (d.getMonth() + 1) + '/' + d.getDate() + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
    if (diff < 60) return '방금 전 (' + when + ')';
    if (diff < 3600) return Math.floor(diff / 60) + '분 전 (' + when + ')';
    if (diff < 86400) return Math.floor(diff / 3600) + '시간 전 (' + when + ')';
    return Math.floor(diff / 86400) + '일 전 (' + when + ')';
  }
  function renderMembers() {
    var typingNames = [];
    S.rooms.forEach(function (r) { (r.typing || []).forEach(function (n) { typingNames.push(n); }); });
    if (S.room) (S.room.typing || []).forEach(function (n) { if (typingNames.indexOf(n) < 0) typingNames.push(n); });
    var worker = (S.status && S.status.worker) || null;
    var head = worker && worker.last_seen_at
      ? '<div class="member-head">직원 ' + MEMBERS.length + '명 · 워커 살아 있음 · 마지막 확인 ' + esc(relTime(worker.last_seen_at)) + '</div>'
      : '<div class="member-head">직원 ' + MEMBERS.length + '명 · 상태를 불러오는 중이에요</div>';
    $('memberList').innerHTML = head + MEMBERS.map(function (m) {
      var entry = memberStatus(m);
      var vac = m.key === 'GPT' && gptVacation();
      var loginNeeded = m.key === '제미나이' && geminiLoginNeeded();
      var typing = typingNames.indexOf(m.key) >= 0;
      var working = typing || entry.status === 'working';
      var stateLabel, stateClass;
      if (loginNeeded || entry.status === 'login_needed') { stateLabel = '🔴 로그인 필요'; stateClass = 'vacation'; }
      else if (vac || entry.status === 'vacation') { stateLabel = '🟠 휴가 중'; stateClass = 'vacation'; }
      else if (working) { stateLabel = '🟢 일하는 중'; stateClass = 'typing'; }
      else if (entry.status === 'external' || m.key === 'Hark' || m.key === '피클' || m.key === 'Duet' || m.key === 'Dot') { stateLabel = '⚪ 외부 대기'; stateClass = ''; }
      else { stateLabel = '⚪ 대기 중'; stateClass = ''; }
      var badges = '<span class="badge ' + stateClass + '">' + stateLabel + '</span>';
      if (typing) badges += '<span class="badge typing">입력 중</span>';
      if (m.key === '으악이') badges += '<span class="badge">방장</span>';
      var activity = '마지막 활동: ' + relTime(entry.last_activity_at);
      if (working && (entry.room || entry.task)) {
        activity += ' · ' + [entry.room, entry.task].filter(Boolean).join(' — ');
      } else if (entry.room) {
        activity += ' · ' + entry.room;
      }
      return '<div class="member" style="' + whoVars(m) + '">' +
        '<span class="m-av" aria-hidden="true">' + m.emoji + '</span>' +
        '<div class="m-body">' +
          '<div class="m-name">' + esc(m.name) + badges + '</div>' +
          '<div class="m-role">' + esc(m.role) + ' · ' + esc(m.cli) + '</div>' +
          '<div class="m-line m-status">' + esc(activity) + '</div>' +
          '<div class="m-line">' + esc(m.note) + '</div>' +
          (m.key === 'GPT' ? '<div class="m-tools"><button class="btn sm ghost" data-vac="' + (gptVacation() ? 'off' : 'on') + '">' +
            (gptVacation() ? '근무 중으로 표시' : '휴가 중으로 표시') + '</button>' +
            '<span class="muted small">이 브라우저에만 저장돼요</span></div>' : '') +
        '</div></div>';
    }).join('');
    Array.prototype.forEach.call($('memberList').querySelectorAll('[data-vac]'), function (b) {
      b.onclick = function () { S.gptVac = b.dataset.vac; lsset('aico40_gptvac', S.gptVac); renderMembers(); };
    });
  }

  /* ── 설정 ────────────────────────────────────────────── */
  function renderSettings() {
    var card = $('connCard');
    if (S.token) {
      card.innerHTML = '<h3>🔗 연결</h3>' +
        '<div class="conn"><span class="dot on"></span><div><b>연결됨</b><small>' + esc(REPO) + ' · GitHub 비공개 저장소</small></div>' +
        '<span style="flex:1"></span><button class="btn sm ghost" id="btnTokenClear">연결 해제</button></div>' +
        '<p class="muted small" style="margin:10px 0 0">토큰은 이 브라우저에만 저장돼요. 폰과 PC에서 쓰려면 각 기기에서 한 번씩 넣어 주세요. 첨부(파일·사진·동영상)는 aico-office attachments/ 폴더에 올라가니 토큰에 Contents: Read and write 권한이 필요해요. 파일당 25MB까지, 한 번에 5개까지예요.</p>' +
        '<div class="row" style="margin-top:10px;flex-wrap:wrap">' +
        '<a class="btn sm ghost" href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">GitHub 토큰 만들기 ↗</a>' +
        '<a class="btn sm ghost" href="https://github.com/apps/pickle/installations/new" target="_blank" rel="noopener">피클 앱 설치 ↗</a></div>';
      var cl = $('btnTokenClear');
      if (cl) cl.onclick = function () {
        if (!confirm('저장된 연결을 지울까요? 대화는 저장소에 그대로 남아 있어요.')) return;
        S.token = ''; lsset('aico40_token', ''); S.rooms = []; renderRooms(); renderSettings();
        toast('연결을 해제했어요');
      };
    } else {
      card.innerHTML = '<h3>🔗 연결</h3>' +
        '<p class="muted small" style="margin-top:0">한 번만 넣으면 됩니다. 넣은 뒤에는 이 화면 말고 다른 곳에서 연결을 묻지 않아요.</p>' +
        '<label class="field" for="tokenInput">저장소 토큰</label>' +
        '<input id="tokenInput" type="password" autocomplete="off" spellcheck="false" placeholder="github_pat_…">' +
        '<div class="row" style="margin-top:10px;flex-wrap:wrap"><button class="btn primary sm" id="btnTokenSave">연결하기</button>' +
        '<a class="btn sm ghost" href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">GitHub 토큰 만들기 ↗</a>' +
        '<a class="btn sm ghost" href="https://github.com/apps/pickle/installations/new" target="_blank" rel="noopener">피클 앱 설치 ↗</a></div>' +
        '<p class="muted small" style="margin:8px 0 0">토큰 만들기는 GitHub 발급 페이지로 바로 가요. 피클 앱 설치는 별도 버튼이에요.</p>' +
        '<p class="muted small" style="margin:10px 0 0">' +
          '· <b>Fine-grained</b> 토큰 하나를 만들고, <b>Repository access</b>에서 <b>Only select repositories</b>를 고른 뒤 <b>aico-office</b>를 꼭 체크합니다. 이 선택이 빠지면 연결할 때 "저장소를 찾지 못했어요"가 떠요.<br>' +
          '· 권한은 <b>Issues: Read and write</b>, <b>Contents: Read and write</b> (첨부 파일 올리기용) 만, 만료는 <b>90일</b>로 두면 충분해요.<br>' +
          '· aico-office 저장소보다 먼저 만든 토큰은 대상에 이 저장소가 없을 수 있어요. 그럴 땐 토큰을 편집해 aico-office를 추가하거나 새로 만들어 주세요.<br>' +
          '· 저장소 전체 권한이 있는 예전 토큰(ghp_)은 쓰지 마세요. <b>github_pat_</b> 로 시작하는 토큰을 권해요.' +
        '</p><p class="muted small" id="tokenErr" style="color:var(--danger);margin:6px 0 0" hidden></p>';
      var sv = $('btnTokenSave');
      if (sv) sv.onclick = saveToken;
      var inp = $('tokenInput');
      if (inp) inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); saveToken(); } });
    }
    var seg = $('themeSeg');
    var mode = ls('aico40_theme', 'auto');
    Array.prototype.forEach.call(seg.querySelectorAll('button'), function (b) {
      b.classList.toggle('on', b.dataset.mode === mode);
      b.onclick = function () { setTheme(b.dataset.mode); };
    });
    $('themeNow').textContent = document.documentElement.getAttribute('data-theme') === 'light' ? '라이트' : '다크';
    $('localInfo').textContent = '이 브라우저에 저장된 것: 연결 토큰, 안 읽음 표시, 화면 모드. 업무 보드는 저장소의 tasks.json에 저장돼요. 저장소에 있는 대화는 지워지지 않아요.';
  }

  function saveToken() {
    var inp = $('tokenInput');
    var err = $('tokenErr');
    if (!inp) return;
    var v = inp.value.trim();
    if (err) err.hidden = true;
    if (!/^(github_pat_[A-Za-z0-9_]{20,}|ghp_[A-Za-z0-9]{20,})$/.test(v)) {
      if (err) { err.hidden = false; err.textContent = '토큰 모양이 아니에요. github_pat_ 로 시작하는 토큰을 넣어 주세요.'; }
      return;
    }
    var btn = $('btnTokenSave');
    if (btn) { btn.disabled = true; btn.textContent = '확인 중…'; }
    S.token = v;
    gh('/repos/' + REPO).then(function (repo) {
      lsset('aico40_token', v);
      toast('연결했어요');
      renderSettings();
      refreshRooms().then(function () { goTab('chat'); });
    }).catch(function (e) {
      S.token = '';
      if (btn) { btn.disabled = false; btn.textContent = '연결하기'; }
      if (err) {
        err.hidden = false;
        err.textContent = e && e.status === 404
          ? '이 토큰으로는 aico-office 저장소가 보이지 않아요. GitHub 토큰 설정에서 Repository access → Only select repositories → aico-office가 선택됐는지 확인해 주세요. 권한은 Issues: Read and write, Contents: Read and write예요. 저장소보다 먼저 만든 토큰이면 대상에 없을 수 있어, 토큰을 편집해 추가하거나 새로 만들어 주세요.'
          : (e && e.status === 401 ? '토큰이 맞지 않아요. 새로 만든 토큰을 다시 넣어 주세요.'
            : (e && e.status === 403 ? '토큰 권한이 부족해요. 대상 저장소 aico-office 선택과 권한 Issues: Read and write, Contents: Read and write를 확인해 주세요.' : '지금은 확인할 수 없어요. 잠시 뒤 다시 시도해 주세요.'));
      }
    });
  }

  function setTheme(mode) {
    lsset('aico40_theme', mode);
    var t = mode;
    if (mode === 'auto') t = (window.matchMedia && matchMedia('(prefers-color-scheme: light)').matches) ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', t);
    var tc = document.querySelector('meta[name="theme-color"]');
    if (tc) tc.setAttribute('content', t === 'light' ? '#f4f5f7' : '#0f1116');
    renderSettings();
  }
  function cycleTheme() {
    var cur = ls('aico40_theme', 'auto');
    setTheme(cur === 'auto' ? 'light' : cur === 'light' ? 'dark' : 'auto');
    toast('화면 모드: ' + ({ auto: '자동', light: '라이트', dark: '다크' })[ls('aico40_theme', 'auto')]);
  }

  /* 보관함: 저장된 원문은 그대로 두고, 화면에 보여 줄 때만 지금 쓰는 말로 바꾼다 */
  function arcWording(v) {
    return String(v == null ? '' : v)
      .replace(/회의실/g, '대화방')
      .replace(/회의록/g, '대화 기록')
      .replace(/회의/g, '대화')
      .replace(/안건/g, '주제')
      .replace(/주제이/g, '주제가').replace(/주제을/g, '주제를').replace(/주제은/g, '주제는')
      .replace(/대화이/g, '대화가').replace(/대화을/g, '대화를').replace(/대화은/g, '대화는');
  }

  /* ── 보관함 (읽기 전용, aico-office Contents API) ─────── */
  function b64ToText(b64) {
    var bin = atob(String(b64 || '').replace(/\n/g, ''));
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder('utf-8').decode(bytes);
  }
  function loadArchive() {
    if (S.archive) { renderArchive(); return; }
    var note = $('archiveNote'), list = $('archiveList');
    if (!S.token) {
      if (note) note.textContent = '설정에서 연결을 마치면 지난 기록을 볼 수 있어요.';
      if (list) list.innerHTML = '';
      return;
    }
    if (list) list.innerHTML = '<p class="muted small">불러오는 중…</p>';
    gh('/repos/' + REPO + '/contents/archive/index.json').then(function (j) {
      if (!j || !j.content) throw new Error('empty');
      var idx = JSON.parse(b64ToText(j.content));
      S.archive = (idx && idx.meetings) || [];
      renderArchive();
    }).catch(function () {
      S.archive = null;
      if (list) list.innerHTML = '';
      if (note) note.textContent = '보관함을 불러오지 못했어요. 잠시 뒤 다시 시도해 주세요.';
    });
  }
  function renderArchive() {
    var list = $('archiveList');
    if (!list) return;
    if (S.archive === null) { list.innerHTML = '<p class="muted small">불러오는 중…</p>'; return; }
    if (!S.archive.length) {
      $('archiveNote').textContent = '아직 보관된 기록이 없어요.';
      list.innerHTML = '';
      return;
    }
    $('archiveNote').innerHTML = '지난 기록 <b>' + S.archive.length + '건</b>을 <span class="ro-tag">🔒 읽기 전용</span> 으로 모아 두었어요. 고치거나 지울 수 없습니다.';
    list.innerHTML = S.archive.map(function (m, i) {
      var when = m.when || (m.updated_at || '');
      return '<button class="arc-item" data-arc="' + i + '"><b>' + esc(arcWording(m.agenda || m.title || '기록')) + '</b>' +
        '<small>' + esc(when) + ' · ' + (m.sections ? m.sections.length : 0) + '개 항목</small></button>';
    }).join('');
    Array.prototype.forEach.call(list.querySelectorAll('[data-arc]'), function (b) {
      b.onclick = function () { showArchive(Number(b.dataset.arc)); };
    });
    if (S.archiveOpen != null) showArchive(S.archiveOpen);
  }
  function showArchive(i) {
    var m = S.archive && S.archive[i];
    S.archiveOpen = i;
    var box = $('archiveView');
    if (!m) { box.hidden = true; box.innerHTML = ''; return; }
    var html = '<div class="card" style="margin-top:4px"><div class="row between">' +
      '<h3 style="margin:0">' + esc(arcWording(m.agenda || m.title || '기록')) + '</h3>' +
      '<span class="ro-tag">🔒 읽기 전용</span></div>' +
      '<p class="muted small" style="margin:4px 0 0">' + esc(m.when || '') + ' · ' + esc(arcWording(m.file || '')) + '</p>';
    (m.sections || []).forEach(function (s) {
      html += '<div class="sec"><h4>' + esc(arcWording(s.heading || '')) + '</h4>' + md(arcWording(s.body || '')) + '</div>';
    });
    html += '<div class="row" style="margin-top:12px"><button class="btn sm ghost" id="btnArcClose">접기</button></div></div>';
    box.hidden = false;
    box.innerHTML = html;
    var c = $('btnArcClose');
    if (c) c.onclick = function () { box.hidden = true; S.archiveOpen = null; };
    box.scrollIntoView({ block: 'nearest' });
  }

  /* ── 새 방 ────────────────────────────────────────────── */
  function openNewRoom() {
    $('newRoomModal').hidden = false;
    setTimeout(function () { var i = $('newRoomName'); if (i) { i.value = ''; i.focus(); } }, 30);
  }
  function createRoom(name) {
    var title = String(name || '').trim();
    if (!title) { toast('방 이름을 적어 주세요'); return Promise.reject(new Error('empty')); }
    if (!S.token) { toast('설정에서 준비를 마치면 방을 만들 수 있어요'); return Promise.reject(new Error('no-token')); }
    return gh('/repos/' + REPO + '/issues', {
      method: 'POST',
      body: { title: title, body: '이 방은 AI 회사 단톡방입니다. 사장님이 말을 걸면 필요한 멤버가 짧게 답해요.', labels: [LABEL] }
    }).then(function (issue) {
      toast('「' + title + '」 방을 만들었어요');
      return refreshRooms().then(function () { if (issue) openRoom(issue.number); });
    }).catch(function (e) {
      toast(e && e.status === 422 ? '같은 이름의 방이 이미 있어요' : '방을 만들지 못했어요. 잠시 뒤 다시 시도해 주세요.');
      throw e;
    });
  }
  function createDefaultRooms() {
    if (!S.token) { toast('설정에서 준비를 마치면 방을 만들 수 있어요'); return; }
    var names = ['랭킹킹방', '동화방', '잡담방'];
    if (!confirm('기본 방 3개(' + names.join(' · ') + ')를 만들까요?')) return;
    toast('방을 만드는 중…');
    var chain = Promise.resolve();
    names.forEach(function (n) {
      chain = chain.then(function () {
        return gh('/repos/' + REPO + '/issues', {
          method: 'POST',
          body: { title: n, body: '이 방은 AI 회사 단톡방입니다.', labels: [LABEL] }
        }).catch(function () {});
      });
    });
    chain.then(function () { refreshRooms(); toast('기본 방을 만들었어요'); });
  }

  /* ── 보내기 ────────────────────────────────────────────── */
  function sendMessage(text) {
    var t = String(text || '').trim();
    var atts = S.pendingAtts.slice();
    if ((!t && !atts.length) || !S.room || S.sending) return;
    if (!S.token) { toast('지금은 보낼 수 없어요'); return; }
    S.sending = true;
    $('btnSend').disabled = true;
    var input = $('msgInput');
    var prev = input.value;
    input.value = ''; input.style.height = 'auto';
    hideMention();
    hideSlash();
    var roomNumber = S.room.number;
    var uploaded = [];
    var chain = Promise.resolve();
    if (atts.length) toast('첨부 올리는 중…');
    atts.forEach(function (p) {
      chain = chain.then(function () {
        return uploadAttachment(p.file).then(function (u) { uploaded.push(u); });
      });
    });
    chain.then(function () {
      var lines = uploaded.map(function (u) {
        return '[첨부] ' + u.path + ' | ' + u.name + ' | ' + u.mime + ' | ' + u.size;
      });
      var body = (t || '첨부한 거 봐줘') + (lines.length ? '\n\n' + lines.join('\n') : '');
      var optimistic = {
        id: 'tmp' + Date.now(), mine: true, ai: false, notice: false, name: '사장님',
        text: body, at: new Date().toISOString()
      };
      if (S.room && S.room.number === roomNumber) {
        S.room.comments.push(optimistic);
        S.justSent = true;
        renderMessages();
      }
      return gh('/repos/' + REPO + '/issues/' + roomNumber + '/comments', { method: 'POST', body: { body: body } });
    }).then(function () {
      S.sending = false;
      $('btnSend').disabled = false;
      S.lastSendAt = Date.now();
      atts.forEach(function (p) { URL.revokeObjectURL(p.url); });
      S.pendingAtts = S.pendingAtts.filter(function (p) { return atts.indexOf(p) < 0; });
      renderAttachPreview();
      refreshRoom();
    }).catch(function (e) {
      S.sending = false;
      $('btnSend').disabled = false;
      input.value = prev;
      if (atts.length && (e && (e.status === 403 || e.status === 404))) {
        toast('첨부를 올리지 못했어요. 토큰에 Contents: Read and write 권한이 있는지 설정에서 확인해 주세요');
      } else {
        toast('보내지 못했어요. 잠시 뒤 다시 보내 주세요.');
      }
      refreshRoom();
    });
  }

  /* ── @ 멘션 ───────────────────────────────────────────── */
  var mentionIdx = 0, mentionQuery = null;
  function mentionCandidates(q) {
    var list = MEMBERS.map(function (m) { return { name: m.name, emoji: m.emoji, role: m.role }; });
    list.push({ name: '모두', emoji: '📣', role: '직원 세 명 모두' });
    var qq = String(q || '').replace(/^@/, '');
    if (!qq) return list;
    return list.filter(function (x) { return x.name.indexOf(qq) === 0 || x.name.toLowerCase().indexOf(qq.toLowerCase()) === 0; });
  }
  function updateMention() {
    var input = $('msgInput');
    var pos = input.selectionStart;
    var before = input.value.slice(0, pos);
    var m = before.match(/(^|\s)@([^\s@]{0,8})$/);
    if (!m) { hideMention(); return; }
    var cands = mentionCandidates(m[2]);
    if (!cands.length) { hideMention(); return; }
    hideSlash();
    mentionQuery = m[2];
    mentionIdx = 0;
    var pop = $('mentionPop');
    pop.innerHTML = cands.map(function (c, i) {
      return '<button type="button" data-mi="' + i + '" data-mn="' + esc(c.name) + '" class="' + (i === 0 ? 'on' : '') + '">' +
        '<span class="m-av">' + c.emoji + '</span><b>@' + esc(c.name) + '</b><small>' + esc(c.role) + '</small></button>';
    }).join('');
    pop.hidden = false;
    Array.prototype.forEach.call(pop.querySelectorAll('button'), function (b) {
      b.onmousedown = function (e) { e.preventDefault(); insertMention(b.dataset.mn); };
      b.onclick = function (e) { e.preventDefault(); insertMention(b.dataset.mn); };
    });
  }
  function hideMention() { $('mentionPop').hidden = true; mentionQuery = null; }
  function insertMention(name) {
    var input = $('msgInput');
    var pos = input.selectionStart;
    var before = input.value.slice(0, pos).replace(/@([^\s@]{0,8})$/, '@' + name + ' ');
    var after = input.value.slice(pos);
    input.value = before + after;
    input.selectionStart = input.selectionEnd = before.length;
    input.focus();
    hideMention();
    autoGrow();
  }
  function autoGrow() {
    var t = $('msgInput');
    t.style.height = 'auto';
    t.style.height = Math.min(132, t.scrollHeight) + 'px';
  }

  /* ── / 명령어 (방별 슬래시 명령) ──────────────────────── */
  var SLASH = [
    { cmd: '/제목', room: '동화', icon: '📖',
      desc: '다음 동화 제목 후보 3개 + 썸네일 문구 2개(8자 이내) + 제미나이 원작·저작권 확인' },
    { cmd: '/블로그', room: '랭킹킹', icon: '🛒',
      desc: '이번 주 가격 내린 상품 TOP 10 네이버 블로그 초안 (item/ 링크 포함)' }
  ];
  function slashFor(title) {
    var t = String(title || '');
    return SLASH.filter(function (c) { return t.indexOf(c.room) >= 0; });
  }
  var slashIdx = 0;
  function updateSlash() {
    var pop = $('slashPop'), input = $('msgInput');
    if (!pop || !input) return;
    var pos = input.selectionStart;
    if (pos == null) pos = input.value.length;
    var m = input.value.slice(0, pos).match(/(^|\s)\/([^\s\/]{0,12})$/);
    if (!m) { hideSlash(); return; }
    var q = String(m[2] || '').toLowerCase();
    var list = slashFor(S.room && S.room.title);
    slashIdx = 0;
    hideMention();
    if (!list.length) {
      /* 이 방에 쓸 수 있는 명령어가 없을 때의 안내 */
      pop.innerHTML = '<div class="sp-head">이 방에는 전용 명령어가 없어요</div>' +
        '<div class="sp-empty">' + SLASH.map(function (c) {
          return '<b>' + esc(c.cmd) + '</b> — ' + esc(c.room) + '방';
        }).join('<br>') + '</div>';
      pop.dataset.n = '0';
      pop.hidden = false;
      return;
    }
    var shown = q ? list.filter(function (c) { return c.cmd.slice(1).toLowerCase().indexOf(q) === 0; }) : list.slice();
    var head = '이 방에서 쓸 수 있는 명령어';
    if (!shown.length) { shown = list.slice(); head = '“/' + esc(q) + '” 대신 이 명령어를 써요'; }
    pop.innerHTML = '<div class="sp-head">' + head + '</div>' + shown.map(function (c, i) {
      return '<button type="button" data-cmd="' + esc(c.cmd) + '" class="' + (i === 0 ? 'on' : '') + '">' +
        '<span class="sp-ic">' + c.icon + '</span>' +
        '<span class="sp-tx"><b>' + esc(c.cmd) + '</b><small>' + esc(c.desc) + '</small></span></button>';
    }).join('');
    pop.dataset.n = String(shown.length);
    pop.hidden = false;
    Array.prototype.forEach.call(pop.querySelectorAll('button'), function (b) {
      b.onmousedown = function (e) { e.preventDefault(); insertSlash(b.dataset.cmd); };
      b.onclick = function (e) { e.preventDefault(); insertSlash(b.dataset.cmd); };
    });
  }
  function hideSlash() { var p = $('slashPop'); if (p) p.hidden = true; }
  function insertSlash(cmd) {
    var input = $('msgInput');
    if (!input) return;
    var pos = input.selectionStart;
    if (pos == null) pos = input.value.length;
    var before = input.value.slice(0, pos).replace(/(^|\s)\/[^\s\/]{0,12}$/, function (all, sp) { return sp + cmd; });
    input.value = before + input.value.slice(pos);
    input.selectionStart = input.selectionEnd = before.length;
    input.focus();
    hideSlash();
    autoGrow();
  }

  /* ── 상태 읽기 (휴가·제미나이 로그인) ─────────────────────────────────── */
  function loadStatus() {
    if (!S.token) return Promise.resolve();
    return gh('/repos/' + REPO + '/contents/status.json').then(function (j) {
      if (!j || !j.content) { S.status = null; return; }
      var bin = atob(String(j.content).replace(/\n/g, ''));
      var bytes = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      var text = new TextDecoder('utf-8').decode(bytes);
      S.status = JSON.parse(text);
    }).catch(function () { S.status = null; });
  }

  /* ── 폴링 ─────────────────────────────────────────────── */
  var pollTimer = null, lastStatusAt = 0;
  function tick() {
    if (document.hidden) return;
    if (S.tab === 'work') {
      /* 업무 탭을 보고 있을 때만 8초마다 tasks.json을 다시 읽는다(다른 기기 변경 반영). */
      if (S.token && !S.tasksLoading && !S.tasksSaving) loadTasks(true);
      return;
    }
    if (S.tab !== 'chat' && S.tab !== 'members') return;
    if (!S.token) return;
    if (S.tab === 'chat' && S.room) {
      refreshRoom();
      if (Date.now() - S.lastListAt > 24000) { S.lastListAt = Date.now(); refreshRooms(); }
    } else {
      S.lastListAt = Date.now();
      refreshRooms();
    }
    if (Date.now() - lastStatusAt > 15000) {
      lastStatusAt = Date.now();
      loadStatus().then(function () { if (S.tab === 'members') renderMembers(); if (S.room) renderRoomHead(); });
    }
  }
  function startPolling() {
    if (pollTimer) clearInterval(pollTimer);
    pollTimer = setInterval(tick, POLL_MS);
  }

  /* ── 이벤트 ───────────────────────────────────────────── */
  function bind() {
    Array.prototype.forEach.call(document.querySelectorAll('.tabbar button'), function (b) {
      b.onclick = function () {
        if (b.dataset.tab === 'chat') { if (S.room) { /* 방 유지 */ } }
        goTab(b.dataset.tab);
      };
    });
    $('themeBtn').onclick = cycleTheme;
    $('roomBack').onclick = closeRoom;
    $('msgs').addEventListener('scroll', function () {
      if (this.scrollTop < 80) loadOlder();
    });
    $('btnRoomReload').onclick = function () { refreshRoom(); toast('새로고침했어요'); };
    $('btnNewRoom').onclick = openNewRoom;
    $('newRoomOk').onclick = function () {
      createRoom($('newRoomName').value).then(function () { $('newRoomModal').hidden = true; }).catch(function () {});
    };
    Array.prototype.forEach.call(document.querySelectorAll('[data-close-modal]'), function (b) {
      b.onclick = function () { $(b.dataset.closeModal).hidden = true; };
    });
    $('newRoomModal').addEventListener('click', function (e) {
      if (e.target === $('newRoomModal')) $('newRoomModal').hidden = true;
    });
    $('newRoomName').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); $('newRoomOk').click(); }
    });

    var btnAttach = $('btnAttach'), fileInput = $('fileInput');
    if (btnAttach && fileInput) {
      btnAttach.onclick = function () { fileInput.click(); };
      fileInput.addEventListener('change', function () {
        addAttachments(fileInput.files);
        fileInput.value = '';
      });
    }
    var form = $('composer');
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      sendMessage($('msgInput').value);
    });
    var input = $('msgInput');
    input.addEventListener('input', function () { autoGrow(); updateMention(); updateSlash(); });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
        e.preventDefault();
        if (!$('slashPop').hidden && $('slashPop').dataset.n !== '0') {
          var sc = $('slashPop').querySelector('button.on') || $('slashPop').querySelector('button');
          if (sc) { insertSlash(sc.dataset.cmd); return; }
        }
        if (!$('mentionPop').hidden) { var on = $('mentionPop').querySelector('button.on'); if (on) { insertMention(on.dataset.mn); return; } }
        sendMessage(input.value);
      }
      if (e.key === 'Escape') { hideMention(); hideSlash(); }
      if (e.key === 'ArrowDown' && !$('slashPop').hidden && $('slashPop').dataset.n !== '0') {
        e.preventDefault();
        var sl = $('slashPop').querySelectorAll('button');
        if (sl.length) { slashIdx = (slashIdx + 1) % sl.length; Array.prototype.forEach.call(sl, function (x, i) { x.classList.toggle('on', i === slashIdx); }); }
      }
      if (e.key === 'ArrowUp' && !$('slashPop').hidden && $('slashPop').dataset.n !== '0') {
        e.preventDefault();
        var su = $('slashPop').querySelectorAll('button');
        if (su.length) { slashIdx = (slashIdx - 1 + su.length) % su.length; Array.prototype.forEach.call(su, function (x, i) { x.classList.toggle('on', i === slashIdx); }); }
      }
      if (e.key === 'ArrowDown' && !$('mentionPop').hidden) {
        e.preventDefault();
        var items = $('mentionPop').querySelectorAll('button');
        if (items.length) { mentionIdx = (mentionIdx + 1) % items.length; items.forEach(function (x, i) { x.classList.toggle('on', i === mentionIdx); }); }
      }
      if (e.key === 'ArrowUp' && !$('mentionPop').hidden) {
        e.preventDefault();
        var it = $('mentionPop').querySelectorAll('button');
        if (it.length) { mentionIdx = (mentionIdx - 1 + it.length) % it.length; it.forEach(function (x, i) { x.classList.toggle('on', i === mentionIdx); }); }
      }
    });
    input.addEventListener('blur', function () { setTimeout(function () { hideMention(); hideSlash(); }, 120); });

    $('btnOrganize').onclick = function () {
      if (!S.room) return;
      sendMessage('정리해줘');
    };
    $('btnWorkAdd').onclick = function () {
      var t = prompt('업무 제목을 적어 주세요');
      if (!t || !t.trim()) return;
      addManualTask(t);
    };
    var wr = $('btnWorkReload');
    if (wr) wr.onclick = function () { loadTasks(true).then(function () { toast('업무 보드를 새로고침했어요'); }); };
    $('btnDefaultRooms').onclick = createDefaultRooms;
    $('btnClearRead').onclick = function () {
      S.rooms.forEach(function (r) { S.seen[r.number] = r.comments || 0; });
      lsjset('aico40_seen', S.seen);
      updateChatBadge();
      renderRooms();
      toast('안 읽음 표시를 지웠어요');
    };
    document.addEventListener('click', function (e) {
      var af = e.target.closest ? e.target.closest('.att-file[data-att-path]') : null;
      if (af) { downloadAttachment(af.dataset.attPath, af.dataset.attMime, af.dataset.attName); return; }
      var b = e.target.closest ? e.target.closest('[data-copy-block]') : null;
      if (b) { e.stopPropagation(); copyText(b.dataset.copyBlock); }
    });
    document.addEventListener('visibilitychange', function () { if (!document.hidden) tick(); });
    window.addEventListener('online', function () { tick(); });
  }

  /* ── 시작 ─────────────────────────────────────────────── */
  function start() {
    bind();
    renderWork(true);
    renderMembers();
    renderSettings();
    if (S.token) {
      loadStatus();
      refreshRooms();
      loadTasks(false);
    } else {
      renderRooms();
    }
    startPolling();
    setInterval(tickUsage, 30000);
    // 주소에 방 번호가 있으면 바로 열기 (#room=12)
    var m = (location.hash || '').match(/room=(\d+)/);
    if (m) {
      var n = Number(m[1]);
      var wait = setInterval(function () {
        if (S.rooms.length) { clearInterval(wait); openRoom(n); }
      }, 300);
      setTimeout(function () { clearInterval(wait); }, 8000);
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();

  /* 화면 점검용 작은 창구 (앱 동작에는 영향 없음) */
  window.__aico = {
    S: S, md: md, parseNotice: parseNotice, parseTask: parseTask,
    renderMessages: renderMessages, renderNotice: renderNotice, renderRooms: renderRooms,
    renderWork: renderWork, renderMembers: renderMembers, renderSettings: renderSettings, goTab: goTab,
    slashFor: slashFor, updateSlash: updateSlash, splitAttachments: splitAttachments, attHtml: attHtml, messageHtml: messageHtml,
    parseTasksDoc: parseTasksDoc, normalizeTasksDoc: normalizeTasksDoc, normalizeTask: normalizeTask,
    nextTaskId: nextTaskId, taskFromNotice: taskFromNotice, taskFromLocal: taskFromLocal,
    migrateLocalTodos: migrateLocalTodos, commitTasks: commitTasks, loadTasks: loadTasks,
    setTaskStatus: setTaskStatus, addTasksFromNotice: addTasksFromNotice, addManualTask: addManualTask,
    postRetry: postRetry, findTask: findTask, taskCardHtml: taskCardHtml, normAssignee: normAssignee, normStatus: normStatus
  };

  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js?v=60').catch(function () {}); });
  }
})();
