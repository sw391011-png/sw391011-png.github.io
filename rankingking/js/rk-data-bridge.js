/* Ranked snapshots only; no external fetching or synthetic observations. */
(function(g){
  'use strict';
  const BASE='/rankingking/data/', root='/rankingking/';
  let index=null, compact=null, loading=null, currentProducts=[], byKey=new Map(), mallInfo=new Map(), offline=false;
  const detailCache=new Map(), historyCache=new Map(), pending=new Map();
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function today(){return new Date(Date.now()+9*3600000).toISOString().slice(0,10)}
  function day(v){return /^\d{4}-\d{2}-\d{2}/.test(String(v||''))?String(v).slice(0,10):''}
  function safeUrl(v){try{const u=new URL(String(v||''),location.href);return /^https?:$/.test(u.protocol)&&!u.username&&!u.password&&String(v||'').trim()?u.href:''}catch(_){return ''}}
  function read(k,f=null){try{const x=localStorage.getItem(k);return x===null?f:JSON.parse(x)}catch(_){return f}}
  function toast(message){let n=document.getElementById('rk-tools-toast');if(!n){n=document.createElement('div');n.id='rk-tools-toast';n.setAttribute('role','status');document.body.append(n)}n.textContent=String(message);n.hidden=false;clearTimeout(toast.timer);toast.timer=setTimeout(()=>n.hidden=true,3500)}
  function write(k,v){try{let encoded=JSON.stringify(v,null,2),size=2*(k.length+encoded.length);for(let i=0;i<localStorage.length;i++){const key=localStorage.key(i);if(key!==k)size+=2*(key.length+(localStorage.getItem(key)||'').length)}if(size>4.5*1024*1024){toast('기기 저장 공간이 부족해요. 기존 기록은 유지됩니다.');return false}localStorage.setItem(k,encoded);return true}catch(_){toast('기기 저장에 실패했어요. 기존 기록은 유지됩니다.');return false}}
  function emit(name,detail){document.dispatchEvent(new CustomEvent(name,{detail}))}
  function modal(title,html){let dialog=document.getElementById('rk-tools-dialog');if(!dialog){dialog=document.createElement('dialog');dialog.id='rk-tools-dialog';dialog.setAttribute('aria-labelledby','rk-tools-dialog-title');dialog.innerHTML='<header><h2 id="rk-tools-dialog-title"></h2><button type="button" aria-label="닫기" data-rk-dialog-close>✕</button></header><div class="rk-tools-dialog-content"></div>';dialog.addEventListener('click',e=>{if(e.target===dialog||e.target.closest('[data-rk-dialog-close]'))dialog.close()});document.body.append(dialog)}
    const previous=document.activeElement, content=dialog.querySelector('.rk-tools-dialog-content');dialog.querySelector('h2').textContent=title;content.innerHTML=html||'';if(!dialog.open){dialog.addEventListener('close',()=>{if(previous&&previous.isConnected)previous.focus()},{once:true});dialog.showModal()}return content}
  g.RKUI={escape:esc,won:n=>Number.isFinite(Number(n))&&Number(n)>0?Number(n).toLocaleString('ko-KR')+'원':'가격 정보 없음',modal,toast,read,write,emit,safeUrl,today};
  async function json(path){const r=await fetch(BASE+path,{cache:'no-cache'});if(!r.ok)throw Error('HTTP '+r.status);return {data:await r.json(),offline:r.headers.get('X-RK-Offline')==='1'}}
  function currency(m,p){return p?.currency||({amazonus:'USD',amazonjp:'JPY'}[m])||'KRW'}
  function normalized(c){const m=String(c.m), id=String(c.i), info=mallInfo.get(m)||{}, key=m+':'+id, date=day(info.updatedAt), tab=Array.isArray(c.t)&&c.t.length?c.t[0][0]:'';
    return {key,mall:m,id,name:String(c.n||''),mallName:info.label||m,price:Number(c.p)>0?Number(c.p):null,discount:Number(c.d)||0,rank:(c.t||[]).length?Math.min(...(c.t||[]).map(x=>Number(x[1])||99999)):null,category:String(c.cm||info.cat||''),brand:String(c.br||''),image:safeUrl(c.im),url:'',detailUrl:root+'#m='+encodeURIComponent(m)+(tab?'&t='+encodeURIComponent(tab):'')+'&p='+encodeURIComponent(id),date,currency:currency(m,c),stale:offline||!date||date!==today()||date!==day(compact?.updatedAt),rating:Number(c.r)||null,reviews:Number(c.rv)||0,flags:c.f||[]};}
  function rebuild(){if(!index||!compact)return;mallInfo=new Map((index.malls||[]).map(m=>[m.key,m]));currentProducts=(compact.items||[]).filter(c=>c&&c.i!=null&&c.m&&c.n&&mallInfo.has(c.m)).map(normalized);byKey=new Map(currentProducts.map(p=>[p.key,p]));}
  async function ready(){if(index&&compact)return currentProducts;if(loading)return loading;
    loading=Promise.all([json('index.json'),json('search-index.json')]).then(([a,b])=>{if(!Array.isArray(a.data?.malls)||!Array.isArray(b.data?.items))throw Error('Invalid snapshot');index=a.data;compact=b.data;offline=a.offline||b.offline||day(index.updatedAt)!==day(compact.updatedAt);rebuild();emit('rk:data-changed',{date:day(index.updatedAt),offline});return currentProducts}).catch(()=>{toast('쇼핑 도구의 랭킹 데이터를 불러오지 못했어요. 기존 랭킹은 그대로 이용할 수 있어요.');return []}).finally(()=>loading=null);return loading;}
  function getProduct(key){return byKey.get(String(key))||null}
  async function mallData(m){if(!mallInfo.has(m))return null;if(detailCache.has(m))return detailCache.get(m);if(pending.has(m))return pending.get(m);const p=json(encodeURIComponent(m)+'.json').then(x=>{detailCache.set(m,x);return x}).catch(()=>null).finally(()=>pending.delete(m));pending.set(m,p);return p}
  async function getDetails(key){await ready();let base=getProduct(key);const split=String(key).indexOf(':');if(split<1)return base;const m=String(key).slice(0,split), id=String(key).slice(split+1), data=await mallData(m), raw=data?.data?.products?.[id];if(!raw)return base;
    const date=day(data.data.meta?.updatedAt), info=mallInfo.get(m)||{}, tab=Object.entries(data.data.tabs||{}).find(([,t])=>(t.items||[]).some(x=>String(x.id)===id));
    const result={...raw,...base,key:String(key),mall:m,id,name:raw.name||base?.name||'',mallName:info.label||m,price:Number(raw.price)>0?Number(raw.price):null,discount:Number(raw.discountRate||raw.discount||base?.discount)||0,category:raw.categoryText||base?.category||'',brand:raw.brand||base?.brand||'',image:safeUrl(raw.image),url:safeUrl(raw.productUrl),detailUrl:base?.detailUrl||root+'#m='+encodeURIComponent(m)+(tab?'&t='+encodeURIComponent(tab[0]):'')+'&p='+encodeURIComponent(id),date,currency:currency(m,raw),stale:offline||data.offline||!date||date!==today()||date!==day(compact?.updatedAt),rank:base?.rank??null,raw};
    return result;
  }
  async function getHistory(m){await ready();if(!mallInfo.has(m))return null;if(!historyCache.has(m))historyCache.set(m,json('price-history/'+encodeURIComponent(m)+'.json').then(x=>({...x.data,offline:x.offline})).catch(()=>null));return historyCache.get(m)}
  g.RKData={ready,getRankingData:()=>index,getProducts:()=>currentProducts.slice(),getProduct,getMallName:m=>mallInfo.get(m)?.label||m,getDetails,getHistory,isOffline:()=>offline,today};
})(window);
