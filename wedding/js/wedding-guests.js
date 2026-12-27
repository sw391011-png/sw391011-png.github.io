/* Guest and seating management. No network transfers. */
(function () {
  'use strict';
  const GK='wedding_guests', TK='wedding_guest_tables';
  const RELATIONS={family:'가족·친척',friend:'친구',colleague:'직장 동료',acquaintance:'지인',neighbor:'이웃',other:'기타'};
  const RSVP_OPTIONS={attending:'✅ 참석',absent:'❌ 불참',pending:'⏳ 미정'};
  const SIDE_OPTIONS={groom:'🤵 신랑 측',bride:'👰 신부 측'};
  const MEAL_OPTIONS={regular:'일반 식사',special:'특별 식사',none:'식사 안 함'};
  const RELATION_GIFT_DEFAULTS={family:200000,friend:100000,colleague:100000,acquaintance:50000,neighbor:50000,other:50000};
  const UI=()=>window.WeddingUI;
  const esc=s=>UI().esc(String(s??''));
  const money=n=>UI().money(n);
  const dataset=(key)=>{const r=UI().read(key,{version:1,items:[]});return r?.version===1&&Array.isArray(r.items)?r:{version:1,items:[]};};
  const load=()=>dataset(GK), loadTables=()=>dataset(TK);
  let container, tab='guests', filter='all', side='all', query='', sort='recent', dialog;
  const heads=g=>1+(Number.isSafeInteger(g.companions)&&g.companions>=0?g.companions:0);
  const getAttendingCount=(includeCompanions=true)=>load().items.filter(g=>g.rsvp==='attending').reduce((s,g)=>s+(includeCompanions?heads(g):1),0);
  const options=(map,value)=>Object.entries(map).map(([k,v])=>'<option value="'+esc(k)+'"'+(String(value)===k?' selected':'')+'>'+esc(v)+'</option>').join('');
  const label=(key,map)=>map[key]||'미지정';
  const integer=(v,min,max)=>Number.isSafeInteger(Number(v))&&String(v).trim()!==''&&Number(v)>=min&&Number(v)<=max;
  function totals(items=load().items){
    let counts={attending:0,absent:0,pending:0}, confirmedGift=0,pendingGift=0;
    items.forEach(g=>{
      if(!(g.rsvp in counts))return;
      counts[g.rsvp]+=heads(g);
      const gift=Number(g.expectedGift);
      if(!Number.isFinite(gift)||gift<0)return;
      if(g.rsvp==='attending')confirmedGift+=gift;
      if(g.rsvp==='pending')pendingGift+=gift;
    });
    return {...counts,confirmedGift,maximumGift:confirmedGift+pendingGift};
  }
  function changed(){UI().emit('guests:changed');render();}
  function saveGuests(items){if(!UI().write(GK,{version:1,items}))return false;changed();return true;}
  // Table mutation and related guests are saved together; compensate on second-write failure.
  function saveBoth(tables, guests){
    const previous=loadTables();
    if(!UI().write(TK,{version:1,items:tables}))return false;
    if(!UI().write(GK,{version:1,items:guests})){
      if(!UI().write(TK,previous)) UI().toast('저장 복구 실패: 공간을 확인해 주세요.');
      return false;
    }
    changed();return true;
  }
  function kpis(){
    const t=totals();
    return '<div class="wg-kpis">'+[['참석 확정',t.attending],['불참',t.absent],['미정',t.pending]].map(([l,v])=>'<div><span>'+l+'</span><strong>'+v+'명</strong></div>').join('')+'</div><article class="wg-card wg-summary"><div><h3>예상 축의금</h3><p>확정 '+money(t.confirmedGift)+' · 최대 '+money(t.maximumGift)+'</p><small>예상 금액은 하객 한 건(동반 포함한 한 팀)의 봉투 기준이며 실제 축의금은 달라질 수 있어요.</small></div><button type="button" class="btn btn-primary" data-wg="budget"'+(!t.attending?' disabled':'')+'>💍 예식 수지 계산기에 반영</button></article>';
  }
  function card(g){
    const table=loadTables().items.find(t=>Number(t.number)===Number(g.tableNumber)&&g.tableNumber!=null);
    return '<article class="wg-card"><div class="wg-card-head"><h3>'+esc(g.name)+'</h3><span class="wg-badge">'+esc(label(g.rsvp,RSVP_OPTIONS))+'</span></div><p>'+esc(label(g.relation,RELATIONS))+' · '+esc(label(g.side,SIDE_OPTIONS))+' · 예상 '+money(g.expectedGift)+'</p><p>'+esc(label(g.meal,MEAL_OPTIONS))+(g.mealNote?' ('+esc(g.mealNote)+')':'')+' · 동반 +'+(heads(g)-1)+' · '+(g.rsvp==='absent'?'좌석 배정 제외':table?'테이블 '+esc(table.number):'미배정')+'</p>'+(g.phone?'<p>연락처: '+esc(g.phone)+'</p>':'')+(g.note?'<p>메모: '+esc(g.note)+'</p>':'')+'<div class="wg-actions"><button type="button" class="btn btn-ghost" data-wg="edit" data-id="'+esc(g.id)+'">수정</button><button type="button" class="btn btn-ghost" data-wg="delete" data-id="'+esc(g.id)+'">삭제</button></div></article>';
  }
  function renderList(){
    let items=load().items.filter(g=>(filter==='all'||g.rsvp===filter)&&(side==='all'||g.side===side)&&[g.name,g.note,g.mealNote,g.phone].some(v=>String(v??'').toLowerCase().includes(query.toLowerCase())));
    items.sort((a,b)=>sort==='name'?String(a.name).localeCompare(b.name,'ko'):sort==='side'?String(a.side).localeCompare(b.side):sort==='rsvp'?String(a.rsvp).localeCompare(b.rsvp):Number(b.createdAt)-Number(a.createdAt));
    const list=container.querySelector('#wg-list');
    if(list)list.innerHTML=items.length?items.map(card).join(''):'<p class="wg-empty">조건에 맞는 하객이 없어요. 하객을 추가하거나 필터를 변경해 보세요.</p>';
  }
  const chips=(type,map,active)=>Object.entries({all:'전체',...map}).map(([k,v])=>'<button type="button" data-wg="'+type+'" data-value="'+k+'" aria-pressed="'+(k===active)+'" class="wg-chip">'+esc(v)+'</button>').join('');
  function renderSeats(){
    const tables=loadTables().items.slice().sort((a,b)=>a.number-b.number), items=load().items.filter(g=>g.rsvp!=='absent');
    const assigned=g=>tables.some(t=>g.tableNumber!=null&&Number(g.tableNumber)===Number(t.number));
    const unassigned=items.filter(g=>!assigned(g));
    const nAssigned=items.filter(assigned).reduce((s,g)=>s+heads(g),0), nUnassigned=unassigned.reduce((s,g)=>s+heads(g),0);
    const tableCards=tables.map(t=>{
      const gs=items.filter(g=>g.tableNumber!=null&&Number(g.tableNumber)===Number(t.number)), n=gs.reduce((s,g)=>s+heads(g),0);
      return '<article class="wg-card '+(n>t.capacity?'wg-over':n===t.capacity?'wg-full':'')+'"><div class="wg-card-head"><h3>#'+esc(t.number)+' '+esc(t.name)+'</h3><span>'+n+'/'+esc(t.capacity)+'명 '+(n>t.capacity?'⚠ 정원 초과':n===t.capacity?'만석':'')+'</span></div><progress aria-label="테이블 정원" max="'+Number(t.capacity)+'" value="'+Math.min(n,Number(t.capacity))+'"></progress>'+(t.note?'<p>'+esc(t.note)+'</p>':'')+'<ul class="wg-seated">'+gs.map(g=>'<li><span>'+esc(g.name)+' (동반 +'+(heads(g)-1)+')'+(g.rsvp==='pending'?' · 미정':'')+'</span><button type="button" data-wg="unassign" data-id="'+esc(g.id)+'" aria-label="'+esc(g.name)+' 배정 해제">✕</button></li>').join('')+'</ul><div class="wg-actions"><button type="button" class="btn btn-ghost" data-wg="edit-table" data-id="'+esc(t.id)+'">수정</button><button type="button" class="btn btn-ghost" data-wg="delete-table" data-id="'+esc(t.id)+'">삭제</button></div></article>';
    }).join('');
    return '<div class="wg-kpis"><div>테이블<strong>'+tables.length+'개</strong></div><div>배정<strong>'+nAssigned+'명</strong></div><div>미배정<strong>'+nUnassigned+'명</strong></div></div><p class="wg-hint">참석 확정·미정 인원을 표시합니다. 불참자는 좌석 집계에서 제외됩니다.</p><button type="button" class="btn btn-primary" data-wg="new-table">+ 테이블 추가</button><div class="wg-grid">'+(tableCards||'<p class="wg-empty">테이블이 없어요.</p>')+'</div><section class="wg-card"><h3>미배정 하객</h3><div class="wg-chips">'+(unassigned.map(g=>'<button type="button" class="wg-chip" data-wg="edit" data-id="'+esc(g.id)+'">'+esc(g.name)+' (+'+(heads(g)-1)+')</button>').join('')||'미배정 하객이 없습니다.')+'</div></section>';
  }
  function render(){
    if(!container)return;
    container.innerHTML='<h2 class="sec-title">👥 하객·좌석 관리</h2><p class="sec-lead">연락처는 선택 사항입니다. 실명 대신 별칭 사용을 권장해요. 기록은 브라우저에 암호화 없이 저장되므로 공유 기기와 민감정보 입력에 주의하세요.</p><div role="group" aria-label="하객 관리 보기" class="wg-subtabs">'+[['guests','📋 하객 명단'],['seats','🪑 좌석 배치']].map(([k,l])=>'<button type="button" class="wg-chip" data-wg="tab" data-value="'+k+'" aria-pressed="'+(tab===k)+'">'+l+'</button>').join('')+'</div>'+(tab==='guests'?kpis()+'<div class="wg-toolbar"><label>검색<input id="wg-search" type="search" placeholder="이름·메모·연락처" value="'+esc(query)+'"></label><label>정렬<select id="wg-sort">'+options({recent:'최근 등록',name:'이름',side:'신랑·신부 측',rsvp:'참석 여부'},sort)+'</select></label><button type="button" class="btn btn-primary" data-wg="new">+ 하객 추가</button></div><div class="wg-filters"><div class="wg-chips" role="group" aria-label="참석 필터">'+chips('filter-rsvp',RSVP_OPTIONS,filter)+'</div><div class="wg-chips" role="group" aria-label="소속 필터">'+chips('filter-side',SIDE_OPTIONS,side)+'</div></div><div class="wg-grid" id="wg-list"></div>':renderSeats());
    if(tab==='guests')renderList();
  }
  function openDialog(title,body,submit){
    if(dialog)dialog.remove();
    const priorFocus=document.activeElement;dialog=document.createElement('dialog');dialog.className='wg-dialog';
    dialog.innerHTML='<form><h3 id="wg-dialog-title">'+esc(title)+'</h3>'+body+'<p class="wg-error" role="alert"></p><div class="wg-actions"><button class="btn btn-ghost" type="button" data-close>취소</button><button class="btn btn-primary" type="submit">저장</button></div></form>';
    dialog.setAttribute('aria-labelledby','wg-dialog-title');
    document.body.appendChild(dialog);const d=dialog;
    d.querySelector('[data-close]').addEventListener('click',()=>d.close());
    d.addEventListener('close',()=>{d.remove();if(dialog===d)dialog=null;if(priorFocus?.isConnected)priorFocus.focus();});
    d.querySelector('form').addEventListener('submit',e=>{e.preventDefault();const msg=submit(new FormData(e.target));if(msg)d.querySelector('.wg-error').textContent=msg;else d.close();});
    d.showModal(); return d;
  }
  const input=(name,title,value='',type='text',attrs='')=>'<label>'+title+'<input name="'+name+'" type="'+type+'" value="'+esc(value??'')+'" '+attrs+'></label>';
  const select=(name,title,map,value)=>'<label>'+title+'<select name="'+name+'">'+options(map,value)+'</select></label>';
  function editGuest(id){
    const old=load().items.find(g=>g.id===id), g=old||{name:'',relation:'friend',side:'groom',rsvp:'pending',companions:0,meal:'regular',expectedGift:100000};
    const tableOptions={'':'미배정'};
    loadTables().items.forEach(t=>{tableOptions[t.number]='테이블 '+t.number+' '+t.name;});
    const d=openDialog(old?'하객 수정':'하객 추가','<div class="wg-form">'+input('name','이름 또는 별칭',g.name,'text','required maxlength="80"')+select('relation','관계',RELATIONS,g.relation)+select('side','측',SIDE_OPTIONS,g.side)+input('phone','연락처 (선택)',g.phone,'tel','maxlength="40"')+select('rsvp','참석 여부',RSVP_OPTIONS,g.rsvp)+input('companions','동반 인원',g.companions,'number','required min="0" max="100" step="1"')+select('meal','식사',MEAL_OPTIONS,g.meal)+input('mealNote','식사 메모 (선택)',g.mealNote,'text','maxlength="200"')+select('tableNumber','테이블',tableOptions,g.tableNumber??'')+input('expectedGift','팀당 예상 축의금 (원)',g.expectedGift,'number','required min="0" max="1000000000" step="1"')+input('note','메모 (선택)',g.note,'text','maxlength="300"')+'</div>',f=>{
      const v=Object.fromEntries(f), name=String(v.name).trim();
      if(!name||!integer(v.companions,0,100)||!integer(v.expectedGift,0,1000000000))return '이름과 음수가 아닌 정수 금액·인원을 확인하세요.';
      const tableNumber=v.rsvp==='absent'||!v.tableNumber?null:Number(v.tableNumber);
      if(tableNumber!==null&&!loadTables().items.some(t=>Number(t.number)===tableNumber))return '테이블이 변경되었습니다. 다시 선택해 주세요.';
      const itm={...v,id:old?.id||UI().uid('g'),name,companions:Number(v.companions),expectedGift:Number(v.expectedGift),tableNumber,createdAt:old?.createdAt||Date.now()};
      const items=load().items; if(old&&!items.some(x=>x.id===old.id))return '삭제된 하객입니다.';
      return saveGuests(old?items.map(x=>x.id===old.id?itm:x):[...items,itm])?'':'저장할 수 없습니다.';
    });
    if(!old)d.querySelector('[name=relation]').addEventListener('change',e=>{d.querySelector('[name=expectedGift]').value=RELATION_GIFT_DEFAULTS[e.target.value];});
  }
  function editTable(id){
    const old=loadTables().items.find(t=>t.id===id), ts=loadTables().items, next=ts.reduce((m,t)=>Math.max(m,Number(t.number)||0),0)+1, t=old||{number:next,name:'',capacity:8,note:''};
    openDialog(old?'테이블 수정':'테이블 추가','<div class="wg-form">'+input('number','테이블 번호',t.number,'number','required min="1" max="100000" step="1"')+input('name','테이블 이름',t.name,'text','required maxlength="80"')+input('capacity','정원',t.capacity,'number','required min="1" max="1000" step="1"')+input('note','메모 (선택)',t.note,'text','maxlength="300"')+'</div>',f=>{
      const v=Object.fromEntries(f), n=Number(v.number);
      if(!integer(v.number,1,100000)||!integer(v.capacity,1,1000)||!v.name.trim())return '번호·이름·정원을 확인하세요.';
      const tables=loadTables().items;
      if(tables.some(x=>x.id!==old?.id&&Number(x.number)===n))return '이미 존재하는 테이블 번호입니다.';
      if(old&&!tables.some(x=>x.id===old.id))return '이미 삭제된 테이블입니다.';
      const itm={id:old?.id||UI().uid('t'),number:n,name:v.name.trim(),capacity:Number(v.capacity),note:v.note};
      const guests=load().items.map(g=>old&&g.tableNumber!=null&&Number(g.tableNumber)===Number(old.number)?{...g,tableNumber:n}:g);
      return saveBoth(old?tables.map(x=>x.id===old.id?itm:x):[...tables,itm],guests)?'':'저장할 수 없습니다.';
    });
  }
  function handleClick(e){
    const b=e.target.closest('[data-wg]');if(!b||!container.contains(b))return;
    const action=b.dataset.wg, id=b.dataset.id;
    if(action==='tab'){tab=b.dataset.value;render();}
    if(action==='filter-rsvp'||action==='filter-side'){if(action==='filter-rsvp')filter=b.dataset.value;else side=b.dataset.value;container.querySelectorAll('[data-wg="'+action+'"]').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.value===b.dataset.value)));renderList();}
    if(action==='new'||action==='edit')editGuest(id);
    if(action==='new-table'||action==='edit-table')editTable(id);
    if(action==='delete'&&confirm('이 하객 기록을 삭제할까요?'))saveGuests(load().items.filter(g=>g.id!==id));
    if(action==='unassign')saveGuests(load().items.map(g=>g.id===id?{...g,tableNumber:null}:g));
    if(action==='delete-table'&&confirm('테이블을 삭제하고 하객 배정을 해제할까요?')){
      const t=loadTables().items.find(x=>x.id===id);
      if(t)saveBoth(loadTables().items.filter(x=>x.id!==id),load().items.map(g=>g.tableNumber!=null&&Number(g.tableNumber)===Number(t.number)?{...g,tableNumber:null}:g));
    }
    if(action==='budget'){
      const t=totals();
      if(!t.attending)return;
      if(window.WeddingBudget?.applyGuests){
        const result=window.WeddingBudget.applyGuests(t.attending,t.confirmedGift/t.attending);
        if(result!==false){UI().toast('참석 확정 인원과 1인당 예상 축의금을 수지에 반영했어요.');UI().emit('wedding:navigate',{tab:'budget'});}
      }else UI().toast('예식 수지 계산기를 먼저 이용해 주세요.');
    }
  }
  function init(){const el=document.getElementById('guests-section');if(!el||container===el)return;container=el;container.addEventListener('click',handleClick);container.addEventListener('input',e=>{if(e.target.id==='wg-search'){query=e.target.value;renderList();}});container.addEventListener('change',e=>{if(e.target.id==='wg-sort'){sort=e.target.value;renderList();}});render();}
  window.WeddingGuests={init,load,loadTables,getAttendingCount,totals,saveGuests,saveBoth,RELATIONS,RSVP_OPTIONS,SIDE_OPTIONS,MEAL_OPTIONS,RELATION_GIFT_DEFAULTS};
})();
