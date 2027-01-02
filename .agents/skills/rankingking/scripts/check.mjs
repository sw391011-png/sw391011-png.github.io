// Run from the repository root with Node.js 18+.
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';

const read = path => readFileSync(path, 'utf8');
const base = 'https://sw391011-png.github.io/rankingking/';
for (const page of ['index.html', 'total.html']) {
  const html = read('rankingking/' + page);
  const links = (html.match(/<link\b[^>]*>/gi) || [])
    .filter(tag => /\brel=["']canonical["']/i.test(tag));
  assert.equal(links.length, 1, page + ' canonical count');
  assert.equal(links[0].match(/\bhref=["']([^"']+)/i)?.[1],
    base + (page === 'index.html' ? '' : page), page + ' canonical URL');
}
const old = read('daiso/index.html');
assert.ok(old.replace(/\s/g, '').replaceAll("'", '"').includes(
  'location.replace("' + base + '"+location.search+location.hash)'), 'legacy redirect');
for (const file of ['app.js', 'total.js']) {
  execFileSync(process.execPath, ['--check', 'rankingking/' + file], {stdio:'inherit'});
}
const {key, meta, products, tabs} = JSON.parse(read('rankingking/data/daiso.json'));
assert.equal(key, 'daiso');
assert.ok(Number.isFinite(Date.parse(meta.updatedAt)), 'updatedAt');
for (const name of ['rising', 'daily', 'weekly']) {
  const {items, count} = tabs[name];
  assert.ok(Array.isArray(items) && items.length > 0, name);
  assert.equal(items.length, count, name + ' count');
  for (const {id} of items) {
    assert.ok(Object.hasOwn(products, id) && products[id].name?.trim(), name + ' product ' + id);
  }
}
console.log('OK | canonical x2 | legacy redirect | JS syntax x2 | Daiso', Object.keys(products).length, meta.updatedAt);
