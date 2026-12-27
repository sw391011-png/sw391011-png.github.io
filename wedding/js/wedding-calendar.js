/* 경조사 캘린더 — 저장은 기기 안에서만, 날짜 계산은 한국 시간 기준. */
(function () {
  'use strict';
  const KEY = 'wedding_calendar_events', NOTIFIED = 'wedding_calendar_notified';
  const EVENT_TYPES = {
    wedding: { label: '결혼', color: '#3B82F6', icon: '💍' },
    funeral: { label: '장례', color: '#64748B', icon: '🕯️' },
    birthday: { label: '돌잔치·생일', color: '#F59E0B', icon: '🎈' },
    other: { label: '기타', color: '#8B5CF6', icon: '📌' }
  };
  const CAL_RSVP_OPTIONS = { attending: '참석', absent: '불참', pending: '미정' };
  const REMINDER_OPTIONS = [7, 3, 1, 0], WEEKDAYS = ['일','월','화','수','목','금','토'];
  const DAY = 86400000, KST = 9 * 3600000;
  const ui = () => window.WeddingUI;
  const esc = value => String(value ?? '').replace(/[&<>"']/g, x => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[x]);
  const read = (key, fallback) => { try { return ui().read(key, fallback); } catch (_) { return fallback; } };
  const write = (key, value) => ui().write(key, value);
  const toast = msg => ui().toast(msg);
  const isoDate = ms => new Date(ms).toISOString().slice(0,10);
  const todayKey = (now=Date.now()) => isoDate(Number(now) + KST);
  function wallDate(key) {
    if (typeof key !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(key)) return NaN;
    const ms = Date.parse(key + 'T00:00:00Z');
    return Number.isFinite(ms) && isoDate(ms) === key ? ms : NaN;
  }
  const validTime = value => value === '' || /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
  function ddayFrom(dateStr, timeStr='', now=Date.now()) {
    const t = wallDate(dateStr), diff = Math.round((t-wallDate(todayKey(now)))/DAY);
    return !Number.isFinite(diff) ? {diff:null,label:'날짜 미정',tone:'gray'} :
      diff < 0 ? {diff,label:'지남',tone:'gray'} :
      diff === 0 ? {diff,label:'오늘',tone:'red'} :
      {diff,label:'D-'+diff,tone:diff<=3?'red':diff<=7?'yellow':'gray'};
  }
  function normalize(ev) {
    if (!ev || typeof ev.id !== 'string' || !ev.id || !Number.isFinite(wallDate(ev.date))) return null;
    const str=(v,n)=>typeof v==='string'?v.slice(0,n):'';
    const title=str(ev.title,100).trim(); if(!title) return null;
    return { id:ev.id.slice(0,150), title, eventType:Object.hasOwn(EVENT_TYPES,ev.eventType)?ev.eventType:'other',
      personName:str(ev.personName,60), date:ev.date, time:validTime(ev.time||'')?ev.time||'':'',
      location:str(ev.location,200), note:str(ev.note,500), rsvp:Object.hasOwn(CAL_RSVP_OPTIONS,ev.rsvp)?ev.rsvp:'pending',
      reminderDays:[...new Set(Array.isArray(ev.reminderDays)?ev.reminderDays.filter(x=>REMINDER_OPTIONS.includes(x)):[])],
      createdAt:Number.isFinite(ev.createdAt)?ev.createdAt:Date.now() };
  }
  function load() {
    const data=read(KEY,{version:1,items:[]});
    return { version:1,items:data&&Array.isArray(data.items)?data.items.map(normalize).filter(Boolean):[] };
  }
  function save(items) {
    if (!write(KEY,{version:1,items})) return false;
    document.dispatchEvent(new CustomEvent('calendar:changed'));
    return true;
  }
  const chronological=(a,b)=>(a.date+a.time).localeCompare(b.date+b.time);
  function upcomingEvents(limit=60, now=Date.now()) {
    return load().items.filter(e=>e.date>=todayKey(now)).sort(chronological).slice(0,limit);
  }

  // RFC 5545 TEXT escaping; UTC date-times from Korea local wall clock.
  function escapeICS(value) { return String(value??'').replace(/\\/g,'\\\\').replace(/\r\n|\r|\n/g,'\\n').replace(/[,;]/g,m=>'\\'+m); }
  const utcString = ms => new Date(ms).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z');
  function toICSDate(date,time='') {
    if (!Number.isFinite(wallDate(date)) || !validTime(time)) throw new Error('잘못된 날짜 또는 시각');
    if (!time) return date.replace(/-/g,'');
    return utcString(Date.parse(date+'T'+time+':00Z')-KST);
  }
  function foldLine(line) {
    let out='', bytes=0;
    const enc=new TextEncoder();
    for (const char of line) {
      const size=enc.encode(char).length;
      if(bytes+size>75){out+='\r\n ';bytes=1;}
      out+=char;bytes+=size;
    }
    return out;
  }
  function buildICSEvent(ev) {
    ev=normalize(ev); if(!ev) throw new Error('올바르지 않은 일정');
    const lines=['BEGIN:VEVENT','UID:'+escapeICS(ev.id)+'@wedding.local','DTSTAMP:'+utcString(Date.now())];
    if (ev.time) {
      const start=Date.parse(ev.date+'T'+ev.time+':00Z')-KST;
      lines.push('DTSTART:'+utcString(start),'DTEND:'+utcString(start+3600000));
    } else {
      lines.push('DTSTART;VALUE=DATE:'+toICSDate(ev.date),'DTEND;VALUE=DATE:'+isoDate(wallDate(ev.date)+DAY).replace(/-/g,''));
    }
    lines.push('SUMMARY:'+escapeICS(ev.title),'DESCRIPTION:'+escapeICS([ev.personName && '대상: '+ev.personName,'참석 여부: '+CAL_RSVP_OPTIONS[ev.rsvp],ev.note].filter(Boolean).join('\n')),'LOCATION:'+escapeICS(ev.location));
    ev.reminderDays.forEach(d=>lines.push('BEGIN:VALARM','TRIGGER:'+(d===0?'-PT0M':'-P'+d+'D'),'ACTION:DISPLAY','DESCRIPTION:경조사 일정 확인','END:VALARM'));
    lines.push('END:VEVENT'); return lines.map(foldLine).join('\r\n');
  }
  function buildICS(events) {
    return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Wedding//Calendar KO//KO','CALSCALE:GREGORIAN',...events.map(buildICSEvent),'END:VCALENDAR',''].join('\r\n');
  }
  function downloadICS(events,filename) {
    if (!events.length) return toast('저장할 일정이 없어요.');
    const blob=new Blob([buildICS(events)],{type:'text/calendar;charset=utf-8'}), url=URL.createObjectURL(blob), a=document.createElement('a');
    a.href=url;a.download=filename;a.hidden=true;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),4000);
    toast('캘린더 파일을 저장했어요.');
  }
  const safeFile = name=>name.replace(/[\\/:*?"<>|\u0000-\u001f]/g,'_').slice(0,70);
  function exportEvents(events,filename) {
    if(!events.length)return toast('저장할 일정이 없어요.');
    if(confirm('캘린더 파일에는 일정 제목·장소·대상자·메모가 포함될 수 있어요. 다른 앱으로 가져오기 전에 내용을 확인하세요. 저장할까요?'))downloadICS(events,filename);
  }

  // 브라우저가 허락하고 페이지가 실행 중일 때만 알림. 제목/메모/연락처는 OS 알림에 싣지 않음.
  function checkAndNotify(now=Date.now()) {
    if (!('Notification' in window) || Notification.permission!=='granted') return 0;
    const raw=read(NOTIFIED,{}), map=Object.create(null);
    if(!raw || !Number.isFinite(raw.__enabled)) return 0;
    map.__enabled=raw.__enabled;
    if(raw&&typeof raw==='object'&&!Array.isArray(raw))Object.entries(raw).forEach(([k,v])=>{if(Number.isFinite(v)&&v>now-30*DAY&&v<=now)map[k]=v;});
    let count=0;
    upcomingEvents(60,now).filter(ev=>ev.rsvp!=='absent').forEach(ev=>{
      const {diff}=ddayFrom(ev.date,ev.time,now);
      if(!ev.reminderDays.includes(diff))return;
      const key=ev.id+'_d'+diff+'_'+ev.date;
      if(Object.hasOwn(map,key))return;
      try {
        const n=new Notification('경조사 일정 알림',{body:diff===0?'오늘 예정된 경조사가 있어요.':'D-'+diff+' 예정된 경조사가 있어요.',tag:'wedding-event-'+ev.id+'-'+diff});
        n.onclick=()=>{window.focus();n.close();};
        map[key]=now;count++;
      } catch (_) { /* 모바일은 Notification 생성자를 지원하지 않을 수 있음 */ }
    });
    write(NOTIFIED,map); return count;
  }

  let root, selected=todayKey(), month=selected.slice(0,7), tab='month', initialized=false, dialog;
  function monthShift(delta) {
    const d=new Date(wallDate(month+'-01'));d.setUTCMonth(d.getUTCMonth()+delta);
    month=d.toISOString().slice(0,7);selected=month+'-01';render();
  }
  function typeBadge(ev){const type=EVENT_TYPES[ev.eventType];return '<span class="wc-type"><span aria-hidden="true">'+type.icon+'</span> '+type.label+'</span>';}
  function eventCard(ev) {
    const day=ddayFrom(ev.date,ev.time);
    return '<article class="wc-event'+(day.diff<0?' wc-past':'')+'"><div class="wc-event-head"><strong>'+esc(ev.title)+'</strong><span class="wc-dday" data-tone="'+day.tone+'">'+day.label+'</span></div><div class="wc-badges">'+typeBadge(ev)+'<span>'+CAL_RSVP_OPTIONS[ev.rsvp]+'</span></div><p>'+esc(ev.date)+' · '+esc(ev.time||'종일')+(ev.location?' · '+esc(ev.location):'')+'</p>'+(ev.personName?'<p>대상: '+esc(ev.personName)+'</p>':'')+(ev.note?'<p class="wc-note">'+esc(ev.note)+'</p>':'')+'<div class="wc-actions"><button type="button" data-action="edit" data-id="'+esc(ev.id)+'">수정</button><button type="button" data-action="ics" data-id="'+esc(ev.id)+'">📅 캘린더 저장</button><button type="button" data-action="delete" data-id="'+esc(ev.id)+'">삭제</button></div></article>';
  }
  function renderMonth(items) {
    const first=wallDate(month+'-01'), d=new Date(first), start=first-d.getUTCDay()*DAY;
    const end=new Date(first);end.setUTCMonth(end.getUTCMonth()+1);
    const weeks=Math.ceil((end.getTime()-start)/DAY/7), map=new Map();
    items.forEach(e=>{if(!map.has(e.date))map.set(e.date,[]);map.get(e.date).push(e);});
    let cells=WEEKDAYS.map((w,i)=>'<div class="wc-weekday" data-weekday="'+i+'">'+w+'</div>').join('');
    for(let i=0;i<weeks*7;i++){
      const day=isoDate(start+i*DAY),events=map.get(day)||[], outside=day.slice(0,7)!==month;
      cells+='<button type="button" class="wc-cell'+(outside?' wc-outside':'')+(day===todayKey()?' wc-today':'')+(day===selected?' wc-selected':'')+'" data-action="day" data-date="'+day+'" data-weekday="'+(i%7)+'" aria-label="'+day+', '+events.length+'개 일정" aria-pressed="'+(day===selected)+'"'+(day===todayKey()?' aria-current="date"':'')+'><span>'+Number(day.slice(-2))+'</span><span class="wc-dots">'+events.slice(0,3).map(e=>'<span class="wc-dot" style="--wc-dot:'+EVENT_TYPES[e.eventType].color+'" aria-hidden="true"></span>').join('')+(events.length>3?'<small>+'+(events.length-3)+'</small>':'')+'</span></button>';
    }
    const selectedItems=(map.get(selected)||[]).sort(chronological);
    return '<div class="wc-month-nav"><button type="button" data-action="prev" aria-label="이전 달">‹</button><strong>'+Number(month.slice(0,4))+'년 '+Number(month.slice(5))+'월</strong><button type="button" data-action="next" aria-label="다음 달">›</button><button type="button" data-action="today">오늘</button></div><div class="wc-grid">'+cells+'</div><div class="wc-list-head"><h3>'+selected+' 일정</h3><button type="button" data-action="add">+ 이 날짜에 추가</button></div><div class="wc-list">'+(selectedItems.map(eventCard).join('')||'<p class="wc-empty">등록된 일정이 없어요.</p>')+'</div>';
  }
  function renderUpcoming(items) {
    const today=todayKey(), upcoming=items.filter(e=>e.date>=today).sort(chronological).slice(0,60), past=items.filter(e=>e.date<today).sort((a,b)=>chronological(b,a)).slice(0,10);
    return '<div class="wc-list-head"><h3>다가오는 일정</h3><button type="button" data-action="add">+ 일정 추가</button><button type="button" data-action="all">📅 전체 .ics 다운로드</button></div><div class="wc-list">'+(upcoming.map(eventCard).join('')||'<p class="wc-empty">다가오는 일정이 없어요.</p>')+'</div><h3>지난 경조사 (최근 10건)</h3><div class="wc-list">'+(past.map(eventCard).join('')||'<p class="wc-empty">지난 일정이 없어요.</p>')+'</div>';
  }
  const notificationsEnabled=()=>Number.isFinite(read(NOTIFIED,{})?.__enabled);
  function statusText(){
    if(!('Notification' in window)) return '이 브라우저는 알림을 지원하지 않아요. .ics로 캘린더에 저장하세요.';
    if(Notification.permission==='granted') return notificationsEnabled() ? '알림 사용 중 · 페이지를 열어 두었을 때만 확인해요.' : '브라우저 권한은 허용되었어요. 아래 버튼을 눌러 이 캘린더의 알림을 켜세요.';
    if(Notification.permission==='denied')return '알림 차단됨 · 브라우저 설정에서 권한을 변경할 수 있어요.';
    return '알림은 허용한 경우에만 표시돼요. 앱을 닫은 상태에서는 .ics 알림을 이용하세요.';
  }
  function render(){
    if(!root)return; const items=load().items;
    root.innerHTML='<div class="wc-panel"><h2 class="sec-title">📅 경조사 캘린더</h2><p class="wc-help">한국 시간(KST) 기준 · 시각 미입력은 종일 일정으로 저장해요. 개인정보는 최소한으로 적어 주세요. 이 브라우저에만 저장됩니다.</p><div class="wc-tabs" role="group" aria-label="캘린더 보기"><button type="button" data-action="month" aria-pressed="'+(tab==='month')+'">📅 월별 캘린더</button><button type="button" data-action="upcoming" aria-pressed="'+(tab==='upcoming')+'">⏰ 다가오는 경조사</button></div>'+(tab==='month'?renderMonth(items):renderUpcoming(items))+'<div class="wc-notification"><button type="button" data-action="notify" '+(!notificationsEnabled()&&(!('Notification' in window)||Notification.permission==='denied')?'disabled':'')+'>🔔 알림 '+(notificationsEnabled()?'끄기':('Notification' in window&&Notification.permission==='granted'?'켜기':'허용'))+'</button><p role="status">'+esc(statusText())+'</p></div><p class="wc-help">이 도구는 참고용이며 실제 축의금·경조사비는 관계와 상황에 따라 달라질 수 있습니다.</p></div>';
  }
  function options(map,value) {return Object.keys(map).map(k=>'<option value="'+k+'" '+(k===value?'selected':'')+'>'+esc(typeof map[k]==='string'?map[k]:map[k].label)+'</option>').join('');}
  function openForm(ev) {
    if(dialog){dialog.close?.();dialog.remove();}
    const v=ev||{title:'',eventType:'wedding',personName:'',date:selected,time:'',location:'',note:'',rsvp:'pending',reminderDays:[7,3,1]};
    dialog=document.createElement('dialog');dialog.className='wc-dialog';dialog.setAttribute('aria-labelledby','wc-form-title');
    dialog.innerHTML='<form><h2 id="wc-form-title">'+(ev?'경조사 수정':'경조사 추가')+'</h2><label>제목<input name="title" required maxlength="100" value="'+esc(v.title)+'"></label><div class="wc-form-row"><label>종류<select name="eventType">'+options(EVENT_TYPES,v.eventType)+'</select></label><label>참석 여부<select name="rsvp">'+options(CAL_RSVP_OPTIONS,v.rsvp)+'</select></label></div><label>대상자(선택, 별칭 권장)<input name="personName" maxlength="60" value="'+esc(v.personName)+'"></label><div class="wc-form-row"><label>날짜<input name="date" type="date" required value="'+esc(v.date)+'"></label><label>시각 (한국 시간)<input name="time" type="time" value="'+esc(v.time)+'"></label></div><label>장소(선택)<input name="location" maxlength="200" value="'+esc(v.location)+'"></label><label>메모(선택)<textarea name="note" maxlength="500">'+esc(v.note)+'</textarea></label><fieldset><legend>알림</legend><div class="wc-checks">'+REMINDER_OPTIONS.map(d=>'<label><input name="reminderDays" value="'+d+'" type="checkbox" '+(v.reminderDays.includes(d)?'checked':'')+'>'+(!d?'당일':'D-'+d)+'</label>').join('')+'</div></fieldset><p class="wc-help">제목·메모에 전화번호, 주소 등 민감한 정보를 입력하지 마세요.</p><div class="wc-actions"><button type="button" class="wc-cancel">취소</button><button type="submit" class="wc-primary">저장</button></div></form>';
    const previousFocus=document.activeElement;document.body.append(dialog);const node=dialog;
    node.addEventListener('close',()=>{node.remove();if(dialog===node)dialog=null;if(previousFocus?.isConnected)previousFocus.focus();});
    node.querySelector('.wc-cancel').addEventListener('click',()=>node.close());
    node.querySelector('form').addEventListener('submit',e=>{
      e.preventDefault();const fd=new FormData(e.currentTarget);
      const value=normalize({...Object.fromEntries(fd),id:ev?ev.id:ui().uid('e'),createdAt:ev?ev.createdAt:Date.now(),reminderDays:fd.getAll('reminderDays').map(Number)});
      if(!value){toast('제목과 날짜를 확인해 주세요.');return;}
      const next=load().items.filter(x=>x.id!==value.id);
      if(next.length>=1000){toast('일정은 최대 1,000개까지 저장할 수 있어요.');return;}
      if(save([...next,value])){selected=value.date;month=selected.slice(0,7);node.close();render();toast('일정을 저장했어요.');}
    });
    node.showModal();
  }
  async function onClick(e){
    const b=e.target.closest('button[data-action]'); if(!b||!root.contains(b))return;
    const a=b.dataset.action, ev=load().items.find(x=>x.id===b.dataset.id);
    if(a==='month'||a==='upcoming'){tab=a;render();}
    else if(a==='prev'||a==='next')monthShift(a==='prev'?-1:1);
    else if(a==='today'){selected=todayKey();month=selected.slice(0,7);render();}
    else if(a==='day'){selected=b.dataset.date;month=selected.slice(0,7);render();root.querySelector('[data-date="'+selected+'"]')?.focus();}
    else if(a==='add'){if(tab==='upcoming') selected=todayKey();openForm();}
    else if(a==='edit'&&ev)openForm(ev);
    else if(a==='delete'&&ev){if(confirm('이 일정을 삭제할까요?')&&save(load().items.filter(x=>x.id!==ev.id))){render();toast('일정을 삭제했어요.');}}
    else if(a==='ics'&&ev)exportEvents([ev],'wedding-'+safeFile(ev.title)+'-'+ev.date.replace(/-/g,'')+'.ics');
    else if(a==='all')exportEvents(load().items.sort(chronological),'wedding-events-all-'+todayKey().replace(/-/g,'')+'.ics');
    else if(a==='notify'&&notificationsEnabled()){const previous=read(NOTIFIED,{});delete previous.__enabled;if(write(NOTIFIED,previous)){toast('이 캘린더의 알림을 껐어요.');render();}}
    else if(a==='notify'&&('Notification' in window)){try{if(Notification.permission==='default')await Notification.requestPermission();if(Notification.permission==='granted'){const previous=read(NOTIFIED,{}); if(!write(NOTIFIED,{...(previous&&typeof previous==='object'?previous:{}),__enabled:Date.now()}))return;const n=checkAndNotify();toast(n?n+'건 알림을 확인했어요.':'알림을 허용했어요. 오늘 알림 대상이 없거나 이미 확인했어요.');}}catch(_){toast('브라우저 알림을 사용할 수 없어요. .ics로 저장해 주세요.');}render();}
  }
  function init(){
    if(initialized)return;root=document.getElementById('calendar-section');if(!root)return;
    initialized=true;render();root.addEventListener('click',onClick);
    setTimeout(checkAndNotify,2000);setInterval(checkAndNotify,3600000);
    window.addEventListener('focus',()=>{checkAndNotify();if(!dialog)render();});
  }
  window.WeddingCalendar={init,load,save,ddayFrom,todayKey,escapeICS,toICSDate,buildICSEvent,buildICS,downloadICS,upcomingEvents,checkAndNotify,EVENT_TYPES,CAL_RSVP_OPTIONS,REMINDER_OPTIONS,WEEKDAYS};
})();
