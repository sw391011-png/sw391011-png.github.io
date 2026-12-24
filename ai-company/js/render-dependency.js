(function(g){
  'use strict';
  const T=()=>g.RenderTelemetry;
  const colors={done:'#3FB950',in_progress:'#58A6FF',todo:'#8B949E',blocked:'#F85149'};
  const statusNames={done:'완료',in_progress:'진행 중',todo:'대기',blocked:'차단'};
  const deps=t=>Array.isArray(t?.depends_on)?[...new Set(t.depends_on.map(String))]:[];
  function computeLayers(tasks){
    const byId=new Map();
    (Array.isArray(tasks)?tasks:[]).forEach(t=>{if(t&&t.id!=null&&!byId.has(String(t.id)))byId.set(String(t.id),t);});
    const indegrees=new Map(), children=new Map(), missing=[];
    for(const [id,t] of byId){
      indegrees.set(id,0); children.set(id,[]);
    }
    for(const [id,t] of byId){
      for(const d of deps(t)){
        if(!byId.has(d)){missing.push({taskId:id,dependencyId:d});continue;}
        indegrees.set(id,indegrees.get(id)+1);
        children.get(d).push(id);
      }
    }
    let ready=[...byId.keys()].filter(id=>indegrees.get(id)===0), visited=new Set();
    const layers=[];
    while(ready.length){
      const next=[];
      layers.push(ready.map(id=>byId.get(id)));
      for(const id of ready){visited.add(id);for(const child of children.get(id)){indegrees.set(child,indegrees.get(child)-1);if(indegrees.get(child)===0)next.push(child);}}
      ready=next;
    }
    const unresolved=[...byId.keys()].filter(id=>!visited.has(id));
    if(unresolved.length)layers.push(unresolved.map(id=>byId.get(id)));
    // Remaining nodes may include downstream dependents, not just the cycle itself.
    layers.unresolved=unresolved; layers.missing=missing;
    return layers;
  }
  function renderGraph(container,tasks){
    if(!container)return;
    const t=T(), layers=computeLayers(tasks);
    if(!layers.length){container.innerHTML=t.empty('표시할 작업이 없어요.');return;}
    const nodes=new Map(), width=Math.max(600,layers.length*174+40), height=Math.max(190,...layers.map(a=>a.length*66+68));
    layers.forEach((row,i)=>row.forEach((task,j)=>nodes.set(String(task.id),{task,x:45+i*(width-90)/Math.max(1,layers.length-1),y:50+j*66})));
    const edges=[];
    for(const [id,to] of nodes){
      for(const fromId of deps(to.task)){
        const from=nodes.get(fromId);
        if(!from)continue;
        const x=from.x+22, end=to.x-22, dx=Math.max(28,Math.abs(end-x)*.45);
        const d=fromId===id?'M '+from.x+' '+(from.y-22)+' C '+(from.x+68)+' '+(from.y-62)+','+(from.x+68)+' '+(from.y+60)+','+(from.x)+' '+(from.y+22):'M '+x+' '+from.y+' C '+(x+dx)+' '+from.y+', '+(end-dx)+' '+to.y+', '+end+' '+to.y;
        edges.push('<path class="aico-dep-edge" data-from="'+t.esc(fromId)+'" data-to="'+t.esc(id)+'" d="'+d+'" fill="none" stroke="#718096" stroke-width="1.5" marker-end="url(#aico-dep-arrow)"/>');
      }
    }
    const ns=[...nodes].map(([id,n])=>{
      const label=String(n.task.title||'').slice(0,12);
      const status=statusNames[n.task.status]||'미확인';
      return '<g class="aico-dep-node" tabindex="0" role="button" aria-label="'+t.esc(id+' '+n.task.title+' '+status)+'" data-task="'+t.esc(id)+'" transform="translate('+n.x+' '+n.y+')"><title>'+t.esc(id+' '+n.task.title+' · '+status)+'</title><circle r="22" fill="'+(colors[n.task.status]||'#8B949E')+'" stroke="#0D1117" stroke-width="2"/><text x="0" y="4" font-size="10" text-anchor="middle" fill="#0D1117">'+t.esc(id.length>8?id.slice(-7):id)+'</text><text x="0" y="34" text-anchor="middle" class="aico-svg-label">'+t.esc(label)+(String(n.task.title||'').length>12?'…':'')+'</text></g>';
    }).join('');
    const warnings=[layers.unresolved.length?'순환 또는 순환의 후속 작업: '+layers.unresolved.join(', '):'',layers.missing.length?'없는 선행 작업 '+layers.missing.length+'건':''].filter(Boolean);
    if(warnings.length)container.innerHTML='<p class="aico-dep-warning">'+t.esc(warnings.join(' · '))+'</p>';else container.innerHTML='';
    container.insertAdjacentHTML('beforeend','<div class="aico-dep-legend">'+Object.keys(colors).map(s=>'<span><i style="background:'+colors[s]+'"></i>'+statusNames[s]+'</span>').join('')+'</div><div class="aico-graph-scroll"><svg width="'+width+'" height="'+height+'" viewBox="0 0 '+width+' '+height+'" role="group" aria-label="작업 의존성 그래프, 작업 선택 가능"><defs><marker id="aico-dep-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path fill="#718096" d="M0,0 L10,5 L0,10 Z"/></marker></defs>'+edges.join('')+ns+'</svg></div>');
    const edgeEls=[...container.querySelectorAll('.aico-dep-edge')];
    function highlight(id){edgeEls.forEach(e=>{const hit=id===null||e.dataset.from===id||e.dataset.to===id;e.classList.toggle('is-dim',!hit);e.classList.toggle('is-highlight',id!==null&&hit);});}
    container.querySelectorAll('.aico-dep-node').forEach(n=>{
      n.addEventListener('mouseenter',()=>highlight(n.dataset.task));n.addEventListener('mouseleave',()=>highlight(null));
      n.addEventListener('focus',()=>highlight(n.dataset.task));n.addEventListener('blur',()=>highlight(null));
      n.addEventListener('click',()=>t.event('task:select',n.dataset.task));
      n.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();n.dispatchEvent(new MouseEvent('click',{bubbles:true}));}});
    });
  }
  function renderHeatmap(container,tasks,agentsMeta){
    if(!container)return;
    const t=T(), rows=Array.isArray(tasks)?tasks:[];
    container.innerHTML='<div class="aico-table-wrap"><table class="aico-table aico-heatmap"><caption class="aico-sr-only">담당자·우선순위별 작업 수</caption><thead><tr><th>담당자</th><th>높음</th><th>보통</th><th>낮음</th><th>전체</th></tr></thead><tbody>'+t.keys.map(id=>{
      const owned=rows.filter(x=>x.assignee===id), counts=['high','mid','low'].map(p=>owned.filter(x=>x.priority===p).length);
      return '<tr><th scope="row"><button type="button" class="aico-agent-link" data-agent="'+id+'">'+t.esc(agentsMeta?.[id]?.name||t.agentName(id))+'</button></th>'+counts.map(n=>'<td><span class="aico-heat-cell" style="--strength:'+Math.min(.75,n*.17)+'">'+n+'</span></td>').join('')+'<td>'+(owned.length>5?'<span class="aico-status bad" title="작업 5건 초과">⚠ '+owned.length+'</span>':owned.length)+'</td></tr>';
    }).join('')+'</tbody></table></div><p class="aico-chart-note">전체 작업 기준. 담당자별 5건 초과 시 ⚠ 표시합니다.</p>';
    container.querySelectorAll('[data-agent]').forEach(b=>b.addEventListener('click',()=>t.event('agent:select',b.dataset.agent)));
  }
  function renderOrgTree(container,m){
    if(!container)return;
    const t=T(), metas=m||{};
    const width=660,height=490, pos=new Map(t.keys.map((id,i)=>[id,{x:75+(i%5)*127,y:185+Math.floor(i/5)*210}]));
    let body='<defs><marker id="aico-org-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path fill="#A371F7" d="M0 0 L10 5 L0 10 Z"/></marker></defs><rect x="265" y="12" width="136" height="44" rx="10" fill="#F2A93B"/><text x="333" y="40" text-anchor="middle" fill="#0D1117" font-weight="700" font-size="15">사장님</text>';
    for(const p of pos.values()){body+='<path d="M333 56 V80 H'+p.x+' V'+(p.y-37)+'" stroke="#55616E" stroke-width="1.1" fill="none"/>';}
    let delegationCount=0;
    for(const [id,p] of pos) {
      const delegates=metas[id]?.can_delegate;
      if(!Array.isArray(delegates))continue;
      for(const dst of delegates){
        const to=pos.get(dst);
        if(!to||id===dst)continue;
        delegationCount++;
        const sign=to.y>=p.y?1:-1,start=p.y+sign*34,end=to.y-sign*34;
        body+='<path d="M '+p.x+' '+start+' C '+(p.x+20)+' '+(start+sign*32)+', '+(to.x+20)+' '+(end-sign*32)+', '+to.x+' '+end+'" fill="none" stroke="#A371F7" stroke-width="1.5" stroke-dasharray="5 4" marker-end="url(#aico-org-arrow)"><title>'+t.esc(t.agentName(id)+' → '+t.agentName(dst))+'</title></path>';
      }
    }
    for(const [id,p] of pos){
      const name=metas[id]?.name||t.agentName(id), role=String(metas[id]?.role||'역할 미확인');
      body+='<g class="aico-dep-node" tabindex="0" role="button" data-agent="'+id+'" aria-label="'+t.esc(name+' '+role)+'"><title>'+t.esc(name+' · '+role)+'</title><rect x="'+(p.x-59)+'" y="'+(p.y-32)+'" width="118" height="64" rx="10" fill="#1F2630" stroke="'+t.agentColor(id)+'"/><text x="'+p.x+'" y="'+(p.y-5)+'" text-anchor="middle" fill="'+t.agentColor(id)+'" font-size="14" font-weight="700">'+t.esc(name)+'</text><text x="'+p.x+'" y="'+(p.y+15)+'" text-anchor="middle" class="aico-svg-label">'+t.esc(role.slice(0,13))+'</text></g>';
    }
    container.innerHTML='<div class="aico-graph-scroll"><svg width="'+width+'" height="'+height+'" viewBox="0 0 '+width+' '+height+'" role="group" aria-label="사장님과 에이전트 조직도">'+body+'</svg></div><p class="aico-chart-note">실선: 보고 구조 · 점선: 위임 관계'+(delegationCount?' ('+delegationCount+'건)':' (기록 없음)')+'</p>';
    container.querySelectorAll('[data-agent]').forEach(n=>{n.addEventListener('click',()=>t.event('agent:select',n.dataset.agent));n.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();n.dispatchEvent(new MouseEvent('click',{bubbles:true}));}});});
  }
  g.RenderDependency={computeLayers,renderGraph,renderHeatmap,renderOrgTree,deps,statusNames};
})(window);
