const test=require('node:test'), assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path');
const {types,questions,score,itemsFor,officialProduct}=require('../test/quiz-data.js');
const root=path.join(__dirname,'..');
test('10 questions; all eight types can win, appear equally often and have valid pairings',()=>{
 assert.equal(questions.length,10);assert.equal(Object.keys(types).length,8);
 for(const [k,t] of Object.entries(types)){
  assert(Object.hasOwn(types,t.match));assert(Object.hasOwn(types,t.different));
  const keys=questions.flatMap(([,opts])=>opts.map(o=>o[1]));
  assert.equal(keys.filter(x=>x===k).length,5);
  const input=questions.map(([,opts])=>{const i=opts.findIndex(a=>a[1]===k);return i>=0?i:0;});
  assert.equal(score(input),k);
 }
 assert.equal(score([]),null);assert.equal(score(Array(10).fill(-1)),null);assert.equal(score([,,,0,0,0,0,0,0,0]),null);
 assert.equal(score(Array(10).fill(0)),score(Array(10).fill(0)));
});
test('result pages have server-readable type-specific previews and sitemap has one quiz entry',()=>{
 const xml=fs.readFileSync(path.join(root,'sitemap.xml'),'utf8');assert.equal((xml.match(/\/rankingking\/test\/<\/loc>/g)||[]).length,1);
 for(const [k,t] of Object.entries(types)){
  const html=fs.readFileSync(path.join(root,'test','results',k,'index.html'),'utf8');
  assert(html.includes('property="og:title"'));assert(html.includes(t.name));assert(html.includes('/test/results/'+k+'/?t='+k));
 }
});
test('real ranking joins, three distinct products per type, original rank and real price',()=>{
 const sources={};
 for(const t of Object.values(types))for(const k of t.malls)sources[k]??=JSON.parse(fs.readFileSync(path.join(root,'data',k+'.json')));
 for(const t of Object.values(types)){
  const got=itemsFor(t.malls,sources);assert.equal(got.length,3);assert(got.some(i=>i.rank===1));
  assert.equal(new Set(got.map(i=>i.mall+':'+i.id)).size,got.length);
  for(const i of got){
   assert(i.name);assert.equal(i.price,sources[i.mall].products[i.id].price);
   assert(Object.values(sources[i.mall].tabs).some(t=>t.label===i.tab&&t.items.some(row=>String(row.id)===i.id&&row.rank===i.rank)));
   assert(officialProduct(i.mall,i.productUrl),'product link should be safe and specific: '+i.mall);
  }
 }
 assert.deepEqual(itemsFor(['daiso'],{}),[]);
 const unit={daiso:{tabs:{one:{items:[{id:'123',rank:2,name:'name',price:1000}]}}}};
 assert.equal(itemsFor(['daiso'],unit)[0].rank,2);
 assert.equal(itemsFor(['daiso'],unit).length,1);
});
test('official fallback strips referral data and rejects unrelated hosts and routes',()=>{
 assert.equal(officialProduct('daiso','https://www.daisomall.co.kr/pd/pdr/SCR_PDR_0001?affiliate=123&pdNo=1077580#share'),'https://www.daisomall.co.kr/pd/pdr/SCR_PDR_0001?pdNo=1077580');
 assert.equal(officialProduct('daiso','https://www.daisomall.co.kr.evil.test/pd/pdr/SCR_PDR_0001?pdNo=1'),null);
 assert.equal(officialProduct('daiso','https://www.daisomall.co.kr/redirect?pdNo=1'),null);
 assert.equal(officialProduct('__proto__','https://example.test'),null);
});
