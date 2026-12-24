(function(){
'use strict';
const H=window.AicoStatsCommon,S=window.StatsSnapshots;
function payload(){const snapshots=S.loadSnapshots();return {generated_at:new Date().toISOString(),trend:S.computeTrend(snapshots),snapshots};}
function exportJSON(){const p=payload();H.download('aico-weekly-snapshots-'+H.stamp()+'.json',JSON.stringify(p,null,2),'application/json');return p;}
function buildCSV(p){const cats=window.ExcludedCategories.listCategories(),t=p.trend,meta=H.core.getData()?.agents_meta||{};const agents=[...new Set(p.snapshots.flatMap(s=>Object.keys(s.stats.by_agent||{})))].sort();
const rows=[['주차','주차라벨','저장시각','자동여부','총제외','사유','커버리지','프리셋',...cats.map(c=>c.label)],...p.snapshots.map(s=>[s.week,S.getWeekLabel(s.week),s.saved_at,s.auto?'Y':'N',s.stats.total,s.stats.withReason,s.stats.coverage,s.stats.presets,...cats.map(c=>s.stats.by_category?.[c.id]||0)]),[],['주간 델타','값'],['총 제외',t.totalDelta??'—'],...cats.map(c=>[c.label,t.by_category[c.id]??'—']),[],['에이전트별 추이',...agents.map(a=>meta[a]?.name||a)],...p.snapshots.map(s=>[s.week,...agents.map(a=>s.stats.by_agent?.[a]||0)]),[],['요약','값'],['저장 주 수',p.snapshots.length],['최신 주',t.current?.week||'—'],['이전 주',t.previous?.week||'—']];
return H.csvRows(rows);}
function exportCSV(){const csv=buildCSV(payload());H.download('aico-weekly-snapshots-'+H.stamp()+'.csv',csv,'text/csv;charset=utf-8');return csv;}
window.SnapshotsExport={exportJSON,exportCSV,buildCSV};
})();
