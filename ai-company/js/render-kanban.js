(function(w){
  'use strict';
  const KANBAN_COLS=[{id:'todo',label:'할 일'},{id:'in_progress',label:'진행 중'},{id:'blocked',label:'차단됨'},{id:'done',label:'완료'}];
  const C=()=>w.AicoCore, esc=x=>C().esc(x??'');
  function currentDay(){const d=new Date();return new Date(d.getTime()+9*3600000).toISOString().slice(0,10);}
  function dueBadge(due,status){
    if(!due||status==='done')return {text:due||'마감 없음',kind:''};
    const target=Date.parse(due+'T00:00:00Z'),now=Date.parse(currentDay()+'T00:00:00Z');
    let days=Math.round((target-now)/86400000);
    if(!Number.isFinite(days))return {text:'마감 미확인',kind:''};
    return {text:due+(days<0?' · '+(-days)+'일 초과':days===0?' · 오늘':days<=3?' · '+days+'일 남음':''),kind:days<0?'late':days<=3?'soon':''};
  }
  function getAllTasks(){return w.RenderTaskForm.getAllTasks();}
  function moveTask(id,status){
    try{if(w.RenderTaskForm.setStatus(id,status)){w.Toast?.show({type:'info',title:'기기 상태 변경',message:id+' → '+(KANBAN_COLS.find(x=>x.id===status)?.label||status),sound:false});return true;}}
    catch(ex){w.Toast?.show({type:'error',title:'상태 저장 실패',message:ex.message});}return false;
  }
  function renderKanban(container,tasks,agentsMeta){
    if(!container)return;
    const all=getAllTasks(),demo=C().getData()?.isDemo===true;
    const f=w.RenderKanbanFilters.loadFilters();
    const list=Array.isArray(tasks)?tasks:[];
    const card=t=>{
      const agent=agentsMeta?.[t.assignee]||{}, name=agent.name||t.assignee||'미지정';
      const color=/^#[0-9a-f]{6}$/i.test(agent.color||'')?agent.color:'#6B7684';
      const date=dueBadge(t.due,t.status),badge=w.TaskNotifications.getCardBadge(t,all);
      return '<article class="aico-kanban-card'+(badge==='BLOCKED'?' dep-blocked':'')+'" draggable="true" data-task-id="'+esc(t.id)+'">'+
        '<button type="button" class="aico-kanban-card-main" aria-label="'+esc(t.id+' '+t.title+' 상세 보기')+'"><span class="aico-kanban-card-top"><span class="aico-task-id">'+esc(t.id)+'</span><span class="aico-priority '+esc(t.priority)+'">'+esc(({high:'높음',mid:'보통',low:'낮음'})[t.priority])+'</span></span>'+
        '<strong>'+esc(t.title)+'</strong><span class="aico-kanban-agent"><span class="aico-avatar-small" style="--agent-color:'+color+'">'+esc(name.slice(0,1))+'</span>'+esc(name)+'</span>'+
        '<span class="aico-card-due '+date.kind+'">'+esc(date.text)+'</span>'+(badge?'<span class="aico-dep-badge '+(badge==='BLOCKED'?'blocked':'ready')+'">'+badge+'</span>':'')+'</button>'+
        '<div class="aico-kanban-card-actions"><label class="aico-move-label">이동<select aria-label="'+esc(t.id+' 상태 이동')+'" data-move="'+esc(t.id)+'">'+KANBAN_COLS.map(col=>'<option value="'+col.id+'"'+(col.id===t.status?' selected':'')+'>'+col.label+'</option>').join('')+'</select></label>'+
        '<button type="button" class="aico-exclude-button" data-exclude="'+esc(t.id)+'" aria-label="'+esc(t.id+' 작업 제외')+'">제외</button></div></article>';
    };
    container.innerHTML='<div class="aico-kanban-toolbar"><p class="aico-local-note">'+(demo?'데모 업무 · 샘플 예시입니다. 실제 업무가 아닙니다.':'실데이터 조회 · 대시보드 변경은 이 기기에만 저장됩니다. 실제 업무 완료·승인·삭제에 반영되지 않습니다.')+'</p><div><button type="button" data-new class="aico-primary">+ 새 작업</button><button type="button" data-reset>'+ (demo?'데모 초기화':'기기 변경 초기화')+'</button></div></div>'+
      '<div class="aico-kanban-columns">'+KANBAN_COLS.map(c=>{const ts=list.filter(t=>t.status===c.id);return '<section class="aico-kanban-column" data-column="'+c.id+'" aria-label="'+c.label+'"><h3><span class="aico-state-dot '+c.id+'"></span>'+c.label+'<span class="aico-count">'+ts.length+'</span></h3><div class="aico-kanban-card-list">'+(ts.map(card).join('')||'<p class="aico-empty">표시할 작업이 없습니다.</p>')+'</div></section>';}).join('')+'</div>';
    container.querySelector('[data-new]').onclick=()=>w.RenderTaskForm.openTaskForm();
    container.querySelector('[data-reset]').onclick=async()=>{
      if(!await Promise.resolve(C().confirm(demo?'데모 작업 변경 4종을 이 기기에서 초기화할까요?':'이 대시보드에서 수정·생성·삭제한 로컬 업무를 초기화할까요? 실제 저장소는 변경하지 않습니다.')))return;
      ['aico_kanban_overrides','aico_custom_tasks','aico_task_edits','aico_task_deletes'].forEach(key=>C().remove(key));
      C().emit('tasks:changed',{action:'reset'});w.Toast?.show({type:'success',title:'초기화 완료',message:'이 기기의 작업 변경 내역을 초기화했어요.'});
    };
    let dragId=null;
    container.querySelectorAll('.aico-kanban-card').forEach(el=>{
      let id=el.dataset.taskId;
      el.querySelector('.aico-kanban-card-main').onclick=()=>C().emit('task:select',{id});
      el.addEventListener('dragstart',e=>{if(e.target!==el&&e.target.closest('button,select')){e.preventDefault();return;}dragId=id;e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',id);el.classList.add('dragging');});
      el.addEventListener('dragend',()=>{dragId=null;el.classList.remove('dragging');container.querySelectorAll('.drag-over').forEach(x=>x.classList.remove('drag-over'));});
    });
    container.querySelectorAll('[data-column]').forEach(col=>{
      col.ondragover=e=>{if(dragId){e.preventDefault();e.dataTransfer.dropEffect='move';col.classList.add('drag-over');}};
      col.ondragleave=e=>{if(!col.contains(e.relatedTarget))col.classList.remove('drag-over');};
      col.ondrop=e=>{e.preventDefault();col.classList.remove('drag-over');const id=e.dataTransfer.getData('text/plain');if(dragId&&id===dragId)moveTask(id,col.dataset.column);dragId=null;};
    });
    container.querySelectorAll('[data-move]').forEach(el=>el.onchange=()=>moveTask(el.dataset.move,el.value));
    container.querySelectorAll('[data-exclude]').forEach(btn=>btn.onclick=()=>{
      const before=w.RenderKanbanFilters.loadFilters(),next={...before,excluded:[...before.excluded,btn.dataset.exclude]};
      if(w.RenderKanbanFilters.saveFilters(next))w.FilterDiff?.notifyDiff(before,next,agentsMeta);
    });
  }
  w.RenderKanban={KANBAN_COLS,getAllTasks,dueBadge,moveTask,renderKanban,render:renderKanban};
})(window);
