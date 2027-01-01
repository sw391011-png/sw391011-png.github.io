/* 지원금 레이더: 공식 공고 탐색, 기기 내 저장 및 마감 체크 */
(function () {
  "use strict";

  var DATA = window.GRANT_RADAR;
  if (!DATA || !DATA.notices) return;

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  var LS = {
    cond: "grant_radar_cond_v1",
    theme: "grant_radar_theme_v1",
    docs: "grant_radar_docs_v1",
    alert: "grant_radar_alert_v1",
    pro: "grant_radar_pro_v1",
    tracking: "grant_radar_tracking_v1",
    presets: "grant_radar_presets_v1"
  };

  /* 마감 알림(웹 푸시): 약체크와 같은 Supabase push_upsert 에 targets.__grantradar 로 등록하고,
   * .github/workflows/grantradar-push.yml 이 매일 09:05 KST 에 보냅니다. 연락처는 받지 않습니다. */
  var PUSH = {
    SB_URL: "https://tzhbjhojehlomjwqyufi.supabase.co",
    SB_KEY: "sb_publishable_pirg3EnA1JhTNSN9CVRE7g_MhNz2Niu",
    VAPID: "BIlMIsYhidvdvKsOifRRdZHU-nYyg6dhDDFypev13SxOeqogMPWwFvPXHvMTseKVaNpcb11pMnKB31k7fnafwI0",
    SW_URL: "./sw.js",
    SCOPE: "/grant-radar/",
    sub: null,
    busy: false,
    timer: null
  };

  var state = {
    region: "all",
    industry: "all",
    biz: "all",
    revenue: "all",
    age: "all",
    city: "", opened: "", revenue2025: "", savedOnly: false,
    type: "all",
    sort: "urgent",
    showExpired: false,
    keyword: "",
    openId: null
  };


  /* ── 저장소 helpers ─────────────────────────────── */
  function storeGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function storeSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function storeJSON(k, d) { try { var v = storeGet(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function storeJSONSet(k, v) { try { storeSet(k, JSON.stringify(v)); } catch (e) {} }

  /* ── 포맷 helpers ───────────────────────────────── */
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]; }); }
  function kstShift(iso) { return new Date(new Date(iso).getTime() + 9 * 3600000); }
  function kstDateKey(d) {
    var t = new Date(d.getTime() + 9 * 3600000);
    return t.getUTCFullYear() + "-" + pad(t.getUTCMonth() + 1) + "-" + pad(t.getUTCDate());
  }
  function dayNum(key) { var p = key.split("-"); return Math.floor(Date.UTC(+p[0], +p[1] - 1, +p[2]) / 86400000); }
  function fmtDate(iso) {
    if (!iso) return "";
    var t = kstShift(iso), wd = "일월화수목금토"[t.getUTCDay()];
    return t.getUTCFullYear() + "." + pad(t.getUTCMonth() + 1) + "." + pad(t.getUTCDate()) + "(" + wd + ")";
  }
  function fmtDateTime(iso) {
    if (!iso) return "";
    var t = kstShift(iso);
    return fmtDate(iso) + " " + pad(t.getUTCHours()) + ":" + pad(t.getUTCMinutes());
  }
  function labelOf(list, id) {
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i].label;
    return id;
  }
  function noticeById(id) {
    for (var i = 0; i < DATA.notices.length; i++) if (DATA.notices[i].id === id) return DATA.notices[i];
    return null;
  }
  function ddayInfo(n) {
    var now = new Date(), today = kstDateKey(now), dl = n.deadline ? new Date(n.deadline) : null;
    var day = n.deadlineDate || (dl && kstDateKey(dl));
    var days = day ? dayNum(day) - dayNum(today) : null;
    if (n.closed || (dl && now.getTime() >= dl.getTime()) || (days != null && days < 0))
      return { status: "expired", label: "마감", cls: "d-over", days: null };
    /* 연도 예산 사업(programEnd)은 사업 기간이 끝나면 새해 공고가 나올 때까지 마감으로 봅니다. */
    if (n.programEnd && dayNum(today) > dayNum(n.programEnd))
      return { status: "expired", label: "사업 기간 종료", cls: "d-over", days: null };
    if (n.start && now.getTime() < new Date(n.start).getTime())
      return { status: "upcoming", label: "접수 예정", cls: "d-normal", days: null };
    if (n.budgetLimited || /예산\s*소진|선착순/.test(n.deadlineNote || ""))
      return { status: "check", label: "예산·접수 확인", cls: "d-soon", days: null };
    var verified = n.verifiedAt || DATA.verifiedAt;
    if (!verified || dayNum(today) - dayNum(verified) > 7)
      return { status: "check", label: "최신 공고 확인", cls: "d-normal", days: null };
    if (!n.start || !dl)
      return { status: "check", label: "접수 상태 확인", cls: "d-normal", days: null };
    if (days === 0) return { status: "open", label: "오늘 마감", cls: "d-hot", days: 0 };
    return { status: "open", label: "D-" + days, cls: days <= 3 ? "d-hot" : (days <= 7 ? "d-soon" : "d-normal"), days: days };
  }

  function deadlineText(n) {
    return n.deadline ? fmtDateTime(n.deadline) :
      (n.deadlineDate ? n.deadlineDate + " (마감 시각 원문 확인)" : (n.deadlineNote || "공고문 확인"));
  }

  /* ── 조건 저장/불러오기 ─────────────────────────── */
  function loadCond() {
    var c = storeJSON(LS.cond, null);
    if (!c) return;
    if (c.region) state.region = c.region;
    if (c.industry) state.industry = c.industry;
    if (c.biz) state.biz = c.biz;
    if (c.revenue) state.revenue = c.revenue;
    if (c.age) state.age = c.age;
    state.city = c.city || ""; state.opened = c.opened || "";
    state.revenue2025 = /^\d{1,13}$/.test(c.revenue2025 || "") ? c.revenue2025 : "";
  }
  function saveCond() {
    storeJSONSet(LS.cond, { region: state.region, industry: state.industry, biz: state.biz, revenue: state.revenue, age: state.age, city: state.city, opened: state.opened, revenue2025: state.revenue2025 });
    alertSyncSoon();
  }
  /* ── 매칭 로직 ───────────────────────────────────── */
  var DIMS = ["region", "industry", "biz", "revenue", "age"];
  function matchesDim(n, dim, val) {
    if (dim === "revenue" && n.id === "voucher-2026" && state.revenue2025 !== "")
      return +state.revenue2025 > 0 && +state.revenue2025 < 104000000;
    if (val === "all") return true;
    if (dim === "region") {
      /* '전국' 공고는 모든 지역에 노출, 시·도 공고는 선택 지역과 같을 때만 */
      return n.regions.indexOf("전국") !== -1 || n.regions.indexOf(val) !== -1;
    }
    if (dim === "industry") {
      /* '예비창업'은 예비창업을 받는 공고와 매칭 */
      if (val === "pre") return n.bizforms.indexOf("pre") !== -1;
      return n.industries.indexOf("all") !== -1 || n.industries.indexOf(val) !== -1;
    }
    if (dim === "biz") return n.bizforms.indexOf(val) !== -1;
    if (dim === "revenue") {
      var rb = null; DATA.revenueBands.forEach(function (b) { if (b.id === val) rb = b; });
      if (rb) {
        if (n.revMax != null && rb.min >= n.revMax) return false;
        if (n.revMin != null && rb.max != null && rb.max <= n.revMin) return false;
      }
      return true;
    }
    if (dim === "age") {
      if (n.openedBy) return true; // handled by the exact opening-date rule
      var ab = null; DATA.ageBands.forEach(function (b) { if (b.id === val) ab = b; });
      if (ab) {
        var amin = n.ageMin == null ? 0 : n.ageMin;
        if (ab.max != null && ab.max <= amin) return false;
        if (n.ageMax != null && ab.min >= n.ageMax) return false;
      }
      return true;
    }
    return true;
  }
  function matchesSpecific(n, region) {
    if (n.locality && state.city && region === state.region && state.city !== n.locality) return false;
    if (n.openedBy && state.opened && state.opened > n.openedBy) return false;
    return true;
  }

  function matchesCond(n) {
    if (!matchesSpecific(n, state.region)) return false;
    for (var i = 0; i < DIMS.length; i++) { if (!matchesDim(n, DIMS[i], state[DIMS[i]])) return false; }
    return true;
  }
  function countFor(dim, val) {
    return DATA.notices.filter(function (n) {
      if (ddayInfo(n).status === "expired" || !matchesSpecific(n, dim === "region" ? val : state.region)) return false;
      for (var i = 0; i < DIMS.length; i++) {
        var d = DIMS[i];
        if (!matchesDim(n, d, d === dim ? val : state[d])) return false;
      }
      return true;
    }).length;
  }

  function urgencyKey(n) {
    var d = ddayInfo(n);
    var t = n.deadline ? Date.parse(n.deadline) : (n.deadlineDate ? Date.parse(n.deadlineDate + "T00:00:00+09:00") : 2e12);
    var offset = {open: 0, upcoming: 1e13, check: 2e13, expired: 3e13};
    return offset[d.status] + t;
  }
  function sortList(list) {
    return list.slice().sort(function (a, b) {
      if (state.sort === "amount") return (b.amount == null ? -1 : b.amount) - (a.amount == null ? -1 : a.amount);
      if (state.sort === "latest") return (b.start ? new Date(b.start).getTime() : 0) - (a.start ? new Date(a.start).getTime() : 0);
      return urgencyKey(a) - urgencyKey(b);
    });
  }

  /* ── 필터 칩 렌더 ───────────────────────────────── */
  /* ── 진단 조건 프리셋 ───────────────────────────── */
  var PRESETS = [
    { id: "seoul_food", label: "☕ 서울 음식·카페 개인사업자", cond: { region: "서울", industry: "food", biz: "sole", revenue: "r1", age: "a2" } },
    { id: "online", label: "🛒 온라인 쇼핑몰·1인", cond: { region: "all", industry: "retail", biz: "side", revenue: "r1", age: "a1" } },
    { id: "mfg_local", label: "🏭 경기 제조·소공인", cond: { region: "경기", industry: "mfg", biz: "corp", revenue: "r2", age: "a3" } },
    { id: "pre_start", label: "🌱 예비창업자 (전국)", cond: { region: "all", industry: "pre", biz: "pre", revenue: "all", age: "all" } },
    { id: "svc_freel", label: "💻 서비스·프리랜서", cond: { region: "all", industry: "svc", biz: "sole", revenue: "r1", age: "a1" } }
  ];
  function currentCond() {
    return { region: state.region, industry: state.industry, biz: state.biz, revenue: state.revenue, age: state.age, city: state.city };
  }
  function applyCond(c) {
    if (!c) return;
    ["region", "industry", "biz", "revenue", "age"].forEach(function (k) { if (c[k]) state[k] = c[k]; });
    state.city = c.city || "";
    state.type = "all";
    saveCond();
    renderAll();
    var sum = document.querySelector(".summary");
    if (sum && sum.scrollIntoView) sum.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  function renderPresets() {
    var box = $("#presetChips");
    if (box) {
      box.innerHTML = PRESETS.map(function (p) {
        return '<button type="button" class="preset-chip" data-preset="' + p.id + '">' + esc(p.label) + "</button>";
      }).join("");
    }
    var mine = storeJSON(LS.presets, []);
    var host = $("#myPresets");
    if (host) {
      if (!Array.isArray(mine) || !mine.length) { host.innerHTML = ""; }
      else {
        host.innerHTML = mine.map(function (p, i) {
          return '<span class="my-preset"><button type="button" class="mp-load" data-mine="' + i + '">★ ' + esc(p.name) + '</button><button type="button" class="mp-del" data-minedel="' + i + '" aria-label="' + esc(p.name) + ' 프리셋 삭제">✕</button></span>';
        }).join("");
      }
    }
  }

  /* ── 키워드 검색 (AND / OR / NOT) ───────────────── */
  function noticeSearchText(n) {
    var cat = DATA.categories[n.category] || {};
    return [n.title, n.badge, n.org, n.operator, n.target, n.amountLabel, n.amountNote, (n.benefits || []).join(" "), (n.eligibility || []).join(" "), cat.label || ""].join(" ").toLowerCase();
  }
  function parseKeyword(q) {
    var tokens = String(q || "").trim().toLowerCase().split(/\s+/).filter(Boolean);
    var ands = [], ors = [], nots = [];
    tokens.forEach(function (t) {
      if (t.charAt(0) === "-" && t.length > 1) nots.push(t.slice(1));
      else if (t.indexOf("|") !== -1) ors.push(t.split("|").filter(Boolean));
      else ands.push(t);
    });
    return { ands: ands, ors: ors, nots: nots, raw: tokens };
  }
  function matchesKeyword(n, kw) {
    if (!kw.raw.length) return true;
    var hay = noticeSearchText(n);
    if (!kw.ands.every(function (t) { return hay.indexOf(t) !== -1; })) return false;
    if (kw.ors.length && !kw.ors.every(function (alts) { return alts.some(function (t) { return hay.indexOf(t) !== -1; }); })) return false;
    if (kw.nots.some(function (t) { return hay.indexOf(t) !== -1; })) return false;
    return true;
  }

  function renderChips() {
    function fill(el, items, dim) {
      var html = "";
      items.forEach(function (it) {
        var n = countFor(dim, it.id);
        var checked = state[dim] === it.id;
        html += '<button type="button" class="chip' + (n === 0 ? " is-zero" : "") + '" role="radio" aria-checked="' + checked + '" data-dim="' + dim + '" data-val="' + esc(it.id) + '">' +
          esc(it.label) + '<span class="chip-n">' + n + '</span></button>';
      });
      el.innerHTML = html;
    }
    /* 지역: 전국 + 공고가 있는 지역 위주로 전체 표시하되, 0건은 흐리게 */
    fill($("#regionChips"), DATA.regions, "region");
    fill($("#industryChips"), [{ id: "all", label: "전체" }].concat(DATA.industries), "industry");
    fill($("#bizChips"), [{ id: "all", label: "전체" }].concat(DATA.bizforms), "biz");
    fill($("#revenueChips"), [{ id: "all", label: "전체" }].concat(DATA.revenueBands.map(function (b) { return { id: b.id, label: b.label }; })), "revenue");
    fill($("#ageChips"), [{ id: "all", label: "전체" }].concat(DATA.ageBands.map(function (b) { return { id: b.id, label: b.label }; })), "age");
  }

  /* ── 히어로/보드 ───────────────────────────────── */
  function renderHero() {
    var open = DATA.notices.filter(function (n) { var d = ddayInfo(n); return d.status === "open"; });
    var soon = open.filter(function (n) { var d = ddayInfo(n); return d.days != null && d.days <= 7; });
    var free = open.filter(function (n) { return n.category !== "loan" && !n.paid; });  /* 유료 공고(paid)는 무상 지원에서 제외 */
    var loan = open.filter(function (n) { return n.category === "loan"; });
    $("#heroTotal").textContent = DATA.notices.length;
    $("#statOpen").textContent = open.length;
    $("#statSoon").textContent = soon.length;
    $("#statFree").textContent = free.length;
    $("#statLoan").textContent = loan.length;

    var urgent = open.filter(function (n) { return n.deadline; }).sort(function (a,b) { return urgencyKey(a)-urgencyKey(b); }).slice(0, 4);
    $("#urgentCount").textContent = open.filter(function (n) { var d = ddayInfo(n); return d.days != null && d.days <= 7; }).length;
    $("#urgentList").innerHTML = urgent.length ? urgent.map(function (n) {
      var d = ddayInfo(n);
      var cls = d.cls === "d-hot" ? "" : (d.cls === "d-soon" ? " soon" : " open");
      return '<li><button type="button" class="bu-item" data-open="' + n.id + '"><span class="bu-dday' + cls + '">' + d.label + '</span><span class="bu-name">' + esc(n.title) + '</span></button></li>';
    }).join("") :
      /* 마감일이 잡힌 접수 중 공고가 없을 때(연말·연초): 빈 칸 대신 다음에 볼 곳을 안내 */
      '<li class="bu-empty">지금은 마감일이 정해진 접수 중 공고가 없어요. 새해 지원사업 공고는 ' +
      '<a href="https://www.bizinfo.go.kr/" target="_blank" rel="noopener noreferrer">기업마당</a>과 ' +
      '<a href="https://www.sbiz24.kr/" target="_blank" rel="noopener noreferrer">소상공인24</a>에 차례로 올라와요.</li>';

    var f = noticeById("voucher-2026");
    if (f) {
      var fd = ddayInfo(f);
      var el = $("#featureDday");
      el.textContent = fd.label;
      $(".fc-tag").textContent = fd.status === "expired" ? "접수 마감 공고" : (fd.status === "check" ? "예산·접수 상태 확인" : fd.status === "upcoming" ? "접수 예정" : "공고상 접수 기간");
    }
  }

  /* ── 타입 탭 ───────────────────────────────────── */
  function renderTabs(base) {
    var cats = [{ id: "all", label: "전체" }].concat(Object.keys(DATA.categories).map(function (k) { return { id: k, label: DATA.categories[k].label }; }));
    var html = "";
    cats.forEach(function (c) {
      var n = c.id === "all" ? base.length : base.filter(function (x) { return x.category === c.id; }).length;
      html += '<button type="button" class="tab" role="tab" aria-selected="' + (state.type === c.id) + '" data-cat="' + c.id + '">' + esc(c.label) + '<span>' + n + '</span></button>';
    });
    $("#typeTabs").innerHTML = html;
  }

  /* ── 요약 ──────────────────────────────────────── */
  function renderSummary(matched, list) {
    var statuses = list.map(ddayInfo);
    function count(status) { return statuses.filter(function (d) { return d.status === status; }).length; }
    var soon = statuses.filter(function (d) { return d.status === "open" && d.days >= 0 && d.days <= 7; }).length;
    var free = list.filter(function (n) { return n.category !== "loan" && !n.paid; }).length;  /* 유료 공고(paid)는 무상 지원에서 제외 */
    var loanCnt = list.filter(function (n) { return n.category === "loan"; }).length;
    var paidCnt = list.filter(function (n) { return n.paid; }).length;
    $("#resultSummary").innerHTML = '<div class="summary-main">' +
      '<div class="sum-count"><strong>' + list.length + '</strong><span>건 탐색 결과 (' + matched + '건 중)</span></div>' +
      '<ul class="sum-facts"><li><span>공고상 접수 기간</span><b>' + count("open") + '건</b><em>7일 이내 마감 ' + soon + '건</em></li>' +
      '<li><span>접수 예정 / 상태 확인</span><b>' + count("upcoming") + ' / ' + count("check") + '건</b></li>' +
      '<li class="free"><span>무상 지원 등</span><b>' + free + '건</b>' + (paidCnt ? '<em>유료 공고 ' + paidCnt + '건 제외</em>' : '') + '</li>' +
      '<li class="loan"><span>융자·보증</span><b>' + loanCnt + '건</b><em>무상 지원금 아님</em></li></ul></div>' +
      '<p class="sum-note">탐색 결과는 신청 자격을 확정하지 않아요. 공고별 한도, 자부담, 중복 제한과 실제 접수 여부는 공식 원문에서 확인하세요.</p>';
  }

  /* ── 카드 ──────────────────────────────────────── */
  function regionText(n) {
    if (n.locality) return n.locality;
    if (n.regions.indexOf("전국") !== -1) return "전국";
    return n.regions.map(function (r) { return labelOf(DATA.regions, r); }).join("·");
  }
  function cardHTML(n) {
    var cat = DATA.categories[n.category];
    var d = ddayInfo(n);
    var expired = d.status === "expired";
    var loan = n.category === "loan";
    var deadlineTxt = deadlineText(n);
    return '<article class="card cat-' + n.category + (expired ? " is-expired" : "") + (n.featured ? " is-featured" : "") + ((loan || n.paid) ? " has-flag" : "") + '" data-id="' + n.id + '" tabindex="0" aria-label="' + esc(n.title) + ' 상세 보기">' +
      (loan ? '<span class="card-flag">융자·보증 · 무상 아님</span>' : (n.paid ? '<span class="card-flag paid">유료 · 무상 지원 아님</span>' : '')) +
      '<div class="card-top">' +
        '<span class="badge cat">' + esc(cat.label) + '</span>' +
        '<span class="badge dday ' + d.cls + '">' + d.label + '</span>' +
      '</div>' +
      '<h3 class="card-title">' + esc(n.title) + '</h3>' +
      '<p class="card-org">' + esc(n.org) + ' · ' + esc(n.operator) + '</p>' +
      '<div class="card-amount"><strong>' + esc(n.amountLabel) + '</strong>' + (loan ? '<span>융자·보증 · 조건 원문 확인</span>' : (n.amountNote ? '<span>' + esc(n.amountNote) + '</span>' : '')) + '</div>' +
      '<ul class="card-sum3">' +
        '<li><b>자격</b><span>' + esc(n.target) + '</span></li>' +
        '<li><b>금액</b><span>' + esc(n.amountLabel) + (loan ? ' (융자·보증)' : '') + '</span></li>' +
        '<li><b>마감</b><span>' + esc(deadlineTxt) + ' · ' + esc(d.label) + '</span></li>' +
      '</ul>' +
      '<div class="card-meta">' +
        '<span class="meta-pill">📍 ' + esc(regionText(n)) + '</span>' +
        '<span class="meta-pill">🗓 ' + esc(deadlineTxt) + '</span>' +
        '<span class="meta-pill">자격 확인 필요</span>' +
        (tracking(n.id) === 'done' ? '<span class="meta-pill">신청 완료 체크됨</span>' : '') +
      '</div>' +
      '<div class="card-foot">' +
        '<button type="button" class="btn ghost sm detail-btn" data-open="' + n.id + '">자세히 보기</button>' +
        '<a class="card-link" href="' + esc(n.sourceUrl) + '" target="_blank" rel="noopener noreferrer">공고 원문 →</a>' +
      '</div>' +
    '</article>';
  }

  function computeView() {
    var condMatched = DATA.notices.filter(function (n) { return state.savedOnly ? !!tracking(n.id) : matchesCond(n); });
    var kw = parseKeyword(state.keyword);
    if (kw.raw.length) condMatched = condMatched.filter(function (n) { return matchesKeyword(n, kw); });
    /* 타입 탭 카운트: 조건 + 만료 토글 반영, 타입 필터만 빼고 */
    var base = condMatched.filter(function (n) { return state.savedOnly || state.showExpired || ddayInfo(n).status !== "expired"; });
    var list = base.filter(function (n) { return state.type === "all" || n.category === state.type; });
    list = sortList(list);
    return { condMatched: condMatched, base: base, list: list };
  }

  function renderAll() {
    var v = computeView();
    renderChips();
    renderPresets();
    var kwN = $("#kwNote");
    if (kwN) {
      var kw = parseKeyword(state.keyword);
      kwN.textContent = kw.raw.length ? "🔍 키워드 '" + state.keyword.trim() + "' 결과 " + v.condMatched.length + "건" + (v.list.length !== v.condMatched.length ? " · 유형 탭 적용 후 " + v.list.length + "건" : "") : "";
    }
    renderTabs(v.base);
    renderSummary(v.base.length, v.list);
    renderHero();
    renderSpecificFields();
    $("#noticeList").innerHTML = v.list.map(cardHTML).join("");
    $("#emptyState").hidden = v.list.length !== 0;
    $("#listNote").hidden = v.list.length === 0;
  }

  /* ── 상세 모달 ─────────────────────────────────── */
  var modal = $("#noticeModal"), lastFocus = null;
  function docsFor(id) { var m = storeJSON(LS.docs, {}); return m[id] || []; }
  function saveDoc(id, idx, checked) {
    var m = storeJSON(LS.docs, {});
    if (!m[id]) m[id] = [];
    m[id][idx] = checked;
    storeJSONSet(LS.docs, m);
  }

  function modalHTML(n) {
    var cat = DATA.categories[n.category];
    var d = ddayInfo(n);
    var loan = n.category === "loan";
    var checkedArr = docsFor(n.id);
    var startTxt = n.start ? fmtDate(n.start) : null;
    var endTxt = deadlineText(n);
    var period = startTxt ? (startTxt + " ~ " + endTxt) : endTxt;
    var h = '';
    h += '<div class="m-badges">' +
      '<span class="badge cat-' + n.category + '">' + esc(cat.label) + '</span>' +
      '<span class="badge dday ' + d.cls + '">' + d.label + '</span>' +
      (n.badge ? '<span class="badge" style="background:var(--surface-3);color:var(--ink-2);border-color:var(--line)">' + esc(n.badge) + '</span>' : '') +
      (loan ? '<span class="badge" style="background:var(--red);color:#fff;border-color:var(--red)">융자·보증 · 무상 아님</span>' : '') +
      '</div>';
    h += '<h2 id="mTitle">' + esc(n.title) + '</h2>';
    h += '<p class="m-org">' + esc(n.org) + ' · ' + esc(n.operator) + '</p>';
    h += '<div class="m-sum3"><h3>3줄 요약</h3><ol>' +
      '<li><b>자격</b> ' + esc(n.target) + '</li>' +
      '<li><b>금액</b> ' + esc(n.amountLabel) + (loan ? ' (융자·보증 — 무상 지원금 아님)' : (n.amountNote ? ' — ' + esc(n.amountNote) : '')) + '</li>' +
      '<li><b>마감</b> ' + esc(period) + (n.deadlineNote ? ' — ' + esc(n.deadlineNote) : '') + '</li>' +
      '</ol></div>';
    h += '<div class="m-amount' + (loan ? " loan" : "") + '">' +
      (loan ? '<span class="m-loan-flag">융자·보증·금융지원 — 무상 지원금이 아닙니다</span>' : '') +
      '<strong>' + esc(n.amountLabel) + '</strong>' +
      (n.amountNote ? '<p>' + esc(n.amountNote) + '</p>' : '') + '</div>';
    h += '<dl class="m-facts">' +
      '<div><dt>지원 유형</dt><dd>' + esc(cat.label) + '</dd></div>' +
      '<div><dt>신청 기간</dt><dd>' + esc(period) + '</dd></div>' +
      '<div><dt>마감 안내</dt><dd>' + esc(n.deadlineNote || "공고문 확인") + '</dd></div>' +
      '<div><dt>지원 지역</dt><dd>' + esc(regionText(n)) + '</dd></div>' +
      '<div><dt>문의처</dt><dd>' + esc(n.contact) + '</dd></div>' +
      '<div><dt>공고 확인일</dt><dd>' + esc(n.verifiedAt || DATA.verifiedLabel) + '</dd></div>' +
      '</dl>';
    h += '<section class="m-sec' + (loan ? " m-loan-sec" : "") + '"><h3>지원 대상</h3><p>' + esc(n.target) + '</p>';
    if (n.eligibility && n.eligibility.length) {
      h += '<ul class="m-list">' + n.eligibility.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join("") + '</ul>';
    }
    h += '</section>';
    h += '<section class="m-sec' + (loan ? " m-loan-sec" : "") + '"><h3>지원 내용</h3><ul class="m-list">' + n.benefits.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join("") + '</ul></section>';
    h += '<section class="m-sec"><h3>필요 서류 체크리스트</h3><ul class="doc-list" data-doclist="' + n.id + '">' +
      n.docs.map(function (x, i) {
        return '<li><label><input type="checkbox" data-doc="' + i + '"' + (checkedArr[i] ? " checked" : "") + '><span>' + esc(x) + '</span></label></li>';
      }).join("") + '</ul><p class="doc-progress" id="docProgress"></p></section>';
    h += '<section class="m-sec"><h3>신청 방법</h3><p class="m-contact">' + esc(n.applyNote || "공고문 원문을 확인하세요.") + '</p></section>';
    if (n.caution) h += '<div class="m-caution"><strong>꼭 확인하세요</strong>' + esc(n.caution) + '</div>';
    h += '<div class="m-actions">' +
      (n.applyUrl && d.status !== 'expired' && d.status !== 'upcoming' ? '<a class="btn primary' + (loan ? " loan-cta" : "") + '" href="' + esc(n.applyUrl) + '" target="_blank" rel="noopener noreferrer">' + esc(n.applyLabel || "공식 신청 페이지") + ' →</a>' : '') +
      '<a class="btn ghost" href="' + esc(n.sourceUrl) + '" target="_blank" rel="noopener noreferrer">' + esc(n.sourceLabel || "공고 원문 보기") + ' →</a>' +
      '</div>';
    var tr = tracking(n.id);
    h += '<div class="m-actions"><button type="button" class="btn ghost" data-track="save">' +
      (tr ? '저장 해제' : '관심 공고 저장') + '</button>' +
      (tr ? '<button type="button" class="btn ghost" data-track="done">' +
        (tr === "done" ? "신청 완료 체크 해제" : "신청 완료 체크") + '</button>' : '') +
      ((n.deadline || n.deadlineDate) && d.status !== "expired" ?
        '<button type="button" class="btn ghost" data-track="calendar">마감 달력 파일</button>' : '') +
      '</div><p class="m-legal">저장·완료 체크는 이 브라우저에만 남아요. 달력에는 파일을 직접 추가해야 해요.</p>';
    h += '<p class="m-legal">'  + esc(DATA.legalLine) + '</p>';
    h += '<p class="m-verified">공고 원문 확인일 ' + esc(n.verifiedAt || DATA.verifiedLabel) + ' · 금액·마감일은 변경될 수 있으니 신청 전 원문을 다시 확인하세요.</p>';
    return h;
  }

  function updateDocProgress(id) {
    var n = noticeById(id); if (!n) return;
    var arr = docsFor(id), done = 0;
    n.docs.forEach(function (_, i) { if (arr[i]) done++; });
    var el = $("#docProgress");
    if (el) el.textContent = "준비 완료 " + done + " / " + n.docs.length + " · 체크 상태는 이 기기에만 저장됩니다.";
  }

  function openModal(id) {
    var n = noticeById(id); if (!n) return;
    if (modal.hidden) lastFocus = document.activeElement;
    state.openId = id;
    $("#modalBody").innerHTML = modalHTML(n);
    modal.hidden = false;
    document.body.style.overflow = "hidden";
    updateDocProgress(id);
    var sheet = $(".modal-sheet");
    setTimeout(function () { sheet.focus(); }, 20);
    /* 체크박스 이벤트 */
    $$('#modalBody input[data-doc]').forEach(function (cb) {
      cb.addEventListener("change", function () {
        saveDoc(id, +cb.getAttribute("data-doc"), cb.checked);
        updateDocProgress(id);
      });
    });
  }
  function closeModal() {
    if (modal.hidden) return;
    modal.hidden = true;
    document.body.style.overflow = "";
    state.openId = null;
    if (lastFocus && lastFocus.isConnected) lastFocus.focus();
    else $("#savedOnly").focus();
  }

  /* ── 토스트 ────────────────────────────────────── */
  var toastTimer = null;
  function toast(msg) {
    var el = $("#toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove("show"); }, 2600);
  }

  /* ── 알림(웹 푸시) ─────────────────────────────── */
  function b64uToBytes(v) {
    var b = atob(v.replace(/-/g, "+").replace(/_/g, "/")), arr = new Uint8Array(b.length);
    for (var i = 0; i < b.length; i++) arr[i] = b.charCodeAt(i);
    return arr;
  }
  function bytesToB64u(buf) {
    var bytes = new Uint8Array(buf), out = "";
    for (var i = 0; i < bytes.length; i++) out += String.fromCharCode(bytes[i]);
    return btoa(out).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  function pushSupported() {
    return ("serviceWorker" in navigator) && ("PushManager" in window) && ("Notification" in window) && window.isSecureContext !== false;
  }
  function sbRpc(fn, body) {
    return fetch(PUSH.SB_URL + "/rest/v1/rpc/" + fn, {
      method: "POST", cache: "no-store",
      headers: { "apikey": PUSH.SB_KEY, "Authorization": "Bearer " + PUSH.SB_KEY, "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });
  }
  /* 서버로 보내는 것: 고른 조건(구간·지역·개업일)과 관심/신청 완료 공고 id 뿐. 매출 금액·연락처는 보내지 않습니다. */
  function alertPayload() {
    var tr = storeJSON(LS.tracking, {}), saved = [], done = [];
    Object.keys(tr).forEach(function (id) { if (tr[id] === "done") done.push(id); else if (tr[id]) saved.push(id); });
    return {
      v: 2, site: "grant-radar",
      cond: { region: state.region, industry: state.industry, biz: state.biz, revenue: state.revenue, age: state.age, city: state.city, opened: state.opened },
      saved: saved.slice(0, 50), done: done.slice(0, 50), ts: Date.now()
    };
  }
  function alertSync() {
    var sub = PUSH.sub;
    if (!sub) return Promise.resolve(false);
    var targets = {}; targets.__grantradar = alertPayload();
    return sbRpc("push_upsert", {
      p_endpoint: sub.endpoint,
      p_p256dh: bytesToB64u(sub.getKey("p256dh")),
      p_auth: bytesToB64u(sub.getKey("auth")),
      p_targets: targets,
      p_keywords: [],
      p_ua: String(navigator.userAgent || "").slice(0, 180)
    }).then(function (r) { return r.ok; }).catch(function () { return false; });
  }
  function alertSyncSoon() {
    if (!PUSH.sub) return;
    clearTimeout(PUSH.timer);
    PUSH.timer = setTimeout(alertSync, 1200);
  }
  function updateAlertUI(msg) {
    var btn = $("#alertBtn"), st = $("#alertStatus");
    if (!btn) return;
    var on = !!PUSH.sub;
    btn.textContent = on ? "🔕 마감 알림 끄기" : "🔔 마감 알림 켜기 (무료)";
    btn.disabled = PUSH.busy || (!on && !pushSupported());
    if (msg) { st.textContent = msg; return; }
    if (on) st.textContent = "알림이 켜져 있어요. 조건이나 관심 공고를 바꾸면 알림 대상도 함께 바뀌어요.";
    else if (!pushSupported()) st.textContent = "이 브라우저는 웹 알림을 지원하지 않아요. Chrome·Edge·삼성 인터넷, 또는 홈 화면에 추가한 iPhone 사파리(iOS 16.4 이상)에서 켤 수 있어요.";
    else if (Notification.permission === "denied") st.textContent = "브라우저에서 이 사이트 알림이 차단돼 있어요. 주소창의 사이트 설정에서 알림을 '허용'으로 바꾼 뒤 다시 눌러 주세요.";
    else st.textContent = "알림이 꺼져 있어요. 누르면 브라우저 알림 권한을 묻고 바로 켜져요.";
  }
  function enableAlerts() {
    if (Notification.permission === "denied") return Promise.resolve("denied");
    return navigator.serviceWorker.register(PUSH.SW_URL, { scope: PUSH.SCOPE }).then(function (reg) {
      return Notification.requestPermission().then(function (perm) {
        if (perm !== "granted") return "denied";
        return reg.pushManager.getSubscription().then(function (sub) {
          return sub || reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64uToBytes(PUSH.VAPID) });
        }).then(function (sub) {
          PUSH.sub = sub;
          return alertSync().then(function (ok) {
            if (ok) return "on";
            /* 서버 등록에 실패하면 켜진 것처럼 두지 않는다 */
            PUSH.sub = null;
            return sub.unsubscribe().catch(function () {}).then(function () { return "save"; });
          });
        });
      });
    }).catch(function () { return "error"; });
  }
  function disableAlerts() {
    var sub = PUSH.sub;
    return sbRpc("push_delete", { p_endpoint: sub.endpoint }).then(function (r) {
      if (!r.ok) throw new Error("server");
      return sub.unsubscribe();
    }).then(function () {
      PUSH.sub = null;
      try { localStorage.removeItem(LS.alert); localStorage.removeItem(LS.pro); } catch (e) {}
      return "off";
    }).catch(function () { return "offfail"; });
  }
  function setupAlerts() {
    var btn = $("#alertBtn");
    if (!btn) return;
    btn.addEventListener("click", function () {
      if (PUSH.busy) return;
      PUSH.busy = true; updateAlertUI("처리 중이에요…");
      (PUSH.sub ? disableAlerts() : enableAlerts()).then(function (r) {
        PUSH.busy = false;
        var m = {
          on: "알림을 켰어요. 매일 오전 9시에 마감이 7일·3일·1일 남았거나 오늘 마감인 공고를 알려 드려요.",
          off: "알림을 껐어요. 서버에 저장된 구독 정보와 조건도 삭제했어요.",
          offfail: "알림을 끄지 못했어요. 잠시 후 다시 시도하거나 사이트 문의처로 연락해 주세요.",
          denied: "알림 권한이 허용되지 않았어요. 주소창의 사이트 설정에서 알림을 허용한 뒤 다시 눌러 주세요.",
          save: "알림 서버 등록에 실패해 켜지 않았어요. 잠시 후 다시 시도해 주세요.",
          error: "알림을 켜지 못했어요. 잠시 후 다시 시도해 주세요."
        }[r];
        updateAlertUI(m);
        toast(m);
      });
    });
    updateAlertUI();
    if (!pushSupported()) return;
    navigator.serviceWorker.getRegistration(PUSH.SCOPE).then(function (reg) {
      var expected = new URL(PUSH.SCOPE, location.origin).href;
      return reg && reg.scope === expected && reg.pushManager ? reg.pushManager.getSubscription() : null;
    }).then(function (sub) {
      PUSH.sub = sub || null;
      updateAlertUI();
      if (sub) alertSync();  /* 예전 구독도 지금 조건으로 한 번 맞춘다 */
    }).catch(function () {});
  }

  function tracking(id) { return storeJSON(LS.tracking, {})[id]; }

  function changeTracking(id, action) {
    var m = storeJSON(LS.tracking, {});
    if (action === "save") {
      if (m[id]) delete m[id]; else m[id] = "saved";
    } else if (m[id]) {
      m[id] = m[id] === "done" ? "saved" : "done";
    }
    storeJSONSet(LS.tracking, m);
    alertSyncSoon();
    renderAll(); openModal(id);
  }

  function exportDeadline(n) {
    if (!n || (!n.deadline && !n.deadlineDate)) return;
    function clean(v) {
      return String(v).replace(/\\/g, "\\\\").replace(/\r?\n/g,"\\n").replace(/[;,]/g,"\\$&");
    }
    function stamp(date) { return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, ""); }
    var start = n.deadline ? "DTSTART:" + stamp(new Date(n.deadline)) : "DTSTART;VALUE=DATE:" + n.deadlineDate.replace(/-/g, "");
    var lines = ["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Grant Radar//Deadline//KO","BEGIN:VEVENT",
      "UID:" + n.id + "@sw391011-png.github.io", "DTSTAMP:" + stamp(new Date()), start,
      "SUMMARY:" + clean("지원사업 마감 확인: " + n.title),
      "DESCRIPTION:" + clean("접수 상태·시각은 원문 확인. " + (n.deadlineNote || "")),
      "URL:" + n.sourceUrl, "END:VEVENT","END:VCALENDAR"];
    // Fold at byte limits; a continuation starts with a single space.
    var enc = new TextEncoder();
    var folded = lines.map(function (line) {
      var out = "", size = 0;
      for (var ch of line) {
        var bytes = enc.encode(ch).length;
        if (size + bytes > 75) { out += "\r\n "; size = 1; }
        out += ch; size += bytes;
      }
      return out;
    }).join("\r\n") + "\r\n";
    var url = URL.createObjectURL(new Blob([folded], {type: "text/calendar;charset=utf-8"}));
    var link = document.createElement("a");
    link.href = url; link.download = n.id + "-deadline.ics";
    link.click(); setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function renderSpecificFields() {
    var towns = Array.from(new Set(DATA.notices.filter(function (n) {
      return n.locality && n.regions.indexOf(state.region) !== -1;
    }).map(function (n) { return n.locality; }))).sort();
    var el = $("#citySelect");
    el.innerHTML = '<option value="">선택 안 함</option>' + towns.map(function (t) {
      return '<option value="' + esc(t) + '">' + esc(t) + '</option>';
    }).join("") + (towns.length ? '<option value="other">이 시·도 내 다른 지역</option>' : "");
    if (!towns.length || (state.city !== "other" && towns.indexOf(state.city) === -1)) state.city = "";
    el.value = state.city;
    el.disabled = !towns.length;
    $("#openedInput").value = state.opened;
    $("#revenue2025Input").value = state.revenue2025;
    $("#savedOnly").checked = state.savedOnly;
  }

  function setupTheme() {
    var btn = $("#themeBtn");
    if (!btn) return;
    var saved = storeGet(LS.theme);
    if (saved === "dark" || saved === "light") document.documentElement.setAttribute("data-theme", saved);
    function sync() {
      var dark = document.documentElement.getAttribute("data-theme") === "dark" ||
        (!document.documentElement.getAttribute("data-theme") && window.matchMedia("(prefers-color-scheme: dark)").matches);
      btn.querySelector(".theme-ico").textContent = dark ? "☀️" : "🌙";
      btn.querySelector(".theme-txt").textContent = dark ? "라이트" : "다크";
      btn.setAttribute("aria-label", dark ? "라이트 모드로 전환" : "다크 모드로 전환");
    }
    sync();
    btn.addEventListener("click", function () {
      var dark = document.documentElement.getAttribute("data-theme") === "dark" ||
        (!document.documentElement.getAttribute("data-theme") && window.matchMedia("(prefers-color-scheme: dark)").matches);
      var next = dark ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      storeSet(LS.theme, next);
      sync();
    });
  }

  /* ── 이벤트 바인딩 ─────────────────────────────── */
  function onChipClick(ev) {
    var btn = ev.target.closest(".chip");
    if (!btn) return;
    var dim = btn.getAttribute("data-dim"), val = btn.getAttribute("data-val");
    if (!dim) return;
    if (dim === "region" && state.region !== val) state.city = "";
    state[dim] = val;
    saveCond();
    renderAll();
  }

  function selectType(cat) { state.type = cat; renderAll(); }

  function bind() {
    ["regionChips", "industryChips", "bizChips", "revenueChips", "ageChips"].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.addEventListener("click", onChipClick);
    });
    $("#typeTabs").addEventListener("click", function (ev) {
      var tab = ev.target.closest(".tab"); if (tab) selectType(tab.getAttribute("data-cat"));
    });
    $("#sortSel").addEventListener("change", function () { state.sort = this.value; renderAll(); });
    var kwIn = $("#keywordInput");
    if (kwIn) kwIn.addEventListener("input", function () { state.keyword = this.value || ""; renderAll(); });
    var pChips = $("#presetChips");
    if (pChips) pChips.addEventListener("click", function (ev) {
      var b = ev.target.closest(".preset-chip"); if (!b) return;
      var p = PRESETS.filter(function (x) { return x.id === b.getAttribute("data-preset"); })[0];
      if (!p) return;
      applyCond(p.cond);
      $$("#presetChips .preset-chip").forEach(function (x) { x.classList.toggle("is-on", x === b); });
      toast("프리셋 '" + p.label.replace(/^\S+\s/, "") + "' 조건을 적용했어요.");
    });
    var pSave = $("#presetSave");
    if (pSave) pSave.addEventListener("click", function () {
      var name = ($("#presetName").value || "").trim();
      if (!name) { toast("프리셋 이름을 먼저 적어 주세요."); $("#presetName").focus(); return; }
      var list = storeJSON(LS.presets, []);
      if (!Array.isArray(list)) list = [];
      list = list.filter(function (x) { return x && x.name !== name; });
      list.unshift({ name: name.slice(0, 20), cond: currentCond() });
      storeJSONSet(LS.presets, list.slice(0, 10));
      $("#presetName").value = "";
      renderPresets();
      toast("내 조건 프리셋 '" + name + "'을 저장했어요.");
    });
    var myP = $("#myPresets");
    if (myP) myP.addEventListener("click", function (ev) {
      var load = ev.target.closest("[data-mine]"), del = ev.target.closest("[data-minedel]");
      var list = storeJSON(LS.presets, []);
      if (!Array.isArray(list)) list = [];
      if (load) {
        var p = list[Number(load.getAttribute("data-mine"))];
        if (p) { applyCond(p.cond); toast("저장한 프리셋 '" + p.name + "'을 불러왔어요."); }
      } else if (del) {
        var i = Number(del.getAttribute("data-minedel"));
        var nm = list[i] ? list[i].name : "";
        list.splice(i, 1);
        storeJSONSet(LS.presets, list);
        renderPresets();
        toast("프리셋 '" + nm + "'을 삭제했어요.");
      }
    });
    $("#showExpired").addEventListener("change", function () { state.showExpired = this.checked; renderAll(); });
    $("#resetBtn").addEventListener("click", function () {
      state.region = "all"; state.industry = "all"; state.biz = "all"; state.revenue = "all"; state.age = "all"; state.type = "all"; state.city = ""; state.opened = ""; state.revenue2025 = ""; state.savedOnly = false;
      saveCond(); renderAll(); toast("조건을 초기화했습니다.");
    });
    $("#emptyReset").addEventListener("click", function () {
      state.region = "all"; state.industry = "all"; state.biz = "all"; state.revenue = "all"; state.age = "all"; state.type = "all"; state.city = ""; state.opened = ""; state.revenue2025 = ""; state.savedOnly = false; state.showExpired = false;
      $("#showExpired").checked = false;
      saveCond(); renderAll();
    });
    $("#featureOpen").addEventListener("click", function () { openModal("voucher-2026"); });
    /* 카드/보드에서 상세 열기 (위임) */
    document.addEventListener("click", function (ev) {
      var op = ev.target.closest("[data-open]");
      if (op) { ev.preventDefault(); openModal(op.getAttribute("data-open")); return; }
      var card = ev.target.closest(".card");
      if (card && !ev.target.closest("a") && !ev.target.closest("button")) openModal(card.getAttribute("data-id"));
    });
    document.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape") { closeModal(); return; }
      var card = ev.target.closest && ev.target.closest(".card");
      if (card && ev.target === card && (ev.key === "Enter" || ev.key === " ")) { ev.preventDefault(); openModal(card.getAttribute("data-id")); return; }
      /* 모달 포커스 트랩 */
      if (!modal.hidden && ev.key === "Tab") {
        var f = $$('a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])', modal).filter(function (el) { return el.offsetParent !== null; });
        if (!f.length) return;
        var first = f[0], last = f[f.length - 1];
        if (ev.shiftKey && document.activeElement === first) { ev.preventDefault(); last.focus(); }
        else if (!ev.shiftKey && document.activeElement === last) { ev.preventDefault(); first.focus(); }
      }
    });
    $("#modalClose").addEventListener("click", closeModal);
    $("#modalBackdrop").addEventListener("click", closeModal);
    $("#citySelect").addEventListener("change", function () { state.city = this.value; saveCond(); renderAll(); });
    $("#openedInput").addEventListener("change", function () { state.opened = this.value; saveCond(); renderAll(); });
    $("#revenue2025Input").addEventListener("change", function () {
      state.revenue2025 = /^\d{1,13}$/.test(this.value) ? this.value : "";
      saveCond(); renderAll();
    });
    $("#savedOnly").addEventListener("change", function () { state.savedOnly = this.checked; state.type = "all"; renderAll(); });
    $("#modalBody").addEventListener("click", function (e) {
      var btn = e.target.closest("[data-track]");
      if (!btn || !state.openId) return;
      var action = btn.getAttribute("data-track");
      if (action === "calendar") exportDeadline(noticeById(state.openId));
      else changeTracking(state.openId, action);
    });
  }

  /* ── 시작 ──────────────────────────────────────── */
  function init() {
    loadCond();
    /* 잘못된 저장값 방어 */
    var valid = function (list, id) { return list.some(function (x) { return x.id === id; }); };
    if (!valid(DATA.regions, state.region)) state.region = "all";
    if (!valid(DATA.industries.map(function (x) { return x; }).concat([{ id: "all" }]), state.industry)) state.industry = "all";
    if (!valid(DATA.bizforms.concat([{ id: "all" }]), state.biz)) state.biz = "all";
    if (!valid(DATA.revenueBands.concat([{ id: "all" }]), state.revenue)) state.revenue = "all";
    if (!valid(DATA.ageBands.concat([{ id: "all" }]), state.age)) state.age = "all";
    $("#sortSel").value = state.sort;
    $("#showExpired").checked = state.showExpired;
    setupTheme();
    bind();
    renderAll();
    setupAlerts();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
