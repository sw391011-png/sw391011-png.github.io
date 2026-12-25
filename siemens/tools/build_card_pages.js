#!/usr/bin/env node
/*
 * PLC 닥터 — data.js 카드별 정적 페이지 생성기
 *
 *   node siemens/tools/build_card_pages.js            # 생성 + sitemap + 링크 검사
 *   node siemens/tools/build_card_pages.js --check    # 링크 검사만
 *
 * - assets/data.js 의 DB.cards 한 장마다 /siemens/code/{코드}/index.html 생성
 *   (드라이브 F/A 코드 페이지는 drivecodes.js 기반 기존 페이지 그대로 둔다)
 * - title: "지멘스 {코드} {이름} 원인·조치", meta description, canonical, OG, JSON-LD
 * - 디자인: 기존 코드 페이지(<style>)를 그대로 읽어서 재사용
 * - code/index.html 에 카드 페이지 목록을 마커 사이에 넣는다
 * - siemens/sitemap.xml 재작성 (기존 URL 유지 + 카드 페이지 추가)
 * - 빌드 후 siemens/ 아래 모든 html의 내부 링크·사이트맵 URL을 검사, 깨지면 exit 1
 * 외부 의존성 없음 (Node 16+).
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..', '..');      // repo root
const SITE = path.join(ROOT, 'siemens');
const CODE = path.join(SITE, 'code');
const ORIGIN = 'https://sw391011-png.github.io';
const BASE = ORIGIN + '/siemens/';
const MARK = '<!-- generated: build_card_pages.js -->';
const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10); // KST

// ------------------------------------------------------------ helpers
const esc = (s) => String(s == null ? '' : s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');
const clip = (s, n) => { s = String(s).replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s; };

function loadData() {
  const win = {};
  const ctx = vm.createContext({ window: win });
  vm.runInContext(fs.readFileSync(path.join(SITE, 'assets/data.js'), 'utf8'), ctx);
  vm.runInContext(fs.readFileSync(path.join(SITE, 'assets/drivecodes.js'), 'utf8'), ctx);
  return { DB: win.DB, DRIVE: win.DRIVE_CODES || [] };
}

/** /code/{코드}/ 경로. ASCII 코드면 코드 그대로(소문자), 한글·'#' 포함이나 충돌 시 카드 id. */
function makeSlugs(cards, reserved) {
  const used = new Set(reserved);
  const out = new Map();
  for (const c of cards) {
    const code = String((c.codes || [])[0] || '');
    let slug = '';
    if (code && /^[\x20-\x7e]+$/.test(code) && !code.includes('#')) {
      slug = code.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    }
    if (!slug || used.has(slug)) slug = c.id;
    if (used.has(slug)) throw new Error('slug 충돌: ' + slug);
    used.add(slug);
    out.set(c.id, slug);
  }
  return out;
}

/** "80A1 — 연결/로컬 포트 이미 사용 중" → 이름 "연결/로컬 포트 이미 사용 중" */
function titleParts(c) {
  const code = (c.codes || [])[0] || c.id;
  const t = c.title || '';
  const i = t.indexOf(' — ');
  if (i >= 0) return { code, name: t.slice(i + 3).trim() };
  // 제목에 코드가 이미 들어 있으면 코드를 반복하지 않는다
  const head = String(code).split(/\s+/)[0].toLowerCase();
  if (t.toLowerCase().includes(String(code).toLowerCase()) || t.toLowerCase().startsWith(head)) {
    return { code: '', name: t };
  }
  return { code, name: t };
}

function pageTitle(c) {
  const { code, name } = titleParts(c);
  return ['지멘스', code, name, '원인·조치'].filter(Boolean).join(' ');
}

function description(c, catLabel) {
  const { code, name } = titleParts(c);
  let d = (code ? code + ' ' : '') + name + ' — ' + (c.meaning || '');
  if (c.causes && c.causes.length) d += ' 주요 원인: ' + c.causes.slice(0, 2).join(', ') + '.';
  if (d.length < 80) {
    const bits = [];
    if (c.sub) bits.push('적용: ' + c.sub);
    if (catLabel) bits.push('분류: ' + catLabel);
    if (c.steps && c.steps.length) bits.push('조치: ' + c.steps[0]);
    if (bits.length) d += ' ' + bits.join(' · ') + '.';
  }
  return clip(d, 155);
}

function readStyle() {
  // 기존 코드 페이지의 <style>을 그대로 재사용 (드라이브 페이지 중 하나)
  for (const d of fs.readdirSync(CODE).sort()) {
    const f = path.join(CODE, d, 'index.html');
    if (!fs.existsSync(f)) continue;
    const html = fs.readFileSync(f, 'utf8');
    if (html.includes(MARK)) continue;
    const m = html.match(/<style>[\s\S]*?<\/style>/);
    if (m) return m[0];
  }
  throw new Error('기존 코드 페이지에서 <style>을 찾지 못했습니다');
}

// ------------------------------------------------------------ page
function renderPage(c, ctx) {
  const { slug, catLabel, typeLabel, related, style, verified } = ctx;
  const url = BASE + 'code/' + slug + '/';
  const title = pageTitle(c);
  const desc = description(c, catLabel);
  const { code } = titleParts(c);
  const ogFile = path.join(SITE, 'og', slug + '.png');
  const ogImage = ORIGIN + '/siemens/' + (fs.existsSync(ogFile) ? 'og/' + slug + '.png' : 'og.png');
  const h1 = c.title || title;
  const kw = ['지멘스 ' + ((c.codes || [])[0] || ''), ...(c.codes || []), ...(c.kw || []), catLabel, 'PLC 닥터']
    .filter(Boolean);

  const ld = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'TechArticle', headline: title, inLanguage: 'ko', url, description: desc,
        about: (c.codes || []).slice(0, 3).map((n) => ({ '@type': 'Thing', name: n })),
        author: { '@type': 'Organization', name: 'PLC 닥터' },
        publisher: { '@type': 'Organization', name: 'PLC 닥터' },
        dateModified: today,
        citation: (c.src || []).map((s) => s.u),
      },
      {
        '@type': 'FAQPage',
        mainEntity: [
          { '@type': 'Question', name: (code || h1) + '은(는) 무슨 뜻인가요?', acceptedAnswer: { '@type': 'Answer', text: c.meaning || '' } },
          ...(c.causes && c.causes.length ? [{ '@type': 'Question', name: (code || h1) + ' 원인으로 확인할 항목은?', acceptedAnswer: { '@type': 'Answer', text: c.causes.join(', ') + '.' } }] : []),
          ...(c.steps && c.steps.length ? [{ '@type': 'Question', name: (code || h1) + ' 조치 방법은?', acceptedAnswer: { '@type': 'Answer', text: c.steps.join(' ') } }] : []),
        ],
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'PLC 닥터', item: BASE },
          { '@type': 'ListItem', position: 2, name: '코드 전체 목록', item: BASE + 'code/' },
          { '@type': 'ListItem', position: 3, name: (c.codes || [])[0] || c.id, item: url },
        ],
      },
    ],
  };

  let b = '';
  b += `<p class="sub"><a href="/siemens/code/">코드 전체 목록</a> › ${esc(catLabel)} › ${esc((c.codes || [])[0] || c.id)}</p>`;
  b += `<h1>${esc(h1)}</h1>`;
  b += `<div class="codes">${(c.codes || []).map((x) => `<span class="code">${esc(x)}</span>`).join('')}</div>`;
  b += `<div class="sub">${esc(c.sub || '')}</div>`;
  b += `<div class="meta"><span>분류: ${esc(catLabel)}</span>${typeLabel ? `<span>유형: ${esc(typeLabel)}</span>` : ''}<span>리셋/확인: ${esc(c.ack || '—')}</span></div>`;
  b += `<div class="lead">${esc(c.meaning || '')}</div>`;
  b += `<h2>한눈에 보기</h2><table><tbody>`;
  b += `<tr><th scope="row">알람 코드</th><td>${esc((c.codes || []).join(', ') || c.id)}</td></tr>`;
  if (c.sub) b += `<tr><th scope="row">적용 장비</th><td>${esc(c.sub)}</td></tr>`;
  b += `<tr><th scope="row">분류</th><td>${esc(catLabel)}${typeLabel ? ' · ' + esc(typeLabel) : ''}</td></tr>`;
  b += `<tr><th scope="row">리셋/확인</th><td>${esc(c.ack || '—')}</td></tr>`;
  if (c.params && c.params.length) b += `<tr><th scope="row">확인 파라미터</th><td>${esc(c.params.join(', '))}</td></tr>`;
  if (c.kw && c.kw.length) b += `<tr><th scope="row">검색 키워드</th><td>${esc(c.kw.join(', '))}</td></tr>`;
  b += `</tbody></table>`;
  if (c.causes && c.causes.length) b += `<h2>발생 원인</h2><ul>${c.causes.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`;
  if (c.steps && c.steps.length) b += `<h2>조치 — 현장 점검 순서</h2><ol>${c.steps.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>`;
  if (c.rows && c.rows.length) b += `<h2>코드 표</h2><table><tbody>${c.rows.map((r) => `<tr><td>${esc(r[0])}</td><td>${esc(r[1])}</td></tr>`).join('')}</tbody></table>`;
  b += `<h2>TIA / PC 확인 위치</h2><p>${esc(c.tia || '—')}</p>`;
  if (c.params && c.params.length) b += `<h2>확인 파라미터</h2><div class="codes">${c.params.map((x) => `<span class="code">${esc(x)}</span>`).join('')}</div>`;
  if (c.warn) b += `<div class="warn">⚠ ${esc(c.warn)}</div>`;
  const faqItems = [];
  if (c.meaning) faqItems.push([`${code || h1}은(는) 무슨 뜻인가요?`, c.meaning]);
  if (c.causes && c.causes.length) faqItems.push([`${code || h1} 원인으로 확인할 항목은?`, c.causes.join(', ') + '.']);
  if (c.steps && c.steps.length) faqItems.push([`${code || h1} 조치 방법은?`, c.steps.join(' ')]);
  if (faqItems.length) {
    b += `<h2>자주 묻는 질문</h2>` + faqItems.map(([q, a]) =>
      `<details open><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('');
  }
  b += `<h2>출처</h2><ul>${(c.src || []).map((s) => `<li><a href="${esc(s.u)}" target="_blank" rel="noopener">${esc(s.t)}</a></li>`).join('')}</ul>`;
  b += `<div class="warn">공식 매뉴얼로 확인한 내용을 현장 점검 순서로 요약했습니다. 펌웨어·제품군에 따라 반응과 문구가 다를 수 있으므로 실제 조치는 해당 장비의 매뉴얼 판본과 현장 안전 규정을 따르세요. 활선 작업은 자격자만 수행합니다.</div>`;
  b += `<button class="btn" type="button" onclick="window.print()">이 페이지 인쇄 / PDF</button>`;
  if (related.length) b += `<h2>같은 분류 코드</h2><div class="rel">${related.map((r) => `<a href="/siemens/code/${esc(r.slug)}/">${esc(r.label)}</a>`).join('')}</div>`;
  b += `<div class="nav"><a href="/siemens/code/">← 코드 전체 목록</a><a href="/siemens/">검색 앱에서 열기 →</a></div>`;
  b += `<footer class="f"><p>이 페이지는 <a href="/siemens/">PLC 닥터</a>의 코드 사전입니다. 검색창에서 코드·증상으로 찾고, LED 진단·모델 필터·현장 계산기를 함께 쓸 수 있습니다.</p><p><a href="https://eeelect.tistory.com/" target="_blank" rel="noopener">전기전기전기 블로그</a><a href="/">다른 도구</a></p><p>검증일 ${esc(verified)}</p></footer>`;

  return `<!DOCTYPE html>
<html lang="ko">
<head>
${MARK}
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="google-adsense-account" content="ca-pub-1228559005793652">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta name="keywords" content="${esc([...new Set(kw)].join(', '))}">
<link rel="canonical" href="${url}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:type" content="article">
<meta property="og:url" content="${url}">
<meta property="og:site_name" content="PLC 닥터">
<meta property="og:locale" content="ko_KR">
<meta property="og:image" content="${esc(ogImage)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(title)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(desc)}">
<meta name="twitter:image" content="${esc(ogImage)}">
<link rel="icon" href="/siemens/icon-192.png">
<link rel="apple-touch-icon" href="/siemens/icon-180.png">
${style}
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
</head>
<body>
<div class="shock" role="note">⚡ 감전 주의: 전원 차단 후 DC링크 커패시터 방전(최소 5분 이상 대기 및 잔류전압 확인) 전까지 단자 접촉 금지</div><header class="top"><div class="in"><a href="/siemens/"><b>PLC 닥터</b></a>
<span class="tag">지멘스 알람 한글 해석</span>
<a class="tag" href="/siemens/code/">코드 전체 목록</a>
<a class="tag" href="/siemens/#view=dict">파라미터·용어</a>
<a class="tag" href="https://eeelect.tistory.com/" target="_blank" rel="noopener">전기전기전기 블로그</a>
</div></header>
<div class="wrap">${b}</div>
<nav class="site-trust" aria-label="사이트 운영 정보" style="max-width:900px;margin:0 auto;padding:14px 18px 26px;font-size:13px;line-height:1.7;color:#6b7280;text-align:center"><a href="/" style="color:#1d4ed8;text-decoration:none;margin:0 6px">홈</a> · <a href="/about.html" style="color:#1d4ed8;text-decoration:none;margin:0 6px">사이트 소개</a> · <a href="/privacy.html" style="color:#1d4ed8;text-decoration:none;margin:0 6px">개인정보처리방침</a> · <a href="/terms.html" style="color:#1d4ed8;text-decoration:none;margin:0 6px">이용약관</a> · <a href="/contact.html" style="color:#1d4ed8;text-decoration:none;margin:0 6px">문의·오류 신고</a></nav>
</body></html>
`;
}

// ------------------------------------------------------------ index list + sitemap
function injectIndex(cards, slugs, cats) {
  const f = path.join(CODE, 'index.html');
  let html = fs.readFileSync(f, 'utf8');
  const S = '<!-- cards:start -->', E = '<!-- cards:end -->';
  let sec = `${S}<h2>통신·CPU·ET 200·모션 코드 (${cards.length})</h2>`;
  for (const cat of cats) {
    const list = cards.filter((c) => c.cat === cat.id);
    if (!list.length) continue;
    sec += `<h3>${esc(cat.label)}</h3><div class="rel">${list.map((c) =>
      `<a href="/siemens/code/${esc(slugs.get(c.id))}/">${esc(c.title)}</a>`).join('')}</div>`;
  }
  sec += E;
  if (html.includes(S)) {
    html = html.replace(new RegExp(S + '[\\s\\S]*?' + E), sec);
  } else {
    const at = html.lastIndexOf('<footer');
    if (at < 0) throw new Error('code/index.html 에 <footer> 없음');
    html = html.slice(0, at) + sec + html.slice(at);
  }
  fs.writeFileSync(f, html);
}

function writeSitemap(cardSlugs) {
  const f = path.join(SITE, 'sitemap.xml');
  const old = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '';
  const cardUrls = new Set(cardSlugs.map((s) => BASE + 'code/' + s + '/'));
  const entries = [];
  const seen = new Set();
  for (const m of old.matchAll(/<url>([\s\S]*?)<\/url>/g)) {
    const loc = (m[1].match(/<loc>(.*?)<\/loc>/) || [])[1];
    if (!loc || cardUrls.has(loc) || seen.has(loc)) continue;
    seen.add(loc);
    entries.push(`  <url>${m[1].trim()}</url>`);
  }
  for (const u of cardUrls) {
    entries.push(`  <url><loc>${u}</loc><lastmod>${today}</lastmod><priority>0.7</priority></url>`);
  }
  fs.writeFileSync(f, `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.join('\n')}\n</urlset>\n`);
  return entries.length;
}

// ------------------------------------------------------------ link check
function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out); else if (e.name.endsWith('.html')) out.push(p);
  }
  return out;
}

function resolveLocal(href, fromFile) {
  let u = href.split('#')[0].split('?')[0];
  if (!u) return null;                       // 순수 앵커
  if (/^(https?:)?\/\//i.test(u)) {
    if (!u.startsWith(ORIGIN + '/')) return null; // 외부 링크는 건너뜀
    u = u.slice(ORIGIN.length);
  }
  if (/^(mailto|tel|javascript|data):/i.test(u)) return null;
  let p = u.startsWith('/') ? path.join(ROOT, decodeURIComponent(u))
    : path.join(path.dirname(fromFile), decodeURIComponent(u));
  if (u.endsWith('/')) p = path.join(p, 'index.html');
  return p;
}

function checkLinks() {
  const broken = [];
  let n = 0;
  for (const f of walk(SITE)) {
    const html = fs.readFileSync(f, 'utf8').replace(/<script[\s\S]*?<\/script>/gi, '');
    for (const m of html.matchAll(/\s(?:href|src)="([^"]+)"/g)) {
      const p = resolveLocal(m[1], f);
      if (!p) continue;
      n++;
      if (!fs.existsSync(p) && !fs.existsSync(path.join(p, 'index.html'))) {
        broken.push(`${path.relative(ROOT, f)} → ${m[1]}`);
      }
    }
  }
  const sm = fs.readFileSync(path.join(SITE, 'sitemap.xml'), 'utf8');
  for (const m of sm.matchAll(/<loc>(.*?)<\/loc>/g)) {
    n++;
    const p = resolveLocal(m[1], path.join(SITE, 'sitemap.xml'));
    if (!p || !fs.existsSync(p)) broken.push(`siemens/sitemap.xml → ${m[1]}`);
  }
  console.log(`링크 검사: 내부 링크·사이트맵 URL ${n}개 확인, 깨진 링크 ${broken.length}개`);
  broken.slice(0, 50).forEach((b) => console.log('  ✗ ' + b));
  return broken.length;
}

// ------------------------------------------------------------ main
function main() {
  if (process.argv.includes('--check')) process.exit(checkLinks() ? 1 : 0);

  const { DB, DRIVE } = loadData();
  const cards = DB.cards;
  const existingDirs = fs.readdirSync(CODE).filter((d) => fs.existsSync(path.join(CODE, d, 'index.html')));
  // 다른 생성기가 만든(마커 없는) 페이지 = 예약 slug
  const reserved = new Set([
    ...DRIVE.map((d) => d.slug),
    ...existingDirs.filter((d) => !fs.readFileSync(path.join(CODE, d, 'index.html'), 'utf8').includes(MARK)),
  ]);
  const slugs = makeSlugs(cards, reserved);
  const catLabel = Object.fromEntries(DB.cats.map((c) => [c.id, c.label]));
  const typeLabel = Object.fromEntries(DB.types.map((t) => [t.id, t.label]));
  const style = readStyle();

  // 이전에 이 스크립트가 만든 페이지 중 카드가 사라진 것 정리
  const live = new Set(slugs.values());
  let removed = 0;
  for (const d of existingDirs) {
    const f = path.join(CODE, d, 'index.html');
    if (!live.has(d) && fs.readFileSync(f, 'utf8').includes(MARK)) {
      fs.rmSync(path.join(CODE, d), { recursive: true }); removed++;
    }
  }

  for (const c of cards) {
    const slug = slugs.get(c.id);
    const related = cards.filter((x) => x.cat === c.cat && x.id !== c.id).slice(0, 10)
      .map((x) => ({ slug: slugs.get(x.id), label: x.title }));
    const html = renderPage(c, {
      slug, related, style, verified: DB.verified || today,
      catLabel: catLabel[c.cat] || c.cat, typeLabel: typeLabel[c.type] || '',
    });
    fs.mkdirSync(path.join(CODE, slug), { recursive: true });
    fs.writeFileSync(path.join(CODE, slug, 'index.html'), html);
  }
  injectIndex(cards, slugs, DB.cats.filter((c) => c.id !== 'all'));
  const urls = writeSitemap([...slugs.values()]);
  console.log(`카드 페이지 ${cards.length}개 생성${removed ? `, 사라진 카드 ${removed}개 삭제` : ''} · sitemap URL ${urls}개`);
  process.exit(checkLinks() ? 1 : 0);
}

main();
