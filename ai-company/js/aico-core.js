/* AICO orchestration: isolated local state, guarded writes, read-only office adapter. */
(function(){
  'use strict';
  const LOGICAL=new Set([
    'aico_kanban_overrides','aico_custom_tasks','aico_task_edits','aico_task_deletes',
    'aico_kanban_filters','aico_filter_presets','aico_default_preset_id',
    'aico_sound_enabled','aico_sound_volume','aico_share_history','aico_blacklist_presets',
    'aico_blacklist_history','aico_stats_snapshots','aico_category_colors','aico_color_themes',
    'aico_active_theme','aico_gist_config','aico_backup_notifications'
  ]);
  // Shared origin hosts multiple apps. Budget conservatively across every key; never delete unrelated keys.
  const PREFIX='aico_orch_'; const LIMIT=5*1024*1024; let mode='demo', current=null, opened=false, generation=0;
  let sourceState='demo'; let initializedMode=null;
  function key(k){if(!LOGICAL.has(k)) throw new Error('지원하지 않는 저장 키');return PREFIX+mode+'__'+k;}
  function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
  function emit(name,detail){document.dispatchEvent(new CustomEvent(name,{detail}));}
  function get(k,fallback){try{const v=localStorage.getItem(key(k));return v===null?fallback:JSON.parse(v);}catch(_){return fallback;}}
  function usage(){let n=0;try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k!==null)n+=(k.length+(localStorage.getItem(k)||'').length)*2;}return n;}catch(_){return null;}}
  function notify(msg){const obj=typeof msg==='string'?{type:'warning',title:'안내',message:msg}:msg;if(window.Toast&&typeof Toast.show==='function'){Toast.show(obj);}else{const b=document.getElementById('orch-storage-note');if(b)b.textContent=obj?.message||obj?.title||'';}}
  function set(k,v){let p;try{p=key(k);const str=JSON.stringify(v);if(str===undefined)throw Error('저장할 값이 없습니다');const old=localStorage.getItem(p);const used=usage();if(used===null||used+(p.length+str.length)*2-(old===null?0:(p.length+old.length)*2)>LIMIT-65536)throw Error('저장 한도에 가까워요. 내보낸 뒤 정리해 주세요.');localStorage.setItem(p,str);return true;}catch(e){notify({type:'warning',title:'저장 실패',message:e.message?.includes('한도')?e.message:'브라우저 저장 공간 또는 자료 형식을 확인해 주세요.',sound:false});return false;}}
  function remove(k){try{localStorage.removeItem(key(k));return true;}catch(_){return false;}}
  function keys(){return Array.from(LOGICAL).filter(k=>{try{return localStorage.getItem(key(k))!==null;}catch(_){return false;}});}
  function uid(){return globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10);}
  function download(name,content,mime='application/json;charset=utf-8'){const blob=content instanceof Blob?content:new Blob([content],{type:mime});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=String(name).replace(/[\x00-\x1f\\/:*?"<>|]/g,'_').slice(0,180);document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
  const emptyMetric=()=>({updated_at:null,agents:{}});
  const aliases={claude:'claude_code',dot:'dot_chatgpt',bird:'gpt',antigravity:'gemini'};
  const allowed=['muse','jarvis','pickle','claude_code','gemini','gpt','hark','grok','dot_chatgpt','duet'];
  const statusMap={planned:'todo',todo:'todo',in_progress:'in_progress',in_review:'in_progress',waiting_human:'blocked',blocked:'blocked',done:'done'};
  function cleanText(v,max=300){return String(v??'').slice(0,max);}
  function normalizedTask(t){if(!t||typeof t!=='object'||!t.id)return null;const x=String(t.assignee||''); const assignee=aliases[x]||x;const p=String(t.priority||'');const due=String(t.due||t.dueAt||'');return {id:cleanText(t.id,100),title:cleanText(t.title,300),assignee:allowed.includes(assignee)?assignee:'',status:statusMap[t.status]||'todo',original_status:cleanText(t.status,32),priority:/high|urgent/.test(p)?'high':p==='low'?'low':'mid',due:/^\d{4}-\d{2}-\d{2}/.test(due)?due.slice(0,10):'',depends_on:(Array.isArray(t.depends_on)?t.depends_on:Array.isArray(t.dependsOn)?t.dependsOn:[]).map(v=>cleanText(v,100)).slice(0,100)};}
  function number(v,max=1e14){return typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=max?v:null;}
  function date(v){return typeof v==='string'&&Number.isFinite(Date.parse(v))?v.slice(0,35):null;}
  function metric(doc,quality=false){const result=emptyMetric();if(quality)result.governance={};if(!doc||doc.isDemo===true||!doc.agents||typeof doc.agents!=='object')return result;result.updated_at=date(doc.updated_at);if(!quality)result.currency='USD';for(const id of allowed){const raw=doc.agents[id]||Object.keys(aliases).filter(k=>aliases[k]===id).map(k=>doc.agents[k]).find(Boolean);if(!raw||typeof raw!=='object')continue;const fields=quality?['tasks_total','tasks_done','rework_count','escalations','incidents','avg_quality_30d']:['tokens_in','tokens_out','sessions','runs','decisions','cost_usd'];const out={};for(const f of fields){const n=number(raw[f],f==='avg_quality_30d'?1:1e14);if(n!==null)out[f]=n;}
      if(quality&&Array.isArray(raw.quality_series_30d))out.quality_series_30d=raw.quality_series_30d.slice(-31).map(x=>({date:date(x?.date),score:number(x?.score,1)})).filter(x=>x.date&&x.score!==null);
      if(!quality&&Array.isArray(raw.series_7d)&&raw.series_7d.length===7&&raw.series_7d.every(x=>number(x)!==null))out.series_7d=raw.series_7d.slice();
      if(Object.keys(out).length)result.agents[id]=out;
    }if(quality){const g=doc.governance||{};if(Array.isArray(g.stale_policies))result.governance.stale_policies=g.stale_policies.slice(0,100).map(x=>({name:cleanText(x?.name),last_reviewed:date(x?.last_reviewed)}));if(Array.isArray(g.pending_escalations))result.governance.pending_escalations=g.pending_escalations.slice(0,100).map(x=>({task_id:cleanText(x?.task_id,100),agent:allowed.includes(aliases[x?.agent]||x?.agent)?aliases[x?.agent]||x?.agent:'',reason:cleanText(x?.reason)}));}return result;}
  function blank(){return {isDemo:false,telemetry:{...emptyMetric(),currency:'USD'},quality:{...emptyMetric(),governance:{}},tasks:[],agents_meta:Object.fromEntries(Object.entries(window.DEMO_DATA?.agents_meta||{}).map(([id,m])=>[id,{name:m.name,role:m.role,color:m.color,can_delegate:[]}])),tasksAvailable:false};}
  function getData(){return current||(mode==='demo'?window.DEMO_DATA:blank());}
  function tasks(){return window.RenderTaskForm?.getAllTasks?.()||getData()?.tasks||[];}
  function renderInfo(){const el=document.getElementById('orch-source');if(!el)return;const d=getData();el.dataset.mode=sourceState;el.textContent=sourceState==='demo'?'데모 · 예시 데이터입니다. 실제 AI 작업·비용이 아닙니다.':sourceState==='loading'?'비공개 저장소의 업무 및 제공된 계측 자료를 읽는 중…':sourceState==='disconnected'?'연결이 해제됐어요. 실데이터는 화면에서 제거했습니다.':d.tasksAvailable?'연결 · 실제 업무 읽기 전용. 칸반의 수정은 이 기기의 별도 보기이며 기존 업무 보드에 쓰지 않습니다.':'연결 · 업무 원본을 읽지 못했습니다. 실제 지표 없음 / 재시도 가능.';
    const m=document.getElementById('orch-measure-note');if(m){const ts=d.telemetry?.updated_at,qs=d.quality?.updated_at;m.textContent=d.isDemo?'예시 환율 1 USD = 1,385원 · 실제 사용료가 아닙니다.':'비용/품질: 제공된 계측 JSON만 표시합니다. '+(ts?'비용 기준 '+ts:'비용 미집계')+' · '+(qs?'품질 기준 '+qs:'품질 미집계')+' · 원화 환산은 1 USD = 1,385원 고정 참고값.';}
    const b=document.getElementById('orch-refresh');if(b)b.disabled=sourceState==='loading';
  }
  function dataChanged(){renderInfo();emit('aico:data-changed',{mode});}
  function resetConnection(){generation++;mode='demo';sourceState='disconnected';current=window.DEMO_DATA||null;window.RenderModals?.closeModal?.();document.getElementById('aico-toasts')?.replaceChildren();if(opened)dataChanged();}
  async function refresh(force=false){
    const access=window.AicoOfficeRead;if(!access?.isConnected?.()){mode='demo';current=window.DEMO_DATA;sourceState='demo';dataChanged();return;}
    if(mode==='connected'&&!force&&current&&sourceState==='connected')return;
    const n=++generation;mode='connected';current=blank();sourceState='loading';dataChanged();
    let read;try{read=await access.read();}catch(_){read={};}
    if(n!==generation||!access.isConnected())return;
    const real=blank();if(Array.isArray(read?.tasks)){real.tasksAvailable=true;real.tasks=read.tasks.map(normalizedTask).filter(Boolean).filter((t,i,a)=>a.findIndex(x=>x.id===t.id)===i);}
    real.telemetry=metric(read?.telemetry);real.telemetry.currency='USD';
    real.quality=metric(read?.quality,true);current=real;sourceState='connected';dataChanged();
  }
  async function enter(){opened=true;await refresh(false);if(initializedMode!==mode){initializedMode=mode;window.InitKanban?.init?.();}document.getElementById('orch-storage-note').textContent='';}
  function leave(){opened=false;}
  window.AicoCore={esc,get,set,remove,keys,usage,emit,uid,download,notify,confirm:msg=>window.confirm(String(msg)),getData,tasks,enter,leave,refresh,resetConnection,normalizedTask,metric,get namespace(){return mode;},get opened(){return opened;},limit:LIMIT};
})();
