// v76 📞 통화 모드 회귀 검사: 조용하거나 끊겨도 통화를 이어 가고, 말로 확인하고, 3분 무음이면 끝낸다.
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
let n=0;async function test(name,f){await f();n++;}

(async()=>{
  await test('통화 시작: 통화 상태·지킴이·화면 꺼짐 방지',async()=>{
    const x=harness();x.a.jarvisStartConversation();await ticks();
    assert.equal(x.a.jarvisCallActive(),true);assert.equal(x.a.jarvisCallInfo().watch,true);assert(x.wake>=1);
    assert.equal(x.recs.length,1);assert(last(x).started);assert.equal(x.els.get('jarvisVoiceStart').textContent,'📞 통화 끝내기');
  });
  await test('조용함(no-speech)에도 통화 유지, 지킴이가 권한 확인 없이 다시 듣기',async()=>{
    const x=harness();x.a.jarvisStartConversation();await ticks();const g=x.gum;
    const r=last(x);r.onstart();r.onerror({error:'no-speech'});r.onend();
    assert.equal(x.a.jarvisCallActive(),true);
    x.a.jarvisCallTick();await ticks();
    assert.equal(x.recs.length,2);assert(last(x).started);assert.equal(x.gum,g,'다시 들을 땐 getUserMedia 생략');
  });
  await test('aborted·network도 통화 유지',async()=>{
    for(const code of ['aborted','network']){const x=harness();x.a.jarvisStartConversation();await ticks();const r=last(x);r.onstart();r.onerror({error:code});r.onend();assert.equal(x.a.jarvisCallActive(),true,code);}
  });
  await test('말없이 끝나도 통화 유지',async()=>{
    const x=harness();x.a.jarvisStartConversation();await ticks();const r=last(x);r.onstart();r.onend();assert.equal(x.a.jarvisCallActive(),true);
  });
  await test('말이 끝나면 바로(v77: 0.25초 뒤) 보낼 준비',async()=>{
    const x=harness();x.a.jarvisStartConversation();await ticks();const r=last(x);r.onstart();say(r,'오늘 일정 알려 줘');r.onend();
    assert.equal(x.a.jarvisCountdownActive(),true);assert(x.timers.some(t=>t.ms===250));
  });
  await test('권한 거부면 통화 종료',async()=>{
    const x=harness();x.a.jarvisStartConversation();await ticks();const r=last(x);r.onerror({error:'not-allowed'});assert.equal(x.a.jarvisCallActive(),false);
  });
  await test('통화가 아니면 예전처럼 no-speech에 멈춤',async()=>{
    const x=harness();x.a.startJarvisListen(false);await ticks();const r=last(x);r.onerror({error:'no-speech'});assert.equal(x.a.jarvisCallActive(),false);
  });
  await test('확인 카드에 「응 보내」라고 하면 전달',async()=>{
    const x=harness();x.a.jarvisStartConversation();await ticks();
    assert(x.a.jarvisOfferAction({target:'muse',type:'bridge',text:'랭킹킹 오늘 숫자 점검해 줘',title:'랭킹킹 점검'}));
    const id=x.a.jarvisPendingInfo().id;assert(id);
    const u=x.spoken[x.spoken.length-1];if(u&&u.onend)u.onend();
    x.a.jarvisCallTick();await ticks();const r=last(x);r.onstart();say(r,'응 보내');r.onend();
    assert.equal(x.a.jarvisPendingInfo(),null);
  });
  await test('확인 카드에 「아니」라고 하면 취소하고 말로 알림',async()=>{
    const x=harness();x.a.jarvisStartConversation();await ticks();
    x.a.jarvisOfferAction({target:'muse',type:'bridge',text:'랭킹킹 오늘 숫자 점검해 줘',title:'랭킹킹 점검'});
    const u=x.spoken[x.spoken.length-1];if(u&&u.onend)u.onend();
    x.a.jarvisCallTick();await ticks();const r=last(x);r.onstart();say(r,'아니 됐어');r.onend();
    assert.equal(x.a.jarvisPendingInfo(),null);assert(x.spoken.some(u=>/보내지 않을게요/.test(u.text)));
  });
  await test('3분 무음이면 통화를 마침',async()=>{
    const x=harness();x.a.jarvisStartConversation();await ticks();const r=last(x);r.onstart();r.onend();
    x.a.jarvisCallSetLast(Date.now()-181000);x.a.jarvisCallTick();assert.equal(x.a.jarvisCallActive(),false);
  });
  await test('읽기 실패해도 통화 유지',async()=>{
    const x=harness();x.a.jarvisStartConversation();await ticks();x.a.jarvisSpeak('안녕하세요');const u=x.spoken[x.spoken.length-1];u.onerror({error:'synthesis-failed'});
    assert.equal(x.a.jarvisCallActive(),true);
  });
  await test('통화 끝내기 버튼',async()=>{
    const x=harness();x.a.jarvisStartConversation();await ticks();x.a.jarvisStartConversation();assert.equal(x.a.jarvisCallActive(),false);assert.equal(x.a.jarvisCallInfo().watch,false);
  });
  await test('Dot 모드에서도 통화 중엔 자동 전송',async()=>{
    const x=harness({dot:true});x.a.jarvisStartConversation();await ticks();const r=last(x);r.onstart();say(r,'하상슈야 잘 들려');r.onend();
    assert.equal(x.a.jarvisCountdownActive(),true);
  });
  await test('받아쓰기 보정: 부름말·하상슈',()=>{
    const x=harness();assert.equal(x.a.speechFix('자비스야 하상수한테 물어봐'),'하상슈한테 물어봐');assert.equal(x.a.speechFix('자비스, 랭킹 킹 열어'),'랭킹킹 열어');
  });
  console.log(n+' v76 call-mode tests passed');
})().catch(e=>{console.error(e);process.exit(1);});
