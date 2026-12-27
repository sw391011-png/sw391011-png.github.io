/* 가격 흐름 — 몰:상품ID별 실제 관측가만. 정적 90일 기록 우선, 로컬은 용량 제한 캐시. */
(function () {
  "use strict";
  const KEY = "rk_price_history", MAX_BYTES = 850*1024, DAY_MS=86400000;
  const U=()=>window.RKUI, D=()=>window.RKData;
  const dateFmt = new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Seoul",year:"numeric",month:"2-digit",day:"2-digit"});
  const dateKey = value => {
    const s=String(value||"").slice(0,10);
    if(!/^\d{4}-\d{2}-\d{2}$/.test(s)) return "";
    const n=Date.parse(s+"T00:00:00Z");
    return Number.isFinite(n)&&new Date(n).toISOString().slice(0,10)===s?s:"";
  };
  const today = () => D().today?.() || dateFmt.format(new Date());
  const stamp = d=>Date.parse(d+"T00:00:00Z");
  const cut = (days, date=today())=>new Date(stamp(date)-(days-1)*DAY_MS).toISOString().slice(0,10);
  const price = v => typeof v==="number"&&Number.isFinite(v)&&v>0?v:null;
  let store={version:1,products:{}}, loaded=false, snapshotSignature="", query="";
  const memory=new Map(), pending=new Map();
  function statsOf(series) {
    if(!series.length)return {min:null,max:null,avg:null,current:null,vsAvg:null,vsMin:null};
    const values=series.map(s=>s.price), current=values.at(-1), min=Math.min(...values), max=Math.max(...values), avg=values.reduce((a,b)=>a+b,0)/values.length;
    return {min,max,avg:Math.round(avg),current,vsAvg:Number(((current-avg)/avg*100).toFixed(1)),vsMin:Number(((current-min)/min*100).toFixed(1))};
  }
  function mergeSeries(...arrays) {
    const map=new Map(), end=today(), start=cut(90,end);
    for(const array of arrays){
      if(!Array.isArray(array))continue;
      for(const row of array){
        const date=dateKey(row?.date), p=price(row?.price);
        if(date&&p!==null&&date>=start&&date<=end) map.set(date,{date,price:p});
      }
    }
    return Array.from(map.values()).sort((a,b)=>a.date.localeCompare(b.date));
  }
  function fromRaw(raw, id) {
    if(!raw || !Array.isArray(raw.days))return [];
    const values=raw.series?.[String(id)];
    if(!Array.isArray(values))return [];
    return mergeSeries(raw.days.map((date,i)=>({date,price:values[i]})));
  }
  function load() {
    if(loaded)return;
    loaded=true;
    const raw=U().read(KEY,{});
    if(!raw||raw.version!==1||typeof raw.products!=="object"||Array.isArray(raw.products))return;
    for(const [k,v] of Object.entries(raw.products)){
      // 이전 이름 단일 키 스키마를 이름만으로 몰별 상품에 연결하지 않는다.
      if(!/^[-\w]+:.+/.test(k)||!v||typeof v.name!=="string")continue;
      const series=mergeSeries(v.series);
      if(!series.length)continue;
      store.products[k]={name:v.name.slice(0,250),mall:String(v.mall||""),series,stats:statsOf(series),touched:Number(v.touched)||0};
    }
  }
  function save() {
    const list=Object.entries(store.products).sort((a,b)=>(b[1].touched||0)-(a[1].touched||0)||b[1].series.length-a[1].series.length);
    const next={version:1,products:{}};
    let bytes=100;
    for(const [key,val] of list){
      const s=mergeSeries(val.series);
      if(!s.length)continue;
      const obj={...val,series:s,stats:statsOf(s)};
      // pretty-printed JSON shared writer overhead accounted for (UTF-16).
      const cost=(JSON.stringify({[key]:obj},null,2).length+12+4*JSON.stringify(obj,null,2).split("\n").length)*2;
      if(bytes+cost>MAX_BYTES)continue;
      next.products[key]=obj;bytes+=cost;
    }
    if(U().write(KEY,next)!==false)store=next;
  }
  function snapshot() {
    load();
    const products=D().getProducts()||[];
    const signature=String(D().getRankingData()?.updatedAt||"")+":"+products.length;
    if(!products.length||signature===snapshotSignature)return;
    snapshotSignature=signature;
    let hasFresh=false;
    for(const p of products){
      if(p.stale||dateKey(p.date)!==today()||!price(p.price)||!p.key)continue;
      hasFresh=true;
      const previous=store.products[p.key];
      const series=mergeSeries(previous?.series,[{date:p.date,price:p.price}]);
      store.products[p.key]={name:String(p.name||"").slice(0,250),mall:p.mall,series,stats:statsOf(series),touched:previous?.touched||0};
    }
    if(hasFresh)save();
  }
  async function getSeries(key,{touch=false}={}) {
    await D().ready();load();
    const product=D().getProduct(String(key));
    if(!product)return [];
    if(touch||!memory.has(key)){
      if(!pending.has(key)){
        const job=(async()=>{
          const historical=await D().getHistory(product.mall).catch(()=>null);
          // Current snapshot overrides historic record for the same date only if fresh and valid.
          const current=!product.stale&&dateKey(product.date)===today()&&price(product.price)?[{date:product.date,price:product.price}]:[];
          // Server wins conflicting local dates; it is the original price archive.
          const series=mergeSeries(store.products[key]?.series,fromRaw(historical,product.id),current);
          memory.set(key,series);
          if(memory.size>700)memory.delete(memory.keys().next().value);
          return series;
        })().finally(()=>pending.delete(key));
        pending.set(key,job);
      }
      await pending.get(key);
    }
    const series=memory.get(key)||[];
    if(touch&&series.length){
      store.products[key]={name:String(product.name).slice(0,250),mall:product.mall,series,stats:statsOf(series),touched:Date.now()};
      save();
    }
    return series;
  }
  function observed(key) {
    return mergeSeries(memory.get(key)||store.products[key]?.series).filter(p=>p.date>=cut(30)).length>=3;
  }
  async function has(key){try{return (await getSeries(key)).filter(p=>p.date>=cut(30)).length>=3;}catch(_){return false;}}
  function chartSVG(series) {
    const e=U().escape, won=U().won, width=720,height=200,left=82,right=25,top=25,bottom=34;
    const stat=statsOf(series);
    const low=stat.min,high=stat.max;
    const pad=(high-low)*.13||Math.max(low*.06,1), floor=Math.max(0,low-pad), ceil=high+pad;
    const start=stamp(series[0].date),end=stamp(series.at(-1).date),span=Math.max(end-start,DAY_MS);
    const x=r=>left+(stamp(r.date)-start)/span*(width-left-right);
    const y=p=>top+(ceil-p)/(ceil-floor)*(height-top-bottom);
    let svg='<svg class="rkh-chart" viewBox="0 0 720 200" role="img" aria-label="'+e("최근 관측 가격 "+series.length+"일, 최저 "+won(low)+", 현재 관측 "+won(stat.current))+'" xmlns="http://www.w3.org/2000/svg">';
    for(let i=0;i<4;i++){
      const val=Math.round(floor+(ceil-floor)*i/3), yy=y(val);
      svg+='<line x1="'+left+'" y1="'+yy+'" x2="'+(width-right)+'" y2="'+yy+'" stroke="currentColor" opacity=".2" stroke-dasharray="4 4"/><text x="'+(left-7)+'" y="'+(yy+4)+'" text-anchor="end">'+e(val.toLocaleString("ko-KR")+"원")+'</text>';
    }
    for(let t=start;t<=end;t+=7*DAY_MS){
      const d=new Date(t).toISOString().slice(0,10), xx=x({date:d});
      svg+='<text x="'+xx+'" y="'+(height-12)+'" text-anchor="'+(t===start?"start":"middle")+'">'+d.slice(5)+'</text>';
    }
    if(end-start>=3*DAY_MS&&(end-start)%(7*DAY_MS)>=3*DAY_MS)svg+='<text x="'+(width-right)+'" y="'+(height-12)+'" text-anchor="end">'+series.at(-1).date.slice(5)+'</text>';
    // Gaps are dashed, so missing days are not interpreted as observed prices.
    for(let i=1;i<series.length;i++){
      const a=series[i-1],b=series[i],gap=(stamp(b.date)-stamp(a.date))/DAY_MS>1;
      svg+='<line x1="'+x(a)+'" y1="'+y(a.price)+'" x2="'+x(b)+'" y2="'+y(b.price)+'" stroke="#2563eb" stroke-width="2" '+(gap?'stroke-dasharray="4 5"':'')+'/>';
    }
    for(const p of series){
      svg+='<circle cx="'+x(p)+'" cy="'+y(p.price)+'" r="2.5" fill="#2563eb"><title>'+e(p.date+" · "+won(p.price))+'</title></circle>';
    }
    const minPoint=series.reduce((best,p)=>p.price<=best.price?p:best,series[0]), current=series.at(-1);
    svg+='<circle cx="'+x(minPoint)+'" cy="'+y(minPoint.price)+'" r="6" fill="#16a34a" stroke="#fff" stroke-width="1.5"/><circle cx="'+x(current)+'" cy="'+y(current.price)+'" r="5" fill="#2563eb" stroke="#fff" stroke-width="1.5"/>';
    const minLabelX=Math.max(left+4,Math.min(width-right-4,x(minPoint))), currentLabelX=Math.max(left+4,Math.min(width-right-4,x(current)));
    const conflict=Math.abs(currentLabelX-minLabelX)<180;
    svg+='<text x="'+minLabelX+'" y="'+Math.min(height-bottom-2,y(minPoint.price)+18)+'" text-anchor="'+(minLabelX>width-160?"end":"start")+'" class="rkh-min-label">최저 '+e(won(minPoint.price))+'</text>'+
      '<text x="'+currentLabelX+'" y="'+Math.max(15,y(current.price)-(conflict?15:9))+'" text-anchor="'+(currentLabelX>width-160?"end":"start")+'" class="rkh-cur-label">최근 '+e(won(current.price))+'</text></svg>';
    return svg;
  }
  function comparisonAllowed(p,series,detail) {
    const info=detail||p;
    return !p.stale&&dateKey(series.at(-1)?.date)===today()&&
      !["amazonus","amazonjp"].includes(p.mall)&&(!info.currency||/^(krw|₩|원)$/i.test(info.currency))
      &&!info.foreignPrice&&!info.fxRate&&!window.RKCompare?.isAmbiguous?.(info.name);
  }
  async function open(key) {
    await D().ready();const p=D().getProduct(String(key)); const ui=U(),e=ui.escape,won=ui.won;
    if(!p){ui.toast("상품 정보가 없습니다.");return;}
    const modal=ui.modal("가격 흐름",'<div class="rkh-modal"><h3>'+e(p.name)+'</h3><p>실제 관측 가격을 불러오는 중입니다…</p></div>');
    const target=modal?.querySelector?.(".rkh-modal")||modal;
    const series=(await getSeries(String(key),{touch:true}).catch(()=>[])).filter(s=>s.date>=cut(30));
    const detail=await D().getDetails(String(key)).catch(()=>null);
    if(!target?.isConnected)return;
    const intro='<h3>'+e(p.name)+'</h3><p class="rkh-note">'+e(p.mallName||p.mall)+' · 최근 30일 관측 기록</p>';
    if(series.length<3){target.innerHTML=intro+'<p class="rkh-empty">가격 이력이 아직 부족해요 (3일 이상 필요). 최근 30일 '+series.length+'일 관측.</p>';return;}
    const stats=statsOf(series);
    const valid=comparisonAllowed(p,series,detail);
    const verdict=valid&&stats.current===stats.min?"지금이 관측 기간 최저가예요":valid&&stats.vsAvg<0?"관측 평균보다 "+Math.abs(stats.vsAvg)+"% 낮아요":"";
    const quality=valid?"같은 몰의 동일 등록 상품 ID 기준입니다. 과거 옵션·구성의 동일 여부는 확인할 수 없으며, 실제 가격은 공식몰에서 확인하세요.":"환율 환산·선택 옵션·이전 수집일 등으로 가격 변화를 그대로 할인으로 해석할 수 없습니다.";
    target.innerHTML=intro+'<div class="rkh-chart-wrap">'+chartSVG(series)+'</div>'+
      '<div class="rkh-stats">'+[["최저 관측가",stats.min],["평균 관측가",stats.avg],[valid?"현재 관측가":"최근 관측가",stats.current]].map(([label,value])=>'<div><span>'+e(label)+'</span><strong>'+e(won(value))+'</strong></div>').join("")+'</div>'+
      (verdict?'<p class="rkh-verdict">'+e(verdict)+'</p>':"")+
      '<p class="rkh-note">실제 수집 '+series.length+'일 · '+e(series[0].date)+' ~ '+e(series.at(-1).date)+' · 점선은 기록 공백입니다. '+e(quality)+'</p>';
  }
  function render(container=document.getElementById("history-section")){
    if(!container)return;
    const e=U().escape;
    container.innerHTML='<div class="rkh-page"><h2>📈 가격 흐름</h2><p class="rkh-note">상품을 찾아 최근 30일 수집 가격을 확인하세요. 3일 미만이면 자료가 부족하다고 안내합니다.</p><label>상품명 검색 <input type="search" class="rkh-search" placeholder="상품명 검색" value="'+e(query)+'"></label><div class="rkh-list"></div></div>';
    const input=container.querySelector(".rkh-search"),list=container.querySelector(".rkh-list");
    function populate(){
      const q=query.normalize("NFKC").trim().toLowerCase();
      const items=(D().getProducts()||[]).filter(p=>price(p.price)&&(p.name+" "+p.mallName).normalize("NFKC").toLowerCase().includes(q)).slice(0,24);
      list.innerHTML=items.length?items.map(p=>'<button type="button" data-rkh-key="'+e(p.key)+'"><strong>'+e(p.name)+'</strong><span>'+e(p.mallName||p.mall)+' · '+e(U().won(p.price))+'</span></button>').join(""):"<p>일치하는 상품이 없습니다.</p>";
      list.querySelectorAll("button").forEach(b=>b.addEventListener("click",()=>open(b.dataset.rkhKey)));
    }
    input.addEventListener("input",()=>{query=input.value;populate();});populate();
  }
  async function init() {
    await D().ready();load();snapshot();render();
    document.addEventListener("rk:data-changed",()=>{snapshot();render();});
  }
  window.RKHistory={init,open,has,observed,render,getSeries,mergeSeries,fromRaw,statsOf,chartSVG,comparisonAllowed,KEY,today};
})();
