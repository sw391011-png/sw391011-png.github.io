/* 오프라인 QR 코드 생성기 — 외부 요청 없이 브라우저에서 바로 SVG/Canvas로 그립니다. (2026-12-08)
   - 바이트 모드(UTF-8), 오류정정 M, 버전 1~15 자동 선택, 마스크 8종 중 패널티 최소 선택
   - 사용: HubQR.svg("https://...", {size:220})  ·  HubQR.draw(canvasEl, "https://...")
   - 참고: QR Code 규격(ISO/IEC 18004)의 표준 표와 계산식을 그대로 구현했습니다. */
(function () {
  "use strict";

  /* 버전별 전체 코드워드 수 */
  var TOTAL_CW = [26, 44, 70, 100, 134, 172, 196, 242, 292, 346, 404, 466, 532, 581, 655];
  /* 오류정정 M: [블록당 EC 코드워드, 그룹1 블록수, 그룹1 데이터, 그룹2 블록수, 그룹2 데이터] */
  var ECC_M = {
    1:  [10, 1, 16, 0, 0],
    2:  [16, 1, 28, 0, 0],
    3:  [26, 1, 44, 0, 0],
    4:  [18, 2, 32, 0, 0],
    5:  [24, 2, 43, 0, 0],
    6:  [16, 4, 27, 0, 0],
    7:  [18, 4, 31, 0, 0],
    8:  [22, 2, 38, 2, 39],
    9:  [22, 3, 36, 2, 37],
    10: [26, 4, 43, 1, 44],
    11: [30, 1, 50, 4, 51],
    12: [22, 6, 36, 2, 37],
    13: [22, 8, 37, 1, 38],
    14: [24, 4, 40, 5, 41],
    15: [24, 5, 41, 5, 42]
  };
  var ALIGN = {
    1: [], 2: [6, 18], 3: [6, 22], 4: [6, 26], 5: [6, 30], 6: [6, 34], 7: [6, 22, 38],
    8: [6, 24, 42], 9: [6, 26, 46], 10: [6, 28, 50], 11: [6, 30, 54], 12: [6, 32, 58],
    13: [6, 34, 62], 14: [6, 26, 46, 66], 15: [6, 26, 48, 70]
  };

  /* ── GF(256) ── */
  var EXP = new Array(512), LOG = new Array(256);
  (function () {
    var x = 1;
    for (var i = 0; i < 255; i++) {
      EXP[i] = x;
      LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (var j = 255; j < 512; j++) EXP[j] = EXP[j - 255];
  })();
  function gmul(a, b) {
    if (a === 0 || b === 0) return 0;
    return EXP[LOG[a] + LOG[b]];
  }
  function rsGenerator(n) {
    var poly = [1];
    for (var i = 0; i < n; i++) {
      var next = new Array(poly.length + 1).fill(0);
      for (var j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gmul(poly[j], EXP[i]);
      }
      poly = next;
    }
    return poly;
  }
  function rsRemainder(data, ecLen) {
    var gen = rsGenerator(ecLen);
    var res = data.slice(0);
    for (var i = 0; i < data.length; i++) {
      var factor = res[i];
      if (factor === 0) continue;
      for (var j = 0; j < gen.length; j++) {
        res[i + j] ^= gmul(gen[j], factor);
      }
    }
    return res.slice(data.length);
  }

  /* ── UTF-8 ── */
  function utf8(str) {
    var out = [];
    for (var i = 0; i < str.length; i++) {
      var c = str.charCodeAt(i);
      if (c < 0x80) out.push(c);
      else if (c < 0x800) {
        out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
      } else if (c >= 0xd800 && c <= 0xdbff && i + 1 < str.length) {
        var c2 = str.charCodeAt(i + 1);
        var cp = 0x10000 + ((c - 0xd800) << 10) + (c2 - 0xdc00);
        out.push(0xf0 | (cp >> 18), 0x80 | ((cp >> 12) & 63), 0x80 | ((cp >> 6) & 63), 0x80 | (cp & 63));
        i++;
      } else {
        out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
      }
    }
    return out;
  }

  function dataCapacityBits(ver) {
    var e = ECC_M[ver];
    var countBits = ver < 10 ? 8 : 16;
    var dataCw = e[1] * e[2] + e[3] * e[4];
    return dataCw * 8 - 4 - countBits;
  }

  /* ── 비트스트림 ── */
  function buildCodewords(text, ver) {
    var bytes = utf8(text);
    var e = ECC_M[ver];
    var dataCw = e[1] * e[2] + e[3] * e[4];
    var bits = [];
    function push(val, len) {
      for (var i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
    }
    push(4, 4);                                  /* 바이트 모드 */
    push(bytes.length, ver < 10 ? 8 : 16);
    for (var i = 0; i < bytes.length; i++) push(bytes[i], 8);
    var cap = dataCw * 8;
    var term = Math.min(4, cap - bits.length);
    push(0, term);
    while (bits.length % 8 !== 0) bits.push(0);
    var cw = [];
    for (var k = 0; k < bits.length; k += 8) {
      var b = 0;
      for (var m = 0; m < 8; m++) b = (b << 1) | bits[k + m];
      cw.push(b);
    }
    var pad = [0xec, 0x11], p = 0;
    while (cw.length < dataCw) cw.push(pad[p++ % 2]);
    return cw;
  }

  function interleave(dataCw, ver) {
    var e = ECC_M[ver];
    var ecLen = e[0], g1 = e[1], d1 = e[2], g2 = e[3], d2 = e[4];
    var blocks = [], pos = 0;
    for (var i = 0; i < g1; i++) {
      var d = dataCw.slice(pos, pos + d1);
      pos += d1;
      blocks.push({ data: d, ec: rsRemainder(d, ecLen) });
    }
    for (var j = 0; j < g2; j++) {
      var d2b = dataCw.slice(pos, pos + d2);
      pos += d2;
      blocks.push({ data: d2b, ec: rsRemainder(d2b, ecLen) });
    }
    var out = [];
    var maxData = Math.max(d1, d2);
    for (var c = 0; c < maxData; c++) {
      for (var b = 0; b < blocks.length; b++) {
        if (c < blocks[b].data.length) out.push(blocks[b].data[c]);
      }
    }
    for (var c2 = 0; c2 < ecLen; c2++) {
      for (var b2 = 0; b2 < blocks.length; b2++) out.push(blocks[b2].ec[c2]);
    }
    return out;
  }

  /* ── 매트릭스 ── */
  function makeMatrix(ver) {
    var size = ver * 4 + 17;
    var m = [];
    for (var y = 0; y < size; y++) {
      m.push(new Array(size).fill(null));
    }
    return { size: size, m: m, reserved: (function () {
      var r = [];
      for (var y2 = 0; y2 < size; y2++) r.push(new Array(size).fill(false));
      return r;
    })() };
  }

  function setFmt(mat, x, y, v) {
    mat.m[y][x] = v & 1;
    mat.reserved[y][x] = true;
  }

  function finder(mat, cx, cy) {
    for (var dy = -4; dy <= 4; dy++) {
      for (var dx = -4; dx <= 4; dx++) {
        var x = cx + dx, y = cy + dy;
        if (x < 0 || y < 0 || x >= mat.size || y >= mat.size) continue;
        var d = Math.max(Math.abs(dx), Math.abs(dy));
        setFmt(mat, x, y, d !== 2 && d !== 4 ? 1 : 0);
      }
    }
  }

  function align(mat, cx, cy) {
    for (var dy = -2; dy <= 2; dy++) {
      for (var dx = -2; dx <= 2; dx++) {
        var d = Math.max(Math.abs(dx), Math.abs(dy));
        setFmt(mat, cx + dx, cy + dy, d !== 1 ? 1 : 0);
      }
    }
  }

  function bchFormat(data) {
    var d = data << 10;
    for (var i = 4; i >= 0; i--) {
      if ((d >> (i + 10)) & 1) d ^= 0x537 << i;
    }
    return ((data << 10) | d) ^ 0x5412;
  }
  function bchVersion(ver) {
    var d = ver << 12;
    for (var i = 5; i >= 0; i--) {
      if ((d >> (i + 12)) & 1) d ^= 0x1f25 << i;
    }
    return (ver << 12) | d;
  }

  function placeFunctionPatterns(mat, ver) {
    var size = mat.size;
    finder(mat, 3, 3);
    finder(mat, size - 4, 3);
    finder(mat, 3, size - 4);
    /* 타이밍 */
    for (var i = 8; i < size - 8; i++) {
      setFmt(mat, i, 6, i % 2 === 0 ? 1 : 0);
      setFmt(mat, 6, i, i % 2 === 0 ? 1 : 0);
    }
    /* 정렬 */
    var pos = ALIGN[ver];
    for (var a = 0; a < pos.length; a++) {
      for (var b = 0; b < pos.length; b++) {
        var cx = pos[a], cy = pos[b];
        if ((cx === 6 && cy === 6) || (cx === 6 && cy === size - 7) || (cx === size - 7 && cy === 6)) continue;
        align(mat, cx, cy);
      }
    }
    /* 포맷 정보 자리 (임시 0) */
    for (var k = 0; k <= 8; k++) {
      if (k !== 6) {
        setFmt(mat, 8, k, 0);
        setFmt(mat, k, 8, 0);
      }
    }
    setFmt(mat, 8, 8, 0);
    for (var j = 0; j < 8; j++) {
      setFmt(mat, size - 1 - j, 8, 0);
      setFmt(mat, 8, size - 1 - j, 0);
    }
    setFmt(mat, 8, size - 8, 1);      /* 다크 모듈 */
    /* 버전 정보 */
    if (ver >= 7) {
      var vb = bchVersion(ver);
      for (var i2 = 0; i2 < 18; i2++) {
        var bit = (vb >> i2) & 1;
        var px = size - 11 + (i2 % 3), py = Math.floor(i2 / 3);
        mat.m[py][px] = bit; mat.reserved[py][px] = true;
        mat.m[px][py] = bit; mat.reserved[px][py] = true;
      }
    }
  }

  function placeData(mat, codewords) {
    var size = mat.size;
    var bits = [];
    for (var i = 0; i < codewords.length; i++) {
      for (var b = 7; b >= 0; b--) bits.push((codewords[i] >> b) & 1);
    }
    var idx = 0, up = true;
    for (var right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (var vert = 0; vert < size; vert++) {
        var y = up ? size - 1 - vert : vert;
        for (var c = 0; c < 2; c++) {
          var x = right - c;
          if (mat.reserved[y][x]) continue;
          mat.m[y][x] = idx < bits.length ? bits[idx++] : 0;
        }
      }
      up = !up;
    }
  }

  var MASKS = [
    function (x, y) { return (x + y) % 2 === 0; },
    function (x, y) { return y % 2 === 0; },
    function (x, y) { return x % 3 === 0; },
    function (x, y) { return (x + y) % 3 === 0; },
    function (x, y) { return (Math.floor(y / 2) + Math.floor(x / 3)) % 2 === 0; },
    function (x, y) { return ((x * y) % 2) + ((x * y) % 3) === 0; },
    function (x, y) { return (((x * y) % 2) + ((x * y) % 3)) % 2 === 0; },
    function (x, y) { return (((x + y) % 2) + ((x * y) % 3)) % 2 === 0; }
  ];

  function applyMask(mat, maskIdx) {
    var fn = MASKS[maskIdx];
    var out = mat.m.map(function (row) { return row.slice(); });
    for (var y = 0; y < mat.size; y++) {
      for (var x = 0; x < mat.size; x++) {
        if (mat.reserved[y][x]) continue;
        if (fn(x, y)) out[y][x] = out[y][x] ? 0 : 1;
      }
    }
    return out;
  }

  function penalty(grid) {
    var size = grid.length, score = 0, x, y, run, i;
    /* 규칙1: 5칸 이상 연속 */
    for (y = 0; y < size; y++) {
      run = 1;
      for (x = 1; x < size; x++) {
        if (grid[y][x] === grid[y][x - 1]) run++;
        else { if (run >= 5) score += 3 + (run - 5); run = 1; }
      }
      if (run >= 5) score += 3 + (run - 5);
    }
    for (x = 0; x < size; x++) {
      run = 1;
      for (y = 1; y < size; y++) {
        if (grid[y][x] === grid[y - 1][x]) run++;
        else { if (run >= 5) score += 3 + (run - 5); run = 1; }
      }
      if (run >= 5) score += 3 + (run - 5);
    }
    /* 규칙2: 2x2 같은 색 */
    for (y = 0; y < size - 1; y++) {
      for (x = 0; x < size - 1; x++) {
        var v = grid[y][x];
        if (v === grid[y][x + 1] && v === grid[y + 1][x] && v === grid[y + 1][x + 1]) score += 3;
      }
    }
    /* 규칙3: 1:1:3:1:1 패턴 (앞뒤 4칸 흰색) */
    var P1 = [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0];
    var P2 = [0, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1];
    function matchAt(get, start) {
      var a = true, b = true;
      for (i = 0; i < 11; i++) {
        var v2 = get(start + i);
        if (v2 !== P1[i]) a = false;
        if (v2 !== P2[i]) b = false;
        if (!a && !b) return 0;
      }
      return (a ? 40 : 0) + (b ? 40 : 0);
    }
    for (y = 0; y < size; y++) {
      for (x = 0; x <= size - 11; x++) {
        score += matchAt(function (k) { return grid[y][k]; }, x);
      }
    }
    for (x = 0; x < size; x++) {
      for (y = 0; y <= size - 11; y++) {
        score += matchAt(function (k) { return grid[k][x]; }, y);
      }
    }
    /* 규칙4: 검은 칸 비율 */
    var dark = 0;
    for (y = 0; y < size; y++) for (x = 0; x < size; x++) if (grid[y][x]) dark++;
    var ratio = Math.abs((dark * 100 / (size * size)) - 50);
    score += Math.floor(ratio / 5) * 10;
    return score;
  }

  function withFormat(grid, ver, maskIdx) {
    var size = grid.length;
    var bits = bchFormat((0 << 3) | maskIdx);  /* 0 = 오류정정 M */
    var g = grid.map(function (r) { return r.slice(); });
    /* 첫 번째 사본: 세로(8열, 0~8행)=b0~b7, 가로(8행, 0~8열)=b8~b14 */
    for (var i = 0; i <= 5; i++) g[i][8] = (bits >> i) & 1;
    g[7][8] = (bits >> 6) & 1;
    g[8][8] = (bits >> 7) & 1;
    g[8][7] = (bits >> 8) & 1;
    for (var j = 9; j <= 14; j++) g[8][14 - j] = (bits >> j) & 1;
    /* 두 번째 사본: 8행 오른쪽=b0~b7, 8열 아래쪽=b8~b14 */
    for (var k = 0; k <= 7; k++) g[8][size - 1 - k] = (bits >> k) & 1;
    for (var m = 8; m <= 14; m++) g[size - 15 + m][8] = (bits >> m) & 1;
    g[size - 8][8] = 1;
    return g;
  }

  function build(text) {
    var bytes = utf8(text);
    var ver = 1;
    for (; ver <= 15; ver++) {
      var countBits = ver < 10 ? 8 : 16;
      if (bytes.length * 8 + 4 + countBits <= dataCapacityBits(ver)) break;
    }
    if (ver > 15) return null;
    var data = buildCodewords(text, ver);
    var cw = interleave(data, ver);
    var mat = makeMatrix(ver);
    placeFunctionPatterns(mat, ver);
    placeData(mat, cw);
    var best = null, bestScore = Infinity, bestMask = 0;
    for (var mask = 0; mask < 8; mask++) {
      var g = applyMask(mat, mask);
      var sc = penalty(g);
      if (sc < bestScore) { bestScore = sc; best = g; bestMask = mask; }
    }
    return withFormat(best, ver, bestMask);
  }

  function svg(text, opts) {
    opts = opts || {};
    var grid = build(text);
    if (!grid) return "";
    var size = grid.length;
    var quiet = opts.quiet == null ? 4 : opts.quiet;
    var total = size + quiet * 2;
    /* 모듈 한 칸이 정확히 정수 픽셀이 되도록 크기를 맞춥니다 (반올림·흐림 방지) */
    var scale = Math.max(2, Math.floor((opts.size || 240) / total));
    var px = total * scale;
    var rects = [];
    for (var y = 0; y < size; y++) {
      for (var x = 0; x < size; x++) {
        if (grid[y][x]) rects.push('<rect x="' + (x + quiet) + '" y="' + (y + quiet) + '" width="1" height="1"/>');
      }
    }
    return '<svg xmlns="http://www.w3.org/2000/svg" width="' + px + '" height="' + px +
      '" viewBox="0 0 ' + total + ' ' + total + '" shape-rendering="crispEdges" role="img" aria-label="QR 코드">' +
      '<rect width="' + total + '" height="' + total + '" fill="#fff"/>' +
      '<g fill="#0b1220">' + rects.join("") + "</g></svg>";
  }

  function draw(canvas, text, opts) {
    opts = opts || {};
    var grid = build(text);
    if (!grid) return false;
    var size = grid.length;
    var quiet = opts.quiet == null ? 4 : opts.quiet;
    var total = size + quiet * 2;
    var scale = Math.max(2, Math.floor((opts.size || 240) / total));
    canvas.width = total * scale;
    canvas.height = total * scale;
    var ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#0b1220";
    for (var y = 0; y < size; y++) {
      for (var x = 0; x < size; x++) {
        if (grid[y][x]) ctx.fillRect((x + quiet) * scale, (y + quiet) * scale, scale, scale);
      }
    }
    return true;
  }

  window.HubQR = { build: build, svg: svg, draw: draw, matrix: build };
})();
