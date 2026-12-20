/* 지원금 레이더 PRO — app.js (2026-12)
 * · 공식 공고 데이터(data.js)를 조건별로 필터·정렬하고, 상세 시트·서류 체크리스트·알림 신청을 처리합니다.
 * · 조건·체크리스트·알림 상태는 이 브라우저(localStorage)에만 저장됩니다.
 * · 웹 푸시를 켜면 조건이 랭킹킹·약체크와 같은 Supabase push_upsert에 __grantradar 키로 등록됩니다.
 */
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
    pro: "grant_radar_pro_v1"
  };

  /* 랭킹킹·약체크와 같은 공용 Supabase 프로젝트와 VAPID 공개키 (개인키는 저장소에 없음) */
  var PUSH = {
    SB_URL: "https://tzhbjhojehlomjwqyufi.supabase.co",
    SB_KEY: "sb_publishable_pirg3EnA1JhTNSN9CVRE7g_MhNz2Niu",
    VAPID: "BIlMIsYhidvdvKsOifRRdZHU-nYyg6dhDDFypev13SxOeqogMPWwFvPXHvMTseKVaNpcb11pMnKB31k7fnafwI0",
    SW_URL: "./sw.js",
    SCOPE: "/grant-radar/",
    sub: null,
    reg: null,
    timer: null,
    busy: false
  };

  var state = {
    region: "all",
    industry: "all",
    biz: "all",
    revenue: "all",
    age: "all",
    type: "all",
    sort: "urgent",
    showExpired: false,
    openId: null
  };

  var alertState = { plan: "free", contact: "", ts: null };  /* 서버(푸시)에 등록된 알림 상태 */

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
  /* 마감일이 날짜만 확정된 공고(23:59:59로 둔 값)는 시각을 보여주지 않고 날짜만 표시 */
  function fmtDeadline(iso) {
    if (!iso) return "";
    var t = kstShift(iso);
    if (t.getUTCHours() === 23 && t.getUTCMinutes() === 59) return fmtDate(iso);
    return fmtDateTime(iso);
  }
  function wonShort(n) {
    if (n == null) return "";
    var man = Math.round(n / 10000);
    if (man >= 10000) {
      var eok = Math.floor(man / 10000), rem = man % 10000;
      return eok + "억" + (rem ? " " + rem.toLocaleString("ko-KR") + "만" : "") + "원";
    }
    return man.toLocaleString("ko-KR") + "만원";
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
    var now = new Date();
    if (!n.deadline) {
      /* 마감일 없이 '예산 소진시까지'인 공고도 사업 연도(until)가 끝나면 마감으로 본다 */
      if (n.until && now.getTime() > new Date(n.until).getTime()) return { status: "expired", label: "마감", cls: "d-over", days: null };
      return { status: "open", label: "상시", cls: "d-open", days: null };
    }
    var dl = new Date(n.deadline);
    if (now.getTime() > dl.getTime()) return { status: "expired", label: "마감", cls: "d-over", days: null };
    var days = dayNum(kstDateKey(dl)) - dayNum(kstDateKey(now));
    if (days <= 0) return { status: "today", label: "D-DAY", cls: "d-hot", days: 0 };
    var cls = days <= 3 ? "d-hot" : (days <= 7 ? "d-soon" : "d-normal");
    return { status: "open", label: "D-" + days, cls: cls, days: days };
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
  }
  function saveCond() {
    storeJSONSet(LS.cond, { region: state.region, industry: state.industry, biz: state.biz, revenue: state.revenue, age: state.age });
  }
  function savedAlert() {
    var a = storeJSON(LS.alert, null);
    if (a && typeof a === "object") {
      alertState.plan = a.plan || "free";
      alertState.contact = a.contact || "";
      alertState.ts = a.ts || null;
    }
  }

  /* ── 매칭 로직 ───────────────────────────────────── */
  /* 개업일 기준(openedBefore)이 있는 공고는 오늘(KST) 기준으로 필요한 최소 업력을 계산한다.
   * 예: 개업일 2025.12.31. 이전 → 2026-12-20에는 약 0.97년이면 대상이므로 '1년 미만'에도 나온다. */
  function minAgeYears(n) {
    if (n.openedBefore) {
      var days = dayNum(kstDateKey(new Date())) - dayNum(n.openedBefore);
      return Math.max(0, days / 365.25);
    }
    return n.ageMin == null ? 0 : n.ageMin;
  }
  var DIMS = ["region", "industry", "biz", "revenue", "age"];
  function matchesDim(n, dim, val) {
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
      var ab = null; DATA.ageBands.forEach(function (b) { if (b.id === val) ab = b; });
      if (ab) {
        var amin = minAgeYears(n);
        if (ab.max != null && ab.max <= amin) return false;
        if (n.ageMax != null && ab.min >= n.ageMax) return false;
      }
      return true;
    }
    return true;
  }
  function matchesCond(n) {
    for (var i = 0; i < DIMS.length; i++) { if (!matchesDim(n, DIMS[i], state[DIMS[i]])) return false; }
    return true;
  }
  function countFor(dim, val) {
    return DATA.notices.filter(function (n) {
      if (ddayInfo(n).status === "expired") return false;
      for (var i = 0; i < DIMS.length; i++) {
        var d = DIMS[i];
        if (!matchesDim(n, d, d === dim ? val : state[d])) return false;
      }
      return true;
    }).length;
  }

  function urgencyKey(n) {
    var d = ddayInfo(n);
    if (d.status === "expired") return 3e15 + new Date(n.deadline || n.until).getTime();
    if (!n.deadline) return 2e15 + (n.amount ? -n.amount : 0);
    return new Date(n.deadline).getTime();
  }
  function sortList(list) {
    return list.slice().sort(function (a, b) {
      if (state.sort === "amount") return (b.amount == null ? -1 : b.amount) - (a.amount == null ? -1 : a.amount);
      if (state.sort === "latest") return (b.start ? new Date(b.start).getTime() : 0) - (a.start ? new Date(a.start).getTime() : 0);
      return urgencyKey(a) - urgencyKey(b);
    });
  }

  /* ── 필터 칩 렌더 ───────────────────────────────── */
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
    var open = DATA.notices.filter(function (n) { var d = ddayInfo(n); return d.status !== "expired"; });
    var soon = open.filter(function (n) { var d = ddayInfo(n); return d.days != null && d.days <= 7; });
    var free = open.filter(function (n) { return n.category !== "loan" && !n.paid; });
    var loan = open.filter(function (n) { return n.category === "loan"; });
    $("#heroTotal").textContent = DATA.notices.length;
    $("#statOpen").textContent = open.length;
    $("#statSoon").textContent = soon.length;
    $("#statFree").textContent = free.length;
    $("#statLoan").textContent = loan.length;

    var urgent = sortList(open.filter(function (n) { return n.deadline; })).slice(0, 4);
    $("#urgentCount").textContent = open.filter(function (n) { var d = ddayInfo(n); return d.days != null && d.days <= 7; }).length;
    $("#urgentList").innerHTML = urgent.map(function (n) {
      var d = ddayInfo(n);
      var cls = d.cls === "d-hot" ? "" : (d.cls === "d-soon" ? " soon" : " open");
      return '<li><button type="button" class="bu-item" data-open="' + n.id + '"><span class="bu-dday' + cls + '">' + d.label + '</span><span class="bu-name">' + esc(n.title) + '</span></button></li>';
    }).join("");

    var f = noticeById("voucher-2026");
    if (f) {
      var fd = ddayInfo(f);
      var el = $("#featureDday");
      el.textContent = fd.label;
      if (fd.status === "expired") {
        $(".fc-tag").textContent = "접수 마감된 공고입니다";
        el.style.opacity = ".7";
      }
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
    var open = list.filter(function (n) { return ddayInfo(n).status !== "expired"; });
    var soon = open.filter(function (n) { var d = ddayInfo(n); return d.days != null && d.days <= 7; });
    var freeSum = 0, loanSum = 0, freeCnt = 0, loanCnt = 0;
    open.forEach(function (n) {
      if (n.category === "loan") { loanCnt++; if (n.amount) loanSum += n.amount; }
      else if (!n.paid) { freeCnt++; if (n.amount) freeSum += n.amount; }
    });
    var freeBig = freeCnt === 0 ? "해당 없음" : (freeSum ? "최대 " + wonShort(freeSum) : "금액 공고문 확인");
    var loanBig = loanCnt === 0 ? "해당 없음" : (loanSum ? "최대 " + wonShort(loanSum) : "한도 공고문 확인");
    var freeEm = freeCnt === 0 ? "이 조건에는 무상 지원 공고가 없습니다" : ("바우처·현금·설비·교육 " + freeCnt + "건 · 갚지 않아도 되는 지원");
    var loanEm = loanCnt === 0 ? "이 조건에는 융자(대출) 공고가 없습니다" : "대출 · 상환 의무 있음 (무상 지원금 아님)";
    var html = '<div class="summary-main">' +
      '<div class="sum-count"><strong>' + list.length + '</strong><span>건 매칭 (조건 ' + matched + '건 중)</span></div>' +
      '<ul class="sum-facts">' +
        '<li><span>지금 신청 가능</span><b>' + open.length + '건</b><em>마감 전 공고 기준</em></li>' +
        '<li><span>7일 내 마감</span><b>' + soon.length + '건</b><em>D-7 이내 · 서둘러 확인</em></li>' +
        '<li class="free"><span>무상 지원 상한 합계</span><b>' + freeBig + '</b><em>' + freeEm + '</em></li>' +
        '<li class="loan"><span>정책자금 융자 한도 합계</span><b>' + loanBig + '</b><em>' + loanEm + '</em></li>' +
      '</ul></div>' +
      '<p class="sum-note">※ 금액은 각 공고문에 적힌 최대 한도를 단순 합산한 참고값입니다. 여러 공고를 동시에 받는 것을 보장하지 않으며, 공고별 중복 수혜 제한·자부담·심사 결과에 따라 달라집니다. 선정·수령 여부는 사업 수행기관이 판단합니다.</p>';
    $("#resultSummary").innerHTML = html;
  }

  /* ── 카드 ──────────────────────────────────────── */
  function regionText(n) {
    if (n.regions.indexOf("전국") !== -1) return "전국";
    return n.regions.map(function (r) { return labelOf(DATA.regions, r); }).join("·");
  }
  function cardHTML(n) {
    var cat = DATA.categories[n.category];
    var d = ddayInfo(n);
    var expired = d.status === "expired";
    var loan = n.category === "loan";
    var deadlineTxt = n.deadline ? ("~ " + fmtDeadline(n.deadline)) : (n.deadlineNote || "상시");
    return '<article class="card cat-' + n.category + (expired ? " is-expired" : "") + (n.featured ? " is-featured" : "") + ((loan || n.paid) ? " has-flag" : "") + '" data-id="' + n.id + '" tabindex="0" aria-label="' + esc(n.title) + ' 상세 보기">' +
      (loan ? '<span class="card-flag">대출 · 상환 필요</span>' : (n.paid ? '<span class="card-flag paid">유료 · 무상 지원 아님</span>' : '')) +
      '<div class="card-top">' +
        '<span class="badge cat">' + esc(cat.label) + '</span>' +
        '<span class="badge dday ' + d.cls + '">' + d.label + '</span>' +
      '</div>' +
      '<h3 class="card-title">' + esc(n.title) + '</h3>' +
      '<p class="card-org">' + esc(n.org) + ' · ' + esc(n.operator) + '</p>' +
      '<div class="card-amount"><strong>' + esc(n.amountLabel) + '</strong>' + (loan ? '<span>융자(대출) · 상환 의무 있음</span>' : (n.amountNote ? '<span>' + esc(n.amountNote) + '</span>' : '')) + '</div>' +
      '<p class="card-target">' + esc(n.target) + '</p>' +
      '<div class="card-meta">' +
        '<span class="meta-pill">📍 ' + esc(regionText(n)) + '</span>' +
        '<span class="meta-pill">🗓 ' + esc(deadlineTxt) + '</span>' +
      '</div>' +
      '<div class="card-foot">' +
        '<button type="button" class="btn ghost sm detail-btn" data-open="' + n.id + '">자세히 보기</button>' +
        (n.applyUrl
          ? '<a class="card-link" href="' + esc(n.applyUrl) + '" target="_blank" rel="noopener noreferrer">공식 신청 →</a>'
          : '<button type="button" class="card-link" data-open="' + n.id + '">신청 방법 →</button>') +
      '</div>' +
    '</article>';
  }

  function computeView() {
    var condMatched = DATA.notices.filter(matchesCond);
    /* 타입 탭 카운트: 조건 + 만료 토글 반영, 타입 필터만 빼고 */
    var base = condMatched.filter(function (n) { return state.showExpired || ddayInfo(n).status !== "expired"; });
    var list = base.filter(function (n) { return state.type === "all" || n.category === state.type; });
    list = sortList(list);
    return { condMatched: condMatched, base: base, list: list };
  }

  function renderAll() {
    var v = computeView();
    renderChips();
    renderTabs(v.base);
    renderSummary(v.base.length, v.list);
    renderHero();
    renderCondBox();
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
    var endTxt = n.deadline ? fmtDeadline(n.deadline) : (n.deadlineNote || "상시");
    var period = startTxt ? (startTxt + " ~ " + endTxt) : endTxt;
    var h = '';
    h += '<div class="m-badges">' +
      '<span class="badge cat-' + n.category + '">' + esc(cat.label) + '</span>' +
      '<span class="badge dday ' + d.cls + '">' + d.label + '</span>' +
      (n.badge ? '<span class="badge" style="background:var(--surface-3);color:var(--ink-2);border-color:var(--line)">' + esc(n.badge) + '</span>' : '') +
      (loan ? '<span class="badge" style="background:var(--red);color:#fff;border-color:var(--red)">대출 · 상환 필요</span>' : '') +
      (n.paid ? '<span class="badge" style="background:var(--surface-3);color:var(--ink-2);border-color:var(--line)">유료 · 무상 지원 아님</span>' : '') +
      '</div>';
    h += '<h2 id="mTitle">' + esc(n.title) + '</h2>';
    h += '<p class="m-org">' + esc(n.org) + ' · ' + esc(n.operator) + '</p>';
    h += '<div class="m-amount' + (loan ? " loan" : "") + '">' +
      (loan ? '<span class="m-loan-flag">정책자금 융자(대출) — 무상 지원금이 아닙니다</span>' : '') +
      '<strong>' + esc(n.amountLabel) + '</strong>' +
      (n.amountNote ? '<p>' + esc(n.amountNote) + '</p>' : '') + '</div>';
    h += '<dl class="m-facts">' +
      '<div><dt>지원 유형</dt><dd>' + esc(cat.label) + (loan ? ' · 대출' : '') + '</dd></div>' +
      '<div><dt>신청 기간</dt><dd>' + esc(period) + '</dd></div>' +
      '<div><dt>마감 안내</dt><dd>' + esc(n.deadlineNote || "공고문 확인") + '</dd></div>' +
      '<div><dt>지원 지역</dt><dd>' + esc(regionText(n)) + '</dd></div>' +
      '<div><dt>문의처</dt><dd>' + esc(n.contact) + '</dd></div>' +
      '<div><dt>공고 확인일</dt><dd>' + esc(DATA.verifiedLabel) + '</dd></div>' +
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
      (n.applyUrl ? '<a class="btn primary' + (loan ? " loan-cta" : "") + '" href="' + esc(n.applyUrl) + '" target="_blank" rel="noopener noreferrer">' + esc(n.applyLabel || "공식 신청 페이지") + ' →</a>' : '') +
      '<a class="btn ghost" href="' + esc(n.sourceUrl) + '" target="_blank" rel="noopener noreferrer">' + esc(n.sourceLabel || "공고 원문 보기") + ' →</a>' +
      '</div>';
    h += '<p class="m-legal">' + esc(DATA.legalLine) + '</p>';
    h += '<p class="m-verified">공고 원문 확인일 ' + esc(DATA.verifiedLabel) + ' · 금액·마감일은 변경될 수 있으니 신청 전 원문을 다시 확인하세요.</p>';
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
    lastFocus = document.activeElement;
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
    if (lastFocus && lastFocus.focus) { try { lastFocus.focus(); } catch (e) {} }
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
  function b64uToBytes(s) {
    var b = atob(s.replace(/-/g, "+").replace(/_/g, "/")), arr = new Uint8Array(b.length);
    for (var i = 0; i < b.length; i++) arr[i] = b.charCodeAt(i);
    return arr;
  }
  function bytesToB64u(buf) {
    var bytes = new Uint8Array(buf), s = "";
    for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  function pushSupported() {
    return ("serviceWorker" in navigator) && ("PushManager" in window) && ("Notification" in window) && window.isSecureContext !== false;
  }
  function sbPost(fn, body) {
    return fetch(PUSH.SB_URL + "/rest/v1/rpc/" + fn, {
      method: "POST", cache: "no-store",
      headers: { "apikey": PUSH.SB_KEY, "Authorization": "Bearer " + PUSH.SB_KEY, "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify(body)
    });
  }
  function alertPayload() {
    return {
      v: 1,
      site: "grant-radar",
      plan: alertState.plan || "free",
      cond: { region: state.region, industry: state.industry, biz: state.biz, revenue: state.revenue, age: state.age },
      contact: alertState.contact || "",
      ts: Date.now()
    };
  }
  function pushKeywords() {
    var out = [];
    if (state.region !== "all") out.push("지역:" + labelOf(DATA.regions, state.region));
    if (state.industry !== "all") out.push("업종:" + labelOf(DATA.industries, state.industry));
    if (state.biz !== "all") out.push("형태:" + labelOf(DATA.bizforms, state.biz));
    return out.slice(0, 8);
  }
  function pushSync() {
    var sub = PUSH.sub;
    if (!sub) return Promise.resolve(false);
    var targets = {}; targets["__grantradar"] = alertPayload();
    return sbPost("push_upsert", {
      p_endpoint: sub.endpoint,
      p_p256dh: bytesToB64u(sub.getKey("p256dh")),
      p_auth: bytesToB64u(sub.getKey("auth")),
      p_targets: targets,
      p_keywords: pushKeywords(),
      p_ua: String(navigator.userAgent || "").slice(0, 180)
    }).then(function (r) { return r.ok; }).catch(function () { return false; });
  }
  function pushSyncSoon() {
    if (!PUSH.sub) return;
    clearTimeout(PUSH.timer);
    PUSH.timer = setTimeout(function () { pushSync(); }, 1200);
  }
  function refreshPushSub() {
    if (!pushSupported() || !navigator.serviceWorker.getRegistration) return Promise.resolve(null);
    return navigator.serviceWorker.getRegistration(PUSH.SCOPE).then(function (reg) {
      PUSH.reg = reg || null;
      return reg ? reg.pushManager.getSubscription() : null;
    }).then(function (sub) {
      PUSH.sub = sub || null;
      updateAlertUI();
      return PUSH.sub;
    }).catch(function () { PUSH.sub = null; updateAlertUI(); return null; });
  }
  function enablePush() {
    if (PUSH.busy) return Promise.resolve({ ok: false, reason: "busy" });
    if (!pushSupported()) return Promise.resolve({ ok: false, reason: "unsupported" });
    if (Notification.permission === "denied") return Promise.resolve({ ok: false, reason: "denied" });
    PUSH.busy = true;
    return navigator.serviceWorker.register(PUSH.SW_URL, { scope: PUSH.SCOPE })
      .then(function (reg) {
        PUSH.reg = reg;
        return Notification.requestPermission().then(function (perm) {
          if (perm !== "granted") return { ok: false, reason: "permission" };
          return reg.pushManager.getSubscription().then(function (sub) {
            if (sub) return sub;
            return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64uToBytes(PUSH.VAPID) });
          }).then(function (sub) {
            PUSH.sub = sub;
            return pushSync().then(function (ok) { return { ok: !!ok, reason: ok ? "" : "save" }; });
          });
        });
      })
      .catch(function (e) { return { ok: false, reason: String((e && e.name) || e || "error") }; })
      .then(function (res) { PUSH.busy = false; updateAlertUI(); return res; });
  }
  function disablePush() {
    var sub = PUSH.sub;
    if (!sub) return Promise.resolve(true);
    PUSH.busy = true;
    var del = sbPost("push_delete", { p_endpoint: sub.endpoint }).catch(function () {});
    return del.then(function () { return sub.unsubscribe().catch(function () { return false; }); })
      .then(function () {
        PUSH.sub = null; PUSH.busy = false;
        alertState.plan = "free"; alertState.ts = null;
        storeJSONSet(LS.alert, { plan: "free", contact: alertState.contact, ts: null });
        updateAlertUI();
        return true;
      }).catch(function () { PUSH.busy = false; updateAlertUI(); return false; });
  }

  function condTag(label, val) {
    return '<span class="cond-tag' + (val !== "all" ? " on" : "") + '">' + esc(label) + '</span>';
  }
  function renderCondBox() {
    var rb = null, ab = null;
    DATA.revenueBands.forEach(function (b) { if (b.id === state.revenue) rb = b; });
    DATA.ageBands.forEach(function (b) { if (b.id === state.age) ab = b; });
    var html = '<p class="cb-title">현재 내 조건 (진단 결과 그대로 저장됩니다)</p><div class="cond-tags">' +
      condTag("지역: " + labelOf(DATA.regions, state.region), state.region) +
      condTag("업종: " + (state.industry === "all" ? "전체" : labelOf(DATA.industries, state.industry)), state.industry) +
      condTag("형태: " + (state.biz === "all" ? "전체" : labelOf(DATA.bizforms, state.biz)), state.biz) +
      condTag("매출: " + (rb ? rb.label : "전체"), state.revenue) +
      condTag("연차: " + (ab ? ab.label : "전체"), state.age) +
      '</div>';
    $("#condBox").innerHTML = html;
  }

  function updateAlertUI() {
    var on = !!PUSH.sub;
    $("#pushBtnLabel").textContent = on ? "알림 끄기" : "무료 알림 받기 (원탭)";
    var st = $("#pushState");
    var fb = $("#pushFallback");
    if (on) {
      st.className = "ac-state ok";
      st.textContent = "🔔 알림이 켜져 있습니다. 조건이 바뀌면 새 조건으로 자동 동기화됩니다.";
      fb.hidden = true;
    } else if (!pushSupported()) {
      st.className = "ac-state";
      st.textContent = "이 브라우저는 웹 푸시를 지원하지 않습니다.";
      fb.hidden = false;
      fb.textContent = "Chrome·Edge(PC/안드로이드) 등 웹 푸시를 지원하는 브라우저에서 다시 열면 원탭으로 켤 수 있어요. 지금 선택한 조건은 이 기기에 저장됩니다.";
    } else if (window.Notification && Notification.permission === "denied") {
      st.className = "ac-state err";
      st.textContent = "이 브라우저에서 알림 권한이 차단되어 있습니다.";
      fb.hidden = false;
      fb.textContent = "주소창 왼쪽 사이트 설정 → 알림 → '허용'으로 바꾼 뒤 다시 눌러 주세요. 조건은 이 기기에 저장됩니다.";
    } else {
      st.className = "ac-state";
      st.textContent = "아직 알림이 꺼져 있습니다. 버튼을 누르면 브라우저 알림 권한만 확인하고 바로 켜집니다.";
      fb.hidden = true;
    }
  }

  function handlePushBtn() {
    if (PUSH.sub) {
      disablePush().then(function () { toast("알림을 껐습니다."); });
      return;
    }
    enablePush().then(function (res) {
      if (res.ok) {
        alertState.ts = Date.now();
        storeJSONSet(LS.alert, { plan: alertState.plan || "free", contact: alertState.contact || "", ts: alertState.ts });
        toast("알림을 켰습니다. 내 조건이 알림 서버에 등록됐어요.");
      } else if (res.reason === "denied" || res.reason === "permission") {
        toast("알림 권한이 허용되지 않았습니다. 브라우저 사이트 설정에서 알림을 허용해 주세요.");
      } else if (res.reason === "unsupported") {
        toast("이 브라우저에서는 웹 푸시를 켤 수 없어요. 조건은 이 기기에 저장됩니다.");
      } else if (res.reason === "busy") {
        return;
      } else {
        toast("알림 등록에 실패했습니다. 잠시 후 다시 시도해 주세요.");
      }
      updateAlertUI();
    });
  }

  /* ── PRO 사전 신청 ──────────────────────────────── */
  function validContact(s) {
    if (!s) return true;
    if (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s)) return true;
    if (/^0\d{1,2}-?\d{3,4}-?\d{4}$/.test(s.replace(/\s/g, ""))) return true;
    return false;
  }
  function handleProSubmit(ev) {
    ev.preventDefault();
    var input = $("#proContact"), agree = $("#proAgree"), st = $("#proState");
    var contact = (input.value || "").trim();
    if (!agree.checked) {
      st.className = "ac-state err";
      st.textContent = "안내 연락 동의에 체크해 주세요.";
      agree.focus();
      return;
    }
    if (!validContact(contact)) {
      st.className = "ac-state err";
      st.textContent = "이메일 또는 휴대폰 번호 형식을 확인해 주세요.";
      input.focus();
      return;
    }
    var prev = { plan: alertState.plan, contact: alertState.contact, ts: alertState.ts };
    alertState.plan = "pro";
    alertState.contact = contact;
    alertState.ts = Date.now();

    var finish = function (registered) {
      if (registered) {
        storeJSONSet(LS.pro, { contact: contact, ts: alertState.ts, sent: true, cond: { region: state.region, industry: state.industry, biz: state.biz, revenue: state.revenue, age: state.age } });
        storeJSONSet(LS.alert, { plan: "pro", contact: contact, ts: alertState.ts });
        st.className = "ac-state ok";
        st.textContent = "PRO 사전 신청이 접수되었습니다. 결제는 아직 진행하지 않으며, 정식 오픈 시 등록한 연락처로 안내드립니다.";
        toast("PRO 사전 신청이 접수되었습니다.");
      } else {
        /* 서버에 등록되지 않았으면 접수된 것처럼 보이지 않게 되돌린다 */
        alertState.plan = prev.plan; alertState.contact = prev.contact; alertState.ts = prev.ts;
        st.className = "ac-state err";
        st.textContent = "아직 접수되지 않았습니다. PRO 사전 신청은 웹 알림과 함께 등록되므로, 브라우저 알림 권한을 허용한 뒤 다시 신청해 주세요. 웹 푸시를 지원하지 않는 브라우저라면 Chrome·Edge에서 다시 열어 주세요.";
        toast("사전 신청이 접수되지 않았습니다. 알림 권한을 허용해 주세요.");
      }
      updateAlertUI();
    };

    if (PUSH.sub) {
      pushSync().then(function (ok) { finish(!!ok); });
    } else {
      enablePush().then(function (res) {
        if (res && res.ok) { finish(true); return; }
        if (res && res.reason === "busy") return;
        finish(false);
        updateAlertUI();
      });
    }
  }

  /* ── 테마 ──────────────────────────────────────── */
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
    state[dim] = val;
    saveCond();
    renderAll();
    pushSyncSoon();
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
    $("#showExpired").addEventListener("change", function () { state.showExpired = this.checked; renderAll(); });
    $("#resetBtn").addEventListener("click", function () {
      state.region = "all"; state.industry = "all"; state.biz = "all"; state.revenue = "all"; state.age = "all"; state.type = "all";
      saveCond(); renderAll(); pushSyncSoon(); toast("조건을 초기화했습니다.");
    });
    $("#emptyReset").addEventListener("click", function () {
      state.region = "all"; state.industry = "all"; state.biz = "all"; state.revenue = "all"; state.age = "all"; state.type = "all"; state.showExpired = true;
      $("#showExpired").checked = true;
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
      if (card && (ev.key === "Enter" || ev.key === " ")) { ev.preventDefault(); openModal(card.getAttribute("data-id")); return; }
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
    $("#pushBtn").addEventListener("click", handlePushBtn);
    $("#proForm").addEventListener("submit", handleProSubmit);
  }

  /* ── 시작 ──────────────────────────────────────── */
  function init() {
    loadCond();
    savedAlert();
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
    updateAlertUI();
    refreshPushSub().then(function (sub) {
      if (sub) pushSync();  /* 조건을 최신 상태로 한 번 동기화 */
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
