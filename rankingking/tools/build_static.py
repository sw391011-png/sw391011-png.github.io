"""Regenerate published HTML snapshots after updating data/*.json.

- malls/{key}.html : 17개 쇼핑몰 + 자동차 2개 브랜드 전체 정적 랭킹 페이지 (제목·설명·JSON-LD·내부 링크·몰별 OG 이미지)
- total.html       : 통합 랭킹 페이지의 JSON-LD 블록(JSONLD 주석 사이)만 갱신
- index.html       : 홈 급상승 목록(HOME-*), 몰별 링크(MALL-LINKS)
- sitemap.xml      : 위에서 만든 모든 정적 페이지
"""
import argparse
from datetime import date, timedelta
from html import escape
import json
import math
import re
import sys
from pathlib import Path
from urllib.parse import urlencode, urlsplit
from xml.etree import ElementTree as ET

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_deal_signals  # noqa: E402  가격 신호·교차 비교 자료 생성
import build_weekly  # noqa: E402  주간 가격·순위 변동

ROOT = Path(__file__).resolve().parents[1]          # rankingking/ — 만들어지는 페이지와 원자료(data/)
# 2026-12-14 주소 이전 마무리: 원자료도 /rankingking/data/ 로 옮겼다(수집기 build_site_data.py 도 같은 경로에 씀).
DATA_ROOT = ROOT
BASE = "https://sw391011-png.github.io/rankingking/"
SITE = "랭킹킹"
TOP_N = 30
OG_IMAGE = BASE + "og.png"
OG_IMAGE_ALT = "랭킹킹 — 17개 쇼핑몰 + 자동차 2개 브랜드 인기순위, 쇼핑몰 통합 TOP 100, OTT 순위, 할인쿠폰"
OG_DIR = "og"                 # 몰별 공유 썸네일(og/{몰}.png, 1200×630)
OG_SIZE = (1200, 630)
PRICE_MIN_DAYS = 30          # 가격 변동 페이지는 30일 이상 관측된 상품만
ARCHIVE_DIR = "archive"      # 주간 아카이브(archive/YYYY-MM-wN.html)
PRICE_DIR = "price"          # 상품별 가격 변동 페이지(price/{슬러그}.html)
PRICE_PAGE_CAP = 300         # 한 번에 만드는 가격 변동 페이지 수 상한
MALL_COUNT_TEXT = "17개 쇼핑몰 + 자동차 2개 브랜드"
# 몰별 OG 이미지를 만들었는지(키 -> 이미지 주소). page()가 og:image로 쓴다.
OG_READY = {}
# 가격 관측 일수(보고용)
PRICE_STATS = {"max_days": 0, "malls": {}}

# key -> (제목, 설명, 탭 목록(None이면 데이터의 모든 탭), 구매 전 확인 팁)
MALLS = {
    "daiso": dict(
        title="다이소 인기상품 순위 TOP 30 ({date}) · 추천템 급상승·일간·주간 | 랭킹킹",
        desc="다이소몰 공식 판매 랭킹을 급상승·일간·주간으로 나눠 상위 30개 상품의 이름과 가격, 공식 상품 링크를 한 번에 정리했습니다. 1,000원 주방·수납·문구용품부터 시즌 상품까지 매일 갱신됩니다.",
        tabs=None,
        tip="일간은 당일 후보를, 주간은 며칠에 걸쳐 많이 고른 상품을 살피는 데 쓰세요. 같은 가격이라면 티슈는 매수, 물티슈는 매수와 크기를 함께 보세요. 매장에서 살 때는 상품 번호와 방문할 매장의 재고를 확인하세요.",
    ),
    "oliveyoung": dict(
        title="올리브영 랭킹 인기순위 TOP 30 ({date}) · 판매 베스트 | 랭킹킹",
        desc="올리브영 공식 판매 랭킹 상위 30개를 순위·가격·공식몰 링크로 정리했습니다. 마스크팩·선크림·기획세트처럼 지금 많이 팔리는 화장품을 장바구니에 담기 전에 비교해 보세요.",
        tabs=("selling",),
        tip="마스크팩이나 기획세트는 선택한 옵션의 매수와 증정품 구성부터 보세요. 쿠폰 적용 뒤의 결제액을 실제 사용할 매수로 나누면 구성이 다른 상품도 비교하기 쉽습니다.",
    ),
    "naver": dict(
        title="네이버 쇼핑 인기순위 ({date}) · 구매·조회 베스트 TOP 30 | 랭킹킹",
        desc="네이버플러스 스토어의 최근 1일 구매 많은 순·많이 본 순 베스트를 각각 상위 30개씩 정리했습니다. eSIM, 생활용품처럼 지금 네이버에서 많이 사고 많이 보는 상품을 순위와 가격으로 확인하세요.",
        tabs=("buy", "click"),
        tip="당일 관심을 받은 품목을 찾으려면 조회 목록을, 구매 후보를 추리려면 구매 목록을 먼저 보세요. eSIM은 여행 전체 기간 동안 사용할 옵션 가격과 데이터 한도, 개통 조건을 확인하세요.",
    ),
    "costco": dict(
        title="코스트코 추천템 인기순위 ({date}) · 리뷰·평점 베스트 TOP 30 | 랭킹킹",
        desc="코스트코 코리아 온라인몰은 공개 판매 순위가 없어 공식 리뷰 수와 평점 순으로 상위 상품을 정리했습니다. 대용량 생필품·식품을 사기 전에 리뷰 수, 별점, 가격을 함께 보세요.",
        tabs=("review", "rating"),
        tip="리뷰가 많은 순서와 별점이 높은 순서를 나눠 보세요. 대용량 생필품은 총액을 롤 수나 총 길이로 나눠 보고, 집에서 실제로 보관할 공간을 확인한 뒤 주문하세요.",
    ),
    "musinsa": dict(
        title="무신사 랭킹 인기순위 ({date}) · 실시간·1일·1주 TOP 30 | 랭킹킹",
        desc="무신사 실시간·1일·1주 랭킹 상위 상품을 순위·가격·공식 상품 링크로 정리했습니다. 매출·조회수·후기 수를 반영한 순위라 지금 무신사에서 인기 있는 패션 아이템을 빠르게 볼 수 있습니다.",
        tabs=("REALTIME", "DAILY", "WEEKLY"),
        tip="무신사 랭킹은 매출·조회수·후기 수를 함께 반영합니다. 실제 결제 금액은 쿠폰과 회원 등급에 따라 달라지니 상품 상세에서 사이즈와 배송비를 확인하세요.",
    ),
    "kurly": dict(
        title="마켓컬리 인기상품 순위 TOP 30 ({date}) · 컬리 추천템 | 랭킹킹",
        desc="마켓컬리 '실시간 인기랭킹' 컬리 추천순 상위 30개를 순위·가격·공식 링크로 정리했습니다. 샛별배송 식품과 간편식 중 지금 많이 담기는 상품을 장보기 전에 확인하세요.",
        tabs=("ranking",),
        tip="컬리 인기랭킹은 추천순이라 판매량 순서와 다를 수 있습니다. 샛별배송 마감 시각과 냉장·냉동 배송비를 상품 페이지에서 확인하세요.",
    ),
    "emart": dict(
        title="이마트몰 베스트 인기순위 ({date}) · 새벽배송 TOP 30 | 랭킹킹",
        desc="이마트몰 공식 베스트 랭킹을 전체·이마트·새벽배송으로 나눠 상위 상품을 정리했습니다. 장보기 목록을 만들 때 순위와 가격을 함께 비교해 보세요.",
        tabs=("all", "emart", "earlymorning"),
        tip="이마트몰 베스트는 전체·이마트·새벽배송 목록이 서로 다릅니다. 매장 픽업과 새벽배송 가능 지역, 최소 주문 금액을 먼저 확인하세요.",
    ),
    "nobrand": dict(
        title="노브랜드 추천템 인기상품 순위 ({date}) · 베스트 | 랭킹킹",
        desc="노브랜드 전문관 공식 베스트 랭킹 상품을 순위·가격·공식 링크로 정리했습니다. 가성비 좋은 간식과 생활용품을 고를 때 지금 많이 팔리는 상품부터 보세요.",
        tabs=("best",),
        tip="노브랜드 상품은 매장별 재고가 다릅니다. 온라인 주문 가능 여부와 매장 판매가가 같은지 상품 페이지에서 확인하세요.",
    ),
    "kakao": dict(
        title="카카오톡 선물하기 순위 TOP 30 ({date}) · 인기 선물 추천 | 랭킹킹",
        desc="카카오톡 선물하기 공식 랭킹(전체 카테고리) 상위 30개를 순위·가격·공식 링크로 정리했습니다. 생일·기념일 선물을 고를 때 지금 많이 선물하는 상품부터 보세요.",
        tabs=("ranking",),
        tip="선물하기 가격은 정가와 할인가가 함께 표시될 수 있습니다. 받는 사람 주소가 필요 없는 모바일 쿠폰인지, 유효기간은 언제까지인지 확인하세요.",
    ),
    "uniqlo": dict(
        title="유니클로 인기순위 TOP 30 ({date}) · 여성·남성·키즈 베스트 | 랭킹킹",
        desc="유니클로 전일 온라인스토어·매장 판매금액 기준 인기순위를 여성·남성·키즈·베이비로 나눠 정리했습니다. 히트텍·플리스처럼 지금 잘 팔리는 의류를 가격과 함께 비교하세요.",
        tabs=("women", "men", "kids", "baby"),
        tip="유니클로 순위는 전일 온라인스토어와 매장 판매금액을 합산한 값입니다. 온라인 재고와 매장 재고가 다르니 사이즈는 상품 페이지에서 확인하세요.",
    ),
    "samsung": dict(
        title="삼성닷컴 판매량순 인기순위 ({date}) · 스마트폰·TV·가전 | 랭킹킹",
        desc="삼성닷컴 제품 목록의 판매량순 정렬을 스마트폰·TV·냉장고·세탁기·에어컨·청소기·모니터로 나눠 정리했습니다. 모델명과 가격을 함께 보고 공식몰에서 사양을 확인하세요.",
        tabs=None,
        tip="삼성닷컴 판매량순은 카테고리별 정렬이라 전체 판매량 순위가 아닙니다. 카드·통신사 할인과 설치 조건은 구매 화면에서 확인하세요.",
    ),
    "nike": dict(
        title="나이키 베스트셀러 인기순위 TOP 30 ({date}) · 운동화·러닝화 | 랭킹킹",
        desc="나이키닷컴 공식 베스트셀러 순위 상위 상품을 순위·가격·공식 링크로 정리했습니다. 러닝화·운동화·의류 중 지금 많이 팔리는 모델과 가격을 확인하세요.",
        tabs=("best",),
        tip="나이키 베스트셀러는 월 단위로 갱신됩니다. 사이즈별 재고와 정가·할인가, 반품 조건을 상품 페이지에서 확인하세요.",
    ),
    "aliexpress": dict(
        title="알리익스프레스 추천템 인기상품 순위 ({date}) · 카테고리별 | 랭킹킹",
        desc="알리익스프레스 코리아 카테고리별 인기상품(누적 판매량 정렬)을 휴대폰·전자·생활가전·홈·뷰티·스포츠·취미 7개 카테고리로 나눠 정리했습니다. 원화 표시가와 판매량을 비교해 보세요.",
        tabs=None,
        tip="알리익스프레스 가격은 환율과 쿠폰에 따라 달라집니다. 배송 예정일, 무료 반품 여부, 관부가세 포함 여부를 주문 전에 확인하세요.",
    ),
    "yes24": dict(
        title="예스24 베스트셀러 순위 TOP 30 ({date}) · 국내도서 종합 | 랭킹킹",
        desc="예스24 국내도서 종합 베스트 상위 30권을 순위·정가·할인가·공식 링크로 정리했습니다. 지금 가장 많이 팔리는 책과 가격을 한눈에 확인하세요.",
        tabs=("best",),
        tip="예스24 베스트는 판매 지수 기준이라 자주 바뀝니다. 정가와 할인가, 적립 포인트, 품절 여부를 함께 보세요.",
    ),
    "aladin": dict(
        title="알라딘 베스트셀러 주간 순위 TOP 30 ({date}) | 랭킹킹",
        desc="알라딘 주간 베스트(국내도서·온라인) 상위 30권을 순위·가격·공식 링크로 정리했습니다. 이번 주 많이 팔린 책을 장바구니에 담기 전에 비교해 보세요.",
        tabs=("weekly",),
        tip="알라딘 주간 베스트는 일주일 단위 집계입니다. 판매가와 중고 최저가, 전자책 가격을 함께 비교해 보세요.",
    ),
    "hwahae": dict(
        title="화해 랭킹 · 지금 인기있는 화장품 순위 TOP 30 ({date}) | 랭킹킹",
        desc="화해 '지금 인기있는' 랭킹(카테고리 전체, 매일 갱신) 상위 30개를 정리했습니다. 화장품 성분과 평점을 확인하기 전에 지금 인기 있는 제품 순위부터 보세요.",
        tabs=("popular",),
        tip="화해 순위는 사용자 리뷰·평점이 반영된 인기 지표입니다. 피부 타입과 전성분은 제품 페이지에서 확인하세요.",
    ),
    "hanssem": dict(
        title="한샘몰 인기랭킹 · 가구 추천 순위 TOP 30 ({date}) | 랭킹킹",
        desc="한샘몰 '한샘 인기랭킹'(가구·홈퍼니싱 100개) 상위 30개를 순위·가격·공식 링크로 정리했습니다. 이사·인테리어 준비에 많이 찾는 가구를 비교해 보세요.",
        tabs=("ranking",),
        tip="한샘 인기랭킹은 조립·설치 상품이 많습니다. 배송·설치비와 반품 조건, 실측 치수를 주문 전에 확인하세요.",
    ),
    "kia": dict(
        title="기아 국내 판매 순위 · {month} 차종별 | 랭킹킹",
        desc="기아가 공식 발표한 {month} 국내 판매 대수(도매 기준) 차종별 순위입니다. 스포티지·셀토스처럼 많이 팔린 차종의 판매 대수를 차종별로 비교해 보세요.",
        tabs=("monthly",),
        tip="기아 판매 대수는 도매 기준(공장 출고)입니다. 실제 계약·출고 대수와 다를 수 있고, 가격은 트림과 옵션에 따라 달라집니다.",
    ),
    "hyundai": dict(
        title="현대자동차 국내 판매 순위 · {month} 차종별 | 랭킹킹",
        desc="현대자동차가 공식 발표한 {month} 국내 판매 대수(도매 기준) 차종별 순위입니다. 투싼·아반떼처럼 많이 팔린 차종의 판매 대수를 차종별로 비교해 보세요.",
        tabs=("monthly",),
        tip="현대차 판매 대수는 도매 기준입니다. 이번 달 프로모션과 트림별 가격은 가까운 지점에서 확인하세요.",
    ),
}

NAV = {"": "인기 랭킹", "total.html": "통합 랭킹", "weekly/": "주간 가격·순위 변동", "guide.html": "구매 가이드",
       "market-notes.html": "가격·순위 분석", "about.html": "서비스·데이터 출처",
       "privacy.html": "개인정보처리방침"}
OUTPUT = {}
LAST_MOD = {}


def data(name):
    return json.loads((DATA_ROOT / f"data/{name}.json").read_text())


def num(value):
    try:
        return int(value or 0)
    except (TypeError, ValueError):
        return 0


def money(p):
    price = num(p.get("price"))
    return f"{price:,}원" if price > 0 else "가격 정보 없음"


def value_label(p):
    """차량처럼 가격 대신 판매 대수를 보여 주는 상품은 그 지표를 쓴다."""
    if p.get("type") == "vehicle" and p.get("metricText"):
        return str(p["metricText"])
    return money(p)


def product_node(p, canonical, *, availability=True):
    """상품 하나를 구조화 데이터 노드로 만든다.

    구글 제품 스니펫은 Product마다 offers·review·aggregateRating 중 하나를 요구한다.
    가격을 모르는 항목(차종 판매 대수 등)을 Product로 내보내면 "'offers', 'review' 또는
    'aggregateRating'을(를) 지정해야 합니다" 오류가 나므로, 그런 항목은 이름·URL·설명만
    있는 Thing으로 내보내 제품 스니펫 대상에서 제외한다. 가격·리뷰·평점을 지어내지 않는다.
    """
    url = p.get("productUrl") or canonical
    price = num(p.get("price"))
    if price <= 0:
        node = {"@type": "Thing", "name": p["name"], "url": url}
        if p.get("summary"):
            node["description"] = p["summary"]
        return node
    node = {"@type": "Product", "name": p["name"], "url": url}
    if urlsplit(p.get("image") or "").scheme == "https":
        node["image"] = p["image"]
    if p.get("brand"):
        node["brand"] = {"@type": "Brand", "name": p["brand"]}
    offer = {"@type": "Offer", "price": price, "priceCurrency": "KRW", "url": url}
    if availability:
        offer["availability"] = "https://schema.org/InStock"
    node["offers"] = offer
    return node


def date_label(updated_at):
    """'2026-12-14T08:03:24+09:00' → '12월 14일' (제목에 넣어 최신성을 보여 준다)."""
    m = re.match(r"\d{4}-(\d{2})-(\d{2})", str(updated_at or ""))
    return f"{int(m.group(1))}월 {int(m.group(2))}일" if m else ""


def link(path, title):
    return f'<a href="{escape(BASE + path)}">{escape(title)}</a>'


def source(url, title):
    return f'<a href="{https_href(url)}" rel="noreferrer">{escape(title)}</a>'


def app_url(key, tab, product=None):
    params = {"m": key}
    if tab:
        params["t"] = tab
    if product:
        params["p"] = product
    return escape(BASE + "#" + urlencode(params))


def ld_json(obj):
    text = json.dumps(obj, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    return f'<script type="application/ld+json">{text}</script>'


def website_ref():
    return {"@type": "WebSite", "@id": BASE + "#website", "url": BASE, "name": SITE,
            "inLanguage": "ko-KR"}


def page(path, title, description, content, *, ranking=False, jsonld="", image=None, image_alt=None):
    canonical = BASE + path
    og_image = image or OG_IMAGE
    og_alt = image_alt or OG_IMAGE_ALT
    nav = " ".join(link(url, label) for url, label in NAV.items() if url != path)
    extra_css = f'\n  <link rel="stylesheet" href="{BASE}malls/rankings.css">' if ranking else ""
    body_class = ' class="mall-ranking"' if ranking else ""
    heading = "" if ranking else f"\n    <h1>{escape(title.split(' | ')[0])}</h1>"
    ld_block = f"\n  {jsonld}" if jsonld else ""
    OUTPUT[path] = f"""<!doctype html>
<html lang="ko">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{escape(title)}</title>
  <meta name="description" content="{escape(description)}">
  <meta property="og:title" content="{escape(title)}">
  <meta property="og:description" content="{escape(description)}">
  <meta property="og:type" content="website">
  <meta property="og:url" content="{canonical}">
  <meta property="og:site_name" content="{SITE}">
  <meta property="og:locale" content="ko_KR">
  <meta property="og:image" content="{og_image}">
  <meta property="og:image:type" content="image/png">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="{escape(og_alt)}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="{escape(title)}">
  <meta name="twitter:description" content="{escape(description)}">
  <meta name="twitter:image" content="{og_image}">
  <meta name="twitter:image:alt" content="{escape(og_alt)}">
  <link rel="canonical" href="{canonical}">
  <link rel="stylesheet" href="{BASE}editorial.css">{extra_css}{ld_block}
</head>
<body{body_class}>
  <header>{link("", "← 랭킹킹 홈")}</header>
  <main>{heading}
    {content}
  </main>
  <footer><nav aria-label="랭킹킹 안내">{nav}</nav></footer>
  <script src="{BASE}visit.js?v=4" defer></script>
</body>
</html>
"""


def item_row(key, mall, tab_key, item, ranked=True):
    p = mall["products"][item["id"]]
    rank = int(item["rank"])
    url = app_url(key, tab_key, p["id"])
    official_text = "차종 정보 보기" if p.get("type") == "vehicle" else "판매처 보기"
    official = source(p["productUrl"], official_text) if p.get("productUrl") else ""
    row_class = "ranking-row is-leading" if rank <= 3 else "ranking-row"
    extra = ""
    if p.get("type") == "vehicle" and p.get("metricLabel"):
        extra = f' <span class="ranking-metric">{escape(p["metricLabel"])}</span>'
    return (
        f'<li class="{row_class}" value="{rank}">'
        f'<span class="ranking-number" aria-label="{rank}위">{rank}</span>'
        f'<a class="ranking-name" href="{url}">{escape(p["name"])}</a>'
        f'<div class="ranking-detail"><strong class="ranking-price">{value_label(p)}</strong>{extra}'
        + (f'<div class="ranking-seller">{official}</div>' if official else "")
        + '</div></li>'
    )


def mall_item_list(key, mall, tab_key, tab, canonical, label):
    elements = []
    for item in tab["items"][:TOP_N]:
        p = mall["products"][item["id"]]
        entry = product_node(p, canonical)
        elements.append({"@type": "ListItem", "position": int(item["rank"]), "item": entry})
    return {"@type": "ItemList", "@id": canonical + "#ranking",
            "name": f"{label} {tab['label']} 상위 {len(elements)}개",
            "description": tab.get("basis") or mall["meta"]["basis"],
            "itemListOrder": "https://schema.org/ItemListOrderAscending",
            "numberOfItems": len(elements),
            "itemListElement": elements}


def mall_og(key, mall, tab_key):
    """몰별 OG 썸네일 주소와 대체 텍스트. 이미지가 없으면 사이트 대표 이미지로 대체한다."""
    items = (mall.get("tabs", {}).get(tab_key) or {}).get("items") or []
    name = ""
    if items:
        name = ((mall.get("products") or {}).get(items[0]["id"]) or {}).get("name") or ""
    url = OG_READY.get(key)
    if not url:
        return OG_IMAGE, OG_IMAGE_ALT
    return url, f"{mall['label']} 오늘의 인기 1위 — {name} · 랭킹킹"[:150]


def mall_pages(index):
    first_items = {}
    labels = {}
    for key in MALLS:
        mall = data(key)
        labels[key] = mall["label"]
        tabs = MALLS[key]["tabs"] or tuple(mall["tabs"])
        first = mall["tabs"][tabs[0]]["items"]
        if first:
            first_items[key] = mall["products"][first[0]["id"]]["name"]

    for key, cfg in MALLS.items():
        mall = data(key)
        meta = mall["meta"]
        label = mall["label"]
        month = meta.get("monthLabel") or meta.get("updatedLabel", "")
        title = cfg["title"].format(month=month, date=date_label(meta["updatedAt"]))
        desc = cfg["desc"].format(month=month)
        tabs = cfg["tabs"] or tuple(mall["tabs"])
        canonical = f"{BASE}malls/{key}.html"
        sections = []
        jump_links = []
        for tab_key in tabs:
            tab = mall["tabs"][tab_key]
            rows = [item_row(key, mall, tab_key, item) for item in tab["items"][:TOP_N]]
            jump_links.append(f'<a href="#{escape(tab_key)}">{escape(tab["label"])}</a>')
            intro = mall["tabs"][tab_key].get("basis") or meta["basis"]
            sections.append(
                f'<section class="ranking-section" id="{escape(tab_key)}">'
                f'<h2>{escape(label)} {escape(tab["label"])} 상위 {len(rows)}개</h2>'
                f'<p class="ranking-basis">{escape(intro)}</p>'
                f'<ol class="ranking-list" role="list">{"".join(rows)}</ol>'
                f'<p><a class="ranking-full" href="{escape(BASE + "#" + urlencode({"m": key, "t": tab_key}))}">'
                f'앱에서 {escape(tab["label"])} 전체 목록 보기 →</a></p></section>'
            )
        jump = (f'<nav class="ranking-jump" aria-label="랭킹 목록 바로가기">{"".join(jump_links)}</nav>'
                if len(tabs) > 1 else "")
        others = [
            f'<li>{link("malls/" + other + ".html", anchor_text(other, labels[other]))}'
            + (f' — 1위 {escape(first_items[other])}' if other in first_items else "")
            + '</li>'
            for other in MALLS if other != key
        ]
        notes = market_notes_label()
        is_vehicle = any(p.get("type") == "vehicle" for p in mall["products"].values())
        price_note = " · 차종별 판매 대수(도매 기준)" if is_vehicle else " · 관측 당시 표시가"
        og_url, og_alt = mall_og(key, mall, tabs[0])
        content = (
            f'<section class="ranking-hero"><h1>{escape(title.split(" | ")[0])}</h1>'
            f'<p>{escape(desc)}</p>'
            f'<p>관측 시각 <time datetime="{escape(meta["updatedAt"])}">{escape(meta["updatedLabel"])} KST</time></p>'
            f'<p>출처 {source(meta["sourceUrl"], label)} · {escape(meta["basis"])}{price_note}</p>'
            f'{jump}'
            f'<p class="ranking-links"><a class="ranking-app" href="{escape(BASE + "#" + urlencode({"m": key}))}">'
            f'랭킹킹 앱에서 {escape(label)} 실시간 랭킹 보기 →</a> '
            f'{link("total.html", "17개 쇼핑몰 통합 랭킹 TOP 100")}</p></section>'
            + "\n    ".join(sections)
            + f'<section><h2>구매 전에 볼 항목</h2><p>{escape(cfg["tip"])}</p>'
            f'<p>{link("weekly/", "이번 주 가격 내린 상품·새로 뜬 상품")} · {link("market-notes.html", notes)} · '
            f'{link("guide.html", "랭킹킹 구매 가이드")}</p></section>'
            f'<section class="ranking-more"><h2>다른 몰 인기순위</h2><ul>{"".join(others)}</ul></section>'
        )
        jsonld = ld_json({
            "@context": "https://schema.org",
            "@graph": [
                {"@type": "WebPage", "@id": canonical + "#page", "url": canonical,
                 "name": title, "description": desc, "inLanguage": "ko-KR",
                 "isPartOf": website_ref(),
                 "primaryImageOfPage": {"@type": "ImageObject", "url": og_url,
                                        "width": 1200, "height": 630}},
                {"@type": "BreadcrumbList", "@id": canonical + "#breadcrumb",
                 "itemListElement": [
                     {"@type": "ListItem", "position": 1, "name": SITE, "item": BASE},
                     {"@type": "ListItem", "position": 2, "name": "몰별 인기 랭킹", "item": BASE + "#malls"},
                     {"@type": "ListItem", "position": 3, "name": label, "item": canonical}]},
                mall_item_list(key, mall, tabs[0], mall["tabs"][tabs[0]], canonical, label),
            ],
        })
        page(f"malls/{key}.html", title, desc, content, ranking=True, jsonld=jsonld,
             image=og_url, image_alt=og_alt)
        LAST_MOD[f"malls/{key}.html"] = str(meta["updatedAt"])[:10]

    body = []
    for mall in index["malls"]:
        if urlsplit(mall.get("sourceUrl") or "").scheme == "https":
            item = source(mall["sourceUrl"], mall["label"])
        else:
            item = escape(mall["label"])
        key = mall.get("key")
        if key in MALLS:
            item += " (" + link("malls/" + key + ".html", "정적 랭킹 페이지") + ")"
        body.append(f'<li>{item} — {escape(mall["basis"])}</li>')
    page("about.html", "랭킹킹 소개와 데이터 출처 | 랭킹킹",
         "랭킹킹이 17개 쇼핑몰 + 자동차 2개 브랜드의 공개 랭킹을 모으는 방식, 순위·가격을 집계하는 기준, 차량 판매 대수와 리뷰·평점 기준 목록의 차이, 오류 정정과 데이터 권리 문의 방법을 안내합니다.",
         """<p>랭킹킹은 여러 쇼핑몰에서 살 상품을 찾는 데 쓰는 독립 정보 서비스입니다. 주문, 결제, 배송과 반품은 상품을 판매하는 곳에서 처리합니다.</p>
    <section><h2>순위와 가격 읽는 법</h2>
      <p>몰별 화면에 표시된 순서는 각 목록의 기준을 따릅니다. 공식 판매 목록과 리뷰 수·평점 기준 목록, 차량의 월간 국내 도매 판매 대수를 각각 표시합니다. 리스트에 없던 상품과 직전 순위를 비교할 수 없는 상품은 순위 상승폭을 계산할 수 없습니다.</p>
      <p>가격은 같은 몰의 같은 상품 ID를 기준으로 기록합니다. 기록이 없는 날은 비교에서 제외합니다. 가격 변화는 관측한 표시가 기준이며 옵션, 회원 조건, 쿠폰, 배송비는 구매 화면에서 확인하세요.</p>
    </section>""" + f'<section><h2>몰별 원자료와 순위 기준</h2><ul>{"".join(body)}</ul></section>'
         + """<section><h2>오류 정정·이미지 및 데이터 권리 문의</h2>
      <p>문제가 보이는 페이지 주소, 상품명 또는 상품 번호, 확인한 시각과 내용을 <a href="https://github.com/sw391011-png/terms-watch/issues">운영 문의 창구</a>에 남겨 주세요. 권리 관련 문의는 개인 연락처나 권리 증빙을 공개 글에 올리기 전에 비공개 제출 경로를 요청해 주세요.</p>
    </section>""",
         jsonld=ld_json({"@context": "https://schema.org",
                         "@type": "AboutPage", "url": BASE + "about.html",
                         "name": "랭킹킹 소개와 데이터 출처", "inLanguage": "ko-KR",
                         "isPartOf": website_ref()}))


def won(v):
    return f"{int(v):,}원"


def weekly_row(r, *, n=None, kind="price"):
    rank_no = n if n is not None else r["rank"]
    name = f'<a class="ranking-name" href="{app_url(r["mall"], r["tab"], r["id"])}">{escape(r["name"])}</a>'
    if kind == "price":
        sign = "−" if r["change"] < 0 else "+"
        value = (f'{won(r["old"])} → <strong class="ranking-price">{won(r["now"])}</strong> '
                 f'({sign}{abs(r["change"]):.0%})')
    else:
        value = f'<strong class="ranking-price">{won(r["now"])}</strong> · 현재 {r["rank"]}위'
    seller = (f'<div class="ranking-seller">{source(r["url"], "판매처 보기")}</div>'
              if urlsplit(r["url"]).scheme == "https" else "")
    return (f'<li class="ranking-row" value="{rank_no}"><span class="ranking-number">{rank_no}</span>'
            f'{name}<div class="ranking-detail"><span>{escape(r["label"])}</span> · {value}{seller}</div></li>')


def weekly_pages():
    """이번 주 페이지(weekly/YYYY-Www.html)를 만들고, 지난 주 페이지는 그대로 둔 채 목록(weekly/)을 다시 쓴다."""
    w = build_weekly.compute(list(MALLS))
    if not w["latest"]:
        return
    latest = w["latest"]
    wid = build_weekly.week_id(latest)
    start, end = build_weekly.week_range(latest)
    span = f"{start.month}월 {start.day}일~{end.month}월 {end.day}일"
    since = w["window_start"]
    basis = f"{since.month}월 {since.day}일 → {latest.month}월 {latest.day}일 관측가 비교"
    path = f"weekly/{wid}.html"
    title = f"이번 주 가격 내린 상품·새로 뜬 상품 ({span}) | 랭킹킹"
    desc = (f"{span} 17개 쇼핑몰 랭킹에서 가격이 내린 상품 {w['drop_count']}개, 오른 상품 {w['rise_count']}개, "
            f"새로 순위에 든 상품 {w['fresh_count']}개를 정리했습니다. 다이소·올리브영·무신사·코스트코·마켓컬리 등 "
            f"매일 관측한 판매가를 비교합니다.")

    def section(sid, heading, note, rows):
        if not rows:
            return (f'<section class="ranking-section" id="{sid}"><h2>{escape(heading)}</h2>'
                    f'<p class="ranking-basis">{escape(note)}</p><p>이번 주에는 해당하는 상품이 없어요.</p></section>')
        return (f'<section class="ranking-section" id="{sid}"><h2>{escape(heading)}</h2>'
                f'<p class="ranking-basis">{escape(note)}</p><ol class="ranking-list" role="list">{"".join(rows)}</ol></section>')

    drops = [weekly_row(r, n=i) for i, r in enumerate(w["drops"], 1)]
    rises = [weekly_row(r, n=i) for i, r in enumerate(w["rises"], 1)]
    fresh = [weekly_row(r, n=i, kind="fresh") for i, r in enumerate(w["fresh"], 1)]
    climb = []
    for i, it in enumerate(w["climb"], 1):
        r = {"mall": it["m"], "label": it["ml"], "id": it["i"], "name": it["n"], "url": "", "tab": it.get("t"),
             "now": it.get("p") or 0, "rank": it["rk"]}
        price = f' · {won(r["now"])}' if r["now"] else ""
        climb.append(
            f'<li class="ranking-row" value="{i}"><span class="ranking-number">{i}</span>'
            f'<a class="ranking-name" href="{app_url(r["mall"], r["tab"], r["id"])}">{escape(r["name"])}</a>'
            f'<div class="ranking-detail"><span>{escape(r["label"])} {escape(it.get("tl") or "")}</span> · '
            f'<strong class="ranking-price">{int(it["prev"])}위 → {int(it["rk"])}위</strong> (▲{int(it["d"])}){price}</div></li>')
    mall_links = " · ".join(link(f"malls/{k}.html", anchor_text(k, data(k)["label"])) for k in MALLS)
    content = (
        f'<section class="ranking-hero"><h1>{escape(title.split(" | ")[0])}</h1>'
        f'<p>{escape(desc)}</p>'
        f'<p>관측 기준 <time datetime="{latest.isoformat()}">{latest.year}년 {latest.month}월 {latest.day}일</time> · '
        f'이번 주 동안 매일 갱신되고, 주가 끝나면 이 페이지는 그대로 보관됩니다.</p>'
        f'<nav class="ranking-jump" aria-label="이번 주 목록 바로가기"><a href="#drops">가격 내림</a>'
        f'<a href="#fresh">새로 진입</a><a href="#climb">순위 급상승</a><a href="#rises">가격 오름</a></nav>'
        f'<p class="ranking-links">{link("weekly/", "지난 주 기록 모아보기")} · {link("total.html", "17개 쇼핑몰 통합 랭킹 TOP 100")}</p></section>'
        + section("drops", f"가격 내린 상품 TOP {len(drops)}",
                  f"{basis}. 3% 미만, 100원 미만, 50% 넘는 변동(옵션·표시 방식 변경일 수 있음)은 뺐습니다.", drops)
        + section("fresh", f"새로 순위에 든 상품 {len(fresh)}개",
                  f"최근 7일 사이 처음 랭킹에 오른 상품을 현재 순위 순으로, 몰마다 3개까지 골랐습니다. 전체 {w['fresh_count']}개.", fresh)
        + section("climb", "오늘 순위가 가장 많이 오른 상품",
                  f"{w['climb_date'] or ''} 기준, 전일 같은 랭킹 대비 상승폭 순입니다.", climb)
        + section("rises", f"가격 오른 상품 TOP {len(rises)}", f"{basis}. 기준은 가격 내림과 같습니다.", rises)
        + '<section><h2>읽는 법</h2><p>가격은 랭킹킹이 매일 아침 각 몰 랭킹에서 관측한 표시가입니다. 쿠폰, 회원 등급, 옵션, 배송비에 따라 '
          '실제 결제액은 달라질 수 있으니 구매 전에 판매처에서 다시 확인하세요.</p>'
        f'<p>{mall_links}</p></section>'
    )
    jsonld = ld_json({"@context": "https://schema.org", "@type": "WebPage", "url": BASE + path,
                      "name": title, "description": desc, "inLanguage": "ko-KR",
                      "datePublished": start.isoformat(), "dateModified": latest.isoformat(),
                      "isPartOf": website_ref()})
    page(path, title, desc, content, ranking=True, jsonld=jsonld)
    LAST_MOD[path] = latest.isoformat()

    weeks = sorted({p.stem for p in (ROOT / "weekly").glob("*-W*.html")} | {wid}, reverse=True)
    items = []
    for week in weeks:
        y, n = week.split("-W")
        d = date.fromisocalendar(int(y), int(n), 1)
        a, b = build_weekly.week_range(d)
        label = f"{a.year}년 {a.month}월 {a.day}일~{b.month}월 {b.day}일 가격·순위 변동"
        items.append(f'<li>{link(f"weekly/{week}.html", label)}' + (" (이번 주)" if week == wid else "") + "</li>")
    teaser = "".join(f'<li>{escape(r["label"])} · {escape(r["name"])} — {won(r["old"])} → {won(r["now"])}</li>'
                     for r in w["drops"][:5])
    page("weekly/", "주간 가격·순위 변동 모아보기 | 랭킹킹",
         "랭킹킹이 매주 17개 쇼핑몰 랭킹에서 가격이 내린 상품, 새로 순위에 든 상품, 순위가 크게 오른 상품을 정리한 기록입니다.",
         f'<p>매주 월요일부터 일요일까지 17개 쇼핑몰 랭킹의 가격과 순위 변화를 한 장으로 정리합니다.</p>'
         f'<section><h2>이번 주 가격 내린 상품 미리 보기</h2><ul>{teaser}</ul>'
         f'<p>{link(path, "이번 주 전체 보기 →")}</p></section>'
         f'<section><h2>주별 기록</h2><ul>{"".join(items)}</ul></section>')
    LAST_MOD["weekly/"] = latest.isoformat()
    share_page(w, path, span)


SHARE_PATH = "weekly/share.html"


def utm(url, source):
    sep = "&" if "?" in url else "?"
    return f"{url}{sep}utm_source={source}&utm_medium=social&utm_campaign=weekly"


def short(name, n=34):
    name = re.sub(r"\s+", " ", name).strip()
    return name if len(name) <= n else name[: n - 1] + "…"


def share_texts(w, path, span):
    """블로그용 긴 글과 SNS용 짧은 글. 숫자는 모두 이번 주 페이지와 같은 자료에서 온다."""
    url = BASE + path
    drops = w["drops"][:5]
    fresh = w["fresh"][:5]
    climb = w["climb"][:3]
    blog = [f"[랭킹킹 주간] {span} 쇼핑몰 랭킹, 이번 주 뜬 상품과 가격 내린 상품", ""]
    blog.append(f"다이소·올리브영·무신사·코스트코·마켓컬리 등 17개 쇼핑몰 + 자동차 2개 브랜드 랭킹을 매일 아침 모아 비교해 봤어요. "
                f"이번 주에는 가격이 내린 상품이 {w['drop_count']}개, 새로 순위에 든 상품이 {w['fresh_count']}개 있었어요.")
    if drops:
        blog += ["", "■ 가격이 많이 내린 상품 TOP 5"]
        blog += [f"{i}. [{r['label']}] {short(r['name'], 48)} — {won(r['old'])} → {won(r['now'])} ({abs(r['change']):.0%} ↓)"
                 for i, r in enumerate(drops, 1)]
    if fresh:
        blog += ["", "■ 새로 순위에 든 상품"]
        blog += [f"{i}. [{r['label']}] {short(r['name'], 48)} — 현재 {r['rank']}위, {won(r['now'])}"
                 for i, r in enumerate(fresh, 1)]
    if climb:
        blog += ["", "■ 하루 만에 순위가 크게 오른 상품"]
        blog += [f"{i}. [{it['ml']}] {short(it['n'], 48)} — {int(it['prev'])}위 → {int(it['rk'])}위"
                 for i, it in enumerate(climb, 1)]
    blog += ["", "가격은 각 몰 랭킹에서 관측한 표시가라 쿠폰·옵션·배송비에 따라 실제 결제액과 다를 수 있어요. 구매 전에 판매처에서 꼭 확인하세요.",
             "", f"전체 목록(가격 내린 상품 30개, 새로 뜬 상품 30개)은 여기서 볼 수 있어요 👉 {utm(url, 'blog')}",
             "", "#다이소추천템 #올리브영랭킹 #무신사랭킹 #코스트코추천템 #이번주인기상품 #가격인하 #랭킹킹"]

    sns = [f"이번 주 쇼핑몰 랭킹 요약 ({span}) 🛒", ""]
    for r in drops[:3]:
        sns.append(f"↓ {r['label']} {short(r['name'], 26)} {won(r['old'])}→{won(r['now'])}")
    for r in fresh[:2]:
        sns.append(f"🆕 {r['label']} {short(r['name'], 26)} (현재 {r['rank']}위)")
    sns += ["", f"17개 쇼핑몰 가격 내린 상품 {w['drop_count']}개 전체 보기 👇", utm(url, "sns"),
            "", "#다이소 #올리브영 #무신사 #쇼핑랭킹 #랭킹킹"]
    return "\n".join(blog), "\n".join(sns)


def share_page(w, path, span):
    """운영자가 블로그·SNS에 붙여 넣을 글을 매번 새로 만든다(검색 비노출, 사이트맵 제외)."""
    blog, sns = share_texts(w, path, span)
    OUTPUT[SHARE_PATH] = f"""<!doctype html>
<html lang="ko">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex, nofollow">
  <title>주간 공유용 글 ({escape(span)}) | 랭킹킹</title>
  <link rel="stylesheet" href="{BASE}editorial.css">
  <style>textarea{{width:100%;min-height:16rem;font:inherit;font-size:.9rem;line-height:1.6;padding:.75rem;border:1px solid #dadade;border-radius:.5rem;box-sizing:border-box}}
  button{{margin-top:.5rem;padding:.5rem 1rem;border-radius:.5rem;border:1px solid #2548bb;background:#2548bb;color:#fff;font:inherit;cursor:pointer}}
  .count{{color:#6b6b73;font-size:.85rem;margin-left:.5rem}}</style>
</head>
<body>
  <header>{link("weekly/", "← 주간 가격·순위 변동")}</header>
  <main>
    <h1>이번 주 공유용 글</h1>
    <p>{escape(span)} 주간 자료로 매일 아침 새로 만들어져요. 복사해서 네이버 블로그, 티스토리, 스레드, 인스타그램 등에 붙여 넣으세요.
    링크에는 GA4에서 유입 경로를 구분할 수 있도록 utm 꼬리표(blog / sns)가 붙어 있어요. 이 페이지는 검색에 노출되지 않아요.</p>
    <section><h2>블로그용 (긴 글)</h2>
      <textarea id="blog" readonly>{escape(blog)}</textarea>
      <button type="button" data-copy="blog">블로그 글 복사</button><span class="count">{len(blog):,}자</span></section>
    <section><h2>SNS용 (짧은 글)</h2>
      <textarea id="sns" readonly>{escape(sns)}</textarea>
      <button type="button" data-copy="sns">SNS 글 복사</button><span class="count">{len(sns):,}자</span></section>
    <p>{link(path, "이번 주 페이지 보기")}</p>
  </main>
  <script>
  document.addEventListener("click", function (e) {{
    var b = e.target.closest("[data-copy]"); if (!b) return;
    var t = document.getElementById(b.getAttribute("data-copy"));
    var done = function () {{ var o = b.textContent; b.textContent = "복사했어요"; setTimeout(function () {{ b.textContent = o; }}, 1500); }};
    if (navigator.clipboard) navigator.clipboard.writeText(t.value).then(done, function () {{ t.select(); document.execCommand("copy"); done(); }});
    else {{ t.select(); document.execCommand("copy"); done(); }}
  }});
  </script>
</body>
</html>
"""


def anchor_text(key, label):
    """검색 유입을 노린 내부 링크 문구(몰 이름 + 랭킹 종류)."""
    return label + (" 국내 판매순위" if key in ("kia", "hyundai") else " 인기순위")


def market_notes_label():
    """편집 글 시장 노트의 날짜를 파일에서 읽어 링크 문구를 만든다(없으면 일반 문구)."""
    try:
        html = (ROOT / "market-notes.html").read_text()
    except OSError:
        return "가격·순위 분석 보기"
    m = re.search(r"(\d{1,2})월\s*(\d{1,2})일", html)
    return f"{m.group(1)}월 {m.group(2)}일 가격·순위 분석 보기" if m else "가격·순위 분석 보기"


def total_jsonld(index):
    """통합 랭킹 페이지의 JSON-LD: 몰별 1위 상품 목록(19개)을 구조화한다."""
    elements = []
    for position, mall_ref in enumerate(index["malls"], start=1):
        key = mall_ref.get("key")
        if not key or key not in MALLS:
            continue
        mall = data(key)
        tabs = MALLS[key]["tabs"] or tuple(mall["tabs"])
        items = mall["tabs"][tabs[0]]["items"]
        if not items:
            continue
        p = mall["products"][items[0]["id"]]
        entry = product_node(p, BASE + "total.html")
        elements.append({"@type": "ListItem", "position": len(elements) + 1,
                         "item": entry})
    canonical = BASE + "total.html"
    return ld_json({
        "@context": "https://schema.org",
        "@graph": [
            {"@type": "CollectionPage", "@id": canonical + "#page", "url": canonical,
             "name": "통합 랭킹 — 17개 쇼핑몰 인기 상품 TOP 100과 몰별 1위 비교 | 랭킹킹",
             "description": "17개 쇼핑몰의 공개 랭킹을 하나의 점수로 모은 통합 랭킹 TOP 100과 몰별 1위 비교.",
             "inLanguage": "ko-KR", "isPartOf": website_ref()},
            {"@type": "BreadcrumbList", "@id": canonical + "#breadcrumb",
             "itemListElement": [
                 {"@type": "ListItem", "position": 1, "name": SITE, "item": BASE},
                 {"@type": "ListItem", "position": 2, "name": "통합 랭킹", "item": canonical}]},
            {"@type": "ItemList", "@id": canonical + "#mallrank", "name": "몰별 1위 상품",
             "numberOfItems": len(elements),
             "itemListOrder": "https://schema.org/ItemListOrderAscending",
             "itemListElement": elements},
        ],
    })


# ── 통합 랭킹 미리 그리기 (total.js의 점수 계산을 그대로 옮김) ──────────────
TOTAL_W = {"rank": 45, "rating": 18, "review": 12, "rise": 15, "disc": 4, "drop": 6}


def _hist(key):
    path = DATA_ROOT / f"data/price-history/{key}.json"
    return json.loads(path.read_text()) if path.exists() else None


def _caps(d, hist):
    prods = d.get("products") or {}
    n = len(prods)
    rating = sum(1 for p in prods.values() if num(p.get("rating")) > 0) if n else 0
    review = sum(1 for p in prods.values() if num(p.get("reviews")) > 0) if n else 0
    disc = sum(1 for p in prods.values() if num(p.get("discountRate")) > 0) if n else 0
    seen = changed = 0
    for tab in (d.get("tabs") or {}).values():
        for it in tab.get("items") or []:
            seen += 1
            delta = it.get("delta")
            if isinstance(delta, (int, float)) and not isinstance(delta, bool) and delta != 0:
                changed += 1
            elif num(it.get("rise")) > 0:
                changed += 1
            elif "NEW" in (it.get("badges") or []):
                changed += 1
    return {"rating": bool(n) and rating / n > 0.3, "review": bool(n) and review / n > 0.3,
            "disc": bool(n) and disc / n > 0.3, "change": bool(seen) and changed / seen > 0.05,
            "drop": bool(hist and len(hist.get("days") or []) >= 2)}


def _price_change(hist, pid):
    if not hist:
        return None
    series = (hist.get("series") or {}).get(pid)
    if not series:
        return None
    idx = [i for i, v in enumerate(series) if isinstance(v, (int, float)) and v > 0]
    if len(idx) < 2:
        return None
    a, b = series[idx[-2]], series[idx[-1]]
    return {"diff": b - a, "today": idx[-1] == len(hist.get("days") or []) - 1}


def _clamp(v, lo=0.0, hi=1.0):
    return lo if v < lo else hi if v > hi else v


def _pct_table(values):
    """몰 안 백분위: 0(최하위)~1(1위). 값이 없으면 0."""
    import bisect
    arr = sorted(v for v in values if v and v > 0)
    n = len(arr)

    def pct(v):
        if not v or v <= 0 or not n:
            return 0.0
        if n == 1:
            return 0.5
        lo = bisect.bisect_left(arr, v)
        up = bisect.bisect_right(arr, v)
        eq = up - lo
        return _clamp((lo + (eq - 1) / 2) / (n - 1))

    return pct


def total_items(index):
    """몰별 상품을 모아 통합 점수를 계산한다(total.js와 같은 규칙).

    평점·후기 수·할인율은 절대값이 아니라 **그 몰 안에서의 백분위**로 환산한다.
    몰마다 눈금이 달라(다이소 4.8~4.9 등) 절대값으로 비교하면 특정 몰이 늘 유리해지기 때문.
    """
    raw = []
    for order, mm in enumerate(index.get("malls") or []):
        key = mm.get("key")
        try:
            d = data(key)
        except OSError:
            continue
        hist = _hist(key)
        caps = _caps(d, hist)
        best = {}
        for tk, tab in (d.get("tabs") or {}).items():
            lst = tab.get("items") or []
            for it in lst:
                if not it or it.get("id") is None:
                    continue
                pid = str(it["id"])
                entry = {"tab": tk, "label": tab.get("label") or tk, "rank": num(it.get("rank")), "n": len(lst),
                         "delta": it.get("delta") if isinstance(it.get("delta"), (int, float)) else None,
                         "rise": num(it.get("rise")), "new": "NEW" in (it.get("badges") or [])}
                if pid not in best or entry["rank"] < best[pid]["rank"]:
                    best[pid] = entry
        for pid, b in best.items():
            p = (d.get("products") or {}).get(pid)
            if not p:
                continue
            raw.append({
                "m": key, "ml": mm.get("label") or d.get("label"), "id": pid, "name": p.get("name") or "",
                "p": p, "rank": b["rank"], "rankN": b["n"], "tab": b["tab"], "tabLabel": b["label"],
                "order": order, "vehicle": p.get("type") == "vehicle",
                "rating": float(p.get("rating") or 0), "reviews": num(p.get("reviews")),
                "discount": num(p.get("discountRate")), "caps": caps, "hist": hist,
                "delta": b["delta"], "rise": b["rise"], "new": b["new"],
            })

    # 몰 안 백분위 기준표
    pools = {}
    for it in raw:
        t = pools.setdefault(it["m"], {"rating": [], "review": [], "disc": []})
        if it["rating"] > 0:
            t["rating"].append(it["rating"])
        if it["reviews"] > 0:
            t["review"].append(it["reviews"])
        if it["discount"] > 0:
            t["disc"].append(it["discount"])
    tables = {k: {f: _pct_table(v) for f, v in t.items()} for k, t in pools.items()}

    items = []
    for it in raw:
        caps = it["caps"]
        table = tables.get(it["m"]) or {}
        rating_pct = table["rating"](it["rating"]) if "rating" in table else 0.0
        review_pct = table["review"](it["reviews"]) if "review" in table else 0.0
        disc_pct = table["disc"](it["discount"]) if "disc" in table else 0.0
        W, N = TOTAL_W, 0.5
        got, real = 0.0, 1
        rank_pct = _clamp((it["rankN"] - it["rank"]) / (it["rankN"] - 1)) if it["rankN"] > 1 else 1
        got += W["rank"] * rank_pct
        got += W["rating"] * (rating_pct if caps["rating"] else N)
        real += 1 if caps["rating"] else 0
        got += W["review"] * (review_pct if caps["review"] else N)
        real += 1 if caps["review"] else 0
        if caps["change"]:
            rise = it["delta"] * 5 if (it["delta"] is not None and it["delta"] > 0) else it["rise"]
            gp = _clamp(math.log10(1 + rise) / math.log10(501)) if rise > 0 else 0
            if not rise and it["new"]:
                gp = 0.5
            got += W["rise"] * gp
            real += 1
        else:
            got += W["rise"] * N
        got += W["disc"] * (disc_pct if caps["disc"] else N)
        real += 1 if caps["disc"] else 0
        if caps["drop"]:
            ch = _price_change(it["hist"], it["id"])
            got += W["drop"] if (ch and ch["diff"] < 0 and ch["today"]) else 0
            real += 1
        else:
            got += W["drop"] * N
        it["score"] = max(0.0, min(100.0, got))
        it["real"] = real
        items.append(it)
    return items


def cap_per_mall(items, cap):
    counts, out = {}, []
    for it in items:
        c = counts.get(it["m"], 0)
        if c >= cap:
            continue
        counts[it["m"]] = c + 1
        out.append(it)
    return out


def interleave(items):
    """같은 몰이 연속으로 나오지 않도록 다음 몰 상품을 끼워 넣는다."""
    pool, out, last = list(items), [], None
    while pool:
        pick = 0
        if last is not None:
            for i, it in enumerate(pool):
                if it["m"] != last:
                    pick = i
                    break
        it = pool.pop(pick)
        out.append(it)
        last = it["m"]
    return out


def total_top(index, n, cap, items=None):
    items = items if items is not None else total_items(index)
    pool = sorted((it for it in items if not it["vehicle"]), key=lambda it: (-it["score"], it["rank"]))
    if not cap:
        return pool[:n]
    return interleave(cap_per_mall(pool, cap)[:n])


def total_static(index):
    """total.html에 TOP 20과 몰별 1위를 HTML로 미리 넣는다.

    TOP 20은 몰당 최대 3개 + 같은 몰 연속 없음 규칙(total.js와 같음)을 쓴다.
    JS가 켜지면 total.js가 같은 규칙으로 다시 그린다(이 블록은 검색엔진·JS 꺼진 환경용).
    """
    items = total_items(index)
    top = total_top(index, 20, 3, items)
    when = data("index").get("updatedLabel") or ""
    rows = []
    for i, it in enumerate(top, 1):
        p = it["p"]
        sub = []
        if it["rating"] > 0:
            sub.append(f'★ {it["rating"]:.1f}')
        if it["reviews"] > 0:
            sub.append(f'후기 {it["reviews"]:,}')
        sub.append(f'{escape(it["ml"])} {escape(it["tabLabel"])} {int(it["rank"])}위')
        name = escape(it["name"])
        url = p.get("productUrl") or ""
        name_html = f'<a href="{https_href(url)}" rel="noreferrer">{name}</a>' if urlsplit(url).scheme == "https" else name
        thumb = ""
        img = (p.get("image") or "")
        if img.startswith("https://"):
            thumb = f'<span class="ts-thumb"><img src="{escape(img, quote=True)}" alt="" width="48" height="48" loading="lazy" decoding="async"></span>'
        rows.append(f'<li><span class="ts-no">{i}</span>{thumb}<div class="ts-main"><p class="ts-name">{name_html}</p>'
                    f'<p class="ts-sub">{" · ".join(sub)}</p></div><div class="ts-meta"><b>{money(p)}</b>'
                    f'<span>{it["score"]:.1f}점 · 지표 {it["real"]}/6</span></div></li>')
    kings, cars = [], []
    for mm in index.get("malls") or []:
        key = mm.get("key")
        try:
            d = data(key)
        except OSError:
            continue
        tabs = d.get("tabs") or {}
        if not tabs:
            continue
        first_key = next(iter(tabs))
        lst = tabs[first_key].get("items") or []
        no1 = next((x for x in lst if num(x.get("rank")) == 1), lst[0] if lst else None)
        if not no1:
            continue
        p = (d.get("products") or {}).get(str(no1["id"]))
        if not p:
            continue
        link_html = link(f"malls/{key}.html", d["label"]) if key in MALLS else escape(d["label"])
        line = f'<li><b>{link_html}</b> {escape(p.get("name") or "")} <em>{escape(value_label(p))}</em></li>'
        (cars if p.get("type") == "vehicle" else kings).append(line)
    car_html = (f'<h3>자동차 월간 판매 1위</h3><p class="ts-note">자동차는 가격 대신 지난달 국내 판매 대수(도매 기준)로 공개돼 따로 모았어요.</p>'
                f'<ul class="ts-kings">{"".join(cars)}</ul>') if cars else ""
    html = (f'<section class="ts" id="totalStatic" aria-labelledby="tsTitle">\n'
            f'  <h2 id="tsTitle">통합 랭킹 TOP 20 <small>{escape(when)} 기준</small></h2>\n'
            f'  <p class="ts-note">몰 안에서의 백분위로 환산한 순위·평점·후기·순위 변동·할인·가격 내림을 100점 만점으로 합친 점수예요. '
            f'몰당 최대 3개로 제한하고 같은 몰이 연속 나오지 않게 섞었습니다(섞은 순서라 바로 아래 행보다 점수가 높을 수 있어요). '
            f'"지표 n/6"은 그 몰이 실제로 공개한 지표 수예요.</p>\n'
            f'  <ol class="ts-list">{"".join(rows)}</ol>\n'
            f'  <div id="tsKingsStatic">\n'
            f'  <h3>몰별 1위 왕중왕전</h3><ul class="ts-kings">{"".join(kings)}</ul>\n'
            f'  {car_html}\n'
            f'  </div>\n'
            f'</section>')
    html_doc = OUTPUT.get("total.html") or (ROOT / "total.html").read_text()
    # 헤더 갱신 시각과 요약 숫자도 HTML에 미리 채운다(JS가 그리면 같은 값으로 덮어씀)
    html_doc = re.sub(r'(<span class="updated" id="updatedLabel">)[^<]*(</span>)',
                      lambda m: m.group(1) + "갱신 " + escape(when) + m.group(2), html_doc)
    n_malls = len({it["m"] for it in items if not it["vehicle"]})
    stats = (f'<div class="tot-stat"><b>{n_malls}개</b><span>쇼핑몰</span></div>\n'
             f'      <div class="tot-stat"><b>{len(items):,}개</b><span>상품</span></div>\n'
             f'      <div class="tot-stat"><b>{escape(when)}</b><span>기준 (매일 아침 8시쯤 갱신)</span></div>')
    html_doc = re.sub(r'(<div class="tot-stats" id="totStats">\n      ).*?(\n    </div>)',
                      lambda m: m.group(1) + stats + m.group(2), html_doc, count=1, flags=re.S)
    # 1위 상품 이미지를 og:image로 (없으면 기존 og.png 유지)
    if top:
        top_img = (top[0]["p"].get("image") or "")
        if top_img.startswith("https://"):
            alt = escape(f'{top[0]["p"].get("name") or ""} — 랭킹킹 통합 랭킹 1위', quote=True)
            html_doc = re.sub(r'<meta property="og:image" content="[^"]*" ?/>',
                              f'<meta property="og:image" content="{escape(top_img, quote=True)}" />', html_doc, count=1)
            html_doc = re.sub(r'<meta property="og:image:width" content="[^"]*" ?/>\n?', "", html_doc, count=1)
            html_doc = re.sub(r'<meta property="og:image:height" content="[^"]*" ?/>\n?', "", html_doc, count=1)
            html_doc = re.sub(r'<meta property="og:image:type" content="[^"]*" ?/>',
                              f'<meta property="og:image:type" content="{"image/png" if top_img.lower().endswith(".png") else "image/jpeg"}" />', html_doc, count=1)
            html_doc = re.sub(r'<meta property="og:image:alt" content="[^"]*" ?/>',
                              f'<meta property="og:image:alt" content="{alt}" />', html_doc, count=1)
            html_doc = re.sub(r'<meta name="twitter:image" content="[^"]*" ?/>',
                              f'<meta name="twitter:image" content="{escape(top_img, quote=True)}" />', html_doc, count=1)
            html_doc = re.sub(r'<meta name="twitter:image:alt" content="[^"]*" ?/>',
                              f'<meta name="twitter:image:alt" content="{alt}" />', html_doc, count=1)
    start, end = "<!-- TOTAL-STATIC:start -->", "<!-- TOTAL-STATIC:end -->"
    before, fragment = html_doc.split(start, 1)
    _, after = fragment.split(end, 1)
    OUTPUT["total.html"] = f"{before}{start}\n{html}\n{end}{after}"


def total_page(index):
    path = ROOT / "total.html"
    html = path.read_text()
    start, end = "<!-- JSONLD:start -->", "<!-- JSONLD:end -->"
    before, fragment = html.split(start, 1)
    _, after = fragment.split(end, 1)
    OUTPUT["total.html"] = f"{before}{start}\n{total_jsonld(index)}\n{end}{after}"
    updated = data("index").get("updatedAt")
    if updated:
        LAST_MOD["total.html"] = str(updated)[:10]


# ── 빈 섹션 숨기기 ─────────────────────────────────────────────────
# 쿠폰·급상승은 보여 줄 자료가 실제로 있을 때만 화면에 낸다. 자료가 비어 있으면
# 안내 문구만 띄우는 대신 모드 버튼과 패널을 함께 숨긴다(다시 생기면 다음 빌드에서 돌아온다).
MODE_BUTTONS = {
    "rising": ('<button class="mode-btn" type="button" role="tab" data-mode="rising" aria-selected="false">트렌드</button>',
               '<button class="mode-btn" type="button" role="tab" data-mode="rising" aria-selected="false" hidden aria-hidden="true" tabindex="-1">트렌드</button>'),
    "coupon": ('<button class="mode-btn" type="button" role="tab" data-mode="coupon" aria-selected="false">할인쿠폰</button>',
               '<button class="mode-btn" type="button" role="tab" data-mode="coupon" aria-selected="false" hidden aria-hidden="true" tabindex="-1">할인쿠폰</button>'),
}
PANEL_TAGS = {
    "coupon": ('<section class="coupon-panel" id="couponPanel" aria-label="오늘의 할인쿠폰" hidden>',
               '<section class="coupon-panel" id="couponPanel" aria-label="오늘의 할인쿠폰" hidden data-off="1" aria-hidden="true">'),
    "rising": ('<section class="feed-panel" id="feedPanel" aria-label="오늘 급상승" hidden>',
               '<section class="feed-panel" id="feedPanel" aria-label="오늘 급상승" hidden data-off="1" aria-hidden="true">'),
}


def _coupon_is_live(c, today):
    exp = str(c.get("expires_at") or c.get("expiresAt") or "")[:10]
    return (not exp) or exp >= today


def section_availability():
    """홈의 트렌드·할인쿠폰 섹션에 실제로 보여 줄 자료가 있는지 본다."""
    available = {"rising": False, "coupon": False}
    try:
        rising = data("rising")
        available["rising"] = bool(rising.get("items") or rising.get("highlights"))
    except (OSError, ValueError):
        pass
    try:
        raw = json.loads((ROOT.parent / "coupon" / "coupons.json").read_text())
        coupons = raw.get("coupons") if isinstance(raw, dict) else None
        today = date.today().isoformat()
        available["coupon"] = any(_coupon_is_live(c, today) for c in (coupons or []))
    except (OSError, ValueError):
        pass
    return available


def section_blocks():
    """자료가 없는 섹션의 모드 버튼·패널을 `hidden` 으로 바꾼다."""
    available = section_availability()
    for key, name in (("rising", "MODE-RISING"), ("coupon", "MODE-COUPON")):
        on, off = MODE_BUTTONS[key]
        replace_block(name, "    " + (on if available[key] else off))
    for key, name in (("coupon", "PANEL-COUPON"), ("rising", "PANEL-RISING")):
        on, off = PANEL_TAGS[key]
        replace_block(name, "  " + (on if available[key] else off))
    return available


# ── 주간 아카이브 (archive/) ────────────────────────────────────────
def _month_week(day):
    """그 달의 몇 번째 주인가 — 1~7일=1주, 8~14일=2주 … (달력 주차 그대로)"""
    return (day.day - 1) // 7 + 1


def archive_pages(index):
    """주간 인기상품 스냅샷 페이지를 만든다.

    archive/YYYY-MM-wN.html — 이번 주 페이지는 빌드마다 갱신하고, 지난 주 페이지는 그대로 둔다.
    (주마다 한 장씩 쌓이고 archive/index.html·sitemap.xml이 자동으로 따라간다.)
    """
    updated = str(data("index").get("updatedAt") or "")[:10]
    try:
        latest = date.fromisoformat(updated)
    except ValueError:
        latest = date.today()
    n = _month_week(latest)
    wid = f"{latest.year}-{latest.month:02d}-w{n}"
    start = latest.replace(day=(n - 1) * 7 + 1)
    end = start + timedelta(days=6)
    span = f"{start.month}월 {start.day}일~{end.month}월 {end.day}일"
    how_many = (f"{latest.year}년 {latest.month}월 {n}주")
    path = f"{ARCHIVE_DIR}/{wid}.html"
    title = f"다이소·올리브영 등 인기상품 {how_many} ({span}) | 랭킹킹"
    desc = (f"{span} 기준으로 {MALL_COUNT_TEXT}의 인기 상품을 몰별 TOP 5로 정리한 주간 스냅샷입니다. "
            f"다이소·올리브영·무신사·코스트코·마켓컬리 같은 쇼핑몰의 순위와 가격, 공식몰 링크를 주 단위로 남겨 "
            f"지난 주와 비교하거나 SNS·블로그에 인용하기 좋게 만들었습니다.")

    sections, jump, kings, cars, car_jump = [], [], [], [], []
    for key, cfg in MALLS.items():
        mall = data(key)
        tabs = cfg["tabs"] or tuple(mall["tabs"])
        tab_key = tabs[0]
        tab = mall["tabs"][tab_key]
        items = tab["items"][:5]
        if not items:
            continue
        label = mall["label"]
        top = mall["products"][items[0]["id"]]
        is_car = top.get("type") == "vehicle"
        rows = "".join(item_row(key, mall, tab_key, it) for it in items)
        unit = " 차종 판매순위" if is_car else " 인기 상품"
        block = (f'<section class="ranking-section" id="{escape(key)}">'
                 f'<h2>{escape(label)}{unit} TOP {len(items)}</h2>'
                 f'<p class="ranking-basis">{escape(tab.get("basis") or mall["meta"]["basis"])}</p>'
                 f'<ol class="ranking-list" role="list">{rows}</ol>'
                 f'<p><a class="ranking-full" href="{escape(BASE + "malls/" + key + ".html")}">'
                 f'{escape(label)} 전체 순위 보기 →</a></p></section>')
        (cars if is_car else sections).append(block)
        (car_jump if is_car else jump).append(f'<a href="#{escape(key)}">{escape(label)}</a>')
        kings.append(f'<li><a href="{BASE}malls/{key}.html"><b>{escape(label)}</b> '
                     f'<span>{escape(top["name"])}</span> <em>{escape(value_label(top))}</em></a></li>')

    car_jump_html = "".join(car_jump)
    car_head = ('<p class="ranking-basis">가격 대신 지난달 국내 판매 대수(도매 기준)로 공개되는 목록입니다.</p>'
                if cars else "")
    others = archived_weeks()
    other_links = " · ".join(link(f"{ARCHIVE_DIR}/{w}.html", week_label(w)) for w in others if w != wid)
    observed = str(data("index").get("updatedAt") or "")[:10]
    hero = (f'<section class="ranking-hero"><h1>다이소·올리브영 등 인기상품 {escape(how_many)}</h1>'
            f'<p>{escape(desc)}</p>'
            f'<p>관측 시각 <time datetime="{escape(observed)}">'
            f'{escape(str(data("index").get("updatedLabel") or ""))} KST</time> · '
            f'이번 주 동안 데이터가 바뀌면 이 페이지도 함께 갱신됩니다.</p>'
            f'<nav class="ranking-jump" aria-label="몰별 바로가기">{"".join(jump)}{car_jump_html}</nav>'
            f'<p class="ranking-links">{link("archive/", "지난 주 스냅샷 모아보기")} · '
            f'{link("weekly/", "이번 주 가격 내린 상품")} · {link("total.html", "17개 쇼핑몰 통합 랭킹 TOP 100")}</p></section>')
    parts = [hero,
             f'<section><h2>이번 주 몰별 1위</h2><ul class="ranking-kings">{"".join(kings)}</ul></section>',
             "\n    ".join(sections)]
    if cars:
        parts.append('<section class="archive-cars"><h2>자동차 월간 판매순위</h2>' + car_head
                     + "\n    ".join(cars) + '</section>')
    if other_links:
        parts.append(f'<section><h2>지난 주 스냅샷</h2><p>{other_links}</p></section>')
    content = "".join(parts)
    page(path, title, desc, content, ranking=True, jsonld=ld_json({
        "@context": "https://schema.org",
        "@type": "CollectionPage", "url": BASE + path, "name": title,
        "description": desc, "inLanguage": "ko-KR",
        "dateModified": latest.isoformat(), "isPartOf": website_ref(),
    }))
    LAST_MOD[path] = latest.isoformat()

    weeks = [w for w in archived_weeks() if w != wid]
    items = [f'<li>{link(f"{ARCHIVE_DIR}/{wid}.html", f"{how_many} ({span})")} (이번 주)</li>']
    items += [f'<li>{link(f"{ARCHIVE_DIR}/{w}.html", week_label(w))}</li>' for w in weeks]
    daiso = data("daiso")
    dtab = (MALLS["daiso"]["tabs"] or tuple(daiso["tabs"]))[0]
    teaser = "".join(f'<li>{escape(daiso["products"][it["id"]]["name"])} — '
                     f'{escape(value_label(daiso["products"][it["id"]]))}</li>'
                     for it in daiso["tabs"][dtab]["items"][:5])
    page(f"{ARCHIVE_DIR}/",
         "주간 인기상품 스냅샷 모아보기 | 랭킹킹",
         f"{MALL_COUNT_TEXT}의 인기 상품을 주마다 한 장으로 남긴 기록입니다. 다이소·올리브영·무신사·코스트코·마켓컬리 등 몰별 TOP 5와 1위 상품을 주 단위로 비교하세요.",
         f'<p>매주 월요일부터 일요일까지의 인기 상품을 한 장으로 남깁니다. 이번 주 페이지는 주중에도 최신 관측값으로 갱신되고, 주가 끝나면 그대로 보관됩니다.</p>'
         f'<section><h2>이번 주 다이소 인기 상품 미리 보기</h2><ul>{teaser}</ul>'
         f'<p>{link(path, f"{how_many} 전체 보기 →")}</p></section>'
         f'<section><h2>주별 스냅샷</h2><ul>{"".join(items)}</ul></section>')
    LAST_MOD[f"{ARCHIVE_DIR}/"] = latest.isoformat()


def archived_weeks():
    """archive/ 에 이미 쌓인 주 (archive/YYYY-MM-wN.html)."""
    folder = ROOT / ARCHIVE_DIR
    if not folder.is_dir():
        return []
    return sorted((p.stem for p in folder.glob("*-w*.html")), reverse=True)


def week_label(wid):
    """'2026-12-w3' → '2026년 12월 3주 (12월 15일~12월 21일)'"""
    try:
        y, rest = wid.split("-", 1)
        m, wn = rest.split("-w")
        y, m, n = int(y), int(m), int(wn)
        start = date(y, m, (n - 1) * 7 + 1)
        end = start + timedelta(days=6)
        return f"{y}년 {m}월 {n}주 ({start.month}월 {start.day}일~{end.month}월 {end.day}일)"
    except (ValueError, TypeError):
        return wid


# ── 상품별 가격 변동 페이지 (price/) ────────────────────────────
def price_pages():
    """30일 이상 관측된 상품만 "OOO 가격 변동" 페이지로 만든다.

    지어낸 과거 가격은 만들지 않는다 — data/price-history의 실제 관측 일수만 센다.
    """
    made, best = [], {}
    for key in MALLS:
        hist_path = DATA_ROOT / f"data/price-history/{key}.json"
        if not hist_path.exists():
            continue
        try:
            hist = json.loads(hist_path.read_text())
            mall = data(key)
        except (OSError, ValueError):
            continue
        days = [str(x)[:10] for x in (hist.get("days") or [])]
        best[key] = 0
        candidates = []
        for pid, values in (hist.get("series") or {}).items():
            obs = [(days[i], int(v)) for i, v in enumerate(values or [])
                   if i < len(days) and isinstance(v, (int, float)) and not isinstance(v, bool) and v > 0]
            best[key] = max(best[key], len(obs))
            if len(obs) >= PRICE_MIN_DAYS:
                candidates.append((len(obs), str(pid), obs))
        candidates.sort(key=lambda c: (-c[0], c[1]))
        for count, pid, obs in candidates[:PRICE_PAGE_CAP]:
            product = (mall.get("products") or {}).get(pid)
            if not product:
                continue
            slug = f"{key}-{re.sub(r'[^0-9A-Za-z_-]+', '-', pid).strip('-')}"
            path = f"{PRICE_DIR}/{slug}.html"
            name = product["name"]
            prices = [v for _, v in obs]
            low, high, now = min(prices), max(prices), num(product.get("price")) or prices[-1]
            avg = round(sum(prices) / len(prices))
            title = f"{name} 가격 변동 — {count}일 관측 최저 {won(low)} | 랭킹킹"
            desc = (f"{mall['label']}에서 {days[0]}부터 {days[-1]}까지 {count}일 관측한 \"{name}\"의 가격 기록입니다. "
                    f"최저 {won(low)}, 최고 {won(high)}, 평균 {won(avg)}, 현재 {won(now)}.")
            rows = []
            prev = None
            for d, v in obs:
                delta = ""
                if prev is not None and v != prev:
                    pct = (v - prev) / prev
                    arrow = "▼" if v < prev else "▲"
                    delta = f'<span class="price-down" style="color:#1a7f37">{arrow} {abs(pct):.1%}</span>' if v < prev else f'<span class="price-up" style="color:#c8321f">{arrow} {abs(pct):.1%}</span>'
                rows.append(f'<li class="ranking-row"><span class="ranking-number">{int(d[5:7])}/{int(d[8:10])}</span>'
                            f'<span class="ranking-name">{won(v)}</span><div class="ranking-detail">{delta}</div></li>')
                prev = v
            content = (
                f'<section class="ranking-hero"><h1>{escape(name)} 가격 변동</h1>'
                f'<p>{escape(mall["label"])}에서 {count}일 동안 매일 관측한 표시가입니다. '
                f'최저 {won(low)} · 최고 {won(high)} · 평균 {won(avg)} · 현재 {won(now)}</p>'
                f'<p>관측 기간 {days[0]} ~ {days[-1]} · 쿠폰·옵션·배송비에 따라 실제 결제액은 달라질 수 있습니다.</p>'
                f'<p class="ranking-links"><a class="ranking-app" href="{app_url(key, None, pid)}">랭킹킹 앱에서 상품 보기 →</a> '
                f'{link("malls/" + key + ".html", mall["label"] + " 전체 순위")}'
                + (f' · {source(product["productUrl"], "판매처 보기")}' if product.get("productUrl") else "")
                + '</p></section>'
                f'<section class="ranking-section"><h2>관측한 날짜별 가격</h2>'
                f'<p class="ranking-basis">관측하지 못한 날은 줄이 없습니다. 가격이 바뀌지 않은 날은 변동률을 비어 둡니다.</p>'
                f'<ol class="ranking-list" role="list">{"".join(rows)}</ol></section>'
                f'<section><h2>같은 몰의 다른 가격 기록</h2><p>{link(PRICE_DIR + "/", "30일 이상 관측한 상품 모아보기")} · '
                f'{link("malls/" + key + ".html", mall["label"] + " 인기순위")}</p></section>'
            )
            page(path, title, desc, content, ranking=True, jsonld=ld_json({
                "@context": "https://schema.org", "@type": "WebPage", "url": BASE + path,
                "name": title, "description": desc, "inLanguage": "ko-KR",
                "dateModified": obs[-1][0], "isPartOf": website_ref(),
            }))
            LAST_MOD[path] = obs[-1][0]
            made.append({"mall": key, "slug": slug, "name": name, "days": count})
    PRICE_STATS["malls"] = best
    PRICE_STATS["max_days"] = max(best.values()) if best else 0
    if made:
        items = "".join(
            f'<li>{link(PRICE_DIR + "/" + m["slug"] + ".html", m["name"])} — '
            f'{escape(data(m["mall"])["label"])} · {m["days"]}일 관측</li>' for m in made)
        page(PRICE_DIR + "/", "가격 변동 기록 — 30일 이상 관측한 상품 | 랭킹킹",
             f"{MALL_COUNT_TEXT}에서 30일 넘게 관측한 상품의 가격 변동 기록입니다. 최저·최고·평균과 날짜별 표시가를 함께 봅니다.",
             f'<p>랭킹킹이 매일 같은 상품 ID로 기록한 표시가 중 {PRICE_MIN_DAYS}일 이상 쌓인 상품만 모았습니다.</p>'
             f'<section><h2>가격 기록이 {PRICE_MIN_DAYS}일 이상인 상품</h2><ul class="ranking-kings">{items}</ul></section>')
        LAST_MOD[PRICE_DIR + "/"] = date.today().isoformat()
    return made


# ── 몰별 공유 썸네일 (og/{몰}.png, 1200×630) ─────────────────────────
OG_FONT_CANDIDATES = (
    "/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc",
    "/usr/share/fonts/opentype/noto/NotoSansCJKkr-Bold.otf",
    "/usr/share/fonts/opentype/noto/NotoSansCJKkr-Regular.otf",
    "/usr/share/fonts/truetype/noto/NotoSansCJK-Regular.ttc",
    "/usr/share/fonts/noto-cjk/NotoSansCJK-Regular.ttc",
    "/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Regular.otf",
    "/usr/share/fonts/truetype/nanum/NanumGothicBold.ttf",
    "/usr/share/fonts/truetype/nanum/NanumGothic.ttf",
    "/System/Library/Fonts/AppleSDGothicNeo.ttc",
    "C:/Windows/Fonts/malgun.ttf",
)


def _korean_font():
    """한글을 그릴 수 있는 폰트 하나. 없으면 None(이미지 생성 생략)."""
    for path in OG_FONT_CANDIDATES:
        if Path(path).exists():
            return path
    for pattern in ("**/*CJK*kr*", "**/*CJK*", "**/*Nanum*Gothic*", "**/*NotoSansKR*"):
        for base in ("/usr/share/fonts", "/usr/local/share/fonts"):
            for hit in sorted(Path(base).glob(pattern)):
                if hit.suffix.lower() in (".ttf", ".otf", ".ttc"):
                    return str(hit)
    return None


def _load_font(path, size):
    from PIL import ImageFont
    try:
        return ImageFont.truetype(path, size)
    except OSError:
        return ImageFont.truetype(path, size, index=0)


def _wrap(draw, text, font, max_w, max_lines=2):
    """폭에 맞춰 줄을 나누고, 넘치면 마지막 줄을 말줄임으로 자른다."""
    words = re.sub(r"\s+", " ", str(text)).strip().split(" ")
    lines, cur, i = [], "", 0
    while i < len(words):
        cand = (cur + " " + words[i]).strip()
        if not cur or draw.textlength(cand, font=font) <= max_w:
            cur = cand
            i += 1
            continue
        lines.append(cur)
        cur = ""
        if len(lines) == max_lines:
            break
    rest = i < len(words)
    if cur and len(lines) < max_lines:
        lines.append(cur)
    if rest and lines:
        last = lines[-1]
        while last and draw.textlength(last + "…", font=font) > max_w:
            last = last[:-1]
        lines[-1] = last.rstrip() + "…"
    return lines or [""]


def build_og_images(dry_run=False):
    """몰마다 오늘 1위 상품명과 몰 이름을 넣은 공유 썸네일을 굽는다.

    Pillow나 한글 폰트가 없으면 기존 PNG를 그대로 두고 넘어간다(빌드를 막지 않는다).
    dry_run(--check)이면 새로 굽지 않고 이미 있는 파일만 og:image로 잇는다.
    """
    folder = ROOT / OG_DIR
    for key in MALLS:
        if (folder / f"{key}.png").exists():
            OG_READY[key] = BASE + f"{OG_DIR}/{key}.png"
    if dry_run:
        return OG_READY
    folder.mkdir(parents=True, exist_ok=True)
    try:
        from PIL import Image, ImageDraw  # noqa: F401
    except ImportError:
        print("[og] Pillow가 없어 몰별 썸네일을 새로 만들지 않았습니다")
        return OG_READY
    font_path = _korean_font()
    if not font_path:
        print("[og] 한글 폰트를 찾지 못해 몰별 썸네일을 새로 만들지 않았습니다")
        return OG_READY

    ink, body, accent, muted = "#111113", "#1c2233", "#2548bb", "#5b6070"
    width, height = OG_SIZE
    when = date_label(data("index").get("updatedAt"))
    made = 0
    for key, cfg in MALLS.items():
        try:
            mall = data(key)
        except (OSError, ValueError):
            continue
        tabs = cfg["tabs"] or tuple(mall["tabs"])
        items = mall["tabs"][tabs[0]]["items"]
        if not items:
            continue
        product = mall["products"][items[0]["id"]]
        f_brand = _load_font(font_path, 44)
        f_mall = _load_font(font_path, 92)
        f_small = _load_font(font_path, 30)
        f_name = _load_font(font_path, 50)
        f_price = _load_font(font_path, 60)

        img = Image.new("RGB", OG_SIZE, "#ffffff")
        d = ImageDraw.Draw(img)
        d.rectangle([0, 0, 14, height], fill=accent)
        d.rectangle([0, height - 92, width, height], fill="#f2f3f7")
        # 오른쪽 빈자리는 아주 옅은 ‘1위’ 글씨로 채운다(읽히지 않고 분위기만)
        f_badge = _load_font(font_path, 190)
        d.text((width - 60 - d.textlength("1위", font=f_badge), 132), "1위", font=f_badge, fill="#eef0f8")
        d.text((62, 44), "랭킹킹", font=f_brand, fill=ink)
        d.text((62 + d.textlength("랭킹킹", font=f_brand) + 16, 58), "· 오늘의 인기 순위",
               font=f_small, fill=muted)
        d.text((60, 124), mall["label"], font=f_mall, fill=ink)
        d.text((62, 262), "오늘 1위 상품", font=f_small, fill=muted)
        y = 306
        for line in _wrap(d, product["name"], f_name, width - 124, 2):
            d.text((62, y), line, font=f_name, fill=body)
            y += 62
        d.text((62, min(y + 14, 452)), value_label(product), font=f_price, fill=accent)
        d.text((62, height - 60), f"{when} 기준 · 매일 아침 갱신", font=f_small, fill=muted)
        foot = "sw391011-png.github.io/rankingking"
        d.text((width - 62 - d.textlength(foot, font=f_small), height - 60), foot,
               font=f_small, fill=muted)
        img.save(folder / f"{key}.png", "PNG", optimize=True)
        OG_READY[key] = BASE + f"{OG_DIR}/{key}.png"
        made += 1
    print(f"[og] 몰별 공유 썸네일 {made}장 갱신")
    return OG_READY


def home():
    mall = data("daiso")
    tab = mall["tabs"]["rising"]
    items = []
    for item in tab["items"][:8]:
        p = mall["products"][item["id"]]
        items.append(f'    <li class="card"><div class="info"><p>{int(item["rank"])}위</p>'
                     f'<p class="name"><a href="{https_href(p["productUrl"])}" rel="noreferrer">{escape(p["name"])}</a></p>'
                     f'<div class="price-row"><span class="price">{money(p)}</span></div></div></li>')
    replace_block("HOME-ITEMS", "\n".join(items))
    idx = data("index")
    replace_block("HOME-UPDATED", f'갱신 {escape(idx.get("updatedLabel") or mall["meta"]["updatedLabel"])}')
    replace_block("FOOT-UPDATED", escape(idx.get("updatedLabel") or mall["meta"]["updatedLabel"]))
    tops, cars = [], []
    for key, cfg in MALLS.items():
        m = data(key)
        tabs = cfg["tabs"] or tuple(m["tabs"])
        first = m["tabs"][tabs[0]]["items"]
        if not first:
            continue
        p = m["products"][first[0]["id"]]
        (cars if p.get("type") == "vehicle" else tops).append(
            f'<li><a href="./malls/{key}.html"><b>{escape(m["label"])}</b> '
            f'<span>{escape(p["name"])}</span> <em>{escape(value_label(p))}</em></a></li>')
    car_month = data("kia")["meta"].get("monthLabel", "") if "kia" in MALLS else ""
    car_block = (f'<p class="intro-cars-title">자동차 월간 판매 1위 <small>({escape(car_month)} 국내 판매 대수)</small></p>'
                 f'<ul class="intro-cars">{"".join(cars)}</ul>') if cars else ""
    replace_block(
        "HOME-INTRO",
        f'<section class="intro" id="intro" aria-labelledby="introTitle">\n'
        f'  <h1 id="introTitle">랭킹킹 — 다이소·올리브영·무신사 등 17개 쇼핑몰 + 자동차 2개 브랜드 인기순위</h1>\n'
        f'  <p>랭킹킹은 각 몰이 공개한 판매 랭킹을 매일 아침 모아, 순위와 가격, 가격 변화를 한곳에서 비교하는 무료 서비스예요. '
        f'위에서 몰을 고르거나 <a href="./total.html">통합 랭킹 TOP 100</a>, '
        f'<a href="./weekly/">이번 주 가격 내린 상품</a>부터 보세요.</p>\n'
        f'  <details class="intro-tops" open><summary>오늘 몰별 1위 ({len(tops)}개 쇼핑몰)</summary>'
        f'<ul>{"".join(tops)}</ul>{car_block}</details>\n'
        f'</section>')
    replace_block("HOME-BASIS", f'다이소몰 급상승 상위 {len(items)}개 · {escape(mall["meta"]["updatedLabel"])} KST · {source(tab["sourceUrl"], "공식 순위 출처")}')
    mall_items = "".join(
        f'<li><a href="./malls/{key}.html">{escape(anchor_text(key, data(key)["label"]))}</a></li>'
        for key in MALLS)
    hub_items = "".join(
        f'<li><a href="{href}">{escape(label)}</a></li>' for href, label in (
            ("./total.html", "17개 쇼핑몰 통합랭킹 TOP 100"),
            ("./weekly/", "이번 주 가격 내린 상품·새로 뜬 상품"),
            ("./ott.html", "OTT 순위"),
            ("./seller.html", "셀러용 소싱 보드"),
            ("./guide.html", "랭킹킹 구매 가이드"),
            ("./market-notes.html", "가격·순위 분석"),
            ("./about.html", "서비스 소개·데이터 출처")))
    replace_block(
        "MALL-LINKS",
        f'<nav class="mall-dir" aria-labelledby="mallDirTitle">\n'
        f'  <h2 id="mallDirTitle">몰 바로 가기 — 17개 쇼핑몰 + 자동차 2개 브랜드 인기순위 전체 보기</h2>\n'
        f'  <p class="mall-dir-note">각 몰이 공개한 랭킹을 몰마다 TOP 30으로 정리한 정적 페이지입니다. 상품명·가격·공식몰 링크를 거품 없이 바로 볼 수 있어요.</p>\n'
        f'  <ul class="mall-dir-list">{mall_items}</ul>\n'
        f'  <ul class="mall-dir-list mall-dir-more">{hub_items}</ul>\n'
        f'</nav>')
    section_blocks()
    path = "sitemap.xml"
    ns = "http://www.sitemaps.org/schemas/sitemap/0.9"
    ET.register_namespace("", ns)
    root = ET.Element(f"{{{ns}}}urlset")
    paths = ["", "total.html", "ott.html", "guide.html", "privacy.html", "seller.html",
             "daiso-storage.html", "market-notes.html"]
    paths += [p for p in OUTPUT if p.startswith("malls/")]
    paths.append("weekly/")
    paths += sorted((f"weekly/{p.name}" for p in (ROOT / "weekly").glob("*-W*.html")
                     if f"weekly/{p.name}" not in OUTPUT), reverse=True)
    paths += [p for p in OUTPUT if p.startswith("weekly/") and p not in ("weekly/", SHARE_PATH)]
    paths.append("archive/")
    paths += sorted((f"archive/{p.name}" for p in (ROOT / ARCHIVE_DIR).glob("*-w*.html")
                     if f"archive/{p.name}" not in OUTPUT), reverse=True)
    paths += sorted([p for p in OUTPUT if p.startswith("archive/") and p != "archive/"])
    if any(p.endswith("/") for p in OUTPUT if p.startswith(PRICE_DIR + "/")):
        paths.append(PRICE_DIR + "/")
    paths += sorted(p for p in OUTPUT if p.startswith(PRICE_DIR + "/") and not p.endswith("/"))
    paths.append("about.html")
    for url in paths:
        node = ET.SubElement(root, f"{{{ns}}}url")
        ET.SubElement(node, f"{{{ns}}}loc").text = BASE + url
        if url in LAST_MOD:
            ET.SubElement(node, f"{{{ns}}}lastmod").text = LAST_MOD[url]
    ET.indent(root)
    OUTPUT[path] = ET.tostring(root, encoding="unicode", xml_declaration=True) + "\n"


def https_href(url):
    if urlsplit(url).scheme != "https" or not urlsplit(url).hostname:
        raise ValueError(f"Invalid HTTPS URL: {url}")
    return escape(url)


def replace_block(name, value):
    html = OUTPUT.get("index.html") or (ROOT / "index.html").read_text()
    start = f"<!-- {name}:start -->"
    end = f"<!-- {name}:end -->"
    before, fragment = html.split(start, 1)
    _, after = fragment.split(end, 1)
    OUTPUT["index.html"] = f"{before}{start}\n{value}\n{end}{after}"


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Fail if committed snapshots are out of date")
    args = parser.parse_args()
    index = data("index")
    if not args.check:
        # 🏷️ 가격 신호(deal-signals.json) · ⚖️ 교차 비교(cross-mall.json)
        # data/price-history·data/*.json 만 읽으므로 데이터가 덮어쓰여도 매일 같이 다시 만든다.
        build_deal_signals.main()
        # 몰별 OG 썸네일은 malls/*.html의 og:image 보다 먼저 만들어진다.
    build_og_images(dry_run=args.check)
    mall_pages(index)
    total_page(index)
    total_static(index)
    weekly_pages()
    archive_pages(index)
    made = price_pages()
    if not args.check:
        days = f"최대 {PRICE_STATS['max_days']}일" if PRICE_STATS["max_days"] else "관측 자료 없음"
        print(f"[price] {PRICE_MIN_DAYS}일 이상 관측 상품 {len(made)}건 생성 · {days}")
    home()
    for path, content in OUTPUT.items():
        file = ROOT / (path + "index.html" if path.endswith("/") else path)
        if args.check:
            if not file.exists() or file.read_text() != content:
                parser.exit(1, f"Outdated snapshot: {path}\n")
        else:
            file.parent.mkdir(parents=True, exist_ok=True)
            file.write_text(content)
