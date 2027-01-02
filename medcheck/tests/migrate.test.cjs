const assert=require('node:assert/strict');
class Storage {constructor(){this.map=new Map();this.fail=false;}get length(){return this.map.size;}key(i){return [...this.map.keys()][i]??null;}getItem(k){return this.map.get(k)??null;}setItem(k,v){if(this.fail&&k==='medcheck_doses')throw Error('quota');this.map.set(k,String(v));}removeItem(k){this.map.delete(k);}}
global.localStorage=new Storage();
const M=require('../js/medcheck-migrate.js');
const D=(days=0,h=9,m=0)=>{const d=new Date();d.setDate(d.getDate()+days);d.setHours(h,m,0,0);return +d;};
const day=(n)=>M.dateKey(D(n));
function reset(){global.localStorage=new Storage();}
const key=M.DOSES_KEY;
assert.equal(M.determineStatus(D(0,8),D(0,8,30)),'taken');
assert.equal(M.determineStatus(D(0,8),D(0,8,31)),'late');
assert.equal(M.determineStatus(D(0,8),null),'missed');
assert.equal(M.convertLegacy({date:day(-1),time:'08:30',medId:'a',taken:true}).doseSlot,'morning');
for(const [legacy,value,count] of [
 ['medcheck_history',[{medId:'A',time:D(-1),taken:true},{medId:'B',time:D(-1),taken:false}],2],
 ['medcheck_log',{[day(-1)]:{A:true,B:false}},2],
 ['medcheck_records',{records:[{medId:'A',time:D(-1),taken:true}]},1]
]){
 reset();localStorage.setItem(legacy,JSON.stringify(value));assert.equal(M.migrate().count,count);
 assert.ok(localStorage.getItem(M.BACKUP_KEY));assert.equal(localStorage.getItem(legacy),JSON.stringify(value));
 assert.equal(M.migrate().source,'v1');assert.equal(M.loadDoses().length,count);
}
reset(); const profiles={active:'me',list:{me:{history:{[day(-2)]:{total:3,done:2},[day(-91)]:{total:4,done:4}},done:{[day(-2)+'|morning']:1,[day(0)+'|morning']:1}},family:{history:{[day(-1)]:{total:2,done:2}},done:{}}}};
localStorage.setItem('medcheck_profiles',JSON.stringify(profiles));
assert.equal(M.migrate().count,6);M.setActiveProfile('me');
let rows=M.loadDoses();assert.equal(rows.length,4);assert.equal(rows.filter(x=>x.legacyAggregate&&x.medId==='').length,4);
assert.equal(rows.filter(x=>x.status==='missed').length,1);
M.setActiveProfile('family');assert.equal(M.loadDoses().length,2);
assert.equal(JSON.parse(localStorage.getItem(key)).meta.totalCount,6);
assert.equal(localStorage.getItem('medcheck_profiles'),JSON.stringify(profiles));
assert.ok(M.rollback());assert.equal(localStorage.getItem(key),null);
assert.ok(M.migrate().ok);M.setActiveProfile('me');
const slot={slot:'morning',time:'09:00',meds:[{id:'A',name:'약 A'},{id:'B',name:'약 B'}]};
assert.ok(M.syncSchedule('me',[slot],{morning:true},D(0,8)));
assert.equal(M.loadDoses(D(0,8)).filter(x=>x.medId).length,0);
assert.ok(M.markSlot('me','morning',slot.meds,'09:00',true,D(0,9,15)));
rows=M.loadDoses(D(0,9,15));assert.equal(rows.filter(x=>x.medId&&x.status==='taken').length,2);
assert.ok(M.markSlot('me','morning',slot.meds,'09:00',true,D(0,10)));
assert.equal(M.loadDoses(D(0,10)).find(x=>x.medId==='A').takenAt,D(0,9,15));
assert.ok(M.markSlot('me','morning',slot.meds,'09:00',false,D(0,9,20)));
assert.equal(M.loadDoses(D(0,9,20)).filter(x=>x.medId&&x.status==='pending').length,2);
assert.ok(M.markSlot('me','morning',slot.meds,'09:00',true,D(0,9,45)));
assert.ok(M.loadDoses(D(0,9,45)).filter(x=>x.medId).every(x=>x.status==='late'));
reset();M.setActiveProfile('me');M.migrate();
const future={slot:'dinner',time:'19:00',meds:[{id:'X',name:'X'}]};
M.syncSchedule('me',[future],{},D(0,18));
assert.equal(M.loadDoses(D(0,19,20))[0].status,'pending');
assert.equal(M.loadDoses(D(0,19,31))[0].status,'missed');
M.syncSchedule('me',[],{},D(0,20));
assert.equal(M.loadDoses(D(0,20))[0].status,'missed');
const after={slot:'morning',time:'08:00',meds:[{id:'Y',name:'Y'}]};
M.syncSchedule('me',[after],{},D(0,12));
assert.equal(M.loadDoses(D(0,22)).find(x=>x.medId==='Y').status,'pending');
const before=localStorage.getItem(key);localStorage.fail=true;
assert.equal(M.markSlot('me','morning',after.meds,'08:00',true,D(0,13)),false);
assert.equal(localStorage.getItem(key),before);
localStorage.fail=false;localStorage.setItem(key,'{"version":1,"doses":[{"bad":true}]}');
assert.equal(M.migrate().ok,false);assert.equal(M.loadDoses().length,0);assert.equal(localStorage.getItem(key),'{"version":1,"doses":[{"bad":true}]}');
reset();localStorage.setItem('filler','x'.repeat(2.6*1024*1024));assert.equal(M.migrate().ok,false);assert.equal(localStorage.getItem(key),null);
console.log('PASS: 4 legacy shapes, actual profiles and aggregate-only migration, rollback, active profile isolation, 90 day prune, timestamps/undo/duplicate, pending/overdue, storage failure and 5MiB guard');
