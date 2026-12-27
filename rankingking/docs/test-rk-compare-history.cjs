/* Run from repository root or rankingking: node rankingking/docs/test-rk-compare-history.cjs */
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");
const base=path.resolve(__dirname,".."), read=file=>JSON.parse(fs.readFileSync(path.join(base,file),"utf8"));
const index=read("data/index.json"), raw=read("data/search-index.json"), date=String(index.updatedAt).slice(0,10);
const malls=Object.fromEntries(index.malls.map(m=>[m.key,m]));
const items=raw.items.filter(p=>malls[p.m]).map(p=>({key:p.m+":"+p.i,id:p.i,mall:p.m,mallName:malls[p.m].label,name:p.n,brand:p.br,category:p.cm,price:p.p,discount:p.d,rank:p.t?.[0]?.[1],date:malls[p.m].updatedAt?.slice(0,10),currency:({amazonus:"USD",amazonjp:"JPY"})[p.m]||"KRW",stale:malls[p.m].updatedAt?.slice(0,10)!==date}));
const detailCache={}, storage={};
global.window=global;
global.RKUI={read:(k,d)=>storage[k]||d,write:(k,v)=>{const bytes=JSON.stringify(v,null,2).length*2;assert(bytes<=900*1024);storage[k]=v;return true;},escape:String,won:n=>n+"원",emit:()=>{}};
global.document={getElementById:()=>null,addEventListener:()=>{}};
global.RKData={ready:async()=>items,getRankingData:()=>index,getProducts:()=>items,getProduct:k=>items.find(p=>p.key===k),getHistory:async m=>read("data/price-history/"+m+".json"),getDetails:async k=>{const p=items.find(x=>x.key===k);const file=detailCache[p.mall]||=read("data/"+p.mall+".json");return {...file.products[p.id],...p}},today:()=>date};
require("../js/rk-compare.js");
require("../js/rk-history.js");
const C=RKCompare,H=RKHistory;
const f=(mall,name,extra={})=>({key:mall+":"+name,id:name,mall,mallName:mall,name,price:15000,brand:"ABC",date,currency:"KRW",...extra});
let checks=0;
function check(v){assert(v);checks++;}
check(C.normalizeName("Ａqua Serum 100 ml!")==="aquaserum100ml");
check(C.sizeFingerprint("세럼 100ml x 2")==="100ml|x2");
check(C.sizeFingerprint("세럼 0.1L")==="100ml");
check(C.jaccard("a b c","a b c d")===.75);
check(C.matchProducts([f("m1","아쿠아 스쿠알란 세럼 100ml"),f("m2","아쿠아 스쿠알란 세럼 200ml")]).length===0);
const exact=C.matchProducts([f("m1","ABC 세럼 100ml"),f("m2","ABC 세럼 100ml",{price:18900})]);
check(exact.length===1&&exact[0].strongKeys.length===2&&C.lowestInfo(exact[0].items)===15000);
const fuzzy=C.matchProducts([f("m1","아쿠아 스쿠알란 세럼 100ml"),f("m2","아쿠아 스쿠알란 세럼 100ml 저자극")]);
check(fuzzy.length===1&&fuzzy[0].strongKeys.length===0);
check(C.matchProducts([f("m1","ABC 세럼 100ml 2개"),f("m2","ABC 세럼 100ml 1개")]).length===0);
check(C.matchProducts([f("m1","ABC 세럼 100ml"),f("m2","ABC 세럼 100ml",{stale:true})])[0].strongKeys.length===0);
check(C.matchProducts([f("m1","ABC 세럼 100ml"),f("amazonus","ABC 세럼 100ml",{currency:"USD"})])[0].strongKeys.length===0);
check(C.matchProducts([f("m1","ABC 세럼 100ml 택1"),f("m2","ABC 세럼 100ml 택1")])[0].strongKeys.length===0);
const daysAgo=n=>new Date(Date.parse(date+"T00:00:00Z")-n*86400000).toISOString().slice(0,10),d1=daysAgo(7),d2=daysAgo(6),d3=daysAgo(5);
check(JSON.stringify(H.mergeSeries([{date:daysAgo(91),price:12000},{date:d1,price:18900},{date:d2,price:18900}], [{date:d2,price:18000},{date:d3,price:17900},{date:daysAgo(-1),price:1000}]))===JSON.stringify([{date:d1,price:18900},{date:d2,price:18000},{date:d3,price:17900}]));
check(JSON.stringify(H.statsOf([{price:18900},{price:18900},{price:17900}]))===JSON.stringify({min:17900,max:18900,avg:18567,current:17900,vsAvg:-3.6,vsMin:0}));
check(H.fromRaw({days:[d1,d2,d3],series:{id:[500,null,400]}},"id").length===2);
(async()=>{
  await C.init();
  check(storage.rk_compare_cache?.version===1 || !items.some(p=>!p.stale));
  const a=items.find(p=>p.mall==="yes24"&&p.name==="모순"), b=items.find(p=>p.mall==="aladin"&&p.name==="모순");
  if(a&&b&&!a.stale&&!b.stale){
    const da=await RKData.getDetails(a.key), db=await RKData.getDetails(b.key);
    if(da.specs&&db.specs){check(C.verifyPair(da,db,false));check(C.badge(a.key).includes("후보 최저"));}
  }
  await H.init();
  check(storage.rk_price_history?.version===1 || !items.some(p=>!p.stale));
  // Choose a real Daiso ID with ≥3 valid observations instead of requiring a fixed product.
  const hist=read("data/price-history/daiso.json"), p=items.find(p=>p.mall==="daiso"&&H.fromRaw(hist,p.id).filter(x=>x.date>=daysAgo(29)).length>=3);
  if(p){
    const hs=await H.getSeries(p.key,{touch:true});
    check(hs.length>=3);check(await H.has(p.key));check(H.chartSVG(hs).includes('role="img"'));
    console.log("Real history test:",p.key,hs.length,"observed days");
  }
  console.log("Price comparison/history:",checks,"checks passed;",
    storage.rk_compare_cache?.matches?.length||0,"candidate groups;",
    JSON.stringify(storage.rk_compare_cache||{} ,null,2).length*2,"comparison UTF16 bytes;",
    JSON.stringify(storage.rk_price_history||{},null,2).length*2,"history UTF16 bytes");
})().catch(error=>{console.error(error);process.exitCode=1;});
