/* MEDCHECK: local recorded-dose calendar. No inference of a missed medicine
   from absent/pending data and no clinical dosing instructions. */
(function(root){
  'use strict';
  const STATUS_COLORS=Object.freeze({empty:'transparent',taken:'#3FB950',late:'#D29922',partial:'#F0883E',missed:'#F85149'});
  const STATUS_LABELS=Object.freeze({empty:'확정 기록 없음',taken:'복용 완료',late:'늦게 복용',partial:'일부 복용',missed:'미복용 기록'});
  const STATUS_LABELS_EN=Object.freeze({empty:'No confirmed record',taken:'Taken',late:'Taken late',partial:'Partly taken',missed:'Not taken (recorded)'});
  const STATUS_SYMBOLS=Object.freeze({empty:'–',taken:'✓',late:'⌚',partial:'◐',missed:'✕'});
  const statusKeys=Object.keys(STATUS_COLORS);
  const words={
    ko:{'heatmap.title':'복용 기록 캘린더','heatmap.selectDate':'날짜 선택','heatmap.viewDetails':'상세 보기','heatmap.aria':'{date}, {status}, 기록된 복용 {done}/{eligible}회, 제외한 건너뛰기 {skipped}회, 미확정 {pending}회, 일정 전 {future}회','heatmap.today':'오늘','heatmap.legend':'복용 기록 범례','heatmap.pendingNote':'건너뛰기·미확정 기록과 아직 시간이 되지 않은 일정은 복용률 및 미복용 계산에서 제외됩니다.','heatmap.emptyDetail':'확정된 복용 기록 없음'},
    en:{'heatmap.title':'Dose history calendar','heatmap.selectDate':'Select date','heatmap.viewDetails':'View details','heatmap.aria':'{date}, {status}, recorded taken {done} of {eligible}, excluded skipped {skipped}, pending {pending}, upcoming {future}','heatmap.today':'Today','heatmap.legend':'Dose history legend','heatmap.pendingNote':'Skipped, pending and upcoming doses are excluded from adherence and not-taken counts.','heatmap.emptyDetail':'No confirmed dose record'}
  };
  let serial=0;
  const mountListeners=new WeakMap();
  const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function language(lang){
    return String(lang||root.document?.documentElement?.lang||'ko').toLowerCase().startsWith('ko')?'ko':'en';
  }
  function text(t,key,vars={},lang){
    const lng=language(lang);
    const supplied=typeof t==='function'?t(key,vars):null;
    let str=typeof supplied==='string'&&supplied!==key?supplied:words[lng][key];
    if(!str&&key.startsWith('heatmap.status.')){
      const k=key.slice('heatmap.status.'.length);
      str=(lng==='ko'?STATUS_LABELS:STATUS_LABELS_EN)[k];
    }
    return String(str||key).replace(/\{(\w+)\}/g,(m,k)=>vars[k]===undefined?m:String(vars[k]));
  }
  function asDate(value){
    if(value==null||value==='')return null;
    if(typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)){
      const [y,m,d]=value.split('-').map(Number),x=new Date(y,m-1,d,12);
      return x.getFullYear()===y&&x.getMonth()===m-1&&x.getDate()===d?x:null;
    }
    const x=value instanceof Date?new Date(+value):new Date(value);
    return Number.isFinite(+x)?x:null;
  }
  function dateKey(value){
    const d=asDate(value);if(!d)return '';
    return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  }
  function shift(day,amount){const d=asDate(day);if(!d)return null;d.setHours(12,0,0,0);d.setDate(d.getDate()+amount);return d;}
  function recordsFrom(input){
    if(Array.isArray(input))return input;
    if(input&&Array.isArray(input.doses))return input.doses;
    if(input&&Array.isArray(input.records))return input.records;
    return [];
  }
  function validRows(input){
    const seen=new Set();
    return recordsFrom(input).filter(d=>{
      if(!d||typeof d!=='object'||!Number.isFinite(d.scheduledAt)||!asDate(d.scheduledAt))return false;
      const id=typeof d.id==='string'&&d.id?d.id:null;
      if(id&&seen.has(id))return false;
      if(id)seen.add(id);
      return true;
    });
  }
  function counts(dayDoses,now=Date.now()){
    const n=+(asDate(now)||new Date()),total={scheduled:0,taken:0,late:0,skipped:0,missed:0,pending:0,future:0,eligible:0,done:0};
    for(const dose of validRows(dayDoses)){
      if(!dose||typeof dose!=='object')continue;
      const scheduled=asDate(dose.scheduledAt);if(!scheduled)continue;
      total.scheduled++;
      const complete=dose.status==='taken'||dose.status==='late';
      const actual=Number.isFinite(dose.takenAt)&&asDate(dose.takenAt)?dose.takenAt:null;
      // A user may explicitly check an item early. Only an actual completed
      // timestamp from this same scheduled local day can resolve a future slot.
      const earlyConfirmed=complete&&actual!==null&&actual<=n&&dateKey(actual)===dateKey(dose.scheduledAt);
      if(+scheduled>n&&!earlyConfirmed){total.future++;continue;}
      // Pending (including an overdue but unresolved reminder) is unconfirmed.
      // Only explicitly resolved local records count in a completed denominator.
      switch(dose.status){
        case 'taken':total.taken++;break;
        case 'late':total.late++;break;
        case 'skipped':total.skipped++;break;
        case 'missed':total.missed++;break;
        default:total.pending++;
      }
    }
    total.done=total.taken+total.late;
    total.eligible=total.done+total.missed;
    return total;
  }
  function statusOf(c){
    if(c.eligible===0)return 'empty';
    if(c.done===0)return 'missed';
    if(c.done<c.eligible)return 'partial';
    return c.late>0?'late':'taken';
  }
  function determineCellStatus(dayDoses,now=Date.now()){
    if(dayDoses&&typeof dayDoses==='object'&&!Array.isArray(dayDoses)&&Object.hasOwn(dayDoses,'eligible')&&Object.hasOwn(dayDoses,'done'))return statusOf(dayDoses);
    return statusOf(counts(dayDoses,now));
  }
  function normalizeDays(value){return Number(value)===30?30:7;}
  function buildGridData(doses,days=7,now=Date.now()){
    // Also support named options without forcing callers to reshape source data.
    if(doses&&!Array.isArray(doses)&&typeof doses==='object'&&('days' in doses||'now' in doses||'todayTs' in doses)){
      const options=doses;days=options.days??options.period??days;now=options.now??options.todayTs??now;
    }
    days=normalizeDays(days);
    const today=asDate(now)||new Date(),todayKey=dateKey(today),byDay=Object.create(null);
    const start=shift(today,1-days),startKey=dateKey(start);
    for(const dose of validRows(doses)){
      if(!dose||typeof dose!=='object')continue;
      const key=dateKey(dose.scheduledAt);
      if(!key||key<startKey||key>todayKey)continue;
      if(!byDay[key])byDay[key]=[];
      byDay[key].push(dose);
    }
    const cols=days===7?7:6;
    return Array.from({length:days},(_,i)=>{
      const date=shift(start,i),key=dateKey(date),dayDoses=(byDay[key]||[]).slice().sort((a,b)=>+asDate(a.scheduledAt)-+asDate(b.scheduledAt));
      const c=counts(dayDoses,today);
      const status=statusOf(c);
      return {date:key,key,dateObj:date,status,...c,doses:dayDoses,isToday:key===todayKey,index:i,row:Math.floor(i/cols),col:i%cols};
    });
  }
  function renderLegend({t,lang,colorblind=false}={}){
    const label=text(t,'heatmap.legend',{},lang);
    return '<ul class="medcheck-heatmap__legend'+(colorblind?' is-colorblind':'')+'" aria-label="'+esc(label)+'">'+statusKeys.map(k=>'<li><span class="medcheck-heatmap__swatch is-'+k+'" style="--mh-color:'+STATUS_COLORS[k]+'" aria-hidden="true">'+esc(STATUS_SYMBOLS[k])+'</span><span>'+esc(text(t,'heatmap.status.'+k,{},lang))+'</span></li>').join('')+'</ul>';
  }
  function render({doses=[],days=7,period,now=Date.now(),todayTs,t,lang,colorblind=false,includeLegend=true}={}){
    days=normalizeDays(period??days);now=todayTs??now;
    const grid=buildGridData(doses,days,now),cols=days===7?7:6,rows=days===7?1:5;
    const cellW=50,cellH=46,gap=4,pad=3,W=cols*(cellW+gap)-gap+pad*2,H=rows*(cellH+gap)-gap+pad*2;
    const uid='medcheck-ht-'+(++serial),title=text(t,'heatmap.title',{},lang),out=['<svg class="medcheck-heatmap__svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+W+' '+H+'" role="group" aria-label="'+esc(title)+'">'];
    if(colorblind){
      out.push('<defs>'+
        '<pattern id="'+uid+'-taken" width="6" height="6" patternUnits="userSpaceOnUse"><path class="medcheck-heatmap__pattern" d="M0 6L6 0"/></pattern>'+
        '<pattern id="'+uid+'-late" width="6" height="6" patternUnits="userSpaceOnUse"><circle class="medcheck-heatmap__pattern-dot" cx="3" cy="3" r="1.2"/></pattern>'+
        '<pattern id="'+uid+'-partial" width="6" height="6" patternUnits="userSpaceOnUse"><path class="medcheck-heatmap__pattern" d="M0 2H6"/></pattern>'+
        '<pattern id="'+uid+'-missed" width="6" height="6" patternUnits="userSpaceOnUse"><path class="medcheck-heatmap__pattern" d="M0 0L6 6M0 6L6 0"/></pattern></defs>');
    }
    const labelFor=c=>text(t,'heatmap.aria',{date:c.date,status:text(t,'heatmap.status.'+c.status,{},lang),done:c.done,eligible:c.eligible,skipped:c.skipped,pending:c.pending,future:c.future},lang)+(c.isToday?', '+text(t,'heatmap.today',{},lang):'');
    function labelDay(c){const d=c.dateObj;return (d.getMonth()+1)+'/'+d.getDate();}
    grid.forEach(c=>{
      const x=pad+c.col*(cellW+gap),y=pad+c.row*(cellH+gap),key=c.key,k=c.status,fill=STATUS_COLORS[k],aria=esc(labelFor(c));
      out.push('<g class="medcheck-heatmap__cell mh-cell status-'+k+(c.isToday?' is-today':'')+'" role="button" tabindex="'+(c.isToday?'0':'-1')+'" data-date="'+key+'" data-key="'+key+'" data-status="'+k+'" aria-label="'+aria+'"><title>'+aria+'</title><rect class="medcheck-heatmap__base" x="'+x+'" y="'+y+'" width="'+cellW+'" height="'+cellH+'" rx="7" style="--mh-color:'+fill+'"/>');
      if(colorblind&&k!=='empty')out.push('<rect class="medcheck-heatmap__overlay" x="'+x+'" y="'+y+'" width="'+cellW+'" height="'+cellH+'" rx="7" fill="url(#'+uid+'-'+k+')" aria-hidden="true"/>');
      // Symbols and date are always visible, not just in colorblind mode.
      out.push('<text class="medcheck-heatmap__symbol" x="'+(x+cellW/2)+'" y="'+(y+16)+'" text-anchor="middle" dominant-baseline="middle" aria-hidden="true">'+STATUS_SYMBOLS[k]+'</text><text class="medcheck-heatmap__date" x="'+(x+cellW/2)+'" y="'+(y+35)+'" text-anchor="middle" dominant-baseline="middle" aria-hidden="true">'+labelDay(c)+'</text></g>');
    });
    out.push('</svg>');
    const alternative='<div class="medcheck-heatmap__select"><label>'+esc(text(t,'heatmap.selectDate',{},lang))+' <select data-mh-select>'+grid.slice().reverse().map(c=>'<option value="'+c.key+'">'+esc(c.date+' · '+text(t,'heatmap.status.'+c.status,{},lang))+'</option>').join('')+'</select></label><button type="button" data-mh-open>'+esc(text(t,'heatmap.viewDetails',{},lang))+'</button></div>';
    return '<div class="medcheck-heatmap medcheck-heatmap--'+days+(colorblind?' is-colorblind':'')+'">'+out.join('')+(includeLegend?renderLegend({t,lang,colorblind}):'')+'<p class="medcheck-heatmap__note">'+esc(text(t,'heatmap.pendingNote',{},lang))+'</p>'+alternative+'</div>';
  }
  function mount(container,opts={}){
    if(!container)return null;
    const existing=mountListeners.get(container);
    if(existing){container.removeEventListener('click',existing.click);container.removeEventListener('keydown',existing.key);}
    const grid=buildGridData(opts.doses??opts.records??[],opts.period??opts.days,opts.todayTs??opts.now??Date.now()),map=new Map(grid.map(c=>[c.key,c])),cols=grid.length===7?7:6;
    const active=container.contains(root.document?.activeElement)?root.document.activeElement?.closest?.('.medcheck-heatmap__cell')?.dataset.key:null;
    container.innerHTML=render({...opts,doses:opts.doses??opts.records??[]});
    function focusKey(key){
      const el=Array.from(container.querySelectorAll('.medcheck-heatmap__cell[data-key]')).find(e=>e.dataset.key===key);
      if(!el)return;
      container.querySelectorAll('.medcheck-heatmap__cell[tabindex="0"]').forEach(e=>e.setAttribute('tabindex','-1'));
      el.setAttribute('tabindex','0');el.focus();
    }
    if(active&&map.has(active))focusKey(active);
    const activate=key=>{const c=map.get(key);if(c&&typeof opts.onCellClick==='function')opts.onCellClick(c);};
    const click=e=>{
      const cell=e.target.closest?.('.medcheck-heatmap__cell[data-key]');
      if(cell){focusKey(cell.dataset.key);activate(cell.dataset.key);return;}
      if(e.target.closest?.('[data-mh-open]'))activate(container.querySelector('[data-mh-select]')?.value);
    };
    const key=e=>{
      const cell=e.target.closest?.('.medcheck-heatmap__cell[data-key]');
      if(!cell)return;
      if(e.key==='Enter'||e.key===' '){e.preventDefault();activate(cell.dataset.key);return;}
      const i=grid.findIndex(c=>c.key===cell.dataset.key),delta={ArrowLeft:-1,ArrowRight:1,ArrowUp:-cols,ArrowDown:cols};
      let next;
      if(Object.hasOwn(delta,e.key))next=grid[i+delta[e.key]];
      else if(e.key==='Home')next=grid[0];
      else if(e.key==='End')next=grid[grid.length-1];
      else return;
      e.preventDefault();if(next)focusKey(next.key);
    };
    container.addEventListener('click',click);container.addEventListener('keydown',key);mountListeners.set(container,{click,key});
    return {destroy(){const listeners=mountListeners.get(container);if(listeners&&listeners.click===click){container.removeEventListener('click',click);container.removeEventListener('keydown',key);mountListeners.delete(container);}}};
  }
  root.MedcheckHeatmap=Object.freeze({render,mount,renderLegend,buildGridData,determineCellStatus,STATUS_COLORS,STATUS_LABELS,STATUS_LABELS_EN,STATUS_SYMBOLS});
})(typeof window!=='undefined'?window:globalThis);
