(function(g){
  'use strict';
  let overlay=null,priorFocus=null,priorOverflow='';
  const t=()=>g.RenderTelemetry;
  function closeModal({restoreFocus=true}={}){
    if(!overlay)return;
    overlay.remove();overlay=null;
    document.body.style.overflow=priorOverflow;
    const prev=priorFocus;priorFocus=null;
    if(restoreFocus&&prev&&prev.isConnected&&typeof prev.focus==='function')prev.focus();
  }
  function openModal(html){
    if(overlay){const focus=priorFocus;closeModal({restoreFocus:false});priorFocus=focus;}
    else priorFocus=document.activeElement;
    priorOverflow=document.body.style.overflow;
    document.body.style.overflow='hidden';
    overlay=document.createElement('div');overlay.className='aico-modal-overlay';
    // Content authors must escape data before passing markup; DOM nodes are also accepted.
    const dialog=document.createElement('section');dialog.className='aico-modal';dialog.tabIndex=-1;
    dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');dialog.setAttribute('aria-label','업무 상세 및 설정');
    const closeBtn=document.createElement('button');closeBtn.type='button';closeBtn.setAttribute('aria-label','닫기');closeBtn.textContent='×';closeBtn.className='aico-modal-close';
    closeBtn.addEventListener('click',()=>closeModal());dialog.append(closeBtn);
    const content=document.createElement('div');content.className='aico-modal-content';
    if(typeof html==='string')content.innerHTML=html;
    else if(html instanceof Node)content.append(html);
    dialog.append(content);overlay.append(dialog);document.body.append(overlay);
    const headline=content.querySelector('h1,h2,h3');
    if(headline)dialog.setAttribute('aria-label',headline.textContent.trim()||'업무 상세 및 설정');
    overlay.addEventListener('click',e=>{if(e.target===overlay)closeModal();});
    overlay.addEventListener('keydown',e=>{
      if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closeModal();return;}
      if(e.key!=='Tab')return;
      const elements=[...dialog.querySelectorAll('button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])')].filter(el=>el!==dialog&&el.getClientRects().length);
      if(!elements.length){e.preventDefault();dialog.focus();return;}
      const first=elements[0],last=elements.at(-1);
      if(e.shiftKey&&(document.activeElement===first||document.activeElement===dialog)){e.preventDefault();last.focus();}
      else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
    });
    closeBtn.focus();
    return dialog;
  }
  const getData=()=>g.AicoCore?.getData?.()||{};
  const allTasks=()=>g.AicoCore?.tasks?.()||getData().tasks||[];
  const stat=(label,val)=>'<div class="aico-modal-stat"><small>'+t().esc(label)+'</small><strong>'+t().esc(val)+'</strong></div>';
  const state=s=>g.RenderDependency?.statusNames?.[s]||'미확인';
  const depText=(id,tasks)=>{const found=tasks.find(a=>String(a.id)===String(id));return found?String(id)+' · '+String(found.title||''):String(id)+' (작업 없음)';};
  const taskButtons=(list,tasks)=>list.length?'<ul class="aico-modal-list">'+list.map(id=>'<li><button type="button" class="aico-agent-link" data-task="'+t().esc(id)+'">'+t().esc(depText(id,tasks))+'</button></li>').join('')+'</ul>':'<p class="aico-empty">없음</p>';
  function openAgentModal(id){
    if(!t().keys.includes(id))return;
    const data=getData(),meta=data.agents_meta?.[id]||{},a=data.telemetry?.agents?.[id]||{},q=data.quality?.agents?.[id]||{},s=t().rate(q),tasks=allTasks();
    const dialog=openModal('<header class="aico-modal-header"><span class="aico-avatar" style="--agent-color:'+t().agentColor(id)+'">'+t().esc(t().agentName(id).slice(0,1))+'</span><div><h2>'+t().esc(t().agentName(id))+'</h2><p>'+t().esc(meta.role||'역할 미확인')+' · '+(data.isDemo?'데모':'실데이터')+'</p></div></header><div class="aico-modal-body"><h3>텔레메트리</h3><div class="aico-modal-stats">'+stat('비용',t().fmtUsd(a.cost_usd))+stat('원화 추정',t().fmtKrw(a.cost_usd))+stat('입력 토큰',t().fmtNum(a.tokens_in))+stat('출력 토큰',t().fmtNum(a.tokens_out))+stat('세션',t().fmtNum(a.sessions))+stat('실행',t().fmtNum(a.runs))+stat('결정',t().fmtNum(a.decisions))+'</div><h3>품질</h3><div class="aico-modal-stats">'+stat('성공률',s===null?'—':s.toFixed(1)+'%')+stat('완료 작업',t().fmtNum(q.tasks_done))+stat('재작업',t().fmtNum(q.rework_count))+stat('에스컬레이션',t().fmtNum(q.escalations))+stat('인시던트',t().fmtNum(q.incidents))+stat('30일 품질',t().valid(q.avg_quality_30d)&&q.avg_quality_30d<=1?q.avg_quality_30d.toFixed(2):'—')+'</div><div id="agent-mini-charts"></div><h3>담당 작업 ('+tasks.filter(x=>x.assignee===id).length+')</h3>'+taskButtons(tasks.filter(x=>x.assignee===id).map(x=>x.id),tasks)+'<h3>위임 가능 담당자</h3><p>'+t().esc(Array.isArray(meta.can_delegate)?meta.can_delegate.map(t().agentName).join(', ')||'없음':'기록 없음')+'</p></div><footer class="aico-modal-footer"><button type="button" data-close>닫기</button></footer>');
    g.RenderAgentCharts?.renderForAgent(id,dialog.querySelector('#agent-mini-charts'));
    dialog.querySelector('[data-close]')?.addEventListener('click',()=>closeModal());
    dialog.querySelectorAll('[data-task]').forEach(b=>b.addEventListener('click',()=>openTaskModal(b.dataset.task)));
  }
  function openTaskModal(id){
    const tasks=allTasks(),task=tasks.find(a=>String(a.id)===String(id));
    if(!task){const d=openModal('<h2>작업 '+t().esc(id)+'</h2><p class="aico-empty">작업을 찾을 수 없어요.</p>');return d;}
    const depList=g.RenderDependency.deps(task),after=tasks.filter(a=>g.RenderDependency.deps(a).includes(String(id))).map(a=>a.id);
    const priorities={high:'높음',mid:'보통',low:'낮음'};
    const d=openModal('<header class="aico-modal-header"><div><small>'+t().esc(task.id)+'</small><h2>'+t().esc(task.title)+'</h2></div></header><div class="aico-modal-body"><div class="aico-modal-stats">'+stat('상태',state(task.status))+stat('우선순위',priorities[task.priority]||'미확인')+stat('마감일',task.due||'미정')+stat('담당자',task.assignee?t().agentName(task.assignee):'미지정')+'</div><h3>선행 작업</h3>'+taskButtons(depList,tasks)+'<h3>후속 작업</h3>'+taskButtons(after,tasks)+'</div><footer class="aico-modal-footer"><button type="button" data-agent-btn '+(t().keys.includes(task.assignee)?'':'disabled')+'>담당자 보기</button><button type="button" class="aico-primary" data-edit>수정</button></footer>');
    d.querySelectorAll('[data-task]').forEach(b=>b.addEventListener('click',()=>openTaskModal(b.dataset.task)));
    d.querySelector('[data-agent-btn]').addEventListener('click',()=>openAgentModal(task.assignee));
    d.querySelector('[data-edit]').addEventListener('click',()=>g.RenderTaskForm?.openTaskForm?.(String(id)));
  }
  document.addEventListener('agent:select',e=>{if(e.detail?.id!=null)openAgentModal(e.detail.id);});
  document.addEventListener('task:select',e=>{if(e.detail?.id!=null)openTaskModal(e.detail.id);});
  g.RenderModals={openModal,closeModal,openAgentModal,openTaskModal};
  // Named aliases are scoped to the orchestration feature unless existing site owns them.
  if(!g.openModal)g.openModal=openModal;
  if(!g.closeModal)g.closeModal=closeModal;
})(window);
