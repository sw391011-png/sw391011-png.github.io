/* Brain Radar — five fixed axes; unavailable dimensions remain missing, never zero. */
(function (root) {
  'use strict';
  const AXES = Object.freeze([
    {key:'reaction',label:'반응속도',legacy:'r',i18n:'radar.axis.reaction'},
    {key:'memory',label:'작업기억',legacy:'w',i18n:'radar.axis.memory'},
    {key:'focus',label:'집중력',legacy:'s',i18n:'radar.axis.focus'},
    {key:'time',label:'시간감각',legacy:'t',i18n:'radar.axis.time'},
    {key:'pattern',label:'패턴기억',legacy:'p',i18n:'radar.axis.pattern'}
  ].map(Object.freeze));
  const words = {'radar.current':'내 점수','radar.median':'이전 7일 중앙값','radar.missing':'미측정','radar.noMedian':'이전 7일 비교 기록 없음','radar.summary':'{current}; {median}'};
  const escape = value => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function translate(t,key,vars={},fallback) {
    let s;
    if(typeof t==='function') s=t(key,vars);
    if(typeof s!=='string'||s===key) s=words[key]??fallback??key;
    return s.replace(/\{(\w+)\}/g,(m,k)=>vars[k] == null ? m : String(vars[k]));
  }
  function validScore(x) {return typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=100;}
  function getMetrics(value) {
    const rec=value&&typeof value==='object'?value:{}, data=rec.metrics&&typeof rec.metrics==='object'?rec.metrics:rec;
    const out={};
    for(const axis of AXES){
      const v=[data[axis.key],data[axis.legacy],rec[axis.legacy]].find(validScore);
      if(validScore(v))out[axis.key]=v;
    }
    return out;
  }
  function asDate(value) {
    if(typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      const [y,m,d]=value.split('-').map(Number), dt=new Date(y,m-1,d,12);
      return dt.getFullYear()===y&&dt.getMonth()===m-1&&dt.getDate()===d?dt:null;
    }
    if(value==null||value==='')return null;
    const d=value instanceof Date?new Date(value.getTime()):new Date(value);
    return Number.isFinite(+d)?d:null;
  }
  function localKey(value) {
    const dt=asDate(value);
    return dt?dt.getFullYear()+'-'+String(dt.getMonth()+1).padStart(2,'0')+'-'+String(dt.getDate()).padStart(2,'0'):'';
  }
  function shiftDate(value,days) {
    const dt=asDate(value);
    if(!dt)return null;
    dt.setHours(12,0,0,0);dt.setDate(dt.getDate()+days);return dt;
  }
  /* Accept store envelope, date-keyed object or legacy records array.
     If input contains multiple runs per day, prefer earliest actual timestamp
     (legacy site dayReps uses the first measurement of each day). */
  function dailyRecords(records) {
    const source=records?.records??records?.runs??records?.history??records;
    const res=Object.create(null);
    const times=Object.create(null);
    function add(rec,dateHint) {
      if(!rec||typeof rec!=='object')return;
      const date=localKey(dateHint)||localKey(rec.dateKey)||localKey(rec.date)||localKey(rec.ts??rec.timestamp);
      if(!date)return;
      const time=asDate(rec.ts??rec.timestamp)?.getTime()??Infinity;
      if(!Object.prototype.hasOwnProperty.call(res,date)||time<times[date]){
        res[date]=rec;times[date]=time;
      }
    }
    if(Array.isArray(source))source.forEach(rec=>add(rec));
    else if(source&&typeof source==='object'){
      Object.entries(source).forEach(([key,rec])=>{
        if(Array.isArray(rec))rec.forEach(r=>add(r,key));
        else add(rec,key);
      });
    }
    return res;
  }
  function computeMedian(records,todayTs=new Date()) {
    const end=asDate(todayTs)||new Date(), endKey=localKey(end), beginKey=localKey(shiftDate(end,-6)), byDay=dailyRecords(records);
    const values=Object.keys(byDay).filter(k=>k>=beginKey&&k<=endKey).map(k=>getMetrics(byDay[k]));
    const median={};
    for(const {key} of AXES){
      const a=values.map(r=>r[key]).filter(validScore).sort((x,y)=>x-y);
      if(a.length){const i=Math.floor(a.length/2);median[key]=a.length%2?a[i]:(a[i-1]+a[i])/2;}
    }
    return median;
  }
  function fmtScore(n) {return validScore(n)?String(Math.round(n*10)/10):'—';}
  function renderRadar({current,median,size=320,t}={}) {
    const W=Number.isFinite(Number(size))?Math.max(260,Math.min(640,Number(size))):320, H=W, cx=W/2,cy=H/2+8,maxR=Math.min(W,H)*.32;
    const now=getMetrics(current), old=getMetrics(median), missing=translate(t,'radar.missing');
    const coords=(i,val) => {const angle=-Math.PI/2+2*Math.PI*i/AXES.length, r=maxR*val/100;return [Math.round((cx+Math.cos(angle)*r)*100)/100,Math.round((cy+Math.sin(angle)*r)*100)/100];};
    const labels=AXES.map(a=>translate(t,a.i18n,{},a.label));
    const nowLabel=translate(t,'radar.current'), medianLabel=translate(t,'radar.median');
    const summarize=(data)=>AXES.map((a,i)=>labels[i]+' '+(validScore(data[a.key])?fmtScore(data[a.key]):missing)).join(', ');
    const showOld=AXES.some(a=>validScore(old[a.key]));
    const aria=nowLabel+': '+summarize(now)+'; '+(showOld?medianLabel+': '+summarize(old):translate(t,'radar.noMedian'));
    const points=(val)=>AXES.map((_,i)=>coords(i,val).join(',')).join(' ');
    const parts=[33,66,100].map(x=>'<polygon class="brain-radar__grid" points="'+points(x)+'" />');
    AXES.forEach((axis,i)=>{const [x,y]=coords(i,100);parts.push('<line class="brain-radar__axis" x1="'+cx+'" y1="'+cy+'" x2="'+x+'" y2="'+y+'"/>');});
    function trace(data,kind) {
      const values=AXES.map(a=>data[a.key]), known=values.map(validScore);
      if(known.every(Boolean)){
        parts.push('<polygon class="brain-radar__'+kind+'" points="'+values.map((v,i)=>coords(i,v).join(',')).join(' ')+'"/>');
      }else{
        /* Adjacent available axes only. A missing measurement creates a real gap,
           not a misleading edge/area passing through a guessed point. */
        values.forEach((v,i)=>{
          const j=(i+1)%AXES.length;
          if(known[i]&&known[j]){
            const [x1,y1]=coords(i,v),[x2,y2]=coords(j,values[j]);
            parts.push('<path class="brain-radar__'+kind+' brain-radar__partial" d="M'+x1+','+y1+' L'+x2+','+y2+'"/>');
          }
        });
      }
      values.forEach((v,i)=>{if(!known[i])return;const [x,y]=coords(i,v);
        if(kind==='current')parts.push('<circle class="brain-radar__marker" data-axis="'+AXES[i].key+'" cx="'+x+'" cy="'+y+'" r="3.6"/>');
        else parts.push('<rect class="brain-radar__median-marker" x="'+(x-2.6)+'" y="'+(y-2.6)+'" width="5.2" height="5.2" rx=".5"/>');
      });
    }
    if(showOld)trace(old,'median');
    trace(now,'current');
    AXES.forEach((axis,i)=>{
      const angle=-Math.PI/2+2*Math.PI*i/AXES.length;
      const lx=cx+Math.cos(angle)*(maxR+38),ly=cy+Math.sin(angle)*(maxR+38);
      const anchor=i===0?'middle':Math.cos(angle)>0?'end':'start';
      const x=Math.min(W-5,Math.max(5,lx)),y=Math.min(H-25,Math.max(13,ly));
      /* Labels hug the safe edges on the left/right so long Korean/English
         names never get cut off at narrow sizes. */
      const v=now[axis.key];
      parts.push('<text class="brain-radar__label" x="'+x.toFixed(1)+'" y="'+y.toFixed(1)+'" text-anchor="'+anchor+'">'+escape(labels[i])+'</text>');
      parts.push('<text class="brain-radar__value'+(!validScore(v)?' is-missing':'')+'" x="'+x.toFixed(1)+'" y="'+(y+15).toFixed(1)+'" text-anchor="'+anchor+'">'+escape(fmtScore(v))+'</text>');
    });
    const chart='<svg class="brain-radar__svg" role="img" aria-label="'+escape(aria)+'" viewBox="0 0 '+W+' '+H+'" style="max-width:'+W+'px" xmlns="http://www.w3.org/2000/svg">'+parts.join('')+'</svg>';
    const legend='<figcaption class="brain-radar__legend" aria-hidden="true"><span><i class="brain-radar__legend-current"></i>'+escape(nowLabel)+'</span>'+(showOld?'<span><i class="brain-radar__legend-median"></i>'+escape(medianLabel)+'</span>':'<span>'+escape(translate(t,'radar.noMedian'))+'</span>')+'<span>— '+escape(missing)+'</span></figcaption>';
    return '<figure class="brain-radar">'+chart+legend+'</figure>';
  }
  root.BrainRadar=Object.freeze({AXES,render:renderRadar,computeMedian});
  /* Shared non-UI helpers are used by the heatmap, with no persistence/write. */
  root.BrainChartDates=Object.freeze({asDate,localKey,shiftDate,dailyRecords,translate,escape,validScore});
})(typeof window!=='undefined'?window:globalThis);
