/* Read-only same-origin snapshot. A stored timestamp is never replaced with the fetch time. */
(function(root,factory){
  const api=factory(root);
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.CryptoSnapshot=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(root){
  'use strict';
  const MAX_FRESH=20*60000, MAX_OFFLINE=24*3600000;
  let record=null,inflight=null,lastAttempt=0;
  function stamp(x){return typeof x==='number'?x:Date.parse(x);}
  function valid(raw,now=Date.now()){
    const at=stamp(raw&&raw.updated_at);
    return raw&&typeof raw==='object'&&!Array.isArray(raw)&&Number.isFinite(at)&&at<=now+60000&&now-at<=MAX_OFFLINE&&raw.exchanges&&typeof raw.exchanges==='object'&&
      (Object.values(raw.exchanges).some(q=>q&&typeof q==='object'&&Object.values(q).some(p=>p&&typeof p.price==='number'&&Number.isFinite(p.price)&&p.price>0)) || (typeof raw.fx?.usd_krw==='number'&&raw.fx.usd_krw>0) || (Number.isInteger(raw.fear_greed?.current)&&raw.fear_greed.current>=0&&raw.fear_greed.current<=100));
  }
  function status(value,offline,now=Date.now()){
    if(!valid(value,now))return null;
    return {...value,offline:!!offline,stale:now-stamp(value.updated_at)>MAX_FRESH};
  }
  async function load({force=false}={}){
    if(inflight)return inflight;
    if(!force&&Date.now()-lastAttempt<30000)return record?status(record.data,record.offline):null;
    lastAttempt=Date.now();
    inflight=(async()=>{
      try{
        const controller=new AbortController(), timer=setTimeout(()=>controller.abort(),6500);
        let res,raw;
        try{res=await root.fetch('/data/crypto_snapshot.json?t='+Date.now(),{cache:'no-store',signal:controller.signal});if(!res.ok)throw Error('snapshot HTTP '+res.status);raw=await res.json();}
        finally{clearTimeout(timer);}
        if(!valid(raw))throw Error('invalid snapshot');
        record={data:raw,offline:res.headers.get('X-Crypto-Snapshot-Offline')==='1'||root.navigator?.onLine===false};
      }catch(e){if(record)record.offline=true;}
      return record?status(record.data,record.offline):null;
    })().finally(()=>{inflight=null});
    return inflight;
  }
  function mapFromSnapshot(s,markets,metaMap,preference='auto',{allowStale=false,now=Date.now()}={}){
    const map=new Map();if(!valid(s,now))return map;
    const primary=preference==='upbit'?'upbit':'bithumb',alt=primary==='upbit'?'bithumb':'upbit';
    const collectedAt=stamp(s.updated_at);
    if(!allowStale&&(s.offline||s.stale||now-collectedAt>MAX_FRESH))return map;
    function row(src,m){
      const sym=m.slice(4),p=s.exchanges[src]?.[sym],stats=s.sources?.[src];
      if(!p||p.currency!=='KRW'||!Number.isFinite(p.price)||p.price<=0||stats?.ok===false)return null;
      const observed=stamp(stats?.fetched_at||s.updated_at),t=stamp(p.timestamp_ms);
      if(!Number.isFinite(observed)||observed>now+60000||now-observed>MAX_OFFLINE||(!allowStale&&now-observed>MAX_FRESH))return null;
      // Last transaction can be older on illiquid coins; do not treat that as a recent trade.
      const tradeAt=Number.isFinite(t)&&t<=now+60000?t:null;
      const meta=metaMap?.get(m);
      const rate=p.change_basis==='rolling_24h'&&Number.isFinite(p.change_24h)?p.change_24h:null;
      return {market:m,symbol:sym,price:p.price,changeRate:rate,changePrice:null,high:null,low:null,open24h:null,high52:null,low52:null,
        volume24h:p.volume_unit===sym&&Number.isFinite(p.volume_24h)?p.volume_24h:null,
        value24h:p.quote_volume_unit==='KRW'&&Number.isFinite(p.quote_volume_24h)?p.quote_volume_24h:null,
        time:tradeAt,fetchedAt:observed,korean:meta?.korean||sym,english:meta?.english||sym,
        source:src,snapshot:true,snapshotAt:collectedAt,offline:!!s.offline,stale:!!s.stale||now-observed>MAX_FRESH,
        fallback:src!==primary,changeBasis:p.change_basis||null,referenceChange:Number.isFinite(p.change_pct)?p.change_pct:null};
    }
    for(const m of markets){if(!/^KRW-[A-Z0-9]{1,12}$/.test(m))continue;const q=row(primary,m)||row(alt,m);if(q)map.set(m,q);}
    return summarize(map,primary);
  }
  function summarize(map,primary='bithumb'){
    const vals=[...map.values()];
    if(!vals.length)return map;
    const sources=new Set(vals.map(v=>v.source));
    map.source=sources.has(primary)?primary:vals[0].source;
    map.fallback=vals.some(v=>v.fallback||v.source!==primary);
    map.snapshot=vals.some(v=>v.snapshot);
    map.mixed=map.snapshot&&vals.some(v=>!v.snapshot)||sources.size>1;
    map.offline=vals.some(v=>v.offline);
    map.stale=vals.some(v=>v.stale);
    const times=vals.map(v=>v.fetchedAt).filter(Number.isFinite);
    map.fetchedAt=times.length?Math.min(...times):0;
    const snaps=vals.filter(v=>v.snapshot).map(v=>v.snapshotAt).filter(Number.isFinite);
    map.snapshotAt=snaps.length?Math.min(...snaps):0;
    return map;
  }
  async function loadTickers(markets,metaMap,preference,direct,{force=false,onPartial=null}={}){
    const primary=preference==='upbit'?'upbit':'bithumb';
    const snapshot=await load({force});
    const out=mapFromSnapshot(snapshot,markets,metaMap,preference);
    if(out.size&&typeof onPartial==='function')onPartial(out);
    const missing=markets.filter(m=>!out.has(m));
    if(missing.length){
      try{
        const live=await direct(missing,metaMap);
        if(live&&live.size)live.forEach((q,m)=>{
          if(missing.includes(m)&&Number.isFinite(q.price)&&q.price>0){
            const stale=!!live.stale||!!q.stale;
            out.set(m,{...q,stale,snapshot:false});
          }
        });
      }catch(e){/* attempt last known snapshot below */}
    }
    const offline=mapFromSnapshot(snapshot,markets.filter(m=>!out.has(m)||out.get(m).stale),metaMap,preference,{allowStale:true});
    offline.forEach((q,m)=>{
      const old=out.get(m);if(!old||q.fetchedAt>old.fetchedAt){out.set(m,{...q,offline:true,stale:true})}
    });
    return summarize(out,primary);
  }
  return {load,mapFromSnapshot,loadTickers,summarize,valid,MAX_FRESH,MAX_OFFLINE};
});
