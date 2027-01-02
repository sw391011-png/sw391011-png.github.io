/* 선물금액판정소 — app.js (2026-12)
   계산 기준: 관행 기준(data.js) + 청탁금지법 판정(LEGAL) / 선물·지뢰·멘트: Claude(EBS AI이솦 한도 소진 → claude.ai) / 공유 카피: Gemini */
(function () {
  "use strict";

  /* ── 기준 데이터 ───────────────────────────────────────── */
  var D = window.GIFT_DATA;
  var SIT = D.SIT, REL = D.REL, BASE = D.BASE, INT = D.INT, TASTE = D.TASTE, METH = D.METH, GROUP = D.GROUP, BUD = D.BUD, PAST = D.PAST, GIFT = D.GIFT, MINE = D.MINE, MSG = D.MSG, GRADES = D.GRADES, LEGAL = D.LEGAL;

  var state = { sit: "", rel: "", intimacy: "", taste: "unknown", method: "", group: "few", planned: 0, budget: "normal", past: 0, legal: false, direct: false };
  var last = null, judged = false;
  var $ = function (id) { return document.getElementById(id); };
  function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }
  function money(n) { return Math.round(n * 10000) / 10000; }
  function fmtExact(n) { return String(money(n)); }
  function r1(n) { return Math.round(n * 10) / 10; }
  function fmtM(n) {
    var v = r1(n);
    return (Math.abs(v - Math.round(v)) < 0.05 ? String(Math.round(v)) : v.toFixed(1));
  }

  /* ── 계산 ─────────────────────────────────────────────── */
  /* 청탁금지법이 걸리는가: 공직자·언론인을 고르거나 스위치를 켠 경우 */
  function isLegal(s) { return s.rel === "official" || !!s.legal; }
  function holidayNow() { return D.holidayWindow(D.kstToday()); }

  /* 현재 담임·교과 선생님(학교)은 '선물 불가'. 어린이집·유치원·학원 상황(daycare)은
     민간 어린이집·학원 강사 관행 금액으로 계산하되, 청탁금지법 스위치를 켜면(국공립·사립 유치원 담임·담당 교원)
     평가·지도 관계라 5만 원 이하의 선물도 허용되지 않아 0원 · 선물 불가(손편지·카드만)로 판정합니다. */
  function hardTeacher(s) { return s.rel === "teacher" && s.sit !== "daycare"; }
  function daycareLegal(s) { return s.sit === "daycare" && s.rel === "teacher" && isLegal(s); }
  function blockedTeacher(s) { return hardTeacher(s) || daycareLegal(s); }

  /* 금액 판정 대신 '선물 불가'를 내는 경우 (학교 담임·교과 선생님 / 청탁금지법 대상 유치원 담임·담당 교원 / 직무상 직접 이해관계) */
  function blocked(s, planned) {
    var teacher = blockedTeacher(s);
    var dc = s.sit === "daycare" && s.rel === "teacher";
    var grade = teacher
      ? (dc
        ? { name: "선물 불가", desc: "국공립·사립 유치원 담임·담당 교원은 평가·지도 관계라 5만 원 이하도 선물이 허용되지 않아요", tone: "warn", head: "손편지·카드만 가능해요" }
        : { name: "선물 불가", desc: "현재 담임·교과 선생님께는 금액과 상관없이 선물이 안 돼요", tone: "warn", head: "손편지로 마음을 전하세요" })
      : { name: "선물 불가", desc: "직무상 직접 이해관계라 5만 원 이하라도 안 돼요", tone: "warn", head: "이 사이엔 0원이 정답" };
    var gifts = teacher ? (dc ? [
      { n: "아이가 직접 쓴 손편지", w: "금액과 상관없이 허용되는 건 아이 손으로 쓴 편지뿐이에요", price: "0원" },
      { n: "아이가 직접 만든 감사 카드", w: "산 물건이 아니라 아이가 만든 것이면 돼요", price: "0원" },
      { n: "반 아이들 공동 손도장·그림 카드", w: "학부모가 돈을 모아 산 선물은 안 돼요. 아이들이 만든 것만 가능해요", price: "0원" }
    ] : [
      { n: "학생이 직접 쓴 손편지", w: "권익위가 허용 사례로 드는 유일한 '선물'이에요", price: "0원" },
      { n: "직접 만든 감사 카드", w: "산 물건이 아니라 학생이 만든 것이면 돼요", price: "0원" },
      { n: "학급 대표의 공개 카네이션", w: "스승의 날 학생 대표가 공개적으로 드리는 꽃은 허용돼요(개인은 안 돼요)", price: "학급 공동" }
    ]) : [
      { n: "감사 인사 문자·메일", w: "금품 없이 마음만 전하면 문제없어요", price: "0원" },
      { n: "업무 끝난 뒤로 미루기", w: "업무 종료 후에도 직무 관련성·기관 규정을 별도로 확인하세요", price: "나중에" },
      { n: "기관 공식 감사 창구", w: "칭찬 민원·감사 글은 금품이 아니라 안전해요", price: "0원" }
    ];
    var mines = teacher ? [
      { n: "커피·케이크 기프티콘", w: dc ? "몇천 원짜리라도 안 돼요. 5만 원 이하도 허용되지 않아요" : "몇천 원짜리라도 안 돼요. 선생님이 신고·반환해도 준 쪽은 과태료 대상" },
      { n: "상품권·현금", w: "금액과 상관없이 안 돼요" },
      { n: dc ? "학부모가 드리는 꽃·카네이션" : "학부모 개인 카네이션·꽃", w: dc ? "평가·지도 관계라 학부모 개인 선물은 안 돼요" : "학생 대표가 공개적으로 드리는 것만 허용돼요" }
    ] : [
      { n: "5만 원 이하 소액 선물", w: "직접 이해관계면 소액도 사교·의례 예외가 안 돼요" },
      { n: "식사·음료 대접", w: "음식물도 금품이라 똑같이 안 돼요" },
      { n: "여럿이 나눠서 주기", w: "준 사람이 여럿이어도 직무 관련이면 안 돼요" }
    ];
    var msgs = teacher ? (dc ? MSG.daycare : [
      { k: "손편지 첫 줄", v: "선생님, 한 해 동안 가르쳐 주셔서 감사합니다. 덕분에 학교 가는 게 즐거웠어요." },
      { k: "학부모 문자", v: "선생님, 늘 아이를 살펴 주셔서 감사합니다. 마음만 전합니다." },
      { k: "졸업 후 인사", v: "선생님 덕분에 무사히 졸업했어요. 찾아뵙고 인사드릴게요." },
      { k: "카드용", v: "선생님, 늘 건강하세요. 감사합니다." }
    ]) : [
      { k: "감사 문자", v: "꼼꼼히 살펴 주셔서 감사합니다. 덕분에 잘 마무리했습니다." },
      { k: "격식", v: "업무 처리에 애써 주셔서 감사드립니다. 마음으로만 인사 전합니다." },
      { k: "칭찬 민원", v: "담당자분이 친절하고 정확하게 안내해 주셔서 감사했습니다." },
      { k: "카드용", v: "늘 수고 많으십니다. 감사합니다." }
    ];
    return {
      sit: s.sit, rel: s.rel, intimacy: s.intimacy || "often", taste: s.taste, method: s.method || "thing", group: s.group,
      planned: planned, budget: s.budget, past: s.past, legal: isLegal(s), direct: !!s.direct,
      base: [0, 0, 0], mult: 0, typ: 0, min: 0, max: 0, totalAmt: 0, perNote: 0, pastFloor: 0, legalCap: 0,
      amount: 0, ratio: 0, grade: grade, sense: planned > 0 ? 5 : 100, block: teacher ? "teacher" : "direct",
      oneLine: teacher ? (dc ? "국공립·사립 유치원 담임·담당 교원은 5만 원 이하도 선물 불가 — 손편지·카드만 가능해요" : "선생님께는 산 물건보다 손편지 한 장이 정답이에요") : "직접 이해관계에선 금액보다 '안 주는 것'이 예의예요",
      gifts: gifts, mines: mines, msgs: msgs, alerts: legalAlerts(s, planned)
    };
  }

  /* 청탁금지법 관련 안내 문구 [{tone, text}] */
  function legalAlerts(s, planned) {
    var out = [];
    if (isLegal(s) && !blockedTeacher(s) && !s.direct) {
      out.push({ tone: "warn", text: "직무 관련 선물은 원칙적으로 금지예요. 사교·의례 또는 원활한 직무수행 등 예외 목적과 기관 규정을 먼저 확인하세요. 금액만으로 허용 여부를 판단할 수 없어요." });
    }
    if (hardTeacher(s)) {
      out.push({ tone: "warn", text: "현재 담임·교과 선생님은 학생을 평가·지도하는 관계라, 청탁금지법상 가액과 상관없이 선물이 안 돼요. 학생이 직접 쓴 손편지·카드만 괜찮아요." });
      out.push({ tone: "info", text: "졸업하거나 진급해 평가 관계가 끝난 선생님께는 5만 원 이하 선물이 가능해요(현금·금액상품권 제외). 어린이집 교사는 청탁금지법 대상이 아니라 원 규정을 따르세요." });
      return out;
    }
    if (s.sit === "daycare" && s.rel === "teacher") {
      /* daycare 상황의 선생님: 국공립·사립 유치원 담임·담당 교원과 민간 어린이집·학원 강사를 구분해 안내 */
      if (isLegal(s)) {
        out.push({ tone: "warn", text: "국공립·사립 유치원 담임·담당 교원은 평가·지도 관계라 청탁금지법상 5만 원 이하의 선물도 허용되지 않아요. 금액과 상관없이 0원 · 선물 불가이고, 아이가 직접 쓴 손편지·카드만 가능해요." });
        out.push({ tone: "info", text: "졸업하거나 진급해 평가·지도 관계가 끝난 선생님께는 5만 원 이하 선물이 가능해요(현금·금액상품권 제외)." });
        return out;
      }
      out.push({ tone: "warn", text: "국공립·사립 유치원 담임·담당 교원은 평가·지도 관계라 5만 원 이하의 선물도 허용되지 않아요(0원 · 선물 불가). 아이가 직접 쓴 손편지·카드만 가능해요. 국공립·사립 유치원 교원이라면 위 청탁금지법 스위치를 켜서 다시 판정하세요." });
      out.push({ tone: "info", text: "민간 어린이집 보육교사와 학원 강사는 청탁금지법 대상은 아니지만 원·학원 자체 규정이 더 엄격할 수 있어요. 관행 금액은 3~5만 원대예요." });
      return out;
    }
    if (!isLegal(s)) {
      if (s.rel === "client") out.push({ tone: "info", text: "민간 거래처끼리는 법정 한도가 없어요. 대신 우리 회사와 상대 회사의 윤리규정(선물 한도·신고 기준)을 먼저 확인하세요." });
      return out;
    }
    if (s.direct) {
      out.push({ tone: "warn", text: "인허가 민원인, 입찰·계약 당사자, 평가·감사 대상처럼 직무상 직접 이해관계가 있으면 5만 원 이하라도 줄 수 없어요." });
      return out;
    }
    if (s.method === "cash") {
      out.push({ tone: "warn", text: "현금과 백화점·온누리상품권 같은 금액상품권은 청탁금지법상 선물로 인정되지 않아 금액과 상관없이 안 돼요. 커피·케이크 교환권 같은 물품·용역 상품권만 5만 원까지 돼요." });
    }
    var h = holidayNow();
    var hText = h ? (h.active ? "지금은 " + h.year + "년 " + h.name + " 특례 기간(" + h.label + ")이에요." : "다음 특례 기간은 " + h.year + "년 " + h.name + " " + h.label + "이에요.") : "";
    var agriCap = h && h.active ? LEGAL.agriHoliday : LEGAL.agri;
    if (planned > LEGAL.gift && planned <= agriCap && s.method !== "cash") {
      out.push({ tone: "warn", text: planned + "만 원은 농수산물·농수산가공품(원료의 50% 넘게 농수산물) 특례 대상인지 별도 확인해야 해요. 화장품·생활용품 같은 일반 선물은 " + LEGAL.gift + "만 원까지예요." });
    }
    out.push({ tone: "info", text: "농수산물·농수산가공품은 " + LEGAL.agri + "만 원, 설·추석 전 24일부터 후 5일까지는 " + LEGAL.agriHoliday + "만 원까지 돼요. 다른 물품은 명절에도 " + LEGAL.gift + "만 원이에요. " + hText });
    out.push({ tone: "info", text: "한 가지 공동 선물은 1인 분담액이 아니라 실제 선물 전체 가액을 확인하세요. 다른 금품과 함께 제공하거나 여러 사람이 각각 선물하는 경우는 구체적 사실관계에 따라 별도 확인이 필요해요." });
    return out;
  }

  function compute(s, planned) {
    planned = Number.isFinite(Number(planned)) ? money(clamp(Number(planned), 0, 500)) : 0;
    if (blockedTeacher(s) || (isLegal(s) && s.direct)) return blocked(s, planned);
    var base = BASE[s.sit][s.rel];
    var mult = INT[s.intimacy].mult * METH[s.method].mult * BUD[s.budget].mult;
    mult = clamp(mult, 0.5, 1.8);

    var typ, min, max, perNote = 0, totalAmt = 0;
    if (s.method === "group") {
      var g = GROUP[s.group];
      typ = base[1] * mult * g.total / g.n;
      min = base[0] * mult * g.total / g.n;
      max = base[2] * mult * g.total / g.n;
      perNote = g.n;
    } else {
      typ = base[1] * mult;
      min = base[0] * mult;
      max = base[2] * mult;
    }

    var pastFloor = 0;
    if (s.past > 0) {
      var blended = typ * 0.6 + s.past * 0.4;
      pastFloor = s.past;
      typ = Math.max(blended, s.past);
      min = Math.max(min, s.past * 0.8);
      max = Math.max(max, typ * 1.3);
    }

    var legalCap = 0, softCap = 0;
    var legal = isLegal(s);
    if (legal) {
      legalCap = 5;
      if (typ > 5) typ = 5;
      if (max > 5) max = 5;
      if (min > 5) min = 5;
    } else if (s.sit === "daycare" && s.rel === "teacher") {
      /* 민간 어린이집·학원 강사도 5만 원을 넘기지 않게 */
      softCap = 5;
      if (typ > 5) typ = 5;
      if (max > 5) max = 5;
      if (min > 5) min = 5;
    }

    var step = s.method === "group" ? 0.5 : 1;
    function rd(v) { return Math.max(step, Math.round(v / step) * step); }
    typ = rd(typ); min = rd(Math.min(min, typ * 0.8)); max = rd(Math.max(max, typ * 1.3));
    /* 법정·관행 상한은 반올림 뒤에도 다시 적용해 범위가 한도를 넘지 않게 */
    var cap = legal ? legalCap : softCap;
    if (cap && perNote) cap = Math.floor(cap / perNote * 10) / 10;
    if (cap) { if (typ > cap) typ = cap; if (max > cap) max = cap; if (min > cap) min = cap; }
    if (min > typ) min = typ;
    if (max < typ) max = typ;

    var amount = planned > 0 ? planned : typ;
    var assessedTotal = money(amount * (perNote || 1));
    totalAmt = perNote ? assessedTotal : 0;
    var ratio = amount / typ;
    var grade;
    var hw = holidayNow(), agriCap = hw && hw.active ? LEGAL.agriHoliday : LEGAL.agri;
    if (legal && s.method === "cash") {
      grade = { name: "상품권 주의", desc: "현금·금액상품권은 안 되고 물품·용역 교환권만 5만 원까지 돼요", tone: "warn", head: "현금·금액상품권은 불가" };
    } else if (legal && assessedTotal > LEGAL.gift && assessedTotal <= agriCap) {
      grade = { name: "특례 확인 필요", desc: "일반 선물 가액 초과 · 농수산물 특례와 예외 목적을 확인하세요", tone: "warn", head: "농수산물 특례 확인" };
    } else if (legal && assessedTotal > LEGAL.gift) {
      grade = { name: "가액 초과", desc: "입력 기준으로 일반·농수산물 선물 예외 가액을 넘어요", tone: "warn", head: "예외 가액 초과" };
    } else if (legal) {
      grade = { name: "확인 필요", desc: "가액만으로 허용 여부를 판단할 수 없어요. 예외 목적과 기관 규정을 확인하세요.", tone: "warn", head: "선물 전 규정 확인" };
    } else if (planned <= 0) {
      grade = { name: "참고 추천", desc: "선택한 관계와 상황에 따른 관행 참고 구간", tone: "good", head: "예산 참고 금액" };
    } else if (amount < min * 0.7) {
      grade = GRADES[0];
    } else if (amount < min) {
      grade = GRADES[1];
    } else if (amount <= typ * 1.15) {
      grade = GRADES[2];
    } else if (amount <= max) {
      grade = GRADES[3];
    } else if (amount <= max * 1.6) {
      grade = GRADES[4];
    } else {
      grade = GRADES[5];
    }

    var sense;
    if (amount < min) {
      sense = clamp(20 + 66 * (amount / Math.max(min, 0.5)), 8, 86);
    } else if (amount <= typ) {
      sense = 86 + 14 * ((amount - min) / Math.max(typ - min, 0.1));
    } else if (amount <= max) {
      sense = 100 - 14 * ((amount - typ) / Math.max(max - typ, 0.1));
    } else {
      sense = clamp(86 - ((amount - max) / Math.max(max, 1)) * 70, 10, 86);
    }
    sense = Math.round(clamp(sense, 5, 100));
    if (legal) sense = null;

    return {
      sit: s.sit, rel: s.rel, intimacy: s.intimacy, taste: s.taste, method: s.method, group: s.group,
      planned: planned, budget: s.budget, past: s.past, legal: legal, direct: !!s.direct,
      base: base, mult: mult, typ: typ, min: min, max: max,
      totalAmt: totalAmt, perNote: perNote, assessedTotal: assessedTotal, pastFloor: pastFloor, legalCap: legalCap, softCap: softCap,
      amount: amount, ratio: ratio, grade: grade, sense: sense,
      oneLine: legal ? grade.desc : pickLine(s, amount, typ, grade),
      gifts: legal ? [{ n: "감사 인사 문자", w: "금품 없이 마음을 전하는 방법", price: "0원" }, { n: "기관 공식 감사 창구", w: "기관 안내에 따라 감사 의견을 전하세요", price: "0원" }, { n: "선물 전 기관 규정 확인", w: "실제 물품 종류·가액과 예외 목적을 담당 부서에 문의하세요", price: "확인 필요" }] : pickGifts(s.sit, perNote ? totalAmt : amount, s.taste),
      mines: MINE[s.sit].slice(0, 3),
      msgs: MSG[s.sit],
      alerts: legalAlerts(s, assessedTotal)
    };
  }

  function pickLine(s, amount, typ, grade) {
    if (s.sit === "daycare" && s.rel === "teacher" && isLegal(s)) return "국공립·사립 유치원 담임·담당 교원은 5만 원 이하도 선물 불가 — 손편지·카드만 가능해요";
    if (s.sit === "daycare" && s.rel === "teacher") return "민간 어린이집·학원은 3~5만 원대 — 국공립·사립 유치원 담임·담당 교원은 5만 원 이하도 허용되지 않아요(0원 · 선물 불가)";
    if (isLegal(s) && s.method === "cash") return "청탁금지법 대상에겐 현금·금액상품권 말고 실물이나 교환권으로";
    if (isLegal(s) && amount > 5) return "일반 선물 한도는 5만 원 — 넘으면 농수산물만 돼요";
    if (s.method === "group") return "한 명이 " + fmtM(amount) + "만 원씩이면 팀 선물로 딱 좋아요";
    if (s.past > 0 && amount <= s.past) return "받은 " + s.past + "만 원 그대로, 장부는 오래 기억해요";
    if (s.rel === "work" && amount >= 10) return "직장에서는 혼자 크게 튀지 않는 게 제일 안전해요";
    if (s.rel === "client") return "법정 한도는 없지만 회사 윤리규정부터 확인하세요";
    if (s.rel === "official") return "직무 관련 공직자에겐 5만 원 안에서 가볍게";
    if (s.rel === "lover" && amount >= 15) return "초기 썸이라면 이 금액은 부담이 될 수 있어요";
    if (grade.tone === "warn") return "한 단계 낮춰도 마음은 충분히 전해져요";
    if (grade.tone === "low") return "조금만 올리면 훨씬 넉넉해 보여요";
    if (s.sit === "hospital") return "병문안은 20분 안에 나오는 게 가장 큰 배려예요";
    if (s.sit === "reply") return "답례는 받은 마음의 절반, 과하지 않은 게 좋아요";
    if (s.sit === "career") return "금액보다 한 줄이 오래 남아요";
    return grade.desc;
  }

  function bandOf(p) { return p <= 3 ? 0 : p <= 7 ? 1 : 2; }
  var BAND_LABEL = ["3만 원 이하", "3~7만 원", "7만 원 이상"];
  var BAND_REL = ["가볍게", "딱 맞게", "넉넉하게"];

  function pickGifts(sit, typPrice, taste) {
    var b = bandOf(typPrice);
    var seq = [];
    [b, b - 1, b + 1, b - 2, b + 2].forEach(function (x) { if (x >= 0 && x <= 2 && seq.indexOf(x) < 0) seq.push(x); });
    var used = {}, out = [];
    function take(band) {
      var list = GIFT[sit][band] || [];
      var best = null, bestScore = -1;
      list.forEach(function (it) {
        if (used[it.n]) return;
        var score = (it.t === taste ? 2 : taste === "unknown" ? 1 : 0);
        if (score > bestScore) { best = it; bestScore = score; }
      });
      if (!best) return false;
      used[best.n] = 1;
      out.push({
        n: best.n, w: best.w, band: band, price: BAND_LABEL[band],
        rel: band < b ? "가볍게" : band > b ? "넉넉하게" : "딱 맞게"
      });
      return true;
    }
    seq.forEach(function (band) { if (out.length < 3) take(band); });
    var guard = 0;
    while (out.length < 3 && guard < 12) {
      guard++;
      var before = out.length;
      for (var i = 0; i < seq.length && out.length < 3; i++) take(seq[i]);
      if (out.length === before) break;
    }
    out.sort(function (a, b) { return a.band - b.band; });
    return out;
  }

  /* ── 폼 ───────────────────────────────────────────────── */
  function bindGroup(id, key, cast) {
    var box = $(id);
    if (!box) return;
    box.addEventListener("click", function (e) {
      var chip = e.target.closest(".chip");
      if (!chip || !box.contains(chip)) return;
      box.querySelectorAll(".chip").forEach(function (c) { c.setAttribute("aria-checked", "false"); });
      chip.setAttribute("aria-checked", "true");
      state[key] = cast ? cast(chip.getAttribute("data-v")) : chip.getAttribute("data-v");
      if (key === "method") {
        var gWrap = $("groupWrap");
        if (gWrap) gWrap.hidden = state.method !== "group";
      }
      if (key === "rel" || key === "sit") syncRel();
      noteReset();
      syncProgress();
      if (judged && ready()) render(compute(state, state.planned), false);
    });
  }
  function ready() { return !!(state.sit && state.rel && (hardTeacher(state) || (state.intimacy && state.method))); }
  function noteReset() {
    var n = $("submitNote");
    if (!n) return;
    n.classList.remove("is-warn");
    n.textContent = "1·2·3·5번만 고르면 바로 판정돼요.";
  }
  function markChip(boxId, value) {
    var box = $(boxId);
    if (!box) return;
    box.querySelectorAll(".chip").forEach(function (c) {
      c.setAttribute("aria-checked", String(c.getAttribute("data-v")) === String(value) ? "true" : "false");
    });
  }
  /* 필수는 1·2·3·5번 4단계. 4번(취향)과 6번은 선택. 학교 담임 선생님만 1·2번으로 판정. */
  function syncProgress() {
    var hardT = hardTeacher(state);
    var need = [state.sit, state.rel, hardT || state.intimacy, hardT || state.method];
    var filled = need.filter(Boolean).length;
    var msg = !state.sit ? "상황부터 골라 주세요" : !state.rel ? "누구에게 주는지 알려주세요" :
      hardT ? (judged ? "판정 완료 — 아래 결과를 확인하세요" : "아래 버튼을 누르면 판정!") :
      filled < 4 ? (!state.intimacy ? "친밀도를 골라 주세요" : "전달 방법을 골라 주세요") :
      judged ? "판정 완료 — 아래 결과를 확인하세요" : "아래 버튼을 누르면 판정! (4·6번은 선택)";
    $("progressFill").style.width = (filled / 4 * 100) + "%";
    $("progressNum").textContent = filled;
    $("progressMsg").textContent = msg;
  }
  /* 관계에 따라 청탁금지법 칸과 안내 문구를 맞춥니다 */
  var REL_NOTE = {
    teacher: "현재 담임·교과 선생님께는 금액과 상관없이 선물이 안 돼요. 손편지·카드만 괜찮아요.",
    official: "직무와 관련된 공직자·언론인·교직원은 청탁금지법 한도(선물 5만 원)를 적용해요.",
    client: "민간 거래처는 법정 한도가 없어요. 회사 윤리규정을 확인하세요."
  };
  function syncRel() {
    var note = $("relNote"), lg = $("legalSwitch"), dw = $("directWrap");
    var hardT = hardTeacher(state);
    var noteTxt = state.rel === "teacher" && state.sit === "daycare"
      ? "국공립·사립 유치원 담임·담당 교원은 평가·지도 관계라 5만 원 이하도 선물이 허용되지 않아요(0원 · 선물 불가, 손편지·카드만). 아래 청탁금지법 스위치를 켜면 선물 불가로 판정하고, 민간 어린이집·학원 강사는 관행 금액(3~5만 원대)으로 판정해요."
      : REL_NOTE[state.rel] || "";
    if (note) { note.textContent = noteTxt; note.hidden = !noteTxt; }
    var legalNote = $("legalNote");
    if (legalNote) legalNote.textContent = (state.rel === "teacher" && state.sit === "daycare")
      ? "국공립·사립 유치원 담임·담당 교원은 평가·지도 관계라 5만 원 이하도 선물이 불가해요(0원 · 선물 불가, 손편지·카드만). 여러 명이 모아도 합산합니다."
      : "직무 관련 선물은 원칙적으로 금지되며 예외 목적·기관 규정 확인이 필요해요. 공동 선물은 전체 가액을 확인하세요.";
    if (hardT) state.legal = false;
    if (lg) { lg.checked = isLegal(state); lg.disabled = state.rel === "official" || hardT; }
    if (dw) dw.hidden = !isLegal(state) || blockedTeacher(state);
    document.querySelectorAll("[data-skip-teacher]").forEach(function (el) { el.classList.toggle("is-dim", hardT); });
  }

  function initForm() {
    bindGroup("sitChips", "sit");
    bindGroup("relChips", "rel");
    bindGroup("intChips", "intimacy");
    bindGroup("tasteChips", "taste");
    bindGroup("methChips", "method");
    bindGroup("groupChips", "group");
    bindGroup("budgetChips", "budget");
    bindGroup("pastChips", "past", function (v) { return Number(v) || 0; });
    bindGroup("planChips", "planned", function (v) {
      var wrap = $("planCustomWrap"), custom = $("planCustom");
      if (v === "custom") {
        if (wrap) wrap.hidden = false;
        if (custom) { custom.focus(); return Number(custom.value) || 0; }
        return 0;
      }
      if (wrap) wrap.hidden = true;
      return Number(v) || 0;
    });
    var custom = $("planCustom");
    if (custom) custom.addEventListener("input", function () {
      var v = Number(custom.value) || 0;
      state.planned = clamp(v, 0, 500);
      if (judged && ready()) render(compute(state, state.planned), false);
    });
    var legal = $("legalSwitch");
    if (legal) legal.addEventListener("change", function () {
      state.legal = legal.checked;
      syncRel();
      if (judged && ready()) render(compute(state, state.planned), false);
    });
    var direct = $("directSwitch");
    if (direct) direct.addEventListener("change", function () {
      state.direct = direct.checked;
      if (judged && ready()) render(compute(state, state.planned), false);
    });
    /* ?sit=house&rel=work 로 들어오면 미리 골라 둡니다 (상황별 페이지에서 넘어올 때) */
    var q = new URLSearchParams(location.search);
    if (SIT[q.get("sit")]) { state.sit = q.get("sit"); markChip("sitChips", state.sit); }
    if (REL[q.get("rel")]) { state.rel = q.get("rel"); markChip("relChips", state.rel); }
    syncRel();
    syncProgress();
  }

  function judge() {
    var hardT = hardTeacher(state);
    var missing = !state.sit ? "sitChips" : !state.rel ? "relChips" : (!hardT && !state.intimacy) ? "intChips" : (!hardT && !state.method) ? "methChips" : "";
    if (missing) {
      var note = $("submitNote");
      note.textContent = missing === "sitChips" ? "먼저 어떤 상황인지 골라 주세요." :
        missing === "relChips" ? "누구에게 주는지 골라 주세요." :
        missing === "intChips" ? "얼마나 가까운 사이인지 골라 주세요." : "전달 방법을 골라 주세요.";
      note.classList.add("is-warn");
      var step = $(missing).closest(".step");
      if (step) step.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    judged = true;
    render(compute(state, state.planned), true);
    syncProgress();
    $("result").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  /* ── 렌더 ─────────────────────────────────────────────── */
  function relLabelOf(sit, rel) {
    if (rel === "teacher" && sit === "daycare") return "선생님";
    return REL[rel].label;
  }
  function describe(r) {
    if (r.block) return SIT[r.sit].label + " · " + relLabelOf(r.sit, r.rel);
    return SIT[r.sit].label + " · " + relLabelOf(r.sit, r.rel) + " · " + INT[r.intimacy].short + (r.method === "group" ? " · 공동 " + GROUP[r.group].label : "");
  }

  function render(r, animate) {
    last = r;
    $("result").hidden = false;
    $("resHeadline").textContent = r.grade.head;
    $("amountBig").textContent = r.block ? "0" : fmtExact(r.amount);
    $("amountUnit").textContent = r.block ? "원" : r.perNote ? "만 원/인" : "만 원";
    $("amountRange").textContent = r.block ? (r.block === "teacher" ? "가액과 상관없이 선물 불가 · 손편지·카드만" : "5만 원 이하라도 선물 불가") : r.legal ? "일반 선물 예외 가액 참고 · 허용 판정 아님" :
      "최소 " + fmtM(r.min) + "만 · 적정 " + fmtM(r.typ) + "만 · 여유 " + fmtM(r.max) + "만 원";
    $("gradeName").textContent = r.grade.name;
    $("gradeDesc").textContent = r.grade.desc;
    $("gradeStampTxt").innerHTML = r.grade.name.replace(" ", "<br>");
    $("judgeCard").setAttribute("data-tone", r.grade.tone);

    if (!r.block && r.perNote) $("amountRange").textContent += " · 예상 총 " + fmtExact(r.totalAmt) + "만 원 (" + r.perNote + "명 가정)";
    $("gauge").hidden = !!r.block || r.legal;
    $("senseNum").textContent = r.sense == null ? "" : r.sense + "/100";
    $("senseFill").style.width = "0%";
    setTimeout(function () { $("senseFill").style.width = (r.sense || 0) + "%"; }, 60);
    $("senseNote").textContent = r.sense >= 85 ? "관행 참고 구간에 가까워요. 성공 확률이나 설문 점수가 아니에요." :
      r.sense >= 65 ? "관행 참고 점수예요. 취향이나 성공 확률을 뜻하지 않아요." :
      r.sense >= 40 ? "애매한 금액이에요. 아래 추천 금액과 비교해 보세요." :
      "받는 분이 부담을 느낄 수 있어요. 금액을 한 번 더 보세요.";

    $("oneLine").textContent = r.oneLine;

    /* 왜 이 금액 */
    var bd = $("bdList");
    bd.innerHTML = "";
    function row(k, v, cls) {
      var li = document.createElement("li");
      if (cls) li.className = cls;
      var s1 = document.createElement("span"); s1.className = "bd-k"; s1.textContent = k;
      var s2 = document.createElement("span"); s2.className = "bd-v"; s2.textContent = v;
      li.appendChild(s1); li.appendChild(s2); bd.appendChild(li);
    }
    if (r.block === "teacher") {
      var dcBlock = r.sit === "daycare";
      row("관계", dcBlock ? "국공립·사립 유치원 담임·담당 교원" : "현재 담임·교과 선생님");
      row("청탁금지법", "평가·지도 관계 → 직무 관련");
      if (dcBlock) row("5만 원 이하 선물", "허용되지 않음 (0원 · 선물 불가)");
      else row("사교·의례 예외(5만 원)", "적용 안 됨");
      row("최종 추천", "손편지·카드 (0원)", "total");
    } else if (r.block) {
      row("관계", REL[r.rel].label + " · 직무상 직접 이해관계");
      row("사교·의례 예외(5만 원)", "적용 안 됨");
      row("최종 추천", "0원", "total");
    } else {
      row("기준 금액 (" + SIT[r.sit].short + " · " + REL[r.rel].short + ")", r.base[0] + " / " + r.base[1] + " / " + r.base[2] + "만");
      row("친밀도 (" + INT[r.intimacy].short + ")", "×" + INT[r.intimacy].mult.toFixed(2));
      row("전달 방식 (" + METH[r.method].short + ")", "×" + METH[r.method].mult.toFixed(2));
      if (r.budget !== "normal") row("예산 (" + BUD[r.budget].label + ")", r.budget === "tight" ? "−25%" : "+20%");
      if (r.method === "group") row("공동 선물 (" + GROUP[r.group].label + ")", "예상 총 " + fmtExact(r.totalAmt) + "만 / " + r.perNote + "명 가정");
      if (r.past > 0) row("받은 금액 참고", r.past + "만 원 · 가액 상한 우선");
      if (r.legalCap) row("일반 선물 예외 가액", "전체 5만 원 · 허용 판정 아님");
      if (r.softCap) row("어린이집·유치원·학원 관행 상한", "최대 5만 원");
      row(r.legal ? "가액 참고" : "최종 추천", fmtM(r.typ) + "만 원" + (r.perNote ? "/인" : ""), "total");
    }

    /* 청탁금지법·거래처 안내 */
    var al = $("legalAlerts");
    al.innerHTML = "";
    (r.alerts || []).forEach(function (a) {
      var li = document.createElement("li");
      li.className = "la la-" + a.tone;
      li.textContent = a.text;
      al.appendChild(li);
    });
    $("legalCard").hidden = !(r.alerts && r.alerts.length);

    /* 선물 3종 */
    var gl = $("giftList");
    gl.innerHTML = "";
    r.gifts.forEach(function (g) {
      var li = document.createElement("li");
      li.className = "gift";
      var head = document.createElement("div");
      head.className = "gift-head";
      var nm = document.createElement("b"); nm.textContent = g.n;
      var tag = document.createElement("span"); tag.className = "gift-tag"; tag.textContent = g.price;
      head.appendChild(nm); head.appendChild(tag);
      var why = document.createElement("p"); why.className = "gift-why"; why.textContent = g.w;
      li.appendChild(head); li.appendChild(why);
      gl.appendChild(li);
    });
    $("giftNote").textContent = (r.block || r.legal) ? "금품 대신 마음을 전하는 방법이에요" : TASTE[r.taste].label + " 기준으로 가격대별로 골랐어요";

    /* 랭킹킹 인기 선물 (실패해도 위 판정에는 영향 없음) */
    var promoBox = $("rkPromo");
    if (promoBox) { promoBox.hidden = true; promoBox.innerHTML = ""; }
    try { renderRankingGifts(r); } catch (e) { var rkBox = $("rkGiftCard"); if (rkBox) rkBox.hidden = true; }

    /* 지뢰 */
    var ml = $("mineList");
    ml.innerHTML = "";
    r.mines.forEach(function (m) {
      var li = document.createElement("li");
      var b = document.createElement("b"); b.textContent = m.n;
      var p = document.createElement("span"); p.textContent = " — " + m.w;
      li.appendChild(b); li.appendChild(p);
      ml.appendChild(li);
    });

    /* 멘트 */
    var msgBox = $("msgList");
    msgBox.innerHTML = "";
    r.msgs.forEach(function (m) {
      var wrap = document.createElement("div");
      wrap.className = "msg";
      var top = document.createElement("div"); top.className = "msg-top";
      var k = document.createElement("span"); k.className = "msg-k"; k.textContent = m.k;
      var btn = document.createElement("button"); btn.type = "button"; btn.className = "msg-copy"; btn.textContent = "복사";
      btn.addEventListener("click", function () {
        copyText(m.v).then(function (ok) { toast(ok ? "문구를 복사했어요 💬" : "복사가 막혔어요."); });
      });
      top.appendChild(k); top.appendChild(btn);
      var p = document.createElement("p"); p.className = "msg-v"; p.textContent = m.v;
      wrap.appendChild(top); wrap.appendChild(p);
      msgBox.appendChild(wrap);
    });

    $("sharePreview").textContent = buildText("group");
    var sb = $("shareBtn");
    if (navigator.share) sb.hidden = false;
    if (animate) {
      var card = $("judgeCard");
      card.style.animation = "none";
      void card.offsetWidth;
      card.style.animation = "";
    }
  }

  /* ── 랭킹킹 인기 선물 연동 (읽기 전용) ─────────────────── */
  var RK_MALLS = [
    { key: "kakao", badge: "카카오 선물하기", emoji: "🎁", tab: "ranking" },
    { key: "oliveyoung", badge: "올리브영", emoji: "🧴", tab: "selling" },
    { key: "daiso", badge: "다이소", emoji: "🛒", tab: "daily" },
    { key: "kurly", badge: "마켓컬리", emoji: "🥬", tab: "ranking" },
    { key: "emart", badge: "이마트", emoji: "🟠", tab: "all" }
  ];
  var RK_BASE = "../rankingking/data/";
  var RK_HOME = "/rankingking/";
  var RK_UTM = "?utm_source=gift&utm_medium=referral&utm_content=";
  var RK_MALL_BONUS = { kakao: 1.5, oliveyoung: 0.6, daiso: 0, kurly: -0.2, emart: -0.4 };
  /* 선물로 어색한 생활 소모품·생활용품 */
  var RK_SKIP = ["화장지", "휴지", "물티슈", "키친타월", "키친타올", "주방티슈", "세제", "쓰레기", "봉투", "건전지", "생수", "두부", "계란", "달걀", "라면", "즉석밥", "생리대", "기저귀", "리필", "티슈", "고양이", "강아지", "사료", "반려", "배변", "화장솜", "면봉", "치약", "칫솔", "수세미", "행주", "고무장갑", "호일", "이쑤시개", "빨대", "스펀지", "걸레", "대걸레", "섬유유연제", "제습", "탈취", "벌레", "우산"];
  /* 선물에 어울리는 낱말 */
  var RK_GIFT_WORDS = ["선물", "세트", "기프트", "케이크", "과일", "한우", "갈비", "홍삼", "비타민", "유산균", "영양", "견과", "꿀", "초콜릿", "쿠키", "커피", "원두", "티백", "향수", "퍼퓸", "디퓨저", "캔들", "핸드크림", "크림", "세럼", "에센스", "립", "틴트", "쿠션", "마스크팩", "선크림", "바디", "샴푸", "헤어", "텀블러", "머그", "보틀", "키링", "파우치", "양말", "머플러", "장갑", "무드등", "가습", "담요", "이불", "와인", "떡", "빵", "꽃", "화분", "목걸이", "귀걸이", "팔찌", "시계", "지갑", "가방", "레고", "퍼즐", "보드게임", "키즈", "아동", "입욕", "배쓰", "홍차", "녹차", "볼펜", "다이어리", "노트", "스티커", "인형", "장난감", "피규어", "블록", "문구"];
  /* 마트·컬리는 장보기용 생필품이 많아 선물용 낱말이 있을 때만 고른다 */
  var RK_GROCERY_WORDS = ["선물", "세트", "한우", "과일", "홍삼", "견과", "꿀", "케이크", "초콜릿", "와인", "갈비", "스테이크", "굴비", "참치", "오메가", "유산균", "비타민", "영양", "커피", "원두", "티백", "떡", "빵", "샴페인", "막걸리", "전복", "장어", "안심", "등심", "채끝", "불고기", "치즈", "버터", "대추", "곶감", "사과", "귤", "딸기", "샤인머스캣", "포도", "멜론"];
  var rkCache = null, rkSeq = 0;

  function rkHasAny(text, words) {
    for (var i = 0; i < words.length; i++) if (text.indexOf(words[i]) >= 0) return true;
    return false;
  }
  function rkCountWords(text, words) {
    var n = 0;
    for (var i = 0; i < words.length; i++) if (text.indexOf(words[i]) >= 0) n++;
    return n;
  }
  function rkFetch(url) {
    /* 하루 한 번 갱신되는 JSON이라 브라우저 HTTP 캐시를 그대로 쓴다 */
    var opts = { cache: "default" };
    var ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, 6000) : null;
    if (ctrl) opts.signal = ctrl.signal;
    function done() { if (timer) clearTimeout(timer); }
    return fetch(url, opts).then(function (res) {
      done();
      if (!res.ok) throw new Error("HTTP " + res.status);
      return res.json();
    }, function (err) { done(); throw err; });
  }
  function rkFlatten(meta, d) {
    if (!d || !d.tabs || !d.products || typeof d.products !== "object") return null;
    var tabKey = d.tabs[meta.tab] ? meta.tab : Object.keys(d.tabs)[0];
    if (!tabKey) return null;
    var tab = d.tabs[tabKey] || {}, rows = Array.isArray(tab.items) ? tab.items : [];
    var count = Number(tab.count) || rows.length || 100;
    var out = [];
    rows.forEach(function (row) {
      var id = row && row.id != null ? String(row.id) : "";
      var p = d.products[id];
      var rank = Number(row && row.rank);
      if (!p || typeof p.name !== "string" || typeof p.price !== "number" || !(p.price > 0) || !(rank >= 1)) return;
      var cat = p.category && typeof p.category === "object" ? [p.category.large, p.category.middle, p.category.small].filter(Boolean).join(" ") : "";
      var catText = cat + " " + (p.categoryText || "");
      out.push({
        mall: meta.key, badge: meta.badge, emoji: meta.emoji, tab: tabKey,
        id: id, rank: rank, count: count, name: p.name.replace(/\s+/g, " ").trim(),
        price: p.price, image: typeof p.image === "string" ? p.image : "",
        text: (p.name + " " + catText + " " + (p.summary || "")), cats: catText
      });
    });
    return out.length ? { key: meta.key, items: out } : null;
  }
  function rkLoadAll() {
    if (rkCache) return rkCache;
    rkCache = Promise.all(RK_MALLS.map(function (meta) {
      return rkFetch(RK_BASE + meta.key + ".json")
        .then(function (d) { return rkFlatten(meta, d); })
        .catch(function () { return null; });
    })).then(function (arr) {
      var ok = arr.filter(Boolean);
      if (!ok.length) rkCache = null;
      return ok;
    });
    return rkCache;
  }
  function rkEligible(x, budget) {
    if (!(x.price > 0) || x.price > budget) return false;
    if (rkHasAny(x.text, RK_SKIP)) return false;
    if (x.mall === "kurly" || x.mall === "emart") {
      if (!rkHasAny(x.text, RK_GROCERY_WORDS)) return false;
    }
    if (x.mall === "daiso") {
      if (/청소\/욕실|반려동물|공구\/디지털/.test(x.cats)) return false;
    }
    if (x.mall === "oliveyoung" && x.rank > 30 && !rkHasAny(x.text, RK_GIFT_WORDS)) return false;
    return true;
  }
  function rkScore(x, budget) {
    var fit = Math.min(1, x.price / budget);            /* 예산에 가까울수록 */
    var rank = 1 - Math.min(x.rank, x.count) / (x.count + 1); /* 몰 안 순위가 높을수록 */
    var gw = rkCountWords(x.text, RK_GIFT_WORDS);
    return rank * 3 + fit * 3 + Math.min(gw, 2) * 1.2 + (RK_MALL_BONUS[x.mall] || 0);
  }
  function rkPick(malls, budget) {
    var strict = [], loose = [], all = [];
    malls.forEach(function (m) {
      m.items.forEach(function (x) {
        if (x.price > budget) return;
        if (rkHasAny(x.text, RK_SKIP)) return;
        all.push(x);
        if (rkEligible(x, budget)) {
          strict.push({ x: x, s: rkScore(x, budget) });
        } else {
          loose.push({ x: x, s: rkScore(x, budget) });
        }
      });
    });
    strict.sort(function (a, b) { return b.s - a.s; });
    var out = [], used = {}, per = {};
    function take(row, cap) {
      var k = row.x.mall + ":" + row.x.id;
      if (used[k]) return false;
      if (cap && (per[row.x.mall] || 0) >= 2) return false;
      used[k] = 1; per[row.x.mall] = (per[row.x.mall] || 0) + 1; out.push(row.x); return true;
    }
    strict.forEach(function (row) { if (out.length < 5) take(row, true); });
    if (out.length < 3) {
      strict.forEach(function (row) { if (out.length < 5) take(row, false); });
    }
    if (out.length < 3) {
      loose.sort(function (a, b) { return b.s - a.s; });
      per = {};
      loose.forEach(function (row) { if (out.length < 5 && per[row.x.mall] !== 2) take(row, true); });
    }
    if (out.length < 3) {
      all.sort(function (a, b) { return (a.rank / a.count) - (b.rank / b.count) || b.price - a.price; });
      per = {};
      all.forEach(function (x) { if (out.length < 5) { var k = x.mall + ":" + x.id; if (!used[k] && (per[x.mall] || 0) < 2) { used[k] = 1; per[x.mall] = (per[x.mall] || 0) + 1; out.push(x); } } });
    }
    return out;
  }
  function rkWon(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ",") + "원"; }
  function rkCard(x) {
    var li = document.createElement("li");
    li.className = "rk-gift";
    var a = document.createElement("a");
    a.className = "rk-gift-link";
    a.href = RK_HOME + RK_UTM + encodeURIComponent("gift_" + x.mall) + "#m=" + encodeURIComponent(x.mall) + "&t=" + encodeURIComponent(x.tab) + "&p=" + encodeURIComponent(x.id);
    a.setAttribute("data-mall", x.mall);
    a.setAttribute("data-id", x.id);
    var thumb = document.createElement("span");
    thumb.className = "rk-thumb";
    var src = "";
    try { var u = new URL(x.image, location.href); if (u.protocol === "https:") src = u.href; } catch (e) {}
    if (src) {
      var img = document.createElement("img");
      img.src = src; img.alt = ""; img.loading = "lazy"; img.decoding = "async"; img.referrerPolicy = "no-referrer";
      img.addEventListener("error", function () {
        var ph = document.createElement("span"); ph.className = "rk-ph"; ph.setAttribute("aria-hidden", "true"); ph.textContent = x.emoji || "🎁";
        if (img.parentNode) img.parentNode.replaceChild(ph, img);
      }, { once: true });
      thumb.appendChild(img);
    } else {
      var ph2 = document.createElement("span"); ph2.className = "rk-ph"; ph2.setAttribute("aria-hidden", "true"); ph2.textContent = x.emoji || "🎁";
      thumb.appendChild(ph2);
    }
    var body = document.createElement("span"); body.className = "rk-body";
    var badge = document.createElement("span"); badge.className = "rk-badge rk-mall-" + x.mall;
    badge.textContent = (x.emoji ? x.emoji + " " : "") + x.badge;
    var name = document.createElement("strong"); name.className = "rk-name"; name.textContent = x.name;
    var meta = document.createElement("span"); meta.className = "rk-meta";
    var price = document.createElement("b"); price.className = "rk-price"; price.textContent = rkWon(x.price);
    var rank = document.createElement("span"); rank.className = "rk-rank"; rank.textContent = x.rank + "위";
    meta.appendChild(price); meta.appendChild(rank);
    body.appendChild(badge); body.appendChild(name); body.appendChild(meta);
    a.appendChild(thumb); a.appendChild(body);
    li.appendChild(a);
    return li;
  }
  function renderRankingGifts(r) {
    var card = $("rkGiftCard"), list = $("rkGiftList"), note = $("rkGiftNote"), all = $("rkGiftAll");
    if (!card || !list || !note) return;
    if (all) all.href = RK_HOME + RK_UTM + "all";
    var seq = ++rkSeq;
    list.innerHTML = "";
    if (r.block || r.legal) {
      card.hidden = true;
      note.textContent = "선물 대신 마음을 전하는 경우예요. 오늘 많이 팔리는 선물 구경만 해도 좋아요.";
      var pb0 = $("rkPromo"); if (pb0) { pb0.hidden = true; pb0.innerHTML = ""; }
      return;
    }
    var budget = Math.round((r.method === "group" && r.perNote ? r.max * r.perNote : r.max) * 10000);
    if (!(budget > 0)) { card.hidden = true; return; }
    var budgetLabel = fmtM(budget / 10000);
    var budgetNote = r.method === "group" && r.perNote ? "총 여유 금액 " + budgetLabel + "만 원 이하 (" + r.perNote + "명 기준)" : "여유 금액 " + budgetLabel + "만 원 이하";
    card.hidden = false;
    note.textContent = budgetNote + " · 오늘 인기 상품을 불러오는 중…";
    rkLoadAll().then(function (malls) {
      if (seq !== rkSeq) return;
      var picked = rkPick(malls, budget);
      list.innerHTML = "";
      if (!picked.length) {
        note.textContent = malls.length
          ? "이 예산에 맞는 인기 선물을 찾지 못했어요. 랭킹킹에서 직접 둘러보세요."
          : "인기 선물 순위를 불러오지 못했어요. 랭킹킹에서 직접 둘러보세요.";
        var pb1 = $("rkPromo"); if (pb1) { pb1.hidden = true; pb1.innerHTML = ""; }
        return;
      }
      note.textContent = budgetNote +
        (malls.length < RK_MALLS.length ? " · 일부 쇼핑몰은 불러오지 못했어요" : "") +
        " · 랭킹킹 오늘 순위 상위 상품이에요.";
      picked.forEach(function (x) { list.appendChild(rkCard(x)); });
      try { renderRankingPromos(picked, seq); } catch (e) { var pb2 = $("rkPromo"); if (pb2) pb2.hidden = true; }
    }).catch(function () {
      if (seq !== rkSeq) return;
      list.innerHTML = "";
      note.textContent = "인기 선물 순위를 불러오지 못했어요. 랭킹킹에서 직접 둘러보세요.";
      var pb3 = $("rkPromo"); if (pb3) { pb3.hidden = true; pb3.innerHTML = ""; }
    });
  }

  /* ── 랭킹킹 쿠폰·이벤트 한 줄 배지 (#rkGiftCard 아래) ────── */
  var RK_PROMO_BRANDS = {
    kakao: ["카카오", "카카오톡", "카카오 선물하기"],
    oliveyoung: ["올리브영"],
    daiso: ["다이소"],
    kurly: ["컬리", "마켓컬리"],
    emart: ["이마트"]
  };
  var RK_PROMO_MALL_NAME = { kakao: "카카오 선물하기", oliveyoung: "올리브영", daiso: "다이소", kurly: "마켓컬리", emart: "이마트" };
  var promoCache = null;
  function promoLoad() {
    if (promoCache) return promoCache;
    promoCache = Promise.all([
      rkFetch("../coupon/coupons.json").catch(function () { return null; }),
      rkFetch(RK_BASE + "events.json").catch(function () { return null; })
    ]).then(function (arr) {
      var c = arr[0] && Array.isArray(arr[0].coupons) ? arr[0].coupons : [];
      var e = arr[1] && Array.isArray(arr[1].events) ? arr[1].events : [];
      return { coupons: c, events: e };
    });
    return promoCache;
  }
  function promoTokens(brand) {
    return String(brand || "").split(/\s*[×,&/]\s*|\s+/).filter(Boolean);
  }
  function promoMatches(brand, mall) {
    var aliases = RK_PROMO_BRANDS[mall] || [];
    if (!aliases.length) return false;
    if (aliases.indexOf(String(brand || "").trim()) >= 0) return true;
    var tokens = promoTokens(brand);
    for (var i = 0; i < tokens.length; i++) if (aliases.indexOf(tokens[i]) >= 0) return true;
    return false;
  }
  function promoValid(item, today) {
    if (!item) return false;
    var now = new Date(Date.now() + 9 * 3600e3);
    var hhmm = ("0" + now.getUTCHours()).slice(-2) + ":" + ("0" + now.getUTCMinutes()).slice(-2);
    var nowStr = today + "T" + hhmm;
    var start = String(item.starts_at || "").slice(0, 10);
    if (start && start > today) return false;
    var endsAt = String(item.ends_at || "");
    var endDate = String(item.expires_at || item.end_date || "").slice(0, 10);
    if (endsAt) {
      if (endsAt.length > 10) { if (nowStr >= endsAt.slice(0, 16)) return false; }
      else if (today > endsAt.slice(0, 10)) return false;
    }
    if (endDate && endDate < today) return false;
    if (!endsAt && !endDate) return false;
    return true;
  }
  /* events.json 은 mall_ids 가 정확히 일치할 때만 매칭(오매칭 금지, rankingking/events.js 와 같은 규칙) */
  function promoEventMatches(ev, mall) {
    if (Array.isArray(ev.mall_ids)) return ev.mall_ids.indexOf(mall) >= 0;
    return promoMatches(ev.brand, mall);
  }
  function renderRankingPromos(picked, seq) {
    var box = $("rkPromo");
    if (!box) return;
    box.hidden = true; box.innerHTML = "";
    if (!picked || !picked.length) return;
    var malls = [];
    picked.forEach(function (x) { if (malls.indexOf(x.mall) < 0) malls.push(x.mall); });
    promoLoad().then(function (data) {
      if (seq !== undefined && seq !== rkSeq) return;
      var today = D.kstToday();
      var couponCand = [], eventCand = [];
      malls.forEach(function (mall) {
        if (!RK_PROMO_BRANDS[mall]) return;
        var mallName = RK_PROMO_MALL_NAME[mall] || mall;
        var c = data.coupons.filter(function (it) { return promoMatches(it.brand, mall) && promoValid(it, today); })[0];
        if (c) couponCand.push({ type: "coupon", mall: mall, item: c, label: "🎟️ " + mallName + " 쿠폰" });
        var evs = data.events.filter(function (it) { return promoEventMatches(it, mall) && promoValid(it, today); });
        var e = evs.filter(function (it) { return promoMatches(it.brand, mall); })[0] || evs[0];
        if (e) eventCand.push({ type: "event", mall: mall, item: e, label: "🎉 " + mallName + " 진행중 이벤트" });
      });
      var lines = [];
      if (couponCand.length) lines.push(couponCand[0]);
      if (eventCand.length) {
        var pickEv = null;
        for (var i = 0; i < eventCand.length; i++) {
          if (!lines.length || eventCand[i].mall !== lines[0].mall) { pickEv = eventCand[i]; break; }
        }
        if (!pickEv) pickEv = eventCand[0];
        lines.push(pickEv);
      }
      lines = lines.slice(0, 2);
      if (!lines.length) return;
      box.innerHTML = "";
      lines.forEach(function (ln) {
        var a = document.createElement("a");
        a.className = "rk-promo-badge rk-promo-" + ln.type;
        a.href = RK_HOME + RK_UTM + encodeURIComponent("promo_" + ln.type + "_" + ln.mall) + "#view=" + ln.type;
        a.setAttribute("title", ln.item.title || "");
        a.setAttribute("data-mall", ln.mall);
        a.setAttribute("data-type", ln.type);
        a.textContent = ln.label + " →";
        box.appendChild(a);
      });
      box.hidden = false;
    }).catch(function () { box.hidden = true; box.innerHTML = ""; });
  }

  /* ── 공유 ─────────────────────────────────────────────── */
  var SITK = Object.keys(SIT), RELK = Object.keys(REL), INTK = Object.keys(INT), METHK = Object.keys(METH), GROUPK = Object.keys(GROUP), BUDK = Object.keys(BUD), TASTEK = Object.keys(TASTE);
  function codeOf(r) {
    /* 한 자리씩 36진수(0~9는 예전 링크와 같음) + 10번째 자리는 직접 이해관계 */
    return [SITK.indexOf(r.sit), RELK.indexOf(r.rel), INTK.indexOf(r.intimacy), METHK.indexOf(r.method),
      GROUPK.indexOf(r.group), BUDK.indexOf(r.budget), PAST.indexOf(r.past) < 0 ? 0 : PAST.indexOf(r.past),
      r.legal ? 1 : 0, TASTEK.indexOf(r.taste), r.direct ? 1 : 0].map(function (n) { return Math.max(0, n).toString(36); }).join("");
  }
  function shareUrl() {
    if (!last) return location.origin + location.pathname;
    return location.origin + location.pathname + "?s=" + codeOf(last) + "&m=" + last.amount;
  }
  function buildText(kind) {
    var r = last;
    if (!r) return "상황·관계만 고르면 적정 선물 금액과 선물 아이디어 3종, 지뢰 선물, 복사용 멘트까지 한 번에 나와요.";
    var url = shareUrl();
    if (r.block || r.legal) return "[선물 금액 판정소] " + describe(r) + " → " + r.grade.name + ". " + r.grade.desc + (!r.block && r.perNote ? "\n1인 " + fmtExact(r.amount) + "만 원 · 예상 총 " + fmtExact(r.totalAmt) + "만 원 (" + r.perNote + "명 가정)" : "") + "\n" + url;
    if (r.perNote) return "[선물 금액 판정소] " + describe(r) + "\n1인 " + fmtExact(r.amount) + "만 원 · 예상 총 " + fmtExact(r.totalAmt) + "만 원 (" + r.perNote + "명 가정) · " + r.grade.name + "\n" + url;
    if (kind === "kakao") {
      return "[선물 금액 판정소] " + describe(r) + " → " + fmtM(r.typ) + "만 원이 적정이래요.\n선물 아이디어 3종이랑 지뢰 선물까지 같이 나와요 👉 " + url;
    }
    if (kind === "thread") {
      return "경조사나 집들이 선물 얼마 할지 매번 고민돼서 3초 만에 판정해 주는 거 만들어봤어 🎁\n금액만 던져주고 끝나는 게 아니라 추천 아이디어 3종이랑 피해야 할 지뢰 선물, 복붙용 멘트까지 다 뽑아줌.\n선물 고민할 때마다 단톡방에 물어보는 친구들 이거 써봐 👉 " + url;
    }
    return "[선물 금액 판정소] " + describe(r) + "\n적정 " + fmtM(r.typ) + "만 원 (" + fmtM(r.min) + "~" + fmtM(r.max) + "만) · " + r.grade.name + "\n" + url;
  }

  function toast(m) {
    var t = $("toast");
    t.textContent = m; t.classList.add("is-on");
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { t.classList.remove("is-on"); }, 2200);
  }
  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(function () { return true; }).catch(function () { return fallbackCopy(text); });
    }
    return Promise.resolve(fallbackCopy(text));
  }
  function fallbackCopy(text) {
    var ta = document.createElement("textarea");
    ta.value = text; ta.setAttribute("readonly", "");
    ta.style.position = "fixed"; ta.style.top = "-1000px";
    document.body.appendChild(ta); ta.select();
    var ok = false;
    try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
    document.body.removeChild(ta);
    return ok;
  }

  /* ── 결과 카드 PNG (1080×1350) ─────────────────────────── */
  function wrapText(ctx, text, maxWidth, maxLines) {
    var lines = [], line = "", chars = Array.from(text);
    for (var i = 0; i < chars.length; i++) {
      var test = line + chars[i];
      if (ctx.measureText(test).width > maxWidth && line) {
        lines.push(line.trim()); line = chars[i];
        if (lines.length === maxLines - 1) break;
      } else line = test;
    }
    if (lines.length < maxLines && line.trim()) lines.push(line.trim());
    else if (lines.length === maxLines && line.trim() && lines.join("").length < chars.length) {
      var lastL = lines[lines.length - 1];
      while (ctx.measureText(lastL + "…").width > maxWidth && lastL.length > 1) lastL = lastL.slice(0, -1);
      lines[lines.length - 1] = lastL + "…";
    }
    return lines;
  }
  function rr(ctx, x, y, w, h, r) {
    if (w < 0) w = 0;
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawCard(r) {
    var W = 1080, H = 1350;
    var c = document.createElement("canvas");
    c.width = W; c.height = H;
    var ctx = c.getContext("2d");
    var F = '"Pretendard Variable", Pretendard, "Noto Sans KR", "Malgun Gothic", sans-serif';

    var g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, "#221528"); g.addColorStop(0.5, "#3a1f34"); g.addColorStop(1, "#5c2436");
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

    ctx.globalAlpha = 0.45;
    ctx.fillStyle = "rgba(255,255,255,.05)";
    for (var x = 0; x < W; x += 30) for (var y = 0; y < H; y += 30) {
      ctx.beginPath(); ctx.arc(x, y, 1.6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.textAlign = "left";
    ctx.fillStyle = "#ffd98f"; ctx.font = "700 30px " + F;
    ctx.fillText("🎁 선물 금액 판정소", 76, 106);
    ctx.fillStyle = "rgba(255,255,255,.6)"; ctx.font = "600 24px " + F; ctx.textAlign = "right";
    ctx.fillText(D.kstToday().slice(0, 4) + " 기준", W - 76, 106);

    ctx.textAlign = "left";
    ctx.fillStyle = "rgba(255,255,255,.78)"; ctx.font = "700 30px " + F;
    ctx.fillText(describe(r), 76, 182);

    ctx.fillStyle = "rgba(255,217,143,.9)"; ctx.font = "800 34px " + F;
    ctx.fillText(r.grade.head, 78, 246);

    ctx.fillStyle = "#ffffff"; ctx.font = "900 176px " + F;
    var big = r.block ? "0" : fmtExact(r.amount);
    while (ctx.measureText(big).width > W - 380) { var size = parseInt(ctx.font.split(" ")[1], 10); if (!(size > 64)) break; ctx.font = "900 " + (size - 8) + "px " + F; }
    ctx.fillText(big, 72, 412);
    var aw = ctx.measureText(big).width;
    ctx.font = "800 52px " + F;
    ctx.fillText(r.block ? "원" : r.perNote ? "만 원/인" : "만 원", 76 + aw + 18, 412);

    ctx.fillStyle = "rgba(255,255,255,.68)"; ctx.font = "600 28px " + F;
    ctx.fillText(r.block ? "금품 없이 감사 표현" : r.perNote ? "예상 총 " + fmtExact(r.totalAmt) + "만 원 (" + r.perNote + "명 가정)" : r.legal ? "예외 가액 참고 · 허용 판정 아님" : "최소 " + fmtM(r.min) + "만 · 적정 " + fmtM(r.typ) + "만 · 여유 " + fmtM(r.max) + "만", 78, 466);

    /* 등급 스탬프 */
    ctx.save();
    ctx.translate(W - 176, 268); ctx.rotate(0.16);
    ctx.beginPath(); ctx.arc(0, 0, 106, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,217,143,.10)"; ctx.fill();
    ctx.lineWidth = 5; ctx.strokeStyle = "rgba(255,217,143,.85)"; ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 92, 0, Math.PI * 2);
    ctx.lineWidth = 2; ctx.strokeStyle = "rgba(255,217,143,.55)"; ctx.stroke();
    ctx.fillStyle = "#ffd98f"; ctx.textAlign = "center";
    var gn = r.grade.name;
    ctx.font = "900 32px " + F;
    ctx.fillText(gn.slice(0, Math.ceil(gn.length / 2)), 0, -4);
    ctx.fillText(gn.slice(Math.ceil(gn.length / 2)), 0, 38);
    ctx.restore();

    /* 선물 3종 */
    var gy0 = 540;
    ctx.fillStyle = "rgba(255,255,255,.08)";
    rr(ctx, 76, gy0, W - 152, 318, 26); ctx.fill();
    ctx.fillStyle = "rgba(255,217,143,.9)"; ctx.font = "800 26px " + F; ctx.textAlign = "left";
    ctx.fillText(r.legal || r.block ? "금품 대신 마음 전하기" : "선물 아이디어 3종", 108, gy0 + 48);
    r.gifts.forEach(function (it, i) {
      var y = gy0 + 104 + i * 68;
      ctx.fillStyle = "rgba(255,255,255,.55)"; ctx.font = "700 24px " + F;
      ctx.fillText("0" + (i + 1), 110, y);
      ctx.fillStyle = "#fff"; ctx.font = "700 30px " + F;
      ctx.fillText(it.n, 158, y);
      ctx.fillStyle = "rgba(255,255,255,.5)"; ctx.font = "600 22px " + F; ctx.textAlign = "right";
      ctx.fillText(it.price, W - 112, y);
      ctx.textAlign = "left";
    });

    /* 한 줄 */
    var by = 900, bh = 150;
    ctx.fillStyle = "rgba(255,255,255,.08)";
    rr(ctx, 76, by, W - 152, bh, 24); ctx.fill();
    ctx.fillStyle = "#ffd166"; rr(ctx, 76, by, 8, bh, 4); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.font = "800 36px " + F;
    var lines = wrapText(ctx, r.oneLine, W - 230, 2);
    var ly = by + (bh - lines.length * 46) / 2 + 34;
    lines.forEach(function (ln, i) { ctx.fillText(ln, 112, ly + i * 46); });

    /* 센스 지수 */
    var sy = 1106;
    ctx.fillStyle = "rgba(255,255,255,.7)"; ctx.font = "700 26px " + F;
    ctx.fillText(r.block ? "금품 없이 감사 표현" : r.legal ? "법적 허용 여부 별도 확인" : "관행 참고 점수 (확률 아님)", 76, sy);
    ctx.textAlign = "right"; ctx.fillStyle = "#fff"; ctx.font = "900 38px " + F;
    if (!r.legal && !r.block) ctx.fillText(r.sense + "/100", W - 76, sy + 2);
    ctx.textAlign = "left";
    ctx.fillStyle = "rgba(255,255,255,.16)"; rr(ctx, 76, sy + 20, W - 152, 20, 10); ctx.fill();
    var sg = ctx.createLinearGradient(76, 0, W - 76, 0);
    sg.addColorStop(0, "#ff8e84"); sg.addColorStop(0.5, "#ffd166"); sg.addColorStop(1, "#6fe0b0");
    ctx.fillStyle = sg; rr(ctx, 76, sy + 20, (W - 152) * ((r.legal || r.block ? 0 : r.sense) / 100), 20, 10); ctx.fill();

    ctx.fillStyle = "rgba(255,217,143,.9)"; ctx.font = "800 26px " + F;
    ctx.fillText("sw391011-png.github.io/gift", 76, 1224);
    ctx.fillStyle = "rgba(255,255,255,.4)"; ctx.font = "600 21px " + F;
    ctx.fillText("관행 기준 참고값 · 청탁금지법은 권익위 안내 확인", 76, 1266);

    return c;
  }

  function saveCard() {
    if (!last) return;
    try {
      var c = drawCard(last);
      c.toBlob(function (blob) {
        if (!blob) { toast("카드를 만들지 못했어요. 다시 시도해 주세요."); return; }
        var url = URL.createObjectURL(blob);
        var a = document.createElement("a");
        a.href = url;
        a.download = "선물-판정-" + (last.block ? "선물불가" : fmtM(last.amount) + "만원") + ".png";
        document.body.appendChild(a); a.click(); document.body.removeChild(a);
        setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
        toast("결과 카드를 저장했어요 🖼️");
      }, "image/png");
    } catch (e) { toast("카드 저장이 이 브라우저에서 막혔어요."); }
  }

  /* ── 공유 배너 (?s=) ──────────────────────────────────── */
  function decodeScenario() {
    var q = new URLSearchParams(location.search);
    var s = q.get("s");
    if (!s || !/^[0-9a-z]{9,10}$/.test(s)) return null;
    var d = function (i) { return parseInt(s[i] || "0", 36); };
    var si = d(0), ri = d(1), ii = d(2), mi = d(3), gi = d(4), bi = d(5), pi = d(6), li = s[7] === "1", ti = d(8), di = s[9] === "1";
    if (si >= SITK.length || ri >= RELK.length || ii >= INTK.length || mi >= METHK.length || gi >= GROUPK.length || bi >= BUDK.length || pi >= PAST.length || ti >= TASTEK.length) return null;
    var scen = { sit: SITK[si], rel: RELK[ri], intimacy: INTK[ii], method: METHK[mi], group: GROUPK[gi], budget: BUDK[bi], past: PAST[pi], legal: li, taste: TASTEK[ti], direct: di };
    var amt = Number(q.get("m"));
    return { scen: scen, amount: isFinite(amt) && amt > 0 ? money(clamp(amt, 0, 500)) : null };
  }
  function showBanner(info) {
    var r = compute(info.scen, info.amount || 0);
    if (r.block) {
      $("sbMain").textContent = "친구 판정: " + r.grade.name;
      $("sbSub").textContent = describe(r) + " · " + r.grade.desc;
      $("shareBanner").hidden = false;
      bindBanner(info);
      return;
    }
    var friend = info.amount || r.typ;
    $("sbMain").textContent = "친구는 " + fmtExact(friend) + "만 원" + (r.perNote ? "/인 · 예상 총 " + fmtExact(r.totalAmt) + "만 원" : "") + " — " + r.grade.name;
    $("sbSub").textContent = describe(r) + " · 이 조건 추천은 " + fmtM(r.typ) + "만 원" +
      (friend === r.typ ? " (딱 맞음)" : friend > r.typ ? " (친구가 " + fmtM(friend - r.typ) + "만 원 많게)" : " (친구가 " + fmtM(r.typ - friend) + "만 원 적게)") + " · 너라면?";
    $("shareBanner").hidden = false;
    bindBanner(info);
  }
  function bindBanner(info) {
    $("sbSame").addEventListener("click", function () {
      state = Object.assign({}, info.scen);
      state.planned = 0;
      markChip("sitChips", state.sit); markChip("relChips", state.rel); markChip("intChips", state.intimacy);
      markChip("tasteChips", state.taste); markChip("methChips", state.method); markChip("groupChips", state.group);
      markChip("budgetChips", state.budget); markChip("pastChips", String(state.past)); markChip("planChips", "0");
      var lg = $("legalSwitch"); if (lg) lg.checked = !!state.legal;
      var dr = $("directSwitch"); if (dr) dr.checked = !!state.direct;
      syncRel();
      $("groupWrap").hidden = state.method !== "group";
      judged = true; syncProgress();
      render(compute(state, 0), true);
      $("shareBanner").hidden = true;
      history.replaceState(null, "", location.pathname);
      $("result").scrollIntoView({ behavior: "smooth", block: "start" });
    });
    $("sbMine").addEventListener("click", function () {
      $("shareBanner").hidden = true;
      history.replaceState(null, "", location.pathname);
      $("formArea").scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  /* ── 받은 선물 답례 역계산 모드 ─────────────────────────── */
  var rstate = { amt: 0, rel: "", sit: "" };
  var retSeq = 0;
  var RET_RATIO = {
    family: [0.7, 0.9, 1.0], lover: [0.7, 0.9, 1.0], friend: [0.6, 0.8, 1.0],
    work: [0.5, 0.7, 0.9], neighbor: [0.5, 0.7, 0.8], client: [0.5, 0.7, 0.9],
    teacher: [0.5, 0.6, 0.8], official: [0.5, 0.6, 0.7]
  };
  function computeReturn(amt, rel, sit) {
    var rr = RET_RATIO[rel] || [0.5, 0.7, 0.9];
    var adj = sit === "reply" ? 0.1 : sit === "hospital" ? -0.05 : 0;
    var min = Math.max(1, Math.round(amt * Math.max(0.4, rr[0] + adj)));
    var typ = Math.max(1, Math.round(amt * (rr[1] + adj)));
    var max = Math.max(1, Math.round(amt * Math.min(1.0, rr[2] + adj)));
    if (min > typ) min = typ;
    if (max < typ) max = typ;
    if (min === typ && typ === max && amt >= 2) min = Math.max(1, typ - 1);
    var name, desc, tone = "good";
    var ratio = typ / amt;
    if (rel === "official" || rel === "teacher") {
      name = "선물은 신중히"; desc = "공직자·교원에게 답례 선물을 다시 보내면 법·규정에 걸릴 수 있어요"; tone = "warn";
    } else if (ratio <= 0.6) {
      name = "부담 없는 답례"; desc = "받은 금액의 절반 정도, 가볍게 마음만 돌려주는 금액";
    } else if (ratio <= 0.8) {
      name = "적정 답례"; desc = "무안하지 않고 서로 편한 답례 구간";
    } else if (ratio <= 0.95) {
      name = "넉넉한 답례"; desc = "받은 마음을 거의 그대로 돌려주는 금액";
    } else {
      name = "받은 만큼 그대로"; desc = "받은 금액을 그대로 돌려주는 정직한 답례";
    }
    var line;
    if (rel === "official" || rel === "teacher") line = "답례 선물보다 감사 문자·손편지가 안전해요";
    else if (amt <= 3) line = "5만 원 이하 선물엔 커피 기프티콘·베이커리처럼 소소한 답례로 충분해요";
    else if (sit === "reply") line = "결혼·출산 답례는 받은 마음의 절반 정도가 기준이에요";
    else if (rel === "family") line = "부모님·친척은 금액보다 함께 밥 먹거나 여행하는 게 더 고마워요";
    else if (amt >= 30) line = "큰 금액은 현금보다 함께 식사나 홈파티로 돌려주는 편이 부담이 적어요";
    else if (sit === "hospital") line = "병문안 답례는 다음에 문병·식사로 돌려주는 게 자연스러워요";
    else line = "받은 금액의 50~80%면 무안하지 않아요";
    return { amt: amt, rel: rel, sit: sit, min: min, typ: typ, max: max, name: name, desc: desc, tone: tone, line: line, ratio: ratio };
  }
  function renderGiftItems(ul, gifts) {
    if (!ul) return;
    ul.innerHTML = "";
    gifts.forEach(function (g) {
      var li = document.createElement("li");
      li.className = "gift";
      var head = document.createElement("div"); head.className = "gift-head";
      var nm = document.createElement("b"); nm.textContent = g.n;
      var tag = document.createElement("span"); tag.className = "gift-tag"; tag.textContent = g.price;
      head.appendChild(nm); head.appendChild(tag);
      var why = document.createElement("p"); why.className = "gift-why"; why.textContent = g.w;
      li.appendChild(head); li.appendChild(why);
      ul.appendChild(li);
    });
  }
  function renderReturnGifts(r) {
    var card = $("retRkCard"), list = $("retRkList"), note = $("retRkNote"), all = $("retRkAll");
    if (!card || !list || !note) return;
    if (all) all.href = RK_HOME + RK_UTM + "return";
    var seq = ++retSeq;
    list.innerHTML = "";
    var budget = Math.round(r.max * 10000);
    if (!(budget > 0)) { card.hidden = true; return; }
    card.hidden = false;
    note.textContent = "답례 예산 " + fmtM(r.max) + "만 원 이하 · 오늘 인기 상품을 불러오는 중…";
    rkLoadAll().then(function (malls) {
      if (seq !== retSeq) return;
      var picked = rkPick(malls, budget);
      list.innerHTML = "";
      if (!picked.length) {
        note.textContent = malls.length
          ? "이 예산에 맞는 답례 선물을 찾지 못했어요. 랭킹킹에서 직접 둘러보세요."
          : "인기 선물 순위를 불러오지 못했어요. 랭킹킹에서 직접 둘러보세요.";
        return;
      }
      note.textContent = "답례 예산 " + fmtM(r.max) + "만 원 이하 · 랭킹킹 오늘 순위 상위 상품이에요.";
      picked.forEach(function (x) { list.appendChild(rkCard(x)); });
    }).catch(function () {
      if (seq !== retSeq) return;
      list.innerHTML = "";
      note.textContent = "인기 선물 순위를 불러오지 못했어요. 랭킹킹에서 직접 둘러보세요.";
    });
  }
  function renderReturn(r) {
    var box = $("retResult");
    if (box) box.hidden = false;
    var card = $("retCard");
    if (card) card.setAttribute("data-tone", r.tone);
    $("retBig").textContent = fmtM(r.typ);
    $("retRange").textContent = "최소 " + fmtM(r.min) + "만 · 적정 " + fmtM(r.typ) + "만 · 여유 " + fmtM(r.max) + "만 원";
    $("retGrade").textContent = r.name;
    $("retDesc").textContent = r.desc;
    $("retLine").textContent = r.line;
    var bd = $("retBd");
    if (bd) {
      bd.innerHTML = "";
      function row(k, v, cls) {
        var li = document.createElement("li");
        if (cls) li.className = cls;
        var s1 = document.createElement("span"); s1.className = "bd-k"; s1.textContent = k;
        var s2 = document.createElement("span"); s2.className = "bd-v"; s2.textContent = v;
        li.appendChild(s1); li.appendChild(s2); bd.appendChild(li);
      }
      row("받은 선물", fmtM(r.amt) + "만 원");
      row("관계 (" + REL[r.rel].label + ")", "받은 금액의 " + Math.round(r.ratio * 100) + "%");
      row("받은 상황 (" + SIT[r.sit].label + ")", r.sit === "reply" ? "답례는 조금 더" : r.sit === "hospital" ? "조금 가볍게" : "기본 비율");
      row("최종 적정 답례", fmtM(r.typ) + "만 원 (" + fmtM(r.min) + "~" + fmtM(r.max) + "만)", "total");
    }
    var gifts = pickGifts("reply", r.max, "unknown");
    renderGiftItems($("retGiftList"), gifts);
    var gn = $("retGiftNote");
    if (gn) gn.textContent = "답례 예산 " + fmtM(r.max) + "만 원에 맞춰 골랐어요";
    try { renderReturnGifts(r); } catch (e) { var rc = $("retRkCard"); if (rc) rc.hidden = true; }
  }
  function initReturn() {
    var relBox = $("retRelChips"), sitBox = $("retSitChips");
    if (relBox && !relBox.children.length) {
      Object.keys(REL).forEach(function (k) {
        var b = document.createElement("button");
        b.type = "button"; b.className = "chip"; b.setAttribute("role", "radio"); b.setAttribute("aria-checked", "false"); b.setAttribute("data-v", k);
        var e = document.createElement("span"); e.className = "c-emoji"; e.setAttribute("aria-hidden", "true"); e.textContent = REL[k].emoji;
        var l = document.createElement("span"); l.className = "c-label"; l.textContent = REL[k].label;
        b.appendChild(e); b.appendChild(l); relBox.appendChild(b);
      });
    }
    if (sitBox && !sitBox.children.length) {
      Object.keys(SIT).forEach(function (k) {
        var b = document.createElement("button");
        b.type = "button"; b.className = "chip"; b.setAttribute("role", "radio"); b.setAttribute("aria-checked", "false"); b.setAttribute("data-v", k);
        var e = document.createElement("span"); e.className = "c-emoji"; e.setAttribute("aria-hidden", "true"); e.textContent = SIT[k].emoji;
        var l = document.createElement("span"); l.className = "c-label"; l.textContent = SIT[k].label;
        b.appendChild(e); b.appendChild(l); sitBox.appendChild(b);
      });
    }
    function pick(box, key, cast) {
      if (!box) return;
      box.addEventListener("click", function (e) {
        var chip = e.target.closest(".chip");
        if (!chip || !box.contains(chip)) return;
        box.querySelectorAll(".chip").forEach(function (c) { c.setAttribute("aria-checked", "false"); });
        chip.setAttribute("aria-checked", "true");
        var v = chip.getAttribute("data-v");
        rstate[key] = cast ? cast(v) : v;
        if (key === "amt") { var inp = $("retAmount"); if (inp) inp.value = v; }
        var n = $("retNote"); if (n) { n.classList.remove("is-warn"); n.textContent = "받은 금액과 관계만 골라도 바로 계산돼요."; }
      });
    }
    pick($("retAmtChips"), "amt", function (v) { return Number(v) || 0; });
    pick(relBox, "rel");
    pick(sitBox, "sit");
    var amtInput = $("retAmount");
    if (amtInput) amtInput.addEventListener("input", function () {
      var v = clamp(Number(amtInput.value) || 0, 0, 1000);
      rstate.amt = v;
      var box = $("retAmtChips");
      if (box) box.querySelectorAll(".chip").forEach(function (c) { c.setAttribute("aria-checked", String(c.getAttribute("data-v")) === String(v) ? "true" : "false"); });
    });
    var btn = $("retBtn");
    if (btn) btn.addEventListener("click", function () {
      var note = $("retNote");
      var miss = !(rstate.amt > 0) ? "받은 금액을 입력하거나 칩을 골라 주세요." : !rstate.rel ? "누가 준 선물인지 골라 주세요." : !rstate.sit ? "무슨 일로 받았는지 골라 주세요." : "";
      if (miss) {
        if (note) { note.textContent = miss; note.classList.add("is-warn"); }
        return;
      }
      if (note) { note.classList.remove("is-warn"); note.textContent = "답례 금액을 계산했어요."; }
      renderReturn(computeReturn(rstate.amt, rstate.rel, rstate.sit));
      var res = $("retResult");
      if (res) res.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }
  var mode = "give";
  function setMode(m) {
    mode = m === "return" ? "return" : m === "funeral" ? "funeral" : "give";
    var give = $("givePanel"), ret = $("returnPanel"), fnl = $("funeralPanel"), mg = $("modeGive"), mr = $("modeReturn"), mf = $("modeFuneral");
    if (give) give.hidden = mode !== "give";
    if (ret) ret.hidden = mode !== "return";
    if (fnl) fnl.hidden = mode !== "funeral";
    if (mg) { mg.classList.toggle("is-on", mode === "give"); mg.setAttribute("aria-selected", mode === "give" ? "true" : "false"); }
    if (mr) { mr.classList.toggle("is-on", mode === "return"); mr.setAttribute("aria-selected", mode === "return" ? "true" : "false"); }
    if (mf) { mf.classList.toggle("is-on", mode === "funeral"); mf.setAttribute("aria-selected", mode === "funeral" ? "true" : "false"); }
    var res = $("result");
    if (res) res.hidden = (mode === "return" || mode === "funeral") ? true : !judged;
  }
  function initMode() {
    var mg = $("modeGive"), mr = $("modeReturn"), mf = $("modeFuneral");
    if (mg) mg.addEventListener("click", function () { setMode("give"); });
    if (mr) mr.addEventListener("click", function () { setMode("return"); });
    if (mf) mf.addEventListener("click", function () { setMode("funeral"); });
  }

  /* ── 선물 메모장 (localStorage) ──────────────────────────── */
  var LEDGER_KEY = "gift-ledger-v1";
  function ledgerLoad() {
    try { var a = JSON.parse(localStorage.getItem(LEDGER_KEY) || "[]"); return Array.isArray(a) ? a : []; } catch (e) { return []; }
  }
  function ledgerStore(list) {
    try { localStorage.setItem(LEDGER_KEY, JSON.stringify(list.slice(0, 60))); } catch (e) {}
  }
  function ledgerRender() {
    var list = $("ledgerList"), cnt = $("ledgerCount");
    if (!list) return;
    var items = ledgerLoad();
    if (cnt) cnt.textContent = String(items.length);
    list.innerHTML = "";
    if (!items.length) {
      var li0 = document.createElement("li");
      li0.className = "ledger-empty";
      li0.textContent = "아직 기록이 없어요. 판정 결과에서 [📝 내역에 기록]을 누르면 여기에 쌓여요.";
      list.appendChild(li0);
      return;
    }
    items.forEach(function (it) {
      var li = document.createElement("li");
      li.className = "ledger-item";
      var date = document.createElement("span"); date.className = "lg-date"; date.textContent = it.date || "";
      var body = document.createElement("span"); body.className = "lg-body";
      var memo = document.createElement("b"); memo.className = "lg-memo"; memo.textContent = it.memo || "이름 없음";
      var sub = document.createElement("small"); sub.className = "lg-sub"; sub.textContent = (it.sitLabel || "") + (it.relLabel ? " · " + it.relLabel : "");
      body.appendChild(memo); body.appendChild(sub);
      var amt = document.createElement("span"); amt.className = "lg-amt"; amt.textContent = it.amount > 0 ? fmtM(it.amount) + "만 원" : "선물 불가";
      var del = document.createElement("button"); del.type = "button"; del.className = "lg-del"; del.setAttribute("data-id", it.id); del.setAttribute("aria-label", "기록 삭제"); del.textContent = "삭제";
      li.appendChild(date); li.appendChild(body); li.appendChild(amt); li.appendChild(del);
      list.appendChild(li);
    });
  }
  function ledgerSave() {
    if (!last) return;
    var memoEl = $("memoNote");
    var memo = memoEl ? memoEl.value.trim() : "";
    if (!memo) memo = last.block ? "선물 불가" : (REL[last.rel] ? REL[last.rel].label : SIT[last.sit].short);
    var items = ledgerLoad();
    items.unshift({
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      date: D.kstToday(),
      memo: memo.slice(0, 40),
      sit: last.sit, sitLabel: SIT[last.sit].label,
      rel: last.rel, relLabel: relLabelOf(last.sit, last.rel),
      amount: last.block ? 0 : last.amount
    });
    ledgerStore(items);
    ledgerRender();
    if (memoEl) memoEl.value = "";
    toast("선물 내역에 기록했어요 📝");
  }
  function initLedger() {
    var btn = $("memoSaveBtn");
    if (btn) btn.addEventListener("click", ledgerSave);
    var list = $("ledgerList");
    if (list) list.addEventListener("click", function (e) {
      var b = e.target.closest(".lg-del");
      if (!b) return;
      var id = b.getAttribute("data-id");
      ledgerStore(ledgerLoad().filter(function (it) { return it.id !== id; }));
      ledgerRender();
      toast("기록을 삭제했어요");
    });
    ledgerRender();
  }

  /* ── 테마 ─────────────────────────────────────────────── */
  function initTheme() {
    var btn = $("themeBtn");
    var saved = null;
    try { saved = localStorage.getItem("gift-theme"); } catch (e) {}
    if (saved === "dark" || saved === "light") document.documentElement.setAttribute("data-theme", saved);
    function sync() {
      var dark = document.documentElement.getAttribute("data-theme") === "dark" ||
        (!document.documentElement.getAttribute("data-theme") && window.matchMedia("(prefers-color-scheme: dark)").matches);
      btn.querySelector(".theme-ico").textContent = dark ? "☀️" : "🌙";
      btn.querySelector(".theme-txt").textContent = dark ? "라이트" : "다크";
      btn.setAttribute("aria-pressed", dark ? "true" : "false");
      btn.setAttribute("aria-label", dark ? "라이트 모드로 바꾸기" : "다크 모드로 바꾸기");
    }
    sync();
    btn.addEventListener("click", function () {
      var dark = document.documentElement.getAttribute("data-theme") === "dark" ||
        (!document.documentElement.getAttribute("data-theme") && window.matchMedia("(prefers-color-scheme: dark)").matches);
      document.documentElement.setAttribute("data-theme", dark ? "light" : "dark");
      try { localStorage.setItem("gift-theme", dark ? "light" : "dark"); } catch (e) {}
      sync();
    });
  }

  /* ── 부의금(장례) 모드 ─────────────────────────────────── */
  var FUN_REL = {
    family:   { label: "부모님·직계 가족·친척", min: 10, typ: 20, max: 30, why: "직계 가족은 30~100만 원, 친척·사촌은 10~20만 원대가 흔해요." },
    friend:   { label: "친한 친구·동호회",      min: 10, typ: 10, max: 20, why: "친한 친구는 10만 원, 각별한 사이면 20만 원까지 내기도 해요." },
    work:     { label: "직장 동료·상사",         min: 5,  typ: 10, max: 10, why: "직장 동료는 5~10만 원대가 흔해요. 팀 단위 모금이면 1인 5만 원이 부담이 적어요." },
    neighbor: { label: "지인·이웃·모임",         min: 5,  typ: 5,  max: 10, why: "알고 지내는 정도라면 5만 원이 무난해요." },
    brief:    { label: "얼굴만 아는 사이",       min: 3,  typ: 5,  max: 5,  why: "오래된 인연이 아니면 3~5만 원으로 충분해요." }
  };
  var FUN_CONV = [1, 2, 3, 5, 7, 10, 15, 20, 30, 50, 100];
  function convRound(v) {
    var best = FUN_CONV[0];
    for (var i = 0; i < FUN_CONV.length; i++) {
      if (Math.abs(Math.log(FUN_CONV[i] / v)) < Math.abs(Math.log(best / v))) best = FUN_CONV[i];
    }
    return best;
  }
  var fstate = { rel: "", attend: "", legal: false };
  function computeFuneral(st) {
    var b = FUN_REL[st.rel];
    var mult = st.attend === "absent" ? 0.8 : 1;
    var mn = convRound(b.min * mult), ty = convRound(b.typ * mult), mx = convRound(b.max * mult);
    var capped = false;
    if (st.legal) {
      capped = true;
      mn = Math.min(mn, 5); ty = Math.min(ty, 5); mx = 5;
      if (ty < 5 && b.typ >= 5) ty = 5;
      if (mn > ty) mn = ty;
    }
    return { rel: st.rel, attend: st.attend, legal: !!st.legal, min: mn, typ: ty, max: mx, capped: capped, base: b };
  }
  function renderFuneral(r) {
    var b = r.base;
    $("funResult").hidden = false;
    $("funHeadline").textContent = r.capped ? "청탁금지법 한도 안에서 5만 원이 안전해요" :
      r.attend === "absent" ? "직접 못 가도 조의금은 이 정도가 무난해요" : "부의금은 이 정도가 무난해요";
    $("funBig").textContent = String(r.typ);
    $("funRange").textContent = "최소 " + r.min + "만 · 적정 " + r.typ + "만 · 여유 " + r.max + "만 원" + (r.capped ? " (경조사비 한도 5만·화환 포함 10만)" : "");
    $("funGrade").textContent = b.label;
    $("funDesc").textContent = r.attend === "meal" ? "조문 + 식사" : r.attend === "visit" ? "조문만" : "직접 못 감";
    $("funLine").textContent = r.capped ? "공직자·교직원·언론인이 직무 관련이면 경조사비는 5만 원까지(화환·조화 포함 10만 원)만 허용돼요." :
      r.attend === "absent" ? "직접 못 가면 계좌로 조의금을 보내고, 조문·위로 문자를 꼭 남겨요." :
      "흰 봉투 앞면에 '賻儀(부의)' 또는 '조의금', 뒷면에 보내는 사람 이름을 적어요.";
    var bd = $("funBd"); bd.innerHTML = "";
    function row(k, v, cls) { var li = document.createElement("li"); if (cls) li.className = cls; var s1 = document.createElement("span"); s1.className = "bd-k"; s1.textContent = k; var s2 = document.createElement("span"); s2.className = "bd-v"; s2.textContent = v; li.appendChild(s1); li.appendChild(s2); bd.appendChild(li); }
    row("관계", b.label);
    row("조문", r.attend === "meal" ? "조문 + 식사" : r.attend === "visit" ? "조문만" : "직접 못 감 → 0.8배 환산");
    row("관행 기준", r.min + " / " + r.typ + " / " + r.max + "만 원");
    if (r.capped) row("청탁금지법 경조사비 한도", "최대 5만 원 (화환 포함 10만 원)");
    row("최종 추천", r.typ + "만 원", "total");
    var msgs = [
      { k: "봉투 겉면", v: "賻儀  —  " + "○○○ 드림" },
      { k: r.attend === "absent" ? "위로 문자 (직접 못 갈 때)" : "위로 문자 (조문 전)", v: r.attend === "absent" ? "삼가 고인의 명복을 빕니다. 마음은 함께 있습니다. " + "○○○ 드림" : "삼가 고인의 명복을 빕니다. 조문 가서 인사드리겠습니다. " + "○○○ 드림" }
    ];
    var box = $("funMsgList"); box.innerHTML = "";
    msgs.forEach(function (m) {
      var wrap = document.createElement("div"); wrap.className = "msg";
      var top = document.createElement("div"); top.className = "msg-top";
      var k = document.createElement("span"); k.className = "msg-k"; k.textContent = m.k;
      var btn = document.createElement("button"); btn.type = "button"; btn.className = "msg-copy"; btn.textContent = "복사";
      btn.addEventListener("click", function () { copyText(m.v).then(function (ok) { toast(ok ? "문구를 복사했어요 💬" : "복사가 막혔어요."); }); });
      top.appendChild(k); top.appendChild(btn);
      var p = document.createElement("p"); p.className = "msg-v"; p.textContent = m.v;
      wrap.appendChild(top); wrap.appendChild(p); box.appendChild(wrap);
    });
  }
  function initFuneral() {
    var relBox = $("funRelChips"), attBox = $("funAttendChips"), legal = $("funLegalSwitch"), btn = $("funBtn");
    if (!relBox || !attBox || !btn) return;
    function pick(box, key) {
      box.addEventListener("click", function (e) {
        var chip = e.target.closest(".chip"); if (!chip || !box.contains(chip)) return;
        box.querySelectorAll(".chip").forEach(function (c) { c.setAttribute("aria-checked", "false"); });
        chip.setAttribute("aria-checked", "true");
        fstate[key] = chip.getAttribute("data-v");
        if (key === "rel" && legal) legal.disabled = fstate.rel === "official";
      });
    }
    pick(relBox, "rel"); pick(attBox, "attend");
    if (legal) legal.addEventListener("change", function () { fstate.legal = legal.checked; });
    btn.addEventListener("click", function () {
      if (!fstate.rel || !fstate.attend) {
        var n = $("funNote");
        n.textContent = !fstate.rel ? "먼저 어떤 사이인지 골라 주세요." : "조문은 어떻게 하는지 골라 주세요.";
        n.classList.add("is-warn");
        return;
      }
      $("funNote").classList.remove("is-warn");
      $("funNote").textContent = "부의금을 판정했어요.";
      renderFuneral(computeFuneral(fstate));
      $("funResult").scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  /* ── 총예산 나누기 (인원 × 단가) ───────────────────────────── */
  var BS_KEY = "gift-budget-split-v1";
  var BS_SEED = [
    { name: "김대리 생일", n: 1, p: 3 },
    { name: "팀 공동 선물", n: 4, p: 2 },
    { name: "어머니 어버이날", n: 1, p: 10 }
  ];
  function bsLoad() {
    try { var a = JSON.parse(localStorage.getItem(BS_KEY) || "null"); if (a && Array.isArray(a.rows)) return a; } catch (e) {}
    return { budget: 20, rows: BS_SEED.slice() };
  }
  function bsNewRow(name, n, p) {
    var li = document.createElement("li"); li.className = "bs-row";
    li.innerHTML = '<input class="bs-name" type="text" maxlength="24" placeholder="대상 (예: 김대리 생일)" aria-label="챙길 대상">' +
      '<input class="bs-n" type="number" min="1" max="99" inputmode="numeric" value="1" aria-label="인원 (명)">' +
      '<small>명 ×</small>' +
      '<input class="bs-p" type="number" min="0" max="1000" inputmode="numeric" value="3" aria-label="1인 단가 (만 원)">' +
      '<small>만 원</small><span class="bs-sub" aria-live="off"></span>' +
      '<button class="bs-del" type="button" aria-label="이 줄 삭제">×</button>';
    li.querySelector(".bs-name").value = name || "";
    li.querySelector(".bs-n").value = n || 1;
    li.querySelector(".bs-p").value = p == null ? 3 : p;
    return li;
  }
  function bsCalc(save) {
    var rows = $("bsRows"); if (!rows) return;
    var total = 0, people = 0, valid = 0;
    rows.querySelectorAll(".bs-row").forEach(function (li) {
      var n = Math.max(0, Number(li.querySelector(".bs-n").value) || 0);
      var p = Math.max(0, Number(li.querySelector(".bs-p").value) || 0);
      var sub = n * p;
      var s = li.querySelector(".bs-sub"); if (s) s.textContent = sub > 0 ? "= " + fmtM(sub) + "만" : "";
      total += sub; people += n; if (n * p > 0) valid++;
    });
    var budget = Math.max(0, Number($("bsBudget").value) || 0);
    var sum = $("bsSummary");
    var diff = budget - total;
    sum.classList.toggle("is-over", total > budget && budget >= 0 && total > 0);
    if (total === 0) {
      sum.innerHTML = "챙길 대상과 단가를 넣으면 합계와 남는 예산을 계산해 드려요.";
    } else if (diff < 0) {
      sum.innerHTML = "⚠️ 합계 <b>" + fmtM(total) + "만 원</b> (" + people + "명) · 예산 " + fmtM(budget) + "만 원 → <b>" + fmtM(-diff) + "만 원 초과!</b><br>단가를 낮추거나 인원을 줄여 보세요.";
    } else {
      sum.innerHTML = "합계 <b>" + fmtM(total) + "만 원</b> (" + people + "명) · 예산 " + fmtM(budget) + "만 원 → 남는 예산 <b>" + fmtM(diff) + "만 원</b>" + (budget > 0 ? " (총예산의 " + Math.round(total / budget * 100) + "% 사용)" : "");
    }
    if (save) {
      var data = { budget: budget, rows: [] };
      rows.querySelectorAll(".bs-row").forEach(function (li) {
        data.rows.push({ name: li.querySelector(".bs-name").value.trim(), n: Number(li.querySelector(".bs-n").value) || 0, p: Number(li.querySelector(".bs-p").value) || 0 });
      });
      try { localStorage.setItem(BS_KEY, JSON.stringify(data)); } catch (e) {}
    }
  }
  function initBudget() {
    var rows = $("bsRows"); if (!rows) return;
    var saved = bsLoad();
    $("bsBudget").value = saved.budget == null ? 20 : saved.budget;
    rows.innerHTML = "";
    (saved.rows.length ? saved.rows : BS_SEED).forEach(function (r) { rows.appendChild(bsNewRow(r.name, r.n, r.p)); });
    $("bsAdd").addEventListener("click", function () { var li = bsNewRow("", 1, 3); rows.appendChild(li); li.querySelector(".bs-name").focus(); bsCalc(true); });
    $("bsReset").addEventListener("click", function () { rows.innerHTML = ""; BS_SEED.forEach(function (r) { rows.appendChild(bsNewRow(r.name, r.n, r.p)); }); bsCalc(true); });
    rows.addEventListener("input", function () { bsCalc(true); });
    rows.addEventListener("click", function (e) {
      var b = e.target.closest(".bs-del"); if (!b) return;
      b.closest(".bs-row").remove(); bsCalc(true);
    });
    $("bsBudget").addEventListener("input", function () { bsCalc(true); });
    bsCalc(false);
  }

  /* ── 시작 ─────────────────────────────────────────────── */
  /* 연도·개정법 안내를 오늘 날짜(한국 시간)에 맞춥니다 */
  function initDates() {
    var today = D.kstToday(), yr = today.slice(0, 4);
    document.querySelectorAll(".yr").forEach(function (el) { el.textContent = yr; });
    document.title = document.title.replace(/20\d\d/g, yr);
    var am = $("amendNote");
    if (am && today >= LEGAL.amendDate) am.textContent = "개정 청탁금지법이 시행됐어요(" + LEGAL.amendDate.replace(/-/g, ".") + "). 바뀐 기준은 아래 권익위 안내에서 꼭 확인하세요.";
    var hn = $("holidayNote"), h = D.holidayWindow(today);
    if (hn && h) hn.textContent = h.active ? "지금은 " + h.year + "년 " + h.name + " 특례 기간(" + h.label + ")이라 농수산물 선물은 30만 원까지 돼요." :
      "다음 명절 특례 기간: " + h.year + "년 " + h.name + " " + h.label + ".";
  }

  function init() {
    initDates();
    initTheme();
    initForm();
    initMode();
    initReturn();
    initFuneral();
    initBudget();
    initLedger();
    $("judgeBtn").addEventListener("click", judge);
    $("cardBtn").addEventListener("click", saveCard);
    $("copyLinkBtn").addEventListener("click", function () {
      copyText(buildText("group")).then(function (ok) {
        toast(ok ? "공유 문구를 복사했어요. 단톡방에 붙여넣으세요 🔗" : "복사가 막혔어요. 주소창의 링크를 복사해 주세요.");
      });
    });
    $("kakaoBtn").addEventListener("click", function () {
      copyText(buildText("kakao")).then(function (ok) { toast(ok ? "카톡용 문구를 복사했어요 💬" : "복사가 막혔어요."); });
    });
    $("threadBtn").addEventListener("click", function () {
      copyText(buildText("thread")).then(function (ok) { toast(ok ? "스레드 문구를 복사했어요 🧵" : "복사가 막혔어요."); });
    });
    $("shareBtn").addEventListener("click", function () {
      if (!last) return;
      var data = { title: "선물 금액 판정소", text: buildText("group"), url: shareUrl() };
      if (navigator.canShare && navigator.canShare({ url: shareUrl() })) {
        navigator.share(data).catch(function () {});
      } else {
        copyText(buildText("group") + "\n" + shareUrl());
        toast("공유 문구를 복사했어요.");
      }
    });
    $("againBtn").addEventListener("click", function () {
      $("formArea").scrollIntoView({ behavior: "smooth", block: "start" });
    });

    var info = decodeScenario();
    if (info) showBanner(info);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
