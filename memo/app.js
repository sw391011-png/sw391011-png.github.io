/* ═══════════════════════════════════════════════════════════════
   보이스노트 — 앱 로직
   녹음(MediaRecorder) · 받아쓰기(SpeechRecognition) · 규칙 기반 요약 ·
   항목 선택 저장 · IndexedDB 저장함 · 내보내기/백업
   ═══════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  /* 예상치 못한 오류를 조용히 삼키지 않고 알려 줍니다 */
  window.addEventListener('error', (e) => {
    window.__vnErrors = window.__vnErrors || [];
    window.__vnErrors.push(String((e && e.message) || e));
  });
  window.addEventListener('unhandledrejection', (e) => {
    window.__vnErrors = window.__vnErrors || [];
    window.__vnErrors.push('promise: ' + String((e && e.reason && e.reason.message) || (e && e.reason) || e));
  });

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const ic = (name, extra) => '<svg aria-hidden="true"' + (extra ? ' class="' + extra + '"' : '') + '><use href="#i-' + name + '"></use></svg>';
  const pad = (n) => String(n).padStart(2, '0');
  const uid = () => (crypto && crypto.randomUUID ? crypto.randomUUID() : 'n' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8));
  const escapeHtml = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ── 상태 ─────────────────────────────────────────────── */
  const S = {
    view: 'record',
    mode: 'idle',            // idle | recording | paused | ready
    session: null,           // {id, startedAt, durationMs, lines:[{text,at}], audio:Blob|null, mime}
    analysis: null,
    source: '',
    title: '',
    tags: [],
    includeTranscript: true,
    sel: emptySel(),
    notes: [],
    query: '',
    activeTag: null,
    openId: null,
    draft: null,
  };
  function emptySel() {
    return { headline: false, points: new Set(), todos: new Set(), decisions: new Set(), sentences: new Set(), extra: [] };
  }

  /* ── 토스트 ───────────────────────────────────────────── */
  const toastWrap = $('#toastWrap');
  function toast(msg, kind) {
    const d = document.createElement('div');
    d.className = 'toast' + (kind === 'err' ? ' err' : '');
    d.innerHTML = (kind === 'err' ? ic('warn') : kind === 'ok' ? ic('check') : '') + '<span>' + escapeHtml(msg) + '</span>';
    toastWrap.appendChild(d);
    setTimeout(() => {
      d.style.transition = 'opacity .25s, transform .25s';
      d.style.opacity = '0';
      d.style.transform = 'translateY(6px)';
      setTimeout(() => d.remove(), 260);
    }, kind === 'err' ? 4200 : 2600);
  }

  /* ── 테마 ─────────────────────────────────────────────── */
  function applyTheme(t) {
    document.documentElement.dataset.theme = t;
    $('#themeIcon').innerHTML = '<use href="#i-' + (t === 'dark' ? 'sun' : 'moon') + '"></use>';
    const meta = document.querySelector('meta[name="theme-color"]:not([media])');
    if (meta) meta.setAttribute('content', t === 'dark' ? '#0a0c11' : '#f5f6fa');
    try { localStorage.setItem('vn-theme', t); } catch (_) {}
  }
  (function initTheme() {
    let t = null;
    try { t = localStorage.getItem('vn-theme'); } catch (_) {}
    if (!t) t = window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
    applyTheme(t);
  })();
  $('#btnTheme').addEventListener('click', () => {
    applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
    drawWave();
  });

  /* ── 화면 전환 ────────────────────────────────────────── */
  function setView(v) {
    S.view = v;
    document.body.dataset.view = v;
    $$('.tab').forEach((t) => t.setAttribute('aria-selected', String(t.dataset.tab === v)));
    if (v === 'review') $('#reviewDot').hidden = true;
    if (window.innerWidth < 960) window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
  }
  $$('.tab').forEach((t) => t.addEventListener('click', () => setView(t.dataset.tab)));
  $('#btnNew').addEventListener('click', () => {
    if (S.mode === 'recording' || S.mode === 'paused') { toast('녹음을 먼저 종료해 주세요.', 'err'); return; }
    resetStudio();
    setView('record');
    setTimeout(() => $('#btnRec').focus(), 60);
  });

  /* ═══════════════════════════════════════════════════════
     1. 녹음 + 파형
     ═══════════════════════════════════════════════════════ */
  const Rec = {
    stream: null,
    mr: null,
    ac: null,
    analyser: null,
    buf: null,
    raf: 0,
    levels: new Array(90).fill(0),
    chunks: [],
    elapsed: 0,
    startedAt: 0,
    pauseAccum: 0,
    pauseAt: 0,
    timerId: 0,
    mime: '',
    state: 'idle',
  };

  const waveCanvas = $('#wave');
  const wctx = waveCanvas.getContext('2d');

  function sizeCanvas() {
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    const w = waveCanvas.clientWidth || 320;
    const h = waveCanvas.clientHeight || 84;
    waveCanvas.width = Math.round(w * dpr);
    waveCanvas.height = Math.round(h * dpr);
    wctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawWave();
  }
  window.addEventListener('resize', () => { clearTimeout(sizeCanvas._t); sizeCanvas._t = setTimeout(sizeCanvas, 120); });

  function cssVar(name, fallback) {
    const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return v || fallback;
  }

  function roundedBar(x, y, w, h, r) {
    const rr = Math.min(r, w / 2, Math.abs(h) / 2);
    wctx.beginPath();
    wctx.moveTo(x + rr, y);
    wctx.arcTo(x + w, y, x + w, y + h, rr);
    wctx.arcTo(x + w, y + h, x, y + h, rr);
    wctx.arcTo(x, y + h, x, y, rr);
    wctx.arcTo(x, y, x + w, y, rr);
    wctx.closePath();
    wctx.fill();
  }

  function drawWave() {
    const w = waveCanvas.clientWidth || 320;
    const h = waveCanvas.clientHeight || 84;
    wctx.clearRect(0, 0, w, h);

    const accent = cssVar('--accent', '#6154f0');
    const recCol = cssVar('--rec', '#f43f5e');
    const lineCol = cssVar('--line-strong', '#d3d8e4');
    const live = Rec.state === 'recording';

    // 기준선
    wctx.strokeStyle = lineCol;
    wctx.globalAlpha = 0.5;
    wctx.lineWidth = 1;
    wctx.beginPath();
    wctx.moveTo(0, h / 2);
    wctx.lineTo(w, h / 2);
    wctx.stroke();
    wctx.globalAlpha = 1;

    const gap = 3;
    const n = Math.max(24, Math.floor(w / 6));
    const barW = Math.max(2, (w - gap * (n - 1)) / n);
    let lv = Rec.levels.slice(-n);
    while (lv.length < n) lv.unshift(0);
    if (!live && !lv.some((v) => v > 0.02)) {
      const idle = [0.14, 0.26, 0.44, 0.68, 0.38, 0.58, 0.82, 0.46, 0.3, 0.56, 0.36, 0.2];
      for (let i = 0; i < n; i++) lv[i] = idle[i % idle.length] * 0.55;
    }

    const grad = wctx.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0, live ? recCol : accent);
    grad.addColorStop(0.6, live ? '#ff8a5c' : accent);
    grad.addColorStop(1, '#e05a9b');

    for (let i = 0; i < n; i++) {
      const v = lv[i];
      const bh = Math.max(2.5, v * (h - 16));
      const x = i * (barW + gap);
      const y = (h - bh) / 2;
      wctx.fillStyle = live ? grad : accent;
      wctx.globalAlpha = live ? 0.35 + v * 0.65 : 0.18 + v * 0.2;
      roundedBar(x, y, barW, bh, barW / 2);
    }
    wctx.globalAlpha = 1;
  }

  function currentElapsed() {
    if (Rec.state === 'recording' || Rec.state === 'paused') {
      const now = performance.now();
      const paused = Rec.pauseAccum + (Rec.pauseAt ? now - Rec.pauseAt : 0);
      return Math.max(0, now - Rec.startedAt - paused);
    }
    return Rec.elapsed;
  }

  function fmtTime(ms, withMs) {
    const total = Math.max(0, Math.floor(ms / 1000));
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    const base = h > 0 ? h + ':' + pad(m) + ':' + pad(s) : pad(m) + ':' + pad(s);
    if (!withMs) return base;
    return base + '<span class="ms">.' + String(Math.floor((ms % 1000) / 100)) + '</span>';
  }

  function tick() {
    $('#timer').innerHTML = fmtTime(currentElapsed(), true);
  }

  function startTimer() {
    stopTimer();
    Rec.timerId = setInterval(tick, 100);
    tick();
  }
  function stopTimer() {
    if (Rec.timerId) clearInterval(Rec.timerId);
    Rec.timerId = 0;
  }

  function pickMime() {
    const candidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4', 'audio/aac'];
    if (!window.MediaRecorder) return '';
    for (const m of candidates) {
      try { if (MediaRecorder.isTypeSupported(m)) return m; } catch (_) {}
    }
    return '';
  }

  function setRecUI(state) {
    Rec.state = state;
    S.mode = state === 'recording' ? 'recording' : state === 'paused' ? 'paused' : state === 'ready' ? 'ready' : 'idle';
    const card = $('#recCard');
    const stateEl = $('#recState');
    const txt = $('#recStateText');
    const btnRec = $('#btnRec');
    const btnPause = $('#btnPause');
    const btnRev = $('#btnReview');

    card.classList.toggle('is-recording', state === 'recording');
    stateEl.className = 'rec-state' + (state === 'recording' ? ' on' : state === 'paused' ? ' pause' : '');
    const map = { idle: '녹음 준비', recording: '녹음 중', paused: '일시정지됨', ready: '녹음 완료' };
    txt.textContent = map[state] || '녹음 준비';

    const active = state === 'recording' || state === 'paused';
    btnRec.classList.toggle('on', active);
    btnRec.setAttribute('aria-pressed', String(active));
    btnRec.setAttribute('aria-label', active ? '녹음 종료' : '녹음 시작');
    $('#recLabel').textContent = active ? '종료' : state === 'ready' ? '다시 녹음' : '녹음';
    btnRec.querySelector('.rec-ico').style.borderRadius = active ? '4px' : '';
    btnPause.disabled = !active;
    btnPause.setAttribute('aria-label', state === 'paused' ? '녹음 재개' : '녹음 일시정지');
    $('#pauseIcon').innerHTML = '<use href="#i-' + (state === 'paused' ? 'play' : 'pause') + '"></use>';
    if (btnRev) {
      const has = hasContent();
      btnRev.disabled = active || !has;
      btnRev.title = '내용을 정리합니다';
    }
    $('#recHint').textContent = active
      ? '마이크가 켜져 있어요 · 화면을 닫지 마세요'
      : '마이크는 녹음을 누를 때만 켜져요';
    if (state !== 'recording') drawWave();
  }

  async function startRecording() {
    if (Rec.state === 'recording' || Rec.state === 'paused') return;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      toast('이 브라우저에서는 녹음을 지원하지 않아요. 텍스트로 정리할 수 있습니다.', 'err');
      $('#manualText').focus();
      return;
    }
    if (!window.MediaRecorder) {
      toast('이 브라우저는 녹음을 지원하지 않아요. 텍스트 입력을 이용해 주세요.', 'err');
      return;
    }

    if (!S.session) {
      S.session = { id: uid(), startedAt: Date.now(), durationMs: 0, lines: [], audio: null, mime: '' };
    } else if (Rec.state === 'ready') {
      // 이어서 녹음: 받아쓴 문장은 남기고, 오디오는 새 녹음으로 대체됩니다.
      if (S.session.audio) toast('새로 녹음합니다. 이전 녹음 파일은 새 파일로 바뀌어요.');
      S.session.audio = null;
      S.session.durationMs = 0;
      S.session.lines = S.session.lines || [];
    }

    try {
      Rec.stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
    } catch (err) {
      const name = err && err.name;
      if (name === 'NotAllowedError' || name === 'SecurityError') {
        toast('마이크 권한이 필요해요. 주소창의 자물쇠 아이콘에서 마이크를 허용해 주세요.', 'err');
        $('#recHint').textContent = '마이크 권한이 꺼져 있어요';
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        toast('마이크를 찾지 못했어요. 텍스트 입력으로도 정리할 수 있습니다.', 'err');
      } else {
        toast('마이크를 켜지 못했어요. 잠시 뒤 다시 시도해 주세요.', 'err');
      }
      return;
    }

    try {
      Rec.ac = new (window.AudioContext || window.webkitAudioContext)();
      const src = Rec.ac.createMediaStreamSource(Rec.stream);
      Rec.analyser = Rec.ac.createAnalyser();
      Rec.analyser.fftSize = 1024;
      Rec.analyser.smoothingTimeConstant = 0.72;
      Rec.buf = new Uint8Array(Rec.analyser.fftSize);
      src.connect(Rec.analyser);
    } catch (_) { /* 파형 없이 녹음은 계속 */ }

    const mime = pickMime();
    Rec.mime = mime;
    Rec.chunks = [];
    try {
      Rec.mr = mime ? new MediaRecorder(Rec.stream, { mimeType: mime, audioBitsPerSecond: 96000 }) : new MediaRecorder(Rec.stream);
    } catch (e) {
      try { Rec.mr = new MediaRecorder(Rec.stream); } catch (e2) {
        toast('녹음기를 시작하지 못했어요.', 'err');
        cleanupStream();
        return;
      }
    }
    Rec.mr.ondataavailable = (e) => { if (e.data && e.data.size) Rec.chunks.push(e.data); };
    Rec.mr.onstop = finalizeRecording;
    Rec.mr.onerror = () => toast('녹음 중 오류가 있었어요. 저장된 부분까지 정리할 수 있습니다.', 'err');
    Rec.mr.start(1000);

    Rec.elapsed = 0;
    Rec.startedAt = performance.now();
    Rec.pauseAccum = 0;
    Rec.pauseAt = 0;
    Rec.levels = new Array(90).fill(0);
    setRecUI('recording');
    startTimer();
    loopWave();
    asrWanted = true;
    startASR();
    if (S.session && !S.session.lines.length) S.session.startedAt = Date.now();
    scheduleDraft();
    setView('record');
  }

  function loopWave() {
    if (Rec.state !== 'recording' || !Rec.analyser) return;
    Rec.analyser.getByteTimeDomainData(Rec.buf);
    let sum = 0;
    for (let i = 0; i < Rec.buf.length; i++) {
      const v = (Rec.buf[i] - 128) / 128;
      sum += v * v;
    }
    const rms = Math.sqrt(sum / Rec.buf.length);
    const lvl = Math.min(1, Math.pow(rms, 0.72) * 2.9);
    Rec.levels.push(lvl);
    if (Rec.levels.length > 120) Rec.levels.shift();
    drawWave();
    Rec.raf = requestAnimationFrame(loopWave);
  }

  function pauseRecording() {
    if (Rec.state !== 'recording' || !Rec.mr) return;
    Rec.pauseAt = performance.now();
    try { Rec.mr.pause(); } catch (_) {}
    cancelAnimationFrame(Rec.raf);
    stopTimer();
    tick();
    setRecUI('paused');
    stopASR(false);
    saveDraftNow();
  }

  function resumeRecording() {
    if (Rec.state !== 'paused' || !Rec.mr) return;
    try { Rec.mr.resume(); } catch (_) {}
    if (Rec.pauseAt) { Rec.pauseAccum += performance.now() - Rec.pauseAt; Rec.pauseAt = 0; }
    setRecUI('recording');
    startTimer();
    loopWave();
    asrWanted = true;
    startASR();
    if (Rec.ac && Rec.ac.state === 'suspended') Rec.ac.resume();
  }

  function stopRecording() {
    if (Rec.state !== 'recording' && Rec.state !== 'paused') return;
    Rec.elapsed = currentElapsed();
    S.session && (S.session.durationMs = Math.round(Rec.elapsed));
    try { if (Rec.mr && Rec.mr.state !== 'inactive') Rec.mr.stop(); } catch (_) { finalizeRecording(); }
    stopTimer();
    cancelAnimationFrame(Rec.raf);
    asrWanted = false;
    stopASR(true);
  }

  function finalizeRecording() {
    if (!Rec.elapsed) Rec.elapsed = currentElapsed();
    cleanupStream();
    const mime = Rec.mime || (Rec.chunks[0] && Rec.chunks[0].type) || 'audio/webm';
    const blob = new Blob(Rec.chunks, { type: mime });
    Rec.chunks = [];
    if (S.session && blob.size > 0) {
      S.session.audio = blob;
      S.session.mime = mime;
      S.session.durationMs = Math.round(Rec.elapsed);
    }
    $('#timer').innerHTML = fmtTime(Rec.elapsed, false);
    setRecUI('ready');
    saveDraftNow();
    renderTranscript();

    // 받아쓰기 결과가 있으면 자동으로 정리
    if (S.session && S.session.lines.length) {
      analyzeCurrent(true);
    } else if (blob.size > 0) {
      toast('녹음을 저장했어요. 받아쓰기가 없어 텍스트로 정리해 주세요.');
      $('#manualText').focus({ preventScroll: true });
    }
  }

  function cleanupStream() {
    if (Rec.stream) {
      Rec.stream.getTracks().forEach((t) => t.stop());
      Rec.stream = null;
    }
    if (Rec.ac) {
      try { Rec.ac.close(); } catch (_) {}
      Rec.ac = null;
    }
    Rec.analyser = null;
    Rec.mr = null;
  }

  $('#btnRec').addEventListener('click', () => {
    if (Rec.state === 'recording' || Rec.state === 'paused') stopRecording();
    else startRecording();
  });
  $('#btnPause').addEventListener('click', () => {
    if (Rec.state === 'recording') pauseRecording();
    else if (Rec.state === 'paused') resumeRecording();
  });
  $('#btnReview') && $('#btnReview').addEventListener('click', () => analyzeCurrent(false));

  window.addEventListener('beforeunload', (e) => {
    if (Rec.state === 'recording' || Rec.state === 'paused') {
      e.preventDefault();
      e.returnValue = '';
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && Rec.state === 'recording') scheduleDraft(200);
  });

  /* ═══════════════════════════════════════════════════════
     2. 실시간 받아쓰기
     ═══════════════════════════════════════════════════════ */
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  let asr = null;
  let asrWanted = false;
  let asrRestarts = 0;
  let asrUnsupported = !SR;

  (function initAsrChip() {
    const chip = $('#asrSupportChip');
    if (!SR) {
      chip.textContent = '미지원';
      $('#asrBadge').textContent = '텍스트 입력 사용';
      $('#asrBadge').className = 'badge warn';
      $('#recHint').textContent = '이 브라우저는 받아쓰기가 안 돼요 · 텍스트로 정리하세요';
    } else {
      chip.textContent = '한국어 · 사용 가능';
    }
  })();

  function startASR() {
    if (!SR || !asrWanted) return;
    if (asr) { try { asr.abort(); } catch (_) {} asr = null; }
    try {
      asr = new SR();
    } catch (_) { asrUnsupported = true; return; }
    asr.lang = 'ko-KR';
    asr.continuous = true;
    asr.interimResults = true;
    asr.maxAlternatives = 1;

    asr.onstart = () => {
      asrRestarts = 0;
      setAsrBadge('듣는 중', 'live');
    };
    asr.onresult = (e) => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        const txt = res[0] ? res[0].transcript : '';
        if (res.isFinal) pushLine(txt, currentElapsed());
        else interim += txt;
      }
      const line = $('#interimLine');
      if (line) line.textContent = interim ? interim + '…' : '';
      if (interim) setAsrBadge('듣는 중', 'live');
    };
    asr.onerror = (e) => {
      const err = e.error;
      if (err === 'not-allowed' || err === 'service-not-allowed') {
        asrWanted = false;
        setAsrBadge('권한 필요', 'warn');
        toast('받아쓰기 권한이 꺼져 있어요. 녹음은 계속됩니다.', 'err');
      } else if (err === 'no-speech' || err === 'aborted') {
        /* 무시하고 onend에서 재시작 */
      } else if (err === 'network') {
        setAsrBadge('네트워크 끊김', 'warn');
      }
    };
    asr.onend = () => {
      if (asrWanted && (Rec.state === 'recording')) {
        asrRestarts++;
        const delay = Math.min(1500, 300 + asrRestarts * 150);
        setTimeout(() => { if (asrWanted && Rec.state === 'recording') startASR(); }, delay);
      } else if (!asrWanted) {
        setAsrBadge('대기');
      }
    };
    try { asr.start(); } catch (_) { /* 이미 시작됨 */ }
  }

  function stopASR(final) {
    asrWanted = false;
    if (!asr) return;
    try { asr.onend = null; asr.stop(); } catch (_) {}
    asr = null;
    setAsrBadge(final ? '완료' : '일시정지', final ? 'ok' : '');
  }

  function setAsrBadge(text, kind) {
    const b = $('#asrBadge');
    b.textContent = text;
    b.className = 'badge' + (kind ? ' ' + kind : '');
  }

  function pushLine(text, at) {
    if (!S.session) return;
    const clean = text.trim();
    if (!clean) return;
    const last = S.session.lines[S.session.lines.length - 1];
    if (last && last.text === clean) return;
    S.session.lines.push({ text: clean, at: Math.round(at || currentElapsed()) });
    renderTranscript();
    scheduleDraft();
  }

  function renderTranscript() {
    const box = $('#transcriptLines');
    const lines = S.session ? S.session.lines : [];
    box.innerHTML = lines.map((l) =>
      '<div class="line-item"><span class="t">' + fmtTime(l.at, false) + '</span><span class="txt">' + escapeHtml(l.text) + '</span></div>'
    ).join('');
    $('#transcriptPh').hidden = lines.length > 0;
    const t = $('#transcriptBox');
    if (Rec.state === 'recording' && t.scrollHeight - t.scrollTop - t.clientHeight < 90) {
      t.scrollTop = t.scrollHeight;
    }
    /* 「텍스트로 옮겨 편집」은 받아쓴 내용이 없어도 항상 보여 둔다 */
    const toText = $('#btnToText');
    if (toText) toText.hidden = false;
    const ph = $('#transcriptPh');
    if (ph) ph.hidden = lines.length > 0 || (($('#manualText') || {}).value || '').trim().length > 0;
    setRecUI(Rec.state);
  }

  /* 받아쓴 내용을 편집 가능한 텍스트로 옮깁니다 */
  $('#btnToText').addEventListener('click', () => {
    if (!S.session || !S.session.lines.length) {
      const ta0 = $('#manualText');
      toast('옮길 받아쓴 내용이 없어요. 아래 입력창에 직접 적으면 돼요.');
      if (ta0) ta0.focus();
      return;
    }
    const spoken = S.session.lines.map((l) => l.text).join('\n');
    const ta = $('#manualText');
    ta.value = (ta.value.trim() ? ta.value.trim() + '\n' : '') + spoken;
    S.session.lines = [];
    renderTranscript();
    $('#interimLine').textContent = '';
    ta.focus();
    toast('입력창에서 받아쓴 내용을 고칠 수 있어요');
    scheduleDraft(400);
  });

  /* ═══════════════════════════════════════════════════════
     3. 텍스트 입력 · 샘플 · 정리
     ═══════════════════════════════════════════════════════ */
  const SAMPLES = [
    {
      name: '설비 점검 회의',
      text: `오늘 3번 라인 설비 점검 회의 시작하겠습니다.
지난주 컨베이어 모터에서 진동이 조금 감지됐습니다. 온도는 정상 범위였습니다.
김 대리가 다음 주 수요일까지 진동 측정 데이터를 정리해서 제출해주세요.
PLC 프로그램 백업은 이미 완료했습니다.
부품 교체 비용은 120만원 정도로 예상하고 있습니다. 모터 단가는 8만원으로 확인됐습니다.
부품 교체는 이번 달 말까지 진행하기로 했습니다.
라인 전체 교체는 예산 문제로 보류하기로 했습니다.
이번 주 금요일 오후 3시에 현장 테스트를 진행해야 합니다.
테스트 결과는 제가 정리해서 공유하겠습니다.
안전 교육 일정은 다음 주 월요일 오전 10시로 확정했습니다.
인버터 설정값은 60Hz에서 55Hz로 변경하는 걸로 정리했습니다.
추가로 예비 부품 3개를 미리 구매해 두겠습니다.`,
    },
    {
      name: '블로그 운영 회의',
      text: `이번 주 블로그 운영 방향을 정리해 보겠습니다.
지난주 발행한 글 5편 중 2편만 검색에서 유입이 있었습니다.
제목이 너무 추상적이라는 의견이 있었습니다. 숫자와 구체적인 대상을 넣기로 했습니다.
다음 주 화요일까지 11월 전기요금 계산법 글을 다시 작성해주세요.
애드포스트 수익은 지난달 965원이었습니다. 목표는 이번 달 3천원입니다.
발행 주기는 주 4회 1편으로 유지하기로 했습니다.
사진은 직접 찍은 실사 사진을 넣고, 설명은 친근한 말투로 쓰겠습니다.
키워드는 검색량이 꾸준한 것 위주로 3개를 선정했습니다.
목요일 저녁에 다음 주 키워드 5개를 확정해야 합니다.
모바일에서 글자 크기가 작다는 지적이 있어 본문을 16px로 수정하기로 했습니다.`,
    },
    {
      name: '아이디어 메모',
      text: `퇴근길에 생각난 아이디어를 정리해 둡니다.
요즘 아파트 관리비가 매달 20만원 정도 나오는데 어디서 새는지 모르겠습니다.
전기, 수도, 난방 사용량을 지난달과 비교해서 보여주는 앱이 있으면 좋겠습니다.
기능은 세 가지로 잡았습니다. 첫째 지난달 대비 사용량 비교, 둘째 요금이 오른 이유 한 줄 설명, 셋째 절약 목표 설정입니다.
다음 주 일요일까지 화면 시안 3개를 만들기로 했습니다.
이름은 일단 전기요금체크로 정했습니다.
만들면 이웃 단체 채팅방에 먼저 공유해 보겠습니다.
비용은 서버 없이 만들어서 0원으로 유지하는 게 목표입니다.`,
    },
  ];
  let sampleIdx = 0;

  $('#btnSample').addEventListener('click', () => {
    if (Rec.state === 'recording' || Rec.state === 'paused') { toast('녹음을 먼저 종료해 주세요.', 'err'); return; }
    const s = SAMPLES[sampleIdx % SAMPLES.length];
    sampleIdx++;
    if (!S.session) S.session = { id: uid(), startedAt: Date.now(), durationMs: 0, lines: [], audio: null, mime: '' };
    const ta = $('#manualText');
    ta.value = s.text;
    autoGrow();
    ta.focus();
    ta.selectionStart = ta.selectionEnd = 0;
    ta.scrollTop = 0;
    toast('「' + s.name + '」 샘플을 불러왔어요. 정리하기를 눌러 보세요.');
    scheduleDraft(400);
  });

  function autoGrow() {
    const ta = $('#manualText');
    ta.style.height = 'auto';
    ta.style.height = Math.min(280, Math.max(92, ta.scrollHeight)) + 'px';
  }
  $('#manualText').addEventListener('input', () => {
    if (!S.session) S.session = { id: uid(), startedAt: Date.now(), durationMs: 0, lines: [], audio: null, mime: '' };
    autoGrow();
    const ph = $('#transcriptPh');
    if (ph) ph.hidden = (($('#manualText').value || '').trim().length > 0) || !!(S.session && S.session.lines.length);
    scheduleDraft(900);
    setRecUI(Rec.state);
  });
  $('#manualText').addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); analyzeCurrent(false); }
  });
  $('#btnAnalyze').addEventListener('click', () => analyzeCurrent(false));

  function hasContent() {
    const manual = ($('#manualText').value || '').trim();
    return manual.length > 0 || !!(S.session && S.session.lines.length);
  }

  function sourceText() {
    const manual = ($('#manualText').value || '').trim();
    const spoken = S.session ? S.session.lines.map((l) => l.text).join('\n').trim() : '';
    return manual || spoken;
  }

  /* 요약 문장 → 녹취 줄의 at(초) 시각을 찾아 붙인다 */
  function attachSentenceTimes(a, lines) {
    const norm = (x) => String(x || '').replace(/[\s.,!?~…"'“”‘’()\[\]{}:;·-]/g, '').toLowerCase();
    const times = new Array(a.sentences.length).fill(null);
    if (lines && lines.length) {
      const nl = lines.map((l) => norm(l.text));
      let from = 0;
      a.sentences.forEach((s) => {
        const t = norm(s.text);
        let found = -1;
        for (let k = from; k < nl.length && k < from + 4; k++) {
          const L = nl[k];
          if (L && (t.includes(L) || L.includes(t) || t.includes(L.slice(0, Math.min(8, L.length))))) { found = k; break; }
        }
        if (found < 0) {
          for (let k = 0; k < nl.length; k++) {
            const L = nl[k];
            if (L && (t.includes(L) || L.includes(t))) { found = k; break; }
          }
        }
        if (found >= 0) { times[s.i] = lines[found].at; from = found; }
      });
    }
    a.sentences.forEach((s) => { s.at = times[s.i]; });
    [a.points, a.todos, a.decisions].forEach((arr) => (arr || []).forEach((x) => { x.at = times[x.i] != null ? times[x.i] : null; }));
  }

  let reviewAudioUrl = '';
  function ensureReviewAudio() {
    const au = $('#reviewAudio');
    if (!au || !S.session || !S.session.audio) return null;
    if (!reviewAudioUrl) reviewAudioUrl = URL.createObjectURL(S.session.audio);
    if (au.src !== reviewAudioUrl) au.src = reviewAudioUrl;
    au.hidden = false;
    return au;
  }

  function jumpToSource(kind, id) {
    const a = S.analysis;
    if (!a) return;
    const list = kind === 'point' ? a.points : kind === 'todo' ? a.todos : kind === 'dec' ? a.decisions : a.sentences;
    const item = (list || []).find((x) => x.id === id);
    if (!item || item.at == null) { toast('이 항목은 녹취 시각과 연결되지 않았어요.'); return; }
    const lines = (S.session && S.session.lines) || [];
    let moved = false;
    if (lines.length) {
      let idx = 0, best = Infinity;
      lines.forEach((l, i) => { const d = Math.abs(l.at - item.at); if (d < best) { best = d; idx = i; } });
      if (window.innerWidth < 960) setView('record');
      const nodes = $$('#transcriptLines .line-item');
      nodes.forEach((n, i) => n.classList.toggle('jump-hit', i === idx));
      const target = nodes[idx];
      if (target) target.scrollIntoView({ block: 'center', behavior: reduceMotion ? 'auto' : 'smooth' });
      moved = true;
    } else {
      const ta = $('#manualText');
      const sent = (a.sentences.find((x) => x.i === item.i) || {}).text || item.text || '';
      if (ta && sent) {
        const pos = ta.value.indexOf(sent);
        if (pos >= 0) {
          ta.focus();
          ta.setSelectionRange(pos, pos + sent.length);
          ta.scrollTop = Math.max(0, (ta.scrollHeight - ta.clientHeight) * (pos / Math.max(1, ta.value.length)));
          moved = true;
        }
      }
    }
    const au = ensureReviewAudio();
    if (au) {
      try { au.currentTime = Math.max(0, item.at / 1000); } catch (e) {}
      const pr = au.play();
      if (pr && pr.catch) pr.catch(function () {});
    }
    if (moved || au) toast(fmtTime(item.at, false) + ' 원문 위치로 이동했어요');
    else toast('원문 위치를 찾지 못했어요.');
  }

  function analyzeCurrent(auto) {
    if (Rec.state === 'recording' || Rec.state === 'paused') { toast('녹음을 먼저 종료해 주세요.', 'err'); return; }
    const text = sourceText();
    if (!text) {
      toast('정리할 내용이 없어요. 녹음하거나 메모를 입력해 주세요.', 'err');
      return;
    }
    S.source = text;
    const a = VNSum.analyze(text, { baseDate: S.session ? S.session.startedAt : Date.now() });
    if (!a.sentences.length) {
      toast('문장을 나누지 못했어요. 마침표나 줄바꿈을 넣어 보세요.', 'err');
      return;
    }
    attachSentenceTimes(a, S.session && S.session.lines);
    S.analysis = a;
    S.sel = emptySel();
    S.sel.headline = !!a.headline;
    a.points.forEach((p) => S.sel.points.add(p.id));
    a.todos.forEach((t) => S.sel.todos.add(t.id));
    a.decisions.forEach((d) => S.sel.decisions.add(d.id));
    if (!S.title) S.title = a.headline ? a.headline.slice(0, 40) : defaultTitle();
    if (!S.session) S.session = { id: uid(), startedAt: Date.now(), durationMs: 0, lines: [], audio: null, mime: '' };
    renderReview();
    setView('review');
    $('#reviewDot').hidden = true;
    if (!auto) toast('정리했어요. 남길 항목만 체크하고 저장하세요.', 'ok');
    saveDraftNow();
  }

  function defaultTitle() {
    const d = new Date();
    return (d.getMonth() + 1) + '월 ' + d.getDate() + '일 메모';
  }

  /* ═══════════════════════════════════════════════════════
     4. 정리 화면 렌더링
     ═══════════════════════════════════════════════════════ */
  const reviewBody = $('#reviewBody');
  const reviewEmpty = $('#reviewEmpty');
  reviewBody.addEventListener('change', onOptionChange);

  function renderReview() {
    const a = S.analysis;
    if (!a) { reviewEmpty.hidden = false; reviewBody.hidden = true; renderDraftBanner(); return; }
    reviewEmpty.hidden = true;
    reviewBody.hidden = false;

    const tagSuggest = (a.facts.keywords || []).slice(0, 3);

    reviewBody.innerHTML = `
      <div class="card review-head">
        <label class="sr-only" for="titleInput">노트 제목</label>
        <input id="titleInput" class="title-input" type="text" value="${escapeHtml(S.title)}" placeholder="제목을 입력하세요" maxlength="80">
        <div class="tag-editor" id="tagEditor">
          <div class="chips" id="tagChips"></div>
          <input id="tagInput" class="tag-input" type="text" placeholder="태그 입력 후 Enter" maxlength="20" aria-label="태그 추가">
        </div>
        ${tagSuggest.length ? `<div class="fact-grid" id="tagSuggest" style="margin-top:8px">
          ${tagSuggest.map((k) => `<button type="button" class="fact keyword" data-tag="${escapeHtml(k)}"># ${escapeHtml(k)}</button>`).join('')}
        </div>` : ''}
        <div class="summary-line">
          <span class="lab">한 줄 핵심</span>
          <p>${escapeHtml(a.headline || '요약할 문장이 없습니다')}</p>
        </div>
        <div class="detail-meta" style="margin-top:10px">
          <span>${ic('list')}문장 ${a.sentences.length}개</span>
          <span>${ic('check')}할 일 ${a.todos.length}개</span>
          <span>${ic('cal')}일정 단서 ${(a.facts.date || []).length + (a.facts.time || []).length}개</span>
          ${S.session && S.session.durationMs ? `<span>${ic('clock')}${VNSum.fmtDuration(S.session.durationMs)}</span>` : ''}
        </div>
      </div>

      <div class="review-toolbar">
        <button class="tool-btn" type="button" id="btnSelectAll">전체 선택</button>
        <button class="tool-btn" type="button" id="btnSelectNone">전체 해제</button>
        <span class="spacer"></span>
        <span class="sel-count" id="selCount"></span>
      </div>

      <div id="reviewSections"></div>

      <div class="savebar">
        <label class="switch"><input type="checkbox" id="includeTranscript" ${S.includeTranscript ? 'checked' : ''}> 원문 전체도 함께 저장</label>
        <span class="grow"></span>
        <button class="btn primary large" type="button" id="btnSave">${ic('save')}저장하기</button>
      </div>`;

    renderTagChips();
    renderSections();
    updateSelCount();

    $('#titleInput').addEventListener('input', (e) => { S.title = e.target.value; });
    $('#tagInput').addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ',') {
        e.preventDefault();
        addTag(e.target.value);
        e.target.value = '';
      } else if (e.key === 'Backspace' && !e.target.value && S.tags.length) {
        S.tags.pop(); renderTagChips();
      }
    });
    $('#tagSuggest') && $('#tagSuggest').addEventListener('click', (e) => {
      const b = e.target.closest('[data-tag]');
      if (b) addTag(b.dataset.tag);
    });
    $('#btnSelectAll').addEventListener('click', () => { setAllSelected(true); });
    $('#btnSelectNone').addEventListener('click', () => { setAllSelected(false); });
    $('#includeTranscript').addEventListener('change', (e) => { S.includeTranscript = e.target.checked; });
    $('#btnSave').addEventListener('click', saveNote);
  }

  function renderDraftBanner() {
    if (!reviewEmpty) return;
    const d = S.draft;
    if (!d || (!(d.lines && d.lines.length) && !(d.manual || '').trim())) {
      reviewEmpty.innerHTML = `<svg aria-hidden="true"><use href="#i-sparkle"></use></svg>
        <p><b>아직 정리할 내용이 없어요.</b><br>녹음을 마치거나 메모를 입력한 뒤 <b>정리하기</b>를 누르면<br>핵심·할 일·일정·원문 문장이 자동으로 나뉩니다.</p>`;
      return;
    }
    const when = new Date(d.savedAt || Date.now());
    reviewEmpty.innerHTML = `<svg aria-hidden="true"><use href="#i-note"></use></svg>
      <p><b>작성 중이던 초안이 있어요.</b><br>${when.getMonth() + 1}월 ${when.getDate()}일 ${pad(when.getHours())}:${pad(when.getMinutes())} · ${(d.lines || []).length ? (d.lines.length + '문장 녹취') : '메모'}${d.durationMs ? ' · ' + VNSum.fmtDuration(d.durationMs) : ''}</p>
      <p style="margin-top:12px;display:flex;gap:8px;justify-content:center;flex-wrap:wrap">
        <button class="btn primary" type="button" id="btnDraftResume">이어서 정리</button>
        <button class="btn ghost" type="button" id="btnDraftDrop">버리기</button>
      </p>`;
    const rBtn = $('#btnDraftResume');
    if (rBtn) rBtn.addEventListener('click', restoreDraft);
    const dBtn = $('#btnDraftDrop');
    if (dBtn) dBtn.addEventListener('click', async () => {
      await VNDB.delMeta('draft');
      S.draft = null;
      renderDraftBanner();
      toast('초안을 버렸어요');
    });
  }

  function renderTagChips() {
    const box = $('#tagChips');
    if (!box) return;
    box.innerHTML = S.tags.map((t) =>
      `<span class="chip">#${escapeHtml(t)}<button type="button" aria-label="${escapeHtml(t)} 태그 삭제" data-rm="${escapeHtml(t)}">×</button></span>`
    ).join('');
  }
  reviewBody.addEventListener('click', (e) => {
    const rm = e.target.closest('[data-rm]');
    if (rm) { S.tags = S.tags.filter((t) => t !== rm.dataset.rm); renderTagChips(); }
  });

  function addTag(raw) {
    const t = String(raw || '').replace(/^#/, '').trim().replace(/\s+/g, '');
    if (!t) return;
    if (S.tags.includes(t)) { toast('이미 있는 태그예요'); return; }
    if (S.tags.length >= 8) { toast('태그는 8개까지 넣을 수 있어요'); return; }
    S.tags.push(t);
    renderTagChips();
  }

  function renderSections() {
    const a = S.analysis;
    const host = $('#reviewSections');
    if (!host) return;

    const secWrap = (id, title, count, inner, opts) => `
      <section class="sec" data-sec="${id}">
        <button class="sec-head" type="button" aria-expanded="true" data-toggle="${id}">
          ${ic('chev', 'chev')}
          <h3>${title}</h3>
          <span class="n">${count}</span>
          ${opts && opts.hint ? `<span class="hint">${opts.hint}</span>` : ''}
        </button>
        <div class="sec-body" id="sec-${id}">${inner}</div>
      </section>`;

    /* 결정사항 */
    const dec = a.decisions.map((d) => optionHtml({
      kind: 'dec', id: d.id, text: d.text, checked: S.sel.decisions.has(d.id), at: d.at != null ? d.at : null,
      tags: [`<span class="tag kind-${d.kind === '검토 중' ? '검토중' : d.kind}">${d.kind}</span>`],
    })).join('');

    /* 주요 포인트 */
    const pts = a.points.map((p) => optionHtml({
      kind: 'point', id: p.id, text: p.text, checked: S.sel.points.has(p.id), at: p.at != null ? p.at : null,
      tags: [`<span class="score">중요도 ${p.score}</span>`],
    })).join('');

    /* 할 일 */
    const todos = a.todos.map((t) => optionHtml({
      kind: 'todo', id: t.id, text: t.text, checked: S.sel.todos.has(t.id), at: t.at != null ? t.at : null,
      tags: [
        t.due ? `<span class="tag due">${ic('cal')} ${escapeHtml(t.due)}</span>` : '',
        t.owner ? `<span class="tag">담당 ${escapeHtml(t.owner)}</span>` : '',
        t.confidence === 'mid' ? `<span class="tag">확인 필요</span>` : '',
      ].filter(Boolean),
    })).join('');

    /* 일정·숫자 */
    const f = a.facts || {};
    const factChips = []
      .concat((f.date || []).map((v) => `<span class="fact date"><span class="k">일정</span>${escapeHtml(v)}</span>`))
      .concat((f.time || []).map((v) => `<span class="fact date"><span class="k">시각</span>${escapeHtml(v)}</span>`))
      .concat((f.money || []).map((v) => `<span class="fact money"><span class="k">금액</span>${escapeHtml(v)}</span>`))
      .concat((f.quantity || []).map((v) => `<span class="fact"><span class="k">수량</span>${escapeHtml(v)}</span>`))
      .concat((f.percent || []).map((v) => `<span class="fact"><span class="k">비율</span>${escapeHtml(v)}</span>`))
      .concat((f.technical || []).map((v) => `<span class="fact tech"><span class="k">수치</span>${escapeHtml(v)}</span>`))
      .concat((f.keywords || []).map((v) => `<span class="fact keyword"># ${escapeHtml(v)}</span>`));
    const factBlock = factChips.length
      ? `<div class="fact-grid">${factChips.join('')}</div><p class="modal-note" style="margin-top:8px">일정·숫자는 원문에서 자동으로 뽑은 단서입니다. 저장할 때 위 항목에 함께 담깁니다.</p>`
      : `<p class="modal-note">일정이나 숫자가 보이지 않았어요.</p>`;

    /* 원문 문장 */
    const sents = a.sentences.map((s) => optionHtml({
      kind: 'sentence', id: s.id, text: s.text, checked: S.sel.sentences.has(s.id), at: s.at != null ? s.at : null,
      tags: [], cls: 'sentence',
    })).join('');

    /* 직접 추가 */
    const extras = S.sel.extra.map((x, i) => `
      <div class="opt on" data-extra="${i}">
        <span class="body"><span class="txt">${escapeHtml(x.text)}</span></span>
        <button class="edit" type="button" data-extra-rm="${i}" aria-label="삭제">${ic('close')}</button>
      </div>`).join('');

    host.innerHTML =
      secWrap('dec', '결정사항', a.decisions.length, dec || emptyLine('결정된 내용이 없어요')) +
      secWrap('todo', '할 일', a.todos.length, todos || emptyLine('할 일이 없어요'),
        { hint: '체크한 항목만 저장됩니다' }) +
      secWrap('point', '주요 포인트', a.points.length, pts || emptyLine('포인트가 없어요')) +
      secWrap('fact', '일정 · 숫자 · 키워드', factChips.length, factBlock) +
      secWrap('sentence', '원문 문장', a.sentences.length, sents || emptyLine('문장이 없어요'),
        { hint: '필요한 문장만 골라 저장' }) +
      `<section class="sec">
        <div class="sec-head" style="cursor:default">${ic('plus', 'chev')}<h3>직접 추가</h3><span class="n">${S.sel.extra.length}</span></div>
        <div class="sec-body">
          ${extras}
          <div class="extra-add">
            <input id="extraInput" type="text" placeholder="기억할 내용을 한 줄로 추가" maxlength="140" aria-label="항목 직접 추가">
            <button class="btn ghost" type="button" id="btnExtraAdd">추가</button>
          </div>
        </div>
      </section>`;

    // 원문 문장 섹션은 기본 접힘
    const sentSec = host.querySelector('[data-sec="sentence"]');
    if (sentSec && !S.sentOpen) {
      sentSec.classList.add('collapsed');
      sentSec.querySelector('.sec-head').setAttribute('aria-expanded', 'false');
    }

    // 토글
    $$('.sec-head[data-toggle]', host).forEach((b) => b.addEventListener('click', () => {
      const sec = b.closest('.sec');
      const open = sec.classList.toggle('collapsed');
      b.setAttribute('aria-expanded', String(!open));
      if (b.dataset.toggle === 'sentence') S.sentOpen = !open;
    }));

    // 체크박스 (이벤트는 #reviewSections에 한 번만 등록됨)

    const addBtn = $('#btnExtraAdd');
    const input = $('#extraInput');
    const add = () => {
      const v = (input.value || '').trim();
      if (!v) return;
      S.sel.extra.push({ text: v });
      input.value = '';
      renderSections();
      updateSelCount();
      $('#extraInput').focus();
    };
    if (addBtn) addBtn.addEventListener('click', add);
    if (input) input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } });

    // 직접 추가 삭제
    $$('[data-extra-rm]', host).forEach((b) => b.addEventListener('click', () => {
      S.sel.extra.splice(Number(b.dataset.extraRm), 1);
      renderSections();
      updateSelCount();
    }));

    // 인라인 편집
    $$('.opt .edit[data-edit]', host).forEach((b) => b.addEventListener('click', () => beginEdit(b.closest('.opt'))));

    // 원문 줄·오디오 위치로 점프
    $$('.opt .jump[data-jump]', host).forEach((b) => b.addEventListener('click', (e) => {
      e.preventDefault(); e.stopPropagation();
      const opt = b.closest('.opt');
      if (opt) jumpToSource(opt.dataset.kind, opt.dataset.id);
    }));
  }

  function emptyLine(t) { return `<p class="modal-note" style="padding:4px 2px">${t}</p>`; }

  function optionHtml(o) {
    return `<label class="opt ${o.cls || ''} ${o.checked ? 'on' : ''}" data-kind="${o.kind}" data-id="${o.id}">
      <input type="checkbox" ${o.checked ? 'checked' : ''} aria-label="${escapeHtml(o.text.slice(0, 40))}">
      <span class="body">
        <span class="txt">${escapeHtml(o.text)}</span>
        ${o.tags && o.tags.length ? `<span class="meta">${o.tags.join('')}</span>` : ''}
      </span>
      ${o.at != null ? `<button class="jump" type="button" data-jump aria-label="원문 ${fmtTime(o.at, false)} 위치로 이동" title="원문 ${fmtTime(o.at, false)} 위치로 이동">↪ ${fmtTime(o.at, false)}</button>` : ''}
      <button class="edit" type="button" data-edit aria-label="문장 수정" title="수정">${ic('edit')}</button>
    </label>`;
  }

  function beginEdit(optEl) {
    if (!optEl || optEl.classList.contains('editing')) return;
    const kind = optEl.dataset.kind;
    const id = optEl.dataset.id;
    const txtEl = optEl.querySelector('.txt');
    const original = txtEl.textContent;
    optEl.classList.add('editing');
    const ta = document.createElement('textarea');
    ta.className = 'inline-edit';
    ta.value = original;
    txtEl.after(ta);
    ta.focus();
    ta.setSelectionRange(ta.value.length, ta.value.length);
    const finish = (commit) => {
      if (!ta.isConnected) return;
      const v = ta.value.trim();
      ta.remove();
      optEl.classList.remove('editing');
      if (commit && v && v !== original) {
        applyEdit(kind, id, v);
      }
    };
    ta.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); finish(true); }
      if (e.key === 'Escape') { e.preventDefault(); finish(false); }
    });
    ta.addEventListener('blur', () => finish(true));
  }

  function applyEdit(kind, id, text) {
    const a = S.analysis;
    if (!a) return;
    if (kind === 'point') { const p = a.points.find((x) => x.id === id); if (p) p.text = text; }
    else if (kind === 'todo') { const t = a.todos.find((x) => x.id === id); if (t) t.text = text; }
    else if (kind === 'dec') { const d = a.decisions.find((x) => x.id === id); if (d) d.text = text; }
    else if (kind === 'sentence') {
      const s = a.sentences.find((x) => x.id === id);
      if (s) {
        s.text = text;
        const p = a.points.find((x) => x.id === 'p' + s.i);
        if (p) p.text = text;
      }
    }
    renderSections();
    toast('수정했어요');
  }

  function onOptionChange(e) {
    const cb = e.target;
    if (!(cb instanceof HTMLInputElement) || cb.type !== 'checkbox') return;
    const opt = cb.closest('.opt');
    if (!opt) return;
    const { kind, id } = opt.dataset;
    const set = kind === 'point' ? S.sel.points : kind === 'todo' ? S.sel.todos : kind === 'dec' ? S.sel.decisions : S.sel.sentences;
    if (cb.checked) set.add(id); else set.delete(id);
    opt.classList.toggle('on', cb.checked);
    updateSelCount();
  }

  function setAllSelected(on) {
    const a = S.analysis;
    if (!a) return;
    S.sel.headline = on;
    ['points', 'todos', 'decisions', 'sentences'].forEach((k) => {
      const set = S.sel[k];
      set.clear();
      if (on) a[k === 'points' ? 'points' : k].forEach((x) => set.add(x.id));
    });
    $$('.opt', reviewBody).forEach((el) => {
      const cb = el.querySelector('input[type="checkbox"]');
      if (!cb) return;
      cb.checked = on;
      el.classList.toggle('on', on);
    });
    updateSelCount();
  }

  function selectionCount() {
    return (S.sel.headline ? 1 : 0) + S.sel.points.size + S.sel.todos.size + S.sel.decisions.size + S.sel.sentences.size + S.sel.extra.length;
  }
  function updateSelCount() {
    const el = $('#selCount');
    if (!el) return;
    const n = selectionCount();
    el.textContent = n + '개 선택';
    const btn = $('#btnSave');
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = ic('save') + (n ? '저장하기 · ' + n + '개' : '저장하기');
    }
    const p = $('.summary-line', reviewBody);
    if (p) p.style.opacity = S.sel.headline ? '1' : '.55';
  }

  /* ═══════════════════════════════════════════════════════
     5. 저장
     ═══════════════════════════════════════════════════════ */
  async function saveNote() {
    if (!S.analysis) return;
    const a = S.analysis;
    const sel = S.sel;
    const note = {
      id: (S.session && S.session.id) || uid(),
      title: (S.title || '').trim() || (a.headline ? a.headline.slice(0, 40) : defaultTitle()),
      tags: S.tags.slice(),
      createdAt: (S.session && S.session.startedAt) || Date.now(),
      savedAt: Date.now(),
      durationMs: (S.session && S.session.durationMs) || 0,
      mime: (S.session && S.session.mime) || '',
      audio: (S.session && S.session.audio) || null,
      transcript: S.source || '',
      includeTranscript: !!S.includeTranscript,
      summary: { headline: a.headline, facts: a.facts },
      sel: { headline: !!sel.headline },
      lines: ((S.session && S.session.lines) || []).map((l) => ({ text: l.text, at: l.at })),
      points: a.points.filter((p) => sel.points.has(p.id)).map((p) => ({ text: p.text, at: p.at != null ? p.at : null })),
      todos: a.todos.filter((t) => sel.todos.has(t.id)).map((t) => ({ text: t.text, due: t.due, owner: t.owner, done: false, at: t.at != null ? t.at : null })),
      decisions: a.decisions.filter((d) => sel.decisions.has(d.id)).map((d) => ({ text: d.text, kind: d.kind, at: d.at != null ? d.at : null })),
      pickedSentences: a.sentences.filter((s) => sel.sentences.has(s.id)).map((s) => ({ text: s.text, at: s.at != null ? s.at : null })),
      extra: sel.extra.slice(),
    };

    const btn = $('#btnSave');
    if (btn) { btn.disabled = true; btn.textContent = '저장 중…'; }
    try {
      await VNDB.putNote(note);
      await VNDB.delMeta('draft');
      S.draft = null;
      S.notes = await VNDB.allNotes();
      renderLibrary();
      toast('저장했어요 · 이 기기에 보관됩니다', 'ok');
      resetStudio(true);
      setView('saved');
      setTimeout(() => openNote(note.id), 220);
    } catch (err) {
      console.error(err);
      if (btn) { btn.disabled = false; btn.innerHTML = ic('save') + '저장하기'; }
      toast('저장에 실패했어요: ' + (err && err.message ? err.message : '알 수 없는 오류'), 'err');
    }
  }

  function resetStudio(keepAudio) {
    if (!keepAudio) { /* 오디오도 새로 시작 */ }
    S.session = null;
    S.analysis = null;
    S.source = '';
    S.title = '';
    S.tags = [];
    S.includeTranscript = true;
    S.sel = emptySel();
    $('#manualText').value = '';
    autoGrow();
    $('#transcriptLines').innerHTML = '';
    const rau = $('#reviewAudio');
    if (rau) { rau.pause(); rau.removeAttribute('src'); rau.hidden = true; }
    if (reviewAudioUrl) { try { URL.revokeObjectURL(reviewAudioUrl); } catch (e) {} reviewAudioUrl = ''; }
    $('#interimLine').textContent = '';
    $('#transcriptPh').hidden = false;
    $('#timer').innerHTML = '00:00';
    Rec.elapsed = 0;
    Rec.levels = new Array(90).fill(0);
    setRecUI('idle');
    reviewBody.hidden = true;
    reviewBody.innerHTML = '';
    reviewEmpty.hidden = false;
    renderDraftBanner();
    drawWave();
  }

  /* ═══════════════════════════════════════════════════════
     6. 저장함
     ═══════════════════════════════════════════════════════ */
  function fmtWhen(ts) {
    const d = new Date(ts);
    const now = new Date();
    const sameDay = d.toDateString() === now.toDateString();
    const yest = new Date(now.getTime() - 86400000).toDateString() === d.toDateString();
    const hm = pad(d.getHours()) + ':' + pad(d.getMinutes());
    if (sameDay) return hm;
    if (yest) return '어제 ' + hm;
    if (d.getFullYear() === now.getFullYear()) return (d.getMonth() + 1) + '/' + d.getDate();
    return d.getFullYear().toString().slice(2) + '.' + (d.getMonth() + 1) + '.' + d.getDate();
  }

  function renderLibrary() {
    const list = $('#noteList');
    const q = S.query.trim().toLowerCase();
    let notes = S.notes;
    if (S.activeTag) notes = notes.filter((n) => (n.tags || []).includes(S.activeTag));
    if (q) {
      notes = notes.filter((n) => {
        const hay = [n.title, n.transcript, (n.tags || []).join(' '), (n.points || []).map((p) => p.text).join(' '), (n.todos || []).map((t) => t.text).join(' ')].join(' ').toLowerCase();
        return hay.includes(q);
      });
    }

    $('#noteCount').textContent = String(S.notes.length);
    $('#libEmpty').hidden = S.notes.length > 0;
    $('#libNoResult').hidden = !(S.notes.length > 0 && notes.length === 0);

    list.innerHTML = notes.map((n) => {
      const snippet = (n.sel && n.sel.headline ? n.summary.headline : '') || (n.points && n.points[0] ? n.points[0].text : '') || (n.transcript || '').slice(0, 80);
      const todoN = (n.todos || []).length;
      return `<li>
        <button class="note-item" type="button" data-id="${escapeHtml(n.id)}" aria-label="${escapeHtml(n.title)} 열기">
          <span class="top"><h3>${escapeHtml(n.title || '제목 없음')}</h3><span class="when">${fmtWhen(n.savedAt || n.createdAt)}</span></span>
          <span class="snippet">${escapeHtml(snippet)}</span>
          <span class="foot">
            ${n.durationMs ? `<span class="mini">${ic('clock')}${fmtTime(n.durationMs, false)}</span>` : ''}
            ${todoN ? `<span class="mini">${ic('check')}할 일 ${todoN}</span>` : ''}
            ${(n.tags || []).slice(0, 2).map((t) => `<span class="mini">#${escapeHtml(t)}</span>`).join('')}
          </span>
        </button></li>`;
    }).join('');

    $$('#noteList .note-item').forEach((b) => b.addEventListener('click', () => openNote(b.dataset.id)));
    renderTagBar();
  }

  function renderTagBar() {
    const counts = new Map();
    S.notes.forEach((n) => (n.tags || []).forEach((t) => counts.set(t, (counts.get(t) || 0) + 1)));
    const bar = $('#tagBar');
    const tags = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12);
    bar.innerHTML = tags.map(([t, c]) => `<button type="button" data-tag="${escapeHtml(t)}" aria-pressed="${S.activeTag === t}">#${escapeHtml(t)} ${c}</button>`).join('');
    $$('#tagBar button').forEach((b) => b.addEventListener('click', () => {
      S.activeTag = S.activeTag === b.dataset.tag ? null : b.dataset.tag;
      renderLibrary();
    }));
  }

  $('#searchInput').addEventListener('input', (e) => {
    S.query = e.target.value;
    clearTimeout(S._qT);
    S._qT = setTimeout(renderLibrary, 120);
  });

  /* ═══════════════════════════════════════════════════════
     7. 노트 상세
     ═══════════════════════════════════════════════════════ */
  const noteSheet = $('#noteSheet');
  const sheetBody = $('#sheetBody');

  async function openNote(id) {
    const note = S.notes.find((n) => n.id === id) || await VNDB.getNote(id);
    if (!note) { toast('노트를 찾지 못했어요', 'err'); return; }
    S.openId = note.id;
    $$('#noteList .note-item').forEach((b) => b.classList.toggle('active', b.dataset.id === id));
    renderDetail(note);
    noteSheet.hidden = false;
    document.body.style.overflow = 'hidden';
    history.replaceState(null, '', '#note=' + encodeURIComponent(id));
    setTimeout(() => { const b = $('.sheet-head [data-close]', noteSheet); if (b) b.focus(); }, 80);
  }

  function closeNote() {
    noteSheet.hidden = true;
    document.body.style.overflow = '';
    S.openId = null;
    revokeAudio();
    if (location.hash.startsWith('#note=')) history.replaceState(null, '', location.pathname + location.search);
  }

  function revokeAudio() {
    const au = $('#detailAudio');
    if (au && au.src) { try { URL.revokeObjectURL(au.src); } catch (_) {} }
  }

  function renderDetail(n) {
    $('#sheetTitle').textContent = n.title || '노트';
    const d = new Date(n.createdAt || n.savedAt || Date.now());
    const when = d.getFullYear() + '년 ' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
    const sec = (title, items, render) => {
      if (!items || !items.length) return '';
      return `<div class="detail-sec"><h3>${title}</h3><ul>${items.map(render).join('')}</ul></div>`;
    };
    const atWrap = (x, inner, cls) => {
      if (!(x && x.at != null && n.audio)) return `<li${cls ? ' class="' + cls + '"' : ''}>${inner}</li>`;
      return `<li class="detail-item${cls ? ' ' + cls : ''}" data-at="${Number(x.at)}" tabindex="0" role="button" title="${fmtTime(x.at, false)} 위치로 이동">${inner}<span class="at">↪ ${fmtTime(x.at, false)}</span></li>`;
    };

    sheetBody.innerHTML = `
      <div class="card">
        <h3 class="detail-title" id="detailTitle">${escapeHtml(n.title || '제목 없음')}</h3>
        <div class="detail-meta">
          <span>${ic('clock')}${when}</span>
          ${n.durationMs ? `<span>${ic('mic')}${fmtTime(n.durationMs, false)}</span>` : ''}
          ${n.audio ? `<span>${ic('wave')}${fmtBytes(n.audio.size)}</span>` : ''}
        </div>
        <div class="detail-tags" id="detailTags">${(n.tags || []).map((t) => `<span class="chip">#${escapeHtml(t)}</span>`).join('')}</div>
        ${n.audio ? `<div class="audio-row"><audio id="detailAudio" controls preload="metadata"></audio></div>` : ''}
        <div class="audio-row">
          ${n.audio ? `<button class="btn ghost" type="button" id="btnAudioDl">${ic('download')}오디오 저장</button>` : ''}
          <button class="btn ghost" type="button" id="btnCopyMd">${ic('copy')}마크다운 복사</button>
          <button class="btn ghost" type="button" id="btnDlMd">${ic('download')}.md 저장</button>
          <button class="btn ghost" type="button" id="btnEditNote">${ic('edit')}제목·태그 수정</button>
          <button class="btn danger" type="button" id="btnDeleteNote">${ic('trash')}삭제</button>
        </div>
        <div id="detailEdit" hidden style="margin-top:14px;display:grid;gap:8px">
          <input id="editTitle" class="lib-search" style="padding:10px 12px;border:1px solid var(--line);border-radius:12px;background:var(--surface)" value="${escapeHtml(n.title || '')}" aria-label="제목 수정">
          <input id="editTags" style="padding:10px 12px;border:1px solid var(--line);border-radius:12px;background:var(--surface)" value="${escapeHtml((n.tags || []).join(', '))}" placeholder="태그 (쉼표로 구분)" aria-label="태그 수정">
          <div style="display:flex;gap:8px;justify-content:flex-end">
            <button class="btn ghost" type="button" id="btnEditCancel">취소</button>
            <button class="btn primary" type="button" id="btnEditSave">저장</button>
          </div>
        </div>
      </div>

      ${n.sel && n.sel.headline && n.summary && n.summary.headline ? `<div class="card"><div class="summary-line" style="margin:0"><span class="lab">한 줄 핵심</span><p>${escapeHtml(n.summary.headline)}</p></div></div>` : ''}

      <div class="card">
        ${sec('결정사항', n.decisions, (x) => atWrap(x, `${escapeHtml(x.text)}<span class="m">${escapeHtml(x.kind || '')}</span>`))}
        ${sec('주요 포인트', n.points, (x) => atWrap(x, escapeHtml(x.text)))}
        ${sec('할 일', n.todos, (x) => atWrap(x, `${escapeHtml(x.text)}${x.due ? `<span class="m">· ${escapeHtml(x.due)}</span>` : ''}${x.owner ? `<span class="m">· ${escapeHtml(x.owner)}</span>` : ''}`, x.done ? 'done' : ''))}
        ${sec('원문에서 고른 문장', n.pickedSentences, (x) => atWrap(x, escapeHtml(x.text)))}
        ${sec('직접 추가', n.extra, (x) => `<li>${escapeHtml(x.text)}</li>`)}
        ${factSummary(n)}
        ${(!n.decisions || !n.decisions.length) && (!n.points || !n.points.length) && (!n.todos || !n.todos.length) && (!n.pickedSentences || !n.pickedSentences.length) ? `<p class="modal-note">선택해 저장한 요약 항목이 없어요 · 아래 원문은 그대로 보관되어 있습니다.</p>` : ''}
      </div>

      ${n.transcript ? `<div class="card">
        <details ${n.includeTranscript ? 'open' : ''} id="detailTranscript">
          <summary style="cursor:pointer;font-weight:750;font-size:13.5px;color:var(--ink-2)">전체 녹취 보기 (${(n.transcript || '').length.toLocaleString()}자)</summary>
          ${(n.lines && n.lines.length) ? `<div class="transcript-full tr-lines" style="margin-top:10px">${n.lines.map((l) => `<span class="tr-line" data-at="${Number(l.at)}"><em>${fmtTime(l.at, false)}</em>${escapeHtml(l.text)}</span>`).join('')}</div>` : `<p class="transcript-full" style="margin-top:10px">${escapeHtml(n.transcript)}</p>`}
        </details>
      </div>` : ''}

      <p class="modal-note" style="text-align:center;padding:14px 0">
        ${ic('shield')} 이 노트는 이 브라우저에만 저장되어 있습니다.
      </p>`;

    if (n.audio) {
      const audioEl = $('#detailAudio');
      if (audioEl) {
        const url = URL.createObjectURL(n.audio);
        audioEl.src = url;
      }
    }
    const detailJump = (at) => {
      const audioEl = $('#detailAudio');
      if (audioEl) { try { audioEl.currentTime = Math.max(0, at / 1000); } catch (e) {} const pr = audioEl.play(); if (pr && pr.catch) pr.catch(function () {}); }
      const lines = $$('#sheetBody .tr-line');
      if (lines.length) {
        let best = lines[0], bd = Infinity;
        lines.forEach((el) => { const d = Math.abs(Number(el.dataset.at) - at); if (d < bd) { bd = d; best = el; } });
        lines.forEach((el) => el.classList.toggle('jump-hit', el === best));
        const det = $('#detailTranscript'); if (det && !det.open) det.open = true;
        best.scrollIntoView({ block: 'center', behavior: 'smooth' });
      }
      toast(fmtTime(at, false) + ' 위치로 이동했어요');
    };
    $$('#sheetBody .detail-item[data-at]', sheetBody).forEach((el) => {
      el.addEventListener('click', (ev) => { if (ev.target.closest('button')) return; detailJump(Number(el.dataset.at)); });
      el.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); detailJump(Number(el.dataset.at)); } });
    });

    const md = () => VNSum.selectedToMarkdown(n);
    $('#btnCopyMd').addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(md());
        toast('마크다운을 복사했어요', 'ok');
      } catch (_) {
        const ta = document.createElement('textarea');
        ta.value = md();
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand('copy'); toast('마크다운을 복사했어요', 'ok'); } catch (e) { toast('복사하지 못했어요', 'err'); }
        ta.remove();
      }
    });
    $('#btnDlMd').addEventListener('click', () => {
      downloadBlob(new Blob([md()], { type: 'text/markdown;charset=utf-8' }), safeName(n.title) + '.md');
      toast('마크다운 파일로 저장했어요', 'ok');
    });
    const dlAudio = $('#btnAudioDl');
    if (dlAudio) dlAudio.addEventListener('click', async () => {
      dlAudio.disabled = true;
      dlAudio.innerHTML = ic('download') + '변환 중…';
      try {
        const wav = await toWav(n.audio);
        if (wav) downloadBlob(wav, safeName(n.title) + '.wav');
        else downloadBlob(n.audio, safeName(n.title) + extFor(n.mime || n.audio.type));
        toast('오디오를 저장했어요', 'ok');
      } catch (_) {
        downloadBlob(n.audio, safeName(n.title) + extFor(n.mime || n.audio.type));
        toast('원본 형식으로 저장했어요');
      } finally {
        dlAudio.disabled = false;
        dlAudio.innerHTML = ic('download') + '오디오 저장';
      }
    });

    $('#btnEditNote').addEventListener('click', () => {
      $('#detailEdit').hidden = false;
      $('#editTitle').focus();
    });
    $('#btnEditCancel').addEventListener('click', () => { $('#detailEdit').hidden = true; });
    $('#btnEditSave').addEventListener('click', async () => {
      const t = $('#editTitle').value.trim();
      const tags = $('#editTags').value.split(',').map((x) => x.replace(/^#/, '').trim()).filter(Boolean).slice(0, 8);
      const upd = Object.assign({}, n, { title: t || n.title, tags, updatedAt: Date.now() });
      try {
        await VNDB.putNote(upd);
        S.notes = await VNDB.allNotes();
        renderLibrary();
        renderDetail(upd);
        $('#sheetTitle').textContent = upd.title;
        toast('수정했어요', 'ok');
      } catch (e) { toast('수정에 실패했어요', 'err'); }
    });

    $('#btnDeleteNote').addEventListener('click', async () => {
      if (!confirm('이 노트를 삭제할까요? 녹음과 메모가 함께 지워지며 되돌릴 수 없습니다.')) return;
      try {
        await VNDB.deleteNote(n.id);
        S.notes = await VNDB.allNotes();
        renderLibrary();
        closeNote();
        toast('삭제했어요');
      } catch (e) { toast('삭제하지 못했어요', 'err'); }
    });
  }

  function factSummary(n) {
    const f = (n.summary && n.summary.facts) || {};
    const rows = [];
    if (f.date && f.date.length) rows.push(['일정', f.date.join(', ')]);
    if (f.time && f.time.length) rows.push(['시각', f.time.join(', ')]);
    if (f.money && f.money.length) rows.push(['금액', f.money.join(', ')]);
    if (f.quantity && f.quantity.length) rows.push(['수량', f.quantity.join(', ')]);
    if (f.percent && f.percent.length) rows.push(['비율', f.percent.join(', ')]);
    if (f.technical && f.technical.length) rows.push(['수치', f.technical.join(', ')]);
    if (f.keywords && f.keywords.length) rows.push(['키워드', f.keywords.join(', ')]);
    if (!rows.length) return '';
    return `<div class="detail-sec"><h3>일정 · 숫자</h3><ul>${rows.map(([k, v]) => `<li><b style="color:var(--ink)">${k}</b> · ${escapeHtml(v)}</li>`).join('')}</ul></div>`;
  }

  $$('[data-close]').forEach((b) => b.addEventListener('click', () => {
    const id = b.dataset.close;
    if (id === 'noteSheet') closeNote();
    else if (id === 'dataSheet') closeData();
  }));
  [noteSheet, $('#dataSheet')].forEach((sh) => sh.addEventListener('click', (e) => {
    if (e.target === sh) { if (sh === noteSheet) closeNote(); else closeData(); }
  }));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!noteSheet.hidden) closeNote();
      else if (!$('#dataSheet').hidden) closeData();
    }
    const tag = (e.target.tagName || '').toLowerCase();
    if (e.code === 'Space' && !['input', 'textarea', 'button', 'select'].includes(tag) && e.target.getAttribute('contenteditable') !== 'true') {
      if (!noteSheet.hidden || !$('#dataSheet').hidden) return;
      e.preventDefault();
      if (Rec.state === 'recording' || Rec.state === 'paused') stopRecording();
      else startRecording();
    }
  });

  function fmtBytes(n) {
    if (!n) return '0 B';
    if (n < 1024) return n + ' B';
    if (n < 1024 * 1024) return (n / 1024).toFixed(0) + ' KB';
    return (n / 1024 / 1024).toFixed(1) + ' MB';
  }
  function safeName(t) {
    return (t || '보이스노트').replace(/[\\/:*?"<>|]+/g, ' ').trim().slice(0, 60) || '보이스노트';
  }
  function extFor(mime) {
    if (!mime) return '.webm';
    if (mime.includes('mp4')) return '.m4a';
    if (mime.includes('ogg')) return '.ogg';
    if (mime.includes('wav')) return '.wav';
    return '.webm';
  }
  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 1500);
  }

  /* WAV 변환 (16-bit PCM) */
  async function toWav(blob) {
    if (!blob) return null;
    try {
      const buf = await blob.arrayBuffer();
      const AC = window.AudioContext || window.webkitAudioContext;
      const ctx = new AC();
      const decoded = await ctx.decodeAudioData(buf.slice(0));
      ctx.close();
      const ch = decoded.numberOfChannels;
      const len = decoded.length;
      const sampleRate = decoded.sampleRate;
      const bytesPerSample = 2;
      const blockAlign = ch * bytesPerSample;
      const dataSize = len * blockAlign;
      const out = new ArrayBuffer(44 + dataSize);
      const v = new DataView(out);
      const str = (off, s) => { for (let i = 0; i < s.length; i++) v.setUint8(off + i, s.charCodeAt(i)); };
      str(0, 'RIFF'); v.setUint32(4, 36 + dataSize, true); str(8, 'WAVE');
      str(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true);
      v.setUint16(22, ch, true); v.setUint32(24, sampleRate, true);
      v.setUint32(28, sampleRate * blockAlign, true); v.setUint16(32, blockAlign, true);
      v.setUint16(34, 16, true); str(36, 'data'); v.setUint32(40, dataSize, true);
      const chans = [];
      for (let c = 0; c < ch; c++) chans.push(decoded.getChannelData(c));
      let off = 44;
      for (let i = 0; i < len; i++) {
        for (let c = 0; c < ch; c++) {
          let s = Math.max(-1, Math.min(1, chans[c][i]));
          v.setInt16(off, s < 0 ? s * 0x8000 : s * 0x7fff, true);
          off += 2;
        }
      }
      return new Blob([out], { type: 'audio/wav' });
    } catch (_) {
      return null;
    }
  }

  /* ═══════════════════════════════════════════════════════
     8. 데이터 관리 (용량·백업·복원)
     ═══════════════════════════════════════════════════════ */
  const dataSheet = $('#dataSheet');
  function closeData() {
    dataSheet.hidden = true;
    document.body.style.overflow = '';
  }
  $('#btnData').addEventListener('click', openData);

  async function openData() {
    dataSheet.hidden = false;
    document.body.style.overflow = 'hidden';
    const body = $('#dataBody');
    body.innerHTML = `<div class="card"><p class="modal-note">불러오는 중…</p></div>`;
    const est = await VNDB.estimate();
    const audioSize = S.notes.reduce((a, n) => a + (n.audio ? n.audio.size : 0), 0);
    const pct = est && est.quota ? Math.min(100, (est.usage / est.quota) * 100) : 0;
    body.innerHTML = `
      <div class="card">
        <div class="card-head"><h2>${ic('db')}저장 공간</h2><span class="badge">이 기기</span></div>
        <div class="storage-bar"><span style="width:${pct.toFixed(1)}%"></span></div>
        <p class="modal-note">사용 ${est ? fmtBytes(est.usage) : '확인 불가'}${est && est.quota ? ' / 허용 ' + fmtBytes(est.quota) : ''}</p>
        <div class="kv"><span>저장한 노트</span><b>${S.notes.length}개</b></div>
        <div class="kv"><span>오디오 용량</span><b>${fmtBytes(audioSize)}</b></div>
        <div class="kv"><span>백업 파일 크기(예상)</span><b>${fmtBytes(Math.round(audioSize * 1.37 + S.notes.length * 900))}</b></div>
      </div>

      <div class="card">
        <div class="card-head"><h2>${ic('save')}백업과 복원</h2></div>
        <p class="modal-note" style="margin-bottom:10px">녹음 파일과 노트를 JSON 한 파일로 내려받습니다. 다른 기기나 브라우저로 옮길 때 사용하세요. 복원 시 기존 노트와 같은 ID는 덮어쓰지 않고 복사본으로 추가됩니다. 백업 파일에는 녹음·텍스트가 포함되므로 안전하게 보관하세요.</p>
        <div class="action-grid">
          <button class="btn primary" type="button" id="btnBackup">${ic('download')}전체 백업</button>
          <button class="btn" type="button" id="btnRestore">${ic('upload')}백업 복원</button>
        </div>
      </div>

      <div class="card">
        <div class="card-head"><h2>${ic('shield')}개인정보</h2></div>
        <p class="modal-note">
          녹음 파일, 받아쓰기, 요약, 저장한 노트는 <b>이 브라우저(IndexedDB)에만</b> 저장되며 서버로 보내지 않습니다.
          다만 받아쓰기는 브라우저의 음성 인식 기능을 사용하므로, 브라우저·운영체제에 따라 음성이 인식 서비스로 전송될 수 있습니다.
          민감한 내용은 받아쓰기를 끄고 텍스트로 정리하거나, 녹음만 남기세요.
        </p>
      </div>

      <div class="card">
        <div class="card-head"><h2>${ic('plus')}홈 화면에 앱처럼 추가</h2></div>
        <p class="modal-note">
          안드로이드 Chrome: 오른쪽 위 ⋮ → <b>홈 화면에 추가</b><br>
          아이폰 Safari: 공유 → <b>홈 화면에 추가</b><br>
          설치하면 주소창 없이 전체 화면으로 열리고, 한 번 연 뒤에는 오프라인에서도 화면이 열립니다.
        </p>
      </div>

      <div class="card">
        <div class="card-head"><h2>${ic('warn')}전체 삭제</h2></div>
        <p class="modal-note" style="margin-bottom:10px">모든 노트와 녹음이 이 기기에서 지워집니다. 되돌릴 수 없으니 먼저 백업하세요.</p>
        <button class="btn danger" type="button" id="btnWipe">${ic('trash')}모든 노트 삭제</button>
      </div>

      <p class="modal-note" style="text-align:center;padding:6px 0">보이스노트 v1.0.9 · 서버 없이 동작하는 무료 도구</p>
    `;

    $('#btnBackup').addEventListener('click', async () => {
      const btn = $('#btnBackup');
      btn.disabled = true;
      try {
        const data = await VNDB.exportJSON((d, total) => { btn.innerHTML = ic('download') + `백업 중 ${d}/${total}`; });
        const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
        const d = new Date();
        downloadBlob(blob, '보이스노트-백업-' + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + '.json');
        toast('백업 파일을 내려받았어요', 'ok');
      } catch (e) {
        console.error(e);
        toast('백업에 실패했어요', 'err');
      } finally {
        btn.disabled = false;
        btn.innerHTML = ic('download') + '전체 백업';
      }
    });

    $('#btnRestore').addEventListener('click', () => $('#importFile').click());
    $('#btnWipe').addEventListener('click', async () => {
      if (!confirm('모든 노트와 녹음을 이 기기에서 삭제할까요? 되돌릴 수 없습니다.')) return;
      await VNDB.clearNotes();
      S.notes = [];
      renderLibrary();
      closeData();
      toast('모든 노트를 삭제했어요');
    });
  }

  $('#importFile').addEventListener('change', async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const json = JSON.parse(text);
      const res = await VNDB.importJSON(json);
      S.notes = await VNDB.allNotes();
      renderLibrary();
      closeData();
      toast(res.total ? res.total + '개 복원 · 새 노트 ' + res.added + '개, 복사본 ' + res.updated + '개' : '복원할 노트가 없어요', 'ok');
    } catch (err) {
      console.error(err);
      toast('복원하지 못했어요: ' + (err && err.message ? err.message : '파일을 확인해 주세요'), 'err');
    }
  });

  /* ═══════════════════════════════════════════════════════
     9. 초안 자동 저장
     ═══════════════════════════════════════════════════════ */
  let draftTimer = 0;
  function scheduleDraft(delay) {
    clearTimeout(draftTimer);
    draftTimer = setTimeout(saveDraftNow, delay || 2500);
  }
  async function saveDraftNow() {
    try {
      const manual = ($('#manualText') || {}).value || '';
      if (!S.session && !manual.trim()) return;
      const draft = {
        savedAt: Date.now(),
        startedAt: S.session ? S.session.startedAt : Date.now(),
        durationMs: S.session ? Math.round(S.session.durationMs || Rec.elapsed) : 0,
        lines: S.session ? S.session.lines : [],
        manual,
        audio: S.session ? S.session.audio : null,
        mime: S.session ? S.session.mime : '',
      };
      if (!draft.lines.length && !draft.manual.trim() && !draft.audio) return;
      await VNDB.setMeta('draft', draft);
      S.draft = draft;
    } catch (_) { /* 초안 저장 실패는 조용히 */ }
  }

  async function restoreDraft() {
    const d = S.draft;
    if (!d) return;
    S.session = {
      id: uid(),
      startedAt: d.startedAt || Date.now(),
      durationMs: d.durationMs || 0,
      lines: d.lines || [],
      audio: d.audio || null,
      mime: d.mime || '',
    };
    Rec.elapsed = d.durationMs || 0;
    $('#manualText').value = d.manual || (d.lines || []).map((l) => l.text).join('\n');
    autoGrow();
    renderTranscript();
    $('#timer').innerHTML = fmtTime(Rec.elapsed, false);
    setRecUI(d.audio ? 'ready' : 'idle');
    if ((d.lines && d.lines.length) || ($('#manualText').value || '').trim()) analyzeCurrent(true);
    else { setView('record'); toast('초안을 불러왔어요'); }
  }

  /* ═══════════════════════════════════════════════════════
     10. 시작
     ═══════════════════════════════════════════════════════ */
  async function boot() {
    sizeCanvas();
    setRecUI('idle');
    renderTranscript();
    try {
      S.notes = await VNDB.allNotes();
      renderLibrary();
      VNDB.persist();
    } catch (e) {
      console.error(e);
      toast('저장소를 열지 못했어요. 시크릿 모드에서는 저장이 제한될 수 있습니다.', 'err');
    }
    try {
      S.draft = await VNDB.getMeta('draft');
      renderDraftBanner();
    } catch (_) {}

    // 딥링크 #note=id / #review
    const h = decodeURIComponent(location.hash || '');
    if (h.startsWith('#note=')) openNote(h.slice(6));
    else if (S.draft) { setView('record'); }

    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js').catch(() => {});
      });
    }
  }

  boot();

  /* 디버그용 (테스트 자동화에서 사용) */
  window.__vn = { S, Rec, analyzeCurrent, renderReview, saveNote, VNSum, VNDB };
})();
