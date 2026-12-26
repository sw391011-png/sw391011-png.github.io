/* Public market metrics. Values are observations, never trading advice. */
(function(root,factory){
  const api=factory(root);
  if(typeof module==='object'&&module.exports)module.exports=api;
  else {root.CryptoMetrics=api;if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',api.mount,{once:true});else api.mount();}
})(typeof globalThis!=='undefined'?globalThis:this,function(root){
  'use strict';
  const CACHE_KEY='crypto.metrics.fng.v1';
  const FNG_TTL=10*60*1000, MARKET_MAX_AGE=20*60*1000, LIVE_MAX_AGE=90*1000, DAILY_MAX_AGE=48*60*60*1000;
  const URLS={
    fng:'https://api.alternative.me/fng/?limit=30',
    binance:'https://api.binance.com/api/v3/ticker/price?symbol=BTCUSDT',
    fx:'https://open.er-api.com/v6/latest/USD',
    upbit:'https://api.upbit.com/v1/ticker?markets=KRW-BTC'
  };
  const LABELS={
    'Extreme Fear':{ko:'극단적 공포',color:'#F87171'},
    'Fear':{ko:'공포',color:'#FBBF24'},
    'Neutral':{ko:'중립',color:'#A0AAAF'},
    'Greed':{ko:'탐욕',color:'#86EFAC'},
    'Extreme Greed':{ko:'극단적 탐욕',color:'#4ADE80'}
  };
  const state={fng:null,premium:null,fngError:false,premiumError:false};
  let host=null, timer=null, ctrl=null, seq=0, nextFng=0;
  function finite(v) {
    if(typeof v==='string'&&v.trim()!=='')v=Number(v);
    return typeof v==='number'&&Number.isFinite(v)?v:null;
  }
  function positive(v){const n=finite(v);return n!==null&&n>0?n:null;}
  function ms(v) {
    if(typeof v==='string'&&v.trim()!==''&&!/^\d+(\.\d+)?$/.test(v)) {
      const t=Date.parse(v);return Number.isFinite(t)&&t>0?t:null;
    }
    const n=positive(v);return n===null?null:n<1e12?n*1000:n;
  }
  function isFresh(t,limit,now=Date.now()){return t!==null&&Number.isFinite(t)&&t<=now+60000&&now-t<=limit;}
  function classify(v){const n=finite(v);return n!==null&&Number.isInteger(n)&&n>=0&&n<=100?n:null;}
  function normalizeHistory(arr) {
    if(!Array.isArray(arr))return [];
    const seen=new Set();
    return arr.map(r=>({value:classify(r?.value),timestamp:ms(r?.timestamp),classification:typeof r?.value_classification==='string'?r.value_classification:r?.classification}))
      .filter(r=>r.value!==null&&r.timestamp!==null&&!seen.has(r.timestamp)&&seen.add(r.timestamp))
      .sort((a,b)=>a.timestamp-b.timestamp).slice(-30);
  }
  function normalizeFng(raw,source,now=Date.now()) {
    if(!raw||typeof raw!=='object')return null;
    const isDirect=source==='direct';
    const history=normalizeHistory(isDirect?raw.data:raw.history);
    if(!history.length)return null;
    const last=history.at(-1);
    const current=classify(isDirect?last.value:raw.current);
    const classification=isDirect?last.classification:raw.classification;
    if(current===null||current!==last.value||!Object.prototype.hasOwnProperty.call(LABELS,classification)||!isFresh(last.timestamp,DAILY_MAX_AGE,now))return null;
    const retrievedAt=isDirect?now:ms(raw.retrieved_at??raw.updated_at);
    if(!isFresh(retrievedAt,DAILY_MAX_AGE,now))return null;
    return {current,classification,history,observedAt:last.timestamp,retrievedAt,source};
  }
  function normalizeUpbit(raw,now=Date.now()) {
    const d=Array.isArray(raw)?raw.find(x=>x?.market==='KRW-BTC'):null;
    const price=positive(d?.trade_price),at=ms(d?.trade_timestamp??d?.timestamp);
    return price!==null&&isFresh(at,LIVE_MAX_AGE,now)?{price,at,source:'Upbit',unit:'KRW'}:null;
  }
  function normalizeBinance(raw,now=Date.now()) {
    if(raw?.symbol!=='BTCUSDT')return null;
    const price=positive(raw.price);return price===null?null:{price,at:now,source:'Binance',unit:'USDT',retrieved:true};
  }
  function normalizeFx(raw,now=Date.now(),source='direct') {
    if(!raw||typeof raw!=='object')return null;
    if(source==='direct'&&(raw.result!=='success'||raw.base_code!=='USD'))return null;
    const price=positive(source==='direct'?raw.rates?.KRW:raw.usd_krw);
    const at=ms(source==='direct'?raw.time_last_update_unix:raw.updated_at);
    return price!==null&&isFresh(at,DAILY_MAX_AGE,now)?{price,at,source:'open.er-api.com',unit:'KRW/USD'}:null;
  }
  function normalizeSnapshotQuote(raw,exchange,currency,now=Date.now()) {
    const item=raw?.exchanges?.[exchange]?.BTC;
    const at=ms(item?.timestamp_ms??item?.updated_at),price=positive(item?.price);
    if(item?.currency!==currency||price===null||!isFresh(at,MARKET_MAX_AGE,now))return null;
    return {price,at,source:exchange==='upbit'?'Upbit':'Binance',unit:currency};
  }
  function normalizeExistingQuote(raw,now=Date.now()) {
    const price=positive(raw?.price),at=ms(raw?.updated_at);
    return raw?.snapshot!==true&&String(raw?.source||'').toLowerCase()==='upbit'&&price!==null&&isFresh(at,LIVE_MAX_AGE,now)?{price,at,source:'Upbit',unit:'KRW'}:null;
  }
  function calculatePremium(domestic,overseas,fx) {
    const a=positive(domestic),b=positive(overseas),c=positive(fx);
    if(a===null||b===null||c===null)return null;
    const p=(a/(b*c)-1)*100;return Number.isFinite(p)?p:null;
  }
  function premiumFromQuotes(a,b,fx,basis,source){
    if(!a||!b||!fx)return null;
    const value=calculatePremium(a.price,b.price,fx.price);
    return value===null?null:{value,domestic:a,overseas:b,fx,basis,source};
  }
  function snapshotPremium(snapshot,now=Date.now()){
    const basis=ms(snapshot?.updated_at);
    if(snapshot?.stale===true||!isFresh(basis,MARKET_MAX_AGE,now))return null;
    const p=premiumFromQuotes(normalizeSnapshotQuote(snapshot,'upbit','KRW',now),normalizeSnapshotQuote(snapshot,'binance','USDT',now),normalizeFx(snapshot.fx,now,'snapshot'),basis,'snapshot');
    return p?{...p,offline:snapshot.offline===true}:null;
  }
  async function getJson(url,signal){
    if(signal?.aborted)throw Error('aborted');
    if(url===URLS.upbit&&typeof root.CryptoFetchScheduled==='function'){
      // Queue waiting time is also bounded; the shared request scheduler may be in cooldown.
      let timer,abort;
      try{return await Promise.race([root.CryptoFetchScheduled(url),new Promise((_,reject)=>{
        abort=()=>reject(Error('aborted'));signal?.addEventListener('abort',abort,{once:true});
        timer=setTimeout(()=>reject(Error('queued timeout')),8000);
      })]);}finally{clearTimeout(timer);signal?.removeEventListener('abort',abort);}
    }
    const c=new AbortController();
    const abort=()=>c.abort();
    if(signal?.aborted)c.abort();
    else signal?.addEventListener('abort',abort,{once:true});
    const timeout=setTimeout(abort,8000);
    try{
      const res=await root.fetch(url,{signal:c.signal,cache:'no-store',credentials:'omit'});
      if(!res.ok)throw Error('HTTP '+res.status);
      return await res.json();
    } finally {clearTimeout(timeout);signal?.removeEventListener('abort',abort);}
  }
  function cacheRead(now) {
    try{
      const x=JSON.parse(root.localStorage?.getItem(CACHE_KEY)||'null');
      if(!x||!isFresh(ms(x.savedAt),FNG_TTL,now)||!x.value||!['direct','snapshot'].includes(x.value.source))return null;
      // Re-validate cache contents rather than trusting mutated storage.
      const v=normalizeFng({current:x.value.current,classification:x.value.classification,history:x.value.history,updated_at:x.value.retrievedAt},'snapshot',now);
      return v?{...v,source:x.value.source,offline:x.value.offline===true,staleSnapshot:x.value.staleSnapshot===true,cacheUntil:ms(x.savedAt)+FNG_TTL}:null;
    }catch{return null;}
  }
  function cacheWrite(value,now){
    try{root.localStorage?.setItem(CACHE_KEY,JSON.stringify({savedAt:now,value}));}catch{/* storage unavailable; no page failure */}
  }
  async function loadFng(snapshot,signal,force=false){
    const now=Date.now();
    if(!force){const cached=cacheRead(now);if(cached)return cached;}
    const snapshotValue=snapshot?.fear_greed&&snapshot.sources?.fear_greed?.ok!==false?normalizeFng({...snapshot.fear_greed,retrieved_at:snapshot.sources?.fear_greed?.fetched_at??snapshot.updated_at},'snapshot',now):null;
    if(snapshotValue){const v={...snapshotValue,offline:snapshot.offline===true,staleSnapshot:snapshot.stale===true};if(!signal?.aborted)cacheWrite(v,now);return {...v,cacheUntil:now+FNG_TTL};}
    try{
      const v=normalizeFng(await getJson(URLS.fng,signal),'direct',Date.now());
      if(v&&!signal?.aborted){const savedAt=Date.now();cacheWrite(v,savedAt);return {...v,cacheUntil:savedAt+FNG_TTL};}return v;
    }catch{return null;}
  }
  async function loadPremium(snapshot,signal){
    const v=snapshotPremium(snapshot);if(v)return v;
    try{
      let a=null;
      try { a=normalizeExistingQuote(await root.CryptoExistingPrice?.('BTC')); }catch{/* old price module unavailable */}
      if(signal?.aborted)return null;
      const [aRaw,bRaw,fxRaw]=await Promise.allSettled([a?Promise.resolve(null):getJson(URLS.upbit,signal),getJson(URLS.binance,signal),getJson(URLS.fx,signal)]);
      const now=Date.now();
      if(!a)a=aRaw.status==='fulfilled'?normalizeUpbit(aRaw.value,now):null;
      if(a&&!isFresh(a.at,LIVE_MAX_AGE,now))a=null;
      return premiumFromQuotes(a,bRaw.status==='fulfilled'?normalizeBinance(bRaw.value,now):null,fxRaw.status==='fulfilled'?normalizeFx(fxRaw.value,now):null,now,'direct');
    }catch{return null;}
  }
  function formatKst(v){
    const t=ms(v);if(t===null)return '—';
    const p=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(t).map(x=>[x.type,x.value]));
    return p.year+'-'+p.month+'-'+p.day+' '+p.hour+':'+p.minute+':'+p.second+' KST';
  }
  const formatNum=(v,fraction=2)=>Number(v).toLocaleString('ko-KR',{maximumFractionDigits:fraction});
  function formatPct(v){return (v>0?'+':'')+(Object.is(v,-0)?0:v).toFixed(2)+'%';}
  function el(tag,attrs={},txt) {
    const e=document.createElement(tag);
    for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));
    if(txt!==undefined)e.textContent=txt;return e;
  }
  function text(selector,value){const e=host?.querySelector(selector);if(e)e.textContent=value;}
  function chip(id,value,label,color,title){
    const node=document.getElementById(id);if(!node)return;
    const x=node.querySelector('[data-value]'),sub=node.querySelector('[data-label]');
    if(x){x.textContent=value;x.style.color=color||'';x.className='mkt-value';}
    if(sub)sub.textContent=label;
    node.title=title||label;
  }
  function svgChart(data){
    const wrapper=el('div',{class:'cm-chart-wrap'});if(!data.length)return wrapper;
    const ns='http://www.w3.org/2000/svg';
    const svg=document.createElementNS(ns,'svg');
    svg.setAttribute('viewBox','0 0 288 88');svg.setAttribute('role','img');
    svg.setAttribute('aria-label',data.length+'개 관측치 공포 탐욕 추이, 최저 '+Math.min(...data.map(x=>x.value))+'점, 최고 '+Math.max(...data.map(x=>x.value))+'점');
    const y=v=>6+(100-v)*.66;
    [0,50,100].forEach(v=>{
      const line=document.createElementNS(ns,'line');
      Object.entries({x1:3,x2:285,y1:y(v),y2:y(v),stroke:'#506266','stroke-width':'.6','stroke-dasharray':'3 4'}).forEach(([k,val])=>line.setAttribute(k,val));svg.appendChild(line);
    });
    const from=data[0].timestamp,to=data.at(-1).timestamp;
    const x=d=>from===to?144:3+(d.timestamp-from)/(to-from)*282;
    const line=document.createElementNS(ns,'polyline');
    Object.entries({points:data.map(d=>x(d).toFixed(1)+','+y(d.value).toFixed(1)).join(' '),fill:'none',stroke:'#F2A93B','stroke-width':'2','stroke-linecap':'round','stroke-linejoin':'round'}).forEach(([k,v])=>line.setAttribute(k,v));
    svg.appendChild(line);
    const circle=document.createElementNS(ns,'circle');
    Object.entries({cx:x(data.at(-1)),cy:y(data.at(-1).value),r:3,fill:'#F2A93B'}).forEach(([k,v])=>circle.setAttribute(k,v));svg.appendChild(circle);
    wrapper.append(svg,el('div',{class:'cm-chart-labels'},formatKst(from).slice(0,10)+' — '+formatKst(to).slice(0,10)));
    return wrapper;
  }
  function render(){
    if(!host)return;
    const f=state.fng,p=state.premium;
    if(f){
      const label=LABELS[f.classification];
      text('[data-cm-fng-value]',String(f.current));text('[data-cm-fng-class]',label.ko+' · '+f.classification);
      host.querySelector('[data-cm-fng-value]').style.color=label.color;
      text('[data-cm-fng-time]','지수 기준 '+formatKst(f.observedAt)+' · '+(f.source==='snapshot'?(f.offline?'오프라인 스냅샷':f.staleSnapshot?'정적 스냅샷 · 지연':'정적 스냅샷'):'직접 조회')+(f.source==='snapshot'?' · 수집 ':' · 조회 ')+formatKst(f.retrievedAt));
      host.querySelector('[data-cm-chart]').replaceChildren(svgChart(f.history));
      chip('chipFng',String(f.current),label.ko+(f.source==='snapshot'?(f.offline?' · 오프라인':f.staleSnapshot?' · 지연':' · 스냅샷'):''),label.color,'Alternative.me · '+formatKst(f.observedAt));
    }else{
      text('[data-cm-fng-value]','—');text('[data-cm-fng-class]',state.fngError?'조회 불가':'조회 대기');
      host.querySelector('[data-cm-fng-value]').style.color='';
      text('[data-cm-fng-time]','유효한 최신 지수 없음');
      host.querySelector('[data-cm-chart]').replaceChildren(el('p',{class:'cm-note'},'최근 30일 지수 데이터를 불러오지 못했습니다.'));
      chip('chipFng','—',state.fngError?'조회 불가':'조회 대기','');
    }
    if(p){
      const val=formatPct(p.value),color=p.value>0?'#4ADE80':p.value<0?'#F87171':'#A0AAAF';
      text('[data-cm-premium-value]',val);host.querySelector('[data-cm-premium-value]').style.color=color;
      text('[data-cm-formula]','('+formatNum(p.domestic.price,2)+' ÷ ('+formatNum(p.overseas.price,4)+' × '+formatNum(p.fx.price,4)+') − 1) × 100');
      text('[data-cm-premium-time]','기준 '+formatKst(p.basis)+' · '+(p.source==='snapshot'?(p.offline?'오프라인 스냅샷 (지연 가능)':'정적 스냅샷 (10분 갱신, 지연 가능)'):'직접 조회 (조회 시점 근사)'));
      text('[data-cm-source-times]','업비트 호가 '+formatKst(p.domestic.at)+' / 바이낸스 '+(p.overseas.retrieved?'조회 ':'호가 ')+formatKst(p.overseas.at)+' / 환율 '+formatKst(p.fx.at));
      chip('chipKimchi',val,p.source==='snapshot'?(p.offline?'오프라인 스냅샷':'스냅샷 · USDT 기준'):'직접 조회 · USDT 기준',color,'업비트 BTC/KRW vs 바이낸스 BTC/USDT · '+formatKst(p.basis));
    }else{
      text('[data-cm-premium-value]','계산 불가');host.querySelector('[data-cm-premium-value]').style.color='';
      text('[data-cm-formula]','업비트 원화가 ÷ (바이낸스 USDT가 × USD/KRW) − 1, 이후 × 100');
      text('[data-cm-premium-time]',state.premiumError?'가격 또는 환율의 유효한 데이터가 없습니다.':'가격과 환율 조회 대기');
      text('[data-cm-source-times]','');chip('chipKimchi','—','계산 불가','');
    }
  }
  async function refresh(force=false){
    if(!host||document.hidden)return;
    if(ctrl)ctrl.abort();
    ctrl=new AbortController();const signal=ctrl.signal,id=++seq;
    const needsFng=force||Date.now()>=nextFng;
    let snapshot=null;
    try{snapshot=await root.CryptoSnapshot?.load();}catch{/* Fall back to public direct APIs */}
    if(signal.aborted||id!==seq)return;
    const p=loadPremium(snapshot,signal);
    const f=needsFng?loadFng(snapshot,signal,force):Promise.resolve(state.fng);
    const [prem,fng]=await Promise.allSettled([p,f]);
    if(signal.aborted||id!==seq)return;
    state.premium=prem.status==='fulfilled'?prem.value:null;state.premiumError=!state.premium;
    if(needsFng){state.fng=fng.status==='fulfilled'?fng.value:null;state.fngError=!state.fng;nextFng=state.fng?.cacheUntil||Date.now()+FNG_TTL;}
    // If a cached value crossed the freshness boundary since last poll, remove it.
    if(state.fng&&!isFresh(state.fng.observedAt,DAILY_MAX_AGE)){state.fng=null;state.fngError=true;}
    render();
    root.dispatchEvent(new CustomEvent('crypto:metrics',{detail:getState()}));
  }
  function stop(){
    if(timer!==null)clearInterval(timer);timer=null;
    if(ctrl)ctrl.abort();ctrl=null;seq++;
  }
  function start(){
    if(document.hidden||!host||timer!==null)return;
    refresh();timer=setInterval(()=>refresh(),30000);
  }
  function mount(){
    const node=document.getElementById('cryptoMetricsMount');
    if(!node||host)return;
    host=node;host.classList.add('crypto-metrics-card');
    host.innerHTML='<h3>시장 심리·BTC 김프</h3><div class="cm-grid"><section class="cm-part"><h4>공포·탐욕 지수</h4><div class="cm-reading"><strong data-cm-fng-value>—</strong><span data-cm-fng-class>조회 대기</span></div><div class="cm-chart" data-cm-chart>최근 30일 추이 조회 대기</div><p class="cm-note" data-cm-fng-time>Alternative.me</p></section><section class="cm-part"><h4>김치프리미엄 · BTC</h4><div class="cm-reading"><strong class="cm-premium" data-cm-premium-value>—</strong></div><p class="cm-basis">업비트 BTC/KRW · 바이낸스 BTC/USDT · USD/KRW</p><p data-cm-formula class="cm-formula">—</p><p class="cm-note">USDT≈USD로 가정한 근사 괴리율이며 실제 스테이블코인 환율·수수료·송금비는 미반영.</p><p class="cm-note" data-cm-premium-time>조회 대기</p><p class="cm-note" data-cm-source-times></p></section></div><div class="cm-footer"><button type="button" data-cm-retry class="mini-btn">다시 조회</button><p class="cm-note">참고용 지표이며 투자 조언이 아닙니다.</p></div>';
    host.querySelector('[data-cm-retry]').addEventListener('click',()=>refresh(true));
    document.addEventListener('visibilitychange',()=>document.hidden?stop():start());
    root.addEventListener('pagehide',stop);
    root.addEventListener('pageshow',start);
    start();
  }
  function getState(){return {fng:state.fng,premium:state.premium,fngError:state.fngError,premiumError:state.premiumError};}
  return {mount,refresh,stop,getState,normalizeFng,normalizeUpbit,normalizeBinance,normalizeFx,normalizeSnapshotQuote,normalizeExistingQuote,calculatePremium,snapshotPremium,formatKst,formatPct,isFresh,ms,normalizeHistory,labels:LABELS,cacheKey:CACHE_KEY};
});
