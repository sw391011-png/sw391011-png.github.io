/* PLC 닥터 v3 — STW1 조립기 · 계산기 확장(PT100·rpm↔Hz·서보 보정) · 파라미터/용어 사전 · 고장 일지 · 공유 카드
   모든 계산은 브라우저 안에서만 하고 아무것도 전송하지 않습니다. */
(function () {
  'use strict';

  var D = window.PD3DATA || {};
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var LS = { log: 'siemens.log.v1', req: 'siemens.req.v1', stw: 'siemens.stw.v1' };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function read(k, f) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? f : v; } catch (e) { return f; } }
  function write(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function num(v) { var n = parseFloat(String(v).replace(',', '.')); return isFinite(n) ? n : NaN; }
  function fmt(n, d) { if (!isFinite(n)) return '—'; return Number(n).toLocaleString('ko-KR', { maximumFractionDigits: d == null ? 3 : d }); }
  function toast(msg) {
    var t = $('#toast'); if (!t) return;
    t.textContent = msg; t.hidden = false;
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.hidden = true; }, 2200);
  }
  function copyText(txt, okMsg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(function () { toast(okMsg || '복사했습니다'); }, function () { toast('복사에 실패했습니다 — 아래 내용을 직접 선택해 복사하세요'); });
    } else { toast('이 브라우저에서는 자동 복사를 지원하지 않습니다'); }
  }
  function src(doc, pg) {
    var s = (D.sources || {})[doc];
    if (!s) return '';
    return '<a href="' + esc(s.u) + '" target="_blank" rel="noopener">' + esc(s.t) + '</a>' + (pg ? ' — p.' + pg : '');
  }

  /* ================= 1. STW1 조립기 ================= */
  var stwState = read(LS.stw, null) || { tg: 't1', v: 0x047F };

  function stwTable() { return (D.stw && D.stw[stwState.tg]) || null; }

  function renderStw() {
    var box = $('#stwBuild'); if (!box || !D.stw) return;
    var tb = stwTable(); if (!tb) return;
    var tabs = Object.keys(D.stw).map(function (k) {
      var t = D.stw[k];
      return '<button type="button" class="' + (stwState.tg === k ? 'is-on' : '') + '" data-stwtg="' + k + '">' + esc(t.label) + '</button>';
    }).join('');
    var presets = (D.stwPresets || []).map(function (p) {
      return '<button type="button" data-stwv="' + p.v + '">' + esc(p.ko) + ' <span style="opacity:.6">' + hex4(p.v) + '</span></button>';
    }).join('');
    var bits = tb.bits.map(function (b) {
      var on = (stwState.v >> b.b) & 1;
      return '<label class="stw-bit' + (on ? ' is-on' : '') + '"><input type="checkbox" data-stwb="' + b.b + '"' + (on ? ' checked' : '') + ' aria-label="bit ' + b.b + ' ' + esc(b.n) + '"><span class="bn">b' + b.b + '</span><span class="bname" title="' + esc(b.d) + '">' + esc(b.n) + '</span></label>';
    }).join('');
    var active = tb.bits.filter(function (b) { return (stwState.v >> b.b) & 1; })
      .map(function (b) { return '<span style="margin-right:12px;display:inline-block">b' + b.b + ' ' + esc(b.n) + '</span>'; }).join('');
    box.innerHTML =
      '<h3>STW1 제어워드 조립기 <span class="src-tag">PROFIdrive · ' + esc(tb.label) + ' (p.' + tb.pg + ')</span></h3>' +
      '<p class="mini">비트를 켜면 16진수·2진수·켜진 비트 요약이 바로 나옵니다. 같은 16비트라도 텔레그램이 다르면 뜻이 달라지므로 쓰는 텔레그램을 먼저 고르세요.</p>' +
      '<div class="seg" role="group" aria-label="텔레그램">' + tabs + '</div>' +
      '<div class="stw-presets">' + presets + '</div>' +
      '<div class="stw-bits">' + bits + '</div>' +
      '<div class="stw-out"><span>HEX</span><b>' + hex4(stwState.v) + '</b><span>BIN</span><code>' + bin16(stwState.v) + '</code><span>DEC</span><code>' + stwState.v + '</code></div>' +
      '<p class="mini" style="margin-top:8px">켜진 비트: ' + (active || '없음') + '</p>' +
      '<p class="mini">출처: ' + src('v90', tb.pg) + ' · 프리셋 값은 표준 텔레그램 1 기준(047E 준비 · 047F 운전 · 04FE 고장 리셋 · 0C7F 역전)입니다.</p>';

    $$('#stwBuild [data-stwtg]').forEach(function (b) {
      b.addEventListener('click', function () { stwState.tg = b.getAttribute('data-stwtg'); renderStw(); });
    });
    $$('#stwBuild [data-stwv]').forEach(function (b) {
      b.addEventListener('click', function () { stwState.v = parseInt(b.getAttribute('data-stwv'), 10) & 0xFFFF; write(LS.stw, stwState); renderStw(); });
    });
    $$('#stwBuild [data-stwb]').forEach(function (c) {
      c.addEventListener('change', function () {
        var bit = parseInt(c.getAttribute('data-stwb'), 10);
        if (c.checked) stwState.v |= (1 << bit); else stwState.v &= ~(1 << bit);
        stwState.v &= 0xFFFF;
        write(LS.stw, stwState);
        renderStw();
      });
    });
  }
  function hex4(v) { return v.toString(16).toUpperCase().padStart(4, '0'); }
  function bin16(v) { return v.toString(2).padStart(16, '0').replace(/(.{4})(?=.)/g, '$1 '); }

  /* ================= 2. 파라미터 30선 ================= */
  var pq = '', ptag = 'all';

  function renderParams() {
    var box = $('#paramList'); if (!box || !D.params) return;
    var tags = ['all'];
    D.params.forEach(function (p) { if (tags.indexOf(p.tag) < 0) tags.push(p.tag); });
    var tagBox = $('#paramTags');
    if (tagBox) {
      tagBox.innerHTML = tags.map(function (t) {
        return '<button type="button" class="chip' + (ptag === t ? ' is-on' : '') + '" data-ptag="' + esc(t) + '">' + (t === 'all' ? '전체' : esc(t)) + '</button>';
      }).join('');
      $$('#paramTags [data-ptag]').forEach(function (b) {
        b.addEventListener('click', function () { ptag = b.getAttribute('data-ptag'); renderParams(); });
      });
    }
    var q = pq.trim().toUpperCase();
    var list = D.params.filter(function (p) {
      if (ptag !== 'all' && p.tag !== ptag) return false;
      if (!q) return true;
      return (p.n + ' ' + p.en + ' ' + p.ko + ' ' + p.tag).toUpperCase().indexOf(q) > -1;
    });
    box.innerHTML = list.length ? list.map(function (p) {
      return '<div class="param-row"><span class="pn">' + esc(p.n) + '</span><span class="pen">' + esc(p.en) + '</span>' +
        '<span class="pko">' + esc(p.ko) + '</span>' +
        '<span class="psrc">' + esc(p.tag) + ' · ' + src(p.src, p.pg) + '</span></div>';
    }).join('') : '<p class="mini">해당하는 파라미터가 없습니다. 번호는 p0305·r0945처럼 p/r로 시작합니다.</p>';
  }

  /* ================= 3. 현장 용어 ================= */
  function renderGloss() {
    var box = $('#glossList'); if (!box || !D.glossary) return;
    box.innerHTML = D.glossary.map(function (g) {
      return '<div class="gloss-item"><b>' + esc(g.k) + '</b><p>' + esc(g.d) + '</p>' +
        (g.src ? '<span class="psrc">출처: ' + src(g.src, g.pg) + '</span>' : '<span class="psrc">현장에서 통용되는 설명</span>') + '</div>';
    }).join('');
  }

  /* ================= 4. 매뉴얼 튜닝 ================= */
  function renderTune() {
    var box = $('#tuneBox'); if (!box || !D.tuning) return;
    var T = D.tuning;
    var order = T.order.map(function (o) {
      return '<li><b>' + esc(o.t) + '</b> — ' + esc(o.d) + '<br><span style="font-family:var(--mono);font-size:11.5px;color:var(--accent)">' + esc(o.ps) + '</span></li>';
    }).join('');
    var rows = T.symptom.map(function (s) {
      return '<tr><td>' + esc(s.s) + '</td><td>' + esc(s.c) + '</td><td>' + esc(s.a) + '</td><td>' + esc(s.ps) + '</td></tr>';
    }).join('');
    box.innerHTML =
      '<h3>서보 수동 튜닝 가이드 <span class="src-tag">V90 · S120 · S210 공식 매뉴얼 확인분</span></h3>' +
      '<p class="mini">안쪽 루프(전류·속도)부터 조정하고 위치 루프는 마지막에 올립니다. 게인을 올리기 전에 관성비와 공진을 먼저 확인하는 순서가 중요합니다.</p>' +
      '<h4 style="margin:14px 0 4px">튜닝 기본 순서</h4><ol class="steps4">' + order + '</ol>' +
      '<h4 style="margin:16px 0 6px">증상별 수동 조정표</h4>' +
      '<table class="mini-table tune-table"><thead><tr><th>증상</th><th>흔한 원인</th><th>조정</th><th>확인 파라미터</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      '<h4 style="margin:16px 0 6px">장비별로 확인된 값</h4><ul class="mini" style="line-height:1.7">' +
      T.notes.map(function (n) { return '<li>' + esc(n) + '</li>'; }).join('') + '</ul>' +
      '<p class="mini">V90 기준값: 위치 루프 게인 p29110 기본 1.8(1000/min) · 속도 루프 게인 p29120 기본 0.3(Nms/rad) · 속도 적분시간 p29121 기본 15(ms) · 속도 피드포워드 p29111 기본 0(%). 출처: ' + src('v90', 248) + '</p>' +
      '<p class="mini">S120: 속도 제어기 p1460(P 게인)·p1462(적분시간), 위치결정 p2538(Kp)·p2539(Tn)·p2534(속도 피드포워드), 관성비 p0342, 자동 계산 p0340. 출처: ' + src('s120', 1809) + '</p>' +
      '<p class="mini">S210: 웹서버 One Button Tuning(동적 특성 Conservative 60% / Standard 80% / Dynamic 100%). 출처: ' + src('s210', 209) + '</p>' +
      '<p class="mini warn">튜닝은 축이 실제로 움직이는 작업입니다. 기계 간섭·회전 한계(V90 p29027)·비상정지 동작을 먼저 확인하고, 자격자가 진행하세요.</p>';
  }

  /* ================= 5. 계산기 확장 ================= */
  function renderCalcExtra() {
    var host = $('#calcExtra'); if (!host) return;
    if (host.getAttribute('data-built') === '1') { calcPt100(); calcRpm(); calcServo(); return; }

    host.innerHTML =
      '<div class="calc-grid">' +
      '  <div class="card-panel calc-card">' +
      '    <h3>④ PT100 저항 ↔ 온도</h3>' +
      '    <p class="mini">IEC 60751 Callendar–Van Dusen 식. 0Ω 근처 단선·과저항도 함께 판정합니다.</p>' +
      '    <div class="seg" id="ptMode" role="group" aria-label="환산 방향"><button type="button" data-ptmode="r2t" class="is-on">Ω → ℃</button><button type="button" data-ptmode="t2r">℃ → Ω</button></div>' +
      '    <div class="calc-fields"><label><span id="ptInLab">저항 (Ω)</span> <input id="ptIn" type="number" step="any" value="100"></label></div>' +
      '    <div class="calc-out" id="ptOut" aria-live="polite"></div>' +
      '    <p class="mini">기준값: 0℃ = 100.00Ω · 100℃ = 138.51Ω · -200℃ = 18.52Ω · 850℃ = 390.48Ω (IEC 60751).</p>' +
      '  </div>' +
      '  <div class="card-panel calc-card">' +
      '    <h3>⑤ rpm ↔ Hz (극수)</h3>' +
      '    <p class="mini">동기속도 n = 120 × f ÷ 극수. 슬립을 넣으면 실제 회전수로 계산합니다.</p>' +
      '    <div class="calc-fields">' +
      '      <label>극수 <select id="rpPole"><option value="2">2P</option><option value="4" selected>4P</option><option value="6">6P</option><option value="8">8P</option></select></label>' +
      '      <label>주파수 (Hz) <input id="rpHZ" type="number" step="any" value="60"></label>' +
      '      <label>회전수 (rpm) <input id="rpRPM" type="number" step="any" value="1740"></label>' +
      '      <label>슬립 (%) <input id="rpSlip" type="number" step="any" value="0"></label>' +
      '    </div>' +
      '    <div class="calc-out" id="rpOut" aria-live="polite"></div>' +
      '    <p class="mini">한쪽 값을 고치면 다른 쪽을 다시 계산합니다. 4P 60Hz 동기속도는 1800rpm입니다.</p>' +
      '  </div>' +
      '</div>' +
      '<div class="card-panel calc-card" id="servoCard">' +
      '  <h3>⑥ 서보 이동거리·기어비 보정 <span class="src-tag">지령 vs 실측</span></h3>' +
      '  <p class="mini">지령만큼 가지 않을 때(또는 더 갈 때) 현재 설정값을 실측 비율로 고칩니다. 설정 방식부터 고르세요.</p>' +
      '  <div class="seg" id="svMode" role="group" aria-label="설정 방식">' +
      '    <button type="button" data-svmode="lead" class="is-on">① 1회전당 이동거리(mm/rev)</button>' +
      '    <button type="button" data-svmode="gear">② 전자기어비(분자/분모)</button>' +
      '    <button type="button" data-svmode="v90">③ V90 EPOS LU/rev(p29247)</button>' +
      '    <button type="button" data-svmode="s120">④ S120 EPOS LU/rev(p2506)</button>' +
      '  </div>' +
      '  <div class="calc-fields">' +
      '    <label>지령거리 (mm) <input id="svCmd" type="number" step="any" value="100"></label>' +
      '    <label>실제 이동거리 (실측, mm) <input id="svAct" type="number" step="any" value="99.2"></label>' +
      '    <label><span id="svCurLab">현재 1회전당 이동거리 (mm/rev)</span> <input id="svCur" type="number" step="any" value="10"></label>' +
      '    <label><span id="svNumLab">전자기어비 분자</span> <input id="svNum" type="number" step="1" value="1"></label>' +
      '    <label><span id="svDenLab">전자기어비 분모</span> <input id="svDen" type="number" step="1" value="1"></label>' +
      '    <label>감속비 i (모터:부하) <input id="svGear" type="number" step="any" value="1"></label>' +
      '    <label>엔코더 분해능 (펄스/회전) <input id="svEnc" type="number" step="1" value="10000"></label>' +
      '  </div>' +
      '  <div class="calc-out" id="svOut" aria-live="polite"></div>' +
      '  <p class="mini">계산은 브라우저 안에서만 합니다. 보정 후에는 반드시 짧은 구간에서 다시 재 보세요.</p>' +
      '</div>' +
      '<div id="camCalc"></div>' +
      '<div class="card-panel">' +
      '  <h3>참고 — 3상 유도전동기 용량별 전류(계산값)</h3>' +
      '  <p class="mini">I = P×1000 ÷ (√3 × V × cosφ × η). 효율·역률은 4극 표준형의 통상 범위에서 잡은 <b>가정값</b>이며, 표에 함께 적었습니다. 실제 값은 명판이 우선입니다.</p>' +
      '  <div id="motorTable"></div>' +
      '</div>' +
      '<div class="card-panel" id="servoGuide"></div>';
    host.setAttribute('data-built', '1');

    var ptMode = 'r2t', svMode = 'lead';
    $$('#ptMode [data-ptmode]').forEach(function (b) {
      b.addEventListener('click', function () {
        ptMode = b.getAttribute('data-ptmode');
        $$('#ptMode [data-ptmode]').forEach(function (x) { x.classList.toggle('is-on', x === b); });
        $('#ptInLab').textContent = ptMode === 'r2t' ? '저항 (Ω)' : '온도 (℃)';
        $('#ptIn').value = ptMode === 'r2t' ? '100' : '0';
        calcPt100();
      });
    });
    $('#ptIn').addEventListener('input', calcPt100);
    ['rpPole', 'rpSlip'].forEach(function (id) { $('#' + id).addEventListener('change', calcRpm); });
    $('#rpHZ').addEventListener('input', function () { $('#rpRPM').value = ''; calcRpm('hz'); });
    $('#rpRPM').addEventListener('input', function () { $('#rpHZ').value = ''; calcRpm('rpm'); });
    $$('#svMode [data-svmode]').forEach(function (b) {
      b.addEventListener('click', function () {
        svMode = b.getAttribute('data-svmode');
        $$('#svMode [data-svmode]').forEach(function (x) { x.classList.toggle('is-on', x === b); });
        syncServoLabels(svMode); calcServo();
      });
    });
    ['svCmd', 'svAct', 'svCur', 'svNum', 'svDen', 'svGear', 'svEnc'].forEach(function (id) {
      $('#' + id).addEventListener('input', function () { calcServo(); });
    });
    syncServoLabels(svMode);
    renderMotorTable();
    renderServoGuide();
    calcPt100(); calcRpm(); calcServo();
    if (window.PDCAM && window.PDCAM.render) window.PDCAM.render();
  }

  /* PT100 — IEC 60751 Callendar–Van Dusen
     T>=0: R = R0(1 + A·T + B·T²) / T<0: R = R0(1 + A·T + B·T² + C(T-100)T³) */
  var PT = { A: 3.9083e-3, B: -5.775e-7, C: -4.183e-12, R0: 100 };
  function ptR(t) {
    if (t >= 0) return PT.R0 * (1 + PT.A * t + PT.B * t * t);
    return PT.R0 * (1 + PT.A * t + PT.B * t * t + PT.C * (t - 100) * t * t * t);
  }
  function ptT(r) {
    if (!isFinite(r) || r < 10 || r > 500) return NaN;
    var lo = -200, hi = 850;
    if (r < ptR(lo) || r > ptR(hi)) return NaN;
    for (var i = 0; i < 80; i++) {
      var mid = (lo + hi) / 2;
      if (ptR(mid) < r) lo = mid; else hi = mid;
    }
    var t = (lo + hi) / 2;
    t = Math.round(t * 1000) / 1000;
    return Math.abs(t) < 0.005 ? 0 : t;
  }
  function calcPt100() {
    var box = $('#ptOut'); if (!box) return;
    var mode = ($('#ptMode .is-on') || {}).getAttribute ? $('#ptMode .is-on').getAttribute('data-ptmode') : 'r2t';
    var v = num($('#ptIn').value);
    if (!isFinite(v)) { box.textContent = '값을 입력하세요.'; return; }
    if (mode === 'r2t') {
      var t = ptT(v);
      if (!isFinite(t)) {
        box.innerHTML = '<div><span class="calc-warn">' + fmt(v, 2) + 'Ω은 PT100 범위(-200~850℃, 18.52~390.48Ω) 밖입니다. 단선(무한대)이거나 배선 저항을 확인하세요.</span></div>';
        return;
      }
      box.innerHTML = '<div><b>' + fmt(t, 1) + ' ℃</b> · 같은 온도의 표준 저항 <b>' + fmt(ptR(t), 2) + ' Ω</b>' + (t < -50 ? '<span class="calc-warn"> — 저온 구간은 C 계수 항이 들어갑니다.</span>' : '') + '</div>';
    } else {
      if (v < -200 || v > 850) { box.innerHTML = '<div><span class="calc-warn">PT100 표준 범위는 -200~850℃입니다.</span></div>'; return; }
      box.innerHTML = '<div><b>' + fmt(ptR(v), 2) + ' Ω</b><span class="calc-warn"> — 배선 저항(2선식)은 별도로 빼 주세요.</span></div>';
    }
  }

  /* rpm ↔ Hz */
  var rpmSource = 'hz';
  function calcRpm(src) {
    var box = $('#rpOut'); if (!box) return;
    if (src) rpmSource = src;
    var pole = parseInt($('#rpPole').value, 10);
    var slip = num($('#rpSlip').value); if (!isFinite(slip)) slip = 0;
    var f, n;
    if (rpmSource === 'hz') {
      f = num($('#rpHZ').value);
      if (!isFinite(f)) { box.textContent = '주파수를 입력하세요.'; return; }
      n = 120 * f / pole;
    } else {
      n = num($('#rpRPM').value);
      if (!isFinite(n) || n <= 0) { box.textContent = '회전수를 입력하세요.'; return; }
      f = n * pole / 120;
    }
    var sync = 120 * f / pole;
    var actual = slip ? sync * (1 - slip / 100) : sync;
    box.innerHTML = '<div>' + pole + 'P · <b>' + fmt(f, 2) + ' Hz</b> → 동기속도 <b>' + fmt(sync, 1) + ' rpm</b>' +
      (slip ? ' · 슬립 ' + fmt(slip, 1) + '% 반영 <b>' + fmt(actual, 1) + ' rpm</b>' : '') + '</div>' +
      '<p class="mini" style="margin:6px 0 0">50Hz 동기속도: 2P 3000 · 4P 1500 · 6P 1000 · 8P 750 rpm / 60Hz: 3600 · 1800 · 1200 · 900 rpm</p>';
    if (rpmSource === 'rpm' && !$('#rpHZ').value) $('#rpHZ').value = (Math.round(f * 100) / 100);
    if (rpmSource === 'hz' && !$('#rpRPM').value) $('#rpRPM').value = (Math.round(actual * 10) / 10);
  }

  /* 모터 참고 사양표 (계산값 + 가정값 표기) */
  function renderMotorTable() {
    var box = $('#motorTable'); if (!box || !D.motor) return;
    var rows = D.motor.map(function (m) {
      var i380 = m.kw * 1000 / (Math.sqrt(3) * 380 * m.pf * m.eff);
      var i440 = m.kw * 1000 / (Math.sqrt(3) * 440 * m.pf * m.eff);
      return '<tr><td>' + fmt(m.kw, 2) + ' kW</td><td>' + m.eff.toFixed(2) + '</td><td>' + m.pf.toFixed(2) + '</td><td><b>' + fmt(i380, 1) + ' A</b></td><td>' + fmt(i440, 1) + ' A</td></tr>';
    }).join('');
    box.innerHTML = '<table class="mini-table"><thead><tr><th>용량</th><th>η(가정)</th><th>cosφ(가정)</th><th>380V 정격전류</th><th>440V 정격전류</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      '<p class="mini">위 값은 계산 결과(추정)이며 지멘스 매뉴얼의 표가 아닙니다. 인버터·차단기 용량은 모터 명판 전류와 기동 조건으로 다시 확인하세요.</p>';
  }

  /* 서보 보정 */
  function syncServoLabels(mode) {
    var curLab = $('#svCurLab'), numLab = $('#svNumLab'), denLab = $('#svDenLab');
    if (!curLab) return;
    var map = {
      lead: ['현재 1회전당 이동거리 (mm/rev)', '전자기어비 분자', '전자기어비 분모'],
      gear: ['현재 1회전당 이동거리 (mm/rev)', '현재 기어비 분자', '현재 기어비 분모'],
      v90: ['현재 p29247 (LU/rev)', 'p29248 부하 회전수', 'p29249 모터 회전수'],
      s120: ['현재 p2506 (LU/rev)', 'p2504 모터 회전수', 'p2505 부하 회전수']
    };
    var m = map[mode] || map.lead;
    curLab.textContent = m[0]; numLab.textContent = m[1]; denLab.textContent = m[2];
    if (mode === 'v90') { $('#svCur').value = '10000'; }
    if (mode === 's120') { $('#svCur').value = '10000'; }
  }

  function frac(x) {
    /* 연분수로 분모 1e6 이하의 근사 분수 */
    if (!isFinite(x) || x <= 0) return null;
    var h1 = 1, h0 = 0, k1 = 0, k0 = 1, b = x;
    for (var i = 0; i < 30; i++) {
      var a = Math.floor(b);
      var h2 = a * h1 + h0, k2 = a * k1 + k0;
      if (k2 > 1000000) break;
      h0 = h1; h1 = h2; k0 = k1; k1 = k2;
      if (Math.abs(x - h1 / k1) < 1e-9) break;
      var fr = b - a; if (fr < 1e-9) break;
      b = 1 / fr;
    }
    return k1 ? { n: h1, d: k1 } : null;
  }

  function calcServo() {
    var box = $('#svOut'); if (!box) return;
    var modeEl = $('#svMode .is-on');
    var mode = modeEl ? modeEl.getAttribute('data-svmode') : 'lead';
    var cmd = num($('#svCmd').value), act = num($('#svAct').value);
    var cur = num($('#svCur').value), nv = num($('#svNum').value), dv = num($('#svDen').value);
    var gear = num($('#svGear').value), enc = num($('#svEnc').value);
    if (!isFinite(cmd) || !isFinite(act) || !isFinite(cur) || cmd === 0) { box.textContent = '지령거리·실측거리·현재 설정값을 입력하세요.'; return; }

    var err = act - cmd;
    var errPct = err / cmd * 100;
    var ratio = act / cmd;                 /* 실측/지령 */
    var out = '<div>오차량 <b>' + fmt(err, 4) + ' mm</b> · 오차율 <b>' + fmt(errPct, 3) + ' %</b>' +
      '<span class="calc-warn"> — ' + (err < 0 ? '지령보다 적게 이동(설정값을 줄여 더 돌게 해야 함)' : (err > 0 ? '지령보다 많이 이동(설정값을 늘려 덜 돌게 해야 함)' : '오차 없음')) + '</span></div>';

    if (mode === 'gear') {
      if (!isFinite(nv) || !isFinite(dv) || dv === 0) { box.innerHTML = out + '<p class="mini">현재 기어비 분자·분모를 입력하세요.</p>'; return; }
      var curRatio = nv / dv;
      var newRatio = curRatio * (cmd / act);
      var fr = frac(newRatio);
      out += '<div style="margin-top:8px">현재 기어비 <b>' + fmt(curRatio, 6) + '</b> (' + nv + '/' + dv + ') → 새 기어비 <b>' + fmt(newRatio, 6) + '</b></div>';
      if (fr) out += '<div>권장 정수 비율 <b>' + fr.n + ' / ' + fr.d + '</b> (' + fmt(fr.n / fr.d, 6) + ')</div>';
      out += '<p class="mini">공식: 새 기어비 = 현재 기어비 × (지령거리 ÷ 실제 이동거리). V90은 부하회전/모터회전(p29248/p29249), S120은 모터회전/부하회전(p2504/p2505) 순서가 반대이니 넣는 자리를 확인하세요.</p>';
    } else {
      var newCur = cur * ratio;
      var unit = (mode === 'v90' || mode === 's120') ? 'LU/rev' : 'mm/rev';
      out += '<div style="margin-top:8px">새 설정값 <b>' + fmt(newCur, 4) + ' ' + unit + '</b> (현재 ' + fmt(cur, 4) + ')</div>';
      if (mode === 'lead' && isFinite(gear) && gear > 0) {
        out += '<div class="mini">1회전당 이동 = 리드 ÷ 감속비 → 리드 기준 <b>' + fmt(newCur * gear, 4) + ' mm</b> (감속비 ' + fmt(gear, 3) + ')</div>';
      }
      if (mode === 'v90') {
        var gv = (isFinite(nv) && isFinite(dv) && dv) ? nv / dv : 1;
        out += '<div class="mini">1모터회전 이동량 = p29247 × (p29248 ÷ p29249) = <b>' + fmt(newCur * gv / 1000, 5) + ' mm</b> (1LU = 1µm 가정)</div>';
      }
      if (mode === 's120') {
        var gs = (isFinite(nv) && isFinite(dv) && dv) ? dv / nv : 1; /* 부하회전/모터회전 = p2505/p2504 */
        out += '<div class="mini">1모터회전 이동량 = p2506 × (p2505 ÷ p2504) = <b>' + fmt(newCur * gs / 1000, 5) + ' mm</b> (1LU = 1µm 가정)</div>';
      }
      if (isFinite(enc) && enc > 0) {
        var mmPerRev = (mode === 'lead') ? newCur : newCur / 1000;
        out += '<div class="mini">1펄스당 이동량 ≈ <b>' + fmt(mmPerRev / enc, 6) + ' mm</b> (' + fmt(enc, 0) + ' 펄스/회전 기준)</div>';
      }
      out += '<p class="mini">공식: 새 설정값 = 현재 설정값 × (실제 이동거리 ÷ 지령거리). 적게 갔으면 설정값이 작아져 같은 지령에 더 많이 회전합니다.</p>';
    }
    box.innerHTML = out;
  }

  function renderServoGuide() {
    var box = $('#servoGuide'); if (!box) return;
    var rows = function (arr) {
      return '<table class="mini-table"><tbody>' + arr.map(function (r) {
        return '<tr><td>' + esc(r.p) + '</td><td>' + esc(r.ko) + '<br><span style="color:var(--faint)">' + esc(r.en) + '</span></td><td>' + src(r.src, r.pg) + '</td></tr>';
      }).join('') + '</tbody></table>';
    };
    box.innerHTML =
      '<h3>서보 이동거리 계산 공식 <span class="src-tag">공식 매뉴얼 확인분</span></h3>' +
      '<h4 style="margin:12px 0 4px">① 볼스크류</h4>' +
      '<div class="mini-formula">1회전당 이동거리(mm/rev) = 볼스크류 리드(mm) ÷ 감속비 i</div>' +
      '<p class="mini">예: 리드 10mm · 감속비 1:1 → 모터 1회전에 10mm. 리드 10mm · 감속비 10:1이면 1mm.</p>' +
      '<h4 style="margin:14px 0 4px">② 풀리·벨트</h4>' +
      '<div class="mini-formula">1회전당 이동거리(mm/rev) = π × 풀리 지름 D(mm) ÷ 감속비 i</div>' +
      '<p class="mini">예: D=60mm → π×60 ≈ 188.5mm/rev (감속비 1:1).</p>' +
      '<h4 style="margin:14px 0 4px">③ 지멘스 EPOS (V90)</h4>' +
      '<div class="mini-formula">1모터회전 이동량 = p29247 × p29248 ÷ p29249 [LU] · 1LU = 1µm이면 ÷1000 = mm</div>' +
      '<p class="mini">V90 매뉴얼 예시 그대로: 볼스크류 피치 6mm · 1LU=1µm · 감속비 1:1 → p29247 = 6000, p29248 = 1, p29249 = 1. 회전 테이블 360°를 0.01° 단위로 → p29247 = 36000, 감속비 3:1 → p29248 = 1, p29249 = 3.</p>' + rows(D.servo.v90) +
      '<h4 style="margin:14px 0 4px">④ 지멘스 EPOS (S120)</h4>' +
      '<div class="mini-formula">1모터회전 이동량 = p2506 × p2505 ÷ p2504 [LU] · 기어비 = p2504 ÷ p2505</div>' +
      '<p class="mini">V90과 분자·분모 순서가 반대입니다(V90: 부하/모터, S120: 모터/부하). 값을 넣기 전에 매뉴얼 표기를 꼭 확인하세요.</p>' + rows(D.servo.s120) +
      '<h4 style="margin:16px 0 4px">현장 보정 4단계</h4>' +
      '<ol class="steps4">' +
      '<li><b>단방향으로 3회 반복 실측</b> — 같은 방향으로만 지령해 3번 재고 평균을 씁니다. 방향을 바꾸면 백래시가 섞입니다.</li>' +
      '<li><b>백래시와 스케일 오차 분리</b> — 정방향·역방향을 각각 재서 차이를 냅니다. 차이(히스테리시스)는 백래시, 같은 방향의 일정한 비율 오차는 스케일(기어비·LU) 문제입니다.</li>' +
      '<li><b>보정값 적용 후 저장</b> — 위 계산기 값으로 설정을 바꾸고 저장(RAM→ROM)합니다. G120C는 p0971(Save parameters), 서보는 BOP/Startdrive의 파라미터 저장 기능을 씁니다. 전원을 껐다 켜서 값이 유지되는지 확인하세요.</li>' +
      '<li><b>장거리 재검증</b> — 행정 전체(가능하면 2~3개 지점)에서 다시 재서 남은 오차를 확인합니다. 남으면 1단계부터 한 번 더, 백래시는 V90 p2583으로 보정합니다.</li>' +
      '</ol>' +
      '<p class="mini">백래시 보정: ' + src('v90', 177) + '</p>';
  }

  /* ================= 6. 고장 일지 ================= */
  function logEntries() { var v = read(LS.log, []); return Array.isArray(v) ? v : []; }
  function renderLog() {
    var list = $('#logList'); if (!list) return;
    var arr = logEntries().slice().sort(function (a, b) { return (b.when || '').localeCompare(a.when || '') || b.ts - a.ts; });
    if ($('#logCount')) $('#logCount').textContent = arr.length;
    list.innerHTML = arr.length ? arr.map(function (e) {
      return '<div class="log-item"><span class="lc">' + esc(e.code || '—') + '</span><span class="lm">' + esc(e.machine || '(설비명 없음)') + '</span>' +
        '<button type="button" class="del" data-logdel="' + esc(e.id) + '" aria-label="삭제">×</button>' +
        '<span class="lw">' + esc((e.when || '').replace('T', ' ')) + '</span>' +
        '<span class="lx">' + esc(e.memo || '') + '</span></div>';
    }).join('') : '<p class="mini">아직 기록이 없습니다. 위에서 코드·설비명·조치를 남기면 여기에 쌓입니다.</p>';
    $$('#logList [data-logdel]').forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-logdel');
        var arr2 = logEntries().filter(function (e) { return e.id !== id; });
        write(LS.log, arr2); renderLog(); toast('기록을 삭제했습니다');
      });
    });
    if ($('#logMeta')) $('#logMeta').textContent = arr.length ? '총 ' + arr.length + '건 · 이 기기에만 저장' : '이 기기에만 저장됩니다';
  }
  function addLog() {
    var code = ($('#logCode').value || '').trim().toUpperCase();
    var machine = ($('#logMachine').value || '').trim();
    var when = $('#logWhen').value || '';
    var memo = ($('#logMemo').value || '').trim();
    if (!code && !machine) { toast('코드나 설비명을 하나는 넣어 주세요'); return; }
    var arr = logEntries();
    arr.push({ id: 'l' + Date.now() + Math.random().toString(36).slice(2, 6), code: code, machine: machine, when: when, memo: memo, ts: Date.now() });
    write(LS.log, arr);
    $('#logCode').value = ''; $('#logMemo').value = '';
    renderLog(); toast('고장 일지에 기록했습니다');
  }
  function csvOut() {
    var arr = logEntries().slice().sort(function (a, b) { return (a.when || '').localeCompare(b.when || '') || a.ts - b.ts; });
    if (!arr.length) { toast('내보낼 기록이 없습니다'); return; }
    var q = function (v) { return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'; };
    var lines = ['발생일시,코드,설비명,조치메모,기록시각'];
    arr.forEach(function (e) {
      lines.push([q((e.when || '').replace('T', ' ')), q(e.code), q(e.machine), q(e.memo), q(new Date(e.ts).toLocaleString('ko-KR'))].join(','));
    });
    var blob = new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    var now = new Date(), pad = function (n) { return String(n).padStart(2, '0'); };
    a.download = 'plc-doctor-log-' + now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate()) + '.csv';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1500);
    toast('CSV를 내려받았습니다 (엑셀 한글 OK)');
  }

  /* ================= 7. 이 코드 없어요 (요청) ================= */
  function reqEntries() { var v = read(LS.req, []); return Array.isArray(v) ? v : []; }
  function renderReq() {
    var box = $('#reqList'); if (!box) return;
    var arr = reqEntries().slice().reverse();
    if ($('#reqCount')) $('#reqCount').textContent = arr.length;
    box.innerHTML = arr.length ? arr.map(function (r) {
      return '<div class="log-item"><span class="lc">' + esc(r.q || '—') + '</span><span class="lm">' + esc(r.model || '전체') + '</span>' +
        '<span class="lw">' + esc(new Date(r.ts).toLocaleString('ko-KR')) + '</span>' +
        '<span class="lx">GitHub Issue 작성 페이지로 요청</span></div>';
    }).join('') : '<p class="mini">아직 요청한 코드가 없습니다. 검색 결과가 0건일 때 「이 코드 없어요」 버튼으로 남길 수 있습니다.</p>';
  }

  var lastEmpty = { q: '', model: 'all' };

  function onEmpty(isEmpty, state) {
    var box = $('#empty'); if (!box) return;
    if (!isEmpty) return;
    lastEmpty.q = state && state.q ? state.q : '';
    lastEmpty.model = state && state.model ? state.model : 'all';
    var holder = $('#emptyReq');
    if (!holder) {
      holder = document.createElement('div');
      holder.id = 'emptyReq';
      holder.style.cssText = 'margin-top:10px;padding-top:10px;border-top:1px dashed var(--line)';
      box.appendChild(holder);
    }
    var n = reqEntries().length;
    holder.innerHTML = '<p style="margin:0 0 8px"><b>찾는 코드가 없나요?</b> 검색어와 모델을 그대로 담아 GitHub Issue로 요청할 수 있습니다. 요청은 이 기기에도 기록됩니다.</p>' +
      '<button class="btn" id="reqBtn" type="button">이 코드 없어요 (요청하기)</button>' +
      '<span class="mini" style="margin-left:8px">요청 이력 ' + n + '건</span>';
    var b = $('#reqBtn');
    if (b) b.addEventListener('click', function () { requestCode(lastEmpty.q, lastEmpty.model); });
  }

  function requestCode(q, model) {
    var term = (q || '').trim();
    if (!term) { toast('검색어를 먼저 입력해 주세요'); return; }
    var modelLabel = '전체';
    if (model && model !== 'all') {
      var hit = (window.DRIVE_META && window.DRIVE_META.models || []).filter(function (m) { return m.id === model; })[0];
      modelLabel = hit ? hit.label : model;
    }
    var title = '[코드 요청] ' + term + ' (' + modelLabel + ')';
    var body = [
      '## 요청 코드', '', '- 검색어: `' + term + '`', '- 선택 모델: ' + modelLabel,
      '- 요청 시각: ' + new Date().toLocaleString('ko-KR'), '- 요청 경로: ' + location.href, '',
      '## 요청 내용', '', '공식 매뉴얼에서 확인되는 코드라면 원인·조치와 쪽수를 추가해 주세요.',
      '(이 요청은 PLC 닥터 앱의 「이 코드 없어요」 버튼으로 만들어졌습니다.)'
    ].join('\n');
    var url = (D.repoIssues || 'https://github.com/sw391011-png/sw391011-png.github.io/issues/new') +
      '?title=' + encodeURIComponent(title) + '&body=' + encodeURIComponent(body);
    var arr = reqEntries();
    arr.push({ q: term, model: modelLabel, ts: Date.now(), opened: false });
    if (arr.length > 100) arr = arr.slice(-100);
    write(LS.req, arr);
    var a = document.createElement('a');
    a.href = url; a.target = '_blank'; a.rel = 'noopener';
    document.body.appendChild(a); a.click(); a.remove();
    arr[arr.length - 1].opened = true; write(LS.req, arr);
    renderReq();
    onEmpty(true, { q: term, model: model });   /* 빈 화면 안내를 다시 그린 뒤에 링크를 붙입니다 */
    var note = document.createElement('p');
    note.id = 'reqFallback'; note.className = 'mini';
    note.style.marginTop = '8px';
    note.innerHTML = '요청 주소: <a class="btn small" href="' + esc(url) + '" target="_blank" rel="noopener">GitHub Issue 작성 페이지 열기</a>';
    var holder = $('#emptyReq') || $('#empty');
    if (holder) holder.appendChild(note);
    toast('요청을 기록했습니다. 아래 링크로 GitHub Issue를 작성하세요.');
  }

  /* ================= 8. 카톡 공유 (텍스트 · PNG) ================= */
  function cardUrl(c) {
    return location.origin + location.pathname.replace(/index\.html$/, '') + 'code/' + (c.slug || '') + '/';
  }
  function shortList(arr, n) { return (arr || []).slice(0, n); }

  function cardText(c) {
    var codes = (c.codes || []).slice(0, 3).join(' / ');
    var causes = shortList(c.causes, 3).map(function (x, i) { return (i + 1) + ') ' + x; }).join('\n');
    var steps = shortList(c.steps, 3).map(function (x, i) { return (i + 1) + ') ' + x; }).join('\n');
    var txt = '[' + codes + '] ' + c.title + '\n' +
      (c.sub ? '(' + c.sub + ')\n' : '') + '\n' +
      '■ 뜻\n' + (c.meaning || '') + '\n' +
      (causes ? '\n■ 원인\n' + causes + '\n' : '') +
      (steps ? '\n■ 조치\n' + steps + '\n' : '') +
      '\n' + (D.shock || '') + '\n' +
      (c.slug ? '자세히: ' + cardUrl(c) : '') + '\n— PLC 닥터 (지멘스 알람 한글 해석)';
    copyText(txt, '카톡에 붙여넣을 텍스트를 복사했습니다');
  }

  function wrapText(ctx, text, maxWidth) {
    var out = [], line = '';
    String(text || '').split('\n').forEach(function (para) {
      if (para === '') { out.push(''); return; }
      var words = para.split(' ');
      words.forEach(function (w) {
        var test = line ? line + ' ' + w : w;
        if (ctx.measureText(test).width > maxWidth && line) { out.push(line); line = w; }
        else { line = test; }
      });
      if (line) { out.push(line); line = ''; }
    });
    if (line) out.push(line);
    return out;
  }

  function cardImage(c) {
    var W = 1080, H = 1350;
    var cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    var g = cv.getContext('2d');
    var sans = '-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Malgun Gothic",system-ui,sans-serif';
    g.fillStyle = '#0b0f14'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#111820'; g.fillRect(0, 0, W, 150);
    g.fillStyle = '#f5a524'; g.font = '700 40px ' + sans;
    g.fillText('PLC 닥터', 60, 70);
    g.fillStyle = '#93a3b8'; g.font = '500 24px ' + sans;
    g.fillText('지멘스 알람 한글 해석 · 현장 공유 카드', 60, 112);
    g.fillStyle = '#00c2a8'; g.fillRect(60, 150, W - 120, 4);

    var y = 220;
    g.fillStyle = '#f5a524'; g.font = '800 68px ui-monospace,SFMono-Regular,Menlo,monospace';
    g.fillText((c.codes || [])[0] || '', 60, y);
    var codeW = g.measureText((c.codes || [])[0] || '').width;
    if ((c.codes || []).length > 1) {
      g.fillStyle = '#93a3b8'; g.font = '600 26px ' + sans;
      g.fillText((c.codes || []).slice(1, 3).join(' · '), 60, y + 40);
      y += 40;
    }
    y += 70;
    g.fillStyle = '#e7edf5'; g.font = '800 46px ' + sans;
    wrapText(g, c.title || '', W - 120).slice(0, 2).forEach(function (ln) { g.fillText(ln, 60, y); y += 56; });
    if (c.sub) { g.fillStyle = '#93a3b8'; g.font = '500 24px ' + sans; g.fillText(c.sub, 60, y); y += 44; }

    function block(label, items, color) {
      if (!items || !items.length) return;
      y += 18;
      g.fillStyle = color; g.font = '800 26px ' + sans;
      g.fillText(label, 60, y); y += 40;
      g.fillStyle = '#c9d6e4'; g.font = '500 26px ' + sans;
      items.forEach(function (t) {
        var lines = wrapText(g, '· ' + t, W - 150);
        lines.slice(0, 3).forEach(function (ln) { if (y < H - 260) { g.fillText(ln, 60, y); y += 38; } });
      });
    }
    block('■ 뜻', [c.meaning || ''], '#00c2a8');
    block('■ 원인', shortList(c.causes, 3), '#78b7ff');
    block('■ 조치', shortList(c.steps, 3), '#7ce0b0');

    /* 감전 경고 — 카드 하단 고정 */
    var warnTop = H - 230;
    g.fillStyle = 'rgba(229,72,77,.14)'; g.fillRect(0, warnTop, W, 140);
    g.fillStyle = '#e5484d'; g.fillRect(0, warnTop, 8, 140);
    g.fillStyle = '#ffd9d9'; g.font = '700 24px ' + sans;
    wrapText(g, D.shock || '', W - 110).slice(0, 3).forEach(function (ln, i) { g.fillText(ln, 40, warnTop + 48 + i * 34); });

    g.fillStyle = '#93a3b8'; g.font = '500 22px ' + sans;
    g.fillText(c.slug ? cardUrl(c) : 'sw391011-png.github.io/siemens/', 60, H - 60);
    g.fillStyle = '#5b6b7f'; g.font = '500 20px ' + sans;
    g.fillText('공식 매뉴얼 확인 내용 요약 · 조치 전 매뉴얼 판본 확인', 60, H - 28);

    var name = 'plc-doctor-' + ((c.codes || ['card'])[0] || 'card').toLowerCase() + '.png';
    if (cv.toBlob) {
      cv.toBlob(function (blob) {
        if (!blob) { toast('이미지 생성에 실패했습니다'); return; }
        var a = document.createElement('a');
        a.href = URL.createObjectURL(blob); a.download = name;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(a.href); }, 1500);
        toast('공유 카드 PNG를 저장했습니다 (' + W + '×' + H + ')');
      }, 'image/png');
    } else {
      var a2 = document.createElement('a');
      a2.href = cv.toDataURL('image/png'); a2.download = name;
      document.body.appendChild(a2); a2.click(); a2.remove();
      toast('공유 카드 PNG를 저장했습니다');
    }
  }

  /* ================= 9. 화면 연결 ================= */
  var dictTab = 'param';
  function renderDict() {
    var tabs = $('#dictTabs');
    if (tabs) {
      $$('#dictTabs [data-dict]').forEach(function (b) {
        b.classList.toggle('is-on', b.getAttribute('data-dict') === dictTab);
      });
    }
    var p = $('#dictParam'), g = $('#dictGloss'), t = $('#dictTune');
    if (p) p.hidden = dictTab !== 'param';
    if (g) g.hidden = dictTab !== 'gloss';
    if (t) t.hidden = dictTab !== 'tune';
    if (dictTab === 'param') renderParams();
    if (dictTab === 'gloss') renderGloss();
    if (dictTab === 'tune') renderTune();
  }

  function bindOnce() {
    var tabs = $('#dictTabs');
    if (tabs && !tabs.getAttribute('data-bound')) {
      tabs.setAttribute('data-bound', '1');
      $$('#dictTabs [data-dict]').forEach(function (b) {
        b.addEventListener('click', function () { dictTab = b.getAttribute('data-dict'); renderDict(); });
      });
    }
    var pqEl = $('#paramQ');
    if (pqEl && !pqEl.getAttribute('data-bound')) {
      pqEl.setAttribute('data-bound', '1');
      pqEl.addEventListener('input', function () { pq = pqEl.value; renderParams(); });
    }
    var add = $('#logAdd');
    if (add && !add.getAttribute('data-bound')) {
      add.setAttribute('data-bound', '1');
      add.addEventListener('click', addLog);
      $('#logCsv').addEventListener('click', csvOut);
      $('#logClear').addEventListener('click', function () {
        if (!logEntries().length) { toast('삭제할 기록이 없습니다'); return; }
        if (!confirm('고장 일지 기록을 모두 지웁니다. CSV로 백업했는지 확인했나요?')) return;
        write(LS.log, []); renderLog(); toast('일지를 비웠습니다');
      });
      var when = $('#logWhen');
      if (when) {
        var d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
        when.value = d.toISOString().slice(0, 16);
      }
    }
  }

  function render(view) {
    bindOnce();
    if (view === 'zsw') renderStw();
    if (view === 'dict') renderDict();
    if (view === 'log') { renderLog(); renderReq(); }
    if (view === 'calc') renderCalcExtra();
  }

  window.PD3 = { render: render, onEmpty: onEmpty, cardText: cardText, cardImage: cardImage, requestCode: requestCode };

  /* 처음부터 계산기가 열려 있지 않아도 사전·일지가 보이도록 준비 */
  document.addEventListener('DOMContentLoaded', function () {
    bindOnce();
    renderReq();
    /* 정적 페이지에서 /siemens/#view=dict 처럼 바로 들어온 경우 app.js가 먼저 실행되므로 여기서 한 번 더 그립니다. */
    var h = location.hash || '';
    if (h.indexOf('#view=') === 0) render(h.slice(6));
  });
})();
