/* Canonical 90-day history with first daily representative + subsequent attempts.
   No network; never overwrite an unrecognized local history. */
(function (root) {
  'use strict';
  var HISTORY_KEY = 'brain_history', BACKUP_KEY = 'brain_history_backup',
      LEGACY_KEY = 'brain_state_v1', SCHEMA_VERSION = 1, MAX_RUNS = 400,
      MAX_BYTES = 5 * 1024 * 1024 - 64 * 1024;
  var own = function (o, k) { return o != null && Object.prototype.hasOwnProperty.call(o, k); };
  var object = function (o) { return o && Object.prototype.toString.call(o) === '[object Object]'; };
  var DAY = /^\d{4}-\d{2}-\d{2}$/;
  function parseDay(key) {
    if (typeof key !== 'string' || !DAY.test(key)) return null;
    var parts = key.split('-').map(Number);
    if (parts[0] < 1000 || parts[0] > 9999) return null;
    var d = new Date(parts[0], parts[1] - 1, parts[2], 0, 0, 0, 0);
    return d.getFullYear() === parts[0] && d.getMonth() === parts[1] - 1 && d.getDate() === parts[2] ? d : null;
  }
  function timestamp(v) {
    if (v == null || v === '') return null;
    if (v instanceof Date) v = v.getTime();
    else if (typeof v === 'string' && /^\d{10,13}$/.test(v)) v = Number(v);
    else if (typeof v === 'string') v = DAY.test(v) ? (parseDay(v) || new Date(NaN)).getTime() : Date.parse(v);
    if (typeof v !== 'number' || !Number.isFinite(v)) return null;
    if (Math.abs(v) >= 1e9 && Math.abs(v) < 1e11) v *= 1000;
    return Number.isFinite(new Date(v).getTime()) ? Math.trunc(v) : null;
  }
  function dateKey(v) {
    if (typeof v === 'string' && DAY.test(v)) return parseDay(v) ? v : null;
    var ts = timestamp(v);
    if (ts === null) return null;
    var d = new Date(ts), p = function (n) { return String(n).padStart(2, '0'); };
    var year = d.getFullYear();
    return year >= 1000 && year <= 9999 ? year + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) : null;
  }
  function shiftKey(key, amount) {
    var day = parseDay(key);
    if (!day) return null;
    day.setDate(day.getDate() + amount); return dateKey(day);
  }
  function gradeOf(score) {
    return score >= 90 ? 'full' : score >= 75 ? 'clear' : score >= 55 ? 'normal' : score >= 35 ? 'cloudy' : 'drain';
  }
  function normalizeTag(v) {
    if (typeof v !== 'string') return '';
    return Array.from(v.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')).slice(0, 20).join('');
  }
  function inferTimeSlot(value) {
    var ts = timestamp(value); if (ts === null) return null;
    var h = new Date(ts).getHours();
    return h >= 5 && h <= 11 ? 'morning' : h >= 12 && h <= 17 ? 'afternoon' : h >= 18 && h <= 21 ? 'evening' : 'night';
  }
  var SLOTS = ['morning', 'afternoon', 'evening', 'night'];
  var ALIAS = {
    reaction: ['reaction','reactionTime','reactionScore','r','rt'],
    memory: ['memory','workingMemory','memoryScore','wm','w'],
    focus: ['focus','concentration','stroop','focusScore','s','st'],
    time: ['time','timeSense','timePerception','tsScore','t'],
    pattern: ['pattern','patternMemory','patternScore','cp','p'],
    go: ['go','goNoGo','gng'],
    nb: ['nb','nback','twoBack']
  };
  var FLAT = { reaction:'r', memory:'w', focus:'s', time:'t', pattern:'p', go:'go', nb:'nb' };
  var RAW_NUM = ['ver','rt','d4','d5','acc','srt','correct','total','st','ac','tdev','c4','c5','shaky','spread'];
  function scoreNum(v) { return typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 100 ? v : null; }
  function metricValue(old, k) {
    var aliases = ALIAS[k], nested = object(old.metrics) ? old.metrics : {};
    for (var i = 0; i < aliases.length; i++) {
      if (own(nested, aliases[i])) {
        var n = scoreNum(nested[aliases[i]]);
        if (n !== null) return n;
      }
    }
    if (own(old, FLAT[k])) return scoreNum(old[FLAT[k]]);
    // Legacy flat rt is elapsed milliseconds, not a score. Do not invent a score from it
    // when this is the real brain_state_v1 format (flat raw timing/details).
    if (k === 'reaction' && own(old, 'rt') && (own(old, 'ver') || own(old, 'd4') || own(old, 'srt'))) return null;
    for (var j = 0; j < aliases.length; j++) {
      var a = aliases[j];
      if (a === 'st' && k === 'focus') continue; // old brain_state_v1 stability
      if (own(old, a) && scoreNum(old[a]) !== null) return scoreNum(old[a]);
    }
    return null;
  }
  function convertRecord(old, keyHint) {
    if (!object(old) || scoreNum(old.score) === null) return null;
    var explicit = own(old, 'ts') ? old.ts : old.timestamp;
    var ts = timestamp(explicit), day = dateKey(old.date) || dateKey(keyHint);
    var unknown = !!old.timeUnknown || ts === null || (typeof explicit === 'string' && DAY.test(explicit));
    if (ts === null) {
      if (!day) return null;
      ts = parseDay(day).getTime(); // synthetic sort anchor only; timeUnknown makes display explicit.
    }
    day = day || dateKey(ts);
    if (!day) return null;
    var metrics = {};
    Object.keys(ALIAS).forEach(function (k) {
      var n = metricValue(old, k);
      // omit unmeasured values rather than introducing zeros.
      if (n !== null) metrics[k] = n;
    });
    var tags = [], seen = new Set();
    (Array.isArray(old.tags) ? old.tags : []).forEach(function (tag) {
      tag = normalizeTag(tag);
      if (tag && !seen.has(tag) && tags.length < 50) { seen.add(tag); tags.push(tag); }
    });
    var mode = old.mode === 'full' || (old.mode == null && own(metrics,'time') && own(metrics,'pattern')) ? 'full' : 'quick';
    var dev = old.device != null ? old.device : old.dev;
    var device = dev === 'm' || dev === 'mobile' ? 'mobile' : dev === 'd' || dev === 'desktop' ? 'desktop' : 'unknown';
    var details = object(old.legacy) ? old.legacy : old, legacy = {};
    RAW_NUM.forEach(function (k) {
      if (own(details, k)) {
        var v = details[k];
        if (v === null || (typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= 1e9)) legacy[k] = v;
      }
    });
    if (details.q === 'ok' || details.q === 'warn') legacy.q = details.q;
    var extras = Array.isArray(old.extras) ? old.extras : Array.isArray(details.extras) ? details.extras : [];
    legacy.extras = ['go','nb'].filter(function (x) { return extras.indexOf(x) >= 0 || own(metrics, x); });
    var slot = SLOTS.indexOf(old.timeSlot) >= 0 ? old.timeSlot : unknown ? null : inferTimeSlot(ts);
    var challenge = typeof old.challengeId === 'string' ? old.challengeId.slice(0, 100).replace(/[^A-Za-z0-9_.:-]/g,'') : '';
    return {
      ts: ts, date: day, score: old.score, grade: gradeOf(old.score), mode: mode,
      metrics: metrics, tags: tags, timeSlot: slot, challengeId: challenge || null,
      device: device, timeUnknown: unknown, legacy: legacy
    };
  }
  function flattenRecords(records) {
    var out = [];
    if (Array.isArray(records)) {
      records.forEach(function (r) {
        if (!object(r)) return;
        var first = convertRecord(r, r.date);
        if (first) out.push(first);
        if (Array.isArray(r.attempts)) r.attempts.forEach(function (x) {
          var one = convertRecord(x, first ? first.date : r.date); if (one) out.push(one);
        });
      });
    } else if (object(records)) {
      Object.keys(records).filter(function (k) { return parseDay(k); }).forEach(function (key) {
        var r = records[key]; if (!object(r)) return;
        var first = convertRecord(r, key); if (first) out.push(first);
        if (Array.isArray(r.attempts)) r.attempts.forEach(function (x) {
          var one = convertRecord(x, key); if (one) out.push(one);
        });
      });
    }
    return out;
  }
  function shapeOf(data) {
    if (Array.isArray(data)) return 'array';
    if (!object(data)) return null;
    if (data.version === SCHEMA_VERSION && object(data.records)) return 'v1';
    if (Array.isArray(data.history)) return 'history';
    if (Array.isArray(data.runs)) return 'runs'; // actual deployed app
    if (Object.keys(data).length > 0 && Object.keys(data).every(function (k) { return !!parseDay(k); })) return 'date-map';
    if (Object.keys(data).length === 0) return 'date-map';
    return null;
  }
  function extract(data) {
    var shape = shapeOf(data);
    if (!shape) return null;
    return flattenRecords(shape === 'v1' ? data.records : shape === 'history' ? data.history : shape === 'runs' ? data.runs : data);
  }
  function uniqueDays(records, todayKey) {
    var runs = flattenRecords(records);
    return Array.from(new Set(runs.map(function (r) { return r.date; }).filter(function (key) { return !todayKey || key <= todayKey; }))).sort();
  }
  function computeStreakCurrent(records, todayKey) {
    todayKey = dateKey(todayKey == null ? Date.now() : todayKey);
    if (!todayKey) return 0;
    var set = new Set(uniqueDays(records, todayKey)), key = todayKey, n = 0;
    if (!set.has(key)) key = shiftKey(key, -1);
    while (set.has(key)) { n++; key = shiftKey(key, -1); }
    return n;
  }
  function computeStreakBest(records) {
    var dates = uniqueDays(records), best = 0, n = 0, previous = null;
    dates.forEach(function (key) {
      n = previous && shiftKey(previous, 1) === key ? n + 1 : 1;
      if (n > best) best = n;
      previous = key;
    });
    return best;
  }
  function refreshMeta(history, now) {
    var records = history.records || {}, keys = Object.keys(records).sort(), runs = flattenRecords(records);
    history.meta = {
      firstRecord: keys.length ? keys[0] : null,
      lastRecord: keys.length ? keys[keys.length - 1] : null,
      totalCount: keys.length,
      totalRuns: runs.length,
      streakCurrent: computeStreakCurrent(records, dateKey(now == null ? Date.now() : now)),
      streakBest: computeStreakBest(records)
    };
    return history;
  }
  function emptyHistory(now) { return refreshMeta({ version: SCHEMA_VERSION, records: {} }, now); }
  function buildHistory(runs, now) {
    var today = dateKey(now == null ? Date.now() : now), first = shiftKey(today, -89);
    var seen = new Map();
    (runs || []).forEach(function (r) {
      var one = convertRecord(r, r && r.date);
      if (one && one.date >= first && one.date <= today) {
        // Legacy imports used timestamps as their identity. Date is part of the key
        // for imported date-only records and travel/timezone history.
        seen.set(one.date + ':' + one.ts, one);
      }
    });
    var items = Array.from(seen.values()).sort(function (a,b) { return a.ts - b.ts; });
    // Keep a representative for each day even if 400+ retests. Retain latest
    // remaining attempts to match old cap without losing the first daily score.
    var reps = new Map();
    items.forEach(function (r) { if (!reps.has(r.date)) reps.set(r.date, r); });
    var rest = items.filter(function (r) { return reps.get(r.date) !== r; }).slice(-Math.max(1, MAX_RUNS - reps.size));
    var records = {};
    Array.from(reps.keys()).sort().forEach(function (key) { records[key] = reps.get(key); });
    rest.forEach(function (r) { (records[r.date].attempts || (records[r.date].attempts = [])).push(r); });
    return refreshMeta({ version: SCHEMA_VERSION, records: records }, now);
  }
  function parse(raw) {
    if (raw === null) return { raw: null, value: null, runs: [], shape: 'missing' };
    try {
      var value = JSON.parse(raw), shape = shapeOf(value), runs = extract(value);
      return { raw: raw, value: value, shape: shape, runs: runs };
    } catch (err) { return { raw: raw, value: null, shape: null, runs: null }; }
  }
  function budget(replacements) {
    var s = root.localStorage, total = 0, seen = new Set();
    for (var i = 0; i < s.length; i++) {
      var key = s.key(i); if (key == null || seen.has(key)) continue;
      seen.add(key);
      var value = own(replacements, key) ? replacements[key] : s.getItem(key);
      if (value != null) total += 2 * (key.length + value.length);
      if (total > MAX_BYTES) return false;
    }
    Object.keys(replacements).forEach(function (key) { if (!seen.has(key) && replacements[key] != null) total += 2 * (key.length + replacements[key].length); });
    return total <= MAX_BYTES;
  }
  function write(key, value) {
    if (value === null) root.localStorage.removeItem(key);
    else root.localStorage.setItem(key, value);
  }
  function restore(snapshot) {
    var ok = true;
    Object.keys(snapshot).forEach(function (key) {
      try { if (root.localStorage.getItem(key) !== snapshot[key]) write(key, snapshot[key]); } catch (_) { ok = false; }
    });
    return ok;
  }
  function migrate(opts) {
    var now = opts && opts.now != null ? opts.now : Date.now();
    var raw, legacyRaw, oldBackup;
    try {
      raw = root.localStorage.getItem(HISTORY_KEY);
      legacyRaw = root.localStorage.getItem(LEGACY_KEY);
      oldBackup = root.localStorage.getItem(BACKUP_KEY);
    } catch (err) { return { ok: false, history: emptyHistory(now), error: 'storage' }; }
    var main = parse(raw), legacy = parse(legacyRaw);
    if (main.shape === 'v1') {
      // Once migrated, canonical source is authoritative. A leftover old source
      // may be stale; never merge it again and resurrect deleted records.
      var valid = Object.keys(main.value.records).every(function (key) {
        var r = main.value.records[key];
        return !!parseDay(key) && !!convertRecord(r, key) &&
          (!own(r, 'attempts') || (Array.isArray(r.attempts) && r.attempts.every(function (attempt) { return !!convertRecord(attempt, key); })));
      });
      // Do not silently truncate a damaged canonical document on a normal read.
      // Recover valid records for display, but leave the original bytes intact.
      if (!valid) return { ok: false, migrated: false, history: buildHistory(main.runs, now), error: 'shape' };
      return { ok: true, migrated: false, history: buildHistory(main.runs, now) };
    }
    var validRuns = (legacy.runs || []).concat(main.runs || []);
    var converted = buildHistory(validRuns, now);
    if (raw === null && legacyRaw === null) return { ok: true, migrated: false, history: converted };
    if (main.shape == null || legacy.shape == null) {
      // Unknown raw formats cannot safely be replaced. Continue displaying
      // recoverable valid records, but leave original keys intact.
      return { ok: false, migrated: false, history: converted, error: 'shape' };
    }
    var historyText = JSON.stringify(converted);
    var backupText = JSON.stringify({ version: 1, savedAt: now, history: raw, legacy: legacyRaw });
    var snap = {}; snap[HISTORY_KEY] = raw; snap[BACKUP_KEY] = oldBackup; snap[LEGACY_KEY] = legacyRaw;
    try {
      var replacements = {}; replacements[BACKUP_KEY] = backupText; replacements[HISTORY_KEY] = historyText;
      // At peak all old data still exists; fail closed on a near-full origin.
      if (!budget(replacements)) throw new Error('quota');
      write(BACKUP_KEY, backupText);
      if (root.localStorage.getItem(BACKUP_KEY) !== backupText) throw new Error('backup');
      write(HISTORY_KEY, historyText);
      if (root.localStorage.getItem(HISTORY_KEY) !== historyText) throw new Error('write');
      if (legacyRaw !== null) write(LEGACY_KEY, null);
      if (root.console && root.console.info) root.console.info('[brain-migrate] 마이그레이션 완료: ' + converted.meta.totalCount + '건');
      return { ok: true, migrated: true, history: converted };
    } catch (err) {
      restore(snap);
      return { ok: false, migrated: false, history: converted, error: 'storage' };
    }
  }
  function rollback() {
    var s = root.localStorage, snapshot = {};
    try {
      var raw = s.getItem(BACKUP_KEY);
      if (!raw) return false;
      var backup = JSON.parse(raw);
      if (!object(backup) || backup.version !== 1 ||
          !(backup.history === null || typeof backup.history === 'string') ||
          !(backup.legacy === null || typeof backup.legacy === 'string')) return false;
      snapshot[HISTORY_KEY] = s.getItem(HISTORY_KEY); snapshot[LEGACY_KEY] = s.getItem(LEGACY_KEY);
      var replacement = {}; replacement[HISTORY_KEY] = backup.history; replacement[LEGACY_KEY] = backup.legacy;
      if (!budget(replacement)) return false;
      write(HISTORY_KEY, backup.history); write(LEGACY_KEY, backup.legacy);
      return true;
    } catch (err) { restore(snapshot); return false; }
  }
  function clearBackup() { try { write(BACKUP_KEY, null); return true; } catch (_) { return false; } }
  function autoMigrate() { return migrate(); }
  root.BrainMigrate = {
    migrate:migrate, rollback:rollback, clearBackup:clearBackup, autoMigrate:autoMigrate,
    dateKey:dateKey, shiftKey:shiftKey, gradeOf:gradeOf, normalizeTag:normalizeTag, inferTimeSlot:inferTimeSlot,
    computeStreakCurrent:computeStreakCurrent, computeStreakBest:computeStreakBest, refreshMeta:refreshMeta,
    convertRecord:convertRecord, extract:extract, flattenRecords:flattenRecords, buildHistory:buildHistory, emptyHistory:emptyHistory,
    checkBudget:budget, restoreRaw:restore, HISTORY_KEY:HISTORY_KEY, BACKUP_KEY:BACKUP_KEY, LEGACY_KEY:LEGACY_KEY,
    SCHEMA_VERSION:SCHEMA_VERSION, MAX_BYTES:MAX_BYTES
  };
  if (root.document) {
    if (root.document.readyState === 'loading') root.document.addEventListener('DOMContentLoaded', autoMigrate, { once:true });
    else autoMigrate();
  }
})(typeof window !== 'undefined' ? window : globalThis);
