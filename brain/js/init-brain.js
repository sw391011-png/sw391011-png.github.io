/* New dashboard modules. Legacy game, result-card, challenge and live rank code is left in app.js. */
(function(w,d){
  'use strict';
  let opts=null, current=null, mounted=false, returnFocus=null;
  const byId=id=>d.getElementById(id);
  const trans=(key,vars)=>opts?.t?.(key,vars)||key;
  const labels={reaction:'metric.r',memory:'metric.w',focus:'metric.s',time:'metric.t',pattern:'metric.p',go:'metric.go',nb:'metric.nb'};
  const text=(tag,value,cls)=>{const node=d.createElement(tag);node.textContent=String(value??'');if(cls)node.className=cls;return node;};
  function history(){return w.BrainStore?.loadHistory?.()||{records:{},meta:{}};}
  const pref=()=>opts?.getPrefs?.()||{};
  function displayTag(tag){const translated=trans('tag.'+tag);return translated==='tag.'+tag?tag:translated;}
  function closeDetail(){const dialog=byId('brain-day-detail');if(!dialog)return;
    if(typeof dialog.close==='function'&&dialog.open)dialog.close();else {dialog.hidden=true;dialog.removeAttribute('open');returnFocus?.focus?.();}}
  function showDetail(key,rec){
    const dialog=byId('brain-day-detail'),body=byId('brain-day-detail-body');if(!dialog||!body)return;
    const title=byId('brain-day-detail-title');title.textContent=trans('brain.detail.title',{date:key});
    body.replaceChildren();returnFocus=d.activeElement;
    if(!rec){body.append(text('p',trans('brain.detail.empty')));}
    else {
      const grade=w.BrainMigrate.gradeOf(rec.score);
      const grd=typeof grade==='string'?grade:grade?.key;
      body.append(text('p',trans('brain.detail.score',{score:rec.score,grade:trans('grade.'+grd+'.name')}),'brain-detail-score'));
      const timestamp=new Date(rec.ts);
      const localTime=!rec.timeUnknown&&Number.isFinite(timestamp.valueOf())?timestamp.toLocaleTimeString(d.documentElement.lang||'ko',{hour:'2-digit',minute:'2-digit'}):'—';
      body.append(text('p',trans('brain.detail.meta',{time:localTime,mode:trans(rec.mode==='full'?'result.modeFull':'result.modeQuick')}),'brain-detail-meta'));
      const dl=d.createElement('dl');dl.className='brain-detail-metrics';
      Object.keys(labels).forEach(k=>{const v=rec.metrics?.[k];if(k==='go'||k==='nb'){if(typeof v!=='number')return;}const label=trans(labels[k]);dl.append(text('dt',label),text('dd',typeof v==='number'&&Number.isFinite(v)?String(Math.round(v)):trans('brain.detail.notMeasured')));});
      body.append(dl);
      if(Array.isArray(rec.tags)&&rec.tags.length)body.append(text('p',trans('brain.detail.tags',{tags:rec.tags.map(displayTag).join(' · ')})));
      if(Array.isArray(rec.attempts)&&rec.attempts.length)body.append(text('p',trans('brain.detail.retests',{n:rec.attempts.length})));
    }
    if(typeof dialog.showModal==='function'){if(!dialog.open)dialog.showModal();}else{dialog.hidden=false;dialog.setAttribute('open','');dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');}
    byId('brain-day-close')?.focus();
  }
  function renderHeatmap(){
    if(!opts)return;const h=history(), el=byId('heatmap-container');
    const meta=h.meta||{};
    const streak=byId('heatmap-streak');
    if(streak)streak.textContent=trans('brain.heatmap.streak',{current:meta.streakCurrent||0,best:meta.streakBest||0});
    if(el)w.BrainHeatmap?.mount?.(el,{records:h.records,todayTs:Date.now(),colorblind:!!pref().cb,onCellClick:showDetail,t:trans});
  }
  function renderRadar(rec){
    if(!opts||!rec)return;current=rec;const el=byId('radar-container');if(!el)return;
    const day=w.BrainChartDates?.shiftDate?.(rec.date||new Date(rec.ts||Date.now()),-1)||new Date(Number(rec.ts||Date.now())-86400000);
    const median=w.BrainRadar.computeMedian(history().records,day);
    el.innerHTML=w.BrainRadar.render({current:rec,median,size:340,t:trans});
  }
  function refresh(){
    if(!opts)return;
    const warning=byId('brain-storage-warning');if(warning){const status=w.BrainMigrate.migrate();warning.hidden=!!status.ok;warning.textContent=status.ok?'':trans('brain.record.migrationWarning');}
    const theme=byId('theme-settings');if(theme)w.BrainTheme?.renderSettings?.(theme,{t:trans});
    renderHeatmap();const a=byId('analysis-container');if(a)w.BrainAnalysis?.render?.(a,{t:trans});
    if(current)renderRadar(current);
  }
  function init(options){
    opts=options;if(mounted){refresh();return;}mounted=true;
    const dialog=byId('brain-day-detail');
    byId('brain-day-close')?.addEventListener('click',closeDetail);
    dialog?.addEventListener('click',e=>{if(e.target===dialog)closeDetail();});
    dialog?.addEventListener('close',()=>{if(returnFocus?.isConnected)returnFocus.focus();else byId('heatmap-container')?.querySelector('[tabindex="0"]')?.focus();returnFocus=null;});
    dialog?.addEventListener('keydown',e=>{if(e.key==='Escape'&&!dialog.showModal){e.preventDefault();closeDetail();}if(e.key==='Tab'&&!dialog.showModal){e.preventDefault();byId('brain-day-close')?.focus();}});
    d.addEventListener('brain:history-changed',()=>{renderHeatmap();if(current)renderRadar(current);});
    const a=byId('analysis-container');if(a)w.BrainAnalysis?.mount?.(a,{t:trans});
    refresh();
  }
  w.BrainUI={init,refresh,renderHeatmap,renderRadar,showDetail,closeDetail};
})(window,document);
