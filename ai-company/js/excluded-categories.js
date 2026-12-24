(function(){
'use strict';
const C=()=>window.AicoCore;
const base=[
{id:'permission',label:'권한',color:'#F85149',icon:'🔒'},
{id:'schedule',label:'일정',color:'#D29922',icon:'📅'},
{id:'priority',label:'우선순위',color:'#F2A93B',icon:'⚡'},
{id:'data',label:'데이터',color:'#58A6FF',icon:'📊'},
{id:'other',label:'기타',color:'#6B7684',icon:'•'}];
const REASON_CATEGORIES=Object.freeze(Object.fromEntries(base.map(c=>[c.id,Object.freeze({...c})])));
function getCategory(id){const b=Object.hasOwn(REASON_CATEGORIES,id)?REASON_CATEGORIES[id]:REASON_CATEGORIES.other;const color=window.CategoryColors?.getColor(b.id,b.color)||b.color;return {...b,color};}
function listCategories(){return base.map(x=>getCategory(x.id));}
window.ExcludedCategories={REASON_CATEGORIES,getCategory,listCategories};
window.REASON_CATEGORIES=REASON_CATEGORIES;
const H={
 get core(){return C();},
 esc(v){return C().esc(String(v??''));},
 ids(v,max=1000){return Array.isArray(v)?Array.from(new Set(v.filter(x=>typeof x==='string'&&x.trim()&&x.length<=160))).slice(0,max):[];},
 arr(v){return Array.isArray(v)?v:[];},
 obj(v){return v&&typeof v==='object'&&!Array.isArray(v)?v:{};},
 safeId(v){return typeof v==='string'&&v.length<=160&&v.length>0&&!['__proto__','constructor','prototype'].includes(v);},
 name(v,max=80){return typeof v==='string'?v.trim().slice(0,max):'';},
 get(key,d){return C().get(key,d);},
 put(key,val,event,detail){try{if(C().set(key,val)===false)return false;if(event)C().emit(event,detail);return true;}catch(e){H.note('저장 실패','저장 공간을 확인해 주세요.','error');return false;}},
 note(title,message='',type='success'){window.Toast?.show({type,title,message});},
 async confirm(message){return Boolean(await Promise.resolve(C().confirm(message)));},
 el(markup){const el=document.createElement('div');el.className='aico-stat-modal';el.innerHTML=markup;return el;},
 modal(el){window.RenderModals.openModal(el);},
 bind(el,sel,fn){el.querySelectorAll(sel).forEach(e=>e.addEventListener('click',fn));},
 stamp(){return new Date().toISOString().slice(0,10).replaceAll('-','');},
 csv(v){let s=String(v??'');if(typeof v!=='number'&&(/^\s*[=+\-@]/.test(s)||/^[\t\r\n]/.test(s)))s="'"+s;return '"'+s.replaceAll('"','""')+'"';},
 csvRows(rows){return '\uFEFF'+rows.map(r=>r.map(H.csv).join(',')).join('\r\n')+'\r\n';},
 download(name,content,mime){C().download(name,content,mime);},
 date(v){const d=new Date(v);return Number.isFinite(+d)?d.toLocaleString('ko-KR'):'—';},
 presets(){return window.RenderFilterPresets?.loadPresets?.()||H.arr(H.get('aico_filter_presets',[]));},
 savePresets(list){return window.RenderFilterPresets?.savePresets?window.RenderFilterPresets.savePresets(list)!==false:H.put('aico_filter_presets',list,'presets:changed');},
 close(){window.RenderModals.closeModal();}
};
window.AicoStatsCommon=H;
})();
