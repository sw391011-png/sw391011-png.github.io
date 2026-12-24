(function(){
'use strict';
const H=window.AicoStatsCommon;
function linked(id){return window.BlacklistPresets.loadBlacklists().find(x=>x.id===id);}
function getPresetsLinkedTo(id){return H.presets().filter(x=>x.linked_blacklist_id===id);}
function resolveExcluded(preset){const b=linked(preset?.linked_blacklist_id);return H.ids([...H.ids(preset?.excluded),...(b?.taskIds||[])]);}
function restore(p){const base=H.name(p.base_name)||H.name(p.name);const copy={...p,name:base,sync_name_with_blacklist:false};delete copy.linked_blacklist_id;delete copy.base_name;return copy;}
function linkBlacklist(presetId,blacklistId,syncName){const b=linked(blacklistId),list=H.presets(),p=list.find(x=>x.id===presetId);if(!b||!p)return false;const base=H.name(p.base_name)||H.name(p.name);const sync=typeof syncName==='boolean'?syncName:Boolean(p.sync_name_with_blacklist);return H.savePresets(list.map(x=>x.id===presetId?{...x,linked_blacklist_id:b.id,base_name:base,sync_name_with_blacklist:sync,name:sync?H.name(base+' · '+b.name):base}:x));}
function unlinkBlacklist(id){const list=H.presets();if(!list.find(x=>x.id===id))return false;return H.savePresets(list.map(x=>x.id===id?restore(x):x));}
function syncPresetNames(id,oldName,newName){const list=H.presets();const matches=list.filter(p=>p.linked_blacklist_id===id&&p.sync_name_with_blacklist);if(!matches.length)return true;return H.savePresets(list.map(p=>{if(p.linked_blacklist_id!==id||!p.sync_name_with_blacklist)return p;const base=H.name(p.base_name)||H.name(p.name.replace(' · '+oldName,''));return {...p,base_name:base,name:H.name(base+' · '+newName)};}));}
function unlinkAllFromBlacklist(id){const list=H.presets();return list.some(x=>x.linked_blacklist_id===id)?H.savePresets(list.map(p=>p.linked_blacklist_id===id?restore(p):p)):true;}
function applyBlacklist(id){const b=linked(id);if(!b)return false;const F=window.RenderKanbanFilters,f=F.loadFilters();return F.saveFilters({...f,excluded:H.ids([...H.ids(f.excluded),...b.taskIds])})!==false;}
window.BlacklistLinking={linkBlacklist,unlinkBlacklist,resolveExcluded,syncPresetNames,unlinkAllFromBlacklist,getPresetsLinkedTo,applyBlacklist};
})();
