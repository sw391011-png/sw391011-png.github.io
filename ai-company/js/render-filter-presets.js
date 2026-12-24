(function(){
  'use strict';
  const core=()=>window.AicoCore, io=()=>window.PresetIO;
  let selectedId=null;
  function normalizePreset(...args){return io().normalizePreset(...args);}
  function loadPresets(){return io().loadPresets();}
  function savePresets(...args){return io().savePresets(...args);}
  const stable=x=>Array.isArray(x)?x.slice().sort():x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,stable(x[k])])):x;
  function sameFilters(a,b){
    try{return JSON.stringify(stable(io().normalizeFilters(a)))===JSON.stringify(stable(io().normalizeFilters(b)));}
    catch(_){return false;}
  }
  function mergedFilters(preset){
    const merged=window.BlacklistLinking?.resolveExcluded?.(preset);
    return io().normalizeFilters({...preset,excluded:Array.isArray(merged)?merged.filter(io().safeId).slice(0,500):preset.excluded});
  }
  function applyPreset(preset,onApplied){
    if(!preset)return false;
    try{
      const p=normalizePreset(preset),before=window.RenderKanbanFilters.loadFilters(),next=mergedFilters(p);
      selectedId=p.id;
      if(window.RenderKanbanFilters.saveFilters(next)===false)throw Error('필터를 저장할 수 없습니다.');
      window.FilterDiff?.notifyDiff?.(before,next,core().getData().agents_meta);
      onApplied?.(next);return true;
    }catch(e){
      window.Toast?.show({type:'error',title:'프리셋 적용 실패',message:e.message});return false;
    }
  }
  function button(label,fn,{title,pressed,className,disabled=false}={}){
    const b=document.createElement('button');b.type='button';b.textContent=label;b.disabled=disabled;
    if(title){b.title=title;b.setAttribute('aria-label',title);}
    if(pressed!==undefined)b.setAttribute('aria-pressed',String(pressed));
    if(className)b.className=className;
    b.addEventListener('click',fn);return b;
  }
  function openLinkModal(preset,onApplied){
    const lists=window.BlacklistPresets?.loadBlacklists?.()||[];
    if(!lists.length){window.Toast?.show({type:'info',title:'연결할 블랙리스트가 없습니다.',message:'먼저 제외된 작업을 블랙리스트로 저장하세요.'});return;}
    const wrap=document.createElement('section');wrap.className='aico-preset-link';
    wrap.innerHTML='<h2>블랙리스트 연결</h2><p>연결된 블랙리스트가 변경되면 적용 시 제외 조건에도 반영됩니다.</p><label>블랙리스트<select><option value="">연결 안 함</option></select></label><label class="aico-share-check"><input type="checkbox"> 이름 동기화</label><p role="status"></p><div class="aico-inline-actions"><button type="button" data-save>저장</button><button type="button" data-cancel>취소</button></div>';
    const select=wrap.querySelector('select'),sync=wrap.querySelector('input'),status=wrap.querySelector('[role=status]');
    lists.forEach(bl=>{const opt=document.createElement('option');opt.value=bl.id;opt.textContent=bl.name+' ('+bl.taskIds.length+'건)';select.append(opt);});
    select.value=preset.linked_blacklist_id||'';sync.checked=!!preset.sync_name_with_blacklist;sync.disabled=!select.value;
    select.addEventListener('change',()=>{sync.disabled=!select.value;});
    wrap.querySelector('[data-save]').addEventListener('click',()=>{
      try{
        const applied=select.value?window.BlacklistLinking.linkBlacklist(preset.id,select.value,sync.checked):window.BlacklistLinking.unlinkBlacklist(preset.id);
        if(applied===false)throw Error('블랙리스트 변경을 저장하지 못했습니다.');
        window.RenderModals.closeModal();
        const edited=loadPresets().find(p=>p.id===preset.id);
        if(edited)applyPreset(edited,onApplied);
      }catch(e){status.textContent=e.message;}
    });
    wrap.querySelector('[data-cancel]').addEventListener('click',()=>window.RenderModals.closeModal());
    window.RenderModals.openModal(wrap);
  }
  function renderPresetBar(container,onApplied){
    if(!container)return;
    const presets=loadPresets(),filters=window.RenderKanbanFilters.loadFilters(),blacklists=window.BlacklistPresets?.loadBlacklists?.()||[],defaultId=window.PresetDefault?.getDefaultId?.();
    const active=presets.find(p=>p.id===selectedId&&sameFilters(mergedFilters(p),filters))||presets.find(p=>sameFilters(mergedFilters(p),filters));
    selectedId=active?.id||null;
    container.classList.add('aico-filter-presets');
    container.replaceChildren();
    const heading=document.createElement('div');heading.className='aico-presets-heading';
    const title=document.createElement('h3');title.textContent='필터 프리셋';heading.append(title);
    const label=document.createElement('small');label.textContent=presets.length+'개';heading.append(label);container.append(heading);
    const chips=document.createElement('div');chips.className='aico-presets-chips';chips.setAttribute('aria-label','저장된 프리셋');
    if(!presets.length){const p=document.createElement('p');p.className='aico-preset-empty';p.textContent='현재 필터를 저장하면 빠르게 다시 적용할 수 있어요.';chips.append(p);}
    presets.forEach(p=>{
      const isActive=active?.id===p.id,def=defaultId===p.id,b=blacklists.find(x=>x.id===p.linked_blacklist_id);
      const chip=document.createElement('div');chip.className='aico-preset-chip'+(isActive?' is-active':'');
      chip.append(button(def?'★':'☆',()=>window.PresetDefault.toggleDefault(p.id,onApplied),{title:(def?'기본 프리셋 해제: ':'기본 프리셋 설정: ')+p.name,pressed:def,className:'aico-preset-icon'}));
      const count=mergedFilters(p).excluded.length;
      chip.append(button(p.name+(count?' · −'+count+'제외':''),()=>applyPreset(p,onApplied),{title:p.name+' 적용',pressed:isActive,className:'aico-preset-name'}));
      if(b){const linked=document.createElement('small');linked.textContent='⊘ '+b.name;chip.append(linked);}
      chip.append(button(b?'연결 변경':'연결',()=>openLinkModal(p,onApplied),{title:p.name+' 블랙리스트 연결',className:'aico-preset-link-button'}));
      chip.append(button('✕',async()=>{
        if(!await core().confirm('“'+p.name+'” 프리셋을 삭제하시겠어요?'))return;
        try{
          if(defaultId===p.id)core().remove(window.PresetDefault.DEFAULT_ID_KEY);
          savePresets(loadPresets().filter(x=>x.id!==p.id));if(selectedId===p.id)selectedId=null;
          onApplied?.();
        }catch(e){window.Toast?.show({type:'error',title:'프리셋 삭제 실패',message:e.message});}
      },{title:p.name+' 삭제',className:'aico-preset-icon'}));
      chips.append(chip);
    });
    const current=()=>({...window.RenderKanbanFilters.loadFilters(),id:core().uid(),name:'현재 필터'});
    const controls=document.createElement('div');controls.className='aico-presets-controls';
    controls.append(button('+ 현재 필터 저장',()=>window.SharedPresetSave.openSaveModal(undefined,{onSaved:()=>onApplied?.()}),{className:'aico-preset-save'}));
    controls.append(button('내보내기',()=>io().exportPresets()),button('가져오기',()=>io().openImportFilePicker(onApplied)));
    controls.append(button('공유',()=>window.PresetShare.openShareModal(active||current())));
    const historyN=window.ShareAnalytics?.summarize?.().total||0;
    controls.append(button('기록 ('+historyN+')',()=>window.ShareAnalytics.openAnalyticsModal()));
    controls.append(button('통계',()=>window.ExcludedStats?.openStatsModal?.()));
    controls.append(button('블랙리스트 관리',()=>window.BlacklistPresets?.openManageModal?.(onApplied)));
    controls.append(button('제외 목록 저장',()=>{
      const f=window.RenderKanbanFilters.loadFilters();
      if(!f.excluded.length){window.Toast?.show({type:'info',title:'제외한 작업이 없습니다.'});return;}
      window.BlacklistPresets?.openSaveBlacklistModal?.(f.excluded,'제외 작업',onApplied);
    },{disabled:!filters.excluded.length}));
    const backup=document.createElement('select');backup.setAttribute('aria-label','백업 메뉴');
    for(const [value,label] of [['','백업 ▾'],['out','설정 JSON 내보내기'],['in','설정 가져오기'],['gist','Gist 백업 설정']]){const o=document.createElement('option');o.value=value;o.textContent=label;backup.append(o);}
    backup.addEventListener('change',()=>{
      if(backup.value==='out')window.SettingsBackup?.exportJSON?.();
      if(backup.value==='in')window.SettingsBackup?.openImportFilePicker?.();
      if(backup.value==='gist')window.GistBackup?.openConfigModal?.();
      backup.value='';
    });
    controls.append(backup);container.append(chips,controls);
  }
  window.RenderFilterPresets={KEY:'aico_filter_presets',normalizePreset,loadPresets,savePresets,applyPreset,renderPresetBar,mergedFilters,openLinkModal};
}());
