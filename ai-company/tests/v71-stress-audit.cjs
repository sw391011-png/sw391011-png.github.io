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
const groups={}, issues={};
const a=harness().a, ids=core.IDS, stamp='2026-12-23', started=Date.now();
const eq=(a,b)=>assert.equal(a,b);
const pad=n=>String(n).padStart(2,'0');
const date=n=>new Date(Date.UTC(2026,11,23+n)).toISOString().slice(0,10);
const ts=(d,t='09:00')=>d+'T'+t+':00+09:00';
const evt={id:'S-001',title:'test',start:ts(stamp),durationMin:30};
const req='BR-20261223-001';
async function test(group,issue,label,fn){
 const g=groups[group]??=( {total:0,pass:0,fail:0});g.total++;
 try{await fn();g.pass++}catch(e){g.fail++;const q=issues[issue]??={count:0,examples:[]};q.count++;if(q.examples.length<2)q.examples.push({label,error:String(e.message).slice(0,350)});}
}
(async()=>{
 for(let h=0;h<24;h++)for(const m of [0,1,15,30,59])await test('날짜·시간','valid-clock',pad(h)+':'+pad(m),()=>eq(a.hhmmToMin(pad(h)+':'+pad(m)),h*60+m));
 for(let m=1;m<60;m++)await test('날짜·시간','invalid-24h','24:'+pad(m),()=>eq(a.hhmmToMin('24:'+pad(m)),null));
 for(const d of ['2026-02-30','2026-02-29','2026-04-31','2026-13-01','2026-00-01','2026-12-00','2026-12-32','2027-11-31'])for(const t of ['09:00','12:30','23:59'])await test('날짜·시간','invalid-date',ts(d,t),()=>eq(a.parseIsoWall(ts(d,t)),null));
 for(const h of [25,26,29,99])for(const m of [0,30,59])await test('날짜·시간','invalid-iso-hour',ts(stamp,pad(h)+':'+pad(m)),()=>eq(a.parseIsoWall(ts(stamp,pad(h)+':'+pad(m))),null));
 for(let h=0;h<24;h++)await test('날짜·시간','UTC conversion',h+':30Z',()=>{const p=a.parseIsoWall(stamp+'T'+pad(h)+':30:00Z');const expected=new Date(Date.UTC(2026,11,23,h+9,30)).toISOString();eq(p.dateKey,expected.slice(0,10));eq(p.hh,+expected.slice(11,13));eq(p.mm,30)});
 for(let n=-31;n<=31;n++)await test('날짜·시간','date-add',String(n),()=>eq(a.dateKeyAdd(stamp,n),date(n)));
 for(let h=1;h<=12;h++)for(const dur of [1,2,3])for(const mer of ['오전','오후'])for(const format of ['시','시 30분',':00']){
   const input='내일 '+mer+' '+(format===':00'?pad(h)+format:h+format)+' '+dur+'시간 회의';
   const expected=pad(h%12+(mer==='오후'?12:0))+':'+(format==='시 30분'?'30':'00');
   await test('자연어 일정',format==='시'?'duration-eaten':'valid-schedule-sentence',input,()=>{const r=a.parseScheduleSentence(input,stamp);eq(r.start,expected);eq(r.durationMin,dur*60);eq(r.dateKey,date(1));eq(r.title,'회의')});
 }
 for(const d of ['2027년 1월 15일','2026년 12월 24일','2027년 2월 1일','2027년 3월 5일'])for(const mer of ['오전','오후'])await test('자연어 일정','explicit-date-unsupported',d+' '+mer+' 9시 미팅',()=>{const m=d.match(/\d+/g);eq(a.parseScheduleSentence(d+' '+mer+' 9시 미팅',stamp).dateKey,m[0]+'-'+pad(m[1])+'-'+pad(m[2]))});
 for(const start of [0,1,2,3,4])for(const interval of [2,3])for(let n=1;n<=12;n++){
   let d=date(start);let offset=(8-new Date(d+'T00:00:00Z').getUTCDay())%7||7;
   const when=date(start+offset+7*(n-1));
   await test('반복 일정','weekly-week-boundary',d+' → '+when+' / '+interval,()=>eq(a.schedOccursOn({...evt,start:ts(d),rrule:'FREQ=WEEKLY;INTERVAL='+interval+';BYDAY=MO'},when),n%interval===0));
 }
 for(const interval of [1,2,3,4])for(let n=0;n<15;n++)await test('반복 일정','daily',interval+'/'+n,()=>eq(a.schedOccursOn({...evt,rrule:'FREQ=DAILY;INTERVAL='+interval+';UNTIL=20261230'},date(n)),n<=7&&n%interval===0));
 for(const name of ['뮤즈','피클','하크','버드','그록','닷','클로드','듀엣','안티그래비티'])for(const cmd of ['자료 조사해줘','보고서 작성해줘','일정 검토해줘','업무 분석해줘'])await test('자비스 의도','direct-target',name+'에게 '+cmd,()=>{const r=a.jarvisClassify(name+'에게 '+cmd,true);eq(r.kind,'route')});
 for(const tab of ['업무','일정','결과물','멤버','설정','동화'])for(const action of ['디자인 수정해줘','속도 개선해줘','접근성 점검해줘','레이아웃 고쳐줘','새로 만들어줘','문제 분석해줘'])await test('자비스 의도','work-misroute',tab+' 화면 '+action,()=>{const t=tab+' 화면 '+action;assert(core.explicitWork(t));assert(a.jarvisClassify(t,true).kind!=='move','업무 지시가 화면 이동으로 분류됨')});
 for(const prefix of ['오늘 일정','스케줄','업무현황','작업현황','최근 결과물','막힌 일','누가 일'])for(const verb of ['취소해줘','완료 처리해줘','실행해줘','중지해줘','재개해줘','연기해줘'])await test('자비스 의도','write-as-read',prefix+' '+verb,()=>eq(core.readQuery(prefix+' '+verb),false));
 for(const object of ['회원 구독','외부 서비스','유료 계약','공용 링크','초대장'])for(const v of ['해지해줘','환불해줘','비활성화해줘','대외 발송해줘','공유해줘'])await test('승인 보호','approval-scope',object+' '+v,()=>eq(core.requiresReview(object+' '+v),true));
 for(const word of ['게시','업로드','송금','삭제','결제','배포','구매','예약','권한 변경','이메일'])for(const target of ['문서','자료'])await test('승인 보호','approval-known',target+' '+word+'해줘',()=>eq(core.requiresReview(target+' '+word+'해줘'),true));
 for(const target of ids)for(const other of ids.filter(s=>s!==target)){
   const bridge={[target]:{items:[{id:req,status:'done',title:'report'}]},results:{items:[{requestId:req,from:other,summary:'unrelated',files:['artifacts/result.md']}]}};
   await test('결과물·상태','wrong-agent-result',target+' ← '+other,()=>{const r=core.mergeRows(bridge,{[target]:{ok:true,at:Date.now()},results:{ok:true,at:Date.now()}})[0];eq(r.summary,'');eq(r.files.length,0)});
   bridge.results.items[0].from=target;
   await test('결과물·상태','correct-agent-result',target+' '+other,()=>{const r=core.mergeRows(bridge,{[target]:{ok:true,at:Date.now()},results:{ok:true,at:Date.now()}})[0];eq(r.summary,'unrelated');eq(r.files.length,1)});
 }
 for(const target of ids)for(const min of [3,5,10,30,60,120,720,1440])await test('결과물·상태','stale-status',target+' '+min+'분 경과',()=>{const r=core.mergeRows({[target]:{items:[{id:req,status:'in_progress'}]}},{[target]:{ok:true,at:Date.now()-min*60000},results:{ok:true,at:Date.now()-min*60000}})[0];eq(r.displayStatus,'unknown')});
 for(let i=0;i<ids.length;i++)for(let j=i+1;j<ids.length;j++)await test('결과물·상태','duplicate-id',ids[i]+' '+ids[j],()=>{const b={[ids[i]]:{items:[{id:req,status:'done'}]},[ids[j]]:{items:[{id:req,status:'done'}]},results:{items:[{requestId:req,files:['artifacts/demo.md']}]}};const rows=core.mergeRows(b,{[ids[i]]:{ok:true,at:Date.now()},[ids[j]]:{ok:true,at:Date.now()},results:{ok:true,at:Date.now()}});assert(rows.every(r=>r.duplicate&&r.displayStatus==='unknown'&&r.files.length===0))});
 for(const prefix of ['claude','bird','dot','duet','grok','antigravity','work','artifacts','muse','hark','pickle','attachments'])for(const f of ['report.md','result.pdf','status.txt','chart.png','summary.csv','memo.json','draft.html'])await test('결과물 경로','path-inconsistent',prefix+'/'+f,()=>{const p=prefix+'/'+f;eq(Boolean(core.resultFiles({files:[p]}).length),Boolean(a.artNormPath(p)))});
 for(const target of ids)for(const variant of [0,1,2,3])await test('지시 전달·저장','bridge-good-conflict',target+'/'+variant,async()=>{const k='bridge/to-'+target+'.json';const x=harness({[k]:{items:[]}});x.conflict(k,d=>({...d,items:[{id:'BR-20261223-00'+(variant+1),status:'pending'}]}));const o=await x.a.bridgeSend(target,'테스트 '+variant);eq(x.read(k).items.length,2);eq(x.read(k).items[1].id,o.item.id)});
 for(const target of ids)for(const bad of [[null],[{id:''}],[{id:req},{id:req}],[{title:'missing id'}]])await test('지시 전달·저장','bad-queue-rows',target+' '+JSON.stringify(bad),async()=>{const k='bridge/to-'+target+'.json';const x=harness({[k]:{items:bad}});try{await x.a.bridgeSend(target,'테스트')}catch(e){}eq(x.calls.filter(c=>c.method==='PUT').length,0)});
 for(const target of ids)for(const mode of ['missing','malformed','wrong-root'])await test('지시 전달·저장','bad-queue-document',target+'/'+mode,async()=>{const k='bridge/to-'+target+'.json';const x=harness(mode==='missing'?{}:{[k]:mode==='malformed'?'{no':{other:[]}});await assert.rejects(x.a.bridgeSend(target,'test'));eq(x.calls.filter(c=>c.method==='PUT').length,0)});
 for(const k of ['tasks.json','schedule.json'])for(const token of ['','new-token'])for(let n=0;n<6;n++)await test('연결·계정 변경','stale-read-token',k+'/'+token+'/'+n,async()=>{const task=k==='tasks.json',x=harness({[k]:task?{tasks:[{id:'T-001',title:'sample'+n,status:'planned'}]}:{events:[{...evt,title:'sample'+n}]}});x.onGet(()=>x.a.S.token=token);await x.a[task?'loadTasks':'loadSchedule'](true);eq(x.a.S[task?'tasksDoc':'scheduleDoc'],null)});
 for(let n=-12;n<=12;n++)if(n!==0)await test('일정 저장·충돌','nonexistent-occurrence',date(n),async()=>{const x=harness({'schedule.json':{events:[evt],overrides:{}}});try{await x.a.toggleScheduleDone(evt.id,date(n),true)}catch(e){}eq(x.calls.filter(c=>c.method==='PUT').length,0)});
 for(const wanted of [true,false])for(const concurrent of [true,false])for(let n=0;n<9;n++)await test('일정 저장·충돌','conflict-state',wanted+'/'+concurrent+'/'+n,async()=>{const k='schedule.json';const x=harness({[k]:{events:[evt],overrides:{[stamp]:{[evt.id]:{done:!wanted,note:'initial'}}}}});x.conflict(k,d=>({...d,overrides:{[stamp]:{[evt.id]:{done:concurrent,note:'other-device-'+n}}}}));await x.a.toggleScheduleDone(evt.id,stamp,wanted);const v=x.read(k).overrides[stamp][evt.id];eq(Boolean(v.done),wanted);eq(v.note,'other-device-'+n)});
 for(const k of ['tasks.json','schedule.json'])for(let n=0;n<12;n++)await test('지시 전달·저장','doc-conflict',k+'/'+n,async()=>{const list=k==='tasks.json'?'tasks':'events',x=harness({[k]:{[list]:[{id:'first'}],other:0}});x.conflict(k,d=>({...d,other:n+1}));await x.a[k==='tasks.json'?'commitTasks':'commitSchedule'](d=>{d[list].push({id:'new'});return {changed:true}});eq(x.read(k).other,n+1);eq(x.read(k)[list].length,2)});
 const unique=new Set();
 for(const target of ids)for(let n=0;n<12;n++)await test('지시 전달·저장','request-id',target+'/'+n,()=>{const id=a.nextBridgeId(target);assert(core.requestId(id));assert(!unique.has(id));unique.add(id)});
 await test('일정 저장·충돌','invalid-schedule-save','불가능 날짜·시각',async()=>{const x=harness({'schedule.json':{events:[],overrides:{}}});try{await x.a.saveScheduleEvent({title:'test',dateKey:'2026-02-30',start:'25:30',durationMin:30})}catch(e){}eq(x.calls.filter(c=>c.method==='PUT').length,0)});
 const totals=Object.values(groups).reduce((a,b)=>({total:a.total+b.total,pass:a.pass+b.pass,fail:a.fail+b.fail}),{total:0,pass:0,fail:0});
 const report={totals,groups,issues,elapsedMs:Date.now()-started};console.log(JSON.stringify({totals,groups,issues:Object.fromEntries(Object.entries(issues).map(([k,v])=>[k,{count:v.count,example:v.examples[0]}])),elapsedMs:report.elapsedMs},null,2));if(totals.fail)process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1});
