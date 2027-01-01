/* Run: node --test rankingking/scripts/test-growth-detail.cjs */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { related, assessment } = require('../growth-detail.js');
const p=(id,price,category,extra={})=>({id,name:'product '+id,price,category,...extra});
const c={large:'뷰티',middle:'립',small:'립밤'};
test('same category and similar price only, with name/identity deduplication',()=>{
  const base=p('base',10000,c);
  const candidates={
    base, near:p('near',11000,c), cheap:p('cheap',8000,c),
    expensive:p('expensive',16000,c), unrelated:p('other',10000,{...c,small:'틴트'}),
    noCategory:p('unknown',10000,{}), sold:p('sold',10000,c,{flags:['품절']}),
    noPrice:p('zero',0,c), vehicle:p('vehicle',10000,c,{type:'vehicle'}),
    dup:p('dup',11000,c,{name:'product near'}), self:p('self',10000,c,{name:base.name})
  };
  const out=related(base,candidates);
  assert.equal(out.length,2);
  assert.equal(out[0].diff,1000);
  assert.equal(out[1].product.id,'cheap');
  assert.equal(out[0].category,'뷰티 · 립 · 립밤');
  assert.deepEqual(related(p('unknown',10000,{}),candidates),[]);
  assert.deepEqual(related(p('vehicle',10000,c,{metricText:'100대'}),candidates),[]);
});
test('price decision checks both date and amount, skips absent records',()=>{
  const w={days:['2026-12-28','2026-12-29','2026-12-30','2026-12-31'],vals:[12000,null,10000,8000]};
  const a=assessment(w,8000,'2026-12-31');
  assert.equal(a.status,'low'); assert.equal(a.count,3); assert.equal(a.avg,10000); assert.equal(a.diff,-20);
  assert.equal(assessment(w,9000,'2026-12-31').status,'unmatched');
  assert.equal(assessment(w,8000,'2026-12-30').status,'unmatched');
  assert.equal(assessment(w,8000,'').status,'unmatched');
  assert.equal(assessment({days:['2026-12-31'],vals:[8000]},8000,'2026-12-31').status,'insufficient');
  assert.equal(assessment({days:['2026-12-30','2026-12-31'],vals:[8000,8000]},8000,'2026-12-31').status,'flat');
  assert.equal(assessment({days:['2026-12-30','2026-12-31'],vals:[8000,10000]},10000,'2026-12-31').status,'above');
  assert.equal(assessment({days:['2026-12-31'],vals:[null]},8000,'2026-12-31').status,'missing');
});
test('real mall datasets obey category, price, uniqueness constraints',()=>{
  for(const mall of ['daiso','oliveyoung','musinsa','samsung','aladin','kakao']){
    const data=JSON.parse(fs.readFileSync(path.join(__dirname,'../data',mall+'.json'),'utf8'));
    for(const product of Object.values(data.products)){
      const out=related(product,data.products);
      assert(out.length<=3);
      assert.equal(new Set(out.map(x=>x.product.name.trim().toLowerCase().replace(/\s+/g,' '))).size,out.length);
      for(const {product:q,diff} of out){
        assert.notEqual(String(q.id),String(product.id));
        assert(q.price/product.price>=2/3 && q.price/product.price<=1.5);
        assert.equal(diff,q.price-product.price);
        for(const level of ['large','middle','small'])assert.equal(String(q.category[level]||'').trim().replace(/\s+/g,' ').toLowerCase(),String(product.category[level]||'').trim().replace(/\s+/g,' ').toLowerCase());
      }
    }
  }
});
