/* AICO 필터 프리셋의 단일 스키마 및 로컬 저장소. */
(function () {
  'use strict';
  const KEY = 'aico_filter_presets', SCHEMA = 'aico-presets', VERSION = 1;
  const MAX_PRESETS = 100, MAX_IMPORT_BYTES = 256 * 1024;
  const AGENTS = ['muse','jarvis','pickle','claude_code','gemini','gpt','hark','grok','dot_chatgpt','duet'];
  const PRIORITIES = ['high','mid','low'];
  const CATEGORIES = ['permission','schedule','priority','data','other'];
  const ID = /^[A-Za-z0-9_.-]{1,100}$/;
  const TOKEN = /(?:github_pat_[a-z0-9_]{12,}|gh[pousr]_[a-z0-9]{12,}|AIza[a-z0-9_-]{18,}|AKIA[A-Z0-9]{16}|sk[-_][a-z0-9_-]{16,}|Bearer\s+[a-z0-9_.-]{16,})/i;
  const core = () => window.AicoCore;
  const own = (obj,key) => Object.prototype.hasOwnProperty.call(obj,key);
  const obj = v => v && typeof v === 'object' && !Array.isArray(v);
  const safeId = v => typeof v === 'string' && ID.test(v) && !['__proto__','prototype','constructor'].includes(v);
  function checkedString(v, limit, field, required = false) {
    if (v === undefined || v === null) { if (required) throw Error(field + ' 값이 필요합니다.'); return ''; }
    if (typeof v !== 'string' || v.length > limit || /[\u0000-\u001f\u007f]/.test(v)) throw Error(field+' 값이 올바르지 않습니다.');
    const s = v.trim();
    if (required && !s) throw Error(field+' 값이 필요합니다.');
    if (TOKEN.test(s)) throw Error('비밀 토큰으로 보이는 문자열은 프리셋에 저장하거나 공유할 수 없습니다.');
    return s;
  }
  function listOf(v, field, predicate, max) {
    if (v === undefined || v === null) return [];
    if (!Array.isArray(v) || v.length > max || v.some(x=>!predicate(x))) throw Error(field+' 값이 올바르지 않습니다.');
    return Array.from(new Set(v));
  }
  function mapOf(v, ids, field, validator) {
    if (v === undefined || v === null) return {};
    if (!obj(v) || Object.keys(v).length > 500) throw Error(field+' 값이 올바르지 않습니다.');
    const result = {};
    Object.keys(v).forEach(key=>{
      if (!safeId(key)) throw Error(field+' 작업 ID가 올바르지 않습니다.');
      if (!ids.includes(key)) return;
      const value = validator(v[key]);
      if (value) result[key] = value;
    });
    return result;
  }
  function normalizeFilters(raw) {
    if (!obj(raw)) throw Error('필터 형식이 올바르지 않습니다.');
    const excluded = listOf(raw.excluded,'제외 작업',safeId,500);
    return {
      assignees: listOf(raw.assignees,'담당자',v=>AGENTS.includes(v),10),
      priorities: listOf(raw.priorities,'우선순위',v=>PRIORITIES.includes(v),3),
      search: checkedString(raw.search,200,'검색어'),
      excluded,
      excluded_reasons: mapOf(raw.excluded_reasons,excluded,'제외 사유',v=>checkedString(v,300,'사유')),
      excluded_reason_categories: mapOf(raw.excluded_reason_categories,excluded,'제외 분류',v=>{
        if (!CATEGORIES.includes(v)) throw Error('제외 분류가 올바르지 않습니다.');
        return v;
      })
    };
  }
  function normalizePreset(raw,{allowMissingId=false}={}) {
    if (!obj(raw)) throw Error('프리셋 형식이 올바르지 않습니다.');
    const filters = normalizeFilters(raw);
    const id = raw.id == null && allowMissingId ? core().uid() : raw.id;
    if (!safeId(id)) throw Error('프리셋 ID가 올바르지 않습니다.');
    const name = checkedString(raw.name,80,'이름',true);
    const linked = raw.linked_blacklist_id || null;
    if (linked !== null && !safeId(linked)) throw Error('블랙리스트 ID가 올바르지 않습니다.');
    if (raw.sync_name_with_blacklist!==undefined && typeof raw.sync_name_with_blacklist!=='boolean') throw Error('이름 동기화 설정이 올바르지 않습니다.');
    const base = checkedString(raw.base_name,80,'기본 이름') || name;
    return {id,name,...filters,linked_blacklist_id:linked,sync_name_with_blacklist:!!linked && !!raw.sync_name_with_blacklist,base_name:base};
  }
  function loadPresets() {
    const raw = core().get(KEY,[]);
    if (!Array.isArray(raw)) return [];
    const out=[], seen=new Set();
    for(const entry of raw.slice(0,MAX_PRESETS)) {
      try{const p=normalizePreset(entry); if(!seen.has(p.id)){out.push(p);seen.add(p.id);}}catch(_){}
    }
    return out;
  }
  function savePresets(items) {
    if (!Array.isArray(items)||items.length>MAX_PRESETS) throw Error('프리셋은 최대 '+MAX_PRESETS+'개까지 저장할 수 있습니다.');
    const normalized = items.map(p=>normalizePreset(p));
    if (new Set(normalized.map(p=>p.id)).size!==normalized.length) throw Error('중복 프리셋 ID가 있습니다.');
    if(core().set(KEY,normalized)===false) throw Error('저장공간이 부족하거나 저장할 수 없습니다.');
    core().emit('presets:changed',{count:normalized.length});
    return normalized;
  }
  function parseImport(text) {
    if(typeof text!=='string' || new TextEncoder().encode(text).length>MAX_IMPORT_BYTES) throw Error('최대 256KB JSON 파일만 가져올 수 있습니다.');
    const raw=JSON.parse(text);
    if(!obj(raw)||raw.schema!==SCHEMA||raw.version!==VERSION||!Array.isArray(raw.presets)||raw.presets.length>MAX_PRESETS) throw Error('aico-presets 버전 1 형식이 아닙니다.');
    const presets=raw.presets.map(p=>normalizePreset(p));
    if (new Set(presets.map(p=>p.id)).size!==presets.length) throw Error('파일에 중복된 프리셋 ID가 있습니다.');
    return {schema:SCHEMA,version:VERSION,presets};
  }
  function uniqueName(name,items) {
    const existing = new Set(items.map(p=>p.name));
    let n=name, i=2;
    while(existing.has(n)){const suffix=' ('+i+++')';n=name.slice(0,80-suffix.length)+suffix;}
    return n;
  }
  function mergePresets(imported,mode='merge') {
    if(!['merge','skip','overwrite'].includes(mode))throw Error('병합 방식이 올바르지 않습니다.');
    const input=Array.isArray(imported)?imported:imported?.presets;
    if(!Array.isArray(input))throw Error('가져올 프리셋이 없습니다.');
    let items=loadPresets();
    let added=0, skipped=0, replaced=0;
    for(const row of input) {
      let p=normalizePreset(row);
      if(p.linked_blacklist_id && window.BlacklistPresets?.loadBlacklists && !window.BlacklistPresets.loadBlacklists().some(b=>b.id===p.linked_blacklist_id)){
        p={...p,name:p.base_name||p.name,linked_blacklist_id:null,sync_name_with_blacklist:false};
      }
      const index=items.findIndex(x=>x.id===p.id || x.name===p.name);
      if(index>=0 && mode==='skip'){skipped++;continue;}
      if(index>=0 && mode==='overwrite'){
        p={...p,id:items[index].id};items[index]=p;replaced++;continue;
      }
      if(index>=0) {
        let id=core().uid();
        while(items.some(x=>x.id===id)) id=core().uid();
        p={...p,id,name:uniqueName(p.name,items)};
        if(!p.sync_name_with_blacklist)p.base_name=p.name;
      }
      items.push(p);added++;
    }
    const presets=savePresets(items);
    return {presets,added,skipped,replaced};
  }
  function exportPresets() {
    const stamp=new Date().toISOString().slice(0,10);
    core().download('aico-presets-'+stamp+'.json',JSON.stringify({schema:SCHEMA,version:VERSION,presets:loadPresets()},null,2),'application/json;charset=utf-8');
  }
  function openImportFilePicker(onApplied) {
    const wrap=document.createElement('section');wrap.className='aico-preset-io';
    wrap.innerHTML='<h2>프리셋 가져오기</h2><p>내보낸 프리셋 JSON 파일을 선택하거나 아래 영역에 놓으세요. 프리셋에 포함된 이름·검색어·제외 사유를 먼저 확인하세요.</p><label class="aico-io-dropzone">파일 선택 / 끌어 놓기<input type="file" accept="application/json,.json"></label><div class="aico-import-preview" aria-live="polite"></div><label>중복 처리 방식<select><option value="merge">병합 (이름을 구분하여 추가)</option><option value="skip">중복 건너뛰기</option><option value="overwrite">일치하는 것 덮어쓰기</option></select></label><div class="aico-inline-actions"><button type="button" data-apply disabled>가져오기</button><button type="button" data-cancel>취소</button></div>';
    const input=wrap.querySelector('input'), preview=wrap.querySelector('.aico-import-preview'), apply=wrap.querySelector('[data-apply]'), drop=wrap.querySelector('.aico-io-dropzone');
    let parsed=null;
    async function read(file){
      parsed=null;apply.disabled=true;
      if(!file)return;
      try {
        if(file.size>MAX_IMPORT_BYTES)throw Error('파일이 너무 큽니다.');
        parsed=parseImport(await file.text());
        preview.replaceChildren();
        const title=document.createElement('p');title.textContent=parsed.presets.length+'개 프리셋 확인';preview.append(title);
        const list=document.createElement('ul');parsed.presets.slice(0,10).forEach(p=>{const li=document.createElement('li');li.textContent=p.name+' · 제외 '+p.excluded.length+'건';list.append(li);});preview.append(list);
        apply.disabled=!parsed.presets.length;
      }catch(e){preview.textContent='가져오기 오류: '+e.message;}
    }
    input.addEventListener('change',()=>read(input.files[0]));
    drop.addEventListener('dragover',e=>{e.preventDefault();drop.classList.add('is-over');});
    drop.addEventListener('dragleave',()=>drop.classList.remove('is-over'));
    drop.addEventListener('drop',e=>{e.preventDefault();drop.classList.remove('is-over');read(e.dataTransfer.files[0]);});
    wrap.querySelector('[data-cancel]').addEventListener('click',()=>window.RenderModals.closeModal());
    apply.addEventListener('click',()=>{
      if(!parsed)return;
      try{
        const r=mergePresets(parsed,wrap.querySelector('select').value);
        window.RenderModals.closeModal();
        window.Toast?.show({type:'success',title:'프리셋 가져오기 완료',message:'추가 '+r.added+' · 교체 '+r.replaced+' · 건너뜀 '+r.skipped});
        onApplied?.();
      }catch(e){preview.textContent=e.message;}
    });
    window.RenderModals.openModal(wrap);
  }
  window.PresetIO={KEY,AGENTS,PRIORITIES,CATEGORIES,safeId,normalizeFilters,normalizePreset,loadPresets,savePresets,parseImport,mergePresets,exportPresets,openImportFilePicker};
}());
