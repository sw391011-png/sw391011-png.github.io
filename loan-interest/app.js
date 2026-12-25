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

/* ---------- additional scenario helpers ---------- */
function scenarioStats(z){
  return {first:z.first,peak:Math.max(...z.rows.map(x=>x.payment)),average:Math.round(z.totalPayment/z.rows.length),interest:z.totalInterest};
}
function reversePrincipal(monthly,aprUnits,months){
  if(!Number.isSafeInteger(monthly)||monthly<=0||monthly>MAX_AMOUNT||
    !Number.isInteger(aprUnits)||aprUnits<0||aprUnits>RATE_MAX||
    !Number.isInteger(months)||months<1||months>MAX_MONTHS)return null;
  const r=aprUnits/RATE_DIV;
  const value=r===0?monthly*months:monthly*(-Math.expm1(-months*Math.log1p(r)))/r;
  return Math.max(0,Math.floor(value));
}

if(typeof module!=='undefined'&&module.exports)module.exports={METHOD,amountOf,rateOf,termOf,graceOf,interestWon,simulate,parseScaled,MAX_AMOUNT,MAX_MONTHS,scenarioStats,reversePrincipal};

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
    $('schedule-body').innerHTML=rows.map(r=>`<tr><th scope="row">${r.month}회</th><td data-label="납입액">${NUM.format(r.payment)}</td><td data-label="원금">${NUM.format(r.principal)}</td><td data-label="이자">${NUM.format(r.interest)}</td><td data-label="남은 원금">${NUM.format(r.balance)}</td></tr>`).join('');
    const shown=Math.min(show,z.rows.length),remaining=z.rows.length-shown;
    $('schedule-count').textContent='전체 '+z.rows.length+'회 중 '+shown+'회 표시';
    $('more').hidden=remaining<=0;
    if(remaining>0)$('more').textContent='다음 '+Math.min(remaining,12)+'회 보기';
  }
  /* ---------- 중도상환 계산 ---------- */
  function simulateAfter(p,aprUnits,months,method,pay){
    const rows=[];let bal=p,ti=0;
    for(let i=1;i<=months&&bal>0;i++){
      const interest=interestWon(bal,aprUnits);
      let principal;
      if(method==='bullet')principal=i===months?bal:0;
      else if(i===months)principal=bal;
      else if(method==='principal')principal=Math.min(bal,Math.max(0,Math.round(pay)));
      else principal=Math.min(bal,Math.max(0,Math.round(pay)-interest));
      const payment=principal+interest;
      rows.push({month:i,payment,principal,interest,balance:bal-principal});
      ti+=interest;bal-=principal;
    }
    return {rows,totalInterest:ti,totalPayment:rows.reduce((s,r)=>s+r.payment,0),first:rows[0]?rows[0].payment:0,last:rows.length?rows[rows.length-1].payment:0,months:rows.length};
  }
  function prepayCalc(p,aprUnits,m,method,grace,k,A,feeBp,exemptMonths,mode){
    const base=simulate(p,aprUnits,m,method,grace);
    if(!base||!Number.isInteger(k)||k<1||k>=m||!Number.isSafeInteger(A)||!(A>0)||!Number.isFinite(feeBp)||feeBp<0||feeBp>10000||!Number.isFinite(exemptMonths)||exemptMonths<0)return null;
    const balK=base.rows[k-1].balance;
    if(A>balK)return null;
    const P=balK-A,rem=m-k;
    const baseRemInt=base.rows.slice(k).reduce((s,r)=>s+r.interest,0);
    let next;
    const rateM=aprUnits/RATE_DIV;
    const remainingGrace=Math.max(0,grace-k), payMonths=rem-remainingGrace;
    if(P===0){
      next={rows:[],totalInterest:0,totalPayment:0,first:0,last:0,months:0};
    }else if(method==='bullet'){
      const it=interestWon(P,aprUnits);
      next={rows:[],totalInterest:it*rem,totalPayment:it*rem+P,first:it,last:P+it,months:rem};
    }else if(mode==='reduce'){
      const z=simulate(P,aprUnits,rem,method,remainingGrace);
      next={...z,months:rem};
    }else{
      // 기존 원금 상환 예정액 유지. 남은 거치기간에는 이자만 납입.
      let pay,nm;
      if(method==='principal'){
        pay=p/(m-grace);
        nm=Math.ceil(P/pay);
      }else{
        pay=base.rows[Math.max(k,grace)].payment;
        const fraction=pay>0?P*rateM/pay:1;
        nm=rateM>0&&fraction<1?Math.ceil(-Math.log1p(-fraction)/Math.log1p(rateM)):
          rateM===0&&pay>0?Math.ceil(P/pay):payMonths;
      }
      const n=Math.max(1,Math.min(payMonths,Number.isFinite(nm)?nm:payMonths));
      next=simulateAfter(P,aprUnits,n,method,pay);
      if(remainingGrace){
        const it=interestWon(P,aprUnits);
        next.totalInterest+=it*remainingGrace;
        next.totalPayment+=it*remainingGrace;
        next.first=it;
        next.months+=remainingGrace;
      }
    }
    const savedInterest=Math.max(0,baseRemInt-next.totalInterest);
    const fee=exemptMonths>0&&k<exemptMonths?Math.round(A*(feeBp/10000)*((exemptMonths-k)/exemptMonths)):0;
    return {base,k,A,balK,P,fee,bp:feeBp,exemptMonths,mode,method,
      savedInterest,newInterest:next.totalInterest,net:savedInterest-fee,
      newMonths:next.months,totalMonths:k+next.months,newFirst:next.first,newLast:next.last,
      oldFirst:base.rows[k]?base.rows[k].payment:base.first};
  }
  function drawChart(z,method){
    const box=$('loan-chart');if(!box)return;
    $('chart-method').textContent=METHOD[method].name;
    const W=640,H=330,padL=54,padR=12,padT=14,padB=26;
    const topH=150,gap=34,botTop=padT+topH+gap,botH=H-botTop-padB;
    const cw=W-padL-padR;
    const rows=z.rows,m=rows.length;
    const p0=rows[0].balance+rows[0].principal;
    const maxBal=Math.max(1,p0,...rows.map(r=>r.balance));
    const X=i=>padL+(m<=1?0:(i/m)*cw);
    const Yb=v=>padT+topH-(v/maxBal)*topH;
    const fmt=v=>v>=1e8?(v/1e8).toFixed(v>=1e9?1:2).replace(/\.?0+$/,'')+'억':Math.round(v/1e4).toLocaleString('ko-KR')+'만';
    let pts=[`${X(0).toFixed(1)},${Yb(p0).toFixed(1)}`];
    rows.forEach((r,i)=>pts.push(`${X(i+1).toFixed(1)},${Yb(r.balance).toFixed(1)}`));
    const area=`M${X(0).toFixed(1)},${padT+topH} L`+pts.join(' L')+` L${X(m).toFixed(1)},${padT+topH} Z`;
    const parts=[];
    [0,0.5,1].forEach(f=>{
      const y=Yb(maxBal*f);
      parts.push(`<line x1="${padL}" y1="${y.toFixed(1)}" x2="${W-padR}" y2="${y.toFixed(1)}" stroke="#33455a" stroke-width="1"/>`);
      parts.push(`<text x="${padL-6}" y="${(y+4).toFixed(1)}" text-anchor="end" font-size="10.5" fill="#b7c5d5">${f===0?'0':fmt(maxBal*f)}</text>`);
    });
    parts.push(`<path d="${area}" fill="rgba(165,235,209,.16)"/>`);
    parts.push(`<polyline points="${pts.join(' ')}" fill="none" stroke="#a5ebd1" stroke-width="2.2" stroke-linejoin="round"/>`);
    // 원금/이자 스택 막대 (최대 24구간)
    const groups=Math.min(24,m),gs=Math.ceil(m/groups);
    const buckets=[];
    for(let i=0;i<m;i+=gs){
      const seg=rows.slice(i,i+gs);
      buckets.push({a:i+1,b:Math.min(m,i+gs),prin:seg.reduce((s,r)=>s+r.principal,0),int:seg.reduce((s,r)=>s+r.interest,0)});
    }
    const maxPay=Math.max(1,...buckets.map(b=>b.prin+b.int));
    const bw=cw/buckets.length;
    buckets.forEach((b,i)=>{
      const x=padL+i*bw+bw*0.14,w=bw*0.72;
      const hPrin=(b.prin/maxPay)*botH,hInt=(b.int/maxPay)*botH;
      parts.push(`<rect x="${x.toFixed(1)}" y="${(botTop+botH-hPrin).toFixed(1)}" width="${w.toFixed(1)}" height="${hPrin.toFixed(1)}" fill="#3f9a80" rx="2"/>`);
      parts.push(`<rect x="${x.toFixed(1)}" y="${(botTop+botH-hPrin-hInt).toFixed(1)}" width="${w.toFixed(1)}" height="${hInt.toFixed(1)}" fill="#e0a458" rx="2"/>`);
    });
    parts.push(`<text x="${padL}" y="${botTop-6}" font-size="10.5" fill="#b7c5d5">회차별 납입 구성 (최대 ${fmt(maxPay)})</text>`);
    const ticks=Math.min(5,buckets.length);
    for(let t=0;t<=ticks;t++){
      const idx=Math.round(t*(m-1)/Math.max(1,ticks));
      const x=X(idx);
      parts.push(`<text x="${x.toFixed(1)}" y="${H-8}" font-size="10.5" fill="#b7c5d5" text-anchor="${t===0?'start':t===ticks?'end':'middle'}">${idx+1}회</text>`);
    }
    parts.push(`<text x="${W-padR}" y="${padT+12}" font-size="10.5" fill="#a5ebd1" text-anchor="end">남은 원금 ${won(p0)} → 0원</text>`);
    box.innerHTML=`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${METHOD[method].name} 월별 남은 원금과 원금·이자 비중 그래프"><desc>총 ${m}회, 총이자 ${won(z.totalInterest)}</desc>${parts.join('')}</svg>`;
  }
  function updatePrepay(){
    if(!suites)return;
    const p=amountOf(val('amount'),+val('amount-unit')),r=rateOf(val('apr')),m=termOf(val('term'),+val('term-unit')),g=val('grace').trim()===''?0:graceOf(val('grace')),method=current();
    const k=Math.round(Number(val('pp-month'))||0);
    const a=Number(String(val('pp-amount')).replace(/[^\d.]/g,''));
    const A=Math.round((Number.isFinite(a)?a:0)*10000);
    const feePct=Number(val('pp-fee'));
    const exY=Number(val('pp-exempt'));
    const mode=document.querySelector('input[name=pp-mode]:checked').value;
    const res=prepayCalc(p,r,m,method,g,k,A,Number.isFinite(feePct)?Math.round(feePct*100):0,Number.isFinite(exY)?Math.round(exY*12):0,mode);
    const err=$('pp-error');
    if(!res){
      err.hidden=false;
      err.textContent=`회차는 1~${Math.max(1,m-1)}개월, 상환 금액은 잔액 이하(만원)로 입력하세요.`;
      $('pp-saved').textContent='–';$('pp-fee-out').textContent='–';$('pp-net').textContent='–';$('pp-new-interest').textContent='–';$('pp-after').textContent='–';$('pp-note').textContent='';
      return;
    }
    err.hidden=true;
    $('pp-saved').textContent=won(res.savedInterest);
    $('pp-fee-out').textContent=res.fee?won(res.fee):'0원 (면제)';
    $('pp-net').textContent=won(res.net);
    $('pp-new-interest').textContent=won(res.base.totalInterest-res.savedInterest);
    $('pp-after').textContent=res.P===0? '전액 상환 · 추가 납입 없음' : res.method==='bullet'
      ? `만기 그대로 · 월 이자 ${won(res.newFirst)}`
      : `${res.totalMonths}회 (${res.totalMonths-res.base.rows.length>0?'+':''}${res.totalMonths-res.base.rows.length}회) · 월 ${won(res.newFirst)}`;
    $('pp-note').textContent=`${k}회차 납입 후 ${won(A)} 상환 · 남은 원금 ${won(res.balK)} → ${won(res.P)}. 기간 단축은 월 납입을 유지하고, 월 상환액 감소는 남은 ${m-k}개월을 유지해요. 수수료율·면제기간은 약정서 기준으로 바꿔 보세요.`;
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
      $('tradeoff').hidden=false;
      $('tradeoff').innerHTML=`<strong>${METHOD[best].name}</strong>이 총이자 ${won(d)} 적지만, <strong>첫 달 납입은 ${won(Math.abs(firstDiff))} ${firstDiff>0?'더':'덜'} 내요.</strong>`;
    }else{
      const second=Object.keys(METHOD).filter(k=>k!==method).sort((a,b)=>suites[a].totalInterest-suites[b].totalInterest)[0];
      const diffFirst=suites[second].first-suites[method].first;
      $('compare-note').textContent=`${METHOD[method].name}의 총이자가 세 방식 중 가장 적어요. 다만 첫 달·마지막 달 부담은 카드마다 달라요.`;
      $('tradeoff').hidden=false;
      $('tradeoff').innerHTML=`<strong>${METHOD[method].name}</strong>이 총이자 가장 적음 · 첫 달 ${won(suites[method].first)}${diffFirst>0?` <strong>(다음 방식보다 ${won(diffFirst)} 적게)</strong>`:''}`;
    }
    drawSchedule(z,method);
    drawChart(z,method);
    updatePrepay();
    renderEnhancements();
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
      $('metrics').hidden=true;$('compare').hidden=true;$('schedule').hidden=true;$('charts').hidden=true;$('prepay').hidden=true;
      $('tradeoff').hidden=true;$('compare-note').textContent='';renderEnhancements();return;
    }
    if(resetShow||lastChosen!==key)show=12;
    lastChosen=key;
    $('download-status').textContent='';$('copy-status').textContent='';
    suites=Object.fromEntries(Object.keys(METHOD).map(k=>[k,simulate(p,r,m,k,g)]));
    $('compare').hidden=false;$('schedule').hidden=false;$('charts').hidden=false;$('prepay').hidden=false;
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
  /* ---------- extra comparison tools ---------- */
  const leQuery=id=>$(id).value;
  const moneyDelta=n=>(n>0?'+':n<0?'−':'')+won(Math.abs(n));
  const rateLabel=n=>(n/RATE_SCALE).toLocaleString('ko-KR',{maximumFractionDigits:4})+'%';
  const output=(id,html)=>{$(id).innerHTML=html;}; // only fixed strings and validated/formatted numbers
  function mainParams(){
    if(!suites)return null;
    const p=amountOf(val('amount'),+val('amount-unit')),r=rateOf(val('apr')),m=termOf(val('term'),+val('term-unit')),g=val('grace').trim()===''?0:graceOf(val('grace'));
    return {p,r,m,g,method:current()};
  }
  function scenario(q,r){return simulate(q.p,r,q.m,q.method,q.g);}
  function scenarioCard(z,r,base,delta){
    const f=scenarioStats(z),b=scenarioStats(base);
    return '<div class="le-scenario'+(delta===0?' base':'')+'"><strong>'+rateLabel(r)+(delta===0?' (기준)':' ('+(delta>0?'+':'−')+rateLabel(Math.abs(delta))+'p)')+'</strong>'+
      '<span>첫 달 '+won(f.first)+'</span><span>최대 월 '+won(f.peak)+' ('+moneyDelta(f.peak-b.peak)+')</span>'+
      '<span>총이자 '+won(f.interest)+' ('+moneyDelta(f.interest-b.interest)+')</span></div>';
  }
  function renderEnhancements(){
    const q=mainParams();
    const a=rateOf(leQuery('le-rate-a')),b=rateOf(leQuery('le-rate-b'));
    if(q&&a!==null&&b!==null){
      const x=scenarioStats(scenario(q,a)),y=scenarioStats(scenario(q,b));
      output('le-compare-out','<p>'+METHOD[q.method].name+' · '+rateLabel(a)+' → '+rateLabel(b)+'</p>'+
        '<p>첫 달 '+won(x.first)+' → '+won(y.first)+' ('+moneyDelta(y.first-x.first)+')</p>'+
        '<p>최대 월 '+won(x.peak)+' → '+won(y.peak)+' ('+moneyDelta(y.peak-x.peak)+')</p>'+
        '<p>총이자 '+won(x.interest)+' → '+won(y.interest)+' <strong>('+moneyDelta(y.interest-x.interest)+')</strong></p>');
    }else $('le-compare-out').textContent=q?'금리 두 개를 0~100% 범위에서 입력해 주세요.':'먼저 위 대출 조건을 입력해 주세요.';
    if(q){
      const base=suites[q.method];
      const steps=[-10000,-5000,-2500,0,2500,5000,10000];
      const cards=steps.filter(d=>q.r+d>=0&&q.r+d<=RATE_MAX).map(d=>scenarioCard(scenario(q,q.r+d),q.r+d,base,d));
      output('le-stress-out','<p>'+METHOD[q.method].name+' · 최대 월 납입액에는 만기 원금이 포함됩니다.</p><div class="le-scenarios">'+cards.join('')+'</div>');
      const impact=[-10000,0,10000].filter(d=>q.r+d>=0&&q.r+d<=RATE_MAX).map(d=>scenarioCard(scenario(q,q.r+d),q.r+d,base,d));
      output('le-impact-out','<div class="le-scenarios">'+impact.join('')+'</div>');
    }else for(const id of ['le-stress-out','le-impact-out'])$(id).textContent='먼저 위 대출 조건을 입력해 주세요.';
    const answers=[1,2,3].map(n=>document.querySelector('input[name=le-q'+n+']:checked')?.value);
    if(answers.every(Boolean)){
      let k,reason;
      if(answers[0]==='yes'&&answers[2]==='yes'){k='principal';reason='초기 납입액과 총이자를 함께 비교해 보세요.';}
      else if(answers[1]==='yes'&&answers[2]==='no'){k='bullet';reason='만기 원금을 실제로 마련할 수 있는지 확인하고, 만기 납입액과 총이자를 비교하세요.';}
      else{k='annuity';reason='초기 부담과 일정한 납입 계획을 우선 비교해 보세요.';}
      const z=q?suites[k]:null;
      output('le-guide-out','<strong>먼저 비교할 방식: '+METHOD[k].name+'</strong><p>'+reason+'</p>'+
        (z?'<p>현재 조건: 첫 달 '+won(z.first)+' · 최대 월 '+won(scenarioStats(z).peak)+' · 총이자 '+won(z.totalInterest)+'</p>':'')+
        '<p class="small">실제 적합성은 소득·지출·다른 부채·약정 조건에 따라 달라집니다.</p>');
    }else $('le-guide-out').textContent='세 질문에 답해 주세요.';
    const monthly=amountOf(leQuery('le-rev-monthly'),1),rr=rateOf(leQuery('le-rev-rate')),months=termOf(leQuery('le-rev-term'),1);
    const reverse=monthly>0&&rr!==null&&months!==null?reversePrincipal(monthly,rr,months):null;
    if(reverse!==null){
      output('le-rev-out','<strong>이론상 원금 '+won(reverse)+'</strong><p>납입 합계 '+won(monthly*months)+' · 예상 이자 약 '+won(monthly*months-reverse)+'</p><p class="small">원 단위 반올림에 따른 회차별 차이가 있을 수 있어요. 실제 한도와 무관합니다.</p>');
    }else $('le-rev-out').textContent='월 상환 예산·금리·개월 수를 입력해 주세요.';
    const income=amountOf(leQuery('le-income'),1);
    if(q&&income>0){
      const z=scenarioStats(suites[q.method]),ratio=n=>(n/income*100).toLocaleString('ko-KR',{maximumFractionDigits:1})+'%';
      output('le-burden-out','<p>첫 달 <strong>'+ratio(z.first)+'</strong> ('+won(z.first)+')</p><p>월평균 <strong>'+ratio(z.average)+'</strong> ('+won(z.average)+')</p><p>최대 월 <strong>'+ratio(z.peak)+'</strong> ('+won(z.peak)+')</p><p class="small">월 소득 대비 단순 비율이며 DSR이나 안전성 판단이 아닙니다.</p>');
    }else $('le-burden-out').textContent='대출 조건과 월 소득을 입력해 주세요.';
  }

  /* ---------- strictly device-local monthly record ---------- */
  const LE_HISTORY='loan-interest-payments-v1';
  const validMonth=s=>typeof s==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(s);
  function readHistory(){
    try{const data=JSON.parse(localStorage.getItem(LE_HISTORY)||'[]');return Array.isArray(data)?data.filter(x=>x&&validMonth(x.month)&&Number.isSafeInteger(x.amount)&&x.amount>=0&&x.amount<=MAX_AMOUNT).slice(0,120):[];}catch{return [];}
  }
  function writeHistory(rows){
    try{localStorage.setItem(LE_HISTORY,JSON.stringify(rows));return true;}catch{return false;}
  }
  function drawHistory(){
    const list=$('le-hist-list'),rows=readHistory().sort((a,b)=>b.month.localeCompare(a.month));list.replaceChildren();
    if(!rows.length){list.textContent='아직 기록이 없어요.';return;}
    const total=document.createElement('p');total.textContent=rows.length+'개월 · 저장된 납입 합계 '+won(rows.reduce((s,x)=>s+x.amount,0));list.append(total);
    const max=Math.max(1,...rows.map(x=>x.amount));
    rows.forEach(x=>{
      const row=document.createElement('div');row.className='le-hist-row';
      const label=document.createElement('span');label.textContent=x.month+' · '+won(x.amount);
      const del=document.createElement('button');del.type='button';del.textContent='삭제';del.setAttribute('aria-label',x.month+' 기록 삭제');
      del.addEventListener('click',()=>{if(writeHistory(readHistory().filter(r=>r.month!==x.month))){$('le-hist-status').textContent='기록을 삭제했어요.';drawHistory();}else $('le-hist-status').textContent='삭제할 수 없어요. 브라우저 저장 설정을 확인하세요.';});
      const bar=document.createElement('div');bar.className='le-hist-bar';bar.setAttribute('aria-hidden','true');
      const fill=document.createElement('span');fill.style.width=(x.amount/max*100)+'%';bar.append(fill);
      row.append(label,del,bar);list.append(row);
    });
  }
  $('le-hist-save').addEventListener('click',()=>{
    const month=leQuery('le-hist-month'),amount=amountOf(leQuery('le-hist-amount'),1);
    if(!validMonth(month)||amount===null){$('le-hist-status').textContent='월과 금액(0원 이상)을 확인해 주세요.';return;}
    const rows=readHistory().filter(r=>r.month!==month);
    if(rows.length>=120){$('le-hist-status').textContent='최대 120개월을 저장할 수 있어요. 이전 기록을 삭제해 주세요.';return;}
    rows.push({month,amount});
    if(!writeHistory(rows)){$('le-hist-status').textContent='저장할 수 없어요. 브라우저 저장 설정을 확인하세요.';return;}
    $('le-hist-status').textContent='이 기기에 저장했어요. 같은 월은 덮어씁니다.';drawHistory();
  });
  const today=new Date();
  $('le-hist-month').value=today.getFullYear()+'-'+String(today.getMonth()+1).padStart(2,'0');
  drawHistory();
  $('loan-enhance').addEventListener('input',renderEnhancements);
  $('loan-enhance').addEventListener('change',renderEnhancements);

  /* ---------- share and image (no external library) ---------- */
  function resultShareURL(){
    const q=new URLSearchParams({amount:val('amount'),unit:String(+val('amount-unit')),apr:val('apr'),term:val('term'),termUnit:String(+val('term-unit')),grace:val('grace'),method:current()});
    return location.origin+location.pathname+'?'+q.toString();
  }
  $('loan-native-share').addEventListener('click',async()=>{
    if(!suites){$('copy-status').textContent='먼저 대출 조건을 입력해 주세요.';return;}
    const z=suites[current()],data={title:'대출이자 계산기',text:METHOD[current()].name+' · 첫 달 '+won(z.first)+' · 총이자 '+won(z.totalInterest)+' (예상치)',url:resultShareURL()};
    try{if(typeof navigator.share==='function'&&(!navigator.canShare||navigator.canShare(data))){await navigator.share(data);return;}}catch(e){if(e?.name==='AbortError')return;}
    copyText(data.url,'현재 조건 링크를 복사했어요.');
  });
  $('loan-image').addEventListener('click',()=>{
    const q=mainParams();if(!q){$('copy-status').textContent='먼저 대출 조건을 입력해 주세요.';return;}
    const z=suites[q.method],f=scenarioStats(z);
    const canvas=document.createElement('canvas');canvas.width=1200;canvas.height=850;
    const ctx=canvas.getContext('2d');if(!ctx){$('copy-status').textContent='이미지를 생성할 수 없어요.';return;}
    ctx.fillStyle='#121820';ctx.fillRect(0,0,1200,850);ctx.fillStyle='#172830';ctx.fillRect(44,44,1112,762);
    const line=(text,x,y,size,color,weight='500')=>{ctx.font=weight+' '+size+'px "Malgun Gothic", "Apple SD Gothic Neo", sans-serif';ctx.fillStyle=color;ctx.fillText(text,x,y,1080);};
    line('대출이자 계산 결과',80,115,44,'#a5ebd1','700');
    line(METHOD[q.method].name+' · 연 '+rateLabel(q.r)+' · '+q.m+'개월 · 거치 '+q.g+'개월',80,174,30,'#b7c5d5');
    line('대출 원금 '+won(q.p),80,229,34,'#eff4fa','700');
    [['첫 달 납입',won(f.first)],['최대 월 납입',won(f.peak)],['총이자',won(f.interest)],['총상환액',won(z.total)]].forEach(([k,v],i)=>{
      const y=310+i*102;line(k,80,y,26,'#b7c5d5');line(v,80,y+47,40,'#eff4fa','700');
    });
    line('고정금리 가정 · 실제 상환액은 금융사 약정 확인',80,751,25,'#b7c5d5');
    line('sw391011-png.github.io/loan-interest/',80,786,22,'#a5ebd1');
    canvas.toBlob(blob=>{
      if(!blob){$('copy-status').textContent='이미지를 생성할 수 없어요.';return;}
      const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='대출이자-계산결과.png';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
      $('copy-status').textContent='결과 이미지 다운로드를 요청했어요.';
    },'image/png');
  });

  $('share').addEventListener('click',()=>{
    if(!suites){$('copy-status').textContent='먼저 대출 조건을 입력해 주세요.';return;}
    copyText(resultShareURL(),'현재 조건 링크를 복사했어요.');
  });

  $('prepay').addEventListener('input',e=>{ if(e.target.id==='pp-month'||e.target.id==='pp-amount'){ e.target.value=e.target.value.replace(/[^\d]/g,''); } updatePrepay(); });
  $('prepay').addEventListener('change',updatePrepay);
  const restored=loadInputs();
  render(true);
  if(!restored)$('sample-label').textContent='예시 입력';
}
