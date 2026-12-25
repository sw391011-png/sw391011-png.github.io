/* 랭킹킹 — features.js
   ❤️ 찜(로그인 시 Supabase user_favorites / 비로그인 시 기기 저장)
   💬 댓글 인기(최근 7일 댓글·추천 집계)
   comments.js 뒤에 로드되어 window.RKAuth를 사용합니다. */
(function () {
  "use strict";

  var LS_FAV = "rk.fav.local";
  var LS_FAV_META = "rk.favmeta";   // { "mall:id": {price, rank, at} } — 찜 당시 가격·순위 스냅샷
  var favCache = [];          // [{m,i,name,price,image,rank,ts}]
  var metaCache = null;
  var signedIn = false;
  var remoteLoaded = false;
  var loadingRemote = null;
  var subs = [];
  var hotCache = { ts: 0, rows: [] };

  function store(key, val) {
    try { if (val === undefined) return localStorage.getItem(key); localStorage.setItem(key, val); }
    catch (e) { return null; }
  }
  function readJSON(key, dflt) {
    try { var v = localStorage.getItem(key); return v ? JSON.parse(v) : dflt; } catch (e) { return dflt; }
  }
  function writeJSON(key, v) {
    try { localStorage.setItem(key, JSON.stringify(v)); } catch (e) {}
  }
  function auth() { return window.RKAuth || null; }
  function sb() { var a = auth(); return a && a.sb; }
  function session() { var a = auth(); return a && a.session(); }
  function keyOf(m, i) { return m + ":" + i; }

  function notify() {
    subs.forEach(function (cb) { try { cb(); } catch (e) {} });
  }

  /* ── 찜 시점 스냅샷(가격·순위) ───────────────
     계정(Supabase) 저장에는 순위 열이 없어서 가격·순위·시각은 이 기기에 따로 남긴다.
     예전에 찜한 상품은 저장되어 있던 가격을 찜 시점 가격으로 옮겨 쓴다(순위는 알 수 없어 비움). */
  function metaAll() {
    if (metaCache) return metaCache;
    metaCache = readJSON(LS_FAV_META, {}) || {};
    return metaCache;
  }
  function metaSave() { writeJSON(LS_FAV_META, metaCache || {}); }

  function meta(m, i) {
    var k = keyOf(m, i);
    var all = metaAll();
    var e = all[k];
    if (e && typeof e === "object") return e;
    var f = favCache.filter(function (x) { return keyOf(x.m, x.i) === k; })[0];
    if (!f) f = localList().filter(function (x) { return keyOf(x.m, x.i) === k; })[0];
    if (!f) return null;
    var migrated = { price: f.price || 0, savedPrice: f.price || 0, rank: f.rank || null, at: f.ts || null };
    all[k] = migrated;
    metaSave();
    return migrated;
  }

  function metaSet(m, i, snap) {
    var all = metaAll();
    var k = keyOf(m, i);
    var prev = all[k];
    /* savedPrice = 찜한 순간의 가격. 재방문 때 지금 가격과 비교해 하락 배지를 띄운다.
       (price 는 예전 이름이라 그대로 두고 savedPrice 를 함께 쓴다) */
    var saved = Number((snap && snap.price) || (prev && (prev.savedPrice || prev.price)) || 0) || 0;
    all[k] = {
      price: saved,
      savedPrice: saved,
      rank: (snap && snap.rank) || (prev && prev.rank) || null,
      at: Date.now()
    };
    metaSave();
  }

  function metaDel(m, i) {
    var all = metaAll();
    delete all[keyOf(m, i)];
    metaSave();
  }

  /* ── 찜 ─────────────────────────────────── */
  function localList() { return readJSON(LS_FAV, []) || []; }
  function saveLocal(list) { writeJSON(LS_FAV, list); }

  function remoteLoad() {
    var client = sb();
    if (!client || !signedIn) return Promise.resolve([]);
    if (loadingRemote) return loadingRemote;
    loadingRemote = client.from("user_favorites")
      .select("mall,product_id,name,price,image,created_at")
      .order("created_at", { ascending: false })
      .then(function (res) {
        loadingRemote = null;
        if (res.error) return [];
        remoteLoaded = true;
        return (res.data || []).map(function (r) {
          return { m: r.mall, i: r.product_id, name: r.name || "", price: r.price || 0,
                   image: r.image || "", ts: r.created_at };
        });
      });
    return loadingRemote;
  }

  function refresh() {
    signedIn = !!(session() && session().user);
    if (!signedIn) { favCache = localList(); remoteLoaded = false; notify(); return Promise.resolve(); }
    var local = localList();
    var chain = Promise.resolve();
    if (local.length) {
      var merge = window.confirm("이 기기에 저장한 찜 " + local.length + "개를 계정에 추가할까요?\n취소하면 이 기기에만 남습니다.");
      if (merge) {
        chain = sb().from("user_favorites").upsert(local.map(function (f) {
          return { user_id: session().user.id, mall: f.m, product_id: f.i,
                   name: f.name || "", price: f.price || 0, image: f.image || "" };
        }), { onConflict: "user_id,mall,product_id", ignoreDuplicates: true }).then(function (res) {
          if (!res.error) saveLocal([]);
        });
      }
    }
    return chain.then(remoteLoad).then(function (list) {
      favCache = list;
      notify();
      if (window.RKApp && window.RKApp.onFavoritesChanged) window.RKApp.onFavoritesChanged();
    });
  }

  function list() { return favCache.slice(); }
  function has(m, i) {
    var k = keyOf(m, i);
    return favCache.some(function (f) { return keyOf(f.m, f.i) === k; });
  }

  function toggle(m, i, snap) {
    snap = snap || {};
    var exists = has(m, i);
    /* 측정: 찜 추가만 GA4 맞춤 이벤트로 보낸다(visit.js 의 rkTrack, 집계를 끈 기기에서는 아무것도 하지 않음) */
    if (!exists && window.rkTrack) window.rkTrack("wishlist_add", { mall: m, item_id: String(i), item_name: snap.name || "" });
    if (!signedIn) {
      var local = localList();
      if (exists) local = local.filter(function (f) { return keyOf(f.m, f.i) !== keyOf(m, i); });
      else local.unshift({ m: m, i: i, name: snap.name || "", price: snap.price || 0,
                           image: snap.image || "", rank: snap.rank || null, ts: Date.now() });
      saveLocal(local);
      if (exists) metaDel(m, i); else metaSet(m, i, snap);
      favCache = local;
      notify();
      if (window.RKApp && window.RKApp.onFavoritesChanged) window.RKApp.onFavoritesChanged();
      toast(exists ? "찜을 해제했어요." : "이 기기에 찜했어요. 로그인하면 다른 기기에서도 볼 수 있어요.");
      return Promise.resolve(!exists);
    }
    var client = sb();
    var req = exists
      ? client.from("user_favorites").delete()
          .eq("user_id", session().user.id).eq("mall", m).eq("product_id", i)
      : client.from("user_favorites").insert({
          user_id: session().user.id, mall: m, product_id: i,
          name: snap.name || "", price: snap.price || 0, image: snap.image || ""
        });
    return req.then(function (res) {
      if (res.error) {
        toast("찜을 저장하지 못했어요. 잠시 후 다시 시도해 주세요.");
        return exists;
      }
      favCache = exists
        ? favCache.filter(function (f) { return keyOf(f.m, f.i) !== keyOf(m, i); })
        : [{ m: m, i: i, name: snap.name || "", price: snap.price || 0, image: snap.image || "",
             rank: snap.rank || null, ts: new Date().toISOString() }]
            .concat(favCache);
      if (exists) metaDel(m, i); else metaSet(m, i, snap);
      notify();
      if (window.RKApp && window.RKApp.onFavoritesChanged) window.RKApp.onFavoritesChanged();
      toast(exists ? "찜을 해제했어요." : "찜한 상품에 추가했어요. 내 찜에서 순위를 추적해 보세요.");
      return !exists;
    });
  }

  function toast(msg) {
    var t = document.getElementById("rkToast");
    if (!t) {
      t = document.createElement("div");
      t.id = "rkToast";
      t.className = "rk-toast";
      document.body.appendChild(t);
    }
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(t._tm);
    t._tm = setTimeout(function () { t.classList.remove("show"); }, 2800);
  }

  /* ── 댓글 인기 ──────────────────────────── */
  function hot() {
    if (Date.now() - hotCache.ts < 60000 && hotCache.rows.length) return Promise.resolve(hotCache.rows);
    var client = sb();
    if (!client) return Promise.resolve([]);
    var since = new Date(Date.now() - 7 * 86400000).toISOString();
    return client.from("product_comments")
      .select("id,mall,product_id,created_at")
      .gte("created_at", since)
      .limit(1000)
      .then(function (res) {
        if (res.error) return [];
        var rows = res.data || [];
        if (!rows.length) return [];
        var counts = {}, ids = [];
        rows.forEach(function (c) {
          ids.push(c.id);
          var k = keyOf(c.mall, c.product_id);
          counts[k] = (counts[k] || 0) + 1;
        });
        return client.from("comment_likes").select("comment_id").in("comment_id", ids).limit(5000)
          .then(function (lr) {
            var likes = {};
            (lr.error ? [] : (lr.data || [])).forEach(function (l) {
              likes[l.comment_id] = (likes[l.comment_id] || 0) + 1;
            });
            var byProduct = {};
            rows.forEach(function (c) {
              var k = keyOf(c.mall, c.product_id);
              byProduct[k] = byProduct[k] || { m: c.mall, i: c.product_id, comments: 0, likes: 0 };
              byProduct[k].comments += 1;
              byProduct[k].likes += likes[c.id] || 0;
            });
            var out = Object.keys(byProduct).map(function (k) { return byProduct[k]; })
              .filter(function (r) { return r.likes > 0 || r.comments > 0; })
              .sort(function (a, b) { return (b.likes - a.likes) || (b.comments - a.comments); })
              .slice(0, 30);
            hotCache = { ts: Date.now(), rows: out };
            return out;
          });
      })
      .catch(function () { return []; });
  }

  /* ── 🎯 목표가 · 🔥 관심 키워드 (이 기기에만 저장) ─────────
     rk.targets  = { "m:id": {price, name, now, at} }
     rk.watchKeywords = ["수면", "패딩", …] */
  var LS_TARGETS = "rk.targets";
  var LS_KEYWORDS = "rk.watchKeywords";
  var KW_MAX = 12;
  var kwSubs = [];

  function kwNotify() { kwSubs.forEach(function (cb) { try { cb(); } catch (e) {} }); }

  function targets() {
    var o = readJSON(LS_TARGETS, {});
    return (o && typeof o === "object" && !Array.isArray(o)) ? o : {};
  }

  function targetOf(m, i) {
    var t = targets()[keyOf(m, i)];
    return (t && t.price > 0) ? t : null;
  }

  function setTarget(m, i, price, snap) {
    price = Math.round(Number(price) || 0);
    if (!(price > 0)) return null;
    var all = targets();
    all[keyOf(m, i)] = {
      price: price,
      name: (snap && snap.name) || "",
      now: Math.round(Number(snap && snap.price) || 0),
      at: Date.now()
    };
    writeJSON(LS_TARGETS, all);
    kwNotify();
    return all[keyOf(m, i)];
  }

  function removeTarget(m, i) {
    var all = targets();
    delete all[keyOf(m, i)];
    writeJSON(LS_TARGETS, all);
    kwNotify();
  }

  function keywords() {
    var a = readJSON(LS_KEYWORDS, []);
    return Array.isArray(a) ? a.filter(function (k) { return typeof k === "string" && k; }) : [];
  }

  function cleanKeyword(s) {
    return String(s || "").replace(/\s+/g, " ").replace(/^[#\s]+/, "").trim().slice(0, 20);
  }

  function addKeyword(k) {
    k = cleanKeyword(k);
    if (!k) return false;
    var list = keywords();
    if (list.length >= KW_MAX) return false;
    if (list.some(function (x) { return x.toLowerCase() === k.toLowerCase(); })) return false;
    list.push(k);
    writeJSON(LS_KEYWORDS, list);
    kwNotify();
    return true;
  }

  function removeKeyword(k) {
    var list = keywords().filter(function (x) { return x !== k; });
    writeJSON(LS_KEYWORDS, list);
    kwNotify();
  }

  /* ── 📲 웹 푸시 구독 (Service Worker + VAPID + Supabase) ──────────
     목표가·관심 키워드 구독 정보를 Supabase push_subscriptions 에 저장한다.
     외부 발송기의 실행 시각·실제 알림 수신은 이 클라이언트에서 확인할 수 없다. */
  var VAPID_PUBLIC_KEY = "BIlMIsYhidvdvKsOifRRdZHU-nYyg6dhDDFypev13SxOeqogMPWwFvPXHvMTseKVaNpcb11pMnKB31k7fnafwI0";
  var SW_URL = "/rankingking/sw.js";
  var LS_PUSH_SYNC = "rk.pushSyncAt";
  var pushSub = null;        // 현재 PushSubscription
  var pushReg = null;        // ServiceWorkerRegistration
  var pushSubs = [];         // 상태 변경 구독자
  var pushTimer = null;
  var pushReadStatus = "checking"; // 브라우저 구독 조회 상태
  var pushSyncStatus = "pending"; // 서버 저장 상태 (현재 탭에서 확인한 결과만)
  var pushSyncedAt = 0;
  var pushGeneration = 0;
  var pushRefreshPromise = null;
  var pushSyncPromise = null;
  var pushEnablePromise = null;
  var pushDisablePromise = null;
  var pushCleanup = null;        // 해지 시 서버 구독 삭제 RPC 결과

  function pushEmit() {
    var st = pushState();
    pushSubs.forEach(function (cb) { try { cb(st); } catch (e) {} });
    try { window.dispatchEvent(new CustomEvent("rkpushchange", { detail: st })); } catch (e) {}
  }
  function b64uToBytes(s) {
    s = String(s || "").replace(/-/g, "+").replace(/_/g, "/");
    while (s.length % 4) s += "=";
    var bin = atob(s), out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  function bytesToB64u(buf) {
    var b = new Uint8Array(buf), s = "";
    for (var i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
    return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  function pushSupported() {
    return ("serviceWorker" in navigator) && ("PushManager" in window) &&
      ("Notification" in window) && window.isSecureContext !== false;
  }
  function pushState() {
    if (!pushSupported()) return "unsupported";
    if (Notification.permission === "denied") return "denied";
    if (pushReadStatus === "error") return "check-error";
    if (pushReadStatus === "checking") return "checking";
    if (pushSub) {
      if (pushSyncStatus === "ok") return "on";
      if (pushSyncStatus === "error") return "sync-error";
      return "syncing";
    }
    return "off";
  }
  function pushDetail() {
    return {
      permission: typeof Notification === "undefined" ? "unsupported" : Notification.permission,
      subscribed: !!pushSub,
      serverSaved: pushState() === "on",
      serverSavedAt: pushSyncedAt || null,
      cleanupVerified: pushCleanup
    };
  }
  function clearSyncStamp() {
    pushSyncedAt = 0;
    try { localStorage.removeItem(LS_PUSH_SYNC); } catch (e) {}
  }
  function setPushSub(sub) {
    sub = sub || null;
    if (!pushSub || !sub || pushSub.endpoint !== sub.endpoint) {
      pushGeneration += 1;
      pushSyncStatus = "pending";
      clearSyncStamp();
    }
    pushSub = sub;
  }
  function pushRefresh() {
    if (!pushSupported()) { pushEmit(); return Promise.resolve(null); }
    if (!navigator.serviceWorker.getRegistration) {
      pushReadStatus = "error";
      pushEmit();
      return Promise.resolve(null);
    }
    // 늦게 끝난 조회가 구독·해지 작업을 덮어쓰지 않게 한다.
    if (pushEnablePromise || pushDisablePromise) return Promise.resolve(pushSub);
    if (pushRefreshPromise) return pushRefreshPromise;
    pushRefreshPromise = Promise.resolve().then(function () {
      return navigator.serviceWorker.getRegistration(SW_URL);
    }).then(function (reg) {
      pushReg = reg || null;
      return reg ? reg.pushManager.getSubscription() : null;
    }).then(function (sub) {
      if (pushEnablePromise || pushDisablePromise) return pushSub;
      setPushSub(sub);
      pushReadStatus = "ok";
      pushEmit();
      if (pushSub && Notification.permission === "granted" &&
          (pushSyncStatus !== "ok" || Date.now() - pushSyncedAt > 3600 * 1000)) {
        // 이전 방문의 플래그나 권한만으로 서버 구독이 정상이라고 간주하지 않는다.
        return pushSync().then(function () { return pushSub; });
      }
      return pushSub;
    }).catch(function () {
      if (!pushEnablePromise && !pushDisablePromise) {
        pushReadStatus = "error";
        pushEmit();
      }
      return pushSub;
    }).then(function (sub) { pushRefreshPromise = null; return sub; });
    return pushRefreshPromise;
  }
  function pushPayload() {
    var W = window.RKWatch;
    return {
      p_targets: (W && W.targets()) || {},
      p_keywords: (W && W.keywords()) || []
    };
  }
  function pushSync() {
    if (!pushSub || pushDisablePromise || Notification.permission !== "granted") return Promise.resolve(false);
    if (pushSyncPromise) return pushSyncPromise;
    function run() {
      var sub = pushSub, generation = pushGeneration;
      var client = sb();
      pushSyncStatus = "pending";
      clearSyncStamp();
      pushEmit();
      return Promise.resolve().then(function () {
        if (!sub || !client || !sub.endpoint) return false;
        var p256dh = sub.getKey("p256dh"), authKey = sub.getKey("auth");
        if (!p256dh || !authKey || !p256dh.byteLength || !authKey.byteLength) return false;
        var d = pushPayload();
        return client.rpc("push_upsert", {
          p_endpoint: sub.endpoint,
          p_p256dh: bytesToB64u(p256dh),
          p_auth: bytesToB64u(authKey),
          p_targets: d.p_targets,
          p_keywords: d.p_keywords,
          p_ua: String(navigator.userAgent || "").slice(0, 180)
        }).then(function (res) { return !!(res && !res.error); });
      }).catch(function () { return false; }).then(function (ok) {
        if (pushDisablePromise || !pushSub || Notification.permission !== "granted") return false;
        // RPC 중 관심 키워드나 목표가가 바뀌면 마지막 값까지 저장한 뒤에만 완료로 표시.
        if (generation !== pushGeneration) return run();
        pushSyncStatus = ok ? "ok" : "error";
        if (ok) {
          pushSyncedAt = Date.now();
          try { localStorage.setItem(LS_PUSH_SYNC, String(pushSyncedAt)); } catch (e) {}
        }
        pushEmit();
        return ok;
      });
    }
    // Promise가 할당된 뒤 실행하여 상태 변경 콜백의 중복 RPC를 막는다.
    pushSyncPromise = Promise.resolve().then(run).then(function (ok) {
      pushSyncPromise = null;
      return ok;
    });
    return pushSyncPromise;
  }
  function pushScheduleSync() {
    if (!pushSub || pushDisablePromise) return;
    pushGeneration += 1;
    pushSyncStatus = "pending";
    clearSyncStamp();
    pushEmit();
    clearTimeout(pushTimer);
    pushTimer = setTimeout(function () { pushSync(); }, 1200);
  }
  function pushEnable() {
    if (!pushSupported()) return Promise.resolve({ ok: false, reason: "unsupported" });
    if (Notification.permission === "denied") return Promise.resolve({ ok: false, reason: "denied" });
    if (pushDisablePromise) return Promise.resolve({ ok: false, reason: "busy" });
    if (pushEnablePromise) return pushEnablePromise;
    if (!sb()) return Promise.resolve({ ok: false, reason: "backend" });
    // 클릭 이벤트 직후 권한 요청(사용자 활성화가 필요한 브라우저 대응).
    var permission;
    try {
      permission = Notification.permission === "granted"
        ? Promise.resolve("granted") : Notification.requestPermission();
    } catch (e) { permission = Promise.reject(e); }
    pushEnablePromise = Promise.resolve(permission).then(function (perm) {
      if (perm !== "granted") return { ok: false, reason: "permission" };
      return navigator.serviceWorker.register(SW_URL, { scope: "/rankingking/" })
        .then(function (reg) {
          pushReg = reg;
          return reg.pushManager.getSubscription().then(function (sub) {
            if (sub) return sub;
            return reg.pushManager.subscribe({
              userVisibleOnly: true,
              applicationServerKey: b64uToBytes(VAPID_PUBLIC_KEY)
            });
          });
        }).then(function (sub) {
          setPushSub(sub);
          pushReadStatus = "ok";
          pushCleanup = null;
          return pushSync().then(function (ok) {
            return { ok: !!ok, reason: ok ? "" : "save" };
          });
        });
    }).catch(function (e) {
      return { ok: false, reason: String((e && e.name) || e || "error") };
    }).then(function (r) {
      pushEnablePromise = null;
      pushEmit();
      return r;
    });
    pushEmit();
    return pushEnablePromise;
  }
  function pushDisable() {
    if (!pushSupported()) return Promise.resolve(false);
    if (pushDisablePromise) return pushDisablePromise;
    clearTimeout(pushTimer);
    var wait = Promise.all([pushRefreshPromise, pushEnablePromise, pushSyncPromise]);
    pushDisablePromise = wait.then(function () {
      return navigator.serviceWorker.getRegistration(SW_URL);
    }).then(function (reg) {
      pushReg = reg || null;
      return reg ? reg.pushManager.getSubscription() : pushSub;
    }).then(function (s) {
      if (!s) { setPushSub(null); pushReadStatus = "ok"; pushCleanup = null; return true; }
      return Promise.resolve().then(function () { return s.unsubscribe(); })
        .catch(function () { return false; })
        .then(function (removed) {
          if (removed) return true;
          return pushReg ? pushReg.pushManager.getSubscription().then(function (remaining) {
            return !remaining;
          }) : false;
        }).then(function (removed) {
          if (!removed) return false;
          setPushSub(null);
          pushReadStatus = "ok";
          // 브라우저 해지 성공과 서버 삭제 성공은 별개다.
          var client = sb();
          return Promise.resolve().then(function () {
            return client ? client.rpc("push_delete", { p_endpoint: s.endpoint }) : null;
          }).then(function (res) { pushCleanup = !!(res && !res.error); }, function () {
            pushCleanup = false;
          }).then(function () { return true; });
        });
    }).catch(function () {
      pushReadStatus = "error";
      return false;
    }).then(function (ok) {
      if (!ok && pushSub && pushSyncStatus === "pending") pushSyncStatus = "error";
      pushDisablePromise = null;
      pushEmit();
      return ok;
    });
    return pushDisablePromise;
  }

  /* ── 시작 ───────────────────────────────── */
  function init() {
    if (auth()) {
      auth().onChange(function () { refresh(); });
      refresh();
    }
    /* 인증 SDK가 로드되지 않았어도 브라우저 구독 조회와 오류 표시는 유지한다. */
    pushRefresh();
    kwSubs.push(pushScheduleSync);
    if (document.addEventListener) {
      document.addEventListener("visibilitychange", function () {
        if (!document.hidden) pushRefresh();
      });
    }
  }

  window.RKFav = {
    list: list, has: has, toggle: toggle, meta: meta,
    signedIn: function () { return signedIn; },
    refresh: refresh,
    onChange: function (cb) { if (typeof cb === "function") subs.push(cb); }
  };
  window.RKCommunity = { hot: hot };
  window.RKPush = {
    supported: pushSupported,
    state: pushState,
    detail: pushDetail,
    current: function () { return pushSub; },
    refresh: pushRefresh,
    enable: pushEnable,
    disable: pushDisable,
    sync: pushSync,
    onChange: function (cb) { if (typeof cb === "function") pushSubs.push(cb); }
  };
  window.RKWatch = {
    targets: targets,
    targetOf: targetOf,
    setTarget: setTarget,
    removeTarget: removeTarget,
    keywords: keywords,
    addKeyword: addKeyword,
    removeKeyword: removeKeyword,
    onChange: function (cb) { if (typeof cb === "function") kwSubs.push(cb); }
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
