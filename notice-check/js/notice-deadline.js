(function(){
'use strict';
const EN='notice_check_notif_enabled', SEEN='notice_check_notified';
const isNotifSupported=()=>('Notification'in window)&&isSecureContext;
const getNotifPermission=()=>isNotifSupported()?Notification.permission:'unsupported';
const isNotifEnabled=()=>localStorage.getItem(EN)==='true';
function setNotifEnabled(v){NoticeStore.writeMany({[EN]:String(!!v)});NoticeUI.fire('notice:notif-changed');if(v)checkAndNotify();}
async function requestNotifPermission(){if(!isNotifSupported())return'unsupported';return Notification.requestPermission();}
function renderBanner(){
 const {$,E}=NoticeUI;const b=$('dashboard-due-banner');if(!b)return;let due;try{due=NoticeStore.loadNotices().notices.filter(n=>NoticeStore.due(n)).sort((a,b)=>a.deadline-b.deadline)}catch{b.hidden=true;return;}
 b.hidden=!due.length;if(!due.length)return;
 b.className='due-banner '+(due.some(n=>NoticeStore.due(n,3))?'is-urgent':'');b.innerHTML='<div><strong>마감이 가까운 공고 '+due.length+'건</strong><p class="muted">날짜 후보는 원문 확인 후 확정하세요.</p></div><div class="due-list">'+due.slice(0,3).map(n=>'<button data-open="'+E(n.id)+'">'+NoticeDashboard.deadlineBadge(n)+' <span class="truncate">'+E(n.title)+'</span></button>').join('')+(due.length>3?'<span>+'+(due.length-3)+'건</span>':'')+'</div><button data-due-filter>확인하기</button>';
 b.onclick=e=>{const x=e.target.closest('[data-open]');if(x)NoticeDashboard.openNotice(x.dataset.open);if(e.target.closest('[data-due-filter]'))NoticeDashboard.setFilter('due')};
}
async function displayNotification(n,test=false){const title=test?'공고 체크리스트 테스트':'공고 마감 알림';const body=test?'알림이 정상적으로 표시되었어요.':'확인한 마감일이 가까워요. 앱에서 공고를 확인하세요.';const url=new URL('./',location.href);if(!test)url.searchParams.set('notice',n.id);const opts={body,tag:test?'notice-test':'notice-'+n.id,icon:'assets/icon-192.png',data:{url:url.href}};
 const reg=await navigator.serviceWorker?.getRegistration();if(reg?.active){await reg.showNotification(title,opts);return;}const notification=new Notification(title,opts);notification.onclick=()=>{window.focus();if(!test)NoticeDashboard.openNotice(n.id);notification.close()};}
let checking=false;
async function checkAndNotify(){if(checking||getNotifPermission()!=='granted'||!isNotifEnabled())return;checking=true;try{
 const now=Date.now(),ns=NoticeStore.loadNotices().notices;let seen={};try{seen=JSON.parse(localStorage.getItem(SEEN)||'{}')||{};}catch{}
 seen=Object.fromEntries(Object.entries(seen).filter(([,t])=>Number.isFinite(t)&&now-t<45*86400000));
 for(const n of ns){const d=NoticeStore.daysLeft(n,now);if(n.sample||!n.deadlineConfirmed||!NoticeStore.due(n,3,now)||![0,1,3].includes(d))continue;const k=n.id+'|'+n.deadline+'|'+d;if(seen[k])continue;await displayNotification(n);seen[k]=now;NoticeStore.writeMany({[SEEN]:JSON.stringify(seen)});}
 }catch(e){console.warn('공고 알림을 표시하지 못했습니다.',e.name);}finally{checking=false;}}
const esc=s=>String(s??'').replace(/\\/g,'\\\\').replace(/\r?\n/g,'\\n').replace(/[,;]/g,m=>'\\'+m).replace(/[\u0000-\u001f\u007f]/g,' ');
const utc=t=>new Date(t).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z');
function fold(s){const out=[];let line='';const enc=new TextEncoder();for(const c of s){if(enc.encode(line+c).length>75){out.push(line);line=' ';}line+=c;}out.push(line);return out.join('\r\n');}
function generateICS(n){if(!n.deadline||!n.deadlineConfirmed)throw Error('공고 원문에서 마감일을 확인하고 확정해 주세요.');const start=n.deadlineTime?'DTSTART:'+utc(n.deadline):'DTSTART;VALUE=DATE:'+NoticeStore.dayKey(n.deadline).replace(/-/g,'');return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Notice Check//Deadline//KO','CALSCALE:GREGORIAN','BEGIN:VEVENT','UID:'+esc(n.id)+'@notice-check','DTSTAMP:'+utc(Date.now()),start,'SUMMARY:'+esc(n.title+' 마감'),'DESCRIPTION:'+esc('마감은 기관 원문에서 재확인하세요.'+(n.deadlineTime?'':' 시각 미확인.')),...[3,1].flatMap(d=>['BEGIN:VALARM','TRIGGER:-P'+d+'D','ACTION:DISPLAY','DESCRIPTION:공고 마감 '+d+'일 전','END:VALARM']),'END:VEVENT','END:VCALENDAR',''].map(fold).join('\r\n');}
function downloadICS(n){return NoticeUI.tryRun(()=>NoticeUI.download(generateICS(n),'notice-'+n.title.replace(/[\\/:*?"<>|]/g,'_').slice(0,60)+'.ics','text/calendar;charset=utf-8'));}
function init(){setTimeout(checkAndNotify,2000);setInterval(checkAndNotify,3600000);window.addEventListener('focus',()=>{NoticeDashboard.render();checkAndNotify()});document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkAndNotify()});}
window.NoticeDeadline={isNotifSupported,getNotifPermission,requestNotifPermission,isNotifEnabled,setNotifEnabled,checkAndNotify,displayNotification,renderBanner,generateICS,downloadICS,init,EN,SEEN};
})();
