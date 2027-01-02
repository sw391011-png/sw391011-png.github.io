(function(){
'use strict';
let filter='all', sort='deadline', query='', timer, section='dashboard';
const S=()=>NoticeStore, U=()=>NoticeUI;
function showSection(name){section=name;for(const n of ['dashboard','editor','detail'])document.getElementById('notice-'+n).hidden=n!==name;window.scrollTo(0,0);}
function openNotice(id){U().fire('notice:open-request',{id});}
function newNotice(){U().fire('notice:new-request');showSection('editor');document.getElementById('title').focus();}
function deadlineBadge(n){const {E}=U(),d=S().daysLeft(n);
 if(n.sample)return '<span class="badge badge--gray">가상 예시</span>';
 if(d===null)return '<span class="badge badge--gray">마감 미확인</span>';
 const prefix=n.deadlineConfirmed?'':'후보 · ';
 if(S().expired(n))return '<span class="badge badge--gray">'+prefix+'마감됨</span>';
 return '<span class="badge badge--'+(d<=3?'red':d<=7?'yellow':'gray')+'">'+E(prefix+(d===0?'오늘 마감':'D-'+d))+'</span>';
}
function render(){
 const {$,E,labels}=U();let data,stats;
 try{data=S().loadNotices();stats=S().getStats();}catch(e){$('notice-list').innerHTML='<div class="empty-state">저장 데이터를 읽을 수 없어요. 원본은 보존되어 있습니다.</div>';return;}
 $('dashboard-kpi').innerHTML=[['진행 중',stats.preparing,'현재 준비하는 공고'],['마감 임박',stats.dueSoon7,'7일 이내 · 준비 중'],['제출 완료',stats.submitted+stats.done,'제출 및 처리 완료'],['전체 공고',stats.total,'보관 포함']].map(([l,v,s])=>'<article class="kpi card"><span>'+l+'</span><strong class="mono">'+v+'</strong><small>'+s+'</small></article>').join('');
 const raw=data.notices;let rows=raw.filter(n=>(filter==='all'||filter==='due'&&S().due(n)||filter==='submitted'&&['submitted','done'].includes(n.status)||n.status===filter)&&[n.title,n.source,n.rawText,n.sourceUrl].some(x=>x.toLocaleLowerCase().includes(query.toLocaleLowerCase())));
 rows.sort((a,b)=>sort==='recent'?b.createdAt-a.createdAt:sort==='title'?a.title.localeCompare(b.title,'ko'):((S().expired(a)?2:a.deadline===null?1:0)-(S().expired(b)?2:b.deadline===null?1:0))||((a.deadline??Infinity)-(b.deadline??Infinity))||b.createdAt-a.createdAt);
 $('list-count').textContent='공고 '+rows.length+'건';
 $('notice-list').innerHTML=rows.length?rows.map(n=>{
 const checked=n.items.filter(i=>i.checked).length,total=n.items.length,percent=total?Math.round(checked/total*100):0;
 return '<article class="notice-card card '+(S().expired(n)&&n.status==='preparing'?'is-expired':'')+'" data-notice-id="'+E(n.id)+'"><div class="flex card-top"><span class="badge badge--'+({preparing:'blue',submitted:'green',done:'green',archived:'gray'})[n.status]+'">'+labels[n.status]+'</span>'+deadlineBadge(n)+'</div><button class="notice-open" data-action="open"><span class="priority priority--'+n.priority+'" aria-label="우선순위 '+labels[n.priority]+'">'+(n.priority==='high'?'●':'○')+'</span><span class="truncate-2">'+E(n.title)+'</span></button><p class="muted truncate">'+E(n.source||n.sourceUrl||'기관 미입력')+'</p><p class="mono date-label">'+E(n.deadline?S().dayKey(n.deadline)+(n.deadlineTime?' '+n.deadlineTime:' · 시각 미확인'):'마감일 미입력')+'</p><div class="progress-meta"><span>확인 항목 '+checked+' / '+total+'</span><strong>'+percent+'%</strong></div><progress max="100" value="'+percent+'" aria-label="체크리스트 '+percent+'%"></progress>'+(total&&checked===total?'<span class="badge badge--green">준비 완료 · 자격 별도 확인</span>':'')+'<div class="flex card-actions"><button data-action="open" class="btn--primary">열기</button><button data-action="duplicate">복제</button><button data-action="delete" class="btn--danger">삭제</button></div></article>';
 }).join(''):'<div class="empty-state"><h2>'+(raw.length?'검색 결과가 없습니다':'첫 공고를 추가해보세요')+'</h2><p>'+(raw.length?'검색어나 선택한 필터를 바꿔 보세요.':'공고문을 붙여넣으면 일정·자격·서류 확인 목록을 만들어요.')+'</p><button class="btn--primary" data-action="'+(raw.length?'reset':'new')+'">'+(raw.length?'필터 초기화':'+ 새 공고 추가')+'</button></div>';
 document.querySelectorAll('[data-filter]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.filter===filter)));
 window.NoticeDeadline?.renderBanner();
}
function setFilter(v){filter=v;render();}
function init(){
 const {$,tryRun}=U();$('dashboard-controls').innerHTML='<div class="control-top"><label class="search-label"><span class="sr-only">공고 검색</span><input id="notice-search" type="search" placeholder="제목, 기관, 공고 원문 검색"></label><button id="new-notice" class="btn--primary">＋ 새 공고</button></div><div class="control-bottom"><div class="filter-chips" role="group" aria-label="공고 필터">'+[['all','전체'],['preparing','준비'],['submitted','제출'],['due','임박'],['archived','보관']].map(([v,l])=>'<button data-filter="'+v+'">'+l+'</button>').join('')+'</div><label class="sort-label"><span class="sr-only">정렬</span><select id="notice-sort"><option value="deadline">마감 임박순</option><option value="recent">최근 등록순</option><option value="title">제목순</option></select></label></div><p id="list-count" class="muted" aria-live="polite"></p>';
 $('notice-search').oninput=e=>{clearTimeout(timer);timer=setTimeout(()=>{query=e.target.value.trim();render()},200)};
 $('notice-sort').onchange=e=>{sort=e.target.value;render()};$('new-notice').onclick=newNotice;
 $('dashboard-controls').onclick=e=>{const b=e.target.closest('[data-filter]');if(b)setFilter(b.dataset.filter)};
 $('notice-list').onclick=e=>{const b=e.target.closest('[data-action]');const c=e.target.closest('[data-notice-id]');if(!b){if(c&&!e.target.closest('button,a, input'))openNotice(c.dataset.noticeId);return;}const a=b.dataset.action,id=c?.dataset.noticeId;if(a==='new')newNotice();else if(a==='reset'){clearTimeout(timer);query='';filter='all';$('notice-search').value='';render()}else if(a==='open')openNotice(id);else if(a==='duplicate')tryRun(()=>{S().duplicateNotice(id);Toast.show('공고를 복제했어요. 확인 상태는 초기화했어요.','success')});else if(a==='delete'&&confirm('이 공고를 삭제할까요?'))tryRun(()=>S().deleteNotice(id));};
 document.addEventListener('notice:changed',render);document.addEventListener('notice:saved',()=>{filter='all';query='';$('notice-search').value='';showSection('dashboard');render()});document.addEventListener('notice:back-to-dashboard',()=>{showSection('dashboard');render()});window.addEventListener('storage',e=>{if(e.key===S().K)render()});
 showSection('dashboard');render();
}
window.NoticeDashboard={init,render,showSection,openNotice,newNotice,deadlineBadge,setFilter,getSection:()=>section};
})();
