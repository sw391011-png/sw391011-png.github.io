/* RankingKing detail discovery: pure, local-only helpers. */
(function (root, factory) {
  "use strict";
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.RKDetailGrowth = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  function clean(value) { return String(value == null ? "" : value).trim().replace(/\s+/g, " "); }
  function key(value) { return clean(value).toLowerCase(); }
  function positive(value) { return typeof value === "number" && Number.isFinite(value) && value > 0; }
  function category(p) {
    var c = p && p.category || {};
    var parts = [c.large, c.middle, c.small].map(clean);
    // Do not guess the category from a shop name, or treat unknown as a match.
    if (!parts[0] || /^(기타|미분류|전체|unknown|other|all|-)$/i.test(parts[0])) return null;
    var depth = parts[2] ? 3 : parts[1] ? 2 : 1;
    if (depth === 3 && !parts[1]) return null;
    return { path: parts.slice(0, depth).join(" · "), parts: parts.slice(0, depth).map(key), depth: depth };
  }
  function eligible(p) {
    return p && p.id != null && clean(p.id) && clean(p.name) && positive(p.price) &&
      !p.metricText && p.type !== "vehicle" && !(Array.isArray(p.flags) && p.flags.some(function (f) {
        return /품절|판매종료|sold\s*out/i.test(clean(f));
      }));
  }
  function related(product, products, limit) {
    if (!eligible(product)) return [];
    var c = category(product);
    if (!c) return [];
    var ownName = key(product.name), seen = Object.create(null);
    var candidates = Object.keys(products || {}).map(function (id) { return products[id]; }).filter(function (p) {
      if (!eligible(p) || String(p.id) === String(product.id) || key(p.name) === ownName) return false;
      var other = category(p);
      if (!other || other.depth !== c.depth || other.parts.join("\u001f") !== c.parts.join("\u001f")) return false;
      var ratio = p.price / product.price;
      return ratio >= 2 / 3 && ratio <= 1.5;
    }).sort(function (a, b) {
      var x = Math.abs(Math.log(a.price / product.price)) - Math.abs(Math.log(b.price / product.price));
      return x || String(a.id).localeCompare(String(b.id));
    });
    return candidates.filter(function (p) {
      var name = key(p.name);
      if (seen[name]) return false;
      seen[name] = true;
      return true;
    }).slice(0, Math.max(0, Math.min(6, Number(limit) || 3))).map(function (p) {
      return { product: p, category: c.path, diff: p.price - product.price };
    });
  }
  function assessment(windowData, listedPrice, snapshotDay) {
    var vals = [], days = [];
    var w = windowData || {};
    (w.vals || []).forEach(function (v, i) {
      if (positive(v) && /^\d{4}-\d{2}-\d{2}$/.test(String((w.days || [])[i] || ""))) {
        vals.push(v); days.push(w.days[i]);
      }
    });
    if (!positive(listedPrice) || !vals.length) return { status: "missing" };
    var last = vals[vals.length - 1], lastDay = days[days.length - 1];
    var info = { count: vals.length, firstDay: days[0], lastDay: lastDay, last: last,
      min: Math.min.apply(null, vals), max: Math.max.apply(null, vals),
      avg: vals.reduce(function (sum, v) { return sum + v; }, 0) / vals.length };
    if (!snapshotDay || lastDay !== snapshotDay || last !== listedPrice) info.status = "unmatched";
    else if (vals.length < 2) info.status = "insufficient";
    else if (info.min === info.max) info.status = "flat";
    else if (last === info.min) info.status = "low";
    else if (last < info.avg) info.status = "below";
    else if (last > info.avg) info.status = "above";
    else info.status = "average";
    info.diff = Math.round((last - info.avg) / info.avg * 1000) / 10;
    return info;
  }
  return { related: related, assessment: assessment };
});
