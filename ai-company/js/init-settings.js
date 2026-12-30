(function(w){
  'use strict';
  function render(){
    const el=document.getElementById('sound-settings');
    if(!el)return;
    w.Sound?.renderSettings?.(el);
    // Keep settings actions separate from Sound's own render target.
    let section=document.getElementById('orch-backup-settings');
    if(!section){section=document.createElement('section');section.id='orch-backup-settings';el.after(section);}
    section.className='aico-settings-backup-summary';
    section.innerHTML='<h3>설정 백업</h3><p>이 기기의 설정을 파일로 보관하세요. 연결 토큰과 원본 저장소는 백업에 포함하지 않습니다.</p><div class="aico-backup-actions"><button type="button" data-backup-local>통합 JSON 백업</button><button type="button" data-backup-restore>JSON 복원</button><button type="button" data-backup-gist>Gist 백업 설정</button></div><p data-gist-status></p>';
    section.querySelector('[data-backup-local]').onclick=()=>w.SettingsBackup.openBackupModal();
    section.querySelector('[data-backup-restore]').onclick=()=>w.SettingsBackup.openImportFilePicker();
    section.querySelector('[data-backup-gist]').onclick=()=>w.GistBackup.openConfigModal();
    const cfg=w.GistBackup?.loadConfig?.();
    section.querySelector('[data-gist-status]').textContent=cfg?.gistId&&cfg?.token?'Gist 연결 설정됨 · 자동 백업 '+(cfg.auto?'켜짐':'꺼짐'):'Gist 미연결 · 파일 백업 사용 가능';
  }
  w.InitSettings={init:render,render};
})(window);
