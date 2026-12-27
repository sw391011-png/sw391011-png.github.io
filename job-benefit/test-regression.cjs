const assert=require('node:assert/strict');
const B=require(process.argv[2]||'./calc.js');
let n=0;
for(const insured of ['yes','no','unknown',undefined])for(const involuntary of ['yes','no','unknown',undefined])for(const justCause of ['yes','no','na','unknown',undefined])for(const able of ['yes','no','unknown',undefined])for(const deadline of ['yes','no','unknown',undefined]){
 const data={insured,involuntary,justCause,able,deadline};
 const r=B.checkEligibility(data);
 if(involuntary==='yes')assert.equal(r.results.find(x=>x.id==='justCause').state,'pass');
 if(deadline==='no')assert.notEqual(r.results.find(x=>x.id==='deadline').state,'fail');
 if(insured==='no')assert.notEqual(r.results.find(x=>x.id==='insured').state,'fail');
 if(involuntary!=='yes'||insured!=='yes'||able!=='yes'||deadline!=='yes')assert.notEqual(r.level,'high');
 assert.equal(r.answered,Object.values(data).filter(x=>x!==undefined).length);
 n++;
}
for(const y of [2025,2026,2027,2028])for(let m=1;m<=12;m++)for(const d of [1,15,28,29,30,31]){
 const iso=[y,m.toString().padStart(2,'0'),d.toString().padStart(2,'0')].join('-');
 const x=B.timeline(iso);
 if(!B.parseDay(iso)){assert.equal(x,null);n++;continue;}
 const get=k=>x.rows.find(r=>r.key===k).iso;
 assert.equal(get('apply'),get('register'));
 const expected=B.addDays(B.parseDay(iso),3).toISOString().slice(0,10);
 assert.equal(get('register'),expected);
 assert.equal(x.waitEnd,B.formatDay(B.addDays(B.parseDay(expected),6)));
 assert(x.rows.find(r=>r.key==='apply').note.includes('연기'));
 n++;
}
for(const year of [2025,2026,2027])for(const capMode of ['current','revised'])for(const hours of [1,4,6,8])for(const age of [35,50])for(const band of [0,1,2,3,4])for(const base of [10000,80000,200000]){
 const r=B.calculate({year,capMode,age,disabled:false,band,mode:'base',base,hours});
 assert.equal(r.total,r.daily*r.days);assert.equal(r.rounds.reduce((a,x)=>a+x.days,0),r.days);
 assert(r.daily>=r.floor);assert(r.daily<=Math.max(r.cap,r.floor));n++;
}
console.log(n+' cases passed');
