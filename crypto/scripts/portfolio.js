/* Coinbase-independent, local-only portfolio ledger; no orders, keys, or advice. */
(function (root, factory) {
  'use strict';
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else {
    root.CryptoPortfolio = api;
    if (root.document.readyState === 'loading') root.document.addEventListener('DOMContentLoaded', api.mount, { once: true });
    else api.mount();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';
  const KEY = 'coin.portfolio.v1', LEGACY_HOLDS = 'coin.holds', LEGACY_LEDGER = 'coin.journal';
  const LIMIT = 1000, MAX_HOLDS = 200, BUDGET = 5 * 1024 * 1024;
  const COLORS = ['#F2A93B','#4ADE80','#60A5FA','#F472B6','#A78BFA','#2DD4BF','#F87171','#CBD5E1','#FB923C','#22D3EE'];
  const error = message => { throw Error(message); };
  const uid = () => root.crypto && root.crypto.randomUUID ? root.crypto.randomUUID() : Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
  const text = (s,max=120) => typeof s === 'string' ? s.trim().slice(0,max) : '';
  const escape = s => String(s == null ? '' : s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function symbol(s) {
    s = String(s || '').trim().toUpperCase();
    if (!/^[A-Z0-9]{1,15}$/.test(s)) error('종목 심볼은 영문과 숫자 1~15자만 사용해 주세요.');
    return s;
  }
  function number(v,label,zero=false) {
    if (typeof v !== 'number') {
      const t=String(v==null?'':v).trim();
      if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(t) || t.length>34) error(label+'에 올바른 숫자를 입력해 주세요.');
      v=Number(t);
    }
    if (!Number.isFinite(v) || v<0 || (!zero&&v<=0) || v>1e15) error(label+'은 '+(zero?'0 이상':'0보다 큰')+'의 유효한 숫자여야 합니다.');
    return v === 0 ? 0 : v;
  }
  function kstDate(ms=Date.now()) {
    const d=new Date(ms); if(!Number.isFinite(+d))return '';
    return new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(d);
  }
  function validDate(s) {
    if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s)) error('거래 날짜를 선택해 주세요.');
    const d=new Date(s+'T00:00:00Z');
    if(!Number.isFinite(+d)||d.toISOString().slice(0,10)!==s||s>kstDate()) error('유효한 거래 날짜를 선택해 주세요.');
    return s;
  }
  function stableHolds(arr) {
    const map=new Map();let skipped=0;
    for(const h of Array.isArray(arr)?arr:[]) {
      try {
        if(!h||typeof h!=='object')error('bad');
        const sym=symbol(h.sym ?? h.symbol), qty=number(h.qty??h.quantity,'수량'), avg=number(h.avg??h.averagePrice??0,'평단',true);
        const row={sym,qty,avg,memo:text(h.memo),updatedAt:Number.isFinite(h.updatedAt)?h.updatedAt:0};
        if(map.has(sym)) {
          // A legacy array is keyed by symbol; duplicate entries are ambiguous. Keep the most recent,
          // do not sum potentially repeated manual records.
          skipped++;if(map.get(sym).updatedAt>row.updatedAt)continue;
        }
        map.set(sym,row);
      }catch(e){skipped++;}
    }
    const rows=[...map.values()];
    return {rows:rows.slice(0,MAX_HOLDS),skipped:skipped+Math.max(0,rows.length-MAX_HOLDS)};
  }
  function stableLedger(arr, imported=false) {
    let skipped=0;const ids=new Set();
    const rows=[];
    for(const j of Array.isArray(arr)?arr:[]) {
      try {
        if(!j||typeof j!=='object'||!['buy','sell'].includes(j.side))error('bad');
        const sym=symbol(j.sym??j.symbol),qty=number(j.qty??j.quantity,'수량'),price=number(j.price,'단가');
        let at=Number(j.at);if(!Number.isFinite(at)||at<=0)at=Date.now();
        const date=validDate(j.date||kstDate(at));
        let id=text(j.id,64)||uid();if(ids.has(id))id=uid();ids.add(id);
        const historical=imported||j.imported===true;
        const fee=historical&&j.fee==null?null:number(j.fee??0,'수수료',true);
        if(!Number.isFinite(qty*price))error('bad');
        const realized=!historical&&j.side==='sell'&&typeof j.realized==='number'&&Number.isFinite(j.realized)?j.realized:null;
        const basis=!historical&&Number.isFinite(j.basis)&&j.basis>0?j.basis:null;
        rows.push({id,sym,side:j.side,qty,price,fee,at,date,memo:text(j.memo),basis,realized,imported:historical});
      }catch(e){skipped++;}
    }
    rows.sort((a,b)=>a.date.localeCompare(b.date)||a.at-b.at||a.id.localeCompare(b.id));
    return {rows:rows.slice(-LIMIT),skipped,omitted:Math.max(0,rows.length-LIMIT)};
  }
  function read(storage,key) { const raw=storage.getItem(key);return raw===null?null:JSON.parse(raw); }
  function migrate(holds,journal) {
    const h=stableHolds(holds),j=stableLedger(journal,true);
    return {version:1,holds:h.rows,transactions:j.rows,migratedAt:Date.now(),legacy:{holdingCount:h.rows.length,transactionCount:j.rows.length,skipped:h.skipped+j.skipped,omitted:j.omitted}};
  }
  function validateSaved(o) {
    if(!o||o.version!==1||!Array.isArray(o.holds)||!Array.isArray(o.transactions)||o.holds.length>MAX_HOLDS||o.transactions.length>LIMIT) error('저장 데이터 구조 오류');
    const h=stableHolds(o.holds),j=stableLedger(o.transactions);
    if(h.skipped||j.skipped||j.omitted)error('저장 데이터 검증 실패');
    return {version:1,holds:h.rows,transactions:j.rows,migratedAt:o.migratedAt||0,legacy:o.legacy||{}};
  }
  function write(storage,o) {
    const raw=JSON.stringify(o);
    // Count all keys, using UTF-16 upper bound, including the new candidate. Keep browser limits conservative.
    let bytes=2*(KEY.length+raw.length);
    for(let i=0;i<storage.length;i++){const key=storage.key(i);if(key&&key!==KEY)bytes+=2*(key.length+String(storage.getItem(key)||'').length);}
    if(bytes>=BUDGET)error('브라우저 저장 한도(5MB)가 부족합니다. CSV를 먼저 저장하고 기록을 정리해 주세요.');
    try{storage.setItem(KEY,raw);}catch(e){error('브라우저에 저장할 공간이 부족하거나 접근이 제한되어 있습니다. 변경은 저장되지 않았습니다.');}
    return o;
  }
  function load(storage) {
    const saved=read(storage,KEY);
    if(saved!==null)return validateSaved(saved);
    // Do not replay old trades: legacy journal did not mutate holdings and lacks historical basis/fees.
    // Do not modify either old localStorage key; keep the original as backup.
    const oldH=read(storage,LEGACY_HOLDS),oldJ=read(storage,LEGACY_LEDGER);
    if(oldH!==null&&!Array.isArray(oldH)||oldJ!==null&&!Array.isArray(oldJ))error('기존 보유 기록 형식이 올바르지 않습니다.');
    const o=migrate(oldH,oldJ);write(storage,o);return o;
  }
  function upsertHolding(s,input,replaceSym=null) {
    const h={sym:symbol(input.sym),qty:number(input.qty,'보유 수량'),avg:number(input.avg===''||input.avg==null?0:input.avg,'평균 매수가',true),memo:text(input.memo),updatedAt:Date.now()};
    if(!Number.isFinite(h.qty*h.avg))error('자산 평가 범위를 초과했습니다.');
    if(replaceSym&&replaceSym!==h.sym&&s.holds.some(x=>x.sym===h.sym))error('이미 등록된 종목입니다. 기존 종목을 수정해 주세요.');
    const list=s.holds.filter(x=>x.sym!==(replaceSym||h.sym));if(list.length>=MAX_HOLDS)error('보유 종목은 최대 '+MAX_HOLDS+'개까지 관리할 수 있습니다.');
    return {...s,holds:[...list,h]};
  }
  function removeHolding(s,sym){return {...s,holds:s.holds.filter(h=>h.sym!==symbol(sym))};}
  function applyTrade(s,input,trim=false) {
    const sym=symbol(input.sym),side=input.side;
    if(!['buy','sell'].includes(side))error('매수 또는 매도를 선택해 주세요.');
    const qty=number(input.qty,'거래 수량'),price=number(input.price,'거래 단가'),fee=number(input.fee===''||input.fee==null?0:input.fee,'수수료',true),date=validDate(input.date);
    const current=s.holds.find(h=>h.sym===sym);
    if(!Number.isFinite(qty*price+fee))error('거래 금액이 너무 큽니다.');
    if(s.transactions.length>=LIMIT&&!trim)error('보관 한도에 도달했습니다. CSV 백업 후 계속해 주세요.');
    let holds=s.holds.filter(h=>h.sym!==sym),basis=null,realized=null;
    if(side==='buy'){
      if(!current&&s.holds.length>=MAX_HOLDS)error('보유 종목 한도에 도달했습니다.');
      const nextQty=(current?.qty||0)+qty;
      if(!Number.isFinite(nextQty)||nextQty>1e15)error('보유 수량 한도를 초과했습니다.');
      // Buy fees form part of weighted average acquisition cost; old unknown cost remains unknown.
      const nextAvg=current&&current.avg===0?0:((current?current.avg*current.qty:0)+qty*price+fee)/nextQty;
      if(!Number.isFinite(nextAvg)||nextAvg>1e15)error('평균 원가 한도를 초과했습니다.');
      holds.push({sym,qty:nextQty,avg:nextAvg,memo:current?.memo||'',updatedAt:Date.now()});
    }else{
      if(!current)error('매도할 보유 수량이 없습니다.');
      const eps=Number.EPSILON*Math.max(current.qty,qty)*8;
      if(qty-current.qty>eps)error('매도 수량이 현재 보유 수량을 초과합니다.');
      const sold=Math.min(qty,current.qty),left=current.qty-sold;
      basis=current.avg>0?current.avg:null;
      realized=basis===null?null:(price-basis)*sold-fee;
      if(realized!==null&&!Number.isFinite(realized))error('실현 손익 계산 범위를 초과했습니다.');
      if(left>eps)holds.push({...current,qty:left,updatedAt:Date.now()});
    }
    let tx=[...s.transactions];
    if(tx.length>=LIMIT)tx.sort((a,b)=>a.date.localeCompare(b.date)||a.at-b.at).splice(0,tx.length-LIMIT+1);
    tx.push({id:uid(),sym,side,qty:side==='sell'?Math.min(qty,current.qty):qty,price,fee,date,at:Date.now(),memo:text(input.memo),basis,realized,imported:false});
    return {...s,holds,transactions:tx};
  }
  function quoteFor(q) {
    if(!q||typeof q!=='object'||!Number.isFinite(q.price)||q.price<=0)return null;
    return {price:q.price,source:text(q.label||q.source,45),updated_at:q.updated_at,stale:q.stale===true};
  }
  function position(h,q) {
    q=quoteFor(q);
    const price=q?.price??null,value=price===null?null:price*h.qty;
    const cost=h.avg>0?h.avg*h.qty:null;
    const pl=value===null||cost===null?null:value-cost;
    const rate=pl===null||cost===0?null:pl/cost*100;
    return {...h,quote:q,price,value,cost,pl,rate};
  }
  function portfolioSummary(holds,lookup) {
    const rows=holds.map(h=>position(h,lookup(h.sym)));
    const valued=rows.filter(r=>r.value!==null),known=rows.filter(r=>r.pl!==null);
    const totalValue=valued.length?valued.reduce((s,r)=>s+r.value,0):(rows.length?null:0);
    const totalCost=known.reduce((s,r)=>s+r.cost,0);
    const totalPL=known.length?known.reduce((s,r)=>s+r.pl,0):(rows.length?null:0);
    const totalRate=totalCost>0?totalPL/totalCost*100:null;
    return {rows,totalValue,totalPL,totalRate,totalCost,valued:valued.length,known:known.length,total:rows.length,unknownQuote:rows.length-valued.length,unknownBasis:rows.filter(r=>r.avg===0).length};
  }
  function cell(s,protect=false) {
    let v=s==null?'':String(s);
    if(protect&&/^\s*[=+\-@\t\r]/.test(v))v="'"+v;
    return '"'+v.replace(/"/g,'""')+'"';
  }
  function csv(transactions) {
    const headers=['날짜','심볼','매수·매도','수량','단가(KRW)','수수료(KRW)','매도 평균원가(KRW)','실현손익(KRW)','기존기록 가져옴','메모'];
    const rows=transactions.slice().sort((a,b)=>a.date.localeCompare(b.date)||a.at-b.at).map(x=>[
      x.date,x.sym,x.side==='buy'?'매수':'매도',x.qty,x.price,x.fee,x.basis,x.realized,x.imported?'예':'아니오',x.memo
    ].map((v,i)=>cell(v,i===9)).join(','));
    return '\uFEFF'+headers.map(h=>cell(h)).join(',')+'\r\n'+rows.join('\r\n')+'\r\n';
  }
  const nf=(digits=0)=>new Intl.NumberFormat('ko-KR',{maximumFractionDigits:digits});
  const money=v=>v==null||!Number.isFinite(v)?'—':nf(Math.abs(v)<10?6:2).format(v)+'원';
  const won=v=>v==null||!Number.isFinite(v)?'—':nf(0).format(v)+'원';
  const quantity=v=>nf(12).format(v);
  const roi=v=>v==null||!Number.isFinite(v)?'—':(v>0?'+':'')+v.toFixed(2)+'%';
  const sign=v=>v>0?'cp-up':v<0?'cp-down':'';
  function chartSvg(rows) {
    const data=rows.filter(r=>r.value!==null&&r.value>0).sort((a,b)=>b.value-a.value);
    const sum=data.reduce((s,r)=>s+r.value,0);
    if(!(sum>0))return '<p class="cp-note">평가할 수 있는 자산이 없습니다.</p>';
    // More than 10 symbols remain visible in the table; aggregate remaining slices for legibility.
    const slices=data.length>10?[...data.slice(0,9),{sym:'기타 '+(data.length-9)+'개',value:data.slice(9).reduce((s,r)=>s+r.value,0)}]:data;
    let offset=0;
    const shape=slices.map((r,i)=>{
      const ratio=r.value/sum*100;const el='<circle cx="64" cy="64" r="47" fill="none" stroke="'+COLORS[i]+'" stroke-width="16" pathLength="100" stroke-dasharray="'+ratio+' '+(100-ratio)+'" stroke-dashoffset="'+(-offset)+'" transform="rotate(-90 64 64)"/>';offset+=ratio;return el;
    }).join('');
    return '<div class="cp-allocation"><svg viewBox="0 0 128 128" width="128" height="128" role="img" aria-label="'+escape('자산 배분, '+slices.map(r=>r.sym+' '+(r.value/sum*100).toFixed(1)+'%').join(', '))+'"><title>확인 가능한 시세 기준 자산 배분</title><circle cx="64" cy="64" r="47" fill="none" stroke="#34454A" stroke-width="16"/>'+shape+'<text x="64" y="60" text-anchor="middle" class="cp-donut-text">자산</text><text x="64" y="75" text-anchor="middle" class="cp-donut-text">비중</text></svg><ul>'+slices.map((r,i)=>'<li><span class="cp-dot" style="--cp-slice:'+COLORS[i]+'"></span><b>'+escape(r.sym)+'</b><span>'+(r.value/sum*100).toFixed(1)+'%</span></li>').join('')+'</ul></div>';
  }

  let mountNode=null,state=null,storage=null,blocked=false,editing=null,interval=null;
  const byId=id=>mountNode?.querySelector('#'+id);
  function notice(msg,bad=false){const el=byId('cpStatus');if(el){el.textContent=msg;el.dataset.error=bad?'1':'0';}}
  function lookup(sym){try{return root.CryptoExistingPrice?.(sym)||null;}catch(e){return null;}}
  function quoteLabel(q){
    if(!q)return '시세 확인 불가';
    let at='';const d=new Date(q.updated_at===undefined?NaN:q.updated_at);
    if(Number.isFinite(+d)){at=new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}).format(d)+' KST';}
    return [q.source||'시세',at,q.stale||(Number.isFinite(+d)&&Date.now()-+d>120000)?'지연 가능':''].filter(Boolean).join(' · ');
  }
  function render(){
    if(!mountNode||!state)return;
    const summary=portfolioSummary(state.holds,lookup),{rows,total}=summary;
    byId('cpValue').textContent=won(summary.totalValue);
    byId('cpValueNote').textContent=summary.unknownQuote?'미확인 '+summary.unknownQuote+'종목 제외':total+'종목 평가';
    byId('cpPL').textContent=won(summary.totalPL);byId('cpPL').className=sign(summary.totalPL);
    byId('cpRate').textContent=roi(summary.totalRate);byId('cpRate').className=sign(summary.totalRate);
    const partial=summary.known<total?'평단·시세 확인 '+summary.known+'/'+total+'종목만 계산':'평가손익 기준 · 매도 수수료 미포함';
    byId('cpPLNote').textContent=partial;byId('cpRateNote').textContent=summary.known<total?'부분 수익률 · 전체 아님':'원가 가중평균 수익률';
    byId('cpEmpty').hidden=total>0;byId('cpHoldWrap').hidden=total===0;
    byId('cpHoldRows').innerHTML=rows.map(r=>'<tr><th scope="row"><button class="cp-link" type="button" data-chart="'+escape(r.sym)+'">'+escape(r.sym)+'</button>'+(r.memo?'<small class="cp-memo">'+escape(r.memo)+'</small>':'')+'</th><td>'+quantity(r.qty)+'</td><td>'+(r.avg>0?money(r.avg):'<span class="cp-badge">평단 미입력</span>')+'</td><td>'+money(r.price)+'<small class="cp-quote">'+escape(quoteLabel(r.quote))+'</small></td><td>'+won(r.value)+'</td><td class="'+sign(r.pl)+'">'+won(r.pl)+'</td><td class="'+sign(r.rate)+'">'+roi(r.rate)+'</td><td><button type="button" data-edit="'+escape(r.sym)+'">수정</button> <button type="button" data-remove="'+escape(r.sym)+'">삭제</button></td></tr>').join('');
    byId('cpChart').innerHTML=chartSvg(rows);
    const ordered=state.transactions.slice().sort((a,b)=>b.date.localeCompare(a.date)||b.at-a.at);
    const realized=ordered.filter(x=>x.side==='sell'&&x.realized!==null),unknown=ordered.filter(x=>x.side==='sell'&&x.realized===null).length;
    byId('cpLedgerCount').textContent=ordered.length+'건 / '+LIMIT+'건';
    byId('cpRealized').textContent='확인된 실현손익: '+won(realized.length?realized.reduce((a,x)=>a+x.realized,0):null)+(unknown?' · 미확인 매도 '+unknown+'건 제외':'');
    byId('cpLedgerRows').innerHTML=ordered.map(r=>'<tr><td>'+escape(r.date)+'</td><th scope="row">'+escape(r.sym)+(r.imported?' <span class="cp-badge">이전 기록</span>':'')+'</th><td>'+ (r.side==='buy'?'매수':'매도')+'</td><td>'+quantity(r.qty)+'</td><td>'+money(r.price)+'</td><td>'+money(r.fee)+'</td><td class="'+sign(r.realized)+'">'+won(r.realized)+'</td><td>'+escape(r.memo)+'</td></tr>').join('');
    byId('cpLedgerEmpty').hidden=ordered.length!==0;
  }
  function clearForm(){
    editing=null;byId('cpHoldingForm').reset();byId('cpHoldingHeading').textContent='보유 종목 추가';
    byId('cpHoldingSave').textContent='보유 저장';byId('cpEditCancel').hidden=true;
  }
  function setState(next){if(blocked)error('현재 저장을 사용할 수 없습니다. 기존 기록은 그대로 두었습니다.');write(storage,next);state=next;render();if(typeof root.CustomEvent==='function')root.dispatchEvent(new root.CustomEvent('crypto:portfolio-change',{detail:{symbols:symbols()}}));}
  function download(rows,filename){
    const blob=new Blob([csv(rows)],{type:'text/csv;charset=utf-8'});
    const url=URL.createObjectURL(blob),a=root.document.createElement('a');a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  function confirmDialog(title,body,onConfirm,exportAllowed=false){
    const dlg=byId('cpConfirm');
    byId('cpConfirmTitle').textContent=title;byId('cpConfirmBody').textContent=body;
    byId('cpConfirmExport').hidden=!exportAllowed;
    byId('cpConfirmOK').onclick=()=>{try{onConfirm();dlg.close();}catch(e){dlg.close();notice(e.message,true);}};
    if(typeof dlg.showModal==='function')dlg.showModal();else{if(root.confirm(body))onConfirm();}
  }
  function currentVisible(){return root.document&&!root.document.hidden&&mountNode&&mountNode.getClientRects().length>0;}
  function refresh(){if(!state||!mountNode)return;if(currentVisible())render();}
  function symbols(){return state?state.holds.map(h=>h.sym):[];}
  function mount(){
    const node=root.document?.getElementById('cryptoPortfolioMount');if(!node||mountNode===node)return;
    mountNode=node;mountNode.classList.add('cp-portfolio');
    mountNode.innerHTML=`
      <header class="cp-head"><div><h2>포트폴리오</h2><p>직접 기록한 원화 환산 평가 · 이 브라우저에만 저장</p></div><button id="cpRefresh" type="button">시세 갱신 확인</button></header>
      <p id="cpStatus" role="status" aria-live="polite" class="cp-status"></p>
      <div id="cpMigration" class="cp-migration" hidden></div>
      <div class="cp-kpis"><div><span>총 평가금액</span><strong id="cpValue">—</strong><small id="cpValueNote"></small></div><div><span>총 평가손익</span><strong id="cpPL">—</strong><small id="cpPLNote"></small></div><div><span>총 수익률</span><strong id="cpRate">—</strong><small id="cpRateNote"></small></div></div>
      <section class="cp-card" aria-labelledby="cpHoldTitle"><div class="cp-head"><h3 id="cpHoldTitle">보유 종목</h3><button id="cpAdd" type="button">+ 종목 추가</button></div>
      <p class="cp-note" id="cpEmpty">등록된 종목이 없어요. 종목을 추가해 보세요.</p>
      <div class="cp-scroll" id="cpHoldWrap" tabindex="0" role="region" aria-label="보유 종목 표, 가로 스크롤 가능" hidden><table><thead><tr><th scope="col">심볼</th><th scope="col">수량</th><th scope="col">평균가</th><th scope="col">현재가</th><th scope="col">평가금액</th><th scope="col">손익</th><th scope="col">수익률</th><th scope="col">관리</th></tr></thead><tbody id="cpHoldRows"></tbody></table></div>
      <form id="cpHoldingForm" class="cp-form" autocomplete="off"><h4 id="cpHoldingHeading">보유 종목 추가</h4>
      <label>심볼<input id="cpSym" type="text" inputmode="text" maxlength="15" pattern="[A-Za-z0-9]{1,15}" placeholder="BTC" required></label>
      <label>보유 수량<input id="cpQty" type="number" min="0" step="any" inputmode="decimal" placeholder="0.0123" required></label>
      <label>평균 매수가(원)<input id="cpAvg" type="number" min="0" step="any" inputmode="decimal" placeholder="평단 모르면 0"></label>
      <label>메모(선택)<input id="cpMemo" maxlength="120" placeholder="기록"></label>
      <div class="cp-form-actions"><button class="cp-primary" id="cpHoldingSave" type="submit">보유 저장</button><button id="cpEditCancel" type="button" hidden>수정 취소</button></div></form>
      <p class="cp-note">평단 0 또는 빈 값은 계산 근거가 없는 상태입니다. 수량·평균가 수동 수정이나 종목 삭제는 거래 기록과 분리됩니다.</p>
      </section>
      <section class="cp-card" aria-labelledby="cpAllocTitle"><h3 id="cpAllocTitle">자산 배분</h3><div id="cpChart"></div><p class="cp-note">시세를 확인할 수 있는 종목만 비중에 포함합니다.</p></section>
      <section class="cp-card"><h3>거래 기록 추가</h3><form id="cpTradeForm" class="cp-form" autocomplete="off">
      <label>거래 날짜<input id="cpTradeDate" type="date" required></label><label>매수 / 매도<select id="cpSide"><option value="buy">매수</option><option value="sell">매도</option></select></label>
      <label>심볼<input id="cpTradeSym" maxlength="15" pattern="[A-Za-z0-9]{1,15}" placeholder="BTC" required></label>
      <label>거래 수량<input id="cpTradeQty" type="number" min="0" step="any" inputmode="decimal" required></label>
      <label>단가(원)<input id="cpTradePrice" type="number" min="0" step="any" inputmode="decimal" required></label>
      <label>수수료(원, 선택)<input id="cpTradeFee" type="number" min="0" step="any" inputmode="decimal" placeholder="0"></label>
      <label>메모(선택)<input id="cpTradeMemo" maxlength="120"></label>
      <div class="cp-form-actions"><button type="submit" class="cp-primary">거래 기록하고 보유 반영</button></div></form>
      <p class="cp-note">매수 수수료는 가중평균 원가에 포함하고, 실현손익은 (매도가 − 기록 당시 평균원가) × 수량 − 매도 수수료로 계산합니다. 과거 거래를 추가해도 현재 보유 상태에 즉시 반영하며 이전 기록은 재계산하지 않습니다.</p></section>
      <details class="cp-card" id="cpLedger"><summary>거래 내역 <span id="cpLedgerCount"></span></summary><div class="cp-head cp-ledger-actions"><strong id="cpRealized"></strong><button id="cpCSV" type="button">CSV 내보내기</button><button id="cpLegacyCSV" type="button" hidden>기존 전체 거래 CSV</button><button id="cpClear" type="button">전체 삭제</button></div><p class="cp-note" id="cpLedgerEmpty">거래 기록이 없습니다.</p>
      <div class="cp-scroll" role="region" tabindex="0" aria-label="거래 내역 표, 가로 스크롤 가능"><table><thead><tr><th scope="col">날짜</th><th scope="col">종목</th><th scope="col">구분</th><th scope="col">수량</th><th scope="col">단가</th><th scope="col">수수료</th><th scope="col">실현손익</th><th scope="col">메모</th></tr></thead><tbody id="cpLedgerRows"></tbody></table></div><p class="cp-note">보관 한도: 1,000건. 한도를 넘기기 전에 CSV 백업을 권장합니다. 이전 보유·일지에서 가져온 매도 기록은 당시 평균원가가 없어 실현손익을 표시하지 않습니다.</p></details>
      <p class="cp-note">참고용 지표이며 투자 조언이 아닙니다. 시세 지연·누락, 미입력 평단 등으로 실제 잔고와 다를 수 있으며 거래소 주문은 실행하지 않습니다.</p>
      <dialog id="cpConfirm" aria-labelledby="cpConfirmTitle"><h3 id="cpConfirmTitle"></h3><p id="cpConfirmBody"></p><div class="cp-confirm-actions"><button id="cpConfirmExport" type="button" hidden>CSV 백업</button><button id="cpConfirmCancel" type="button">취소</button><button class="cp-primary" id="cpConfirmOK" type="button">확인</button></div></dialog>`;
    try { storage=root.localStorage;state=load(storage); } catch(e){blocked=true;state=migrate([],[]);notice('저장된 기록을 읽거나 저장할 수 없습니다. 기존 데이터는 보존됩니다. ('+e.message+')',true);}
    const migration=state.legacy||{};
    if(migration.holdingCount||migration.transactionCount||migration.omitted||migration.skipped){
      const el=byId('cpMigration');el.hidden=false;el.textContent='기존 보유 '+(migration.holdingCount||0)+'종목·일지 '+(migration.transactionCount||0)+'건을 최초 복사했습니다. 기존 보유·일지 데이터는 보존하며 이후 기록은 이 포트폴리오에서 독립 관리합니다.'
        +(migration.omitted?' 저장 한도로 제외된 이전 거래 '+migration.omitted+'건은 기존 기록에 남아 있습니다.':'')+(migration.skipped?' 검증할 수 없는 항목 '+migration.skipped+'건은 가져오지 않고 원본에 보존했습니다.':'');
    }
    if(migration.omitted)byId('cpLegacyCSV').hidden=false;
    byId('cpTradeDate').value=kstDate();byId('cpTradeDate').max=kstDate();render();
    byId('cpAdd').onclick=()=>{clearForm();byId('cpSym').focus();};
    byId('cpRefresh').onclick=()=>{render();notice('현재 브라우저가 받은 시세로 다시 평가했어요.');};
    byId('cpEditCancel').onclick=clearForm;
    byId('cpHoldingForm').onsubmit=e=>{e.preventDefault();try{setState(upsertHolding(state,{sym:byId('cpSym').value,qty:byId('cpQty').value,avg:byId('cpAvg').value,memo:byId('cpMemo').value},editing));clearForm();notice('보유 종목을 저장했어요.');}catch(err){notice(err.message,true);}};
    byId('cpHoldRows').onclick=e=>{
      const btn=e.target.closest('button');if(!btn)return;
      if(btn.dataset.chart){try{root.CryptoOpenChart?.(btn.dataset.chart);}catch(err){notice('차트로 이동하지 못했어요.',true);}return;}
      if(btn.dataset.edit){const h=state.holds.find(x=>x.sym===btn.dataset.edit);if(!h)return;editing=h.sym;byId('cpSym').value=h.sym;byId('cpQty').value=h.qty;byId('cpAvg').value=h.avg;byId('cpMemo').value=h.memo;byId('cpHoldingHeading').textContent='보유 종목 수정';byId('cpHoldingSave').textContent='수정 저장';byId('cpEditCancel').hidden=false;byId('cpSym').focus();}
      if(btn.dataset.remove){const sym=btn.dataset.remove;confirmDialog('보유 종목 삭제',sym+' 보유 기록을 삭제할까요? 거래 내역은 보존됩니다.',()=>{setState(removeHolding(state,sym));if(editing===sym)clearForm();notice('보유 종목을 삭제했어요.');});}
    };
    byId('cpTradeForm').onsubmit=e=>{
      e.preventDefault();const entry={date:byId('cpTradeDate').value,side:byId('cpSide').value,sym:byId('cpTradeSym').value,qty:byId('cpTradeQty').value,price:byId('cpTradePrice').value,fee:byId('cpTradeFee').value,memo:byId('cpTradeMemo').value};
      const finish=trim=>{setState(applyTrade(state,entry,trim));byId('cpTradeForm').reset();byId('cpTradeDate').value=kstDate();notice('거래 기록과 보유 상태를 저장했어요.');};
      try{if(state.transactions.length>=LIMIT){applyTrade(state,entry,true);confirmDialog('거래 기록 1,000건 보관 한도','CSV로 기존 기록을 백업한 뒤 계속할 수 있어요. 계속하면 기존 거래 중 날짜가 가장 오래된 기록 1건을 삭제하고 새 거래를 저장합니다.',()=>finish(true),true);}else finish(false);}
      catch(err){notice(err.message,true);}
    };
    byId('cpCSV').onclick=()=>download(state.transactions,'crypto-portfolio-'+kstDate()+'.csv');
    byId('cpLegacyCSV').onclick=()=>{try{const raw=read(storage,LEGACY_LEDGER)||[];const entries=raw.flatMap(x=>stableLedger([x],true).rows);download(entries,'crypto-legacy-trades-'+kstDate()+'.csv');}catch(e){notice('기존 기록을 읽을 수 없습니다.',true);}};
    byId('cpClear').onclick=()=>confirmDialog('전체 거래 내역 삭제','거래 내역 전체를 삭제합니다. 현재 보유 종목과 평단은 유지되며 삭제된 거래는 복구할 수 없습니다.',()=>{setState({...state,transactions:[]});notice('거래 기록을 삭제했어요.');},true);
    byId('cpConfirmCancel').onclick=()=>byId('cpConfirm').close();byId('cpConfirmExport').onclick=()=>download(state.transactions,'crypto-portfolio-backup-'+kstDate()+'.csv');
    if(blocked)mountNode.querySelectorAll('form button[type=submit],#cpClear').forEach(b=>b.disabled=true);
    root.document.addEventListener('visibilitychange',()=>{if(currentVisible())render();});
    interval=root.setInterval(refresh,10000);
  }
  return {KEY,LEGACY_HOLDS,LEGACY_LEDGER,LIMIT,migrate,load,write,upsertHolding,removeHolding,applyTrade,portfolioSummary,position,csv,chartSvg,mount,refresh,symbols};
});
