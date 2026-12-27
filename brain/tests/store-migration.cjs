'use strict';
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const ROOT = path.join(__dirname, '..');
const today = new Date(2026,11,25,14,0).getTime();
const ts = (n = 0, h=10, m=0) => new Date(2026,11,25+n,h,m).getTime();
const key = n => {
  const d = new Date(2026,11,25+n);
  return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
};
const repr = (o) => JSON.parse(JSON.stringify(o));
function setup(entries={}, fail) {
  const backing = new Map(Object.entries(entries)), events=[], logs=[];
  let failure=fail;
  const storage = {
    get length(){return backing.size;}, key(i){return [...backing.keys()][i] ?? null;},
    getItem(k){return backing.has(k)?backing.get(k):null;},
    setItem(k,v){if(failure && failure(k,String(v))) throw Error('simulated quota'); backing.set(k,String(v));},
    removeItem(k){backing.delete(k);}
  };
  class FixedDate extends Date { static now(){return today;} }
  const ctx = vm.createContext({ Date: FixedDate, localStorage:storage, console:{info:s=>logs.push(s)},
    CustomEvent: class { constructor(type){this.type=type;} },
    document:{readyState:'loading',addEventListener(){},dispatchEvent:e=>events.push(e.type)} });
  // No browser DOM initialization; explicit migration simulates the boot call.
  for(const f of ['brain-migrate.js','brain-history-store.js']) vm.runInContext(fs.readFileSync(path.join(ROOT,'js',f),'utf8'),ctx,{filename:f});
  return {M:ctx.BrainMigrate,S:ctx.BrainStore,storage,events,logs,disableFailure:()=>{failure=null;}};
}
let checks=0;
function test(name,fn){fn();checks++;console.log('PASS',name);}
const old = (day, score, opts={}) => ({ts:ts(day),date:key(day),score,mode:'quick',grade:'ignored',r:82,w:76,s:91,t:null,p:null,rt:310,ver:3,dev:'m',q:'ok',extras:[],tags:['Sleep','  COF FEE!  ','수 면!'],...opts});
test('deployed legacy migration keeps first daily representative and retests, raw backup exact',()=>{
  const legacy=JSON.stringify({v:1,runs:[old(-2,60),old(0,51),old(0,98,{ts:ts(0,12),mode:'full',t:77,p:88,go:81,extras:['go']}),old(-1,90)]});
  const {M,S,storage,logs}=setup({brain_state_v1:legacy});
  const migrated=M.migrate();
  assert.equal(migrated.ok,true);assert.equal(migrated.migrated,true);
  const h=S.loadHistory();
  assert.equal(h.version,1);assert.equal(h.meta.totalCount,3);assert.equal(h.meta.totalRuns,4);
  assert.equal(h.records[key(0)].score,51);assert.equal(h.records[key(0)].attempts[0].score,98);
  const daily=h.records[key(0)];
  assert.deepEqual(repr(daily.metrics),{reaction:82,memory:76,focus:91});
  assert.deepEqual(repr(daily.tags),['sleep','coffee','수면']);
  assert.equal(daily.legacy.rt,310);assert.equal(daily.device,'mobile');
  assert.equal(daily.timeSlot,'morning');assert.equal(h.meta.streakCurrent,3);
  assert.equal(h.meta.streakBest,3);assert.equal(h.meta.firstRecord,key(-2));assert.equal(h.meta.lastRecord,key(0));
  assert.equal(storage.getItem('brain_state_v1'),null);
  const backup=storage.getItem(M.BACKUP_KEY);
  assert.equal(JSON.parse(backup).legacy,legacy);
  assert.equal(logs.length,1);assert.match(logs[0],/3건/);
  assert.equal(M.migrate().migrated,false);assert.equal(storage.getItem(M.BACKUP_KEY),backup);
  const flat=S.getRuns().map(S.toLegacy);assert.equal(flat.length,4);assert.equal(flat[2].score,51);assert.equal(flat[2].t,null);assert.equal(flat[3].t,77);assert.equal(flat[3].extras[0],'go');assert.equal(flat[2].rt,310);
});
test('A array, B date map, C history wrapper, D v1, actual runs shape; no fabricated metrics',()=>{
  const row={timestamp:ts(0,19),score:75,metrics:{rt:82,workingMemory:91,focus:0,time:null},tags:['A-! b','a b','123456789012345678901234']};
  const shapes = [[row], {[key(0)]:row}, {history:[row]}, {version:1,records:{[key(0)]:row},meta:{}},{v:1,runs:[row]}];
  for(const data of shapes) {
    const {M,S}=setup({brain_history:JSON.stringify(data)});const h=S.loadHistory(),r=h.records[key(0)];
    assert.equal(r.score,75);assert.equal(r.grade,'clear');assert.equal(r.timeSlot,'evening');
    assert.deepEqual(repr(r.metrics),{reaction:82,memory:91,focus:0});
    assert.deepEqual(repr(r.tags),['ab','12345678901234567890']);
    assert.equal(M.gradeOf(90),'full');assert.equal(M.gradeOf(55),'normal');assert.equal(M.gradeOf(35),'cloudy');assert.equal(M.gradeOf(34),'drain');
  }
  const {S}=setup({brain_history:JSON.stringify({[key(0)]:{score:60}})});
  const r=S.getByDate(key(0));assert.equal(r.timeUnknown,true);assert.equal(r.timeSlot,null);assert.deepEqual(repr(r.metrics),{});
});
test('rolling inclusive 90 calendar days, future filtered, streak from yesterday',()=>{
  const rows=[old(-90,10),old(-89,20),old(-88,30),old(-3,40),old(-2,70),old(-1,80),old(1,99)];
  const {S,M}=setup({brain_state_v1:JSON.stringify({runs:rows})});
  const h=S.loadHistory();
  assert.equal(h.meta.totalCount,5);assert.equal(h.meta.firstRecord,key(-89));
  assert.equal(h.meta.streakCurrent,3);assert.equal(h.meta.streakBest,3);
  assert.equal(h.records[key(-90)],undefined);assert.equal(h.records[key(1)],undefined);
  assert.equal(S.getRecent(7).length,3);assert.equal(S.getRecent(0).length,0);
  assert.equal(M.computeStreakCurrent(h.records,key(0)),3);
  assert.equal(M.computeStreakCurrent(h.records,key(1)),0);
  assert.equal(M.dateKey('2026-02-30'),null);assert.equal(M.shiftKey('2024-03-01',-1),'2024-02-29');
  for(const [h,slot] of [[4,'night'],[5,'morning'],[11,'morning'],[12,'afternoon'],[17,'afternoon'],[18,'evening'],[21,'evening'],[22,'night']])assert.equal(M.inferTimeSlot(ts(0,h)),slot);
});
test('already canonical is authoritative; stale legacy does not resurrect',()=>{
  const canonical={version:1,records:{},meta:{}};
  const {S,M,storage}=setup({brain_history:JSON.stringify(canonical),brain_state_v1:JSON.stringify({runs:[old(-1,78)]})});
  assert.equal(S.loadHistory().meta.totalCount,0);assert.equal(M.migrate().migrated,false);
  assert.equal(S.clearAll(),true);assert.equal(storage.getItem(M.LEGACY_KEY),null);assert.equal(storage.getItem(M.BACKUP_KEY),null);
});
test('backup rollback exact then explicit removeToday prevents migration resurrection',()=>{
  const original=JSON.stringify({history:[old(-1,43),old(0,89)]});
  const {M,S,storage,events}=setup({brain_history:original});assert.equal(M.migrate().migrated,true);
  assert.equal(M.rollback(),true);assert.equal(storage.getItem(M.HISTORY_KEY),original);
  assert.equal(M.migrate().migrated,true);assert.equal(S.removeToday(),true);
  assert.equal(S.getByDate(key(0)),null);assert.equal(S.getRecent().length,1);assert.equal(M.rollback(),false);
  assert.equal(storage.getItem(M.BACKUP_KEY),null);assert.equal(events.at(-1),'brain:history-changed');
});
test('near quota and post-backup write error preserve raw bytes and never claim save',()=>{
  const raw=JSON.stringify({v:1,runs:[old(0,77)]});
  for(const mode of ['budget','write']){
    const env=setup({brain_state_v1:raw,...(mode==='budget'?{unrelated:'x'.repeat(2.62*1024*1024|0)}:{})},mode==='write'?(k=>k==='brain_history'):null);
    const {M,S,storage,events}=env;
    const result=M.migrate();
    assert.equal(result.ok,false);assert.equal(result.history.meta.totalCount,1);
    assert.equal(storage.getItem(M.LEGACY_KEY),raw);assert.equal(storage.getItem(M.HISTORY_KEY),null);assert.equal(storage.getItem(M.BACKUP_KEY),null);
    assert.equal(S.upsertToday(old(0,92,{ts:ts(0,13)})),false);assert.equal(events.length,0);
  }
});
test('unrecognized or damaged storage not silently wiped; intentional clear allowed',()=>{
  const {M,S,storage}=setup({brain_history:'{bad',brain_state_v1:JSON.stringify({runs:[old(-1,70)]})});
  assert.equal(M.migrate().ok,false);assert.equal(S.loadHistory().meta.totalCount,1);
  assert.equal(S.upsertToday(old(0,90)),false);assert.equal(storage.getItem(M.HISTORY_KEY),'{bad');
  assert.equal(S.clearAll(),true);assert.equal(S.loadHistory().meta.totalCount,0);assert.equal(storage.getItem(M.BACKUP_KEY),null);
});
test('actual upsert/import event, v3 roundtrip and duplicate timestamp merge',()=>{
  const {S,M,storage,events}=setup();
  assert.equal(S.upsertToday(old(0,75)),true);
  assert.equal(S.upsertToday(old(0,98,{ts:ts(0,11)})),true);
  assert.equal(S.getByDate(key(0)).score,75);
  const exported={app:'brain',v:3,runs:S.getRuns().map(S.toLegacy)};
  assert.equal(S.prepareImport(exported).meta.totalRuns,2);
  assert.equal(S.importHistory(exported),true);assert.equal(S.getRuns().length,2);
  assert.equal(S.importHistory({history:[old(-1,80),old(-100,99)]}),true);
  assert.equal(S.getRecent().length,2);assert.equal(S.loadHistory().meta.totalRuns,3);
  assert.equal(events.filter(e=>e==='brain:history-changed').length,4);
  assert.equal(S.upsertToday(old(-1,92)),false);assert.equal(S.importHistory({foo:'bar'}),false);
  assert.equal(events.length,4);
  assert.equal(S.clearAll(),true);assert.equal(S.getRuns().length,0);
  assert.equal(storage.getItem(M.LEGACY_KEY),null);assert.equal(storage.getItem(M.BACKUP_KEY),null);
});
test('400-run cap preserves first daily representative; normalization idempotent',()=>{
  const rows=[];
  for(let i=0;i<450;i++) rows.push(old(0,i===0?27:99,{ts:ts(0,10)+i}));
  const {S,storage,M}=setup({brain_state_v1:JSON.stringify({runs:rows})});
  const h=S.loadHistory();assert.equal(h.meta.totalRuns,400);assert.equal(h.meta.totalCount,1);assert.equal(h.records[key(0)].score,27);
  const before=storage.getItem(M.HISTORY_KEY);S.loadHistory();assert.equal(storage.getItem(M.HISTORY_KEY),before);
});
test('damaged v1 is recoverable read-only; never rewrite damaged original',()=>{const raw=JSON.stringify({version:1,records:{[key(0)]:old(0,70),[key(-1)]:{score:'bad'}}});const {M,S,storage}=setup({brain_history:raw});assert.equal(M.migrate().ok,false);assert.equal(S.loadHistory().meta.totalCount,1);assert.equal(storage.getItem('brain_history'),raw);assert.equal(S.upsertToday(old(0,88,{ts:ts(0,11)})),false);assert.equal(storage.getItem('brain_history'),raw);});
console.log('TOTAL',checks,'store scenarios passed');
