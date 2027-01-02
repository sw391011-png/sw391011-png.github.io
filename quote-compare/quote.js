'use strict';

const F=[
  ['ladder','사다리차'],
  ['elev','엘리베이터 사용료'],
  ['aircon','에어컨 분리·설치'],
  ['disassemble','가구 분해·조립'],
  ['dispose','폐기물 처리'],
  ['weekend','주말·야간 할증'],
  ['pack','포장·자재'],
  ['install','가전 분리·설치'],
  ['carry','층수·장거리 운반'],
  ['tax','부가세 등 세금'],
  ['other','기타 비용']
];
const STD=['ladder','elev','aircon','disassemble','dispose','weekend'];
const C={unknown:'미확인',included:'기본가에 포함',fixed:'확정 추가',possible:'조건부 추가',na:'해당 없음'};
const money=v=>v===null?'미입력':new Intl.NumberFormat('ko-KR').format(v)+'원';
const digits=v=>String(v??'').replace(/[^\d]/g,'').slice(0,10);
const parseMoney=v=>{
  const d=digits(v);
  if(d==='')return null;
  const n=Number(d);
  return Number.isSafeInteger(n)&&n<=9999999999?n:null;
};
const feeOf=(q,k)=>{const f=q&&q.fees&&q.fees[k];return Array.isArray(f)?f:['unknown',''];};

/* 견적 계산: 확정 금액(known)과 조건부 최대(upper)를 분리 */
function calc(q, depositPct=0){
  const base=parseMoney(q.base);
  let fixed=0,possible=0;
  const missing=[],conditional=[],invalid=[];
  for(const [k,n] of F){
    const [status,amount]=feeOf(q,k);
    const m=parseMoney(amount);
    if(!Object.hasOwn(C,status)||status==='unknown'){missing.push(n);continue;}
    if(status==='fixed'){
      if(m===null)missing.push(n); else fixed+=m;
      continue;
    }
    if(status==='possible'){
      if(m===null)invalid.push(n);
      else{possible+=m;conditional.push(n);}
      continue;
    }
  }
  if(base===null)missing.unshift('기본가');
  const known=base===null?null:base+fixed;
  const upper=base===null?null:base+fixed+possible;
  let deposit=null, depositSrc='', depositWarning='';
  if(known!==null){
    const explicit=q&&q.deposit!==undefined&&q.deposit!==''?parseMoney(q.deposit):null;
    const pct=Number(depositPct)||0;
    if(explicit!==null){
      deposit=explicit; depositSrc='직접 입력';
      if(deposit>known)depositWarning='입력한 계약금이 확인된 금액보다 큽니다. 계약 조건을 확인하세요.';
    }
    else if(pct>0&&pct<=100){ deposit=Math.round(known*pct/100); depositSrc='확정 기준 금액의 '+pct+'%'; }
  }
  const balance=deposit!==null&&known!==null&&!depositWarning?known-deposit:null;
  const stdChecked=STD.filter(k=>{
    const [status,amount]=feeOf(q,k);
    return ['included','na'].includes(status)||(['fixed','possible'].includes(status)&&parseMoney(amount)!==null);
  }).length;
  return {base,fixed,possible,known,upper,missing,conditional,invalid,deposit,depositSrc,depositWarning,balance,stdChecked,stdTotal:STD.length};
}

// Recommend a cheapest quote only if all quotes are comparable and its
// entered worst-case amount is strictly below every other confirmed amount.
function rankOf(quotes){
  const ready=quotes.map((q,i)=>{const z=calc(q);return {i,known:z.known,upper:z.upper,complete:!z.missing.length&&!z.invalid.length};});
  if(ready.length<2)return {best:-1,tied:false,complete:false,reason:'few'};
  if(ready.some(x=>!x.complete||x.known===null))return {best:-1,tied:false,complete:false,reason:'incomplete'};
  const winner=ready.find(x=>ready.every(y=>y.i===x.i||x.upper<y.known));
  if(winner)return {best:winner.i,tied:false,complete:true,reason:'winner'};
  const min=Math.min(...ready.map(x=>x.known));
  const tied=ready.filter(x=>x.known===min&&x.upper===min).length>=2;
  return {best:-1,tied,complete:true,reason:tied?'tie':'overlap'};
}

if(typeof module==='object'&&module.exports)module.exports={F,C,calc,money,parseMoney,rankOf,digits};

if(typeof document!=='undefined'){
  const K='move-quote-compare-v2', OLD='move-quote-compare-v1';
  const $=id=>document.getElementById(id);
  const E=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const blankQuote=(name='')=>({id:String(Date.now())+Math.random().toString(36).slice(2),name,base:'',deposit:'',fees:Object.fromEntries(F.map(([k])=>[k,['unknown','']]))});
  const blankCond=()=>({date:'',from:'',to:'',size:'',elev:'',deposit:''});
  let quotes=[], conditions=blankCond(), sample=false, opened=new Set(), viewMode='auto';

  /* ---------- 저장 / 복원 ---------- */
  (function restore(){
    let v=null;
    try{v=JSON.parse(localStorage.getItem(K)||'null');}catch{}
    if(!v){try{const o=JSON.parse(localStorage.getItem(OLD)||'null');if(Array.isArray(o?.quotes))v={quotes:o.quotes,sample:!!o.sample};}catch{}}
    if(!v)return;
    if(Array.isArray(v.quotes)){
      quotes=v.quotes.filter(x=>x&&x.id).slice(0,8).map(q=>({
        id:String(q.id),name:typeof q.name==='string'?q.name.slice(0,60):'',base:digits(q.base),deposit:digits(q.deposit),
        fees:Object.fromEntries(F.map(([k])=>{
          const f=Array.isArray(q.fees?.[k])?q.fees[k]:['unknown',''];
          return [k,[Object.hasOwn(C,f[0])?f[0]:'unknown',digits(f[1])]];
        }))
      }));
    }
    if(v.conditions&&typeof v.conditions==='object'){
      conditions={...blankCond(),...Object.fromEntries(Object.entries(v.conditions).filter(([k,vv])=>k in blankCond()&&typeof vv==='string'))};
    }
    sample=!!v.sample;
  })();
  if(!quotes.length)quotes=[blankQuote()];
  opened.add(quotes[0].id);

  let saveTimer=null;
  function save(){
    try{
      localStorage.setItem(K,JSON.stringify({quotes,conditions,sample}));
      $('save-status').textContent='이 브라우저에 저장됨';
    }catch{$('save-status').textContent='브라우저 저장을 사용할 수 없어요. 내려받기로 보관하세요.';}
  }
  function saveSoon(){clearTimeout(saveTimer);saveTimer=setTimeout(save,400);}

  const title=(q,i)=>((q.name||'').trim())||'업체 '+(i+1);

  /* ---------- 공통 조건 ---------- */
  function condText(){
    const c=conditions, parts=[];
    if(c.date)parts.push(c.date);
    const way=[c.from,c.to].filter(Boolean).join(' → ');
    if(way)parts.push(way);
    if(c.size)parts.push(c.size);
    if(c.elev)parts.push('엘리베이터 '+c.elev);
    return parts.join(' · ');
  }
  function condSentence(){const t=condText();return t?`${t} 조건으로 이사 견적을 요청드립니다. 같은 조건에서 기본가에 포함되는 항목과 추가로 발생할 수 있는 비용을 나눠서 알려주세요.`:'조건을 입력하면 업체에 보낼 문장이 만들어져요.';}
  function renderCond(){
    $('c-date').value=conditions.date;$('c-from').value=conditions.from;$('c-to').value=conditions.to;
    $('c-size').value=conditions.size;$('c-elev').value=conditions.elev;
    if($('c-deposit'))$('c-deposit').value=conditions.deposit||'';
    $('cond-line').textContent=condSentence();
  }
  const depPct=()=>Number(conditions.deposit)||0;

  /* ---------- 비교 결과 ---------- */
  function summary(){
    $('mode').textContent=sample?'가상 예시 · 실제 가격 아님':'내 견적';
    const n=quotes.length;
    const {best,tied,reason}=rankOf(quotes);
    const notes={
      few:'업체를 두 곳 이상 입력하면 견적을 나란히 비교할 수 있어요.',
      incomplete:'미확인 항목이 있어 최저가 판단을 보류합니다. 아래 확인 질문으로 비용을 맞춰 주세요.',
      overlap:'조건부 추가비에 따라 가장 저렴한 업체가 바뀔 수 있어요. 최저가 판단을 보류합니다.',
      tie:'입력된 비용 기준으로 최저 금액이 같은 업체가 있습니다.',
      winner:'입력된 조건부 비용까지 더해도 다른 업체의 확인된 금액보다 낮은 견적을 표시해요.'
    };
    $('compare-note').textContent=notes[reason];
    const asks=[];
    const pct=depPct();
    const showTable=viewMode==='table'||(viewMode==='auto'&&quotes.length>=3);
    $('summary').hidden=showTable;
    $('compareTable').hidden=!showTable;
    if($('viewTable')){$('viewTable').setAttribute('aria-pressed',String(viewMode==='table'));$('viewCards').setAttribute('aria-pressed',String(viewMode==='cards'));}
    $('summary').innerHTML=quotes.map((q,i)=>{
      const z=calc(q,pct),name=title(q,i);
      const unknown=[...z.missing,...z.invalid];
      if(unknown.length)asks.push(`${name}: ${unknown.join(', ')}의 포함 여부와 실제 추가비는 얼마인가요?`);
      if(z.conditional.length)asks.push(`${name}: ${z.conditional.join(', ')} 추가비가 적용되는 정확한 조건은 무엇인가요?`);
      if(z.depositWarning)asks.push(`${name}: ${z.depositWarning}`);
      const isBest=i===best&&!tied;
      return `<article class="result${isBest?' best':''}">
        <h3>${E(name)}${isBest?` <span class="best-badge">입력 조건에서 최저</span>`:''}</h3>
        <span class="small">${unknown.length?'확인된 금액만 · 미확인 '+unknown.length+'개':'확정 기준 금액'}</span>
        <strong class="money">${E(money(z.known))}</strong>
        <dl>
          <dt>확정 추가비(입력분)</dt><dd>${money(z.fixed)}</dd>
          <dt>조건부 추가비(입력분)</dt><dd>${z.conditional.length?money(z.possible):'입력 없음'}</dd>
          <dt>조건부까지 모두 발생하면</dt><dd>${(z.conditional.length&&z.upper!==null)?money(z.upper):'계산할 조건부 단가 없음'}</dd>
          <dt>계약금${z.depositSrc?' ('+E(z.depositSrc)+')':''}</dt><dd>${z.deposit!==null?money(z.deposit):(pct||q.deposit?'계산할 확정 금액 없음':'계약금 비율 미선택')}</dd>
          <dt>잔금 (확정 기준 − 계약금)</dt><dd>${z.balance!==null?money(z.balance):'—'}</dd>
          ${z.depositWarning?`<dt>계약금 확인</dt><dd>${E(z.depositWarning)}</dd>`:''}
        </dl>
        <div class="std-row" aria-label="표준 추가비 6항목 확인">${STD.map(k=>{const [st,am]=feeOf(q,k);const n=F.find(x=>x[0]===k)[1];const cls=st==='unknown'||(['fixed','possible'].includes(st)&&parseMoney(am)===null)?'wait':(st==='na'||st==='included'?'no':'ok');const txt=st==='unknown'?'미확인':(st==='na'?'해당 없음':(st==='included'?'포함':C[st]+' '+money(parseMoney(am))));return `<span class="std-chip ${cls}">${E(n.split('·')[0].trim())} ${E(txt)}</span>`;}).join('')}</div>
        <p class="missing">${unknown.length?'미확인 '+unknown.length+'개 · '+E(unknown.join(', ')):'모든 기본 항목의 확인 상태를 입력했어요.'} · 표준 6항목 ${z.stdChecked}/${z.stdTotal} 확인</p>
      </article>`;
    }).join('');
    renderCompareTable(best,tied,pct);
    $('questions').innerHTML=(asks.length?asks:['예약금·취소 조건과 견적서에 적힌 작업 범위를 문서로 남겨 주실 수 있나요?']).map(a=>'<li>'+E(a)+'</li>').join('');
    $('add').disabled=quotes.length>=8;
    $('add').textContent=quotes.length>=8?'업체는 8곳까지':'+ 업체 추가';
  }

  /* ---------- 3곳 이상 표 비교 ---------- */
  function renderCompareTable(best,tied,pct){
    const box=$('compareTable'); if(!box) return;
    const calcAll=quotes.map((q,i)=>({q,i,z:calc(q,pct),name:title(q,i)}));
    const head='<thead><tr><th scope="col">항목</th>'+calcAll.map(x=>`<th scope="col" class="${x.i===best&&!tied?'best':''}">${E(x.name)}${x.i===best&&!tied?' 🏆':''}</th>`).join('')+'</tr></thead>';
    const cell=(fn,cls='')=>'<tr'+(cls?' class="'+cls+'"':'')+'><th scope="row">'+fn.row+'</th>'+calcAll.map(x=>`<td class="${(x.i===best&&!tied?'best ':'')+cls}">${fn.cell(x)}</td>`).join('')+'</tr>';
    const rows=[];
    rows.push(cell({row:'기본가',cell:x=>money(x.z.base)}));
    for(const [k,n] of F){
      rows.push(cell({row:n,cell:x=>{const [st,am]=feeOf(x.q,k);if(st==='unknown')return '<span class="st-possible">미확인</span>';if(st==='included')return '<span class="st-included">포함</span>';if(st==='na')return '<span class="st-na">해당 없음</span>';return '<span class="'+(st==='possible'?'st-possible':'')+'">'+E(C[st]+' '+money(parseMoney(am)))+'</span>';}}));
    }
    rows.push(cell({row:'확정 추가비 합계',cell:x=>money(x.z.fixed)}));
    rows.push(cell({row:'확정 기준 금액',cell:x=>money(x.z.known),cls:'row-big'}));
    rows.push(cell({row:'조건부 추가비',cell:x=>x.z.conditional.length?money(x.z.possible):'없음'}));
    rows.push(cell({row:'입력된 조건부까지',cell:x=>x.z.conditional.length&&x.z.upper!==null?money(x.z.upper):'—'}));
    rows.push(cell({row:'계약금'+(pct?' ('+pct+'%)':''),cell:x=>x.z.deposit!==null?money(x.z.deposit):'—'}));
    rows.push(cell({row:'잔금',cell:x=>x.z.balance!==null?money(x.z.balance):'—',cls:'row-big'}));
    rows.push(cell({row:'미확인 항목',cell:x=>{const u=[...x.z.missing,...x.z.invalid];return u.length?u.length+'개':'없음';}}));
    rows.push(cell({row:'계약금 확인',cell:x=>x.z.depositWarning?E(x.z.depositWarning):'—'}));
    box.innerHTML='<table class="cmp-table">'+head+'<tbody>'+rows.join('')+'</tbody></table>';
  }
  if($('viewTable'))$('viewTable').addEventListener('click',()=>{viewMode='table';summary();});
  if($('viewCards'))$('viewCards').addEventListener('click',()=>{viewMode='cards';summary();});

  /* ---------- 견적 입력 ---------- */
  function draw(){
    $('quotes').innerHTML=quotes.map((q,i)=>`
      <details class="quote" data-id="${E(q.id)}" ${opened.has(q.id)?'open':''}>
        <summary>${E(title(q,i))}</summary>
        <div class="quote-body">
          <div class="base">
            <label>업체 이름<input data-field="name" value="${E(q.name)}" maxlength="60" placeholder="예: 한결이사"></label>
            <label>기본가 (원)<input data-field="base" inputmode="numeric" maxlength="10" value="${E(q.base)}" placeholder="예: 450000"></label>
            <label>계약금 (원, 비우면 비율 적용)<input data-field="deposit" inputmode="numeric" maxlength="10" value="${E(q.deposit||'')}" placeholder="예: 50000"></label>
          </div>
          ${F.map(([k,n])=>{
            const [s,m]=feeOf(q,k);
            return `<div class="row">
              <div class="line-label">${n}</div>
              <label><span>포함 여부</span><select aria-label="${n} 포함 여부" data-item="${k}" data-side="0">${Object.entries(C).map(([a,b])=>`<option value="${a}" ${s===a?'selected':''}>${b}</option>`).join('')}</select></label>
              <label><span>추가비 (원)</span><input aria-label="${n} 추가비" data-item="${k}" data-side="1" inputmode="numeric" maxlength="10" value="${E(m)}" ${['fixed','possible'].includes(s)?'':'disabled'} placeholder="${['fixed','possible'].includes(s)?'금액 입력':'입력 불필요'}"></label>
            </div>`;
          }).join('')}
          <button data-delete type="button" class="del">이 업체 빼기</button>
        </div>
      </details>`).join('');
    summary();
  }

  const qFor=t=>quotes.find(q=>q.id===t.closest('details')?.dataset.id);

  $('quotes').addEventListener('toggle',e=>{
    if(e.target.matches('details')){
      if(e.target.open)opened.add(e.target.dataset.id);else opened.delete(e.target.dataset.id);
    }
  },true);

  $('quotes').addEventListener('input',e=>{
    const t=e.target,q=qFor(t);
    if(!q)return;
    if(t.dataset.field){
      if(t.dataset.field==='base'||t.dataset.field==='deposit'){
        const d=digits(t.value);
        if(t.value!==d)t.value=d;
        q[t.dataset.field]=d;
      }else{
        q.name=t.value.slice(0,60);
        t.closest('details').querySelector('summary').textContent=title(q,quotes.indexOf(q));
      }
    }else if(t.dataset.item){
      const [s,m]=feeOf(q,t.dataset.item);
      if(t.dataset.side==='0'){
        q.fees[t.dataset.item]=[t.value,m];
        const a=t.closest('.row').querySelector('input');
        a.disabled=!['fixed','possible'].includes(t.value);
        a.placeholder=a.disabled?'입력 불필요':'금액 입력';
      }else{
        const d=digits(t.value);
        if(t.value!==d)t.value=d;
        q.fees[t.dataset.item]=[s,d];
      }
    }else return;
    summary();saveSoon();
  });

  $('quotes').addEventListener('change',e=>{if(e.target.matches('select'))summary();saveSoon();});

  $('quotes').addEventListener('click',e=>{
    if(!e.target.matches('[data-delete]'))return;
    const q=qFor(e.target);
    if(!q)return;
    if(quotes.length>1&&!confirm(title(q,quotes.indexOf(q))+' 견적을 지울까요?'))return;
    quotes=quotes.filter(x=>x!==q);
    if(!quotes.length){quotes=[blankQuote()];opened.add(quotes[0].id);}
    draw();save();$('add').focus();
  });

  $('add').onclick=()=>{
    if(quotes.length>=8)return;
    const q=blankQuote();quotes.push(q);opened.add(q.id);draw();save();
    const box=document.querySelector(`[data-id="${q.id}"]`);
    box.open=true;
    box.querySelector('input')?.focus();
    box.scrollIntoView({block:'nearest'});
  };

  $('sample').onclick=()=>{
    const dirty=quotes.some(q=>q.name||q.base||Object.values(q.fees).some(f=>f[0]!=='unknown'));
    if(!sample&&dirty&&!confirm('입력한 비교를 가상 예시로 바꿀까요? 먼저 내려받아 보관할 수 있어요.'))return;
    const a=blankQuote('예시 A 업체'),b=blankQuote('예시 B 업체');
    a.base='420000';b.base='475000';
    a.fees.ladder=['fixed','65000'];a.fees.pack=['included',''];a.fees.install=['possible','25000'];
    a.fees.carry=['na',''];a.fees.dispose=['na',''];a.fees.tax=['included',''];a.fees.other=['na',''];
    b.fees.ladder=['included',''];b.fees.pack=['included',''];b.fees.install=['possible','30000'];b.fees.tax=['included',''];
    const c3=blankQuote('예시 C 업체');
    c3.base='398000';
    c3.fees.ladder=['fixed','80000'];c3.fees.elev=['na',''];c3.fees.aircon=['included',''];c3.fees.disassemble=['included',''];
    c3.fees.dispose=['possible','40000'];c3.fees.weekend=['fixed','60000'];c3.fees.pack=['included',''];c3.fees.install=['na',''];c3.fees.carry=['na',''];c3.fees.tax=['included',''];c3.fees.other=['na',''];
    b.fees.elev=['na',''];b.fees.aircon=['included',''];b.fees.disassemble=['included',''];b.fees.dispose=['na',''];b.fees.weekend=['na',''];b.fees.other=['na',''];
    a.deposit='50000';
    quotes=[a,b,c3];opened=new Set([a.id]);sample=true;
    conditions={date:'',from:'서울 마포구',to:'경기 성남시',size:'투룸',elev:'없음',deposit:'20'};
    renderCond();draw();save();
  };

  $('reset').onclick=()=>{
    if(!confirm('현재 견적을 지우고 새 비교를 시작할까요?'))return;
    quotes=[blankQuote()];sample=false;conditions=blankCond();
    opened=new Set([quotes[0].id]);renderCond();draw();save();
  };

  /* 공통 조건 입력 */
  for(const [id,key] of [['c-date','date'],['c-from','from'],['c-to','to'],['c-size','size'],['c-elev','elev'],['c-deposit','deposit']]){
    $(id).addEventListener('input',()=>{conditions[key]=$(id).value;renderCond();if(key==='deposit')summary();saveSoon();});
    $(id).addEventListener('change',()=>{conditions[key]=$(id).value;renderCond();if(key==='deposit')summary();saveSoon();});
  }

  /* 내보내기 · 복사 */
  function exportText(){
    const lines=[];
    if(sample)lines.push('가상 예시 · 실제 가격 아님');
    const c=condText();
    if(c)lines.push('공통 조건: '+c);
    const {best,tied}=rankOf(quotes);
    const pct=depPct();
    for(const [i,q] of quotes.entries()){
      const z=calc(q,pct),name=title(q,i),unknown=[...z.missing,...z.invalid];
      lines.push('');
      lines.push(`■ ${name}${i===best&&!tied?' (입력 조건에서 최저)':''}`);
      lines.push(`기본가: ${money(z.base)}`);
      lines.push(`확정 기준 금액: ${money(z.known)} (기본가+확정 추가비 ${money(z.fixed)})`);
      if(z.conditional.length)lines.push(`조건부까지 발생 시: ${money(z.upper)} (${z.conditional.join(', ')})`);
      if(z.deposit!==null)lines.push(`계약금: ${money(z.deposit)} (${z.depositSrc}) · 잔금: ${money(z.balance)}`);
      if(z.depositWarning)lines.push(z.depositWarning);
      lines.push(`표준 추가비 6항목 확인: ${z.stdChecked}/${z.stdTotal}`);
      if(unknown.length)lines.push(`미확인: ${unknown.join(', ')}`);
      for(const [k,label] of F){const [st,am]=feeOf(q,k);lines.push(`  · ${label}: ${C[st]}${['fixed','possible'].includes(st)?' '+money(parseMoney(am)):''}`);}
    }
    return lines.join('\n').trim();
  }

  async function copyText(text,msg){
    try{await navigator.clipboard.writeText(text);$('save-status').textContent=msg;return;}
    catch{
      const ta=document.createElement('textarea');ta.value=text;ta.style.position='fixed';ta.style.opacity='0';
      document.body.append(ta);ta.select();
      let ok=false;try{ok=document.execCommand('copy');}catch{}
      ta.remove();$('save-status').textContent=ok?msg:'복사가 막혀 있어요. 비교표 내려받기를 사용하세요.';
    }
  }
  $('copy').onclick=()=>copyText(exportText(),'비교 결과를 복사했어요.');
  $('copy-cond').onclick=()=>copyText(condSentence(),'업체에 보낼 조건 문장을 복사했어요.');

  $('download').onclick=()=>{
    const rows=[['공통 조건',condText()||'미입력',],['업체','항목','상태','금액']];
    const out=[];
    if(sample)out.push(['가상 예시 · 실제 가격 아님','','','']);
    if(condText())out.push(['공통 조건',condText(),'','']);
    const pct=depPct();
    for(const [i,q] of quotes.entries()){
      const n=title(q,i).replace(/[\t\r\n]/g,' '),z=calc(q,pct);
      out.push([n,'기본가',z.base===null?'미입력':'입력',money(z.base)]);
      out.push([n,'확정 기준 금액','미확인 항목 제외',money(z.known)]);
      out.push([n,'조건부까지',z.conditional.length?'입력분':'입력 없음',money(z.upper)]);
      out.push([n,'계약금',z.depositSrc||'—',money(z.deposit)]);
      out.push([n,'잔금',z.depositWarning||'확정 기준 − 계약금',money(z.balance)]);
      for(const [k,label] of F){const [st,am]=feeOf(q,k);out.push([n,label,C[st],['fixed','possible'].includes(st)?money(parseMoney(am)):'—']);}
    }
    const tsv=out.map(r=>r.join('\t')).join('\n');
    const u=URL.createObjectURL(new Blob(['\ufeff'+tsv],{type:'text/tab-separated-values;charset=utf-8'}));
    const a=document.createElement('a');a.href=u;a.download='이사-견적-비교.tsv';document.body.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(u),1000);
    $('save-status').textContent='비교표를 내려받았어요. 엑셀에서 열 수 있어요.';
  };

  $('print').onclick=()=>window.print();

  renderCond();draw();
}
