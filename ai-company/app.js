/* AI 회사 — 여러 AI에게 역할을 주고 회의시키는 앱
   - 모든 데이터(직원 설정, 회의 기록, API 키)는 이 브라우저 localStorage에만 저장됩니다.
   - AI 호출은 브라우저에서 각 제공사 API로 직접 보냅니다(BYOK). */
(function () {
  'use strict';

  /* ── 제공사 ───────────────────────────────────────────── */
  const PROVIDERS = {
    claude: {
      label: 'Claude (Anthropic)', short: 'Claude',
      models: ['claude-sonnet-5-5', 'claude-haiku-5-5', 'claude-opus-5-5'],
      keyHint: 'sk-ant-…', keyUrl: 'https://console.anthropic.com/settings/keys'
    },
    openai: {
      label: 'ChatGPT (OpenAI)', short: 'GPT',
      models: ['gpt-6.2-sol', 'gpt-6-luna', 'gpt-6.3-astra'],
      keyHint: 'sk-…', keyUrl: 'https://platform.openai.com/api-keys'
    },
    gemini: {
      label: 'Gemini (Google)', short: 'Gemini',
      models: ['gemini-3.8-flash', 'gemini-3.5-flash-lite', 'gemini-4-argon'],
      keyHint: 'AIza…', keyUrl: 'https://aistudio.google.com/apikey'
    },
    custom: {
      label: '기타 AI (OpenAI 호환)', short: '기타',
      models: ['openai/gpt-6.2-sol', 'google/gemini-3.8-flash', 'anthropic/claude-sonnet-5-5'],
      keyHint: '해당 서비스의 키', keyUrl: ''
    },
    bridge: { label: '내 PC 연결기 (구독 CLI, 자동 대화)', short: 'PC 연결기', models: ['claude', 'codex', 'gemini'] },
    manual: { label: '채팅창 연결 (키 없이, 로그인한 앱)', short: '채팅창', models: ['ChatGPT', 'Gemini', 'Claude', '피클', '뮤즈'] },
    demo: { label: '체험 모드 (키 없이)', short: '체험', models: ['demo'] },
    human: { label: '나 (사장님이 직접 참여)', short: '나', models: [''] }
  };

  const DEFAULT_STAFF = [
    { emoji: '👑', name: '나', title: 'CEO', provider: 'human', model: '',
      role: '회사의 대표. 회의 방향을 잡고, 의견이 갈리면 근거를 비교해 결정한다. 마지막에는 결정 사항과 담당자를 분명히 말한다.' },
    { emoji: '📋', name: '지피티', title: '기획팀장', provider: 'manual', model: 'ChatGPT',
      role: '고객과 시장 관점에서 아이디어를 구체적인 기획안으로 바꾼다. 타깃 고객, 핵심 기능, 차별점을 정리한다.' },
    { emoji: '🛠️', name: '제미나이', title: '개발팀장', provider: 'manual', model: 'Gemini',
      role: '기술적으로 가능한지, 얼마나 걸리는지, 어떤 도구로 만들지 현실적으로 판단한다. 어려운 부분은 더 쉬운 대안을 낸다.' },
    { emoji: '📣', name: '클로드', title: '마케팅팀장', provider: 'manual', model: 'Claude',
      role: '어떻게 알리고 첫 고객을 데려올지 생각한다. 비용이 적게 드는 홍보 방법과 측정할 숫자를 제시한다.' }
  ];

  /* 채팅창 연결: 앱 이름 → 열 주소. q가 있으면 질문을 미리 채워 연다(길면 복사만) */
  const CHAT_APPS = [
    { re: /chat\s*gpt|지피티|openai|gpt/i, url: 'https://chatgpt.com/', q: 'https://chatgpt.com/?q=' },
    { re: /claude|클로드|anthropic/i, url: 'https://claude.ai/new', q: 'https://claude.ai/new?q=' },
    { re: /gemini|제미나이|bard/i, url: 'https://gemini.google.com/app' },
    { re: /muse|뮤즈|meta/i, url: 'https://www.meta.ai/' }
  ];
  const PROVIDER_APP = { claude: 'Claude', openai: 'ChatGPT', gemini: 'Gemini' };
  function chatLink(appName, prompt) {
    const a = CHAT_APPS.find(x => x.re.test(appName || ''));
    if (!a) return null;
    if (a.q) { const u = a.q + encodeURIComponent(prompt); if (u.length < 6000) return { url: u, prefilled: true }; }
    return { url: a.url, prefilled: false };
  }

  /* 회의 방식 (ChatDev의 단계형 협업, MultipleChat의 Collaborate 체인, Symposium의 토론을 참고) */
  const MODES = {
    free: { label: '자유 회의', rule: '- 앞선 발언이 있으면 누군가의 의견을 이름으로 짚고 동의·반박·보완 중 하나를 분명히 한다.\n- 이미 나온 말을 반복하지 말고 새 근거나 제안을 하나 이상 더한다.',
      summary: '- 회의록을 정리한다. 반드시 아래 제목과 순서로, 각 항목은 "- "로 시작하는 짧은 한 줄로 쓴다.\n### 결정 사항\n### 할 일\n(형식: - 담당자: 할 일 (기한))\n### 의견이 갈린 점\n(누가 어떤 입장이었는지)\n### 다음 단계' },
    relay: { label: '릴레이 작업 (초안→검토→완성)', rule: '- 이 회의는 결과물 하나를 함께 만드는 릴레이다. 앞 사람의 최신 결과물을 이어받아 네 역할 관점에서 고치고 보탠다.\n- 먼저 무엇을 바꿨는지 한두 줄로 말하고, 그 아래에 고친 결과물 전체를 다시 쓴다. 첫 발언자라면 초안을 쓴다.',
      summary: '- 아래 제목과 순서로 쓴다.\n### 최종본\n(지금까지의 결과물을 다듬은 완성본 전체)\n### 남은 보완점\n(- 로 시작하는 짧은 줄)\n### 할 일\n(- 담당자: 할 일)' },
    debate: { label: '찬반 토론', rule: '- 이 회의는 찬반 토론이다. 너의 입장은 아래 "토론 입장"을 따른다.\n- 상대편의 가장 강한 주장을 이름으로 짚어 반박하고, 우리 편 근거를 하나 이상 더한다.',
      summary: '- 토론을 판정한다. 너 자신의 입장은 내려놓고 공정하게. 반드시 아래 제목과 순서로, 각 항목은 "- "로 시작하는 짧은 줄로 쓴다.\n### 판정\n(어느 쪽이 더 설득력 있었는지와 이유)\n### 찬성 측 핵심\n### 반대 측 핵심\n### 결정 사항\n### 할 일\n(- 담당자: 할 일)' }
  };

  /* 팀 프리셋 */
  const PRESETS = {
    startup: { label: '스타트업 (기본)', staff: DEFAULT_STAFF },
    content: { label: '콘텐츠 제작팀', staff: [
      { emoji: '📰', name: '편집장', title: '편집장', role: '주제와 방향을 정하고 독자에게 무엇을 줄지 판단한다. 최종 결정을 내린다.' },
      { emoji: '✍️', name: '작가', title: '작가', role: '실제 글이나 대본 초안을 쓴다. 쉬운 말과 구체적인 예시를 쓴다.' },
      { emoji: '🔎', name: '팩트체커', title: '검토자', role: '틀린 정보, 과장, 빠진 근거를 찾아낸다. 고칠 문장을 구체적으로 제안한다.' },
      { emoji: '📱', name: 'SNS', title: 'SNS 담당', role: '제목, 썸네일 문구, 해시태그처럼 사람들이 누르게 만드는 부분을 맡는다.' }] },
    invest: { label: '투자 심사 위원회', staff: [
      { emoji: '⚖️', name: '위원장', title: '심사위원장', role: '양쪽 의견을 듣고 투자할지 말지 조건과 함께 결정한다.' },
      { emoji: '🚀', name: '낙관론자', title: '성장 담당', role: '이 기회가 잘될 이유와 최대 성장 시나리오를 근거와 함께 제시한다.' },
      { emoji: '🧯', name: '비관론자', title: '리스크 담당', role: '망할 수 있는 이유, 숨은 비용, 최악의 시나리오를 따진다.' },
      { emoji: '📊', name: '재무', title: '재무분석가', role: '돈의 흐름을 숫자로 본다. 필요한 돈, 손익분기점, 회수 기간을 추정치임을 밝히고 계산한다.' }] }
  };

  const LENGTHS = { short: '2~3문장(100자 안팎)', normal: '3~5문장(250자 안팎)', long: '6~10문장(500자 안팎)' };

  /* ── 저장소 ───────────────────────────────────────────── */
  const LS = { conf: 'aico_conf_v1', keys: 'aico_keys_v1', logs: 'aico_logs_v1' };
  const load = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; } catch { return d; } };
  const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { alertBox('저장 공간이 부족합니다. 오래된 회의 기록을 지워 주세요.'); } };

  const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
  const clone = o => JSON.parse(JSON.stringify(o));

  let conf = load(LS.conf, null);
  if (!conf) conf = { v: 2, company: { name: '', goal: '' }, staff: DEFAULT_STAFF.map(s => ({ id: uid(), ...s })), customBase: '' };
  /* v2: CEO 자리는 사장님(사용자)이 직접 앉는다 — 예전 기본 CEO(클로드)를 한 번만 바꿔 준다 */
  if (!conf.v) {
    const ceo = conf.staff[0];
    if (ceo && ceo.title === 'CEO' && ceo.name === '클로드') Object.assign(ceo, { name: '나', provider: 'human', model: '' });
    conf.v = 2;
  }
  let keys = load(LS.keys, {});
  let logs = load(LS.logs, []);

  const saveConf = () => save(LS.conf, conf);
  const saveKeys = () => save(LS.keys, keys);
  const saveLogs = () => save(LS.logs, logs);

  /* ── DOM 도우미 ───────────────────────────────────────── */
  const $ = s => document.querySelector(s);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmtText = s => esc(s).replace(/^#{1,4}\s*(.+)$/gm, '<b class="h">$1</b>').replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br>');
  const fmtTime = t => new Date(t).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  function alertBox(msg) { const b = el('div', 'toast', msg); document.body.appendChild(b); setTimeout(() => b.remove(), 3500); }

  function download(name, text, type) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(text instanceof Blob ? text : new Blob([text], { type: type || 'text/plain;charset=utf-8' }));
    a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  /* ── 탭 ───────────────────────────────────────────────── */
  document.querySelectorAll('.tab').forEach(b => b.addEventListener('click', () => showTab(b.dataset.tab)));
  function showTab(name) {
    document.querySelectorAll('.tab').forEach(b => b.classList.toggle('active', b.dataset.tab === name));
    document.querySelectorAll('.panel').forEach(p => p.classList.toggle('active', p.id === 'tab-' + name));
    if (name === 'logs') renderLogs();
    if (name === 'meeting') renderAttendees();
  }

  /* ── 직원·역할 ────────────────────────────────────────── */
  function renderBrand() { $('#brandName').textContent = conf.company.name ? conf.company.name : 'AI 회사'; }

  $('#companyName').value = conf.company.name;
  $('#companyGoal').value = conf.company.goal;
  $('#companyName').addEventListener('input', e => { conf.company.name = e.target.value; saveConf(); renderBrand(); });
  $('#companyGoal').addEventListener('input', e => { conf.company.goal = e.target.value; saveConf(); });

  /* 직원 카드의 버튼 고르기: 누가 말하나 · 무슨 일을 맡나 */
  const WHO = [
    { k: 'human', label: '🙋 나', set: { provider: 'human', model: '' } },
    { k: 'ChatGPT', label: 'ChatGPT', set: { provider: 'manual', model: 'ChatGPT' }, c: '#19a37f' },
    { k: 'Gemini', label: 'Gemini', set: { provider: 'manual', model: 'Gemini' }, c: '#5b7cfa' },
    { k: 'Claude', label: 'Claude', set: { provider: 'manual', model: 'Claude' }, c: '#d97757' },
    { k: '피클', label: '피클', set: { provider: 'manual', model: '피클' }, c: '#7bb342' },
    { k: '뮤즈', label: '뮤즈', set: { provider: 'manual', model: '뮤즈' }, c: '#a06cf0' },
    { k: 'demo', label: '🎭 체험', set: { provider: 'demo', model: 'demo' } }
  ];
  function whoKey(s) {
    if (s.provider === 'human' || s.provider === 'demo') return s.provider;
    const app = s.provider === 'manual' ? s.model : s.provider === 'bridge' ? BRIDGE_APP[s.model] : PROVIDER_APP[s.provider];
    const hit = WHO.find(w => w.set.provider === 'manual' && new RegExp(w.k, 'i').test(String(app || '')));
    return hit ? hit.k : 'etc';
  }
  const NICK = { ChatGPT: '지피티', Gemini: '제미나이', Claude: '클로드', 피클: '피클', 뮤즈: '뮤즈', human: '나', demo: '체험이' };
  const isNick = n => !n || new RegExp('^(' + Object.values(NICK).join('|') + '|새 직원)( ?\\d+)?$').test(n);
  const nickFor = (k, self) => { const base = NICK[k] || '새 직원'; let n = base, i = 2; while (conf.staff.some(x => x !== self && x.name === n)) n = `${base} ${i++}`; return n; };
  const ROLES = [
    { k: 'ceo', emoji: '👑', title: 'CEO', label: '👑 대표', role: '회사의 대표. 회의 방향을 잡고, 의견이 갈리면 근거를 비교해 결정한다. 마지막에는 결정 사항과 담당자를 분명히 말한다.' },
    { k: 'plan', emoji: '📋', title: '기획팀장', label: '📋 기획', role: '고객과 시장 관점에서 아이디어를 구체적인 기획안으로 바꾼다. 타깃 고객, 핵심 기능, 차별점을 정리한다.' },
    { k: 'dev', emoji: '🛠️', title: '개발팀장', label: '🛠️ 개발', role: '기술적으로 가능한지, 얼마나 걸리는지, 어떤 도구로 만들지 현실적으로 판단한다. 어려운 부분은 더 쉬운 대안을 낸다.' },
    { k: 'mkt', emoji: '📣', title: '마케팅팀장', label: '📣 마케팅', role: '어떻게 알리고 첫 고객을 데려올지 생각한다. 비용이 적게 드는 홍보 방법과 측정할 숫자를 제시한다.' },
    { k: 'money', emoji: '💰', title: '재무팀장', label: '💰 돈 계산', role: '비용, 가격, 손익분기점을 숫자로 계산한다. 숫자는 추정이면 추정이라고 밝히고, 가장 돈이 덜 드는 길을 제안한다.' },
    { k: 'risk', emoji: '🔍', title: '검토역', label: '🔍 반대·검토', role: '일부러 허점과 위험을 찾는 역할. 다른 사람 의견의 약한 가정을 짚고, 최악의 경우와 대비책을 말한다. 무조건 반대하지 말고 고칠 점을 제안한다.' },
    { k: 'cs', emoji: '🙋‍♀️', title: '고객 대변인', label: '🙋‍♀️ 고객 입장', role: '처음 써 보는 고객이라고 생각하고 말한다. 헷갈리는 점, 돈을 낼 이유, 불편한 점을 솔직하게 말한다.' },
    { k: 'write', emoji: '✍️', title: '작가', label: '✍️ 글쓰기', role: '회의에서 나온 내용을 읽기 쉬운 글로 정리하고 다듬는다. 제목과 첫 문장을 특히 신경 쓴다.' }
  ];
  const roleKey = s => (ROLES.find(r => r.role === s.role) || ROLES.find(r => r.title === s.title) || {}).k || 'custom';

  function renderStaff() {
    const list = $('#staffList');
    list.innerHTML = '';
    conf.staff.forEach((s, i) => {
      const node = $('#staffTpl').content.firstElementChild.cloneNode(true);
      const q = c => node.querySelector(c);
      q('.emoji').value = s.emoji || '🙂';
      q('.s-name').value = s.name;
      q('.s-title').value = s.title;
      q('.s-role').value = s.role;
      const sel = q('.s-provider');
      Object.entries(PROVIDERS).forEach(([k, p]) => { const o = el('option', null, p.label); o.value = k; sel.appendChild(o); });
      sel.value = s.provider;
      const dl = el('datalist'); dl.id = 'models-' + s.id;
      const fillModels = () => { dl.innerHTML = ''; (PROVIDERS[s.provider]?.models || []).forEach(m => { const o = el('option'); o.value = m; dl.appendChild(o); }); };
      fillModels(); node.appendChild(dl);
      const mi = q('.s-model'); mi.setAttribute('list', dl.id); mi.value = s.model;
      mi.disabled = s.provider === 'demo' || s.provider === 'human';
      if (s.provider === 'human') q('.s-model').closest('label').hidden = true;
      if (s.provider === 'manual') { q('.s-model').closest('label').firstChild.textContent = '연결할 앱 (ChatGPT·Gemini·Claude·피클 등)'; }
      {
        const rs = resolveStaff(s);
        const hint = rs.provider === 'human' ? '회의 때 내 차례에 직접 입력해요.'
          : rs.provider === 'manual' ? `지금: ${rs.app} 채팅창 (키 없이, 로그인한 앱에 붙여넣기)` + (s.provider !== 'manual' ? ' · 이 AI 키가 없어 채팅창으로 대신해요' : '')
          : rs.provider === 'none' ? `⚠️ ${rs.app} 연결 필요 · 「API 키」 탭에서 PC 연결기를 켜거나 키 하나만 넣으면 자동으로 대화해요`
          : rs.provider === 'demo' ? '지금: 체험 모드 (예시 답변)'
          : rs.sub ? `지금: ${rs.app} 연결이 없어 ${rs.sub}가 이 역할로 대신 말해요 (자동)`
          : rs.provider === 'bridge' ? `지금: 내 PC 연결기 · ${rs.model} (로그인한 ${rs.app} 구독으로 자동 대화)`
          : `지금: ${PROVIDERS[rs.provider].short} API · ${rs.model}` + (s.provider === 'manual' ? ' (API 키가 있어 자동 전환)' : '');
        const hp = el('p', 'muted staff-now', hint);
        q('.adv').before(hp);
      }
      {
        const who = q('.s-who'), wk = whoKey(s);
        WHO.forEach(w => {
          const b = el('button', 'chip-btn' + (w.k === wk ? ' on' : ''), w.label); b.type = 'button';
          if (w.c) b.style.setProperty('--c', w.c);
          b.addEventListener('click', () => { Object.assign(s, w.set); if (isNick(s.name)) s.name = nickFor(w.k, s); saveConf(); renderStaff(); renderAttendees(); });
          who.appendChild(b);
        });
        if (wk === 'etc') { const b = el('button', 'chip-btn on', '⚙️ ' + (PROVIDERS[s.provider]?.short || s.provider)); b.type = 'button'; b.onclick = () => { q('.adv').open = true; }; who.appendChild(b); }
        const roles = q('.s-roles'), rk = roleKey(s);
        ROLES.forEach(r => {
          const b = el('button', 'chip-btn' + (r.k === rk ? ' on' : ''), r.label); b.type = 'button';
          b.addEventListener('click', () => { s.title = r.title; s.emoji = r.emoji; s.role = r.role; saveConf(); renderStaff(); renderAttendees(); });
          roles.appendChild(b);
        });
        const cb = el('button', 'chip-btn' + (rk === 'custom' ? ' on' : ''), '✏️ 직접 쓰기'); cb.type = 'button';
        cb.addEventListener('click', () => { q('.adv').open = true; q('.s-role').focus(); });
        roles.appendChild(cb);
        if (wk === 'etc') q('.adv').open = true;
      }
      if (i === 0) node.classList.add('lead');

      const bind = (c, f) => q(c).addEventListener('input', e => { s[f] = e.target.value; saveConf(); });
      bind('.emoji', 'emoji'); bind('.s-name', 'name'); bind('.s-title', 'title'); bind('.s-role', 'role'); bind('.s-model', 'model');
      sel.addEventListener('change', () => {
        s.provider = sel.value; s.model = PROVIDERS[s.provider].models[0]; saveConf(); renderStaff();
      });
      q('.up').addEventListener('click', () => { if (i > 0) { [conf.staff[i - 1], conf.staff[i]] = [conf.staff[i], conf.staff[i - 1]]; saveConf(); renderStaff(); } });
      q('.down').addEventListener('click', () => { if (i < conf.staff.length - 1) { [conf.staff[i + 1], conf.staff[i]] = [conf.staff[i], conf.staff[i + 1]]; saveConf(); renderStaff(); } });
      q('.del').addEventListener('click', () => {
        if (conf.staff.length <= 1) return alertBox('직원은 최소 1명 있어야 합니다.');
        if (!confirm(`${s.name || '이 직원'}을(를) 삭제할까요?`)) return;
        conf.staff.splice(i, 1); saveConf(); renderStaff();
      });
      list.appendChild(node);
    });
  }

  $('#btnAddStaff').addEventListener('click', () => {
    const used = new Set(conf.staff.map(x => roleKey(x)));
    const r = ROLES.find(x => !used.has(x.k)) || ROLES[5];
    const apps = ['Claude', 'ChatGPT', 'Gemini'], app = apps[conf.staff.length % 3];
    conf.staff.push({ id: uid(), emoji: r.emoji, name: nickFor(app), title: r.title, provider: 'manual', model: app, role: r.role });
    saveConf(); renderStaff();
  });
  const presetSel = $('#presetSel');
  Object.entries(PRESETS).forEach(([k, p]) => { const o = el('option', null, p.label); o.value = k; presetSel.appendChild(o); });
  $('#btnPreset').addEventListener('click', () => {
    const p = PRESETS[presetSel.value];
    if (!confirm(`직원을 「${p.label}」 팀으로 바꿀까요? (회의 기록은 그대로입니다)`)) return;
    const cycle = ['human', 'claude', 'openai', 'gemini'];
    const useChat = true; // 연결 방식은 resolveStaff가 키·연결기에 맞춰 자동으로 고른다
    conf.staff = p.staff.map((s, i) => {
      const prov = s.provider || cycle[i % cycle.length];
      const model = prov === 'human' ? '' : (s.model || PROVIDERS[prov].models[0]);
      if (prov === 'human') return { id: uid(), ...s, name: '나', provider: 'human', model: '' };
      return useChat ? { id: uid(), ...s, provider: 'manual', model: PROVIDER_APP[prov] || 'ChatGPT' } : { id: uid(), ...s, provider: prov, model };
    });
    saveConf(); renderStaff();
  });
  $('#btnChatMode').addEventListener('click', () => {
    if (!confirm('모든 AI 직원을 기본 연결(ChatGPT·Gemini·Claude, 연결기·키에 맞춰 자동)로 되돌릴까요?')) return;
    conf.staff.forEach(s => { if (s.provider !== 'manual' && s.provider !== 'human') { s.model = PROVIDER_APP[s.provider] || 'ChatGPT'; s.provider = 'manual'; } });
    saveConf(); renderStaff();
  });
  $('#btnResetStaff').addEventListener('click', () => {
    if (!confirm('직원 목록을 기본 4명으로 되돌릴까요? (회의 기록은 그대로입니다)')) return;
    conf.staff = DEFAULT_STAFF.map(s => ({ id: uid(), ...s })); saveConf(); renderStaff();
  });

  /* ── API 키 ───────────────────────────────────────────── */
  function renderBridge() {
    const box = $('#bridgeCard'); if (!box) return;
    const names = { claude: 'Claude Code', codex: 'Codex (ChatGPT)', gemini: 'Gemini CLI' };
    const on = Object.keys(names).filter(k => bridgeTools[k]);
    box.innerHTML = `<h3>🔌 내 PC 연결기 · 붙여넣기 없이 자동 대화 <span class="pill">추천</span></h3>
      <p class="muted">PC에 로그인해 둔 <b>Claude Code·Codex·Gemini CLI</b>를 이어서, 직원들이 API 키 없이 <b>내 구독으로</b> 서로 자동으로 대화해요. 연결되면 채팅창 직원은 자동으로 연결기로 바뀌어요.</p>
      <ol class="bridge-steps">
        <li><a href="https://nodejs.org/" target="_blank" rel="noopener">Node.js</a>를 설치하고, 쓰고 싶은 CLI에 로그인해 두기 <span class="muted">(claude · codex login · gemini)</span></li>
        <li><a href="bridge/aico-bridge.mjs" download>연결기 파일(aico-bridge.mjs) 받기</a> → 받은 폴더에서 <code>node aico-bridge.mjs</code> 실행</li>
        <li>창에 나온 <b>토큰</b>을 아래에 붙여넣고 「연결 확인」 (크롬이 「로컬 네트워크 접근」을 물으면 허용)</li>
      </ol>
      <div class="row"><label class="grow">연결기 주소<input id="bridgeUrl" value="${esc(bridgeUrl())}"></label>
        <label class="grow">토큰<input id="bridgeToken" type="password" autocomplete="off" value="${esc(keys.bridge || '')}" placeholder="연결기 창의 토큰"></label>
        <button id="bridgeTest" class="primary">연결 확인</button></div>
      <p id="bridgeOut" class="${on.length ? 'vault-on' : 'muted'}">${keys.bridge ? (on.length ? '● 연결됨: ' + on.map(k => names[k]).join(', ') : '아직 확인 안 됨 · 연결기를 켜고 「연결 확인」을 눌러 주세요') : '토큰을 넣으면 연결돼요.'}</p>
      <details class="vault-tree"><summary>폰에서도 쓰려면</summary><p class="muted">PC와 폰에 <a href="https://tailscale.com/download" target="_blank" rel="noopener">Tailscale</a>을 켜고, PC에서 <code>tailscale serve --bg 8787</code>을 실행하세요. 나오는 <code>https://내PC이름….ts.net</code> 주소를 폰의 연결기 주소에 넣고 같은 토큰을 쓰면 돼요. 회의는 PC의 CLI가 하고, 기록은 한 곳에 쌓여요.</p></details>`;
    $('#bridgeUrl').onchange = e => { conf.bridgeUrl = e.target.value.trim(); saveConf(); };
    $('#bridgeToken').onchange = e => { keys.bridge = e.target.value.trim(); saveKeys(); };
    $('#bridgeTest').onclick = async () => {
      conf.bridgeUrl = $('#bridgeUrl').value.trim(); saveConf();
      keys.bridge = $('#bridgeToken').value.trim(); saveKeys();
      const out = $('#bridgeOut'); out.className = 'muted'; out.textContent = '연결기 확인 중…';
      try { await bridgeCheck(true); renderBridge(); alertBox(Object.values(bridgeTools).some(Boolean) ? '🔌 연결기와 이어졌어요.' : '연결은 됐지만 로그인된 CLI가 없어요.'); }
      catch (e) { out.className = 'danger'; out.textContent = '❌ ' + (e.message === 'Failed to fetch' ? '연결기에 닿지 않아요. 연결기 창이 켜져 있는지, 주소가 맞는지 확인해 주세요.' : e.message); }
    };
  }

  function renderKeys() {
    renderBridge();
    const list = $('#keyList');
    list.innerHTML = '';
    ['claude', 'openai', 'gemini', 'custom'].forEach(k => {
      const p = PROVIDERS[k];
      const card = el('div', 'card');
      const h = el('h3', null, p.label);
      card.appendChild(h);
      const row = el('div', 'row');
      const inp = el('input', 'grow'); inp.type = 'password'; inp.placeholder = p.keyHint; inp.value = keys[k] || ''; inp.autocomplete = 'off';
      inp.addEventListener('input', () => { keys[k] = inp.value.trim(); saveKeys(); renderAttendees(); renderStaff(); });
      const show = el('button', 'ghost', '보기'); show.addEventListener('click', () => { inp.type = inp.type === 'password' ? 'text' : 'password'; show.textContent = inp.type === 'password' ? '보기' : '숨기기'; });
      const test = el('button', null, '연결 테스트');
      const out = el('div', 'muted');
      test.addEventListener('click', async () => {
        const model = (conf.staff.find(s => s.provider === k) || {}).model || p.models[0];
        out.textContent = `${model}(으)로 테스트 중…`;
        try {
          const r = await callAI({ provider: k, model }, '짧게 답한다.', '연결 테스트입니다. "연결 성공"이라고만 답하세요.', null);
          out.textContent = '✅ ' + r.slice(0, 60);
        } catch (e) { out.textContent = '❌ ' + e.message; }
      });
      row.append(inp, show, test);
      card.appendChild(row);
      if (p.keyUrl) { const a = el('a', 'muted', '키 발급 페이지 →'); a.href = p.keyUrl; a.target = '_blank'; a.rel = 'noopener'; card.appendChild(a); }
      card.appendChild(out);
      list.appendChild(card);
    });
    $('#customBase').value = conf.customBase || '';
  }
  $('#customBase').addEventListener('input', e => { conf.customBase = e.target.value.trim(); saveConf(); });
  $('#btnClearKeys').addEventListener('click', () => { if (!confirm('저장된 API 키를 모두 지울까요?')) return; keys = {}; saveKeys(); renderKeys(); renderAttendees(); });

  /* ── AI 호출 ──────────────────────────────────────────── */
  async function readErr(res) {
    let d = '';
    try { const j = await res.json(); d = j?.error?.message || j?.message || JSON.stringify(j).slice(0, 200); } catch { d = ''; }
    const hint = res.status === 401 || res.status === 403 ? ' (키를 확인해 주세요)'
      : res.status === 429 ? ' (요청 한도 초과, 잠시 뒤 다시)'
      : res.status === 404 ? ' (모델 이름을 확인해 주세요)' : '';
    return new Error(`HTTP ${res.status} ${d}${hint}`.trim());
  }

  /* 직원이 실제로 어떻게 말할지 정한다.
     - 채팅창 직원: 그 앱(ChatGPT·Gemini·Claude)의 API 키가 있으면 API로, 없으면 채팅창으로
     - API 직원: 키가 없으면 체험 모드 대신 같은 회사의 채팅창으로 */
  /* 내 PC 연결기(bridge/aico-bridge.mjs): 로그인한 CLI로 키 없이 자동 대화 */
  const BRIDGE_TOOL = { openai: 'codex', claude: 'claude', gemini: 'gemini' };
  const BRIDGE_APP = { codex: 'ChatGPT', claude: 'Claude', gemini: 'Gemini' };
  let bridgeTools = load('aico_bridge_tools', {});
  const bridgeUrl = () => (conf.bridgeUrl || 'http://127.0.0.1:8787').replace(/\/$/, '');
  const bridgeHas = t => !!(t && keys.bridge && bridgeTools[t]);
  async function bridgeFetch(path, init) {
    const res = await fetch(bridgeUrl() + path, Object.assign({}, init, { headers: Object.assign({ authorization: 'Bearer ' + (keys.bridge || ''), 'content-type': 'application/json' }, (init || {}).headers) }));
    let j = {}; try { j = await res.json(); } catch {}
    if (!res.ok) throw new Error(j.error || `연결기 응답 오류 HTTP ${res.status}`);
    return j;
  }
  async function bridgeCheck(refresh) {
    if (!keys.bridge) { bridgeTools = {}; return null; }
    try {
      const j = await bridgeFetch('/health' + (refresh ? '?refresh=1' : ''));
      bridgeTools = j.tools || {};
    } catch (e) { bridgeTools = {}; throw e; }
    finally { localStorage.setItem('aico_bridge_tools', JSON.stringify(bridgeTools)); renderAttendees(); renderStaff(); }
    return bridgeTools;
  }

  function appProvider(name) {
    const n = String(name || '');
    if (/chat\s*gpt|지피티|openai|gpt/i.test(n)) return 'openai';
    if (/claude|클로드|anthropic/i.test(n)) return 'claude';
    if (/gemini|제미나이/i.test(n)) return 'gemini';
    return null;
  }
  function resolveStaff(s) {
    const p = s.provider;
    if (p === 'human' || p === 'demo') return { provider: p, model: s.model };
    if (p === 'manual') {
      const ap = appProvider(s.model);
      if (ap && keys[ap]) return { provider: ap, model: s.apiModel || PROVIDERS[ap].models[0], app: s.model };
      if (ap && bridgeHas(BRIDGE_TOOL[ap])) return { provider: 'bridge', model: BRIDGE_TOOL[ap], app: s.model };
      return fallback(s.model);
    }
    if (p === 'bridge') return bridgeHas(s.model) ? { provider: 'bridge', model: s.model, app: BRIDGE_APP[s.model] } : fallback(BRIDGE_APP[s.model] || 'ChatGPT');
    if (p === 'custom') return keys.custom && conf.customBase ? { provider: 'custom', model: s.model } : { provider: 'demo', model: 'demo' };
    if (keys[p]) return { provider: p, model: s.model };
    if (bridgeHas(BRIDGE_TOOL[p])) return { provider: 'bridge', model: BRIDGE_TOOL[p], app: PROVIDER_APP[p] };
    return fallback(PROVIDER_APP[p]);
  }
  /* 그 AI가 연결 안 됐을 때: 연결된 다른 AI가 대신 말한다(자동). 아무것도 없으면 '연결 필요'.
     채팅창 붙여넣기는 사용자가 직접 켠 경우에만 쓴다. */
  function fallback(app) {
    if (conf.substitute !== false) {
      for (const k of ['gemini', 'openai', 'claude']) if (keys[k]) return { provider: k, model: PROVIDERS[k].models[0], app, sub: PROVIDER_APP[k] };
      for (const t of ['claude', 'gemini', 'codex']) if (bridgeHas(t)) return { provider: 'bridge', model: t, app, sub: BRIDGE_APP[t] };
    }
    if (conf.allowPaste) return { provider: 'manual', model: app, app };
    return { provider: 'none', model: '', app };
  }
  const needsSetup = () => conf.staff.some(s => resolveStaff(s).provider === 'none');
  function effectiveProvider(s) { return resolveStaff(s).provider; }

  async function callAI(s, system, user, signal) { return (await callAIx(s, system, user, signal, {})).text; }

  /* 웹 검색 출처는 최대 4개, 중복 주소 제거 */
  function uniqSources(list) {
    const seen = new Set(); const out = [];
    for (const x of list) { if (!x || !x.url || seen.has(x.url)) continue; seen.add(x.url); out.push({ title: (x.title || x.url).slice(0, 80), url: x.url }); if (out.length >= 4) break; }
    return out;
  }

  async function callAIx(s, system, user, signal, opts) {
    const web = !!(opts && opts.web);
    const provider = s.provider;
    if (provider === 'bridge') {
      const j = await bridgeFetch('/chat', { method: 'POST', signal, body: JSON.stringify({ tool: s.model, system, prompt: user }) });
      if (!j.text) throw new Error('연결기에서 빈 응답');
      return { text: j.text, sources: [] };
    }
    const key = keys[provider];
    if (provider !== 'demo' && !key) throw new Error('API 키가 없습니다');

    if (provider === 'claude') {
      const res = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST', signal,
        headers: {
          'content-type': 'application/json', 'x-api-key': key,
          'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true'
        },
        body: JSON.stringify(Object.assign({ model: s.model, max_tokens: web ? 4000 : 1500, system, messages: [{ role: 'user', content: user }] },
          web ? { tools: [{ type: 'web_search_20260318', name: 'web_search', max_uses: 3 }] } : {}))
      });
      if (!res.ok) throw await readErr(res);
      const j = await res.json();
      const content = j.content || [];
      const sources = [];
      content.forEach(c => {
        if (c.type === 'web_search_tool_result' && Array.isArray(c.content)) c.content.forEach(x => sources.push({ title: x.title, url: x.url }));
        if (c.type === 'text' && Array.isArray(c.citations)) c.citations.forEach(x => sources.unshift({ title: x.title, url: x.url }));
      });
      const text = content.filter(c => c.type === 'text').map(c => c.text).join('').trim();
      if (!text) throw new Error('빈 응답');
      return { text, sources: uniqSources(sources) };
    }

    if (provider === 'gemini') {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(s.model)}:generateContent`;
      const res = await fetch(url, {
        method: 'POST', signal,
        headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents: [{ role: 'user', parts: [{ text: user }] }],
          generationConfig: { maxOutputTokens: 4096 },
          ...(web ? { tools: [{ google_search: {} }] } : {})
        })
      });
      if (!res.ok) throw await readErr(res);
      const j = await res.json();
      const cand = j?.candidates?.[0] || {};
      const parts = cand.content?.parts || [];
      const text = parts.filter(p => !p.thought).map(p => p.text || '').join('').trim();
      if (!text) throw new Error('빈 응답 (안전 필터 또는 토큰 한도)');
      const chunks = cand.groundingMetadata?.groundingChunks || [];
      return { text, sources: uniqSources(chunks.map(c => c.web && { title: c.web.title, url: c.web.uri })) };
    }

    if (provider === 'openai' && web) {
      const res = await fetch('https://api.openai.com/v1/responses', {
        method: 'POST', signal,
        headers: { 'content-type': 'application/json', authorization: 'Bearer ' + key },
        body: JSON.stringify({ model: s.model, instructions: system, input: user, tools: [{ type: 'web_search' }], max_output_tokens: 6000 })
      });
      if (!res.ok) throw await readErr(res);
      const j = await res.json();
      let text = ''; const sources = [];
      (j.output || []).forEach(o => {
        if (o.type !== 'message') return;
        (o.content || []).forEach(c => {
          if (c.type === 'output_text') { text += c.text || ''; (c.annotations || []).forEach(a => { if (a.type === 'url_citation') sources.push({ title: a.title, url: a.url }); }); }
        });
      });
      text = text.trim();
      if (!text) throw new Error('빈 응답');
      return { text, sources: uniqSources(sources) };
    }

    if (provider === 'openai' || provider === 'custom') {
      const base = provider === 'openai' ? 'https://api.openai.com/v1' : conf.customBase.replace(/\/+$/, '');
      const body = { model: s.model, messages: [{ role: 'system', content: system }, { role: 'user', content: user }] };
      if (provider === 'openai') body.max_completion_tokens = 4096; else body.max_tokens = 1500;
      const res = await fetch(base + '/chat/completions', {
        method: 'POST', signal,
        headers: { 'content-type': 'application/json', authorization: 'Bearer ' + key },
        body: JSON.stringify(body)
      });
      if (!res.ok) throw await readErr(res);
      const j = await res.json();
      const text = (j?.choices?.[0]?.message?.content || '').trim();
      if (!text) throw new Error('빈 응답');
      return { text, sources: [] };
    }

    throw new Error('알 수 없는 AI: ' + provider);
  }

  /* 체험 모드: 키 없이 흐름을 볼 수 있도록 역할에 맞춘 예시 답변 */
  function demoReply(s, meeting, idx, isSummary) {
    const t = meeting.topic.replace(/[?？.!]+$/, '');
    const prev = meeting.messages.filter(m => m.kind === 'ai' && m.staffId !== s.id).slice(-1)[0];
    const ref = prev ? `${prev.name} ${prev.title}님 말씀처럼, ` : '';
    if (isSummary) {
      const names = meeting.staff.slice(1).map(x => `${x.name}(${x.title})`).join(', ');
      const todo = meeting.staff.slice(1).map(x => `- ${x.name}: ${x.title} 관점의 첫 단계 준비 (이번 주)`).join('\n');
      return `### 결정 사항\n- "${t}" 건은 작게 먼저 시도해 보고 2주 뒤 결과로 다시 판단합니다.\n### 할 일\n${todo || '- 전원: 첫 단계 준비'}\n### 의견이 갈린 점\n- 속도와 비용 중 무엇을 먼저 볼지\n### 다음 단계\n- 2주 뒤 숫자로 결과를 공유합니다.\n\n(체험 모드 예시 답변입니다. 실제 AI로 하려면 채팅창 방식이나 API 키를 쓰세요.)`;
    }
    const title = s.title || '';
    const bank = [
      [/CEO|대표|사장/, [`"${t}"에 대해 오늘은 방향을 하나로 좁혀 보죠. 각자 맡은 분야에서 가장 큰 기회와 가장 큰 걱정을 하나씩 말해 주세요.`, `${ref}좋은 지적입니다. 다만 우리 인원과 시간을 생각하면 한 번에 다 할 수는 없어요. 가장 빨리 검증할 수 있는 것부터 하겠습니다.`]],
      [/기획|PM|전략/, [`${ref}고객 입장에서 보면 "${t}"의 핵심은 누가 왜 쓰느냐입니다. 타깃을 한 문장으로 정하고, 기능은 3개 이하로 줄이자고 제안합니다.`, `${ref}기획안을 이렇게 정리할게요. 1) 타깃 고객 2) 꼭 필요한 기능 3개 3) 경쟁 서비스와 다른 점 하나.`]],
      [/개발|CTO|엔지니어|기술/, [`${ref}기술적으로는 가능합니다. 처음엔 이미 있는 도구를 조합해 1~2주 안에 시제품을 만들고, 반응을 보고 제대로 만드는 게 안전합니다.`, `${ref}그 기능은 생각보다 시간이 걸립니다. 첫 버전에서는 빼고, 수동으로 처리하는 방식으로 먼저 확인해 보죠.`]],
      [/마케팅|홍보|영업|세일즈/, [`${ref}홍보는 돈을 쓰기 전에 커뮤니티와 지인 10명에게 먼저 보여 주는 걸 추천합니다. 반응률을 숫자로 재면 다음 결정이 쉬워져요.`, `${ref}첫 고객 목표를 정하죠. 2주 안에 방문자 100명, 가입 10명. 이 숫자가 안 나오면 메시지를 바꿉니다.`]]
    ];
    const hit = bank.find(([re]) => re.test(title));
    const lines = hit ? hit[1] : [`${ref}${title || '제'} 입장에서 "${t}"는 해볼 만하다고 봅니다. 다만 비용과 시간을 먼저 숫자로 적어 보고 정하면 좋겠습니다.`, `${ref}제 분야에서 보탤 점은, 작은 실험으로 먼저 확인하자는 것입니다.`];
    return lines[idx % lines.length] + '\n\n(체험 모드 예시 답변)';
  }

  /* ── 회의 진행 ────────────────────────────────────────── */
  let current = null;      // 진행 중이거나 열려 있는 회의
  let running = false;
  let ctrl = null;
  let pendingOwner = [];

  function renderAttendees() {
    const box = $('#attendees');
    box.innerHTML = '참석자: ' + conf.staff.map(s => {
      const r = resolveStaff(s); const p = r.provider;
      const tag = p === 'human' ? '직접 참여' : p === 'demo' ? '체험' : p === 'manual' ? `${r.app || '직접'} 채팅창` : p === 'none' ? `${r.app} · 연결 필요` : r.sub ? `${r.sub}가 대신 · 자동` : p === 'bridge' ? `${r.app} · PC 자동` : `${PROVIDERS[p].short} API`;
      return `<span class="chip">${esc(s.emoji || '')} ${esc(s.name)} <small>${esc(s.title)} · ${esc(tag)}</small></span>`;
    }).join(' ');
    const demoCount = conf.staff.filter(s => effectiveProvider(s) === 'demo').length;
    if (needsSetup()) box.innerHTML += `<br><span class="muted">연결된 AI가 아직 없어요. 「회의 시작」을 누르면 무료 Gemini 키나 PC 연결기로 1분 만에 켜는 방법이 나와요.</span>`;
    else if (demoCount) box.innerHTML += `<br><span class="muted">${demoCount}명은 체험 모드(예시 답변)로 말해요. 「직원·역할」에서 채팅창 방식으로 바꾸면 실제 AI가 답해요.</span>`;
    else if (conf.staff.some(s => effectiveProvider(s) === 'manual')) box.innerHTML += `<br><span class="muted">채팅창 직원 차례가 오면 질문이 복사되고 그 AI 창이 열려요. 로그인한 ChatGPT·Gemini·Claude를 쓰니 API 요금이 없어요. 「API 키」를 넣으면 그 AI는 자동으로 API로 답해요.</span>`;
    renderCost();
    officeSync();
  }

  function systemPrompt(s, meeting, isSummary) {
    const c = meeting.company;
    const others = meeting.staff.filter(x => x.id !== s.id).map(x => `${x.name}(${x.title})`).join(', ');
    const mode = MODES[meeting.mode] || MODES.free;
    return [
      `너는 "${c.name || 'AI 회사'}"의 ${s.title} "${s.name}"이다.`,
      c.goal ? `회사 소개: ${c.goal}` : '',
      `너의 역할: ${s.role}`,
      `지금은 사내 회의 중이다. 다른 참석자: ${others || '없음'}. "사장님"은 이 회사의 주인(사용자)이다.`,
      meeting.staff.filter(x => (x.effective || x.provider) === 'human').map(x => `${x.name}(${x.title})은 AI가 아니라 사장님 본인이다. 사장님의 말과 결정을 가장 무겁게 따른다.`).join(' '),
      '규칙:',
      '- 한국어로, 회의에서 말하듯 자연스럽게 말한다.',
      isSummary ? mode.summary : mode.rule,
      !isSummary && meeting.mode === 'debate' ? `- 토론 입장: **${debateSide(s, meeting)}**` : '',
      !isSummary ? `- 길이: ${meeting.mode === 'relay' ? '변경 설명은 짧게, 결과물은 필요한 만큼' : (LENGTHS[meeting.length] || LENGTHS.normal)}.` : '',
      '- 다른 참석자의 발언을 대신 쓰지 않는다. 자기 이름표("이름:")를 앞에 붙이지 말고 발언 내용만 쓴다.',
      '- 확인하지 않은 수치를 사실처럼 말하지 않는다. 추정이면 추정이라고 말한다.',
      meeting.web && !isSummary ? '- 웹 검색으로 최신 정보를 확인하고, 확인한 사실은 어디서 봤는지 짧게 밝힌다.' : '',
      '- 사장님이 한 말이 있으면 우선적으로 반영한다.',
      meeting.auto ? `- 오늘 사장님은 회의를 지켜보기만 한다. 사장님 답을 기다리지 말고 너희끼리 서로의 발언을 이어받아 결론까지 낸다.${isSummary ? ' 너는 오늘 회의의 진행·정리를 맡았다.' : ''}` : '',
      vaultMemoText(s, meeting)
    ].filter(Boolean).join('\n');
  }

  function debateSide(s, meeting) {
    const i = meeting.staff.findIndex(x => x.id === s.id);
    if (i === 0 && meeting.staff.length > 2) return '사회자 (어느 편도 들지 않고, 양측의 약한 고리를 짚는 질문을 던진다. 판정은 마지막 회의록에서 한다)';
    const k = meeting.staff.length > 2 ? i - 1 : i;
    return k % 2 === 0 ? '찬성' : '반대';
  }

  /* 옵시디언 볼트(vault.js): 회사의 기억을 지시문에 넣고, 결론이 나면 노트로 남긴다 */
  const vaultMem = {};
  function vaultMemoText(s, meeting) {
    const mem = vaultMem[meeting.id]; if (!mem) return '';
    const mine = mem.staff[s.id];
    if (!mem.company && !mine) return '';
    return ['', '회사의 기억 (사장님의 옵시디언 볼트에서 불러옴):', mem.company || '', mine ? `네가 지난 회의에서 한 주장:\n${mine}` : '',
      '- 과거 결정과 할 일을 기억하는 동료처럼 말한다. 관련 있으면 "지난번에 ~로 정했죠"처럼 짚고, 그때와 입장을 바꾸면 이유를 말한다.',
      '- 사장님 노트를 근거로 쓰면 [[노트 이름]]으로 출처를 밝힌다. 기억에 없는 과거 결정을 지어내지 않는다.'].filter(Boolean).join('\n');
  }
  async function vaultLoad(meeting) {
    const V = window.AIVault;
    if (!V || V.state !== 'ready' || !V.opts.useMemory || vaultMem[meeting.id]) return;
    setRunning(true, '🗂️ 볼트에서 회사의 기억을 불러오는 중…');
    try {
      const mem = await V.memory(meeting);
      if (mem) {
        vaultMem[meeting.id] = mem;
        const c = mem.count;
        if (c.decisions || c.todos || c.notes || Object.keys(mem.staff).length)
          appendMsg({ kind: 'round', text: `🗂️ 볼트에서 기억을 불러왔어요 · 지난 결정 ${c.decisions} · 열린 할 일 ${c.todos} · 관련 노트 ${c.notes}${mem.notes.length ? ' (' + mem.notes.map(n => n.path.split('/').pop()).join(', ') + ')' : ''}`, at: Date.now() });
      }
    } catch (e) { alertBox('볼트를 읽지 못했어요: ' + e.message); }
  }
  async function vaultSave(meeting, manual) {
    const V = window.AIVault;
    if (!V || V.state !== 'ready') { if (manual) { showTab('logs'); alertBox('「회의 기록」 탭에서 옵시디언 볼트를 먼저 연결해 주세요.'); } return; }
    if (!manual && !V.opts.autoSave) return;
    try {
      const p = await V.saveMeeting(meeting, conclusionData(meeting));
      alertBox(`🗂️ 옵시디언에 저장했어요: ${p}`);
    } catch (e) { alertBox('볼트에 저장하지 못했어요: ' + e.message); }
  }

  function transcript(meeting) {
    const lines = meeting.messages.filter(m => m.kind !== 'error' && m.kind !== 'conclusion').map(m =>
      m.kind === 'owner' ? `[사장님]: ${m.text}` : m.kind === 'round' ? m.text : m.kind === 'vote' ? (m.choice ? `[사장님 투표] ${m.round}라운드 최고 의견: ${m.choice}` : '') : `[${m.name}(${m.title})${m.liked ? ' ⭐사장님이 좋아함' : ''}]: ${m.text}`);
    let text = lines.filter(Boolean).join('\n\n');
    if (text.length > 14000) text = '…(앞부분 생략)…\n\n' + text.slice(-14000);
    return text;
  }

  function userPrompt(s, meeting, isSummary) {
    const t = transcript(meeting);
    return `회의 안건: ${meeting.topic}\n\n` +
      (t ? `지금까지의 회의 내용:\n${t}\n\n` : '아직 아무도 발언하지 않았다. 네가 첫 발언자다.\n\n') +
      (isSummary ? `이제 ${s.title} ${s.name}로서 회의록을 정리하라.` : `이제 ${s.name}(${s.title}) 차례다. 발언하라.`);
  }

  function snapshotStaff() {
    return conf.staff.map(s => { const r = resolveStaff(s); return { ...clone(s), effective: r.provider, effModel: r.model, app: r.app }; });
  }

  function newMeeting(topic) {
    return {
      id: uid(), topic, createdAt: Date.now(), updatedAt: Date.now(),
      company: clone(conf.company), staff: snapshotStaff(),
      length: $('#length').value, mode: $('#mode').value, web: $('#webOn').checked, auto: $('#autoOn').checked, rounds: 0, messages: []
    };
  }

  function persistMeeting(m) {
    m.updatedAt = Date.now();
    const i = logs.findIndex(x => x.id === m.id);
    if (i >= 0) logs[i] = m; else logs.unshift(m);
    saveLogs();
  }

  function bubble(m, meeting) {
    const wrap = el('div', 'msg ' + m.kind);
    if (m.kind === 'vote') return voteBubble(m, meeting || current, wrap);
    if (m.kind === 'conclusion') return conclusionCard(meeting || current);
    if (m.kind === 'owner') {
      wrap.innerHTML = `<div class="who">🙋 사장님(나)</div><div class="text">${fmtText(m.text)}</div>`;
    } else if (m.kind === 'round') {
      wrap.textContent = m.text;
    } else {
      const ai = m.provider === 'human' ? '직접 참여' : m.provider === 'demo' ? '체험 모드' : m.provider === 'manual' ? `${m.model} 채팅창` : `${PROVIDERS[m.provider]?.short || m.provider} · ${m.model}`;
      wrap.innerHTML = `<div class="who">${esc(m.emoji || '')} <b>${esc(m.name)}</b> <span class="title">${esc(m.title)}</span>${m.summary ? ' <span class="badge">회의록</span>' : ''} <span class="ai">${esc(ai)}</span></div>` +
        `<div class="text">${fmtText(m.text)}</div>`;
      if (m.sources && m.sources.length) {
        const src = el('div', 'sources');
        src.appendChild(el('span', 'muted', '🔎 출처 '));
        m.sources.forEach((x, i) => { const a = el('a', null, `[${i + 1}] ${x.title}`); a.href = x.url; a.target = '_blank'; a.rel = 'noopener'; src.appendChild(a); });
        wrap.appendChild(src);
      }
      if (m.kind === 'ai' && m.provider !== 'human') {
        const like = el('button', 'like' + (m.liked ? ' on' : ''), m.liked ? '⭐ 좋은 의견' : '☆ 좋은 의견');
        like.title = '좋은 의견으로 표시하면 다음 발언과 회의록에서 더 중요하게 다룹니다';
        like.onclick = () => {
          m.liked = !m.liked;
          like.className = 'like' + (m.liked ? ' on' : ''); like.textContent = m.liked ? '⭐ 좋은 의견' : '☆ 좋은 의견';
          const owner = logs.find(x => x.messages.includes(m)); if (owner) persistMeeting(owner);
        };
        wrap.appendChild(like);
      }
    }
    return wrap;
  }

  function renderChat() {
    const chat = $('#chat');
    chat.innerHTML = '';
    current.messages.forEach(m => chat.appendChild(bubble(m, current)));
    $('#chatTitle').textContent = '📌 ' + current.topic;
    chat.scrollTop = chat.scrollHeight;
  }

  function appendMsg(m) {
    current.messages.push(m);
    persistMeeting(current);
    const chat = $('#chat');
    const nearBottom = chat.scrollHeight - chat.scrollTop - chat.clientHeight < 120;
    chat.appendChild(bubble(m, current));
    if (m.kind === 'ai') officeSay(m.staffId, 'talking', m.text);
    else if (m.kind === 'owner') { const me = current.staff.find(x => x.provider === 'human'); if (me) officeSay(me.id, 'talking', m.text); }
    if (nearBottom || m.kind === 'conclusion') chat.scrollTop = chat.scrollHeight;
  }

  function setRunning(on, status) {
    running = on;
    $('#btnStop').disabled = !on;
    $('#btnMore').disabled = on;
    $('#btnNewMeeting').disabled = on;
    $('#chatStatus').textContent = status || '';
    $('#hero').hidden = !$('#chatWrap').hidden;
    officeSync();
  }

  /* 가상 사무실(intro.js) 연결: 회의가 열리면 회의실로 모이고, 발언자에 맞춰 말풍선이 뜬다 */
  let officeFor;
  function officeSync() {
    if (!window.AIOffice) return;
    const inM = !!current && !$('#chatWrap').hidden;
    const key = inM ? current.id : 'conf:' + JSON.stringify(conf.staff.map(s => [s.id, s.name, s.title, s.provider, s.model]));
    if (key !== officeFor) { officeFor = key; window.AIOffice.setStaff(inM ? current.staff : conf.staff, (inM ? current.company : conf.company).name); }
    window.AIOffice.meeting(inM);
  }
  function officeSay(id, st, text) { if (window.AIOffice) window.AIOffice.state(id, st, text); }

  function flushOwner() {
    while (pendingOwner.length) appendMsg({ kind: 'owner', text: pendingOwner.shift(), at: Date.now() });
  }

  /* 직접 붙여넣기: 질문을 복사해 다른 AI 앱(피클 등)에 붙여넣고, 답을 다시 붙여넣는다 */
  function manualTurn(s, system, user, signal) {
    const appName = s.model || 'AI 앱';
    const prompt = `[AI 회사 회의 앱에서 보낸 요청입니다. 아래 설정의 인물로서 이번 발언만 써 주세요.]\n\n${system}\n\n---\n\n${user}`;
    const link = chatLink(appName, prompt);
    const box = el('div', 'msg manual');
    box.innerHTML = `<div class="who">${esc(s.emoji || '')} <b>${esc(s.name)}</b> <span class="title">${esc(s.title)}</span> 차례 · ${esc(appName)}에서 받아 오기</div>` +
      `<ol class="steps"><li>${link ? `「질문 복사 + ${esc(appName)} 열기」를 누르면 새 탭에 ${esc(appName)}가 열려요. ${link.prefilled ? '질문이 미리 채워져 있으니 보내기만 누르세요.' : '입력창에 붙여넣기(Ctrl+V / 길게 눌러 붙여넣기) 하세요.'}` : `「질문 복사」를 누르고 ${esc(appName)}에 붙여넣으세요.`}</li><li>${esc(appName)}의 답을 복사해 아래 칸에 붙여넣고 「넣기」를 누르세요.</li></ol>`;
    const pre = el('textarea', 'mprompt'); pre.readOnly = true; pre.rows = 4; pre.value = prompt;
    const row = el('div', 'row');
    const copy = el('button', 'primary', link ? `질문 복사 + ${appName} 열기` : '질문 복사');
    const copyOnly = el('button', 'ghost', '복사만');
    const ans = el('textarea', 'manswer'); ans.rows = 4; ans.placeholder = `${appName}의 답을 여기에 붙여넣기`;
    const row2 = el('div', 'row');
    const ok = el('button', 'primary', '넣기');
    const skip = el('button', 'ghost', '이번 차례 건너뛰기');
    const paste = el('button', 'paste', '📋 복사한 답 붙여넣기');
    paste.onclick = async () => {
      try {
        const t = (await navigator.clipboard.readText()).trim();
        if (!t) return alertBox('클립보드가 비어 있어요. ' + appName + '의 답을 먼저 복사해 주세요.');
        if (t.startsWith('[AI 회사 회의 앱')) return alertBox('아직 질문이 복사돼 있어요. ' + appName + ' 답을 복사한 뒤 눌러 주세요.');
        ans.value = t; ok.focus(); alertBox('붙여넣었어요. 확인하고 「넣기」를 눌러 주세요.');
      } catch { ans.focus(); alertBox('자동 붙여넣기가 막혀 있어요. 칸을 길게 눌러 붙여넣기 해 주세요.'); }
    };
    row.append(copy); if (link) row.append(copyOnly); row2.append(paste, ok, skip);
    const onBack = () => { if (document.visibilityState === 'visible' && box.isConnected) paste.classList.add('pulse'); };
    document.addEventListener('visibilitychange', onBack);
    box.append(pre, row, ans, row2);
    const chat = $('#chat'); chat.appendChild(box); chat.scrollTop = chat.scrollHeight;
    const doCopy = (btn) => {
      const pr = navigator.clipboard ? navigator.clipboard.writeText(prompt) : Promise.reject(new Error('no clipboard'));
      pr.then(() => { btn.textContent = '복사됨 ✓'; })
        .catch(() => { pre.focus(); pre.select(); alertBox('자동 복사가 안 돼요. 선택된 글을 직접 복사해 주세요.'); });
    };
    copy.onclick = () => {
      doCopy(copy);
      if (link) { const w = window.open(link.url, 'aico_' + appName.replace(/\W/g, '')); if (w) { try { w.opener = null; } catch {} } }
      setTimeout(() => ans.focus({ preventScroll: true }), 300);
    };
    copyOnly.onclick = () => doCopy(copyOnly);
    setRunning(true, `${s.name} 답 기다리는 중 (${appName})`);
    return new Promise((resolve, reject) => {
      const done = v => { document.removeEventListener('visibilitychange', onBack); box.remove(); resolve(v); };
      ok.onclick = () => { const v = ans.value.trim(); if (!v) { ans.focus(); return alertBox('답을 붙여넣어 주세요.'); } done(v); };
      skip.onclick = () => done(null);
      signal.addEventListener('abort', () => { box.remove(); reject(new DOMException('aborted', 'AbortError')); });
    });
  }

  /* 사장님 직접 참여: 내 차례에 직접 쓴다 */
  function humanTurn(s, isSummary, signal) {
    const box = el('div', 'msg manual human');
    box.innerHTML = `<div class="who">${esc(s.emoji || '')} <b>${esc(s.name)}</b> <span class="title">${esc(s.title)}</span> · 내 차례예요</div>` +
      `<p class="steps">${isSummary ? '회의를 마무리해 주세요. 결정 사항과 누가 무엇을 할지 적으면 회의록으로 남아요.' : '지금까지의 의견을 보고 방향을 정하거나, 질문하거나, 지시해 주세요.'}</p>`;
    const ans = el('textarea', 'manswer'); ans.rows = isSummary ? 6 : 4;
    if (isSummary) ans.value = '결정: \n할 일: \n- ';
    ans.placeholder = isSummary ? '예) 결정: A안으로 간다. 기획팀장은 금요일까지 기획안, 개발팀장은 시제품…' : '예) 비용이 제일 걱정이에요. 0원으로 시작할 방법부터 찾아 주세요.';
    const row = el('div', 'row');
    const ok = el('button', 'primary', '말하기');
    const skip = el('button', 'ghost', isSummary ? '회의록 없이 끝내기' : '이번엔 넘어가기');
    row.append(ok, skip);
    box.append(ans, row);
    const chat = $('#chat'); chat.appendChild(box); chat.scrollTop = chat.scrollHeight;
    setTimeout(() => ans.focus({ preventScroll: true }), 50);
    setRunning(true, isSummary ? '사장님이 회의를 마무리할 차례' : '사장님 차례예요');
    ans.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) ok.click(); });
    return new Promise((resolve, reject) => {
      const done = v => { box.remove(); resolve(v); };
      ok.onclick = () => { const v = ans.value.split('\n').filter(l => !/^\s*(-|결정:|할 일:)\s*$/.test(l)).join('\n').trim(); if (!v) { ans.focus(); return alertBox('하실 말을 적어 주세요.'); } done(v); };
      skip.onclick = () => done(null);
      signal.addEventListener('abort', () => { box.remove(); reject(new DOMException('aborted', 'AbortError')); });
    });
  }

  async function speak(s, isSummary) {
    const chat = $('#chat');
    const typing = el('div', 'msg typing', `${s.emoji || ''} ${s.name} ${s.title}이(가) ${isSummary ? '회의록을 정리하는' : '생각하는'} 중…`);
    chat.appendChild(typing); chat.scrollTop = chat.scrollHeight;
    const res = s.effective ? { provider: s.effective, model: s.effModel || s.model, app: s.app } : resolveStaff(s);
    const provider = res.provider;
    officeSay(s.id, provider === 'human' ? 'mine' : provider === 'manual' ? 'waiting' : 'thinking', provider === 'human' ? '음… 내 생각은' : '');
    const idx = current.messages.filter(m => m.staffId === s.id).length;
    try {
      let text, sources = [];
      if (provider === 'demo') {
        await new Promise((r, j) => {
          const t = setTimeout(r, 700 + Math.random() * 700);
          ctrl.signal.addEventListener('abort', () => { clearTimeout(t); j(new DOMException('aborted', 'AbortError')); });
        });
        text = demoReply(s, current, idx, isSummary);
      } else if (provider === 'human') {
        typing.remove();
        text = await humanTurn(s, isSummary, ctrl.signal);
        if (text == null) return true;
      } else if (provider === 'manual') {
        typing.remove();
        text = await manualTurn({ ...s, model: res.app || s.model }, systemPrompt(s, current, isSummary), userPrompt(s, current, isSummary), ctrl.signal);
        if (text == null) return true;
      } else {
        const out = await callAIx({ provider, model: res.model }, systemPrompt(s, current, isSummary), userPrompt(s, current, isSummary), ctrl.signal, { web: current.web && !isSummary && provider !== 'custom' });
        text = out.text; sources = out.sources;
      }
      text = text.replace(new RegExp('^\\[?' + s.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '[^\\]:]*\\]?\\s*:\\s*'), '');
      typing.remove();
      appendMsg({ kind: 'ai', staffId: s.id, emoji: s.emoji, name: s.name, title: s.title, provider, model: provider === 'demo' ? 'demo' : provider === 'manual' ? (res.app || s.model) : res.model, text, sources: sources && sources.length ? sources : undefined, summary: !!isSummary, at: Date.now() });
      return true;
    } catch (e) {
      typing.remove();
      if (e.name === 'AbortError') return false;
      appendMsg({ kind: 'error', staffId: s.id, emoji: '⚠️', name: s.name, title: s.title, provider, model: s.model, text: `${s.name}의 발언을 가져오지 못했습니다: ${e.message}`, at: Date.now() });
      return true;
    }
  }

  /* 자동 대화 켜기 안내: 연결된 AI가 하나도 없을 때 회의 시작 대신 보여 준다 */
  function showSetup() {
    const box = $('#autoSetup'); if (!box) return;
    box.hidden = false;
    box.innerHTML = `<h3>🤖 AI끼리 자동으로 대화하려면, 아래 중 <u>하나만</u> 해 주세요</h3>
      <div class="setup-grid">
        <div class="setup-opt"><b>① 무료 Gemini 키 (1분)</b><p class="muted">Google 계정으로 <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">AI Studio 키 발급</a> → 아래에 붙여넣기. 무료 한도 안에서는 요금이 없어요. 모든 직원이 이 키로 자기 역할을 맡아 대화해요.</p>
          <div class="row"><input id="setupKey" type="password" placeholder="AIza…" autocomplete="off"><button class="primary" id="setupKeySave">저장하고 시작</button></div></div>
        <div class="setup-opt"><b>② 내 PC 연결기 (구독 그대로)</b><p class="muted">PC에 로그인한 Claude Code·Codex·Gemini CLI로 각자 진짜 그 AI가 말해요. 키도 요금도 따로 없어요.</p>
          <button id="setupBridge">연결기 설정하러 가기 →</button></div>
        <div class="setup-opt"><b>③ ChatGPT·Claude API 키</b><p class="muted">이미 키가 있으면 「API 키」 탭에 넣으세요. 쓴 만큼 요금이 나와요.</p>
          <button id="setupKeys">API 키 넣으러 가기 →</button></div>
      </div>
      <p class="muted small-links"><a href="#" id="setupDemo">일단 체험 모드로 구경</a> · <a href="#" id="setupPaste">그래도 채팅창 붙여넣기로 할래요</a></p>`;
    box.scrollIntoView({ behavior: 'smooth', block: 'center' });
    $('#setupKeySave').onclick = () => {
      const v = $('#setupKey').value.trim(); if (!v) return $('#setupKey').focus();
      keys.gemini = v; saveKeys(); conf.substitute = true; saveConf();
      box.hidden = true; renderAttendees(); renderStaff(); renderKeys(); $('#btnStart').click();
    };
    $('#setupBridge').onclick = () => { showTab('keys'); setTimeout(() => $('#bridgeCard').scrollIntoView({ behavior: 'smooth' }), 50); };
    $('#setupKeys').onclick = () => { showTab('keys'); };
    $('#setupDemo').onclick = e => { e.preventDefault(); conf.staff.forEach(x => { if (resolveStaff(x).provider === 'none') { x.provider = 'demo'; x.model = 'demo'; } }); saveConf(); box.hidden = true; renderAttendees(); renderStaff(); };
    $('#setupPaste').onclick = e => { e.preventDefault(); conf.allowPaste = true; saveConf(); box.hidden = true; renderAttendees(); renderStaff(); alertBox('채팅창 붙여넣기를 켰어요. 「회의 시작」을 누르세요.'); };
  }

  /* 나 빼고 회의: 사람 직원은 발언 차례를 건너뛰고, 마무리는 첫 AI 직원이 맡는다 */
  const isHumanStaff = s => (s.effective || resolveStaff(s).provider) === 'human';
  const meetingLead = m => (m.auto ? m.staff.find(x => !isHumanStaff(x)) : null) || m.staff[0];

  async function runRounds(n, withSummary) {
    ctrl = new AbortController();
    try {
      await vaultLoad(current);
      for (let r = 0; r < n; r++) {
        current.rounds += 1;
        appendMsg({ kind: 'round', text: `— ${current.rounds}라운드 —`, at: Date.now() });
        const roundNo = current.rounds;
        for (const s of current.staff) {
          if (ctrl.signal.aborted) return;
          if (current.auto && isHumanStaff(s)) continue;
          flushOwner();
          setRunning(true, `${current.rounds}라운드 · ${s.name} 발언 중`);
          await speak(s, false);
        }
        if (ctrl.signal.aborted) return;
        const speakers = roundSpeakers(current, roundNo);
        if (speakers.length >= 2) appendMsg({ kind: 'vote', round: roundNo, choice: null, at: Date.now() });
      }
      if (withSummary && !ctrl.signal.aborted) {
        flushOwner();
        const lead = meetingLead(current);
        setRunning(true, `${lead.name}이(가) 회의록 정리 중`);
        await speak(lead, true);
        const last = current.messages[current.messages.length - 1];
        if (last && last.summary) { appendMsg({ kind: 'conclusion', at: Date.now() }); vaultSave(current, false); }
      }
    } finally {
      flushOwner();
      setRunning(false, ctrl.signal.aborted ? '멈췄습니다. 「한 라운드 더」로 이어서 할 수 있어요.' : '회의가 끝났습니다. 기록은 「회의 기록」 탭에 저장됐어요.');
    }
  }

  function openMeeting(m) {
    current = m;
    $('#meetingSetup').hidden = true;
    $('#chatWrap').hidden = false;
    renderChat();
    setRunning(false, '');
    showTab('meeting');
  }

  $('#btnStart').addEventListener('click', () => {
    const topic = $('#topic').value.trim();
    if (!topic) { $('#topic').focus(); return alertBox('회의 안건을 입력해 주세요.'); }
    if (!conf.staff.length) return alertBox('직원을 먼저 추가해 주세요.');
    if (needsSetup()) { showSetup(); return; }
    current = newMeeting(topic);
    persistMeeting(current);
    $('#meetingSetup').hidden = true;
    $('#chatWrap').hidden = false;
    renderChat();
    runRounds(parseInt($('#rounds').value, 10), $('#summaryOn').checked);
  });

  $('#btnStop').addEventListener('click', () => { if (ctrl) ctrl.abort(); });
  $('#btnMore').addEventListener('click', () => {
    if (running || !current) return;
    if (needsSetup()) { showSetup(); return; }
    // 이어서 할 때는 지금 직원 설정을 반영한다
    current.staff = snapshotStaff();
    runRounds(1, $('#summaryOn').checked);
  });
  $('#btnNewMeeting').addEventListener('click', () => {
    if (running) return;
    current = null;
    $('#chatWrap').hidden = true;
    $('#meetingSetup').hidden = false;
    $('#hero').hidden = false;
    $('#topic').value = '';
    renderAttendees();
    officeSync();
  });
  $('#interject').addEventListener('submit', e => {
    e.preventDefault();
    const v = $('#ownerMsg').value.trim();
    if (!v || !current) return;
    $('#ownerMsg').value = '';
    if (running) { pendingOwner.push(v); alertBox('다음 발언 전에 전달할게요.'); }
    else appendMsg({ kind: 'owner', text: v, at: Date.now() });
  });

  /* ── 라운드 투표 (Symposium AI의 라운드별 투표 참고) ─────────── */
  function roundSpeakers(meeting, round) {
    const out = []; let inRound = false;
    for (const m of meeting.messages) {
      if (m.kind === 'round') { inRound = m.text.includes(`${round}라운드`); continue; }
      if (inRound && m.kind === 'ai' && !m.summary && m.provider !== 'human' && !out.some(x => x.staffId === m.staffId)) out.push(m);
    }
    return out;
  }

  function voteBubble(m, meeting, wrap) {
    const draw = () => {
      wrap.innerHTML = '';
      const speakers = roundSpeakers(meeting, m.round);
      wrap.appendChild(el('div', 'who', m.choice ? `🗳️ ${m.round}라운드 사장님 투표: ${m.choice} 승!` : `🗳️ ${m.round}라운드 최고 의견은? (누르면 다음 발언과 결론에 반영돼요)`));
      const row = el('div', 'vote-row');
      speakers.forEach(x => {
        const b = el('button', 'vote-btn' + (m.choice === x.name ? ' on' : ''), `${x.emoji || ''} ${x.name}`);
        b.onclick = () => {
          m.choice = m.choice === x.name ? null : x.name;
          const owner = logs.find(l => l.messages.includes(m)); if (owner) persistMeeting(owner);
          draw();
        };
        row.appendChild(b);
      });
      wrap.appendChild(row);
    };
    draw();
    return wrap;
  }

  /* ── 결론 카드 (Roundtable·Yes-Brainer의 요약 카드 참고) ─────────── */
  const KNOWN_HEADS = ['결정 사항', '결정사항', '결정', '할 일', '할일', '담당', '의견이 갈린 점', '갈린 점', '다음 단계', '다음 회의', '판정', '찬성 측 핵심', '반대 측 핵심', '최종본', '남은 보완점'];
  function parseConclusion(text) {
    const secs = []; let cur = null;
    const push = (title) => { cur = { title, items: [] }; secs.push(cur); };
    String(text || '').split('\n').forEach(raw => {
      let line = raw.trim();
      if (!line || /^\(체험 모드/.test(line)) return;
      let h = line.match(/^#{1,4}\s*(.+?)\s*$/) || line.match(/^\*\*(.+?)\*\*\s*[:：]?\s*$/);
      if (h) { push(h[1].replace(/[:：]$/, '').trim()); return; }
      const inl = line.match(/^(?:\*\*)?([가-힣 ]{1,10}?)(?:\*\*)?\s*[:：]\s*(.+)$/);
      if (inl && KNOWN_HEADS.includes(inl[1].trim())) { push(inl[1].trim()); cur.items.push(inl[2].trim()); return; }
      if (!cur) push('결론');
      cur.items.push(line.replace(/^[-•*]\s*/, '').replace(/\*\*(.+?)\*\*/g, '$1'));
    });
    return secs.filter(x => x.items.length);
  }

  function conclusionData(meeting) {
    const sum = [...meeting.messages].reverse().find(x => x.summary);
    if (!sum) return null;
    const votes = {};
    meeting.messages.forEach(x => { if (x.kind === 'vote' && x.choice) votes[x.choice] = (votes[x.choice] || 0) + 1; });
    meeting.messages.forEach(x => { if (x.kind === 'ai' && x.liked) votes[x.name] = (votes[x.name] || 0) + 0.5; });
    const mvp = Object.entries(votes).sort((a, b) => b[1] - a[1])[0];
    return {
      topic: meeting.topic, company: meeting.company?.name || 'AI 회사', date: new Date(meeting.createdAt).toLocaleDateString('ko-KR'),
      mode: (MODES[meeting.mode] || MODES.free).label, by: `${sum.name} ${sum.title}`,
      sections: parseConclusion(sum.text), mvp: mvp ? mvp[0] : null,
      people: meeting.staff.map(s => `${s.emoji || ''}${s.name}`).join(' ')
    };
  }

  function conclusionText(d) {
    return [`📋 회의 결론 — ${d.topic}`, `${d.company} · ${d.date} · ${d.mode}`, '',
      ...d.sections.flatMap(sec => [`【${sec.title}】`, ...sec.items.map(i => `• ${i}`), '']),
      d.mvp ? `🏆 사장님 투표 MVP: ${d.mvp}` : '', `참석: ${d.people}`].filter((x, i, a) => x !== '' || a[i - 1] !== '').join('\n').trim();
  }

  function conclusionCard(meeting) {
    const d = conclusionData(meeting);
    const card = el('div', 'conclusion');
    if (!d) return card;
    card.innerHTML = `<div class="c-head">📋 회의 결론</div><div class="c-topic">${esc(d.topic)}</div>` +
      `<div class="muted">${esc(d.company)} · ${esc(d.date)} · ${esc(d.mode)} · 정리: ${esc(d.by)}</div>` +
      d.sections.map(sec => `<div class="c-sec"><div class="c-title">${esc(sec.title)}</div><ul>${sec.items.map(i => `<li>${esc(i)}</li>`).join('')}</ul></div>`).join('') +
      (d.mvp ? `<div class="c-mvp">🏆 사장님 투표 MVP: <b>${esc(d.mvp)}</b></div>` : '');
    const row = el('div', 'row');
    const img = el('button', 'primary', '🖼️ 이미지로 저장');
    const share = el('button', null, '📤 공유');
    const cp = el('button', 'ghost', '글로 복사');
    img.onclick = async () => { const blob = await cardImage(d); download(`결론-${safeName(d.topic)}.png`, blob, 'image/png'); };
    share.onclick = async () => {
      try {
        const blob = await cardImage(d);
        const file = new File([blob], `결론-${safeName(d.topic)}.png`, { type: 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) await navigator.share({ files: [file], title: `회의 결론 — ${d.topic}`, text: conclusionText(d) });
        else if (navigator.share) await navigator.share({ title: `회의 결론 — ${d.topic}`, text: conclusionText(d) });
        else { await navigator.clipboard.writeText(conclusionText(d)); alertBox('공유 기능이 없는 브라우저라 글로 복사했어요.'); }
      } catch (e) { if (e.name !== 'AbortError') alertBox('공유하지 못했어요: ' + e.message); }
    };
    cp.onclick = async () => { try { await navigator.clipboard.writeText(conclusionText(d)); alertBox('결론을 복사했어요.'); } catch { alertBox('복사하지 못했어요.'); } };
    row.append(img, share, cp);
    card.appendChild(row);
    return card;
  }

  /* 결론을 1080px 폭 이미지 카드로 그린다 */
  function cardImage(d) {
    const W = 1080, P = 72, font = '"Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",sans-serif';
    const c = document.createElement('canvas'); const x = c.getContext('2d');
    const wrap = (text, size, weight, maxW) => {
      x.font = `${weight} ${size}px ${font}`;
      const lines = []; let line = '';
      const fits = t => x.measureText(t).width <= maxW;
      String(text).split(/(\s+)/).forEach(tok => {
        if (!tok) return;
        if (fits(line + tok)) { line += tok; return; }
        if (line.trim()) { lines.push(line.trimEnd()); line = ''; }
        if (/^\s+$/.test(tok)) return;
        for (const ch of tok) { if (!fits(line + ch) && line) { lines.push(line); line = ''; } line += ch; }
      });
      if (line.trim()) lines.push(line.trimEnd());
      return lines;
    };
    const ops = []; let y = P;
    const add = (text, size, weight, color, indent = 0, gap = 0.45) => {
      const lines = wrap(text, size, weight, W - P * 2 - indent);
      lines.forEach(l => { ops.push({ l, size, weight, color, x: P + indent, y: y + size }); y += size * 1.45; });
      y += size * gap;
    };
    add('📋 회의 결론', 34, 700, '#ff8a6a');
    add(d.topic, 54, 800, '#ffffff', 0, 0.3);
    add(`${d.company} · ${d.date} · ${d.mode}`, 26, 400, '#9aa1b2', 0, 1.2);
    d.sections.forEach(sec => {
      add(sec.title, 32, 700, '#ffb199', 0, 0.3);
      sec.items.slice(0, 8).forEach(i => add('• ' + i, 30, 400, '#e8eaf0', 12, 0.15));
      y += 24;
    });
    if (d.mvp) add(`🏆 사장님 투표 MVP: ${d.mvp}`, 32, 700, '#ffd166', 0, 0.8);
    add(`참석 ${d.people}`, 24, 400, '#9aa1b2', 0, 0.3);
    const H = Math.max(1080, Math.ceil(y + 110));
    c.width = W; c.height = H;
    const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#1b1f2a'); g.addColorStop(1, '#111318');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.fillStyle = '#ff6b4a'; x.fillRect(0, 0, W, 10);
    x.textBaseline = 'alphabetic';
    ops.forEach(o => { x.font = `${o.weight} ${o.size}px ${font}`; x.fillStyle = o.color; x.fillText(o.l, o.x, o.y); });
    x.font = `400 24px ${font}`; x.fillStyle = '#6b7385';
    x.fillText('🏢 AI 회사 · sw391011-png.github.io/ai-company', P, H - 48);
    return new Promise(res => c.toBlob(res, 'image/png'));
  }

  /* ── 예시 회의: 설정 없이 바로 구경 ─────────────────────── */
  const SAMPLE = (() => {
    const st = [
      { id: 'x0', emoji: '👑', name: '나', title: 'CEO', provider: 'human', effective: 'human', model: '' },
      { id: 'x1', emoji: '📋', name: '지피티', title: '기획팀장', provider: 'manual', effective: 'manual', model: 'ChatGPT' },
      { id: 'x2', emoji: '🛠️', name: '제미나이', title: '개발팀장', provider: 'manual', effective: 'manual', model: 'Gemini' },
      { id: 'x3', emoji: '📣', name: '클로드', title: '마케팅팀장', provider: 'manual', effective: 'manual', model: 'Claude' }
    ];
    const say = (i, text, extra) => Object.assign({ kind: 'ai', staffId: st[i].id, emoji: st[i].emoji, name: st[i].name, title: st[i].title, provider: st[i].provider, model: st[i].model, text, at: 0 }, extra || {});
    return {
      id: 'sample', sample: true, topic: '1인 회사의 첫 상품, 무엇으로 시작할까?', createdAt: Date.parse('2026-12-14T10:00:00+09:00'), updatedAt: 0,
      company: { name: '토마토 컴퍼니', goal: '혼자 운영하는 작은 회사. 돈을 거의 안 들이고 웹 서비스로 첫 매출을 낸다.' },
      staff: st, mode: 'free', length: 'normal', rounds: 1,
      messages: [
        { kind: 'round', text: '— 1라운드 —' },
        say(0, '예산은 거의 0원이고 저녁 시간에만 일할 수 있어요. 한 달 안에 첫 매출이 나오는 걸로 골라 주세요.'),
        say(1, '사장님 조건이면 "이미 사람들이 돈 내고 있는 문제"를 더 싸고 쉽게 푸는 쪽이 맞습니다. 후보는 ①소상공인 메뉴판·안내문 만들어 주는 템플릿 ②자격증 시험 D-day 학습 플래너 ③중고거래 시세 확인 도구예요. 셋 중 ①이 결제 의사가 가장 확실하다고 봅니다.'),
        say(2, '지피티 팀장님 후보 중 ①은 웹 페이지 하나로 시제품을 1주 안에 만들 수 있어요. 디자인 틀 5개와 PDF 저장만 있으면 됩니다. ③은 시세 데이터를 모으는 게 어렵고 약관 문제도 있어서 첫 상품으로는 빼자고 제안합니다.'),
        say(3, '①에 동의합니다. 다만 홍보는 광고비 대신 동네 가게 사장님 커뮤니티와 지역 카페에 무료 샘플 10장을 먼저 뿌리는 게 좋겠어요. 반응을 숫자로 보면 가격도 정할 수 있습니다. (추정) 무료 10명 중 2명만 유료로 넘어와도 첫 매출이에요.', { liked: true }),
        { kind: 'vote', round: 1, choice: '제미나이' },
        say(0, '### 결정 사항\n- 첫 상품은 소상공인 메뉴판·안내문 템플릿으로 간다\n- 중고거래 시세 도구는 데이터 문제로 보류\n### 할 일\n- 제미나이: 템플릿 5종과 PDF 저장 기능 시제품 (이번 주 일요일)\n- 지피티: 가격표 3단계와 상세 페이지 문구 (금요일)\n- 클로드: 무료 샘플 받을 가게 10곳 모집 (다음 주 수요일)\n### 의견이 갈린 점\n- 가격을 처음부터 받을지(지피티) 무료로 먼저 풀지(클로드)\n### 다음 단계\n- 2주 뒤 유료 전환 수를 보고 가격을 정한다', { summary: true }),
        { kind: 'conclusion' }
      ]
    };
  })();


  /* ── 모델 목록·가격 (models.json에서 읽음, 실패하면 위 기본값) ── */
  let PRICES = {};
  let USD_KRW = 1450;
  async function loadModels() {
    try {
      const res = await fetch('models.json', { cache: 'no-cache' });
      if (!res.ok) return;
      const j = await res.json();
      USD_KRW = j.usdKrw || USD_KRW;
      Object.entries(j.providers || {}).forEach(([k, list]) => {
        if (!PROVIDERS[k] || !Array.isArray(list) || !list.length) return;
        PROVIDERS[k].models = list.map(m => m.id);
        list.forEach(m => { PRICES[m.id] = (m.in != null && m.out != null) ? { in: m.in, out: m.out } : null; });
      });
      let changed = false;
      conf.staff.forEach(st => { const to = j.retired && j.retired[st.model]; if (to) { st.model = to; changed = true; } });
      if (changed) { saveConf(); alertBox('종료된 모델을 새 모델로 바꿨어요.'); }
      renderStaff(); renderAttendees();
    } catch {}
  }

  /* ── 예상 호출 수·비용 ── */
  const OUT_TOKENS = { short: 250, normal: 450, long: 900 };
  function estimateCost() {
    const staff = conf.staff.map(st => ({ st, r: resolveStaff(st) }));
    const rounds = parseInt($('#rounds').value, 10) || 1;
    const out = OUT_TOKENS[$('#length').value] || 450;
    const turns = [];
    const auto = $('#autoOn').checked, act = staff.filter(x => !(auto && x.r.provider === 'human'));
    for (let i = 0; i < rounds; i++) act.forEach(x => turns.push({ ...x, sum: false }));
    const lead = (auto ? act[0] : staff[0]);
    if ($('#summaryOn').checked && lead) turns.push({ ...lead, sum: true });
    let ctx = 0, calls = 0, usd = 0, unknown = new Set(), chat = 0, bridge = 0, need = 0;
    turns.forEach(t => {
      const o = t.sum ? 700 : out;
      const p = t.r.provider;
      if (['claude', 'openai', 'gemini', 'custom'].includes(p)) {
        calls++;
        const input = 700 + Math.min(ctx, 5000);
        const pr = PRICES[t.r.model];
        if (pr) usd += (input * pr.in + o * pr.out) / 1e6;
        else unknown.add(PROVIDERS[p].short);
      } else if (p === 'manual') chat++;
      else if (p === 'bridge') bridge++;
      else if (p === 'none') need++;
      ctx += o;
    });
    return { calls, chat, bridge, need, usd, unknown: [...unknown] };
  }
  function renderCost() {
    const box = $('#costInfo'); if (!box) return;
    const e = estimateCost();
    if (e.need) { box.innerHTML = '⚠️ 아직 연결된 AI가 없어요 · 「회의 시작」을 누르면 1분 만에 켜는 방법을 알려 드려요'; return; }
    const extra = [e.bridge ? `PC 연결기 자동 발언 ${e.bridge}번(구독 사용량)` : '', e.chat ? `채팅창 붙여넣기 ${e.chat}번` : ''].filter(Boolean).join(' · ');
    if (!e.calls) { box.innerHTML = '💸 API 요금 없음' + (extra ? ' · ' + extra : ''); return; }
    const lo = Math.max(1, Math.round(e.usd * USD_KRW)), hi = Math.max(lo + 1, Math.round(e.usd * USD_KRW * 3));
    let t = `💸 API 호출 약 ${e.calls}번 · 예상 ${e.usd ? `${lo.toLocaleString()}~${hi.toLocaleString()}원` : '금액 미확인'}`;
    if (e.unknown.length) t += ` (${e.unknown.join('·')} 요금은 공식 가격표 확인)`;
    if ($('#webOn').checked) t += ' · 웹 검색 요금 별도';
    if (extra) t += ' · ' + extra;
    box.innerHTML = t + `<br><span class="muted">추정치예요. 생각하는 모델은 더 나올 수 있고, 환율 ${USD_KRW.toLocaleString()}원 기준이에요.</span>`;
  }
  ['#rounds', '#length', '#summaryOn', '#webOn', '#autoOn'].forEach(id => $(id).addEventListener('change', renderCost));
  $('#autoOn').checked = conf.autoRun !== false;
  $('#autoOn').addEventListener('change', e => { conf.autoRun = e.target.checked; saveConf(); });

  /* ── 예시 안건 ── */
  const TOPIC_IDEAS = [
    { label: '☕ 카페 창업할까?', topic: '동네에 작은 카페를 창업해도 될까?', mode: 'debate' },
    { label: '📺 유튜브 채널 주제 정하기', topic: '내가 시작할 유튜브 채널 주제를 정해 줘', mode: 'free' },
    { label: '✈️ 여행지 투표', topic: '이번 겨울 3박 4일 여행지, 어디로 갈까?', mode: 'free' },
    { label: '📦 첫 상품 정하기', topic: '1인 회사의 첫 상품, 무엇으로 시작할까?', mode: 'free' },
    { label: '✍️ 회사 소개글 쓰기', topic: '우리 회사 소개글을 세 문단으로 완성해 줘', mode: 'relay' }
  ];
  {
    const box = $('#topicIdeas');
    TOPIC_IDEAS.forEach(x => {
      const b = el('button', 'idea', x.label); b.type = 'button';
      b.onclick = () => { $('#topic').value = x.topic; $('#mode').value = x.mode; renderCost(); $('#topic').focus(); };
      box.appendChild(b);
    });
  }
  /* ── 회의 기록 ────────────────────────────────────────── */
  function toMarkdown(m) {
    const out = [`# ${m.topic}`, '', `- 회사: ${m.company.name || 'AI 회사'}`, `- 일시: ${new Date(m.createdAt).toLocaleString('ko-KR')}`,
      `- 방식: ${(MODES[m.mode] || MODES.free).label}`,
      `- 참석자: ${m.staff.map(s => `${s.name}(${s.title}, ${s.effective === 'human' ? '직접 참여' : s.effective === 'demo' ? '체험' : s.effective === 'manual' ? (s.app || s.model) + ' 채팅창' : (s.effModel || s.model)})`).join(', ')}`, ''];
    m.messages.forEach(x => {
      if (x.kind === 'round') out.push(`## ${x.text.replace(/—/g, '').trim()}`, '');
      else if (x.kind === 'owner') out.push(`**사장님(나)**: ${x.text}`, '');
      else if (x.kind === 'error') out.push(`> ⚠️ ${x.text}`, '');
      else if (x.kind === 'vote') { if (x.choice) out.push(`> 🗳️ ${x.round}라운드 사장님 투표: **${x.choice}**`, ''); }
      else if (x.kind === 'conclusion') { const d = conclusionData(m); if (d) out.push('## 📋 회의 결론', '', ...d.sections.flatMap(sec => [`**${sec.title}**`, ...sec.items.map(i => `- ${i}`), '']), d.mvp ? `🏆 사장님 투표 MVP: **${d.mvp}**` : '', ''); }
      else {
        out.push(`**${x.emoji || ''} ${x.name} (${x.title})**${x.summary ? ' — 회의록' : ''}${x.liked ? ' ⭐' : ''}`, '', x.text, '');
        if (x.sources) out.push('출처: ' + x.sources.map((y, i) => `[${i + 1}] [${y.title}](${y.url})`).join(' '), '');
      }
    });
    return out.join('\n');
  }
  const safeName = s => s.replace(/[\\/:*?"<>|\n]/g, ' ').slice(0, 40).trim() || '회의';

  /* 옵시디언 볼트 연결 카드 (회의 기록 탭) + 회의실 안내 */
  function renderVault() {
    const V = window.AIVault, box = $('#vaultCard'), hint = $('#vaultHint');
    if (!V || !box) return;
    const o = V.opts;
    let html = `<h3>🗂️ 옵시디언 볼트 · 회사의 기억</h3>`;
    if (!V.supported) {
      html += `<p class="muted">이 브라우저는 폴더 연결을 지원하지 않아요. <b>PC의 크롬이나 엣지</b>에서 열면 볼트에 바로 기록돼요. 폰에서는 회의를 연 뒤 「마크다운 저장」으로 받아 볼트에 넣을 수 있어요.</p>`;
    } else if (V.state === 'ready') {
      html += `<p class="vault-on">● <b>${esc(V.name)}</b> 볼트에 연결됨 · <code>${esc(o.base)}/</code> 폴더에 기록해요</p>
        <label class="check"><input type="checkbox" id="vAuto" ${o.autoSave ? 'checked' : ''}> 결론 카드가 나오면 자동 저장 (회의 노트·결정로그·할일·직원 노트)</label>
        <label class="check"><input type="checkbox" id="vMem" ${o.useMemory ? 'checked' : ''}> 회의 때 볼트 기억 불러오기 (지난 결정·열린 할 일·관련 노트·직원별 지난 주장)</label>
        <div class="row"><label class="grow">기록 폴더 이름<input id="vBase" value="${esc(o.base)}"></label><button id="vOff" class="ghost danger">연결 끊기</button></div>`;
    } else {
      html += `<p class="muted">내 옵시디언 볼트 폴더를 연결하면 회의가 끝날 때마다 <b>회의 노트·결정로그·할일·직원 노트</b>가 쌓이고, 다음 회의에서 직원들이 지난 결정을 기억해요. 파일은 이 컴퓨터의 볼트에만 저장되고 어디에도 올라가지 않아요.</p>
        <div class="row"><button class="primary" id="vOn">${V.state === 'need-permission' ? `🔓 ${esc(V.name)} 볼트 다시 연결` : '📂 볼트 폴더 연결'}</button></div>`;
    }
    html += `<details class="vault-tree"><summary>볼트에 이렇게 쌓여요</summary><pre>${esc(o.base)}/
├ 회의/2026-12-15-신상품.md   회의 전문 · 결론 · 속성(참석자·결정)
├ 직원/클로드-마케팅팀장.md    역할 · 말투 · 지난 회의에서 한 주장
└ 회사/결정로그.md · 할일.md   회사의 누적 기억
   회사/할일 보드.md           Dataview·Tasks 플러그인 보드</pre><p class="muted">안건·결정·직원이 [[링크]]로 이어져서 그래프 뷰에 회사의 두뇌가 보여요.</p></details>`;
    box.innerHTML = html;
    const on = $('#vOn'); if (on) on.onclick = async () => { try { await V.connect(); alertBox('볼트를 연결했어요.'); } catch (e) { if (e.name !== 'AbortError') alertBox(e.message); } };
    const off = $('#vOff'); if (off) off.onclick = () => V.disconnect();
    const a = $('#vAuto'); if (a) a.onchange = () => { o.autoSave = a.checked; V.saveOpts(); renderVault(); };
    const mm = $('#vMem'); if (mm) mm.onchange = () => { o.useMemory = mm.checked; V.saveOpts(); renderVault(); };
    const b = $('#vBase'); if (b) b.onchange = () => { o.base = b.value.trim().replace(/[\\/:*?"<>|]/g, '') || 'AI회사'; V.saveOpts(); renderVault(); };
    if (hint) {
      hint.hidden = !(V.state === 'ready' || V.state === 'need-permission');
      hint.innerHTML = V.state === 'ready' ? `🗂️ <b>${esc(V.name)}</b> 볼트 연결됨 · ${o.useMemory ? '지난 결정을 기억하고' : '기억 불러오기 꺼짐'}${o.autoSave ? ', 끝나면 노트로 저장해요' : ''}` : `🗂️ 볼트 권한이 풀렸어요. 「회의 기록」 탭에서 다시 연결해 주세요.`;
    }
  }

  function renderLogs() {
    $('#logView').hidden = true;
    const list = $('#logList');
    list.hidden = false;
    list.innerHTML = '';
    const sampleBtn = el('button', 'card logrow sample');
    sampleBtn.innerHTML = `<b>👀 예시 회의: ${esc(SAMPLE.topic)}</b><span class="muted">설정 없이 결과를 먼저 구경해 보세요 · 결론 카드·투표 포함</span>`;
    sampleBtn.onclick = () => viewLog(SAMPLE);
    list.appendChild(sampleBtn);
    if (!logs.length) { list.appendChild(el('p', 'muted', '아직 내 회의 기록이 없습니다. 회의실에서 회의를 시작해 보세요.')); return; }
    const q = el('input', 'search'); q.type = 'search'; q.placeholder = '기록 검색 (안건·발언 내용)';
    list.appendChild(q);
    const box = el('div');
    list.appendChild(box);
    const draw = () => {
      box.innerHTML = '';
      const term = q.value.trim().toLowerCase();
      logs.filter(m => !term || m.topic.toLowerCase().includes(term) || m.messages.some(x => (x.text || '').toLowerCase().includes(term)))
        .sort((a, b) => b.updatedAt - a.updatedAt)
        .forEach(m => {
          const row = el('button', 'card logrow');
          const n = m.messages.filter(x => x.kind === 'ai').length;
          row.innerHTML = `<b>${esc(m.topic)}</b><span class="muted">${fmtTime(m.createdAt)} · 발언 ${n}개 · ${m.staff.map(s => esc(s.name)).join(', ')}</span>`;
          row.addEventListener('click', () => viewLog(m));
          box.appendChild(row);
        });
    };
    q.addEventListener('input', draw);
    draw();
  }

  function viewLog(m) {
    $('#logList').hidden = true;
    const v = $('#logView');
    v.hidden = false;
    v.innerHTML = '';
    const bar = el('div', 'row');
    const back = el('button', 'ghost', '← 목록');
    const cont = el('button', 'primary', '이어서 회의하기');
    const md = el('button', null, '마크다운 저장');
    const cp = el('button', null, '복사');
    const vs = el('button', null, '🗂️ 옵시디언에 저장');
    vs.onclick = () => vaultSave(m, true);
    const del = el('button', 'ghost danger', '삭제');
    back.onclick = () => { showTab('logs'); };
    cont.onclick = () => { if (running) return alertBox('진행 중인 회의가 끝난 뒤에 열 수 있어요.'); openMeeting(m); };
    md.onclick = () => download(`${safeName(m.topic)}.md`, toMarkdown(m), 'text/markdown;charset=utf-8');
    cp.onclick = async () => { try { await navigator.clipboard.writeText(toMarkdown(m)); alertBox('복사했습니다.'); } catch { alertBox('복사하지 못했습니다.'); } };
    del.onclick = () => {
      if (running && current && current.id === m.id) return alertBox('진행 중인 회의는 삭제할 수 없어요.');
      if (!confirm('이 회의 기록을 삭제할까요?')) return;
      logs = logs.filter(x => x.id !== m.id); saveLogs();
      if (current && current.id === m.id) { current = null; $('#chatWrap').hidden = true; $('#meetingSetup').hidden = false; }
      renderLogs();
    };
    if (m.sample) {
      const tryIt = el('button', 'primary', '이 안건으로 직접 해보기');
      tryIt.onclick = () => { $('#topic').value = m.topic; showTab('meeting'); $('#btnNewMeeting').click(); $('#topic').value = m.topic; $('#topic').focus(); };
      bar.append(back, tryIt, md, cp);
      v.appendChild(bar);
      v.appendChild(el('p', 'notice card', '👀 예시 회의입니다. CEO 자리는 사장님(나)이, 나머지는 로그인한 ChatGPT·Gemini·Claude 채팅창이 맡았어요. API 키 없이 이렇게 진행할 수 있어요.'));
    } else {
      bar.append(back, cont, md, cp, vs, del);
      v.appendChild(bar);
    }
    v.appendChild(el('h2', null, m.topic));
    v.appendChild(el('p', 'muted', `${new Date(m.createdAt).toLocaleString('ko-KR')} · ${m.company.name || 'AI 회사'}`));
    const chat = el('div', 'chat static');
    m.messages.forEach(x => chat.appendChild(bubble(x, m)));
    v.appendChild(chat);
  }

  $('#btnExportAll').addEventListener('click', () => {
    if (!logs.length) return alertBox('저장할 기록이 없습니다.');
    download(`ai-company-기록-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify({ app: 'ai-company', version: 1, conf, logs }, null, 2), 'application/json');
  });
  $('#importFile').addEventListener('change', async e => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    try {
      const j = JSON.parse(await f.text());
      if (!Array.isArray(j.logs)) throw new Error('형식이 다릅니다');
      let added = 0;
      j.logs.forEach(m => { if (m && m.id && Array.isArray(m.messages) && !logs.some(x => x.id === m.id)) { logs.push(m); added++; } });
      saveLogs(); renderLogs(); alertBox(`기록 ${added}개를 불러왔습니다.`);
    } catch (err) { alertBox('불러오지 못했습니다: ' + err.message); }
  });

  const openSample = () => { showTab('logs'); viewLog(SAMPLE); window.scrollTo(0, 0); };
  $('#btnSample').addEventListener('click', openSample);
  $('#heroCard').addEventListener('click', openSample);
  $('#btnIntroSample').addEventListener('click', openSample);
  $('#btnIntro').addEventListener('click', () => { showTab('intro'); window.scrollTo(0, 0); });
  $('#btnIntroStart').addEventListener('click', () => { showTab('meeting'); $('#topic').focus(); });

  /* ── 앱 설치 (PWA) ────────────────────────────────────── */
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }
  let installEvt = null;
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; $('#btnInstall').hidden = false; });
  $('#btnInstall').addEventListener('click', async () => {
    if (!installEvt) return;
    installEvt.prompt();
    try { await installEvt.userChoice; } catch {}
    installEvt = null; $('#btnInstall').hidden = true;
  });
  window.addEventListener('appinstalled', () => { $('#btnInstall').hidden = true; alertBox('앱으로 설치했어요. 홈 화면에서 바로 열 수 있어요.'); });
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) && !window.navigator.standalone;
  if (isIOS) { const h = $('#iosHint'); if (h) h.hidden = false; }

  /* ── 시작 ─────────────────────────────────────────────── */
  saveConf();
  renderBrand();
  renderStaff();
  renderKeys();
  renderAttendees();
  if (window.AIVault) { window.AIVault.onChange(renderVault); renderVault(); }
  $('#btnVault').addEventListener('click', () => { if (current) vaultSave(current, true); });
  setRunning(false, '');
  loadModels();
  if (keys.bridge) bridgeCheck(false).catch(() => {});
  if (!keys.claude && !keys.openai && !keys.gemini) $('#topic').placeholder = '예) 우리 회사 첫 번째 상품으로 무엇을 만들까? (키 없이도 체험 모드로 바로 해볼 수 있어요)';
})();
