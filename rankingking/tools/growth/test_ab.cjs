// node rankingking/tools/growth/test_ab.cjs — ab_test.js 를 가짜 DOM 으로 돌려 할당·문구 교체·이벤트를 확인한다.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const code = fs.readFileSync(path.join(__dirname, "ab_test.js"), "utf8");

function makeEnv(search, randVal) {
  const events = [];
  const mem = {};
  const el = { attrs: { "data-ab": "mall_hero", "data-ab-b": "B 문구" }, textContent: "A 문구",
    getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }, setAttribute(k, v) { this.attrs[k] = v; } };
  const goal = { getAttribute: (k) => (k === "data-ab-goal" ? "mall_hero" : null) };
  goal.closest = () => goal;
  let clickHandler = null;
  const win = {
    location: { search },
    localStorage: { getItem: (k) => mem[k] || null, setItem: (k, v) => { mem[k] = v; } },
    rkTrack: (n, p) => events.push([n, p]),
    document: { readyState: "complete", querySelectorAll: () => [el], addEventListener: (t, f) => { clickHandler = f; } },
  };
  const realRandom = Math.random;
  Math.random = () => randVal;
  new Function("window", code)(win);
  Math.random = realRandom;
  return { win, el, events, mem, click: () => clickHandler({ target: goal }) };
}

let e = makeEnv("", 0.9);
assert.strictEqual(e.el.textContent, "B 문구");
assert.deepStrictEqual(e.events[0], ["ab_exposure", { ab_test: "mall_hero", ab_variant: "b" }]);
e.click();
assert.deepStrictEqual(e.events[1], ["ab_click", { ab_test: "mall_hero", ab_variant: "b" }]);
assert.strictEqual(JSON.parse(e.mem.rk_ab).mall_hero, "b");

e = makeEnv("", 0.1);
assert.strictEqual(e.el.textContent, "A 문구");
assert.strictEqual(e.events[0][1].ab_variant, "a");

e = makeEnv("?ab=b", 0.1);
assert.strictEqual(e.el.textContent, "B 문구");
assert.strictEqual(e.mem.rk_ab, undefined); // 강제 보기는 저장하지 않음
console.log("ab_test.js tests passed");
