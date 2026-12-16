/* AI 회사 — 소개 탭: 조직도, 사무실 장면, 회의 흐름
   참고: ChatDev의 역할별 가상 회사(CEO·CTO·프로그래머가 단계별 세미나),
         AI 오피스 시각화(책상의 아바타 + 생각 중·발언 중 상태 표시),
         Gather 같은 가상 오피스의 위에서 본 사무실 구도.
   직원 구성은 「직원·역할」 탭에 저장된 설정을 그대로 읽어 그립니다. */
(function () {
  'use strict';

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const DEFAULT = [
    { emoji: '👑', name: '나', title: 'CEO', provider: 'human', model: '' },
    { emoji: '📋', name: '지피티', title: '기획팀장', provider: 'manual', model: 'ChatGPT' },
    { emoji: '🛠️', name: '제미나이', title: '개발팀장', provider: 'manual', model: 'Gemini' },
    { emoji: '📣', name: '클로드', title: '마케팅팀장', provider: 'manual', model: 'Claude' }
  ];

  function staffList() {
    try {
      const c = JSON.parse(localStorage.getItem('aico_conf_v1'));
      if (c && Array.isArray(c.staff) && c.staff.length) return { staff: c.staff.slice(0, 4), company: (c.company && c.company.name) || 'AI 회사' };
    } catch (e) {}
    return { staff: DEFAULT, company: 'AI 회사' };
  }

  /* 어떤 AI인지: 색과 이름표 */
  function brainOf(s) {
    const p = s.provider, m = String(s.model || '');
    if (p === 'human') return { key: 'human', label: '사람 (나)', color: '#ff6b4a', hair: '#2b2118', shirt: '#2f3446', tone: '#f3c9a8' };
    const name = p === 'manual' ? m : p;
    if (/gpt|openai|지피티/i.test(name)) return { key: 'gpt', label: 'ChatGPT', color: '#19a37f', hair: '#3a2a1e', shirt: '#1f8a6c', tone: '#f6d2b8' };
    if (/gemini|제미나이/i.test(name)) return { key: 'gemini', label: 'Gemini', color: '#5b7cfa', hair: '#1d1d2b', shirt: '#4b5fd6', tone: '#efc9a6' };
    if (/claude|클로드|anthropic/i.test(name)) return { key: 'claude', label: 'Claude', color: '#d97757', hair: '#6b3b22', shirt: '#c4673f', tone: '#f8d6bd' };
    if (/피클|pickle/i.test(name)) return { key: 'pickle', label: '피클', color: '#7bb342', hair: '#2e3b1f', shirt: '#6a9c37', tone: '#f6d2b8' };
    if (/뮤즈|muse|meta/i.test(name)) return { key: 'muse', label: '뮤즈', color: '#a06cf0', hair: '#2a1d3b', shirt: '#8c5ad8', tone: '#f3cdb0' };
    return { key: 'etc', label: m || 'AI', color: '#8a93a6', hair: '#333', shirt: '#5c6475', tone: '#f3cdb0' };
  }

  /* 무슨 일을 하는지: 소품과 말버릇 */
  function jobOf(s, i) {
    const t = String(s.title || '') + ' ' + String(s.role || '');
    if (i === 0 || /CEO|대표|사장|위원장|편집장/.test(t)) return { key: 'ceo', prop: 'crown', label: '결정', says: ['그래서 결론은?', '0원으로 시작할 방법부터!', '좋아요, 그걸로 갑시다'], desc: '안건을 내고, 의견이 갈리면 결정해요. 마지막에 결론 카드를 정리해요.' };
    if (/기획|PM|전략|작가/.test(t)) return { key: 'plan', prop: 'clipboard', label: '기획', says: ['타깃부터 한 문장으로', '핵심 기능은 3개만', '경쟁 서비스와 다른 점은?'], desc: '아이디어를 고객·시장 관점의 기획안으로 바꿔요.' };
    if (/개발|CTO|엔지니어|기술|재무|분석/.test(t)) return { key: 'dev', prop: 'laptop', label: '실행', says: ['시제품은 1주면 돼요', '그 기능은 2차로 미루죠', '숫자로 계산해 볼게요'], desc: '되는지, 얼마나 걸리는지, 무엇으로 만들지 현실적으로 따져요.' };
    if (/마케팅|홍보|영업|SNS|세일즈/.test(t)) return { key: 'mkt', prop: 'megaphone', label: '홍보', says: ['무료 샘플 10곳부터!', '첫 고객 목표는 10명', '제목이 반은 먹고 들어가요'], desc: '어떻게 알리고 첫 고객을 데려올지 생각해요.' };
    if (/비평|리스크|검토|비관|팩트/.test(t)) return { key: 'risk', prop: 'magnifier', label: '검토', says: ['그 가정은 위험해요', '최악의 경우는요?', '근거가 더 필요해요'], desc: '허점과 위험을 찾아내고 고칠 점을 제안해요.' };
    return { key: 'etc', prop: 'note', label: '의견', says: ['제 생각엔요…', '한 가지 보태면', '좋은 지적이에요'], desc: '맡은 분야의 관점에서 의견을 내요.' };
  }

  /* 사람 모양 SVG (정면, 상반신). 표정·소품으로 성격을 드러낸다 */
  function person(s, i, size) {
    const b = brainOf(s), j = jobOf(s, i), id = 'p' + i + Math.random().toString(36).slice(2, 6);
    const hair = {
      human: `<path d="M34 40c0-16 11-24 26-24s26 8 26 24c-6-7-14-10-26-10s-20 3-26 10z" fill="${b.hair}"/>`,
      gpt: `<path d="M33 44c-1-18 11-28 27-28s28 10 27 28c-4-9-12-13-20-13-6 4-17 6-34 13z" fill="${b.hair}"/>`,
      gemini: `<path d="M32 46c-2-20 10-30 28-30 17 0 29 10 28 30-3-6-7-9-10-10l-4-8-4 7-6-8-5 8-6-7-4 8c-7 2-13 5-17 10z" fill="${b.hair}"/>`,
      claude: `<path d="M33 52c-4-24 9-36 27-36s31 12 27 36c-2-12-6-18-11-21-8 5-22 7-35 6-4 4-7 9-8 15z" fill="${b.hair}"/><path d="M33 50c-2 10-1 20 3 26M87 50c2 10 1 20-3 26" stroke="${b.hair}" stroke-width="7" stroke-linecap="round" fill="none"/>`,
      pickle: `<path d="M34 42c0-16 11-26 26-26s26 10 26 26c-8-6-16-8-26-8s-18 2-26 8z" fill="${b.hair}"/>`,
      muse: `<path d="M33 48c-3-20 9-32 27-32s30 12 27 32c-5-8-14-12-27-12s-22 4-27 12z" fill="${b.hair}"/><circle cx="60" cy="13" r="7" fill="${b.hair}"/>`,
      etc: `<path d="M34 42c0-16 11-26 26-26s26 10 26 26c-8-6-16-8-26-8s-18 2-26 8z" fill="${b.hair}"/>`
    }[b.key];
    const acc = {
      gpt: `<g fill="none" stroke="#1c1c1c" stroke-width="2.4"><circle cx="50" cy="50" r="7"/><circle cx="70" cy="50" r="7"/><path d="M57 50h6"/></g>`,
      gemini: `<path d="M30 50a30 30 0 0 1 60 0" fill="none" stroke="#2b2f3a" stroke-width="5"/><rect x="25" y="46" width="9" height="15" rx="4" fill="${b.color}"/><rect x="86" y="46" width="9" height="15" rx="4" fill="${b.color}"/>`,
      claude: `<path d="M44 82q16 10 32 0l2 7q-18 10-36 0z" fill="#f2e3c6"/>`,
      human: ''
    }[b.key] || '';
    const props = {
      crown: `<path d="M42 18l6 9 6-11 6 11 6-11 6 11 6-9-3 15H45z" fill="#ffd166" stroke="#c99a2e" stroke-width="1.5"/><path d="M60 86l-5 6 5 20 5-20z" fill="#ff6b4a"/>`,
      clipboard: `<g transform="translate(78 96) rotate(8)"><rect width="26" height="32" rx="3" fill="#c9a26a"/><rect x="3" y="5" width="20" height="24" rx="1" fill="#fff"/><rect x="8" y="1" width="10" height="6" rx="2" fill="#666"/><path d="M6 12h14M6 17h14M6 22h9" stroke="#999" stroke-width="2"/></g>`,
      laptop: `<g transform="translate(30 104)"><rect width="60" height="6" rx="2" fill="#9aa3b5"/><path d="M6 0l6-24h36l6 24z" fill="#c8cfdb"/><circle cx="30" cy="-12" r="3" fill="#fff"/></g>`,
      megaphone: `<g transform="translate(76 88) rotate(-18)"><path d="M0 8l22-10v28L0 16z" fill="#ffd166"/><rect x="-6" y="7" width="8" height="10" rx="2" fill="#f2a541"/><path d="M26 0q6 11 0 22M31 -4q9 15 0 30" stroke="#fff" stroke-width="2" fill="none" opacity=".8"/></g>`,
      magnifier: `<g transform="translate(80 92)"><circle cx="10" cy="10" r="9" fill="#cfe8ff" stroke="#444" stroke-width="3"/><path d="M16 17l10 11" stroke="#444" stroke-width="4" stroke-linecap="round"/></g>`,
      note: `<g transform="translate(80 96)"><rect width="22" height="28" rx="2" fill="#fff"/><path d="M4 8h14M4 14h14M4 20h9" stroke="#bbb" stroke-width="2"/></g>`
    }[j.prop];
    return `<svg class="person ${b.key} ${j.key}" viewBox="0 0 120 140" width="${size}" height="${size * 140 / 120}" role="img" aria-label="${esc(s.name)} ${esc(s.title)} (${esc(b.label)})">
      <ellipse cx="60" cy="134" rx="40" ry="5" fill="#000" opacity=".25"/>
      <path d="M22 136c0-30 16-46 38-46s38 16 38 46z" fill="${b.shirt}"/>
      <path d="M48 90l12 14 12-14" fill="#fff" opacity=".9"/>
      ${j.key === 'ceo' ? `<path d="M22 136c0-30 16-46 38-46-10 8-14 26-14 46zM98 136c0-30-16-46-38-46 10 8 14 26 14 46z" fill="#1e2230"/>` : ''}
      <rect x="53" y="74" width="14" height="16" rx="5" fill="${b.tone}"/>
      <circle cx="60" cy="50" r="27" fill="${b.tone}"/>
      ${hair}
      <g class="eyes"><ellipse cx="50" cy="51" rx="3" ry="3.6" fill="#1c1c1c"/><ellipse cx="70" cy="51" rx="3" ry="3.6" fill="#1c1c1c"/></g>
      <circle cx="44" cy="61" r="4" fill="#ff8a8a" opacity=".35"/><circle cx="76" cy="61" r="4" fill="#ff8a8a" opacity=".35"/>
      <path class="mouth" d="M53 64q7 6 14 0" stroke="#7a3b2e" stroke-width="2.6" fill="none" stroke-linecap="round"/>
      <ellipse class="mouth-open" cx="60" cy="65" rx="5" ry="4" fill="#7a3b2e"/>
      ${acc}${props}
      <circle cx="104" cy="16" r="9" fill="${b.color}" stroke="#fff" stroke-width="2"/>
    </svg>`;
  }

  /* 조직도 */
  function renderOrg(data) {
    const box = document.getElementById('introOrg'); if (!box) return;
    const [ceo, ...team] = data.staff;
    const card = (s, i) => {
      const b = brainOf(s), j = jobOf(s, i);
      return `<div class="org-card" style="--c:${b.color}">
        ${person(s, i, 96)}
        <div class="org-name">${esc(s.name)} <span>${esc(s.title)}</span></div>
        <div class="org-ai"><i style="background:${b.color}"></i>${esc(b.label)}${s.provider === 'manual' ? ' · 채팅창' : s.provider === 'human' ? ' · 직접 참여' : ' · API'}</div>
        <div class="org-job"><b>${esc(j.label)}</b> ${esc(j.desc)}</div>
        <div class="org-says">“${esc(j.says[0])}”</div>
      </div>`;
    };
    box.innerHTML = `<div class="org-top">${card(ceo, 0)}</div><div class="org-line" aria-hidden="true"></div><div class="org-team">${team.map((s, i) => card(s, i + 1)).join('')}</div>`;
  }

  /* 사무실 장면: 회의 테이블에 둘러앉아 차례로 말한다 */
  let timer = null;
  function renderOffice(data) {
    const box = document.getElementById('office'); if (!box) return;
    const seats = [[50, 22], [82, 50], [50, 77], [18, 50]];
    const list = data.staff.slice(0, 4);
    box.innerHTML = `<div class="room">
      <div class="room-wall"><div class="window"></div><div class="board">📌 오늘의 안건<br><b>첫 상품, 무엇으로 시작할까?</b></div><div class="clock">🕒</div></div>
      <div class="room-floor">
        <div class="mtable"><span class="paper">📄 회의록</span><span class="cup">☕</span></div>
        ${list.map((s, i) => `<div class="seat2" style="left:${seats[i][0]}%;top:${seats[i][1]}%;--glow:${brainOf(s).color}" data-i="${i}">
          <div class="bubble2"></div>
          ${person(s, i, 96)}
          <div class="tag2"><b>${esc(s.name)}</b> ${esc(s.title)}</div>
          <div class="state2">듣는 중</div>
        </div>`).join('')}
        <div class="plant">🪴</div>
      </div>
    </div>`;
    const els = [...box.querySelectorAll('.seat2')];
    let k = 0, round = 0;
    const step = () => {
      const i = k % els.length;
      if (i === 0) round++;
      els.forEach((e, n) => {
        const st = e.querySelector('.state2');
        e.classList.toggle('talking', n === i);
        e.classList.toggle('thinking', n === (i + 1) % els.length);
        st.textContent = n === i ? '💬 발언 중' : n === (i + 1) % els.length ? '💭 생각 중' : '👂 듣는 중';
      });
      const j = jobOf(list[i], i);
      const bub = els[i].querySelector('.bubble2');
      bub.textContent = j.says[(round - 1) % j.says.length];
      k++;
    };
    clearInterval(timer);
    step();
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) timer = setInterval(step, 2600);
  }

  /* ── 회의실 탭의 가상 사무실: 평소엔 각자 책상, 회의가 시작되면 회의실로 모인다 ── */
  const Live = { el: null, staff: [], inMeeting: false, states: {} };
  let foldTouched = false;
  const narrow = () => window.matchMedia('(max-width: 560px)').matches;
  function desksFor(n) {
    if (!narrow()) return n <= 4 ? [[17, 42], [43, 42], [17, 84], [43, 84]] : [[13, 42], [31, 42], [49, 42], [13, 84], [31, 84], [49, 84]];
    /* 폰: 낮은 바닥(232px)에 한 줄로 고르게 앉힌다. 두 줄로 두면 이름표·책상이 잘려 보인다 */
    const k = Math.max(1, n);
    return Array.from({ length: k }, (_, i) => [Math.round(((i + 0.5) / k) * 1000) / 10, 24]);
  }
  function seatsFor(n) {
    const [cx, cy, rx, ry] = narrow() ? [50, 73, 32, 15] : [79, 56, 13.5, 27], out = [];
    for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + i * 2 * Math.PI / n; out.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]); }
    return out;
  }
  const LABEL = { idle: '💻 업무 중', ready: '🪑 착석', thinking: '💭 생각 중', talking: '💬 발언 중', waiting: '⏳ 채팅창 답 기다림', mine: '✍️ 내 차례', work: '✏️ 일하는 중', done: '✅ 확인 기다림' };
  function liveRender() {
    const box = Live.el; if (!box) return;
    const list = Live.staff.slice(0, 6);
    /* 폰에서는 사무실 그림을 접어 두고, 상태 줄만 보여 준다(한 화면 밀도를 낮춘다). 한 번 펼치면 그대로 둔다 */
    if (!foldTouched) box.classList.toggle('folded', narrow());
    const folded = box.classList.contains('folded');
    box.innerHTML = `<div class="vo-head"><b>🏢 ${esc(Live.company || 'AI 회사')} 사무실</b><span class="vo-now" id="voNow">${Live.inMeeting ? '회의 중' : '모두 자리에서 일하는 중'}</span><button type="button" class="vo-fold" aria-expanded="${!folded}">${folded ? '펼치기' : '접기'}</button></div>
      <div class="vo-floor">
        <div class="vo-zone work"><span>업무 공간</span></div>
        <div class="vo-zone room"><span>회의실</span><div class="vo-table"><i>📄</i><i>☕</i></div></div>
        ${list.map((s, i) => `<div class="vo-desk" style="left:${desksFor(list.length)[i][0]}%;top:${desksFor(list.length)[i][1]}%;--c:${brainOf(s).color}"><div class="vo-monitor"></div><div class="vo-plate">${esc(s.name)}<span class="pt"> · ${esc(s.title)}</span></div></div>`).join('')}
        <div class="vo-deco plant1">🪴</div><div class="vo-deco plant2">🪴</div><div class="vo-deco water">🚰</div><div class="vo-deco shelf">📚</div>
        ${list.map((s, i) => `<div class="vo-p" data-id="${esc(s.id || i)}" style="--c:${brainOf(s).color}">
          <div class="vo-bubble"></div>${person(s, i, 56)}<div class="vo-tag"><b>${esc(s.name)}</b> ${esc(s.title)}</div><div class="vo-st"></div></div>`).join('')}
      </div>`;
    box.querySelector('.vo-fold').onclick = e => { foldTouched = true; const f = box.classList.toggle('folded'); e.target.textContent = f ? '펼치기' : '접기'; e.target.setAttribute('aria-expanded', String(!f)); };
    livePlace();
  }
  function livePlace() {
    const box = Live.el; if (!box) return;
    box.classList.toggle('in-meeting', Live.inMeeting);
    const ps = [...box.querySelectorAll('.vo-p')], seats = seatsFor(ps.length), desks = desksFor(ps.length), up = narrow() ? 13 : 15;
    ps.forEach((p, i) => {
      const [x, y] = Live.inMeeting ? seats[i] : [desks[i][0], desks[i][1] - up];
      p.style.left = x + '%'; p.style.top = y + '%';
      const st = Live.states[p.dataset.id] || { s: Live.inMeeting ? 'ready' : 'idle' };
      ['thinking', 'talking', 'waiting', 'mine', 'work', 'done'].forEach(c => p.classList.toggle(c, st.s === c));
      p.classList.toggle('at-desk', !Live.inMeeting);
      p.querySelector('.vo-st').textContent = LABEL[st.s] || '';
      p.querySelector('.vo-bubble').textContent = st.t || '';
    });
  }
  let lastNarrow = narrow();
  window.addEventListener('resize', () => { if (narrow() !== lastNarrow) { lastNarrow = narrow(); liveRender(); if (window.AIWork) window.AIWork.office(); } });
  window.AIOffice = {
    mount(el, staff, company) { Live.el = el; Live.staff = staff || staffList().staff; Live.company = company || staffList().company; Live.states = {}; liveRender(); },
    setStaff(staff, company) { Live.staff = staff; if (company) Live.company = company; Live.states = {}; liveRender(); },
    meeting(on) {
      if (Live.inMeeting === !!on) return;
      Live.inMeeting = !!on; Live.states = {};
      const now = Live.el && Live.el.querySelector('#voNow'); if (now) now.textContent = on ? '회의실로 모였어요' : '모두 자리에서 일하는 중';
      livePlace();
    },
    state(id, s, text) {
      if (!Live.el) return;
      if (s === 'talking' || s === 'thinking' || s === 'waiting' || s === 'mine') Object.keys(Live.states).forEach(k => { if (Live.states[k].s === s || (s === 'talking' && Live.states[k].s !== 'idle')) Live.states[k] = { s: Live.inMeeting ? 'ready' : 'idle' }; });
      const t = text ? String(text).replace(/[#*_>`]/g, '').replace(/\s+/g, ' ').trim() : '';
      Live.states[String(id)] = { s, t: t.length > 46 ? t.slice(0, 45) + '…' : t };
      const now = Live.el.querySelector('#voNow'), who = Live.staff.find(x => String(x.id) === String(id));
      if (now && who) now.textContent = `${who.name} ${LABEL[s] ? LABEL[s].slice(2) : ''}`;
      livePlace();
    }
  };

  function render() { const d = staffList(); renderOrg(d); renderOffice(d); }
  document.addEventListener('click', e => { if (e.target.closest('[data-tab="intro"], #btnIntro')) setTimeout(render, 0); });
  render();
  const vo = document.getElementById('vOffice');
  if (vo && !vo.children.length) window.AIOffice.mount(vo);
})();
