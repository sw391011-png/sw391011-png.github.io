(function(){
"use strict";
const {types,questions,score,itemsFor,officialProduct}=window.RKShoppingQuiz;
const own=(o,k)=>Object.hasOwn(o,k);
const $=id=>document.getElementById(id);
const base=new URL(document.body.dataset.quizRoot,location.href);
const up=new URL("../",base);
const query=new URLSearchParams(location.search);
if(query.has("type")&&!query.has("t")&&!document.body.dataset.result){
 const legacy=new URL("pick.html",base);legacy.searchParams.set("type",query.get("type"));location.replace(legacy);return;
}
const canonical=document.querySelector('link[rel="canonical"]');
const homeCanonical=canonical.href;
const views=["qStart","qPlay","qResult"];
let step=0,answers=[],resultLoad=0;
function switchTo(view,focus){for(const v of views)$(v).hidden=v!==view;if(focus)$(focus).focus();}
function showQuestion(){
 const [q,options]=questions[step];$("qStep").textContent=`${step+1} / ${questions.length}`;
 $("qProgress").max=questions.length;$("qProgress").value=step+1;
 $("qProgress").setAttribute("aria-valuetext",`${questions.length}문항 중 ${step+1}번째`);
 $("qQuestion").textContent=q;
 const root=$("qOptions");root.replaceChildren();
 options.forEach(([label],i)=>{
  const b=document.createElement("button");b.type="button";b.textContent=label;
  b.setAttribute("aria-pressed",String(answers[step]===i));
  b.addEventListener("click",()=>{answers[step]=i;if(step===questions.length-1){const k=score(answers);if(k)showResult(k,true);}else{step++;showQuestion();}});
  root.append(b);
 });
 switchTo("qPlay","qQuestion");
}
function json(relative){
 return fetch(new URL(relative,up),{cache:"no-store"}).then(r=>{if(!r.ok)throw Error("rankings");return r.json();});
}
function photo(raw){
 try{const u=new URL(raw);return u.protocol==="https:"&&!u.username&&!u.password?u.href:null;}catch{return null;}
}
function appendProduct(item,slugs){
 const li=document.createElement("li");li.className="q-card";
 const a=document.createElement("a");const key=item.mall+":"+item.id;
 if(own(slugs,key)&&typeof slugs[key]==="string"&&slugs[key]&&!/[/\\?#]/.test(slugs[key])){
  a.href=new URL("item/"+encodeURIComponent(item.mall+"-"+item.id+"-"+slugs[key])+".html",up).href;
 }else {
  const exact=officialProduct(item.mall,item.productUrl);a.href=exact||new URL("malls/"+item.mall+".html",up).href;
  if(!exact)a.setAttribute("aria-label",item.name+" · "+item.label+" 전체 랭킹 보기");
 }
 const u=photo(item.image);const visual=document.createElement(u?"img":"span");
 if(u){visual.src=u;visual.alt="";visual.loading="lazy";visual.referrerPolicy="no-referrer";visual.addEventListener("error",()=>{const p=document.createElement("span");p.className="q-placeholder";p.setAttribute("aria-hidden","true");visual.replaceWith(p);},{once:true});}
 else{visual.className="q-placeholder";visual.setAttribute("aria-hidden","true");}
 const copy=document.createElement("span"), name=document.createElement("strong"), label=document.createElement("small"), update=document.createElement("small");name.textContent=item.name;
 const price=item.price===null?"가격 정보 없음":new Intl.NumberFormat("ko-KR").format(item.price)+"원";
 label.textContent=[item.label,item.tab,item.rank+"위",price].filter(Boolean).join(" · ");
 update.textContent=item.updatedLabel?"수집 "+item.updatedLabel:"";copy.append(name,label,update);
 a.append(visual,copy);li.append(a);$("qProducts").append(li);
}
async function loadProducts(type){
 const id=++resultLoad, status=$("qProductsStatus"), list=$("qProducts");
 list.replaceChildren();status.textContent="최신 상품을 불러오고 있어요…";
 const [malls,slugs]=await Promise.all([Promise.all(type.malls.map(k=>json("data/"+k+".json").then(d=>[k,d]).catch(()=>[k,null]))),json("data/item-slugs.json").catch(()=>({}))]);
 if(id!==resultLoad)return;
 const pool=itemsFor(type.malls,Object.fromEntries(malls));
 if(!pool.length){status.textContent="랭킹을 불러오지 못했어요. 아래 몰 랭킹에서 확인해 주세요.";return;}
 const today=new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Seoul"}).format(new Date());
 const live=pool.every(x=>x.updatedAt?.slice(0,10)===today);
 const first=pool.every(x=>x.rank===1);
 $("qProductTitle").textContent=live?(first?"오늘의 1위 상품":"오늘의 인기 상품"):(first?"최신 수집 1위 상품":"최신 수집 인기 상품");
 status.textContent=first?"몰·카테고리별 1위 상품을 모았어요.":"1위 상품을 먼저 보여드리고, 부족하면 같은 유형의 상위 상품을 더 보여드려요.";
 if(pool.length<3)status.textContent+=" 확인된 상품만 표시했어요.";
 for(const p of pool)appendProduct(p,slugs);
}
function showResult(key,writeUrl){
 if(!own(types,key))return;
 const t=types[key];
 $("qType").textContent=t.emoji+" "+t.name;$("qDesc").textContent=t.desc;
 $("qMatch").textContent=types[t.match].name;$("qDifferent").textContent=types[t.different].name;
 $("qMall").href=new URL("malls/"+t.malls[0]+".html",up);
 const shared=new URL("results/"+key+"/",base);shared.searchParams.set("t",key);
 // Static HTML on this URL makes the type title visible to link-preview crawlers.
 canonical.href=shared.href;document.title="나는 '"+t.name+"' 쇼핑러 | 랭킹킹";
 if(writeUrl){const u=new URL(base);u.searchParams.set("t",key);history.replaceState(null,"",u.href);}
 switchTo("qResult","qType");loadProducts(t);
 // The gift picker has its own release; don't show a dead CTA before it goes live.
 const gift=$("qGift");fetch(gift.href,{method:"HEAD"}).then(r=>{if(r.ok&&r.headers.get("content-type")?.includes("text/html"))gift.hidden=false;}).catch(()=>{});
}
$("qBegin").addEventListener("click",()=>{step=0;answers=[];canonical.href=homeCanonical;showQuestion();});
$("qBack").addEventListener("click",()=>{if(step>0){step--;showQuestion();}else switchTo("qStart","qBegin");});
const direct=query.get("t")||document.body.dataset.result;
if(direct&&own(types,direct))showResult(direct,false);else switchTo("qStart");
})();
