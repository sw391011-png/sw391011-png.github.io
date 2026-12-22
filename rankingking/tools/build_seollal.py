"""🧧 설 선물 페이지(season/seollal.html) 보강 — build_static.season_pages() 가 설 페이지를 만들 때 부른다.

season_pages() 의 시즌 공통 목록(가격대 묶음·분류별 후보)은 그대로 두고, 설 페이지에만 이런 칸을 더한다.

- 받는 사람별 설 선물: 부모님·시댁/처가 어른·직장 상사·동료·거래처, 칸마다 3~6개와 고르는 기준.
  상품 고르는 규칙은 build_gift(= gift/gift.js)와 같다(몰 안 순위 점수, 몰당 2개, 소모품·가구 제외, 한 페이지 안 중복 없음).
- 예산별로 보기: gift/ 예산 페이지 4장 링크와 구간마다 오늘 1위 1개.
- 설 선물 보낼 때 알아 둘 것: 청탁금지법 선물 가액(공식 출처 링크)과 택배 마감 안내.
- 화면에 보이는 짧은 FAQ 3개(FAQPage 마크업은 넣지 않는다 — 구글이 정부·의료 사이트로 리치 결과를 줄였다).

build_static 을 다시 import 하지 않으려고 모듈 자체(bs)를 인자로 받는다(build_gift 와 같은 이유).
"""
from html import escape

import build_gift as bg

# 받는 사람별 설 선물: (키, 이름, 낱말, 우선 몰, (가격 하한, 상한), 고르는 기준)
# 하한은 '설 선물'로 보내기에 너무 싼 낱개 상품(1천 원짜리 쉐이크 등)을 빼려는 것이다.
# 낱말은 build_gift.PEOPLE 을 바탕으로 설 선물(선물세트·정육·과일·한과·건강식품) 쪽으로 좁혔다.
SEOLLAL_PEOPLE = (
    ("parents", "부모님",
     ("홍삼", "건강", "영양", "비타민", "유산균", "안마", "마사지", "찜질", "온열", "전기요", "선물세트", "한우",
      "과일", "견과", "꿀", "한과", "약과", "곶감", "굴비", "참기름", "들기름", "내복"),
     ("kurly", "emart", "costco", "kakao", "samsung", "nobrand"), (20000, 300000),
     "부모님 설 선물은 건강식품·정육·과일 선물세트와 겨울 온열 용품이 많이 팔립니다. 건강식품은 드시는 약과 겹치지 않는지, "
     "정육·과일은 받는 날 집에 계신지(냉장 배송)를 먼저 확인하세요."),
    ("inlaws", "시댁·처가 어른",
     ("선물세트", "한우", "정육세트", "갈비세트", "과일세트", "한과", "약과", "홍삼", "굴비", "곶감", "견과",
      "참기름", "들기름"),
     ("kurly", "emart", "costco", "kakao", "nobrand"), (20000, 300000),
     "시댁·처가에는 식구가 함께 나눠 먹는 선물세트가 무난합니다. 한우·과일처럼 상하기 쉬운 선물은 도착일을 정해 보내고, "
     "식구 수가 많으면 낱개 포장이 많은 한과·견과 세트가 나눠 드리기 편합니다."),
    ("boss", "직장 상사",
     ("홍삼", "선물세트", "견과", "커피", "원두", "티백", "녹차", "와인", "과일세트", "한과", "약과", "꿀"),
     ("kurly", "kakao", "emart", "costco"), (15000, 100000),
     "직장 상사 선물은 부담을 주지 않는 가격의 홍삼·차·견과 세트가 많이 팔립니다. 회사가 정한 선물 규정이 있으면 먼저 "
     "확인하고, 받는 분이 공무원·교원·언론인이면 아래 '설 선물 보낼 때 알아 둘 것'의 한도를 지키세요."),
    ("coworker", "동료",
     ("핸드크림", "텀블러", "머그", "커피", "원두", "드립", "티백", "간식", "쿠키", "초콜릿", "한과", "약과", "견과",
      "마스크팩"),
     ("daiso", "oliveyoung", "kakao", "kurly"), (3000, 30000),
     "동료에게는 여러 명에게 돌리기 쉬운 3만 원 이하의 커피·차·간식·핸드크림이 무난합니다. 같은 상품을 묶음으로 사면 "
     "개당 가격이 내려가고, 향이 강한 제품은 피하는 편이 안전합니다."),
    ("client", "거래처",
     ("선물세트", "한과", "약과", "견과", "커피", "티백", "녹차", "과일세트", "홍삼", "참기름", "들기름"),
     ("kurly", "kakao", "emart", "costco", "nobrand"), (10000, 50000),
     "거래처 선물은 받는 쪽 회사의 선물 규정을 먼저 확인하세요. 상대가 공직자 등이면 일반 선물은 5만 원까지라, 이 칸은 "
     "5만 원 이하 상품만 골랐습니다(농수산물 선물세트는 한도가 다릅니다)."),
)

NOT_FOR_ELDERS = bg.BEAUTY_MALLS + ("musinsa", "uniqlo", "topten", "nike")

# 설 선물 보낼 때 알아 둘 것 — 공식 출처에서 확인한 값만 쓴다(2026-12-22 확인).
LAW_SOURCES = (
    ("https://www.easylaw.go.kr/CSA/template/hwp/csm/911/2-2-3-11/parsed/content.view.html",
     "찾기쉬운 생활법령정보 — 예외적으로 허용되는 금품"),
    ("https://m.korea.kr/briefing/pressReleaseView.do?newsId=156587363",
     "정책브리핑 — 청탁금지법 시행령 개정(2023년 8월)"),
)


def _sections(bs, pool, item_index):
    used, sections, jump, items = set(), [], [], []
    for who, label, words, malls, (lo, cap), note in SEOLLAL_PEOPLE:
        band = {"lo": lo, "hi": cap}
        # 동료 말고는 화장품·옷 몰 상품을 빼고 먹거리·건강식품 위주로 고른다
        # (옷 색 이름 '커피'·'코코아'에 걸리지 않게).
        cand = pool if who == "coworker" else [x for x in pool if x["m"] not in NOT_FOR_ELDERS]
        picks = bg.rank_for(cand, band, who, words, malls, used)
        if len(picks) < bg.MIN_SECTION:
            continue
        for x in picks:
            used.add((x["m"], x["id"]))
            used.add(bg._name_key(x["p"]["name"]))
        items.extend(picks)
        sid = f"seollal-{who}"
        jump.append(f'<a href="#{sid}">{escape(label)}</a>')
        cards = "".join(bs.season_row(x, item_index) for x in picks)
        sections.append(
            f'<section class="ranking-section" id="{sid}"><h2>{escape(label)} 설 선물 {len(picks)}개 '
            f'<small>({cap // 10000}만 원 이하)</small></h2>'
            f'<p class="ranking-basis">{escape(note)}</p>'
            f'<ul class="rk-cards" role="list">{cards}</ul></section>')
    return sections, jump, items


def _budget_block(bs, pool, item_index):
    rows = []
    for b in bg.BUDGETS[:4]:
        picks = bg.rank_any(pool, b)
        path = f"{bg.GIFT_DIR}/{b['slug']}.html"
        top = ""
        if picks:
            x = picks[0]
            top = (f' — 오늘 1위: {escape(x["p"]["name"])} ({escape(x["ml"])}, {x["price"]:,}원)')
        rows.append(f'<li>{bs.link(path, b["h1"])}{top}</li>')
    return (
        '<section class="ranking-section" id="seollal-budget"><h2>예산별로 보기</h2>'
        '<p class="ranking-basis">예산부터 정했다면 예산 페이지에서 연인·부모님·친구·직장 동료·아이별로 오늘 랭킹 선물을 볼 수 '
        '있습니다. 오늘 1위는 구간 안에서 선물로 많이 찾는 상품 가운데 몰 랭킹 순위가 가장 앞선 상품입니다.</p>'
        f'<ul>{"".join(rows)}</ul></section>')


def _law_block(bs):
    src = " · ".join(bs.source(u, t) for u, t in LAW_SOURCES)
    return (
        '<section id="seollal-rules"><h2>설 선물 보낼 때 알아 둘 것</h2>'
        '<p><strong>공무원·교원·언론인에게 보내는 선물(청탁금지법)</strong>: 일반 선물은 5만 원까지, 농수산물과 농수산가공품'
        '(농수산물이 원재료의 50%를 넘는 가공품)은 15만 원까지입니다. 설·추석 기간(명절 전 24일부터 명절 후 5일까지)에는 '
        '농수산물·농수산가공품만 30만 원까지로 늘어납니다. 2027년 설(2월 7일)이라면 1월 14일부터 2월 12일까지가 이 기간입니다. '
        '한도를 넘으면 선물 전체가 금지되니 일부만 돌려받는 방식은 안 됩니다.</p>'
        '<p>상품권은 물품·용역 교환권(모바일 교환권 등)만 선물 한도 안에서 되고, 백화점 상품권처럼 금액이 적힌 상품권은 '
        '안 됩니다. 한도 안이라도 인허가·평가처럼 직무와 바로 관련된 상대에게는 선물을 할 수 없습니다. 이 법은 공직자 등에게 '
        '적용되며, 일반 회사끼리는 각 회사의 규정을 따르면 됩니다. 구체적인 경우는 국민권익위원회(110, 1398)에 '
        f'물어볼 수 있습니다.</p><p class="ranking-basis">출처: {src}</p>'
        '<p><strong>택배</strong>: 택배사마다 설 전 주에 접수를 마감하고, 냉장·냉동 상품은 더 일찍 마감하기도 합니다. '
        '주문 전에 판매처의 배송 예정일과 택배사 공지를 확인하세요.</p></section>')


def _faq_block():
    qa = (
        ("순위는 어떻게 정하나요?",
         "매일 아침 19개 쇼핑몰 공식 랭킹을 모은 뒤, 상품명·분류에 설 선물 낱말이 있는 상품과 받는 사람별 낱말에 맞는 상품을 "
         "몰 안 순위가 높은 순으로 놓습니다. 광고나 협찬으로 순서를 바꾸지 않습니다."),
        ("가격은 언제 기준인가요?",
         "매일 아침 수집한 각 쇼핑몰 랭킹의 표시 가격이며 쿠폰·카드 할인·배송비는 반영하지 않았습니다. 결제 전에 판매처에서 "
         "최종 가격과 구성품을 확인하세요."),
        ("공무원에게 설 선물을 보내도 되나요?",
         "직무와 바로 관련이 없다면 일반 선물 5만 원, 농수산물·농수산가공품 15만 원(설 전 24일~설 후 5일에는 30만 원)까지 "
         "됩니다. 자세한 내용은 위 '설 선물 보낼 때 알아 둘 것'을 보세요."),
    )
    body = "".join(f"<details><summary>{escape(q)}</summary><p>{escape(a)}</p></details>" for q, a in qa)
    return f'<section id="seollal-faq"><h2>자주 묻는 질문</h2>{body}</section>'


def build(bs, item_index, canonical):
    """설 페이지에 더할 조각들. season_pages() 가 hero 아래(top)·목록 아래(bottom)에 끼운다."""
    pool = bg._pool(bs)
    sections, jump, items = _sections(bs, pool, item_index)
    top = ""
    if sections:
        top = ('<section class="ranking-section" id="seollal-people"><h2>받는 사람별 설 선물</h2>'
               '<p class="ranking-basis">받는 사람마다 많이 고르는 품목과 가격대가 달라 칸을 나눴습니다. 같은 상품은 한 칸에만 '
               '넣었고, 카드 왼쪽 위 숫자는 그 몰 랭킹 순위입니다.</p></section>\n    '
               + "\n    ".join(sections) + "\n    ")
    top += _budget_block(bs, pool, item_index) + "\n    "
    bottom = _law_block(bs) + _faq_block()
    links = [bs.link("gift/", "🎁 예산·받는 사람으로 선물 골라 보기")]
    yearend = getattr(bs, "YEAREND_DONE", {}).get("path") or (
        bs.YEAREND_PATH if (bs.ROOT / bs.YEAREND_PATH).exists() else "")
    if yearend:
        links.append(bs.link(yearend, "📅 2026 연말 결산"))
    bottom += f'<p class="ranking-links">{" · ".join(links)}</p>'
    jsonld = []
    if items:
        jsonld.append({"@type": "ItemList", "@id": canonical + "#people", "name": "받는 사람별 설 선물",
                       "numberOfItems": len(items),
                       "itemListElement": [{"@type": "ListItem", "position": i, "item": bg._item_ld(bs, x, canonical)}
                                           for i, x in enumerate(items, 1)]})
    jump_html = "".join(jump) + '<a href="#seollal-budget">예산별</a><a href="#seollal-rules">선물 한도</a>'
    return {"top": top, "bottom": bottom, "jsonld": jsonld, "jump": jump_html, "count": len(items)}
