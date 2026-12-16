/* PLC 닥터 — ⑦ 전자캠(Cam) 데이터 계산기
   마스터 축 위치에 따른 슬레이브 변위 캠 선도를 계산해 위치·속도·가속도 곡선과
   분할 포인트 테이블(TO_Cam 참고), CSV를 만듭니다.
   모든 계산은 브라우저 안에서만 하고 아무것도 전송하지 않습니다.
   캠 곡선 계수(무차원 최대속도 Cv / 최대가속도 Ca / 최대저크 Cj)는
   Rothbart·Norton 캠 설계 표준값입니다: 등속 1/∞, 사이클로이드 2/6.2832/39.48,
   3-4-5 다항식 1.875/5.7735/60, 수정 사다리꼴 2/4.8881/61.43. */
(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var G_MM = 9806.65;                 /* 1 G = 9.80665 m/s² */

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function num(v) { var n = parseFloat(String(v).replace(',', '.')); return isFinite(n) ? n : NaN; }
  function fmt(n, d) {
    if (!isFinite(n)) return '—';
    n = Number(n) + 0;                    /* -0 → 0 */
    return n.toLocaleString('ko-KR', { maximumFractionDigits: d == null ? 3 : d });
  }
  /* CSV·클립보드용 — 자릿수 고정, 천 단위 쉼표 없음 */
  function plain(n, d) {
    if (!isFinite(n)) return '';
    n = Number(n) + 0;                    /* -0 → 0 */
    var s = Number(n).toFixed(d == null ? 3 : d);
    if (s.indexOf('.') > -1) s = s.replace(/0+$/, '').replace(/\.$/, '');
    return s === '-0' ? '0' : s;
  }
  function toast(msg) {
    var t = $('#toast'); if (!t) return;
    t.textContent = msg; t.hidden = false;
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.hidden = true; }, 2400);
  }
  function copyText(txt, okMsg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(function () { toast(okMsg || '복사했습니다'); },
        function () { toast('복사에 실패했습니다 — 표를 직접 선택해 복사하세요'); });
    } else { toast('이 브라우저에서는 자동 복사를 지원하지 않습니다'); }
  }

  /* ================= 캠 곡선 (무차원 S, S', S'') ================= */
  var CA_MT = 4.8881238;              /* 수정 사다리꼴 최대가속도 계수 */
  var MT_B = 0.125, MT_K = 2 * MT_B / Math.PI, MT_M = 0.5 - 2 * MT_B;
  var MT_YB = CA_MT * MT_K * (MT_B - MT_K);
  var MT_VB = CA_MT * MT_K;
  var MT_YE = MT_YB + MT_VB * MT_M + 0.5 * CA_MT * MT_M * MT_M;
  var MT_VE = MT_VB + CA_MT * MT_M;

  /* 수정 사다리꼴: 가속도가 0→최대(1/8) 사인 상승, 최대 유지(1/8~3/8), 사인 하강(3/8~1/2), 이후 대칭 */
  function mtCurve(x) {
    if (x <= 0) return { y: 0, v: 0, a: 0 };
    if (x >= 1) return { y: 1, v: 0, a: 0 };
    if (x > 0.5) { var r = mtCurve(1 - x); return { y: 1 - r.y, v: r.v, a: -r.a }; }
    if (x <= MT_B) {
      var t = Math.PI * x / (2 * MT_B);
      return {
        y: CA_MT * MT_K * (x - MT_K * Math.sin(t)),
        v: CA_MT * MT_K * (1 - Math.cos(t)),
        a: CA_MT * Math.sin(t)
      };
    }
    if (x <= 0.5 - MT_B) {
      var u = x - MT_B;
      return { y: MT_YB + MT_VB * u + 0.5 * CA_MT * u * u, v: MT_VB + CA_MT * u, a: CA_MT };
    }
    var u2 = x - (0.5 - MT_B), t2 = Math.PI * u2 / (2 * MT_B);
    return {
      y: MT_YE + MT_VE * u2 + CA_MT * MT_K * MT_K * (1 - Math.cos(t2)),
      v: MT_VE + CA_MT * MT_K * Math.sin(t2),
      a: CA_MT * Math.cos(t2)
    };
  }

  var CURVES = {
    dwell: {
      label: '정지 (Dwell)', short: '정지', cv: 0, ca: 0, cj: 0,
      f: function () { return { y: 0, v: 0, a: 0 }; }
    },
    linear: {
      label: '등속 (Linear)', short: '등속', cv: 1, ca: Infinity, cj: 0,
      f: function (x) { return { y: x, v: 1, a: 0 }; }
    },
    cyclo: {
      label: '사이클로이드 (Cycloidal)', short: '사이클로이드', cv: 2, ca: 2 * Math.PI, cj: 39.48,
      f: function (x) {
        return {
          y: x - Math.sin(2 * Math.PI * x) / (2 * Math.PI),
          v: 1 - Math.cos(2 * Math.PI * x),
          a: 2 * Math.PI * Math.sin(2 * Math.PI * x)
        };
      }
    },
    poly345: {
      label: '5차 다항식 (3-4-5)', short: '5차 다항식', cv: 1.875, ca: 5.773503, cj: 60,
      f: function (x) {
        var x2 = x * x, x3 = x2 * x, x4 = x3 * x, x5 = x4 * x;
        return { y: 10 * x3 - 15 * x4 + 6 * x5, v: 30 * x2 - 60 * x3 + 30 * x4, a: 60 * x - 180 * x2 + 120 * x3 };
      }
    },
    mt: {
      label: '수정 사다리꼴 (Modified Trapezoid)', short: '수정 사다리꼴', cv: 2, ca: CA_MT, cj: 61.43,
      f: mtCurve
    }
  };

  /* ================= 프리셋 ================= */
  var PRESETS = {
    recip: {
      note: '가장 흔한 왕복 이송. 상승·하강 사이에 정지(Dwell)를 두고 사이클로이드로 이송합니다.',
      unit: 'deg', range: 360, speedUnit: 'rpm', speed: 60, div: 36,
      segs: [
        { m0: 0, m1: 90, y0: 0, y1: 0, type: 'dwell' },
        { m0: 90, m1: 180, y0: 0, y1: 100, type: 'cyclo' },
        { m0: 180, m1: 270, y0: 100, y1: 100, type: 'dwell' },
        { m0: 270, m1: 360, y0: 100, y1: 0, type: 'cyclo' }
      ]
    },
    cutter: {
      note: '로터리 커터형. 자르는 동안은 등속(동기)으로 원단·웹과 같은 속도로 이동하고, 나머지 구간에서 빠르게 복귀합니다.',
      unit: 'deg', range: 360, speedUnit: 'rpm', speed: 60, div: 72,
      segs: [
        { m0: 0, m1: 90, y0: 0, y1: 100, type: 'mt' },
        { m0: 90, m1: 180, y0: 100, y1: 160, type: 'linear' },
        { m0: 180, m1: 300, y0: 160, y1: 0, type: 'poly345' },
        { m0: 300, m1: 360, y0: 0, y1: 0, type: 'dwell' }
      ]
    },
    fast: {
      note: '정지 없이 계속 오르내리는 2구간 캠. 회전수를 올리면 가속도가 제곱으로 늘어납니다.',
      unit: 'deg', range: 180, speedUnit: 'rpm', speed: 120, div: 36,
      segs: [
        { m0: 0, m1: 90, y0: 0, y1: 50, type: 'cyclo' },
        { m0: 90, m1: 180, y0: 50, y1: 0, type: 'cyclo' }
      ]
    },
    multi: {
      note: '정지-이송을 두 번 반복하는 6구간 캠. 소재를 두 단계로 밀어 넣을 때 씁니다.',
      unit: 'deg', range: 360, speedUnit: 'rpm', speed: 45, div: 72,
      segs: [
        { m0: 0, m1: 60, y0: 0, y1: 0, type: 'dwell' },
        { m0: 60, m1: 120, y0: 0, y1: 40, type: 'poly345' },
        { m0: 120, m1: 180, y0: 40, y1: 40, type: 'dwell' },
        { m0: 180, m1: 240, y0: 40, y1: 80, type: 'poly345' },
        { m0: 240, m1: 300, y0: 80, y1: 80, type: 'dwell' },
        { m0: 300, m1: 360, y0: 80, y1: 0, type: 'cyclo' }
      ]
    }
  };

  var state = {
    unit: 'deg', range: 360, speedUnit: 'rpm', speed: 60, div: 36,
    segs: PRESETS.recip.segs.map(function (s) { return { m0: s.m0, m1: s.m1, y0: s.y0, y1: s.y1, type: s.type }; })
  };
  var lastProf = null;
  var guideBuilt = false;

  /* ================= 계산 ================= */
  function rate() {
    if (state.unit === 'deg') return state.speedUnit === 'rpm' ? state.speed * 6 : state.speed;
    return state.speed;                       /* mm/s */
  }
  function unitLabel() { return state.unit === 'deg' ? '°' : 'mm'; }

  function evalAt(s, x) {
    var r = s.curve.f(x);
    return {
      y: s.ref.y0 + s.h * r.y,
      v: isFinite(s.T) && s.T > 0 ? s.h * r.v / s.T : 0,
      a: isFinite(s.T) && s.T > 0 ? s.h * r.a / (s.T * s.T) : 0
    };
  }
  function sampleAt(out, m) {
    var end = null;
    for (var i = 0; i < out.segs.length; i++) {
      var s = out.segs[i];
      if (!(s.dM > 0)) continue;
      if (m >= s.m0 - 1e-9 && m < s.m1 - 1e-9) return evalAt(s, (m - s.m0) / s.dM);
      if (Math.abs(m - s.m1) < 1e-9) end = evalAt(s, 1);
    }
    return end;
  }

  function compute() {
    var r = rate();
    var out = {
      range: state.range, unit: state.unit, rate: r, cycle: NaN,
      segs: [], warnings: [], stroke: 0, vmax: 0, amax: 0, vseg: null, aseg: null,
      infAccel: false, series: [], div: Math.max(4, Math.min(720, Math.round(num(state.div) || 36)))
    };
    if (r > 0 && out.range > 0) out.cycle = out.range / r;

    state.segs.forEach(function (s, i) {
      var c = CURVES[s.type] || CURVES.cyclo;
      var dM = s.m1 - s.m0, h = s.y1 - s.y0;
      var T = (dM > 0 && r > 0) ? dM / r : NaN;
      var vmax = (isFinite(T) && T > 0) ? c.cv * Math.abs(h) / T : 0;
      var amax = (isFinite(T) && T > 0) ? c.ca * Math.abs(h) / (T * T) : 0;
      out.segs.push({
        i: i, ref: s, curve: c, m0: s.m0, m1: s.m1, dM: dM, h: h, T: T, vmax: vmax, amax: amax,
        vStart: (isFinite(T) && T > 0) ? h * c.f(0).v / T : 0,
        vEnd: (isFinite(T) && T > 0) ? h * c.f(1).v / T : 0
      });
    });

    var valid = out.segs.filter(function (s) { return s.dM > 0; });
    var ys = [];
    valid.forEach(function (s) { ys.push(s.ref.y0, s.ref.y1); });
    out.stroke = ys.length ? Math.max.apply(null, ys) - Math.min.apply(null, ys) : 0;

    valid.forEach(function (s) {
      if (isFinite(s.vmax) && s.vmax > out.vmax) { out.vmax = s.vmax; out.vseg = s.i; }
      if (s.amax === Infinity) { out.infAccel = true; if (out.aseg == null) out.aseg = s.i; }
      else if (isFinite(s.amax) && s.amax > out.amax) { out.amax = s.amax; out.aseg = s.i; }
    });

    /* 경고 */
    if (!(r > 0)) out.warnings.push({ lvl: 'err', t: '마스터 운전 속도가 0입니다. 속도를 넣어야 최대 속도·가속도를 계산할 수 있습니다.' });
    if (!(out.range > 0)) out.warnings.push({ lvl: 'err', t: '마스터 1주기 범위가 0입니다. 360° 또는 이송거리(mm)를 넣으세요.' });

    state.segs.forEach(function (s, i) {
      if (!(s.m1 - s.m0 > 0)) out.warnings.push({ lvl: 'err', t: '구간 ' + (i + 1) + ': 마스터 끝이 시작보다 커야 합니다.' });
    });

    if (valid.length) {
      var firstM = Math.min.apply(null, valid.map(function (s) { return s.m0; }));
      var lastM = Math.max.apply(null, valid.map(function (s) { return s.m1; }));
      if (firstM > state.range / 1e6) out.warnings.push({ lvl: 'warn', t: '마스터 0 ~ ' + fmt(firstM, 3) + unitLabel() + ' 구간이 비어 있습니다(그 구간은 표에서 —).' });
      if (lastM < state.range - state.range / 1e6) out.warnings.push({ lvl: 'warn', t: fmt(lastM, 3) + unitLabel() + ' ~ ' + fmt(state.range, 3) + unitLabel() + ' 구간이 비어 있습니다(그 구간은 표에서 —).' });

      valid.forEach(function (s, k) {
        if (k > 0) {
          var p = valid[k - 1];
          var gap = s.m0 - p.m1;
          if (Math.abs(gap) > 1e-6) {
            out.warnings.push({
              lvl: 'warn',
              t: '구간 ' + (p.i + 1) + '→' + (s.i + 1) + ': 마스터가 ' + fmt(gap, 3) + unitLabel() + (gap > 0 ? ' 비었습니다' : ' 겹칩니다') + '.'
            });
          }
        }
        if (s.h !== 0) {
          if (s.curve === CURVES.dwell) {
            out.warnings.push({ lvl: 'warn', t: '구간 ' + (s.i + 1) + ': 정지(Dwell)인데 슬레이브가 ' + fmt(s.h, 3) + ' mm 변합니다 — 시작=끝으로 두세요.' });
          }
          if (s.curve === CURVES.linear) {
            out.warnings.push({
              lvl: 'tip',
              t: '구간 ' + (s.i + 1) + ': 등속 구간입니다. 양끝에서 속도가 끊기면 이론 가속도가 무한대(충격)가 되므로, 앞뒤 구간과 속도가 이어지는 동기(웹·컨베이어) 구간에만 쓰세요.'
            });
          }
        }
      });

      /* 슬레이브 위치 연속성 */
      for (var k2 = 1; k2 < valid.length; k2++) {
        var a = valid[k2 - 1], b = valid[k2];
        var dy = b.ref.y0 - a.ref.y1;
        if (Math.abs(dy) > 1e-6) {
          out.warnings.push({
            lvl: 'err',
            t: '구간 ' + (a.i + 1) + '→' + (b.i + 1) + ': 슬레이브 값이 ' + fmt(dy, 3) + ' mm 점프합니다(위치 불연속). 캠이 끊기므로 구간 값을 이어 주세요.'
          });
        }
        var dv = b.vStart - a.vEnd;
        if (Math.abs(dv) > 1e-6) {
          out.warnings.push({
            lvl: 'warn',
            t: '구간 ' + (a.i + 1) + '→' + (b.i + 1) + ': 경계 속도가 ' + fmt(Math.abs(dv), 1) + ' mm/s 어긋납니다 — 이론 가속도 무한대(매 회전 충격). 곡선을 이어지게 바꾸세요.'
          });
        }
      }
    }

    /* 곡선용 샘플 */
    valid.forEach(function (s) {
      var n = Math.max(16, Math.min(240, Math.round(Math.abs(s.dM) / Math.max(out.range, 1e-6) * 480) || 16));
      for (var j = 0; j <= n; j++) {
        var x = j / n;
        var p = evalAt(s, x);
        out.series.push({ m: s.m0 + s.dM * x, y: p.y, v: p.v, a: p.a });
      }
    });

    /* 분할 포인트 */
    out.rows = [];
    for (var d = 0; d <= out.div; d++) {
      var m = out.range * d / out.div;
      var pv = sampleAt(out, m);
      out.rows.push({ m: m, y: pv ? pv.y : null, v: pv ? pv.v : null, a: pv ? pv.a : null });
    }
    return out;
  }

  /* ================= 화면 ================= */
  function speedOptions(unit) {
    return unit === 'deg'
      ? [['rpm', 'rpm'], ['dps', '°/s']]
      : [['mms', 'mm/s']];
  }

  function buildUI() {
    var host = $('#camCalc');
    if (!host) return false;
    if (host.getAttribute('data-built') === '1') return true;

    host.innerHTML =
      '<div class="card-panel cam-panel">' +
        '<h3>⑦ 전자캠(Cam) 데이터 계산기 <span class="src-tag">마스터–슬레이브 캠 선도</span></h3>' +
        '<p class="mini">마스터 축이 한 주기 도는 동안 슬레이브 축이 어떻게 움직여야 하는지를 구간별 캠 선도(정지·등속·사이클로이드·5차 다항식·수정 사다리꼴)로 계산해 <b>위치·속도·가속도 곡선</b>과 <b>분할 포인트 테이블</b>을 만듭니다. TIA Portal에서는 캠 객체(<code>TO_Cam</code>)의 포인트 테이블에 이 값을 넣고 <code>MC_CamIn</code>으로 마스터·슬레이브 축을 연결합니다. 모든 계산은 브라우저 안에서 하며 아무것도 전송하지 않습니다.</p>' +
        '<div class="cam-presets"><span class="mini">프리셋</span>' +
          '<button type="button" class="chip" data-campreset="recip">왕복 이송(상승·정지·하강·대기)</button>' +
          '<button type="button" class="chip" data-campreset="cutter">로터리 커터(동기 구간)</button>' +
          '<button type="button" class="chip" data-campreset="fast">고속 왕복(2구간)</button>' +
          '<button type="button" class="chip" data-campreset="multi">다단 이송(6구간)</button>' +
        '</div>' +
        '<p class="mini" id="camPresetNote"></p>' +
        '<div class="calc-fields cam-master">' +
          '<label>마스터 1주기 범위<span class="cam-pair"><input id="camRange" type="number" step="any" min="0" value="360"><select id="camUnit" aria-label="마스터 단위"><option value="deg">°</option><option value="mm">mm</option></select></span></label>' +
          '<label>마스터 운전 속도<span class="cam-pair"><input id="camSpeed" type="number" step="any" min="0" value="60"><select id="camSpeedUnit" aria-label="속도 단위"></select></span></label>' +
          '<label>분할 포인트 수<span class="cam-pair"><input id="camDiv" type="number" step="1" min="4" max="720" value="36"><span class="cam-divchips"><button type="button" class="chip" data-camdiv="12">12</button><button type="button" class="chip" data-camdiv="24">24</button><button type="button" class="chip" data-camdiv="36">36</button><button type="button" class="chip" data-camdiv="72">72</button><button type="button" class="chip" data-camdiv="120">120</button></span></span></label>' +
        '</div>' +
        '<div class="cam-segtools">' +
          '<button class="btn small" id="camAdd" type="button">＋ 구간 추가</button>' +
          '<button class="btn small ghost" id="camDel" type="button">마지막 구간 삭제</button>' +
          '<button class="btn small ghost" id="camFix" type="button">구간 연결 정리</button>' +
          '<span class="mini" id="camSegCount"></span>' +
        '</div>' +
        '<div class="cam-segs" id="camSegs"></div>' +
        '<div class="cam-msgs" id="camMsgs" aria-live="polite"></div>' +
        '<div class="cam-summary" id="camSummary"></div>' +
        '<div class="cam-charts" id="camCharts"></div>' +
        '<div class="cam-tablewrap">' +
          '<div class="cam-tabletools">' +
            '<button class="btn small" id="camCsv" type="button">CSV 다운로드</button>' +
            '<button class="btn small ghost" id="camCopy2" type="button">마스터·슬레이브 2열 복사</button>' +
            '<button class="btn small ghost" id="camCopy4" type="button">4열 복사 (V·A 포함)</button>' +
            '<span class="mini" id="camTableMeta"></span>' +
          '</div>' +
          '<div class="cam-scroll"><table class="mini-table cam-table" id="camTable"></table></div>' +
          '<p class="mini warn">이 표는 <b>지멘스 TO_Cam 포인트 입력 참고용</b>이며, 실기 적용 전 기구 한계·저크 검증이 필수입니다. 포인트 수가 많아지면 컨트롤러의 보간·처리 부하가 커지고, 기구 강성·백래시·모터 토크에 따라 실제 거동이 달라집니다.</p>' +
        '</div>' +
      '</div>' +
      '<div class="card-panel" id="camCompare"></div>' +
      '<div class="card-panel" id="camGuide"></div>';

    host.setAttribute('data-built', '1');
    bind();
    syncInputs();
    renderSegs();
    update();
    return true;
  }

  function syncInputs() {
    if ($('#camRange')) $('#camRange').value = plain(state.range, 3);
    if ($('#camUnit')) $('#camUnit').value = state.unit;
    if ($('#camSpeed')) $('#camSpeed').value = plain(state.speed, 3);
    if ($('#camDiv')) $('#camDiv').value = state.div;
    var su = $('#camSpeedUnit');
    if (su) {
      su.innerHTML = speedOptions(state.unit).map(function (o) {
        return '<option value="' + o[0] + '"' + (state.speedUnit === o[0] ? ' selected' : '') + '>' + esc(o[1]) + '</option>';
      }).join('');
    }
  }

  function renderSegs() {
    var host = $('#camSegs'); if (!host) return;
    var u = unitLabel();
    var step = state.unit === 'deg' ? '1' : '0.1';
    host.innerHTML = state.segs.map(function (s, i) {
      var opts = Object.keys(CURVES).map(function (k) {
        return '<option value="' + k + '"' + (s.type === k ? ' selected' : '') + '>' + esc(CURVES[k].label) + '</option>';
      }).join('');
      return '<div class="cam-seg" data-i="' + i + '">' +
        '<div class="cam-seg-h"><b>구간 ' + (i + 1) + '</b><span class="cam-badge" data-badge="' + i + '"></span>' +
        (state.segs.length > 2 ? '<button type="button" class="cam-x" data-camdel="' + i + '" aria-label="구간 ' + (i + 1) + ' 삭제">×</button>' : '') +
        '</div>' +
        '<div class="cam-fields">' +
          '<label>마스터 시작 (' + u + ')<input type="number" step="' + step + '" data-i="' + i + '" data-f="m0" value="' + plain(s.m0, 3) + '"></label>' +
          '<label>마스터 끝 (' + u + ')<input type="number" step="' + step + '" data-i="' + i + '" data-f="m1" value="' + plain(s.m1, 3) + '"></label>' +
          '<label>슬레이브 시작 (mm)<input type="number" step="0.1" data-i="' + i + '" data-f="y0" value="' + plain(s.y0, 3) + '"></label>' +
          '<label>슬레이브 끝 (mm)<input type="number" step="0.1" data-i="' + i + '" data-f="y1" value="' + plain(s.y1, 3) + '"></label>' +
          '<label class="cam-wide">곡선<select data-i="' + i + '" data-f="type">' + opts + '</select></label>' +
        '</div>' +
        '<p class="cam-seg-meta" data-meta="' + i + '"></p>' +
      '</div>';
    }).join('');
    if ($('#camSegCount')) $('#camSegCount').textContent = '구간 ' + state.segs.length + '개 (2~6개)';
  }

  function bind() {
    var segHost = $('#camSegs');
    if (segHost && !segHost.getAttribute('data-bound')) {
      segHost.setAttribute('data-bound', '1');
      var onEdit = function (e) {
        var t = e.target;
        if (!t || !t.getAttribute) return;
        var i = t.getAttribute('data-i'), f = t.getAttribute('data-f');
        if (i == null || !f) return;
        var seg = state.segs[+i]; if (!seg) return;
        if (f === 'type') seg.type = t.value;
        else seg[f] = num(t.value);
        update();
      };
      segHost.addEventListener('input', onEdit);
      segHost.addEventListener('change', onEdit);
      segHost.addEventListener('click', function (e) {
        var b = e.target.closest ? e.target.closest('[data-camdel]') : null;
        if (!b) return;
        if (state.segs.length <= 2) { toast('구간은 최소 2개가 필요합니다'); return; }
        state.segs.splice(+b.getAttribute('data-camdel'), 1);
        renderSegs(); update();
      });
    }

    var mr = $('#camRange');
    if (mr) mr.addEventListener('input', function () { state.range = num(mr.value); update(); });
    var mu = $('#camUnit');
    if (mu) mu.addEventListener('change', function () {
      state.unit = mu.value;
      if (state.unit === 'deg') { state.range = 360; state.speedUnit = 'rpm'; state.speed = 60; }
      else { state.range = 360; state.speedUnit = 'mms'; state.speed = 300; }
      syncInputs(); renderSegs(); update();
    });
    var ms = $('#camSpeed');
    if (ms) ms.addEventListener('input', function () { state.speed = num(ms.value); update(); });
    var msu = $('#camSpeedUnit');
    if (msu) msu.addEventListener('change', function () { state.speedUnit = msu.value; update(); });
    var md = $('#camDiv');
    if (md) md.addEventListener('input', function () { state.div = num(md.value); update(); });

    $$('[data-camdiv]').forEach(function (b) {
      b.addEventListener('click', function () {
        state.div = +b.getAttribute('data-camdiv');
        if ($('#camDiv')) $('#camDiv').value = state.div;
        update();
      });
    });

    $$('[data-campreset]').forEach(function (b) {
      b.addEventListener('click', function () {
        var p = PRESETS[b.getAttribute('data-campreset')];
        if (!p) return;
        state.unit = p.unit; state.range = p.range; state.speedUnit = p.speedUnit;
        state.speed = p.speed; state.div = p.div;
        state.segs = p.segs.map(function (s) { return { m0: s.m0, m1: s.m1, y0: s.y0, y1: s.y1, type: s.type }; });
        syncInputs(); renderSegs();
        if ($('#camPresetNote')) $('#camPresetNote').textContent = p.note;
        update();
        toast('프리셋을 적용했습니다');
      });
    });

    var addBtn = $('#camAdd');
    if (addBtn) addBtn.addEventListener('click', function () {
      if (state.segs.length >= 6) { toast('구간은 최대 6개까지입니다'); return; }
      var last = state.segs[state.segs.length - 1];
      var span = Math.max((state.range || 360) / 6, 1);
      state.segs.push({ m0: last.m1, m1: last.m1 + span, y0: last.y1, y1: last.y1, type: 'dwell' });
      renderSegs(); update();
    });
    var delBtn = $('#camDel');
    if (delBtn) delBtn.addEventListener('click', function () {
      if (state.segs.length <= 2) { toast('구간은 최소 2개가 필요합니다'); return; }
      state.segs.pop(); renderSegs(); update();
    });
    var fixBtn = $('#camFix');
    if (fixBtn) fixBtn.addEventListener('click', function () {
      for (var i = 1; i < state.segs.length; i++) {
        state.segs[i].m0 = state.segs[i - 1].m1;
        state.segs[i].y0 = state.segs[i - 1].y1;
      }
      renderSegs(); update();
      toast('구간 시작값을 앞 구간 끝값에 맞췄습니다');
    });

    var csvBtn = $('#camCsv');
    if (csvBtn) csvBtn.addEventListener('click', downloadCsv);
    var c2 = $('#camCopy2');
    if (c2) c2.addEventListener('click', function () { copyCols(2); });
    var c4 = $('#camCopy4');
    if (c4) c4.addEventListener('click', function () { copyCols(4); });
  }

  function update() {
    var out = compute();
    lastProf = out;
    renderSummary(out);
    renderMsgs(out);
    renderCharts(out);
    renderTable(out);
    renderCompare(out);
    renderGuide();
    renderSegMeta(out);
  }

  function renderSegMeta(out) {
    out.segs.forEach(function (s) {
      var badge = $('[data-badge="' + s.i + '"]');
      var meta = $('[data-meta="' + s.i + '"]');
      var kind = s.curve === CURVES.dwell ? '정지' : (s.curve === CURVES.linear ? '등속' : (s.h > 0 ? '상승' : (s.h < 0 ? '하강' : '정지')));
      if (badge) { badge.textContent = kind; badge.className = 'cam-badge is-' + (s.h > 0 ? 'up' : (s.h < 0 ? 'down' : 'hold')); }
      if (!meta) return;
      if (!(s.dM > 0)) { meta.innerHTML = '<span class="cam-warn">마스터 끝이 시작보다 커야 합니다.</span>'; return; }
      if (!isFinite(s.T) || !(out.rate > 0)) { meta.textContent = 'Δ' + fmt(s.dM, 3) + unitLabel() + ' · 속도를 넣으면 시간·최대값을 계산합니다'; return; }
      var a = s.amax === Infinity ? '∞ (양끝 충격)' : fmt(s.amax, 0) + ' mm/s² (' + fmt(s.amax / G_MM, 2) + ' G)';
      meta.innerHTML = 'Δ' + fmt(s.dM, 3) + unitLabel() + ' · ' + fmt(s.T, 3) + ' s · 최대 <b>' + fmt(s.vmax, 1) + ' mm/s</b> · ' + a;
    });
  }

  function renderSummary(out) {
    var box = $('#camSummary'); if (!box) return;
    var cards = [];
    cards.push(['총 스트로크', fmt(out.stroke, 3) + ' <span class="cam-u">mm</span>']);
    cards.push(['1주기 시간', isFinite(out.cycle) ? fmt(out.cycle, 3) + ' <span class="cam-u">s</span>' : '—']);
    cards.push(['최대 속도', fmt(out.vmax, 1) + ' <span class="cam-u">mm/s</span>' + (out.vseg != null && out.segs.length > 1 ? '<span class="cam-sub">구간 ' + (out.vseg + 1) + '</span>' : '')]);
    var ampVal = out.infAccel
      ? '∞ <span class="cam-sub">등속 구간 양끝</span>'
      : fmt(out.amax, 0) + ' <span class="cam-u">mm/s²</span><span class="cam-sub">' + fmt(out.amax / G_MM, 2) + ' G' + (out.aseg != null && out.segs.length > 1 ? ' · 구간 ' + (out.aseg + 1) : '') + '</span>';
    cards.push(['최대 가속도', ampVal]);
    cards.push(['마스터 속도', fmt(out.rate, 1) + ' <span class="cam-u">' + (out.unit === 'deg' ? '°/s' : 'mm/s') + '</span>' + (state.unit === 'deg' && state.speedUnit === 'rpm' ? '<span class="cam-sub">' + fmt(state.speed, 2) + ' rpm</span>' : '')]);
    box.innerHTML = cards.map(function (c) {
      return '<div class="cam-stat"><span class="cam-stat-k">' + c[0] + '</span><span class="cam-stat-v">' + c[1] + '</span></div>';
    }).join('');
  }

  function renderMsgs(out) {
    var box = $('#camMsgs'); if (!box) return;
    if (!out.warnings.length) {
      box.innerHTML = '<p class="cam-ok">✓ 구간이 연속입니다 — 위치·속도가 경계에서 이어집니다.</p>';
      return;
    }
    box.innerHTML = '<ul class="cam-warnlist">' + out.warnings.map(function (w) {
      return '<li class="is-' + w.lvl + '">' + esc(w.t) + '</li>';
    }).join('') + '</ul>';
  }

  function svgChart(title, out, key, unit, color, dec) {
    var W = 460, H = 148, L = 54, R = 8, T = 14, B = 20;
    var pts = out.series.filter(function (p) { return isFinite(p[key]); });
    if (!pts.length) return '';
    var x0 = Math.min.apply(null, pts.map(function (p) { return p.m; }).concat([0]));
    var x1 = Math.max.apply(null, pts.map(function (p) { return p.m; }).concat([out.range]));
    if (!(x1 > x0)) x1 = x0 + 1;
    var vals = pts.map(function (p) { return p[key]; });
    var vmin = Math.min.apply(null, vals.concat([0])), vmax = Math.max.apply(null, vals.concat([0]));
    if (!(vmax > vmin)) { vmax = vmin + 1; }
    var rmin = vmin, rmax = vmax;
    var span = vmax - vmin;
    vmin -= span * 0.08; vmax += span * 0.08;
    var px = function (m) { return L + (m - x0) / (x1 - x0) * (W - L - R); };
    var py = function (v) { return T + (vmax - v) / (vmax - vmin) * (H - T - B); };

    var d = '', open = false;
    out.series.forEach(function (p) {
      var v = p[key];
      if (!isFinite(v)) { open = false; return; }
      d += (open ? 'L' : 'M') + px(p.m).toFixed(2) + ' ' + py(v).toFixed(2) + ' ';
      open = true;
    });

    var g = '';
    var levels = [rmax, rmin];
    if (rmin < 0 && rmax > 0) levels.push(0);
    levels.forEach(function (v) {
      var y = py(v);
      g += '<line x1="' + L + '" y1="' + y.toFixed(1) + '" x2="' + (W - R) + '" y2="' + y.toFixed(1) + '" class="cam-grid' + (Math.abs(v) < 1e-9 ? ' is-zero' : '') + '"/>';
      g += '<text x="' + (L - 5) + '" y="' + (y + 3).toFixed(1) + '" class="cam-ax" text-anchor="end">' + fmt(v, Math.abs(v) >= 100 ? 0 : (Math.abs(v) >= 10 ? 1 : 2)) + '</text>';
    });
    for (var t = 0; t <= 4; t++) {
      var m = x0 + (x1 - x0) * t / 4;
      g += '<text x="' + px(m).toFixed(1) + '" y="' + (H - 5) + '" class="cam-ax" text-anchor="' + (t === 0 ? 'start' : (t === 4 ? 'end' : 'middle')) + '">' + fmt(m, 0) + '</text>';
    }
    out.segs.forEach(function (s) {
      if (!(s.dM > 0) || s.m0 <= x0) return;
      g += '<line x1="' + px(s.m0).toFixed(1) + '" y1="' + T + '" x2="' + px(s.m0).toFixed(1) + '" y2="' + (H - B) + '" class="cam-vline"/>';
    });

    var peak = Math.max.apply(null, vals.map(Math.abs));
    return '<figure class="cam-chart">' +
      '<figcaption><span class="cam-chart-t">' + esc(title) + '</span>' +
      '<span class="cam-chart-u">' + esc(unit) + '</span>' +
      '<span class="cam-chart-p">최대 ' + fmt(peak, dec) + ' ' + esc(unit) + '</span></figcaption>' +
      '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(title) + ' 곡선">' + g +
      '<path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/></svg>' +
      '</figure>';
  }

  function renderCharts(out) {
    var box = $('#camCharts'); if (!box) return;
    var u = unitLabel();
    box.innerHTML =
      svgChart('위치 (Position) — 마스터 ' + u + ' → 슬레이브 mm', out, 'y', 'mm', 'var(--teal)', 3) +
      svgChart('속도 (Velocity)', out, 'v', 'mm/s', 'var(--blue)', 1) +
      svgChart('가속도 (Acceleration)', out, 'a', 'mm/s²', 'var(--orange)', 0);
  }

  function renderTable(out) {
    var tbl = $('#camTable'); if (!tbl) return;
    var u = unitLabel();
    var head = '<thead><tr><th>#</th><th>마스터 (' + u + ')</th><th>슬레이브 (mm)</th><th>V (mm/s)</th><th>A (mm/s²)</th></tr></thead>';
    var body = out.rows.map(function (r, i) {
      var cls = r.y == null ? ' class="is-empty"' : '';
      return '<tr' + cls + '><td>' + (i + 1) + '</td><td>' + fmt(r.m, 3) + '</td><td>' + (r.y == null ? '—' : fmt(r.y, 4)) + '</td>' +
        '<td>' + (r.v == null ? '—' : fmt(r.v, 2)) + '</td><td>' + (r.a == null ? '—' : fmt(r.a, 1)) + '</td></tr>';
    }).join('');
    tbl.innerHTML = head + '<tbody>' + body + '</tbody>';
    if ($('#camTableMeta')) $('#camTableMeta').textContent = out.div + '분할 · ' + out.rows.length + '행';
  }

  function csvLines(out, cols) {
    var lines = [];
    if (cols === 4) {
      lines.push(['마스터(' + unitLabel() + ')', '슬레이브(mm)', '속도(mm/s)', '가속도(mm/s²)'].join(','));
      out.rows.forEach(function (r) {
        lines.push([plain(r.m, 3), r.y == null ? '' : plain(r.y, 4), r.v == null ? '' : plain(r.v, 2), r.a == null ? '' : plain(r.a, 1)].join(','));
      });
    } else {
      lines.push(['마스터(' + unitLabel() + ')', '슬레이브(mm)'].join(','));
      out.rows.forEach(function (r) { lines.push([plain(r.m, 3), r.y == null ? '' : plain(r.y, 4)].join(',')); });
    }
    return lines;
  }
  function downloadCsv() {
    if (!lastProf) return;
    var lines = csvLines(lastProf, 4);
    var blob = new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    var n = new Date(), pad = function (v) { return String(v).padStart(2, '0'); };
    a.download = 'siemens-cam-' + n.getFullYear() + pad(n.getMonth() + 1) + pad(n.getDate()) + '-' + pad(n.getHours()) + pad(n.getMinutes()) + '.csv';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1500);
    toast('캠 테이블 CSV를 내려받았습니다');
  }
  function copyCols(cols) {
    if (!lastProf) return;
    var rows = lastProf.rows.map(function (r) {
      return cols === 4
        ? [plain(r.m, 3), r.y == null ? '' : plain(r.y, 4), r.v == null ? '' : plain(r.v, 2), r.a == null ? '' : plain(r.a, 1)].join('\t')
        : [plain(r.m, 3), r.y == null ? '' : plain(r.y, 4)].join('\t');
    });
    copyText(rows.join('\n'), cols === 4 ? '4열(V·A 포함)을 복사했습니다' : '마스터·슬레이브 2열을 복사했습니다');
  }

  function renderCompare(out) {
    var box = $('#camCompare'); if (!box) return;
    var cand = null;
    out.segs.forEach(function (s) { if (s.h !== 0 && s.dM > 0 && isFinite(s.T) && (!cand || Math.abs(s.h) > Math.abs(cand.h))) cand = s; });
    if (!cand) {
      box.innerHTML = '<h3>곡선별 비교 <span class="src-tag">무차원 계수</span></h3>' +
        '<p class="mini">이송(슬레이브 변화)이 있는 구간을 넣으면, 같은 스트로크·같은 시간에서 곡선별 최대 속도·가속도를 나란히 비교합니다.</p>';
      return;
    }
    var keys = ['linear', 'cyclo', 'poly345', 'mt'];
    var rows = keys.map(function (k) {
      var c = CURVES[k];
      var v = isFinite(c.cv) ? c.cv * Math.abs(cand.h) / cand.T : Infinity;
      var a = c.ca === Infinity ? Infinity : c.ca * Math.abs(cand.h) / (cand.T * cand.T);
      return '<tr' + (cand.curve === c ? ' class="is-cur"' : '') + '><td>' + esc(c.short) + '</td>' +
        '<td>' + (isFinite(v) ? fmt(v, 1) : '∞') + '</td>' +
        '<td>' + (isFinite(a) ? fmt(a, 0) : '∞') + '</td>' +
        '<td>' + (isFinite(a) ? fmt(a / G_MM, 2) + ' G' : '—') + '</td>' +
        '<td>' + esc(CURVE_NOTE[k]) + '</td></tr>';
    }).join('');
    box.innerHTML =
      '<h3>곡선별 최대 속도·가속도 비교 <span class="src-tag">Cv·Ca 계수 × h/T, h/T²</span></h3>' +
      '<p class="mini">가장 큰 이송 구간인 <b>구간 ' + (cand.i + 1) + '</b>(스트로크 ' + fmt(Math.abs(cand.h), 3) + ' mm · 시간 ' + fmt(cand.T, 3) + ' s)을 다른 곡선으로 바꾸면 이렇게 됩니다. 현재 곡선은 굵게 표시했습니다.</p>' +
      '<table class="mini-table"><thead><tr><th>곡선</th><th>최대 속도 (mm/s)</th><th>최대 가속도 (mm/s²)</th><th>가속도 (G)</th><th>특징</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      TIPS.map(function (t) { return '<p class="mini cam-tip">• ' + t + '</p>'; }).join('');
  }

  var CURVE_NOTE = {
    linear: '양끝 속도 불연속 → 가속도 ∞',
    cyclo: '가속도 연속, 저크 가장 작음',
    poly345: '위치·속도·가속도 연속, 가속도 낮음',
    mt: '최대 가속도 가장 낮음, 저크 거침'
  };
  var TIPS = [
    '<b>등속(Linear)</b>은 구간 안에서는 가속도가 0이지만 양끝에서 속도가 끊겨 이론 가속도가 무한대입니다. 정지 구간과 붙이면 매 회전마다 충격이 생기니, 원단·컨베이어와 속도가 같은 <b>동기 구간</b>에만 쓰고 앞뒤 구간의 시작·끝 속도를 0이 아닌 같은 값으로 맞추세요.',
    '<b>사이클로이드</b>는 가속도가 연속이고 저크 계수가 39.5로 가장 작아 고속·저진동에 유리합니다. 대신 최대 가속도는 6.28로 가장 큽니다.',
    '<b>5차 다항식(3-4-5)</b>은 위치·속도·가속도가 모두 연속이고 최대 가속도가 사이클로이드보다 약 8% 낮아(5.77) 범용으로 무난합니다.',
    '<b>수정 사다리꼴</b>은 최대 가속도가 4.89로 가장 낮아 관성 부하가 큰 축에 좋지만, 저크가 거칠어(61.4) 진동·소음에 약합니다.',
    '같은 스트로크에서 구간 시간을 절반으로 줄이면 최대 속도는 2배, 최대 가속도는 <b>4배</b>가 됩니다. 회전수를 2배로 올리는 것도 같습니다.',
    '분할 포인트를 늘리면 곡선 재현은 좋아지지만 캠 포인트 수가 늘어 보간 오차·처리 부하가 커집니다. 실기에서는 24~72분할부터 시작해 저크·진동을 보며 조정하세요.'
  ];

  function renderGuide() {
    if (guideBuilt) return;
    var box = $('#camGuide'); if (!box) return;
    guideBuilt = true;
    var rows = [
      ['정지 (Dwell)', 'S = 0', '0', '0', '0', '시작=끝 값을 같게 두는 구간. 값이 다르면 위치가 점프합니다.'],
      ['등속 (Linear)', 'S = x, S′ = 1, S″ = 0', '1', '∞', '0', '양끝에서 속도가 끊겨 가속도가 무한대. 동기(웹·컨베이어) 구간 전용.'],
      ['사이클로이드 (Cycloidal)', 'S = x − sin(2πx)/2π<br>S′ = 1 − cos 2πx, S″ = 2π sin 2πx', '2', '6.2832', '39.48', '가속도 연속, 저크 최소. 고속·저진동. 최대 가속도는 가장 큼.'],
      ['5차 다항식 (3-4-5)', 'S = 10x³ − 15x⁴ + 6x⁵<br>S′ = 30x²(1−x)²<br>S″ = 60x(1−3x+2x²)', '1.875', '5.7735', '60.0', '위치·속도·가속도 연속. 서보 캠에서 가장 널리 쓰는 범용 곡선.'],
      ['수정 사다리꼴 (Modified Trapezoid)', '0~1/8: S″ = Ca·sin(πx/2b)<br>1/8~3/8: S″ = Ca<br>3/8~1/2: S″ = Ca·cos(π(1/2−x)/2b), b = 1/8', '2', '4.8881', '61.43', '최대 가속도 최소(관성 부하 큰 축). 저크가 거칠어 진동에 약함.']
    ];
    box.innerHTML =
      '<h3>캠 선도 공식·계수 <span class="src-tag">무차원 x = 구간 진행률 0~1</span></h3>' +
      '<div class="mini-formula">v<sub>max</sub> = Cv × h ÷ T &nbsp;·&nbsp; a<sub>max</sub> = Ca × h ÷ T² &nbsp;·&nbsp; T = 마스터 구간 ÷ 마스터 속도 &nbsp;·&nbsp; 1 G = 9,806.65 mm/s²</div>' +
      '<div class="cam-scroll"><table class="mini-table"><thead><tr><th>곡선</th><th>무차원 식</th><th>Cv</th><th>Ca</th><th>Cj</th><th>특징</th></tr></thead><tbody>' +
      rows.map(function (r) {
        return '<tr><td>' + r[0] + '</td><td>' + r[1] + '</td><td>' + r[2] + '</td><td>' + r[3] + '</td><td>' + r[4] + '</td><td>' + r[5] + '</td></tr>';
      }).join('') + '</tbody></table></div>' +
      '<p class="mini">계수는 Rothbart·Norton 캠 설계 표준값(무차원 최대속도 Cv, 최대가속도 Ca, 최대저크 Cj)입니다. 여기서 계산한 값은 <b>이상적인 강체 캠</b> 기준이며, 실제 축에서는 모터 토크·감속기 백래시·기구 강성·진동이 더해집니다.</p>' +
      '<p class="mini">TIA Portal에서는 캠 객체(<code>TO_Cam</code>)에 마스터·슬레이브 포인트 테이블을 넣고, <code>MC_CamIn</code>으로 두 축을 연결해 마스터 위치에 종속된 슬레이브 운동을 만듭니다. 이 화면은 그 포인트 값을 만들기 위한 계산 도구이며, 지멘스 내부 파라미터 번호나 보간 규격은 확인된 범위에서만 안내합니다.</p>' +
      '<p class="mini warn">캠 포인트를 실기에 넣기 전에 ① 기구 스트로크·한계 초과 여부 ② 저크·진동(소음, 공진) ③ 모터·감속기 토크와 부하율 ④ 비상정지 시 거동을 반드시 확인하세요.</p>';
  }

  /* ================= 시작 ================= */
  function render() { if (buildUI()) { renderSegs(); update(); } }

  window.PDCAM = { render: render, update: function () { if (buildUI()) update(); }, profile: function () { return compute(); } };

  document.addEventListener('DOMContentLoaded', function () {
    var h = location.hash || '';
    if (h.indexOf('#view=calc') === 0) render();
  });
})();
