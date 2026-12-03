/* AI 단체톡 — 토론 진행 엔진 (오케스트레이터)
   순차 발언: 앞 사람의 응답이 끝난 뒤 다음 사람을 호출한다. 병렬 호출 금지. */

import { PERSONAS, PROMPT_RULES, MODES } from './data.js?v=117';
import { detectTopic, generateLine, buildSummary, buildMidSummary, stanceOf } from './demo.js?v=117';
import { streamChat, completeChat, resolveProvider, providerReady } from './providers.js?v=117';

export const uid = (p = 'm') => p + '_' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3);

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

function activeMembers(room) {
  return (room.members || []).filter(m => m.active !== false);
}

function personaOf(member) {
  return PERSONAS.find(p => p.key === member.personaKey) || PERSONAS[0];
}

/* ── 프롬프트 ─────────────────────────────────────────────── */

function modeRules(room, round) {
  if (room.mode === 'debate') {
    return `찬반 토론: 전략가·실행가는 찬성, 비평가·기획자는 반대 입장이다.
${round === 1 ? '1라운드: 각 진영의 입론 — 주장과 근거 2개를 제시하라.' : round === 2 ? '2라운드: 상대 진영 주장의 약한 고리를 골라 교차 반박하라.' : '3라운드: 최종 변론 — 핵심 근거와 조건을 압축하고, 상대가 옳은 부분은 인정하라.'}`;
  }
  if (room.mode === 'decision') {
    return `의사결정 회의: 최종적으로 하나의 권고안을 향해 수렴한다.
${round === 1 ? '1라운드: 후보 대안을 제시하라.' : round === 2 ? '2라운드: 후보별 비용·효과·위험을 비교하라.' : '3라운드: 권고안과 그 조건을 제시하라.'}
점수나 수치는 실측값이 아니라 판단임을 분명히 하라.`;
  }
  return `자유 라운드테이블: 다양한 관점을 탐색한다. 반드시 하나의 결론으로 수렴할 필요는 없다.
${round === 1 ? '1라운드: 각자 관점에서 핵심 의견을 제시하라.' : round === 2 ? '2라운드: 앞선 의견을 반박하거나 보완하라.' : '3라운드: 논의를 종합하고 남은 쟁점을 정리하라.'}`;
}

function recentTranscript(room, memberName, limit = 6) {
  const msgs = (room.messages || []).filter(m => (m.type === 'member' || m.type === 'user') && m.text);
  const last = msgs.slice(-limit);
  return last.map(m => `${m.type === 'user' ? '사용자' : m.name}: ${m.text}`).join('\n');
}

export function buildPrompt(room, member, round) {
  const persona = personaOf(member);
  const topic = room.topicData?.title || room.topic;
  const sys = [
    `너는 '${member.name}'이다. 역할: ${member.role || persona.role}.`,
    member.system || persona.system,
    member.tone ? `말투: ${member.tone}` : `말투: ${persona.tone}`,
    room.userConstraints ? `사용자가 정한 조건(반드시 지켜라): ${room.userConstraints}` : ''
  ].filter(Boolean).join('\n');

  const user = `[회의 주제] ${topic}
[진행 모드] ${MODES.find(m => m.key === room.mode)?.name || room.mode}
[현재] ${round}라운드 / 총 ${room.rounds}라운드
${modeRules(room, round)}

[최근 발언]
${recentTranscript(room, member.name) || '(아직 없음 — 네가 첫 발언이다)'}

[발언 규칙]
${PROMPT_RULES.map((r, i) => `${i + 1}. ${r}`).join('\n')}

지금 '${member.name}'으로서 발언하라. 이름이나 역할을 앞에 붙이지 말고, 바로 말해라.`;

  return { system: sys, user };
}

/* ── 엔진 ─────────────────────────────────────────────────── */

export class DebateEngine {
  constructor(room, settings, hooks = {}) {
    this.room = room;
    this.settings = settings;
    this.hooks = hooks;          // { onChange, onTyping, onStream, onStatus, onSummary, onError }
    this.paused = false;
    this.stopped = false;
    this.controller = null;
    this.running = false;
    this.usedLines = room.usedLines || (room.usedLines = {});
    this.demoRun = true;
  }

  pushMsg(msg) {
    this.room.messages.push(msg);
    this.hooks.onMessage?.(msg);
    return msg;
  }

  notify(patch = {}) {
    Object.assign(this.room, patch);
    this.room.updatedAt = Date.now();
    this.hooks.onChange?.(this.room);
  }

  static isRunning(room) { return room.status === 'running' || room.status === 'paused'; }

  pause() {
    this.paused = true;
    this.notify({ status: 'paused' });
  }

  resume() {
    this.paused = false;
    this.room.retry = null;
    this.notify({ status: 'running' });
  }

  stop() {
    if (this.room.status === 'done') { this.stopped = true; return; }
    this.stopped = true;
    this.paused = false;
    try { this.controller?.abort(); } catch {}
    this.hooks.onTyping?.(null);
    this.notify({ status: 'stopped' });
  }

  async waitIfPaused() {
    while (this.paused && !this.stopped) await sleep(120);
  }

  /** 사용자 개입: 메시지 추가 + (멘션이면) 다음 발언권 지정 */
  interject(text) {
    const msg = {
      id: uid('u'), type: 'user', name: '나', text: text.trim(), ts: Date.now(),
      round: this.room.currentRound || 1
    };
    this.pushMsg(msg);
    const mention = this.findMention(text);
    if (mention) this.room.pendingMention = mention.id;
    this.notify();
    return msg;
  }

  findMention(text) {
    const members = activeMembers(this.room);
    for (const m of members) {
      const re = new RegExp('@' + m.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
      if (re.test(text)) return m;
    }
    return null;
  }

  async run() {
    if (this.running) return;
    this.running = true;
    this.stopped = false;
    this.paused = false;
    this.controller = new AbortController();
    const wasPaused = this.room.status === 'paused';
    this.room.status = 'running';
    this.room.topicData = this.room.topicData || detectTopic(this.room.topic);

    const members = activeMembers(this.room);
    if (!members.length) { this.running = false; this.notify({ status: 'idle' }); return; }

    // 중단된 라운드가 있으면 그 라운드부터, 아니면 다음 라운드부터
    let startRound = (this.room.currentRound || 0) + 1;
    if (wasPaused && this.room.currentRound > 0 && (this.room.spokenInRound || []).length) {
      startRound = this.room.currentRound;
    } else {
      this.room.spokenInRound = [];
    }
    this.notify();

    try {
      for (let round = startRound; round <= this.room.rounds; round++) {
        const enteringNewRound = round !== this.room.currentRound || !wasPaused;
        this.room.currentRound = round;
        if (enteringNewRound) {
          this.room.spokenInRound = [];
          if (round > 1) {
            this.pushMsg({ id: uid('r'), type: 'round', text: `라운드 ${round} / ${this.room.rounds}`, ts: Date.now(), round });
            this.notify();
            await sleep(500 / this.speed());
          }
        }
        let guard = 0;
        while (guard++ < members.length * 3) {
          await this.waitIfPaused();
          if (this.stopped) return;
          let member = null, mention = false;
          if (this.room.pendingMention) {
            const target = members.find(m => m.id === this.room.pendingMention);
            this.room.pendingMention = null;
            if (target) { member = target; mention = true; }
          }
          if (!member) member = members.find(m => !this.room.spokenInRound.includes(m.id));
          if (!member) break;
          this.room.spokenInRound.push(member.id);
          const ok = await this.speak(member, round, mention);
          if (this.stopped) return;
          if (!ok) {
            // API 오류 → 일시정지하고 사용자 판단(다시 시도/체험 모드/중단)을 기다린다
            this.paused = true;
            this.notify({ status: 'paused' });
            return;
          }
        }
        this.room.lastSpeakerId = null;
      }
      await this.finish();
    } finally {
      this.running = false;
      try { this.controller?.abort(); } catch {}
    }
  }

  speed() { return this.room.speed || 1; }

  async speak(member, round, mention = false) {
    const persona = personaOf(member);
    const provider = resolveProvider(this.room, member, this.settings.keys || {}, this.settings.defaultProvider);
    this.demoRun = provider === 'demo';

    this.room.lastSpeakerId = member.id;
    this.hooks.onTyping?.({ memberId: member.id, name: member.name, emoji: member.emoji || persona.emoji, color: member.color || persona.color });

    const userMsg = mention ? this.findLastUserMention(member) : null;

    if (provider === 'demo') {
      return this.speakDemo(member, persona, round, userMsg, mention);
    }
    return this.speakApi(member, persona, round, provider, mention);
  }

  findLastUserMention(member) {
    const users = (this.room.messages || []).filter(m => m.type === 'user');
    return users.length ? users[users.length - 1] : null;
  }

  async speakDemo(member, persona, round, userMsg, mention) {
    await sleep((650 + Math.random() * 550) / this.speed());
    if (this.paused) await this.waitIfPaused();
    if (this.stopped) { this.hooks.onTyping?.(null); return true; }

    const { text, quote, core } = generateLine({
      room: this.room, member, memberIndex: this.room.members.indexOf(member),
      round, prev: this.room.messages, userMsg, mention, used: this.usedLines
    });

    const msg = {
      id: uid(), type: 'member', memberId: member.id, name: member.name,
      emoji: member.emoji || persona.emoji, color: member.color || persona.color,
      role: member.role || persona.role, text: '', quote, core, ts: Date.now(), round,
      demo: true, streaming: true
    };
    this.pushMsg(msg);
    this.notify();

    const step = Math.max(1, Math.round(text.length / 60));
    for (let i = 0; i < text.length; i += step) {
      if (this.stopped) break;
      if (this.paused) await this.waitIfPaused();
      msg.text = text.slice(0, i + step);
      this.hooks.onStream?.({ id: msg.id, text: msg.text });
      await sleep(Math.max(8, 28 / this.speed()));
    }
    msg.text = this.stopped ? (msg.text || text) : text;
    msg.streaming = false;
    this.hooks.onStream?.({ id: msg.id, text: msg.text, done: true });
    this.hooks.onTyping?.(null);
    this.notify();
    await sleep(420 / this.speed());
    return true;
  }

  async speakApi(member, persona, round, provider, mention) {
    const { system, user } = buildPrompt(this.room, member, round);
    const model = member.model || this.settings.models?.[provider] || '';
    const apiKey = this.settings.keys[provider];

    const msg = {
      id: uid(), type: 'member', memberId: member.id, name: member.name,
      emoji: member.emoji || persona.emoji, color: member.color || persona.color,
      role: member.role || persona.role, text: '', ts: Date.now(), round,
      provider, model, streaming: true
    };
    this.pushMsg(msg);
    this.notify();

    const ctrl = new AbortController();
    const onAbort = () => ctrl.abort();
    this.controller?.signal.addEventListener('abort', onAbort, { once: true });

    try {
      let text = '';
      let lastPaint = 0;
      for await (const piece of streamChat({
        provider, apiKey, model, system,
        messages: [{ role: 'user', content: user }],
        signal: ctrl.signal, maxTokens: 420
      })) {
        if (this.stopped) break;
        while (this.paused && !this.stopped) await sleep(150);
        text += piece;
        const now = Date.now();
        if (now - lastPaint > 60) {
          msg.text = text;
          this.hooks.onStream?.({ id: msg.id, text });
          this.hooks.onTyping?.(null);
          lastPaint = now;
        }
      }
      msg.text = text.trim() || '(빈 응답)';
      msg.streaming = false;
      this.hooks.onStream?.({ id: msg.id, text: msg.text, done: true });
      this.hooks.onTyping?.(null);
      this.notify();
      await sleep(350 / this.speed());
      return true;
    } catch (err) {
      if (this.stopped) { this.hooks.onTyping?.(null); return true; }
      this.room.messages = this.room.messages.filter(m => m.id !== msg.id);
      this.pushMsg({
        id: uid('e'), type: 'error', name: member.name, memberId: member.id,
        text: `${member.name} 발언 실패: ${err.message}`,
        hint: err.hint || '', ts: Date.now(), round
      });
      this.hooks.onTyping?.(null);
      this.hooks.onError?.(err, member);
      this.notify();
      return false;
    } finally {
      this.controller?.signal.removeEventListener('abort', onAbort);
    }
  }

  /** 회의 종료 후 @멘션 1건만 답변 (새 라운드/요약 없이) */
  async replyOnce(memberId) {
    const member = this.room.members.find(m => m.id === memberId);
    if (!member) return;
    this.paused = false;
    this.stopped = false;
    this.room.status = 'running';
    this.notify();
    this.controller = this.controller || new AbortController();
    const ok = await this.speak(member, this.room.currentRound || 1, true);
    if (ok) {
      this.hooks.onTyping?.(null);
      this.room.status = 'done';
    } else {
      this.paused = true;
      this.room.status = 'paused';
    }
    this.notify();
  }

  /** 오류 난 멤버로 다시 시도 */
  async retry(memberId) {
    const member = this.room.members.find(m => m.id === memberId);
    this.room.messages = this.room.messages.filter(m => !(m.type === 'error' && m.memberId === memberId));
    this.notify();
    if (!member) return;
    this.paused = false;
    this.room.status = 'running';
    const ok = await this.speak(member, this.room.currentRound || 1, false);
    if (ok) await this.run();
    else { this.paused = true; this.notify({ status: 'paused' }); }
  }

  async finish() {
    this.room.status = 'summarizing';
    this.notify();
    this.hooks.onTyping?.(null);
    try {
      const summary = await this.makeSummary();
      this.room.summary = summary;
      this.pushMsg({
        id: uid('s'), type: 'summary', name: '사회자', emoji: '📋', color: '#64748b',
        summary, ts: Date.now(), round: this.room.rounds
      });
      this.room.status = 'done';
      this.notify();
      this.hooks.onSummary?.(summary);
    } catch (err) {
      this.room.status = 'paused';
      this.notify();
      this.hooks.onError?.(err, { name: '사회자' });
    }
  }

  async makeSummary() {
    const provider = providerReady(this.settings.defaultProvider, this.settings.keys) ? this.settings.defaultProvider : 'demo';
    if (provider === 'demo') {
      await sleep(900 / this.speed());
      return buildSummary(this.room);
    }
    const model = this.settings.models?.[provider] || '';
    const transcript = (this.room.messages || [])
      .filter(m => m.type === 'member' || m.type === 'user')
      .map(m => `${m.type === 'user' ? '사용자' : m.name}: ${m.text}`).join('\n')
      .slice(-6000);
    const system = '너는 중립적인 회의 사회자다. 참가자 발언에 실제로 있는 내용만 정리한다. 없는 합의를 만들어내지 않는다. 반드시 JSON만 출력한다.';
    const user = `[주제] ${this.room.topicData?.title || this.room.topic}
[모드] ${this.room.mode} / ${this.room.rounds}라운드
[발언록]
${transcript}

아래 스키마의 JSON 하나만 출력하라. 코드블록·설명 금지.
{"status":"합의 도출|부분 합의|쟁점 정리","summary":"회의 핵심 결론 2~3문장","agreements":["합의된 내용"],"disagreements":["남은 쟁점"],"recommendation":"권장 방향 1~2문장","actionItems":[{"task":"실행할 작업","priority":"high|normal","owner":null,"deadline":null}],"risks":["주의 사항"],"highlights":[{"name":"발언자","emoji":"이모지","text":"대표 발언 인용"}]}`;

    let raw = '';
    try {
      raw = await completeChat({
        provider, apiKey: this.settings.keys[provider], model, system,
        messages: [{ role: 'user', content: user }],
        signal: this.controller?.signal, maxTokens: 1200
      });
    } catch (e) {
      throw new Error('사회자 요약 요청 실패: ' + e.message);
    }
    return parseSummary(raw);
  }
}

export function parseSummary(raw) {
  let s = String(raw || '').trim();
  s = s.replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  const start = s.indexOf('{');
  const end = s.lastIndexOf('}');
  if (start >= 0 && end > start) s = s.slice(start, end + 1);
  let j;
  try { j = JSON.parse(s); } catch {
    throw new Error('사회자 응답을 JSON으로 읽지 못했습니다.');
  }
  return {
    status: typeof j.status === 'string' ? j.status : '부분 합의',
    summary: typeof j.summary === 'string' ? j.summary : '',
    agreements: Array.isArray(j.agreements) ? j.agreements.slice(0, 6).map(String) : [],
    disagreements: Array.isArray(j.disagreements) ? j.disagreements.slice(0, 6).map(String) : [],
    recommendation: typeof j.recommendation === 'string' ? j.recommendation : '',
    actionItems: Array.isArray(j.actionItems)
      ? j.actionItems.slice(0, 8).map(a => ({
          task: String(a?.task || a || ''),
          priority: a?.priority === 'high' ? 'high' : 'normal',
          owner: a?.owner ?? null,
          deadline: a?.deadline ?? null
        })).filter(a => a.task)
      : [],
    risks: Array.isArray(j.risks) ? j.risks.slice(0, 5).map(String) : [],
    highlights: Array.isArray(j.highlights) ? j.highlights.slice(0, 4) : [],
    demo: false,
    ts: Date.now()
  };
}

export { buildMidSummary, detectTopic, stanceOf };
