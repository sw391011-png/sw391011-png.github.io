const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto').webcrypto;
const src=fs.readFileSync(path.join(__dirname,'..','app.js'),'utf8');
const core=require('../jarvis-core.js');
let passed=0;
function harness(initial={}){
  const files=new Map(Object.entries(initial).map(([k,v])=>[k,{text:typeof v==='string'?v:JSON.stringify(v),sha:'sha0'}]));
  const calls=[], storage=new Map();let conflict=null, onGet=null,omittedSha=false;
  const node={innerHTML:'',textContent:'',classList:{add(){},remove(){},toggle(){}}};
  const ctx={console,Date,URL,URLSearchParams,TextDecoder,TextEncoder,Uint32Array,Uint8Array,atob,btoa,crypto,location:{hostname:'localhost',protocol:'http:',search:'',hash:''},navigator:{},
    document:{readyState:'loading',addEventListener(){},getElementById(){return null},querySelector(){return null},querySelectorAll(){return[]}},
    window:{crypto,AicoJarvis:core,addEventListener(){}},localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},sessionStorage:{getItem(){return null},setItem(){}},setTimeout(){return 0},clearTimeout(){},setInterval(){return 0},clearInterval(){},
    fetch:async(url,opts)=>{
      const key=url.split('/contents/')[1]?.split('?')[0],method=opts.method||'GET';calls.push({key,method});let status=200,payload;
      if(method==='GET'){
        if(onGet)onGet(key);
        const f=files.get(key);if(!f){status=404;payload={message:'missing'};}else payload={sha:f.sha,content:Buffer.from(f.text).toString('base64')};
      }else if(method==='PUT'){
        const b=JSON.parse(opts.body);
        if(conflict&&conflict.key===key){const f=files.get(key);files.set(key,{sha:'conflict-sha',text:JSON.stringify(conflict.change(JSON.parse(f.text)))});conflict=null;status=409;payload={message:'conflict'};}
        else {const f=files.get(key);if(f&&f.sha!==b.sha){status=409;payload={message:'conflict'};}else{const sha='new'+calls.length;files.set(key,{sha,text:Buffer.from(b.content,'base64').toString('utf8')});payload=omittedSha?{}:{content:{sha}};}}
      }else throw Error('unexpected mock request '+method);
      return {status,ok:status>=200&&status<300,text:async()=>JSON.stringify(payload)};
    }};
  vm.runInNewContext(src,ctx,{filename:'app.js'});
  const a=ctx.window.__aico;assert(a);a.S.token='mock';
  return {a,calls,files,read:k=>JSON.parse(files.get(k).text),conflict:(key,change)=>conflict={key,change},onGet:f=>onGet=f,omitSha:()=>omittedSha=true,storage};
}
async function check(name,f){await f();passed++;console.log('PASS',name)}
const task={id:'T-001',title:'original',status:'planned'};
const event={id:'S-001',title:'test',start:'2026-12-23T09:00:00+09:00',durationMin:30};
const schedule={revision:1,events:[event],overrides:{}};
(async()=>{
 for(const [key,list,commit] of [['tasks.json','tasks','commitTasks'],['schedule.json','events','commitSchedule']]){
  for(const invalid of ['{broken',JSON.stringify({other:[]}),JSON.stringify({[list]:[null]}),JSON.stringify({[list]:[{id:'duplicate'},{id:'duplicate'}]})]){
   await check(key+' rejects invalid content',async()=>{const x=harness({[key]:invalid}); await assert.rejects(x.a[commit](d=>{d[list].push({id:'new'});return {changed:true}}),e=>e.code==='invalid-office-document');assert.equal(x.calls.filter(c=>c.method==='PUT').length,0);assert.equal(x.files.get(key).text,invalid);});
  }
  await check(key+' allows new file only after 404',async()=>{const x=harness();await x.a[commit](d=>{d[list].push({id:'new'});return {changed:true}});assert.equal(x.read(key)[list].length,1);});
  const orig=key==='tasks.json'?task:event;
  await check(key+' preserves unrelated field on concurrent change',async()=>{const x=harness({[key]:{[list]:[orig],custom:'original'}});x.conflict(key,d=>({...d,custom:'updated elsewhere'}));await x.a[commit](d=>{d[list].push({id:'new'});return {changed:true}});assert.equal(x.read(key).custom,'updated elsewhere');assert.equal(x.read(key)[list].length,2);});
  await check(key+' rejects write after token change',async()=>{const x=harness({[key]:{[list]:[orig]}});x.onGet(()=>x.a.S.token='other');await assert.rejects(x.a[commit](d=>{d[list].push({id:'new'});return {changed:true}}),e=>e.code==='connection-changed');assert.equal(x.calls.filter(c=>c.method==='PUT').length,0);});
 }
 await check('schedule done remains done when another device completed first',async()=>{const x=harness({'schedule.json':schedule});x.conflict('schedule.json',d=>({...d,overrides:{'2026-12-23':{'S-001':{done:true,doneAt:'existing-time'}}}}));await x.a.toggleScheduleDone('S-001','2026-12-23',true);assert.equal(x.read('schedule.json').overrides['2026-12-23']['S-001'].done,true);assert.equal(x.read('schedule.json').overrides['2026-12-23']['S-001'].doneAt,'existing-time');assert.equal(x.calls.filter(c=>c.method==='PUT').length,1);});
 await check('schedule explicit undo remains undone after conflict',async()=>{const done={...schedule,overrides:{'2026-12-23':{'S-001':{done:true,doneAt:'t',note:'preserve'}}}};const x=harness({'schedule.json':done});x.conflict('schedule.json',d=>({...d,overrides:{'2026-12-23':{'S-001':{note:'preserve'}}}}));await x.a.toggleScheduleDone('S-001','2026-12-23',false);assert.equal(x.read('schedule.json').overrides['2026-12-23']['S-001'].done,undefined);assert.equal(x.read('schedule.json').overrides['2026-12-23']['S-001'].note,'preserve');});
 await check('missing schedule row is not reported as saved',async()=>{const x=harness({'schedule.json':{events:[]}});await assert.rejects(x.a.toggleScheduleDone('S-999','2026-12-23',true),e=>e.code==='not-found');assert.equal(x.calls.filter(c=>c.method==='PUT').length,0);});
 await check('bridge reads only chosen target despite other files missing',async()=>{const x=harness({'bridge/to-muse.json':{schemaVersion:1,items:[]}});const out=await x.a.bridgeSend('muse','test');assert(core.requestId(out.item.id));assert.equal(x.calls.length,2);assert(x.calls.every(c=>c.key==='bridge/to-muse.json'));assert.equal(x.read('bridge/to-muse.json').items.length,1);});
 await check('target malformed is safely rejected',async()=>{const x=harness({'bridge/to-muse.json':'{bad'});await assert.rejects(x.a.bridgeSend('muse','test'));assert.equal(x.calls.filter(c=>c.method==='PUT').length,0);});
 await check('target missing is safely rejected',async()=>{const x=harness();await assert.rejects(x.a.bridgeSend('muse','test'));assert.equal(x.calls.filter(c=>c.method==='PUT').length,0);});
 await check('bridge 409 retry preserves concurrent requests',async()=>{const x=harness({'bridge/to-muse.json':{items:[]}});x.conflict('bridge/to-muse.json',d=>({...d,items:[{id:'BR-20261223-001',status:'pending'}]}));const out=await x.a.bridgeSend('muse','test');assert.equal(x.read('bridge/to-muse.json').items.length,2);assert.equal(x.read('bridge/to-muse.json').items[1].id,out.item.id);});
 await check('new IDs are unique across nine agents and understood by tracker',async()=>{const x=harness();const ids=x.a.BRIDGE_IDS.map(id=>x.a.nextBridgeId(id));assert.equal(new Set(ids).size,9);for(const id of ids){assert(core.requestId(id));assert.equal(core.exactId('상태 '+id),id);assert(Number.isSafeInteger(+id.split('-')[2]));}});
 await check('ambiguous write response is rejected, not blindly repeated',async()=>{const x=harness({'bridge/to-muse.json':{items:[]}});x.omitSha();await assert.rejects(x.a.bridgeSend('muse','test'));assert.equal(x.calls.filter(c=>c.method==='PUT').length,1);});
 await check('bridge token change is rejected before write',async()=>{const x=harness({'bridge/to-muse.json':{items:[]}});x.onGet(()=>x.a.S.token='other');await assert.rejects(x.a.bridgeSend('muse','test'));assert.equal(x.calls.filter(c=>c.method==='PUT').length,0);});
 console.log(passed+' regression tests passed');
})().catch(e=>{console.error(e);process.exitCode=1});
