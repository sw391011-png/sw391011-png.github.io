// v79 검사: 👥 전원 협업 작전 — 7명 역할 나누기, 한 번에 시작, 외부 멤버 다리·짝꿍, 지킴이(다시 부르기·이어받기·최종본).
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
(async()=>{
  await test('기본은 전원 협업, 한 명만 콕 집으면 한 명',()=>{
    const x=app();assert.equal(x.a.jarvisTeamOn(),true);
    for(const t of ['클로드한테만 시켜','GPT 혼자 해 줘','제미나이에게만 보내'])assert.equal(x.a.jarvisSingleAsk(t),true,t);
    for(const t of ['랭킹킹 다이소 페이지 만들어 줘','동화 대본 써 줘'])assert.equal(x.a.jarvisSingleAsk(t),false,t);
  });
  await test('기본 역할표: 7명 모두 맡을 일이 있음(동화·사이트·일반)',()=>{
    const x=app();for(const t of ['동화 대본 써 줘','랭킹킹 페이지 고쳐 줘','연말 이벤트 기획해 줘']){const r=x.a.jarvisTeamTemplate(t);for(const m of x.a.TEAM_ORDER)assert(r[m]&&r[m].length>4,t+' '+m);}
  });
  await test('Gemini 계획: 빈 칸은 기본 역할로 채워 7명 모두',async()=>{
    const x=app({store:{aico67_gemini_key:'AIzaKEY_1234567890abcd'},gem:async()=>({ok:true,status:200,text:async()=>JSON.stringify({candidates:[{content:{parts:[{text:JSON.stringify({title:'다이소 페이지',muse:'정리',claude:'코드',antigravity:'',bird:'제목',pickle:'검토',hark:'정리',grok:''})}]}}]})})});
    const p=await x.a.jarvisTeamPlanAi('랭킹킹 다이소 페이지 만들어 줘');
    assert.equal(p.by,'Gemini');assert.equal(p.roles.claude,'코드');assert(p.roles.antigravity.length>4);assert(p.roles.grok.length>4);
  });
  await test('일을 시키면 단일 카드 대신 7명 협업 카드가 뜨고, 시작하면 한 글로 모두 시작',async()=>{
    const x=app();
    assert.equal(x.a.jarvisOfferAction({target:'muse',type:'bridge',text:'랭킹킹 다이소 뷰티 페이지 만들어 줘',title:'다이소'}),true);await ticks();
    const pend=x.a.jarvisPendingInfo();assert.equal(pend.type,'team');
    assert(x.printed.some(e=>/전원 협업 작전 · 7명/.test(e.innerHTML)&&/그록/.test(e.innerHTML)&&/짝꿍/.test(e.innerHTML)));
    x.a.jarvisConfirmAction(pend.id);await ticks(200);
    const room=x.g.comments.get(1);assert.equal(room.length,1);const body=room[0].body;
    assert.match(body,/^\[작전:OP-\d{8}-\d{4}-\w{3}\]/);assert.match(body,/@모두/);for(const w of ['클로드','제미나이','GPT','으악이','피클','하크','그록'])assert(body.includes(w),w);
    assert.match(body,/2시간 제한으로 멈추지 않고/);
    for(const m of ['pickle','hark','grok']){const items=x.g.json('bridge/to-'+m+'.json').items;assert.equal(items.length,1,m);assert.match(items[0].op.id,/^OP-/);assert(items[0].instructions.includes('짝꿍'));}
    const tasks=x.g.json('tasks.json').tasks;assert.equal(tasks.length,8);assert.equal(tasks.filter(t=>t.parentId===tasks[0].id).length,7);
    const opFiles=[...x.g.files.keys()].filter(f=>f.startsWith('ops/'));assert.equal(opFiles.length,1);const opd=x.g.json(opFiles[0]);assert.equal(opd.members.length,7);
    assert.equal(x.a.jarvisTeamOps().length,1);
  });
  await test('「한 명에게만」이면 예전처럼 한 명 카드',async()=>{
    const x=app();assert.equal(x.a.jarvisOfferAction({target:'claude',type:'bridge',text:'클로드한테만 랭킹킹 코드 고쳐 줘'}),true);await ticks();
    assert.equal(x.a.jarvisPendingInfo().type,'bridge');assert.equal(x.a.jarvisPendingInfo().target,'claude');
  });
  async function started(){const x=app();x.a.jarvisOfferAction({target:'muse',type:'bridge',text:'연말 이벤트 기획해 줘'});await ticks();x.a.jarvisConfirmAction(x.a.jarvisPendingInfo().id);await ticks(200);const op=x.a.jarvisTeamOps()[0];return {x,op,room:x.g.comments.get(op.room.number)};}
  const reply=(x,op,who,text)=>x.g.comments.get(op.room.number).push({id:Math.random(),body:'[from:'+who+'] [작전:'+op.id+'] '+text,created_at:new Date().toISOString(),user:{login:'sw391011-png'}});
  await test('지킴이: 10분 무응답이면 한 번 다시 부르기(답한 사람은 안 부름)',async()=>{
    const {x,op,room}=await started();reply(x,op,'클로드','초안이에요');reply(x,op,'GPT','문구예요');
    op.atMs=Date.now()-11*60000;await x.a.jarvisTeamCheck(op);
    const asks=room.filter(c=>/다시 불러요/.test(c.body));assert.equal(asks.length,1);assert.match(asks[0].body,/^@제미나이/);
    await x.a.jarvisTeamCheck(op);assert.equal(room.filter(c=>/다시 불러요/.test(c.body)).length,1,'두 번 부르지 않음');
  });
  await test('지킴이: 25분이 지나도 없으면 짝꿍이 이어받기, 다 모이면 으악이 최종본',async()=>{
    const {x,op,room}=await started();reply(x,op,'클로드','초안');reply(x,op,'GPT','문구');
    op.atMs=Date.now()-11*60000;await x.a.jarvisTeamCheck(op);
    op.atMs=Date.now()-26*60000;await x.a.jarvisTeamCheck(op);
    const cover=room.find(c=>/\[제미나이 대신\]/.test(c.body));assert(cover);assert.match(cover.body,/^@GPT/);
    const st=x.a.jarvisTeamState(op,op.lastSeen);assert.match(st.find(r=>r.id==='antigravity').state,/GPT이\(가\) 이어받음/);
    assert(room.some(c=>/^@으악이 \[작전:/.test(c.body)),'짝꿍 답이 이미 있으니 최종본 요청');
    const before=room.length;await x.a.jarvisTeamCheck(op);assert.equal(room.length,before,'최종본 요청은 한 번만');
  });
  await test('세 명이 다 답하면 3분 뒤 최종본 요청, 외부 멤버 다리 결과도 답으로 셈',async()=>{
    const {x,op,room}=await started();reply(x,op,'클로드','a');reply(x,op,'제미나이','b');reply(x,op,'GPT','c');
    op.atMs=Date.now()-4*60000;x.a.S.bridge.pickle={items:[{id:'BR-1',to:'pickle',status:'done',op:{id:op.id}}]};
    await x.a.jarvisTeamCheck(op);
    assert(room.some(c=>/세 명 답이 모두 모였어요/.test(c.body)));assert.equal(room.filter(c=>/다시 불러요/.test(c.body)).length,0);
    const st=x.a.jarvisTeamState(op,op.lastSeen);assert.equal(st.find(r=>r.id==='pickle').done,true);assert.match(st.find(r=>r.id==='grok').state,/짝꿍/);
  });
  await test('작전 전에 쓴 글은 셈하지 않음',async()=>{
    const {x,op}=await started();const seen=x.a.jarvisTeamSeen(op,[{body:'[from:제미나이] 옛날 답',created_at:'2020-01-01T00:00:00Z'}]);assert.equal(seen.antigravity,undefined);
  });
  await test('으악이 종합보고가 오면 자비스가 하나의 답으로 보여 주고 다시 보여 주지 않음',async()=>{
    const {x,op,room}=await started();reply(x,op,'클로드','a');reply(x,op,'제미나이','b');reply(x,op,'GPT','c');
    op.atMs=Date.now()-4*60000;await x.a.jarvisTeamCheck(op);assert(op.finalAsked);
    room.push({id:9,body:'[from:으악이][공지][종합보고] [작전:'+op.id+'] 연말 이벤트는 3단계로 가요. 1) ...',created_at:new Date().toISOString(),user:{login:'sw391011-png'}});
    await x.a.jarvisTeamCheck(op);assert(op.answered);assert(x.printed.some(e=>/하나의 답/.test(e.innerHTML)&&/연말 이벤트는 3단계/.test(e.innerHTML)));
    const cnt=x.printed.filter(e=>/하나의 답/.test(e.innerHTML)).length;await x.a.jarvisTeamCheck(op);assert.equal(x.printed.filter(e=>/하나의 답/.test(e.innerHTML)).length,cnt);
  });
  await test('연결기가 이미 다시 부른 멤버는 앱이 또 부르지 않음',async()=>{
    const {x,op,room}=await started();reply(x,op,'클로드','a');reply(x,op,'GPT','c');
    room.push({id:7,body:'@제미나이 [작전:'+op.id+'] 아직 답이 없어서 다시 불러요. 맡은 부분: x',created_at:new Date().toISOString(),user:{login:'sw391011-png'}});
    op.atMs=Date.now()-11*60000;await x.a.jarvisTeamCheck(op);assert.equal(room.filter(c=>/다시 불러요/.test(c.body)).length,1);
  });
  await test('한도·휴가 찾기: status.json, 으악이 안내, 본인 답',()=>{
    const x=app();x.a.S.status={gpt:'vacation',claude:'active',gemini:'active'};
    const op={id:'OP-1',createdAt:new Date().toISOString(),atMs:Date.now()};
    let out=x.a.jarvisTeamOut(op,[{body:'[from:으악이] 제미나이가 지금 답을 못 해요(사유: 한도 초과)',created_at:new Date().toISOString()},{body:'[from:클로드] 오늘 한도를 다 썼어요',created_at:new Date().toISOString()}]);
    assert.equal(out.bird,'휴가');assert.equal(out.antigravity,'한도');assert.equal(out.claude,'한도');
    assert.equal(x.a.jarvisTeamCoverOf('claude',{}),'muse');assert.equal(x.a.jarvisTeamCoverOf('antigravity',{bird:1}),'claude');assert.equal(x.a.jarvisTeamCoverOf('grok',{antigravity:1}),'bird');
  });
  await test('누가 한도를 다 쓰면 기다리지 않고 장점이 가까운 멤버에게 바로 다시 나눔',async()=>{
    const {x,op,room}=await started();reply(x,op,'클로드','a');
    room.push({id:5,body:'[from:으악이] 제미나이가 지금 답을 못 해요(사유: 한도 초과)',created_at:new Date().toISOString(),user:{login:'sw391011-png'}});
    await x.a.jarvisTeamCheck(op);
    const c=room.find(b=>/\[제미나이 대신\]/.test(b.body));assert(c,'바로 다시 나눔');assert.match(c.body,/^@GPT/);assert.match(c.body,/한도라 역할을 다시 나눠요/);
    const st=x.a.jarvisTeamState(op,op.lastSeen);assert.match(st.find(r=>r.id==='antigravity').state,/한도/);
    await x.a.jarvisTeamCheck(op);assert.equal(room.filter(b=>/\[제미나이 대신\]/.test(b.body)).length,1);
  });
  await test('시작할 때 이미 쉬는 멤버는 시작 글에서 바로 다시 나눔',async()=>{
    const x=app();x.g.files.set('status.json',{text:JSON.stringify({gpt:'vacation',claude:'active',gemini:'active'}),sha:'st'});
    x.a.jarvisOfferAction({target:'muse',type:'bridge',text:'연말 이벤트 기획해 줘'});await ticks();x.a.jarvisConfirmAction(x.a.jarvisPendingInfo().id);await ticks(200);
    const body=x.g.comments.get(x.a.jarvisTeamOps()[0].room.number)[0].body;assert.match(body,/GPT\(휴가\) 몫은 클로드이\(가\) 맡아요/);
  });
  console.log(n+' v79 team-ops tests passed');
})().catch(e=>{console.error(e);process.exit(1);});
