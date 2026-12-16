/* AI 회사 — 여러 AI에게 역할을 주고 회의시키는 앱 (v10)
   - 모든 데이터(직원 설정, 회의 기록, API 키, 할 일)는 이 브라우저 localStorage에만 저장됩니다.
   - AI 호출은 브라우저에서 각 제공사 API로 직접 보냅니다(BYOK).
   - v10: 마크다운 렌더·메시지 액션·동시 답변·총괄 종합·@멘션·프로필 카드·할 일 보드·3단 레이아웃·라이트 모드 */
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
    demo: { label: '자동 답변', short: '자동', models: ['demo'] },
    human: { label: '나 (사장님이 직접 참여)', short: '나', models: [''] }
  };

  /* AI별 색 — 한눈에 누가 말하는지 보이게 */
  const AI = {
    openai: { key: 'openai', label: 'ChatGPT', css: 'var(--ai-gpt)', dot: '●' },
    gemini: { key: 'gemini', label: 'Gemini', css: 'var(--ai-gemini)', dot: '✦' },
    claude: { key: 'claude', label: 'Claude', css: 'var(--ai-claude)', dot: '✳' },
    pickle: { key: 'pickle', label: '피클', css: 'var(--ai-pickle)', dot: '●' },
    muse: { key: 'muse', label: '뮤즈', css: 'var(--ai-muse)', dot: '◆' },
    human: { key: 'human', label: '사장님', css: 'var(--ai-human)', dot: '★' },
    demo: { key: 'demo', label: '자동', css: 'var(--ai-demo)', dot: '○' },
    etc: { key: 'etc', label: 'AI', css: 'var(--ai-etc)', dot: '●' }
  };
  function appKey(name) {
    const n = String(name || '');
    if (/chat\s*gpt|지피티|openai|gpt/i.test(n)) return 'openai';
    if (/gemini|제미나이/i.test(n)) return 'gemini';
    if (/claude|클로드|anthropic/i.test(n)) return 'claude';
    if (/피클|pickle/i.test(n)) return 'pickle';
    if (/으악이|뮤즈|muse|meta/i.test(n)) return 'muse';
    return null;
  }
  function aiOf(m) {
    if (!m) return AI.etc;
    if (m.kind === 'owner' || m.provider === 'human') return AI.human;
    const byModel = appKey(m.model);
    if (byModel) return AI[byModel];
    if (m.provider === 'demo') return AI.demo;
    return AI[appKey(m.provider)] || (m.provider === 'openai' ? AI.openai : m.provider === 'gemini' ? AI.gemini : m.provider === 'claude' ? AI.claude : AI.etc);
  }
  const aiColor = m => aiOf(m).css;

  /* 조직 구조 (2026-12-16): 사장님은 나, 직원은 AI, 총괄은 으악이 */
  const DEFAULT_STAFF = [
    { emoji: '👑', name: '나', title: '사장님', provider: 'human', model: '',
      role: '회사의 주인인 사장님. 안건을 내고 최종 결정을 내린다. 직원들은 사장님의 말과 결정을 가장 무겁게 따른다.' },
    { emoji: '🐢', name: '으악이', title: '총괄 CEO', provider: 'manual', model: '뮤즈',
      role: '총괄 CEO. 직원들을 연결하고, 일을 맡기고 지시하고, 결과를 받아 검수한다. 의견이 갈리면 근거를 비교해 사장님께 결정 후보를 정리해 올린다.' },
    { emoji: '🛠️', name: '클로드', title: '제작팀', provider: 'manual', model: 'Claude',
      role: '제작팀. 카드·편집 패키지 같은 결과물을 만들고, 제작과 게시를 협의한다. 완성본 형태로 바로 쓸 수 있게 낸다.' },
    { emoji: '🎬', name: '제미나이', title: '영상팀', provider: 'manual', model: 'Gemini',
      role: '영상팀. 이미지와 영상을 맡고, 장면 영상을 제작한다. 장면 구성과 화면이 내용과 맞는지 확인한다.' },
    { emoji: '🎨', name: '지피티', title: '이미지 보조', provider: 'manual', model: 'ChatGPT',
      role: '이미지 보조. 캐릭터 시트와 캐릭터·이미지 보조를 맡는다. 다른 팀이 쓸 이미지 재료를 준비한다.' }
  ];

  /* 말버릇 — 프로필 카드에 보여 준다 */
  const CATCH = {
    ceo: ['그래서 결론은?', '숫자로 보여 줘', '좋아요, 그걸로 갑시다'],
    boss: ['그래서 결론은?', '숫자로 보여 줘', '좋아요, 그걸로 갑시다'],
    chief: ['연결하고, 맡기고, 검수할게요', '결정 후보로 정리해 올릴게요', '사장님, 이 안 어떠세요?'],
    make: ['카드·편집 패키지로 만들게요', '게시까지 협의하죠', '완성본으로 낼게요'],
    video: ['장면 영상으로 만들게요', '화면이 내용과 맞는지 볼게요', '이미지부터 잡죠'],
    image: ['캐릭터 시트부터 만들게요', '이미지 재료 준비할게요', '보조 이미지 낼게요'],
    plan: ['타깃부터 한 문장으로', '핵심 기능은 3개만', '누가 왜 쓰는지부터'],
    dev: ['1주면 시제품 나와요', '그건 2차로 미루죠', '이미 있는 도구로 합시다'],
    mkt: ['무료 샘플 10곳부터', '첫 고객 목표는 10명', '제목이 반은 먹고 들어가요'],
    money: ['손익분기점부터', '숨은 비용 빼고 다시', '이 숫자는 추정이에요'],
    risk: ['그 가정은 위험해요', '최악의 경우는요?', '근거가 더 필요해요'],
    cs: ['처음 쓰는 사람 입장에선', '이게 왜 필요한지 모르겠어요', '설명이 어려워요'],
    write: ['결론부터 씁시다', '첫 문장이 반이에요', '쉬운 말로 다시'],
    custom: ['제 생각엔요…', '한 가지 보태면', '좋은 지적이에요']
  };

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

  /* 회의 방식 */
  const MODES = {
    free: { label: '자유 회의', rule: '- 앞선 발언이 있으면 누군가의 의견을 이름으로 짚고 동의·반박·보완 중 하나를 분명히 한다.\n- 이미 나온 말을 반복하지 말고 새 근거나 제안을 하나 이상 더한다.',
      summary: '- 회의록을 정리한다. 반드시 아래 제목과 순서로, 각 항목은 "- "로 시작하는 짧은 한 줄로 쓴다.\n### 결정 사항\n### 할 일\n(형식: - 담당자: 할 일 (기한))\n- 할 일은 추상적으로 쓰지 않는다. 「준비」·「검토」·「관점의 첫 단계」 같은 말 금지. 각 항목에 무엇을 만들어 어디에 공유할지(결과물)와 기한을 적는다. 예: - 제작팀: 홍보 글 1편 초안을 작성해 공유 (금요일)\n### 의견이 갈린 점\n(누가 어떤 입장이었는지)\n### 다음 단계' },
    relay: { label: '릴레이 작업 (초안→검토→완성)', rule: '- 이 회의는 결과물 하나를 함께 만드는 릴레이다. 앞 사람의 최신 결과물을 이어받아 네 역할 관점에서 고치고 보탠다.\n- 먼저 무엇을 바꿨는지 한두 줄로 말하고, 그 아래에 고친 결과물 전체를 다시 쓴다. 첫 발언자라면 초안을 쓴다.',
      summary: '- 아래 제목과 순서로 쓴다.\n### 최종본\n(지금까지의 결과물을 다듬은 완성본 전체)\n### 남은 보완점\n(- 로 시작하는 짧은 줄)\n### 할 일\n(- 담당자: 할 일 (기한))\n- 할 일은 추상적으로 쓰지 않는다. 「준비」·「검토」·「관점의 첫 단계」 같은 말 금지. 각 항목에 무엇을 만들어 어디에 공유할지(결과물)와 기한을 적는다. 예: - 제작팀: 홍보 글 1편 초안을 작성해 공유 (금요일)' },
    debate: { label: '찬반 토론', rule: '- 이 회의는 찬반 토론이다. 너의 입장은 아래 "토론 입장"을 따른다.\n- 상대편의 가장 강한 주장을 이름으로 짚어 반박하고, 우리 편 근거를 하나 이상 더한다.',
      summary: '- 토론을 판정한다. 너 자신의 입장은 내려놓고 공정하게. 반드시 아래 제목과 순서로, 각 항목은 "- "로 시작하는 짧은 줄로 쓴다.\n### 판정\n(어느 쪽이 더 설득력 있었는지와 이유)\n### 찬성 측 핵심\n### 반대 측 핵심\n### 결정 사항\n### 할 일\n(- 담당자: 할 일 (기한))\n- 할 일은 추상적으로 쓰지 않는다. 「준비」·「검토」·「관점의 첫 단계」 같은 말 금지. 각 항목에 무엇을 만들어 어디에 공유할지(결과물)와 기한을 적는다. 예: - 제작팀: 홍보 글 1편 초안을 작성해 공유 (금요일)' },
    simul: { label: '동시 답변 (병렬)', rule: '- 이번 라운드는 동시 답변이다. 모든 직원이 같은 질문을 동시에 받는다. 앞선 발언을 기다리지 말고, 네가 맡은 분야의 결론을 바로 내라.\n- 다른 직원과 겹치지 않게 네 담당 영역을 분명히 밝히고, 실행 가능한 제안을 하나 이상 넣는다. 2~4문장으로 짧게.',
      summary: '- 동시에 나온 답변들을 회의록으로 정리한다. 반드시 아래 제목과 순서로, 각 항목은 "- "로 시작하는 짧은 줄로 쓴다.\n### 결정 사항\n### 할 일\n(형식: - 담당자: 할 일 (기한))\n- 할 일은 추상적으로 쓰지 않는다. 「준비」·「검토」·「관점의 첫 단계」 같은 말 금지. 각 항목에 무엇을 만들어 어디에 공유할지(결과물)와 기한을 적는다. 예: - 제작팀: 홍보 글 1편 초안을 작성해 공유 (금요일)\n### 의견이 갈린 점\n### 다음 단계' }
  };

  const CEO_RULES /* 총괄 종합 규칙 (옛 이름 유지) */ = '- 너는 지금 회의를 종합하는 사람이다. 회의록과 별개로, 지금까지 나온 답변을 한 번에 정리한다. 반드시 아래 제목과 순서로, 각 항목은 "- "로 시작하는 짧은 한 줄로 쓴다.\n### 총괄 종합\n(지금까지 답변의 핵심을 2~3문장으로)\n### 서로 다른 의견\n(누가 무엇을 다르게 봤는지)\n### 결정 후보\n(지금 결정할 수 있는 것)\n### 할 일\n(형식: - 담당자: 할 일 (기한))\n- 할 일은 추상적으로 쓰지 않는다. 「준비」·「검토」·「관점의 첫 단계」 같은 말 금지. 각 항목에 무엇을 만들어 어디에 공유할지(결과물)와 기한을 적는다. 예: - 제작팀: 홍보 글 1편 초안을 작성해 공유 (금요일)';

  /* 팀 프리셋 */
  const PRESETS = {
    startup: { label: 'AI 회사 기본 (사장님·총괄 으악이)', staff: DEFAULT_STAFF },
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
  const LS = { conf: 'aico_conf_v1', keys: 'aico_keys_v1', logs: 'aico_logs_v1', todos: 'aico_todos_v1', theme: 'aico_theme', intro: 'aico_intro_seen', sync: 'aico_sync_v1', tomb: 'aico_tomb_v1' };
  const load = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; } catch { return d; } };
  /* 기기 동기화가 저장 변화를 알아챌 수 있게 하는 훅 (동기화 부분에서 채운다) */
  let onLocalChange = null;
  const saveRaw = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const save = (k, v) => {
    try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { alertBox('저장 공간이 부족합니다. 오래된 회의 기록을 지워 주세요.'); }
    if (onLocalChange && (k === LS.conf || k === LS.logs || k === LS.todos)) { try { onLocalChange(k); } catch (e) {} }
  };

  const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
  const clone = o => JSON.parse(JSON.stringify(o));
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  let conf = load(LS.conf, null);
  if (!conf) conf = { v: 2, orgV: 1, company: { name: '', goal: '' }, staff: DEFAULT_STAFF.map(s => ({ id: uid(), ...s })), customBase: '' };
  if (!conf.v) {
    const ceo = conf.staff[0];
    if (ceo && ceo.title === 'CEO' && ceo.name === '클로드') Object.assign(ceo, { name: '나', provider: 'human', model: '' });
    conf.v = 2;
  }

  /* 조직 구조 마이그레이션 (2026-12-16, 한 번만): 폰에 저장된 옛 기본 직책을 새 구조로 옮긴다.
     이름·모델이 옛 기본값과 같고 직책이 옛 기본 직책일 때만 바꾼다. 직접 바꾼 직책은 건드리지 않는다. */
  if (conf && conf.orgV !== 1 && Array.isArray(conf.staff)) {
    const OLD_ORG = [
      { name: '나', title: 'CEO', model: '', to: DEFAULT_STAFF[0] },
      { name: '클로드', title: '마케팅팀장', model: 'Claude', to: DEFAULT_STAFF[2] },
      { name: '제미나이', title: '개발팀장', model: 'Gemini', to: DEFAULT_STAFF[3] },
      { name: '지피티', title: '기획팀장', model: 'ChatGPT', to: DEFAULT_STAFF[4] }
    ];
    let touched = false;
    conf.staff.forEach(st => {
      const hit = OLD_ORG.find(o => st.name === o.name && st.title === o.title && String(st.model || '') === o.model);
      if (hit) { st.title = hit.to.title; st.role = hit.to.role; st.emoji = hit.to.emoji; touched = true; }
    });
    const coreNames = DEFAULT_STAFF.map(x => x.name);
    const hasCore = conf.staff.some(st => coreNames.includes(st.name));
    if (hasCore && !conf.staff.some(st => st.name === '으악이')) {
      const chief = { id: uid(), ...DEFAULT_STAFF[1] };
      const bossAt = conf.staff.findIndex(st => st.name === '나' && st.provider === 'human');
      conf.staff.splice(bossAt >= 0 ? bossAt + 1 : 0, 0, chief);
      touched = true;
    }
    if (touched) {
      const core = coreNames.map(n => conf.staff.find(st => st.name === n)).filter(Boolean);
      const rest = conf.staff.filter(st => !core.includes(st));
      conf.staff = [...core, ...rest];
    }
    conf.orgV = 1;
    try { localStorage.setItem(LS.conf, JSON.stringify(conf)); } catch (e) {}
  }
  let keys = load(LS.keys, {});
  let logs = load(LS.logs, []);
  /* 예전 기록에는 메시지 id가 없어 「결정에 담기」가 한꺼번에 걸린다 → 한 번 채워 준다 */
  {
    let fixed = false;
    logs.forEach(m => (m.messages || []).forEach(x => { if (x && !x.id) { x.id = uid('msg'); fixed = true; } }));
    if (fixed) { try { localStorage.setItem(LS.logs, JSON.stringify(logs)); } catch {} }
  }
  /* 할 일은 추상 문구 대신 "무엇을 만들어 공유할지"가 보이게 쓴다 */
  function concreteTask(title, topic) {
    const t = String(topic || '이 안건').trim() || '이 안건';
    const role = String(title || '');
    const byRole = [
      [/검토|팩트|품질|감사/, `「${t}」 실행안에서 틀린 숫자·과장·빠진 근거를 찾아, 고칠 문장 목록으로 정리해 공유하기 (이번 주)`],
      [/마케팅|홍보|영업|세일즈/, `「${t}」를 알릴 홍보 글 1편(제목·본문·링크 포함) 초안을 작성해 공유하기 (이번 주)`],
      [/기획|PM|전략/, `「${t}」 목표·대상·성공 기준(숫자 1개)을 한 장 기획안으로 작성해 공유하기 (이번 주)`],
      [/개발|CTO|엔지니어|기술/, `「${t}」에 필요한 기능 목록과 만들 순서(1·2·3단계)를 적어 공유하기 (이번 주)`],
      [/제작/, `「${t}」 카드·편집 패키지 완성본 1개를 만들어 공유하기 (이번 주)`],
      [/영상/, `「${t}」 장면 영상 1개를 만들어 공유하기 (이번 주)`],
      [/디자인|이미지/, `「${t}」 캐릭터 시트·이미지 시안 1개를 만들어 공유하기 (이번 주)`],
      [/작가|편집|콘텐츠|대본/, `「${t}」 글·대본 초안 1편을 작성해 공유하기 (이번 주)`],
      [/데이터|분석|리서치|조사/, `「${t}」 현재 숫자(방문자·반응·전환)를 표로 정리해 공유하기 (이번 주)`],
      [/재무|회계|비용/, `「${t}」에 드는 비용을 항목별 표로 정리해 공유하기 (이번 주)`],
      [/CEO|대표|사장|총괄/, `「${t}」 최종 결정 1개와 하지 않을 것 1개를 정해 공지하기 (이번 주)`],
    ];
    const hit = byRole.find(([re]) => re.test(role));
    return hit ? hit[1] : `「${t}」에서 ${role || '담당'} 몫으로 이번 주에 끝낼 결과물 1개(문서·글·시안 중 하나)를 만들어 공유하기 (이번 주)`;
  }
  let todos = load(LS.todos, []);
  if (!Array.isArray(todos)) todos = [];
  /* 기기 동기화용: 항목마다 마지막으로 바뀐 시각(u)을 남긴다. 예전 항목은 만들어진 시각으로 채운다. */
  {
    let fixed = false;
    todos.forEach(t => { if (t && !t.u) { t.u = t.doneAt || t.createdAt || 0; fixed = true; } });
    logs.forEach(m => { if (m && !m.updatedAt) { m.updatedAt = m.createdAt || 0; fixed = true; } });
    if (fixed) { try { localStorage.setItem(LS.logs, JSON.stringify(logs)); localStorage.setItem(LS.todos, JSON.stringify(todos)); } catch {} }
  }
  /* 예전에 담긴 추상적인 할 일("○○ 관점의 첫 단계 준비" 등)은 구체적인 문구로 바꿔 보여준다 */
  {
    let fixed = false;
    todos.forEach(t => {
      if (!t || !t.task) return;
      const m = String(t.task).match(/^(.+?) 관점의 첫 단계 준비 \(이번 주\)$/);
      if (m) { t.task = concreteTask(m[1], t.topic); t.u = Date.now(); fixed = true; }
      else if (/^첫 단계 준비$/.test(t.task)) { t.task = concreteTask(t.owner, t.topic); t.u = Date.now(); fixed = true; }
      else if (/^2주 뒤 숫자로 결과를 공유합니다\.?$/.test(t.task)) {
        t.task = `2주 뒤 「${String(t.topic || '이 안건').trim()}」 결과 숫자(방문자·반응·전환)를 표로 정리해 공유하기 (2주 뒤)`;
        t.u = Date.now(); fixed = true;
      }
    });
    if (fixed) { try { localStorage.setItem(LS.todos, JSON.stringify(todos)); } catch {} }
  }
  let tombs = load(LS.tomb, {});
  if (!tombs || typeof tombs !== 'object' || Array.isArray(tombs)) tombs = {};

  const saveConf = quiet => { if (!quiet) conf.u = Date.now(); save(LS.conf, conf); };
  const saveKeys = () => { save(LS.keys, keys); try { if (sync) sync.keysAt = Date.now(); } catch (e) {} };
  const saveLogs = () => save(LS.logs, logs);
  const saveTodos = () => save(LS.todos, todos);

  /* ── DOM 도우미 ───────────────────────────────────────── */
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmtTime = t => new Date(t).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  const fmtSec = ms => (ms == null ? '' : (ms < 1000 ? (Math.round(ms / 100) / 10).toFixed(1) : (ms / 1000).toFixed(1)) + 's');
  function alertBox(msg) { const b = el('div', 'toast', msg); document.body.appendChild(b); setTimeout(() => b.remove(), 3600); }

  function download(name, text, type) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(text instanceof Blob ? text : new Blob([text], { type: type || 'text/plain;charset=utf-8' }));
    a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
  }

  /* ── 마크다운 렌더 (escape 후 화이트리스트 태그만 생성 → XSS 방지) ── */
  const MD_PH = '\u0000';
  function inlineMd(src) {
    let t = esc(src);
    const codes = [];
    t = t.replace(/`([^`\n]+)`/g, (m, c) => { codes.push(c); return MD_PH + (codes.length - 1) + MD_PH; });
    t = t.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');
    t = t.replace(/__([^_\n]+)__/g, '<strong>$1</strong>');
    t = t.replace(/(^|[^*\w])\*([^*\n]+)\*(?!\*)/g, '$1<em>$2</em>');
    t = t.replace(/~~([^~\n]+)~~/g, '<del>$1</del>');
    t = t.replace(/\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
    t = t.replace(new RegExp(MD_PH + '(\\d+)' + MD_PH, 'g'), (m, i) => '<code>' + codes[+i] + '</code>');
    return t;
  }
  const LIST_RE = /^(\s*)([-*+•]|\d+[.)])\s+(.*)$/;
  const TABLE_SEP = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/;
  const cellsOf = l => l.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(c => c.trim());

  function md(src) {
    src = String(src == null ? '' : src).replace(/\r\n?/g, '\n');
    if (!src.trim()) return '';
    const lines = src.split('\n');
    const out = [];
    let para = [];
    let lists = [];   // [{tag, indent}]
    const flushPara = () => { if (para.length) { out.push('<p>' + para.map(inlineMd).join('<br>') + '</p>'); para = []; } };
    const closeLists = (toIndent) => {
      while (lists.length && lists[lists.length - 1].indent > toIndent) {
        const l = lists.pop();
        out.push('</li></' + l.tag + '>');
      }
    };
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (!line.trim()) { flushPara(); closeLists(-1); continue; }

      /* 코드 블록 */
      const fence = line.match(/^\s*(```|~~~)\s*([\w+#.-]*)\s*$/);
      if (fence) {
        flushPara(); closeLists(-1);
        const close = fence[1];
        const buf = [];
        i++;
        while (i < lines.length && !new RegExp('^\\s*' + close).test(lines[i])) { buf.push(lines[i]); i++; }
        out.push('<pre><code' + (fence[2] ? ' class="lang-' + esc(fence[2]) + '"' : '') + '>' + esc(buf.join('\n')) + '</code></pre>');
        continue;
      }

      /* 제목 */
      const h = line.match(/^\s{0,3}(#{1,6})\s+(.+?)\s*#*\s*$/);
      if (h) {
        flushPara(); closeLists(-1);
        const lv = Math.min(5, Math.max(3, h[1].length + 1));
        out.push('<h' + lv + '>' + inlineMd(h[2]) + '</h' + lv + '>');
        continue;
      }

      /* 구분선 */
      if (/^\s{0,3}([-*_])(\s*\1){2,}\s*$/.test(line)) { flushPara(); closeLists(-1); out.push('<hr>'); continue; }

      /* 인용 */
      if (/^\s{0,3}>/.test(line)) {
        flushPara(); closeLists(-1);
        const buf = [];
        while (i < lines.length && /^\s{0,3}>/.test(lines[i])) { buf.push(lines[i].replace(/^\s{0,3}>\s?/, '')); i++; }
        i--;
        out.push('<blockquote>' + md(buf.join('\n')) + '</blockquote>');
        continue;
      }

      /* 표 */
      if (line.includes('|') && i + 1 < lines.length && TABLE_SEP.test(lines[i + 1]) && lines[i + 1].includes('-')) {
        flushPara(); closeLists(-1);
        const head = cellsOf(line);
        const aligns = cellsOf(lines[i + 1]).map(c => (/:$/.test(c) && /^:/.test(c)) ? 'center' : /:$/.test(c) ? 'right' : '');
        i += 2;
        const rows = [];
        while (i < lines.length && lines[i].trim() && lines[i].includes('|')) { rows.push(cellsOf(lines[i])); i++; }
        i--;
        let html = '<div class="md-table"><table><thead><tr>' + head.map((c, n) => '<th' + (aligns[n] ? ' style="text-align:' + aligns[n] + '"' : '') + '>' + inlineMd(c) + '</th>').join('') + '</tr></thead><tbody>';
        rows.forEach(r => { html += '<tr>' + head.map((_, n) => '<td' + (aligns[n] ? ' style="text-align:' + aligns[n] + '"' : '') + '>' + inlineMd(r[n] == null ? '' : r[n]) + '</td>').join('') + '</tr>'; });
        html += '</tbody></table></div>';
        out.push(html);
        continue;
      }

      /* 목록 */
      const li = line.match(LIST_RE);
      if (li) {
        flushPara();
        const indent = li[1].replace(/\t/g, '    ').length;
        const tag = /\d/.test(li[2]) ? 'ol' : 'ul';
        if (!lists.length || indent > lists[lists.length - 1].indent) {
          out.push('<' + tag + '>');
          lists.push({ tag, indent });
        } else if (indent < lists[lists.length - 1].indent) {
          closeLists(indent);
          if (!lists.length || lists[lists.length - 1].indent < indent) { out.push('<' + tag + '>'); lists.push({ tag, indent }); }
          else out.push('</li>');
        } else {
          out.push('</li>');
        }
        let body = li[3];
        body = body.replace(/^\[( |x|X)\]\s*/, (m, c) => (c === ' ' ? '☐ ' : '☑ '));
        out.push('<li>' + inlineMd(body));
        continue;
      }

      /* 문단 */
      closeLists(-1);
      para.push(line);
    }
    flushPara(); closeLists(-1);
    return out.join('');
  }
  const fmtText = md;

  /* ── 제공사 글리프(아바타 배지) ───────────────────────── */
  function aiOfStaff(s, meeting) {
    if (!s) return AI.etc;
    if (s.provider === 'human') return AI.human;
    const byApp = appKey(s.app || s.model);
    if (byApp) return AI[byApp];
    const eff = s.effective || (meeting ? null : resolveStaff(s).provider);
    if (eff === 'human') return AI.human;
    if (eff === 'demo') return AI.demo;
    if (eff) return AI[appKey(eff)] || AI.etc;
    return AI.etc;
  }

  /* ── 테마 ─────────────────────────────────────────────── */
  const THEMES = ['auto', 'light', 'dark'];
  function themeNow() { const v = localStorage.getItem(LS.theme); return THEMES.includes(v) ? v : 'auto'; }
  function applyTheme(v) {
    if (!THEMES.includes(v)) v = 'auto';
    localStorage.setItem(LS.theme, v);
    if (v === 'auto') document.documentElement.removeAttribute('data-theme');
    else document.documentElement.setAttribute('data-theme', v);
    const label = v === 'auto' ? '자동' : v === 'light' ? '라이트' : '다크';
    const icon = v === 'light' ? '☀️' : v === 'dark' ? '🌙' : '🌗';
    if ($('#themeLabel')) $('#themeLabel').textContent = label;
    if ($('#themeIcon')) $('#themeIcon').textContent = icon;
    if ($('#btnThemeTop')) $('#btnThemeTop').textContent = icon;
    if ($('#themeSelect')) $('#themeSelect').value = v;
    const dark = v === 'dark' || (v === 'auto' && !window.matchMedia('(prefers-color-scheme: light)').matches);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', dark ? '#0b0d12' : '#f4f6fa');
  }
  function cycleTheme() { const i = THEMES.indexOf(themeNow()); applyTheme(THEMES[(i + 1) % THEMES.length]); }

  /* ── 탭 ───────────────────────────────────────────────── */
  function showTab(name) {
    if (!document.getElementById('tab-' + name)) name = 'meeting';
    $$('.tab, .bbtn').forEach(b => b.classList.toggle('active', b.dataset.tab === name));
    $$('.panel').forEach(p => p.classList.toggle('active', p.id === 'tab-' + name));
    /* #meeting·#logs 같은 탭 해시로 들어왔을 때 탭 선택을 주소에도 반영한다 */
    if (/^#(office|meeting|logs|todo|staff|keys|intro)$/.test(location.hash) && location.hash !== '#' + name) {
      try { history.replaceState(null, '', location.pathname + location.search + '#' + name); } catch (e) {}
    }
    if (name === 'logs') renderLogs();
    if (name === 'meeting') { renderAttendees(); renderCarryHint(); renderSide(); }
    if (name === 'todo') renderTodos();
    if (name === 'keys') { renderKeys(); renderSync(); }
    if (name === 'staff') renderStaff();
    if (name === 'office' && window.AIWork) window.AIWork.render();
    if (name === 'intro') setTimeout(() => window.dispatchEvent(new Event('resize')), 0);
    $('#rail')?.classList.remove('open');
    if ($('#railScrim')) $('#railScrim').hidden = true;
    window.scrollTo({ top: 0 });
  }

  /* ── 직원·역할 ────────────────────────────────────────── */
  function renderBrand() {
    const name = conf.company.name || 'AI 회사';
    $$('.js-brand').forEach(n => { n.textContent = name; });
    document.title = `${name} — 여러 AI에게 역할을 주고 회의시키기`;
  }

  $('#companyName').value = conf.company.name;
  $('#companyGoal').value = conf.company.goal;
  $('#companyName').addEventListener('input', e => { conf.company.name = e.target.value; saveConf(); renderBrand(); });
  $('#companyGoal').addEventListener('input', e => { conf.company.goal = e.target.value; saveConf(); });

  const WHO = [
    { k: 'human', label: '🙋 나', set: { provider: 'human', model: '' } },
    { k: 'ChatGPT', label: 'ChatGPT', set: { provider: 'manual', model: 'ChatGPT' }, c: 'var(--ai-gpt)' },
    { k: 'Gemini', label: 'Gemini', set: { provider: 'manual', model: 'Gemini' }, c: 'var(--ai-gemini)' },
    { k: 'Claude', label: 'Claude', set: { provider: 'manual', model: 'Claude' }, c: 'var(--ai-claude)' },
    { k: '피클', label: '피클', set: { provider: 'manual', model: '피클' }, c: 'var(--ai-pickle)' },
    { k: '뮤즈', label: '으악이(뮤즈)', set: { provider: 'manual', model: '뮤즈' }, c: 'var(--ai-muse)' },
    { k: 'demo', label: '🎭 자동 답변', set: { provider: 'demo', model: 'demo' } }
  ];
  const BRIDGE_APP = { codex: 'ChatGPT', claude: 'Claude', gemini: 'Gemini' };
  function whoKey(s) {
    if (s.provider === 'human' || s.provider === 'demo') return s.provider;
    const app = s.provider === 'manual' ? s.model : s.provider === 'bridge' ? BRIDGE_APP[s.model] : PROVIDER_APP[s.provider];
    const hit = WHO.find(w => w.set.provider === 'manual' && new RegExp(w.k, 'i').test(String(app || '')));
    return hit ? hit.k : 'etc';
  }
  const NICK = { ChatGPT: '지피티', Gemini: '제미나이', Claude: '클로드', 피클: '피클', 뮤즈: '으악이', human: '나', demo: '자동이' };
  const isNick = n => !n || new RegExp('^(' + Object.values(NICK).join('|') + '|새 직원)( ?\\d+)?$').test(n);
  const nickFor = (k, self) => { const base = NICK[k] || '새 직원'; let n = base, i = 2; while (conf.staff.some(x => x !== self && x.name === n)) n = `${base} ${i++}`; return n; };
  const ROLES = [
    { k: 'boss', emoji: '👑', title: '사장님', label: '👑 사장님', role: '회사의 주인인 사장님. 안건을 내고 최종 결정을 내린다.' },
    { k: 'chief', emoji: '🐢', title: '총괄 CEO', label: '🐢 총괄', role: '총괄 CEO. 직원들을 연결하고, 일을 맡기고 지시하고, 결과를 받아 검수한다. 의견이 갈리면 근거를 비교해 사장님께 결정 후보를 정리해 올린다.' },
    { k: 'make', emoji: '🛠️', title: '제작팀', label: '🛠️ 제작', role: '제작팀. 카드·편집 패키지 같은 결과물을 만들고, 제작과 게시를 협의한다.' },
    { k: 'video', emoji: '🎬', title: '영상팀', label: '🎬 영상', role: '영상팀. 이미지와 영상을 맡고, 장면 영상을 제작한다.' },
    { k: 'image', emoji: '🎨', title: '이미지 보조', label: '🎨 이미지 보조', role: '이미지 보조. 캐릭터 시트와 캐릭터·이미지 보조를 맡는다.' },
    { k: 'money', emoji: '💰', title: '재무팀장', label: '💰 돈 계산', role: '비용, 가격, 손익분기점을 숫자로 계산한다. 숫자는 추정이면 추정이라고 밝히고, 가장 돈이 덜 드는 길을 제안한다.' },
    { k: 'risk', emoji: '🔍', title: '검토역', label: '🔍 반대·검토', role: '일부러 허점과 위험을 찾는 역할. 다른 사람 의견의 약한 가정을 짚고, 최악의 경우와 대비책을 말한다. 무조건 반대하지 말고 고칠 점을 제안한다.' },
    { k: 'cs', emoji: '🙋‍♀️', title: '고객 대변인', label: '🙋‍♀️ 고객 입장', role: '처음 써 보는 고객이라고 생각하고 말한다. 헷갈리는 점, 돈을 낼 이유, 불편한 점을 솔직하게 말한다.' },
    { k: 'write', emoji: '✍️', title: '작가', label: '✍️ 글쓰기', role: '회의에서 나온 내용을 읽기 쉬운 글로 정리하고 다듬는다. 제목과 첫 문장을 특히 신경 쓴다.' }
  ];
  const roleKey = s => (ROLES.find(r => r.role === s.role) || ROLES.find(r => r.title === s.title) || {}).k || 'custom';

  function staffNowText(s) {
    const rs = resolveStaff(s);
    if (rs.provider === 'human') return '회의 때 내 차례에 직접 입력해요.';
    if (rs.provider === 'manual') return `지금: ${rs.app} 채팅창 (키 없이, 로그인한 앱에 붙여넣기)` + (s.provider !== 'manual' ? ' · 이 AI 키가 없어 채팅창으로 대신해요' : '');
    if (rs.provider === 'none' || rs.provider === 'demo') return '지금: 자동 답변으로 말해요';
    if (rs.sub) return `지금: ${rs.app} 연결이 없어 ${rs.sub}가 이 역할로 대신 말해요 (자동)`;
    if (rs.provider === 'bridge') return `지금: 내 PC 연결기 · ${rs.model} (로그인한 ${rs.app} 구독으로 자동 대화)`;
    return `지금: ${PROVIDERS[rs.provider].short} API · ${rs.model}` + (s.provider === 'manual' ? ' (API 키가 있어 자동 전환)' : '');
  }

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
        const hp = el('p', 'muted staff-now', staffNowText(s));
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

      const bind = (c, f) => q(c).addEventListener('input', e => { s[f] = e.target.value; saveConf(); if (f === 'name' || f === 'title') { renderSide(); } });
      bind('.emoji', 'emoji'); bind('.s-name', 'name'); bind('.s-title', 'title'); bind('.s-role', 'role'); bind('.s-model', 'model');
      sel.addEventListener('change', () => {
        s.provider = sel.value; s.model = PROVIDERS[s.provider].models[0]; saveConf(); renderStaff();
      });
      q('.up').addEventListener('click', () => { if (i > 0) { [conf.staff[i - 1], conf.staff[i]] = [conf.staff[i], conf.staff[i - 1]]; saveConf(); renderStaff(); renderSide(); } });
      q('.down').addEventListener('click', () => { if (i < conf.staff.length - 1) { [conf.staff[i + 1], conf.staff[i]] = [conf.staff[i], conf.staff[i + 1]]; saveConf(); renderStaff(); renderSide(); } });
      q('.del').addEventListener('click', () => {
        if (conf.staff.length <= 1) return alertBox('직원은 최소 1명 있어야 합니다.');
        if (!confirm(`${s.name || '이 직원'}을(를) 삭제할까요?`)) return;
        conf.staff.splice(i, 1); saveConf(); renderStaff(); renderSide();
      });
      list.appendChild(node);
    });
    renderSide();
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
    conf.staff = p.staff.map((s, i) => {
      const prov = s.provider || cycle[i % cycle.length];
      if (prov === 'human') return { id: uid(), ...s, name: '나', provider: 'human', model: '' };
      return { id: uid(), ...s, provider: 'manual', model: PROVIDER_APP[prov] || 'ChatGPT' };
    });
    saveConf(); renderStaff();
  });
  $('#btnChatMode').addEventListener('click', () => {
    if (!confirm('모든 AI 직원을 기본 연결(ChatGPT·Gemini·Claude, 연결기·키에 맞춰 자동)로 되돌릴까요?')) return;
    const cyc = ['ChatGPT', 'Gemini', 'Claude'];
    conf.staff.forEach((s, i) => { if (s.provider !== 'manual' && s.provider !== 'human') { s.model = PROVIDER_APP[s.provider] || cyc[i % 3]; s.provider = 'manual'; } });
    saveConf(); renderStaff();
  });
  $('#btnResetStaff').addEventListener('click', () => {
    if (!confirm('직원 목록을 기본 5명(사장님·으악이·클로드·제미나이·지피티)으로 되돌릴까요? (회의 기록은 그대로입니다)')) return;
    conf.staff = DEFAULT_STAFF.map(s => ({ id: uid(), ...s })); saveConf(); renderStaff();
  });

  /* ── API 키 ───────────────────────────────────────────── */
  /* 연결기 설정 과정 애니메이션: 4장면을 3초씩 돌린다 */
  let demoTimer = null;
  function startDemo() {
    const d = $('#bridgeDemo'); if (!d) return;
    const scenes = [...d.querySelectorAll('.scene')], dots = [...d.querySelectorAll('.demo-dots [data-s]')], pp = d.querySelector('.demo-pp');
    let i = 0, playing = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    const show = n => { i = (n + scenes.length) % scenes.length; scenes.forEach((s, k) => s.classList.toggle('on', k === i)); dots.forEach((b, k) => b.classList.toggle('on', k === i)); };
    const tick = () => { clearTimeout(demoTimer); if (playing && document.body.contains(d)) demoTimer = setTimeout(() => { show(i + 1); tick(); }, 3200); };
    dots.forEach(b => b.onclick = () => { show(+b.dataset.s); tick(); });
    pp.onclick = () => { playing = !playing; pp.textContent = playing ? '⏸' : '▶'; tick(); };
    pp.textContent = playing ? '⏸' : '▶';
    show(0); tick();
  }

  function renderBridge() {
    const box = $('#bridgeCard'); if (!box) return;
    const names = { claude: 'Claude Code', codex: 'Codex (ChatGPT)', gemini: 'Gemini CLI' };
    const on = Object.keys(names).filter(k => bridgeTools[k]);
    box.innerHTML = `<h3>🔌 내 PC 연결기 · 붙여넣기 없이 자동 대화 <span class="pill">추천</span></h3>
      <p class="muted">PC에 로그인해 둔 <b>Claude Code·Codex·Gemini CLI</b>를 이어서, 직원들이 API 키 없이 <b>내 구독으로</b> 서로 자동으로 대화해요. 연결되면 채팅창 직원은 자동으로 연결기로 바뀌어요.</p>
      <div class="bridge-big">
        <a class="dl-btn" href="bridge/aico-connect.bat" download="AI회사-연결기.bat">⬇️ 윈도우용 연결기 받기</a>
        <span class="muted">받은 파일을 <b>더블클릭</b>하면 끝이에요. 필요한 프로그램 설치부터 연결까지 알아서 해요.</span>
      </div>
      <ol class="bridge-steps">
        <li>「Windows의 PC 보호」 창이 뜨면 <b>추가 정보 → 실행</b></li>
        <li>설치를 물으면 <b>예</b> (처음 한 번만) · AI 프로그램이 없으면 무료 Gemini를 깔고 Google 로그인</li>
        <li>브라우저에서 이 사이트가 다시 열리고 <b>「연결기와 자동으로 이어졌어요」</b>가 뜨면 완료. 검은 창은 켜 두세요</li>
      </ol>
      <div class="demo" id="bridgeDemo" aria-label="연결기 설정 과정 애니메이션">
        <div class="demo-screen">
          <div class="scene s1"><div class="dwin"><div class="dbar">● ● ●  AI 회사 · 설정</div><div class="dpad"><span class="dl-btn fake">⬇️ 윈도우용 연결기 받기</span><div class="cursor"></div><div class="dfile">📄 AI회사-연결기.bat</div></div></div><p>① 받기 → 다운로드 폴더에서 <b>더블클릭</b></p></div>
          <div class="scene s2"><div class="dwin blue"><div class="dpad"><b>Windows의 PC 보호</b><small>알 수 없는 앱의 실행을 막았습니다.</small><u>추가 정보</u><span class="dbtn">실행</span><div class="cursor"></div></div></div><p>② 파란 창이 뜨면 <b>추가 정보 → 실행</b></p></div>
          <div class="scene s3"><div class="dwin term"><div class="dbar">명령 프롬프트 - AI회사-연결기.bat</div><div class="dpad mono"><i>[1/3] Node.js 준비 완료</i><i>[2/3] 연결기 최신 버전을 받는 중...</i><i>✅ Gemini CLI  0.40.0</i><i>🏢 AI 회사 연결기 실행 중</i><i>🌐 브라우저에서 AI 회사를 열어 자동으로 연결해요.</i></div></div><p>③ 검은 창이 알아서 설치·실행 (처음 한 번 「예」)</p></div>
          <div class="scene s4"><div class="dwin"><div class="dbar">● ● ●  AI 회사</div><div class="dpad"><span class="chipx">📋 지피티 · PC 자동</span><span class="chipx">🛠️ 제미나이 · PC 자동</span><span class="chipx">📣 클로드 · PC 자동</span><div class="dtoast">🔌 PC 연결기와 자동으로 이어졌어요!</div></div></div><p>④ 브라우저가 열리며 <b>자동 연결 완료</b>. 검은 창은 켜 두기</p></div>
        </div>
        <div class="demo-dots"><button data-s="0"></button><button data-s="1"></button><button data-s="2"></button><button data-s="3"></button><button class="demo-pp">⏸</button></div>
      </div>
      <details class="guide-detail"><summary>📖 자세한 설명 (처음이라면 읽어 보세요)</summary>
        <h4>이게 뭐예요?</h4>
        <p>내 PC에서 돌아가는 작은 프로그램이에요. PC에 로그인해 둔 <b>Gemini CLI·Codex(ChatGPT)·Claude Code</b>를 이 사이트와 이어 줘서, 직원들이 붙여넣기 없이 서로 자동으로 대화해요. 요금은 각 서비스 구독(또는 무료 한도) 그대로이고, 대화 내용은 내 PC와 그 AI 회사 사이로만 오가요.</p>
        <h4>가장 쉬운 방법 (윈도우)</h4>
        <ol>
          <li>위의 <b>「윈도우용 연결기 받기」</b>를 눌러 <code>AI회사-연결기.bat</code>을 받아요.</li>
          <li>다운로드 폴더에서 파일을 <b>더블클릭</b>해요. 「Windows의 PC 보호」 창이 뜨면 <b>추가 정보 → 실행</b>.</li>
          <li>Node.js가 없으면 자동으로 설치해요. 설치 확인 창에서 <b>예</b>를 눌러 주세요. (처음 한 번만)</li>
          <li>AI 프로그램이 하나도 없으면 <b>무료 Gemini CLI</b>를 설치할지 물어요. <b>Y</b>를 누르면 설치 후 Gemini 창이 열려요. <b>Login with Google</b>을 고르고 브라우저에서 로그인한 다음, Gemini 창에 <code>/quit</code>를 입력하세요.</li>
          <li>브라우저에서 이 사이트가 다시 열리고 「연결기와 자동으로 이어졌어요」가 뜨면 끝이에요.</li>
          <li><b>검은 창은 회의하는 동안 켜 두세요.</b> 다음부터는 같은 파일을 더블클릭만 하면 돼요.</li>
        </ol>
        <h4>ChatGPT·Claude도 진짜 그 AI로 쓰려면</h4>
        <p>시작 메뉴에서 <b>「명령 프롬프트」(cmd)</b>를 열고 아래를 한 줄씩 입력해요. 끝나면 연결기 파일을 다시 더블클릭하세요.</p>
        <pre>npm.cmd install -g @openai/codex
codex login

npm.cmd install -g @anthropic-ai/claude-code
claude</pre>
        <p class="muted">codex login은 ChatGPT 계정, claude는 Claude 계정으로 로그인해요. Claude 창은 로그인 후 <code>/exit</code>로 닫아요.</p>
        <h4>⚠️ 「npm.ps1 파일을 로드할 수 없습니다」 오류가 나면</h4>
        <p>PowerShell 창에서 <code>npm</code>을 입력하면 윈도우 보안 설정(실행 정책) 때문에 막혀요. 셋 중 하나로 해결해요.</p>
        <ul>
          <li><b>npm 대신 npm.cmd</b>라고 입력: <code>npm.cmd install -g @google/gemini-cli</code></li>
          <li>PowerShell 대신 <b>「명령 프롬프트」(cmd)</b> 창을 열어서 입력</li>
          <li>연결기 파일(.bat)을 더블클릭: 이 파일은 처음부터 cmd로 돌아서 이 오류가 나지 않아요</li>
        </ul>
        <h4>잘 안 될 때</h4>
        <ul>
          <li><b>「연결기에 닿지 않아요」</b>: 검은 창이 켜져 있는지 확인하고, 연결기 파일을 다시 더블클릭하세요.</li>
          <li><b>크롬이 「로컬 네트워크의 기기에 접근」을 물으면</b> 허용을 눌러 주세요. 이 PC의 연결기와 이야기하려는 거예요.</li>
          <li><b>「토큰이 맞지 않아요」</b>: 연결기를 다시 켜면 브라우저가 새로 열리며 자동으로 다시 맞춰요.</li>
          <li><b>로그인된 AI가 없다고 나오면</b>: 위 「ChatGPT·Claude도…」처럼 설치·로그인한 뒤 연결기를 다시 켜세요.</li>
          <li>그래도 어렵다면 위의 <b>무료 Gemini 키</b> 방법을 쓰세요. 설치 없이 1분이면 돼요.</li>
        </ul>
      </details>
      <details class="vault-tree"><summary>맥에서는</summary><p class="muted">터미널(⌘+스페이스 → 「터미널」)을 열고 아래 한 줄을 붙여넣어 Enter.</p><pre>curl -fsSL https://sw391011-png.github.io/ai-company/bridge/mac.sh | bash</pre></details>
      <details class="vault-tree"><summary>직접 연결 (주소·토큰)</summary>
      <div class="row"><label class="grow">연결기 주소<input id="bridgeUrl" value="${esc(bridgeUrl())}"></label>
        <label class="grow">토큰<input id="bridgeToken" type="password" autocomplete="off" value="${esc(keys.bridge || '')}" placeholder="연결기 창의 토큰"></label>
        <button id="bridgeTest">연결 확인</button></div></details>
      <p id="bridgeOut" class="${on.length ? 'vault-on' : 'muted'}">${keys.bridge ? (on.length ? '● 연결됨: ' + on.map(k => names[k]).join(', ') : '아직 확인 안 됨 · 연결기를 켜고 「연결 확인」을 눌러 주세요') : '연결기를 켜면 자동으로 이어져요.'}</p>
      <details class="vault-tree"><summary>폰에서도 쓰려면</summary><p class="muted">PC와 폰에 <a href="https://tailscale.com/download" target="_blank" rel="noopener">Tailscale</a>을 켜고, PC에서 <code>tailscale serve --bg 8787</code>을 실행하세요. 나오는 <code>https://내PC이름….ts.net</code> 주소를 폰의 연결기 주소에 넣고 같은 토큰을 쓰면 돼요. 회의는 PC의 CLI가 하고, 기록은 한 곳에 쌓여요.</p></details>`;
    startDemo();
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
    const ek = $('#easyKey');
    if (ek) {
      ek.innerHTML = keys.gemini ? `<h3>🔑 무료 Gemini 키 · 연결됨</h3><p class="vault-on">● 저장됨. 직원들이 이 키로 자동으로 대화해요. 바꾸려면 아래 Gemini 칸을 고치세요.</p>`
        : `<h3>🔑 가장 쉬운 방법 · 무료 Gemini 키 (1분)</h3><p class="muted">그림 순서대로 따라 하세요. 키 하나면 모든 직원이 자동으로 대화해요.</p>${geminiGuide('easyKeyIn')}`;
      bindGeminiGuide('easyKeyIn');
    }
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
          const r = await callAIx({ provider: k, model }, '짧게 답한다.', '연결 테스트입니다. "연결 성공"이라고만 답하세요.', null, {});
          out.textContent = '✅ ' + r.text.slice(0, 60) + (r.switched ? ` (지금 ${model}이 붐벼서 ${r.model}로 답했어요)` : '');
        } catch (e) { out.textContent = '❌ ' + e.message; }
      });
      row.append(inp, show, test);
      card.appendChild(row);
      if (p.keyUrl) { const a = el('a', 'muted', '키 발급 페이지 →'); a.href = p.keyUrl; a.target = '_blank'; a.rel = 'noopener'; card.appendChild(a); }
      card.appendChild(out);
      list.appendChild(card);
    });
    $('#customBase').value = conf.customBase || '';
    $('#themeSelect').value = themeNow();
  }
  $('#customBase').addEventListener('input', e => { conf.customBase = e.target.value.trim(); saveConf(); });
  $('#btnClearKeys').addEventListener('click', () => { if (!confirm('저장된 API 키를 모두 지울까요?')) return; keys = {}; saveKeys(); renderKeys(); renderAttendees(); });
  $('#themeSelect').addEventListener('change', e => applyTheme(e.target.value));
  $('#btnShowIntro').addEventListener('click', () => { showTab('intro'); setTimeout(() => window.dispatchEvent(new Event('resize')), 0); });

  /* ── AI 호출 ──────────────────────────────────────────── */
  const BUSY = [500, 502, 503, 504, 529];
  async function readErr(res) {
    let d = '';
    try { const j = await res.json(); d = j?.error?.message || j?.message || JSON.stringify(j).slice(0, 200); } catch { d = ''; }
    const hint = res.status === 401 || res.status === 403 ? ' (키를 확인해 주세요)'
      : res.status === 429 ? ' (요청 한도 초과, 잠시 뒤 다시)'
      : res.status === 404 ? ' (모델 이름을 확인해 주세요)'
      : BUSY.includes(res.status) ? ' (AI 서버가 붐벼요. 키 문제가 아니니 잠시 뒤 다시 해 주세요)' : '';
    const err = new Error(`HTTP ${res.status} ${d}${hint}`.trim());
    err.status = res.status;
    return err;
  }

  /* 내 PC 연결기(bridge/aico-bridge.mjs): 로그인한 CLI로 키 없이 자동 대화 */
  const BRIDGE_TOOL = { openai: 'codex', claude: 'claude', gemini: 'gemini' };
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
  const appProvider = name => appKey(name);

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
  /* 그 AI가 연결 안 됐을 때: 연결된 다른 AI가 대신 말한다(자동). 아무것도 없으면 자동 답변으로 회의가 바로 시작된다. */
  function fallback(app) {
    if (conf.substitute !== false) {
      for (const k of ['gemini', 'openai', 'claude']) if (keys[k]) return { provider: k, model: PROVIDERS[k].models[0], app, sub: PROVIDER_APP[k] };
      for (const t of ['claude', 'gemini', 'codex']) if (bridgeHas(t)) return { provider: 'bridge', model: t, app, sub: BRIDGE_APP[t] };
    }
    if (conf.allowPaste) return { provider: 'manual', model: app, app };
    return { provider: 'demo', model: 'demo', app };
  }
  const effectiveProvider = s => resolveStaff(s).provider;
  const resolveOf = (s, meeting) => { const r = (s && s.effective) ? { provider: s.effective, model: s.effModel || s.model, app: s.app } : resolveStaff(s); return r.provider === 'none' ? { provider: 'demo', model: 'demo', app: r.app } : r; };

  async function callAI(s, system, user, signal) { return (await callAIx(s, system, user, signal, {})).text; }

  function uniqSources(list) {
    const seen = new Set(); const out = [];
    for (const x of list) { if (!x || !x.url || seen.has(x.url)) continue; seen.add(x.url); out.push({ title: (x.title || x.url).slice(0, 80), url: x.url }); if (out.length >= 4) break; }
    return out;
  }

  /* 오늘 이 기기에서 AI를 몇 번 불렀는지 센다 (사무실의 사용량 표시) */
  const dayKey = t => { const d = new Date(t || Date.now()); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
  const usageKey = s => (s.provider === 'bridge' ? 'bridge:' + s.model : s.provider);
  function usageToday() { const u = load('aico_usage_v1', null); return u && u.day === dayKey() && u.n ? u : { day: dayKey(), n: {} }; }
  function countUse(s) { if (s.provider === 'demo') return; const u = usageToday(), k = usageKey(s); u.n[k] = (u.n[k] || 0) + 1; saveRaw('aico_usage_v1', u); }
  const waitFor = (ms, signal) => new Promise((ok, no) => {
    const stop = () => { clearTimeout(t); no(new DOMException('aborted', 'AbortError')); };
    const t = setTimeout(() => { if (signal) signal.removeEventListener('abort', stop); ok(); }, ms);
    if (signal) { if (signal.aborted) stop(); else signal.addEventListener('abort', stop, { once: true }); }
  });

  /* 서버가 붐비면(503 등) 잠깐 쉬고 두 번 더, 그래도 안 되면 Gemini는 가벼운 모델로 한 번 더 부른다 */
  const GEMINI_LITE = 'gemini-3.5-flash-lite';
  async function callAIx(s, system, user, signal, opts) {
    const once = async m => { countUse(m); return Object.assign(await callOnce(m, system, user, signal, opts), { model: m.model }); };
    let last;
    for (const ms of [0, 2000, 5000]) {
      if (ms) await waitFor(ms, signal);
      try { return await once(s); } catch (e) { if (!BUSY.includes(e.status)) throw e; last = e; }
    }
    if (s.provider === 'gemini' && s.model !== GEMINI_LITE) return Object.assign(await once({ ...s, model: GEMINI_LITE }), { switched: true });
    throw last;
  }

  async function callOnce(s, system, user, signal, opts) {
    const max = (opts && opts.max) || 0;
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
        body: JSON.stringify(Object.assign({ model: s.model, max_tokens: max || (web ? 4000 : 1500), system, messages: [{ role: 'user', content: user }] },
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
      return { text, sources: uniqSources(sources), cut: j.stop_reason === 'max_tokens' };
    }

    if (provider === 'gemini') {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(s.model)}:generateContent`;
      const res = await fetch(url, {
        method: 'POST', signal,
        headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents: [{ role: 'user', parts: [{ text: user }] }],
          generationConfig: { maxOutputTokens: max || 4096 },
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
      return { text, sources: uniqSources(chunks.map(c => c.web && { title: c.web.title, url: c.web.uri })), cut: cand.finishReason === 'MAX_TOKENS' };
    }

    if (provider === 'openai' && web) {
      const res = await fetch('https://api.openai.com/v1/responses', {
        method: 'POST', signal,
        headers: { 'content-type': 'application/json', authorization: 'Bearer ' + key },
        body: JSON.stringify({ model: s.model, instructions: system, input: user, tools: [{ type: 'web_search' }], max_output_tokens: max || 6000 })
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
      if (provider === 'openai') body.max_completion_tokens = max || 4096; else body.max_tokens = max ? Math.min(max, 4096) : 1500;
      const res = await fetch(base + '/chat/completions', {
        method: 'POST', signal,
        headers: { 'content-type': 'application/json', authorization: 'Bearer ' + key },
        body: JSON.stringify(body)
      });
      if (!res.ok) throw await readErr(res);
      const j = await res.json();
      const text = (j?.choices?.[0]?.message?.content || '').trim();
      if (!text) throw new Error('빈 응답');
      return { text, sources: [], cut: j?.choices?.[0]?.finish_reason === 'length' };
    }

    throw new Error('알 수 없는 AI: ' + provider);
  }

  /* 자동 답변: 연결이 없어도 회의가 바로 시작되도록 역할에 맞춘 예시 답변 */
  function demoReply(s, meeting, idx, isSummary) {
    const t = meeting.topic.replace(/[?？.!]+$/, '');
    const prev = meeting.messages.filter(m => m.kind === 'ai' && m.staffId !== s.id).slice(-1)[0];
    const ref = prev ? `${prev.name} ${prev.title}님 말씀처럼, ` : '';
    if (isSummary) {
      const todo = meeting.staff.slice(1).map(x => `- ${x.name}: ${concreteTask(x.title, t)}`).join('\n');
      return `### 결정 사항\n- "${t}" 건은 작게 먼저 시도해 보고 2주 뒤 결과로 다시 판단합니다.\n### 할 일\n${todo || `- 전원: ${concreteTask('', t)}`}\n### 의견이 갈린 점\n- 속도와 비용 중 무엇을 먼저 볼지\n### 다음 단계\n- 2주 뒤 「${t}」 결과 숫자(방문자·반응·전환)를 표로 정리해 공유합니다.\n\n| 항목 | 이번 주 | 다음 주 |\n| --- | --- | --- |\n| 확인할 숫자 | 문의 3건 | 결제 1건 |\n| 준비물 | 상세 페이지 | 가격표 |\n\n(자동 예시 답변입니다.)`;
    }
    const title = s.title || '';
    const bank = [
      [/사장님/, [`"${t}"에 대해 오늘은 방향을 하나로 좁혀 보죠. 각자 맡은 분야에서 가장 큰 기회와 가장 큰 걱정을 하나씩 말해 주세요.`, `${ref}좋은 지적입니다. 다만 우리 인원과 시간을 생각하면 한 번에 다 할 수는 없어요. 가장 빨리 검증할 수 있는 것부터 하겠습니다.`]],
      [/총괄/, [`${ref}사장님, 직원들 의견을 모아 결정 후보로 정리해 올릴게요. 먼저 각자 맡은 분야에서 가장 큰 기회와 걱정을 하나씩 말해 주세요.`, `${ref}검수해 보니 방향은 맞습니다. 담당과 기한을 정해 맡기고, 결과는 제가 받아 확인하겠습니다.`]],
      [/제작/, [`${ref}제작팀에서는 "${t}"를 카드·편집 패키지 완성본으로 만들겠습니다. 게시 일정까지 협의해서 공유할게요.`, `${ref}초안은 나왔고, 다듬어서 바로 쓸 수 있는 형태로 낼게요.`]],
      [/영상/, [`${ref}영상팀에서는 장면 구성을 먼저 잡고, 화면이 내용과 맞는지 확인하면서 장면 영상을 만들겠습니다.`, `${ref}이미지와 영상 중 어디까지 만들지 정하면 바로 시작할게요.`]],
      [/이미지/, [`${ref}이미지 보조로 캐릭터 시트부터 준비하겠습니다. 다른 팀이 쓸 이미지 재료를 모아 공유할게요.`, `${ref}캐릭터·이미지 보조 시안을 만들어 보탤게요.`]]
    ];
    const hit = bank.find(([re]) => re.test(title));
    const lines = hit ? hit[1] : [`${ref}${title || '제'} 입장에서 "${t}"는 해볼 만하다고 봅니다. 다만 비용과 시간을 먼저 숫자로 적어 보고 정하면 좋겠습니다.`, `${ref}제 분야에서 보탤 점은, 작은 실험으로 먼저 확인하자는 것입니다.`];
    return lines[idx % lines.length] + '\n\n(자동 예시 답변)';
  }

  /* ── 회의 진행 ────────────────────────────────────────── */
  let current = null;      // 진행 중이거나 열려 있는 회의
  let running = false;
  let ctrl = null;
  let pendingOwner = [];
  let mentionQueue = [];
  let synthBusy = false;
  let speakingId = null;
  const state = { todoFilter: 'open', todoDraft: null, carryDismissed: false };

  function isHumanStaff(s) { return (s.effective || resolveStaff(s).provider) === 'human'; }
  const meetingLead = m => (m.auto ? m.staff.find(x => !isHumanStaff(x) && (x.effective || 'x') !== 'demo') : null) || m.staff.find(x => !isHumanStaff(x)) || m.staff[0];

  function aiTag(s, meeting) {
    const r = resolveOf(s, meeting);
    const p = r.provider;
    if (p === 'human') return '직접 참여';
    if (p === 'demo') return '자동 답변';
    if (p === 'manual') return `${r.app || s.model || '직접'} 채팅창`;
    if (p === 'none') return '자동 답변';
    if (r.sub) return `${r.sub}가 대신 · 자동`;
    if (p === 'bridge') return `${r.app} · PC 자동`;
    return `${PROVIDERS[p].short} API`;
  }

  function renderAttendees() {
    const box = $('#attendees'); if (!box) return;
    box.innerHTML = '참석자: ' + conf.staff.map(s => {
      const ai = aiOfStaff(s);
      return `<span class="chip"><i class="cdot" style="--ai:${ai.css}" aria-hidden="true"></i>${esc(s.emoji || '')} ${esc(s.name)} <small>${esc(s.title)} · ${esc(aiTag(s, null))}</small></span>`;
    }).join(' ');
    if (conf.staff.some(s => effectiveProvider(s) === 'manual')) box.innerHTML += `<br><span class="muted">채팅창 직원 차례가 오면 질문이 복사되고 그 AI 창이 열려요. 로그인한 ChatGPT·Gemini·Claude를 쓰니 API 요금이 없어요. 「설정」을 넣으면 그 AI는 자동으로 API로 답해요.</span>`;
    renderCost();
    renderSide();
    officeSync();
  }

  function systemPrompt(s, meeting, mode) {
    const c = meeting.company;
    const others = meeting.staff.filter(x => x.id !== s.id).map(x => `${x.name}(${x.title})`).join(', ');
    const m = MODES[meeting.mode] || MODES.free;
    const isSummary = mode === 'summary', isCeo = mode === 'ceo';
    return [
      `너는 "${c.name || 'AI 회사'}"의 ${s.title} "${s.name}"이다.`,
      c.goal ? `회사 소개: ${c.goal}` : '',
      `너의 역할: ${s.role}`,
      `지금은 사내 회의 중이다. 다른 참석자: ${others || '없음'}. "사장님"은 이 회사의 주인(사용자)이다.`,
      meeting.staff.filter(x => (x.effective || x.provider) === 'human').map(x => `${x.name}(${x.title})은 AI가 아니라 사장님 본인이다. 사장님의 말과 결정을 가장 무겁게 따른다.`).join(' '),
      '규칙:',
      '- 한국어로, 회의에서 말하듯 자연스럽게 말한다.',
      isCeo ? CEO_RULES : isSummary ? m.summary : m.rule,
      !mode && meeting.mode === 'debate' ? `- 토론 입장: **${debateSide(s, meeting)}**` : '',
      !mode ? `- 길이: ${meeting.mode === 'relay' ? '변경 설명은 짧게, 결과물은 필요한 만큼' : (LENGTHS[meeting.length] || LENGTHS.normal)}.` : '',
      !mode && meeting.mode === 'simul' ? '- 동시 답변 중이므로 다른 직원의 발언은 아직 없다. 겹치지 않게 네 담당 영역만 또렷하게 말한다.' : '',
      '- 답변은 마크다운을 써도 좋다(굵게·목록·표·코드). 표는 3열 이내로 짧게.',
      '- 다른 참석자의 발언을 대신 쓰지 않는다. 자기 이름표("이름:")를 앞에 붙이지 말고 발언 내용만 쓴다.',
      '- 확인하지 않은 수치를 사실처럼 말하지 않는다. 추정이면 추정이라고 말한다.',
      meeting.web && !mode ? '- 웹 검색으로 최신 정보를 확인하고, 확인한 사실은 어디서 봤는지 짧게 밝힌다.' : '',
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

  /* 으악이 VM 사무실 폴더: 회사의 기억을 지시문에 넣고, 결론이 나면 노트로 남긴다 */
  const vaultMem = {};
  function vaultMemoText(s, meeting) {
    const mem = vaultMem[meeting.id]; if (!mem) return '';
    const mine = mem.staff[s.id];
    if (!mem.company && !mine) return '';
    return ['', '회사의 기억 (사장님의 으악이 VM 사무실 폴더에서 불러옴):', mem.company || '', mine ? `네가 지난 회의에서 한 주장:\n${mine}` : '',
      '- 과거 결정과 할 일을 기억하는 동료처럼 말한다. 관련 있으면 "지난번에 ~로 정했죠"처럼 짚고, 그때와 입장을 바꾸면 이유를 말한다.',
      '- 사장님 노트를 근거로 쓰면 [[노트 이름]]으로 출처를 밝힌다. 기억에 없는 과거 결정을 지어내지 않는다.'].filter(Boolean).join('\n');
  }
  async function vaultLoad(meeting) {
    const V = window.AIVault;
    if (!V || V.state !== 'ready' || !V.opts.useMemory || vaultMem[meeting.id]) return;
    setRunning(true, '🗂️ 사무실 폴더에서 회사의 기억을 불러오는 중…');
    try {
      const mem = await V.memory(meeting);
      if (mem) {
        vaultMem[meeting.id] = mem;
        const c = mem.count;
        if (c.decisions || c.todos || c.notes || Object.keys(mem.staff).length)
          appendMsg({ kind: 'round', text: `🗂️ 사무실 기억 · 지난 결정 ${c.decisions} · 열린 할 일 ${c.todos} · 관련 노트 ${c.notes}${mem.notes.length ? ' (' + mem.notes.map(n => n.path.split('/').pop()).join(', ') + ')' : ''}`, at: Date.now() });
      }
    } catch (e) { alertBox('사무실 폴더를 읽지 못했어요: ' + e.message); }
  }
  async function vaultSave(meeting, manual) {
    const V = window.AIVault;
    if (!V || V.state !== 'ready') { if (manual) { showTab('logs'); alertBox('「기록」 탭에서 으악이 VM 사무실 폴더를 먼저 연결해 주세요.'); } return; }
    if (!manual && !V.opts.autoSave) return;
    try {
      const p = await V.saveMeeting(meeting, conclusionData(meeting));
      alertBox(`🗂️ 사무실 폴더에 저장했어요: ${p}`);
    } catch (e) { alertBox('사무실 폴더에 저장하지 못했어요: ' + e.message); }
  }

  function transcript(meeting) {
    const lines = meeting.messages.filter(m => !['error', 'conclusion'].includes(m.kind)).map(m =>
      m.kind === 'owner' ? `[사장님]: ${m.text}`
      : m.kind === 'carry' ? `[지난 할 일 점검]: ${(m.items || []).map(t => t.task).join(' / ')}`
      : m.kind === 'round' ? m.text
      : m.kind === 'vote' ? (m.choice ? `[사장님 투표] ${m.round}라운드 최고 의견: ${m.choice}` : '')
      : `[${m.name}(${m.title})${m.liked ? ' ⭐사장님이 좋아함' : ''}]: ${m.text}`);
    let text = lines.filter(Boolean).join('\n\n');
    if (text.length > 14000) text = '…(앞부분 생략)…\n\n' + text.slice(-14000);
    return text;
  }

  function userPrompt(s, meeting, mode) {
    const t = transcript(meeting);
    const carry = (meeting.carry || []).length && !meeting.messages.some(x => x.kind === 'ai')
      ? `[지난 할 일 점검]\n${meeting.carry.map(x => `- ${x.owner ? x.owner + ': ' : ''}${x.task}`).join('\n')}\n\n` : '';
    const ask = mode === 'summary' ? `이제 ${s.title} ${s.name}로서 회의록을 정리하라.`
      : mode === 'ceo' ? `이제 ${s.title} ${s.name}로서, 지금까지의 답변을 「총괄 종합」으로 정리하라.`
      : `이제 ${s.name}(${s.title}) 차례다. 발언하라.`;
    return `${carry}회의 안건: ${meeting.topic}\n\n` +
      (t ? `지금까지의 회의 내용:\n${t}\n\n` : '아직 아무도 발언하지 않았다. 네가 첫 발언자다.\n\n') + ask;
  }

  function snapshotStaff() {
    return conf.staff.map(s => { const r = resolveStaff(s); return { ...clone(s), effective: r.provider, effModel: r.model, app: r.app }; });
  }

  function newMeeting(topic) {
    const carry = openTodos().slice(0, 8).map(t => ({ id: t.id, task: t.task, owner: t.owner || '' }));
    return {
      id: uid(), topic, createdAt: Date.now(), updatedAt: Date.now(),
      company: clone(conf.company), staff: snapshotStaff(),
      length: $('#length').value, mode: $('#mode').value, web: $('#webOn').checked, auto: $('#autoOn').checked, rounds: 0, messages: [],
      carry, pins: []
    };
  }

  function persistMeeting(m) {
    m.updatedAt = Date.now();
    const i = logs.findIndex(x => x.id === m.id);
    if (i >= 0) logs[i] = m; else logs.unshift(m);
    saveLogs();
    renderRail();
  }

  /* ── 메시지 렌더 ──────────────────────────────────────── */
  function typingRow(label) {
    const row = el('div', 'msg typing');
    row.innerHTML = `<div class="avatar" style="--ai:var(--brand)">💭</div><div class="body">${esc(label)} <span class="dots"><i></i><i></i><i></i></span></div>`;
    const chat = $('#chat'); chat.appendChild(row); chat.scrollTop = chat.scrollHeight;
    return row;
  }

  function copyText(text, okMsg) {
    const done = () => alertBox(okMsg || '복사했어요.');
    const fail = () => alertBox('복사하지 못했어요. 글을 길게 눌러 직접 복사해 주세요.');
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, fail);
    else fail();
  }

  function bubble(m, meeting) {
    const mt = meeting || current;
    if (m.kind === 'vote') return voteBubble(m, mt, el('div', 'msg vote'));
    if (m.kind === 'conclusion') return conclusionCard(mt);
    if (m.kind === 'ceo') return ceoCard(m, mt);
    if (m.kind === 'carry') return carryCard(m);

    if (m.kind === 'round') {
      const wrap = el('div', 'msg round' + (/지난 할 일|볼트|사무실 폴더/.test(m.text) ? ' carry' : ''));
      const label = el('span', 'label', m.text);
      wrap.appendChild(label);
      return wrap;
    }

    const ai = aiOf(m);
    const wrap = el('div', 'msg ' + (m.kind === 'owner' ? 'owner' : m.kind === 'error' ? 'error' : 'ai'));
    if (m.kind !== 'owner') wrap.style.setProperty('--ai', ai.css);

    const avatar = el('div', 'avatar');
    avatar.innerHTML = `<span>${esc(m.kind === 'owner' ? '🙋' : (m.emoji || '🤖'))}</span>`;
    if (m.kind !== 'owner') {
      const dot = el('i', 'pdot', ai.dot);
      avatar.appendChild(dot);
    }
    wrap.appendChild(avatar);

    const body = el('div', 'body');
    const who = el('div', 'who');
    if (m.kind === 'owner') {
      who.innerHTML = `<span class="name">사장님(나)</span>`;
    } else {
      const name = el('button', 'name', m.name || '');
      name.type = 'button';
      name.title = '프로필 카드 열기';
      name.onclick = () => openProfile(m.staffId, mt);
      who.appendChild(name);
      if (m.title) who.appendChild(el('span', 'title', m.title));
      if (m.summary) who.appendChild(el('span', 'badge', '회의록'));
      if (m.liked) who.appendChild(el('span', 'stars', '⭐'));
      const appName = m.provider === 'bridge' ? (BRIDGE_APP[m.model] || m.model) : m.model;
      const tag = el('span', 'ai', m.kind === 'error' ? '오류' : aiTag({ provider: m.provider, model: m.model, effective: m.provider, effModel: m.model, app: appName }, mt));
      who.appendChild(tag);
    }
    if (m.ms != null) who.appendChild(el('span', 'elapsed', fmtSec(m.ms)));
    if (m.at) who.appendChild(el('span', 'elapsed', fmtTime(m.at)));    body.appendChild(who);

    const text = el('div', 'bubble md');
    text.innerHTML = fmtText(m.text) || '';
    body.appendChild(text);

    if (m.sources && m.sources.length) {
      const src = el('div', 'sources');
      src.appendChild(el('span', 'muted', '🔎 출처 '));
      m.sources.forEach((x, i) => { const a = el('a', null, `[${i + 1}] ${x.title}`); a.href = x.url; a.target = '_blank'; a.rel = 'noopener'; src.appendChild(a); });
      body.appendChild(src);
    }

    /* 메시지 액션 */
    if (m.kind === 'ai' && m.provider !== 'human' && m.text) {
      const acts = el('div', 'msg-actions');
      const cp = el('button', 'act-btn', '📋 복사');
      cp.onclick = () => copyText(m.text, '메시지를 복사했어요.');
      acts.appendChild(cp);
      if (!m.summary) {
        const rg = el('button', 'act-btn', '🔁 다시');
        rg.onclick = () => regenerate(m, mt);
        acts.appendChild(rg);
      }
      const pinOn = !!(mt && (mt.pins || []).some(p => p.id === m.id));
      const pin = el('button', 'act-btn' + (pinOn ? ' on' : ''), pinOn ? '📌 담김' : '📌 결정에 담기');
      pin.onclick = () => togglePin(m, mt, pin);
      acts.appendChild(pin);

      if (!m.summary) {
        const like = el('button', 'act-btn like' + (m.liked ? ' on' : ''), m.liked ? '⭐ 좋은 의견' : '☆ 좋은 의견');
        like.title = '좋은 의견으로 표시하면 다음 발언과 회의록에서 더 중요하게 다룹니다';
        like.onclick = () => {
          m.liked = !m.liked;
          like.className = 'act-btn like' + (m.liked ? ' on' : '');
          like.textContent = m.liked ? '⭐ 좋은 의견' : '☆ 좋은 의견';
          const owner = logs.find(x => x.messages && x.messages.includes(m)); if (owner) persistMeeting(owner);
        };
        acts.appendChild(like);
      }
      body.appendChild(acts);
    }
    if (m.kind === 'error') {
      const acts = el('div', 'msg-actions');
      const rg = el('button', 'act-btn', '🔁 다시 시도');
      rg.onclick = () => regenerate(m, mt);
      acts.appendChild(rg);
      body.appendChild(acts);
    }

    wrap.appendChild(body);
    return wrap;
  }

  function carryCard(m) {
    const wrap = el('div', 'msg carry-card');
    wrap.innerHTML = `<div class="carry-box">
      <div class="c-head">☑ 지난 할 일 점검 <span class="stamp">미완료 ${(m.items || []).length}개</span></div>
      <ul>${(m.items || []).map(t => `<li>${t.owner ? `<b>${esc(t.owner)}</b> · ` : ''}${esc(t.task)}</li>`).join('')}</ul>
      <p class="muted">회의에서 무엇을 먼저 끝낼지 정해 보세요. 끝낸 일은 「할 일」 탭에서 체크하면 돼요.</p>
    </div>`;
    return wrap;
  }

  function renderChat() {
    const chat = $('#chat');
    chat.innerHTML = '';
    current.messages.forEach(m => chat.appendChild(bubble(m, current)));
    $('#chatTitle').textContent = '📌 ' + current.topic;
    chat.scrollTop = chat.scrollHeight;
    renderProgress();
    renderSide();
  }

  function appendMsg(m) {
    if (!m.id) m.id = uid('msg');
    current.messages.push(m);
    persistMeeting(current);
    const chat = $('#chat');
    const nearBottom = chat.scrollHeight - chat.scrollTop - chat.clientHeight < 140;
    chat.appendChild(bubble(m, current));
    if (m.kind === 'ai') officeSay(m.staffId, 'talking', m.text);
    else if (m.kind === 'owner') { const me = current.staff.find(x => x.provider === 'human'); if (me) officeSay(me.id, 'talking', m.text); }
    if (nearBottom || ['conclusion', 'ceo', 'carry'].includes(m.kind)) chat.scrollTop = chat.scrollHeight;
    renderProgress();
    renderSide();
    return m;
  }

  function syncMeetingView() {
    const chatting = !!current && !$('#chatWrap').hidden;
    const ms = $('#meetingScroll'); if (ms) ms.hidden = chatting;
    if ($('#hero')) $('#hero').hidden = chatting;
  }

  function setRunning(on, status) {
    running = on;
    if (!on) { speakingId = null; if (window.AIOffice) current && current.staff.forEach(s => window.AIOffice.state(s.id, 'ready', '')); }
    if ($('#btnStop')) $('#btnStop').disabled = !on;
    if ($('#btnMore')) $('#btnMore').disabled = on;
    if ($('#btnNewMeeting')) $('#btnNewMeeting').disabled = on;
    if ($('#chatStatus')) $('#chatStatus').textContent = status || '';
    syncMeetingView();
    officeSync();
    renderProgress();
    renderSide();
  }

  /* 가상 사무실(intro.js) 연결 */
  let officeFor;
  function officeSync() {
    if (!window.AIOffice) return;
    const inM = !!current && !$('#chatWrap').hidden;
    const key = inM ? current.id : 'conf:' + JSON.stringify(conf.staff.map(s => [s.id, s.name, s.title, s.provider, s.model]));
    if (key !== officeFor) { officeFor = key; window.AIOffice.setStaff(inM ? current.staff : conf.staff, (inM ? current.company : conf.company).name); }
    window.AIOffice.meeting(inM);
    if (window.AIWork) window.AIWork.office();
  }
  function officeSay(id, st, text) {
    speakingId = st === 'talking' ? id : (speakingId === id ? null : speakingId);
    if (window.AIOffice) window.AIOffice.state(id, st, text);
    renderSide();
  }

  function flushOwner() {
    while (pendingOwner.length) appendMsg({ kind: 'owner', text: pendingOwner.shift(), at: Date.now() });
  }

  /* 직접 붙여넣기: 질문을 복사해 다른 AI 앱에 붙여넣고, 답을 다시 붙여넣는다 */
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

  /* 사장님 직접 참여 */
  function humanTurn(s, isSummary, signal) {
    const box = el('div', 'msg manual human');
    box.innerHTML = `<div class="who">${esc(s.emoji || '')} <b>${esc(s.name)}</b> <span class="title">${esc(s.title)}</span> · 내 차례예요</div>` +
      `<p class="steps">${isSummary ? '회의를 마무리해 주세요. 결정 사항과 누가 무엇을 할지 적으면 회의록으로 남아요.' : '지금까지의 의견을 보고 방향을 정하거나, 질문하거나, 지시해 주세요.'}</p>`;
    const ans = el('textarea', 'manswer'); ans.rows = isSummary ? 6 : 4;
    if (isSummary) ans.value = '결정: \n할 일: \n- ';
    ans.placeholder = isSummary ? '예) 결정: A안으로 간다. 제작팀은 금요일까지 완성본, 영상팀은 장면 영상…' : '예) 비용이 제일 걱정이에요. 0원으로 시작할 방법부터 찾아 주세요.';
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

  /* 한 직원의 답을 가져온다 (DOM 없이) */
  async function answerText(s, meeting, mode, signal) {
    const res = resolveOf(s, meeting);
    if (res.provider === 'demo') {
      await new Promise((ok, no) => {
        const t = setTimeout(ok, 650 + Math.random() * 700);
        signal && signal.addEventListener('abort', () => { clearTimeout(t); no(new DOMException('aborted', 'AbortError')); });
      });
      return { text: demoReply(s, meeting, meeting.messages.filter(m => m.staffId === s.id).length, !!mode), sources: [] };
    }
    const out = await callAIx({ provider: res.provider, model: res.model }, systemPrompt(s, meeting, mode), userPrompt(s, meeting, mode), signal, { web: meeting.web && !mode && res.provider !== 'custom' });
    return { text: out.text, sources: out.sources || [], model: out.model };
  }

  function stripName(text, s) {
    return String(text || '').replace(new RegExp('^\\[?' + String(s.name || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '[^\\]:]*\\]?\\s*:\\s*'), '').trim();
  }

  async function speak(s, mode, signal) {
    const chat = $('#chat');
    const isSummary = mode === 'summary', isCeo = mode === 'ceo';
    const typing = typingRow(`${s.emoji || ''} ${s.name} ${s.title}이(가) ${isSummary ? '회의록을 정리하는' : isCeo ? '답변을 종합하는' : '생각하는'} 중`);
    const res = resolveOf(s, current);
    officeSay(s.id, res.provider === 'human' ? 'mine' : res.provider === 'manual' ? 'waiting' : 'thinking', res.provider === 'human' ? '음… 내 생각은' : '');
    const started = performance.now();
    try {
      let text, sources = [], used = '';
      if (res.provider === 'demo') {
        const r = await answerText(s, current, mode, signal); text = r.text; sources = r.sources;
      } else if (res.provider === 'human') {
        typing.remove();
        text = await humanTurn(s, isSummary, signal);
        if (text == null) return true;
      } else if (res.provider === 'manual') {
        typing.remove();
        text = await manualTurn({ ...s, model: res.app || s.model }, systemPrompt(s, current, mode), userPrompt(s, current, mode), signal);
        if (text == null) return true;
      } else {
        const r = await answerText(s, current, mode, signal); text = r.text; sources = r.sources; used = r.model;
      }
      text = stripName(text, s);
      typing.remove();
      appendMsg({
        kind: isCeo ? 'ceo' : 'ai', staffId: s.id, emoji: s.emoji, name: s.name, title: s.title,
        provider: res.provider, model: res.provider === 'manual' ? (res.app || s.model) : (used || res.model || s.model || 'demo'),
        text, sources: sources && sources.length ? sources : undefined, summary: !!isSummary, at: Date.now(),
        ms: performance.now() - started
      });
      officeSay(s.id, 'ready', '');
      return true;
    } catch (e) {
      typing.remove();
      if (e.name === 'AbortError') return false;
      appendMsg({ kind: 'error', staffId: s.id, emoji: '⚠️', name: s.name, title: s.title, provider: res.provider, model: res.model, text: `${s.name}의 발언을 가져오지 못했습니다: ${e.message}`, at: Date.now() });
      return true;
    }
  }

  /* 동시 답변: 모든 직원에게 한꺼번에 요청 */
  async function runSimulRound(signal) {
    const list = current.staff.filter(s => !(current.auto && isHumanStaff(s)));
    const typing = typingRow(`👥 ${list.length}명이 동시에 답하는 중 — ${list.map(s => s.name).join(' · ')}`);
    setRunning(true, `${current.rounds}라운드 · ${list.length}명 동시 답변 중`);
    await Promise.all(list.map(async s => {
      const started = performance.now();
      const res = resolveOf(s, current);
      try {
        let text, sources = [], used = '';
        if (res.provider === 'demo') { const r = await answerText(s, current, false, signal); text = r.text; sources = r.sources; }
        else if (res.provider === 'manual') {
          text = await manualTurn({ ...s, model: res.app || s.model }, systemPrompt(s, current, false), userPrompt(s, current, false), signal);
          if (text == null) return;
        } else {
          const r = await answerText(s, current, false, signal); text = r.text; sources = r.sources; used = r.model;
        }
        appendMsg({
          kind: 'ai', staffId: s.id, emoji: s.emoji, name: s.name, title: s.title,
          provider: res.provider, model: res.provider === 'manual' ? (res.app || s.model) : (used || res.model || s.model || 'demo'),
          text: stripName(text, s), sources: sources && sources.length ? sources : undefined, at: Date.now(), ms: performance.now() - started
        });
        officeSay(s.id, 'ready', '');
      } catch (e) {
        if (e.name === 'AbortError') return;
        appendMsg({ kind: 'error', staffId: s.id, emoji: '⚠️', name: s.name, title: s.title, provider: res.provider, model: res.model, text: `${s.name}의 발언을 가져오지 못했습니다: ${e.message}`, at: Date.now() });
      }
    }));
    typing.remove();
  }

  async function drainMentions(signal) {
    while (mentionQueue.length) {
      const id = mentionQueue.shift();
      const s = current.staff.find(x => x.id === id);
      if (!s) continue;
      flushOwner();
      setRunning(true, `@${s.name} 호출 · 답하는 중`);
      await speak(s, false, signal);
      if (signal && signal.aborted) return;
    }
  }

  async function runRounds(n, withSummary) {
    ctrl = new AbortController();
    const signal = ctrl.signal;
    try {
      await vaultLoad(current);
      if ((current.carry || []).length && !current.carryShown) {
        current.carryShown = true;
        appendMsg({ kind: 'carry', items: current.carry.slice(), at: Date.now() });
      }
      for (let r = 0; r < n; r++) {
        current.rounds += 1;
        appendMsg({ kind: 'round', text: `— ${current.rounds}라운드 —`, at: Date.now() });
        const roundNo = current.rounds;
        if (current.mode === 'simul') {
          flushOwner();
          await drainMentions(signal);
          if (signal.aborted) return;
          await runSimulRound(signal);
        } else {
          for (const s of current.staff) {
            if (signal.aborted) return;
            if (current.auto && isHumanStaff(s)) continue;
            flushOwner();
            await drainMentions(signal);
            if (signal.aborted) return;
            setRunning(true, `${current.rounds}라운드 · ${s.name} 발언 중`);
            await speak(s, false, signal);
          }
        }
        if (signal.aborted) return;
        const speakers = roundSpeakers(current, roundNo);
        if (speakers.length >= 2) appendMsg({ kind: 'vote', round: roundNo, choice: null, at: Date.now() });
        renderProgress();
      }
      if (withSummary && !signal.aborted) {
        flushOwner();
        const lead = meetingLead(current);
        setRunning(true, `${lead.name}이(가) 회의록 정리 중`);
        await speak(lead, 'summary', signal);
        const last = current.messages[current.messages.length - 1];
        if (last && last.summary) { appendMsg({ kind: 'conclusion', at: Date.now() }); vaultSave(current, false); }
        else if (last && last.kind === 'error') { /* 오류는 그대로 남긴다 */ }
      }
    } finally {
      flushOwner();
      setRunning(false, ctrl.signal.aborted ? '멈췄습니다. 「한 라운드 더」로 이어서 할 수 있어요.' : '회의가 끝났습니다. 기록은 「기록」 탭에 저장됐어요.');
      renderSide();
    }
  }

  function openMeeting(m) {
    current = m;
    $('#meetingSetup').hidden = true;
    $('#chatWrap').hidden = false;
    renderChat();
    setRunning(false, '');
    showTab('meeting');
    syncMeetingView();
  }

  /* 적던 안건·회의 설정은 시작을 누르지 않아도 저장한다 (이 기기) */
  const DRAFT = 'aico_draft_v1';
  const draftSel = ['mode', 'rounds', 'length'], draftChk = ['webOn', 'autoOn', 'summaryOn'];
  function saveDraft() {
    const d = { topic: $('#topic').value };
    draftSel.forEach(k => { d[k] = $('#' + k).value; });
    draftChk.forEach(k => { d[k] = $('#' + k).checked; });
    saveRaw(DRAFT, d);
    const n = $('#draftNote'); if (n) n.hidden = !d.topic.trim();
  }
  function loadDraft() {
    const d = load(DRAFT, null); if (!d || typeof d !== 'object') return;
    if (typeof d.topic === 'string') $('#topic').value = d.topic;
    draftSel.forEach(k => { const s = $('#' + k); if ([...s.options].some(o => o.value === d[k])) s.value = d[k]; });
    draftChk.forEach(k => { if (typeof d[k] === 'boolean') $('#' + k).checked = d[k]; });
    $('#draftNote').hidden = !$('#topic').value.trim();
  }
  loadDraft();
  ['input', 'change'].forEach(ev => $('#meetingSetup').addEventListener(ev, saveDraft));
  $('#meetingSetup').addEventListener('click', () => setTimeout(() => { if (!current) saveDraft(); }, 0));

  /* ── v39: VM 회의 통합 (새 화면 없이 이 앱의 회의실·기록 안에서 접수·진행·결과) ── */
  const VM = {
    repo: 'sw391011-png/sw391011-png.github.io', patKey: 'aico_gh_pat', reqKey: 'aico_vm_reqs_v1',
    data: null, loadError: '', filter: 'all', mode: load('aico_meet_mode', 'vm') === 'normal' ? 'normal' : 'vm',
    gh: { state: 'none', login: '', err: '' }, firstRender: true
  };
  let ghPat = ''; try { ghPat = localStorage.getItem(VM.patKey) || ''; } catch (e) { ghPat = ''; }
  let vmReqs = load(VM.reqKey, []); if (!Array.isArray(vmReqs)) vmReqs = [];

  function ghApi(path, opts) {
    const o = Object.assign({}, opts || {});
    const headers = Object.assign({ 'Accept': 'application/vnd.github+json' }, o.headers || {});
    if (ghPat) headers.Authorization = 'Bearer ' + ghPat;
    o.headers = headers;
    return fetch('https://api.github.com' + path, o).then(async res => {
      if (!res.ok) {
        let msg = 'HTTP ' + res.status;
        try { const j = await res.json(); if (j && j.message) msg = j.message; } catch (e) {}
        throw Object.assign(new Error(msg), { status: res.status });
      }
      return res.json();
    });
  }

  function vmTimeMs(when) {
    const t = Date.parse(String(when || '').replace(' ', 'T') + ':00+09:00');
    return isNaN(t) ? 0 : t;
  }
  function vmList() {
    const arr = (VM.data && Array.isArray(VM.data.meetings)) ? VM.data.meetings.slice() : [];
    return arr.sort((a, b) => vmTimeMs(b.when) - vmTimeMs(a.when));
  }
  function vmFind(when) { return vmList().find(m => String(m.when) === String(when) || String(m.file) === String(when)); }
  function vmConclusion(m) { return (m.sections || []).find(s => /결론/.test(s.heading || '')) || null; }
  function vmSectionsHtml(m, skipConclusion) {
    return (Array.isArray(m.sections) ? m.sections : []).map(s => {
      const c = /결론/.test(s.heading || '');
      if (skipConclusion && c) return '';
      return '<div class="vm-sec' + (c ? ' conclusion' : '') + '"><h4>' + esc(s.heading || '') + '</h4><div class="vm-sec-body">' + md(s.body || '') + '</div></div>';
    }).join('');
  }
  function vmMarkdown(m) {
    return '# AI 회사 회의 — ' + (m.when || '') + '\n\n**안건:** ' + (m.agenda || '') + '\n\n' +
      (m.sections || []).map(s => '## ' + (s.heading || '') + '\n\n' + (s.body || '')).join('\n\n') + '\n';
  }
  /* 결론 카드의 「할 일」 목록을 (담당자, 할 일)로 뽑는다 */
  function vmTodoItems(m) {
    const c = vmConclusion(m); if (!c) return [];
    const lines = String(c.body || '').replace(/\r/g, '').split('\n');
    let inTodo = false; const out = [];
    lines.forEach(line => {
      if (/^\s*(?:\*\*|#{2,4}\s*)\s*할\s*일/.test(line)) { inTodo = true; return; }
      if (inTodo && /^\s*(?:\*\*|#{2,4}\s*)\s*(결정|갈린|다음|비고)/.test(line)) inTodo = false;
      if (!inTodo) return;
      const mm = line.match(/^\s*[-*•]\s+(.+)$/); if (!mm) return;
      let s = mm[1].trim(), owner = '', task = s;
      const om = s.match(/^\(([^)]+)\)\s*(.+)$/);
      if (om) { owner = om[1].trim(); task = om[2].trim(); }
      else { const cm = s.match(/^([^:：]{1,24})[:：]\s*(.+)$/); if (cm) { owner = cm[1].trim(); task = cm[2].trim(); } }
      if (task) out.push({ owner, task });
    });
    return out;
  }
  function vmOpenTodos(m) {
    const items = vmTodoItems(m);
    if (!items.length) return alertBox('결론 카드에서 「할 일」 목록을 찾지 못했어요.');
    const owners = [...new Set(items.map(it => it.owner).filter(Boolean))];
    const fake = { id: 'vm:' + (m.when || m.agenda || 'meeting'), topic: m.agenda || 'VM 회의', staff: owners.map(n => ({ name: n })) };
    openTodoFrom({ sections: [{ title: '할 일', items: items.map(it => (it.owner ? it.owner + ': ' : '') + it.task) }] }, fake);
  }

  /* GitHub 토큰 상태 */
  function renderVmGh() {
    const st = $('#vmGhStatus'), form = $('#vmGhForm'), clr = $('#vmGhClear');
    if (!st) return;
    const s = VM.gh.state;
    st.className = 'vm-gh-status ' + (s === 'on' ? 'on' : s === 'err' ? 'err' : 'off');
    if (s === 'on') st.innerHTML = '● GitHub 연결됨 · <b>@' + esc(VM.gh.login || '') + '</b>';
    else if (s === 'checking') st.textContent = '○ GitHub 연결 확인 중…';
    else if (s === 'err') st.textContent = '⚠️ GitHub 토큰 연결 실패' + (VM.gh.err ? ' · ' + VM.gh.err : '');
    else st.textContent = '○ GitHub 토큰 미연결 — 연결하면 앱 안에서 바로 접수돼요';
    if (form) form.hidden = (s === 'on');
    if (clr) clr.hidden = !ghPat;
    const b = $('#btnVmStart'), hint = $('#vmStartHint');
    if (b) b.textContent = ghPat ? '🏢 VM 회의 시작 (바로 접수)' : '🌐 VM 회의 시작 (GitHub 이슈 화면)';
    if (hint) hint.textContent = ghPat ? '버튼을 누르면 이 앱 안에서 GitHub 이슈가 만들어지고 바로 접수돼요.' : '토큰이 없으면 GitHub 이슈 작성 화면이 열려요. 「Submit new issue」만 누르면 접수돼요.';
  }
  async function vmGhCheck() {
    if (!ghPat) { VM.gh = { state: 'none', login: '', err: '' }; renderVmGh(); return; }
    VM.gh = { state: 'checking', login: '', err: '' }; renderVmGh();
    try {
      const j = await ghApi('/user');
      VM.gh = { state: 'on', login: (j && j.login) || '', err: '' };
    } catch (e) {
      VM.gh = { state: 'err', login: '', err: e.message || '연결 실패' };
    }
    renderVmGh();
    if (VM.gh.state === 'on' && vmReqs.some(r => !r.meetingWhen)) refreshVmReqs();
  }

  /* 실행 방식: 일반 AI 회의 ↔ VM 회의 */
  function setMeetMode(mode) {
    VM.mode = mode === 'normal' ? 'normal' : 'vm';
    try { saveRaw('aico_meet_mode', VM.mode); } catch (e) {}
    $$('#meetModePick [data-meetmode]').forEach(b => b.classList.toggle('on', b.dataset.meetmode === VM.mode));
    const vp = $('#vmPane'), np = $('#normalPane');
    if (vp) vp.hidden = VM.mode !== 'vm';
    if (np) np.hidden = VM.mode !== 'normal';
  }
  $$('#meetModePick [data-meetmode]').forEach(b => b.addEventListener('click', () => setMeetMode(b.dataset.meetmode)));

  /* 내 VM 회의 접수 현황 */
  function renderVmTracker() {
    const box = $('#vmTracker'); if (!box) return;
    if (!vmReqs.length) { box.hidden = true; box.innerHTML = ''; return; }
    box.hidden = false;
    let html = '<details class="vm-meet" open data-vmkey="track"><summary><span class="vm-meet-title">📋 내 VM 회의 접수 현황 (' + vmReqs.length + ')</span><span class="vm-meet-meta">접수한 안건의 진행 상태 · 20초마다 확인</span></summary>';
    vmReqs.forEach(r => {
      const m = r.meetingWhen ? vmFind(r.meetingWhen) : null;
      let badge, status;
      if (m) { badge = '<span class="vm-badge done">✅ 회의 완료</span>'; status = '결과가 나왔어요 · ' + esc(m.when) + ' KST'; }
      else if (r.state === 'closed') { badge = '<span class="vm-badge done">✅ 이슈 처리됨</span>'; status = '회의록 반영을 확인하는 중…'; }
      else { badge = '<span class="vm-badge open">⏳ 진행 중</span>'; status = '보통 5분 안에 결과가 나와요'; }
      html += '<div class="vm-req"><div class="vm-req-main"><b>' + badge + esc(r.agenda) + '</b>' +
        '<span class="muted">#' + esc(r.number) + ' · ' + fmtTime(r.at) + ' 접수 · ' + status + '</span></div>' +
        '<div class="vm-actions">' +
        (m ? '<button type="button" class="primary" data-vmtrack="' + esc(m.when) + '">결과 보기</button>' : '') +
        '<button type="button" class="ghost" data-vmopen="' + esc(r.url || ('https://github.com/' + VM.repo + '/issues/' + r.number)) + '">이슈 #' + esc(r.number) + ' ↗</button>' +
        (!m ? '<button type="button" class="ghost" data-vmrefresh="1">상태 새로고침</button>' : '') +
        '</div></div>';
    });
    html += '</details>';
    box.innerHTML = html;
    box.querySelectorAll('[data-vmtrack]').forEach(b => b.onclick = () => { const m = vmFind(b.dataset.vmtrack); if (m) { VM.filter = 'vm'; showTab('logs'); viewVmLog(m); } });
    box.querySelectorAll('[data-vmopen]').forEach(b => b.onclick = () => window.open(b.dataset.vmopen, '_blank', 'noopener'));
    box.querySelectorAll('[data-vmrefresh]').forEach(b => b.onclick = () => { b.disabled = true; refreshVmReqs().finally(() => { b.disabled = false; }); });
  }

  /* VM 회의 결과 (meetings.json) — 회의실 탭 안에서 최신 결론 + 펼쳐 보기 */
  function renderVmResults(force) {
    const box = $('#vmResults'); if (!box) return;
    const updated = $('#vmResultsUpdated');
    if (!VM.data) {
      if (updated) updated.textContent = VM.loadError ? 'VM 회의록을 아직 불러오지 못했어요. 잠시 뒤 자동으로 다시 시도해요.' : 'VM 회의 발언·결론 불러오는 중…';
      if (force) box.innerHTML = '<p class="muted">불러오는 중…</p>';
      return;
    }
    const ms = vmList();
    if (updated) updated.textContent = '마지막 갱신: ' + (VM.data.updated_at || '') + ' · 회의 ' + ms.length + '건 · 30초마다 자동 갱신';
    if (!ms.length) { box.innerHTML = '<p class="vm-empty">아직 VM 회의가 없어요. 위에서 안건을 넣어 첫 회의를 시작해 보세요.</p>'; return; }
    const openKeys = new Set([...box.querySelectorAll('details.vm-meet[open]')].map(d => d.dataset.vmkey));
    if (VM.firstRender) openKeys.add('m0');
    const latest = ms[0], lc = vmConclusion(latest);
    let html = '<div class="vm-latest">' +
      '<div class="vm-meet-meta"><span class="vm-badge vm">🏢 VM 회의</span> ' + esc(latest.when || '') + ' KST · 최신</div>' +
      '<h3>📌 ' + esc(latest.agenda || '') + '</h3>' +
      (lc ? '<div class="vm-sec conclusion"><h4>' + esc(lc.heading || '결론') + '</h4><div class="vm-sec-body">' + md(lc.body || '') + '</div></div>'
          : '<p class="vm-empty">아직 결론 카드가 없어요. 아래 발언을 확인해 보세요.</p>') +
      '<div class="vm-actions">' +
      '<button type="button" class="primary" data-vmtodo="' + esc(latest.when) + '">☑ 할 일로 옮기기</button>' +
      '<button type="button" data-vmlog="' + esc(latest.when) + '">🗂️ 기록에서 전체 보기</button>' +
      '</div>' +
      (latest.file ? '<p class="vm-note">원본 마크다운: <a href="meetings/' + encodeURIComponent(latest.file) + '" target="_blank" rel="noopener">' + esc(latest.file) + '</a></p>' : '') +
      '<details class="vm-meet" data-vmkey="m0"' + (openKeys.has('m0') ? ' open' : '') + '><summary><span class="vm-meet-title">💬 발언 전체 보기 (' + ((latest.sections || []).length) + '개)</span><span class="vm-meet-meta">' + esc(latest.when || '') + ' · ' + esc(latest.agenda || '') + '</span></summary>' +
      vmSectionsHtml(latest, !!lc) + '</details>' +
      '</div>';
    if (ms.length > 1) {
      html += '<div class="vm-logsec-title">이전 VM 회의 ' + (ms.length - 1) + '건</div>';
      ms.slice(1).forEach((m, i) => {
        const key = 'm' + (i + 1);
        html += '<details class="vm-meet" data-vmkey="' + key + '"' + (openKeys.has(key) ? ' open' : '') + '>' +
          '<summary><span class="vm-meet-title">📌 ' + esc(m.agenda || '') + '</span><span class="vm-meet-meta">' + esc(m.when || '') + ' KST · 발언 ' + ((m.sections || []).length) + '개</span></summary>' +
          vmSectionsHtml(m) +
          '<div class="vm-actions"><button type="button" data-vmtodo="' + esc(m.when) + '">☑ 할 일로 옮기기</button><button type="button" data-vmlog="' + esc(m.when) + '">🗂️ 기록에서 보기</button></div>' +
          (m.file ? '<p class="vm-note">원본 마크다운: <a href="meetings/' + encodeURIComponent(m.file) + '" target="_blank" rel="noopener">' + esc(m.file) + '</a></p>' : '') +
          '</details>';
      });
    }
    box.innerHTML = html;
    VM.firstRender = false;
    box.querySelectorAll('[data-vmtodo]').forEach(b => b.onclick = () => { const m = vmFind(b.dataset.vmtodo); if (m) vmOpenTodos(m); });
    box.querySelectorAll('[data-vmlog]').forEach(b => b.onclick = () => { const m = vmFind(b.dataset.vmlog); if (m) { VM.filter = 'vm'; showTab('logs'); viewVmLog(m); } });
  }

  function matchVmReqs() {
    if (!VM.data || !vmReqs.length) return false;
    const ms = vmList(); const norm = s => String(s || '').replace(/\s+/g, ' ').trim().toLowerCase();
    let ch = false;
    vmReqs.forEach(r => {
      if (r.meetingWhen) return;
      let hit = ms.find(m => norm(m.agenda) === norm(r.agenda));
      if (!hit) hit = ms.find(m => { const mt = vmTimeMs(m.when); return mt && mt >= (r.at || 0) - 5 * 60000 && mt <= (r.at || 0) + 30 * 60000; });
      if (hit) { r.meetingWhen = hit.when; r.meetingFile = hit.file || ''; ch = true; }
    });
    if (ch) saveRaw(VM.reqKey, vmReqs);
    return ch;
  }

  async function refreshVmReqs() {
    const pending = vmReqs.filter(r => !r.meetingWhen).slice(0, 3);
    let ch = false;
    for (const r of pending) {
      try {
        const j = await ghApi('/repos/' + VM.repo + '/issues/' + r.number);
        if (j.state && j.state !== r.state) { r.state = j.state; ch = true; }
        if (j.state === 'closed' && !r.closedAt) { r.closedAt = Date.parse(j.closed_at) || Date.now(); ch = true; }
      } catch (e) { /* 토큰 없음·한도 초과 등은 조용히 넘어간다 */ }
    }
    if (matchVmReqs()) ch = true;
    if (ch) saveRaw(VM.reqKey, vmReqs);
    renderVmTracker();
  }

  /* meetings.json 불러오기 (30초 자동 갱신) */
  async function loadVmData() {
    try {
      const res = await fetch('meetings.json?t=' + Date.now(), { cache: 'no-store' });
      if (!res.ok) throw new Error(res.status);
      const data = await res.json();
      const sig = JSON.stringify(data);
      const changed = !VM.data || VM._sig !== sig;
      VM.data = data; VM._sig = sig; VM.loadError = '';
      if (matchVmReqs()) renderVmTracker();
      if (changed) {
        renderVmResults();
        renderVmTracker();
        const lv = $('#logView');
        if ($('#tab-logs') && $('#tab-logs').classList.contains('active') && (!lv || lv.hidden)) renderLogs();
      } else if (VM.loadError) { renderVmResults(); }
    } catch (e) {
      VM.loadError = String(e.message || e);
      const updated = $('#vmResultsUpdated');
      if (updated && !VM.data) updated.textContent = 'VM 회의록을 아직 불러오지 못했어요. 잠시 뒤 자동으로 다시 시도해요.';
      else if (updated) updated.textContent = 'VM 회의록 갱신에 실패했어요 · 잠시 뒤 다시 시도해요 (' + (VM.data.updated_at || '') + ') ';
    }
  }

  /* VM 회의 시작: 토큰이 있으면 앱 안에서 GitHub API로 [VM회의] 이슈 생성, 없으면 이슈 작성 화면 안내 */
  async function vmStart() {
    const agenda = ($('#topic').value || '').trim();
    if (!agenda) { $('#topic').focus(); return alertBox('회의 안건을 입력해 주세요.'); }
    const title = '[VM회의] ' + agenda;
    const body = '> 이 이슈를 제출하면 으악이 VM이 회의를 시작합니다. 제목을 바꾸지 마세요.\n\n' + agenda;
    if (!ghPat) {
      const url = 'https://github.com/' + VM.repo + '/issues/new?title=' + encodeURIComponent(title) + '&body=' + encodeURIComponent(body);
      window.open(url, '_blank', 'noopener');
      alertBox('GitHub 이슈 작성 화면을 열었어요. 「Submit new issue」를 누르면 접수돼요.');
      return;
    }
    const btn = $('#btnVmStart'); const old = btn ? btn.textContent : '';
    if (btn) { btn.disabled = true; btn.textContent = '⏳ 접수 중…'; }
    try {
      const issue = await ghApi('/repos/' + VM.repo + '/issues', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, body })
      });
      vmReqs.unshift({ id: uid(), number: issue.number, agenda, title: issue.title || title, url: issue.html_url, at: Date.now(), state: 'open' });
      vmReqs = vmReqs.slice(0, 8); saveRaw(VM.reqKey, vmReqs);
      $('#topic').value = ''; saveDraft();
      alertBox('✅ VM 회의를 접수했어요 (#' + issue.number + '). 보통 5분 안에 결과가 나와요.');
      renderVmTracker();
      setTimeout(() => refreshVmReqs(), 4000);
    } catch (e) {
      const extra = e.status === 403 ? ' · 토큰에 Issues 쓰기(repo) 권한이 있는지 확인해 주세요.' : e.status === 401 ? ' · 토큰이 만료됐을 수 있어요. 다시 저장해 주세요.' : '';
      alertBox('VM 회의를 접수하지 못했어요: ' + e.message + extra);
      if (e.status === 401) { ghPat = ''; try { localStorage.removeItem(VM.patKey); } catch (err) {} VM.gh = { state: 'none', login: '', err: '' }; renderVmGh(); }
      else if (e.status === 403) { VM.gh = { state: 'err', login: '', err: e.message }; renderVmGh(); }
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = old; }
    }
  }

  $('#vmGhSave')?.addEventListener('click', () => {
    const v = ($('#vmGhPat').value || '').trim();
    if (!v) return alertBox('GitHub 토큰을 붙여넣어 주세요.');
    if (!/^(ghp_|github_pat_|gho_|ghu_|ghs_)/.test(v)) alertBox('토큰이 ghp_… 또는 github_pat_… 모양인지 확인해 주세요.');
    ghPat = v; try { localStorage.setItem(VM.patKey, v); } catch (e) {}
    const inp = $('#vmGhPat'); if (inp) inp.value = '';
    vmGhCheck();
  });
  $('#vmGhClear')?.addEventListener('click', () => {
    if (!confirm('저장된 GitHub 토큰을 지울까요?')) return;
    ghPat = ''; try { localStorage.removeItem(VM.patKey); } catch (e) {}
    VM.gh = { state: 'none', login: '', err: '' }; renderVmGh();
  });
  $('#btnVmStart')?.addEventListener('click', vmStart);
  $('#btnVmAllLogs')?.addEventListener('click', () => { VM.filter = 'vm'; showTab('logs'); });

  setMeetMode(VM.mode);
  renderVmGh();
  if (ghPat) vmGhCheck();
  renderVmTracker();
  loadVmData();
  setInterval(loadVmData, 30000);
  setInterval(() => { if (vmReqs.some(r => !r.meetingWhen) && document.visibilityState === 'visible') refreshVmReqs(); }, 20000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { loadVmData(); if (ghPat && vmReqs.some(r => !r.meetingWhen)) refreshVmReqs(); } });

  /* 일반 AI 회의 시작 (v39에서 되살림: 기존에는 VM 화면으로 튕겼다) */
  $('#btnStart').addEventListener('click', () => {
    const topic = $('#topic').value.trim();
    if (!topic) { $('#topic').focus(); return alertBox('회의 안건을 입력해 주세요.'); }
    if (!conf.staff.length) return alertBox('직원을 먼저 추가해 주세요.');
    current = newMeeting(topic);
    persistMeeting(current);
    $('#topic').value = ''; saveDraft();
    $('#meetingSetup').hidden = true;
    $('#chatWrap').hidden = false;
    renderChat();
    syncMeetingView();
    runRounds(parseInt($('#rounds').value, 10), $('#summaryOn').checked);
  });

  $('#btnStop').addEventListener('click', () => { if (ctrl) ctrl.abort(); });
  $('#btnMore').addEventListener('click', () => {
    if (running || !current) return;
    current.staff = snapshotStaff();
    runRounds(1, $('#summaryOn').checked);
  });
  $('#btnNewMeeting').addEventListener('click', () => {
    if (running) { alertBox('진행 중인 회의를 먼저 멈춰 주세요.'); return; }
    current = null;
    $('#chatWrap').hidden = true;
    $('#meetingSetup').hidden = false;
    syncMeetingView();
    renderAttendees();
    renderCarryHint();
    renderSide();
    officeSync();
    showTab('meeting');
  });
  $('#interject').addEventListener('submit', e => { e.preventDefault(); sendOwner(); });

  /* ── 총괄 종합 ─────────────────────────────────────────── */
  $('#btnCeo').addEventListener('click', () => ceoSummary());

  async function ceoSummary() {
    if (!current) return alertBox('먼저 회의를 열어 주세요.');
    if (synthBusy) return;
    if (!current.messages.some(m => m.kind === 'ai')) return alertBox('아직 직원 답변이 없어요. 조금 기다린 뒤 다시 눌러 주세요.');
    const lead = meetingLead(current) || current.staff[0];
    const res = resolveOf(lead, current);
    synthBusy = true;
    const btn = $('#btnCeo');
    const old = btn.textContent;
    btn.disabled = true; btn.textContent = '⏳ 종합 중…';
    const typing = typingRow(`${lead.name}이(가) 지금까지 답변을 종합하는 중`);
    const started = performance.now();
    try {
      let text, sources = [], used = '';
      if (res.provider === 'human') {
        typing.remove();
        text = await humanTurn(lead, false, new AbortController().signal);
        if (text == null) return;
      } else if (res.provider === 'manual') {
        typing.remove();
        text = await manualTurn({ ...lead, model: res.app || lead.model }, systemPrompt(lead, current, 'ceo'), userPrompt(lead, current, 'ceo'), new AbortController().signal);
        if (text == null) return;
      } else {
        const r = await answerText(lead, current, 'ceo', new AbortController().signal);
        text = r.text; sources = r.sources; used = r.model;
      }
      typing.remove();
      appendMsg({ kind: 'ceo', staffId: lead.id, emoji: lead.emoji, name: lead.name, title: lead.title, provider: res.provider, model: used || res.model, text: stripName(text, lead), sources: sources.length ? sources : undefined, at: Date.now(), ms: performance.now() - started });
      alertBox('🐢 총괄 종합을 만들었어요.');
    } catch (e) {
      typing.remove();
      if (e.name !== 'AbortError') alertBox('종합하지 못했어요: ' + e.message);
    } finally {
      synthBusy = false; btn.disabled = false; btn.textContent = old;
    }
  }

  function ceoCard(m, meeting) {
    const secs = parseConclusion(m.text);
    const card = el('div', 'ceo-card');
    card.innerHTML = `<div class="c-head">🐢 총괄 종합 <span class="stamp">${m.ms != null ? fmtSec(m.ms) : ''}</span></div>
      <div class="c-topic">${esc(meeting ? meeting.topic : '')}</div>
      <div class="meta">${esc(m.name || '')} ${esc(m.title || '')} · ${fmtTime(m.at || Date.now())}</div>` +
      secs.map(sec => `<div class="c-sec"><div class="c-title">${esc(sec.title)}</div><ul>${sec.items.map(i => `<li>${esc(i)}</li>`).join('')}</ul></div>`).join('');
    const row = el('div', 'row');
    const cp = el('button', 'ghost', '📋 복사');
    cp.onclick = () => copyText(m.text, '총괄 종합을 복사했어요.');
    const md = el('button', 'ghost', '⬇️ .md');
    md.onclick = () => download(`총괄종합-${safeName(meeting ? meeting.topic : '회의')}.md`, m.text, 'text/markdown;charset=utf-8');
    const todo = el('button', 'primary', '☑ 할 일로 옮기기');
    todo.onclick = () => openTodoFrom({ sections: secs }, meeting || current);
    row.append(todo, cp, md);
    card.appendChild(row);
    return card;
  }

  /* ── @멘션 ───────────────────────────────────────────── */
  function staffNames(meeting) {
    const list = (meeting && meeting.staff) || conf.staff;
    return list.map(s => s.name).filter(Boolean).sort((a, b) => b.length - a.length);
  }
  function findMentioned(text, meeting) {
    const t = String(text || '');
    const list = (meeting && meeting.staff) || conf.staff;
    return list.find(s => s.name && t.includes('@' + s.name)) || null;
  }

  const pop = $('#mentionPop');
  let popSel = 0, popItems = [];
  function closeMention() { pop.hidden = true; popItems = []; }
  function updateMention() {
    const ta = $('#ownerMsg');
    const before = ta.value.slice(0, ta.selectionStart);
    const m = before.match(/(?:^|\s)@([^\s@]*)$/);
    if (!m) return closeMention();
    const q = m[1].toLowerCase();
    const list = conf.staff.filter(s => s.name && (s.name.toLowerCase().includes(q) || (s.title || '').toLowerCase().includes(q)));
    if (!list.length) {
      pop.innerHTML = `<div class="mention-empty">「@${esc(q)}」에 맞는 직원이 없어요.</div>`;
      pop.hidden = false; popItems = []; return;
    }
    popItems = list;
    popSel = Math.min(popSel, list.length - 1);
    pop.innerHTML = list.map((s, i) => {
      const ai = aiOfStaff(s);
      return `<button type="button" class="mention-item${i === popSel ? ' sel' : ''}" data-i="${i}">
        <span class="mi-av" style="--ai:${ai.css}">${esc(s.emoji || '🙂')}</span>
        <b>${esc(s.name)}</b><span class="mi-sub">${esc(s.title || '')}</span></button>`;
    }).join('');
    pop.hidden = false;
    pop.querySelectorAll('.mention-item').forEach(b => {
      b.onclick = () => pickMention(Number(b.dataset.i));
    });
  }
  function pickMention(i) {
    const s = popItems[i]; if (!s) return;
    const ta = $('#ownerMsg');
    const caret = ta.selectionStart;
    const before = ta.value.slice(0, caret);
    const after = ta.value.slice(caret);
    const replaced = before.replace(/(^|\s)@([^\s@]*)$/, (m0, sp) => sp + '@' + s.name + ' ');
    ta.value = replaced + after;
    ta.focus();
    const pos = replaced.length;
    ta.setSelectionRange(pos, pos);
    closeMention();
    autoGrow(ta);
  }

  function autoGrow(ta) { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 150) + 'px'; }
  $('#ownerMsg').addEventListener('input', e => { autoGrow(e.target); updateMention(); });
  $('#ownerMsg').addEventListener('click', updateMention);
  $('#ownerMsg').addEventListener('keydown', e => {
    if (!pop.hidden && popItems.length) {
      if (e.key === 'ArrowDown') { e.preventDefault(); popSel = (popSel + 1) % popItems.length; updateMention(); return; }
      if (e.key === 'ArrowUp') { e.preventDefault(); popSel = (popSel - 1 + popItems.length) % popItems.length; updateMention(); return; }
      if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); pickMention(popSel); return; }
      if (e.key === 'Escape') { e.preventDefault(); closeMention(); return; }
    }
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); sendOwner(); }
  });
  document.addEventListener('click', e => { if (!e.target.closest('#mentionPop') && e.target !== $('#ownerMsg')) closeMention(); });

  function sendOwner() {
    if (!current) return alertBox('먼저 회의를 시작해 주세요.');
    const ta = $('#ownerMsg');
    const v = ta.value.trim();
    if (!v) return;
    ta.value = ''; autoGrow(ta); closeMention();
    const mention = findMentioned(v, current);
    if (running) {
      pendingOwner.push(v);
      if (mention) mentionQueue.push(mention.id);
      alertBox(mention ? `@${mention.name}에게 다음 차례에 바로 전달할게요.` : '다음 발언 전에 전달할게요.');
      return;
    }
    appendMsg({ kind: 'owner', text: v, at: Date.now() });
    if (mention) {
      const c = new AbortController();
      ctrl = c;
      setRunning(true, `@${mention.name} 답하는 중`);
      speak(mention, false, c.signal).finally(() => setRunning(false, '답변을 받았어요. 「한 라운드 더」로 이어갈 수 있어요.'));
    }
  }

  /* ── 메시지 다시 만들기 ───────────────────────────────── */
  async function regenerate(m, meeting) {
    if (running) return alertBox('회의가 끝난 뒤에 다시 만들 수 있어요.');
    if (!meeting || meeting !== current) return alertBox('기록 화면에서는 다시 만들 수 없어요. 「이어서 회의하기」로 연 뒤 시도해 주세요.');
    if (m.kind === 'error') {
      const s = current.staff.find(x => x.id === m.staffId);
      current.messages = current.messages.filter(x => x !== m);
      if (s) { ctrl = new AbortController(); setRunning(true, `${s.name} 다시 시도 중`); await speak(s, false, ctrl.signal); setRunning(false, ''); }
      renderChat(); return;
    }
    const s = current.staff.find(x => x.id === m.staffId);
    if (!s) return alertBox('이 발언의 직원을 찾을 수 없어요.');
    const idx = current.messages.indexOf(m);
    if (idx < 0) return;
    const before = { ...current, messages: current.messages.slice(0, idx) };
    const res = resolveOf(s, current);
    if (res.provider === 'manual' || res.provider === 'human') {
      const text = res.provider === 'human'
        ? await humanTurn(s, false, new AbortController().signal)
        : await manualTurn({ ...s, model: res.app || s.model }, systemPrompt(s, before, false), userPrompt(s, before, false), new AbortController().signal);
      if (text == null) return;
      m.text = stripName(text, s); m.at = Date.now(); m.ms = null;
      persistMeeting(current); renderChat(); return;
    }
    const old = m.text;
    m.text = '…'; renderChat();
    try {
      const r = await answerText(s, before, false, new AbortController().signal);
      m.text = stripName(r.text, s); m.sources = r.sources && r.sources.length ? r.sources : undefined;
      m.at = Date.now(); m.ms = null; m.liked = false;
      persistMeeting(current); renderChat();
      alertBox('다시 만들었어요.');
    } catch (e) {
      m.text = old; renderChat();
      alertBox('다시 만들지 못했어요: ' + e.message);
    }
  }

  /* ── 결정에 담기(핀) ──────────────────────────────────── */
  function togglePin(m, meeting, btn) {
    if (!meeting) return;
    meeting.pins = meeting.pins || [];
    const i = meeting.pins.findIndex(p => p.id === m.id);
    if (i >= 0) meeting.pins.splice(i, 1);
    else meeting.pins.push({ id: m.id, name: m.name, title: m.title, text: m.text, at: Date.now() });
    if (logs.some(x => x.id === meeting.id)) persistMeeting(meeting);
    if (btn) {
      const on = i < 0;
      btn.classList.toggle('on', on);
      btn.textContent = on ? '📌 담김' : '📌 결정에 담기';
    }
    renderSide();
    alertBox(i >= 0 ? '결정 후보에서 뺐어요.' : '📌 결정 후보에 담았어요. 오른쪽 패널에서 볼 수 있어요.');
  }

  /* ── 할 일 보드 ───────────────────────────────────────── */
  const openTodos = () => todos.filter(t => t.status !== 'done');
  /* 완료 처리·되돌리기·삭제 — 어느 화면에서 하든 같은 규칙(바뀐 시각 u를 남겨 기기끼리 맞춘다) */
  function markDone(t, done) {
    t.status = done ? 'done' : 'todo';
    t.doneAt = done ? Date.now() : null;
    t.u = Date.now();
    saveTodos(); renderTodos(); renderSide(); renderCarryHint(); syncVaultTodos();
  }
  function delTodo(t) {
    tombs['t:' + t.id] = Date.now();
    saveRaw(LS.tomb, tombs);
    todos = todos.filter(x => x.id !== t.id);
    saveTodos(); renderTodos(); renderSide(); renderCarryHint(); syncVaultTodos();
  }
  function delMeeting(id) {
    tombs['m:' + id] = Date.now();
    saveRaw(LS.tomb, tombs);
    logs = logs.filter(x => x.id !== id);
    saveLogs();
  }
  const todoNorm = s => String(s || '').replace(/\s+/g, ' ').replace(/^[-•*\d.\s]+/, '').trim().toLowerCase();

  function addTodos(items, meeting) {
    let added = 0;
    items.forEach(it => {
      const task = String(it.task || '').trim();
      if (!task) return;
      if (todos.some(t => todoNorm(t.task) === todoNorm(task))) return;
      todos.unshift({
        id: uid(), task, owner: String(it.owner || '').trim(), status: it.status || 'todo',
        meetingId: meeting ? meeting.id : null, topic: meeting ? meeting.topic : '',
        createdAt: Date.now(), doneAt: it.status === 'done' ? Date.now() : null, u: Date.now()
      });
      added++;
    });
    if (added) { saveTodos(); renderTodos(); renderSide(); renderCarryHint(); syncVaultTodos(); }
    return added;
  }

  function ownerFromItem(text, staff) {
    const t = String(text);
    const hit = (staff || []).find(s => s.name && t.trim().startsWith(s.name)) || (staff || []).find(s => s.name && s.name.length >= 2 && t.includes(s.name));
    if (hit) return hit.name;
    const m = t.match(/^([가-힣A-Za-z]{2,8})\s*[:：]/);
    return m ? m[1] : '';
  }

  function todoItemsFrom(data, meeting) {
    if (!data || !data.sections) return [];
    const staff = (meeting && meeting.staff) || conf.staff;
    const secs = data.sections.filter(s => /할 ?일|담당|다음 단계|다음 회의|남은 보완점/.test(s.title));
    const pool = secs.length ? secs : data.sections;
    const out = [];
    pool.forEach(sec => sec.items.forEach(text => {
      const owner = ownerFromItem(text, staff);
      const task = owner ? text.replace(new RegExp('^' + owner.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*[:：]\\s*'), '') : text;
      out.push({ task: task.replace(/\s*\(([^)]*)\)\s*$/, (m0, p) => ' (' + p + ')').trim(), owner, checked: true });
    }));
    return out;
  }

  function openTodoFrom(data, meeting) {
    const items = todoItemsFrom(data, meeting);
    if (!items.length) return alertBox('옮길 할 일을 찾지 못했어요. 결론에 「할 일」 항목이 있는지 확인해 주세요.');
    state.todoDraft = { items, meeting };
    const body = $('#todoModalBody');
    body.innerHTML = `<p class="muted">체크한 항목이 「할 일」 보드로 옮겨져요. 담당은 이름으로 자동 인식했어요(고칠 수 있어요).</p>` +
      items.map((it, i) => `<div class="row" style="align-items:flex-start">
        <label class="check" style="flex:0 0 auto;margin-top:.55rem"><input type="checkbox" data-ti="${i}" ${it.checked ? 'checked' : ''}></label>
        <div class="grow">
          <input data-task="${i}" value="${esc(it.task)}">
          <input data-owner="${i}" value="${esc(it.owner)}" placeholder="담당 (선택)" style="margin-top:.25rem;font-size:.82rem">
        </div></div>`).join('');
    body.querySelectorAll('[data-ti]').forEach(cb => cb.onchange = () => { state.todoDraft.items[Number(cb.dataset.ti)].checked = cb.checked; });
    body.querySelectorAll('[data-task]').forEach(inp => inp.oninput = () => { state.todoDraft.items[Number(inp.dataset.task)].task = inp.value; });
    body.querySelectorAll('[data-owner]').forEach(inp => inp.oninput = () => { state.todoDraft.items[Number(inp.dataset.owner)].owner = inp.value; });
    openModal('todoModal');
  }

  function renderTodos() {
    const stats = $('#todoStats');
    const open = todos.filter(t => t.status !== 'done'), done = todos.filter(t => t.status === 'done');
    const mine = open.filter(t => /나|사장/.test(t.owner || '')).length;
    if (stats) stats.innerHTML = `
      <div class="stat hot"><b>${open.length}</b><small>안 한 일</small></div>
      <div class="stat done"><b>${done.length}</b><small>끝낸 일</small></div>
      <div class="stat"><b>${todos.length}</b><small>전체</small></div>`;

    const filters = $('#todoFilters');
    if (filters) {
      const f = state.todoFilter === 'done' ? 'all' : (state.todoFilter || 'open');
      state.todoFilter = f;
      filters.innerHTML = [['open', `안 한 일 ${open.length}`], ['all', `전체 ${todos.length}`], ['done', `✅ 완료 목록 ${done.length}`]]
        .map(([k, label]) => `<button data-filter="${k}" class="${f === k ? 'on' : ''}">${label}</button>`).join('');
      filters.querySelectorAll('[data-filter]').forEach(b => b.onclick = () => {
        if (b.dataset.filter === 'done') { showDoneList(true); return; }
        state.todoFilter = b.dataset.filter; renderTodos();
      });
    }

    renderDoneList();

    const list = $('#todoList'); if (!list) return;
    const f = state.todoFilter || 'open';
    const items = f === 'open' ? open : f === 'done' ? done : todos;
    list.innerHTML = '';
    $('#todoEmpty').hidden = todos.length > 0;
    if (!items.length) {
      list.innerHTML = `<p class="muted">${f === 'open' ? '안 한 일이 없어요. 다 끝냈습니다! 🎉' : '아직 없어요.'}</p>`;
    } else {
      /* 담당별로 묶어서 */
      const groups = new Map();
      items.forEach(t => { const k = t.owner || '담당 없음'; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(t); });
      groups.forEach((arr, owner) => {
        const g = el('div');
        g.innerHTML = `<div class="todo-group-title">${esc(owner)} · ${arr.length}</div>`;
        arr.forEach(t => g.appendChild(todoRow(t)));
        list.appendChild(g);
      });
    }
    const badge = open.length;
    [$('#tabTodoBadge'), $('#bbTodoBadge')].forEach(b => { if (b) { b.textContent = badge; b.hidden = !badge; } });
  }

  /* ── 완료 목록 (끝낸 일만 따로 모아 보기) ─────────────────── */
  function showDoneList(open) {
    const box = $('#doneBox'); if (!box) return;
    box.hidden = false;
    if (open) box.open = true;
    box.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  function renderDoneList() {
    const box = $('#todoDoneList'), cnt = $('#todoDoneCount');
    const done = todos.filter(t => t.status === 'done')
      .sort((a, b) => (b.doneAt || b.u || 0) - (a.doneAt || a.u || 0));
    if (cnt) cnt.textContent = done.length;
    if (!box) return;
    box.innerHTML = '';
    if (!done.length) {
      box.innerHTML = `<p class="muted done-empty">아직 완료한 일이 없어요. 할 일을 체크하면 이곳에 완료 시각과 함께 모여요.</p>`;
      return;
    }
    done.forEach(t => {
      const row = el('div', 'done-row');
      const body = el('div', 'd-body');
      body.innerHTML = `<div class="d-task">${esc(t.task)}</div>
        <div class="d-meta">${t.owner ? `<span class="t-owner">${esc(t.owner)}</span>` : ''}
        <span class="d-when">✅ ${t.doneAt ? fmtTime(t.doneAt) + ' 완료' : '완료'}</span>
        ${t.topic ? `<span class="todo-src" title="이 회의 열기">📌 ${esc(t.topic)}</span>` : ''}</div>`;
      if (t.topic) {
        const src = body.querySelector('.todo-src');
        src.onclick = () => { const m = logs.find(x => x.id === t.meetingId); if (m) { showTab('logs'); viewLog(m); } else alertBox('연결된 회의 기록을 찾지 못했어요.'); };
      }
      const back = el('button', 'ghost d-back', '↩ 되돌리기'); back.title = '다시 안 한 일로 옮기기';
      back.onclick = () => { markDone(t, false); alertBox('다시 「안 한 일」로 옮겼어요.'); };
      const del = el('button', 'ghost danger d-del', '✕'); del.title = '완료 목록에서 지우기';
      del.onclick = () => { if (!confirm('이 항목을 지울까요?')) return; delTodo(t); };
      row.append(body, back, del);
      box.appendChild(row);
    });
  }

  function todoRow(t) {
    const row = el('div', 'todo-row' + (t.status === 'done' ? ' done' : ''));
    const cb = el('input'); cb.type = 'checkbox'; cb.checked = t.status === 'done';
    cb.onchange = () => {
      t.status = cb.checked ? 'done' : 'todo';
      t.doneAt = cb.checked ? Date.now() : null;
      t.u = Date.now();
      if (cb.checked) alertBox('✅ 완료 목록에 담았어요. 「할 일」 탭 맨 아래에서 볼 수 있어요.');
      saveTodos(); renderTodos(); renderSide(); renderCarryHint(); syncVaultTodos();
    };
    const body = el('div', 't-body');
    body.innerHTML = `<div class="t-task">${esc(t.task)}</div>
      <div class="t-meta">${t.owner ? `<span class="t-owner">${esc(t.owner)}</span>` : ''}
      ${t.topic ? `<span class="todo-src" title="이 회의 열기">📌 ${esc(t.topic)}</span>` : ''}
      <span>${t.createdAt ? fmtTime(t.createdAt) : ''}</span></div>`;
    if (t.topic) {
      const src = body.querySelector('.todo-src');
      src.onclick = () => { const m = logs.find(x => x.id === t.meetingId); if (m) { showTab('logs'); viewLog(m); } else alertBox('연결된 회의 기록을 찾지 못했어요.'); };
    }
    const del = el('button', 't-del', '✕'); del.title = '삭제';
    del.onclick = () => { if (!confirm('이 할 일을 지울까요?')) return; delTodo(t); };
    if (t.status !== 'done' && window.AIWork) {
      const give = el('button', 't-give', '🤖 맡기기'); give.title = 'AI 직원에게 이 일을 맡기기';
      give.onclick = () => window.AIWork.assignTodo(t);
      row.append(cb, body, give, del);
    } else row.append(cb, body, del);
    return row;
  }

  let vaultTodoTimer = null;
  function syncVaultTodos() {
    const V = window.AIVault;
    if (!V || V.state !== 'ready' || !V.opts.autoSave || !V.saveTodos) return;
    clearTimeout(vaultTodoTimer);
    vaultTodoTimer = setTimeout(() => { V.saveTodos(todos).catch(() => {}); }, 600);
  }

  $('#btnTodoAdd')?.addEventListener('click', () => {
    state.todoDraft = { items: [{ task: '', owner: '', checked: true }], meeting: null };
    $('#todoModalBody').innerHTML = `<p class="muted">할 일을 적고 담당을 넣어 주세요.</p>
      <div class="row" style="align-items:flex-start"><div class="grow">
        <input id="newTodoTask" placeholder="예) 상세 페이지 문구 다듬기">
        <input id="newTodoOwner" placeholder="담당 (선택) 예) 지피티" style="margin-top:.25rem;font-size:.82rem">
      </div></div>`;
    openModal('todoModal');
  });
  $('#todoModalOk')?.addEventListener('click', () => {
    const d = state.todoDraft; if (!d) return closeModal('todoModal');
    let items;
    if (d.items.length === 1 && d.items[0].manual) {
      items = d.items;
    } else {
      items = d.items.filter(it => it.checked).map(it => ({ task: it.task, owner: it.owner }));
    }
    /* 직접 추가 폼 */
    const nt = $('#newTodoTask');
    if (nt) items = [{ task: nt.value, owner: ($('#newTodoOwner') || {}).value || '' }];
    const n = addTodos(items, d.meeting);
    closeModal('todoModal');
    alertBox(n ? `할 일 ${n}개를 담았어요.` : '이미 담긴 할 일이에요.');
  });

  $('#btnTodoVault')?.addEventListener('click', async () => {
    const V = window.AIVault;
    if (!V || V.state !== 'ready') { showTab('logs'); return alertBox('「기록」 탭에서 으악이 VM 사무실 폴더를 먼저 연결해 주세요.'); }
    try {
      const lines = await V.readTodos();
      const items = lines.filter(l => !l.done).map(l => ({ task: l.text, owner: '' }));
      const n = addTodos(items, null);
      alertBox(n ? `사무실 폴더에서 할 일 ${n}개를 가져왔어요.` : '사무실 폴더에 새로 가져올 할 일이 없어요.');
    } catch (e) { alertBox('사무실 폴더를 읽지 못했어요: ' + e.message); }
  });

  function renderCarryHint() {
    const box = $('#carryHint'); if (!box) return;
    const open = openTodos();
    if (!open.length || state.carryDismissed || current) { box.hidden = true; return; }
    box.hidden = false;
    box.innerHTML = `<span>☑ <b>지난 할 일 ${open.length}개</b>가 아직 안 끝났어요.</span>
      <button type="button" id="carryAgenda">지난 할 일 점검으로 시작</button>
      <button type="button" class="ghost" id="carryDismiss">나중에</button>`;
    $('#carryAgenda').onclick = () => {
      $('#topic').value = `지난 할 일 점검: 밀린 일 ${open.length}개를 이번 주에 어떻게 끝낼까?`;
      $('#mode').value = 'free';
      renderCost();
      $('#topic').focus();
    };
    $('#carryDismiss').onclick = () => { state.carryDismissed = true; box.hidden = true; };
  }

  /* ── 오른쪽 패널 ──────────────────────────────────────── */
  function renderSide() {
    const inM = !!current && !$('#chatWrap').hidden;
    const list = inM ? current.staff : conf.staff;
    const spStaff = $('#spStaff');
    if (spStaff) {
      spStaff.innerHTML = list.map(s => {
        const ai = aiOfStaff(s, inM ? current : null);
        const tag = aiTag(s, inM ? current : null);
        const stateTxt = speakingId === s.id ? '발언 중' : (running && inM ? '대기' : '');
        return `<button type="button" class="sp-person" data-staff="${esc(s.id)}" style="--ai:${ai.css}">
          <span class="av">${esc(s.emoji || '🙂')}</span>
          <span class="p-main"><span class="p-name">${esc(s.name)}</span><span class="p-sub">${esc(s.title)} · ${esc(tag)}</span></span>
          <span class="p-state">${stateTxt}</span></button>`;
      }).join('');
      spStaff.querySelectorAll('[data-staff]').forEach(b => b.onclick = () => {
        const s = list.find(x => String(x.id) === b.dataset.staff);
        if (s) openProfile(s.id, inM ? current : null);
      });
      const c = $('#spCount'); if (c) c.textContent = `${list.length}명`;
    }
    const spTodo = $('#spTodo');
    if (spTodo) {
      const open = openTodos().slice(0, 5);
      spTodo.innerHTML = open.length
        ? open.map(t => `<div class="sp-todo-row"><input type="checkbox" data-sp="${esc(t.id)}"><span>${esc(t.task)}</span></div>`).join('')
        : `<p class="sp-empty">아직 할 일이 없어요. 결론 카드에서 「☑ 할 일로 옮기기」로 담아 보세요.</p>`;
      spTodo.querySelectorAll('[data-sp]').forEach(cb => cb.onchange = () => {
        const t = todos.find(x => x.id === cb.dataset.sp);
        if (!t) return;
        t.status = cb.checked ? 'done' : 'todo'; t.doneAt = cb.checked ? Date.now() : null; t.u = Date.now();
        saveTodos(); renderTodos(); renderSide(); renderCarryHint(); syncVaultTodos();
      });
    }
    const spPins = $('#spPins');
    if (spPins) {
      const pins = inM ? (current.pins || []) : [];
      spPins.innerHTML = pins.length
        ? pins.map(p => `<div class="sp-pin"><span class="x" data-unpin="${esc(p.id)}" title="빼기">✕</span><b>${esc(p.name)}</b><br>${esc(String(p.text).replace(/[#*`>]/g, '').slice(0, 110))}${String(p.text).length > 110 ? '…' : ''}</div>`).join('')
        : `<p class="sp-empty">${inM ? '메시지의 「📌 결정에 담기」를 누르면 여기에 모여요.' : '회의를 열면 담아둔 결정이 보여요.'}</p>`;
      spPins.querySelectorAll('[data-unpin]').forEach(b => b.onclick = () => {
        if (!current) return;
        current.pins = (current.pins || []).filter(p => p.id !== b.dataset.unpin);
        persistMeeting(current); renderChat(); renderSide();
      });
      const c = $('#spPinCount'); if (c) c.textContent = pins.length ? `${pins.length}개` : '';
    }
  }
  $('#spTodoMore')?.addEventListener('click', () => showTab('todo'));

  /* ── 진척 바 ──────────────────────────────────────────── */
  function renderProgress() {
    const box = $('#chatProgress'); if (!box || !current) return;
    const steps = [['안건', '📌'], ['1라운드', '💬'], ['투표', '🗳️'], ['반박', '🔁'], ['결론', '📋']];
    const msgs = current.messages || [];
    const hasSummary = msgs.some(m => m.summary || m.kind === 'conclusion' || m.kind === 'ceo');
    const hasVote = msgs.some(m => m.kind === 'vote');
    const rounds = current.rounds || 0;
    let cur = 0;
    if (hasSummary) cur = 4; else if (rounds >= 2) cur = 3; else if (hasVote) cur = 2; else if (rounds >= 1) cur = 1;
    box.innerHTML = steps.map(([label, icon], i) => {
      const cls = i === cur ? 'on' : i < cur ? 'done' : '';
      const text = i === 1 && rounds > 1 ? `${rounds}라운드` : label;
      return `<span class="pstep ${cls}"><i>${i < cur ? '✓' : icon}</i>${text}</span>`;
    }).join('') + (running ? `<span class="pstep on" style="margin-left:auto"><i>●</i>진행 중</span>` : '');
    const curEl = box.querySelector('.pstep.on');
    if (curEl && box.scrollWidth > box.clientWidth) curEl.scrollIntoView({ inline: 'center', block: 'nearest' });
  }

  /* ── 라운드 투표 ──────────────────────────────────────── */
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
      wrap.appendChild(el('div', 'vote-label', m.choice ? `🗳️ ${m.round}라운드 사장님 투표: ${m.choice} 승!` : `🗳️ ${m.round}라운드 최고 의견은? (누르면 다음 발언과 결론에 반영돼요)`));
      const row = el('div', 'vote-row');
      speakers.forEach(x => {
        const b = el('button', 'vote-btn' + (m.choice === x.name ? ' on' : ''), `${x.emoji || ''} ${x.name}`);
        b.onclick = () => {
          m.choice = m.choice === x.name ? null : x.name;
          const owner = logs.find(l => l.messages && l.messages.includes(m)); if (owner) persistMeeting(owner);
          draw();
        };
        row.appendChild(b);
      });
      wrap.appendChild(row);
    };
    draw();
    return wrap;
  }

  /* ── 결론 카드 ────────────────────────────────────────── */
  const KNOWN_HEADS = ['결정 사항', '결정사항', '결정', '할 일', '할일', '담당', '의견이 갈린 점', '갈린 점', '다음 단계', '다음 회의', '판정', '찬성 측 핵심', '반대 측 핵심', '최종본', '남은 보완점', '총괄 종합', 'CEO 종합', '서로 다른 의견', '결정 후보'];
  function parseConclusion(text) {
    const secs = []; let cur = null;
    const push = (title) => { cur = { title, items: [] }; secs.push(cur); };
    String(text || '').split('\n').forEach(raw => {
      let line = raw.trim();
      if (!line || /^\((체험 모드|자동 예시)/.test(line)) return;
      let h = line.match(/^#{1,4}\s*(.+?)\s*$/) || line.match(/^\*\*(.+?)\*\*\s*[:：]?\s*$/);
      if (h) { push(h[1].replace(/[:：]$/, '').trim()); return; }
      const inl = line.match(/^(?:\*\*)?([가-힣 ]{1,10}?)(?:\*\*)?\s*[:：]\s*(.+)$/);
      if (inl && KNOWN_HEADS.includes(inl[1].trim())) { push(inl[1].trim()); cur.items.push(inl[2].trim()); return; }
      if (/^\|/.test(line)) return; // 표는 카드에서 생략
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
    card.innerHTML = `<div class="c-head">📋 회의 결론 <span class="stamp">${esc(d.by)}</span></div><div class="c-topic">${esc(d.topic)}</div>` +
      `<div class="meta">${esc(d.company)} · ${esc(d.date)} · ${esc(d.mode)}</div>` +
      d.sections.map(sec => `<div class="c-sec"><div class="c-title">${esc(sec.title)}</div><ul>${sec.items.map(i => `<li>${esc(i)}</li>`).join('')}</ul></div>`).join('') +
      (d.mvp ? `<div class="c-mvp">🏆 사장님 투표 MVP: <b>${esc(d.mvp)}</b></div>` : '') +
      ((meeting.pins || []).length ? `<div class="c-sec"><div class="c-title">📌 담아둔 결정</div><div class="pin-list">${meeting.pins.map(p => `<div class="pin-item"><b>${esc(p.name)}</b> · ${esc(String(p.text).replace(/[#*`>]/g, '').slice(0, 120))}${String(p.text).length > 120 ? '…' : ''}</div>`).join('')}</div></div>` : '');
    const row = el('div', 'row');
    const todo = el('button', 'primary', '☑ 할 일로 옮기기');
    todo.onclick = () => openTodoFrom(d, meeting);
    const img = el('button', null, '🖼️ 이미지로 저장');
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
    row.append(todo, img, share, cp);
    card.appendChild(row);
    return card;
  }

  /* 결론을 1080px 폭 이미지 카드로 그린다 */
  function cardImage(d) {
    const W = 1080, P = 72, font = '"Pretendard Variable","Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",sans-serif';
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

  /* ── 예시 회의 ────────────────────────────────────────── */
  const SAMPLE = (() => {
    const st = [
      { id: 'x0', emoji: '👑', name: '나', title: '사장님', provider: 'human', effective: 'human', model: '' },
      { id: 'x1', emoji: '🐢', name: '으악이', title: '총괄 CEO', provider: 'manual', effective: 'manual', model: '뮤즈' },
      { id: 'x2', emoji: '🛠️', name: '클로드', title: '제작팀', provider: 'manual', effective: 'manual', model: 'Claude' },
      { id: 'x3', emoji: '🎬', name: '제미나이', title: '영상팀', provider: 'manual', effective: 'manual', model: 'Gemini' },
      { id: 'x4', emoji: '🎨', name: '지피티', title: '이미지 보조', provider: 'manual', effective: 'manual', model: 'ChatGPT' }
    ];
    let sn = 0;
    const say = (i, text, extra) => Object.assign({ id: 'smp' + (++sn), kind: 'ai', staffId: st[i].id, emoji: st[i].emoji, name: st[i].name, title: st[i].title, provider: st[i].provider, model: st[i].model, text, at: 0 }, extra || {});
    return {
      id: 'sample', sample: true, topic: '1인 회사의 첫 상품, 무엇으로 시작할까?', createdAt: Date.parse('2026-12-14T10:00:00+09:00'), updatedAt: 0,
      company: { name: '토마토 컴퍼니', goal: '혼자 운영하는 작은 회사. 돈을 거의 안 들이고 웹 서비스로 첫 매출을 낸다.' },
      staff: st, mode: 'free', length: 'normal', rounds: 1, pins: [],
      messages: [
        { id: 'smp-r1', kind: 'round', text: '— 1라운드 —' },
        say(0, '예산은 거의 0원이고 저녁 시간에만 일할 수 있어요. 한 달 안에 첫 매출이 나오는 걸로 골라 주세요.'),
        say(4, '사장님 조건이면 "이미 사람들이 돈 내고 있는 문제"를 더 싸고 쉽게 푸는 쪽이 맞습니다.\n\n| 후보 | 결제 의사 | 만들기 |\n| --- | --- | --- |\n| 소상공인 메뉴판 템플릿 | 높음 | 1주 |\n| 자격증 D-day 플래너 | 중간 | 2주 |\n| 중고거래 시세 확인 | 낮음 | 4주+ |\n\n셋 중 **①**이 결제 의사가 가장 확실하다고 봅니다.', { ms: 2100 }),
        say(2, "지피티 후보 중 ①은 웹 페이지 하나로 시제품을 1주 안에 만들 수 있어요. 디자인 틀 5개와 PDF 저장만 있으면 됩니다.\n\n```js\n// 메뉴판 템플릿 → PDF\nconst tpl = ['카페', '식당', '미용실', '학원', '병원'];\n```\n③은 시세 데이터를 모으는 게 어렵고 약관 문제도 있어서 첫 상품으로는 빼자고 제안합니다.", { ms: 3400 }),
        say(3, '①에 동의합니다. 영상팀에서는 장면 영상으로 보여 주면 좋겠고, 홍보는 광고비 대신 동네 가게 사장님 커뮤니티와 지역 카페에 무료 샘플 10장을 먼저 뿌리는 게 좋겠어요.\n\n- 반응을 숫자로 보면 가격도 정할 수 있어요\n- (추정) 무료 10명 중 2명만 유료로 넘어와도 첫 매출이에요', { liked: true, ms: 1800 }),
        { id: 'smp-v1', kind: 'vote', round: 1, choice: '클로드' },
        say(1, '### 결정 사항\n- 첫 상품은 소상공인 메뉴판·안내문 템플릿으로 간다\n- 중고거래 시세 도구는 데이터 문제로 보류\n### 할 일\n- 클로드: 템플릿 5종 카드·편집 패키지 완성본 (이번 주 일요일)\n- 제미나이: 장면 영상 1개 (금요일)\n- 지피티: 캐릭터 시트와 이미지 재료 (다음 주 수요일)\n### 의견이 갈린 점\n- 가격을 처음부터 받을지(지피티) 무료로 먼저 풀지(제미나이)\n### 다음 단계\n- 2주 뒤 유료 전환 수를 보고 가격을 정한다', { summary: true, ms: 4200 }),
        { id: 'smp-c1', kind: 'conclusion' }
      ]
    };
  })();

  /* ── 모델 목록·가격 ───────────────────────────────────── */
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
    box.innerHTML = '🏢 VM 회의실에서 클로드·GPT가 진짜로 회의해요 · API 요금 없음';
    return;
    const e = estimateCost();
    const extra = [e.bridge ? `PC 연결기 자동 발언 ${e.bridge}번(구독 사용량)` : '', e.chat ? `채팅창 붙여넣기 ${e.chat}번` : ''].filter(Boolean).join(' · ');
    if (!e.calls) { box.innerHTML = '💸 API 요금 없음' + (extra ? ' · ' + extra : ''); return; }
    const lo = Math.max(1, Math.round(e.usd * USD_KRW)), hi = Math.max(lo + 1, Math.round(e.usd * USD_KRW * 3));
    let t = `💸 API 호출 약 ${e.calls}번 · 예상 ${e.usd ? `${lo.toLocaleString()}~${hi.toLocaleString()}원` : '금액 미확인'}`;
    if (e.unknown.length) t += ` (${e.unknown.join('·')} 요금은 공식 가격표 확인)`;
    if ($('#webOn').checked) t += ' · 웹 검색 일부 유료, 하루 무료 한도 있음';
    if (extra) t += ' · ' + extra;
    box.innerHTML = t + `<br><span class="muted">추정치예요. 생각하는 모델은 더 나올 수 있고, 환율 ${USD_KRW.toLocaleString()}원 기준이에요.</span>`;
  }
  ['#rounds', '#length', '#summaryOn', '#webOn', '#autoOn'].forEach(id => $(id)?.addEventListener('change', renderCost));
  $('#autoOn').checked = conf.autoRun !== false;
  $('#autoOn').addEventListener('change', e => { conf.autoRun = e.target.checked; saveConf(); });

  /* ── 예시 안건 ── */
  const TOPIC_IDEAS = [
    { label: '☕ 카페 창업할까?', topic: '동네에 작은 카페를 창업해도 될까?', mode: 'debate' },
    { label: '📺 유튜브 채널 주제 정하기', topic: '내가 시작할 유튜브 채널 주제를 정해 줘', mode: 'free' },
    { label: '✈️ 여행지 투표', topic: '이번 겨울 3박 4일 여행지, 어디로 갈까?', mode: 'free' },
    { label: '📦 첫 상품 정하기', topic: '1인 회사의 첫 상품, 무엇으로 시작할까?', mode: 'free' },
    { label: '⚡ 셋이 동시에 답하게', topic: '이번 주에 바로 시작할 수 있는 일 3가지를 각자 제안해 줘', mode: 'simul' },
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
      `- 참석자: ${m.staff.map(s => `${s.name}(${s.title}, ${s.effective === 'human' ? '직접 참여' : s.effective === 'demo' ? '자동 답변' : s.effective === 'manual' ? (s.app || s.model) + ' 채팅창' : (s.effModel || s.model)})`).join(', ')}`, ''];
    m.messages.forEach(x => {
      if (x.kind === 'round') out.push(`## ${x.text.replace(/—/g, '').trim()}`, '');
      else if (x.kind === 'owner') out.push(`**사장님(나)**: ${x.text}`, '');
      else if (x.kind === 'error') out.push(`> ⚠️ ${x.text}`, '');
      else if (x.kind === 'carry') { out.push('## ☑ 지난 할 일 점검', ...(x.items || []).map(t => `- [ ] ${t.owner ? t.owner + ': ' : ''}${t.task}`), ''); }
      else if (x.kind === 'vote') { if (x.choice) out.push(`> 🗳️ ${x.round}라운드 사장님 투표: **${x.choice}**`, ''); }
      else if (x.kind === 'ceo') out.push('## 🐢 총괄 종합', '', x.text, '');
      else if (x.kind === 'conclusion') { const d = conclusionData(m); if (d) out.push('## 📋 회의 결론', '', ...d.sections.flatMap(sec => [`**${sec.title}**`, ...sec.items.map(i => `- ${i}`), '']), d.mvp ? `🏆 사장님 투표 MVP: **${d.mvp}**` : '', ''); }
      else {
        out.push(`**${x.emoji || ''} ${x.name} (${x.title})**${x.summary ? ' — 회의록' : ''}${x.liked ? ' ⭐' : ''}`, '', x.text, '');
        if (x.sources) out.push('출처: ' + x.sources.map((y, i) => `[${i + 1}] [${y.title}](${y.url})`).join(' '), '');
      }
    });
    if ((m.pins || []).length) out.push('## 📌 담아둔 결정', '', ...m.pins.map(p => `- **${p.name}**: ${String(p.text).replace(/\s+/g, ' ').slice(0, 200)}`), '');
    return out.join('\n');
  }
  const safeName = s => String(s || '').replace(/[\\/:*?"<>|\n]/g, ' ').slice(0, 40).trim() || '회의';

  /* ── 왼쪽 회의 목록 ───────────────────────────────────── */
  function renderRail() {
    const box = $('#railList'); if (!box) return;
    const q = ($('#railSearch')?.value || '').trim().toLowerCase();
    const list = logs.filter(m => !q || (m.topic || '').toLowerCase().includes(q)).sort((a, b) => (b.updatedAt || b.createdAt) - (a.updatedAt || a.createdAt));
    if (!list.length) {
      box.innerHTML = `<p class="rail-empty">${logs.length ? '검색 결과가 없어요.' : '아직 회의가 없어요.<br>「＋ 새 회의」로 시작해 보세요.'}</p>`;
      return;
    }
    box.innerHTML = list.slice(0, 60).map(m => {
      const n = (m.messages || []).filter(x => x.kind === 'ai').length;
      const active = current && current.id === m.id ? ' active' : '';
      return `<button type="button" class="rail-item${active}" data-room="${esc(m.id)}">
        <span class="ri-title">${esc(m.topic || '회의')}</span>
        <span class="ri-meta">${fmtTime(m.updatedAt || m.createdAt)} · 발언 ${n}개</span></button>`;
    }).join('');
    box.querySelectorAll('[data-room]').forEach(b => b.onclick = () => {
      const m = logs.find(x => x.id === b.dataset.room);
      if (!m) return;
      if (running) { showTab('logs'); viewLog(m); }
      else openMeeting(m);
      renderRail();
      $('#rail').classList.remove('open');
      if ($('#railScrim')) $('#railScrim').hidden = true;
    });
  }
  $('#railSearch')?.addEventListener('input', renderRail);
  $('#btnRailNew')?.addEventListener('click', () => {
    showTab('meeting');
    if (!running) $('#btnNewMeeting').click();
    setTimeout(() => $('#topic')?.focus(), 80);
  });
  $('#btnRailToggle')?.addEventListener('click', () => {
    $('#rail').classList.add('open');
    $('#railScrim').hidden = false;
  });
  $('#railScrim')?.addEventListener('click', () => { $('#rail').classList.remove('open'); $('#railScrim').hidden = true; });
  $('#btnTheme')?.addEventListener('click', cycleTheme);
  $('#btnThemeTop')?.addEventListener('click', cycleTheme);

  /* 으악이 VM 사무실 폴더 연결 카드 */
  function renderVault() {
    const V = window.AIVault, box = $('#vaultCard'), hint = $('#vaultHint');
    if (!V || !box) return;
    const o = V.opts;
    let html = `<h3>🗂️ 으악이 VM 사무실 폴더 · 회사의 기억</h3>`;
    if (!V.supported) {
      html += `<p class="muted">이 브라우저는 폴더 연결을 지원하지 않아요. <b>PC의 크롬이나 엣지</b>에서 열면 사무실 폴더에 바로 기록돼요. 폰에서는 회의를 연 뒤 「마크다운 저장」으로 받아 으악이에게 넘기면 VM 사무실에 넣을 수 있어요.</p>`;
    } else if (V.state === 'ready') {
      html += `<p class="vault-on">● <b>${esc(V.name)}</b> 사무실 폴더에 연결됨 · <code>${esc(o.base)}/</code> 폴더에 기록해요</p>
        <label class="check"><input type="checkbox" id="vAuto" ${o.autoSave ? 'checked' : ''}> 결론 카드가 나오면 자동 저장 (회의 노트·결정로그·할일·직원 노트)</label>
        <label class="check"><input type="checkbox" id="vMem" ${o.useMemory ? 'checked' : ''}> 회의 때 사무실 기억 불러오기 (지난 결정·열린 할 일·관련 노트·직원별 지난 주장)</label>
        <div class="row"><label class="grow">기록 폴더 이름<input id="vBase" value="${esc(o.base)}"></label><button id="vOff" class="ghost danger">연결 끊기</button></div>`;
    } else {
      html += `<p class="muted">회사의 기억은 <b>으악이 VM 사무실(~/workspace/ai-office/)</b>에 모여요. 이 웹페이지는 VM에 직접 쓸 수 없어서, VM 사무실과 동기화된 폴더를 연결하면 회의가 끝날 때마다 <b>회의 노트·결정로그·할일·직원 노트</b>가 그 폴더에 쌓이고, 다음 회의에서 직원들이 지난 결정을 기억해요. 파일은 고른 폴더에만 저장되고 어디에도 올라가지 않아요.</p>
        <div class="row"><button class="primary" id="vOn">${V.state === 'need-permission' ? `🔓 ${esc(V.name)} 사무실 폴더 다시 연결` : '📂 사무실 폴더 연결'}</button></div>`;
    }
    html += `<details class="vault-tree"><summary>사무실 폴더에 이렇게 쌓여요</summary><pre>${esc(o.base)}/
├ 회의/2026-12-15-신상품.md   회의 전문 · 결론 · 속성(참석자·결정)
├ 직원/클로드-제작팀.md    역할 · 말투 · 지난 회의에서 한 주장
└ 회사/결정로그.md · 할일.md   회사의 누적 기억
   회사/할일 앱.md            체크리스트 (앱 「할 일」과 동기화)</pre><p class="muted">안건·결정·직원이 [[링크]]로 이어져서 그래프 뷰에 회사의 두뇌가 보여요.</p></details>`;
    box.innerHTML = html;
    const on = $('#vOn'); if (on) on.onclick = async () => { try { await V.connect(); alertBox('사무실 폴더를 연결했어요.'); } catch (e) { if (e.name !== 'AbortError') alertBox(e.message); } };
    const off = $('#vOff'); if (off) off.onclick = () => V.disconnect();
    const a = $('#vAuto'); if (a) a.onchange = () => { o.autoSave = a.checked; V.saveOpts(); renderVault(); };
    const mm = $('#vMem'); if (mm) mm.onchange = () => { o.useMemory = mm.checked; V.saveOpts(); renderVault(); };
    const b = $('#vBase'); if (b) b.onchange = () => { o.base = b.value.trim().replace(/[\\/:*?"<>|]/g, '') || 'AI회사'; V.saveOpts(); renderVault(); };
    if (hint) {
      hint.hidden = !(V.state === 'ready' || V.state === 'need-permission');
      hint.innerHTML = V.state === 'ready' ? `🗂️ <b>${esc(V.name)}</b> 사무실 폴더 연결됨 · ${o.useMemory ? '지난 결정을 기억하고' : '기억 불러오기 꺼짐'}${o.autoSave ? ', 끝나면 노트로 저장해요' : ''}` : `🗂️ 사무실 폴더 권한이 풀렸어요. 「기록」 탭에서 다시 연결해 주세요.`;
    }
  }

  /* 기록 탭: VM 회의록(meetings.json)과 일반 회의를 칩(전체/VM/일반)으로 한 화면에서 */
  function renderLogs() {
    $('#logView').hidden = true;
    const list = $('#logList');
    list.hidden = false;
    list.innerHTML = '';
    const vms = vmList();
    const filter = VM.filter || 'all';

    const chips = el('div', 'pick vm-filter');
    chips.setAttribute('role', 'group'); chips.setAttribute('aria-label', '기록 종류');
    const counts = { all: vms.length + logs.length, vm: vms.length, general: logs.length };
    [['all', '전체'], ['vm', '🏢 VM 회의록'], ['general', '💬 일반 회의']].forEach(([k, label]) => {
      const b = el('button', 'chip-btn' + (filter === k ? ' on' : ''), label + ' ' + counts[k]);
      b.type = 'button'; b.dataset.logfilter = k;
      b.addEventListener('click', () => { VM.filter = k; renderLogs(); });
      chips.appendChild(b);
    });
    list.appendChild(chips);

    const q = el('input', 'search'); q.type = 'search'; q.placeholder = '기록 검색 (안건·발언 내용)';
    list.appendChild(q);
    const vmBox = el('div'); const genBox = el('div');
    list.appendChild(vmBox); list.appendChild(genBox);

    const draw = () => {
      const term = q.value.trim().toLowerCase();
      /* VM 회의록 */
      vmBox.innerHTML = '';
      if (filter !== 'general') {
        vmBox.appendChild(el('div', 'vm-logsec-title', '🏢 VM 회의록 ' + vms.length));
        const foundVm = vms.filter(m => !term || (m.agenda || '').toLowerCase().includes(term) || (m.sections || []).some(s => (String(s.body || '') + ' ' + String(s.heading || '')).toLowerCase().includes(term)));
        if (!VM.data && !VM.loadError) vmBox.appendChild(el('p', 'vm-empty', 'VM 회의록 불러오는 중…'));
        else if (!foundVm.length) vmBox.appendChild(el('p', 'vm-empty', VM.loadError ? 'VM 회의록을 불러오지 못했어요. 잠시 뒤 다시 시도해요.' : (term ? '검색 결과가 없어요.' : '아직 VM 회의록이 없어요.')));
        else foundVm.forEach(m => {
          const row = el('button', 'logrow vm-logrow'); row.type = 'button';
          const n = (m.sections || []).length;
          row.innerHTML = `<b><span class="vm-badge vm">🏢 VM</span>${esc(m.agenda)}</b><span class="muted">${esc(m.when || '')} KST · 발언 ${n}개 · ${vmConclusion(m) ? '결론 있음' : '결론 없음'}</span>`;
          row.addEventListener('click', () => viewVmLog(m));
          vmBox.appendChild(row);
        });
      }
      /* 일반 회의 */
      genBox.innerHTML = '';
      if (filter !== 'vm') {
        genBox.appendChild(el('div', 'vm-logsec-title', '💬 일반 회의 ' + logs.length));
        const sampleBtn = el('button', 'logrow sample'); sampleBtn.type = 'button';
        sampleBtn.innerHTML = `<b>👀 예시 회의: ${esc(SAMPLE.topic)}</b><span class="muted">설정 없이 결과를 먼저 구경해 보세요 · 결론 카드·투표 포함</span>`;
        sampleBtn.onclick = () => viewLog(SAMPLE);
        genBox.appendChild(sampleBtn);
        if (!logs.length) genBox.appendChild(el('p', 'muted', '아직 내 회의 기록이 없습니다. 회의실에서 회의를 시작해 보세요.'));
        else {
          const found = logs.filter(m => !term || (m.topic || '').toLowerCase().includes(term) || (m.messages || []).some(x => (x.text || '').toLowerCase().includes(term)))
            .sort((a, b) => (b.updatedAt || b.createdAt) - (a.updatedAt || a.createdAt));
          if (!found.length) genBox.appendChild(el('p', 'muted', '검색 결과가 없습니다.'));
          found.forEach(m => {
            const row = el('button', 'logrow'); row.type = 'button';
            const n = m.messages.filter(x => x.kind === 'ai').length;
            row.innerHTML = `<b>${esc(m.topic)}</b><span class="muted">${fmtTime(m.createdAt)} · 발언 ${n}개 · ${m.staff.map(s => esc(s.name)).join(', ')}</span>`;
            row.addEventListener('click', () => viewLog(m));
            genBox.appendChild(row);
          });
        }
      }
    };
    q.addEventListener('input', draw);
    draw();
  }

  /* VM 회의록 읽기 (기록 탭 안에서 바로 펼쳐 보기) */
  function viewVmLog(m) {
    $('#logList').hidden = true;
    const v = $('#logView'); v.hidden = false; v.innerHTML = '';
    const bar = el('div', 'row');
    const back = el('button', 'ghost', '← 목록'); back.type = 'button';
    back.onclick = () => { showTab('logs'); };
    const todo = el('button', 'primary', '☑ 할 일로 옮기기'); todo.type = 'button';
    todo.onclick = () => vmOpenTodos(m);
    const cp = el('button', null, '복사'); cp.type = 'button';
    cp.onclick = async () => { try { await navigator.clipboard.writeText(vmMarkdown(m)); alertBox('복사했습니다.'); } catch (e) { alertBox('복사하지 못했습니다.'); } };
    bar.append(back, todo, cp);
    if (m.file) {
      const link = el('a', 'vm-mdlink', '원본 마크다운');
      link.href = 'meetings/' + encodeURIComponent(m.file); link.target = '_blank'; link.rel = 'noopener';
      bar.appendChild(link);
    }
    v.appendChild(bar);
    v.appendChild(el('div', 'vm-meet-meta', '🏢 VM 회의 · ' + (m.when || '') + ' KST'));
    v.appendChild(el('h2', null, m.agenda || 'VM 회의'));
    const secs = Array.isArray(m.sections) ? m.sections : [];
    const c = vmConclusion(m);
    if (c) {
      const cb = el('div', 'vm-sec conclusion');
      cb.innerHTML = '<h4>' + esc(c.heading || '결론 카드') + '</h4><div class="vm-sec-body">' + md(c.body || '') + '</div>';
      v.appendChild(cb);
    }
    const rest = secs.filter(s => s !== c);
    if (rest.length) {
      const det = el('details', 'vm-meet'); det.open = true;
      det.innerHTML = '<summary><span class="vm-meet-title">💬 발언 전체 (' + rest.length + '개)</span><span class="vm-meet-meta">' + esc(m.when || '') + ' KST</span></summary>' +
        rest.map(s => '<div class="vm-sec"><h4>' + esc(s.heading || '') + '</h4><div class="vm-sec-body">' + md(s.body || '') + '</div></div>').join('');
      v.appendChild(det);
    }
    if (m.file) v.appendChild(el('p', 'vm-note', '원본 파일: meetings/' + m.file));
    window.scrollTo({ top: 0 });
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
    const vs = el('button', null, '🗂️ 사무실 폴더에 저장');
    vs.onclick = () => vaultSave(m, true);
    const del = el('button', 'ghost danger', '삭제');
    back.onclick = () => { showTab('logs'); };
    cont.onclick = () => { if (running) return alertBox('진행 중인 회의가 끝난 뒤에 열 수 있어요.'); openMeeting(m); };
    md.onclick = () => download(`${safeName(m.topic)}.md`, toMarkdown(m), 'text/markdown;charset=utf-8');
    cp.onclick = async () => { try { await navigator.clipboard.writeText(toMarkdown(m)); alertBox('복사했습니다.'); } catch { alertBox('복사하지 못했습니다.'); } };
    del.onclick = () => {
      if (running && current && current.id === m.id) return alertBox('진행 중인 회의는 삭제할 수 없어요.');
      if (!confirm('이 회의 기록을 삭제할까요?')) return;
      delMeeting(m.id);
      if (current && current.id === m.id) { current = null; $('#chatWrap').hidden = true; $('#meetingSetup').hidden = false; }
      renderLogs(); renderRail();
    };
    if (m.sample) {
      const tryIt = el('button', 'primary', '이 안건으로 직접 해보기');
      tryIt.onclick = () => { $('#topic').value = m.topic; showTab('meeting'); $('#btnNewMeeting').click(); $('#topic').value = m.topic; $('#topic').focus(); };
      bar.append(back, tryIt, md, cp);
      v.appendChild(bar);
      v.appendChild(el('p', 'notice card', '👀 예시 회의입니다. 사장님은 나, 총괄은 으악이, 나머지는 로그인한 ChatGPT·Gemini·Claude 채팅창이 맡았어요. API 키 없이 이렇게 진행할 수 있어요.'));
    } else {
      bar.append(back, cont, md, cp, vs, del);
      v.appendChild(bar);
    }
    v.appendChild(el('h2', null, m.topic));
    v.appendChild(el('p', 'muted', `${new Date(m.createdAt).toLocaleString('ko-KR')} · ${m.company.name || 'AI 회사'}`));
    const chat = el('div', 'chat static');
    m.messages.forEach(x => chat.appendChild(bubble(x, m)));
    v.appendChild(chat);
    renderRail();
    window.scrollTo({ top: 0 });
  }

  $('#btnExportAll').addEventListener('click', () => {
    if (!logs.length && !(window.AIWork && window.AIWork.pack(0).works.length)) return alertBox('저장할 기록이 없습니다.');
    download(`ai-company-기록-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify({ app: 'ai-company', version: 1, conf, todos, logs, ...(window.AIWork ? window.AIWork.pack(0) : {}) }, null, 2), 'application/json');
  });
  $('#importFile').addEventListener('change', async e => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    try {
      const j = JSON.parse(await f.text());
      if (!Array.isArray(j.logs) && !Array.isArray(j.todos) && !Array.isArray(j.works)) throw new Error('형식이 다릅니다');
      importBundle(j);
      renderLogs(); renderRail();
    } catch (err) { alertBox('불러오지 못했습니다: ' + err.message); }
  });

  const openSample = () => { showTab('logs'); viewLog(SAMPLE); };
  $('#btnSample').addEventListener('click', openSample);
  $('#heroCard').addEventListener('click', openSample);
  $('#btnIntroSample').addEventListener('click', openSample);
  $('#btnIntro').addEventListener('click', () => showTab('intro'));
  $('#btnIntroStart').addEventListener('click', () => { showTab('meeting'); setMeetMode(VM.mode); setTimeout(() => { const t = $('#topic'); if (t) t.focus(); }, 60); });

  /* ── 자동 대화 켜기 안내 ─────────────────────────────── */
  /* 무료 Gemini 키 그림 안내 (회의 시작 안내·API 키 탭에서 같이 쓴다) */
  function geminiGuide(id) {
    return `<div class="gguide">
      <div class="gstep"><div class="gnum">1</div><div class="gpic"><div class="gbar">🔒 aistudio.google.com</div><div class="gbody"><span class="gbtn">Google 계정으로 로그인</span></div></div>
        <a class="dl-btn" href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">🔑 키 발급 페이지 열기</a><small>새 창이 열려요. Google 로그인</small></div>
      <div class="gstep"><div class="gnum">2</div><div class="gpic"><div class="gbar">API Keys</div><div class="gbody"><span class="gbtn blue">＋ Create API key</span><span class="gkey">AIzaSy••••••••• <b>📋</b></span></div></div>
        <small><b>Create API key</b>(API 키 만들기)를 누르고, 생긴 키 옆 <b>📋 복사</b></small></div>
      <div class="gstep"><div class="gnum">3</div><div class="gpic"><div class="gbar">AI 회사</div><div class="gbody"><span class="gkey">붙여넣기 → 저장</span></div></div>
        <div class="row"><input id="${id}" type="password" placeholder="여기에 붙여넣기 (AIza…)" autocomplete="off"><button class="primary" id="${id}Save">저장</button></div></div>
    </div>`;
  }
  function bindGeminiGuide(id, after) {
    const btn = $('#' + id + 'Save'); if (!btn) return;
    const inp = $('#' + id);
    const save = () => {
      const v = inp.value.trim(); if (!v) return inp.focus();
      if (!/^AIza[\w-]{20,}$/.test(v)) alertBox('키 모양이 조금 달라요. AIza로 시작하는 키 전체를 복사했는지 확인해 주세요.');
      keys.gemini = v; saveKeys(); conf.substitute = true; saveConf();
      renderAttendees(); renderStaff(); renderKeys(); alertBox('🔑 저장했어요! 이제 AI끼리 자동으로 회의해요.'); if (after) after();
    };
    btn.onclick = save; inp.onkeydown = e => { if (e.key === 'Enter') save(); };
    inp.addEventListener('paste', () => setTimeout(() => { if (/^AIza/.test(inp.value.trim())) save(); }, 50));
  }

  function showSetup() { const box = $('#autoSetup'); if (box) { box.hidden = true; box.innerHTML = ''; } }

  /* ── 직원 프로필 카드 ─────────────────────────────────── */
  function openProfile(staffId, meeting) {
    const list = (meeting && meeting.staff) || (current && !$('#chatWrap').hidden ? current.staff : conf.staff);
    const s = list.find(x => String(x.id) === String(staffId)) || conf.staff.find(x => String(x.id) === String(staffId));
    if (!s) return;
    const ai = aiOfStaff(s, meeting);
    const rk = roleKey(s);
    const says = CATCH[rk] || CATCH.custom;
    const msgs = (meeting || current) ? ((meeting || current).messages || []).filter(m => m.staffId === s.id && m.kind === 'ai') : [];
    const liked = msgs.filter(m => m.liked).length;
    const r = resolveOf(s, meeting);
    const tag = r.provider === 'human' ? '직접 참여'
      : r.provider === 'demo' ? '예시 답변'
      : r.provider === 'manual' ? '채팅창 붙여넣기'
      : r.provider === 'bridge' ? `PC 연결기 · ${r.model}`
      : r.provider === 'none' ? '자동 답변'
      : `${PROVIDERS[r.provider]?.short || r.provider} API · ${r.model}`;
    $('#profileCard').innerHTML = `
      <div class="pf-top" style="--ai:${ai.css}">
        <div class="pf-av">${esc(s.emoji || '🙂')}</div>
        <div style="min-width:0">
          <div class="pf-name" id="profileName">${esc(s.name)}</div>
          <div class="pf-title">${esc(s.title)}</div>
          <div class="pf-ai">${ai.dot} ${esc(ai.label)} · ${esc(tag)}</div>
        </div>
        <button class="icon-btn" data-close="profileModal" aria-label="닫기" style="margin-left:auto">✕</button>
      </div>
      <div class="pf-body">
        <div class="pf-row"><h4>맡은 일</h4><p>${esc(s.role || '아직 역할 지시가 없어요.')}</p></div>
        <div class="pf-row"><h4>말버릇</h4><div class="pf-says">${says.map(x => `<span>“${esc(x)}”</span>`).join('')}</div></div>
        <div class="pf-row"><h4>회의에서</h4><p>${msgs.length ? `발언 ${msgs.length}개 · 좋은 의견 ${liked}개` : '아직 발언이 없어요.'}</p></div>
      </div>
      <div class="pf-foot">
        <button data-close="profileModal">닫기</button>
        <button class="primary" id="pfCall">@${esc(s.name)} 부르기</button>
      </div>`;
    $('#pfCall').onclick = () => {
      closeModal('profileModal');
      if (!current || $('#chatWrap').hidden) { showTab('meeting'); alertBox('회의를 시작한 뒤 @이름으로 부를 수 있어요.'); return; }
      const ta = $('#ownerMsg');
      ta.value = `@${s.name} `; autoGrow(ta); ta.focus();
      setSelectionEnd(ta);
    };
    openModal('profileModal');
  }
  function setSelectionEnd(ta) { const n = ta.value.length; try { ta.setSelectionRange(n, n); } catch {} }

  /* ── 모달 유틸 ─────────────────────────────────────────── */
  function openModal(id) { const m = $('#' + id); if (m) { m.hidden = false; } }
  function closeModal(id) { const m = $('#' + id); if (m) m.hidden = true; }
  document.addEventListener('click', e => {
    const c = e.target.closest('[data-close]');
    if (c) closeModal(c.dataset.close);
  });
  $$('.modal').forEach(m => m.addEventListener('click', e => { if (e.target === m) m.hidden = true; }));
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { $$('.modal').forEach(m => { if (!m.hidden) m.hidden = true; }); closeMention(); }
  });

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

  /* ── 탭·하단바 이벤트 ─────────────────────────────────── */
  $$('.tab, .bbtn').forEach(b => b.addEventListener('click', () => showTab(b.dataset.tab)));

  /* ── 시작 ─────────────────────────────────────────────── */

  /* ── 기기 동기화 (PC ↔ 휴대폰) ─────────────────────────────────
     회의 기록·할 일(완료 목록 포함)·직원 설정을 두 기기가 똑같이 본다.
     로그인이 필요 없다: 한쪽이 만든 「방 코드」를 다른 쪽에 넣으면 연결된다.
     주고받는 내용은 그 방 코드로 암호화해서 중계 서버에도 내용이 보이지 않는다.
     중계(ntfy.sh)는 최근 12시간 메시지만 보관하므로 바뀐 지 12시간 안의 것만 주고받고,
     그 밖의 경우나 중계가 막혔을 때는 「코드·링크로 직접 주고받기」를 쓴다. */
  const SYNC_RELAY = 'https://ntfy.sh';
  const SYNC_ALPHA = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
  const SYNC_ROOM_LEN = 10;
  const SYNC_CHUNK = 3000;
  const SYNC_MAX_PARTS = 40;
  const SYNC_WINDOW = 12 * 3600 * 1000;

  let sync = load(LS.sync, null);
  if (!sync || typeof sync !== 'object' || Array.isArray(sync)) sync = {};
  sync = Object.assign({ dev: '', room: '', includeKeys: false, lastPullMs: 0, lastPubAt: 0, lastPubSig: '', lastOkAt: 0, keysAt: 0, status: 'off', err: '', note: '' }, sync);
  if (!sync.dev) sync.dev = uid();
  saveRaw(LS.sync, sync);
  let syncBusy = false, syncQueued = false, syncTimer = null, applyingRemote = false;
  const syncCanCrypt = !!(window.crypto && crypto.subtle && crypto.getRandomValues);
  let syncKeyCache = { room: '', key: null };

  const fmtRoom = r => (String(r || '').length === 10 ? r.slice(0, 5) + '-' + r.slice(5) : String(r || ''));
  const normRoom = v => String(v || '').toUpperCase().replace(/[^0-9A-Z]/g, '').split('').filter(c => SYNC_ALPHA.indexOf(c) >= 0).join('');
  function newRoomCode() {
    const a = new Uint8Array(SYNC_ROOM_LEN);
    crypto.getRandomValues(a);
    return [...a].map(x => SYNC_ALPHA[x % SYNC_ALPHA.length]).join('');
  }
  const syncTopic = () => 'aico-' + sync.room.toLowerCase();
  const syncLink = () => location.origin + location.pathname + '#sync=' + fmtRoom(sync.room);

  /* 방 코드 → AES-GCM 열쇠 (기기 밖으로 나가지 않는다) */
  async function roomKey() {
    if (syncKeyCache.room === sync.room && syncKeyCache.key) return syncKeyCache.key;
    const enc = new TextEncoder();
    const base = await crypto.subtle.importKey('raw', enc.encode('aico-room:' + sync.room), 'PBKDF2', false, ['deriveKey']);
    const key = await crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt: enc.encode('aico-ai-company-sync-1'), iterations: 120000, hash: 'SHA-256' },
      base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    syncKeyCache = { room: sync.room, key };
    return key;
  }

  const b64u = bytes => {
    const b = new Uint8Array(bytes); let s = '';
    for (let i = 0; i < b.length; i += 4096) s += String.fromCharCode.apply(null, b.subarray(i, i + 4096));
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  };
  const unb64u = str => {
    const s = String(str).replace(/-/g, '+').replace(/_/g, '/');
    const bin = atob(s + '==='.slice((s.length + 3) % 4));
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  };

  async function deflateBytes(bytes) {
    if (typeof CompressionStream !== 'function') return null;
    try {
      const s = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'));
      return new Uint8Array(await new Response(s).arrayBuffer());
    } catch (e) { return null; }
  }
  async function inflateBytes(bytes) {
    const s = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return new Uint8Array(await new Response(s).arrayBuffer());
  }

  /* 내용(JSON) → 압축 → 암호화 → 문자열 하나 */
  async function packSync(obj) {
    const raw = new TextEncoder().encode(JSON.stringify(obj));
    const zip = await deflateBytes(raw);
    const body = zip || raw;
    const key = await roomKey();
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, body));
    const all = new Uint8Array(1 + 12 + ct.length);
    all[0] = zip ? 1 : 0;
    all.set(iv, 1); all.set(ct, 13);
    return b64u(all);
  }
  async function unpackSync(str) {
    const all = unb64u(str);
    const flags = all[0];
    const iv = all.slice(1, 13);
    const key = await roomKey();
    const plain = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, all.slice(13)));
    const bytes = (flags & 1) ? await inflateBytes(plain) : plain;
    return JSON.parse(new TextDecoder().decode(bytes));
  }
  /* 다른 방 코드로 잠깐 열었다 닫는 도우미 (링크로 직접 주고받을 때) */
  async function withRoom(room, fn) {
    const prevRoom = sync.room, prevCache = syncKeyCache;
    sync.room = room; syncKeyCache = { room: '', key: null };
    try { return await fn(); }
    finally { sync.room = prevRoom; syncKeyCache = prevCache; }
  }

  const itemU = x => (x && (x.u || x.updatedAt || x.doneAt || x.createdAt)) || 0;

  /* 중계 서버에 닿지 않을 때 알아보기 쉬운 말로 바꿔 준다 */
  async function relayFetch(url, init) {
    try { return await fetch(url, init); }
    catch (e) { throw new Error('중계 서버에 닿지 않아요(방화벽·오프라인일 수 있어요)'); }
  }

  function buildEnvelope(full) {
    const now = Date.now();
    const cut = full ? 0 : now - SYNC_WINDOW;
    const env = { v: 1, dev: sync.dev, at: now, full: !!full, conf: null, logs: [], todos: [], tombs: [], keys: null };
    if (full || (conf.u || 0) > cut) env.conf = conf;
    env.logs = logs.filter(m => m && !m.sample && itemU(m) > cut).sort((a, b) => itemU(b) - itemU(a));
    env.todos = todos.filter(t => t && itemU(t) > cut);
    if (window.AIWork) Object.assign(env, window.AIWork.pack(cut));
    env.tombs = Object.entries(tombs).filter(([, u]) => u > cut);
    if (sync.includeKeys && (full || (sync.keysAt || 0) > cut)) env.keys = keys;
    return env;
  }

  /* 받은 내용을 지금 내용에 합친다 (같은 항목은 더 최근 것을 남긴다) */
  function mergeEnvelope(env) {
    if (!env || env.dev === sync.dev) return 0;
    let n = 0;
    applyingRemote = true;
    try {
      (env.tombs || []).forEach(p => {
        const k = p && p[0], u = p && p[1];
        if (typeof k === 'string' && u && !(tombs[k] >= u)) tombs[k] = u;
      });
      if (env.conf && (env.conf.u || 0) > (conf.u || 0)) { conf = Object.assign({}, conf, env.conf); saveRaw(LS.conf, conf); n++; }
      (env.logs || []).forEach(m => {
        if (!m || !m.id) return;
        const mu = itemU(m);
        if ((tombs['m:' + m.id] || 0) >= mu) return;
        const i = logs.findIndex(x => x.id === m.id);
        if (i < 0) { logs.push(m); n++; }
        else if (mu > itemU(logs[i])) { logs[i] = m; n++; }
      });
      (env.todos || []).forEach(t => {
        if (!t || !t.id) return;
        const tu = itemU(t);
        if ((tombs['t:' + t.id] || 0) >= tu) return;
        const i = todos.findIndex(x => x.id === t.id);
        if (i < 0) { todos.push(t); n++; }
        else if (tu > itemU(todos[i])) { todos[i] = t; n++; }
      });
      Object.keys(tombs).forEach(k => {
        const u = tombs[k] || 0;
        if (k.indexOf('m:') === 0) {
          const id = k.slice(2);
          const i = logs.findIndex(x => x.id === id);
          if (i >= 0 && u >= itemU(logs[i])) {
            logs.splice(i, 1); n++;
            if (current && current.id === id && !running) { current = null; $('#chatWrap').hidden = true; $('#meetingSetup').hidden = false; }
          }
        } else if (k.indexOf('t:') === 0) {
          const id = k.slice(2);
          const i = todos.findIndex(x => x.id === id);
          if (i >= 0 && u >= itemU(todos[i])) { todos.splice(i, 1); n++; }
        }
      });
      if (window.AIWork) n += window.AIWork.merge(env);
      if (env.keys && sync.includeKeys) { keys = env.keys; saveRaw(LS.keys, keys); n++; }
    } finally { applyingRemote = false; }
    saveRaw(LS.tomb, tombs);
    if (n) {
      saveRaw(LS.logs, logs); saveRaw(LS.todos, todos);
      try {
        renderRail(); renderTodos(); renderSide(); renderAttendees(); renderBrand(); renderCarryHint();
        if (current && !running) { const fresh = logs.find(x => x.id === current.id); if (fresh && fresh !== current) { current = fresh; renderChat(); } }
        if ($('#tab-logs') && $('#tab-logs').classList.contains('active')) renderLogs();
        if ($('#tab-keys') && $('#tab-keys').classList.contains('active')) renderKeys();
      } catch (e) {}
    }
    return n;
  }

  async function syncPull(sinceAll) {
    const first = (sinceAll || !sync.lastPullMs);
    const since = first ? 'all' : String(Math.max(1, Math.floor((sync.lastPullMs - 120000) / 1000)));
    const read = async () => {
      const res = await relayFetch(SYNC_RELAY + '/' + syncTopic() + '/json?poll=1&since=' + since, { cache: 'no-store' });
      if (!res.ok) throw new Error('중계 응답 ' + res.status);
      return res.text();
    };
    let text = await read();
    /* 처음 받을 때는 상대가 방금 올린 메시지가 아직 안 보일 수 있어 한 번 더 확인한다 */
    if (first && !text.trim()) { await sleep(1200); text = await read(); }
    const groups = new Map();
    let maxTime = sync.lastPullMs || 0;
    text.split('\n').forEach(line => {
      if (!line.trim()) return;
      let x; try { x = JSON.parse(line); } catch (e) { return; }
      if (!x || x.event !== 'message' || !x.message) return;
      const m = /^AICO1\|([^|]*)\|(\d+)\|(\d+)\|([\s\S]*)$/.exec(x.message);
      if (!m) return;
      const sid = m[1], idx = +m[2], tot = +m[3], data = m[4];
      if (!groups.has(sid)) groups.set(sid, { n: tot, parts: [] });
      groups.get(sid).parts[idx] = data;
      maxTime = Math.max(maxTime, (x.time || 0) * 1000);
    });
    let got = 0, changed = 0;
    for (const g of groups.values()) {
      if (g.parts.filter(p => typeof p === 'string').length !== g.n) continue;
      try { const env = await unpackSync(g.parts.join('')); got++; changed += mergeEnvelope(env); }
      catch (e) { /* 다른 방 코드로 만든 메시지나 깨진 조각은 건너뛴다 */ }
    }
    if (maxTime) sync.lastPullMs = maxTime;
    return { got, changed };
  }

  async function syncPublish(full, force) {
    let env = buildEnvelope(full);
    let b64 = await packSync(env);
    let guard = 0;
    while (b64.length > SYNC_CHUNK * SYNC_MAX_PARTS && (env.logs.length > 0 || (env.works || []).length > 0) && guard < 120) {
      if ((env.works || []).length > env.logs.length) env.works = env.works.slice(0, Math.max(0, env.works.length - 3));
      else env.logs = env.logs.slice(0, Math.max(0, env.logs.length - 3));
      b64 = await packSync(env);
      guard++;
    }
    if (b64.length > SYNC_CHUNK * SYNC_MAX_PARTS) throw new Error('보낼 내용이 너무 커요. 「기록」에서 오래된 회의를 정리해 주세요.');
    const sig = JSON.stringify(env, (k, v) => (k === 'at' ? 0 : v));
    /* 같은 내용은 다시 올리지 않는다. 다만 오래(1시간) 안 올렸거나 직접 누른 경우는 상대를 위해 한 번 더 올린다. */
    if (!full && !force && sig === sync.lastPubSig && Date.now() - (sync.lastPubAt || 0) < 3600000) return 0;
    const parts = [];
    for (let i = 0; i < b64.length; i += SYNC_CHUNK) parts.push(b64.slice(i, i + SYNC_CHUNK));
    const sid = uid().slice(0, 12);
    for (let i = 0; i < parts.length; i++) {
      const r = await relayFetch(SYNC_RELAY + '/' + syncTopic(), {
        method: 'POST', headers: { 'Content-Type': 'text/plain' },
        body: 'AICO1|' + sid + '|' + i + '|' + parts.length + '|' + parts[i]
      });
      if (!r.ok) throw new Error('보내지 못했어요(' + r.status + ')');
    }
    sync.lastPubSig = sig; sync.lastPubAt = Date.now();
    return parts.length;
  }

  function setSyncStatus(st, err) {
    sync.status = st; sync.err = err || '';
    saveRaw(LS.sync, sync);
    renderSync(); renderSyncPill();
  }

  async function syncNow(opts) {
    opts = opts || {};
    if (!sync.room) { if (opts.manual) alertBox('먼저 방 코드를 만들거나 넣어 주세요.'); return; }
    if (!syncCanCrypt) { setSyncStatus('error', '이 브라우저는 암호화를 지원하지 않아요'); return; }
    if (syncBusy) { syncQueued = true; return; }
    syncBusy = true;
    setSyncStatus('syncing');
    let pulled = { got: 0, changed: 0 }, sent = 0;
    try {
      pulled = await syncPull(!!opts.full || !sync.lastPullMs);
      if (opts.full || opts.manual || Date.now() - (sync.lastPubAt || 0) > 15000) sent = await syncPublish(!!opts.full, !!opts.manual);
      sync.lastOkAt = Date.now();
      sync.note = '받음 ' + pulled.got + '건 · 바뀐 것 ' + pulled.changed + '개 · 보냄 ' + (sent ? sent + '조각' : '없음');
      setSyncStatus('ok');
      if (opts.manual) alertBox('🔄 동기화했어요 · ' + sync.note);
    } catch (e) {
      setSyncStatus('error', (e && e.message) || '동기화 실패');
      if (opts.manual) alertBox('동기화하지 못했어요: ' + ((e && e.message) || e));
    } finally {
      syncBusy = false;
      if (syncQueued) { syncQueued = false; setTimeout(() => { syncNow().catch(() => {}); }, 1500); }
    }
    return { pulled, sent };
  }

  function scheduleSync(delay) {
    if (!sync.room || applyingRemote || !syncCanCrypt) return;
    clearTimeout(syncTimer);
    syncTimer = setTimeout(() => { syncNow().catch(() => {}); }, delay == null ? 2500 : delay);
  }
  onLocalChange = () => { scheduleSync(2500); };

  async function joinSyncRoom(code, silent) {
    const urlish = /[#&]sync=([^&]+)/.exec(String(code || ''));
    const room = normRoom(urlish ? urlish[1] : code);
    if (room.length !== SYNC_ROOM_LEN) { if (!silent) alertBox('방 코드는 10자리예요. 예) 7K2M9-QX4AB'); return false; }
    sync.room = room; sync.lastPullMs = 0; sync.lastPubSig = ''; sync.lastPubAt = 0; sync.lastOkAt = 0; sync.keysAt = 0;
    syncKeyCache = { room: '', key: null };
    saveRaw(LS.sync, sync);
    renderSync(); renderSyncPill();
    await syncNow({ full: true });
    if (!silent) {
      if (sync.status === 'error') alertBox('방 코드는 저장했어요. 다만 지금 중계 서버에 닿지 않아요 — 아래 「인터넷 중계 없이 코드·링크로 직접 주고받기」로 내용을 옮길 수 있어요.');
      else alertBox('🔗 방 ' + fmtRoom(room) + '에 연결했어요. 이제 두 기기가 같은 내용을 봐요.');
    }
    return true;
  }

  function leaveSyncRoom() {
    if (!confirm('이 기기를 동기화 방에서 빼낼까요? 저장된 내용은 그대로 남아요.')) return;
    sync.room = ''; sync.status = 'off'; sync.err = ''; sync.lastPullMs = 0; sync.lastPubSig = ''; sync.lastOkAt = 0;
    syncKeyCache = { room: '', key: null };
    saveRaw(LS.sync, sync);
    renderSync(); renderSyncPill();
    alertBox('동기화를 끊었어요. 내용은 이 기기에 그대로 있어요.');
  }

  function syncCounts() {
    const done = todos.filter(t => t.status === 'done').length;
    return '회의 ' + logs.length + '개 · 할 일 ' + todos.length + '개(완료 ' + done + '개) · 직원 ' + conf.staff.length + '명';
  }
  function syncStatusLabel() {
    if (!sync.room) return { cls: 'off', text: '동기화 꺼짐' };
    if (sync.status === 'syncing') return { cls: 'busy', text: '동기화 중…' };
    if (sync.status === 'error') return { cls: 'err', text: '오류 · ' + (sync.err || '연결 실패') };
    if (sync.lastOkAt) return { cls: 'ok', text: '동기화됨 · ' + fmtTime(sync.lastOkAt) };
    return { cls: 'idle', text: '연결됨 · 기다리는 중' };
  }

  function renderSyncPill() {
    const b = $('#syncPill'); if (!b) return;
    const s = syncStatusLabel();
    b.className = 'sync-pill ' + s.cls;
    b.textContent = !sync.room ? '🔄 기기 동기화' : s.cls === 'ok' ? '🔄 동기화됨' : s.cls === 'busy' ? '⟳ 동기화 중' : s.cls === 'err' ? '⚠️ 동기화 오류' : '🔄 동기화';
    b.title = s.text + (sync.room ? ' · 방 ' + fmtRoom(sync.room) : '');
  }

  function renderSync() {
    const box = $('#syncCard'); if (!box) return;
    const s = syncStatusLabel();
    const head = '<div class="sync-head"><h3>🔄 기기 동기화 <span class="sync-badge ' + s.cls + '">' + esc(s.text) + '</span></h3>' +
      '<p class="muted">PC와 휴대폰이 <b>같은 회의 기록·할 일·완료 목록·직원 설정</b>을 보게 해요. 로그인 없이 「방 코드」만 맞추면 이어서 자동으로 주고받아요.</p></div>';
    if (!syncCanCrypt) {
      box.innerHTML = head + '<p class="notice card">이 브라우저에서는 기기 동기화를 쓸 수 없어요. https 주소(크롬·사파리·엣지 최신)에서 열어 주세요.</p>';
      return;
    }
    let body;
    if (!sync.room) {
      body = '<div class="sync-setup">' +
        '<div class="sync-step"><b>① 이 기기를 방으로 열기</b>' +
        '<p class="muted">처음 쓰는 기기라면 여기서 방을 만들어요. 다른 기기에서 이 코드를 넣으면 연결돼요.</p>' +
        '<button id="syncCreate" class="primary">방 코드 만들기</button></div>' +
        '<div class="sync-or">또는</div>' +
        '<div class="sync-step"><b>② 다른 기기의 방 코드 넣기</b>' +
        '<div class="row"><input id="syncRoomInput" placeholder="예) 7K2M9-QX4AB" maxlength="13" autocapitalize="characters" autocomplete="off">' +
        '<button id="syncJoinBtn">연결</button></div>' +
        '<p class="muted">PC 화면의 QR을 휴대폰 카메라로 찍어도 바로 연결돼요.</p></div>' +
        '</div>';
    } else {
      body = '<div class="sync-room-box">' +
        '<div class="sync-room"><span class="muted">방 코드</span> <b class="sync-code">' + esc(fmtRoom(sync.room)) + '</b>' +
        '<span class="sync-room-btns">' +
        '<button id="syncQr" class="ghost">📷 QR로 연결</button>' +
        '<button id="syncCopy" class="ghost">복사</button></span></div>' +
        '<p class="sync-now">이 기기: <b>' + esc(syncCounts()) + '</b></p>' +
        '<div class="row sync-actions">' +
        '<button id="syncNowBtn" class="primary">지금 동기화</button>' +
        '<button id="syncFullBtn" class="ghost">전체 다시 보내기</button>' +
        '<button id="syncLeaveBtn" class="ghost danger">방 나가기</button></div>' +
        '<label class="check"><input type="checkbox" id="syncKeysChk"' + (sync.includeKeys ? ' checked' : '') + '> API 키도 함께 주고받기 (암호화해서 보내요)</label>' +
        '<p class="muted sync-note">· 내용은 방 코드로 암호화해 중계 서버(ntfy.sh)에 최근 12시간만 머물러요. 이 사이트 서버에는 저장하지 않아요.<br>' +
        '· 두 기기를 함께 열어 두면 저장할 때마다 자동으로 맞춰요.<br>' +
        (sync.status === 'error' ? '· <b>중계가 막히면</b> 아래 「인터넷 중계 없이 코드·링크로 직접 주고받기」를 쓰면 같은 내용을 옮길 수 있어요.<br>' : '') +
        '· 마지막: ' + (sync.note ? esc(sync.note) : '—') + '</p>' +
        '</div>';
    }
    box.innerHTML = head + body +
      '<details class="sync-manual"><summary>인터넷 중계 없이 코드·링크로 직접 주고받기</summary>' +
      '<p class="muted">중계가 막히거나 12시간 넘게 지난 내용을 옮길 때 써요. 한쪽에서 「링크 만들기」로 만든 링크를 카톡 「나에게 보내기」로 보내고, 다른 기기에서 붙여넣으면 돼요.</p>' +
      '<div class="row"><button id="syncMakeLink" class="ghost">링크 만들기</button>' +
      '<button id="syncSaveFile" class="ghost">파일로 저장</button>' +
      '<button id="syncPickFile" class="ghost">파일 불러오기</button></div>' +
      '<textarea id="syncLinkBox" rows="3" placeholder="받은 링크나 코드를 여기에 붙여넣으세요"></textarea>' +
      '<div class="row"><button id="syncApplyLink" class="primary">붙여넣은 내용 불러오기</button></div>' +
      '</details>';
    const c = $('#syncCreate'); if (c) c.onclick = async () => {
      sync.room = newRoomCode();
      await joinSyncRoom(sync.room);
      if (window.matchMedia('(min-width: 900px)').matches) openSyncQr();
    };
    const j = $('#syncJoinBtn'); if (j) j.onclick = () => { joinSyncRoom(($('#syncRoomInput') || {}).value || ''); };
    const q = $('#syncQr'); if (q) q.onclick = openSyncQr;
    const cp = $('#syncCopy'); if (cp) cp.onclick = async () => {
      try { await navigator.clipboard.writeText(fmtRoom(sync.room)); alertBox('방 코드를 복사했어요. 다른 기기의 「방 코드 넣기」에 붙여넣으세요.'); }
      catch (e) { alertBox('복사하지 못했어요. 코드를 직접 적어 주세요: ' + fmtRoom(sync.room)); }
    };
    const nb = $('#syncNowBtn'); if (nb) nb.onclick = () => { syncNow({ manual: true }); };
    const fb = $('#syncFullBtn'); if (fb) fb.onclick = () => { syncNow({ manual: true, full: true }); };
    const lb = $('#syncLeaveBtn'); if (lb) lb.onclick = leaveSyncRoom;
    const kc = $('#syncKeysChk'); if (kc) kc.onchange = () => {
      sync.includeKeys = kc.checked; saveRaw(LS.sync, sync); sync.lastPubSig = '';
      if (kc.checked) { sync.keysAt = Date.now(); syncNow({ manual: true, full: true }); }
      else alertBox('이제 API 키는 보내지 않아요. (이미 보낸 암호문은 12시간 뒤 사라져요)');
    };
    const ml = $('#syncMakeLink'); if (ml) ml.onclick = makeSyncLink;
    const sf = $('#syncSaveFile'); if (sf) sf.onclick = saveSyncFile;
    const pf = $('#syncPickFile'); if (pf) pf.onclick = pickSyncFile;
    const al = $('#syncApplyLink'); if (al) al.onclick = () => applySyncLink(($('#syncLinkBox') || {}).value || '');
  }

  function openSyncQr() {
    if (!sync.room) return alertBox('먼저 방을 만들어 주세요.');
    const url = syncLink();
    const box = $('#syncQrBox');
    if (box) {
      if (window.qrcode) {
        try {
          const q = qrcode(0, 'M'); q.addData(url); q.make();
          box.innerHTML = q.createSvgTag({ cellSize: 5, margin: 2, scalable: true });
        } catch (e) { box.innerHTML = '<p class="muted">QR을 만들지 못했어요. 아래 코드를 직접 넣어 주세요.</p>'; }
      } else box.innerHTML = '<p class="muted">QR을 불러오지 못했어요. 아래 코드를 직접 넣어 주세요.</p>';
    }
    const codeEl = $('#syncQrCode'); if (codeEl) codeEl.textContent = fmtRoom(sync.room);
    const linkEl = $('#syncQrLink'); if (linkEl) linkEl.value = url;
    openModal('syncModal');
  }

  async function makeSyncLink() {
    if (!syncCanCrypt) return alertBox('이 브라우저는 암호화를 지원하지 않아요.');
    try {
      const room = sync.room || newRoomCode();
      const env = buildEnvelope(true);
      const code = await withRoom(room, () => packSync(env));
      if (code.length > 300000) return alertBox('보낼 내용이 너무 커요. 「기록」에서 오래된 회의를 정리해 주세요.');
      const url = location.origin + location.pathname + '#load=' + room + '.' + code;
      const ta = $('#syncLinkBox'); if (ta) ta.value = url;
      try { await navigator.clipboard.writeText(url); alertBox('링크를 만들어 복사했어요. 카톡 「나에게 보내기」 등으로 다른 기기에 보내 주세요.'); }
      catch (e) { alertBox('링크를 만들었어요. 아래 칸의 링크를 복사해 다른 기기로 보내 주세요.'); }
    } catch (e) { alertBox('링크를 만들지 못했어요: ' + ((e && e.message) || e)); }
  }

  function saveSyncFile() {
    try {
      download('ai-company-동기화-' + new Date().toISOString().slice(0, 10) + '.json',
        JSON.stringify({ app: 'ai-company', version: 2, at: Date.now(), conf, logs, todos, tombs, ...(window.AIWork ? window.AIWork.pack(0) : {}) }, null, 2), 'application/json');
      alertBox('동기화 파일을 저장했어요. 다른 기기의 「파일 불러오기」로 열면 내용이 합쳐져요.');
    } catch (e) { alertBox('파일로 저장하지 못했어요.'); }
  }

  function pickSyncFile() {
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = '.json,application/json';
    inp.onchange = async () => {
      const f = inp.files && inp.files[0]; if (!f) return;
      try { importBundle(JSON.parse(await f.text())); }
      catch (e) { alertBox('파일을 읽지 못했어요: ' + ((e && e.message) || e)); }
    };
    inp.click();
  }

  /* 백업 파일·링크에서 온 묶음을 합친다 */
  function importBundle(j) {
    if (!j || typeof j !== 'object') return alertBox('형식이 달라요.');
    const env = {
      v: 1, dev: j.dev || 'import', at: Date.now(),
      conf: j.conf || null,
      logs: Array.isArray(j.logs) ? j.logs : [],
      todos: Array.isArray(j.todos) ? j.todos : [],
      works: Array.isArray(j.works) ? j.works : [],
      room: Array.isArray(j.room) ? j.room : [],
      tombs: j.tombs && typeof j.tombs === 'object' ? Object.entries(j.tombs) : (Array.isArray(j.tombs) ? j.tombs : []),
      keys: sync.includeKeys ? (j.keys || null) : null
    };
    if (!env.logs.length && !env.todos.length && !env.works.length && !env.conf) return alertBox('담긴 내용이 없어요.');
    const n = mergeEnvelope(env);
    renderSync();
    alertBox(n ? '📥 이 기기에 ' + n + '개 항목을 더했어요.' : '이미 같은 내용이에요.');
    return n;
  }

  async function applySyncLink(text) {
    const raw = String(text || '').trim();
    if (!raw) return alertBox('붙여넣은 내용이 없어요.');
    if (raw.charAt(0) === '{') {
      try { return importBundle(JSON.parse(raw)); }
      catch (e) { return alertBox('내용을 읽지 못했어요. 링크나 파일 내용을 통째로 붙여넣어 주세요.'); }
    }
    const m = /([2-9A-HJ-NP-Z]{10})\.([A-Za-z0-9_-]{20,})/i.exec(raw);
    if (!m) return alertBox('링크 형식이 아니에요. 「링크 만들기」로 만든 링크를 통째로 붙여넣어 주세요.');
    const room = m[1].toUpperCase(), code = m[2];
    try {
      const env = await withRoom(room, () => unpackSync(code));
      const n = mergeEnvelope(env);
      renderSync();
      alertBox(n ? '📥 이 기기에 ' + n + '개 항목을 더했어요.' : '이미 같은 내용이에요.');
    } catch (e) { alertBox('불러오지 못했어요. 링크가 잘리지 않았는지 확인해 주세요.'); }
  }

  function handleSyncHash() {
    const h = location.hash || '';
    let m = /[#&]sync=([^&]+)/.exec(h);
    if (m) {
      const code = decodeURIComponent(m[1]);
      try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
      joinSyncRoom(code).catch(() => {});
      return true;
    }
    m = /[#&]load=([^&]+)/.exec(h);
    if (m) {
      const val = decodeURIComponent(m[1]);
      try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
      applySyncLink(val).catch(() => {});
      return true;
    }
    return false;
  }

  setInterval(() => {
    if (sync.room && !syncBusy && document.visibilityState === 'visible') syncNow().catch(() => {});
  }, 60000);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && sync.room) syncNow().catch(() => {});
  });
  window.addEventListener('focus', () => {
    if (sync.room && !syncBusy && Date.now() - (sync.lastOkAt || 0) > 20000) syncNow().catch(() => {});
  });

  /* 사무실(work.js)이 쓰는 통로 */
  window.AICO = {
    get conf() { return conf; }, get todos() { return todos; }, get tombs() { return tombs; }, get dev() { return sync.dev; },
    inMeeting: () => !!current && !$('#chatWrap').hidden,
    $, $$, el, esc, md, uid, load, save, saveRaw, saveConf, alertBox, download, fmtTime, copyText, dayKey, safeName,
    aiOfStaff, aiTag, resolveStaff, usageToday, usageKey, callAIx, stripName, showSetup, showTab, openModal, closeModal, openProfile, markDone,
    saveTombs: () => saveRaw(LS.tomb, tombs), scheduleSync: () => scheduleSync(2500)
  };

  applyTheme(themeNow());
  window.matchMedia('(prefers-color-scheme: light)').addEventListener?.('change', () => { if (themeNow() === 'auto') applyTheme('auto'); });
  saveConf(true);
  renderBrand();
  renderStaff();
  renderKeys();
  renderAttendees();
  renderRail();
  renderTodos();
  renderCarryHint();
  renderSide();
  renderSync();
  renderSyncPill();
  const syncPillEl = $('#syncPill');
  if (syncPillEl) syncPillEl.onclick = () => {
    showTab('keys');
    setTimeout(() => { const c = $('#syncCard'); if (c) c.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 80);
  };
  if (window.AIVault) { window.AIVault.onChange(renderVault); renderVault(); }
  $('#btnVault').addEventListener('click', () => { if (current) vaultSave(current, true); else alertBox('열린 회의가 없어요.'); });
  setRunning(false, '');
  syncMeetingView();
  renderProgress();
  loadModels();
  /* 연결기가 브라우저를 열며 넘긴 #pair=토큰&bridge=주소 를 받아 자동 연결 (토큰 복사 불필요) */
  function autoPair() {
    const m = location.hash.match(/pair=([\w-]+)(?:&bridge=([^&]+))?/);
    if (!m) { if (keys.bridge) bridgeCheck(false).catch(() => {}); return; }
    keys.bridge = m[1]; saveKeys();
    if (m[2]) { conf.bridgeUrl = decodeURIComponent(m[2]); saveConf(); }
    history.replaceState(null, '', location.pathname + location.search);
    bridgeCheck(true).then(t => {
      const on = Object.keys(t || {}).filter(k => t[k]);
      renderKeys();
      alertBox(on.length ? `🔌 PC 연결기와 자동으로 이어졌어요! (${on.join(', ')}) 이제 회의를 시작하세요.` : '🔌 연결기와 이어졌지만 로그인된 AI 프로그램이 없어요. 연결기 창의 안내를 확인해 주세요.');
    }).catch(e => alertBox('연결기에 닿지 않아요: ' + e.message));
  }
  autoPair();
  window.addEventListener('hashchange', () => {
    if (/pair=/.test(location.hash)) { autoPair(); return; }
    const h = (location.hash || '').replace(/^#/, '');
    if (['office', 'meeting', 'logs', 'todo', 'staff', 'keys', 'intro'].includes(h)) showTab(h);
  });
  if (!keys.claude && !keys.openai && !keys.gemini && !keys.bridge) $('#topic').placeholder = '예) 우리 회사 첫 번째 상품으로 무엇을 만들까? (바로 해볼 수 있어요)';

  /* 예전 별도 화면(vm.html·meetings.html)에서 넘어온 링크 호환: ?meet=vm&agenda=… / ?log=vm → 앱 안 탭으로 */
  const TABS = ['office', 'meeting', 'logs', 'todo', 'staff', 'keys', 'intro'];
  const hashTab = (location.hash || '').replace(/^#/, '');
  let startTab = TABS.includes(hashTab) ? hashTab : '';
  try {
    const qs = new URLSearchParams(location.search);
    const mq = qs.get('meet'), aq = qs.get('agenda'), lq = qs.get('log');
    if (mq === 'vm' || mq === '1') {
      setMeetMode('vm');
      if (aq) { $('#topic').value = aq; saveDraft(); }
      if (!startTab) startTab = 'meeting';
    }
    if (lq === 'vm') { VM.filter = 'vm'; if (!startTab) startTab = 'logs'; }
    if (mq || aq || lq) {
      try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) {}
    }
  } catch (e) {}

  /* 첫 방문에만 소개를 보여 준다 */
  const seenIntro = localStorage.getItem(LS.intro);
  showTab(startTab || (seenIntro ? 'office' : 'intro'));
  localStorage.setItem(LS.intro, '1');
  if (sync.room) setTimeout(() => { syncNow().catch(() => {}); }, 1200);
  if (!handleSyncHash()) { /* #sync=·#load= 링크가 아니면 그대로 */ }
  setTimeout(() => { renderAttendees(); renderProgress(); }, 0);
})();
