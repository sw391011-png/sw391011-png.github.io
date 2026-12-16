#!/usr/bin/env node
/*
  AI 회사 연결기 (aico-bridge)
  ─────────────────────────────────────────────
  내 PC에 로그인해 둔 AI CLI(Claude Code, Codex, Gemini CLI)를 AI 회사 웹앱이 부를 수 있게 이어 줍니다.
  API 키 없이 각 서비스 구독(로그인)으로 직원들이 자동으로 대화합니다.

  실행:   node aico-bridge.mjs
  옵션:   --port 8787            포트 (기본 8787)
          --host 127.0.0.1       듣는 주소 (기본: 이 PC에서만)
          --origin https://...   허용할 웹앱 주소 추가 (여러 번 가능)
  폰에서:  tailscale serve --bg 8787  → 나오는 https 주소를 웹앱 「API 키」 탭 연결기 주소에 넣기

  안전장치
  - 토큰이 맞는 요청만 받습니다. 토큰은 처음 실행할 때 만들어 ~/.aico-bridge.json 에 저장합니다.
  - 허용한 웹앱 주소(Origin)에서 온 요청만 받습니다.
  - AI는 빈 임시 폴더에서 읽기 전용으로 실행되어 내 파일을 고치지 않습니다.
  - 「📖 동화」 저장(/save)은 웹앱 설정에 적은, 이미 있는 폴더 안에만 정해진 파일 4개
    (script.txt, thumb.txt, image_prompts.md, youtube.txt)를 씁니다.
  - Node 18 이상, 외부 패키지 없음.
*/
import http from 'node:http';
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdtempSync, readFileSync, writeFileSync, existsSync, rmSync, mkdirSync, statSync, readdirSync } from 'node:fs';
import { tmpdir, homedir } from 'node:os';
import { join, isAbsolute, resolve, sep } from 'node:path';

const VERSION = '1.2.0';
const args = process.argv.slice(2);
const arg = (name, def) => { const i = args.indexOf(name); return i >= 0 && args[i + 1] ? args[i + 1] : def; };
const PORT = parseInt(arg('--port', '8787'), 10);
const HOST = arg('--host', '127.0.0.1');
const ORIGINS = new Set(['https://sw391011-png.github.io', 'http://localhost:8000', 'http://127.0.0.1:8000']);
args.forEach((a, i) => { if (a === '--origin' && args[i + 1]) ORIGINS.add(args[i + 1].replace(/\/$/, '')); });
const WIN = process.platform === 'win32';
const TIMEOUT_MS = 4 * 60 * 1000;
const APP_URL = arg('--app', 'https://sw391011-png.github.io/ai-company/');
const OPEN = args.includes('--open');

/* 토큰 */
const CONF_FILE = join(homedir(), '.aico-bridge.json');
let conf = {};
try { conf = JSON.parse(readFileSync(CONF_FILE, 'utf8')); } catch {}
if (!conf.token) { conf.token = randomBytes(18).toString('base64url'); writeFileSync(CONF_FILE, JSON.stringify(conf, null, 2)); }

/* CLI 실행 */
function run(cmd, cmdArgs, input, { cwd, timeout = TIMEOUT_MS } = {}) {
  return new Promise((resolve) => {
    // 윈도우의 npm 전역 설치 CLI는 .cmd 라서 셸로 실행한다. 인자는 모두 고정값·검사한 값이고, 사용자 글은 stdin 으로만 넘긴다.
    const p = spawn(cmd, cmdArgs.map(a => (WIN && /\s/.test(a) ? `"${a}"` : a)), { cwd, shell: WIN, env: { ...process.env, NO_COLOR: '1' } });
    let out = '', err = '', done = false;
    const t = setTimeout(() => { if (!done) { done = true; p.kill(); resolve({ code: -1, out, err: err + '\n시간 초과' }); } }, timeout);
    p.stdout.on('data', d => { out += d; });
    p.stderr.on('data', d => { err += d; });
    p.on('error', e => { if (!done) { done = true; clearTimeout(t); resolve({ code: -1, out, err: e.message }); } });
    p.on('close', code => { if (!done) { done = true; clearTimeout(t); resolve({ code, out, err }); } });
    if (input != null) p.stdin.end(input); else p.stdin.end();
  });
}

const TOOLS = {
  claude: { name: 'Claude Code', cmd: 'claude', install: 'npm i -g @anthropic-ai/claude-code  →  claude 실행해 로그인' },
  codex: { name: 'Codex (ChatGPT)', cmd: 'codex', install: 'npm i -g @openai/codex  →  codex login' },
  gemini: { name: 'Gemini CLI', cmd: 'gemini', install: 'npm i -g @google/gemini-cli  →  gemini 실행해 Google 로그인' }
};
let found = {};
async function detect() {
  const out = {};
  await Promise.all(Object.entries(TOOLS).map(async ([k, t]) => {
    const r = await run(t.cmd, ['--version'], null, { timeout: 20000 });
    out[k] = r.code === 0 ? (r.out.trim().split('\n').pop() || '설치됨').slice(0, 60) : null;
  }));
  found = out;
  return out;
}

const okModel = m => (m && /^[\w.\-:/]+$/.test(m) ? m : null);
async function chat({ tool, system, prompt, model, mode }) {
  if (!TOOLS[tool]) throw new Error('알 수 없는 도구: ' + tool);
  if (!found[tool]) await detect();
  if (!found[tool]) throw new Error(`${TOOLS[tool].name}이(가) 이 PC에 없어요. 설치: ${TOOLS[tool].install}`);
  // mode 'raw': 웹앱이 만든 요청문을 한 글자도 바꾸지 않고 그대로 넘긴다(📖 동화 만들기).
  const text = mode === 'raw' ? String(prompt || '')
    : `[지시]\n${system || ''}\n\n[요청]\n${prompt || ''}\n\n(파일이나 명령 도구는 쓰지 말고, 회의 발언 내용만 답한다.)`;
  const cwd = mkdtempSync(join(tmpdir(), 'aico-'));
  const m = okModel(model);
  try {
    if (tool === 'claude') {
      const r = await run('claude', ['-p', '--output-format', 'text', ...(m ? ['--model', m] : [])], text, { cwd });
      if (r.code !== 0 || !r.out.trim()) throw new Error(tail(r.err || r.out) || 'Claude Code 응답 없음');
      return r.out.trim();
    }
    if (tool === 'codex') {
      const outFile = join(cwd, 'last.txt');
      const r = await run('codex', ['exec', '--skip-git-repo-check', '--ephemeral', '--sandbox', 'read-only', '--color', 'never', '-o', outFile, ...(m ? ['-m', m] : []), '-'], text, { cwd });
      const last = existsSync(outFile) ? readFileSync(outFile, 'utf8').trim() : '';
      if (!last) throw new Error(tail(r.err || r.out) || 'Codex 응답 없음');
      return last;
    }
    if (tool === 'gemini') {
      const r = await run('gemini', ['--output-format', 'json', ...(m ? ['-m', m] : [])], text, { cwd });
      const s = r.out.slice(r.out.indexOf('{'));
      try { const j = JSON.parse(s); if (j.response) return String(j.response).trim(); if (j.error) throw new Error(j.error.message || JSON.stringify(j.error)); } catch (e) { if (!(e instanceof SyntaxError)) throw e; }
      if (r.code === 0 && r.out.trim()) return r.out.trim();
      throw new Error(tail(r.err || r.out) || 'Gemini CLI 응답 없음');
    }
  } finally { try { rmSync(cwd, { recursive: true, force: true }); } catch {} }
}
/* 📖 동화 결과 저장: 이미 있는 폴더 안에, 정해진 이름의 파일만 쓴다 */
const SAVE_FILES = new Set(['script.txt', 'thumb.txt', 'image_prompts.md', 'youtube.txt']);
const BAD_SEG = /[\\/:*?"<>|\u0000-\u001f]/;
function saveFiles({ targets, files }) {
  if (!Array.isArray(targets) || !targets.length || targets.length > 4) throw new Error('저장할 폴더가 없어요.');
  const names = Object.keys(files || {});
  if (!names.length || names.some(n => !SAVE_FILES.has(n) || typeof files[n] !== 'string')) throw new Error('저장할 수 없는 파일 이름이에요.');
  return targets.map(({ dir, sub }) => {
    const base = String(dir || '').trim();
    if (!isAbsolute(base)) return { dir: base, ok: false, error: '전체 경로(예: C:\\영상\\동화)로 적어 주세요.' };
    let st; try { st = statSync(base); } catch { st = null; }
    if (!st || !st.isDirectory()) return { dir: base, ok: false, error: '이 PC에 그 폴더가 없어요.' };
    const segs = String(sub || '').split('/').map(x => x.trim()).filter(Boolean);
    if (!segs.length || segs.length > 3 || segs.some(x => BAD_SEG.test(x) || x === '.' || x === '..' || x.length > 120)) return { dir: base, ok: false, error: '폴더 이름에 쓸 수 없는 글자가 있어요.' };
    // {번호}: 그 폴더 안 「01_제목」 순서 번호. 같은 이름이 이미 있으면 그 번호를 다시 쓴다(다시 저장).
    for (let i = 0; i < segs.length; i++) {
      if (!segs[i].includes('{번호}')) continue;
      const parent = resolve(base, ...segs.slice(0, i));
      let names = []; try { names = readdirSync(parent, { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name); } catch {}
      const [pre, post] = segs[i].split('{번호}');
      const same = names.find(n => n.startsWith(pre) && n.endsWith(post) && /^\d+$/.test(n.slice(pre.length, n.length - post.length)));
      const max = names.reduce((m, n) => { const x = n.match(/^(\d+)_/); return x ? Math.max(m, +x[1]) : m; }, 0);
      segs[i] = same || pre + String(max + 1).padStart(2, '0') + post;
    }
    const out = resolve(base, ...segs);
    const root = resolve(base), pre = root.endsWith(sep) ? root : root + sep;
    if (!out.startsWith(pre)) return { dir: base, ok: false, error: '폴더 밖에는 쓸 수 없어요.' };
    mkdirSync(out, { recursive: true });
    names.forEach(n => writeFileSync(join(out, n), files[n], 'utf8'));
    return { dir: base, path: out, ok: true };
  });
}
const tail = s => String(s || '').trim().split('\n').slice(-3).join(' ').slice(0, 300);

/* 한 번에 하나씩 (구독 사용량·PC 부하 보호) */
let queue = Promise.resolve();
const enqueue = fn => { const p = queue.then(fn, fn); queue = p.catch(() => {}); return p; };

/* HTTP */
function send(res, code, body, origin) {
  const h = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', vary: 'Origin' };
  if (origin && ORIGINS.has(origin)) Object.assign(h, {
    'access-control-allow-origin': origin, 'access-control-allow-headers': 'authorization, content-type',
    'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-allow-private-network': 'true', 'access-control-max-age': '600'
  });
  res.writeHead(code, h); res.end(body == null ? '' : JSON.stringify(body));
}

const server = http.createServer(async (req, res) => {
  const origin = (req.headers.origin || '').replace(/\/$/, '');
  if (origin && !ORIGINS.has(origin)) return send(res, 403, { error: '허용하지 않은 주소에서 온 요청이에요: ' + origin });
  if (req.method === 'OPTIONS') return send(res, 204, null, origin);
  const auth = req.headers.authorization || '';
  if (auth !== 'Bearer ' + conf.token) return send(res, 401, { error: '토큰이 맞지 않아요. 연결기 창에 나온 토큰을 웹앱에 넣어 주세요.' }, origin);
  const url = new URL(req.url, 'http://x');
  try {
    if (req.method === 'GET' && url.pathname === '/health') {
      const tools = url.searchParams.has('refresh') || !Object.keys(found).length ? await detect() : found;
      return send(res, 200, { ok: true, version: VERSION, tools }, origin);
    }
    if (req.method === 'POST' && url.pathname === '/chat') {
      let body = '';
      for await (const c of req) { body += c; if (body.length > 400000) return send(res, 413, { error: '요청이 너무 길어요' }, origin); }
      const j = JSON.parse(body || '{}');
      const started = Date.now();
      const text = await enqueue(() => chat(j));
      console.log(`  ✓ ${TOOLS[j.tool]?.name || j.tool} 답변 (${((Date.now() - started) / 1000).toFixed(1)}초, ${text.length}자)`);
      return send(res, 200, { text }, origin);
    }
    if (req.method === 'POST' && url.pathname === '/save') {
      let body = '';
      for await (const c of req) { body += c; if (body.length > 400000) return send(res, 413, { error: '요청이 너무 길어요' }, origin); }
      const results = saveFiles(JSON.parse(body || '{}'));
      results.forEach(r => console.log(r.ok ? `  💾 저장: ${r.path}` : `  ✗ 저장 실패: ${r.dir} (${r.error})`));
      return send(res, 200, { results }, origin);
    }
    send(res, 404, { error: 'not found' }, origin);
  } catch (e) {
    console.log('  ✗ ' + e.message);
    send(res, 500, { error: e.message }, origin);
  }
});

server.listen(PORT, HOST, async () => {
  const tools = await detect();
  console.log('\n🏢 AI 회사 연결기 ' + VERSION + ' 실행 중');
  console.log(`   주소:  http://${HOST === '0.0.0.0' ? '127.0.0.1' : HOST}:${PORT}`);
  console.log(`   토큰:  ${conf.token}`);
  console.log('   → 웹앱 「API 키」 탭의 「내 PC 연결기」에 주소와 토큰을 넣고 「연결 확인」을 누르세요.\n');
  Object.entries(TOOLS).forEach(([k, t]) => console.log(`   ${tools[k] ? '✅' : '⬜'} ${t.name}${tools[k] ? '  ' + tools[k] : '  (없음 · ' + t.install + ')'}`));
  console.log('\n   이 창을 닫으면 연결이 끊겨요. 끄려면 Ctrl+C\n');
  if (OPEN) {
    // 브라우저로 웹앱을 열면서 주소·토큰을 자동으로 넘긴다(# 뒤라 서버로 가지 않는다)
    const url = `${APP_URL}#pair=${encodeURIComponent(conf.token)}&bridge=http://127.0.0.1:${PORT}`;
    const [c, a] = WIN ? ['cmd', ['/c', 'start', '""', `"${url}"`]] : process.platform === 'darwin' ? ['open', [url]] : ['xdg-open', [url]];
    const fail = () => console.log('   브라우저가 열리지 않으면 이 주소를 복사해 열어 주세요:\n   ' + url + '\n');
    try {
      const ch = spawn(c, a, { detached: true, stdio: 'ignore', windowsVerbatimArguments: WIN });
      ch.on('error', fail); ch.unref();
      console.log('   🌐 브라우저에서 AI 회사를 열어 자동으로 연결해요.\n');
    } catch { fail(); }
  }
});
