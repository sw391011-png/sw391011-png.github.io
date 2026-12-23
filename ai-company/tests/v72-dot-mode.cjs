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
async function test(name,f){await f();n++}
(async()=>{
  const commands=['안녕하세요','오늘 일정 취소해줘','설정 화면 수정해줘','피클한테 조사해줘','다이소 1위 알려줘','내일 오전 아홉 시 업무가 뭐야','랭킹킹 정리해줘','뭐 하고 있어?','결과물 보여줘','하상슈야 잘 들려?'];
  for(const input of commands)await test('Dot mode bypasses regex and Gemini: '+input,async()=>{
    const x=harness({'bridge/to-dot.json':{items:[]}});
    x.storage.set('aico72_dot_mode','1');
    x.a.jarvisSend(input);
    const p=x.a.jarvisPendingInfo();
    assert(p);assert.equal(p.target,'dot');assert.equal(p.type,'dot-question');assert.equal(p.original,input);
    assert.equal(p.makeTask,false);assert.equal(p.postRoom,false);assert.equal(x.calls.length,0);
    const out=await x.a.jarvisSubmitDot({...p,token:x.a.S.token});
    assert(out.bridge.id);assert.equal(x.read('bridge/to-dot.json').items.length,1);
    assert(out.bridge.instructions.endsWith(input));assert(out.bridge.instructions.includes('명령을 실행하거나 다른 업무를 생성하지 마세요'));
    assert.equal(out.bridge.title,input);assert.equal(x.calls.filter(c=>c.method==='PUT').length,1);
  });
  await test('Dot mode does not auto-submit even when auto send enabled',()=>{const x=harness();x.storage.set('aico72_dot_mode','1');x.storage.set('aico65_autosend','1');assert.equal(x.a.jarvisAutoSendOn(),false);assert.equal(x.a.jarvisAutoSendTry(),false)});
  await test('Default mode remains local',()=>{const x=harness();assert.equal(x.a.jarvisDotMode(),false);x.a.jarvisSend('오늘 일정');assert.equal(x.a.jarvisPendingInfo(),null)});
  await test('No write when not connected',async()=>{const x=harness();x.a.S.token='';x.storage.set('aico72_dot_mode','1');x.a.jarvisSend('안녕');assert.equal(x.a.jarvisPendingInfo(),null);assert.equal(x.calls.length,0)});
  const id='BR-20261223-001', t=Date.now();
  const req={id,from:'pickle',to:'dot',instructions:'[JARVIS_DOT_QUERY_V1]\n원문',status:'done'};
  const res={requestId:id,from:'dot',to:'pickle',status:'done',summary:'확인된 답변',recordedBy:'dot',sourceComment:'https://github.com/sw391011-png/aico-office/pull/8#issuecomment-123'};
  for(const sender of core.IDS)await test('result identity: '+sender,()=>{
    const a=harness().a;const b={dot:{items:[req]},results:{items:[{...res,from:sender}]}};
    const row=a.jarvisDotReceipt(b,{dot:{ok:true,at:t},results:{ok:true,at:t}},id);assert.equal(Boolean(row),sender==='dot');
  });
  for(const status of ['pending','in_progress','failed','blocked','waiting_human','in_review','cancelled','done'])await test('result requires complete request '+status,()=>{
    const a=harness().a;const b={dot:{items:[{...req,status}]},results:{items:[res]}};
    assert.equal(Boolean(a.jarvisDotReceipt(b,{dot:{ok:true,at:t},results:{ok:true,at:t}},id)),status==='done');
  });
  for(const [label,from,requestId,delta] of [['wrong id','dot','BR-20261223-002',0],['missing source','',id,0],['stale','dot',id,200000]])await test(label,()=>{const a=harness().a;assert.equal(a.jarvisDotReceipt({dot:{items:[req]},results:{items:[{...res,requestId,from,summary:'wrong'}]}},{dot:{ok:true,at:t},results:{ok:true,at:t-delta}},id),null)});
  console.log(n+' v72 Dot tests passed');
})().catch(e=>{console.error(e);process.exitCode=1})
