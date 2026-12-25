'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
const fs=require('node:fs/promises');
const path=require('node:path');
const {create,actualDrop,kstDay,previousDay,detailUrl}=require('../growth-data');
const day='2026-12-25',prior='2026-12-24',timestamp=day+'T08:20:00+09:00';
function base(){
  const keys=['daiso','oliveyoung','musinsa','hwahae','uniqlo','emart','amazonus','aliexpress','naver'];
  const tab=k=>({daiso:'daily',oliveyoung:'selling',musinsa:'REALTIME'}[k]||'all');
  const index={updatedAt:timestamp,malls:keys.map(key=>({key,label:key,cat:'living',updatedAt:timestamp,tabs:[{key:tab(key),label:'테스트 순위'}]}))};
  const file={'index.json':index};
  for(const m of index.malls){
    ird(m);
  }
  function ird(m) {
    const k=m.key, t=tab(k), product={id:k+'-001',name:k+' 상품',price:7000,flags:[],categoryText:'테스트 분류'};
    file[k+'.json']={key:k,meta:{updatedAt:timestamp},tabs:{[t]:{label:'테스트 순위',items:[{id:product.id,rank:1}]}},products:{[product.id]:product}};
    file['price-history/'+k+'.json']={mall:k,days:[prior,day],series:{[product.id]:[10000,7000]}};
  }
  function compact(m,delta=5) {
    const t=tab(m),p=file[m+'.json'].products[m+'-001'];
    return {m,i:p.id,n:p.name,p:p.price,rk:1,d:delta,prev:1+delta,tl:'테스트 순위',t,ct:'테스트 분류',f:p.flags};
  }
  file['rising.json']={date:day,updatedAt:timestamp,hasDelta:true,
    items:[compact('hwahae'),compact('uniqlo',7),compact('amazonus',50)],
    highlights:keys.map(m=>({m,items:[compact(m)]}))};
  file['trends.json']={date:day,updatedAt:timestamp,priceDown:keys.map(m=>({...compact(m),prevDay:prior,prevPrice:10000,pct:-30}))};
  const calls=[];
  const api=create(async url=>{
    const k=url.replace('/rankingking/data/','');calls.push(k);
    return {ok:Object.hasOwn(file,k),json:async()=>structuredClone(file[k])};
  },()=>10);
  return {api,calls,file,compact};
}
test('lazy reads, real ranking 1 rows and canonical modal routes',async()=>{
  const {api,calls}=base();assert.deepEqual(calls,[]);
  const r=await api.getCardRows();
  assert.deepEqual(r.rows.map(x=>[x.mall,x.rank,x.tabKey]),[['daiso',1,'daily'],['oliveyoung',1,'selling'],['musinsa',1,'REALTIME']]);
  assert.equal(r.rows[2].detailUrl,'https://sw391011-png.github.io/rankingking/#c=living&m=musinsa&t=REALTIME&p=musinsa-001');
  assert.deepEqual(calls.sort(),['index.json','daiso.json','oliveyoung.json','musinsa.json'].sort());
});
test('card skips stale, missing, non-first and soldout rows without substitutions',async()=>{
  const {api,file}=base();
  file['daiso.json'].meta.updatedAt=prior+'T08:20:00+09:00';
  file['oliveyoung.json'].tabs.selling.items[0].rank=2;
  file['musinsa.json'].products['musinsa-001'].flags=['품절'];
  assert.deepEqual((await api.getCardRows()).rows,[]);
});
test('rise uses compact feed, checks actual positive arithmetic; domestic only',async()=>{
  const {api,file,calls}=base();
  file['rising.json'].items.push({...file['rising.json'].items[0],m:'emart',i:'emart-001',prev:1,d:100});
  const r=await api.getPicks('rise');
  assert.deepEqual(r.rows.map(x=>[x.mall,x.delta]),[['uniqlo',7],['hwahae',5]]);
  await api.getPicks('budget');assert.deepEqual(calls.sort(),['index.json','rising.json']);
});
test('budget uses only positive priced real rank1 highlights under threshold',async()=>{
  const {api,file}=base();
  file['rising.json'].highlights.find(x=>x.m==='daiso').items[0].p=10001;
  file['rising.json'].highlights.find(x=>x.m==='oliveyoung').items[0].rk=2;
  file['rising.json'].highlights.find(x=>x.m==='musinsa').items[0].p=0;
  const r=await api.getPicks('budget');
  assert.deepEqual(r.rows.map(x=>x.mall),['hwahae','uniqlo','emart']);
  assert.match(r.note,/가성비를 보장하지 않습니다/);
});
test('drops verify current product, dates, latest observations and reject FX/marketplace',async()=>{
  const {api,file}=base();
  file['price-history/daiso.json'].days=[day,day];
  file['oliveyoung.json'].products['oliveyoung-001'].price=6500;
  file['musinsa.json'].products['musinsa-001'].originalPrice='US$ 10';
  file['trends.json'].priceDown.find(x=>x.m==='hwahae').prevDay='2026-12-23';
  file['price-history/emart.json'].series['emart-001']=[0,7000];
  const r=await api.getPicks('drop');
  assert.deepEqual(r.rows.map(x=>[x.mall,x.previousPrice,x.price,x.dropPercent]),[['uniqlo',10000,7000,30]]);
});
test('do not call old or mismatched compact data latest',async()=>{
  const {api,file}=base();file['rising.json'].date=prior;file['trends.json'].date=prior;
  await assert.rejects(api.getPicks('rise'),/동기화/);
  await assert.rejects(api.getPicks('drop'),/동기화/);
});
test('empty movement and missing price history stay honest',async()=>{
  const {api,file}=base();
  file['rising.json'].hasDelta=false;
  assert.deepEqual((await api.getPicks('rise')).rows,[]);
  for(const key of Object.keys(file).filter(x=>x.startsWith('price-history/')))delete file[key];
  await assert.rejects(api.getPicks('drop'),/기록을 읽지 못했습니다/);
});
test('date and percent history boundary checks',()=>{
  assert.equal(kstDay('2026-12-24T16:30:00Z'),day);
  assert.equal(previousDay('2027-01-01'),'2026-12-31');
  assert.equal(previousDay('2026-02-31'),'');
  assert.equal(actualDrop({days:[prior,day],series:{x:[10,5]}},'x',day,10,5),true);
  assert.equal(actualDrop({days:['2026-12-23',day],series:{x:[10,5]}},'x',day,10,5),false);
  assert.equal(actualDrop({days:[prior,day],series:{x:[10,null]}},'x',day,10,5),false);
  assert.equal(detailUrl({key:'bad/../x',tabs:[]},'all','id'),'');
});
test('real repository snapshots: each recommended row resolves to actual product and tab',async()=>{
  const calls=[];
  const reader=async url=>{calls.push(url);return {ok:true,json:async()=>JSON.parse(await fs.readFile(path.join(__dirname,'..',url.replace('/rankingking/','')),'utf8'))}};
  const api=create(reader);
  const results=[await api.getCardRows(),await api.getPicks('rise'),await api.getPicks('budget'),await api.getPicks('drop')];
  for(const result of results)for(const row of result.rows){
    const m=await reader('/rankingking/data/'+row.mall+'.json').then(x=>x.json());
    assert.ok(m.tabs[row.tabKey].items.some(x=>x.id===row.id&&x.rank===row.rank));
    assert.equal(m.products[row.id].price,row.price);
    assert.equal(m.products[row.id].name,row.name);
    assert.match(row.detailUrl,/^https:\/\/sw391011-png.github.io\/rankingking\/#c=/);
  }
  console.log('real data result counts',results.map(x=>x.rows.length));
});
