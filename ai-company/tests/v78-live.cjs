// v78 검사: 🎧 실시간 통화(Gemini Live) — 연결·설정·마이크 전송·재생·끼어들기·받아쓰기·도구·폴백·이어 붙이기, 앱 연결.
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto').webcrypto;
const LIVE=require('../jarvis-live.js');
const liveSrc=fs.readFileSync(path.join(__dirname,'..','jarvis-live.js'),'utf8');
const appSrc=fs.readFileSync(path.join(__dirname,'..','app.js'),'utf8');
const core=require('../jarvis-core.js');
const ticks=async(k=20)=>{for(let i=0;i<k;i++)await new Promise(r=>setImmediate(r));};

function fakes(){
  const sockets=[],played=[],tracks=[];let gumArgs=null;
  class WS{constructor(url){this.url=url;this.readyState=0;this.sent=[];sockets.push(this);}
    send(t){this.sent.push(JSON.parse(t));}close(code,reason){if(this.readyState>=2)return;this.readyState=3;this.closedByClient=true;}
    _open(){this.readyState=1;this.onopen&&this.onopen();}_msg(o){this.onmessage&&this.onmessage({data:JSON.stringify(o)});}
    _close(code,reason){this.readyState=3;this.onclose&&this.onclose({code,reason});}}
  class AC{constructor(){this.sampleRate=48000;this.currentTime=0;this.state='running';this.destination={};}resume(){}
    createMediaStreamSource(){return {connect(){},disconnect(){}};}
    createScriptProcessor(){const n={connect(){},disconnect(){}};this.proc=n;return n;}
    createGain(){return {gain:{value:1},connect(){},disconnect(){}};}
    createBuffer(c,len,rate){const d=new Float32Array(len);return {len,rate,getChannelData:()=>d};}
    createBufferSource(){const s={connect(){},start(at){s.at=at;played.push(s);},stop(){s.stopped=true;}};return s;}}
  const getUserMedia=async(c)=>{gumArgs=c;const t={stop(){t.stopped=true;}};tracks.push(t);return {getTracks:()=>[t]};};
  return {sockets,played,tracks,WS,AC,getUserMedia,get gumArgs(){return gumArgs;}};
}
function session(f,extra={}){
  const ev={states:[],turns:[],errors:[],tools:[]};
  const s=LIVE.createSession(Object.assign({key:'AIzaKEY_1234567890abcd',voice:'Kore',systemText:'시스템',tools:[{name:'jarvis_open',description:'x',parameters:{type:'OBJECT',properties:{}}}],
    onState:(st,i)=>ev.states.push([st,i]),onTurn:t=>ev.turns.push(t),onError:(e,h)=>ev.errors.push([e,h]),onToolCall:fc=>{ev.tools.push(fc);return {ok:1};},
    deps:{WebSocket:f.WS,AudioContext:f.AC,getUserMedia:f.getUserMedia,fetch:async()=>({ok:true,json:async()=>({models:[
      {name:'models/gemini-3.8-flash',supportedGenerationMethods:['generateContent']},
      {name:'models/gemini-9.0-live',supportedGenerationMethods:['bidiGenerateContent']},
      {name:'models/gemini-8.0-flash-live-preview',supportedGenerationMethods:['bidiGenerateContent','countTokens']}]})}),setTimeout,clearTimeout}},extra));
  return {s,ev};
}
let n=0;async function test(name,f){try{await f();n++;}catch(e){console.error('FAIL '+name);throw e;}}

(async()=>{
  await test('모델 고르기: bidiGenerateContent·live 우선·버전 높은 순, 기본 이름 뒤에',()=>{
    const p=LIVE.pickLiveModels([{name:'models/gemini-3.8-flash',methods:['generateContent']},{name:'models/gemini-3.1-flash-live-preview',methods:['bidiGenerateContent']},{name:'models/gemini-3.8-live',methods:['bidiGenerateContent']},{name:'models/gemini-4.0-flash',methods:['generateContent','bidiGenerateContent']}]);
    assert.deepEqual(p,['gemini-3.8-live','gemini-3.1-flash-live-preview','gemini-4.0-flash']);
    assert.deepEqual(LIVE.modelOrder(['gemini-3.8-live']),['gemini-3.8-live','gemini-3.1-flash-live-preview']);
  });
  await test('소리 변환: 48kHz→16kHz, PCM 풀기',()=>{
    const f=new Float32Array(4800).fill(0.5);const o=LIVE.downsampleTo16k(f,48000);assert.equal(o.length,1600);assert.equal(o[0],Math.round(0.5*32767));
    const u8=LIVE.bytesFromB64(LIVE.b64FromBytes(new Uint8Array(Int16Array.from([16384,-32768]).buffer)));assert.deepEqual(Array.from(LIVE.pcm16ToFloat(u8)),[0.5,-1]);
    assert.equal(LIVE.rateOf('audio/pcm;rate=24000'),24000);
  });
  await test('시작: 에코 제거 마이크, 찾은 모델로 연결, 설정 메시지',async()=>{
    const f=fakes();const {s,ev}=session(f);await s.start();
    assert.equal(f.gumArgs.audio.echoCancellation,true);assert.equal(f.sockets.length,1);
    assert(f.sockets[0].url.startsWith(LIVE.WS_URL+'?key='));
    f.sockets[0]._open();const st=f.sockets[0].sent[0].setup;
    assert.equal(st.model,'models/gemini-9.0-live');assert.deepEqual(st.generationConfig.responseModalities,['AUDIO']);
    assert.equal(st.generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName,'Kore');
    assert.deepEqual(st.inputAudioTranscription,{});assert.deepEqual(st.outputAudioTranscription,{});assert.equal(st.tools[0].functionDeclarations[0].name,'jarvis_open');
    assert.equal(st.systemInstruction.parts[0].text,'시스템');assert.deepEqual(st.sessionResumption,{});
    assert.equal(s.info().models[1],'gemini-8.0-flash-live-preview');
  });
  async function live(extra){const f=fakes();const o=session(f,extra);await o.s.start();f.sockets[0]._open();f.sockets[0]._msg({setupComplete:{}});await ticks();return Object.assign(o,{f,ws:f.sockets[0]});}
  await test('연결되면 마이크 소리를 0.1초(1600 샘플)씩 16kHz로 보냄',async()=>{
    const x=await live();assert.equal(x.s.state(),'live');
    x.s._mic(new Float32Array(2400).fill(0.1));assert.equal(x.ws.sent.filter(m=>m.realtimeInput).length,0);
    x.s._mic(new Float32Array(2400).fill(0.1));assert.equal(x.ws.sent.filter(m=>m.realtimeInput).length,1);
    const a=x.ws.sent[1].realtimeInput.audio;assert.equal(a.mimeType,'audio/pcm;rate=16000');assert.equal(LIVE.bytesFromB64(a.data).length,3200);
  });
  const pcm=(k)=>LIVE.b64FromBytes(new Uint8Array(new Int16Array(k).fill(1000).buffer));
  await test('답 소리를 이어서 재생, 끼어들면 바로 멈춤',async()=>{
    const x=await live();
    x.ws._msg({serverContent:{modelTurn:{parts:[{inlineData:{mimeType:'audio/pcm;rate=24000',data:pcm(2400)}}]}}});
    x.ws._msg({serverContent:{modelTurn:{parts:[{inlineData:{mimeType:'audio/pcm;rate=24000',data:pcm(2400)}}]}}});await ticks();
    assert.equal(x.f.played.length,2);assert(Math.abs(x.f.played[1].at-x.f.played[0].at-0.1)<1e-9);assert.equal(x.s.info().speaking,true);
    x.ws._msg({serverContent:{interrupted:true}});await ticks();
    assert(x.f.played.every(p=>p.stopped));assert.equal(x.s.info().sources,0);assert.equal(x.s.info().speaking,false);
  });
  await test('끼어들기를 끄면 자비스가 말하는 동안 마이크를 보내지 않음',async()=>{
    const x=await live({bargeIn:false});x.ws._msg({serverContent:{modelTurn:{parts:[{inlineData:{mimeType:'audio/pcm;rate=24000',data:pcm(24000)}}]}}});await ticks();
    x.s._mic(new Float32Array(4800));assert.equal(x.ws.sent.filter(m=>m.realtimeInput).length,0);
  });
  await test('받아쓰기를 모아 턴이 끝나면 한 번에 남김',async()=>{
    const x=await live();
    x.ws._msg({serverContent:{inputTranscription:{text:'오늘 일정 '}}});x.ws._msg({serverContent:{inputTranscription:{text:'알려 줘'}}});
    x.ws._msg({serverContent:{outputTranscription:{text:'오늘은 '}}});x.ws._msg({serverContent:{outputTranscription:{text:'두 개 있어요.'},turnComplete:true}});await ticks();
    assert.deepEqual(x.ev.turns,[{user:'오늘 일정 알려 줘',model:'오늘은 두 개 있어요.'}]);
  });
  await test('도구 호출 → 결과를 같은 id로 돌려줌',async()=>{
    const x=await live();x.ws._msg({toolCall:{functionCalls:[{id:'c1',name:'jarvis_open',args:{place:'work'}}]}});await ticks();
    assert.equal(x.ev.tools[0].args.place,'work');const r=x.ws.sent.find(m=>m.toolResponse);assert.deepEqual(r.toolResponse.functionResponses[0],{name:'jarvis_open',id:'c1',response:{result:{ok:1}}});
  });
  await test('열리기 전에 닫히면: 설정 줄여 재시도 → 다음 모델 → 그래도 안 되면 알림',async()=>{
    const f=fakes();const {s,ev}=session(f);await s.start();
    f.sockets[0]._open();f.sockets[0]._close(1011,'internal');assert.equal(f.sockets.length,2);f.sockets[1]._open();
    const lite=f.sockets[1].sent[0].setup;assert.equal(lite.model,'models/gemini-9.0-live');assert.equal(lite.speechConfig,undefined);assert.equal(lite.inputAudioTranscription,undefined);
    f.sockets[1]._close(1011,'internal');assert.equal(f.sockets.length,3);f.sockets[2]._open();assert.equal(f.sockets[2].sent[0].setup.model,'models/gemini-8.0-flash-live-preview');
    f.sockets[2]._close(1008,'models/x is not found');assert.equal(f.sockets.length,4);f.sockets[3]._close(1006,'');f.sockets[4]._close(1006,'');
    assert.equal(ev.errors.length,1);assert.equal(ev.errors[0][1].beforeLive,true);assert(f.tracks.every(t=>t.stopped));
  });
  await test('키 오류면 다른 모델을 시도하지 않고 바로 알림',async()=>{
    const f=fakes();const {s,ev}=session(f);await s.start();f.sockets[0]._open();f.sockets[0]._close(1008,'API key not valid. Please pass a valid API key.');
    assert.equal(f.sockets.length,1);assert.equal(ev.errors[0][0].code,'key');
  });
  await test('goAway·끊김이면 손잡이로 이어 붙임',async()=>{
    const x=await live();x.ws._msg({sessionResumptionUpdate:{newHandle:'H123',resumable:true}});x.ws._msg({goAway:{timeLeft:'5s'}});await ticks();
    await new Promise(r=>setTimeout(r,450));assert.equal(x.f.sockets.length,2);x.f.sockets[1]._open();
    assert.deepEqual(x.f.sockets[1].sent[0].setup.sessionResumption,{handle:'H123'});assert.equal(x.ev.states.some(s=>s[0]==='reconnecting'),true);
  });
  await test('끝내기: 연결·마이크 정리',async()=>{
    const x=await live();x.s.stop();assert.equal(x.ws.closedByClient,true);assert(x.f.tracks.every(t=>t.stopped));assert.equal(x.s.state(),'ended');
  });
  await test('마이크 거부면 mic 오류',async()=>{
    const f=fakes();f.getUserMedia=async()=>{const e=new Error('Permission denied');e.name='NotAllowedError';throw e;};
    const {s,ev}=session(Object.assign(f,{}));await s.start();assert.equal(ev.errors[0][0].code,'mic');assert.equal(f.sockets.length,0);
  });

  // ── 앱 연결 ──
  function fakeEl(id){return {id,value:'',textContent:'',innerHTML:'',hidden:false,checked:false,disabled:false,dataset:{},style:{},classList:{add(){},remove(){},toggle(){},contains(){return false}},setAttribute(k,v){this['_'+k]=v;},getAttribute(){return null},removeAttribute(){},addEventListener(){},removeEventListener(){},focus(){},blur(){},appendChild(){},insertBefore(){},remove(){},scrollIntoView(){},querySelector(){return null},querySelectorAll(){return[]},closest(){return null},children:[],scrollTop:0,scrollHeight:0};}
  function app({key=''}={}){
    const f=fakes(),storage=new Map([['aico79_team','0']]),els=new Map(),spoken=[],printed=[];
    if(key)storage.set('aico67_gemini_key',key);
    class Rec{constructor(){this.started=false;}start(){this.started=true;}stop(){}}
    class Utter{constructor(t){this.text=t;}}
    const synth={speaking:false,pending:false,cancel(){},getVoices(){return[]},speak(u){spoken.push(u);}};
    const doc={readyState:'loading',hidden:false,addEventListener(){},body:fakeEl('body'),getElementById(id){if(!els.has(id))els.set(id,fakeEl(id));return els.get(id);},querySelector(){return null},querySelectorAll(){return[]},createElement(){const e=fakeEl('x');printed.push(e);return e;},activeElement:null};
    const win={crypto,AicoJarvis:core,addEventListener(){},scrollTo(){},SpeechRecognition:Rec,speechSynthesis:synth,SpeechSynthesisUtterance:Utter,WebSocket:f.WS,AudioContext:f.AC};
    const ctx={console,Date,URL,URLSearchParams,TextDecoder,TextEncoder,Uint32Array,Uint8Array,Int16Array,Float32Array,atob,btoa,crypto,
      location:{hostname:'localhost',protocol:'http:',search:'',hash:''},navigator:{mediaDevices:{getUserMedia:f.getUserMedia}},
      document:doc,window:win,localStorage:{getItem:k=>storage.has(k)?storage.get(k):null,setItem:(k,v)=>storage.set(k,v)},sessionStorage:{getItem(){return null},setItem(){}},
      setTimeout,clearTimeout,setInterval:()=>1,clearInterval(){},fetch:async()=>({ok:false,status:404,json:async()=>({}),text:async()=>'{}'})};
    ctx.globalThis=ctx;vm.createContext(ctx);vm.runInContext(liveSrc,ctx,{filename:'jarvis-live.js'});vm.runInContext(appSrc,ctx,{filename:'app.js'});
    const a=ctx.window.__aico;a.S.jarvisOpen=true;return {a,f,els,spoken,printed,storage};
  }
  await test('앱: 키가 없으면 안내 카드만, 연결 안 함',async()=>{
    const x=app();x.a.jarvisLiveToggle();await ticks();assert.equal(x.f.sockets.length,0);assert(x.printed.some(e=>/Gemini 키가 필요해요/.test(e.innerHTML)));
  });
  await test('앱: 키가 있으면 기본 Live 모델로 연결하고 버튼이 바뀜, 다시 누르면 끝냄',async()=>{
    const x=app({key:'AIzaKEY_1234567890abcd'});x.a.jarvisLiveToggle();await ticks();
    assert.equal(x.f.sockets.length,1);x.f.sockets[0]._open();assert.equal(x.f.sockets[0].sent[0].setup.model,'models/gemini-3.8-live');
    assert.match(x.f.sockets[0].sent[0].setup.systemInstruction.parts[0].text,/전화 통화하듯/);
    x.f.sockets[0]._msg({setupComplete:{}});await ticks();assert.equal(x.a.jarvisLiveActive(),true);assert.equal(x.els.get('jarvisLiveBtn').textContent,'🎧 통화 끝내기');
    x.a.jarvisSpeak('겹치면 안 돼요');assert.equal(x.spoken.length,0);
    x.a.jarvisLiveToggle();assert.equal(x.a.jarvisLiveActive(),false);assert.equal(x.els.get('jarvisLiveBtn').textContent,'🎧 실시간 통화');
  });
  await test('앱: Live가 열리지 않으면 기존 통화 모드로 이어 감',async()=>{
    const x=app({key:'AIzaKEY_1234567890abcd'});x.a.jarvisLiveToggle();await ticks();
    for(let i=0;i<6&&x.f.sockets.length>i;i++){x.f.sockets[i]._close(1006,'');}
    assert.equal(x.a.jarvisLiveActive(),false);assert.equal(x.a.jarvisCallActive(),true);assert(x.printed.some(e=>/기존 통화 모드로 이어 갈게요/.test(e.innerHTML)));
  });
  await test('앱 도구: 일 시키기는 확인 카드(바로 보내지 않음), 화면 열기는 바로',async()=>{
    const x=app({key:'AIzaKEY_1234567890abcd'});
    assert.match(x.a.jarvisLiveTool({name:'jarvis_delegate',args:{target:'dot',instructions:'x'}}).error,/GitHub/);
    x.a.S.token='mock';const r=x.a.jarvisLiveTool({name:'jarvis_delegate',args:{target:'dot',instructions:'랭킹킹 점검해 줘',title:'점검'}});
    assert.match(r.result,/확인 카드/);assert.equal(x.a.jarvisPendingInfo().target,'dot');
    assert.match(x.a.jarvisLiveTool({name:'jarvis_open',args:{place:'artifacts'}}).result,/결과물/);
    assert.match(x.a.jarvisLiveTool({name:'rm_rf',args:{}}).error,/지원하지 않는/);
  });
  await test('앱: 자비스 창을 닫으면 실시간 통화도 끝남',async()=>{
    const x=app({key:'AIzaKEY_1234567890abcd'});x.a.jarvisLiveToggle();await ticks();x.f.sockets[0]._open();x.f.sockets[0]._msg({setupComplete:{}});await ticks();
    x.a.closeJarvis();assert.equal(x.a.jarvisLiveActive(),false);assert(x.f.tracks.every(t=>t.stopped));
  });
  await test('앱: 실시간 통화 중 「통화 끝」이라고 하면 인사를 마친 뒤 끊음',async()=>{
    const x=app({key:'AIzaKEY_1234567890abcd'});x.a.jarvisLiveToggle();await ticks();x.f.sockets[0]._open();x.f.sockets[0]._msg({setupComplete:{}});await ticks();
    x.f.sockets[0]._msg({serverContent:{inputTranscription:{text:'통화 끝'}}});x.f.sockets[0]._msg({serverContent:{outputTranscription:{text:'네, 끊을게요.'},turnComplete:true}});await ticks();
    assert.equal(x.a.jarvisLiveActive(),true);await new Promise(r=>setTimeout(r,1700));
    assert.equal(x.a.jarvisLiveActive(),false);assert(x.printed.some(e=>/실시간 통화를 끝냈어요/.test(e.innerHTML)));assert(x.f.tracks.every(t=>t.stopped));
  });
  await test('앱: 자비스가 jarvis_end_call을 부르면 끊고, 긴 말 속 끝은 끊지 않음',async()=>{
    const x=app({key:'AIzaKEY_1234567890abcd'});x.a.jarvisLiveToggle();await ticks();x.f.sockets[0]._open();
    assert(x.f.sockets[0].sent[0].setup.tools[0].functionDeclarations.some(d=>d.name==='jarvis_end_call'));
    x.f.sockets[0]._msg({setupComplete:{}});await ticks();
    x.f.sockets[0]._msg({serverContent:{inputTranscription:{text:'통화 끝나면 랭킹킹 점검해 줘'},turnComplete:true}});await ticks();
    await new Promise(r=>setTimeout(r,1500));assert.equal(x.a.jarvisLiveActive(),true);
    x.f.sockets[0]._msg({toolCall:{functionCalls:[{id:'e1',name:'jarvis_end_call',args:{}}]}});await ticks();
    await new Promise(r=>setTimeout(r,1500));assert.equal(x.a.jarvisLiveActive(),false);
  });
  console.log(n+' v78 live tests passed');
})().catch(e=>{console.error(e);process.exit(1);});
