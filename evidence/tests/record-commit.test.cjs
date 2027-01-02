const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../store.js'),'utf8');
const app=fs.readFileSync(path.join(__dirname,'../app.js'),'utf8');
let checked=0;
function check(fn){fn();checked++}
function mock({fallback=false,failAt=Infinity,readError=false}={}){
  const cases=new Map([['c',{id:'c',events:[{id:'e',images:['old']}]}]]),imgs=new Map([['old',{id:'old',caseId:'c'}]]);
  const local=new Map();
  let calls=0;
  const db={transaction(names,mode){
    const copies={cases:new Map(cases),images:new Map(imgs)};let aborted=false,pending=0;
    const tr={error:null,abort(){if(aborted)return;aborted=true;queueMicrotask(()=>tr.onabort?.());}};
    const req=(f,write=false)=>{const r={};pending++;queueMicrotask(()=>{try{if(aborted)return;if(write&&++calls===failAt)throw Error('quota');if(!write&&readError)throw Error('read error');r.result=f();r.onsuccess?.();}catch(e){r.error=tr.error=e;r.onerror?.();tr.abort();}finally{pending--;}});return r;};
    tr.objectStore=name=>{const m=copies[name];return {add:r=>req(()=>{if(m.has(r.id))throw Error('duplicate');m.set(r.id,r);},true),put:r=>req(()=>m.set(r.id,r),true),delete:id=>req(()=>m.delete(id),true),getAll:()=>req(()=>Array.from(m.values())),index:()=>({getAll:id=>req(()=>Array.from(m.values()).filter(r=>r.caseId===id))})}};
    setImmediate(()=>{if(!aborted&&!pending){if(mode==='readwrite'){cases.clear();for(const e of copies.cases)cases.set(...e);imgs.clear();for(const e of copies.images)imgs.set(...e);}tr.oncomplete?.();}});
    return tr;
  }};
  const ctx={navigator:{},localStorage:{getItem:k=>local.get(k),setItem:(k,v)=>local.set(k,v)},indexedDB:fallback?null:{open(){const r={result:db};queueMicrotask(()=>r.onsuccess());return r;}}};
  ctx.window=ctx;vm.createContext(ctx);vm.runInContext(src,ctx);return {store:ctx.EBS,cases,imgs,local};
}
const next=(images=['new'])=>({id:'c',events:[{id:'e',images}]});
async function reject(p){await assert.rejects(p);checked++}
(async()=>{
  for(let i=0;i<100;i++){
    const m=mock();await m.store.init();
    await m.store.commitEvent(next(),[{id:'new',caseId:'c'}],['old']);
    check(()=>assert.equal(m.cases.get('c').events[0].images[0],'new'));
    check(()=>assert.equal(m.imgs.has('new'),true));check(()=>assert.equal(m.imgs.has('old'),false));
    for(const failAt of [1,2,3]){
      const f=mock({failAt});await f.store.init();
      await reject(f.store.commitEvent(next(),[{id:'new',caseId:'c'}],['old']));
      check(()=>assert.equal(f.cases.get('c').events[0].images[0],'old'));
      check(()=>assert.equal(f.imgs.has('new'),false));check(()=>assert.equal(f.imgs.has('old'),true));
    }
  }
  const shared=mock();await shared.store.init();await shared.store.commitEvent(next(['old']),[],['old']);
  check(()=>assert.equal(shared.imgs.has('old'),true));
  const dup=mock();await dup.store.init();await reject(dup.store.commitEvent(next(['old']),[{id:'old',caseId:'c'}],[]));check(()=>assert.equal(dup.imgs.size,1));
  const fallback=mock({fallback:true});await fallback.store.init();
  await reject(fallback.store.commitEvent(next(),[{id:'new'}],[]));await reject(fallback.store.commitEvent(next(['old']),[],[]));await reject(fallback.store.putImage({id:'new'}));
  await fallback.store.commitEvent(next([]),[],[]);check(()=>assert.equal(JSON.parse(fallback.local.get('evidencebox.cases.v1'))[0].id,'c'));
  const read=mock({readError:true});await read.store.init();await reject(read.store.getImages('c',true));const ignored=await read.store.getImages('c');check(()=>assert.equal(ignored.length,0));
  check(()=>assert.ok(app.includes('await STORE.commitEvent(next, added, removed);')));
  check(()=>assert.ok(app.indexOf('await STORE.commitEvent(next')<app.indexOf('state.cases = state.cases.map(function (item)')));
  check(()=>assert.ok(app.includes('getImages(c.id, true)')));
  check(()=>assert.ok(app.includes('사진 확인 필요')));
  check(()=>assert.ok(app.includes('첨부 사진 누락')));
  // Execute actual decoder function in isolation: no outbound URL should reach fetch.
  const snippet=app.slice(app.indexOf('function dataURLToBlob'),app.indexOf('  async function exportAll'));
  let fetchCount=0;
  const decoder=vm.runInNewContext(snippet+';dataURLToBlob',{fetch:async()=>{fetchCount++;return {ok:true,blob:()=>new Blob(['ok'])}}});
  for(const input of ['https://example.com/a','//example.com','file:///tmp/a','blob:a',null,'data:text/plain,hi'])await reject(decoder(input));
  check(()=>assert.equal(fetchCount,0));await decoder('data:image/png;base64,AAAA');check(()=>assert.equal(fetchCount,1));
  const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8'),sw=fs.readFileSync(path.join(__dirname,'../sw.js'),'utf8');
  for(const f of ['store','app'])check(()=>assert.ok(html.includes(f+'.js?v=1.1.2')&&sw.includes(f+'.js?v=1.1.2')));
  check(()=>assert.ok(html.includes('https://sw391011-png.github.io/evidence/')));
  console.log(checked+' assertions passed (transaction double, not live browser)');
})().catch(e=>{console.error(e);process.exitCode=1});
