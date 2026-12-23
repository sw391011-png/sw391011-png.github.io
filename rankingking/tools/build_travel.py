"""🇰🇷 관광지 랭킹 페이지 (travel/) — data/travel/visit.json 이 있을 때만 만든다.

- data/travel/visit.json 은 collect_tour.py 가 공공데이터포털 OpenAPI(한국관광공사
  빅데이터 지역별 방문자수, data.go.kr 15101972)로 만든 실제 값만 쓴다.
- 키가 아직 없으면 파일이 없으므로 페이지도 만들지 않는다(빈·추정 페이지 금지).
- 페이지가 만들어지면 build_static 이 사이트맵과 홈 목록에 자동으로 넣는다.
"""
from html import escape
import json
from pathlib import Path

TRAVEL_DIR = "travel"


def _won(n):
    return f"{int(n):,}"


def build(bs):
    path_in = bs.ROOT / "data" / "travel" / "visit.json"
    try:
        d = json.loads(path_in.read_text())
    except (OSError, ValueError):
        return {}
    metro = d.get("metro") or []
    local = d.get("local") or []
    if not metro and not local:
        return {}
    when = str(d.get("updatedAt") or "")[:10]
    metro_day, local_day = str(d.get("metroDay") or ""), str(d.get("localDay") or "")

    def fmt_day(y):
        return f"{y[4:6]}월 {y[6:8]}일" if len(y) == 8 else y

    def rows_html(rows, start=21):
        out = []
        for x in rows[:60]:
            r = int(x.get("rank") or 0)
            if r > start:
                break
            reg = escape(str(x.get("name") or ""))
            area = escape(str(x.get("areaNm") or ""))
            out.append(f'<li class="cvs-item"><span class="cvs-rank">{r}</span>'
                       f'<div class="cvs-main"><span class="cvs-name">{area} {reg}</span>'
                       f'<span class="cvs-meta"><b class="cvs-price">{_won(x.get("touNum") or 0)}명</b> '
                       f'<span class="cvs-promo other">외지인 방문</span></span></div></li>')
        return "".join(out)

    title = (f"국내 관광지 랭킹 — 지역별 외지인 방문자 수 순위 ({fmt_day(metro_day or local_day)} 기준) | 랭킹킹")
    desc = ("한국관광공사 이동통신 빅데이터(공공데이터포털 OpenAPI)로 지역별 외지인 방문자 수 상위 지역을 "
            "광역·기초지자체로 나눠 정리했습니다. 방문자는 일자별 순방문자 수라 관광객 수와 다를 수 있습니다.")
    content = (
        '<section class="ranking-hero"><h1>🇰🇷 국내 관광지 랭킹 — 지역별 외지인 방문자 순위</h1>'
        f'<p>한국관광공사 이동통신 빅데이터로 <b>{escape(fmt_day(metro_day or local_day))}</b> 기준 외지인 방문자 수가 많은 지역을 정리했습니다.</p>'
        f'<p class="ranking-basis cvs-hero-note">출처: {bs.link("about.html", "공공데이터포털 OpenAPI")} · '
        '방문자는 관광객과 같은 개념이 아니며, 일자별 순방문자 수라 2박 3일 체류도 3명으로 집계됩니다.</p>'
        f'<p class="ranking-links">{bs.link("cvs/", "편의점 랭킹")} · {bs.link("total.html", "쇼핑몰 통합 랭킹")}</p></section>'
        f'<section class="ranking-section"><h2>광역지자체 방문자 순위 <small>{escape(fmt_day(metro_day))} 기준</small></h2>'
        f'<p class="ranking-basis">외지인 기준 · 이동통신 순방문자 수</p>'
        f'<ol class="cvs-list" role="list">{rows_html(metro)}</ol></section>'
        + (f'<section class="ranking-section"><h2>기초지자체 방문자 순위 <small>{escape(fmt_day(local_day))} 기준</small></h2>'
           f'<p class="ranking-basis">외지인 기준 · 이동통신 순방문자 수 · 시군구</p>'
           f'<ol class="cvs-list" role="list">{rows_html(local)}</ol></section>' if local else "")
        + '<section class="ranking-section"><h2>데이터 출처와 한계</h2>'
          '<p>한국관광공사_빅데이터_지역별 방문자수_GW(공공데이터포털 15101972)를 이용허락범위(제한 없음) 안에서 '
          '공식 OpenAPI로 받아 정리했습니다. 방문자는 거주·통근·통학 같은 일상생활권을 벗어나 관광 등 목적으로 머문 사람으로, '
          '정확한 방문 목적을 알 수 없는 데이터 특성이 있어 관광객 수와 동일하지 않습니다.</p>'
          f'<p>{bs.link("about.html", "랭킹킹 데이터 출처")} · {bs.link("guide.html", "구매 가이드")}</p></section>'
    )
    canonical = bs.BASE + "travel/"
    jsonld = bs.ld_json({"@context": "https://schema.org", "@graph": [
        {"@type": "CollectionPage", "@id": canonical + "#page", "url": canonical, "name": "국내 관광지 랭킹",
         "description": desc, "inLanguage": "ko-KR", "dateModified": when, "isPartOf": bs.website_ref()},
        {"@type": "BreadcrumbList", "@id": canonical + "#breadcrumb", "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": bs.SITE, "item": bs.BASE},
            {"@type": "ListItem", "position": 2, "name": "관광지 랭킹", "item": canonical}]},
        {"@type": "ItemList", "@id": canonical + "#items", "name": "지역별 외지인 방문자 순위",
         "numberOfItems": min(30, len(metro)),
         "itemListElement": [{"@type": "ListItem", "position": i, "name": f"{x.get('areaNm','')} {x.get('name','')}".strip()}
                             for i, x in enumerate(metro[:30], 1)]},
    ]})
    bs.page(TRAVEL_DIR + "/", title, desc, content, ranking=True, jsonld=jsonld)
    bs.LAST_MOD[TRAVEL_DIR + "/"] = when
    return {"path": TRAVEL_DIR + "/", "metro": len(metro), "local": len(local)}
