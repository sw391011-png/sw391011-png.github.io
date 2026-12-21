import * as db from './db.js';
import * as sound from './sound.js';
import * as insight from './insight.js';
import { questions } from './questions.js';
import { aiEnabled } from './config.js';

const $ = id => document.getElementById(id);
const mood = insight.MOODS.map(item => [item.icon, item.label]);
const activityTags = insight.ACTIVITY_TAGS;
const ideas = ['출근길에 하늘을 한 번 올려다보기','좋아하는 노래를 한 곡 끝까지 듣기','물 한 잔을 앉아서 천천히 마시기','점심 후 바깥 공기를 2분만 느껴 보기','평소보다 편한 옷을 골라 두기','좋아하는 컵에 따뜻한 차 따르기','창문가에서 잠깐 햇빛 쬐기','퇴근길에 오늘 괜찮았던 장면 하나 떠올리기','냉장고에 좋아하는 간식 하나 챙겨 두기','엘리베이터를 기다리는 동안 어깨 힘 풀기','불을 조금 낮추고 좋아하는 책 한 쪽 읽기','아침에 커튼을 열고 바깥 소리 들어 보기'];
const soundList = [
  { type: 'rain', icon: '🌧', name: '빗소리', level: 45 },
  { type: 'fire', icon: '🔥', name: '모닥불', level: 30 },
  { type: 'wave', icon: '🌊', name: '파도', level: 40 },
  { type: 'night', icon: '🦗', name: '밤 풀벌레', level: 25 },
  { type: 'noise', icon: '🌫', name: '백색소음', level: 30 }
];
const soundNames = Object.fromEntries(soundList.map(item => [item.type, item.name]));
const records = new Map();
let route, visit = 0, installedPrompt, noticeTimer, temporaryUrls = [], initialIdea = 0;
let recorder, stream, requesting = false, micGeneration = 0, recordingTimeout, discardRecording = false;
let releaseTimer, journalOriginal = '', journalDate, journalDraft = null, gratitudeDraft = null;
let questionOffset = 0;
let breathCleanup = () => {};

const dateKey = insight.dateKey;
const today = () => dateKey();
const newId = () => crypto.randomUUID();
const byType = type => [...records.values()].filter(item => item.type === type);
const allowedRoutes = ['home','journal','gratitude','calendar','release','memories','rest','breath','report','capsule','garden','settings'];

function notice(message) {
  $('notice').textContent = message;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => { $('notice').textContent = ''; }, 4600);
}
async function save(item) {
  await db.put(item);
  records.set(item.id, item);
}
async function remove(id) {
  await db.remove(id);
  records.delete(id);
}
function button(text, handler) {
  const el = document.createElement('button');
  el.type = 'button';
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
  container.replaceChildren(...mood.map(([icon, label], value) => {
    const item = button(label, async () => {
      await save({type:'mood', id:'mood:'+date, date, value});
      if (container.isConnected) refresh();
      notice('마음을 기록했어요.');
    });
    const glyph = document.createElement('b');
    glyph.textContent = icon;
    glyph.setAttribute('aria-hidden','true');
    item.prepend(glyph);
    item.setAttribute('aria-pressed', String(records.get('mood:'+date)?.value === value));
    return item;
  }));
}

function activityTagButtons(container, date, refresh) {
  if (!container) return;
  const stored = records.get('tag:' + date)?.value || [];
  container.replaceChildren(...activityTags.map(({ key, icon }) => {
    const item = button('', async () => {
      const now = new Set(records.get('tag:' + date)?.value || []);
      if (now.has(key)) now.delete(key); else now.add(key);
      const picked = activityTags.map(t => t.key).filter(k => now.has(k));
      if (picked.length) await save({ type: 'tag', id: 'tag:' + date, date, value: picked });
      else await remove('tag:' + date);
      if (container.isConnected) refresh();
      notice(picked.length ? '오늘 한 일을 기록했어요.' : '활동 기록을 지웠어요.');
    });
    const glyph = document.createElement('b');
    glyph.textContent = icon;
    glyph.setAttribute('aria-hidden', 'true');
    const label = document.createElement('span');
    label.textContent = key;
    item.replaceChildren(glyph, label);
    item.setAttribute('aria-pressed', String(stored.includes(key)));
    return item;
  }));
}

// --- 오늘의 질문 -------------------------------------------------------
const questionFor = key => questions[(Number(key.replaceAll('-','')) + questionOffset) % questions.length];
function questionCard(textId, anotherId, onPick) {
  const render = () => { $(textId).textContent = questionFor(today()); };
  render();
  if (anotherId) action($(anotherId), () => {
    questionOffset++;
    render();
    const other = textId === 'homeQuestion' ? $('journalQuestion') : $('homeQuestion');
    if (other) other.textContent = questionFor(today());
  });
  return { text: () => questionFor(today()), onPick };
}

// --- 홈 --------------------------------------------------------------
function donutChart(counts, { size = 200, stroke = 20, center = null } = {}) {
  const NS = 'http://www.w3.org/2000/svg';
  const make = (tag, attrs, text) => {
    const node = document.createElementNS(NS, tag);
    for (const [key, value] of Object.entries(attrs || {})) node.setAttribute(key, value);
    if (text != null) node.textContent = text;
    return node;
  };
  const svg = make('svg', { viewBox: `0 0 ${size} ${size}`, role: 'img', 'aria-label': '감정 분포' });
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const total = counts.reduce((a, b) => a + b, 0);
  svg.append(make('circle', { cx: size/2, cy: size/2, r: radius, fill: 'none', stroke: '#302b4a', 'stroke-width': stroke }));
  if (total) {
    let offset = 0;
    counts.forEach((n, i) => {
      if (!n) return;
      const length = n / total * circumference;
      const draw = Math.min(circumference, length + 0.6);
      svg.append(make('circle', {
        cx: size/2, cy: size/2, r: radius, fill: 'none', stroke: insight.MOODS[i].color,
        'stroke-width': stroke, 'stroke-dasharray': `${draw} ${circumference - draw}`,
        'stroke-dashoffset': -offset, transform: `rotate(-90 ${size/2} ${size/2})`
      }));
      offset += length;
    });
  }
  if (center != null) {
    svg.append(make('text', { x: size/2, y: size/2 + size*0.06, 'text-anchor': 'middle', fill: '#f4eef8', 'font-size': String(Math.round(size*0.18)), 'font-weight': '700' }, String(center)));
  }
  return svg;
}
const sealedLetters = () => byType('capsule').filter(item => insight.unlockState(item) === 'sealed')
  .sort((a, b) => a.unlockAt.localeCompare(b.unlockAt));

function home() {
  $('today').textContent = new Intl.DateTimeFormat('ko-KR',{month:'long',day:'numeric',weekday:'long'}).format(new Date());
  const refreshAll = () => { moods($('moods'), today(), refreshAll); activityTagButtons($('tags'), today(), refreshAll); monthCard(); };
  refreshAll();
  questionCard('homeQuestion', 'homeAnother');
  let index = (Number(today().replaceAll('-','')) + initialIdea) % ideas.length;
  const idea = () => { $('idea').textContent = ideas[index]; };
  idea();
  action($('another'), () => { initialIdea++; index = (index+1)%ideas.length; idea(); });
  capsuleTeaser();
}
function monthCard() {
  const now = new Date();
  const stats = insight.monthStats(records.values(), now.getFullYear(), now.getMonth());
  $('homeMonthLabel').textContent = insight.monthLabel(now.getFullYear(), now.getMonth()) + '의 마음';
  $('homeMonthLine').textContent = stats.recordDays
    ? (stats.top !== null ? '가장 자주 머문 마음 · ' + insight.MOODS[stats.top].icon + ' ' + insight.MOODS[stats.top].label : '기록을 모으고 있어요')
    : '한 줄이면 충분해요';
  const donut = $('homeDonut');
  if (donut) donut.replaceChildren(donutChart(stats.counts, { size: 112, stroke: 13, center: stats.recordDays }));
  $('homeDays').textContent = String(stats.recordDays);
  $('homeStreak').textContent = String(insight.streakOf(records.values()));
  $('homeSealed').textContent = String(sealedLetters().length);
}
function capsuleTeaser() {
  const sealed = sealedLetters();
  const target = $('homeCapsule');
  if (!target) return;
  if (!sealed.length) {
    target.textContent = '아직 봉인한 편지가 없어요';
    return;
  }
  const next = sealed[0];
  const left = insight.dday(next.unlockAt);
  target.textContent = sealed.length + '통이 봉인되어 있어요 · 가장 가까운 개봉 D-' + Math.max(0, left);
}

// --- 일기 -------------------------------------------------------------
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
  questionCard('journalQuestion', 'journalAnother');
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
  action($('useQuestion'), () => {
    const question = questionFor(today());
    const base = entry.value.trimEnd();
    entry.value = base ? base + '\n\n' + question + '\n' : question + '\n\n';
    journalDraft = entry.value === journalOriginal ? null : {date:journalDate, value:entry.value};
    entry.focus();
    entry.setSelectionRange(entry.value.length, entry.value.length);
    notice('질문을 일기로 가져왔어요.');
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

// --- 감사일기 ----------------------------------------------------------
function gratitude() {
  const dateInput = $('gratitudeDate'), field = $('gratitudeText');
  const history = $('gratitudeHistory'), saveButton = $('gratitudeSave'), deleteButton = $('gratitudeDelete');
  let date = gratitudeDraft?.date ?? today();
  let busy = false;
  const key = () => 'gratitude:'+date;
  const currentValue = () => records.get(key())?.value ?? '';
  function open(next) {
    if (!insight.validDate(next) || (next !== date && gratitudeDraft && !confirm('저장하지 않은 글을 비우고 날짜를 바꿀까요?'))) {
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
    if (!insight.validDate(dateInput.value) || dateInput.value !== date) return notice('기록할 날짜를 확인해 주세요.');
    return storeChange(() => save({id:key(),type:'gratitude',date,value}),'감사일기를 저장했어요.');
  });
  action(deleteButton, () => {
    if (!confirm('이날의 감사일기를 지울까요?')) return;
    return storeChange(() => remove(key()),'감사일기를 삭제했어요.');
  });
  open(date);
}

// --- 감정 달력 ---------------------------------------------------------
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

// --- 마음 쓰레기통 -----------------------------------------------------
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

// --- 행복 저금통 -------------------------------------------------------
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

// --- 사운드 믹서 -------------------------------------------------------
const MIX_KEY = 'haru-end-mix';
const mixer = loadMix();
function loadMix() {
  const base = { levels: Object.fromEntries(soundList.map(item => [item.type, item.level])), master: 70, timer: 0 };
  try {
    const saved = JSON.parse(localStorage.getItem(MIX_KEY) || 'null');
    if (saved && typeof saved === 'object') {
      const levels = { ...base.levels };
      for (const item of soundList) {
        const value = Number(saved.levels?.[item.type]);
        if (Number.isFinite(value)) levels[item.type] = Math.max(0, Math.min(100, value));
      }
      return { levels, master: Number.isFinite(Number(saved.master)) ? Math.max(0, Math.min(100, Number(saved.master))) : 70, timer: [0,15,30,60].includes(Number(saved.timer)) ? Number(saved.timer) : 0 };
    }
  } catch {}
  return base;
}
function saveMix() {
  try { localStorage.setItem(MIX_KEY, JSON.stringify(mixer)); } catch {}
}
let mixTicker = null;
function updateAudioBar() {
  const bar = $('audioBar');
  const names = sound.active().map(type => soundNames[type]);
  if (!bar) return;
  const show = names.length > 0 && route !== 'rest';
  bar.hidden = !show;
  document.body.classList.toggle('audio-on', show);
  if (!show) return;
  const left = sound.timerRunning() ? ' · ' + sound.clock(sound.timerLeft()) : '';
  $('audioBarLink').textContent = names.join(' · ') + left;
}
function timerText(ms) {
  const label = $('timerLeft');
  if (label) label.textContent = ms > 0 ? sound.clock(ms) + ' 남음' : '꺼짐';
  const bar = $('audioBarLink');
  if (bar && sound.active().length) bar.textContent = sound.active().map(t => soundNames[t]).join(' · ') + (ms > 0 ? ' · ' + sound.clock(ms) : '');
}
function armTimer() {
  if (!mixer.timer) return;
  if (!sound.active().length) return;
  if (sound.timerRunning()) return;
  sound.startTimer(mixer.timer, {
    onTick: timerText,
    onEnd: () => { mixer.timer = 0; saveMix(); updateMixerUI(); notice('수면 타이머가 끝나 소리를 껐어요.'); }
  });
  if (!mixTicker) mixTicker = setInterval(() => { if (!sound.timerRunning()) { clearInterval(mixTicker); mixTicker = null; timerText(0); } }, 1000);
}
function updateMixerUI() {
  const grid = $('mixGrid');
  const names = sound.active();
  if (grid) {
    for (const card of grid.children) {
      const type = card.dataset.type;
      const on = sound.isOn(type);
      card.classList.toggle('on', on);
      const toggle = card.querySelector('.mix-toggle');
      toggle?.setAttribute('aria-pressed', String(on));
      const slider = card.querySelector('input[type=range]');
      if (slider) { slider.disabled = !on; slider.value = String(mixer.levels[type]); }
      const out = card.querySelector('output');
      if (out) out.textContent = mixer.levels[type] + '%';
    }
    $('mixStatus').textContent = names.length ? names.map(t => soundNames[t]).join(' · ') + ' 재생 중' : '대기 중';
    $('mixStatus').classList.toggle('on', names.length > 0);
    for (const item of $('sleepTimer').children) item.setAttribute('aria-pressed', String(Number(item.dataset.min) === mixer.timer));
    if (!sound.timerRunning()) $('timerLeft').textContent = mixer.timer ? '아직 재생 전' : '꺼짐';
  }
  updateAudioBar();
}
function rest() {
  const grid = $('mixGrid');
  grid.replaceChildren(...soundList.map(item => {
    const card = document.createElement('div');
    card.className = 'mix-card';
    card.dataset.type = item.type;
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'mix-toggle';
    toggle.setAttribute('aria-pressed','false');
    toggle.innerHTML = '<i aria-hidden="true">' + item.icon + '</i><span>' + item.name + '</span>';
    const level = document.createElement('label');
    level.className = 'mix-level';
    const slider = document.createElement('input');
    slider.type = 'range'; slider.min = '0'; slider.max = '100'; slider.step = '5';
    slider.value = String(mixer.levels[item.type]);
    slider.setAttribute('aria-label', item.name + ' 음량');
    slider.disabled = true;
    const out = document.createElement('output');
    out.textContent = mixer.levels[item.type] + '%';
    level.append(slider, out);
    card.append(toggle, level);
    action(toggle, async () => {
      try {
        await sound.toggle(item.type, mixer.levels[item.type]);
        sound.setMaster(mixer.master);
        armTimer();
        updateMixerUI();
        if (!sound.active().length) { sound.stopTimer(); timerText(0); }
      } catch {
        sound.off(item.type);
        notice('이 브라우저에서 소리를 재생하지 못했어요.');
      }
    });
    slider.addEventListener('input', () => {
      mixer.levels[item.type] = Number(slider.value);
      out.textContent = slider.value + '%';
      sound.setLevel(item.type, Number(slider.value));
      saveMix();
    });
    return card;
  }));
  const master = $('mixMaster');
  master.value = String(mixer.master);
  $('masterOut').textContent = mixer.master + '%';
  master.addEventListener('input', () => {
    mixer.master = Number(master.value);
    $('masterOut').textContent = master.value + '%';
    sound.setMaster(mixer.master);
    saveMix();
  });
  for (const item of $('sleepTimer').children) action(item, () => {
    mixer.timer = Number(item.dataset.min);
    sound.stopTimer();
    timerText(0);
    armTimer();
    saveMix();
    updateMixerUI();
    if (mixer.timer) notice(mixer.timer + '분 뒤에 소리가 서서히 꺼져요.');
  });
  action($('mixStop'), () => {
    sound.stopAll();
    mixer.timer = 0;
    saveMix();
    timerText(0);
    updateMixerUI();
    notice('모든 소리를 껐어요.');
  });
  sound.setMaster(mixer.master);
  updateMixerUI();
  if (sound.timerRunning()) timerText(sound.timerLeft());
}

// --- 1분 호흡 ---------------------------------------------------------
const BREATH = {
  '478': { name: '4-7-8 호흡', cycles: 3, total: 57, phases: [['들이마셔요', 'in', 4], ['잠시 멈춰요', 'hold', 7], ['천천히 내쉬어요', 'out', 8]] },
  box: { name: '4-4-4-4 박스 호흡', cycles: 4, total: 64, phases: [['들이마셔요', 'in', 4], ['멈춰요', 'hold', 4], ['내쉬어요', 'out', 4], ['멈춰요', 'hold', 4]] }
};
let breathMode = '478';
try { const saved = localStorage.getItem('haru-end-breath'); if (saved && BREATH[saved]) breathMode = saved; } catch {}

function breath() {
  const modeButtons = [...$('breathModes').children];
  const circle = $('circle');
  const label = $('phaseLabel'), count = $('phaseCount');
  const total = $('breathTotal'), cycles = $('breathCycles'), guide = $('breathGuide');
  const timers = [];
  let running = false, startedAt = 0;

  const reset = () => {
    timers.forEach(clearTimeout);
    timers.length = 0;
    circle.style.transitionDuration = '0s';
    circle.style.transform = 'scale(.62)';
    circle.dataset.phase = 'idle';
    label.textContent = '준비';
    count.textContent = '—';
    total.textContent = '약 1분';
    cycles.textContent = BREATH[breathMode].cycles + ' 바퀴';
    guide.textContent = BREATH[breathMode].name + ' · ' + BREATH[breathMode].phases.map(p => p[2] + '초').join(' · ');
    $('breathStart').textContent = '호흡 시작';
  };
  const paintModes = () => {
    for (const item of modeButtons) item.setAttribute('aria-pressed', String(item.dataset.mode === breathMode));
    reset();
  };

  const finish = () => {
    running = false;
    circle.style.transitionDuration = '.8s';
    circle.style.transform = 'scale(.62)';
    circle.dataset.phase = 'idle';
    label.textContent = '잘했어요';
    count.textContent = '☾';
    total.textContent = '마음을 쉬게 했어요';
    cycles.textContent = BREATH[breathMode].cycles + ' 바퀴 완료';
    $('breathStart').textContent = '한 번 더';
    if (navigator.vibrate) try { navigator.vibrate(60); } catch {}
  };

  function run() {
    const mode = BREATH[breathMode];
    const totalPhases = mode.phases.length * mode.cycles;
    let index = 0;
    startedAt = performance.now();
    running = true;
    $('breathStart').textContent = '진행 중';
    $('breathStart').disabled = true;
    const step = () => {
      if (!running || !circle.isConnected) return;
      if (index >= totalPhases) { $('breathStart').disabled = false; finish(); return; }
      const [name, kind, seconds] = mode.phases[index % mode.phases.length];
      label.textContent = name;
      circle.dataset.phase = kind;
      circle.style.transitionDuration = seconds + 's';
      circle.style.transform = kind === 'in' ? 'scale(1)' : kind === 'out' ? 'scale(.62)' : circle.style.transform;
      const phaseStart = performance.now();
      const tick = () => {
        const left = seconds - (performance.now() < phaseStart + 50 ? 0 : (performance.now() - phaseStart) / 1000);
        count.textContent = String(Math.max(1, Math.ceil(left)));
        const rest = mode.total * 1000 - (performance.now() - startedAt);
        total.textContent = '남은 시간 ' + Math.max(0, Math.ceil(rest / 1000)) + '초';
        cycles.textContent = Math.min(mode.cycles, Math.floor(index / mode.phases.length) + 1) + ' / ' + mode.cycles + ' 바퀴';
      };
      tick();
      const interval = setInterval(tick, 100);
      timers.push(setTimeout(() => { clearInterval(interval); index++; step(); }, seconds * 1000));
    };
    step();
  }

  const stop = () => {
    running = false;
    timers.forEach(clearTimeout);
    timers.length = 0;
    reset();
    notice('호흡을 멈췄어요. 언제든 다시 시작해도 괜찮아요.');
  };

  for (const item of modeButtons) action(item, () => {
    if (breathMode === item.dataset.mode) return;
    if (running) { running = false; timers.forEach(clearTimeout); timers.length = 0; }
    breathMode = item.dataset.mode;
    try { localStorage.setItem('haru-end-breath', breathMode); } catch {}
    $('breathStart').disabled = false;
    paintModes();
  });
  action($('breathStart'), () => {
    if (running) return;
    reset();
    run();
  });
  action($('breathStop'), stop);
  paintModes();
  breathCleanup = () => { running = false; timers.forEach(clearTimeout); timers.length = 0; };
}

// --- 월간 리포트 -------------------------------------------------------
function weekChart(container, weekday) {
  const max = 4;
  container.replaceChildren(...weekday.map(day => {
    const col = document.createElement('div');
    col.className = 'week-col';
    const barWrap = document.createElement('div');
    barWrap.className = 'week-bar-wrap';
    const bar = document.createElement('div');
    bar.className = 'week-bar';
    const value = day.avg;
    bar.style.height = value === null ? '4px' : (10 + (value / max) * 70) + 'px';
    bar.style.background = value === null ? '#37324f' : insight.MOODS[Math.round(value)].color;
    barWrap.append(bar);
    const label = document.createElement('span');
    label.className = 'week-label';
    label.textContent = day.label;
    const meta = document.createElement('small');
    meta.textContent = value === null ? '–' : value.toFixed(1) * 1 + '점';
    col.append(barWrap, label, meta);
    col.setAttribute('aria-label', day.label + '요일 평균 ' + (value === null ? '기록 없음' : value.toFixed(1)) + '점');
    return col;
  }));
}
function report() {
  let month = new Date();
  month.setDate(1);
  const now = new Date();
  function draw() {
    const year = month.getFullYear(), m = month.getMonth();
    $('reportMonth').textContent = insight.monthLabel(year, m);
    const list = [...records.values()];
    const stats = insight.monthStats(list, year, m);
    const donut = $('reportDonut');
    donut.replaceChildren(donutChart(stats.counts, { size: 210, stroke: 22, center: stats.total || 0 }));
    const legend = document.createElement('div');
    legend.className = 'legend';
    insight.MOODS.forEach((item, i) => {
      const row = document.createElement('div');
      row.className = 'legend-row';
      const dot = document.createElement('i');
      dot.style.background = item.color;
      const name = document.createElement('span');
      name.textContent = item.icon + ' ' + item.label;
      const value = document.createElement('strong');
      value.textContent = stats.counts[i] + '일' + (stats.total ? ' · ' + Math.round(stats.counts[i] / stats.total * 100) + '%' : '');
      row.append(dot, name, value);
      legend.append(row);
    });
    donut.append(legend);
    $('reportSummary').textContent = insight.summaryOf(stats, year, m);
    weekChart($('reportWeek'), stats.weekday);
    renderTagReport(list);
    const words = insight.keywords(list, year, m, 8);
    const wordBox = $('reportWords');
    if (!words.length) {
      wordBox.textContent = '이 달에는 아직 남긴 글이 없어요. 한 줄을 적으면 여기에 모여요.';
      wordBox.className = 'word-list empty';
    } else {
      wordBox.className = 'word-list';
      wordBox.replaceChildren(...words.map(item => {
        const chip = document.createElement('span');
        chip.className = 'word-chip';
        chip.style.setProperty('--weight', item.weight.toFixed(2));
        const name = document.createElement('b');
        name.textContent = '#' + item.word;
        const count = document.createElement('em');
        count.textContent = item.count;
        chip.append(name, count);
        return chip;
      }));
    }
    const emotions = insight.emotionWords(list, year, m);
    $('reportEmotions').textContent = emotions.length ? '감정 단어 · ' + emotions.map(item => item.word).join(' · ') : '';
    $('statDays').textContent = String(stats.recordDays);
    $('statStreak').textContent = String(insight.streakOf(list));
    $('statLetters').textContent = String(stats.letters);
    $('reportNext').disabled = year === now.getFullYear() && m >= now.getMonth();
  }
  action($('reportPrev'), () => { month = new Date(month.getFullYear(), month.getMonth() - 1, 1); draw(); });
  action($('reportNext'), () => { month = new Date(month.getFullYear(), month.getMonth() + 1, 1); draw(); });
  draw();
}

function renderTagReport(list) {
  const box = $('reportTags');
  const note = $('reportTagsNote');
  if (!box) return;
  const ts = insight.tagStats(list);
  if (note) note.textContent = ts.moodDays
    ? '마음을 기록한 ' + ts.moodDays + '일 중 활동을 고른 날은 ' + ts.taggedDays + '일이에요. 활동한 날과 안 한 날의 평균 기분을 비교해요.'
    : '마음을 기록하면 활동한 날과 안 한 날의 기분을 비교해 드려요.';
  box.replaceChildren();
  if (!ts.rows.length) {
    const p = document.createElement('p');
    p.className = 'muted small empty';
    p.textContent = '아직 고른 활동이 없어요. 「오늘」 화면에서 오늘 한 일을 눌러 두면 여기에 비교가 쌓여요.';
    box.append(p);
    return;
  }
  ts.rows.forEach(row => {
    const wrap = document.createElement('div');
    wrap.className = 'tag-row';
    const name = document.createElement('b');
    name.textContent = row.icon + ' ' + row.key + '한 날';
    const nums = document.createElement('span');
    nums.className = 'tr-nums';
    const m = insight.MOODS[Math.round(row.withAvg)];
    nums.textContent = '평균 ' + m.icon + ' ' + (row.withAvg + 1).toFixed(1) + ' · ' + row.withN + '일'
      + (row.withoutAvg === null ? '' : ' / 안 한 날 ' + (row.withoutAvg + 1).toFixed(1));
    const bar = document.createElement('div');
    bar.className = 'tr-bar';
    bar.setAttribute('aria-hidden', 'true');
    const fill = document.createElement('i');
    fill.style.width = Math.round((row.withAvg + 1) / 5 * 100) + '%';
    bar.append(fill);
    wrap.append(name, nums, bar);
    box.append(wrap);
  });
}

// --- 타임캡슐 ---------------------------------------------------------
function capsule() {
  const title = $('capsuleTitle'), text = $('capsuleText'), dateInput = $('capsuleDate');
  if (!dateInput.value) dateInput.value = dateKey(insight.addDays(new Date(), 7));
  const hint = $('capsuleHint');
  const updateHint = () => {
    const value = dateInput.value;
    if (!insight.validDate(value)) { hint.textContent = '개봉일을 골라 주세요.'; return; }
    const left = insight.dday(value);
    hint.textContent = left > 0 ? value + ' · D-' + left + '에 봉인이 풀려요' : '오늘 이후의 날짜를 골라 주세요.';
    for (const item of $('capsulePresets').children) {
      const preset = item.dataset.months !== undefined ? dateKey(insight.addMonths(new Date(), Number(item.dataset.months))) : dateKey(insight.addDays(new Date(), Number(item.dataset.days)));
      item.setAttribute('aria-pressed', String(preset === value));
    }
  };
  dateInput.addEventListener('change', updateHint);
  for (const item of $('capsulePresets').children) action(item, () => {
    const next = item.dataset.months !== undefined
      ? insight.addMonths(new Date(), Number(item.dataset.months))
      : insight.addDays(new Date(), Number(item.dataset.days));
    dateInput.value = dateKey(next);
    updateHint();
  });
  function render() {
    const letters = byType('capsule').sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    const sealed = letters.filter(item => insight.unlockState(item) === 'sealed');
    $('capsuleSealed').textContent = sealed.length ? sealed.length + '통 봉인 중' : '';
    $('capsuleSealed').classList.toggle('on', sealed.length > 0);
    $('capsuleCount').textContent = letters.length ? letters.length + '통 · 봉인 ' + sealed.length : '';
    const list = $('capsuleList');
    if (!letters.length) {
      list.replaceChildren(Object.assign(document.createElement('p'), { className: 'muted empty', textContent: '아직 쓴 편지가 없어요. 오늘의 마음을 한 통 남겨 보세요.' }));
      return;
    }
    list.replaceChildren(...letters.map(letter => {
      const state = insight.unlockState(letter);
      const card = document.createElement('article');
      card.className = 'panel letter ' + state;
      const head = document.createElement('div');
      head.className = 'split';
      const title = document.createElement('h3');
      title.textContent = letter.title?.trim() || '제목 없는 편지';
      const badge = document.createElement('span');
      badge.className = 'badge' + (state === 'sealed' ? '' : ' on');
      badge.textContent = state === 'sealed' ? '봉인' : state === 'open' ? '오늘 개봉' : '읽음';
      head.append(title, badge);
      const meta = document.createElement('small');
      meta.textContent = state === 'sealed'
        ? letter.unlockAt + ' 개봉 · D-' + Math.max(0, insight.dday(letter.unlockAt))
        : letter.unlockAt + ' 개봉';
      card.append(head, meta);
      if (state === 'sealed') {
        const veil = document.createElement('p');
        veil.className = 'letter-veil';
        veil.textContent = '아직은 마음속에 간직하고 있어요. ' + letter.unlockAt + '에 열려요.';
        card.append(veil);
      } else if (state === 'open') {
        const openButton = button('편지 펼쳐 보기', async () => {
          await save({ ...letter, openedAt: Date.now() });
          if (list.isConnected) render();
        });
        openButton.className = 'primary';
        card.append(openButton);
      } else {
        const body = document.createElement('p');
        body.className = 'letter-body';
        body.textContent = letter.value;
        card.append(body);
      }
      const actions = document.createElement('div');
      actions.className = 'actions';
      actions.append(button('편지 삭제', async () => {
        if (!confirm('이 편지를 지울까요? 되돌릴 수 없어요.')) return;
        await remove(letter.id);
        if (list.isConnected) render();
        notice('편지를 지웠어요.');
      }));
      card.append(actions);
      return card;
    }));
  }
  action($('capsuleSave'), async () => {
    const value = text.value.trim();
    if (!value) return notice('편지 내용을 적어 주세요.');
    if (!insight.validDate(dateInput.value)) return notice('개봉일을 골라 주세요.');
    if (dateInput.value <= today()) return notice('개봉일은 내일 이후로 골라 주세요.');
    await save({
      type: 'capsule', id: 'capsule:' + newId(),
      title: title.value.trim().slice(0, 60), value,
      createdAt: Date.now(), unlockAt: dateInput.value
    });
    title.value = ''; text.value = '';
    dateInput.value = dateKey(insight.addDays(new Date(), 7));
    updateHint();
    if ($('capsuleList').isConnected) render();
    notice('편지를 봉인했어요. ' + dateInput.value + '에 열려요.');
  });
  updateHint();
  render();
}

// --- 별빛 정원 ---------------------------------------------------------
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

// --- PIN 잠금 ----------------------------------------------------------
const PIN_KEY = 'haru-end-pin';
const FAIL_KEY = 'haru-end-pin-fail';
const PIN_ITER = 200000;
let pinRecord = loadPin();
let locked = false;
let pinBuffer = '';

function loadPin() {
  try {
    const raw = localStorage.getItem(PIN_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (data?.v === 1 && typeof data.salt === 'string' && typeof data.hash === 'string' && Number.isFinite(data.iter)) return data;
  } catch {}
  return null;
}
const toBase64 = bytes => btoa(String.fromCharCode(...bytes));
const fromBase64 = text => Uint8Array.from(atob(text), c => c.charCodeAt(0));
async function derivePin(pin, salt, iterations) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations, hash: 'SHA-256' }, key, 256);
  return toBase64(new Uint8Array(bits));
}
async function createPin(pin) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await derivePin(pin, salt, PIN_ITER);
  return { v: 1, salt: toBase64(salt), hash, iter: PIN_ITER, createdAt: Date.now() };
}
async function checkPin(pin) {
  if (!pinRecord) return true;
  const hash = await derivePin(pin, fromBase64(pinRecord.salt), pinRecord.iter);
  return hash === pinRecord.hash;
}
function failState() {
  try { return JSON.parse(localStorage.getItem(FAIL_KEY)) || { count: 0, until: 0 }; }
  catch { return { count: 0, until: 0 }; }
}
function recordFail() {
  const state = failState();
  state.count = (state.count || 0) + 1;
  if (state.count >= 5) { state.until = Date.now() + 30000; state.count = 0; }
  try { localStorage.setItem(FAIL_KEY, JSON.stringify(state)); } catch {}
  return state;
}
function paintDots() {
  const dots = $('pinDots');
  if (!dots) return;
  [...dots.children].forEach((dot, i) => dot.classList.toggle('filled', i < pinBuffer.length));
}
function lockApp() {
  if (!pinRecord) return;
  locked = true;
  pinBuffer = '';
  document.documentElement.classList.add('locked');
  document.body.classList.add('locked');
  document.querySelectorAll('dialog[open]').forEach(dialog => dialog.close('cancel'));
  const screen = $('lockScreen');
  screen.hidden = false;
  paintDots();
  const wait = failState().until - Date.now();
  $('lockStatus').textContent = wait > 0 ? '잠시 후 다시 시도해 주세요. (' + Math.ceil(wait / 1000) + '초)' : '4자리 숫자를 입력해 주세요.';
  $('lockHelp').hidden = true;
  $('keypad').hidden = false;
  $('lockForgot').hidden = false;
  const main = $('main');
  if (main) main.inert = true;
  setTimeout(() => $('keypad').querySelector('button')?.focus(), 30);
}
function unlockApp() {
  locked = false;
  pinBuffer = '';
  document.documentElement.classList.remove('locked');
  document.body.classList.remove('locked');
  $('lockScreen').hidden = true;
  const main = $('main');
  if (main) main.inert = false;
  paintDots();
}
async function submitPin() {
  const pin = pinBuffer;
  $('lockStatus').textContent = '확인 중…';
  let ok = false;
  try { ok = await checkPin(pin); } catch { $('lockStatus').textContent = 'PIN을 확인하지 못했어요. 다시 시도해 주세요.'; pinBuffer = ''; paintDots(); return; }
  if (ok) {
    try { localStorage.removeItem(FAIL_KEY); } catch {}
    unlockApp();
    notice(pinRecord ? '다시 오신 것을 환영해요.' : '');
    return;
  }
  const state = recordFail();
  pinBuffer = '';
  paintDots();
  const dots = $('pinDots');
  dots.classList.remove('shake');
  void dots.offsetWidth;
  dots.classList.add('shake');
  $('lockStatus').textContent = state.until > Date.now()
    ? '5번 틀렸어요. ' + Math.ceil((state.until - Date.now()) / 1000) + '초 뒤 다시 시도해 주세요.'
    : 'PIN이 맞지 않아요. 다시 입력해 주세요.';
}
function pinKey(key) {
  if (!locked) return;
  const wait = failState().until - Date.now();
  if (wait > 0) { $('lockStatus').textContent = '잠시 후 다시 시도해 주세요. (' + Math.ceil(wait / 1000) + '초)'; return; }
  if (key === 'del') { pinBuffer = pinBuffer.slice(0, -1); paintDots(); return; }
  if (!/^\d$/.test(key) || pinBuffer.length >= 4) return;
  pinBuffer += key;
  paintDots();
  if (pinBuffer.length === 4) submitPin();
}
function setupPinUi() {
  if ($('keypad')) {
    for (const item of $('keypad').children) {
      if (item.dataset?.key) item.addEventListener('click', () => pinKey(item.dataset.key));
    }
  }
  action($('lockForgot'), () => {
    $('lockHelp').hidden = false;
    $('keypad').hidden = true;
    $('lockForgot').hidden = true;
    $('lockStatus').textContent = '';
  });
  action($('lockBack'), () => {
    $('lockHelp').hidden = true;
    $('keypad').hidden = false;
    $('lockForgot').hidden = false;
    $('lockStatus').textContent = '4자리 숫자를 입력해 주세요.';
  });
  action($('lockUnlockAnyway'), async () => {
    if (!confirm('PIN 잠금을 끄면 이 기기를 쓰는 누구나 기록을 볼 수 있어요. 잠금을 끌까요?')) return;
    if (!confirm('정말 잠금을 끌까요? PIN은 다시 설정할 수 있어요. 기존 기록은 그대로 남아요.')) return;
    pinRecord = null;
    try { localStorage.removeItem(PIN_KEY); localStorage.removeItem(FAIL_KEY); } catch {}
    unlockApp();
    renderPinPanel();
    notice('PIN 잠금을 껐어요. 설정에서 다시 켤 수 있어요.');
  });
  window.addEventListener('keydown', event => {
    if (!locked) return;
    if (/^\d$/.test(event.key)) { event.preventDefault(); pinKey(event.key); }
    else if (event.key === 'Backspace') { event.preventDefault(); pinKey('del'); }
  });
}
function renderPinPanel() {
  const body = $('pinBody');
  if (!body) return;
  const state = $('pinState');
  state.textContent = pinRecord ? '켜짐' : '꺼짐';
  state.classList.toggle('on', Boolean(pinRecord));
  body.replaceChildren();
  if (!pinRecord) {
    const actions = document.createElement('div');
    actions.className = 'actions';
    const start = button('PIN 잠금 켜기', () => openPinDialog('set'));
    start.className = 'primary';
    actions.append(start);
    body.append(actions);
    return;
  }
  const actions = document.createElement('div');
  actions.className = 'actions';
  actions.append(
    button('지금 잠그기', lockApp),
    button('PIN 바꾸기', () => openPinDialog('change')),
    button('PIN 해제', () => openPinDialog('remove'))
  );
  body.append(actions);
}
function openPinDialog(mode) {
  const dialog = $('pinDialog');
  const form = document.createElement('form');
  form.method = 'dialog';
  form.className = 'modal-card';
  const heading = document.createElement('h2');
  heading.id = 'pinDialogTitle';
  heading.textContent = mode === 'set' ? '4자리 PIN 정하기' : mode === 'change' ? 'PIN 바꾸기' : 'PIN 잠금 해제';
  form.append(heading);
  const note = document.createElement('p');
  note.className = 'muted small';
  note.textContent = mode === 'set'
    ? '앱을 열 때 물어볼 4자리 숫자를 정해요. 잊으면 기록을 열 수 없으니 기억하기 쉬운 숫자로 정해 주세요.'
    : mode === 'change' ? '지금 쓰는 PIN을 먼저 확인해요.' : '지금 쓰는 PIN을 입력하면 잠금을 꺼요.';
  form.append(note);
  const fields = {};
  const addField = (name, label) => {
    const wrap = document.createElement('label');
    wrap.textContent = label;
    const input = document.createElement('input');
    input.type = 'password';
    input.inputMode = 'numeric';
    input.autocomplete = 'off';
    input.maxLength = 4;
    input.pattern = '\\d{4}';
    input.required = true;
    input.className = 'pin-input';
    wrap.append(input);
    form.append(wrap);
    fields[name] = input;
  };
  if (mode !== 'set') addField('current', '지금 PIN');
  if (mode !== 'remove') { addField('next', '새 PIN'); addField('confirm', '새 PIN 한 번 더'); }
  const error = document.createElement('p');
  error.className = 'pin-error';
  error.setAttribute('role', 'status');
  const actions = document.createElement('div');
  actions.className = 'actions modal-actions';
  const cancel = document.createElement('button');
  cancel.type = 'button';
  cancel.textContent = '취소';
  cancel.addEventListener('click', () => dialog.close());
  const submit = document.createElement('button');
  submit.type = 'submit';
  submit.className = 'primary';
  submit.textContent = mode === 'remove' ? '잠금 해제' : '저장';
  actions.append(cancel, submit);
  form.append(error, actions);
  form.addEventListener('submit', async event => {
    event.preventDefault();
    error.textContent = '';
    const digits = value => /^\d{4}$/.test(value);    if (mode !== 'set' && !digits(fields.current.value)) return (error.textContent = '지금 PIN 4자리를 입력해 주세요.');
    if (mode !== 'remove') {
      if (!digits(fields.next.value)) return (error.textContent = '새 PIN은 숫자 4자리로 정해 주세요.');
      if (fields.next.value !== fields.confirm.value) return (error.textContent = '새 PIN이 서로 달라요.');
      if (fields.next.value === '0000') return (error.textContent = '0000은 쓰기 쉬워요. 다른 숫자를 골라 주세요.');
    }
    if (mode !== 'set') {
      let ok = false;
      try { ok = await checkPin(fields.current.value); }
      catch { return (error.textContent = 'PIN을 확인하지 못했어요. 잠시 후 다시 시도해 주세요.'); }
      if (!ok) { const state = recordFail(); return (error.textContent = state.until > Date.now() ? '5번 틀렸어요. 잠시 뒤 다시 시도해 주세요.' : '지금 PIN이 맞지 않아요.'); }
    }
    submit.disabled = true;
    submit.textContent = '저장 중…';
    if (mode === 'remove') {
      pinRecord = null;
      try { localStorage.removeItem(PIN_KEY); } catch {}
      renderPinPanel();
      dialog.close();
      notice('PIN 잠금을 껐어요.');
      return;
    }
    let created;
    try { created = await createPin(fields.next.value); }
    catch { submit.disabled = false; submit.textContent = '저장'; error.textContent = 'PIN을 저장하지 못했어요. 잠시 후 다시 시도해 주세요.'; return; }
    pinRecord = created;
    try { localStorage.setItem(PIN_KEY, JSON.stringify(pinRecord)); localStorage.removeItem(FAIL_KEY); } catch {}
    renderPinPanel();
    dialog.close();
    notice(mode === 'set' ? 'PIN 잠금을 켰어요. 다음에 앱을 열 때 물어볼게요.' : 'PIN을 바꿨어요.');
  });
  dialog.replaceChildren(form);
  fields.current?.focus();
  dialog.showModal();
  fields.current?.focus();
}

// --- 설정 · 백업 -------------------------------------------------------
function readBlob(blob) {
  return new Promise((resolve,reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result.split(',')[1]);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}
const validDate = insight.validDate;
function validated(data) {
  if (![1, 2].includes(data?.version) || !Array.isArray(data.records) || data.records.length > 10000) throw new Error('invalid');
  const ids = new Set();
  return data.records.map(item => {
    if (!item || typeof item.id !== 'string' || ids.has(item.id)) throw new Error('invalid');
    ids.add(item.id);
    const {type,id,date,value,created} = item;
    const goodCreated = Number.isFinite(created) && created >= 0 && created <= 8640000000000000;
    if (type==='mood' && validDate(date) && id==='mood:'+date && Number.isInteger(value) && value>=0 && value<5) return {type,id,date,value};
    if (type==='tag' && validDate(date) && id==='tag:'+date && Array.isArray(value) && value.length<=10 && value.every(t=>typeof t==='string' && insight.ACTIVITY_TAGS.some(a=>a.key===t))) return {type,id,date,value:[...new Set(value)]};
    if (type==='gratitude' && validDate(date) && id==='gratitude:'+date && typeof value==='string' && value.trim() && value.length<=1000) return {type,id,date,value};
    if (type==='text' && validDate(date) && id==='text:'+date && typeof value==='string' && value.length<=8000) return {type,id,date,value};
    if (type==='memory' && /^memory:[a-f\d-]{36}$/i.test(id) && goodCreated && typeof value==='string' && value.length<=1000) return {type,id,value,created};
    if (type==='garden' && id==='garden' && Array.isArray(value) && value.length<=36 && value.every(n=>Number.isInteger(n)&&n>=0&&n<36)) return {type,id,value:[...new Set(value)]};
    if (type==='capsule' && /^capsule:[a-f\d-]{36}$/i.test(id) && validDate(item.unlockAt) &&
        Number.isFinite(item.createdAt) && item.createdAt >= 0 && item.createdAt <= 8640000000000000 &&
        typeof value==='string' && value.trim() && value.length<=4000 &&
        (item.title === undefined || (typeof item.title==='string' && item.title.length<=60)) &&
        (item.openedAt === undefined || (Number.isFinite(item.openedAt) && item.openedAt>=0 && item.openedAt<=8640000000000000))) {
      return {type,id,value,createdAt:item.createdAt,unlockAt:item.unlockAt,title:typeof item.title==='string'?item.title:'',...(item.openedAt?{openedAt:item.openedAt}:{})};
    }
    if (type==='audio' && /^audio:[a-f\d-]{36}$/i.test(id) && validDate(date) && goodCreated &&
        typeof item.mime==='string' && /^(audio\/(webm|ogg|mp4|wav|mpeg|x-m4a)|video\/(mp4|webm))(;[^\r\n]{1,80})?$/i.test(item.mime) &&
        typeof item.content==='string' && item.content.length<=16000000) {
      const bytes = Uint8Array.from(atob(item.content), c=>c.charCodeAt(0));
      if (bytes.length) return {type,id,date,created,blob:new Blob([bytes],{type:item.mime})};
    }
    throw new Error('invalid');
  });
}
function exportable() {
  return [...records.values()].filter(item => item.type !== 'settings');
}
async function downloadJson() {
  const list = exportable();
  const serialized = await Promise.all(list.map(async ({blob, ...item}) => blob ? {...item, content: await readBlob(blob), mime: blob.type} : item));
  const json = new Blob([JSON.stringify({version:2, app:'haru-end', exportedAt:new Date().toISOString(), records:serialized})],{type:'application/json'});
  if (json.size > 100*1024*1024) return notice('백업이 100MB를 넘어요. 필요 없는 녹음을 먼저 정리해 주세요.');
  const url = URL.createObjectURL(json);
  const link = document.createElement('a'); link.href = url; link.download = 'haru-end-'+today()+'.json'; link.click();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
  notice('백업 파일을 내려받았어요.');
}
function markdownExport() {
  const list = [...records.values()];
  const days = new Map();
  const day = key => {
    if (!days.has(key)) days.set(key, { mood: null, text: '', gratitude: '', audio: 0 });
    return days.get(key);
  };
  for (const item of list) {
    if (item.type === 'mood' && item.date) day(item.date).mood = insight.MOODS[item.value];
    else if (item.type === 'text' && item.date) day(item.date).text = item.value;
    else if (item.type === 'gratitude' && item.date) day(item.date).gratitude = item.value;
    else if (item.type === 'audio' && item.date) day(item.date).audio++;
  }
  const lines = ['# 하루의 끝 기록', '', '내보낸 날: ' + today(), ''];
  const allDates = [...days.keys()].sort().reverse();
  lines.push('기록한 날: ' + allDates.length + '일', '');
  const counts = insight.MOODS.map(() => 0);
  for (const item of list) if (item.type === 'mood' && Number.isInteger(item.value)) counts[item.value]++;
  const total = counts.reduce((a,b)=>a+b,0);
  if (total) {
    let top = 0; counts.forEach((n,i)=>{ if (n>counts[top]) top=i; });
    lines.push('## 마음 요약', '', '- 가장 많은 마음: ' + insight.MOODS[top].icon + ' ' + insight.MOODS[top].label + ' (' + counts[top] + '일)', '- 연속 기록: ' + insight.streakOf(list) + '일', '');
  }
  lines.push('## 날짜별 기록', '');
  for (const key of allDates) {
    const entry = days.get(key);
    const parsed = insight.parseDate(key);
    if (!entry.mood && !entry.text && !entry.gratitude && !entry.audio) continue;
    lines.push('### ' + key + ' (' + insight.WEEKDAYS[parsed.getDay()] + ')', '');
    if (entry.mood) lines.push('**마음** ' + entry.mood.icon + ' ' + entry.mood.label, '');
    if (entry.text.trim()) lines.push('**일기**', '', entry.text.trim(), '');
    if (entry.gratitude.trim()) lines.push('**감사일기**', '', entry.gratitude.trim(), '');
    if (entry.audio) lines.push('**녹음** ' + entry.audio + '개', '');
  }
  const memories = list.filter(item => item.type === 'memory').sort((a,b)=>b.created-a.created);
  if (memories.length) {
    lines.push('## 행복 저금통', '');
    for (const item of memories) lines.push('- ' + dateKey(new Date(item.created)) + ' · ' + item.value.replaceAll('\n',' '));
    lines.push('');
  }
  const letters = list.filter(item => item.type === 'capsule').sort((a,b)=>a.unlockAt.localeCompare(b.unlockAt));
  if (letters.length) {
    lines.push('## 타임캡슐 편지', '');
    for (const letter of letters) {
      const state = insight.unlockState(letter);
      const title = letter.title?.trim() || '제목 없는 편지';
      if (state === 'sealed') lines.push('- ' + letter.unlockAt + ' 개봉 · ' + title + ' (아직 봉인 중이에요)');
      else lines.push('- ' + letter.unlockAt + ' 개봉 · ' + title, '', '  ' + letter.value.trim().replaceAll('\n','\n  '), '');
    }
    lines.push('');
  }
  const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url; link.download = 'haru-end-notes-' + today() + '.md'; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
  notice('읽기용 파일을 내려받았어요.');
}
function importChoice(imported) {
  return new Promise(resolve => {
    const dialog = $('importDialog');
    const form = document.createElement('form');
    form.method = 'dialog';
    form.className = 'modal-card';
    const heading = document.createElement('h2');
    heading.id = 'importTitle';
    heading.textContent = '백업을 어떻게 복원할까요?';
    const summary = document.createElement('p');
    const count = type => imported.filter(item => item.type === type).length;
    summary.className = 'muted small';
    summary.textContent = '일기 ' + count('text') + '편 · 감정 ' + count('mood') + '일 · 감사일기 ' + count('gratitude') + '개 · 편지 ' + count('capsule') + '통 · 녹음 ' + count('audio') + '개';
    const note = document.createElement('p');
    note.className = 'muted small';
    note.textContent = '더하기는 지금 기록을 그대로 두고 백업 내용을 겹쳐 넣어요. 바꾸기는 지금 기록을 모두 지우고 백업 내용으로 되돌려요.';
    const actions = document.createElement('div');
    actions.className = 'actions modal-actions';
    const cancel = document.createElement('button');
    cancel.type = 'button'; cancel.textContent = '취소';
    cancel.addEventListener('click', () => dialog.close('cancel'));
    const merge = document.createElement('button');
    merge.type = 'button'; merge.textContent = '더하기';
    merge.addEventListener('click', () => dialog.close('merge'));
    const replace = document.createElement('button');
    replace.type = 'button'; replace.className = 'primary'; replace.textContent = '바꾸기';
    replace.addEventListener('click', () => dialog.close('replace'));
    actions.append(cancel, merge, replace);
    form.append(heading, summary, note, actions);
    dialog.replaceChildren(form);
    dialog.returnValue = 'cancel';
    dialog.addEventListener('close', () => resolve(dialog.returnValue || 'cancel'), { once: true });
    dialog.showModal();
  });
}
function settings() {
  action($('export'), downloadJson);
  action($('exportText'), markdownExport);
  const importInput = $('import'), wipe = $('wipe');
  importInput.addEventListener('change', async () => {
    const file = importInput.files[0];
    if (!file) return;
    importInput.disabled = wipe.disabled = true;
    try {
      if (file.size > 100*1024*1024) throw new Error('large');
      const imported = validated(JSON.parse(await file.text()));
      const choice = await importChoice(imported);
      if (choice === 'cancel') return;
      if (choice === 'replace') {
        await db.replace(imported);
        records.clear();
        imported.forEach(item => records.set(item.id, item));
      } else {
        for (const item of imported) { await db.put(item); records.set(item.id, item); }
      }
      journalDraft = gratitudeDraft = null;
      notice(choice === 'replace' ? '백업으로 되돌렸어요.' : '백업 내용을 더했어요.');
      if (route !== 'settings') render();
    } catch { notice('복원에 실패했어요. 이 앱에서 받은 100MB 이하 백업인지 확인해 주세요.'); }
    finally { importInput.disabled = wipe.disabled = false; importInput.value = ''; }
  });
  action(wipe, async () => {
    if (!confirm('감정, 일기, 녹음, 기억, 편지와 정원을 모두 삭제할까요? PIN 잠금 설정은 유지되고, 내려받은 백업 파일은 남아요.')) return;
    importInput.disabled = wipe.disabled = true;
    try { await db.replace([]); records.clear(); journalDraft = gratitudeDraft = null; notice('이 기기의 기록을 모두 지웠어요.'); if (route !== 'settings') render(); }
    finally { importInput.disabled = wipe.disabled = false; }
  });
  $('install').hidden = !installedPrompt;
  action($('install'),async () => { if (installedPrompt) { await installedPrompt.prompt(); installedPrompt = null; if ($('install')) $('install').hidden = true; } });
  renderPinPanel();
}

// --- 라우터 ------------------------------------------------------------
window.addEventListener('beforeinstallprompt',event => {
  event.preventDefault(); installedPrompt = event; if ($('install')) $('install').hidden = false;
});
window.addEventListener('appinstalled',() => { installedPrompt = null; if ($('install')) $('install').hidden = true; });
const pages = {home,journal,gratitude,calendar,release,memories,rest,breath,report,capsule,garden,settings};
const navMap = {home:'#home', journal:'#journal', gratitude:'#journal', calendar:'#journal', report:'#journal', capsule:'#journal', rest:'#rest', breath:'#rest', settings:'#settings'};
function render(focus = false) {
  const requested = location.hash.slice(1);
  if (route === 'journal') {
    if (recorder?.state === 'recording' && !confirm('지금 이동하면 진행 중인 녹음이 사라져요. 이동할까요?')) {
      history.replaceState(null,'','#journal');
      return;
    }
    closeMic();
  }
  breathCleanup();
  breathCleanup = () => {};
  clearTimeout(releaseTimer);
  temporaryUrls.forEach(URL.revokeObjectURL); temporaryUrls = [];
  route = allowedRoutes.includes(requested) ? requested : 'home';
  visit++;
  const content = $('main');
  content.replaceChildren($(route).content.cloneNode(true));
  const active = navMap[route];
  for (const link of document.querySelectorAll('nav[aria-label="주 메뉴"] a')) {
    if (link.hash === active) link.setAttribute('aria-current','page');
    else link.removeAttribute('aria-current');
  }
  document.title = route === 'home' ? '하루의 끝' : content.querySelector('h1').textContent+' · 하루의 끝';
  pages[route]();
  updateAudioBar();
  if (focus) {
    scrollTo(0,0);
    const heading = content.querySelector('h1'); heading.tabIndex = -1; heading.focus({preventScroll:true});
  }
}
window.addEventListener('pagehide', () => { closeMic(); });
window.addEventListener('beforeunload',event => {
  if (journalDraft || gratitudeDraft || recorder?.state === 'recording') { event.preventDefault(); event.returnValue = ''; }
});
let hiddenAt = 0;
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') { hiddenAt = Date.now(); return; }
  if (pinRecord && hiddenAt && Date.now() - hiddenAt > 180000 && !locked) lockApp();
  hiddenAt = 0;
});

try { (await db.all()).forEach(item => records.set(item.id, item)); }
catch { notice('이 브라우저에서는 기록을 저장할 수 없어요. 브라우저 설정을 확인해 주세요.'); }
sound.setListener(updateMixerUI);
action($('audioBarStop'), () => { sound.stopAll(); mixer.timer = 0; saveMix(); timerText(0); updateMixerUI(); notice('모든 소리를 껐어요.'); });
setupPinUi();
if (pinRecord) lockApp();
else document.documentElement.classList.remove('locked');
render();
window.addEventListener('hashchange',() => render(true));
function maybeOnboard() {
  if (pinRecord) return;
  try { if (localStorage.getItem('haru-end-onboard') === '1') return; } catch { return; }
  const dlg = $('onboardDialog');
  if (!dlg || dlg.open) return;
  const done = () => { try { localStorage.setItem('haru-end-onboard', '1'); } catch {} if (dlg.open) dlg.close(); };
  $('onboardStart')?.addEventListener('click', done);
  $('onboardClose')?.addEventListener('click', done);
  if (typeof dlg.showModal === 'function') { dlg.showModal(); try { $('onboardStart')?.focus(); } catch {} }
}
maybeOnboard();

// 새 버전 안내 — 저장 중인 글이 있을 수 있으니 사용자가 누를 때 새로고침해요.
const updateBar = $('updateBar');
let waitingWorker = null;
action($('updateNow'), () => { waitingWorker?.postMessage({ type: 'skip' }); location.reload(); });
action($('updateLater'), () => { updateBar.hidden = true; });
if (navigator.serviceWorker) navigator.serviceWorker.register('./sw.js').then(registration => {
  if (registration.waiting && navigator.serviceWorker.controller) { waitingWorker = registration.waiting; updateBar.hidden = false; }
  registration.addEventListener('updatefound', () => {
    const worker = registration.installing;
    worker?.addEventListener('statechange', () => {
      if (worker.state === 'installed' && navigator.serviceWorker.controller) {
        waitingWorker = worker;
        updateBar.hidden = false;
      }
    });
  });
}).catch(()=>{});
