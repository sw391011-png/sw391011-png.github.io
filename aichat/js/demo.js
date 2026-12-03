/* AI 단체톡 — 체험(시뮬레이션) 엔진
   키 없이도 실제 토론처럼 보이도록 주제 분류 + 발언 데이터 + 반응 규칙을 조합한다.
   ※ 체험 모드임은 UI에 항상 표시된다. 실제 API 오류를 이 엔진으로 조용히 대체하지 않는다. */

import { TOPICS, GENERIC, PERSONAS } from './data.js?v=118';

const STOP = ['어떻게', '무엇을', '뭐가', '좋을까', '할까', '인가요', '일까요', '대해', '관한', '우리', '지금', '제일', '가장'];

export function detectTopic(text = '') {
  const t = String(text).toLowerCase();
  let best = null, bestScore = 0;
  for (const topic of TOPICS) {
    let score = 0;
    for (const k of topic.keys) {
      if (t.includes(k.toLowerCase())) score += k.length >= 3 ? 3 : 2;
    }
    if (score > bestScore) { bestScore = score; best = topic; }
  }
  if (best && bestScore >= 2) return best;
  return { id: 'generic', label: '일반 토의', title: text || '주제 토의', ...GENERIC };
}

function pick(arr, i) { return arr[i % arr.length]; }

function snippet(text, n = 26) {
  const clean = String(text)
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
    .replace(/[“”"‘’']/g, '')
    .replace(/\s+/g, ' ').trim();
  return clean.length > n ? clean.slice(0, n) + '…' : clean;
}

function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return Math.abs(h);
}

const OPENERS = [
  (p) => `${p} 말에 동의합니다. 다만 한 가지 덧붙이면, `,
  (p, s) => `방금 ${p} 님이 “${s}”라고 했는데, 거기서 조건 하나가 빠졌어요. `,
  (p) => `${p} 의견 좋습니다. 제가 보태면 `,
  (p, s) => `조금 다른 각도인데요, ${p} 말한 “${s}”는 맞지만 순서가 반대입니다. `,
  (p) => `${p} 지적에 한 표 보태고 싶습니다. `,
  (p) => `저는 ${p} 쪽보다 한 발 물러서 보고 싶어요. `,
  (p) => `${p} 말을 듣고 제 생각이 조금 바뀌었습니다. `,
  (p) => `${p} 의견과 겹치는 부분이 있는데, 제 쪽에서 하나만 더하면 `
];

const CLOSERS = [
  '이 부분은 의견이 갈릴 만합니다.',
  '숫자로 확인하면 바로 정리될 문제예요.',
  '여기서 결론을 내리기보다 기준을 먼저 맞추는 게 좋겠습니다.',
  '이 판단이 전체 일정을 좌우합니다.',
  '이건 합의로 남겨 두죠.',
  '첫 단계에서 확인할 수 있습니다.'
];

const USER_ACK = [
  (q) => `질문하신 “${q}”부터 보면, `,
  (q) => `“${q}” — 이 부분은 제가 먼저 짚는 게 좋겠습니다. `,
  (q) => `사용자 질문 “${q}”에 답하면, `,
  (q) => `방금 “${q}”라고 하셨는데, 그게 핵심입니다. `
];

const MENTION_ACK = [
  (q) => `부르셔서 답합니다. “${q}”에 대해서는 `,
  (q) => `네, “${q}” — 제 판단은 이렇습니다. `,
  (q) => `“${q}” 질문, 정면으로 답하죠. `
];


/* 사용자 질문 의도별 즉답 (체험 모드) */
const INTENTS = [
  { id: 'ads', keys: ['광고', '애드센스', '애드포스트', '수익', '돈벌'],
    answers: {
      strategist: '광고는 트래픽이 붙은 뒤에 붙이는 게 순서입니다. 지금은 노출보다 “재방문하는 사람 수”를 먼저 확인하는 게 맞아요.',
      critic: '광고를 붙이기 전에 계산부터 하죠. 방문 300명 규모면 광고 수익은 한 달 커피값도 안 됩니다. 지금 붙이면 체류만 줄어요.',
      doer: '광고는 마지막 단계로 미루고, 이번 주엔 재방문 20%와 핵심 기능 사용률 두 숫자만 보세요. 그게 광고보다 먼저예요.',
      planner: '광고 대신 “결과물 저장·공유”에서 결제를 붙여 보세요. 사용자가 가치를 느낀 순간이 가장 자연스러운 수익 지점입니다.'
    } },
  { id: 'cost', keys: ['비용', '가격', '예산', '얼마', '지출', '돈이'],
    answers: {
      strategist: '예산은 “상한”을 먼저 정하고 그 안에서 고르세요. 총소유비용으로 보면 순서가 바뀌는 경우가 많습니다.',
      critic: '숨은 비용을 빼먹으면 계산이 틀어집니다. 수수료·유지비·수리비까지 넣어야 실제 숫자가 나옵니다.',
      doer: '예산을 세 줄로 나누죠. 고정비 60%, 실행비 30%, 예비비 10%. 예비비를 안 남기면 중간에 멈춥니다.',
      planner: '돈을 줄이는 것보다 “작게 시작해 확인”하는 쪽이 낫습니다. 3주 파일럿이면 예산의 20%로 판단할 수 있어요.'
    } },
  { id: 'time', keys: ['시간', '기간', '언제', '몇 주', '얼마나', '주에'],
    answers: {
      strategist: '기간은 “확인 가능한 단위”로 자르세요. 3주 안에 첫 결과가 안 나오면 방향을 바꾸는 게 맞습니다.',
      critic: '일정은 늘 낙관적입니다. 준비에 2주, 실행에 2주, 점검에 1주로 잡아야 실제로 지켜집니다.',
      doer: '주 5시간이면 2주 안에 첫 결과를 볼 수 있습니다. 평일 1시간, 주말 2시간으로 나누면 됩니다.',
      planner: '한 번에 몰아서 하기보다 “주 1회 점검”을 넣으세요. 그 자리가 다음 주 계획을 정리해 줍니다.'
    } },
  { id: 'users', keys: ['사용자', '고객', '사람', '트래픽', '방문', '회원'],
    answers: {
      strategist: '숫자보다 “누가 반복해서 오는가”가 중요합니다. 300명 중 다시 온 사람이 몇 명인지부터 보세요.',
      critic: '사용자 수는 착시가 있습니다. 신규보다 재방문과 핵심 기능 사용률을 같이 봐야 진짜예요.',
      doer: '지금 단계에선 지표 세 개면 충분합니다. 첫 방문 후 핵심 기능 사용, 7일 재방문, 공유 수입니다.',
      planner: '사용자가 적을 때는 한 명씩 인터뷰하는 게 가장 빠릅니다. 5명만 들어도 패턴이 보여요.'
    } },
  { id: 'risk', keys: ['위험', '리스크', '실패', '문제', '걱정'],
    answers: {
      strategist: '리스크는 “잃을 수 있는 최대치”를 먼저 정하면 관리됩니다. 손실 상한을 정하고 시작하세요.',
      critic: '가장 흔한 실패는 준비만 하다 끝나는 것입니다. 3주 안에 결과물을 하나 내는 걸 조건으로 거세요.',
      doer: '실패해도 남는 구조로 짜세요. 되팔 수 있는 것, 짧은 계약, 기록으로 남는 것 중심입니다.',
      planner: '작게 두 번 시도하는 게 안전합니다. 한 번 잘된 건 운일 수 있으니 재현되는지 확인하세요.'
    } },
  { id: 'start', keys: ['시작', '첫', '어떻게', '방법', '준비'],
    answers: {
      strategist: '시작은 “이번 주에 할 수 있는 한 가지”로 좁히세요. 크게 잡으면 3일 만에 멈춥니다.',
      critic: '시작 전에 확인할 게 있습니다. 이걸 안 하면 2주 뒤에 다시 원점입니다. 시간·돈·사람 세 가지예요.',
      doer: '1일차 후보 3개, 2일차 비교표, 3일차 하나 선택. 이 순서면 이번 주에 시작할 수 있습니다.',
      planner: '첫 화면이나 첫 결과물을 먼저 만들어 보세요. 손에 잡히는 게 생기면 다음이 빨라집니다.'
    } },
  { id: 'pick', keys: ['추천', '뭐가', '어떤', '골라', '나을까', '맞을까'],
    answers: {
      strategist: '하나만 고르는 게 좋습니다. 세 개를 동시에 하면 3개월 뒤에 셋 다 애매해져요.',
      critic: '추천 전에 조건을 봐야 합니다. 되돌리기 쉬운 것부터 고르는 게 안전합니다.',
      doer: '후보 3개를 표로 만들고 첫 결과가 빨리 나오는 순서로 고르세요. 30분이면 결정됩니다.',
      planner: '이미 하고 있는 사람의 실패담을 보세요. 거기서 답이 나오는 경우가 많습니다.'
    } }
];

function detectIntent(text) {
  const t = String(text || '');
  let best = null, bestScore = 0;
  for (const it of INTENTS) {
    let score = 0;
    for (const k of it.keys) if (t.includes(k)) score += k.length;
    if (score > bestScore) { bestScore = score; best = it; }
  }
  return best;
}

function personaKeyOf(member, index = 0) {
  if (member && member.personaKey) return member.personaKey;
  return PERSONAS[index % PERSONAS.length].key;
}

/* 한 명의 발언 생성 */
export function generateLine({ room, member, memberIndex = 0, round = 1, prev = [], userMsg = null, mention = false, used = {} }) {
  const topic = room.topicData || detectTopic(room.topic);
  const key = personaKeyOf(member, memberIndex);
  const name = member.name || PERSONAS[memberIndex % 4].name;

  const bucket = round >= 3 ? (topic.r3 || topic.r1) : round === 2 ? (topic.r2 || topic.r1) : (topic.r1 || topic.r1);
  let bank = (bucket && bucket[key]) || topic.r1.strategist;
  // 라운드 3에서 r3가 비어 있으면 r2 사용
  if (!bank || !bank.length) bank = (topic.r2 && topic.r2[key]) || topic.r1.strategist;

  const cleanQ = String(userMsg?.text || '').replace(/^\s*@\S+\s*/, '').trim();
  const intent = (mention || userMsg) ? detectIntent(cleanQ) : null;

  const useKey = `${topic.id}:${round}:${key}`;
  const idx = used[useKey] || 0;
  let body = intent ? (intent.answers[key] || pick(bank, idx + hash(room.id + key))) : pick(bank, idx + hash(room.id + key));
  used[useKey] = idx + 1;

  // 중복 방지: 같은 문장이 이미 방에 있으면 다음 후보
  const existing = new Set((room.messages || []).filter(m => m.type === 'member').map(m => m.text));
  let guard = 0;
  while (!intent && [...existing].some(t => t.includes(body)) && guard < bank.length * 2) {
    used[useKey] = (used[useKey] || 1) + 1;
    body = pick(bank, used[useKey] + hash(room.id + key));
    guard++;
  }

  let opener = '';
  let quote = null;
  const lastMember = [...prev].reverse().find(m => m.type === 'member' && m.name !== name);
  const seed = hash(room.id + name) + round * 7 + (room.messages || []).length;

  if (mention && userMsg) {
    opener = MENTION_ACK[hash(room.id + name + round) % MENTION_ACK.length](snippet(cleanQ, 34));
  } else if (userMsg) {
    opener = USER_ACK[hash(room.id + name + round + 1) % USER_ACK.length](snippet(cleanQ, 34));
  } else if (lastMember) {
    const core = lastMember.core || lastMember.text;
    quote = { name: lastMember.name, emoji: lastMember.emoji, color: lastMember.color, text: core };
    const f = OPENERS[seed % OPENERS.length];
    opener = f(lastMember.name, snippet(core, 24));
  } else {
    opener = round === 1 ? '' : '앞선 이야기를 정리하면, ';
  }

  let stance = '';
  if (room.mode === 'debate') {
    const side = stanceOf(key);
    stance = side === 'pro' ? '찬성 입장에서 말합니다. ' : '반대 입장에서 말합니다. ';
    if (round === 2) stance = side === 'pro' ? '찬성 측 반박입니다. ' : '반대 측 반박입니다. ';
    if (round >= 3) stance = side === 'pro' ? '찬성 측 최종 변론입니다. ' : '반대 측 최종 변론입니다. ';
  }
  if (room.mode === 'decision') {
    stance = ['', '비용·효과를 기준으로 보면 ', '권고안을 정리하면 '][Math.min(round - 1, 2)];
  }

  let text = `${stance}${opener}${body}`;
  if (!mention && !userMsg && round >= 2 && seed % 3 === 0) {
    text += ' ' + CLOSERS[seed % CLOSERS.length];
  }
  text = text.replace(/\s+/g, ' ').trim();
  return { text, quote, core: body };
}

function composePreview(t) { return t.replace(/\s+/g, ' ').trim(); }

export function stanceOf(personaKey) {
  return (personaKey === 'critic' || personaKey === 'planner') ? 'con' : 'pro';
}

/* 사회자 최종 정리 (체험 모드) */
export function buildSummary(room) {
  const topic = room.topicData || detectTopic(room.topic);
  const pickN = (arr, n) => (arr || []).slice(0, n);
  const status = room.mode === 'debate' ? '쟁점 정리' : (room.rounds <= 1 ? '초기 의견' : '부분 합의');

  const memberMsgs = (room.messages || []).filter(m => m.type === 'member');
  const highlights = memberMsgs.slice(-4).map(m => ({ name: m.name, emoji: m.emoji, text: m.text })).slice(0, 3);

  const agreeFirst = (topic.agree || [])[0];
  const doubtFirst = (topic.doubt || [])[0];
  const conclusion = [
    agreeFirst ? `참가자들은 “${agreeFirst}” 쪽으로 의견을 모았습니다.` : '',
    doubtFirst ? `다만 “${doubtFirst}” 부분은 결론을 내리지 못해 남은 쟁점으로 두었습니다.` : ''
  ].filter(Boolean).join(' ') || '참가자들이 각자의 관점에서 의견을 냈고, 다음 단계에서 확인할 항목을 정리했습니다.';

  return {
    status,
    title: topic.label || '회의 요약',
    summary: conclusion,
    agreements: pickN(topic.agree, 3),
    disagreements: pickN(topic.doubt, 3),
    recommendation: topic.recommend,
    actionItems: pickN(topic.actions, 4).map((task, i) => ({ task, priority: i === 0 ? 'high' : i === 1 ? 'high' : 'normal', owner: null, deadline: i === 0 ? '이번 주' : null })),
    risks: pickN(topic.risks, 2),
    highlights,
    demo: true,
    ts: Date.now()
  };
}

/* 회의 중간 요약 (체험 모드) */
export function buildMidSummary(room) {
  const topic = room.topicData || detectTopic(room.topic);
  const msgs = (room.messages || []).filter(m => m.type === 'member');
  return {
    summary: topic.agree ? `지금까지 “${topic.agree[0]}” 쪽으로 의견이 모이고 있습니다.` : '의견을 모으는 중입니다.',
    point: topic.doubt ? `남은 쟁점은 “${topic.doubt[0]}”입니다.` : '',
    count: msgs.length
  };
}

export function topicSuggestions() {
  return TOPICS.map(t => ({ id: t.id, label: t.label, title: t.title, keys: t.keys }));
}
