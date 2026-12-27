/* 랭킹킹 — events.js
   「진행중 이벤트」 — rankingking/data/events.json 을 불러와 랭킹킹 안에서 보여줍니다.
   - 이벤트 기간(expires_at, KST)이 지난 항목은 자동 숨김 (기본값)
   - 카테고리·이벤트 유형 필터, 마감 임박순/최신순/브랜드순 정렬
   - 각 몰 랭킹에서 mall_ids 가 정확히 일치하는 진행 중 이벤트만 안내 띠 표시 (오매칭 금지) */
(function () {
  "use strict";

  var DATA_URLS = ["data/events.json", "/rankingking/data/events.json"];
  var CAT_ORDER = ["편의점·마트", "카페·간식", "뷰티·리빙", "쇼핑·패션", "테크·콘텐츠", "페이·적립"];
  var TYPE_ORDER = ["사은품·증정", "경품·응모", "출석·적립", "기획전·특가", "사전예약"];

  /* 몰 랭킹 → 관련 이벤트 띠 배너. events.json 의 mall_ids 에 그 몰 키가 정확히 있을 때만 매칭한다. */
  var MALL_LABEL = {
    emart: "이마트", oliveyoung: "올리브영", naver: "네이버", musinsa: "무신사", kurly: "마켓컬리",
    kakao: "카카오", daiso: "다이소", uniqlo: "유니클로", nike: "나이키", samsung: "삼성",
    yes24: "예스24", aladin: "알라딘", hwahae: "화해", hanssem: "한샘", costco: "코스트코",
    nobrand: "노브랜드", aliexpress: "알리익스프레스", kia: "기아", hyundai: "현대자동차",
    muji: "무인양품", topten: "탑텐", coupang: "쿠팡", tenbyten: "텐바이텐", abcmart: "ABC마트"
  };

  var state = {
    mode: "rank",
    events: [],
    lastUpdated: "",
    loaded: false,
    loading: null,
    cat: "전체",
    type: "전체",
    q: "",
    showExpired: false,
    sort: "deadline",
    detail: null,
    from: "",
    pendingE: null
  };

  var el = {};
  [
    "modes", "eventPanel", "evList", "evChips", "evTypes", "evSearch", "evClear", "evSort", "evExpired",
    "evMeta", "evEmpty", "evEmptyTitle", "evEmptySub", "evRetry", "evStats",
    "evStatActive", "evStatToday", "evStatWeek", "evUpdated",
    "evBanner", "evSheet", "evSheetBody", "evSheetBackdrop", "evSheetClose",
    "evCopyInfo", "evOfficial", "evToast"
  ].forEach(function (id) { el[id] = document.getElementById(id); });

  /* ── 유틸 ─────────────────────────────── */
  function pad(n) { return String(n).padStart(2, "0"); }
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function safeUrl(u) {
    return /^https?:\/\//i.test(String(u || "")) ? u : "";
  }
  function todayKST() {
    try {
      return new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit"
      }).format(new Date());
    } catch (e) {
      var d = new Date();
      return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
    }
  }
  function toUTC(iso) {
    var p = String(iso || "").split("-");
    if (p.length !== 3) return NaN;
    return Date.UTC(+p[0], +p[1] - 1, +p[2]);
  }
  function dayDiff(fromISO, toISO) {
    var a = toUTC(fromISO), b = toUTC(toISO);
    if (isNaN(a) || isNaN(b)) return null;
    return Math.round((b - a) / 86400000);
  }
  function fmtDot(iso) {
    var p = String(iso || "").split("-");
    return p.length === 3 ? p[1] + "." + p[2] : (iso || "");
  }
  function fmtKorean(iso) {
    var p = String(iso || "").split("-");
    return p.length === 3 ? (+p[1]) + "월 " + (+p[2]) + "일" : (iso || "");
  }
  function parseHash() {
    var out = {};
    (location.hash || "").replace(/^#/, "").split("&").forEach(function (kv) {
      if (!kv) return;
      var i = kv.indexOf("=");
      if (i < 0) return;
      out[decodeURIComponent(kv.slice(0, i))] = decodeURIComponent(kv.slice(i + 1));
    });
    return out;
  }
  function rankHash() {
    var bits = [];
    var mc = document.querySelector(".mcat-btn.is-on");
    if (mc && mc.getAttribute("data-mcat") !== "all") bits.push("c=" + encodeURIComponent(mc.getAttribute("data-mcat")));
    var m = document.querySelector("#malls .mall.is-on");
    if (m) bits.push("m=" + encodeURIComponent(m.getAttribute("data-mall")));
    var t = document.querySelector("#tabs .tab.is-on");
    if (t) bits.push("t=" + encodeURIComponent(t.getAttribute("data-tab")));
    return bits.length ? "#" + bits.join("&") : "";
  }
  function eventHash(extra) {
    var p = extra || {};
    var bits = ["view=event"];
    var cat = p.cat !== undefined ? p.cat : state.cat;
    if (cat && cat !== "전체") bits.push("cat=" + encodeURIComponent(cat));
    var type = p.type !== undefined ? p.type : state.type;
    if (type && type !== "전체") bits.push("type=" + encodeURIComponent(type));
    var ex = p.expired !== undefined ? p.expired : state.showExpired;
    if (ex) bits.push("expired=1");
    var from = p.from !== undefined ? p.from : state.from;
    if (from) bits.push("from=" + encodeURIComponent(from));
    var eid = p.e !== undefined ? p.e : state.detail;
    if (eid) bits.push("e=" + encodeURIComponent(eid));
    return "#" + bits.join("&");
  }
  function pushHash(extra) { try { history.pushState({ rk: 1 }, "", eventHash(extra)); } catch (e) {} }
  function replaceHash(extra) { try { history.replaceState({ rk: 1 }, "", eventHash(extra)); } catch (e) {} }

  /* ── 토스트 · 복사 ────────────────────── */
  var toastTimer = null;
  function toast(msg) {
    if (!el.evToast) return;
    el.evToast.textContent = msg;
    el.evToast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.evToast.classList.remove("show"); }, 2400);
  }
  function copyText(text) {
    function fallback() {
      return new Promise(function (resolve, reject) {
        var ta = document.createElement("textarea");
        ta.value = text;
        ta.setAttribute("readonly", "");
        ta.style.position = "fixed";
        ta.style.top = "-1000px";
        document.body.appendChild(ta);
        ta.select();
        try {
          var ok = document.execCommand("copy");
          document.body.removeChild(ta);
          ok ? resolve() : reject(new Error("copy failed"));
        } catch (e) {
          document.body.removeChild(ta);
          reject(e);
        }
      });
    }
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).catch(fallback);
    }
    return fallback();
  }

  /* ── 상태 계산 ────────────────────────── */
  /* ends_at: 시각까지 정해진 마감(예: "2026-12-23T00:00", 시간대 없으면 KST). 있으면 그 시각부터 숨긴다. */
  function endsAtMs(e) {
    var s = String((e && e.ends_at) || "").trim();
    if (!s) return NaN;
    if (!/([zZ]|[+-]\d\d:?\d\d)$/.test(s)) s = s.replace(" ", "T") + "+09:00";
    return Date.parse(s);
  }
  function endTime(e) {
    var m = /T(\d\d:\d\d)/.exec(String((e && e.ends_at) || ""));
    return m ? m[1] : "";
  }
  function endLabel(e) {
    var t = endTime(e);
    return fmtDot(e.expires_at) + (t ? " " + t : "");
  }
  function decorate(e, today) {
    var hasEnd = !!e.expires_at;
    var dLeft = hasEnd ? dayDiff(today, e.expires_at) : null;
    var dStart = e.starts_at ? dayDiff(today, e.starts_at) : null;
    var endMs = endsAtMs(e);
    var expired = !isNaN(endMs) ? (Date.now() >= endMs) : (dLeft !== null && dLeft < 0);
    var upcoming = !expired && dStart !== null && dStart > 0;
    return {
      data: e,
      expired: expired,
      upcoming: upcoming,
      ongoing: !hasEnd,
      dDay: dLeft,
      urgency: expired ? "expired" : (dLeft === 0 ? "today" : (dLeft !== null && dLeft <= 7 ? "week" : "soon"))
    };
  }
  function isLive(item) { return !item.expired && !item.upcoming; }
  function deadline(item) {
    if (item.expired) return { cls: "", text: "종료 " + fmtDot(item.data.expires_at) };
    if (item.upcoming) return { cls: "up", text: fmtKorean(item.data.starts_at) + " 시작" };
    if (item.ongoing) return { cls: "soon", text: "상시 진행" };
    if (item.dDay === 0) return { cls: "today", text: endTime(item.data) ? "오늘 " + endTime(item.data) + " 마감" : "오늘 마감" };
    if (item.dDay <= 3) return { cls: "d3", text: "D-" + item.dDay };
    if (item.dDay <= 7) return { cls: "week", text: "이번 주 마감" };
    return { cls: "soon", text: fmtDot(item.data.expires_at) + "까지" };
  }
  function periodLabel(item) {
    var e = item.data;
    if (item.expired) return "종료 " + fmtDot(e.expires_at);
    if (item.upcoming) return fmtKorean(e.starts_at) + " 시작";
    if (item.ongoing) return "상시 진행";
    return endLabel(e) + " 마감";
  }
  function mallLabel(key) { return MALL_LABEL[key] || key; }
  function mallMatches(e, key) {
    var ids = Array.isArray(e.mall_ids) ? e.mall_ids : [];
    return ids.indexOf(key) !== -1;
  }

  /* ── 목록 ─────────────────────────────── */
  function orderedKeys(all, key, order) {
    var seen = {};
    all.forEach(function (i) { if (i.data[key]) seen[i.data[key]] = 1; });
    var out = [];
    order.forEach(function (c) { if (seen[c]) { out.push(c); delete seen[c]; } });
    Object.keys(seen).forEach(function (c) { out.push(c); });
    return out;
  }
  function matchesQuery(item, q) {
    if (!q) return true;
    var e = item.data;
    var hay = [e.brand, e.title, e.summary, e.conditions, e.category, e.event_type, e.source].join(" ").toLowerCase();
    return q.toLowerCase().split(/\s+/).every(function (w) { return !w || hay.indexOf(w) !== -1; });
  }
  function sortItems(list) {
    var arr = list.slice();
    function endKey(i) { return i.ongoing ? "9999-12-31" : String(i.data.expires_at || "9999-12-31"); }
    if (state.sort === "recent") {
      arr.sort(function (a, b) {
        var v = String(b.data.starts_at || "").localeCompare(String(a.data.starts_at || ""));
        if (v !== 0) return v;
        var w = String(b.data.verified_at || "").localeCompare(String(a.data.verified_at || ""));
        if (w !== 0) return w;
        return endKey(a).localeCompare(endKey(b));
      });
    } else if (state.sort === "brand") {
      arr.sort(function (a, b) { return String(a.data.brand).localeCompare(String(b.data.brand), "ko"); });
    } else {
      arr.sort(function (a, b) {
        if (a.expired !== b.expired) return a.expired ? 1 : -1;
        var e = endKey(a).localeCompare(endKey(b));
        return e !== 0 ? e : String(a.data.brand).localeCompare(String(b.data.brand), "ko");
      });
    }
    return arr;
  }

  function cardHTML(item) {
    var e = item.data;
    var dl = deadline(item);
    var url = safeUrl(e.url);
    var action;
    if (item.expired) {
      action = '<span class="cp-cta is-off">종료된 이벤트</span>';
    } else if (url) {
      action = '<a class="cp-cta primary" href="' + esc(url) + '" target="_blank" rel="noopener noreferrer"' +
        ' aria-label="' + esc(e.brand) + " " + esc(e.title) + ' 공식 이벤트 페이지 새 탭으로 열기">이벤트 보기 ↗</a>';
    } else {
      action = '<span class="cp-cta is-off">공식 페이지 확인</span>';
    }
    return '<article class="cp-card ev-card' + (item.expired ? " is-expired" : "") + '" data-id="' + esc(e.id) + '">' +
      '<button class="cp-card-hit" type="button" aria-label="' + esc(e.brand) + " " + esc(e.title) + ' 상세 보기"></button>' +
      '<div class="cp-top">' +
        '<span class="cp-brand">' + esc(e.brand) + "</span>" +
        '<span class="cp-cat">' + esc(e.category || "기타") + "</span>" +
        '<span class="cp-cat ev-type-badge">' + esc(e.event_type || "이벤트") + "</span>" +
        '<span class="cp-dday ' + dl.cls + '">' + esc(dl.text) + "</span>" +
      "</div>" +
      '<h3 class="cp-title">' + esc(e.title) + "</h3>" +
      '<p class="cp-benefit">' + esc(e.summary) + "</p>" +
      (e.conditions ? '<p class="cp-cond">' + esc(e.conditions) + "</p>" : "") +
      '<div class="cp-foot">' +
        '<span class="cp-verified">' + esc(periodLabel(item)) + " · " + esc(fmtDot(e.verified_at)) + " 확인</span>" +
        action +
      "</div>" +
    "</article>";
  }

  function renderStats(all, today) {
    var active = all.filter(isLive);
    var todayCount = active.filter(function (i) { return i.dDay === 0; }).length;
    var weekCount = active.filter(function (i) { return i.dDay !== null && i.dDay > 0 && i.dDay <= 7; }).length;
    if (el.evStatActive) el.evStatActive.textContent = active.length;
    if (el.evStatToday) el.evStatToday.textContent = todayCount;
    if (el.evStatWeek) el.evStatWeek.textContent = weekCount;
    if (el.evUpdated) {
      var upd = state.lastUpdated || today;
      el.evUpdated.textContent = "최종 확인 " + fmtKorean(upd) + " · 오늘 기준 진행 중인 이벤트만 보여줘요";
    }
  }

  function renderChips(all) {
    var cats = orderedKeys(all, "category", CAT_ORDER);
    if (state.cat !== "전체" && cats.indexOf(state.cat) === -1) state.cat = "전체";
    var html = "";
    if (state.from && MALL_LABEL[state.from]) {
      html += '<button class="cp-chip is-on cp-from" type="button" data-clear-from="1">🎉 ' +
        esc(mallLabel(state.from)) + ' 관련 이벤트 ✕</button>';
    }
    html += '<button class="cp-chip' + (state.cat === "전체" && !state.from ? " is-on" : "") + '" type="button" role="tab"' +
      ' aria-selected="' + (state.cat === "전체" && !state.from) + '" data-cat="전체">전체' +
      '<span class="n">' + all.filter(isLive).length + "</span></button>";
    cats.forEach(function (cat) {
      var n = all.filter(function (i) { return isLive(i) && i.data.category === cat; }).length;
      html += '<button class="cp-chip' + (state.cat === cat ? " is-on" : "") + '" type="button" role="tab"' +
        ' aria-selected="' + (state.cat === cat) + '" data-cat="' + esc(cat) + '">' + esc(cat) +
        '<span class="n">' + n + "</span></button>";
    });
    el.evChips.innerHTML = html;
  }

  function renderTypes(all) {
    if (!el.evTypes) return;
    var types = orderedKeys(all, "event_type", TYPE_ORDER);
    if (state.type !== "전체" && types.indexOf(state.type) === -1) state.type = "전체";
    var html = '<button class="cp-chip' + (state.type === "전체" ? " is-on" : "") + '" type="button" role="tab"' +
      ' aria-selected="' + (state.type === "전체") + '" data-type="전체">유형 전체' +
      '<span class="n">' + all.filter(isLive).length + "</span></button>";
    types.forEach(function (tp) {
      var n = all.filter(function (i) { return isLive(i) && i.data.event_type === tp; }).length;
      html += '<button class="cp-chip' + (state.type === tp ? " is-on" : "") + '" type="button" role="tab"' +
        ' aria-selected="' + (state.type === tp) + '" data-type="' + esc(tp) + '">' + esc(tp) +
        '<span class="n">' + n + "</span></button>";
    });
    el.evTypes.innerHTML = html;
  }

  function render() {
    if (!el.eventPanel) return;
    if (!state.loaded) {
      if (state.loading && el.evMeta) el.evMeta.textContent = "이벤트를 불러오는 중…";
      return;
    }
    var today = todayKST();
    var all = state.events.map(function (e) { return decorate(e, today); });
    var liveTotal = all.filter(isLive).length;
    if (!liveTotal) { hideEmptySection(); return; }
    renderStats(all, today);
    renderChips(all);
    renderTypes(all);

    var list = all.filter(function (i) {
      if (i.expired && !state.showExpired) return false;
      if (i.upcoming) return false;
      if (state.from && !mallMatches(i.data, state.from)) return false;
      if (state.cat !== "전체" && i.data.category !== state.cat) return false;
      if (state.type !== "전체" && i.data.event_type !== state.type) return false;
      return matchesQuery(i, state.q);
    });
    list = sortItems(list);

    el.evList.innerHTML = list.map(cardHTML).join("");
    el.evList.hidden = list.length === 0;
    el.evEmpty.hidden = list.length !== 0;
    if (list.length === 0 && el.evEmptyTitle) {
      var filtered = !!(state.q || state.from || state.cat !== "전체" || state.type !== "전체");
      if (!all.length) {
        el.evEmptyTitle.textContent = "확인된 이벤트가 없어요";
        el.evEmptySub.textContent = "새 이벤트가 확인되면 여기에 올려요.";
      } else if (!liveTotal && !state.showExpired && !filtered) {
        el.evEmptyTitle.textContent = "지금 진행 중인 이벤트가 없어요";
        el.evEmptySub.textContent = "모두 끝났어요. '지난 이벤트 보기'로 최근 이벤트를 확인할 수 있어요.";
      } else {
        el.evEmptyTitle.textContent = "조건에 맞는 이벤트가 없어요";
        el.evEmptySub.textContent = "검색어를 줄이거나 필터를 초기화해 보세요.";
      }
    }

    var activeCount = liveTotal;
    var expiredCount = all.filter(function (i) { return i.expired; }).length;
    var msg;
    if (state.from && MALL_LABEL[state.from]) {
      msg = esc(mallLabel(state.from)) + " 관련 이벤트 <b>" + list.length + "</b>건 표시";
    } else {
      msg = "진행 중 <b>" + activeCount + "</b>개";
      if (expiredCount) msg += state.showExpired ? " · 지난 이벤트 " + expiredCount + "개 포함" : " · 지난 이벤트 " + expiredCount + "개 숨김";
      if (list.length !== activeCount) msg += " · 현재 " + list.length + "개 표시";
    }
    el.evMeta.innerHTML = msg;

    el.evExpired.textContent = "지난 이벤트 보기" + (expiredCount ? " (" + expiredCount + ")" : "");
    el.evExpired.hidden = expiredCount === 0;
    el.evExpired.classList.toggle("is-on", state.showExpired);
    el.evExpired.setAttribute("aria-pressed", state.showExpired ? "true" : "false");
    el.evClear.hidden = !state.q;
    renderBanner();
  }

  /* ── 몰 랭킹 관련 이벤트 배너 ───────────── */
  function renderBanner() {
    if (!el.evBanner) return;
    if (state.mode === "event" || !state.loaded) { el.evBanner.hidden = true; return; }
    if (document.body.classList.contains("mode-coupon")) { el.evBanner.hidden = true; return; }
    var mallEl = document.querySelector("#malls .mall.is-on");
    if (!mallEl) { el.evBanner.hidden = true; return; }
    var key = mallEl.getAttribute("data-mall");
    if (!key || !MALL_LABEL[key]) { el.evBanner.hidden = true; return; }
    var today = todayKST();
    var hits = state.events.filter(function (e) {
      return isLive(decorate(e, today)) && mallMatches(e, key);
    });
    if (!hits.length) { el.evBanner.hidden = true; return; }
    var todayHits = hits.filter(function (e) { return dayDiff(today, e.expires_at) === 0; }).length;
    el.evBanner.setAttribute("data-from", key);
    el.evBanner.innerHTML =
      '<span class="cp-banner-ico" aria-hidden="true">🎉</span>' +
      '<span class="cp-banner-txt"><b>' + esc(mallLabel(key)) + " 관련 진행 중 이벤트 " + hits.length + "건" +
      (todayHits ? " · 오늘 마감 " + todayHits + "건" : "") + "</b>" +
      "<span>랭킹 보기 전에 이벤트부터 확인하세요</span></span>" +
      '<span class="cp-banner-go" aria-hidden="true">→</span>';
    el.evBanner.hidden = false;
  }

  /* ── 상세 시트 ────────────────────────── */
  function detailHTML(item) {
    var e = item.data;
    var dl = deadline(item);
    var url = safeUrl(e.url);
    var period = (e.starts_at ? fmtDot(e.starts_at) : "확인되지 않음") + " ~ " +
      (e.expires_at ? endLabel(e) : "상시");
    return '<div class="cp-hero">' +
        '<div class="cp-hero-emoji" aria-hidden="true">' + esc(e.emoji || "🎉") + "</div>" +
        "<div>" +
          '<div class="cp-hero-badges"><span class="cp-cat">' + esc(e.category || "기타") + "</span>" +
            '<span class="cp-cat ev-type-badge">' + esc(e.event_type || "이벤트") + "</span>" +
            '<span class="cp-dday ' + dl.cls + '">' + esc(dl.text) + "</span></div>" +
          '<h2 id="evSheetTitle">' + esc(e.brand) + "</h2>" +
          '<p class="cp-hero-title">' + esc(e.title) + "</p>" +
        "</div>" +
      "</div>" +
      '<p class="cp-benefit-box">' + esc(e.summary) + "</p>" +
      '<div class="sec"><h3><span class="ico">📋</span>참여 방법 · 조건</h3>' +
        '<p class="body-text">' + esc(e.conditions || "별도로 안내된 조건이 없습니다. 공식 페이지에서 확인해 주세요.") + "</p></div>" +
      '<div class="sec"><h3><span class="ico">🗓️</span>이벤트 기간</h3>' +
        '<table class="spec"><tbody>' +
          "<tr><th>기간</th><td>" + esc(period) + "</td></tr>" +
          "<tr><th>확인일</th><td>" + esc(e.verified_at || "-") + "</td></tr>" +
          (e.source ? "<tr><th>출처</th><td>" + esc(e.source) + "</td></tr>" : "") +
        "</tbody></table></div>" +
      (url ? '<div class="sec"><h3><span class="ico">🔗</span>공식 안내</h3><p class="note">아래 버튼으로 주최 측 공식 이벤트 페이지를 새 탭에서 열 수 있습니다.</p></div>' : "") +
      '<div class="sec"><p class="note">이벤트 기간·경품·참여 조건은 주최 측 사정에 따라 예고 없이 바뀌거나 조기 종료될 수 있습니다. 참여 전 공식 안내를 다시 확인해 주세요. 이 화면은 확인된 정보를 정리해 안내할 뿐 참여·당첨을 보장하지 않습니다.</p></div>';
  }

  function findEvent(id) {
    return state.events.filter(function (e) { return e.id === id; })[0] || null;
  }

  function openDetail(id, opts) {
    opts = opts || {};
    var e = findEvent(id);
    if (!e) {
      if (!opts.silent) toast("종료되었거나 찾을 수 없는 이벤트예요");
      return;
    }
    var item = decorate(e, todayKST());
    state.detail = id;
    el.evSheetBody.innerHTML = detailHTML(item);
    var url = safeUrl(e.url);
    if (item.expired || !url) {
      el.evOfficial.removeAttribute("href");
      el.evOfficial.classList.add("is-off");
      el.evOfficial.textContent = item.expired ? "종료된 이벤트" : "공식 페이지 없음";
    } else {
      el.evOfficial.href = url;
      el.evOfficial.classList.remove("is-off");
      el.evOfficial.textContent = item.upcoming ? "공식 이벤트 미리 보기 ↗" : "공식 이벤트 보기 ↗";
    }
    el.evSheet.hidden = false;
    el.evSheetBackdrop.hidden = false;
    document.body.classList.add("no-scroll");
    el.evSheetBody.scrollTop = 0;
    if (opts.hash !== false) pushHash({ e: id });
    try { el.evSheetClose.focus({ preventScroll: true }); } catch (err) {}
  }

  function closeSheet(opts) {
    opts = opts || {};
    if (!el.evSheet) return;
    state.detail = null;
    if (el.evSheet.hidden) return;
    el.evSheet.hidden = true;
    el.evSheetBackdrop.hidden = true;
    var rankSheet = document.getElementById("sheet");
    var couponSheet = document.getElementById("cpSheet");
    if ((!rankSheet || rankSheet.hidden) && (!couponSheet || couponSheet.hidden)) {
      document.body.classList.remove("no-scroll");
    }
    if (!opts.silent && state.mode === "event") replaceHash({});
  }

  /* ── 모드 전환 ────────────────────────── */
  function syncModes() {
    el.modes.querySelectorAll(".mode-btn").forEach(function (b) {
      var on = b.getAttribute("data-mode") === state.mode;
      b.classList.toggle("is-on", on);
      b.setAttribute("aria-selected", on ? "true" : "false");
    });
  }

  function closeRankOverlays() {
    var s = document.getElementById("sheet");
    if (s && !s.hidden) { var sc = document.getElementById("sheetClose"); if (sc) sc.click(); }
    var f = document.getElementById("filterSheet");
    if (f && !f.hidden) { var fc = document.getElementById("filterClose"); if (fc) fc.click(); }
  }

  /* 보여 줄 이벤트가 하나도 없으면(전부 마감·자료 없음) 모드 버튼과 패널을 함께 숨긴다.
     build_static.py도 같은 판단을 빌드할 때 한다. */
  function hideEmptySection() {
    if (el.eventPanel) {
      el.eventPanel.hidden = true;
      el.eventPanel.setAttribute("data-off", "1");
    }
    var b = document.querySelector('.mode-btn[data-mode="event"]');
    if (b) { b.hidden = true; b.setAttribute("aria-hidden", "true"); b.tabIndex = -1; }
    document.body.setAttribute("data-event-off", "1");
    if (state.mode === "event") {
      var rank = document.querySelector('.mode-btn[data-mode="rank"]');
      if (rank) rank.click();
      else setMode("rank", { hash: false });
    }
  }

  function setMode(mode, opts) {
    opts = opts || {};
    var changed = state.mode !== mode;
    if (changed) {
      state.mode = mode;
      document.body.classList.toggle("mode-event", mode === "event");
      el.eventPanel.hidden = mode !== "event";
      syncModes();
    }
    if (mode === "event") {
      if (changed) closeRankOverlays();
      if (!opts.keep) {
        state.q = "";
        state.from = "";
        state.type = "전체";
        state.showExpired = opts.expired !== undefined ? opts.expired : false;
        if (el.evSearch) el.evSearch.value = "";
      }
      if (opts.cat) state.cat = opts.cat;
      render();
      if (opts.hash !== false && location.hash.indexOf("view=event") === -1) pushHash({});
      try { window.scrollTo({ top: 0, behavior: "auto" }); } catch (e) {}
    } else if (changed) {
      closeSheet({ silent: true });
      if (opts.hash !== false) {
        var h = rankHash();
        try { history.pushState({ rk: 1 }, "", h || "#"); } catch (e) {}
      }
      setTimeout(renderBanner, 80);
      try { window.scrollTo({ top: 0, behavior: "auto" }); } catch (e) {}
    }
  }

  window.RKEvents = {
    show: function (opts) { setMode("event", opts || {}); },
    hide: function (opts) { if (state.mode === "event") setMode("rank", opts || { hash: false }); },
    matchCount: function (key) {
      if (!state.loaded || !key) return 0;
      var today = todayKST();
      return state.events.filter(function (e) {
        return isLive(decorate(e, today)) && mallMatches(e, key);
      }).length;
    },
    openFrom: function (key) {
      if (!key || !MALL_LABEL[key]) return;
      state.from = key;
      state.cat = "전체";
      state.type = "전체";
      setMode("event", { keep: true, hash: true });
    },
    loaded: function () { return state.loaded; }
  };

  function applyEventHash(h, opts) {
    state.cat = h.cat || "전체";
    state.type = h.type || "전체";
    state.showExpired = h.expired === "1";
    state.from = h.from || "";
    if (state.from && MALL_LABEL[state.from]) {
      el.evChips.scrollLeft = 0;
    }
    if (opts && opts.resetQuery) {
      state.q = "";
      if (el.evSearch) el.evSearch.value = "";
    }
    if (!state.loaded) { state.pendingE = h.e || null; return; }
    render();
    if (h.e) openDetail(h.e, { hash: false });
    else closeSheet({ silent: true });
  }

  /* ── 데이터 로드 ───────────────────────── */
  function fetchAt(i) {
    return fetch(DATA_URLS[i], { cache: "no-store" })
      .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .catch(function (e) {
        if (i + 1 < DATA_URLS.length) return fetchAt(i + 1);
        throw e;
      });
  }

  function loadEvents(force) {
    if (state.loading && !force) return state.loading;
    if (state.loaded && !force) return Promise.resolve();
    state.loading = fetchAt(0).then(function (data) {
      state.events = Array.isArray(data.events) ? data.events : [];
      state.lastUpdated = data.lastUpdated || "";
      state.loaded = true;
      state.loading = null;
      render();
      if (state.pendingE) {
        var id = state.pendingE;
        state.pendingE = null;
        openDetail(id, { hash: false, silent: true });
      }
      return data;
    }).catch(function (err) {
      state.loading = null;
      state.loaded = false;
      if (el.evMeta && state.mode === "event") el.evMeta.textContent = "이벤트 목록을 불러오지 못했어요.";
      if (el.evList) el.evList.hidden = true;
      if (el.evEmpty) {
        el.evEmpty.hidden = false;
        el.evEmptyTitle.textContent = "이벤트 목록을 불러오지 못했습니다";
        el.evEmptySub.textContent = "네트워크 상태를 확인한 뒤 새로고침해 주세요. (" + err.message + ")";
      }
      return null;
    });
    return state.loading;
  }

  /* ── 이벤트 ───────────────────────────── */
  function bind() {
    /* 모드 버튼은 app.js가 통합 관리한다(window.RKEvents.show/hide). */
    el.evChips.addEventListener("click", function (e) {
      var clear = e.target.closest("[data-clear-from]");
      if (clear) {
        state.from = "";
        render();
        pushHash({ from: "" });
        return;
      }
      var b = e.target.closest(".cp-chip");
      if (!b) return;
      var cat = b.getAttribute("data-cat");
      if (!cat) return;
      if (cat === state.cat && !state.from) return;
      state.cat = cat;
      state.from = "";
      render();
      pushHash({ from: "" });
    });

    if (el.evTypes) {
      el.evTypes.addEventListener("click", function (e) {
        var b = e.target.closest(".cp-chip");
        if (!b) return;
        var tp = b.getAttribute("data-type");
        if (!tp || tp === state.type) return;
        state.type = tp;
        render();
        pushHash({});
      });
    }

    var t = null;
    el.evSearch.addEventListener("input", function () {
      el.evClear.hidden = !el.evSearch.value;
      if (state.from) { state.from = ""; replaceHash({ from: "" }); render(); }
      clearTimeout(t);
      t = setTimeout(function () { state.q = el.evSearch.value.trim(); render(); }, 120);
    });
    el.evClear.addEventListener("click", function () {
      el.evSearch.value = ""; state.q = ""; el.evClear.hidden = true; render(); el.evSearch.focus();
    });
    el.evSort.addEventListener("change", function () {
      state.sort = el.evSort.value;
      render();
    });
    el.evExpired.addEventListener("click", function () {
      state.showExpired = !state.showExpired;
      render();
      pushHash({});
    });
    el.evRetry.addEventListener("click", function () {
      state.loaded = false;
      el.evEmpty.hidden = true;
      loadEvents(true);
    });

    el.evList.addEventListener("click", function (e) {
      if (e.target.closest("a.cp-cta")) return;
      var card = e.target.closest(".ev-card");
      if (card) openDetail(card.getAttribute("data-id"));
    });

    el.evBanner.addEventListener("click", function () {
      var from = el.evBanner.getAttribute("data-from");
      if (!from || !MALL_LABEL[from]) return;
      state.from = from;
      state.cat = "전체";
      state.type = "전체";
      state.q = "";
      if (el.evSearch) el.evSearch.value = "";
      setMode("event", { keep: true, hash: false });
      pushHash({ from: from });
      render();
    });

    el.evSheetClose.addEventListener("click", function () { closeSheet(); });
    el.evSheetBackdrop.addEventListener("click", function () { closeSheet(); });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && el.evSheet && !el.evSheet.hidden) closeSheet();
    });

    el.evCopyInfo.addEventListener("click", function () {
      var e = findEvent(state.detail);
      if (!e) return;
      var item = decorate(e, todayKST());
      var dl = deadline(item);
      var lines = [
        "[랭킹킹 진행중 이벤트] " + e.brand,
        e.title,
        "혜택: " + e.summary,
        e.conditions ? "조건: " + e.conditions : "",
        "기간: " + (e.starts_at ? fmtDot(e.starts_at) : "확인되지 않음") + " ~ " + (e.expires_at ? endLabel(e) : "상시") + " (" + dl.text + ")",
        safeUrl(e.url) ? "공식: " + e.url : ""
      ].filter(Boolean);
      copyText(lines.join("\n")).then(function () {
        toast("이벤트 정보를 복사했어요");
      }).catch(function () {
        toast("복사가 실패했어요. 화면의 내용을 직접 선택해 주세요");
      });
    });

    window.addEventListener("popstate", function () {
      var h = parseHash();
      if (h.view === "event") {
        if (state.mode !== "event") setMode("event", { hash: false, keep: true });
        applyEventHash(h, { resetQuery: !h.from });
      } else if (state.mode === "event") {
        setMode("rank", { hash: false, silent: true });
        closeSheet({ silent: true });
      }
    });

    var reload = document.getElementById("reloadBtn");
    if (reload) {
      reload.addEventListener("click", function () {
        if (state.mode === "event") loadEvents(true);
      });
    }

    /* 몰 선택이 바뀌면 관련 이벤트 배너도 다시 계산 */
    var malls = document.getElementById("malls");
    if (malls && "MutationObserver" in window) {
      new MutationObserver(function () { renderBanner(); })
        .observe(malls, { subtree: true, attributes: true, attributeFilter: ["class"] });
    }
  }

  /* ── 시작 ─────────────────────────────── */
  function init() {
    if (!el.modes || !el.eventPanel) return;
    bind();

    var h = parseHash();
    if (h.view === "event") {
      setMode("event", { hash: false, keep: true });
      applyEventHash(h, {});
    } else {
      el.eventPanel.hidden = true;
    }
    loadEvents();
    setTimeout(renderBanner, 1500);
    setTimeout(renderBanner, 3000);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
