(function(){
'use strict';
const $=id=>document.getElementById(id);
const E=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fire=(name,detail)=>document.dispatchEvent(new CustomEvent(name,{detail}));
const toast=(input,type='info')=>{const msg=typeof input==='object'?input.message:input;const el=document.createElement('div');el.className='toast '+type;el.textContent=msg;const b=document.createElement('button');b.textContent='닫기';b.setAttribute('aria-label','알림 닫기');b.onclick=()=>el.remove();el.append(b);$('toast-container').append(el);setTimeout(()=>el.remove(),6000);return el;};
window.Toast={show:toast,dismiss:el=>el?.remove()};
function modal(title,html,setup){const d=document.createElement('dialog');d.className='modal';d.innerHTML='<div class="modal-card"><header><h2>'+E(title)+'</h2><button data-close aria-label="닫기">✕</button></header><div class="modal-body">'+html+'</div></div>';d.querySelector('[data-close]').onclick=()=>d.close();d.addEventListener('click',e=>{if(e.target===d)d.close()});d.addEventListener('close',()=>d.remove());document.body.append(d);d.showModal();setup?.(d);return d;}
function download(text,name,mime='text/plain;charset=utf-8'){const url=URL.createObjectURL(new Blob([text],{type:mime}));const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
async function copyText(text){try{await navigator.clipboard.writeText(text);toast('복사했어요.','success');}catch{modal('직접 복사','<textarea readonly rows="10" aria-label="복사할 내용"></textarea>',d=>{const t=d.querySelector('textarea');t.value=text;t.focus();t.select()});}}
const labels={preparing:'준비 중',submitted:'제출 완료',done:'완료',archived:'보관',high:'높음',normal:'보통',low:'낮음',schedule:'일정',qualification:'자격',document:'서류',other:'신청·문의/기타',met:'충족',check:'확인 필요',na:'해당 없음'};
window.NoticeUI={$ ,E,fire,modal,download,copyText,labels,tryRun(fn){try{return fn()}catch(e){toast(e.message||'처리하지 못했습니다.','error');return null;}}};
const key='notice_check_theme', media=matchMedia('(prefers-color-scheme: dark)');
function apply(){let pref;try{pref=localStorage.getItem(key)}catch{}const theme=pref==='light'||pref==='dark'?pref:media.matches?'dark':'light';document.documentElement.dataset.theme=theme;document.documentElement.style.colorScheme=theme;const b=$('theme-toggle');if(b){b.textContent=theme==='dark'?'☀ 밝게':'☾ 어둡게';b.setAttribute('aria-label',theme==='dark'?'라이트 테마':'다크 테마');}}
apply();media.addEventListener?.('change',apply);
document.addEventListener('DOMContentLoaded',()=>{
 $('theme-toggle').onclick=()=>NoticeUI.tryRun(()=>{NoticeStore.writeMany({[key]:document.documentElement.dataset.theme==='dark'?'light':'dark'});apply();});
 try{NoticeStore.migrateFromLegacy();}catch(e){toast('기존 데이터를 보존했습니다. 저장 형식을 확인해 주세요. '+e.message,'error');}
 NoticeDashboard.init();NoticeDetail.init();NoticeDeadline.init();NoticeNotifSettings.init();NoticeBackupUI.init();NoticePWA.init();
 const target=new URLSearchParams(location.search).get('notice');if(target&&NoticeUI.tryRun(()=>NoticeStore.getNotice(target)))NoticeDashboard.openNotice(target);
});
})();
