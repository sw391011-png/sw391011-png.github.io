(function(w){
  'use strict';
  const C=()=>w.AicoCore, esc=x=>C().esc(x??'');
  const fallback=[{id:'permission',label:'권한',color:'#F85149',icon:'🔒'},{id:'schedule',label:'일정',color:'#D29922',icon:'📅'},{id:'priority',label:'우선순위',color:'#F2A93B',icon:'⚡'},{id:'data',label:'데이터',color:'#58A6FF',icon:'📊'},{id:'other',label:'기타',color:'#6B7684',icon:'•'}];
  function categories(){
    let source=w.ExcludedCategories?.listCategories?.()||fallback;
    return Array.isArray(source)?source:Object.entries(source).map(([id,m])=>({id,...m}));
  }
  function render(container, tasks, agentsMeta){
    if(!container)return;
    const f=w.RenderKanbanFilters.loadFilters(), map=new Map((tasks||[]).map(t=>[t.id,t])), cats=categories();
    container.innerHTML='<section class="aico-excluded-panel"><div class="aico-excluded-toolbar"><h3>직접 제외 작업 <span class="aico-count">'+f.excluded.length+'</span></h3><div><button type="button" data-save-bl '+(!f.excluded.length?'disabled':'')+'>블랙리스트 저장</button><button type="button" data-manage-bl>블랙리스트 관리</button><button type="button" data-restore-all '+(!f.excluded.length?'disabled':'')+'>모두 복원</button></div></div>'+
      '<p class="aico-local-note">제외는 화면 표시만 바꿉니다. 삭제되거나 실제 업무에서 제거되지 않습니다.</p>'+
      (f.excluded.length?'<div class="aico-excluded-cards">'+f.excluded.map(id=>{
        const t=map.get(id),cat=cats.find(c=>c.id===f.excluded_reason_categories[id]),color=/^#[a-f0-9]{6}$/i.test(cat?.color||'')?cat.color:'#6B7684';
        return '<article class="aico-excluded-card" data-excluded-id="'+esc(id)+'"><div class="aico-excluded-head"><strong>'+esc(id+' · '+(t?.title||'원본 없음'))+'</strong><button type="button" data-restore>↺ 복원</button></div>'+
          (cat?'<span class="aico-category-badge" style="--category-color:'+color+'">'+esc((cat.icon||'')+' '+cat.label)+'</span>':'')+
          '<label>제외 사유<input data-reason maxlength="300" value="'+esc(f.excluded_reasons[id]||'')+'" placeholder="선택 사항"></label>'+
          '<label>카테고리<select data-cat><option value="">미지정</option>'+cats.map(c=>'<option value="'+esc(c.id)+'"'+(c.id===f.excluded_reason_categories[id]?' selected':'')+'>'+esc((c.icon||'')+' '+c.label)+'</option>').join('')+'</select></label></article>';
      }).join('')+'</div>':'<p class="aico-empty">제외된 작업이 없어요.</p>')+'</section>';
    function update(fn,withToast=true){const before=w.RenderKanbanFilters.loadFilters(),after=fn(w.RenderKanbanFilters.normalizeFilters(before));if(w.RenderKanbanFilters.saveFilters(after)&&withToast)w.FilterDiff?.notifyDiff(before,after,agentsMeta);}
    container.querySelectorAll('[data-excluded-id]').forEach(el=>{
      const id=el.dataset.excludedId;
      el.querySelector('[data-restore]').onclick=()=>update(f=>({...f,excluded:f.excluded.filter(x=>x!==id)}));
      el.querySelector('[data-reason]').onchange=e=>update(f=>({...f,excluded_reasons:{...f.excluded_reasons,[id]:e.target.value}}));
      el.querySelector('[data-cat]').onchange=e=>update(f=>({...f,excluded_reason_categories:{...f.excluded_reason_categories,[id]:e.target.value}}));
    });
    container.querySelector('[data-restore-all]').onclick=()=>update(f=>({...f,excluded:[],excluded_reasons:{},excluded_reason_categories:{}}));
    container.querySelector('[data-save-bl]').onclick=()=>{if(w.BlacklistPresets?.openSaveBlacklistModal)w.BlacklistPresets.openSaveBlacklistModal(f.excluded,'제외 작업 '+f.excluded.length+'개',()=>{});};
    container.querySelector('[data-manage-bl]').onclick=()=>{w.BlacklistPresets?.openManageModal?.(()=>{});};
  }
  w.KanbanExcludedPanel={render};
})(window);
