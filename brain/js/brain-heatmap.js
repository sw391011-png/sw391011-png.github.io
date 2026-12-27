/* Brain calendar heatmap: 13 local Monday–Sunday weeks, with semantic dates. */
(function(root){
  'use strict';
  const GRADE_COLORS=Object.freeze({drain:'#f2795f',cloudy:'#f2a35f',normal:'#f4c15d',clear:'#59a4f7',full:'#6fe7c1'});
  const GRADE_PATTERNS=Object.freeze({drain:'cross',cloudy:'diag',normal:'horiz',clear:'dot',full:null});
  const GRADE_SYMBOLS=Object.freeze({drain:'✕',cloudy:'△',normal:'○',clear:'◐',full:'●'});
  const NAMES={drain:'방전',cloudy:'흐림',normal:'보통',clear:'맑음',full:'풀충전'};
  const WORDS={'heatmap.title':'최근 13주 캘린더','heatmap.recorded':'{date}, {grade}, {score}점','heatmap.emptyDay':'{date}, 기록 없음','heatmap.future':'{date}, 미래 날짜','heatmap.select':'기록 날짜','heatmap.open':'상세 보기','heatmap.noRecords':'아직 기록이 없어요. 측정을 시작해 보세요.','heatmap.month':'{month}월','heatmap.weekday.mon':'월','heatmap.weekday.wed':'수','heatmap.weekday.fri':'금','heatmap.weekday.sun':'일'};
  const CELL_SIZE=13,CELL_GAP=3,WEEKS=13,LEFT_PAD=28,TOP_PAD=18,STEP=CELL_SIZE+CELL_GAP;
  let seq=0;
  function helpers(){return root.BrainChartDates;}
  function tr(t,key,vars={},fallback){
    const value=helpers()?.translate(t,key,vars,WORDS[key]??fallback);
    return value??String(WORDS[key]??fallback??key).replace(/\{(\w+)\}/g,(m,k)=>vars[k] == null ? m : vars[k]);
  }
  function gradeOf(rec){
    if(rec&&Object.hasOwn(GRADE_COLORS,rec.grade))return rec.grade;
    const s=rec?.score;
    if(!helpers().validScore(s))return null;
    return s>=90?'full':s>=75?'clear':s>=55?'normal':s>=35?'cloudy':'drain';
  }
  function buildGridData(records,todayTs=new Date()){
    const {asDate,localKey,shiftDate,dailyRecords}=helpers();
    const today=asDate(todayTs)||new Date(),todayKey=localKey(today),daysFromMon=(today.getDay()+6)%7;
    const start=shiftDate(today,-daysFromMon-(WEEKS-1)*7),daily=dailyRecords(records),cells=[];
    for(let i=0;i<WEEKS*7;i++){
      const date=shiftDate(start,i),key=localKey(date),isFuture=key>todayKey,isToday=key===todayKey;
      const candidate=!isFuture&&Object.hasOwn(daily,key)?daily[key]:null;
      cells.push({key,date,weekIndex:Math.floor(i/7),dayIndex:i%7,record:candidate&&helpers().validScore(candidate.score)?candidate:null,isFuture,isToday});
    }
    return cells;
  }
  function buildMonthLabels(cells){
    const output=[];
    let last='';
    for(let i=0;i<cells.length;i+=7){
      /* The Monday column represents its week. If the month starts midweek,
         show that new month at this week (one label per week). */
      const week=cells.slice(i,i+7);
      const first=week[0],lastCell=week[week.length-1];if(!first||!lastCell)continue;
      const date=i===0?first.date:lastCell.date;
      const k=date.getFullYear()+'-'+date.getMonth();
      if(k!==last){output.push({weekIndex:first.weekIndex,month:date.getMonth()+1,year:date.getFullYear()});last=k;}
    }
    return output;
  }
  function renderHeatmap({records,todayTs=new Date(),colorblind=false,t}={}){
    const {escape}=helpers(),cells=buildGridData(records,todayTs),uid='brain-ht-'+(++seq);
    const width=LEFT_PAD+WEEKS*STEP+2,height=TOP_PAD+7*STEP+3;
    const pref=(key)=>tr(t,key);
    const filled=cells.filter(c=>!!c.record);
    const labelFor=c=>{
      if(c.isFuture)return tr(t,'heatmap.future',{date:c.key});
      if(c.record){const g=gradeOf(c.record);return tr(t,'heatmap.recorded',{date:c.key,grade:tr(t,'grade.'+g+'.name',{},NAMES[g]),score:c.record.score});}
      return tr(t,'heatmap.emptyDay',{date:c.key});
    };
    const out=['<svg class="brain-heatmap__svg" viewBox="0 0 '+width+' '+height+'" role="group" aria-label="'+escape(pref('heatmap.title'))+'" xmlns="http://www.w3.org/2000/svg">'];
    if(colorblind){
      out.push('<defs>'+
        '<pattern id="'+uid+'-diag" width="4" height="4" patternUnits="userSpaceOnUse"><path class="brain-heatmap__pattern" d="M-1 1L1 -1M0 4L4 0M3 5L5 3"/></pattern>'+
        '<pattern id="'+uid+'-dot" width="4" height="4" patternUnits="userSpaceOnUse"><circle class="brain-heatmap__pattern-dot" cx="2" cy="2" r=".75"/></pattern>'+
        '<pattern id="'+uid+'-horiz" width="4" height="4" patternUnits="userSpaceOnUse"><path class="brain-heatmap__pattern" d="M0 1H4"/></pattern>'+
        '<pattern id="'+uid+'-cross" width="5" height="5" patternUnits="userSpaceOnUse"><path class="brain-heatmap__pattern" d="M0 0L5 5M5 0L0 5"/></pattern></defs>');
    }
    buildMonthLabels(cells).forEach(m=>out.push('<text class="brain-heatmap__caption" x="'+(LEFT_PAD+m.weekIndex*STEP)+'" y="11" aria-hidden="true">'+escape(tr(t,'heatmap.month.'+m.month,{},tr(t,'heatmap.month',{month:m.month})))+'</text>'));
    ['mon','','wed','','fri','','sun'].forEach((w,i)=>{if(w)out.push('<text class="brain-heatmap__caption" x="'+(LEFT_PAD-4)+'" y="'+(TOP_PAD+i*STEP+CELL_SIZE/2+3)+'" text-anchor="end" aria-hidden="true">'+escape(pref('heatmap.weekday.'+w))+'</text>');});
    cells.forEach(c=>{
      const x=LEFT_PAD+c.weekIndex*STEP,y=TOP_PAD+c.dayIndex*STEP,g=c.record?gradeOf(c.record):null;
      const cls='ht-cell '+(g?'ht-cell--filled':'ht-cell--empty')+(c.isToday?' is-today':'')+(c.isFuture?' is-future':'');
      const aria=escape(labelFor(c)),pat=g&&GRADE_PATTERNS[g];
      /* Roving tab stop: today gets the one Tab focus; arrows visit the other
         date buttons. Future dates stay visually present but noninteractive. */
      const attrs=c.isFuture?'aria-hidden="true"':'role="button" tabindex="'+(c.isToday?'0':'-1')+'" aria-label="'+aria+'" data-key="'+c.key+'"';
      out.push('<g class="'+cls+'" '+attrs+'><title>'+aria+'</title><rect class="ht-cell__base" x="'+x+'" y="'+y+'" width="'+CELL_SIZE+'" height="'+CELL_SIZE+'" rx="2.3"'+(g?' style="fill:'+GRADE_COLORS[g]+'"':'')+'/>');
      if(g){
        if(colorblind&&pat)out.push('<rect class="ht-cell__overlay" x="'+x+'" y="'+y+'" width="'+CELL_SIZE+'" height="'+CELL_SIZE+'" rx="2.3" fill="url(#'+uid+'-'+pat+')" aria-hidden="true"/>');
        if(colorblind)out.push('<text class="ht-cell__symbol" x="'+(x+CELL_SIZE/2)+'" y="'+(y+CELL_SIZE/2+.5)+'" text-anchor="middle" dominant-baseline="middle" aria-hidden="true">'+GRADE_SYMBOLS[g]+'</text>');
      }
      out.push('</g>');
    });
    out.push('</svg>');
    const legend='<ul class="heatmap-legend" aria-label="'+escape(pref('heatmap.title'))+'">'+Object.keys(GRADE_COLORS).map(g=>'<li><span class="heatmap-legend__swatch" style="background:'+GRADE_COLORS[g]+'" aria-hidden="true">'+GRADE_SYMBOLS[g]+'</span><span>'+escape(tr(t,'grade.'+g+'.name',{},NAMES[g]))+'</span></li>').join('')+'</ul>';
    /* A large native date control is an alternative to tiny dense grid cells
       for touch, switch control and keyboard users. */
    const detail=filled.length?'<div class="heatmap-select"><label>'+escape(pref('heatmap.select'))+' <select data-ht-select>'+filled.slice().reverse().map(c=>'<option value="'+c.key+'">'+escape(labelFor(c))+'</option>').join('')+'</select></label><button type="button" class="btn ghost" data-ht-open>'+escape(pref('heatmap.open'))+'</button></div>':'<p class="heatmap-empty">'+escape(pref('heatmap.noRecords'))+'</p>';
    return '<div class="brain-heatmap'+(colorblind?' is-colorblind':'')+'">'+out.join('')+legend+detail+'</div>';
  }
  const mounted=new WeakMap();
  function mountHeatmap(container,opts={}) {
    if(!container)return null;
    const old=mounted.get(container);
    if(old){container.removeEventListener('click',old.click);container.removeEventListener('keydown',old.keydown);}
    const cells=buildGridData(opts.records,opts.todayTs),byKey=new Map(cells.filter(c=>!c.isFuture).map(c=>[c.key,c]));
    // Preserve focused date when a history/theme/lang re-render replaces elements.
    const focused=container.contains(document.activeElement)?document.activeElement?.closest?.('.ht-cell')?.dataset.key:null;
    container.innerHTML=renderHeatmap(opts);
    function focusKey(key){
      const target=Array.from(container.querySelectorAll('.ht-cell[data-key]')).find(n=>n.dataset.key===key);
      if(!target)return;
      container.querySelectorAll('.ht-cell[tabindex="0"]').forEach(n=>n.setAttribute('tabindex','-1'));
      target.setAttribute('tabindex','0');target.focus();
    }
    if(focused&&byKey.has(focused))focusKey(focused);
    const activate=(key)=>{
      const cell=byKey.get(key);
      if(!cell)return;
      if(typeof opts.onCellClick==='function')opts.onCellClick(key,cell.record);
    };
    const click=e=>{
      const el=e.target.closest?.('.ht-cell[data-key]');
      if(el){focusKey(el.dataset.key);activate(el.dataset.key);return;}
      if(e.target.closest?.('[data-ht-open]'))activate(container.querySelector('[data-ht-select]')?.value);
    };
    const keydown=e=>{
      const el=e.target.closest?.('.ht-cell[data-key]');
      if(!el)return;
      const idx=cells.findIndex(c=>c.key===el.dataset.key);
      const delta={ArrowLeft:-7,ArrowRight:7,ArrowUp:-1,ArrowDown:1};
      if(e.key==='Enter'||e.key===' '){e.preventDefault();activate(el.dataset.key);return;}
      let target;
      if(Object.hasOwn(delta,e.key))target=cells[idx+delta[e.key]];
      else if(e.key==='Home')target=cells[0];
      else if(e.key==='End')target=cells.find(c=>c.isToday);
      else return;
      e.preventDefault();
      if(target&&!target.isFuture)focusKey(target.key);
    };
    container.addEventListener('click',click);container.addEventListener('keydown',keydown);
    mounted.set(container,{click,keydown});
    return {destroy(){const m=mounted.get(container);if(m&&m.click===click){container.removeEventListener('click',click);container.removeEventListener('keydown',keydown);mounted.delete(container);}}};
  }
  root.BrainHeatmap=Object.freeze({render:renderHeatmap,mount:mountHeatmap,buildGridData,buildMonthLabels,GRADE_COLORS,GRADE_PATTERNS,GRADE_SYMBOLS,CELL_SIZE,CELL_GAP,WEEKS,LEFT_PAD,TOP_PAD});
})(typeof window!=='undefined'?window:globalThis);
