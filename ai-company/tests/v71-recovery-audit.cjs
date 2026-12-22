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
const totals={total:0,pass:0,fail:0}, groups={};
async function test(g,label,fn){totals.total++;const x=groups[g]??={pass:0,fail:0,examples:[]};try{await fn();x.pass++;totals.pass++}catch(e){x.fail++;totals.fail++;if(x.examples.length<2)x.examples.push({label,actual:e.message.slice(0,250)})}}
(async()=>{
 for(const target of core.IDS){
  await test('partial-response-detected',target,async()=>{const k='bridge/to-'+target+'.json',x=harness({[k]:{items:[]},'tasks.json':'{malformed'});const r=await x.a.jarvisDeliver(target,'업무 지시',{makeTask:true,postRoom:false,room:null});assert(r.bridge.id);assert.equal(r.task,'');assert.equal(r.errs.length,1);assert.equal(x.read(k).items.length,1);});
  await test('manual-retry-no-idempotency',target,async()=>{const k='bridge/to-'+target+'.json',x=harness({[k]:{items:[]},'tasks.json':'{malformed'});const args={makeTask:true,postRoom:false,room:null};const r=await x.a.jarvisDeliver(target,'업무 지시',args);assert(r.errs.length);x.files.set('tasks.json',{text:JSON.stringify({tasks:[]}),sha:'fixed'});await x.a.jarvisDeliver(target,'업무 지시',args);assert.equal(x.read(k).items.length,1);});
 }
 for(const [suffix,mode] of [['app.js?v=71','script'],['style.css?v=69','style'],['jarvis-core.js?v=71','script'],['icon-192.png','image'],['manifest.webmanifest','manifest'],['review-patch.js?v=58','script'],['story.js?v=57','script'],['jarvis.webmanifest','manifest']]){
  await test('offline-missing-asset',suffix,async()=>{const handlers={};const cachedIndex={type:'text/html'};const ctx={URL,Response,location:{origin:'https://example.invalid'},self:{registration:{scope:'https://example.invalid/ai-company/'},addEventListener:(name,fn)=>handlers[name]=fn},caches:{match:async key=>key==='index.html'?cachedIndex:undefined},fetch:async()=>{throw Error('offline')}};vm.runInNewContext(fs.readFileSync(path.join(__dirname,'..','sw.js'),'utf8'),ctx);let resp;handlers.fetch({request:{url:'https://example.invalid/ai-company/'+suffix,method:'GET',destination:mode,mode:'cors'},respondWith:p=>resp=p});const r=await resp;assert.equal(r.status,503);assert.equal(r.headers.get('Content-Type'),'text/plain')});
 }
 await test('offline-navigation-fallback','document',async()=>{const handlers={},cachedIndex={type:'text/html'};const ctx={URL,Response,location:{origin:'https://example.invalid'},self:{registration:{scope:'https://example.invalid/ai-company/'},addEventListener:(n,f)=>handlers[n]=f},caches:{match:async key=>key==='index.html'?cachedIndex:undefined},fetch:async()=>{throw Error('offline')}};vm.runInNewContext(fs.readFileSync(path.join(__dirname,'..','sw.js'),'utf8'),ctx);let resp;handlers.fetch({request:{url:'https://example.invalid/ai-company/',method:'GET',destination:'document',mode:'navigate'},respondWith:p=>resp=p});assert.equal((await resp).type,'text/html')});
 console.log(JSON.stringify({totals,groups},null,2));if(totals.fail)process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1})
