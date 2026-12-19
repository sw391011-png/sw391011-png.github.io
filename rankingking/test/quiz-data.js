/* 질문, 보기별 점수, 결과 문구를 이 파일에서 관리합니다. 응답 한 개당 해당 유형 1점. */
(function(root,factory){const value=factory();if(typeof module==="object"&&module.exports)module.exports=value;else root.RKShoppingQuiz=value;})(globalThis,function(){
"use strict";
const D="daiso",O="oliveyoung",B="costco",K="kurly",F="musinsa",G="kakao",R="aladin",P="aliexpress";
const types={
 [D]:{name:"천 원의 행복 다이소형",emoji:"🧺",desc:"작지만 바로 쓰는 아이템에 진심이에요. 생활 꿀템 하나로 하루가 편해지면 그걸로 만족!",malls:[D],match:B,different:F},
 [O]:{name:"피부가 1순위 올리브영·화해형",emoji:"🫧",desc:"화제성보다 내 피부에 잘 맞는지가 중요해요. 리뷰 사진도 성분표도 그냥 지나치지 않아요.",malls:[O,"hwahae"],match:F,different:P},
 [B]:{name:"대용량 쟁여두기 코스트코·이마트형",emoji:"📦",desc:"자주 쓰는 건 한 번에, 떨어지기 전에! 빈 선반을 여유 있게 채워 두면 마음도 든든해요.",malls:[B,"emart","nobrand"],match:D,different:G},
 [K]:{name:"새벽배송 미식가 컬리형",emoji:"🍽️",desc:"먹어 보고 싶은 게 생기면 다음 끼니부터 계획해요. 장바구니가 오늘의 메뉴판이 되는 타입!",malls:[K],match:G,different:R},
 [F]:{name:"옷장 큐레이터 무신사·유니클로·나이키형",emoji:"👟",desc:"유행도 보지만 내 옷장과 어울리는 게 먼저예요. 한 벌 고를 때 머릿속엔 벌써 코디 세 개!",malls:[F,"uniqlo","nike"],match:O,different:D},
 [G]:{name:"선물 장인 카카오 선물하기형",emoji:"🎁",desc:"좋은 걸 보면 먼저 떠오르는 사람이 있어요. 평소 흘려들은 취향도 선물 고를 때 다시 생각나요.",malls:[G],match:K,different:B},
 [R]:{name:"책 사는 사람 알라딘·예스24형",emoji:"📚",desc:"장바구니를 열면 읽을거리부터 보여요. 다 읽기 전에도 다음 책을 찜해 두는 즐거움이 있죠.",malls:[R,"yes24"],match:P,different:K},
 [P]:{name:"최저가 사냥꾼 알리·네이버형",emoji:"🔎",desc:"결제 버튼보다 비교 탭이 먼저예요. 배송비까지 더해 보고 진짜 좋은 가격을 찾아내요.",malls:[P,"naver"],match:R,different:O}
};
const questions=[
 ["퇴근 후 딱 한 곳만 들른다면?",[["생활 꿀템을 구경해요",D],["피부에 맞는 신상을 발라봐요",O],["집에서 떨어진 생필품을 채워요",B],["오늘 저녁에 먹을 걸 골라요",K]]],
 ["장바구니에 남겨 두고 가장 자주 보는 건?",[["다음에 읽고 싶은 책",R],["할인 알림 걸어 둔 상품",P],["한 벌 더 입어 보고 싶은 옷",F],["누군가에게 어울릴 선물",G]]],
 ["5만 원을 기분 좋게 쓴다면?",[["늘 입을 옷 한 벌",F],["필요한 저가 생활용품 여러 개",D],["한 번쯤 먹어 보고 싶던 음식",K],["친구가 좋아할 선물",G]]],
 ["리뷰에서 가장 먼저 보는 건?",[["용량과 개당 가격",B],["같은 상품의 다른 판매가",P],["내 피부와 비슷한 사람의 사진",O],["책 미리보기와 독자 평",R]]],
 ["예상 밖 할인에 흔들리는 순간은?",[["쿠폰을 다 적용하니 진짜 최저가예요",P],["기본 티셔츠가 원하는 핏으로 나왔어요",F],["꼭 필요한 소품을 발견했어요",D],["늘 쓰는 제품 묶음이 저렴해졌어요",B]]],
 ["주문한 택배를 열 때 가장 설레는 건?",[["기다리던 책의 첫 장",R],["상대가 선물을 열고 보낼 답장",G],["새로 바꾼 기초 제품의 사용감",O],["저녁 식탁에 올라갈 새로운 맛",K]]],
 ["딱 한 가지 이유로 결제를 멈춘다면?",[["다른 데서 더 싸게 살 수 있어요",P],["좋아할 사람인지 확신이 안 들어요",G],["지금 없다고 딱히 불편하진 않아요",D],["내 피부엔 안 맞을 것 같아요",O]]],
 ["쇼핑을 다녀와서 가장 만족스러운 날은?",[["냉장고에 먹고 싶은 음식이 들어온 날",K],["안 입던 옷까지 활용할 코디를 찾은 날",F],["휴지나 세제가 한동안 걱정 없는 날",B],["시간 가는 줄 모르고 읽을 책을 찾은 날",R]]],
 ["쇼핑하다 친구에게 보내는 첫 메시지는?",[["이거 여기선 더 싸다!",P],["이 책, 네가 좋아할 이야기야",R],["이거 하나로 서랍 정리가 끝났어",D],["이거 맛있어 보여. 같이 먹자",K]]],
 ["쇼핑하러 나가기 전 제일 먼저 하는 건?",[["선물 받을 사람의 취향 떠올리기",G],["집에 남은 재고부터 확인하기",B],["이미 가진 옷과 어울릴지 상상하기",F],["전에 잘 맞았던 성분 확인하기",O]]]
];
const own=(o,k)=>Object.hasOwn(o,k);
function score(answers){
 if(!Array.isArray(answers)||answers.length!==questions.length||questions.some((q,i)=>!Number.isInteger(answers[i])||!q[1][answers[i]]))return null;
 const chosen=answers.map((v,i)=>questions[i][1][v][1]);
 const counts=Object.fromEntries(Object.keys(types).map(k=>[k,0]));for(const k of chosen)counts[k]++;
 const max=Math.max(...Object.values(counts));return chosen.find(k=>counts[k]===max);
}
function itemsFor(malls, sources){
 const byMall=malls.map(key=>{
  const d=sources[key];if(!d)return [];
  return Object.values(d.tabs||{}).map(tab=>(Array.isArray(tab?.items)?tab.items:[]).map(row=>{
   const id=String(row.id??"");const p=d.products&&own(d.products,id)?d.products[id]:row;
   const rank=Number(row.rank);if(!/^[a-zA-Z0-9_-]+$/.test(id)||!p||typeof p.name!=="string"||!p.name.trim()||!Number.isInteger(rank)||rank<1)return null;
   return {mall:key,label:d.label||key,tab:tab.label||"",id,rank,name:p.name,price:typeof p.price==="number"&&p.price>=0?p.price:null,image:p.image,productUrl:p.productUrl,updatedAt:d.meta?.updatedAt,updatedLabel:d.meta?.updatedLabel};
  }).filter(Boolean));
 });
 const out=[],seen=new Set();
 function add(x){if(!x||out.length>=3||seen.has(x.mall+":"+x.id))return;seen.add(x.mall+":"+x.id);out.push(x);}
 for(const m of byMall){const p=m.flat().find(x=>x.rank===1);add(p);}
 for(const m of byMall)for(const tab of m)for(const x of tab)if(x.rank===1)add(x);
 for(const m of byMall)for(const tab of m)for(const x of [...tab].sort((a,b)=>a.rank-b.rank))add(x);
 return out;
}
/* Use only verified product routes and only essential query keys, never affiliate redirects. */
const official={
 daiso:["www.daisomall.co.kr",/^\/pd\/pdr\/SCR_PDR_0001$/i,["pdNo"]],
 oliveyoung:["www.oliveyoung.co.kr",/^\/store\/goods\/getGoodsDetail\.do$/i,["goodsNo"]],
 hwahae:["www.hwahae.co.kr",/^\/goods\/\d+$/,[]],
 kurly:["www.kurly.com",/^\/goods\/\d+$/,[]],
 musinsa:["www.musinsa.com",/^\/products\/\d+$/,[]],
 uniqlo:["www.uniqlo.com",/^\/kr\/ko\/products\/[a-z0-9-]+$/i,[]],
 nike:["www.nike.com",/^\/kr\/t\/.+\/[a-z0-9-]+$/i,[]],
 costco:["www.costco.co.kr",/^\/.+\/p\/\d+$/,[]],
 emart:["emart.ssg.com",/^\/item\/itemView\.ssg$/i,["itemId","siteNo","salestrNo"]],
 nobrand:["emart.ssg.com",/^\/item\/itemView\.ssg$/i,["itemId","siteNo","salestrNo"]],
 kakao:["gift.kakao.com",/^\/product\/\d+$/,[]],
 aladin:["www.aladin.co.kr",/^\/shop\/wproduct\.aspx$/i,["ItemId"]],
 yes24:["www.yes24.com",/^\/product\/goods\/\d+$/,[]],
 aliexpress:["ko.aliexpress.com",/^\/item\/\d+\.html$/i,[]],
 naver:["smartstore.naver.com",/^\/[a-zA-Z0-9_-]+\/products\/\d+$/,[]]
};
function officialProduct(mall,raw){
 try{
  if(!own(official,mall))return null;
  const [host,path,keys]=official[mall],u=new URL(raw);
  if(u.protocol!=="https:"||u.host!==host||u.username||u.password||!path.test(u.pathname))return null;
  const q=new URLSearchParams();
  for(const k of keys){const v=u.searchParams.get(k);if(v&&/^[a-z0-9-]+$/i.test(v))q.set(k,v);}
  if(keys.length&&!q.has(keys[0]))return null;
  u.search=q.toString();u.hash="";return u.href;
 }catch{return null;}
}
return {questions,types,score,itemsFor,officialProduct};
});
