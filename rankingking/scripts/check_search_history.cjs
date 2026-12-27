// Run with node rankingking/scripts/check_search_history.cjs (no dependencies).
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const app = vm.createContext({state: {category:'all', extra:{}, q:''}});
for (const name of ['norm','parseSearch','searchScore','passes','todayKST','priceWindow','histSummary']) {
  const start = source.indexOf('  function ' + name + '(');
  assert.ok(start !== -1, name);
  const firstLine = source.indexOf('\n', start);
  const end = source.slice(start, firstLine).endsWith('}') ? firstLine : source.indexOf('\n  }', start) + 4;
  vm.runInContext(source.slice(start, end), app);
}
const product = {id:'123', name:'수분 선크림 1+1', brand:'우리', price:9000};
const score = q => app.searchScore(product, app.parseSearch(q));
assert.equal(score('123'), 5);
assert.ok(score('선크림 수분 -톤업') > 0);
assert.equal(score('선크림 -수분'), -1);
assert.ok(score('우리,1+1') >= 0);
assert.ok(app.parseSearch('1+1').highlight.test(product.name));
app.state.maxPrice = 10000;
assert.equal(app.passes({p:product}), true);
for (const price of [0, null, undefined, 10001]) {
  assert.equal(app.passes({p:{...product, price}}), false);
}

app.todayKST = () => '2026-12-31';
const hist = {days:['2026-12-01','2026-12-02','2026-12-24','2026-12-25','2026-12-31'],
  series:{a:[10,20,30,40,null], b:[10,null,null,null,null]}};
const summary = (id, period) => app.histSummary(app.priceWindow(hist,id,period));
assert.equal(summary('a','7').count, 1);
assert.equal(summary('a','30').cheaper, 2);
assert.equal(summary('a','all').lastDay, '2026-12-25');
assert.equal(summary('b','30'), null);

let checked = 0;
const dir = path.join(root,'data','price-history');
for (const file of fs.readdirSync(dir).filter(f => f.endsWith('.json'))) {
  const data = JSON.parse(fs.readFileSync(path.join(dir,file)));
  app.todayKST = () => data.days.at(-1);
  for (const [id, prices] of Object.entries(data.series)) {
    for (const period of ['7','30','all']) {
      const vals = prices.filter((price,i) => price > 0 && (period === 'all' ||
        Date.parse(app.todayKST()) - Date.parse(data.days[i]) < Number(period)*86400000));
      const result = app.histSummary(app.priceWindow(data,id,period));
      assert.equal(result?.count || 0, vals.length);
      if (vals.length) {
        assert.equal(result.last, vals.at(-1));
        assert.equal(result.cheaper, vals.filter(v => v < vals.at(-1)).length);
      }
      checked++;
    }
  }
}
assert.ok(checked);
console.log('PASS', checked, 'price windows');
