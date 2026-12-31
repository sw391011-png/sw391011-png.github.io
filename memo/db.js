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
      if (!json || json.app !== 'voicenote' || json.version !== 1 || !Array.isArray(json.notes)) {
        throw new Error('지원하는 보이스노트 v1 백업 파일이 아닙니다.');
      }
      // 모든 노트/오디오를 먼저 검증한다. 잘못된 뒤쪽 항목 때문에 앞쪽만 저장되지 않는다.
      const notes = json.notes.map(validateBackupNote);
      if (!notes.length) return { added: 0, updated: 0, total: 0 };
      const db = await open();
      return new Promise((resolve, reject) => {
        const t = db.transaction('notes', 'readwrite');
        const store = t.objectStore('notes');
        let added = 0, updated = 0, failure;
        t.oncomplete = () => resolve({ added, updated, total: added + updated });
        t.onabort = () => reject(failure || t.error || new Error('복원이 취소되었습니다.'));
        const req = store.getAllKeys();
        req.onsuccess = () => {
          try {
            const used = new Set(req.result);
            for (const note of notes) {
              if (used.has(note.id)) {
                const original = note.id;
                let suffix = 1;
                while (used.has(original + '-copy-' + suffix)) suffix++;
                note.id = original + '-copy-' + suffix;
                note.title = (note.title || '복원한 노트') + ' (복원)';
                updated++;
              } else {
                added++;
              }
              used.add(note.id);
              // add는 예상하지 못한 충돌에서도 기존 노트를 덮어쓰지 않는다.
              store.add(note);
            }
          } catch (err) {
            failure = err;
            t.abort();
          }
        };
      });
    },
  };

  function validateBackupNote(raw, index) {
    const invalid = () => { throw new Error((index + 1) + '번째 노트의 형식이 잘못되었습니다. 기존 노트는 변경하지 않았습니다.'); };
    const object = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
    const string = (v) => typeof v === 'string';
    const strings = (v) => Array.isArray(v) && v.every(string);
    if (!object(raw) || !string(raw.id) || !raw.id.trim()) invalid();
    for (const k of ['title', 'transcript', 'mime']) {
      if (raw[k] != null && !string(raw[k])) invalid();
    }
    for (const k of ['createdAt', 'savedAt', 'durationMs']) {
      if (raw[k] != null && (!Number.isFinite(raw[k]) || raw[k] < 0)) invalid();
    }
    if (raw.tags != null && !strings(raw.tags)) invalid();
    for (const k of ['lines', 'points', 'todos', 'decisions', 'pickedSentences', 'extra']) {
      if (raw[k] != null && (!Array.isArray(raw[k]) || !raw[k].every((x) =>
        object(x) && string(x.text) &&
        (x.at == null || (Number.isFinite(x.at) && x.at >= 0)) &&
        ['kind', 'due', 'owner'].every((key) => x[key] == null || string(x[key]))))) invalid();
    }
    if (raw.summary != null && (!object(raw.summary) ||
      (raw.summary.headline != null && !string(raw.summary.headline)) ||
      (raw.summary.facts != null && (!object(raw.summary.facts) ||
        Object.values(raw.summary.facts).some((v) => !strings(v)))))) invalid();
    if (raw.sel != null && !object(raw.sel)) invalid();
    const note = { ...raw };
    note.summary = Object.assign({ headline: '', facts: {} }, raw.summary || {});
    note.summary.facts = note.summary.facts || {};
    note.audio = null;
    if (raw.audio != null) {
      if (!object(raw.audio) || !string(raw.audio.data) ||
        (raw.audio.mime != null && !string(raw.audio.mime)) ||
        raw.audio.data.length % 4 !== 0 || !/^[A-Za-z0-9+/]*={0,2}$/.test(raw.audio.data)) invalid();
      try { note.audio = base64ToBlob(raw.audio.data, raw.audio.mime || 'audio/webm'); }
      catch (_) { invalid(); }
    }
    return note;
  }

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
