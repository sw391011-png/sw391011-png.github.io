/* AI 단체톡 — 앱 UI */
import { APP, PERSONAS, MODES, PROVIDERS, MODEL_PRESETS, SPEEDS } from './data.js?v=121';
import { listRooms, putRoom, deleteRoom, clearRooms } from './db.js?v=121';
import { DebateEngine, uid, buildMidSummary, detectTopic } from './engine.js?v=121';
import { buildSummary, topicSuggestions } from './demo.js?v=121';
import { providerReady, testProvider } from './providers.js?v=121';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

const LS_SETTINGS = 'aichat:settings';
const LS_THEME = 'aichat:theme';

const DEFAULT_SETTINGS = {
  keys: { gemini: '', openai: '', openrouter: '', groq: '' },
  saveKeys: true,
  defaultProvider: 'demo',
  models: { gemini: 'gemini-2.5-flash', openai: 'gpt-4o-mini', openrouter: 'google/gemini-2.5-flash', groq: 'llama-3.3-70b-versatile' }
};

const state = {
  rooms: [],
  room: null,
  engine: null,
  settings: loadSettings(),
  typing: null,
  editing: null,
  draftMembers: null,
  newMode: 'roundtable',
  confirmResolve: null,
  search: '',
  follow: true
};

/* ── 저장 ─────────────────────────────────── */
function loadSettings() {
  try {
    const raw = localStorage.getItem(LS_SETTINGS);
    if (!raw) return structuredClone(DEFAULT_SETTINGS);
    const s = JSON.parse(raw);
    return { ...structuredClone(DEFAULT_SETTINGS), ...s, keys: { ...DEFAULT_SETTINGS.keys, ...(s.keys || {}) }, models: { ...DEFAULT_SETTINGS.models, ...(s.models || {}) } };
  } catch { return structuredClone(DEFAULT_SETTINGS); }
}
function saveSettings() {
  const s = { ...state.settings };
  if (!s.saveKeys) s.keys = { gemini: '', openai: '', openrouter: '', groq: '' };
  localStorage.setItem(LS_SETTINGS, JSON.stringify(s));
}
let saveTimer = null;
function persist(room = state.room, immediate = false) {
  if (!room) return;
  room.updatedAt = Date.now();
  const idx = state.rooms.findIndex(r => r.id === room.id);
  if (idx >= 0) state.rooms[idx] = room; else state.rooms.unshift(room);
  clearTimeout(saveTimer);
  const doIt = () => putRoom(structuredClone(room)).catch(e => toast('저장 실패: ' + e.message, 'err'));
  if (immediate) doIt(); else saveTimer = setTimeout(doIt, 350);
}

/* ── 유틸 ─────────────────────────────────── */
function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function fmt(text) {
  let s = esc(text);
  s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
  s = s.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/(^|\s)(@[가-힣A-Za-z0-9_]{1,12})/g, '$1<span class="mention-tag">$2</span>');
  return s;
}
const timeStr = ts => new Date(ts).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' });
function relTime(ts) {
  const d = Date.now() - ts;
  if (d < 60000) return '방금';
  if (d < 3600000) return Math.floor(d / 60000) + '분 전';
  if (d < 86400000) return Math.floor(d / 3600000) + '시간 전';
  const dt = new Date(ts);
  return `${dt.getMonth() + 1}/${dt.getDate()}`;
}
const modeOf = k => MODES.find(m => m.key === k) || MODES[0];
const personaOf = k => PERSONAS.find(p => p.key === k) || PERSONAS[0];

function toast(msg, kind = '') {
  const el = document.createElement('div');
  el.className = 'toast ' + kind;
  el.textContent = msg;
  $('#toasts').appendChild(el);
  setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity .3s'; setTimeout(() => el.remove(), 320); }, 3200);
}

function confirmDialog(title, text, danger = true) {
  return new Promise(resolve => {
    $('#confirmTitle').textContent = title;
    $('#confirmText').textContent = text;
    $('#confirmYes').className = 'btn-primary' + (danger ? ' danger' : '');
    $('#confirmModal').classList.remove('hidden');
    state.confirmResolve = resolve;
  });
}
function closeConfirm(v) {
  $('#confirmModal').classList.add('hidden');
  state.confirmResolve?.(v);
  state.confirmResolve = null;
}

/* ── 테마 ─────────────────────────────────── */
function applyTheme(t) {
  document.documentElement.setAttribute('data-theme', t);
  $('#themeIcon').textContent = t === 'light' ? '☀️' : '🌙';
  $('#themeLabel').textContent = t === 'light' ? '라이트' : '다크';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t === 'light' ? '#f4f6fb' : '#0e1016');
  localStorage.setItem(LS_THEME, t);
}

/* ── 회의 생성 ─────────────────────────────── */
function defaultMembers() {
  const prov = state.settings.defaultProvider || 'demo';
  return PERSONAS.map(p => ({
    id: uid('mem'), personaKey: p.key, emoji: p.emoji, name: p.name, role: p.role,
    color: p.color, tone: p.tone, system: p.system,
    provider: prov, model: state.settings.models?.[prov] || '', active: true
  }));
}

function createRoom({ topic, mode, rounds, constraints, members }) {
  return {
    id: uid('room'),
    title: topic.length > 42 ? topic.slice(0, 42) + '…' : topic,
    topic,
    mode,
    rounds: Number(rounds) || 3,
    userConstraints: constraints || '',
    members: members ? structuredClone(members) : defaultMembers(),
    messages: [],
    status: 'idle',
    currentRound: 0,
    speed: 1,
    usedLines: {},
    summary: null,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    topicData: detectTopic(topic)
  };
}

/* ── 목록 ─────────────────────────────────── */
function renderRoomList() {
  const list = $('#roomList');
  const q = state.search.trim().toLowerCase();
  const rooms = state.rooms.filter(r => !q || (r.title || '').toLowerCase().includes(q) || (r.topic || '').toLowerCase().includes(q));
  if (!rooms.length) {
    list.innerHTML = `<div class="empty-rooms">${q ? '검색 결과가 없습니다.' : '아직 회의가 없습니다.<br>＋ 새 회의로 시작하세요.'}</div>`;
    return;
  }
  list.innerHTML = rooms.map(r => {
    const last = [...(r.messages || [])].reverse().find(m => m.text);
    const st = r.status || 'idle';
    return `<button class="room-item ${state.room?.id === r.id ? 'active' : ''}" data-room="${r.id}">
      <div class="r-top">
        <span class="dot-status ${st}"></span>
        <span class="r-title">${esc(r.title || r.topic || '회의')}</span>
        <span class="r-meta">${relTime(r.updatedAt || r.createdAt || Date.now())}</span>
      </div>
      <div class="r-sub">${modeOf(r.mode).icon} ${esc(modeOf(r.mode).name)} · ${esc((last?.text || '아직 시작 전').slice(0, 46))}</div>
    </button>`;
  }).join('');
  $$('.room-item', list).forEach(b => b.onclick = () => openRoom(b.dataset.room));
}

/* ── 방 열기 ───────────────────────────────── */
function openRoom(id) {
  const room = state.rooms.find(r => r.id === id);
  if (!room) return;
  const prevRoom = state.room;
  if (state.engine) {
    if (prevRoom && ['running', 'paused'].includes(prevRoom.status)) state.engine.stop();
    state.engine = null;
  }
  state.room = room;
  state.typing = null;
  state.follow = true;
  state.room.topicData = state.room.topicData || detectTopic(state.room.topic);
  if (state.room.status === 'running') state.room.status = 'paused';
  if (state.room.status === 'stopped' && state.room.summary) state.room.status = 'done';

  $('#emptyState').classList.add('hidden');
  $('#roomHeader').classList.remove('hidden');
  $('#controlBar').classList.remove('hidden');

  const started = (room.messages || []).length > 0 || room.status !== 'idle';
  $('#chatScroll').classList.toggle('hidden', !started);
  $('#roomIntro').classList.toggle('hidden', started);
  $('#composer').classList.toggle('hidden', room.status === 'idle');

  renderHeader();
  renderIntro();
  renderControl();
  renderMessages();
  renderTyping();
  renderMentionBar();
  renderRoomList();
  updateComposerNote();
  if (window.innerWidth <= 900) closeSidebar();
  setTimeout(() => { if (started) scrollToBottom(true); }, 30);
}

function renderIntro() {
  const r = state.room;
  if (!r) return;
  $('#introTitle').textContent = r.topic;
  const mode = modeOf(r.mode);
  $('#introDesc').textContent = `${mode.desc} ${r.rounds}라운드로 진행합니다.${r.userConstraints ? ' 사용 조건: ' + r.userConstraints + '.' : ''}`;
  const members = (r.members || []).filter(m => m.active !== false);
  $('#introMembers').innerHTML = members.map(m => `<span class="mchip"><span class="e">${esc(m.emoji || '🤖')}</span>${esc(m.name)} <small>${esc(m.role || '')}</small></span>`).join('');
  const plans = {
    debate: ['찬성: 전략가·실행가', '반대: 비평가·기획자', '1라운드 입론', '2라운드 교차 반박', '3라운드 최종 변론'],
    decision: ['1라운드 후보 제시', '2라운드 비용·효과 비교', '3라운드 권고안 확정', '4라운드 추가 검토', '5라운드 최종 정리'],
    roundtable: ['1라운드 자유 의견', '2라운드 반박·보완', '3라운드 종합', '4라운드 심화', '5라운드 마무리']
  }[r.mode] || [];
  const list = r.mode === 'debate' ? plans.slice(0, 2).concat(plans.slice(2, 2 + r.rounds)) : plans.slice(0, r.rounds);
  $('#introTopicList').innerHTML = list.map(t => `<span>${esc(t)}</span>`).join('');
}

function renderHeader() {
  const r = state.room;
  if (!r) return;
  $('#roomTitle').textContent = r.title || r.topic;
  const members = (r.members || []).filter(m => m.active !== false);
  $('#roomSub').textContent = `${modeOf(r.mode).name} · 라운드 ${r.currentRound || 0}/${r.rounds} · ${members.length}명 참여`;
  $('#headAvatars').innerHTML = members.slice(0, 5).map(m => `<span class="a" title="${esc(m.name)}">${esc(m.emoji || '🤖')}</span>`).join('');
  // 체험/실사용 배지
  const badge = $('#modeBadge');
  const live = members.some(m => providerReady(m.provider, state.settings.keys));
  badge.textContent = live ? '실제 AI 연결' : '체험 모드';
  badge.className = live ? 'badge-live' : 'badge-demo';

  $('#composerNote').textContent = live ? 'API 키 사용 중 — 발언은 실제 AI가 생성합니다' : '체험 모드 — 미리 설계된 시나리오로 진행됩니다';
}

function renderControl() {
  const r = state.room;
  if (!r) return;
  const labels = { idle: '대기', running: '토론 중', paused: '일시정지', summarizing: '정리 중', done: '완료', stopped: '중단됨' };
  const pill = $('#statusPill');
  pill.textContent = labels[r.status] || r.status;
  pill.className = 'pill dot ' + (r.status || 'idle');
  $('#roundPill').textContent = `라운드 ${r.currentRound || 0} / ${r.rounds}`;
  $('#modePill').textContent = modeOf(r.mode).name;

  const running = r.status === 'running';
  const paused = r.status === 'paused';
  $('#btnPause').textContent = paused ? '▶ 계속' : '⏸ 일시정지';
  $('#btnPause').disabled = !(running || paused);
  $('#btnStop').disabled = !(running || paused);
  $('#btnMid').disabled = !(running || paused || r.status === 'done');
  if (r.speed) $('#speedSelect').value = String(r.speed);
  $('#composer').classList.toggle('hidden', r.status === 'idle');
}

/* ── 메시지 렌더 ───────────────────────────── */
function messageHtml(m) {
  if (m.type === 'round') return `<div class="msg round"><span class="round-label">${esc(m.text)}</span></div>`;
  if (m.type === 'summary') return `<div class="msg summary">${summaryCardHtml(m.summary)}</div>`;
  if (m.type === 'mid') return `<div class="msg mid">
      <div class="msg-body" style="max-width:none">
        <div class="bubble" style="border-style:dashed">📝 <b>중간 요약</b><br>${fmt(m.text)}</div>
      </div></div>`;
  if (m.type === 'error') {
    return `<div class="msg error" data-mid="${m.id}">
      <div class="avatar">⚠️</div>
      <div class="msg-body">
        <div class="msg-head"><span class="name">${esc(m.name || '오류')}</span><span class="time">${timeStr(m.ts)}</span></div>
        <div class="bubble">${fmt(m.text)}${m.hint ? `<div class="hint">${esc(m.hint)}</div>` : ''}
          <div class="err-actions">
            <button data-retry="${esc(m.memberId || '')}">↻ 다시 시도</button>
            <button data-demo-continue="1">체험 모드로 계속</button>
          </div>
        </div>
      </div>
    </div>`;
  }
  const isUser = m.type === 'user';
  return `<div class="msg ${isUser ? 'user' : 'member'}" data-mid="${m.id}">
    <div class="avatar">${esc(isUser ? '🙋' : (m.emoji || '🤖'))}</div>
    <div class="msg-body">
      <div class="msg-head">
        ${isUser ? '' : `<span class="name" style="color:${m.color || 'var(--text)'}">${esc(m.name)}</span>`}
        ${isUser ? '' : (m.role ? `<span class="role">${esc(m.role)}</span>` : '')}
        <span class="time">${timeStr(m.ts)}</span>
      </div>
      <div class="bubble">${m.quote ? `<div class="quote"><b>${esc(m.quote.name)}</b>${esc(String(m.quote.text).slice(0, 60))}${String(m.quote.text).length > 60 ? '…' : ''}</div>` : ''}${fmt(m.text)}${m.streaming ? '<span class="stream-caret"></span>' : ''}</div>
    </div>
  </div>`;
}

function summaryCardHtml(s) {
  if (!s) return '';
  const actions = (s.actionItems || []).map((a, i) => `<div class="action-item">
      <span class="num">${i + 1}</span>
      <span class="task">${esc(a.task)} ${a.priority === 'high' ? '<span class="prio">우선</span>' : ''}</span>
      ${a.owner || a.deadline ? `<span class="who">${esc([a.owner, a.deadline].filter(Boolean).join(' · '))}</span>` : ''}
    </div>`).join('');
  const list = (arr) => (arr || []).length ? `<ul>${arr.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '<ul><li>없음</li></ul>';
  return `<div class="summary-card">
    <div class="sc-head">
      <span class="sc-icon">📋</span>
      <div><h3>회의 정리 — ${esc(s.title || '요약')}</h3>
        <div style="font-size:11px;color:var(--text-3);margin-top:2px">사회자 · ${s.demo ? '체험 모드 요약' : 'AI 요약'}</div></div>
      <span class="sc-status">${esc(s.status || '요약')}</span>
    </div>
    <div class="sc-body">
      <div class="sc-summary">${fmt(s.summary || '')}</div>
      <div class="sc-grid">
        <div class="sc-block"><h4>합의된 것</h4>${list(s.agreements)}</div>
        <div class="sc-block"><h4>남은 쟁점</h4>${list(s.disagreements)}</div>
      </div>
      ${actions ? `<div class="sc-block"><h4>액션아이템</h4><div class="actions-list">${actions}</div></div>` : ''}
      ${(s.risks || []).length ? `<div class="sc-block"><h4>주의할 점</h4>${list(s.risks)}</div>` : ''}
      ${s.recommendation ? `<div class="sc-block"><h4>권고</h4><div class="sc-summary" style="font-size:13px">${fmt(s.recommendation)}</div></div>` : ''}
    </div>
    <div class="sc-foot">
      <button data-card="1">🖼️ 결론 카드 저장</button>
      <button data-copy-md="1">📄 마크다운 복사</button>
      <button data-download-md="1">⬇️ .md 저장</button>
      <button data-scroll-top="1">↑ 처음으로</button>
    </div>
  </div>`;
}

let rafPending = null;
function renderMessages() {
  const box = $('#messages');
  if (!state.room) return;
  box.innerHTML = (state.room.messages || []).map(messageHtml).join('');
  bindMessageActions(box);
  if (state.follow) scrollToBottom(true);
  renderHeader();
}
function bindMessageActions(box) {
  $$('[data-retry]', box).forEach(b => b.onclick = async () => {
    const mid = b.dataset.retry;
    const engine = ensureEngine();
    await engine.retry(mid);
    renderControl();
  });
  $$('[data-demo-continue]', box).forEach(b => b.onclick = () => {
    state.settings.defaultProvider = 'demo';
    (state.room.members || []).forEach(m => { m.provider = 'demo'; });
    saveSettings();
    toast('체험 모드로 계속합니다');
    const engine = ensureEngine();
    engine.resume();
    engine.run();
    renderControl();
  });
  $$('[data-card]', box).forEach(b => b.onclick = () => downloadSummaryCard());
  $$('[data-copy-md]', box).forEach(b => b.onclick = () => copyMarkdown());
  $$('[data-download-md]', box).forEach(b => b.onclick = () => downloadMarkdown());
  $$('[data-scroll-top]', box).forEach(b => b.onclick = () => $('#chatScroll').scrollTo({ top: 0, behavior: 'smooth' }));
}

function isNearBottom() {
  const el = $('#chatScroll');
  if (!el) return true;
  return el.scrollHeight - el.scrollTop - el.clientHeight < 120;
}
function scrollToBottom(force = false) {
  const el = $('#chatScroll');
  if (!el) return;
  if (force || isNearBottom()) el.scrollTop = el.scrollHeight;
}

function renderTyping() {
  const box = $('#typing');
  const t = state.typing;
  if (!t) { box.classList.add('hidden'); box.innerHTML = ''; return; }
  box.classList.remove('hidden');
  box.innerHTML = `<div class="t-inner"><span>${esc(t.emoji || '🤖')}</span><b style="color:${t.color || 'var(--text)'}">${esc(t.name)}</b> 입력 중 <span class="dots"><i></i><i></i><i></i></span></div>`;
  if (state.follow) scrollToBottom(true);
}

function renderMentionBar() {
  const r = state.room;
  if (!r) return;
  const members = (r.members || []).filter(m => m.active !== false);
  $('#mentionBar').innerHTML = members.map(m =>
    `<button data-mention="${esc(m.name)}">@${esc(m.name)}</button>`
  ).join('') + `<button data-mention-all="1">@전체 토론 재개</button>`;
  $$('#mentionBar button').forEach(b => b.onclick = () => {
    if (b.dataset.mentionAll) { const e = ensureEngine(); e.resume(); e.run(); renderControl(); return; }
    const input = $('#input');
    input.value = (input.value.trim() ? input.value.trim() + ' ' : '') + '@' + b.dataset.mention + ' ';
    input.focus();
  });
}

function updateComposerNote() {
  const r = state.room;
  if (!r) return;
  const live = (r.members || []).some(m => providerReady(m.provider, state.settings.keys));
  let note = live ? 'API 키 사용 중' : '체험 모드 — 미리 설계된 시나리오';
  if (r.status === 'done') note += ' · 보내면 한 라운드 더 진행';
  else if (r.status === 'paused') note += ' · 일시정지 중';
  $('#composerNote').textContent = note;
}

/* ── 엔진 연결 ─────────────────────────────── */
function ensureEngine() {
  if (state.engine && state.room) return state.engine;
  const engine = new DebateEngine(state.room, state.settings, {
    onChange: (room) => {
      persist(room);
      renderRoomList();
      renderHeader();
      renderControl();
      updateComposerNote();
    },
    onMessage: () => { renderMessages(); },
    onTyping: (t) => { state.typing = t; renderTyping(); },
    onStream: ({ id, text, done }) => {
      const el = document.querySelector(`[data-mid="${id}"] .bubble`);
      if (el) {
        const m = state.room.messages.find(x => x.id === id);
        el.innerHTML = (m?.quote ? `<div class="quote"><b>${esc(m.quote.name)}</b>${esc(String(m.quote.text).slice(0, 60))}…</div>` : '') + fmt(text) + (done ? '' : '<span class="stream-caret"></span>');
        if (state.follow) scrollToBottom(true);
      }
      updateComposerNote();
    },
    onError: (err, member) => {
      toast(`${member?.name || '요청'} 실패: ${err.message}`, 'err');
      renderControl();
    },
    onSummary: () => { renderMessages(); renderControl(); }
  });
  state.engine = engine;
  return engine;
}

async function startDebate() {
  if (!state.room) return;
  const engine = ensureEngine();
  if (engine.running) return;
  if (state.room.status === 'done') {
    state.room.rounds = (state.room.currentRound || 0) + 1;
  }
  $('#roomIntro').classList.add('hidden');
  $('#chatScroll').classList.remove('hidden');
  state.follow = true;
  await engine.run();
  renderControl();
}

/* ── 내보내기 ─────────────────────────────── */
function toMarkdown(room) {
  const m = modeOf(room.mode);
  const lines = [];
  lines.push(`# ${room.title || room.topic}`);
  lines.push('');
  lines.push(`- 주제: ${room.topic}`);
  lines.push(`- 진행 방식: ${m.name} (${room.rounds}라운드)`);
  if (room.userConstraints) lines.push(`- 사용 조건: ${room.userConstraints}`);
  lines.push(`- 참가: ${(room.members || []).filter(x => x.active !== false).map(x => `${x.emoji || ''} ${x.name}`).join(', ')}`);
  lines.push(`- 일시: ${new Date(room.createdAt).toLocaleString('ko-KR')}`);
  lines.push('');
  lines.push('## 토론 기록');
  lines.push('');
  let round = 0;
  for (const msg of room.messages || []) {
    if (msg.type === 'round') { lines.push(`### ${msg.text}`); lines.push(''); continue; }
    if (msg.type === 'mid') { lines.push(`> 📝 중간 요약: ${msg.text}`); lines.push(''); continue; }
    if (msg.type === 'summary') continue;
    if (!msg.text) continue;
    if (msg.type === 'user') { lines.push(`**나:** ${msg.text}`); lines.push(''); continue; }
    if (msg.type === 'error') continue;
    if (msg.round && msg.round !== round) { round = msg.round; }
    lines.push(`**${msg.name}**${msg.role ? ` (${msg.role})` : ''}: ${msg.text}`);
    if (msg.quote) lines.push('', `> ↪ ${msg.quote.name}: ${String(msg.quote.text).slice(0, 80)}`);
    lines.push('');
  }
  const s = room.summary;
  if (s) {
    lines.push('## 회의 정리');
    lines.push('');
    lines.push(`상태: ${s.status}`);
    lines.push('');
    lines.push(s.summary || '');
    lines.push('');
    if (s.agreements?.length) { lines.push('### 합의된 것'); s.agreements.forEach(a => lines.push(`- ${a}`)); lines.push(''); }
    if (s.disagreements?.length) { lines.push('### 남은 쟁점'); s.disagreements.forEach(a => lines.push(`- ${a}`)); lines.push(''); }
    if (s.actionItems?.length) { lines.push('### 액션아이템'); s.actionItems.forEach((a, i) => lines.push(`${i + 1}. ${a.task}${a.priority === 'high' ? ' (우선)' : ''}`)); lines.push(''); }
    if (s.risks?.length) { lines.push('### 주의할 점'); s.risks.forEach(a => lines.push(`- ${a}`)); lines.push(''); }
    if (s.recommendation) { lines.push('### 권고'); lines.push(s.recommendation); lines.push(''); }
  }
  lines.push('---');
  lines.push(`AI 단체톡 · ${room.summary?.demo ? '체험 모드 요약' : 'AI 요약'}`);
  return lines.join('\n');
}

async function copyMarkdown() {
  const md = toMarkdown(state.room);
  try {
    await navigator.clipboard.writeText(md);
    toast('회의록을 마크다운으로 복사했습니다', 'ok');
  } catch {
    const ta = document.createElement('textarea');
    ta.value = md; document.body.appendChild(ta); ta.select();
    document.execCommand('copy'); ta.remove();
    toast('회의록을 복사했습니다', 'ok');
  }
}
function download(name, text, type = 'text/plain') {
  const blob = new Blob([text], { type: type + ';charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}
function downloadMarkdown() {
  const safe = (state.room.title || '회의').replace(/[\\/:*?"<>|]/g, ' ').slice(0, 40).trim();
  download(`${safe || 'ai-회의록'}.md`, toMarkdown(state.room), 'text/markdown');
  toast('.md 파일로 저장했습니다', 'ok');
}

/* ── 결론 카드 이미지 (1080×1350 PNG) ───────── */
function drawSummaryCard() {
  const room = state.room, s = room && room.summary;
  if (!room || !s) return null;
  const W = 1080, H = 1350, M = 72;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const x = cv.getContext('2d');
  const g = x.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, '#0a0f1e'); g.addColorStop(.55, '#131b36'); g.addColorStop(1, '#0b1224');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  const glow = x.createRadialGradient(W * .85, 120, 30, W * .85, 120, 560);
  glow.addColorStop(0, 'rgba(99,102,241,.32)'); glow.addColorStop(1, 'rgba(99,102,241,0)');
  x.fillStyle = glow; x.fillRect(0, 0, W, 640);
  const wrap = (text, maxW, maxLines, lh, y0) => {
    const words = String(text || '').replace(/\s+/g, ' ').trim().split(' ');
    let line = '', lines = [];
    for (const w of words) {
      const test = line ? line + ' ' + w : w;
      if (x.measureText(test).width > maxW && line) { lines.push(line); line = w; }
      else line = test;
    }
    if (line) lines.push(line);
    lines = lines.slice(0, maxLines);
    if (lines.length === maxLines && words.length) lines[maxLines - 1] = lines[maxLines - 1].slice(0, -1) + '…';
    lines.forEach((l, i) => x.fillText(l, M, y0 + i * lh));
    return y0 + lines.length * lh;
  };
  x.fillStyle = '#eef2ff';
  x.font = '800 32px Pretendard, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
  x.fillText('AI 단체톡', M, M + 24);
  x.fillStyle = '#93a3c4';
  x.font = '600 22px Pretendard, "Apple SD Gothic Neo", sans-serif';
  x.textAlign = 'right';
  x.fillText(new Date(room.createdAt || Date.now()).toLocaleDateString('ko-KR'), W - M, M + 22);
  x.textAlign = 'left';
  x.fillStyle = 'rgba(129,140,248,.2)';
  x.beginPath(); x.roundRect(M, 150, 210, 50, 25); x.fill();
  x.fillStyle = '#a5b4fc';
  x.font = '800 22px Pretendard, sans-serif';
  x.fillText(s.demo ? '체험 모드 요약' : 'AI 회의 결론', M + 22, 184);
  x.fillStyle = '#ffffff';
  x.font = '900 56px Pretendard, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
  let y = wrap(room.title || room.topic || '회의 정리', W - M * 2, 2, 68, 290);
  x.fillStyle = '#93a3c4';
  x.font = '600 24px Pretendard, sans-serif';
  y += 8;
  const members = (room.members || []).filter(m => m.active !== false).length;
  x.fillText(`${modeOf(room.mode).name} · ${room.rounds}라운드 · ${members}명 참여`, M, y);
  y += 44;
  x.strokeStyle = 'rgba(255,255,255,.12)';
  x.beginPath(); x.moveTo(M, y); x.lineTo(W - M, y); x.stroke();
  y += 34;
  x.fillStyle = '#c7d2fe';
  x.font = '800 26px Pretendard, sans-serif';
  x.fillText('한 줄 결론', M, y);
  y += 46;
  x.fillStyle = '#f4f7ff';
  x.font = '600 32px Pretendard, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
  y = wrap(s.summary || '', W - M * 2, 5, 46, y) + 34;
  const block = (label, items, numbered) => {
    if (!items || !items.length) return;
    if (y > H - 330) return;
    x.fillStyle = '#c7d2fe';
    x.font = '800 26px Pretendard, sans-serif';
    x.fillText(label, M, y); y += 42;
    x.fillStyle = '#e8edf9';
    x.font = '600 26px Pretendard, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
    items.slice(0, 4).forEach((it, i) => {
      if (y > H - 170) return;
      const txt = (numbered ? (i + 1) + '. ' : '• ') + (typeof it === 'string' ? it : it.task) + (typeof it === 'object' && it.priority === 'high' ? ' (우선)' : '');
      const parts = (() => { const ws = txt.split(' '); let ln = '', out = []; for (const w of ws) { const t = ln ? ln + ' ' + w : w; if (x.measureText(t).width > W - M * 2 && ln) { out.push(ln); ln = w; } else ln = t; } if (ln) out.push(ln); return out.slice(0, 2); })();
      parts.forEach((ln, k) => x.fillText(ln, M, y + k * 34));
      y += parts.length * 34 + 8;
    });
    y += 22;
  };
  block('합의된 것', s.agreements, false);
  block('액션아이템', s.actionItems, true);
  x.strokeStyle = 'rgba(255,255,255,.10)';
  x.beginPath(); x.moveTo(M, H - 110); x.lineTo(W - M, H - 110); x.stroke();
  x.fillStyle = '#8b97b2';
  x.font = '500 21px Pretendard, sans-serif';
  x.fillText('여러 AI가 토론한 결과를 정리한 참고용 카드예요 · 실제 AI 응답 여부는 앱에서 확인', M, H - 66);
  x.textAlign = 'right';
  x.fillText('sw391011-png.github.io/aichat', W - M, H - 30);
  x.textAlign = 'left';
  return cv;
}
function downloadSummaryCard() {
  const cv = drawSummaryCard();
  if (!cv) { toast('먼저 회의를 마치고 결론을 정리해 주세요', 'err'); return; }
  try {
    const name = ((state.room.title || 'ai-회의').replace(/[\\/:*?"<>|]/g, ' ').slice(0, 30).trim() || 'ai-회의') + '-결론카드.png';
    cv.toBlob(function (blob) {
      if (!blob) { toast('카드 저장에 실패했어요', 'err'); return; }
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = name;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      toast('결론 카드(1080×1350 PNG)를 저장했습니다', 'ok');
    }, 'image/png');
  } catch (e) { toast('카드 저장에 실패했어요', 'err'); }
}

/* ── 새 회의 모달 ─────────────────────────── */
function openNewModal() {
  state.newMode = 'roundtable';
  state.draftMembers = defaultMembers();
  $('#newTopic').value = '';
  $('#newConstraints').value = '';
  $('#newRounds').value = '3';
  renderNewModes();
  renderNewSuggest();
  renderNewMembers();
  updateNewNote();
  openModal('newModal');
  setTimeout(() => $('#newTopic').focus(), 80);
}

function renderNewSuggest() {
  const tips = topicSuggestions();
  $('#newSuggest').innerHTML = tips.map(t => `<button data-topic="${esc(t.title)}">${esc(t.label)}</button>`).join('');
  $$('#newSuggest button').forEach(b => b.onclick = () => { $('#newTopic').value = b.dataset.topic; });
}

function renderNewModes() {
  $('#newModes').innerHTML = MODES.map(m => `
    <button class="mode-card ${state.newMode === m.key ? 'sel' : ''}" data-mode="${m.key}">
      <span class="m-ico">${m.icon}</span><b>${esc(m.name)}</b><span>${esc(m.short)}</span>
    </button>`).join('');
  $$('#newModes .mode-card').forEach(b => b.onclick = () => { state.newMode = b.dataset.mode; renderNewModes(); updateNewNote(); });
}

function renderNewMembers() {
  const ms = state.draftMembers || [];
  $('#newMembers').innerHTML = ms.map(m => `<span class="mchip"><span class="e">${esc(m.emoji)}</span>${esc(m.name)} <small>${esc(m.role || '')}</small></span>`).join('')
    + `<button class="mchip" id="btnAddInNew" style="border-style:dashed">＋</button>`;
  $('#btnAddInNew')?.addEventListener('click', () => openMembersEditor('draft'));
}

function updateNewNote() {
  const hasKey = Object.keys(state.settings.keys).some(k => providerReady(k, state.settings.keys));
  const rSel = $('#newRounds');
  const rN = rSel ? Number(rSel.value) || 3 : 3;
  $('#newModeNote').textContent = (hasKey
    ? '설정에 저장된 API 키로 실제 AI가 발언합니다. 멤버별로 다른 모델을 지정할 수 있습니다.'
    : '체험 모드로 시작합니다. 설정에서 Gemini·OpenAI·OpenRouter·Groq 키를 넣으면 실제 AI가 발언합니다.')
    + ' 선택한 ' + rN + '라운드로 토론합니다.';
}

async function createFromModal() {
  const topic = $('#newTopic').value.trim();
  if (!topic) { toast('회의 주제를 입력해 주세요', 'err'); $('#newTopic').focus(); return; }
  const room = createRoom({
    topic, mode: state.newMode, rounds: $('#newRounds').value,
    constraints: $('#newConstraints').value.trim(), members: state.draftMembers
  });
  state.rooms.unshift(room);
  await putRoom(structuredClone(room));
  closeModal('newModal');
  renderRoomList();
  openRoom(room.id);
  toast('회의를 만들었습니다. 토론을 시작하세요', 'ok');
}

/* ── 참가자 편집 ───────────────────────────── */
function openMembersEditor(target = 'room') {
  const members = target === 'draft' ? state.draftMembers : (state.room?.members || []);
  state.editing = { target, members: structuredClone(members) };
  renderMemberEditor();
  openModal('membersModal');
}

function renderMemberEditor() {
  const ed = state.editing;
  if (!ed) return;
  const provOpts = ['demo', 'gemini', 'openai', 'openrouter', 'groq'];
  $('#memberEditor').innerHTML = ed.members.map((m, i) => `
    <div class="me-card" data-i="${i}">
      <div class="me-top">
        <input class="me-emoji" value="${esc(m.emoji || '🤖')}" maxlength="4" title="이모지" data-f="emoji">
        <input value="${esc(m.name || '')}" maxlength="12" placeholder="이름" data-f="name">
        <input class="me-role" value="${esc(m.role || '')}" maxlength="16" placeholder="역할" data-f="role">
        <button class="me-del" data-del="${i}" title="삭제">✕</button>
      </div>
      <div class="me-row" style="margin-top:7px">
        <select data-f="provider">
          ${provOpts.map(p => `<option value="${p}" ${ (m.provider || 'demo') === p ? 'selected' : ''}>${esc(PROVIDERS[p].label)}</option>`).join('')}
        </select>
        <input value="${esc(m.model || '')}" placeholder="모델 (예: gemini-2.5-flash)" data-f="model" list="modelPresets">
        <label class="me-switch"><input type="checkbox" data-f="active" ${m.active !== false ? 'checked' : ''}> 참여</label>
      </div>
      <div class="me-more">
        <textarea data-f="system" placeholder="시스템 프롬프트 (이 AI의 관점·원칙)">${esc(m.system || '')}</textarea>
        <input value="${esc(m.tone || '')}" placeholder="말투 (예: 짧고 단호하게)" data-f="tone" maxlength="80">
      </div>
    </div>`).join('');

  $$('#memberEditor .me-card').forEach(card => {
    const i = Number(card.dataset.i);
    $$('[data-f]', card).forEach(inp => {
      inp.oninput = inp.onchange = () => {
        const f = inp.dataset.f;
        if (f === 'active') ed.members[i].active = inp.checked;
        else ed.members[i][f] = inp.value;
      };
    });
    $('[data-del]', card).onclick = () => {
      if (ed.members.length <= 1) { toast('최소 1명의 AI가 필요합니다', 'err'); return; }
      ed.members.splice(i, 1);
      renderMemberEditor();
    };
  });
  $('#btnAddMember').disabled = ed.members.length >= 8;
}

function saveMembers() {
  const ed = state.editing;
  if (!ed) return;
  const members = ed.members.map(m => {
    const p = personaOf(m.personaKey);
    return {
      ...m,
      name: (m.name || '').trim() || p.name,
      emoji: (m.emoji || '').trim() || p.emoji,
      color: m.color || p.color,
      role: (m.role || '').trim() || p.role
    };
  });
  if (!members.length) { toast('AI 멤버가 최소 1명 필요합니다', 'err'); return; }
  if (ed.target === 'draft') {
    state.draftMembers = members;
    renderNewMembers();
  } else {
    state.room.members = members;
    renderHeader(); renderMentionBar(); renderMessages();
    persist(state.room, true);
  }
  closeModal('membersModal');
  toast('참가자를 저장했습니다', 'ok');
}

/* ── 설정 ─────────────────────────────────── */
function openSettings() {
  $('#setSaveKeys').checked = state.settings.saveKeys;
  renderProviders();
  const sel = $('#setDefaultProvider');
  sel.innerHTML = ['demo', 'gemini', 'openai', 'openrouter', 'groq']
    .map(p => `<option value="${p}">${esc(PROVIDERS[p].label)}</option>`).join('');
  sel.value = state.settings.defaultProvider || 'demo';
  $('#setDefaultModel').value = state.settings.models?.[sel.value] || '';
  $('#modelPresets').innerHTML = Object.values(MODEL_PRESETS).flat().map(m => `<option value="${m}">`).join('');
  openModal('settingsModal');
}

function renderProviders() {
  const wrap = $('#providerList');
  wrap.innerHTML = ['gemini', 'openai', 'openrouter', 'groq'].map(p => `
    <div class="prov-row" data-p="${p}">
      <div>
        <div class="pname">${esc(PROVIDERS[p].label)}</div>
        <div style="font-size:10px;color:var(--text-3)">키는 이 브라우저에만</div>
      </div>
      <input type="password" data-key="${p}" value="${esc(state.settings.keys[p] || '')}" placeholder="${esc(PROVIDERS[p].keyHint)}" autocomplete="off" spellcheck="false">
      <button class="btn-secondary" data-test="${p}" style="padding:7px 10px;font-size:11.5px">테스트</button>
    </div>`).join('');

  $$('[data-key]', wrap).forEach(inp => {
    inp.onchange = inp.oninput = () => {
      state.settings.keys[inp.dataset.key] = inp.value.trim();
      if (state.settings.defaultProvider === 'demo' && inp.value.trim()) {
        state.settings.defaultProvider = inp.dataset.key;
        $('#setDefaultProvider').value = inp.dataset.key;
        $('#setDefaultModel').value = state.settings.models?.[inp.dataset.key] || MODEL_PRESETS[inp.dataset.key][0];
        state.settings.models[inp.dataset.key] = $('#setDefaultModel').value;
      }
      saveSettings();
      updateNewNote();
      renderHeader();
    };
  });
  $$('[data-test]', wrap).forEach(btn => {
    btn.onclick = async () => {
      const p = btn.dataset.test;
      const key = state.settings.keys[p];
      const model = state.settings.models?.[p] || MODEL_PRESETS[p][0];
      if (!key) { toast('키를 먼저 입력해 주세요', 'err'); return; }
      btn.disabled = true; btn.textContent = '확인 중';
      try {
        const res = await testProvider(p, key, model);
        toast(`${PROVIDERS[p].label} 연결 성공 ${res.sample ? '· ' + res.sample : ''}`, 'ok');
      } catch (e) {
        toast(`연결 실패: ${e.message}`, 'err');
      } finally {
        btn.disabled = false; btn.textContent = '테스트';
      }
    };
  });
}

async function backupAll() {
  const rooms = await listRooms();
  const payload = {
    app: 'AI 단체톡', version: APP.version, exportedAt: new Date().toISOString(),
    note: 'API 키는 포함되지 않습니다.',
    rooms: rooms.map(r => ({ ...r }))
  };
  download(`ai-단체톡-백업-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(payload, null, 2), 'application/json');
  toast(`${rooms.length}개 회의를 백업했습니다`, 'ok');
}

async function restoreFile(file) {
  try {
    const text = await file.text();
    const data = JSON.parse(text);
    const rooms = Array.isArray(data) ? data : data.rooms;
    if (!Array.isArray(rooms)) throw new Error('rooms 배열이 없습니다');
    let n = 0;
    for (const r of rooms) {
      if (!r || !r.id || !Array.isArray(r.members)) continue;
      await putRoom(r); n++;
    }
    state.rooms = await listRooms();
    renderRoomList();
    toast(`${n}개 회의를 복원했습니다`, 'ok');
  } catch (e) {
    toast('복원 실패: ' + e.message, 'err');
  }
}

/* ── 모달 유틸 ─────────────────────────────── */
function openModal(id) { $('#' + id).classList.remove('hidden'); }
function closeModal(id) { $('#' + id).classList.add('hidden'); }
function closeSidebar() { $('#sidebar').classList.remove('open'); $('#scrim').classList.add('hidden'); }
function openSidebar() { $('#sidebar').classList.add('open'); $('#scrim').classList.remove('hidden'); }

/* ── 입력 ─────────────────────────────────── */
function autoGrow(el) {
  el.style.height = 'auto';
  el.style.height = Math.min(el.scrollHeight, 150) + 'px';
}

async function sendMessage() {
  const input = $('#input');
  const text = input.value.trim();
  if (!text || !state.room) return;
  input.value = ''; autoGrow(input);

  const engine = ensureEngine();
  if (state.room.status === 'idle') {
    // 첫 메시지: 주제에 대한 사용자 발언으로 기록하고 토론 시작
    state.room.messages.push({ id: uid('u'), type: 'user', name: '나', text, ts: Date.now(), round: 1 });
    persist(state.room);
    renderMessages();
    startDebate();
    return;
  }
  engine.interject(text);
  renderMessages();
  if (state.room.status === 'done' || state.room.status === 'stopped') {
    const target = engine.findMention(text);
    if (target) {
      // 종료된 회의에서 @멘션 → 그 AI만 답변
      await engine.replyOnce(target.id);
      renderControl();
      return;
    }
    state.room.rounds = Math.max(1, (state.room.currentRound || 0) + 1);
    state.room.status = 'running';
    renderControl();
    await engine.run();
    renderControl();
  }
}

/* ── 이벤트 바인딩 ─────────────────────────── */
function bindEvents() {
  $('#newRounds') && $('#newRounds').addEventListener('change', updateNewNote);
  $('#btnNew').onclick = openNewModal;
  $('#btnHeroNew').onclick = openNewModal;
  $('#btnCreateRoom').onclick = createFromModal;

  $('#btnTheme').onclick = () => {
    const cur = document.documentElement.getAttribute('data-theme') || 'dark';
    applyTheme(cur === 'dark' ? 'light' : 'dark');
  };
  $('#btnSettings').onclick = openSettings;
  $('#btnMembers').onclick = () => openMembersEditor('room');
  $('#btnEditMembersNew').onclick = () => openMembersEditor('draft');
  $('#btnSaveMembers').onclick = saveMembers;
  $('#btnAddMember').onclick = () => {
    if (!state.editing) return;
    if (state.editing.members.length >= 8) { toast('최대 8명까지 가능합니다', 'err'); return; }
    const base = PERSONAS[state.editing.members.length % 4];
    state.editing.members.push({
      id: uid('mem'), personaKey: base.key, emoji: base.emoji, name: 'AI ' + (state.editing.members.length + 1),
      role: base.role, color: base.color, tone: base.tone, system: base.system,
      provider: state.settings.defaultProvider, model: '', active: true
    });
    renderMemberEditor();
  };

  $('#btnStart').textContent = '토론 시작 ▶';
  $('#btnStart').onclick = startDebate;
  $('#btnIntroEdit').onclick = () => openMembersEditor('room');

  $('#btnPause').onclick = () => {
    if (!state.room) return;
    if (state.room.status === 'paused') {
      const engine = ensureEngine();
      engine.resume();
      if (!engine.running) {
        // 페이지를 다시 열어 엔진이 없는 경우: 멈춘 라운드를 다시 진행
        state.room.currentRound = Math.max(0, (state.room.currentRound || 1) - 1);
        engine.run();
      }
    } else {
      ensureEngine().pause();
    }
    renderControl();
  };
  $('#btnStop').onclick = async () => {
    if (!state.room) return;
    const ok = await confirmDialog('토론을 종료할까요?', '진행 중인 발언을 멈추고 회의를 중단합니다. 기록은 그대로 남습니다.');
    if (!ok) return;
    ensureEngine().stop();
    renderControl();
  };
  $('#btnMid').onclick = () => {
    if (!state.room) return;
    const s = buildMidSummary(state.room);
    state.room.messages.push({ id: uid('mid'), type: 'mid', text: `${s.summary} ${s.point || ''}`, ts: Date.now() });
    persist(state.room);
    renderMessages();
    scrollToBottom(true);
  };

  $('#speedSelect').onchange = (e) => {
    if (!state.room) return;
    state.room.speed = Number(e.target.value) || 1;
    persist(state.room);
    toast(`진행 속도 ${e.target.value}×`);
  };

  $('#btnMenu').onclick = (e) => { e.stopPropagation(); $('#menuPop').hidden = !$('#menuPop').hidden; };
  document.addEventListener('click', (e) => {
    if (!e.target.closest('#menuPop') && !e.target.closest('#btnMenu')) $('#menuPop').hidden = true;
  });
  $('#menuPop').onclick = async (e) => {
    const act = e.target.closest('button')?.dataset.act;
    if (!act) return;
    $('#menuPop').hidden = true;
    if (act === 'export-md') copyMarkdown();
    if (act === 'download-md') downloadMarkdown();
    if (act === 'download-json') {
      download(`${(state.room.title || 'meeting').slice(0, 30)}.json`, JSON.stringify(state.room, null, 2), 'application/json');
      toast('회의 JSON을 저장했습니다', 'ok');
    }
    if (act === 'rename') {
      const name = prompt('회의 제목', state.room.title || '');
      if (name && name.trim()) { state.room.title = name.trim(); persist(state.room, true); renderHeader(); renderRoomList(); }
    }
    if (act === 'members') openMembersEditor('room');
    if (act === 'delete') {
      const ok = await confirmDialog('회의를 삭제할까요?', '이 회의의 기록이 이 브라우저에서 삭제됩니다. 되돌릴 수 없습니다.');
      if (!ok) return;
      const prevRoom = state.room;
  if (state.engine) {
    if (prevRoom && ['running', 'paused'].includes(prevRoom.status)) state.engine.stop();
    state.engine = null;
  }
      await deleteRoom(state.room.id);
      state.rooms = state.rooms.filter(r => r.id !== state.room.id);
      state.room = null;
      $('#roomHeader').classList.add('hidden');
      $('#controlBar').classList.add('hidden');
      $('#chatScroll').classList.add('hidden');
      $('#composer').classList.add('hidden');
      $('#roomIntro').classList.add('hidden');
      $('#emptyState').classList.remove('hidden');
      renderRoomList();
      toast('회의를 삭제했습니다');
    }
  };

  $$('[data-close]').forEach(b => b.onclick = () => closeModal(b.dataset.close));
  $$('.modal').forEach(m => m.addEventListener('click', (e) => { if (e.target === m) closeModal(m.id); }));
  $('#confirmNo').onclick = () => closeConfirm(false);
  $('#confirmYes').onclick = () => closeConfirm(true);

  $('#setSaveKeys').onchange = (e) => { state.settings.saveKeys = e.target.checked; saveSettings(); };
  $('#setDefaultProvider').onchange = (e) => {
    state.settings.defaultProvider = e.target.value;
    const m = state.settings.models?.[e.target.value] || (MODEL_PRESETS[e.target.value]?.[0] || '');
    $('#setDefaultModel').value = m;
    if (e.target.value !== 'demo') state.settings.models[e.target.value] = m;
    saveSettings();
  };
  $('#setDefaultModel').onchange = (e) => {
    const p = state.settings.defaultProvider;
    if (p !== 'demo') { state.settings.models[p] = e.target.value.trim(); saveSettings(); }
  };
  $('#btnBackup').onclick = backupAll;
  $('#btnRestore').onclick = () => $('#fileRestore').click();
  $('#fileRestore').onchange = (e) => { const f = e.target.files?.[0]; if (f) restoreFile(f); e.target.value = ''; };
  $('#btnWipe').onclick = async () => {
    const ok = await confirmDialog('모든 회의를 삭제할까요?', '이 브라우저에 저장된 모든 회의 기록이 삭제됩니다. 먼저 백업을 권장합니다.');
    if (!ok) return;
    await clearRooms();
    state.rooms = []; state.room = null;
    localStorage.removeItem(LS_SETTINGS);
    state.settings = loadSettings();
    $('#settingsModal').classList.add('hidden');
    $('#roomHeader').classList.add('hidden');
    $('#controlBar').classList.add('hidden');
    $('#chatScroll').classList.add('hidden');
    $('#composer').classList.add('hidden');
    $('#roomIntro').classList.add('hidden');
    $('#emptyState').classList.remove('hidden');
    renderRoomList();
    toast('모든 기록을 삭제했습니다');
  };

  $('#input').addEventListener('input', (e) => autoGrow(e.target));
  $('#input').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); sendMessage(); }
  });
  $('#btnSend').onclick = sendMessage;

  $('#btnOpenSidebar').onclick = openSidebar;
  if ($('#btnShowRooms')) $('#btnShowRooms').onclick = openSidebar;
  $('#btnCloseSidebar').onclick = closeSidebar;
  $('#scrim').onclick = closeSidebar;

  $('#roomSearch').oninput = (e) => { state.search = e.target.value; renderRoomList(); };

  $('#chatScroll').addEventListener('scroll', () => {
    const near = isNearBottom();
    state.follow = near;
    $('#btnScrollBottom').classList.toggle('hidden', near);
  });
  $('#btnScrollBottom').onclick = () => scrollToBottom(true);

  window.addEventListener('beforeunload', () => { if (state.room) persist(state.room, true); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      $$('.modal').forEach(m => { if (!m.classList.contains('hidden')) m.classList.add('hidden'); });
      $('#menuPop').hidden = true;
    }
  });
}

/* ── 시작 ─────────────────────────────────── */
async function init() {
  applyTheme(localStorage.getItem(LS_THEME) || 'dark');
  document.body.dataset.build = APP.version;
  bindEvents();
  renderNewModes();
  renderNewSuggest();
  const about = $('#aboutVersion');
  if (about) about.textContent = `${APP.name} v${APP.version} · 정적 웹앱 (GitHub Pages)`;
  state.rooms = await listRooms().catch(() => []);
  renderRoomList();
  renderHeader();

  $('#heroChips').innerHTML = topicSuggestions().slice(0, 4)
    .map(t => `<button data-hero="${esc(t.title)}">${esc(t.label)}</button>`).join('');
  $$('#heroChips button').forEach(b => b.onclick = () => {
    openNewModal();
    $('#newTopic').value = b.dataset.hero;
  });

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
}

init();
