const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync(__dirname+'/app.js','utf8').replace('if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);\n  else init();','globalThis.T={annualize,decode,encode,shareUrl,readFriendFromUrl,calcCycle,syncItems,getAmounts:()=>amounts,setAmounts:(a,r)=>{amounts=a;ratioIdx=r;},cycleInputs};');
const ctx={URLSearchParams,location:{origin:'https://example.test',pathname:'/cheomyeon/',search:'',hash:''},document:{querySelector:()=>null}};vm.createContext(ctx);vm.runInContext(src,ctx);
const t=ctx.T;let n=0;
for (const f of [1,2,4,12,24,52])for (const one of [0,.1,1,2,3.5,10,23,24,25,50,100,1200,1201,-1]){
 const expected=one>=0&&one<=1200&&Math.round(one*f)<=1200?Math.round(one*f):null;
 assert.equal(t.annualize(String(one),f),expected);n++;
}
for(const bad of ['', ' ', 'NaN','Infinity','abc'])assert.equal(t.annualize(bad,12),null);
for(const bad of [0,3,365,-1])assert.equal(t.annualize('3',bad),null);
let m=0;
for(let i=0;i<1201;i+=5)for(let r=0;r<4;r++){
 const a=[i,0,30,50,1200,1,2];t.setAmounts(a,r);const encoded=t.encode(),d=t.decode(encoded);
 assert.deepEqual(Array.from(d.amounts),a);assert.equal(d.ratioIdx,r);assert.ok(t.shareUrl().includes('#v=')&&!t.shareUrl().includes('?v='));
 m++;
}
for(const x of ['', '00000000000000','000000000000003extra','0!0000000000000','ZZ0000000000000','000000000000004'])assert.equal(t.decode(x),null);
t.setAmounts([12,0,0,0,0,0,0],0);const code=t.encode();ctx.location.hash='#v='+code;ctx.location.search='?v=000000000000000';assert.equal(t.readFriendFromUrl().total,12);ctx.location.hash='';ctx.location.search='?v='+code;assert.equal(t.readFriendFromUrl().total,12);
// Mock one card, repeat application: per-event input remains 3, annual result remains 36.
const nodes={sel:{value:'12'},inp:{value:'3',setAttribute(k,v){this[k]=v}},out:{},apply:{},amt:{classList:{toggle(){} }},minus:{},plus:{},live:{}};
const card={querySelector(s){return s==='.cycle-sel'?nodes.sel:s==='.cycle-amt'?nodes.inp:s.startsWith('[data-cycle-out')?nodes.out:s==='.cycle-apply'?nodes.apply:s.startsWith('[data-amt')?nodes.amt:s.includes('minus')?nodes.minus:nodes.plus;},querySelectorAll(){return[]},classList:{toggle(){}}};
ctx.document.querySelector=s=>s==='.item[data-i="0"]'?card:s==='#liveTotal'?nodes.live:null;
for(let i=0;i<3;i++){const annual=t.calcCycle(0);assert.equal(annual,36);t.setAmounts([annual,0,0,0,0,0,0],0);t.syncItems();assert.equal(nodes.inp.value,'3');}
nodes.inp.value='200';assert.equal(t.calcCycle(0),null);assert.equal(nodes.apply.disabled,true);assert.equal(t.getAmounts()[0],36);
console.log(n+' annualization cases, '+m+' link round trips, 15 invalid boundaries, 2 legacy/new link tests, 3 repeated DOM applications + overflow preservation: passed');
