/* Intentionally opt-in; a "secret" Gist is not a private repository. */
(function(){
  'use strict';
  const C=()=>window.AicoCore,B=()=>window.SettingsBackup;
  const GIST_CONFIG_KEY='aico_gist_config',GIST_FILENAME='aico-settings.json',DELAY=5*60*1000;
  const API='https://api.github.com',RAW_HOST='gist.githubusercontent.com';
  const DEFAULT_CATEGORIES=['theme','preferences'];
  const GIST_ID=/^[a-f\d]{6,64}$/i,REVISION=/^[a-f\d]{40,64}$/i;
  const nowMode=()=>String(C().namespace || (C().getData()?.isDemo?'demo':'connected'));
  const selectedCategories=arr=>B().selectCategories(Array.isArray(arr)?arr:DEFAULT_CATEGORIES);
  let timer=null, initialized=false, busy=false, lastMode=null;
  function loadConfig(){
    const raw=C().get(GIST_CONFIG_KEY,{})||{};
    return {
      token:typeof raw.token==='string'?raw.token:'',
      gistId:typeof raw.gistId==='string'&&GIST_ID.test(raw.gistId)?raw.gistId:'',
      auto:raw.auto===true && raw.autoNamespace===nowMode(),
      autoNamespace:raw.autoNamespace===nowMode()?raw.autoNamespace:'',
      categories:selectedCategories(raw.categories),
      lastBackup:typeof raw.lastBackup==='string'?raw.lastBackup:'',
      lastBackupAt:typeof raw.lastBackupAt==='string'?raw.lastBackupAt:'',
      lastError:typeof raw.lastError==='string'?raw.lastError:''
    };
  }
  function saveConfig(input){
    const token=String(input.token||'').trim(),gistId=String(input.gistId||'').trim();
    if(token.length>1024||/\s|[\x00-\x1f]/.test(token))throw new Error('토큰 형식이 잘못되었어요.');
    if(gistId&&!GIST_ID.test(gistId))throw new Error('Gist ID만 입력해 주세요.');
    if(input.auto&&!token)throw new Error('자동 백업에는 Gist 권한 토큰이 필요해요.');
    const cfg={token,gistId,auto:input.auto===true,autoNamespace:input.auto===true?nowMode():'',categories:selectedCategories(input.categories),lastBackup:typeof input.lastBackup==='string'?input.lastBackup:'',lastBackupAt:typeof input.lastBackupAt==='string'?input.lastBackupAt:'',lastError:typeof input.lastError==='string'?input.lastError:''};
    if(C().set(GIST_CONFIG_KEY,cfg)===false)throw new Error('설정을 저장하지 못했어요. 저장 공간을 확인해 주세요.');
    return cfg;
  }
  function toast(type,title,message=''){if(window.Toast?.show)window.Toast.show({type,title,message});else C().notify?.({type,title,message});}
  const permissionError=status=>({401:'GitHub 인증 실패: 토큰을 확인해 주세요.',403:'Gist 권한이 없거나 요청 한도에 도달했어요.',404:'Gist를 찾을 수 없어요. ID와 권한을 확인해 주세요.',422:'GitHub가 요청을 검증하지 못했어요.',429:'요청이 너무 많아요. 나중에 다시 시도하세요.'}[status]||'GitHub 요청 실패 ('+status+').');
  async function boundedText(res,limit){
    const length=Number(res.headers?.get?.('content-length'));
    if(length>limit)throw new Error('응답이 너무 커요.');
    if(!res.body?.getReader){const txt=await res.text();if(B().jsonSize(txt)>limit)throw new Error('응답이 너무 커요.');return txt;}
    const reader=res.body.getReader(),dec=new TextDecoder();let bytes=0,txt='';
    try{while(true){const chunk=await reader.read();if(chunk.done)break;bytes+=chunk.value.byteLength;if(bytes>limit){await reader.cancel();throw new Error('응답이 너무 커요.');}txt+=dec.decode(chunk.value,{stream:true});}return txt+dec.decode();}finally{reader.releaseLock();}
  }
  async function api(path,cfg,method='GET',body){
    if(!cfg?.token)throw new Error('먼저 Gist 권한 토큰을 입력해 주세요.');
    // All authenticated calls terminate at api.github.com. Redirects are forbidden.
    if(!/^\/(?:user|gists(?:\/[a-f\d]{6,64}(?:\/[a-f\d]{40,64})?)?)$/i.test(path))throw new Error('허용되지 않은 GitHub API 경로예요.');
    const ctrl=new AbortController(),timeout=setTimeout(()=>ctrl.abort(),15000);
    try{
      const res=await fetch(API+path,{method,headers:{Authorization:'Bearer '+cfg.token,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28',...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined,signal:ctrl.signal,redirect:'error',credentials:'omit',cache:'no-store'});
      if(!res.ok)throw new Error(permissionError(res.status));
      try{return JSON.parse(await boundedText(res,12*1024*1024));}catch(err){if(err instanceof SyntaxError)throw new Error('GitHub 응답 형식이 잘못되었어요.');throw err;}
    }catch(err){if(err.name==='AbortError')throw new Error('GitHub 연결 시간이 초과됐어요.');if(err instanceof TypeError)throw new Error('GitHub에 연결할 수 없어요. 인터넷 연결과 브라우저 정책을 확인해 주세요.');throw err;}
    finally{clearTimeout(timeout);}
  }
  function checkGist(gist,owner,expectedId,requireFile=true){
    if(!gist||gist.public!==false)throw new Error('공개 Gist에는 백업하지 않습니다. 새 비공개(비검색) Gist를 사용하세요.');
    if(!owner?.id||gist.owner?.id!==owner.id)throw new Error('본인 소유 Gist만 사용할 수 있어요.');
    if(!GIST_ID.test(gist.id||'')||(expectedId&&expectedId.toLowerCase()!==gist.id.toLowerCase()))throw new Error('Gist 식별자가 일치하지 않아요.');
    if(requireFile&&!gist.files?.[GIST_FILENAME])throw new Error('AI 회사 백업 파일이 없는 Gist예요.');
    return gist;
  }
  async function fetchGist(cfg=loadConfig(),sha=''){
    if(!cfg.gistId||!GIST_ID.test(cfg.gistId))throw new Error('먼저 Gist ID를 연결해 주세요.');
    if(sha&&!REVISION.test(sha))throw new Error('리비전 ID가 올바르지 않아요.');
    const owner=await api('/user',cfg);
    return checkGist(await api('/gists/'+cfg.gistId+(sha?'/'+sha:''),cfg),owner,cfg.gistId);
  }
  function validateRawURL(raw,id){
    let u;try{u=new URL(raw);}catch(_){throw new Error('백업 원문 URL이 올바르지 않아요.');}
    const parts=u.pathname.split('/').filter(Boolean);
    if(u.protocol!=='https:'||u.hostname!==RAW_HOST||u.port||u.username||u.password||u.search||u.hash||parts.length<4||parts[1].toLowerCase()!==id.toLowerCase()||parts[2]!=='raw'||parts[parts.length-1]!==GIST_FILENAME)throw new Error('허용되지 않은 Gist 원문 URL이에요.');
    return u.toString();
  }
  async function readBackupFile(gist){
    const file=gist?.files?.[GIST_FILENAME];
    if(!file)throw new Error('백업 파일이 없어요.');
    if(Number(file.size)>B().MAX_BYTES)throw new Error('백업 파일은 2MB 이하여야 해요.');
    if(!file.truncated&&typeof file.content==='string')return B().parseImport(file.content);
    const url=validateRawURL(file.raw_url,gist.id);
    const ctrl=new AbortController(),timeout=setTimeout(()=>ctrl.abort(),15000);
    try{
      // Secret gist raw link may be accessed by URL. Never forward the PAT.
      const res=await fetch(url,{method:'GET',credentials:'omit',redirect:'error',cache:'no-store',signal:ctrl.signal});
      if(!res.ok)throw new Error('Gist 원문을 다운로드할 수 없어요.');
      return B().parseImport(await boundedText(res,B().MAX_BYTES));
    }finally{clearTimeout(timeout);}
  }
  function payload(cfg){return B().collectAllData(cfg.categories);}
  async function fingerprint(backup){
    const bytes=new TextEncoder().encode(JSON.stringify({categories:backup.categories,data:backup.data}));
    if(window.crypto?.subtle){const digest=await crypto.subtle.digest('SHA-256',bytes);return Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('');}
    // Used solely as an unchanged-data optimization, not authentication.
    let hash=2166136261;for(const n of bytes){hash^=n;hash=Math.imul(hash,16777619);}return (hash>>>0).toString(16)+'-'+bytes.length;
  }
  function notifyResult(result){try{window.BackupNotifications?.notifyBackupResult(result)?.catch?.(()=>{});}catch(_){}}
  async function backup({silent=false}={}){
    const cfg=loadConfig(),namespace=nowMode();
    if(silent&&(!cfg.auto||cfg.autoNamespace!==namespace))return {skipped:true};
    if(busy)return {skipped:true};
    busy=true;
    let bytes=0,keys=0;
    try{
      const data=payload(cfg),content=JSON.stringify(data,null,2);
      bytes=B().jsonSize(content);keys=Object.keys(data.data).length;
      if(!cfg.categories.length)throw new Error('백업할 분류를 선택하세요.');
      if(data.omitted.length)throw new Error('보호 항목이 포함된 분류가 있어요. 해당 분류를 해제하고 다시 시도하세요.');
      const hash=await fingerprint(data);
      if(silent&&cfg.lastBackup===hash)return {skipped:true};
      if(!silent&&!await Promise.resolve(C().confirm('선택한 '+cfg.categories.map(x=>B().LABELS[x]).join(', ')+' 설정 '+keys+'개 ('+Math.ceil(bytes/1024)+'KB)를 '+(cfg.gistId?'연결된 Gist':'새 secret Gist')+'에 전송할까요? 링크를 아는 사람은 볼 수 있으며 비공개 저장소가 아닙니다. 민감한 업무 내용은 포함하지 마세요.')))return {cancelled:true};
      if(namespace!==nowMode())throw new Error('모드가 바뀌어 백업을 취소했어요.');
      const owner=await api('/user',cfg);
      let gist;
      const body={description:'AI company local settings backup',files:{[GIST_FILENAME]:{content}}};
      if(cfg.gistId){
        checkGist(await api('/gists/'+cfg.gistId,cfg),owner,cfg.gistId);
        gist=checkGist(await api('/gists/'+cfg.gistId,cfg,'PATCH',body),owner,cfg.gistId);
      }else{
        gist=checkGist(await api('/gists',cfg,'POST',{...body,public:false}),owner,'');
      }
      if(namespace!==nowMode())return {success:true,gistId:gist.id,bytes,keys,notice:'모드 전환으로 연결 설정은 갱신하지 않았어요.'};
      const current=loadConfig();
      if(current.token===cfg.token&&current.gistId===cfg.gistId)saveConfig({...current,gistId:gist.id,lastBackup:hash,lastBackupAt:new Date().toISOString(),lastError:''});
      if(silent)notifyResult({success:true,bytes,keys});
      else toast('success','Gist 백업 완료',keys+'개 설정 · '+Math.ceil(bytes/1024)+' KB');
      return {success:true,gistId:gist.id,bytes,keys};
    }catch(err){
      const error=err instanceof Error?err.message:'알 수 없는 백업 오류';
      if(nowMode()===namespace){try{const current=loadConfig();if(current.token===cfg.token&&current.gistId===cfg.gistId)saveConfig({...current,lastError:error});}catch(_){}}
      if(silent)notifyResult({success:false,error,bytes,keys});
      else toast('error','Gist 백업 실패',error);
      return {success:false,error};
    }finally{busy=false;}
  }
  async function restore({silent=false}={}){
    try{
      const namespace=nowMode(),parsed=await readBackupFile(await fetchGist());
      if(nowMode()!==namespace)throw new Error('모드가 바뀌어 복원을 취소했어요.');
      // Never mutate state headlessly. Even silent restore can only return a validated import.
      if(!silent)B().openImportModal(parsed);
      return parsed;
    }catch(err){if(!silent)toast('error','Gist 복원 실패',err.message);else notifyResult({success:false,error:err.message});return null;}
  }
  async function testConnection(cfg=loadConfig()){
    try{
      const owner=await api('/user',cfg);
      if(cfg.gistId)checkGist(await api('/gists/'+cfg.gistId,cfg),owner,cfg.gistId);
      // GET /user does not prove write scope. Only a user-approved backup attempts mutation.
      return {success:true,message:cfg.gistId?'본인 소유 비검색 Gist 읽기 확인. 쓰기 권한은 백업할 때 확인됩니다.':'인증 성공. Gist ID 미설정으로 생성 권한은 아직 확인하지 않았어요.'};
    }catch(err){return {success:false,message:err.message};}
  }
  function scheduleAutoBackup(){
    clearTimeout(timer);timer=null;
    const ns=nowMode(),cfg=loadConfig();
    if(cfg.auto&&cfg.token&&cfg.categories.length)timer=setTimeout(()=>{
      timer=null;if(nowMode()===ns)backup({silent:true});
    },DELAY);
  }
  function onDataChanged(){if(loadConfig().auto)scheduleAutoBackup();}
  function init(){
    if(initialized)return;initialized=true;lastMode=nowMode();
    for(const name of ['tasks:changed','presets:changed','filters:changed','blacklist:changed','blacklist:history-changed','snapshots:changed','category-colors:changed','share:changed','backup-notifications:changed','sound:changed']) document.addEventListener(name,onDataChanged);
    for(const name of ['aico:mode-changed','mode:changed','aico:connection-changed','aico:data-changed'])document.addEventListener(name,()=>{const ns=nowMode();if(lastMode!==ns){clearTimeout(timer);timer=null;lastMode=ns;}});
    // No test/creation/restoration automatically at startup.
  }
  function openConfigModal(){
    const original=loadConfig(),el=document.createElement('div');el.className='aico-backup-pane aico-gist-config';
    el.innerHTML='<h2>Gist 백업 설정</h2><p class="aico-backup-warning">⚠ secret Gist는 검색되지 않을 뿐, 링크를 아는 사람에게 공개됩니다. 민감한 회사 업무·개인정보는 포함하지 마세요. Gist 전용 권한 토큰만 사용하고 다른 저장소 토큰은 입력하지 마세요. <a href="https://docs.github.com/en/get-started/writing-on-github/editing-and-sharing-content-with-gists/creating-gists" rel="noopener noreferrer" target="_blank">공식 안내</a></p><div class="aico-gist-status"><strong data-connected></strong><span data-last></span></div><label>새 Gist 토큰 (비밀번호 입력)<input type="password" autocomplete="new-password" aria-label="Gist 토큰" placeholder="기존 값은 표시하지 않습니다"></label><label>Gist ID (비워두면 최초 백업 시 생성)<input type="text" maxlength="64" aria-label="Gist ID" autocomplete="off" spellcheck="false"></label><h3>전송할 로컬 설정</h3><p>기본은 테마·알림 설정만 보냅니다. 업무·검색어·프리셋은 선택 시 포함될 수 있어요.</p><div class="aico-backup-categories" data-categories></div><label class="aico-gist-auto"><input type="checkbox" data-auto>설정 변경 후 5분 뒤 자동 백업 (이 브라우저가 열려 있을 때만)</label><p data-size></p><details><summary>전송할 JSON 미리보기</summary><textarea readonly rows="6" aria-label="서버로 보낼 JSON 미리보기"></textarea></details><p role="status" data-result></p><div id="gist-notifications-section"></div><div class="aico-backup-actions"><button type="button" data-history>버전 이력</button><button type="button" data-disconnect>연결 해제</button><button type="button" data-test>연결 테스트</button><button type="button" data-save>설정 저장</button><button type="button" data-restore>복원</button><button type="button" data-backup>지금 백업</button></div>';
    const password=el.querySelector('input[type=password]'),id=el.querySelector('input[type=text]'),auto=el.querySelector('[data-auto]'),status=el.querySelector('[data-result]'),categories=el.querySelector('[data-categories]');
    id.value=original.gistId;auto.checked=original.auto;
    for(const cat of Object.keys(B().CATEGORY_MAP)){
      if(!B().CATEGORY_MAP[cat].length)continue;
      const label=document.createElement('label'),input=document.createElement('input');input.type='checkbox';input.checked=original.categories.includes(cat);input.value=cat;label.append(input,document.createTextNode(' '+B().LABELS[cat]));categories.append(label);
    }
    const getInput=()=>({...loadConfig(),token:password.value.trim()||loadConfig().token,gistId:id.value.trim(),auto:auto.checked,categories:[...categories.querySelectorAll('input:checked')].map(x=>x.value)});
    const report=text=>{status.textContent=text;};
    const refresh=()=>{
      try{
        const data=B().collectAllData(getInput().categories),content=JSON.stringify(data,null,2);
        el.querySelector('textarea').value=content;
        el.querySelector('[data-size]').textContent=Object.keys(data.data).length+'개 키 · '+Math.ceil(B().jsonSize(content)/1024)+' KB'+(data.omitted.length?' · 보호 항목 '+data.omitted.length+'개 제외':'');
      }catch(err){el.querySelector('textarea').value='';el.querySelector('[data-size]').textContent=err.message;}
      const current=loadConfig();
      el.querySelector('[data-connected]').textContent=current.token&&current.gistId?'연결 설정됨':current.token?'토큰 설정됨':'미연결';
      el.querySelector('[data-last]').textContent=current.lastBackupAt?'마지막 백업: '+new Date(current.lastBackupAt).toLocaleString('ko-KR'):'백업 이력 없음';
      if(current.lastError)report('마지막 오류: '+current.lastError);
      el.querySelector('[data-history]').disabled=!(current.token&&current.gistId);
    };
    categories.onchange=refresh;refresh();
    const saveInput=async()=>{
      let cfg=getInput(),prev=loadConfig();
      const changedAuth=cfg.token!==prev.token||cfg.gistId!==prev.gistId;
      const changedCats=JSON.stringify(cfg.categories)!==JSON.stringify(prev.categories);
      if(!cfg.categories.length)throw new Error('분류를 한 가지 이상 선택하세요.');
      if(cfg.auto&&(!prev.auto||changedAuth||changedCats)){
        if(!await Promise.resolve(C().confirm('자동 백업을 활성화할까요? 선택된 '+cfg.categories.map(x=>B().LABELS[x]).join(', ')+' 분류의 로컬 설정이 변경될 때마다 5분 뒤 GitHub secret Gist로 전송됩니다. 링크를 아는 사람에게 보일 수 있어요. 내용과 선택 범위를 확인했나요?')))return false;
      }
      if(changedAuth)cfg={...cfg,lastBackup:'',lastBackupAt:'',lastError:''};
      const saved=saveConfig(cfg);password.value='';id.value=saved.gistId;auto.checked=saved.auto;
      clearTimeout(timer);timer=null;if(saved.auto)scheduleAutoBackup();
      refresh();return true;
    };
    const run=(selector,handler)=>{const btn=el.querySelector(selector);btn.onclick=async()=>{if(btn.disabled)return;btn.disabled=true;try{await handler();}catch(err){report(err.message);}finally{btn.disabled=false;if(selector==='[data-history]')btn.disabled=!loadConfig().gistId;}};};
    run('[data-save]',async()=>{if(await saveInput())report('설정이 저장됐어요.');});
    run('[data-test]',async()=>{const cfg=getInput();report('GitHub 읽기 권한 확인 중…');const result=await testConnection(cfg);report(result.message);});
    run('[data-backup]',async()=>{if(!await saveInput())return;report('백업 확인 중…');const result=await backup({silent:false});if(result.success){id.value=result.gistId;report('백업 완료');}else if(result.cancelled)report('백업 취소');else report(result.error||'다른 백업 작업 중입니다.');refresh();});
    run('[data-restore]',async()=>{if(!loadConfig().gistId)throw new Error('연결 ID를 저장한 뒤 복원해 주세요.');await restore();});
    run('[data-history]',async()=>window.GistHistory?.openHistoryModal());
    run('[data-disconnect]',async()=>{if(!await Promise.resolve(C().confirm('이 브라우저에서 Gist 연결 정보를 삭제할까요? GitHub의 Gist 파일은 그대로 남습니다.')))return;clearTimeout(timer);timer=null;C().remove(GIST_CONFIG_KEY);window.RenderModals.closeModal();toast('success','연결 해제 완료');});
    window.BackupNotifications?.renderSettingsSection(el.querySelector('#gist-notifications-section'));
    window.RenderModals.openModal(el);
  }
  window.GistBackup={GIST_CONFIG_KEY,GIST_FILENAME,DELAY,loadConfig,saveConfig,backup,restore,scheduleAutoBackup,onDataChanged,openConfigModal,init,testConnection,fetchGist,readBackupFile,validateRawURL};
})();
