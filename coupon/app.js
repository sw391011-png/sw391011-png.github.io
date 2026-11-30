/* 쿠폰픽 app — 데이터 로드·필터·정렬·복사·제보 */
(function () {
  "use strict";

  var DATA_URL = "./coupons.json";
  var FALLBACK_CATEGORIES = ["편의점·마트", "카페·간식", "배달·외식", "쇼핑·패션", "페이·적립"];

  var state = {
    coupons: [],
    config: {},
    category: "전체",
    query: "",
    showExpired: false,
    sort: "deadline"
  };

  var el = {
    grid: document.getElementById("couponList"),
    chips: document.getElementById("categoryChips"),
    search: document.getElementById("search"),
    clearSearch: document.getElementById("clearSearch"),
    sort: document.getElementById("sort"),
    showExpired: document.getElementById("showExpired"),
    showExpiredLabel: document.querySelector(".switch span"),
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
    copyReport: document.getElementById("copyReport")
  };

  /* ---------- 날짜 (KST 기준) ---------- */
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

  function pad(n) { return String(n).padStart(2, "0"); }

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

  function deadlineLabel(item) {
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
    var active = items.filter(function (i) { return !i.expired; });
    var todayCount = active.filter(function (i) { return i.dDay === 0; }).length;
    var weekCount = active.filter(function (i) { return i.dDay > 0 && i.dDay <= 7; }).length;

    el.statTotal.textContent = active.length;
    el.statToday.textContent = todayCount;
    el.statWeek.textContent = weekCount;
    var updated = state.config.lastUpdated || today;
    el.statUpdated.textContent = fmtKorean(updated);
    el.footUpdated.textContent = updated.replace(/-/g, ".");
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
        ? items.filter(function (i) { return !i.expired; }).length
        : items.filter(function (i) { return !i.expired && i.data.category === cat; }).length;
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
        if (a.expired !== b.expired) return a.expired ? 1 : -1;
        var e = String(a.data.expires_at).localeCompare(String(b.data.expires_at));
        return e !== 0 ? e : String(a.data.brand).localeCompare(String(b.data.brand), "ko");
      });
    }
    return arr;
  }

  function cardHTML(item) {
    var c = item.data;
    var dl = deadlineLabel(item);
    var url = safeUrl(c.url);
    var action;

    if (item.expired) {
      action = '<button class="cta disabled" type="button" disabled>종료된 쿠폰</button>';
    } else if (c.code) {
      action = '<button class="cta code" type="button" data-copy="' + esc(c.code) + '"' +
        ' data-brand="' + esc(c.brand) + '">코드 복사</button>';
    } else if (url) {
      action = '<a class="cta" href="' + esc(url) + '" target="_blank" rel="noopener noreferrer"' +
        ' aria-label="' + esc(c.brand) + " " + esc(c.title) + ' 공식 페이지 새 탭으로 열기">혜택 받기 ↗</a>';
    } else {
      action = '<button class="cta disabled" type="button" disabled>공식 페이지 확인</button>';
    }

    return '<article class="card' + (item.expired ? " is-expired" : "") + '" data-id="' + esc(c.id) + '">' +
      '<div class="card-top">' +
        '<span class="brand-badge"><span class="emoji" aria-hidden="true">' + esc(c.emoji || "🏷️") + '</span>' +
          '<span class="name">' + esc(c.brand) + "</span></span>" +
        '<span class="cat-tag">' + esc(c.category) + "</span>" +
      "</div>" +
      "<h3>" + esc(c.title) + "</h3>" +
      '<p class="benefit">' + esc(c.benefit) + "</p>" +
      '<p class="cond">' + esc(c.conditions) + "</p>" +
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

    var list = all.filter(function (i) {
      if (i.expired && !state.showExpired) return false;
      if (state.category !== "전체" && i.data.category !== state.category) return false;
      return matchesQuery(i, state.query);
    });
    list = sortItems(list);

    el.grid.innerHTML = list.map(cardHTML).join("");
    el.grid.hidden = list.length === 0;
    el.empty.hidden = list.length !== 0;

    var activeCount = all.filter(function (i) { return !i.expired; }).length;
    var expiredCount = all.length - activeCount;
    var msg = "<b>" + activeCount + "</b>개 진행 중";
    if (state.showExpired && expiredCount) msg += " · 지난 쿠폰 " + expiredCount + "개 포함";
    if (list.length !== activeCount && !(state.showExpired && list.length === all.length)) {
      msg += " · 현재 " + list.length + "개 표시";
    }
    if (!state.showExpired && expiredCount) {
      msg += " · 지난 쿠폰 " + expiredCount + "개는 숨김";
    }
    el.meta.innerHTML = msg;
    el.showExpiredLabel.textContent = expiredCount
      ? "지난 쿠폰 보기 (" + expiredCount + ")"
      : "지난 쿠폰 보기";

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

  el.reset.addEventListener("click", function () {
    state.category = "전체";
    state.query = "";
    state.showExpired = false;
    el.search.value = "";
    el.showExpired.checked = false;
    render();
  });

  el.grid.addEventListener("click", function (e) {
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

  load();
})();
