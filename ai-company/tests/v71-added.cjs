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
let n=0;
async function test(name,fn){await fn();n++;}
(async()=>{
 for(const target of core.IDS){
  const key='bridge/to-'+target+'.json', opts={makeTask:false,postRoom:false,room:null};
  await test('ambiguous successful write reconciled: '+target,async()=>{const x=harness({[key]:{items:[]}});x.omitSha();await assert.rejects(x.a.jarvisDeliver(target,'work',opts),e=>e.bridgeUncertain);const out=await x.a.jarvisDeliver(target,'work',opts);assert.equal(x.read(key).items.length,1);assert.equal(out.bridge.id,x.read(key).items[0].id);});
  await test('ambiguous missing receipt not replayed: '+target,async()=>{const x=harness({[key]:{items:[]}});x.omitSha();await assert.rejects(x.a.jarvisDeliver(target,'work',opts));x.files.set(key,{text:'{"items":[]}',sha:'vm-removed'});await assert.rejects(x.a.jarvisDeliver(target,'work',opts),e=>e.bridgeUncertain);assert.equal(x.read(key).items.length,0);assert.equal(x.calls.filter(c=>c.method==='PUT').length,1)});
  await test('separate successes are not deduplicated: '+target,async()=>{const x=harness({[key]:{items:[]}});const a=await x.a.jarvisDeliver(target,'work',opts),b=await x.a.jarvisDeliver(target,'work',opts);assert.notEqual(a.bridge.id,b.bridge.id);assert.equal(x.read(key).items.length,2)});
  await test('concurrent identical delivery shares receipt: '+target,async()=>{const x=harness({[key]:{items:[]}});const [a,b]=await Promise.all([x.a.jarvisDeliver(target,'work',opts),x.a.jarvisDeliver(target,'work',opts)]);assert.equal(a.bridge.id,b.bridge.id);assert.equal(x.read(key).items.length,1)});
 }
 const a=harness().a;
 for(const text of ['업무 화면 열어줘','일정 화면 보여줘','결과물 탭','멤버 화면 열기','설정 화면','단톡 화면'])await test('navigation still works: '+text,()=>assert.equal(a.jarvisClassify(text,true).kind,'move'));
 for(const text of ['오늘 일정','오늘 일정 확인해줘','스케줄 알려줘','최근 결과물 보여줘','업무현황 어때','막힌 일 뭐야'])await test('read still works: '+text,()=>assert(core.readQuery(text)));
 for(const path of ['artifacts/.env','muse/secret-folder/note.md','attachments/token.json','artifacts/../private.md','work/credentials/report.md','artifacts/a%2fb.md','artifacts/hidden.key','hark/.git/config'])await test('unsafe file hidden: '+path,()=>{assert.equal(a.artNormPath(path),'');assert.equal(core.resultFiles({files:[path]}).length,0)});
 for(const value of ['2026-12-23T01:59:60+09:00','2026-12-23T10:60:00+09:00','2026-02-29T01:00:00Z','2026-12-23T10:20:00+29:00'])await test('invalid ISO: '+value,()=>assert.equal(a.parseIsoWall(value),null));
 for(const text of ['2026년 2월 30일 오전 9시 회의','2026-12-23 내일 09:30 회의','오후 15시 회의','25:10 회의','오전 9시 60분 회의'])await test('invalid NLP requires correction: '+text,()=>assert(a.parseScheduleSentence(text,'2026-12-23').error));
 await test('valid 9시 30분부터',()=>assert.equal(a.parseScheduleSentence('오전 9시 30분부터 1시간 회의','2026-12-23').start,'09:30'));
 console.log(n+' additional v71 tests passed');
})().catch(e=>{console.error(e);process.exitCode=1})
