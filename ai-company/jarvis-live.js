/* AI 회사 v78 — 🎧 자비스 실시간 통화 (Google Gemini Live API).
   들은 말 → 글 → Gemini → 읽기의 세 단계를 거치지 않고, 마이크 소리를 그대로 보내고 Gemini의 목소리를 그대로 듣는다.
   · 마이크: 16kHz 16비트 PCM으로 줄여 0.1초마다 realtimeInput.audio로 보낸다(에코 제거·잡음 억제 켬).
   · 답: serverContent.modelTurn의 오디오(보통 24kHz PCM)를 이어서 재생한다.
   · 끼어들기: 사장님이 말하면 서버가 interrupted를 보내고, 그 즉시 재생 중인 소리를 모두 멈춘다.
   · 받아쓰기: inputTranscription/outputTranscription을 모아 한 턴이 끝나면 화면에 남긴다.
   · 모델: 이 키로 쓸 수 있는 Live 모델을 Google 모델 목록(bidiGenerateContent)에서 찾고, 없으면 기본 이름을 쓴다.
     연결이 열리기 전에 닫히면 다음 모델 → 설정을 줄여 다시 시도한다.
   · 이어 가기: sessionResumption 손잡이를 받아 두었다가, 서버가 goAway로 끊거나 연결이 끊기면 최대 3번 이어서 연결한다.
   · 키: 사장님 브라우저에서 Google로 바로 연결한다(키는 wss 주소의 key로 TLS 안에서만 간다). 서버가 없어 1회용 토큰은 쓸 수 없다.
   이 파일은 화면을 모른다. app.js가 콜백으로 화면·확인 카드·이동을 맡는다. */
(function (root) {
  'use strict';
  var WS_URL = 'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent';
  var LIST_URL = 'https://generativelanguage.googleapis.com/v1beta/models?pageSize=200';
  var DEFAULT_MODELS = ['gemini-3.8-live', 'gemini-3.1-flash-live-preview'];
  var IN_RATE = 16000, CHUNK_SAMPLES = 1600, SETUP_WAIT_MS = 12000, MAX_RESUME = 3;

  function versionOf(name) { var m = /gemini-(\d+(?:\.\d+)?)/.exec(String(name || '')); return m ? parseFloat(m[1]) : 0; }
  /* bidiGenerateContent를 지원하는 모델 중 live/native-audio 이름을 앞에, 버전 높은 순 */
  function pickLiveModels(list) {
    return (list || []).filter(function (m) {
      var methods = (m && (m.methods || m.supportedGenerationMethods)) || [];
      return methods.indexOf('bidiGenerateContent') >= 0;
    }).map(function (m) { return String(m.name || '').replace(/^models\//, ''); })
      .filter(function (n) { return /^gemini-[\w.\-]+$/.test(n); })
      .sort(function (a, b) {
        var la = /live|native-audio/.test(a) ? 1 : 0, lb = /live|native-audio/.test(b) ? 1 : 0;
        if (la !== lb) return lb - la;
        var d = versionOf(b) - versionOf(a); if (d) return d;
        return (/preview|exp/.test(a) ? 1 : 0) - (/preview|exp/.test(b) ? 1 : 0);
      }).slice(0, 4);
  }
  function modelOrder(found) {
    var out = [];
    (found || []).concat(DEFAULT_MODELS).forEach(function (m) { if (m && out.indexOf(m) < 0) out.push(m); });
    return out;
  }

  function b64FromBytes(u8) {
    var s = '', CH = 0x8000;
    for (var i = 0; i < u8.length; i += CH) s += String.fromCharCode.apply(null, u8.subarray(i, i + CH));
    return root.btoa ? root.btoa(s) : btoa(s);
  }
  function bytesFromB64(b64) {
    var bin = (root.atob ? root.atob : atob)(String(b64 || '')), u8 = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    return u8;
  }
  /* 마이크 소리(보통 48kHz float)를 16kHz 16비트로 — 구간 평균으로 줄인다 */
  function downsampleTo16k(f32, inRate) {
    inRate = inRate || IN_RATE;
    var ratio = inRate / IN_RATE, outLen = Math.floor(f32.length / ratio), out = new Int16Array(outLen);
    for (var i = 0; i < outLen; i++) {
      var a = Math.floor(i * ratio), b = Math.max(a + 1, Math.floor((i + 1) * ratio)), sum = 0, n = 0;
      for (var j = a; j < b && j < f32.length; j++) { sum += f32[j]; n++; }
      var v = n ? sum / n : 0; v = v < -1 ? -1 : v > 1 ? 1 : v;
      out[i] = v < 0 ? Math.round(v * 32768) : Math.round(v * 32767);
    }
    return out;
  }
  function pcm16ToFloat(u8) {
    var n = Math.floor(u8.length / 2), out = new Float32Array(n);
    for (var i = 0; i < n; i++) { var v = u8[2 * i] | (u8[2 * i + 1] << 8); if (v & 0x8000) v -= 0x10000; out[i] = v / 32768; }
    return out;
  }
  function rateOf(mime) { var m = /rate=(\d+)/.exec(String(mime || '')); return m ? Number(m[1]) || 24000 : 24000; }

  var WORKLET = 'class P extends AudioWorkletProcessor{process(i){var c=i[0]&&i[0][0];if(c)this.port.postMessage(c.slice(0));return true;}}registerProcessor("aico-live-mic",P);';

  /* opts: key, models[], systemText, voice, tools[], bargeIn(bool), onState(state,info), onUserText(t), onModelText(t),
           onTurn({user,model}), onToolCall(call)→Promise(result), onError(err, {beforeLive}), deps{WebSocket,AudioContext,getUserMedia,fetch,setTimeout,clearTimeout} */
  function createSession(opts) {
    opts = opts || {};
    var d = opts.deps || {};
    var WS = d.WebSocket || root.WebSocket;
    var AC = d.AudioContext || root.AudioContext || root.webkitAudioContext;
    var gum = d.getUserMedia || function (c) { var nav = root.navigator || (typeof navigator !== 'undefined' ? navigator : null); if (!nav || !nav.mediaDevices || !nav.mediaDevices.getUserMedia) { var e = new Error('이 브라우저는 마이크를 쓸 수 없어요.'); e.code = 'unsupported'; throw e; } return nav.mediaDevices.getUserMedia(c); };
    var doFetch = d.fetch || (root.fetch && root.fetch.bind(root));
    var later = d.setTimeout || setTimeout, cancel = d.clearTimeout || clearTimeout;
    var S = { state: 'idle', ws: null, ctx: null, stream: null, src: null, node: null, sink: null, pend: [], pendLen: 0,
      sources: [], playHead: 0, userText: '', modelText: '', models: [], mi: 0, lite: false, handle: '', resumes: 0,
      stopped: false, everLive: false, setupTimer: null, model: '' };
    function setState(st, info) { S.state = st; if (opts.onState) try { opts.onState(st, info || {}); } catch (e) {} }
    function fail(err, beforeLive) { if (S.stopped) return; stopAll(); setState('error', { message: err && err.message }); if (opts.onError) try { opts.onError(err, { beforeLive: !!beforeLive }); } catch (e) {} }

    function speaking() { return !!(S.ctx && S.playHead > (S.ctx.currentTime || 0) + 0.02); }
    function sendAudio(i16) {
      if (S.state !== 'live' || !S.ws || S.ws.readyState !== 1) return;
      if (opts.bargeIn === false && speaking()) return;   /* 끼어들기를 끈 경우: 자비스가 말하는 동안 마이크를 보내지 않는다 */
      S.ws.send(JSON.stringify({ realtimeInput: { audio: { data: b64FromBytes(new Uint8Array(i16.buffer, i16.byteOffset, i16.byteLength)), mimeType: 'audio/pcm;rate=16000' } } }));
    }
    function onMic(f32) {
      var i16 = downsampleTo16k(f32, S.ctx ? S.ctx.sampleRate : IN_RATE);
      S.pend.push(i16); S.pendLen += i16.length;
      if (S.pendLen < CHUNK_SAMPLES) return;
      var all = new Int16Array(S.pendLen), o = 0;
      S.pend.forEach(function (p) { all.set(p, o); o += p.length; });
      S.pend = []; S.pendLen = 0;
      sendAudio(all);
    }
    function startMic() {
      return new Promise(function (r) { r(gum({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } })); }).then(function (stream) {
        S.stream = stream;
        if (!S.ctx) S.ctx = new AC();
        try { if (S.ctx.state === 'suspended' && S.ctx.resume) S.ctx.resume(); } catch (e) {}
        S.src = S.ctx.createMediaStreamSource(stream);
        var useWorklet = !!(S.ctx.audioWorklet && root.Blob && root.URL && root.URL.createObjectURL && root.AudioWorkletNode);
        if (useWorklet) {
          var url = root.URL.createObjectURL(new root.Blob([WORKLET], { type: 'application/javascript' }));
          return S.ctx.audioWorklet.addModule(url).then(function () {
            S.node = new root.AudioWorkletNode(S.ctx, 'aico-live-mic');
            S.node.port.onmessage = function (ev) { onMic(ev.data); };
            S.src.connect(S.node);
          }, function () { useWorklet = false; return scriptNode(); });
        }
        return scriptNode();
      });
    }
    function scriptNode() {
      var n = S.ctx.createScriptProcessor(4096, 1, 1);
      n.onaudioprocess = function (ev) { onMic(ev.inputBuffer.getChannelData(0)); };
      S.src.connect(n);
      S.sink = S.ctx.createGain ? S.ctx.createGain() : null;
      if (S.sink) { S.sink.gain.value = 0; n.connect(S.sink); S.sink.connect(S.ctx.destination); } else n.connect(S.ctx.destination);
      S.node = n;
    }
    function play(inline) {
      if (!S.ctx) return;
      var f = pcm16ToFloat(bytesFromB64(inline.data)), rate = rateOf(inline.mimeType);
      if (!f.length) return;
      var buf = S.ctx.createBuffer(1, f.length, rate);
      buf.getChannelData(0).set(f);
      var src = S.ctx.createBufferSource(); src.buffer = buf; src.connect(S.ctx.destination);
      var now = S.ctx.currentTime || 0, at = Math.max(now + 0.02, S.playHead || 0);
      src.onended = function () { var k = S.sources.indexOf(src); if (k >= 0) S.sources.splice(k, 1); if (!S.sources.length && S.state === 'live') setState('live', { speaking: false }); };
      S.sources.push(src); src.start(at); S.playHead = at + f.length / rate;
      setState('live', { speaking: true });
    }
    function hush() {
      S.sources.splice(0).forEach(function (s) { try { s.onended = null; s.stop(); } catch (e) {} });
      S.playHead = S.ctx ? (S.ctx.currentTime || 0) : 0;
    }
    function setupMsg() {
      var gen = { responseModalities: ['AUDIO'] };
      if (!S.lite && opts.voice) gen.speechConfig = { voiceConfig: { prebuiltVoiceConfig: { voiceName: opts.voice } } };
      var setup = { model: 'models/' + S.model, generationConfig: gen };
      if (opts.systemText) setup.systemInstruction = { parts: [{ text: String(opts.systemText) }] };
      if (!S.lite) {
        setup.inputAudioTranscription = {}; setup.outputAudioTranscription = {};
        if (opts.tools && opts.tools.length) setup.tools = [{ functionDeclarations: opts.tools }];
        setup.sessionResumption = S.handle ? { handle: S.handle } : {};
      }
      return { setup: setup };
    }
    function textOf(data) {
      if (typeof data === 'string') return Promise.resolve(data);
      if (data && typeof data.text === 'function') return data.text();
      if (data && (data instanceof ArrayBuffer || data.byteLength != null)) { try { return Promise.resolve(new TextDecoder().decode(data)); } catch (e) {} }
      return Promise.resolve(String(data || ''));
    }
    function flushTurn() {
      var u = S.userText.trim(), m = S.modelText.trim();
      S.userText = ''; S.modelText = '';
      if ((u || m) && opts.onTurn) try { opts.onTurn({ user: u, model: m }); } catch (e) {}
    }
    function handle(msg) {
      if (!msg || S.stopped) return;
      if (msg.setupComplete) {
        if (S.setupTimer) { cancel(S.setupTimer); S.setupTimer = null; }
        var first = !S.everLive; S.everLive = true; S.liveAt = Date.now();
        setState('live', { model: S.model, resumed: !first, speaking: false });
        return;
      }
      if (msg.sessionResumptionUpdate && msg.sessionResumptionUpdate.newHandle) S.handle = String(msg.sessionResumptionUpdate.newHandle);
      if (msg.goAway) { setState('live', { goAway: true }); reconnect(); return; }
      var sc = msg.serverContent;
      if (sc) {
        if (sc.interrupted) { hush(); flushTurn(); setState('live', { speaking: false, interrupted: true }); }
        if (sc.inputTranscription && sc.inputTranscription.text) { S.userText += sc.inputTranscription.text; if (opts.onUserText) try { opts.onUserText(S.userText); } catch (e) {} }
        if (sc.outputTranscription && sc.outputTranscription.text) { S.modelText += sc.outputTranscription.text; if (opts.onModelText) try { opts.onModelText(S.modelText); } catch (e) {} }
        var parts = (sc.modelTurn && sc.modelTurn.parts) || [];
        parts.forEach(function (p) { if (p && p.inlineData && p.inlineData.data && /audio/.test(String(p.inlineData.mimeType || 'audio'))) play(p.inlineData); });
        if (sc.turnComplete) flushTurn();
      }
      if (msg.toolCall && msg.toolCall.functionCalls) {
        msg.toolCall.functionCalls.forEach(function (fc) {
          Promise.resolve(opts.onToolCall ? opts.onToolCall(fc) : { error: '지원하지 않는 기능이에요.' }).then(function (res) { return res; }, function (e) { return { error: String((e && e.message) || e) }; })
            .then(function (res) {
              if (!S.ws || S.ws.readyState !== 1) return;
              var resp = res && res.error ? { error: res.error } : { result: res == null ? {} : res };
              S.ws.send(JSON.stringify({ toolResponse: { functionResponses: [{ name: fc.name, id: fc.id, response: resp }] } }));
            });
        });
      }
    }
    function open() {
      if (S.stopped) return;
      var ws;
      try { ws = new WS(WS_URL + '?key=' + encodeURIComponent(opts.key)); } catch (e) { fail(e, !S.everLive); return; }
      S.ws = ws;
      var opened = false, gotSetup = false;
      ws.onopen = function () {
        if (S.ws !== ws) return; opened = true;
        ws.send(JSON.stringify(setupMsg()));
        S.setupTimer = later(function () { if (S.ws === ws && S.state !== 'live') { try { ws.close(); } catch (e) {} } }, SETUP_WAIT_MS);
      };
      ws.onmessage = function (ev) {
        if (S.ws !== ws) return;
        textOf(ev.data).then(function (t) { var j = null; try { j = JSON.parse(t); } catch (e) { return; } if (j && j.setupComplete) gotSetup = true; handle(j); });
      };
      ws.onerror = function () {};
      ws.onclose = function (ev) {
        if (S.ws !== ws || S.stopped) return;
        if (S.setupTimer) { cancel(S.setupTimer); S.setupTimer = null; }
        var reason = String((ev && ev.reason) || ''), code = ev && ev.code;
        if (!gotSetup && !S.everLive) {
          /* 열리기 전에 닫힘: 키 문제면 바로 알리고, 아니면 설정을 줄여 보고 → 다음 모델 */
          if (/api[_ ]?key|API_KEY_INVALID|unregistered callers|permission/i.test(reason)) { var ek = new Error('Gemini 키를 Live에서 쓸 수 없어요. ' + reason); ek.code = 'key'; fail(ek, true); return; }
          if (opened && !S.lite && !/not found|not supported|unknown model|invalid model/i.test(reason)) { S.lite = true; setState('connecting', { model: S.model, lite: true }); open(); return; }
          S.lite = false; S.mi++;
          if (S.mi < S.models.length) { S.model = S.models[S.mi]; setState('connecting', { model: S.model }); open(); return; }
          var e2 = new Error(reason || ('Live 연결이 열리지 않았어요(코드 ' + (code || '?') + ').')); e2.code = /quota|RESOURCE_EXHAUSTED|limit/i.test(reason) ? 'quota' : 'connect'; fail(e2, true); return;
        }
        reconnect(reason);
      };
    }
    function reconnect(reason) {
      if (S.stopped) return;
      if (S.liveAt && Date.now() - S.liveAt > 60000) S.resumes = 0;   /* 1분 넘게 잘 이어졌으면 새로 센다 */
      if (S.resumes >= MAX_RESUME) { var e = new Error(reason || 'Live 연결이 끊겼어요.'); e.code = 'dropped'; fail(e, false); return; }
      S.resumes++;
      var old = S.ws; S.ws = null; try { if (old && old.readyState <= 1) old.close(); } catch (e) {}
      hush(); flushTurn();
      setState('reconnecting', { attempt: S.resumes });
      later(open, 400 * S.resumes);
    }
    function listModels() {
      if (opts.models && opts.models.length) return Promise.resolve(opts.models.slice());
      if (!doFetch) return Promise.resolve(modelOrder([]));
      return Promise.resolve(doFetch(LIST_URL, { headers: { 'x-goog-api-key': opts.key }, cache: 'no-store' })).then(function (res) {
        return res && res.ok ? res.json() : null;
      }).then(function (data) {
        var found = pickLiveModels(((data && data.models) || []).map(function (m) { return { name: m.name, methods: m.supportedGenerationMethods || [] }; }));
        if (opts.onModels) try { opts.onModels(found); } catch (e) {}
        return modelOrder(found.length ? found : (opts.found || []));
      }, function () { return modelOrder(opts.found || []); });
    }
    function stopAll() {
      if (S.setupTimer) { cancel(S.setupTimer); S.setupTimer = null; }
      var ws = S.ws; S.ws = null; try { if (ws && ws.readyState <= 1) ws.close(1000, 'bye'); } catch (e) {}
      hush();
      try { if (S.node) { S.node.disconnect(); if (S.node.port) S.node.port.onmessage = null; S.node.onaudioprocess = null; } } catch (e) {}
      try { if (S.src) S.src.disconnect(); } catch (e) {}
      try { if (S.sink) S.sink.disconnect(); } catch (e) {}
      try { if (S.stream) S.stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {}
      S.node = S.src = S.sink = S.stream = null; S.pend = []; S.pendLen = 0;
    }
    var api = {
      start: function () {
        if (!opts.key) { var e = new Error('Gemini 키가 없어요.'); e.code = 'no_key'; fail(e, true); return Promise.resolve(false); }
        if (!WS || !AC) { var e2 = new Error('이 브라우저는 실시간 통화를 지원하지 않아요.'); e2.code = 'unsupported'; fail(e2, true); return Promise.resolve(false); }
        S.stopped = false;
        try { if (!S.ctx) S.ctx = new AC(); if (S.ctx.state === 'suspended' && S.ctx.resume) S.ctx.resume(); } catch (e3) {}   /* 버튼 손짓 안에서 소리 장치를 깨운다 */
        setState('connecting', {});
        return startMic().then(function () { return listModels(); }).then(function (models) {
          if (S.stopped) return false;
          S.models = models; S.mi = 0; S.model = models[0];
          setState('connecting', { model: S.model });
          open();
          return true;
        }).catch(function (err) {
          var e4 = err instanceof Error ? err : new Error(String(err));
          if (!e4.code && /NotAllowed|Permission|denied/i.test(String(e4.name) + ' ' + e4.message)) e4.code = 'mic';
          fail(e4, true); return false;
        });
      },
      stop: function () { if (S.stopped) return; S.stopped = true; flushTurn(); stopAll(); setState('ended', {}); },
      sendText: function (t) { if (S.ws && S.ws.readyState === 1 && S.state === 'live') { S.ws.send(JSON.stringify({ realtimeInput: { text: String(t) } })); return true; } return false; },
      state: function () { return S.state; },
      info: function () { return { state: S.state, model: S.model, models: S.models.slice(), lite: S.lite, handle: S.handle, resumes: S.resumes, speaking: speaking(), sources: S.sources.length }; },
      _mic: onMic
    };
    return api;
  }

  root.AicoJarvisLive = { createSession: createSession, pickLiveModels: pickLiveModels, modelOrder: modelOrder, downsampleTo16k: downsampleTo16k, pcm16ToFloat: pcm16ToFloat, b64FromBytes: b64FromBytes, bytesFromB64: bytesFromB64, rateOf: rateOf, DEFAULT_MODELS: DEFAULT_MODELS, WS_URL: WS_URL };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.AicoJarvisLive;
})(typeof window !== 'undefined' ? window : globalThis);
