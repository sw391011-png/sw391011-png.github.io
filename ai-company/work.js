/* AI 회사 — 사무실: 일 맡기기 · 진행률 · 대표실(확인) · 결과물 보관함 · 사내 채팅
   app.js가 열어 준 통로(window.AICO)만 쓴다. 데이터는 이 브라우저에 저장되고, 기기 동기화에 함께 실린다.
   진행률은 실제로 끝난 단계 수로만 계산한다(꾸며낸 숫자 없음). */
(function () {
  'use strict';
  const A = window.AICO; if (!A) return;
  const { $, el, esc, md, uid, alertBox, fmtTime } = A;
  const KEY = { works: 'aico_works_v1', room: 'aico_room_v1', ui: 'aico_office_ui' };
  const ROOM_MAX = 200, STALE = 10 * 60000, MAX_OUT = 8000;

  let works = A.load(KEY.works, []); if (!Array.isArray(works)) works = [];
  let room = A.load(KEY.room, []); if (!Array.isArray(room)) room = [];
  const ui = Object.assign({ view: 'now', mode: 'careful', to: 'all' }, A.load(KEY.ui, {}));
  let pick = null, todoId = null, viewing = null, roomCtl = null;
  const live = new Map();   // 이 탭에서 실제로 돌고 있는 일: workId → AbortController

  /* 새로고침으로 끊긴 일을 알아보려고 탭마다 이름표를 둔다 */
  let tab = ''; try { tab = sessionStorage.getItem('aico_tab') || ''; if (!tab) { tab = uid(); sessionStorage.setItem('aico_tab', tab); } } catch (e) { tab = uid(); }

  const PLAN = {
    quick: ['작성', '대표 확인'],
    careful: ['초안', '동료 검토', '고쳐 쓰기', '대표 확인'],
    revise: ['수정', '대표 확인']
  };
  const ST = { queued: '대기', working: '일하는 중', review: '확인 대기', stopped: '멈춤', error: '오류', done: '완료' };
  const planOf = w => PLAN[w.plan] || PLAN.quick;
  const pct = w => w.status === 'done' ? 100 : Math.round(Math.min(w.step || 0, planOf(w).length - 1) / planOf(w).length * 100);
  const stale = w => w.status === 'working' && !live.has(w.id) && Date.now() - (w.u || 0) > STALE;
  const isOpen = w => w.status !== 'done';
  const staffOf = w => A.conf.staff.find(s => s.id === w.staffId);
  const isAI = s => A.resolveStaff(s).provider !== 'human';
  const aiStaff = () => A.conf.staff.filter(isAI);
  const isToday = t => !!t && A.dayKey(t) === A.dayKey();
  const josa = n => { const c = String(n || '').charCodeAt(String(n || '').length - 1) - 0xAC00; return c < 0 || c > 11171 ? '이(가)' : c % 28 ? '이' : '가'; };
  const plain = t => String(t || '').replace(/[#*_>`|]/g, '').replace(/\s+/g, ' ').trim();
  const clip = (t, n) => { t = plain(t); return t.length > n ? t.slice(0, n) + '…' : t; };
  const textOf = w => ((w.versions || [])[(w.versions || []).length - 1] || {}).text || '';

  /* ── 저장 ── */
  function saveWorks(share) { if (share) { A.save(KEY.works, works); A.scheduleSync(); } else A.saveRaw(KEY.works, works); }
  function touch(w, patch, share) { Object.assign(w, patch, { u: Date.now() }); saveWorks(share !== false); render(); }
  function saveRoom() { room = room.slice(-ROOM_MAX); A.save(KEY.room, room); A.scheduleSync(); }
  const saveUi = () => A.saveRaw(KEY.ui, ui);

  works.forEach(w => { if (w.status === 'working' && w.tab === tab) { w.status = 'stopped'; w.note = '화면이 닫히거나 새로고침돼서 멈췄어요.'; w.u = Date.now(); } });
  saveWorks(false);

  /* ── 동기화 · 백업 (app.js가 부른다) ── */
  function pack(cut) {
    const cleared = A.tombs['r:all'] || 0;
    return {
      works: works.filter(w => (w.u || 0) > cut).sort((a, b) => b.u - a.u),
      room: room.filter(m => m.at > cut && m.at > cleared)
    };
  }
  function mergeLists(env) {
    let n = 0;
    (env.works || []).forEach(w => {
      if (!w || typeof w.id !== 'string' || typeof w.task !== 'string' || !ST[w.status]) return;
      if ((A.tombs['w:' + w.id] || 0) >= (w.u || 0)) return;
      const i = works.findIndex(x => x.id === w.id);
      if (i < 0) { works.push(w); n++; }
      else if (!live.has(w.id) && (w.u || 0) > (works[i].u || 0)) { works[i] = w; n++; }
    });
    const before = works.length;
    works = works.filter(w => live.has(w.id) || !((A.tombs['w:' + w.id] || 0) >= (w.u || 0)));
    n += before - works.length;
    const cleared = A.tombs['r:all'] || 0;
    const have = new Set(room.map(m => m.id));
    (env.room || []).forEach(m => { if (m && typeof m.id === 'string' && typeof m.text === 'string' && m.at > cleared && !have.has(m.id)) { room.push(m); have.add(m.id); n++; } });
    const rb = room.length;
    room = room.filter(m => m.at > cleared); n += rb - room.length;
    room.sort((a, b) => a.at - b.at); room = room.slice(-ROOM_MAX);
    return n;
  }
  function merge(env) {
    const n = mergeLists(env);
    if (n) { A.saveRaw(KEY.works, works); A.saveRaw(KEY.room, room); render(); }
    return n;
  }
  /* 같은 브라우저에 탭이 둘일 때 서로의 변경을 받아들인다 */
  window.addEventListener('storage', e => {
    if (e.key !== KEY.works && e.key !== KEY.room) return;
    const v = A.load(e.key, []); if (!Array.isArray(v)) return;
    if (mergeLists(e.key === KEY.works ? { works: v } : { room: v })) render();
  });

  /* ── AI에게 보낼 말 ── */
  function system(s, kind) {
    const c = A.conf.company;
    const team = A.conf.staff.filter(x => x.id !== s.id).map(x => `${x.name}(${x.title})`).join(', ');
    return [
      `너는 "${c.name || 'AI 회사'}"의 ${s.title} "${s.name}"이다.`,
      c.goal ? `회사 소개: ${c.goal}` : '',
      `너의 역할: ${s.role}`,
      team ? `동료: ${team}. "사장님"은 이 회사의 주인(사용자)이다.` : '"사장님"은 이 회사의 주인(사용자)이다.',
      '규칙:', '- 한국어로 쓴다.', '- 확인하지 않은 수치나 사실을 지어내지 않는다. 추정이면 추정이라고 밝힌다.',
      kind === 'chat' ? '- 사내 채팅방이다. 메신저처럼 1~3문장으로 짧고 자연스럽게 답한다. 이름표를 앞에 붙이지 않는다.'
        : kind === 'review' ? '- 동료의 초안을 검토한다. 틀린 점, 빠진 점, 고칠 문장을 중요한 순서로 최대 5개, "- "로 시작하는 짧은 줄로 쓴다. 전체를 다시 쓰지는 않는다.'
          : '- 사장님이 맡긴 일의 결과물만 쓴다. 인사말이나 "작성하겠습니다" 같은 말은 빼고, 바로 쓸 수 있는 완성된 형태로 낸다.\n- 정보가 부족하면 합리적으로 가정해 완성하고, 맨 끝에 "가정한 점"을 한두 줄로 적는다.\n- 마크다운(제목·목록·표)을 써도 좋다.'
    ].filter(Boolean).join('\n');
  }
  function refText(w) {
    const r = w.refId && works.find(x => x.id === w.refId);
    return r ? `\n\n[참고할 결과물: ${clip(r.task, 60)}]\n${textOf(r).slice(0, 8000)}` : '';
  }
  async function ask(s, kind, user, signal, web, sample) {
    const r = A.resolveStaff(s);
    if (r.provider === 'none' || r.provider === 'manual') { const e = new Error(`${s.name}에 연결된 AI가 없어요. 「설정」에서 키나 PC 연결기를 확인해 주세요.`); e.setup = true; throw e; }
    if (r.provider === 'human') throw new Error('사장님 자리에는 AI 일을 맡길 수 없어요.');
    if (r.provider === 'demo') { await new Promise(ok => setTimeout(ok, 700)); return { text: sample + '\n\n(체험 모드 예시예요. 실제 AI가 쓴 글이 아닙니다.)', model: '체험' }; }
    const out = await A.callAIx({ provider: r.provider, model: r.model }, system(s, kind), user, signal, { web: !!web && r.provider !== 'custom', max: kind === 'chat' ? 0 : MAX_OUT });
    return { ...out, text: A.stripName(out.text, s) };
  }

  /* ── 일 돌리기: 직원마다 한 번에 하나씩 ── */
  function pump() {
    const busy = new Set(works.filter(w => live.has(w.id)).map(w => w.staffId));
    works.filter(w => w.status === 'queued' && w.tab === tab && !live.has(w.id)).sort((a, b) => a.createdAt - b.createdAt).forEach(w => {
      if (busy.has(w.staffId)) return;
      busy.add(w.staffId); run(w);
    });
  }
  async function run(w) {
    const ctl = new AbortController(); live.set(w.id, ctl);
    const sig = ctl.signal;
    const alive = () => { if (sig.aborted) throw new DOMException('aborted', 'AbortError'); };
    const addVersion = (r, by) => { w.versions = (w.versions || []).concat({ text: r.text, at: Date.now(), model: r.model || '', sources: r.sources && r.sources.length ? r.sources : undefined, cut: !!r.cut || undefined, by }).slice(-6); };
    try {
      const s = staffOf(w); if (!s) throw new Error('맡은 직원이 지금 명단에 없어요. 다른 직원에게 다시 맡겨 주세요.');
      touch(w, { status: 'working', note: '', startedAt: Date.now() });
      const base = `맡은 일:\n${w.task}${refText(w)}`;
      if (w.plan === 'revise') {
        const r = await ask(s, 'work', `${base}\n\n[지금 결과물]\n${textOf(w)}\n\n[사장님의 수정 요청]\n${w.feedback}\n\n수정 요청을 반영해 결과물 전체를 다시 써라.`, sig, w.web, `# ${clip(w.task, 40)}\n\n"${clip(w.feedback, 60)}" 요청을 반영한 예시 결과물입니다.`);
        alive(); addVersion(r, s.name);
      } else {
        if (!(w.step > 0)) {
          const r = await ask(s, 'work', base, sig, w.web, `# ${clip(w.task, 40)}\n\n- 핵심 한 줄 정리\n- 바로 해 볼 일 세 가지\n- 다음에 확인할 숫자`);
          alive(); addVersion(r, s.name); touch(w, { step: 1 }, false);
        }
        if (w.plan === 'careful') {
          const list = aiStaff().filter(x => x.id !== s.id && !['none', 'manual'].includes(A.resolveStaff(x).provider));
          const me = A.conf.staff.findIndex(x => x.id === s.id);
          const peer = list.find(x => A.conf.staff.indexOf(x) > me) || list[0] || s;
          if (w.step < 2) {
            w.reviewer = peer.name; touch(w, {}, false);
            const r = await ask(peer, 'review', `${s.name}(${s.title})이 맡은 일:\n${w.task}\n\n[초안]\n${textOf(w)}`, sig, false, '- 첫 문장을 더 짧게\n- 숫자에는 근거를 붙이기');
            alive(); w.review = { by: peer.name, text: r.text }; touch(w, { step: 2 }, false);
          }
          const r = await ask(s, 'work', `${base}\n\n[네가 쓴 초안]\n${textOf(w)}\n\n[${w.review.by}의 검토 의견]\n${w.review.text}\n\n타당한 의견을 반영해 결과물 전체를 완성본으로 다시 써라.`, sig, false, `# ${clip(w.task, 40)}\n\n검토 의견을 반영한 예시 완성본입니다.\n\n- 핵심 한 줄 정리\n- 바로 해 볼 일 세 가지`);
          alive(); addVersion(r, s.name);
        }
      }
      live.delete(w.id);
      touch(w, { status: 'review', step: planOf(w).length - 1, note: '' });
      alertBox(`✅ ${s.name}${josa(s.name)} 일을 끝냈어요. 「대표실」에서 확인해 주세요.`);
    } catch (e) {
      live.delete(w.id);
      if (!works.includes(w)) { /* 지운 일 */ }
      else if (e.name === 'AbortError') touch(w, { status: 'stopped', note: '사장님이 멈췄어요.' });
      else touch(w, { status: 'error', note: e.message || '알 수 없는 오류' });
    } finally { live.delete(w.id); render(); pump(); }
  }
  function retry(w) {
    const s = staffOf(w); if (!s) return alertBox('맡은 직원이 지금 명단에 없어요. 새로 맡겨 주세요.');
    if (A.resolveStaff(s).provider === 'none') return needSetup();
    touch(w, { status: 'queued', note: '', tab }); pump();
  }
  function needSetup() { A.showTab('meeting'); A.showSetup(); alertBox('먼저 AI를 하나 연결해 주세요.'); }
  function remove(w) {
    if (!confirm('이 일과 결과물을 지울까요? 되돌릴 수 없어요.')) return false;
    const c = live.get(w.id); works = works.filter(x => x !== w); if (c) c.abort();
    A.tombs['w:' + w.id] = Date.now(); A.saveTombs(); saveWorks(true); render(); return true;
  }
  const canOk = w => ['review', 'error', 'stopped'].includes(w.status) && !live.has(w.id) && !!textOf(w);
  function approve(w) {
    touch(w, { status: 'done', doneAt: Date.now() });
    const t = w.todoId && A.todos.find(x => x.id === w.todoId);
    if (t && t.status !== 'done') A.markDone(t, true);
    alertBox(t ? '👍 승인했어요. 결과물에 보관하고 할 일도 완료로 바꿨어요.' : '👍 승인했어요. 「결과물」에 보관했어요.');
  }
  function revise(w, text) {
    const s = staffOf(w); if (!s) return alertBox('맡은 직원이 지금 명단에 없어요. 새로 맡겨 주세요.');
    touch(w, { plan: 'revise', step: 0, feedback: text, status: 'queued', note: '', doneAt: null, tab }); pump();
    alertBox(`✏️ ${s.name}에게 수정을 요청했어요.`);
  }

  /* ── 맡기기 ── */
  function assign() {
    const ta = $('#wkTask'), task = ta.value.trim();
    if (!task) { ta.focus(); return alertBox('맡길 일을 적어 주세요.'); }
    const s = aiStaff().find(x => x.id === pick);
    if (!s) return alertBox('맡길 직원을 골라 주세요.');
    const p = A.resolveStaff(s).provider;
    if (p === 'none' || p === 'manual') return needSetup();
    works.unshift({ id: uid(), task, staffId: s.id, name: s.name, title: s.title, emoji: s.emoji, plan: ui.mode === 'quick' ? 'quick' : 'careful', step: 0, status: 'queued', web: $('#wkWeb').checked, refId: $('#wkRef').value || '', todoId: todoId || '', tab, createdAt: Date.now(), u: Date.now(), versions: [] });
    todoId = null; ta.value = ''; $('#wkRef').value = '';
    saveWorks(true); render(); pump();
  }
  function assignTodo(t) {
    const s = aiStaff().find(x => x.name === t.owner); if (s) pick = s.id;
    todoId = t.id; setView('now'); A.showTab('office');
    $('#wkTask').value = t.task + (t.topic ? `\n(회의 안건: ${t.topic})` : '');
    $('#wkForm').scrollIntoView({ block: 'center' }); saveDraft();
  }

  /* ── 그리기 ── */
  const active = () => { const t = $('#tab-office'); return t && t.classList.contains('active'); };
  function setView(v) { ui.view = v; saveUi(); render(); }
  const av = (s, w) => `<span class="wk-av" style="--ai:${s ? A.aiOfStaff(s).css : 'var(--ai-etc)'}">${esc((s || w).emoji || '🙂')}</span>`;
  const bar = (p, on) => `<div class="wk-bar${on ? ' on' : ''}" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${p}"><i style="width:${p}%"></i></div>`;

  function usageHtml(s) {
    const r = A.resolveStaff(s); if (['none', 'manual', 'demo', 'human'].includes(r.provider)) return '';
    const k = A.usageKey(r), n = A.usageToday().n[k] || 0, lim = +((A.conf.limits || {})[k]) || 0;
    if (!lim) return `<div class="wk-use">오늘 이 AI 호출 ${n}번</div>`;
    const left = Math.max(0, Math.round((lim - n) / lim * 100));
    return `<div class="wk-use">정한 한도 중 남음 <span class="wk-mini${left < 20 ? ' low' : ''}"><i style="width:${left}%"></i></span> <b>${left}%</b> <small>${n}/${lim}번</small></div>`;
  }
  function stepsHtml(w) {
    return `<div class="wk-steps">${planOf(w).map((x, i) => {
      const d = w.status === 'done' || i < (w.step || 0), now = !d && i === (w.step || 0);
      return `<span class="${d ? 'd' : now ? 'n' : ''}">${d ? '✓ ' : ''}${esc(x)}${now && x === '동료 검토' && w.reviewer ? ' · ' + esc(w.reviewer) : ''}</span>`;
    }).join('')}</div>`;
  }

  function office() {
    const O = window.AIOffice; if (!O || A.inMeeting()) return;
    A.conf.staff.forEach(s => {
      if (!isAI(s)) return;
      const mine = works.filter(w => w.staffId === s.id);
      const w = mine.find(x => x.status === 'working' && !stale(x)), r = mine.find(x => x.status === 'review');
      O.state(s.id, w ? 'work' : r ? 'done' : 'idle', w ? '✏️ 일하는 중' : r ? '✅ 확인해요' : '');
    });
    const n = works.filter(w => w.status === 'working' && !stale(w)).length, rv = works.filter(w => w.status === 'review').length;
    const now = $('#voNow'); if (now) now.textContent = n ? `${n}명이 맡은 일을 하는 중` : rv ? `확인을 기다리는 일 ${rv}개` : '맡긴 일이 없어요 · 모두 대기 중';
  }

  function render() {
    badge();
    if (!active()) { office(); return; }
    const c = A.conf.company.name || 'AI 회사';
    const ai = aiStaff(), busy = new Set(works.filter(w => w.status === 'working' && !stale(w)).map(w => w.staffId));
    const rev = works.filter(w => w.status === 'review'), done = works.filter(w => w.status === 'done');
    $('#ofTitle').textContent = c;
    $('#ofDate').textContent = new Date().toLocaleDateString('ko-KR', { month: 'long', day: 'numeric', weekday: 'long' });
    $('#ofStats').innerHTML = [
      ['now', `${ai.filter(s => busy.has(s.id)).length}/${ai.length}`, '일하는 중', busy.size],
      ['now', works.filter(w => isToday(w.createdAt)).length, '오늘 맡긴 일', 0],
      ['boss', rev.length, '내 차례 · 확인 대기', rev.length],
      ['box', done.length, '결과물 보관함', 0]
    ].map(([v, n, l, hot]) => `<button type="button" class="of-stat${hot ? ' hot' : ''}" data-go="${v}"><b>${n}</b><small>${l}</small></button>`).join('');
    $('#ofNav').innerHTML = [['now', '업무 현황', 0], ['boss', '대표실', rev.length], ['box', '결과물', done.length], ['chat', '사내 채팅', 0]]
      .map(([v, l, n]) => `<button type="button" role="tab" aria-selected="${ui.view === v}" class="${ui.view === v ? 'on' : ''}" data-go="${v}">${l}${n ? ` <em>${n}</em>` : ''}</button>`).join('');
    ['now', 'boss', 'box', 'chat'].forEach(v => { $('#of-' + v).hidden = ui.view !== v; });
    if (ui.view === 'now') drawNow(ai);
    if (ui.view === 'boss') drawBoss(rev);
    if (ui.view === 'box') drawBox(done);
    if (ui.view === 'chat') drawChat(ai);
    office();
  }
  function badge() {
    const n = works.filter(w => w.status === 'review').length;
    ['#tabOfficeBadge', '#bbOfficeBadge'].forEach(q => { const b = $(q); if (b) { b.hidden = !n; b.textContent = n; } });
  }

  function drawNow(ai) {
    if (!ai.some(s => s.id === pick)) pick = ai[0] ? ai[0].id : null;
    $('#wkWho').innerHTML = ai.length ? ai.map(s => `<button type="button" class="chip-btn${s.id === pick ? ' on' : ''}" style="--c:${A.aiOfStaff(s).css}" data-pick="${esc(s.id)}" aria-pressed="${s.id === pick}">${esc(s.emoji || '')} ${esc(s.name)} <small>${esc(s.title)}</small></button>`).join('')
      : '<p class="muted">AI 직원이 없어요. 「직원」 탭에서 추가해 주세요.</p>';
    document.querySelectorAll('#wkMode [data-mode]').forEach(b => { const on = b.dataset.mode === ui.mode; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    const ref = $('#wkRef'), keep = ref.value;
    ref.innerHTML = '<option value="">참고할 결과물 없음</option>' + works.filter(w => textOf(w) && ['done', 'review'].includes(w.status)).slice(0, 30).map(w => `<option value="${esc(w.id)}">${esc(w.name)} · ${esc(clip(w.task, 28))}</option>`).join('');
    ref.value = keep; if (ref.selectedIndex < 0) ref.value = '';

    const cur = works.filter(w => isOpen(w) || isToday(w.doneAt));
    const all = cur.length ? Math.round(cur.reduce((a, w) => a + pct(w), 0) / cur.length) : 0;
    $('#wkAll').innerHTML = cur.length ? `<div class="wk-all"><span>전체 진행률</span><b>${all}%</b><small>일 ${cur.length}개 · 끝난 단계 기준</small></div>${bar(all)}` : '';
    $('#wkStaff').innerHTML = ai.map(s => {
      const mine = cur.filter(w => w.staffId === s.id).sort((a, b) => (isOpen(b) - isOpen(a)) || b.createdAt - a.createdAt);
      const p = A.resolveStaff(s).provider, off = p === 'none' || p === 'manual';
      return `<div class="wk-person"><div class="wk-head">${av(s)}<button type="button" class="wk-name" data-prof="${esc(s.id)}"><b>${esc(s.name)}</b> <small>${esc(s.title)} · ${esc(A.aiTag(s, null))}</small></button></div>
        ${mine.length ? mine.map(row).join('') : `<p class="wk-idle">${off ? '연결된 AI가 없어요. 「설정」에서 연결하면 일을 맡길 수 있어요.' : '쉬는 중이에요. 일을 맡겨 보세요.'}</p>`}${usageHtml(s)}</div>`;
    }).join('') + orphan(cur, ai);
    drawLimits(ai);
  }
  const orphan = (cur, ai) => { const o = cur.filter(w => !ai.some(s => s.id === w.staffId)); return o.length ? `<div class="wk-person"><div class="wk-head"><b>지금 명단에 없는 직원의 일</b></div>${o.map(row).join('')}</div>` : ''; };
  function row(w) {
    const bad = ['error', 'stopped'].includes(w.status) || stale(w), p = pct(w), id = esc(w.id);
    const btn = w.status === 'review' ? `<button type="button" class="primary" data-open="${id}">확인하기</button>`
      : w.status === 'done' ? `<button type="button" data-open="${id}">보기</button>`
        : live.has(w.id) ? `<button type="button" data-stop="${id}">⏹ 멈추기</button>`
          : bad || (w.status === 'queued' && w.tab !== tab) ? `<button type="button" data-retry="${id}">▶ 이어서 하기</button>${textOf(w) ? `<button type="button" data-open="${id}">지금 원고 보기</button>` : ''}<button type="button" class="ghost" data-del="${id}">지우기</button>`
            : w.status === 'queued' ? `<button type="button" class="ghost" data-del="${id}">취소</button>` : '';
    return `<div class="wk-row"><div class="wk-top"><span class="wk-st ${stale(w) ? 'stopped' : w.status}">${stale(w) ? '소식 없음' : ST[w.status]}</span><span class="wk-task">${esc(clip(w.task, 90))}</span><b class="wk-pct">${p}%</b></div>
      ${bar(p, w.status === 'working' && !stale(w))}${stepsHtml(w)}${w.note ? `<p class="wk-note">${esc(w.note)}</p>` : ''}${btn ? `<div class="wk-btns">${btn}</div>` : ''}</div>`;
  }
  function drawLimits(ai) {
    const box = $('#wkLimits'); if (box.contains(document.activeElement)) return;
    const m = new Map();
    ai.forEach(s => { const r = A.resolveStaff(s); if (!['none', 'manual', 'demo', 'human'].includes(r.provider)) { const k = A.usageKey(r); m.set(k, (m.get(k) || []).concat(s.name)); } });
    box.hidden = !m.size;
    const label = k => ({ gemini: 'Gemini API', claude: 'Claude API', openai: 'ChatGPT API', custom: '기타 AI', 'bridge:claude': 'PC 연결기 · Claude', 'bridge:codex': 'PC 연결기 · ChatGPT', 'bridge:gemini': 'PC 연결기 · Gemini' }[k] || k);
    $('#wkLimitRows').innerHTML = [...m].map(([k, who]) => `<label class="wk-lim"><span>${esc(label(k))} <small>${esc(who.join(', '))}</small></span><input type="number" min="0" inputmode="numeric" placeholder="정하지 않음" data-lim="${esc(k)}" value="${esc((A.conf.limits || {})[k] || '')}"></label>`).join('');
  }

  function drawBoss(rev) {
    $('#of-boss').innerHTML = `<p class="muted">직원들이 끝낸 일이 여기서 사장님을 기다려요. 승인하면 「결과물」에 보관되고, 마음에 안 들면 고쳐 오라고 할 수 있어요.</p>` + (rev.length ? rev.map(w => {
      const s = staffOf(w);
      return `<div class="card wk-card"><div class="wk-head">${av(s, w)}<div><b>${esc(w.name)}</b> <small>${esc(w.title)} · ${fmtTime(w.u)}</small><div class="wk-task">${esc(clip(w.task, 90))}</div></div></div>
        <p class="wk-prev">${esc(clip(textOf(w), 170))}</p>
        <div class="wk-btns"><button type="button" data-open="${esc(w.id)}">전체 보기·수정 요청</button><button type="button" class="primary" data-ok="${esc(w.id)}">👍 승인</button></div></div>`;
    }).join('') : '<p class="wk-empty">🎉 확인할 일이 없어요.</p>');
  }
  function drawBox(done) {
    const q = ($('#boxQ').value || '').trim().toLowerCase();
    const list = done.filter(w => !q || (w.task + ' ' + w.name + ' ' + textOf(w)).toLowerCase().includes(q)).sort((a, b) => (b.doneAt || 0) - (a.doneAt || 0));
    $('#boxList').innerHTML = list.length ? list.map(w => `<button type="button" class="wk-item" data-open="${esc(w.id)}">${av(staffOf(w), w)}<span><b>${esc(clip(w.task, 60))}</b><small>${esc(w.name)} · ${fmtTime(w.doneAt || w.u)} · ${textOf(w).length.toLocaleString()}자</small></span></button>`).join('')
      : `<p class="wk-empty">${q ? '검색 결과가 없어요.' : '아직 보관한 결과물이 없어요. 「대표실」에서 승인하면 여기에 모여요.'}</p>`;
  }

  /* ── 결과물 크게 보기 ── */
  function openWork(w) {
    viewing = w.id;
    const v = (w.versions || [])[(w.versions || []).length - 1] || {};
    const links = (v.sources || []).filter(x => /^https?:\/\//.test(x.url));
    $('#workTitle').textContent = clip(w.task, 60);
    $('#workBody').innerHTML = `<p class="muted">${esc(w.name)} ${esc(w.title)} · ${fmtTime(v.at || w.u)}${v.model ? ' · ' + esc(v.model) : ''}${(w.versions || []).length > 1 ? ` · ${w.versions.length}번째 원고` : ''}</p>
      ${v.cut ? '<p class="wk-note">⚠️ 글이 길어서 끝이 잘렸을 수 있어요. 「뒷부분을 이어서 짧게 마무리해 줘」처럼 수정을 요청해 보세요.</p>' : ''}
      <details class="wk-orig"><summary>맡긴 내용 보기</summary><p>${esc(w.task)}</p></details>
      <div class="wk-doc">${md(v.text || '')}</div>
      ${links.length ? `<p class="muted">출처: ${links.map(x => `<a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${esc(x.title)}</a>`).join(' · ')}</p>` : ''}
      ${w.review ? `<details class="wk-orig"><summary>${esc(w.review.by)}의 검토 의견</summary>${md(w.review.text)}</details>` : ''}
      <label class="wk-fix">고칠 점이 있으면 적어 주세요<textarea id="workFix" rows="2" placeholder="예) 더 짧게, 첫 문장을 질문으로 시작해 줘"></textarea></label>`;
    $('#workOk').hidden = !canOk(w);
    A.openModal('workModal');
    $('#workBody').scrollTop = 0;
  }
  const cur = () => works.find(w => w.id === viewing);
  $('#workOk').onclick = () => { const w = cur(); A.closeModal('workModal'); if (w && canOk(w)) approve(w); };
  $('#workFixBtn').onclick = () => {
    const w = cur(), t = $('#workFix').value.trim(); if (!w) return;
    if (!t) { $('#workFix').focus(); return alertBox('어떻게 고칠지 적어 주세요.'); }
    if (live.has(w.id) || w.status === 'queued') return alertBox('이미 고치는 중이에요.');
    A.closeModal('workModal'); revise(w, t); setView('now');
  };
  $('#workCopy').onclick = () => { const w = cur(); if (w) A.copyText(textOf(w), '복사했어요.'); };
  $('#workSave').onclick = () => { const w = cur(); if (w) A.download(`${A.safeName(clip(w.task, 40))}.md`, textOf(w), 'text/markdown;charset=utf-8'); };
  $('#workDel').onclick = () => { const w = cur(); if (w && remove(w)) A.closeModal('workModal'); };

  /* ── 사내 채팅 ── */
  let waiting = '';
  function drawChat(ai) {
    if (ui.to !== 'all' && !ai.some(s => s.id === ui.to)) ui.to = 'all';
    $('#roomTo').innerHTML = [['all', `👥 모두 (${ai.length}명)`]].concat(ai.map(s => [s.id, `${s.emoji || ''} ${s.name}`])).map(([k, l]) => `<button type="button" class="chip-btn${ui.to === k ? ' on' : ''}" data-to="${esc(k)}" aria-pressed="${ui.to === k}">${esc(l)}</button>`).join('');
    const box = $('#roomList');
    box.innerHTML = (room.length ? room.map(m => {
      if (m.me) return `<div class="rm me"><div class="rm-b">${esc(m.text)}</div><small>${fmtTime(m.at)}</small></div>`;
      const s = A.conf.staff.find(x => x.id === m.staffId);
      return `<div class="rm${m.err ? ' err' : ''}">${av(s, m)}<div><small><b>${esc(m.name)}</b> ${esc(m.title || '')} · ${fmtTime(m.at)}</small><div class="rm-b">${m.err ? esc(m.text) : md(m.text)}</div></div></div>`;
    }).join('') : '<p class="wk-empty">회의까지는 아니고 가볍게 물어볼 때 쓰는 방이에요.<br>받는 사람을 고르고 말을 걸어 보세요.</p>') + (waiting ? `<p class="rm-wait">${esc(waiting)} 입력 중…</p>` : '');
    box.scrollTop = box.scrollHeight;
    $('#roomSend').textContent = roomCtl ? '⏹' : '➤';
    $('#roomSend').setAttribute('aria-label', roomCtl ? '답변 멈추기' : '보내기');
  }
  async function sendRoom() {
    if (roomCtl) { roomCtl.abort(); return; }
    const ta = $('#roomText'), text = ta.value.trim(); if (!text) return;
    const ai = aiStaff(); let to = ui.to === 'all' ? ai : ai.filter(s => s.id === ui.to);
    const called = ai.filter(s => text.includes('@' + s.name)); if (called.length) to = called;
    to = to.filter(s => !['none', 'manual'].includes(A.resolveStaff(s).provider));
    if (!to.length) return needSetup();
    ta.value = '';
    room.push({ id: uid(), me: true, text, at: Date.now() }); saveRoom();
    const ctl = roomCtl = new AbortController();
    try {
      for (const s of to) {
        waiting = s.name; render();
        const log = room.filter(m => !m.err).slice(-16).map(m => `[${m.me ? '사장님' : m.name}]: ${m.text}`).join('\n').slice(-6000);
        const base = { id: uid(), staffId: s.id, name: s.name, title: s.title, emoji: s.emoji };
        try {
          const r = await ask(s, 'chat', `채팅 내용:\n${log}\n\n이제 ${s.name}(${s.title})로서 사장님의 마지막 말에 답하라. 동료가 이미 한 말은 되풀이하지 않는다.`, ctl.signal, false, '네, 확인했어요! 제 쪽에서 먼저 정리해 볼게요.');
          if (ctl.signal.aborted) break;
          room.push({ ...base, text: r.text, at: Date.now() });
        } catch (e) {
          if (e.name === 'AbortError') break;
          room.push({ ...base, text: '답하지 못했어요: ' + e.message, err: true, at: Date.now() });
        }
        saveRoom();
      }
    } finally { waiting = ''; roomCtl = null; render(); }
  }

  /* ── 누르기 ── */
  $('#tab-office').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const d = b.dataset, w = id => works.find(x => x.id === id);
    if (d.go) { setView(d.go); if (b.classList.contains('of-stat')) $('#ofNav').scrollIntoView({ block: 'start', behavior: 'smooth' }); }
    else if (d.pick) { pick = d.pick; render(); }
    else if (d.mode) { ui.mode = d.mode; saveUi(); render(); }
    else if (d.to) { ui.to = d.to; saveUi(); render(); }
    else if (d.prof) A.openProfile(d.prof, null);
    else if (d.open) { const x = w(d.open); if (x) openWork(x); }
    else if (d.ok) { const x = w(d.ok); if (x && x.status === 'review') approve(x); }
    else if (d.stop) { const c = live.get(d.stop); if (c) c.abort(); }
    else if (d.retry) { const x = w(d.retry); if (x && !live.has(x.id)) retry(x); }
    else if (d.del) { const x = w(d.del); if (x) remove(x); }
  });
  /* 적던 글은 보내기 전에도 저장한다 */
  const saveDraft = () => A.saveRaw('aico_office_draft', { task: $('#wkTask').value, chat: $('#roomText').value, web: $('#wkWeb').checked, pick, todoId });
  { const d = A.load('aico_office_draft', null) || {}; $('#wkTask').value = d.task || ''; $('#roomText').value = d.chat || ''; $('#wkWeb').checked = !!d.web; pick = d.pick || null; todoId = d.task ? d.todoId || null : null; }
  ['input', 'change', 'click', 'submit'].forEach(ev => $('#tab-office').addEventListener(ev, () => setTimeout(saveDraft, 0)));
  $('#wkGo').onclick = assign;
  $('#boxQ').oninput = () => drawBox(works.filter(w => w.status === 'done'));
  $('#wkLimitRows').addEventListener('change', e => {
    const k = e.target.dataset.lim; if (!k) return;
    const n = Math.max(0, Math.floor(+e.target.value || 0));
    A.conf.limits = Object.assign({}, A.conf.limits); if (n) A.conf.limits[k] = n; else delete A.conf.limits[k];
    A.saveConf(); e.target.blur(); render();
  });
  $('#roomForm').addEventListener('submit', e => { e.preventDefault(); sendRoom(); });
  $('#roomText').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && window.matchMedia('(hover: hover)').matches) { e.preventDefault(); if (!roomCtl) sendRoom(); } });
  $('#roomClear').onclick = () => {
    if (!room.length || !confirm('채팅 내용을 모두 지울까요? 연결된 다른 기기에서도 지워져요.')) return;
    if (roomCtl) roomCtl.abort();
    A.tombs['r:all'] = Date.now(); A.saveTombs(); room = []; saveRoom(); render();
  };
  window.addEventListener('beforeunload', e => { if (live.size) { e.preventDefault(); e.returnValue = ''; } });

  window.AIWork = { render, office, pack, merge, assignTodo };
  render(); pump();
  if (A.todos.length) setTimeout(() => { if ($('#tab-todo').classList.contains('active')) A.showTab('todo'); }, 0);
})();
