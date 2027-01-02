(function(){
'use strict';
let promptEvent;const KEY='notice_check_install_dismissed';const standalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
function status(){const b=document.getElementById('online-status');b.textContent=navigator.onLine?'온라인':'오프라인 · 기기 저장';b.className='badge badge--'+(navigator.onLine?'green':'yellow');}
async function registerSW(){if(!('serviceWorker'in navigator))return;try{await navigator.serviceWorker.register('./service-worker.js');}catch(e){console.warn('오프라인 모드 등록 실패',e.name);}}
function maybeBanner(){if(!promptEvent||standalone())return;let past=0;try{past=Number(localStorage.getItem(KEY)||0)}catch{}if(Date.now()-past<7*86400000)return;document.getElementById('install-banner').hidden=false;}
function hide(){document.getElementById('install-banner').hidden=true;}
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();promptEvent=e;setTimeout(maybeBanner,3000)});
function init(){status();window.addEventListener('online',status);window.addEventListener('offline',status);window.addEventListener('appinstalled',()=>{promptEvent=null;hide()});document.getElementById('install-dismiss').onclick=()=>{try{NoticeStore.writeMany({[KEY]:String(Date.now())})}catch{}hide()};document.getElementById('install-app').onclick=async()=>{if(!promptEvent)return;try{await promptEvent.prompt();await promptEvent.userChoice;}catch{}finally{promptEvent=null;hide()}};registerSW();}
window.NoticePWA={init,registerSW};
})();
