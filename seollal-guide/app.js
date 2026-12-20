/* 설날 도우미 — 호칭·세뱃돈 판정기 */
(function () {
  "use strict";

  var SITE = "https://sw391011-png.github.io/seollal-guide/";
  var state = {
    gender: "M",
    married: true,
    group: "chin",
    rel: null,
    target: "elem_high",
    cap: 0,
    budgetInput: "",
    close: 1,
    budget: 1,
    count: 1
  };

  var $ = function (id) { return document.getElementById(id); };
  var byId = function (list, id) {
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  };

  /* ───── 공통 ───── */
  function track(name, params) {
    try { if (typeof window.gtag === "function") window.gtag("event", name, params || {}); } catch (e) {}
  }

  var toastTimer = null;
  function toast(msg) {
    var t = $("toast");
    if (!t) return;
    t.textContent = msg;
    t.classList.add("on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove("on"); }, 2200);
  }

  function copyText(text, okMsg) {
    function done() { toast(okMsg || "복사했어요. 카톡에 붙여넣으세요!"); }
    function fallback() {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.top = "-1000px";
      document.body.appendChild(ta);
      ta.select();
      var ok = false;
      try { ok = document.execCommand("copy"); } catch (e) {}
      document.body.removeChild(ta);
      if (ok) done(); else toast("복사가 안 됐어요. 길게 눌러 복사해 주세요.");
      return ok;
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(fallback);
    } else {
      fallback();
    }
  }

  function shareText(text, title) {
    if (navigator.share) {
      navigator.share({ title: title, text: text }).catch(function () { copyText(text); });
    } else {
      copyText(text);
    }
  }

  function reveal(el) {
    if (!el) return;
    var r = el.getBoundingClientRect();
    if (r.top < 60 || r.top > window.innerHeight - 140) {
      var y = r.top + (window.pageYOffset || document.documentElement.scrollTop) - 72;
      try { window.scrollTo({ top: y, behavior: "smooth" }); } catch (e) { window.scrollTo(0, y); }
    }
  }

  /* ───── 테마 ───── */
  function initTheme() {
    var saved = null;
    try { saved = localStorage.getItem("sg_theme"); } catch (e) {}
    if (saved === "dark" || saved === "light") document.documentElement.setAttribute("data-theme", saved);
    var btn = $("themeBtn");
    if (!btn) return;
    function sync() {
      var dark = document.documentElement.getAttribute("data-theme") === "dark" ||
        (!document.documentElement.getAttribute("data-theme") &&
          window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches);
      btn.setAttribute("aria-pressed", dark ? "true" : "false");
      btn.innerHTML = dark ? '<span aria-hidden="true">☀️</span><span class="tt">라이트</span>'
                           : '<span aria-hidden="true">🌙</span><span class="tt">다크</span>';
      btn.setAttribute("aria-label", dark ? "라이트 모드로 바꾸기" : "다크 모드로 바꾸기");
    }
    btn.addEventListener("click", function () {
      var dark = btn.getAttribute("aria-pressed") === "true";
      var next = dark ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      try { localStorage.setItem("sg_theme", next); } catch (e) {}
      sync();
    });
    sync();
    if (window.matchMedia) {
      try {
        window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", sync);
      } catch (e) {}
    }
  }

  /* ───── 탭 ───── */
  function initTabs() {
    var tabs = [].slice.call(document.querySelectorAll(".tab"));
    tabs.forEach(function (tab) {
      tab.addEventListener("click", function () { showTab(tab.getAttribute("data-tab")); });
    });
  }
  function showTab(name, noScroll) {
    [].slice.call(document.querySelectorAll(".tab")).forEach(function (t) {
      t.setAttribute("aria-selected", t.getAttribute("data-tab") === name ? "true" : "false");
    });
    var hp = $("panel-hoching"), mp = $("panel-money");
    if (hp) hp.hidden = name !== "hoching";
    if (mp) mp.hidden = name !== "money";
    if (!noScroll) {
      var bar = document.querySelector(".tabs");
      if (bar) {
        var y = bar.getBoundingClientRect().top + window.pageYOffset - 66;
        if (window.pageYOffset > y + 40) { try { window.scrollTo({ top: y, behavior: "smooth" }); } catch (e) { window.scrollTo(0, y); } }
      }
    }
  }

  /* ───── 나 고르기 ───── */
  function initMe() {
    [].slice.call(document.querySelectorAll("#genderSeg button")).forEach(function (b) {
      b.addEventListener("click", function () {
        setGender(b.getAttribute("data-g"), true);
      });
    });
    [].slice.call(document.querySelectorAll("#marriedSeg button")).forEach(function (b) {
      b.addEventListener("click", function () {
        state.married = b.getAttribute("data-m") === "1";
        syncMe();
        renderGroups();
        clearRel();
      });
    });
    syncMe();
  }

  function permission(g) {
    if (!g.need) return true;
    if (g.need.married && !state.married) return false;
    if (g.need.gender && g.need.gender !== state.gender) return false;
    return true;
  }

  function setGender(g, userAction) {
    if (state.gender === g) return;
    state.gender = g;
    syncMe();
    renderGroups();
    if (!permission(byId(GROUPS, state.group))) {
      var first = GROUPS.filter(permission)[0];
      if (first) state.group = first.id;
    }
    renderGroups();
    clearRel();
    if (userAction) track("hoching_gender", { gender: g });
  }

  function syncMe() {
    [].slice.call(document.querySelectorAll("#genderSeg button")).forEach(function (b) {
      b.setAttribute("aria-pressed", b.getAttribute("data-g") === state.gender ? "true" : "false");
    });
    [].slice.call(document.querySelectorAll("#marriedSeg button")).forEach(function (b) {
      b.setAttribute("aria-pressed", (b.getAttribute("data-m") === "1") === state.married ? "true" : "false");
    });
  }

  /* ───── 그룹 탭 ───── */
  function renderGroups() {
    var box = $("groupTabs");
    if (!box) return;
    box.innerHTML = "";
    GROUPS.forEach(function (g) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "group-tab" + (permission(g) ? "" : " needs");
      b.setAttribute("aria-pressed", g.id === state.group ? "true" : "false");
      b.setAttribute("data-g", g.id);
      b.innerHTML = '<span class="g-emoji" aria-hidden="true">' + g.emoji + "</span>" + g.name;
      b.title = g.desc;
      b.addEventListener("click", function () {
        var need = g.need;
        if (need) {
          if (need.married && !state.married) {
            state.married = true;
            syncMe();
            toast("기혼으로 바꿔서 " + g.name + " 호칭을 열었어요");
          }
          if (need.gender && need.gender !== state.gender) {
            state.gender = need.gender;
            syncMe();
            toast((need.gender === "F" ? "여자" : "남자") + " 기준으로 바꿨어요");
          }
        }
        state.group = g.id;
        renderGroups();
        renderChips();
        clearRel();
        track("hoching_group", { group: g.id });
      });
      box.appendChild(b);
    });
  }

  /* ───── 관계 칩 ───── */
  function renderChips() {
    var box = $("relChips");
    if (!box) return;
    box.innerHTML = "";
    var items = RELS.filter(function (r) {
      return r.group === state.group && (r.who === "B" || r.who === state.gender);
    });
    var subs = [];
    items.forEach(function (r) {
      if (subs.indexOf(r.sub) === -1) subs.push(r.sub);
    });
    subs.forEach(function (sub) {
      var wrap = document.createElement("div");
      wrap.className = "chip-group";
      var h = document.createElement("h3");
      h.textContent = sub;
      wrap.appendChild(h);
      var chips = document.createElement("div");
      chips.className = "chips";
      items.filter(function (r) { return r.sub === sub; }).forEach(function (r) {
        var b = document.createElement("button");
        b.type = "button";
        b.className = "chip";
        b.setAttribute("aria-pressed", state.rel === r.id ? "true" : "false");
        b.textContent = r.label;
        b.addEventListener("click", function () { selectRel(r.id, true); });
        chips.appendChild(b);
      });
      wrap.appendChild(chips);
      box.appendChild(wrap);
    });
  }

  function clearRel() {
    state.rel = null;
    renderResult();
    [].slice.call(document.querySelectorAll("#relChips .chip")).forEach(function (c) {
      c.setAttribute("aria-pressed", "false");
    });
  }

  function selectRel(id, userAction) {
    var r = byId(RELS, id);
    if (!r) return;
    state.rel = id;
    state.group = r.group;
    if (r.who !== "B") state.gender = r.who;
    syncMe();
    renderGroups();
    renderChips();
    renderResult();
    if (userAction) {
      reveal($("hoResult"));
      track("hoching_result", { rel: r.id });
    }
  }

  /* ───── 호칭 한자 표기 ───── */
  var HANJA = {
    "아버지": "父", "아빠": "父", "아버님": "父", "어머니": "母", "엄마": "母", "어머님": "母",
    "할아버지": "祖父", "할아버님": "祖父", "할머니": "祖母", "할머님": "祖母",
    "증조할아버지": "曾祖父", "증조할머니": "曾祖母", "고조할아버지": "高祖",
    "외할아버지": "外祖父", "외할머니": "外祖母", "외조부": "外祖父", "외조모": "外祖母",
    "친조부": "親祖父", "친조모": "親祖母", "증조부": "曾祖父", "증조모": "曾祖母",
    "큰아버지": "伯父", "큰아버님": "伯父", "백부": "伯父", "백모": "伯母",
    "작은아버지": "叔父", "작은아버님": "叔父", "숙부": "叔父", "숙모": "叔母",
    "큰어머니": "伯母", "큰어머님": "伯母", "작은어머니": "叔母", "작은어머님": "叔母",
    "삼촌": "三寸", "외삼촌": "外三寸", "외숙": "外叔", "외숙모": "外叔母",
    "고모": "姑母", "고모님": "姑母", "고모부": "姑母夫", "고모부님": "姑母夫",
    "이모": "姨母", "이모님": "姨母", "이모부": "姨母夫", "이모부님": "姨母夫",
    "형": "兄", "형님": "兄", "오빠": "兄", "오라버니": "兄", "자형": "姊兄",
    "누나": "姉", "누님": "姉", "언니": "姉", "누이": "姉", "누이동생": "妹",
    "동생": "弟", "아우": "弟", "남동생": "男弟", "여동생": "女弟",
    "형수": "兄嫂", "형수님": "兄嫂", "제수": "弟嫂", "제수씨": "弟嫂", "계수씨": "弟嫂", "계수": "弟嫂",
    "올케": "弟嫂", "새언니": "兄嫂", "매형": "姉夫", "매부": "姉夫", "형부": "姉夫",
    "매제": "妹夫", "제부": "妹夫", "서방": "書房", "서방님": "書房",
    "아주버님": "阿主", "도련님": "道令", "아가씨": "小姐", "아기씨": "小姐",
    "시아버지": "媤父", "시아버님": "媤父", "시어머니": "媤母", "시어머님": "媤母",
    "시동생": "媤弟", "시누이": "媤姉", "시아주버니": "媤阿主",
    "시조부": "媤祖父", "시조모": "媤祖母", "시할아버지": "媤祖父", "시할머니": "媤祖母",
    "아들": "子", "딸": "女", "아가": "兒", "며느리": "子婦", "자부": "子婦", "사위": "壻",
    "손자": "孫子", "손녀": "孫女", "외손자": "外孫子", "외손녀": "外孫女",
    "증손자": "曾孫子", "증손녀": "曾孫女", "조카": "姪", "조카딸": "姪女", "질녀": "姪女", "질부": "姪婦",
    "조카사위": "姪壻", "조카며느리": "姪婦", "생질": "甥", "생질녀": "甥女",
    "외조카": "外姪", "외조카딸": "外姪女",
    "처남": "妻男", "처제": "妻弟", "처형": "妻兄", "처남댁": "妻男宅", "처남의 댁": "妻男宅",
    "동서": "同壻", "큰동서": "長同壻", "작은동서": "季同壻",
    "장인": "丈人", "장인어른": "丈人", "장모": "丈母", "장모님": "丈母",
    "사돈": "査頓", "사돈어른": "査頓", "처삼촌": "妻三寸", "처숙": "妻叔",
    "처조부": "妻祖父", "처조모": "妻祖母", "처할아버지": "妻祖父", "처할머니": "妻祖母",
    "사촌": "四寸", "친사촌": "親四寸", "외사촌": "外四寸", "육촌": "六寸", "당숙": "堂叔", "당질": "堂姪",
    "당고모": "堂姑母", "종숙": "從叔", "재종": "再從", "친정 동생": "親庭 弟", "시누이 남편": "媤姉夫"
  };
  function hanjaOf(text) {
    if (!text || text === "—") return "";
    var parts = String(text).split(/\s*·\s*/);
    var out = [];
    for (var i = 0; i < parts.length; i++) {
      var raw = parts[i].replace(/\([^)]*\)/g, "").replace(/[○\s]+$/g, "").trim();
      if (!raw || raw === "이름") { out.push(""); continue; }
      if (HANJA[raw]) { out.push(HANJA[raw]); continue; }
      var keys = Object.keys(HANJA).sort(function (a, b) { return b.length - a.length; });
      var hit = "";
      for (var k = 0; k < keys.length; k++) { if (raw.indexOf(keys[k]) === 0) { hit = HANJA[keys[k]] + raw.slice(keys[k].length).trim(); break; } }
      out.push(hit);
    }
    var res = out.filter(function (x) { return x; }).join(" · ");
    return res;
  }

  /* ───── 호칭 실시간 검색 ───── */
  var searchHits = [];
  function relSearchText(r) {
    var g = byId(GROUPS, r.group);
    return [r.label, r.call, r.ref, r.back, r.kid, r.sub, g ? g.name : ""].join(" ").replace(/\s+/g, " ").toLowerCase();
  }
  function runRelSearch() {
    var inp = $("relSearch"), box = $("relSearchResults");
    if (!inp || !box) return;
    var q = (inp.value || "").trim().toLowerCase();
    box.innerHTML = "";
    searchHits = [];
    if (!q) return;
    var tokens = q.split(/\s+/).filter(Boolean);
    var hits = RELS.filter(function (r) {
      var hay = relSearchText(r);
      return tokens.every(function (t) { return hay.indexOf(t) !== -1; });
    });
    hits.sort(function (a, b) {
      function sc(r) { var s = (r.label + " " + r.call).toLowerCase(); var n = 0; tokens.forEach(function (t) { if (s.indexOf(t) !== -1) n++; }); return n; }
      return sc(b) - sc(a);
    });
    if (!hits.length) {
      var li0 = document.createElement("li");
      li0.className = "search-empty";
      li0.textContent = '"' + q + '" 검색 결과가 없어요. 다른 말로 찾아보세요. 예: 남편 동생, 아내 오빠, 외할머니, 사촌.';
      box.appendChild(li0);
      return;
    }
    searchHits = hits.slice(0, 12);
    searchHits.forEach(function (r) {
      var li = document.createElement("li");
      var b = document.createElement("button");
      b.type = "button"; b.setAttribute("role", "option"); b.setAttribute("data-id", r.id);
      b.innerHTML = '<span>' + esc(r.label) + '</span><small>' + esc(r.call || "") + '</small>';
      b.addEventListener("click", function () {
        if (r.group === "sidae") { state.gender = "F"; state.married = true; }
        else if (r.group === "cheoga") { state.gender = "M"; state.married = true; }
        else if (r.who !== "B") state.gender = r.who;
        selectRel(r.id, true);
        inp.value = "";
        box.innerHTML = "";
      });
      li.appendChild(b); box.appendChild(li);
    });
  }
  function initSearch() {
    var inp = $("relSearch");
    if (!inp) return;
    inp.addEventListener("input", runRelSearch);
  }

  /* ───── 호칭 결과 ───── */
  function renderResult() {
    var box = $("hoResult");
    if (!box) return;
    var r = state.rel ? byId(RELS, state.rel) : null;
    if (!r) {
      box.innerHTML = '<div class="result-empty"><strong>누구인지 골라 주세요</strong>' +
        "위에서 관계를 하나 누르면 호칭·지칭어·촌수가 바로 나옵니다.</div>";
      box.classList.remove("animate");
      return;
    }
    var kid = r.kid && r.kid !== "—" ? r.kid : "—";
    var main = r.main || r.call;
    box.innerHTML =
      '<div class="result-top">' +
        '<p class="rt-eyebrow">이렇게 부르세요</p>' +
        '<p class="rt-question">' + esc(r.label) + "</p>" +
        '<p class="rt-call">' + esc(main) + (hanjaOf(main) ? '<span class="rt-hanja">' + esc(hanjaOf(main)) + "</span>" : "") + "</p>" +
        (r.aside ? '<p class="rt-alt">' + esc(r.aside) + "</p>" : "") +
        '<span class="rt-chon">촌수 · ' + esc(r.chon) + "</span>" +
      "</div>" +
      '<div class="result-body">' +
        '<dl class="kv"><dt>남에게 말할 때</dt><dd>' + esc(r.ref) + "</dd></dl>" +
        '<dl class="kv"><dt>그 사람이 나를</dt><dd>' + esc(r.back) + (hanjaOf(r.back) ? '<span class="hanja">(' + esc(hanjaOf(r.back)) + ")</span>" : "") + "</dd></dl>" +
        '<dl class="kv"><dt>우리 아이가</dt><dd>' + esc(kid) + "</dd></dl>" +
        '<div class="tipbox"><b>한 줄 팁</b> ' + esc(r.tip) + "</div>" +
      "</div>" +
      '<div class="result-actions">' +
        '<button type="button" class="btn btn-primary" id="copyRel">카톡으로 복사</button>' +
        '<button type="button" class="btn" id="shareRel">공유하기</button>' +
      "</div>";
    box.classList.remove("animate");
    void box.offsetWidth;
    box.classList.add("animate");

    var text = relText(r);
    var cp = $("copyRel"), sh = $("shareRel");
    if (cp) cp.addEventListener("click", function () {
      copyText(text, "복사했어요. 카톡에 붙여넣으세요!");
      track("hoching_copy", { rel: r.id });
    });
    if (sh) sh.addEventListener("click", function () { shareText(text, "설날 호칭 판정"); });
  }

  function relText(r) {
    var lines = [
      "🧧 설날 호칭 판정",
      r.label + " → '" + r.call + "'",
      "· 남에게 말할 때: " + r.ref,
      "· 촌수: " + r.chon,
      "· 그 사람이 나를: " + r.back
    ];
    if (r.kid && r.kid !== "—") lines.push("· 우리 아이는: " + r.kid);
    lines.push("출처: 국립국어원 표준 언어 예절");
    lines.push(SITE + "#r=" + r.id);
    return lines.join("\n");
  }

  /* ───── 세뱃돈 ───── */
  function initMoney() {
    var box = $("targetChips");
    if (!box) return;
    TARGETS.forEach(function (t) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "chip";
      b.setAttribute("aria-pressed", t.id === state.target ? "true" : "false");
      b.textContent = t.short;
      b.setAttribute("data-t", t.id);
      b.addEventListener("click", function () {
        state.target = t.id;
        [].slice.call(box.children).forEach(function (c) {
          c.setAttribute("aria-pressed", c.getAttribute("data-t") === t.id ? "true" : "false");
        });
        renderMoney();
        reveal($("moneyResult"));
        track("money_target", { target: t.id });
      });
      box.appendChild(b);
    });

    [].slice.call(document.querySelectorAll("#closeSeg button")).forEach(function (b) {
      b.addEventListener("click", function () {
        state.close = parseInt(b.getAttribute("data-v"), 10);
        [].slice.call(document.querySelectorAll("#closeSeg button")).forEach(function (x) {
          x.setAttribute("aria-pressed", x === b ? "true" : "false");
        });
        renderMoney();
      });
    });
    [].slice.call(document.querySelectorAll("#budgetSeg button")).forEach(function (b) {
      b.addEventListener("click", function () {
        state.budget = parseInt(b.getAttribute("data-v"), 10);
        [].slice.call(document.querySelectorAll("#budgetSeg button")).forEach(function (x) {
          x.setAttribute("aria-pressed", x === b ? "true" : "false");
        });
        renderMoney();
      });
    });

    var minus = $("countMinus"), plus = $("countPlus"), out = $("countOut");
    if (minus) minus.addEventListener("click", function () { state.cap = 0; setCount(state.count - 1); });
    if (plus) plus.addEventListener("click", function () { state.cap = 0; setCount(state.count + 1); });
    var bIn = $("moneyBudget"), bBtn = $("budgetApply"), bMsg = $("budgetMsg");
    if (bBtn) bBtn.addEventListener("click", function () {
      var v = Number(bIn && bIn.value) || 0;
      state.budgetInput = v ? String(v) : "";
      if (v <= 0) { state.cap = 0; if (bMsg) bMsg.textContent = "총예산을 만 원 단위로 넣어 주세요. 예: 20"; renderMoney(); return; }
      state.cap = Math.round(v);
      var t = byId(TARGETS, state.target);
      var per = Math.floor(state.cap / state.count);
      var fit = 0;
      for (var k = 0; k < LADDER.length; k++) { if (LADDER[k] <= per) fit = LADDER[k]; }
      var t0 = byId(TARGETS, state.target);
      var rawM = shiftMoney(t0, state.close, state.budget);
      var rawTotal0 = rawM.rec * state.count;
      if (bMsg) bMsg.textContent = rawTotal0 <= state.cap
        ? "총예산 " + state.cap + "만 원 안에 들어와요. 추천대로 준비하면 총 " + rawTotal0 + "만 원이에요."
        : (fit > 0
          ? "총예산 " + state.cap + "만 원 → " + state.count + "명 기준 1인 " + fit + "만 원으로 자동 조정했어요. 실제 준비액 " + (fit * state.count) + "만 원."
          : "총예산 " + state.cap + "만 원은 " + state.count + "명에게 나누면 1인 1만 원 미만이에요. 인원을 줄여 보세요.");
      renderMoney();
      reveal($("moneyResult"));
      track("money_budget", { cap: state.cap });
    });
    function setCount(n) {
      state.count = Math.max(1, Math.min(10, n));
      if (out) out.textContent = state.count + "명";
      renderMoney();
    }
    if (out) out.textContent = state.count + "명";
  }

  function shiftMoney(t, close, budget) {
    var shift = (close - 1) + (budget - 1);
    var iMin = LADDER.indexOf(t.min), iMax = LADDER.indexOf(t.max), iRec = LADDER.indexOf(t.rec);
    if (iMin < 0) iMin = 0;
    if (iMax < 0) iMax = iMin;
    if (iRec < 0) iRec = iMin;
    function clamp(i) { return Math.max(0, Math.min(LADDER.length - 1, i)); }
    var nMin = clamp(iMin + shift);
    var nMax = clamp(iMax + shift);
    if (nMin > nMax) nMin = nMax;
    var nRec = clamp(iRec + shift);
    if (nRec < nMin) nRec = nMin;
    if (nRec > nMax) nRec = nMax;
    return { min: LADDER[nMin], max: LADDER[nMax], rec: LADDER[nRec] };
  }

  function won(n) { return n + "만"; }
  function rangeText(a, b) {
    if (a === b) return won(a) + "원";
    return won(a) + " ~ " + won(b) + "원";
  }

  function renderMoney() {
    var box = $("moneyResult");
    var t = byId(TARGETS, state.target);
    if (!box || !t) return;
    var m = shiftMoney(t, state.close, state.budget);
    var capNote = "";
    if (state.cap > 0) {
      var rawTotal = m.rec * state.count;
      if (rawTotal <= state.cap) {
        capNote = "총예산 " + state.cap + "만 원 안에 들어와요. 지금 추천대로 총 " + rawTotal + "만 원이면 돼요.";
      } else {
        var perCap = Math.floor(state.cap / state.count);
        var fit = 0;
        for (var li2 = 0; li2 < LADDER.length; li2++) { if (LADDER[li2] <= perCap) fit = LADDER[li2]; }
        if (fit > 0) {
          m.rec = fit;
          if (m.max > fit) m.max = fit;
          if (m.min > fit) m.min = fit;
          if (m.min > m.max) m.min = m.max;
          capNote = "총예산 " + state.cap + "만 원에 맞춰 1인 " + fit + "만 원으로 조정했어요. 실제 준비액 " + (fit * state.count) + "만 원.";
        } else {
          capNote = "총예산 " + state.cap + "만 원은 " + state.count + "명에게 나누면 1인 1만 원 미만이에요. 인원을 줄이거나 예산을 늘려 보세요.";
        }
      }
    }
    var total = m.rec * state.count;
    var bills = function (man) { var five = Math.floor(man / 5); var one = man % 5; return "5만 원권 " + five + "장 + 1만 원권 " + one + "장"; };
    var closeWord = state.close === 2 ? "자주 봄" : state.close === 1 ? "명절에만" : "거의 안 봄";
    var budgetWord = state.budget === 2 ? "넉넉" : state.budget === 1 ? "보통" : "빠듯";
    var isElder = t.id === "parents" || t.id === "inlaws" || t.id === "grandparents";

    var html =
      '<div class="money-hero">' +
        '<p class="mh-label">' + esc(t.name) + (isElder ? " · 용돈 기준" : " · 세뱃돈 기준") + "</p>" +
        '<p class="mh-range">' + esc(rangeText(m.min, m.max)) + "</p>" +
        '<p class="mh-sub">' + closeWord + " · 형편 " + budgetWord + " 기준</p>" +
        '<div class="mh-rec"><b>' + (isElder ? "추천 용돈 " : "추천 봉투 ") + won(m.rec) + "원</b>" +
          "<span>" + (state.count > 1 ? state.count + "명에게 총 " + won(total) + "원" : "1명 기준") + "</span></div>" +
        (state.count > 1 ? '<p class="mh-total">같은 또래 ' + state.count + "명이면 " + won(total) + "원을 준비하세요</p>" : "") +
        (capNote ? '<p class="mh-adjust">' + esc(capNote) + "</p>" : "") +
        '<div class="bill-box' + (state.cap > 0 && total > state.cap ? " is-over" : "") + '"><b>💵 신권 준비 — 총 ' + won(total) + '원</b><span>' + bills(total) + (state.count > 1 ? " · 1인 " + won(m.rec) + "원은 " + bills(m.rec) : "") + "</span></div>" +
      "</div>" +
      '<div class="result-body">' +
        '<div class="block"><h3>이 금액이면 이 선물이 무난해요</h3><ul class="gift-list">' +
          t.gifts.map(function (g) { return "<li>" + esc(g) + "</li>"; }).join("") +
        "</ul></div>" +
        '<div class="warn"><span aria-hidden="true">⚠️</span><span><b>피해야 할 실수</b> ' + esc(t.mistake) + "</span></div>" +
        '<div class="warn good"><span aria-hidden="true">💬</span><span><b>이렇게 말해 보세요</b> ' + esc(t.reply) + "</span></div>" +
      "</div>" +
      '<div class="result-actions">' +
        '<button type="button" class="btn btn-primary" id="copyMoney">카톡으로 복사</button>' +
        '<button type="button" class="btn" id="shareMoney">공유하기</button>' +
      "</div>";

    box.innerHTML = html;
    box.classList.remove("animate");
    void box.offsetWidth;
    box.classList.add("animate");

    var text = moneyText(t, m, total, isElder, closeWord, budgetWord);
    var cp = $("copyMoney"), sh = $("shareMoney");
    if (cp) cp.addEventListener("click", function () {
      copyText(text, "복사했어요. 가족 단톡방에 붙여넣으세요!");
      track("money_copy", { target: t.id });
    });
    if (sh) sh.addEventListener("click", function () { shareText(text, "세뱃돈 판정"); });
  }

  function moneyText(t, m, total, isElder, closeWord, budgetWord) {
    var lines = [
      "🧧 설날 " + (isElder ? "용돈" : "세뱃돈") + " 판정",
      t.name + " · " + closeWord + " · 형편 " + budgetWord,
      "적정 " + rangeText(m.min, m.max) + " / 추천 " + won(m.rec) + "원",
      state.count > 1 ? state.count + "명이면 총 " + won(total) + "원" : "",
      "추천: " + t.gifts[0],
      "2026 설 시세·설문 기준",
      SITE + "#m=" + t.id + "&c=" + state.close + "&b=" + state.budget + "&n=" + state.count
    ];
    return lines.filter(Boolean).join("\n");
  }

  /* ───── 해시 공유 ───── */
  function readHash() {
    var h = (location.hash || "").replace(/^#/, "");
    if (!h) return;
    var p = new URLSearchParams(h);
    if (p.get("r")) {
      var r = byId(RELS, p.get("r"));
      if (r) {
        showTab("hoching", true);
        state.group = r.group;
        if (r.who !== "B") state.gender = r.who;
        syncMe();
        renderGroups();
        renderChips();
        state.rel = r.id;
        renderResult();
      }
    } else if (p.get("m")) {
      var t = byId(TARGETS, p.get("m"));
      if (t) {
        showTab("money", true);
        state.target = t.id;
        var c = parseInt(p.get("c"), 10), b = parseInt(p.get("b"), 10), n = parseInt(p.get("n"), 10);
        if (c >= 0 && c <= 2) state.close = c;
        if (b >= 0 && b <= 2) state.budget = b;
        if (n >= 1 && n <= 10) state.count = n;
        [].slice.call(document.querySelectorAll("#closeSeg button")).forEach(function (x) {
          x.setAttribute("aria-pressed", parseInt(x.getAttribute("data-v"), 10) === state.close ? "true" : "false");
        });
        [].slice.call(document.querySelectorAll("#budgetSeg button")).forEach(function (x) {
          x.setAttribute("aria-pressed", parseInt(x.getAttribute("data-v"), 10) === state.budget ? "true" : "false");
        });
        var out = $("countOut");
        if (out) out.textContent = state.count + "명";
        [].slice.call(document.querySelectorAll("#targetChips .chip")).forEach(function (x) {
          x.setAttribute("aria-pressed", x.getAttribute("data-t") === t.id ? "true" : "false");
        });
        renderMoney();
      }
    }
  }

  /* ───── 유틸 ───── */
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  /* ───── 시작 ───── */
  function init() {
    initTheme();
    initTabs();
    initMe();
    renderGroups();
    renderChips();
    renderResult();
    initSearch();
    initMoney();
    renderMoney();
    readHash();
    window.addEventListener("hashchange", readHash);
    var cnt = $("relCount");
    if (cnt) cnt.textContent = "관계 " + RELS.length + "개";
    track("page_view_seollal", { app: "seollal-guide" });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
