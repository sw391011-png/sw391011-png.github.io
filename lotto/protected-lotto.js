/*!
 * protected-lotto.js — 🛡 보호 로또 모드 (오락용 시뮬레이션)
 *
 * ⚠ 이 모드는 번호 조합을 "남들이 덜 고를 법한" 모양으로 걸러 줄 뿐입니다.
 *   로또 6/45의 1등 확률은 어떤 조합이든 1/8,145,060으로 똑같으며,
 *   이 코드는 그 확률을 조금도 높이지 않습니다.
 *   실제 로또 구매·당첨과 무관한 오락용 시뮬레이션입니다.
 *
 * - 기존 추첨기(물리 추첨, 탭, 버튼, 저장소 키)는 전혀 건드리지 않습니다.
 * - 모든 id는 "plm-" 접두사를 써서 기존 요소와 겹치지 않습니다.
 * - IIFE 안에서만 동작하므로 전역 변수를 만들지 않습니다.
 */
(function () {
  'use strict';

  /* ---------- 설정 ---------- */
  var FIXED = [32, 44];          // 규칙 1: 항상 포함되는 고정수
  var PICKS = 4;                 // 고정수 외에 뽑는 개수 (총 6개)
  var LOW_MAX = 31;              // 규칙 2: 1~31 구간
  var LOW_LIMIT = 3;             //          한 게임에 최대 3개
  var HIGH_MIN_COUNT = 1;        // 규칙 3: 32~45 최소 1개
  var MAX_RUN = 2;               // 규칙 4: 연속번호는 2개까지만 (3개 이상 금지)
  var PREV_OVERLAP_LIMIT = 1;    // 규칙 5: 직전 회차와 겹침은 1개까지 (2개 이상 금지)
  var GAMES = 5;                 // 규칙 6: 세션당 5게임
  var PRICE = 1000;              //          게임당 1,000원 → 5,000원 고정
  var MAX_TRIES = 10000;         // 조합 1개당 최대 재시도 횟수
  var ROOT_ID = 'plm-panel';

  /* ---------- 난수 (가능하면 crypto 사용) ---------- */
  var cryptoObj = (typeof window !== 'undefined' && (window.crypto || window.msCrypto)) || null;
  function randInt(n) { // 0 이상 n 미만의 정수
    if (cryptoObj && cryptoObj.getRandomValues) {
      var buf = new Uint32Array(1);
      var limit = Math.floor(0x100000000 / n) * n; // 치우침 없는 범위
      do { cryptoObj.getRandomValues(buf); } while (buf[0] >= limit);
      return buf[0] % n;
    }
    return Math.floor(Math.random() * n);
  }

  /* Fisher–Yates 셔플 (원본을 바꾸지 않고 새 배열을 돌려줌) */
  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = randInt(i + 1);
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function range(from, to) { var r = []; for (var i = from; i <= to; i++) r.push(i); return r; }
  var POOL = range(1, 45);

  /* 1~45 셔플 후 고정수를 뺀 앞쪽 4개 + 고정수 = 6개 */
  function makeCandidate() {
    var shuffled = shuffle(POOL);
    var picks = [];
    for (var i = 0; i < shuffled.length && picks.length < PICKS; i++) {
      if (FIXED.indexOf(shuffled[i]) === -1) picks.push(shuffled[i]);
    }
    return FIXED.concat(picks).sort(function (x, y) { return x - y; });
  }

  /* ---------- 규칙 검사 ---------- */
  function longestRun(sorted) {
    var best = 1, cur = 1;
    for (var i = 1; i < sorted.length; i++) {
      cur = (sorted[i] === sorted[i - 1] + 1) ? cur + 1 : 1;
      if (cur > best) best = cur;
    }
    return best;
  }

  function overlapCount(a, b) {
    var c = 0;
    for (var i = 0; i < a.length; i++) if (b.indexOf(a[i]) !== -1) c++;
    return c;
  }

  /* 통과하지 못한 규칙 번호 목록을 돌려줌 (빈 배열이면 통과) */
  function failedRules(nums, prev) {
    var fails = [];
    // 규칙 1: 고정수 32, 44 포함
    for (var i = 0; i < FIXED.length; i++) if (nums.indexOf(FIXED[i]) === -1) { fails.push(1); break; }
    // 규칙 2: 1~31은 최대 3개
    var low = nums.filter(function (n) { return n <= LOW_MAX; }).length;
    if (low > LOW_LIMIT) fails.push(2);
    // 규칙 3: 32~45는 최소 1개 (고정수 덕분에 항상 통과하지만 규칙대로 검사)
    if (nums.length - low < HIGH_MIN_COUNT) fails.push(3);
    // 규칙 4: 3개 이상 연속 금지 (예: 12,13,14 / 31,32,33 / 43,44,45)
    if (longestRun(nums) > MAX_RUN) fails.push(4);
    // 규칙 5: 직전 회차와 2개 이상 겹치면 안 됨 (입력이 없으면 건너뜀)
    if (prev && prev.length && overlapCount(nums, prev) > PREV_OVERLAP_LIMIT) fails.push(5);
    return fails;
  }

  /* 규칙을 모두 통과하는 조합 1개. 10,000번 안에 못 찾으면 null */
  function generateOne(prev, taken) {
    for (var t = 0; t < MAX_TRIES; t++) {
      var c = makeCandidate();
      if (failedRules(c, prev).length) continue;
      if (taken && taken[c.join(',')]) continue; // 같은 세션에서 똑같은 게임은 피함
      return c;
    }
    return null;
  }

  /* ---------- 직전 회차 입력 해석 ---------- */
  function parsePrev(text) {
    var raw = String(text || '').trim();
    if (!raw) return { nums: [], error: '' };
    var parts = raw.split(/[\s,，、\/]+/).filter(function (s) { return s !== ''; });
    var nums = [];
    for (var i = 0; i < parts.length; i++) {
      if (!/^\d{1,2}$/.test(parts[i])) return { nums: [], error: '"' + parts[i] + '"는 번호가 아니에요. 1~45 숫자만 쉼표로 구분해 주세요.' };
      var n = parseInt(parts[i], 10);
      if (n < 1 || n > 45) return { nums: [], error: n + '은(는) 1~45 범위를 벗어나요.' };
      if (nums.indexOf(n) !== -1) return { nums: [], error: n + '이(가) 두 번 들어갔어요.' };
      nums.push(n);
    }
    if (nums.length !== 6) return { nums: [], error: '직전 회차 번호는 6개여야 해요. (지금 ' + nums.length + '개)' };
    return { nums: nums.sort(function (a, b) { return a - b; }), error: '' };
  }

  /* ---------- 모의 추첨 ---------- */
  function drawSix() {
    return shuffle(POOL).slice(0, 6).sort(function (a, b) { return a - b; });
  }
  function rankOf(hits) {
    // 이 모의추첨은 보너스 번호가 없어서 2등(5개+보너스)은 나오지 않습니다.
    if (hits === 6) return '1등';
    if (hits === 5) return '3등';
    if (hits === 4) return '4등';
    if (hits === 3) return '5등';
    return '꽝';
  }

  /* ---------- 화면 ---------- */
  var COLORS = [ // 기존 추첨기 공 색과 같은 구간 색
    { max: 10, bg: '#f7c600', fg: '#241a00' },
    { max: 20, bg: '#45a8e2', fg: '#04121c' },
    { max: 30, bg: '#ef5a5a', fg: '#ffffff' },
    { max: 40, bg: '#9aa3ad', fg: '#ffffff' },
    { max: 45, bg: '#8fbf3c', fg: '#102000' }
  ];
  function colorFor(n) { for (var i = 0; i < COLORS.length; i++) if (n <= COLORS[i].max) return COLORS[i]; return COLORS[4]; }

  function el(tag, style, text) {
    var e = document.createElement(tag);
    if (style) e.setAttribute('style', style);
    if (text != null) e.textContent = text;
    return e;
  }

  function ball(n, dim, ring) {
    var c = colorFor(n);
    var s = 'display:inline-grid;place-items:center;width:32px;height:32px;border-radius:50%;' +
      'font-weight:800;font-size:13px;flex:0 0 auto;background:' + c.bg + ';color:' + c.fg + ';' +
      (dim ? 'opacity:.35;' : '') + (ring ? 'box-shadow:0 0 0 2px #05080f,0 0 0 4px #ffd76a;' : '');
    return el('span', s, String(n));
  }

  var BTN = 'flex:1 1 200px;min-height:46px;padding:10px 14px;border-radius:12px;font:inherit;font-weight:800;' +
    'font-size:14.5px;cursor:pointer;border:1px solid rgba(255,255,255,.14);';

  function render() {
    if (document.getElementById(ROOT_ID)) return; // 두 번 붙지 않게

    var state = { games: [], drawn: null };

    var panel = el('section',
      'box-sizing:border-box;max-width:720px;margin:24px auto;padding:18px 16px 20px;' +
      'border-radius:20px;border:1px solid rgba(255,255,255,.09);background:rgba(255,255,255,.04);' +
      'color:#eaf0fb;font-family:inherit;line-height:1.55;');
    panel.id = ROOT_ID;
    panel.setAttribute('aria-labelledby', 'plm-title');

    var title = el('h2', 'margin:0 0 6px;font-size:19px;letter-spacing:-.4px;color:#fff', '🛡 보호 로또 모드');
    title.id = 'plm-title';
    panel.appendChild(title);

    panel.appendChild(el('p', 'margin:0 0 4px;font-size:14px;font-weight:800;color:#ffd76a',
      '※ 오락용 시뮬레이션입니다. 1등 확률은 높아지지 않습니다.'));
    panel.appendChild(el('p', 'margin:0 0 14px;font-size:12.5px;color:#9fb0cc',
      '어떤 조합이든 1등 확률은 1/8,145,060으로 같아요. 이 모드는 번호 모양만 걸러 주며, 실제 로또 구매가 아닙니다.'));

    var rules = el('ul', 'margin:0 0 14px;padding-left:18px;font-size:12.5px;color:#b9c6de');
    ['고정수 32, 44 항상 포함',
     '1~31은 한 게임에 최대 3개',
     '32~45는 최소 1개',
     '3개 이상 연속번호 금지 (예: 12, 13, 14)',
     '직전 회차와 2개 이상 겹치면 제외 (입력했을 때만)',
     '예산 5,000원(5게임) 고정'].forEach(function (t) { rules.appendChild(el('li', '', t)); });
    panel.appendChild(rules);

    var label = el('label', 'display:block;font-size:13px;font-weight:700;margin:0 0 6px', '직전 회차 번호 (쉼표로 구분, 선택)');
    label.setAttribute('for', 'plm-prev');
    panel.appendChild(label);
    var input = el('input', 'box-sizing:border-box;width:100%;min-height:44px;padding:10px 12px;border-radius:12px;' +
      'border:1px solid rgba(255,255,255,.16);background:rgba(0,0,0,.25);color:#eaf0fb;font:inherit;font-size:15px');
    input.id = 'plm-prev';
    input.type = 'text';
    input.inputMode = 'numeric';
    input.autocomplete = 'off';
    input.placeholder = '예: 3, 11, 19, 27, 38, 42';
    panel.appendChild(input);

    var checkWrap = el('label', 'display:flex;align-items:center;gap:8px;margin:12px 0 14px;font-size:14px;cursor:pointer');
    var check = el('input', 'width:20px;height:20px;margin:0;accent-color:#ffd76a');
    check.type = 'checkbox';
    check.id = 'plm-lock';
    check.checked = true;
    checkWrap.appendChild(check);
    checkWrap.appendChild(el('span', '', '당첨 확인 후 추가 구매 금지'));
    panel.appendChild(checkWrap);

    var btnRow = el('div', 'display:flex;flex-wrap:wrap;gap:8px');
    var genBtn = el('button', BTN + 'background:linear-gradient(180deg,#ffe07a,#f2b928);color:#241a00;border-color:transparent',
      '5게임 생성 (예산 5,000원)');
    genBtn.type = 'button';
    genBtn.id = 'plm-gen';
    var drawBtn = el('button', BTN + 'background:rgba(255,255,255,.07);color:#eaf0fb', '모의 추첨 결과 보기');
    drawBtn.type = 'button';
    drawBtn.id = 'plm-draw';
    btnRow.appendChild(genBtn);
    btnRow.appendChild(drawBtn);
    panel.appendChild(btnRow);

    var out = el('div', 'margin-top:14px;font-size:14px');
    out.id = 'plm-out';
    out.setAttribute('aria-live', 'polite');
    panel.appendChild(out);

    function msg(text, tone) {
      var color = tone === 'bad' ? '#ffb3a6' : tone === 'good' ? '#b7f0a0' : '#b9c6de';
      return el('p', 'margin:8px 0;color:' + color, text);
    }

    function gameRow(i, nums, drawn) {
      var row = el('div', 'display:flex;align-items:center;gap:6px;flex-wrap:wrap;padding:8px 10px;margin:6px 0;' +
        'border-radius:12px;background:rgba(0,0,0,.22)');
      row.appendChild(el('span', 'width:22px;font-weight:800;color:#9fb0cc', String.fromCharCode(65 + i)));
      var balls = el('span', 'display:flex;gap:5px;flex-wrap:wrap');
      nums.forEach(function (n) {
        var hit = drawn ? drawn.indexOf(n) !== -1 : false;
        balls.appendChild(ball(n, drawn && !hit, hit));
      });
      row.appendChild(balls);
      if (drawn) {
        var hits = overlapCount(nums, drawn);
        var rank = rankOf(hits);
        row.appendChild(el('span', 'margin-left:auto;font-weight:800;color:' + (rank === '꽝' ? '#8a97ae' : '#ffd76a'),
          hits + '개 · ' + rank));
      }
      return row;
    }

    function showGames() {
      out.innerHTML = '';
      out.appendChild(el('p', 'margin:0 0 4px;font-weight:800', '보호 조합 5게임 · 사용 ' +
        (state.games.length * PRICE).toLocaleString('ko-KR') + '원 / 예산 ' + (GAMES * PRICE).toLocaleString('ko-KR') + '원'));
      state.games.forEach(function (g, i) { out.appendChild(gameRow(i, g, state.drawn)); });
    }

    genBtn.addEventListener('click', function () {
      var p = parsePrev(input.value);
      if (p.error) { out.innerHTML = ''; out.appendChild(msg(p.error, 'bad')); return; }
      var taken = {}, games = [];
      for (var i = 0; i < GAMES; i++) {
        var g = generateOne(p.nums, taken);
        if (!g) {
          out.innerHTML = '';
          out.appendChild(msg('조건을 만족하는 조합을 찾지 못했습니다.', 'bad'));
          if (p.nums.indexOf(32) !== -1 && p.nums.indexOf(44) !== -1) {
            out.appendChild(msg('직전 회차에 고정수 32와 44가 모두 있어서, 어떤 조합도 직전 회차와 2개 이상 겹치게 돼요.'));
          }
          state.games = []; state.drawn = null;
          return;
        }
        taken[g.join(',')] = true;
        games.push(g);
      }
      state.games = games;   // 다시 누르면 새 5게임으로 바뀝니다 (예산은 계속 5,000원)
      state.drawn = null;
      showGames();
    });

    drawBtn.addEventListener('click', function () {
      if (!state.games.length) { out.innerHTML = ''; out.appendChild(msg('먼저 "5게임 생성"을 눌러 주세요.')); return; }
      state.drawn = drawSix();
      showGames();
      var win = el('div', 'display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin:12px 0 4px');
      win.appendChild(el('span', 'font-weight:800;margin-right:4px', '모의 당첨번호'));
      state.drawn.forEach(function (n) { win.appendChild(ball(n)); });
      out.insertBefore(win, out.firstChild);
      out.appendChild(el('p', 'margin:8px 0 0;font-size:12px;color:#8a97ae',
        '보너스 번호가 없는 모의추첨이라 2등은 나오지 않아요. 결과는 실제 당첨과 무관합니다.'));
      out.appendChild(check.checked
        ? msg('추가 구매: 금지됨 (보호 성공)', 'good')
        : msg('추가 구매: 허용됨 (보호 미적용)'));
    });

    // 기존 페이지의 안내(FAQ) 구역 바로 위에 넣고, 없으면 페이지 맨 아래에 붙입니다.
    var anchor = document.querySelector('section.seo');
    if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(panel, anchor);
    else document.body.appendChild(panel);
  }

  function start() { try { render(); } catch (e) { if (window.console) console.warn('[보호 로또 모드]', e); } }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
