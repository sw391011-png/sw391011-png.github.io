/* Condition analysis of local daily representative records. No network/API calls. */
(function (root) {
  'use strict';
  var TIME_SLOTS = Object.freeze(['morning', 'afternoon', 'evening', 'night']);
  var TIME_ICONS = ['🌅', '☀️', '🌆', '🌙'];
  var MIN_DAYS_ANALYSIS = 5, MIN_DAYS_TAG = 3, MIN_DAYS_PAIR = 2;
  var DAY_MS = 86400000, MAX_DAYS = 90;
  var mounts = new WeakMap();

  function localDateKey(value) {
    var d = value instanceof Date ? value : new Date(value);
    if (!Number.isFinite(d.getTime())) return null;
    return String(d.getFullYear()).padStart(4, '0') + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function dayNumber(key) {
    if (typeof key !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(key)) return null;
    var d = new Date(key + 'T00:00:00Z');
    return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === key ? d.getTime() / DAY_MS : null;
  }
  function timestampMs(rec) {
    var raw = rec.ts == null ? rec.timestamp : rec.ts;
    if (raw == null || raw === '') return null;
    var n = new Date(raw).getTime();
    return Number.isFinite(n) ? n : null;
  }
  function normalizeTag(raw) {
    // Reuse migration's normalization where available; retain Unicode custom tags.
    if (typeof raw !== 'string') return '';
    if (root.BrainMigrate && typeof root.BrainMigrate.normalizeTag === 'function') {
      return root.BrainMigrate.normalizeTag(raw) || '';
    }
    return Array.from(raw.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')).slice(0, 20).join('');
  }
  function timeSlot(rec) {
    if (TIME_SLOTS.indexOf(rec.timeSlot) !== -1) return rec.timeSlot;
    // Legacy date-only records have a synthetic timestamp; don't invent a slot.
    if (rec.timeUnknown === true) return null;
    var ts = timestampMs(rec);
    if (ts == null) return null;
    if (root.BrainMigrate && typeof root.BrainMigrate.inferTimeSlot === 'function') {
      var inferred = root.BrainMigrate.inferTimeSlot(ts);
      if (TIME_SLOTS.indexOf(inferred) !== -1) return inferred;
    }
    var h = new Date(ts).getHours();
    return h >= 5 && h < 12 ? 'morning' : h >= 12 && h < 18 ? 'afternoon' : h >= 18 && h < 22 ? 'evening' : 'night';
  }
  // Deduplicate by local day, earliest valid entry wins (match legacy dayReps),
  // use the canonical record itself, not its optional same-day attempts. Date math
  // uses UTC ordinal day numbers only for calendar differences, avoiding DST gaps.
  function dailyRecords(input, today) {
    var todayKey = typeof today === 'string' && dayNumber(today) !== null ? today : localDateKey(today == null ? Date.now() : today);
    var last = dayNumber(todayKey);
    if (last === null) return [];
    var rs = input && input.records ? input.records : input;
    if (!rs || typeof rs !== 'object') return [];
    var rows = Array.isArray(rs) ? rs.map(function (rec) { return [null, rec]; }) : Object.entries(rs);
    var byDay = new Map();
    rows.forEach(function (entry) {
      var key = entry[0], rec = entry[1];
      if (!rec || typeof rec !== 'object' || typeof rec.score !== 'number' || !Number.isFinite(rec.score) || rec.score < 0 || rec.score > 100) return;
      var ts = timestampMs(rec);
      var date = dayNumber(key) !== null ? key : dayNumber(rec.date) !== null ? rec.date : dayNumber(rec.dateKey) !== null ? rec.dateKey : ts !== null ? localDateKey(ts) : null;
      var day = dayNumber(date);
      if (day === null || day > last || day < last - MAX_DAYS + 1) return;
      var previous = byDay.get(date);
      if (previous && (ts == null || (previous.ts !== null && previous.ts <= ts))) return;
      var tags = Array.isArray(rec.tags) ? Array.from(new Set(rec.tags.map(normalizeTag).filter(Boolean))).slice(0,50) : [];
      tags.sort();
      byDay.set(date, { date: date, ts: ts, score: rec.score, tags: tags, timeSlot: timeSlot(rec), mode: typeof rec.mode === 'string' ? rec.mode : null });
    });
    return Array.from(byDay.values()).sort(function (a, b) { return a.date.localeCompare(b.date); });
  }
  function mean(rows) {
    return rows.length ? rows.reduce(function (sum, row) { return sum + row.score; }, 0) / rows.length : null;
  }
  function computeBaseline(records, today) { return mean(dailyRecords(records, today)); }
  function tagsOf(rows) {
    var base = mean(rows), groups = new Map();
    rows.forEach(function (rec) { rec.tags.forEach(function (tag) { if (!groups.has(tag)) groups.set(tag, []); groups.get(tag).push(rec); }); });
    return Array.from(groups.entries()).filter(function (g) { return g[1].length >= MIN_DAYS_TAG; }).map(function (g) {
      var avg = mean(g[1]);
      return { tag: g[0], days: g[1].length, avg: avg, best: Math.max.apply(null, g[1].map(function (r) { return r.score; })), delta: avg - base };
    }).sort(function (a,b) { return b.delta - a.delta || b.days - a.days || a.tag.localeCompare(b.tag); });
  }
  function aggregateByTag(records, today) { return tagsOf(dailyRecords(records, today)); }
  function slotsOf(rows) {
    return TIME_SLOTS.map(function (slot) {
      var group = rows.filter(function (rec) { return rec.timeSlot === slot; });
      return { slot: slot, days: group.length, avg: mean(group) };
    });
  }
  function aggregateByTimeSlot(records, today) { return slotsOf(dailyRecords(records, today)); }
  function pairsOf(rows) {
    var groups = new Map();
    rows.forEach(function (rec) {
      for (var i = 0; i < rec.tags.length; i++) for (var j = i + 1; j < rec.tags.length; j++) {
        var pair = [rec.tags[i], rec.tags[j]], key = JSON.stringify(pair);
        if (!groups.has(key)) groups.set(key, { pair: pair, rows: [] });
        groups.get(key).rows.push(rec);
      }
    });
    return Array.from(groups.values()).filter(function (g) { return g.rows.length >= MIN_DAYS_PAIR; }).map(function (g) {
      return { pair: g.pair, days: g.rows.length, avg: mean(g.rows) };
    }).sort(function (a,b) { return b.avg - a.avg || b.days - a.days || a.pair.join(' ').localeCompare(b.pair.join(' ')); }).slice(0,3);
  }
  function aggregateByTagPair(records, today) { return pairsOf(dailyRecords(records, today)); }

  function format(n, locale) {
    if (n === null || !Number.isFinite(n)) return '—';
    var val = Math.round(n * 10) / 10;
    return new Intl.NumberFormat(locale || 'ko', { minimumFractionDigits: 0, maximumFractionDigits: 1 }).format(Object.is(val, -0) ? 0 : val);
  }
  function deltaInfo(n, locale) {
    var rounded = Math.round(n * 10) / 10;
    var positive = rounded > 0, negative = rounded < 0;
    return { text: (positive ? '+' : negative ? '−' : '') + format(Math.abs(rounded), locale), cls: positive ? 'analysis-delta--up' : negative ? 'analysis-delta--down' : '' };
  }
  function create(doc, tag, cls, text) {
    var el = doc.createElement(tag);
    if (cls) el.className = cls;
    if (text != null) el.textContent = text;
    return el;
  }
  function translate(opts, doc) {
    if (opts && typeof opts.t === 'function') return opts.t;
    return function (key, vars) {
      var lang = doc.documentElement.lang || 'ko', dict = root.BRAIN_I18N || {}, pack = dict[lang] || dict.ko || {};
      var text = pack[key] == null ? (dict.ko || {})[key] : pack[key];
      if (text == null) return key;
      return vars ? String(text).replace(/\{(\w+)\}/g, function (all, k) { return vars[k] == null ? all : String(vars[k]); }) : String(text);
    };
  }
  function tagLabel(t, tag) { var key = 'tag.' + tag, translated = t(key); return translated && translated !== key ? translated : tag; }
  function renderAnalysis(container, opts) {
    if (!container) return null;
    opts = opts || {};
    var doc = container.ownerDocument || root.document, t = translate(opts, doc), locale = doc.documentElement.lang || 'ko';
    var history = opts.records != null ? opts.records : root.BrainStore && root.BrainStore.loadHistory ? root.BrainStore.loadHistory().records : [];
    var rows = dailyRecords(history, opts.today), baseline = mean(rows);
    var fragment = doc.createDocumentFragment(), h = create(doc, 'h3', 'analysis-title', t('analysis.title'));
    fragment.appendChild(h);
    if (rows.length < MIN_DAYS_ANALYSIS) {
      var empty = create(doc, 'div', 'analysis-empty');
      empty.appendChild(create(doc, 'p', 'analysis-empty__title', t('analysis.emptyTitle')));
      empty.appendChild(create(doc, 'p', '', t('analysis.empty', { n: MIN_DAYS_ANALYSIS - rows.length, days: rows.length })));
      var progress = create(doc, 'progress', 'analysis-empty__progress');
      progress.max = MIN_DAYS_ANALYSIS; progress.value = rows.length;
      progress.setAttribute('aria-label', t('analysis.progress')); progress.setAttribute('aria-valuetext', t('analysis.progressText', { n: rows.length, max: MIN_DAYS_ANALYSIS }));
      empty.appendChild(progress); fragment.appendChild(empty);
      container.replaceChildren(fragment);
      return { days: rows.length, baseline: baseline };
    }
    fragment.appendChild(create(doc, 'p', 'analysis-card__baseline', t('analysis.baseline', { score: format(baseline, locale), n: rows.length })));
    fragment.appendChild(create(doc, 'p', 'analysis-caveat', t('analysis.caveat')));
    var grid = create(doc, 'div', 'analysis-grid');
    function card(title, note) {
      var c = create(doc, 'section', 'analysis-card');
      c.appendChild(create(doc, 'h4', 'analysis-card__title', t(title)));
      c.appendChild(create(doc, 'p', 'analysis-card__hint', t(note)));
      grid.appendChild(c); return c;
    }
    function deltaNode(n) {
      var info = deltaInfo(n, locale);
      return create(doc, 'span', 'analysis-delta ' + info.cls, info.text);
    }
    var tags = tagsOf(rows), tagCard = card('analysis.tags.title', 'analysis.tags.hint');
    if (tags.length === 0) tagCard.appendChild(create(doc, 'p', 'analysis-card__empty', t('analysis.tags.empty')));
    else {
      var wrap = create(doc, 'div', 'analysis-table-wrap');
      wrap.tabIndex = 0;
      wrap.setAttribute('role', 'region'); wrap.setAttribute('aria-label', t('analysis.tags.region'));
      var table = create(doc, 'table', 'analysis-table');
      table.setAttribute('aria-label', t('analysis.tags.title'));
      var thead = create(doc, 'thead'), tr = create(doc, 'tr');
      ['tag', 'days', 'avg', 'best', 'delta'].forEach(function (key) { var th = create(doc, 'th', '', t('analysis.col.' + key)); th.scope = 'col'; tr.appendChild(th); });
      thead.appendChild(tr); table.appendChild(thead);
      var tbody = create(doc, 'tbody');
      tags.forEach(function (row) {
        var line = create(doc, 'tr'), tagHead = create(doc, 'th'); tagHead.scope = 'row';
        tagHead.appendChild(create(doc, 'span', 'analysis-tag', tagLabel(t, row.tag))); line.appendChild(tagHead);
        line.appendChild(create(doc, 'td', '', format(row.days, locale)));
        line.appendChild(create(doc, 'td', '', format(row.avg, locale)));
        line.appendChild(create(doc, 'td', '', format(row.best, locale)));
        var d = create(doc, 'td'); d.appendChild(deltaNode(row.delta)); line.appendChild(d); tbody.appendChild(line);
      }); table.appendChild(tbody); wrap.appendChild(table); tagCard.appendChild(wrap);
    }
    var slotCard = card('analysis.slots.title', 'analysis.slots.hint'), barList = create(doc, 'ul', 'analysis-bars');
    slotsOf(rows).forEach(function (r, i) {
      var li = create(doc, 'li', 'analysis-bar'), header = create(doc, 'div', 'analysis-bar__header');
      var label = create(doc, 'span', 'analysis-bar__label'); var icon = create(doc, 'span', 'analysis-bar__icon', TIME_ICONS[i]); icon.setAttribute('aria-hidden', 'true'); label.appendChild(icon); label.appendChild(doc.createTextNode(' ' + t('analysis.slot.' + r.slot))); header.appendChild(label);
      var details = create(doc, 'span', 'analysis-bar__details', t('analysis.days', { n: r.days }));
      if (r.avg != null) { details.appendChild(doc.createTextNode(' · ')); details.appendChild(deltaNode(r.avg - baseline)); }
      header.appendChild(details); li.appendChild(header);
      var track = create(doc, 'div', 'analysis-bar__track'), fill = create(doc, 'span', 'analysis-bar__fill');
      fill.style.width = (r.avg == null ? 0 : Math.max(0, Math.min(100, r.avg))) + '%'; fill.setAttribute('aria-hidden', 'true'); track.appendChild(fill);
      var value = create(doc, 'span', 'analysis-bar__value', r.avg == null ? t('analysis.noData') : format(r.avg, locale));
      value.setAttribute('aria-label', r.avg == null ? t('analysis.noData') : t('analysis.avgLabel', { score: format(r.avg, locale) })); track.appendChild(value);
      li.appendChild(track); barList.appendChild(li);
    }); slotCard.appendChild(barList);
    var pairCard = card('analysis.pairs.title', 'analysis.pairs.hint'), pairs = pairsOf(rows);
    if (!pairs.length) pairCard.appendChild(create(doc, 'p', 'analysis-card__empty', t('analysis.pairs.empty')));
    else {
      var ol = create(doc, 'ol', 'analysis-pairs');
      pairs.forEach(function (p, i) {
        var li = create(doc, 'li', 'analysis-pair'), rank = create(doc, 'span', 'analysis-pair__rank', String(i + 1)); rank.setAttribute('aria-hidden', 'true'); li.appendChild(rank);
        var tagsEl = create(doc, 'div', 'analysis-pair__tags'); p.pair.forEach(function (tag, j) { if (j) tagsEl.appendChild(doc.createTextNode(' + ')); tagsEl.appendChild(create(doc, 'span', 'analysis-tag', tagLabel(t, tag))); });
        li.appendChild(tagsEl);
        var stats = create(doc, 'span', 'analysis-pair__stats', t('analysis.pairStats', { n: p.days, avg: format(p.avg, locale) })); stats.appendChild(doc.createTextNode(' · ')); stats.appendChild(deltaNode(p.avg - baseline)); li.appendChild(stats); ol.appendChild(li);
      }); pairCard.appendChild(ol);
    }
    fragment.appendChild(grid); container.replaceChildren(fragment);
    return { days: rows.length, baseline: baseline, tags: tags, slots: slotsOf(rows), pairs: pairs };
  }
  function mountAnalysis(container, opts) {
    if (!container) return null;
    var doc = container.ownerDocument || root.document, previous = mounts.get(container);
    if (previous) doc.removeEventListener('brain:history-changed', previous);
    function refresh() { return renderAnalysis(container, opts); }
    mounts.set(container, refresh); doc.addEventListener('brain:history-changed', refresh);
    refresh(); return refresh;
  }
  var api = Object.freeze({ render: renderAnalysis, mount: mountAnalysis, computeBaseline: computeBaseline, aggregateByTag: aggregateByTag, aggregateByTimeSlot: aggregateByTimeSlot, aggregateByTagPair: aggregateByTagPair, MIN_DAYS_ANALYSIS: MIN_DAYS_ANALYSIS, MIN_DAYS_TAG: MIN_DAYS_TAG, MIN_DAYS_PAIR: MIN_DAYS_PAIR, TIME_SLOTS: TIME_SLOTS });
  root.BrainAnalysis = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
