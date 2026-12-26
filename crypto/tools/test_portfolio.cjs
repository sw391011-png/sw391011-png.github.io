/* npm-free pure portfolio regression tests; run: node crypto/tools/test_portfolio.cjs */
const assert = require('node:assert/strict');
const P = require('../scripts/portfolio.js');
class Store {
  constructor(o={}){this.data=new Map(Object.entries(o));}
  get length(){return this.data.size;}
  key(i){return [...this.data.keys()][i]??null;}
  getItem(k){return this.data.has(k)?this.data.get(k):null;}
  setItem(k,v){this.data.set(k,String(v));}
}
const date=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const oldH=[{sym:'BTC',qty:1,avg:100,memo:'원본'},{sym:'ETH',qty:2}];
const oldJ=[{id:'old1',sym:'BTC',side:'buy',qty:3,price:50,at:Date.now()-1000},{id:'old2',sym:'ETH',side:'sell',qty:1,price:25,at:Date.now()-500}];
const origH=JSON.stringify(oldH),origJ=JSON.stringify(oldJ);
const storage=new Store({'coin.holds':origH,'coin.journal':origJ});
let s=P.load(storage);
assert.equal(s.holds.find(h=>h.sym==='BTC').qty,1);
assert.equal(s.holds.find(h=>h.sym==='ETH').avg,0);
assert.equal(s.transactions.find(t=>t.id==='old2').realized,null);
assert.equal(s.transactions.find(t=>t.id==='old2').fee,null);
assert.equal(storage.getItem('coin.holds'),origH);
assert.equal(storage.getItem('coin.journal'),origJ);
assert.deepEqual(P.load(storage),s);
let totals=P.portfolioSummary(s.holds,sym=>sym==='BTC'?{price:120,source:'test'}:sym==='ETH'?{price:20}:null);
assert.equal(totals.totalValue,160);assert.equal(totals.known,1);assert.equal(totals.totalPL,20);assert.equal(totals.totalRate,20);assert.equal(totals.unknownBasis,1);
totals=P.portfolioSummary(s.holds,sym=>sym==='ETH'?{price:20}:null);
assert.equal(totals.unknownQuote,1);assert.equal(totals.totalPL,null);assert.equal(totals.totalRate,null);
s=P.applyTrade(s,{side:'buy',sym:'BTC',qty:1,price:200,fee:10,date});
assert.equal(s.holds.find(h=>h.sym==='BTC').avg,155);
assert.equal(s.holds.find(h=>h.sym==='BTC').qty,2);
s=P.applyTrade(s,{side:'sell',sym:'BTC',qty:.5,price:200,fee:1,date});
assert.equal(s.transactions.at(-1).realized,21.5);
assert.equal(s.holds.find(h=>h.sym==='BTC').qty,1.5);
assert.equal(s.holds.find(h=>h.sym==='BTC').avg,155);
assert.throws(()=>P.applyTrade(s,{side:'sell',sym:'BTC',qty:1.51,price:200,fee:1,date}),/초과/);
const eth=P.applyTrade(s,{side:'buy',sym:'ETH',qty:1,price:10,date,fee:0});
assert.equal(eth.holds.find(h=>h.sym==='ETH').avg,0);
const ethSell=P.applyTrade(eth,{side:'sell',sym:'ETH',qty:3,price:25,date,fee:1});
assert.equal(ethSell.transactions.at(-1).realized,null);
assert(!ethSell.holds.find(h=>h.sym==='ETH'));
assert.throws(()=>P.upsertHolding(s,{sym:'bad <>',qty:1,avg:5}),/심볼/);
assert.throws(()=>P.upsertHolding(s,{sym:'SOL',qty:-1,avg:5}),/수량/);
assert.throws(()=>P.upsertHolding(s,{sym:'SOL',qty:'0xF',avg:5}),/숫자/);
assert.throws(()=>P.applyTrade(s,{side:'buy',sym:'ETH',qty:1,price:2,fee:-1,date}),/수수료/);
assert.throws(()=>P.applyTrade(s,{side:'buy',sym:'ETH',qty:1,price:2,fee:0,date:'2026-02-29'}),/날짜/);
const upd=P.upsertHolding(s,{sym:'SOL',qty:2,avg:4,memo:'<script>'});
assert.equal(upd.holds.find(x=>x.sym==='SOL').avg,4);
const del=P.removeHolding(upd,'SOL');assert.equal(del.transactions.length,upd.transactions.length);
assert(!del.holds.some(x=>x.sym==='SOL'));
const csv=P.csv([{id:'test',date,sym:'BTC',side:'buy',qty:1,price:2,fee:0,at:0,basis:null,realized:null,memo:'=HYPERLINK("bad")'}]);
assert(csv.includes('\uFEFF'));assert(csv.includes("'=HYPERLINK"));assert(csv.includes('""bad""'));
assert(P.chartSvg([{sym:'BTC',value:10},{sym:'ETH',value:30}]).includes('BTC 25.0%'));
const full={...s,transactions:Array.from({length:1000},(_,i)=>({...s.transactions.at(-1),id:String(i),date,at:i+1}))};
assert.throws(()=>P.applyTrade(full,{side:'buy',sym:'BTC',qty:1,price:2,date}),/보관 한도/);
const trimmed=P.applyTrade(full,{side:'buy',sym:'BTC',qty:1,price:2,date},true);
assert.equal(trimmed.transactions.length,1000);assert(!trimmed.transactions.some(t=>t.id==='0'));
P.write(storage,s);assert.equal(storage.getItem('coin.holds'),origH);
assert.equal(P.load(storage).transactions.length,s.transactions.length);
assert.throws(()=>P.write(new Store({'other':'x'.repeat(5*1024*1024)}),s),/5MB/);
const legacyMany=new Store({'coin.holds':origH,'coin.journal':JSON.stringify(Array.from({length:1001},(_,i)=>({...oldJ[0],id:'old'+i,at:Date.now()-2000+i})))});
const copy=P.load(legacyMany);assert.equal(copy.transactions.length,1000);assert.equal(copy.legacy.omitted,1);assert.equal(JSON.parse(legacyMany.getItem('coin.journal')).length,1001);
console.log('PASS: legacy migration/no replay, unknown cost/quotes, fees, buy/sell, oversell, validation, edit/delete, CSV injection, donut, capacity and storage quota');
