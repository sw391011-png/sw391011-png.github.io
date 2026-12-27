/* Shared, local-only helpers for the six wedding modules. The judge uses 만원;
   all new modules and v2 storage use whole won. */
(function () {
  "use strict";
  const LIMIT = 4.5 * 1024 * 1024;
  function read(key, fallback) {
    try { const raw=localStorage.getItem(key); return raw===null?fallback:JSON.parse(raw); }
    catch (_) { return fallback; }
  }
  function toast(msg) {
    let box=document.getElementById('toast');
    if (!box) {box=document.createElement('div'); box.id='toast';box.className='toast';box.setAttribute('role','status');document.body.append(box);}
    box.textContent=String(msg);box.classList.add('is-on');
    clearTimeout(toast.timer);toast.timer=setTimeout(()=>box.classList.remove('is-on'),2500);
  }
  function write(key, value) {
    try {
      const raw=JSON.stringify(value);
      if (raw===undefined) throw new Error('invalid value');
      let size=(key.length+raw.length)*2;
      for(let i=0;i<localStorage.length;i++){
        const k=localStorage.key(i); if(k!==key) size+=(k.length+(localStorage.getItem(k)||'').length)*2;
      }
      if(size>LIMIT) throw new Error('local capacity');
      localStorage.setItem(key,raw);return true;
    } catch (_) {toast('저장 공간이 부족하거나 브라우저 저장이 차단됐어요. 기존 기록은 유지됩니다.');return false;}
  }
  const esc = s => String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const money = n => (Number.isFinite(Number(n))?Math.round(Number(n)).toLocaleString('ko-KR'):'—')+'원';
  function uid(prefix='w'){return prefix+'_'+(globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'_'+Math.random().toString(36).slice(2));}
  function dateKey(date=new Date()){
    const d=date instanceof Date?date:new Date(date);
    if(!Number.isFinite(d.getTime()))return '';
    const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(d);
    return ['year','month','day'].map(k=>parts.find(x=>x.type===k).value).join('-');
  }
  function emit(name,detail){document.dispatchEvent(new CustomEvent(name,{detail}));}
  function modal(title,html,onSubmit){
    const d=document.createElement('dialog');d.className='wd-dialog';d.setAttribute('aria-label',title);
    const old=document.activeElement;
    d.innerHTML='<form method="dialog"><header><h2>'+esc(title)+'</h2><button type="button" data-wd-close aria-label="닫기">✕</button></header>'+html+'</form>';
    document.body.append(d);
    d.addEventListener('close',()=>{d.remove();old?.focus?.();},{once:true});
    d.querySelector('[data-wd-close]').addEventListener('click',()=>d.close());
    d.addEventListener('click', e=>{if(e.target===d)d.close();});
    if(onSubmit)d.querySelector('form').addEventListener('submit',e=>{e.preventDefault();if(onSubmit(new FormData(e.target),e.target,d)!==false)d.close();});
    d.showModal();return d;
  }
  function png(title,rows,note='참고용 예상 금액입니다. 실제 비용과 다를 수 있습니다.'){
    const canvas=document.createElement('canvas');canvas.width=1080;canvas.height=1350;
    const c=canvas.getContext('2d'); if(!c){toast('이미지를 저장할 수 없는 브라우저예요.');return;}
    c.fillStyle='#fdf7f2';c.fillRect(0,0,1080,1350);
    const grad=c.createLinearGradient(0,0,1080,280);grad.addColorStop(0,'#92334d');grad.addColorStop(1,'#b3862f');
    c.fillStyle=grad;c.fillRect(0,0,1080,270);
    c.fillStyle='#fff';c.font='bold 43px sans-serif';c.fillText('축의금 판정소',72,95);c.font='bold 60px sans-serif';c.fillText(String(title).slice(0,22),72,190);
    c.fillStyle='#fff';c.fillRect(45,315,990,800);
    const pairs=Array.isArray(rows)?rows.slice(0,8):[];
    pairs.forEach((pair,i)=>{const y=390+i*90;c.font='34px sans-serif';c.fillStyle='#68525b';c.textAlign='left';c.fillText(String(pair[0]).slice(0,22),78,y);c.font='bold 40px sans-serif';c.fillStyle='#241a20';c.textAlign='right';c.fillText(String(pair[1]).slice(0,22),1000,y);c.fillStyle='#e9dcd4';c.fillRect(78,y+20,922,2);});
    c.textAlign='left';c.font='26px sans-serif';c.fillStyle='#68525b';
    const lines=[];let line='';for(const ch of String(note)){if(c.measureText(line+ch).width>920){lines.push(line);line='';}line+=ch;}if(line)lines.push(line);
    lines.slice(0,3).forEach((l,i)=>c.fillText(l,78,1175+i*38));
    c.font='bold 26px sans-serif';c.fillText('wedding · '+dateKey(),78,1320);
    canvas.toBlob(blob=>{if(!blob){toast('PNG 저장 실패');return;}const u=URL.createObjectURL(blob);const a=document.createElement('a');a.href=u;a.download='wedding-'+dateKey()+'.png';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),4000);toast('PNG 카드를 저장했어요.');},'image/png');
  }
  window.WeddingUI={read,write,money,uid,esc,modal,png,toast,dateKey,emit,LIMIT};
  const legacy=window.WeddingLegacyData;
  const region=legacy?.region||{seoul:{label:'서울',meal:8},gyeongin:{label:'경인',meal:6.2},metro:{label:'광역시',meal:5.4},local:{label:'그 외 지방',meal:5}};
  const dist=legacy?.distribution||{total:'533만 건',avg:11.7,items:[{label:'5만 원',pct:42.3,amt:5},{label:'10만 원',pct:39.7,amt:10},{label:'그 외(20만 이상 등)',pct:18,amt:0}]};
  const REGION_PRESETS=Object.fromEntries(Object.entries(region).map(([key,v])=>[key,{label:v.label,mealCostPerPerson:Math.round(v.meal*10000)}]));
  window.WeddingDataDist=Object.freeze({REGION_PRESETS,DISTRIBUTION:{total:dist.total,averageWon:Math.round(dist.avg*10000),items:dist.items.map(v=>({label:v.label,pct:v.pct,amountWon:v.amt?Math.round(v.amt*10000):null}))}});
})();
