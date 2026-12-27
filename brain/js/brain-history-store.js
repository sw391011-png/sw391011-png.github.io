(function (root) {
  'use strict';
  var M = root.BrainMigrate, HISTORY_KEY = M.HISTORY_KEY;
  function emptyHistory() { return M.emptyHistory(); }
  function read() { return M.migrate(); }
  function loadHistory() {
    var loaded = read(), h = loaded.history;
    // Rolling retention also happens on read in a new session, not only when
    // another measurement is made. Never rewrite if migration couldn't persist.
    if (loaded.ok) {
      try {
        var main = root.localStorage.getItem(HISTORY_KEY);
        if (main !== null) {
          var raw = JSON.parse(main);
          if (raw && raw.version === M.SCHEMA_VERSION && main !== JSON.stringify(h)) persist(h);
        }
      } catch (_) {}
    }
    return h;
  }
  function persist(history) {
    try {
      var text = JSON.stringify(history), old = root.localStorage.getItem(HISTORY_KEY);
      var changes = {}; changes[HISTORY_KEY] = text;
      if (!M.checkBudget(changes)) return false;
      if (old === text) return true;
      try {
        root.localStorage.setItem(HISTORY_KEY, text);
        if (root.localStorage.getItem(HISTORY_KEY) !== text) throw new Error('verify');
      } catch (error) {
        var snapshot = {}; snapshot[HISTORY_KEY] = old; M.restoreRaw(snapshot); return false;
      }
      return true;
    } catch (_) { return false; }
  }
  function saveHistory(history) {
    var current = read();
    if (!current.ok || !history || history.version !== M.SCHEMA_VERSION || !history.records || typeof history.records !== 'object' || Array.isArray(history.records)) return false;
    var runs = M.extract(history);
    var ok = runs !== null && persist(M.buildHistory(runs));
    if (ok) emit();
    return ok;
  }
  function emit() {
    if (root.document && typeof root.CustomEvent === 'function') root.document.dispatchEvent(new root.CustomEvent('brain:history-changed'));
  }
  function getRuns(history) {
    return M.flattenRecords((history || loadHistory()).records).sort(function (a,b) { return a.ts - b.ts; });
  }
  function upsertToday(record) {
    var one = M.convertRecord(record);
    if (!one || one.date !== M.dateKey(Date.now())) return false;
    var current = read();
    if (!current.ok) return false;
    var ok = persist(M.buildHistory(getRuns(current.history).concat(one)));
    if (ok) emit();
    return ok;
  }
  function getByDate(ts) {
    var key = M.dateKey(ts);
    return key ? loadHistory().records[key] || null : null;
  }
  function getRecent(days) {
    days = days == null ? 7 : Math.max(0, Math.min(90, Math.floor(Number(days) || 0)));
    if (!days) return [];
    var today = M.dateKey(Date.now()), first = M.shiftKey(today, 1-days), records = loadHistory().records;
    return Object.keys(records).sort().filter(function (key) { return key >= first && key <= today; }).map(function (key) { return records[key]; });
  }
  function prepareImport(raw) {
    var runs = M.extract(raw);
    return runs ? M.buildHistory(runs) : null;
  }
  function importHistory(raw) {
    var parsed = prepareImport(raw), current = read();
    if (!current.ok || !parsed || !parsed.meta.totalRuns) return false;
    var ok = persist(M.buildHistory(getRuns(current.history).concat(getRuns(parsed))));
    if (ok) emit();
    return ok;
  }
  function removeRecords(predicate) {
    var current = read();
    if (!current.ok && predicate) return false;
    var s = root.localStorage, snapshot = {};
    try {
      [HISTORY_KEY, M.LEGACY_KEY, M.BACKUP_KEY].forEach(function (key) { snapshot[key] = s.getItem(key); });
      var next = predicate ? M.buildHistory(getRuns(current.history).filter(predicate)) : emptyHistory();
      // Delete raw backups as well: intentional deletion must not be reversible
      // via a hidden migration backup. Restore all originals if any operation fails.
      s.removeItem(M.BACKUP_KEY); s.removeItem(M.LEGACY_KEY);
      if (!persist(next)) throw new Error('write');
      if (s.getItem(M.BACKUP_KEY) !== null || s.getItem(M.LEGACY_KEY) !== null) throw new Error('delete');
      emit(); return true;
    } catch (_) { M.restoreRaw(snapshot); return false; }
  }
  function removeToday() { var key = M.dateKey(Date.now()); return removeRecords(function (r) { return r.date !== key; }); }
  function clearAll() { return removeRecords(null); }
  function toLegacy(record) {
    var result = Object.assign({}, record.legacy || {});
    var map = { reaction:'r',memory:'w',focus:'s',time:'t',pattern:'p',go:'go',nb:'nb' };
    Object.keys(map).forEach(function (key) {
      result[map[key]] = Object.prototype.hasOwnProperty.call(record.metrics, key) ? record.metrics[key] : null;
    });
    result.ts = record.ts; result.date = record.date; result.score = record.score;
    result.grade = record.grade; result.mode = record.mode; result.tags = record.tags.slice();
    result.dev = record.device === 'mobile' ? 'm' : record.device === 'desktop' ? 'd' : '';
    result.extras = (result.extras || []).slice(); result.timeSlot = record.timeSlot;
    result.timeUnknown = record.timeUnknown; result.challengeId = record.challengeId;
    return result;
  }
  root.BrainStore = { loadHistory:loadHistory, saveHistory:saveHistory, upsertToday:upsertToday,
    removeToday:removeToday, getByDate:getByDate, getRecent:getRecent, emptyHistory:emptyHistory, HISTORY_KEY:HISTORY_KEY,
    getRuns:getRuns, toLegacy:toLegacy, prepareImport:prepareImport, importHistory:importHistory, clearAll:clearAll };
})(typeof window !== 'undefined' ? window : globalThis);
