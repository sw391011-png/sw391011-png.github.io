/* MEDCHECK / 약체크 — UI 통합(4사 산출물 조립: 데이터=ChatGPT, 엔진=ChatGPT, 번역=Claude, 메타·카피=Gemini, 디자인=Muse) */
(function () {
  "use strict";

  var DB = window.MEDCHECK_DB || { items: [], ingredients: {}, conflicts: [], foodRules: [], synergies: [], slotDefs: [] };
  var I18N = window.MEDCHECK_I18N || {};
  var ENG = window.MedEngine || null;

  var LANGS = ["ko", "en", "ja", "zh", "es", "fr", "de", "vi"];
  var CATS = ["all", "vitamin", "mineral", "omega", "probiotic", "otc", "herb", "rx", "custom"];
  var SLOT_KEYS = ["emptyAM", "morning", "lunch", "dinner", "bed"];
  var DEFAULT_TIMES = { emptyAM: "07:00", morning: "08:30", lunch: "13:00", dinner: "19:00", bed: "22:30" };

  /* v2 신규 문구(ko·en). 다른 언어는 en으로 대체 표시된다. */
  var EXTRA = {
    ko: {
      "app.sub": "내가 먹는 약, 성분이 겹치는지 확인하세요",
      "app.tagline": "겹치는 성분, 넘치는 상한, 놓치는 시간",
      "guide.s2t": "중복·상한 확인", "guide.s2d": "건수로 바로 보기",
      "guide.s3t": "약사에게 보여 주기", "guide.s3d": "한 장 요약 인쇄",
      "guide.note": "회원가입 없이 기기 안에만 저장 · 복약 판단은 약사·의사와 상담",
      "tray.cta": "확인하기",
      "warn.none": "알려진 상호작용 없음",
      "warn.synergy": "함께 챙기는 조합",
      "warn.srcnote": "각 항목의 근거 출처와 검토일은 항목 안에 표시됩니다. 항목이 없어도 안전을 뜻하지 않습니다.",
      "counts.need": "확인 필요", "counts.gap": "간격 조절", "counts.over": "1일 상한 초과",
      "counts.dup": "중복 성분", "counts.rx": "약사 확인 권장", "counts.food": "음식·습관 참고",
      "counts.syn": "함께 챙기는 조합", "counts.unit": "건",
      "counts.none": "공개 데이터에서 확인된 중복·상호작용 항목이 없어요",
      "counts.note": "안전도 점수는 매기지 않습니다. 아래 항목과 근거를 직접 확인하세요. 항목이 없다는 것이 안전을 보장하지는 않아요.",
      "counts.empty": "약을 2개 이상 선택하면 겹치는 성분을 확인해 드려요",
      "src.reviewed": "검토일",
      "total.title": "성분별 1일 합계",
      "total.sub": "제품을 선택한 뒤 1회 복용량(정·캡슐 수)과 하루 횟수를 넣으면 합계와 1일 상한을 비교합니다. 값은 이 기기에만 저장돼요.",
      "total.note": "상한(UL)은 성인 기준 참고값이고, 표시되지 않은 성분은 상한이 설정되지 않은 성분이에요. 상한 이하라도 개인 상태에 따라 위험이 있을 수 있습니다.",
      "total.col.item": "제품", "total.col.dose": "1회", "total.col.freq": "하루",
      "total.col.ing": "성분", "total.col.sum": "1일 합계", "total.col.ul": "성인 상한",
      "total.over": "초과", "total.unknown": "함량 미확인", "total.est": "예시 함량",
      "rx.title": "처방약은 따로 확인하세요",
      "rx.sub": "처방약은 용량·시간이 처방에 따라 정해집니다. 이 앱의 시간표는 참고용 초안이며, 처방을 바꾸는 근거가 될 수 없어요.",
      "rx.note": "복용 중단·용량 변경은 반드시 처방한 의사와 상의하세요.",
      "streak.title": "연속 복용",
      "streak.days": "{n}일 연속으로 모두 챙겼어요",
      "streak.none": "오늘 체크를 마치면 연속 기록이 시작돼요",
      "streak.break": "어제는 다 못 챙겼어요. 오늘부터 다시 세요.",
      "streak.missed": "놓친 복용은 다음 시간에 두 배로 먹지 마세요. 한 번 건너뛰었다면 정해진 다음 시간에 평소 용량만 복용하고, 처방약이라면 약사·의사에게 알리세요.",
      "refill.title": "재구매 알림",
      "refill.sub": "남은 개수를 넣으면 하루 복용량으로 계산해 언제 떨어지는지 알려드려요.",
      "refill.remain": "남은 개수", "refill.perday": "하루 {n}정 소모",
      "refill.dday": "{n}일 뒤 떨어져요", "refill.today": "오늘 떨어져요",
      "refill.soon": "곧 떨어져요", "refill.ok": "{n}일 남았어요",
      "refill.none": "남은 개수를 넣어 두면 미리 알려드려요.",
      "sum.title": "약사·의사에게 보여 주세요",
      "sum.sub": "지금 목록을 한 장으로 정리합니다. 인쇄하거나 PDF로 저장해 약국·병원에 가져가세요.",
      "sum.print": "인쇄 · PDF 저장", "sum.copy": "텍스트 복사", "sum.copied": "복사했어요",
      "sum.head": "복약 확인 요청서",
      "sum.perdose": "제품 1회분(예시)",
      "sum.who": "작성자", "sum.date": "작성일",
      "sum.items": "복용 중인 약·영양제",
      "sum.totals": "성분 1일 합계(입력값 기준)",
      "sum.checks": "확인이 필요한 항목",
      "sum.questions": "약사·의사에게 물어볼 것",
      "sum.q1": "이 조합에서 복용 시간이나 간격을 조정해야 하나요?",
      "sum.q2": "1일 합계가 상한을 넘는 성분이 있나요? 제품을 바꾸거나 줄여야 하나요?",
      "sum.q3": "복용 중인 처방약과 겹치거나 흡수를 방해하는 성분이 있나요?",
      "sum.q4": "임신·수유 중이거나 신장·간 기능을 고려해야 하나요?",
      "sum.empty": "선택한 약이 없습니다.",
      "sum.foot": "이 문서는 약체크(MEDCHECK)로 정리한 참고 자료입니다. 진단·처방을 대신하지 않습니다.",
      "share.hook": "우리 부모님 약도 한 번 확인해 보세요",
      "share.send": "공유하기",
      "paste.title": "약봉투·제품 라벨 문구 붙여넣기",
      "paste.sub": "약봉투나 제품 라벨에 적힌 이름·성분을 붙여넣으면 아는 제품을 찾아 선택해 드립니다. 사진 인식(OCR)은 아직 지원하지 않아요.",
      "paste.ph": "예: 종합비타민 1정, 마그네슘 200mg, 타이레놀 500mg",
      "paste.cta": "붙여넣은 문구에서 찾기", "paste.clear": "지우기",
      "paste.found": "{n}개 제품을 찾아 선택했어요: {names}",
      "paste.none": "아는 제품을 찾지 못했어요. '직접 추가'로 등록하거나 제품명을 짧게 적어 보세요.",
      "about.title": "소개 · 데이터 출처 · 한계",
      "about.who.t": "만든 사람",
      "about.who.d": "하상욱(@sw391011-png)이 개인적으로 만들어 무료로 운영합니다. 의료기관이나 제약사가 만든 서비스가 아닙니다.",
      "about.src.t": "데이터 출처",
      "about.src.d": "식약처 건강기능식품 기준·의약품안전나라(DUR) 공개 정보, 미국 NIH Office of Dietary Supplements 자료, 제품 표시사항을 참고해 정리했습니다. 성분별 상한은 성인 기준입니다.",
      "about.upd.t": "갱신 주기",
      "about.upd.d": "최종 검토일 {date} · 다음 검토 예정 {next}. 분기마다 공개 자료를 다시 확인합니다.",
      "about.limit.t": "한계",
      "about.limit.d": "제품별 실제 함량, 개인의 질환·신장·간 기능, 복용 중인 처방약 전체를 반영하지 못합니다. 임신·수유 중이거나 처방약을 복용한다면 반드시 약사·의사와 상담하세요. 이 앱은 진단·처방을 대신하지 않습니다.",
      "about.guide": "조합·성분별 복용 가이드 모아 보기",
      "fam.label": "가족", "fam.me": "나", "fam.add": "＋ 가족 추가",
      "fam.addPrompt": "누구의 복용 목록인가요? (예: 엄마)",
      "fam.added": "{name} 프로필을 만들었어요",
      "fam.switched": "{name} 프로필로 바꿨어요"
    },
    en: {
      "app.sub": "Check whether your medicines share ingredients",
      "app.tagline": "Overlapping ingredients, upper limits, timing",
      "guide.s2t": "Check overlap", "guide.s2d": "as a count",
      "guide.s3t": "Show a pharmacist", "guide.s3d": "one-page summary",
      "guide.note": "No sign-up, stored on this device only · Ask a pharmacist for decisions",
      "tray.cta": "Check",
      "warn.none": "No known interaction",
      "warn.synergy": "Routine pairing",
      "warn.srcnote": "Each item shows its source and review date. No item does not mean safe.",
      "counts.need": "Needs a check", "counts.gap": "Timing gap", "counts.over": "Above daily limit",
      "counts.dup": "Duplicate ingredient", "counts.rx": "Ask a pharmacist", "counts.food": "Food/habit note",
      "counts.syn": "Routine pairing", "counts.unit": "",
      "counts.none": "No overlap or interaction found in the public data",
      "counts.note": "There is no safety score. Read the items and their sources below. No item does not guarantee safety.",
      "counts.empty": "Select two or more items to check overlapping ingredients",
      "src.reviewed": "reviewed",
      "total.title": "Daily total by ingredient",
      "total.sub": "Enter units per dose and times per day to compare the daily total with the adult upper limit. Stored on this device only.",
      "total.note": "Upper limits are adult reference values. Ingredients without a shown limit have no established UL. Values below the limit can still carry risk.",
      "total.col.item": "Product", "total.col.dose": "Per dose", "total.col.freq": "Per day",
      "total.col.ing": "Ingredient", "total.col.sum": "Daily total", "total.col.ul": "Adult limit",
      "total.over": "over", "total.unknown": "amount unknown", "total.est": "example amount",
      "rx.title": "Prescription medicines need a separate check",
      "rx.sub": "Dose and timing of prescription medicines follow the prescription. The schedule here is a reference draft.",
      "rx.note": "Do not stop or change a prescription without talking to the prescriber.",
      "streak.title": "Streak",
      "streak.days": "{n} days in a row fully checked",
      "streak.none": "Finish today's check to start a streak",
      "streak.break": "Yesterday was incomplete. Start again today.",
      "streak.missed": "Do not double the next dose after a missed one. Take the usual amount at the next scheduled time, and tell a pharmacist if it was a prescription medicine.",
      "refill.title": "Refill reminder",
      "refill.sub": "Enter the remaining count to see when it runs out.",
      "refill.remain": "Remaining", "refill.perday": "{n} per day",
      "refill.dday": "Runs out in {n} days", "refill.today": "Runs out today",
      "refill.soon": "Running low", "refill.ok": "{n} days left",
      "refill.none": "Enter a remaining count to get a reminder.",
      "sum.title": "Show this to a pharmacist or doctor",
      "sum.sub": "One page with your current list. Print or save as PDF and take it to the pharmacy.",
      "sum.print": "Print / save PDF", "sum.copy": "Copy text", "sum.copied": "Copied",
      "sum.head": "Medication review request",
      "sum.perdose": "Per dose (example)",
      "sum.who": "Prepared by", "sum.date": "Date",
      "sum.items": "Medicines and supplements",
      "sum.totals": "Daily total by ingredient (as entered)",
      "sum.checks": "Items that need a check",
      "sum.questions": "Questions for the pharmacist",
      "sum.q1": "Should the timing or spacing change for this combination?",
      "sum.q2": "Is any daily total above the limit? Should a product be changed or reduced?",
      "sum.q3": "Does anything overlap or interfere with my prescription medicines?",
      "sum.q4": "Should pregnancy, breastfeeding, kidney or liver function change this?",
      "sum.empty": "No item selected.",
      "sum.foot": "Prepared with MEDCHECK for reference only. It does not replace diagnosis or prescription.",
      "share.hook": "Check your parents' medicines too",
      "share.send": "Share",
      "paste.title": "Paste a label or medicine bag text",
      "paste.sub": "Paste product or ingredient names and MEDCHECK will select what it recognises. Photo OCR is not supported yet.",
      "paste.ph": "e.g. multivitamin 1 tablet, magnesium 200mg, acetaminophen 500mg",
      "paste.cta": "Find in pasted text", "paste.clear": "Clear",
      "paste.found": "Selected {n} products: {names}",
      "paste.none": "No known product found. Add it with 'Add manually' or shorten the name.",
      "about.title": "About · sources · limits",
      "about.who.t": "Who made this",
      "about.who.d": "Built and run for free by an individual (하상욱, @sw391011-png). It is not a hospital or pharmaceutical service.",
      "about.src.t": "Sources",
      "about.src.d": "MFDS health functional food standards, MFDS drug safety (DUR) public information, NIH Office of Dietary Supplements fact sheets and product labels. Limits are adult reference values.",
      "about.upd.t": "Review cycle",
      "about.upd.d": "Last reviewed {date}, next review {next}. Public sources are re-checked every quarter.",
      "about.limit.t": "Limits",
      "about.limit.d": "It cannot reflect each product's real amounts, your conditions, kidney or liver function, or all your prescriptions. Ask a pharmacist or doctor. This app does not diagnose or prescribe.",
      "about.guide": "Browse combo and ingredient guides",
      "fam.label": "Family", "fam.me": "Me", "fam.add": "＋ Add family",
      "fam.addPrompt": "Whose list is this? (e.g. Mom)",
      "fam.added": "Created a profile for {name}",
      "fam.switched": "Switched to {name}"
    }
  };

  /* 웹 푸시 — 랭킹킹과 같은 Supabase·VAPID 공개키를 쓴다. 개인키는 저장소에 없다(발송은 GitHub Actions). */
  var VAPID_PUBLIC = "BIlMIsYhidvdvKsOifRRdZHU-nYyg6dhDDFypev13SxOeqogMPWwFvPXHvMTseKVaNpcb11pMnKB31k7fnafwI0";
  var SB_URL = "https://tzhbjhojehlomjwqyufi.supabase.co";
  var SB_PUB_KEY = "sb_publishable_pirg3EnA1JhTNSN9CVRE7g_MhNz2Niu";
  var PUSH_SYNC_MS = 30 * 60 * 1000;
  var ALARM_GRACE_SEC = 900;   // 시간이 지난 뒤 앱을 열었을 때도 15분 안이면 한 번 울린다

  var state = {
    lang: "ko",
    cat: "all",
    q: "",
    sel: {},                 // itemId -> {amt, freq, food}
    custom: [],              // 사용자 직접 추가
    times: Object.assign({}, DEFAULT_TIMES),
    alarmMin: 0,
    hideNames: false,
    plan: null,
    done: {},                // "YYYY-MM-DD|slotId" -> 1
    notified: {},
    fired: {},               // "YYYY-MM-DD|slotId" -> 시각(복용 알람 1회 보장)
    calSig: "",
    hintDyn: false,
    refill: {},              // itemId -> 남은 개수
    history: {},             // "YYYY-M-D" -> {total:n, done:m}
    profiles: null,          // 가족 프로필
    famId: "me", famName: "나",
    who: { age: "adult", sex: "m", preg: false, lact: false },
    push: { sub: null, reg: null, syncTimer: null, busy: false }
  };

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function el(tag, cls, html) { var d = document.createElement(tag); if (cls) d.className = cls; if (html != null) d.innerHTML = html; return d; }
  function store(k, v) { try { if (v === undefined) return localStorage.getItem("medcheck_" + k); localStorage.setItem("medcheck_" + k, v); } catch (e) { return null; } }
  function storeJSON(k, v) { try { if (v === undefined) return JSON.parse(localStorage.getItem("medcheck_" + k) || "null"); localStorage.setItem("medcheck_" + k, JSON.stringify(v)); } catch (e) { return null; } }

  /* ══ 가족 프로필 (기기 안에만 저장) ══════════════════════════ */
  function blankWho() { return { age: "adult", sex: "m", preg: false, lact: false }; }
  function normWho(w) {
    var o = blankWho();
    if (w && typeof w === "object") {
      if (["child", "teen", "adult", "senior"].indexOf(w.age) !== -1) o.age = w.age;
      if (w.sex === "f" || w.sex === "m") o.sex = w.sex;
      o.preg = !!w.preg; o.lact = !!w.lact;
    }
    return o;
  }
  function blankProfile(name) {
    return { name: name, who: blankWho(), sel: {}, custom: [], times: Object.assign({}, DEFAULT_TIMES), done: {}, fired: {}, refill: {}, history: {} };
  }
  function applyProfile(id) {
    var p = state.profiles;
    if (!p.list[id]) id = Object.keys(p.list)[0];
    p.active = id;
    var pr = p.list[id];
    state.famId = id; state.famName = pr.name;
    state.who = normWho(pr.who);
    state.sel = pr.sel || (pr.sel = {});
    state.custom = pr.custom || (pr.custom = []);
    state.times = Object.assign({}, DEFAULT_TIMES, pr.times || {});
    state.done = pr.done || (pr.done = {});
    state.fired = pr.fired || (pr.fired = {});
    state.refill = pr.refill || (pr.refill = {});
    state.history = pr.history || (pr.history = {});
    if (window.MedcheckMigrate) window.MedcheckMigrate.setActiveProfile(id);
  }
  function normalizeSel() {
    Object.keys(state.sel || {}).forEach(function (id) {
      var s = state.sel[id];
      if (!s || typeof s !== "object") { state.sel[id] = { amt: 1, freq: 1, food: null }; return; }
      if (!(typeof s.amt === "number" && s.amt > 0)) s.amt = 1;
      if (!(typeof s.freq === "number" && s.freq >= 1)) s.freq = 1;
    });
  }
  function loadProfiles() {
    var p = storeJSON("profiles");
    if (!p || !p.list || !Object.keys(p.list).length) {
      p = { active: "me", list: { me: blankProfile("나") } };
      var ls = storeJSON("sel"), lt = storeJSON("times"), ld = storeJSON("done"), lc = storeJSON("custom");
      if (ls) p.list.me.sel = ls;
      if (lt) p.list.me.times = Object.assign({}, DEFAULT_TIMES, lt);
      if (ld) p.list.me.done = ld;
      if (lc) p.list.me.custom = lc || [];
    }
    state.profiles = p;
    applyProfile(p.active || "me");
  }
  function saveProfiles() {
    var pr = state.profiles.list[state.famId];
    pr.sel = state.sel; pr.custom = state.custom; pr.times = state.times;
    pr.done = state.done; pr.refill = state.refill; pr.history = state.history;
    pr.fired = state.fired; pr.name = state.famName;
    pr.who = normWho(state.who);
    storeJSON("profiles", state.profiles);
  }
  function renderFam() {
    var host = $("#famSelect"); if (!host) return;
    host.innerHTML = "";
    Object.keys(state.profiles.list).forEach(function (id) {
      var o = document.createElement("option");
      o.value = id; o.textContent = state.profiles.list[id].name + (id === state.famId ? "" : "");
      host.appendChild(o);
    });
    var add = document.createElement("option"); add.value = "__add"; add.textContent = t("fam.add");
    host.appendChild(add);
    host.value = state.famId;
    host.setAttribute("aria-label", t("fam.label"));
    renderWho();
  }

  /* ══ 나이·성별·임신·수유 기준 ══════════════════════════════ */
  var AGE_LABEL = { child: "어린이(만 1~8세)", teen: "청소년(만 9~18세)", adult: "성인(만 19~64세)", senior: "어르신(만 65세 이상)" };
  function whoLines() {
    var w = normWho(state.who);
    var en = state.lang !== "ko";
    var out = [];
    if (en) {
      out.push("Reference: " + w.age + " / " + (w.sex === "f" ? "female" : "male") + (w.preg ? " / pregnant" : "") + (w.lact ? " / breastfeeding" : ""));
      out.push("Upper limits (UL) in the table are adult reference values. For children, pregnant or breastfeeding people, ask a pharmacist or doctor before supplementing.");
      return out;
    }
    if (w.age === "child") out.push("어린이(만 1~8세): 표의 상한(UL)은 성인 기준 참고값이라 그대로 적용되지 않아요. 제품 허가사항·체중 기준 용량을 약사·의사와 확인하세요.");
    else if (w.age === "teen") out.push("청소년(만 9~18세): 비타민A·아연·셀레늄 등 일부 영양소 상한이 성인보다 낮아요. 표의 성인 상한을 그대로 보지 말고 약사와 확인하세요.");
    else if (w.age === "senior") out.push("어르신(만 65세 이상): 비타민D(하루 800IU 목표)·칼슘·비타민B12를 챙기기 쉽고, 여러 약을 드신다면 중복·상호작용을 꼭 확인하세요.");
    else out.push("성인(만 19~64세): 표의 상한은 성인 1일 상한 참고값이에요.");
    if (w.sex === "f") out.push("여성: 철분 권장량(성인 여성 14mg)이 남성(10mg)보다 높아요. 철분 보충은 결핍이 있을 때 상담 후 드세요.");
    if (w.preg) out.push("⚠️ 임신 중: 고용량 비타민A(레티놀) 보충은 기형 위험으로 피하고(성인 상한 3,000µg RAE 이하), 엽산 400~800µg을 챙기세요. 모든 보충제는 산부인과·약사와 확인하세요.");
    if (w.lact) out.push("수유 중: 철분·칼슘·비타민D·요오드 요구량이 늘어요. 카페인은 하루 300mg 이하로 줄이고, 약은 수유부 안전성을 약사와 확인하세요.");
    return out;
  }
  function renderWho() {
    var w = normWho(state.who);
    var nm = $("#whoName"); if (nm && document.activeElement !== nm) nm.value = state.famName === "나" ? "" : state.famName;
    var ag = $("#whoAge"); if (ag) ag.value = w.age;
    var sx = $("#whoSex"); if (sx) sx.value = w.sex;
    var pg = $("#whoPreg"); if (pg) pg.setAttribute("aria-pressed", w.preg ? "true" : "false");
    var lc = $("#whoLact"); if (lc) lc.setAttribute("aria-pressed", w.lact ? "true" : "false");
    var nt = $("#whoNote"); if (nt) nt.innerHTML = whoLines().map(function (s) { return "· " + esc(s); }).join("<br>");
    renderWhoResult(state.plan);
  }
  function whoWarnItems(plan) {
    var w = normWho(state.who);
    var out = [];
    if (state.lang !== "ko") return out;
    var totals = (plan && plan.totals) || [];
    function tot(id) { var r = totals.filter(function (x) { return x.id === id; })[0]; return r ? r.sum : 0; }
    if (w.preg && tot("va") >= 3000) out.push({ crit: true, text: "임신 중 비타민A가 성인 상한(3,000µg RAE) 이상이에요. 레티놀 보충제는 피하고 산부인과·약사와 상담하세요." });
    else if (w.preg && tot("va") > 0) out.push({ crit: false, text: "임신 중에는 비타민A(레티놀)를 고용량으로 먹지 말고, 엽산 400~800µg·철분을 챙기세요." });
    if (w.age === "child") out.push({ crit: true, text: "어린이에게는 표의 성인 상한을 적용할 수 없어요. 제품 허가사항·체중 기준 용량을 약사·의사와 확인하세요." });
    else if (w.age === "teen") out.push({ crit: false, text: "청소년은 성인보다 낮은 영양소 상한이 있어요. 제품 허가사항의 연령별 용량을 확인하세요." });
    if (w.sex === "f" && tot("iron") > 0) out.push({ crit: false, text: "여성 철분 보충: 결핍 진단 없이 오래 먹지 말고, 위장 불편·변비가 있으면 약사와 상담하세요." });
    if (w.age === "senior" && tot("vd") > 0 && tot("vd") < 800) out.push({ crit: false, text: "어르신 비타민D: 목표 800IU에 비해 현재 합계가 적어요. 의료진과 상의해 보충량을 정하세요." });
    if (w.lact && tot("caffeine") > 0) out.push({ crit: false, text: "수유 중에는 카페인을 하루 300mg 이하로 줄이세요." });
    return out;
  }
  function renderWhoResult(plan) {
    var box = $("#whoResult");
    if (!box) return;
    var w = normWho(state.who);
    var title = $("#whoResultTitle"), body = $("#whoResultBody"), wl = $("#whoWarnList");
    if (title) title.textContent = "👤 " + state.famName + " 기준 — " + AGE_LABEL[w.age] + " · " + (w.sex === "f" ? "여성" : "남성") + (w.preg ? " · 임신 중" : "") + (w.lact ? " · 수유 중" : "");
    if (body) body.innerHTML = whoLines().map(function (s) { return "<p>· " + esc(s) + "</p>"; }).join("");
    if (wl) wl.innerHTML = whoWarnItems(plan).map(function (x) { return '<li class="' + (x.crit ? "crit" : "") + '">⚠️ ' + esc(x.text) + "</li>"; }).join("");
  }
  function bindWho() {
    var nm = $("#whoName"), ag = $("#whoAge"), sx = $("#whoSex"), pg = $("#whoPreg"), lc = $("#whoLact");
    function refresh() {
      saveProfiles();
      renderFam();
      if (state.plan) compute(true);
    }
    if (nm) nm.addEventListener("input", function () {
      var v = (nm.value || "").trim().slice(0, 12);
      state.famName = v || "나";
      saveProfiles();
      renderFam();
      renderWhoResult(state.plan);
    });
    if (ag) ag.addEventListener("change", function () { state.who = Object.assign(normWho(state.who), { age: ag.value }); refresh(); });
    if (sx) sx.addEventListener("change", function () { state.who = Object.assign(normWho(state.who), { sex: sx.value }); refresh(); });
    if (pg) pg.addEventListener("click", function () { state.who = Object.assign(normWho(state.who), { preg: !normWho(state.who).preg }); refresh(); });
    if (lc) lc.addEventListener("click", function () { state.who = Object.assign(normWho(state.who), { lact: !normWho(state.who).lact }); refresh(); });
  }

  /* ── i18n ── */
  function t(key, vars) {
    var pack = (EXTRA[state.lang] || {})[key];
    var s = pack;
    if (s == null) s = ((I18N[state.lang] || {})[key]);
    if (s == null) s = ((EXTRA.en || {})[key]);
    if (s == null) s = (I18N.ko && I18N.ko[key]) || key;
    if (vars) Object.keys(vars).forEach(function (k) { s = s.split("{" + k + "}").join(vars[k]); });
    return s;
  }
  function tr(obj) { if (!obj) return ""; return obj[state.lang] || obj.ko || obj.en || ""; }
  function applyI18n() {
    document.documentElement.lang = state.lang;
    $$("[data-i18n]").forEach(function (n) { n.textContent = t(n.getAttribute("data-i18n")); });
    $$("[data-i18n-ph]").forEach(function (n) { n.setAttribute("placeholder", t(n.getAttribute("data-i18n-ph"))); });
    $$("[data-i18n-title]").forEach(function (n) { n.setAttribute("title", t(n.getAttribute("data-i18n-title"))); });
    $$("[data-i18n-aria]").forEach(function (n) { n.setAttribute("aria-label", t(n.getAttribute("data-i18n-aria"))); });
  }

  /* ── theme / big text ── */
  function applyTheme(dark) {
    document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
    $("#themeBtn").setAttribute("aria-pressed", dark ? "true" : "false");
    $("#themeBtn").textContent = dark ? "☀️" : "🌙";
  }
  function initTheme() {
    var saved = store("theme");
    var dark = saved ? saved === "dark" : window.matchMedia("(prefers-color-scheme: dark)").matches;
    applyTheme(dark);
    $("#themeBtn").addEventListener("click", function () {
      var next = document.documentElement.getAttribute("data-theme") !== "dark";
      applyTheme(next); store("theme", next ? "dark" : "light");
    });
    var big = store("big") === "1";
    document.body.classList.toggle("bigtext", big);
    $("#bigBtn").setAttribute("aria-pressed", big ? "true" : "false");
    $("#bigBtn").addEventListener("click", function () {
      var on = !document.body.classList.contains("bigtext");
      document.body.classList.toggle("bigtext", on);
      $("#bigBtn").setAttribute("aria-pressed", on ? "true" : "false");
      store("big", on ? "1" : "0");
    });
  }

  /* ── data helpers ── */
  function allItems() { return (DB.items || []).concat(state.custom); }
  function itemById(id) { return allItems().filter(function (i) { return i.id === id; })[0] || null; }
  function ingName(id) { var g = (DB.ingredients || {})[id]; return g ? tr(g.name) : id; }
  function itemIngredientText(it) {
    return (it.ingredients || []).map(function (x) { return ingName(x.id); }).slice(0, 3).join(" · ");
  }
  function catOf(it) {
    var id = it.id;
    if (it.custom) return "custom";
    if (id === "omega3") return "omega";
    if (id === "probiotic") return "probiotic";
    if (["redginseng", "milkthistle", "propolis", "lutein", "ginsenoside"].indexOf(id) >= 0) return "herb";
    return it.cat === "supplement" ? "mineral" : (it.cat || "otc");
  }
  function matchCat(it) {
    if (state.cat === "all") return true;
    var c = catOf(it);
    if (state.cat === "omega") return c === "omega";
    return c === state.cat;
  }
  function matchQ(it) {
    if (!state.q) return true;
    if (it.custom) { return (it.name || "").toLowerCase().indexOf(state.q) >= 0; }
    var hay = [it.name.ko, it.name.en].join(" ");
    (it.ingredients || []).forEach(function (x) { hay += " " + ingName(x.id) + " " + (x.id || ""); });
    return hay.toLowerCase().indexOf(state.q) >= 0;
  }

  /* ── picker render ── */
  function renderCats() {
    var host = $("#cats"); host.innerHTML = "";
    CATS.forEach(function (c) {
      var b = el("button", "cat-tab");
      b.type = "button"; b.setAttribute("role", "tab");
      b.setAttribute("aria-selected", state.cat === c ? "true" : "false");
      b.textContent = t("cat." + c);
      b.addEventListener("click", function () { state.cat = c; renderCats(); renderChips(); });
      host.appendChild(b);
    });
  }

  function renderChips() {
    var host = $("#chips"); host.innerHTML = "";
    var list = allItems().filter(function (it) { return matchCat(it) && matchQ(it); });
    if (state.cat === "custom" && !state.q) {
      var add = el("button", "chip");
      add.type = "button";
      add.innerHTML = '<span class="ic">＋</span><span class="tx"><b>' + t("add.title") + "</b><span>&nbsp;</span></span>";
      add.addEventListener("click", openSheet);
      host.appendChild(add);
    }
    list.forEach(function (it) {
      var on = !!state.sel[it.id];
      var b = el("button", "chip");
      b.type = "button";
      b.setAttribute("aria-pressed", on ? "true" : "false");
      b.dataset.id = it.id;
      var title = it.custom ? it.name : tr(it.name);
      b.innerHTML = '<span class="ic">' + (it.icon || "💊") + '</span><span class="tx"><b>' + esc(title) + "</b><span>" + esc(itemIngredientText(it) || (it.dose ? tr(it.dose) : "")) + '</span></span><span class="tick">✓</span>';
      b.addEventListener("click", function () { toggle(it.id); });
      host.appendChild(b);
    });
    $("#noResult").classList.toggle("hidden", list.length > 0 || state.cat === "custom");
    if (!list.length) $("#noResult").textContent = state.q ? t("search") + " · " + state.q : "—";
    $("#rxNotice").classList.toggle("hidden", !Object.keys(state.sel).some(function (id) { var it = itemById(id); return it && catOf(it) === "rx"; }));
  }

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]; }); }

  function toggle(id) {
    if (state.sel[id]) delete state.sel[id]; else state.sel[id] = { amt: 1, freq: 1, food: null };
    saveProfiles();
    syncUrl();
    renderChips(); renderTray();
    if (Object.keys(state.sel).length) compute(true);
    else { state.plan = null; syncAdherenceSchedule(null); $("#results").classList.add("hidden"); }
  }

  function renderTray() {
    var ids = Object.keys(state.sel);
    $("#trayCount").textContent = t("tray.count", { n: ids.length });
    var host = $("#trayMinis"); host.innerHTML = "";
    ids.slice(0, 6).forEach(function (id) {
      var it = itemById(id); if (!it) return;
      var s = el("span", "mini", esc(it.custom ? it.name : tr(it.name)));
      host.appendChild(s);
    });
    if (ids.length > 6) host.appendChild(el("span", "mini", "+" + (ids.length - 6)));
    $("#trayGo").disabled = ids.length === 0;
  }

  /* ── custom add sheet ── */
  var sheetCtx = { freq: 1, food: "after" };
  function openSheet() {
    $("#sheetBg").classList.remove("hidden");
    $("#sName").value = ""; $("#sDose").value = "";
    var sel = $("#sIng"); sel.innerHTML = '<option value="">—</option>';
    Object.keys(DB.ingredients || {}).forEach(function (k) {
      var o = document.createElement("option"); o.value = k; o.textContent = ingName(k); sel.appendChild(o);
    });
    sheetCtx = { freq: 1, food: "after" };
    syncSeg("#sFreq", "1"); syncSeg("#sFood", "after");
    setTimeout(function () { $("#sName").focus(); }, 30);
  }
  function closeSheet() { $("#sheetBg").classList.add("hidden"); }
  function syncSeg(sel, v) { $$(sel + " button").forEach(function (b) { b.setAttribute("aria-pressed", b.dataset.v === String(v) ? "true" : "false"); }); }

  /* ── compute ── */
  function selectionArray() {
    return Object.keys(state.sel).map(function (id) {
      var it = itemById(id), s = state.sel[id] || {};
      return { id: id, amt: s.amt, freq: s.freq || 1, food: s.food || null, item: it };
    }).filter(function (x) { return !!x.item; });
  }

  function compute(silent) {
    var sel = selectionArray();
    if (!sel.length) { state.plan = null; syncAdherenceSchedule(null); $("#results").classList.add("hidden"); return; }
    var plan;
    if (ENG && typeof ENG.analyze === "function") {
      plan = ENG.analyze({ db: DB, selection: sel, times: state.times, now: new Date() });
    } else {
      plan = { warnings: [], schedule: {}, moves: [], counts: {}, totals: [] };
    }
    state.plan = plan;
    $("#results").classList.remove("hidden");
    renderCounts(plan);
    renderWarnings(plan);
    renderWhoResult(plan);
    renderTotals(plan);
    renderRx(plan);
    renderSchedule(plan);
    renderChecks(plan);
    renderStreak();
    renderRefill();
    renderSummary();
    renderCalendar();
    renderAlarmCard();
    pushScheduleSync();
    tick();
    if (!silent) $("#results").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  /* ── 건수 기반 결과(YMYL) — 점수를 매기지 않는다 ── */
  function renderCounts(plan) {
    var c = plan.counts || {};
    var host = $("#countRow"); if (!host) return;
    host.innerHTML = "";
    function chip(cls, label, n) {
      if (!n) return;
      var s = el("span", "count-chip " + cls);
      s.innerHTML = esc(label) + ' <b class="num">' + n + "</b>" +
        (t("counts.unit") ? " " + esc(t("counts.unit")) : "");
      host.appendChild(s);
    }
    chip("need", t("counts.need"), c.need);
    chip("gap", t("counts.gap"), c.gap);
    chip("over", t("counts.over"), c.over);
    chip("dup", t("counts.dup"), c.duplicate);
    chip("rx", t("counts.rx"), c.rx);
    if (!host.children.length) host.appendChild(el("span", "count-none", "✓ " + esc(t("counts.none"))));
    $("#countNote").textContent = Object.keys(state.sel).length < 2 ? t("counts.empty") : t("counts.note");
    $("#warnHint").textContent = "";

    var bhost = $("#gaugeBadges"); bhost.innerHTML = "";
    if (c.food) bhost.appendChild(badge("muted", "·", t("counts.food") + " " + c.food));
    if (c.synergy) bhost.appendChild(badge("synergy", "＋", t("counts.syn") + " " + c.synergy));
    if (c.unknown) bhost.appendChild(badge("caution", "?", t("warn.doseUnknown") + " " + c.unknown));
  }
  function badge(cls, icon, text) { return el("span", "badge " + cls, icon + " " + esc(text)); }

  /* 근거 출처(성분 → NIH ODS·식약처) */
  function evidenceFor(ids) {
    var E = window.MEDCHECK_EVIDENCE || null;
    var out = [], seen = {};
    if (!E) return out;
    (ids || []).forEach(function (id) {
      (E.ingredient[id] || []).forEach(function (r) {
        if (seen[r.url]) return;
        seen[r.url] = 1; out.push(r);
      });
    });
    return out;
  }
  function sourceLine(ids) {
    var E = window.MEDCHECK_EVIDENCE || {};
    var list = evidenceFor(ids);
    var html = "";
    if (list.length) {
      html = "📚 " + list.slice(0, 3).map(function (r) {
        var lbl = (state.lang !== "ko" && r.labelEn) ? r.labelEn : r.label;
        return '<a href="' + esc(r.url) + '" target="_blank" rel="noopener">' + esc(lbl) + "</a>";
      }).join(" · ");
    } else if (E.listUrl) {
      html = '📚 <a href="' + esc(E.listUrl) + '" target="_blank" rel="noopener">NIH ODS 영양소 자료</a>';
    }
    if (E.reviewedAt) html += ' · <span class="rv">' + esc(t("src.reviewed")) + " " + esc(E.reviewedAt) + "</span>";
    return html ? '<div class="wsrc">' + html + "</div>" : "";
  }

  function renderWarnings(plan) {
    var host = $("#warnList"); host.innerHTML = "";
    (plan.warnings || []).filter(function (w) { return w.kind !== "scheduleReview"; }).forEach(function (w) {
      var isRef = (w.kind === "food");
      var lvl = w.kind === "synergy" ? "syn" : isRef ? "ref" : "lv" + Math.min(3, Math.max(1, w.level || 1));
      var node = el("div", "witem " + lvl);
      var icon = w.kind === "synergy" ? "＋" : isRef ? "·" : "⚠";
      node.innerHTML = '<div class="wt">' + icon + " " + esc(tr(w.title)) + "</div>" +
        '<div class="wd">' + esc(tr(w.detail)) + "</div>" +
        (w.fix ? '<div class="fix">' + esc(tr(w.fix)) + "</div>" : "") +
        sourceLine(warningIds(w));
      host.appendChild(node);
    });
  }
  function warningIds(w) {
    var ids = [];
    if (w.a) ids.push(w.a);
    if (w.b) ids.push(w.b);
    if (w.ingredient) ids.push(w.ingredient);
    if (w.type && window.MEDCHECK_DB && (window.MEDCHECK_DB.ingredients || {})[w.type]) ids.push(w.type);
    if (w.itemId) {
      var it = itemById(w.itemId);
      if (it) (it.ingredients || []).forEach(function (g) { ids.push(g.id); });
    }
    return ids;
  }

  /* ── 성분별 1일 합계 + 함량 입력 ── */
  function fmtNum(n) {
    if (n == null || isNaN(n)) return "—";
    var r = Math.round(Number(n) * 100) / 100;
    return String(r).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  }
  function renderTotals(plan) {
    renderDoseInputs();
    var host = $("#totalBody"); if (!host) return;
    var list = (plan && plan.totals) || [];
    if (!list.length) { host.innerHTML = '<p class="hint">—</p>'; return; }
    var html = '<table class="tt"><thead><tr><th>' + esc(t("total.col.ing")) + "</th><th>" +
      esc(t("total.col.sum")) + "</th><th>" + esc(t("total.col.ul")) + "</th></tr></thead><tbody>";
    list.forEach(function (r) {
      var name = (r.name && (r.name[state.lang] || r.name.ko)) || r.id;
      var sum = r.sum + (r.unit ? " " + r.unit : "");
      var ul = r.ul ? fmtNum(r.ul) + (r.unit ? " " + r.unit : "") : "—";
      var bar = "";
      if (r.ul) {
        var p = Math.min(100, Math.round(r.sum / r.ul * 100));
        bar = '<div class="ulbar"><i class="' + (r.over ? "over" : "") + '" style="width:' + p + '%"></i></div>';
      }
      html += '<tr class="' + (r.over ? "over" : "") + '"><td>' + esc(name) +
        (r.over ? ' <span class="tag over">' + esc(t("total.over")) + "</span>" : "") +
        (r.unknown ? ' <span class="tag">' + esc(t("total.unknown")) + "</span>" : "") +
        "</td><td><span>" + esc(sum) + "</span>" + bar + "</td><td>" + esc(ul) + "</td></tr>";
    });
    html += "</tbody></table>";
    host.innerHTML = html;
  }
  function renderDoseInputs() {
    var host = $("#doseList"); if (!host) return;
    host.innerHTML = "";
    Object.keys(state.sel).forEach(function (id) {
      var it = itemById(id); if (!it) return;
      var s = state.sel[id] || (state.sel[id] = { amt: 1, freq: 1, food: null });
      var row = el("div", "dose-row");
      var name = el("span", "dn", (it.icon || "💊") + " " + esc(it.custom ? it.name : tr(it.name)) +
        (it.est ? ' <span class="tag">' + esc(t("total.est")) + "</span>" : ""));
      var amtWrap = el("label", "dose-f", '<span>' + esc(t("total.col.dose")) + "</span>");
      var amt = document.createElement("input");
      amt.type = "number"; amt.min = "0"; amt.step = "0.5"; amt.inputMode = "decimal";
      amt.value = (s.amt == null ? 1 : s.amt);
      amt.addEventListener("change", function () {
        s.amt = amt.value === "" ? null : Math.max(0, Number(amt.value));
        saveProfiles(); compute(true);
      });
      amtWrap.appendChild(amt);
      var fWrap = el("label", "dose-f", '<span>' + esc(t("total.col.freq")) + "</span>");
      var freq = document.createElement("input");
      freq.type = "number"; freq.min = "1"; freq.max = "6"; freq.step = "1"; freq.inputMode = "numeric";
      freq.value = s.freq || 1;
      freq.addEventListener("change", function () {
        s.freq = Math.max(1, Math.min(6, Math.round(Number(freq.value) || 1)));
        saveProfiles(); compute(true);
      });
      fWrap.appendChild(freq);
      row.appendChild(name); row.appendChild(amtWrap); row.appendChild(fWrap);
      host.appendChild(row);
    });
  }

  /* ── 처방약 구분 ── */
  function renderRx(plan) {
    var card = $("#rxCard"), host = $("#rxList");
    if (!card || !host) return;
    var rx = Object.keys(state.sel).map(itemById).filter(function (it) { return it && catOf(it) === "rx"; });
    card.classList.toggle("hidden", !rx.length);
    host.innerHTML = "";
    rx.forEach(function (it) {
      var s = state.sel[it.id] || {};
      var row = el("div", "rx-row");
      row.innerHTML = "℞ <b>" + esc(tr(it.name)) + "</b> <span>" + esc(tr(it.dose) || "") +
        " · " + esc(t("total.col.freq")) + " " + esc(s.freq || 1) + "</span>";
      host.appendChild(row);
    });
    if (rx.length) host.appendChild(el("p", "hint", esc(t("rx.note"))));
  }

  /* ── 연속 복용 스트릭 + 놓친 약 ── */
  function streakDays() {
    var h = state.history || {};
    function k(dt) { return dt.getFullYear() + "-" + (dt.getMonth() + 1) + "-" + dt.getDate(); }
    var cur = new Date(), n = 0;
    var today = h[k(cur)];
    if (!(today && today.total && today.done >= today.total)) cur.setDate(cur.getDate() - 1);
    while (n < 3650) {
      var rec = h[k(cur)];
      if (!rec || !rec.total || rec.done < rec.total) break;
      n++; cur.setDate(cur.getDate() - 1);
    }
    return n;
  }
  function renderStreak() {
    var host = $("#streakBox"); if (!host) return;
    var n = streakDays();
    var today = state.history[todayKey()] || {};
    var txt = n > 0 ? t("streak.days", { n: n }) : t("streak.none");
    host.innerHTML = '<span class="flame">' + (n > 0 ? "🔥" : "·") + "</span> <b>" + esc(t("streak.title")) + "</b> " + esc(txt);
    var miss = [];
    if ((state.plan && state.plan.schedule) || true) {
      SLOT_KEYS.forEach(function (k) {
        var ids = ((state.plan && state.plan.schedule) || {})[k] || [];
        if (!ids.length) return;
        var key = todayKey() + "|" + k;
        if (state.done[key]) return;
        if (timeToMin(state.times[k]) < nowMin() - 30) miss.push(t("slot." + k));
      });
    }
    var note = $("#missNote");
    if (miss.length) {
      note.innerHTML = '<div class="miss"><b>⌛ ' + esc(miss.join(", ")) + "</b> " + esc(t("streak.missed")) + "</div>";
    } else if (n === 0 && today.total && today.done < today.total) {
      note.innerHTML = '<div class="miss">' + esc(t("streak.break")) + "</div>";
    } else {
      note.innerHTML = "";
    }
  }

  /* ── 재구매 D-day ── */
  function renderRefill() {
    var host = $("#refillList"); if (!host) return;
    host.innerHTML = "";
    var ids = Object.keys(state.sel);
    if (!ids.length) { host.innerHTML = '<p class="hint">' + esc(t("refill.none")) + "</p>"; return; }
    var rows = [];
    ids.forEach(function (id) {
      var it = itemById(id); if (!it) return;
      var s = state.sel[id] || {};
      var per = Number(s.freq) || 1;
      var remain = state.refill[id];
      var days = (remain == null) ? null : Math.floor(remain / per);
      rows.push({ id: id, it: it, per: per, remain: remain, days: days });
    });
    rows.sort(function (a, b) {
      if (a.days == null && b.days == null) return 0;
      if (a.days == null) return 1;
      if (b.days == null) return -1;
      return a.days - b.days;
    });
    rows.forEach(function (r) {
      var row = el("div", "refill-row" + (r.days != null && r.days <= 7 ? " soon" : ""));
      var name = el("span", "rn", (r.it.icon || "💊") + " " + esc(r.it.custom ? r.it.name : tr(r.it.name)) +
        '<span class="rp">' + esc(t("refill.perday", { n: r.per })) + "</span>");
      var inp = document.createElement("input");
      inp.type = "number"; inp.min = "0"; inp.inputMode = "numeric";
      inp.placeholder = t("refill.remain");
      inp.setAttribute("aria-label", t("refill.remain"));
      inp.value = r.remain == null ? "" : r.remain;
      inp.className = "refill-in";
      inp.addEventListener("change", function () {
        if (inp.value === "") delete state.refill[r.id];
        else state.refill[r.id] = Math.max(0, Math.floor(Number(inp.value)));
        saveProfiles(); renderRefill();
      });
      var dd = el("span", "dd");
      if (r.days != null) {
        dd.textContent = r.days <= 0 ? t("refill.today") : t("refill.dday", { n: r.days });
      }
      row.appendChild(name); row.appendChild(inp); row.appendChild(dd);
      host.appendChild(row);
    });
  }

  /* ── 약사 상담용 한 장 요약 ── */
  function summaryHtml() {
    var ids = Object.keys(state.sel);
    var E = window.MEDCHECK_EVIDENCE || {};
    var rows = ids.map(function (id) {
      var it = itemById(id); if (!it) return "";
      var s = state.sel[id] || {};
      return "<tr><td>" + esc(it.custom ? it.name : tr(it.name)) + "</td><td>" +
        esc(tr(it.dose) || "-") + "</td><td>" + esc((s.amt == null ? 1 : s.amt)) + "</td><td>" +
        esc(s.freq || 1) + "</td></tr>";
    }).join("");
    var totals = ((state.plan && state.plan.totals) || []).map(function (r) {
      var name = (r.name && (r.name[state.lang] || r.name.ko)) || r.id;
      return "<tr><td>" + esc(name) + "</td><td>" + esc(r.sum + (r.unit ? " " + r.unit : "")) +
        "</td><td>" + esc(r.ul ? fmtNum(r.ul) + (r.unit ? " " + r.unit : "") : "—") + "</td><td>" +
        (r.over ? "⚠ " + esc(t("total.over")) : "") + "</td></tr>";
    }).join("");
    var checks = ((state.plan && state.plan.warnings) || []).filter(function (w) {
      return !w.scoreExcluded && w.kind !== "synergy";
    }).map(function (w) {
      return "<li>" + esc(tr(w.title)) + " — " + esc(tr(w.detail)) + "</li>";
    }).join("");
    var qs = ["sum.q1", "sum.q2", "sum.q3", "sum.q4"].map(function (k) {
      return "<li>" + esc(t(k)) + "</li>";
    }).join("");
    var today = new Date();
    var date = today.getFullYear() + "-" + ("0" + (today.getMonth() + 1)).slice(-2) + "-" + ("0" + today.getDate()).slice(-2);
    var sched = ((state.plan && state.plan.schedule) || {});
    var times = SLOT_KEYS.filter(function (k) { return (sched[k] || []).length; }).map(function (k) {
      return esc(state.times[k] + " " + t("slot." + k) + ": " +
        sched[k].map(function (id) { var it = itemById(id); return it ? (it.custom ? it.name : tr(it.name)) : ""; }).join(", "));
    }).map(function (x) { return "<li>" + x + "</li>"; }).join("");
    return '<div class="sheet-head"><b>' + esc(t("sum.head")) + "</b><span>" + esc(t("share.hook")) + "</span></div>" +
      '<p class="sheet-meta">' + esc(t("sum.who")) + ": " + esc(state.famName) + " · " + esc(t("sum.date")) + ": " + date +
      (E.reviewedAt ? " · " + esc(t("src.reviewed")) + " " + esc(E.reviewedAt) : "") + "</p>" +
      (ids.length ? "" : '<p class="hint">' + esc(t("sum.empty")) + "</p>") +
      '<h4>' + esc(t("sum.items")) + "</h4>" +
      '<table class="tt"><thead><tr><th>' + esc(t("total.col.item")) + "</th><th>" + esc(t("sum.perdose")) + "</th><th>" +
      esc(t("total.col.dose")) + "</th><th>" + esc(t("total.col.freq")) + "</th></tr></thead><tbody>" + rows + "</tbody></table>" +
      (times ? '<h4>' + esc(t("sched.title")) + "</h4><ul class=\"plain\">" + times + "</ul>" : "") +
      (totals ? '<h4>' + esc(t("sum.totals")) + "</h4><table class=\"tt\"><thead><tr><th>" + esc(t("total.col.ing")) +
        "</th><th>" + esc(t("total.col.sum")) + "</th><th>" + esc(t("total.col.ul")) + "</th><th></th></tr></thead><tbody>" +
        totals + "</tbody></table>" : "") +
      (checks ? '<h4>' + esc(t("sum.checks")) + "</h4><ul class=\"plain\">" + checks + "</ul>" : "") +
      '<h4>' + esc(t("sum.questions")) + "</h4><ul class=\"plain\">" + qs + "</ul>" +
      '<p class="sheet-foot">' + esc(t("sum.foot")) + "</p>";
  }
  function renderSummary() {
    var host = $("#sumPreview"); if (!host) return;
    host.innerHTML = summaryHtml();
  }
  function summaryText() {
    var n = $("#sumPreview");
    if (!n) return "";
    return n.innerText.replace(/\n{3,}/g, "\n\n").trim();
  }
  function printSummary() {
    var root = $("#printRoot");
    root.innerHTML = '<div class="print-sheet">' + summaryHtml() + "</div>";
    document.body.classList.add("printing");
    setTimeout(function () {
      try { window.print(); } catch (e) {}
      setTimeout(function () { document.body.classList.remove("printing"); root.innerHTML = ""; }, 800);
    }, 60);
  }

  /* ── schedule ── */
  function timeToMin(hhmm) { var p = String(hhmm || "00:00").split(":"); return (+p[0]) * 60 + (+(p[1] || 0)); }
  function minToHHMM(m) { m = ((m % 1440) + 1440) % 1440; return ("0" + Math.floor(m / 60)).slice(-2) + ":" + ("0" + (m % 60)).slice(-2); }
  function nowMin() { var d = new Date(); return d.getHours() * 60 + d.getMinutes(); }
  function todayKey() { var d = new Date(); return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); }

  function renderSchedule(plan) {
    var host = $("#timeline"); host.innerHTML = "";
    var sched = plan.schedule || {};
    var moves = plan.moves || [];
    var total = 0;
    SLOT_KEYS.forEach(function (k) { total += (sched[k] || []).length; });
    $("#schedSub").textContent = t("sched.sub", { n: total });
    var cur = nowMin();
    var nearest = null;
    SLOT_KEYS.forEach(function (k) {
      var ids = sched[k] || [];
      var tm = timeToMin(state.times[k]);
      var row = el("div", "trow" + (ids.length ? "" : " empty"));
      if (ids.length && tm <= cur) row.classList.add("past");
      var left = el("div", "tl", "<b class='num'>" + state.times[k] + "</b><span>" + esc(t("slot." + k)) + "</span>");
      var card = el("div", "tcard");
      if (!ids.length) {
        card.textContent = "—";
      } else {
        var pills = el("div", "tpills");
        ids.forEach(function (id) {
          var it = itemById(id); if (!it) return;
          var p = el("span", "tpill", (it.icon || "💊") + " " + esc(it.custom ? it.name : tr(it.name)));
          pills.appendChild(p);
        });
        card.appendChild(pills);
        moves.filter(function (m) { return m.to === k; }).forEach(function (m) {
          var it = itemById(m.itemId);
          var note = el("span", "tmove", "↕ " + esc(tr(m.reason) || t("sched.reason", { name: it ? (it.custom ? it.name : tr(it.name)) : "", gap: 2 })));
          card.appendChild(note);
        });
      }
      row.appendChild(left); row.appendChild(card);
      host.appendChild(row);
    });
    // 다음 슬롯 표시
    SLOT_KEYS.forEach(function (k) {
      var ids = sched[k] || []; if (!ids.length) return;
      var tm = timeToMin(state.times[k]);
      var diff = tm - cur; if (diff < 0) diff += 1440;
      if (!nearest || diff < nearest.diff) nearest = { k: k, diff: diff, tm: tm, ids: ids };
    });
    state.nearest = nearest;
    if ((plan.warnings || []).some(function (w) { return w.kind === "scheduleReview"; })) {
      host.appendChild(el("p", "hint", "⚠️ " + esc(t("sched.note"))));
    }
  }

  /* ── countdown ── */
  function tick() {
    if (!state.plan) return;
    var n = state.nearest;
    if (!n) {
      $("#cdTime").textContent = "--:--:--"; $("#cdWhere").textContent = "—"; $("#cdSlot").textContent = t("count.none");
      $("#cdWhere2").textContent = ""; return;
    }
    var key = todayKey() + "|" + n.k;
    var done = !!state.done[key];
    var now = new Date();
    var target = new Date(now.getFullYear(), now.getMonth(), now.getDate(), Math.floor(n.tm / 60), n.tm % 60, 0, 0);
    var secs = Math.round((target - now) / 1000);
    var label = t("slot." + n.k);
    $("#cdWhere").textContent = state.times[n.k];
    $("#cdSlot").textContent = label;
    $("#cdWhere2").textContent = state.times[n.k] + " · " + label + " · " + n.ids.length + "✓";
    var big = $("#cdTime"), ring = $("#cdRing");
    if (done) {
      big.textContent = "✓"; big.classList.remove("late");
      $("#cdWhere2").textContent = t("check.all");
      ring.setAttribute("stroke-dashoffset", "0");
      $("#cdTaken").disabled = true;
      return;
    }
    $("#cdTaken").disabled = false;
    if (!done && secs <= 0 && secs > -ALARM_GRACE_SEC) maybeFireAlarm(n, key);
    if (secs <= 0) {
      var late = Math.floor(-secs / 60);
      big.textContent = minToHHMM(n.tm); big.classList.add("late");
      if (late >= 1) $("#cdWhere2").textContent = t("count.late", { m: late }) + " · " + label;
      ring.setAttribute("stroke-dashoffset", "0");
    } else {
      var hh = Math.floor(secs / 3600), mm = Math.floor((secs % 3600) / 60), ss = secs % 60;
      big.textContent = ("0" + hh).slice(-2) + ":" + ("0" + mm).slice(-2) + ":" + ("0" + ss).slice(-2);
      big.classList.remove("late");
      var C = 2 * Math.PI * 52;
      var frac = Math.min(1, secs / (12 * 3600));
      ring.setAttribute("stroke-dasharray", C.toFixed(1));
      ring.setAttribute("stroke-dashoffset", (C * (1 - frac)).toFixed(1));
    }
  }

  /* ── checklist ── */
  // Keep the original slot checkbox and profile history; the new ledger records only the
  // schedule that was actually displayed and the explicit check/undo interaction.
  function adherenceMeds(ids) {
    return (ids || []).map(function (id) {
      var it = itemById(id);
      return { id: id, name: it ? (it.custom ? it.name : tr(it.name)) : id };
    });
  }
  function syncAdherenceSchedule(plan) {
    var M = window.MedcheckMigrate;
    if (!M) return;
    var sched = plan && plan.schedule || {};
    var done = {}, slots = [];
    SLOT_KEYS.forEach(function (k) {
      done[k] = !!state.done[todayKey() + "|" + k];
      if ((sched[k] || []).length) slots.push({ slot: k, time: state.times[k], meds: adherenceMeds(sched[k]) });
    });
    M.syncSchedule(state.famId, slots, done);
  }
  function setSlotChecked(slot, checked) {
    var key = todayKey() + "|" + slot;
    if (checked) state.done[key] = 1; else delete state.done[key];
    saveProfiles();
    var M = window.MedcheckMigrate;
    if (M && state.plan) M.markSlot(state.famId, slot, adherenceMeds((state.plan.schedule || {})[slot]), state.times[slot], checked);
  }
  function refreshAdherence() {
    if (window.MedcheckAdherence) window.MedcheckAdherence.renderDashboard();
  }
  function renderChecks(plan) {
    var host = $("#checks"); host.innerHTML = "";
    var sched = plan.schedule || {};
    var total = 0, doneCount = 0;
    SLOT_KEYS.forEach(function (k) {
      var ids = sched[k] || []; if (!ids.length) return;
      total++;
      var key = todayKey() + "|" + k;
      var done = !!state.done[key];
      if (done) doneCount++;
      var row = el("div", "chk"); row.dataset.done = done ? "1" : "0";
      var btn = el("button", "box", "✓"); btn.type = "button";
      btn.setAttribute("aria-label", t("count.taken") + " · " + t("slot." + k));
      btn.setAttribute("aria-pressed", done ? "true" : "false");
      btn.addEventListener("click", function () {
        setSlotChecked(k, !state.done[key]);
        renderChecks(state.plan); tick();
        if (state.nearest && todayKey() + "|" + state.nearest.k === key) renderChecks(state.plan);
      });
      var names = ids.map(function (id) { var it = itemById(id); return it ? (it.custom ? it.name : tr(it.name)) : ""; }).filter(Boolean);
      var info = el("div", "ci", "<b>" + esc(t("slot." + k)) + "</b><span>" + esc(names.join(", ")) + "</span>");
      var tm = el("div", "tm num", state.times[k]);
      row.appendChild(btn); row.appendChild(info); row.appendChild(tm);
      host.appendChild(row);
    });
    syncAdherenceSchedule(plan);
    var pct = total ? Math.round(doneCount / total * 100) : 0;
    $("#progBar").style.width = pct + "%";
    $("#progText").textContent = t("check.progress", { done: doneCount, total: total });
    $("#allDone").innerHTML = (total && doneCount === total) ? '<div class="badge-done">✓ ' + esc(t("check.all")) + "</div>" : "";
    /* 오늘 진행률을 기록에 남긴다(연속 복용 계산용) */
    var tk = todayKey();
    var prev = state.history[tk] || {};
    if (total) {
      state.history[tk] = { total: total, done: doneCount };
      var hk = Object.keys(state.history);
      if (hk.length > 120) hk.sort().slice(0, hk.length - 120).forEach(function (x) { delete state.history[x]; });
      if (!prev.total || prev.total !== total || prev.done !== doneCount) saveProfiles();
      if (state.plan) renderStreak();
    }
  }

  /* ── ICS ── */
  function download(name, text, mime) {
    var blob = new Blob([text], { type: mime || "text/plain;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 800);
  }

  function icsText() {
    if (!state.plan) return "";
    if (ENG && typeof ENG.buildICS === "function") {
      var d = new Date();
      var ymd = d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2);
      return ENG.buildICS({
        db: DB, plan: state.plan, times: state.times, lang: state.lang,
        alarmMin: state.alarmMin, start: ymd,
        title: (I18N[state.lang] && I18N[state.lang]["app.title"]) || "약체크",
        namesFor: function (id) { var it = itemById(id); return it ? (it.custom ? it.name : tr(it.name)) : id; }
      });
    }
    return "";
  }

  /* ══ 알람: 소리 · 진동 ══════════════════════════════════════ */
  var AudioKit = (function () {
    var ctx = null;
    function ac() {
      if (ctx) return ctx;
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try { ctx = new AC(); } catch (e) { ctx = null; }
      return ctx;
    }
    function unlock() {
      var c = ac(); if (!c) return false;
      if (c.state === "suspended") { try { c.resume(); } catch (e) {} }
      return true;
    }
    function chime(rounds) {
      var c = ac(); if (!c) return false;
      if (c.state === "suspended") { try { c.resume(); } catch (e) {} }
      var notes = [880, 1174.66, 880], t0 = c.currentTime + 0.04;
      for (var r = 0; r < (rounds || 2); r++) {
        for (var i = 0; i < notes.length; i++) {
          var t = t0 + r * 0.95 + i * 0.19;
          var o = c.createOscillator(), g = c.createGain();
          o.type = "sine"; o.frequency.value = notes[i];
          g.gain.setValueAtTime(0.0001, t);
          g.gain.exponentialRampToValueAtTime(0.3, t + 0.04);
          g.gain.exponentialRampToValueAtTime(0.0008, t + 0.62);
          o.connect(g); g.connect(c.destination);
          o.start(t); o.stop(t + 0.66);
        }
      }
      return true;
    }
    return { unlock: unlock, chime: chime };
  })();
  function buzz(pattern) {
    try { if (navigator.vibrate) navigator.vibrate(pattern || [220, 120, 220, 120, 320]); } catch (e) {}
  }

  /* ══ 알림 권한 · 시스템 알림 ════════════════════════════════ */
  function askPermission() {
    if (!("Notification" in window)) return Promise.resolve("unsupported");
    var p = Notification.permission;
    if (p === "granted" || p === "denied") return Promise.resolve(p);
    try {
      var r = Notification.requestPermission();
      if (r && typeof r.then === "function") return r.catch(function () { return "denied"; });
      return new Promise(function (res) { Notification.requestPermission(function (q) { res(q); }); });
    } catch (e) { return Promise.resolve("denied"); }
  }
  function swRegister() {
    if (!("serviceWorker" in navigator)) return Promise.reject(new Error("nosw"));
    return navigator.serviceWorker.getRegistration("./").then(function (reg) {
      return reg || navigator.serviceWorker.register("./sw.js", { scope: "./" });
    });
  }
  /* 시스템 알림은 Service Worker 로 보낸다(안드로이드 Chrome 은 new Notification() 이 막힌다). */
  function notifyNow(title, body, tag) {
    var opts = {
      body: body || "", icon: "./og.png", badge: "./og.png",
      tag: tag || "medcheck", renotify: true, lang: state.lang,
      vibrate: [220, 120, 220, 120, 320],
      data: { url: location.origin + location.pathname }
    };
    if (!("Notification" in window) || Notification.permission !== "granted") return Promise.resolve("none");
    return swRegister()
      .then(function (reg) { return reg.showNotification(title, opts); })
      .then(function () { return "sw"; })
      .catch(function () {
        try { new Notification(title, opts); return "native"; } catch (e) { return "none"; }
      });
  }

  /* ══ 웹 푸시 구독 (앱을 닫아도 오는 알림) ═══════════════════ */
  function b64uToBytes(s) {
    s = String(s || "").replace(/-/g, "+").replace(/_/g, "/");
    while (s.length % 4) s += "=";
    var bin = atob(s), out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  function bytesToB64u(buf) {
    var b = new Uint8Array(buf), s = "";
    for (var i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
    return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  function pushSupported() {
    return ("serviceWorker" in navigator) && ("PushManager" in window) &&
      ("Notification" in window) && window.isSecureContext !== false;
  }
  function tzName() {
    try { return Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Seoul"; } catch (e) { return "Asia/Seoul"; }
  }
  function activeSlotKeys() {
    var sched = (state.plan && state.plan.schedule) || {};
    return SLOT_KEYS.filter(function (k) { return (sched[k] || []).length; });
  }
  function slotNames(k) {
    var sched = (state.plan && state.plan.schedule) || {};
    return (sched[k] || []).map(function (id) {
      var it = itemById(id);
      return it ? (it.custom ? it.name : tr(it.name)) : "";
    }).filter(Boolean);
  }
  /* 서버(발송 스크립트)에 넘기는 복용 일정 */
  function schedulePayload() {
    return {
      v: 1, lang: state.lang, tz: tzName(), ts: Date.now(),
      slots: activeSlotKeys().map(function (k) {
        return { k: k, t: state.times[k], l: t("slot." + k), n: slotNames(k).slice(0, 8) };
      })
    };
  }
  function sbPost(fn, body) {
    return fetch(SB_URL + "/rest/v1/rpc/" + fn, {
      method: "POST", cache: "no-store",
      headers: {
        "apikey": SB_PUB_KEY, "Authorization": "Bearer " + SB_PUB_KEY,
        "Content-Type": "application/json", "Accept": "application/json"
      },
      body: JSON.stringify(body)
    });
  }
  function pushSync(sub) {
    sub = sub || state.push.sub;
    if (!sub) return Promise.resolve(false);
    var body = {
      p_endpoint: sub.endpoint,
      p_p256dh: bytesToB64u(sub.getKey("p256dh")),
      p_auth: bytesToB64u(sub.getKey("auth")),
      p_targets: { __medcheck: schedulePayload() },
      p_keywords: [],
      p_ua: String(navigator.userAgent || "").slice(0, 180)
    };
    return sbPost("push_upsert", body).then(function (r) {
      if (!r.ok) return false;
      store("pushSyncAt", String(Date.now()));
      return true;
    }).catch(function () { return false; });
  }
  function pushScheduleSync(delay) {
    if (!state.push.sub) return;
    clearTimeout(state.push.syncTimer);
    state.push.syncTimer = setTimeout(function () { pushSync(); }, typeof delay === "number" ? delay : 1500);
  }
  function pushEnable() {
    if (!pushSupported()) return Promise.resolve({ ok: false, reason: "unsupported" });
    if (!state.plan || !Object.keys(state.sel).length) return Promise.resolve({ ok: false, reason: "noschedule" });
    return askPermission().then(function (perm) {
      if (perm !== "granted") return { ok: false, reason: perm };
      return swRegister().then(function (reg) {
        state.push.reg = reg;
        return reg.pushManager.getSubscription().then(function (s) {
          if (s) return s;
          return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64uToBytes(VAPID_PUBLIC) });
        });
      }).then(function (sub) {
        state.push.sub = sub;
        return pushSync(sub).then(function (ok) { return { ok: !!ok, reason: ok ? "" : "save" }; });
      });
    }).catch(function (e) {
      return { ok: false, reason: String((e && (e.name || e.message)) || "error") };
    });
  }
  function pushDisable() {
    var get = state.push.sub ? Promise.resolve(state.push.sub)
      : swRegister().then(function (reg) { return reg.pushManager.getSubscription(); }).catch(function () { return null; });
    return Promise.resolve(get).catch(function () { return null; }).then(function (s) {
      if (!s) { state.push.sub = null; return true; }
      var del = sbPost("push_delete", { p_endpoint: s.endpoint }).catch(function () {});
      return del.then(function () { return s.unsubscribe().catch(function () { return false; }); })
        .then(function () { state.push.sub = null; return true; });
    });
  }
  function pushRefresh() {
    if (!pushSupported() || !navigator.serviceWorker.getRegistration) { renderAlarmCard(); return Promise.resolve(null); }
    return navigator.serviceWorker.getRegistration("./").then(function (reg) {
      state.push.reg = reg || null;
      return reg ? reg.pushManager.getSubscription() : null;
    }).then(function (sub) {
      state.push.sub = sub || null;
      renderAlarmCard();
      if (state.push.sub) {
        var last = 0;
        try { last = parseInt(store("pushSyncAt") || "0", 10) || 0; } catch (e) {}
        if (!last || Date.now() - last > PUSH_SYNC_MS) pushScheduleSync(0);
      }
      return state.push.sub;
    }).catch(function () { state.push.sub = null; renderAlarmCard(); return null; });
  }
  function effectivePushState() {
    if (!pushSupported()) return "unsupported";
    if (Notification.permission === "denied") return "denied";
    if (state.push.sub) return "on";
    return "off";
  }
  function renderAlarmCard() {
    var btn = $("#alarmToggle"); if (!btn) return;
    var st = effectivePushState();
    var txt = t(st === "on" ? "notify.state.on" : st === "denied" ? "notify.state.blocked" : st === "unsupported" ? "notify.state.unsupported" : "notify.state.off");
    if (st === "on") {
      var times = activeSlotKeys().map(function (k) { return state.times[k]; });
      if (times.length) txt += " · " + times.join(" · ");
    }
    $("#alarmStateText").textContent = txt;
    $("#alarmDot").setAttribute("data-state", st);
    btn.textContent = st === "on" ? t("notify.off") : t("notify.enable");
    btn.classList.toggle("is-on", st === "on");
    btn.disabled = (st === "unsupported");
  }
  function setHint(msg, ok, dyn) {
    var h = $("#notifyHint"); if (!h) return;
    h.textContent = msg || "";
    h.classList.toggle("ok", !!msg && ok !== false);
    h.classList.toggle("warn", !!msg && ok === false);
    state.hintDyn = !!dyn;
  }
  function isIOS() {
    var ua = navigator.userAgent || "";
    return /iP(hone|ad|od)/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  }
  function isStandalone() {
    return (window.navigator.standalone === true) || (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches);
  }
  function autoHint() {
    if (state.hintDyn) return;
    var st = effectivePushState();
    if (st === "denied") { setHint(t("notify.hint.blocked"), false); return; }
    if (st === "unsupported") { setHint(t("notify.state.unsupported"), false); return; }
    if (st === "off" && isIOS() && !isStandalone()) { setHint(t("notify.hint.ios"), false); return; }
    setHint("", true);
  }

  /* ══ 인앱 알람 배너 ════════════════════════════════════════ */
  var alarmSlot = null, alarmTimer = null;
  function showAlarmBar(title, desc, slotKey) {
    alarmSlot = slotKey || null;
    $("#alarmTitle").textContent = title;
    $("#alarmDesc").textContent = desc || "";
    $("#alarmBar").classList.remove("hidden");
    clearTimeout(alarmTimer);
    alarmTimer = setTimeout(hideAlarmBar, 5 * 60 * 1000);
  }
  function hideAlarmBar() { clearTimeout(alarmTimer); $("#alarmBar").classList.add("hidden"); }
  function fireDoseAlarm(n, key) {
    var title = t("alarm.title");
    var body = t("alarm.body", { time: state.times[n.k], slot: t("slot." + n.k), names: slotNames(n.k).join(", ") });
    state.fired[key] = Date.now();
    storeJSON("fired", state.fired);
    showAlarmBar(title, body, n.k);
    AudioKit.chime(2);
    buzz();
    notifyNow(title, body, "medcheck-" + key);
  }
  function maybeFireAlarm(n, key) {
    if (!n || !state.times[n.k] || state.done[key] || state.fired[key]) return;
    fireDoseAlarm(n, key);
  }

  /* ══ 테스트 알림 ════════════════════════════════════════ */
  function testNotification() {
    var n = state.nearest;
    var body = n
      ? t("alarm.body", { time: state.times[n.k], slot: t("slot." + n.k), names: slotNames(n.k).join(", ") })
      : t("notify.sub");
    var title = t("notify.testTitle");
    showAlarmBar(title, body, n ? n.k : null);
    AudioKit.chime(1);
    buzz([120, 80, 120]);
    askPermission().then(function (p) {
      if (p !== "granted") {
        setHint(p === "denied" ? t("notify.test.inapp") + " " + t("notify.hint.blocked")
          : p === "unsupported" ? t("notify.state.unsupported") + " " + t("notify.test.inapp")
            : t("notify.test.inapp"), false, true);
        renderAlarmCard();
        return;
      }
      return notifyNow(title, body, "medcheck-test").then(function (kind) {
        setHint(kind === "none" ? t("notify.test.inapp") : t("notify.test.ok"), kind !== "none", true);
        renderAlarmCard();
      });
    });
  }

  /* ══ 구글 캘린더 원탭(보조) ════════════════════════════════ */
  function pad2(n) { return ("0" + n).slice(-2); }
  function gcalDates(hhmm) {
    var d = new Date(), p = String(hhmm || "08:00").split(":");
    var st = new Date(d.getFullYear(), d.getMonth(), d.getDate(), (+p[0]) || 0, (+p[1]) || 0, 0, 0);
    var en = new Date(st.getTime() + 15 * 60000);
    function f(x) {
      return "" + x.getFullYear() + pad2(x.getMonth() + 1) + pad2(x.getDate()) +
        "T" + pad2(x.getHours()) + pad2(x.getMinutes()) + "00";
    }
    return f(st) + "/" + f(en);
  }
  function gcalUrl(k) {
    var names = slotNames(k);
    var q = [
      "action=TEMPLATE",
      "text=" + encodeURIComponent(t("app.title") + " · " + t("slot." + k) + " (" + names.length + ") · " + t("cal.review")),
      "dates=" + gcalDates(state.times[k]),
      "ctz=" + encodeURIComponent(tzName()),
      "details=" + encodeURIComponent(names.join(", ") + "\n" + t("cal.notice")),
      "recur=" + encodeURIComponent("RRULE:FREQ=DAILY"),
      "trp=true"
    ];
    return "https://calendar.google.com/calendar/render?" + q.join("&");
  }
  function renderCalendar() {
    var host = $("#gcalList"); if (!host) return;
    var keys = activeSlotKeys();
    var sig = keys.map(function (k) { return k + state.times[k]; }).join("|") + "#" + state.lang;
    if (sig === state.calSig) return;
    state.calSig = sig;
    host.innerHTML = "";
    keys.forEach(function (k) {
      var names = slotNames(k);
      var a = document.createElement("a");
      a.className = "btn-gcal";
      a.href = gcalUrl(k);
      a.target = "_blank";
      a.rel = "noopener";
      a.setAttribute("aria-label", t("cal.gcal") + " · " + state.times[k] + " " + t("slot." + k));
      a.innerHTML = '<span class="gi" aria-hidden="true">📅</span><span class="gt"><b class="num">' +
        esc(state.times[k]) + " · " + esc(t("slot." + k)) + "</b><span>" +
        esc(names.join(", ").slice(0, 46)) + '</span></span><span class="ga" aria-hidden="true">＋</span>';
      host.appendChild(a);
    });
  }

  /* ── PNG 카드 ── */
  function drawCard() {
    var W = 1080, H = 1350, pad = 72;
    var c = document.createElement("canvas"); c.width = W; c.height = H;
    var g = c.getContext("2d");
    var dark = false;
    g.fillStyle = "#F5F8FC"; g.fillRect(0, 0, W, H);
    var grd = g.createLinearGradient(0, 0, W, 260);
    grd.addColorStop(0, "#0D9488"); grd.addColorStop(1, "#1D6FF2");
    g.fillStyle = grd; g.fillRect(0, 0, W, 200);
    g.fillStyle = "#fff"; g.textBaseline = "top";
    g.font = "800 62px Inter, 'Noto Sans KR', sans-serif";
    g.fillText(t("app.title") + " MEDCHECK", pad, 54);
    g.font = "600 30px Inter, 'Noto Sans KR', sans-serif";
    g.fillStyle = "rgba(255,255,255,.92)";
    g.fillText(t("app.tagline"), pad, 132);

    var y = 250;
    var cc = (state.plan && state.plan.counts) || {};
    g.fillStyle = "#122033";
    g.font = "800 46px Inter, 'Noto Sans KR', sans-serif";
    g.fillText(t("counts.need") + " " + (cc.need || 0) + (t("counts.unit") ? " " + t("counts.unit") : ""), pad, y);
    g.fillStyle = "#0D9488";
    g.font = "800 46px Inter, 'Noto Sans KR', sans-serif";
    g.fillText(t("counts.gap") + " " + (cc.gap || 0) + (t("counts.unit") ? " " + t("counts.unit") : ""), pad, y + 66);
    g.fillStyle = "#B91C1C";
    g.fillText(t("counts.over") + " " + (cc.over || 0) + (t("counts.unit") ? " " + t("counts.unit") : ""), pad, y + 132);
    g.fillStyle = "#5A6B80"; g.font = "600 24px Inter, 'Noto Sans KR', sans-serif";
    wrapText(g, t("counts.note"), pad, y + 190, W - pad * 2, 32, 2);

    y = 490;
    var sched = (state.plan && state.plan.schedule) || {};
    SLOT_KEYS.forEach(function (k) {
      var ids = sched[k] || [];
      g.fillStyle = "#EEF4FA"; g.beginPath();
      if (g.roundRect) g.roundRect(pad, y, W - pad * 2, 118, 20); else g.rect(pad, y, W - pad * 2, 118);
      g.fill();
      g.fillStyle = "#0D9488"; g.font = "850 44px Inter, sans-serif";
      g.fillText(state.times[k], pad + 26, y + 18);
      g.fillStyle = "#5A6B80"; g.font = "700 22px Inter, 'Noto Sans KR', sans-serif";
      g.fillText(t("slot." + k), pad + 26, y + 72);
      g.fillStyle = "#122033"; g.font = "700 30px Inter, 'Noto Sans KR', sans-serif";
      var txt = ids.length ? (state.hideNames ? ids.length + " · " + t("slot." + k) : ids.map(function (id) {
        var it = itemById(id); return it ? (it.custom ? it.name : tr(it.name)) : "";
      }).filter(Boolean).join(", ")) : "—";
      wrapText(g, txt, pad + 210, y + 26, W - pad * 2 - 240, 40, 2);
      y += 132;
    });

    y += 6;
    var E = window.MEDCHECK_EVIDENCE || {};
    g.fillStyle = "#5A6B80"; g.font = "600 26px Inter, 'Noto Sans KR', sans-serif";
    g.fillText("근거: 식약처(의약품안전나라·식품안전나라) · NIH ODS" + (E.reviewedAt ? " · 검토일 " + E.reviewedAt : ""), pad, y);
    g.fillStyle = "#122033"; g.font = "600 28px Inter, 'Noto Sans KR', sans-serif";
    wrapText(g, t("disclaim"), pad, y + 46, W - pad * 2, 38, 3);

    g.fillStyle = "#94A3B8"; g.font = "600 24px Inter, sans-serif";
    g.fillText("sw391011-png.github.io/medcheck/", pad, H - 96);
    g.fillText(new Date().toLocaleDateString(), W - pad - 170, H - 96);

    waitFonts().then(function () {
      c.toBlob(function (b) {
        var url = URL.createObjectURL(b);
        var a = document.createElement("a"); a.href = url; a.download = "medcheck-card.png";
        document.body.appendChild(a); a.click();
        setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 800);
        toast(t("share.cta"));
      }, "image/png");
    });
  }
  function wrapText(g, text, x, y, maxW, lh, maxLines) {
    var words = String(text).split(/(\s|,)/), line = "", lines = [];
    for (var i = 0; i < words.length; i++) {
      var test = line + words[i];
      if (g.measureText(test).width > maxW && line) { lines.push(line); line = words[i]; }
      else line = test;
    }
    if (line) lines.push(line);
    lines.slice(0, maxLines).forEach(function (l, i) { g.fillText(l, x, y + i * lh); });
  }
  function waitFonts() { return (document.fonts && document.fonts.ready) ? document.fonts.ready : Promise.resolve(); }

  /* ── toast ── */
  var toastTimer = null;
  function toast(msg) {
    var n = $("#toast"); n.textContent = msg; n.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { n.classList.add("hidden"); }, 2400);
  }

  /* ── URL ── */
  function syncUrl() {
    var ids = Object.keys(state.sel);
    var url = location.pathname + (ids.length ? "?items=" + ids.join(",") + (state.lang !== "ko" ? "&lang=" + state.lang : "") : (state.lang !== "ko" ? "?lang=" + state.lang : ""));
    try { history.replaceState(null, "", url); } catch (e) {}
  }
  function readUrl() {
    var p = new URLSearchParams(location.search);
    var lang = p.get("lang");
    if (lang && LANGS.indexOf(lang) >= 0) state.lang = lang;
    else {
      var nav = (navigator.language || "ko").slice(0, 2);
      state.lang = LANGS.indexOf(nav) >= 0 ? nav : "ko";
    }
    var items = p.get("items");
    if (items) items.split(",").forEach(function (id) { if (itemById(id)) state.sel[id] = { amt: 1, freq: 1, food: null }; });
  }

  /* ── events ── */
  function bind() {
    $("#q").addEventListener("input", function (e) {
      state.q = e.target.value.trim().toLowerCase();
      $("#qclear").hidden = !state.q;
      renderChips();
    });
    $("#qclear").addEventListener("click", function () { $("#q").value = ""; state.q = ""; $("#qclear").hidden = true; renderChips(); });
    $("#trayGo").addEventListener("click", function () { compute(false); });
    $("#trayClear").addEventListener("click", function () {
      state.sel = {}; state.plan = null; saveProfiles(); syncAdherenceSchedule(null);
      $("#results").classList.add("hidden"); syncUrl(); renderChips(); renderTray();
    });
    $("#langSelect").addEventListener("change", function (e) {
      state.lang = e.target.value;
      store("lang", state.lang);
      applyI18n(); renderCats(); renderChips(); renderTray(); renderFaq(); renderTimeFields(); renderAbout(); renderFam();
      if (window.MedcheckA11y) window.MedcheckA11y.renderSettings(document.getElementById("a11y-settings"));
      refreshAdherence();
      if (state.plan) { renderCounts(state.plan); renderWarnings(state.plan); renderTotals(state.plan); renderRx(state.plan); renderSchedule(state.plan); renderChecks(state.plan); renderStreak(); renderRefill(); renderSummary(); renderCalendar(); }
      renderAlarmCard();
      autoHint();
      if (state.push.sub) pushScheduleSync();
      syncUrl();
    });
    $$("#icsChips .pill-choice").forEach(function (b) {
      b.addEventListener("click", function () {
        state.alarmMin = +b.dataset.min;
        $$("#icsChips .pill-choice").forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
      });
    });
    $("#icsBtn").addEventListener("click", function () {
      var txt = "";
      try { txt = icsText(); } catch (e) { txt = ""; }
      if (!txt) { toast("ICS error"); return; }
      download("medcheck-alarms.ics", txt, "text/calendar;charset=utf-8");
      toast("medcheck-alarms.ics");
    });
    $("#cdTaken").addEventListener("click", function () {
      if (!state.nearest) return;
      setSlotChecked(state.nearest.k, true);
      renderChecks(state.plan); tick();
    });
    $("#notifyBtn").addEventListener("click", testNotification);
    $("#alarmToggle").addEventListener("click", function () {
      var btn = this;
      if (btn.disabled || state.push.busy) return;
      AudioKit.unlock();
      state.push.busy = true;
      var turningOff = !!state.push.sub;
      var task = turningOff ? pushDisable() : pushEnable();
      task.then(function (res) {
        state.push.busy = false;
        renderAlarmCard();
        if (turningOff) {
          if (state.push.sub) { setHint(t("notify.fail"), false, true); return; }
          setHint(t("notify.off.ok"), true, true);
          return;
        }
        if (state.push.sub) {
          setHint(t("notify.on.ok"), true, true);
          notifyNow(t("app.title"), t("notify.on.ok"), "medcheck-on");
          return;
        }
        var reason = (res && res.reason) || "";
        if (reason === "denied") setHint(t("notify.hint.blocked"), false, true);
        else if (reason === "unsupported") setHint(t("notify.state.unsupported"), false, true);
        else setHint(t("notify.fail"), false, true);
      });
    });
    $("#toCalBtn").addEventListener("click", function () {
      var fold = $("#calFold"); if (fold) fold.open = true;
      var card = $("#calCard");
      if (card) card.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    $("#alarmTaken").addEventListener("click", function () {
      var k = alarmSlot || (state.nearest && state.nearest.k);
      if (k && state.plan) {
        setSlotChecked(k, true);
        renderChecks(state.plan);
        tick();
      }
      hideAlarmBar();
    });
    $("#alarmClose").addEventListener("click", hideAlarmBar);
    document.addEventListener("pointerdown", function () { AudioKit.unlock(); }, { once: true });
    document.addEventListener("keydown", function () { AudioKit.unlock(); }, { once: true });
    $("#pngBtn").addEventListener("click", drawCard);
    $("#hideNames").addEventListener("click", function () {
      state.hideNames = !state.hideNames;
      $("#hideNames").setAttribute("aria-pressed", state.hideNames ? "true" : "false");
    });
    $("#linkBtn").addEventListener("click", function () {
      var ids = Object.keys(state.sel);
      var url = location.origin + location.pathname + "?items=" + ids.join(",") + "&lang=" + state.lang;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(function () { toast(t("share.copied")); }, function () { toast(url); });
      } else { toast(url); }
    });
    $("#timeEditBtn").addEventListener("click", function () {
      $("#timeEditor").classList.toggle("hidden");
    });
    $("#timeResetBtn").addEventListener("click", function () {
      state.times = Object.assign({}, DEFAULT_TIMES);
      saveProfiles();
      renderTimeFields(); renderSchedule(state.plan); tick(); renderChecks(state.plan);
    });
    // sheet
    $("#sCancel").addEventListener("click", closeSheet);
    $("#sheetBg").addEventListener("click", function (e) { if (e.target === $("#sheetBg")) closeSheet(); });
    $$("#sFreq button").forEach(function (b) { b.addEventListener("click", function () { sheetCtx.freq = +b.dataset.v; syncSeg("#sFreq", b.dataset.v); }); });
    $$("#sFood button").forEach(function (b) { b.addEventListener("click", function () { sheetCtx.food = b.dataset.v; syncSeg("#sFood", b.dataset.v); }); });
    $("#sSave").addEventListener("click", function () {
      var name = $("#sName").value.trim();
      if (!name) { $("#sName").focus(); return; }
      var ing = $("#sIng").value;
      var dose = $("#sDose").value.trim();
      var id = "custom_" + Date.now().toString(36);
      var it = {
        id: id, custom: true, name: name, icon: "💊", cat: "custom",
        dose: { ko: dose || t("add.unknown"), en: dose || t("add.unknown") },
        slots: sheetCtx.food === "before" ? ["emptyAM"] : (sheetCtx.food === "after" ? ["morning"] : []),
        withFood: sheetCtx.food === "after",
        est: !dose,
        ingredients: ing ? [{ id: ing, amt: dose ? parseFloat(dose) || null : null }] : [],
        cautions: []
      };
      state.custom.push(it);
      state.sel[id] = { amt: 1, freq: sheetCtx.freq, food: sheetCtx.food };
      saveProfiles();
      closeSheet(); renderChips(); renderTray(); compute(true);
    });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeSheet(); });
  }

  function renderTimeFields() {
    var host = $("#slotTimeFields"); host.innerHTML = "";
    SLOT_KEYS.forEach(function (k) {
      var wrap = el("div", "field");
      var lab = el("label", null, esc(t("slot." + k)));
      var inp = document.createElement("input"); inp.type = "time"; inp.value = state.times[k];
      inp.addEventListener("change", function () {
        state.times[k] = inp.value || DEFAULT_TIMES[k];
        saveProfiles();
        if (state.plan) { renderSchedule(state.plan); renderChecks(state.plan); renderCalendar(); renderAlarmCard(); pushScheduleSync(); tick(); }
      });
      wrap.appendChild(lab); wrap.appendChild(inp); host.appendChild(wrap);
    });
  }

  function renderFaq() {
    var host = $("#faq");
    if (!window.MEDCHECK_FAQ) { host.innerHTML = ""; return; }
    var list = window.MEDCHECK_FAQ[state.lang] || window.MEDCHECK_FAQ.ko || window.MEDCHECK_FAQ.en;
    if (!list) { host.innerHTML = ""; return; }
    host.innerHTML = "<h3 style='font-size:.95rem;margin:12px 0 0'>" + esc(t("faq.title")) + "</h3>" +
      list.map(function (f) {
        return "<details><summary>" + esc(f.q) + "</summary><p>" + esc(f.a) + "</p></details>";
      }).join("");
  }

  /* ── 라벨·약봉투 텍스트 보조 입력 ── */
  function pasteLabel() {
    var box = $("#pasteBox"), hint = $("#pasteHint");
    if (!box || !hint) return;
    var hay = (box.value || "").toLowerCase().replace(/\s+/g, "");
    if (!hay) { hint.textContent = t("paste.none"); return; }
    var found = [];
    allItems().forEach(function (it) {
      if (found.length >= 8) return;
      var names = it.custom ? [it.name] : [it.name.ko, it.name.en];
      (it.ingredients || []).forEach(function (g) { names.push(ingName(g.id)); });
      var hit = names.some(function (n) {
        var s = String(n || "").toLowerCase().replace(/\s+/g, "");
        return s.length >= 2 && hay.indexOf(s) >= 0;
      });
      if (hit) found.push(it);
    });
    if (!found.length) { hint.textContent = t("paste.none"); return; }
    found.forEach(function (it) { if (!state.sel[it.id]) state.sel[it.id] = { amt: 1, freq: 1, food: null }; });
    saveProfiles(); syncUrl(); renderChips(); renderTray(); compute(true);
    hint.textContent = t("paste.found", {
      n: found.length,
      names: found.slice(0, 5).map(function (it) { return it.custom ? it.name : tr(it.name); }).join(", ")
    });
  }

  /* ── 공유 ── */
  function copyText(txt) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(txt).then(function () { toast(t("share.copied")); },
        function () { toast(txt); });
    }
    toast(txt);
  }
  function shareUrl() {
    var ids = Object.keys(state.sel);
    return location.origin + location.pathname + (ids.length ? "?items=" + ids.join(",") : "");
  }
  function shareResult() {
    var data = { title: t("app.title"), text: t("share.hook") + " · " + t("app.tagline"), url: shareUrl() };
    if (navigator.share) {
      navigator.share(data).catch(function () {});
    } else {
      copyText(shareUrl());
    }
  }

  /* ── 소개·출처 ── */
  function renderAbout() {
    var n = $("#aboutUpd"), E = window.MEDCHECK_EVIDENCE;
    if (!n || !E) return;
    n.textContent = t("about.upd.d", { date: E.reviewedAt || "-", next: E.nextReview || "-" });
  }

  /* ── 추가 이벤트(가족·요약·공유·붙여넣기) ── */
  function bindExtras() {
    bindWho();
    var fam = $("#famSelect");
    if (fam) {
      fam.addEventListener("change", function (e) {
        var v = e.target.value;
        if (v === "__add") {
          var name = window.prompt(t("fam.addPrompt"), "");
          e.target.value = state.famId;
          if (!name) return;
          var id = "fam_" + Date.now().toString(36);
          state.profiles.list[id] = blankProfile(name.trim().slice(0, 12));
          saveProfiles();
          applyProfile(id); saveProfiles();
          state.plan = null; $("#results").classList.add("hidden");
          renderFam(); renderChips(); renderTray(); renderTimeFields();
          toast(t("fam.added", { name: state.famName }));
          return;
        }
        saveProfiles();
        applyProfile(v);
        saveProfiles();
        state.plan = null;
        $("#results").classList.add("hidden");
        renderFam(); renderChips(); renderTray(); renderTimeFields(); renderSummary();
        if (Object.keys(state.sel).length) compute(true);
        toast(t("fam.switched", { name: state.famName }));
      });
    }
    var pb = $("#printBtn"); if (pb) pb.addEventListener("click", printSummary);
    var sc = $("#sumCopyBtn");
    if (sc) sc.addEventListener("click", function () { copyText(summaryText()); toast(t("sum.copied")); });
    var sb = $("#shareBtn"); if (sb) sb.addEventListener("click", shareResult);
    var pab = $("#pasteBtn"); if (pab) pab.addEventListener("click", pasteLabel);
    var pcl = $("#pasteClear");
    if (pcl) pcl.addEventListener("click", function () {
      var b = $("#pasteBox"); if (b) b.value = "";
      var h = $("#pasteHint"); if (h) h.textContent = "";
    });
  }

  /* ── boot ── */
  function boot() {
    loadProfiles();
    readUrl();
    normalizeSel();
    var tk0 = todayKey();
    Object.keys(state.fired).forEach(function (k) { if (k.indexOf(tk0 + "|") !== 0) delete state.fired[k]; });
    var savedLang = new URLSearchParams(location.search).get("lang") ? null : store("lang");
    if (savedLang && LANGS.indexOf(savedLang) >= 0) state.lang = savedLang;
    $("#langSelect").value = state.lang;

    applyI18n();
    if (window.MedcheckA11y) window.MedcheckA11y.init({ t: t, container: document.getElementById("a11y-settings") });
    else initTheme();
    if (window.MedcheckAdherence) window.MedcheckAdherence.init({ t: t });
    renderFam(); renderCats(); renderChips(); renderTray(); renderTimeFields(); renderFaq();
    bind();
    bindExtras();
    document.addEventListener("medcheck:a11y-changed", function (e) { if (e.detail && e.detail.key === "fontsize") toast(t("adh.fontSaved")); });
    renderAbout();
    renderAlarmCard();
    autoHint();
    pushRefresh();
    if (Object.keys(state.sel).length) compute(true);
    setInterval(function () { if (state.plan) tick(); }, 1000);
    var lastLedgerDay = todayKey();
    setInterval(function () {
      if (state.plan) {
        renderSchedule(state.plan);
        if (lastLedgerDay !== todayKey()) renderChecks(state.plan);
        else syncAdherenceSchedule(state.plan);
      }
      lastLedgerDay = todayKey();
      refreshAdherence();
    }, 60000);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
