/* 보이스노트 — 한국어 규칙 기반 추출형 요약 엔진 (서버·LLM 없이 브라우저에서 동작)
 * 입력: 회의/메모 텍스트 → 출력: 한 줄 핵심, 주요 포인트, 할 일, 결정사항, 일정·숫자·키워드, 문장 목록
 * 원문을 새로 쓰지 않고 '원문에서 중요한 문장을 골라내는' 방식이라 회의에 없던 내용이 생기지 않습니다.
 */
(function (global) {
  'use strict';

  /* ── 1. 불용어 (점수 계산에서만 제외, 원문은 그대로 보존) ───────────── */
  const STOP_WORDS = new Set(`
    음 어 아 저기 그니까 그니깐 뭐랄까 일단 약간 아무튼 사실 그냥 좀 잘 이거 저거 그거 이것 그것 저것 여기 거기
    저희 우리 제가 내가 너가 니가 당신 그분 이분 그 사람 분 것 거 수 등 및 또 다시 역시 아마 혹시 만약 그리고
    그래서 그런데 그러면 하지만 그러나 그리고도 또한 즉 예를 들어 뭐 무엇 어디 언제 누가 어떻게 왜 좀 더 가장 매우
    정말 진짜 되게 너무 많이 조금 잠깐 이제 그럼 네 예 아니요 아니 웅 응 넵 넹 오케이 오키 자 그저 물론
    합니다 했습니다 됩니다 있습니다 입니다 하겠습니다 이고 하고 해서 하면 하니 하여 합니다만 습니다 세요
    있는 없는 같다 같아요 같습니다 위해서 통해 대해 관련 대한 이런 그런 어떤 무슨 각 여러 모든 다른 같은
    하나 둘 첫 두 세 번 때 것들 거기서 그러니까 뭐냐 하면 그렇죠 그렇고 그래가지고 이렇게 저렇게 요렇게
    다음 이번 지난 오늘 내일 모레 어제 지금 먼저 나중 서로 계속 점 더욱 아직 벌써 다시 한번 정도 부분 경우
    생각 내용 이야기 말씀 때것 거시기 뭔가 어느 이제는 한다 했다 된다 됐다 있다 없다 하는 하게 하지 하며
  `.trim().split(/\s+/));

  /* 부정·예외 표현은 절대 제거하지 않습니다 (요약이 반대 의미가 되는 것을 막기 위해) */
  const KEEP_NEGATION = /안|못|않|금지|취소|보류|미확정|제외|불가|미완료|없|아니/;

  /* ── 2. 신호어 사전 (유형별 가중치) ──────────────────────────────── */
  const SIGNALS = [
    { weight: 12, type: 'decision', re: /확정|결정|승인|합의|채택|최종|정리하면|결론|하기로\s*(?:했|하|함|결정)/ },
    { weight: 10, type: 'conclusion', re: /정리하면|최종적으로|결론은|요약하면|핵심은/ },
    { weight: 8,  type: 'todo', re: /조치|확인|준비|제출|작성|전달|공유|요청|점검|검토|연락|보고|테스트|설치|교체|예약|구매|수정|보완|정리|마무리/ },
    { weight: 8,  type: 'issue', re: /오류|장애|불량|지연|누락|실패|문제|이슈|리스크|위험|차질|부족|미흡/ },
    { weight: 8,  type: 'hold', re: /미확정|보류|취소|재검토|연기|철회|중단/ },
    { weight: 7,  type: 'schedule', re: /마감|기한|예정|납기|일정|까지|데드라인|스케줄/ },
    { weight: 6,  type: 'importance', re: /핵심|중요|필수|반드시|우선|꼭|최우선|긴급/ },
    { weight: 5,  type: 'cost', re: /예산|견적|비용|금액|단가|원가|지출|절감|수익/ },
    { weight: 5,  type: 'change', re: /수정|변경|추가|삭제|교체|업데이트|개선|보완|조정/ },
    { weight: 5,  type: 'result', re: /완료|해결|개선|달성|검증|성공|마무리|종료/ },
  ];

  /* ── 3. 할 일 추출 패턴 ──────────────────────────────────────────── */
  const ACTION_VERBS = /확인|준비|검토|제출|작성|공유|전달|수정|점검|예약|구매|요청|연락|보고|테스트|조치|설치|교체|정리|보완|마무리|회신|발송|업로드|등록|측정|신청|납부|결제|세팅|셋팅|배포|작업|처리|진행|마련|정돈/;
  const ACTION_ENDINGS = /(?:하기로\s*(?:했|하|함|결정)|해야\s*(?:한다|합니다|해요|돼요|됨|지|할)|할\s*것|할\s*예정|해\s*주세요|해주시|해\s*드릴|부탁드립|바랍니다|하기$|하기로|하도록|할래|할게요|해야지|할\s*수\s*있도록)/;
  const DEADLINE = /(?:(?:오늘|내일|모레|글피)\s*(?:까지|전까지|안으로|내로)|(?:이번|다음)\s*주(?:\s*[월화수목금토일]요일)?\s*(?:까지|전까지|안으로|내로)|(?:이번|다음)\s*달(?:\s*말)?\s*(?:까지|전까지|안으로|내로)|월말\s*까지|주말\s*까지|(?:(?:\d{1,2})\s*월\s*)?\d{1,2}\s*일\s*(?:까지|전까지|안으로|내로)|\d{1,2}\/\d{1,2}\s*(?:까지|전까지)|\d{4}[-\/.]\d{1,2}[-\/.]\d{1,2}\s*(?:까지|전까지))/;
  const COMPLETED = /완료했|완료됐|완료되었|이미\s*(?:제출|처리|확인|끝)|처리했|끝났|마쳤|다\s*했|해놨어|해놨/;
  const NEGATIVE_TODO = /하지\s*않기로|하지\s*마|할\s*필요\s*없|안\s*하기로|보류하기로|취소하기로/;
  const OWNER = /([가-힣]{2,4})\s*(?:님|씨|대리|과장|차장|부장|팀장|사원|주임|실장|소장|원장|매니저|담당자|선생님)\s*(?:이|가|께서|는|은)?/;
  const OWNER_SELF = /(?:제가|내가|저희가|우리가)\s/;

  /* ── 4. 일정·숫자 정규식 ────────────────────────────────────────── */
  const ENTITY_PATTERNS = {
    date: /(?:\d{4}년\s*)?\d{1,2}월\s*\d{1,2}일|\d{4}[-./]\d{1,2}[-./]\d{1,2}/g,
    relativeDate: /오늘|내일|모레|글피|이번\s*주(?:\s*[월화수목금토일]요일)?|다음\s*주(?:\s*[월화수목금토일]요일)?|이번\s*달|다음\s*달|월말|주말|다음\s*[월화수목금토일]요일/g,
    time: /(?:오전|오후)\s*\d{1,2}\s*시(?:\s*\d{1,2}\s*분)?|\d{1,2}\s*시(?:\s*\d{1,2}\s*분)?|\b(?:[01]?\d|2[0-3]):[0-5]\d\b/g,
    money: /(?:\d[\d,.]*\s*(?:억|천만|백만|십만|만|천|백|십)?\s*)+원/g,
    quantity: /\d[\d,]*(?:\.\d+)?\s*(?:개|대|명|건|세트|박스|장|회|권|채|곳|종|편|잔|병|포|매)/g,
    percent: /[+-]?\d+(?:\.\d+)?\s*(?:%|퍼센트|프로)/g,
    technical: /\d+(?:\.\d+)?\s*(?:kWh|kVA|kW|mA|MPa|mm|cm|Hz|kHz|MHz|V|A|W|kg|bar|℃|도|톤|t|rpm|RPM|bit|MB|GB|TB)/g,
  };

  /* ── 5. 전처리: 문장부호가 든 숫자 보호 ─────────────────────────── */
  const PROTECT_RE = [
    /\b[\w.+-]+@[\w-]+\.[\w.-]+\b/g,               // 이메일
    /\b(?:https?:\/\/|www\.)[^\s]+/g,              // 링크
    /\b\d{1,2}:\d{2}(?::\d{2})?\b/g,               // 시각
    /\b\d{1,3}(?:,\d{3})+(?:\.\d+)?\b/g,           // 1,200,000
    /\b\d+\.\d+\b/g,                                // 소수
    /\b[A-Za-z]{1,4}\d+(?:\.\d+)?\b/g,             // V6.4, PLC3
  ];

  function protect(text) {
    const saved = [];
    let out = text;
    PROTECT_RE.forEach((re) => {
      out = out.replace(re, (m) => {
        saved.push(m);
        return '\u0001' + (saved.length - 1) + '\u0002';
      });
    });
    return { text: out, saved };
  }
  function restore(text, saved) {
    return text.replace(/\u0001(\d+)\u0002/g, (_, i) => saved[+i]);
  }

  /* ── 6. 문장 분리 ───────────────────────────────────────────────── */
  const ENDING_RE = /(?:습니다|합니다|됩니다|입니다|했습니다|됐습니다|되었습니다|하겠습니다|들어갑니다|봅니다|같습니다|보입니다|드립니다|십니다|십니까|했어요|해요|했죠|했네요|이에요|예요|이다|한다|된다|했다|됐다|있다|없다|하죠|하네요|입니다만|하기로\s*(?:했다|했습니다|했음|함))(?=\s|$)/g;

  function splitSentences(raw) {
    const text = String(raw || '').replace(/\r\n?/g, '\n').trim();
    if (!text) return [];
    const { text: safe, saved } = protect(text);
    const out = [];

    safe.split(/\n+/).forEach((line) => {
      const trimmed = line.trim();
      if (!trimmed) return;
      // 문장부호 뒤 공백에서 1차 분리
      const parts = trimmed.split(/(?<=[.!?。！？])\s+/);
      parts.forEach((part) => {
        out.push(...splitByEnding(part));
      });
    });

    return out
      .map((s) => restore(s, saved).trim())
      .map((s) => s.replace(/^[-•·*]\s*/, '').trim())
      .filter((s) => s.replace(/[\s.,!?~…]/g, '').length >= 4)
      .filter((s) => !/^(?:네|예|아니요|아니|음+|어+|그래요|맞아요|알겠습니다|감사합니다|수고하셨습니다|안녕하세요|안녕하십니까|반갑습니다)[.!?]?$/.test(s));
  }

  function splitByEnding(part) {
    const res = [];
    let last = 0;
    let buf = '';
    ENDING_RE.lastIndex = 0;
    let m;
    while ((m = ENDING_RE.exec(part)) !== null) {
      const cut = m.index + m[0].length;
      buf = part.slice(last, cut);
      last = cut;
      // 너무 짧은 조각은 다음 문장과 합칩니다
      if (buf.replace(/\s/g, '').length >= 6) {
        res.push(buf);
        buf = '';
      }
    }
    if (last < part.length) buf += part.slice(last);
    if (buf.trim()) {
      if (res.length && buf.trim().length < 8) res[res.length - 1] += ' ' + buf.trim();
      else res.push(buf);
    }
    return res;
  }

  /* ── 7. 토큰화 ─────────────────────────────────────────────────── */
  let segmenter = null;
  try {
    if (typeof Intl !== 'undefined' && Intl.Segmenter) segmenter = new Intl.Segmenter('ko', { granularity: 'word' });
  } catch (_) { /* 미지원 환경은 공백 분리로 대체 */ }

  const PARTICLES = ['에서는', '에서도', '으로는', '에게는', '이라고', '이라고는', '에서', '으로', '에게', '한테', '부터', '까지', '처럼', '보다', '라고', '라는', '이라', '으로서', '에는', '에도', '에서의', '와는', '과는', '은', '는', '이', '가', '을', '를', '의', '에', '도', '만', '로', '와', '과'];
  const VERBISH = /(?:해서|하여|하고|하면|되어|되는|하기|하며|해서는|드리|겠습니다|합니다|했습니다|됩니다|이다|했다|된다|하죠|해요|했어요|에는)$/;

  function stripParticle(w) {
    for (const p of PARTICLES) {
      if (w.length - p.length >= 2 && w.endsWith(p)) return w.slice(0, w.length - p.length);
    }
    return w;
  }

  function tokenize(text) {
    const words = [];
    if (segmenter) {
      for (const seg of segmenter.segment(text)) {
        if (seg.isWordLike) words.push(seg.segment);
      }
    } else {
      words.push(...text.split(/[^0-9A-Za-z가-힣]+/));
    }
    return words
      .map((w) => w.replace(/[.,!?"'()\[\]{}·…]/g, ''))
      .filter((w) => w.length >= 2)
      .filter((w) => !/^\d+$/.test(w))
      .map(stripParticle)
      .filter((w) => w.length >= 2)
      .filter((w) => !VERBISH.test(w))
      .filter((w) => !STOP_WORDS.has(w) || KEEP_NEGATION.test(w));
  }

  /* ── 8. 점수화 ─────────────────────────────────────────────────── */
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  function lengthScore(len) {
    if (len >= 28 && len <= 110) return 1;
    if (len < 28) return clamp(len / 28, 0.15, 1);
    return clamp(1 - (len - 110) / 160, 0.25, 1);
  }

  function signalScore(text) {
    let total = 0;
    const hits = [];
    SIGNALS.forEach((s) => {
      if (s.re.test(text)) {
        total += s.weight;
        hits.push(s.type);
      }
    });
    return { score: Math.min(1, total / 12), hits };
  }

  function specificity(text) {
    let n = 0;
    ['date', 'relativeDate', 'time', 'money', 'quantity', 'percent', 'technical'].forEach((k) => {
      const m = text.match(ENTITY_PATTERNS[k]);
      if (m) n += Math.min(2, m.length);
    });
    if (OWNER.test(text)) n += 1;
    return Math.min(1, n / 3);
  }

  function findEntities(text, baseDate) {
    const found = { date: new Set(), time: new Set(), money: new Set(), quantity: new Set(), percent: new Set(), technical: new Set() };
    ['date', 'relativeDate', 'time', 'money', 'quantity', 'percent', 'technical'].forEach((k) => {
      const m = text.match(ENTITY_PATTERNS[k]);
      if (!m) return;
      m.slice(0, 6).forEach((raw) => {
        let v = raw.replace(/\s+/g, ' ').trim();
        if (k === 'relativeDate' && baseDate) {
          const abs = resolveRelativeDate(v, baseDate);
          if (abs) v = abs + ' (' + v + ')';
        }
        const bucket = k === 'relativeDate' ? 'date' : k;
        found[bucket].add(v);
      });
    });
    return found;
  }

  function resolveRelativeDate(text, base) {
    const d = new Date(base.getTime());
    const names = ['일', '월', '화', '수', '목', '금', '토'];
    const add = (n) => { const x = new Date(d.getTime()); x.setDate(x.getDate() + (n || 0)); return fmtDate(x); };
    if (/^오늘/.test(text)) return add(0);
    if (/^내일/.test(text)) return add(1);
    if (/^모레/.test(text)) return add(2);
    if (/^글피/.test(text)) return add(3);
    if (/^이번\s*달/.test(text)) {
      const x = new Date(d.getFullYear(), d.getMonth() + 1, 0);
      return fmtDate(x);
    }
    if (/^다음\s*달/.test(text)) {
      const x = new Date(d.getFullYear(), d.getMonth() + 2, 0);
      return fmtDate(x);
    }
    if (/^(?:이번\s*)?월말/.test(text)) {
      const x = new Date(d.getFullYear(), d.getMonth() + 1, 0);
      return fmtDate(x);
    }
    if (/^(?:이번\s*)?주말/.test(text)) {
      const diff = (6 - d.getDay() + 7) % 7;
      return add(diff);
    }
    const w = text.match(/이번\s*주(?:\s*([월화수목금토일])요일)?/);
    if (w) {
      if (!w[1]) return add(0);
      const target = names.indexOf(w[1]);
      const diff = (target - d.getDay() + 7) % 7;
      return add(diff === 0 && /지났/.test(text) ? 7 : diff);
    }
    const n = text.match(/다음\s*주(?:\s*([월화수목금토일])요일)?/);
    if (n) {
      if (!n[1]) return add(7);
      const target = names.indexOf(n[1]);
      const diff = (target - d.getDay() + 7) % 7 + 7;
      return add(diff);
    }
    return null;
  }
  function fmtDate(d) {
    const p = (n) => String(n).padStart(2, '0');
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }

  function jaccard(a, b) {
    if (!a.size || !b.size) return 0;
    let inter = 0;
    a.forEach((x) => { if (b.has(x)) inter++; });
    return inter / (a.size + b.size - inter);
  }

  /* ── 9. 할 일 후보 판정 ─────────────────────────────────────────── */
  function todoScore(sentence) {
    let score = 0;
    const notes = [];
    if (/^(?:안녕하|안녕하십|반갑|감사|고맙|수고하|오늘\s*회의|회의\s*시작|회의를\s*시작)/.test(sentence)) return { score: -99, notes: ['인사·인트로'] };
    if (/(?:회의|미팅|통화|자리)\s*(?:를\s*)?(?:시작|하겠|합니다|할게요)/.test(sentence) && !DEADLINE.test(sentence)) return { score: -99, notes: ['회의 시작'] };
    if (ACTION_VERBS.test(sentence)) { score += 3; notes.push('행동'); }
    if (ACTION_ENDINGS.test(sentence)) { score += 4; notes.push('의무·요청'); }
    if (DEADLINE.test(sentence)) { score += 3; notes.push('기한'); }
    const owner = sentence.match(OWNER);
    if (owner) { score += 2; notes.push('담당자'); }
    else if (OWNER_SELF.test(sentence)) { score += 2; notes.push('담당자'); }
    if (/(?:서류|보고서|견적서|자료|일정|프로그램|설비|부품|계정|링크|파일|사진|결과|내용|목록|장비|배포|점검표|체크리스트|주소|연락처|데이터|시안|글|영상|문서|회의록)/.test(sentence)) {
      score += 2; notes.push('대상');
    }
    if (COMPLETED.test(sentence)) { score -= 8; notes.push('완료됨'); }
    if (/(?:예상(?:하고|됩|되|입니다)|정도로\s*(?:보|예상|잡))/.test(sentence)) { score -= 3; notes.push('추정치'); }
    if (NEGATIVE_TODO.test(sentence)) { score -= 4; notes.push('부정·보류'); }
    // 행동·의무 표현이 전혀 없으면 할 일로 보지 않습니다
    if (!(notes.indexOf('행동') >= 0 || notes.indexOf('의무·요청') >= 0)) score = Math.min(score, 2);
    return { score, notes };
  }

  function parseDue(sentence, baseDate) {
    const m = sentence.match(DEADLINE);
    if (!m) return '';
    let raw = m[0].replace(/\s*까지$/, '').replace(/\s*전까지$/, '').replace(/\s*(?:안으로|내로)$/, '').trim();
    const abs = resolveRelativeDate(raw, baseDate);
    if (abs) return abs + ' (' + raw + '까지)';
    return raw + '까지';
  }

  function parseOwner(sentence) {
    const m = sentence.match(OWNER);
    if (m) return m[0].replace(/\s*(?:이|가|께서|는|은)$/, '').trim();
    if (OWNER_SELF.test(sentence)) return '나';
    return '';
  }

  /* ── 10. 결정사항 ──────────────────────────────────────────────── */
  const DECISION_PATTERNS = [
    /(?:으로|로)\s*(?:정했|결정했|확정했|합의했|하자)/,
    /하기로\s*(?:했|하였|결정했|합의했|함)/,
    /(?:최종|최종적으로)\s*.*(?:확정|결정|승인)/,
    /(?:채택|승인|보류|취소|연기)(?:하기로|했|되었|됐)/,
    /(?:정리하면|결론은|결론적으로)/,
  ];
  const UNCERTAIN = /검토\s*중|미확정|아직|가능성|할까요|하면\s*어떨|예정|잠정|논의/;

  function decisionKind(text) {
    if (/보류|취소|연기|철회/.test(text)) return '보류';
    if (UNCERTAIN.test(text)) return '검토 중';
    return '확정';
  }

  /* ── 11. 메인 분석 ─────────────────────────────────────────────── */
  function analyze(rawText, opts) {
    opts = opts || {};
    const baseDate = opts.baseDate ? new Date(opts.baseDate) : new Date();
    const sentences = splitSentences(rawText);
    const n = sentences.length;
    if (!n) {
      return { headline: '', points: [], todos: [], decisions: [], facts: { date: [], time: [], money: [], quantity: [], percent: [], technical: [], keywords: [] }, sentences: [], stats: { sentences: 0, chars: 0 } };
    }

    // 전체 단어 빈도
    const freq = new Map();
    const sentTokens = sentences.map((s) => {
      const toks = tokenize(s);
      const uniq = new Set(toks);
      uniq.forEach((t) => freq.set(t, (freq.get(t) || 0) + 1));
      return { toks, uniq };
    });
    const maxFreq = Math.max(1, ...freq.values());
    const logMax = Math.log(1 + maxFreq);

    const scored = sentences.map((text, i) => {
      const { uniq } = sentTokens[i];
      let fSum = 0;
      uniq.forEach((t) => { fSum += Math.log(1 + (freq.get(t) || 1)) / logMax; });
      const F = uniq.size ? clamp((fSum / uniq.size) * 1.35, 0, 1) : 0;
      const K = signalScore(text);
      const C = specificity(text);
      const L = lengthScore(text.length);
      const P = i < n * 0.15 || i >= n * 0.85 ? 1 : 0.35;
      let penalty = 0;
      if (/^(?:안녕|반갑|감사|수고하|고맙)/.test(text)) penalty += 25;
      if (text.replace(/\s/g, '').length < 10) penalty += 10;
      const score = clamp(30 * F + 28 * K.score + 20 * C + 12 * L + 10 * P - penalty, 0, 100);
      return { i, text, score: Math.round(score), signals: K.hits, tokens: sentTokens[i].uniq };
    });

    // 중복 문장 제거 (Jaccard)
    const kept = [];
    scored.slice().sort((a, b) => b.score - a.score).forEach((s) => {
      if (kept.some((k) => jaccard(k.tokens, s.tokens) >= 0.7)) return;
      kept.push(s);
    });
    const pointCount = clamp(Math.round(n * 0.45), 1, 7);
    const points = kept.slice(0, pointCount).sort((a, b) => a.i - b.i)
      .map((s) => ({ id: 'p' + s.i, i: s.i, text: s.text, score: s.score }));

    // 할 일
    const todos = [];
    scored.forEach((s) => {
      const t = todoScore(s.text);
      if (t.score >= 5 && !COMPLETED_PERFECT.test(s.text)) {
        todos.push({
          id: 't' + s.i,
          i: s.i,
          text: tidy(s.text),
          due: parseDue(s.text, baseDate),
          owner: parseOwner(s.text),
          confidence: t.score >= 7 ? 'high' : 'mid',
        });
      }
    });

    // 결정사항
    const decisions = [];
    scored.forEach((s) => {
      if (DECISION_PATTERNS.some((re) => re.test(s.text))) {
        decisions.push({ id: 'd' + s.i, i: s.i, text: tidy(s.text), kind: decisionKind(s.text), score: s.score });
      }
    });
    const decisionList = dedupeByText(decisions).sort((a, b) => b.score - a.score).slice(0, 5);

    // 일정·숫자·키워드
    const facts = { date: [], time: [], money: [], quantity: [], percent: [], technical: [], keywords: [] };
    const sets = {};
    Object.keys(facts).forEach((k) => { if (k !== 'keywords') sets[k] = new Set(); });
    sentences.forEach((s) => {
      const e = findEntities(s, baseDate);
      Object.keys(sets).forEach((k) => e[k].forEach((v) => sets[k].add(v)));
    });
    Object.keys(sets).forEach((k) => { facts[k] = [...sets[k]].slice(0, 8); });
    facts.keywords = [...freq.entries()]
      .filter(([w, c]) => c >= 2 && w.length >= 2 && !KEEP_NEGATION.test(w))
      .filter(([w]) => !/^\d/.test(w))
      .filter(([w]) => !/^(?:만원|천원|백만원|십만원|억원|원|개|명|건|시|분|초|일|월|년|주|번|회|대|곳|종|퍼센트|프로|정도|이상|이하|미만)$/.test(w))
      .filter(([w]) => !VERBISH.test(w))
      .filter(([w]) => !STOP_WORDS.has(w))
      .sort((a, b) => b[1] - a[1] || b[0].length - a[0].length)
      .slice(0, 8)
      .map(([w]) => w);

    // 한 줄 핵심 요약: 확정 결정 → 최고점 문장
    const topDecision = decisionList.find((d) => d.kind === '확정');
    const topSentence = kept[0] || scored[0];
    const headline = makeHeadline(topDecision ? topDecision.text : (topSentence ? topSentence.text : sentences[0]));

    const chars = sentences.join(' ').replace(/\s/g, '').length;
    return {
      headline,
      points,
      todos: dedupeByText(todos).slice(0, 8),
      decisions: decisionList,
      facts,
      sentences: scored.map((s) => ({ id: 's' + s.i, i: s.i, text: s.text, score: s.score })),
      stats: { sentences: n, chars, keywords: facts.keywords.length },
    };
  }

  const COMPLETED_PERFECT = /(?:이미|모두|전부|다)\s*(?:완료|끝)|완료했습니다|완료되었습니다/;

  function dedupeByText(list) {
    const seen = new Set();
    return list.filter((x) => {
      const key = x.text.replace(/\s/g, '').slice(0, 24);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  function tidy(text) {
    return text
      .replace(/^(?:그래서|그런데|그리고|자|네|예|음+|어+|일단|약간|저기)\s*,?\s*/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function makeHeadline(text) {
    let s = tidy(text).replace(/[.。]$/, '');
    if (s.length <= 62) return s;
    const cut = s.slice(0, 62);
    const at = cut.lastIndexOf(' ');
    return (at > 30 ? cut.slice(0, at) : cut).replace(/[,·]$/, '') + '…';
  }

  /* ── 12. 내보내기 도우미 ───────────────────────────────────────── */
  function selectedToMarkdown(note) {
    const lines = ['# ' + note.title, ''];
    const d = new Date(note.createdAt);
    const meta = [d.toLocaleString('ko-KR'), note.durationMs ? fmtDuration(note.durationMs) : ''].filter(Boolean).join(' · ');
    if (meta) lines.push('*' + meta + '*', '');
    if (note.tags && note.tags.length) lines.push(note.tags.map((t) => '`#' + t + '`').join(' '), '');
    if (note.sel && note.sel.headline) lines.push('> ' + note.summary.headline, '');
    const sec = (title, arr, checkable) => {
      if (!arr || !arr.length) return;
      lines.push('## ' + title, '');
      arr.forEach((x) => lines.push('- ' + (checkable ? (x.done ? '[x] ' : '[ ] ') : '') + x.text + (checkable ? meta2(x) : '')));
      lines.push('');
    };
    const meta2 = (x) => [x.due ? '  · 기한 ' + x.due : '', x.owner ? '  · 담당 ' + x.owner : ''].join('');
    sec('결정사항', note.decisions);
    sec('주요 포인트', note.points);
    sec('할 일', note.todos, true);
    sec('원문에서 고른 문장', note.pickedSentences);
    if (note.extra && note.extra.length) {
      lines.push('## 직접 추가', '');
      note.extra.forEach((x) => lines.push('- ' + x.text));
      lines.push('');
    }
    const f = note.summary.facts || {};
    const factLines = [];
    if (f.date && f.date.length) factLines.push('- 일정: ' + f.date.join(', '));
    if (f.time && f.time.length) factLines.push('- 시각: ' + f.time.join(', '));
    if (f.money && f.money.length) factLines.push('- 금액: ' + f.money.join(', '));
    if (f.quantity && f.quantity.length) factLines.push('- 수량: ' + f.quantity.join(', '));
    if (f.percent && f.percent.length) factLines.push('- 비율: ' + f.percent.join(', '));
    if (f.technical && f.technical.length) factLines.push('- 수치: ' + f.technical.join(', '));
    if (factLines.length) lines.push('## 일정·숫자', '', ...factLines, '');
    if (note.includeTranscript && note.transcript) {
      lines.push('## 전체 녹취', '', note.transcript.trim(), '');
    }
    return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
  }

  function fmtDuration(ms) {
    const total = Math.floor((ms || 0) / 1000);
    const m = Math.floor(total / 60);
    const s = total % 60;
    return m + '분 ' + String(s).padStart(2, '0') + '초';
  }

  const api = { analyze, splitSentences, selectedToMarkdown, fmtDuration, STOP_WORDS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.VNSum = api;
})(typeof window !== 'undefined' ? window : globalThis);
