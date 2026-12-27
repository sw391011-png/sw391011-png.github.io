/* 랭킹킹 — 가격 비교. 이름 유사도는 검색 후보일 뿐, 동일 옵션의 증거가 아니다. */
(function () {
  "use strict";
  const KEY = "rk_compare_cache";
  const MAX_CACHE_BYTES = 300 * 1024;
  const THRESHOLD = 0.75;
  const FOREIGN = new Set(["amazonus", "amazonjp"]);
  const BOOKS = new Set(["yes24", "aladin"]);
  const UNCERTAIN = /(?:\d\s*\+\s*\d|택\s*\d|택일|옵션|선택|골라|증정|사은품|랜덤|색상별|사이즈별|\d+\s*종|기획|묶음|세트|\d+\s*[~–-]\s*\d+|리퍼|중고|렌탈|구독|대여|예약|배송비별도)/i;
  const PROMOTIONS = new Set(["공식", "정품", "특가", "인기", "추천", "신상품", "베스트", "할인", "무료배송", "sale", "best", "official"]);
  const allGroups = new Map();
  let groups = [], buildSignature = "", query = "", sectionLimit = 12;
  const ui = () => window.RKUI;
  const catalog = () => window.RKData;
  const text = value => String(value == null ? "" : value).normalize("NFKC").toLowerCase();
  const normalizeName = name => text(name).replace(/[^\p{L}\p{N}]+/gu, "");
  const tokens = name => new Set((text(name).match(/[\p{L}\p{N}]+/gu) || []).filter(t => !PROMOTIONS.has(t)));
  function sizeFingerprint(name) {
    const matches = [];
    const s = text(name).replace(/(\d),(?=\d{3}\b)/g, "$1");
    const units = { l:["ml",1000], ml:["ml",1], kg:["g",1000], g:["g",1], mg:["g",0.001], cm:["mm",10], mm:["mm",1], m:["mm",1000], 개입:["개",1], 매입:["매",1], 입:["개",1] };
    const re = /(\d+(?:\.\d+)?)\s*(ml|mg|kg|cm|mm|l|g|m|개입|매입|피스|인치|개|매|입|병|정|팩|포|봉|장|롤|호|p)(?![a-z])/giu;
    for (const m of s.matchAll(re)) {
      const [unit, factor] = units[m[2]] || [m[2],1];
      matches.push(String(Number((Number(m[1]) * factor).toFixed(6))) + unit);
    }
    // 2L×6와 2L는 같은 구성이 아니다. 곱셈 수량과 숫자 옵션도 보존한다.
    for (const m of s.matchAll(/(?:\d(?:\s*[a-z]+)?\s*)[×x*]\s*(\d+(?:\.\d+)?)/gi)) matches.push("x" + m[1]);
    return matches.sort().join("|");
  }
  function numericFingerprint(name) {
    return (text(name).match(/\d+(?:\.\d+)?/g) || []).join("|");
  }
  function isAmbiguous(name) { return UNCERTAIN.test(text(name)); }
  function modelCodes(name) { return (text(name).match(/\b[a-z]{2,5}\d{3,6}(?:-\d{2,4})?\b/g) || []).sort().join("|"); }
  function jaccard(a,b) {
    const aa = a instanceof Set ? a : tokens(a), bb = b instanceof Set ? b : tokens(b);
    if (!aa.size || !bb.size) return 0;
    let common = 0;
    for (const w of aa) if (bb.has(w)) common++;
    return common / (aa.size + bb.size - common);
  }
  function day(date) {
    const s = String(date || "");
    return /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0,10) : "";
  }
  function domestic(item) {
    return !FOREIGN.has(item.mall) && (!item.currency || /^(krw|₩|원)$/i.test(item.currency)) && !item.foreignPrice && !item.fxRate;
  }
  function valid(item) {
    return item && item.key && item.mall && Number.isFinite(Number(item.price)) && Number(item.price) > 0 && normalizeName(item.name).length > 1;
  }
  function fingerprint(p) {
    return { item: p, norm: normalizeName(p.name), words: tokens(p.name), brand: normalizeName(p.brand), size: sizeFingerprint(p.name), numbers: numericFingerprint(p.name), model:modelCodes(p.name) };
  }
  function candidate(a,b) {
    if (a.item.mall === b.item.mall) return null;
    const exact = a.norm === b.norm;
    // 다른 브랜드·명시된 수량이나 모델이 다르면 유사도에 관계없이 비교 대상 제외.
    if (a.brand && b.brand && a.brand !== b.brand) return null;
    if (a.size && b.size && a.size !== b.size) return null;
    if (a.model && b.model && a.model !== b.model) return null;
    if (!exact && a.numbers !== b.numbers) return null;
    const similarity = exact ? 1 : jaccard(a.words,b.words);
    if (similarity < THRESHOLD || (!exact && (a.words.size < 2 || b.words.size < 2 || !a.brand || a.brand !== b.brand))) return null;
    // 이름/브랜드/가격 수집일·옵션 정보가 같은 경우에도 '확정 동일 상품' 표현은 쓰지 않는다.
    const strong = exact && !!a.brand && a.brand === b.brand && (
      (!!a.size && a.size === b.size) || (!!a.model && a.model === b.model)
    ) && !isAmbiguous(a.item.name) && !isAmbiguous(b.item.name) && domestic(a.item) && domestic(b.item)
      && !a.item.stale && !b.item.stale && !!day(a.item.date) && day(a.item.date) === day(b.item.date);
    return { score:similarity, strong, exact };
  }
  function matchProducts(products) {
    allGroups.clear();
    const rows = products.filter(valid).map(fingerprint);
    const byNorm = new Map(), byWord = new Map();
    for (let i=0;i<rows.length;i++) {
      const p=rows[i];
      if (!byNorm.has(p.norm)) byNorm.set(p.norm,[]);
      byNorm.get(p.norm).push(i);
      // 너무 흔한 단어를 공유하는 수천 개 후보의 비교를 막는다.
      for (const t of p.words) {
        if (!byWord.has(t)) byWord.set(t,[]);
        byWord.get(t).push(i);
      }
    }
    const result = [];
    const signatures = new Set();
    for(let i=0;i<rows.length;i++){
      const base=rows[i], ids=new Set(byNorm.get(base.norm));
      for(const t of base.words){
        const bucket=byWord.get(t)||[];
        if(bucket.length<=160) for(const j of bucket) ids.add(j);
      }
      const candidates=[];
      for(const j of ids){
        if(j===i) continue;
        const c=candidate(base,rows[j]);
        if(c) candidates.push({p:rows[j].item,...c});
      }
      if(!candidates.length) continue;
      const entries=[base.item,...candidates.map(c=>c.p)];
      // Anchored matches only, no transitive union of A~B~C.
      const signature=entries.map(p=>p.key).sort().join("\u0000");
      const strong=[base.item,...candidates.filter(c=>c.strong).map(c=>c.p)];
      const safe=strong.length>1;
      const group={normalized_name:base.norm, name:base.item.name, anchor:base.item.key,
        exact: candidates.every(c=>c.exact), strongKeys:safe?strong.map(p=>p.key):[],
        items:entries, candidates};
      allGroups.set(base.item.key,group);
      if(!signatures.has(signature)){
        signatures.add(signature);
        result.push(group);
      }
    }
    return result.sort((a,b)=>Number(b.strongKeys.length>1)-Number(a.strongKeys.length>1)
      || b.items.length-a.items.length || a.name.localeCompare(b.name,"ko"));
  }
  function compactGroup(g){
    return {normalized_name:g.normalized_name,anchor:g.anchor,confidence:g.strongKeys.length>1?"조건 일치 후보":"이름 유사 후보",
      items:g.items.slice(0,20).map(p=>({key:p.key,mall:p.mall,mallName:p.mallName,name:p.name,price:p.price,discount:p.discount||0,url:p.url||"",rank:p.rank||null}))};
  }
  function saveCache(signature) {
    const U=ui();
    const state={version:1,updated_at:Date.now(),signature,matches:[]};
    let size=JSON.stringify(state,null,2).length*2;
    for(const g of groups){
      const v=compactGroup(g), cost=JSON.stringify(v,null,2).length*2+20+v.items.length*40;
      if(size+cost>MAX_CACHE_BYTES) break;
      state.matches.push(v);size+=cost;
    }
    U.write(KEY,state);
  }
  function refresh() {
    const items = catalog().getProducts() || [];
    if(!items.length) return false;
    const signature=String(catalog().getRankingData()?.updatedAt || "")+":"+items.length+":"+items.reduce((a,p)=>a+Number(p.price||0),0)+":"+items.filter(p=>p.stale).length;
    if(signature===buildSignature) return false;
    buildSignature=signature;
    allGroups.clear();
    groups=matchProducts(items);
    return true;
  }
  const sorted = items => [...items].sort((a,b)=>Number(a.price)-Number(b.price)||a.mall.localeCompare(b.mall));
  function lowestInfo(items) {
    const prices = items.map(p=>Number(p.price)).filter(p=>Number.isFinite(p)&&p>0);
    if(!prices.length) return null;
    return Math.min(...prices);
  }
  function badge(key) {
    const g=allGroups.get(String(key));
    if(!g || g.strongKeys.length<2) return "";
    const eligible=g.items.filter(p=>g.strongKeys.includes(p.key)), low=lowestInfo(eligible);
    if(!low) return "";
    const names=[...new Set(eligible.filter(p=>Number(p.price)===low).map(p=>p.mallName||p.mall))];
    return '<span class="rkcmp-mini" title="수집 조건 일치 후보의 표시가, 실제 결제액 아님">후보 최저 '+ui().escape(names.join("·"))+'</span>';
  }
  function getSpec(item,label){
    const specs=item?.specs || item?.raw?.specs || item?.product?.specs || [];
    const entry=Array.isArray(specs)?specs.find(s=>s.label===label):null;
    return entry ? String(entry.value||"") : "";
  }
  function author(s){
    return normalizeName(String(s||"").replace(/\(\s*지은이\s*\)|\(\s*저자\s*\)|\s+저\s*$|\s+지음\s*$/g,""));
  }
  function publishMonth(s){
    const m=String(s||"").match(/(\d{4})\s*년\s*(\d{1,2})\s*월/);
    return m?m[1]+"-"+m[2].padStart(2,"0"):"";
  }
  function verifyPair(a,b,baseStrong) {
    if(a.stale||b.stale||!domestic(a)||!domestic(b)||!day(a.date)|| day(a.date)!==day(b.date)
       || isAmbiguous(a.name)||isAmbiguous(b.name)) return false;
    if(BOOKS.has(a.mall)&&BOOKS.has(b.mall)){
      const ap=normalizeName(getSpec(a,"출판사")||a.brand), bp=normalizeName(getSpec(b,"출판사")||b.brand);
      const aa=author(getSpec(a,"저자")), ba=author(getSpec(b,"저자"));
      const am=publishMonth(getSpec(a,"출간")), bm=publishMonth(getSpec(b,"출간"));
      return normalizeName(a.name)===normalizeName(b.name)&&!!ap&&ap===bp&&!!aa&&aa===ba&&!!am&&am===bm;
    }
    return !!baseStrong && candidate(fingerprint(a),fingerprint(b))?.strong===true;
  }
  async function detail(item) {
    try {const d=await catalog().getDetails(item.key);return d?{...item,...d,url:d.url||d.productUrl||item.url}:item;}
    catch(_){return item;}
  }
  function rowsHTML(items,keys,base) {
    const U=ui(), e=U.escape;
    const strong=items.filter(p=>keys.includes(p.key)), low=keys.length>1?lowestInfo(strong):null;
    return sorted(items).map(p=>{
      const comparable=low!==null&&keys.includes(p.key), diff=comparable?Number(p.price)-low:null;
      const safe=U.safeUrl(p.url);
      const official=safe?'<a href="'+e(safe)+'" target="_blank" rel="noopener noreferrer">공식몰 확인 ↗</a>':"링크 없음";
      const reason=diff===0?'<b class="rkcmp-low-badge">후보 최저 표시가</b>':diff!==null?'<span>최저 후보 대비 +'+e(U.won(diff))+' ('+Math.round(diff/low*100)+'% 높음)</span>':"옵션·수집 조건 확인 필요";
      return '<tr class="'+(diff===0?"rkcmp-low":"")+'"><th scope="row">'+e(p.mallName||p.mall)+(p.key===base?' <small>현재 상품</small>':'')+'</th><td>'+e(p.name)+'</td><td class="rkcmp-price">'+e(U.won(p.price))+'<small>'+e(day(p.date)||"수집일 미상")+'</small></td><td>'+((Number(p.discount)>0)?e(p.discount)+"%":"—")+'</td><td>'+reason+'</td><td>'+official+'</td></tr>';
    }).join("");
  }
  async function open(key) {
    await catalog().ready();
    refresh();
    const U=ui(), e=U.escape, product=catalog().getProduct(String(key));
    if(!product){U.toast("상품 정보가 없습니다.");return;}
    const g=allGroups.get(String(key));
    U.emit("rk:compare-open",{key:String(key),mall:product.mall});
    U.emit("rk:analytics",{event:"compare_open",mall:product.mall});
    const modal=U.modal("다른 몰 가격 보기","<div class=\"rkcmp-modal\"><p>공식 상품 정보를 확인 중입니다…</p></div>");
    const target=modal?.querySelector?.(".rkcmp-modal")||modal;
    if(!target)return;
    if(!g){target.innerHTML="<h3>"+e(product.name)+"</h3><p>같은 이름 또는 75% 이상 유사한 상품을 다른 몰에서 찾지 못했어요. 수집 범위 내 결과이며 단독 판매를 뜻하지 않습니다.</p>";return;}
    const selected=[product,...g.items.filter(p=>p.key!==product.key).slice(0,29)];
    const items=await Promise.all(selected.map(detail));
    const base=items[0];
    const keys=[base.key,...items.slice(1).filter(p=>verifyPair(base,p,g.strongKeys.includes(p.key))).map(p=>p.key)];
    if(!target.isConnected)return;
    const photo=U.safeUrl(base.image);
    target.innerHTML='<div class="rkcmp-product">'+(photo?'<img src="'+e(photo)+'" alt="" referrerpolicy="no-referrer" loading="lazy">':"")+
      '<div><h3>'+e(base.name)+'</h3><p>'+e(base.mallName||base.mall)+'</p></div></div>'+
      '<p class="rkcmp-caption">상품명·브랜드·용량·수집일이 일치하는 후보만 가격 차이를 표시합니다. 이름 유사도만 높은 경우에는 별도 확인이 필요합니다. 배송비·쿠폰·옵션·재고에 따라 실제 결제액이 다를 수 있어요.</p>'+
      (keys.length>1?'<p class="rkcmp-summary">조건 일치 후보 '+keys.length+'건 · 최저 표시가 '+e(U.won(lowestInfo(items.filter(p=>keys.includes(p.key)))))+'</p>':'<p class="rkcmp-caption">동일 조건을 확인할 수 없어 최저가·가격 차이를 계산하지 않았어요.</p>')+
      '<div class="rkcmp-scroll" tabindex="0" aria-label="몰별 가격 표"><table><thead><tr><th>몰</th><th>상품명</th><th>수집가</th><th>할인율</th><th>비교</th><th>공식몰</th></tr></thead><tbody>'+rowsHTML(items,keys,base.key)+'</tbody></table></div>';
  }
  function render() {
    const container=document.getElementById("compare-section");
    if(!container)return;
    if(!catalog().getProducts().length){container.innerHTML='<div class="rkcmp-page"><h2>🔍 몰별 가격 비교</h2><p>랭킹 자료를 불러오지 못했어요. 다시 연결하면 확인할 수 있습니다.</p></div>';return;}
    const U=ui(), e=U.escape;
    const q=normalizeName(query);
    const filtered=groups.filter(g=>!q||g.items.some(p=>normalizeName(p.name).includes(q)||normalizeName(p.mallName).includes(q)));
    const list=filtered.slice(0,sectionLimit);
    container.innerHTML='<div class="rkcmp-page"><h2>🔍 몰별 가격 비교</h2><p class="rkcmp-caption">현재 수집된 상품명으로 다른 몰의 후보를 찾습니다. 이름 유사도 75% 이상은 동일 상품 확정이 아니며, 옵션·배송비·쿠폰·재고는 공식몰에서 확인하세요.</p>'+
      '<label>상품명·몰 검색 <input type="search" class="rkcmp-search" placeholder="상품명 또는 몰 이름" value="'+e(query)+'"></label>'+
      '<p class="rkcmp-info">'+filtered.length+'개 비교 후보 그룹</p><div class="rkcmp-results">'+
      (list.length?list.map(g=>'<button type="button" class="rkcmp-result" data-rkcmp="'+e(g.anchor)+'"><strong>'+e(g.name)+'</strong><span>'+new Set(g.items.map(p=>p.mall)).size+'개 몰 · '+e(g.strongKeys.length>1?"조건 일치 후보":"이름 유사 후보")+'</span>'+badge(g.anchor)+'</button>').join(""):"<p>비교 후보가 없습니다. 다른 검색어로 찾아보세요.</p>")+
      '</div>'+(filtered.length>list.length?'<button type="button" class="rkcmp-more">더 보기 ('+(filtered.length-list.length)+')</button>':"")+'</div>';
    const input=container.querySelector(".rkcmp-search");
    input.addEventListener("input",()=>{const pos=input.selectionStart;query=input.value;sectionLimit=12;render();const next=container.querySelector(".rkcmp-search");next.focus();try{next.setSelectionRange(pos,pos);}catch(_){}});
    container.querySelectorAll("[data-rkcmp]").forEach(b=>b.addEventListener("click",()=>open(b.dataset.rkcmp)));
    container.querySelector(".rkcmp-more")?.addEventListener("click",()=>{sectionLimit+=12;render();});
  }
  async function enrichBookCandidates(){
    const candidates=[...allGroups.values()].filter(g=>BOOKS.has(g.items[0]?.mall)&&g.items.some(p=>BOOKS.has(p.mall)&&p.mall!==g.items[0].mall&&!p.stale));
    // Only the two book mall files are loaded. Exact title alone never proves edition identity.
    const details=new Map();
    await Promise.all([...new Map(candidates.flatMap(g=>g.items.filter(p=>BOOKS.has(p.mall)).map(p=>[p.key,p]))).values()].map(async p=>details.set(p.key,await detail(p))));
    for(const g of candidates){
      const base=details.get(g.anchor);
      if(!base)continue;
      const keys=[base.key,...g.items.filter(p=>p.key!==base.key&&details.has(p.key)&&verifyPair(base,details.get(p.key),false)).map(p=>p.key)];
      if(keys.length>1)g.strongKeys=keys;
      g.items=g.items.map(p=>details.get(p.key)||p);
    }
    groups.sort((a,b)=>Number(b.strongKeys.length>1)-Number(a.strongKeys.length>1)||b.items.length-a.items.length||a.name.localeCompare(b.name,"ko"));
  }
  async function init() {
    try{
      await catalog().ready();
      if(refresh()){
        render();
        await enrichBookCandidates();
        if(catalog().getProducts().some(p=>!p.stale))saveCache(buildSignature);
      }
      render();
      UReady();
    }catch(_){const c=document.getElementById("compare-section");if(c)c.textContent="가격 비교 자료를 불러오지 못했어요. 다시 연결하면 확인할 수 있습니다.";}
  }
  function UReady(){ui().emit("rk:compare-ready",{count:groups.length});ui().emit("rk:compare-changed",{count:groups.length});}
  window.RKCompare={init,open,badge,render,normalizeName,matchProducts,jaccard,sizeFingerprint,isAmbiguous,verifyPair,lowestInfo,KEY};
})();
