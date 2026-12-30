(function(){
  'use strict';
  const MAX_REVISIONS=10;
  const C=()=>window.AicoCore,G=()=>window.GistBackup;
  function toast(type,title,message){if(window.Toast?.show)window.Toast.show({type,title,message});else C().notify?.({type,title,message});}
  async function fetchRevisionList(){
    const gist=await G().fetchGist();
    const seen=new Set();
    return (Array.isArray(gist.history)?gist.history:[]).filter(r=>r&&/^[a-f\d]{40,64}$/i.test(r.version||'')&&!seen.has(r.version)&&seen.add(r.version)).sort((a,b)=>Date.parse(b.committed_at)-Date.parse(a.committed_at)).slice(0,MAX_REVISIONS).map((r,i)=>({sha:r.version,committed_at:r.committed_at,current:i===0,additions:Number(r.change_status?.additions)||0,deletions:Number(r.change_status?.deletions)||0}));
  }
  async function fetchRevisionData(sha){
    const cfg=G().loadConfig();
    const revisions=await fetchRevisionList();
    if(!revisions.some(r=>r.sha===sha))throw new Error('최근 Gist 버전에서 해당 리비전을 확인할 수 없어요.');
    return G().readBackupFile(await G().fetchGist(cfg,sha));
  }
  async function restoreRevision(sha){
    try{
      if(!await Promise.resolve(C().confirm('이전 버전의 설정을 불러올까요? 이후 복원할 분류와 방식을 선택할 수 있어요.')))return null;
      const ns=C().namespace,parsed=await fetchRevisionData(sha);
      if(C().namespace!==ns)throw new Error('모드가 바뀌어 복원을 취소했어요.');
      window.SettingsBackup.openImportModal(parsed);
      return parsed;
    }catch(err){toast('error','리비전 불러오기 실패',err.message);return null;}
  }
  async function openHistoryModal(){
    const el=document.createElement('section');el.className='aico-backup-pane aico-gist-history';
    el.innerHTML='<h2>Gist 버전 이력</h2><p>현재 버전과 이전 버전을 최대 10개 표시합니다. 이전 설정은 이 브라우저에만 복원되며 Gist 원본은 변경하지 않아요.</p><div class="aico-gist-revisions" role="status"><span class="aico-gist-spinner" aria-hidden="true"></span> 버전 목록 불러오는 중…</div><div class="aico-backup-actions"><button type="button" data-back>설정으로</button></div>';
    el.querySelector('[data-back]').onclick=()=>G().openConfigModal();window.RenderModals.openModal(el);
    const list=el.querySelector('.aico-gist-revisions');
    try{
      const ns=C().namespace,revisions=await fetchRevisionList();if(!el.isConnected||ns!==C().namespace)return;
      list.replaceChildren();if(!revisions.length){list.textContent='저장된 버전 이력이 없어요.';return;}
      for(const r of revisions){
        const row=document.createElement('div');row.className='aico-gist-revision';
        const detail=document.createElement('div');const time=document.createElement('strong'),commit=document.createElement('small');const parsed=Date.parse(r.committed_at);
        time.textContent=Number.isFinite(parsed)?new Date(parsed).toLocaleString('ko-KR'):'시각 미확인';
        commit.textContent=r.sha.slice(0,7)+' · +'+r.additions+' / −'+r.deletions;detail.append(time,commit);row.append(detail);
        if(r.current){const badge=document.createElement('span');badge.className='aico-gist-current';badge.textContent='현재';row.append(badge);}
        else{const btn=document.createElement('button');btn.type='button';btn.textContent='복원';btn.onclick=async()=>{btn.disabled=true;await restoreRevision(r.sha);btn.disabled=false;};row.append(btn);}
        list.append(row);
      }
    }catch(err){if(el.isConnected)list.textContent=err.message;}
  }
  window.GistHistory={MAX_REVISIONS,fetchRevisionList,fetchRevisionData,restoreRevision,openHistoryModal};
})();
