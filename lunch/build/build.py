#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""「오늘 뭐 먹지?」 v2 정적 SEO 페이지 빌드
   - menus.js 재생성(슬러그·확장 제외 재료 포함)
   - /lunch/m/{slug}.html (160)
   - /lunch/s/{slug}.html (18)
   - /lunch/sitemap.xml
   실행: python3 build/build.py
"""
import json, os, re, html, datetime, urllib.parse

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
BASE = 'https://sw391011-png.github.io/lunch'
TODAY = datetime.date.today().isoformat()

data = json.load(open(os.path.join(ROOT, 'data', 'menus.json'), encoding='utf-8'))
MENUS = data['menus']
STATS = data['stats']
SITS = json.load(open(os.path.join(ROOT, 'data', 'situations.json'), encoding='utf-8'))
BY_NAME = {m['n']: m for m in MENUS}

# ── 숫자 검증용 상수 ──
MENU_COUNT = len(MENUS)
DIET_COUNT = len([m for m in MENUS if '다이어트' in m['s']])
PROTEIN_COUNT = len([m for m in MENUS if '고단백' in m['s']])
AVOID_COUNT = 13
SIT_FILTER_COUNT = 8
SIT_PAGE_COUNT = len(SITS)
SIT_CAT = {
    'rainy': 'hansik', 'hangover': 'hansik', 'solo': 'hansik', 'hoesik': 'hansik',
    'diet': 'yangsik', 'cheap': 'bunsik', 'night': 'bunsik', 'cold-day': 'hansik',
    'hot-day': 'hansik', 'office': 'hansik', 'protein': 'yangsik', 'spicy': 'hansik',
    'date': 'yangsik', 'family': 'hansik', 'sul': 'bunsik', 'morning': 'cafe',
    'delivery': 'jungsik', 'veggie': 'asian',
}


def e(s):
    return html.escape(str(s), quote=True)


def q(s):
    return urllib.parse.quote(str(s), safe='')


# ── 한국어 조사 ──
def jong(word):
    ch = word[-1]
    if '가' <= ch <= '힣':
        return (ord(ch) - 0xAC00) % 28 != 0
    return False


def josa(word, pair):
    a, b = pair.split('/')
    return a if jong(word) else b


def josa2(word, pair):
    return josa(word, pair)


def with_josa(word, pair):
    return word + josa(word, pair)


# ── 페이지 껍데기 ──
FAVICON = ("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='15' fill='%23ff6b2c'/%3E%3Ccircle cx='32' cy='36' r='17' fill='none' stroke='%23fff' stroke-width='4'/%3E%3Cpath d='M32 19v9M32 44v9M15 36h9M40 36h9' stroke='%23fff' stroke-width='4' stroke-linecap='round'/%3E%3C/svg%3E")


def shell(title, desc, canonical, og_image, body, jsonld, keywords='', extra_head=''):
    return f'''<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="google-adsense-account" content="ca-pub-1228559005793652">
<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-1228559005793652" crossorigin="anonymous"></script>
<title>{e(title)}</title>
<meta name="description" content="{e(desc)}">
<meta name="keywords" content="{e(keywords)}">
<meta name="robots" content="index,follow,max-image-preview:large,max-snippet:-1">
<meta name="theme-color" content="#fff8f0" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#17100b" media="(prefers-color-scheme: dark)">
<link rel="canonical" href="{e(canonical)}">
<meta property="og:type" content="article">
<meta property="og:title" content="{e(title)}">
<meta property="og:description" content="{e(desc)}">
<meta property="og:url" content="{e(canonical)}">
<meta property="og:site_name" content="오늘 뭐 먹지?">
<meta property="og:image" content="{e(og_image)}">
<meta property="og:image:width" content="800">
<meta property="og:image:height" content="420">
<meta property="og:locale" content="ko_KR">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{e(title)}">
<meta name="twitter:description" content="{e(desc)}">
<meta name="twitter:image" content="{e(og_image)}">
<link rel="icon" href="{FAVICON}">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css">
<link rel="stylesheet" href="../seo.css?v=2.2.0">
{extra_head}
<script type="application/ld+json">
{json.dumps(jsonld, ensure_ascii=False, separators=(',', ':'))}
</script>
</head>
<body>
<header class="seo-top"><div class="seo-wrap">
  <a class="seo-brand" href="../"><span class="mark" aria-hidden="true">🍱</span>오늘 뭐 먹지?</a>
  <nav class="seo-nav"><a href="../worldcup.html">메뉴 월드컵</a><a href="../#guide">사용법</a><a href="/start/">내 도구</a></nav>
</div></header>
<main class="seo-wrap">
{body}
</main>
<footer class="foot"><div class="seo-wrap">
  <p><b>오늘 뭐 먹지?</b> — 점심·저녁·야식 메뉴 추천 룰렛 · 회원가입·설치 없이 무료</p>
  <p class="foot-nav"><a href="../">룰렛 돌리기</a><a href="../worldcup.html">메뉴 이상형 월드컵</a><a href="/privacy.html">개인정보 처리방침</a><a href="/about.html">서비스 소개</a><a href="/terms.html">이용약관</a><a href="/contact.html">문의</a><a href="/start/">도구 모음</a></p>
  <p class="note">가격·칼로리는 1인분 기준 참고용 어림값이며 실제 식당·브랜드와 다를 수 있습니다. 이 사이트는 식당·배달 플랫폼과 무관한 개인 제작 무료 도구이고 광고 수익으로 운영됩니다.</p>
</div></footer>
<script src="../ads.js?v=1" defer></script>
</body>
</html>
'''


def faq_ld(items):
    return {'@type': 'FAQPage', 'mainEntity': [
        {'@type': 'Question', 'name': qq, 'acceptedAnswer': {'@type': 'Answer', 'text': aa}} for qq, aa in items]}


# ── 메뉴 페이지 본문 ──
TAGLINE = {
    '한식': '집밥 같은 익숙함이 강점인 한식 메뉴입니다.',
    '중식': '불맛과 기름진 풍미로 든든함을 주는 중식 메뉴입니다.',
    '일식': '재료의 맛을 살린 담백한 일식 메뉴입니다.',
    '양식': '기름지고 부드러운 맛으로 분위기를 내기 좋은 양식 메뉴입니다.',
    '분식·패스트': '가볍게 빠르게 먹기 좋은 분식·패스트푸드 메뉴입니다.',
    '아시안': '향신료와 새콤한 소스로 색다른 맛을 내는 아시안 메뉴입니다.',
    '카페·간식': '한 끼보다 간식이나 디저트로 즐기기 좋은 메뉴입니다.',
}
SIT_SENT = {
    '혼밥': '혼자서도 부담 없이 한 그릇으로 먹기 좋습니다.',
    '회식·모임': '여럿이 둘러앉아 나눠 먹기 좋아 회식·모임 자리에 자주 오릅니다.',
    '비·국물': '국물이 있어 비 오는 날이나 속을 데우고 싶은 날 잘 맞습니다.',
    '해장': '국물과 진한 맛이 있어 술자리 다음 날 해장 메뉴로도 찾습니다.',
    '다이어트': '열량이 비교적 낮고 단백질을 챙기기 쉬워 가볍게 먹는 날에 어울립니다.',
    '고단백': '단백질 비중이 높아 운동하는 날이나 오후에 힘을 써야 하는 날에 좋습니다.',
    '야식': '늦은 밤 출출할 때 한 끼나 안주로 먹기 좋습니다.',
    '매운맛': '매콤한 맛으로 입맛을 살리는 메뉴입니다.',
}


def menu_sentences(m):
    n, t, k, price = m['n'], m['t'], m['k'], m['price']
    tags = [x for x in m['s']]
    p1 = (f"{n}{josa(n, '은/는')} {t} 메뉴입니다. 1인분 가격은 대략 {price}, 열량은 약 {k:,}kcal 정도로 봅니다. "
          f"{m['r']}")
    # 두 번째 문단: 상황·영양 특징
    bits = []
    if '다이어트' in tags:
        bits.append('약 550kcal 이하이거나 단백질 중심으로 짜인 메뉴라 다이어트 중 점심으로도 무리하지 않습니다.')
    if '고단백' in tags:
        bits.append('닭가슴살·생선·회·두부처럼 단백질 재료가 중심이라 포만감이 오래갑니다.')
    if '비·국물' in tags:
        bits.append('국물이 있어 속을 데워 주고, 밥을 말면 한 끼로 충분합니다.')
    if '회식·모임' in tags:
        bits.append('양이 넉넉하고 나눠 먹기 좋아 여럿이 먹는 자리에 잘 어울립니다.')
    if '혼밥' in tags:
        bits.append('한 그릇으로 끝나 혼자 먹을 때도 주문과 식사가 간단합니다.')
    if '야식' in tags:
        bits.append('늦은 밤에도 부담이 적은 편이라 야식이나 안주로도 찾습니다.')
    if '매운맛' in tags:
        bits.append('매콤한 맛이 있어 입맛이 떨어졌을 때 선택하기 좋습니다.')
    if not bits:
        bits.append('특별한 상황을 가리지 않아 아무 날이나 무난하게 고를 수 있는 메뉴입니다.')
    p2 = ' '.join(bits[:3])
    p3 = (f"곁들이면 좋은 사이드는 {', '.join(m['sides'])}입니다. "
          f"가격대는 {price}이고, 같은 조건에서 더 싼 메뉴를 원하면 「1만 원 이하」 필터를 켜면 됩니다.")
    return [p1, p2, p3]


def menu_faq(m):
    n, k, price = m['n'], m['k'], m['price']
    subj = with_josa(n, '은/는')
    sides_text = ', '.join(m['sides'])
    out = [
        [f"{n} 칼로리는 얼마나 되나요?",
         f"약 {k:,}kcal입니다. 밥이 함께 나오는 메뉴는 밥을 포함한 1인분 기준 어림값이고, 식당·양·조리법에 따라 달라질 수 있습니다."],
        [f"{n} 가격은 얼마쯤인가요?",
         f"1인분 기준 대략 {price} 정도입니다. 지역과 식당에 따라 차이가 있고, 배달 주문은 배달팁이 더 붙습니다."],
        [f"{n}{josa(n, '은/는')} 다이어트 중에 먹어도 괜찮나요?",
         ("550kcal 안팎으로 열량이 낮은 편이라 가볍게 먹기 좋습니다. 다만 소스·밥의 양에 따라 달라지니 드레싱은 따로 받는 편이 좋습니다."
          if '다이어트' in m['s'] else
          f"열량이 약 {k:,}kcal로 낮지 않은 편입니다. 다이어트 중이라면 양을 줄이거나 밥을 반 공기만 주문하고, 다른 끼니를 가볍게 조절하세요.")],
        [f"{n}{josa(n, '과/와')} 잘 어울리는 사이드는?",
         f"{sides_text}{josa(m['sides'][-1], '이/가')} 잘 어울립니다. 국물 메뉴라면 깍두기와 계란말이, 면 요리라면 김치와 군만두를 곁들이는 편이 무난합니다."],
    ]
    return out


def menu_page(m):
    n = m['n']
    slug = m['slug']
    url = f"{BASE}/m/{slug}.html"
    og = f"{BASE}/og/{slug}.png"
    title = f"{n} 칼로리·가격 – 오늘 점심 {n} 어때요?"
    desc = (f"{n} 1인분 가격은 {m['price']}, 칼로리는 약 {m['k']:,}kcal. {m['r']} "
            f"잘 어울리는 사이드는 {', '.join(m['sides'])}. 점심·저녁·야식 메뉴 추천이 필요할 때 룰렛으로 3초 만에 골라보세요.")
    desc = desc[:158] if len(desc) > 158 else desc
    keywords = f"{n}, {n} 칼로리, {n} 가격, {n} 맛집, 오늘 뭐 먹지, 점심 메뉴 추천, 점메추"

    pick = [n] + m['similar']
    roulette = '../?items=' + q(','.join(pick))
    map_url = 'https://map.naver.com/p/search/' + q(n)
    paras = menu_sentences(m)
    tags = m['s']
    tag_html = ''.join(f'<li>#{e(t)}</li>' for t in tags) if tags else '<li>#아무 때나</li>'

    rel = []
    for sn in m['similar']:
        sm = BY_NAME[sn]
        rel.append(f'''      <a class="mcard" href="../m/{sm['slug']}.html">
        <img src="../illus/{sm['slug']}.svg?v=2.1" alt="{e(sm['n'])} 일러스트" width="150" height="150" loading="lazy">
        <b>{e(sm['n'])}</b><span>{e(sm['t'])} · <span class="price">{e(sm['price'])}</span></span>
        <span>약 {sm['k']:,}kcal</span></a>''')
    rel_html = '\n'.join(rel)

    # 같은 종류 메뉴 더 보기
    same_type = [x for x in MENUS if x['t'] == m['t'] and x['n'] != n][:10]
    same_html = ''.join(f'<a href="../m/{x["slug"]}.html">{e(x["n"])}</a>' for x in same_type)

    sit_links = ''.join(f'<a href="../s/{s["slug"]}.html">{e(s["short"])}</a>' for s in SITS)

    body = f'''  <nav class="crumbs" aria-label="위치"><a href="../">오늘 뭐 먹지?</a><span class="sep">›</span><a href="../#guide">메뉴 사전</a><span class="sep">›</span><span>{e(n)}</span></nav>

  <section class="hero">
    <div class="hero-art"><img src="../illus/{slug}.svg?v=2.1" alt="{e(n)} 일러스트" width="300" height="300"></div>
    <div>
      <p class="kicker">{e(m['t'])} · {e(m['price'])}</p>
      <h1>{e(n)} 칼로리·가격</h1>
      <p class="lead">오늘 점심 <strong>{e(n)}</strong> 어때요? 1인분 가격은 대략 <strong>{e(m['price'])}</strong>, 열량은 약 <strong>{m['k']:,}kcal</strong>입니다. {e(m['r'])}</p>
      <div class="stat-row">
        <div><span>예상 가격</span><b>{e(m['price'])}</b></div>
        <div><span>칼로리</span><b>약 {m['k']:,}kcal</b></div>
        <div><span>종류</span><b>{e(m['t'])}</b></div>
      </div>
      <div class="cta-row">
        <a class="btn primary" href="{roulette}">🎡 이 메뉴 포함 룰렛 돌리기</a>
        <a class="btn map" href="{e(map_url)}" target="_blank" rel="noopener">📍 근처 {e(n)} 찾기</a>
      </div>
    </div>
  </section>

  <section class="block">
    <h2>{e(n)}, 이런 메뉴예요</h2>
    <p>{e(paras[0])}</p>
    <p>{e(paras[1])}</p>
    <p>{e(paras[2])}</p>
    <h3>이 메뉴가 잘 맞는 상황</h3>
    <ul class="taglist">{tag_html}</ul>
  </section>

  <section class="block">
    <h2>잘 어울리는 사이드</h2>
    <ul class="sidelist">{''.join(f'<li>{e(s)}</li>' for s in m['sides'])}</ul>
    <p style="margin-top:12px">같이 주문하면 든든함이 올라가지만, 열량도 함께 올라갑니다. 가볍게 먹고 싶은 날에는 사이드를 하나만 고르세요.</p>
  </section>

  <section class="block">
    <h2>비슷한 메뉴 3개</h2>
    <div class="related">
{rel_html}
    </div>
    <h3>{e(m['t'])} 메뉴 더 보기</h3>
    <div class="chip-links">{same_html}</div>
  </section>

  <section class="block">
    <h2>{e(n)} 배달로 시키기</h2>
    <p>매장에 가기 어려운 날에는 배달 앱에서 <strong>{e(n)}</strong>을 검색해 보세요. 배달의민족·쿠팡이츠 모두 일반 검색 링크이며, 이 사이트는 어느 플랫폼과도 제휴 관계가 없습니다.</p>
    <div class="cta-row">
      <a class="btn" href="https://www.baemin.com/" target="_blank" rel="noopener nofollow">🛵 배달의민족</a>
      <a class="btn" href="https://www.coupangeats.com/" target="_blank" rel="noopener nofollow">🛵 쿠팡이츠</a>
      <a class="btn map" href="{e(map_url)}" target="_blank" rel="noopener">📍 지도에서 찾기</a>
    </div>
    <p class="note" style="margin-top:10px">앱을 열고 검색창에 「{e(n)}」{josa(n, "을/를")} 입력하면 근처 식당을 볼 수 있습니다.</p>
  </section>

  <section class="block faq">
    <h2>{e(n)} 자주 묻는 질문</h2>
{''.join(f'    <details><summary>{e(qq)}</summary><p>{e(aa)}</p></details>' + chr(10) for qq, aa in menu_faq(m))}  </section>

  <section class="block">
    <h2>다른 상황으로 찾기</h2>
    <div class="chip-links">{sit_links}</div>
    <p class="note" style="margin-top:12px">상황을 고르면 그 조건에 맞는 메뉴만 모아 룰렛으로 바로 골라 줍니다.</p>
  </section>

  <div class="ad-slot" aria-label="광고"><ins class="adsbygoogle" style="display:block;width:100%;min-height:90px" data-ad-client="ca-pub-1228559005793652" data-ad-format="auto" data-full-width-responsive="true"></ins></div>
'''

    jsonld = {'@context': 'https://schema.org', '@graph': [
        faq_ld(menu_faq(m)),
        {'@type': 'ItemList', 'name': f'{n}{josa(n, "과/와")} 비슷한 메뉴', 'itemListElement': [
            {'@type': 'ListItem', 'position': i + 1, 'name': s, 'url': f"{BASE}/m/{BY_NAME[s]['slug']}.html"}
            for i, s in enumerate(m['similar'])]},
        {'@type': 'BreadcrumbList', 'itemListElement': [
            {'@type': 'ListItem', 'position': 1, 'name': '오늘 뭐 먹지?', 'item': f'{BASE}/'},
            {'@type': 'ListItem', 'position': 2, 'name': '메뉴 사전', 'item': f'{BASE}/#guide'},
            {'@type': 'ListItem', 'position': 3, 'name': n, 'item': url},
        ]},
    ]}
    return slug, shell(title, desc, url, og, body, jsonld, keywords)


# ── 상황 페이지 ──
def sit_pool(s):
    f = s['filter']
    if f.get('items'):
        return [BY_NAME[x] for x in f['items'] if x in BY_NAME]
    out = []
    for m in MENUS:
        if f.get('sit') and not set(f['sit']) & set(m['s']):
            continue
        if f.get('budget') and m['p'] not in f['budget']:
            continue
        if f.get('type') and m['t'] not in f['type']:
            continue
        out.append(m)
    # 대표성: 태그 일치 → 가격대 분산 → 이름
    def key(m):
        hit = len(set(f.get('sit', [])) & set(m['s']))
        return (-hit, m['p'], m['n'])
    out.sort(key=key)
    # 가격대가 한쪽으로 몰리지 않게 앞쪽을 섞듯 정렬
    buckets = {'low': [], 'mid': [], 'high': []}
    for m in out:
        buckets[m['p']].append(m)
    mixed = []
    order = ['low', 'mid', 'high', 'low', 'mid', 'high']
    i = 0
    while len(mixed) < len(out):
        b = buckets[order[i % len(order)]]
        if b:
            mixed.append(b.pop(0))
        else:
            for k2 in ['low', 'mid', 'high']:
                if buckets[k2]:
                    mixed.append(buckets[k2].pop(0))
                    break
        i += 1
    return mixed


def sit_query(s):
    f = s['filter']
    if f.get('items'):
        return '../?items=' + q(','.join(f['items']))
    parts = []
    if f.get('sit'):
        parts.append('sit=' + q(','.join(f['sit'])))
    if f.get('budget'):
        parts.append('budget=' + q(','.join(f['budget'])))
    if f.get('type'):
        parts.append('type=' + q(','.join(f['type'])))
    return '../?' + '&'.join(parts)


def sit_page(s):
    pool = sit_pool(s)
    count = len(pool)
    url = f"{BASE}/s/{s['slug']}.html"
    og = f"{BASE}/og/s-{s['slug']}.png"
    title = f"{s['label']} 추천 – {count}가지 중 룰렛으로 3초 만에"
    desc = (f"{s['label']} 고민 끝. {s['desc']} 조건에 맞는 메뉴 {count}가지를 한 번에 보고, 룰렛을 돌리면 3초 만에 하나로 정해집니다.")[:158]
    keywords = f"{s['short']}, {s['label']}, 점심 메뉴 추천, 오늘 뭐 먹지, 메뉴 룰렛, 점메추"
    cards = []
    for m in pool:
        cards.append(f'''      <a class="mcard" href="../m/{m['slug']}.html">
        <img src="../illus/{m['slug']}.svg?v=2.1" alt="{e(m['n'])} 일러스트" width="150" height="150" loading="lazy">
        <b>{e(m['n'])}</b><span>{e(m['t'])} · <span class="price">{e(m['price'])}</span></span>
        <span>약 {m['k']:,}kcal</span></a>''')
    cards_html = '\n'.join(cards)
    faq = s['faq']
    tips = ''.join(f'<li>{e(t)}</li>' for t in s['tips'])
    others = ''.join(f'<a href="../s/{x["slug"]}.html">{e(x["short"])}</a>' for x in SITS if x['slug'] != s['slug'])
    intro = ''.join(f'<p>{e(p)}</p>' for p in s['intro'])
    body = f'''  <nav class="crumbs" aria-label="위치"><a href="../">오늘 뭐 먹지?</a><span class="sep">›</span><a href="../#guide">상황별 추천</a><span class="sep">›</span><span>{e(s['short'])}</span></nav>

  <section class="hero">
    <div class="hero-art"><img src="../illus/cat-{SIT_CAT.get(s['slug'], 'hansik')}.svg?v=2.1" alt="{e(s['label'])} 일러스트" width="300" height="300"></div>
    <div>
      <p class="kicker">{e(s['chip1'])} · {e(s['chip2'])}</p>
      <h1>{e(s['label'])} 추천</h1>
      <p class="lead">{e(s['desc'])}</p>
      <div class="stat-row">
        <div><span>조건에 맞는 메뉴</span><b>{count}가지</b></div>
        <div><span>고르는 데 걸리는 시간</span><b>3초</b></div>
        <div><span>가격</span><b>무료</b></div>
      </div>
      <div class="cta-row">
        <a class="btn primary" href="{sit_query(s)}">🎡 {e(s['short'])} 룰렛 돌리기</a>
        <a class="btn" href="../worldcup.html">⚔️ 메뉴 월드컵</a>
      </div>
    </div>
  </section>

  <section class="block">
    <h2>{e(s['label'])}, 이렇게 고르세요</h2>
    {intro}
    <h3>고를 때 팁</h3>
    <ul class="seo-list">
      {tips}
    </ul>
  </section>

  <section class="block">
    <h2>{e(s['label'])} 후보 {count}가지</h2>
    <p>아래 메뉴를 누르면 칼로리·가격·사이드 추천을 볼 수 있고, 맨 위 버튼을 누르면 이 후보들로 룰렛이 바로 세팅됩니다.</p>
    <div class="related">
{cards_html}
    </div>
  </section>

  <section class="block faq">
    <h2>{e(s['short'])} 자주 묻는 질문</h2>
{''.join(f'    <details><summary>{e(qq)}</summary><p>{e(aa)}</p></details>' + chr(10) for qq, aa in faq)}  </section>

  <section class="block">
    <h2>다른 상황도 골라보세요</h2>
    <div class="chip-links">{others}</div>
  </section>

  <div class="ad-slot" aria-label="광고"><ins class="adsbygoogle" style="display:block;width:100%;min-height:90px" data-ad-client="ca-pub-1228559005793652" data-ad-format="auto" data-full-width-responsive="true"></ins></div>
'''
    jsonld = {'@context': 'https://schema.org', '@graph': [
        faq_ld(faq),
        {'@type': 'ItemList', 'name': f"{s['label']} 후보", 'numberOfItems': count, 'itemListElement': [
            {'@type': 'ListItem', 'position': i + 1, 'name': m['n'], 'url': f"{BASE}/m/{m['slug']}.html"}
            for i, m in enumerate(pool)]},
        {'@type': 'BreadcrumbList', 'itemListElement': [
            {'@type': 'ListItem', 'position': 1, 'name': '오늘 뭐 먹지?', 'item': f'{BASE}/'},
            {'@type': 'ListItem', 'position': 2, 'name': '상황별 추천', 'item': f'{BASE}/#guide'},
            {'@type': 'ListItem', 'position': 3, 'name': s['label'], 'item': url},
        ]},
    ]}
    return s['slug'], count, shell(title, desc, url, og, body, jsonld, keywords)


# ── menus.js 재생성 ──
def write_menus_js():
    lines = ['/* 메뉴 데이터 — 자동 생성(build/build.py). 직접 고치지 말고 data/menus.json 또는 build/make_data.py를 고치세요.',
             '   n 이름 · e 이모지 · t 종류 · p 가격대 · k 칼로리 · s 상황 태그 · x 못 먹는 재료 · r 추천 이유',
             '   slug 정적 페이지 주소 · price 가격 문구 · sides 사이드 · similar 비슷한 메뉴 */',
             'window.LUNCH_MENUS = [']
    for m in MENUS:
        obj = {'n': m['n'], 'e': m['e'], 't': m['t'], 'p': m['p'], 'k': m['k'], 's': m['s'], 'x': m['x'],
               'r': m['r'], 'slug': m['slug'], 'price': m['price'], 'sides': m['sides'], 'similar': m['similar']}
        lines.append('  ' + json.dumps(obj, ensure_ascii=False, separators=(',', ':')) + ',')
    lines.append('];')
    open(os.path.join(ROOT, 'menus.js'), 'w', encoding='utf-8').write('\n'.join(lines) + '\n')


def write_sitemap(menu_pages, sit_pages):
    urls = [f'{BASE}/', f'{BASE}/worldcup.html']
    # 메뉴별 페이지(m/)는 noindex 라 사이트맵에 넣지 않는다(2026-12-21, 애드센스 품질 정리)
    urls += [f'{BASE}/s/{s}.html' for s in sit_pages]
    out = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    for u in urls:
        pri = '1.0' if u.endswith('/lunch/') else '0.8' if u.endswith('worldcup.html') else '0.7' if '/s/' in u else '0.6'
        out.append(f'  <url><loc>{u}</loc><lastmod>{TODAY}</lastmod><changefreq>weekly</changefreq><priority>{pri}</priority></url>')
    out.append('</urlset>')
    open(os.path.join(ROOT, 'sitemap.xml'), 'w', encoding='utf-8').write('\n'.join(out) + '\n')
    return len(urls)


def write_robots():
    p = os.path.join(ROOT, 'robots.txt')
    txt = 'User-agent: *\nAllow: /\n\nSitemap: https://sw391011-png.github.io/lunch/sitemap.xml\n'
    open(p, 'w', encoding='utf-8').write(txt)


def no_index_no_ads(page):
    """메뉴별 자동 생성 페이지: 색인 제외 + 광고 코드 제거."""
    page = re.sub(r'<script[^>]*(?:pagead2|/ads\.js)[^>]*></script>\n?', '', page)
    page = re.sub(r'[ \t]*<div class="ad-slot".*?</div>\n?', '', page, flags=re.S)
    return page.replace('content="index,follow,max-image-preview:large,max-snippet:-1"', 'content="noindex,follow"', 1)


def main():
    os.makedirs(os.path.join(ROOT, 'm'), exist_ok=True)
    os.makedirs(os.path.join(ROOT, 's'), exist_ok=True)
    write_menus_js()
    mslugs = []
    for m in MENUS:
        slug, page = menu_page(m)
        page = no_index_no_ads(page)
        open(os.path.join(ROOT, 'm', slug + '.html'), 'w', encoding='utf-8').write(page)
        mslugs.append(slug)
    sslugs = []
    counts = {}
    for s in SITS:
        slug, count, page = sit_page(s)
        open(os.path.join(ROOT, 's', slug + '.html'), 'w', encoding='utf-8').write(page)
        sslugs.append(slug)
        counts[slug] = count
    n = write_sitemap(mslugs, sslugs)
    write_robots()
    print(f'menu pages: {len(mslugs)} · situation pages: {len(sslugs)} · sitemap urls: {n}')
    print('situation counts:', json.dumps(counts, ensure_ascii=False))
    print('stats:', STATS)


if __name__ == '__main__':
    main()
