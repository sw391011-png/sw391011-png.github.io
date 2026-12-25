(function(){
  'use strict';
  const SESSION_KEY='aico_from_shared_url',core=()=>window.AicoCore,io=()=>window.PresetIO;
  const FILTER_EMPTY={assignees:[],priorities:[],search:'',excluded:[],excluded_reasons:{},excluded_reason_categories:{}};
  const priorityLabels={high:'높음',mid:'보통',low:'낮음'};
  let activeEditor=null;
  const clone=x=>JSON.parse(JSON.stringify(x));
  const stable=x=>Array.isArray(x)?x.slice().sort():x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,stable(x[k])])):x;
  function isDirty(before,after){
    if(arguments.length===0){if(!activeEditor)return false;before=activeEditor.original;after=activeEditor.current();}
    return JSON.stringify(stable(before))!==JSON.stringify(stable(after));
  }
  function loadShared(){
    try{
      const raw=JSON.parse(window.sessionStorage.getItem(SESSION_KEY)||'null');
      if(!raw||typeof raw!=='object'||raw.scope!==core().namespace)return null;
      if(raw.expiresAt&&raw.expiresAt*1000<=Date.now()){window.sessionStorage.removeItem(SESSION_KEY);return null;}
      const p=io().normalizePreset({id:'shared-preview',name:raw.name||'공유 프리셋',...io().normalizeFilters(raw)});
      return {...p,expiresAt:raw.expiresAt||null};
    }catch(_){return null;}
  }
  function clearShared(){
    try{window.sessionStorage.removeItem(SESSION_KEY);}catch(_){}
    document.getElementById('aico-shared-banner')?.remove();
  }
  function makeBtn(label,pressed,fn){
    const btn=document.createElement('button');btn.type='button';btn.textContent=label;
    if(pressed!==null){btn.className='aico-preview-chip'+(pressed?' is-active':'');btn.setAttribute('aria-pressed',String(pressed));}
    btn.addEventListener('click',fn);return btn;
  }
  function openSaveModal(suggestedName,options={}){
    const shared=options.fromShared?loadShared():null;
    const starting=options.preset||shared||window.RenderKanbanFilters.loadFilters()||FILTER_EMPTY;
    let filters;
    try{filters=io().normalizeFilters(starting);}catch(_){filters=clone(FILTER_EMPTY);}
    const original=clone(filters),meta=core().getData().agents_meta||{},tasks=core().tasks();
    const blacklists=window.BlacklistPresets?.loadBlacklists?.()||[];
    let linked=starting.linked_blacklist_id||null,sync=!!starting.sync_name_with_blacklist;
    let initialName=suggestedName||starting.base_name||starting.name||'새 프리셋',offset=0;
    const wrap=document.createElement('section');wrap.className='aico-shared-preview';
    wrap.innerHTML='<h2>프리셋 미리보기 후 저장</h2><label>프리셋 이름<input data-name maxlength="80" placeholder="이름 필수"></label><div class="aico-preview-controls"><h3>담당자</h3><div data-agents></div><h3>우선순위</h3><div data-priorities></div><label>검색어<input data-search maxlength="200" type="search"></label><button type="button" data-reset>원래대로</button></div><label>블랙리스트 연결<select data-blacklist><option value="">연결 안 함</option></select></label><label class="aico-share-check"><input type="checkbox" data-sync> 블랙리스트 이름 동기화 (기본 이름 보존)</label><div data-summary role="status"></div><h3>작업 미리보기</h3><div data-list></div><div class="aico-inline-actions aico-preview-pages"><button type="button" data-prev>이전</button><span data-page></span><button type="button" data-next>다음</button></div><div data-error role="alert" class="aico-preview-error"></div><div class="aico-inline-actions"><button type="button" data-save>프리셋 저장</button><button type="button" data-close>취소</button></div>';
    const q=sel=>wrap.querySelector(sel),name=q('[data-name]'),search=q('[data-search]'),sel=q('[data-blacklist]'),syncCheck=q('[data-sync]'),error=q('[data-error]'),list=q('[data-list]');
    name.value=initialName;search.value=filters.search;
    blacklists.forEach(b=>{const opt=document.createElement('option');opt.value=b.id;opt.textContent=b.name;sel.append(opt);});
    if(!blacklists.some(b=>b.id===linked)){linked=null;sync=false;}
    sel.value=linked||'';syncCheck.checked=sync;syncCheck.disabled=!linked;
    const originalState={...original,linked_blacklist_id:linked,name:initialName,sync_name_with_blacklist:sync};
    activeEditor={original:originalState,current:()=>({...filters,linked_blacklist_id:linked,name:name.value,sync_name_with_blacklist:sync})};
    function categoryList(){
      if(window.ExcludedCategories?.listCategories)return window.ExcludedCategories.listCategories();
      return [['permission','권한'],['schedule','일정'],['priority','우선순위'],['data','데이터'],['other','기타']].map(([id,label])=>({id,label}));
    }
    const linkedIds=()=>blacklists.find(b=>b.id===linked)?.taskIds||[];
    const allExcluded=()=>Array.from(new Set([...filters.excluded,...linkedIds()]));
    function mutate(fn){
      const before=clone(filters);fn();
      try{filters=io().normalizeFilters(filters);error.textContent='';}
      catch(e){filters=before;error.textContent=e.message;}
      window.FilterDiff?.notifyDiff?.(before,filters,meta);
      render();
    }
    function toggleField(key,val){mutate(()=>{filters[key]=filters[key].includes(val)?filters[key].filter(v=>v!==val):[...filters[key],val];offset=0;});}
    function renderControls(){
      q('[data-agents]').replaceChildren(...io().AGENTS.map(id=>makeBtn(meta[id]?.name||id,filters.assignees.includes(id),()=>toggleField('assignees',id))));
      q('[data-priorities]').replaceChildren(...io().PRIORITIES.map(id=>makeBtn(priorityLabels[id],filters.priorities.includes(id),()=>toggleField('priorities',id))));
    }
    function render(){
      renderControls();
      const baseCandidates=window.RenderKanbanFilters.applyFilters(tasks,{...filters,excluded:[],excluded_reasons:{},excluded_reason_categories:{}});
      const excludeSet=new Set(allExcluded());
      const matches=baseCandidates.filter(t=>!excludeSet.has(String(t.id)));
      const extra=tasks.filter(t=>excludeSet.has(String(t.id))&&!baseCandidates.some(x=>String(x.id)===String(t.id)));
      const rows=[...baseCandidates,...extra];
      const missing=allExcluded().filter(id=>!rows.some(t=>String(t.id)===id));
      for(const id of missing)rows.push({id,title:'현재 목록에 없는 작업'});
      q('[data-summary]').textContent=allExcluded().length+'건 제외 · '+matches.length+'건 표시'+(linked?' · 블랙리스트 연결':'');
      offset=Math.min(offset,Math.max(0,Math.ceil(rows.length/5)*5-5));
      list.replaceChildren();
      if(!rows.length){const p=document.createElement('p');p.textContent='일치하는 작업이 없습니다.';list.append(p);}
      for(const task of rows.slice(offset,offset+5)){
        const id=String(task.id), ownExcluded=filters.excluded.includes(id), linkedExcluded=linkedIds().includes(id), excluded=excludeSet.has(id);
        const row=document.createElement('article');row.className='aico-preview-row'+(excluded?' is-excluded':'');
        const main=document.createElement('div');main.className='aico-preview-row-main';
        const text=document.createElement('div');const h=document.createElement('strong');h.textContent=(task.title||task.name||id).toString();const p=document.createElement('small');p.textContent=id+(meta[task.assignee]?.name?' · '+meta[task.assignee].name:'')+(linkedExcluded?' · 연결 블랙리스트':'');
        text.append(h,p);main.append(text);
        const toggle=makeBtn(ownExcluded?'↺ 복원':linkedExcluded?'연결 제외':'✕ 제외',null,()=>mutate(()=>{
          if(ownExcluded){filters.excluded=filters.excluded.filter(v=>v!==id);delete filters.excluded_reasons[id];delete filters.excluded_reason_categories[id];}
          else filters.excluded.push(id);
        }));
        toggle.disabled=!ownExcluded&&linkedExcluded;main.append(toggle);row.append(main);
        if(ownExcluded){
          const reason=document.createElement('input');reason.maxLength=300;reason.placeholder='제외 사유 (선택)';reason.setAttribute('aria-label',id+' 제외 사유');reason.value=filters.excluded_reasons[id]||'';
          const cats=document.createElement('select');cats.setAttribute('aria-label',id+' 제외 분류');
          const blank=document.createElement('option');blank.value='';blank.textContent='분류 선택';cats.append(blank);
          for(const cat of categoryList()){const opt=document.createElement('option');opt.value=cat.id;opt.textContent=(cat.icon||'')+' '+cat.label;cats.append(opt);}
          cats.value=filters.excluded_reason_categories[id]||'';
          reason.addEventListener('change',()=>mutate(()=>{if(reason.value.trim())filters.excluded_reasons[id]=reason.value.trim();else delete filters.excluded_reasons[id];}));
          cats.addEventListener('change',()=>mutate(()=>{if(cats.value)filters.excluded_reason_categories[id]=cats.value;else delete filters.excluded_reason_categories[id];}));
          row.append(reason,cats);
        }
        list.append(row);
      }
      q('[data-prev]').disabled=offset===0;q('[data-next]').disabled=offset+5>=rows.length;
      q('[data-page]').textContent=rows.length?Math.floor(offset/5+1)+' / '+Math.ceil(rows.length/5):'0 / 0';
    }
    search.addEventListener('change',()=>mutate(()=>{filters.search=search.value;offset=0;}));
    q('[data-reset]').addEventListener('click',()=>{
      const before=filters;filters=clone(original);name.value=initialName;search.value=filters.search;linked=originalState.linked_blacklist_id;sync=originalState.sync_name_with_blacklist;sel.value=linked||'';syncCheck.checked=sync;syncCheck.disabled=!linked;offset=0;error.textContent='';
      window.FilterDiff?.notifyDiff?.(before,filters,meta);render();
    });
    sel.addEventListener('change',()=>{linked=sel.value||null;syncCheck.disabled=!linked;if(!linked){sync=false;syncCheck.checked=false;}offset=0;render();});
    syncCheck.addEventListener('change',()=>{sync=syncCheck.checked;});
    q('[data-prev]').addEventListener('click',()=>{offset=Math.max(0,offset-5);render();});
    q('[data-next]').addEventListener('click',()=>{offset+=5;render();});
    q('[data-close]').addEventListener('click',async()=>{
      if(isDirty()&&!await core().confirm('변경 사항을 저장하지 않고 닫으시겠어요?'))return;
      activeEditor=null;window.RenderModals.closeModal();
    });
    q('[data-save]').addEventListener('click',()=>{
      try{
        /* Apply the final search text even if the field was never blurred. */
        filters=io().normalizeFilters({...filters,search:search.value});
        const base=name.value.trim();if(!base)throw Error('이름을 입력하세요.');
        const b=blacklists.find(b=>b.id===linked);
        let title=base;
        if(b&&sync){const suffix=' · '+b.name.slice(0,45);title=base.slice(0,80-suffix.length)+suffix;}
        const p=io().normalizePreset({id:core().uid(),name:title,base_name:base,...filters,linked_blacklist_id:linked,sync_name_with_blacklist:sync});
        const saved=io().savePresets([...io().loadPresets(),p]);
        activeEditor=null;
        if(shared)clearShared();
        window.RenderModals.closeModal();
        window.RenderFilterPresets.applyPreset(saved.find(x=>x.id===p.id));
        window.Toast?.show({type:'success',title:'프리셋 저장',message:p.name});
        options.onSaved?.(p);
      }catch(e){error.textContent=e.message;}
    });
    render();window.RenderModals.openModal(wrap);
  }
  function checkAndShowBanner(){
    const shared=loadShared();
    if(!shared||document.getElementById('aico-shared-banner'))return false;
    const anchor=document.getElementById('kanban-presets');
    if(!anchor)return false;
    const banner=document.createElement('aside');banner.className='aico-shared-banner';banner.id='aico-shared-banner';banner.setAttribute('role','status');
    const t=document.createElement('div'),title=document.createElement('strong'),summary=document.createElement('span');
    title.textContent='공유 필터 미리보기: '+shared.name;summary.textContent='외부 공유 필터가 이 기기에 적용되었습니다. 저장 전 작업을 확인하세요.';t.append(title,summary);banner.append(t);
    banner.append(makeBtn('미리보기 후 저장',null,()=>openSaveModal(shared.name,{fromShared:true})),makeBtn('닫기',null,clearShared));
    anchor.before(banner);return true;
  }
  document.addEventListener('aico:data-changed',()=>{if(!loadShared())document.getElementById('aico-shared-banner')?.remove();});
  window.SharedPresetSave={openSaveModal,checkAndShowBanner,isDirty,loadShared,clearShared};
}());
