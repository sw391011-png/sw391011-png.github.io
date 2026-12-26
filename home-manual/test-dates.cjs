const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync(process.argv[2]||__dirname+'/app.js','utf8');
const marker="  $('#new').addEventListener";
const ix=src.indexOf(marker);assert(ix>0);
const js=src.slice(0,ix)+'globalThis.api={isoDate,addMonths,daysUntil,dateKo,dueDate,clean};})();';
const ctx={document:{},localStorage:{getItem:()=>null},console};vm.createContext(ctx);vm.runInContext(js,ctx);
const {isoDate,addMonths,daysUntil,dateKo,dueDate,clean}=ctx.api;
const fmt=(y,m,d)=>[y,String(m).padStart(2,'0'),String(d).padStart(2,'0')].join('-');
const monthDays=(y,m)=>m===2?((y%4===0&&(y%100!==0||y%400===0))?29:28):[4,6,9,11].includes(m)?30:31;
let n=0;
assert.equal(addMonths('2027-01-31',1),'2027-02-28');n++;
assert.equal(isoDate('2027-02-29'),'');n++;
for(const y of [1900,1999,2000,2024,2026,2027,2028,2099,2100])for(let m=1;m<=12;m++)for(const d of [1,28,29,30,31]){
 const s=fmt(y,m,d),valid=d<=monthDays(y,m);
 assert.equal(isoDate(s),valid?s:'');n++;
 for(const cycle of [1,3,6,12,24]){
  const m0=m-1+cycle,y2=y+Math.floor(m0/12),m2=m0%12+1;
  const result=valid?fmt(y2,m2,Math.min(d,monthDays(y2,m2))):'';
  assert.equal(addMonths(s,cycle),result);assert.equal(dueDate({checked:s,cycle}),result);n++;
 }
}
for(const [a,b,nDays] of [['2026-12-31','2026-12-30',1],['2027-01-01','2026-12-31',1],['2028-03-01','2028-02-28',2],['2027-02-28','2027-03-01',-1],['2027-03-14','2027-03-13',1],['2027-03-15','2027-03-14',1],['2027-02-29','2027-02-28',null],['2026-12-26','2026-12-26',0]]){
 assert.equal(daysUntil(a,b),nDays);n++;
}
for(const [s,expected] of [['2026.12.26','2026-12-26'],['2026/1/2','2026-01-02'],['20261226','2026-12-26'],['2026-04-31',''],['2026-13-01',''],['2101-01-01','']]){
 assert.equal(isoDate(s),expected);n++;
}
const saved=clean({id:'old',type:'device',title:'test',checked:'2027-02-29',warranty:'2026-04-31',cycle:1});
assert.equal(saved.checked,'2027-02-29');assert.equal(saved.warranty,'2026-04-31');
assert(dateKo(saved.checked).includes('재확인'));assert.equal(dueDate(saved),'');n++;
console.log(n+' cases passed');
