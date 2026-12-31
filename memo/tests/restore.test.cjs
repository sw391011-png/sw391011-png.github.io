/* Node-only regression with transactional IndexedDB double; no actual user storage. */
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const read = f => fs.readFileSync(path.join(__dirname,'..',f),'utf8');
let checks=0;
function check(fn){fn();checks++}
function mock(source, initial = [], failAt = Infinity) {
  const notes = new Map(initial.map(n=>[n.id,n]));
  let writes=0;
  const database = {transaction() {
    const staged = new Map(notes);
    let ended=false;
    const t = {error:null,abort() {ended=true; queueMicrotask(()=>t.onabort?.());}};
    const req = action => {
      const r={};
      queueMicrotask(()=>{
        if(ended)return;
        try {r.result=action();r.onsuccess?.();}
        catch(e){t.error=e; r.error=e; r.onerror?.(); if(!ended){t.onerror?.();t.abort();}}
      });
      return r;
    };
    const write = (note, add) => req(()=>{
      if(++writes===failAt)throw Error('simulated quota error');
      if(add&&staged.has(note.id))throw Error('duplicate key');
      staged.set(note.id,note);
    });
    t.objectStore=()=>({
      get:id=>req(()=>staged.get(id)),
      put:n=>write(n,false),
      add:n=>write(n,true),
      getAllKeys:()=>req(()=>Array.from(staged.keys())),
      getAll:()=>req(()=>Array.from(staged.values()))
    });
    setImmediate(()=>{if(!ended){notes.clear();for(const [k,v] of staged)notes.set(k,v);t.oncomplete?.();}});
    return t;
  }};
  const ctx={Blob,Uint8Array,atob,console,indexedDB:{open(){const r={result:database};queueMicrotask(()=>r.onsuccess());return r;}}, navigator:{}, Date:class extends Date{static now(){return 1000;}}};
  ctx.window=ctx; vm.createContext(ctx); vm.runInContext(source,ctx);
  return {db:ctx.VNDB,notes};
}
const payload=notes=>({app:'voicenote',version:1,notes});
const note=(id, title=id,extra={})=>({id,title,transcript:'원문',tags:['태그'],summary:{headline:'요약',facts:{date:['오늘']}},...extra});
(async()=>{
  const {db,notes}=mock(read('db.js'),[note('original','보존'),note('original-copy-1','보존2')]);
  const r=await db.importJSON(payload([note('original','복원1'),note('original','복원2'),note('new')]));
  check(()=>assert.equal(r.total,3));check(()=>assert.equal(r.added,1));check(()=>assert.equal(r.updated,2));
  check(()=>assert.equal(notes.size,5));check(()=>assert.equal(notes.get('original').title,'보존'));check(()=>assert.equal(notes.get('original-copy-1').title,'보존2'));
  check(()=>assert.equal(notes.get('original-copy-2').title,'복원1 (복원)'));check(()=>assert.equal(notes.get('original-copy-3').title,'복원2 (복원)'));
  const backup = note('audio','녹음',{audio:{mime:'audio/webm;codecs=opus',data:'AAH+/w=='}});
  await db.importJSON(payload([backup]));
  check(()=>assert.equal(notes.get('audio').audio.size,4));
  const actualBytes=Array.from(new Uint8Array(await notes.get('audio').audio.arrayBuffer()));
  check(()=>assert.deepEqual(actualBytes,[0,1,254,255]));
  check(()=>assert.equal(notes.get('audio').audio.type,'audio/webm;codecs=opus'));
  const empty=await db.importJSON(payload([]));check(()=>assert.equal(empty.total,0));
  const invalids=[null,{},note('', 'x'),note(123),note('x','x',{tags:'not-array'}),note('x','x',{points:[null]}),note('x','x',{transcript:17}),note('x','x',{summary:{facts:{date:'bad'}}}),note('x','x',{audio:{data:'!'}}),note('x','x',{audio:{data:'AA=A'}}),note('x','x',{durationMs:-1}),note('x','x',{lines:[{text:'test',at:-1}]}),note('x','x',{audio:{data:'AAAA',mime:42}})];
  for(const bad of invalids){
    const count=notes.size;
    await assert.rejects(db.importJSON(payload([note('must-not-save'),bad])));
    checks++;check(()=>assert.equal(notes.size,count));check(()=>assert.equal(notes.has('must-not-save'),false));
  }
  await assert.rejects(db.importJSON({...payload([note('future')]),version:2}));checks++;
  const failed=mock(read('db.js'),[note('existing')],2);
  await assert.rejects(failed.db.importJSON(payload([note('a'),note('b')])));checks++;
  check(()=>assert.equal(failed.notes.size,1));check(()=>assert.equal(failed.notes.has('existing'),true));
  // A fixed clock reproduced the previous same-ID, same-millisecond overwrite.
  for(let i=0;i<20;i++){
    const original=note('same','first');
    const trial=mock(read('db.js'),[original]);
    const bundle=Array.from({length:50},(_,j)=>note('same','복원 '+j));
    const out=await trial.db.importJSON(payload(bundle));
    check(()=>assert.equal(trial.notes.size,51));check(()=>assert.equal(out.updated,50));
    for(let j=0;j<50;j++)check(()=>assert.equal(trial.notes.get('same-copy-'+(j+1)).title,'복원 '+j+' (복원)'));
  }
  const app=read('app.js'),html=read('index.html'),sw=read('sw.js');
  check(()=>assert.ok(app.includes('data-id="${escapeHtml(n.id)}"')));
  check(()=>assert.ok(app.includes("${escapeHtml(x.kind || '')}")));
  for(const asset of ['style.css','sum.js','db.js','app.js']){
    const src=html.match(new RegExp('(?:src|href)="\\./('+asset.replace('.','\\.')+'\\?v=[^"]+)"'))[1];
    check(()=>assert.ok(sw.includes("'./"+src+"'")));
  }
  check(()=>assert.ok(html.includes('noindex, follow')));
  check(()=>assert.ok(html.includes('https://sw391011-png.github.io/memo/')));
  console.log(checks+' assertions passed (transaction double; no live browser)');
})().catch(e=>{console.error(e);process.exitCode=1});
