import * as db from './db.js';
import * as sound from './sound.js';
import {aiEnabled} from './config.js';

const $ = id => document.getElementById(id);
const mood = [['⛈','힘들어요'],['☂','가라앉아요'],['☁','그저 그래요'],['⛅','편안해요'],['☀','기뻐요']];
const ideas = ['출근길에 하늘을 한 번 올려다보기','좋아하는 노래를 한 곡 끝까지 듣기','물 한 잔을 앉아서 천천히 마시기','점심 후 바깥 공기를 2분만 느껴 보기','평소보다 편한 옷을 골라 두기','좋아하는 컵에 따뜻한 차 따르기','창문가에서 잠깐 햇빛 쬐기','퇴근길에 오늘 괜찮았던 장면 하나 떠올리기','냉장고에 좋아하는 간식 하나 챙겨 두기','엘리베이터를 기다리는 동안 어깨 힘 풀기','불을 조금 낮추고 좋아하는 책 한 쪽 읽기','아침에 커튼을 열고 바깥 소리 들어 보기'];
const records = new Map();
const soundNames = {rain:'빗소리',fire:'모닥불',wave:'파도'};
let route, visit = 0, installedPrompt, noticeTimer, temporaryUrls = [], initialIdea = 0;
let recorder, stream, requesting = false, micGeneration = 0, recordingTimeout, discardRecording = false;
let releaseTimer, journalOriginal = '', journalDate, journalDraft = null, gratitudeDraft = null;
const dateKey = (date = new Date()) => [date.getFullYear(),date.getMonth()+1,date.getDate()].map(n => String(n).padStart(2,'0')).join('-');
const today = () => dateKey();
const newId = () => crypto.randomUUID();
const byType = type => [...records.values()].filter(item => item.type === type);
const allowedRoutes = ['home','journal','gratitude','calendar','release','memories','rest','garden','settings'];

function notice(message) {
  $('notice').textContent = message;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => { $('notice').textContent = ''; }, 4200);
}
async function save(item) {
  await db.put(item);
  records.set(item.id,item);
}
async function remove(id) {
  await db.remove(id);
  records.delete(id);
}
function button(text, handler) {
  const el = document.createElement('button');
  el.textContent = text;
  action(el, handler);
  return el;
}
function action(el, handler) {
  el.addEventListener('click', async () => {
    if (el.dataset.busy) return;
    el.dataset.busy = '1';
    try { await handler(); }
    catch (error) { notice(error.name === 'QuotaExceededError' ? '저장 공간이 부족해요. 백업 후 공간을 정리해 주세요.' : (error.userMessage || '작업을 마치지 못했어요. 다시 시도해 주세요.')); }
    finally { delete el.dataset.busy; }
  });
}
function moods(container, date, refresh) {
  container.replaceChildren(...mood.map(([icon,label], value) => {
    const item = button(label, async () => {
      await save({type:'mood',id:'mood:'+date,date,value});
      if (container.isConnected) refresh();
      notice('마음을 기록했어요.');
    });
    const glyph = document.createElement('b');
    glyph.textContent = icon;
    glyph.setAttribute('aria-hidden','true');
    item.prepend(glyph);
    item.setAttribute('aria-pressed',String(records.get('mood:'+date)?.value === value));
    return item;
  }));
}
function home() {
  $('today').textContent = new Intl.DateTimeFormat('ko-KR',{month:'long',day:'numeric',weekday:'long'}).format(new Date());
  const refresh = () => moods($('moods'),today(),refresh);
  refresh();
  let index = (Number(today().replaceAll('-','')) + initialIdea) % ideas.length;
  const idea = () => { $('idea').textContent = ideas[index]; };
  idea();
  action($('another'), () => { initialIdea++; index = (index+1)%ideas.length; idea(); });
}
function calendar() {
  let selected = today();
  let month = new Date();
  month.setDate(1);
  function redraw(focusDay) {
    const year = month.getFullYear(), number = month.getMonth();
    $('month').textContent = year+'년 '+(number+1)+'월';
    $('selectedDate').textContent = selected;
    $('clearMood').disabled = !records.has('mood:'+selected);
    const cells = [...'일월화수목금토'].map(label => {
      const span = document.createElement('span'); span.className = 'weekday'; span.textContent = label; return span;
    });
    for (let i=0;i<month.getDay();i++) cells.push(document.createElement('span'));
    for (let i=1;i<=new Date(year,number+1,0).getDate();i++) {
      const date = dateKey(new Date(year,number,i));
      const stored = records.get('mood:'+date);
      const day = button(String(i), () => { selected = date; redraw(true); });
      day.dataset.date = date;
      day.setAttribute('aria-label',date+(stored ? ' '+mood[stored.value][1] : ''));
      day.setAttribute('aria-pressed',String(selected === date));
      if (stored) {
        const glyph = document.createElement('span'); glyph.textContent = mood[stored.value][0]; day.append(glyph);
      }
      cells.push(day);
    }
    $('days').replaceChildren(...cells);
    moods($('calendarMoods'),selected,redraw);
    if (focusDay) $('days').querySelector('[data-date="'+selected+'"]')?.focus();
  }
  for (const [id,delta] of [['prev',-1],['next',1]]) action($(id),() => {
    month = new Date(month.getFullYear(),month.getMonth()+delta,1);
    selected = dateKey(month);
    redraw();
  });
  action($('clearMood'),async () => { await remove('mood:'+selected); if (route === 'calendar') redraw(); notice('감정 기록을 지웠어요.'); });
  redraw();
}
function closeMic() {
  micGeneration++;
  clearTimeout(recordingTimeout);
  if (recorder?.state === 'recording') {
    discardRecording = true;
    recorder.stop();
    return;
  }
  stream?.getTracks().forEach(track => track.stop());
  stream = null;
}
function micError(error) {
  const messages = {
    NotAllowedError:'마이크 권한이 꺼져 있어요. 주소창 옆 사이트 설정에서 마이크를 허용한 뒤 다시 눌러 주세요.',
    NotFoundError:'연결된 마이크를 찾을 수 없어요.',
    NotReadableError:'다른 앱이 마이크를 쓰고 있는지 확인해 주세요.'
  };
  return messages[error.name] || '마이크를 사용할 수 없어요. HTTPS 주소를 Chrome 또는 Safari에서 직접 열어 주세요.';
}
async function acquire() {
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) throw new Error('unsupported');
  if (stream?.getAudioTracks().some(track => track.readyState === 'live')) return stream;
  const generation = micGeneration;
  const obtained = await navigator.mediaDevices.getUserMedia({audio:true});
  if (route !== 'journal' || micGeneration !== generation) {
    obtained.getTracks().forEach(track => track.stop());
    return null;
  }
  stream = obtained;
  return stream;
}
function journal() {
  const currentVisit = visit;
  const current = () => visit === currentVisit;
  const dateInput = $('date'), entry = $('entry');
  dateInput.value = journalDraft?.date || journalDate || today();
  dateInput.required = true;
  dateInput.min = '1900-01-01';
  dateInput.max = '9999-12-31';
  function clips() {
    temporaryUrls.forEach(URL.revokeObjectURL); temporaryUrls = [];
    const items = byType('audio').filter(item => item.date === journalDate).sort((a,b)=>b.created-a.created);
    const nodes = items.map(item => {
      const row = document.createElement('div'); row.className = 'clip stack';
      const url = URL.createObjectURL(item.blob); temporaryUrls.push(url);
      const player = document.createElement('audio'); player.controls = true; player.src = url;
      const label = document.createElement('small'); label.textContent = new Date(item.created).toLocaleTimeString('ko-KR',{hour:'2-digit',minute:'2-digit'})+' 녹음';
      const actions = document.createElement('div'); actions.className = 'actions';
      actions.append(button('녹음 삭제', async () => {
        if (!confirm('이 녹음을 지울까요?')) return;
        await remove(item.id); if (current()) clips(); notice('녹음을 지웠어요.');
      }));
      if (aiEnabled) actions.append(button('녹음 AI 요약', () => summarize(item.blob)));
      row.append(label,player,actions);
      return row;
    });
    $('clips').replaceChildren(...nodes);
  }
  function load() {
    journalDate = dateInput.value;
    entry.value = journalOriginal = records.get('text:'+journalDate)?.value ?? '';
    $('summary').hidden = true;
    if (aiEnabled) $('aiResult').textContent = '';
    clips();
  }
  load();
  if (journalDraft?.date === journalDate) entry.value = journalDraft.value;
  entry.addEventListener('input', () => {
    journalDraft = entry.value === journalOriginal ? null : {date:journalDate,value:entry.value};
  });
  dateInput.addEventListener('change', () => {
    if (!dateInput.validity.valid || (journalDraft && !confirm('저장하지 않은 글을 내려놓고 날짜를 바꿀까요?'))) {
      dateInput.value = journalDate;
      return;
    }
    journalDraft = null; load();
  });
  action($('save'), async () => {
    if (!entry.value.trim()) return notice('저장할 글을 한 줄 이상 적어 주세요.');
    const date = journalDate, value = entry.value;
    await save({type:'text',id:'text:'+date,date,value});
    if (current() && date === journalDate) {
      journalOriginal = value;
      if (entry.value === value) journalDraft = null;
    } else if (journalDraft?.date === date && journalDraft.value === value) journalDraft = null;
    notice('일기를 저장했어요.');
  });
  action($('erase'), async () => {
    if (!records.has('text:'+journalDate)) return notice('이 날짜에 저장된 일기가 없어요.');
    if (!confirm('이 날짜의 일기 글을 삭제할까요? 녹음은 따로 관리할 수 있어요.')) return;
    await remove('text:'+journalDate);
    if (current()) { journalDraft = null; load(); }
    notice('일기 글을 삭제했어요.');
  });
  action($('localSummary'), () => {
    const value = entry.value.trim();
    if (!value) return notice('먼저 글을 적어 주세요.');
    const sentences = value.match(/[^.!?。！？\n]+[.!?。！？]*|[^\n]+/g) ?? [value];
    const chosen = sentences.map((line,index) => ({line:line.trim(),index}))
      .filter(item => item.line).sort((a,b) => Math.min(100,b.line.length)-Math.min(100,a.line.length))
      .slice(0,2).sort((a,b)=>a.index-b.index);
    $('summary').textContent = '원문에서 고른 문장\n'+chosen.map(item=>item.line.length>180 ? item.line.slice(0,180)+'…' : item.line).join('\n');
    $('summary').hidden = false;
  });
  const status = $('recordStatus'), record = $('record'), stop = $('stop');
  const permission = button('마이크 권한 요청', async () => {
    if (requesting || recorder) return;
    requesting = true;
    try {
      const allowed = await acquire();
      if (allowed) {
        allowed.getTracks().forEach(track => track.stop());
        stream = null;
        if (current()) status.textContent = '마이크가 준비됐어요.';
      }
    } catch (error) { if (current()) status.textContent = micError(error); }
    finally { requesting = false; }
  });
  record.before(permission);
  action(record, async () => {
    if (requesting || recorder) return;
    requesting = true;
    try {
      const live = await acquire();
      if (!live || !current()) return;
      const selectedDate = journalDate;
      const media = new MediaRecorder(live);
      const chunks = [];
      recorder = media;
      discardRecording = false;
      media.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
      media.onerror = () => { discardRecording = true; if (current()) status.textContent = '녹음 중 문제가 생겼어요.'; };
      media.onstop = async () => {
        clearTimeout(recordingTimeout);
        live.getTracks().forEach(track => track.stop()); stream = null; recorder = null;
        const blob = new Blob(chunks,{type:media.mimeType || chunks[0]?.type || ''});
        const discard = discardRecording;
        if (current()) { record.disabled = false; permission.disabled = false; stop.disabled = true; dateInput.disabled = false; }
        if (discard || !blob.size) { if (current()) status.textContent = '저장된 녹음이 없어요.'; return; }
        try {
          await save({type:'audio',id:'audio:'+newId(),date:selectedDate,blob,created:Date.now()});
          if (current()) { status.textContent = '녹음을 저장했어요.'; clips(); }
        } catch { if (current()) status.textContent = '녹음을 저장하지 못했어요. 기기 저장 공간을 확인해 주세요.'; }
      };
      media.start(500);
      record.disabled = true; permission.disabled = true; stop.disabled = false; dateInput.disabled = true;
      status.textContent = '녹음 중 · 최대 3분';
      recordingTimeout = setTimeout(() => { if (media.state === 'recording') media.stop(); },180000);
    } catch (error) { recorder = null; closeMic(); if (current()) status.textContent = micError(error); }
    finally { requesting = false; }
  });
  action(stop, () => {
    if (recorder?.state === 'recording') { stop.disabled = true; status.textContent = '녹음 저장 중…'; recorder.stop(); }
  });
  let summarizing = false;
  async function summarize(input) {
    if (summarizing) return;
    if (!$('consent').checked) return notice('외부 전송에 먼저 동의해 주세요.');
    const access = $('access').value;
    if (!access) return notice('운영자가 발급한 이용 코드를 입력해 주세요.');
    if (typeof input === 'string' && !input.trim()) return notice('요약할 글을 먼저 적어 주세요.');
    const form = new FormData();
    if (typeof input === 'string') form.set('text',input);
    else form.set('audio',input,'recording');
    const output = $('aiResult');
    output.textContent = '요약 중…';
    summarizing = true;
    try {
      const response = await fetch('./api/summary',{method:'POST',headers:{'X-Access-Code':access},body:form,signal:AbortSignal.timeout(95000)});
      const result = await response.json();
      output.textContent = response.ok ? (result.transcript ? '녹음 내용\n'+result.transcript+'\n\n' : '')+result.summary : result.error;
    } catch { output.textContent = '요약 서버에 연결하지 못했어요. 잠시 후 다시 시도해 주세요.'; }
    finally { summarizing = false; }
  }
  $('ai').hidden = !aiEnabled; $('aiOff').hidden = aiEnabled;
  action($('aiText'), () => summarize(entry.value));
}
function gratitude() {
  const dateInput = $('gratitudeDate'), field = $('gratitudeText');
  const history = $('gratitudeHistory'), saveButton = $('gratitudeSave'), deleteButton = $('gratitudeDelete');
  let date = gratitudeDraft?.date ?? today();
  let busy = false;
  const key = () => 'gratitude:'+date;
  const currentValue = () => records.get(key())?.value ?? '';
  function open(next) {
    if (!validDate(next) || (next !== date && gratitudeDraft && !confirm('저장하지 않은 글을 비우고 날짜를 바꿀까요?'))) {
      dateInput.value = date;
      return;
    }
    if (next !== date) gratitudeDraft = null;
    dateInput.value = date = next;
    field.value = gratitudeDraft?.value ?? currentValue();
    refresh();
  }
  function refresh() {
    deleteButton.disabled = busy || !records.has(key());
    const dates = byType('gratitude').map(item => item.date).sort().reverse().slice(0,7);
    history.replaceChildren(...dates.map(savedDate => {
      const item = button(savedDate, () => {
        if (!busy) { open(savedDate); field.focus(); }
      });
      item.setAttribute('aria-pressed',String(savedDate === date));
      return item;
    }));
    if (!dates.length) history.textContent = '아직 저장한 감사일기가 없어요.';
  }
  async function storeChange(change, message) {
    if (busy) return;
    busy = true;
    dateInput.disabled = field.disabled = saveButton.disabled = deleteButton.disabled = true;
    try {
      await change();
      gratitudeDraft = null;
      field.value = currentValue();
      notice(message);
    } catch (error) {
      notice(error.name === 'QuotaExceededError' ? '저장 공간이 부족해요.' : '작업을 마치지 못했어요. 다시 시도해 주세요.');
    } finally {
      busy = false;
      dateInput.disabled = field.disabled = saveButton.disabled = false;
      if (history.isConnected) refresh();
    }
  }
  dateInput.addEventListener('change', () => open(dateInput.value));
  field.addEventListener('input', () => {
    gratitudeDraft = field.value === currentValue() ? null : {date,value:field.value};
  });
  $('gratitudeForm').addEventListener('submit',event => {
    event.preventDefault();
    const value = field.value.trim();
    if (!value) return notice('고마웠던 일을 한 줄 적어 주세요.');
    if (!validDate(dateInput.value) || dateInput.value !== date) return notice('기록할 날짜를 확인해 주세요.');
    return storeChange(() => save({id:key(),type:'gratitude',date,value}),'감사일기를 저장했어요.');
  });
  action(deleteButton, () => {
    if (!confirm('이날의 감사일기를 지울까요?')) return;
    return storeChange(() => remove(key()),'감사일기를 삭제했어요.');
  });
  open(date);
}
function release() {
  const worry = $('worry'), releaseIt = $('releaseIt'), cancel = $('cancel'), status = $('releaseStatus');
  action(releaseIt, () => {
    if (!worry.value.trim()) return notice('내려놓고 싶은 말을 먼저 적어 주세요.');
    worry.readOnly = true; releaseIt.disabled = true; cancel.hidden = false;
    status.textContent = '이대로 두면 잠시 후 글이 사라져요.';
    cancel.focus();
    worry.classList.add('dissolve');
    releaseTimer = setTimeout(() => {
      worry.value = ''; reset(); status.textContent = '글을 흘려보냈어요. 잠깐 쉬어 가도 좋아요.';
    },3200);
  });
  function reset() {
    clearTimeout(releaseTimer);
    worry.readOnly = false; releaseIt.disabled = false; cancel.hidden = true;
    worry.classList.remove('dissolve'); worry.focus();
  }
  action(cancel, () => { reset(); status.textContent = '글을 다시 볼 수 있어요.'; });
}
function memories() {
  let last;
  const list = $('memoriesList'), field = $('memoryText'), drawn = $('drawn'), draw = $('draw');
  function render() {
    const items = byType('memory').sort((a,b)=>b.created-a.created);
    draw.disabled = !items.length;
    list.replaceChildren(...items.map(item => {
      const row = document.createElement('article'); row.className = 'panel memory';
      const date = document.createElement('small'); date.textContent = new Date(item.created).toLocaleDateString('ko-KR');
      const content = document.createElement('p'); content.textContent = item.value;
      row.append(date,content,button('이 기억 삭제',async () => {
        if (!confirm('이 기억을 지울까요?')) return;
        await remove(item.id);
        if (list.isConnected) { if (last === item.id) { last = null; drawn.hidden = true; } render(); }
      }));
      return row;
    }));
  }
  action($('deposit'), async () => {
    const value = field.value.trim();
    if (!value) return notice('간직할 순간을 한 줄 적어 주세요.');
    await save({id:'memory:'+newId(),type:'memory',value,created:Date.now()});
    if (list.isConnected) { if (field.value.trim() === value) field.value = ''; render(); }
    notice('기억을 넣었어요.');
  });
  action(draw, () => {
    const items = byType('memory'), choices = items.filter(item => item.id !== last);
    const pool = choices.length ? choices : items;
    const chosen = pool[Math.floor(Math.random()*pool.length)];
    if (chosen) { last = chosen.id; drawn.textContent = chosen.value; drawn.hidden = false; }
  });
  render();
}
function rest() {
  const controls = $('sounds'), currentVolume = $('volume'), duration = $('timer');
  const update = () => {
    if (!controls.isConnected) return;
    const playing = sound.playing();
    $('playing').textContent = playing ? soundNames[playing]+' 재생 중'+(duration.value !== '0' ? ' · '+duration.value+'분 타이머' : '') : '재생 대기';
    for (const item of controls.children) item.setAttribute('aria-pressed',String(item.dataset.sound === playing));
  };
  for (const item of controls.children) action(item,async () => {
    if (sound.playing() === item.dataset.sound) { sound.stop(); update(); return; }
    try {
      await sound.play(item.dataset.sound,Number(currentVolume.value));
      if (controls.isConnected) { sound.timer(Number(duration.value),update); update(); }
    } catch { sound.stop(); update(); notice('이 브라우저에서 소리를 재생하지 못했어요.'); }
  });
  action($('silence'), () => { sound.stop(); update(); });
  currentVolume.addEventListener('input', () => sound.volume(Number(currentVolume.value)));
  duration.addEventListener('change', () => { sound.timer(Number(duration.value),update); update(); });
  update();
}
function garden() {
  const grid = $('gardenGrid');
  let busy = false;
  async function update(next) {
    if (busy) return;
    busy = true;
    try { await save({id:'garden',type:'garden',value:next}); if (grid.isConnected) paint(); }
    finally { busy = false; }
  }
  function paint() {
    const stars = records.get('garden')?.value ?? [];
    for (const item of grid.children) {
      const planted = stars.includes(Number(item.dataset.position));
      item.textContent = planted ? '✦' : '·';
      item.setAttribute('aria-pressed',String(planted));
    }
  }
  for(let position=0;position<36;position++) {
    const item = button('', () => {
      const stars = records.get('garden')?.value ?? [];
      return update(stars.includes(position) ? stars.filter(x=>x!==position) : [...stars,position]);
    });
    item.dataset.position = position;
    item.setAttribute('aria-label',(Math.floor(position/6)+1)+'행 '+(position%6+1)+'열 별자리');
    grid.append(item);
  }
  action($('resetGarden'), () => {
    if (records.get('garden')?.value.length && confirm('심어 둔 별을 모두 지울까요?')) return update([]);
  });
  paint();
}
function readBlob(blob) {
  return new Promise((resolve,reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result.split(',')[1]);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}
function validDate(date) {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const parsed = new Date(date+'T12:00:00');
  return !Number.isNaN(parsed.getTime()) && dateKey(parsed) === date;
}
function validated(data) {
  if (data?.version !== 1 || !Array.isArray(data.records) || data.records.length > 10000) throw new Error('invalid');
  const ids = new Set();
  return data.records.map(item => {
    if (!item || typeof item.id !== 'string' || ids.has(item.id)) throw new Error('invalid');
    ids.add(item.id);
    const {type,id,date,value,created} = item;
    const goodCreated = Number.isFinite(created) && created >= 0 && created <= 8640000000000000;
    if (type==='mood' && validDate(date) && id==='mood:'+date && Number.isInteger(value) && value>=0 && value<5) return {type,id,date,value};
    if (type==='gratitude' && validDate(date) && id==='gratitude:'+date && typeof value==='string' && value.trim() && value.length<=1000) return {type,id,date,value};
    if (type==='text' && validDate(date) && id==='text:'+date && typeof value==='string' && value.length<=8000) return {type,id,date,value};
    if (type==='memory' && /^memory:[a-f\d-]{36}$/i.test(id) && goodCreated && typeof value==='string' && value.length<=1000) return {type,id,value,created};
    if (type==='garden' && id==='garden' && Array.isArray(value) && value.length<=36 && value.every(n=>Number.isInteger(n)&&n>=0&&n<36)) return {type,id,value:[...new Set(value)]};
    if (type==='audio' && /^audio:[a-f\d-]{36}$/i.test(id) && validDate(date) && goodCreated &&
        typeof item.mime==='string' && /^(audio\/(webm|ogg|mp4|wav|mpeg|x-m4a)|video\/(mp4|webm))(;[^\r\n]{1,80})?$/i.test(item.mime) &&
        typeof item.content==='string' && item.content.length<=16000000) {
      const bytes = Uint8Array.from(atob(item.content), c=>c.charCodeAt(0));
      if (bytes.length) return {type,id,date,created,blob:new Blob([bytes],{type:item.mime})};
    }
    throw new Error('invalid');
  });
}
function settings() {
  action($('export'), async () => {
    const list = await db.all();
    const serialized = await Promise.all(list.map(async ({blob,...item}) => blob ? {...item,content:await readBlob(blob),mime:blob.type} : item));
    const json = new Blob([JSON.stringify({version:1,records:serialized})],{type:'application/json'});
    if (json.size > 100*1024*1024) return notice('백업이 100MB를 넘어요. 필요 없는 녹음을 먼저 정리해 주세요.');
    const url = URL.createObjectURL(json);
    const link = document.createElement('a'); link.href = url; link.download = 'haru-end-'+today()+'.json'; link.click();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  });
  const importInput = $('import'), wipe = $('wipe');
  importInput.addEventListener('change', async () => {
    const file = importInput.files[0];
    if (!file) return;
    importInput.disabled = wipe.disabled = true;
    try {
      if (file.size > 100*1024*1024) throw new Error('large');
      const imported = validated(JSON.parse(await file.text()));
      if (!confirm('현재 이 브라우저의 기록을 백업에 담긴 기록으로 바꿀까요?')) return;
      await db.replace(imported);
      records.clear(); imported.forEach(item => records.set(item.id,item));
      journalDraft = gratitudeDraft = null;
      notice('백업을 복원했어요.');
      if (route !== 'settings') render();
    } catch { notice('복원에 실패했어요. 이 앱에서 받은 100MB 이하 백업인지 확인해 주세요.'); }
    finally { importInput.disabled = wipe.disabled = false; importInput.value = ''; }
  });
  action(wipe, async () => {
    if (!confirm('감정, 일기, 녹음, 기억과 정원을 모두 삭제할까요? 내려받은 백업 파일은 남아요.')) return;
    importInput.disabled = wipe.disabled = true;
    try { await db.replace([]); records.clear(); journalDraft = gratitudeDraft = null; notice('이 기기의 기록을 모두 지웠어요.'); if (route !== 'settings') render(); }
    finally { importInput.disabled = wipe.disabled = false; }
  });
  $('install').hidden = !installedPrompt;
  action($('install'),async () => { if (installedPrompt) { await installedPrompt.prompt(); installedPrompt = null; if ($('install')) $('install').hidden = true; } });
}
window.addEventListener('beforeinstallprompt',event => {
  event.preventDefault(); installedPrompt = event; if ($('install')) $('install').hidden = false;
});
window.addEventListener('appinstalled',() => { installedPrompt = null; if ($('install')) $('install').hidden = true; });
const pages = {home,journal,gratitude,calendar,release,memories,rest,garden,settings};
function render(focus = false) {
  const requested = location.hash.slice(1);
  if (route === 'journal') {
    if (recorder?.state === 'recording' && !confirm('지금 이동하면 진행 중인 녹음이 사라져요. 이동할까요?')) {
      history.replaceState(null,'','#journal');
      return;
    }
    closeMic();
  }
  if (route === 'rest') sound.stop();
  clearTimeout(releaseTimer);
  temporaryUrls.forEach(URL.revokeObjectURL); temporaryUrls = [];
  route = allowedRoutes.includes(requested) ? requested : 'home';
  visit++;
  const content = $('main');
  content.replaceChildren($(route).content.cloneNode(true));
  for (const link of document.querySelectorAll('nav a')) {
    if (link.hash === '#'+route || (route === 'gratitude' && link.hash === '#journal')) link.setAttribute('aria-current','page');
    else link.removeAttribute('aria-current');
  }
  document.title = route === 'home' ? '하루의 끝' : content.querySelector('h1').textContent+' · 하루의 끝';
  pages[route]();
  if (focus) {
    scrollTo(0,0);
    const heading = content.querySelector('h1'); heading.tabIndex = -1; heading.focus({preventScroll:true});
  }
}
window.addEventListener('pagehide', () => { closeMic(); sound.stop(); });
window.addEventListener('beforeunload',event => {
  if (journalDraft || gratitudeDraft || recorder?.state === 'recording') { event.preventDefault(); event.returnValue = ''; }
});
try { (await db.all()).forEach(item => records.set(item.id,item)); }
catch { notice('이 브라우저에서는 기록을 저장할 수 없어요. 브라우저 설정을 확인해 주세요.'); }
render();
window.addEventListener('hashchange',() => render(true));
navigator.serviceWorker?.register('./sw.js').catch(()=>{});
