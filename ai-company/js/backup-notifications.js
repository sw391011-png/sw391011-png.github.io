(function(){
  'use strict';
  const KEY='aico_backup_notifications',C=()=>window.AicoCore;
  const isSupported=()=>window.isSecureContext && typeof window.Notification==='function';
  const getPermission=()=>isSupported()?window.Notification.permission:'unsupported';
  function loadSettings(){const x=C().get(KEY,{});return {onFail:x?.onFail!==false,onSuccess:x?.onSuccess===true};}
  async function requestPermission(){
    if(!isSupported())return 'unsupported';
    try{return await Notification.requestPermission();}catch(_){return getPermission();}
  }
  async function notify(title,body,options={}){
    if(getPermission()!=='granted')return false;
    // A mobile browser may require an already-installed service worker. Do not install one.
    try{
      if(navigator.serviceWorker){
        const registration=await navigator.serviceWorker.getRegistration().catch(()=>null);
        if(registration?.active && 'showNotification' in registration){await registration.showNotification(title,{body,tag:'aico-backup',...options});return true;}
      }
      new Notification(title,{body,tag:'aico-backup',...options});return true;
    }catch(_){return false;}
  }
  async function notifyBackupResult({success,error,bytes,keys}){
    const s=loadSettings();
    if(success&&!s.onSuccess||!success&&!s.onFail)return false;
    // No backup text, credentials, remote identifiers or detailed network errors on lock screens.
    return notify(success?'AI 회사 백업 완료':'AI 회사 백업 실패',success?'설정 '+(Number(keys)||0)+'개 · '+Math.ceil((Number(bytes)||0)/1024)+' KB 저장':'설정에서 연결과 저장 상태를 확인해 주세요.',{requireInteraction:!success,silent:success});
  }
  function renderSettingsSection(container){
    if(!container)return;
    const p=getPermission(),s=loadSettings(),text={granted:'허용됨',denied:'차단됨',default:'미설정',unsupported:'이 환경에서 미지원'}[p]||p;
    container.classList.add('aico-backup-notification-settings');
    container.innerHTML='<h3>백업 결과 알림 <small data-permission></small></h3><label><input type="checkbox" data-fail>자동 백업 실패 알림</label><label><input type="checkbox" data-success>자동 백업 성공 알림</label><p class="aico-backup-muted">브라우저가 열려 있고 알림 권한이 있을 때 알림을 보냅니다.</p><div data-permission-actions></div>';
    container.querySelector('[data-permission]').textContent=text;
    const fail=container.querySelector('[data-fail]'),success=container.querySelector('[data-success]');fail.checked=s.onFail;success.checked=s.onSuccess;
    const save=()=>{C().set(KEY,{onFail:fail.checked,onSuccess:success.checked});C().emit('backup-notifications:changed',{});};fail.onchange=save;success.onchange=save;
    const actions=container.querySelector('[data-permission-actions]'),btn=document.createElement('button');btn.type='button';
    if(p==='default'){btn.textContent='알림 권한 허용하기';btn.onclick=async()=>{await requestPermission();renderSettingsSection(container);};actions.append(btn);}
    if(p==='granted'){btn.textContent='테스트 알림 보내기';btn.onclick=async()=>{if(!await notify('AI 회사 테스트 알림','백업 알림이 정상 작동하는지 확인합니다.',{silent:true}))window.Toast?.show({type:'warning',title:'알림 전송 실패',message:'브라우저 알림 설정을 확인해 주세요.'});};actions.append(btn);}
    if(p==='denied'){const t=document.createElement('p');t.textContent='브라우저 사이트 설정에서 직접 권한을 바꿀 수 있어요.';actions.append(t);}
  }
  window.BackupNotifications={NOTIF_KEY:KEY,loadSettings,isSupported,getPermission,requestPermission,notify,notifyBackupResult,renderSettingsSection};
})();
