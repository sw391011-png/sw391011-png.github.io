#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""빌드 산출물 자체 검증 — 링크·이미지·JSON-LD·숫자·중복 FAQ"""
import os, re, json, glob, html, sys
import xml.etree.ElementTree as ET

SITE = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
ROOT = os.path.join(SITE, 'lunch')
problems = []
docs = ['index.html', 'worldcup.html'] + glob.glob('m/*.html') + glob.glob('s/*.html')

def check(cond, msg):
    if not cond:
        problems.append(msg)

# 1) JSON-LD 파싱 + Recipe 금지 + FAQPage 1회
for p in docs:
    s = open(os.path.join(ROOT, p), encoding='utf-8').read()
    blocks = re.findall(r'<script type="application/ld\+json">\s*(.*?)\s*</script>', s, re.S)
    check(blocks, f'{p}: JSON-LD 없음')
    for b in blocks:
        try:
            d = json.loads(b)
        except Exception as e:
            problems.append(f'{p}: JSON-LD 파싱 실패 {e}')
            continue
        txt = json.dumps(d, ensure_ascii=False)
        check('"Recipe"' not in txt, f'{p}: Recipe 스키마 발견')
    faq = [b for b in blocks if '"FAQPage"' in b]
    check(len(faq) <= 1, f'{p}: FAQPage {len(faq)}회')

# 2) 상대 링크·이미지 파일 존재
for p in docs:
    s = open(os.path.join(ROOT, p), encoding='utf-8').read()
    base = os.path.dirname(os.path.join(ROOT, p))
    for href in re.findall(r'(?:href|src)="([^"]+)"', s):
        h = html.unescape(href)
        if h.startswith(('http', '#', 'mailto:', 'data:')):
            continue
        h = h.split('?')[0].split('#')[0]
        if not h:
            continue
        if h.startswith('/'):
            target = os.path.join(SITE, h.lstrip('/'))
            if h.startswith('/start/') or h.startswith('/privacy') or h.startswith('/about') or h.startswith('/visit.js'):
                continue
        else:
            target = os.path.normpath(os.path.join(base, h))
        if h.endswith('/'):
            target = os.path.join(target, 'index.html')
        if not os.path.exists(target):
            problems.append(f'{p}: 없는 대상 {href}')

# 3) 숫자 일치
idx = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
for n in ['160', '22', '12', '13']:
    check(n in idx, f'index.html: 숫자 {n} 없음')
check('91종' not in idx, 'index.html: 91종 잔존')
check('500kcal' not in idx, 'index.html: 500kcal 잔존(550으로 통일)')
check(idx.count('FAQPage') == 1, 'index.html: FAQPage 중복')
check('"@type":"ImageObject"' not in idx, 'index.html: 불필요 ImageObject')
for p in ['worldcup.html'] + glob.glob(os.path.join(ROOT, 'm', '*.html'))[:5]:
    s = open(os.path.join(ROOT, p), encoding='utf-8').read() if os.path.isabs(p) else open(os.path.join(ROOT, p), encoding='utf-8').read()
    check('김치찌개</h2>' not in s or 'm/' not in p, f'{p}: 기본 김치찌개 결과 잔존')

# 4) sitemap
tree = ET.parse(os.path.join(ROOT, 'sitemap.xml'))
urls = [e.text for e in tree.iter('{http://www.sitemaps.org/schemas/sitemap/0.9}loc')]
check(len(urls) == 180, f'sitemap URL {len(urls)}개 (180 기대)')
check(all('lastmod' in open(os.path.join(ROOT, 'sitemap.xml'), encoding='utf-8').read() for _ in [0]), 'sitemap lastmod 없음')

# 5) OG 파일 존재
for p in glob.glob(os.path.join(ROOT, 'm', '*.html')):
    s = open(p, encoding='utf-8').read()
    m = re.search(r'og:image" content="https://sw391011-png.github.io/lunch/og/([^"]+)"', s)
    if not m or not os.path.exists(os.path.join(ROOT, 'og', m.group(1))):
        problems.append(f'{os.path.basename(p)}: OG 파일 없음')
    break

# 6) 제목·설명 길이
for p in docs:
    s = open(os.path.join(ROOT, p), encoding='utf-8').read()
    t = html.unescape(re.search(r'<title>(.*?)</title>', s).group(1))
    d = html.unescape(re.search(r'<meta name="description" content="([^"]*)"', s).group(1))
    if len(t) > 62:
        problems.append(f'{p}: title {len(t)}자')
    if not (50 <= len(d) <= 160):
        problems.append(f'{p}: description {len(d)}자')

print('checked', len(docs), 'pages')
if problems:
    print('PROBLEMS:')
    for x in problems[:40]:
        print(' -', x)
    sys.exit(1)
print('OK')
