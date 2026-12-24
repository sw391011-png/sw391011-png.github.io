// v80 검사: 📊 한도 현황 — 확인됨(VM 상태·이 기기 Gemini) / 추정(방 글) / 알 수 없음(외부 앱)을 나눠 보여 준다.
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto').webcrypto;
const src=fs.readFileSync(path.join(__dirname,'..','app.js'),'utf8');
const core=require('../jarvis-core.js');
const ticks=async(k=40)=>{for(let i=0;i<k;i++)await new Promise(r=>setImmediate(r));};
function fakeEl(id){return {id,value:'',textContent:'',innerHTML:'',hidden:false,checked:false,disabled:false,dataset:{},style:{},classList:{add(){},remove(){},toggle(){},contains(){return false}},setAttribute(){},getAttribute(){return null},removeAttribute(){},addEventListener(){},removeEventListener(){},focus(){},blur(){},appendChild(){},insertBefore(){},remove(){},scrollIntoView(){},querySelector(){return null},querySelectorAll(){return[]},closest(){return null},children:[],scrollTop:0,scrollHeight:0};}
function fakeGithub(){
  const files=new Map(),comments=new Map();let sha=0,cid=1000;
  const b64=s=>Buffer.from(s,'utf8').toString('base64');
  files.set('tasks.json',{text:JSON.stringify({version:1,revision:1,orchestrator:'muse',tasks:[]}),sha:'s0'});
  for(const m of ['pickle','hark','grok','muse','claude','antigravity','bird','dot','duet'])files.set('bridge/to-'+m+'.json',{text:JSON.stringify({version:1,to:m,items:[]}),sha:'b'+m});
  function res(status,obj){return {status,ok:status<300,text:async()=>obj==null?'':JSON.stringify(obj)};}
  const log=[];
  async function fetch(url,opts={}){
    const u=new URL(url),p=decodeURIComponent(u.pathname),method=opts.method||'GET',body=opts.body?JSON.parse(opts.body):null;
    log.push(method+' '+p);
    let m=/^\/repos\/[^/]+\/[^/]+\/contents\/(.+)$/.exec(p);
    if(m){const f=m[1];if(method==='GET'){const x=files.get(f);if(!x)return res(404,{message:'Not Found'});return res(200,{content:b64(x.text),encoding:'base64',sha:x.sha,path:f});}
      if(method==='PUT'){const x=files.get(f);if(x&&body.sha!==x.sha)return res(409,{message:'conflict'});if(!x&&body.sha)return res(409,{message:'conflict'});const ns='s'+(++sha);files.set(f,{text:Buffer.from(body.content,'base64').toString('utf8'),sha:ns});return res(x?200:201,{content:{sha:ns,path:f}});}}
    m=/^\/repos\/[^/]+\/[^/]+\/issues\/(\d+)\/comments$/.exec(p);
    if(m){const n=+m[1];const list=comments.get(n)||[];comments.set(n,list);
      if(method==='POST'){const c={id:++cid,body:body.body,created_at:new Date().toISOString(),user:{login:'sw391011-png'}};list.push(c);return res(201,c);}
      return res(200,list);}
    if(p==='/user')return res(200,{login:'sw391011-png'});
    return res(404,{message:'nf '+p});
  }
  return {files,comments,fetch,log,json:f=>JSON.parse(files.get(f).text)};
}
function app({store={},gem=null}={}){
  const g=fakeGithub(),storage=new Map(Object.entries(store)),els=new Map(),printed=[];
  class Utter{constructor(t){this.text=t;}}
  const synth={speaking:false,pending:false,cancel(){},getVoices(){return[]},speak(){}};
  const doc={readyState:'loading',hidden:false,addEventListener(){},body:fakeEl('body'),getElementById(id){if(!els.has(id))els.set(id,fakeEl(id));return els.get(id);},querySelector(){return null},querySelectorAll(){return[]},createElement(){const e=fakeEl('x');printed.push(e);return e;},activeElement:null};
  const win={crypto,AicoJarvis:core,addEventListener(){},scrollTo(){},speechSynthesis:synth,SpeechSynthesisUtterance:Utter};
  const ctx={console,Date,URL,URLSearchParams,TextDecoder,TextEncoder,Uint32Array,Uint8Array,atob,btoa,crypto,AbortController,
    location:{hostname:'localhost',protocol:'http:',search:'',hash:''},navigator:{},document:doc,window:win,
    localStorage:{getItem:k=>storage.has(k)?storage.get(k):null,setItem:(k,v)=>storage.set(k,v)},sessionStorage:{getItem(){return null},setItem(){}},
    setTimeout,clearTimeout,setInterval:()=>1,clearInterval(){},
    fetch:async(url,opts)=>{if(/generativelanguage/.test(url))return gem?gem(url,opts):{ok:false,status:404,text:async()=>'{}'};return g.fetch(url,opts);}};
  vm.runInNewContext(src,ctx,{filename:'app.js'});
  const a=ctx.window.__aico;a.S.token='tok';a.S.jarvisOpen=true;a.S.rooms=[{number:1,title:'랭킹킹방'},{number:2,title:'동화방'},{number:3,title:'잡담방'}];
  return {a,g,storage,els,printed};
}
let n=0;async function test(name,f){try{await f();n++;}catch(e){console.error('FAIL '+name);throw e;}}
const now=()=>new Date().toISOString();
(async()=>{
  await test('VM 상태: 쉬는 멤버는 ✅ 확인됨, 외부 멤버는 ❔',()=>{
    const x=app();x.a.S.status={gpt:'vacation',reason:'Codex 로그인 실패',claude:'active',gemini:'active',worker:{status:'running'},members:{'클로드':{status:'idle',last_activity_at:now()}}};
    const rows=x.a.limitRows();const g=r=>rows.find(z=>z.id===r);
    assert.equal(g('bird').src,'✅');assert.equal(g('bird').tone,'bad');assert.match(g('bird').state,/쉬는 중/);
    assert.equal(g('claude').state,'사용 가능');assert.equal(g('muse').state,'사용 가능');
    for(const m of ['pickle','hark','grok']){assert.equal(g(m).src,'❔');assert.match(g(m).state,/확인할 방법이 없어요/);}
    assert.equal(rows.length,9);
  });
  await test('방 글 신호: 한도 안내는 🔎 추정, 오늘 답한 수, 영상 클립 소진',async()=>{
    const x=app();x.a.S.status={gpt:'active',claude:'active',gemini:'active'};
    x.g.comments.set(1,[{body:'[from:으악이] 제미나이가 지금 답을 못 해요(사유: 한도 초과)',created_at:now()},{body:'[from:클로드] 초안이에요',created_at:now()},{body:'[from:클로드] 고쳤어요',created_at:now()}]);
    x.g.comments.set(2,[{body:'[from:으악이] 나무도령 클립 1/6 생성이 주간 영상 한도 소진으로 막혔어요.',created_at:now()}]);
    await x.a.limitScan(true);
    const rows=x.a.limitRows(),g=r=>rows.find(z=>z.id===r);
    assert.equal(g('antigravity').src,'🔎');assert.match(g('antigravity').state,/한도 신호/);
    assert.equal(g('claude').today,2);assert.equal(g('video').src,'🔎');assert.match(g('video').state,/소진 신호/);
  });
  await test('자비스 두뇌(Gemini): 이 기기의 호출 결과로 한도 넘음·정상 표시',()=>{
    const x=app({store:{aico67_gemini_key:'AIzaKEY_1234567890abcd'}});
    x.a.geminiUsageNote(false,'gemini-3.8-flash',429);let g=x.a.limitRows().find(r=>r.id==='gemini-key');assert.match(g.state,/무료 한도 넘음/);assert.equal(g.tone,'bad');assert.equal(g.today,1);
    x.a.geminiUsageNote(true,'gemini-3.7-flash',200);g=x.a.limitRows().find(r=>r.id==='gemini-key');assert.match(g.state,/정상/);assert.equal(g.today,2);
    const y=app();assert.match(y.a.limitRows().find(r=>r.id==='gemini-key').state,/키 없음/);
  });
  await test('화면: 범례와 함께 그리고, 남은 양 숫자는 만들어 내지 않음',()=>{
    const x=app();x.a.S.status={gpt:'active',claude:'active',gemini:'active'};x.a.renderLimitBoard();
    const h=x.els.get('limitBoard').innerHTML;assert.match(h,/📊 한도 현황/);assert.match(h,/✅ 확인됨/);assert.match(h,/🔎 추정/);assert.match(h,/❔ 알 수 없음/);assert.match(h,/남은 양 숫자는/);
    assert.equal(x.els.get('limitBoard').hidden,false);
  });
  await test('연결 전엔 숨김',()=>{const x=app();x.a.S.token='';x.a.renderLimitBoard();assert.equal(x.els.get('limitBoard').hidden,true);});
  console.log(n+' v80 limit-board tests passed');
})().catch(e=>{console.error(e);process.exit(1);});
