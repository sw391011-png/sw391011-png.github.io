/* Phase 3 — Local wishlist/alerts, reusing existing rk.fav.local and rk.targets.
   No new external calls. Existing account favourites and push subscription are unchanged. */
(function () {
  "use strict";
  const KEY = "rk_wishlist", NOTIFIED = "rk_wishlist_notified";
  const FAV = "rk.fav.local", META = "rk.favmeta", TARGET = "rk.targets";
  const LIMIT = 300, MAX_NOTE = 300, DAY = 86400000;
  const ui = () => window.RKUI, data = () => window.RKData;
  const read = (k, d) => ui().read(k, d);
  const write = (k, v) => ui().write(k, v) !== false;
  const esc = (s) => ui().escape(s == null ? "" : String(s));
  const won = (n) => n > 0 ? ui().won(n) : "가격 정보 없음";
  const cap = (s, n) => String(s == null ? "" : s).slice(0, n);
  const number = (n) => Number.isSafeInteger(Number(n)) && Number(n) > 0 ? Number(n) : 0;
  const object = (v) => v && typeof v === "object" && !Array.isArray(v) ? v : {};
  const local = () => { let x = read(FAV, null); return Array.isArray(x) ? x : null; };
  const stored = () => { const s = read(KEY, {}); return Array.isArray(s.items) ? s.items : []; };
  const idOf = (f) => String(f.m) + ":" + String(f.i);
  const productKey = (w) => {
    if (w.productId != null) return String(w.mall) + ":" + String(w.productId);
    const matched = data().getProducts().filter(p => p.mall === w.mall && norm(p.name) === norm(w.name));
    return matched.length === 1 ? matched[0].key : String(w.mall) + ":" + String(w.id);
  };
  const split = (k) => { const i = k.indexOf(":"); return [k.slice(0, i), k.slice(i + 1)]; };
  const norm = (x) => String(x || "").normalize("NFKC").toLowerCase().replace(/\s+/g, "");
  const toTime = (v) => typeof v === "number" ? v : Date.parse(v || "") || 0;
  function today(now = Date.now()) { return new Date(now + 9 * 3600000).toISOString().slice(0, 10); }
  function dateKst(value) {
    if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
    const time = toTime(value); return time ? today(time) : "";
  }
  const variableOption = (name) => /(?:택\s*\d|옵션|골라\s*담|골라\s*선택|선택형|랜덤|[2-9]\d*\s*종\s*(?:택|중|선택|모음)|\b(?:assorted|random|choose|various|option)\b)/i.test(String(name || ""));
  function safePrice(p, now = Date.now()) {
    // FX-converted price is not a stable saved-price comparison; vehicles are model price ranges.
    if (!p || p.stale === true || !number(p.price) || /^(amazonus|amazonjp|hyundai|kia|ott)$/.test(p.mall) ||
      (p.currency && !/^(KRW|₩)$/i.test(p.currency)) || variableOption(p.name)) return false;
    return dateKst(p.date) === today(now);
  }
  function legacyRows() {
    const old = local();
    if (old) return old.filter(f => f && typeof f.m === "string" && f.i != null);
    // In case an earlier v1 wishlist was imported, carry entries into the current canonical store.
    return stored().filter(w => w && w.mall && (w.productId || w.id)).map(w => ({
      m: w.mall, i: split(productKey(w))[1], name: w.name, price: number(w.priceAtAdd),
      image: w.image || "", ts: w.addedAt || Date.now()
    }));
  }
  function list() {
    const oldItems = new Map(stored().filter(w => w && w.mall && (w.productId || w.id)).map(w => [productKey(w), w]));
    const metas = object(read(META, {})), targets = object(read(TARGET, {}));
    const seen = new Set(), notices = settings().entries;
    return legacyRows().flatMap(f => {
      const key = idOf(f), m = metas[key] || {}, prev = oldItems.get(key) || {};
      if (seen.has(key)) return []; seen.add(key);
      const p = data().getProduct(key), t = targets[key];
      const addedAt = toTime(m.at || f.ts || prev.addedAt);
      const saved = number(m.savedPrice || m.price || f.price || prev.priceAtAdd);
      return [{
        id: prev.id || "w_" + addedAt + "_" + encodeURIComponent(key),
        productId: String(f.i), key, mall: f.m,
        mallName: cap((p && p.mallName) || prev.mallName || data().getMallName(f.m) || f.m, 80),
        name: cap(f.name || prev.name || (p && p.name) || "상품명 미확인", 500),
        normalizedName: norm(f.name || prev.name || (p && p.name)),
        priceAtAdd: saved, targetPrice: number(t && t.price) || null,
        url: cap((p && p.url) || prev.url || "", 1000),
        addedAt, notified: !!notices[key],
        note: cap(prev.note || "", MAX_NOTE)
      }];
    });
  }
  function has(key) { return legacyRows().some(f => idOf(f) === key); }
  function syncMirror(noteOverrides = {}, extra = {}) {
    const rows = list().map(w => ({ ...w, ...(extra[w.key] || {}),
      note: Object.prototype.hasOwnProperty.call(noteOverrides, w.key) ? cap(noteOverrides[w.key], MAX_NOTE) : w.note }));
    const payload = { version: 1, items: rows };
    // Never evict old user data automatically; if quota fails canonical favourites remain available.
    if (JSON.stringify(payload).length > 250000) return false;
    return write(KEY, payload);
  }
  function calc(w, p, now = Date.now()) {
    const current = number(p && p.price), original = number(w.priceAtAdd);
    const eligible = safePrice(p, now) && !!w.name && norm(w.name) === norm(p.name);
    const pct = eligible && original ? (current - original) / original * 100 : null;
    return { current, eligible, pct, drop: pct !== null && pct < 0,
      target: !!(eligible && number(w.targetPrice) && current <= w.targetPrice),
      alert: !!(eligible && (number(w.targetPrice) && current <= w.targetPrice || pct !== null && pct <= -10)) };
  }
  let initialized = false, pending = false, section = null, ready = false;
  let alertBanner = null, rendering = false, dismissedAlert = "";
  function close(content) {
    const d = content && content.closest("dialog"); if (d && d.open) d.close();
  }
  function changed() {
    if (!ready || pending) return;
    syncMirror(); render(); ui().emit("rk:wishlist-changed", {});
    checkAlerts().catch(() => {});
  }
  function fitsNewItem(next, snap, key) {
    // Original local favourite API predates the quota guard in RKUI; reserve capacity first.
    try {
      let used = 0;
      for (let i=0;i<localStorage.length;i++) { const k=localStorage.key(i); if(k!==FAV) used+=2*(k.length+(localStorage.getItem(k)||"").length); }
      return used+2*(FAV.length+JSON.stringify(next,null,2).length+JSON.stringify(snap).length*3+key.length*4+2048)<4.5*1024*1024;
    } catch (_) { return false; }
  }
  async function toggleLocal(key, p, enable) {
    const old = legacyRows(), [m, i] = split(key), existing = has(key);
    if (existing === enable) return true;
    if (enable && old.length >= LIMIT) { ui().toast("찜은 최대 " + LIMIT + "개까지 저장할 수 있어요."); return false; }
    const snap = { name: cap(p && p.name, 500), price: number(p && p.price), image: cap(p && p.image, 500), rank: p && p.rank || null };
    const prospective = enable ? [{ m, i, ...snap, ts: Date.now() }, ...old] : old.filter(f => idOf(f) !== key);
    if (enable && !fitsNewItem(prospective, snap, key)) { ui().toast("기기 저장 공간이 부족해요."); return false; }
    const fav = window.RKFav;
    if (fav && !fav.signedIn() && fav.has(m, i) === existing) {
      // Same old local path keeps its in-memory metadata and card hearts coherent.
      try { await fav.toggle(m, i, snap); } catch (_) { return false; }
      if (has(key) !== enable) return false;
    } else {
      if (!write(FAV, prospective)) return false;
      const metas = object(read(META, {}));
      if (enable) metas[key] = { price: snap.price, savedPrice: snap.price, rank: snap.rank, at: Date.now() };
      else delete metas[key];
      if (!write(META, metas)) ui().toast("찜은 저장됐지만 기존 가격 메모는 저장하지 못했어요.");
      if (fav && !fav.signedIn()) { try { await fav.refresh(); } catch (_) {} }
    }
    return true;
  }
  function setTarget(key, target, product) {
    const all = object(read(TARGET, {}));
    if (target) all[key] = { price: target, name: cap(product.name, 500), now: number(product.price), at: Date.now() };
    else delete all[key];
    return write(TARGET, all);
  }
  function settings() {
    const st = object(read(NOTIFIED, {}));
    return { version: 1, enabled: st.enabled === true, entries: object(st.entries) };
  }
  function resetNotice(key) {
    const s = settings(); delete s.entries[key]; write(NOTIFIED, s);
  }
  async function open(key) {
    if (!data().getProduct(key) && !has(key)) { ui().toast("상품 정보를 찾을 수 없어요."); return; }
    const prev = list().find(w => w.key === key);
    let p = data().getProduct(key);
    if (p && !p.url) { try { p = await data().getDetails(key) || p; } catch (_) {} }
    p = p || { name: prev.name, price: prev.priceAtAdd, mall: prev.mall, id: prev.productId, url: prev.url };
    const old = !!prev, eligible = safePrice(p);
    const content = ui().modal(old ? "찜 수정" : "♡ 상품 찜하기", `
      <form class="rkw-form">
        <p class="rkw-name">${esc(p.name)}</p><p>수집 가격 <strong>${esc(won(p.price))}</strong></p>
        <label>목표 가격(원, 선택)<input name="target" inputmode="numeric" type="number" min="1" max="999999999" step="1" value="${prev && prev.targetPrice || ""}" placeholder="예: 17000"></label>
        <small>비워두어도 10% 이상 내려가면 알려드려요. ${eligible ? "" : "현재 옵션·환율·수집일 확인이 필요한 상품은 가격 알림 판단에서 제외돼요."}</small>
        <label>메모(선택)<textarea name="note" maxlength="${MAX_NOTE}" rows="3" placeholder="개인정보는 적지 마세요.">${esc(prev && prev.note || "")}</textarea></label>
        <div class="rkw-actions"><button type="submit">${old ? "저장" : "찜하기"}</button>${old ? '<button type="button" data-rkw-remove>찜 해제</button>' : ""}</div>
        <p role="status" class="rkw-form-status"></p>
      </form>`);
    if (!content) return;
    const form = content.querySelector("form"), status = form.querySelector('[role="status"]');
    form.addEventListener("submit", async ev => {
      ev.preventDefault(); if (pending || !form.reportValidity()) return;
      const str = form.elements.target.value.trim(), target = number(str), note = form.elements.note.value.trim();
      if (str && (!target || target > 999999999)) { status.textContent = "목표 가격은 1~999,999,999원 사이로 입력해 주세요."; return; }
      pending = true; for (const b of form.querySelectorAll("button")) b.disabled = true;
      try {
        const tracked = !old && window.RKFav && !window.RKFav.signedIn() && !window.RKFav.has(...split(key)) && typeof window.rkTrack === "function";
        if (!await toggleLocal(key, p, true)) { status.textContent = "찜을 저장하지 못했어요. 저장 공간을 확인해 주세요."; return; }
        const targetSaved = setTarget(key, target, p);
        if (!old || (prev.targetPrice || 0) !== target) resetNotice(key);
        const noteSaved = syncMirror({ [key]: note }, { [key]: { url: cap(p.url || "", 1000) } });
        if (!old) ui().emit("rk:analytics", { event: "wishlist_add", legacyTracked: !!tracked });
        if (!targetSaved || !noteSaved) {
          status.textContent = "찜은 저장됐지만 일부 목표가 또는 메모를 저장하지 못했어요. 저장 공간을 확인해 주세요."; return;
        }
        close(content); ui().toast(old ? "찜을 수정했어요." : "위시리스트에 저장했어요.");
      } catch (_) { status.textContent = "저장 중 문제가 생겼어요. 다시 시도해 주세요."; }
      finally { pending = false; for (const b of form.querySelectorAll("button")) b.disabled = false; changed(); }
    });
    const remove = form.querySelector("[data-rkw-remove]");
    if (remove) remove.addEventListener("click", async () => {
      if (await removeItem(key)) close(content);
    });
  }
  async function removeItem(key) {
    if (pending) return false; pending = true;
    try {
      if (!await toggleLocal(key, {}, false)) { ui().toast("찜을 해제하지 못했어요."); return false; }
      // Keep existing independently configured target alert; explicit clear via edit.
      resetNotice(key); syncMirror(); ui().toast("찜을 해제했어요. 기존 목표가 알림 설정은 유지됩니다.");
      return true;
    } catch (_) { ui().toast("찜을 해제하지 못했어요."); return false; }
    finally { pending = false; changed(); }
  }
  function calcRows() {
    return list().map(w => ({ w, p: data().getProduct(w.key), c: calc(w, data().getProduct(w.key)) }));
  }
  function permissionText(s) {
    if (!("Notification" in window)) return "이 브라우저는 시스템 알림을 지원하지 않아요. 앱 안에서 가격 변화를 확인할 수 있어요.";
    if (Notification.permission === "denied") return "알림이 차단됐어요. 브라우저 설정에서 허용할 수 있어요.";
    return s.enabled && Notification.permission === "granted"
      ? "기기 알림 켜짐 · 방문 중에만 확인합니다."
      : "기기 알림 꺼짐 · 페이지가 열려 있을 때만 확인 가능해요.";
  }
  async function togglePermission() {
    const s = settings();
    if (s.enabled) { s.enabled = false; write(NOTIFIED, s); render(); return; }
    if (!("Notification" in window)) { render(); return; }
    try {
      const perm = Notification.permission === "default" ? await Notification.requestPermission() : Notification.permission;
      if (perm === "granted") { s.enabled = true; if (!write(NOTIFIED, s)) ui().toast("알림 설정을 저장하지 못했어요."); }
      else ui().toast("브라우저 알림이 허용되지 않았어요.");
    } catch (_) { ui().toast("알림을 설정하지 못했어요."); }
    render(); checkAlerts().catch(() => {});
  }
  function render() {
    if (!ready || !section || rendering) return;
    rendering = true;
    try {
      const rows = calcRows();
      const s = settings(), tgt = rows.filter(x => x.c.target).length, drop = rows.filter(x => x.c.drop).length;
      section.classList.add("rkw-section");
      section.innerHTML = `
        <header class="rkw-head"><div><h2>♡ 위시리스트</h2><p>기기에 보관하는 찜·목표 가격·메모입니다. 기존 로그인 계정의 찜은 내 활동에서 별도로 관리합니다.</p></div></header>
        <div class="rkw-kpis"><div><span>찜한 상품</span><strong>${rows.length}개</strong></div><div><span>목표가 도달</span><strong>${tgt}개</strong></div><div><span>가격 하락</span><strong>${drop}개</strong></div></div>
        <div class="rkw-notify"><button type="button" data-rkw-notify ${!("Notification" in window) || Notification.permission === "denied" && !s.enabled ? "disabled" : ""}>${s.enabled ? "가격 알림 끄기" : "🔔 가격 알림 받기"}</button><small>${esc(permissionText(s))}</small></div>
        <p class="rkw-source">가격은 최신 수집 자료의 참고값입니다. 옵션·배송비·쿠폰·실재고는 공식몰에서 확인하세요. 오래되거나 환율 환산·옵션 불명확한 가격은 하락률과 알림 계산에서 제외합니다.</p>
        <ul class="rkw-list">${rows.length ? rows.map(({w,p,c}, index) => `
          <li class="rkw-item">
            <div class="rkw-main"><span>${esc(w.mallName)}</span><h3>${esc(w.name)}</h3>
              <div class="rkw-price"><span>찜 당시 <b>${esc(won(w.priceAtAdd))}</b></span><span>수집 가격 <b>${esc(won(c.current))}</b></span></div>
              ${c.current && p && p.date ? `<small>수집일 ${esc(dateKst(p.date) || "미확인")}</small>` : ""}
              ${w.targetPrice ? `<small>목표가 ${esc(won(w.targetPrice))}</small>` : ""}
              <div class="rkw-badges">${c.target ? '<span class="rkw-good">🎯 목표가 도달</span>' : ""}${c.drop ? `<span class="rkw-good">▼ ${Math.abs(c.pct).toFixed(1)}% 하락</span>` : c.pct !== null && c.pct > 0 ? `<span>▲ ${c.pct.toFixed(1)}% 상승</span>` : c.pct === 0 ? "<span>변동 없음</span>" : "<span>하락 여부 미확인</span>"}</div>
              ${w.note ? `<p class="rkw-note">메모: ${esc(w.note)}</p>` : ""}
            </div>
            <div class="rkw-actions"><button data-rkw-edit="${index}" type="button">수정</button><button data-rkw-del="${index}" type="button">삭제</button><button data-rkw-link="${index}" type="button">공식몰 이동</button></div>
          </li>`).join("") : '<li class="rkw-empty">아직 찜한 상품이 없어요. 상품 카드의 ♡ 버튼으로 시작하세요.</li>'}</ul>`;
      section.querySelector("[data-rkw-notify]").addEventListener("click", togglePermission);
      section.querySelectorAll("[data-rkw-edit]").forEach(b => b.onclick = () => open(rows[+b.dataset.rkwEdit].w.key));
      section.querySelectorAll("[data-rkw-del]").forEach(b => b.onclick = () => { if (window.confirm("이 상품의 찜을 해제할까요?")) removeItem(rows[+b.dataset.rkwDel].w.key); });
      section.querySelectorAll("[data-rkw-link]").forEach(b => b.onclick = async () => {
        const row = rows[+b.dataset.rkwLink]; let p = row.p;
        try { if (!p || !p.url) p = await data().getDetails(row.w.key) || p; } catch (_) {}
        const url = ui().safeUrl((p && p.url) || row.w.url);
        if (!url) { ui().toast("공식 상품 링크를 확인할 수 없어요."); return; }
        // Show an actual anchor for a fresh user gesture if enrichment required a fetch.
        const modal = ui().modal("공식몰 이동", `<p>가격·재고·혜택은 공식몰에서 확인하세요.</p><a class="rkw-link" href="${esc(url)}" target="_blank" rel="noopener noreferrer">공식몰에서 확인하기 ↗</a>`);
        if (modal) modal.querySelector("a").addEventListener("click", () => ui().emit("rk:analytics", { event: "outbound_click" }));
      });
    } finally { rendering = false; }
  }
  function showBanner(rows) {
    const count = rows.length;
    const signature = today()+":"+rows.map(({w,c})=>w.key+"="+c.current).sort().join("|");
    if (!alertBanner) {
      alertBanner = document.createElement("aside"); alertBanner.className = "rkw-alert-banner"; alertBanner.setAttribute("role", "status");
      const parent = document.querySelector("main") || document.body;
      parent.prepend(alertBanner);
    }
    alertBanner.hidden = count <= 0 || signature === dismissedAlert;
    if (alertBanner.hidden) return;
    alertBanner.innerHTML = `<span>🎯 찜한 상품 ${count}개의 목표가 도달 또는 10% 이상 하락이 확인됐어요.</span><button type="button">확인하기</button><button type="button" aria-label="안내 닫기">✕</button>`;
    const buttons = alertBanner.querySelectorAll("button");
    buttons[0].onclick = () => {
      if (window.RKInit?.showPanel) { window.RKInit.showPanel('wishlist'); return; }
      const tab = document.querySelector('[data-rk-panel="wishlist"],[data-rk-tab="wishlist"],[data-rk-module="wishlist"],[data-tab="wishlist"]');
      if (tab) tab.click(); else { if (section) { section.hidden = false; section.scrollIntoView({ behavior: "smooth", block: "start" }); } }
    };
    buttons[1].onclick = () => { dismissedAlert = signature; alertBanner.hidden = true; };
  }
  let checking = false;
  async function checkAlerts() {
    if (!ready || checking || pending) return;
    checking = true;
    try {
      const rows = calcRows().filter(x => x.c.alert);
      showBanner(rows);
      const s = settings(), now = Date.now(), cutoff = now - 90 * DAY;
      Object.keys(s.entries).forEach(key => { const n = s.entries[key]; if (!n || (Number(n.at) || 0) < cutoff || !has(key)) delete s.entries[key]; });
      if (!s.enabled || !("Notification" in window) || Notification.permission !== "granted") {
        // Save only when an explicit setting already exists; page visits never opt users in.
        if (read(NOTIFIED, null)) write(NOTIFIED, s);
        return;
      }
      const date = today(now);
      const fresh = rows.filter(({w}) => !s.entries[w.key] || s.entries[w.key].date !== date);
      if (!fresh.length) return;
      // Store before delivery, then revert on actual error. Never add permission prompts during load.
      const next = { ...s, entries: { ...s.entries } };
      fresh.forEach(({w}) => { next.entries[w.key] = { date, at: now }; });
      if (!write(NOTIFIED, next)) return;
      const title = "랭킹킹 가격 알림", opts = { body: fresh.length + "개 찜 상품의 목표가 도달 또는 10% 이상 하락을 확인했어요.", tag: "rk-local-price-" + date };
      try {
        let reg = null;
        if (navigator.serviceWorker?.getRegistration) { try { reg = await navigator.serviceWorker.getRegistration(); } catch (_) {} }
        if (reg && typeof reg.showNotification === "function") await reg.showNotification(title, { ...opts, data: { url: "/rankingking/" } });
        else new Notification(title, opts);
        syncMirror();
      } catch (_) { write(NOTIFIED, s); } // In-tab banner remains available.
    } finally { checking = false; }
  }
  async function init() {
    if (initialized) return; initialized = true;
    section = document.getElementById("wishlist-section");
    try { await data().ready(); } catch (_) { /* still display saved items */ }
    if (local() === null && stored().length) {
      const legacy = legacyRows(); write(FAV, legacy);
      const t = object(read(TARGET, {})); stored().forEach(w => {
        if (w && w.mall && (w.productId || w.id) && number(w.targetPrice)) t[productKey(w)] = { price: number(w.targetPrice), name: cap(w.name, 500), now: number(w.priceAtAdd), at: toTime(w.addedAt) };
      }); write(TARGET, t);
      if (window.RKFav && !window.RKFav.signedIn()) window.RKFav.refresh().catch(() => {});
    }
    ready = true;
    if (window.RKFav?.onChange) window.RKFav.onChange(changed);
    if (window.RKWatch?.onChange) window.RKWatch.onChange(changed);
    window.addEventListener("storage", ev => { if (ev.key === FAV && window.RKFav && !window.RKFav.signedIn()) window.RKFav.refresh().catch(() => {}); else if ([FAV, META, TARGET, KEY, NOTIFIED].includes(ev.key)) changed(); });
    window.addEventListener("focus", () => checkAlerts().catch(() => {}));
    // User may arrive from an original card heart that updated the legacy list.
    document.addEventListener("rk:data-changed", changed);
    syncMirror(); render(); checkAlerts().catch(() => {});
  }
  window.RKWishlist = { init, open, has, list, render, calc, checkAlerts, safePrice, KEY, NOTIFIED };
})();
