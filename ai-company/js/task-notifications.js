(function(w){
  'use strict';
  function computeTaskState(task,allTasks){
    const map=new Map((allTasks||[]).map(t=>[t.id,t]));
    const deps=[...new Set(task?.depends_on||[])];
    const pendingDeps=deps.filter(id=>map.get(id)?.status!=='done');
    const blocked=task?.status!=='done'&&(task?.status==='blocked'||pendingDeps.length>0);
    const ready=task?.status==='todo'&&!blocked;
    return {ready,blocked,pendingDeps};
  }
  function findDependents(taskId,allTasks){return (allTasks||[]).filter(t=>(t.depends_on||[]).includes(taskId));}
  function notifyOnStatusChange(taskId,newStatus,oldStatus,allTasks){
    if(newStatus!=='done'||oldStatus==='done')return [];
    const ready=findDependents(taskId,allTasks).filter(t=>computeTaskState(t,allTasks).ready);
    if(ready.length) w.Toast?.show({type:'success',title:'작업 준비 완료',message:ready.map(t=>t.title).join(' · '),actions:ready.slice(0,3).map(t=>({label:t.id,onClick:()=>w.AicoCore.emit('task:select',{id:t.id})}))});
    return ready;
  }
  function getCardBadge(task,allTasks){const s=computeTaskState(task,allTasks);return s.blocked?'BLOCKED':s.ready?'READY':'';}
  w.TaskNotifications={computeTaskState,findDependents,notifyOnStatusChange,getCardBadge};
})(window);
