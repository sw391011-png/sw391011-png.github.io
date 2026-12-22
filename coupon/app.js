/* 쿠폰픽 app — 데이터 로드·필터·정렬·복사·제보 */
(function () {
  "use strict";

  var DATA_URL = "./coupons.json";
  var FALLBACK_CATEGORIES = ["편의점·마트", "카페·간식", "배달·외식", "쇼핑·패션", "페이·적립"];

  var KKW = "coupon-keywords-v1";
  var BOXW = "coupon-mybox-v1";
  var SEENW = "coupon-kw-seen-v1";
  function loadJSON(k, d) { try { var v = JSON.parse(localStorage.getItem(k) || "null"); return v == null ? d : v; } catch (e) { return d; } }
  function saveJSON(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

  var state = {
    coupons: [],
    config: {},
    category: "전체",
    query: "",
    showExpired: false,
    showUpcoming: false,
    sort: "deadline",
    keywords: loadJSON(KKW, []),
    kwOnly: false,
    box: loadJSON(BOXW, {})
  };
  if (!Array.isArray(state.keywords)) state.keywords = [];
  if (!state.box || typeof state.box !== "object") state.box = {};

  var el = {
    grid: document.getElementById("couponList"),
    chips: document.getElementById("categoryChips"),
    search: document.getElementById("search"),
    clearSearch: document.getElementById("clearSearch"),
    sort: document.getElementById("sort"),
    showExpired: document.getElementById("showExpired"),
    showExpiredLabel: document.getElementById("showExpired").parentElement.querySelector("span"),
    showUpcoming: document.getElementById("showUpcoming"),
    showUpcomingLabel: document.getElementById("showUpcoming").parentElement.querySelector("span"),
    meta: document.getElementById("resultMeta"),
    empty: document.getElementById("emptyState"),
    reset: document.getElementById("resetFilters"),
    statTotal: document.getElementById("statTotal"),
    statToday: document.getElementById("statToday"),
    statWeek: document.getElementById("statWeek"),
    statUpdated: document.getElementById("statUpdated"),
    footUpdated: document.getElementById("footUpdated"),
    toast: document.getElementById("toast"),
    modal: document.getElementById("reportModal"),
    form: document.getElementById("reportForm"),
    rBrand: document.getElementById("rBrand"),
    rBenefit: document.getElementById("rBenefit"),
    rExpires: document.getElementById("rExpires"),
    rUrl: document.getElementById("rUrl"),
    formLink: document.getElementById("formLink"),
    formHint: document.getElementById("formHint"),
    copyReport: document.getElementById("copyReport"),
    keywordInput: document.getElementById("keywordInput"),
    keywordAdd: document.getElementById("keywordAdd"),
    kwOnlyBtn: document.getElementById("kwOnlyBtn"),
    keywordChips: document.getElementById("keywordChips"),
    kwAlert: document.getElementById("kwAlert"),
    myBox: document.getElementById("myBox"),
    myBoxList: document.getElementById("myBoxList"),
    myBoxCount: document.getElementById("myBoxCount")
  };

  /* ---------- 날짜 (KST 기준) ---------- */
  function todayKST() {
    // Korea Standard Time is UTC+09:00; avoid locale-dependent date strings.
    var d = new Date(Date.now() + 9 * 3600000);
    return d.getUTCFullYear() + "-" + pad(d.getUTCMonth() + 1) + "-" + pad(d.getUTCDate());
  }

  function pad(n) { return String(n).padStart(2, "0"); }

  function toUTC(iso) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(iso || ""))) return NaN;
    var p = iso.split("-");
    var t = Date.UTC(+p[0], +p[1] - 1, +p[2]);
    return new Date(t).toISOString().slice(0, 10) === iso ? t : NaN;
  }

  function dayDiff(fromISO, toISO) {
    var a = toUTC(fromISO), b = toUTC(toISO);
    if (isNaN(a) || isNaN(b)) return null;
    return Math.round((b - a) / 86400000);
  }

  function fmtDot(iso) {
    var p = String(iso || "").split("-");
    return p.length === 3 ? p[1] + "." + p[2] : iso;
  }

  function fmtKorean(iso) {
    var p = String(iso || "").split("-");
    return p.length === 3 ? (+p[1]) + "월 " + (+p[2]) + "일" : iso;
  }

  /* ---------- 상태 계산 ---------- */
  function decorate(c, today) {
    var dLeft = dayDiff(today, c.expires_at);
    var dStart = c.starts_at ? dayDiff(today, c.starts_at) : null;
    var unverified = dLeft === null || dStart === null || dStart > dLeft;
    var expired = !unverified && dLeft < 0;
    var upcoming = !unverified && dStart > 0;
    var active = !unverified && !expired && !upcoming;
    return {
      data: c,
      expired: expired,
      active: active,
      unverified: unverified,
      upcoming: upcoming,
      dDay: dLeft,
      urgency: unverified ? "unverified" : expired ? "expired" : upcoming ? "upcoming" : (dLeft === 0 ? "today" : (dLeft <= 7 ? "week" : "soon"))
    };
  }

  function deadlineLabel(item) {
    if (item.unverified) return { cls: "", text: "기간 확인 필요" };
    if (item.expired) return { cls: "", text: "마감 " + fmtDot(item.data.expires_at) };
    if (item.upcoming) return { cls: "upcoming", text: fmtKorean(item.data.starts_at) + " 시작" };
    if (item.dDay === 0) return { cls: "today", text: "오늘 마감" };
    if (item.dDay <= 7) return { cls: "week", text: "이번 주 마감 · D-" + item.dDay };
    return { cls: "soon", text: "D-" + item.dDay };
  }

  /* ---------- 렌더 ---------- */
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  function safeUrl(u) {
    return /^https?:\/\//i.test(String(u || "")) ? u : "";
  }

  function renderStats(items, today) {
    var active = items.filter(function (i) { return i.active; });
    var todayCount = active.filter(function (i) { return i.dDay === 0; }).length;
    var weekCount = active.filter(function (i) { return i.dDay > 0 && i.dDay <= 7; }).length;

    el.statTotal.textContent = active.length;
    el.statToday.textContent = todayCount;
    el.statWeek.textContent = weekCount;
    var updated = state.config.lastUpdated;
    var validUpdate = !isNaN(toUTC(updated));
    el.statUpdated.textContent = validUpdate ? fmtKorean(updated) : "미확인";
    el.footUpdated.textContent = validUpdate ? updated.replace(/-/g, ".") : "미확인";
  }

  function renderChips(items) {
    var cats = ["전체"];
    var seen = {};
    items.forEach(function (i) {
      var c = i.data.category;
      if (c && !seen[c]) { seen[c] = 1; cats.push(c); }
    });
    FALLBACK_CATEGORIES.forEach(function (c) {
      if (!seen[c] && items.some(function (i) { return i.data.category === c; })) { cats.push(c); }
    });

    el.chips.innerHTML = cats.map(function (cat) {
      var count = cat === "전체"
        ? items.filter(function (i) { return i.active; }).length
        : items.filter(function (i) { return i.active && i.data.category === cat; }).length;
      var sel = state.category === cat;
      return '<button class="chip" type="button" role="tab" data-cat="' + esc(cat) + '"' +
        ' aria-selected="' + (sel ? "true" : "false") + '">' + esc(cat) +
        '<span class="chip-count">' + count + "</span></button>";
    }).join("");
  }

  function matchesQuery(item, q) {
    if (!q) return true;
    var c = item.data;
    var hay = [c.brand, c.title, c.benefit, c.conditions, c.category, c.source]
      .join(" ").toLowerCase();
    return q.toLowerCase().split(/\s+/).every(function (word) {
      return !word || hay.indexOf(word) !== -1;
    });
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
        var order = function (i) { return i.active ? 0 : i.upcoming ? 1 : 2; };
        if (order(a) !== order(b)) return order(a) - order(b);
        var e = String(a.upcoming ? a.data.starts_at : a.data.expires_at).localeCompare(String(b.upcoming ? b.data.starts_at : b.data.expires_at));
        return e !== 0 ? e : String(a.data.brand).localeCompare(String(b.data.brand), "ko");
      });
    }
    return arr;
  }

  /* ── 관심 키워드 (로컬 매칭) ── */
  function kwHay(item) {
    var c = item.data || item;
    return [c.brand, c.title, c.benefit, c.conditions, c.category].join(" ").toLowerCase();
  }
  function kwMatch(item) {
    if (!state.keywords.length) return false;
    var hay = kwHay(item);
    return state.keywords.some(function (k) { return k && hay.indexOf(String(k).toLowerCase()) !== -1; });
  }
  function kwMatches(items) { return items.filter(function (i) { return i.active && kwMatch(i); }); }
  function loadSeen() { var a = loadJSON(SEENW, []); return Array.isArray(a) ? a : []; }
  function renderKeywords(all) {
    if (!el.keywordChips) return;
    el.keywordChips.innerHTML = state.keywords.map(function (k, i) {
      return '<span class="kw-chip">🔔 ' + esc(k) + '<button type="button" data-kwdel="' + i + '" aria-label="' + esc(k) + ' 키워드 삭제">✕</button></span>';
    }).join("");
    if (el.kwOnlyBtn) {
      el.kwOnlyBtn.setAttribute("aria-pressed", state.kwOnly ? "true" : "false");
      el.kwOnlyBtn.style.background = state.kwOnly ? "var(--text)" : "";
      el.kwOnlyBtn.style.color = state.kwOnly ? "#fff" : "";
    }
    if (el.kwAlert) {
      if (!state.keywords.length || !all) { el.kwAlert.hidden = true; el.kwAlert.innerHTML = ""; }
      else {
        var hits = kwMatches(all);
        var seen = loadSeen();
        var fresh = hits.filter(function (x) { return seen.indexOf(x.data.id) === -1; });
        el.kwAlert.hidden = false;
        el.kwAlert.innerHTML = '🔔 관심 키워드와 맞는 진행 중 쿠폰 <b>' + hits.length + '개</b>' +
          (fresh.length ? ' · 새로 생긴 쿠폰 <b>' + fresh.length + '개</b>' : ' · 새 쿠폰 없음') +
          (fresh.length ? ' <button type="button" id="kwSeenBtn">새 쿠폰 확인 완료</button>' : '');
      }
    }
  }
  function addKeyword() {
    if (!el.keywordInput) return;
    var v = (el.keywordInput.value || "").trim().replace(/^#/, "");
    if (!v) { toast("관심 키워드를 입력해 주세요"); el.keywordInput.focus(); return; }
    if (state.keywords.some(function (k) { return k.toLowerCase() === v.toLowerCase(); })) { toast("이미 추가한 키워드예요"); return; }
    state.keywords.push(v.slice(0, 20));
    saveJSON(KKW, state.keywords);
    el.keywordInput.value = "";
    render();
    toast("'" + v + "' 키워드 알림을 켰어요 🔔");
  }
  function markSeen() {
    var today = todayKST();
    var all = state.coupons.map(function (c) { return decorate(c, today); });
    saveJSON(SEENW, Array.from(new Set(loadSeen().concat(kwMatches(all).map(function (x) { return x.data.id; })))));
    render();
    toast("관심 키워드 새 쿠폰을 확인 처리했어요");
  }

  /* ── 내 쿠폰함 (찜·사용완료) ── */
  function boxCounts() {
    var w = 0, d = 0;
    Object.keys(state.box).forEach(function (id) { if (state.box[id] === "wish") w++; else if (state.box[id] === "done") d++; });
    return { wish: w, done: d };
  }
  function renderMyBox(all) {
    if (!el.myBoxList) return;
    var cnt = boxCounts();
    if (el.myBoxCount) el.myBoxCount.textContent = "찜 " + cnt.wish + " · 사용완료 " + cnt.done;
    var picked = (all || []).filter(function (x) { return state.box[x.data.id]; });
    picked.sort(function (a, b) {
      var oa = state.box[a.data.id] === "wish" ? 0 : 1, ob = state.box[b.data.id] === "wish" ? 0 : 1;
      return oa - ob || String(a.data.expires_at).localeCompare(String(b.data.expires_at));
    });
    if (!picked.length) {
      el.myBoxList.innerHTML = '<p class="mybox-empty">아직 담은 쿠폰이 없어요. 카드의 ♡ 찜·✓ 사용완료를 누르면 여기에 모여요. (이 브라우저에만 저장)</p>';
      return;
    }
    el.myBoxList.innerHTML = picked.map(function (x) {
      var c = x.data, st = state.box[c.id];
      var url = safeUrl(c.url);
      return '<div class="mybox-item" data-mbid="' + esc(c.id) + '">' +
        '<span class="mb-tag ' + st + '">' + (st === "wish" ? "♡ 찜" : "✓ 사용완료") + '</span>' +
        '<span class="mb-title">' + esc(c.brand) + " · " + esc(c.title) + '<small>' + esc(deadlineLabel(x).text) + '</small></span>' +
        (url ? '<a href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">열기 ↗</a>' : '') +
        '<button type="button" data-mbrm="' + esc(c.id) + '">빼기</button>' +
        '</div>';
    }).join("");
  }
  function toggleBox(id, kind) {
    if (!id) return;
    if (state.box[id] === kind) delete state.box[id];
    else state.box[id] = kind;
    saveJSON(BOXW, state.box);
    render();
    toast(state.box[id] === "wish" ? "찜한 쿠폰에 담았어요 ♡" : state.box[id] === "done" ? "사용완료로 표시했어요 ✓" : "내 쿠폰함에서 뺐어요");
  }

  function cardHTML(item) {
    var c = item.data;
    var dl = deadlineLabel(item);
    var url = safeUrl(c.url);
    var action;

    if (item.expired) {
      action = '<button class="cta disabled" type="button" disabled>종료된 쿠폰</button>';
    } else if (!item.active) {
      action = url && item.upcoming ? '<a class="cta" href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">시작 전 · 공식 안내 ↗</a>' : '<button class="cta disabled" type="button" disabled>기간 확인 필요</button>';
    } else if (c.code) {
      action = '<button class="cta code" type="button" data-copy="' + esc(c.code) + '"' +
        ' data-brand="' + esc(c.brand) + '">코드 복사</button>';
    } else if (url) {
      action = '<a class="cta" href="' + esc(url) + '" target="_blank" rel="noopener noreferrer"' +
        ' aria-label="' + esc(c.brand) + " " + esc(c.title) + ' 공식 페이지 새 탭으로 열기">혜택 받기 ↗</a>';
    } else {
      action = '<button class="cta disabled" type="button" disabled>공식 페이지 확인</button>';
    }

    var st = state.box[c.id] || "";
    var kwHit = item.active && kwMatch(item);
    return '<article class="card' + (item.expired ? " is-expired" : "") + (kwHit ? " is-kw" : "") + '" data-id="' + esc(c.id) + '">' +
      '<div class="card-top">' +
        '<span class="brand-badge"><span class="emoji" aria-hidden="true">' + esc(c.emoji || "🏷️") + '</span>' +
          '<span class="name">' + esc(c.brand) + "</span></span>" +
        '<span class="cat-tag">' + esc(c.category) + "</span>" +
      "</div>" +
      "<h3>" + esc(c.title) + "</h3>" +
      '<p class="benefit">' + esc(c.benefit) + "</p>" +
      '<p class="cond">' + esc(c.conditions) + "</p>" +
      (kwHit ? '<span class="card-kw-badge">🔔 관심 키워드 일치</span>' : '') +
      '<div class="card-tools">' +
        '<button type="button" class="tool-btn wish" data-wish="' + esc(c.id) + '" aria-pressed="' + (st === "wish" ? "true" : "false") + '">♡ 찜</button>' +
        '<button type="button" class="tool-btn done" data-done="' + esc(c.id) + '" aria-pressed="' + (st === "done" ? "true" : "false") + '">✓ 사용완료</button>' +
      '</div>' +
      '<div class="card-foot">' +
        '<span class="deadline ' + dl.cls + '">' + esc(dl.text) + "</span>" +
        '<span class="verified">' + esc(fmtDot(c.verified_at)) + " 확인</span>" +
      "</div>" +
      action +
    "</article>";
  }

  function render() {
    var today = todayKST();
    var all = state.coupons.map(function (c) { return decorate(c, today); });

    renderStats(all, today);
    renderChips(all);
    renderKeywords(all);
    renderMyBox(all);

    var list = all.filter(function (i) {
      if (i.unverified || (i.upcoming && !state.showUpcoming) || (i.expired && !state.showExpired)) return false;
      if (state.category !== "전체" && i.data.category !== state.category) return false;
      if (state.kwOnly && !kwMatch(i)) return false;
      return matchesQuery(i, state.query);
    });
    list = sortItems(list);

    el.grid.innerHTML = list.map(cardHTML).join("");
    el.grid.hidden = list.length === 0;
    el.empty.hidden = list.length !== 0;

    var activeCount = all.filter(function (i) { return i.active; }).length;
    var expiredCount = all.filter(function (i) { return i.expired; }).length;
    var upcomingCount = all.filter(function (i) { return i.upcoming; }).length;
    var unverifiedCount = all.filter(function (i) { return i.unverified; }).length;
    var msg = "<b>" + activeCount + "</b>개 진행 중";
    if (upcomingCount) msg += " · 시작 예정 " + upcomingCount + "개" + (state.showUpcoming ? " 포함" : " 숨김");
    if (expiredCount) msg += " · 지난 쿠폰 " + expiredCount + "개" + (state.showExpired ? " 포함" : " 숨김");
    if (unverifiedCount) msg += " · 기간 확인 필요 " + unverifiedCount + "개 제외";
    msg += " · 현재 " + list.length + "개 표시";
    el.meta.innerHTML = msg;
    el.showExpiredLabel.textContent = "지난 쿠폰 보기" + (expiredCount ? " (" + expiredCount + ")" : "");
    el.showUpcomingLabel.textContent = "시작 예정 보기" + (upcomingCount ? " (" + upcomingCount + ")" : "");

    if (state.query) {
      el.clearSearch.hidden = false;
    } else {
      el.clearSearch.hidden = true;
    }
  }

  /* ---------- 토스트 ---------- */
  var toastTimer = null;
  function toast(message) {
    el.toast.textContent = message;
    el.toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.toast.classList.remove("show"); }, 2400);
  }

  /* ---------- 복사 ---------- */
  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text);
    }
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

  /* ---------- 이벤트 ---------- */
  el.chips.addEventListener("click", function (e) {
    var btn = e.target.closest(".chip");
    if (!btn) return;
    state.category = btn.dataset.cat;
    render();
  });

  var searchTimer = null;
  el.search.addEventListener("input", function () {
    clearTimeout(searchTimer);
    var v = el.search.value;
    searchTimer = setTimeout(function () {
      state.query = v.trim();
      render();
    }, 120);
  });
  el.clearSearch.addEventListener("click", function () {
    el.search.value = "";
    state.query = "";
    render();
    el.search.focus();
  });

  el.sort.addEventListener("change", function () {
    state.sort = el.sort.value;
    render();
  });

  el.showExpired.addEventListener("change", function () {
    state.showExpired = el.showExpired.checked;
    render();
  });

  el.showUpcoming.addEventListener("change", function () {
    state.showUpcoming = el.showUpcoming.checked;
    render();
  });

  el.reset.addEventListener("click", function () {
    state.category = "전체";
    state.query = "";
    state.showExpired = false;
    state.showUpcoming = false;
    el.showUpcoming.checked = false;
    state.kwOnly = false;
    el.search.value = "";
    el.showExpired.checked = false;
    render();
  });

  if (el.keywordAdd) el.keywordAdd.addEventListener("click", addKeyword);
  if (el.keywordInput) el.keywordInput.addEventListener("keydown", function (e) {
    if (e.key === "Enter") { e.preventDefault(); addKeyword(); }
  });
  if (el.kwOnlyBtn) el.kwOnlyBtn.addEventListener("click", function () {
    if (!state.keywords.length) { toast("먼저 관심 키워드를 추가해 주세요"); if (el.keywordInput) el.keywordInput.focus(); return; }
    state.kwOnly = !state.kwOnly;
    render();
  });
  if (el.keywordChips) el.keywordChips.addEventListener("click", function (e) {
    var b = e.target.closest("[data-kwdel]"); if (!b) return;
    var i = Number(b.getAttribute("data-kwdel"));
    var removed = state.keywords.splice(i, 1)[0];
    saveJSON(KKW, state.keywords);
    if (!state.keywords.length) state.kwOnly = false;
    render();
    toast("'" + removed + "' 키워드를 뺐어요");
  });
  if (el.kwAlert) el.kwAlert.addEventListener("click", function (e) {
    if (e.target.closest("#kwSeenBtn")) markSeen();
  });
  if (el.myBoxList) el.myBoxList.addEventListener("click", function (e) {
    var b = e.target.closest("[data-mbrm]"); if (!b) return;
    delete state.box[b.getAttribute("data-mbrm")];
    saveJSON(BOXW, state.box);
    render();
    toast("내 쿠폰함에서 뺐어요");
  });
  el.grid.addEventListener("click", function (e) {
    var wb = e.target.closest("[data-wish]");
    if (wb) { e.preventDefault(); toggleBox(wb.getAttribute("data-wish"), "wish"); return; }
    var db = e.target.closest("[data-done]");
    if (db) { e.preventDefault(); toggleBox(db.getAttribute("data-done"), "done"); return; }
    var btn = e.target.closest("[data-copy]");
    if (!btn) return;
    var code = btn.getAttribute("data-copy");
    copyText(code).then(function () {
      toast(code + " 코드를 복사했어요");
    }).catch(function () {
      toast("복사가 안 되면 코드를 직접 선택해 주세요: " + code);
    });
  });

  /* ---------- 제보 모달 ---------- */
  var lastFocused = null;

  function openModal() {
    lastFocused = document.activeElement;
    el.modal.hidden = false;
    document.body.style.overflow = "hidden";
    var formUrl = safeUrl(state.config.submitFormUrl);
    if (formUrl) {
      el.formLink.href = formUrl;
      el.formLink.hidden = false;
      el.formHint.textContent = "제보 폼으로 바로 보내거나, 아래 내용을 복사해 전달할 수 있어요.";
    } else {
      el.formLink.hidden = true;
      el.formHint.textContent = "복사한 내용을 운영자에게 전달해 주세요. 제출 폼이 준비되면 이 창에서 바로 보낼 수 있게 연결됩니다.";
    }
    setTimeout(function () { el.rBrand.focus(); }, 30);
  }

  function closeModal() {
    el.modal.hidden = true;
    document.body.style.overflow = "";
    if (lastFocused && typeof lastFocused.focus === "function") lastFocused.focus();
  }

  document.getElementById("openReport").addEventListener("click", openModal);
  document.getElementById("openReportFoot").addEventListener("click", openModal);
  document.getElementById("closeReport").addEventListener("click", closeModal);
  document.getElementById("cancelReport").addEventListener("click", closeModal);

  el.modal.addEventListener("click", function (e) {
    if (e.target === el.modal) closeModal();
  });

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && !el.modal.hidden) closeModal();
  });

  el.form.addEventListener("submit", function (e) {
    e.preventDefault();
    var brand = el.rBrand.value.trim();
    var benefit = el.rBenefit.value.trim();
    if (!brand || !benefit) {
      toast("브랜드와 할인 내용을 적어 주세요");
      (brand ? el.rBenefit : el.rBrand).focus();
      return;
    }
    var lines = [
      "[쿠폰 제보]",
      "브랜드: " + brand,
      "할인 내용: " + benefit,
      "마감일: " + (el.rExpires.value || "미확인"),
      "출처 링크: " + (el.rUrl.value.trim() || "없음")
    ];
    var text = lines.join("\n");
    copyText(text).then(function () {
      toast("제보 내용을 복사했어요. 운영자에게 전달해 주세요.");
      el.formHint.textContent = "복사했어요. 전달한 제보는 확인 후 목록에 반영됩니다.";
    }).catch(function () {
      toast("복사가 안 되면 내용을 직접 선택해 주세요");
    });
  });

  /* ---------- 데이터 로드 ---------- */
  function load() {
    fetch(DATA_URL, { cache: "no-store" })
      .then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.json();
      })
      .then(function (data) {
        state.coupons = Array.isArray(data.coupons) ? data.coupons : [];
        state.config = data.config || {};
        if (!state.coupons.length) throw new Error("empty");
        render();
      })
      .catch(function (err) {
        el.meta.textContent = "쿠폰 목록을 불러오지 못했어요.";
        el.grid.hidden = true;
        el.empty.hidden = false;
        el.empty.querySelector(".empty-title").textContent = "목록을 불러오지 못했습니다";
        el.empty.querySelector(".empty-sub").textContent =
          "네트워크 상태를 확인한 뒤 새로고침해 주세요. (" + err.message + ")";
        el.statTotal.textContent = "-";
        el.statToday.textContent = "-";
        el.statWeek.textContent = "-";
      });
  }

  // Refresh KST date after returning to a tab left open overnight.
  document.addEventListener("visibilitychange", function () {
    if (!document.hidden && state.coupons.length) render();
  });
  load();
})();
