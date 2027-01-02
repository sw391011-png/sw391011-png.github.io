// node crypto/tools/test_crypto_snapshot.cjs
'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const S=require('../scripts/crypto_snapshot.js');
const real=JSON.parse(fs.readFileSync(path.join(__dirname,'../../data/crypto_snapshot.json'),'utf8'));
const now=Date.parse(real.updated_at);
const m=S.mapFromSnapshot(real,['KRW-BTC','KRW-ETH','KRW-NOTEXIST'],new Map(),'auto',{now});
assert.equal(m.size,2);assert.equal(m.get('KRW-BTC').price,real.exchanges.upbit.BTC.price);assert.equal(m.get('KRW-BTC').currency,undefined);
assert.equal(m.get('KRW-BTC').source,'upbit');assert.equal(m.get('KRW-BTC').changeRate,null);
assert.equal(m.snapshot,true);assert.equal(m.fallback,true);assert.ok(m.snapshotAt<=now);
assert.equal(S.mapFromSnapshot(real,['KRW-BTC'],new Map(),'auto',{now:now+21*60000}).size,0);
const old=S.mapFromSnapshot(real,['KRW-BTC'],new Map(),'auto',{now:now+21*60000,allowStale:true});assert.equal(old.get('KRW-BTC').stale,true);
const wrong=structuredClone(real);wrong.exchanges.upbit.BTC.currency='USDT';
assert.equal(S.mapFromSnapshot(wrong,['KRW-BTC'],new Map(),'upbit',{now}).size,0);
async function run(){
 // Rebase timestamps only in test-memory mock; production snapshot stays unchanged.
 const mock=structuredClone(real), current=Date.now();mock.updated_at=new Date(current).toISOString();
 for(const s of Object.values(mock.sources))s.fetched_at=mock.updated_at;
 for(const ex of Object.values(mock.exchanges))for(const q of Object.values(ex))q.timestamp_ms=current;
 let failing=false,calls=0;
 global.fetch=async()=>{calls++;return failing?new Response('{}',{status:503}):new Response(JSON.stringify(mock),{status:200});};
 let partial=0,directMarkets=[];
 const out=await S.loadTickers(['KRW-BTC','KRW-XLM'],new Map(),'auto',async(m)=>{directMarkets=m;return new Map([['KRW-XLM',{price:100,source:'bithumb',fetchedAt:current}]])},{force:true,onPartial:m=>partial=m.size});
 assert.equal(partial,1);assert.deepEqual(directMarkets,['KRW-XLM']);assert.equal(out.size,2);assert.equal(out.mixed,true);
 failing=true;
 const fallback=await S.loadTickers(['KRW-BTC'],new Map(),'auto',async()=>new Map([['KRW-BTC',{price:123,source:'upbit',fetchedAt:Date.now()}]]),{force:true});
 assert.equal(fallback.get('KRW-BTC').price,123);assert.equal(fallback.get('KRW-BTC').snapshot,false);
 const offline=await S.loadTickers(['KRW-BTC'],new Map(),'auto',async()=>new Map(),{force:true});
 assert.equal(offline.get('KRW-BTC').offline,true);assert.equal(offline.get('KRW-BTC').stale,true);assert.equal(offline.get('KRW-BTC').fetchedAt,current);
 assert.equal(calls,3);console.log('PASS snapshot precedence, partial direct fallback, stale and offline quote timestamp, strict units and missing symbols');
}
run().catch(e=>{console.error(e);process.exitCode=1});
