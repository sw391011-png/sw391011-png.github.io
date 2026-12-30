'use strict';

const METHOD={
  annuity:{name:'원리금균등',note:'월 납입액이 대부분 같아요. 원 단위 반올림으로 마지막 회차가 조금 다를 수 있어요.'},
  principal:{name:'원금균등',note:'매달 같은 원금을 갚아요. 잔액이 줄면서 이자와 납입액도 줄어요.'},
  graduated:{name:'체증식',note:'처음엔 적게 내고 해마다 납입액이 체증률만큼 늘어요. 초반 원금이 덜 줄어 총이자는 많아져요.'},
  bullet:{name:'만기일시',note:'만기 전에는 이자만 내고, 마지막 회차에 원금과 마지막 달 이자를 함께 내요.'}
};
const NUM=new Intl.NumberFormat('ko-KR');
const MAX_AMOUNT=1e12, MAX_MONTHS=600, MAX_GRACE=120, MAX_EVENTS=12;
const RATE_SCALE=10000, RATE_MAX=100*RATE_SCALE, RATE_DIV=1200*RATE_SCALE;
const DEFAULTS={growth:2,feeRate:1.2,feeMonths:36,mode:'payment'};
const won=n=>NUM.format(n)+'원';
const manwon=n=>{
  const a=Math.abs(n),sign=n<0?'-':'';
  if(a>=1e8){const eok=Math.floor(a/1e8),man=Math.round(a%1e8/1e4);return sign+eok+'억'+(man?' '+NUM.format(man)+'만':'')+'원';}
  if(a>=1e4)return sign+NUM.format(Math.round(a/1e4))+'만원';
  return sign+NUM.format(a)+'원';
};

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
function percentOf(raw,max){const n=parseScaled(raw,100);return n!==null&&n<=max*100?n/100:null;}

/* ---------- interest for one month ---------- */
function interestWon(balance,rateUnits){
  if(balance<=0)return 0;
  return Number((BigInt(balance)*BigInt(rateUnits)+BigInt(RATE_DIV/2))/BigInt(RATE_DIV));
}

/* ---------- amortisation ----------
   p: 원금(원), aprUnits: 연이율*10000, m: 총 개월, method,
   grace: 이자만 내는 개월 수,
   opts.events: [{type:'prepay',month,amount}|{type:'payoff',month}|{type:'rate',month,apr}]
     prepay/payoff: month회차 납입 직후 원금을 추가로 갚음
     rate: month회차 이자부터 새 금리 적용
   opts.mode: 'payment'(남은 기간 그대로, 월 납입액 다시 계산) | 'term'(월 납입액 유지, 기간 단축)
   opts.growth: 체증식 연 체증률(%)
   opts.feeRate/feeMonths: 중도상환수수료율(%) · 면제까지 개월 (잔존기간 비례) */
function simulate(p,aprUnits,m,method,grace=0,opts={}){
  if(!Number.isInteger(p)||p<0||p>MAX_AMOUNT)return null;
  if(!Number.isInteger(aprUnits)||aprUnits<0||aprUnits>RATE_MAX)return null;
  if(!Number.isInteger(m)||m<1||m>MAX_MONTHS)return null;
  if(!Number.isInteger(grace)||grace<0||grace>=m)return null;
  if(!Object.hasOwn(METHOD,method))return null;
  const mode=opts.mode==='term'?'term':'payment';
  const growth=Number.isFinite(opts.growth)&&opts.growth>=0&&opts.growth<=20?opts.growth/100:DEFAULTS.growth/100;
  const feeRate=Number.isFinite(opts.feeRate)&&opts.feeRate>=0?opts.feeRate:0;
  const feeMonths=Number.isInteger(opts.feeMonths)&&opts.feeMonths>0?opts.feeMonths:DEFAULTS.feeMonths;

  const extras=new Map(),rates=new Map();
  for(const e of opts.events||[]){
    if(!e||!Number.isInteger(e.month)||e.month<1||e.month>m)continue;
    if(e.type==='rate'&&Number.isInteger(e.apr)&&e.apr>=0&&e.apr<=RATE_MAX)rates.set(e.month,e.apr);
    else if(e.type==='payoff')extras.set(e.month,Infinity);
    else if(e.type==='prepay'&&Number.isInteger(e.amount)&&e.amount>0)extras.set(e.month,(extras.get(e.month)||0)+e.amount);
  }

  const yearOf=i=>Math.floor((i-grace-1)/12);
  let rate=aprUnits,balance=p,seg=null,replan=true;
  const rows=[];let totalInterest=0,totalPayment=0,totalExtra=0,totalFee=0,negative=false;

  function plan(i){
    const r=rate/RATE_DIV,nLeft=m-i+1,prev=seg;
    if(method==='principal'){
      if(mode==='term'&&prev&&prev.fixed)return {start:i,b0:balance,n:nLeft,fixed:prev.fixed};
      return {start:i,b0:balance,n:nLeft,fixed:mode==='term'?Math.max(1,Math.round(balance/nLeft)):0};
    }
    if(method==='graduated'){
      let sum=0,disc=1;
      for(let j=i;j<=m;j++){disc/=1+r;sum+=Math.pow(1+growth,yearOf(j))*disc;}
      return {a0:balance/sum};
    }
    const fresh=r>0?Math.round(balance*r/(-Math.expm1(-nLeft*Math.log1p(r)))):Math.round(balance/nLeft);
    if(mode==='term'&&prev&&prev.pay){
      const interest=interestWon(balance,rate);
      if(prev.pay>interest)return {pay:prev.pay};
    }
    return {pay:Math.max(1,fresh)};
  }

  for(let i=1;i<=m&&balance>0;i++){
    if(rates.has(i)){rate=rates.get(i);replan=true;}
    const interest=interestWon(balance,rate);
    let principal=0;
    if(i===m)principal=balance;
    else if(method!=='bullet'&&i>grace){
      if(replan||!seg){seg=plan(i);replan=false;}
      if(method==='principal'){
        if(seg.fixed)principal=balance-seg.fixed<seg.fixed/50?balance:seg.fixed;
        else{const k=i-seg.start+1;principal=balance-(seg.b0-Math.round(seg.b0*k/seg.n));}
      }else if(method==='graduated'){
        principal=Math.round(seg.a0*Math.pow(1+growth,yearOf(i)))-interest;
      }else principal=seg.pay-interest;
    }
    principal=Math.min(balance,principal);
    if(principal<0)negative=true;
    let next=balance-principal;
    const payment=principal+interest;
    let extra=0,fee=0;
    if(extras.has(i)&&next>0){
      extra=Math.min(next,extras.get(i));
      fee=Math.round(extra*feeRate/100*Math.max(0,feeMonths-i)/feeMonths);
      next-=extra;replan=true;
    }
    rows.push({month:i,payment,principal,interest,extra,fee,balance:next,apr:rate});
    totalInterest+=interest;totalPayment+=payment;totalExtra+=extra;totalFee+=fee;balance=next;
  }
  const regular=method==='bullet'&&rows.length>1?rows.slice(0,-1):rows;
  return {
    rows,first:rows[0].payment,last:rows.at(-1).payment,
    maxPay:Math.max(...regular.map(r=>r.payment)),
    firstYear:rows.slice(0,12).reduce((s,r)=>s+r.payment,0)*(12/Math.min(12,rows.length)),
    totalInterest,totalPayment,totalExtra,totalFee,
    total:p+totalInterest+totalFee,grace,months:rows.length,term:m,negative
  };
}

/* 월 납입 상한(또는 연간 상환 상한)을 넘지 않는 최대 원금 */
function maxPrincipal(limit,aprUnits,m,method,grace,opts={},by='maxPay'){
  if(!(limit>0))return 0;
  const pick=z=>by==='firstYear'?z.firstYear:z.maxPay;
  let lo=0,hi=MAX_AMOUNT;
  const probe=simulate(hi,aprUnits,m,method,grace,opts);
  if(!probe)return null;
  if(pick(probe)<=limit)return MAX_AMOUNT;
  while(hi-lo>100){
    const mid=Math.floor((lo+hi)/2);
    const z=simulate(mid,aprUnits,m,method,grace,opts);
    if(pick(z)<=limit)lo=mid;else hi=mid;
  }
  return Math.floor(lo/10000)*10000;
}

/* 회차 → 연도별 합계 */
function yearly(rows){
  const out=[];
  for(const r of rows){
    const y=Math.ceil(r.month/12);
    const o=out[y-1]||(out[y-1]={year:y,payment:0,principal:0,interest:0,extra:0,fee:0,balance:0,months:0});
    o.payment+=r.payment;o.principal+=r.principal;o.interest+=r.interest;o.extra+=r.extra;o.fee+=r.fee;o.balance=r.balance;o.months++;
  }
  return out;
}

/* 공유 링크용 이벤트 직렬화: p12_1000 (만원) · f36 · r24_4.5 */
function encodeEvents(list){
  return list.map(e=>e.type==='payoff'?`f${e.month}`:e.type==='rate'?`r${e.month}_${e.raw}`:`p${e.month}_${e.raw}`).join('~');
}
function decodeEvents(s){
  const out=[];
  for(const part of String(s||'').split('~').slice(0,MAX_EVENTS)){
    const mt=/^([pfr])(\d{1,3})(?:_([\d.,]{1,22}))?$/.exec(part);
    if(!mt)continue;
    out.push({type:mt[1]==='f'?'payoff':mt[1]==='r'?'rate':'prepay',month:mt[2],raw:mt[3]||''});
  }
  return out;
}

if(typeof module!=='undefined'&&module.exports)module.exports={METHOD,amountOf,rateOf,termOf,graceOf,percentOf,interestWon,simulate,maxPrincipal,yearly,encodeEvents,decodeEvents,parseScaled,MAX_AMOUNT,MAX_MONTHS};

if(typeof document!=='undefined'){
  const $=id=>document.getElementById(id);
  const val=id=>$(id).value;
  const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const STORE='loan-interest-inputs-v3',HISTORY='loan-interest-history-v1';
  let suites=null,base=null,show=12,view='month',periodUnit=12,amountUnit=10000,lastChosen='',restoring=false,ctx=null;

  const er=(el,on)=>{if(typeof el==='string')el=$(el);on?el.setAttribute('aria-invalid','true'):el.removeAttribute('aria-invalid');};
  const current=()=>document.querySelector('input[name=method]:checked').value;
  const modeNow=()=>document.querySelector('input[name=mode]:checked').value;

  /* ---------- 중도상환·금리변동 행 ---------- */
  const evList=$('events');
  function addEvent(data={}){
    if(evList.children.length>=MAX_EVENTS){$('event-status').textContent=`최대 ${MAX_EVENTS}개까지 넣을 수 있어요.`;return null;}
    const row=document.createElement('div');row.className='ev-row';
    const n=evList.children.length+1;
    row.innerHTML=`<select class="ev-type" aria-label="${n}번째 변경 종류"><option value="prepay">추가 상환</option><option value="payoff">전액 상환</option><option value="rate">금리 변경</option></select>
      <div class="group suffix"><input class="ev-month" type="text" inputmode="numeric" maxlength="3" autocomplete="off" aria-label="${n}번째 변경 회차"><span aria-hidden="true">회차</span></div>
      <div class="group suffix ev-val"><input class="ev-value" type="text" inputmode="decimal" maxlength="14" autocomplete="off" aria-label="${n}번째 변경 금액"><span aria-hidden="true">만원</span></div>
      <button type="button" class="ev-del" aria-label="${n}번째 변경 삭제">삭제</button>`;
    row.querySelector('.ev-type').value=['prepay','payoff','rate'].includes(data.type)?data.type:'prepay';
    row.querySelector('.ev-month').value=data.month??'';
    row.querySelector('.ev-value').value=data.raw??'';
    evList.append(row);syncEventRow(row);
    return row;
  }
  function syncEventRow(row){
    const t=row.querySelector('.ev-type').value,box=row.querySelector('.ev-val'),inp=row.querySelector('.ev-value');
    box.hidden=t==='payoff';
    box.querySelector('span').textContent=t==='rate'?'%':'만원';
    inp.setAttribute('aria-label',inp.getAttribute('aria-label').replace(/금액|금리$/,t==='rate'?'금리':'금액'));
  }
  function eventRows(){
    return [...evList.children].map(row=>({row,type:row.querySelector('.ev-type').value,month:row.querySelector('.ev-month').value.trim(),raw:row.querySelector('.ev-value').value.trim()}));
  }
  function readEvents(m){
    const events=[],bad=[];
    for(const e of eventRows()){
      const mi=e.row.querySelector('.ev-month'),vi=e.row.querySelector('.ev-value');
      er(mi,false);er(vi,false);
      if(e.month===''&&(e.type==='payoff'||e.raw===''))continue;
      const month=parseScaled(e.month,1);
      const okMonth=month!==null&&month>=1&&(m===null||month<=m);
      if(!okMonth){er(mi,true);bad.push(`변경 회차는 1~${m??MAX_MONTHS} 사이 정수로 넣어 주세요.`);continue;}
      if(e.type==='payoff'){events.push({type:'payoff',month,raw:''});continue;}
      if(e.type==='rate'){
        const apr=rateOf(e.raw);
        if(apr===null){er(vi,true);bad.push('변경 금리는 0~100%로 넣어 주세요.');continue;}
        events.push({type:'rate',month,apr,raw:e.raw});continue;
      }
      const amount=amountOf(e.raw,10000);
      if(!amount){er(vi,true);bad.push('추가 상환 금액은 만원 단위로 넣어 주세요.');continue;}
      events.push({type:'prepay',month,amount,raw:e.raw});
    }
    return {events,bad:[...new Set(bad)]};
  }

  /* ---------- persistence ---------- */
  function snapshot(){
    return {amount:val('amount'),amountUnit:+val('amount-unit'),apr:val('apr'),term:val('term'),termUnit:+val('term-unit'),
      grace:val('grace'),method:current(),growth:val('growth'),mode:modeNow(),feeRate:val('fee-rate'),feeMonths:val('fee-months'),
      events:eventRows().map(({type,month,raw})=>({type,month,raw}))};
  }
  function saveInputs(){
    if(restoring)return;
    try{localStorage.setItem(STORE,JSON.stringify(snapshot()));}catch{}
  }
  function apply(data){
    restoring=true;
    const str=v=>typeof v==='string';
    if(str(data.amount))$('amount').value=data.amount;
    if([1,10000].includes(data.amountUnit)){$('amount-unit').value=String(data.amountUnit);amountUnit=data.amountUnit;}
    if(str(data.apr))$('apr').value=data.apr;
    if(str(data.term))$('term').value=data.term;
    if([1,12].includes(data.termUnit)){$('term-unit').value=String(data.termUnit);periodUnit=data.termUnit;}
    $('grace').value=str(data.grace)?data.grace:'0';
    if(METHOD[data.method])document.querySelector(`input[name=method][value="${data.method}"]`).checked=true;
    $('growth').value=str(data.growth)&&data.growth!==''?data.growth:String(DEFAULTS.growth);
    document.querySelector(`input[name=mode][value="${data.mode==='term'?'term':'payment'}"]`).checked=true;
    $('fee-rate').value=str(data.feeRate)&&data.feeRate!==''?data.feeRate:String(DEFAULTS.feeRate);
    $('fee-months').value=str(data.feeMonths)&&data.feeMonths!==''?data.feeMonths:String(DEFAULTS.feeMonths);
    evList.replaceChildren();
    for(const e of Array.isArray(data.events)?data.events.slice(0,MAX_EVENTS):[])if(e&&typeof e==='object')addEvent({type:e.type,month:String(e.month??''),raw:String(e.raw??'')});
    if(evList.children.length)$('advanced').open=true;
    restoring=false;
  }
  function loadInputs(){
    let data=null;
    try{data=JSON.parse(localStorage.getItem(STORE)||'null')||JSON.parse(localStorage.getItem('loan-interest-inputs-v2')||'null');}catch{}
    const q=new URLSearchParams(location.search);
    if(q.has('amount')||q.has('apr')||q.has('term')){
      data={amount:q.get('amount')??'',amountUnit:q.get('unit')==='1'?1:10000,apr:q.get('apr')??'',
        term:q.get('term')??'',termUnit:q.get('termUnit')==='12'?12:1,grace:q.get('grace')??'0',
        method:METHOD[q.get('method')]?q.get('method'):'annuity',growth:q.get('growth')??'',
        mode:q.get('mode')==='term'?'term':'payment',feeRate:q.get('fee')??'',feeMonths:q.get('feeMonths')??'',
        events:decodeEvents(q.get('ev'))};
    }
    if(!data||typeof data!=='object')return false;
    apply(data);return true;
  }

  /* ---------- 결과 ---------- */
  function drawSchedule(z,method){
    const hasExtra=z.totalExtra>0||z.totalFee>0;
    $('schedule-head-row').innerHTML=(view==='year'?'<th scope="col">연차</th>':'<th scope="col">회차</th>')+'<th scope="col">납입액</th><th scope="col">원금</th><th scope="col">이자</th>'+(hasExtra?'<th scope="col">추가 상환</th>':'')+'<th scope="col">남은 원금</th>';
    const src=view==='year'?yearly(z.rows):z.rows;
    const all=document.body.classList.contains('printing');
    const rows=all?src:src.slice(0,show);
    $('table-caption').textContent=METHOD[method].name+(z.grace?` · 거치 ${z.grace}개월`:'')+` · ${z.months}개월`+(view==='year'?' · 연도별 합계':' 예상표');
    $('schedule-body').innerHTML=rows.map(r=>{
      const label=view==='year'?`${r.year}년차`:`${r.month}회`;
      const rateMark=view==='month'&&z.rows[r.month-2]&&z.rows[r.month-2].apr!==r.apr?` <span class="pill">${r.apr/RATE_SCALE}%</span>`:'';
      return `<tr${r.extra?' class="has-extra"':''}><th scope="row">${label}${rateMark}</th><td data-label="납입액">${NUM.format(r.payment)}</td><td data-label="원금">${NUM.format(r.principal)}</td><td data-label="이자">${NUM.format(r.interest)}</td>${hasExtra?`<td data-label="추가 상환">${r.extra?NUM.format(r.extra)+(r.fee?`<small>수수료 ${NUM.format(r.fee)}</small>`:''):'–'}</td>`:''}<td data-label="남은 원금">${NUM.format(r.balance)}</td></tr>`;
    }).join('');
    const shown=Math.min(rows.length,src.length),remaining=src.length-shown,unit=view==='year'?'년':'회';
    $('schedule-count').textContent=`전체 ${src.length}${unit} 중 ${shown}${unit} 표시`;
    $('more').hidden=remaining<=0;$('all').hidden=remaining<=12;
    if(remaining>0)$('more').textContent=`다음 ${Math.min(remaining,12)}${unit} 보기`;
  }

  function drawChart(z){
    const data=yearly(z.rows).map(y=>({...y,principal:Math.max(0,y.principal+y.extra)}));
    const W=Math.max(320,$('chart').clientWidth||640),H=230,pad={l:56,r:8,t:12,b:26};
    const iw=W-pad.l-pad.r,ih=H-pad.t-pad.b;
    const maxV=Math.max(1,...data.map(d=>d.principal+d.interest));
    const step=niceStep(maxV/4),top=Math.ceil(maxV/step)*step;
    const y=v=>pad.t+ih-v/top*ih;
    const slot=iw/data.length,bw=Math.max(2,Math.min(28,slot*0.66));
    let g='';
    for(let v=0;v<=top+1;v+=step)g+=`<line x1="${pad.l}" x2="${W-pad.r}" y1="${y(v)}" y2="${y(v)}" class="grid${v===0?' base':''}"/><text x="${pad.l-6}" y="${y(v)+4}" class="ax" text-anchor="end">${axisLabel(v)}</text>`;
    const every=Math.ceil(data.length/Math.max(1,Math.floor(iw/42)));
    let bars='';
    data.forEach((d,i)=>{
      const cx=pad.l+slot*i+slot/2,x=cx-bw/2;
      const hp=d.principal/top*ih,hi=d.interest/top*ih,gap=hp>0&&hi>0?2:0;
      const yb=pad.t+ih;
      const r=Math.min(4,bw/2);
      if(hi>0)bars+=topRounded(x,yb-hp-hi,bw,Math.max(0,hi-gap),hp>0?r:r,'s-int');
      if(hp>0)bars+=hi>0?`<rect x="${x}" y="${yb-hp}" width="${bw}" height="${hp}" class="s-pri"/>`:topRounded(x,yb-hp,bw,hp,r,'s-pri');
      bars+=`<rect x="${pad.l+slot*i}" y="${pad.t}" width="${slot}" height="${ih}" class="hit" data-i="${i}" tabindex="-1"/>`;
      if(i%every===0||i===data.length-1&&data.length<=12)bars+=`<text x="${cx}" y="${H-8}" class="ax" text-anchor="middle">${d.year}년</text>`;
    });
    $('chart').innerHTML=`<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="연도별 원금과 이자 납입 막대그래프. 자세한 숫자는 상환 스케줄의 연도별 보기에서 확인할 수 있어요.">${g}${bars}</svg><div id="tip" class="tip" hidden></div>`;
    $('chart').dataset.points=JSON.stringify(data.map(d=>[d.year,d.principal,d.interest,d.months]));
    const ratio=z.total?Math.round(z.totalInterest/(p0()+z.totalInterest)*1000)/10:0;
    $('chart-note').textContent=`총 납입 ${manwon(p0()+z.totalInterest)} 중 이자가 ${manwon(z.totalInterest)}(${ratio}%)예요.`+(z.negative?' 체증식 초반에는 납입액이 이자보다 작아 원금이 잠시 늘어나는 달이 있어요.':'');
  }
  const p0=()=>ctx?ctx.p:0;
  function niceStep(raw){const e=Math.pow(10,Math.floor(Math.log10(raw||1)));for(const k of [1,2,2.5,5,10])if(raw<=k*e)return k*e;return 10*e;}
  function axisLabel(v){if(v>=1e8)return (Math.round(v/1e7)/10)+'억';if(v>=1e4)return NUM.format(Math.round(v/1e4))+'만';return NUM.format(v);}
  function topRounded(x,yTop,w,h,r,cls){
    r=Math.min(r,h,w/2);
    return `<path class="${cls}" d="M${x},${yTop+h}V${yTop+r}Q${x},${yTop} ${x+r},${yTop}H${x+w-r}Q${x+w},${yTop} ${x+w},${yTop+r}V${yTop+h}Z"/>`;
  }
  function showTip(i,evt){
    const pts=JSON.parse($('chart').dataset.points||'[]'),d=pts[i];if(!d)return;
    const tip=$('tip');
    tip.innerHTML=`<strong>${d[0]}년차</strong>${d[3]<12?` (${d[3]}개월)`:''}<br><i class="k s-pri"></i>원금 ${won(d[1])}<br><i class="k s-int"></i>이자 ${won(d[2])}<br>합계 ${won(d[1]+d[2])}`;
    tip.hidden=false;
    const box=$('chart').getBoundingClientRect(),hit=evt.target.getBoundingClientRect();
    let left=hit.left-box.left+hit.width/2-tip.offsetWidth/2;
    left=Math.max(0,Math.min(box.width-tip.offsetWidth,left));
    tip.style.left=left+'px';tip.style.top='4px';
    $('chart').querySelectorAll('.hit').forEach(h=>h.classList.toggle('on',+h.dataset.i===i));
  }

  function result(method){
    if(!suites)return;
    const z=suites[method];
    const max=Math.max(1,...Object.values(suites).map(r=>r.totalInterest));
    $('method-tag').textContent=METHOD[method].name;
    $('primary-caption').textContent=z.grace?'예상 첫 달 납입금 (거치 중 이자만)':'예상 첫 달 납입금';
    $('primary').textContent=won(z.first);
    let note=METHOD[method].note;
    if(method==='graduated')note+=` 체증률 연 ${ctx.growth}% 기준.`;
    $('primary-note').textContent=note;
    $('last-pay').textContent=won(z.last);
    $('max-pay').textContent=won(z.maxPay);
    $('avg-pay').textContent=won(Math.round(z.totalPayment/z.rows.length));
    $('total-interest').textContent=won(z.totalInterest);
    $('total-paid').textContent=won(z.total);
    $('fee-row').hidden=!z.totalFee;$('total-fee').textContent=won(z.totalFee);
    $('end-row').hidden=z.months===z.term;$('end-month').textContent=`${z.months}개월 (${z.term-z.months}개월 단축)`;
    $('print-cond').textContent='조건: '+conditionText()+(ctx.events.length?' · 변경 '+ctx.events.map(e=>e.type==='payoff'?`${e.month}회차 전액 상환`:e.type==='rate'?`${e.month}회차부터 ${e.raw}%`:`${e.month}회차 ${e.raw}만원 상환`).join(', '):'');
    $('metrics').hidden=false;
    // 중도상환 효과
    const b=base&&base[method];
    if(b&&ctx.events.length){
      const saved=b.totalInterest-z.totalInterest,net=saved-z.totalFee;
      $('effect').hidden=false;
      $('effect').innerHTML=`<strong>변경 반영 효과</strong> 없을 때 총이자 ${won(b.totalInterest)} → ${won(z.totalInterest)}. `+
        (saved>=0?`이자 ${won(saved)} 절약`:`이자 ${won(-saved)} 증가`)+(z.totalFee?`, 수수료 ${won(z.totalFee)} 빼면 <b>${net>=0?'순절약 '+won(net):'순손해 '+won(-net)}</b>`:'')+'.';
    }else $('effect').hidden=true;

    $('compare-grid').innerHTML=Object.keys(METHOD).map(k=>{
      const x=suites[k],selected=k===method;
      return `<article class="card${selected?' selected':''}"><h3>${METHOD[k].name}</h3><p class="scale-label">총이자 비교</p><div class="scale" aria-hidden="true"><span style="width:${(x.totalInterest/max*100).toFixed(1)}%"></span></div><dl><div><dt>총이자</dt><dd>${won(x.totalInterest)}</dd></div><div><dt>첫 달</dt><dd>${won(x.first)}</dd></div><div><dt>마지막 달</dt><dd>${won(x.last)}</dd></div><div><dt>최대 월 납입</dt><dd>${won(x.maxPay)}</dd></div></dl><button type="button" data-choose="${k}" aria-label="${METHOD[k].name} 상환표 보기" aria-pressed="${selected}">${selected?'상환표 표시 중':'이 방식의 상환표'}</button></article>`;
    }).join('');
    const best=Object.keys(METHOD).reduce((a,b2)=>suites[a].totalInterest<=suites[b2].totalInterest?a:b2);
    const d=z.totalInterest-suites[best].totalInterest;
    if(d>0){
      const firstDiff=suites[best].first-z.first;
      const firstTxt=firstDiff>0?`첫 달은 ${won(firstDiff)} 더`:(firstDiff<0?`첫 달은 ${won(-firstDiff)} 덜`:'첫 달은 같은 금액을');
      $('compare-note').textContent=`총이자가 가장 적은 건 ${METHOD[best].name}이에요. 선택한 ${METHOD[method].name}보다 ${won(d)} 적지만 ${firstTxt} 내요.`;
      $('tradeoff').innerHTML=`<strong>${METHOD[best].name}</strong>이 총이자 ${won(d)} 적지만, <strong>첫 달 납입은 ${firstDiff===0?'같아요':won(Math.abs(firstDiff))+(firstDiff>0?' 더 내요':' 덜 내요')}.</strong>`;
    }else{
      const second=Object.keys(METHOD).filter(k=>k!==method).sort((a,b2)=>suites[a].totalInterest-suites[b2].totalInterest)[0];
      const diffFirst=suites[second].first-z.first;
      $('compare-note').textContent=`${METHOD[method].name}의 총이자가 네 방식 중 가장 적어요. 다만 첫 달·마지막 달 부담은 카드마다 달라요.`;
      $('tradeoff').innerHTML=`<strong>${METHOD[method].name}</strong>이 총이자 가장 적음 · 첫 달 ${won(z.first)}`+(diffFirst<0?` <strong>(${METHOD[second].name}보다 ${won(-diffFirst)} 더)</strong>`:diffFirst>0?` <strong>(${METHOD[second].name}보다 ${won(diffFirst)} 적게)</strong>`:'');
    }
    $('tradeoff').hidden=false;
    drawSchedule(z,method);
    drawChart(z);
    limits();
    renderEnhancements();
  }

  /* ---------- 한도: 월 납입 가능액 역산 · DSR ---------- */
  function limits(){
    if(!ctx){$('reverse-out').textContent='위에서 금리와 기간을 먼저 넣어 주세요.';$('dsr-out').textContent='';return;}
    const method=current(),opts={growth:ctx.growth};
    const budget=amountOf(val('budget'),10000);
    er('budget',budget===null&&val('budget').trim()!=='');
    if(budget){
      if(method==='bullet'&&ctx.r===0){$('reverse-out').textContent='0% 만기일시는 매달 이자가 없어 월 납입액으로 한도를 정할 수 없어요.';$('use-reverse').hidden=true;}
      else{
        const mp=maxPrincipal(budget,ctx.r,ctx.m,method,ctx.g,opts);
        ctx.reverse=mp;
        $('reverse-out').innerHTML=`월 ${won(budget)} 이하로 갚으려면 <b>최대 ${manwon(mp)}</b>까지 빌릴 수 있어요. (${METHOD[method].name} · 연 ${ctx.rRaw}% · ${ctx.m}개월${method==='bullet'?' · 만기 원금 별도':''}${method==='graduated'?' · 가장 큰 마지막 해 납입 기준':''})`;
        $('use-reverse').hidden=!mp;
      }
    }else{$('reverse-out').textContent='월 납입 가능액을 넣으면 같은 금리·기간으로 빌릴 수 있는 최대 금액을 계산해요.';$('use-reverse').hidden=true;}

    const income=amountOf(val('income'),10000),other=val('other-debt').trim()===''?0:amountOf(val('other-debt'),10000);
    er('income',income===null&&val('income').trim()!=='');er('other-debt',other===null);
    if(!income||other===null||!suites){$('dsr-out').textContent='연소득을 넣으면 이 대출의 첫 1년 원리금으로 DSR을 계산해요.';$('dsr-bar').hidden=true;return;}
    const z=suites[method],annual=Math.round(z.firstYear)+other,dsr=annual/income*100;
    const cap=v=>maxPrincipal(income*v-other,ctx.r,ctx.m,method,ctx.g,opts,'firstYear');
    const bank=cap(0.4),second=cap(0.5);
    const lvl=dsr<=40?'ok':dsr<=50?'warn':'over';
    $('dsr-bar').hidden=false;
    $('dsr-fill').style.width=Math.min(100,dsr/60*100)+'%';$('dsr-fill').dataset.lvl=lvl;
    $('dsr-out').innerHTML=`연간 원리금 ${won(annual)} ÷ 연소득 ${won(income)} = <b>DSR ${dsr.toFixed(1)}%</b> `+
      `<span class="badge ${lvl}">${lvl==='ok'?'✓ 은행 40% 이내':lvl==='warn'?'! 은행 40% 초과 · 2금융 50% 이내':'✕ 2금융 50%도 초과'}</span><br>`+
      `같은 조건에서 DSR 40%까지는 약 <b>${manwon(bank||0)}</b>, 50%까지는 약 <b>${manwon(second||0)}</b> 빌릴 수 있어요.`;
  }

  function fail(msg){
    suites=null;base=null;ctx=null;
    $('primary-caption').textContent='예상 첫 달 납입금';
    $('primary').textContent='조건을 입력해 주세요';
    $('primary-note').textContent=msg;
    $('metrics').hidden=true;$('effect').hidden=true;$('tradeoff').hidden=true;
    for(const id of ['compare','schedule','chart-sec'])$(id).hidden=true;
    $('compare-note').textContent='';limits();renderEnhancements();
  }

  function render(resetShow=false,notice=''){
    const p=amountOf(val('amount'),+val('amount-unit')),
          r=rateOf(val('apr')),
          m=termOf(val('term'),+val('term-unit')),
          g=val('grace').trim()===''?0:graceOf(val('grace')),
          growth=percentOf(val('growth'),20),
          feeRate=percentOf(val('fee-rate'),10),
          feeMonths=parseScaled(val('fee-months'),1),
          key=current();
    const bad=[];
    for(const [id,ok,label] of [
      ['amount',p,'대출금액은 0원~1조 원(원 단위)으로 입력하세요.'],
      ['apr',r,'연 이자율은 0~100%(소수 네 자리 이하)로 입력하세요.'],
      ['term',m,'기간은 정수로 최대 600개월(50년)까지 입력하세요.'],
      ['grace',g,'거치기간은 0~120개월 사이 정수로 입력하세요.'],
      ['growth',growth,'체증률은 연 0~20%로 입력하세요.'],
      ['fee-rate',feeRate,'중도상환수수료율은 0~10%로 입력하세요.'],
      ['fee-months',feeMonths!==null&&feeMonths>=1&&feeMonths<=600?feeMonths:null,'수수료 면제 기간은 1~600개월로 입력하세요.']
    ]){
      const needs=ok===null&&val(id).trim()!=='';
      er(id,needs);if(needs)bad.push(label);
    }
    const graceTooLong=g!==null&&m!==null&&g>=m;
    if(graceTooLong){er('grace',true);bad.push('거치기간은 전체 기간보다 짧아야 해요. 원금을 갚는 회차가 최소 1회 필요해요.');}
    const ev=readEvents(m);bad.push(...ev.bad);
    $('invalid').hidden=!bad.length&&!notice;
    $('invalid').textContent=[...bad,notice].filter(Boolean).join(' ');
    $('amount-read').textContent=p===null?'입력한 금액이 원 단위로 표시돼요.':`${won(p)} (${manwon(p)})`;
    $('method-tag').textContent=METHOD[key].name;
    $('growth-field').hidden=key!=='graduated';
    $('event-count').textContent=ev.events.length?`${ev.events.length}건 반영 중`:'';
    if(p===null||r===null||m===null||g===null||graceTooLong){fail('대출금액·연 이자율·기간이 모두 필요해요.');return;}
    if(resetShow||lastChosen!==key)show=12;
    lastChosen=key;
    $('download-status').textContent='';$('copy-status').textContent='';
    const opts={events:ev.events,mode:modeNow(),growth:growth??DEFAULTS.growth,feeRate:feeRate??0,feeMonths:feeMonths&&feeMonths<=600?feeMonths:DEFAULTS.feeMonths};
    ctx={p,r,m,g,rRaw:val('apr'),growth:opts.growth,events:ev.events,opts};
    suites=Object.fromEntries(Object.keys(METHOD).map(k=>[k,simulate(p,r,m,k,g,opts)]));
    base=ev.events.length?Object.fromEntries(Object.keys(METHOD).map(k=>[k,simulate(p,r,m,k,g,{growth:opts.growth})])):null;
    for(const id of ['compare','schedule','chart-sec'])$(id).hidden=false;
    result(key);
  }

  /* ---------- 기록 ---------- */
  function history(){try{const h=JSON.parse(localStorage.getItem(HISTORY)||'[]');return Array.isArray(h)?h:[];}catch{return [];}}
  function drawHistory(){
    const h=history();
    $('history-list').innerHTML=h.length?h.map((x,i)=>`<li><div><strong>${esc(x.title)}</strong><span class="small">${esc(x.summary)}</span></div><div class="hist-btn"><button type="button" data-load="${i}">불러오기</button><button type="button" data-drop="${i}" aria-label="${esc(x.title)} 삭제">삭제</button></div></li>`).join(''):'<li class="empty small">아직 저장한 계산이 없어요. 결과 옆 ‘계산 저장’을 눌러 보세요.</li>';
    $('history-clear').hidden=!h.length;
  }
  function conditionText(){
    const unit=+val('amount-unit')===10000?'만원':'원';
    return `${val('amount')}${unit} · 연 ${val('apr')}% · ${val('term')}${+val('term-unit')===12?'년':'개월'}`+(+val('grace')?` · 거치 ${val('grace')}개월`:'');
  }

  /* ---------- events ---------- */
  function update(e){
    const t=e.target;
    if(t.matches('input')&&t.name!=='method'&&t.name!=='mode')$('sample-label').textContent='';
    if(t.matches('.ev-type'))syncEventRow(t.closest('.ev-row'));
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
  $('loan-form').addEventListener('change',e=>{if(e.target.matches('select,input[type=radio]'))update(e);});
  $('loan-form').addEventListener('submit',e=>{e.preventDefault();render(true);});
  $('example').addEventListener('click',()=>{
    apply({amount:'10000',amountUnit:10000,apr:'5',term:'20',termUnit:12,grace:'0',method:current(),events:[]});
    $('advanced').open=false;$('sample-label').textContent='예시 입력';render(true);saveInputs();
  });
  $('clear').addEventListener('click',()=>{
    for(const id of ['amount','apr','term'])$(id).value='';
    $('grace').value='0';evList.replaceChildren();
    $('sample-label').textContent='';render(true);$('amount').focus();saveInputs();
  });
  $('term-presets').addEventListener('click',e=>{
    const b=e.target.closest('[data-term]');if(!b)return;
    $('term').value=b.dataset.term;$('term-unit').value='1';periodUnit=1;
    $('sample-label').textContent='';render(true);saveInputs();
  });
  $('amount-presets').addEventListener('click',e=>{
    const b=e.target.closest('[data-add]');if(!b)return;
    const unit=+val('amount-unit'),now=amountOf(val('amount'),unit)??0;
    const next=b.dataset.add==='0'?0:Math.min(MAX_AMOUNT,now+(+b.dataset.add)*10000);
    $('amount').value=String(next/unit);
    $('sample-label').textContent='';render(true);saveInputs();
  });
  $('rate-step').addEventListener('click',e=>{
    const b=e.target.closest('[data-step]');if(!b)return;
    const now=rateOf(val('apr'))??0,next=Math.max(0,Math.min(RATE_MAX,now+(+b.dataset.step)*RATE_SCALE));
    $('apr').value=String(Math.round(next/RATE_SCALE*10000)/10000);
    $('sample-label').textContent='';render(true);saveInputs();
  });
  $('add-event').addEventListener('click',()=>{
    const m=termOf(val('term'),+val('term-unit'));
    const row=addEvent({type:'prepay',month:String(Math.min(12,m||12)),raw:''});
    if(row){row.querySelector('.ev-value').focus();$('event-status').textContent='';}
    render(true);saveInputs();
  });
  evList.addEventListener('click',e=>{
    const b=e.target.closest('.ev-del');if(!b)return;
    b.closest('.ev-row').remove();$('event-status').textContent='삭제했어요.';$('add-event').focus();
    render(true);saveInputs();
  });
  document.querySelectorAll('[data-loan-example]').forEach(button=>button.addEventListener('click',()=>{
    const kind=button.dataset.loanExample;
    const preset={
      compare:{amount:'2000',apr:'6',term:'36',termUnit:1,grace:'0',method:'annuity'},
      maturity:{amount:'4000',apr:'4.8',term:'12',termUnit:1,grace:'0',method:'bullet'},
      grace:{amount:'3000',apr:'5.2',term:'5',termUnit:12,grace:'12',method:'annuity'},
      prepay:{amount:'30000',apr:'4.2',term:'30',termUnit:12,grace:'0',method:'annuity',events:[{type:'prepay',month:'24',raw:'5000'},{type:'rate',month:'61',raw:'3.6'}]}
    }[kind]||{};
    apply({amountUnit:10000,events:[],...preset,mode:modeNow(),growth:val('growth'),feeRate:val('fee-rate'),feeMonths:val('fee-months')});
    if(kind==='prepay')$('advanced').open=true;
    $('sample-label').textContent='활용 예시';render(true);saveInputs();$('result-title').focus();
  }));
  $('compare-grid').addEventListener('click',e=>{
    const btn=e.target.closest('[data-choose]');
    if(!btn||!suites)return;
    const k=btn.dataset.choose;
    document.querySelector(`input[name=method][value="${k}"]`).checked=true;
    $('growth-field').hidden=k!=='graduated';
    lastChosen=k;show=12;result(k);saveInputs();$('schedule-title').focus();
  });
  $('more').addEventListener('click',()=>{
    if(!suites)return;
    const z=suites[current()],was=show;show+=12;drawSchedule(z,current());
    const firstNew=$('schedule-body').children[was];firstNew?.setAttribute('tabindex','-1');firstNew?.focus();
  });
  $('all').addEventListener('click',()=>{if(!suites)return;show=Infinity;drawSchedule(suites[current()],current());});
  $('view-toggle').addEventListener('click',e=>{
    const b=e.target.closest('[data-view]');if(!b||!suites)return;
    view=b.dataset.view;show=12;
    $('view-toggle').querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));
    drawSchedule(suites[current()],current());
  });
  $('chart').addEventListener('pointermove',e=>{const h=e.target.closest('.hit');if(h)showTip(+h.dataset.i,e);});
  $('chart').addEventListener('pointerleave',()=>{$('tip')&&($('tip').hidden=true);$('chart').querySelectorAll('.hit.on').forEach(h=>h.classList.remove('on'));});
  $('chart').addEventListener('click',e=>{const h=e.target.closest('.hit');if(h)showTip(+h.dataset.i,e);});
  let resizeTimer=0;
  window.addEventListener('resize',()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>{if(suites)drawChart(suites[current()]);},150);});

  $('csv').addEventListener('click',()=>{
    if(!suites)return;
    const key=current(),z=suites[key];
    const head=['회차,납입액(원),원금(원),이자(원),추가 상환(원),중도상환수수료(원),남은 원금(원),적용 연이율(%)'];
    const body=z.rows.map(r=>[r.month,r.payment,r.principal,r.interest,r.extra,r.fee,r.balance,r.apr/RATE_SCALE].join(','));
    const meta=[`# 대출이자 계산기 · ${METHOD[key].name}`,`# ${conditionText().replace(/,/g,'')}`,`# 총이자,${z.totalInterest},중도상환수수료,${z.totalFee},총상환액,${z.total}`];
    const csv=[...meta,...head,...body].join('\r\n');
    const u=URL.createObjectURL(new Blob(['\uFEFF'+csv],{type:'text/csv;charset=utf-8'}));
    const a=document.createElement('a');a.href=u;a.download='대출상환표-'+METHOD[key].name+'.csv';document.body.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(u),1000);
    $('download-status').textContent='예상 상환표 '+z.rows.length+'회를 내려받았어요.';
  });
  $('print').addEventListener('click',()=>{if(suites)window.print();});
  window.addEventListener('beforeprint',()=>{document.body.classList.add('printing');if(suites)drawSchedule(suites[current()],current());});
  window.addEventListener('afterprint',()=>{document.body.classList.remove('printing');if(suites)drawSchedule(suites[current()],current());});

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
  function summaryText(){
    const lines=['대출이자 계산기 결과',`조건: ${conditionText()}`];
    if(ctx.events.length)lines.push('변경: '+ctx.events.map(e=>e.type==='payoff'?`${e.month}회차 전액 상환`:e.type==='rate'?`${e.month}회차부터 연 ${e.raw}%`:`${e.month}회차 ${e.raw}만원 추가 상환`).join(', '));
    lines.push('');
    for(const k of Object.keys(METHOD)){
      const z=suites[k];
      lines.push(`${METHOD[k].name}: 첫 달 ${won(z.first)} · 마지막 달 ${won(z.last)} · 총이자 ${won(z.totalInterest)}${z.totalFee?` · 수수료 ${won(z.totalFee)}`:''} · 총상환 ${won(z.total)}`);
    }
    lines.push('','월 단위 이자 가정. 실제 금액은 금융사 상환표로 확인하세요.');
    return lines.join('\n');
  }
  function shareUrl(){
    const q=new URLSearchParams({amount:val('amount'),unit:String(+val('amount-unit')),apr:val('apr'),term:val('term'),termUnit:String(+val('term-unit')),grace:val('grace'),method:current()});
    if(current()==='graduated'||val('growth')!==String(DEFAULTS.growth))q.set('growth',val('growth'));
    if(ctx&&ctx.events.length){
      q.set('ev',encodeEvents(ctx.events));
      if(modeNow()==='term')q.set('mode','term');
      q.set('fee',val('fee-rate'));q.set('feeMonths',val('fee-months'));
    }
    return location.origin+location.pathname+'?'+q.toString();
  }
  $('copy').addEventListener('click',()=>{
    if(!suites){$('copy-status').textContent='먼저 대출 조건을 입력해 주세요.';return;}
    copyText(summaryText(),'네 방식 결과를 복사했어요.');
  });
  $('share').addEventListener('click',async()=>{
    if(!suites){$('copy-status').textContent='먼저 대출 조건을 입력해 주세요.';return;}
    const url=shareUrl();
    if(typeof navigator.share==='function'&&matchMedia('(pointer:coarse)').matches){
      try{await navigator.share({title:'대출이자 계산 결과',text:`${conditionText()} · ${METHOD[current()].name} 총이자 ${won(suites[current()].totalInterest)}`,url});$('copy-status').textContent='공유 창을 열었어요.';return;}
      catch(err){if(err&&err.name==='AbortError')return;}
    }
    copyText(url,'현재 조건 링크를 복사했어요. 카카오톡 등에 붙여넣으세요.');
  });
  $('save').addEventListener('click',()=>{
    if(!suites){$('copy-status').textContent='먼저 대출 조건을 입력해 주세요.';return;}
    const z=suites[current()],h=history();
    const title=`${manwon(ctx.p)} · ${METHOD[current()].name}`;
    h.unshift({title,summary:`${conditionText()}${ctx.events.length?` · 변경 ${ctx.events.length}건`:''} · 총이자 ${won(z.totalInterest)}`,data:snapshot(),at:Date.now()});
    try{localStorage.setItem(HISTORY,JSON.stringify(h.slice(0,20)));$('copy-status').textContent='이 브라우저에 저장했어요. 아래 ‘저장한 계산’에서 다시 불러올 수 있어요.';}
    catch{$('copy-status').textContent='저장 공간이 막혀 있어 저장하지 못했어요.';}
    drawHistory();
  });
  $('history-list').addEventListener('click',e=>{
    const l=e.target.closest('[data-load]'),d=e.target.closest('[data-drop]');
    const h=history();
    if(l&&h[+l.dataset.load]){apply(h[+l.dataset.load].data);$('sample-label').textContent='저장한 계산';render(true);saveInputs();$('result-title').focus();}
    if(d){h.splice(+d.dataset.drop,1);try{localStorage.setItem(HISTORY,JSON.stringify(h));}catch{}drawHistory();$('history-title').focus();}
  });
  $('history-clear').addEventListener('click',()=>{try{localStorage.removeItem(HISTORY);}catch{}drawHistory();});
  $('limit-form').addEventListener('input',limits);
  $('limit-form').addEventListener('submit',e=>{e.preventDefault();limits();});
  $('use-reverse').addEventListener('click',()=>{
    if(!ctx||!ctx.reverse)return;
    $('amount').value=String(ctx.reverse/10000);$('amount-unit').value='10000';amountUnit=10000;
    $('sample-label').textContent='';render(true);saveInputs();$('result-title').focus();
  });

  /* ---------- 금리 비교·스트레스 테스트·방식 가이드·실제 납입 기록 (main 업그레이드에서 가져옴) ---------- */
  const leQuery=id=>$(id).value;
  const moneyDelta=n=>(n>0?'+':n<0?'−':'')+won(Math.abs(n));
  const rateLabel=n=>(n/RATE_SCALE).toLocaleString('ko-KR',{maximumFractionDigits:4})+'%';
  const output=(id,html)=>{$(id).innerHTML=html;}; // 고정 문구와 검증·서식된 숫자만
  const statsOf=z=>({first:z.first,peak:Math.max(...z.rows.map(x=>x.payment)),average:Math.round(z.totalPayment/z.rows.length),interest:z.totalInterest});
  function mainParams(){return ctx?{p:ctx.p,r:ctx.r,m:ctx.m,g:ctx.g,method:current()}:null;}
  function scenario(q,r){return simulate(q.p,r,q.m,q.method,q.g,{growth:ctx.growth});}
  function scenarioCard(z,r,base,delta){
    const f=statsOf(z),b=statsOf(base);
    return '<div class="le-scenario'+(delta===0?' base':'')+'"><strong>'+rateLabel(r)+(delta===0?' (기준)':' ('+(delta>0?'+':'−')+rateLabel(Math.abs(delta))+'p)')+'</strong>'+
      '<span>첫 달 '+won(f.first)+'</span><span>최대 월 '+won(f.peak)+' ('+moneyDelta(f.peak-b.peak)+')</span>'+
      '<span>총이자 '+won(f.interest)+' ('+moneyDelta(f.interest-b.interest)+')</span></div>';
  }
  function renderEnhancements(){
    const q=mainParams();
    const a=rateOf(leQuery('le-rate-a')),b=rateOf(leQuery('le-rate-b'));
    if(q&&a!==null&&b!==null){
      const x=statsOf(scenario(q,a)),y=statsOf(scenario(q,b));
      output('le-compare-out','<p>'+METHOD[q.method].name+' · '+rateLabel(a)+' → '+rateLabel(b)+'</p>'+
        '<p>첫 달 '+won(x.first)+' → '+won(y.first)+' ('+moneyDelta(y.first-x.first)+')</p>'+
        '<p>최대 월 '+won(x.peak)+' → '+won(y.peak)+' ('+moneyDelta(y.peak-x.peak)+')</p>'+
        '<p>총이자 '+won(x.interest)+' → '+won(y.interest)+' <strong>('+moneyDelta(y.interest-x.interest)+')</strong></p>');
    }else $('le-compare-out').textContent=q?'금리 두 개를 0~100% 범위에서 입력해 주세요.':'먼저 위 대출 조건을 입력해 주세요.';
    if(q){
      const base=scenario(q,q.r);
      const steps=[-10000,-5000,-2500,0,2500,5000,10000];
      const cards=steps.filter(d=>q.r+d>=0&&q.r+d<=RATE_MAX).map(d=>scenarioCard(scenario(q,q.r+d),q.r+d,base,d));
      output('le-stress-out','<p>'+METHOD[q.method].name+' · 중도상환·금리 변경 없이 계산 · 만기일시의 최대 월 납입액에는 만기 원금이 포함돼요.</p><div class="le-scenarios">'+cards.join('')+'</div>');
      const impact=[-10000,0,10000].filter(d=>q.r+d>=0&&q.r+d<=RATE_MAX).map(d=>scenarioCard(scenario(q,q.r+d),q.r+d,base,d));
      output('le-impact-out','<div class="le-scenarios">'+impact.join('')+'</div>');
    }else for(const id of ['le-stress-out','le-impact-out'])$(id).textContent='먼저 위 대출 조건을 입력해 주세요.';
    const answers=[1,2,3].map(n=>document.querySelector('input[name=le-q'+n+']:checked')?.value);
    if(answers.every(Boolean)){
      let k,reason;
      if(answers[0]==='yes'&&answers[2]==='yes'){k='principal';reason='초기 납입액과 총이자를 함께 비교해 보세요.';}
      else if(answers[1]==='yes'&&answers[2]==='no'){k='bullet';reason='만기 원금을 실제로 마련할 수 있는지 확인하고, 만기 납입액과 총이자를 비교하세요.';}
      else if(answers[0]==='no'&&answers[2]==='no'){k='graduated';reason='초기 부담을 낮추는 대신 해마다 납입액이 늘고 총이자가 커지는 점을 함께 보세요.';}
      else{k='annuity';reason='초기 부담과 일정한 납입 계획을 우선 비교해 보세요.';}
      const z=q&&suites?suites[k]:null;
      output('le-guide-out','<strong>먼저 비교할 방식: '+METHOD[k].name+'</strong><p>'+reason+'</p>'+
        (z?'<p>현재 조건: 첫 달 '+won(z.first)+' · 최대 월 '+won(statsOf(z).peak)+' · 총이자 '+won(z.totalInterest)+'</p>':'')+
        '<p class="small">실제 적합성은 소득·지출·다른 부채·약정 조건에 따라 달라집니다.</p>');
    }else $('le-guide-out').textContent='세 질문에 답해 주세요.';
  }

  const PAY_LOG='loan-interest-payments-v1';
  const validMonth=s=>typeof s==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(s);
  function readPayLog(){
    try{const data=JSON.parse(localStorage.getItem(PAY_LOG)||'[]');return Array.isArray(data)?data.filter(x=>x&&validMonth(x.month)&&Number.isSafeInteger(x.amount)&&x.amount>=0&&x.amount<=MAX_AMOUNT).slice(0,120):[];}catch{return [];}
  }
  function writePayLog(rows){try{localStorage.setItem(PAY_LOG,JSON.stringify(rows));return true;}catch{return false;}}
  function drawPayLog(){
    const list=$('le-hist-list'),rows=readPayLog().sort((a,b)=>b.month.localeCompare(a.month));list.replaceChildren();
    if(!rows.length){list.textContent='아직 기록이 없어요.';return;}
    const total=document.createElement('p');total.textContent=rows.length+'개월 · 저장된 납입 합계 '+won(rows.reduce((s,x)=>s+x.amount,0));list.append(total);
    const max=Math.max(1,...rows.map(x=>x.amount));
    rows.forEach(x=>{
      const row=document.createElement('div');row.className='le-hist-row';
      const label=document.createElement('span');label.textContent=x.month+' · '+won(x.amount);
      const del=document.createElement('button');del.type='button';del.textContent='삭제';del.setAttribute('aria-label',x.month+' 기록 삭제');
      del.addEventListener('click',()=>{if(writePayLog(readPayLog().filter(r=>r.month!==x.month))){$('le-hist-status').textContent='기록을 삭제했어요.';drawPayLog();}else $('le-hist-status').textContent='삭제할 수 없어요. 브라우저 저장 설정을 확인하세요.';});
      const bar=document.createElement('div');bar.className='le-hist-bar';bar.setAttribute('aria-hidden','true');
      const fill=document.createElement('span');fill.style.width=(x.amount/max*100)+'%';bar.append(fill);
      row.append(label,del,bar);list.append(row);
    });
  }
  $('le-hist-save').addEventListener('click',()=>{
    const month=leQuery('le-hist-month'),amount=amountOf(leQuery('le-hist-amount'),1);
    if(!validMonth(month)||amount===null){$('le-hist-status').textContent='월과 금액(0원 이상)을 확인해 주세요.';return;}
    const rows=readPayLog().filter(r=>r.month!==month);
    if(rows.length>=120){$('le-hist-status').textContent='최대 120개월을 저장할 수 있어요. 이전 기록을 삭제해 주세요.';return;}
    rows.push({month,amount});
    if(!writePayLog(rows)){$('le-hist-status').textContent='저장할 수 없어요. 브라우저 저장 설정을 확인하세요.';return;}
    $('le-hist-status').textContent='이 기기에 저장했어요. 같은 월은 덮어씁니다.';drawPayLog();
  });
  const today=new Date();
  $('le-hist-month').value=today.getFullYear()+'-'+String(today.getMonth()+1).padStart(2,'0');
  drawPayLog();
  $('loan-enhance').addEventListener('input',renderEnhancements);
  $('loan-enhance').addEventListener('change',renderEnhancements);

  $('loan-image').addEventListener('click',()=>{
    const q=mainParams();if(!q||!suites){$('copy-status').textContent='먼저 대출 조건을 입력해 주세요.';return;}
    const z=suites[q.method],f=statsOf(z);
    const canvas=document.createElement('canvas');canvas.width=1200;canvas.height=850;
    const c2=canvas.getContext('2d');if(!c2){$('copy-status').textContent='이미지를 생성할 수 없어요.';return;}
    c2.fillStyle='#121820';c2.fillRect(0,0,1200,850);c2.fillStyle='#172830';c2.fillRect(44,44,1112,762);
    const line=(text,x,y,size,color,weight='500')=>{c2.font=weight+' '+size+'px "Malgun Gothic", "Apple SD Gothic Neo", sans-serif';c2.fillStyle=color;c2.fillText(text,x,y,1080);};
    line('대출이자 계산 결과',80,115,44,'#a5ebd1','700');
    line(METHOD[q.method].name+' · 연 '+rateLabel(q.r)+' · '+q.m+'개월 · 거치 '+q.g+'개월'+(ctx.events.length?' · 변경 '+ctx.events.length+'건':''),80,174,30,'#b7c5d5');
    line('대출 원금 '+won(q.p),80,229,34,'#eff4fa','700');
    [['첫 달 납입',won(f.first)],['최대 월 납입',won(f.peak)],['총이자',won(f.interest)+(z.totalFee?' (+수수료 '+won(z.totalFee)+')':'')],['총상환액',won(z.total)]].forEach(([k,v],i)=>{
      const y=310+i*102;line(k,80,y,26,'#b7c5d5');line(v,80,y+47,40,'#eff4fa','700');
    });
    line('월 단위 이자 가정 · 실제 상환액은 금융사 약정 확인',80,751,25,'#b7c5d5');
    line('sw391011-png.github.io/loan-interest/',80,786,22,'#a5ebd1');
    canvas.toBlob(blob=>{
      if(!blob){$('copy-status').textContent='이미지를 생성할 수 없어요.';return;}
      const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='대출이자-계산결과.png';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
      $('copy-status').textContent='결과 이미지를 내려받았어요.';
    },'image/png');
  });

  const restored=loadInputs();
  render(true);
  drawHistory();
  if(!restored)$('sample-label').textContent='예시 입력';
}
