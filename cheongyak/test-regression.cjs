const assert=require('node:assert/strict'), fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(__dirname+'/app.js','utf8').replace('if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);\n  else init();','globalThis.test={calcScore,calcSpecial,calcLoans,withinYears,parseDate};');
const ctx={};vm.createContext(ctx);vm.runInContext(src,ctx);const t=ctx.test;
const v={base:'2026-12-28',birth:'1990-12-28',married:false,marryDate:'',house:'none',dispose:'',spouseDispose:'',household:true,elderOwn:0,elderSpouse:0,elderSame:false,childMinor:0,childYoung:0,child30:0,child30Same:false,lastBirth:'',acctDate:'2010-12-28',pay:84,deposit:300,spouseAcct:'',income:7800,dual:false,asset:12000,netWorth:18000,first:true,tax5:true,noWin:true,elder65:false,head:true,region:'경기',price:50000,jeonse:28000,area:84,term:30};
let n=0;
function check(o,pred){const a={...v,...o};const s=t.calcScore(a);assert.ok(pred(s,a)); n++}
for(let year=0;year<=18;year++)for(let day of [27,28,29])for(let child=0;child<=6;child++){
  check({acctDate:`${2026-year}-12-${day}`,childMinor:child},(s,a)=>{
   const valid=year!==0||day!==29;
   if(!valid) return !s.ready;
   const months=year*12-(day===29?1:0);
   const expected=months<6?1:months<12?2:Math.min(17,2+Math.floor(months/12));
   // account can predate adulthood in very long examples, so use score bounds there
   return s.ready && s.parts.f.score===Math.min(35,5*(child+1)) && (year<=17?s.parts.t.score===expected:s.parts.t.score<=17)&&s.total<=84;
 });
}
for(const [o,ready] of [[{birth:'2027-01-01'},false],[{birth:'1990-02-30'},false],[{acctDate:''},false],[{house:'disposed',dispose:''},false],[{house:'disposed',dispose:'2027-01-01'},false],[{married:true,marryDate:''},false],[{married:true,marryDate:'2027-01-01'},false],[{childMinor:-1},false],[{childYoung:1.5},false],[{income:-1},false],[{acctDate:'1989-01-01'},false],[{married:false,marryDate:'2028-01-01'},true]]) check(o,s=>s.ready===ready);
for(let yr=2017;yr<=2025;yr++)for(let d of [27,28,29]){const a={...v,married:true,marryDate:`${yr}-12-${d}`};const s=t.calcScore(a);const sp=t.calcSpecial(a,s).list.find(x=>x.key==='newly');assert.equal(sp.checks[0].pass,yr>2019||(yr===2019&&d>=28));assert.ok(Array.isArray(t.calcLoans(a,s)));n++}
console.log(n+' conditions passed');
