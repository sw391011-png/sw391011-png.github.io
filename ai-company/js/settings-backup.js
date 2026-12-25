/* Versioned, allowlisted, mode-local backup. Never enumerates unrelated origin keys. */
(function () {
  'use strict';
  const C = () => window.AicoCore;
  const BACKUP_SCHEMA = 'aico-settings-backup', VERSION = 1;
  const MAX_BYTES = 2 * 1024 * 1024;
  const CATEGORY_MAP = Object.freeze({
    presets: ['aico_filter_presets', 'aico_default_preset_id'],
    filters: ['aico_kanban_filters'],
    tasks: ['aico_kanban_overrides', 'aico_custom_tasks', 'aico_task_edits', 'aico_task_deletes'],
    blacklist: ['aico_blacklist_presets', 'aico_blacklist_history'],
    stats: ['aico_stats_snapshots', 'aico_share_history'],
    theme: ['aico_category_colors', 'aico_color_themes', 'aico_active_theme'],
    preferences: ['aico_sound_enabled', 'aico_sound_volume', 'aico_backup_notifications'],
    other: []
  });
  const LABELS = {presets:'프리셋',filters:'필터',tasks:'로컬 작업',blacklist:'블랙리스트',stats:'주간 통계·공유 기록',theme:'카테고리·테마',preferences:'알림·사운드',other:'기타 설정'};
  const ALLOWED = new Set(Object.values(CATEGORY_MAP).flat());
  const KEY_CATEGORY = Object.fromEntries(Object.entries(CATEGORY_MAP).flatMap(([category, keys]) => keys.map(key => [key,category])));
  const blockedKey = /^(?:__proto__|prototype|constructor)$|(?:token|password|passwd|secret|credential|authorization|api[_-]?key|client[_-]?secret|private[_-]?key|refresh[_-]?token|access[_-]?key|pat(?:$|_))/i;
  const credentialString = /(?:AKIA[A-Z0-9]{16}|gh[pousr]_[A-Za-z0-9_]{15,}|github_pat_[A-Za-z0-9_]{15,}|AIza[A-Za-z0-9_-]{25,}|sk-(?:proj-|ant-)?[A-Za-z0-9_-]{15,}|Bearer\s+[A-Za-z0-9._~-]{12,}|-----BEGIN [A-Z ]*PRIVATE KEY-----)/i;
  const own = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);
  const plain = obj => obj && typeof obj === 'object' && !Array.isArray(obj) && (Object.getPrototypeOf(obj) === Object.prototype || Object.getPrototypeOf(obj) === null);
  const jsonSize = text => new TextEncoder().encode(text).length;
  const stamp = () => new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d+Z$/,'Z');
  const mode = () => String(C().namespace || (C().getData()?.isDemo ? 'demo' : 'connected'));
  function safeClone(value, depth = 0) {
    if (depth > 16) throw new Error('백업 구조가 너무 깊어요.');
    if (value === null || typeof value === 'boolean') return value;
    if (typeof value === 'number') {
      if (!Number.isFinite(value)) throw new Error('유효하지 않은 숫자예요.');
      return value;
    }
    if (typeof value === 'string') {
      if (value.length > 100000) throw new Error('문자열이 너무 길어요.');
      if (credentialString.test(value)) throw new Error('자격 증명으로 보이는 값이 발견되어 백업에서 제외했어요.');
      return value;
    }
    if (Array.isArray(value)) {
      if (value.length > 10000) throw new Error('배열이 너무 길어요.');
      return value.map(v => safeClone(v,depth+1));
    }
    if (!plain(value)) throw new Error('유효하지 않은 백업 항목이에요.');
    const result = {};
    for (const [key,v] of Object.entries(value)) {
      if (blockedKey.test(key)) throw new Error('자격 증명 또는 안전하지 않은 필드가 포함되어 있어요.');
      result[key] = safeClone(v,depth+1);
    }
    return result;
  }
  const ARRAY_CAPS = {aico_filter_presets:100,aico_custom_tasks:1000,aico_task_deletes:1000,aico_blacklist_presets:12,aico_blacklist_history:100,aico_share_history:200,aico_color_themes:6,aico_stats_snapshots:52};
  const safeId = value => typeof value==='string'&&/^[A-Za-z0-9_.:-]{1,120}$/.test(value)&&!['__proto__','prototype','constructor'].includes(value);
  const validCategory = key => ['permission','priority','schedule','data','other'].includes(key);
  const validStatus = key => ['todo','in_progress','blocked','done'].includes(key);
  function validateValue(key,value) {
    if (!ALLOWED.has(key)) throw new Error('허용되지 않은 설정 항목이에요.');
    const cleaned=safeClone(value);
    if (key === 'aico_sound_enabled' && typeof cleaned !== 'boolean') throw new Error('사운드 설정이 올바르지 않아요.');
    if (key === 'aico_sound_volume' && (typeof cleaned !== 'number' || cleaned < 0 || cleaned > 1)) throw new Error('볼륨은 0~1이어야 해요.');
    if (['aico_default_preset_id','aico_active_theme'].includes(key) && cleaned !== null && cleaned!==''&&!safeId(cleaned)) throw new Error('기본 ID가 올바르지 않아요.');
    if(own(ARRAY_CAPS,key) && (!Array.isArray(cleaned)||cleaned.length>ARRAY_CAPS[key])) throw new Error(key+' 목록의 형식 또는 최대 개수('+ARRAY_CAPS[key]+')를 확인하세요.');
    const objectKeys=['aico_kanban_filters','aico_kanban_overrides','aico_task_edits','aico_category_colors','aico_backup_notifications'];
    if(objectKeys.includes(key) && !plain(cleaned)) throw new Error('설정 객체가 올바르지 않아요.');
    if(key==='aico_category_colors')for(const [k,v] of Object.entries(cleaned))if(!validCategory(k)||typeof v!=='string'||!/^#[0-9a-f]{6}$/i.test(v))throw new Error('색상 값이 올바르지 않아요.');
    if(key==='aico_backup_notifications')for(const [k,v]of Object.entries(cleaned))if(!['onFail','onSuccess'].includes(k)||typeof v!=='boolean')throw new Error('알림 설정이 올바르지 않아요.');
    if(key==='aico_filter_presets' && window.PresetIO?.normalizePreset){
      const entries=cleaned.map(x=>window.PresetIO.normalizePreset(x));
      if(new Set(entries.map(x=>x.id)).size!==entries.length)throw new Error('프리셋 ID가 중복됐어요.');
      return entries;
    }
    if(key==='aico_kanban_filters' && window.PresetIO?.normalizeFilters)return window.PresetIO.normalizeFilters(cleaned);
    if(key==='aico_color_themes' && cleaned.some(x=>!plain(x)||!safeId(x.id)||typeof x.name!=='string'||!plain(x.colors)||Object.entries(x.colors).some(([k,v])=>!validCategory(k)||typeof v!=='string'||!/^#[0-9a-f]{6}$/i.test(v))))throw new Error('사용자 테마 형식이 올바르지 않아요.');
    if(key==='aico_blacklist_presets' && cleaned.some(x=>!plain(x)||!safeId(x.id)||typeof x.name!=='string'||!Array.isArray(x.taskIds)||x.taskIds.some(y=>!safeId(y))))throw new Error('블랙리스트 형식을 확인하세요.');
    if(key==='aico_task_deletes' && cleaned.some(x=>!safeId(x)))throw new Error('삭제 작업 ID가 올바르지 않아요.');
    if(key==='aico_kanban_overrides' && Object.entries(cleaned).some(([k,v])=>!safeId(k)||!validStatus(v)))throw new Error('작업 상태 변경 형식을 확인하세요.');
    if(key==='aico_custom_tasks' && cleaned.some(x=>!plain(x)||!safeId(x.id)||typeof x.title!=='string'||!validStatus(x.status)||!['high','mid','low'].includes(x.priority)||!Array.isArray(x.depends_on)||x.depends_on.some(y=>!safeId(y))))throw new Error('사용자 작업 형식을 확인하세요.');
    if(key==='aico_task_edits' && Object.entries(cleaned).some(([k,v])=>!safeId(k)||!plain(v)||(v.status!==undefined&&!validStatus(v.status))||(v.depends_on!==undefined&&(!Array.isArray(v.depends_on)||v.depends_on.some(y=>!safeId(y))))))throw new Error('작업 수정 형식을 확인하세요.');
    if(key==='aico_stats_snapshots' && cleaned.some(x=>!plain(x)||typeof x.week!=='string'||!/^\d{4}-W\d{2}$/.test(x.week)||!plain(x.stats)||!Number.isFinite(x.stats.total)||x.stats.total<0))throw new Error('주간 스냅샷 형식을 확인하세요.');
    return cleaned;
  }
  function selectCategories(categories) {
    return (Array.isArray(categories) ? categories : Object.keys(CATEGORY_MAP)).filter((v,i,a)=>own(CATEGORY_MAP,v) && a.indexOf(v)===i);
  }
  function collectAllData(categories) {
    const selected = selectCategories(categories), data = {}, omitted = [];
    // Logical names are explicitly allowlisted; never call localStorage.getItem on arbitrary keys.
    for (const category of selected) for (const key of CATEGORY_MAP[category]) {
      const value = C().get(key, undefined);
      if (value === undefined || value === null) continue;
      try { data[key] = validateValue(key,value); } catch (_) { omitted.push(key); }
    }
    const envelope = {schema:BACKUP_SCHEMA,version:VERSION,created_at:new Date().toISOString(),source_mode:mode(),categories:selected,data,omitted};
    if (jsonSize(JSON.stringify(envelope,null,2)) > MAX_BYTES) throw new Error('백업 파일이 2MB를 초과했어요. 항목을 줄여 다시 시도하세요.');
    return envelope;
  }
  function parseImport(text) {
    if (typeof text!=='string' || jsonSize(text)>MAX_BYTES) throw new Error('백업 파일은 2MB 이하 JSON이어야 해요.');
    let obj; try { obj=JSON.parse(text); } catch (_) { throw new Error('잘못된 JSON 파일이에요.'); }
    if (!plain(obj)||obj.schema!==BACKUP_SCHEMA||obj.version!==VERSION||!plain(obj.data)||!Array.isArray(obj.categories)) throw new Error('지원하지 않는 AI 회사 백업 형식 또는 버전이에요.');
    const categories=selectCategories(obj.categories);
    if(categories.length!==obj.categories.length) throw new Error('알 수 없는 백업 카테고리예요.');
    const data={};
    for(const [key,value] of Object.entries(obj.data)) {
      // Strictly reject rather than silently importing extra keys.
      if(!ALLOWED.has(key)||!categories.includes(KEY_CATEGORY[key])) throw new Error('허용되지 않은 키 또는 카테고리가 포함되어 있어요.');
      data[key]=validateValue(key,value);
    }
    return {schema:BACKUP_SCHEMA,version:VERSION,created_at:typeof obj.created_at==='string'?obj.created_at.slice(0,40):'',source_mode:typeof obj.source_mode==='string'?obj.source_mode.slice(0,100):'',categories,data,omitted:Array.isArray(obj.omitted)?obj.omitted.filter(k=>ALLOWED.has(k)&&categories.includes(KEY_CATEGORY[k])):[]};
  }
  function mergeValue(oldValue,newValue) {
    if(Array.isArray(oldValue)&&Array.isArray(newValue)){
      const list=oldValue.slice();
      for(const value of newValue){
        const identity=plain(value)?(value.id??value.taskId??value.week??value.week_key??value.weekKey??null):null;
        const idx=identity===null?list.findIndex(v=>JSON.stringify(v)===JSON.stringify(value)):list.findIndex(v=>plain(v)&&(v.id??v.taskId??v.week??v.week_key??v.weekKey??null)===identity);
        if(idx===-1)list.push(value); else list[idx]=value;
      }
      return list;
    }
    if(plain(oldValue)&&plain(newValue))return {...oldValue,...newValue};
    return newValue;
  }
  function calculateRestore(imported,categories,method='merge') {
    if(!['merge','overwrite'].includes(method)) throw new Error('복원 방식을 확인하세요.');
    const parsed=parseImport(JSON.stringify(imported));
    const selected=selectCategories(categories).filter(c=>parsed.categories.includes(c));
    const updates = new Map(), prev = new Map(), skipped = new Set(parsed.omitted || []);
    for(const category of selected)for(const key of CATEGORY_MAP[category]){
      // Documents may omit a field because it contained secret-like text. Do not delete such a field.
      if(skipped.has(key))continue;
      const oldValue=C().get(key,undefined); prev.set(key,oldValue);
      if(own(parsed.data,key)){
        const v=parsed.data[key];
        updates.set(key,validateValue(key,method==='merge'?mergeValue(oldValue,v):v));
      }else if(method==='overwrite') updates.set(key,undefined);
    }
    return {updates,prev,selected};
  }
  function restoreData(imported,categories=imported.categories,method='merge'){
    const {updates,prev,selected}=calculateRestore(imported,categories,method);
    if (!selected.length) throw new Error('복원할 카테고리를 선택해 주세요.');
    try {
      // Remove touched keys before applying so temporary duplicate data cannot exceed quota.
      for(const key of updates.keys()) if(C().remove(key)===false)throw new Error('기존 설정을 정리하지 못했어요.');
      for(const [key,value] of updates) if(value!==undefined){
        const ok=C().set(key,value);
        if(ok===false)throw new Error('저장 공간 한도에 도달했어요.');
        if(JSON.stringify(C().get(key,undefined))!==JSON.stringify(value))throw new Error('저장 확인에 실패했어요.');
      }
    } catch (_) {
      // Restore prior values on partial failure. No other namespace touched.
      let complete=true;
      for(const key of updates.keys()) try{if(C().remove(key)===false)complete=false;}catch(_){complete=false;}
      for(const [key,value] of prev) if(updates.has(key)&&value!==undefined)try{if(C().set(key,value)===false)complete=false;}catch(_){complete=false;}
      throw new Error(complete?'복원하지 못해 이전 설정으로 되돌렸어요. 저장 공간을 확인해 주세요.':'저장에 실패했고 일부 이전 설정을 복구하지 못했어요. 원본 백업 파일을 보관해 주세요.');
    }
    C().emit('settings-backup:restored',{categories:selected});
    return {keys:updates.size,categories:selected};
  }
  function toast(type,title,message=''){if(window.Toast?.show)window.Toast.show({type,title,message});else C().notify?.({type,title,message});}
  function exportJSON(categories){
    try{
      const backup=collectAllData(categories);
      C().download('aico-settings-backup-'+stamp()+'.json',JSON.stringify(backup,null,2),'application/json');
      toast('success','백업 파일을 저장했어요',Object.keys(backup.data).length+'개 설정'+(backup.omitted.length?' · 보호 항목 '+backup.omitted.length+'개 제외':''));
      return backup;
    }catch(err){toast('error','백업 실패',err.message);return null;}
  }
  function createPane(){const el=document.createElement('div');el.className='aico-backup-pane';return el;}
  function openImportModal(imported) {
    if(!imported || !imported.schema) return openImportFilePicker();
    const el=createPane();
    el.innerHTML='<h2>설정 백업 복원</h2><p>선택한 로컬 설정만 바뀝니다. 기존 연결 정보와 GitHub 저장소 원본에는 영향을 주지 않아요.</p><p class="aico-backup-warning">다른 모드의 백업인지 확인하세요. 원본은 먼저 JSON으로 저장해 두세요.</p><div class="aico-backup-choice"><button type="button" data-select-all>전체 선택</button><button type="button" data-select-none>전체 해제</button></div><div class="aico-backup-categories"></div><label>복원 방식<select aria-label="복원 방식"><option value="merge">병합 (기존 항목 유지)</option><option value="overwrite">덮어쓰기 (백업에 없는 설정 삭제)</option></select></label><p data-backup-summary role="status"></p><div class="aico-backup-actions"><button type="button" data-cancel>취소</button><button type="button" data-restore>복원</button></div>';
    const cat=el.querySelector('.aico-backup-categories');
    for(const key of imported.categories){
      if(!own(CATEGORY_MAP,key))continue;
      const label=document.createElement('label');const input=document.createElement('input');input.type='checkbox';input.checked=true;input.value=key;
      label.append(input,document.createTextNode(' '+LABELS[key]+' ('+CATEGORY_MAP[key].filter(k=>own(imported.data,k)).length+'개)'));cat.append(label);
    }
    const summary=el.querySelector('[data-backup-summary]');
    const update=()=>{summary.textContent='백업 모드: '+(imported.source_mode||'미기재')+' · 현재 모드: '+mode()+' · '+cat.querySelectorAll('input:checked').length+'개 분류 선택'+(imported.omitted?.length?' · 보호 항목 '+imported.omitted.length+'개 제외':'')};
    el.querySelector('[data-select-all]').onclick=()=>{cat.querySelectorAll('input').forEach(x=>x.checked=true);update();};
    el.querySelector('[data-select-none]').onclick=()=>{cat.querySelectorAll('input').forEach(x=>x.checked=false);update();};
    cat.addEventListener('change',update);update();
    el.querySelector('[data-cancel]').onclick=()=>window.RenderModals.closeModal();
    el.querySelector('[data-restore]').onclick=async()=>{
      try{
        const selected=[...cat.querySelectorAll('input:checked')].map(x=>x.value),method=el.querySelector('select').value;
        if(!selected.length)throw new Error('복원할 분류를 선택하세요.');
        if(!await Promise.resolve(C().confirm('선택한 '+selected.length+'개 분류를 '+(method==='overwrite'?'덮어쓸':'병합할')+'까요? 현재 로컬 설정에 적용됩니다.')))return;
        const result=restoreData(imported,selected,method);
        toast('success','복원 완료',result.keys+'개 설정 · 새로고침합니다.');
        window.RenderModals.closeModal();setTimeout(()=>location.reload(),600);
      }catch(err){toast('error','복원 실패',err.message);}
    };
    window.RenderModals.openModal(el);
  }
  function openImportFilePicker(){
    const el=createPane();
    el.innerHTML='<h2>백업 파일 가져오기</h2><label class="aico-backup-drop">JSON 파일 선택 또는 여기에 놓기<input type="file" accept=".json,application/json"></label><p role="status"></p><button type="button" data-cancel>취소</button>';
    const input=el.querySelector('input');const status=el.querySelector('[role=status]');
    async function load(file){if(!file)return;try{if(file.size>MAX_BYTES)throw new Error('2MB 이하 파일만 가져올 수 있어요.');const parsed=parseImport(await file.text());openImportModal(parsed);}catch(err){status.textContent=err.message;}}
    input.onchange=()=>load(input.files[0]);
    const drop=el.querySelector('.aico-backup-drop');drop.ondragover=e=>{e.preventDefault();drop.classList.add('hover');};drop.ondragleave=()=>drop.classList.remove('hover');drop.ondrop=e=>{e.preventDefault();drop.classList.remove('hover');load(e.dataTransfer.files[0]);};
    el.querySelector('[data-cancel]').onclick=()=>window.RenderModals.closeModal();window.RenderModals.openModal(el);
  }
  function openBackupModal(){
    const el=createPane();el.innerHTML='<h2>통합 설정 백업</h2><p>작업·필터·프리셋 등 이 화면의 로컬 설정을 저장합니다. 연결 토큰과 비공개 저장소 원본은 포함하지 않아요.</p><div class="aico-backup-categories"></div><div class="aico-backup-actions"><button type="button" data-export>JSON 내보내기</button><button type="button" data-import>JSON 가져오기</button></div>';
    const cats=el.querySelector('.aico-backup-categories');
    for(const key of Object.keys(CATEGORY_MAP)){const label=document.createElement('label'),input=document.createElement('input');input.type='checkbox';input.checked=true;input.value=key;label.append(input,document.createTextNode(' '+LABELS[key]));cats.append(label);}
    el.querySelector('[data-export]').onclick=()=>exportJSON([...cats.querySelectorAll(':checked')].map(x=>x.value));el.querySelector('[data-import]').onclick=openImportFilePicker;window.RenderModals.openModal(el);
  }
  window.SettingsBackup={BACKUP_SCHEMA,VERSION,CATEGORY_MAP,LABELS,MAX_BYTES,ALLOWED,collectAllData,parseImport,restoreData,calculateRestore,exportJSON,openImportFilePicker,openImportModal,openBackupModal,selectCategories,jsonSize};
})();
