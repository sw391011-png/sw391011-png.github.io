(function(){
  'use strict';
  const VERSION=1, MAX_ENCODED=30000, SHARED_SESSION_KEY='aico_from_shared_url';
  const core=()=>window.AicoCore, io=()=>window.PresetIO;
  function b64urlEncode(text){
    const bytes=new TextEncoder().encode(text);let binary='';
    for(let i=0;i<bytes.length;i++)binary+=String.fromCharCode(bytes[i]);
    return btoa(binary).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  }
  function b64urlDecode(text){
    if(typeof text!=='string'||!text.length||text.length>MAX_ENCODED||!/^[-_A-Za-z0-9]+$/.test(text)||text.length%4===1)throw Error('공유 링크 형식이 올바르지 않습니다.');
    const binary=atob(text.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-text.length%4)%4));
    const bytes=Uint8Array.from(binary,ch=>ch.charCodeAt(0));
    return new TextDecoder('utf-8',{fatal:true}).decode(bytes);
  }
  function materialize(preset) {
    const excluded=window.BlacklistLinking?.resolveExcluded?.(preset);
    return io().normalizeFilters({...preset,excluded:Array.isArray(excluded)?excluded:preset.excluded});
  }
  function encodePreset(preset,expiresInDays=0, options={}) {
    const days=Number(expiresInDays||0);
    if(![0,1,7,30,90].includes(days))throw Error('만료 기간을 선택하세요.');
    const p=io().normalizePreset({...preset,id:preset.id||core().uid(),name:preset.name||'공유 프리셋'},{allowMissingId:true});
    const f=materialize(p);
    const e=days?Math.floor(Date.now()/1000+days*86400):0;
    const payload={v:VERSION,n:options.includeName===false?'':p.name,a:f.assignees,p:f.priorities,s:f.search,x:f.excluded,e,r:f.excluded_reasons,c:f.excluded_reason_categories};
    const encoded=b64urlEncode(JSON.stringify(payload));
    if(encoded.length>MAX_ENCODED)throw Error('공유할 필터가 너무 많습니다. 제외 사유나 작업 수를 줄이세요.');
    return encoded;
  }
  function decodePreset(encoded, now=Math.floor(Date.now()/1000)) {
    let p;
    try{p=JSON.parse(b64urlDecode(encoded));}catch(e){throw Error(e instanceof SyntaxError?'공유 링크의 JSON이 손상됐습니다.':e.message);}
    if(!p||Array.isArray(p)||typeof p!=='object'||p.v!==VERSION||typeof p.n!=='string'||!Array.isArray(p.a)||!Array.isArray(p.p)||typeof p.s!=='string'||!Array.isArray(p.x)||!Number.isSafeInteger(p.e)||p.e<0||p.e>253402300799)throw Error('지원하지 않는 공유 프리셋입니다.');
    if(p.e!==0&&p.e<=now)throw Error('만료된 공유 링크입니다.');
    const name=p.n||'공유 프리셋';
    const preset=io().normalizePreset({id:'shared-preview',name,assignees:p.a,priorities:p.p,search:p.s,excluded:p.x,excluded_reasons:p.r||{},excluded_reason_categories:p.c||{}});
    const {id,linked_blacklist_id,sync_name_with_blacklist,base_name,...filters}=preset;
    return {...filters,expiresAt:p.e||null};
  }
  function buildShareURL(preset,expiresInDays=0,options={}) {
    const url=new URL(window.location.href);
    /* Do not carry arbitrary existing query params/hash (which might include secrets). */
    url.search='';url.hash='';
    url.searchParams.set('tab','orchestration');
    url.searchParams.set('preset',encodePreset(preset,expiresInDays,options));
    return url.toString();
  }
  function applyFromURL() {
    const url=new URL(window.location.href);
    const encoded=url.searchParams.get('preset');
    if(encoded===null)return false;
    url.searchParams.delete('preset');
    window.history.replaceState(window.history.state,'',url.pathname+url.search+url.hash);
    try{window.sessionStorage.removeItem(SHARED_SESSION_KEY);}catch(_){}
    document.getElementById('aico-shared-banner')?.remove();
    try {
      const shared=decodePreset(encoded);
      const filters=io().normalizeFilters(shared);
      if(window.RenderKanbanFilters.saveFilters(filters)===false)throw Error('이 기기에 필터를 저장할 수 없습니다.');
      try{window.sessionStorage.setItem(SHARED_SESSION_KEY,JSON.stringify({...shared,scope:core().namespace}));}catch(_){}
      window.Toast?.show({type:'success',title:'공유 필터 적용',message:'이 기기에만 적용했습니다. 원하는 경우 프리셋으로 저장하세요.',sound:false});
      return true;
    }catch(e){
      window.Toast?.show({type:'warning',title:'공유 필터를 열 수 없음',message:e.message,sound:false});
      return false;
    }
  }
  async function copyURL(text,textarea){
    if(navigator.clipboard?.writeText){
      try{await navigator.clipboard.writeText(text);return true;}catch(_){}
    }
    if(!textarea)return false;
    textarea.focus();textarea.select();
    try{return document.execCommand('copy');}catch(_){return false;}
  }
  function openShareModal(preset){
    if(!preset){
      preset={...window.RenderKanbanFilters.loadFilters(),id:core().uid(),name:'현재 필터'};
    }
    const wrap=document.createElement('section');wrap.className='aico-preset-share';
    wrap.innerHTML='<h2>프리셋 공유</h2><p class="aico-share-privacy">공유 URL은 암호화되지 않습니다. 선택한 담당자·우선순위·검색어·제외 ID 및 사유가 들어갑니다. 링크를 아는 사람이 읽을 수 있으니 민감한 내용은 제외하세요. 인증 정보와 작업 제목은 자동으로 넣지 않습니다.</p><label class="aico-share-check"><input type="checkbox" checked data-name> 프리셋 이름 포함</label><label>유효 기간<select data-days><option value="0">무제한</option><option value="1">1일</option><option value="7" selected>7일</option><option value="30">30일</option><option value="90">90일</option></select></label><label>공유 URL<textarea rows="4" readonly aria-label="공유 URL"></textarea></label><div class="aico-share-status" role="status"></div><div class="aico-inline-actions"><button type="button" data-qr>QR 코드</button><button type="button" data-copy>URL 복사</button><button type="button" data-close>닫기</button></div>';
    const textarea=wrap.querySelector('textarea'),status=wrap.querySelector('.aico-share-status'),include=wrap.querySelector('[data-name]'),days=wrap.querySelector('[data-days]'),qr=wrap.querySelector('[data-qr]'),copy=wrap.querySelector('[data-copy]');
    let url='',expiresAt=null;
    function refresh(){
      try{
        url=buildShareURL(preset,+days.value,{includeName:include.checked});
        expiresAt=decodePreset(new URL(url).searchParams.get('preset')).expiresAt;
        textarea.value=url;qr.disabled=copy.disabled=false;
        status.textContent=url.length>1200?'URL이 '+url.length+'자입니다. QR 인식이 어려울 수 있습니다.':expiresAt?'만료: '+new Date(expiresAt*1000).toLocaleString('ko-KR'):'만료 없음';
      }catch(e){url='';textarea.value='';qr.disabled=copy.disabled=true;status.textContent=e.message;}
    }
    include.addEventListener('change',refresh);days.addEventListener('change',refresh);
    copy.addEventListener('click',async()=>{
      if(!url)return;
      if(await copyURL(url,textarea)){
        const ok=window.ShareAnalytics.recordShare({presetId:preset.id,presetName:include.checked?preset.name:'이름 없는 프리셋',expiresAt,urlHash:window.ShareAnalytics.hashURL(url)});
        status.textContent=ok?'복사했습니다. 공유 기록에 추가했어요.':'복사했지만 공유 기록은 저장되지 않았습니다.';
        window.Toast?.show({type:'success',title:'URL 복사 완료'});
      }else{status.textContent='자동 복사가 실패했습니다. 선택된 URL을 직접 복사하세요.';}
    });
    qr.addEventListener('click',()=>{if(url)window.QRShare.openQRModal(url,include.checked?preset.name:'공유 프리셋',{expiresAt});});
    wrap.querySelector('[data-close]').addEventListener('click',()=>window.RenderModals.closeModal());
    refresh();window.RenderModals.openModal(wrap);
  }
  window.PresetShare={VERSION,SHARED_SESSION_KEY,encodePreset,decodePreset,buildShareURL,applyFromURL,openShareModal,materialize,copyURL};
}());
