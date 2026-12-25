(function(){
'use strict';
const H=window.AicoStatsCommon;
function computeStats(presets=H.presets(),tasks=H.core.tasks()){
 const taskMap=new Map(H.arr(tasks).map(t=>[t.id,t])),cat=Object.fromEntries(window.ExcludedCategories.listCategories().map(c=>[c.id,0])),agents=Object.create(null),byTask=Object.create(null);
 let total=0,withReason=0,withCategory=0;
 const list=H.arr(presets);
 list.forEach(p=>{const ids=window.BlacklistLinking?.resolveExcluded(p)||H.ids(p.excluded),reasons=H.obj(p.excluded_reasons),cats=H.obj(p.excluded_reason_categories);
 ids.forEach(id=>{if(!H.safeId(id))return;total++;const explicit=Object.hasOwn(cat,cats[id]);if(explicit)withCategory++;cat[explicit?cats[id]:'other']++;if(typeof reasons[id]==='string'&&reasons[id].trim())withReason++;const task=taskMap.get(id),a=H.safeId(task?.assignee)?task.assignee:'unassigned';agents[a]=(agents[a]||0)+1;
 if(!byTask[id])byTask[id]={id,title:task?.title||'삭제 또는 미확인 작업',agent:a,count:0};byTask[id].count++;});});
 return {total,withReason,withCategory,coverage:total?withReason/total:0,presets:list.length,categoryCount:Object.values(cat).filter(x=>x>0).length,by_category:cat,by_agent:{...agents},by_task:{...byTask}};
}
function bars(items,total){return '<ul class="aico-stat-bars">'+(items.map(x=>'<li><span>'+H.esc(x.label)+'</span><strong>'+x.count+'</strong><div aria-label="'+H.esc(x.label+' '+x.count+'건')+'"><i style="width:'+Math.min(100,total?x.count/total*100:0)+'%;background:'+(x.color||'var(--accent-primary,#F2A93B)')+'"></i></div></li>').join('')||'<li>데이터가 없어요.</li>')+'</ul>';}
function sortedPairs(o){return Object.entries(o).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]));}
function openStatsModal(){const s=computeStats(),meta=H.core.getData()?.agents_meta||{};
const cats=window.ExcludedCategories.listCategories().map(c=>({label:c.icon+' '+c.label,count:s.by_category[c.id],color:c.color}));
const agents=sortedPairs(s.by_agent).slice(0,5).map(([a,count])=>({label:meta[a]?.name||(a==='unassigned'?'담당 미확인':a),count}));
const tasks=Object.values(s.by_task).sort((a,b)=>b.count-a.count||a.id.localeCompare(b.id)).slice(0,10);
const el=H.el('<h2>제외 통계</h2><p>저장된 프리셋 '+s.presets+'개 기준. 연결된 블랙리스트를 반영하며 같은 작업이라도 프리셋별로 한 건씩 계산합니다.</p><div class="aico-stat-actions"><button data-snap>주간 스냅샷</button><button data-colors>카테고리 색상</button></div><div class="aico-stat-kpis"><article><small>총 제외</small><strong>'+s.total+'</strong></article><article><small>사유 있음</small><strong>'+s.withReason+'</strong></article><article><small>카테고리 수</small><strong>'+s.categoryCount+'</strong></article></div><h3>카테고리별 분포</h3>'+bars(cats,s.total)+'<h3>담당자별 TOP 5</h3>'+bars(agents,s.total)+'<h3>자주 제외된 작업 TOP 10</h3><ol class="aico-stat-ranking">'+(tasks.map(t=>'<li><span>'+H.esc(t.id+' '+t.title)+'</span><strong>'+t.count+'회</strong></li>').join('')||'<li>데이터가 없어요.</li>')+'</ol><h3>내보내기</h3><div class="aico-stat-actions"><button data-json>JSON</button><button data-csv>CSV</button><button data-close>닫기</button></div>');
H.bind(el,'[data-snap]',()=>window.StatsSnapshots?.openSnapshotsModal());
H.bind(el,'[data-colors]',()=>window.CategoryColors.openColorModal());
H.bind(el,'[data-json]',()=>window.StatsExport?.exportJSON());
H.bind(el,'[data-csv]',()=>window.StatsExport?.exportCSV());H.bind(el,'[data-close]',H.close);H.modal(el);}
window.ExcludedStats={computeStats,openStatsModal};
})();
