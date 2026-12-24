/* MEDCHECK: local record-only adherence dashboard (no network, no medical advice). */
(function (root) {
  'use strict';
  var DAYS = [7, 30];
  var ELIGIBLE = new Set(['taken','late','missed']);
  var SLOT_KEYS = ['emptyAM','morning','lunch','dinner','bed','afternoon','evening','night'];
  var DEFAULTS = {
    ko: {
      'adh.thisWeek':'이번 주 복용 기록률', 'adh.previousWeek':'지난주', 'adh.rate':'{n}%', 'adh.noData':'기록 없음',
      'adh.count':'완료 {done}/{total}회', 'adh.change':'지난주 대비 {delta}%p', 'adh.streak':'연속 완료 기록', 'adh.days':'{n}일',
      'adh.missedWeek':'이번 주 놓침 기록', 'adh.missedCount':'{n}회', 'adh.missedNote':'놓침으로 확정된 기록만 집계해요.', 'adh.best':'최고 {n}일', 'adh.streakNote':'기록 기준 · 오늘 미완료 기록은 아직 집계하지 않아요.',
      'adh.period7':'최근 7일', 'adh.period30':'최근 30일', 'adh.range':'{start} ~ {end}',
      'adh.byMed':'약별 복용 기록률', 'adh.lowRecord':'낮은 기록률', 'adh.byMedEmpty':'완료·지연·놓침으로 기록된 복용이 아직 없어요.',
      'adh.insights':'기록에서 발견한 패턴', 'adh.insightNeed':'5일 이상 기록되면 패턴을 보여드려요. 현재 {n}일 기록.',
      'adh.insightEmpty':'선택한 기간에 표시할 패턴이 없어요.',
      'adh.insightSlot':'{slot}에 놓침으로 기록된 비율은 {rate}% ({missed}/{total}회)예요.',
      'adh.insightWeekday':'{day}요일에 놓침으로 기록된 비율은 {rate}% ({missed}/{total}회)예요.',
      'adh.insightMed':'{name}의 복용 완료 기록률은 {rate}% ({done}/{total}회)예요.',
      'adh.insightStreak':'완료로 기록된 날이 {n}일 연속이에요.',
      'adh.disclaimer':'이 기기에 기록된 완료·지연·놓침만 집계합니다. 건너뜀·대기·아직 시간이 되지 않은 미완료 일정 및 기록 없는 복용은 비율에서 제외합니다. 오늘 예정된 복용을 미리 완료하고 기록한 경우에는 포함합니다. 복약 여부의 실제 증명이나 건강 평가가 아닙니다.',
      'adh.detailTitle':'{date} 복용 기록', 'adh.close':'닫기', 'adh.detailEmpty':'해당 날짜에 기록된 복용이 없어요.',
      'adh.scheduled':'예정 {time}', 'adh.takenTime':'기록한 복용 시각 {time}', 'adh.note':'메모: {note}', 'adh.unknownName':'약 이름 미등록',
      'adh.unknownScheduled':'예정 시각 미상', 'adh.legacyName':'이전 기록 (약 이름 미상)', 'adh.status.taken':'완료', 'adh.status.late':'늦게 완료', 'adh.status.missed':'놓침', 'adh.status.skipped':'건너뜀', 'adh.status.pending':'대기',
      'adh.slot.emptyAM':'아침 공복', 'adh.slot.morning':'아침', 'adh.slot.lunch':'점심 식후','adh.slot.dinner':'저녁 식후','adh.slot.bed':'취침 전', 'adh.slot.afternoon':'오후', 'adh.slot.evening':'저녁', 'adh.slot.night':'밤',
      'adh.weekday.0':'일', 'adh.weekday.1':'월', 'adh.weekday.2':'화','adh.weekday.3':'수','adh.weekday.4':'목','adh.weekday.5':'금','adh.weekday.6':'토'
    },
    en: {
      'adh.thisWeek':'This week’s recorded adherence', 'adh.previousWeek':'Last week', 'adh.rate':'{n}%', 'adh.noData':'No records',
      'adh.count':'{done}/{total} completed', 'adh.change':'{delta} pp vs last week', 'adh.streak':'Completed-day streak', 'adh.days':'{n} day(s)',
      'adh.missedWeek':'Missed records this week', 'adh.missedCount':'{n} dose(s)', 'adh.missedNote':'Only confirmed missed records are counted.', 'adh.best':'Best {n} day(s)', 'adh.streakNote':'Based on records · today stays open until its records are complete.',
      'adh.period7':'Last 7 days', 'adh.period30':'Last 30 days', 'adh.range':'{start} – {end}',
      'adh.byMed':'Recorded adherence by medicine', 'adh.lowRecord':'Low recorded completion', 'adh.byMedEmpty':'No taken, late or missed doses recorded yet.',
      'adh.insights':'Patterns in your records', 'adh.insightNeed':'Patterns appear after 5 days of records. Currently {n} day(s).',
      'adh.insightEmpty':'No patterns to display in the selected period.',
      'adh.insightSlot':'{rate}% ({missed}/{total}) of recorded {slot} doses were marked missed.',
      'adh.insightWeekday':'{rate}% ({missed}/{total}) of recorded doses on {day} were marked missed.',
      'adh.insightMed':'{name} has {rate}% recorded completion ({done}/{total}).',
      'adh.insightStreak':'{n} consecutive day(s) of recorded completion.',
      'adh.disclaimer':'Only taken, late and missed records on this device contribute to percentages. Skipped, pending, upcoming incomplete and unrecorded doses are excluded. Completed early doses scheduled today are included. This does not establish actual medication use or assess health.',
      'adh.detailTitle':'Dose records for {date}', 'adh.close':'Close', 'adh.detailEmpty':'No recorded doses on this date.',
      'adh.scheduled':'Scheduled {time}', 'adh.takenTime':'Recorded dose time {time}', 'adh.note':'Note: {note}', 'adh.unknownName':'Unnamed medicine',
      'adh.unknownScheduled':'Scheduled time unknown', 'adh.legacyName':'Legacy record (medicine unknown)', 'adh.status.taken':'Taken', 'adh.status.late':'Taken late', 'adh.status.missed':'Missed', 'adh.status.skipped':'Skipped', 'adh.status.pending':'Pending',
      'adh.slot.emptyAM':'morning empty stomach', 'adh.slot.morning':'morning', 'adh.slot.lunch':'after lunch','adh.slot.dinner':'after dinner','adh.slot.bed':'bedtime', 'adh.slot.afternoon':'afternoon', 'adh.slot.evening':'evening', 'adh.slot.night':'night',
      'adh.weekday.0':'Sundays', 'adh.weekday.1':'Mondays', 'adh.weekday.2':'Tuesdays','adh.weekday.3':'Wednesdays','adh.weekday.4':'Thursdays','adh.weekday.5':'Fridays','adh.weekday.6':'Saturdays'
    }
  };
  var state = { panel:null, days:7, opts:{}, detail:null, returnFocus:null, langObserver:null };
  function language(doc) { return String(doc && doc.documentElement.lang || 'ko').toLowerCase().split('-')[0] === 'ko' ? 'ko' : 'en'; }
  function fmtPack(key, vars, doc) {
    var pack=DEFAULTS[language(doc)], value=pack[key] == null ? key : pack[key];
    return vars ? value.replace(/\{(\w+)\}/g,function(m,k){return vars[k] == null ? m : String(vars[k]);}) : value;
  }
  function tFor(opts,doc) {
    return function(key,vars){
      var value = typeof opts.t === 'function' ? opts.t(key,vars) : null;
      return value != null && value !== key ? String(value) : fmtPack(key,vars,doc);
    };
  }
  function timestamp(v) { return typeof v === 'number' && Number.isFinite(v) && Number.isFinite(new Date(v).getTime()) ? v : null; }
  function validNow(now) { return now instanceof Date ? now.getTime() : (timestamp(now) !== null ? now : Date.now()); }
  function dayKey(v) {
    var d = v instanceof Date ? v : new Date(v);
    return Number.isFinite(d.getTime()) ? String(d.getFullYear()).padStart(4,'0')+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0') : null;
  }
  function localDay(key) {
    if (typeof key !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(key)) return null;
    var parts=key.split('-').map(Number), d=new Date(parts[0],parts[1]-1,parts[2]);
    return dayKey(d)===key ? d : null;
  }
  function shiftDate(d,n) { var out=new Date(d.getTime()); out.setDate(out.getDate()+n);return out; }
  function startOfDay(now) { var d=new Date(now);d.setHours(0,0,0,0);return d; }
  function startOfWeek(now) { var d=startOfDay(now);return shiftDate(d,-((d.getDay()+6)%7)); }
  function loadDoses() {
    if (!root.MedcheckMigrate || typeof root.MedcheckMigrate.loadDoses !== 'function') return [];
    try { var rows=root.MedcheckMigrate.loadDoses();return Array.isArray(rows)?rows:[]; } catch (_) { return []; }
  }
  function validRows(doses) {
    var seen=new Set();
    return (Array.isArray(doses)?doses:[]).filter(function(d){
      if(!d||typeof d!=='object'||timestamp(d.scheduledAt)===null) return false;
      var id=typeof d.id==='string'&&d.id?d.id:null;
      if(id&&seen.has(id)) return false;
      if(id)seen.add(id);
      return true;
    });
  }
  function observedNow(d,now){
    if(d.scheduledAt<=now)return true;
    return (d.status==='taken'||d.status==='late')&&timestamp(d.takenAt)!==null&&d.takenAt<=now&&dayKey(d.scheduledAt)===dayKey(now)&&dayKey(d.takenAt)===dayKey(d.scheduledAt);
  }
  function eligible(doses, now, start, end) {
    return validRows(doses).filter(function(d){
      return ELIGIBLE.has(d.status)&&observedNow(d,now)&&(start==null||d.scheduledAt>=start)&&(end==null||d.scheduledAt<end);
    });
  }
  function stats(rows) {
    var taken=0,late=0,missed=0;
    rows.forEach(function(d){if(d.status==='taken')taken++;else if(d.status==='late')late++;else if(d.status==='missed')missed++;});
    var completed=taken+late,total=completed+missed;
    return {taken:taken,late:late,missed:missed,completed:completed,total:total,rate:total?completed/total*100:null};
  }
  function computeWeeklyAdherence(doses,weeksAgo,now) {
    // weeksAgo=0 is this local Monday–Sunday, 1 is last week.
    now=validNow(now);weeksAgo=Number.isInteger(weeksAgo)&&weeksAgo>=0?Math.min(520,weeksAgo):0;
    var start=shiftDate(startOfWeek(now),-7*weeksAgo),next=shiftDate(start,7),prev=shiftDate(start,-7);
    function summarise(from,to){
      var confirmed=eligible(doses,now,from.getTime(),to.getTime()),s=stats(confirmed);
      s.skipped=validRows(doses).filter(function(d){return d.status==='skipped'&&d.scheduledAt<=now&&d.scheduledAt>=from.getTime()&&d.scheduledAt<to.getTime();}).length;
      s.days=new Set(confirmed.map(function(d){return dayKey(d.scheduledAt);})).size;
      s.start=dayKey(from);s.end=dayKey(shiftDate(to,-1));return s;
    }
    var current=summarise(start,next),previous=summarise(prev,start);
    var delta=current.rate===null||previous.rate===null?null:current.rate-previous.rate;
    return Object.assign({current:current,previous:previous,previousRate:previous.rate,prevRate:previous.rate,delta:delta},current);
  }
  function computeAdherenceStreak(doses,now) {
    now=validNow(now);var today=startOfDay(now),todayKey=dayKey(today),groups=new Map();
    eligible(doses,now).forEach(function(d){var k=dayKey(d.scheduledAt);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(d);});
    // A complete day must have observed completed records, no recorded miss.
    // Skipped, historical unresolved and unrecorded entries never become misses.
    var good=new Set();groups.forEach(function(rows,key){var s=stats(rows);if(s.total>0&&s.missed===0)good.add(key);});
    // Today is still open when there's any known pending/future scheduled dose.
    validRows(doses).forEach(function(d){if(d.status!=='skipped'&&(d.status==='pending'||!observedNow(d,now)))good.delete(dayKey(d.scheduledAt));});
    var current=0,best=0,streak=0,last=null;
    Array.from(good).sort().forEach(function(key){var adjacent=last&&dayKey(shiftDate(localDay(last),1))===key;streak=adjacent?streak+1:1;best=Math.max(best,streak);last=key;});
    var todayMissed=(groups.get(todayKey)||[]).some(function(d){return d.status==='missed';});
    // No entry/no complete entry for today is tolerated until today resolves.
    // An explicit missed entry today immediately breaks a current streak.
    if(!todayMissed){var cursor=good.has(todayKey)?today:shiftDate(today,-1);while(good.has(dayKey(cursor))){current++;cursor=shiftDate(cursor,-1);}}
    return {current:current,best:best};
  }
  function recentRows(doses,days,now) {
    now=validNow(now);days=DAYS.indexOf(Number(days))>=0?Number(days):30;
    var start=shiftDate(startOfDay(now),1-days);
    return eligible(doses,now,start.getTime(),shiftDate(startOfDay(now),1).getTime());
  }
  function groupByMed(rows) {
    var map=new Map();rows.forEach(function(d){
      if(d.legacyAggregate===true)return;
      var name=typeof d.medName==='string'?d.medName.trim():'';
      var id=(typeof d.medId==='string'||typeof d.medId==='number')&&String(d.medId)?String(d.medId):null;
      if(!id&&!name)return;
      var k=id?'id:'+id:'name:'+name;
      if(!map.has(k))map.set(k,{medId:id,medName:name,rows:[]});
      var g=map.get(k);if(name)g.medName=name;g.rows.push(d);
    });
    return Array.from(map.values()).map(function(g){return Object.assign({medId:g.medId,medName:g.medName},stats(g.rows));}).sort(function(a,b){return a.rate-b.rate||b.total-a.total||a.medName.localeCompare(b.medName);});
  }
  function computeByMed(doses,days,now) {return groupByMed(recentRows(doses,days,now));}
  function generateInsights(doses,days,now) {
    now=validNow(now);var rows=recentRows(doses,days,now),daysRecorded=new Set(rows.map(function(r){return dayKey(r.scheduledAt);})).size;
    if(daysRecorded<5)return [];
    var insights=[],slotMap=new Map(),weekMap=new Map();
    rows.forEach(function(d){
      if(!d.legacyAggregate&&!d.timeUnknown&&SLOT_KEYS.indexOf(d.doseSlot)!==-1){if(!slotMap.has(d.doseSlot))slotMap.set(d.doseSlot,[]);slotMap.get(d.doseSlot).push(d);}
      var day=new Date(d.scheduledAt).getDay();if(!weekMap.has(day))weekMap.set(day,[]);weekMap.get(day).push(d);
    });
    function worst(map,threshold,type){
      return Array.from(map.entries()).map(function(entry){var s=stats(entry[1]);return Object.assign({type:type,key:entry[0],missedRate:s.missed/s.total*100},s);}).filter(function(s){return s.missedRate>=threshold;}).sort(function(a,b){return b.missedRate-a.missedRate||b.total-a.total||String(a.key).localeCompare(String(b.key));})[0];
    }
    var slot=worst(slotMap,30,'slot'),weekday=worst(weekMap,40,'weekday'),med=groupByMed(rows).filter(function(m){return m.total>=5&&m.rate<70;})[0];
    if(slot)insights.push(slot);if(weekday)insights.push(weekday);if(med)insights.push(Object.assign({type:'med'},med));
    var streak=computeAdherenceStreak(doses,now);if(streak.current>=3)insights.push({type:'streak',days:streak.current});
    return insights.slice(0,2);
  }
  function create(doc,tag,cls,value){var el=doc.createElement(tag);if(cls)el.className=cls;if(value!=null)el.textContent=value;return el;}
  function format(n,precision){if(n==null||!Number.isFinite(n))return '—';return String(Math.round(n*Math.pow(10,precision||0))/Math.pow(10,precision||0));}
  function rate(n,t){return n===null?'—':t('adh.rate',{n:format(n)});}
  function delta(n){if(n===null)return '—';var rounded=Math.round(n*10)/10;return (rounded>0?'▲ +':rounded<0?'▼ −':'')+format(Math.abs(rounded),1);}
  function renderKPI(container,weekly,streak,opts){
    if(!container)return;if(!weekly||!Object.prototype.hasOwnProperty.call(weekly,'rate')){opts=weekly||{};var ds=loadDoses();weekly=computeWeeklyAdherence(ds,0);streak=computeAdherenceStreak(ds);}opts=opts||{};var doc=container.ownerDocument,t=tFor(opts,doc),frag=doc.createDocumentFragment();
    var c=create(doc,'section','adh-kpi-card');c.appendChild(create(doc,'h3','adh-kpi-label',t('adh.thisWeek')));c.appendChild(create(doc,'b','adh-kpi-number '+(weekly.rate===null?'':weekly.rate>=90?'adh-rate-good':weekly.rate>=70?'adh-rate-warn':'adh-rate-low'),rate(weekly.rate,t)));
    c.appendChild(create(doc,'p','adh-kpi-caption',t('adh.range',{start:weekly.start,end:weekly.end})));
    c.appendChild(create(doc,'p','adh-kpi-caption',weekly.total?t('adh.count',{done:weekly.completed,total:weekly.total}):t('adh.noData')));
    var prev=create(doc,'p','adh-kpi-caption',t('adh.previousWeek')+' '+rate(weekly.previousRate,t));
    if(weekly.delta!==null){prev.appendChild(doc.createTextNode(' · '));prev.appendChild(create(doc,'span','adh-delta '+(weekly.delta>0?'adh-delta-up':weekly.delta<0?'adh-delta-down':''),t('adh.change',{delta:delta(weekly.delta)})));}c.appendChild(prev);frag.appendChild(c);
    var s=create(doc,'section','adh-kpi-card');s.appendChild(create(doc,'h3','adh-kpi-label',t('adh.streak')));s.appendChild(create(doc,'b','adh-kpi-number',t('adh.days',{n:streak.current})));s.appendChild(create(doc,'p','adh-kpi-caption',t('adh.best',{n:streak.best})));s.appendChild(create(doc,'p','adh-kpi-caption',t('adh.streakNote')));frag.appendChild(s);var m=create(doc,'section','adh-kpi-card');m.appendChild(create(doc,'h3','adh-kpi-label',t('adh.missedWeek')));m.appendChild(create(doc,'b','adh-kpi-number',weekly.total?t('adh.missedCount',{n:weekly.missed}):'—'));m.appendChild(create(doc,'p','adh-kpi-caption',t('adh.missedNote')));frag.appendChild(m);container.replaceChildren(frag);
  }
  function renderByMed(container,byMed,opts){
    if(!container)return;if(!Array.isArray(byMed)){opts=byMed||{};byMed=computeByMed(loadDoses(),state.days);}opts=opts||{};var doc=container.ownerDocument,t=tFor(opts,doc),frag=doc.createDocumentFragment();frag.appendChild(create(doc,'h3','adh-subtitle',t('adh.byMed')));
    if(!byMed.length)frag.appendChild(create(doc,'p','adh-empty',t('adh.byMedEmpty')));
    else{var ul=create(doc,'ul','adh-med-list');byMed.forEach(function(m,index){var low=m.rate<80&&index<Math.max(1,Math.ceil(byMed.length*.2)),li=create(doc,'li','adh-med-row'+(low?' is-low':'')),meta=create(doc,'div','adh-med-meta'),name=create(doc,'strong','adh-med-name',m.medName||t('adh.unknownName')),value=create(doc,'b','adh-med-rate',rate(m.rate,t));meta.appendChild(name);meta.appendChild(value);li.appendChild(meta);var track=create(doc,'div','adh-med-track'),fill=create(doc,'span','adh-med-fill');fill.style.width=(m.rate==null?0:Math.max(0,Math.min(100,m.rate)))+'%';track.setAttribute('aria-hidden','true');track.appendChild(fill);li.appendChild(track);li.appendChild(create(doc,'p','adh-med-count',t('adh.count',{done:m.completed,total:m.total})));if(low)li.appendChild(create(doc,'p','adh-low-label','⚠ '+t('adh.lowRecord')));ul.appendChild(li);});frag.appendChild(ul);}container.replaceChildren(frag);
  }
  function renderInsights(container,insights,daysRecorded,opts){
    if(!container)return;if(!Array.isArray(insights)){opts=insights||{};var ds=loadDoses(),now=Date.now();insights=generateInsights(ds,state.days,now);daysRecorded=new Set(recentRows(ds,state.days,now).map(function(d){return dayKey(d.scheduledAt);})).size;}opts=opts||{};var doc=container.ownerDocument,t=tFor(opts,doc),frag=doc.createDocumentFragment();frag.appendChild(create(doc,'h3','adh-subtitle',t('adh.insights')));
    if(daysRecorded<5){container.hidden=true;container.replaceChildren();return;}container.hidden=false;
    if(!insights.length)frag.appendChild(create(doc,'p','adh-empty',t('adh.insightEmpty')));
    else {var ul=create(doc,'ul','adh-insight-list');insights.forEach(function(i){var str;
      if(i.type==='slot')str=t('adh.insightSlot',{slot:t('adh.slot.'+i.key),rate:format(i.missedRate),missed:i.missed,total:i.total});
      else if(i.type==='weekday')str=t('adh.insightWeekday',{day:t('adh.weekday.'+i.key),rate:format(i.missedRate),missed:i.missed,total:i.total});
      else if(i.type==='med')str=t('adh.insightMed',{name:i.medName||t('adh.unknownName'),rate:format(i.rate),done:i.completed,total:i.total});
      else if(i.type==='streak')str=t('adh.insightStreak',{n:i.days});
      if(str)ul.appendChild(create(doc,'li','adh-insight '+(i.type==='streak'?'is-good':'is-warn'),(i.type==='streak'?'✨ ':'⚠ ')+str));});frag.appendChild(ul);}container.replaceChildren(frag);
  }
  function closeDetail(){
    if(state.detail){if(state.detail.open&&typeof state.detail.close==='function')state.detail.close();else{state.detail.removeAttribute('open');state.detail.hidden=true;restoreFocus();}}
  }
  function restoreFocus(){var el=state.returnFocus;state.returnFocus=null;if(el&&el.isConnected&&typeof el.focus==='function')el.focus();}
  function buildDialog(doc){
    if(state.detail&&state.detail.ownerDocument===doc)return state.detail;
    var dialog=create(doc,'dialog','adh-detail-dialog');dialog.id='medcheck-day-detail';dialog.setAttribute('aria-labelledby','medcheck-day-detail-title');
    var h=create(doc,'h3','adh-detail-title');h.id='medcheck-day-detail-title';dialog.appendChild(h);var body=create(doc,'div','adh-detail-body');dialog.appendChild(body);var btn=create(doc,'button','adh-detail-close');btn.type='button';dialog.appendChild(btn);
    btn.addEventListener('click',closeDetail);dialog.addEventListener('close',restoreFocus);dialog.addEventListener('click',function(e){if(e.target===dialog){var r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeDetail();}});
    dialog.addEventListener('keydown',function(e){if(typeof dialog.showModal!=='function'){if(e.key==='Escape'){e.preventDefault();closeDetail();}else if(e.key==='Tab'){e.preventDefault();btn.focus();}}});doc.body.appendChild(dialog);state.detail=dialog;return dialog;
  }
  function dayDetail(date){
    if(!localDay(date)||!state.panel)return;var doc=state.panel.ownerDocument,t=tFor(state.opts,doc),dialog=buildDialog(doc),body=dialog.querySelector('.adh-detail-body'),btn=dialog.querySelector('.adh-detail-close');
    if(!dialog.open)state.returnFocus=doc.activeElement;dialog.querySelector('h3').textContent=t('adh.detailTitle',{date:date});btn.textContent=t('adh.close');
    var rows=validRows(loadDoses()).filter(function(d){return dayKey(d.scheduledAt)===date;}).sort(function(a,b){return a.scheduledAt-b.scheduledAt;});
    var frag=doc.createDocumentFragment();
    if(!rows.length)frag.appendChild(create(doc,'p','adh-empty',t('adh.detailEmpty')));
    else {var ul=create(doc,'ul','adh-detail-list');rows.forEach(function(d){
      var li=create(doc,'li','adh-detail-item'),name=create(doc,'b','adh-detail-name',d.legacyAggregate?t('adh.legacyName'):(d.medName||t('adh.unknownName'))),code=['taken','late','missed','skipped','pending'].indexOf(d.status)>=0?d.status:'pending',tag=create(doc,'span','adh-detail-status adh-detail-'+code,t('adh.status.'+code));
      var header=create(doc,'div','adh-detail-head');header.appendChild(name);header.appendChild(tag);li.appendChild(header);
      function timeText(n){return new Intl.DateTimeFormat(language(doc),{hour:'numeric',minute:'2-digit'}).format(new Date(n));}
      li.appendChild(create(doc,'p','adh-detail-caption',d.timeUnknown||d.legacyAggregate?t('adh.unknownScheduled'):t('adh.scheduled',{time:timeText(d.scheduledAt)})));
      if(timestamp(d.takenAt)!==null&&(code==='taken'||code==='late'))li.appendChild(create(doc,'p','adh-detail-caption',t('adh.takenTime',{time:timeText(d.takenAt)})));
      if(typeof d.note==='string'&&d.note)li.appendChild(create(doc,'p','adh-detail-caption',t('adh.note',{note:d.note})));
      ul.appendChild(li);});frag.appendChild(ul);}
    body.replaceChildren(frag);if(!dialog.open){if(typeof dialog.showModal==='function')dialog.showModal();else{dialog.hidden=false;dialog.setAttribute('open','');dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');}}btn.focus();
  }
  function renderDashboard(opts){
    if(opts&&typeof opts==='object')state.opts=Object.assign({},state.opts,opts);
    var panel=state.panel||root.document&&root.document.getElementById('adherence-panel');if(!panel)return null;
    state.panel=panel;var doc=panel.ownerDocument,t=tFor(state.opts,doc),doses=loadDoses(),now=Date.now(),days=state.days;
    var weekly=computeWeeklyAdherence(doses,0,now),streak=computeAdherenceStreak(doses,now),byMed=computeByMed(doses,days,now),insights=generateInsights(doses,days,now),daysRecorded=new Set(recentRows(doses,days,now).map(function(r){return dayKey(r.scheduledAt);})).size;
    renderKPI(doc.getElementById('adherence-kpi'),weekly,streak,state.opts);renderByMed(doc.getElementById('adherence-bymed'),byMed,state.opts);renderInsights(doc.getElementById('adherence-insights'),insights,daysRecorded,state.opts);
    panel.querySelectorAll('[data-adherence-days]').forEach(function(b){var n=Number(b.getAttribute('data-adherence-days'));if(DAYS.indexOf(n)!==-1){b.textContent=t('adh.period'+n);b.setAttribute('aria-pressed',String(n===days));b.classList.toggle('active',n===days);}});
    var heatmap=doc.getElementById('adherence-heatmap'),legend=doc.getElementById('adherence-legend');
    if(heatmap&&root.MedcheckHeatmap&&typeof root.MedcheckHeatmap.mount==='function'){
      var colorblind=typeof state.opts.colorblind==='function'?!!state.opts.colorblind():!!state.opts.colorblind;
      if(state.opts.colorblind==null)colorblind=doc.body.classList.contains('colorblind')||doc.documentElement.hasAttribute('data-colorblind')&&doc.documentElement.getAttribute('data-colorblind')!=='false';
      root.MedcheckHeatmap.mount(heatmap,{doses:doses,days:days,colorblind:colorblind,t:t,includeLegend:false,onCellClick:function(value){var key=typeof value==='string'?value:value&&(value.key||value.dateKey||value.date);if(!localDay(key))return;var rows=validRows(loadDoses()).filter(function(d){return dayKey(d.scheduledAt)===key;});doc.dispatchEvent(new CustomEvent('medcheck:day-select',{detail:{date:key,dateKey:key,key:key,doses:rows}}));}});
      if(legend&&typeof root.MedcheckHeatmap.renderLegend==='function'){
        var l=root.MedcheckHeatmap.renderLegend({t:t,colorblind:colorblind});
        if(typeof l==='string')legend.innerHTML=l;else if(l&&l.nodeType)legend.replaceChildren(l);
      }
    }
    var disclaimer=panel.querySelector('.adh-disclaimer');if(disclaimer)disclaimer.textContent=t('adh.disclaimer');
    return {weekly:weekly,streak:streak,byMed:byMed,insights:insights,daysRecorded:daysRecorded};
  }
  function init(opts){
    if(root.MEDCHECK_I18N)Object.keys(root.MEDCHECK_I18N).forEach(function(lang){var pack=DEFAULTS[lang==='ko'?'ko':'en'];Object.keys(pack).forEach(function(key){if(root.MEDCHECK_I18N[lang][key]==null)root.MEDCHECK_I18N[lang][key]=pack[key];});});
    opts=opts||{};state.opts=Object.assign({},state.opts,opts);if(DAYS.indexOf(Number(opts.days))>=0)state.days=Number(opts.days);
    var doc=root.document,panel=doc&&doc.getElementById('adherence-panel');if(!panel)return null;
    if(state.panel!==panel||!state.bound){
      state.panel=panel;state.bound=true;
      panel.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('[data-adherence-days]');if(!b||!panel.contains(b))return;var n=Number(b.getAttribute('data-adherence-days'));if(DAYS.indexOf(n)>=0){state.days=n;renderDashboard();}});
      doc.addEventListener('medcheck:doses-changed',function(){closeDetail();renderDashboard();});
      doc.addEventListener('medcheck:day-select',function(e){var detail=e.detail||{},key=typeof detail==='string'?detail:detail.date||detail.dateKey||detail.key;if(localDay(key))dayDetail(key);});
      if(typeof root.MutationObserver==='function'){state.langObserver=new root.MutationObserver(function(){closeDetail();renderDashboard();});state.langObserver.observe(doc.documentElement,{attributes:true,attributeFilter:['lang','data-colorblind']});}
    }
    return renderDashboard();
  }
  var api=Object.freeze({loadDoses:loadDoses,computeWeeklyAdherence:computeWeeklyAdherence,computeAdherenceStreak:computeAdherenceStreak,computeByMed:computeByMed,generateInsights:generateInsights,renderKPI:renderKPI,renderByMed:renderByMed,renderInsights:renderInsights,renderDashboard:renderDashboard,init:init});
  root.MedcheckAdherence=api;
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  if(root.document){if(root.document.readyState==='loading')root.document.addEventListener('DOMContentLoaded',function(){init();},{once:true});else init();}
})(typeof window!=='undefined'?window:globalThis);
