(function(w){
  'use strict';
  const FILTER_KEY='aico_kanban_filters';
  const catIds=['permission','schedule','priority','data','other'];
  const C=()=>w.AicoCore, esc=x=>C().esc(x??'');
  const safeId=x=>typeof x==='string'&&/^[\w.-]{1,120}$/.test(x)&&!['__proto__','constructor','prototype'].includes(x);
  const empty=()=>({assignees:[],priorities:[],search:'',excluded:[],excluded_reasons:{},excluded_reason_categories:{}});
  const unique=(x,test)=>[...new Set((Array.isArray(x)?x:[]).filter(test))].slice(0,1000);
  const text=x=>typeof x==='string'?x.trim():'';
  function normalizeFilters(raw){
    const f=empty();if(!raw||typeof raw!=='object'||Array.isArray(raw))return f;
    f.assignees=unique(raw.assignees,safeId);
    f.priorities=unique(raw.priorities,x=>['high','mid','low'].includes(x));
    f.search=text(raw.search).slice(0,200);
    f.excluded=unique(raw.excluded,safeId);
    for(const id of f.excluded){
      if(Object.hasOwn(raw.excluded_reasons||{},id)){const reason=text(raw.excluded_reasons[id]).slice(0,300);if(reason)f.excluded_reasons[id]=reason;}
      if(Object.hasOwn(raw.excluded_reason_categories||{},id)&&catIds.includes(raw.excluded_reason_categories[id]))f.excluded_reason_categories[id]=raw.excluded_reason_categories[id];
    }
    return f;
  }
  function loadFilters(){return normalizeFilters(C().get(FILTER_KEY,empty()));}
  function saveFilters(f,opts={}){
    const val=normalizeFilters(f);
    if(C().set(FILTER_KEY,val)===false){w.Toast?.show({type:'error',title:'저장 실패',message:'브라우저 저장 공간을 확인해 주세요.'});return false;}
    if(opts.emit!==false)C().emit('filters:changed',val);
    return val;
  }
  function isFilterActive(f){f=normalizeFilters(f);return !!(f.assignees.length||f.priorities.length||f.search||f.excluded.length);}
  function applyFilters(tasks,f){
    f=normalizeFilters(f);const q=f.search.normalize('NFKC').toLocaleLowerCase('ko');
    return (Array.isArray(tasks)?tasks:[]).filter(t=>
      (!f.assignees.length||f.assignees.includes(t.assignee))&&
      (!f.priorities.length||f.priorities.includes(t.priority))&&
      (!q||[t.id,t.title,t.assignee].join(' ').normalize('NFKC').toLocaleLowerCase('ko').includes(q))&&
      !f.excluded.includes(t.id));
  }
  function renderFilterBar(container,agentsMeta,tasks,onChange){
    if(!container)return;
    const f=loadFilters(), priorities={high:'높음',mid:'보통',low:'낮음'};
    const options=(field,entries,selected)=>entries.map(([id,label])=>'<button type="button" class="aico-filter-chip'+(selected.includes(id)?' active':'')+'" data-field="'+field+'" data-value="'+esc(id)+'" aria-pressed="'+selected.includes(id)+'">'+esc(label)+'</button>').join('');
    container.innerHTML='<div class="aico-filter-top"><h3>업무 필터</h3><button type="button" data-reset '+(!isFilterActive(f)?'disabled':'')+'>초기화</button></div>'+
      '<div class="aico-filter-group"><span>담당자</span>'+options('assignees',Object.entries(agentsMeta||{}).map(([id,m])=>[id,m.name||id]),f.assignees)+'</div>'+
      '<div class="aico-filter-group"><span>우선순위</span>'+options('priorities',Object.entries(priorities),f.priorities)+'</div>'+
      '<label class="aico-filter-search">검색<input type="search" aria-label="업무 제목 또는 ID 검색" placeholder="작업 제목·ID 찾기" value="'+esc(f.search)+'"></label>'+
      '<p class="aico-filter-summary" role="status">전체 '+tasks.length+'건 · 표시 '+applyFilters(tasks,f).length+'건 · 직접 제외 '+f.excluded.length+'건</p>';
    function apply(next){const old=loadFilters(), saved=saveFilters(next);if(saved){w.FilterDiff?.notifyDiff(old,saved,agentsMeta);onChange?.(saved);}}
    container.querySelectorAll('[data-field]').forEach(btn=>btn.onclick=()=>{const next=loadFilters(),field=btn.dataset.field,value=btn.dataset.value;next[field]=next[field].includes(value)?next[field].filter(x=>x!==value):[...next[field],value];apply(next);});
    container.querySelector('[data-reset]').onclick=()=>apply(empty());
    // Preserve focus on every key: persist without event during input and notify/init render only when callback is provided.
    const input=container.querySelector('input[type=search]');let timer;
    input.addEventListener('input',()=>{
      clearTimeout(timer);
      const at=input.selectionStart;
      const next=loadFilters();next.search=input.value;
      const saved=saveFilters(next,{emit:false});
      if(saved){container.querySelector('.aico-filter-summary').textContent='전체 '+tasks.length+'건 · 표시 '+applyFilters(tasks,saved).length+'건 · 직접 제외 '+saved.excluded.length+'건';container.querySelector('[data-reset]').disabled=!isFilterActive(saved);
        timer=setTimeout(()=>{C().emit('filters:changed',{...saved,searchFocus:true,searchCaret:at});onChange?.(saved);},160);}
    });
  }
  w.RenderKanbanFilters={FILTER_KEY,emptyFilters:empty,normalizeFilters,loadFilters,saveFilters,applyFilters,isFilterActive,renderFilterBar};
})(window);
