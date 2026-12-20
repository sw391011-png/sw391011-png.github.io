/* 오늘 뭐 먹지? v2 — 점심·저녁·야식 메뉴 추천 룰렛
   · 후보 구성: 상황·예산·종류·못 먹는 음식 필터 → 최대 12개
   · 뽑기: 가중 룰렛(단톡방 투표 ?v= 반영) + 8강 토너먼트
   · 공유: ?items=후보&pick=당첨&v=메뉴:표
   · 기록: localStorage 에만 저장 (서버 전송 없음) */
(function () {
  "use strict";

  /* ── 상수 ── */
  var MAX = 12;
  var RECENT_KEY = "lunch_recent_v1";
  var MUTE_KEY = "lunch_muted_v1";
  var AVOID_KEY = "lunch_avoid_v1";
  var ALLERGY_KEY = "lunch_allergy_v1";
  var RECENT_EXCL_KEY = "lunch_recent_excl_v1";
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
    { v: "유제품", label: "🧀 유제품" },
    { v: "견과", label: "🥜 견과" },
    { v: "갑각류", label: "🦐 갑각류" },
    { v: "밀가루", label: "🌾 밀가루" },
    { v: "오이", label: "🥒 오이" },
    { v: "고수", label: "🌿 고수" }
  ];
  var ALLERGENS = [
    { v: "유제품", label: "🥛 유제품(우유)" },
    { v: "견과", label: "🥜 견과(땅콩·호두)" },
    { v: "갑각류", label: "🦐 갑각류(새우·게)" },
    { v: "해산물", label: "🐟 해산물(생선·조개)" },
    { v: "밀가루", label: "🌾 밀가루" },
    { v: "면", label: "🍜 면류" },
    { v: "돼지", label: "🐖 돼지고기" },
    { v: "소", label: "🐄 소고기" },
    { v: "닭", label: "🐔 닭고기" },
    { v: "튀김", label: "🍤 튀김" },
    { v: "오이", label: "🥒 오이" },
    { v: "고수", label: "🌿 고수" }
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
    return {
      id: m.n, n: m.n, e: m.e, t: m.t, p: m.p, k: m.k, s: (m.s || []).slice(), x: (m.x || []).slice(),
      r: m.r, slug: m.slug || "", price: m.price || "", sides: m.sides || [], similar: m.similar || []
    };
  });
  var BY_NAME = {};
  MENUS.forEach(function (m) { BY_NAME[m.n] = m; });

  var BAND = {};
  BUDGETS.forEach(function (b) { BAND[b.v] = b; });

  /* ── 상태 ── */
  var state = {
    sit: new Set(),
    budget: new Set(),
    type: new Set(),
    avoid: new Set(),
    allergy: new Set(),
    preset: "",
    pick3: [],
    mode: "wheel",
    items: [],
    shared: false,
    spinning: false,
    rotation: -Math.PI / 2,
    result: null,
    muted: false,
    recentExclude: false,
    votes: {},
    autoPreset: false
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
    }, 2200);
  }
  function artUrl(m) {
    return m && m.slug ? "illus/" + m.slug + ".svg?v=2.1" : "illus/_default.svg?v=2.1";
  }
  function dateKey(t) {
    var d = new Date(t);
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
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
      r: "공유받은 후보예요. 지도에서 바로 찾아볼 수 있어요.", slug: "", price: "", sides: [], similar: [],
      custom: true
    };
  }
  function resolveMenu(raw) {
    var name = safeDecode(String(raw)).trim().replace(/\s+/g, " ").slice(0, 24);
    if (!name) return null;
    if (BY_NAME[name]) return BY_NAME[name];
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
    try { localStorage.setItem(RECENT_KEY, JSON.stringify(recent.slice(0, 24))); } catch (e) {}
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
      var m = BY_NAME[r.n];
      return '<li><span class="re" aria-hidden="true"><img src="' + artUrl(m || null) + '" alt="" width="28" height="28"></span>' +
        '<span class="rn">' + esc(r.n) + '</span>' +
        '<span class="rt">' + esc(timeLabel(r.t)) + '</span></li>';
    }).join("");
  }
  function pushRecent(name) {
    if (!name) return;
    recent = [{ n: name, t: Date.now() }].concat(recent.filter(function (r) { return r.n !== name; })).slice(0, 24);
    saveRecent();
    renderRecent();
    renderBalance();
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
  function loadAllergy() {
    try {
      var v = JSON.parse(localStorage.getItem(ALLERGY_KEY) || "[]");
      return Array.isArray(v) ? v.filter(function (x) { return typeof x === "string"; }) : [];
    } catch (e) { return []; }
  }
  function saveAllergy() {
    var list = [];
    state.allergy.forEach(function (v) { list.push(v); });
    try { localStorage.setItem(ALLERGY_KEY, JSON.stringify(list)); } catch (e) {}
  }
  function isAvoided(m) {
    var hit = false;
    state.avoid.forEach(function (v) {
      if (hit) return;
      if (m.s.indexOf(v) !== -1 || (m.x && m.x.indexOf(v) !== -1)) hit = true;
    });
    if (hit) return true;
    state.allergy.forEach(function (v) {
      if (hit) return;
      if (m.x && m.x.indexOf(v) !== -1) hit = true;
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
    renderGroup("allergy", ALLERGENS.map(function (a) { return a.v; }), "allergy", ALLERGENS, "제외 안 함");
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
    if (key === "allergy") saveAllergy();
    renderFilterState();
    renderPresets();
    mix(true);
  }
  function renderFilterState() {
    ["sit", "budget", "type", "avoid", "allergy"].forEach(function (key) {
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
  function applyPreset(v, silent) {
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
    if (!silent) toast(p.label + " 프리셋 — " + p.hint + " 메뉴로 채웠어요.");
    else toast("지금은 " + p.v + " 시간이라 " + p.v + " 프리셋을 켰어요.");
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
    state.votes = filterVotes(state.votes);
    renderCandidates();
    renderPoolText();
    renderVotes();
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
      if (state.allergy.size) html += ' <span class="pool-note">알레르기 재료 ' + state.allergy.size + "종 제외</span>";
      if (state.recentExclude) html += ' <span class="pool-note">최근 ' + RECENT_DAYS + "일 뽑은 메뉴 제외</span>";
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
        var v = state.votes[m.n] || 0;
        return '<li><span class="cand-item"><span class="nm">' + esc(m.n) + "</span>" +
          (v ? '<span class="cand-vote">' + v + "표</span>" : "") +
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
    cands = cands.slice(0, 80);
    var ul = $("addList");
    if (!cands.length) {
      ul.innerHTML = '<li><p class="add-hint" style="margin:0">추가할 메뉴가 없어요' + (q ? ' — "' + esc(q) + '" 검색 결과 없음' : "") + "</p></li>";
    } else {
      ul.innerHTML = cands.map(function (m) {
        return '<li><button type="button" data-n="' + esc(m.n) + '"><b>' + esc(m.n) +
          "</b><span>" + esc(m.t) + " · " + esc(m.price || (BAND[m.p] ? BAND[m.p].label : "가격 미정")) + "</span></button></li>";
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
    renderVotes();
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
    if (state.votes[m.n]) { delete state.votes[m.n]; }
    renderCandidates();
    renderPoolText();
    renderVotes();
    draw();
    syncUrl();
    resetTour();
    toast(m.n + ", 후보에서 뺐어요.");
  }

  /* ── 후보 3개 추천 모드 ── */
  function pickThree() {
    var p = filteredPool();
    var eligible = state.recentExclude ? p.filter(function (m) { return !isRecent(m.n); }) : p.filter(function (m) { return !isRecent(m.n); });
    if (eligible.length < 3) eligible = p;
    var chosen = shuffle(eligible).slice(0, 3);
    state.pick3 = chosen;
    renderPick3();
    if (!chosen.length) toast("조건에 맞는 메뉴가 없어요. 필터를 하나씩 풀어보세요.");
  }
  function renderPick3() {
    var list = $("pick3List");
    if (!list) return;
    if (!state.pick3.length) { list.innerHTML = ""; return; }
    var ranks = ["🥇 1순위 추천", "🥈 대안 1", "🥉 대안 2"];
    list.innerHTML = state.pick3.map(function (m, i) {
      return '<li class="pick3-item' + (i === 0 ? " top" : "") + '">' +
        '<div class="pick3-head"><span class="pick3-rank">' + ranks[i] + '</span><span class="pick3-type">' + esc(m.t) +
          (m.price ? " · " + esc(m.price) : "") + (m.k ? " · 약 " + m.k + "kcal" : "") + '</span></div>' +
        '<p class="pick3-name">' + esc(m.e + " " + m.n) + '</p>' +
        '<p class="pick3-reason">' + esc(m.r || "") + '</p>' +
        '<button type="button" class="btn small" data-pick3="' + i + '">이 메뉴로 결정</button>' +
        '</li>';
    }).join("");
  }

  /* ── 뽑기 방식 전환 ── */
  function setMode(mode) {
    state.mode = mode;
    var wheel = mode === "wheel", tour = mode === "tour", pick = mode === "pick";
    var tw = $("tabWheel"), tt = $("tabTour"), tp = $("tabPick");
    tw.classList.toggle("on", wheel); tw.setAttribute("aria-selected", String(wheel));
    tt.classList.toggle("on", tour); tt.setAttribute("aria-selected", String(tour));
    if (tp) { tp.classList.toggle("on", pick); tp.setAttribute("aria-selected", String(pick)); }
    $("panelWheel").hidden = !wheel;
    $("panelTour").hidden = !tour;
    if ($("panelPick")) $("panelPick").hidden = !pick;
    if (wheel) resizeCanvas();
    else if (tour) startTournament();
    else if (pick) { if (!state.pick3.length) pickThree(); }
  }

  /* ── 토너먼트(판 위 8강) ── */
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
      '<span class="tp-art"><img src="' + artUrl(m) + '" alt="" width="88" height="88"></span>' +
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
      $("tourMatch").innerHTML = '<div class="tour-champ"><span class="tc-art"><img src="' + artUrl(q[0]) + '" alt="" width="120" height="120"></span><b>' +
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

  /* ── 룰렛 그리기 (표 가중치만큼 칸 폭이 달라짐) ── */
  function segs() {
    var total = 0;
    var ws = state.items.map(function (m) { total += 1 + (state.votes[m.n] || 0); return 1 + (state.votes[m.n] || 0); });
    var acc = 0;
    return ws.map(function (w) {
      var a0 = acc / total * Math.PI * 2;
      acc += w;
      return { a0: a0, a1: acc / total * Math.PI * 2, w: w };
    });
  }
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

    var sg = segs();
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(state.rotation);

    for (var i = 0; i < sg.length; i++) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, R, sg[i].a0, sg[i].a1);
      ctx.closePath();
      ctx.fillStyle = COLORS[i % COLORS.length];
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,.85)";
      ctx.lineWidth = Math.max(1.5, S * 0.005);
      ctx.stroke();
    }

    var fs = Math.max(10, Math.round(S * (state.items.length > 9 ? 0.035 : 0.043)));
    var lim = state.items.length > 9 ? 5 : 7;
    for (var j = 0; j < state.items.length; j++) {
      var mid = (sg[j].a0 + sg[j].a1) / 2;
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
    if (!state.items.length) return -1;
    var sg = segs();
    var a = (-Math.PI / 2 - state.rotation) % (Math.PI * 2);
    if (a < 0) a += Math.PI * 2;
    for (var i = 0; i < sg.length; i++) {
      if (a >= sg[i].a0 && a < sg[i].a1) return i;
    }
    return sg.length - 1;
  }
  function weightedIndex() {
    var total = 0;
    var ws = state.items.map(function (m) { total += 1 + (state.votes[m.n] || 0); return 1 + (state.votes[m.n] || 0); });
    var r = Math.random() * total;
    var acc = 0;
    for (var i = 0; i < ws.length; i++) {
      acc += ws[i];
      if (r < acc) return i;
    }
    return ws.length - 1;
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

    var sg = segs();
    var idx = weightedIndex();
    var seg = sg[idx];
    var t = 0.3 + Math.random() * 0.4;
    var land = seg.a0 + (seg.a1 - seg.a0) * t;
    var target = -Math.PI / 2 - land;
    var turns = 5 + Math.random() * 1.6;
    while (target < state.rotation + turns * Math.PI * 2) target += Math.PI * 2;

    var start = state.rotation;
    var dur = 4100 + Math.random() * 600;
    var t0 = performance.now();
    var lastTick = -1, lastTickAt = 0;

    function frame(now) {
      var p = Math.min(1, (now - t0) / dur);
      var e = 1 - Math.pow(1 - p, 5);
      state.rotation = start + (target - start) * e;
      draw();
      var pi = pointerIndex();
      if (pi !== lastTick) {
        lastTick = pi;
        if (now - lastTickAt > 42) { lastTickAt = now; tick(0.4 + Math.random() * 0.3); }
      }
      if (p < 1) requestAnimationFrame(frame);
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
    renderSharePreview("룰렛을 돌리면 단톡방에 보낼 한 줄 문구가 만들어져요.", "");
    $("shareNote").textContent = "";
  }
  function showResult(m, shared) {
    state.result = m;
    $("resultKicker").textContent = shared ? "공유받은 결과" : "오늘의 당첨";
    $("resultName").textContent = m.n;
    $("resultArt").innerHTML = '<img src="' + artUrl(m) + '" alt="' + esc(m.n) + ' 일러스트" width="96" height="96">';
    var sub = m.t || "";
    if (m.s && m.s.length) sub += " · " + m.s.slice(0, 2).join(" · ");
    $("resultSub").textContent = sub;
    $("resultPrice").textContent = (m.price || (m.p && BAND[m.p] ? BAND[m.p].range : "")) || "가격대 정보 없음";
    $("resultKcal").textContent = m.k ? "약 " + m.k.toLocaleString("ko-KR") + "kcal" : "정보 없음";
    $("resultReason").textContent = m.r || "";
    var mapUrl = "https://map.naver.com/p/search/" + encodeURIComponent(m.n);
    $("mapLink").href = mapUrl;
    $("mapLink").textContent = "📍 근처 " + m.n + " 찾기";
    $("baeminLink").href = "https://www.baemin.com/";
    $("baeminLink").title = "배달의민족에서 " + m.n + " 검색";
    $("baeminLink").setAttribute("aria-label", "배달의민족에서 " + m.n + " 검색");
    $("coupangLink").href = "https://www.coupangeats.com/";
    $("coupangLink").title = "쿠팡이츠에서 " + m.n + " 검색";
    $("coupangLink").setAttribute("aria-label", "쿠팡이츠에서 " + m.n + " 검색");
    $("resultEmpty").hidden = true;
    $("resultBody").hidden = false;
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
  function voteParam() {
    var parts = [];
    state.items.forEach(function (m) {
      var c = state.votes[m.n] || 0;
      if (c > 0) parts.push(encodeURIComponent(m.n) + ":" + c);
    });
    return parts.join(",");
  }
  function urlWith(extra) {
    var qs = [];
    if (state.items.length) qs.push("items=" + itemsParam());
    if (extra) qs.push(extra);
    var v = voteParam();
    if (v) qs.push("v=" + v);
    if (HAD_NOTRACK) qs.push("notrack=1");
    return baseUrl() + (qs.length ? "?" + qs.join("&") : "");
  }
  function itemsUrl() { return urlWith(""); }
  function pickUrl(m) {
    return urlWith("pick=" + encodeURIComponent(m.n));
  }
  function voteUrl() { return urlWith(""); }
  function slotLabel() {
    return currentSlot();
  }
  function priceLabel(m) {
    return m.price || (m.p && BAND[m.p] ? BAND[m.p].range : "");
  }
  function resultShareMsg(m) {
    var price = priceLabel(m);
    return "🎡 룰렛이 정했다: 오늘 " + slotLabel() + "은 " + m.n + (price ? " (" + price + ")" : "") + " → 너도 돌려보기";
  }
  function resultShareText(m) {
    return resultShareMsg(m) + " " + pickUrl(m);
  }
  function itemsShareText() {
    var names = state.items.map(function (m) { return m.n; }).join(", ");
    return "🍱 " + slotLabel() + " 룰렛 후보 " + state.items.length + "개, 같이 돌려보자! 👉 " + itemsUrl() +
      (names ? "\n후보: " + names : "");
  }
  function voteShareText() {
    var total = 0;
    state.items.forEach(function (m) { total += state.votes[m.n] || 0; });
    var top = state.items.slice().sort(function (a, b) { return (state.votes[b.n] || 0) - (state.votes[a.n] || 0); })[0];
    return "🗳️ " + slotLabel() + " 메뉴 투표 (" + total + "표)" +
      (top && state.votes[top.n] ? " · 현재 1위 " + top.n + " " + state.votes[top.n] + "표" : "") +
      " 👉 " + voteUrl() + " — 표가 많은 메뉴가 룰렛에서 더 잘 걸려요!";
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
      var q = urlWith(state.result ? "pick=" + encodeURIComponent(state.result.n) : "");
      var qi = q.indexOf("?");
      history.replaceState(null, "", location.pathname + (qi !== -1 ? q.slice(qi) : ""));
      $("itemsUrl").textContent = itemsUrl();
      $("itemsUrl").title = itemsUrl();
      if (state.result) renderSharePreview(resultShareMsg(state.result), pickUrl(state.result));
    } catch (e) {}
  }

  function copyText(text, okMsg) {
    var done = function () { toast(okMsg || "복사했어요. 단톡방에 붙여넣으세요 📋"); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () { done(); return true; }).catch(function () { return legacyCopy(text, okMsg); });
    }
    return Promise.resolve(legacyCopy(text, okMsg));
  }
  function legacyCopy(text, okMsg) {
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
      if (ok) { toast(okMsg || "복사했어요. 단톡방에 붙여넣으세요 📋"); return true; }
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
  function nativeShare(data, fallbackText, noteEl) {
    var note = noteEl || $("shareNote");
    if (navigator.share) {
      navigator.share(data).then(function () {
        note.textContent = "공유 창을 열었어요. 보낼 곳을 골라주세요.";
      }).catch(function (err) {
        if (err && err.name === "AbortError") return;
        copyText(fallbackText);
        note.textContent = "공유 시트를 쓸 수 없어 문구를 복사했어요.";
      });
    } else {
      copyText(fallbackText);
      note.textContent = "이 브라우저는 공유 창을 지원하지 않아 문구를 복사했어요. 카톡에 붙여넣으세요.";
    }
  }

  /* ── 단톡방 투표 ── */
  function parseVotes(params) {
    var out = {};
    var v = params.get("v");
    if (v) {
      v.split(",").forEach(function (part) {
        var bits = part.split(":");
        var nm = safeDecode(bits[0] || "").trim();
        var c = parseInt(bits[1], 10);
        if (nm && c > 0) out[nm] = Math.min(c, 99);
      });
    }
    var vs = params.get("votes");
    if (vs) {
      vs.split(",").forEach(function (part) {
        var nm = safeDecode(part).trim();
        if (nm) out[nm] = Math.min((out[nm] || 0) + 1, 99);
      });
    }
    return out;
  }
  function filterVotes(votes) {
    var out = {};
    state.items.forEach(function (m) { if (votes[m.n]) out[m.n] = votes[m.n]; });
    return out;
  }
  function totalVotes() {
    var t = 0;
    state.items.forEach(function (m) { t += state.votes[m.n] || 0; });
    return t;
  }
  function renderVotes() {
    var list = $("voteList");
    var total = totalVotes();
    $("voteBadge").textContent = "표 " + total;
    if (!state.items.length) {
      list.innerHTML = '<li class="vote-empty">판 위 후보가 없어요. 「후보 새로 섞기」로 먼저 후보를 채워주세요.</li>';
      $("voteHint").hidden = true;
      return;
    }
    var max = 1;
    state.items.forEach(function (m) { max = Math.max(max, state.votes[m.n] || 0); });
    list.innerHTML = state.items.map(function (m) {
      var c = state.votes[m.n] || 0;
      var w = Math.round((c / max) * 100);
      return '<li class="vote-row">' +
        '<span class="vr-art"><img src="' + artUrl(m) + '" alt="" width="34" height="34"></span>' +
        '<span class="vr-main"><b>' + esc(m.n) + "</b><small>" + esc(m.t) + " · " + esc(priceLabel(m)) + "</small>" +
        '<span class="vr-bar"><i style="width:' + w + '%"></i></span></span>' +
        '<b class="vr-count">' + c + "표</b>" +
        '<button type="button" class="vr-add" data-vote="' + esc(m.n) + '" aria-label="' + esc(m.n) + '에 1표">+1</button>' +
        "</li>";
    }).join("");
    var hint = $("voteHint");
    if (total > 0) {
      hint.hidden = false;
      hint.innerHTML = "지금은 표 <b>" + total + "개</b>가 반영된 가중 룰렛이에요. 표가 많은 메뉴일수록 잘 걸려요.";
    } else {
      hint.hidden = true;
    }
  }
  function addVote(name) {
    if (!state.items.some(function (m) { return m.n === name; })) return;
    state.votes[name] = Math.min((state.votes[name] || 0) + 1, 99);
    renderCandidates();
    renderVotes();
    draw();
    syncUrl();
    tick(0.5);
    $("voteNote").textContent = name + "에 1표! 링크를 공유하면 친구 표도 이어 붙어요.";
  }

  /* ── 오늘의 추천 메뉴 ── */
  var EVENTS = [
    [1, 1, "새해"], [2, 4, "입춘"], [3, 1, "삼일절"], [5, 5, "어린이날"], [6, 21, "하지"],
    [7, 7, "소서"], [8, 7, "입추"], [9, 23, "추분"], [10, 3, "개천절"], [10, 9, "한글날"],
    [11, 7, "입동"], [12, 22, "동지"], [12, 25, "크리스마스"]
  ];
  function seasonInfo(d) {
    var m = d.getMonth() + 1;
    if (m === 12 || m <= 2) return { k: "겨울", pool: ["비·국물", "해장"], lead: "찬 바람이 부는 겨울, 몸을 데우는 국물 메뉴 위주로 골랐어요." };
    if (m <= 5) return { k: "봄", pool: ["다이어트", "혼밥"], lead: "가볍게 시작하기 좋은 봄, 채소와 단백질 위주로 골랐어요." };
    if (m <= 8) return { k: "여름", pool: ["비·국물"], lead: "더운 여름, 시원하게 넘기는 메뉴 위주로 골랐어요.", names: ["물냉면", "비빔냉면", "콩국수", "물회", "메밀소바", "샐러드", "연어포케", "밀면", "막국수", "냉모밀"] };
    return { k: "가을", pool: ["회식·모임", "고단백"], lead: "선선한 가을, 기운을 채우는 든든한 메뉴 위주로 골랐어요." };
  }
  function seedRand(seed) {
    var s = seed % 2147483647;
    if (s <= 0) s += 2147483646;
    return function () { s = s * 16807 % 2147483647; return (s - 1) / 2147483646; };
  }
  function dayStr(d) {
    var w = ["일", "월", "화", "수", "목", "금", "토"][d.getDay()];
    return (d.getMonth() + 1) + "월 " + d.getDate() + "일 " + w + "요일";
  }
  function nextEvent(d) {
    var best = null;
    for (var i = 0; i < EVENTS.length; i++) {
      var e = EVENTS[i];
      var t = new Date(d.getFullYear(), e[0] - 1, e[1]);
      if (t < new Date(d.getFullYear(), d.getMonth(), d.getDate())) t.setFullYear(d.getFullYear() + 1);
      var diff = Math.round((t - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 86400000);
      if (!best || diff < best.diff) best = { name: e[2], diff: diff, date: t };
    }
    if (best && best.diff <= 20) return best;
    return null;
  }
  function dailyPool(season) {
    if (season.names) {
      return MENUS.filter(function (m) { return season.names.indexOf(m.n) !== -1; });
    }
    var out = MENUS.filter(function (m) {
      return season.pool.some(function (t) { return m.s.indexOf(t) !== -1; });
    });
    return out.length >= 8 ? out : MENUS;
  }
  function renderDaily() {
    var d = new Date();
    var season = seasonInfo(d);
    var rnd = seedRand(d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate());
    var pool = dailyPool(season).slice();
    for (var i = pool.length - 1; i > 0; i--) {
      var j = Math.floor(rnd() * (i + 1));
      var t = pool[i]; pool[i] = pool[j]; pool[j] = t;
    }
    var picks = [];
    var used = {};
    for (var k = 0; k < pool.length && picks.length < 3; k++) {
      if (used[pool[k].t]) continue;
      used[pool[k].t] = 1;
      picks.push(pool[k]);
    }
    if (picks.length < 3) picks = pool.slice(0, 3);
    $("dailyDate").textContent = dayStr(d) + " · " + season.k;
    $("dailySeason").textContent = season.k;
    var ev = nextEvent(d);
    $("dailyLead").textContent = season.lead + (ev ? " " + ev.name + (ev.diff === 0 ? "이에요." : "까지 " + ev.diff + "일이에요.") : "");
    $("dailyGrid").innerHTML = picks.map(function (m) {
      return '<article class="daily-card">' +
        '<span class="dc-art"><img src="' + artUrl(m) + '" alt="' + esc(m.n) + ' 일러스트" width="96" height="96" loading="lazy"></span>' +
        '<span class="dc-body"><b>' + esc(m.n) + "</b><small>" + esc(m.t) + " · " + esc(priceLabel(m)) + "</small>" +
        '<span class="dc-kcal">약 ' + (m.k ? m.k.toLocaleString("ko-KR") : "-") + "kcal</span></span>" +
        '<button type="button" class="dc-add" data-add="' + esc(m.n) + '">룰렛에 넣기</button></article>';
    }).join("");
  }
  function putInWheel(name) {
    var m = resolveMenu(name);
    if (!m) return;
    var list = [m].concat(m.similar.map(function (n) { return BY_NAME[n]; }).filter(Boolean));
    if (list.length < 4) {
      var extra = shuffle(filteredPool().filter(function (x) {
        return !list.some(function (y) { return y.n === x.n; });
      }));
      list = list.concat(extra.slice(0, 4 - list.length));
    }
    state.items = list.slice(0, 4);
    state.shared = false;
    state.votes = {};
    state.result = null;
    renderCandidates();
    renderPoolText();
    renderVotes();
    clearResultCard();
    draw();
    syncUrl();
    resetTour();
    toast(name + " 포함 후보 4개로 룰렛을 세팅했어요.");
    try { $("wheelTitle").scrollIntoView({ behavior: "smooth", block: "center" }); } catch (e) {}
  }

  /* ── 식단 균형 ── */
  function balanceSuggest() {
    if (recent.length < 2) return null;
    var byDay = {};
    recent.forEach(function (r) {
      var m = BY_NAME[r.n];
      if (!m) return;
      var k = dateKey(r.t);
      (byDay[k] = byDay[k] || []).push({ m: m, t: r.t });
    });
    var days = Object.keys(byDay).sort().reverse();
    var last3 = days.slice(0, 3).map(function (k) { return byDay[k]; });
    var soupDays = last3.filter(function (list) {
      return list.some(function (x) { return x.m.s.indexOf("비·국물") !== -1; });
    }).length;
    var last5 = recent.slice(0, 5).map(function (r) { return BY_NAME[r.n]; }).filter(Boolean);
    var fried = last5.filter(function (m) { return m.x.indexOf("튀김") !== -1; }).length;
    var meatDays = last3.filter(function (list) {
      return list.some(function (x) { return x.m.s.indexOf("회식·모임") !== -1; });
    }).length;
    var types = {};
    recent.slice(0, 4).forEach(function (r) { var m = BY_NAME[r.n]; if (m) types[m.t] = (types[m.t] || 0) + 1; });
    var topType = Object.keys(types).sort(function (a, b) { return types[b] - types[a]; })[0];
    var avg = Math.round(last5.reduce(function (s, m) { return s + (m.k || 0); }, 0) / Math.max(1, last5.length));

    if (last3.length >= 3 && soupDays === 3) {
      return {
        text: "3일 연속 국물 메뉴였어요. 오늘은 덮밥이나 비빔밥 어때요?",
        sub: "국물은 나트륨이 높은 편이라, 밥 위주 메뉴로 하루 균형을 맞추면 좋아요.",
        items: ["규동", "가츠동", "오야코동", "치킨마요덮밥", "비빔밥", "카레라이스", "마파두부덮밥", "회덮밥"]
      };
    }
    if (fried >= 2) {
      return {
        text: "최근 5번 중 튀김 메뉴가 " + fried + "번이었어요. 오늘은 샐러드나 포케 어때요?",
        sub: "튀김은 열량이 높아요. 단백질이 들어간 샐러드면 든든함도 챙길 수 있어요.",
        items: ["샐러드", "닭가슴살 샐러드", "연어포케", "훈제오리 샐러드", "타코 샐러드", "월남쌈", "메밀소바", "두부김치"]
      };
    }
    if (meatDays >= 2 && last3.length >= 2) {
      return {
        text: "고기 위주 메뉴가 이어졌어요. 오늘은 채소가 듬뿍 들어간 메뉴 어때요?",
        sub: "쌈밥·비빔밥·월남쌈처럼 채소를 절반 이상 채우는 메뉴가 좋아요.",
        items: ["쌈밥", "비빔밥", "돌솥비빔밥", "월남쌈", "샐러드", "연어포케", "비빔국수", "곤약볶음밥"]
      };
    }
    if (avg >= 750) {
      return {
        text: "최근 뽑은 메뉴 평균이 약 " + avg + "kcal예요. 오늘은 가볍게 가볼까요?",
        sub: "550kcal 안팎 메뉴로 고르면 오후가 덜 무거워요.",
        items: ["샐러드", "닭가슴살 샐러드", "연어포케", "콩나물국밥", "메밀소바", "샤브샤브", "두부면 파스타", "키토김밥"]
      };
    }
    if (topType && types[topType] >= 3) {
      return {
        text: topType + " 메뉴가 " + types[topType] + "번 이어졌어요. 오늘은 다른 종류 어때요?",
        sub: "같은 종류가 반복되면 영양도 입맛도 단조로워져요.",
        items: ["파스타", "쌀국수", "초밥", "마라탕", "김밥", "샐러드", "카레라이스", "우동"]
      };
    }
    return {
      text: "최근 " + last5.length + "번 평균 약 " + avg + "kcal, " + (avg >= 700 ? "든든한 편이에요." : "가벼운 편이에요."),
      sub: "오늘은 " + (avg >= 700 ? "채소나 국물을 곁들인 메뉴" : "단백질을 조금 더 챙긴 메뉴") + "로 균형을 맞춰보세요.",
      items: null
    };
  }
  var lastBalance = null;
  function renderBalance() {
    var b = balanceSuggest();
    lastBalance = b;
    var box = $("balanceBanner");
    if (!b) { box.hidden = true; return; }
    box.hidden = false;
    $("balanceText").textContent = b.text;
    $("balanceSub").textContent = b.sub;
    $("balanceBtn").hidden = !b.items;
  }
  function applyBalance() {
    if (!lastBalance || !lastBalance.items) return;
    var list = lastBalance.items.map(function (n) { return BY_NAME[n]; }).filter(Boolean).slice(0, MAX);
    if (!list.length) { toast("제안할 메뉴를 찾지 못했어요."); return; }
    state.items = list;
    state.shared = false;
    state.votes = {};
    state.sit = new Set();
    state.budget = new Set();
    state.type = new Set();
    state.preset = "";
    renderFilterState();
    renderPresets();
    renderCandidates();
    renderPoolText();
    renderVotes();
    clearResultCard();
    draw();
    syncUrl();
    resetTour();
    toast("균형 제안 메뉴 " + list.length + "개로 후보를 채웠어요.");
    try { $("wheelTitle").scrollIntoView({ behavior: "smooth", block: "center" }); } catch (e) {}
  }

  /* ── 메뉴 사전 링크 ── */
  function renderMenuIndex() {
    var box = $("menuIndex");
    if (!box) return;
    var groups = {};
    MENUS.forEach(function (m) { (groups[m.t] = groups[m.t] || []).push(m); });
    box.innerHTML = TYPES.map(function (t) {
      if (!groups[t]) return "";
      return '<div class="mi-group"><b>' + esc(t) + " <span>" + groups[t].length + "</span></b><div>" +
        groups[t].map(function (m) {
          return '<a href="./m/' + m.slug + '.html">' + esc(m.n) + "</a>";
        }).join("") + "</div></div>";
    }).join("");
  }

  /* ── 이벤트 ── */
  function bind() {
    $("chips-sit").addEventListener("click", onChipClick);
    $("chips-budget").addEventListener("click", onChipClick);
    $("chips-type").addEventListener("click", onChipClick);
    $("chips-avoid").addEventListener("click", onChipClick);
    $("chips-allergy").addEventListener("click", onChipClick);

    $("chips-preset").addEventListener("click", function (e) {
      var btn = e.target.closest("button[data-preset]");
      if (btn) applyPreset(btn.getAttribute("data-preset"));
    });

    $("tabWheel").addEventListener("click", function () { setMode("wheel"); });
    $("tabTour").addEventListener("click", function () { setMode("tour"); });
    if ($("tabPick")) $("tabPick").addEventListener("click", function () { setMode("pick"); });
    if ($("pickThreeBtn")) $("pickThreeBtn").addEventListener("click", function () { pickThree(); toast("1순위 + 대안 2개를 골랐어요 🎯"); });
    if ($("pick3List")) $("pick3List").addEventListener("click", function (e) {
      var btn = e.target.closest("button[data-pick3]");
      if (!btn) return;
      var m = state.pick3[parseInt(btn.getAttribute("data-pick3"), 10)];
      if (!m) return;
      showResult(m, false);
      pushRecent(m.n);
      syncUrl();
      winSound();
      try { $("resultCard").scrollIntoView({ behavior: "smooth", block: "center" }); } catch (err) {}
    });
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
      try { localStorage.setItem(RECENT_EXCL_KEY, state.recentExclude ? "1" : "0"); } catch (err) {}
      if (state.mode === "pick") pickThree(); else mix(true);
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
      delete state.votes[m.n];
      if (state.items.length < 2) {
        var extra = shuffle(pool().filter(function (x) {
          return x.n !== m.n && !state.items.some(function (y) { return y.n === x.n; });
        })).slice(0, MAX - state.items.length);
        state.items = state.items.concat(extra);
      }
      renderCandidates(); renderPoolText(); renderVotes(); draw(); syncUrl();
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

    $("voteList").addEventListener("click", function (e) {
      var btn = e.target.closest("button[data-vote]");
      if (btn) addVote(btn.getAttribute("data-vote"));
    });
    $("resetVoteBtn").addEventListener("click", function () {
      state.votes = {};
      renderCandidates(); renderVotes(); draw(); syncUrl();
      $("voteNote").textContent = "표를 모두 지웠어요.";
      toast("투표를 초기화했어요.");
    });
    $("copyVoteBtn").addEventListener("click", function () { copyText(voteShareText(), "투표 링크를 복사했어요. 단톡방에 붙여넣으세요 🗳️"); });
    $("shareVoteBtn").addEventListener("click", function () {
      nativeShare({ title: "오늘 뭐 먹지? 메뉴 투표", text: voteShareText(), url: voteUrl() }, voteShareText(), $("voteNote"));
    });

    $("copyResultBtn").addEventListener("click", function () {
      if (!state.result) { toast("먼저 룰렛을 돌려주세요."); return; }
      copyText(resultShareText(state.result));
    });
    $("shareResultBtn").addEventListener("click", function () {
      if (!state.result) { toast("먼저 룰렛을 돌려주세요."); return; }
      nativeShare(
        { title: "오늘 뭐 먹지? 메뉴 룰렛", text: resultShareMsg(state.result), url: pickUrl(state.result) },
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
        { title: "오늘 뭐 먹지? 메뉴 룰렛", text: "🍱 " + slotLabel() + " 룰렛 후보 " + state.items.length + "개, 같이 돌려보자!", url: itemsUrl() },
        itemsShareText()
      );
    });

    $("clearRecent").addEventListener("click", function () {
      recent = [];
      saveRecent();
      renderRecent();
      renderBalance();
      toast("기록을 지웠어요.");
    });

    $("balanceBtn").addEventListener("click", applyBalance);

    ["baeminLink", "coupangLink"].forEach(function (id) {
      $(id).addEventListener("click", function () {
        if (state.result) copyText(state.result.n, "메뉴 이름을 복사했어요. 앱 검색창에 붙여넣으세요.");
      });
    });

    $("dailyGrid").addEventListener("click", function (e) {
      var btn = e.target.closest("button[data-add]");
      if (btn) putInWheel(btn.getAttribute("data-add"));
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
      if (pm) state.result = pm;
    }
    ["sit", "budget", "type"].forEach(function (k) {
      var v = params.get(k);
      if (!v) return;
      state[k] = new Set(v.split(",").map(function (x) { return safeDecode(x).trim(); }).filter(Boolean));
    });
    var preset = params.get("preset");
    if (preset) state.preset = preset;
    var votes = parseVotes(params);
    if (Object.keys(votes).length) {
      state.votes = votes;
      // 투표 링크에 후보가 없으면 투표한 메뉴를 후보로 올린다
      if (!list.length) {
        state.items = Object.keys(votes).map(function (n) { return resolveMenu(n); }).filter(Boolean).slice(0, MAX);
      }
    }
  }

  function init() {
    try { state.muted = localStorage.getItem(MUTE_KEY) === "1"; } catch (e) {}
    updateSoundBtn();
    recent = loadRecent();
    loadAvoid().forEach(function (v) { state.avoid.add(v); });
    loadAllergy().forEach(function (v) { state.allergy.add(v); });
    try {
      var rex = localStorage.getItem(RECENT_EXCL_KEY);
      state.recentExclude = rex === "1";
      if ($("recentExclude")) $("recentExclude").checked = state.recentExclude;
    } catch (err) {}
    $("menuTotal").textContent = MENUS.length;
    var fc = $("faqMenuCount");
    if (fc) fc.textContent = MENUS.length;
    buildChips();
    bind();
    readUrl();
    var hasFilterUrl = /[?&](items|sit|budget|type|preset|v|votes)=/.test(location.search);
    if (!state.items.length) {
      if (!hasFilterUrl) {
        var p0 = PRESETS.filter(function (p) { return p.v === currentSlot(); })[0];
        if (p0) {
          state.sit = new Set(p0.sit);
          state.budget = new Set(p0.budget);
          state.preset = p0.v;
          state.autoPreset = true;
          renderFilterState();
          renderPresets();
        }
      }
      var base = filteredPool();
      state.items = shuffle(base).slice(0, MAX);
    }
    state.votes = filterVotes(state.votes);
    renderPoolText();
    renderCandidates();
    renderVotes();
    renderRecent();
    renderBalance();
    renderDaily();
    renderMenuIndex();
    resizeCanvas();
    if (state.result) {
      showResult(state.result, true);
    } else {
      renderSharePreview("룰렛을 돌리면 단톡방에 보낼 한 줄 문구가 만들어져요.", "");
    }
    $("itemsUrl").textContent = itemsUrl();
    $("itemsUrl").title = itemsUrl();
    syncUrl();
    if (state.autoPreset) {
      setTimeout(function () { toast("지금은 " + currentSlot() + " 시간이라 " + currentSlot() + " 프리셋을 켰어요."); }, 700);
    }

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () { draw(); });
    }
    window.addEventListener("load", function () {
      draw();
      try {
        var slots = document.querySelectorAll("ins.adsbygoogle");
        for (var i = 0; i < slots.length; i++) (window.adsbygoogle = window.adsbygoogle || []).push({});
      } catch (e) {}
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
