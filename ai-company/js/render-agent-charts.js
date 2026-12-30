(function(g){
  'use strict';
  function renderForAgent(agentId,container=document.getElementById('agent-mini-charts')){
    if(!container)return;
    const t=g.RenderTelemetry,data=g.AicoCore?.getData?.()||{}, q=data.quality?.agents?.[agentId], a=data.telemetry?.agents?.[agentId];
    const qs=Array.isArray(q?.quality_series_30d)?q.quality_series_30d.filter(p=>p&&Number.isFinite(Date.parse(p.date))&&t.valid(p.score)&&p.score<=1).sort((a,b)=>Date.parse(a.date)-Date.parse(b.date)):[];
    const cs=Array.isArray(a?.series_7d)&&a.series_7d.length===7&&a.series_7d.every(t.valid)?a.series_7d:[];
    let quality=t.empty('품질 추이 미집계'), cost=t.empty('비용 추이 미집계');
    const color=t.agentColor(agentId);
    if(qs.length){
      const end=Date.parse(qs[qs.length-1].date),start=end-29*86400000,points=qs.filter(p=>Date.parse(p.date)>=start),x=p=>12+(Date.parse(p.date)-start)/(end-start)*196,y=p=>54-p.score*42;
      quality='<svg class="aico-chart" viewBox="0 0 220 64" role="img" aria-label="'+t.esc('최근 30일 품질 점수 '+points.map(p=>p.score.toFixed(2)).join(', '))+'"><line x1="12" x2="208" y1="54" y2="54" class="aico-gridline"/><line x1="12" x2="208" y1="12" y2="12" class="aico-gridline"/><polyline fill="none" stroke="'+color+'" stroke-width="2.5" points="'+points.map(p=>x(p)+','+y(p)).join(' ')+'"/>'+points.map(p=>'<circle r="2.5" cx="'+x(p)+'" cy="'+y(p)+'" fill="'+color+'"><title>'+t.esc(p.date+' '+p.score.toFixed(2))+'</title></circle>').join('')+'</svg>';
    }
    if(cs.length){
      const max=Math.max(.01,...cs);
      cost='<svg class="aico-chart" viewBox="0 0 220 64" role="img" aria-label="'+t.esc('최근 7일 비용 '+cs.map(t.fmtUsd).join(', '))+'">'+cs.map((v,i)=>'<rect x="'+(12+i*29)+'" y="'+(52-v/max*44)+'" width="19" height="'+v/max*44+'" rx="2" fill="'+color+'"><title>'+t.fmtUsd(v)+'</title></rect>').join('')+'<line x1="12" x2="208" y1="52" y2="52" class="aico-gridline"/></svg>';
    }
    container.innerHTML='<section class="aico-mini-chart"><h4>30일 품질 추이</h4>'+quality+'</section><section class="aico-mini-chart"><h4>7일 비용 추이</h4>'+cost+'</section>';
  }
  g.RenderAgentCharts={renderForAgent};
})(window);
