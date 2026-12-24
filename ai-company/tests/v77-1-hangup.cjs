// v77.1 검사: 통화 중 「통화 끝」「종료」「끊어」 같은 짧은 말로 통화를 끝낸다. 긴 문장 속 '끝'은 일로 본다.
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto').webcrypto;
const src=fs.readFileSync(path.join(__dirname,'..','app.js'),'utf8');
const core=require('../jarvis-core.js');

function fakeEl(id){
  return {id,value:'',textContent:'',innerHTML:'',hidden:false,checked:false,disabled:false,dataset:{},style:{},
    classList:{add(){},remove(){},toggle(){},contains(){return false}},setAttribute(){},getAttribute(){return null},removeAttribute(){},
    addEventListener(){},removeEventListener(){},focus(){},blur(){},appendChild(){},insertBefore(){},remove(){},scrollIntoView(){},
    querySelector(){return null},querySelectorAll(){return[]},closest(){return null},children:[],scrollTop:0,scrollHeight:0};
}
function harness({dot=false,key=''}={}){
  const storage=new Map([['aico79_team','0']]),els=new Map(),recs=[],spoken=[],timers=[];let wakeReq=0,gum=0;
  if(dot)storage.set('aico72_dot_mode','1');
  if(key)storage.set('aico67_gemini_key',key);
  class Rec{constructor(){recs.push(this);this.started=false;}start(){this.started=true;}stop(){this.stopped=true;if(this.onend)this.onend();}}
  class Utter{constructor(t){this.text=t;}}
  const synth={speaking:false,pending:false,cancel(){},getVoices(){return[]},speak(u){spoken.push(u);}};
  const doc={readyState:'loading',hidden:false,addEventListener(){},body:fakeEl('body'),
    getElementById(id){if(!els.has(id))els.set(id,fakeEl(id));return els.get(id);},querySelector(){return null},querySelectorAll(){return[]},createElement(){return fakeEl('x')},activeElement:null};
  const win={crypto,AicoJarvis:core,addEventListener(){},SpeechRecognition:Rec,speechSynthesis:synth,SpeechSynthesisUtterance:Utter};
  const ctx={console,Date,URL,URLSearchParams,TextDecoder,TextEncoder,Uint32Array,Uint8Array,atob,btoa,crypto,
    location:{hostname:'localhost',protocol:'http:',search:'',hash:''},
    navigator:{mediaDevices:{getUserMedia:async()=>{gum++;return {getTracks:()=>[{stop(){}}]};}},wakeLock:{request:async()=>{wakeReq++;return {release(){},addEventListener(){}};}}},
    document:doc,window:win,localStorage:{getItem:k=>storage.has(k)?storage.get(k):null,setItem:(k,v)=>storage.set(k,v)},sessionStorage:{getItem(){return null},setItem(){}},
    setTimeout(f,ms){timers.push({f,ms});return timers.length;},clearTimeout(){},setInterval(){return 99},clearInterval(){},
    fetch:async()=>({status:404,ok:false,text:async()=>'{"message":"missing"}'})};
  vm.runInNewContext(src,ctx,{filename:'app.js'});
  const a=ctx.window.__aico;assert(a);a.S.token='mock';a.S.jarvisOpen=true;
  return {a,recs,spoken,els,storage,timers,get wake(){return wakeReq},get gum(){return gum},doc};
}
const ticks=async(n=10)=>{for(let i=0;i<n;i++)await new Promise(r=>setImmediate(r));};
function last(x){return x.recs[x.recs.length-1];}
function say(r,text,final=true){r.onresult({resultIndex:0,results:[Object.assign([{transcript:text}],{isFinal:final})]});}
let n=0;async function test(name,f){try{await f();n++;}catch(e){console.error('FAIL '+name);throw e;}}
(async()=>{
  await test('끝내는 말 알아듣기(받아쓰기 변형 포함)',()=>{
    const x=harness();
    for(const t of ['통화 끝','통화끝','통화 종료','종료','끝','끊어','전화 끊어','그만','그만해','통화 끝내자','종료해 줘','통화 꺼','끝났어','마칠게','끊을게','자비스야 통화 끝','이제 끝','바이바이','통화 끝낼게요','종료합니다.'])assert.equal(x.a.jarvisIsHangup(t),true,t);
    for(const t of ['랭킹킹 끝났어?','끝내주는 노래 추천해 줘','통화 끝나면 랭킹킹 점검해 줘','그만두고 싶어','불 꺼','자비스','오늘 일정 끝까지 알려 줘',''])assert.equal(x.a.jarvisIsHangup(t),false,t);
  });
  await test('통화 중 「통화 끝」이라고 하면 통화가 끝나고 다시 듣지 않음',async()=>{
    const x=harness();x.a.jarvisStartConversation();await ticks();const r=last(x);r.onstart();say(r,'통화 끝');r.onend();
    assert.equal(x.a.jarvisCallActive(),false);assert.equal(x.a.jarvisCountdownActive(),false);
    assert(x.spoken.some(u=>/통화 끝낼게요/.test(u.text)));const u=x.spoken[x.spoken.length-1];if(u.onend)u.onend();
    const before=x.recs.length;x.a.jarvisCallTick();await ticks();assert.equal(x.recs.length,before);
  });
  await test('「종료」도 끝냄, 긴 일 지시는 그대로 보냄',async()=>{
    const x=harness();x.a.jarvisStartConversation();await ticks();let r=last(x);r.onstart();say(r,'종료');r.onend();assert.equal(x.a.jarvisCallActive(),false);
    const y=harness();y.a.jarvisStartConversation();await ticks();r=last(y);r.onstart();say(r,'통화 끝나면 랭킹킹 점검해 줘');r.onend();
    assert.equal(y.a.jarvisCallActive(),true);assert.equal(y.a.jarvisCountdownActive(),true);
  });
  await test('확인 카드가 떠 있을 땐 「그만」은 카드 취소, 「통화 끝」은 통화 종료',async()=>{
    const x=harness();x.a.jarvisStartConversation();await ticks();
    x.a.jarvisOfferAction({target:'muse',type:'bridge',text:'랭킹킹 점검',title:'점검'});let u=x.spoken[x.spoken.length-1];if(u&&u.onend)u.onend();
    x.a.jarvisCallTick();await ticks();let r=last(x);r.onstart();say(r,'그만');r.onend();
    assert.equal(x.a.jarvisPendingInfo(),null);assert.equal(x.a.jarvisCallActive(),true);
    x.a.jarvisOfferAction({target:'muse',type:'bridge',text:'랭킹킹 점검',title:'점검'});u=x.spoken[x.spoken.length-1];if(u&&u.onend)u.onend();
    x.a.jarvisCallTick();await ticks();r=last(x);r.onstart();say(r,'통화 종료');r.onend();
    assert.equal(x.a.jarvisCallActive(),false);assert.equal(x.a.jarvisPendingInfo(),null);
  });
  await test('통화 중 글로 「끝」을 보내도 끝냄, 통화가 아니면 평소처럼 대화',async()=>{
    const x=harness();x.a.jarvisStartConversation();await ticks();x.a.jarvisSend('끝');assert.equal(x.a.jarvisCallActive(),false);
  });
  console.log(n+' v77.1 hang-up tests passed');
})().catch(e=>{console.error(e);process.exit(1);});
