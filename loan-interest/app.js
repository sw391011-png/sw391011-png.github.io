'use strict';

const METHOD={
  annuity:{name:'원리금균등',note:'월 납입액이 대부분 비슷해요. 원 단위 반올림으로 회차별 차이가 날 수 있어요.'},
  principal:{name:'원금균등',note:'매달 비슷한 원금을 갚아요. 잔액이 줄면서 이자도 줄어요.'},
  bullet:{name:'만기일시',note:'만기 전에는 이자를 내고, 마지막 회차에 원금과 마지막 달 이자를 함께 내요.'}
};
const NUM=new Intl.NumberFormat('ko-KR');
const MAX_AMOUNT=1e12, MAX_MONTHS=600, MAX_GRACE=120;
const RATE_SCALE=10000, RATE_MAX=100*RATE_SCALE, RATE_DIV=1200*RATE_SCALE;
const won=n=>NUM.format(n)+'원';

/* ---------- input parsing ---------- */
function parseScaled(raw,scale){
  const s=String(raw??'').trim();
  if(!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/.test(s))return null;
  const [head,tail='']=s.replace(/,/g,'').split('.');
  const places=String(scale).length-1;
  if(tail.length>places||head.length>14)return null;
  const v=Number(head)*scale+Number(tail.padEnd(places,'0')||0);
  return Number.isSafeInteger(v)?v:null;
}
function amountOf(raw,unit){if(![1,10000].includes(unit))return null;const n=parseScaled(raw,unit);return n!==null&&n<=MAX_AMOUNT?n:null;}
function rateOf(raw){const n=parseScaled(raw,RATE_SCALE);return n!==null&&n<=RATE_MAX?n:null;}
function termOf(raw,unit){if(![1,12].includes(unit))return null;const n=parseScaled(raw,1);if(n===null)return null;const value=n*unit;return value>=1&&value<=MAX_MONTHS?value:null;}
function graceOf(raw){const n=parseScaled(raw,1);return n!==null&&n<=MAX_GRACE?n:null;}

/* ---------- interest for one month ---------- */
function interestWon(balance,rateUnits){
  return Number((BigInt(balance)*BigInt(rateUnits)+BigInt(RATE_DIV/2))/BigInt(RATE_DIV));
}

/* ---------- amortisation ----------
   p: principal (원), aprUnits: 연이율*10000, m: 총 개월, grace: 이자만 내는 개월 수 */
function simulate(p,aprUnits,m,method,grace=0){
  if(!Number.isInteger(p)||p<0||p>MAX_AMOUNT)return null;
  if(!Number.isInteger(aprUnits)||aprUnits<0||aprUnits>RATE_MAX)return null;
  if(!Number.isInteger(m)||m<1||m>MAX_MONTHS)return null;
  if(!Number.isInteger(grace)||grace<0||grace>=m)return null;
  if(!Object.hasOwn(METHOD,method))return null;

  const rate=aprUnits/RATE_DIV;
  const lg=rate>0?Math.log1p(rate):0;
  const n=m-grace;                                  // 실제 원금을 갚는 개월 수
  const annDen=rate>0?-Math.expm1(-n*lg):0;
  const rows=[];let balance=p,totalInterest=0,totalPayment=0;

  for(let i=1;i<=m;i++){
    const interest=interestWon(balance,aprUnits);
    let next;
    if(i<=grace||method==='bullet'&&i!==m)next=balance;   // 이자만
    else if(i===m)next=0;
    else{
      const k=i-grace;                                    // 원금 상환 회차
      if(method==='principal'||rate===0)next=p-Math.round(p*k/n);
      else next=Math.round(p*(-Math.expm1(-(n-k)*lg))/annDen);
    }
    next=Math.max(0,Math.min(balance,next));
    const principal=balance-next;
    const payment=principal+interest;
    rows.push({month:i,payment,principal,interest,balance:next});
    totalInterest+=interest;totalPayment+=payment;balance=next;
  }
  return {rows,first:rows[0].payment,last:rows.at(-1).payment,totalInterest,totalPayment,total:p+totalInterest,grace};
}

if(typeof module!=='undefined'&&module.exports)module.exports={METHOD,amountOf,rateOf,termOf,graceOf,interestWon,simulate,parseScaled,MAX_AMOUNT,MAX_MONTHS};

if(typeof document!=='undefined'){
  const $=id=>document.getElementById(id);
  const val=id=>$(id).value;
  const STORE='loan-interest-inputs-v2';
  let suites=null,show=12,periodUnit=12,amountUnit=10000,lastChosen='',restoring=false;

  const er=(id,on)=>on?$(id).setAttribute('aria-invalid','true'):$(id).removeAttribute('aria-invalid');
  const current=()=>document.querySelector('input[name=method]:checked').value;

  /* ---------- persistence ---------- */
  function saveInputs(){
    if(restoring)return;
    try{
      localStorage.setItem(STORE,JSON.stringify({
        amount:val('amount'),amountUnit:+val('amount-unit'),
        apr:val('apr'),term:val('term'),termUnit:+val('term-unit'),
        grace:val('grace'),method:current()
      }));
    }catch{}
  }
  function loadInputs(){
    let data=null;
    try{data=JSON.parse(localStorage.getItem(STORE)||'null');}catch{}
    const q=new URLSearchParams(location.search);
    if(q.has('amount')||q.has('apr')||q.has('term')){
      data={amount:q.get('amount')??'',
        amountUnit:q.get('unit')==='1'?1:10000,
        apr:q.get('apr')??'',
        term:q.get('term')??'',
        termUnit:q.get('termUnit')==='12'?12:1,
        grace:q.get('grace')??'0',
        method:METHOD[q.get('method')]?q.get('method'):'annuity'};
    }
    if(!data)return false;
    restoring=true;
    if(typeof data.amount==='string')$('amount').value=data.amount;
    if([1,10000].includes(data.amountUnit)){$('amount-unit').value=String(data.amountUnit);amountUnit=data.amountUnit;}
    if(typeof data.apr==='string')$('apr').value=data.apr;
    if(typeof data.term==='string')$('term').value=data.term;
    if([1,12].includes(data.termUnit)){$('term-unit').value=String(data.termUnit);periodUnit=data.termUnit;}
    if(typeof data.grace==='string')$('grace').value=data.grace;
    if(METHOD[data.method])document.querySelector(`input[name=method][value="${data.method}"]`).checked=true;
    restoring=false;
    return true;
  }

  /* ---------- render ---------- */
  function fillDemo(){
    $('amount').value='10000';$('amount-unit').value='10000';amountUnit=10000;
    $('apr').value='5';$('term').value='20';$('term-unit').value='12';periodUnit=12;
    $('grace').value='0';
    $('sample-label').textContent='예시 입력';render(true);saveInputs();
  }
  function blank(){
    for(const id of ['amount','apr','term'])  $(id).value='';
    $('grace').value='0';
    $('sample-label').textContent='';render(true);$('amount').focus();saveInputs();
  }
  function drawSchedule(z,method){
    const rows=z.rows.slice(0,show);
    $('table-caption').textContent=METHOD[method].name+(z.grace?` · 거치 ${z.grace}개월`:'')+` · ${z.rows.length}개월 예상표`;
    $('schedule-body').innerHTML=rows.map(r=>`<tr><th scope="row">${r.month}회</th><td>${NUM.format(r.payment)}</td><td>${NUM.format(r.principal)}</td><td>${NUM.format(r.interest)}</td><td>${NUM.format(r.balance)}</td></tr>`).join('');
    const shown=Math.min(show,z.rows.length),remaining=z.rows.length-shown;
    $('schedule-count').textContent='전체 '+z.rows.length+'회 중 '+shown+'회 표시';
    $('more').hidden=remaining<=0;
    if(remaining>0)$('more').textContent='다음 '+Math.min(remaining,12)+'회 보기';
  }
  function result(method){
    if(!suites)return;
    const z=suites[method];
    const max=Math.max(1,...Object.values(suites).map(r=>r.totalInterest));
    $('method-tag').textContent=METHOD[method].name;
    $('primary-caption').textContent=z.grace?'예상 첫 달 납입금 (거치 중 이자만)':'예상 첫 달 납입금';
    $('primary').textContent=won(z.first);
    $('primary-note').textContent=METHOD[method].note;
    $('last-pay').textContent=won(z.last);
    $('avg-pay').textContent=won(Math.round(z.totalPayment/z.rows.length));
    $('total-interest').textContent=won(z.totalInterest);
    $('total-paid').textContent=won(z.total);
    $('metrics').hidden=false;
    $('compare-grid').innerHTML=Object.keys(METHOD).map(k=>{
      const x=suites[k],selected=k===method;
      return `<article class="card${selected?' selected':''}"><h3>${METHOD[k].name}</h3><p class="scale-label">총이자 비교</p><div class="scale" aria-hidden="true"><span style="width:${(x.totalInterest/max*100).toFixed(1)}%"></span></div><dl><div><dt>총이자</dt><dd>${won(x.totalInterest)}</dd></div><div><dt>첫 달</dt><dd>${won(x.first)}</dd></div><div><dt>마지막 달</dt><dd>${won(x.last)}</dd></div></dl><button type="button" data-choose="${k}" aria-label="${METHOD[k].name} 상환표 보기" aria-pressed="${selected}">${selected?'상환표 표시 중':'이 방식의 상환표'}</button></article>`;
    }).join('');
    const best=Object.keys(METHOD).reduce((a,b)=>suites[a].totalInterest<=suites[b].totalInterest?a:b);
    const d=suites[method].totalInterest-suites[best].totalInterest;
    if(d>0){
      const firstDiff=suites[best].first-suites[method].first;
      const firstTxt=firstDiff>0?`첫 달은 ${won(firstDiff)} 더`:(firstDiff<0?`첫 달은 ${won(-firstDiff)} 덜`:'첫 달은 같은 금액을');
      $('compare-note').textContent=`총이자가 가장 적은 건 ${METHOD[best].name}이에요. 선택한 ${METHOD[method].name}보다 ${won(d)} 적지만 ${firstTxt} 내요.`;
    }else{
      $('compare-note').textContent=`${METHOD[method].name}의 총이자가 세 방식 중 가장 적어요. 다만 첫 달·마지막 달 부담은 카드마다 달라요.`;
    }
    drawSchedule(z,method);
  }
  function render(resetShow=false,notice=''){
    const p=amountOf(val('amount'),+val('amount-unit')),
          r=rateOf(val('apr')),
          m=termOf(val('term'),+val('term-unit')),
          g=val('grace').trim()===''?0:graceOf(val('grace')),
          key=current();
    const bad=[];
    for(const [id,ok,label] of [
      ['amount',p,'대출금액은 0원~1조 원(원 단위)으로 입력하세요.'],
      ['apr',r,'연 이자율은 0~100%(소수 네 자리 이하)로 입력하세요.'],
      ['term',m,'기간은 정수로 최대 600개월(50년)까지 입력하세요.'],
      ['grace',g,'거치기간은 0~120개월 사이 정수로 입력하세요.']
    ]){
      const needs=ok===null&&val(id).trim()!=='';
      er(id,needs);if(needs)bad.push(label);
    }
    const graceTooLong=g!==null&&m!==null&&g>=m;
    if(graceTooLong){er('grace',true);bad.push('거치기간은 전체 기간보다 짧아야 해요. 원금을 갚는 회차가 최소 1회 필요해요.');}
    $('invalid').hidden=!bad.length&&!notice;
    $('invalid').textContent=[...bad,notice].filter(Boolean).join(' ');
    $('amount-read').textContent=p===null?'입력한 금액이 원 단위로 표시돼요.':won(p);
    $('method-tag').textContent=METHOD[key].name;
    if(p===null||r===null||m===null||g===null||graceTooLong){
      suites=null;
      $('primary-caption').textContent='예상 첫 달 납입금';
      $('primary').textContent='조건을 입력해 주세요';
      $('primary-note').textContent='대출금액·연 이자율·기간이 모두 필요해요.';
      $('metrics').hidden=true;$('compare').hidden=true;$('schedule').hidden=true;
      $('compare-note').textContent='';return;
    }
    if(resetShow||lastChosen!==key)show=12;
    lastChosen=key;
    $('download-status').textContent='';$('copy-status').textContent='';
    suites=Object.fromEntries(Object.keys(METHOD).map(k=>[k,simulate(p,r,m,k,g)]));
    $('compare').hidden=false;$('schedule').hidden=false;
    result(key);
  }

  /* ---------- events ---------- */
  function update(e){
    const t=e.target;
    if(t.matches('input')&&t.name!=='method')$('sample-label').textContent='';
    let notice='';
    if(t.id==='amount-unit'){
      const old=amountOf(val('amount'),amountUnit),unit=+t.value;
      if(old!==null)$('amount').value=String(old/unit);
      amountUnit=unit;
    }
    if(t.id==='term-unit'){
      const old=termOf(val('term'),periodUnit),unit=+t.value;
      if(old!==null&&old%unit!==0){t.value=String(periodUnit);notice='현재 기간은 정수 년으로 바꿀 수 없어요. 개월로 계산해 주세요.';}
      else{if(old!==null)$('term').value=String(old/unit);periodUnit=unit;}
    }
    render(true,notice);saveInputs();
  }
  $('loan-form').addEventListener('input',update);
  $('loan-form').addEventListener('change',update);
  $('loan-form').addEventListener('submit',e=>{e.preventDefault();render(true);});
  $('example').addEventListener('click',fillDemo);
  $('clear').addEventListener('click',blank);
  $('term-presets').addEventListener('click',e=>{
    const b=e.target.closest('[data-term]');if(!b)return;
    $('term').value=b.dataset.term;$('term-unit').value='1';periodUnit=1;
    $('sample-label').textContent='';render(true);saveInputs();
  });
  document.querySelectorAll('[data-loan-example]').forEach(button=>button.addEventListener('click',()=>{
    const kind=button.dataset.loanExample;
    if(kind==='maturity'){
      $('amount').value='4000';$('apr').value='4.8';$('term').value='12';$('term-unit').value='1';$('grace').value='0';
      document.querySelector('input[name=method][value=bullet]').checked=true;
    }else if(kind==='grace'){
      $('amount').value='3000';$('apr').value='5.2';$('term').value='5';$('term-unit').value='12';$('grace').value='12';
      document.querySelector('input[name=method][value=annuity]').checked=true;
    }else{
      $('amount').value='2000';$('apr').value='6';$('term').value='36';$('term-unit').value='1';$('grace').value='0';
      document.querySelector('input[name=method][value=annuity]').checked=true;
    }
    $('amount-unit').value='10000';amountUnit=10000;periodUnit=+$('term-unit').value;
    $('sample-label').textContent='활용 예시';render(true);saveInputs();$('result-title').focus();
  }));
  $('compare-grid').addEventListener('click',e=>{
    const btn=e.target.closest('[data-choose]');
    if(!btn||!suites)return;
    const k=btn.dataset.choose;
    document.querySelector(`input[name=method][value="${k}"]`).checked=true;
    lastChosen=k;show=12;result(k);saveInputs();$('schedule-title').focus();
  });
  $('more').addEventListener('click',()=>{
    if(!suites)return;
    const z=suites[current()],was=show;show+=12;drawSchedule(z,current());
    if(show>=z.rows.length){const firstNew=$('schedule-body').children[was];firstNew?.setAttribute('tabindex','-1');firstNew?.focus();}
  });
  $('csv').addEventListener('click',()=>{
    if(!suites)return;
    const key=current(),z=suites[key],p=val('amount');
    const head=['회차,납입액(원),원금(원),이자(원),남은 원금(원)'];
    const body=z.rows.map(r=>[r.month,r.payment,r.principal,r.interest,r.balance].join(','));
    const meta=[`# 대출이자 계산기 · ${METHOD[key].name}`,`# 대출금액,${p}${+val('amount-unit')===10000?'만원':'원'},연이율,${val('apr')}%,기간,${val('term')}${+val('term-unit')===12?'년':'개월'},거치,${val('grace')}개월`];
    const csv=[...meta,...head,...body].join('\r\n');
    const u=URL.createObjectURL(new Blob(['\uFEFF'+csv],{type:'text/csv;charset=utf-8'}));
    const a=document.createElement('a');a.href=u;a.download='대출상환표-'+METHOD[key].name+'.csv';document.body.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(u),1000);
    $('download-status').textContent='예상 상환표 '+z.rows.length+'회를 내려받았어요.';
  });
  async function copyText(text,okMsg){
    try{await navigator.clipboard.writeText(text);$('copy-status').textContent=okMsg;return true;}
    catch{
      const ta=document.createElement('textarea');ta.value=text;ta.style.position='fixed';ta.style.opacity='0';
      document.body.append(ta);ta.select();
      let ok=false;try{ok=document.execCommand('copy');}catch{}
      ta.remove();$('copy-status').textContent=ok?okMsg:'복사가 막혀 있어요. 결과를 길게 눌러 선택해 주세요.';
      return ok;
    }
  }
  $('copy').addEventListener('click',()=>{
    if(!suites){$('copy-status').textContent='먼저 대출 조건을 입력해 주세요.';return;}
    const unit=+val('amount-unit')===10000?'만원':'원';
    const lines=[
      '대출이자 계산기 결과',
      `조건: ${val('amount')}${unit} · 연 ${val('apr')}% · ${val('term')}${+val('term-unit')===12?'년':'개월'} · 거치 ${val('grace')}개월`,
      ''
    ];
    for(const k of Object.keys(METHOD)){
      const z=suites[k];
      lines.push(`${METHOD[k].name}: 첫 달 ${won(z.first)} · 마지막 달 ${won(z.last)} · 총이자 ${won(z.totalInterest)} · 총상환 ${won(z.total)}`);
    }
    lines.push('','고정 금리·월 단위 단리 가정. 실제 금액은 금융사 상환표로 확인하세요.');
    copyText(lines.join('\n'),'세 방식 결과를 복사했어요.');
  });
  $('share').addEventListener('click',()=>{
    const q=new URLSearchParams({amount:val('amount'),unit:String(+val('amount-unit')),apr:val('apr'),term:val('term'),termUnit:String(+val('term-unit')),grace:val('grace'),method:current()});
    copyText(location.origin+location.pathname+'?'+q.toString(),'현재 조건 링크를 복사했어요.');
  });

  const restored=loadInputs();
  render(true);
  if(!restored)$('sample-label').textContent='예시 입력';
}
