(function(g){
  'use strict';
  const T=()=>g.RenderTelemetry;
  function rateClass(pct){return pct===null||!Number.isFinite(pct)?'idle':pct>=90?'good':pct>=70?'warn':'bad';}
  const pct=x=>x===null?'—':x.toFixed(1)+'%';
  function auxRate(a,key){
    const {valid}=T();
    return a&&valid(a.tasks_total)&&a.tasks_total>0&&valid(a[key])?a[key]/a.tasks_total*100:null;
  }
  function renderKPI(container,q){
    if(!container)return;
    const t=T(), rows=t.keys.flatMap(id=>q?.agents?.[id]?[q.agents[id]]:[]);
    const valid=rows.filter(a=>t.rate(a)!==null);
    const tasks=valid.reduce((s,a)=>s+a.tasks_total,0), done=valid.reduce((s,a)=>s+a.tasks_done,0);
    const reworks=rows.map(a=>auxRate(a,'rework_count')).filter(a=>a!==null);
    const escs=rows.filter(a=>t.valid(a.escalations));
    const p=tasks?done/tasks*100:null;
    container.innerHTML=t.kpi('전체 작업 성공률',pct(p),tasks?done.toLocaleString()+' / '+tasks.toLocaleString()+'건':'기록 미확인')+t.kpi('평균 재작업률',pct(reworks.length?reworks.reduce((s,n)=>s+n,0)/reworks.length:null),reworks.length?'기록 '+reworks.length+'명의 산술평균':'기록 미확인')+t.kpi('에스컬레이션 수',escs.length?t.fmtNum(escs.reduce((s,a)=>s+a.escalations,0))+'건':'—',escs.length?'기록 '+escs.length+'명 기준':'기록 미확인');
  }
  function renderTable(container,q){
    if(!container)return;
    const t=T(), body=t.keys.map(id=>{
      const a=q?.agents?.[id]||{}, success=t.rate(a), rework=auxRate(a,'rework_count');
      const score=t.valid(a.avg_quality_30d)&&a.avg_quality_30d<=1?a.avg_quality_30d.toFixed(2):'—';
      return '<tr><th scope="row"><button type="button" class="aico-agent-link" data-agent="'+id+'"><span style="color:'+t.agentColor(id)+'">●</span> '+t.esc(t.agentName(id))+'</button></th><td><span class="aico-status '+rateClass(success)+'">'+pct(success)+'</span></td><td>'+pct(rework)+'</td><td>'+t.fmtNum(a.escalations)+'</td><td>'+t.fmtNum(a.incidents)+'</td><td>'+score+'</td></tr>';
    }).join('');
    container.innerHTML='<div class="aico-table-wrap"><table class="aico-table"><caption class="aico-sr-only">에이전트별 품질 지표</caption><thead><tr><th>담당자</th><th>성공률</th><th>재작업률</th><th>에스컬레이션</th><th>인시던트</th><th>품질(0~1)</th></tr></thead><tbody>'+body+'</tbody></table></div>';
    container.querySelectorAll('[data-agent]').forEach(b=>b.addEventListener('click',()=>t.event('agent:select',b.dataset.agent)));
  }
  function renderGovernance(container,q){
    if(!container)return;
    const t=T(), gp=q?.governance||{}, now=Date.now();
    const policies=Array.isArray(gp.stale_policies)?gp.stale_policies.filter(a=>a&&typeof a.name==='string'&&Number.isFinite(Date.parse(a.last_reviewed))&&(now-Date.parse(a.last_reviewed))/86400000>=90):null;
    const pending=Array.isArray(gp.pending_escalations)?gp.pending_escalations.filter(a=>a&&typeof a.task_id==='string'):null;
    const policyRows=policies?.map(a=>'<li><span class="aico-status warn">검토 필요</span><span><b>'+t.esc(a.name)+'</b><small>'+t.esc(a.last_reviewed)+' · '+Math.floor((now-Date.parse(a.last_reviewed))/86400000)+'일 경과</small></span></li>').join('');
    const escRows=pending?.map(a=>'<li><span class="aico-status bad">대기</span><span><button type="button" class="aico-agent-link" data-task="'+t.esc(a.task_id)+'">'+t.esc(a.task_id)+'</button><small>'+t.esc(t.agentName(a.agent))+' · '+t.esc(a.reason||'사유 미기록')+'</small></span></li>').join('');
    container.innerHTML='<div class="aico-governance"><section><h4>90일 이상 미검토 정책</h4><ul>'+(policyRows||'<li>'+t.empty(policies?'검토 대기 정책 없음':'정책 데이터 없음')+'</li>')+'</ul></section><section><h4>에스컬레이션 대기</h4><ul>'+(escRows||'<li>'+t.empty(pending?'대기 작업 없음':'에스컬레이션 데이터 없음')+'</li>')+'</ul></section></div>';
    container.querySelectorAll('[data-task]').forEach(b=>b.addEventListener('click',()=>t.event('task:select',b.dataset.task)));
  }
  g.RenderQuality={rateClass,renderKPI,renderTable,renderGovernance,auxRate};
})(window);
