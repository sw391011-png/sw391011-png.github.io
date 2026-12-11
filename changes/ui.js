(function(){
'use strict';
const $=id=>document.getElementById(id);
const key=document.body.dataset.change;
const ed=globalThis.WhatChangedEditorial?.[key];
const c=document.querySelector('[data-change]');
const amt=n=>new Intl.NumberFormat('ko-KR').format(n)+'원';
const rule={verified:true,effective:'2026-11-10',enrolledFrom:'2026-11-10',plans:['standard'],channels:['direct']};
const opt=(id,label,monthly)=>({id,label,monthly,verified:true,featureKey:'standard'});
function put(id,text){const el=$(id);if(el)el.textContent=text;}
function calculate(){
  const f=$('profile');
  const x=f?Object.fromEntries(new FormData(f)):{};
  let applicability='',bill='',highlight='';
  const kind=ed?.category;
  if(kind==='disney'){
    if(x.channel!=='direct'||!x.enrolled||!x.member){applicability='확인 필요: 직접 결제 여부, 가입 또는 변경일, 현재 상태를 모두 선택하세요. 제휴 결제는 결제처에서 확인하세요.';}
    else if(x.member==='legacy'&&x.enrolled<'2026-11-10'){
      applicability='기존 조건 유지: 공지 기준, 변경 없이 유지한 직접 구독은 기존 요금이 당분간 유지돼요.';
      bill='현재 결제액과 다음 결제일은 계정에서 확인하세요. 기존 요금의 유지 종료일은 확정할 수 없어요.';
    }else if(x.member!=='legacy'&&globalThis.WhatChanged?.applicability(rule,{enrolled:x.enrolled,plan:'standard',channel:x.channel})?.status==='applies'){
      applicability='변경 적용: 공지 기준, 기준일 이후 신규·재가입·멤버십 변경의 직접 결제는 새 요금 대상이에요.';
      if(x.term==='monthly'||x.term==='annual'){
        const nominal=x.term==='annual'?115000:11500;
        if(x.next&&x.next>=x.enrolled&&x.next>=today()&&x.promo==='no') bill='입력한 다음 청구일 '+x.next+' · 예상 '+amt(nominal)+' (공식 정가 기준). 최초 변경 결제일은 계정의 첫 결제 내역을 확인하세요.';
        else bill='공식 정가: '+amt(nominal)+' ('+(x.term==='annual'?'연간':'월간')+'). 다음 청구액은 계정 표시 청구일과 할인 여부 확인이 필요해요.';
      }else bill='월간 또는 연간을 고르면 공식 정가를 비교할 수 있어요.';
    }else applicability='확인 필요: 선택한 가입 상태와 날짜가 공지의 적용 조건에 명확히 맞지 않아요.';
    highlight='광고형과 스탠다드는 제공 조건이 달라 같은 등급으로 비교하지 않아요.';
  }else if(kind==='netflix'){
    applicability=x.channel==='direct'?'확인 필요: 넷플릭스가 보낸 계정별 가격 변경 이메일로 적용 여부를 확인하세요.':'확인 필요: 제휴 결제는 해당 결제처의 안내가 필요해요.';
    const confirmed=Number(x.noticeAmount);
    if(x.channel==='direct'&&x.first&&x.noticeAmount.trim()&&Number.isSafeInteger(confirmed)&&confirmed>=0&&confirmed<=10000000){
      bill='입력한 공지 기준 첫 적용 결제일 '+x.first+' · '+amt(confirmed)+'. 사이트가 계정의 안내를 확인한 값은 아니에요.';
      if(x.next&&x.next===x.first)bill+=' 다음 결제일과 같아요.';
      else if(x.next)bill+=' 입력한 다음 결제일 '+x.next+'의 금액은 별도로 확인하세요.';
    }else bill='변경 안내 이메일에 명시된 첫 적용 청구일·금액을 넣으면 그대로 정리해 드려요.';
  }else if(kind==='student'){
    if(x.member==='legacy')applicability='기존 조건 유지: 공지 기준, 기존 스튜던트 회원의 잔여 혜택이 유지돼요.';
    else if(x.member==='new'&&x.enrolled&&x.enrolled>='2026-12-16')applicability='변경 적용: 신규 가입이나 일반 멤버십에서의 전환이 종료된 시점이에요.';
    else applicability='확인 필요: 신규·전환이면 신청 예정일을 넣고, 가입 자격은 공식 안내를 확인하세요.';
    bill='이 공지는 신규·전환 종료에 관한 내용으로, 다음 청구액은 예측하지 않아요.';
  }else if(kind==='naver'){
    applicability='공식 이용 가격 안내의 기본 월간·연간 요금을 아래에서 비교할 수 있어요.';
    bill='실제 다음 청구액은 현재 이용권, 무료 기간, 콘텐츠 업그레이드에 따라 달라질 수 있으니 내 멤버십에서 확인하세요.';
  }else if(kind==='payment'){
    if(x.pay==='cjpay'){
      if(!x.next){applicability='CJ PAY 정기결제 이용자: 다음 결제 예정일을 넣으면 시점별로 확인해 드려요.';}
      else if(x.next<='2027-06-09'){applicability='지금은 그대로: 다음 결제일('+x.next+')은 CJ PAY로 결제되지만, 정기결제 도래일 2027-06-09까지만 가능해요.';}
      else {applicability='적용: 다음 결제일('+x.next+')부터는 CJ PAY를 쓸 수 없어요. 그 전에 결제수단을 바꿔야 해요.';}
      bill='2027-01-11 12:00부터 신규 결제에 CJ PAY를 쓸 수 없고, 2027-06-10부터는 CJ PAY 자체가 종료돼요. 변경 경로: TVING 로그인 > MY > 이용권 관리 > 결제수단 변경.';
    }else if(x.pay==='other'){
      applicability='영향 없음: CJ PAY를 쓰지 않으면 이 공지로 결제 조건이 바뀌지 않아요.';
      bill='이용권 가격과 다음 결제일은 이 공지와 별개로 그대로예요.';
    }else if(x.pay==='none'){
      applicability='해당 없음: 지금 이용 중이 아니면 바꿀 결제수단이 없어요.';
      bill='나중에 결제할 때는 공지 시행일 이후 CJ PAY 대신 다른 결제수단을 고르면 돼요.';
    }else{
      applicability='확인 필요: 현재 결제 방식을 선택해 주세요.';
      bill='결제 방식에 따라 바뀌는 내용이 달라요.';
    }
    highlight='요금·혜택이 아니라 결제수단 종료 공지예요. 공지에는 자동 전환 안내가 없어 직접 변경해야 해요.';
  }else if(kind==='tving'){
    applicability='요금 인상 확정 아님: 기존 요금제 유지 의무의 종료와 실제 요금 인상은 별개예요.';
    bill='현재 공지 자료로는 첫 인상 청구일이나 인상 금액을 확정할 수 없어요.';
  }else{applicability='확인 필요: 이 변경은 가입 조건이나 개인별 첫 청구일을 공식 자료에서 확인할 수 없어요.';bill='가격이 없는 변경을 0원으로 계산하지 않아요.';}
  put('my-result',applicability); put('my-bill',bill); put('my-benefit',highlight);
}
function today(){return new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());}
function compare(){
  const list=$('comparison');if(!list)return;
  if(ed?.bundle){
    const li=document.createElement('li');
    li.textContent='광고형 기본 구성의 공개 표기 요금만 비교: 두 개별 이용권 12개월 '+amt(132000)+' · 더블 광고형 12개월 '+amt(84000)+'. 상품별 기기·콘텐츠·한시 혜택이 동일하다는 뜻은 아니에요. 같은 조건 절약액으로 표시하지 않습니다.';
    const a=document.createElement('a');a.href=ed.bundle;a.textContent='스마트초이스 요금·시청 조건 확인';li.append(document.createElement('br'),a);list.append(li);return;
  }
  if(ed?.category==='payment'){list.textContent='결제수단 변경은 요금 비교 대상이 아니에요. 결제수단을 바꿔도 이 공지 범위에서 이용권 가격과 혜택은 그대로예요.';return;}
  if(!ed?.compare){list.textContent='확인 필요: 동일 혜택을 제공하는 대안의 공식 가격과 조건을 확인한 뒤에만 계산합니다.';return;}
  const disney=ed.compare==='disney', name=disney?'스탠다드':'기본 멤버십';
  const monthly=disney?11500:4900, annual=disney?115000:46800;
  const r=globalThis.WhatChanged?.compare([opt('month',name+' 월간 × 12',monthly),{id:'year',label:name+' 연간 1회',verified:true,featureKey:'standard',monthly:0,promos:[{months:1,monthly:annual}]}],'standard');
  const rows=(r?.rows||[]).map(x=>[x.label,x.total]);
  if(rows.length!==2){list.textContent='비교 정보를 확인하지 못했어요.';return;}
  for(const [label,total] of rows){
    const li=document.createElement('li');li.className='optionrow';
    const a=document.createElement('span');a.textContent=label;
    const b=document.createElement('strong');b.className='num';b.textContent=amt(total);
    li.append(a,b);list.append(li);
  }
  const p=document.createElement('p');p.textContent='신규 정가 두 방식의 차이 '+amt(Math.abs(rows[1][1]-rows[0][1]))+'. 연간은 선결제이며 할인·환불은 포함하지 않았어요. 할인·결합 조건이나 다른 요금제는 비교 대상에서 제외했어요.';list.after(p);
}
$('keep-form')?.addEventListener('submit',e=>{
 e.preventDefault();
 const x=String(new FormData(e.currentTarget).get('current')||'').trim();
 const n=Number(x);
 if(!x||!Number.isSafeInteger(n)||n<0||n>10000000){put('keep-result','기존 월 요금을 원 단위 정수로 넣어 주세요.');return;}
 const keep=n*12, change=115000, diff=Math.abs(keep-change);
 put('keep-result','현재 월 요금이 12개월 유지된다고 가정하면 '+amt(keep)+' · 변경 후 스탠다드 연간 '+amt(change)+' · '+(diff===0?'비용 동일':diff?((keep<change?'유지':'연간 변경')+'가 '+amt(diff)+' 적음'):'')+'. 기존 요금 유지 기간은 확정되지 않았고, 멤버십 변경 시 기존 가격으로 복귀를 보장하지 않아요.');
});
$('profile')?.addEventListener('submit',e=>{e.preventDefault();calculate();});
$('copy')?.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(location.href);put('copy-status','주소를 복사했어요.');}catch{$('manual-url').hidden=false;$('manual-url').value=location.href;$('manual-url').focus();$('manual-url').select();put('copy-status','주소를 길게 눌러 복사하세요.');}});
if(c){calculate();compare();}
})();
