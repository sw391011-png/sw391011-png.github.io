/* 청약 가점·특공·대출 계산기 — app.js
   기준: 「주택공급에 관한 규칙」(2026.11.24. 시행) 별표 1·별표 2,
        청약홈 가점계산기·특별공급 안내, 주택도시기금·HF 고시(2026.12)
   모든 계산은 브라우저 안에서만 하고, 입력값은 localStorage에만 저장합니다. */
(function () {
  "use strict";

  var $ = function (id) { return document.getElementById(id); };
  var STORE = "cheongyak_v1";

  /* ── 도시근로자 가구원수별 월평균소득 (2025년도 기준, 원 → 만원) ── */
  var CITY_INCOME = { 1: 753.3763, 2: 753.3763, 3: 753.3763, 4: 880.2202, 5: 932.6985, 6: 990.6263, 7: 1048.5541, 8: 1106.4819 };
  var CITY_INCOME_PER_EXTRA = 57.9278; /* 9인 이상은 8인 기준 + 1인당 57.9278만원 */

  /* ── 민영주택 예치금 (만원) ── */
  var DEP_ROWS = [
    { label: "85㎡ 이하", short: "85㎡", v: { sb: 300, metro: 250, etc: 200 } },
    { label: "102㎡ 이하", short: "102㎡", v: { sb: 600, metro: 400, etc: 300 } },
    { label: "135㎡ 이하", short: "135㎡", v: { sb: 1000, metro: 700, etc: 400 } },
    { label: "모든 면적", short: "모든 면적", v: { sb: 1500, metro: 1000, etc: 500 } }
  ];
  var DEP_COL = { sb: "서울·부산", metro: "그 밖의 광역시", etc: "그 밖의 시·군" };

  var won = function (manwon) {
    if (manwon === null || manwon === undefined || isNaN(manwon)) return "–";
    var n = Math.round(manwon);
    if (n >= 10000) {
      var eok = Math.floor(n / 10000), rest = n % 10000;
      return eok + "억" + (rest ? " " + rest.toLocaleString("ko-KR") + "만" : "") + "원";
    }
    return n.toLocaleString("ko-KR") + "만원";
  };
  var num = function (v) { var n = parseFloat(v); return isFinite(n) ? n : 0; };
  var pct1 = function (v) { return (Math.round(v * 10) / 10).toLocaleString("ko-KR"); };

  /* ── 날짜 ── */
  function parseDate(s) {
    if (!s) return null;
    var p = String(s).split("-");
    if (p.length !== 3) return null;
    var y = +p[0], m = +p[1], d = +p[2];
    if (!y || !m || !d) return null;
    var dt = new Date(y, m - 1, d);
    if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return null;
    return dt;
  }
  function addYears(d, n) { var r = new Date(d.getTime()); r.setFullYear(r.getFullYear() + n); return r; }
  function startOfDay(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
  function fullYears(a, b) {
    if (!a || !b || b < a) return 0;
    var y = b.getFullYear() - a.getFullYear();
    var anniv = addYears(a, y);
    if (anniv > b) y -= 1;
    return Math.max(0, y);
  }
  function fullMonths(a, b) {
    if (!a || !b || b < a) return 0;
    var m = (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth());
    if (b.getDate() < a.getDate()) m -= 1;
    return Math.max(0, m);
  }
  function monthsAfterYears(a, years) {
    var anniv = addYears(a, years);
    return fullMonths(anniv, addYears(a, years + 1)) || 12;
  }
  function fmt(d) {
    if (!d) return "–";
    var m = String(d.getMonth() + 1), dd = String(d.getDate());
    return d.getFullYear() + "." + (m.length < 2 ? "0" + m : m) + "." + (dd.length < 2 ? "0" + dd : dd);
  }
  function isoDate(d) {
    var m = String(d.getMonth() + 1), dd = String(d.getDate());
    return d.getFullYear() + "-" + (m.length < 2 ? "0" + m : m) + "-" + (dd.length < 2 ? "0" + dd : dd);
  }
  function todayStr() {
    var d = new Date();
    var m = String(d.getMonth() + 1), dd = String(d.getDate());
    return d.getFullYear() + "-" + (m.length < 2 ? "0" + m : m) + "-" + (dd.length < 2 ? "0" + dd : dd);
  }

  /* ── 입력 읽기 ── */
  function readForm() {
    return {
      base: $("fBase").value || todayStr(),
      birth: $("fBirth").value,
      married: $("fMarried").value === "married",
      marryDate: $("fMarryDate").value,
      house: $("fHouse").value,
      dispose: $("fDispose").value,
      spouseDispose: $("fSpouseDispose").value,
      household: $("fHousehold").checked,
      elderOwn: +$("fElderOwn").value || 0,
      elderSpouse: +$("fElderSpouse").value || 0,
      elderSame: $("fElderSame").checked,
      childMinor: num($("fChildMinor").value),
      childYoung: num($("fChildYoung").value),
      child30: num($("fChild30").value),
      child30Same: $("fChild30Same").checked,
      lastBirth: $("fLastBirth").value,
      acctDate: $("fAcctDate").value,
      pay: num($("fPay").value),
      deposit: num($("fDeposit").value),
      spouseAcct: $("fSpouseAcct").value,
      income: num($("fIncome").value),
      dual: $("fDual").checked,
      asset: num($("fAsset").value),
      netWorth: num($("fNetWorth").value),
      first: $("fFirst").checked,
      tax5: $("fTax5").checked,
      noWin: $("fNoWin").checked,
      elder65: $("fElder65").checked,
      head: $("fHead").checked,
      region: $("fRegion").value,
      price: num($("fPrice").value),
      jeonse: num($("fJeonse").value),
      area: num($("fArea").value),
      term: +$("fTerm").value || 30
    };
  }

  /* ── 파생 값 ── */
  function isMetro(region) { return region === "서울" || region === "인천" || region === "경기"; }
  function depRegionOf(region) {
    if (region === "서울" || region === "부산") return "sb";
    if (["인천", "대구", "광주", "대전", "울산"].indexOf(region) >= 0) return "metro";
    return "etc";
  }
  function areaRow(area) {
    if (!area) return -1;
    if (area <= 85) return 0;
    if (area <= 102) return 1;
    if (area <= 135) return 2;
    return 3;
  }
  function hasChildUnder2(v) {
    var b = parseDate(v.lastBirth), base = parseDate(v.base);
    if (!b || !base || b > base) return false;
    return b > addYears(base, -2); /* 2세 미만(2세가 되는 날 포함) */
  }
  function marriageYears(v) {
    var m = parseDate(v.marryDate), base = parseDate(v.base);
    if (!m || !base) return null;
    return fullYears(m, base);
  }
  function householdSize(v) {
    var n = 1 + (v.married ? 1 : 0) + v.childMinor + v.childYoung + v.child30;
    if (v.elderSame && v.head) n += v.elderOwn + (v.married ? v.elderSpouse : 0);
    return n;
  }

  // 누락·모순 날짜는 0점으로 오인하지 않도록 결과를 보류한다.
  function scoreIssues(v) {
    var base = parseDate(v.base), birth = parseDate(v.birth), issues = [];
    if (!base || !birth || birth > base) issues.push("생년월일과 공고 기준일을 확인해 주세요.");
    function dateCheck(value, label, required, own) {
      var d = parseDate(value);
      if ((required || value) && (!d || (base && d > base) || (own && birth && d < birth))) issues.push(label + "을 확인해 주세요.");
    }
    if (v.married) dateCheck(v.marryDate, "혼인신고일", true, true);
    if (v.house === "disposed") dateCheck(v.dispose, "주택 처분일", true, true);
    if (v.married) dateCheck(v.spouseDispose, "배우자 처분일", false, false);
    dateCheck(v.acctDate, "청약통장 가입일", true, true);
    if (v.married) dateCheck(v.spouseAcct, "배우자 통장 가입일", false, false);
    dateCheck(v.lastBirth, "막내 생년월일", false, true);
    ["childMinor","childYoung","child30","elderOwn","elderSpouse","pay"].forEach(function(k) {
      if (!Number.isInteger(v[k]) || v[k] < 0) issues.push("가족 수와 납입 횟수는 0 이상의 정수로 입력해 주세요.");
    });
    ["deposit","income","asset","netWorth","price","jeonse","area"].forEach(function(k) {
      if (!Number.isFinite(v[k]) || v[k] < 0) issues.push("금액과 면적은 0 이상의 수로 입력해 주세요.");
    });
    return issues.filter(function(x,i,a){return a.indexOf(x)===i;});
  }
  function withinYears(start, base, years) {
    return !!(start && base && start <= base && base <= addYears(start, years));
  }

  /* ── 가점 ── */
  function calcScore(v) {
    var base = parseDate(v.base), birth = parseDate(v.birth);
    var issues = scoreIssues(v);
    var out = { total: 0, parts: {}, basis: [], ready: issues.length === 0, issues: issues };

    var ownsHouse = v.house === "owned";
    var homeless = !ownsHouse && v.household && v.house !== "owned";
    if (v.house === "small") homeless = v.household; /* 소형·저가주택은 무주택으로 봄 */

    /* 무주택기간 */
    var h = { score: 0, years: 0, months: 0, start: null, detail: "" };
    var b30 = birth ? addYears(birth, 30) : null;
    var start = b30;
    if (v.married && v.marryDate) {
      var md = parseDate(v.marryDate);
      if (md && b30 && md < b30) start = md;
    }
    var dispose = parseDate(v.dispose);
    if (v.house === "disposed" && dispose && start && dispose > start) start = dispose;
    var spouseDispose = parseDate(v.spouseDispose);
    if (v.married && spouseDispose && start && spouseDispose > start) start = spouseDispose;

    if (!birth || !base) {
      h.detail = "생년월일과 기준일을 넣어 주세요.";
    } else if (ownsHouse || !v.household) {
      h.detail = ownsHouse
        ? "현재 주택을 보유해 무주택기간 점수가 0점이에요. 소형·저가주택 1채만 있다면 ‘소형·저가주택’으로 바꿔 보세요."
        : "세대원 중 주택을 보유한 사람이 있어 0점이에요.";
      h.start = null;
    } else if (base < start) {
      h.detail = "아직 무주택 기간이 시작되지 않았어요(만 30세 미만 미혼 등).";
      h.start = start;
    } else {
      h.start = start;
      h.years = fullYears(start, base);
      h.months = fullMonths(addYears(start, h.years), base);
      h.score = Math.min(32, 2 * (h.years + 1));
      h.detail = yearsText(h.years, h.months);
    }
    out.parts.h = h;

    /* 부양가족 */
    var cnt = 0;
    if (v.married) cnt += 1;
    if (v.elderSame && v.head) cnt += v.elderOwn + (v.married ? v.elderSpouse : 0);
    cnt += v.childMinor + v.childYoung + (v.child30Same ? v.child30 : 0);
    var f = { count: cnt, score: Math.min(35, 5 * (Math.min(cnt, 6) + 1)) };
    out.parts.f = f;

    /* 통장 */
    var acct = parseDate(v.acctDate);
    var t = { months: 0, score: 0, minor: 0, recogMinor: 0, detail: "", spouseScore: 0, spouseMonths: 0 };
    if (acct && base && base >= acct) {
      var totalM = fullMonths(acct, base);
      var minorM = 0, recog = 0;
      if (birth) {
        var adult = addYears(birth, 19);
        if (acct < adult) {
          var mEnd = new Date(Math.min(adult.getTime(), base.getTime()));
          if (mEnd > acct) {
            minorM = fullMonths(acct, mEnd);
            var cut = new Date(2024, 0, 1);
            var preEnd = new Date(Math.min(mEnd.getTime(), cut.getTime()));
            var preM = preEnd > acct ? fullMonths(acct, preEnd) : 0;
            var postM = minorM - preM;
            recog = Math.min(60, Math.min(preM, 24) + Math.max(0, postM));
          }
        }
      }
      t.months = totalM - minorM + recog;
      t.minor = minorM; t.recogMinor = recog;
      if (t.months < 6) t.score = 1;
      else if (t.months < 12) t.score = 2;
      else t.score = Math.min(17, 2 + Math.floor(t.months / 12));
      t.detail = yearsText(Math.floor(t.months / 12), t.months % 12);
    } else {
      t.detail = acct ? "가입일이 기준일보다 늦어요." : "통장 가입일을 넣어 주세요.";
    }
    var sp = parseDate(v.spouseAcct);
    if (v.married && sp && base && base >= sp) {
      t.spouseMonths = fullMonths(sp, base);
      var half = t.spouseMonths / 2;
      t.spouseScore = half < 6 ? 1 : (half < 12 ? 2 : 3);
    }
    out.parts.t = t;

    var own = t.score + t.spouseScore;
    var capped = Math.min(17, own);
    out.parts.t.effective = capped;
    out.parts.t.capped = own > 17;

    out.total = h.score + f.score + capped;
    out.homeless = homeless;

    /* 근거 */
    out.basis = [];
    if (birth) {
      out.basis.push({ k: "만 30세 도달", v: fmt(b30) });
      if (v.married && parseDate(v.marryDate)) out.basis.push({ k: "혼인신고일", v: fmt(parseDate(v.marryDate)) + (parseDate(v.marryDate) < b30 ? " (30세 전 → 이 날부터)" : " (30세 후 → 30세 도달일부터)") });
      if (v.house === "disposed" && dispose) out.basis.push({ k: "주택 처분일", v: fmt(dispose) });
      if (v.married && spouseDispose) out.basis.push({ k: "배우자 처분일", v: fmt(spouseDispose) });
      out.basis.push({ k: "무주택 기산일", v: h.start ? fmt(h.start) : "–", em: true });
      out.basis.push({ k: "기준일", v: fmt(base) });
    }
    return out;
  }
  function yearsText(y, m) {
    if (!y && !m) return "0년";
    return (y ? y + "년 " : "") + (m ? m + "개월" : (y ? "0개월" : ""));
  }

  /* ── 특별공급 ── */
  function calcSpecial(v, score) {
    var base = parseDate(v.base);
    var monthly = v.income / 12;
    var hh = householdSize(v);
    var cityBase = CITY_INCOME[hh] || (hh > 8 ? CITY_INCOME[8] + (hh - 8) * CITY_INCOME_PER_EXTRA : CITY_INCOME[Math.max(1, Math.min(8, hh))] || CITY_INCOME[3]);
    var pct = v.income > 0 ? monthly / cityBase * 100 : null;
    var acctMonths = (function () {
      var a = parseDate(v.acctDate);
      return a && base && base > a ? fullMonths(a, base) : 0;
    })();
    var needDep = DEP_ROWS[0].v[depRegionOf(v.region)];
    var p1 = !!(acctMonths >= 6 && v.pay >= 6 && v.deposit >= needDep);
    var p1long = !!(acctMonths >= 24 && v.pay >= 24 && v.deposit >= needDep);
    var homeless = score.homeless;
    var childCount = v.childMinor + v.childYoung + v.child30;
    var baby = hasChildUnder2(v);
    var marryY = marriageYears(v);
    var noWinOk = v.noWin || baby; /* 출산특례 */
    var assetOk = v.asset > 0 && v.asset <= 33100;
    var list = [];

    function ck(pass, ok, fail) { return { pass: !!pass, text: pass ? ok : (fail || ok) }; }

    /* 1. 생애최초 */
    (function () {
      var checks = [
        ck(v.first, "생애최초 요건 충족(세대 전원 주택 소유 이력 없음)", "생애최초가 아니에요(체크하지 않았거나 주택 소유 이력이 있음)"),
        ck(homeless, "무주택세대구성원", "무주택세대구성원이 아니에요"),
        ck(v.married || childCount > 0, "혼인 중이거나 미혼 자녀가 있어요", "혼인 중도 아니고 자녀도 없어요(1인가구는 추첨만 가능)"),
        ck(v.tax5, "5년 이상 소득세 납부", "소득세 납부 5년 미만이에요"),
        ck(p1, "통장 1순위(가입 6개월·예치금 " + won(needDep) + ")", "통장 1순위 요건이 부족해요(가입 6개월·납입 6회·예치금 " + won(needDep) + ")"),
        ck(v.income > 0 && (pct <= 160 || assetOk), "소득 160% 이내 또는 부동산 3억 3,100만원 이하", v.income > 0 ? "소득이 160%를 넘고 부동산도 3억 3,100만원을 넘어요" : "소득을 입력해 주세요"),
        ck(noWinOk, "특별공급 당첨 이력 없음", "특공 당첨 이력이 있어요(출산특례 대상이면 예외)")
      ];
      var bad = checks.filter(function (c) { return !c.pass; });
      var status, why;
      if (bad.length) { status = "no"; why = "먼저 확인할 조건: " + bad[0].text; }
      else if (pct <= 130) { status = "ok"; why = "우선공급(물량 50%) 경쟁 대상이에요." + (baby ? " 2세 미만 자녀가 있어 신생아 우선공급(20%)에서 먼저 뽑힙니다." : ""); }
      else if (pct <= 160) { status = "mid"; why = "일반공급(물량 20%) 경쟁 대상이에요."; }
      else { status = "lot"; why = "소득이 기준을 넘어 부동산 3억 3,100만원 이하 추첨공급 대상이에요."; }
      list.push({
        key: "first", name: "생애최초", tag: "민영 물량 7%", where: "전용 85㎡ 이하 · 세대 전원 주택 소유 이력 없음",
        status: status, why: why, checks: checks,
        foot: "청약통장은 지역·단지에 따라 24개월까지 요구해요. 1인가구는 추첨제로만 신청할 수 있습니다."
      });
    })();

    /* 2. 신혼부부 */
    (function () {
      var within7 = v.married && withinYears(parseDate(v.marryDate), base, 7);
      var needU = v.dual ? 120 : 100, needG = v.dual ? 160 : 140;
      var checks = [
        ck(within7, "혼인 7년 이내", v.married ? (marryY === null ? "혼인신고일을 넣어 주세요" : "공고일 기준 혼인신고일부터 7년을 넘었는지 확인하세요") : "기혼이 아니에요"),
        ck(homeless, "공고일 기준 무주택", "무주택이 아니에요"),
        ck(p1, "청약통장 1순위", "청약통장 1순위 요건이 부족해요"),
        ck(v.income > 0 && (pct <= needG || assetOk), "소득 " + needG + "% 이내 또는 부동산 3억 3,100만원 이하", v.income > 0 ? "소득이 " + needG + "%를 넘고 부동산도 기준을 넘어요" : "소득을 입력해 주세요"),
        ck(noWinOk, "특별공급 당첨 이력 없음(혼인 전 이력 배제)", "특공 당첨 이력이 있어요")
      ];
      var bad = checks.filter(function (c) { return !c.pass; });
      var status, why;
      if (bad.length) { status = "no"; why = "먼저 확인할 조건: " + bad[0].text; }
      else if (pct <= needU) {
        status = "ok";
        why = baby ? "신생아 우선공급(물량 25%) 대상이에요. 경쟁 시 미성년 자녀 수가 많을수록 유리합니다." : "우선공급(물량 25%) 대상이에요.";
      } else if (pct <= needG) {
        status = "mid";
        why = baby ? "신생아 일반공급(물량 10%) 대상이에요." : "일반공급(물량 10%) 대상이에요.";
      } else { status = "lot"; why = "소득 초과로 부동산 3억 3,100만원 이하 추첨공급(30%) 대상이에요."; }
      list.push({
        key: "newly", name: "신혼부부", tag: "민영 물량 23%", where: "혼인 7년 이내 · 전용 85㎡ 이하",
        status: status, why: why, checks: checks,
        foot: (v.dual ? "맞벌이 기준 120/160%(우선/일반)" : "외벌이 기준 100/140%(우선/일반), 부부 모두 소득이 있으면 120/160%까지 넓어져요") + ". 민영 물량은 신생아 우선 25% + 신생아 일반 10% + 우선 25% + 일반 10% + 추첨 30%로 나뉩니다."
      });
    })();

    /* 3. 신생아 */
    (function () {
      var checks = [
        ck(baby, "공고일 기준 2세 미만 자녀가 있어요", "2세 미만 자녀가 없어요(막내 생년월일 확인)"),
        ck(homeless, "무주택세대구성원", "무주택이 아니에요"),
        ck(p1, "민영 1순위(가입 6개월·예치금)", "통장 1순위 요건이 부족해요"),
        ck(v.income > 0 && (pct <= 160 || assetOk), "소득 160% 이내 또는 부동산 3억 3,100만원 이하", v.income > 0 ? "소득·자산 기준을 넘어요" : "소득을 입력해 주세요"),
        ck(noWinOk, "특별공급 당첨 이력 없음", "특공 당첨 이력이 있어요")
      ];
      var bad = checks.filter(function (c) { return !c.pass; });
      var status, why;
      if (bad.length) { status = "no"; why = "먼저 확인할 조건: " + bad[0].text; }
      else if (pct <= 130) { status = "ok"; why = "우선공급(물량 50%) 대상이에요."; }
      else if (pct <= 160) { status = "mid"; why = "일반공급(물량 20%) 대상이에요."; }
      else { status = "lot"; why = "추첨공급 대상이에요(부동산 3억 3,100만원 이하)."; }
      list.push({
        key: "baby", name: "신생아", tag: "2026 신설 · 10%", where: "2세 미만 자녀 · 혼인 기간 무관",
        status: status, why: why, checks: checks,
        foot: "2026.6.15. 시행. 신혼부부 특공의 신생아 우선공급과 별개라 두 유형 모두 신청할 수 있어요."
      });
    })();

    /* 4. 다자녀 */
    (function () {
      var checks = [
        ck(v.childMinor >= 2, "미성년 자녀 " + v.childMinor + "명(2명 이상)", "미성년 자녀가 2명 이상이어야 해요"),
        ck(homeless, "무주택세대구성원", "무주택이 아니에요"),
        ck(p1, "청약통장 1순위", "통장 1순위 요건이 부족해요"),
        ck(noWinOk, "특별공급 당첨 이력 없음", "특공 당첨 이력이 있어요")
      ];
      var bad = checks.filter(function (c) { return !c.pass; });
      list.push({
        key: "multi", name: "다자녀가구", tag: "민영 물량 10%", where: "미성년 자녀 2명 이상",
        status: bad.length ? "no" : "ok",
        why: bad.length ? "먼저 확인할 조건: " + bad[0].text : "민영주택은 소득 기준이 없어 배점 경쟁으로 뽑아요. 자녀 수·무주택기간이 길수록 유리합니다.",
        checks: checks,
        foot: "국민주택(공공)은 소득 120%(맞벌이 200%) 기준이 붙고, 공공주택은 자산 요건도 봐요."
      });
    })();

    /* 5. 노부모부양 */
    (function () {
      var checks = [
        ck(v.elder65, "만 65세 이상 직계존속을 3년 이상 부양", "만 65세 이상 직계존속 3년 이상 부양 요건이 없어요"),
        ck(v.head, "세대주", "세대주만 신청할 수 있어요"),
        ck(homeless, "무주택세대주", "무주택이 아니에요"),
        ck(p1long, "통장 24개월·24회·예치금", "통장 가입 24개월·납입 24회 요건이 부족해요"),
        ck(noWinOk, "특별공급 당첨 이력 없음", "특공 당첨 이력이 있어요")
      ];
      var bad = checks.filter(function (c) { return !c.pass; });
      list.push({
        key: "parent", name: "노부모부양", tag: "민영 물량 3%", where: "만 65세 이상 직계존속 3년 이상 동거",
        status: bad.length ? "no" : "ok",
        why: bad.length ? "먼저 확인할 조건: " + bad[0].text : "민영주택은 가점제로 뽑아요. 지금 가점 " + score.total + "점이 그대로 쓰입니다.",
        checks: checks,
        foot: "피부양자(부모님)와 그 배우자가 주택을 소유했던 기간은 무주택기간에서 빠져요."
      });
    })();

    return { list: list, pct: pct, monthly: monthly, cityBase: cityBase, hh: hh, baby: baby, acctMonths: acctMonths, incomeReady: v.income > 0 && pct !== null };
  }

  /* ── 대출 ── */
  var NEWBORN_RATE = [[2000, 2.05], [4000, 2.40], [6000, 2.65], [8500, 2.90], [10000, 3.20], [13000, 3.50], [15000, 3.80], [17000, 4.15], [20000, 4.50]];
  var DIDIM_RATE = [[2000, 3.10], [4000, 3.45], [7000, 3.80], [8500, 4.15]];
  var BOGEUM_RATE = { 10: 5.00, 15: 5.10, 20: 5.15, 30: 5.20 };
  function bandRate(table, income, fallback) {
    for (var i = 0; i < table.length; i++) if (income <= table[i][0]) return table[i][1];
    return fallback;
  }
  function monthlyPay(principal, ratePct, years) {
    if (principal <= 0) return 0;
    var r = ratePct / 100 / 12, n = years * 12;
    if (r === 0) return principal / n;
    return principal * r / (1 - Math.pow(1 + r, -n));
  }
  function dtiCap(income, ratePct, years, ratio) {
    if (income <= 0) return 0;
    var pmt = income * ratio / 12;
    var r = ratePct / 100 / 12, n = years * 12;
    if (r === 0) return pmt * n;
    return pmt * (1 - Math.pow(1 + r, -n)) / r;
  }

  function calcLoans(v, score) {
    var metro = isMetro(v.region);
    var baby = hasChildUnder2(v);
    var marryY = marriageYears(v);
    var newly = v.married && withinYears(parseDate(v.marryDate), parseDate(v.base), 7);
    var twoChild = v.childMinor >= 2;
    var oneChild = v.childMinor >= 1;
    var homeless = score.homeless;
    var price = v.price, jeonse = v.jeonse, area = v.area, term = v.term;
    var list = [];

    function ck(pass, ok, fail) { return { pass: !!pass, text: pass ? ok : (fail || ok) }; }
    function push(o) { list.push(o); }

    /* 1. 신생아 특례 디딤돌 */
    (function () {
      var incLimit = v.dual ? 20000 : 13000;
      var checks = [
        ck(baby, "출산 2년 내 자녀(2023.1.1. 이후 출생)", "출산 2년 내 자녀가 없어요"),
        ck(homeless, "무주택 세대주", "무주택이 아니에요"),
        ck(v.income > 0 && v.income <= incLimit, "부부합산 " + won(incLimit) + " 이하", v.income > 0 ? "소득이 기준(" + won(incLimit) + ")을 넘어요" + (v.dual ? " · 부부 각 1억 3,000만원 이하인지도 확인" : "") : "소득을 입력해 주세요"),
        ck(v.netWorth > 0 && v.netWorth <= 51100, "순자산 5억 1,100만원 이하", "순자산 기준(5억 1,100만원)을 넘거나 미입력"),
        ck(price > 0 && price <= 90000, "주택가격 9억원 이하", price > 0 ? "주택가격 9억원 초과" : "주택가격을 입력해 주세요"),
        ck(area > 0 && area <= 85, "전용 85㎡ 이하", area > 0 ? "전용 85㎡ 초과(읍·면 지역은 100㎡까지)" : "전용면적을 입력해 주세요")
      ];
      var okBase = baby && homeless && v.income > 0 && v.income <= incLimit && v.netWorth > 0 && v.netWorth <= 51100 && price > 0 && price <= 90000 && area > 0 && area <= 85;
      var ltv = (v.first && !metro) ? 80 : 70;
      var rate = bandRate(NEWBORN_RATE, v.income, 4.50) - (metro ? 0 : 0.2);
      var cap = Math.min(40000, price * ltv / 100, dtiCap(v.income, rate, term, 0.6));
      push({
        name: "신생아 특례 디딤돌", sub: "구입자금 · 출산가구 특례금리",
        status: okBase ? "ok" : "no",
        cells: [
          { k: "예상 한도", v: okBase ? won(cap) : "–", accent: true },
          { k: "금리(연)", v: okBase ? rate.toFixed(2) + "%" : "1.80~4.50%" },
          { k: "월 상환액", v: okBase ? won(monthlyPay(cap, rate, term)) : "–" }
        ],
        why: okBase
          ? "LTV " + ltv + "%와 DTI 60%, 상한 4억원 중 가장 작은 금액이에요. 특례금리는 기본 5년, 추가 출산 1명당 5년 연장(최대 15년)입니다."
          : "확인 필요: " + (checks.filter(function (c) { return !c.pass; })[0] || { text: "" }).text,
        checks: checks,
        note: "2025.6.27. 이전 매매계약은 한도 5억원이 적용될 수 있어요. 특례금리 종료 후에는 소득별 일반금리로 바뀝니다."
      });
    })();

    /* 2. 일반 디딤돌 */
    (function () {
      var incLimit = v.first || twoChild ? 7000 : (newly ? 8500 : 6000);
      var priceLimit = (newly || twoChild) ? 60000 : 50000;
      var capLimit = v.first ? 24000 : ((newly || twoChild) ? 32000 : 20000);
      var checks = [
        ck(homeless, "무주택 세대주", "무주택이 아니에요"),
        ck(v.income > 0 && v.income <= incLimit, "소득 " + won(incLimit) + " 이하", v.income > 0 ? "소득이 기준(" + won(incLimit) + ")을 넘어요" : "소득을 입력해 주세요"),
        ck(v.netWorth > 0 && v.netWorth <= 51100, "순자산 5억 1,100만원 이하", v.netWorth > 0 ? "순자산 기준(5억 1,100만원) 초과" : "순자산을 입력해 주세요"),
        ck(price > 0 && price <= priceLimit, "주택가격 " + won(priceLimit) + " 이하", price > 0 ? "주택가격 기준(" + won(priceLimit) + ") 초과" : "주택가격을 입력해 주세요"),
        ck(area > 0 && area <= 85, "전용 85㎡ 이하", area > 0 ? "전용 85㎡ 초과" : "전용면적을 입력해 주세요")
      ];
      var okBase = homeless && v.income > 0 && v.income <= incLimit && v.netWorth > 0 && v.netWorth <= 51100 && price > 0 && price <= priceLimit && area > 0 && area <= 85;
      var ltv = (v.first && !metro) ? 80 : 70;
      var rate = bandRate(DIDIM_RATE, v.income, 4.15) - (metro ? 0 : 0.2);
      var cap = Math.min(capLimit, price * ltv / 100, dtiCap(v.income, rate, term, 0.6));
      push({
        name: "일반 디딤돌", sub: "구입자금 · 무주택 서민",
        status: okBase ? "ok" : "no",
        cells: [
          { k: "예상 한도", v: okBase ? won(cap) : "–", accent: true },
          { k: "금리(연)", v: okBase ? rate.toFixed(2) + "%" : "2.85~4.15%" },
          { k: "월 상환액", v: okBase ? won(monthlyPay(cap, rate, term)) : "–" }
        ],
        why: okBase
          ? "상한 " + won(capLimit) + "·LTV " + ltv + "%·DTI 60% 중 가장 작은 금액이에요."
          : "확인 필요: " + (checks.filter(function (c) { return !c.pass; })[0] || { text: "" }).text,
        checks: checks,
        note: "생애최초·2자녀 7,000만원, 신혼 8,500만원까지 소득 기준이 넓어져요. 지방 주택은 0.2%p 낮습니다."
      });
    })();

    /* 3. 보금자리론 */
    (function () {
      var incLimit = twoChild ? 10000 : (oneChild ? 9000 : (newly ? 8500 : 7000));
      var capLimit = v.first ? 42000 : (twoChild ? 40000 : 36000);
      var checks = [
        ck(homeless || v.house === "owned", "무주택 또는 1주택", "2주택 이상은 신청할 수 없어요"),
        ck(v.income > 0 && v.income <= incLimit, "소득 " + won(incLimit) + " 이하", v.income > 0 ? "소득이 기준(" + won(incLimit) + ")을 넘어요" : "소득을 입력해 주세요"),
        ck(price > 0 && price <= 60000, "주택가격 6억원 이하", price > 0 ? "주택가격 6억원 초과" : "주택가격을 입력해 주세요")
      ];
      var okBase = (homeless || v.house === "owned") && v.income > 0 && v.income <= incLimit && price > 0 && price <= 60000;
      var ltv = (v.first && !metro) ? 80 : 70;
      var rate = BOGEUM_RATE[term] || 5.20;
      var cap = Math.min(capLimit, price * ltv / 100, dtiCap(v.income, rate, term, 0.6));
      push({
        name: "보금자리론", sub: "고정금리 · 한국주택금융공사",
        status: okBase ? "ok" : "no",
        cells: [
          { k: "예상 한도", v: okBase ? won(cap) : "–", accent: true },
          { k: "금리(연)", v: okBase ? rate.toFixed(2) + "%" : "5.00~5.30%" },
          { k: "월 상환액", v: okBase ? won(monthlyPay(cap, rate, term)) : "–" }
        ],
        why: okBase
          ? "만기까지 고정금리라 금리 상승 걱정이 없어요. 우대금리(신혼 0.3%p·다자녀 0.5~0.7%p 등)를 빼면 최저 4%대까지 내려갑니다."
          : "확인 필요: " + (checks.filter(function (c) { return !c.pass; })[0] || { text: "" }).text,
        checks: checks,
        note: "2026년 12월 공시 아낌e 기준(10년 5.00% ~ 30년 5.20%)이고, 규제지역은 0.2%p 가산돼요."
      });
    })();

    /* 4. 버팀목 전세 */
    (function () {
      var incLimit = newly ? 7500 : (twoChild ? 6000 : 5000);
      var depLimit = (newly || twoChild) ? (metro ? 40000 : 30000) : (metro ? 30000 : 20000);
      var capLimit = (newly || twoChild) ? (metro ? 25000 : 16000) : (metro ? 12000 : 8000);
      var ratio = (newly || twoChild) ? 80 : 70;
      var checks = [
        ck(homeless, "무주택 세대주", "무주택이 아니에요"),
        ck(v.income > 0 && v.income <= incLimit, "소득 " + won(incLimit) + " 이하", v.income > 0 ? "소득이 기준(" + won(incLimit) + ")을 넘어요" : "소득을 입력해 주세요"),
        ck(v.netWorth > 0 && v.netWorth <= 34500, "순자산 3억 4,500만원 이하", v.netWorth > 0 ? "순자산 기준(3억 4,500만원) 초과" : "순자산을 입력해 주세요"),
        ck(jeonse > 0 && jeonse <= depLimit, "보증금 " + won(depLimit) + " 이하", jeonse > 0 ? "보증금 기준(" + won(depLimit) + ") 초과" : "전세 보증금을 입력해 주세요")
      ];
      var okBase = homeless && v.income > 0 && v.income <= incLimit && v.netWorth > 0 && v.netWorth <= 34500 && jeonse > 0 && jeonse <= depLimit;
      var rate = bandRate([[2000, 2.7], [4000, 2.9], [6000, 3.2], [7500, 3.5]], v.income, 3.5) - (metro ? 0 : 0.2);
      var cap = Math.min(capLimit, jeonse * ratio / 100);
      push({
        name: "버팀목 전세대출", sub: "전세자금 · 주택도시기금",
        status: okBase ? "ok" : "no",
        cells: [
          { k: "예상 한도", v: okBase ? won(cap) : "–", accent: true },
          { k: "금리(연)", v: okBase ? rate.toFixed(2) + "%" : "2.50~3.50%" },
          { k: "월 이자", v: okBase ? won(cap * rate / 100 / 12) : "–" }
        ],
        why: okBase
          ? "보증금의 " + ratio + "%와 상한 " + won(capLimit) + " 중 작은 금액이에요. 만기일시상환이라 매달 이자만 냅니다."
          : "확인 필요: " + (checks.filter(function (c) { return !c.pass; })[0] || { text: "" }).text,
        checks: checks,
        note: "신혼 7,500만원·2자녀 6,000만원까지 소득 기준이 넓어지고, 보증금·한도도 커집니다."
      });
    })();

    return list;
  }

  /* ── 렌더 ── */
  function badgeOf(status) {
    if (status === "ok") return { cls: "ok", text: "입력 조건 충족" };
    if (status === "mid") return { cls: "mid", text: "일반공급" };
    if (status === "lot") return { cls: "lot", text: "추첨" };
    return { cls: "no", text: "추가 확인" };
  }

  function render() {
    var v = readForm();
    var s = calcScore(v);
    var sp = calcSpecial(v, s);
    var loans = calcLoans(v, s);

    /* 상단 pill */
    $("topScore").innerHTML = '<i class="live-dot" aria-hidden="true"></i><span class="live-word">실시간</span> 가점 <b>' + (s.ready ? s.total : "–") + "</b> / 84";
    renderFuture(v, s);

    /* 가점 */
    if (s.ready) {
      $("scoreTotal").textContent = s.total;
      $("gauge").style.setProperty("--p", Math.max(0, Math.min(100, s.total / 84 * 100)));
      $("scoreRank").textContent = "입력 조건 기준 예상 가점 · 당첨 순위는 단지마다 달라요";
      var n = [];
      if (s.parts.h.start) n.push("무주택 " + yearsText(s.parts.h.years, s.parts.h.months));
      n.push("부양가족 " + s.parts.f.count + "명");
      n.push("통장 " + (s.parts.t.months ? yearsText(Math.floor(s.parts.t.months / 12), s.parts.t.months % 12) : "미입력"));
      $("scoreNote").textContent = n.join(" · ");
    } else {
      $("scoreTotal").textContent = "–";
      $("gauge").style.setProperty("--p", 0);
      $("scoreRank").textContent = s.issues.join(" ");
      $("scoreNote").textContent = "";
    }

    var bd = [];
    bd.push(bdRow("무주택기간", s.parts.h.score, 32, s.parts.h.detail));
    bd.push(bdRow("부양가족수", s.parts.f.score, 35, s.parts.f.count + "명 (본인 제외)"));
    var tDetail = s.parts.t.detail;
    if (s.parts.t.spouseScore) tDetail += " + 배우자 " + s.parts.t.spouseScore + "점";
    if (s.parts.t.capped) tDetail += " · 17점 상한 적용";
    bd.push(bdRow("청약통장 가입기간", s.parts.t.effective || 0, 17, tDetail));
    $("breakdown").innerHTML = s.ready ? bd.join("") : "<li>필수 입력을 확인한 뒤 항목별 가점을 표시합니다.</li>";

    if (s.ready && s.basis.length) {
      $("basisBox").innerHTML = "<h4>무주택 기산일 계산</h4><ul>" + s.basis.map(function (r) {
        return '<li><span class="k">' + r.k + "</span><b" + (r.em ? ' class="em"' : "") + ">" + r.v + "</b></li>";
      }).join("") + "</ul>" + (s.parts.t.minor ? '<p class="fine">미성년 가입 ' + yearsText(Math.floor(s.parts.t.minor / 12), s.parts.t.minor % 12) + " 중 " + yearsText(Math.floor(s.parts.t.recogMinor / 12), s.parts.t.recogMinor % 12) + " 인정</p>" : "");
    } else {
      $("basisBox").innerHTML = '<p class="fine">생년월일과 기준일을 넣으면 만 30세 도달일·혼인신고일·처분일로 기산일을 계산해 드려요.</p>';
    }

    /* 특공 */
    var okCount = sp.list.filter(function (x) { return x.status !== "no"; }).length;
    if (sp.incomeReady) {
      $("spIncome").innerHTML = "부부합산 월 <b>" + Math.round(sp.monthly).toLocaleString("ko-KR") + "만원</b> · 도시근로자 " + sp.hh + (sp.hh > 8 ? "인 이상" : "인 이하") + " 기준 <b>" + pct1(sp.pct) + "%</b> <span>(기준 100% = 월 " + Math.round(sp.cityBase).toLocaleString("ko-KR") + "만원)</span>";
    } else {
      $("spIncome").innerHTML = "부부합산 연소득을 넣으면 도시근로자 월평균소득 대비 구간을 계산해 드려요.";
    }
    if (!s.ready) {
      $("spCount").textContent = "–";
      $("spList").innerHTML = '<p class="lead">가점 필수 입력을 확인하면 특별공급의 입력 조건을 비교합니다.</p>';
    } else {
    $("spCount").textContent = sp.list.length + "개 중 " + okCount + "개 입력 조건 충족";
    $("spList").innerHTML = sp.list.map(function (x) {
      var b = badgeOf(x.status);
      return '<article class="sp">' +
        '<div class="sp-top"><div><h3 class="sp-name">' + x.name + ' <span class="tag">' + x.tag + "</span></h3>" +
        '<p class="sp-where">' + x.where + "</p></div>" +
        '<span class="badge ' + b.cls + '">' + b.text + "</span></div>" +
        '<p class="sp-why">' + x.why + "</p>" +
        '<ul class="sp-checks">' + x.checks.map(function (c) {
          return '<li class="' + (c.pass ? "pass" : "fail") + '"><i>' + (c.pass ? "✓" : "✕") + "</i><span>" + c.text + "</span></li>";
        }).join("") + "</ul>" +
        '<p class="sp-foot">' + x.foot + "</p>" +
        "</article>";
    }).join("");
    }

    /* 대출 */
    var loanOk = loans.filter(function (l) { return l.status === "ok"; }).length;
    if (!s.ready) {
      $("loanCount").textContent = "–";
      $("loanList").innerHTML = '<p class="lead">가점 필수 입력을 확인하면 정책대출의 입력 조건과 예상 한도를 비교합니다.</p>';
    } else {
    $("loanCount").textContent = loans.length + "개 중 " + loanOk + "개 입력 조건 충족";
    $("loanList").innerHTML = loans.map(function (l) {
      var fails = l.checks.filter(function (c) { return !c.pass; });
      var needInput = l.status !== "ok" && fails.length && /미입력|입력해/.test(fails[0].text);
      var badgeCls = l.status === "ok" ? "ok" : (needInput ? "mid" : "no");
      var badgeText = l.status === "ok" ? "입력 조건 충족" : (needInput ? "입력 필요" : "추가 확인");
      return '<article class="loan">' +
        '<div class="loan-top"><div><h3 class="loan-name">' + l.name + '</h3><p class="loan-sub">' + l.sub + "</p></div>" +
        '<span class="badge ' + badgeCls + '">' + badgeText + "</span></div>" +
        '<div class="loan-grid">' + l.cells.map(function (c) {
          return '<div class="loan-cell"><span>' + c.k + "</span><b" + (c.accent ? ' class="accent"' : "") + ">" + c.v + "</b></div>";
        }).join("") + "</div>" +
        '<p class="loan-why">' + l.why + "</p>" +
        '<ul class="sp-checks loan-checks">' + l.checks.map(function (c) {
          return '<li class="' + (c.pass ? "pass" : "fail") + '"><i>' + (c.pass ? "✓" : "✕") + "</i><span>" + c.text + "</span></li>";
        }).join("") + "</ul>" +
        '<p class="sp-foot">' + l.note + "</p>" +
        "</article>";
    }).join("");
    }

    /* 예치금 */
    var dr = depRegionOf(v.region);
    var ar = areaRow(v.area);
    $("depositBody").innerHTML = DEP_ROWS.map(function (row, i) {
      var cells = ["sb", "metro", "etc"].map(function (k) {
        var hit = (i === ar && k === dr);
        return '<td class="' + (hit ? "hit" : "") + '">' + row.v[k].toLocaleString("ko-KR") + "</td>";
      }).join("");
      return "<tr><th scope=\"row\">" + row.label + "</th>" + cells + "</tr>";
    }).join("");

    var need = DEP_ROWS[ar >= 0 ? ar : 0].v[dr];
    var needLabel = DEP_ROWS[ar >= 0 ? ar : 0].label;
    var mine = '<b>' + DEP_COL[dr] + "</b> · " + (ar >= 0 ? needLabel : "85㎡ 이하 기준") + " → <span class=\"amount\">" + won(need) + "</span>";
    if (v.deposit > 0) {
      mine += " (보유 " + won(v.deposit) + " · " + (v.deposit >= need ? "<span class=\"amount\">충족</span>" : "<span class=\"lack\">" + won(need - v.deposit) + " 부족</span>") + ")";
    } else {
      mine += " · 통장 예치금을 넣으면 충족 여부를 알려 드려요.";
    }
    $("depositMine").innerHTML = mine;

    /* 요약 */
    var lines = [];
    lines.push("[청약 계산 결과] 기준일 " + v.base);
    if (s.ready) {
      lines.push("· 가점 " + s.total + "/84 (무주택 " + s.parts.h.score + " + 부양가족 " + s.parts.f.score + " + 통장 " + s.parts.t.effective + ")");
      if (s.parts.h.start) lines.push("  무주택 기산일 " + fmt(s.parts.h.start) + " · " + yearsText(s.parts.h.years, s.parts.h.months));
    } else {
      lines.push("· 가점 보류: " + s.issues.join(" "));
    }
    var spOk = s.ready ? sp.list.filter(function (x) { return x.status !== "no"; }) : [];
    lines.push("· 특별공급: " + (spOk.length ? spOk.map(function (x) { return x.name + "(" + badgeOf(x.status).text + ")"; }).join(", ") : "입력 조건 충족 유형 미확인"));
    var loanOkList = s.ready ? loans.filter(function (l) { return l.status === "ok"; }) : [];
    lines.push("· 정책대출: " + (loanOkList.length ? loanOkList.map(function (l) {
      var cap = l.cells[0].v;
      return l.name + " " + cap;
    }).join(" / ") : "입력 조건 충족 상품 미확인"));
    lines.push("· 예치금: " + DEP_COL[dr] + " " + needLabel + " " + won(need) + (v.deposit > 0 ? (v.deposit >= need ? " (충족)" : " (" + won(need - v.deposit) + " 부족)") : ""));
    lines.push("· 출처: 주택공급에 관한 규칙·청약홈·주택도시기금 고시 / 계산 참고용");
    var summary = lines.join("\n");
    $("summaryText").textContent = summary;

    $("quickLine").textContent = s.ready
      ? "가점 " + s.total + "점 · 특공 " + spOk.length + "개 · 대출 " + loanOkList.length + "개 입력 조건 충족"
      : "정보를 넣으면 결과가 바로 나와요.";

    $("jumpScore").textContent = s.ready ? s.total : "–";
    $("jumpNote").textContent = s.ready
      ? "특공 " + spOk.length + " · 대출 " + loanOkList.length + "개 입력 조건 충족"
      : "정보를 넣으면 바로 계산";

    save(v);
    window.__lastSummary = summary;
  }

  /* ── 미래 점수 시뮬레이터 ── */
  function renderFuture(v, s) {
    var out = $("futureOut");
    if (!out) return;
    if (!s.ready) { out.innerHTML = '<p class="fut-note">생년월일과 기준일을 넣으면 1·3·5년 뒤 예상 가점을 계산해 드려요.</p>'; return; }
    var base = parseDate(v.base) || new Date();
    var plans = {
      marry: $("planMarry") && $("planMarry").checked, marryDate: $("planMarryDate") ? $("planMarryDate").value : "",
      birth: $("planBirth") && $("planBirth").checked, birthDate: $("planBirthDate") ? $("planBirthDate").value : "",
      parents: $("planParents") && $("planParents").checked
    };
    var steps = [0, 1, 3, 5];
    var prev = s.total;
    var cells = [];
    steps.forEach(function (yr) {
      var t = addYears(base, yr);
      var nv = JSON.parse(JSON.stringify(v));
      nv.base = isoDate(t);
      var notes = [];
      if (yr > 0) {
        if (plans.marry) {
          var md = parseDate(plans.marryDate) || base;
          if (md <= t) { nv.married = true; nv.marryDate = isoDate(md); notes.push("결혼"); }
        }
        if (plans.birth) {
          var bd = parseDate(plans.birthDate) || base;
          if (bd <= t) { nv.childMinor = (nv.childMinor || 0) + 1; nv.lastBirth = isoDate(bd); notes.push("출산"); }
        }
        if (plans.parents && addYears(base, 3) <= t) {
          nv.elderSame = true; nv.elderOwn = Math.max(1, nv.elderOwn || 0); notes.push("부모 전입");
        }
      }
      var sc = calcScore(nv);
      var delta = yr === 0 ? 0 : sc.total - prev;
      prev = sc.total;
      cells.push('<div class="fut-cell' + (yr === 0 ? ' is-now' : '') + '" data-year="' + yr + '"><span>' + (yr === 0 ? "지금" : yr + "년 뒤") + '</span><b id="futScore' + yr + '">' + sc.total + '<small>/84</small></b>' +
        '<i>' + (yr === 0 ? "현재 " + s.total + "점" : (delta >= 0 ? "+" + delta + "점" : delta + "점") + (notes.length ? " · " + notes.join("·") : "")) + '</i></div>');
    });
    var last = cells.length ? prev : s.total;
    out.innerHTML = cells.join("") + '<p class="fut-note">점수는 무주택 기간의 자연 증가(매년 +2점, 32점 상한)와 위에서 고른 이벤트를 반영한 추정이에요. 실제 공고 기준일·부양가족 등본 요건에 따라 달라질 수 있어요. 84점까지 ' + Math.max(0, 84 - last) + '점 남았어요.</p>';
  }

  function bdRow(name, score, max, sub) {
    return '<li class="bd"><span class="bd-name">' + name + '</span><span class="bd-score">' + score + ' <small>/ ' + max + "</small></span>" +
      '<span class="bd-bar"><i style="width:' + Math.max(1.5, score / max * 100) + '%"></i></span>' +
      '<span class="bd-sub">' + (sub || "") + "</span></li>";
  }

  /* ── 저장/복원 ── */
  var FIELDS = ["fBase", "fBirth", "fMarried", "fMarryDate", "fHouse", "fDispose", "fSpouseDispose", "fHousehold",
    "fElderOwn", "fElderSpouse", "fElderSame", "fChildMinor", "fChildYoung", "fChild30", "fChild30Same", "fLastBirth",
    "fAcctDate", "fPay", "fDeposit", "fSpouseAcct", "fIncome", "fDual", "fAsset", "fNetWorth",
    "fFirst", "fTax5", "fNoWin", "fElder65", "fHead", "fRegion", "fPrice", "fJeonse", "fArea", "fTerm"];
  var QKEY = {
    fBase: "base", fBirth: "birth", fMarried: "marr", fMarryDate: "mdate", fHouse: "house",
    fDispose: "disp", fSpouseDispose: "sdisp", fHousehold: "hh", fElderOwn: "eo", fElderSpouse: "es",
    fElderSame: "esame", fChildMinor: "cm", fChildYoung: "cy", fChild30: "c30", fChild30Same: "c30s",
    fLastBirth: "lb", fAcctDate: "acct", fPay: "pay", fDeposit: "dep", fSpouseAcct: "sacct",
    fIncome: "inc", fDual: "dual", fAsset: "asset", fNetWorth: "net", fFirst: "first", fTax5: "tax5",
    fNoWin: "nowin", fElder65: "e65", fHead: "head", fRegion: "reg", fPrice: "price", fJeonse: "jeon",
    fArea: "area", fTerm: "term"
  };
  var QKEY_REV = (function () {
    var r = {};
    Object.keys(QKEY).forEach(function (id) { r[QKEY[id]] = id; });
    return r;
  })();
  function shareUrl() {
    var p = new URLSearchParams();
    FIELDS.forEach(function (id) {
      var el = $(id);
      if (!el) return;
      if (el.type === "checkbox") {
        if (el.checked) p.set(QKEY[id], "1");
      } else if (el.value !== "") {
        p.set(QKEY[id], el.value);
      }
    });
    return location.origin + location.pathname + "?" + p.toString();
  }
  function restoreFromUrl() {
    var p;
    try { p = new URLSearchParams(location.search); } catch (e) { return false; }
    if (!p || !p.toString()) return false;
    var any = false;
    Object.keys(QKEY_REV).forEach(function (key) {
      if (!p.has(key)) return;
      var id = QKEY_REV[key];
      var el = $(id);
      if (!el) return;
      var val = p.get(key);
      if (el.type === "checkbox") el.checked = val === "1";
      else el.value = val;
      any = true;
    });
    return any;
  }
  function save(v) {
    try {
      var o = {};
      FIELDS.forEach(function (id) {
        var el = $(id);
        o[id] = el.type === "checkbox" ? el.checked : el.value;
      });
      localStorage.setItem(STORE, JSON.stringify(o));
    } catch (e) {}
  }
  function restore() {
    try {
      var raw = localStorage.getItem(STORE);
      if (!raw) return false;
      var o = JSON.parse(raw);
      FIELDS.forEach(function (id) {
        var el = $(id);
        if (!el || !(id in o)) return;
        if (el.type === "checkbox") el.checked = !!o[id];
        else el.value = o[id];
      });
      return true;
    } catch (e) { return false; }
  }

  /* ── UI ── */
  function syncConditional() {
    $("marryWrap").hidden = $("fMarried").value !== "married";
    $("disposeWrap").hidden = $("fHouse").value !== "disposed";
    $("spouseDisposeWrap").hidden = $("fMarried").value !== "married";
    $("smallHelp").hidden = $("fHouse").value !== "small";
  }

  function setTabs() {
    var tabs = document.querySelectorAll(".tab");
    tabs.forEach(function (btn) {
      btn.setAttribute("role", "tab");
      btn.setAttribute("aria-selected", btn.classList.contains("is-on") ? "true" : "false");
      btn.addEventListener("click", function () {
        tabs.forEach(function (b) {
          var on = b === btn;
          b.classList.toggle("is-on", on);
          b.setAttribute("aria-selected", on ? "true" : "false");
        });
        var key = btn.getAttribute("data-tab");
        document.querySelectorAll(".panel").forEach(function (p) {
          p.classList.toggle("is-on", p.id === "panel-" + key);
        });
      });
    });
  }

  /* 채워지지 않은 광고 슬롯은 빈 칸으로 남지 않게 접는다 */
  function watchAds() {
    var slots = document.querySelectorAll(".ad-slot");
    slots.forEach(function (wrap) {
      var ins = wrap.querySelector("ins.adsbygoogle");
      if (!ins) return;
      var apply = function () {
        var st = ins.getAttribute("data-ad-status");
        if (st === "unfilled") wrap.hidden = true;
        else if (st === "filled") wrap.hidden = false;
      };
      apply();
      try {
        new MutationObserver(apply).observe(ins, { attributes: true, attributeFilter: ["data-ad-status"] });
      } catch (e) {}
    });
  }

  function copyText(text, okMsg) {
    function done() { toast(okMsg || "결과 요약을 복사했어요. 카톡·메모에 붙여넣으세요."); }
    function fallback() {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.top = "-1000px";
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand("copy"); done(); } catch (e) { toast("복사가 안 됐어요. 요약 칸에서 직접 선택해 주세요."); }
      document.body.removeChild(ta);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, fallback);
    } else fallback();
  }

  var toastTimer;
  function toast(msg) {
    var el = $("toast");
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.hidden = true; }, 2600);
  }

  function demo() {
    var t = new Date();
    var baseY = t.getFullYear();
    var ago = function (y, dOff) {
      var d = new Date(t.getFullYear() - y, t.getMonth(), Math.max(1, t.getDate() - (dOff || 0)));
      var m = String(d.getMonth() + 1), dd = String(d.getDate());
      return d.getFullYear() + "-" + (m.length < 2 ? "0" + m : m) + "-" + (dd.length < 2 ? "0" + dd : dd);
    };
    $("fBase").value = todayStr();
    $("fBirth").value = ago(33);
    $("fMarried").value = "married";
    $("fMarryDate").value = ago(5);
    $("fHouse").value = "none";
    $("fSpouseDispose").value = "";
    $("fHousehold").checked = true;
    $("fElderOwn").value = "0";
    $("fElderSpouse").value = "0";
    $("fElderSame").checked = false;
    $("fChildMinor").value = "1";
    $("fChildYoung").value = "0";
    $("fChild30").value = "0";
    $("fChild30Same").checked = false;
    $("fLastBirth").value = ago(1, 7);
    $("fAcctDate").value = ago(7);
    $("fPay").value = "84";
    $("fDeposit").value = "300";
    $("fSpouseAcct").value = "";
    $("fIncome").value = "7800";
    $("fDual").checked = true;
    $("fAsset").value = "12000";
    $("fNetWorth").value = "18000";
    $("fFirst").checked = false;
    $("fTax5").checked = true;
    $("fNoWin").checked = true;
    $("fElder65").checked = false;
    $("fHead").checked = true;
    $("fRegion").value = "경기";
    $("fPrice").value = "52000";
    $("fJeonse").value = "28000";
    $("fArea").value = "84";
    $("fTerm").value = "30";
    syncConditional();
    render();
    toast("만 33세 기혼·무주택 5년·자녀 1명·통장 7년 예시를 넣었어요.");
  }

  function reset() {
    try { localStorage.removeItem(STORE); } catch (e) {}
    FIELDS.forEach(function (id) {
      var el = $(id);
      if (!el) return;
      if (el.type === "checkbox") el.checked = el.defaultChecked;
      else el.value = el.defaultValue;
    });
    $("fBase").value = todayStr();
    $("fChildMinor").value = "0";
    $("fChildYoung").value = "0";
    $("fChild30").value = "0";
    $("fPay").value = "0";
    $("fDeposit").value = "0";
    $("fIncome").value = "0";
    $("fAsset").value = "0";
    $("fNetWorth").value = "0";
    $("fPrice").value = "0";
    $("fJeonse").value = "0";
    $("fArea").value = "0";
    syncConditional();
    render();
    toast("입력값을 지웠어요.");
  }

  /* 부드러운 연동: 연소득 → 순자산 기본값 안내 없음. 기준일·혼인 상태만 동기화 */
  function init() {
    $("fBase").value = todayStr();
    var had = restoreFromUrl() || restore();
    if (!had) {
      $("fBase").value = todayStr();
    }
    syncConditional();
    setTabs();

    var deb;
    $("calcForm").addEventListener("input", function (e) {
      if (e.target && (e.target.id === "fMarried" || e.target.id === "fHouse")) syncConditional();
      clearTimeout(deb);
      deb = setTimeout(render, 160);
    });
    $("calcForm").addEventListener("change", function () { syncConditional(); render(); });
    $("calcForm").addEventListener("submit", function (e) { e.preventDefault(); render(); });
    $("calcBtn").addEventListener("click", function () {
      render();
      toast("계산을 마쳤어요. 탭에서 항목별로 확인하세요.");
      if (window.innerWidth < 1000) {
        document.querySelectorAll(".fset").forEach(function (d, i) { if (i > 0) d.open = false; });
      }
      var t = document.querySelector(".tabs");
      if (t) window.scrollTo({ top: t.getBoundingClientRect().top + window.pageYOffset - 62, behavior: "smooth" });
    });
    ["planMarry", "planMarryDate", "planBirth", "planBirthDate", "planParents"].forEach(function (id) {
      var el = $(id);
      if (el) el.addEventListener("change", render);
    });
    $("demoBtn").addEventListener("click", demo);
    $("resetBtn").addEventListener("click", reset);

    function copyNow() { copyText(window.__lastSummary || $("summaryText").textContent); }
    $("copyBtn").addEventListener("click", copyNow);
    $("copyBtn2").addEventListener("click", copyNow);
    $("copyTop").addEventListener("click", copyNow);
    $("shareBtn").addEventListener("click", function () {
      copyText(shareUrl(), "내 조건이 담긴 링크를 복사했어요. 받은 사람은 같은 조건으로 바로 결과를 봐요.");
    });
    $("jumpBtn").addEventListener("click", function () {
      var t = document.querySelector(".tabs");
      if (t) window.scrollTo({ top: t.getBoundingClientRect().top + window.pageYOffset - 62, behavior: "smooth" });
    });

    try {
      var ins = document.querySelectorAll("ins.adsbygoogle");
      for (var i = 0; i < ins.length; i++) (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch (e) {}
    setTimeout(watchAds, 2500);

    render();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
