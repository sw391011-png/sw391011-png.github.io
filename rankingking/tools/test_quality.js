/* Regression tests for ranking and review-data handling. Run: node rankingking/tools/test_quality.js */
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const assert = require("node:assert/strict");
const root = process.argv[2] || path.resolve(__dirname, "..");
function load(name, hook, dom = {}) {
  const source = fs.readFileSync(path.join(root, name), "utf8");
  const context = { document: { getElementById: id => dom[id] || (dom[id] = {}), readyState: "loading", addEventListener() {} }, localStorage: { getItem: () => null }, console };
  const suffix = source.lastIndexOf("})();");
  assert.ok(suffix >= 0, name);
  const end = name === "seller.js" ? source.lastIndexOf("  boot();", suffix) : source.lastIndexOf('  if (document.readyState === "loading")', suffix);
  assert.ok(end >= 0, name);
  vm.runInNewContext(source.slice(0, end) + hook + "\n})();", context);
  return context.test;
}
const dom = {};
const seller = load("seller.js", 'globalThis.test = { observedReviews, compareReviews, filteredRows, renderKpis, renderCatTable, state, DATA };', dom);
for (const value of [null, undefined, 0, -1, NaN, "0"]) assert.equal(seller.observedReviews(value), null);
assert.equal(seller.observedReviews(12), 12);
const known = { reviews: 12, rank: 1, mallIdx: 0, discount: 0, category: "A", price: 1000, name: "known", brand: "" };
const unknown = { ...known, reviews: null, name: "unknown" };
const high = { ...known, reviews: 350, name: "high" };
seller.DATA.allRows = [unknown, high, known];
seller.state.maxRev = 50;
assert.deepEqual(Array.from(seller.filteredRows(), r => r.name), ["known"]);
seller.state.maxRev = null;
for (const sort of ["reviewsAsc", "reviewsDesc"]) {
  seller.state.sort = sort;
  assert.equal(seller.filteredRows().at(-1).name, "unknown");
}
seller.renderKpis([known, unknown]);
assert.ok(dom.kpis.innerHTML.includes("확인 1/2개"));
assert.ok(dom.kpis.innerHTML.includes('>12<span'));
seller.renderKpis([unknown]);
assert.ok(dom.kpis.innerHTML.includes("확인된 리뷰 수 없음"));
seller.renderCatTable([known, unknown]);
assert.ok(dom.catBody.innerHTML.includes("12<small"));
assert.ok(dom.catBody.innerHTML.includes("1/2"));
const total = load("total.js", 'rowHTML = it => it.name; globalThis.test = { state, el, renderStats, renderList };');
total.state.index = { updatedLabel: "test" };
total.state.items = [
  { m: "daiso", vehicle: false, name: "A", price: 1000, discount: 10, reviews: 20, score: 80, rank: 1, unit: { badges: [{ value: 100 }] } },
  { m: "oliveyoung", vehicle: false, name: "B", price: 2000, discount: 20, reviews: 30, score: 70, rank: 2, unit: { badges: [{ value: 200 }] } },
  { m: "kia", vehicle: true, name: "car", price: 0, score: 0, rank: 1 }
];
for (const key of ["totStats", "lbList", "listCount", "listDesc", "sortNote", "lbEmpty", "capToggle"]) total.el[key] = {};
total.el.sortSel = { querySelector: () => ({}) };
total.renderStats();
assert.match(total.el.totStats.innerHTML, /2개<\/b><span>랭킹 상품/);
for (const sort of ["score", "price", "discount", "unit", "review"]) {
  total.state.sort = sort;
  total.renderList();
  assert.equal(total.el.listCount.textContent, "2개");
}
assert.match(fs.readFileSync(path.join(root, "app.js"), "utf8"), /용도·사용법·주의사항은 공식 상품 페이지/);
assert.doesNotMatch(fs.readFileSync(path.join(root, "app.js"), "utf8"), /esc\(p\.(summary|use)\)|p\.tips\.map/);
console.log("rankingking quality regression tests passed");
