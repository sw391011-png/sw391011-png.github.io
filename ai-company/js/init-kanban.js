(function(w){
  'use strict';
  let started=false, inRender=false, pending=false; const initializedScopes=new Set();
  const get=id=>document.getElementById(id);
  function renderAll(opts={}){
    if(inRender){pending=true;return;}
    if(!get('kanban-board'))return;
    inRender=true;
    const focus=opts.searchFocus||document.activeElement?.matches?.('#kanban-filters input[type=search]');let caret=opts.searchCaret;
    if(caret==null&&focus)try{caret=document.activeElement.selectionStart;}catch(_){}
    try{
      const data=w.AicoCore.getData(), all=w.RenderTaskForm.getAllTasks(), meta=data.agents_meta||{};
      w.RenderFilterPresets?.renderPresetBar(get('kanban-presets'),()=>{});
      w.RenderKanbanFilters.renderFilterBar(get('kanban-filters'),meta,all,()=>{});
      w.RenderKanban.render(get('kanban-board'),w.RenderKanbanFilters.applyFilters(all,w.RenderKanbanFilters.loadFilters()),meta);
      w.KanbanExcludedPanel.render(get('kanban-excluded-panel'),all,meta);
      if(focus){let input=get('kanban-filters')?.querySelector('input[type=search]');input?.focus({preventScroll:true});if(caret!=null)try{input.setSelectionRange(caret,caret);}catch(_){}}
    }finally{inRender=false;if(pending){pending=false;queueMicrotask(renderAll);}}
  }
  function applyInitialScope(){
    const scope=w.AicoCore.namespace; if(initializedScopes.has(scope))return;initializedScopes.add(scope);
    const sharedApplied=w.PresetShare?.applyFromURL?.()===true;
    if(!sharedApplied)w.PresetDefault?.applyOnInit?.();
    if(sharedApplied)setTimeout(()=>{if(w.AicoCore.namespace===scope)w.SharedPresetSave?.checkAndShowBanner?.();},500);
    w.StatsSnapshots?.initAutoSave?.();
  }
  function init(){
    applyInitialScope();
    if(started){renderAll();return;}started=true;
    for(const e of ['tasks:changed','presets:changed','category-colors:changed','blacklist:changed','blacklist:history-changed','filters:changed','share:changed','aico:data-changed'])document.addEventListener(e,event=>{if(e==='aico:data-changed')applyInitialScope();renderAll(event.detail||{});});
    renderAll();
    w.GistBackup?.init?.();
  }
  w.InitKanban={init,renderAll};
})(window);
