/* 홈 추천·공유카드용 읽기 전용 원자료. 기존 랭킹의 범위와 관측 날짜를 보존한다. */
(function (root) {
  'use strict';
  const SITE = 'https://sw391011-png.github.io/rankingking/';
  const DATA = '/rankingking/data/';
  const MARKET_OR_FX = new Set(['naver','aliexpress','amazonus','amazonjp','kakao','coupang','kia','hyundai']);
  const CARD_TABS = [['daiso','daily'],['oliveyoung','selling'],['musinsa','REALTIME']];
  const MALL_KEY = /^[a-z][a-z0-9_-]{0,31}$/;
  const TAB_KEY = /^[A-Za-z0-9_-]{1,80}$/;
  const DAY = /^\d{4}-\d{2}-\d{2}$/;
  const pos = v => Number.isSafeInteger(v) && v > 0;
  const str = v => typeof v === 'string' ? v : '';
  const arr = v => Array.isArray(v) ? v : [];
  const validId = v => typeof v === 'string' && v.length > 0 && v.length <= 300 && !/[\u0000-\u001f\u007f]/.test(v);
  const validDay = v => DAY.test(v || '') && Number.isFinite(Date.parse(v+'T00:00:00Z')) &&
    new Date(v+'T00:00:00Z').toISOString().slice(0,10) === v;
  function kstDay(value) {
    const t = Date.parse(value);
    return Number.isFinite(t) ? new Date(t+9*3600000).toISOString().slice(0,10) : '';
  }
  function previousDay(day) {
    return validDay(day) ? new Date(Date.parse(day+'T00:00:00Z')-86400000).toISOString().slice(0,10) : '';
  }
  function flagsOK(flags) { return !arr(flags).some(x => /품절|판매중지|sold\s*out|out\s*of\s*stock/i.test(str(x))); }
  function sameTime(a,b) { return !!a && !!b && Number.isFinite(Date.parse(a)) && Date.parse(a) === Date.parse(b); }
  function detailUrl(meta, tab, id) {
    if (!meta || !MALL_KEY.test(meta.key || '') || !TAB_KEY.test(tab || '') || !validId(id) ||
        !arr(meta.tabs).some(t => t && t.key === tab)) return '';
    const cat = /^[a-z][a-z0-9_-]*$/.test(meta.cat || '') ? 'c='+encodeURIComponent(meta.cat)+'&' : '';
    return SITE+'#'+cat+'m='+encodeURIComponent(meta.key)+'&t='+encodeURIComponent(tab)+'&p='+encodeURIComponent(id);
  }
  function baseMeta(idx,key,day) {
    if (!MALL_KEY.test(key || '')) return null;
    const meta = arr(idx.malls).find(m => m && m.key === key);
    return meta && str(meta.label) && kstDay(meta.updatedAt) === day ? meta : null;
  }
  function validProduct(p) {
    return p && validId(p.id) && str(p.name).trim() && pos(p.price) && flagsOK(p.flags) &&
      p.type !== 'vehicle' && !p.originalPrice && !p.fxRateText;
  }
  function realRow(meta,day,mall,tabKey,id) {
    if (!meta || !mall || mall.key !== meta.key || !sameTime(mall.meta && mall.meta.updatedAt,meta.updatedAt) ||
        kstDay(mall.meta.updatedAt) !== day) return null;
    const tab = mall.tabs && mall.tabs[tabKey], indexed = arr(meta.tabs).find(t => t && t.key === tabKey);
    const it = tab && indexed && arr(tab.items).find(i => i && i.id === id && pos(i.rank));
    const p = mall.products && Object.prototype.hasOwnProperty.call(mall.products,id) && mall.products[id];
    const url = detailUrl(meta,tabKey,id);
    if (!it || !validProduct(p) || p.id !== id || !url || !str(tab.label)) return null;
    return {mall:meta.key,label:meta.label,tabKey,tabLabel:tab.label,rank:it.rank,id,name:p.name,price:p.price,
      detailUrl:url,updatedAt:meta.updatedAt,category:str(p.categoryText),sourceBasis:str(tab.basis || meta.basis)};
  }
  function compactRow(meta, c) {
    if (!meta || !c || c.m !== meta.key || !validId(c.i) || !pos(c.rk) || !pos(c.p) ||
        !str(c.n).trim() || c.k === 'vehicle' || !flagsOK(c.f) || MARKET_OR_FX.has(c.m)) return null;
    const t = arr(meta.tabs).find(t => t && t.key === c.t);
    const url = detailUrl(meta,c.t,c.i);
    if (!t || !url || !str(t.label)) return null;
    return {mall:meta.key,label:meta.label,tabKey:c.t,tabLabel:t.label,rank:c.rk,id:c.i,name:c.n,price:c.p,
      detailUrl:url,updatedAt:meta.updatedAt,category:str(c.ct),sourceBasis:str(t.basis || meta.basis)};
  }
  function actualDrop(hist,id,day,previous,current) {
    if (!hist || !arr(hist.days).length || !hist.series ||
        !Object.prototype.hasOwnProperty.call(hist.series,id)) return false;
    const days = hist.days, obs = hist.series[id], n=days.length;
    return validDay(day) && n>=2 && Array.isArray(obs) && obs.length===n &&
      days[n-1]===day && days[n-2]===previousDay(day) && pos(obs[n-1]) &&
      pos(obs[n-2]) && obs[n-1]===current && obs[n-2]===previous && previous>current;
  }
  function create(fetcher, clock) {
    const inFlight = new Map();
    const now = clock || Date.now;
    function read(path) {
      const cached=inFlight.get(path);
      if (cached && now()-cached.at < 60000) return cached.promise;
      const promise=Promise.resolve().then(()=>fetcher(DATA+path,{cache:'no-cache'})).then(r=>{
        if(!r || !r.ok) throw Error('데이터를 읽을 수 없습니다');
        return r.json();
      }).catch(e=>{if(inFlight.get(path)?.promise===promise)inFlight.delete(path);throw e;});
      inFlight.set(path,{promise,at:now()});
      return promise;
    }
    async function index() {
      const idx=await read('index.json');
      const date=kstDay(idx && idx.updatedAt);
      if(!validDay(date)||!Array.isArray(idx.malls))throw Error('랭킹 집계 날짜를 확인할 수 없습니다');
      return {idx,date,updatedAt:idx.updatedAt};
    }
    async function risingFeed(ctx) {
      const feed=await read('rising.json');
      if(!feed || feed.date!==ctx.date || !sameTime(feed.updatedAt,ctx.updatedAt))
        throw Error('최신 랭킹 동기화 중입니다');
      return feed;
    }
    function dedupe(rows,limit) {
      const ids=new Set(),names=new Set(),out=[];
      for(const row of rows){
        const key=row.mall+':'+row.id, name=row.name.normalize('NFKC').replace(/\s+/g,'').toLowerCase();
        if(ids.has(key)||names.has(name))continue;
        ids.add(key);names.add(name);out.push(row);if(out.length>=limit)break;
      }
      return out;
    }
    async function getCardRows() {
      const ctx=await index();
      const rows=await Promise.allSettled(CARD_TABS.map(async ([key,tabKey])=>{
        const meta=baseMeta(ctx.idx,key,ctx.date);
        if(!meta)return null;
        const mall=await read(key+'.json');
        const it=arr(mall && mall.tabs && mall.tabs[tabKey] && mall.tabs[tabKey].items)
          .find(i=>i && i.rank===1);
        const row=it && realRow(meta,ctx.date,mall,tabKey,it.id);
        return row && row.rank===1 ? row : null;
      }));
      return {updatedAt:ctx.updatedAt,date:ctx.date,rows:rows.filter(x=>x.status==='fulfilled'&&x.value).map(x=>x.value)};
    }
    async function getPicks(mode) {
      const ctx=await index(), result={updatedAt:ctx.updatedAt,date:ctx.date,rows:[],partial:false};
      if(mode==='rise'||mode==='budget'){
        const feed=await risingFeed(ctx);
        if(mode==='rise'){
          const candidates=[];
          if(feed.hasDelta===true)for(const c of arr(feed.items)){
            if(!c || !pos(c.d) || !pos(c.prev) || !pos(c.rk) || c.prev-c.rk!==c.d)continue;
            const row=compactRow(baseMeta(ctx.idx,c.m,ctx.date),c);
            if(row)candidates.push({...row,prevRank:c.prev,delta:c.d});
          }
          result.rows=dedupe(candidates.sort((a,b)=>b.delta-a.delta||a.rank-b.rank),5);
          result.note='전일 같은 랭킹 비교 또는 각 몰 자체 표기에 기록된 순위 상승폭 기준입니다. 판매 증가량을 뜻하지 않습니다.';
        }else{
          const candidates=[];
          for(const h of arr(feed.highlights))for(const c of arr(h && h.items)){
            if(!c || c.rk!==1 || c.p>10000 || c.m!==h.m)continue;
            const row=compactRow(baseMeta(ctx.idx,c.m,ctx.date),c);
            if(row)candidates.push(row);
          }
          result.rows=dedupe(candidates.sort((a,b)=>a.price-b.price),5);
          result.note='몰별 대표 랭킹 1위 상품 중 1만원 이하 상품입니다. 가격만 비교하며 품질이나 단위당 가성비를 보장하지 않습니다.';
        }
        return result;
      }
      if(mode!=='drop')throw Error('지원하지 않는 추천 방식');
      const trends=await read('trends.json');
      if(!trends || trends.date!==ctx.date || !Array.isArray(trends.priceDown))throw Error('가격 변동 집계 동기화 중입니다');
      const candidates=new Map();
      const prior=previousDay(ctx.date);
      for(const c of trends.priceDown){
        if(!c || MARKET_OR_FX.has(c.m) || !baseMeta(ctx.idx,c.m,ctx.date) || c.prevDay!==prior ||
           !validId(c.i) || !pos(c.p) || !pos(c.prevPrice) || c.k==='vehicle' || !flagsOK(c.f))continue;
        const amount=c.prevPrice-c.p, pct=amount/c.prevPrice;
        if(amount<100||pct<.03||pct>.5)continue;
        if(!candidates.has(c.m))candidates.set(c.m,[]);
        candidates.get(c.m).push({c,amount,pct});
      }
      // 명시적으로 가격 하락 탭을 열었을 때만 확인한다. 최대 6개 몰의 원본+기록.
      const groups=[...candidates].sort((a,b)=>Math.max(...b[1].map(x=>x.pct))-Math.max(...a[1].map(x=>x.pct)));
      const checks=groups.slice(0,6);
      const got=await Promise.allSettled(checks.map(async ([key,rows])=>{
        const meta=baseMeta(ctx.idx,key,ctx.date);
        const [mall,hist]=await Promise.all([read(key+'.json'),read('price-history/'+key+'.json')]);
        if(!hist || hist.mall!==key)throw Error('가격 기록의 몰이 일치하지 않습니다');
        const out=[];
        for(const {c,amount,pct} of rows){
          const row=realRow(meta,ctx.date,mall,c.t,c.i);
          if(!row || row.price!==c.p || row.rank!==c.rk || !actualDrop(hist,c.i,ctx.date,c.prevPrice,row.price))continue;
          out.push({...row,previousPrice:c.prevPrice,previousDate:prior,dropAmount:amount,dropPercent:pct*100});
        }
        return dedupe(out.sort((a,b)=>b.dropPercent-a.dropPercent),2);
      }));
      result.partial=groups.length>checks.length||got.some(x=>x.status==='rejected');
      if(checks.length && got.every(x=>x.status==='rejected'))throw Error('가격 관측 기록을 읽지 못했습니다');
      result.rows=dedupe(got.filter(x=>x.status==='fulfilled').flatMap(x=>x.value)
        .sort((a,b)=>b.dropPercent-a.dropPercent||b.dropAmount-a.dropAmount),5);
      result.note='같은 상품이 전날과 최신 집계에 모두 기록됐고 판매가가 일치할 때만 표시합니다(3~50%, 100원 이상 인하). 마켓플레이스·원화 환산가 제외.';
      return result;
    }
    return {getCardRows,getPicks};
  }
  const api={create,actualDrop,kstDay,previousDay,detailUrl};
  if(typeof module==='object'&&module.exports)module.exports=api;
  if(root && typeof root.fetch==='function')root.RKGrowthData=Object.assign(create(root.fetch.bind(root)),api);
})(typeof window!=='undefined'?window:null);
