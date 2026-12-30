const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const {chromium}=require('playwright');
const root=path.join(__dirname,'..');
const modules=['demo-data','aico-core','sound-manager','notifications','render-modals','render-kanban-filters','preset-io','settings-backup','backup-notifications','gist-backup','gist-history','init-settings'];
const styles=['variables','components','modal','settings-backup','gist-backup','gist-history','backup-notifications'];
const fixture='<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+styles.map(n=>'<link rel="stylesheet" href="/css/'+n+'.css">').join('')+'</head><body><main id="aico-orchestration"><div id="sound-settings"></div></main>'+modules.map(n=>'<script src="/js/'+n+'.js"></script>').join('')+'<script>InitSettings.render();GistBackup.init();</script></body></html>';
const server=http.createServer((req,res)=>{if(req.url==='/'){res.setHeader('Content-Type','text/html; charset=utf-8');res.end(fixture);return;}const file=path.join(root,req.url);if(!file.startsWith(root)||!fs.existsSync(file)){res.writeHead(404);res.end();return;}res.setHeader('Content-Type',file.endsWith('.js')?'application/javascript; charset=utf-8':'text/css; charset=utf-8');res.end(fs.readFileSync(file));});
(async()=>{
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
try{
const page=await browser.newPage({viewport:{width:390,height:844}}), errors=[];
page.on('pageerror',e=>errors.push(e.message));
page.on('dialog',d=>d.accept());
await page.goto('http://127.0.0.1:'+server.address().port);
const initial=await page.evaluate(()=>{
  localStorage.setItem('legacy-token','private-value');
  AicoCore.set('aico_sound_enabled',false);
  AicoCore.set('aico_sound_volume',0.25);
  AicoCore.set('aico_backup_notifications',{onFail:true,onSuccess:false});
  AicoCore.set('aico_category_colors',{data:'#112233'});
  AicoCore.set('aico_gist_config',{token:'mock-gist-token',gistId:'',auto:false});
  const b=SettingsBackup.collectAllData();
  let leaked=false,invalid=false;
  try{SettingsBackup.parseImport(JSON.stringify({...b,data:{...b.data,aico_gist_config:{token:'abc'}}}));}catch(_){invalid=true}
  const malicious={...b,data:{...b.data,aico_kanban_filters:{search:'github_pat_'+('A'.repeat(30))}}};
  try{SettingsBackup.parseImport(JSON.stringify(malicious));}catch(_){leaked=true}
  window.__download=null;AicoCore.download=(name,content)=>window.__download={name,content};
  return {keys:Object.keys(b.data),invalid,leaked,containsToken:JSON.stringify(b).includes('mock-gist-token'),scope:b.source_mode};
});
assert(initial.keys.includes('aico_sound_volume'));assert(initial.invalid&&initial.leaked&&!initial.containsToken);assert.equal(initial.scope,'demo');
await page.locator('[data-backup-local]').click();
await page.locator('[data-export]').click();
const localExport=await page.evaluate(()=>JSON.parse(window.__download.content));
assert.equal(localExport.schema,'aico-settings-backup');assert.equal(localExport.data.aico_sound_volume,.25);assert(!localExport.data.aico_gist_config);
await page.keyboard.press('Escape');
const restore=await page.evaluate(()=>{
  const b=SettingsBackup.collectAllData(['preferences']);
  AicoCore.set('aico_sound_volume',.8);AicoCore.set('aico_sound_enabled',true);
  SettingsBackup.restoreData(b,['preferences'],'merge');
  const restored=AicoCore.get('aico_sound_volume');
  const without={...b,data:{aico_sound_volume:.3}};
  SettingsBackup.restoreData(without,['preferences'],'overwrite');
  const missing=AicoCore.get('aico_sound_enabled',null);
  AicoCore.set('aico_sound_enabled',false);
  const old=AicoCore.get('aico_sound_volume'),oldSet=AicoCore.set;
  let failed=false,oneShot=true;
  AicoCore.set=function(k,v){if(k==='aico_sound_volume'&&oneShot){oneShot=false;return false;}return oldSet(k,v)};
  try{SettingsBackup.restoreData(b,['preferences'],'overwrite')}catch(_){failed=true;}
  AicoCore.set=oldSet;
  return {restored,missing,failed,rolledBack:AicoCore.get('aico_sound_volume')===old,legacy:localStorage.getItem('legacy-token'),config:AicoCore.get('aico_gist_config').token};
});
assert.equal(restore.restored,.25);assert.equal(restore.missing,null);assert(restore.failed&&restore.rolledBack);assert.equal(restore.legacy,'private-value');assert.equal(restore.config,'mock-gist-token');
await page.evaluate(()=>{
  const ID='abcd1234567890',OWNER={id:123,login:'local-mock'},SHA='a'.repeat(40),OLD='b'.repeat(40);
  window.__mock={requests:[],gist:null,forcePublic:false,forceOtherOwner:false,oldContent:JSON.stringify(SettingsBackup.collectAllData(['preferences']),null,2)};
  const m=window.__mock;
  window.fetch=async(url,opts={})=>{
    m.requests.push({url:String(url),method:opts.method||'GET',headers:opts.headers||{},redirect:opts.redirect,body:opts.body?JSON.parse(opts.body):null});
    const response=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json'}});
    if(url==='https://api.github.com/user')return response(OWNER);
    if(url==='https://api.github.com/gists'&&opts.method==='POST'){
      const body=JSON.parse(opts.body);
      m.gist={id:ID,public:body.public,owner:OWNER,files:{'aico-settings.json':{...body.files['aico-settings.json'],size:body.files['aico-settings.json'].content.length}}};
      m.gist.history=[{version:SHA,committed_at:'2026-12-24T00:00:00Z',change_status:{additions:5,deletions:0}},{version:OLD,committed_at:'2026-12-23T00:00:00Z',change_status:{additions:1,deletions:0}}];
      return response(m.gist,201);
    }
    if(url==='https://api.github.com/gists/'+ID){
      if(!m.gist)return response({},404);
      if(opts.method==='PATCH'){m.gist.files['aico-settings.json']={...JSON.parse(opts.body).files['aico-settings.json']};return response(m.gist);}
      return response({...m.gist,public:m.forcePublic?true:false,owner:m.forceOtherOwner?{id:999}:OWNER});
    }
    if(url==='https://api.github.com/gists/'+ID+'/'+OLD){return response({...m.gist,files:{'aico-settings.json':{truncated:true,size:m.oldContent.length,raw_url:'https://gist.githubusercontent.com/local-mock/'+ID+'/raw/'+OLD+'/aico-settings.json'}}});}
    if(url.startsWith('https://gist.githubusercontent.com/'))return new Response(m.oldContent,{status:200});
    return response({},404);
  };
});
await page.locator('[data-backup-gist]').click();
assert(await page.locator('.aico-gist-config').isVisible());
assert(await page.locator('textarea[aria-label="서버로 보낼 JSON 미리보기"]').inputValue());
await page.locator('.aico-gist-config [data-test]').click();await page.waitForFunction(()=>document.querySelector('[data-result]').textContent.includes('인증 성공'));
assert.equal(await page.evaluate(()=>__mock.requests.some(x=>x.method!=='GET')),false);
await page.locator('[data-backup]').click();await page.waitForFunction(()=>GistBackup.loadConfig().gistId==='abcd1234567890');
const created=await page.evaluate(()=>__mock.requests.find(x=>x.method==='POST'));
assert.equal(created.body.public,false);assert.equal(created.redirect,'error');assert(!created.body.files['aico-settings.json'].content.includes('mock-gist-token'));assert.equal(created.headers.Authorization,'Bearer mock-gist-token');
await page.locator('[data-history]').click();await page.locator('.aico-gist-revision').nth(1).waitFor();
assert.equal(await page.locator('.aico-gist-revision').count(),2);
const raw=await page.evaluate(async()=>{
  const backup=await GistHistory.fetchRevisionData('b'.repeat(40));
  const x=__mock.requests.find(x=>x.url.startsWith('https://gist.githubusercontent.com/'));
  let malicious=false;
  try{GistBackup.validateRawURL('https://attacker.invalid/a','abcd1234567890')}catch(_){malicious=true}
  return {schema:backup.schema,rawNoAuth:!x.headers.Authorization,redirect:x.redirect,malicious};
});
assert.equal(raw.schema,'aico-settings-backup');assert(raw.rawNoAuth&&raw.malicious);assert.equal(raw.redirect,'error');
await page.locator('.aico-gist-revision').nth(1).getByRole('button',{name:'복원'}).click();
await page.getByRole('heading',{name:'설정 백업 복원'}).waitFor();
await page.keyboard.press('Escape');
const fail=await page.evaluate(async()=>{
  const count=__mock.requests.filter(r=>r.method==='PATCH').length;
  __mock.forcePublic=true;
  const result=await GistBackup.backup({silent:false});
  __mock.forcePublic=false;__mock.forceOtherOwner=true;
  const ownerFailure=await GistBackup.backup({silent:false});
  __mock.forceOtherOwner=false;
  const after=__mock.requests.filter(r=>r.method==='PATCH').length;
  return {result,ownerFailure,unchanged:count===after,skipped:(await GistBackup.backup({silent:true})).skipped};
});
assert(!fail.result.success&&!fail.ownerFailure.success&&fail.unchanged&&fail.skipped);
await page.locator('[data-backup-gist]').click();
await page.locator('.aico-gist-config [data-auto]').check();
await page.locator('.aico-gist-config [data-categories] input[value=preferences]').uncheck();
await page.locator('.aico-gist-config [data-save]').click();
await page.waitForFunction(()=>GistBackup.loadConfig().auto===true);
await page.keyboard.press('Escape');
const auto=await page.evaluate(async()=>{
  AicoCore.set('aico_category_colors',{data:'#445566'});
  const result=await GistBackup.backup({silent:true});
  const request=__mock.requests.filter(r=>r.method==='PATCH').at(-1);
  const payload=JSON.parse(request.body.files['aico-settings.json'].content);
  return {result,categories:payload.categories,secret:JSON.stringify(payload).includes('mock-gist-token'),skipped:(await GistBackup.backup({silent:true})).skipped};
});
assert(auto.result.success&&!auto.secret&&auto.skipped);assert.deepEqual(auto.categories,['theme']);
await page.evaluate(()=>{window.__timeout=null;const real=window.setTimeout;window.setTimeout=(fn,delay,...args)=>{if(delay===300000){window.__timeout=fn;return 12345;}return real(fn,delay,...args)};GistBackup.scheduleAutoBackup();window.setTimeout=real;});
assert(await page.evaluate(()=>typeof __timeout==='function'));
await page.evaluate(async()=>{window.AicoOfficeRead={isConnected:()=>true,read:async()=>({tasks:[]})};await AicoCore.refresh(true);});
const mode=await page.evaluate(async()=>{const count=__mock.requests.length;__timeout();return {scope:AicoCore.namespace,noRequests:__mock.requests.length===count,empty:AicoCore.get('aico_gist_config',null)===null};});
assert(mode.noRequests&&mode.empty&&mode.scope==='connected');
assert.deepEqual(errors,[]);
console.log('PASS: local export/import/rollback, PAT isolation, Gist GET/POST/PATCH mock, public-Gist rejection, revision list & raw fallback without PAT, auto approval/no-change/scope guards, modal UI at 390px, zero page errors');
}finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
