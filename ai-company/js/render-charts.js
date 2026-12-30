(function(g){
  'use strict';
  const T=()=>g.RenderTelemetry;
  function renderQualityTrend(container,q){
    if(!container)return;
    const t=T(), series=t.keys.flatMap(id=>{const s=q?.agents?.[id]?.quality_series_30d;if(!Array.isArray(s))return [];const points=s.filter(p=>p&&typeof p.date==='string'&&Number.isFinite(Date.parse(p.date))&&t.valid(p.score)&&p.score<=1).sort((a,b)=>Date.parse(a.date)-Date.parse(b.date));return points.length?[{id,points}]:[];});
    if(!series.length){container.innerHTML=t.empty('30일 품질 추이 기록이 없어요.');return;}
    const end=Math.max(...series.flatMap(a=>a.points.map(p=>Date.parse(p.date)))), start=end-29*86400000, x=ms=>48+(ms-start)/(end-start)*640,y=v=>222-v*198;
    const vals=[0,.25,.5,.75,1];
    let body=vals.map(v=>'<line class="aico-gridline" x1="48" x2="688" y1="'+y(v)+'" y2="'+y(v)+'"/><text x="12" y="'+(y(v)+4)+'" class="aico-svg-label">'+v.toFixed(2)+'</text>').join('');
    for(let j=0;j<=6;j++){const dt=new Date(start+(end-start)*j/6);body+='<text x="'+x(+dt)+'" y="245" text-anchor="middle" class="aico-svg-label">'+(dt.getUTCMonth()+1)+'/'+dt.getUTCDate()+'</text>';}
    for(const a of series){
      const points=a.points.filter(p=>Date.parse(p.date)>=start);
      body+='<polyline points="'+points.map(p=>x(Date.parse(p.date))+','+y(p.score)).join(' ')+'" fill="none" stroke="'+t.agentColor(a.id)+'" stroke-width="2" stroke-linejoin="round"/>';
      body+=points.map(p=>'<circle cx="'+x(Date.parse(p.date))+'" cy="'+y(p.score)+'" r="2.6" fill="'+t.agentColor(a.id)+'"><title>'+t.esc(t.agentName(a.id)+' '+p.date+' '+p.score.toFixed(2))+'</title></circle>').join('');
    }
    const legend=series.map(a=>'<span style="--legend:'+t.agentColor(a.id)+'"><i></i>'+t.esc(t.agentName(a.id))+'</span>').join('');
    container.innerHTML='<div class="aico-svg-wrap"><svg class="aico-chart" viewBox="0 0 720 260" role="img" aria-label="최근 30일 에이전트별 품질 추이, 0~1">'+body+'</svg></div><div class="aico-chart-legend">'+legend+'</div><p class="aico-chart-note">기록된 날짜만 표시합니다.</p>';
  }
  function renderCostDonut(container,tel){
    if(!container)return;
    const t=T(), rows=t.keys.flatMap(id=>t.valid(tel?.agents?.[id]?.cost_usd)?[{id,v:tel.agents[id].cost_usd}]:[]);
    if(!rows.length){container.innerHTML=t.empty('비용 기록이 없어요.');return;}
    const total=rows.reduce((s,a)=>s+a.v,0), circ=2*Math.PI*82;
    let offset=0;
    const arcs=rows.filter(a=>a.v>0).map(a=>{const len=circ*a.v/total, str='<circle class="aico-donut-piece" tabindex="0" role="button" data-agent="'+a.id+'" aria-label="'+t.esc(t.agentName(a.id)+' '+t.fmtUsd(a.v))+'" cx="180" cy="127" r="82" stroke="'+t.agentColor(a.id)+'" stroke-width="29" fill="none" stroke-dasharray="'+len+' '+(circ-len)+'" stroke-dashoffset="'+(-offset)+'" transform="rotate(-90 180 127)"><title>'+t.esc(t.agentName(a.id)+' '+(100*a.v/total).toFixed(1)+'%')+'</title></circle>';offset+=len;return str;}).join('');
    container.innerHTML='<div class="aico-svg-wrap"><svg class="aico-chart aico-donut" viewBox="0 0 360 260" role="group" aria-label="에이전트별 비용 비중 도넛, 총 '+t.esc(t.fmtUsd(total))+'"><circle cx="180" cy="127" r="82" stroke="#2D3642" stroke-width="29" fill="none"/>'+arcs+'<text x="180" y="119" text-anchor="middle" class="aico-svg-label">총 비용</text><text x="180" y="143" text-anchor="middle" class="aico-svg-strong">'+t.fmtUsd(total)+'</text></svg></div><div class="aico-chart-legend">'+rows.map(a=>'<button class="aico-agent-link" data-agent="'+a.id+'" type="button" style="--legend:'+t.agentColor(a.id)+'"><i></i>'+t.esc(t.agentName(a.id))+' '+(total>0?(100*a.v/total).toFixed(0)+'%':'0%')+'</button>').join('')+'</div><p class="aico-chart-note">기록 '+rows.length+'/10명 기준</p>';
    container.querySelectorAll('[data-agent]').forEach(n=>{n.addEventListener('click',()=>t.event('agent:select',n.dataset.agent));n.addEventListener('keydown',e=>{if(n.tagName.toLowerCase()!=='button'&&(e.key==='Enter'||e.key===' ')){e.preventDefault();n.dispatchEvent(new MouseEvent('click',{bubbles:true}));}});});
  }
  function renderStatusDistribution(container,tasks){
    if(!container)return;
    const t=T(), rows=Array.isArray(tasks)?tasks:[], defs=[['todo','대기','#8B949E'],['in_progress','진행 중','#58A6FF'],['blocked','차단','#F85149'],['done','완료','#3FB950']];
    if(!rows.length){container.innerHTML=t.empty('작업 기록이 없어요.');return;}
    const vals=defs.map(([id,label,color])=>({label,color,n:rows.filter(a=>a.status===id).length}));
    const known=vals.reduce((s,a)=>s+a.n,0);if(known<rows.length)vals.push({label:'미분류',color:'#6B7684',n:rows.length-known});
    let left=12;
    let svg=vals.map(a=>{const w=536*a.n/rows.length, str='<rect x="'+left+'" y="18" width="'+w+'" height="28" fill="'+a.color+'"><title>'+a.label+' '+a.n+'건</title></rect>'+(w>=35?'<text x="'+(left+w/2)+'" y="36" text-anchor="middle" fill="#0D1117" font-size="12">'+a.n+'</text>':'');left+=w;return str;}).join('');
    container.innerHTML='<div class="aico-svg-wrap"><svg class="aico-chart" viewBox="0 0 560 100" role="img" aria-label="'+t.esc(vals.map(a=>a.label+' '+a.n+'건').join(', '))+'">'+svg+'<text class="aico-svg-label" x="12" y="71">전체 '+rows.length+'건</text></svg></div><div class="aico-chart-legend">'+vals.map(a=>'<span style="--legend:'+a.color+'"><i></i>'+a.label+' '+a.n+'건</span>').join('')+'</div>';
  }
  g.RenderCharts={renderQualityTrend,renderCostDonut,renderStatusDistribution};
})(window);
