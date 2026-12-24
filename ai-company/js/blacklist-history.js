(function(){
'use strict';
const H=window.AicoStatsCommon, KEY='aico_blacklist_history',MAX=100;
function loadHistory(){return H.arr(H.get(KEY,[])).filter(x=>x&&H.safeId(x.blacklistId)&&typeof x.oldName==='string'&&typeof x.newName==='string'&&Number.isFinite(+new Date(x.at))).slice(0,MAX);}
function recordRename({blacklistId,oldName,newName}){if(!H.safeId(blacklistId)||oldName===newName)return false;return H.put(KEY,[{blacklistId,oldName:H.name(oldName),newName:H.name(newName),at:new Date().toISOString()},...loadHistory()].slice(0,MAX),'blacklist:history-changed',{blacklistId});}
function getHistoryFor(id){return loadHistory().filter(x=>x.blacklistId===id).sort((a,b)=>Date.parse(b.at)-Date.parse(a.at));}
function clearHistoryFor(id){return H.put(KEY,loadHistory().filter(x=>x.blacklistId!==id),'blacklist:history-changed',{blacklistId:id});}
function ago(v){const t=Math.max(0,(Date.now()-Date.parse(v))/1000);if(t<60)return '방금';if(t<3600)return Math.floor(t/60)+'분 전';if(t<86400)return Math.floor(t/3600)+'시간 전';return Math.floor(t/86400)+'일 전';}
function openHistoryModal(id,onChanged){const b=window.BlacklistPresets?.loadBlacklists().find(x=>x.id===id);const rows=getHistoryFor(id);const el=H.el('<h2>블랙리스트 이름 이력</h2><p>'+H.esc(b?.name||id)+' · '+rows.length+'건</p><ol class="aico-history-list">'+(rows.map(r=>'<li><del>'+H.esc(r.oldName)+'</del> → <strong>'+H.esc(r.newName)+'</strong><small title="'+H.esc(H.date(r.at))+'">'+ago(r.at)+'</small></li>').join('')||'<li>이력이 없어요.</li>')+'</ol><div class="aico-stat-actions"><button data-clear '+(!rows.length?'disabled':'')+'>이력 전체 삭제</button><button data-back>관리로 돌아가기</button></div>');
H.bind(el,'[data-clear]',async()=>{if(await H.confirm('이 블랙리스트의 모든 이름 변경 이력을 삭제할까요?')){if(clearHistoryFor(id)){onChanged?.();openHistoryModal(id,onChanged);}}});
H.bind(el,'[data-back]',()=>window.BlacklistPresets?.openManageModal(onChanged));H.modal(el);}
window.BlacklistHistory={HISTORY_KEY:KEY,loadHistory,recordRename,getHistoryFor,clearHistoryFor,openHistoryModal};
})();
