/* 증거함 — 기기 내 저장소 (IndexedDB, 이미지 포함 / 실패 시 localStorage 대체) */
window.EBS = (function () {
  "use strict";

  var DB_NAME = "evidencebox";
  var DB_VER = 1;
  var dbPromise = null;
  var fallback = false;

  function openDB() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise(function (resolve, reject) {
      if (!window.indexedDB) { reject(new Error("IndexedDB unavailable")); return; }
      var req;
      try { req = indexedDB.open(DB_NAME, DB_VER); } catch (e) { reject(e); return; }
      req.onupgradeneeded = function (ev) {
        var db = ev.target.result;
        if (!db.objectStoreNames.contains("cases")) db.createObjectStore("cases", { keyPath: "id" });
        if (!db.objectStoreNames.contains("images")) {
          var store = db.createObjectStore("images", { keyPath: "id" });
          store.createIndex("caseId", "caseId", { unique: false });
        }
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error || new Error("IndexedDB open failed")); };
      req.onblocked = function () { reject(new Error("IndexedDB blocked")); };
    });
    return dbPromise;
  }

  function tx(storeName, mode) {
    return openDB().then(function (db) {
      return db.transaction(storeName, mode).objectStore(storeName);
    });
  }

  function reqToPromise(request) {
    return new Promise(function (resolve, reject) {
      request.onsuccess = function () { resolve(request.result); };
      request.onerror = function () { reject(request.error); };
    });
  }

  /* localStorage 대체 (이미지 저장 불가) */
  var LS_KEY = "evidencebox.cases.v1";
  function lsGetAll() {
    try { return JSON.parse(localStorage.getItem(LS_KEY) || "[]"); } catch (e) { return []; }
  }
  function lsPut(obj) {
    var all = lsGetAll();
    var idx = -1;
    for (var i = 0; i < all.length; i++) if (all[i].id === obj.id) idx = i;
    if (idx >= 0) all[idx] = obj; else all.push(obj);
    localStorage.setItem(LS_KEY, JSON.stringify(all));
  }
  function lsDelete(id) {
    localStorage.setItem(LS_KEY, JSON.stringify(lsGetAll().filter(function (c) { return c.id !== id; })));
  }

  var api = {
    isFallback: function () { return fallback; },

    init: function () {
      return openDB().then(function () { fallback = false; return true; })
        .catch(function () { fallback = true; return false; });
    },

    getAllCases: function () {
      if (fallback) return Promise.resolve(lsGetAll());
      return tx("cases", "readonly").then(function (s) { return reqToPromise(s.getAll()); })
        .catch(function () { fallback = true; return lsGetAll(); });
    },

    putCase: function (obj) {
      var clean = JSON.parse(JSON.stringify(obj));
      if (fallback) { lsPut(clean); return Promise.resolve(clean); }
      return tx("cases", "readwrite").then(function (s) { return reqToPromise(s.put(clean)); })
        .then(function () { return clean; })
        .catch(function () { fallback = true; lsPut(clean); return clean; });
    },

    // 기록과 첨부 변경은 모두 성공하거나 모두 취소한다.
    commitEvent: async function (obj, added, removed) {
      var clean = JSON.parse(JSON.stringify(obj));
      if (fallback) {
        if (added.length || removed.length || clean.events.some(function (e) { return (e.images || []).length; })) {
          throw new Error("이 브라우저에서는 사진 기록을 저장할 수 없습니다.");
        }
        lsPut(clean);
        return clean;
      }
      var db = await openDB();
      return new Promise(function (resolve, reject) {
        var t = db.transaction(["cases", "images"], "readwrite");
        t.oncomplete = function () { resolve(clean); };
        t.onabort = function () { reject(t.error || new Error("기록 저장이 취소되었습니다.")); };
        try {
          var images = t.objectStore("images");
          added.forEach(function (rec) { images.add(rec); });
          // 다른 기록에서도 참조하는 사진은 유지한다.
          var referenced = new Set(clean.events.flatMap(function (e) { return e.images || []; }));
          removed.forEach(function (id) { if (!referenced.has(id)) images.delete(id); });
          t.objectStore("cases").put(clean);
        } catch (e) {
          t.abort();
          reject(e);
        }
      });
    },

    deleteCase: function (id) {
      if (fallback) { lsDelete(id); return Promise.resolve(); }
      return tx("cases", "readwrite").then(function (s) { return reqToPromise(s.delete(id)); })
        .catch(function () { lsDelete(id); });
    },

    putImage: function (rec) {
      if (fallback) return Promise.reject(new Error("사진 저장을 지원하지 않는 브라우저입니다."));
      return tx("images", "readwrite").then(function (s) { return reqToPromise(s.put(rec)); })
        .then(function () { return rec; });
    },

    getImages: function (caseId, strict) {
      if (fallback) return Promise.resolve([]);
      return tx("images", "readonly").then(function (s) {
        return reqToPromise(s.index("caseId").getAll(caseId));
      }).catch(function (err) { if (strict) throw err; return []; });
    },

    deleteImage: function (id) {
      if (fallback) return Promise.resolve();
      return tx("images", "readwrite").then(function (s) { return reqToPromise(s.delete(id)); })
        .catch(function () {});
    },

    deleteImagesOfCase: function (caseId) {
      if (fallback) return Promise.resolve();
      return tx("images", "readonly").then(function (s) {
        return reqToPromise(s.index("caseId").getAllKeys(caseId));
      }).then(function (keys) {
        if (!keys.length) return;
        return tx("images", "readwrite").then(function (s) {
          return Promise.all(keys.map(function (k) { return reqToPromise(s.delete(k)); }));
        });
      }).catch(function () {});
    },

    clearAll: function () {
      try { localStorage.removeItem(LS_KEY); } catch (e) {}
      if (fallback) return Promise.resolve();
      return Promise.all(["cases", "images"].map(function (name) {
        return tx(name, "readwrite").then(function (s) { return reqToPromise(s.clear()); });
      })).catch(function () {});
    },

    estimate: function () {
      if (navigator.storage && navigator.storage.estimate) return navigator.storage.estimate();
      return Promise.resolve(null);
    }
  };

  return api;
})();
