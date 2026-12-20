/* PLC 닥터 — 드라이브 패밀리별 반응·확인 표 & r0949 fault value 비트 해석기 (2026-12-21)
   모든 내용은 assets/drivecodes.js(공식 List Manual 파싱본)에서 그대로 뽑아 화면에 보여줍니다. */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var LANGS = { v20: 'V20', g120c: 'G120C', g120: 'G120', s120: 'S120', s210: 'S210', v90: 'V90' };
  var ORDER = ['v20', 'g120c', 'g120', 's120', 's210', 'v90'];
  var CODES = (window.DRIVE_CODES || []).slice();
  var esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  function topOf(map, n) {
    return Object.keys(map).sort(function (a, b) { return map[b] - map[a]; }).slice(0, n);
  }
  function isDrive(c) {
    return (c.models || []).some(function (m) { return ORDER.indexOf(m) > -1; });
  }

  /* ---------- 패밀리별 반응·확인 요약 ---------- */
  function renderFamilyTable() {
    var host = $('#familyTable');
    if (!host) return;
    var rows = ORDER.map(function (m) {
      var list = CODES.filter(function (c) { return c.per && c.per[m]; });
      var rx = {}, ack = {};
      list.forEach(function (c) {
        var p = c.per[m];
        var r = p.rx || c.react || '-';
        var a = p.ack || c.ack || '-';
        rx[r] = (rx[r] || 0) + 1;
        ack[a] = (ack[a] || 0) + 1;
      });
      var topRx = topOf(rx, 2).filter(function (x) { return x && x !== '-'; });
      var topAck = topOf(ack, 2).filter(function (x) { return x && x !== '-'; });
      var samples = list.slice(0, 3).map(function (c) { return '<span class="code">' + esc((c.codes || [])[0] || '') + '</span>'; }).join(' ');
      return '<tr><th scope="row"><b>' + LANGS[m] + '</b></th>' +
        '<td>' + list.length + '개</td>' +
        '<td>' + (topRx.length ? topRx.map(function (r) { return esc(r) + ' <span class="faint">(' + rx[r] + ')</span>'; }).join('<br>') : '<span class="faint">—</span>') + '</td>' +
        '<td>' + (topAck.length ? topAck.map(function (a) { return esc(a) + ' <span class="faint">(' + ack[a] + ')</span>'; }).join('<br>') : '<span class="faint">—</span>') + '</td>' +
        '<td>' + (samples || '<span class="faint">—</span>') + '</td></tr>';
    }).join('');
    host.innerHTML = '<table class="d-table d-family-table"><thead><tr><th scope="col">패밀리</th><th scope="col">수록 코드</th><th scope="col">대표 반응(rx)</th><th scope="col">대표 확인(ack)</th><th scope="col">코드 예</th></tr></thead><tbody>' + rows + '</tbody></table>';
  }

  /* ---------- r0949 비트 정의 파싱 ---------- */
  var DEFS = [];      // {id, code, title, model, bits:[{n, text}], raw}
  function parseBitsFromText(text) {
    if (!text) return [];
    var idx = text.search(/r0949/i);
    if (idx < 0) return [];
    var tail = text.slice(idx);
    var re = /Bit\s+(\d+)\s*(?:=|:)?\s*/g;
    var marks = [], m;
    while ((m = re.exec(tail)) !== null) marks.push({ bit: parseInt(m[1], 10), start: m.index + m[0].length, at: m.index });
    if (!marks.length) return [];
    var bits = [], seen = {};
    marks.forEach(function (mk, i) {
      var end = i + 1 < marks.length ? marks[i + 1].at : tail.length;
      var txt = tail.slice(mk.start, end).replace(/\s+/g, ' ').trim();
      // 다음 문장 구분(Note:, See also:, 주의)이 나오면 그 앞까지만
      txt = txt.replace(/\s*(?:Note:|See also:|참고:)\s*/i, ' ').replace(/[.;]\s*$/, '').trim();
      if (!txt || txt.length > 180) txt = txt.slice(0, 180);
      if (seen[mk.bit]) return;
      seen[mk.bit] = 1;
      bits.push({ n: mk.bit, text: txt });
    });
    bits.sort(function (a, b) { return a.n - b.n; });
    return bits;
  }
  function buildDefs() {
    DEFS = [];
    CODES.forEach(function (c) {
      var best = null;
      ORDER.forEach(function (m) {
        var p = c.per && c.per[m];
        if (!p || !p.c) return;
        var bits = parseBitsFromText(p.c);
        if (bits.length && (!best || bits.length > best.bits.length)) best = { bits: bits, model: m, raw: p.c };
      });
      if (best) {
        DEFS.push({
          id: c.id, code: (c.codes || [])[0] || '', title: c.title || '', slug: c.slug || '',
          model: best.model, bits: best.bits, raw: best.raw
        });
      }
    });
  }
  function renderBitTool() {
    var sel = $('#bitCode');
    if (!sel) return;
    sel.innerHTML = DEFS.map(function (d) {
      return '<option value="' + esc(d.id) + '">' + esc(d.code) + ' — ' + esc(d.title) + ' (' + LANGS[d.model] + ', ' + d.bits.length + '비트)</option>';
    }).join('');
    sel.value = DEFS[0] ? DEFS[0].id : '';
  }
  var bitBase = 'auto';
  function parseValue(raw) {
    var s = String(raw || '').trim().replace(/_/g, '').replace(/\s+/g, '');
    if (!s) return null;
    var neg = false;
    if (s[0] === '-') { neg = true; s = s.slice(1); }
    var v;
    if (bitBase === '16' || /^0x/i.test(s)) v = parseInt(s.replace(/^0x/i, ''), 16);
    else if (bitBase === '2' || /^0b/i.test(s)) v = parseInt(s.replace(/^0b/i, ''), 2);
    else if (bitBase === '10') v = parseInt(s, 10);
    else {
      if (/^[01]+$/.test(s)) v = parseInt(s, 2);
      else if (/^\d+$/.test(s)) v = parseInt(s, 10);
      else v = parseInt(s, 16);
    }
    if (!isFinite(v) || v < 0) return null;
    if (neg) v = (0x10000 - (v & 0xFFFF)) & 0xFFFF; // 16비트 2의 보수
    return v;
  }
  function renderBitOut() {
    var out = $('#bitOut'), bitsEl = $('#bitBits'), hint = $('#bitHint');
    if (!out) return;
    var def = DEFS.filter(function (d) { return d.id === ($('#bitCode') || {}).value; })[0];
    var raw = ($('#bitVal') || {}).value || '';
    if (!def) { out.textContent = '비트 정의가 있는 고장 코드가 없습니다.'; bitsEl.innerHTML = ''; return; }
    if (!raw.trim()) {
      out.innerHTML = '<span class="faint">값을 넣으면 켜진 비트를 풀어줍니다.</span>';
      bitsEl.innerHTML = '';
      if (hint) hint.textContent = '';
      return;
    }
    var v = parseValue(raw);
    if (v == null) {
      out.innerHTML = '<span style="color:var(--danger)">값을 읽을 수 없어요. 10진수(예: 256), 0x0101, 0b100000000 형식으로 넣어 주세요.</span>';
      bitsEl.innerHTML = '';
      return;
    }
    var width = v > 0xFFFF ? 32 : 16;
    var bin = (v >>> 0).toString(2).padStart(width, '0').slice(-width);
    var grouped = bin.match(/.{4}/g).join(' ');
    out.innerHTML = '<div class="bit-num"><b>' + v + '</b> <span class="faint">= 0x' + v.toString(16).toUpperCase() + ' = 0b' + bin + '</span></div>' +
      '<div class="bit-str" aria-label="2진 비트 배열">' + grouped + '</div>';
    var setBits = [];
    for (var i = 0; i < width; i++) if ((v & (1 << i)) !== 0 || (i >= 31 && v >= Math.pow(2, i))) setBits.push(i);
    var byNum = {};
    def.bits.forEach(function (b) { byNum[b.n] = b.text; });
    var html = '';
    if (!setBits.length) {
      html += '<p class="bit-zero">켜진 비트가 없어요(값 0). 매뉴얼에 따라 “0 = 어느 위상인지 인식 불가”처럼 쓰이는 경우가 있어요.</p>';
    } else {
      html += '<ul class="bit-list">' + setBits.map(function (n) {
        var txt = byNum[n];
        return '<li class="' + (txt ? 'on' : 'extra') + '"><b>Bit ' + n + '</b> <span>' + (txt ? esc(txt) : '이 코드의 매뉴얼 비트 정의에 없음 — 매뉴얼 원문을 확인하세요.') + '</span></li>';
      }).join('') + '</ul>';
    }
    var others = def.bits.filter(function (b) { return setBits.indexOf(b.n) === -1; });
    if (others.length) {
      html += '<details class="bit-all"><summary>이 코드에 정의된 전체 비트 보기 (' + def.bits.length + '개)</summary><ul class="bit-ref">' + def.bits.map(function (b) {
        return '<li><b>Bit ' + b.n + '</b> <span>' + esc(b.text) + '</span></li>';
      }).join('') + '</ul></details>';
    }
    bitsEl.innerHTML = html;
    if (hint) {
      hint.innerHTML = '기준: ' + esc(def.code) + ' ' + esc(def.title) + ' (' + LANGS[def.model] + ' 매뉴얼) · ' +
        '<a href="./code/' + esc(def.slug || def.code.toLowerCase()) + '/">코드 페이지</a>에서 원문·조치를 볼 수 있어요.';
    }
  }
  function hookBitTool() {
    var sel = $('#bitCode'), val = $('#bitVal');
    if (!sel) return;
    sel.addEventListener('change', renderBitOut);
    if (val) val.addEventListener('input', renderBitOut);
    $$('#bitBase button').forEach(function (b) {
      b.addEventListener('click', function () {
        $$('#bitBase button').forEach(function (x) { x.classList.remove('is-on'); });
        b.classList.add('is-on');
        bitBase = b.getAttribute('data-base') || 'auto';
        renderBitOut();
      });
    });
  }

  function init() {
    buildDefs();
    renderFamilyTable();
    renderBitTool();
    hookBitTool();
    renderBitOut();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
