(function(){
'use strict';
const H=window.AicoStatsCommon;
function exportJSON(){const s=window.ExcludedStats.computeStats();H.download('aico-excluded-stats-'+H.stamp()+'.json',JSON.stringify({generated_at:new Date().toISOString(),...s},null,2),'application/json');return s;}
function buildCSV(s){const labels=Object.fromEntries(window.ExcludedCategories.listCategories().map(c=>[c.id,c.label])),meta=H.core.getData()?.agents_meta||{};
return H.csvRows([['카테고리','건수'],...Object.entries(s.by_category).map(([k,v])=>[labels[k]||k,v]),[],['에이전트','건수'],...Object.entries(s.by_agent).map(([k,v])=>[meta[k]?.name||k,v]),[],['작업 ID','작업 제목','담당자','건수'],...Object.values(s.by_task).map(t=>[t.id,t.title,meta[t.agent]?.name||t.agent,t.count]),[],['요약','값'],['총 제외',s.total],['사유 있음',s.withReason],['카테고리 지정',s.withCategory],['사유 커버리지',s.coverage],['프리셋 수',s.presets]]);
}
function exportCSV(){const csv=buildCSV(window.ExcludedStats.computeStats());H.download('aico-excluded-stats-'+H.stamp()+'.csv',csv,'text/csv;charset=utf-8');return csv;}
window.StatsExport={exportJSON,exportCSV,buildCSV};
})();
