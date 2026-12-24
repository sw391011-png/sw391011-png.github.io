(function(){
  'use strict';
  const KEY='aico_share_history',MAX=200,core=()=>window.AicoCore;
  function loadHistory(){
    const raw=core().get(KEY,[]);
    return Array.isArray(raw)?raw.filter(r=>r&&typeof r.presetName==='string'&&r.presetName.length<=80&&typeof r.createdAt==='string'&&Number.isFinite(Date.parse(r.createdAt))&&typeof r.urlHash==='string'&&r.urlHash.length<=20).slice(0,MAX):[];
  }
  function hashURL(url){
    let hash=0x811c9dc5;
    for(const ch of new TextEncoder().encode(String(url))) {hash^=ch;hash=Math.imul(hash,0x01000193);}
    return (hash>>>0).toString(16).padStart(8,'0');
  }
  function recordShare({presetId,presetName,expiresAt,urlHash}={}){
    const name=String(presetName||'이름 없는 프리셋').slice(0,80);
    const item={
      presetId:window.PresetIO?.safeId(presetId)?presetId:null,
      presetName:name,
      expiresAt:Number.isInteger(expiresAt)&&expiresAt>0?expiresAt:null,
      urlHash:/^[0-9a-f]{8}$/i.test(urlHash||'')?urlHash:'unknown',
      createdAt:new Date().toISOString()
    };
    const history=[item,...loadHistory()].slice(0,MAX);
    if(core().set(KEY,history)===false)return false;
    core().emit('share:changed',{count:history.length});
    return true;
  }
  function summarize(history=loadHistory(), now=new Date()){
    const current=new Date(now), midnight=new Date(current);midnight.setHours(0,0,0,0);
    const monday=new Date(midnight);monday.setDate(monday.getDate()-(monday.getDay()+6)%7);
    const byName=new Map();
    const valid=(Array.isArray(history)?history:[]).filter(r=>r&&Number.isFinite(Date.parse(r.createdAt)));
    let today=0,thisWeek=0,expiredCount=0;
    for(const r of valid){
      const when=Date.parse(r.createdAt), name=r.presetName||'이름 없음';
      if(when>=midnight.getTime()&&when<=current.getTime())today++;
      if(when>=monday.getTime()&&when<=current.getTime())thisWeek++;
      if(r.expiresAt&&r.expiresAt*1000<=current.getTime())expiredCount++;
      byName.set(name,(byName.get(name)||0)+1);
    }
    return {total:valid.length,today,thisWeek,expiredCount,byName:Array.from(byName,([name,count])=>({name,count})).sort((a,b)=>b.count-a.count||a.name.localeCompare(b.name,'ko')),recent:valid.slice().sort((a,b)=>Date.parse(b.createdAt)-Date.parse(a.createdAt)).slice(0,20)};
  }
  function clearHistory(){
    core().remove(KEY);core().emit('share:changed',{count:0});
  }
  function openAnalyticsModal(){
    const wrap=document.createElement('section');wrap.className='aico-share-analytics';
    const s=summarize(),esc=core().esc;
    wrap.innerHTML='<h2>공유 기록</h2><p>이 기기에서 복사에 성공한 공유 링크만 집계합니다. 링크 방문자 수는 아닙니다.</p><div class="aico-share-kpis">'+[['총 공유',s.total],['오늘',s.today],['만료됨',s.expiredCount]].map(([label,n])=>'<div><small>'+label+'</small><strong>'+n+'</strong></div>').join('')+'</div><p>이번 주 '+s.thisWeek+'건 · 최근 최대 200건 보존</p><h3>자주 공유한 프리셋 TOP 8</h3><div class="aico-share-rank">'+(s.byName.slice(0,8).map(r=>'<div><span>'+esc(r.name)+'</span><progress max="'+Math.max(1,s.byName[0].count)+'" value="'+r.count+'"></progress><b>'+r.count+'</b></div>').join('')||'<p>아직 공유 기록이 없습니다.</p>')+'</div><h3>최근 공유 20건</h3><ol class="aico-share-timeline">'+(s.recent.map(r=>'<li><span>'+esc(r.presetName)+'</span><small>'+esc(new Date(r.createdAt).toLocaleString('ko-KR'))+' · '+(r.expiresAt?('만료 '+esc(new Date(r.expiresAt*1000).toLocaleDateString('ko-KR'))+(r.expiresAt<=Date.now()/1000?' (만료됨)':'')):'무제한')+'</small></li>').join('')||'<li>공유하지 않았습니다.</li>')+'</ol><div class="aico-inline-actions"><button type="button" data-clear>기록 전체 삭제</button><button type="button" data-close>닫기</button></div>';
    wrap.querySelector('[data-clear]').addEventListener('click',async()=>{
      if(await core().confirm('이 기기의 공유 기록을 모두 삭제하시겠어요?')){
        clearHistory();openAnalyticsModal();
      }
    });
    wrap.querySelector('[data-close]').addEventListener('click',()=>window.RenderModals.closeModal());
    window.RenderModals.openModal(wrap);
  }
  window.ShareAnalytics={HISTORY_KEY:KEY,loadHistory,hashURL,recordShare,summarize,clearHistory,openAnalyticsModal};
}());
