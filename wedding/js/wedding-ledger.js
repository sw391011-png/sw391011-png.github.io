/* 경조사 장부 v2 — 금액은 원 단위로 저장. 레거시 원본은 보존. */
(function () {
  'use strict';
  const KEYS = { given: 'wedding_ledger_given', received: 'wedding_ledger_received' };
  const LEGACY = 'wedding-gift-ledger-v1';
  const RELATIONS = {family:'가족·친척',friend:'친구',colleague:'직장 동료',acquaintance:'지인',neighbor:'이웃',other:'기타'};
  const EVENT_TYPES = {wedding:'결혼',funeral:'장례',birthday:'돌잔치·생일',other:'기타'};
  const COLORS = ['#b44863','#3273b5','#299b78','#c2872f','#8054b3','#78828b'];
  const blank = () => ({version:2,items:[]});
  const W = () => window.WeddingUI;
  const el = () => document.getElementById('ledger-section');
  const escape = str => W().esc(String(str ?? ''));
  const fmt = n => W().money(n);
  const today = () => W().dateKey(new Date());
  let direction = 'given', term = '', sort = 'recent', initialized = false, migrationReady = true;
  const validDate = x => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x) && (()=>{const d=new Date(x+'T00:00:00Z'); return !isNaN(+d) && d.toISOString().slice(0,10)===x;})();
  function keyFor(dir){ if(!KEYS[dir]) throw new Error('invalid ledger direction'); return KEYS[dir]; }
  function raw(key){ const s=localStorage.getItem(key); return s===null?null:JSON.parse(s); }
  const eventMap = {'결혼':'wedding','장례':'funeral','돌잔치':'birthday','생일':'birthday','기타':'other','dol':'birthday'};
  function text(v, max){ return String(v ?? '').trim().slice(0,max); }
  function normalize(x, id) {
    if (!x || typeof x !== 'object') throw new Error('잘못된 장부 항목');
    const amount = x.amount !== undefined ? Number(x.amount) : Number(x.amt)*10000;
    if (!Number.isFinite(amount) || amount<=0 || amount>Number.MAX_SAFE_INTEGER) throw new Error('잘못된 장부 금액');
    const personName = text(x.personName ?? x.name,80) || '이름 없음';
    const et = x.eventType ?? x.event;
    const eventType = EVENT_TYPES[et] ? et : eventMap[et] || 'other';
    const date = x.eventDate ?? x.date;
    const rawDate = text(date,32);
    const eventDate = validDate(rawDate) ? rawDate : '';
    return {id:text(x.id,100)||id, personName, relation:RELATIONS[x.relation]?x.relation:'other', amount:Math.round(amount), eventType, eventDate, location:text(x.location,120), note:text(x.note,500), createdAt:Number.isFinite(Number(x.createdAt))&&Number(x.createdAt)>0?Number(x.createdAt):0};
  }
  function rows(v){ if(Array.isArray(v))return v; if(v && Array.isArray(v.items))return v.items; throw new Error('장부 형식을 확인할 수 없습니다'); }
  function migrate(dir) {
    const key = keyFor(dir);
    const old = raw(key);
    if(old?.version===2 && Array.isArray(old.items)) return old;
    const legacy = dir==='received' ? raw(LEGACY) : null;
    if(old==null && legacy==null) return blank();
    const out=blank(), ids=new Set(), known=new Map();
    for(const [source,data] of [['current',old],['legacy',legacy]]){
      if(data==null) continue;
      const counts=new Map(), existing=new Map(known);
      rows(data).forEach((x,i)=>{
        const rec=normalize(x, 'migrated_'+source+'_'+i);
        const signature=JSON.stringify([rec.personName,rec.amount,rec.eventType,rec.eventDate]);
        const count=(counts.get(signature)||0)+1; counts.set(signature,count);
        if(ids.has(rec.id) || count <= (existing.get(signature)||0))return;
        ids.add(rec.id); out.items.push(rec);
      });
      counts.forEach((n,k)=>known.set(k,Math.max(n,known.get(k)||0)));
    }
    // Keep the original named v1 key and also preserve a pre-existing same-key v1 value.
    if(old!=null && raw(key+'_backup')==null && !W().write(key+'_backup',old))throw new Error('백업할 저장 공간이 부족합니다');
    if(!W().write(key,out))throw new Error('저장 공간이 부족합니다');
    console.info('[ledger] '+dir+' 마이그레이션 완료: '+out.items.length+'건');
    return out;
  }
  function load(dir='received'){
    try { return migrate(dir); }
    catch(e){ console.warn('[ledger] 원본 유지:',e.message); return blank(); }
  }
  function available(dir){
    try{ migrate(dir);return true; }catch(e){ W().toast('장부 원본을 보호하기 위해 저장을 중단했어요. '+e.message);return false; }
  }
  function save(dir,items){
    if(!available(dir))return false;
    if(!W().write(keyFor(dir),{version:2,items})) {W().toast('저장 공간 부족으로 기록을 저장하지 못했어요.');return false;}
    W().emit('ledger:changed');
    return true;
  }
  function getReceivedTotal(){ return load('received').items.reduce((s,x)=>s+Number(x.amount||0),0); }
  function getReceivedCount(){ return load('received').items.length; }
  const normalizeName = s => String(s??'').normalize('NFKC').replace(/\s+/g,'').toLocaleLowerCase('ko-KR');
  function suggestReturnAmount(name, amount){
    const target=normalizeName(name);
    const past=target?load('given').items.filter(x=>normalizeName(x.personName)===target).reduce((m,x)=>Math.max(m,Number(x.amount)||0),0):0;
    const received=Number(amount)||0;
    return {amount:Math.max(received,past),boosted:past>received,pastMax:past};
  }
  const ops=(obj,value)=>Object.entries(obj).map(([k,v])=>'<option value="'+k+'"'+(k===value?' selected':'')+'>'+escape(v)+'</option>').join('');
  const sum=items=>items.reduce((s,x)=>s+Number(x.amount||0),0);
  function form(dir,id){
    if(!available(dir))return;
    const original=id?load(dir).items.find(x=>x.id===id):null;
    if(id&&!original)return;
    const rec=original||{personName:'',relation:'other',eventType:'wedding',amount:'',eventDate:today(),location:'',note:''};
    const d=document.createElement('dialog');d.className='wl-dialog';d.setAttribute('aria-label',(original?'장부 수정':'장부 추가'));
    d.innerHTML='<form class="wl-form"><h3>'+(original?'기록 수정':dir==='given'?'낸 축의금 추가':'받은 축의금 추가')+'</h3><p class="wl-small">이름은 별명으로 기록해도 돼요. 민감한 정보는 입력하지 마세요.</p>'+
      '<label>이름·별명<input name="personName" required maxlength="80" value="'+escape(rec.personName)+'"></label>'+
      '<label>관계<select name="relation">'+ops(RELATIONS,rec.relation)+'</select></label><label>경조사<select name="eventType">'+ops(EVENT_TYPES,rec.eventType)+'</select></label>'+
      '<label>금액 (원)<input name="amount" type="number" inputmode="numeric" min="1" max="1000000000" step="1" required value="'+escape(rec.amount)+'"></label>'+
      '<label>날짜<input name="eventDate" type="date" value="'+escape(rec.eventDate)+'"></label>'+
      '<label>장소<input name="location" maxlength="120" value="'+escape(rec.location)+'"></label><label>메모<textarea name="note" maxlength="500">'+escape(rec.note)+'</textarea></label>'+
      '<div class="wl-actions"><button type="button" class="wl-btn" data-close>취소</button><button type="submit" class="wl-btn wl-primary">저장</button></div></form>';
    document.body.appendChild(d);
    const origin=document.activeElement;
    d.addEventListener('close',()=>{d.remove();if(origin?.isConnected)origin.focus();},{once:true});
    d.querySelector('[data-close]').onclick=()=>d.close();
    d.querySelector('form').onsubmit=e=>{
      e.preventDefault();
      const x=Object.fromEntries(new FormData(e.target)), amount=Number(x.amount);
      if(!x.personName.trim()||!Number.isSafeInteger(amount)||amount<=0||amount>1e9||x.eventDate&&!validDate(x.eventDate)){W().toast('이름, 날짜, 금액을 확인해 주세요.');return;}
      const newRec=normalize({...x,amount,id:original?.id||W().uid('l'),createdAt:original?.createdAt??Date.now()});
      const items=load(dir).items;
      const next=original?items.map(it=>it.id===original.id?newRec:it):[newRec,...items];
      if(save(dir,next)){d.close();renderList();W().toast('장부를 저장했어요.');}
    };
    d.showModal();
  }
  function renderList(){
    const section=el();if(!section)return;
    section.querySelectorAll('[data-wl-tab]').forEach(b=>{const on=b.dataset.wlTab===direction;b.classList.toggle('is-on',on);b.setAttribute('aria-pressed',String(on));});
    const body=section.querySelector('#wl-body');
    if(direction==='stats'){body.innerHTML=renderStats();return;}
    const all=load(direction).items;
    const q=term.trim().toLocaleLowerCase('ko-KR');
    const filtered=all.filter(x=>[x.personName,x.note,x.location].some(v=>String(v||'').toLocaleLowerCase('ko-KR').includes(q)));
    filtered.sort((a,b)=>sort==='amount'?b.amount-a.amount:sort==='name'?a.personName.localeCompare(b.personName,'ko'):(b.eventDate||'').localeCompare(a.eventDate||'')||b.createdAt-a.createdAt);
    body.innerHTML='<div class="wl-toolbar"><label>검색<input type="search" id="wl-search" placeholder="이름·메모·장소" value="'+escape(term)+'"></label><label>정렬<select id="wl-sort">'+ops({recent:'최근',amount:'금액 큰 순',name:'이름 순'},sort)+'</select></label><button type="button" class="wl-btn wl-primary" id="wl-add">+ '+(direction==='given'?'낸':'받은')+' 축의금 추가</button></div>'+
      '<p class="wl-summary" role="status">기록 '+all.length+'건 · 합계 '+fmt(sum(all))+(direction==='received'?' · 답례 예상 '+fmt(all.reduce((s,x)=>s+suggestReturnAmount(x.personName,x.amount).amount,0)):'')+'</p>'+
      '<div class="wl-records" id="wl-records"></div>';
    function cards(list){
      const div=section.querySelector('#wl-records');
      div.innerHTML=list.length?list.map(x=>{const r=direction==='received'?suggestReturnAmount(x.personName,x.amount):null;return '<article class="wl-record"><div class="wl-head"><strong>'+escape(x.personName)+'</strong><b>'+fmt(x.amount)+'</b></div><p>'+escape(RELATIONS[x.relation]||'기타')+' · '+escape(EVENT_TYPES[x.eventType]||'기타')+' · '+escape(x.eventDate||'날짜 미기록')+'</p>'+(x.location?'<p>📍 '+escape(x.location)+'</p>':'')+(x.note?'<p>📝 '+escape(x.note)+'</p>':'')+(r?'<div class="wl-reply">💡 답례 제안 '+fmt(r.amount)+(r.boosted?' <span class="wl-boosted">과거 낸 금액 기준</span>':' (받은 금액 기준)')+'<small>참고 제안이며 실제 답례는 관계와 상황에 따라 달라요.</small></div>':'')+'<div class="wl-actions"><button type="button" class="wl-btn" data-wl-edit="'+escape(x.id)+'">수정</button><button type="button" class="wl-btn wl-danger" data-wl-del="'+escape(x.id)+'">삭제</button></div></article>';}).join(''):'<p class="wl-empty">'+(all.length?'검색 결과가 없어요.':'아직 기록이 없어요. 경조사 기록을 추가해 보세요.')+'</p>';
    }
    cards(filtered);
    body.querySelector('#wl-search').addEventListener('input',e=>{term=e.target.value;const q=term.trim().toLocaleLowerCase('ko-KR'); cards(all.filter(x=>[x.personName,x.note,x.location].some(v=>String(v||'').toLocaleLowerCase('ko-KR').includes(q))).sort((a,b)=>sort==='amount'?b.amount-a.amount:sort==='name'?a.personName.localeCompare(b.personName,'ko'):(b.eventDate||'').localeCompare(a.eventDate||'')||b.createdAt-a.createdAt));});
    body.querySelector('#wl-sort').onchange=e=>{sort=e.target.value;renderList();};
    body.querySelector('#wl-add').onclick=()=>form(direction);
  }
  function computeStats(year=Number(today().slice(0,4))){
    const inYear=(dir)=>load(dir).items.filter(x=>x.eventDate?.startsWith(year+'-'));
    const given=inYear('given'),received=inYear('received');
    const months=Array.from({length:12},(_,i)=>({month:i+1,given:0,received:0}));
    const relationTotals=Object.fromEntries(Object.keys(RELATIONS).map(k=>[k,0]));
    const people=new Map();
    for(const [dir,items] of [['given',given],['received',received]])for(const x of items){
      months[Number(x.eventDate.slice(5,7))-1][dir]+=x.amount;
      relationTotals[x.relation]=(relationTotals[x.relation]||0)+x.amount;
      if(dir==='given'){const key=normalizeName(x.personName);const row=people.get(key)||{name:x.personName,total:0};row.total+=x.amount;people.set(key,row);}
    }
    return {year,given:sum(given),received:sum(received),net:sum(received)-sum(given),months,relationTotals,top:Array.from(people.values()).sort((a,b)=>b.total-a.total).slice(0,3)};
  }
  function renderStats(){
    const s=computeStats(),max=Math.max(1,...s.months.flatMap(x=>[x.given,x.received]));
    const total=Object.values(s.relationTotals).reduce((a,b)=>a+b,0);
    let offset=0; const radius=40,circ=2*Math.PI*radius;
    const donut=Object.entries(s.relationTotals).map(([k,v],i)=>{if(!total||!v)return '';const len=v/total*circ;const item='<circle cx="54" cy="54" r="'+radius+'" fill="none" stroke="'+COLORS[i]+'" stroke-width="15" stroke-dasharray="'+len+' '+(circ-len)+'" stroke-dashoffset="'+(-offset)+'" transform="rotate(-90 54 54)"><title>'+escape(RELATIONS[k])+': '+fmt(v)+'</title></circle>';offset+=len;return item;}).join('');
    return '<h3>'+s.year+'년 장부 통계</h3><p class="wl-small">행사 날짜가 올해인 기록만 집계합니다. 날짜 미기록은 제외해요.</p><div class="wl-kpis">'+[['올해 낸 돈',s.given],['올해 받은 돈',s.received],['순수지',s.net]].map(([k,v])=>'<div><span>'+k+'</span><strong>'+fmt(v)+'</strong></div>').join('')+'</div>'+
      '<h3>월별 낸 돈 · 받은 돈</h3><p class="wl-small"><span class="wl-key wl-given"></span>낸 돈 <span class="wl-key wl-received"></span>받은 돈</p><div class="wl-months">'+s.months.map(x=>'<div class="wl-month"><b>'+x.month+'월</b><div class="wl-pair"><div><span class="wl-bar wl-given" style="width:'+x.given/max*100+'%"></span><span>'+fmt(x.given)+'</span></div><div><span class="wl-bar wl-received" style="width:'+x.received/max*100+'%"></span><span>'+fmt(x.received)+'</span></div></div></div>').join('')+'</div>'+
      '<h3>관계별 경조사비 (낸 돈 + 받은 돈)</h3><div class="wl-donut"><svg viewBox="0 0 108 108" role="img" aria-label="관계별 경조사비 합계 '+fmt(total)+'"><circle cx="54" cy="54" r="40" stroke="var(--line)" stroke-width="15" fill="none"/>'+donut+'</svg><ul>'+Object.entries(s.relationTotals).map(([k,v],i)=>'<li><span class="wl-key" style="background:'+COLORS[i]+'"></span>'+RELATIONS[k]+' <b>'+fmt(v)+'</b></li>').join('')+'</ul></div>'+
      '<h3>가장 많이 낸 사람 TOP 3</h3>'+(s.top.length?'<ol class="wl-top">'+s.top.map(x=>'<li><span>'+escape(x.name)+'</span><b>'+fmt(x.total)+'</b></li>').join('')+'</ol>':'<p class="wl-empty">올해 낸 축의금 기록이 없어요.</p>');
  }
  function init(){
    const section=el();if(!section||initialized)return;initialized=true;
    section.classList.add('wrap','wedding-ledger');
    section.innerHTML='<h2 class="sec-title">📒 경조사 장부</h2><p class="sec-lead">낸 돈과 받은 돈을 기록하고 답례 예산을 확인해요. 저장은 이 기기에서만 이루어집니다.</p><p class="wl-small">개인정보 보호를 위해 이름은 별명으로 쓰고, 민감한 정보는 입력하지 마세요.</p><div class="wl-tabs" role="group" aria-label="경조사 장부 종류"><button type="button" data-wl-tab="given" class="wl-btn">💸 낸 축의금</button><button type="button" data-wl-tab="received" class="wl-btn">💌 받은 축의금</button><button type="button" data-wl-tab="stats" class="wl-btn">📊 통계</button></div><div id="wl-body"></div><p class="wl-small">이 도구는 참고용이며 실제 축의금·경조사비는 관계와 상황에 따라 달라질 수 있습니다.</p>';
    const givenReady=available('given'), receivedReady=available('received');
    migrationReady=givenReady&&receivedReady;
    if(!migrationReady){ const warning=document.createElement('p'); warning.className='wl-small'; warning.setAttribute('role','alert'); warning.textContent='장부 변환을 완료할 수 없어요. 기존 저장값은 그대로 유지했고, 문제가 있는 장부의 쓰기를 막았습니다. 저장 공간이나 원본 형식을 확인해 주세요.'; section.prepend(warning); }
    section.addEventListener('click',e=>{
      const b=e.target.closest('button');if(!b)return;
      if(b.dataset.wlTab){direction=b.dataset.wlTab;term='';renderList();}
      if(b.dataset.wlEdit)form(direction,b.dataset.wlEdit);
      if(b.dataset.wlDel&&confirm('이 기록을 삭제할까요?')){if(save(direction,load(direction).items.filter(x=>x.id!==b.dataset.wlDel))){renderList();W().toast('기록을 삭제했어요.');}}
    });
    document.addEventListener('ledger:changed',()=>renderList());
    window.addEventListener('storage',e=>{if(Object.values(KEYS).includes(e.key)){renderList();W().emit('ledger:changed');}});
    renderList();
  }
  window.WeddingLedger={init,load,save,isMigrationReady:()=>migrationReady,getReceivedTotal,getReceivedCount,suggestReturnAmount,computeStats,RELATIONS,EVENT_TYPES};
})();
