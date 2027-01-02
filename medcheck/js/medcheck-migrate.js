/* Local, profile-scoped adherence history. Legacy slot summaries are not reconstructed into medicines. */
(function (root) {
  'use strict';
  const DOSES_KEY='medcheck_doses', BACKUP_KEY='medcheck_doses_backup', PROFILE_KEY='medcheck_profiles';
  const LEGACY_KEYS=['medcheck_history','medcheck_log','medcheck_checks','medcheck_taken','medcheck_records'];
  const SCHEMA_VERSION=1, ROLLING_DAYS=90, GRACE=30*60000, BUDGET=5*1024*1024-65536;
  let activeProfile=null, lastError='', warned=false;
  const own=(v,k)=>Object.prototype.hasOwnProperty.call(v,k);
  const obj=v=>v&&typeof v==='object'&&!Array.isArray(v);
  const str=(v,n=200)=>typeof v==='string'?v.slice(0,n):'';
  function timestamp(v) {
    if (v instanceof Date) return Number.isFinite(+v)?+v:null;
    if (typeof v==='string') {
      const m=/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?$/.exec(v);
      if(m){const y=+m[1],mo=+m[2],d=+m[3],h=+(m[4]||12),mi=+(m[5]||0),s=+(m[6]||0);const x=new Date(y,mo-1,d,h,mi,s);return x.getFullYear()===y&&x.getMonth()===mo-1&&x.getDate()===d&&h<24&&mi<60&&s<60?+x:null;}
      if (!/^\d{4}-\d{2}-\d{2}T/.test(v)) return null;
      const x=Date.parse(v); return Number.isFinite(x)?x:null;
    }
    if(typeof v==='number'&&Number.isFinite(v)){if(Math.abs(v)>=1000000000&&Math.abs(v)<10000000000)return v*1000;if(Math.abs(v)>100000000000&&Math.abs(v)<864e13)return v;}return null;
  }
  function dateKey(v=Date.now()){const ts=timestamp(v);if(ts===null)return '';const d=new Date(ts);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');}
  function inferSlot(ts){const n=timestamp(ts);if(n===null)return 'unknown';const h=new Date(n).getHours();return h<5?'night':h<12?'morning':h<17?'afternoon':h<21?'evening':'night';}
  function determineStatus(scheduledAt,takenAt){const a=timestamp(scheduledAt),b=timestamp(takenAt);return b===null?'missed':a===null||b-a<=GRACE?'taken':'late';}
  const dayAnchor=k=>timestamp(k);
  function dateOnly(v){return typeof v==='string'&&/^\d{4}-\d{1,2}-\d{1,2}$/.test(v);}
  function makeId(profile,day,slot,med){return JSON.stringify([profile,day,slot,med]);}
  function convertLegacy(r,profileId='me',fallbackDate=''){
    if(!obj(r))return null;
    const medId=str(r.medId??r.med_id??r.itemId??r.med??r.medicationId??'',160);
    let scheduledValue=r.scheduledAt??r.time??r.timestamp??r.date??fallbackDate;
    if(typeof scheduledValue==='string'&&/^\d{1,2}:\d{2}$/.test(scheduledValue)&&dateOnly(r.date||fallbackDate))scheduledValue=(r.date||fallbackDate)+' '+scheduledValue;
    const scheduledAt=timestamp(scheduledValue);
    if(scheduledAt===null)return null;
    const p=str(r.profileId??profileId,120)||'me', day=dateKey(scheduledAt);
    const takenAt=timestamp(r.takenAt??r.checkedAt??(typeof r.taken==='number'||typeof r.taken==='string'?r.taken:null));
    let status=['taken','late','missed','skipped','pending'].includes(r.status)?r.status:null;
    if(!status) status=takenAt!==null?determineStatus(scheduledAt,takenAt):r.taken===true||r.taken===1||r.done===true||r.done===1?'taken':r.taken===false||r.taken===0||r.done===false||r.done===0||own(r,'takenAt')?'missed':null;
    if(!status)return null;
    if((status==='taken'||status==='late')&&takenAt!==null&&!r.timeUnknown&&!dateOnly(scheduledValue))status=determineStatus(scheduledAt,takenAt);
    const timeUnknown=!!r.timeUnknown||dateOnly(scheduledValue);
    const slot=str(r.doseSlot??r.slot??'',50)||(timeUnknown?'unknown':inferSlot(scheduledAt));
    const id=str(r.id,240)||makeId(p,day,timeUnknown?slot:slot+'@'+scheduledAt,medId||str(r.medName??r.name,120));
    return {id,medId,medName:str(r.medName??r.name??'',200),scheduledAt,takenAt,status,
      scheduleType:str(r.scheduleType??'legacy',30),doseSlot:slot,note:str(r.note,200),profileId:p,
      timeUnknown,legacyAggregate:!!r.legacyAggregate,observedAt:timestamp(r.observedAt),...(r.legacySlot?{legacySlot:str(r.legacySlot,40)}:{})};
  }
  function empty(){return {version:1,doses:[],meta:{firstDose:null,lastDose:null,totalCount:0,lastPrune:null}};}
  function prune(doses,now=Date.now()){
    const start=new Date(now);start.setHours(0,0,0,0);start.setDate(start.getDate()-(ROLLING_DAYS-1));
    const end=new Date(now);end.setHours(23,59,59,999);
    const unique=new Map();
    for(const d of doses){if(!d||typeof d.id!=='string'||!d.id||!Number.isFinite(d.scheduledAt)||d.scheduledAt<+start||d.scheduledAt>+end||!['taken','late','missed','skipped','pending'].includes(d.status)||typeof d.profileId!=='string')continue;
      const k=JSON.stringify([d.profileId,d.id]);if(!unique.has(k))unique.set(k,d);
    }
    return [...unique.values()].sort((a,b)=>a.scheduledAt-b.scheduledAt||a.id.localeCompare(b.id));
  }
  function refresh(doses,now=Date.now()){const kept=prune(doses,now);return {version:1,doses:kept,meta:{firstDose:kept[0]?.scheduledAt??null,lastDose:kept.at(-1)?.scheduledAt??null,totalCount:kept.length,lastPrune:now}};}
  function get(k){return root.localStorage.getItem(k);}
  function budgetSet(k,v){
    let bytes=2*(k.length+v.length);
    for(let i=0;i<root.localStorage.length;i++){const key=root.localStorage.key(i);if(key&&key!==k)bytes+=2*(key.length+(get(key)||'').length);}
    if(bytes>BUDGET)throw new Error('storage budget');
    root.localStorage.setItem(k,v);
    if(get(k)!==v)throw new Error('storage verification');
  }
  function parse(raw){return JSON.parse(raw);}
  function readCanonical(){const raw=get(DOSES_KEY);if(raw===null)return null;const p=parse(raw);if(!obj(p)||p.version!==1||!Array.isArray(p.doses)||!p.doses.every(d=>obj(d)&&typeof d.id==='string'&&typeof d.profileId==='string'&&Number.isFinite(d.scheduledAt)&&['taken','late','missed','skipped','pending'].includes(d.status)))throw new Error('invalid canonical');return p;}
  function setError(msg){lastError=msg;if(!warned&&root.document){warned=true;root.document.dispatchEvent(new root.CustomEvent('medcheck:storage-error'));}}
  function changed(){lastError='';warned=false;if(root.document)root.document.dispatchEvent(new root.CustomEvent('medcheck:doses-changed'));}
  function persist(data,notify=true){const old=get(DOSES_KEY);try{budgetSet(DOSES_KEY,JSON.stringify(data));if(notify)changed();return true;}catch(e){try{if(old===null)root.localStorage.removeItem(DOSES_KEY);else if(get(DOSES_KEY)!==old)root.localStorage.setItem(DOSES_KEY,old);}catch(_){}setError('save');return false;}}
  function legacyList(value,p='me'){
    if(Array.isArray(value))return value.map(r=>convertLegacy(r,p)).filter(Boolean);
    if(!obj(value))return [];
    for(const key of ['history','log','records','doses'])if(Array.isArray(value[key]))return legacyList(value[key],p);
    const result=[];
    for(const [k,v] of Object.entries(value)){
      if(!dateOnly(k)||!dateKey(k)||!obj(v))continue;
      if(Number.isInteger(v.total)&&Number.isInteger(v.done)){
        const total=Math.max(0,Math.min(100,v.total)),done=Math.max(0,Math.min(total,v.done));
        // Aggregate source records slots, not individual medicines, and contains no actual timestamps.
        if(dateKey(k)===dateKey())continue; // current day is reconstructed from explicit slot checks only
        for(let i=0;i<total;i++)result.push(convertLegacy({id:makeId(p,dateKey(k),'legacy-summary-'+i,''),date:k,status:i<done?'taken':'missed',legacyAggregate:true,timeUnknown:true},p));
      } else if(own(v,'medId')||own(v,'status')||own(v,'taken')){const r=convertLegacy(v,p,k);if(r)result.push(r);}
      else for(const [med,val] of Object.entries(v)){
        if(typeof val==='boolean'||val===0||val===1){const r=convertLegacy({date:k,medId:med,taken:!!val},p,k);if(r)result.push(r);}
        else if(obj(val)){const r=convertLegacy({...val,medId:val.medId||med},p,k);if(r)result.push(r);}
      }
    }
    return result;
  }
  function actualProfileRecords(profiles){
    const out=[];
    if(!obj(profiles?.list))return out;
    for(const [p,pr] of Object.entries(profiles.list)){
      if(!obj(pr))continue;
      const summary=legacyList(pr.history,p);out.push(...summary);
      const daysCovered=new Set(summary.map(x=>dateKey(x.scheduledAt)));
      for(const [key,val] of Object.entries(pr.done||{})){
        if(!val)continue;
        const [day,slot]=key.split('|');
        if(!dateKey(day)||!slot||daysCovered.has(dateKey(day)))continue;
        const row=convertLegacy({id:makeId(p,dateKey(day),'legacy-slot-'+slot,''),date:day,status:'taken',legacyAggregate:true,timeUnknown:true,legacySlot:slot,doseSlot:slot},p);
        if(row)out.push(row);
      }
    }
    return out;
  }
  function migrate(now=Date.now()){
    try{
      const existing=readCanonical();
      if(existing){const pruned=refresh(existing.doses,now);if(pruned.doses.length!==existing.doses.length)persist(pruned,false);return {source:'v1',count:pruned.doses.length,ok:!lastError};}
      const sources={};let rows=[],source='empty';
      const rawProfiles=get(PROFILE_KEY);
      if(rawProfiles!==null){const profiles=parse(rawProfiles);if(obj(profiles?.list)){sources[PROFILE_KEY]=rawProfiles;rows=actualProfileRecords(profiles);source=PROFILE_KEY;}}
      // Read one explicit legacy format by priority, only if there is no profile-level evidence.
      if(!rows.length){
        for(const k of LEGACY_KEYS){const raw=get(k);if(raw===null)continue;const parsed=parse(raw);const data=legacyList(parsed);if(data.length){sources[k]=raw;rows=data;source=k;break;}}
        if(!rows.length&&rawProfiles===null){const raw=get('medcheck_done');if(raw!==null){const p={list:{me:{done:parse(raw)}}};rows=actualProfileRecords(p);sources.medcheck_done=raw;source='medcheck_done';}}
      }
      const data=refresh(rows,now);
      if(Object.keys(sources).length&&!get(BACKUP_KEY))budgetSet(BACKUP_KEY,JSON.stringify({version:1,createdAt:now,sources,previous:null}));
      if(!persist(data,false))return {source,count:0,ok:false};
      console.info('[medcheck-migrate] '+source+' → medcheck_doses ('+data.doses.length+'건)');
      changed();return {source,count:data.doses.length,ok:true};
    }catch(e){setError('migration');return {source:'unavailable',count:0,ok:false};}
  }
  function rollback(){try{const b=parse(get(BACKUP_KEY)||'null');if(!obj(b)||b.version!==1)return false;
    // Existing legacy keys remain untouched: rollback only restores the pre-migration canonical record.
    if(b.previous===null)root.localStorage.removeItem(DOSES_KEY);else budgetSet(DOSES_KEY,b.previous);
    changed();return true;}catch(e){setError('rollback');return false;}}
  function clearBackup(){try{root.localStorage.removeItem(BACKUP_KEY);return true;}catch(e){return false;}}
  function cleanupLegacy(){return false;} // intentionally non-destructive; original profile records remain authoritative for old UI
  function active(){if(activeProfile)return activeProfile;try{return str(parse(get(PROFILE_KEY)||'null')?.active,120)||'me';}catch(_){return 'me';}}
  function setActiveProfile(id){activeProfile=str(id,120)||'me';changed();}
  function resolved(d,now){if(d.status==='pending'&&Number.isFinite(d.observedAt)&&d.observedAt<=d.scheduledAt+GRACE&&now>d.scheduledAt+GRACE){return {...d,status:'missed'};}return d;}
  function loadDoses(now=Date.now(),profileId=active()){
    try{let data=readCanonical();if(!data){if(!migrate(now).ok)return [];data=readCanonical();}const rows=prune(data.doses,now);if(rows.length!==data.doses.length)persist(refresh(rows,now),false);return rows.filter(d=>d.profileId===profileId).map(d=>resolved(d,now));}catch(e){setError('read');return [];}
  }
  function update(fn,now=Date.now()){
    try{if(!readCanonical()&&!migrate(now).ok)return false;const old=readCanonical();const before=prune(old.doses,now);const next=fn(before.slice());const newData=refresh(next,now);
      if(JSON.stringify(old.doses)===JSON.stringify(newData.doses))return true;
      return persist(newData);
    }catch(e){setError('update');return false;}
  }
  function scheduledTime(day,hhmm){if(!/^\d{1,2}:\d{2}$/.test(hhmm||''))return null;return timestamp(day+' '+hhmm);}
  function syncSchedule(profileId,slots,done,now=Date.now()){
    const day=dateKey(now),p=profileId||active(), wanted=new Map();
    for(const s of slots||[]){const at=scheduledTime(day,s.time);if(at===null)continue;
      for(const m of s.meds||[]){if(!m.id)continue;const id=makeId(p,day,s.slot,m.id);
        wanted.set(id,{id,medId:String(m.id).slice(0,160),medName:str(m.name),scheduledAt:at,takenAt:null,status:'pending',profileId:p,scheduleType:'slot-check',doseSlot:s.slot,note:'',timeUnknown:false,legacyAggregate:false,observedAt:now});}}
    return update(rows=>{
      const old=new Map(rows.filter(d=>d.profileId===p&&dateKey(d.scheduledAt)===day).map(d=>[d.id,d]));
      const kept=rows.filter(d=>d.profileId!==p||dateKey(d.scheduledAt)!==day||d.scheduleType!=='slot-check'||(d.status!=='pending'||resolved(d,now).status==='missed'||wanted.has(d.id)));
      const out=new Map(kept.map(d=>[JSON.stringify([d.profileId,d.id]),d]));
      for(const [id,newRow] of wanted){
        const prev=old.get(id);const alreadyChecked=!!done?.[newRow.doseSlot];
        // An old slot checkbox has no individual medicine identity; never infer that a newly added medicine was taken.
        if(!prev&&alreadyChecked)continue;
        if(prev&&(prev.status!=='pending'||resolved(prev,now).status==='missed'))continue;
        if(prev&&prev.scheduledAt===newRow.scheduledAt&&prev.medName===newRow.medName)continue;
        if(prev&&prev.scheduledAt===newRow.scheduledAt)newRow.observedAt=prev.observedAt;
        out.set(JSON.stringify([p,id]),newRow);
      }
      return [...out.values()];
    },now);
  }
  function markSlot(profileId,slot,meds,time,checked,now=Date.now()){
    const p=profileId||active(),day=dateKey(now),at=scheduledTime(day,time);if(at===null)return false;
    return update(rows=>{
      // Checkbox applies to the medicines actually visible in this slot at the moment it is clicked.
      const out=rows.filter(d=>!(d.profileId===p&&dateKey(d.scheduledAt)===day&&d.legacyAggregate&&d.legacySlot===slot));
      const current=new Map(out.map(d=>[JSON.stringify([d.profileId,d.id]),d]));
      for(const m of meds||[]){if(!m.id)continue;const id=makeId(p,day,slot,m.id),k=JSON.stringify([p,id]),old=current.get(k);
        if(!checked&&!old)continue;
        if(checked&&old&&(old.status==='taken'||old.status==='late'))continue;
        const scheduledAt=old?.scheduledAt??at;
        current.set(k,{id,medId:String(m.id).slice(0,160),medName:str(m.name),scheduledAt,takenAt:checked?now:null,status:checked?determineStatus(scheduledAt,now):'pending',profileId:p,scheduleType:'slot-check',doseSlot:slot,note:'',timeUnknown:false,legacyAggregate:false,observedAt:old?.observedAt??now});
      }
      return [...current.values()];
    },now);
  }
  function autoMigrate(){return migrate();}
  root.MedcheckMigrate={migrate,rollback,clearBackup,cleanupLegacy,autoMigrate,dateKey,inferSlot,determineStatus,convertLegacy,loadDoses,setActiveProfile,syncSchedule,markSlot,refresh,legacyList,getLastError:()=>lastError,HISTORY_KEY:DOSES_KEY,DOSES_KEY,BACKUP_KEY,LEGACY_KEYS,SCHEMA_VERSION,ROLLING_DAYS};
  if(typeof module!=='undefined'&&module.exports)module.exports=root.MedcheckMigrate;
  if(root.document){if(root.document.readyState==='loading')root.document.addEventListener('DOMContentLoaded',autoMigrate,{once:true});else autoMigrate();}
})(typeof window==='undefined'?globalThis:window);
