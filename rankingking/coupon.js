/* 랭킹킹 — coupon.js
   「쿠폰픽」의 ../coupon/coupons.json 을 그대로 불러와 랭킹킹 안에서 보여줍니다.
   (매일 06:30 쿠폰픽 자동 업데이트가 갱신하므로 별도 복제·동기화가 필요 없습니다.) */
(function () {
  "use strict";

  var DATA_URLS = ["../coupon/coupons.json", "/coupon/coupons.json"];
  var CAT_ORDER = ["편의점·마트", "카페·간식", "배달·외식", "쇼핑·패션", "페이·적립"];

  /* 몰 랭킹 → 관련 쿠폰 띠 배너 (브랜드·사용처가 실제로 확인되는 몰만, 오매칭 금지) */
  var MALL_MATCH = {
    emart: {
      label: "이마트몰", text: "이마트 오프라인 매장 관련 혜택",
      test: function (c) { return /^이마트(?!에브리)/.test(String(c.brand || "")); }
    },
    naver: {
      label: "네이버", text: "네이버페이 결제 혜택 · 적용 조건 확인",
      test: function (c) { return /네이버페이/.test(String(c.brand || "")); }
    },
    oliveyoung: {
      label: "올리브영", text: "올리브영 앱·매장 할인혜택",
      test: function (c) { return String(c.brand || "").trim() === "올리브영"; }
    },
    musinsa: {
      label: "무신사", text: "무신사머니·멤버십 혜택",
      test: function (c) { return /무신사/.test([c.brand, c.title, c.benefit, c.conditions].join(" ")); }
    },
    kurly: {
      label: "마켓컬리", text: "컬리 주문 전 받을 수 있는 혜택",
      test: function (c) { return /마켓컬리|컬리페이/.test([c.brand, c.title, c.benefit].join(" ")); }
    },
    kakao: {
      label: "카카오", text: "카카오톡 선물하기 관련 혜택",
      test: function (c) { return /카카오톡 선물하기|카카오페이/.test([c.brand, c.benefit].join(" ")); }
    },
    daiso: {
      label: "다이소", text: "다이소 매장 관련 혜택",
      test: function (c) { return /다이소/.test([c.brand, c.title, c.benefit].join(" ")); }
    },
    costco: {
      label: "코스트코", text: "코스트코 관련 혜택",
      test: function (c) { return /코스트코/.test([c.brand, c.title, c.benefit].join(" ")); }
    },
    uniqlo: {
      label: "유니클로", text: "유니클로 관련 혜택",
      test: function (c) { return /유니클로/.test([c.brand, c.title, c.benefit].join(" ")); }
    },
    nike: {
      label: "나이키", text: "나이키 관련 혜택",
      test: function (c) { return /나이키/.test([c.brand, c.title, c.benefit].join(" ")); }
    },
    samsung: {
      label: "삼성", text: "삼성닷컴 관련 혜택",
      test: function (c) { return /삼성닷컴|삼성전자/.test([c.brand, c.title, c.benefit].join(" ")); }
    },
    hanssem: {
      label: "한샘", text: "한샘몰 관련 혜택",
      test: function (c) { return /한샘/.test([c.brand, c.title, c.benefit].join(" ")); }
    },
    yes24: {
      label: "예스24", text: "예스24 관련 혜택",
      test: function (c) { return /예스24/.test([c.brand, c.title, c.benefit].join(" ")); }
    },
    aladin: {
      label: "알라딘", text: "알라딘 관련 혜택",
      test: function (c) { return /알라딘/.test([c.brand, c.title, c.benefit].join(" ")); }
    },
    hwahae: {
      label: "화해", text: "화해 관련 혜택",
      test: function (c) { return String(c.brand || "").trim() === "화해"; }
    },
    muji: {
      label: "무인양품", text: "무인양품 관련 혜택",
      test: function (c) { return /무인양품|MUJI/i.test([c.brand, c.title, c.benefit].join(" ")); }
    },
    topten: {
      label: "탑텐", text: "탑텐 관련 혜택",
      test: function (c) { return /탑텐|TOPTEN/i.test([c.brand, c.title, c.benefit].join(" ")); }
    }
  };

  var state = {
    mode: "rank",
    coupons: [],
    config: {},
    loaded: false,
    loading: null,
    cat: "전체",
    when: "",
    q: "",
    showExpired: false,
    sort: "deadline",
    detail: null,
    from: "",
    pendingC: null
  };

  var el = {};
  [
    "modes", "couponPanel", "cpList", "cpChips", "cpSearch", "cpClear", "cpSort", "cpExpired",
    "cpMeta", "cpEmpty", "cpEmptyTitle", "cpEmptySub", "cpRetry", "cpStats",
    "cpStatActive", "cpStatToday", "cpStatWeek", "cpUpdated",
    "cpBanner", "cpSheet", "cpSheetBody", "cpSheetBackdrop", "cpSheetClose",
    "cpCopyInfo", "cpOfficial", "cpToast"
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
  function couponHash(extra) {
    var p = extra || {};
    var bits = ["view=coupon"];
    var cat = p.cat !== undefined ? p.cat : state.cat;
    if (cat && cat !== "전체") bits.push("cat=" + encodeURIComponent(cat));
    var when = p.when !== undefined ? p.when : state.when;
    if (when) bits.push("when=" + encodeURIComponent(when));
    var ex = p.expired !== undefined ? p.expired : state.showExpired;
    if (ex) bits.push("expired=1");
    var from = p.from !== undefined ? p.from : state.from;
    if (from) bits.push("from=" + encodeURIComponent(from));
    var cid = p.c !== undefined ? p.c : state.detail;
    if (cid) bits.push("c=" + encodeURIComponent(cid));
    return "#" + bits.join("&");
  }
  function pushHash(extra) { try { history.pushState({ rk: 1 }, "", couponHash(extra)); } catch (e) {} }
  function replaceHash(extra) { try { history.replaceState({ rk: 1 }, "", couponHash(extra)); } catch (e) {} }

  /* ── 토스트 ───────────────────────────── */
  var toastTimer = null;
  function toast(msg) {
    if (!el.cpToast) return;
    el.cpToast.textContent = msg;
    el.cpToast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.cpToast.classList.remove("show"); }, 2400);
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
  function decorate(c, today) {
    var dLeft = dayDiff(today, c.expires_at);
    var dStart = c.starts_at ? dayDiff(today, c.starts_at) : null;
    var expired = dLeft !== null && dLeft < 0;
    var upcoming = !expired && dStart !== null && dStart > 0;
    return {
      data: c,
      expired: expired,
      upcoming: upcoming,
      dDay: dLeft,
      urgency: expired ? "expired" : (dLeft === 0 ? "today" : (dLeft <= 7 ? "week" : "soon"))
    };
  }
  function deadline(item) {
    if (item.expired) return { cls: "", text: "종료 " + fmtDot(item.data.expires_at) };
    if (item.upcoming) return { cls: "up", text: fmtKorean(item.data.starts_at) + " 시작" };
    if (item.dDay === 0) return { cls: "today", text: "오늘 마감" };
    if (item.dDay <= 3) return { cls: "d3", text: "D-" + item.dDay };
    if (item.dDay <= 7) return { cls: "week", text: "이번 주 마감" };
    return { cls: "soon", text: fmtDot(item.data.expires_at) + "까지" };
  }

  /* ── 목록 ─────────────────────────────── */
  function catsOf(all) {
    var seen = {};
    all.forEach(function (i) { if (i.data.category) seen[i.data.category] = 1; });
    var out = [];
    CAT_ORDER.forEach(function (c) {
      if (seen[c]) { out.push(c); delete seen[c]; }
    });
    Object.keys(seen).forEach(function (c) { out.push(c); });
    return out;
  }

  function matchesQuery(item, q) {
    if (!q) return true;
    var c = item.data;
    var hay = [c.brand, c.title, c.benefit, c.conditions, c.category, c.source].join(" ").toLowerCase();
    return q.toLowerCase().split(/\s+/).every(function (w) { return !w || hay.indexOf(w) !== -1; });
  }

  /* 마감 시점 필터: today = 오늘 마감, week = 이번 주 마감(위 통계 '이번 주 마감'과 같은 기준, D-1~D-7) */
  var WHEN_LABEL = { today: "오늘 마감", week: "이번 주 마감" };
  function matchesWhen(item, when) {
    if (!when) return true;
    if (item.expired || item.upcoming) return false;
    if (when === "today") return item.dDay === 0;
    if (when === "week") return item.dDay > 0 && item.dDay <= 7;
    return true;
  }

  /* 마감 알림을 켠 쿠폰 id 목록(이 기기 브라우저에만 저장). 알림 표시는 coupon-plus.js 가 맡는다. */
  var ALERT_KEY = "rk_cp_alerts";
  function alertIds() {
    try {
      var v = JSON.parse(localStorage.getItem(ALERT_KEY) || "[]");
      return Array.isArray(v) ? v : [];
    } catch (e) { return []; }
  }

  function sortItems(list) {
    var arr = list.slice();
    if (state.sort === "verified") {
      arr.sort(function (a, b) {
        var v = String(b.data.verified_at).localeCompare(String(a.data.verified_at));
        return v !== 0 ? v : String(a.data.expires_at).localeCompare(String(b.data.expires_at));
      });
    } else if (state.sort === "brand") {
      arr.sort(function (a, b) { return String(a.data.brand).localeCompare(String(b.data.brand), "ko"); });
    } else {
      arr.sort(function (a, b) {
        if (a.expired !== b.expired) return a.expired ? 1 : -1;
        var e = String(a.data.expires_at).localeCompare(String(b.data.expires_at));
        return e !== 0 ? e : String(a.data.brand).localeCompare(String(b.data.brand), "ko");
      });
    }
    return arr;
  }

  function cardHTML(item) {
    var c = item.data;
    var dl = deadline(item);
    var url = safeUrl(c.url);
    var action;
    if (item.expired) {
      action = '<span class="cp-cta is-off">종료된 혜택</span>';
    } else if (c.code) {
      action = '<button class="cp-cta primary" type="button" data-copy="' + esc(c.code) + '"' +
        ' data-brand="' + esc(c.brand) + '">코드 복사</button>';
    } else if (url) {
      action = '<a class="cp-cta primary" href="' + esc(url) + '" rel="noopener noreferrer"' +
        ' aria-label="' + esc(c.brand) + " " + esc(c.title) + ' 공식 혜택 페이지 새 탭으로 열기">혜택 보기 ↗</a>';
    } else {
      action = '<span class="cp-cta is-off">공식 페이지 확인</span>';
    }
    var bell = "";
    if (!item.expired) {
      var on = alertIds().indexOf(c.id) !== -1;
      bell = '<button class="cp-alert' + (on ? " is-on" : "") + '" type="button" data-alert="' + esc(c.id) + '"' +
        ' aria-pressed="' + on + '" aria-label="' + esc(c.brand) + ' 마감 알림 ' + (on ? "끄기" : "켜기") + '">' +
        (on ? "🔔 알림 켜짐" : "🔕 마감 알림") + "</button>";
    }
    return '<article class="cp-card' + (item.expired ? " is-expired" : "") + '" data-id="' + esc(c.id) + '">' +
      '<button class="cp-card-hit" type="button" aria-label="' + esc(c.brand) + " " + esc(c.title) + ' 상세 보기"></button>' +
      '<div class="cp-top">' +
        '<span class="cp-emoji" aria-hidden="true">' + esc(c.emoji || "🏷️") + "</span>" +
        '<span class="cp-brand">' + esc(c.brand) + "</span>" +
        '<span class="cp-cat">' + esc(c.category || "기타") + "</span>" +
        '<span class="cp-dday ' + dl.cls + '">' + esc(dl.text) + "</span>" +
      "</div>" +
      '<h3 class="cp-title">' + esc(c.title) + "</h3>" +
      '<p class="cp-benefit">' + esc(c.benefit) + "</p>" +
      (c.conditions ? '<p class="cp-cond">' + esc(c.conditions) + "</p>" : "") +
      '<div class="cp-foot">' +
        '<span class="cp-verified">' + esc(fmtDot(c.verified_at)) + " 확인</span>" +
        '<span class="cp-foot-act">' + bell + action + "</span>" +
      "</div>" +
    "</article>";
  }

  function renderStats(all, today) {
    var active = all.filter(function (i) { return !i.expired; });
    var todayCount = active.filter(function (i) { return i.dDay === 0; }).length;
    var weekCount = active.filter(function (i) { return i.dDay > 0 && i.dDay <= 7; }).length;
    if (el.cpStatActive) el.cpStatActive.textContent = active.length;
    if (el.cpStatToday) el.cpStatToday.textContent = todayCount;
    if (el.cpStatWeek) el.cpStatWeek.textContent = weekCount;
    if (el.cpUpdated) {
      var upd = state.config.lastUpdated || today;
      el.cpUpdated.textContent = "최종 확인 " + fmtKorean(upd) + " · 매일 아침 6시 30분 자동 갱신";
    }
  }

  function renderChips(all) {
    var cats = catsOf(all);
    if (state.cat !== "전체" && cats.indexOf(state.cat) === -1) state.cat = "전체";
    var html = "";
    if (state.from && MALL_MATCH[state.from]) {
      html += '<button class="cp-chip is-on cp-from" type="button" data-clear-from="1">🏷️ ' +
        esc(MALL_MATCH[state.from].label) + ' 관련 혜택 ✕</button>';
    }
    var allOn = state.cat === "전체" && !state.from && !state.when;
    html += '<button class="cp-chip' + (allOn ? " is-on" : "") + '" type="button" role="tab"' +
      ' aria-selected="' + allOn + '" data-cat="전체">전체' +
      '<span class="n">' + all.filter(function (i) { return !i.expired; }).length + "</span></button>";
    ["today", "week"].forEach(function (w) {
      var n = all.filter(function (i) { return matchesWhen(i, w); }).length;
      var onW = state.when === w;
      html += '<button class="cp-chip cp-when cp-when-' + w + (onW ? " is-on" : "") + '" type="button" role="tab"' +
        ' aria-selected="' + onW + '" data-when="' + w + '">' + (w === "today" ? "⏰ " : "") + WHEN_LABEL[w] +
        '<span class="n">' + n + "</span></button>";
    });
    cats.forEach(function (cat) {
      var n = all.filter(function (i) { return !i.expired && i.data.category === cat; }).length;
      var onC = state.cat === cat && !state.when;
      html += '<button class="cp-chip' + (onC ? " is-on" : "") + '" type="button" role="tab"' +
        ' aria-selected="' + onC + '" data-cat="' + esc(cat) + '">' + esc(cat) +
        '<span class="n">' + n + "</span></button>";
    });
    el.cpChips.innerHTML = html;
  }

  function render() {
    if (!el.couponPanel) return;
    if (!state.loaded) {
      if (state.loading) {
        el.cpMeta.textContent = "쿠폰을 불러오는 중…";
      }
      return;
    }
    var today = todayKST();
    var all = state.coupons.map(function (c) { return decorate(c, today); });
    var liveTotal = all.filter(function (i) { return !i.expired; }).length;
    if (!liveTotal) { hideEmptySection(); return; }
    renderStats(all, today);
    renderChips(all);

    var list = all.filter(function (i) {
      if (i.expired && !state.showExpired) return false;
      if (state.from && MALL_MATCH[state.from] && !MALL_MATCH[state.from].test(i.data)) return false;
      if (state.cat !== "전체" && i.data.category !== state.cat) return false;
      if (!matchesWhen(i, state.when)) return false;
      return matchesQuery(i, state.q);
    });
    list = sortItems(list);

    el.cpList.innerHTML = list.map(cardHTML).join("");
    el.cpList.hidden = list.length === 0;
    el.cpEmpty.hidden = list.length !== 0;
    if (list.length === 0 && el.cpEmptyTitle) {
      /* '자료가 아예 없음'과 '필터에 안 맞음'을 나눠 안내한다 */
      var liveCount = all.filter(function (i) { return !i.expired; }).length;
      var filtered = !!(state.q || state.from || state.when || state.cat !== "전체");
      if (!all.length) {
        el.cpEmptyTitle.textContent = "오늘 확인된 쿠폰이 없어요";
        el.cpEmptySub.textContent = "쿠폰은 매일 아침 6시 30분에 새로 확인해요. 내일 다시 들러 주세요.";
      } else if (!liveCount && !state.showExpired && !filtered) {
        el.cpEmptyTitle.textContent = "지금 진행 중인 쿠폰이 없어요";
        el.cpEmptySub.textContent = "모두 마감됐어요. '지난 쿠폰 보기'로 최근 혜택을 확인할 수 있어요.";
      } else if (state.when && !state.q) {
        el.cpEmptyTitle.textContent = WHEN_LABEL[state.when] + "인 쿠폰은 지금 없어요";
        el.cpEmptySub.textContent = "'전체'를 누르면 진행 중인 쿠폰을 마감 임박순으로 볼 수 있어요.";
      } else {
        el.cpEmptyTitle.textContent = "조건에 맞는 쿠폰이 없어요";
        el.cpEmptySub.textContent = "검색어를 줄이거나 필터를 초기화해 보세요.";
      }
    }

    var activeCount = all.filter(function (i) { return !i.expired; }).length;
    var expiredCount = all.length - activeCount;
    var msg;
    if (state.from && MALL_MATCH[state.from]) {
      msg = esc(MALL_MATCH[state.from].text) + " <b>" + list.length + "</b>건 표시";
    } else {
      msg = "진행 중 <b>" + activeCount + "</b>개";
      if (expiredCount) msg += state.showExpired ? " · 지난 쿠폰 " + expiredCount + "개 포함" : " · 지난 쿠폰 " + expiredCount + "개 숨김";
      if (list.length !== activeCount) msg += " · 현재 " + list.length + "개 표시";
    }
    el.cpMeta.innerHTML = msg;

    el.cpExpired.textContent = "지난 쿠폰 보기" + (expiredCount ? " (" + expiredCount + ")" : "");
    el.cpExpired.hidden = expiredCount === 0;
    el.cpExpired.classList.toggle("is-on", state.showExpired);
    el.cpExpired.setAttribute("aria-pressed", state.showExpired ? "true" : "false");
    el.cpClear.hidden = !state.q;
    renderBanner();
  }

  /* ── 몰 랭킹 관련 쿠폰 배너 ─────────────── */
  function renderBanner() {
    if (!el.cpBanner) return;
    if (state.mode === "coupon" || !state.loaded) { el.cpBanner.hidden = true; return; }
    var mallEl = document.querySelector("#malls .mall.is-on");
    if (!mallEl) { el.cpBanner.hidden = true; return; }
    var key = mallEl.getAttribute("data-mall");
    var m = MALL_MATCH[key];
    if (!m) { el.cpBanner.hidden = true; return; }
    var today = todayKST();
    var hits = state.coupons.filter(function (c) {
      if (decorate(c, today).expired) return false;
      return m.test(c);
    });
    if (!hits.length) { el.cpBanner.hidden = true; return; }
    el.cpBanner.setAttribute("data-from", key);
    el.cpBanner.innerHTML =
      '<span class="cp-banner-ico" aria-hidden="true">🏷️</span>' +
      '<span class="cp-banner-txt"><b>' + esc(m.text) + " " + hits.length + "건</b>" +
      "<span>" + esc(m.label) + " 랭킹 보기 전에 쿠폰부터 확인하세요</span></span>" +
      '<span class="cp-banner-go" aria-hidden="true">→</span>';
    el.cpBanner.hidden = false;
  }

  /* ── 상세 시트 ────────────────────────── */
  function detailHTML(item) {
    var c = item.data;
    var dl = deadline(item);
    var url = safeUrl(c.url);
    var period = (c.starts_at ? fmtDot(c.starts_at) : "확인되지 않음") + " ~ " + fmtDot(c.expires_at);
    return '<div class="cp-hero">' +
        '<div class="cp-hero-emoji" aria-hidden="true">' + esc(c.emoji || "🏷️") + "</div>" +
        "<div>" +
          '<div class="cp-hero-badges"><span class="cp-cat">' + esc(c.category || "기타") + "</span>" +
            '<span class="cp-dday ' + dl.cls + '">' + esc(dl.text) + "</span></div>" +
          '<h2 id="cpSheetTitle">' + esc(c.brand) + "</h2>" +
          '<p class="cp-hero-title">' + esc(c.title) + "</p>" +
        "</div>" +
      "</div>" +
      '<p class="cp-benefit-box">' + esc(c.benefit) + "</p>" +
      '<div class="sec"><h3><span class="ico">📋</span>사용 조건</h3>' +
        '<p class="body-text">' + esc(c.conditions || "별도로 안내된 조건이 없습니다. 공식 페이지에서 확인해 주세요.") + "</p></div>" +
      '<div class="sec"><h3><span class="ico">🗓️</span>혜택 기간</h3>' +
        '<table class="spec"><tbody>' +
          "<tr><th>기간</th><td>" + esc(period) + "</td></tr>" +
          "<tr><th>확인일</th><td>" + esc(c.verified_at || "-") + "</td></tr>" +
          (c.source ? "<tr><th>출처</th><td>" + esc(c.source) + "</td></tr>" : "") +
        "</tbody></table></div>" +
      (c.code
        ? '<div class="cp-code"><code>' + esc(c.code) + "</code>" +
          '<button class="btn sm ghost" type="button" id="cpCopyCode" data-copy="' + esc(c.code) + '">코드 복사</button></div>'
        : "") +
      (url ? '<div class="sec"><h3><span class="ico">🔗</span>공식 안내</h3><p class="note">아래 버튼으로 브랜드 공식 혜택 페이지를 새 탭에서 열 수 있습니다.</p></div>' : "") +
      '<div class="sec"><p class="note">쿠폰 조건과 기간은 브랜드 사정에 따라 예고 없이 바뀌거나 조기 종료될 수 있습니다. 결제 전 공식 안내를 다시 확인해 주세요. 이 화면은 정보를 정리해 안내할 뿐 할인 적용을 보장하지 않습니다.</p></div>';
  }

  function findCoupon(id) {
    return state.coupons.filter(function (c) { return c.id === id; })[0] || null;
  }

  function openDetail(id, opts) {
    opts = opts || {};
    var c = findCoupon(id);
    if (!c) {
      if (!opts.silent) toast("종료되었거나 찾을 수 없는 쿠폰이에요");
      return;
    }
    var item = decorate(c, todayKST());
    state.detail = id;
    el.cpSheetBody.innerHTML = detailHTML(item);
    var url = safeUrl(c.url);
    if (item.expired || !url) {
      el.cpOfficial.removeAttribute("href");
      el.cpOfficial.classList.add("is-off");
      el.cpOfficial.textContent = item.expired ? "종료된 혜택" : "공식 페이지 없음";
    } else {
      el.cpOfficial.href = url;
      el.cpOfficial.classList.remove("is-off");
      el.cpOfficial.textContent = (item.upcoming ? "공식 혜택 미리 보기 ↗" : "공식 혜택 보기 ↗");
    }
    el.cpSheet.hidden = false;
    el.cpSheetBackdrop.hidden = false;
    document.body.classList.add("no-scroll");
    el.cpSheetBody.scrollTop = 0;
    if (opts.hash !== false) pushHash({ c: id });
    try { el.cpSheetClose.focus({ preventScroll: true }); } catch (e) {}
  }

  function closeSheet(opts) {
    opts = opts || {};
    if (!el.cpSheet) return;
    state.detail = null;
    if (el.cpSheet.hidden) return;
    el.cpSheet.hidden = true;
    el.cpSheetBackdrop.hidden = true;
    var rankSheet = document.getElementById("sheet");
    if (!rankSheet || rankSheet.hidden) document.body.classList.remove("no-scroll");
    if (!opts.silent && state.mode === "coupon") replaceHash({});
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

  /* 보여 줄 쿠폰이 하나도 없으면(전부 마감·자료 없음) 안내 문구만 뜨는 빈 패널을 남기지 않고
     모드 버튼과 패널을 함께 숨긴다. build_static.py도 같은 판단을 빌드할 때 한다. */
  function hideEmptySection() {
    if (el.couponPanel) {
      el.couponPanel.hidden = true;
      el.couponPanel.setAttribute("data-off", "1");
    }
    var b = document.querySelector('.mode-btn[data-mode="coupon"]');
    if (b) { b.hidden = true; b.setAttribute("aria-hidden", "true"); b.tabIndex = -1; }
    document.body.setAttribute("data-coupon-off", "1");
    if (state.mode === "coupon") {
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
      document.body.classList.toggle("mode-coupon", mode === "coupon");
      el.couponPanel.hidden = mode !== "coupon";
      syncModes();
    }
    if (mode === "coupon") {
      if (changed) closeRankOverlays();
      if (!opts.keep) {
        state.q = "";
        state.from = "";
        state.when = "";
        state.showExpired = opts.expired !== undefined ? opts.expired : false;
        if (el.cpSearch) el.cpSearch.value = "";
      }
      if (opts.cat) state.cat = opts.cat;
      render();
      if (opts.hash !== false && location.hash.indexOf("view=coupon") === -1) pushHash({});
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

  window.RKCoupon = {
    show: function (opts) { setMode("coupon", opts || {}); },
    hide: function (opts) { if (state.mode === "coupon") setMode("rank", opts || { hash: false }); },
    matchCount: function (key) {
      if (!state.loaded || !MALL_MATCH[key]) return 0;
      var today = todayKST();
      return state.coupons.filter(function (c) {
        return !decorate(c, today).expired && MALL_MATCH[key].test(c);
      }).length;
    },
    openFrom: function (key) {
      if (!MALL_MATCH[key]) return;
      state.from = key;
      state.cat = "전체";
      state.when = "";
      setMode("coupon", { keep: true, hash: true });
    },
    loaded: function () { return state.loaded; },
    /* coupon-plus.js(알림·소셜 카드·공유)가 쓰는 읽기 전용 자료: 진행 중 쿠폰을 마감 임박순으로 */
    active: function () {
      if (!state.loaded) return [];
      var today = todayKST();
      var arr = state.coupons.map(function (c) { return decorate(c, today); })
        .filter(function (i) { return !i.expired && !i.upcoming; });
      arr.sort(function (a, b) {
        var e = String(a.data.expires_at).localeCompare(String(b.data.expires_at));
        return e !== 0 ? e : String(a.data.brand).localeCompare(String(b.data.brand), "ko");
      });
      return arr.map(function (i) {
        return { data: i.data, dDay: i.dDay, label: deadline(i).text, cls: deadline(i).cls };
      });
    },
    find: function (id) { return findCoupon(id); },
    config: function () { return state.config || {}; },
    today: todayKST,
    toast: function (msg) { toast(msg); },
    rerender: function () { render(); },
    copy: function (text) { return copyText(text); }
  };

  function applyCouponHash(h, opts) {
    var incomingCat = h.cat || "전체";
    state.cat = incomingCat;
    state.when = WHEN_LABEL[h.when] ? h.when : "";
    state.showExpired = h.expired === "1";
    state.from = h.from || "";
    if (state.from && MALL_MATCH[state.from]) {
      el.cpChips.scrollLeft = 0;
    }
    if (opts && opts.resetQuery) {
      state.q = "";
      el.cpSearch.value = "";
    }
    if (!state.loaded) { state.pendingC = h.c || null; return; }
    render();
    if (h.c) openDetail(h.c, { hash: false });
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

  function loadCoupons(force) {
    if (state.loading && !force) return state.loading;
    if (state.loaded && !force) return Promise.resolve();
    state.loading = fetchAt(0).then(function (data) {
      state.coupons = Array.isArray(data.coupons) ? data.coupons : [];
      state.config = data.config || {};
      state.loaded = true;
      state.loading = null;
      render();
      try { document.dispatchEvent(new CustomEvent("rk:coupons-loaded")); } catch (e) {}
      if (state.pendingC) {
        var id = state.pendingC;
        state.pendingC = null;
        openDetail(id, { hash: false, silent: true });
      }
      return data;
    }).catch(function (err) {
      state.loading = null;
      state.loaded = false;
      if (el.cpMeta && state.mode === "coupon") el.cpMeta.textContent = "쿠폰 목록을 불러오지 못했어요.";
      if (el.cpList) el.cpList.hidden = true;
      if (el.cpEmpty) {
        el.cpEmpty.hidden = false;
        el.cpEmptyTitle.textContent = "쿠폰 목록을 불러오지 못했습니다";
        el.cpEmptySub.textContent = "네트워크 상태를 확인한 뒤 새로고침해 주세요. (" + err.message + ")";
      }
      return null;
    });
    return state.loading;
  }

  /* ── 이벤트 ───────────────────────────── */
  function bind() {
    /* 모드 버튼은 app.js가 통합 관리한다(window.RKCoupon.show/hide). */
    el.cpChips.addEventListener("click", function (e) {
      var clear = e.target.closest("[data-clear-from]");
      if (clear) {
        state.from = "";
        render();
        pushHash({ from: "" });
        return;
      }
      var b = e.target.closest(".cp-chip");
      if (!b) return;
      var when = b.getAttribute("data-when");
      if (when) {
        if (state.when === when && !state.from) return;
        state.when = when;
        state.cat = "전체";
        state.from = "";
        render();
        pushHash({ from: "" });
        return;
      }
      var cat = b.getAttribute("data-cat");
      if (!cat) return;
      if (cat === state.cat && !state.from && !state.when) return;
      state.cat = cat;
      state.when = "";
      state.from = "";
      render();
      pushHash({ from: "" });
    });

    var t = null;
    el.cpSearch.addEventListener("input", function () {
      el.cpClear.hidden = !el.cpSearch.value;
      if (state.from) { state.from = ""; replaceHash({ from: "" }); render(); }
      clearTimeout(t);
      t = setTimeout(function () { state.q = el.cpSearch.value.trim(); render(); }, 120);
    });
    el.cpClear.addEventListener("click", function () {
      el.cpSearch.value = ""; state.q = ""; el.cpClear.hidden = true; render(); el.cpSearch.focus();
    });
    el.cpSort.addEventListener("change", function () {
      state.sort = el.cpSort.value;
      render();
    });
    el.cpExpired.addEventListener("click", function () {
      state.showExpired = !state.showExpired;
      render();
      pushHash({});
    });
    el.cpRetry.addEventListener("click", function () {
      state.loaded = false;
      el.cpEmpty.hidden = true;
      loadCoupons(true);
    });

    el.cpList.addEventListener("click", function (e) {
      var bellBtn = e.target.closest("[data-alert]");
      if (bellBtn) {
        e.preventDefault();
        if (window.RKCouponPlus) window.RKCouponPlus.toggleAlert(bellBtn.getAttribute("data-alert"));
        return;
      }
      var copy = e.target.closest("[data-copy]");
      if (copy) {
        e.preventDefault();
        var code = copy.getAttribute("data-copy");
        copyText(code).then(function () {
          toast(code + " 코드를 복사했어요");
        }).catch(function () {
          toast("복사가 안 되면 코드를 직접 선택해 주세요: " + code);
        });
        return;
      }
      if (e.target.closest("a.cp-cta")) return;
      var card = e.target.closest(".cp-card");
      if (card) openDetail(card.getAttribute("data-id"));
    });

    el.cpBanner.addEventListener("click", function () {
      var from = el.cpBanner.getAttribute("data-from");
      var m = MALL_MATCH[from];
      if (!m) return;
      state.from = from;
      state.cat = "전체";
      state.when = "";
      setMode("coupon", { keep: true, hash: false });
      pushHash({ from: from });
      render();
    });

    el.cpSheetClose.addEventListener("click", function () { closeSheet(); });
    el.cpSheetBackdrop.addEventListener("click", function () { closeSheet(); });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !el.cpSheet.hidden) closeSheet();
    });

    el.cpSheetBody.addEventListener("click", function (e) {
      var btn = e.target.closest("#cpCopyCode");
      if (!btn) return;
      var code = btn.getAttribute("data-copy");
      copyText(code).then(function () { toast(code + " 코드를 복사했어요"); })
        .catch(function () { toast("복사가 안 되면 코드를 직접 선택해 주세요"); });
    });

    el.cpCopyInfo.addEventListener("click", function () {
      var c = findCoupon(state.detail);
      if (!c) return;
      var item = decorate(c, todayKST());
      var dl = deadline(item);
      var lines = [
        "[쿠폰픽] " + c.brand,
        c.title,
        "혜택: " + c.benefit,
        c.conditions ? "조건: " + c.conditions : "",
        "기간: " + (c.starts_at ? fmtDot(c.starts_at) : "확인되지 않음") + " ~ " + fmtDot(c.expires_at) + " (" + dl.text + ")",
        c.code ? "코드: " + c.code : "",
        safeUrl(c.url) ? "공식: " + c.url : ""
      ].filter(Boolean);
      copyText(lines.join("\n")).then(function () {
        toast("쿠폰 정보를 복사했어요");
      }).catch(function () {
        toast("복사가 실패했어요. 화면의 내용을 직접 선택해 주세요");
      });
    });

    window.addEventListener("popstate", function () {
      var h = parseHash();
      if (h.view === "coupon") {
        if (state.mode !== "coupon") setMode("coupon", { hash: false, keep: true });
        applyCouponHash(h, { resetQuery: !h.from });
      } else if (state.mode === "coupon") {
        setMode("rank", { hash: false, silent: true });
        closeSheet({ silent: true });
      }
    });

    var reload = document.getElementById("reloadBtn");
    if (reload) {
      reload.addEventListener("click", function () {
        if (state.mode === "coupon") loadCoupons(true);
      });
    }

    /* 몰 선택이 바뀌면 관련 쿠폰 배너도 다시 계산 */
    var malls = document.getElementById("malls");
    if (malls && "MutationObserver" in window) {
      new MutationObserver(function () { renderBanner(); })
        .observe(malls, { subtree: true, attributes: true, attributeFilter: ["class"] });
    }
  }

  /* ── 시작 ─────────────────────────────── */
  function init() {
    if (!el.modes || !el.couponPanel) return;
    bind();

    var h = parseHash();
    if (h.view === "coupon") {
      setMode("coupon", { hash: false, keep: true });
      applyCouponHash(h, {});
    } else {
      el.couponPanel.hidden = true;
    }
    loadCoupons();
    setTimeout(renderBanner, 1500);
    setTimeout(renderBanner, 3000);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
