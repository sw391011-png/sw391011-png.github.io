const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'..','app.js'),'utf8');
const start=src.indexOf('  function jarvisDotWakeOn()'),end=src.indexOf('  function jarvisDotModeUi()',start);
const owner={login:'sw391011-png',id:362719004},repo='sw391011-png/aico-office',id='BR-20261223-805923667866835';
const marker='[JARVIS_DOT_WAKE_V1] '+id;
const makePR=()=>({number:8,state:'open',draft:true,user:owner,head:{ref:'test/jarvis-dot-wake-20261223',repo:{full_name:repo}},base:{ref:'main',repo:{full_name:repo,private:true}}});
function run(opts={}){
 let mode=opts.mode!==false,enabled=opts.enabled!==false,attempts=new Set(),calls=[];
 const S={token:'tok',authEpoch:1};
 const ctx={S,REPO:repo,JARVIS_DOT_WAKE_KEY:'k',DOT_SOURCE_PREFIX:'https://github.com/'+repo+'/pull/8#issuecomment-',dotWakeAttempts:attempts,jarvisDotMode:()=>mode,ls:()=>enabled?'1':'0',gh:async(p,o)=>{
  calls.push([p,o]);if(opts.changeAt===p)S.authEpoch++;
  if(p==='/user')return opts.user===undefined?owner:opts.user;
  if(p.endsWith('/pulls/8'))return opts.pr===undefined?makePR():opts.pr;
  if(opts.failPost)throw Error('network');
  return opts.comment===undefined?{id:1,body:marker,user:owner}:opts.comment;
 }};
 vm.createContext(ctx);vm.runInContext(src.slice(start,end),ctx);
 return {calls,go:(i=id)=>ctx.jarvisDotWake(i,'tok',1)};
}
(async()=>{
 let n=0;
 async function test(o,expected,posts=0,i=id){const x=run(o);assert.equal((await x.go(i)).status,expected);assert.equal(x.calls.filter(c=>c[1]?.method==='POST').length,posts);n++;return x;}
 let x=await test({},'sent',1);
 assert.equal(x.calls[2][0],'/repos/'+repo+'/issues/8/comments');assert.equal(x.calls[2][1].body.body,marker);
 assert.equal((await x.go()).status,'already-attempted');assert.equal(x.calls.length,3);n++;
 await test({enabled:false},'skipped');await test({mode:false},'skipped');await test({},'skipped',0,'invalid');
 await test({user:{...owner,id:1}},'uncertain');await test({user:{...owner,login:'other'}},'uncertain');
 for(const bad of [{state:'closed'},{number:9},{draft:false},{user:{...owner,id:1}},{head:{ref:'other',repo:{full_name:repo}}},{base:{ref:'main',repo:{full_name:repo,private:false}}},{base:{ref:'other',repo:{full_name:repo,private:true}}},{head:null}])await test({pr:{...makePR(),...bad}},'uncertain');
 await test({changeAt:'/user'},'uncertain');await test({changeAt:'/repos/'+repo+'/pulls/8'},'uncertain');
 x=await test({failPost:true},'uncertain',1);assert.equal((await x.go()).status,'already-attempted');assert.equal(x.calls.length,3);n++;
 await test({comment:{id:1,body:'wrong',user:owner}},'uncertain',1);
 await test({comment:{body:marker,user:owner}},'uncertain',1);
 console.log(n+' v73 wake tests passed');
})().catch(e=>{console.error(e);process.exitCode=1});
