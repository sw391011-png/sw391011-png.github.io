"""🏪 편의점 행사상품 랭킹 페이지 (cvs/) — build_static.py 가 매일 함께 만든다.

- data/cvs/{cu,gs25,seven,emart24}.json (편의점별 분리 저장)을 읽어
  `cvs/index.html` 한 장에 편의점별 탭(패널)으로 나눠 보여 준다.
- 판매량 순위는 편의점이 공개하지 않으므로, 공식 홈페이지의 행사 상품 목록에
  공개된 순서(이마트24는 공식 '인기순' 정렬)를 그대로 순위로 옮긴다.
  공개 목록이 없는 GS25는 가짜 순위를 넣지 않고 제외 사유를 적는다.
- 사진은 각 편의점 공식 페이지가 쓰는 이미지 주소 그대로. 세븐일레븐은
  robots.txt 가 /upload/ 를 막고 있어(Disallow: /upload/) 사진 없이 보여 준다.
"""
from html import escape
import json

CVS_DIR = "cvs"
BRAND_ORDER = ("cu", "gs25", "seven", "emart24")
BRAND_COLOR = {"cu": "#652d90", "gs25": "#0086dc", "seven": "#008061", "emart24": "#f36c21"}
EMOJI = {"cu": "🏪", "gs25": "🏪", "seven": "🏪", "emart24": "🏪"}
PROMO_CLASS = {"1+1": "p11", "2+1": "p21", "세일": "sale", "골라담기": "gola", "증정": "gift"}


def _won(n):
    try:
        return f"{int(n):,}원"
    except (TypeError, ValueError):
        return ""


def _load(bs):
    out = {}
    folder = bs.ROOT / "data" / "cvs"
    for key in BRAND_ORDER:
        path = folder / f"{key}.json"
        try:
            out[key] = json.loads(path.read_text())
        except (OSError, ValueError):
            out[key] = {"key": key, "label": key.upper(), "status": "missing", "total": 0, "items": [],
                        "statusNote": "자료를 아직 불러오지 못했습니다."}
    return out


def _thumb(bs, key, it):
    url = str(it.get("image") or "")
    if url.startswith("https://"):
        emoji = EMOJI.get(key, "🏪")
        return bs.thumb_html(url, it.get("name") or "상품", emoji=emoji, kind="rk-thumb--sm")
    # 사진이 없는 상품(세븐일레븐 robots 차단 포함)은 같은 크기의 자리표시로 둔다.
    return bs.thumb_html("", it.get("name") or "상품", emoji="7" if key == "seven" else EMOJI.get(key, "🏪"),
                         kind="rk-thumb--sm")


def _item_html(bs, key, it, show_photo=True):
    promo = str(it.get("promo") or "")
    pcls = PROMO_CLASS.get(promo, "other")
    tags = ""
    if "best" in (it.get("tags") or []):
        tags += ' <span class="cvs-tag best">BEST</span>'
    if "PB" in (it.get("tags") or []):
        tags += ' <span class="cvs-tag pb">PB</span>'
    if "NEW" in (it.get("tags") or []):
        tags += ' <span class="cvs-tag new">NEW</span>'
    photo = f'<span class="cvs-thumb">{_thumb(bs, key, it) if show_photo else _thumb(bs, key, it)}</span>'
    badge = f'<span class="cvs-promo {pcls}">{escape(promo)}</span>' if promo else ""
    name = escape(it.get("name") or "")
    price = escape(_won(it.get("price")))
    return (f'<li class="cvs-item" data-promo="{escape(promo)}" data-name="{escape(it.get("name") or "", quote=True)}">'
            f'<span class="cvs-rank">{int(it.get("rank") or 0)}</span>'
            f'{photo}'
            f'<div class="cvs-main"><span class="cvs-name">{name}{tags}</span>'
            f'<span class="cvs-meta">{badge} <b class="cvs-price">{price}</b></span></div></li>')


def _panel(bs, key, d, first=False):
    label = escape(str(d.get("label") or key))
    status = str(d.get("status") or "missing")
    total = int(d.get("total") or len(d.get("items") or []))
    items = d.get("items") or []
    promos = [p for p in (d.get("promos") or []) if p]
    head = (f'<div class="cvs-panel-head">'
            f'<h2>{label} 편의점 제품 랭킹 <small>{total}개</small></h2>'
            f'<p class="cvs-src"><b>출처</b> <a href="{escape(str(d.get("sourceUrl") or ""))}" rel="noreferrer" target="_blank" rel="noopener">{escape(str(d.get("source") or ""))}</a>'
            f' · <b>기준</b> {escape(str(d.get("updatedLabel") or ""))}</p>'
            f'<p class="ranking-basis">{escape(str(d.get("basis") or ""))}</p>'
            + (f'<p class="ranking-basis cvs-caution">⚠️ {escape(str(d.get("caution") or ""))}</p>' if d.get("caution") else "")
            + "".join(f'<p class="ranking-basis cvs-note">· {escape(str(n))}</p>' for n in (d.get("notes") or []))
            + '</div>')
    if status != "ok":
        note = escape(str(d.get("statusNote") or "이 편의점은 공식 목록을 제공하지 않아 제외했습니다."))
        return (f'<section class="cvs-panel" id="cvs-{key}" data-brand="{key}"'
                + ("" if first else " hidden")
                + f'><div class="cvs-empty"><h2>{label} 편의점 제품 랭킹 — 제외</h2><p>{note}</p>'
                + f'<p class="ranking-basis">공식 출처: <a href="{escape(str(d.get("sourceUrl") or ""))}" target="_blank" rel="noopener noreferrer">{escape(str(d.get("source") or ""))}</a> · {escape(str(d.get("updatedLabel") or ""))}</p></div></section>')
    chips = ['<button type="button" class="cvs-chip is-on" data-promo="all">전체 <i>' + str(len(items)) + '</i></button>']
    for p in promos:
        n = sum(1 for it in items if str(it.get("promo")) == p)
        if n:
            chips.append(f'<button type="button" class="cvs-chip" data-promo="{escape(p)}">{escape(p)} <i>{n}</i></button>')
    chips_html = '<div class="cvs-chips" role="group" aria-label="행사 종류로 거르기">' + "".join(chips) + "</div>"
    rows = "".join(_item_html(bs, key, it) for it in items)
    return (f'<section class="cvs-panel" id="cvs-{key}" data-brand="{key}"'
            + ("" if first else " hidden")
            + f'>{head}{chips_html}'
            f'<ol class="cvs-list" role="list">{rows}</ol>'
            f'<p class="cvs-empty-msg" hidden>이 행사 종류에 해당하는 상품이 없어요.</p>'
            f'<p class="ranking-links">{bs.link("cvs/#cvs-cu", "CU 랭킹")} · {bs.link("cvs/#cvs-seven", "세븐일레븐 랭킹")} · '
            f'{bs.link("cvs/#cvs-emart24", "이마트24 랭킹")} · {bs.link("total.html", "쇼핑몰 통합 랭킹 TOP 100")} · '
            f'{bs.link("weekly/", "이번 주 가격 내린 상품")}</p></section>')


def build(bs):
    """data/cvs/*.json → cvs/index.html. 사이트맵에 넣을 경로 목록을 돌려준다."""
    data = _load(bs)
    ordered = [data[k] for k in BRAND_ORDER if k in data]
    ok_brands = [d for d in ordered if d.get("status") == "ok"]
    total_items = sum(int(d.get("total") or len(d.get("items") or [])) for d in ok_brands)
    updated = max((str(d.get("updatedAt") or "") for d in ordered), default="")
    when = updated[:10] if updated else bs.kst_now().date().isoformat()
    when_label = next((str(d.get("updatedLabel") or "") for d in ok_brands), when)

    title = f"편의점 행사상품 랭킹 — CU·세븐일레븐·이마트24 1+1·2+1 제품 순위 | 랭킹킹"
    desc = (f"CU·세븐일레븐·이마트24 공식 홈페이지에 공개된 편의점별 행사상품(1+1·2+1) 목록을 편의점마다 따로 정리했습니다. "
            f"가격·사진·행사 구분과 기준일을 표시하고, 공식 웹 목록이 없는 GS25는 제외 사유를 밝힙니다. "
            f"판매량 순위가 아닌 공식 페이지 공개 순서입니다.")

    tabs = []
    for i, d in enumerate(ordered):
        key = d.get("key")
        cnt = int(d.get("total") or len(d.get("items") or []))
        state = "제외" if d.get("status") != "ok" else f"{cnt}개"
        tabs.append(f'<button type="button" class="cvs-tab{(" is-on" if i == 0 else "")}" role="tab" '
                    f'aria-selected="{"true" if i == 0 else "false"}" aria-controls="cvs-{key}" data-target="{key}" '
                    f'style="--brand:{BRAND_COLOR.get(key, "#333")}"><b>{escape(str(d.get("label") or key))}</b> <i>{escape(state)}</i></button>')

    summary = "".join(
        f'<span><b>{escape(str(d.get("label") or d.get("key")))}</b> {int(d.get("total") or 0)}개</span>'
        for d in ordered if d.get("status") == "ok")

    panels = "".join(_panel(bs, d.get("key"), d, first=(i == 0)) for i, d in enumerate(ordered))

    faq = [
        ("편의점 순위는 판매량 순인가요?",
         "아니요. 편의점 본사가 판매량·매출 순위를 공개하지 않아, 각 편의점 공식 홈페이지 행사 상품 목록에 공개된 순서"
         "(이마트24는 공식 '인기순' 정렬)를 그대로 순위로 씁니다. 판매량 순위가 아닙니다."),
        ("GS25는 왜 없나요?",
         "GS25는 2026년 9월부터 공식 홈페이지에서 행사 상품 목록을 내리고 '우리동네GS' 앱에서만 제공합니다. "
         "공식 웹 목록이 없어 가짜 순위를 넣지 않고 제외했습니다."),
        ("세븐일레븐 상품 사진은 왜 없나요?",
         "세븐일레븐 robots.txt가 /upload/ 이미지 수집을 막고 있어(Disallow: /upload/) 사진 없이 상품명·가격만 표시합니다."),
        ("가격과 행사는 언제 기준인가요?",
         f"각 편의점 공식 홈페이지를 확인한 {escape(when_label)} 기준입니다. 행사는 월 단위로 바뀌고 점포별 재고·가격이 다를 수 있습니다."),
        ("1+1·2+1은 어떻게 계산하나요?",
         "1+1은 2개를 1개 값에, 2+1은 3개를 2개 값에 사는 행사입니다. 계산대에서 같은 상품을 한 번에 계산해야 적용됩니다."),
    ]
    faq_html = ('<section class="ranking-section" id="cvs-faq"><h2>편의점 행사상품 랭킹 자주 묻는 질문</h2>'
                + "".join(f'<details><summary>{escape(q)}</summary><p>{escape(a)}</p></details>' for q, a in faq)
                + '</section>')

    ld_items = []
    for d in ok_brands:
        for it in (d.get("items") or [])[:30]:
            ld_items.append({
                "@type": "ListItem", "position": len(ld_items) + 1,
                "item": {"@type": "Product", "name": str(it.get("name") or ""),
                         "offers": {"@type": "Offer", "price": int(it.get("price") or 0), "priceCurrency": "KRW",
                                    "url": str(d.get("sourceUrl") or bs.BASE + "cvs/")},
                         **({"image": it["image"]} if str(it.get("image") or "").startswith("https://") else {})}})
    canonical = bs.BASE + "cvs/"
    jsonld = bs.ld_json({"@context": "https://schema.org", "@graph": [
        {"@type": "CollectionPage", "@id": canonical + "#page", "url": canonical,
         "name": "편의점 행사상품 랭킹", "description": desc, "inLanguage": "ko-KR",
         "dateModified": when, "isPartOf": bs.website_ref()},
        {"@type": "BreadcrumbList", "@id": canonical + "#breadcrumb", "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": bs.SITE, "item": bs.BASE},
            {"@type": "ListItem", "position": 2, "name": "편의점 행사상품 랭킹", "item": canonical}]},
        {"@type": "ItemList", "@id": canonical + "#items", "name": "편의점별 행사상품",
         "numberOfItems": total_items, "itemListElement": ld_items},
        {"@type": "FAQPage", "@id": canonical + "#faq", "mainEntity": [
            {"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in faq]},
    ]})

    content = (
        '<section class="ranking-hero"><h1>🏪 편의점 행사상품 랭킹 — 편의점별 제품 순위</h1>'
        f'<p><strong>CU·세븐일레븐·이마트24 공식 홈페이지 행사 상품을 편의점마다 따로 모았어요.</strong> '
        f'지금 <b>{len(ok_brands)}개 편의점 · {total_items}개 상품</b>을 볼 수 있고, 공식 웹 목록이 없는 GS25는 제외 사유를 밝혔습니다.</p>'
        '<p class="rk-stats">'
        + summary
        + f'<span>기준 <b>{escape(when_label)}</b></span></p>'
        '<p class="ranking-basis cvs-hero-note">편의점 본사는 판매량 순위를 공개하지 않습니다. 이 페이지의 순위는 각 편의점 공식 홈페이지 '
        '행사 상품 목록에 <b>공개된 순서</b>(이마트24는 공식 <b>인기순</b> 정렬)를 그대로 옮긴 것입니다. '
        '가짜 순위·타사 집계 복제는 넣지 않았어요.</p>'
        f'<p class="ranking-links">{bs.link("total.html", "쇼핑몰 통합 랭킹 TOP 100")} · '
        f'{bs.link("weekly/", "이번 주 가격 내린 상품")} · {bs.link("daiso-code/", "다이소 품번 검색")} · '
        f'{bs.link("guide.html", "구매 가이드")} · {bs.link("about.html", "데이터 출처")}</p></section>\n'
        f'<nav class="cvs-tabs" role="tablist" aria-label="편의점 고르기">{"".join(tabs)}</nav>\n'
        + panels
        + '<section class="ranking-section"><h2>이렇게 모았어요</h2>'
          '<p>각 편의점 공식 홈페이지의 이번 달 행사 상품(1+1·2+1 등) 목록을 편의점마다 따로 수집해 <code>data/cvs/</code>에 저장하고, '
          '그 순서를 순위로 그대로 보여 줍니다. 판매량·매출 순위가 아니며, 타사 사이트의 집계·조회수를 가져오지 않습니다.</p>'
          '<p>가격은 공식 페이지에 적힌 정상가(행사 전 표시가)이고, 1+1은 2개를 1개 값에, 2+1은 3개를 2개 값에 사는 조건입니다. '
          '점포별 재고·가격·행사 여부는 다를 수 있으니 방문 전 점포에 확인하세요.</p>'
          f'<p>{bs.link("cvs/", "편의점 랭킹 처음으로")} · {bs.link("malls/daiso.html", "다이소 인기순위")} · '
          f'{bs.link("compare/", "몰별 최저가 비교")} · {bs.link("coffee.html", "커피존 가격 비교")}</p></section>\n'
        + faq_html
        + '\n<script>\n(function(){'
          'var tabs=[].slice.call(document.querySelectorAll(".cvs-tab"));'
          'function show(key){tabs.forEach(function(t){var on=t.getAttribute("data-target")===key;'
          't.classList.toggle("is-on",on);t.setAttribute("aria-selected",on?"true":"false");});'
          'document.querySelectorAll(".cvs-panel").forEach(function(p){p.hidden=p.getAttribute("data-brand")!==key;});}'
          'tabs.forEach(function(t){t.addEventListener("click",function(){var k=t.getAttribute("data-target");show(k);'
          'try{history.replaceState(null,"","#cvs-"+k);}catch(e){}});});'
          'var h=(location.hash||"").replace("#cvs-","");if(h&&document.getElementById("cvs-"+h)){show(h);}'
          'document.querySelectorAll(".cvs-panel").forEach(function(p){'
          'var chips=[].slice.call(p.querySelectorAll(".cvs-chip"));'
          'chips.forEach(function(c){c.addEventListener("click",function(){var pr=c.getAttribute("data-promo");'
          'chips.forEach(function(x){x.classList.toggle("is-on",x===c);});'
          'var n=0;[].slice.call(p.querySelectorAll(".cvs-item")).forEach(function(it){'
          'var ok=(pr==="all"||it.getAttribute("data-promo")===pr);it.hidden=!ok;if(ok)n++;});'
          'var msg=p.querySelector(".cvs-empty-msg");if(msg)msg.hidden=n>0;});});});'
          '})();\n</script>'
    )

    bs.page(CVS_DIR + "/", title, desc, content, ranking=True, jsonld=jsonld)
    bs.LAST_MOD[CVS_DIR + "/"] = when
    return [CVS_DIR + "/"]
