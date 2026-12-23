// v77 검사: Gemini 연결이 끊기지 않게(키 저장·시간 초과 폴백·모델 자동 찾기·재시도), 빠른 대화 설정, 목소리 고르기·Gemini 목소리.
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
function harness({key='',fetch,voices=[],store={},audio=false}={}){
  const storage=new Map(Object.entries(store)),els=new Map(),spoken=[],calls=[];
  if(key)storage.set('aico67_gemini_key',key);
  class Utter{constructor(t){this.text=t;}}
  const synth={speaking:false,pending:false,cancel(){},getVoices(){return voices},speak(u){spoken.push(u);}};
  const doc={readyState:'loading',hidden:false,addEventListener(){},body:fakeEl('body'),
    getElementById(id){if(!els.has(id))els.set(id,fakeEl(id));return els.get(id);},querySelector(){return null},querySelectorAll(){return[]},createElement(){return fakeEl('x')},activeElement:null};
  const played=[];
  class AC{constructor(){this.state='running';this.currentTime=0;this.destination={};}resume(){}createBuffer(c,len,rate){return {len,rate,getChannelData:()=>new Float32Array(len)};}createBufferSource(){const s={connect(){},start(){played.push(s);},stop(){}};return s;}createOscillator(){return {type:'',frequency:{},connect(){},start(){},stop(){}};}createGain(){return {gain:{value:0},connect(){}};}}
  const win={crypto,AicoJarvis:core,addEventListener(){},speechSynthesis:synth,SpeechSynthesisUtterance:Utter};if(audio)win.AudioContext=AC;
  const ctx={console,Date,URL,URLSearchParams,TextDecoder,TextEncoder,Uint32Array,Uint8Array,atob,btoa,crypto,AbortController,
    location:{hostname:'localhost',protocol:'http:',search:'',hash:''},navigator:{},
    document:doc,window:win,localStorage:{getItem:k=>storage.has(k)?storage.get(k):null,setItem:(k,v)=>storage.set(k,v)},sessionStorage:{getItem(){return null},setItem(){}},
    setTimeout,clearTimeout,setInterval:()=>1,clearInterval(){},
    fetch:async(url,opts)=>{calls.push({url:String(url),opts:opts||{},body:opts&&opts.body?JSON.parse(opts.body):null});return fetch?fetch(String(url),opts||{},calls.length):{ok:false,status:404,text:async()=>'{}'};}};
  vm.runInNewContext(src,ctx,{filename:'app.js'});
  const a=ctx.window.__aico;assert(a);a.S.jarvisOpen=true;
  return {a,storage,els,spoken,calls,played};
}
const ok=(obj)=>({ok:true,status:200,text:async()=>JSON.stringify(obj)});
const bad=(status,msg)=>({ok:false,status,text:async()=>JSON.stringify({error:{message:msg||('HTTP '+status)}})});
const reply=(t)=>ok({candidates:[{content:{parts:[{text:t}]}}]});
const modelOf=u=>(/models\/([^:?]+)/.exec(u)||[])[1];
let n=0;async function test(name,f){try{await f();n++;}catch(e){console.error('FAIL '+name);throw e;}}

(async()=>{
  await test('키 저장: 기본은 이 기기에 저장(다시 열어도 유지)',()=>{
    const x=harness();x.els.set('geminiRemember',Object.assign(fakeEl('geminiRemember'),{checked:true}));x.a.geminiStoreKey('AIzaTESTKEY_1234567890');
    assert.equal(x.a.geminiKey(),'AIzaTESTKEY_1234567890');assert.equal(x.storage.get('aico67_gemini_key'),'AIzaTESTKEY_1234567890');
    const y=harness();y.els.set('geminiRemember',Object.assign(fakeEl('geminiRemember'),{checked:false}));y.a.geminiStoreKey('AIzaTESTKEY_1234567890');
    assert.equal(y.a.geminiKey(),'AIzaTESTKEY_1234567890');assert.equal(y.storage.get('aico67_gemini_key'),'');
  });
  await test('저장 칸은 처음부터 체크돼 있음',()=>{
    const x=harness();x.a.renderGeminiCard&&0;assert(/id="geminiRemember" checked/.test(src));
  });
  await test('연결 끊김(network)이면 다음 모델로 넘어감',async()=>{
    const x=harness({fetch:(u)=>modelOf(u)==='gemini-3.8-flash'?Promise.reject(new TypeError('Failed to fetch')):reply('연결됨')});
    const r=await x.a.geminiCall('K'.repeat(20),{contents:[],generationConfig:{}});
    assert.equal(r.model,'gemini-3.7-flash');assert.equal(r.attempts[0].code,'network');
  });
  await test('시간 초과(abort)도 다음 모델로 넘어감',async()=>{
    const x=harness({fetch:(u,o)=>modelOf(u)==='gemini-3.8-flash'?new Promise((res,rej)=>{o.signal.addEventListener('abort',()=>{const e=new Error('aborted');e.name='AbortError';rej(e);});}):reply('ok')});
    const t0=Date.now();const r=await x.a.geminiCall('K'.repeat(20),{contents:[]},{timeoutMs:1000,budgetMs:20000});
    assert.equal(r.model,'gemini-3.7-flash');assert.equal(r.attempts[0].code,'timeout');assert(Date.now()-t0<4000);
  });
  await test('모델이 모두 없으면 Google 모델 목록에서 찾아 이어서 시도·기억',async()=>{
    const x=harness({fetch:(u)=>{
      if(/models\?pageSize/.test(u))return ok({models:[{name:'models/gemini-9.1-flash',supportedGenerationMethods:['generateContent']},{name:'models/gemini-9.1-flash-tts',supportedGenerationMethods:['generateContent']},{name:'models/text-embedding',supportedGenerationMethods:['embedContent']}]});
      return modelOf(u)==='gemini-9.1-flash'?reply('ok'):bad(404,'models/x is not found');}});
    const r=await x.a.geminiCall('K'.repeat(20),{contents:[]});
    assert.equal(r.model,'gemini-9.1-flash');assert.deepEqual(JSON.parse(x.storage.get('aico77_gemini_found')),['gemini-9.1-flash']);
    assert.equal(x.a.geminiModelOrder().indexOf('gemini-9.1-flash')>=0,true);
  });
  await test('모두 503이면 1.5초 쉬고 한 번 더 시도',async()=>{
    let round=0;const x=harness({fetch:(u,o,i)=>{if(i>6&&modelOf(u)==='gemini-3.8-flash'){round++;return reply('ok');}return bad(503,'overloaded');}});
    const r=await x.a.geminiCall('K'.repeat(20),{contents:[]});assert.equal(r.model,'gemini-3.8-flash');assert.equal(round,1);assert.equal(r.attempts.length,6);
  });
  await test('키 오류는 모델을 바꾸지 않고 바로 알려 줌',async()=>{
    const x=harness({fetch:()=>bad(400,'API key not valid. Please pass a valid API key.')});
    await assert.rejects(x.a.geminiCall('K'.repeat(20),{contents:[]}),e=>{assert.equal(e.geminiAttempts.length,1);assert.match(x.a.geminiErrText(e),/키가 올바르지 않아요/);return true;});
  });
  await test('thinking 미지원이면 minimal→low→없음 순서로 같은 모델에서 재시도',async()=>{
    const x=harness({fetch:(u,o)=>{const b=JSON.parse(o.body);const tc=b.generationConfig.thinkingConfig;if(tc)return bad(400,'thinking level '+tc.thinkingLevel+' is not supported');return reply('ok');}});
    const r=await x.a.geminiCall('K'.repeat(20),{contents:[],generationConfig:{thinkingConfig:{thinkingLevel:'minimal'}}});
    assert.equal(r.model,'gemini-3.8-flash');assert.deepEqual(x.calls.map(c=>c.body.generationConfig.thinkingConfig&&c.body.generationConfig.thinkingConfig.thinkingLevel||'none'),['minimal','low','none']);
  });
  await test('실패 이유를 모델별로 한국어로 보여 줌',()=>{
    const x=harness();const e=new Error('x');e.status=503;e.geminiAllTried=true;e.geminiAttempts=[{model:'gemini-3.8-flash',status:503},{model:'gemini-3.7-flash',status:0,code:'timeout'},{model:'gemini-3.6-flash',status:429}];
    const t=x.a.geminiErrText(e);assert.match(t,/서버가 지금 붐벼요/);assert.match(t,/시간 초과/);assert.match(t,/한도 초과/);
    const e2=new Error('t');e2.status=0;e2.code='timeout';e2.waitMs=12000;assert.match(x.a.geminiErrText(e2),/12초 안에 대답하지 않았어요/);
  });
  await test('대화 설정: 생각 최소·답 길이 1024·오늘 날짜',()=>{
    const x=harness();const b=x.a.geminiBrainBody('ctx',[],'안녕');
    assert.equal(b.generationConfig.thinkingConfig.thinkingLevel,'minimal');assert.equal(b.generationConfig.maxOutputTokens,1024);
    assert.match(b.systemInstruction.parts[0].text,/지금은 20\d\d-\d\d-\d\d/);assert.match(b.systemInstruction.parts[0].text,/잡담·상식/);
  });
  await test('Dot 모드여도 키가 없으면 Gemini 안내 배너를 보여 줌',()=>{
    const x=harness({store:{aico72_dot_mode:'1'}});const b=x.els.get('jarvisGemBanner')||(x.a.syncJarvisGeminiBanner(),x.els.get('jarvisGemBanner'));x.a.syncJarvisGeminiBanner();assert.equal(x.els.get('jarvisGemBanner').hidden,false);
  });
  const voices=[{name:'ko-kr-x-ism-local',lang:'ko-KR',localService:true,voiceURI:'a'},{name:'Google 한국의',lang:'ko-KR',localService:false,voiceURI:'b'},{name:'Microsoft SunHi Online (Natural)',lang:'ko-KR',localService:false,voiceURI:'c'},{name:'Google US English',lang:'en-US',localService:false,voiceURI:'d'}];
  await test('가장 자연스러운 한국어 목소리 자동 선택, 고른 목소리는 지킴',()=>{
    const x=harness({voices});assert.equal(x.a.jarvisPickVoice().voiceURI,'c');
    const y=harness({voices,store:{aico77_voice:'b'}});assert.equal(y.a.jarvisPickVoice().voiceURI,'b');
    const z=harness({voices});z.a.jarvisSpeakForce('안녕하세요');assert.equal(z.spoken[0].voice.voiceURI,'c');assert.equal(z.spoken[0].rate,1.05);
  });
  await test('읽기 좋게 다듬기: 기호·주소 빼기',()=>{
    const x=harness();assert.equal(x.a.jarvisSpeechText('**좋아요** 🙂 https://a.b/c 를 보세요 - 첫째'),'좋아요 링크 를 보세요, 첫째');
  });
  await test('Gemini 음성 PCM 풀기',()=>{
    const x=harness();const ch=[];const fakeCtx={createBuffer:(c,len,rate)=>({rate,len,getChannelData:()=>ch})};
    const pcm=Buffer.from(Int16Array.from([0,16384,-32768]).buffer).toString('base64');
    const b=x.a.jarvisPcmToBuffer(fakeCtx,pcm,'audio/L16;codec=pcm;rate=24000');assert.equal(b.rate,24000);assert.equal(b.len,3);assert.deepEqual(ch.slice(0,3),[0,0.5,-1]);
  });
  await test('Gemini 목소리가 꺼져 있으면 기기 목소리, 키 없으면 켜도 기기 목소리',()=>{
    const x=harness({voices,store:{aico77_gem_tts:'1'}});assert.equal(x.a.jarvisGemTtsOn(),false);x.a.jarvisSpeakForce('테스트');assert.equal(x.spoken.length,1);
  });
  const ticks=async(k=20)=>{for(let i=0;i<k;i++)await new Promise(r=>setImmediate(r));};
  await test('Gemini 목소리가 실패하면 바로 기기 목소리로 읽음',async()=>{
    const x=harness({key:'K'.repeat(20),voices,audio:true,store:{aico77_gem_tts:'1'},fetch:()=>bad(500,'tts down')});
    assert.equal(x.a.jarvisGemTtsOn(),true);x.a.jarvisSpeakForce('안녕하세요');await ticks();
    assert.equal(x.played.length,0);assert.equal(x.spoken.length,1);assert.equal(x.spoken[0].text,'안녕하세요');
    assert(x.calls.every(c=>/tts/.test(c.url)));
  });
  await test('Gemini 목소리 성공: 음성을 재생하고 끝나면 읽기 상태 해제',async()=>{
    const pcm=Buffer.from(Int16Array.from([0,100,200]).buffer).toString('base64');
    const x=harness({key:'K'.repeat(20),voices,audio:true,store:{aico77_gem_tts:'1',aico77_gem_voice:'Aoede'},fetch:()=>ok({candidates:[{content:{parts:[{inlineData:{mimeType:'audio/L16;rate=24000',data:pcm}}]}}]})});
    x.a.jarvisSpeakForce('안녕하세요');await ticks();
    assert.equal(x.played.length,1);assert.equal(x.spoken.length,0);
    const body=x.calls[0].body;assert.deepEqual(body.generationConfig.responseModalities,['AUDIO']);assert.equal(body.generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName,'Aoede');
    assert.equal(x.a.jarvisSpeakingNow(),true);x.played[0].onended();assert.equal(x.a.jarvisSpeakingNow(),false);
  });
  console.log(n+' v77 gemini-voice tests passed');
})().catch(e=>{console.error(e);process.exit(1);});
