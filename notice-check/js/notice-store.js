/* Local-only data, versioned and validated. No automatic deletion of saved notices. */
(function(root){
'use strict';
const K='notice_check_notices', B='notice_check_notices_backup', D='notice_check_draft';
const LEGACY=['notice-checklist-browser-v1','notice_check_data','notice_check_current','notice_check_state','noticeCheck'];
const statuses=['preparing','submitted','done','archived'], priorities=['high','normal','low'], categories=['schedule','document','qualification','other'], verdicts=['met','check','na'];
const mapCat={dates:'schedule',docs:'document',eligibility:'qualification',process:'other'};
const id=(p='n')=>p+'_'+Date.now().toString(36)+'_'+(globalThis.crypto?.randomUUID?.()||Math.random().toString(36).slice(2));
const str=(v,max=45000)=>typeof v==='string'?v.slice(0,max):'';
const enumOf=(v,a,d)=>a.includes(v)?v:d;
const validDate=v=>typeof v==='number'&&Number.isFinite(v)&&v>0&&v<253402300799999?v:null;
const copy=v=>JSON.parse(JSON.stringify(v));
const empty=()=>({version:1,notices:[],meta:{activeNoticeId:null,lastPrune:null}});
function normalize(n){
 if(!n||typeof n!=='object'||Array.isArray(n))throw Error('공고 데이터 형식이 올바르지 않습니다.');
 const items=Array.isArray(n.items)?n.items:[];
 const quals=Array.isArray(n.qualifications)?n.qualifications:[];
 if(items.length>300||quals.length>200)throw Error('항목 수 한도를 초과했습니다.');
 const seen=new Set(), unique=(v,p)=>{let k=str(v,180)||id(p);if(seen.has(k))k=id(p);seen.add(k);return k};
 return {id:str(n.id,180)||id(),title:str(n.title,140).trim()||'제목 없는 공고',source:str(n.source,500),sourceUrl:str(n.sourceUrl,500),rawText:str(n.rawText),deadline:validDate(n.deadline),deadlineTime:/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(n.deadlineTime||'')?n.deadlineTime:null,deadlineConfirmed:n.deadlineConfirmed===true,status:enumOf(n.status,statuses,'preparing'),priority:enumOf(n.priority,priorities,'normal'),items:items.map(i=>({id:unique(i?.id,'i'),category:enumOf(i?.category,categories,'other'),text:str(i?.text,45000),checked:i?.checked===true,source:i?.source==='extracted'?'extracted':'manual',note:str(i?.note,2000)||null,line:Number.isInteger(i?.line)&&i.line>0?i.line:null})),qualifications:quals.map(q=>({id:unique(q?.id,'q'),label:str(q?.label,140),evidence:str(q?.evidence,45000),myCondition:str(q?.myCondition,2000),verdict:enumOf(q?.verdict,verdicts,'check')})),notes:str(n.notes,12000),sample:n.sample===true,createdAt:validDate(n.createdAt)||Date.now(),updatedAt:validDate(n.updatedAt)||Date.now()};
}
function validate(data){
 if(!data||data.version!==1||!Array.isArray(data.notices))throw Error('지원하지 않는 저장 형식입니다.');
 const ns=data.notices.map(normalize), ids=new Set();
 for(const n of ns){if(ids.has(n.id))throw Error('중복 공고 ID');ids.add(n.id);}
 return {version:1,notices:ns,meta:{activeNoticeId:ids.has(data.meta?.activeNoticeId)?data.meta.activeNoticeId:null,lastPrune:data.meta?.lastPrune??null}};
}
function loadNotices(){const raw=localStorage.getItem(K);return raw===null?(LEGACY.some(k=>localStorage.getItem(k)!==null)?migrateFromLegacy():empty()):validate(JSON.parse(raw));}
function budget(changes){let total=0;const keys=new Set(Object.keys(changes));for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(!keys.has(k))total+=2*(k.length+(localStorage.getItem(k)||'').length);}for(const [k,v] of Object.entries(changes))if(v!==null)total+=2*(k.length+v.length);if(total>5*1024*1024-65536)throw Error('저장 공간이 부족합니다. 백업을 먼저 만들어 주세요.');}
function writeMany(changes){budget(changes);const old={};for(const k of Object.keys(changes))old[k]=localStorage.getItem(k);try{for(const [k,v] of Object.entries(changes))v===null?localStorage.removeItem(k):localStorage.setItem(k,v);}catch(e){for(const [k,v] of Object.entries(old))try{v===null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch{}throw e;}}
const emit=()=>typeof document!=='undefined'&&document.dispatchEvent(new CustomEvent('notice:changed'));
function saveNotices(data){const n=validate(data);writeMany({[K]:JSON.stringify(n)});emit();return n;}
function getNotice(i){return loadNotices().notices.find(n=>n.id===i)||null;}
function createNotice(data){const s=loadNotices(), n=normalize({...data,id:id(),createdAt:Date.now(),updatedAt:Date.now()});s.notices.push(n);s.meta.activeNoticeId=n.id;saveNotices(s);return n;}
function updateNotice(i,changes){const s=loadNotices(),idx=s.notices.findIndex(n=>n.id===i);if(idx<0)throw Error('공고를 찾지 못했습니다.');const n=normalize({...s.notices[idx],...changes,id:i,updatedAt:Date.now()});s.notices[idx]=n;saveNotices(s);return n;}
function deleteNotice(i){const s=loadNotices();s.notices=s.notices.filter(n=>n.id!==i);if(s.meta.activeNoticeId===i)s.meta.activeNoticeId=null;saveNotices(s);}
function duplicateNotice(i){const n=getNotice(i);if(!n)throw Error('공고를 찾지 못했습니다.');return createNotice({...n,title:n.title.slice(0,134)+' (복사)',status:'preparing',items:n.items.map(i=>({...i,id:id('i'),checked:false})),qualifications:n.qualifications.map(q=>({...q,id:id('q'),verdict:'check'}))});}
function setActiveNotice(i){const s=loadNotices();s.meta.activeNoticeId=s.notices.some(n=>n.id===i)?i:null;saveNotices(s);}
function dayKey(t){const d=new Date(t);return Number.isFinite(d.getTime())?[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-'):'';}
const dayNumber=t=>{const d=new Date(t);return Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000;};
function daysLeft(n,now=Date.now()){return n.deadline===null?null:dayNumber(n.deadline)-dayNumber(now);}
function expired(n,now=Date.now()){const d=daysLeft(n,now);return d!==null&&(d<0||(d===0&&!!n.deadlineTime&&n.deadline<=now));}
function due(n,limit=7,now=Date.now()){const d=daysLeft(n,now);return n.status==='preparing'&&!n.sample&&d!==null&&d>=0&&d<=limit&&!expired(n,now);}
function getStats(now=Date.now()){const a=loadNotices().notices;return {total:a.length,...Object.fromEntries(statuses.map(s=>[s,a.filter(n=>n.status===s).length])),dueSoon7:a.filter(n=>due(n,7,now)).length,dueSoon3:a.filter(n=>due(n,3,now)).length,overdue:a.filter(n=>n.status==='preparing'&&expired(n,now)).length};}
function convertLegacy(v){
 if(!v||typeof v!=='object')throw Error('기존 공고 형식 확인 필요');
 if(!Array.isArray(v.rows)&&!Array.isArray(v.items)&&!('notice'in v)&&!('rawText'in v)&&!('title'in v))throw Error('기존 공고 형식 확인 필요');
 if(!v.title&&!v.notice&&!v.rawText&&!v.source&&!v.rows?.length&&!v.items?.length&&!v.elig?.length&&!v.qualifications?.length)return null;
 const candidate=globalThis.NoticeExtract?.deadlineCandidate(v.rawText??v.notice??'');
 return normalize({title:v.title,source:v.urlMeta?.site||v.source,sourceUrl:v.sourceUrl||(/^https?:\/\//i.test(v.source||'')?v.source:''),rawText:v.rawText??v.notice,deadline:validDate(v.deadline)??(candidate?+candidate.date:null),deadlineTime:v.deadlineTime??(candidate&&candidate.hh!==null?String(candidate.hh).padStart(2,'0')+':'+String(candidate.mi).padStart(2,'0'):null),deadlineConfirmed:v.deadlineConfirmed===true&&!!validDate(v.deadline),sample:!!v.sample,status:v.submittedAt?'submitted':v.status,priority:v.priority,notes:v.notes,items:v.items??(v.rows||[]).map(r=>({id:r.id,category:mapCat[r.tag]||'other',text:r.excerpt,checked:r.done,source:r.manual?'manual':'extracted',note:r.memo,line:r.line})),qualifications:v.qualifications??(v.elig||[]).map(q=>({id:q.id,label:q.item,evidence:q.basis,myCondition:q.mine,verdict:({ok:'met',no:'na',check:'check'})[q.result]||'check'}))});
}
function migrateFromLegacy(){
 if(localStorage.getItem(K)!==null)return loadNotices();
 const existing=Object.fromEntries(LEGACY.map(k=>[k,localStorage.getItem(k)]).filter(([,v])=>v!==null));
 const data=empty(), fingerprints=new Set();
 for(const raw of Object.values(existing)){
   const v=JSON.parse(raw);if(v===null)continue;
   const arr=Array.isArray(v)?v:Array.isArray(v.notices)?v.notices:[v];
   for(const x of arr){const n=convertLegacy(x);if(!n)continue;const f=JSON.stringify([n.title,n.source,n.rawText,n.items,n.qualifications,n.notes,n.status]);if(fingerprints.has(f))continue;fingerprints.add(f);if(data.notices.some(y=>y.id===n.id))n.id=id();data.notices.push(n);}
 }
 const changes={[K]:JSON.stringify(validate(data))};
 if(Object.keys(existing).length)changes[B]=JSON.stringify(existing);
 writeMany(changes);return data;
}
root.NoticeStore={K,B,D,LEGACY,statuses,priorities,categories,verdicts,id,normalize,validate,loadNotices,saveNotices,createNotice,updateNotice,deleteNotice,duplicateNotice,archiveNotice:i=>updateNotice(i,{status:'archived'}),setActiveNotice,getNotice,getStats,migrateFromLegacy,dayKey,daysLeft,expired,due,budget,writeMany,emit};
if(typeof module!=='undefined')module.exports=root.NoticeStore;
})(globalThis);
