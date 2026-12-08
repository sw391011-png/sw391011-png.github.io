/* Rank snapshots are separated by mall and tab; missing days never become ranks. */
(function () {
  "use strict";
  const root=document.getElementById("rankInsights");
  if (!root) return;
  const snapshots=new Map();
  const dayMs=86400000;
  const dateKey=(date,n)=>new Date(Date.parse(date+"T00:00:00Z")+n*dayMs).toISOString().slice(0,10);
  const esc=(value)=>String(value ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  let key, model, selected, span=7, generation=0;
  const rangeButtons=root.querySelectorAll("[data-days]");
  const podium=root.querySelector(".rki-podium");
  const details=root.querySelector(".rki-details");
  const chart=root.querySelector(".rki-chartbox");
  const daily=root.querySelector(".rki-daily");
  function get(mall) {
    if (!snapshots.has(mall)) {
      snapshots.set(mall,fetch("data/rank-history/"+encodeURIComponent(mall)+".json",{cache:"no-cache"})
        .then(r=>{ if (!r.ok) throw Error("rank-history"); return r.json(); })
        .catch(()=>{snapshots.delete(mall); return null;}));
    }
    return snapshots.get(mall);
  }
  function badge(previous, id, rank) {
    if (!previous) return "비교 기록 없음";
    if (!Object.hasOwn(previous,id)) return "신규 진입";
    const delta=previous[id]-rank;
    return delta===0?"변동 없음": (delta>0?"▲ "+delta+"계단":"▼ "+(-delta)+"계단");
  }
  function draw() {
    if (!model) return;
    const {date, rows, history, vehicle}=model;
    const before=history[dateKey(date,-1)];
    const week=history[dateKey(date,-7)];
    const current=rows.find(x=>String(x.it.id)===selected);
    if (!current) return;
    rangeButtons.forEach(b=>b.setAttribute("aria-pressed",String(Number(b.dataset.days)===span)));
    podium.querySelectorAll("[data-pick]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.pick===selected)));
    const subset=Object.keys(history).sort().filter(d=>d<=date && d>=dateKey(date,1-span));
    const points=subset.filter(d=>Object.hasOwn(history[d],selected)).map(d=>[d,history[d][selected]]);
    const rank=current.it.rank;
    let html='<h3>'+esc(current.p.name)+'</h3>';
    if (!vehicle) html+='<ul class="rki-compare"><li>전일 '+dateKey(date,-1)+'<b>'+esc(badge(before,selected,rank))+'</b></li><li>전주 같은 날 '+dateKey(date,-7)+'<b>'+esc(badge(week,selected,rank))+'</b></li></ul>';
    html+='<p class="rki-note">'+(vehicle?'차종은 월간 발표이므로 일별 순위 비교에서 제외합니다.':'최근 '+span+'일 중 탭 기록 '+subset.length+'일 · 상품 관측 '+points.length+'일'+(subset.length?' ('+subset[0]+'~'+subset[subset.length-1]+')':'' )+'. 빠진 날짜와 순위표 밖은 연결하지 않습니다.')+'</p>';
    if (points.length>=2 && !vehicle) {
      const cap=Math.max(...points.map(p=>p[1]),3);
      const plotted=points.map(([d,r])=>[22+276*Math.round((Date.parse(d)-Date.parse(dateKey(date,1-span)))/dayMs)/(span-1),14+55*(r-1)/(cap-1),d,r]);
      html+='<svg class="rki-chart" viewBox="0 0 320 89" role="img" aria-label="날짜별 순위. 날짜와 순위는 아래 목록에도 표시됩니다."><path d="M22 14H298M22 69H298" stroke="currentColor" opacity=".25" stroke-width="1"/>';
      plotted.forEach(([x,y,d,r],i)=>{
        const p=plotted[i-1];
        if(p&&dateKey(p[2],1)===d) html+='<path d="M'+p[0]+' '+p[1]+'L'+x+' '+y+'" fill="none" stroke="currentColor" stroke-width="2"/>';
        html+='<circle cx="'+x+'" cy="'+y+'" r="3.5" fill="currentColor"><title>'+d+' '+r+'위</title></circle>';
      });
      html+='</svg>';
    } else if (!vehicle) html+='<p class="rki-note">관측점이 두 개 이상일 때 그래프를 표시합니다.</p>';
    if (!vehicle) html+='<ul class="rki-observations" aria-label="관측 날짜와 순위">'+points.map(p=>'<li>'+p[0].slice(5)+' <b>'+p[1]+'위</b></li>').join("")+'</ul>';
    html+='<button class="rki-link" type="button">상품 상세 보기</button>';
    chart.innerHTML=html;
    chart.querySelector("button").onclick=()=>model.open(selected);
  }
  function renderHistory(raw) {
    const {date, rows, tab, basis, source, vehicle}=model;
    const all=raw && raw[tab] || {};
    const history=Object.create(null);
    Object.entries(all).forEach(([day,[stamp,b,s,ranks]])=>{
      if (/^\d{4}-\d{2}-\d{2}$/.test(day)&&day===stamp.slice(0,10)&&b===basis&&s===source&&day<date) history[day]=ranks;
    });
    history[date]=Object.fromEntries(rows.map(x=>[String(x.it.id),x.it.rank]));
    model.history=history;
    const prev=vehicle?null:history[dateKey(date,-1)];
    podium.querySelectorAll("[data-pick] small").forEach(n=>{
      const row=rows.find(x=>String(x.it.id)===n.parentElement.dataset.pick);
      const text=badge(prev,String(row.it.id),row.it.rank);
      n.textContent=vehicle?"월간 발표":(prev?"전일 "+text:text);
      n.className=text.includes("▲")?"rki-change rki-up":text.includes("▼")?"rki-change rki-down":"";
    });
    const ordered=rows.slice().sort((a,b)=>a.it.rank-b.it.rank);
    const topDiff=prev?ordered.filter(x=>Object.hasOwn(prev,String(x.it.id))).map(x=>[x,prev[x.it.id]-x.it.rank]):[];
    const movers=topDiff.filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]);
    const drops=topDiff.filter(x=>x[1]<0).sort((a,b)=>a[1]-b[1]);
    const result=(x)=>x?esc(x[0].p.name)+" ("+(x[1]>0?"▲ ":"▼ ")+Math.abs(x[1])+")":"해당 없음";
    const newList=prev?ordered.filter(x=>!Object.hasOwn(prev,String(x.it.id))):[];
    const tracked=Array.from({length:7},(_,i)=>history[dateKey(date,-i)]);
    const keep=!vehicle&&tracked.every(Boolean)?ordered.filter(x=>tracked.every(r=>r[x.it.id]>=1&&r[x.it.id]<=10)):null;
    const cats=Object.create(null);
    ordered.slice(0,10).forEach(x=>{const c=x.p.category&&x.p.category.large;if(c)cats[c]=(cats[c]||0)+1;});
    daily.innerHTML=vehicle?"<p class=rki-note>월간 판매 순위입니다. 전일 기준 분석은 하지 않습니다.</p>":
      '<ul class="rki-trends"><li><b>상승폭 최대</b>'+(prev?result(movers[0]):"전일 기록 없음")+'</li>'+
      '<li><b>하락폭 최대</b>'+(prev?result(drops[0]):"전일 기록 없음")+'</li>'+
      '<li><b>전일 목록 밖 → 신규 진입</b>'+(prev?(newList.length?newList.length+"개 · "+esc(newList[0].p.name):"해당 없음"):"전일 기록 없음")+'</li>'+
      '<li><b>7일 연속 TOP 10</b>'+(keep?(keep.length?keep.length+"개 · "+esc(keep[0].p.name):"해당 없음"):"연속 7일 기록 없음")+'</li></ul>'+
      '<p class="rki-note">현재 상위 '+Math.min(10,rows.length)+'개 카테고리: '+(Object.entries(cats).sort((a,b)=>b[1]-a[1]).slice(0,5).map(([c,n])=>esc(c)+" "+n+"개").join(" · ")||"분류 미제공")+'. 순위 변화는 판매량 변화나 신제품 출시를 뜻하지 않습니다.</p>';
    draw();
  }
  window.RKRankInsights={show(next){
    if(!next || !next.date || !next.rows.length || !/^\d{4}-\d{2}-\d{2}$/.test(next.date)){root.hidden=true;key=null;model=null;generation++;return;}
    const k=[next.mall,next.tab,next.stamp].join("|");
    root.hidden=false;
    if(k===key)return;
    model=next; key=k; span=7;
    const top=next.rows.slice().sort((a,b)=>a.it.rank-b.it.rank).filter(x=>x.it.rank<=3).slice(0,3);
    if(!top.length){root.hidden=true;key=null;return;}
    selected=String(top[0].it.id);
    details.open=false;
    root.querySelector("h2").textContent=next.label+" "+next.tabLabel+" TOP 3";
    root.querySelector(".rki-meta").textContent=next.basis+" · "+next.labelDate+" (한국 시간)";
    const official=root.querySelector(".rki-source");
    official.hidden=!/^https:\/\//i.test(next.source||"");
    if(!official.hidden) official.href=next.source;
    root.querySelector(".rki-chips").hidden=next.vehicle;
    podium.innerHTML=top.map(x=>'<li><button class="rki-pick" data-pick="'+esc(x.it.id)+'" type="button" aria-controls="rankInsightDetails" aria-pressed="'+(String(x.it.id)===selected)+'"><span>'+x.it.rank+'위</span><b>'+esc(x.p.name)+'</b><small>이전 기록 확인 중</small></button></li>').join("");
    renderHistory(null);
    const version=++generation;
    get(next.mall).then(raw=>{if(version===generation)renderHistory(raw);});
  }};
  podium.onclick=e=>{
    const b=e.target.closest("[data-pick]");
    if(!b||!model)return;
    selected=b.dataset.pick;
    details.open=true;
    draw();
  };
  rangeButtons.forEach(b=>b.onclick=()=>{span=Number(b.dataset.days); draw();});
}());
