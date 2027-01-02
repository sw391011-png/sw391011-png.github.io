const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync(process.argv[2]||__dirname+'/app.js','utf8');
const i=src.indexOf("  $('form').addEventListener('submit'");assert(i>0);
const fields=Object.fromEntries(['hospital','visit','nextvisit','change','start','frequency','difference','medicine','questions','after','nexttodo'].map(id=>[id,{value:''}]));
const ctx={document:{getElementById:id=>fields[id]},console};
vm.createContext(ctx);vm.runInContext(src.slice(0,i)+'globalThis.api={isoDate,daysUntil,remapChecks,buildIcs,visitLabel,nextLabel};})();',ctx);
const {isoDate,daysUntil,remapChecks,buildIcs,visitLabel,nextLabel}=ctx.api;
let n=0;
const md=(y,m)=>m===2?(y%4===0&&(y%100!==0||y%400===0)?29:28):[4,6,9,11].includes(m)?30:31;
const fmt=(y,m,d)=>[y,String(m).padStart(2,'0'),String(d).padStart(2,'0')].join('-');
for(const y of [1900,2000,2024,2026,2027,2028,2100])for(let m=1;m<=12;m++)for(let d=27;d<=31;d++){
 const s=fmt(y,m,d), valid=d<=md(y,m);assert.equal(isoDate(s),valid?s:'');n++;
 if(valid){
  const ics=buildIcs(s,'진료');
  assert(ics.includes('DTSTART;VALUE=DATE:'+s.replaceAll('-','')));
  const next=d<md(y,m)?fmt(y,m,d+1):m<12?fmt(y,m+1,1):fmt(y+1,1,1);
  assert(ics.includes('DTEND;VALUE=DATE:'+next.replaceAll('-','')));n++;
 }
}
const copy=x=>JSON.parse(JSON.stringify(x));
for(const [before,after,old,want] of [
 [['A','B'],['B','A'],{0:true},{1:true}],
 [['A','B'],['B'],{0:true},{}],
 [['A','B'],['C','A','B'],{1:true},{2:true}],
 [['A','B'],['A edited','B'],{0:true,1:true},{1:true}],
 [['A','A'],['A'],{0:true},{}],
 [['A'],['A','A'],{0:true},{}],
 [['A','A'],['A','A'],{1:true},{1:true}],
 [[],['B'],{0:true},{}]
]){assert.deepEqual(copy(remapChecks(before,after,old)),want);n++;}
fields.visit.value='2027-02-29';assert(visitLabel().includes('재확인'));n++;
fields.nextvisit.value='2027-03-01';assert(nextLabel().includes('2027년 3월 1일'));n++;
assert.throws(()=>buildIcs('2027-02-29','진료'));n++;
assert(buildIcs('2027-03-01','다음 진료').includes('UID:visit-next-2027-03-01@visit-note'));n++;
for(const [date,ref,want] of [['2027-03-01',[2027,1,28],1],['2027-02-28',[2027,2,1],-1],['2028-03-01',[2028,1,28],2],['2027-02-29',[2027,1,28],null]]){
 assert.equal(daysUntil(date,new Date(...ref)),want);n++;
}
console.log(n+' cases passed');
