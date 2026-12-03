/* AI 단체톡 — 체험(시뮬레이션) 엔진
   키 없이도 실제 토론처럼 보이도록 주제 분류 + 발언 데이터 + 반응 규칙을 조합한다.
   ※ 체험 모드임은 UI에 항상 표시된다. 실제 API 오류를 이 엔진으로 조용히 대체하지 않는다. */

import { TOPICS, GENERIC, PERSONAS } from './data.js';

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

  const useKey = `${topic.id}:${round}:${key}`;
  const idx = used[useKey] || 0;
  let body = pick(bank, idx + hash(room.id + key));
  used[useKey] = idx + 1;

  // 중복 방지: 같은 문장이 이미 방에 있으면 다음 후보
  const existing = new Set((room.messages || []).filter(m => m.type === 'member').map(m => m.text));
  let guard = 0;
  while ([...existing].some(t => t.includes(body)) && guard < bank.length * 2) {
    used[useKey] = (used[useKey] || 1) + 1;
    body = pick(bank, used[useKey] + hash(room.id + key));
    guard++;
  }

  let opener = '';
  let quote = null;
  const lastMember = [...prev].reverse().find(m => m.type === 'member' && m.name !== name);
  const seed = hash(room.id + name) + round * 7 + (room.messages || []).length;

  if (mention && userMsg) {
    opener = MENTION_ACK[hash(room.id + name + round) % MENTION_ACK.length](snippet(userMsg.text, 34));
  } else if (userMsg) {
    opener = USER_ACK[hash(room.id + name + round + 1) % USER_ACK.length](snippet(userMsg.text, 34));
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
    doubtFirst ? `다만 “${doubtFirst}”는 결론을 내리지 못하고 남은 쟁점으로 두었습니다.` : ''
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
