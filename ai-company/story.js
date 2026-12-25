/* =========================================================================
   AI 회사 — 📖 동화 만들기 (story.js)
   · 버튼 하나로 전래동화 한 편(또는 두 편)을 만든다. API 키 없이,
     내 PC 연결기(aico-bridge)에 로그인해 둔 Gemini CLI를 부르고,
     안 되면 Claude Code → Codex 순서로 넘어간다.
   · 요청문은 설정의 [동화 요청문 틀]을 그대로 쓰고 {제목}과 {이미 만든 편}만 바꾼다.
   · 자동 검사(8문단 = 읽기 전 생각 + 이야기 6 + 읽은 후 생각 · 공백 포함 1,800~2,100자 · 대본에 제목/장면 번호/괄호/이모지 없음 ·
     thumb.txt 정확히 2줄)에 떨어지면 딱 한 번만 다시 쓴다.
   · 통과하면 볼트 폴더(동화/YYYY-MM-DD_제목/)와 영상 폴더에 파일 4개를 저장한다.
     저장은 연결기가 PC에서 한다. 이 파일은 app.js와 따로 돈다.
   · 누구에게 전달할지는 사장님이 정한다(자동 전달 없음).
   ========================================================================= */
(function () {
  'use strict';

  var KEY = 'aico_story_v1', HIST = 'aico_story_hist_v1';
  var NEED_VER = '1.2.0';
  var TOOLS = { gemini: 'Gemini CLI', claude: 'Claude Code', codex: 'Codex' };
  var FILES = ['script.txt', 'thumb.txt', 'image_prompts.md', 'youtube.txt'];

  /* 사장님의 [동화 요청문 틀] 그대로. {제목}과 {이미 만든 편}만 바뀐다. */
  var DEFAULT_TEMPLATE = [
    '유튜브에 매일 올리는 5분짜리 한국 전래동화 낭독 영상을 만들고 있어. 이번 편의 이야기와 그림 준비를 맡아 줘.',
    '',
    '[이야기]',
    '- 동화: {제목}',
    '- 제목이 비어 있으면 아래 이미 만든 편은 빼고, 아이들이 좋아할 만한 한국 전래동화 하나를 골라.',
    '  이미 만든 편: {이미 만든 편}',
    '- 듣는 사람: 4~9살 아이와 부모. 무섭거나 잔인한 장면은 순하게 바꾸고, 피나 죽음을 자세히 그리지 마.',
    '- 말투: 할머니가 들려주듯 "~했습니다", "~했지요". 의성어·의태어를 넉넉히. 짧은 문장 위주.',
    '- 1문단은 [읽기 전 생각]: 이야기를 시작하기 전에 듣는 아이에게 말을 거는 문단. 이 동화와 이어지는 생활 속 질문 하나(예: "누가 나를 도와준 적 있나요?")를 던지고, 무엇을 생각하며 들으면 좋을지 알려 줘. 줄거리나 결말은 말하지 마.',
    '- 2~7문단은 이야기. 2문단은 이야기 속 가장 궁금한 순간을 먼저 살짝 보여 주는 한두 문장으로 시작해.',
    '- 8문단은 [읽은 후 생각]: 1문단의 질문으로 돌아가 이야기에서 무엇을 알게 됐는지 짚고, 아이와 부모가 함께 이야기 나눌 질문 하나와 교훈 한 줄을 넣은 뒤 "재미있게 보셨다면 구독과 좋아요 부탁드려요. 다음 옛이야기에서 또 만나요."로 끝내.',
    '- 1문단과 8문단은 원작에 없는 우리 채널만의 말이야. 매 편 새롭게 쓰고, 다른 편과 같은 문장을 되풀이하지 마.',
    '',
    '[형식]',
    '- 정확히 8문단(읽기 전 생각 1 + 이야기 6 + 읽은 후 생각 1). 문단 하나 = 그림 한 장. 문단 사이는 빈 줄 하나.',
    '- 전체 공백 포함 1,800~2,100자. 이야기 문단은 230~280자, 생각 문단은 150~250자.',
    '- 대본에는 제목, 장면 번호, 괄호 설명, 이모지, 따옴표 외 특수문자 없이 소리 내어 읽을 글만.',
    '- 대사는 큰따옴표. 숫자는 한글로.',
    '',
    '[돌려 줄 것: 순서대로, 각각 코드 블록 하나씩]',
    '1. script.txt : 대본 8문단',
    '2. 등장인물 고정 설명 (영어): 주요 인물의 생김새, 옷 색, 나이를 한 줄씩',
    '3. 그림 요청문 8개 (영어): 문단마다 하나(1·8문단은 이야기 주인공이 아이에게 말을 거는 듯한 따뜻한 장면), 맨 앞에 2번 설명. 스타일은 모두 "warm Korean folk-tale picture book illustration, soft watercolor and gouache, gentle colors, cute rounded characters, 16:9 wide composition, no text, no letters, no watermark". 화면 아래 1/4에는 자막이 들어가니 얼굴이나 중요한 것을 두지 마.',
    '4. thumb.txt : 2줄. 1줄 = 썸네일 큰 글자(10자 이내), 2줄 = "전래동화"',
    '5. 유튜브 제목(검색어 먼저, 40자 이내), 설명 3줄, 태그 10개'
  ].join('\n');

  var FORMAT = [
    '[출력 형식]',
    '아래 다섯 칸을 이 순서대로 쓴다. 칸 이름 줄(=== ... ===)은 그대로 쓰고 그 아래에 내용을 쓴다. 다른 말은 쓰지 않는다.',
    '===제목===',
    '동화 제목 한 줄',
    '===script.txt===',
    '대본 8문단(읽기 전 생각 · 이야기 6 · 읽은 후 생각). 문단 사이에 빈 줄 하나. 공백 포함 1,800~2,100자. 제목, 장면 번호, 괄호, 이모지 금지.',
    '===thumb.txt===',
    '썸네일 문구 정확히 2줄',
    '===image_prompts.md===',
    '문단별 그림 프롬프트',
    '===youtube.txt===',
    '유튜브 제목, 설명, 태그'
  ].join('\n');

  var FIRST_MADE = ['팥죽 할멈과 호랑이', '은혜 갚은 까치', '해와 달이 된 오누이', '심청전', '선녀와 나무꾼', '우렁각시', '구렁덩덩 신선비',
    '콩쥐팥쥐', '별주부전', '흥부와 놀부', '견우와 직녀', '반쪽이'];

  /* ── 저장소 ─────────────────────────────────────────── */
  function load(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  var C = Object.assign({
    bridge: 'http://127.0.0.1:8787', token: '',
    order: ['gemini', 'claude', 'codex'],
    template: DEFAULT_TEMPLATE, format: false,
    made: FIRST_MADE.slice(),
    vaultDir: '', vaultSub: '동화', videoDir: '', pattern: '{월}월{일}일/{번호}_{제목}'
  }, load(KEY, {}));
  if (String(C.template || '').indexOf('읽기 전 생각') < 0) {   // 2026-12-23: 앞뒤 생각 문단이 들어간 새 틀로 바꾼다
    C.templateBefore = C.template; C.template = DEFAULT_TEMPLATE; save(KEY, C);
  }
  function saveConf() { save(KEY, C); }
  var hist = load(HIST, []); if (!Array.isArray(hist)) hist = [];
  function saveHist() { hist = hist.slice(0, 20); save(HIST, hist); }

  /* 연결기 --open 이 넘겨 준 주소·토큰(# 뒤)을 받아 둔다 */
  (function pairFromHash() {
    var h = location.hash || '';
    var t = h.match(/[#&]pair=([^&]+)/), b = h.match(/[#&]bridge=([^&]+)/);
    if (!t) return;
    C.token = decodeURIComponent(t[1]);
    if (b) C.bridge = decodeURIComponent(b[1]);
    saveConf();
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
  })();

  /* ── 작은 도구 ──────────────────────────────────────── */
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function today() { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function toast(msg) {
    var w = $('toastWrap'); if (!w) return;
    var el = document.createElement('div'); el.className = 'toast'; el.textContent = msg; w.appendChild(el);
    setTimeout(function () { el.remove(); }, 2200);
  }
  function copy(t) {
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(function () { toast('복사했어요'); }, function () { toast('복사하지 못했어요'); });
  }
  function download(name, text) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
    a.download = name; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  function verLess(a, b) {
    var x = String(a || '0').split('.').map(Number), y = String(b).split('.').map(Number);
    for (var i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) < (y[i] || 0); }
    return false;
  }
  function madeList() { return (C.made || []).map(function (s) { return String(s).trim(); }).filter(Boolean); }
  function norm(s) { return String(s || '').replace(/\s+/g, '').toLowerCase(); }

  /* ── 연결기 ─────────────────────────────────────────── */
  var B = { state: 'unknown', version: '', tools: {}, error: '' };
  function call(path, opts, ms) {
    var ctl = new AbortController();
    var t = setTimeout(function () { ctl.abort(); }, ms || 8000);
    var base = String(C.bridge || '').replace(/\/+$/, '');
    return fetch(base + path, Object.assign({ signal: ctl.signal, headers: { authorization: 'Bearer ' + C.token, 'content-type': 'application/json' } }, opts || {}))
      .then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (j) {
          if (!res.ok) { var e = new Error(j.error || ('연결기 오류 ' + res.status)); e.status = res.status; throw e; }
          return j;
        });
      }, function (e) {
        var err = new Error(e && e.name === 'AbortError' ? '연결기가 제때 답하지 않았어요.' : '연결기에 닿지 않아요. PC에서 연결기가 켜져 있는지 확인해 주세요.');
        err.offline = true; throw err;
      })
      .then(function (j) { clearTimeout(t); return j; }, function (e) { clearTimeout(t); throw e; });
  }
  function checkBridge(refresh) {
    if (!C.token) { B = { state: 'off', version: '', tools: {}, error: '아직 연결기와 짝을 맞추지 않았어요.' }; renderBridge(); return Promise.resolve(B); }
    B.state = 'checking'; renderBridge();
    return call('/health' + (refresh ? '?refresh=1' : ''), null, refresh ? 30000 : 8000).then(function (j) {
      B = { state: 'on', version: j.version || '', tools: j.tools || {}, error: '' };
    }, function (e) {
      B = { state: 'off', version: '', tools: {}, error: e.message };
    }).then(function () { renderBridge(); return B; });
  }
  function usableTools() {
    return (C.order || []).filter(function (k) { return TOOLS[k] && B.tools[k]; });
  }

  /* ── 요청문 · 해석 · 검사 ───────────────────────────── */
  function buildPrompt(title, made) {
    var m = made.join(', ') || '없음';
    var p = String(C.template || '').split('{제목}').join(title || '').split('{이미 만든 편}').join(m).split('{이미_만든_편}').join(m);
    return C.format ? p + '\n\n' + FORMAT : p;
  }
  function unfence(s) { return String(s || '').replace(/^\s*```[\w.-]*\s*\n/, '').replace(/\n\s*```\s*$/, '').trim(); }
  function keyOf(name) {
    var n = String(name || '').toLowerCase();
    if (/script|대본|본문/.test(n)) return 'script.txt';
    if (/thumb|썸네일/.test(n)) return 'thumb.txt';
    if (/image|이미지|그림/.test(n)) return 'image_prompts.md';
    if (/youtube|유튜브/.test(n)) return 'youtube.txt';
    if (/제목|title/.test(n)) return 'title';
    return '';
  }
  /* 요청문 틀의 [돌려 줄 것] 순서: 1 script.txt · 2 등장인물(영) · 3 그림 요청문 8개(영) · 4 thumb.txt · 5 유튜브 */
  function blockKey(label) {
    var n = String(label || '').toLowerCase();
    if (/script|대본/.test(n)) return 'script.txt';
    if (/thumb|썸네일/.test(n)) return 'thumb.txt';
    if (/등장인물|인물|character/.test(n)) return 'chars';
    if (/그림|이미지|image|prompt/.test(n)) return 'images';
    if (/youtube|유튜브/.test(n)) return 'youtube.txt';
    return '';
  }
  function parseBlocks(text) {
    var re = /```[^\n]*\n([\s\S]*?)```/g, m, last = 0, blocks = [];
    while ((m = re.exec(text))) {
      var before = text.slice(last, m.index).split('\n').map(function (x) { return x.trim(); }).filter(Boolean);
      blocks.push({ label: before.slice(-2).join(' '), body: m[1].trim() });
      last = re.lastIndex;
    }
    if (blocks.length < 4) return null;
    var by = {};
    blocks.forEach(function (b) {
      var k = blockKey(b.label);
      if (!k) { var head = b.body.split('\n')[0]; if (/^(script|thumb)\.txt\s*[:：]?\s*$/i.test(head)) k = blockKey(head); }
      if (k && !by[k]) by[k] = b.body;
    });
    var pos = blocks.length >= 5 ? { 'script.txt': 0, chars: 1, images: 2, 'thumb.txt': 3, 'youtube.txt': 4 } : { 'script.txt': 0, images: 1, 'thumb.txt': 2, 'youtube.txt': 3 };
    if (!(by['script.txt'] && by['thumb.txt'])) { by = {}; Object.keys(pos).forEach(function (k) { by[k] = blocks[pos[k]].body; }); }
    var strip = function (t) { return String(t || '').replace(/^\s*(script|thumb)\.txt\s*[:：]?\s*\n/i, '').trim(); };
    var out = { 'script.txt': strip(by['script.txt']), 'thumb.txt': strip(by['thumb.txt']), 'youtube.txt': by['youtube.txt'] || '' };
    var img = [];
    if (by.chars) img.push('## 등장인물 고정 설명\n\n' + by.chars.trim());
    if (by.images) img.push('## 그림 요청문 (문단 1~6)\n\n' + by.images.trim());
    out['image_prompts.md'] = img.join('\n\n');
    return out;
  }
  function parse(raw) {
    var text = String(raw || '').replace(/\r\n?/g, '\n');
    if (!/^[ \t]*={2,}.+={2,}[ \t]*$/m.test(text)) { var pb = parseBlocks(text); if (pb) return pb; }
    var out = {}, re = /^[ \t]*(?:={2,}[ \t]*(.+?)[ \t]*={2,}|#{1,4}[ \t]+(.+?))[ \t]*$/gm, m, marks = [];
    while ((m = re.exec(text))) { var k = keyOf(m[1] || m[2]); if (k) marks.push({ k: k, at: m.index, end: re.lastIndex, strong: !!m[1] }); }
    if (marks.some(function (x) { return x.strong; })) marks = marks.filter(function (x) { return x.strong; });
    marks.forEach(function (x, i) {
      var body = unfence(text.slice(x.end, i + 1 < marks.length ? marks[i + 1].at : text.length));
      if (body && !out[x.k]) out[x.k] = body;
    });
    if (out.title) out.title = out.title.split('\n')[0].replace(/^[#\s「『"']+|[」』"'\s]+$/g, '').trim();
    return out;
  }
  function paragraphs(s) {
    var t = String(s || '').replace(/\r\n?/g, '\n').trim();
    var ps = t.split(/\n[ \t]*\n/).map(function (x) { return x.trim(); }).filter(Boolean);
    if (ps.length === 1) { var lines = t.split('\n').map(function (x) { return x.trim(); }).filter(Boolean); if (lines.length > 1) ps = lines; }
    return ps;
  }
  var EMOJI = /\p{Extended_Pictographic}/u;
  var BRACKETS = /[()\[\]{}<>（）［］｛｝【】「」『』〈〉《》]/;
  var SCENE = /^\s*(?:\d+\s*[.)．:]|\d+\s*(?:장면|번째)|장면\s*\d+|씬\s*\d+|scene\s*\d+|s\d+\b|#\s*\d+|제?\s*\d+\s*문단)/i;
  function check(files, title) {
    var res = [], s = files['script.txt'] || '', th = files['thumb.txt'];
    FILES.forEach(function (f) { if (!files[f]) res.push({ ok: false, label: f + ' 없음' }); });
    var ps = paragraphs(s);
    res.push({ ok: ps.length === 8, label: '문단 ' + ps.length + '개', need: '8문단(읽기 전 생각 + 이야기 6 + 읽은 후 생각)' });
    var n = ps.join('').length;
    res.push({ ok: n >= 1800 && n <= 2100, label: '공백 포함 ' + n.toLocaleString() + '자', need: '1,800~2,100자' });
    var first = (ps[0] || '').split('\n')[0];
    var hasTitle = /^\s*#/.test(first) || /^\s*제목\s*[:：]/.test(first) || (title && norm(first) === norm(title)) || (title && norm(first).indexOf(norm(title)) === 0 && first.length <= title.length + 6);
    res.push({ ok: !hasTitle, label: hasTitle ? '대본 첫 줄에 제목' : '제목 없음' });
    var sc = s.split('\n').some(function (l) { return SCENE.test(l); });
    res.push({ ok: !sc, label: sc ? '장면 번호 있음' : '장면 번호 없음' });
    var br = s.match(BRACKETS);
    res.push({ ok: !br, label: br ? '괄호 있음 ' + br[0] : '괄호 없음' });
    var em = s.match(EMOJI);
    res.push({ ok: !em, label: em ? '이모지 있음 ' + em[0] : '이모지 없음' });
    var tl = th == null ? [] : String(th).replace(/\r\n?/g, '\n').trim().split('\n');
    var thOk = tl.length === 2 && tl.every(function (l) { return l.trim(); });
    res.push({ ok: thOk, label: 'thumb.txt ' + tl.length + '줄', need: '정확히 2줄' });
    return { ok: res.every(function (r) { return r.ok; }), items: res };
  }
  function fixNote(c) {
    return '\n\n[고칠 점]\n직전 답이 아래 검사를 통과하지 못했다. 같은 동화로, 형식을 지켜 전부 다시 써라.\n' +
      c.items.filter(function (r) { return !r.ok; }).map(function (r) { return '- ' + r.label + (r.need ? ' → ' + r.need : ''); }).join('\n');
  }
  function cleanFiles(files) {
    var o = {};
    FILES.forEach(function (f) { if (files[f] != null) o[f] = String(files[f]).replace(/\r\n?/g, '\n').trim() + '\n'; });
    if (o['thumb.txt']) o['thumb.txt'] = o['thumb.txt'].split('\n').map(function (l) { return l.trim(); }).filter(Boolean).join('\n') + '\n';
    return o;
  }
  function fill(pattern, title) {
    var t = String(title || '제목없음').replace(/[\\/:*?"<>|\u0000-\u001f]/g, '').replace(/\s+/g, ' ').trim() || '제목없음';
    var d = new Date();
    return String(pattern).split('{날짜}').join(today()).split('{월}').join(String(d.getMonth() + 1)).split('{일}').join(String(d.getDate()))
      .split('{제목}').join(t).replace(/\\/g, '/').split('/').map(function (x) { return x.trim(); }).filter(Boolean).join('/');
  }
  function folderName(title) { return fill('{날짜}_{제목}', title); }   // 볼트: 동화/YYYY-MM-DD_제목
  function videoName(title) { return fill(C.pattern || '{월}월{일}일/{번호}_{제목}', title); }

  /* ── 실행 ───────────────────────────────────────────── */
  var R = { busy: false, steps: [], current: null };
  function step(label) { var s = { label: label, st: 'run', at: Date.now() }; R.steps.push(s); renderRun(); return s; }
  function done(s, st, note) { s.st = st || 'ok'; s.note = note || ''; s.took = Date.now() - s.at; renderRun(); }

  function write(prompt, tools) {
    var i = 0, errs = [];
    function next() {
      if (i >= tools.length) return Promise.reject(new Error(errs.join(' / ') || '쓸 수 있는 AI가 없어요.'));
      var tool = tools[i++];
      var s = step(TOOLS[tool] + '로 쓰는 중');
      return call('/chat', { method: 'POST', body: JSON.stringify({ tool: tool, prompt: prompt, mode: 'raw' }) }, 6 * 60000).then(function (j) {
        done(s, 'ok', (j.text || '').length.toLocaleString() + '자 받음');
        return { tool: tool, text: j.text || '' };
      }, function (e) {
        done(s, 'bad', e.message);
        errs.push(TOOLS[tool] + ': ' + e.message);
        if (e.offline) throw e;
        if (i < tools.length) step(TOOLS[tools[i]] + '로 넘어가요').st = 'ok';
        return next();
      });
    }
    return next();
  }

  /* 제목을 비워 두면 먼저 AI에게 제목만 하나 받아, 그 제목으로 요청문 틀을 채운다(폴더 이름에 쓰려고) */
  function pickTitle(title, made, tools, head) {
    if (title) return Promise.resolve(title);
    var s = step(head + 'AI가 제목 고르기');
    done(s, 'ok');
    var ask = '아래 이미 만든 편은 빼고, 4~9살 아이와 부모가 좋아할 만한 한국 전래동화 하나를 골라 제목만 한 줄로 답해. 다른 말은 쓰지 마.\n이미 만든 편: ' + (made.join(', ') || '없음');
    return write(ask, tools).then(function (r) {
      var t = String(r.text || '').split('\n').map(function (x) { return x.trim(); }).filter(Boolean)[0] || '';
      t = t.replace(/^(제목|동화)\s*[:：]\s*/, '').replace(/^[#*\s「『"'“]+|[」』"'”*.\s]+$/g, '').slice(0, 40);
      if (!t) throw new Error('AI가 제목을 고르지 못했어요. 제목을 적고 다시 눌러 주세요.');
      if (made.some(function (m) { return norm(m) === norm(t); })) throw new Error('AI가 이미 만든 「' + t + '」을 골랐어요. 제목을 적고 다시 눌러 주세요.');
      step('고른 제목: ' + t).st = 'ok';
      return t;
    });
  }

  function makeOne(title, made, idx, total) {
    var head = total > 1 ? '[' + idx + '/' + total + '편] ' : '';
    var item = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), at: Date.now(), ask: title || '', title: title || '', status: 'run' };
    R.current = item;
    var tools = usableTools();
    var got, chk, prompt;
    return pickTitle(title, made, tools, head).then(function (t) {
      title = t; item.title = t;
      var s = step(head + '요청문 만들기 · ' + t);
      prompt = buildPrompt(t, made);
      done(s, 'ok', '{제목}·{이미 만든 편}만 바꿈');
      return write(prompt, tools);
    }).then(function (r) {
      got = r; item.tool = r.tool;
      var p = parse(r.text);
      var s2 = step('자동 검사');
      item.files = cleanFiles(p); chk = check(item.files, item.title);
      if (chk.ok) { done(s2, 'ok', '모두 통과'); return; }
      done(s2, 'bad', chk.items.filter(function (x) { return !x.ok; }).map(function (x) { return x.label; }).join(', '));
      var s3 = step('한 번만 다시 쓰기');
      done(s3, 'ok');
      var rest = tools.slice(tools.indexOf(r.tool));
      return write(prompt + fixNote(chk), rest).then(function (r2) {
        var p2 = parse(r2.text); item.tool = r2.tool;
        item.files = cleanFiles(p2); chk = check(item.files, item.title);
        var s4 = step('다시 검사');
        done(s4, chk.ok ? 'ok' : 'bad', chk.ok ? '모두 통과' : '그래도 못 맞췄어요. 저장하지 않았어요.');
      });
    }).then(function () {
      item.check = chk; item.raw = undefined;
      if (!chk.ok) { item.status = 'fail'; return item; }
      return saveItem(item).then(function () {
        if (item.title && !madeList().some(function (m) { return norm(m) === norm(item.title); })) { C.made = madeList().concat(item.title); saveConf(); }
        return item;
      });
    }).then(function (it) {
      hist.unshift(it); saveHist(); return it;
    }, function (e) {
      item.status = 'error'; item.error = e.message; hist.unshift(item); saveHist(); throw e;
    });
  }

  function targets(item) {
    var t = [], f = folderName(item.title);
    if (C.vaultDir) t.push({ dir: C.vaultDir, sub: (String(C.vaultSub || '').trim() ? String(C.vaultSub).trim().replace(/\\/g, '/') + '/' : '') + f, label: '볼트' });
    if (C.videoDir) t.push({ dir: C.videoDir, sub: videoName(item.title), label: '영상 폴더' });
    return t;
  }
  function saveItem(item) {
    var s = step('저장');
    var t = targets(item);
    if (!t.length) { item.status = 'unsaved'; done(s, 'bad', '설정에 저장 폴더가 없어요. 아래 결과에서 파일을 받을 수 있어요.'); return Promise.resolve(); }
    if (verLess(B.version, NEED_VER)) { item.status = 'unsaved'; done(s, 'bad', '연결기가 옛 버전이라 저장을 못 해요. 연결기를 다시 켜 주세요.'); return Promise.resolve(); }
    return call('/save', { method: 'POST', body: JSON.stringify({ targets: t.map(function (x) { return { dir: x.dir, sub: x.sub }; }), files: item.files }) }, 20000).then(function (j) {
      item.saved = (j.results || []).map(function (r, i) { return Object.assign({ label: t[i] && t[i].label }, r); });
      var bad = item.saved.filter(function (r) { return !r.ok; });
      item.status = bad.length ? (bad.length === item.saved.length ? 'unsaved' : 'partial') : 'saved';
      done(s, bad.length ? 'bad' : 'ok', item.saved.map(function (r) { return r.label + (r.ok ? ' ✓' : ' ✗ ' + r.error); }).join(' · '));
    }, function (e) { item.status = 'unsaved'; done(s, 'bad', e.message); });
  }

  function start(count) {
    if (R.busy) return;
    var raw = ($('storyTitle').value || '').trim();
    var titles = raw ? raw.split(/\s*[,，]\s*/).filter(Boolean) : [];
    var plan = []; for (var i = 0; i < count; i++) plan.push(titles[i] || '');
    R = { busy: true, steps: [], current: null, results: [] };
    renderButtons(); renderRun(); $('storyResult').innerHTML = '';
    var s0 = step('연결기 확인');
    checkBridge(false).then(function () {
      if (B.state !== 'on') { done(s0, 'bad', B.error); throw new Error('연결기가 꺼져 있어요.'); }
      var tools = usableTools();
      if (!tools.length) { done(s0, 'bad', 'PC에 로그인된 AI CLI가 없어요.'); throw new Error('AI CLI가 없어요.'); }
      done(s0, 'ok', '연결기 ' + B.version + ' · ' + tools.map(function (k) { return TOOLS[k]; }).join(' → '));
      var made = madeList();
      var chain = Promise.resolve();
      plan.forEach(function (t, k) {
        chain = chain.then(function () {
          return makeOne(t, made, k + 1, plan.length).then(function (it) {
            R.results.push(it); renderResult();
            if (it.title) made = made.concat(it.title);
          });
        });
      });
      return chain;
    }).catch(function (e) {
      if (!R.steps.some(function (x) { return x.st === 'bad'; })) step(e.message).st = 'bad';
      renderRun();
      if (B.state !== 'on') { $('storyBridgeBox').open = true; }
    }).then(function () {
      R.busy = false; renderButtons(); renderRun(); renderResult(); renderSettingsMade();
    });
  }

  /* ── 화면 ───────────────────────────────────────────── */
  function renderBridge() {
    var box = $('storyBridge'); if (!box) return;
    var dot = B.state === 'on' ? 'on' : B.state === 'checking' ? 'wait' : 'off';
    var tools = Object.keys(TOOLS).map(function (k) { return '<span class="chip' + (B.tools[k] ? ' ok' : '') + '">' + (B.tools[k] ? '✓ ' : '') + TOOLS[k] + '</span>'; }).join(' ');
    var txt = B.state === 'on' ? '연결기 켜짐 · ' + esc(B.version) : B.state === 'checking' ? '연결기 확인 중…' : '연결기 꺼짐';
    var old = B.state === 'on' && verLess(B.version, NEED_VER);
    box.innerHTML =
      '<div class="row between"><div class="row"><span class="st-dot ' + dot + '"></span><b>' + txt + '</b></div>' +
      '<button class="btn sm ghost" id="storyCheck">연결 확인</button></div>' +
      (B.state === 'on' ? '<div class="row" style="margin-top:8px">' + tools + '</div>' : '') +
      (old ? '<p class="small warn">연결기가 옛 버전(' + esc(B.version) + ')이에요. 저장하려면 아래 방법으로 연결기를 다시 켜 주세요. 새 버전을 자동으로 받아요.</p>' : '') +
      (B.state === 'off' ? '<p class="small muted" style="margin:8px 0 0">' + esc(B.error) + ' 아래 「연결기 켜는 법」을 열어 보세요.</p>' : '');
    $('storyCheck').onclick = function () { checkBridge(true); };
    if (B.state === 'off' && $('storyBridgeBox')) $('storyBridgeBox').open = true;
    renderButtons();
  }
  function renderButtons() {
    ['storyGo1', 'storyGo2'].forEach(function (id) { var b = $(id); if (b) b.disabled = R.busy; });
    var b1 = $('storyGo1'); if (b1) b1.textContent = R.busy ? '만드는 중…' : '📖 동화 만들기';
  }
  function fmtTook(ms) { return ms == null ? '' : ms < 1000 ? '' : Math.round(ms / 1000) + '초'; }
  function renderRun() {
    var box = $('storyRun'); if (!box) return;
    if (!R.steps.length) { box.hidden = true; return; }
    box.hidden = false;
    box.innerHTML = '<h3>진행</h3><ol class="steps">' + R.steps.map(function (s) {
      var ic = s.st === 'ok' ? '✓' : s.st === 'bad' ? '✗' : '✱';
      return '<li class="' + s.st + '"><span class="ic">' + ic + '</span><div><b>' + esc(s.label) + '</b>' +
        (s.took >= 1000 ? ' <small class="muted">' + fmtTook(s.took) + '</small>' : '') +
        (s.note ? '<div class="small muted">' + esc(s.note) + '</div>' : '') + '</div></li>';
    }).join('') + '</ol>';
  }
  var STATUS = { saved: '저장함', partial: '일부만 저장', unsaved: '저장 안 됨', fail: '검사 통과 못함', error: '오류', run: '만드는 중' };
  function cardHtml(it, i) {
    var chips = (it.check ? it.check.items : []).map(function (r) { return '<span class="chip ' + (r.ok ? 'ok' : 'bad') + '">' + (r.ok ? '✓ ' : '✗ ') + esc(r.label) + '</span>'; }).join(' ');
    var saved = (it.saved || []).map(function (r) { return '<li>' + (r.ok ? '💾 ' + esc(r.label) + ': <code>' + esc(r.path) + '</code>' : '✗ ' + esc(r.label) + ': ' + esc(r.error)) + '</li>'; }).join('');
    var files = it.files ? FILES.filter(function (f) { return it.files[f]; }) : [];
    return '<div class="card story-card" data-i="' + i + '">' +
      '<div class="row between"><h3>📖 ' + esc(it.title || it.ask || '제목 없음') + '</h3><span class="chip st-' + it.status + '">' + (STATUS[it.status] || '') + '</span></div>' +
      '<p class="small muted" style="margin:0 0 8px">' + esc(new Date(it.at).toLocaleString('ko-KR')) + (it.tool ? ' · ' + TOOLS[it.tool] : '') + '</p>' +
      (it.error ? '<p class="small warn">' + esc(it.error) + '</p>' : '') +
      (chips ? '<div class="row chips">' + chips + '</div>' : '') +
      (saved ? '<ul class="saved small">' + saved + '</ul>' : '') +
      (files.length ? '<div class="file-tabs">' + files.map(function (f, k) { return '<button class="btn sm' + (k ? '' : ' on') + '" data-f="' + f + '">' + f + '</button>'; }).join('') + '</div>' +
        '<pre class="file-view">' + esc(it.files[files[0]]) + '</pre>' +
        '<div class="row"><button class="btn sm" data-act="copy">복사</button><button class="btn sm ghost" data-act="dl">이 파일 받기</button>' +
        (it.status !== 'saved' ? '<button class="btn sm primary" data-act="save">' + (it.status === 'fail' ? '그래도 저장' : '다시 저장') + '</button>' : '') + '</div>' : '') +
      '</div>';
  }
  function bindCards(box, list) {
    Array.prototype.forEach.call(box.querySelectorAll('.story-card'), function (card) {
      var it = list[Number(card.dataset.i)]; if (!it || !it.files) return;
      var cur = FILES.filter(function (f) { return it.files[f]; })[0];
      Array.prototype.forEach.call(card.querySelectorAll('[data-f]'), function (b) {
        b.onclick = function () {
          cur = b.dataset.f; card.querySelector('.file-view').textContent = it.files[cur];
          Array.prototype.forEach.call(card.querySelectorAll('[data-f]'), function (x) { x.classList.toggle('on', x === b); });
        };
      });
      var c = card.querySelector('[data-act="copy"]'); if (c) c.onclick = function () { copy(it.files[cur]); };
      var d = card.querySelector('[data-act="dl"]'); if (d) d.onclick = function () { download(cur, it.files[cur]); };
      var s = card.querySelector('[data-act="save"]');
      if (s) s.onclick = function () {
        if (R.busy) return;
        R = { busy: true, steps: [], results: R.results || [] }; renderButtons();
        checkBridge(false).then(function () { return saveItem(it); }).then(function () {
          if (it.status === 'saved' && it.title && !madeList().some(function (m) { return norm(m) === norm(it.title); })) { C.made = madeList().concat(it.title); saveConf(); renderSettingsMade(); }
          saveHist(); R.busy = false; renderButtons(); renderResult();
        });
      };
    });
  }
  function renderResult() {
    var box = $('storyResult'); if (!box) return;
    var list = (R.results && R.results.length) ? R.results : [];
    box.innerHTML = list.map(cardHtml).join('');
    bindCards(box, list);
    renderHistory();
  }
  function renderHistory() {
    var box = $('storyHist'); if (!box) return;
    var shown = (R.results || []).map(function (x) { return x.id; });
    var list = hist.filter(function (h) { return shown.indexOf(h.id) < 0; });
    $('storyHistWrap').hidden = !list.length;
    $('storyHistCount').textContent = String(list.length);
    box.innerHTML = list.map(cardHtml).join('');
    bindCards(box, list);
  }
  function renderSettingsMade() { var t = $('storyMade'); if (t && document.activeElement !== t) t.value = madeList().join('\n'); }

  function mount() {
    var view = $('view-story'); if (!view) return;
    view.innerHTML =
      '<div class="story-top"><button class="back" id="storyClose" aria-label="동화방으로">‹</button><b>📖 동화 만들기</b></div>' +
      '<div class="page">' +
        '<p class="small muted" style="margin:0 0 12px">버튼 하나로 전래동화 한 편. 다 되면 알아서 저장해요.</p>' +
        '<div class="card" id="storyBridge"></div>' +
        '<details class="card adv story-help" id="storyBridgeBox"><summary>🔌 연결기 켜는 법 <span class="chev">▾</span></summary><div class="adv-body">' +
          '<p class="small" style="margin-top:0"><b>윈도우</b>: <a href="bridge/aico-connect.bat" download>aico-connect.bat</a>을 받아 더블클릭하세요. 검은 창이 뜨고 이 화면이 다시 열리면 연결된 거예요. 창은 켜 둔 채로 두세요.</p>' +
          '<p class="small"><b>맥</b>: 터미널에 붙여 넣기 <code class="copyable" id="storyMacCmd">curl -fsSL https://sw391011-png.github.io/ai-company/bridge/mac.sh | bash</code></p>' +
          '<p class="small muted">폰에서 쓰려면 PC에서 <code>tailscale serve --bg 8787</code>을 켜고, 나온 https 주소를 아래 주소 칸에 넣으세요.</p>' +
          '<label class="field" for="storyBridgeUrl">연결기 주소</label><input type="text" id="storyBridgeUrl" spellcheck="false">' +
          '<label class="field" for="storyToken" style="margin-top:10px">토큰 (연결기 창에 나와요)</label><input type="password" id="storyToken" spellcheck="false" autocomplete="off">' +
          '<div class="row" style="margin-top:10px"><button class="btn sm" id="storyBridgeSave">저장하고 연결 확인</button></div>' +
        '</div></details>' +
        '<div class="card">' +
          '<label class="field" for="storyTitle">동화 제목</label>' +
          '<input type="text" id="storyTitle" maxlength="80" placeholder="비워 두면 AI가 골라요 · 2편은 쉼표로 (예: 해님달님, 금도끼 은도끼)">' +
          '<div class="row story-go"><button class="btn primary" id="storyGo1">📖 동화 만들기</button><button class="btn" id="storyGo2">2편 한 번에</button></div>' +
        '</div>' +
        '<div class="card" id="storyRun" hidden></div>' +
        '<div id="storyResult"></div>' +
        '<details class="card done-box" id="storyHistWrap" hidden><summary>🗂️ 지난 동화 <b id="storyHistCount">0</b></summary><div id="storyHist"></div></details>' +
        '<details class="card adv" id="storySet"><summary>⚙️ 동화 설정 <span class="chev">▾</span></summary><div class="adv-body">' +
          '<label class="field" for="storyTpl">동화 요청문 틀</label>' +
          '<p class="small muted" style="margin:0 0 6px">사장님의 [동화 요청문 틀]이 그대로 들어 있어요. <code>{제목}</code>과 <code>{이미 만든 편}</code> 두 곳만 바뀌어요. 고칠 때도 이 두 자리는 남겨 두세요.</p>' +
          '<textarea id="storyTpl" rows="10" spellcheck="false"></textarea>' +
          '<div class="row" style="margin-top:6px"><button class="btn sm ghost" id="storyTplReset">처음 틀로 되돌리기</button></div>' +
          '<label class="row small" style="margin-top:10px"><input type="checkbox" id="storyFmt"> 요청문 뒤에 [출력 형식] 안내 붙이기 <span class="muted">(보통은 꺼 두세요. 틀의 [돌려 줄 것] 순서대로 코드 블록 5개를 나눠 담아요)</span></label>' +
          '<label class="field" for="storyMade" style="margin-top:12px">이미 만든 편 · 한 줄에 하나 · 다 만들면 자동으로 추가돼요</label>' +
          '<textarea id="storyMade" rows="6" spellcheck="false"></textarea>' +
          '<label class="field" for="storyVault" style="margin-top:12px">볼트 폴더 (PC 전체 경로)</label>' +
          '<input type="text" id="storyVault" spellcheck="false" placeholder="예) C:\\Users\\나\\Documents\\옵시디언">' +
          '<label class="field" for="storyVaultSub" style="margin-top:10px">볼트 안 하위 폴더</label>' +
          '<input type="text" id="storyVaultSub" spellcheck="false" placeholder="동화">' +
          '<label class="field" for="storyVideo" style="margin-top:10px">영상 폴더 (make_videos.py가 읽는 곳)</label>' +
          '<input type="text" id="storyVideo" spellcheck="false" placeholder="예) D:\\동화">' +
          '<label class="field" for="storyPattern" style="margin-top:10px">영상 폴더 안 이름 규칙 · <span class="muted">{월} {일} {날짜} {번호} {제목}</span></label>' +
          '<input type="text" id="storyPattern" spellcheck="false" placeholder="{월}월{일}일/{번호}_{제목}">' +
          '<p class="small muted" id="storyPathPreview"></p>' +
          '<label class="field" for="storyOrder" style="margin-top:10px">AI 순서</label>' +
          '<select id="storyOrder"><option value="gemini,claude,codex">Gemini → Claude Code → Codex</option><option value="gemini,codex,claude">Gemini → Codex → Claude Code</option><option value="claude,gemini,codex">Claude Code → Gemini → Codex</option><option value="codex,gemini,claude">Codex → Gemini → Claude Code</option></select>' +
          '<div class="row" style="margin-top:12px"><button class="btn sm primary" id="storySetSave">설정 저장</button></div>' +
        '</div></details>' +
      '</div>';

    $('storyClose').onclick = close;
    $('storyGo1').onclick = function () { start(1); };
    $('storyGo2').onclick = function () { start(2); };
    $('storyBridgeUrl').value = C.bridge; $('storyToken').value = C.token;
    $('storyBridgeSave').onclick = function () { C.bridge = $('storyBridgeUrl').value.trim() || 'http://127.0.0.1:8787'; C.token = $('storyToken').value.trim(); saveConf(); checkBridge(true); };
    $('storyMacCmd').onclick = function () { copy($('storyMacCmd').textContent); };
    fillSettings();
    ['storyVault', 'storyVaultSub', 'storyVideo', 'storyPattern'].forEach(function (id) { $(id).oninput = preview; });
    $('storyTplReset').onclick = function () { $('storyTpl').value = DEFAULT_TEMPLATE; };
    $('storySetSave').onclick = function () {
      C.template = $('storyTpl').value; C.format = $('storyFmt').checked;
      C.made = $('storyMade').value.split('\n').map(function (s) { return s.trim(); }).filter(Boolean);
      C.vaultDir = $('storyVault').value.trim(); C.vaultSub = $('storyVaultSub').value.trim();
      C.videoDir = $('storyVideo').value.trim(); C.pattern = $('storyPattern').value.trim() || '{월}월{일}일/{번호}_{제목}';
      C.order = $('storyOrder').value.split(',');
      saveConf(); toast('동화 설정을 저장했어요');
    };
    renderBridge(); renderHistory();
  }
  function open() { var v = $('view-story'); if (!v) return; v.hidden = false; if (!R.busy) checkBridge(false); }
  function close() { var v = $('view-story'); if (v) v.hidden = true; }
  function fillSettings() {
    $('storyTpl').value = C.template; $('storyFmt').checked = !!C.format;
    renderSettingsMade();
    $('storyVault').value = C.vaultDir; $('storyVaultSub').value = C.vaultSub; $('storyVideo').value = C.videoDir; $('storyPattern').value = C.pattern;
    $('storyOrder').value = (C.order || []).join(',');
    preview();
  }
  function preview() {
    var f = folderName('견우와 직녀'), vf = fill($('storyPattern').value.trim() || '{월}월{일}일/{번호}_{제목}', '견우와 직녀').split('{번호}').join('01');
    var v = $('storyVault').value.trim(), sub = $('storyVaultSub').value.trim(), vd = $('storyVideo').value.trim();
    var sl = /\\/.test(v + vd) ? '\\' : '/';
    var lines = [];
    if (v) lines.push('볼트: ' + v + sl + (sub ? sub + sl : '') + f + sl);
    if (vd) lines.push('영상: ' + vd + sl + vf.split('/').join(sl) + sl);
    $('storyPathPreview').textContent = lines.length ? '예시 → ' + lines.join('  ·  ') + '  (파일: ' + FILES.join(', ') + ')' : '폴더를 적지 않으면 저장 대신 결과 카드에서 파일을 받을 수 있어요.';
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();

  /* 점검용 창구 */
  window.__story = { parse: parse, check: check, buildPrompt: buildPrompt, paragraphs: paragraphs, folderName: folderName, conf: C, bridge: function () { return B; }, start: start, open: open, close: close };
})();
