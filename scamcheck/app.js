/* app.js — 사기체크 SCAMCHECK 통합 레이어 */
(() => {
  "use strict";
  const D = window.SCAM_DATA, I = window.SCAM_I18N, E = window.ScamEngine;
  const $ = id => document.getElementById(id);
  const LS = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };
  const LANGS = ["ko", "en", "ja", "zh", "es", "fr", "de", "vi"];
  const COUNTRY = { ko: "kr", en: "us", ja: "jp", zh: "us", es: "es", fr: "fr", de: "de", vi: "vn" };
  const CHIPS = [
    { t: "delivery", i: 0 }, { t: "subsidy", i: 0 }, { t: "card", i: 1 }, { t: "family", i: 0 },
    { t: "wedding", i: 0 }, { t: "subsidy", i: 1 }, { t: "card", i: 0 }, { t: "invest", i: 0 }
  ];
  const LEVELS = { safe: ["res.lv1", "✅", "var(--safe)", "lv-safe"], caution: ["res.lv2", "⚠️", "var(--caution)", "lv-caution"], suspicious: ["res.lv3", "🔶", "var(--suspect)", "lv-suspicious"], danger: ["res.lv4", "🚨", "var(--danger)", "lv-danger"] };
  let lang = "ko", state = "not", last = null, country = "kr";

  const T = (k, vars) => {
    let s = (I[lang] && I[lang][k]) || (I.ko && I.ko[k]) || (I.en && I.en[k]) || k;
    if (vars) for (const v in vars) s = s.split("{" + v + "}").join(vars[v]);
    return s;
  };
  const typeOf = id => (D.types.find(t => t.id === id) || null);

  /* ---------- 언어 ---------- */
  function detectLang() {
    const q = new URLSearchParams(location.search).get("lang");
    if (q && LANGS.indexOf(q) >= 0) return q;
    const stored = LS.get("sc_lang");
    if (stored && LANGS.indexOf(stored) >= 0) return stored;
    const n = (navigator.language || "ko").slice(0, 2).toLowerCase();
    return LANGS.indexOf(n) >= 0 ? n : (n === "zh" ? "zh" : "ko");
  }
  function applyLang(next) {
    lang = next; LS.set("sc_lang", lang);
    document.documentElement.lang = lang === "zh" ? "zh-Hans" : lang;
    $("lang").value = lang;
    country = COUNTRY[lang] || "ko";
    // 텍스트
    document.title = T("app.title").indexOf("SCAMCHECK") === 0 ? "SCAMCHECK — " + T("app.sub") : T("app.title") + " SCAMCHECK — " + T("app.sub");
    $("heroTitle").textContent = T("app.sub");
    $("heroSub").textContent = T("app.tagline");
    $("stQ").textContent = T("st.q");
    $("stNot").textContent = T("st.not");
    $("stClicked").textContent = T("st.clicked");
    $("text").placeholder = T("in.ph");
    $("paste").textContent = T("in.paste");
    $("privacyTxt").textContent = T("in.privacy");
    $("go").textContent = T("in.btn");
    $("chipH").textContent = T("in.exTitle");
    const dn = $("demoNote"); if (dn) dn.parentElement.style.display = lang === "ko" ? "" : "none";
    $("an1").textContent = T("an.1"); $("an2").textContent = T("an.2"); $("an3").textContent = T("an.3");
    $("riskLabel").textContent = T("res.risk");
    $("sigTitle").textContent = T("res.sigTitle");
    $("sigNone").textContent = T("res.sigNone");
    $("disc").textContent = T("res.disclaim");
    $("tabNot").textContent = "🙅 " + T("st.not");
    $("tabClicked").textContent = "😰 " + T("st.clicked");
    $("repTitle").textContent = T("rep.title");
    $("repSub").textContent = T("rep.sub");
    $("shTitle").textContent = T("sh.title");
    $("shHide").textContent = T("sh.hide");
    $("shCta").textContent = T("sh.cta");
    $("shLink").textContent = T("sh.link");
    $("shNote").textContent = T("sh.note");
    $("faqTitle").textContent = T("faq.title");
    for (let i = 1; i <= 4; i++) { $("fq" + i).textContent = T("fq." + i); $("fa" + i).textContent = T("fa." + i); }
    $("theme").title = T("ui.theme"); $("big").title = T("ui.big"); $("lang").title = T("ui.lang");
    renderChips();
    updateCount();
    if (last) render(last);
  }

  /* ---------- 테마/글자 ---------- */
  function initTheme() {
    const saved = LS.get("sc_theme");
    const dark = saved ? saved === "dark" : window.matchMedia("(prefers-color-scheme: dark)").matches;
    setTheme(dark);
    const bg = LS.get("sc_big") === "1";
    document.documentElement.dataset.big = bg ? "1" : "0";
    $("big").setAttribute("aria-pressed", bg ? "true" : "false");
  }
  function setTheme(dark) {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    $("theme").textContent = dark ? "☀️" : "🌙";
    $("theme").setAttribute("aria-pressed", dark ? "true" : "false");
    LS.set("sc_theme", dark ? "dark" : "light");
  }

  /* ---------- 입력 ---------- */
  function countLinks(t) { return (t.match(/(?:https?:\/\/|www\.)[^\s]+/gi) || []).length; }
  function updateCount() {
    const t = $("text").value;
    const n = t.trim().length;
    $("cnt").textContent = T("in.chars", { n });
    $("go").disabled = n === 0;
    const links = countLinks(t);
    const chip = $("linkChip");
    if (links > 0) { chip.classList.add("on"); $("linkTxt").textContent = T("in.links", { n: links }); }
    else chip.classList.remove("on");
  }

  function renderChips() {
    const box = $("chips");
    box.innerHTML = "";
    CHIPS.forEach((c, idx) => {
      const ty = typeOf(c.t); if (!ty) return;
      const b = document.createElement("button");
      b.className = "chip"; b.type = "button";
      b.innerHTML = '<i>' + (ty.icon || "•") + "</i><span>" + T("cp." + (idx + 1)) + "</span>";
      b.addEventListener("click", () => {
        const s = ty.samples[c.i] || ty.samples[0];
        $("text").value = (lang === "ko" ? s.ko : (s.en || s.ko));
        updateCount(); $("text").focus();
        document.getElementById("inputPanel").scrollIntoView({ behavior: "smooth", block: "center" });
      });
      box.appendChild(b);
    });
  }

  /* ---------- 분석 ---------- */
  let busy = false;
  function run() {
    const text = $("text").value.trim();
    if (!text || busy) return;
    busy = true;
    $("go").disabled = true;
    $("result").classList.remove("on");
    const steps = $("steps"); steps.classList.add("on");
    const lis = [...$("stepList").children];
    lis.forEach(li => li.className = "");
    const seq = [380, 340, 380];
    let i = 0;
    const tick = () => {
      if (i > 0) lis[i - 1].className = "done";
      if (i < lis.length) {
        lis[i].className = "on";
        i++;
        setTimeout(tick, seq[i - 1] || 380);
      } else {
        const res = E.analyze(text);
        last = res;
        steps.classList.remove("on");
        $("result").classList.add("on");
        render(res);
        $("result").scrollIntoView({ behavior: "smooth", block: "start" });
        busy = false; updateCount();
      }
    };
    setTimeout(tick, 240);
  }

  function render(res) {
    const lv = LEVELS[res.level];
    $("scoreNum").textContent = "0";
    $("riskLabel").textContent = T("res.risk");
    const badge = $("badge");
    badge.className = "badge " + lv[3];
    badge.innerHTML = "<i>" + lv[1] + "</i><span>" + T(lv[0]) + "</span>";
    const arc = $("gaugeArc");
    arc.setAttribute("stroke", lv[2]);
    arc.style.transition = "stroke-dashoffset .8s cubic-bezier(.2,.8,.2,1)";
    arc.style.strokeDashoffset = String(408 - 408 * (res.score / 100));
    // 숫자 카운트업
    const t0 = performance.now(), dur = 800;
    (function up(t) {
      const p = Math.min(1, (t - t0) / dur);
      const v = Math.round(res.score * (1 - Math.pow(1 - p, 3)));
      $("scoreNum").textContent = v + "/100";
      if (p < 1) requestAnimationFrame(up);
    })(t0);

    const banner = $("banner");
    if (res.level === "danger") { banner.classList.add("on"); $("bannerTxt").textContent = T("vd.4"); }
    else banner.classList.remove("on");
    $("verdict").textContent = T("vd." + ({ safe: 1, caution: 2, suspicious: 3, danger: 4 }[res.level]));

    const ty = res.typeId ? typeOf(res.typeId) : null;
    const tag = $("typetag");
    if (ty) { tag.hidden = false; tag.textContent = ty.icon + " " + T("ty." + ty.id); } else tag.hidden = true;

    // 신호
    const list = $("siglist"); list.innerHTML = "";
    const bad = res.signals.filter(s => s.weight > 0);
    const good = res.signals.filter(s => s.weight <= 0);
    bad.forEach(s => list.appendChild(sigRow(s)));
    good.forEach(s => list.appendChild(sigRow(s)));
    $("sigNone").textContent = T("res.sigNone");
    $("sigNone").hidden = res.signals.length > 0;

    // 대처 3단계
    renderSteps();
    // 신고
    renderReport(res);
    renderLookup();
    $("disc").textContent = T("res.disclaim");
  }

  function sigRow(s) {
    const li = document.createElement("li");
    const good = s.weight <= 0;
    li.className = "sig " + (good ? "low" : s.severity);
    const w = good ? "" : "+" + s.weight;
    const t = T("sg." + s.id + ".t"), d = T("sg." + s.id + ".d");
    const ev = (good || !s.evidence || !s.evidence.length) ? "" : '<span class="ev">' + esc(E.mask(s.evidence[0])) + "</span>";
    li.innerHTML = '<span class="w">' + w + '</span><div><div class="t">' + esc(t) + '</div><div class="d">' + esc(d) + "</div>" + ev + "</div>";
    return li;
  }

  function renderSteps() {
    const root = $("steps3");
    const keys = state === "not" ? ["act.not1", "act.not2", "act.not3"] : ["act.clk1", "act.clk2", "act.clk3"];
    [...root.children].forEach((li, i) => { li.querySelector(".x").textContent = T(keys[i]); });
    $("tabNot").setAttribute("aria-selected", state === "not" ? "true" : "false");
    $("tabClicked").setAttribute("aria-selected", state === "clicked" ? "true" : "false");
    $("tabClicked").classList.toggle("c", state === "clicked");
    const tip = $("tipbox");
    if (last && last.typeId) { tip.hidden = false; tip.textContent = "💡 " + T("tip." + last.typeId); }
    else tip.hidden = true;
  }

  function renderReport() {
    const c = D.official[country] || D.official.kr;
    const sel = $("csel"); sel.innerHTML = "";
    Object.keys(D.official).forEach(k => {
      const b = document.createElement("button");
      b.type = "button"; b.textContent = D.official[k].name;
      b.setAttribute("aria-pressed", k === country ? "true" : "false");
      b.addEventListener("click", () => { country = k; renderReport(); });
      sel.appendChild(b);
    });
    const calls = $("calls"); calls.innerHTML = "";
    (c.items || []).slice(0, 4).forEach(it => {
      const row = document.createElement("div");
      row.className = "callrow";
  const tel = String(it.value).replace(/\s/g, "").replace(/[^\d+#*\-]/g, "");
      row.innerHTML = '<div><div class="l">' + esc(it.label) + '</div><div class="v">' + esc(it.value) + "</div></div>" +
        '<a class="call" href="tel:' + tel + '">📞 ' + esc(T("rep.call")) + "</a>";
      calls.appendChild(row);
    });
    const web = $("weblist"); web.innerHTML = "";
    (c.urls || []).forEach(u => {
      const a = document.createElement("a");
      a.href = u.url; a.target = "_blank"; a.rel = "noopener nofollow";
      a.textContent = "↗ " + u.label;
      web.appendChild(a);
    });
  }

  /* ---------- 입력값 추출 → 공식 조회 딥링크 ---------- */
  function extractIOCs(text) {
    const src0 = String(text || "");
    const out = [];
    const seen = {};
    function overlaps(v) {
      return out.some(o => o.value === v || o.value.indexOf(v) !== -1 || v.indexOf(o.value) !== -1);
    }
    function add(type, value, href, label) {
      const key = type + ":" + value;
      if (!value || seen[key] || overlaps(value)) return;
      seen[key] = 1;
      out.push({ type: type, value: value, href: href, label: label });
    }
    const policeU = "https://cyberbureau.police.go.kr/mobile/tm/sub/sub_02.jsp";
    const cheatU = "https://thecheat.co.kr/";
    // 이메일
    (src0.match(/[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}/g) || []).forEach(v => add("이메일", v, cheatU, "더치트"));
    // 링크
    (src0.match(/(?:https?:\/\/|www\.)[^\s<>"']+/gi) || []).forEach(v => {
      const clean = v.replace(/[),.\]]+$/, "");
      let host = clean; try { host = new URL(/^www\./i.test(clean) ? "http://" + clean : clean).hostname; } catch (e) {}
      add("링크", host.replace(/^www\./, ""), policeU, "사이버안전지킴이");
    });
    // 전화번호 (URL·이메일 제거한 본문에서)
    const src = src0.replace(/(?:https?:\/\/|www\.)[^\s<>"']+/gi, " ").replace(/[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}/g, " ");
    // 휴대폰 먼저
    (src.match(/(?:\+?82[-\s.]?)?0?1[016789][-\s.]?\d{3,4}[-\s.]?\d{4}/g) || []).forEach(v => {
      const d = v.replace(/\D/g, "");
      if (d.length >= 10 && d.length <= 12) add("전화", v.trim(), cheatU, "더치트");
    });
    // 유선·대표번호
    (src.match(/\b(?:0[2-6][0-9]?|070|1[5-9]\d{2})[-\s.]?\d{3,4}[-\s.]?\d{4}\b/g) || []).forEach(v => {
      const d = v.replace(/\D/g, "");
      if (d.length >= 9 && d.length <= 11) add("전화", v.trim(), cheatU, "더치트");
    });
    // 계좌번호 (하이픈 포함, 10~16자리, 휴대폰 번호 제외)
    (src.match(/\b\d{2,6}[-–]\d{2,6}[-–]\d{2,8}(?:[-–]\d{1,4})?\b/g) || []).forEach(v => {
      const d = v.replace(/\D/g, "");
      if (d.length < 10 || d.length > 16) return;
      if (/^01[016789]/.test(d)) return;
      add("계좌", v, policeU, "사이버안전지킴이");
    });
    return out.slice(0, 8);
  }
  function renderLookup() {
    const box = $("lookupBox"); if (!box) return;
    const list = $("lookupList");
    const items = extractIOCs($("text").value);
    if (!items.length) { box.hidden = true; list.innerHTML = ""; return; }
    box.hidden = false;
    list.innerHTML = "";
    items.forEach(it => {
      const li = document.createElement("li");
      const t = document.createElement("span"); t.className = "lk-t"; t.textContent = it.type;
      const v = document.createElement("b"); v.textContent = it.value;
      const cp = document.createElement("button"); cp.type = "button"; cp.textContent = "📋 복사";
      cp.setAttribute("aria-label", it.value + " 복사");
      cp.addEventListener("click", async () => {
        try { await navigator.clipboard.writeText(it.value); toast(T("sh.done") || "복사했어요"); } catch (e) { toast("복사가 안 되면 길게 눌러 복사하세요"); }
      });
      const a = document.createElement("a"); a.href = it.href; a.target = "_blank"; a.rel = "noopener nofollow";
      a.textContent = "복사하고 " + it.label + " 열기 ↗";
      a.addEventListener("click", () => {
        try { navigator.clipboard.writeText(it.value); } catch (e) {}
      });
      li.append(t, v, cp, a);
      list.appendChild(li);
    });
  }
  function shareResultUrl() {
    const text = $("text").value.trim();
    let url = location.origin + location.pathname + "?lang=" + lang;
    if (text) {
      try { url += "&s=" + encodeURIComponent(btoa(unescape(encodeURIComponent(text)))); } catch (e) {}
    }
    return url;
  }

  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  /* ---------- 공유 카드 ---------- */
  function drawCard() {
    if (!last) return null;
    const hide = $("hideSwitch").getAttribute("aria-checked") === "true";
    const W = 1080, H = 1350;
    const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
    const x = cv.getContext("2d");
    const g = x.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, "#1849A9"); g.addColorStop(.6, "#175CD3"); g.addColorStop(1, "#0E9384");
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.fillStyle = "#FFFFFF"; roundRect(x, 55, 80, W - 110, H - 160, 44); x.fill();
    const lvMap = { safe: "#067647", caution: "#B54708", suspicious: "#DC6803", danger: "#D92D20" };
    const col = lvMap[last.level] || lvMap.safe;
    const KR = "'Noto Sans KR','Pretendard','Inter',sans-serif";
    x.textAlign = "center";
    x.fillStyle = "#475467"; x.font = "600 30px " + KR;
    x.fillText(T("app.title") + " · SCAMCHECK", W / 2, 175);
    x.fillStyle = col; x.font = "800 190px 'Inter'," + KR;
    x.fillText(last.score + "/100", W / 2, 400);
    x.font = "800 52px " + KR;
    x.fillText(T(LEVELS[last.level][0]), W / 2, 485);
    x.font = "700 32px " + KR; x.fillStyle = "#101828";
    wrap(x, T("vd." + ({ safe: 1, caution: 2, suspicious: 3, danger: 4 }[last.level])), W / 2, 560, W - 260, 44);
    // 위험 신호 top 3
    const sigs = last.signals.filter(s => s.weight > 0).slice(0, 3);
    x.textAlign = "left"; x.font = "800 32px " + KR; x.fillStyle = "#101828";
    x.fillText(T("res.sigTitle"), 120, 700);
    x.font = "600 30px " + KR;
    sigs.forEach((s, i) => {
      const y = 760 + i * 62;
      x.fillStyle = "#D92D20"; x.fillText("•", 120, y);
      x.fillStyle = "#344054"; x.fillText(fit(x, T("sg." + s.id + ".t"), W - 300), 158, y);
    });
    if (!sigs.length) { x.fillStyle = "#475467"; x.fillText(T("res.sigNone"), 120, 760); }
    // 하단 박스
    x.fillStyle = "#0E9384"; roundRect(x, 105, 950, W - 210, 170, 30); x.fill();
    x.fillStyle = "#FFFFFF"; x.textAlign = "center";
    x.font = "700 34px " + KR;
    x.fillText(fit(x, T("sh.title"), W - 300), W / 2, 1015);
    x.font = "600 26px 'Inter'," + KR;
    x.fillText("sw391011-png.github.io/scamcheck", W / 2, 1075);
    x.fillStyle = "#98A2B3"; x.font = "500 24px " + KR;
    x.fillText(fit(x, hide ? T("sh.note") : T("app.tagline"), W - 260), W / 2, 1200);
    return cv;
  }
  function roundRect(c, x0, y0, w, h, r) { c.beginPath(); c.moveTo(x0 + r, y0); c.arcTo(x0 + w, y0, x0 + w, y0 + h, r); c.arcTo(x0 + w, y0 + h, x0, y0 + h, r); c.arcTo(x0, y0 + h, x0, y0, r); c.arcTo(x0, y0, x0 + w, y0, r); c.closePath(); }
  function wrap(c, text, cx, y, maxW, lh) {
    const words = String(text).split(" "); let line = "", lines = [];
    words.forEach(w => { const t = line ? line + " " + w : w; if (c.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t; });
    if (line) lines.push(line);
    lines.slice(0, 3).forEach((l, i) => c.fillText(l, cx, y + i * lh));
  }
  function fit(c, text, maxW) { let t = String(text); while (c.measureText(t).width > maxW && t.length > 4) t = t.slice(0, -2); return t === text ? t : t + "…"; }

  function toast(msg) { const t = $("toast"); t.textContent = msg; t.classList.add("on"); setTimeout(() => t.classList.remove("on"), 1800); }

  /* ---------- 이벤트 ---------- */
  function bind() {
    $("lang").addEventListener("change", e => applyLang(e.target.value));
    $("theme").addEventListener("click", () => setTheme(document.documentElement.dataset.theme !== "dark"));
    $("big").addEventListener("click", () => {
      const on = document.documentElement.dataset.big !== "1";
      document.documentElement.dataset.big = on ? "1" : "0";
      $("big").setAttribute("aria-pressed", on ? "true" : "false");
      LS.set("sc_big", on ? "1" : "0");
    });
    $("text").addEventListener("input", updateCount);
    $("text").addEventListener("keydown", e => { if ((e.metaKey || e.ctrlKey) && e.key === "Enter") run(); });
    $("paste").addEventListener("click", async () => {
      try {
        const t = await navigator.clipboard.readText();
        if (t) { $("text").value = t; updateCount(); }
      } catch (e) { $("text").focus(); }
    });
    $("go").addEventListener("click", run);
    $("stNot").addEventListener("click", () => { state = "not"; $("stNot").setAttribute("aria-pressed", "true"); $("stClicked").setAttribute("aria-pressed", "false"); if (last) renderSteps(); });
    $("stClicked").addEventListener("click", () => { state = "clicked"; $("stNot").setAttribute("aria-pressed", "false"); $("stClicked").setAttribute("aria-pressed", "true"); if (last) renderSteps(); });
    $("tabNot").addEventListener("click", () => { state = "not"; renderSteps(); });
    $("tabClicked").addEventListener("click", () => { state = "clicked"; renderSteps(); });
    $("hideSwitch").addEventListener("click", () => {
      const on = $("hideSwitch").getAttribute("aria-checked") !== "true";
      $("hideSwitch").setAttribute("aria-checked", on ? "true" : "false");
    });
    $("saveCard").addEventListener("click", () => {
      const cv = drawCard(); if (!cv) return;
      cv.toBlob(b => {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(b);
        a.download = "scamcheck-" + last.score + ".png";
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 4000);
        toast(T("sh.cta"));
      }, "image/png");
    });
    $("copyLink").addEventListener("click", async () => {
      const url = location.origin + location.pathname + "?lang=" + lang;
      try { await navigator.clipboard.writeText(url); } catch (e) { }
      toast(T("sh.done"));
    });
    if ($("shareResult")) $("shareResult").addEventListener("click", async () => {
      const url = shareResultUrl();
      let ok = false;
      try { await navigator.clipboard.writeText(url); ok = true; } catch (e) { }
      if (!ok) { try { window.prompt("결과 링크를 복사하세요", url); } catch (e) {} }
      toast(ok ? "결과 링크를 복사했어요" : "결과 링크를 열었어요");
    });
  }

  /* ---------- 시작 ---------- */
  function init() {
    initTheme(); bind();
    const q = new URLSearchParams(location.search).get("s");
    applyLang(detectLang());
    if (q) { try { $("text").value = decodeURIComponent(escape(atob(q))); } catch (e) {} }
    updateCount();
    try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch (e) {}
    const hideAdIfUnfilled = () => {
      const slot = $("adSlot"), ins = slot && slot.querySelector("ins");
      if (!slot || !ins) return;
      const st = ins.getAttribute("data-ad-status");
      if (st !== "filled") slot.style.display = "none";
    };
    setTimeout(hideAdIfUnfilled, 2500);
    setTimeout(hideAdIfUnfilled, 6000);
    const hc = $("heroCount"); if (hc) hc.textContent = String(D.types.length);
    const bl = document.querySelector(".brandline");
    if (bl && D.meta) bl.innerHTML = "SCAMCHECK · " + D.types.length + " types · <span title=\"패턴 버전\">v" + esc(D.meta.version || "1.0.0") + "</span>";
    const fu = $("footUpdated");
    if (fu && D.meta) fu.textContent = "패턴 데이터 v" + (D.meta.version || "1.0.0") + " · 갱신 " + (D.meta.updated || "2026-12");
    // 폰트 준비(카드 렌더 대비)
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => {});
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
