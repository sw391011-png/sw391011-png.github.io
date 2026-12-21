(function(){
"use strict";
/* ── 고치기 쉬운 설정: 예산·받는 사람·분위기와 낱말 매핑 ── */
const BUDGETS={
 1:{label:"1만 원 이하",min:0,max:10000},
 2:{label:"1~3만 원",min:10001,max:30000},
 3:{label:"3~5만 원",min:30001,max:50000},
 4:{label:"5~10만 원",min:50001,max:100000},
 5:{label:"10만 원 이상",min:100001,max:Infinity}
};
const PEOPLE={
 lover:{label:"연인",words:["향수","디퓨저","캔들","립밤","립스틱","틴트","립글로","쿠션","퍼퓸","니트","머플러","목도리","지갑","가방","스카프","귀걸이","목걸이","반지","주얼리","무드등","핸드크림","바디","케이크","초콜릿","와인"],malls:["oliveyoung","hwahae","musinsa","kakao","uniqlo","nike"]},
 parents:{label:"부모님",words:["홍삼","건강","영양","비타민","유산균","안마","마사지","찜질","온열","전기요","이불","담요","선물세트","한우","과일","견과","꿀","티백","녹차","홍차","주방","냄비","프라이팬","내복","장갑"],malls:["kurly","emart","costco","kakao","samsung","hanssem","nobrand"]},
 friend:{label:"친구",words:["캔들","디퓨저","핸드크림","텀블러","머그","키링","양말","립밤","간식","과자","젤리","초콜릿","쿠키","무드등","스티커","파우치","방향제","입욕"],malls:["daiso","oliveyoung","kakao","musinsa","kurly"]},
 coworker:{label:"직장 동료",words:["핸드크림","텀블러","머그","커피","원두","드립","티백","간식","쿠키","초콜릿","다이어리","노트","펜","립밤","마스크팩","방향제","파우치"],malls:["daiso","oliveyoung","kakao","kurly"]},
 kid:{label:"아이",words:["완구","장난감","인형","레고","블록","퍼즐","보드게임","색칠","스티커","문구","키즈","유아","어린이","아동","그림책","동화","피규어","캐릭터","사탕"],malls:["daiso","kakao","yes24","aladin"]},
 me:{label:"나에게",words:[],malls:[]}
};
const MOODS={
 practical:{label:"실용적인",words:["수납","주방","정리","가전","충전","보온","텀블러","청소","무선","이불","담요","장갑","양말","가습","전기","건강","케이블","파우치"]},
 pretty:{label:"예쁜",words:["캔들","무드등","향수","디퓨저","퍼퓸","립밤","틴트","섀도","쿠션","니트","머플러","액세서리","오너먼트","트리","꽃","주얼리","목걸이","귀걸이","키링"]},
 food:{label:"먹는 거",words:["초콜릿","케이크","쿠키","과자","커피","원두","티백","녹차","와인","홍삼","한우","과일","견과","젤리","사탕","빵","간식","선물세트","꿀","식품"]},
 any:{label:"상관없음",words:[]}
};
/* 선물로 어색한 생활 소모품은 뺀다 */
const SKIP=["화장지","휴지","물티슈","세제","쓰레기","봉투","건전지","생수","라면","즉석밥","기저귀","생리대","샴푸 리필","리필","티슈","고양이","강아지","사료","반려","차량용","과탄산","표백","세탁","섬유유연","락스","수세미","행주","원바디","냉장고","건조기","침대","매트리스","옷장","수납장","책장","데이베드","소파","식탁"];
const MALL_SKIP=["kia","hyundai"];

const $=id=>document.getElementById(id);
const up=new URL("../",location.href);
const {officialProduct}=window.RKShoppingQuiz||{officialProduct:()=>null};
const pick={b:null,r:null,m:null};
const groups={b:BUDGETS,r:PEOPLE,m:MOODS};
let pool=null,ranked=[],page=0;

function chips(){
 for(const [g,opts] of Object.entries(groups)){
  const box=document.querySelector(`[data-group="${g}"]`);
  for(const [k,o] of Object.entries(opts)){
   const b=document.createElement("button");b.type="button";b.textContent=o.label;b.dataset.k=k;b.setAttribute("aria-pressed","false");
   b.addEventListener("click",()=>{pick[g]=k;for(const x of box.children)x.setAttribute("aria-pressed",String(x===b));$("gGo").disabled=!(pick.b&&pick.r&&pick.m);});
   box.append(b);
  }
 }
}
function setPressed(){for(const g of Object.keys(groups))for(const x of document.querySelector(`[data-group="${g}"]`).children)x.setAttribute("aria-pressed",String(x.dataset.k===pick[g]));$("gGo").disabled=!(pick.b&&pick.r&&pick.m);}
function json(rel){return fetch(new URL(rel,up),{cache:"no-store"}).then(r=>{if(!r.ok)throw Error(rel);return r.json();});}
async function loadPool(){
 if(pool)return pool;
 const idx=await json("data/index.json");
 const keys=(idx.malls||[]).map(m=>m.key).filter(k=>typeof k==="string"&&!MALL_SKIP.includes(k)&&/^[a-z0-9]+$/.test(k));
 const [datas,slugs]=await Promise.all([Promise.all(keys.map(k=>json("data/"+k+".json").then(d=>[k,d]).catch(()=>[k,null]))),json("data/item-slugs.json").catch(()=>({}))]);
 const out=new Map();
 for(const [k,d] of datas){
  if(!d||typeof d.products!=="object"||!d.tabs)continue;
  for(const [tk,tab] of Object.entries(d.tabs)){
   for(const row of (Array.isArray(tab?.items)?tab.items:[])){
    const id=String(row.id),p=d.products[id],rank=Number(row.rank);
    if(!p||typeof p.name!=="string"||typeof p.price!=="number"||p.price<=0||!Number.isInteger(rank)||rank<1)continue;
    const key=k+":"+id,prev=out.get(key);
    if(prev&&prev.rank<=rank)continue;
    const c=p.category,ct=typeof c==="object"&&c?[c.large,c.middle,c.small].filter(Boolean).join(" "):String(c||"");
    out.set(key,{mall:k,label:d.label||k,tab:tab.label||tk,tk,id,rank,count:Number(tab.count)||Number((tab.items||[]).length)||100,name:p.name,price:p.price,image:p.image,productUrl:p.productUrl,text:(p.name+" "+ct+" "+(p.categoryText||"")),slug:slugs[key]});
   }
  }
 }
 pool=[...out.values()];return pool;
}
const hit=(t,ws)=>ws.reduce((n,w)=>n+(t.includes(w)?1:0),0);
function rank(){
 const B=BUDGETS[pick.b],P=PEOPLE[pick.r],M=MOODS[pick.m];
 const list=[];
 for(const x of pool){
  if(x.price<B.min||x.price>B.max)continue;
  if(SKIP.some(w=>x.text.includes(w)))continue;
  const ph=hit(x.text,P.words),mh=hit(x.text,M.words);
  if(P.words.length&&!ph&&(pick.r==="kid"||!P.malls.includes(x.mall)||(M.words.length&&!mh)))continue;
  if(!P.words.length&&M.words.length&&!mh)continue;
  let s=(1-Math.min(x.rank,x.count)/(x.count+1))*3; // 몰 안 순위가 높을수록
  s+=Math.min(ph,2)*3+(P.malls.includes(x.mall)?1.5:0);
  s+=M.words.length?(mh?Math.min(mh,2)*2:-2):0;
  if(x.mall==="aladin"||x.mall==="yes24")s-=pick.r==="kid"?0:1.5;
  list.push([s,x]);
 }
 list.sort((a,b)=>b[0]-a[0]);
 // 몰마다 최대 2개씩 돌아가며
 const per={},first=[],rest=[];
 for(const [,x] of list){per[x.mall]=(per[x.mall]||0)+1;(per[x.mall]<=2?first:rest).push(x);}
 return first.concat(rest);
}
function href(x){
 if(typeof x.slug==="string"&&x.slug&&!/[/\\?#]/.test(x.slug))return new URL("item/"+encodeURIComponent(x.mall+"-"+x.id+"-"+x.slug)+".html",up).href;
 return officialProduct(x.mall,x.productUrl)||new URL("malls/"+x.mall+".html",up).href;
}
function photo(raw){try{const u=new URL(raw);return u.protocol==="https:"?u.href:null;}catch{return null;}}
function card(x){
 const li=document.createElement("li");li.className="q-card";const a=document.createElement("a");a.href=href(x);
 const u=photo(x.image),v=document.createElement(u?"img":"span");
 if(u){v.src=u;v.alt="";v.loading="lazy";v.referrerPolicy="no-referrer";v.addEventListener("error",()=>{const p=document.createElement("span");p.className="q-placeholder";v.replaceWith(p);},{once:true});}else v.className="q-placeholder";
 const c=document.createElement("span"),n=document.createElement("strong"),s=document.createElement("small");
 n.textContent=x.name;s.textContent=[x.label,x.tab,x.rank+"위",new Intl.NumberFormat("ko-KR").format(x.price)+"원"].join(" · ");
 c.append(n,s);a.append(v,c);li.append(a);return li;
}
function show(){
 const list=$("gList");list.replaceChildren();
 const slice=ranked.slice(page*6,page*6+6);
 if(!slice.length&&page>0){page=0;return show();}
 for(const x of slice)list.append(card(x));
 $("gStatus").textContent=ranked.length?`조건에 맞는 랭킹 상품 ${ranked.length}개 중 ${page*6+1}~${page*6+slice.length}번째예요. 앞의 숫자는 그 몰 안 순위예요.`:"이 조건에 맞는 상품이 아직 없어요. 예산이나 분위기를 바꿔 보세요.";
 $("gMore").hidden=ranked.length<=6;
}
async function run(write){
 $("gResult").hidden=false;$("gStatus").textContent="랭킹을 불러오고 있어요…";$("gList").replaceChildren();
 const B=BUDGETS[pick.b],P=PEOPLE[pick.r],M=MOODS[pick.m];
 const mood=M.label==="상관없음"?"":M.label+" ";$("gHead").textContent=pick.r==="me"?`${B.label}, 나를 위한 ${mood}선물`:`${B.label}, ${P.label}에게 줄 ${mood}선물`;
 document.title=`${B.label} ${pick.r==="me"?"나를 위한":P.label} 선물 추천 | 랭킹킹`;
 if(write){const u=new URL(location.href);u.search="";u.hash="";for(const g of ["b","r","m"])u.searchParams.set(g,pick[g]);history.replaceState(null,"",u.href);}
 try{await loadPool();}catch{ $("gStatus").textContent="랭킹을 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.";return;}
 ranked=rank();page=0;show();$("gHead").focus();
}
function shareUrl(){return location.href.split("#")[0];}
function say(t){$("gMsg").textContent=t;}
function copy(){const url=shareUrl();
 const ok=()=>say("링크를 복사했어요. 카카오톡 대화창에 붙여 넣으세요.");
 if(navigator.clipboard&&window.isSecureContext)navigator.clipboard.writeText(url).then(ok,()=>say("주소창의 링크를 길게 눌러 복사해 주세요."));else say("주소창의 링크를 길게 눌러 복사해 주세요.");}
chips();
const q=new URLSearchParams(location.search);
for(const g of ["b","r","m"]){const v=q.get(g);if(v&&Object.hasOwn(groups[g],v))pick[g]=v;}
setPressed();
$("gGo").addEventListener("click",()=>run(true));
$("gMore").addEventListener("click",()=>{page++;show();$("gHead").focus();});
$("gCopy").addEventListener("click",copy);
$("gShare").addEventListener("click",()=>{
 if(navigator.share)navigator.share({title:document.title.replace(/\s*\|\s*랭킹킹$/,""),text:"선물 고민될 때 랭킹킹에서 골라 봤어요",url:shareUrl()}).catch(e=>{if(!e||e.name!=="AbortError")copy();});else copy();
});
if(pick.b&&pick.r&&pick.m)run(false);
})();
