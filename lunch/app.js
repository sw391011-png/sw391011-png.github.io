/* 오늘 뭐 먹지? — 상황별 메뉴 룰렛
   · 후보 구성: 상황·예산·종류 필터 → 최대 12개 무작위
   · 공유: ?pick=당첨메뉴&items=후보1,후보2… 로 결과·후보를 함께 전달
   · 기록: localStorage 에만 저장 (서버 전송 없음) */
(function () {
  "use strict";

  /* ── 상수 ── */
  var MAX = 12;
  var RECENT_KEY = "lunch_recent_v1";
  var MUTE_KEY = "lunch_muted_v1";
  var AVOID_KEY = "lunch_avoid_v1";
  var RECENT_DAYS = 3;
  var SITS = ["혼밥", "회식·모임", "비·국물", "해장", "다이어트", "고단백", "야식", "매운맛"];
  var BUDGETS = [
    { v: "low", label: "1만 원 이하", range: "6천~1만원" },
    { v: "mid", label: "1~2만 원", range: "1~2만원" },
    { v: "high", label: "2만 원+", range: "2만원 이상" }
  ];
  var TYPES = ["한식", "중식", "일식", "양식", "분식·패스트", "아시안", "카페·간식"];
  var AVOIDS = [
    { v: "매운맛", label: "🌶 매운맛" },
    { v: "해산물", label: "🐟 해산물" },
    { v: "면", label: "🍜 면류" },
    { v: "돼지", label: "🐖 돼지고기" },
    { v: "소", label: "🐄 소고기" },
    { v: "닭", label: "🐔 닭고기" },
    { v: "튀김", label: "🍤 튀김" },
    { v: "유제품", label: "🧀 유제품" }
  ];
  var PRESETS = [
    { v: "아침", label: "🌅 아침", sit: ["다이어트"], budget: ["low"], hint: "가볍게 시작하는 아침" },
    { v: "점심", label: "🍚 점심", sit: ["혼밥"], budget: ["low", "mid"], hint: "빠르게 먹는 점심" },
    { v: "저녁", label: "🌆 저녁", sit: [], budget: ["mid", "high"], hint: "여유 있게 고르는 저녁" },
    { v: "야식", label: "🌙 야식", sit: ["야식"], budget: [], hint: "늦은 밤 야식" }
  ];
  var TOUR_MIN = 4;
  var TOUR_MAX = 8;
  var COLORS = ["#FF9A5C", "#FFD166", "#8FCB83", "#7CC0E8", "#C0A6EC", "#F58FB0"];
  var HAD_NOTRACK = /[?&](?:notrack|nolog)=1/.test(location.search);

  var MENUS = (window.LUNCH_MENUS || []).map(function (m) {
    return { id: m.n, n: m.n, e: m.e, t: m.t, p: m.p, k: m.k, s: m.s.slice(), x: (m.x || []).slice(), r: m.r };
  });

  var BAND = {};
  BUDGETS.forEach(function (b) { BAND[b.v] = b; });

  /* ── 상태 ── */
  var state = {
    sit: new Set(),
    budget: new Set(),
    type: new Set(),
    avoid: new Set(),
    preset: "",
    mode: "wheel",
    items: [],
    shared: false,
    spinning: false,
    rotation: -Math.PI / 2,
    result: null,
    muted: false,
    recentExclude: false
  };
  var recent = [];
  var tour = { size: 0, queue: [], winners: [], match: 0, done: 0, total: 0, champion: null };

  /* ── DOM ── */
  var $ = function (id) { return document.getElementById(id); };
  var canvas = $("wheel");
  var ctx = canvas.getContext("2d");
  var stage = canvas.parentNode;
  var SIZE = 0, DPR = 1;

  /* ── 유틸 ── */
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function shuffle(a) {
    var arr = a.slice();
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function baseUrl() {
    var u = location.origin + location.pathname;
    if (!/^https?:/.test(u)) return "https://sw391011-png.github.io/lunch/";
    return u.replace(/index\.html$/, "");
  }
  function safeDecode(s) {
    if (s.indexOf("%") === -1) return s;
    try { return decodeURIComponent(s); } catch (e) { return s; }
  }
  function shortName(n, maxLen) {
    var t = String(n).replace(/\(.*?\)/g, "").trim();
    var lim = maxLen || 6;
    return t.length > lim ? t.slice(0, lim) : t;
  }
  function toast(msg) {
    var el = $("toast");
    el.textContent = msg;
    el.hidden = false;
    requestAnimationFrame(function () { el.classList.add("show"); });
    clearTimeout(toast._t);
    toast._t = setTimeout(function () {
      el.classList.remove("show");
      setTimeout(function () { el.hidden = true; }, 240);
    }, 2000);
  }

  /* ── 사운드 ── */
  var audioCtx = null;
  function ensureAudio() {
    if (state.muted) return;
    if (!audioCtx) {
      try { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { audioCtx = null; }
    }
    if (audioCtx && audioCtx.state === "suspended") { try { audioCtx.resume(); } catch (e) {} }
  }
  function tick(vol) {
    if (!audioCtx || state.muted) return;
    try {
      var now = audioCtx.currentTime;
      var o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.type = "triangle";
      o.frequency.value = 880 + Math.random() * 220;
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.05 * vol, now + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0006, now + 0.055);
      o.connect(g); g.connect(audioCtx.destination);
      o.start(now); o.stop(now + 0.07);
    } catch (e) {}
  }
  function winSound() {
    if (!audioCtx || state.muted) return;
    var notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach(function (f, i) {
      try {
        var now = audioCtx.currentTime + i * 0.085;
        var o = audioCtx.createOscillator(), g = audioCtx.createGain();
        o.type = "triangle"; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.09, now + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 0.28);
        o.connect(g); g.connect(audioCtx.destination);
        o.start(now); o.stop(now + 0.3);
      } catch (e) {}
    });
  }

  /* ── 메뉴 해석 (공유 링크의 이름 → 메뉴) ── */
  function customMenu(name) {
    return {
      id: "c:" + name, n: name, e: "🍽️", t: "기타", p: null, k: null, s: [], x: [],
      r: "공유받은 후보예요. 지도에서 바로 찾아볼 수 있어요.", custom: true
    };
  }
  function resolveMenu(raw) {
    var name = safeDecode(String(raw)).trim().replace(/\s+/g, " ").slice(0, 24);
    if (!name) return null;
    for (var i = 0; i < MENUS.length; i++) if (MENUS[i].n === name) return MENUS[i];
    var hits = MENUS.filter(function (m) { return m.n.indexOf(name) !== -1 || name.indexOf(m.n) !== -1; });
    if (hits.length === 1) return hits[0];
    return customMenu(name);
  }

  /* ── 최근 기록 ── */
  function loadRecent() {
    try {
      var v = JSON.parse(localStorage.getItem(RECENT_KEY) || "[]");
      return Array.isArray(v) ? v.filter(function (r) { return r && r.n && r.t; }) : [];
    } catch (e) { return []; }
  }
  function saveRecent() {
    try { localStorage.setItem(RECENT_KEY, JSON.stringify(recent.slice(0, 12))); } catch (e) {}
  }
  function isRecent(name) {
    var cut = Date.now() - RECENT_DAYS * 86400000;
    return recent.some(function (r) { return r.n === name && r.t >= cut; });
  }
  function timeLabel(t) {
    var d = Date.now() - t;
    if (d < 60000) return "방금";
    if (d < 3600000) return Math.round(d / 60000) + "분 전";
    var day = new Date(t), now = new Date();
    var sameDay = day.getFullYear() === now.getFullYear() && day.getMonth() === now.getMonth() && day.getDate() === now.getDate();
    if (sameDay) return Math.round(d / 3600000) + "시간 전";
    var y = new Date(now.getTime() - 86400000);
    if (day.getFullYear() === y.getFullYear() && day.getMonth() === y.getMonth() && day.getDate() === y.getDate()) {
      return "어제 " + pad(day.getHours()) + ":" + pad(day.getMinutes());
    }
    return (day.getMonth() + 1) + "/" + day.getDate() + " " + pad(day.getHours()) + ":" + pad(day.getMinutes());
  }
  function renderRecent() {
    var list = $("recentList"), empty = $("recentEmpty");
    if (!recent.length) {
      list.innerHTML = "";
      empty.hidden = false;
      return;
    }
    empty.hidden = true;
    list.innerHTML = recent.slice(0, 6).map(function (r) {
      var m = null;
      for (var i = 0; i < MENUS.length; i++) if (MENUS[i].n === r.n) { m = MENUS[i]; break; }
      return '<li><span class="re" aria-hidden="true">' + esc(m ? m.e : "🍽️") + '</span>' +
        '<span class="rn">' + esc(r.n) + '</span>' +
        '<span class="rt">' + esc(timeLabel(r.t)) + '</span></li>';
    }).join("");
  }
  function pushRecent(name) {
    if (!name) return;
    recent = [{ n: name, t: Date.now() }].concat(recent.filter(function (r) { return r.n !== name; })).slice(0, 12);
    saveRecent();
    renderRecent();
  }

  /* ── 못 먹는 음식(제외) 저장 ── */
  function loadAvoid() {
    try {
      var v = JSON.parse(localStorage.getItem(AVOID_KEY) || "[]");
      return Array.isArray(v) ? v.filter(function (x) { return typeof x === "string"; }) : [];
    } catch (e) { return []; }
  }
  function saveAvoid() {
    var list = [];
    state.avoid.forEach(function (v) { list.push(v); });
    try { localStorage.setItem(AVOID_KEY, JSON.stringify(list)); } catch (e) {}
  }
  function isAvoided(m) {
    if (!state.avoid.size) return false;
    var hit = false;
    state.avoid.forEach(function (v) {
      if (hit) return;
      if (m.s.indexOf(v) !== -1 || (m.x && m.x.indexOf(v) !== -1)) hit = true;
    });
    return hit;
  }

  /* ── 후보 풀 ── */
  function filteredPool() {
    return MENUS.filter(function (m) {
      if (state.sit.size) {
        var ok = false;
        for (var i = 0; i < m.s.length; i++) if (state.sit.has(m.s[i])) { ok = true; break; }
        if (!ok) return false;
      }
      if (state.budget.size && !state.budget.has(m.p)) return false;
      if (state.type.size && !state.type.has(m.t)) return false;
      if (isAvoided(m)) return false;
      return true;
    });
  }
  function pool() {
    var p = filteredPool();
    if (state.recentExclude) {
      var rest = p.filter(function (m) { return !isRecent(m.n); });
      if (rest.length >= 3) return rest;
    }
    return p;
  }

  /* ── 필터 칩 ── */
  function buildChips() {
    renderGroup("sit", SITS, "sit");
    renderGroup("budget", BUDGETS.map(function (b) { return b.v; }), "budget", BUDGETS);
    renderGroup("type", TYPES, "type");
    renderGroup("avoid", AVOIDS.map(function (a) { return a.v; }), "avoid", AVOIDS, "제외 안 함");
    renderPresets();
  }
  function renderGroup(key, values, stateKey, meta, allLabel) {
    var box = $("chips-" + key);
    var labelOf = function (v) {
      if (meta) {
        for (var i = 0; i < meta.length; i++) if (meta[i].v === v) return meta[i].label;
      }
      return v;
    };
    var html = '<button type="button" class="chip' + (state[stateKey].size === 0 ? " on" : "") +
      '" data-v="" aria-pressed="' + (state[stateKey].size === 0) + '">' + esc(allLabel || "전체") + "</button>";
    values.forEach(function (v) {
      var on = state[stateKey].has(v);
      html += '<button type="button" class="chip' + (on ? " on" : "") + '" data-v="' + esc(v) +
        '" aria-pressed="' + on + '">' + esc(labelOf(v)) + "</button>";
    });
    box.innerHTML = html;
  }
  function onChipClick(e) {
    var btn = e.target.closest(".chip");
    if (!btn) return;
    var box = btn.parentNode;
    var key = box.id.replace("chips-", "");
    var v = btn.getAttribute("data-v") || "";
    if (!v) state[key].clear();
    else if (state[key].has(v)) state[key].delete(v);
    else state[key].add(v);
    state.shared = false;
    state.preset = "";
    if (key === "avoid") saveAvoid();
    renderFilterState();
    renderPresets();
    mix(true);
  }
  function renderFilterState() {
    ["sit", "budget", "type", "avoid"].forEach(function (key) {
      var box = $("chips-" + key);
      Array.prototype.forEach.call(box.children, function (btn) {
        var v = btn.getAttribute("data-v") || "";
        var on = v ? state[key].has(v) : state[key].size === 0;
        btn.classList.toggle("on", on);
        btn.setAttribute("aria-pressed", String(on));
      });
    });
  }

  /* ── 시간대 프리셋 ── */
  function currentSlot() {
    var h = new Date().getHours();
    if (h >= 5 && h < 11) return "아침";
    if (h >= 11 && h < 16) return "점심";
    if (h >= 16 && h < 22) return "저녁";
    return "야식";
  }
  function renderPresets() {
    var box = $("chips-preset");
    if (!box) return;
    var now = currentSlot();
    box.innerHTML = PRESETS.map(function (p) {
      var isNow = p.v === now;
      var isOn = p.v === state.preset;
      return '<button type="button" class="chip preset' + (isOn ? " on" : "") + (isNow ? " now" : "") + '" data-preset="' + esc(p.v) +
        '" aria-pressed="' + isOn + '" aria-label="' + esc(p.v) + " 프리셋" + (isNow ? " (지금 시간대)" : "") + '">' +
        esc(p.label) + (isNow ? '<span class="now-badge">지금</span>' : "") + "</button>";
    }).join("");
  }
  function applyPreset(v) {
    var p = null;
    for (var i = 0; i < PRESETS.length; i++) if (PRESETS[i].v === v) p = PRESETS[i];
    if (!p) return;
    state.sit = new Set(p.sit);
    state.budget = new Set(p.budget);
    state.type = new Set();
    state.preset = p.v;
    state.shared = false;
    renderFilterState();
    renderPresets();
    mix(true);
    toast(p.label + " 프리셋 — " + p.hint + " 메뉴로 채웠어요.");
  }

  /* ── 후보 섞기 ── */
  function mix(clearResult) {
    if (clearResult) clearResultCard();
    var p = filteredPool();
    var chosen = shuffle(p).slice(0, MAX);
    if (state.recentExclude) {
      var rest = chosen.filter(function (m) { return !isRecent(m.n); });
      if (rest.length >= 3) chosen = rest;
    }
    state.items = chosen;
    state.shared = false;
    renderCandidates();
    renderPoolText();
    draw();
    syncUrl();
    resetTour();
  }
  function resetTour() {
    tour.queue = [];
    tour.winners = [];
    tour.size = 0;
    tour.match = 0;
    tour.done = 0;
    tour.total = 0;
    tour.champion = null;
    if (state.mode === "tour") startTournament();
  }
  function renderPoolText() {
    var p = pool();
    var counts = state.items.length;
    var html;
    if (!p.length) {
      html = "조건에 맞는 메뉴가 <b>0개</b>예요. 필터를 하나씩 풀어보세요.";
    } else if (state.shared) {
      html = "공유받은 후보 <b>" + counts + "개</b>로 세팅했어요. 「후보 새로 섞기」를 누르면 내 조건으로 다시 채워요.";
    } else {
      html = "조건에 맞는 메뉴 <b>" + p.length + "개</b> · 판 위 후보 <b>" + counts + "개</b>";
      if (state.avoid.size) html += ' <span class="pool-note">못 먹는 음식 ' + state.avoid.size + "종 제외</span>";
    }
    $("poolText").innerHTML = html;
  }

  function renderCandidates() {
    var list = $("candList");
    var empty = $("candEmpty");
    $("candCount").textContent = state.items.length;
    $("wheelCount").textContent = "후보 " + state.items.length;
    if (!state.items.length) {
      list.innerHTML = "";
      empty.hidden = false;
      empty.textContent = pool().length
        ? "판 위 후보가 비었어요. 「후보 새로 섞기」로 다시 채우거나 「+ 직접 추가」로 넣어보세요."
        : "조건에 맞는 메뉴가 없어요. 필터를 하나 풀어보세요.";
    } else {
      empty.hidden = true;
      list.innerHTML = state.items.map(function (m, i) {
        return '<li><span class="cand-item"><span class="nm">' + esc(m.e) + " " + esc(m.n) + "</span>" +
          '<button type="button" data-i="' + i + '" aria-label="' + esc(m.n) + ' 후보에서 빼기">×</button></span></li>';
      }).join("");
    }
    var spinDisabled = state.items.length < 2 || state.spinning;
    $("spinBtn").disabled = spinDisabled;
    $("spinBtn2").disabled = spinDisabled;
    if ($("addPanel").hidden === false) renderAddList();
  }

  /* ── 직접 추가 ── */
  function renderAddList() {
    var q = ($("addSearch").value || "").trim();
    var onWheel = new Set(state.items.map(function (m) { return m.n; }));
    var cands = MENUS.filter(function (m) {
      return !onWheel.has(m.n) && (!q || m.n.indexOf(q) !== -1);
    });
    cands = cands.slice(0, 60);
    var ul = $("addList");
    if (!cands.length) {
      ul.innerHTML = '<li><p class="add-hint" style="margin:0">추가할 메뉴가 없어요' + (q ? ' — "' + esc(q) + '" 검색 결과 없음' : "") + "</p></li>";
    } else {
      ul.innerHTML = cands.map(function (m) {
        return '<li><button type="button" data-n="' + esc(m.n) + '"><b>' + esc(m.e) + " " + esc(m.n) +
          "</b><span>" + esc(m.t) + " · " + esc(BAND[m.p] ? BAND[m.p].label : "가격 미정") + "</span></button></li>";
      }).join("");
    }
    $("addHint").textContent = state.items.length >= MAX
      ? "판 위에는 최대 " + MAX + "개까지 올릴 수 있어요. 하나를 빼고 추가하세요."
      : "판 위에는 최대 " + MAX + "개까지 올릴 수 있어요.";
  }
  function toggleAddPanel(force) {
    var panel = $("addPanel");
    var open = typeof force === "boolean" ? force : panel.hidden;
    panel.hidden = !open;
    $("addToggle").setAttribute("aria-expanded", String(open));
    if (open) {
      renderAddList();
      $("addSearch").focus();
    }
  }
  function addCandidate(name) {
    if (state.items.length >= MAX) { toast("판 위에는 최대 " + MAX + "개까지 올릴 수 있어요."); return; }
    var m = resolveMenu(name);
    if (!m) return;
    if (state.items.some(function (x) { return x.n === m.n; })) return;
    state.items.push(m);
    state.shared = false;
    renderCandidates();
    renderPoolText();
    draw();
    syncUrl();
    resetTour();
  }
  function removeCandidate(i) {
    if (state.spinning) return;
    var m = state.items[i];
    if (!m) return;
    state.items.splice(i, 1);
    state.shared = false;
    renderCandidates();
    renderPoolText();
    draw();
    syncUrl();
    resetTour();
    toast(m.n + ", 후보에서 뺐어요.");
  }

  /* ── 뽑기 방식 전환 ── */
  function setMode(mode) {
    state.mode = mode;
    var wheel = mode === "wheel";
    var tw = $("tabWheel"), tt = $("tabTour");
    tw.classList.toggle("on", wheel);
    tw.setAttribute("aria-selected", String(wheel));
    tt.classList.toggle("on", !wheel);
    tt.setAttribute("aria-selected", String(!wheel));
    $("panelWheel").hidden = !wheel;
    $("panelTour").hidden = wheel;
    if (wheel) {
      resizeCanvas();
    } else {
      startTournament();
    }
  }

  /* ── 토너먼트(이상형 월드컵) ── */
  function roundName(n) {
    return n >= 8 ? "8강" : n === 4 ? "4강" : n === 2 ? "결승" : "우승";
  }
  function startTournament() {
    var src = shuffle(state.items);
    var size = src.length >= TOUR_MAX ? TOUR_MAX : src.length >= TOUR_MIN ? TOUR_MIN : 0;
    if (!size) {
      tour.queue = [];
      $("tourRound").textContent = "대기";
      $("tourStep").textContent = "";
      $("tourBarFill").style.width = "0%";
      $("tourLead").textContent = "토너먼트를 하려면 후보가 " + TOUR_MIN + "개 이상 필요해요. 「후보 새로 섞기」로 다시 채워주세요.";
      $("tourMatch").innerHTML = '<p class="tour-empty">지금 판 위 후보는 ' + state.items.length + "개예요.</p>";
      return;
    }
    tour.size = size;
    tour.queue = src.slice(0, size);
    tour.winners = [];
    tour.match = 0;
    tour.done = 0;
    tour.total = size - 1;
    tour.champion = null;
    renderTour();
  }
  function pickHtml(m, i) {
    var meta = m.t + (m.k ? " · 약 " + m.k.toLocaleString("ko-KR") + "kcal" : "");
    var tags = m.s.slice(0, 2).join(" · ");
    return '<button type="button" class="tour-pick" data-pick="' + i + '" aria-label="' + esc(m.n) + ' 선택">' +
      '<span class="tp-emoji" aria-hidden="true">' + esc(m.e) + "</span>" +
      '<b class="tp-name">' + esc(m.n) + "</b>" +
      '<span class="tp-meta">' + esc(meta) + "</span>" +
      (tags ? '<span class="tp-tags">' + esc(tags) + "</span>" : "") +
      '<span class="tp-cta">이 메뉴 ✓</span></button>';
  }
  function renderTour() {
    var q = tour.queue;
    $("tourBarFill").style.width = (tour.total ? Math.round(tour.done / tour.total * 100) : 0) + "%";
    if (!q.length) { startTournament(); return; }
    if (q.length === 1) {
      tour.champion = q[0];
      $("tourRound").textContent = "🏆 우승";
      $("tourStep").textContent = tour.size + "강 · " + tour.done + "경기";
      $("tourLead").textContent = "토너먼트 우승 메뉴는 「" + q[0].n + "」! 결과 카드에도 같이 나와요.";
      $("tourMatch").innerHTML = '<div class="tour-champ"><span aria-hidden="true">' + esc(q[0].e) + "</span><b>" +
        esc(q[0].n) + "</b><small>" + esc(q[0].t) + (q[0].k ? " · 약 " + q[0].k.toLocaleString("ko-KR") + "kcal" : "") + "</small></div>";
      return;
    }
    var a = q[tour.match * 2], b = q[tour.match * 2 + 1];
    $("tourRound").textContent = roundName(q.length);
    $("tourStep").textContent = (tour.match + 1) + " / " + (q.length / 2);
    $("tourLead").textContent = "둘 중 더 끌리는 메뉴를 누르면 다음 단계로 넘어가요. 지금은 " + roundName(q.length) + " " +
      (tour.match + 1) + "번째 대결이에요.";
    $("tourMatch").innerHTML = pickHtml(a, 0) + '<div class="tour-vs" aria-hidden="true"><span>VS</span></div>' + pickHtml(b, 1);
  }
  function pickTournament(i) {
    var q = tour.queue;
    if (q.length < 2) return;
    var chosen = q[tour.match * 2 + i];
    if (!chosen) return;
    tour.winners.push(chosen);
    tour.match++;
    tour.done++;
    if (tour.match * 2 >= q.length) {
      tour.queue = tour.winners;
      tour.winners = [];
      tour.match = 0;
    }
    if (tour.queue.length === 1) {
      var champ = tour.queue[0];
      renderTour();
      showResult(champ, false);
      pushRecent(champ.n);
      syncUrl();
      winSound();
      toast("🏆 토너먼트 우승: " + champ.n);
      try { $("resultCard").scrollIntoView({ behavior: "smooth", block: "center" }); } catch (e) {}
      return;
    }
    renderTour();
    tick(0.55);
  }

  /* ── 룰렛 그리기 ── */
  function resizeCanvas() {
    var rect = canvas.getBoundingClientRect();
    var cssSize = Math.max(200, Math.round(rect.width || 320));
    DPR = Math.min(window.devicePixelRatio || 1, 2.5);
    SIZE = cssSize;
    canvas.width = Math.round(cssSize * DPR);
    canvas.height = Math.round(cssSize * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    draw();
  }
  function draw() {
    if (!SIZE) return;
    var S = SIZE, cx = S / 2, cy = S / 2, R = S / 2 - 7;
    ctx.clearRect(0, 0, S, S);

    if (!state.items.length) {
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.fillStyle = "#f6e7d7";
      ctx.fill();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 6;
      ctx.stroke();
      ctx.fillStyle = "#a2897a";
      ctx.font = "700 " + Math.round(S * 0.045) + 'px "Pretendard Variable", Pretendard, sans-serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("후보를 골라주세요", cx, cy);
      return;
    }

    var n = state.items.length;
    var seg = (Math.PI * 2) / n;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(state.rotation);

    for (var i = 0; i < n; i++) {
      var a0 = i * seg, a1 = a0 + seg;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, R, a0, a1);
      ctx.closePath();
      ctx.fillStyle = COLORS[i % COLORS.length];
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,.85)";
      ctx.lineWidth = Math.max(1.5, S * 0.005);
      ctx.stroke();
    }

    var fs = Math.max(10, Math.round(S * (n > 9 ? 0.035 : 0.043)));
    var lim = n > 9 ? 5 : 7;
    for (var j = 0; j < n; j++) {
      var mid = j * seg + seg / 2;
      ctx.save();
      ctx.rotate(mid);
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#3a2412";
      ctx.font = "800 " + fs + 'px "Pretendard Variable", Pretendard, -apple-system, sans-serif';
      ctx.fillText(shortName(state.items[j].n, lim), R - Math.max(11, S * 0.04), 0);
      ctx.restore();
    }
    ctx.restore();

    /* 테두리 */
    ctx.beginPath();
    ctx.arc(cx, cy, R + 3, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(255,255,255,.95)";
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, R + 6.5, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(214,160,110,.35)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  function pointerIndex() {
    var n = state.items.length;
    if (!n) return -1;
    var seg = (Math.PI * 2) / n;
    var a = (-Math.PI / 2 - state.rotation) % (Math.PI * 2);
    if (a < 0) a += Math.PI * 2;
    return Math.floor(a / seg) % n;
  }

  /* ── 돌리기 ── */
  function spin() {
    if (state.spinning) return;
    if (state.items.length < 2) {
      toast("후보를 2개 이상 올려주세요. 「후보 새로 섞기」를 눌러도 돼요.");
      return;
    }
    ensureAudio();
    state.spinning = true;
    stage.classList.add("spinning");
    $("spinBtn").disabled = true;
    $("spinBtn2").disabled = true;

    var n = state.items.length, seg = (Math.PI * 2) / n;
    var idx = Math.floor(Math.random() * n);
    var base = -Math.PI / 2 - (idx + 0.5) * seg;
    var turns = 5 + Math.random() * 1.6;
    var target = base;
    while (target < state.rotation + turns * Math.PI * 2) target += Math.PI * 2;

    var start = state.rotation;
    var dur = 4100 + Math.random() * 600;
    var t0 = performance.now();
    var lastTick = -1, lastTickAt = 0;

    function frame(now) {
      var t = Math.min(1, (now - t0) / dur);
      var e = 1 - Math.pow(1 - t, 5);
      state.rotation = start + (target - start) * e;
      draw();
      var pi = pointerIndex();
      if (pi !== lastTick) {
        lastTick = pi;
        if (now - lastTickAt > 42) { lastTickAt = now; tick(0.4 + Math.random() * 0.3); }
      }
      if (t < 1) requestAnimationFrame(frame);
      else finishSpin(idx);
    }
    requestAnimationFrame(frame);
  }

  function finishSpin(idx) {
    state.spinning = false;
    stage.classList.remove("spinning");
    state.rotation = state.rotation % (Math.PI * 2);
    var m = state.items[idx];
    renderCandidates();
    if (!m) return;
    showResult(m, false);
    pushRecent(m.n);
    syncUrl();
    winSound();
    if (window.matchMedia("(max-width: 899px)").matches) {
      try { $("resultCard").scrollIntoView({ behavior: "smooth", block: "center" }); } catch (e) {}
    }
  }

  /* ── 결과 카드 ── */
  function clearResultCard() {
    state.result = null;
    $("resultBody").hidden = true;
    $("resultEmpty").hidden = false;
    renderSharePreview("룰렛을 돌리면 단톡방에 보낼 문구가 만들어져요.", "");
    $("shareNote").textContent = "";
  }
  function showResult(m, shared) {
    state.result = m;
    $("resultKicker").textContent = shared ? "공유받은 결과" : "오늘의 당첨";
    $("resultEmoji").textContent = m.e || "🍽️";
    $("resultName").textContent = m.n;
    var sub = m.t || "";
    if (m.s && m.s.length) sub += " · " + m.s.slice(0, 2).join(" · ");
    $("resultSub").textContent = sub;
    $("resultPrice").textContent = m.p && BAND[m.p] ? BAND[m.p].range : "가격대 정보 없음";
    $("resultKcal").textContent = m.k ? "약 " + m.k.toLocaleString("ko-KR") + "kcal" : "정보 없음";
    $("resultReason").textContent = m.r || "";
    $("mapLink").href = "https://map.naver.com/p/search/" + encodeURIComponent(m.n + " 맛집");
    $("resultEmpty").hidden = true;
    $("resultBody").hidden = false;
    /* 다시 애니메이션 */
    var body = $("resultBody");
    body.style.animation = "none";
    void body.offsetWidth;
    body.style.animation = "";
    updateShareText(m);
  }

  /* ── 공유 ── */
  function itemsParam() {
    return state.items.map(function (m) { return encodeURIComponent(m.n); }).join(",");
  }
  function itemsUrl() {
    return baseUrl() + "?items=" + itemsParam();
  }
  function pickUrl(m) {
    return baseUrl() + "?pick=" + encodeURIComponent(m.n) + "&items=" + itemsParam();
  }
  function situationText(m) {
    var first = "";
    state.sit.forEach(function (v) { if (!first) first = v; });
    if (!first && m.s && m.s.length) first = m.s[0];
    var band = m.p && BAND[m.p] ? BAND[m.p].label : "";
    return [band, first].filter(Boolean).join(" · ");
  }
  function resultShareMsg(m) {
    var tag = situationText(m);
    return "🍱 오늘 메뉴는 " + m.n + " 당첨!" + (tag ? " (" + tag + ")" : "");
  }
  function resultShareText(m) {
    return resultShareMsg(m) + " 👉 " + pickUrl(m);
  }
  function resultShareLine(m) {
    return resultShareMsg(m);
  }
  function itemsShareText() {
    var names = state.items.map(function (m) { return m.n; }).join(", ");
    return "🍱 점심 룰렛 후보 " + state.items.length + "개, 같이 돌려보자! 👉 " + itemsUrl() +
      (names ? "\n후보: " + names : "");
  }
  function renderSharePreview(msg, url) {
    $("shareMsg").textContent = msg;
    var u = $("shareUrlView");
    if (url) {
      u.hidden = false;
      u.textContent = "👉 " + url;
      u.title = url;
    } else {
      u.hidden = true;
      u.textContent = "";
      u.removeAttribute("title");
    }
  }
  function updateShareText(m) {
    if (!m) { clearResultCard(); return; }
    renderSharePreview(resultShareMsg(m), pickUrl(m));
    $("itemsUrl").textContent = itemsUrl();
    $("itemsUrl").title = itemsUrl();
    $("shareNote").textContent = "";
  }
  function syncUrl() {
    try {
      var q = "?items=" + itemsParam();
      if (state.result) q += "&pick=" + encodeURIComponent(state.result.n);
      if (HAD_NOTRACK) q += "&notrack=1";
      history.replaceState(null, "", location.pathname + q);
      $("itemsUrl").textContent = itemsUrl();
      $("itemsUrl").title = itemsUrl();
      if (state.result) renderSharePreview(resultShareMsg(state.result), pickUrl(state.result));
    } catch (e) {}
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () {
        toast("복사했어요. 단톡방에 붙여넣으세요 📋");
        return true;
      }).catch(function () { return legacyCopy(text); });
    }
    return Promise.resolve(legacyCopy(text));
  }
  function legacyCopy(text) {
    try {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.top = "0";
      ta.style.left = "0";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      ta.setSelectionRange(0, text.length);
      var ok = document.execCommand("copy");
      document.body.removeChild(ta);
      if (ok) { toast("복사했어요. 단톡방에 붙여넣으세요 📋"); return true; }
    } catch (e) {}
    showCopyFallback(text);
    return false;
  }
  function showCopyFallback(text) {
    $("shareMsg").textContent = text;
    var u = $("shareUrlView");
    u.hidden = true;
    u.textContent = "";
    var box = $("shareText");
    box.style.userSelect = "all";
    try {
      var r = document.createRange();
      r.selectNodeContents(box);
      var sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(r);
    } catch (e) {}
    $("shareNote").textContent = "자동 복사가 막혀 있어요. 위 문구를 길게 눌러 복사해 주세요.";
    toast("문구를 길게 눌러 복사해 주세요.");
  }
  function nativeShare(data, fallbackText) {
    if (navigator.share) {
      navigator.share(data).then(function () {
        $("shareNote").textContent = "공유 창을 열었어요. 보낼 곳을 골라주세요.";
      }).catch(function (err) {
        if (err && err.name === "AbortError") return;
        copyText(fallbackText);
        $("shareNote").textContent = "공유 시트를 쓸 수 없어 문구를 복사했어요.";
      });
    } else {
      copyText(fallbackText);
      $("shareNote").textContent = "이 브라우저는 공유 창을 지원하지 않아 문구를 복사했어요. 카톡에 붙여넣으세요.";
    }
  }

  /* ── 이벤트 ── */
  function bind() {
    $("chips-sit").addEventListener("click", onChipClick);
    $("chips-budget").addEventListener("click", onChipClick);
    $("chips-type").addEventListener("click", onChipClick);
    $("chips-avoid").addEventListener("click", onChipClick);

    $("chips-preset").addEventListener("click", function (e) {
      var btn = e.target.closest("button[data-preset]");
      if (btn) applyPreset(btn.getAttribute("data-preset"));
    });

    $("tabWheel").addEventListener("click", function () { setMode("wheel"); });
    $("tabTour").addEventListener("click", function () { setMode("tour"); });
    $("tourMatch").addEventListener("click", function (e) {
      var btn = e.target.closest("button[data-pick]");
      if (btn) pickTournament(parseInt(btn.getAttribute("data-pick"), 10));
    });
    $("tourRestart").addEventListener("click", function () {
      startTournament();
      toast("대진을 새로 짰어요.");
    });

    $("resetFilters").addEventListener("click", function () {
      state.sit.clear(); state.budget.clear(); state.type.clear();
      state.preset = "";
      renderFilterState();
      renderPresets();
      mix(true);
      toast("조건을 초기화했어요. 못 먹는 음식 제외는 그대로 두었어요.");
    });

    $("mixBtn").addEventListener("click", function () { mix(true); toast("후보를 새로 섞었어요 🎲"); });

    $("recentExclude").addEventListener("change", function (e) {
      state.recentExclude = e.target.checked;
      mix(true);
      toast(state.recentExclude ? "최근 " + RECENT_DAYS + "일 뽑은 메뉴는 빼고 골라요." : "최근 기록도 다시 후보에 넣어요.");
    });

    $("spinBtn").addEventListener("click", spin);
    $("spinBtn2").addEventListener("click", spin);
    canvas.addEventListener("click", spin);

    $("againBtn").addEventListener("click", spin);
    $("excludeBtn").addEventListener("click", function () {
      var m = state.result;
      if (!m) return;
      state.items = state.items.filter(function (x) { return x.n !== m.n; });
      if (state.items.length < 2) {
        var extra = shuffle(pool().filter(function (x) {
          return x.n !== m.n && !state.items.some(function (y) { return y.n === x.n; });
        })).slice(0, MAX - state.items.length);
        state.items = state.items.concat(extra);
      }
      renderCandidates(); renderPoolText(); draw(); syncUrl();
      if (state.items.length < 2) { toast("남은 후보가 부족해요. 「후보 새로 섞기」를 눌러주세요."); return; }
      if (state.mode === "tour") { startTournament(); return; }
      spin();
    });

    $("candList").addEventListener("click", function (e) {
      var btn = e.target.closest("button[data-i]");
      if (!btn) return;
      removeCandidate(parseInt(btn.getAttribute("data-i"), 10));
    });

    $("addToggle").addEventListener("click", function () { toggleAddPanel(); });
    $("addSearch").addEventListener("input", renderAddList);
    $("addList").addEventListener("click", function (e) {
      var btn = e.target.closest("button[data-n]");
      if (!btn) return;
      addCandidate(btn.getAttribute("data-n"));
      toast(btn.getAttribute("data-n") + ", 후보에 올렸어요.");
    });

    $("copyResultBtn").addEventListener("click", function () {
      if (!state.result) { toast("먼저 룰렛을 돌려주세요."); return; }
      copyText(resultShareText(state.result));
    });
    $("shareResultBtn").addEventListener("click", function () {
      if (!state.result) { toast("먼저 룰렛을 돌려주세요."); return; }
      nativeShare(
        { title: "오늘 뭐 먹지? 메뉴 룰렛", text: resultShareLine(state.result), url: pickUrl(state.result) },
        resultShareText(state.result)
      );
    });
    $("copyItemsBtn").addEventListener("click", function () {
      if (!state.items.length) { toast("판 위 후보가 없어요."); return; }
      copyText(itemsUrl());
    });
    $("shareItemsBtn").addEventListener("click", function () {
      if (!state.items.length) { toast("판 위 후보가 없어요."); return; }
      nativeShare(
        { title: "오늘 뭐 먹지? 메뉴 룰렛", text: "🍱 점심 룰렛 후보 " + state.items.length + "개, 같이 돌려보자!", url: itemsUrl() },
        itemsShareText()
      );
    });

    $("clearRecent").addEventListener("click", function () {
      recent = [];
      saveRecent();
      renderRecent();
      toast("기록을 지웠어요.");
    });

    $("soundBtn").addEventListener("click", function () {
      state.muted = !state.muted;
      try { localStorage.setItem(MUTE_KEY, state.muted ? "1" : "0"); } catch (e) {}
      updateSoundBtn();
      if (!state.muted) { ensureAudio(); tick(0.5); }
      toast(state.muted ? "효과음을 껐어요." : "효과음을 켰어요.");
    });

    var resizeTimer;
    window.addEventListener("resize", function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(resizeCanvas, 120);
    });
    window.addEventListener("orientationchange", function () {
      setTimeout(resizeCanvas, 250);
    });
  }

  function updateSoundBtn() {
    var b = $("soundBtn");
    b.textContent = state.muted ? "🔕" : "🔔";
    b.setAttribute("aria-pressed", String(!state.muted));
  }

  /* ── 시작 ── */
  function readUrl() {
    var params = new URLSearchParams(location.search);
    var raw = params.get("items");
    var list = [];
    if (raw) {
      var seen = {};
      raw.split(",").forEach(function (part) {
        if (list.length >= MAX) return;
        var m = resolveMenu(part.trim());
        if (m && !seen[m.n]) { seen[m.n] = 1; list.push(m); }
      });
    }
    if (list.length) {
      state.items = list;
      state.shared = true;
    }
    var pick = params.get("pick");
    if (pick) {
      var pm = resolveMenu(pick);
      if (pm) {
        state.result = pm;
      }
    }
  }

  function init() {
    try { state.muted = localStorage.getItem(MUTE_KEY) === "1"; } catch (e) {}
    updateSoundBtn();
    recent = loadRecent();
    loadAvoid().forEach(function (v) { state.avoid.add(v); });
    $("menuTotal").textContent = MENUS.length;
    buildChips();
    bind();
    readUrl();
    if (!state.items.length) {
      var p = filteredPool();
      state.items = shuffle(p).slice(0, MAX);
    }
    renderPoolText();
    renderCandidates();
    renderRecent();
    var fc = $("faqMenuCount");
    if (fc) fc.textContent = MENUS.length;
    resizeCanvas();
    if (state.result) {
      showResult(state.result, true);
    } else {
      renderSharePreview("룰렛을 돌리면 단톡방에 보낼 문구가 만들어져요.", "");
    }
    $("itemsUrl").textContent = itemsUrl();
    $("itemsUrl").title = itemsUrl();
    syncUrl();

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () { draw(); });
    }
    window.addEventListener("load", function () {
      draw();
      try {
        var slots = document.querySelectorAll("ins.adsbygoogle");
        for (var i = 0; i < slots.length; i++) {
          (window.adsbygoogle = window.adsbygoogle || []).push({});
        }
      } catch (e) {}
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
