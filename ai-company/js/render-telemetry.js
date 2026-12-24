(function(g){
  'use strict';
  const AGENT_NAMES={muse:'뮤즈',jarvis:'자비스',pickle:'피클',claude_code:'클로드 코드',gemini:'제미나이',gpt:'GPT',hark:'하크',grok:'그록',dot_chatgpt:'하상슈',duet:'듀엣'};
  const AGENT_COLORS={muse:'#A371F7',jarvis:'#58A6FF',pickle:'#3FB950',claude_code:'#F0883E',gemini:'#79C0FF',gpt:'#2DD4BF',hark:'#F778BA',grok:'#8B949E',dot_chatgpt:'#A5D6FF',duet:'#FF7B72'};
  const keys=Object.keys(AGENT_NAMES);
  const valid=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0;
  const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const fmtUsd=x=>valid(x)?'$'+x.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:4}):'—';
  const fmtKrw=x=>valid(x)?'약 '+Math.round(x*1385).toLocaleString('ko-KR')+'원':'—';
  const fmtNum=x=>valid(x)?x.toLocaleString('ko-KR',{maximumFractionDigits:2}):'—';
  const getData=()=>g.AicoCore?.getData?.()||{agents_meta:{}};
  const meta=(id)=>getData().agents_meta?.[id]||{};
  const agentName=id=>AGENT_NAMES[id]||String(id);
  const agentColor=id=>AGENT_COLORS[id]||'#8B949E';
  const empty=(s='기록이 아직 없어요.')=>'<p class="aico-empty">'+esc(s)+'</p>';
  const total=(rows,field)=>{const vals=rows.map(x=>x[field]); return vals.length&&vals.every(valid)?vals.reduce((s,n)=>s+n,0):null;};
  const aRows=t=>keys.flatMap(id=>t?.agents?.[id]?[{id,...t.agents[id]}]:[]);
  const event=(name,id)=>document.dispatchEvent(new CustomEvent(name,{detail:{id},bubbles:false}));
  const kpi=(label,value,note)=>'<article class="aico-kpi-card"><span class="aico-kpi-label">'+esc(label)+'</span><strong>'+esc(value)+'</strong><small>'+esc(note)+'</small></article>';
  function renderKPI(container,t){
    if(!container)return;
    const rows=aRows(t);
    const cost=total(rows,'cost_usd'), decisions=total(rows,'decisions');
    const top=rows.filter(a=>valid(a.cost_usd)).sort((a,b)=>b.cost_usd-a.cost_usd).slice(0,3);
    const topCost=top.length?total(top,'cost_usd'):null;
    const note=rows.length&&rows.length<keys.length?'기록 '+rows.length+'/10명 · ': '';
    container.innerHTML=kpi('총 비용',fmtUsd(cost),note+fmtKrw(cost)+(valid(cost)?' (고정 환율 1,385원 기준)':''))+kpi('Top 3 비용',fmtUsd(topCost),top.length?top.map(a=>agentName(a.id)+' '+fmtUsd(a.cost_usd)).join(' · '):'비용 기록 미확인')+kpi('결정당 단가',cost!==null&&decisions>0?fmtUsd(cost/decisions):'—',decisions!==null?'총 '+fmtNum(decisions)+'건':'결정 기록 미확인');
  }
  function rate(q){return q&&valid(q.tasks_total)&&q.tasks_total>0&&valid(q.tasks_done)&&q.tasks_done<=q.tasks_total?q.tasks_done/q.tasks_total*100:null;}
  function rateClass(pct){return pct===null?'idle':pct>=90?'good':pct>=70?'warn':'bad';}
  function renderAgentCards(container,t,q){
    if(!container)return;
    container.innerHTML=keys.map(id=>{
      const a=t?.agents?.[id]||{}, b=q?.agents?.[id], r=rate(b), m=meta(id), name=agentName(id);
      return '<button class="aico-agent-card" type="button" data-agent="'+id+'"><header><span class="aico-avatar" style="--agent-color:'+agentColor(id)+'">'+esc(name.slice(0,1))+'</span><span class="aico-agent-name"><strong>'+esc(name)+'</strong><small>'+esc(m.role||'')+'</small></span><span class="aico-status '+rateClass(r)+'">'+(r===null?'미확인':r>=90?'정상':r>=70?'주의':'점검')+'</span></header><dl><div><dt>비용</dt><dd>'+fmtUsd(a.cost_usd)+'</dd></div><div><dt>성공률</dt><dd>'+(r===null?'—':r.toFixed(1)+'%')+'</dd></div><div><dt>실행</dt><dd>'+fmtNum(a.runs)+'</dd></div><div><dt>세션</dt><dd>'+fmtNum(a.sessions)+'</dd></div><div><dt>입력 토큰</dt><dd>'+fmtNum(a.tokens_in)+'</dd></div><div><dt>출력 토큰</dt><dd>'+fmtNum(a.tokens_out)+'</dd></div></dl></button>';
    }).join('');
    container.querySelectorAll('[data-agent]').forEach(b=>b.addEventListener('click',()=>event('agent:select',b.dataset.agent)));
  }
  function renderCostTrend(container,t){
    if(!container)return;
    const rows=aRows(t);
    const series=rows.filter(a=>Array.isArray(a.series_7d)&&a.series_7d.length===7&&a.series_7d.every(valid));
    if(!series.length){container.innerHTML=empty('7일 비용 추이 기록이 없어요.');return;}
    const vals=Array.from({length:7},(_,i)=>series.reduce((s,a)=>s+a.series_7d[i],0));
    const max=Math.max(.01,...vals), x=i=>45+i*86, y=n=>124-(n/max)*100;
    let grid='';
    [0,.5,1].forEach(f=>{grid+='<line x1="45" x2="561" y1="'+y(max*f)+'" y2="'+y(max*f)+'" class="aico-gridline"/><text x="5" y="'+(y(max*f)+4)+'" class="aico-svg-label">'+fmtUsd(max*f)+'</text>';});
    const date=new Date(validDate(t?.updated_at)?t.updated_at:Date.now());
    const labels=vals.map((_,i)=>{const d=new Date(date);d.setUTCDate(d.getUTCDate()-6+i);return (d.getUTCMonth()+1)+'/'+d.getUTCDate();});
    container.innerHTML='<div class="aico-svg-wrap"><svg class="aico-chart" role="img" aria-label="'+esc('최근 7일 비용 '+vals.map(fmtUsd).join(', '))+'" viewBox="0 0 600 160">'+grid+'<polyline points="'+vals.map((v,i)=>x(i)+','+y(v)).join(' ')+'" fill="none" stroke="#F2A93B" stroke-width="2.5" stroke-linejoin="round"/>'+vals.map((v,i)=>'<circle cx="'+x(i)+'" cy="'+y(v)+'" r="3" fill="#F2A93B"><title>'+esc(labels[i]+' '+fmtUsd(v))+'</title></circle><text x="'+x(i)+'" y="149" text-anchor="middle" class="aico-svg-label">'+labels[i]+'</text>').join('')+'</svg></div><p class="aico-chart-note">'+(series.length<keys.length?'추이 기록 '+series.length+'/10명 기준':'최근 7일 비용 · USD')+'</p>';
  }
  const validDate=x=>typeof x==='string'&&Number.isFinite(Date.parse(x));
  g.RenderTelemetry={AGENT_NAMES,AGENT_COLORS,fmtUsd,fmtKrw,fmtNum,renderKPI,renderAgentCards,renderCostTrend,rate,rateClass,valid,esc,agentName,agentColor,event,kpi,empty,keys};
})(window);
