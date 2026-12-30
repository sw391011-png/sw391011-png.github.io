(function (w) {
  'use strict';
  const CUSTOM_KEY='aico_custom_tasks', EDIT_KEY='aico_task_edits', DELETE_KEY='aico_task_deletes', OVERRIDE_KEY='aico_kanban_overrides';
  const statuses={todo:'할 일',in_progress:'진행 중',blocked:'차단됨',done:'완료'};
  const priorities={high:'높음',mid:'보통',low:'낮음'};
  const safeId=x=>typeof x==='string' && /^[\w.-]{1,120}$/.test(x) && !['__proto__','constructor','prototype'].includes(x);
  const C=()=>w.AicoCore;
  const esc=x=>C().esc(x??'');
  const arr=x=>Array.isArray(x)?x:[];
  const dict=x=>(x&&typeof x==='object'&&!Array.isArray(x))?x:{};
  function normalizeTask(t) {
    if (!t || typeof t!=='object' || !safeId(String(t.id||''))) return null;
    let status=t.status, priority=t.priority, assignee=String(t.assignee||'');
    status=({planned:'todo',in_review:'in_progress',waiting_human:'blocked',waiting:'blocked'})[status]||status;
    priority=({normal:'mid',urgent:'high',critical:'high',medium:'mid'})[priority]||priority;
    assignee=({claude:'claude_code',dot:'dot_chatgpt'})[assignee]||assignee;
    return {id:String(t.id),title:String(t.title||'제목 없음').slice(0,200), assignee,
      status:Object.hasOwn(statuses,status)?status:'todo', priority:Object.hasOwn(priorities,priority)?priority:'mid',
      due:String(t.due||t.dueAt||'').slice(0,10), depends_on:[...new Set(arr(t.depends_on||t.dependsOn).map(String).filter(safeId))],original_status:t.original_status||String(t.status||'')};
  }
  function getAllTasks() {
    const base=arr(C().getData()?.tasks).map(normalizeTask).filter(Boolean);
    const custom=arr(C().get(CUSTOM_KEY,[])).map(normalizeTask).filter(Boolean);
    const edits=dict(C().get(EDIT_KEY,{})), gone=new Set(arr(C().get(DELETE_KEY,[])));
    const overrides=dict(C().get(OVERRIDE_KEY,{})), map=new Map();
    [...base,...custom].forEach(task=>{if(!map.has(task.id)) map.set(task.id,task);});
    return [...map.values()].filter(t=>!gone.has(t.id)).map(t=>{
      const patch=Object.hasOwn(edits,t.id)?dict(edits[t.id]):{};
      const status=Object.hasOwn(overrides,t.id)?overrides[t.id]:undefined;
      return normalizeTask({...t,...patch,id:t.id,status:Object.hasOwn(statuses,status)?status:patch.status||t.status});
    }).filter(Boolean);
  }
  function nextTaskId(){
    const roots=[...arr(C().getData()?.tasks),...arr(C().get(CUSTOM_KEY,[])),...arr(C().get(DELETE_KEY,[])).map(id=>({id})),...Object.keys(dict(C().get(EDIT_KEY,{}))).map(id=>({id}))];
    let max=roots.reduce((n,t)=>{const m=/^T-(\d+)$/.exec(String(t?.id||''));return m&&Number.isSafeInteger(+m[1])?Math.max(n,+m[1]):n;},0);
    let candidate='T-'+String(max+1).padStart(3,'0'); if(!Number.isSafeInteger(max+1)) candidate='T-'+Date.now();
    return candidate;
  }
  function canDependOn(id,ids,all){
    const map=new Map(all.map(t=>[t.id,t]));
    function reaches(current,seen){
      if(current===id)return true;
      if(seen.has(current))return false;
      seen.add(current);
      return arr(map.get(current)?.depends_on).some(x=>reaches(x,seen));
    }
    return ids.every(x=>x!==id && map.has(x) && !reaches(x,new Set()));
  }
  function notify(type,title,message){w.Toast?.show({type,title,message});}
  function validDue(d){if(!d)return true; if(!/^\d{4}-\d{2}-\d{2}$/.test(d))return false; let n=new Date(d+'T00:00:00Z');return !isNaN(n.valueOf())&&n.toISOString().slice(0,10)===d;}
  function write(key,value){if(C().set(key,value)===false)throw new Error('기기 저장 공간이 부족합니다.');}
  function saveTask(taskId, input){
    const all=getAllTasks(), before=all.find(t=>t.id===taskId), id=taskId||nextTaskId();
    if(taskId&&!before)throw new Error('작업을 찾을 수 없습니다.');
    const meta=C().getData()?.agents_meta||{};
    const title=String(input.title||'').trim();
    const deps=[...new Set(arr(input.depends_on).map(String))];
    if(!title||title.length>200)throw new Error('제목을 1~200자 이내로 입력해 주세요.');
    if(input.assignee&&!Object.hasOwn(meta,input.assignee)&&input.assignee!==before?.assignee)throw new Error('담당자를 확인해 주세요.');
    if(!Object.hasOwn(statuses,input.status)||!Object.hasOwn(priorities,input.priority))throw new Error('상태·우선순위를 확인해 주세요.');
    if(!validDue(input.due))throw new Error('올바른 마감일을 입력해 주세요.');
    if(!canDependOn(id,deps,all))throw new Error('선행 작업을 확인해 주세요. 순환·누락 의존성은 허용하지 않습니다.');
    const item={id,title,assignee:input.assignee,priority:input.priority,status:input.status,due:input.due||'',depends_on:deps};
    if(before){
      const edits=dict(C().get(EDIT_KEY,{})); write(EDIT_KEY,{...edits,[id]:item});
      const oldOverrides=dict(C().get(OVERRIDE_KEY,{})),overrides={...oldOverrides};
      if(Object.hasOwn(overrides,id)){delete overrides[id];try{write(OVERRIDE_KEY,overrides);}catch(e){C().set(EDIT_KEY,edits);throw e;}}
    } else write(CUSTOM_KEY,[...arr(C().get(CUSTOM_KEY,[])),item]);
    if(before&&before.status!==item.status)w.TaskNotifications?.notifyOnStatusChange(id,item.status,before.status,getAllTasks());
    C().emit('tasks:changed',{id,action:before?'edit':'create'});
    return item;
  }
  function deleteTask(id){
    if(!safeId(id)||!getAllTasks().some(t=>t.id===id))return false;
    const dependent=getAllTasks().filter(t=>t.depends_on.includes(id));
    if(dependent.length)throw new Error('이 작업에 의존하는 후속 작업이 있습니다. 먼저 후속 작업에서 연결을 제거해 주세요.');
    write(DELETE_KEY,[...new Set([...arr(C().get(DELETE_KEY,[])),id])]);
    C().emit('tasks:changed',{id,action:'delete'});return true;
  }
  function setStatus(id,status){
    const before=getAllTasks().find(t=>t.id===id);
    if(!before||!Object.hasOwn(statuses,status)||before.status===status)return false;
    write(OVERRIDE_KEY,{...dict(C().get(OVERRIDE_KEY,{})),[id]:status});
    w.TaskNotifications?.notifyOnStatusChange(id,status,before.status,getAllTasks());
    C().emit('tasks:changed',{id,action:'status',status,oldStatus:before.status});return true;
  }
  function openTaskForm(taskId){
    const all=getAllTasks(), t=all.find(x=>x.id===taskId), meta=C().getData()?.agents_meta||{};
    if(taskId&&!t){notify('warning','작업 없음','다시 확인해 주세요.');return;}
    const root=document.createElement('div');
    const options=(obj,val)=>Object.entries(obj).map(([k,v])=>'<option value="'+esc(k)+'"'+(k===val?' selected':'')+'>'+esc(v)+'</option>').join('');
    const agents=Object.fromEntries(Object.entries(meta).map(([k,v])=>[k,v.name||k]));
    if(t?.assignee&&!Object.hasOwn(agents,t.assignee))agents[t.assignee]=t.assignee;
    root.innerHTML='<h2>'+ (t?'작업 수정':'새 작업') +'</h2><p class="aico-local-note">변경은 이 기기의 대시보드에만 저장되며 회사 운영 업무·승인에는 반영되지 않습니다.</p>'+
      '<form class="aico-task-form"><label>제목 <span aria-hidden="true">*</span><input name="title" required maxlength="200" value="'+esc(t?.title)+'"></label>'+
      '<label>담당자<select name="assignee"><option value="">미지정</option>'+options(agents,t?.assignee)+'</select></label>'+
      '<label>우선순위<select name="priority">'+options(priorities,t?.priority||'mid')+'</select></label>'+
      '<label>상태<select name="status">'+options(statuses,t?.status||'todo')+'</select></label>'+
      '<label>마감일<input type="date" name="due" value="'+esc(t?.due)+'"></label>'+
      '<details class="aico-deps-select"><summary>선행 작업 선택 ('+(t?.depends_on?.length||0)+'개)</summary><div>'+
      all.filter(x=>x.id!==taskId).map(x=>'<label class="aico-check"><input type="checkbox" name="deps" value="'+esc(x.id)+'"'+(t?.depends_on.includes(x.id)?' checked':'')+'><span>'+esc(x.id+' · '+x.title)+'</span></label>').join('')+
      '</div></details><p class="aico-form-error" role="alert"></p>'+
      '<div class="aico-form-actions">'+(t?'<button type="button" data-delete class="aico-danger">삭제</button>':'')+'<button type="button" data-cancel>취소</button><button type="submit" class="aico-primary">저장</button></div></form>';
    const form=root.querySelector('form'), error=root.querySelector('.aico-form-error');
    form.addEventListener('submit',e=>{
      e.preventDefault(); const fd=new FormData(form);
      try{saveTask(taskId,{title:fd.get('title'),assignee:fd.get('assignee'),priority:fd.get('priority'),status:fd.get('status'),due:fd.get('due'),depends_on:fd.getAll('deps')});w.RenderModals.closeModal();notify('success',t?'작업 저장':'작업 생성','이 기기에 저장됐어요.');}
      catch(ex){error.textContent=ex.message;}
    });
    form.querySelector('[data-cancel]').onclick=()=>w.RenderModals.closeModal();
    if(t)form.querySelector('[data-delete]').onclick=async()=>{
      if(!await Promise.resolve(C().confirm('이 기기에서 '+t.id+' 작업을 숨길까요? 실제 회사 업무는 삭제하지 않습니다.')))return;
      try{deleteTask(t.id);w.RenderModals.closeModal();notify('success','작업 삭제','기기 대시보드에서 삭제했어요.');}catch(ex){error.textContent=ex.message;}
    };
    form.querySelector('.aico-deps-select').addEventListener('change',e=>{form.querySelector('.aico-deps-select summary').textContent='선행 작업 선택 ('+form.querySelectorAll('[name=deps]:checked').length+'개)';});
    w.RenderModals.openModal(root);
  }
  w.RenderTaskForm={CUSTOM_KEY,EDIT_KEY,DELETE_KEY,OVERRIDE_KEY,getAllTasks,nextTaskId,normalizeTask,canDependOn,saveTask,deleteTask,setStatus,openTaskForm};
})(window);
