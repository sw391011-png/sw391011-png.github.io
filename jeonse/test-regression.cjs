const assert=require('node:assert/strict');const c=require('./calc.js');let n=0;
for(const price of [100e6,200e6,500e6,1e9])for(const deposit of [0,20e6,90e6,200e6,700e6])for(const senior of [0,10e6,60e6,250e6])for(const monthly of [0,100000,300000,1000000])for(const metro of [true,false])for(const year of ['2026','2027']){
 const h=c.hug({type:'apartment',market:price,deposit,senior,monthly,metro,conversionRate:year}); const rate=year==='2027'?.067:.065;const cap=metro?700e6:500e6;
 assert.equal(h.ready,deposit>0);assert.equal(h.pass,deposit>0&&deposit+senior<=price*.9+1e-6&&senior<=price*.6+1e-5&&deposit+12*monthly/rate<=cap); assert.equal(h.total,deposit+senior);assert.ok(Math.abs(h.convDeposit-(deposit+12*monthly/rate))<.0001);n++;
}
assert.equal(c.hug({deposit:100e6}).pass,false);n++;
let reversals=0;
for(const j of [100e6,200e6,500e6,600e6])for(const w of [10e6,30e6,50e6,100e6])for(const rent of [100000,200000,500000,1000000])for(const rate of [1,2,3,4,5,6,7]){
 const r=c.compare({jeonse:{deposit:j,loan:j*.5,loanRate:rate},wolse:{deposit:w,rent},saveRate:rate,includeBrokerage:true});const exp=Math.abs(r.diffTwoYear)<1000?'same':r.diffTwoYear>0?'wolse':'jeonse';assert.equal(r.cheaperTwoYear,exp);if(r.cheaper!==exp)reversals++;n++;
}
assert.ok(reversals>0);console.log(n+' conditions passed; '+reversals+' monthly/total differences');
