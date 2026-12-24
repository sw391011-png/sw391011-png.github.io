(function(w){
  'use strict';
  function diffFilters(before,after){
    const norm=w.RenderKanbanFilters.normalizeFilters,b=norm(before),a=norm(after);
    const added={},removed={},changed={};
    for(const key of ['assignees','priorities','excluded']){
      const na=a[key].filter(x=>!b[key].includes(x)),nr=b[key].filter(x=>!a[key].includes(x));
      if(na.length)added[key]=na;if(nr.length)removed[key]=nr;
    }
    if(a.search!==b.search)changed.search={before:b.search,after:a.search};
    for(const key of ['excluded_reasons','excluded_reason_categories']){
      const delta={};
      for(const id of new Set([...Object.keys(b[key]),...Object.keys(a[key])]))if((a[key][id]||'')!==(b[key][id]||''))delta[id]={before:b[key][id]||'',after:a[key][id]||''};
      if(Object.keys(delta).length)changed[key]=delta;
    }
    return {added,removed,changed};
  }
  function summarizeDiff(diff,agentsMeta={}){
    const keyLabels={assignees:'담당자',priorities:'우선순위',excluded:'제외'},pLabels={high:'높음',mid:'보통',low:'낮음'},out=[];
    for(const [kind,verb] of [['removed','제거'],['added','추가']]){
      for(const [k,items] of Object.entries(diff[kind]||{})){
        const label=x=>k==='assignees'?(agentsMeta[x]?.name||x):k==='priorities'?(pLabels[x]||x):x;
        out.push((keyLabels[k]||k)+' '+verb+': '+items.map(label).join(', '));
      }
    }
    if(diff.changed?.search)out.push('검색 '+(diff.changed.search.after?'변경: '+diff.changed.search.after:'초기화'));
    if(diff.changed?.excluded_reasons)out.push('제외 사유 '+Object.keys(diff.changed.excluded_reasons).length+'건 변경');
    if(diff.changed?.excluded_reason_categories)out.push('제외 카테고리 '+Object.keys(diff.changed.excluded_reason_categories).length+'건 변경');
    return out.join(' · ')||'변경 사항 없음';
  }
  function countChanges(before,after){const d=diffFilters(before,after);return Object.values(d.added).reduce((a,x)=>a+x.length,0)+Object.values(d.removed).reduce((a,x)=>a+x.length,0)+(d.changed.search?1:0)+Object.keys(d.changed.excluded_reasons||{}).length+Object.keys(d.changed.excluded_reason_categories||{}).length;}
  function notifyDiff(before,after,agentsMeta){if(!countChanges(before,after))return;w.Toast?.show({type:'info',title:'필터 변경',message:summarizeDiff(diffFilters(before,after),agentsMeta),sound:false});}
  w.FilterDiff={diffFilters,summarizeDiff,notifyDiff,countChanges};
})(window);
