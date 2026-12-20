// 감정 리포트 계산 — 저장된 기록을 읽기만 하고, 계산 결과를 저장하지 않아요.
export const MOODS = [
  { icon: '⛈', label: '힘들어요', color: '#6f7fc4' },
  { icon: '☂', label: '가라앉아요', color: '#8f9bdd' },
  { icon: '☁', label: '그저 그래요', color: '#b6a3da' },
  { icon: '⛅', label: '편안해요', color: '#e2b7e2' },
  { icon: '☀', label: '기뻐요', color: '#f3cc97' }
];
export const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

export const dateKey = (date = new Date()) =>
  [date.getFullYear(), date.getMonth() + 1, date.getDate()].map(n => String(n).padStart(2, '0')).join('-');
export const parseDate = key => new Date(key + 'T12:00:00');
export const validDate = date => {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const parsed = parseDate(date);
  return !Number.isNaN(parsed.getTime()) && dateKey(parsed) === date;
};
export function addDays(date, days) {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  next.setDate(next.getDate() + days);
  return next;
}
export function addMonths(date, months) {
  const day = date.getDate();
  const first = new Date(date.getFullYear(), date.getMonth() + months, 1);
  const last = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  first.setDate(Math.min(day, last));
  return first;
}
export const monthLabel = (year, month) => year + '년 ' + (month + 1) + '월';

function moodOf(record) {
  return Number.isInteger(record?.value) && record.value >= 0 && record.value < MOODS.length ? record.value : null;
}

// 이번 달: 감정 분포, 요일별 흐름, 기록한 날, 봉인한 편지 수
export function monthStats(records, year, month) {
  const counts = MOODS.map(() => 0);
  const weekday = WEEKDAYS.map(() => ({ sum: 0, moods: 0, days: new Set() }));
  const written = new Set();
  let letters = 0, texts = 0;
  for (const record of records) {
    if (!record || typeof record !== 'object') continue;
    if (record.type === 'mood' && validDate(record.date)) {
      const day = parseDate(record.date);
      if (day.getFullYear() !== year || day.getMonth() !== month) continue;
      const value = moodOf(record);
      if (value === null) continue;
      counts[value]++;
      written.add(record.date);
      weekday[day.getDay()].sum += value;
      weekday[day.getDay()].moods++;
      weekday[day.getDay()].days.add(record.date);
    } else if ((record.type === 'text' || record.type === 'gratitude') && validDate(record.date)) {
      if (!String(record.value || '').trim()) continue;
      const day = parseDate(record.date);
      if (day.getFullYear() !== year || day.getMonth() !== month) continue;
      written.add(record.date);
      weekday[day.getDay()].days.add(record.date);
      if (record.type === 'text') texts++;
    } else if (record.type === 'memory' && Number.isFinite(record.created)) {
      const day = new Date(record.created);
      if (day.getFullYear() !== year || day.getMonth() !== month) continue;
      written.add(dateKey(day));
      weekday[day.getDay()].days.add(dateKey(day));
    } else if (record.type === 'capsule' && Number.isFinite(record.createdAt)) {
      const day = new Date(record.createdAt);
      if (day.getFullYear() === year && day.getMonth() === month) letters++;
    }
  }
  const total = counts.reduce((a, b) => a + b, 0);
  let top = -1;
  counts.forEach((n, i) => { if (n > 0 && (top < 0 || n > counts[top])) top = i; });
  return {
    counts, total, texts, letters,
    top: top < 0 ? null : top,
    recordDays: written.size,
    written,
    weekday: weekday.map((w, i) => ({
      index: i, label: WEEKDAYS[i], count: w.moods,
      avg: w.moods ? w.sum / w.moods : null,
      days: w.days.size
    }))
  };
}

// 오늘(또는 어제)까지 이어진 기록일
export function streakOf(records, today = dateKey()) {
  const days = new Set();
  for (const record of records) {
    if (!record || !validDate(record.date)) continue;
    if (record.type === 'mood' || record.type === 'text' || record.type === 'gratitude') days.add(record.date);
  }
  let day = parseDate(today);
  if (!days.has(dateKey(day))) day = addDays(day, -1);
  let count = 0;
  while (days.has(dateKey(day))) { count++; day = addDays(day, -1); }
  return count;
}

const STOP = new Set(('그리고 그런데 하지만 그래서 그러나 또한 정말 진짜 너무 아주 많이 조금 그냥 오늘 내일 어제 지금 여기 저기 우리 저는 제가 나는 내가 너는 당신 그거 이것 저것 그것 사람 시간 생각 기분 마음 하루 때문 이번 다음 요즘 최근 계속 다시 아직 벌써 서로 혼자 모두 다들 하나 둘 이런 그런 어떤 무슨 무엇 무엇인가 어떻게 언제 어디 누구 이것저것 수 것 등 위해 통해 대한 있는 없는 했던 하는 되는 같이 보다 처럼 만큼 정도 부분 이야기 얘기 순간 장면 일기 감사일기 하루를').split(' '));
const PARTICLES = ['으로', '에서', '에게', '한테', '부터', '까지', '보다', '처럼', '만큼', '이라', '라고', '은', '는', '이', '가', '을', '를', '의', '에', '도', '와', '과', '로', '만', '랑', '께', '요'];
const ENDINGS = ['습니다', '합니다', '입니다', '이에요', '예요', '해요', '어요', '아요', '했다', '한다', '된다', '됐다', '같다', '같아요', '싶다', '있었다', '없었다', '좋았다', '다면', '면서', '지만', '는데', '거든', '더라', '구나', '나요', '가요', '인가', '할까', '될까', '같은', '많은', '좋은', '없는', '있는', '하러', '해서', '하여', '되고', '되면', '한', '던'];

function clean(token) {
  let word = token.trim();
  if (word.length > 2) {
    for (const particle of PARTICLES) {
      if (word.length > particle.length + 1 && word.endsWith(particle)) { word = word.slice(0, -particle.length); break; }
    }
    if (word.length > 3 && word.endsWith('들')) word = word.slice(0, -1);
  }
  return word;
}
function usable(word) {
  if (word.length < 2 || word.length > 12) return false;
  if (STOP.has(word)) return false;
  if (/^[0-9]+$/.test(word)) return false;
  if (ENDINGS.some(ending => word.endsWith(ending))) return false;
  if (/(요|다|죠|네)$/.test(word) && word.length > 2) return false;
  return /[가-힣]/.test(word);
}

export function keywords(records, year, month, limit = 8) {
  const documents = [];
  for (const record of records) {
    if (!record) continue;
    let text = '';
    if ((record.type === 'text' || record.type === 'gratitude') && validDate(record.date)) {
      const day = parseDate(record.date);
      if (day.getFullYear() !== year || day.getMonth() !== month) continue;
      text = String(record.value || '');
    } else if (record.type === 'memory' && Number.isFinite(record.created)) {
      const day = new Date(record.created);
      if (day.getFullYear() !== year || day.getMonth() !== month) continue;
      text = String(record.value || '');
    } else if (record.type === 'capsule' && Number.isFinite(record.createdAt)) {
      const day = new Date(record.createdAt);
      if (day.getFullYear() !== year || day.getMonth() !== month) continue;
      if (unlockState(record) !== 'open') continue;
      text = String(record.value || '');
    }
    if (text.trim()) documents.push(text);
  }
  const counts = new Map();
  const segmenter = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter('ko', { granularity: 'word' }) : null;
  for (const text of documents) {
    const seen = new Map();
    const tokens = segmenter
      ? [...segmenter.segment(text)].filter(part => part.isWordLike).map(part => part.segment)
      : text.split(/[^가-힣A-Za-z0-9]+/);
    for (const token of tokens) {
      const word = clean(token);
      if (!usable(word)) continue;
      seen.set(word, Math.min(4, (seen.get(word) || 0) + 1));
    }
    for (const [word, n] of seen) counts.set(word, (counts.get(word) || 0) + n);
  }
  const words = [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ko')).slice(0, limit);
  if (!words.length) return [];
  const max = words[0][1];
  return words.map(([word, count]) => ({ word, count, weight: max ? count / max : 0 }));
}

export const EMOTIONS = ['행복', '기쁨', '기뻐', '설렘', '설레', '감사', '평온', '편안', '뿌듯', '따뜻', '웃음', '슬픔', '슬펐', '외로', '불안', '걱정', '화가', '짜증', '지침', '지쳤', '힘들', '피곤', '우울', '아쉬', '그리움', '후회', '두려', '무서', '안도', '차분'];

export function emotionWords(records, year, month) {
  const found = new Map();
  for (const record of records) {
    let value = '';
    if ((record.type === 'text' || record.type === 'gratitude') && validDate(record.date)) {
      const day = parseDate(record.date);
      if (day.getFullYear() !== year || day.getMonth() !== month) continue;
      value = String(record.value || '');
    } else if (record.type === 'memory' && Number.isFinite(record.created)) {
      const day = new Date(record.created);
      if (day.getFullYear() !== year || day.getMonth() !== month) continue;
      value = String(record.value || '');
    }
    if (!value) continue;
    for (const root of EMOTIONS) if (value.includes(root)) found.set(root, (found.get(root) || 0) + 1);
  }
  return [...found].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([word, count]) => ({ word, count }));
}

// 편지 봉인 상태: sealed(아직) / open(오늘 열림) / read(읽음 표시)
export function unlockState(record, today = dateKey()) {
  if (!record || !validDate(record.unlockAt)) return 'sealed';
  if (record.unlockAt > today) return 'sealed';
  return record.openedAt ? 'read' : 'open';
}
export function dday(unlockAt, today = dateKey()) {
  if (!validDate(unlockAt)) return 0;
  const diff = Math.round((parseDate(unlockAt) - parseDate(today)) / 86400000);
  return diff;
}

export function summaryOf(stats, year, month) {
  if (!stats.recordDays) return '이 달에는 아직 남긴 기록이 없어요. 오늘 한 줄이면 충분해요.';
  const pieces = [monthLabel(year, month) + '에는 ' + stats.recordDays + '일 마음을 남겼어요.'];
  if (stats.top !== null) {
    const mood = MOODS[stats.top];
    pieces.push('가장 자주 머문 마음은 ' + mood.icon + ' ' + mood.label + '.');
  }
  return pieces.join(' ');
}

// 활동 태그 ↔ 기분 비교 — 활동을 고른 날과 안 고른 날의 평균 기분
export const ACTIVITY_TAGS = [
  { key: '운동', icon: '🏃' }, { key: '산책', icon: '🚶' }, { key: '햇빛', icon: '☀️' },
  { key: '사람 만남', icon: '🤝' }, { key: '독서', icon: '📖' }, { key: '카페인', icon: '☕' },
  { key: '술', icon: '🍺' }, { key: '야근', icon: '🌙' }, { key: '늦잠', icon: '😴' }, { key: '집콕', icon: '🏠' }
];
export function tagStats(records) {
  const moods = new Map();
  const tagsByDay = new Map();
  const valid = new Set(ACTIVITY_TAGS.map(t => t.key));
  for (const r of records || []) {
    if (!r || typeof r !== 'object' || !validDate(r.date)) continue;
    if (r.type === 'mood' && Number.isInteger(r.value) && r.value >= 0 && r.value < MOODS.length) moods.set(r.date, r.value);
    else if (r.type === 'tag' && Array.isArray(r.value)) tagsByDay.set(r.date, r.value.filter(t => valid.has(t)));
  }
  const rows = [];
  for (const t of ACTIVITY_TAGS) {
    let withSum = 0, withN = 0, withoutSum = 0, withoutN = 0;
    for (const [date, value] of moods) {
      if ((tagsByDay.get(date) || []).includes(t.key)) { withSum += value; withN++; }
      else { withoutSum += value; withoutN++; }
    }
    if (!withN) continue;
    const withAvg = withSum / withN;
    const withoutAvg = withoutN ? withoutSum / withoutN : null;
    rows.push({ ...t, withN, withoutN, withAvg, withoutAvg, diff: withoutAvg === null ? null : withAvg - withoutAvg });
  }
  rows.sort((a, b) => (b.diff ?? 0) - (a.diff ?? 0) || b.withN - a.withN);
  return { rows, moodDays: moods.size, taggedDays: tagsByDay.size };
}
