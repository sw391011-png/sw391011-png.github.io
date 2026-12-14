#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""menus.js → data/menus.json (슬러그·사이드·비슷한 메뉴·확장 제외 태그 보강)
   실행: python3 build/make_data.py  (lunch/ 안에서)
"""
import json, re, os, hashlib

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)

src = open(os.path.join(ROOT, 'menus.js'), encoding='utf-8').read()
body = src[src.index('window.LUNCH_MENUS = [') + len('window.LUNCH_MENUS = ['):]
body = body[:body.rindex('];')]

objs = re.findall(r'\{[^{}]*\}', body)
menus = []
for o in objs:
    j = re.sub(r'(?<![\w"])([netkpsxr])\s*:', r'"\1":', o)
    j = j.replace("'", '"')
    menus.append(json.loads(j))

assert len(menus) == 160, len(menus)

# ── 한글 → 로마자 슬러그 (개정 로마자 표기, 음절 단위) ──
CHO = ['g','kk','n','d','tt','r','m','b','pp','s','ss','','j','jj','ch','k','t','p','h']
JUNG = ['a','ae','ya','yae','eo','e','yeo','ye','o','wa','wae','oe','yo','u','wo','we','wi','yu','eu','ui','i']
JONG = ['','k','k','k','n','n','n','t','l','k','m','l','l','l','p','l','m','p','p','t','t','ng','t','t','k','t','p','t']

def roman(text):
    out = []
    for ch in text:
        code = ord(ch)
        if 0xAC00 <= code <= 0xD7A3:
            i = code - 0xAC00
            out.append(CHO[i // 588] + JUNG[(i % 588) // 28] + JONG[i % 28])
        elif ch.isalnum() and ord(ch) < 128:
            out.append(ch.lower())
        else:
            out.append('-')
    s = ''.join(out)
    s = re.sub(r'-+', '-', s).strip('-')
    return s or 'menu'

seen = {}
for m in menus:
    base = roman(m['n'])
    if base in seen:
        seen[base] += 1
        base = '%s-%d' % (base, seen[base])
    else:
        seen[base] = 1
    m['slug'] = base[:60]

# ── 확장 제외 재료 ──
EXTRA = {
    '견과': ['팟타이', '두바이초콜릿', '그릭요거트·그래놀라 볼', '인도커리'],
    '갑각류': ['깐쇼새우', '감바스', '낙곱새', '해물파전', '짬뽕', '울면', '카이센동', '마라탕', '마라샹궈', '훠궈'],
    '밀가루': ['짜장면', '짬뽕', '칼국수', '수제비', '라멘', '우동', '파스타', '라자냐', '뇨끼', '쫄면',
              '라볶이', '라면', '비빔국수', '잔치국수', '막국수', '콩국수', '밀면', '마제소바', '메밀소바',
              '탕수육', '깐풍기', '유린기', '꿔바로우', '돈카츠', '텐동', '가츠동', '치킨', '치킨버거',
              '햄버거', '핫도그', '김치전', '해물파전', '반쎄오', '피자', '샌드위치', '부리또', '소금빵',
              '크로플', '길거리토스트', '만두', '딤섬', '떡만둣국', '오코노미야키', '타코야키', '타코',
              '바질페스토 파스타', '치킨마요덮밥', '닭강정', '탕수육'],
    '오이': ['비빔국수', '비빔냉면', '물냉면', '막국수', '쫄면', '비빔밥', '돌솥비빔밥', '육회비빔밥',
            '골뱅이무침', '물회', '밀면'],
    '고수': ['쌀국수', '팟타이', '분짜', '반미', '반쎄오', '똠얌꿍', '월남쌈', '마라탕', '마라샹궈', '훠궈'],
}
for tag, names in EXTRA.items():
    for m in menus:
        if m['n'] in names and tag not in m['x']:
            m['x'].append(tag)

# ── 가격 문구 ──
PRICE = {'low': '6천~1만원', 'mid': '1~2만원', 'high': '2만원 이상'}
for m in menus:
    m['price'] = PRICE[m['p']]

# ── 사이드 추천 ──
SIDES = {
    '국물': ['깍두기', '계란말이', '공기밥 추가'],
    '구이': ['겉절이', '된장찌개', '공기밥'],
    '면': ['김치', '삶은 계란', '군만두'],
    '밥': ['미소 된장국', '단무지', '양배추 샐러드'],
    '튀김': ['무말랭이', '콜라', '소스 추가'],
    '다이어트': ['방울토마토', '삶은 계란', '무가당 차'],
    '카페': ['아메리카노', '생수', '과일 컵'],
    '중식': ['군만두', '짜사이', '콜라'],
    '일식': ['미소시루', '단무지', '녹차'],
    '양식': ['수프', '갈릭브레드', '탄산수'],
    '아시안': ['짜조', '생수', '고수 추가'],
    '분식': ['어묵 국물', '순대', '튀김'],
    '한식': ['깍두기', '계란말이', '공기밥 추가'],
}
def sides_for(m):
    keys = []
    if '비·국물' in m['s']:
        keys.append('국물')
    if '회식·모임' in m['s']:
        keys.append('구이')
    if '다이어트' in m['s']:
        keys.append('다이어트')
    if '튀김' in m['x']:
        keys.append('튀김')
    if m['t'] == '카페·간식':
        keys.append('카페')
    if m['t'] == '중식':
        keys.append('중식')
    elif m['t'] == '일식':
        keys.append('일식')
    elif m['t'] == '양식':
        keys.append('양식')
    elif m['t'] == '아시안':
        keys.append('아시안')
    elif m['t'] == '분식·패스트':
        keys.append('분식')
    elif m['t'] == '한식':
        keys.append('한식')
    if '면' in m['x']:
        keys.append('면')
    out = []
    for k in keys:
        for s in SIDES[k]:
            if s not in out:
                out.append(s)
        if len(out) >= 3:
            break
    for s in ['깍두기', '공기밥 추가', '생수']:
        if len(out) >= 3:
            break
        if s not in out:
            out.append(s)
    return out[:3]

# ── 비슷한 메뉴 3개 ──
def score(a, b):
    sc = 0
    if a['t'] == b['t']:
        sc += 5
    sc += len(set(a['s']) & set(b['s'])) * 2
    if a['p'] == b['p']:
        sc += 2
    sc -= abs(a['k'] - b['k']) / 300.0
    return sc

for m in menus:
    others = [x for x in menus if x['n'] != m['n']]
    others.sort(key=lambda x: (-score(m, x), x['n']))
    m['similar'] = [x['n'] for x in others[:3]]
    m['sides'] = sides_for(m)

# ── 통계 ──
stats = {
    'menus': len(menus),
    'situations': len(set(s for m in menus for s in m['s'])),
    'diet': len([m for m in menus if '다이어트' in m['s']]),
    'protein': len([m for m in menus if '고단백' in m['s']]),
    'avoid': 13,
    'types': len(set(m['t'] for m in menus)),
}

os.makedirs(os.path.join(ROOT, 'data'), exist_ok=True)
with open(os.path.join(ROOT, 'data', 'menus.json'), 'w', encoding='utf-8') as f:
    json.dump({'menus': menus, 'stats': stats}, f, ensure_ascii=False, indent=1)

print(json.dumps(stats, ensure_ascii=False))
print('diet >500kcal:', [m['n'] for m in menus if '다이어트' in m['s'] and m['k'] > 500])
print('slugs:', len(set(m['slug'] for m in menus)), 'of', len(menus))
print('sample:', [(m['n'], m['slug'], m['price'], m['k'], m['sides'], m['similar']) for m in menus[:3]])
