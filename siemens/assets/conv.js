/* PLC 닥터 — 값 변환기 · 통신 점검 (2026-12-27)
   ① 정수 해석기(BYTE/WORD/DWORD · INT/DINT · BCD · 바이트 순서)
   ② REAL(IEEE 754) ↔ HEX, Modbus 워드/바이트 순서 4종
   ③ S5TIME 해석·만들기(S7-300/400 타이머)
   ④ PROFINET 장치 이름 규칙 검사
   ⑤ IP · 서브넷 같은 망 확인
   모두 브라우저 안에서만 계산하며 아무것도 전송하지 않습니다. */
(function () {
  'use strict';

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function pad(s, n) { s = String(s); while (s.length < n) s = '0' + s; return s; }
  function hexOf(u, bits) { return pad((u >>> 0).toString(16).toUpperCase(), bits / 4); }
  function binOf(u, bits) {
    return pad((u >>> 0).toString(2), bits).replace(/(.{4})(?=.)/g, '$1 ');
  }
  function row(k, v) { return '<tr><td>' + k + '</td><td>' + v + '</td></tr>'; }
  function bad(msg) { return '<span class="calc-warn">' + esc(msg) + '</span>'; }
  function seg(id, attr, items, on) {
    return '<div class="seg" id="' + id + '" role="group">' + items.map(function (it) {
      return '<button type="button" data-' + attr + '="' + it[0] + '"' + (it[0] === on ? ' class="is-on"' : '') + '>' + it[1] + '</button>';
    }).join('') + '</div>';
  }
  function segVal(id, attr) {
    var b = $('#' + id + ' .is-on'); return b ? b.getAttribute('data-' + attr) : null;
  }
  function bindSeg(id, attr, fn) {
    $$('#' + id + ' [data-' + attr + ']').forEach(function (b) {
      b.addEventListener('click', function () {
        $$('#' + id + ' [data-' + attr + ']').forEach(function (x) { x.classList.toggle('is-on', x === b); });
        fn();
      });
    });
  }

  /* ---------- 입력 정리: TIA 표기 접두사 허용 ---------- */
  function cleanHex(s) {
    s = String(s).trim().replace(/[\s_]/g, '').toUpperCase();
    s = s.replace(/^(DW|W|B|DWORD|WORD|BYTE)?#?16#/, '').replace(/^0X/, '').replace(/^H#/, '');
    return s;
  }
  function cleanBin(s) {
    s = String(s).trim().replace(/[\s_]/g, '');
    return s.replace(/^(DW|W|B)?#?2#/i, '').replace(/^0b/i, '');
  }

  /* ================= ① 정수 해석기 ================= */
  // 반환: { u: unsigned 값 } 또는 { err: 문장 }
  function parseInt32(raw, base, bits) {
    var max = bits === 32 ? 4294967295 : Math.pow(2, bits) - 1;
    var s;
    if (base === 'hex') {
      s = cleanHex(raw);
      if (!s) return { err: '값을 입력하세요.' };
      if (!/^[0-9A-F]+$/.test(s)) return { err: '16진수는 0~9, A~F만 씁니다. (W#16#, 16#, 0x 접두사는 자동으로 뺍니다)' };
      if (s.length > bits / 4) return { err: bits + '비트는 16진수 ' + (bits / 4) + '자리까지입니다. 지금 ' + s.length + '자리예요.' };
      return { u: parseInt(s, 16) >>> 0 };
    }
    if (base === 'bin') {
      s = cleanBin(raw);
      if (!s) return { err: '값을 입력하세요.' };
      if (!/^[01]+$/.test(s)) return { err: '2진수는 0과 1만 씁니다.' };
      if (s.length > bits) return { err: bits + '비트는 2진수 ' + bits + '자리까지입니다. 지금 ' + s.length + '자리예요.' };
      return { u: parseInt(s, 2) >>> 0 };
    }
    s = String(raw).trim().replace(/[\s_,]/g, '');
    if (!s) return { err: '값을 입력하세요.' };
    if (!/^[+-]?\d+$/.test(s)) return { err: '10진수는 숫자와 앞의 - 부호만 씁니다.' };
    var n = Number(s);
    var minS = -Math.pow(2, bits - 1);
    if (n < minS || n > max) return { err: bits + '비트 범위(' + minS + ' ~ ' + max + ')를 벗어났습니다.' };
    if (n < 0) n = n + Math.pow(2, bits);
    return { u: n >>> 0 };
  }
  function signedOf(u, bits) {
    var half = Math.pow(2, bits - 1);
    return u >= half ? u - Math.pow(2, bits) : u;
  }
  function bcdOf(u, bits) {
    var h = hexOf(u, bits);
    if (/^[0-9]+$/.test(h)) return { ok: true, v: parseInt(h, 10) };
    // S7 BCD16/BCD32: 최상위 니블 F(1111)는 음수 부호
    if (bits >= 16 && h.charAt(0) === 'F' && /^[0-9]+$/.test(h.slice(1))) return { ok: true, v: -parseInt(h.slice(1), 10), neg: true };
    return { ok: false };
  }
  function swapBytes(u, bits) {
    if (bits === 8) return u;
    if (bits === 16) return (((u & 0xFF) << 8) | ((u >>> 8) & 0xFF)) >>> 0;
    return (((u & 0xFF) << 24) | ((u & 0xFF00) << 8) | ((u >>> 8) & 0xFF00) | ((u >>> 24) & 0xFF)) >>> 0;
  }
  var TYPE_NAME = { 8: ['BYTE', 'SINT', 'USINT'], 16: ['WORD', 'INT', 'UINT'], 32: ['DWORD', 'DINT', 'UDINT'] };

  function calcInt() {
    var base = segVal('cvIntBase', 'cvbase'), bits = Number(segVal('cvIntBits', 'cvbits'));
    var box = $('#cvIntOut'), inp = $('#cvIntIn');
    var r = parseInt32(inp.value, base, bits);
    if (r.err) { inp.setAttribute('aria-invalid', 'true'); box.innerHTML = bad('입력 오류 — ' + r.err); return; }
    inp.removeAttribute('aria-invalid');
    var u = r.u, t = TYPE_NAME[bits], s = signedOf(u, bits), bcd = bcdOf(u, bits);
    var bytes = [];
    for (var i = bits / 8 - 1; i >= 0; i--) bytes.push(pad(((u >>> (i * 8)) & 0xFF).toString(16).toUpperCase(), 2));
    var sw = swapBytes(u, bits);
    var html = '<table class="mini-table cv-table"><tbody>' +
      row(t[0] + ' (16진수)', '<b>16#' + hexOf(u, bits) + '</b>') +
      row(t[2] + ' (부호 없음)', '<b>' + u + '</b>') +
      row(t[1] + ' (부호 있음)', '<b>' + s + '</b>' + (s < 0 ? ' <span class="mini">최상위 비트가 1이라 음수(2의 보수)</span>' : '')) +
      row('2진수', '<code>' + binOf(u, bits) + '</code>') +
      row('BCD', bcd.ok ? '<b>' + bcd.v + '</b>' + (bcd.neg ? ' <span class="mini">최상위 니블 F = 음수 부호</span>' : '') : '<span class="mini">BCD 아님 — A~F 자리가 있어요</span>');
    if (bits > 8) {
      html += row('바이트 (S7 순서)', '<code>' + bytes.join(' ') + '</code> <span class="mini">높은 바이트가 앞(빅 엔디언)</span>') +
        row('바이트를 뒤집으면', '16#' + hexOf(sw, bits) + ' = ' + sw + ' / ' + signedOf(sw, bits) + ' <span class="mini">PC·일부 Modbus 장비 순서</span>');
    }
    html += '</tbody></table>';
    box.innerHTML = html;
  }

  /* ================= ② REAL ↔ HEX ================= */
  var ORDERS = {
    ABCD: [0, 1, 2, 3], // S7 · 빅 엔디언
    CDAB: [2, 3, 0, 1], // 워드 스왑
    BADC: [1, 0, 3, 2], // 바이트 스왑
    DCBA: [3, 2, 1, 0]  // 리틀 엔디언
  };
  function realBytes(f) {
    var dv = new DataView(new ArrayBuffer(4)); dv.setFloat32(0, f, false);
    return [dv.getUint8(0), dv.getUint8(1), dv.getUint8(2), dv.getUint8(3)];
  }
  function bytesHex(b) { return b.map(function (x) { return pad(x.toString(16).toUpperCase(), 2); }).join(''); }
  function reorder(b, ord) { return ORDERS[ord].map(function (i) { return b[i]; }); }
  function fmtReal(f) {
    if (isNaN(f)) return 'NaN (숫자 아님)';
    if (f === Infinity) return '+무한대';
    if (f === -Infinity) return '-무한대';
    var p = Number(f.toPrecision(7));
    return String(p);
  }
  function realKind(b) {
    var exp = ((b[0] & 0x7F) << 1) | (b[1] >> 7);
    var mant = ((b[1] & 0x7F) << 16) | (b[2] << 8) | b[3];
    if (exp === 255) return mant ? '숫자가 아님(NaN) — 값이 아직 안 들어왔거나 0으로 나눈 결과일 수 있어요.' : '무한대 — 0으로 나눈 결과일 수 있어요.';
    if (exp === 0 && mant) return '아주 작은 비정규수 — 0에 가까운 값입니다. 순서를 잘못 골랐을 가능성도 봅니다.';
    return '';
  }

  function calcReal() {
    var mode = segVal('cvRealMode', 'cvrmode'), box = $('#cvRealOut'), inp = $('#cvRealIn');
    var ordSel = $('#cvRealOrd'), lab = $('#cvRealLab');
    lab.textContent = mode === 'r2h' ? 'REAL 값 (10진수)' : '16진수 8자리 (DW#16# 생략 가능)';
    ordSel.parentNode.hidden = mode === 'r2h';
    var b, f, html;
    if (mode === 'r2h') {
      var s = String(inp.value).trim().replace(/,/g, '');
      if (!/^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(s)) { inp.setAttribute('aria-invalid', 'true'); box.innerHTML = bad('입력 오류 — 10진수 실수를 넣으세요. 예: 100.5, -3.2e-4'); return; }
      inp.removeAttribute('aria-invalid');
      f = Number(s);
      b = realBytes(f);
      var stored = Math.fround(f);
      html = '<table class="mini-table cv-table"><tbody>' +
        row('S7 (ABCD)', '<b>DW#16#' + bytesHex(b) + '</b>') +
        row('워드 스왑 (CDAB)', '16#' + bytesHex(reorder(b, 'CDAB'))) +
        row('바이트 스왑 (BADC)', '16#' + bytesHex(reorder(b, 'BADC'))) +
        row('리틀 엔디언 (DCBA)', '16#' + bytesHex(reorder(b, 'DCBA'))) +
        row('Modbus 두 레지스터', '상위 <code>' + bytesHex(b.slice(0, 2)) + '</code> · 하위 <code>' + bytesHex(b.slice(2)) + '</code> (10진 ' + ((b[0] << 8) | b[1]) + ' · ' + ((b[2] << 8) | b[3]) + ')') +
        row('실제 저장되는 값', fmtReal(stored) + (Math.abs(stored - f) > 0 && isFinite(f) ? ' <span class="mini">REAL은 유효숫자 약 7자리라 조금 달라집니다</span>' : '')) +
        '</tbody></table>';
      if (!isFinite(stored)) html += bad('REAL 범위(약 ±3.4×10³⁸)를 넘어 무한대가 됩니다.');
      box.innerHTML = html;
      return;
    }
    var h = cleanHex(inp.value);
    if (!/^[0-9A-F]{8}$/.test(h)) { inp.setAttribute('aria-invalid', 'true'); box.innerHTML = bad('입력 오류 — 16진수 8자리(0~9, A~F)를 넣으세요. 지금 ' + h.length + '자리예요.'); return; }
    inp.removeAttribute('aria-invalid');
    var raw = [0, 2, 4, 6].map(function (i) { return parseInt(h.substr(i, 2), 16); });
    var ord = ordSel.value;
    // 입력이 ord 순서로 받은 바이트라고 보고 ABCD로 되돌림
    var idx = ORDERS[ord];
    b = [0, 0, 0, 0];
    for (var i = 0; i < 4; i++) b[idx[i]] = raw[i];
    var dv = new DataView(new ArrayBuffer(4));
    b.forEach(function (x, i) { dv.setUint8(i, x); });
    f = dv.getFloat32(0, false);
    var kind = realKind(b);
    html = '<div>REAL = <b>' + fmtReal(f) + '</b></div>' + (kind ? '<div>' + bad(kind) + '</div>' : '') +
      '<table class="mini-table cv-table"><tbody>' +
      row('S7 순서로 바꾼 값', 'DW#16#' + bytesHex(b)) +
      row('같은 비트를 DINT로', String(dv.getInt32(0, false))) +
      '</tbody></table>' +
      '<p class="mini">다른 순서로 읽으면: ' + Object.keys(ORDERS).filter(function (o) { return o !== ord; }).map(function (o) {
        var ix = ORDERS[o], bb = [0, 0, 0, 0];
        for (var k = 0; k < 4; k++) bb[ix[k]] = raw[k];
        var d = new DataView(new ArrayBuffer(4)); bb.forEach(function (x, k) { d.setUint8(k, x); });
        return o + ' ' + esc(fmtReal(d.getFloat32(0, false)));
      }).join(' · ') + '</p>';
    box.innerHTML = html;
  }

  /* ================= ③ S5TIME ================= */
  var S5_BASE = [10, 100, 1000, 10000]; // ms
  var S5_BASE_LABEL = ['10ms', '100ms', '1s', '10s'];
  function fmtDur(ms) {
    var h = Math.floor(ms / 3600000); ms -= h * 3600000;
    var m = Math.floor(ms / 60000); ms -= m * 60000;
    var s = Math.floor(ms / 1000); ms -= s * 1000;
    var out = 'S5T#';
    if (h) out += h + 'H';
    if (m) out += m + 'M';
    if (s) out += s + 'S';
    if (ms) out += ms + 'MS';
    if (out === 'S5T#') out += '0MS';
    return out;
  }
  function calcS5() {
    var mode = segVal('cvS5Mode', 'cvs5'), box = $('#cvS5Out'), inp = $('#cvS5In'), lab = $('#cvS5Lab');
    lab.textContent = mode === 'dec' ? 'S5TIME 값 (W#16# 4자리)' : '시간 (초, 소수 가능)';
    if (mode === 'dec') {
      var h = cleanHex(inp.value);
      if (!/^[0-9A-F]{1,4}$/.test(h)) { inp.setAttribute('aria-invalid', 'true'); box.innerHTML = bad('입력 오류 — 16진수 4자리까지 넣으세요. 예: 2127, W#16#1050'); return; }
      h = pad(h, 4);
      var w = parseInt(h, 16);
      var tb = (w >> 12) & 3, top = (w >> 14) & 3, bcd = h.slice(1);
      if (!/^[0-9]{3}$/.test(bcd)) { inp.setAttribute('aria-invalid', 'true'); box.innerHTML = bad('입력 오류 — 뒤 세 자리는 BCD라 0~9만 와야 합니다. 지금 ' + bcd + '예요.'); return; }
      inp.removeAttribute('aria-invalid');
      var cnt = parseInt(bcd, 10), ms = cnt * S5_BASE[tb];
      box.innerHTML = '<div><b>' + fmtDur(ms) + '</b> = ' + (ms / 1000) + '초</div>' +
        '<table class="mini-table cv-table"><tbody>' +
        row('시간 단위 (비트 13·12)', S5_BASE_LABEL[tb] + ' (' + (tb >> 1) + (tb & 1) + ')') +
        row('시간 값 (BCD 0~999)', String(cnt)) +
        row('2진수', '<code>' + binOf(w, 16) + '</code>') +
        '</tbody></table>' + (top ? bad('비트 15·14가 0이 아니에요. TIA는 이 두 비트를 무시하지만 값이 잘못 들어왔을 수 있어요.') : '');
      return;
    }
    var s = String(inp.value).trim().replace(/,/g, '');
    if (!/^\d+(\.\d+)?$/.test(s)) { inp.setAttribute('aria-invalid', 'true'); box.innerHTML = bad('입력 오류 — 0 이상의 초를 숫자로 넣으세요. 예: 90, 2.5'); return; }
    inp.removeAttribute('aria-invalid');
    var msIn = Math.round(Number(s) * 1000);
    if (msIn > 9990000) { box.innerHTML = bad('S5TIME 최대값은 9,990초(S5T#2H46M30S)입니다. 더 긴 시간은 IEC 타이머(TIME)를 씁니다.'); return; }
    for (var t = 0; t < 4; t++) {
      var c = Math.round(msIn / S5_BASE[t]);
      if (c <= 999) {
        var real = c * S5_BASE[t];
        var word = (t << 12) | parseInt(String(c), 16);
        box.innerHTML = '<div><b>W#16#' + hexOf(word, 16) + '</b> · ' + fmtDur(real) + '</div>' +
          '<table class="mini-table cv-table"><tbody>' +
          row('시간 단위', S5_BASE_LABEL[t] + ' <span class="mini">맞출 수 있는 가장 작은 단위</span>') +
          row('시간 값 (BCD)', String(c)) +
          '</tbody></table>' +
          (real !== msIn ? bad('정확히 ' + (msIn / 1000) + '초는 못 만들어서 ' + (real / 1000) + '초로 맞췄어요.') : '');
        return;
      }
    }
  }

  /* ================= ④ PROFINET 장치 이름 ================= */
  function checkPnName(name) {
    var errs = [], warns = [];
    if (!name) return { errs: ['이름을 입력하세요.'], warns: [] };
    if (name.length > 240) errs.push('전체 길이는 240자까지입니다. 지금 ' + name.length + '자예요.');
    else if (name.length > 63) warns.push('63자를 넘었어요. 일부 장비(예: S7-1200 구형)는 63자까지만 받습니다.');
    if (/[A-Z]/.test(name)) errs.push('대문자가 있어요. 장치 이름은 소문자만 씁니다. TIA는 이런 이름을 자동으로 바꾼 "변환된 이름"을 장치에 씁니다.');
    var badCh = name.replace(/[a-zA-Z0-9.\-]/g, '');
    if (badCh) errs.push('쓸 수 없는 글자: ' + Array.from(new Set(badCh.split(''))).map(function (c) { return c === ' ' ? '(공백)' : c; }).join(' ') + ' — 소문자 a~z, 숫자, 하이픈(-), 마침표(.)만 됩니다. 밑줄(_)도 안 됩니다.');
    if (/^[-.]|[-.]$/.test(name)) errs.push('이름 맨 앞이나 맨 끝에 하이픈(-)이나 마침표(.)를 둘 수 없어요.');
    if (/\.\./.test(name)) errs.push('마침표를 연달아 쓸 수 없어요(빈 구간).');
    var labs = name.split('.');
    labs.forEach(function (lab, i) {
      if (lab.length > 63) errs.push('마침표 사이 한 구간 "' + lab.slice(0, 20) + '…"이 63자를 넘었어요.');
      else if (lab && ((i > 0 && /^-/.test(lab)) || (i < labs.length - 1 && /-$/.test(lab)))) errs.push('구간 "' + lab + '"이 하이픈으로 시작하거나 끝나요.');
    });
    if (/^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(name)) errs.push('n.n.n.n 모양(IP 주소처럼 보이는 이름)은 쓸 수 없어요.');
    if (/^port-\d{3}(-\d{5})?(\.|$)/i.test(name)) errs.push('"port-xyz" 또는 "port-xyz-abcde"로 시작하는 이름은 쓸 수 없어요(포트 이름과 겹침).');
    return { errs: errs, warns: warns };
  }
  function suggestPn(name) {
    var s = name.toLowerCase().replace(/[_\s]+/g, '-').replace(/[^a-z0-9.\-]/g, '').replace(/-+/g, '-').replace(/\.+/g, '.');
    s = s.split('.').map(function (l) { return l.replace(/^-+|-+$/g, '').slice(0, 63); }).filter(Boolean).join('.');
    if (/^port-\d{3}/.test(s)) s = 'dev-' + s;
    if (/^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(s)) s = 'dev-' + s.replace(/\./g, '-');
    return s.slice(0, 240);
  }
  function calcPn() {
    var inp = $('#cvPnIn'), box = $('#cvPnOut'), name = inp.value.trim();
    var r = checkPnName(name);
    if (!r.errs.length) {
      inp.removeAttribute('aria-invalid');
      box.innerHTML = '<div><b>쓸 수 있는 이름이에요.</b> ' + name.length + '자</div>' +
        (r.warns.length ? '<div>' + bad(r.warns.join(' ')) + '</div>' : '') +
        '<p class="mini">TIA 프로젝트의 이름과 장치에 할당한 이름이 한 글자라도 다르면 BF가 깜박이고 IP가 내려오지 않아요.</p>';
      return;
    }
    inp.setAttribute('aria-invalid', 'true');
    var sg = suggestPn(name), sgOk = sg && !checkPnName(sg).errs.length;
    box.innerHTML = '<ul class="cv-list">' + r.errs.map(function (e) { return '<li>' + bad(e) + '</li>'; }).join('') + '</ul>' +
      (sgOk && sg !== name ? '<div>이렇게 고치면 돼요: <b><code>' + esc(sg) + '</code></b></div>' : '');
  }

  /* ================= ⑤ IP · 서브넷 ================= */
  function parseIp(s) {
    s = String(s).trim();
    var m = s.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
    if (!m) return null;
    var p = m.slice(1).map(Number);
    if (p.some(function (x) { return x > 255; })) return null;
    return ((p[0] << 24) | (p[1] << 16) | (p[2] << 8) | p[3]) >>> 0;
  }
  function ipStr(n) { return [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join('.'); }
  function parseMask(s) {
    s = String(s).trim().replace(/^\//, '');
    if (/^\d{1,2}$/.test(s)) {
      var p = Number(s); if (p > 32) return null;
      return { m: p === 0 ? 0 : (0xFFFFFFFF << (32 - p)) >>> 0, p: p };
    }
    var n = parseIp(s); if (n === null) return null;
    var inv = (~n) >>> 0;
    if ((inv & (inv + 1)) !== 0) return { err: true };
    var c = 0, x = n; while (x) { c += x & 1; x >>>= 1; }
    return { m: n, p: c };
  }
  function ipNote(n, label) {
    var a = n >>> 24;
    if (n === 0) return label + ' 0.0.0.0 — 아직 IP가 없어요. PROFINET 장치는 이름이 맞아야 컨트롤러가 IP를 줍니다.';
    if (a === 169 && ((n >>> 16) & 255) === 254) return label + ' 169.254.x.x — 자동 사설 주소예요. PC 랜카드에 고정 IP를 넣지 않았거나 DHCP를 못 받은 상태입니다.';
    if (a === 127) return label + ' 127.x.x.x — 자기 자신(루프백) 주소라 장비에 쓸 수 없어요.';
    if (a >= 224) return label + ' ' + ipStr(n) + ' — 멀티캐스트·예약 대역이라 장비에 쓸 수 없어요.';
    return '';
  }
  function calcIp() {
    var a = parseIp($('#cvIpA').value), b = parseIp($('#cvIpB').value), mk = parseMask($('#cvIpM').value);
    var box = $('#cvIpOut');
    if (a === null) { box.innerHTML = bad('입력 오류 — 장비 IP를 192.168.0.1 모양으로 넣으세요.'); return; }
    if (!mk) { box.innerHTML = bad('입력 오류 — 서브넷 마스크를 255.255.255.0 또는 24 모양으로 넣으세요.'); return; }
    if (mk.err) { box.innerHTML = bad('입력 오류 — 이 마스크는 1이 앞에서부터 이어지지 않아 쓸 수 없어요. 예: 255.255.255.0'); return; }
    var m = mk.m, net = (a & m) >>> 0, bc = (net | (~m >>> 0)) >>> 0;
    var hosts = mk.p >= 31 ? (mk.p === 32 ? 1 : 2) : Math.pow(2, 32 - mk.p) - 2;
    var notes = [];
    var na = ipNote(a, '장비'); if (na) notes.push(na);
    if (mk.p < 31 && (a === net || a === bc)) notes.push('장비 IP가 네트워크 주소나 브로드캐스트 주소와 같아 쓸 수 없어요.');
    var html = '<table class="mini-table cv-table"><tbody>' +
      row('네트워크', ipStr(net) + ' /' + mk.p) +
      row('마스크', ipStr(m)) +
      row('쓸 수 있는 주소', mk.p >= 31 ? ipStr(net) + ' ~ ' + ipStr(bc) : ipStr(net + 1) + ' ~ ' + ipStr(bc - 1) + ' (' + hosts.toLocaleString('ko-KR') + '개)') +
      row('브로드캐스트', ipStr(bc));
    var verdict = '';
    if (b !== null) {
      var nb = ipNote(b, 'PC'); if (nb) notes.push(nb);
      var same = ((b & m) >>> 0) === net;
      html += row('PC·상대 IP', ipStr(b));
      if (a === b) verdict = '<div>' + bad('두 IP가 같아요. IP 충돌로 둘 다 통신이 끊길 수 있어요.') + '</div>';
      else if (same) {
        verdict = '<div><b>같은 망이에요.</b> 케이블·방화벽·장치 이름을 다음으로 확인하세요.</div>';
        if (mk.p < 31 && (b === net || b === bc)) notes.push('PC IP가 네트워크 주소나 브로드캐스트 주소와 같아요.');
      } else {
        var sug = null;
        [100, 101, 10, 2, 1].some(function (off) { var c = net + off; if (c < bc && c !== a) { sug = c; return true; } return false; });
        verdict = '<div>' + bad('다른 망이에요. 라우터 없이는 서로 보이지 않아요.') + '</div>' +
          (sug !== null ? '<div class="mini">PC 랜카드를 예를 들어 <b>' + ipStr(sug) + '</b>, 마스크 <b>' + ipStr(m) + '</b>로 바꾸면 같은 망이 돼요. 같은 IP를 쓰는 다른 장비가 없는지 먼저 확인하세요.</div>' : '');
      }
    } else if ($('#cvIpB').value.trim()) {
      verdict = '<div>' + bad('PC·상대 IP 모양이 잘못됐어요.') + '</div>';
    }
    html += '</tbody></table>';
    box.innerHTML = verdict + html + (notes.length ? '<ul class="cv-list">' + notes.map(function (n) { return '<li>' + bad(n) + '</li>'; }).join('') + '</ul>' : '');
  }

  /* ================= 화면 만들기 ================= */
  function build() {
    var host = $('#convHost');
    if (!host || host.getAttribute('data-built') === '1') return;
    host.setAttribute('data-built', '1');
    host.innerHTML =
      '<div class="calc-grid">' +
      '<div class="card-panel calc-card" id="cvInt">' +
      '  <h3>① 정수 · WORD 해석 <span class="src-tag">INT · DINT · BCD</span></h3>' +
      '  <p class="mini">모니터 테이블의 16#FFFE가 몇인지, 음수인지, BCD인지 한 번에 봅니다. W#16#·DW#16#·16#·0x 접두사는 그대로 붙여 넣어도 됩니다.</p>' +
      '  <div class="cv-segs">' + seg('cvIntBase', 'cvbase', [['hex', 'HEX'], ['dec', 'DEC'], ['bin', 'BIN']], 'hex') +
      seg('cvIntBits', 'cvbits', [['8', 'BYTE'], ['16', 'WORD'], ['32', 'DWORD']], '16') + '</div>' +
      '  <div class="calc-fields"><label>값 <input id="cvIntIn" type="text" value="FFFE" spellcheck="false" autocomplete="off" inputmode="text"></label></div>' +
      '  <div class="calc-out" id="cvIntOut" aria-live="polite"></div>' +
      '</div>' +
      '<div class="card-panel calc-card" id="cvReal">' +
      '  <h3>② REAL ↔ HEX <span class="src-tag">IEEE 754 · Modbus 순서</span></h3>' +
      '  <p class="mini">DB의 REAL을 16진수로, 또는 Modbus·HMI에서 읽은 두 레지스터를 실수로 바꿉니다. 값이 이상하면 순서(워드 스왑)부터 의심하세요.</p>' +
      '  <div class="cv-segs">' + seg('cvRealMode', 'cvrmode', [['h2r', 'HEX → REAL'], ['r2h', 'REAL → HEX']], 'h2r') + '</div>' +
      '  <div class="calc-fields">' +
      '    <label><span id="cvRealLab">16진수 8자리</span> <input id="cvRealIn" type="text" value="42C80000" spellcheck="false" autocomplete="off"></label>' +
      '    <label>받은 순서 <select id="cvRealOrd"><option value="ABCD">ABCD · S7 기본</option><option value="CDAB">CDAB · 워드 스왑</option><option value="BADC">BADC · 바이트 스왑</option><option value="DCBA">DCBA · 리틀 엔디언</option></select></label>' +
      '  </div>' +
      '  <div class="calc-out" id="cvRealOut" aria-live="polite"></div>' +
      '</div>' +
      '</div>' +
      '<div class="calc-grid">' +
      '<div class="card-panel calc-card" id="cvS5">' +
      '  <h3>③ S5TIME 해석 · 만들기 <span class="src-tag">S7-300/400 타이머</span></h3>' +
      '  <p class="mini">S_ODT 같은 옛 타이머의 W#16# 값을 시간으로, 또는 원하는 시간을 S5TIME 값으로 바꿉니다. 앞 1자리는 시간 단위, 뒤 3자리는 BCD입니다.</p>' +
      '  <div class="cv-segs">' + seg('cvS5Mode', 'cvs5', [['dec', 'W#16# → 시간'], ['enc', '시간 → W#16#']], 'dec') + '</div>' +
      '  <div class="calc-fields"><label><span id="cvS5Lab">S5TIME 값</span> <input id="cvS5In" type="text" value="2127" spellcheck="false" autocomplete="off"></label></div>' +
      '  <div class="calc-out" id="cvS5Out" aria-live="polite"></div>' +
      '  <p class="mini">시간 단위: 0 = 10ms · 1 = 100ms · 2 = 1s · 3 = 10s. 최대 S5T#2H46M30S(9,990초).</p>' +
      '</div>' +
      '<div class="card-panel calc-card" id="cvPn">' +
      '  <h3>④ PROFINET 장치 이름 검사 <span class="src-tag">PROFINET 이름 규칙</span></h3>' +
      '  <p class="mini">할당하기 전에 이름이 규칙에 맞는지 봅니다. 틀린 곳과 고친 예를 함께 보여줍니다.</p>' +
      '  <div class="calc-fields"><label>장치 이름 <input id="cvPnIn" type="text" value="G120_Conveyor 1" spellcheck="false" autocomplete="off" autocapitalize="off"></label></div>' +
      '  <div class="calc-out" id="cvPnOut" aria-live="polite"></div>' +
      '  <p class="mini">규칙: 소문자·숫자·하이픈·마침표만, 전체 240자·구간당 63자 이하, 앞뒤에 -·. 금지, n.n.n.n 모양과 port-xyz로 시작하는 이름 금지.</p>' +
      '</div>' +
      '</div>' +
      '<div class="card-panel calc-card" id="cvIp">' +
      '  <h3>⑤ IP · 서브넷 같은 망 확인 <span class="src-tag">노트북 ↔ PLC 접속</span></h3>' +
      '  <p class="mini">노트북에서 PLC가 안 보일 때, 두 IP가 같은 망인지와 쓸 수 있는 주소 범위를 봅니다. 다른 망이면 PC에 넣을 주소 예를 알려줍니다.</p>' +
      '  <div class="calc-fields">' +
      '    <label>장비 IP (PLC·드라이브) <input id="cvIpA" type="text" value="192.168.0.1" inputmode="decimal" autocomplete="off"></label>' +
      '    <label>서브넷 마스크 <input id="cvIpM" type="text" value="255.255.255.0" inputmode="decimal" autocomplete="off"></label>' +
      '    <label>PC·상대 IP (선택) <input id="cvIpB" type="text" value="192.168.1.10" inputmode="decimal" autocomplete="off"></label>' +
      '  </div>' +
      '  <div class="calc-out" id="cvIpOut" aria-live="polite"></div>' +
      '</div>' +
      '<p class="mini">값 변환과 검사는 이 기기 브라우저 안에서만 합니다. 실제 장비의 데이터 형식·바이트 순서·주소 규칙은 해당 장비 매뉴얼을 함께 확인하세요.</p>';

    bindSeg('cvIntBase', 'cvbase', calcInt);
    bindSeg('cvIntBits', 'cvbits', calcInt);
    bindSeg('cvRealMode', 'cvrmode', function () {
      var m = segVal('cvRealMode', 'cvrmode');
      $('#cvRealIn').value = m === 'r2h' ? '100' : '42C80000';
      calcReal();
    });
    bindSeg('cvS5Mode', 'cvs5', function () {
      var m = segVal('cvS5Mode', 'cvs5');
      $('#cvS5In').value = m === 'dec' ? '2127' : '90';
      calcS5();
    });
    $('#cvIntIn').addEventListener('input', calcInt);
    $('#cvRealIn').addEventListener('input', calcReal);
    $('#cvRealOrd').addEventListener('change', calcReal);
    $('#cvS5In').addEventListener('input', calcS5);
    $('#cvPnIn').addEventListener('input', calcPn);
    ['cvIpA', 'cvIpB', 'cvIpM'].forEach(function (id) { $('#' + id).addEventListener('input', calcIp); });
    calcInt(); calcReal(); calcS5(); calcPn(); calcIp();
  }

  // 시험용으로 계산 함수 노출
  window.PDConv = {
    parseInt32: parseInt32, signedOf: signedOf, bcdOf: bcdOf, swapBytes: swapBytes,
    realBytes: realBytes, checkPnName: checkPnName, suggestPn: suggestPn,
    parseIp: parseIp, parseMask: parseMask, build: build
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build);
  else build();
})();
