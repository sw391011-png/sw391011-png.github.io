/* 보이스노트 — IndexedDB 저장소
 * notes  : 저장한 노트(오디오 Blob 포함)
 * meta   : 초안(draft), 설정 등 작은 값
 */
(function (global) {
  'use strict';

  const DB_NAME = 'voicenote';
  const DB_VERSION = 1;
  let dbPromise = null;

  function open() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      if (!('indexedDB' in global)) {
        reject(new Error('이 브라우저에서는 IndexedDB를 사용할 수 없습니다.'));
        return;
      }
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('notes')) {
          const store = db.createObjectStore('notes', { keyPath: 'id' });
          store.createIndex('createdAt', 'createdAt');
          store.createIndex('title', 'title');
        }
        if (!db.objectStoreNames.contains('meta')) {
          db.createObjectStore('meta', { keyPath: 'k' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('저장소를 열지 못했습니다.'));
      req.onblocked = () => reject(new Error('다른 창에서 저장소를 사용 중입니다. 이 창을 새로고침해 주세요.'));
    });
    return dbPromise;
  }

  function tx(store, mode, fn) {
    return open().then((db) => new Promise((resolve, reject) => {
      const t = db.transaction(store, mode);
      const s = t.objectStore(store);
      let result;
      try { result = fn(s); } catch (e) { reject(e); return; }
      t.oncomplete = () => resolve(result && result.__req ? result.__req.result : result);
      t.onerror = () => reject(t.error || new Error('저장 중 오류가 발생했습니다.'));
      t.onabort = () => reject(t.error || new Error('저장이 취소되었습니다.'));
    }));
  }

  function reqOf(r) { return { __req: r }; }

  const DB = {
    async putNote(note) {
      await tx('notes', 'readwrite', (s) => s.put(note));
      return note;
    },
    async getNote(id) {
      const rec = await tx('notes', 'readonly', (s) => reqOf(s.get(id)));
      return rec || null;
    },
    async allNotes() {
      const list = await tx('notes', 'readonly', (s) => reqOf(s.getAll()));
      return (list || []).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    },
    async deleteNote(id) {
      await tx('notes', 'readwrite', (s) => s.delete(id));
    },
    async clearNotes() {
      await tx('notes', 'readwrite', (s) => s.clear());
    },
    async count() {
      const n = await tx('notes', 'readonly', (s) => reqOf(s.count()));
      return n || 0;
    },

    /* ── 작은 값(초안·설정) ───────────────────────────── */
    async setMeta(key, value) {
      await tx('meta', 'readwrite', (s) => s.put({ k: key, v: value, at: Date.now() }));
    },
    async getMeta(key) {
      const rec = await tx('meta', 'readonly', (s) => reqOf(s.get(key)));
      return rec ? rec.v : null;
    },
    async delMeta(key) {
      await tx('meta', 'readwrite', (s) => s.delete(key));
    },

    /* ── 용량 ─────────────────────────────────────────── */
    async estimate() {
      if (!navigator.storage || !navigator.storage.estimate) return null;
      try {
        const e = await navigator.storage.estimate();
        return { usage: e.usage || 0, quota: e.quota || 0 };
      } catch (_) { return null; }
    },
    async persist() {
      if (navigator.storage && navigator.storage.persist) {
        try { return await navigator.storage.persist(); } catch (_) { return false; }
      }
      return false;
    },

    /* ── 백업/복원 ────────────────────────────────────── */
    async exportJSON(onProgress) {
      const notes = await this.allNotes();
      const out = {
        app: 'voicenote',
        version: 1,
        exportedAt: new Date().toISOString(),
        notes: [],
      };
      let done = 0;
      for (const n of notes) {
        const copy = Object.assign({}, n);
        if (n.audio instanceof Blob) {
          copy.audio = { mime: n.audio.type || n.mime || 'audio/webm', data: await blobToBase64(n.audio) };
        } else {
          copy.audio = null;
        }
        out.notes.push(copy);
        done++;
        if (onProgress) onProgress(done, notes.length);
      }
      return out;
    },
    async importJSON(json) {
      if (!json || json.app !== 'voicenote' || !Array.isArray(json.notes)) {
        throw new Error('보이스노트 백업 파일이 아닙니다.');
      }
      let added = 0, updated = 0;
      for (const raw of json.notes) {
        if (!raw || !raw.id) continue;
        const note = Object.assign({}, raw);
        if (raw.audio && raw.audio.data) {
          const bin = base64ToBlob(raw.audio.data, raw.audio.mime || 'audio/webm');
          note.audio = bin;
        } else {
          note.audio = null;
        }
        const exists = await this.getNote(note.id);
        if (exists) {
          note.id = note.id + '-copy-' + Date.now();
          note.title = (note.title || '복원한 노트') + ' (복원)';
        }
        await this.putNote(note);
        exists ? updated++ : added++;
      }
      return { added, updated, total: json.notes.length };
    },
  };

  function blobToBase64(blob) {
    return new Promise((resolve, reject) => {
      const fr = new FileReader();
      fr.onload = () => resolve(String(fr.result).split(',')[1] || '');
      fr.onerror = () => reject(fr.error || new Error('오디오를 읽지 못했습니다.'));
      fr.readAsDataURL(blob);
    });
  }
  function base64ToBlob(b64, mime) {
    const bin = atob(b64);
    const len = bin.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
    return new Blob([bytes], { type: mime || 'audio/webm' });
  }

  global.VNDB = DB;
})(typeof window !== 'undefined' ? window : globalThis);
