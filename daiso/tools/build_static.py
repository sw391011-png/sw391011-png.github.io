"""Regenerate published HTML snapshots after updating data/*.json."""
import argparse
from html import escape
import json
from pathlib import Path
from urllib.parse import urlencode, urlsplit
from xml.etree import ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
BASE = "https://sw391011-png.github.io/daiso/"
MALLS = {
    "daiso": ("다이소몰 일간·주간 랭킹", ("daily", "weekly"),
              "일간은 당일 후보를, 주간은 며칠에 걸쳐 많이 고른 상품을 살피는 데 쓰세요. 같은 가격이라면 티슈는 매수, 물티슈는 매수와 크기를 함께 보세요. 매장에서 살 때는 상품 번호와 방문할 매장의 재고를 확인하세요."),
    "oliveyoung": ("올리브영 판매 랭킹", ("selling",),
                  "마스크팩이나 기획세트는 선택한 옵션의 매수와 증정품 구성부터 보세요. 쿠폰 적용 뒤의 결제액을 실제 사용할 매수로 나누면 구성이 다른 상품도 비교하기 쉽습니다."),
    "naver": ("네이버플러스 스토어 구매·조회 랭킹", ("buy", "click"),
              "당일 관심을 받은 품목을 찾으려면 조회 목록을, 구매 후보를 추리려면 구매 목록을 먼저 보세요. eSIM은 한 사람이 여행 전체 기간 동안 사용할 옵션 가격과 고속 데이터 한도, 개통 조건을 확인하세요."),
    "costco": ("코스트코 온라인몰 리뷰·평점 랭킹", ("review", "rating"),
               "리뷰가 많은 순서와 별점이 높은 순서를 나눠 보세요. 대용량 생필품은 총액을 롤 수나 총 길이로 나눠 보고, 집에서 실제로 보관할 공간을 확인한 뒤 주문하세요."),
    "musinsa": ("무신사 실시간·일간·주간 랭킹", ("REALTIME", "DAILY", "WEEKLY"),
                "오늘 새로 눈에 띈 옷을 찾을 때는 실시간, 며칠 사이에도 꾸준히 보인 후보를 찾을 때는 주간 순위를 보세요. 아우터는 같은 브랜드 안에서도 핏이 다르니, 지금 잘 맞는 옷을 평평하게 놓고 잰 가슴단면과 총장을 상품 상세의 실측표에 대조해 보세요. 주문 전에는 원하는 색·사이즈를 선택한 뒤 최종 결제액과 교환비를 확인하세요."),
    "yes24": ("예스24 국내도서 종합 베스트", ("best",),
              "순위는 후보를 찾는 데 쓰고 구매 전에는 제목뿐 아니라 저자·출판사·판본·ISBN까지 확인하세요. 같은 제목이어도 번역자나 개정판에 따라 내용이 다를 수 있어요. 한 번 읽을 책이라면 도서관 소장 여부부터 확인하고, 주문한다면 종이책과 전자책 중 실제 읽을 형식을 먼저 고르세요."),
}
NAV = {"": "인기 랭킹", "guide.html": "구매 가이드", "market-notes.html": "가격·순위 분석",
       "about.html": "서비스·데이터 출처", "privacy.html": "개인정보처리방침"}
OUTPUT = {}


def data(name):
    return json.loads((ROOT / f"data/{name}.json").read_text())


def money(p):
    return f"{p['price']:,}원" if p.get("price", 0) > 0 else "가격 정보 없음"


def link(path, title):
    return f'<a href="{escape(BASE + path)}">{escape(title)}</a>'


def source(url, title):
    return f'<a href="{https_href(url)}" rel="noreferrer">{escape(title)}</a>'


def app_url(key, tab, product=None):
    params = {"m": key, "t": tab}
    if product:
        params["p"] = product
    return escape("./#" + urlencode(params))


def page(path, title, description, content, *, ranking=False):
    canonical = BASE + path
    nav = " ".join(link(url, label) for url, label in NAV.items() if url != path)
    extra_css = '\n  <link rel="stylesheet" href="./rankings.css">' if ranking else ""
    body_class = ' class="mall-ranking"' if ranking else ""
    heading = "" if ranking else f"\n    <h1>{escape(title)}</h1>"
    OUTPUT[path] = f"""<!doctype html>
<html lang="ko">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{escape(title)} | 랭킹킹</title>
  <meta name="description" content="{escape(description)}">
  <meta property="og:title" content="{escape(title)} | 랭킹킹">
  <meta property="og:description" content="{escape(description)}">
  <meta property="og:type" content="website">
  <meta property="og:url" content="{canonical}">
  <link rel="canonical" href="{canonical}">
  <link rel="stylesheet" href="{BASE}editorial.css">{extra_css}
</head>
<body{body_class}>
  <header>{link("", "← 랭킹킹 홈")}</header>
  <main>{heading}
    {content}
  </main>
  <footer><nav aria-label="랭킹킹 안내">{nav}</nav></footer>
</body>
</html>
"""


def mall_pages(index):
    for key, (title, tabs, tip) in MALLS.items():
        mall = data(key)
        meta = mall["meta"]
        sections = []
        jump_links = []
        for key_tab in tabs:
            tab = mall["tabs"][key_tab]
            rows = []
            for item in tab["items"][:10]:
                p = mall["products"][item["id"]]
                rank = int(item["rank"])
                url = app_url(key, key_tab, p["id"]).replace("./", BASE, 1)
                official = source(p["productUrl"], "판매처 보기") if p.get("productUrl") else ""
                row_class = "ranking-row is-leading" if rank <= 3 else "ranking-row"
                rows.append(
                    f'<li class="{row_class}" value="{rank}">'
                    f'<span class="ranking-number" aria-label="{rank}위">{rank}</span>'
                    f'<a class="ranking-name" href="{url}">{escape(p["name"])}</a>'
                    f'<div class="ranking-detail"><strong class="ranking-price">{money(p)}</strong>'
                    + (f'<div class="ranking-seller">{official}</div>' if official else "")
                    + '</div></li>'
                )
            jump_links.append(f'<a href="#{key_tab}">{escape(tab["label"])}</a>')
            app = app_url(key, key_tab).replace("./", BASE, 1)
            sections.append(
                f'<section class="ranking-section" id="{key_tab}">'
                f'<h2>{escape(tab["label"])} 상위 {len(rows)}개</h2>'
                f'<p class="ranking-basis">{escape(tab.get("basis") or meta["basis"])}</p>'
                f'<ol class="ranking-list" role="list">{"".join(rows)}</ol>'
                f'<p><a class="ranking-full" href="{app}">앱에서 전체 목록 보기 →</a></p></section>'
            )
        jump = f'<nav class="ranking-jump" aria-label="랭킹 목록 바로가기">{"".join(jump_links)}</nav>' if len(tabs) > 1 else ""
        page(f"malls/{key}.html", title, f'{title} 상위 상품과 관측 가격, 장바구니 비교 방법을 확인하세요.',
             f'<section class="ranking-hero"><h1>{escape(title)}</h1>'
             f'<p>관측 시각 <time datetime="{escape(meta["updatedAt"])}">{escape(meta["updatedLabel"])} KST</time></p>'
             f'<p>출처 {source(meta["sourceUrl"], title)} · 관측 당시 표시가</p>{jump}</section>'
             + "\n    ".join(sections)
             + f'<section><h2>구매 전에 볼 항목</h2><p>{tip}</p>'
             f'<p>{link("market-notes.html", "12월 8일 가격·순위 분석 보기")}</p></section>',
             ranking=True)
    mall_links = " · ".join(link(f"malls/{key}.html", title) for key, (title, _, _) in MALLS.items())
    body = []
    for mall in index["malls"]:
        if urlsplit(mall.get("sourceUrl") or "").scheme == "https":
            label = source(mall["sourceUrl"], mall["label"])
        else:
            label = escape(mall["label"])
        body.append(f'<li>{label} — {escape(mall["basis"])}</li>')
    page("about.html", "랭킹킹 소개와 데이터 출처", "랭킹킹의 몰별 원자료, 순위·가격 집계 기준과 오류 및 권리 문의 방법입니다.",
         """<p>랭킹킹은 여러 쇼핑몰에서 살 상품을 찾는 데 쓰는 독립 정보 서비스입니다. 주문, 결제, 배송과 반품은 상품을 판매하는 곳에서 처리합니다.</p>
    <section><h2>순위와 가격 읽는 법</h2>
      <p>몰별 화면에 표시된 순서는 각 목록의 기준을 따릅니다. 공식 판매 목록과 리뷰 수·평점 기준 목록, 차량의 월간 국내 도매 판매 대수를 각각 표시합니다. 리스트에 없던 상품과 직전 순위를 비교할 수 없는 상품은 순위 상승폭을 계산할 수 없습니다.</p>
      <p>가격은 같은 몰의 같은 상품 ID를 기준으로 기록합니다. 기록이 없는 날은 비교에서 제외합니다. 가격 변화는 관측한 표시가 기준이며 옵션, 회원 조건, 쿠폰, 배송비는 구매 화면에서 확인하세요.</p>

    </section>""" + f'<section><h2>몰별 랭킹 미리보기</h2><p>{mall_links}</p></section>'
         + """<section><h2>상품 자료 이용 안내</h2>
      <p>쇼핑몰 운영사나 판매자가 아닌 별도 서비스입니다. 쇼핑몰과 상품 이름은 출처 및 상품 식별을 위해 표시하며 제휴나 공식 인증을 뜻하지 않습니다. 출처 표시는 사진이나 상세 설명의 재사용 허가를 뜻하지 않습니다. 정적 몰별 미리보기에는 상품 사진 및 판매처의 상세 설명을 싣지 않습니다.</p>
    </section>""" + f'<section><h2>몰별 원자료와 순위 기준</h2><ul>{"".join(body)}</ul></section>'
         + """<section><h2>오류 정정·이미지 및 데이터 권리 문의</h2>
      <p>문제가 보이는 페이지 주소, 상품명 또는 상품 번호, 확인한 시각과 내용을 <a href="https://github.com/sw391011-png/terms-watch/issues">운영 문의 창구</a>에 남겨 주세요. 권리 관련 문의는 개인 연락처나 권리 증빙을 공개 글에 올리기 전에 비공개 제출 경로를 요청해 주세요.</p>
    </section>""")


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
    replace_block("HOME-BASIS", f'다이소몰 급상승 상위 {len(items)}개 · {escape(mall["meta"]["updatedLabel"])} KST · {source(tab["sourceUrl"], "공식 순위 출처")}')
    path = "sitemap.xml"
    ns = "http://www.sitemaps.org/schemas/sitemap/0.9"
    ET.register_namespace("", ns)
    root = ET.Element(f"{{{ns}}}urlset")
    for url in ("", "ott.html", "guide.html", "privacy.html", "seller.html", "daiso-storage.html",
                "market-notes.html", *[path for path in OUTPUT if path != "index.html"]):
        ET.SubElement(ET.SubElement(root, f"{{{ns}}}url"), f"{{{ns}}}loc").text = BASE + url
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
    mall_pages(index)
    home()
    for path, content in OUTPUT.items():
        file = ROOT / path
        if args.check:
            if not file.exists() or file.read_text() != content:
                parser.exit(1, f"Outdated snapshot: {path}\n")
        else:
            file.parent.mkdir(parents=True, exist_ok=True)
            file.write_text(content)
