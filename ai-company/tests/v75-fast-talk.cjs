// v75 빠른 대화(티키타카) 회귀 검사: Dot 모드 + Gemini 키 → Gemini가 먼저 답하고 일은 Dot에게.
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto').webcrypto;
const src=fs.readFileSync(path.join(__dirname,'..','app.js'),'utf8');
const core=require('../jarvis-core.js');

function harness({key='',dot=false,fast=null,reply=null}={}){
  const storage=new Map([['aico79_team','0']]);  // v79: 한 명 확인 카드 흐름을 검사하므로 전원 협업은 끔
  if(key)storage.set('aico67_gemini_key',key);
  if(dot)storage.set('aico72_dot_mode','1');
  if(fast!==null)storage.set('aico75_fast_talk',fast?'1':'0');
  const calls=[],geminiBodies=[];
  const ctx={console,Date,URL,URLSearchParams,TextDecoder,TextEncoder,Uint32Array,Uint8Array,atob,btoa,crypto,location:{hostname:'localhost',protocol:'http:',search:'',hash:''},navigator:{},
    document:{readyState:'loading',addEventListener(){},getElementById(){return null},querySelector(){return null},querySelectorAll(){return[]}},
    window:{crypto,AicoJarvis:core,addEventListener(){}},localStorage:{getItem:k=>storage.has(k)?storage.get(k):null,setItem:(k,v)=>storage.set(k,v)},sessionStorage:{getItem(){return null},setItem(){}},
    setTimeout(){return 0},clearTimeout(){},setInterval(){return 0},clearInterval(){},
    fetch:async(url,opts)=>{
      calls.push({url,method:(opts&&opts.method)||'GET'});
      if(String(url).includes('generativelanguage')){
        geminiBodies.push(JSON.parse(opts.body));
        const text=JSON.stringify(reply||{reply:'네, 바로 할게요.',action:'none',target:'',taskTitle:'',instructions:'',priority:'normal',navTarget:''});
        return {status:200,ok:true,text:async()=>JSON.stringify({candidates:[{content:{parts:[{text}]}}]})};
      }
      return {status:404,ok:false,text:async()=>JSON.stringify({message:'missing'})};
    }};
  vm.runInNewContext(src,ctx,{filename:'app.js'});
  const a=ctx.window.__aico;assert(a);a.S.token='mock';a.S.jarvisOpen=true;
  return {a,calls,geminiBodies,storage};
}
const ticks=async(n=30)=>{for(let i=0;i<n;i++)await new Promise(r=>setImmediate(r));};
let n=0;
async function test(name,f){await f();n++;}

(async()=>{
  await test('Dot 모드 + 키 없음: 기존 Dot 확인 흐름 그대로',async()=>{
    const x=harness({dot:true});
    x.a.jarvisSend('랭킹킹 정리해줘');
    const p=x.a.jarvisPendingInfo();assert(p);assert.equal(p.type,'dot-question');assert.equal(x.geminiBodies.length,0);
  });
  await test('Dot 모드 + 키 + 빠른 대화 기본값: Gemini가 먼저 답함',async()=>{
    const x=harness({key:'k-test',dot:true});
    x.a.jarvisSend('하상슈야 잘 들려?');await ticks();
    assert.equal(x.geminiBodies.length,1);assert.equal(x.a.jarvisPendingInfo(),null);
  });
  await test('빠른 대화를 끄면 Dot 흐름으로 돌아감',async()=>{
    const x=harness({key:'k-test',dot:true,fast:false});
    x.a.jarvisSend('하상슈야 잘 들려?');await ticks();
    assert.equal(x.geminiBodies.length,0);const p=x.a.jarvisPendingInfo();assert(p);assert.equal(p.type,'dot-question');
  });
  await test('빠른 대화에서 담당이 없는 일은 Dot에게 초안',async()=>{
    const x=harness({key:'k-test',dot:true,reply:{reply:'오늘 숫자 확인을 Dot에게 맡길게요.',action:'bridge',target:'',taskTitle:'랭킹킹 숫자 확인',instructions:'오늘 랭킹킹 숫자 확인',priority:'normal',navTarget:''}});
    x.a.jarvisSend('랭킹킹 오늘 숫자 확인해서 정리해 줘');await ticks();
    const p=x.a.jarvisPendingInfo();assert(p,'초안이 있어야 해요');assert.equal(p.target,'dot');
  });
  await test('Dot 모드가 아니면 담당 없는 일은 뮤즈에게 초안',async()=>{
    const x=harness({key:'k-test',reply:{reply:'뮤즈에게 맡길게요.',action:'bridge',target:'',taskTitle:'랭킹킹 숫자 확인',instructions:'오늘 랭킹킹 숫자 확인',priority:'normal',navTarget:''}});
    x.a.jarvisSend('랭킹킹 오늘 숫자 확인해서 정리해 줘');await ticks();
    const p=x.a.jarvisPendingInfo();assert(p);assert.equal(p.target,'muse');
  });
  await test('지시문에 말귀·티키타카 규칙과 별명이 들어감',async()=>{
    const x=harness({key:'k-test',dot:true});
    x.a.jarvisSend('그거 어떻게 됐어?');await ticks();
    const sys=x.geminiBodies[0].systemInstruction.parts[0].text;
    for(const s of ['말귀 규칙','하상슈','짧은 되물음','앞 대화','기본 담당 Dot'])assert(sys.includes(s),s);
  });
  await test('빠른 대화에서 Gemini가 실패하면 Dot 초안으로 넘어감',async()=>{
    // Gemini 응답을 빈 답으로 만들어 실패시키기
    const y=harness({key:'k-test',dot:true,reply:{reply:'',action:'none'}});
    y.a.jarvisSend('하상슈야 잘 들려?');await ticks();
    const p=y.a.jarvisPendingInfo();assert(p);assert.equal(p.type,'dot-question');
  });
  await test('대화 기억 12턴',()=>{const x=harness();assert.equal(x.a.JARVIS_HISTORY_TURNS,12);});
  await test('앞 대화가 다음 요청에 함께 감',async()=>{
    const x=harness({key:'k-test',dot:true});
    x.a.jarvisSend('내일 동화 뭐 올리지?');await ticks();
    x.a.jarvisSend('그거 제목도 정해 줘');await ticks();
    assert.equal(x.geminiBodies.length,2);assert(x.geminiBodies[1].contents.length>=3);
  });
  console.log(n+' v75 fast-talk tests passed');
})().catch(e=>{console.error(e);process.exit(1);});
