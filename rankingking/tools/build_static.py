"""Regenerate published HTML snapshots after updating data/*.json.

- malls/{key}.html : 21개 쇼핑몰 + 자동차 2개 브랜드 전체 정적 랭킹 페이지 (제목·설명·JSON-LD·내부 링크·몰별 OG 이미지)
- total.html       : 통합 랭킹 페이지의 JSON-LD 블록(JSONLD 주석 사이)만 갱신
- index.html       : 홈 급상승 목록(HOME-*), 몰별 링크(MALL-LINKS)
- newyear/         : 새해 리셋 시즌 랜딩(기록템·정리수납템, 상품명 키워드로 모음)
- samsung-sale/    : 삼성 세일 '진짜 싸졌나'(12월 기록 기준가 vs 현재가)
- daiso-beauty/    : 다이소 5천원 뷰티 순위(주간 순위 뷰티 키워드 TOP 20, 품번·가격)
- daiso-writing/   : 다이소 필사·문구 순위(주간 순위 문구 키워드 TOP 20, 품번·가격, 5개 미만이면 안 만듦)
- guides/          : 비교/구매 가이드 8개(몰별 키워드 상품 최저가·중앙값 비교)
- sitemap.xml      : 허브 페이지(몰·TOP 10·선물·시즌·주간 등)
- sitemap-items.xml: 상품·비교·날짜별 기록 페이지
"""
import argparse
from datetime import date, datetime, timedelta, timezone
from html import escape
import json
import math
import re
import sys
from pathlib import Path
from urllib.parse import quote, urlencode, urlsplit
from xml.etree import ElementTree as ET

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_deal_signals  # noqa: E402  가격 신호·교차 비교 자료 생성
import build_gift  # noqa: E402  예산별 선물 추천(gift/)
import build_top10  # noqa: E402  몰별 인기템 TOP 10(top10/)
import build_drops  # noqa: E402  오늘 가격 내린 상품(drops/)
import build_monthly  # noqa: E402  월별 가격 기록(prices/, 2027년 1월부터)
import build_growth  # noqa: E402  유입 기반: 급상승 이유·통합 스냅샷·결산 리포트
import build_seollal  # noqa: E402  설 선물 페이지 보강(받는 사람별·예산별·선물 한도)
import build_weekly  # noqa: E402  주간 가격·순위 변동
import build_cvs  # noqa: E402  편의점 행사상품 랭킹(cvs/)
import build_travel  # noqa: E402  관광지 랭킹(travel/ — 공공데이터 API 키 연결 시)
import price_sanity  # noqa: E402  원 단위가 아닌 가격(한샘 맞춤설계 '9만원대/자') 정리

ROOT = Path(__file__).resolve().parents[1]          # rankingking/ — 만들어지는 페이지와 원자료(data/)
# 2026-12-14 주소 이전 마무리: 원자료도 /rankingking/data/ 로 옮겼다(수집기 build_site_data.py 도 같은 경로에 씀).
DATA_ROOT = ROOT
BASE = "https://sw391011-png.github.io/rankingking/"
SITE = "랭킹킹"
TOP_N = 30
OG_IMAGE = BASE + "og.png"
OG_IMAGE_ALT = "랭킹킹 — 23개 몰(쇼핑몰 21곳 + 자동차 2개 브랜드) 인기순위, 통합 TOP 100, OTT 순위, 할인쿠폰"
OG_DIR = "og"                 # 몰별 공유 썸네일(og/{몰}.png, 1200×630)
OG_SIZE = (1200, 630)
PRICE_MIN_DAYS = 30          # 가격 변동 페이지는 30일 이상 관측된 상품만
ARCHIVE_DIR = "archive"      # 주간 아카이브(archive/YYYY-MM-wN.html)
PRICE_DIR = "price"          # 상품별 가격 변동 페이지(price/{슬러그}.html)
PRICE_PAGE_CAP = 300         # 한 번에 만드는 가격 변동 페이지 수 상한
ITEMS_SITEMAP = "sitemap-items.xml"  # 상품·비교·날짜별 기록 주소(sitemap.xml 은 허브만)
COMPARE_DIR = "compare"      # 몰 간 최저가 비교(compare/index.html, compare/{슬러그}.html)
ITEM_DIR = "item"            # 상품별 가격·순위 기록(item/{슬러그}.html, 랭킹 등장 상위 300개)
ITEM_INDEX_ALLOWED = True    # 2026-12-21 애드센스 정리 때 False로 껐다가 2026-12-22 사용자 요청으로 다시 켬(7일 이상 + 가격 변동 상품만 색인·사이트맵)
ITEM_INDEX_MIN_DAYS = 7      # ITEM_INDEX_ALLOWED 를 켰을 때: 가격 기록 7일 이상 + 가격이 움직인 때만 색인 허용
ITEM_PAGE_CAP = 300
ITEM_MALL_MIN = 10           # 몰 랭킹 페이지에 보이는 상품 중 기록 페이지가 있는 상품 수의 하한(300개에 더해 채운다)
ITEM_PER_MALL_CAP = 40
SEASON_DIR = "season"        # 시즌 기획 페이지(season/christmas.html, season/seollal.html)
NEWYEAR_PATH = "newyear/"    # 새해 리셋 랜딩(newyear/index.html)
RSS_PATH = "rss.xml"         # 주간·시즌·최신 랭킹·비교 RSS
RANK_HIST = "rank-history"   # 상품별 일별 순위 기록(이 빌드부터 쌓는다)
RANK_KEEP_DAYS = 120
RANK_TABS = "rank-history-tabs"   # 탭별 일별 순위(급상승 전일 비교용). 몰 전체 기록은 탭 중 가장 높은 순위라 탭이 여럿이면 못 쓴다.
RANK_TABS_KEEP_DAYS = 8
RISING_MALL_CAP = 4          # 급상승 목록에서 한 몰이 차지하는 최대 개수(한 몰이 목록을 채우지 않게)
RISING_TOTAL_CAP = 50
RISING_MAX_RANK = 50         # 오늘 이 순위 안에 든 상품만(목록 끝자락 출렁임은 뺀다)
RISING_MIN_PCT = 0.03        # 목록 길이의 3%(최소 2계단) 이상 오른 것만
RISING_MAX_GAP_DAYS = 3      # 비교할 직전 기록이 이보다 오래됐으면(수집 실패가 이어짐) 그 몰은 뺀다
RISING_SKIP_TABS = {"rising"}  # 순위 자체가 '오른 정도'인 탭(다이소 급상승)은 전일 비교에서 뺀다
STALE_HOURS = 36             # 이 시간을 넘긴 몰은 '⏰ 어제 기준' 배지를 단다
KST = timezone(timedelta(hours=9))
MALL_COUNT_TEXT = "19개 쇼핑몰 + 자동차 2개 브랜드"
CHECK_MODE = False           # --check: 파일을 새로 쓰지 않고 비교만
RISING_WHY = {}              # "몰:상품ID" -> 급상승 이유 문장들(build_growth.rising_reasons)
# 몰별 OG 이미지를 만들었는지(키 -> 이미지 주소). page()가 og:image로 쓴다.
OG_READY = {}
# 가격 관측 일수(보고용)
PRICE_STATS = {"max_days": 0, "malls": {}}

# key -> (제목, 설명, 탭 목록(None이면 데이터의 모든 탭), 구매 전 확인 팁)
MALLS = {
    "daiso": dict(
        title="다이소 인기상품 순위: 급상승·일간·주간 | 랭킹킹",
        desc="다이소몰 공식 판매 랭킹을 급상승·일간·주간으로 나눠 상위 30개 상품의 이름과 가격, 공식 상품 링크를 한 번에 정리했습니다. 1,000원 주방·수납·문구용품부터 시즌 상품까지 매일 갱신됩니다.",
        tabs=None,
        tip="일간은 당일 후보를, 주간은 며칠에 걸쳐 많이 고른 상품을 살피는 데 쓰세요. 같은 가격이라면 티슈는 매수, 물티슈는 매수와 크기를 함께 보세요. 매장에서 살 때는 상품 번호와 방문할 매장의 재고를 확인하세요.",
    ),
    "oliveyoung": dict(
        title="올리브영 랭킹 오늘 1위 (매일 갱신) | 랭킹킹",
        desc="올리브영 공식 판매 랭킹 상위 30개를 순위·가격·공식몰 링크로 정리했습니다. 마스크팩·선크림·기획세트처럼 지금 많이 팔리는 화장품을 장바구니에 담기 전에 비교해 보세요.",
        tabs=("selling",),
        tip="마스크팩이나 기획세트는 선택한 옵션의 매수와 증정품 구성부터 보세요. 쿠폰 적용 뒤의 결제액을 실제 사용할 매수로 나누면 구성이 다른 상품도 비교하기 쉽습니다.",
    ),
    "naver": dict(
        title="네이버 쇼핑 인기순위 오늘 1위 (매일 갱신) | 랭킹킹",
        desc="네이버플러스 스토어의 최근 1일 구매 많은 순·많이 본 순 베스트를 각각 상위 30개씩 정리했습니다. eSIM, 생활용품처럼 지금 네이버에서 많이 사고 많이 보는 상품을 순위와 가격으로 확인하세요.",
        tabs=("buy", "click"),
        tip="당일 관심을 받은 품목을 찾으려면 조회 목록을, 구매 후보를 추리려면 구매 목록을 먼저 보세요. eSIM은 여행 전체 기간 동안 사용할 옵션 가격과 데이터 한도, 개통 조건을 확인하세요.",
    ),
    "costco": dict(
        title="코스트코 인기상품 1위 (매일 갱신) | 랭킹킹",
        desc="코스트코 코리아 온라인몰은 공개 판매 순위가 없어 공식 리뷰 수와 평점 순으로 상위 상품을 정리했습니다. 대용량 생필품·식품을 사기 전에 리뷰 수, 별점, 가격을 함께 보세요.",
        tabs=("review", "rating"),
        tip="리뷰가 많은 순서와 별점이 높은 순서를 나눠 보세요. 대용량 생필품은 총액을 롤 수나 총 길이로 나눠 보고, 집에서 실제로 보관할 공간을 확인한 뒤 주문하세요.",
    ),
    "musinsa": dict(
        title="무신사 랭킹 오늘 1위 (매일 갱신) | 랭킹킹",
        desc="무신사 실시간·1일·1주 랭킹 상위 상품을 순위·가격·공식 상품 링크로 정리했습니다. 매출·조회수·후기 수를 반영한 순위라 지금 무신사에서 인기 있는 패션 아이템을 빠르게 볼 수 있습니다.",
        tabs=("REALTIME", "DAILY", "WEEKLY"),
        tip="무신사 랭킹은 매출·조회수·후기 수를 함께 반영합니다. 실제 결제 금액은 쿠폰과 회원 등급에 따라 달라지니 상품 상세에서 사이즈와 배송비를 확인하세요.",
    ),
    "kurly": dict(
        title="마켓컬리 인기상품 순위: 컬리 추천순 30개 | 랭킹킹",
        desc="마켓컬리 '실시간 인기랭킹' 컬리 추천순 상위 30개를 순위·가격·공식 링크로 정리했습니다. 샛별배송 식품과 간편식 중 지금 많이 담기는 상품을 장보기 전에 확인하세요.",
        tabs=("ranking",),
        tip="컬리 인기랭킹은 추천순이라 판매량 순서와 다를 수 있습니다. 샛별배송 마감 시각과 냉장·냉동 배송비를 상품 페이지에서 확인하세요.",
    ),
    "emart": dict(
        title="이마트몰 인기상품 1위 (매일 갱신) | 랭킹킹",
        desc="이마트몰 공식 베스트 랭킹을 전체·이마트·새벽배송으로 나눠 상위 상품을 정리했습니다. 장보기 목록을 만들 때 순위와 가격을 함께 비교해 보세요.",
        tabs=("all", "emart", "earlymorning"),
        tip="이마트몰 베스트는 전체·이마트·새벽배송 목록이 서로 다릅니다. 매장 픽업과 새벽배송 가능 지역, 최소 주문 금액을 먼저 확인하세요.",
    ),
    "nobrand": dict(
        title="노브랜드 인기상품 1위 (매일 갱신) | 랭킹킹",
        desc="노브랜드 전문관 공식 베스트 랭킹 상품을 순위·가격·공식 링크로 정리했습니다. 가성비 좋은 간식과 생활용품을 고를 때 지금 많이 팔리는 상품부터 보세요.",
        tabs=("best",),
        tip="노브랜드 상품은 매장별 재고가 다릅니다. 온라인 주문 가능 여부와 매장 판매가가 같은지 상품 페이지에서 확인하세요.",
    ),
    "kakao": dict(
        title="카카오톡 선물하기 랭킹 오늘 1위 (매일 갱신) | 랭킹킹",
        desc="카카오톡 선물하기 공식 랭킹(전체 카테고리) 상위 30개를 순위·가격·공식 링크로 정리했습니다. 생일·기념일 선물을 고를 때 지금 많이 선물하는 상품부터 보세요.",
        tabs=("ranking",),
        tip="선물하기 가격은 정가와 할인가가 함께 표시될 수 있습니다. 받는 사람 주소가 필요 없는 모바일 쿠폰인지, 유효기간은 언제까지인지 확인하세요.",
    ),
    "uniqlo": dict(
        title="유니클로 인기순위 오늘 1위 (매일 갱신) | 랭킹킹",
        desc="유니클로 전일 온라인스토어·매장 판매금액 기준 인기순위를 여성·남성·키즈·베이비로 나눠 정리했습니다. 히트텍·플리스처럼 지금 잘 팔리는 의류를 가격과 함께 비교하세요.",
        tabs=("women", "men", "kids", "baby"),
        tip="유니클로 순위는 전일 온라인스토어와 매장 판매금액을 합산한 값입니다. 온라인 재고와 매장 재고가 다르니 사이즈는 상품 페이지에서 확인하세요.",
    ),
    "topten": dict(
        title="탑텐 인기순위 오늘 1위 (매일 갱신) | 랭킹킹",
        desc="탑텐 공식 온라인몰 주간 랭킹(판매금액·판매수량·찜 수 기준) 상위 상품을 전체·여성·남성·키즈·베이비·아울렛으로 나눠 정리했습니다. 지금 잘 팔리는 의류를 순위·가격·공식 상품 링크로 확인하세요.",
        tabs=("all", "women", "men", "kids", "baby", "outlet"),
        tip="탑텐 주간 랭킹은 판매금액·판매수량·찜 수를 기준으로 매일 12:00에 갱신됩니다. 기간한정·가격인하 표시와 사이즈별 재고는 상품 페이지에서 확인하세요.",
    ),
    "samsung": dict(
        title="삼성닷컴 판매순위 오늘 1위 (매일 갱신) | 랭킹킹",
        desc="삼성닷컴 제품 목록의 판매량순 정렬을 스마트폰·TV·냉장고·세탁기·에어컨·청소기·모니터로 나눠 정리했습니다. 모델명과 가격을 함께 보고 공식몰에서 사양을 확인하세요.",
        tabs=None,
        tip="삼성닷컴 판매량순은 카테고리별 정렬이라 전체 판매량 순위가 아닙니다. 카드·통신사 할인과 설치 조건은 구매 화면에서 확인하세요.",
    ),
    "nike": dict(
        title="나이키 인기신발 1위 (매일 갱신) | 랭킹킹",
        desc="나이키닷컴 공식 베스트셀러 순위 상위 상품을 순위·가격·공식 링크로 정리했습니다. 러닝화·운동화·의류 중 지금 많이 팔리는 모델과 가격을 확인하세요.",
        tabs=("best",),
        tip="나이키 베스트셀러는 월 단위로 갱신됩니다. 사이즈별 재고와 정가·할인가, 반품 조건을 상품 페이지에서 확인하세요.",
    ),
    "aliexpress": dict(
        title="알리익스프레스 인기상품 1위 (매일 갱신) | 랭킹킹",
        desc="알리익스프레스 코리아 카테고리별 인기상품(누적 판매량 정렬)을 휴대폰·전자·생활가전·홈·뷰티·스포츠·취미 7개 카테고리로 나눠 정리했습니다. 원화 표시가와 판매량을 비교해 보세요.",
        tabs=None,
        tip="알리익스프레스 가격은 환율과 쿠폰에 따라 달라집니다. 배송 예정일, 무료 반품 여부, 관부가세 포함 여부를 주문 전에 확인하세요.",
    ),
    "amazonus": dict(
        title="아마존 US 베스트셀러 순위 (원화 환산) | 랭킹킹",
        desc="아마존 미국(amazon.com) 공식 베스트셀러를 전자제품·주방·뷰티·건강·패션·장난감 6개 카테고리로 나눠 상위 30개씩 정리했습니다. 가격은 수집 시점 참고 환율로 원화 환산한 값이며 관세·배송비는 별도입니다.",
        tabs=None,
        tip="가격은 수집 시점의 참고 환율로 원화 환산한 표시가입니다. 실제 결제 금액은 카드사 환율·수수료와 관세·부가세·국제 배송비에 따라 달라지니 주문 전 아마존 상품 페이지에서 확인하세요.",
    ),
    "amazonjp": dict(
        title="아마존 JP 베스트셀러 순위 (원화 환산) | 랭킹킹",
        desc="아마존 일본(amazon.co.jp) 공식 베스트셀러를 전자제품·주방·뷰티·건강·패션·장난감 6개 카테고리로 나눠 상위 30개씩 정리했습니다. 엔화 표시가를 수집 시점 참고 환율로 원화 환산했으며 관세·배송비는 별도입니다.",
        tabs=None,
        tip="가격은 엔화 표시가를 수집 시점의 참고 환율로 원화 환산한 값입니다. 실제 결제 금액은 카드사 환율·수수료와 관세·부가세·국제 배송비에 따라 달라지니 주문 전 아마존 상품 페이지에서 확인하세요.",
    ),
    "yes24": dict(
        title="예스24 베스트셀러 1위 (매일 갱신) | 랭킹킹",
        desc="예스24 국내도서 종합 베스트 상위 30권을 순위·정가·할인가·공식 링크로 정리했습니다. 지금 가장 많이 팔리는 책과 가격을 한눈에 확인하세요.",
        tabs=("best",),
        tip="예스24 베스트는 판매 지수 기준이라 자주 바뀝니다. 정가와 할인가, 적립 포인트, 품절 여부를 함께 보세요.",
    ),
    "aladin": dict(
        title="알라딘 베스트셀러 1위 (매일 갱신) | 랭킹킹",
        desc="알라딘 주간 베스트(국내도서·온라인) 상위 30권을 순위·가격·공식 링크로 정리했습니다. 이번 주 많이 팔린 책을 장바구니에 담기 전에 비교해 보세요.",
        tabs=("weekly",),
        tip="알라딘 주간 베스트는 일주일 단위 집계입니다. 판매가와 중고 최저가, 전자책 가격을 함께 비교해 보세요.",
    ),
    "hwahae": dict(
        title="화해 랭킹 오늘 1위 (매일 갱신) | 랭킹킹",
        desc="화해 '지금 인기있는' 랭킹(카테고리 전체, 매일 갱신) 상위 30개를 정리했습니다. 화장품 성분과 평점을 확인하기 전에 지금 인기 있는 제품 순위부터 보세요.",
        tabs=("popular",),
        tip="화해 순위는 사용자 리뷰·평점이 반영된 인기 지표입니다. 피부 타입과 전성분은 제품 페이지에서 확인하세요.",
    ),
    "muji": dict(
        title="무인양품 인기상품 1위 (매일 갱신) | 랭킹킹",
        desc="무인양품 공식 온라인스토어는 판매 순위를 공개하지 않아, 공식 상품 목록을 '리뷰 많은 순'으로 정렬한 리뷰 수 기준 TOP 100의 상위 30개를 순위·가격·공식 링크로 정리했습니다.",
        tabs=("review",),
        tip="무인양품 순위는 판매량이 아니라 공식몰 리뷰 수 기준 정렬입니다. 리뷰 수·별점과 옵션별 색상·사이즈 재고를 상품 페이지에서 확인하세요.",
    ),
    "hanssem": dict(
        title="한샘 인기상품 1위 (매일 갱신) | 랭킹킹",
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

# 🛒 쿠팡: 쿠팡 파트너스 Open API 수집기(collect_coupang.py)가 data/coupang.json 을 만들었을 때만 넣는다.
# 키(GitHub Secrets)를 아직 넣지 않았으면 파일이 없으니 쿠팡 페이지도 만들지 않는다.
COUPANG_DISCLOSURE = "이 포스팅은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다."
# 🛍️ 이 저장소가 직접 모으는 몰(외부 수집기 밖). data/{키}.json 이 있을 때만 넣는다.
# 키 -> (index.json 분류, 앞에 둘 몰 키, 페이지 설정)
SELF_MALLS = {
    "coupang": ("living", "naver", dict(
        title="쿠팡 베스트 상품 순위 오늘 1위 (매일 갱신) | 랭킹킹",
        desc="쿠팡 파트너스 Open API의 카테고리별 베스트 상품을 생활용품·식품·뷰티·가전디지털·주방용품·헬스/건강식품으로 나눠 상위 30개씩 정리했습니다. 로켓배송 여부와 가격을 함께 확인하세요.",
        tabs=None,
        tip="쿠팡 베스트는 카테고리별 순서라 전체 판매량 순위가 아닙니다. 가격은 수집 시점 기준이니 쿠폰·와우 할인과 배송 조건은 쿠팡 상품 페이지에서 다시 확인하세요.",
    )),
    "tenbyten": ("living", "muji", dict(
        title="텐바이텐 베스트 랭킹 오늘 1위 (매일 갱신) | 랭킹킹",
        desc="텐바이텐 공식 베스트 랭킹 상위 상품을 순위·가격·평점·공식 링크로 정리했습니다. 다이어리·문구·캐릭터 굿즈처럼 지금 많이 찾는 디자인 소품을 비교해 보세요.",
        tabs=("best",),
        tip="텐바이텐 베스트는 디자인·문구 소품이 많습니다. 텐텐배송·무료배송 여부와 옵션별 가격, 단독 상품의 판매 기간을 상품 페이지에서 확인하세요.",
    )),
    "abcmart": ("fashion", "nike", dict(
        title="ABC마트 인기 신발 랭킹 오늘 1위 (매일 갱신) | 랭킹킹",
        desc="ABC마트 공식 랭킹(ABC마트 채널) 상위 40개를 순위·가격·할인율·공식 링크로 정리했습니다. 운동화·클로그·부츠 중 지금 많이 팔리는 신발을 비교해 보세요.",
        tabs=("ranking",),
        tip="ABC마트 랭킹은 ABC마트 채널 기준입니다. 사이즈별 재고와 쿠폰 적용가, 매장 픽업 가능 여부를 상품 페이지에서 확인하세요.",
    )),
}
BASE_SHOP_COUNT = len([k for k in MALLS if k not in ("kia", "hyundai")])   # 자체 수집 몰을 넣기 전 몰 수
for _key, (_cat, _after, _cfg) in SELF_MALLS.items():
    if (DATA_ROOT / f"data/{_key}.json").exists():
        _order = list(MALLS.items())
        _at = next((i + 1 for i, (k, _) in enumerate(_order) if k == _after), len(_order))
        _order.insert(_at, (_key, _cfg))
        MALLS = dict(_order)
del _key, _cat, _after, _cfg
SHOP_COUNT = len([k for k in MALLS if k not in ("kia", "hyundai")])
MALL_COUNT_TEXT = f"{SHOP_COUNT}개 쇼핑몰 + 자동차 2개 브랜드"


def fix_mall_count(html):
    """글 곳곳에 손으로 적힌 'N개 쇼핑몰'·'N+2개 몰' 개수를 자체 수집 몰까지 넣은 실제 몰 수에 맞춘다."""
    for old in sorted({19, BASE_SHOP_COUNT} - {SHOP_COUNT}, reverse=True):   # 손으로 적은 옛 숫자(19)와 자체 수집 전 숫자
        html = (html.replace(f"{old}개 쇼핑몰", f"{SHOP_COUNT}개 쇼핑몰")
                    .replace(f"{old + 2}개 몰", f"{SHOP_COUNT + 2}개 몰"))
    return html


def add_coupang_disclosure(html):
    """쿠팡 파트너스 링크가 들어간 페이지에만 대가성 문구를 붙인다(이미 있으면 그대로)."""
    if "link.coupang.com" not in html or COUPANG_DISCLOSURE in html:
        return html
    note = f'<p class="coupang-disclosure" role="note">{COUPANG_DISCLOSURE}</p>'
    # 쿠팡 안내대로 본문 맨 위(첫 화면)에서 바로 보이게 둔다.
    m = re.search(r"<main[^>]*>", html)
    if m:
        return html[:m.end()] + f"\n    {note}" + html[m.end():]
    if "</body>" in html:
        return html.replace("</body>", f"{note}\n</body>", 1)
    return html


def ensure_index_mall(index, key, *, write=True):
    """외부 수집기가 쓰는 data/index.json 에 우리 쪽 수집 몰(쿠팡) 항목을 넣거나 갱신한다.

    외부 수집기가 아침마다 index.json 을 새로 쓰므로, 빌드할 때마다 data/{key}.json 을 보고 다시 맞춘다.
    """
    if key not in MALLS:
        return index
    mall = data(key)
    meta = mall.get("meta") or {}
    entry = {
        "key": key, "label": mall.get("label", key), "emoji": mall.get("emoji", ""), "cat": SELF_MALLS[key][0],
        "basis": meta.get("basis", ""), "sourceUrl": meta.get("sourceUrl", ""),
        "updatedLabel": meta.get("updatedLabel", ""), "updatedAt": meta.get("updatedAt", ""),
        "productCount": meta.get("productCount", 0), "itemCount": meta.get("itemCount", 0),
        "priceTiers": [10000, 30000, 50000, 100000],
        "tabs": [{"key": t, "label": v.get("label", t), "desc": v.get("desc", ""), "basis": v.get("basis", ""),
                  "sourceUrl": v.get("sourceUrl", ""), "count": v.get("count", 0)}
                 for t, v in (mall.get("tabs") or {}).items()],
        "categories": meta.get("categories", []),
    }
    malls = [m for m in index.get("malls", []) if m.get("key") != key]
    after = next((i + 1 for i, m in enumerate(malls) if m.get("key") == SELF_MALLS[key][1]), len(malls))
    malls.insert(after, entry)
    if malls == index.get("malls"):
        return index
    index["malls"] = malls
    label = entry["label"]
    off = index.get("officialNote") or ""
    if off and label not in off:
        index["officialNote"] = off.replace("의 공식 서비스가 아니며", f"·{label}의 공식 서비스가 아니며", 1)
    exc = index.get("excludedNote") or ""
    if exc.startswith(f"{label}·"):
        index["excludedNote"] = exc[len(label) + 1:]
    if write:
        (DATA_ROOT / "data/index.json").write_text(json.dumps(index, ensure_ascii=False, separators=(",", ":")))
    return index


NAV = {"": "인기 랭킹", "total.html": "통합 랭킹", "compare/": "몰별 최저가 비교",
       "vs/": "인기상품 A vs B", "search.html": "상품 검색", "item/": "가격·순위 기록", "drops/": "오늘 가격 내린 상품", "weekly/": "주간 가격·순위 변동",
       "cvs/": "편의점 랭킹", "guide.html": "구매 가이드",
       "market-notes.html": "가격·순위 분석", "about.html": "서비스·데이터 출처",
       "privacy.html": "개인정보처리방침"}
OUTPUT = {}
LAST_MOD = {}
_DATA_CACHE = {}


def data(name):
    """data/{name}.json 을 한 번만 읽어 둔다(페이지 300장을 만들며 같은 파일을 되풀이해 읽지 않도록)."""
    if name not in _DATA_CACHE:
        obj = json.loads((DATA_ROOT / f"data/{name}.json").read_text())
        price_sanity.clean_mall(name, obj)
        _DATA_CACHE[name] = obj
    return _DATA_CACHE[name]


def num(value):
    try:
        return int(value or 0)
    except (TypeError, ValueError):
        return 0


CHICKEN_UNIT = 20000      # 🐔 치킨 환산 기준: 치킨 한 마리 2만 원


def money(p):
    price = num(p.get("price"))
    if price > 0:
        return f"{price:,}원"
    # 한샘 맞춤설계처럼 몰이 '9만원대/자'로만 보여 주는 상품은 그 표기를 그대로 쓴다.
    if p.get("metricText"):
        return str(p["metricText"])
    # 삼성닷컴 파워모션처럼 몰이 품절로 표시하고 가격 칸을 비워 둔 상품(2026-12-22 확인:
    # "현재 삼성닷컴에서 상품 정보 확인만 가능합니다")은 수집 실패가 아니라 몰에 가격이 없는 것이다.
    if is_sold_out(p):
        return SOLD_OUT_LABEL
    return "가격 정보 없음"


SOLD_OUT_LABEL = "품절 · 판매처에 가격 없음"


def is_sold_out(p):
    flags = (p.get("flags") or []) if isinstance(p, dict) else []
    return any("품절" in str(x) for x in flags)


def chicken_label(p):
    """2만 원 이상 상품만 '치킨 약 N마리'. 차량(판매 대수)은 환산하지 않는다."""
    if p.get("type") == "vehicle":
        return ""
    n = num(p.get("price")) // CHICKEN_UNIT
    return f"치킨 약 {n:,}마리" if n >= 1 else ""


def chicken_pill(p):
    """홈 '오늘 몰별 1위' 한 줄에 붙는 치킨 환산 배지."""
    label = chicken_label(p)
    return f' <i class="chicken">{escape(label)}</i>' if label else ""


def value_label(p):
    """차량처럼 가격 대신 판매 대수를 보여 주는 상품은 그 지표를 쓴다."""
    if p.get("metricText") and (p.get("type") == "vehicle" or num(p.get("price")) <= 0):
        return str(p["metricText"])
    return money(p)


def mall_badge(key):
    """사진을 못 불러왔을 때 쓰는 몰 아이콘(이모지)."""
    try:
        emoji = str(data(key).get("emoji") or "")
    except (OSError, ValueError):
        emoji = ""
    return emoji or "🛍️"


def image_url(value):
    """https 사진 주소만 통과시킨다(빈 값·http·깨진 주소는 빈 문자열)."""
    url = str(value or "")
    parts = urlsplit(url)
    return url if parts.scheme == "https" and parts.hostname else ""


def thumb_html(image, label, *, emoji="🛍️", kind="", rank=None, eager=False):
    """상품 사진 한 칸.

    몰 CDN 사진을 그대로 쓴다. referrer 를 보내지 않고(referrerpolicy=no-referrer),
    화면 밖 사진은 게으르게 불러온다(lazy). 사진이 없거나 막혀 못 불러오면 깨진
    아이콘 대신 몰 이모지 자리표시가 그 자리에 남는다(레이아웃이 흔들리지 않음).
    """
    url = image_url(image)
    cls = "rk-thumb" + (f" {kind}" if kind else "") + ("" if url else " rk-thumb--empty")
    pieces = []
    if url:
        loading = "eager" if eager else "lazy"
        pieces.append(
            f'<img src="{escape(url)}" alt="{escape(short(str(label or "상품"), 80))}" '
            f'loading="{loading}" decoding="async" referrerpolicy="no-referrer" '
            "onerror=\"this.parentNode.classList.add('rk-thumb--empty');this.remove()\">")
    if rank:
        pieces.append(f'<span class="rk-rank-badge">{escape(str(rank))}</span>')
    pieces.append(f'<span class="rk-thumb-fb" aria-hidden="true">{emoji or "🛍️"}</span>')
    return f'<span class="{cls}">{"".join(pieces)}</span>'


def stock_url(p):
    """몰 자료에 '품절' 표시가 있으면 OutOfStock, 아니면 InStock(랭킹에 판매 중으로 오른 상품)."""
    flags = (p.get("flags") or []) if isinstance(p, dict) else []
    sold = any("품절" in str(x) for x in flags)
    return "https://schema.org/OutOfStock" if sold else "https://schema.org/InStock"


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
        offer["availability"] = stock_url(p)
    node["offers"] = offer
    return node


def date_label(updated_at):
    """'2026-12-14T08:03:24+09:00' → '12월 14일' (제목에 넣어 최신성을 보여 준다)."""
    m = re.match(r"\d{4}-(\d{2})-(\d{2})", str(updated_at or ""))
    return f"{int(m.group(1))}월 {int(m.group(2))}일" if m else ""


def title_date(updated_at):
    """'2026-12-19T08:05:57+09:00' → '2026년 12월 19일'. 몰 페이지 제목에 연도·월·일을 넣는다(매일 자동 갱신)."""
    m = re.match(r"(\d{4})-(\d{2})-(\d{2})", str(updated_at or ""))
    return f"{m.group(1)}년 {int(m.group(2))}월 {int(m.group(3))}일" if m else ""


def title_month(updated_at):
    """'2026-12-19T…' → '2026년 12월'. 홈·통합 랭킹 제목용."""
    m = re.match(r"(\d{4})-(\d{2})", str(updated_at or ""))
    return f"{m.group(1)}년 {int(m.group(2))}월" if m else ""


def kst_now():
    return datetime.now(KST)


def iso_dt(text):
    """'2026-12-16T08:06:05+09:00' → KST aware datetime(없거나 깨졌으면 None)."""
    try:
        dt = datetime.fromisoformat(str(text))
    except (TypeError, ValueError):
        return None
    return dt if dt.tzinfo else dt.replace(tzinfo=KST)


def freshness(now=None):
    """몰별 마지막 수집 시각과 지연 여부(36시간 기준).

    data/{몰}.json 의 meta.updatedAt 을 그대로 믿고, 없으면 지연 판정을 하지
    않는다(모르는 것을 '오래됐다'고 쓰지 않는다).
    """
    now = now or kst_now()
    out = {}
    for key in MALLS:
        try:
            meta = data(key).get("meta") or {}
        except (OSError, ValueError):
            meta = {}
        dt = iso_dt(meta.get("updatedAt"))
        hours = (now - dt).total_seconds() / 3600 if dt else None
        out[key] = {
            "hours": hours,
            "stale": hours is not None and hours > STALE_HOURS,
            "day": dt.date().isoformat() if dt else "",
            "label": meta.get("updatedLabel") or "",
        }
    return out


def stale_badge_html(fr, *, short=False):
    """36시간 넘게 갱신되지 않은 몰에만 불는 배지."""
    if not fr or not fr["stale"]:
        return ""
    hours = int(fr["hours"])
    if short:
        return f'<span class="stale-badge is-short" title="마지막 수집 {fr["day"]}">⏰ 어제 기준</span>'
    return (f'<p class="stale-badge" role="status">⏰ 어제 기준 — 이 몰은 마지막 수집이 {fr["day"]}'
            f' ({hours // 24}일 {hours % 24}시간 전)이라 직전 랭킹을 보여 줍니다. 다음 수집이 되면 자동으로 사라집니다.</p>')


def move_html(item, delta=None, prev_rank=None):
    """전일 대비 순위 변동(▲3·▼2·NEW). 비교 기준이 없으면 아무것도 그리지 않는다.

    delta 는 몰 데이터의 값이 우선이고, 없으면 data/rising.json의 전일 대비(d),
    그것도 없으면 이 사이트가 쌓은 어제 순위(prev_rank)와 비교한다.
    """
    if delta is None:
        delta = item.get("delta")
    if not (isinstance(delta, (int, float)) and not isinstance(delta, bool)):
        delta = None
        if prev_rank and item.get("rank"):
            diff = int(prev_rank) - int(item["rank"])
            if diff != 0:
                delta = diff
    if delta:
        up = delta > 0
        return (f'<span class="rk-move {"up" if up else "down"}" title="전일 대비 순위">'
                f'{"▲" if up else "▼"}{abs(int(delta))}</span>')
    if "NEW" in (item.get("badges") or []):
        return '<span class="rk-move new" title="전일 랭킹에 없던 상품">NEW</span>'
    return ""


def slugify_id(pid):
    return re.sub(r"[^0-9A-Za-z_-]+", "-", str(pid)).strip("-") or "x"


def price_history(key):
    path = DATA_ROOT / f"data/price-history/{key}.json"
    if not path.exists():
        return None
    try:
        obj = json.loads(path.read_text())
    except (OSError, ValueError):
        return None
    price_sanity.clean_history(key, obj)
    return obj


_OBS_CACHE = {}


def price_obs(key, pid):
    """data/price-history 에서 상품 하나의 실제 관측가 [(날짜, 가격), …]. 없으면 []."""
    if key not in _OBS_CACHE:
        hist = price_history(key) or {}
        days = [str(x)[:10] for x in (hist.get("days") or [])]
        table = {}
        for sid, values in (hist.get("series") or {}).items():
            table[str(sid)] = [(days[i], int(v)) for i, v in enumerate(values or [])
                               if i < len(days) and isinstance(v, (int, float))
                               and not isinstance(v, bool) and v > 0]
        _OBS_CACHE[key] = table
    return _OBS_CACHE[key].get(str(pid)) or []


VERDICT_WORD = {"cheap": "싸요", "normal": "보통", "pricey": "비싸요"}


def verdict(obs, shown_price=None):
    """기록한 가격으로 내리는 한 줄 판정(싸요 / 보통 / 비싸요).

    기록이 12월 5일부터라 '120일 최저가' 같은 표현은 쓰지 않고 '기록 중 최저'라고 쓴다.
    기록 2일 미만이거나, 화면에 보이는 가격이 마지막 기록과 다르면(오늘 기록이 아직 없음)
    판정하지 않는다(None). 기준은 data/deal-signals.json 과 같다(평균보다 2% 싸면 싸요, 5% 비싸면 비싸요).
    """
    if len(obs) < build_deal_signals.MIN_OBS_FOR_VERDICT:
        return None
    vals = [v for _, v in obs]
    lo, hi, cur, n = min(vals), max(vals), vals[-1], len(vals)
    if shown_price and int(shown_price) != cur:
        return None
    avg = round(sum(vals) / n)
    pct = (cur - avg) / avg * 100 if avg else 0.0
    p = round(abs(pct))
    out = {"n": n, "lo": lo, "hi": hi, "cur": cur, "avg": avg, "pct": pct, "since": obs[0][0],
           "lowest": False}
    if lo == hi:
        out.update(level="normal", text=f"기록한 {n}일 동안 가격이 그대로예요")
    elif cur <= lo:
        out.update(level="cheap", lowest=True, text="지금이 기록 중 최저가예요")
    elif cur <= avg * (1 - build_deal_signals.CHEAP_MARGIN):
        out.update(level="cheap", text=f"최근 기록 {n}일 평균보다 {p}% 싸요")
    elif cur >= avg * (1 + build_deal_signals.WARN_MARGIN):
        out.update(level="pricey", text=f"최근 기록 {n}일 평균보다 {p}% 비싸요")
    elif p == 0:
        out.update(level="normal", text=f"최근 기록 {n}일 평균과 같아요")
    else:
        out.update(level="normal", text=f"최근 기록 {n}일 평균보다 {p}% {'싸요' if pct < 0 else '비싸요'}")
    out["word"] = VERDICT_WORD[out["level"]]
    return out


def md_day(iso):
    """'2026-12-14' → '12월 14일'."""
    try:
        _, m, d = str(iso)[:10].split("-")
        return f"{int(m)}월 {int(d)}일"
    except ValueError:
        return str(iso)


BUY_MIN_DAYS = 7
BUY_FEW_CHEAPER = 0.2   # 지금보다 쌌던 날이 기록의 이 비율 미만이면 '기다려 볼 만'이라고 하지 않는다   # 이보다 기록이 짧으면 '살까 기다릴까'는 판단을 미룬다(가격 패턴을 말하기엔 짧음)


def buy_advice(obs, judge):
    """상품 기록 페이지의 '지금 사도 될까?' 칸에 쓸 판단.

    기록한 표시가(obs)만 쓴다. 기록이 12월 5일부터라 '3개월 최저' 같은 말은 쓰지 않고,
    앞으로 내려갈지는 예측하지 않는다. 판정 낱말(싸요/보통/비싸요)은 verdict()와 같은 기준을 따른다.
    """
    vals = [v for _, v in obs]
    n = len(vals)
    if n < 2:
        return None
    cur, lo, hi = vals[-1], min(vals), max(vals)
    lo_day = md_day(next(d for d, v in obs if v == lo))
    cheaper_days = sum(1 for v in vals[:-1] if v < cur)
    streak = 1   # 지금 가격이 끝에서부터 며칠째 이어지는지
    while streak < n and vals[-1 - streak] == cur:
        streak += 1
    streak_note = (f" 다만 지금 가격이 {streak}일째 이어지고 있어서, 다시 내려갈지는 알 수 없어요."
                   if streak >= BUY_MIN_DAYS else "")
    changes = [obs[i][0] for i in range(1, n) if vals[i] != vals[i - 1]]
    facts = [f"기록 {n}일"]
    if changes:
        facts.append(f"가격이 바뀐 날 {len(changes)}번")
        facts.append(f"마지막 변동 {md_day(changes[-1])}")
    else:
        facts.append("가격 변동 없음")
    out = {"facts": " · ".join(facts), "since": md_day(obs[0][0])}
    if not judge:
        out.update(action="hold", head="판단을 쉬어요",
                   text="오늘 보이는 가격이 아직 기록에 들어가지 않아 판정하지 않았어요. 내일 아침 갱신 뒤 다시 확인해 주세요.")
        return out
    if n < BUY_MIN_DAYS:
        out.update(action="hold", head="아직 판단하기 일러요",
                   text=f"기록이 {n}일뿐이라 가격이 자주 바뀌는 상품인지 아직 알 수 없어요. 기록이 {BUY_MIN_DAYS}일 쌓이면 판단해 드려요.")
        return out
    if lo == hi:
        out.update(action="any", head="기다려도 내려간다는 기록은 없어요",
                   text=f"{n}일 동안 {won(cur)} 그대로였어요. 기록 중 더 싼 날이 없었으니, 기다린다고 싸진다는 근거는 아직 없어요.")
    elif judge["lowest"]:
        same = sum(1 for v in vals if v == lo)
        out.update(action="buy", head="지금 사기 좋아요",
                   text=f"지금 {won(cur)}은 기록 중 최저가예요. 기록한 {n}일 중 {same}일이 이 가격이었고, "
                        f"가장 비쌀 때({won(hi)})보다 {won(hi - cur)} 싸요.")
    elif judge["level"] == "cheap":
        near = (cur - lo) < cur * 0.01   # 최저와 1% 안쪽이면 '거의 같아요'
        out.update(action="buy", head="지금 사기 좋은 편이에요",
                   text=(f"{judge['text']}. 기록 중 최저({lo_day} {won(lo)})와 거의 같아요." if near else
                         f"{judge['text']}. 다만 기록 중 최저는 {lo_day}의 {won(lo)}으로 지금보다 {won(cur - lo)} 쌌어요."))
    elif judge["level"] == "pricey":
        out.update(action="wait", head="급하지 않으면 기다려 보세요",
                   text=f"{judge['text']}. 기록한 {n}일 중 {cheaper_days}일은 지금보다 쌌고, "
                        f"가장 쌀 때는 {lo_day}의 {won(lo)}이었어요.{streak_note}")
    elif cheaper_days == 0:
        out.update(action="ok", head="지금 사도 무난해요",
                   text=f"{judge['text']}. 기록 중 지금보다 싼 날은 없었어요.")
    elif cheaper_days < (n - 1) * BUY_FEW_CHEAPER:
        # 더 쌌던 날이 드물면(기록의 20% 미만) 기다리라고 하지 않는다.
        out.update(action="ok", head="지금 사도 무난해요",
                   text=f"{judge['text']}. 기록한 {n}일 중 지금보다 쌌던 날은 {cheaper_days}일뿐이에요"
                        f"(가장 쌀 때 {lo_day} {won(lo)}).")
    else:
        out.update(action="lean", head="급하지 않으면 기다려 볼 만해요",
                   text=f"{judge['text']}. 기록한 {n}일 중 {cheaper_days}일은 지금보다 쌌고, "
                        f"가장 쌀 때는 {lo_day}의 {won(lo)}이었어요.{streak_note}")
    return out


BUY_CLASS = {"buy": "is-cheap", "ok": "is-cheap", "wait": "is-pricey", "lean": "is-normal", "any": "is-normal",
             "hold": "is-normal"}
BUY_WORD = {"buy": "사도 좋아요", "ok": "사도 무난", "wait": "기다려 보기", "lean": "기다려 볼 만",
            "any": "언제 사도 비슷", "hold": "판단 보류"}


def buy_advice_html(a):
    """'지금 사도 될까?' 칸. 판단이 없으면 빈 문자열."""
    if not a:
        return ""
    return (f'<div class="rk-buy" role="note" aria-label="지금 사도 될까?">'
            f'<p class="rk-buy-q">지금 사도 될까?</p>'
            f'<p class="rk-verdict {BUY_CLASS[a["action"]]}"><b>{BUY_WORD[a["action"]]}</b> '
            f'<span>{escape(a["head"])}</span></p>'
            f'<p class="rk-buy-why">{escape(a["text"])}</p>'
            f'<p class="rk-buy-facts">{escape(a["facts"])}</p>'
            f'<p class="rk-buy-note">랭킹킹이 {escape(a["since"])}부터 매일 아침 본 표시가 기록만으로 낸 참고 판단이에요. '
            '쿠폰·카드 할인과 앞으로의 행사 일정은 반영하지 않아요.</p></div>')


def verdict_html(v, *, short=False):
    """판정 한 줄. short 는 목록 카드용(판정 낱말 + 짧은 이유)."""
    if not v:
        return ""
    return (f'<span class="rk-verdict is-{v["level"]}"><b>{v["word"]}</b> '
            f'<span>{escape(v["text"])}</span></span>')


def fresh_html(updated_at):
    """카드마다 붙이는 신선도 표시. 정적 HTML이라 날짜와 시각을 쓰고,
    fresh.js 가 보는 날짜에 맞춰 '오늘 아침 8:06 기준'처럼 바꿔 준다."""
    dt = iso_dt(updated_at)
    if not dt:
        return ""
    dt = dt.astimezone(KST)
    return (f'<time class="rk-fresh" datetime="{dt.isoformat()}">'
            f'{dt.month}월 {dt.day}일 {dt.hour}:{dt.minute:02d} 기준</time>')


def mall_updated(key):
    try:
        return (data(key).get("meta") or {}).get("updatedAt") or ""
    except (OSError, ValueError):
        return ""


def short_won(v):
    """245만원·1,000원 — 맨 위 한 줄처럼 크게 보여 줄 때."""
    v = int(v)
    if v >= 10000 and v % 10000 == 0:
        return f"{v // 10000:,}만원"
    if v >= 100000:
        return f"{v / 10000:,.1f}".rstrip("0").rstrip(".") + "만원"
    return f"{v:,}원"


def rank_history_path(key):
    return ROOT / "data" / RANK_HIST / f"{key}.json"


def rank_history(key):
    path = rank_history_path(key)
    if not path.exists():
        return {"version": 1, "mall": key, "days": [], "ranks": {}}
    try:
        hist = json.loads(path.read_text())
    except (OSError, ValueError):
        return {"version": 1, "mall": key, "days": [], "ranks": {}}
    hist.setdefault("days", [])
    hist.setdefault("ranks", {})
    return hist


def record_ranks():
    """오늘 몰별 랭킹을 data/rank-history/{몰}.json 에 날짜별로 남긴다.

    지금까지는 가격만 쌓였고 순위 기록은 없었으므로, 이 빌드부터 쌓아
    상품별 페이지의 '날짜별 순위' 열이 채워지게 한다(지어낸 과거 순위는 만들지 않는다).
    같은 날 재실행하면 그날 순위만 덮어쓴다.
    """
    today = kst_now().date().isoformat()
    folder = ROOT / "data" / RANK_HIST
    folder.mkdir(parents=True, exist_ok=True)
    written = 0
    for key in MALLS:
        try:
            mall = data(key)
        except (OSError, ValueError):
            continue
        best = {}
        for tab in (mall.get("tabs") or {}).values():
            for it in tab.get("items") or []:
                rank = num(it.get("rank"))
                pid = str(it.get("id"))
                if rank > 0 and (pid not in best or rank < best[pid]):
                    best[pid] = rank
        if not best:
            continue
        hist = rank_history(key)
        if today not in hist["days"]:
            hist["days"].append(today)
        hist["days"] = sorted(set(hist["days"]))[-RANK_KEEP_DAYS:]
        keep = set(hist["days"])
        for pid, rank in best.items():
            hist["ranks"].setdefault(pid, {})[today] = rank
        for pid in list(hist["ranks"]):
            rows = {d: r for d, r in hist["ranks"][pid].items() if d in keep}
            if rows:
                hist["ranks"][pid] = rows
            else:
                del hist["ranks"][pid]
        rank_history_path(key).write_text(
            json.dumps(hist, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        record_tab_ranks(key, mall, today)
        written += 1
    return written


def rank_tabs_path(key):
    return ROOT / "data" / RANK_TABS / f"{key}.json"


def rank_tabs(key):
    """탭별 일별 순위 {days, tabs: {탭: {상품ID: {날짜: 순위}}}}. 없거나 깨졌으면 빈 기록."""
    path = rank_tabs_path(key)
    empty = {"version": 1, "mall": key, "days": [], "tabs": {}}
    if not path.exists():
        return empty
    try:
        hist = json.loads(path.read_text())
    except (OSError, ValueError):
        return empty
    hist.setdefault("days", [])
    hist.setdefault("tabs", {})
    return hist


def record_tab_ranks(key, mall, today):
    """오늘 탭별 순위를 data/rank-history-tabs/{몰}.json 에 남긴다(급상승을 '같은 랭킹 기준'으로 비교하려고).

    몰 전체 기록(rank-history)은 탭 중 가장 높은 순위라, 탭이 여럿인 몰(다이소·무신사 등)은
    어제와 오늘이 다른 탭 순위일 수 있다. 여기서는 탭마다 따로 짧게(RANK_TABS_KEEP_DAYS일) 보관한다.
    """
    hist = rank_tabs(key)
    if today not in hist["days"]:
        hist["days"].append(today)
    hist["days"] = sorted(set(hist["days"]))[-RANK_TABS_KEEP_DAYS:]
    keep = set(hist["days"])
    for tab_key, tab in (mall.get("tabs") or {}).items():
        rows = hist["tabs"].setdefault(tab_key, {})
        for pid in list(rows):              # 같은 날 재실행이면 그날 값은 새로 쓴다
            rows[pid].pop(today, None)
        for it in tab.get("items") or []:
            rank = num(it.get("rank"))
            if rank > 0:
                rows.setdefault(str(it.get("id")), {})[today] = rank
    for tab_key in list(hist["tabs"]):
        rows = hist["tabs"][tab_key]
        for pid in list(rows):
            kept = {d: r for d, r in rows[pid].items() if d in keep}
            if kept:
                rows[pid] = kept
            else:
                del rows[pid]
        if not rows:
            del hist["tabs"][tab_key]
    path = rank_tabs_path(key)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(hist, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


def _prev_rank_day(days, day):
    """day 바로 전 기록일. 없거나 RISING_MAX_GAP_DAYS 보다 오래됐으면 None."""
    prevs = [d for d in days or [] if d < day]
    if not prevs:
        return None
    prev = max(prevs)
    try:
        gap = (date.fromisoformat(day) - date.fromisoformat(prev)).days
    except ValueError:
        return None
    return prev if gap <= RISING_MAX_GAP_DAYS else None


def _rising_item(key, mall, tab_key, it, prev, d):
    """data/rising.json 한 줄(수집기가 쓰는 짧은 키 그대로)."""
    p = (mall.get("products") or {}).get(str(it.get("id"))) or {}
    tab = mall["tabs"][tab_key]
    return {"m": key, "ml": mall.get("label") or key, "i": str(it.get("id")), "n": p.get("name") or "",
            "p": num(p.get("price")), "im": p.get("image") or "", "br": p.get("brand") or "",
            "r": p.get("rating") or 0, "rv": num(p.get("reviews")), "dr": num(p.get("discountRate")),
            "bp": num(p.get("basePrice")), "f": list(p.get("flags") or [])[:3],
            "ct": p.get("categoryText") or "", "k": p.get("type") or "",
            "mx": p.get("metricText") or "", "mxl": p.get("metricLabel") or "",
            "t": tab_key, "tl": tab.get("label") or tab_key, "rk": num(it.get("rank")), "d": int(d),
            "prev": int(prev), "src": "rank-history"}


def _mall_rises(key, mall, day):
    """한 몰의 전일 대비 상승 상품. 비교할 전일 기록이 없으면 None(그 몰은 손대지 않는다).

    같은 탭의 어제 순위와 비교한다. 탭별 기록(rank-history-tabs)이 우선이고, 탭이 하나뿐인 몰은
    몰 전체 기록(rank-history)도 같은 랭킹이므로 그것으로 비교한다. 어제 목록에 없던 상품(신규 진입)은 뺀다.
    """
    tabs_hist = rank_tabs(key)
    flat = rank_history(key)
    single = len(mall.get("tabs") or {}) == 1
    best, usable = {}, False
    for tab_key, tab in (mall.get("tabs") or {}).items():
        if tab_key in RISING_SKIP_TABS:
            continue
        items = tab.get("items") or []
        prev_day = _prev_rank_day(tabs_hist.get("days"), day)
        ranks = tabs_hist["tabs"].get(tab_key) or {}
        if prev_day and not any(prev_day in r for r in ranks.values()):
            prev_day = None                 # 그날 이 탭은 기록되지 않았다
        if single:                          # 탭이 하나면 몰 전체 기록도 같은 랭킹이다. 더 최근 기록을 쓴다.
            flat_day = _prev_rank_day(flat.get("days"), day)
            if flat_day and (not prev_day or flat_day > prev_day):
                prev_day, ranks = flat_day, flat.get("ranks") or {}
        if not prev_day:
            continue
        usable = True
        need = max(2, math.ceil(len(items) * RISING_MIN_PCT))
        for it in items:
            rank, pid = num(it.get("rank")), str(it.get("id"))
            if not 0 < rank <= RISING_MAX_RANK:
                continue
            prev = num((ranks.get(pid) or {}).get(prev_day))
            if prev <= 0 or prev - rank < need:
                continue
            if not ((mall.get("products") or {}).get(pid) or {}).get("name"):
                continue
            score = (prev - rank) / max(len(items), 1)
            if pid in best and best[pid][0] >= score:
                continue
            best[pid] = (score, _rising_item(key, mall, tab_key, it, prev, prev - rank))
    return list(best.values()) if usable else None


def mix_rising():
    """data/rising.json 의 급상승을 모든 몰로 넓힌다(수집기가 전일 대비를 화해만 보내 주므로).

    - 오늘(rising.json 의 date) 수집된 몰마다, 이 사이트가 쌓은 순위 기록으로 같은 탭의 어제 순위와 비교한다.
    - 비교할 수 없는 몰(오늘 수집 실패·기록 없음·자동차 판매순위)은 수집기가 준 값이 있으면 그대로 둔다.
    - 순서는 목록 길이 대비 상승폭 순으로, 몰마다 1등부터 번갈아(1라운드: 몰별 최고, 2라운드: 몰별 두 번째 …),
      한 몰 RISING_MALL_CAP 개·전체 RISING_TOTAL_CAP 개까지.
    - 수집기 원본은 srcItems 에 남겨 같은 날 다시 빌드해도 결과가 같다.
    """
    path = DATA_ROOT / "data/rising.json"
    try:
        rising = json.loads(path.read_text())
    except (OSError, ValueError):
        return []
    day = str(rising.get("date") or "")[:10]
    if not day:
        return []
    if rising.get("srcDate") == day and isinstance(rising.get("srcItems"), list):
        base = rising["srcItems"]
    else:
        base = [x for x in rising.get("items") or [] if x.get("src") != "rank-history"]
    pool, done = [], set()
    for key in MALLS:
        try:
            mall = data(key)
        except (OSError, ValueError):
            continue
        if str((mall.get("meta") or {}).get("updatedAt") or "")[:10] != day:
            continue                        # 오늘 수집되지 않은 몰은 어제와 같은 목록이라 비교하지 않는다
        if any(p.get("type") == "vehicle" for p in (mall.get("products") or {}).values()):
            continue                        # 자동차 월간 판매순위는 전일 비교 대상이 아니다
        found = _mall_rises(key, mall, day)
        if found is None:
            continue
        done.add(key)
        pool += found
    for x in base:
        if x.get("m") in done or not isinstance(x.get("d"), (int, float)) or x["d"] <= 0:
            continue
        try:
            size = len(data(x["m"])["tabs"][x.get("t")]["items"]) or 50
        except (OSError, ValueError, KeyError, TypeError):
            size = 50
        pool.append((x["d"] / size, x))
    pool.sort(key=lambda sx: (-sx[0], sx[1].get("rk") or 999))
    count, ranked = {}, []
    for _, x in pool:
        n = count.get(x["m"], 0)
        if n >= RISING_MALL_CAP:
            continue
        count[x["m"]] = n + 1
        ranked.append((n, x))
    ranked.sort(key=lambda nx: nx[0])     # 안정 정렬: 같은 라운드 안에서는 상승폭 순 그대로
    items = [x for _, x in ranked][:RISING_TOTAL_CAP]
    if not done:
        return []
    rising["items"] = items
    rising["hasDelta"] = bool(items) or bool(rising.get("hasDelta"))
    rising["srcDate"] = day
    rising["srcItems"] = base
    rising["mixedMalls"] = sorted(done)
    path.write_text(json.dumps(rising, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    _DATA_CACHE.pop("rising", None)
    return items


def won(v):
    return f"{int(v):,}원"


def spark_svg(obs, name):
    """관측 가격을 인라인 SVG 선그래프로 그린다(외부 라이브러리·이미지 없음)."""
    prices = [v for _, v in obs]
    lo, hi = min(prices), max(prices)
    span = (hi - lo) or 1
    width, height = 720, 220
    # 왼쪽 여백은 가격 글자 길이에 맞춘다(13px 글꼴: 숫자 약 8.5, 쉼표 4.5, '원' 13).
    label_w = max(sum(4.5 if ch == "," else 8.5 if ch.isdigit() else 13 for ch in won(v)) for v in (lo, hi))
    left, right, top, bottom = max(58, math.ceil(label_w) + 14), 18, 18, 42

    def px(i):
        n = len(obs)
        return left + (width - left - right) * (i / (n - 1) if n > 1 else 0.5)

    def py(v):
        return height - bottom - (height - top - bottom) * ((v - lo) / span)

    pts = " ".join(f"{px(i):.1f},{py(v):.1f}" for i, (_, v) in enumerate(obs))
    area = (f"{px(0):.1f},{height - bottom:.1f} " + pts + f" {px(len(obs) - 1):.1f},{height - bottom:.1f}")
    dots = "".join(f'<circle cx="{px(i):.1f}" cy="{py(v):.1f}" r="2.6" fill="#2548bb"/>'
                   for i, (_, v) in enumerate(obs)) if len(obs) <= 60 else ""
    first_day, last_day = obs[0][0], obs[-1][0]
    label = f"{name} 관측 가격 {len(obs)}일 추이, 최저 {won(lo)}, 최고 {won(hi)}, 최근 {won(obs[-1][1])}"
    return (
        f'<svg class="price-chart" viewBox="0 0 {width} {height}" role="img" aria-label="{escape(label)}" '
        f'preserveAspectRatio="xMidYMid meet">'
        f'<rect x="0" y="0" width="{width}" height="{height}" fill="#ffffff"/>'
        f'<line x1="{left}" y1="{py(hi):.1f}" x2="{width - right}" y2="{py(hi):.1f}" stroke="#e6e9f2"/>'
        f'<line x1="{left}" y1="{py(lo):.1f}" x2="{width - right}" y2="{py(lo):.1f}" stroke="#e6e9f2"/>'
        f'<polygon points="{area}" fill="#eef2ff"/>'
        f'<polyline points="{pts}" fill="none" stroke="#2548bb" stroke-width="2.5" '
        f'stroke-linejoin="round" stroke-linecap="round"/>'
        f'{dots}'
        f'<text x="{left - 8}" y="{py(hi) + 4:.1f}" text-anchor="end" font-size="13" fill="#5b6070">{escape(won(hi))}</text>'
        f'<text x="{left - 8}" y="{py(lo) + 4:.1f}" text-anchor="end" font-size="13" fill="#5b6070">{escape(won(lo))}</text>'
        f'<text x="{left}" y="{height - 14}" font-size="13" fill="#5b6070">{escape(first_day)}</text>'
        f'<text x="{width - right}" y="{height - 14}" text-anchor="end" font-size="13" fill="#5b6070">{escape(last_day)}</text>'
        '</svg>'
    )


def site_url(path):
    """사이트 안 주소. 한글 파일 이름(item/…-슈가로로-스파클링.html)은 %인코딩해 쓴다(영문 경로는 그대로)."""
    return BASE + quote(path, safe="/#")


def link(path, title):
    return f'<a href="{escape(site_url(path))}">{escape(title)}</a>'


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


def page(path, title, description, content, *, ranking=False, jsonld="", image=None, image_alt=None,
         noindex=False):
    canonical = site_url(path)
    og_image = image or OG_IMAGE
    og_alt = image_alt or OG_IMAGE_ALT
    nav = " ".join(link(url, label) for url, label in NAV.items() if url != path)
    extra_css = f'\n  <link rel="stylesheet" href="{BASE}malls/rankings.css?v=14">' if ranking else ""
    body_class = ' class="mall-ranking"' if ranking else ""
    heading = "" if ranking else f"\n    <h1>{escape(title.split(' | ')[0])}</h1>"
    ld_block = f"\n  {jsonld}" if jsonld else ""
    robots = '\n  <meta name="robots" content="noindex, follow">' if noindex else ""
    fresh_js = f'\n  <script src="{BASE}fresh.js?v=1" defer></script>' if 'class="rk-fresh"' in content else ""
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
  <link rel="canonical" href="{canonical}">{robots}
  <link rel="alternate" type="application/rss+xml" title="랭킹킹 RSS" href="{BASE}{RSS_PATH}">
  <link rel="stylesheet" href="{BASE}editorial.css?v=2">{extra_css}{ld_block}
</head>
<body{body_class}>
  <header>{link("", "← 랭킹킹 홈")}</header>
  <main>{heading}
    {content}
  </main>
  {SHARE_BAR}
  <footer><nav aria-label="랭킹킹 안내">{nav}</nav>
    <nav aria-label="사이트 운영 정보" class="site-trust"><a href="/about.html">사이트 소개</a> · <a href="/privacy.html">개인정보처리방침</a> · <a href="/terms.html">이용약관</a> · <a href="/contact.html">문의</a></nav>
  </footer>
  <script src="{BASE}visit.js?v=4" defer></script>
  <script src="{BASE}share.js?v=3" defer></script>{fresh_js}
  <script src="{BASE}boost.js?v=1" defer></script>
</body>
</html>
"""


# 카카오톡 공유: 카카오 JavaScript 키가 저장소에 없어 카카오 SDK 대신 기기 공유 시트(Web Share API)를 연다.
# 휴대폰에서는 공유 목록에 카카오톡이 뜨고, 공유 시트가 없는 PC에서는 링크를 복사해 붙여 넣게 한다(share.js).
SHARE_BAR = ('<div class="rk-share" data-rk-share>'
             '<button type="button" class="rk-share-btn rk-share-kakao" data-share>공유하기</button>'
             '<button type="button" class="rk-share-btn" data-copy>🔗 링크 복사</button>'
             '<span class="rk-share-msg" role="status" aria-live="polite"></span></div>')

ROW_LINKS = {}


def build_row_links():
    ROW_LINKS.clear()
    for m in ITEM_MADE:
        ROW_LINKS.setdefault((m["m"], str(m["id"])), []).append((m["path"], "가격·순위 기록"))
    for g in COMPARE_MADE:
        for k in g.get("keys") or []:
            ROW_LINKS.setdefault((k[0], str(k[1])), []).append((g["path"], "몰별 최저가 비교"))
    return len(ROW_LINKS)


def item_row(key, mall, tab_key, item, ranked=True, delta=None, prev_rank=None):
    p = mall["products"][item["id"]]
    rank = int(item["rank"])
    url = app_url(key, tab_key, p["id"])
    official_text = "차종 정보 보기" if p.get("type") == "vehicle" else "판매처 보기"
    official = source(p["productUrl"], official_text) if p.get("productUrl") else ""
    extra_links = [link(path, label) for path, label in ROW_LINKS.get((key, str(p["id"])), [])]
    if extra_links:
        official = " · ".join(([official] if official else []) + extra_links)
    row_class = "ranking-row has-thumb is-leading" if rank <= 3 else "ranking-row has-thumb"
    thumb = thumb_html(p.get("image"), p["name"], emoji=mall_badge(key), kind="rk-thumb--sm", eager=rank <= 3)
    judge = ""
    if p.get("type") != "vehicle" and num(p.get("price")) > 0:
        judge = verdict_html(verdict(price_obs(key, p["id"]), num(p.get("price"))), short=True)
    fresh = fresh_html(mall_updated(key))
    extra = ""
    if p.get("type") == "vehicle" and p.get("metricLabel"):
        extra = f' <span class="ranking-metric">{escape(p["metricLabel"])}</span>'
    code = str((p.get("extra") or {}).get("품번") or "").strip()
    if code:
        # 다이소몰·유니클로 품번을 본문 글자로 노출한다('품번' 롱테일 검색용). 데이터에 있는 값만 쓴다.
        extra += f' <span class="ranking-code">품번 {escape(code)}</span>'
    if p.get("originalPrice"):
        # 아마존 US·JP: 현지 통화 가격과 적용 환율을 함께 보여 원화 환산가임을 투명하게 표시한다.
        extra += (f'<div class="ranking-orig">현지 {escape(str(p["originalPrice"]))}'
                  + (f' · {escape(str(p["fxRateText"]))}' if p.get("fxRateText") else "")
                  + ' · 관세·배송비 별도</div>')
    return (
        f'<li class="{row_class}" value="{rank}">'
        f'<span class="ranking-number" aria-label="{rank}위">{rank}</span>'
        f'{thumb}'
        f'<div class="ranking-main"><a class="ranking-name" href="{url}">{escape(p["name"])}</a>'
        + (f'<div class="ranking-judge">{judge}</div>' if judge else "")
        + f'{fresh}</div>'
        f'<div class="ranking-detail">{move_html(item, delta, prev_rank)}<strong class="ranking-price">{value_label(p)}</strong>{extra}'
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


def vehicle_rows():
    """기아·현대자동차가 공개한 월간 국내 판매 대수(도매 기준)를 한 표로 모은다."""
    rows = []
    for key in ("kia", "hyundai"):
        if key not in MALLS:
            continue
        try:
            mall = data(key)
        except (OSError, ValueError):
            continue
        month = (mall.get("meta") or {}).get("monthLabel") or ""
        for p in (mall.get("products") or {}).values():
            if p.get("type") != "vehicle":
                continue
            units = int(re.sub(r"[^0-9]", "", str(p.get("metricText") or "")) or 0)
            rows.append({"key": key, "label": mall["label"], "brand": p.get("brand") or mall["label"],
                         "name": p.get("name") or "", "units": units, "month": month,
                         "url": p.get("productUrl") or ""})
    rows.sort(key=lambda r: (-r["units"], r["name"]))
    return rows


def vehicle_compare_html(current_key):
    """기아·현대 두 브랜드만 있는 얇은 자동차 페이지를 비교 표으로 채운다."""
    rows = vehicle_rows()
    if len(rows) < 2:
        return ""
    month = next((r["month"] for r in rows if r["month"]), "")
    body = "".join(
        '<tr' + (' class="is-own"' if r["key"] == current_key else '') + '>'
        f'<td>{i}</td><td><a href="{BASE}malls/{r["key"]}.html">{escape(r["brand"])}</a></td>'
        f'<td>{escape(r["name"])}</td><td class="num">{r["units"]:,}대</td></tr>'
        for i, r in enumerate(rows, 1))
    total = {}
    for r in rows:
        total[r["brand"]] = total.get(r["brand"], 0) + r["units"]
    sums = " · ".join(f'{escape(b)} {u:,}대' for b, u in sorted(total.items(), key=lambda x: -x[1]))
    return (
        '<section class="ranking-section" id="cars-compare">'
        f'<h2>기아·현대 국내 판매 대수 비교 <small>({escape(month)} 기준)</small></h2>'
        '<p class="ranking-basis">두 브랜드가 보도자료에서 이름을 밝힌 차종만 공개해 목록이 짧습니다. '
        '그래서 차종을 따로 보여 주는 대신 두 브랜드를 한 표에 나란히 놓고 판매 대수로 비교합니다. '
        '숫자는 도매(공장 출고) 기준이라 실제 계약·출고와는 다를 수 있습니다.</p>'
        f'<p>모델명이 공개된 차종 합계 — {sums}</p>'
        '<div class="cmp-table"><table><thead><tr><th scope="col">순위</th><th scope="col">브랜드</th>'
        f'<th scope="col">차종</th><th scope="col">국내 판매</th></tr></thead><tbody>{body}</tbody></table></div>'
        f'<p>{link("malls/kia.html", "기아 국내 판매순위")} · {link("malls/hyundai.html", "현대 국내 판매순위")} · '
        f'{link("compare/", "몰별 최저가 비교")}</p></section>')


# 🧭 몰 페이지 → 지금 열린 시즌·예산별 선물 페이지로 가는 길(검색으로 몰 페이지에 온 사람이 한 번 더 둘러보게).
#    시즌은 SEASONS 기간 안일 때만 나오고, 기간이 끝나면 저절로 빠진다.
SEASON_LINK_LABELS = {
    "seollal": "🧧 설 선물 추천: 부모님·직장 상사·거래처별, 예산별",
    "newyear": "🌅 2027 새해 준비 랭킹: 다이어리·플래너·홈트",
    "christmas": "🎄 크리스마스 선물 랭킹",
}
SEASON_LINK_ORDER = ("seollal", "newyear", "christmas")
# 선물로 많이 사는 몰에만 예산별 선물 줄을 붙인다(자동차·가전·가구·패션 몰은 시즌 링크만).
GIFT_MALLS = ("kakao", "oliveyoung", "kurly", "emart", "costco", "nobrand", "hwahae", "aladin", "yes24", "muji")
GIFT_LEADS = {"kakao": "카카오톡 선물하기로 보낼 선물, 예산별로 고르기"}
GIFT_BUDGET_LINKS = (
    ("gift/under-10000.html", "1만원 이하"),
    ("gift/10000-30000.html", "3만원"),
    ("gift/30000-50000.html", "5만원"),
    ("gift/50000-100000.html", "10만원"),
)


def season_gift_links_html(key, day=None):
    """몰 페이지 첫 화면 아래에 붙는 '지금 많이 찾는 선물·시즌 랭킹' 칸. 보여 줄 것이 없으면 빈 문자열.
    자동차 판매 페이지(kia·hyundai)는 선물과 관계가 없어 넣지 않는다."""
    if key in ("kia", "hyundai"):
        return ""
    by_key = {cfg["key"]: cfg for cfg in SEASONS}
    seasons = [by_key[k] for k in SEASON_LINK_ORDER if k in by_key and season_active(by_key[k], day)]
    lines = []
    if seasons:
        lines.append('<p class="ranking-links">'
                     + " · ".join(link(cfg["path"], SEASON_LINK_LABELS.get(cfg["key"], cfg["name"])) for cfg in seasons)
                     + "</p>")
    if key in GIFT_MALLS:
        lead = GIFT_LEADS.get(key, "예산별 선물 추천")
        budget = " · ".join(link(path, f"{label} 선물") for path, label in GIFT_BUDGET_LINKS)
        lines.append(f'<p class="ranking-links">{escape(lead)}: {budget} · {link("gift/", "받는 사람별로 고르기")}</p>')
    if not lines:
        return ""
    return ('<section class="ranking-season" aria-label="지금 많이 찾는 선물·시즌 랭킹">'
            '<h2>지금 많이 찾는 선물·시즌 랭킹</h2>' + "".join(lines) + "</section>")



def _mall_tab_stats(mall, tabs):
    """P0 통계: 화면에 표시되는 상위 TOP_N개만 센다(탭 합산 금지, 겹침 때문)."""
    stats = []
    for tab_key in tabs:
        tab = mall["tabs"][tab_key]
        items = tab["items"][:TOP_N]
        prods = [mall["products"].get(it["id"]) for it in items]
        prices = sorted(num(x.get("price")) for x in prods
                        if x and x.get("type") != "vehicle" and num(x.get("price")) > 0)
        n = len(prices)
        median = None if not n else (prices[n // 2] if n % 2
                                     else round((prices[n // 2 - 1] + prices[n // 2]) / 2))
        first_it = min(items, key=lambda it: int(it["rank"])) if items else None
        first_p = mall["products"].get(first_it["id"]) if first_it else None
        stats.append(dict(
            tab_label=tab["label"], shown=len(items), priced=n, median=median,
            lo=prices[0] if n else None, hi=prices[-1] if n else None,
            first_name=(first_p or {}).get("name") or "",
            first_value=value_label(first_p) if first_p else "",
            basis=tab.get("basis") or mall["meta"]["basis"]))
    return stats


def _mall_faq(label, meta, stats, is_vehicle):
    """화면 FAQ와 FAQPage 스키마가 공유하는 (질문, 답변). 숫자는 데이터에서만."""
    if not stats or not stats[0]["shown"] or not stats[0]["first_name"]:
        return []
    s0, when = stats[0], f'{meta["updatedLabel"]} KST'
    faq = [(f'{label} {s0["tab_label"]} 1위는 무엇인가요?',
            f'{when} 관측 기준 1위는 {s0["first_name"]}({s0["first_value"]})입니다.')]
    if not is_vehicle and s0["priced"]:
        faq.append((f'{label} {s0["tab_label"]} 상위 상품 가격대는 얼마인가요?',
                    f'이 페이지에 표시된 {s0["shown"]}개 중 가격 있는 {s0["priced"]}개 기준 '
                    f'중앙값 {won(s0["median"])}, 최저 {won(s0["lo"])}, 최고 {won(s0["hi"])}입니다. '
                    '관측 당시 표시가이며 쿠폰·배송비는 포함되지 않습니다.'))
    bases = {x["basis"] for x in stats}
    faq.append((f'{label} 순위는 어떤 기준인가요?',
                stats[0]["basis"] if len(bases) == 1
                else "탭마다 다릅니다. " + " / ".join(f'{x["tab_label"]}: {x["basis"]}' for x in stats)))
    faq.append(("언제 관측한 순위인가요?",
                f'{when}에 관측한 값입니다.' + ("" if is_vehicle else " 가격은 관측 당시 표시가입니다.")))
    return faq


def _mall_stats_html(label, stats, faq, is_vehicle):
    """질문형 제목 + KPI 카드(통계) + FAQ 아코디언. faq가 비면 아무것도 만들지 않는다.

    숫자·상품명은 _mall_tab_stats/_mall_faq가 만든 값만 그대로 쓴다(새로 지어내지 않는다).
    """
    if not faq or not stats:
        return ""
    cards = []
    for x in stats:
        if not x["shown"] or not x["first_name"]:
            continue
        figs = ""
        note = ""
        if not is_vehicle and x["priced"]:
            figs = ('<dl class="kpi-figs">'
                    f'<div class="kpi-fig is-low"><dt>최저</dt><dd>{won(x["lo"])}</dd></div>'
                    f'<div class="kpi-fig is-mid"><dt>가격 중앙값</dt><dd>{won(x["median"])}</dd></div>'
                    f'<div class="kpi-fig is-high"><dt>최고</dt><dd>{won(x["hi"])}</dd></div>'
                    '</dl>')
            note = f'<p class="kpi-note">가격 있는 {x["priced"]}개 기준 · 관측 당시 표시가</p>'
        cards.append(
            '<article class="kpi-card">'
            f'<div class="kpi-head"><span class="kpi-tab">{escape(x["tab_label"])}</span>'
            f'<span class="kpi-count">표시 {x["shown"]}개</span></div>'
            f'<p class="kpi-top"><span class="kpi-top-label">1위</span> '
            f'<b class="kpi-name">{escape(x["first_name"])}</b> '
            f'<span class="kpi-value">{escape(x["first_value"])}</span></p>'
            f'{figs}{note}</article>')
    return ('<section class="ranking-section mall-insight" id="stats-faq">'
            f'<h2 class="q-heading">{escape(label)} 랭킹 1위는 무엇일까?</h2>'
            '<p class="ranking-basis">아래 통계는 이 페이지에 표시된 상품만으로 계산했습니다.'
            + ("" if is_vehicle else " 가격은 관측 당시 표시가이며 쿠폰·배송비는 포함되지 않습니다.")
            + '</p>'
            f'<div class="kpi-grid">{"".join(cards)}</div>'
            '<div class="faq-block">'
            '<h3 class="faq-heading">자주 묻는 질문</h3>'
            f'{_faq_html(faq, accordion=True)}</div></section>')


def mall_pages(index):
    fres = freshness()
    rise_map = {}
    try:
        for x in data("rising").get("items") or []:
            rise_map[(x.get("m"), str(x.get("i")), x.get("t"))] = x.get("d")   # 탭까지 맞아야(다른 탭 변동이 섞이지 않게)
    except (OSError, ValueError):
        pass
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
        title = cfg["title"].format(month=month, date=title_date(meta["updatedAt"]))
        desc = cfg["desc"].format(month=month)
        # 검색 결과에서 '오늘 바뀐 내용'이 바로 보이게 설명 맨 앞에 관측일과 오늘 1위를 넣는다(매일 바뀜).
        day = date_label(meta.get("updatedAt"))
        if key in first_items and day:
            desc = f"{day} 기준 1위는 {short(first_items[key], 30)}. " + desc
        tabs = cfg["tabs"] or tuple(mall["tabs"])
        canonical = f"{BASE}malls/{key}.html"
        is_vehicle = any(p.get("type") == "vehicle" for p in mall["products"].values())
        mall_stats = _mall_tab_stats(mall, tabs)
        mall_faq = _mall_faq(label, meta, mall_stats, is_vehicle)
        sections = []
        jump_links = []
        rh = rank_history(key)
        prev_day = ""
        for d in sorted(rh.get("days") or []):
            if d < str(meta["updatedAt"])[:10] or d < kst_now().date().isoformat():
                prev_day = d
        for tab_key in tabs:
            tab = mall["tabs"][tab_key]
            rows = [item_row(key, mall, tab_key, item,
                             delta=rise_map.get((key, str(item["id"]), tab_key)),
                             prev_rank=(rh.get("ranks", {}).get(str(item["id"])) or {}).get(prev_day))
                    for item in tab["items"][:TOP_N]]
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
        price_note = " · 차종별 판매 대수(도매 기준)" if is_vehicle else (
            " · 참고 환율 기준 원화 환산가(관세·배송비 별도)" if key in ("amazonus", "amazonjp") else " · 관측 당시 표시가")
        mall_fx = meta.get("fx") or {}
        fx_html = ""
        if mall_fx.get("rateText"):
            fx_html = (f'<p class="ranking-fx">적용 환율 <b>{escape(str(mall_fx["rateText"]))}</b> · '
                       f'{escape(str(mall_fx.get("asOf") or ""))} 기준 · 출처 {escape(str(mall_fx.get("source") or ""))}'
                       f'{" (직전 캐시)" if mall_fx.get("stale") else ""} · 참고 환율 기준 원화 환산가, 관세·배송비 별도</p>')
        og_url, og_alt = mall_og(key, mall, tabs[0])
        content = (
            f'<section class="ranking-hero"><h1>{escape(title.split(" | ")[0])}'
            + (f' <span class="h1-date">· {escape(day)}</span>' if day else "") + '</h1>'
            f'<p>{escape(desc)}</p>'
            f'<p>관측 시각 <time datetime="{escape(meta["updatedAt"])}">{escape(meta["updatedLabel"])} KST</time></p>'
            f'{stale_badge_html(fres.get(key))}'
            f'<p>출처 {source(meta["sourceUrl"], label)} · {escape(meta["basis"])}{price_note}</p>'
            f'{fx_html}'
            f'{jump}'
            f'<p class="ranking-links"><a class="ranking-app" href="{escape(BASE + "#" + urlencode({"m": key}))}">'
            f'랭킹킹 앱에서 {escape(label)} 실시간 랭킹 보기 →</a> '
            f'{link("total.html", "19개 쇼핑몰 통합 랭킹 TOP 100")} '
            f'{link(ITEM_DIR + "/", "상품별 가격·순위 기록")} '
            f'{link(COMPARE_DIR + "/", "몰별 최저가 비교")}{topic_links_html(key)}</p>'
            + (f'<p>{link("daiso-storage.html", "다이소 수납함 사이즈 확인: 선반 안쪽 재는 법")}</p>' if key == "daiso" else "")
            + '</section>'
            + season_gift_links_html(key)
            + build_top10.mall_link(sys.modules[__name__], key)
            + (vehicle_compare_html(key) if key in ("kia", "hyundai") else "")
            + _mall_stats_html(label, mall_stats, mall_faq, is_vehicle)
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
            ] + ([{"@type": "FAQPage", "@id": canonical + "#faq",
                    "mainEntity": [{"@type": "Question", "name": q,
                                    "acceptedAnswer": {"@type": "Answer", "text": a}}
                                   for q, a in mall_faq]}] if mall_faq else [])
            + ([{
                "@type": "ItemList", "@id": canonical + "#cars",
                "name": "기아·현대자동차 국내 판매 대수 비교",
                "numberOfItems": len(vehicle_rows()),
                "itemListOrder": "https://schema.org/ItemListOrderDescending",
                "itemListElement": [
                    {"@type": "ListItem", "position": i, "name": f"{row['brand']} {row['name']} {row['units']:,}대"}
                    for i, row in enumerate(vehicle_rows(), 1)],
            }] if key in ("kia", "hyundai") else []),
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
         "랭킹킹이 19개 쇼핑몰 + 자동차 2개 브랜드의 공개 랭킹을 모으는 방식, 순위·가격을 집계하는 기준, 차량 판매 대수와 리뷰·평점 기준 목록의 차이, 오류 정정과 데이터 권리 문의 방법을 안내합니다.",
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


def drop_card(n, r, pages):
    """주간 '많이 내린 10개' 카드 — 사진·이전가→지금가·내린 폭. 사진은 몰 자료에 있는 것만 쓴다."""
    try:
        p = (data(r["mall"]).get("products") or {}).get(str(r["id"])) or {}
    except (OSError, ValueError):
        p = {}
    key = (r["mall"], str(r["id"]))
    href = escape(site_url(pages[key])) if key in pages else app_url(r["mall"], r["tab"], r["id"])
    seller = (f' · {source(r["url"], "판매처 보기")}' if urlsplit(r["url"]).scheme == "https" else "")
    return (f'<li class="rk-drop"><span class="ranking-number">{n}</span>'
            + thumb_html(p.get("image"), r["name"], emoji=mall_badge(r["mall"]), eager=n <= 3)
            + '<div class="rk-drop-body">'
            f'<span class="rk-drop-mall">{escape(r["label"])}</span>'
            f'<a class="ranking-name" href="{href}">{escape(r["name"])}</a>'
            f'<span class="rk-drop-prices"><span class="rk-drop-pct">−{abs(r["change"]):.0%}</span> '
            f'<span class="rk-drop-was">{won(r["old"])}</span> → <span class="rk-drop-now">{won(r["now"])}</span>'
            f'{seller}</span></div></li>')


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
    title = f"이번 주 가격 내린 상품·새로 뜬 상품 TOP 10 ({span}) | 랭킹킹"
    desc = (f"{span} 19개 쇼핑몰 랭킹에서 가격이 내린 상품 {w['drop_count']}개, 오른 상품 {w['rise_count']}개, "
            f"새로 순위에 든 상품 {w['fresh_count']}개를 정리했습니다. 다이소·올리브영·무신사·코스트코·마켓컬리 등 "
            "매일 관측한 판매가를 비교합니다.")

    def section(sid, heading, note, rows):
        if not rows:
            return (f'<section class="ranking-section" id="{sid}"><h2>{escape(heading)}</h2>'
                    f'<p class="ranking-basis">{escape(note)}</p><p>이번 주에는 해당하는 상품이 없어요.</p></section>')
        return (f'<section class="ranking-section" id="{sid}"><h2>{escape(heading)}</h2>'
                f'<p class="ranking-basis">{escape(note)}</p><ol class="ranking-list" role="list">{"".join(rows)}</ol></section>')

    pages = {(m["m"], str(m["id"])): m["path"] for m in ITEM_MADE}
    top10 = [drop_card(i, r, pages) for i, r in enumerate(w["drops"][:10], 1)]
    drops = [weekly_row(r, n=i) for i, r in enumerate(w["drops"][10:], 11)]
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
        f'<nav class="ranking-jump" aria-label="이번 주 목록 바로가기"><a href="#top10">많이 내린 10개</a>'
        f'<a href="#fresh">새로 진입</a><a href="#climb">순위 급상승</a><a href="#rises">가격 오름</a></nav>'
        f'<p class="ranking-links">{link("weekly/", "지난 주 기록 모아보기")} · {link("total.html", "19개 쇼핑몰 통합 랭킹 TOP 100")}</p></section>'
        + (f'<section class="ranking-section" id="top10"><h2>이번 주 많이 내린 {len(top10)}개</h2>'
           f'<p class="ranking-basis">{escape(basis)}. 내린 비율이 큰 순서입니다. 3% 미만, 100원 미만, '
           '50% 넘는 변동(옵션·표시 방식 변경일 수 있음)은 뺐습니다.</p>'
           f'<ol class="rk-drops" role="list">{"".join(top10)}</ol></section>'
           if top10 else section("top10", "이번 주 많이 내린 10개", basis, []))
        + (section("drops", f"더 내린 상품 {len(drops)}개 (11위부터)", f"{basis}. 기준은 위와 같습니다.", drops)
           if drops else "")
        + section("fresh", f"새로 순위에 든 상품 {len(fresh)}개",
                  f"최근 7일 사이 처음 랭킹에 오른 상품을 현재 순위 순으로, 몰마다 3개까지 골랐습니다. 전체 {w['fresh_count']}개.", fresh)
        + section("climb", "오늘 순위가 가장 많이 오른 상품",
                  f"{w['climb_date'] or ''} 기준, 전일 같은 랭킹 대비 상승폭 순입니다.", climb)
        + section("rises", f"가격 오른 상품 TOP {len(rises)}", f"{basis}. 기준은 가격 내림과 같습니다.", rises)
        + '<section><h2>읽는 법</h2><p>가격은 랭킹킹이 매일 아침 각 몰 랭킹에서 관측한 표시가입니다. 쿠폰, 회원 등급, 옵션, 배송비에 따라 '
          '실제 결제액은 달라질 수 있으니 구매 전에 판매처에서 다시 확인하세요.</p>'
        f'<p>{mall_links}</p></section>'
    )
    bsm = sys.modules[__name__]
    lead = w["drops"][0] if w["drops"] else None
    og = (None if CHECK_MODE else build_growth.report_og(
        bsm, wid, "주간 결산", f"이번 주 가격 내린 상품 TOP 10 ({span})",
        ([f"1위 {lead['change'] * 100:+.0f}% · {lead['label']}", short(lead["name"], 30)] if lead else [])
        + [f"가격 내림 {w['drop_count']}개 · 새로 진입 {w['fresh_count']}개"],
        f"{latest.month}월 {latest.day}일 기준 · 매일 갱신"))
    if not og and (ROOT / OG_DIR / f"report-{wid}.png").exists():
        og = BASE + f"{OG_DIR}/report-{wid}.png"
    og = og or OG_IMAGE
    content = content.replace("</section>", build_growth.share_links_html(
        BASE + path, f"이번 주 가격 내린 상품 TOP 10 ({span}) — 랭킹킹") + "</section>", 1)
    jsonld = ld_json({"@context": "https://schema.org", "@graph": [
        {"@type": "WebPage", "@id": BASE + path + "#page", "url": BASE + path,
         "name": title, "description": desc, "inLanguage": "ko-KR",
         "datePublished": start.isoformat(), "dateModified": latest.isoformat(),
         "isPartOf": website_ref()},
        build_growth.article_ld(bsm, BASE + path, title, desc, start.isoformat(), latest.isoformat(), og)]})
    page(path, title, desc, content, ranking=True, jsonld=jsonld, image=og,
         image_alt=f"이번 주 가격 내린 상품 TOP 10 ({span}) · 랭킹킹")
    LAST_MOD[path] = latest.isoformat()

    weeks = sorted({p.stem for p in (ROOT / "weekly").glob("*-W*.html")} | {wid}, reverse=True)
    items = []
    for week in weeks:
        y, n = week.split("-W")
        d = date.fromisocalendar(int(y), int(n), 1)
        a, b = build_weekly.week_range(d)
        label = f"{a.year}년 {a.month}월 {a.day}일~{b.month}월 {b.day}일 가격·순위 변동"
        items.append(f'<li>{link(f"weekly/{week}.html", label)}' + (" (이번 주)" if week == wid else "") + "</li>")
    teaser = "".join(drop_card(i, r, pages) for i, r in enumerate(w["drops"][:10], 1))
    page("weekly/", "이번 주 가격 내린 상품·순위 변동 — 21개 몰 주간 기록 | 랭킹킹",
         "랭킹킹이 매주 19개 쇼핑몰 랭킹에서 가격이 내린 상품, 새로 순위에 든 상품, 순위가 크게 오른 상품을 정리한 기록입니다. 이번 주 '많이 내린 10개'와 추세를 표와 사진으로 바로 보세요.",
         f'<section class="ranking-hero"><h1>주간 가격·순위 변동 모아보기</h1>'
         f'<p>매주 월요일부터 일요일까지 19개 쇼핑몰 랭킹의 가격과 순위 변화를 한 장으로 정리합니다.</p>'
         f'<p class="ranking-links">{link("total.html", "통합 랭킹 TOP 100")} · {link("compare/", "몰별 최저가 비교")} · '
         f'{link("archive/", "주간 인기상품 스냅샷")}</p></section>'
         f'<section class="ranking-section"><h2>이번 주 많이 내린 10개</h2>'
         f'<p class="ranking-basis">{escape(basis)}. 내린 비율이 큰 순서입니다.</p>'
         f'<ol class="rk-drops" role="list">{teaser}</ol>'
         f'<p>{link(path, "이번 주 전체 보기 →")}</p></section>'
         f'<section class="ranking-section"><h2>주별 기록</h2><ul>{"".join(items)}</ul></section>'
         '<section class="ranking-section"><h2>주간 변동 읽는 법</h2>'
         '<p>이번 주 목록은 지난주 같은 요일의 관측가와 이번 주 관측가를 비교해 가격이 내린 비율이 큰 순서로 정리한 거예요. 순위 변동은 랭킹킹이 날짜별로 저장한 순위 기록에서 계산합니다.</p>'
         '<p>관측 기간이 짧은 상품은 변동 계산에서 빠질 수 있고, 쿠폰·배송비·회원 등급은 반영되지 않아요.</p>'
         '<h3>자주 묻는 질문</h3>'
         '<details><summary>주간 기록은 언제 갱신되나요?</summary><p>매일 아침 데이터를 받은 뒤 다시 계산하지만, 주 단위 비교는 월요일부터 일요일까지 같은 주 안에서 이뤄집니다. 주가 바뀌면 지난주 기록은 그대로 보관돼요.</p></details>'
         '<details><summary>가격이 내린 상품은 바로 사도 되나요?</summary><p>가격이 내렸다는 건 관측한 표시가가 이전보다 낮아졌다는 뜻이지, 앞으로 더 오르지 않는다는 보장이 없어요. 지난주와 가격·구성을 한 번 더 비교하고 결정하세요.</p></details>'
         '</section>',
         ranking=True)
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
    blog.append(f"다이소·올리브영·무신사·코스트코·마켓컬리 등 19개 쇼핑몰 + 자동차 2개 브랜드 랭킹을 매일 아침 모아 비교해 봤어요. "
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
    sns += ["", f"19개 쇼핑몰 가격 내린 상품 {w['drop_count']}개 전체 보기 👇", utm(url, "sns"),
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
    """통합 랭킹 페이지의 JSON-LD: 몰별 1위 상품 목록(21개)을 구조화한다."""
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
             "name": "통합 랭킹 — 19개 쇼핑몰 인기 상품 TOP 100과 몰별 1위 비교 | 랭킹킹",
             "description": "19개 쇼핑몰의 공개 랭킹을 하나의 점수로 모은 통합 랭킹 TOP 100과 몰별 1위 비교.",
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
    if not path.exists():
        return None
    obj = json.loads(path.read_text())
    price_sanity.clean_history(key, obj)
    return obj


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
            thumb = (f'<span class="ts-thumb"><img src="{escape(img, quote=True)}" '
                     f'alt="{escape(short(it["name"], 60), quote=True)}" width="48" height="48" '
                     'loading="lazy" decoding="async" referrerpolicy="no-referrer" '
                     'onerror="this.parentNode.remove()"></span>')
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
            f'  <h2 id="tsTitle">몰 균형 추천 TOP 20 <small>{escape(when)} 기준</small></h2>\n'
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
             f'      <div class="tot-stat"><b>{sum(not it["vehicle"] for it in items):,}개</b><span>상품</span></div>\n'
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
        LAST_MOD[""] = str(updated)[:10]  # 홈도 같은 원자료로 매일 다시 만든다


# ── 빈 섹션 숨기기 ─────────────────────────────────────────────────
# 쿠폰·급상승은 보여 줄 자료가 실제로 있을 때만 화면에 낸다. 자료가 비어 있으면
# 안내 문구만 띄우는 대신 모드 버튼과 패널을 함께 숨긴다(다시 생기면 다음 빌드에서 돌아온다).
MODE_BUTTONS = {
    "rising": ('<button class="mode-btn" type="button" role="tab" data-mode="rising" aria-selected="false">트렌드</button>',
               '<button class="mode-btn" type="button" role="tab" data-mode="rising" aria-selected="false" hidden aria-hidden="true" tabindex="-1">트렌드</button>'),
    "coupon": ('<button class="mode-btn" type="button" role="tab" data-mode="coupon" aria-selected="false">할인쿠폰</button>',
               '<button class="mode-btn" type="button" role="tab" data-mode="coupon" aria-selected="false" hidden aria-hidden="true" tabindex="-1">할인쿠폰</button>'),
    "event": ('<button class="mode-btn" type="button" role="tab" data-mode="event" aria-selected="false">진행중 이벤트</button>',
              '<button class="mode-btn" type="button" role="tab" data-mode="event" aria-selected="false" hidden aria-hidden="true" tabindex="-1">진행중 이벤트</button>'),
}
PANEL_TAGS = {
    "coupon": ('<section class="coupon-panel" id="couponPanel" aria-label="오늘의 할인쿠폰" hidden>',
               '<section class="coupon-panel" id="couponPanel" aria-label="오늘의 할인쿠폰" hidden data-off="1" aria-hidden="true">'),
    "rising": ('<section class="feed-panel" id="feedPanel" aria-label="오늘 급상승" hidden>',
               '<section class="feed-panel" id="feedPanel" aria-label="오늘 급상승" hidden data-off="1" aria-hidden="true">'),
    "event": ('<section class="coupon-panel event-panel" id="eventPanel" aria-label="진행중 이벤트" hidden>',
              '<section class="coupon-panel event-panel" id="eventPanel" aria-label="진행중 이벤트" hidden data-off="1" aria-hidden="true">'),
}


def _coupon_is_live(c, today):
    exp = str(c.get("expires_at") or c.get("expiresAt") or "")[:10]
    return (not exp) or exp >= today


def _event_is_live(e, today, now=None):
    """진행 중 이벤트: 종료일이 지나지 않았고 시작일이 됐거나 없는 항목.
    ends_at(시각까지 정한 마감)이 있으면 그 시각이 지난 경우 종료로 본다."""
    exp = str(e.get("expires_at") or "")[:10]
    start = str(e.get("starts_at") or "")[:10]
    ends_at = str(e.get("ends_at") or "").strip()
    if ends_at:
        try:
            end_dt = datetime.fromisoformat(ends_at.replace("Z", "+00:00"))
            if end_dt.tzinfo is None:
                end_dt = end_dt.replace(tzinfo=KST)
            if (now or datetime.now(KST)) >= end_dt:
                return False
        except ValueError:
            pass
    if exp and exp < today:
        return False
    if start and start > today:
        return False
    return True


def section_availability():
    """홈의 트렌드·할인쿠폰·진행중 이벤트 섹션에 실제로 보여 줄 자료가 있는지 본다."""
    available = {"rising": False, "coupon": False, "event": False}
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
    try:
        raw = json.loads((ROOT / "data" / "events.json").read_text())
        events = raw.get("events") if isinstance(raw, dict) else None
        now = datetime.now(KST)
        today = now.date().isoformat()
        available["event"] = any(_event_is_live(e, today, now) for e in (events or []))
    except (OSError, ValueError):
        pass
    return available


def section_blocks():
    """자료가 없는 섹션의 모드 버튼·패널을 `hidden` 으로 바꾼다."""
    available = section_availability()
    for key, name in (("rising", "MODE-RISING"), ("coupon", "MODE-COUPON"), ("event", "MODE-EVENT")):
        on, off = MODE_BUTTONS[key]
        replace_block(name, "    " + (on if available[key] else off))
    for key, name in (("coupon", "PANEL-COUPON"), ("rising", "PANEL-RISING"), ("event", "PANEL-EVENT")):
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
            f'{link("weekly/", "이번 주 가격 내린 상품")} · {link("total.html", "19개 쇼핑몰 통합 랭킹 TOP 100")}</p></section>')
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
    teaser = "".join(item_row("daiso", daiso, dtab, it) for it in daiso["tabs"][dtab]["items"][:5])
    page(f"{ARCHIVE_DIR}/",
         "주간 인기상품 스냅샷 모아보기 — 21개 몰 주간 TOP 5 | 랭킹킹",
         f"{MALL_COUNT_TEXT}의 인기 상품을 주마다 한 장으로 남긴 기록입니다. 다이소·올리브영·무신사·코스트코·마켓컬리 등 몰별 TOP 5와 1위 상품을 주 단위로 비교하세요.",
         f'<p>매주 월요일부터 일요일까지의 인기 상품을 한 장으로 남깁니다. 이번 주 페이지는 주중에도 최신 관측값으로 갱신되고, 주가 끝나면 그대로 보관됩니다.</p>'
         f'<section><h2>이번 주 다이소 인기 상품 미리 보기</h2><ol class="ranking-list" role="list">{teaser}</ol>'
         f'<p>{link(path, f"{how_many} 전체 보기 →")}</p></section>'
         f'<section><h2>주별 스냅샷</h2><ul>{"".join(items)}</ul></section>'
         '<section class="ranking-section"><h2>주간 스냅샷은 이렇게 만들어져요</h2>'
         '<p>월요일부터 일요일까지 각 몰 랭킹 상위 상품의 가격과 순위를 한 장에 모읍니다. 주중에는 이번 주 페이지가 최신 관측값으로 계속 갱신되고, 주가 끝나면 그 값으로 보관돼요.</p>'
         '<p>스냅샷은 그 주에 인기 있었던 상품을 다시 확인하거나, 다음 주와 가격을 비교할 때 씁니다. 쇼핑몰 공식 랭킹 기준이라 실제 결제 가격과는 다를 수 있어요.</p>'
         '<h3>자주 묻는 질문</h3>'
         '<details><summary>이번 주 스냅샷은 언제 고정되나요?</summary><p>일요일 밤이 지나고 다음 주 빌드가 돌면 그 주의 스냅샷으로 고정되고, 새 주 페이지가 새로 열립니다.</p></details>'
         '<details><summary>스냅샷의 가격으로 살 수 있나요?</summary><p>아니요. 스냅샷은 그 주에 관측한 표시가 기록이라 지금 가격과 다를 수 있습니다. 구매 전 각 몰의 공식 상품 페이지에서 확인하세요.</p></details>'
         '<details><summary>주가 시작되면 이번 주 페이지는 어떻게 되나요?</summary><p>이번 주 페이지는 월요일부터 일요일까지 매일 빌드에서 상위 상품과 가격이 갱신됩니다. 그 주가 끝나면 같은 주소가 그 주의 최종 스냅샷으로 남습니다.</p></details>'
         '</section>',
         ranking=True)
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


# ── ⚖️ 몰 간 최저가 비교 (compare/) ────────────────────────────────
COMPARE_MADE = []


def compare_pages():
    """data/cross-mall.json 의 '같은/비슷한 상품' 그룹으로 최저가 비교 페이지를 만든다.

    제휴 링크는 넣지 않는다 — 각 몰의 공식 상품 페이지만 잇는다(사용자 지시: 제휴는 애드센스 승인 뒤).
    """
    COMPARE_MADE.clear()
    src = ROOT / "data/cross-mall.json"
    if not src.exists():
        return []
    try:
        raw = json.loads(src.read_text())
    except (OSError, ValueError):
        return []
    labels, emojis, prods = {}, {}, {}
    for key in MALLS:
        try:
            mall = data(key)
        except (OSError, ValueError):
            labels[key], emojis[key], prods[key] = key, "🛍️", {}
            continue
        labels[key] = mall["label"]
        emojis[key] = mall.get("emoji") or "🛍️"
        prods[key] = mall.get("products") or {}
    groups, seen = [], set()
    for g in raw.get("groups") or []:
        best = {}
        for rec in g.get("it") or []:
            if len(rec) < 5:
                continue
            key, pid, name, price, url = rec[0], str(rec[1]), rec[2], num(rec[3]), str(rec[4] or "")
            if key not in labels or price <= 0:
                continue
            if urlsplit(url).scheme != "https" or not urlsplit(url).hostname:
                url = ""
            cur = best.get(key)
            if not cur or price < cur["price"]:
                # 사진은 같은 몰·같은 상품 ID의 products 항목에서만 가져온다(추정 없음).
                image = image_url((prods.get(key, {}).get(pid) or {}).get("image"))
                best[key] = {"m": key, "label": labels[key], "id": pid, "name": name,
                             "price": price, "url": url, "img": image, "emoji": emojis[key]}
        items = sorted(best.values(), key=lambda x: (x["price"], x["m"]))
        if len(items) < 2:
            continue
        slug = f'{items[0]["m"]}-{slugify_id(items[0]["id"])}'
        base_slug, n = slug, 2
        while slug in seen:
            slug, n = f"{base_slug}-{n}", n + 1
        seen.add(slug)
        groups.append({"slug": slug, "items": items, "low": items[0]["price"],
                       "high": items[-1]["price"], "gap": items[-1]["price"] - items[0]["price"],
                       "score": g.get("s") or 0})
    if not groups:
        return []
    groups.sort(key=lambda g: (-g["gap"], -len(g["items"]), g["items"][0]["name"]))
    when = ""
    for key in ("index", "daiso"):
        try:
            when = date_label(data(key)["meta"]["updatedAt"])
            if when:
                break
        except (OSError, ValueError, KeyError):
            continue
    made = []
    for g in groups:
        low_item = g["items"][0]
        name = low_item["name"]
        others = " vs ".join(f'{x["label"]} {won(x["price"])}' for x in g["items"][:3])
        title = f"{short(name, 26)} 최저가 비교 | 랭킹킹"
        desc = (f"{short(name, 34)}을(를) 판매하는 {len(g['items'])}개 몰 가격 비교. "
                f"{when} 기준 가장 싼 곳은 {low_item['label']} {won(low_item['price'])}"
                + (f"이며 가장 비싼 곳과 {won(g['gap'])} 차이입니다." if g["gap"] else "이며 다른 몰과 같은 가격입니다."))
        body = "".join(
            '<tr' + (' class="is-best"' if i == 1 else '') + '>'
            f'<td class="num">{i}</td>'
            f'<td class="thumb">{thumb_html(x["img"], x["name"], emoji=x["emoji"], kind="rk-thumb--sm")}</td>'
            f'<td><a href="{BASE}malls/{x["m"]}.html">{escape(x["label"])}</a></td>'
            f'<td>{escape(x["name"])}</td>'
            f'<td class="num">{won(x["price"])}</td>'
            f'<td class="num">' + ("최저가" if x["price"] == g["low"] else f'+{won(x["price"] - g["low"])}') + '</td>'
            f'<td>' + (f'<a href="{https_href(x["url"])}" rel="noreferrer">공식 상품</a>' if x["url"] else "—") + '</td></tr>'
            for i, x in enumerate(g["items"], 1))
        content = (
            f'<section class="ranking-hero"><div class="rk-hero-media">'
            f'{thumb_html(low_item["img"], name, emoji=low_item["emoji"], kind="rk-thumb--lg", eager=True)}'
            f'<div><h1>{escape(short(name, 70))} 최저가 비교</h1>'
            f'<p>{escape(desc)}</p>'
            f'<p>관측 {escape(when)} 기준 · 랭킹킹이 매일 각 몰 랭킹에서 본 표시가입니다. '
            f'쿠폰·회원 등급·배송비·옵션 구성은 빠져 있으니 결제 전에 각 몰에서 다시 확인하세요.</p>'
            f'<p class="ranking-links">{link(COMPARE_DIR + "/", "다른 최저가 비교 모두 보기")} · '
            f'{link("total.html", "19개 쇼핑몰 통합 랭킹 TOP 100")}</p></div></div></section>'
            f'<section class="ranking-section"><h2>몰별 가격</h2>'
            f'<p class="ranking-basis">이름이 비슷해 같은 상품으로 묶은 결과입니다. 판(권)수·옵션·구성이 다를 수 있으니 '
            f'같은 상품인지 상품 페이지에서 확인하세요. 가장 싼 곳을 맨 위에 두었습니다.</p>'
            '<div class="cmp-table"><table><thead><tr><th scope="col">순서</th><th scope="col">사진</th>'
            '<th scope="col">몰</th>'
            '<th scope="col">상품명</th><th scope="col">관측가</th><th scope="col">최저가 대비</th>'
            f'<th scope="col">링크</th></tr></thead><tbody>{body}</tbody></table></div></section>'
            '<section><h2>이 비교를 읽는 법</h2><p>가격 차이는 같은 날 관측한 표시가의 차이입니다. '
            '묶인 상품이 실제로 같은 상품이 아닐 수 있고, 구성이 다르면 그 자체로 가격이 달라집니다. '
            '랭킹킹은 판매·배송·결제에 관여하지 않으며 구매는 각 몰에서 이루어집니다.</p>'
            f'<p>{link(COMPARE_DIR + "/", "몰별 최저가 비교")} · {link("malls/" + low_item["m"] + ".html", low_item["label"] + " 인기순위")} · '
            f'{link(ITEM_DIR + "/", "상품별 가격·순위 기록")}</p></section>'
        ) + _compare_analysis_html(g["items"], when)
        path = f'{COMPARE_DIR}/{g["slug"]}.html'
        canonical = BASE + path
        page(path, title, desc, content, ranking=True, jsonld=ld_json({
            "@context": "https://schema.org",
            "@graph": [
                {"@type": "WebPage", "@id": canonical + "#page", "url": canonical,
                 "name": title, "description": desc, "inLanguage": "ko-KR", "isPartOf": website_ref()},
                {"@type": "BreadcrumbList", "@id": canonical + "#breadcrumb", "itemListElement": [
                    {"@type": "ListItem", "position": 1, "name": SITE, "item": BASE},
                    {"@type": "ListItem", "position": 2, "name": "몰별 최저가 비교", "item": BASE + COMPARE_DIR + "/"},
                    {"@type": "ListItem", "position": 3, "name": short(name, 60), "item": canonical}]},
                {"@type": "ItemList", "@id": canonical + "#prices",
                 "name": f"{short(name, 60)} 몰별 가격", "numberOfItems": len(g["items"]),
                 "itemListOrder": "https://schema.org/ItemListOrderAscending",
                 "itemListElement": [
                     {"@type": "ListItem", "position": i,
                      "item": {"@type": "Product", "name": x["name"], "url": x["url"] or canonical,
                               **({"image": x["img"]} if x["img"] else {}),
                               "offers": {"@type": "Offer", "price": x["price"], "priceCurrency": "KRW",
                                          "availability": stock_url(
                                              (data(x["m"]).get("products") or {}).get(str(x["id"])) or {}),
                                          "url": x["url"] or canonical}}}
                     for i, x in enumerate(g["items"], 1)]},
            ],
        }))
        LAST_MOD[path] = kst_now().date().isoformat()
        made.append({"slug": g["slug"], "name": name, "low": g["low"], "low_label": low_item["label"],
                     "gap": g["gap"], "n": len(g["items"]), "path": path,
                     "keys": [(x["m"], str(x["id"])) for x in g["items"]],
                     "img": low_item["img"], "emoji": low_item["emoji"]})

    rows = "".join(
        '<li class="rk-card"><a href="' + escape(site_url(m["path"])) + '">'
        + thumb_html(m["img"], m["name"], emoji=m["emoji"], kind="rk-thumb--card")
        + '<span class="rk-card-body">'
        f'<span class="rk-card-badge">{m["n"]}개 몰</span>'
        f'<span class="rk-card-title">{escape(short(m["name"], 60))}</span>'
        f'<span class="rk-card-price">{won(m["low"])}</span>'
        f'<span class="rk-card-meta">{escape(m["low_label"])} 최저'
        + (f' · 최대 {won(m["gap"])} 차이' if m["gap"] else ' · 같은 가격')
        + '</span></span></a></li>'
        for m in made)
    with_photo = sum(1 for m in made if m["img"])
    page(f"{COMPARE_DIR}/",
         "같은 상품 최저가 비교 — 어느 쇼핑몰이 제일 싼가 | 랭킹킹",
         (f"여러 쇼핑몰에서 이름이 비슷하게 올라온 상품 {len(made)}개 그룹의 관측 가격을 비교합니다. "
          "옵션·용량·구성, 쿠폰·배송비는 결제 전에 각 공식몰에서 확인하세요."),
         f'<section class="ranking-hero"><h1>쇼핑몰별 가격 비교: {len(made)}개 후보 그룹</h1>'
         f'<p>여러 몰 랭킹에서 이름이 비슷한 상품의 표시가를 나란히 놓았습니다. '
         f'{escape(when)} 관측 가격이며 쿠폰·배송비·회원가는 포함하지 않습니다.</p>'
         f'<p>같은 상품으로 묶였지만 판수·옵션·구성이 달라 가격 차이가 상품 차이인 경우도 있습니다. '
         f'도서는 판형·부록, 마트 상품은 중량과 구성까지 확인하세요.</p>'
         f'<p class="ranking-links">{link("total.html", "통합 랭킹 TOP 100")} · '
         f'{link(ITEM_DIR + "/", "상품별 가격·순위 기록")} · {link("weekly/", "이번 주 가격 내린 상품")}</p></section>'
         f'<section><h2>가격 차이가 큰 순서 — 사진으로 먼저 보기</h2>'
         f'<p class="ranking-basis">각 카드의 사진은 그 상품을 가장 싸게 파는 몰의 공식 상품 사진입니다'
         + (f'({with_photo}/{len(made)}개 상품 사진 있음)' if with_photo else '') + '. </p>'
         f'<ul class="rk-cards" role="list">{rows}</ul></section>'
         '<section><h2>비교 기준</h2><p>상품명을 정규화(특가·증정 같은 홍보 문구 제거, 수량·용량 일치)해 묶고, '
         '카테고리 계열이 다르면 비교하지 않습니다. 가격은 매일 아침 각 몰 랭킹에서 본 표시가로, '
         '쿠폰·배송비·회원가는 반영되지 않습니다. 제휴 링크는 넣지 않았고 각 몰 공식 상품 페이지만 잇습니다.</p></section>',
         ranking=True)
    LAST_MOD[f"{COMPARE_DIR}/"] = kst_now().date().isoformat()
    COMPARE_MADE.extend(made)
    return made



def normalize_stale_compare():
    """이번 빌드에서 다시 만들지 않은 예전 compare/ 페이지에는 noindex를 붙인다.

    cross-mall.json 그룹이 바뀌면 예전 비교 페이지는 사이트맵에서 빠지지만 파일은 남는다.
    색인되면 오래된 가격 비교가 검색에 남으므로, 다시 만들어지지 않은 페이지는 noindex, follow.
    """
    made = {m["path"] for m in COMPARE_MADE} | {COMPARE_DIR + "/", COMPARE_DIR + "/index.html"}
    folder = ROOT / COMPARE_DIR
    if not folder.is_dir():
        return 0
    fixed = 0
    for f in sorted(folder.glob("*.html")):
        rel = f"{COMPARE_DIR}/{f.name}"
        if rel in made:
            continue
        try:
            html = f.read_text(encoding="utf-8")
        except OSError:
            continue
        head = html[:4000]
        if re.search(r'<meta name="robots" content="[^"]*noindex', head):
            continue
        if 'name="robots"' in head:
            html = re.sub(r'<meta name="robots" content="[^"]*">', '<meta name="robots" content="noindex, follow">', html, count=1)
        else:
            html = html.replace("</title>", '</title>\n  <meta name="robots" content="noindex, follow">', 1)
        try:
            f.write_text(html, encoding="utf-8")
            fixed += 1
        except OSError:
            pass
    return fixed

# ── 🧾 상품별 가격·순위 기록 (item/) ────────────────────────────────
ITEM_MADE = []
GIFT_PATHS = []   # build_gift.build() 가 채운다(사이트맵용)
TOP10_PATHS = []  # build_top10.build() 가 채운다(사이트맵용)
DROPS_PATHS = []  # build_drops.build() 가 채운다(사이트맵용, 색인하는 날만)
MONTHLY_PATHS = []  # build_monthly.build() 가 채운다(사이트맵용, 색인하는 달만)
# 관측 기간 내 가격이 한 번도 안 바뀐 상품 페이지. 같은 값만 늘어놓은 페이지라
# 색인시켜 봐야 검색에 보탬이 되지 않고 얇은 페이지로 잡히므로 noindex 하고
# sitemap.xml 에서도 뺀다(링크는 남겨 방문자·크롤러가 이어 볼 수 있게 둔다).
ITEM_NOINDEX = set()


ITEM_SLUGS_PATH = "item-slugs.json"   # data/item-slugs.json — 상품별 한글 주소(한 번 정하면 바꾸지 않는다)


def name_slug(name, max_words=3, max_len=24):
    """상품명에서 주소에 넣을 낱말 몇 개. 괄호 속 옵션·증정 문구는 빼고 한글·영문·숫자만 남긴다."""
    text = re.sub(r"\[[^\]]*\]|\([^)]*\)|\{[^}]*\}|<[^>]*>", " ", str(name or ""))
    out, length = [], 0
    for w in re.findall(r"[0-9A-Za-z가-힣]+", text):
        if out and length + len(w) > max_len:
            break
        out.append(w.lower())
        length += len(w) + 1
        if len(out) >= max_words:
            break
    return "-".join(out)


def item_slugs():
    """상품명이 조금 바뀌어도 주소가 흔들리지 않게, 처음 정한 한글 주소를 data/item-slugs.json 에 적어 둔다."""
    path = DATA_ROOT / "data" / ITEM_SLUGS_PATH
    try:
        table = json.loads(path.read_text())
    except (OSError, ValueError):
        table = {}
    ITEM_SLUG_TABLE.clear()
    ITEM_SLUG_TABLE.update(table if isinstance(table, dict) else {})
    return ITEM_SLUG_TABLE


ITEM_SLUG_TABLE = {}
ITEM_REDIRECTS = set()       # 예전 주소 → 한글 주소 안내 페이지(사이트맵에 넣지 않는다)


def normalize_stale_items():
    """이번 빌드에서 다시 만들지 않은 예전 item/ 페이지에도 새 색인 기준을 맞춘다.

    기본 noindex, follow. 페이지에 적힌 관측 일수가 7일 이상이고 최저!=최고(가격이 실제로 움직임)일 때만
    색인을 허용한다. 기준을 못 넘으면 robots 메타를 넣고 ITEM_NOINDEX 에 더해 사이트맵에서 뺀다.
    """
    changed = 0
    folder = ROOT / ITEM_DIR
    if not folder.is_dir():
        return 0
    for f in sorted(folder.glob("*.html")):
        if f.name == "index.html":
            continue
        rel = f"{ITEM_DIR}/{f.name}"
        if rel in OUTPUT:
            continue
        try:
            html = f.read_text(encoding="utf-8")
        except OSError:
            continue
        head = html[:4000]
        if 'http-equiv="refresh"' in head[:800]:
            continue                      # 예전 주소 안내(redirect) 페이지
        if rel in ITEM_NOINDEX or 'name="robots"' in head and 'noindex' in re.search(r'<meta name="robots"[^>]*>', head).group(0):
            ITEM_NOINDEX.add(rel)
            continue
        m = re.search(r"(\d+)일 관측", head)
        days = int(m.group(1)) if m else 0
        low = re.search(r"최저 ([\d,]+)원", head)
        high = re.search(r"최고 ([\d,]+)원", head)
        varied = bool(low and high and low.group(1) != high.group(1))
        if ITEM_INDEX_ALLOWED and days >= ITEM_INDEX_MIN_DAYS and varied:
            continue                      # 7일 이상 + 가격 변동 → 색인 유지
        ITEM_NOINDEX.add(rel)
        if 'name="robots"' in head:
            html = re.sub(r'<meta name="robots"[^>]*>', '<meta name="robots" content="noindex, follow">', html, count=1)
        else:
            html = re.sub(r'(<meta name="viewport"[^>]*>)', r'\1\n  <meta name="robots" content="noindex, follow">', html, count=1)
            if 'name="robots"' not in html[:4000]:
                html = html.replace("</title>", '</title>\n  <meta name="robots" content="noindex, follow">', 1)
        try:
            f.write_text(html, encoding="utf-8")
            changed += 1
        except OSError:
            pass
    return changed


def save_item_slugs():
    path = DATA_ROOT / "data" / ITEM_SLUGS_PATH
    text = json.dumps(dict(sorted(ITEM_SLUG_TABLE.items())), ensure_ascii=False, indent=0) + "\n"
    if not path.exists() or path.read_text() != text:
        path.write_text(text)



# ── 🧭 수집 기록(가격·순위) 분석 — compare/vs 보강용 ──────────────────
def _hist_analysis(key, pid):
    """실제 관측 기록만 요약한다. 기록이 없으면 n=0. (지어낸 값 없음)"""
    obs = price_obs(key, pid)
    out = {"n": 0, "rank_n": 0}
    if obs:
        vals = [v for _, v in obs]
        out.update(n=len(vals), first=obs[0][0], last=obs[-1][0],
                   lo=min(vals), hi=max(vals), cur=vals[-1])
        out["lowest_now"] = vals[-1] <= out["lo"]
        out["highest_now"] = out["hi"] > out["lo"] and vals[-1] >= out["hi"]
        try:
            cutoff = (date.fromisoformat(out["last"]) - timedelta(days=7)).isoformat()
            prev = None
            for d, v in obs:
                if d <= cutoff:
                    prev = v
            if prev is not None:
                out["d7_prev"] = prev
                out["d7_delta"] = vals[-1] - prev
        except ValueError:
            pass
        out["fixed"] = out["hi"] == out["lo"] and len(vals) >= 2
    rh = rank_history(key)
    days = [str(x)[:10] for x in (rh.get("days") or [])]
    ranks = (rh.get("ranks") or {}).get(str(pid)) or {}
    if isinstance(ranks, dict):
        ds = sorted(d for d in ranks if (not days or d in days))
        if ds:
            out["rank_n"] = len(ds)
            out["rank_last"] = ranks[ds[-1]]
            out["rank_first"] = ranks[ds[0]]
            out["rank_first_day"] = ds[0]
            out["rank_last_day"] = ds[-1]
    return out


def _hist_price_range(a):
    if not a["n"]:
        return "수집 데이터 부족"
    if a["n"] == 1:
        return f"{won(a['cur'])} (1일 기록)"
    return f"{won(a['lo'])}~{won(a['hi'])} ({a['n']}일 기록)"


def _hist_d7(a):
    if not a["n"]:
        return "—"
    if "d7_delta" not in a:
        return "7일 전 기록 없음"
    d = a["d7_delta"]
    if d == 0:
        return "변동 없음"
    return f"{'▲' if d > 0 else '▼'}{won(abs(d))} ({a['d7_prev']:,}원→{a['cur']:,}원)"


def _hist_rank(a):
    if not a["rank_n"]:
        return "순위 기록 없음"
    if a["rank_n"] == 1:
        return f"{a['rank_last']}위 (1일 기록)"
    if a["rank_first"] == a["rank_last"]:
        return f"{a['rank_last']}위 (변동 없음 · {a['rank_n']}일)"
    return f"{a['rank_last']}위 ({a['rank_first']}위→{a['rank_last']}위 · {a['rank_n']}일)"


def _hist_lowest_now(a):
    if not a["n"]:
        return "—"
    if a["n"] == 1:
        return "1일 기록"
    if a["lowest_now"] and a["hi"] > a["lo"]:
        return "기록 기간 내 최저가"
    if a["highest_now"]:
        return "기록 기간 내 최고가"
    if a["fixed"]:
        return "기간 내 같은 가격"
    return "기록 범위 안"


def _faq_html(items, accordion=False):
    if accordion:
        # 아코디언 스타일(넉넉한 패딩·chevron 아이콘) — 질문·답변 글자는 그대로다.
        return ('<div class="faq-list">'
                + "".join(
                    f'<details class="faq-item"><summary class="faq-q"><span>{escape(q)}</span></summary>'
                    f'<div class="faq-a"><p>{escape(a)}</p></div></details>' for q, a in items)
                + '</div>')
    return "".join(f"<details><summary>{escape(q)}</summary><p>{escape(a)}</p></details>" for q, a in items)


def _compare_analysis_html(items, when):
    """compare 페이지: 몰별 가격·순위 기록 표 + 판단 요약 + FAQ."""
    ana = [(x, _hist_analysis(x["m"], x["id"])) for x in items]
    with_obs = [(x, a) for x, a in ana if a["n"]]
    rows = []
    for x, a in ana:
        rows.append(
            f'<tr><td><a href="{BASE}malls/{escape(x["m"])}.html">{escape(x["label"])}</a></td>'
            f'<td class="num">{escape(_hist_price_range(a))}</td>'
            f'<td class="num">{escape(_hist_d7(a))}</td>'
            f'<td class="num">{escape(_hist_rank(a))}</td>'
            f'<td>{escape(_hist_lowest_now(a))}</td></tr>')
    body = "".join(rows)
    low, high = items[0], items[-1]
    gap = high["price"] - low["price"]
    gap_pct = round(gap / high["price"] * 100) if high["price"] else 0
    summ = f"관측 기록이 있는 몰은 {len(with_obs)}곳입니다. 가장 싼 몰은 {low['label']} {won(low['price'])}"
    if gap:
        summ += f", 가장 비싼 몰은 {high['label']} {won(high['price'])}로 {won(gap)}({gap_pct}%) 차이입니다."
    else:
        summ += "이며 모든 몰의 가격이 같습니다."
    lowest_now = [x["label"] for x, a in with_obs if a["lowest_now"] and a["hi"] > a["lo"]]
    if lowest_now:
        summ += f" 지금 가격이 수집 기간 내 최저가인 몰은 {', '.join(lowest_now[:4])}입니다."
    moved = [(x["label"], a["d7_delta"]) for x, a in with_obs if a.get("d7_delta") not in (None, 0)]
    if moved:
        summ += " 최근 7일 사이 가격이 바뀐 곳은 " + ", ".join(
            f"{lb} {'+' if d > 0 else '-'}{won(abs(d))}"
            for lb, d in moved[:4]) + "입니다."
    else:
        d7n = sum(1 for _, a in with_obs if "d7_delta" in a)
        summ += f" 최근 7일 변동이 확인된 몰은 없습니다({d7n}곳 기록 기준)." if d7n else " 아직 7일 전 기록이 없어 최근 7일 변동은 표시하지 않았습니다."
    firsts = sorted({a["first"] for _, a in with_obs})
    lasts = sorted({a["last"] for _, a in with_obs})
    period = f"{firsts[0]}~{lasts[-1]}" if firsts else "기록 없음"
    tips = []
    if gap:
        tips.append(f"최저가와 최고가 차이는 {won(gap)}(약 {gap_pct}%)입니다. 같은 상품으로 묶였더라도 판·권수·옵션·구성이 다르면 이 차이가 실제 상품 차이일 수 있으니 상품 페이지에서 구성을 확인하세요.")
    else:
        tips.append("이번 비교에 포함된 몰들은 모두 같은 표시가입니다. 배송비·쿠폰·회원 등급 조건에 따라 실제 결제액은 달라질 수 있습니다.")
    tips.append("가격 기록은 랭킹킹이 매일 각 몰 랭킹에서 관측한 표시가만 쌓은 값입니다. 관측 이전 가격이나 다른 판매처 가격은 추정하지 않습니다.")
    tips.append("순위 기록은 랭킹킹이 순위를 저장하기 시작한 날부터 쌓은 값이라, 기록이 짧은 상품은 '순위 기록 없음'으로 표시했습니다.")
    faq = [
        ("가장 싼 몰은 어디인가요?",
         f"{low['label']}에서 {won(low['price'])}입니다. " + (f"가장 비싼 {high['label']} {won(high['price'])}와 {won(gap)} 차이입니다." if gap else "다른 몰과 같은 가격입니다.")),
        ("가격 기록은 언제부터 쌓았나요?",
         f"랭킹킹이 각 몰 랭킹을 직접 관측한 기록으로, 이 비교에 쓰인 기록 기간은 {period}입니다. 관측 기간 내 최저·최고가만 말하며, 그 이전 가격은 추정하지 않습니다."),
        ("최근에 가격이 오르거나 내린 상품이 있나요?",
         ("최근 7일 사이 " + ", ".join(f"{lb} {'+' if d > 0 else '-'}{won(abs(d))}" for lb, d in moved[:5]) + " 변동이 있었습니다.") if moved else "이번 비교에 포함된 몰에서는 최근 7일 사이 가격 변동이 확인되지 않았습니다. 7일 전 기록이 없는 몰은 표에 '7일 전 기록 없음'으로 적었습니다."),
        ("배송비·쿠폰도 포함된 가격인가요?",
         "각 몰 랭킹에 표시된 상품 가격만 옮겼습니다. 쿠폰·회원 등급·배송비·옵션 구성은 포함되지 않으니 결제 전 각 몰에서 확인하세요."),
    ]
    return (
        f'<section class="ranking-section"><h2>가격·순위 기록 분석</h2>'
        f'<p>{escape(summ)}</p>'
        f'<div class="cmp-table"><table><thead><tr><th scope="col">몰</th>'
        f'<th scope="col">수집 기간 최저~최고</th><th scope="col">최근 7일 변동</th>'
        f'<th scope="col">최근 순위(기록)</th><th scope="col">지금 위치</th></tr></thead>'
        f'<tbody>{body}</tbody></table></div>'
        f'<p class="ranking-basis">가격은 랭킹킹이 매일 각 몰 랭킹에서 관측한 표시가만 옮긴 실제 기록입니다. 기록이 없는 항목은 '
        f'「수집 데이터 부족」으로 표시하고 추정하지 않았습니다. 관측 기간은 {escape(period)}이며 몰마다 시작일이 다를 수 있습니다.</p>'
        f'<h3>이 비교에서 확인할 점</h3><ul>' + "".join(f'<li>{escape(t)}</li>' for t in tips) + '</ul>'
        f'<h3>자주 묻는 질문</h3>{_faq_html(faq)}'
        f'</section>')


def _vs_analysis_html(pair, keys, rank_a, rank_b, label, tab_label=""):
    """vs 페이지: 두 상품의 가격·순위 기록과 어느 쪽을 고를지 요약."""
    a, b = pair
    aa, ab = _hist_analysis(keys[0], a["id"]), _hist_analysis(keys[1], b["id"])
    rows = [
        ("수집 기간 최저~최고", _hist_price_range(aa), _hist_price_range(ab)),
        ("최근 7일 변동", _hist_d7(aa), _hist_d7(ab)),
        ("최근 순위(기록)", _hist_rank(aa), _hist_rank(ab)),
        ("지금 위치", _hist_lowest_now(aa), _hist_lowest_now(ab)),
    ]
    body = "".join(f'<tr><th scope="row">{escape(r[0])}</th><td>{escape(r[1])}</td><td>{escape(r[2])}</td></tr>' for r in rows)
    pa, pb = num(a.get("price")), num(b.get("price"))
    fa = (f"{rank_a}위 {a['name']}",)
    fb = (f"{rank_b}위 {b['name']}",)
    parts = []
    if pa and pb:
        if pa == pb:
            parts.append(f"두 상품의 표시가는 {won(pa)}으로 같습니다.")
        else:
            ch = f"{rank_a}위" if pa < pb else f"{rank_b}위"
            parts.append(f"표시가는 {ch} 상품이 {won(abs(pa - pb))} 더 쌉니다.")
    ra, rb = num(a.get("reviews")), num(b.get("reviews"))
    if ra or rb:
        parts.append(f"후기 수는 {f'{rank_a}위' if ra >= rb else f'{rank_b}위'} 상품이 {'많습니다' if ra != rb else '같습니다'} ({ra:,}개 vs {rb:,}개).")
    if a.get("rating") or b.get("rating"):
        parts.append(f"평점은 {rank_a}위 {a.get('rating') or '—'} vs {rank_b}위 {b.get('rating') or '—'}입니다.")
    if aa["n"] and ab["n"]:
        parts.append(f"가격 기록은 최대 {max(aa['n'], ab['n'])}일 치가 있으며, 7일 전과 비교한 변동은 표에 적었습니다.")
    else:
        parts.append("가격 기록이 부족한 상품은 '수집 데이터 부족'으로 적었습니다.")
    faq = [
        ("어느 쪽이 더 싼가요?",
         f"표시가는 {fa[0]} {won(pa)} vs {fb[0]} {won(pb)}입니다." if pa and pb else "가격 정보가 없는 상품이 있습니다."),
        ("최근 가격은 어떻게 움직였나요?",
         f"{rank_a}위 상품은 {_hist_d7(aa)}, {rank_b}위 상품은 {_hist_d7(ab)}입니다. 7일 전 기록이 없으면 임의로 비교하지 않습니다."),
        ("순위 기록은 어떤가요?",
         f"{rank_a}위 상품은 {_hist_rank(aa)}, {rank_b}위 상품은 {_hist_rank(ab)}입니다. 순위 기록은 랭킹킹이 쌓은 날짜 수만큼만 말합니다."),
        ("두 상품의 평점과 후기는 어떤가요?",
         f"평점은 {rank_a}위 {a.get('rating') or '—'} vs {rank_b}위 {b.get('rating') or '—'}, 후기 수는 {ra:,}개 vs {rb:,}개입니다. 평점·후기 수는 각 몰이 공개한 값만 옮겼습니다."),
        ("이 비교는 어떤 기준인가요?",
         f"{label} 공식 랭킹({tab_label})에서 같은 종류 낱말을 가진 두 상품 가운데 순위가 가장 높은 짝을 나란히 놓았습니다. 가격은 매일 아침 관측한 표시가라 쿠폰·배송비·옵션 차이는 반영되지 않았습니다."),
        ("가격 비교에 배송비가 포함되나요?",
         "각 몰 랭킹에 표시된 상품 가격만 옮겼습니다. 쿠폰·회원 등급·배송비·옵션은 빠져 있으니 결제 전 각 몰에서 확인하세요."),
    ]
    return (
        f'<section class="ranking-section"><h2>가격·순위 기록 분석</h2>'
        f'<p>{escape(" ".join(parts))}</p>'
        f'<div class="cmp-table vs-table"><table><thead><tr><th scope="col">기록</th>'
        f'<th scope="col">{escape(fa[0])}</th><th scope="col">{escape(fb[0])}</th></tr></thead>'
        f'<tbody>{body}</tbody></table></div>'
        f'<p class="ranking-basis">가격은 랭킹킹이 매일 관측한 실제 표시가 기록에서 계산했습니다. 기록이 부족하면 '
        f'「수집 데이터 부족」·「7일 전 기록 없음」으로 표시합니다.</p>'
        f'<h3>자주 묻는 질문</h3>{_faq_html(faq)}</section>')


# ── 🥊 인기상품 A vs B 비교 (vs/) ────────────────────────────────
VS_DIR = "vs"


def _vs_cell(v):
    return escape(str(v)) if v not in (None, "") else "—"


# 같은 '종류'로 볼 상품 낱말(긴 낱말 먼저). 이름에 같은 종류 낱말이 있는 상품끼리만 맞붙인다.
VS_TYPE_GROUPS = [
    ("화장지", ("화장지", "롤화장지", "두루마리")), ("티슈", ("티슈", "미용티슈", "물티슈")),
    ("생수", ("생수", "샘물", "미네랄워터", "워터")), ("우유", ("우유", "밀크")), ("두부", ("두부",)),
    ("라면", ("라면",)), ("감귤", ("감귤", "귤", "한라봉", "레드향", "천혜향")), ("딸기", ("딸기",)),
    ("사과", ("사과",)), ("쌀", ("쌀", "백미", "현미")), ("김", ("김밥용 김", "도시락김", "조미김", "구운 김")),
    ("견과", ("너츠", "견과", "아몬드", "호두")), ("돼지고기", ("삼겹살", "목살", "항정살", "우삼겹")),
    ("한우", ("한우", "등심", "채끝", "안심", "스테이크")), ("피자", ("피자",)), ("케이크", ("케이크", "케익")),
    ("초콜릿", ("초콜릿", "초코")), ("커피", ("커피", "원두", "캡슐")), ("비타민", ("비타민", "유산균", "오메가")),
    ("세럼", ("세럼", "앰플", "에센스")), ("토너", ("토너", "스킨")), ("크림", ("수분크림", "크림")),
    ("핸드크림", ("핸드크림",)), ("마스크팩", ("마스크팩", "스킨팩", "시트팩", "마스크")), ("패드", ("토너패드", "패드")),
    ("선크림", ("선크림", "선케어", "선스틱")), ("클렌저", ("클렌징", "폼클렌저", "클렌저")),
    ("향수", ("향수", "퍼퓸", "오 드 퍼퓸", "오드퍼퓸")), ("립", ("립밤", "립스틱", "립틴트", "립글로스")),
    ("샴푸", ("샴푸", "트리트먼트", "컨디셔너")),
    ("패딩", ("패딩", "다운", "눕시", "푸퍼")), ("아우터", ("자켓", "재킷", "점퍼", "블루종", "파카")),
    ("코트", ("코트",)), ("니트", ("니트", "스웨터", "가디건")), ("상의", ("터틀넥", "크루넥", "U넥", "티셔츠", "맨투맨", "후드")),
    ("하의", ("팬츠", "바지", "레깅스", "슬랙스", "청바지", "조거")), ("잠옷", ("파자마", "잠옷")),
    ("양말", ("양말", "삭스")), ("신발", ("운동화", "스니커즈", "러닝화", "부츠", "슬리퍼", "올스타", "보메로", "페가수스", "타즈")),
    ("소파", ("소파",)), ("침대", ("침대", "매트리스", "프레임")), ("수납장", ("붙박이장", "옷장", "수납장", "서랍장")),
    ("책상", ("책상", "테이블", "식탁")), ("의자", ("의자", "체어")),
    ("스마트폰", ("갤럭시 Z", "갤럭시 S", "갤럭시 A", "아이폰", "자급제")), ("태블릿", ("갤럭시 탭", "아이패드", "태블릿")),
    ("이어폰", ("버즈", "이어폰", "헤드폰", "에어팟")), ("워치", ("워치",)), ("노트북", ("노트북", "갤럭시 북")),
    ("TV", ("TV", "티비")), ("냉장고", ("냉장고",)), ("세탁기", ("세탁기", "건조기")), ("청소기", ("청소기",)),
    ("eSIM", ("eSIM", "이심", "유심", "e심")), ("상품권", ("상품권", "기프트카드", "모바일교환권")),
    ("비닐봉투", ("비닐봉투", "봉투", "비닐백", "지퍼백")), ("테이프", ("테이프",)), ("스푼·수저", ("젓가락", "숟가락", "수저", "스푼")),
    ("인형", ("인형", "말랑이")), ("안테나", ("안테나",)), ("충전기", ("충전기", "케이블", "보조배터리")),
]
VS_TYPE_WORDS = sorted(((w, g) for g, ws in VS_TYPE_GROUPS for w in ws), key=lambda x: -len(x[0]))
_VS_SHORT = {"김", "쌀", "귤", "TV", "초코", "다운", "스킨", "워치", "후드", "봉투", "프레임", "워터", "마스크", "패드", "크림", "밀크"}


def vs_types(name):
    """상품 이름에서 '종류' 묶음 이름들을 뽑는다. 짧은 낱말은 낱말 첫머리에서만 인정한다."""
    n = re.sub(r"\[[^\]]*\]|\([^)]*\)", " ", str(name or ""))
    found = set()
    for w, g in VS_TYPE_WORDS:
        if g in found:
            continue
        pat = re.escape(w)
        if w in _VS_SHORT:
            pat = r"(?:^|[\s/,+·)\]])" + pat + (r"(?![가-힣])" if len(w) == 1 else "")
        if re.search(pat, n, re.I):
            found.add(g)
    if "핸드크림" in found:   # '퍼퓸 핸드크림'은 향수가 아니라 핸드크림
        found -= {"향수", "크림"}
    return found


def vs_same_item(a, b):
    """같은 상품의 옵션·색만 다른 짝(갤럭시 Z 폴드8 vs 갤럭시 Z 폴드8 전용컬러)이면 True."""
    ka, kb = season_name_key(a.get("name")), season_name_key(b.get("name"))
    return bool(ka and kb and (ka == kb or ka in kb or kb in ka))


def vs_pick_pair(ranked, books=False):
    """순위가 가장 높은 상품부터 보면서, 같은 종류 낱말을 가진 다음 순위 상품이 있으면 그 짝을 고른다.

    돌려주는 값: (rank_a, a, rank_b, b, 종류 이름) 또는 None(오늘은 같은 종류 맞수가 없음)."""
    def kinds(p):
        cat = p.get("category") if isinstance(p.get("category"), dict) else {}
        return {"책"} if books or str(cat.get("large") or "") == "도서" else vs_types(p.get("name"))
    typed = [(r, p, kinds(p)) for r, p in ranked]
    for i, (ra, a, ta) in enumerate(typed):
        if not ta:
            continue
        for rb, b, tb in typed[i + 1:]:
            common = ta & tb
            if common and not vs_same_item(a, b):
                return ra, a, rb, b, sorted(common)[0]
    return None


VS_MADE = set()


def vs_pages():
    """몰마다 대표 탭의 1위와 같은 대분류 맞수(없으면 2위) 상품을 가격·평점·후기·가격 판정으로 나란히 놓는다.

    주소는 몰마다 하나(vs/{몰}.html)로 고정하고 상품은 매일 바뀐다(옛 주소가 404가 되지 않게).
    값은 몰 자료에 있는 것만 쓰고, 없는 값은 '—'로 둔다(추정·지어내기 없음). 자동차(판매 대수)는 뺀다.
    """
    made = []
    for key, cfg in MALLS.items():
        try:
            mall = data(key)
        except (OSError, ValueError):
            continue
        tabs = cfg["tabs"] or tuple(mall.get("tabs") or {})
        if not tabs or tabs[0] not in (mall.get("tabs") or {}):
            continue
        tab = mall["tabs"][tabs[0]]
        items = sorted(tab.get("items") or [], key=lambda x: num(x.get("rank")) or 999)
        prods = mall.get("products") or {}
        ranked = [(int(num(x.get("rank"))), prods.get(str(x["id"]))) for x in items[:TOP_N]]
        ranked = [(r, p) for r, p in ranked if p and p.get("type") != "vehicle"]
        if len(ranked) < 2:
            continue
        pick = vs_pick_pair(ranked, books=key in ("aladin", "yes24", "kyobo"))
        if not pick:
            # 오늘은 같은 종류끼리 붙일 짝이 없다 → 엉뚱한 비교 대신 몰 랭킹으로 넘긴다(옛 주소 404 방지, 검색 제외).
            OUTPUT[f"{VS_DIR}/{key}.html"] = redirect_page(
                site_url("malls/" + key + ".html"), mall["label"],
                title=f"{escape(mall['label'])} 인기순위 — 오늘은 같은 종류 맞수가 없어요 | 랭킹킹",
                body=f'오늘은 같은 종류끼리 비교할 짝이 없어 <a href="{escape(site_url("malls/" + key + ".html"))}">{escape(mall["label"])} 인기순위</a>로 옮깁니다.')
            continue
        rank_a, a, rank_b, b, kind = pick
        cat_note = f"같은 '{kind}' 종류에서 그다음으로 순위가 높은 상품"
        pair = [a, b]
        label = mall["label"]
        tab_label = tab.get("label") or ""
        day = title_date(mall["meta"].get("updatedAt"))
        path = f"{VS_DIR}/{key}.html"
        canonical = BASE + path
        title = f"{short(a['name'], 18)} vs {short(b['name'], 18)} — {label} {kind} 비교 | 랭킹킹"
        pa, pb = num(a.get("price")), num(b.get("price"))
        facts = []
        if pa > 0 and pb > 0:
            if pa == pb:
                facts.append(f"두 상품 가격은 {won(pa)}으로 같아요.")
            else:
                facts.append(f"{f'{rank_a}위' if pa < pb else f'{rank_b}위'} 상품이 {won(abs(pa - pb))} 더 싸요.")
        ra, rb = num(a.get("reviews")), num(b.get("reviews"))
        if ra > 0 or rb > 0:
            if ra != rb:
                facts.append(f"후기는 {f'{rank_a}위' if ra > rb else f'{rank_b}위'} 상품이 {max(ra, rb):,}개로 더 많아요.")
        desc = (f"{label} {tab_label} {kind} {rank_a}위 {short(a['name'], 22)} vs {rank_b}위 {short(b['name'], 22)}. "
                f"가격·평점·후기·가격 기록을 나란히 비교했습니다. {day} 기준, 매일 갱신.")
        verdicts = []
        for p in pair:
            v = verdict(price_obs(key, p["id"]), num(p.get("price"))) if num(p.get("price")) > 0 else None
            verdicts.append(verdict_html(v) if v else "판정 보류 (기록이 짧거나 오늘 가격이 아직 기록 전)")
        rows = [
            ("순위", f"{rank_a}위", f"{rank_b}위"),
            ("가격", value_label(a), value_label(b)),
            ("평점", a.get("rating"), b.get("rating")),
            ("후기 수", f"{ra:,}개" if ra else "", f"{rb:,}개" if rb else ""),
            ("브랜드", a.get("brand"), b.get("brand")),
            ("카테고리", a.get("categoryText"), b.get("categoryText")),
            ("한 줄 설명", a.get("summary"), b.get("summary")),
        ]
        body = "".join(f'<tr><th scope="row">{escape(r[0])}</th><td>{_vs_cell(r[1])}</td><td>{_vs_cell(r[2])}</td></tr>'
                       for r in rows)
        body += f'<tr><th scope="row">기록 가격 판정</th><td>{verdicts[0]}</td><td>{verdicts[1]}</td></tr>'
        links = []
        for p in pair:
            parts = []
            if p.get("productUrl"):
                parts.append(source(p["productUrl"], "공식 상품 보기"))
            parts += [link(lp, ll) for lp, ll in ROW_LINKS.get((key, str(p["id"])), [])]
            links.append(" · ".join(parts) or "—")
        body += f'<tr><th scope="row">링크</th><td>{links[0]}</td><td>{links[1]}</td></tr>'
        heads = "".join(
            f'<th scope="col">{thumb_html(p.get("image"), p["name"], emoji=mall_badge(key), kind="rk-thumb--sm", eager=True)}'
            f'<span>{escape(short(p["name"], 50))}</span></th>' for p in pair)
        content = (
            f'<section class="ranking-hero"><h1>{escape(short(a["name"], 40))} vs {escape(short(b["name"], 40))}</h1>'
            f'<p>{escape(label)} {escape(tab_label)}에서 같은 종류({escape(kind)})끼리 맞붙였어요. {rank_a}위 상품과, {escape(cat_note)}({rank_b}위)을 나란히 놓았어요. {escape(" ".join(facts))}</p>'
            f'<p>{escape(day)} 관측 기준 · 표시가와 몰이 공개한 평점·후기 수만 옮겼고, 쿠폰·배송비·옵션은 빠져 있어요.</p>'
            f'<p class="ranking-links">{link("malls/" + key + ".html", label + " 인기순위 TOP 30")} · '
            f'{link(VS_DIR + "/", "다른 몰 인기상품 A vs B")} · {link(COMPARE_DIR + "/", "같은 상품 몰별 최저가 비교")}</p></section>'
            f'<section class="ranking-section"><h2>한눈에 비교</h2>'
            f'<div class="cmp-table vs-table"><table><thead><tr><th scope="col">항목</th>{heads}</tr></thead>'
            f'<tbody>{body}</tbody></table></div>'
            f'<p class="ranking-basis">순위는 {escape(label)} 공식 랭킹({escape(tab_label)}) 기준이며 매일 바뀝니다. '
            f'가격 판정은 랭킹킹이 쌓은 관측 가격 기록과 비교한 결과예요.</p></section>'
        ) + _vs_analysis_html(pair, (key, key), rank_a, rank_b, label, tab_label)
        page(path, title, desc, content, ranking=True, jsonld=ld_json({
            "@context": "https://schema.org",
            "@graph": [
                {"@type": "WebPage", "@id": canonical + "#page", "url": canonical, "name": title,
                 "description": desc, "inLanguage": "ko-KR", "isPartOf": website_ref()},
                {"@type": "BreadcrumbList", "@id": canonical + "#breadcrumb", "itemListElement": [
                    {"@type": "ListItem", "position": 1, "name": SITE, "item": BASE},
                    {"@type": "ListItem", "position": 2, "name": "인기상품 A vs B 비교", "item": BASE + VS_DIR + "/"},
                    {"@type": "ListItem", "position": 3, "name": f"{label} 인기상품 비교", "item": canonical}]},
                {"@type": "ItemList", "@id": canonical + "#pair", "numberOfItems": 2,
                 "itemListElement": [{"@type": "ListItem", "position": i, "item": product_node(p, canonical)}
                                     for i, p in enumerate(pair, 1)]},
            ],
        }))
        LAST_MOD[path] = str(mall["meta"].get("updatedAt") or "")[:10] or kst_now().date().isoformat()
        made.append({"key": key, "label": label, "a": a, "b": b, "ra": rank_a, "rb": rank_b, "kind": kind, "path": path})
        VS_MADE.add(path)
    if not made:
        return made
    cards = "".join(
        f'<li class="rk-card"><a href="{escape(site_url(m["path"]))}">'
        + thumb_html(m["a"].get("image"), m["a"]["name"], emoji=mall_badge(m["key"]), kind="rk-thumb--card")
        + '<span class="rk-card-body">'
        f'<span class="rk-card-badge">{escape(m["label"])} · {escape(m["kind"])} {m["ra"]}위 vs {m["rb"]}위</span>'
        f'<span class="rk-card-title">{escape(short(m["a"]["name"], 30))} vs {escape(short(m["b"]["name"], 30))}</span>'
        f'<span class="rk-card-meta">{escape(value_label(m["a"]))} vs {escape(value_label(m["b"]))}</span>'
        '</span></a></li>' for m in made)
    month = title_month(data("index").get("updatedAt"))
    page(f"{VS_DIR}/", f"인기상품 A vs B 비교 — {len(made)}개 쇼핑몰 같은 종류 맞대결 ({month}) | 랭킹킹",
         f"다이소·올리브영·무신사 등 {len(made)}개 쇼핑몰에서 오늘 순위가 높은 상품을 같은 종류 맞수와 가격·평점·후기 수로 나란히 비교했습니다. 매일 아침 갱신됩니다.",
         f'<section class="ranking-hero"><h1>인기상품 A vs B 비교 — {len(made)}개 쇼핑몰</h1>'
         f'<p>몰마다 오늘 순위가 높은 상품을 같은 종류(화장지는 화장지끼리, 소파는 소파끼리) 맞수와 짝지어 무엇이 더 싸고 후기가 많은지 나란히 놓았어요. 매일 아침 순위가 바뀌면 같이 바뀝니다.</p>'
         f'<p class="ranking-links">{link("total.html", "통합 랭킹 TOP 100")} · {link(COMPARE_DIR + "/", "같은 상품 몰별 최저가 비교")} · '
         f'{link(TOPIC_TORRIDEN_ANUA, "토리든 vs 아누아 세럼 비교")} · {link(TOPIC_HEATTECH, "히트텍 종류 비교")}</p></section>'
         f'<section><h2>몰별 같은 종류 맞대결</h2><ul class="rk-cards" role="list">{cards}</ul></section>',
         ranking=True)
    LAST_MOD[f"{VS_DIR}/"] = str(data("index").get("updatedAt") or "")[:10] or kst_now().date().isoformat()
    return made


_YM_STAMP = r"(?:\d{4}년 \d{1,2}월 )?"


def stamp_month_titles(index):
    """홈(index.html)·통합 랭킹(total.html) 제목에 'YYYY년 M월'을 넣는다. 매일 빌드 때 새 달로 바뀐다.

    <title>의 '— ' 바로 뒤에 넣고(공유 문구인 og:title은 그대로 둔다), 이미 들어 있던 'YYYY년 M월 '은 지우고 다시 넣어 여러 번 돌려도 같다.
    """
    ym = title_month(index.get("updatedAt"))
    if not ym:
        return
    for path in ("index.html", "total.html"):
        html = OUTPUT.get(path) or (ROOT / path).read_text()
        html = re.sub(r"(<title>[^<]*?— )" + _YM_STAMP, lambda m: m.group(1) + ym + " ", html, count=1)
        OUTPUT[path] = html


def redirect_page(target, name, *, title=None, body=None):
    """예전 주소를 새 주소로 넘기는 작은 안내 페이지(meta refresh + canonical)."""
    t = escape(target)
    label = escape(short(str(name or "상품"), 60))
    title = title or f"{label} 가격·순위 기록 — 주소가 바뀌었어요 | 랭킹킹"
    body = body or f'<a href="{t}">{label} 가격·순위 기록</a>으로 옮겼습니다.'
    return f"""<!doctype html>
<html lang="ko">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{title}</title>
  <meta name="robots" content="noindex, follow">
  <link rel="canonical" href="{t}">
  <meta http-equiv="refresh" content="0; url={t}">
  <script>location.replace({json.dumps(target)} + location.hash);</script>
</head>
<body>
  <p>{body}</p>
</body>
</html>
"""


def unit_price_item_redirects():
    """단위 가격 상품(한샘 맞춤설계 '9만원대/자')의 예전 기록 페이지를 몰 랭킹 페이지로 넘긴다.

    예전에는 '9'를 9원으로 읽어 '최저 9원' 기록 페이지가 만들어졌다. 원 단위 기록이 없으니
    기록 페이지를 다시 만들지 않고, 그대로 두면 freeze_old_items()가 틀린 값을 남겨 두므로
    몰 페이지로 넘기는 안내 페이지로 바꾼다(사이트맵에서도 빠진다).
    """
    for key in price_sanity.UNIT_PRICE_RULES:
        try:
            products = data(key).get("products") or {}
        except (OSError, ValueError):
            continue
        target = site_url(f"malls/{key}.html")
        for pid, p in products.items():
            if num(p.get("price")) > 0 or not p.get("metricText"):
                continue
            for file in sorted((ROOT / ITEM_DIR).glob(f"{key}-{slugify_id(pid)}*.html")):
                rest = file.name[len(f"{key}-{slugify_id(pid)}"):]
                if rest != ".html" and not rest.startswith("-"):
                    continue        # 1029514 와 10295140 처럼 앞자리만 같은 다른 상품은 건드리지 않는다.
                path = f"{ITEM_DIR}/{file.name}"
                if path in OUTPUT:
                    continue
                label = escape(short(str(p.get("name") or "상품"), 60))
                OUTPUT[path] = redirect_page(
                    target, p.get("name"),
                    title=f"{label} — 가격은 1자당 가격대라 기록하지 않아요 | 랭킹킹",
                    body=(f'{label}은(는) 한샘몰이 {escape(str(p["metricText"]))}처럼 1자(30cm)당 가격대로만 '
                          f'보여 주는 맞춤 상품이라 원 단위 가격 기록을 만들지 않습니다. '
                          f'<a href="{escape(target)}">한샘몰 인기랭킹</a>에서 지금 순위를 보세요.'))
                ITEM_REDIRECTS.add(path)


ITEM_RELATED_MARK = '<section><h2>같은 몰의 기록</h2>'
ITEM_RELATED_SAME = 4    # 같은 몰에서 순위가 가까운 상품 기록
ITEM_RELATED_OTHER = 2   # 다른 몰의 같은 대분류 상품 기록


def item_cat(p):
    cat = p.get("category") if isinstance(p, dict) else None
    return str((cat or {}).get("large") or "").strip() if isinstance(cat, dict) else ""


def related_items(m, made):
    """한 상품 기록 페이지에 붙일 다른 상품 기록(색인되는 페이지만, 자기 자신 제외)."""
    pool = [x for x in made if x["path"] != m["path"] and x["indexable"]]
    rank = m["rank"] or 10 ** 6
    same = sorted((x for x in pool if x["m"] == m["m"]),
                  key=lambda x: (abs((x["rank"] or 10 ** 6) - rank), -x["n"], x["name"]))[:ITEM_RELATED_SAME]
    other = []
    if m["cat"]:
        seen_malls = set()
        for x in sorted((x for x in pool if x["m"] != m["m"] and x["cat"] == m["cat"]),
                        key=lambda x: (-x["n"], x["rank"] or 10 ** 6, x["name"])):
            if x["m"] in seen_malls:
                continue
            seen_malls.add(x["m"])
            other.append(x)
            if len(other) >= ITEM_RELATED_OTHER:
                break
    return same, other


def related_card(x):
    return ('<li class="rk-prod"><a href="' + escape(site_url(x["path"])) + '">'
            + thumb_html(x["img"], x["name"], emoji=x["emoji"])
            + '<span class="rk-prod-body">'
            f'<span class="rk-prod-name">{escape(short(x["name"], 62))}</span>'
            f'<span class="rk-prod-price">{won(x["now"])}</span>'
            f'<span class="rk-prod-meta">{escape(x["ml"])}'
            + (f' {x["rank"]}위' if x["rank"] else "")
            + f' · {x["n"]}일 기록 · 최저 {won(x["low"])}</span>'
            '</span></a></li>')


def add_related_items():
    """만든 상품 기록 페이지마다 '함께 보면 좋은 상품 기록' 칸을 '같은 몰의 기록' 앞에 넣는다.

    모든 페이지를 만든 뒤에야 서로의 주소를 알 수 있어서, OUTPUT 에 들어간 HTML 에 덧붙인다.
    """
    for m in ITEM_MADE:
        html = OUTPUT.get(m["path"])
        if not html or html.count(ITEM_RELATED_MARK) != 1:
            continue
        same, other = related_items(m, ITEM_MADE)
        if not same and not other:
            continue
        parts = ['<section class="ranking-section rk-related"><h2>함께 보면 좋은 상품 기록</h2>']
        if same:
            parts.append(f'<p class="ranking-basis">{escape(m["ml"])}에서 순위가 가까운 상품의 가격·순위 기록입니다.</p>'
                         f'<ul class="rk-prods" role="list">{"".join(related_card(x) for x in same)}</ul>')
        if other:
            parts.append(f'<p class="ranking-basis">다른 몰의 같은 분류({escape(m["cat"])}) 상품 기록입니다.</p>'
                         f'<ul class="rk-prods" role="list">{"".join(related_card(x) for x in other)}</ul>')
        parts.append('</section>')
        OUTPUT[m["path"]] = html.replace(ITEM_RELATED_MARK, "".join(parts) + ITEM_RELATED_MARK)


def item_pages():
    """가격 기록이 쌓인 상품 중 랭킹 등장 횟수 상위 300개 + 몰별 최소 ITEM_MALL_MIN개의 정적 페이지.

    가격은 data/price-history의 실제 관측값만 쓰고, 순위는 data/rank-history에
    쌓인 날짜별 값만 쓴다(없는 날은 빈 칸).
    """
    ITEM_MADE.clear()
    ITEM_NOINDEX.clear()
    ITEM_REDIRECTS.clear()
    cand = []
    for key in MALLS:
        try:
            mall = data(key)
        except (OSError, ValueError):
            continue
        hist = price_history(key) or {}
        days = [str(x)[:10] for x in (hist.get("days") or [])]
        for pid, values in (hist.get("series") or {}).items():
            pid = str(pid)
            obs = [(days[i], int(v)) for i, v in enumerate(values or [])
                   if i < len(days) and isinstance(v, (int, float)) and not isinstance(v, bool) and v > 0]
            if len(obs) < 2:
                continue
            p = (mall.get("products") or {}).get(pid)
            if not p or p.get("type") == "vehicle" or num(p.get("price")) <= 0:
                continue
            cand.append({"m": key, "ml": mall["label"], "id": pid, "p": p, "obs": obs,
                         "n": len(obs), "reviews": num(p.get("reviews"))})
    cand.sort(key=lambda c: (-c["n"], -c["reviews"], c["p"].get("name") or ""))
    # 몰이 한쪽으로 쫄리지 않게 몰당 상한을 두고 300개를 꾗는다.
    per_mall, picked = {}, []
    for c in cand:
        if per_mall.get(c["m"], 0) >= ITEM_PER_MALL_CAP:
            continue
        per_mall[c["m"]] = per_mall.get(c["m"], 0) + 1
        picked.append(c)
        if len(picked) >= ITEM_PAGE_CAP:
            break
    # 몰 랭킹 페이지에서 이어질 곳이 없는 몰이 없도록, 지금 보이는 상품을 순위 순으로 더 채운다.
    by_id = {(c["m"], c["id"]): c for c in cand}
    chosen = {(c["m"], c["id"]) for c in picked}
    for key in {c["m"]: None for c in cand}:
        tabs = data(key).get("tabs") or {}
        shown = sorted((int(it["rank"]), n, str(it["id"]))
                       for n, t in enumerate(MALLS[key]["tabs"] or tuple(tabs)) for it in tabs[t]["items"][:TOP_N])
        ids = list(dict.fromkeys((key, pid) for _, _, pid in shown))
        lack = ITEM_MALL_MIN - sum(1 for k in ids if k in chosen)
        for k in [k for k in ids if k in by_id and k not in chosen][:max(0, lack)]:
            chosen.add(k)
            picked.append(by_id[k])
    # 새해 리셋(newyear/) 카드 클릭이 상품 기록으로 이어지게, 그 상품들도 기록 페이지를 만든다.
    for _gid, _label, _words, _note in NEWYEAR_GROUPS:
        for x in newyear_picks(_words):
            k = (x["m"], x["id"])
            if k in by_id and k not in chosen:
                chosen.add(k)
                picked.append(by_id[k])
    picked.sort(key=lambda c: -c["n"])  # 목록 페이지는 관측 일수 순

    slugs = item_slugs()
    for c in picked:
        key, pid, p, obs = c["m"], c["id"], c["p"], c["obs"]
        old_slug = f"{key}-{slugify_id(pid)}"
        words = slugs.setdefault(f"{key}:{pid}", name_slug(p.get("name")))
        slug = f"{old_slug}-{words}" if words else old_slug
        path = f"{ITEM_DIR}/{slug}.html"
        canonical = site_url(path)
        if slug != old_slug and (ROOT / ITEM_DIR / f"{old_slug}.html").exists():
            # 예전 주소(item/{몰}-{ID}.html)는 새 한글 주소로 넘기는 안내 페이지로 남긴다(링크·검색 유입이 끊기지 않게).
            OUTPUT[f"{ITEM_DIR}/{old_slug}.html"] = redirect_page(canonical, p.get("name"))
            ITEM_REDIRECTS.add(f"{ITEM_DIR}/{old_slug}.html")
        prices = [v for _, v in obs]
        low, high = min(prices), max(prices)
        flat = low == high          # 관측 기간 내 가격 변동 0원 → 얇은 페이지라 noindex·사이트맵 제외
        indexable = ITEM_INDEX_ALLOWED and (c["n"] >= ITEM_INDEX_MIN_DAYS) and not flat   # 가격 기록 7일 이상만 색인 허용
        avg = round(sum(prices) / len(prices))
        now = num(p.get("price")) or prices[-1]
        low_day = next(d for d, v in obs if v == low)
        rh = rank_history(key)
        ranks = rh["ranks"].get(pid) or {}
        best_rank = min(ranks.values()) if ranks else None
        ctx = None
        for tab_key, tab in (data(key).get("tabs") or {}).items():
            for it in tab.get("items") or []:
                if str(it.get("id")) == pid:
                    ctx = (tab, it)
                    break
            if ctx:
                break
        rank_now = int(ctx[1].get("rank") or 0) if ctx else 0
        move = move_html(ctx[1]) if ctx else ""
        name = p["name"]
        title = (f"{short(name, 34)} 가격·순위 기록 — {obs[0][0]}~{obs[-1][0]} 관측, "
                 f"최저 {won(low)} | 랭킹킹")
        desc = (f"{c['ml']}에서 {obs[0][0]}부터 {obs[-1][0]}까지 {c['n']}일 관측한 '{short(name, 60)}'의 "
                f"가격과 순위 기록입니다. 최저 {won(low)}({low_day}), 최고 {won(high)}, 평균 {won(avg)}, 현재 {won(now)}.")
        rows = []
        prev = None
        for d, v in obs:
            change = ""
            if prev is not None and v != prev:
                pct = (v - prev) / prev
                arrow = "▼" if v < prev else "▲"
                cls = "price-down" if v < prev else "price-up"
                change = f'<span class="{cls}">{arrow} {abs(pct):.1%}</span>'
            rank_cell = (f'{ranks[d]}위' if d in ranks else '—')
            rows.append(f'<tr><td>{escape(d)}</td><td class="num">{won(v)}</td>'
                        f'<td class="num">{change or "—"}</td><td class="num">{rank_cell}</td></tr>')
            prev = v
        rank_note = (f'관측한 {len(ranks)}일 동안 가장 높은 순위는 {best_rank}위입니다.'
                     if ranks else "순위 기록은 이 페이지를 만든 날부터 쌓입니다. 다음 갱신부터 날짜별 순위가 채워집니다.")
        judge = verdict(obs, now)
        low_flag = ('<span class="rk-low-flag">기록 중 최저가</span>'
                    if judge and judge["lowest"] else "")
        three = (
            f'<div class="rk-three">{verdict_html(judge)}<dl>'
            f'<div><dt>기록 중 최고</dt><dd>{won(high)}</dd></div>'
            f'<div class="is-now"><dt>지금</dt><dd>{won(now)}{low_flag}</dd></div>'
            f'<div><dt>기록 중 최저</dt><dd>{won(low)} <small>({escape(low_day)})</small></dd></div>'
            f'</dl><p class="rk-three-note">{escape(obs[0][0])}부터 {c["n"]}일 기록한 값입니다 · '
            f'{fresh_html(mall_updated(key))}</p></div>')
        code = str((p.get("extra") or {}).get("품번") or "").strip()
        code_line = (f'<p>품번 <strong>{escape(code)}</strong> — {escape(c["ml"])} 상품번호(품번)입니다. '
                     '매장에서 같은 상품을 찾을 때 상품명과 함께 이 번호를 쓰면 편합니다.</p>' if code else "")
        sale_link = (f' · {link(SAMSUNG_SALE_PATH, "삼성 세일 기준가")}'
                     if key == "samsung" and pid in samsung_sale_ids() else "")
        chicken = chicken_label(p)
        chicken_line = (f'<p class="chicken-line">{escape(chicken)}'
                        '<span>· 치킨 한 마리 2만 원 기준</span></p>') if chicken else ""
        fx_line = (f'<p class="rk-fx">현지 가격 {escape(str(p["originalPrice"]))}'
                   + (f' · 적용 환율 {escape(str(p["fxRateText"]))}' if p.get("fxRateText") else "")
                   + (f' ({escape(str(p["fxAsOf"]))} 기준)' if p.get("fxAsOf") else "")
                   + f' · {escape(str(p.get("fxNote") or "관세·배송비 별도"))}</p>') if p.get("originalPrice") else ""
        content = (
            f'<section class="ranking-hero"><div class="rk-hero-media">'
            f'{thumb_html(p.get("image"), name, emoji=mall_badge(key), kind="rk-thumb--lg", eager=True)}'
            f'<div><h1>{escape(name)} 가격·순위 기록</h1>'
            f'{three}'
            f'{buy_advice_html(buy_advice(obs, judge))}'
            f'<p>{escape(c["ml"])}에서 {c["n"]}일 동안 매일 관측한 표시가입니다. '
            f'최저 {won(low)} · 최고 {won(high)} · 평균 {won(avg)} · 현재 {won(now)}</p>'
            f'{chicken_line}'
            f'{fx_line}'
            f'<p>관측 기간 {obs[0][0]} ~ {obs[-1][0]} · 현재 순위 {rank_now}위 {move} · {escape(rank_note)}</p>'
            f'{code_line}'
            f'<p class="ranking-links"><a class="ranking-app" href="{app_url(key, None, pid)}">랭킹킹 앱에서 상품 보기 →</a> '
            f'{link("malls/" + key + ".html", c["ml"] + " 전체 순위")} '
            + (f'· {source(p["productUrl"], "판매처 보기")} ' if p.get("productUrl") else "")
            + f'· {link(COMPARE_DIR + "/", "몰별 최저가 비교")}{sale_link}</p></div></div></section>'
            f'<section class="ranking-section"><h2>가격 추이</h2>'
            f'<p class="ranking-basis">관측한 날만 선으로 잇습니다. 값이 없는 날은 건너뜁니다.</p>'
            f'{spark_svg(obs, name)}</section>'
            f'<section class="ranking-section"><h2>날짜별 가격·순위</h2>'
            f'<p class="ranking-basis">순위는 그날 랭킹에서 관측된 값이며, 기록이 없는 날은 — 입니다.</p>'
            '<div class="cmp-table"><table><thead><tr><th scope="col">날짜</th><th scope="col">가격</th>'
            f'<th scope="col">전일 대비</th><th scope="col">순위</th></tr></thead><tbody>{"".join(rows)}</tbody></table></div></section>'
            f'<section><h2>같은 몰의 기록</h2><p>{link(ITEM_DIR + "/", "가격 기록이 쌓인 상품 모아보기")} · '
            f'{link("malls/" + key + ".html", c["ml"] + " 인기순위")} · {link("weekly/", "이번 주 가격 내린 상품")}</p></section>'
        )
        page(path, title, desc, content, ranking=True, noindex=not indexable, jsonld=ld_json({
            "@context": "https://schema.org",
            "@graph": [
                {"@type": "WebPage", "@id": canonical + "#page", "url": canonical,
                 "name": title, "description": desc, "inLanguage": "ko-KR",
                 "dateModified": obs[-1][0], "isPartOf": website_ref()},
                {"@type": "BreadcrumbList", "@id": canonical + "#breadcrumb", "itemListElement": [
                    {"@type": "ListItem", "position": 1, "name": SITE, "item": BASE},
                    {"@type": "ListItem", "position": 2, "name": "가격·순위 기록", "item": BASE + ITEM_DIR + "/"},
                    {"@type": "ListItem", "position": 3, "name": short(name, 60), "item": canonical}]},
                product_node(p, canonical),
            ],
        }))
        LAST_MOD[path] = obs[-1][0]
        if not indexable:
            ITEM_NOINDEX.add(path)
        ITEM_MADE.append({"slug": slug, "m": key, "id": pid, "ml": c["ml"], "name": name, "low": low,
                          "now": now, "n": c["n"], "path": path, "rank": rank_now, "flat": flat,
                          "indexable": indexable,
                          "cat": item_cat(p),
                          "img": image_url(p.get("image")), "emoji": mall_badge(key)})

    add_related_items()   # 🔗 상품 기록끼리 서로 잇기(같은 몰 순위가 가까운 상품 + 다른 몰 같은 분류)
    if ITEM_MADE:
        rows = "".join(
            '<li class="rk-prod"><a href="' + escape(site_url(m["path"])) + '">'
            + thumb_html(m["img"], m["name"], emoji=m["emoji"])
            + '<span class="rk-prod-body">'
            f'<span class="rk-prod-name">{escape(short(m["name"], 62))}</span>'
            f'<span class="rk-prod-price">{won(m["now"])}</span>'
            f'<span class="rk-prod-meta">{escape(m["ml"])} · {m["n"]}일 관측 · 최저 {won(m["low"])}</span>'
            '</span></a></li>'
            for m in ITEM_MADE)
        with_photo = sum(1 for m in ITEM_MADE if m["img"])
        page(f"{ITEM_DIR}/",
             f"상품별 가격·순위 기록 — 랭킹에 오른 {len(ITEM_MADE)}개 상품 | 랭킹킹",
             (f"19개 쇼핑몰 랭킹에 자주 오른 상품과 몰별 상위 상품 {len(ITEM_MADE)}개의 날짜별 가격과 순위 기록입니다. "
              "최저·최고·평균과 추이 그래프, 전일 대비 변동을 함께 봅니다."),
             f'<section class="ranking-hero"><h1>상품별 가격·순위 기록</h1>'
             f'<p>랭킹킹이 매일 같은 상품 ID로 관측한 가격 기록 중, 랭킹에 자주 오른 상품과 몰별 상위 상품 {len(ITEM_MADE)}개를 골랐습니다. '
             f'날짜별 가격과 순위 변동, 최저·최고·평균을 한 페이지에 정리했습니다.</p>'
             f'<p>순위 기록은 이 페이지를 만든 날부터 날짜별로 쌓입니다. 관측하지 못한 날은 건너뜜니다.</p>'
             f'<p class="ranking-links">{link(COMPARE_DIR + "/", "몰별 최저가 비교")} · '
             f'{link("weekly/", "이번 주 가격 내린 상품")} · {link("total.html", "통합 랭킹 TOP 100")}</p></section>'
             f'<section><h2>가장 자주 순위에 오른 상품 — 사진으로 먼저 보기</h2>'
             f'<p class="ranking-basis">카드 사진은 각 몰의 공식 상품 사진이고, 가격은 오늘 관측값입니다'
             + (f' ({with_photo}/{len(ITEM_MADE)}개 상품 사진 있음)' if with_photo else '') + '. '
             '관측 일수가 많은 순서입니다.</p>'
             f'<ul class="rk-prods" role="list">{rows}</ul></section>',
             ranking=True)
        LAST_MOD[f"{ITEM_DIR}/"] = kst_now().date().isoformat()
    unit_price_item_redirects()
    return ITEM_MADE


def freeze_old_items():
    """대상에서 빠져 더 갱신되지 않는 item/ 페이지를 '그날까지의 기록'으로 바꾼다.

    파일은 지우지 않는다(검색으로 들어온 사람이 빈 화면을 보지 않게). '현재' 표현을
    '마지막 관측'으로 바꾸고, 판매 중이라고 알리는 Product 구조화 데이터는 뺀다.
    상품이 다시 대상이 되면 item_pages()가 새로 만들므로 안내는 저절로 사라진다.
    """
    if not ITEM_MADE:           # 자료를 못 읽은 날 멀쩡한 페이지까지 바꾸지 않는다.
        return 0
    count = 0
    for file in sorted((ROOT / ITEM_DIR).glob("*-*.html")):
        text = file.read_text()
        last = re.search(r"관측 기간 \d{4}-\d{2}-\d{2} ~ (\d{4})-(\d{2})-(\d{2})", text)
        if f"{ITEM_DIR}/{file.name}" in OUTPUT or "data-frozen=" in text or not last:
            continue
        y, m, d = (int(x) for x in last.groups())
        text = text.replace("</h1>", (
            f'</h1><p class="stale-badge" role="status" data-frozen="{y}-{m:02d}-{d:02d}">'
            f'📌 {y}년 {m}월 {d}일까지의 기록입니다. 이 페이지는 더 갱신하지 않아 지금 가격·순위와 다를 수 있습니다.</p>'), 1)
        text = re.sub(r"([·,]) 현재 (?=[\d,]+원)", r"\1 마지막 관측 ", text)
        text = text.replace("· 현재 순위 ", "· 마지막 순위 ", 1)
        # 3줄 카드: '지금'을 '마지막 기록'으로, 오늘 기준 판정·최저가 표시는 뺀다.
        text = text.replace("<dt>지금</dt>", "<dt>마지막 기록</dt>")
        text = re.sub(r'<span class="rk-verdict[^"]*"><b>[^<]*</b> <span>[^<]*</span></span>', "", text)
        text = text.replace('<span class="rk-low-flag">기록 중 최저가</span>', "")

        def drop_product(match):
            node = json.loads(match.group(1))
            node["@graph"] = [x for x in node["@graph"] if x.get("@type") != "Product"]
            return ld_json(node)
        text = re.sub(r'<script type="application/ld\+json">(.*?)</script>', drop_product, text, flags=re.S)
        file.write_text(text)
        count += 1
    return count


# ── 🎄 시즌 기획 페이지 (season/) ─────────────────────────────────
# 짧은 낱말은 글자 일부로 맞추면 엉뚱한 상품이 걸린다('립'→바베큐폭립·Z 플립, '트리'→트리머, '차'→자동차).
# 이 낱말들은 낱말 머리에서만 맞추고, 아래 예외로 시작하면 버린다.
SEASON_HEAD_ONLY = {"립", "트리", "향", "차", "니트", "펜", "꿀", "바디", "사과", "노트", "모자", "만화"}
SEASON_HEAD_BLOCK = {"트리": ("트리머", "트리트먼트", "트리플"), "차": ("차량", "차단", "차이", "차저", "차렵"),
                     "향": ("향상",), "바디": ("바디수트", "바디슈트"), "펜": ("펜던트",), "니트": ("니트릴",)}
# 어느 시즌이든 선물 랭킹에 넣지 않을 것(결혼·돌잔치 답례품, 이발기 등)
SEASON_SKIP_ALL = ("답례품", "답례", "청첩장", "돌잔치", "결혼식", "웨딩", "트리머", "바리깡", "이발기", "제모기", "VPN", "고무장갑")


def season_tokens(text):
    return [t for t in re.split(r"[^0-9A-Za-z가-힣]+", text) if t]


def season_word_hits(text, words, tokens=None):
    """상품 글에서 맞은 낱말들. 짧은 낱말은 낱말 머리에서만, 예외 낱말로 시작하면 뺀다."""
    tokens = season_tokens(text) if tokens is None else tokens
    hits = []
    for w in words:
        if w in SEASON_HEAD_ONLY:
            block = SEASON_HEAD_BLOCK.get(w, ())
            if any(t.startswith(w) and not any(t.startswith(b) for b in block) for t in tokens):
                hits.append(w)
        elif w in text:
            hits.append(w)
    return hits


def season_name_key(name):
    """같은 상품이 몰·탭마다 조금씩 다른 이름으로 올라와도 한 번만 보이게 하는 열쇠."""
    t = re.sub(r"\[[^\]]*\]|\([^)]*\)|【[^】]*】", " ", str(name or ""))
    return re.sub(r"[^0-9A-Za-z가-힣]+", "", t).lower()[:24]


SEASON_GROUPS = (
    ("🎁 뷰티·향기", ("향수", "디퓨저", "캔들", "핸드크림", "립밤", "립스틱", "립글로스", "립틴트", "트리트먼트", "크림", "세럼", "마스크팩", "미스트",
                    "바디", "섀도", "네일", "향", "토너", "앰플", "스킨팩", "헤어")),
    ("🍫 식품·다과", ("초콜릿", "케이크", "쿠키", "과자", "커피", "차", "와인", "홍삼", "한과", "약과",
                    "견과", "젤리", "캔디", "과일", "한우", "정육", "갈비", "굴비", "곶감", "참기름", "들기름",
                    "사과", "정과", "강정", "꿀")),
    ("🕯 리빙·홈", ("텀블러", "머그", "담요", "쿠션", "조명", "무드등", "트리", "오너먼트", "그릇",
                   "접시", "수납", "방향제")),
    ("🧣 패션·잡화", ("머플러", "목도리", "장갑", "양말", "니트", "가디건", "가방", "지갑", "스카프",
                    "모자", "슬리퍼", "패딩")),
    ("✏️ 문구·취미", ("다이어리", "스티커", "펜", "노트", "퍼즐", "레고", "피규어", "보드게임", "키링", "만화")),
    ("📚 책", ("도서", "소설", "에세이", "베스트")),
)

SEASONS = (
    dict(
        key="christmas", name="크리스마스 선물 랭킹", emoji="🎄",
        path=f"{SEASON_DIR}/christmas.html",
        start=date(2026, 11, 15), end=date(2026, 12, 26),
        title="크리스마스 선물 랭킹 — 지금 많이 사는 선물 TOP {n} ({date}) | 랭킹킹",
        desc=("크리스마스 선물을 고를 때 참고할 수 있게, 19개 쇼핑몰 랭킹에서 상품명·카테고리에 선물·겨울·파티 관련 "
              "낱말이 있는 상품을 모아 가격과 순위로 정리했습니다. 1만·3만·7만 원 예산별 오늘 1등도 함께 골라 "
              "두었으니 다이소 소품부터 올리브영·무신사·카카오 선물하기까지 한 번에 비교하세요."),
        keywords=("크리스마스", "산타", "루돌프", "트리", "오너먼트", "겨울", "선물세트", "선물", "파티", "케이크",
                  "초콜릿", "캔들", "디퓨저", "머그", "텀블러", "니트", "머플러", "장갑", "양말", "담요", "다이어리",
                  "키링", "스티커", "향수", "핸드크림", "립밤", "립스틱", "마스크팩"),
        # 알리익스프레스는 상품명이 검색어 나열이라 '선물' 낱말이 거의 다 들어 있다. 시즌 랭킹에선 뺀다.
        skip_malls=("aliexpress",),
        tip=("같은 낱말이 들어 있어도 선물용 포장이 되는지, 받는 사람 주소가 필요 없는 모바일 쿠폰인지 확인하세요. "
             "배송 마감일이 지나면 매장 픽업이나 모바일 쿠폰으로 바꾸는 편이 안전합니다."),
    ),
    dict(
        key="newyear", name="새해 준비 랭킹", emoji="🌅",
        path=f"{SEASON_DIR}/newyear.html",
        start=date(2026, 12, 19), end=date(2027, 1, 20),
        title="2027 새해 준비 랭킹 — 지금 많이 사는 달력·건강·정리템 TOP {n} ({date}) | 랭킹킹",
        desc=("2027년 새해를 준비할 때 참고할 수 있게, 쇼핑몰 랭킹에서 달력·다이어리·플래너·정리수납·홈트·건강 "
              "관련 낱말이 상품명에 실제로 있는 상품만 모아 가격과 순위로 정리했습니다. 연도 낱말만 있는 상품과 "
              "시험 교재는 빼고, 기록·정리 상품을 위로 올려 지금 많이 사는 상품을 한 번에 비교하세요."),
        skip_malls=("aliexpress",),
        # "2027"·"새해" 같은 연도 낱말만으로는 넣지 않는다. 시험 교재가 새해 상품으로 들어오는 것을 막는다.
        skip=("한국사능력검정", "기출", "개념서", "판서노트", "수험", "검정시험"),
        keywords=("다이어리", "플래너", "달력", "캘린더", "스케줄러", "가계부", "정리", "수납",
                  "요가매트", "덤벨", "홈트", "폼롤러", "프로틴", "멀티비타민", "영양제", "유산균",
                  "체중계", "줄넘기"),
        boost_words=("다이어리", "플래너", "달력", "캘린더", "스케줄러", "가계부", "정리", "수납"),
        health_words=("프로틴", "멀티비타민", "영양제", "유산균"),
        health_cap=6,
        tip=("다이어리·플래너는 날짜가 적힌 '데이트형'인지 직접 쓰는 '만년형'인지 먼저 확인하세요. "
             "1월 중순이 지나면 신년 다이어리 할인이 커지는 경우가 많습니다."),
    ),
    dict(
        key="seollal", name="설 선물세트 랭킹", emoji="🧧",
        path=f"{SEASON_DIR}/seollal.html",
        start=date(2026, 12, 19), end=date(2027, 2, 15),
        title="설 선물 추천 2027 — 예산·받는 사람별 랭킹 ({date}) | 랭킹킹",
        desc=("2027년 설(2월 7일) 선물을 부모님·시댁·처가·직장 상사·동료·거래처별로, 1만·3만·5만·10만 원 예산별로 "
              "19개 쇼핑몰 랭킹에서 골라 매일 갱신합니다. 공무원 등에게 보내는 선물 한도(청탁금지법)와 택배 마감 안내도 함께 정리했습니다."),
        keywords=("설날", "설 선물", "명절", "세배", "한과", "약과", "홍삼", "건강즙", "한우", "정육세트", "갈비세트",
                  "굴비", "곶감", "참기름", "들기름", "김세트", "과일세트", "다과", "선물세트", "명절선물"),
        # 낱말은 걸리지만 설 선물이 아닌 것(결혼 답례품, 닭갈비·닭다리살 같은 반찬거리)
        skip=("답례품", "닭갈비", "닭다리", "떡볶이", "갈비탕", "청첩장"),
        tip=("선물세트는 구성품 수량과 원산지, 유통기한까지 확인하세요. 명절 직전에는 택배 마감이 빨라지니 "
             "배송 예정일을 주문 전에 확인하는 것이 좋습니다."),
    ),
)

SEASON_DONE = {}


def season_active(cfg, day=None):
    day = day or kst_now().date()
    return cfg["start"] <= day <= cfg["end"]


def season_picks(cfg, limit=48, per_mall=4):
    """상품명·브랜드·카테고리에 시즌 낱말이 있는 상품을 몰별 랭킹에서 고른다(추정 없음)."""
    words = cfg["keywords"]
    skip = tuple(cfg.get("skip") or ()) + SEASON_SKIP_ALL
    skip_malls = cfg.get("skip_malls") or ()
    picks = []
    for key in MALLS:
        if key in skip_malls:
            continue
        try:
            mall = data(key)
        except (OSError, ValueError):
            continue
        seen = set()
        for tab_key, tab in (mall.get("tabs") or {}).items():
            for it in tab.get("items") or []:
                pid = str(it.get("id"))
                p = (mall.get("products") or {}).get(pid)
                if not p or pid in seen or p.get("type") == "vehicle" or num(p.get("price")) <= 0:
                    continue
                text = " ".join([str(p.get("name") or ""), str(p.get("brand") or ""),
                                 str(p.get("categoryText") or "")])
                hits = season_word_hits(text, words)
                if not hits or any(w in text for w in skip):
                    continue
                seen.add(pid)
                rank = num(it.get("rank")) or 99
                boost = 50 if set(hits) & set(cfg.get("boost_words") or ()) else 0
                picks.append({
                    "m": key, "ml": mall["label"], "id": pid, "p": p, "it": it,
                    "tabKey": tab_key, "tabLabel": tab.get("label") or tab_key, "rank": rank,
                    "health": bool(set(hits) & set(cfg.get("health_words") or ())),
                    "score": boost + len(hits) * 10 + max(0, 30 - rank) + min(num(p.get("reviews")), 500) / 100,
                })
    picks.sort(key=lambda x: (-x["score"], x["rank"]))
    counts, out, names, health_count = {}, [], set(), 0
    for x in picks:
        if counts.get(x["m"], 0) >= per_mall:
            continue
        if x.get("health") and cfg.get("health_cap") is not None and health_count >= cfg["health_cap"]:
            continue
        nk = season_name_key(x["p"].get("name"))
        if nk and nk in names:      # 같은 상품(색·옵션만 다른 것 포함)은 한 번만
            continue
        names.add(nk)
        counts[x["m"]] = counts.get(x["m"], 0) + 1
        if x.get("health"):
            health_count += 1
        out.append(x)
        if len(out) >= limit:
            break
    return out


def season_row(x, item_index, *, badge=""):
    """선물 후보 하나를 사진이 큰 카드로 만든다(사진 → 이름 → 가격 → 몰·링크).

    badge 를 넘기면 카드 맨 위에 작은 딱지('1만 원 이하 1등')를 붙이고, 그 몰 랭킹에서
    어느 정도 앞선 상품인지(순위÷목록 길이)를 발밑에 적는다 — 예산별 1등 카드용.
    """
    p = x["p"]
    official = source(p["productUrl"], "공식 상품") if p.get("productUrl") else ""
    item_path = item_index.get((x["m"], x["id"]))
    rank_html = f'{x["rank"]}' if x["rank"] < 99 else ""
    foot_bits = [f'<span>{escape(x["ml"])} {escape(x["tabLabel"])}</span>']
    if badge and x.get("n"):
        foot_bits.append(f'<span>몰 랭킹 {x["rank"]}위 · 상위 {round(x["rank"] / x["n"] * 100)}%</span>')
    if official:
        foot_bits.append(official)
    foot_bits.append(link(item_path, "가격 기록") if item_path else link(COMPARE_DIR + "/", "최저가 비교"))
    move = move_html(x["it"])
    badge_html = f'<span class="rk-card-badge">{escape(badge)}</span>' if badge else ""
    return (
        '<li class="rk-card"><a href="' + app_url(x["m"], x["tabKey"], x["id"]) + '">'
        + thumb_html(p.get("image"), p["name"], emoji=mall_badge(x["m"]), kind="rk-thumb--card", rank=rank_html)
        + '<span class="rk-card-body">' + badge_html
        + f'<span class="rk-card-title">{escape(p["name"])}</span>'
        f'<span class="rk-card-price">{move}{money(p)}</span>'
        '</span></a>'
        f'<span class="rk-card-foot">{" · ".join(foot_bits)}</span></li>')


def season_price_bands(picks, item_index):
    """가격대 묶음(5천 원 이하 / 1만 원 이하) — 관측한 표시가만으로 나눈다(추정·보간 없음).

    두 번째 묶음은 5천 원 초과 1만 원 이하만 담아 첫 묶음과 겹치지 않게 한다.
    """
    bands = (
        ("price-under-5k", "5천 원 이하", lambda v: 0 < v <= 5000),
        ("price-under-10k", "1만 원 이하", lambda v: 5000 < v <= 10000),
    )
    out = []
    for sid, label, test in bands:
        group = [x for x in picks if test(num(x["p"].get("price")))]
        group.sort(key=lambda x: (num(x["p"].get("price")), x["rank"]))
        if not group:
            continue
        rows = "".join(season_row(x, item_index) for x in group)
        out.append((sid, label, group, rows))
    return out


# ── 🎅 예산별 오늘 1등 (1만 / 3만 / 7만) ─────────────────────────────
# 산타가 못 정했을 때 바로 고를 수 있게, 예산 구간마다 상품 하나만 골라 페이지 맨 위에 놓는다.
# 몰마다 랭킹 목록 길이가 달라 순위 숫자를 그대로 견줄 수 없으므로 '순위 ÷ 목록 길이'로 본다.
BUDGET_BANDS = (
    ("1만 원 이하", 1, 10000),
    ("3만 원대", 30000, 39999),
    ("7만 원대", 70000, 79999),
)
BUDGET_SKIP = ("aliexpress", "naver")   # 마켓플레이스는 같은 상품도 이름·가격이 제각각이라 뺀다.
BUDGET_WORDS = ("크리스마스", "산타", "루돌프", "오너먼트", "겨울", "선물세트", "선물", "케이크", "초콜릿",
                "캔들", "디퓨저", "머그", "텀블러", "머플러", "목도리", "장갑", "양말", "담요", "다이어리",
                "키링", "스티커", "향수", "핸드크림", "마스크팩", "홍삼", "한과", "약과")
BUDGET_WORDS_EXACT = ("트리", "니트", "파티", "향")   # '트리머'·'클립'에 묻히지 않게 낱말 단위로만


def budget_word_hit(text):
    """상품 글에 선물 낱말이 있는지. 짧은 낱말은 낱말 단위로만 맞춘다."""
    tokens = set(re.split(r"[^0-9A-Za-z가-힣]+", text))
    hits = {w for w in BUDGET_WORDS if w in text}
    hits.update(w for w in BUDGET_WORDS_EXACT if w in tokens)
    return hits


def budget_picks():
    """예산 구간마다 오늘의 1등 선물 하나 — 그 몰 랭킹에서 가장 앞선 상품.

    상위 비율(순위÷목록 길이)이 같으면 순위가 앞선 쪽, 그다음 구매·리뷰 지표가 많은 쪽을 쓴다.
    관측한 표시가만 보고 고르며 값을 손대지 않는다. 구간에 후보가 없으면 그 칸은 빼고 만든다.
    """
    out = []
    for label, lo, hi in BUDGET_BANDS:
        best, best_score = None, None
        for key in MALLS:
            if key in BUDGET_SKIP:
                continue
            try:
                mall = data(key)
            except (OSError, ValueError):
                continue
            for tab_key, tab in (mall.get("tabs") or {}).items():
                items = tab.get("items") or []
                if not items:
                    continue
                for it in items:
                    pid = str(it.get("id"))
                    p = (mall.get("products") or {}).get(pid)
                    if not p or p.get("type") == "vehicle":
                        continue
                    price = num(p.get("price"))
                    if not lo <= price <= hi:
                        continue
                    text = " ".join([str(p.get("name") or ""), str(p.get("brand") or ""),
                                     str(p.get("categoryText") or "")])
                    if not budget_word_hit(text) or any(w in text for w in SEASON_SKIP_ALL):
                        continue
                    rank = num(it.get("rank")) or 99
                    stats = p.get("stats") or {}
                    pull = num(stats.get("purchases")) + num(p.get("reviews"))
                    score = (rank / len(items), rank, -pull)
                    if best_score is not None and score >= best_score:
                        continue
                    best, best_score = {
                        "m": key, "ml": mall["label"], "id": pid, "p": p, "it": it,
                        "tabKey": tab_key, "tabLabel": tab.get("label") or tab_key,
                        "rank": rank, "n": len(items),
                    }, score
        if best:
            out.append((label, best))
    return out


def budget_section(picks, item_index):
    """'산타가 못 정했다면 — 예산별 오늘 1등' 3칸 카드 묶음."""
    if not picks:
        return ""
    cards = "".join(season_row(x, item_index, badge=f"{label} 1등") for label, x in picks)
    brief = " · ".join(f'{label} {x["ml"]} {money(x["p"])}' for label, x in picks)
    note = ("각 예산에서 오늘 선물 낱말이 있는 상품 가운데 그 몰 랭킹에서 가장 앞선(순위÷목록 길이) "
            f"상품 하나씩입니다. 오늘 값은 {brief}이고, 표시가라 결제 전에 판매처에서 한 번 더 확인하세요.")
    return (
        '<section class="ranking-section" id="budget-top1">'
        '<h2>산타가 못 정했다면 — 예산별 오늘 1등 (1만 원 이하 / 3만 원대 / 7만 원대)</h2>'
        f'<p class="ranking-basis">{escape(note)}</p>'
        f'<ul class="rk-cards" role="list">{cards}</ul></section>')


def budget_jsonld(picks, canonical):
    """예산별 1등 3개를 ItemList 구조화 데이터로 만든다(값은 관측값 그대로)."""
    if not picks:
        return []
    return [{"@type": "ItemList", "@id": canonical + "#budget", "name": "예산별 오늘 1등",
             "numberOfItems": len(picks),
             "itemListElement": [
                 {"@type": "ListItem", "position": i,
                  "item": {"@type": "Product", "name": x["p"]["name"],
                           "url": x["p"].get("productUrl") or canonical,
                           **({"image": image_url(x["p"].get("image"))} if image_url(x["p"].get("image")) else {}),
                           "offers": {"@type": "Offer", "price": num(x["p"].get("price")),
                                      "priceCurrency": "KRW",
                                      "availability": stock_url(x["p"]),
                                      "url": x["p"].get("productUrl") or canonical}}}
                 for i, (_, x) in enumerate(picks, 1)]}]


def season_pages():
    """시즌 페이지를 만들고, 활성 시즌만 홈·내비·RSS·사이트맵에 노출한다."""
    item_index = {(m["m"], m["id"]): m["path"] for m in ITEM_MADE}
    made = {}
    try:
        when = date_label(data("index")["updatedAt"])
    except (OSError, ValueError, KeyError):
        when = ""
    for cfg in SEASONS:
        active = season_active(cfg)
        picks = season_picks(cfg)
        title = cfg["title"].format(n=len(picks), date=when)
        desc = cfg["desc"]
        grouped, order = {}, []
        for x in picks:
            text = " ".join([x["p"].get("name") or "", x["p"].get("brand") or "",
                             x["p"].get("categoryText") or ""])
            label = "✨ 그 밖의 선물 후보"
            for gtitle, gwords in SEASON_GROUPS:
                # '책'은 서점(예스24·알라딘) 상품만 — '투뿔 베스트' 같은 상품명이 책으로 가지 않게
                if gtitle == "📚 책" and x["m"] not in ("yes24", "aladin"):
                    continue
                if season_word_hits(text, gwords):
                    label = gtitle
                    break
            if label not in grouped:
                grouped[label] = []
                order.append(label)
            grouped[label].append(x)
        sections, jump = [], []
        budget = budget_picks() if cfg["key"] == "christmas" else []
        shown = {(x["m"], x["id"]) for _, x in budget}
        bands = []
        for sid, label, group, rows in season_price_bands([x for x in picks if (x["m"], x["id"]) not in shown], item_index):
            shown.update((x["m"], x["id"]) for x in group)
            bands.append((sid, label, group, rows))
        for g in order:
            grouped[g] = [x for x in grouped[g] if (x["m"], x["id"]) not in shown]
        order = [g for g in order if grouped[g]]
        for sid, label, group, rows in bands:
            note = "오늘 관측한 표시가로 골랐습니다. "
            if sid == "price-under-10k":
                note = "5천 원 초과 1만 원 이하 상품만 담았습니다(위 5천 원 이하 묶음과 겹치지 않게). "
            jump.append(f'<a href="#{sid}">{escape(label)}</a>')
            sections.append(
                f'<section class="ranking-section" id="{sid}"><h2>{escape(label)} 선물 {len(group)}개</h2>'
                f'<p class="ranking-basis">{escape(note)}가격은 판매처에서 결제 전에 한 번 더 확인하세요.</p>'
                f'<ul class="rk-cards" role="list">{rows}</ul></section>')
        for i, label in enumerate(order):
            rows = "".join(season_row(x, item_index) for x in grouped[label])
            sid = f"gift{i + 1}"
            jump.append(f'<a href="#{sid}">{escape(label)}</a>')
            sections.append(
                f'<section class="ranking-section" id="{sid}"><h2>{escape(label)} {len(grouped[label])}개</h2>'
                f'<ul class="rk-cards" role="list">{rows}</ul></section>')
        open_note = ("" if active else
                     f'<p class="stale-badge" role="status">🗓 이 페이지는 {cfg["start"].year}년 {cfg["start"].month}월 '
                     f'{cfg["start"].day}일부터 자동으로 열립니다. 지금은 검색에 노출하지 않고 미리 만들어 두는 단계입니다.</p>')
        others = [link(o["path"], o["name"]) for o in SEASONS if o["key"] != cfg["key"] and season_active(o)]
        # 🎅 예산별 오늘 1등 — 산타가 못 정한 사람이 맨 위에서 바로 고르게 한다(크리스마스 전용).
        budget_block = (budget_section(budget, item_index) + "\n    ") if budget else ""
        budget_jump = '<a href="#budget-top1">🎅 예산별 1등</a>' if budget else ""
        # 🧧 설 페이지 보강: 받는 사람별·예산별 칸, 선물 한도 안내, FAQ(build_seollal.py)
        seollal = (build_seollal.build(sys.modules[__name__], item_index, BASE + cfg["path"])
                   if cfg["key"] == "seollal" else None)
        if seollal:
            budget_block = seollal["top"] + budget_block
            budget_jump = seollal["jump"] + budget_jump
        budget_note = ("<p>예산부터 정했다면 아래 <strong>예산별 오늘 1등</strong>에서 1만·3만·7만 원짜리 하나씩 보거나, "
                       "<strong>가격대 묶음</strong>에서 5천 원 이하·1만 원 이하 선물만 모아 볼 수 있습니다.</p>")
        content = (
            f'<section class="ranking-hero"><h1>{cfg["emoji"]} {escape(cfg["name"])} — 지금 많이 사는 선물 {len(picks)}개</h1>'
            f'<p class="hero-lede">쇼핑몰 공식 랭킹에 지금 올라 있는 상품만 골랐어요. 같은 상품은 한 번만 보여요.</p>'
            f'<ul class="hero-stats" role="list"><li><b>{len(picks)}</b>개 후보</li>'
            f'<li><b>{len({x["m"] for x in picks})}</b>개 쇼핑몰</li><li><b>{escape(when or "오늘")}</b> 기준</li></ul>'
            + f'{open_note}'
            + f'<nav class="ranking-jump" aria-label="선물 분류 바로가기">{budget_jump}{"".join(jump)}</nav>'
            f'<p class="ranking-links">{link("total.html", "통합 랭킹 TOP 100")} · '
            f'{link(COMPARE_DIR + "/", "몰별 최저가 비교")} · {link(ITEM_DIR + "/", "상품별 가격 기록")}'
            + ((" · " + " · ".join(others)) if others else "") + '</p>'
            + (f'<p class="ranking-links"><strong>{link("gift/", "🎁 예산·받는 사람으로 선물 6개 골라 보기")}</strong></p>'
               if cfg["key"] == "christmas" else "")
            + (f'<p class="ranking-links">예산별 선물: {link("gift/10000-30000.html", "3만원 선물")} · '
               f'{link("gift/30000-50000.html", "5만원 선물")} · {link("gift/50000-100000.html", "10만원 선물")} · '
               f'{link("gift/", "예산·받는 사람으로 골라 보기")}</p>'
               if cfg["key"] == "seollal" else "")
            + '</section>'
            + budget_block
            + "\n    ".join(sections)
            + (seollal["bottom"] if seollal else "")
            + f'<section><h2>선물 고를 때 확인할 것</h2><p>{escape(cfg["tip"])}</p>'
            f'<details class="method"><summary>이 랭킹은 이렇게 골랐어요</summary>'
            f'<p>{escape(desc)}</p>'
            f'<p>관측 {escape(when)} 기준이에요. 상품명·카테고리에 시즌 낱말이 있는 상품을 몰별 랭킹에서 골랐고, '
            f'결혼 답례품·이발기처럼 낱말만 겹치는 상품과 알리익스프레스처럼 상품명이 검색어 나열인 곳은 뺐어요. '
            f'카드의 숫자는 그 몰 랭킹 순위이고, 선물 포장 여부까지 확인한 것은 아니에요. 가격은 결제 전에 판매처에서 한 번 더 확인하세요.</p></details>'
            f'<p>{link("guide.html", "랭킹킹 구매 가이드")} · {link("weekly/", "이번 주 가격 내린 상품")}</p></section>'
        )
        path = cfg["path"]
        canonical = BASE + path
        page(path, title, desc, content, ranking=True, noindex=not active, jsonld=ld_json({
            "@context": "https://schema.org",
            "@graph": [
                {"@type": "CollectionPage", "@id": canonical + "#page", "url": canonical,
                 "name": cfg["name"], "description": desc, "inLanguage": "ko-KR",
                 "datePublished": cfg["start"].isoformat(), "isPartOf": website_ref()},
                {"@type": "BreadcrumbList", "@id": canonical + "#breadcrumb", "itemListElement": [
                    {"@type": "ListItem", "position": 1, "name": SITE, "item": BASE},
                    {"@type": "ListItem", "position": 2, "name": cfg["name"], "item": canonical}]},
                {"@type": "ItemList", "@id": canonical + "#gifts", "name": f'{cfg["name"]} 후보',
                 "numberOfItems": len(picks),
                 "itemListElement": [
                     {"@type": "ListItem", "position": i,
                      "item": {"@type": "Product", "name": x["p"]["name"],
                               "url": x["p"].get("productUrl") or canonical,
                               **({"image": image_url(x["p"].get("image"))} if image_url(x["p"].get("image")) else {}),
                               "offers": {"@type": "Offer", "price": num(x["p"].get("price")),
                                          "priceCurrency": "KRW",
                                          "availability": stock_url(x["p"]),
                                          "url": x["p"].get("productUrl") or canonical}}}
                     for i, x in enumerate(picks, 1)]},
            ] + budget_jsonld(budget, canonical) + (seollal["jsonld"] if seollal else []),
        }))
        LAST_MOD[path] = kst_now().date().isoformat()
        made[cfg["key"]] = {"cfg": cfg, "active": active, "count": len(picks), "path": path,
                            "groups": [(g, len(grouped[g])) for g in order]}
    SEASON_DONE.update(made)
    return made



# ── 🌅 새해 리셋 랜딩 (newyear/) ───────────────────────────────────
# 1월 검색(다이어리·가계부·정리수납)을 받으려고 12월 말에 미리 연다. 상품명에 키워드가
# 있는 상품만 기록템/정리수납템으로 모으고, 그룹이 3개 미만이면 그 그룹은 숨긴다.
# 전체가 비면 페이지를 만들지 않는다(빈 페이지로 색인을 받지 않기 위해서다).
NEWYEAR_GROUPS = (
    ("record", "📓 기록템", ("다이어리", "달력", "플래너", "가계부", "캘린더", "스케줄러"),
     "다이어리·달력·플래너·가계부처럼 새해 계획을 적는 상품입니다."),
    ("storage", "🧺 정리수납템", ("정리", "수납", "서랍", "리빙박스"),
     "정리함·수납함·서랍장·리빙박스처럼 집을 비우고 채우는 상품입니다."),
)
# 상품명에 낱말만 걸리고 실제로는 다른 상품인 경우(책 제목의 '정리하는', 가전+수납함,
# 침대·옷장 같은 큰 가구)는 뺀다. 서랍장·수납장 같은 수납 가구는 남긴다.
NEWYEAR_SKIP = ("정리하는", "판서노트", "+수납함", "수납침대", "붙박이장", "옷장", "침대")
NEWYEAR_DONE = {}


def newyear_picks(words, limit=24, per_mall=6):
    """상품명에 그룹 낱말이 있는 상품을 몰별 랭킹에서 고른다(상품명만 본다, 추정 없음)."""
    picks = []
    for key in MALLS:
        try:
            mall = data(key)
        except (OSError, ValueError):
            continue
        best = {}
        for tab_key, tab in (mall.get("tabs") or {}).items():
            for it in tab.get("items") or []:
                pid = str(it.get("id"))
                prod = (mall.get("products") or {}).get(pid)
                if not prod or prod.get("type") == "vehicle" or num(prod.get("price")) <= 0:
                    continue
                name = str(prod.get("name") or "")
                hits = season_word_hits(name, words)
                if not hits or any(w in name for w in NEWYEAR_SKIP):
                    continue
                rank = num(it.get("rank")) or 99
                if pid in best and best[pid]["rank"] <= rank:
                    continue
                best[pid] = {
                    "m": key, "ml": mall["label"], "id": pid, "p": prod, "it": it,
                    "tabKey": tab_key, "tabLabel": tab.get("label") or tab_key, "rank": rank,
                    "score": len(hits) * 10 + max(0, 30 - rank)
                             + min(num(prod.get("reviews")), 500) / 100,
                }
        picks.extend(best.values())
    picks.sort(key=lambda x: (-x["score"], x["rank"]))
    counts, out, names = {}, [], set()
    for x in picks:
        if counts.get(x["m"], 0) >= per_mall:
            continue
        nk = season_name_key(x["p"].get("name"))
        if nk and nk in names:      # 같은 상품(색·옵션만 다른 것 포함)은 한 번만
            continue
        names.add(nk)
        counts[x["m"]] = counts.get(x["m"], 0) + 1
        out.append(x)
        if len(out) >= limit:
            break
    return out


def newyear_row(x, item_index):
    """새해 리셋 카드 하나. 클릭은 상품 기록(item/) 페이지로, 없으면 랭킹 화면으로 간다.

    현재 순위(카드 왼쪽 위 숫자)와 가격, 전일 대비 순위 변동(▲▼), 기록 가격 판정을 함께 적는다.
    """
    prod = x["p"]
    item_path = item_index.get((x["m"], x["id"]))
    # app_url() 은 이미 escape 한 값을 돌려주므로 다시 escape 하지 않는다(&amp;amp; 로 깨지지 않게).
    href = escape(site_url(item_path)) if item_path else app_url(x["m"], x["tabKey"], x["id"])
    official = source(prod["productUrl"], "공식 상품") if prod.get("productUrl") else ""
    foot_bits = [f'<span>{escape(x["ml"])} {escape(x["tabLabel"])} {x["rank"]}위</span>']
    if official:
        foot_bits.append(official)
    foot_bits.append(link(item_path, "가격 기록") if item_path
                     else link(COMPARE_DIR + "/", "최저가 비교"))
    judge = verdict_html(verdict(price_obs(x["m"], x["id"]), num(prod.get("price"))), short=True)
    judge_html = f'<span class="rk-card-meta">{judge}</span>' if judge else ""
    return (
        '<li class="rk-card"><a href="' + href + '">'
        + thumb_html(prod.get("image"), prod["name"], emoji=mall_badge(x["m"]),
                     kind="rk-thumb--card", rank=str(x["rank"]))
        + '<span class="rk-card-body">'
        + f'<span class="rk-card-title">{escape(prod["name"])}</span>'
        f'<span class="rk-card-price">{move_html(x["it"])}{money(prod)}</span>'
        + judge_html
        + '</span></a>'
        f'<span class="rk-card-foot">{" · ".join(foot_bits)}</span></li>')


def newyear_context(groups, when, item_index):
    """Only promise groups actually rendered. Add a budget shortlist from observed rows."""
    gids = {gid for gid, _, _, _ in groups}
    topic = "다이어리·가계부·정리수납" if gids == {"record", "storage"} else (
        "다이어리·가계부" if "record" in gids else "정리수납")
    total = sum(len(picks) for _, _, _, picks in groups)
    title = f"새해 {topic} 인기상품 {total}개 · 몰별 가격·순위 ({when}) | 랭킹킹"
    desc = (f"새해 준비를 위한 {topic} 상품 {total}개를 상품명 키워드와 "
            "쇼핑몰 공개 랭킹으로 골랐습니다. 몰별 관측 가격·순위와 가격 기록을 확인하세요. "
            "몰마다 순위 기준이 다르며 실제 결제가는 달라질 수 있습니다.")
    missing = ""
    if "record" not in gids:
        missing = '<p>다이어리·가계부 등 기록템은 현재 공개 랭킹에서 조건에 맞는 후보가 3개 미만이라 목록에 표시하지 않습니다.</p>'
    elif "storage" not in gids:
        missing = '<p>정리수납템은 현재 공개 랭킹에서 조건에 맞는 후보가 3개 미만이라 목록에 표시하지 않습니다.</p>'
    shortlist = [x for gid, _, _, picks in groups if gid == "storage" for x in picks
                 if x["m"] == "daiso" and 0 < num(x["p"].get("price")) <= 5000]
    budget = ""
    if shortlist:
        shortlist.sort(key=lambda x: (num(x["p"].get("price")), x["rank"]))
        links = []
        for x in shortlist:
            p = x["p"]
            path = item_index.get((x["m"], x["id"]))
            href = site_url(path) if path else app_url(x["m"], x["tabKey"], x["id"])
            links.append(f'<li><a href="{escape(href)}">{escape(p["name"])}</a> · {money(p)}</li>')
        budget = (f'<section class="ranking-section" id="budget-daiso"><h2>다이소 5천원 이하 정리수납템 {len(shortlist)}개</h2>'
                  '<p class="ranking-basis">아래 전체 후보 중 다이소 표시가 5,000원 이하만 따로 모았습니다. '
                  '배송비·옵션·매장 재고는 포함하지 않습니다. 구매 전 수납할 공간의 가로·세로·높이와 상품 규격을 확인하세요.</p>'
                  f'<ul>{"".join(links)}</ul></section>')
    return topic, title, desc, missing, budget


def newyear_page():
    """새해 리셋 랜딩(newyear/)을 만든다. 보여 줄 그룹이 하나도 없으면 만들지 않는다."""
    item_index = {(m["m"], m["id"]): m["path"] for m in ITEM_MADE}
    try:
        when = date_label(data("index")["updatedAt"])
    except (OSError, ValueError, KeyError):
        when = ""
    groups = []
    for gid, label, words, note in NEWYEAR_GROUPS:
        picks = newyear_picks(words)
        if len(picks) >= 3:      # 3개 미만인 그룹은 숨긴다(자료가 쌓이면 자동으로 열린다)
            groups.append((gid, label, note, picks))
    if not groups:
        NEWYEAR_DONE.clear()
        return {}
    total = sum(len(picks) for _, _, _, picks in groups)
    topic, title, desc, missing, budget = newyear_context(groups, when, item_index)
    jump = "".join(f'<a href="#{gid}">{escape(label)}</a>' for gid, label, _, _ in groups)
    sections = []
    for gid, label, note, picks in groups:
        rows = "".join(newyear_row(x, item_index) for x in picks)
        sections.append(
            f'<section class="ranking-section" id="{gid}"><h2>{escape(label)} {len(picks)}개</h2>'
            f'<p class="ranking-basis">{escape(note)} 앞의 숫자는 그 몰 랭킹 순위입니다.</p>'
            f'<ul class="rk-cards" role="list">{rows}</ul></section>')
    content = (
        f'<section class="ranking-hero"><h1>🌅 새해 리셋 랭킹 — {escape(topic)} {total}개</h1>'
        f'<p>{escape(desc)}</p>'
        f'<p>관측 {escape(when)} 기준 · 상품명에 다이어리·달력·플래너·가계부·정리·수납·서랍·'
        '리빙박스 같은 낱말이 있는 상품만 골랐습니다. 가격 판정은 2026-12-05부터 기록한 '
        '가격과 비교한 것이라 "기록 중 최저"까지만 말합니다.</p>'
        + missing
        + f'<nav class="ranking-jump" aria-label="새해 리셋 분류 바로가기">{jump}'
        + ('<a href="#budget-daiso">다이소 5천원 이하</a>' if budget else '') + '</nav>'
        + f'<p class="ranking-links">{link("total.html", "통합 랭킹 TOP 100")} · '
        f'{link(SEASON_DIR + "/newyear.html", "새해 준비 랭킹")} · '
        f'{link(ITEM_DIR + "/", "상품별 가격 기록")}</p></section>'
        + budget + "\n    ".join(sections)
        + '<section><h2>새해 준비템, 이렇게 챙기세요</h2>'
        '<p>새해 준비템 가격 변동은 매일 갱신돼요. 마음에 드는 상품은 랭킹 화면에서 '
        '하트(찜) 버튼을 눌러 두면 찜한 상품 목록에 모이고, 목표가를 정해 두면 '
        '가격이 내려갈 때 확인할 수 있어요.</p>'
        f'<p>{link("guide.html", "랭킹킹 구매 가이드")} · {link("weekly/", "이번 주 가격 내린 상품")}</p></section>'
    )
    canonical = BASE + NEWYEAR_PATH
    all_picks = [x for _, _, _, picks in groups for x in picks]
    page(NEWYEAR_PATH, title, desc, content, ranking=True, jsonld=ld_json({
        "@context": "https://schema.org",
        "@graph": [
            {"@type": "CollectionPage", "@id": canonical + "#page", "url": canonical,
             "name": "새해 리셋 랭킹", "description": desc, "inLanguage": "ko-KR",
             "isPartOf": website_ref()},
            {"@type": "BreadcrumbList", "@id": canonical + "#breadcrumb", "itemListElement": [
                {"@type": "ListItem", "position": 1, "name": SITE, "item": BASE},
                {"@type": "ListItem", "position": 2, "name": "새해 리셋 랭킹", "item": canonical}]},
            {"@type": "ItemList", "@id": canonical + "#items", "name": "새해 리셋 상품",
             "numberOfItems": len(all_picks),
             "itemListElement": [
                 {"@type": "ListItem", "position": i,
                  "item": product_node(x["p"], canonical)}
                 for i, x in enumerate(all_picks, 1)]},
        ],
    }))
    LAST_MOD[NEWYEAR_PATH] = kst_now().date().isoformat()
    NEWYEAR_DONE.clear()
    NEWYEAR_DONE.update({"path": NEWYEAR_PATH, "count": total, "topic": topic,
                         "groups": [(label, len(picks)) for _, label, _, picks in groups]})
    return dict(NEWYEAR_DONE)


# ── 📱 삼성 세일 '진짜 싸졌나' (samsung-sale/) ─────────────────────
# 1월 삼성 세일 전에 12월 기록으로 기준가를 먼저 공개하고, 세일이 시작되면
# 현재가와 비교해 '세일 전 기록 중 최저'보다 싼 상품이 위로 오게 한다.
# 기준가는 2026-12-05~12-31 관측값만 쓴다(기록이 12-05부터라 '기록 중 최저'까지만 말한다).
# 현재가는 data/samsung.json 표시가, 기준가는 data/price-history/samsung.json 에서만 계산한다.
SAMSUNG_SALE_PATH = "samsung-sale/"
SAMSUNG_SALE_START = date(2027, 1, 1)
SAMSUNG_BASE_FIRST = "2026-12-05"
SAMSUNG_BASE_LAST = "2026-12-31"
SAMSUNG_SALE_DONE = {}
TRAVEL_DONE = {}          # 🇰🇷 관광지 랭킹(travel/) — data/travel/visit.json 이 있을 때만 채워진다.


def samsung_sale_rows():
    """삼성 상품별 세일 전 기준가(기록 중 최저/최고/12월 평균)와 현재가.

    12월 기록이 없거나 현재 가격이 없는 상품은 뺀다. 정렬은 기록 중 최저보다
    싼 순(차이% 오름차순), 같으면 카테고리 탭 순서·순위 순이다.
    """
    try:
        mall = data("samsung")
    except (OSError, ValueError):
        return []
    tab_order, best_rank = {}, {}
    for n, (tab_key, tab) in enumerate((mall.get("tabs") or {}).items()):
        for it in tab.get("items") or []:
            pid = str(it.get("id"))
            rank = num(it.get("rank")) or 99
            if pid not in best_rank or rank < best_rank[pid]:
                best_rank[pid] = rank
                tab_order[pid] = n
    rows = []
    for pid, prod in (mall.get("products") or {}).items():
        pid = str(pid)
        cur = num(prod.get("price"))
        if cur <= 0 or prod.get("type") == "vehicle":
            continue
        obs = [(d, v) for d, v in price_obs("samsung", pid)
               if SAMSUNG_BASE_FIRST <= d <= SAMSUNG_BASE_LAST]
        if not obs:
            continue
        vals = [v for _, v in obs]
        lo, hi = min(vals), max(vals)
        rows.append({
            "id": pid, "p": prod, "cur": cur, "lo": lo, "hi": hi,
            "avg": round(sum(vals) / len(vals)), "n": len(vals),
            "first": obs[0][0], "last": obs[-1][0],
            "diff": (cur - lo) / lo * 100 if lo else 0.0,
            "tab": tab_order.get(pid, 99), "rank": best_rank.get(pid, 99),
        })
    rows.sort(key=lambda r: (r["diff"], r["tab"], r["rank"], r["p"].get("name") or ""))
    return rows


def samsung_sale_ids():
    return {r["id"] for r in samsung_sale_rows()}


def samsung_sale_page():
    """삼성 세일 기준가 페이지(samsung-sale/). 기준가 상품이 없으면 만들지 않는다."""
    rows = samsung_sale_rows()
    if not rows:
        SAMSUNG_SALE_DONE.clear()
        return {}
    mall = data("samsung")
    updated = (mall.get("meta") or {}).get("updatedAt") or ""
    when = date_label(updated)
    first = min(r["first"] for r in rows)
    last = max(r["last"] for r in rows)
    cheaper = [r for r in rows if r["cur"] < r["lo"]]
    today = kst_now().date()
    if today < SAMSUNG_SALE_START:
        notice = (f'<p class="stale-badge" role="status">🗓️ 1월 1일 세일 시작 후 업데이트 — '
                  f'지금은 세일 전이라 {first}~{last} 기록으로 만든 12월 기준가만 보여드려요. '
                  '세일이 시작되면 현재가와 비교해, 세일 전 기록 중 최저보다 싼 상품이 표 위로 올라와요.</p>')
        state = f'아직 세일 전이라 기록 중 최저보다 싼 상품은 {len(cheaper)}개예요.'
    elif today <= date(2027, 1, 31):
        notice = ('<p class="stale-badge" role="status">🛒 세일 기간 현재가와 세일 전 기준가를 '
                  '비교하고 있어요. 표는 기록 중 최저보다 싼 순으로 정렬했습니다.</p>')
        state = f'지금 기록 중 최저보다 싼 상품은 {len(cheaper)}개예요.'
    else:
        notice = ('<p class="stale-badge" role="status">📌 1월 세일 기간이 끝나, 이 페이지는 '
                  '세일 전 기준가와 마지막 현재가를 남겨 둔 기록이에요.</p>')
        state = f'기록 중 최저보다 쌌던 상품은 {len(cheaper)}개예요.'
    item_index = {(m["m"], m["id"]): m["path"] for m in ITEM_MADE}
    trs = []
    for i, r in enumerate(rows, 1):
        prod = r["p"]
        item_path = item_index.get(("samsung", r["id"]))
        name = (link(item_path, prod["name"]) if item_path
                else f'<a href="{app_url("samsung", None, r["id"])}">{escape(prod["name"])}</a>')
        official = source(prod["productUrl"], "공식 상품") if prod.get("productUrl") else ""
        diff_cls = "price-down" if r["diff"] < 0 else ("price-up" if r["diff"] > 0 else "")
        diff_text = f'{r["diff"]:+.1f}%'
        badge = ' <span class="price-down">기록 중 최저보다 싸요</span>' if r["cur"] < r["lo"] else ""
        row_cls = ' class="is-best"' if r["cur"] < r["lo"] else ""
        # 몰 CDN 사진 그대로(추정·대체 사진 없음). 못 불러오면 📱 자리표시가 남는다.
        photo = thumb_html(prod.get("image"), prod["name"], emoji="📱",
                           kind="rk-thumb--sm", eager=i <= 3)
        trs.append(
            f'<tr{row_cls}>'
            f'<td class="thumb">{photo}</td>'
            f'<td>{name}{badge}'
            + (f'<br><small>{official}</small>' if official else "")
            + f'</td><td>{escape(str(prod.get("categoryText") or ""))}</td>'
            f'<td class="num">{r["n"]}일</td>'
            f'<td class="num">{won(r["lo"])}</td>'
            f'<td class="num">{won(r["hi"])}</td>'
            f'<td class="num">{won(r["avg"])}</td>'
            f'<td class="num">{won(r["cur"])}</td>'
            f'<td class="num {diff_cls}">{diff_text}</td></tr>')
    title = (f"삼성닷컴 세일 진짜 싸졌나 — 세일 전 최저가와 현재가 비교 "
             f"({when} 기준) | 랭킹킹")
    desc = (f"삼성닷컴 상품 {len(rows)}개의 세일 전 기준가({first}~{last} 기록 중 최저·최고·12월 평균)와 "
            f"현재가를 비교했습니다. 기록 중 최저보다 싼 상품 {len(cheaper)}개를 먼저 보여드리며, "
            "가격은 랭킹킹이 매일 관측한 표시가 기준이라 카드·쿠폰 혜택은 포함하지 않습니다.")
    faq = [
        ("세일 전 기준가는 어떻게 계산하나요?",
         f"{first}부터 {last}까지 랭킹킹이 매일 관측한 삼성닷컴 표시가 중에서 가장 낮은 값(기록 중 최저), "
         "가장 높은 값(기록 중 최고), 평균을 상품마다 계산해 표에 넣었습니다. 관측한 날만 셉니다."),
        ("'기록 중 최저보다 싸요'는 무슨 뜻인가요?",
         "현재 표시가가 세일 전 기록 중 최저보다 낮다는 뜻입니다. 차이(%)는 (현재가 − 기록 중 최저) ÷ 기록 중 최저로 "
         "계산하고, 마이너스일수록 더 쌉니다."),
        ("카드 할인·쿠폰·통신사 혜택도 가격에 들어가나요?",
         "아니요. 랭킹킹이 삼성닷컴 랭킹에서 본 표시가만 씁니다. 카드 청구할인, 쿠폰, 사은품, 설치비 조건은 "
         "공식 상품 페이지에서 확인하세요."),
    ]
    faq_html = ('<section class="ranking-section" id="faq"><h2>삼성 세일 기준가 자주 묻는 질문</h2>'
                + "".join(f'<details><summary>{escape(q)}</summary><p>{escape(a)}</p></details>' for q, a in faq)
                + '</section>')
    content = (
        '<section class="ranking-hero"><h1>📱 삼성 세일, 진짜 싸졌나?</h1>'
        '<p><strong>세일 전 기록 중 최저보다 싼 상품만 골라 보여드려요.</strong></p>'
        f'<p>{escape(state)} 아래 표는 삼성닷컴 상품 {len(rows)}개의 12월 기준가와 현재가를 '
        '기록 중 최저보다 싼 순으로 정렬한 것입니다.</p>'
        + notice
        + f'<p class="rk-stats"><span><b>{len(rows)}</b>개 상품 비교</span>'
        + f'<span><b>{len(cheaper)}</b>개 기록 중 최저보다 싸요</span>'
        + f'<span>기록 기간 <b>{escape(first)} ~ {escape(last)}</b></span>'
        + f'<span>현재가 기준 <b>{escape((mall.get("meta") or {}).get("updatedLabel") or when)}</b></span></p>'
        + f'<p>기준가 기록 기간 {first} ~ {last} (상품마다 관측한 날만 셉니다) · '
        f'현재가 {escape((mall.get("meta") or {}).get("updatedLabel") or when)} 기준 · '
        '가격 기록은 2026-12-05부터라 "기록 중 최저"까지만 말합니다. '
        '카드 청구할인·쿠폰·통신사 혜택은 표시가에 포함되지 않을 수 있어요.</p>'
        f'<p class="ranking-links">{link("malls/samsung.html", "삼성닷컴 인기순위")} · '
        f'{link("total.html", "통합 랭킹 TOP 100")} · '
        f'{link(ITEM_DIR + "/", "상품별 가격 기록")} · '
        f'{link("weekly/", "이번 주 가격 내린 상품")} · '
        f'<a href="{BASE}#view=event">진행 중인 이벤트</a> · '
        f'<a href="{BASE}#view=coupon">오늘의 할인쿠폰</a></p></section>'
        '<section class="ranking-section"><h2>세일 전 기록 중 최저 / 현재가 / 차이</h2>'
        '<p class="ranking-basis">차이(%)는 (현재가 − 세일 전 기록 중 최저) ÷ 세일 전 기록 중 최저입니다. '
        '마이너스면 세일 전 기록 중 최저보다 싼 것입니다. 12월 기록이 없는 상품은 표에서 뺐습니다. '
        '표를 옆으로 밀면 모든 가격 열을 볼 수 있어요.</p>'
        '<div class="cmp-table cmp-table--photos"><table><thead><tr>'
        '<th scope="col">사진</th><th scope="col">상품</th><th scope="col">분류</th><th scope="col">기록</th>'
        '<th scope="col">세일 전 기록 중 최저</th><th scope="col">기록 중 최고</th>'
        '<th scope="col">12월 평균</th><th scope="col">현재가</th><th scope="col">차이(%)</th>'
        f'</tr></thead><tbody>{"".join(trs)}</tbody></table></div></section>'
        '<section><h2>이렇게 보세요</h2>'
        '<p>세일가가 평소보다 싼지는 세일 전 가격과 비교해야 알 수 있어요. '
        '차이가 마이너스인 상품은 12월에 기록한 가장 싼 가격보다도 싸진 것이고, '
        '0%면 세일 전과 같은 가격입니다. 설치비·카드 혜택·사은품 조건은 공식 상품 페이지에서 확인하세요.</p>'
        f'<p>{link("guide.html", "랭킹킹 구매 가이드")} · {link("total.html", "통합 랭킹 TOP 100")} · '
        f'{link("compare/", "몰별 최저가 비교")}</p></section>'
        + faq_html
    )
    canonical = BASE + SAMSUNG_SALE_PATH
    page(SAMSUNG_SALE_PATH, title, desc, content, ranking=True, jsonld=ld_json({
        "@context": "https://schema.org",
        "@graph": [
            {"@type": "CollectionPage", "@id": canonical + "#page", "url": canonical,
             "name": "삼성 세일, 진짜 싸졌나", "description": desc, "inLanguage": "ko-KR",
             "isPartOf": website_ref()},
            {"@type": "BreadcrumbList", "@id": canonical + "#breadcrumb", "itemListElement": [
                {"@type": "ListItem", "position": 1, "name": SITE, "item": BASE},
                {"@type": "ListItem", "position": 2, "name": "삼성 세일 기준가", "item": canonical}]},
            {"@type": "ItemList", "@id": canonical + "#items", "name": "삼성 세일 기준가 상품",
             "numberOfItems": len(rows),
             "itemListElement": [
                 {"@type": "ListItem", "position": i,
                  "item": product_node(r["p"], canonical)}
                 for i, r in enumerate(rows[:30], 1)]},
            {"@type": "FAQPage", "@id": canonical + "#faq",
             "mainEntity": [
                 {"@type": "Question", "name": q,
                  "acceptedAnswer": {"@type": "Answer", "text": a}}
                 for q, a in faq]},
        ],
    }))
    LAST_MOD[SAMSUNG_SALE_PATH] = str(updated)[:10] or today.isoformat()
    SAMSUNG_SALE_DONE.clear()
    SAMSUNG_SALE_DONE.update({"path": SAMSUNG_SALE_PATH, "count": len(rows),
                              "cheaper": len(cheaper), "first": first, "last": last})
    return dict(SAMSUNG_SALE_DONE)



# ── 💄 다이소 5천원 뷰티 순위 (daiso-beauty/) ─────────────────────
# 다이소 주간 판매 순위에서 뷰티 키워드 상품만 골라 품번·가격과 함께 모은다.
# 숫자는 data/daiso.json 에서만. 키워드 오탐(슬림→립, 일회용 마스크)을 막으려고
# 대분류 '뷰티/위생'이고 중분류 '마스크'(일회용)가 아닌 상품만 쓴다.
DAISO_BEAUTY_PATH = "daiso-beauty/"
DAISO_BEAUTY_KEYWORDS = ("스킨팩", "패드", "크림", "밤", "샴푸", "선크림", "세럼",
                         "토너", "마스크", "앰플", "클렌징", "립")
DAISO_BEAUTY_DONE = {}


def daiso_beauty_rows():
    """다이소 주간 순위순 5천원 이하 뷰티 상품 TOP 20."""
    try:
        mall = data("daiso")
    except (OSError, ValueError):
        return []
    products = mall.get("products") or {}
    rows = []
    for it in ((mall.get("tabs") or {}).get("weekly") or {}).get("items") or []:
        prod = products.get(str(it.get("id")))
        if not prod:
            continue
        name = str(prod.get("name") or "")
        if not any(k in name for k in DAISO_BEAUTY_KEYWORDS):
            continue
        cat = prod.get("category") or {}
        if cat.get("large") != "뷰티/위생" or cat.get("middle") == "마스크":
            continue
        if any(k in name for k in ("생리대", "위생패드", "팬티라이너", "아이스크림")):
            continue
        price = num(prod.get("price"))
        if not 0 < price <= 5000:
            continue
        rows.append({"id": str(it.get("id")), "p": prod, "price": price,
                     "rank": num(it.get("rank")), "delta": it.get("delta")})
        if len(rows) >= 20:
            break
    return rows


def daiso_beauty_page():
    """다이소 뷰티 순위 페이지(daiso-beauty/). 상품이 5개 미만이면 만들지 않는다."""
    rows = daiso_beauty_rows()
    if len(rows) < 5:
        DAISO_BEAUTY_DONE.clear()
        return {}
    mall = data("daiso")
    updated = (mall.get("meta") or {}).get("updatedAt") or ""
    when = date_label(updated)
    item_index = {(m["m"], m["id"]): m["path"] for m in ITEM_MADE}
    trs = []
    for i, r in enumerate(rows, 1):
        prod = r["p"]
        item_path = item_index.get(("daiso", r["id"]))
        name = (link(item_path, prod["name"]) if item_path
                else f'<a href="{app_url("daiso", "weekly", r["id"])}">{escape(prod["name"])}</a>')
        official = source(prod["productUrl"], "공식 상품") if prod.get("productUrl") else ""
        code = str((prod.get("extra") or {}).get("품번") or r["id"])
        delta = r["delta"]
        if isinstance(delta, (int, float)) and delta:
            delta_text = f'{"▲" if delta > 0 else "▼"} {abs(int(delta))}'
        else:
            delta_text = "—"
        photo = thumb_html(prod.get("image"), prod["name"], emoji="💄",
                           kind="rk-thumb--sm", eager=i <= 3)
        trs.append(
            f'<tr><td class="num">{i}</td>'
            f'<td class="thumb">{photo}</td>'
            f'<td>{name}'
            + (f'<br><small>{official}</small>' if official else "")
            + f'</td><td class="num">{escape(code)}</td>'
            f'<td>{escape(str(prod.get("categoryText") or ""))}</td>'
            f'<td class="num">{r["rank"]}위</td>'
            f'<td class="num">{delta_text}</td>'
            f'<td class="num">{won(r["price"])}</td></tr>')
    top = rows[0]["p"]["name"]
    title = f"다이소 뷰티 순위 5천원 이하 TOP {len(rows)} — 품번·가격 ({when} 기준) | 랭킹킹"
    desc = (f"다이소 주간 판매 순위에서 스킨팩·크림·토너·앰플 등 5천원 이하 뷰티 상품 "
            f"{len(rows)}개를 순위순으로 모았습니다. 품번과 현재 가격, 공식 상품 링크를 함께 "
            f"정리했고 매일 갱신됩니다. 지금 뷰티 1위는 {top}입니다.")
    faq = [
        ("다이소 뷰티 순위는 어떤 기준인가요?",
         "다이소몰 공식 주간 판매 순위에서 상품명에 스킨팩·패드·크림·샴푸·선크림·세럼·토너·"
         "마스크·앰플·클렌징·립 등이 들어간 5천원 이하 뷰티 상품만 골라, 주간 순위 순서대로 "
         f"TOP {len(rows)}를 보여드립니다."),
        ("품번은 어디에 쓰나요?",
         "표의 품번을 다이소 매장 직원에게 보여주거나 다이소몰에서 검색하면 같은 상품을 바로 "
         "찾을 수 있습니다. 매장마다 재고가 다르니 방문 전에 재고를 확인하세요."),
        ("가격은 매일 바뀌나요?",
         "랭킹킹이 매일 아침 다이소몰 순위를 다시 수집해 순위와 가격을 갱신합니다. "
         "표시 가격은 수집 시점 기준이라 매장 가격과 다를 수 있습니다."),
    ]
    faq_html = ('<section class="ranking-section" id="faq"><h2>다이소 뷰티 순위 자주 묻는 질문</h2>'
                + "".join(f'<details><summary>{escape(q)}</summary><p>{escape(a)}</p></details>' for q, a in faq)
                + '</section>')
    content = (
        '<section class="ranking-hero"><h1>💄 다이소 5천원 뷰티 순위</h1>'
        '<p><strong>5천원으로 뭐 살까? 다이소 뷰티 순위, 매일 갱신!</strong></p>'
        f'<p>다이소 주간 판매 순위에서 5천원 이하 뷰티 상품 {len(rows)}개를 순위순으로 모았어요. '
        '품번까지 적어 뒀으니 매장에서 바로 찾을 수 있어요.</p>'
        f'<p class="rk-stats"><span><b>{len(rows)}</b>개 뷰티 상품</span>'
        f'<span>뷰티 1위 <b>{escape(top)}</b></span>'
        f'<span>갱신 <b>{escape((mall.get("meta") or {}).get("updatedLabel") or when)}</b></span></p>'
        f'<p>기준: 다이소몰 공식 주간 판매 순위 · {escape((mall.get("meta") or {}).get("updatedLabel") or when)} 수집 · '
        '가격은 수집 시점 표시가입니다. 매장 재고는 매장마다 달라요.</p>'
        f'<p class="ranking-links">{link("malls/daiso.html", "다이소 인기순위")} · '
        f'{link("daiso-code/", "다이소 품번 검색")} · '
        f'{link("daiso-category/", "다이소 카테고리별 1등")} · '
        f'{link("total.html", "통합 랭킹 TOP 100")}</p></section>'
        '<section class="ranking-section"><h2>다이소 뷰티 TOP '
        f'{len(rows)} (주간 순위순)</h2>'
        '<p class="ranking-basis">순위는 다이소 전체 주간 판매 순위에서의 자리입니다. '
        '표를 옆으로 밀면 품번·가격 열까지 볼 수 있어요.</p>'
        '<div class="cmp-table cmp-table--photos"><table><thead><tr>'
        '<th scope="col">뷰티 순위</th><th scope="col">사진</th><th scope="col">상품</th>'
        '<th scope="col">품번</th><th scope="col">분류</th><th scope="col">주간 순위</th>'
        '<th scope="col">순위 변동</th><th scope="col">가격</th>'
        f'</tr></thead><tbody>{"".join(trs)}</tbody></table></div></section>'
        '<section><h2>이렇게 보세요</h2>'
        '<p>스킨팩·토너·앰플처럼 매일 쓰는 뷰티템은 5천원 이하에서도 순위가 자주 바뀝니다. '
        '품번을 메모해 두면 매장에서 헤매지 않고, 공식 상품 링크에서 성분과 사용법을 먼저 '
        '확인할 수 있어요. 피부에 닿는 상품은 사용 전 성분을 확인하세요.</p>'
        f'<p>{link("daiso-code/", "다이소 품번 검색")} · {link("guide.html", "랭킹킹 구매 가이드")}</p></section>'
        + faq_html
    )
    canonical = BASE + DAISO_BEAUTY_PATH
    page(DAISO_BEAUTY_PATH, title, desc, content, ranking=True, jsonld=ld_json({
        "@context": "https://schema.org",
        "@graph": [
            {"@type": "CollectionPage", "@id": canonical + "#page", "url": canonical,
             "name": "다이소 5천원 뷰티 순위", "description": desc, "inLanguage": "ko-KR",
             "isPartOf": website_ref()},
            {"@type": "BreadcrumbList", "@id": canonical + "#breadcrumb", "itemListElement": [
                {"@type": "ListItem", "position": 1, "name": SITE, "item": BASE},
                {"@type": "ListItem", "position": 2, "name": "다이소 뷰티 순위", "item": canonical}]},
            {"@type": "ItemList", "@id": canonical + "#items", "name": "다이소 뷰티 상품",
             "numberOfItems": len(rows),
             "itemListElement": [
                 {"@type": "ListItem", "position": i,
                  "item": product_node(r["p"], canonical)}
                 for i, r in enumerate(rows, 1)]},
            {"@type": "FAQPage", "@id": canonical + "#faq",
             "mainEntity": [
                 {"@type": "Question", "name": q,
                  "acceptedAnswer": {"@type": "Answer", "text": a}}
                 for q, a in faq]},
        ],
    }))
    LAST_MOD[DAISO_BEAUTY_PATH] = str(updated)[:10] or kst_now().date().isoformat()
    DAISO_BEAUTY_DONE.clear()
    DAISO_BEAUTY_DONE.update({"path": DAISO_BEAUTY_PATH, "count": len(rows), "top": top})
    return dict(DAISO_BEAUTY_DONE)


# ── ✍️ 다이소 필사·문구 순위 (daiso-writing/) ─────────────────────
# 다이소 주간 판매 순위에서 필사·문구 키워드 상품만 골라 품번·가격과 함께 모은다.
# 숫자는 data/daiso.json 에서만. 오탐(개인정보 지우개=청소용, 붓펜 아이라이너=뷰티,
# 립타투 스티커=뷰티)을 막으려고 대분류 '문구/팬시'인 상품만 쓴다.
# 해당 상품이 5개 미만이면 페이지를 만들지 않는다(할일 규칙).
DAISO_WRITING_PATH = "daiso-writing/"
DAISO_WRITING_KEYWORDS = ("필사", "노트", "볼펜", "지우개", "샤프", "형광펜",
                          "인덱스", "문진", "다이어리", "스티커", "메모", "연필",
                          "펜", "마카")
DAISO_WRITING_DONE = {}


def daiso_writing_rows():
    """다이소 주간 순위순 필사·문구 상품 TOP 20."""
    try:
        mall = data("daiso")
    except (OSError, ValueError):
        return []
    products = mall.get("products") or {}
    rows = []
    for it in ((mall.get("tabs") or {}).get("weekly") or {}).get("items") or []:
        prod = products.get(str(it.get("id")))
        if not prod:
            continue
        name = str(prod.get("name") or "")
        if not any(k in name for k in DAISO_WRITING_KEYWORDS):
            continue
        if (prod.get("category") or {}).get("large") != "문구/팬시":
            continue
        if any(k in name for k in ("개인 정보", "아이라이너", "아이브로우", "립타투", "립 타투")):
            continue
        price = num(prod.get("price"))
        if price <= 0:
            continue
        rows.append({"id": str(it.get("id")), "p": prod, "price": price,
                     "rank": num(it.get("rank")), "delta": it.get("delta")})
        if len(rows) >= 20:
            break
    return rows


def daiso_writing_page():
    """다이소 필사·문구 순위 페이지(daiso-writing/). 상품이 5개 미만이면 만들지 않는다."""
    rows = daiso_writing_rows()
    if len(rows) < 5:
        DAISO_WRITING_DONE.clear()
        return {}
    mall = data("daiso")
    updated = (mall.get("meta") or {}).get("updatedAt") or ""
    when = date_label(updated)
    item_index = {(m["m"], m["id"]): m["path"] for m in ITEM_MADE}
    trs = []
    for i, r in enumerate(rows, 1):
        prod = r["p"]
        item_path = item_index.get(("daiso", r["id"]))
        name = (link(item_path, prod["name"]) if item_path
                else f'<a href="{app_url("daiso", "weekly", r["id"])}">{escape(prod["name"])}</a>')
        official = source(prod["productUrl"], "공식 상품") if prod.get("productUrl") else ""
        code = str((prod.get("extra") or {}).get("품번") or r["id"])
        delta = r["delta"]
        if isinstance(delta, (int, float)) and delta:
            delta_text = f'{"▲" if delta > 0 else "▼"} {abs(int(delta))}'
        else:
            delta_text = "—"
        photo = thumb_html(prod.get("image"), prod["name"], emoji="✍️",
                           kind="rk-thumb--sm", eager=i <= 3)
        trs.append(
            f'<tr><td class="num">{i}</td>'
            f'<td class="thumb">{photo}</td>'
            f'<td>{name}'
            + (f'<br><small>{official}</small>' if official else "")
            + f'</td><td class="num">{escape(code)}</td>'
            f'<td>{escape(str(prod.get("categoryText") or ""))}</td>'
            f'<td class="num">{r["rank"]}위</td>'
            f'<td class="num">{delta_text}</td>'
            f'<td class="num">{won(r["price"])}</td></tr>')
    top = rows[0]["p"]["name"]
    title = f"다이소 필사 문구 순위 품번 TOP {len(rows)} — 가격 ({when} 기준) | 랭킹킹"
    desc = (f"다이소 주간 판매 순위에서 필사노트·펜·지우개·다이어리 등 문구 상품 "
            f"{len(rows)}개를 순위순으로 모았습니다. 품번과 현재 가격, 공식 상품 링크를 함께 "
            f"정리했고 매일 갱신됩니다. 지금 문구 1위는 {top}입니다.")
    faq = [
        ("다이소 필사·문구 순위는 어떤 기준인가요?",
         "다이소몰 공식 주간 판매 순위에서 상품명에 필사·노트·펜·볼펜·지우개·샤프·형광펜·"
         "인덱스·문진·다이어리·스티커 등이 들어간 문구/팬시 상품만 골라, 주간 순위 순서대로 "
         f"TOP {len(rows)}를 보여드립니다."),
        ("품번은 어디에 쓰나요?",
         "표의 품번을 다이소 매장 직원에게 보여주거나 다이소몰에서 검색하면 같은 상품을 바로 "
         "찾을 수 있습니다. 매장마다 재고가 다르니 방문 전에 재고를 확인하세요."),
        ("가격은 매일 바뀌나요?",
         "랭킹킹이 매일 아침 다이소몰 순위를 다시 수집해 순위와 가격을 갱신합니다. "
         "표시 가격은 수집 시점 기준이라 매장 가격과 다를 수 있습니다."),
    ]
    faq_html = ('<section class="ranking-section" id="faq"><h2>다이소 필사·문구 순위 자주 묻는 질문</h2>'
                + "".join(f'<details><summary>{escape(q)}</summary><p>{escape(a)}</p></details>' for q, a in faq)
                + '</section>')
    content = (
        '<section class="ranking-hero"><h1>✍️ 다이소 필사·문구 순위</h1>'
        '<p><strong>다이소 필사·문구 순위, 품번과 가격을 한눈에</strong></p>'
        f'<p>다이소 주간 판매 순위에서 필사·문구 상품 {len(rows)}개를 순위순으로 모았어요. '
        '품번까지 적어 뒀으니 매장에서 바로 찾을 수 있어요.</p>'
        f'<p class="rk-stats"><span><b>{len(rows)}</b>개 문구 상품</span>'
        f'<span>문구 1위 <b>{escape(top)}</b></span>'
        f'<span>갱신 <b>{escape((mall.get("meta") or {}).get("updatedLabel") or when)}</b></span></p>'
        f'<p>기준: 다이소몰 공식 주간 판매 순위 · {escape((mall.get("meta") or {}).get("updatedLabel") or when)} 수집 · '
        '가격은 수집 시점 표시가입니다. 매장 재고는 매장마다 달라요.</p>'
        f'<p class="ranking-links">{link("malls/daiso.html", "다이소 인기순위")} · '
        f'{link("daiso-code/", "다이소 품번 검색")} · '
        f'{link("daiso-beauty/", "다이소 5천원 뷰티 순위")} · '
        f'{link("total.html", "통합 랭킹 TOP 100")}</p></section>'
        '<section class="ranking-section"><h2>다이소 필사·문구 TOP '
        f'{len(rows)} (주간 순위순)</h2>'
        '<p class="ranking-basis">순위는 다이소 전체 주간 판매 순위에서의 자리입니다. '
        '표를 옆으로 밀면 품번·가격 열까지 볼 수 있어요.</p>'
        '<div class="cmp-table cmp-table--photos"><table><thead><tr>'
        '<th scope="col">문구 순위</th><th scope="col">사진</th><th scope="col">상품</th>'
        '<th scope="col">품번</th><th scope="col">분류</th><th scope="col">주간 순위</th>'
        '<th scope="col">순위 변동</th><th scope="col">가격</th>'
        f'</tr></thead><tbody>{"".join(trs)}</tbody></table></div></section>'
        '<section><h2>이렇게 보세요</h2>'
        '<p>필사노트·펜·지우개처럼 자주 찾는 문구는 품절이 잦아서 순위가 자주 바뀝니다. '
        '품번을 메모해 두면 매장에서 헤매지 않고, 공식 상품 링크에서 재고와 옵션을 먼저 '
        '확인할 수 있어요.</p>'
        f'<p>{link("daiso-code/", "다이소 품번 검색")} · {link("guide.html", "랭킹킹 구매 가이드")}</p></section>'
        + faq_html
    )
    canonical = BASE + DAISO_WRITING_PATH
    page(DAISO_WRITING_PATH, title, desc, content, ranking=True, jsonld=ld_json({
        "@context": "https://schema.org",
        "@graph": [
            {"@type": "CollectionPage", "@id": canonical + "#page", "url": canonical,
             "name": "다이소 필사·문구 순위", "description": desc, "inLanguage": "ko-KR",
             "isPartOf": website_ref()},
            {"@type": "BreadcrumbList", "@id": canonical + "#breadcrumb", "itemListElement": [
                {"@type": "ListItem", "position": 1, "name": SITE, "item": BASE},
                {"@type": "ListItem", "position": 2, "name": "다이소 필사·문구 순위", "item": canonical}]},
            {"@type": "ItemList", "@id": canonical + "#items", "name": "다이소 필사·문구 상품",
             "numberOfItems": len(rows),
             "itemListElement": [
                 {"@type": "ListItem", "position": i,
                  "item": product_node(r["p"], canonical)}
                 for i, r in enumerate(rows, 1)]},
            {"@type": "FAQPage", "@id": canonical + "#faq",
             "mainEntity": [
                 {"@type": "Question", "name": q,
                  "acceptedAnswer": {"@type": "Answer", "text": a}}
                 for q, a in faq]},
        ],
    }))
    LAST_MOD[DAISO_WRITING_PATH] = str(updated)[:10] or kst_now().date().isoformat()
    DAISO_WRITING_DONE.clear()
    DAISO_WRITING_DONE.update({"path": DAISO_WRITING_PATH, "count": len(rows), "top": top})
    return dict(DAISO_WRITING_DONE)

# ── 🧭 비교/구매 가이드 (guides/) ───────────────────────────────────
# 몰 랭킹 데이터(data/*.json)에서 키워드가 맞는 상품만 모아 몰별로 나란히 비교한다.
# 숫자는 데이터에서만 계산하고, 한쪽 몰 랭킹에 상품이 없으면 없다고 그대로 적는다.
# 전체 상품이 3개 미만이거나 비교할 몰이 2곳 미만이면 그 가이드는 만들지 않는다.
GUIDES_PATH = "guides/"
GUIDES_DONE = []
# (몰, 탭, 포함 키워드, 제외 키워드, 가격 하한, 가격 상한)
GUIDE_SPECS = [
    dict(slug="lip-brush", emoji="💄",
         title="다이소 vs 올리브영, 립 브러시는 어디서 사는 게 좋을까?",
         topic="립 브러시·퍼프", tip="립 브러시는 팁 모양과 세척이 쉬운지를 먼저 보세요. 자주 바꾸는 소품이면 낮은 가격부터, 오래 쓸 거면 공식 상품 페이지에서 재질과 길이를 확인하세요.",
         sources=[("daiso", ("rising", "weekly"), ("립 브러시", "립브러시", "퍼프"), (), 0, 0),
                  ("oliveyoung", "selling", ("립 브러시", "립브러시", "메이크업 브러시", "퍼프"), ("쿠션",), 0, 0)]),
    dict(slug="mask-pack", emoji="🧴",
         title="마스크팩은 다이소·올리브영·화해 중 어디서 사는 게 좋을까?",
         topic="마스크팩·스킨팩", tip="마스크팩은 총액을 매수로 나눈 장당 가격과 성분을 함께 보세요. 스킨팩은 매수가 많아 장당 가격은 낮아도 사용 방식이 다릅니다.",
         sources=[("daiso", "weekly", ("스킨팩", "마스크팩"), ("풋", "헤어"), 0, 0),
                  ("oliveyoung", "selling", ("마스크팩", "스킨팩"), (), 0, 0),
                  ("hwahae", "popular", ("마스크팩",), ("세럼", "앰플 기획", "크림"), 0, 0)]),
    dict(slug="serum", emoji="💧",
         title="세럼은 올리브영·화해·다이소 중 어디서 사는 게 좋을까?",
         topic="세럼·앰플", tip="세럼은 용량과 기획 구성(리필·증정)이 달라 총액만으로 비교하면 안 됩니다. ml당 가격과 전성분을 공식 페이지에서 확인하세요.",
         sources=[("oliveyoung", "selling", ("세럼", "앰플"), ("크림", "토너", "선크림", "선세럼"), 0, 0),
                  ("hwahae", "popular", ("세럼", "앰플"), ("크림", "토너", "마스크"), 0, 0),
                  ("daiso", "weekly", ("세럼", "앰플"), ("두피",), 0, 0)]),
    dict(slug="sunscreen", emoji="☀️",
         title="선크림은 올리브영·화해·다이소 중 어디서 사는 게 좋을까?",
         topic="선크림", tip="선크림은 용량과 1+1 같은 기획 구성을 나눠 봐야 합니다. 자외선 차단 지수와 피부 타입 적합성은 공식 페이지에서 확인하세요.",
         sources=[("oliveyoung", "selling", ("선크림", "선세럼"), (), 0, 0),
                  ("hwahae", "popular", ("선크림",), (), 0, 0),
                  ("daiso", "weekly", ("선크림",), (), 0, 0)]),
    dict(slug="toilet-paper", emoji="🧻",
         title="화장지는 코스트코·이마트·다이소 중 어디서 사는 게 좋을까?",
         topic="화장지", tip="화장지는 롤 수와 롤 길이가 달라 총액 비교만으로는 부족합니다. 총 길이로 나눈 가격과 보관 공간을 함께 보세요.",
         sources=[("costco", "review", ("화장지",), (), 0, 0),
                  ("emart", "all", ("화장지",), (), 0, 0),
                  ("daiso", "weekly", ("롤 화장지", "화장지"), ("물티슈", "미용티슈", "키친타월"), 0, 0)]),
    dict(slug="wipes-tissue", emoji="🧺",
         title="물티슈와 티슈는 다이소·코스트코·이마트 중 어디서 사는 게 좋을까?",
         topic="물티슈·티슈·키친타월", tip="물티슈와 티슈는 매수와 크기가 달라 총액을 매수로 나눠 봐야 합니다. 캡형인지, 한 장 크기는 어떤지 공식 페이지에서 확인하세요.",
         sources=[("daiso", "weekly", ("물티슈", "미용티슈", "키친타월"), (), 0, 0),
                  ("costco", "review", ("물티슈", "티슈"), ("화장지",), 0, 0),
                  ("emart", "all", ("물티슈", "티슈"), ("화장지",), 0, 0)]),
    dict(slug="heat-inner", emoji="🧣",
         title="겨울 이너는 유니클로 히트텍과 탑텐 중 어디서 사는 게 좋을까?",
         topic="겨울 발열 이너", tip="여성 랭킹 기준입니다. 겨울 이너는 소재 혼용률과 핏, 세탁 뒤 수축을 함께 보세요. 같은 가격대라도 터틀넥·레깅스처럼 형태가 다르면 용도가 다릅니다.",
         sources=[("uniqlo", "women", ("히트텍",), (), 0, 0),
                  ("topten", "women", ("수퍼웜", "발열"), (), 0, 0)]),
    dict(slug="gift-10000", emoji="🎁",
         title="1만원대 선물은 카카오·무인양품·다이소 중 어디서 사는 게 좋을까?",
         topic="1만원 안팎 선물 후보", tip="선물은 가격보다 받는 사람 취향과 배송·포장 방식이 중요합니다. 카카오 선물하기는 배송 방식, 무인양품·다이소는 매장 재고를 확인하세요.",
         sources=[("kakao", "ranking", (), (), 5000, 15000),
                  ("muji", "review", (), ("파일박스", "뚜껑", "캐스터", "스탠드", "수납"), 5000, 15000),
                  ("daiso", "weekly", (), ("물티슈", "미용티슈", "키친타월", "화장지", "클리너", "걸레", "수납"), 5000, 15000)]),
]


def _guide_rows(key, tab, keywords, excludes, price_min, price_max, limit=8):
    try:
        mall = data(key)
    except (OSError, ValueError):
        return None, []
    products = mall.get("products") or {}
    rows, seen = [], set()
    tabs = tab if isinstance(tab, tuple) else (tab,)
    items = [it for t in tabs for it in ((mall.get("tabs") or {}).get(t) or {}).get("items") or []]
    for it in items:
        pid = str(it.get("id"))
        prod = products.get(pid)
        if not prod or pid in seen:
            continue
        name = str(prod.get("name") or "")
        if keywords and not any(k in name for k in keywords):
            continue
        if any(k in name for k in excludes):
            continue
        price = num(prod.get("price"))
        if price <= 0 or (price_min and price < price_min) or (price_max and price > price_max):
            continue
        seen.add(pid)
        rows.append({"id": pid, "p": prod, "price": price, "rank": num(it.get("rank"))})
        if len(rows) >= limit:
            break
    return mall, rows


def _median(values):
    vals = sorted(values)
    n = len(vals)
    if not n:
        return 0
    return vals[n // 2] if n % 2 else (vals[n // 2 - 1] + vals[n // 2]) // 2


def _guide_short_date(text):
    """'2026년 12월 24일 08:13' 또는 ISO 시각 → '12.24'. 없으면 빈 문자열."""
    if not text:
        return ""
    m = re.search(r"(\d{1,2})월\s*(\d{1,2})일", str(text))
    if m:
        return f"{int(m.group(1))}.{int(m.group(2)):02d}"
    m = re.match(r"\d{4}-(\d{2})-(\d{2})", str(text))
    return f"{int(m.group(1))}.{int(m.group(2))}" if m else ""


def _guide_read_min(count):
    """상품 N개를 비교표로 훑어보는 대략 읽기 시간(분)."""
    return max(1, math.ceil(count / 8))


def _guide_card_html(m):
    """허브·하단 추천에 쓰는 가이드 카드 1장."""
    malls = "".join(f'<li>{escape(x)}</li>' for x in m["malls"])
    pills = f'<span class="guide-pill">상품 {m["count"]}개 비교</span>'
    pills += f'<span class="guide-pill">약 {m["read_min"]}분</span>'
    date = _guide_short_date(m.get("updated_at"))
    if date:
        pills += f'<span class="guide-pill guide-pill--date">{date} 기준</span>'
    return ('<article class="guide-card">'
            f'<a class="guide-card-link" href="{escape(site_url(m["path"]))}">'
            f'<span class="guide-card-top"><span class="guide-card-emoji" aria-hidden="true">{m["emoji"]}</span>'
            f'<span class="guide-card-topic">{escape(m["topic"])}</span></span>'
            f'<h2 class="guide-card-title">{escape(m["title"])}</h2>'
            f'<p class="guide-card-desc">{escape(m["verdict"])}</p>'
            f'<ul class="guide-card-malls" aria-label="비교한 몰">{malls}</ul>'
            f'<span class="guide-card-foot">{pills}</span></a></article>')


def _guide_mall_cards_html(groups, cheapest, median_low):
    """가이드 상세 '몰별 한눈에 비교' — 몰별 요약 카드."""
    cards = []
    for g in groups:
        flags = []
        if g["rows"]:
            if g is cheapest:
                flags.append('<span class="guide-flag">최저가</span>')
            if g is median_low:
                flags.append('<span class="guide-flag guide-flag--median">중앙값 최저</span>')
        is_best = bool(g["rows"]) and (g is cheapest or g is median_low)
        low_txt = won(g["low"]) if g["rows"] else "없음"
        med_txt = won(g["median"]) if g["rows"] else "없음"
        href = escape(site_url("malls/" + g["key"] + ".html"))
        cards.append(
            f'<li class="guide-mall-card{" is-best" if is_best else ""}">'
            '<div class="guide-mall-card-head">'
            f'<a class="guide-mall-name" href="{href}">{escape(g["label"])}</a>'
            f'{"".join(flags)}</div>'
            '<dl class="guide-mall-figs">'
            f'<div><dt>모은 상품</dt><dd>{g["count"]}개</dd></div>'
            f'<div class="is-low"><dt>최저가</dt><dd>{low_txt}</dd></div>'
            f'<div><dt>가격 중앙값</dt><dd>{med_txt}</dd></div>'
            '</dl>'
            f'<p class="guide-mall-updated">수집 {escape(g["updated"])}</p></li>')
    return f'<ul class="guide-mall-cards">{"".join(cards)}</ul>'


def guide_pages():
    """비교/구매 가이드 8개(guides/{slug}.html)와 목록(guides/)."""
    GUIDES_DONE.clear()
    item_index = {(m["m"], m["id"]): m["path"] for m in ITEM_MADE}
    built = []
    for spec in GUIDE_SPECS:
        groups = []
        for key, tab, keywords, excludes, price_min, price_max in spec["sources"]:
            mall, rows = _guide_rows(key, tab, keywords, excludes, price_min, price_max)
            if mall is None:
                continue
            label = str(mall.get("label") or key)
            prices = [r["price"] for r in rows]
            groups.append(dict(key=key, tab=tab, label=label, mall=mall, rows=rows,
                               count=len(rows), low=min(prices) if prices else 0,
                               median=_median(prices),
                               updated=(mall.get("meta") or {}).get("updatedLabel") or "",
                               updated_at=(mall.get("meta") or {}).get("updatedAt") or ""))
        total = sum(g["count"] for g in groups)
        if total < 3 or len(groups) < 2:
            continue
        with_rows = [g for g in groups if g["rows"]]
        cheapest = min(with_rows, key=lambda g: g["low"]) if with_rows else None
        median_low = min(with_rows, key=lambda g: g["median"]) if with_rows else None
        empty = [g["label"] for g in groups if not g["rows"]]
        verdict_parts = []
        if cheapest:
            verdict_parts.append(
                f"가장 낮은 표시가는 {cheapest['label']} {won(cheapest['low'])}이고, "
                f"모은 상품 가격의 중앙값이 가장 낮은 곳은 {median_low['label']} {won(median_low['median'])}입니다.")
        if empty:
            verdict_parts.append(
                f"{'·'.join(empty)} 랭킹에서는 이번 수집에서 {spec['topic']} 상품이 확인되지 않았습니다.")
        verdict_parts.append("구성·용량이 상품마다 달라 총액만으로 우열을 정하지 말고 아래 표에서 구성을 함께 보세요.")
        verdict = " ".join(verdict_parts)
        faq = [
            (spec["title"], verdict),
            (f"{spec['topic']} 가격은 매일 바뀌나요?",
             "랭킹킹이 매일 아침 각 몰 랭킹을 다시 수집해 순위와 가격을 갱신합니다. "
             "표시 가격은 수집 시점 기준이라 결제 금액과 다를 수 있습니다."),
            ("비교할 때 무엇을 봐야 하나요?", spec["tip"]),
        ]
        mall_names = "·".join(g["label"] for g in groups)
        title = f"{spec['title']} | 랭킹킹"
        desc = (f"{mall_names} 랭킹에서 {spec['topic']} 상품 {total}개를 모아 "
                "몰별 최저가와 가격 중앙값, 순위 상품을 비교했습니다.")
        updated_at = max((g["updated_at"] for g in groups if g["updated_at"]), default="")
        built.append(dict(
            path=f"{GUIDES_PATH}{spec['slug']}.html", spec=spec, groups=groups,
            with_rows=with_rows, cheapest=cheapest, median_low=median_low, verdict=verdict,
            faq=faq, total=total, mall_names=mall_names, title=title, desc=desc,
            updated_at=updated_at))
    if not built:
        return []
    made = [dict(path=b["path"], slug=b["spec"]["slug"], title=b["spec"]["title"],
                 topic=b["spec"]["topic"], emoji=b["spec"]["emoji"], count=b["total"],
                 verdict=b["verdict"], malls=[g["label"] for g in b["groups"]],
                 updated_at=b["updated_at"], read_min=_guide_read_min(b["total"]))
            for b in built]

    for i, b in enumerate(built):
        spec = b["spec"]
        groups = b["groups"]
        path = b["path"]
        canonical = BASE + path
        verdict = b["verdict"]
        faq = b["faq"]
        others = [m for m in made if m["slug"] != spec["slug"]]
        rot = i % len(others) if others else 0
        top_others = (others[rot:] + others[:rot])[:4]
        other_pills = "".join(
            f'<a class="guide-other-pill" href="{escape(site_url(m["path"]))}">'
            f'<span aria-hidden="true">{m["emoji"]}</span> {escape(m["topic"])}</a>'
            for m in top_others)
        toc_links = ['<a href="#compare">몰별 한눈에 비교</a>']
        toc_links += [f'<a href="#mall-{escape(g["key"])}">{escape(g["label"])}</a>' for g in groups]
        toc_links.append('<a href="#faq">자주 묻는 질문</a>')
        sections = []
        for g in groups:
            if not g["rows"]:
                sections.append(
                    f'<section class="ranking-section guide-mall" id="mall-{escape(g["key"])}">'
                    f'<h2>{escape(g["label"])}에서는?</h2>'
                    '<div class="guide-empty">'
                    f'<p>이번 수집({escape(g["updated"])}) 랭킹에서 {escape(spec["topic"])} 상품이 '
                    '확인되지 않았습니다. 랭킹 밖 상품이 없다는 뜻은 아니니 공식몰 검색도 함께 보세요.</p>'
                    f'<p><a href="{escape(site_url("malls/" + g["key"] + ".html"))}">'
                    f'{escape(g["label"])} 랭킹 보기 →</a></p></div></section>')
                continue
            rows_html = []
            for r in g["rows"]:
                prod = r["p"]
                item_path = item_index.get((g["key"], r["id"]))
                tab0 = g["tab"][0] if isinstance(g["tab"], tuple) else g["tab"]
                name = (link(item_path, prod["name"]) if item_path
                        else f'<a href="{app_url(g["key"], tab0, r["id"])}">{escape(prod["name"])}</a>')
                official = source(prod["productUrl"], "공식 상품") if prod.get("productUrl") else ""
                photo = thumb_html(prod.get("image"), prod["name"], emoji=spec["emoji"],
                                   kind="rk-thumb--sm")
                rows_html.append(
                    '<li class="guide-product">'
                    f'<span class="guide-rank" aria-label="{r["rank"]}위"><b>{r["rank"]}</b><small>위</small></span>'
                    f'{photo}'
                    f'<div class="guide-product-main">{name}'
                    + (f'<p class="guide-product-src">{official}</p>' if official else "")
                    + '</div>'
                    f'<strong class="guide-product-price">{won(r["price"])}</strong></li>')
            sections.append(
                f'<section class="ranking-section guide-mall" id="mall-{escape(g["key"])}">'
                f'<h2>{escape(g["label"])} {escape(spec["topic"])} {g["count"]}개</h2>'
                f'<p class="ranking-basis">기준: {escape(g["label"])} 랭킹 · {escape(g["updated"])} 수집</p>'
                '<ul class="guide-chip-list">'
                f'<li class="is-low"><span>최저</span><b>{won(g["low"])}</b></li>'
                f'<li><span>중앙값</span><b>{won(g["median"])}</b></li>'
                f'<li><span>수집</span>{escape(g["updated"])}</li></ul>'
                f'<ol class="guide-products">{"".join(rows_html)}</ol></section>')
        more_cards = "".join(_guide_card_html(m) for m in top_others)
        content = (
            '<section class="ranking-hero guide-detail-hero">'
            '<p class="guide-kicker">비교/구매 가이드</p>'
            f'<h1>{spec["emoji"]} {escape(spec["title"])}</h1>'
            '<ul class="hero-stats">'
            f'<li><b>{b["total"]}</b>개 상품 비교</li>'
            f'<li>비교 몰 <b>{escape(b["mall_names"])}</b></li>'
            f'<li>약 <b>{_guide_read_min(b["total"])}분</b> 읽기</li></ul>'
            f'<p class="ranking-links">{link(GUIDES_PATH, "비교/구매 가이드 전체")} · '
            f'{link("compare/", "몰별 최저가 비교")} · {link("total.html", "통합 랭킹 TOP 100")}</p></section>'
            '<section class="guide-summary-wrap">'
            '<div class="guide-callout">'
            '<p class="guide-callout-label">핵심 요약</p>'
            f'<p class="guide-callout-lead"><strong>{escape(verdict)}</strong></p>'
            f'<p class="guide-callout-tip">{escape(spec["tip"])}</p></div>'
            f'<nav class="ranking-jump guide-toc" aria-label="가이드 목차">{"".join(toc_links)}</nav>'
            f'<nav class="guide-other-pills" aria-label="다른 가이드"><span class="guide-other-label">다른 가이드</span>'
            f'{other_pills}</nav></section>'
            '<div class="guide-body">'
            '<section class="ranking-section" id="compare"><h2>몰별 한눈에 비교</h2>'
            f'{_guide_mall_cards_html(groups, b["cheapest"], b["median_low"])}</section>'
            + "\n".join(sections)
            + '<section class="ranking-section" id="faq"><h2>자주 묻는 질문</h2>'
            + _faq_html(faq, accordion=True) + '</section>'
            '<section class="ranking-section guide-more"><h2>다른 비교/구매 가이드</h2>'
            f'<div class="guide-grid guide-grid--more">{more_cards}</div>'
            f'<p class="guide-more-all"><a class="ranking-full" href="{escape(site_url(GUIDES_PATH))}">'
            '가이드 전체 보기 →</a></p></section>'
            '</div>')
        page(path, b["title"], b["desc"], content, ranking=True, jsonld=ld_json({
            "@context": "https://schema.org",
            "@graph": [
                {"@type": "CollectionPage", "@id": canonical + "#page", "url": canonical,
                 "name": spec["title"], "description": b["desc"], "inLanguage": "ko-KR",
                 "isPartOf": website_ref()},
                {"@type": "BreadcrumbList", "@id": canonical + "#breadcrumb", "itemListElement": [
                    {"@type": "ListItem", "position": 1, "name": SITE, "item": BASE},
                    {"@type": "ListItem", "position": 2, "name": "비교/구매 가이드",
                     "item": BASE + GUIDES_PATH},
                    {"@type": "ListItem", "position": 3, "name": spec["topic"], "item": canonical}]},
                {"@type": "FAQPage", "@id": canonical + "#faq", "mainEntity": [
                    {"@type": "Question", "name": q,
                     "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in faq]},
            ],
        }))
        LAST_MOD[path] = kst_now().date().isoformat()
        GUIDES_DONE.append(dict(path=path, title=spec["title"], topic=spec["topic"],
                                emoji=spec["emoji"], count=b["total"], verdict=verdict))

    cards = "".join(_guide_card_html(m) for m in made)
    desc = (f"다이소·올리브영·코스트코 등 몰 랭킹 데이터로 만든 비교/구매 가이드 {len(made)}개입니다. "
            "립 브러시, 마스크팩, 세럼, 화장지처럼 자주 사는 상품을 몰별 최저가와 중앙값으로 비교합니다.")
    content = (
        '<section class="ranking-hero guide-hero">'
        '<h1>🧭 비교/구매 가이드</h1>'
        '<p class="hero-lede"><strong>어디서 사는 게 좋을까? 몰 랭킹 데이터로 나란히 비교했어요.</strong></p>'
        '<ul class="hero-stats">'
        f'<li><b>{len(made)}</b>개 가이드</li>'
        '<li><b>매일</b> 갱신</li>'
        '<li>몰별 <b>최저가</b>·<b>중앙값</b> 비교</li></ul>'
        '<p class="hero-note">숫자는 각 몰 랭킹 수집 데이터에서만 계산하고 매일 갱신됩니다.</p></section>'
        '<section class="ranking-section guide-hub" aria-label="비교/구매 가이드 목록">'
        f'<div class="guide-grid">{cards}</div></section>')
    page(GUIDES_PATH, "비교/구매 가이드 — 어디서 사는 게 좋을까? | 랭킹킹", desc, content,
         ranking=True, jsonld=ld_json({
             "@context": "https://schema.org",
             "@type": "CollectionPage", "@id": BASE + GUIDES_PATH + "#page",
             "url": BASE + GUIDES_PATH, "name": "비교/구매 가이드", "description": desc,
             "inLanguage": "ko-KR", "isPartOf": website_ref()}))
    LAST_MOD[GUIDES_PATH] = kst_now().date().isoformat()
    return made



# ── 📅 2026 연말 결산 (yearend/2026.html) ──────────────────────────
# 랭킹킹 가격 기록은 2026-12-05부터 쌓였다. 그래서 '올해 1년'이 아니라 12월 관측분만으로 정리하고,
# 페이지에도 그 기간을 그대로 적는다(추정·보간 없음). 12월 31일이 지나면 다시 만들지 않고 그대로 보관한다.
YEAREND_PATH = "yearend/2026.html"
YEAREND_FIRST = date(2026, 12, 1)
YEAREND_LAST = date(2026, 12, 31)
YEAREND_MIN_CHANGE = 0.03     # 주간 페이지와 같은 기준: 3% 미만·100원 미만·50% 넘는 변동은 뺀다
YEAREND_MAX_CHANGE = 0.50
YEAREND_DONE = {}


def yearend_changes(first=None, last=None):
    """기간(기본 12월)의 첫 관측가와 마지막 관측가를 몰마다 비교한다. 오늘 랭킹에 남아 있는 상품만 센다.
    월별 가격 기록(build_monthly)이 같은 계산을 그 달 기간으로 부른다."""
    first_day, last_day = (first or YEAREND_FIRST).isoformat(), (last or YEAREND_LAST).isoformat()
    rows, tracked, changed, latest = [], 0, 0, ""
    for key in MALLS:
        try:
            mall = data(key)
        except (OSError, ValueError):
            continue
        hist = price_history(key) or {}
        days = [str(x)[:10] for x in (hist.get("days") or []) if first_day <= str(x)[:10] <= last_day]
        if not days:
            continue
        mall_last = days[-1]
        latest = max(latest, mall_last)
        for pid, p in (mall.get("products") or {}).items():
            if p.get("type") == "vehicle" or num(p.get("price")) <= 0:
                continue
            obs = [(d, v) for d, v in price_obs(key, pid) if first_day <= d <= last_day]
            if len(obs) < 2 or obs[-1][0] != mall_last:
                continue
            tracked += 1
            old, now = obs[0][1], obs[-1][1]
            if len({v for _, v in obs}) > 1:
                changed += 1
            change = (now - old) / old if old else 0
            if not (YEAREND_MIN_CHANGE <= abs(change) <= YEAREND_MAX_CHANGE and abs(now - old) >= 100):
                continue
            rank, tab = 9999, None
            for tk, t in (mall.get("tabs") or {}).items():
                for it in t.get("items") or []:
                    if str(it.get("id")) == str(pid) and num(it.get("rank")) and num(it.get("rank")) < rank:
                        rank, tab = num(it.get("rank")), tk
            rows.append({"mall": key, "label": mall["label"], "id": pid, "name": p["name"],
                         "url": p.get("productUrl") or "", "old": old, "now": now, "change": change,
                         "since": obs[0][0], "rank": rank, "tab": tab})
    drops = sorted((r for r in rows if r["change"] < 0), key=lambda r: (r["change"], r["rank"]))
    rises = sorted((r for r in rows if r["change"] > 0), key=lambda r: (-r["change"], r["rank"]))
    return {"drops": drops, "rises": rises, "tracked": tracked, "changed": changed, "latest": latest}


def yearend_firsts():
    """오늘 몰별 1위(몰 페이지 첫 목록의 1등). 차량은 판매 대수라 가격 비교에서 뺀다."""
    out = []
    for key, cfg in MALLS.items():
        try:
            mall = data(key)
        except (OSError, ValueError):
            continue
        tabs = cfg["tabs"] or tuple(mall.get("tabs") or {})
        if not tabs or tabs[0] not in (mall.get("tabs") or {}):
            continue
        tab = mall["tabs"][tabs[0]]
        items = tab.get("items") or []
        if not items:
            continue
        p = (mall.get("products") or {}).get(str(items[0]["id"]))
        if not p or p.get("type") == "vehicle" or num(p.get("price")) <= 0:
            continue
        out.append({"m": key, "ml": mall["label"], "id": str(items[0]["id"]), "p": p, "it": items[0],
                    "tabKey": tabs[0], "tabLabel": tab.get("label") or tabs[0], "rank": 1})
    return out


def yearend_page():
    """2026 연말 결산 페이지. 12월 31일까지만 매일 다시 만들고, 그 뒤에는 저장된 파일을 그대로 둔다."""
    if kst_now().date() > YEAREND_LAST:
        if (ROOT / YEAREND_PATH).exists():
            LAST_MOD[YEAREND_PATH] = YEAREND_LAST.isoformat()
            YEAREND_DONE["path"] = YEAREND_PATH
        return YEAREND_DONE
    ch = yearend_changes()
    firsts = yearend_firsts()
    if not ch["latest"] or not firsts:
        return YEAREND_DONE
    latest = date.fromisoformat(ch["latest"])
    start = min([r["since"] for r in ch["drops"] + ch["rises"]] or [latest.isoformat()])
    start_d = date.fromisoformat(start)
    span = f"{start_d.month}월 {start_d.day}일~{latest.month}월 {latest.day}일"
    item_index = {(m["m"], m["id"]): m["path"] for m in ITEM_MADE}
    pages = {(m["m"], str(m["id"])): m["path"] for m in ITEM_MADE}
    def per_mall(rows, n, cap=2):
        """한 몰(특히 알리익스프레스 1~2천 원 상품)이 목록을 채우지 않게 몰마다 cap개까지만 담는다."""
        seen, out = {}, []
        for r in rows:
            if seen.get(r["mall"], 0) >= cap:
                continue
            seen[r["mall"]] = seen.get(r["mall"], 0) + 1
            out.append(r)
            if len(out) >= n:
                break
        return out

    top_drops = per_mall(ch["drops"], 10)
    top_rises = per_mall(ch["rises"], 5)
    cheap = min(firsts, key=lambda x: num(x["p"]["price"]))
    dear = max(firsts, key=lambda x: num(x["p"]["price"]))
    pct = round(ch["changed"] / ch["tracked"] * 100) if ch["tracked"] else 0
    title = f"2026 연말 결산 — 19개 쇼핑몰 1위·12월 가장 많이 내린 상품 ({latest.month}월 {latest.day}일 기준) | 랭킹킹"
    desc = (f"랭킹킹이 2026년 12월 매일 아침 기록한 19개 쇼핑몰 랭킹으로 연말 결산을 정리했습니다. "
            f"오늘 몰별 1위 {len(firsts)}개, {span} 가격이 가장 많이 내린 상품 {len(top_drops)}개와 오른 상품, "
            f"숫자로 본 12월을 한 장에 모았습니다.")
    facts = [
        ("기록한 상품", f"{ch['tracked']:,}개", f"{span} 동안 이틀 이상 관측했고 오늘도 랭킹에 있는 상품"),
        ("한 번이라도 값이 바뀐 상품", f"{ch['changed']:,}개 ({pct}%)", "같은 몰·같은 상품 번호 기준"),
        ("3% 넘게 내린 상품", f"{len(ch['drops']):,}개", "100원 미만·50% 넘는 변동은 뺐습니다"),
        ("3% 넘게 오른 상품", f"{len(ch['rises']):,}개", "기준은 내린 상품과 같습니다"),
        ("가장 싼 몰별 1위", f"{cheap['ml']} {money(cheap['p'])}", short(cheap["p"]["name"], 30)),
        ("가장 비싼 몰별 1위", f"{dear['ml']} {money(dear['p'])}", short(dear["p"]["name"], 30)),
    ]
    fact_rows = "".join(
        f'<tr><th scope="row">{escape(a)}</th><td><strong>{escape(b)}</strong></td><td>{escape(c)}</td></tr>'
        for a, b, c in facts)
    cards = "".join(season_row(x, item_index, badge=f'{x["ml"]} 1위') for x in firsts)
    drop_html = "".join(drop_card(i, r, pages) for i, r in enumerate(top_drops, 1))
    rise_html = "".join(weekly_row(r, n=i) for i, r in enumerate(top_rises, 1))
    basis = f"{span} 관측가 비교 · 같은 몰·같은 상품 번호의 12월 첫 관측가와 마지막 관측가"
    content = (
        f'<section class="ranking-hero"><h1>📅 2026 연말 결산 — 19개 쇼핑몰 1위와 12월 가격 변화</h1>'
        f'<p>{escape(desc)}</p>'
        f'<p>관측 기간 <time datetime="{start}">{start_d.month}월 {start_d.day}일</time>~'
        f'<time datetime="{latest.isoformat()}">{latest.month}월 {latest.day}일</time> · 랭킹킹의 가격 기록은 '
        '12월 5일부터 쌓였기 때문에 1년 전체가 아니라 12월 기록으로 정리했습니다. 12월 31일까지 매일 갱신하고, '
        '그 뒤에는 이 페이지를 그대로 보관합니다.</p>'
        '<nav class="ranking-jump" aria-label="연말 결산 바로가기"><a href="#numbers">숫자로 본 12월</a>'
        '<a href="#firsts">몰별 1위</a><a href="#drops">많이 내린 10개</a><a href="#rises">오른 상품</a></nav>'
        f'<p class="ranking-links">{link("weekly/", "주간 가격·순위 변동")} · {link("total.html", "통합 랭킹 TOP 100")} · '
        f'{link("daily-top1/", "날짜별 1등 기록")}</p></section>'
        f'<section class="ranking-section" id="numbers"><h2>숫자로 본 12월</h2>'
        f'<p class="ranking-basis">{escape(basis)}.</p>'
        f'<div class="table-wrap"><table><thead><tr><th scope="col">항목</th><th scope="col">값</th>'
        f'<th scope="col">기준</th></tr></thead><tbody>{fact_rows}</tbody></table></div></section>'
        f'<section class="ranking-section" id="firsts"><h2>몰별 1위 {len(firsts)}개 ({latest.month}월 {latest.day}일 아침)</h2>'
        f'<p class="ranking-basis">{latest.month}월 {latest.day}일 아침 각 몰 랭킹 첫 목록의 1등입니다. '
        '자동차는 판매 대수 기준이라 뺐습니다.</p>'
        f'<ul class="rk-cards" role="list">{cards}</ul></section>'
        + (f'<section class="ranking-section" id="drops"><h2>12월에 가장 많이 내린 {len(top_drops)}개</h2>'
           f'<p class="ranking-basis">{escape(basis)}. 내린 비율이 큰 순서이고, 한 몰이 목록을 채우지 않게 몰마다 2개까지 담았습니다. '
           f'조건에 맞는 전체 {len(ch["drops"]):,}개 중 일부입니다.</p>'
           f'<ol class="rk-drops" role="list">{drop_html}</ol></section>' if top_drops else "")
        + (f'<section class="ranking-section" id="rises"><h2>12월에 값이 오른 상품 TOP {len(top_rises)}</h2>'
           f'<p class="ranking-basis">{escape(basis)}. 오른 비율이 큰 순서이고, 몰마다 2개까지 담았습니다.</p>'
           f'<ol class="ranking-list" role="list">{rise_html}</ol></section>' if top_rises else "")
        + '<section><h2>읽는 법</h2><p>가격은 랭킹킹이 매일 아침 각 몰 랭킹에서 관측한 표시가입니다. 쿠폰, 회원 등급, '
          '옵션, 배송비에 따라 실제 결제액은 달라질 수 있으니 구매 전에 판매처에서 다시 확인하세요. '
          '순위는 각 몰이 공개한 랭킹을 그대로 옮겼고, 판매·리뷰·추천 등 순위 기준은 몰마다 다릅니다.</p>'
          f'<p>{link("about.html", "서비스·데이터 출처")} · {link("guide.html", "구매 가이드")}</p></section>'
    )
    canonical = BASE + YEAREND_PATH
    page(YEAREND_PATH, title, desc, content, ranking=True, jsonld=ld_json({
        "@context": "https://schema.org",
        "@graph": [
            {"@type": "CollectionPage", "@id": canonical + "#page", "url": canonical,
             "name": "2026 연말 결산", "description": desc, "inLanguage": "ko-KR",
             "datePublished": "2026-12-20", "dateModified": latest.isoformat(), "isPartOf": website_ref()},
            {"@type": "BreadcrumbList", "@id": canonical + "#breadcrumb", "itemListElement": [
                {"@type": "ListItem", "position": 1, "name": SITE, "item": BASE},
                {"@type": "ListItem", "position": 2, "name": "2026 연말 결산", "item": canonical}]},
            {"@type": "ItemList", "@id": canonical + "#firsts", "name": "12월 몰별 1위",
             "numberOfItems": len(firsts),
             "itemListElement": [{"@type": "ListItem", "position": i, "name": x["p"]["name"],
                                  "url": x["p"].get("productUrl") or canonical}
                                 for i, x in enumerate(firsts, 1)]},
        ],
    }))
    LAST_MOD[YEAREND_PATH] = latest.isoformat()
    YEAREND_DONE.update({"path": YEAREND_PATH, "drops": len(ch["drops"]), "rises": len(ch["rises"]),
                         "tracked": ch["tracked"], "firsts": len(firsts), "span": span})
    return YEAREND_DONE


# ── 📡 RSS (rss.xml) — 주간·시즌·최신 랭킹·비교 ──────────────────
def rfc822(day, hour=8):
    """'2026-12-16' → RSS pubDate(RFC 822, KST)."""
    try:
        y, m, d = (int(x) for x in str(day)[:10].split("-"))
        dt = datetime(y, m, d, hour, tzinfo=KST)
    except (TypeError, ValueError):
        dt = kst_now()
    days = ("Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun")
    months = ("Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec")
    return (f"{days[dt.weekday()]}, {dt.day:02d} {months[dt.month - 1]} {dt.year} "
            f"{dt.hour:02d}:{dt.minute:02d}:00 +0900")


# ── 🔎 주제별 랭킹 (topic/) ────────────────────────────────────────
# 검색어 하나에 바로 답하는 페이지: 겨울 패딩 순위 · 히트텍 종류 비교 · 토리든 vs 아누아.
# 몰별 공개 랭킹에 오늘 오른 상품만 상품명·브랜드로 골라 매일 다시 만든다(추정·보간 없음).
# 고른 상품이 기준보다 적은 날은 페이지를 noindex 하고 사이트맵·RSS·홈에서 뺀다(얇은 페이지로 색인받지 않게).
TOPIC_DIR = "topic"
TOPIC_PADDING = f"{TOPIC_DIR}/padding.html"
TOPIC_HEATTECH = f"{TOPIC_DIR}/heattech.html"
TOPIC_TORRIDEN_ANUA = f"{TOPIC_DIR}/torriden-vs-anua.html"
TOPIC_NAMES = {
    TOPIC_PADDING: "🧥 겨울 패딩 순위",
    TOPIC_HEATTECH: "🔥 히트텍 종류 비교",
    TOPIC_TORRIDEN_ANUA: "💧 토리든 vs 아누아 세럼 비교",
}
# 몰 랭킹 페이지에서 이어 줄 주제 페이지(몰 페이지는 주제 페이지보다 먼저 만들어져 고정 표로 둔다).
TOPIC_MALL_LINKS = {
    "musinsa": (TOPIC_PADDING,), "topten": (TOPIC_PADDING,), "nike": (TOPIC_PADDING,),
    "uniqlo": (TOPIC_HEATTECH, TOPIC_PADDING),
    "oliveyoung": (TOPIC_TORRIDEN_ANUA,), "hwahae": (TOPIC_TORRIDEN_ANUA,),
}
TOPIC_DONE = {}     # 경로 → {"name", "count", "indexed", "desc"}

PADDING_WORDS = ("패딩", "다운", "푸퍼", "PUFFTECH", "AIRTECH", "SUPER AIR", "슈퍼에어")
# 낱말만 걸리고 패딩 옷이 아닌 것(이불·안대·부츠·플리스·스웨트)은 뺀다.
PADDING_SKIP = ("이불", "마스크", "부츠", "신발", "슬리퍼", "플리스", "스웨트", "스웨터", "니트", "다운로드", "베개",
                "다운시프터", "다운펌", "업앤다운", "스니커즈", "러닝화", "운동화")
KIDS_MARKS = ("유아)", "여아)", "남아)", "KIDS", "키즈", "BABY", "GIRLS", "BOYS", "아동", "주니어")
PADDING_BANDS = (
    ("under-100k", "10만 원 이하", lambda v: 0 < v <= 100000),
    ("100k-300k", "10만~30만 원", lambda v: 100000 < v <= 300000),
    ("over-300k", "30만 원 넘는", lambda v: v > 300000),
)
PADDING_MIN = 8          # 어른 패딩이 이보다 적으면 noindex

HEATTECH_SOURCE = "https://www.uniqlo.com/feature/heattech/kr/men/"
HEATTECH_ACC = ("스카프", "글러브", "장갑", "비니", "삭스", "양말", "넥워머", "워머")
HEATTECH_LINES = (
    ("basic", "기본 히트텍", "상품명에 엑스트라웜·울트라웜·코튼이 없는 히트텍입니다. 얇아서 셔츠·니트 안에 받쳐 입는 상품이 대부분입니다."),
    ("extra", "엑스트라웜", "기본보다 두툼한 라인입니다. 유니클로는 히트텍 코튼을 '다시 태어난 엑스트라 웜'이라고 소개해서 함께 묶었습니다."),
    ("ultra", "울트라웜", "유니클로가 '히트텍 라인업 중 가장 따뜻하다'고 안내하는 라인입니다."),
    ("acc", "히트텍 소품", "장갑·목도리·비니·양말처럼 히트텍 소재를 쓴 소품입니다."),
)

TA_BRANDS = (
    ("torriden", "토리든", ("토리든", "TORRIDEN", "Torriden")),
    ("anua", "아누아", ("아누아", "ANUA", "Anua")),
)


def topic_scan(test, *, malls=None):
    """몰별 랭킹에서 test(상품)가 참인 상품을 모은다. 같은 상품은 가장 높은 순위 하나만 남긴다.

    x["tabs"] 에는 그 상품이 오른 탭 이름을 모두 담는다(아이 탭 여부를 보려고).
    x["ratio"] 는 순위 ÷ 그 탭 목록 길이 — 몰마다 목록 길이가 달라 순위 숫자만으로는 견줄 수 없다.
    """
    out = []
    for key in (malls or MALLS):
        try:
            mall = data(key)
        except (OSError, ValueError):
            continue
        best = {}
        for tab_key, tab in (mall.get("tabs") or {}).items():
            items = tab.get("items") or []
            for it in items:
                pid = str(it.get("id"))
                prod = (mall.get("products") or {}).get(pid)
                if not prod or prod.get("type") == "vehicle" or num(prod.get("price")) <= 0 or not test(prod):
                    continue
                rank = num(it.get("rank")) or 99
                cur = best.get(pid)
                if cur:
                    cur["tabs"].add(tab_key)
                    if cur["rank"] <= rank:
                        continue
                best[pid] = {
                    "m": key, "ml": mall["label"], "id": pid, "p": prod, "it": it,
                    "tabKey": tab_key, "tabLabel": tab.get("label") or tab_key, "rank": rank,
                    "ratio": rank / max(len(items), 1),
                    "tabs": (cur["tabs"] if cur else set()) | {tab_key},
                }
        out.extend(best.values())
    return out


def topic_dedupe(picks):
    """색상만 다른 같은 상품(이름·가격이 같은 것)은 순위가 가장 높은 하나만 남긴다."""
    seen, out = set(), []
    for x in sorted(picks, key=lambda x: (x["ratio"], x["rank"])):
        sig = (x["m"], re.sub(r"\s+", "", str(x["p"].get("name") or "")), num(x["p"].get("price")))
        if sig in seen:
            continue
        seen.add(sig)
        out.append(x)
    return out


def topic_when():
    try:
        updated = data("index")["updatedAt"]
    except (OSError, ValueError, KeyError):
        return "", ""
    return date_label(updated), title_date(updated)


def topic_cards(picks, item_index):
    return "".join(newyear_row(x, item_index) for x in picks)


def topic_price_range(picks):
    prices = sorted(num(x["p"].get("price")) for x in picks if num(x["p"].get("price")) > 0)
    if not prices:
        return "—"
    return won(prices[0]) if prices[0] == prices[-1] else f"{won(prices[0])}~{won(prices[-1])}"


def topic_finish(path, title, desc, content, picks, *, indexed, crumb, count):
    """주제 페이지 공통 마무리: page() · JSON-LD · lastmod · TOPIC_DONE."""
    canonical = BASE + path
    page(path, title, desc, content, ranking=True, noindex=not indexed, jsonld=ld_json({
        "@context": "https://schema.org",
        "@graph": [
            {"@type": "CollectionPage", "@id": canonical + "#page", "url": canonical,
             "name": crumb, "description": desc, "inLanguage": "ko-KR", "isPartOf": website_ref()},
            {"@type": "BreadcrumbList", "@id": canonical + "#breadcrumb", "itemListElement": [
                {"@type": "ListItem", "position": 1, "name": SITE, "item": BASE},
                {"@type": "ListItem", "position": 2, "name": crumb, "item": canonical}]},
            {"@type": "ItemList", "@id": canonical + "#items", "name": crumb,
             "numberOfItems": len(picks),
             "itemListElement": [
                 {"@type": "ListItem", "position": i, "item": product_node(x["p"], canonical)}
                 for i, x in enumerate(picks[:30], 1)]},
        ],
    }))
    LAST_MOD[path] = kst_now().date().isoformat()
    TOPIC_DONE[path] = {"name": TOPIC_NAMES[path], "count": count, "indexed": indexed, "desc": desc}


def topic_not_ready():
    return ('<p class="stale-badge" role="status">오늘 랭킹에서는 비교할 만큼 상품이 모이지 않아 '
            '이 페이지를 검색에 노출하지 않고 있습니다. 자료가 다시 쌓이면 자동으로 열립니다.</p>')


# 🧥 겨울 패딩 순위
def padding_test(prod):
    name = str(prod.get("name") or "")
    return any(w in name for w in PADDING_WORDS) and not any(w in name for w in PADDING_SKIP)


def padding_is_kids(x):
    name = str(x["p"].get("name") or "")
    return any(m in name for m in KIDS_MARKS) or bool(x["tabs"] & {"kids", "baby"})


def padding_page(item_index):
    when, tdate = topic_when()
    picks = topic_dedupe(topic_scan(padding_test))
    adults = [x for x in picks if not padding_is_kids(x)]
    kids = [x for x in picks if padding_is_kids(x)]
    indexed = len(adults) >= PADDING_MIN
    by_mall = {}
    for x in adults:
        by_mall.setdefault(x["m"], []).append(x)
    mall_order = sorted(by_mall, key=lambda k: (-len(by_mall[k]), k))
    names = "·".join(by_mall[k][0]["ml"] for k in mall_order[:3]) or "쇼핑몰"
    title = f"겨울 패딩 순위 — {names} 인기 패딩 {len(adults)}개 가격 비교 ({tdate}) | 랭킹킹"
    desc = (f"오늘 {names} 등 쇼핑몰 공개 랭킹에 오른 패딩·다운 재킷 {len(adults)}개를 10만 원 이하·10만~30만 원·"
            "30만 원 넘는 가격대로 나누고 몰별 순위와 가격을 정리했습니다. 매일 아침 랭킹이 바뀌면 같이 바뀝니다.")
    rows = []
    for k in mall_order:
        group = sorted(by_mall[k], key=lambda x: x["rank"])
        top = group[0]
        rows.append(f'<tr><th scope="row">{escape(top["ml"])}</th><td>{len(group)}개</td>'
                    f'<td>{escape(topic_price_range(group))}</td>'
                    f'<td>{top["rank"]}위 {escape(short(top["p"]["name"], 28))}</td></tr>')
    table = ('<section class="ranking-section" id="by-mall"><h2>몰별로 보면</h2>'
             '<div class="cmp-table"><table><thead><tr><th scope="col">몰</th><th scope="col">랭킹에 오른 패딩</th>'
             '<th scope="col">가격대</th><th scope="col">가장 높은 순위</th></tr></thead>'
             f'<tbody>{"".join(rows)}</tbody></table></div>'
             '<p class="ranking-basis">순위는 몰마다 기준(실시간·일간·주간 판매, 리뷰 수 등)이 달라 몰끼리 숫자를 그대로 견주면 안 됩니다. '
             '색상만 다른 같은 상품은 하나로 셌습니다.</p></section>') if rows else ""
    sections, jump = [], []
    for sid, label, test in PADDING_BANDS:
        group = sorted((x for x in adults if test(num(x["p"].get("price")))), key=lambda x: (x["ratio"], x["rank"]))[:12]
        if not group:
            continue
        jump.append(f'<a href="#{sid}">{escape(label)}</a>')
        sections.append(
            f'<section class="ranking-section" id="{sid}"><h2>{escape(label)} 패딩 {len(group)}개</h2>'
            '<p class="ranking-basis">그 몰 랭킹에서 앞선 순서(순위 ÷ 목록 길이)로 놓았습니다. 앞의 숫자는 그 몰 랭킹 순위입니다.</p>'
            f'<ul class="rk-cards" role="list">{topic_cards(group, item_index)}</ul></section>')
    if len(kids) >= 3:
        group = sorted(kids, key=lambda x: (x["ratio"], x["rank"]))[:12]
        jump.append('<a href="#kids">아이·유아 패딩</a>')
        sections.append(
            f'<section class="ranking-section" id="kids"><h2>아이·유아 패딩 {len(group)}개</h2>'
            '<p class="ranking-basis">상품명이나 몰의 아동·유아 탭으로 아이 옷임을 알 수 있는 상품만 따로 모았습니다.</p>'
            f'<ul class="rk-cards" role="list">{topic_cards(group, item_index)}</ul></section>')
    content = (
        f'<section class="ranking-hero"><h1>🧥 겨울 패딩 순위 — 오늘 많이 사는 패딩 {len(adults)}개</h1>'
        f'<p>{escape(desc)}</p>'
        f'<p>관측 {escape(when)} 기준 · 상품명에 패딩·다운·푸퍼 같은 낱말이 있는 옷만 골랐고, 이불·안대·부츠·플리스는 뺐습니다. '
        '가격 판정은 랭킹킹이 2026-12-05부터 기록한 가격과 비교한 결과라 "기록 중 최저"까지만 말합니다.</p>'
        + ("" if indexed else topic_not_ready())
        + f'<nav class="ranking-jump" aria-label="패딩 가격대 바로가기"><a href="#by-mall">몰별로 보면</a>{"".join(jump)}</nav>'
        f'<p class="ranking-links">{link("malls/musinsa.html", "무신사 인기순위")} · {link("malls/topten.html", "탑텐 인기순위")} · '
        f'{link("malls/uniqlo.html", "유니클로 인기순위")} · {link(TOPIC_HEATTECH, "히트텍 종류 비교")} · '
        f'{link("total.html", "통합 랭킹 TOP 100")}</p></section>'
        + table + "\n    ".join(sections)
        + '<section><h2>패딩 고를 때 확인할 것</h2>'
        '<p>충전재가 오리털·거위털(다운)인지 합성 충전재인지, 다운이라면 솜털과 깃털 비율과 필파워를 상세 페이지에서 확인하세요. '
        '같은 이름이라도 기장(숏·미드·롱)과 후드 유무에 따라 값이 크게 달라집니다. RDS 표기는 털을 얻는 과정의 동물 복지 인증입니다.</p>'
        f'<p>{link("guide.html", "랭킹킹 구매 가이드")} · {link("weekly/", "이번 주 가격 내린 상품")}</p></section>'
    )
    topic_finish(TOPIC_PADDING, title, desc, content, sorted(adults, key=lambda x: (x["ratio"], x["rank"])),
                 indexed=indexed, crumb="겨울 패딩 순위", count=len(adults))


# 🔥 히트텍 종류 비교
def heattech_line(prod):
    name = str(prod.get("name") or "")
    if any(w in name for w in HEATTECH_ACC):
        return "acc"
    if "울트라웜" in name:
        return "ultra"
    if "엑스트라웜" in name or "코튼" in name:
        return "extra"
    return "basic"


def heattech_is_kids(x):
    name = str(x["p"].get("name") or "")
    return name.startswith(("KIDS", "GIRLS", "BOYS", "BT", "BABY")) or bool(x["tabs"] & {"kids", "baby"})


def heattech_page(item_index):
    when, tdate = topic_when()
    picks = topic_scan(lambda p: "히트텍" in str(p.get("name") or ""), malls=("uniqlo",))
    lines = {lid: [] for lid, _, _ in HEATTECH_LINES}
    for x in picks:
        lines[heattech_line(x["p"])].append(x)
    adult_lines = {lid: [x for x in group if not heattech_is_kids(x)] for lid, group in lines.items()}
    # 기본·엑스트라웜·울트라웜 중 두 라인 이상에 어른 상품이 2개씩은 있어야 '비교'가 된다.
    indexed = sum(1 for lid in ("basic", "extra", "ultra") if len(adult_lines[lid]) >= 2) >= 2
    title = f"히트텍 종류 비교 — 기본·엑스트라웜·울트라웜 가격과 순위 ({tdate}) | 랭킹킹"
    desc = (f"유니클로 공식 랭킹에 오늘 오른 히트텍 {len(picks)}개를 기본·엑스트라웜·울트라웜·소품으로 나눠 "
            "라인별 가격대와 가장 높은 순위, 후기 수를 나란히 비교했습니다. 매일 아침 갱신됩니다.")
    rows = []
    for lid, label, _ in HEATTECH_LINES:
        group = lines[lid]
        if not group:
            continue
        adults = adult_lines[lid]
        kids = [x for x in group if heattech_is_kids(x)]
        top = min(group, key=lambda x: (x["ratio"], x["rank"]))
        most = max(group, key=lambda x: num(x["p"].get("reviews")))
        rows.append(
            f'<tr><th scope="row"><a href="#{lid}">{escape(label)}</a></th><td>{len(group)}개</td>'
            f'<td>{escape(topic_price_range(adults)) if adults else "—"}</td>'
            f'<td>{escape(topic_price_range(kids)) if kids else "—"}</td>'
            f'<td>{escape(top["tabLabel"])} {top["rank"]}위 {escape(short(top["p"]["name"], 24))}</td>'
            f'<td>{escape(short(most["p"]["name"], 24))} ({num(most["p"].get("reviews")):,}개)</td></tr>')
    table = ('<section class="ranking-section" id="compare"><h2>라인별 한눈에 비교</h2>'
             '<div class="cmp-table"><table><thead><tr><th scope="col">라인</th><th scope="col">랭킹에 오른 상품</th>'
             '<th scope="col">어른 가격</th><th scope="col">아이·유아 가격</th><th scope="col">가장 높은 순위</th>'
             '<th scope="col">후기가 가장 많은 상품</th></tr></thead>'
             f'<tbody>{"".join(rows)}</tbody></table></div>'
             '<p class="ranking-basis">가격은 오늘 유니클로 온라인 스토어에 보인 표시가이고, 순위는 여성·남성·키즈·베이비 탭 순위입니다. '
             '여러 탭에 오른 상품은 가장 높은 순위 하나로 셌습니다.</p></section>') if rows else ""
    sections, jump = [], []
    for lid, label, note in HEATTECH_LINES:
        group = sorted(lines[lid], key=lambda x: (heattech_is_kids(x), x["ratio"], x["rank"]))
        if not group:
            continue
        jump.append(f'<a href="#{lid}">{escape(label)}</a>')
        sections.append(
            f'<section class="ranking-section" id="{lid}"><h2>{escape(label)} {len(group)}개</h2>'
            f'<p class="ranking-basis">{escape(note)} 어른 옷을 먼저, 아이·유아 옷을 뒤에 놓았습니다.</p>'
            f'<ul class="rk-cards" role="list">{topic_cards(group, item_index)}</ul></section>')
    content = (
        f'<section class="ranking-hero"><h1>🔥 히트텍 종류 비교 — 기본·엑스트라웜·울트라웜</h1>'
        f'<p>{escape(desc)}</p>'
        f'<p>관측 {escape(when)} 기준 · 상품명에 "히트텍"이 들어간 유니클로 상품만 골랐고, 상품명에 적힌 라인 이름(엑스트라웜·울트라웜·코튼)으로 나눴습니다. '
        f'라인 설명은 {source(HEATTECH_SOURCE, "유니클로 공식 히트텍 소개")}에 적힌 문장만 옮겼습니다.</p>'
        + ("" if indexed else topic_not_ready())
        + f'<nav class="ranking-jump" aria-label="히트텍 라인 바로가기"><a href="#compare">한눈에 비교</a>{"".join(jump)}</nav>'
        f'<p class="ranking-links">{link("malls/uniqlo.html", "유니클로 인기순위 TOP 30")} · {link(TOPIC_PADDING, "겨울 패딩 순위")} · '
        f'{link(ITEM_DIR + "/", "상품별 가격 기록")}</p></section>'
        + table + "\n    ".join(sections)
        + '<section><h2>히트텍 고를 때 확인할 것</h2>'
        '<p>실내에서 오래 지내거나 니트 안에 받쳐 입는다면 얇은 기본 라인이, 바깥 활동이 길다면 두꺼운 라인이 덜 답답합니다. '
        '같은 라인이라도 소재 혼용(캐시미어·코튼)과 목 모양에 따라 값이 다르니 상세 페이지에서 혼용률과 사이즈표를 확인하세요.</p>'
        f'<p>{link("guide.html", "랭킹킹 구매 가이드")} · {link("weekly/", "이번 주 가격 내린 상품")}</p></section>'
    )
    topic_finish(TOPIC_HEATTECH, title, desc, content, sorted(picks, key=lambda x: (x["ratio"], x["rank"])),
                 indexed=indexed, crumb="히트텍 종류 비교", count=len(picks))


# 💧 토리든 vs 아누아
def josa_ga(word):
    """받침이 있으면 '이', 없으면 '가'(한글 끝 글자 기준)."""
    ch = str(word or "")[-1:]
    if "가" <= ch <= "힣":
        return "이" if (ord(ch) - 0xAC00) % 28 else "가"
    return "가"


def ta_brand(prod):
    text = f'{prod.get("brand") or ""} {prod.get("name") or ""}'
    for bid, _, words in TA_BRANDS:
        if any(w in text for w in words):
            return bid
    return ""


def torriden_anua_page(item_index):
    when, tdate = topic_when()
    picks = topic_scan(lambda p: bool(ta_brand(p)))
    by_brand = {bid: sorted((x for x in picks if ta_brand(x["p"]) == bid), key=lambda x: (x["ratio"], x["rank"]))
                for bid, _, _ in TA_BRANDS}
    labels = {bid: label for bid, label, _ in TA_BRANDS}
    # 두 브랜드 모두 오늘 랭킹에 세럼이 하나 이상 있어야 '세럼 비교'가 된다.
    indexed = len(picks) >= 4 and all(any("세럼" in str(x["p"].get("name") or "") for x in by_brand[bid])
                                      for bid, _, _ in TA_BRANDS)
    # 국내 검색어에 답하는 페이지라 올리브영·화해를 먼저, 해외 몰(아마존 등)은 뒤에 놓는다.
    home_first = ("oliveyoung", "hwahae")
    malls = [k for k in home_first if any(x["m"] == k for x in picks)]
    for x in sorted(picks, key=lambda x: x["rank"]):
        if x["m"] not in malls:
            malls.append(x["m"])
    mall_names = "·".join(data(k)["label"] for k in malls[:3]) or "쇼핑몰"
    title = f"토리든 vs 아누아 세럼 비교 — {mall_names} 순위와 가격 ({tdate}) | 랭킹킹"
    desc = (f"토리든과 아누아, 두 브랜드 세럼·기초 제품이 오늘 {mall_names} 공개 랭킹에서 몇 위인지, "
            "어떤 기획 세트가 얼마에 팔리는지 나란히 비교했습니다. 매일 아침 순위가 바뀌면 같이 바뀝니다.")

    def cell(bid, key, fn):
        group = [x for x in by_brand[bid] if x["m"] == key]
        return fn(group) if group else "랭킹에 없음"

    def best(group):
        x = min(group, key=lambda x: x["rank"])
        return f'{x["rank"]}위 · {short(x["p"]["name"], 26)} · {won(num(x["p"].get("price")))}'

    heads = "".join(f'<th scope="col">{escape(labels[bid])}</th>' for bid, _, _ in TA_BRANDS)
    body = [f'<tr><th scope="row">오늘 랭킹에 오른 상품</th>'
            + "".join(f'<td>{len(by_brand[bid])}개</td>' for bid, _, _ in TA_BRANDS) + '</tr>']
    lines = []
    for key in malls:
        ml = data(key)["label"]
        body.append(f'<tr><th scope="row">{escape(ml)} 가장 높은 순위</th>'
                    + "".join(f'<td>{escape(cell(bid, key, best))}</td>' for bid, _, _ in TA_BRANDS) + '</tr>')
        ranks = {bid: min((x["rank"] for x in by_brand[bid] if x["m"] == key), default=None) for bid, _, _ in TA_BRANDS}
        if all(r is not None for r in ranks.values()):
            a, b = sorted(ranks, key=lambda k: ranks[k])
            if ranks[a] != ranks[b]:
                lines.append(f'{ml} 랭킹에서는 {labels[a]}({ranks[a]}위){josa_ga(labels[a])} {labels[b]}({ranks[b]}위)보다 앞섭니다.')
    reviewed = {bid: max((x for x in by_brand[bid] if num(x["p"].get("reviews")) > 0),
                         key=lambda x: num(x["p"].get("reviews")), default=None) for bid, _, _ in TA_BRANDS}
    if any(reviewed.values()):
        def rv(x):
            if not x:
                return "후기 수 없음"
            rating = f' · 평점 {x["p"]["rating"]}' if num(x["p"].get("rating")) else ""
            return f'{x["ml"]} {short(x["p"]["name"], 22)} · 후기 {num(x["p"].get("reviews")):,}개{rating}'
        body.append('<tr><th scope="row">후기가 가장 많은 상품</th>'
                    + "".join(f'<td>{escape(rv(reviewed[bid]))}</td>' for bid, _, _ in TA_BRANDS) + '</tr>')
    summary = ("<p>" + escape(" ".join(lines)) + "</p>") if lines else ""
    table = (f'<section class="ranking-section" id="compare"><h2>한눈에 비교</h2>{summary}'
             f'<div class="cmp-table vs-table"><table><thead><tr><th scope="col">항목</th>{heads}</tr></thead>'
             f'<tbody>{"".join(body)}</tbody></table></div>'
             '<p class="ranking-basis">몰마다 랭킹 기준(올리브영 판매 랭킹, 화해 랭킹 등)이 달라 몰끼리 순위를 서로 견주면 안 됩니다. '
             '기획 세트는 구성(리필·증정품)이 달라 표시가만으로 어느 쪽이 싸다고 말할 수 없습니다.'
             + (' 아마존 가격은 참고 환율로 바꾼 원화 환산가이고 관세·배송비는 빠져 있습니다.'
                if any(k in ("amazonus", "amazonjp") for k in malls) else '')
             + '</p></section>')
    sections, jump = [], ['<a href="#compare">한눈에 비교</a>']
    for bid, label, _ in TA_BRANDS:
        group = by_brand[bid]
        if not group:
            continue
        jump.append(f'<a href="#{bid}">{escape(label)}</a>')
        sections.append(
            f'<section class="ranking-section" id="{bid}"><h2>{escape(label)} 오늘 랭킹 상품 {len(group)}개</h2>'
            '<p class="ranking-basis">앞의 숫자는 그 몰 랭킹 순위입니다. 가격 판정은 랭킹킹이 12월 5일부터 기록한 가격과 비교한 결과예요.</p>'
            f'<ul class="rk-cards" role="list">{topic_cards(group, item_index)}</ul></section>')
    content = (
        f'<section class="ranking-hero"><h1>💧 토리든 vs 아누아 — 오늘 순위와 가격</h1>'
        f'<p>{escape(desc)}</p>'
        f'<p>관측 {escape(when)} 기준 · 브랜드 이름이 토리든·아누아인 상품만 골랐습니다. '
        '랭킹은 많이 팔리거나 많이 본 순서라 피부에 맞는지와는 다릅니다.</p>'
        + ("" if indexed else topic_not_ready())
        + f'<nav class="ranking-jump" aria-label="브랜드 바로가기">{"".join(jump)}</nav>'
        f'<p class="ranking-links">{link("malls/oliveyoung.html", "올리브영 인기순위")} · {link("malls/hwahae.html", "화해 인기순위")} · '
        f'{link(VS_DIR + "/", "인기상품 A vs B")}</p></section>'
        + table + "\n    ".join(sections)
        + '<section><h2>세럼 고를 때 확인할 것</h2>'
        '<p>기획 세트는 본품 용량과 리필·증정품 구성을 나눠 보고, 1mL당 값으로 견주면 덜 헷갈립니다. '
        '처음 쓰는 제품은 귀 뒤나 팔 안쪽에 먼저 발라 보는 편이 안전합니다.</p>'
        f'<p>{link("guide.html", "랭킹킹 구매 가이드")} · {link("weekly/", "이번 주 가격 내린 상품")}</p></section>'
    )
    all_picks = sorted(picks, key=lambda x: (x["ratio"], x["rank"]))
    topic_finish(TOPIC_TORRIDEN_ANUA, title, desc, content, all_picks,
                 indexed=indexed, crumb="토리든 vs 아누아 비교", count=len(picks))


def topic_pages():
    """주제별 랭킹 3개를 만든다. 기준을 못 채운 페이지는 noindex 로 남긴다."""
    item_index = {(m["m"], m["id"]): m["path"] for m in ITEM_MADE}
    TOPIC_DONE.clear()
    padding_page(item_index)
    heattech_page(item_index)
    torriden_anua_page(item_index)
    return dict(TOPIC_DONE)


def topic_links_html(key):
    """몰 랭킹 페이지에 붙일 주제 페이지 링크(고정 표)."""
    paths = TOPIC_MALL_LINKS.get(key) or ()
    return "".join(f' {link(p, TOPIC_NAMES[p])}' for p in paths)


def rss_feed():
    """주간 아카이브·시즌·최신 랭킹·최저가 비교를 담은 RSS 2.0 피드."""
    now = kst_now()
    items = []

    def add(path, title, desc):
        items.append({"path": path, "title": title, "desc": desc,
                      "date": LAST_MOD.get(path) or now.date().isoformat()})

    for key, s in SEASON_DONE.items():
        if s["active"]:
            add(s["path"], f'{s["cfg"]["emoji"]} {s["cfg"]["name"]} ({s["count"]}개)',
                s["cfg"]["desc"][:200])
    for tpath, t in TOPIC_DONE.items():
        if t["indexed"]:
            add(tpath, f'{t["name"]} ({t["count"]}개)', t["desc"][:200])
    weeks = sorted((p.stem for p in (ROOT / "weekly").glob("*-W*.html")), reverse=True)
    for week in weeks[:2]:
        try:
            y, n = week.split("-W")
            d = date.fromisocalendar(int(y), int(n), 1)
            a, b = build_weekly.week_range(d)
            add(f"weekly/{week}.html", f"주간 가격·순위 변동 ({a.month}월 {a.day}일~{b.month}월 {b.day}일)",
                f"이번 주 가격이 내린 상품과 새로 순위에 오른 상품 정리 · {week}")
        except (ValueError, TypeError):
            continue
    for d in _history_dates(now.date().isoformat())[:30]:
        add(f"{HISTORY_DIR}/{d}/", f"{_history_pretty(d)} 쇼핑몰 랭킹 기록",
            f"{d} 몰별 1등 상품·가격과 어제 대비 변화, 그날 통합 TOP 100")
        LAST_MOD.setdefault(f"{HISTORY_DIR}/{d}/", d)
    for m in sorted((p for p in OUTPUT if p.startswith(build_growth.REPORT_DIR + "/monthly/")), reverse=True)[:2]:
        add(m, f"{m[-12:-8]}년 {int(m[-7:-5])}월 쇼핑몰 결산", "이번 달 가격 많이 내린·오른 상품 TOP 10과 몰별 1위")
    for week in archived_weeks()[:1]:
        add(f"{ARCHIVE_DIR}/{week}.html", f"주간 인기상품 스냅샷 ({week_label(week)})",
            "19개 쇼핑몰 + 자동차 2개 브랜드 몰별 TOP 5 주간 스냅샷")
    if COMPARE_MADE:
        add(f"{COMPARE_DIR}/", f"몰별 최저가 비교 ({len(COMPARE_MADE)}개 상품)",
            "이름이 같은 상품을 몰별로 나란히 놓고 가장 싼 곳과 차액을 정리했습니다.")
        for m in COMPARE_MADE[:8]:
            add(m["path"], f"최저가 비교 · {m['name']}",
                f"{m['low_label']} {won(m['low'])} · {m['n']}개 몰 비교")
    if ITEM_MADE:
        add(f"{ITEM_DIR}/", f"상품별 가격·순위 기록 ({len(ITEM_MADE)}개)",
            "랭킹에 가장 자주 오른 상품의 날짜별 가격과 순위 기록")
        for m in ITEM_MADE[:10]:
            add(m["path"], f"가격 기록 · {m['name']}",
                f"{m['ml']} {m['n']}일 관측 · 현재 {won(m['now'])} (최저 {won(m['low'])})")
    add("total.html", "19개 쇼핑몰 통합 랭킹 TOP 100", "몰별 랭킹을 백분위로 환산해 합친 통합 점수 TOP 100")
    add("", "오늘의 인기 랭킹 — 다이소·올리브영·무신사 등", "달라지는 오늘의 쇼핑몰 인기순위")

    seen, unique = set(), []
    for it in items:
        if it["path"] in seen:
            continue
        seen.add(it["path"])
        unique.append(it)
    unique.sort(key=lambda it: it["date"], reverse=True)
    entries = "".join(
        "  <item>\n"
        f"    <title>{escape(it['title'])}</title>\n"
        f"    <link>{escape(site_url(it['path']))}</link>\n"
        f"    <guid isPermaLink=\"true\">{escape(site_url(it['path']))}</guid>\n"
        f"    <pubDate>{rfc822(it['date'])}</pubDate>\n"
        f"    <description>{escape(it['desc'])}</description>\n"
        "  </item>\n" for it in unique)
    OUTPUT[RSS_PATH] = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">\n<channel>\n'
        "  <title>랭킹킹 — 19개 쇼핑몰 + 자동차 2개 브랜드 인기순위</title>\n"
        f"  <link>{BASE}</link>\n"
        f'  <atom:link href="{BASE}{RSS_PATH}" rel="self" type="application/rss+xml"/>\n'
        "  <description>다이소·올리브영·무신사 등 19개 쇼핑몰과 자동차 2개 브랜드의 공개 랭킹, 가격 기록, "
        "주간 변동, 시즌 기획, 몰별 최저가 비교를 매일 아침 갱신합니다.</description>\n"
        "  <language>ko-KR</language>\n"
        f"  <lastBuildDate>{rfc822(now.date().isoformat())}</lastBuildDate>\n"
        + entries + "</channel>\n</rss>\n")
    return len(unique)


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


def home_thumb(image, alt, eager, high=False):
    url = image_url(image)
    if not url:
        return '<div class="thumb noimg"></div>'
    return (f'<div class="thumb"><img src="{escape(url)}" alt="{escape(short(str(alt or "상품"), 80))}" '
            f'width="320" height="320" loading="{"eager" if eager else "lazy"}" decoding="async" '
            + ('fetchpriority="high" ' if high else "") +
            "referrerpolicy=\"no-referrer\" onerror=\"this.onerror=null;this.parentNode.classList.add('noimg');this.remove()\"></div>")


def intro_top_card(key, m, p):
    """홈 '오늘 몰별 1위' 카드 한 장 — 사진, 몰 이름, 상품명(2줄), 가격과 치킨 환산."""
    label = escape(m["label"])
    return (f'<li class="it-card"><a href="./malls/{key}.html" title="{label} 1위 {escape(short(str(p["name"]), 80))}">'
            f'{thumb_html(p.get("image"), p["name"], emoji=mall_badge(key))}'
            f'<span class="it-body"><b class="it-mall">{label} <small>1위</small></b>'
            f'<span class="it-name">{escape(p["name"])}</span>'
            f'<span class="it-price"><em>{escape(value_label(p))}</em>{chicken_pill(p)}</span></span></a></li>')


def home_hero(mall):
    """홈 맨 위 '오늘 다이소 1등' 큰 히어로 카드 — 오늘 값만 쓴다. 자료가 없으면 빈 칸을 만들지 않는다."""
    try:
        tab = mall["tabs"]["rising"]
        first = (tab.get("items") or [None])[0]
    except (KeyError, TypeError):
        first = None
    if not first:
        return ""
    p = (mall.get("products") or {}).get(first["id"])
    if not p:
        return ""
    pid = str(first["id"])
    rank = int(first.get("rank") or 1)
    judge = verdict_html(verdict(price_obs("daiso", pid), num(p.get("price"))), short=True)
    href = app_url("daiso", "rising", pid)
    name = escape(p.get("name") or "")
    return (
        '<section class="home-hero" id="homeHero" aria-labelledby="homeHeroTitle">\n'
        '  <p class="hh-kicker">🔥 오늘 다이소 1등</p>\n'
        f'  <div class="hh-card"><a class="hh-link" href="{href}">'
        f'{home_thumb(p.get("image"), p.get("name"), True, high=True)}'
        f'<span class="hh-rank">{rank}위</span>'
        f'<span class="hh-body">'
        f'<h2 id="homeHeroTitle">{name}</h2>'
        f'<strong class="hh-price">{money(p)}</strong>'
        f'<span class="hh-meta"><span>{escape(mall["label"])} 급상승 랭킹</span> · {fresh_html(mall["meta"].get("updatedAt"))}</span>'
        + (f'<span class="hh-judge">{judge}</span>' if judge else "")
        + '</span><span class="hh-go" aria-hidden="true">자세히 →</span></a></div>\n'
        f'  <p class="hh-more">{link("malls/daiso.html", "다이소 인기순위 전체 보기")} · {link("history/", "날짜별 몰별 1등 기록")} · {link("total.html", "19개 쇼핑몰 통합 TOP 100")}</p>\n'
        '</section>')


HISTORY_DIR = "history"     # 날짜별 몰별 1등 기록(history/YYYY-MM-DD/index.html)


def _history_dates(today):
    """history/ 아래에 실제로 만들어진 날짜 폴더 + 오늘 날짜(최신순)."""
    dates = set()
    folder = ROOT / HISTORY_DIR
    if folder.is_dir():
        for p in folder.iterdir():
            if p.is_dir() and re.fullmatch(r"\d{4}-\d{2}-\d{2}", p.name) and (p / "index.html").exists():
                dates.add(p.name)
    if today:
        dates.add(today)
    return sorted(dates, reverse=True)


def _history_pretty(d):
    try:
        dt = date.fromisoformat(d)
        return f"{dt.month}월 {dt.day}일"
    except ValueError:
        return d


def history_pages(index):
    """날짜별 몰별 1등 기록 — 빌드한 날(당일) 페이지를 자동으로 만들고 이전 날짜 링크를 단다.

    오늘 1등·가격은 지금 원자료, 어제 대비(순위)는 data/rank-history 의 직전 기록일,
    가격 변화는 price-history 의 직전 관측일과 비교한다(지어낸 값 없음).
    """
    today = kst_now().date().isoformat()
    pretty = _history_pretty(today)
    dates = _history_dates(today)
    pages = {(m["m"], str(m["id"])): m["path"] for m in ITEM_MADE}
    rows, prev_day = [], ""
    updated_label = str(index.get("updatedLabel") or "")
    for key, cfg in MALLS.items():
        try:
            m = data(key)
        except (OSError, ValueError):
            continue
        tabs = cfg["tabs"] or tuple(m["tabs"])
        first = (m["tabs"].get(tabs[0]) or {}).get("items") or []
        if not first:
            continue
        item = first[0]
        pid = str(item["id"])
        p = (m.get("products") or {}).get(pid)
        if not p:
            continue
        name = p.get("name") or ""
        label = m["label"]
        is_vehicle = p.get("type") == "vehicle"
        price_txt = escape(value_label(p)) if is_vehicle else won(num(p.get("price")) or 0)
        href = pages.get((key, pid)) or app_url(key, tabs[0], pid)
        rh = rank_history(key)
        days = sorted(rh.get("days") or [])
        before = [d for d in days if d < today]
        yday = before[-1] if before else ""
        if yday and not prev_day:
            prev_day = yday
        yrank, prev_top = None, ""
        if yday:
            yrank = (rh.get("ranks", {}).get(pid) or {}).get(yday)
            for opid, byday in (rh.get("ranks") or {}).items():
                if isinstance(byday, dict) and byday.get(yday) == 1:
                    prev_top = (m.get("products") or {}).get(opid, {}).get("name") or str(opid)
                    break
        if yrank is None:
            rtxt = '<span class="move-new">어제 기록 없음</span>'
        elif int(yrank) == 1:
            rtxt = '<span class="move-same">1위 유지</span>'
        else:
            rtxt = f'<span class="move-up">▲{int(yrank) - 1}</span> 어제 {int(yrank)}위'
        if prev_top and prev_top != name:
            rtxt += f'<br><small class="prev-top">어제 1위: {escape(short(prev_top, 26))}</small>'
        ptxt = "—"
        if not is_vehicle:
            obs = [x for x in price_obs(key, pid) if x[0] <= today]
            if len(obs) >= 2:
                diff = obs[-1][1] - obs[-2][1]
                if diff == 0:
                    ptxt = '<span class="move-same">그대로</span>'
                elif diff < 0:
                    ptxt = f'<span class="price-down">▼ {won(-diff)}</span> <small>{escape(obs[-2][0])} {won(obs[-2][1])} →</small>'
                else:
                    ptxt = f'<span class="price-up">▲ {won(diff)}</span> <small>{escape(obs[-2][0])} {won(obs[-2][1])} →</small>'
        rows.append(
            f'<tr><th scope="row"><a href="{escape(site_url("malls/" + key + ".html"))}">{escape(label)}</a></th>'
            f'<td class="thumb">{thumb_html(p.get("image"), name, emoji=mall_badge(key), kind="rk-thumb--sm")}</td>'
            f'<td><a href="{escape(site_url(href)) if not href.startswith("http") else href}">{escape(short(name, 48))}</a></td>'
            f'<td class="num">{price_txt}</td><td>{rtxt}</td><td class="num">{ptxt}</td></tr>')
    if not rows:
        return 0
    snap_rows = build_growth.daily_snapshot(sys.modules[__name__], index, today, write=not CHECK_MODE)
    older = [d for d in dates if d < today]
    if older and not CHECK_MODE:
        build_growth.link_next_day(sys.modules[__name__], older[0], today)
    prev_links = " ".join(
        f'<a href="{escape(site_url(HISTORY_DIR + "/" + d + "/"))}">{escape(_history_pretty(d))}</a>'
        for d in dates if d != today)
    path = f"{HISTORY_DIR}/{today}/"
    title = f"{pretty} 쇼핑몰 랭킹 — 몰별 1등·통합 TOP 100·어제 대비 | 랭킹킹"
    desc = (f"{today} 기준 {MALL_COUNT_TEXT}의 몰별 1등 상품과 가격, 어제(직전 기록일) 대비 순위·가격 변화, "
            "그날의 통합 인기상품 TOP 100을 정리해 보관합니다.")
    content = (
        f'<section class="ranking-hero"><h1>{escape(pretty)} 몰별 1등 기록</h1>'
        f'<p>{MALL_COUNT_TEXT}의 오늘 1위 상품과 가격, 어제 대비 변화를 한 표로 모았습니다. '
        + (f'관측 시각 {escape(updated_label)} 기준 · ' if updated_label else '')
        + '가격은 관측 당시 표시가입니다.</p>'
        f'<p class="ranking-links">{link("", "랭킹킹 홈")} · {link("malls/daiso.html", "다이소 인기순위")} · '
        f'{link("daily-top1/", "날짜별 1등 타임라인")} · {link(HISTORY_DIR + "/", "날짜별 1등 기록 전체")}</p></section>'
        f'<section class="ranking-section"><h2>{escape(pretty)} 몰별 오늘 1등</h2>'
        f'<p class="ranking-basis">어제 대비는 직전 기록일({escape(_history_pretty(prev_day)) if prev_day else "없음"}) 같은 랭킹 기준과 비교했습니다. '
        '가격 변화는 직전 관측일과 비교한 표시가입니다.</p>'
        '<div class="cmp-table cmp-table--photos"><table><thead><tr><th scope="col">쇼핑몰</th><th scope="col">사진</th><th scope="col">오늘 1등</th>'
        '<th scope="col">가격</th><th scope="col">어제 대비</th><th scope="col">가격 변화</th></tr></thead>'
        f'<tbody>{"".join(rows)}</tbody></table></div></section>'
        + (f'<nav class="ranking-jump" aria-label="이전 날짜"><a href="{escape(site_url(HISTORY_DIR + "/" + older[0] + "/"))}">← 전날 {escape(_history_pretty(older[0]))} 기록</a></nav>'
           if older else "")
        + build_growth.snapshot_html(sys.modules[__name__], snap_rows, pretty)
        + (f'<nav class="ranking-jump" aria-label="이전 날짜 기록">{prev_links}</nav>'
           if prev_links else '<p class="ranking-basis">이전 날짜 기록은 다음 날 빌드부터 여기에 쌓입니다.</p>')
        + '<section class="ranking-section"><h2>이 표 읽는 법</h2>'
          '<p>각 행은 몰별 오늘 1위 상품입니다. 「어제 대비」는 직전 기록일에 같은 랭킹에서 몇 위였는지와 비교한 값이고, 「가격 변화」는 직전 관측일의 표시가와 비교한 차액이에요.</p>'
          f'<p>이 페이지는 {escape(pretty)} 오전 수집 시점의 기록이며, 이후 쇼핑몰 랭킹이 바뀌어도 이 날짜의 값은 그대로 남습니다. 날짜별 기록 전체는 <a href="{escape(site_url(HISTORY_DIR + "/"))}">날짜별 1등 기록 목록</a>에서 볼 수 있어요.</p>'
          '</section>'
    )
    ld = ld_json({
        "@context": "https://schema.org",
        "@graph": [
            {"@type": "WebPage", "@id": site_url(path) + "#page", "url": site_url(path),
             "name": title, "description": desc, "inLanguage": "ko-KR",
             "datePublished": today, "dateModified": today, "isPartOf": website_ref()},
            {"@type": "BreadcrumbList", "@id": site_url(path) + "#breadcrumb", "itemListElement": [
                {"@type": "ListItem", "position": 1, "name": SITE, "item": BASE},
                {"@type": "ListItem", "position": 2, "name": "날짜별 1등 기록", "item": BASE + HISTORY_DIR + "/"},
                {"@type": "ListItem", "position": 3, "name": pretty + " 몰별 1등", "item": site_url(path)}]},
        ] + ([{"@type": "ItemList", "@id": site_url(path) + "#total100", "name": f"{pretty} 통합 인기상품 TOP {len(snap_rows)}",
               "numberOfItems": len(snap_rows), "itemListOrder": "https://schema.org/ItemListOrderAscending",
               "itemListElement": [{"@type": "ListItem", "position": r["rank"], "name": r["name"]} for r in snap_rows]}]
             if snap_rows else []),
    })
    page(path, title, desc, content, ranking=True, jsonld=ld)
    LAST_MOD[path] = today
    made = 1
    # 날짜 목록(index)
    items_html = "".join(
        f'<li class="ranking-row"><span class="ranking-number">{i}</span>'
        f'<a class="ranking-name" href="{escape(site_url(HISTORY_DIR + "/" + d + "/"))}">{escape(_history_pretty(d))} 몰별 1등 기록</a>'
        f'<div class="ranking-detail">오늘 1위 상품·가격·어제 대비 변화</div></li>'
        for i, d in enumerate(dates, 1))
    idx_content = (
        f'<section class="ranking-hero"><h1>날짜별 몰별 1등 기록</h1>'
        f'<p>매일 아침 갱신되는 {MALL_COUNT_TEXT}의 1위 상품과 가격, 어제 대비 변화를 날짜별로 모아 둡니다. '
        '새 기록은 그날 빌드에서 자동으로 추가됩니다.</p>'
        f'<p class="ranking-links">{link("", "랭킹킹 홈")} · {link("daily-top1/", "날짜별 1등 타임라인")}</p></section>'
        f'<section class="ranking-section"><h2>기록 목록</h2><p class="ranking-basis">최신 날짜부터 보여줍니다.</p>'
        f'<ol class="ranking-list" role="list">{items_html}</ol></section>'
        '<section class="ranking-section"><h2>날짜별 기록, 이렇게 봐요</h2>'
        '<p>랭킹킹은 매일 아침 19개 쇼핑몰과 자동차 2개 브랜드가 공개한 공식 랭킹에서 1위 상품을 모아 날짜별로 남깁니다. 각 날짜 페이지에는 몰별 1위 상품명·가격과 어제 1위와 비교한 순위 변동이 들어 있어요.</p>'
        '<p>가격과 순위는 그날 오전 수집 시점 기준이고, 쇼핑몰 사정으로 나중에 바뀔 수 있어요. 지난 날짜 페이지는 그때 기록한 값을 그대로 보존합니다.</p>'
        '<h3>같이 보면 좋아요</h3>'
        '<ul><li><a href="/rankingking/daily-top1/">날짜별 1등 타임라인</a> — 여러 날의 1위를 달력처럼 훑어볼 수 있어요.</li><li><a href="/rankingking/archive/">주간 인기상품 스냅샷</a></li><li><a href="/rankingking/weekly/">주간 가격·순위 변동</a></li></ul>'
        '<h3>자주 묻는 질문</h3>'
        '<details><summary>기록은 언제부터 있나요?</summary><p>날짜별 페이지는 랭킹킹이 1위 기록을 남기기 시작한 날부터 하루씩 쌓입니다. 기록이 없는 날짜는 페이지를 만들지 않아요.</p></details>'
        '<details><summary>어제와 순위가 바뀐 기준은 뭔가요?</summary><p>각 몰의 공식 랭킹에서 오늘 1위 상품과 어제 1위 상품을 비교합니다. 같은 상품이면 가격 변동을, 다른 상품이면 새 1위 상품명을 보여 드려요.</p></details>'
        '<details><summary>1위 상품 가격이 바뀌면 어떻게 표시되나요?</summary><p>직전 관측일의 가격과 비교해 오르면 ▲, 내리면 ▼로 차액을 함께 적습니다. 직전 기록이 없으면 「—」로 두고 추정하지 않아요.</p></details>'
        '</section>')
    ixp = HISTORY_DIR + "/"
    page(ixp, "날짜별 몰별 1등 기록 — 매일 1위 상품과 어제 대비 | 랭킹킹",
         f"{MALL_COUNT_TEXT}의 날짜별 1위 상품·가격·어제 대비 변화를 날짜별 페이지로 모은 기록입니다.",
         idx_content, ranking=True)
    LAST_MOD[ixp] = today
    return made + 1


def home_rising():
    """홈 맨 위 '오늘 급상승 TOP 5' — 빌드 때 HTML에 박아 검색봇도 같은 화면을 본다.

    data/rising.json 의 전일 대비 상승폭(d) 순. 자료가 없으면 섹션째 뺀다(빈 칸을 보이지 않는다).
    """
    try:
        rising = data("rising")
    except (OSError, ValueError):
        return ""
    # 순서는 data/rising.json 그대로(mix_rising 이 몰마다 번갈아 정렬해 둔다). 몰은 한 번씩만.
    items, seen = [], set()
    for x in rising.get("items") or []:
        if isinstance(x.get("d"), (int, float)) and x["d"] > 0 and x.get("m") not in seen:
            seen.add(x.get("m"))
            items.append(x)
    items = items[:5]
    if not items:
        return ""
    pages = {(m["m"], str(m["id"])): m["path"] for m in ITEM_MADE}
    rows = []
    for n, x in enumerate(items, 1):
        key, pid = x["m"], str(x["i"])
        href = escape("./" + quote(pages[(key, pid)], safe="/")) if (key, pid) in pages else app_url(key, x.get("t"), pid)
        price = num(x.get("p"))
        judge = verdict_html(verdict(price_obs(key, pid), price), short=True) if price else ""
        rows.append(
            f'<li class="hr-row"><a href="{href}">'
            + thumb_html(x.get("im"), x.get("n"), emoji=mall_badge(key), kind="hr-thumb", rank=n, eager=n <= 2)
            + '<span class="hr-body">'
            f'<span class="hr-mall">{escape(x.get("ml") or key)} · {escape(x.get("tl") or "")}</span>'
            f'<span class="hr-name">{escape(x.get("n") or "")}</span>'
            f'<span class="hr-meta"><b class="hr-up">▲{int(x["d"])}</b> {int(x["prev"])}위 → {int(x["rk"])}위'
            + (f' · <strong>{price:,}원</strong>' if price else "") + '</span>'
            + (f'<span class="hr-judge">{judge}</span>' if judge else "")
            + (f'<span class="hr-why">{escape(RISING_WHY[key + ":" + pid][0])}</span>'
               if RISING_WHY.get(key + ":" + pid) else "")
            + fresh_html(mall_updated(key))
            + '</span></a></li>')
    day = date_label(rising.get("updatedAt"))
    return ('<section class="home-rising" id="homeRising" aria-labelledby="homeRisingTitle">\n'
            f'  <h2 id="homeRisingTitle">🔥 오늘 급상승 TOP {len(items)}</h2>\n'
            f'  <p class="home-rising-note">{escape(day)} 아침, 어제 같은 랭킹보다 순위가 가장 많이 오른 상품이에요.</p>\n'
            f'  <ol class="hr-list">{"".join(rows)}</ol>\n'
            '</section>')


# 홈 '오늘 1위, 나라면 살까?' 투표 — Supabase RPC(rk_home_vote_state/submit)가 운영 DB에
# 설치되기 전까지 켜지 않는다. 켜면 페이지 로드마다 RPC를 호출해 미설치 시 404 콘솔 오류가 난다.
# supabase/rankingking_home_vote.sql 을 적용한 뒤 이 값을 True로 바꾸고 빌드한다.
HOME_VOTE_ENABLED = False


def home_vote(key, mall, product):
    """Render the question from the same numbered item shown under today's firsts."""
    if not HOME_VOTE_ENABLED:
        return ""
    product_id = str(product.get("id", ""))
    if key != "daiso" or not re.fullmatch(r"[A-Za-z0-9_-]{1,80}", product_id):
        return ""
    try:
        updated = datetime.fromisoformat(mall["meta"]["updatedAt"])
        if updated.tzinfo is None:
            return ""
        day = updated.astimezone(KST).date().isoformat()
    except (KeyError, TypeError, ValueError):
        return ""
    return (
        f'<section class="home-vote" id="homeVote" data-day="{day}" data-product="daiso:{product_id}" '
        'data-enabled="1" aria-labelledby="homeVoteTitle" hidden>\n'
        '  <h2 id="homeVoteTitle">오늘 1위, 나라면 살까?</h2>\n'
        f'  <p><b>다이소 급상승 1위</b> · {escape(product["name"])} · {escape(value_label(product))}</p>\n'
        '  <div class="home-vote-actions">'
        '<button type="button" data-vote="yes" aria-pressed="false">살래요</button>'
        '<button type="button" data-vote="no" aria-pressed="false">안 살래요</button></div>\n'
        '  <p class="home-vote-hint">랭킹킹 계정으로 투표할 수 있어요. 구매 여부가 아닌 쇼핑 의견이에요.</p>\n'
        '  <p data-count hidden></p><ul aria-label="공개된 한 줄 의견" hidden></ul>\n'
        '  <form hidden><label for="homeVoteNote" data-note-label>한 줄 이유 남기기 (선택)</label>'
        '<textarea id="homeVoteNote" maxlength="80" rows="2" placeholder="예: 집에 있는 걸 먼저 쓸래요" required></textarea>'
        '<p class="home-vote-hint">연락처나 링크는 넣지 마세요. 운영자 확인 후 익명으로 보여요.</p>'
        '<button type="submit">한 줄 남기기</button> <button type="button" data-remove hidden>내 의견 지우기</button>'
        '</form><p role="status" aria-live="polite"></p>\n'
        '</section>\n'
    )


def home():
    mall = data("daiso")
    tab = mall["tabs"]["rising"]
    items = []
    for item in tab["items"][:8]:
        p = mall["products"][item["id"]]
        judge = verdict_html(verdict(price_obs("daiso", p["id"]), num(p.get("price"))), short=True)
        items.append(f'    <li class="card">{home_thumb(p.get("image"), p["name"], len(items) < 4)}'
                     f'<div class="info"><p>{int(item["rank"])}위</p>'
                     f'<p class="name"><a href="{https_href(p["productUrl"])}" rel="noreferrer">{escape(p["name"])}</a></p>'
                     f'<div class="price-row"><span class="price">{money(p)}</span></div>'
                     + (f'<p class="card-judge">{judge}</p>' if judge else "")
                     + f'<p class="card-fresh">{fresh_html(mall["meta"].get("updatedAt"))}</p></div></li>')
    replace_block("HOME-ITEMS", "\n".join(items))
    replace_block("HOME-RISING", home_rising())
    idx = data("index")
    replace_block("HOME-UPDATED", f'갱신 {escape(idx.get("updatedLabel") or mall["meta"]["updatedLabel"])}')
    replace_block("FOOT-UPDATED", escape(idx.get("updatedLabel") or mall["meta"]["updatedLabel"]))
    tops, cars, firsts = [], [], []
    vote_block = ""
    for key, cfg in MALLS.items():
        m = data(key)
        tabs = cfg["tabs"] or tuple(m["tabs"])
        first = m["tabs"][tabs[0]]["items"]
        if not first:
            continue
        p = m["products"][first[0]["id"]]
        if key == "daiso" and first[0].get("rank") == 1:
            vote_block = home_vote(key, m, p)
        if p.get("type") != "vehicle" and num(p.get("price")) > 0:
            firsts.append((num(p["price"]), key, m["label"], p))
        (cars if p.get("type") == "vehicle" else tops).append(intro_top_card(key, m, p))
    chicken_note = ('<p class="intro-chicken">2만 원이 넘는 상품 뒤에는 '
                    '<b>치킨 한 마리 2만 원</b> 기준으로 환산한 마릿수를 붙였어요.</p>')
    chicken_note = chicken_note if any('class="chicken"' in t for t in tops) else ""
    car_month = data("kia")["meta"].get("monthLabel", "") if "kia" in MALLS else ""
    car_block = (f'<p class="intro-cars-title">자동차 월간 판매 1위 <small>({escape(car_month)} 국내 판매 대수)</small></p>'
                 f'<ul class="it-grid intro-cars">{"".join(cars)}</ul>') if cars else ""
    # 🟡 홍보가 되는 맨 위 한 줄 — 오늘 몰별 1위 중 가장 싼 것과 가장 비싼 것을 나란히(실제 오늘 값만).
    today_line = ""
    if len(firsts) >= 2:
        firsts.sort(key=lambda x: (x[0], x[1]))
        lo, hi = firsts[0], firsts[-1]
        if hi[0] > lo[0]:
            today_line = (
                '  <p class="intro-today"><span class="it-label">오늘의 한 줄</span> '
                f'<a href="./malls/{lo[1]}.html"><b>{escape(lo[2])} 1등</b> <em>{short_won(lo[0])}</em></a>'
                ' <span class="it-vs">vs</span> '
                f'<a href="./malls/{hi[1]}.html"><b>{escape(hi[2])} 1등</b> <em>{short_won(hi[0])}</em></a>'
                f'<small>{escape(short(lo[3]["name"], 22))} · {escape(short(hi[3]["name"], 22))}</small></p>\n')
    replace_block("HOME-HERO", home_hero(mall))
    replace_block(
        "HOME-INTRO",
        f'<section class="intro" id="intro" aria-labelledby="introTitle">\n'
        f'  <h1 id="introTitle"><span class="intro-brand">랭킹킹 · 쇼핑몰 인기순위 모음</span>쇼핑몰별 인기상품, 한 화면에</h1>\n'
        f'  <p class="intro-promise">다이소·올리브영·무신사 등 {MALL_COUNT_TEXT}가 공개한 랭킹 1위를 매일 아침 모아 보여 드려요.</p>\n'
        + today_line + vote_block +
        f'  <details class="intro-tops" open><summary>오늘 몰별 1위 ({len(tops)}개 쇼핑몰)</summary>'
        f'<ul class="it-grid">{"".join(tops)}</ul>'
        f'<p class="it-swipe" aria-hidden="true">옆으로 넘기면 다른 몰 1위도 볼 수 있어요 →</p>'
        f'{chicken_note}{car_block}</details>\n'
        f'  <p class="intro-more">순위와 가격 변화를 더 보려면 <a href="./total.html">통합 랭킹 TOP 100</a>, '
        f'<a href="./drops/">오늘 가격 내린 상품</a>, <a href="./weekly/">이번 주 많이 내린 10개</a>부터 보세요.</p>\n'
        f'</section>')
    replace_block("HOME-BASIS", f'다이소몰 급상승 상위 {len(items)}개 · {escape(mall["meta"]["updatedLabel"])} KST · {source(tab["sourceUrl"], "공식 순위 출처")}')
    fres = freshness()
    mall_items = "".join(
        f'<li><a href="./malls/{key}.html">{escape(anchor_text(key, data(key)["label"]))}</a></li>'
        + stale_badge_html(fres.get(key), short=True)
        for key in MALLS)
    hub_rows = [
        ("./total.html", "19개 쇼핑몰 통합랭킹 TOP 100"),
        ("./compare/", "몰별 최저가 비교 — 같은 상품 가격 나란히"),
        ("./vs/", "인기상품 A vs B 비교 — 몰별 1위와 맞수 가격·후기 나란히"),
        ("./item/", "상품별 가격·순위 기록"),
        ("./drops/", "📉 오늘 가격 내린 상품 — 어제보다 싸진 랭킹 상품 매일 모음"),
        ("./top10/daiso.html", "다이소 인기템 TOP 10 — 가격·후기·7일 가격 변화"),
        ("./top10/oliveyoung.html", "올리브영 인기템 TOP 10 — 7일 전 순위와 비교"),
        ("./top10/", "🔟 몰별 인기템 TOP 10 모음 — 무신사·컬리·카카오 선물하기·다이소 천원템 등"),
        ("./weekly/", "이번 주 가격 내린 상품·새로 뜬 상품"),
    ] + ([build_monthly.home_row()] if build_monthly.home_row() else []) + [
        ("./cvs/", "🏪 편의점 행사상품 랭킹 — CU·세븐일레븐·이마트24 1+1·2+1"),
        ("./gift/", "🎁 예산별 선물 고르기 — 받는 사람·분위기로 6개 추천"),
        ("./daiso-code/", "다이소 품번 검색 — 상품 번호·이름으로 찾기"),
        ("./daiso-category/", "다이소 카테고리별 1등 — 11개 대분류 오늘 1위"),
        ("./car-rank/", "국산차 월간 판매 순위 — 12월 최신·11월 실적 (현대·기아)"),
        ("./daily-top1/", "날짜별 1등 기록 — 달력·타임라인"),
        ("./history/", "날짜별 몰별 1등 기록 — 어제와 비교"),
        ("./daiso-checklist/", "다이소 매장용 체크리스트 (인쇄·PDF)"),
        ("./ott.html", "OTT 순위"),
        ("./coffee.html", "☕ 커피 존 — 스타벅스·메가·컴포즈 등 아메리카노 가격·가성비 순위"),
        ("./seller.html", "셀러용 소싱 보드"),
        ("./guide.html", "랭킹킹 구매 가이드"),
        ("./market-notes.html", "가격·순위 분석"),
        ("./about.html", "서비스 소개·데이터 출처"),
    ]
    for cfg in SEASONS:
        if season_active(cfg):
            hub_rows.insert(3, (f"./{cfg['path']}", f"{cfg['emoji']} {cfg['name']}"))
    # 🔎 주제별 랭킹(검색에 노출하는 날만)
    hub_rows[3:3] = [(f"./{tpath}", f'{t["name"]} — 오늘 랭킹 {t["count"]}개')
                     for tpath, t in TOPIC_DONE.items() if t["indexed"]]
    if NEWYEAR_DONE.get("path"):
        hub_rows.insert(3, (f"./{NEWYEAR_DONE['path']}",
                            f"🌅 새해 리셋 랭킹 — {NEWYEAR_DONE['topic']}"))
    if YEAREND_DONE.get("path"):
        hub_rows.insert(3, (f"./{YEAREND_DONE['path']}", "📅 2026 연말 결산 — 12월 몰별 1위·많이 내린 상품"))
    if SAMSUNG_SALE_DONE.get("path"):
        hub_rows.insert(3, (f"./{SAMSUNG_SALE_DONE['path']}",
                            "📱 삼성 세일, 진짜 싸졌나 — 세일 전 기록 중 최저와 현재가 비교"))
    if DAISO_BEAUTY_DONE.get("path"):
        hub_rows.insert(3, (f"./{DAISO_BEAUTY_DONE['path']}",
                            "💄 다이소 5천원 뷰티 순위 — 품번·가격 TOP 20"))
    if DAISO_WRITING_DONE.get("path"):
        hub_rows.insert(3, (f"./{DAISO_WRITING_DONE['path']}",
                            "✍️ 다이소 필사·문구 순위 — 품번·가격 TOP 20"))
    if GUIDES_DONE:
        hub_rows.insert(3, ("./guides/", "🧭 비교/구매 가이드 — 어디서 사는 게 좋을까?"))
    if TRAVEL_DONE.get("path"):
        hub_rows.insert(3, ("./travel/", "🇰🇷 관광지 랭킹 — 지역별 외지인 방문자 순위 (공공데이터)"))
    hub_items = "".join(f'<li><a href="{href}">{escape(label)}</a></li>' for href, label in hub_rows)

    # 시즌 기획 페이지 노출(활성 시즌만) + 갱신 지연 공지
    season_links = []
    for cfg in SEASONS:
        if not season_active(cfg):
            continue
        done = SEASON_DONE.get(cfg["key"]) or {}
        season_links.append(
            f'<li><a href="./{cfg["path"]}"><b>{cfg["emoji"]} {escape(cfg["name"])}</b> '
            f'<span>지금 많이 사는 선물 {done.get("count", 0)}개 · 몰별 순위와 가격</span></a></li>')
    if NEWYEAR_DONE.get("path"):
        season_links.append(
            f'<li><a href="./{NEWYEAR_DONE["path"]}"><b>🌅 새해 리셋 랭킹</b> '
            f'<span>{escape(NEWYEAR_DONE["topic"])} {NEWYEAR_DONE.get("count", 0)}개 · 몰별 순위와 가격</span></a></li>')
    if SAMSUNG_SALE_DONE.get("path"):
        season_links.append(
            f'<li><a href="./{SAMSUNG_SALE_DONE["path"]}"><b>📱 삼성 세일, 진짜 싸졌나</b> '
            f'<span>세일 전 기준가 {SAMSUNG_SALE_DONE.get("count", 0)}개 · 기록 중 최저보다 싼 상품 '
            f'{SAMSUNG_SALE_DONE.get("cheaper", 0)}개</span></a></li>')
    if DAISO_BEAUTY_DONE.get("path"):
        season_links.append(
            f'<li><a href="./{DAISO_BEAUTY_DONE["path"]}"><b>💄 다이소 5천원 뷰티 순위</b> '
            f'<span>뷰티 상품 {DAISO_BEAUTY_DONE.get("count", 0)}개 · 품번·가격 매일 갱신</span></a></li>')
    if DAISO_WRITING_DONE.get("path"):
        season_links.append(
            f'<li><a href="./{DAISO_WRITING_DONE["path"]}"><b>✍️ 다이소 필사·문구 순위</b> '
            f'<span>문구 상품 {DAISO_WRITING_DONE.get("count", 0)}개 · 품번·가격 매일 갱신</span></a></li>')
    replace_block("SEASON-LINKS",
                  ('<section class="season-links" aria-labelledby="seasonTitle">\n'
                   '  <h2 id="seasonTitle">🎄 지금 열린 시즌 기획</h2>\n'
                   f'  <ul>{"".join(season_links)}</ul>\n'
                   '</section>') if season_links else "")
    stale = [(k, v) for k, v in fres.items() if v["stale"]]
    if stale:
        rows = "".join(
            f'<li><a href="./malls/{k}.html">{escape(data(k)["label"])}</a> — 마지막 수집 {v["day"]}'
            f' ({int(v["hours"]) // 24}일 {int(v["hours"]) % 24}시간 전)</li>' for k, v in stale)
        replace_block("STALE-NOTICE",
                      ('<section class="stale-notice" role="status">\n'
                       f'  <h2>⏰ 갱신 지연 {len(stale)}곳 — 어제 기준으로 보여 줍니다</h2>\n'
                       '  <p>아래 몰은 36시간 넘게 새 랭킹을 받지 못해 직전 수집값을 보여 주고 있어요. '
                       '나머지 몰은 오늘 값으로 갱신됐습니다.</p>\n'
                       f'  <ul>{rows}</ul>\n'
                       '</section>'))
    else:
        replace_block("STALE-NOTICE", "")
    replace_block(
        "MALL-LINKS",
        f'<nav class="mall-dir" aria-labelledby="mallDirTitle">\n'
        f'  <h2 id="mallDirTitle">몰 바로 가기 — 19개 쇼핑몰 + 자동차 2개 브랜드 인기순위 전체 보기</h2>\n'
        f'  <p class="mall-dir-note">각 몰이 공개한 랭킹을 몰마다 TOP 30으로 정리한 정적 페이지입니다. 상품명·가격·공식몰 링크를 거품 없이 바로 볼 수 있어요.</p>\n'
        f'  <ul class="mall-dir-list">{mall_items}</ul>\n'
        f'  <ul class="mall-dir-list mall-dir-more">{hub_items}</ul>\n'
        f'</nav>')
    section_blocks()
    path = "sitemap.xml"
    ns = "http://www.sitemaps.org/schemas/sitemap/0.9"
    ET.register_namespace("", ns)
    # en/·ja/(번역 소개)·test/·test/pick.html(쇼핑 성향 테스트)은 설명 글이 짧아 애드센스·검색에서
    # 얇은 페이지로 보일 수 있다(2027-01-01). 페이지는 그대로 두고 noindex, follow 를 달아 사이트맵에서 뺀다.
    paths = ["", "total.html", "ott.html", "coffee.html", "guide.html", "privacy.html", "seller.html",
             "daiso-storage.html", "market-notes.html",
             "daiso-code/", "daiso-category/", "car-rank/", "daily-top1/", "daiso-checklist/", "gift/"]
    # 품번 검색·카테고리 1등·국산차 순위·날짜별 1등·매장 체크리스트는 data/*.json 을 브라우저에서 읽는
    # 손으로 만든 페이지다. 매일 다시 만드는 sitemap 에서 빠지지 않게 여기에 적고,
    # lastmod 는 원자료 갱신일을 쓴다.
    new_pages_day = str(data("index").get("updatedAt") or "")[:10]
    if new_pages_day:
        for _np in ("daiso-code/", "daiso-category/", "car-rank/", "daily-top1/", "daiso-checklist/", "gift/"):
            LAST_MOD.setdefault(_np, new_pages_day)
    paths += GIFT_PATHS   # 🎁 예산별 선물 추천 5장(상품이 충분해 색인하는 페이지만)
    paths += TOP10_PATHS  # 🔟 몰별 인기템 TOP 10, 다이소 가격대별, 모아 보기(top10/)
    paths += DROPS_PATHS  # 📉 오늘 가격 내린 상품
    paths += MONTHLY_PATHS  # 📈 월별 가격 기록(2027년 1월 8일께부터)
    paths += [p for p in OUTPUT if p.startswith("malls/")]
    paths.append("weekly/")
    paths.append("cvs/")
    paths += sorted((f"weekly/{p.name}" for p in (ROOT / "weekly").glob("*-W*.html")
                     if f"weekly/{p.name}" not in OUTPUT), reverse=True)
    paths += [p for p in OUTPUT if p.startswith("weekly/") and p not in ("weekly/", SHARE_PATH)]
    # report/ 목록 페이지는 링크 모음뿐이라 noindex(build_growth.report_index). 월간 결산 본문만 넣는다.
    paths += sorted((p for p in OUTPUT if p.startswith(build_growth.REPORT_DIR + "/")
                     and p != build_growth.REPORT_DIR + "/"), reverse=False)
    paths += sorted((f"{build_growth.REPORT_DIR}/monthly/{p.name}" for p in (ROOT / build_growth.REPORT_DIR / "monthly").glob("*.html")
                     if f"{build_growth.REPORT_DIR}/monthly/{p.name}" not in OUTPUT), reverse=True)
    paths.append("archive/")
    paths += sorted((f"archive/{p.name}" for p in (ROOT / ARCHIVE_DIR).glob("*-w*.html")
                     if f"archive/{p.name}" not in OUTPUT), reverse=True)
    paths += sorted([p for p in OUTPUT if p.startswith("archive/") and p != "archive/"])
    if any(p.endswith("/") for p in OUTPUT if p.startswith(PRICE_DIR + "/")):
        paths.append(PRICE_DIR + "/")
    paths += sorted(p for p in OUTPUT if p.startswith(PRICE_DIR + "/") and not p.endswith("/"))
    paths.append(COMPARE_DIR + "/")
    paths += sorted(p for p in OUTPUT if p.startswith(COMPARE_DIR + "/") and not p.endswith("/"))
    if VS_DIR + "/" in OUTPUT:
        paths.append(VS_DIR + "/")
        paths += sorted(VS_MADE)
    paths.append(ITEM_DIR + "/")
    # 기본 noindex 인 상품 페이지는 사이트맵에서 뺀다. 가격 기록이 7일 이상 쌓이고 가격이 움직인
    # 상품만 색인 허용·사이트맵 포함(색인 신호를 한 방향으로 맞춘다).
    paths += sorted(p for p in OUTPUT if p.startswith(ITEM_DIR + "/") and not p.endswith("/")
                    and p not in ITEM_NOINDEX and p not in ITEM_REDIRECTS)
    # 이번 빌드에서 다시 쓰지 않았지만 색인 기준을 넘긴(7일+·가격 변동) 예전 item/ 페이지도 사이트맵에 넣는다.
    paths += sorted(
        f"{ITEM_DIR}/{f.name}" for f in (ROOT / ITEM_DIR).glob("*.html")
        if f.name != "index.html"
        and f"{ITEM_DIR}/{f.name}" not in OUTPUT
        and f"{ITEM_DIR}/{f.name}" not in ITEM_NOINDEX
        and f"{ITEM_DIR}/{f.name}" not in ITEM_REDIRECTS
        and "noindex" not in f.read_text(encoding="utf-8")[:4000]
        and "http-equiv=\"refresh\"" not in f.read_text(encoding="utf-8")[:4000])
    paths.append(HISTORY_DIR + "/")
    paths += [f"{HISTORY_DIR}/{d}/" for d in _history_dates(kst_now().date().isoformat()) if d != kst_now().date().isoformat()]
    if any(p.startswith(HISTORY_DIR + "/") and p != HISTORY_DIR + "/" for p in OUTPUT):
        paths.append(f"{HISTORY_DIR}/{kst_now().date().isoformat()}/")
    paths += [s["path"] for s in SEASON_DONE.values() if s["active"]]
    paths += [tpath for tpath, t in TOPIC_DONE.items() if t["indexed"]]   # 🔎 주제별 랭킹
    if NEWYEAR_DONE.get("path"):
        paths.append(NEWYEAR_DONE["path"])
    if YEAREND_DONE.get("path"):
        paths.append(YEAREND_DONE["path"])
    if SAMSUNG_SALE_DONE.get("path"):
        paths.append(SAMSUNG_SALE_DONE["path"])
    if DAISO_BEAUTY_DONE.get("path"):
        paths.append(DAISO_BEAUTY_DONE["path"])
    if DAISO_WRITING_DONE.get("path"):
        paths.append(DAISO_WRITING_DONE["path"])
    if GUIDES_DONE:
        paths.append(GUIDES_PATH)
        paths += [g["path"] for g in GUIDES_DONE]
    if TRAVEL_DONE.get("path"):
        paths.append(TRAVEL_DONE["path"])
    paths.append("about.html")
    # 구글 서치 콘솔에서 랭킹킹 368개 주소 중 색인된 것은 10개 남짓(2026-12-21 보고서)이었고,
    # 그중 68%가 상품 하나·비교 묶음 하나·날짜 하나짜리 얇은 페이지였다. 서치 콘솔에 내는
    # sitemap.xml 에는 몰·TOP 10·선물·시즌 같은 허브만 남기고, 상품·비교·날짜별 기록은
    # sitemap-items.xml 로 따로 낸다(페이지는 그대로 색인 허용·링크 유지).
    # 사이트맵을 둘로 나누면 서치 콘솔에서 허브와 상품 페이지의 색인 비율을 따로 볼 수 있다.
    def _detail(url):
        for d in (ITEM_DIR, COMPARE_DIR, HISTORY_DIR, PRICE_DIR):
            if url.startswith(d + "/") and url != d + "/":
                return True
        return False

    def _urlset(urls):
        root = ET.Element(f"{{{ns}}}urlset")
        for url in urls:
            node = ET.SubElement(root, f"{{{ns}}}url")
            ET.SubElement(node, f"{{{ns}}}loc").text = site_url(url)
            if url in LAST_MOD:
                ET.SubElement(node, f"{{{ns}}}lastmod").text = LAST_MOD[url]
        ET.indent(root)
        return ET.tostring(root, encoding="unicode", xml_declaration=True) + "\n"

    seen = set()
    paths = [u for u in paths if not (u in seen or seen.add(u))]
    OUTPUT[path] = _urlset([u for u in paths if not _detail(u)])
    OUTPUT[ITEMS_SITEMAP] = _urlset([u for u in paths if _detail(u)])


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
    CHECK_MODE = args.check
    if not args.check:
        # 원 단위가 아닌 가격(한샘 맞춤설계 '9만원대/자')을 원자료에서 먼저 바로잡는다.
        # 앱(app.js 등)·가격 신호·주간 변동이 같은 파일을 읽으므로 파일 자체를 고쳐 둔다.
        for _mall, (_n, _v) in price_sanity.fix_files(DATA_ROOT / "data").items():
            print(f"[price-sanity] {_mall}: 상품 {_n}개 · 기록 값 {_v}개를 단위 가격으로 정리")
    index = data("index")
    for _key in SELF_MALLS:     # 🛍️ 자체 수집 몰(쿠팡·텐바이텐·ABC마트) 항목을 index.json 에 맞춘다
        index = ensure_index_mall(index, _key, write=not args.check)
    if not args.check:
        # 🏷️ 가격 신호(deal-signals.json) · ⚖️ 교차 비교(cross-mall.json)
        # data/price-history·data/*.json 만 읽으므로 데이터가 덮어쓰여도 매일 같이 다시 만든다.
        build_deal_signals.main()
        import build_health
        build_health.build(DATA_ROOT / "data")
        # 몰별 OG 썸네일은 malls/*.html의 og:image 보다 먼저 만들어진다.
    if not args.check:
        _mixed = mix_rising()   # 🔥 급상승: 화해뿐 아니라 모든 몰의 전일 대비 상승(순위 기록으로 계산)
        print(f"[rising] 급상승 {len(_mixed)}개 · 몰 {len({x['m'] for x in _mixed})}곳")
    build_og_images(dry_run=args.check)
    mall_pages(index)
    total_page(index)
    total_static(index)
    archive_pages(index)
    made = price_pages()
    if not args.check:
        record_ranks()          # 오늘 순위를 data/rank-history/ 에 쌓는다(상품별 순위 표용)
    compared = compare_pages()  # ⚖️ 몰 간 최저가 비교
    stale_compare = normalize_stale_compare()
    vs_pages()                  # 🥊 인기상품 A vs B 비교
    items_made = item_pages()   # 🧾 상품별 가격·순위 기록(상위 300)
    stale_fixed = normalize_stale_items()   # 예전 item/ 페이지도 새 색인 기준(7일+·가격 변동)에 맞춤
    weekly_pages()              # 주간 '많이 내린 10개'는 상품 기록 페이지로 이어지도록 그 뒤에 만든다
    build_growth.monthly_report(sys.modules[__name__])   # 📊 월간 결산(report/monthly/YYYY-MM.html)
    build_growth.report_index(sys.modules[__name__])     # 📊 결산 리포트 목록(report/)
    RISING_WHY.update(build_growth.rising_reasons(sys.modules[__name__], write=not args.check))  # 🔥 급상승 이유
    if not args.check:
        save_item_slugs()       # 한글 주소는 한 번 정하면 그대로 쓴다(data/item-slugs.json)
    if build_row_links():
        mall_pages(index)
    seasons = season_pages()    # 🎄 시즌 기획(크리스마스 활성·설 준비)
    newyear = newyear_page()    # 🌅 새해 리셋 랜딩(기록템·정리수납템)
    samsung_sale = samsung_sale_page()  # 📱 삼성 세일 기준가(samsung-sale/)
    daiso_beauty = daiso_beauty_page()  # 💄 다이소 5천원 뷰티 순위(daiso-beauty/)
    daiso_writing = daiso_writing_page()  # ✍️ 다이소 필사·문구 순위(daiso-writing/)
    guides = guide_pages()  # 🧭 비교/구매 가이드(guides/)
    yearend = yearend_page()    # 📅 2026 연말 결산(12월 31일까지 갱신, 그 뒤 보관)
    topics = topic_pages()      # 🔎 주제별 랭킹(겨울 패딩·히트텍·토리든 vs 아누아)
    rss_count = rss_feed()      # 📡 주간·시즌·최신 랭킹·비교 RSS
    hist_made = history_pages(index)   # 📅 날짜별 몰별 1등 기록(history/YYYY-MM-DD/)
    GIFT_PATHS[:] = build_gift.build(sys.modules[__name__])   # 🎁 예산별 선물 추천(gift/*.html, gift/ 정적 목록)
    TOP10_PATHS[:] = build_top10.build(sys.modules[__name__])  # 🔟 몰별 인기템 TOP 10(top10/*.html)
    MONTHLY_PATHS[:] = build_monthly.build(sys.modules[__name__])  # 📈 월별 가격 기록(prices/, 1월 1일 전에는 아무것도 안 함)
    DROPS_PATHS[:] = build_drops.build(sys.modules[__name__])  # 📉 오늘 가격 내린 상품(drops/)
    build_cvs.build(sys.modules[__name__])                     # 🏪 편의점 행사상품 랭킹(cvs/index.html)
    TRAVEL_DONE.update(build_travel.build(sys.modules[__name__]))  # 🇰🇷 관광지 랭킹(자료 있을 때만)
    if not args.check:
        days = f"최대 {PRICE_STATS['max_days']}일" if PRICE_STATS["max_days"] else "관측 자료 없음"
        print(f"[price] {PRICE_MIN_DAYS}일 이상 관측 상품 {len(made)}건 생성 · {days}")
        print(f"[compare] 최저가 비교 {len(compared)}건 · [item] 가격·순위 기록 {len(items_made)}건 "
              f"· [season] " + ", ".join(f'{k}{"*" if v["active"] else ""}' for k, v in seasons.items())
              + f" · [newyear] {newyear.get('count', 0)}개"
              + f" · [samsung-sale] {samsung_sale.get('count', 0)}개(싼 상품 {samsung_sale.get('cheaper', 0)}개)"
              + f" · [daiso-beauty] {daiso_beauty.get('count', 0)}개"
              + f" · [daiso-writing] {daiso_writing.get('count', 0)}개"
              + f" · [guides] {len(guides)}개"
              + f" · [rss] {rss_count}개 항목"
              + " · [topic] " + ", ".join(f'{p.split("/")[-1]}:{t["count"]}{"*" if t["indexed"] else ""}' for p, t in topics.items())
              + (f" · [yearend] 내림 {yearend['drops']}·오름 {yearend['rises']}" if yearend.get("drops") is not None else "")
              + f" · [history] 날짜별 1등 페이지 {hist_made}개"
              + f" · [stale] 예전 상품 페이지 noindex 정리 {stale_fixed}건")
    home()
    stamp_month_titles(index)   # 홈·통합 랭킹 제목에 'YYYY년 M월'
    for path, content in OUTPUT.items():
        content = add_coupang_disclosure(fix_mall_count(content))   # 몰 수 · 쿠팡 파트너스 문구
        file = ROOT / (path + "index.html" if path.endswith("/") else path)
        if args.check:
            if not file.exists() or file.read_text() != content:
                parser.exit(1, f"Outdated snapshot: {path}\n")
        else:
            file.parent.mkdir(parents=True, exist_ok=True)
            file.write_text(content)
    if not args.check:
        print(f"[item] 갱신이 끝난 기록 페이지 {freeze_old_items()}건에 안내를 붙였습니다.")
