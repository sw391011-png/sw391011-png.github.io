/* AI 회사 — 으악이 VM 사무실 폴더 연결 (회사의 기억)
   브라우저의 폴더 접근 기능(File System Access API)으로 사용자가 고른 사무실 폴더에만 읽고 씁니다.
   서버로 보내는 것은 없습니다. PC의 크롬·엣지에서 동작하고, 지원하지 않는 브라우저에서는 안내만 보여 줍니다.

   사무실 폴더 구조 (기본 폴더 이름: AI회사)
   AI회사/회의/2026-12-15-신상품.md   회의 전문, 결론, 속성(참석자·결정)
   AI회사/직원/클로드-마케팅팀장.md    역할, 지난 회의에서 한 주장
   AI회사/회사/결정로그.md · 할일.md  회사의 누적 기억
   AI회사/회사/할일 보드.md           Dataview·Tasks 플러그인용 보드 */
(function () {
  'use strict';

  const SUPPORTED = typeof window.showDirectoryPicker === 'function';
  const OPT_KEY = 'aico_vault_v1';
  const opts = Object.assign({ base: 'AI회사', autoSave: true, useMemory: true, name: '' }, (() => { try { return JSON.parse(localStorage.getItem(OPT_KEY)) || {}; } catch (e) { return {}; } })());
  const saveOpts = () => localStorage.setItem(OPT_KEY, JSON.stringify(opts));
  let root = null;       // 사무실 폴더 핸들
  let state = 'none';    // none | need-permission | ready
  const listeners = new Set();
  const emit = () => listeners.forEach(f => { try { f(); } catch (e) {} });

  /* ── 핸들 보관 (IndexedDB). 브라우저를 다시 열면 권한만 다시 묻는다 ── */
  function idb(mode, fn) {
    return new Promise((res, rej) => {
      const r = indexedDB.open('aico_vault', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('h');
      r.onerror = () => rej(r.error);
      r.onsuccess = () => {
        const tx = r.result.transaction('h', mode), st = tx.objectStore('h');
        let out; try { out = fn(st); } catch (e) { rej(e); return; }
        tx.oncomplete = () => res(out && 'result' in out ? out.result : undefined);
        tx.onerror = () => rej(tx.error);
      };
    });
  }
  const putHandle = h => idb('readwrite', st => st.put(h, 'root')).catch(() => {});
  const getHandle = () => idb('readonly', st => st.get('root')).catch(() => null);
  const delHandle = () => idb('readwrite', st => st.delete('root')).catch(() => {});

  async function init() {
    if (!SUPPORTED) { emit(); return; }
    const h = await getHandle();
    if (!h) { emit(); return; }
    root = h;
    try { state = (await h.queryPermission({ mode: 'readwrite' })) === 'granted' ? 'ready' : 'need-permission'; } catch (e) { state = 'need-permission'; }
    emit();
  }

  async function connect() {
    if (!SUPPORTED) throw new Error('이 브라우저는 폴더 연결을 지원하지 않아요. PC의 크롬이나 엣지에서 열어 주세요.');
    if (root && state === 'need-permission') {
      const p = await root.requestPermission({ mode: 'readwrite' });
      if (p === 'granted') { state = 'ready'; emit(); return; }
    }
    const h = await window.showDirectoryPicker({ id: 'aico-vault', mode: 'readwrite' });
    root = h; state = 'ready'; opts.name = h.name; saveOpts();
    await putHandle(h);
    await ensureBoard();
    emit();
  }

  async function disconnect() { root = null; state = 'none'; opts.name = ''; saveOpts(); await delHandle(); emit(); }

  /* ── 파일 도우미 ── */
  const clean = s => String(s || '').replace(/[\\/:*?"<>|#^[\]\n\r]/g, ' ').replace(/\s+/g, ' ').trim();
  async function dir(path, create) {
    let d = root;
    for (const part of path.split('/').filter(Boolean)) d = await d.getDirectoryHandle(part, { create });
    return d;
  }
  async function readFile(path) {
    try {
      const parts = path.split('/'), name = parts.pop();
      const d = await dir(parts.join('/'), false);
      const f = await (await d.getFileHandle(name)).getFile();
      return await f.text();
    } catch (e) { return null; }
  }
  async function writeFile(path, text) {
    const parts = path.split('/'), name = parts.pop();
    const d = await dir(parts.join('/'), true);
    const w = await (await d.getFileHandle(name, { create: true })).createWritable();
    await w.write(text); await w.close();
  }
  async function appendFile(path, text, header) {
    const old = await readFile(path);
    await writeFile(path, (old == null ? header : old.replace(/\s*$/, '\n\n')) + text);
  }

  const B = () => clean(opts.base) || 'AI회사';
  const ymd = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const staffFile = s => `${clean(s.name)}-${clean(s.title)}`.slice(0, 40);
  const staffLink = s => `[[${B()}/직원/${staffFile(s)}|${clean(s.name)}]]`;
  const yq = s => '"' + String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, ' ') + '"';
  const aiLabel = s => { const p = s.effective || s.provider; return p === 'human' ? '사람(사장님)' : p === 'manual' ? `${s.app || s.model} 채팅창` : p === 'demo' ? '체험 모드' : `${p} API ${s.effModel || s.model || ''}`.trim(); };
  const isDecision = t => /결정|판정|최종본|결론/.test(t);
  const isTodo = t => /할 ?일|담당|다음 단계|다음 회의/.test(t);

  async function ensureBoard() {
    const p = `${B()}/회사/할일 보드.md`;
    if (await readFile(p) != null) return;
    await writeFile(p, `# 할 일 보드\n\nTasks·Dataview 플러그인을 켜면 아래가 보드로 보여요.\n\n## 아직 안 한 일 (담당자별)\n\n\`\`\`tasks\nnot done\npath includes ${B()}\ngroup by filename\n\`\`\`\n\n## 최근 회의\n\n\`\`\`dataview\nTABLE date AS 날짜, 안건, 방식, 참석자\nFROM "${B()}/회의"\nSORT date DESC\nLIMIT 20\n\`\`\`\n\n## 결정 기록\n\n![[${B()}/회사/결정로그]]\n`);
  }

  /* ── 저장: 회의 노트, 직원 노트, 결정로그, 할일 ── */
  async function meetingPath(m) {
    const base = `${B()}/회의/${ymd(m.createdAt)}-${clean(m.topic).slice(0, 30) || '회의'}`;
    for (let i = 1; i < 20; i++) {
      const p = base + (i > 1 ? `-${i}` : '') + '.md';
      const old = await readFile(p);
      if (old == null || old.includes(`id: ${m.id}`)) return p;
    }
    return `${base}-${m.id}.md`;
  }

  async function saveMeeting(m, data) {
    if (state !== 'ready') throw new Error('사무실 폴더가 연결되지 않았어요.');
    const path = await meetingPath(m), link = `[[${path.replace(/\.md$/, '')}|${clean(m.topic)}]]`;
    const date = ymd(m.createdAt), secs = data ? data.sections : [];
    const decisions = secs.filter(x => isDecision(x.title)).flatMap(x => x.items);
    const decs = decisions.length ? decisions : (secs[0] ? secs[0].items.slice(0, 3) : []);
    const todos = secs.filter(x => isTodo(x.title)).flatMap(x => x.items);
    const byLen = m.staff.filter(x => x.name).sort((x, y) => y.name.length - x.name.length);
    const withOwner = t => {
      const s = byLen.find(x => t.trim().startsWith(x.name)) || byLen.find(x => x.name.length >= 2 && t.includes(x.name));
      return s ? `${t} (담당 ${staffLink(s)})` : t;
    };

    // 1) 회의 노트
    const fm = ['---', 'type: 회의', `id: ${m.id}`, `date: ${date}`, `안건: ${yq(m.topic)}`, `방식: ${yq(data ? data.mode : '')}`,
      `참석자: [${m.staff.map(s => yq(staffLink(s))).join(', ')}]`, `결정: [${decs.map(yq).join(', ')}]`,
      `할일수: ${todos.length}`, `tags: [${B()}/회의]`, '---', ''];
    const body = [`# ${clean(m.topic)}`, '', `> ${data ? `${data.company} · ${data.mode} · 정리: ${data.by}` : '결론 없이 끝난 회의'}${data && data.mvp ? ` · 🏆 MVP ${data.mvp}` : ''}`, ''];
    secs.forEach(sec => {
      body.push(`## ${sec.title}`);
      sec.items.forEach(it => body.push(isTodo(sec.title) ? `- [ ] ${withOwner(it)} ➕ ${date}` : `- ${it}`));
      body.push('');
    });
    body.push('## 회의 전문', '');
    m.messages.forEach(x => {
      if (x.kind === 'round') body.push(/^🗂️/.test(x.text) ? `> ${x.text}` : `### ${x.text.replace(/[—-]/g, '').trim()}`, '');
      else if (x.kind === 'owner') body.push(`**🙋 사장님**: ${x.text}`, '');
      else if (x.kind === 'vote' && x.choice) body.push(`> 🗳️ ${x.round}라운드 최고 의견: ${x.choice}`, '');
      else if (x.kind === 'ai') { const s = m.staff.find(y => y.id === x.staffId) || x; body.push(`**${staffLink(s)}** (${clean(x.title)}${x.summary ? ' · 회의록' : ''}${x.liked ? ' · ⭐' : ''})`, '', x.text, ''); }
    });
    await writeFile(path, fm.join('\n') + body.join('\n'));

    // 2) 직원 노트: 역할 + 지난 주장 누적
    for (const s of m.staff) {
      const p = `${B()}/직원/${staffFile(s)}.md`;
      let note = await readFile(p);
      if (note == null) {
        note = ['---', 'type: 직원', `이름: ${yq(s.name)}`, `직책: ${yq(s.title)}`, `AI: ${yq(aiLabel(s))}`, `tags: [${B()}/직원]`, '---', '',
          `# ${clean(s.name)} ${clean(s.title)}`, '', '## 역할', '', s.role || '(역할 지시 없음)', '', '## 말투', '', '- 회의에서 말하듯 자연스럽게, 앞사람 말을 받아 동의·반박한다.', '', '## 지난 회의에서 한 주장', ''].join('\n');
      }
      if (note.includes(link)) continue;
      const said = m.messages.filter(x => x.kind === 'ai' && x.staffId === s.id && !x.summary);
      const lastSaid = said[said.length - 1];
      const gist = lastSaid ? lastSaid.text.replace(/[#*>`_]/g, '').replace(/\s+/g, ' ').trim().slice(0, 160) : ((s.effective || s.provider) === 'human' ? '(직접 참여)' : '(발언 없음)');
      await writeFile(p, note.replace(/\s*$/, '\n') + `- ${date} ${link}: ${gist}${lastSaid && lastSaid.liked ? ' ⭐' : ''}\n`);
    }

    // 3) 결정로그 · 할일 (같은 회의는 한 번만)
    const logP = `${B()}/회사/결정로그.md`, todoP = `${B()}/회사/할일.md`;
    if (decs.length && !((await readFile(logP)) || '').includes(link))
      await appendFile(logP, `## ${date} ${link}\n${decs.map(d => `- ${d}`).join('\n')}\n`, '# 결정로그\n\n회의에서 정한 것들이 날짜순으로 쌓여요. 직원들은 다음 회의 때 이걸 기억해요.\n\n');
    if (todos.length && !((await readFile(todoP)) || '').includes(link))
      await appendFile(todoP, todos.map(t => `- [ ] ${withOwner(t)} ➕ ${date} ${link}`).join('\n') + '\n', '# 할 일\n\n회의에서 나온 할 일이 자동으로 모여요. 끝낸 일은 체크하세요.\n\n');
    await ensureBoard();
    return path;
  }

  /* ── 불러오기: 결정로그·열린 할 일·관련 노트·직원별 지난 주장 ── */
  const STOP = new Set(['우리', '회사', '어떻게', '무엇', '무엇을', '할까', '정하기', '하기', '위한', '관련', '그리고', '에서', '으로', '첫번째', '번째']);
  function keywords(topic) {
    return [...new Set(String(topic).replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/)
      .map(w => w.replace(/(으로|에서|에게|까지|부터|하기|할까|은|는|이|가|을|를|의|도|로|와|과)$/u, ''))
      .filter(w => w.length >= 2 && !STOP.has(w)))].slice(0, 8);
  }
  async function walk(d, prefix, out, depth) {
    if (out.length >= 800 || depth > 6) return;
    for await (const [name, h] of d.entries()) {
      if (name.startsWith('.') || name === 'node_modules') continue;
      if (h.kind === 'directory') await walk(h, prefix + name + '/', out, depth + 1);
      else if (/\.md$/i.test(name)) out.push({ path: prefix + name, h });
      if (out.length >= 800) return;
    }
  }
  function excerpt(text, kws) {
    const body = text.replace(/^---[\s\S]*?---\s*/, '');
    let at = -1; for (const k of kws) { const i = body.indexOf(k); if (i >= 0 && (at < 0 || i < at)) at = i; }
    const start = Math.max(0, at - 120);
    return body.slice(start, start + 420).replace(/\s+/g, ' ').trim();
  }
  const tail = (text, n, re) => (text || '').split('\n').filter(l => re.test(l)).slice(-n);

  async function memory(meeting) {
    if (state !== 'ready' || !opts.useMemory) return null;
    const out = { company: '', staff: {}, notes: [] };
    const log = await readFile(`${B()}/회사/결정로그.md`), todo = await readFile(`${B()}/회사/할일.md`);
    const decs = tail(log, 14, /^(## |- )/), open = tail(todo, 10, /^- \[ \]/);
    // 관련 노트 검색 (사무실 폴더 전체, 이 회의 노트 제외)
    const kws = keywords(meeting.topic), files = [];
    if (kws.length) {
      await walk(root, '', files, 0);
      const scored = [];
      for (const f of files) {
        if (f.path.startsWith(`${B()}/회사/`) || f.path.startsWith(`${B()}/직원/`)) continue;
        let file; try { file = await f.h.getFile(); } catch (e) { continue; }
        if (file.size > 300000) continue;
        const text = await file.text();
        let score = 0;
        kws.forEach(k => { if (f.path.includes(k)) score += 4; const c = text.split(k).length - 1; score += Math.min(c, 6); });
        if (score >= 2) scored.push({ path: f.path, score, text });
      }
      scored.sort((a, b) => b.score - a.score);
      out.notes = scored.slice(0, 3).map(x => ({ path: x.path.replace(/\.md$/, ''), text: excerpt(x.text, kws) }));
    }
    const parts = [];
    if (decs.length) parts.push('최근 결정(결정로그):\n' + decs.join('\n'));
    if (open.length) parts.push('아직 안 끝난 할 일:\n' + open.join('\n'));
    if (out.notes.length) parts.push('안건과 관련된 사장님 노트:\n' + out.notes.map(n => `- [[${n.path}]]: ${n.text}`).join('\n'));
    out.company = parts.join('\n\n').slice(0, 3600);
    for (const s of meeting.staff) {
      const note = await readFile(`${B()}/직원/${staffFile(s)}.md`);
      const said = tail(note, 5, /^- \d{4}-\d{2}-\d{2} /);
      if (said.length) out.staff[s.id] = said.join('\n').slice(0, 1200);
    }
    out.count = { decisions: decs.filter(l => l.startsWith('- ')).length, todos: open.length, notes: out.notes.length };
    return out;
  }

  /* ── 할 일 보드 동기화: 앱의 「할 일」 목록을 사무실 폴더 체크리스트로 쓴다 ── */
  async function saveTodos(list) {
    if (state !== 'ready') throw new Error('사무실 폴더가 연결되지 않았어요.');
    const open = list.filter(t => t.status !== 'done');
    const done = list.filter(t => t.status === 'done');
    const line = t => `- [${t.status === 'done' ? 'x' : ' '}] ${t.owner ? clean(t.owner) + ': ' : ''}${clean(t.task)}${t.topic ? ' (' + clean(t.topic).slice(0, 28) + ')' : ''}`;
    const text = ['---', 'type: 할일보드', `tags: [${B()}/할일]`, '---', '',
      '# 할 일 (AI 회사 앱)', '',
      `> 앱의 「할 일」 보드와 같이 움직여요. 마지막 갱신 ${new Date().toLocaleString('ko-KR')}`, '',
      '## 안 한 일', '', ...(open.length ? open.map(line) : ['- (없음)']), '',
      '## 끝낸 일', '', ...(done.length ? done.map(line) : ['- (없음)']), ''].join('\n');
    const p = `${B()}/회사/할일 앱.md`;
    await writeFile(p, text);
    return p;
  }

  async function readTodos() {
    const out = [];
    for (const p of [`${B()}/회사/할일.md`, `${B()}/회사/할일 앱.md`]) {
      const text = await readFile(p);
      if (!text) continue;
      text.split('\n').forEach(l => {
        const m = l.match(/^\s*- \[( |x|X)\]\s+(.+)$/);
        if (!m) return;
        const cleanText = m[2]
          .replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, '$2')
          .replace(/\[\[([^\]]+)\]\]/g, '$1')
          .replace(/\s*➕\s*\d{4}-\d{2}-\d{2}/g, '')
          .replace(/\s*\(담당\s*\[\[[^\]]*\]\]\)/g, '')
          .trim();
        if (!cleanText || cleanText.startsWith('(없음)')) return;
        out.push({ text: cleanText, done: m[1].toLowerCase() === 'x', path: p });
      });
    }
    const seen = new Set();
    return out.filter(x => { const k = x.text.replace(/\s+/g, ' ').toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; });
  }

  window.AIVault = {
    supported: SUPPORTED, opts, saveOpts,
    get state() { return state; }, get name() { return (root && root.name) || opts.name; },
    onChange(f) { listeners.add(f); }, connect, disconnect, saveMeeting, memory, keywords, init,
    saveTodos, readTodos
  };
  init();
})();
