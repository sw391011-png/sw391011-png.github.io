"""🔟 몰별 인기템 TOP 10 (top10/) — build_static.py 가 매일 함께 만든다.

"다이소 인기템", "올리브영 인기템" 같은 검색은 같은 형식의 'TOP 10 정리 글'이 1면을 차지한다.
같은 주소(top10/daiso.html, top10/oliveyoung.html)를 매일 최신 랭킹으로 다시 써서, 북마크해 두고 다시 올 이유를 만든다.

몰 랭킹 페이지(malls/*.html, TOP 30 목록)와 겹치지 않게, 10개만 골라 상품마다 더 자세히 쓴다.
- 다이소: 주간 판매 랭킹 TOP 10. 상품마다 무엇에 쓰는지·쓰는 팁(수집 자료의 설명), 평점·리뷰 수·구매 수,
  최근 7일 가격 변화(가격 기록), 분류 요약.
- 올리브영: 판매 랭킹 TOP 10. 브랜드·분류, 정가와 할인율, 7일 전 순위와 비교(순위 기록), 최근 7일 가격 변화,
  브랜드·분류 요약.
값은 모두 수집한 자료 그대로이고, 기록이 모자라면 그 줄을 쓰지 않는다(지어내지 않음).

build_static 을 다시 import 하지 않으려고 모듈 자체(bs)를 인자로 받는다(build_gift 와 같은 이유).
"""
from collections import Counter
from datetime import date, timedelta
from html import escape

TOP10_DIR = "top10"
TOP_N = 10

# 몰 키 -> (탭, 쓰는 몰 이름, 제목 앞말, 순위 기준 설명, 순위 기록을 견줄 수 있는지)
# 다이소 순위 기록(data/rank-history)은 급상승·일간·주간 탭 중 가장 높은 순위라 주간 순위와 견주지 않는다.
TOP10_MALLS = {
    "daiso": dict(tab="weekly", name="다이소", basis="다이소몰 공식 주간 판매 랭킹", rank_compare=False,
                  title="다이소 인기템 TOP 10 — 이번 주 많이 산 상품 ({date}) | 랭킹킹",
                  desc=("다이소몰 공식 주간 판매 랭킹 1~10위를 매일 같은 주소에 정리합니다. 상품마다 무엇에 쓰는지와 "
                        "쓰는 팁, 평점·리뷰 수, 최근 7일 가격 변화를 함께 적어 매장에 가기 전에 한 번에 확인할 수 있어요."),
                  tip=("다이소는 같은 상품도 매장마다 재고가 다릅니다. 품번(상품 페이지의 숫자)을 적어 가거나 다이소몰 앱에서 "
                       "매장 재고를 확인하고 가면 헛걸음을 줄일 수 있어요.")),
    "oliveyoung": dict(tab="selling", name="올리브영", basis="올리브영 공식 판매 랭킹", rank_compare=True,
                       title="올리브영 인기템 TOP 10 — 지금 많이 사는 화장품 ({date}) | 랭킹킹",
                       desc=("올리브영 공식 판매 랭킹 1~10위를 매일 같은 주소에 정리합니다. 상품마다 브랜드·분류, 정가와 할인율, "
                             "7일 전 순위와 최근 7일 가격 변화를 함께 적어 할인할 때 사도 되는지 판단하기 쉽게 했어요."),
                       tip=("올리브영 할인율은 정가 대비라, 정가가 높게 잡힌 기획세트는 할인율이 커 보일 수 있어요. 상품 페이지의 "
                            "가격 기록에서 평소 판매가와 비교하고, 기획세트는 증정품 구성까지 확인하세요.")),
}

TOP10_DONE = {}          # 경로 -> {"count": n}
# 수집 자료에 들어 있는 상투적인 문구(상품마다 같은 말)는 페이지에 쓰지 않는다.
GENERIC = ("상품 상세 정보는 공식몰 페이지에서 확인하세요", "일상에서 쓰는 상품")


def page_path(key):
    return f"{TOP10_DIR}/{key}.html"


def mall_link(bs, key):
    """몰 랭킹 페이지에 붙는 한 줄. TOP 10 페이지가 있는 몰만."""
    cfg = TOP10_MALLS.get(key)
    if not cfg:
        return ""
    return (f'<p class="ranking-links"><strong>{bs.link(page_path(key), f"🔟 {cfg["name"]} 인기템 TOP 10 자세히 보기")}</strong>'
            f' — 상품마다 쓰임새·가격 변화를 정리했어요</p>')


def _price_change(bs, key, pid, today):
    """최근 7일(오늘 포함 8일 창) 가격 기록의 처음과 끝. 기록이 2일 미만이면 None."""
    obs = bs.price_obs(key, pid)
    if not obs:
        return None
    start = (today - timedelta(days=7)).isoformat()
    win = [(d, v) for d, v in obs if d >= start]
    if len(win) < 2:
        return None
    (d0, v0), (d1, v1) = win[0], win[-1]
    return {"from": v0, "to": v1, "from_day": d0, "to_day": d1, "days": len(win),
            "lo": min(v for _, v in win), "hi": max(v for _, v in win)}


def _price_text(pc):
    if not pc:
        return ""
    md = lambda d: f"{int(d[5:7])}월 {int(d[8:10])}일"
    if pc["from"] == pc["to"] and pc["lo"] == pc["hi"]:
        return f'최근 {pc["days"]}일 기록 동안 가격 변화 없음({pc["to"]:,}원)'
    if pc["from"] == pc["to"]:
        return f'최근 {pc["days"]}일 동안 {pc["lo"]:,}~{pc["hi"]:,}원 사이를 오갔고 지금은 {md(pc["from_day"])}과 같은 값'
    diff = pc["to"] - pc["from"]
    word = "내림" if diff < 0 else "오름"
    return f'{md(pc["from_day"])} {pc["from"]:,}원 → {md(pc["to_day"])} {pc["to"]:,}원({abs(diff):,}원 {word})'


def _rank_7d(bs, key, pid, today):
    """순위 기록에서 7일 전 순위.

    (순위, 날짜) — 그날 순위에 있었음 / ("out", 날짜) — 그날 기록은 있지만 순위 밖 /
    None — 7일 전까지 거슬러 갈 기록이 없음(판단하지 않는다).
    """
    hist = bs.rank_history(key)
    target = (today - timedelta(days=7)).isoformat()
    past = sorted(d for d in (hist.get("days") or []) if d <= target)
    if not past:
        return None
    day = past[-1]
    ranks = (hist.get("ranks") or {}).get(str(pid)) or {}
    return (ranks[day], day) if day in ranks else ("out", day)


def _items(bs, key, cfg):
    try:
        mall = bs.data(key)
    except (OSError, ValueError):
        return [], {}
    tab = (mall.get("tabs") or {}).get(cfg["tab"]) or {}
    out = []
    for it in (tab.get("items") or [])[:TOP_N * 2]:
        p = (mall.get("products") or {}).get(str(it.get("id")))
        if not p or bs.num(p.get("price")) <= 0:
            continue
        out.append({"m": key, "ml": mall.get("label") or cfg["name"], "id": str(it["id"]), "p": p, "it": it,
                    "tabKey": cfg["tab"], "tabLabel": tab.get("label") or cfg["tab"], "rank": bs.num(it.get("rank"))})
        if len(out) >= TOP_N:
            break
    return out, mall


def _row(bs, x, cfg, item_index, today):
    p, key = x["p"], x["m"]
    item_path = item_index.get((key, x["id"]))
    href = bs.site_url(item_path) if item_path else bs.app_url(key, x["tabKey"], x["id"])
    facts = []
    cat = p.get("categoryText") or ""
    if p.get("brand") and key != "daiso":
        facts.append(("브랜드·분류", f'{p["brand"]} · {cat}' if cat else p["brand"]))
    elif cat:
        facts.append(("분류", cat))
    price = bs.num(p.get("price"))
    base = bs.num(p.get("basePrice"))
    if base > price and p.get("discountRate"):
        facts.append(("가격", f'{price:,}원 (정가 {base:,}원에서 {bs.num(p.get("discountRate"))}% 할인)'))
    else:
        facts.append(("가격", f"{price:,}원"))
    stats = p.get("stats") or {}
    rating, reviews = p.get("rating") or stats.get("rating"), bs.num(p.get("reviews") or stats.get("reviews"))
    if rating and reviews:
        line = f"평점 {rating} · 리뷰 {reviews:,}개"
        if stats.get("purchaseLabel"):
            line += f' · 구매 {stats["purchaseLabel"]}'
        facts.append(("후기", line))
    if cfg["rank_compare"]:
        r7 = _rank_7d(bs, key, x["id"], today)
        if r7:
            r, d = r7
            when = f'{int(d[5:7])}월 {int(d[8:10])}일'
            if r == "out":
                facts.append(("순위 변화", f"{when}에는 판매 랭킹 100위 안에 없었어요(이번 주 새로 오름)"))
            else:
                move = "그대로" if r == x["rank"] else (f"{r - x['rank']}계단 오름" if r > x["rank"] else f"{x['rank'] - r}계단 내림")
                facts.append(("순위 변화", f'{when} {r}위 → 오늘 {x["rank"]}위({move})'))
    pt = _price_text(_price_change(bs, key, x["id"], today))
    if pt:
        facts.append(("7일 가격", pt))
    # 쓰임새·팁은 상품마다 손으로 다듬은 다이소 자료만 쓴다(다른 몰은 분류마다 같은 문구라 상품과 안 맞을 때가 있다).
    if key == "daiso":
        use = str(p.get("use") or "").strip()
        if use and not any(g in use for g in GENERIC):
            facts.append(("쓰임새", use))
        tips = [t for t in (p.get("tips") or []) if t and not any(g in t for g in GENERIC)]
        if tips:
            facts.append(("쓰는 팁", tips[0]))
    links = []
    if p.get("productUrl"):
        try:
            links.append(bs.source(p["productUrl"], f'{cfg["name"]} 공식 상품'))
        except ValueError:
            pass
    if item_path:
        links.append(bs.link(item_path, "가격·순위 기록"))
    summary = str(p.get("summary") or "").strip()
    lead = f'<p class="ranking-basis">{escape(summary)}</p>' if summary and key == "daiso" else ""
    dl = "".join(f"<dt>{escape(k)}</dt><dd>{escape(v)}</dd>" for k, v in facts)
    return (
        f'<li class="top10-item" id="top{x["rank"]}"><h3><span class="top10-rank">{x["rank"]}위</span> '
        f'<a href="{escape(href) if item_path else href}">{escape(p["name"])}</a></h3>'
        + bs.thumb_html(p.get("image"), p["name"], emoji=bs.mall_badge(key), kind="rk-thumb--card", rank=str(x["rank"]))
        + lead + f'<dl class="top10-facts">{dl}</dl>'
        + (f'<p class="ranking-links">{" · ".join(links)}</p>' if links else "") + "</li>")


def _summary(cfg, key, items):
    """10개를 한 문단으로 — 분류(또는 브랜드) 쏠림, 가격대. 수집값으로만 센다."""
    prices = [x["p"]["price"] for x in items]
    if key == "daiso":
        cats = Counter((x["p"].get("category") or {}).get("middle") or "기타" for x in items)
    else:
        cats = Counter((x["p"].get("category") or {}).get("large") or "기타" for x in items)
    top = [f"{c} {n}개" for c, n in cats.most_common(3)]
    text = (f'이번 {len(items)}개는 {", ".join(top)} 순으로 많고, 가격은 {min(prices):,}원부터 {max(prices):,}원까지예요. ')
    if key == "oliveyoung":
        brands = Counter(x["p"].get("brand") or "" for x in items if x["p"].get("brand"))
        dup = [f"{b} {n}개" for b, n in brands.most_common() if n >= 2]
        if dup:
            text += f'한 브랜드에서 여러 개 오른 곳은 {", ".join(dup)}예요. '
        disc = [bs_num(x["p"].get("discountRate")) for x in items if x["p"].get("discountRate")]
        if disc:
            text += f'10개 중 {len(disc)}개가 할인 중이고 표시 할인율은 {min(disc)}~{max(disc)}%예요.'
    else:
        under = sum(1 for v in prices if v <= 1000)
        if under:
            text += f"10개 중 {under}개가 1,000원 이하예요."
    return text


def bs_num(v):
    try:
        return int(v or 0)
    except (TypeError, ValueError):
        return 0


def _page(bs, key, cfg, item_index, when, today):
    items, _ = _items(bs, key, cfg)
    if len(items) < TOP_N:
        return None
    path = page_path(key)
    canonical = bs.site_url(path)
    rows = "".join(_row(bs, x, cfg, item_index, today) for x in items)
    others = " · ".join(bs.link(page_path(k), f'{c["name"]} 인기템 TOP 10') for k, c in TOP10_MALLS.items() if k != key)
    content = (
        f'<section class="ranking-hero"><h1>🔟 {escape(cfg["name"])} 인기템 TOP 10'
        f' — {escape(when)} 기준</h1>'
        f'<p>{escape(cfg["desc"])}</p>'
        f'<p>순위 기준: {escape(cfg["basis"])} · 매일 아침 갱신, 주소는 그대로예요. 즐겨찾기해 두면 언제든 최신 10개를 볼 수 있어요.</p>'
        f'<p class="ranking-basis">{escape(_summary(cfg, key, items))}</p>'
        f'<p class="ranking-links">{bs.link(f"malls/{key}.html", f"{cfg["name"]} 랭킹 TOP 30 전체")} · '
        f'{bs.link("drops/", "오늘 가격 내린 상품")} · {bs.link("weekly/", "이번 주 가격 내린 상품")} · {others}</p></section>'
        f'<section class="ranking-section"><h2>{escape(cfg["name"])} 인기템 1~10위</h2>'
        f'<ol class="top10-list" role="list">{rows}</ol></section>'
        f'<section><h2>살 때 확인할 것</h2><p>{escape(cfg["tip"])}</p>'
        '<p>가격은 각 몰 랭킹에 표시된 값이며 쿠폰·카드 할인·배송비는 반영하지 않았습니다. 7일 가격은 랭킹킹이 매일 '
        '기록한 값이고, 기록이 이틀이 안 되는 상품은 적지 않았어요.</p>'
        f'<p>{bs.link("guide.html", "랭킹킹 구매 가이드")} · {bs.link("total.html", "19개 쇼핑몰 통합 랭킹 TOP 100")}</p></section>'
        '<style>.top10-list{list-style:none;padding:0;margin:0;display:grid;gap:1.2rem}'
        '.top10-item{border:1px solid #e6e9f2;border-radius:12px;padding:1rem;display:grid;gap:.4rem}'
        '.top10-item h3{margin:0;font-size:1.05rem;line-height:1.4}.top10-item h3 a{color:inherit}'
        '.top10-rank{display:inline-block;min-width:2.6em;color:#2548bb}'
        '.top10-item .rk-thumb{width:96px;height:96px}'
        '.top10-facts{display:grid;grid-template-columns:max-content 1fr;gap:.25rem .8rem;margin:0;font-size:.93rem}'
        '.top10-facts dt{color:#5b6070}.top10-facts dd{margin:0}</style>'
    )
    title = cfg["title"].format(date=when)
    bs.page(path, title, cfg["desc"], content, ranking=True, jsonld=bs.ld_json({
        "@context": "https://schema.org",
        "@graph": [
            {"@type": "CollectionPage", "@id": canonical + "#page", "url": canonical,
             "name": f'{cfg["name"]} 인기템 TOP 10', "description": cfg["desc"], "inLanguage": "ko-KR",
             "isPartOf": bs.website_ref()},
            {"@type": "BreadcrumbList", "@id": canonical + "#breadcrumb", "itemListElement": [
                {"@type": "ListItem", "position": 1, "name": bs.SITE, "item": bs.BASE},
                {"@type": "ListItem", "position": 2, "name": f'{cfg["name"]} 랭킹', "item": bs.site_url(f"malls/{key}.html")},
                {"@type": "ListItem", "position": 3, "name": f'{cfg["name"]} 인기템 TOP 10', "item": canonical}]},
            {"@type": "ItemList", "@id": canonical + "#top10", "name": f'{cfg["name"]} 인기템 TOP 10',
             "numberOfItems": len(items),
             "itemListElement": [{"@type": "ListItem", "position": x["rank"],
                                  "item": bs.product_node(x["p"], canonical)} for x in items]},
        ],
    }))
    bs.LAST_MOD[path] = today.isoformat()
    TOP10_DONE[path] = {"count": len(items)}
    return path


def build(bs):
    """몰별 TOP 10 페이지를 만들고 사이트맵에 넣을 경로 목록을 돌려준다."""
    TOP10_DONE.clear()
    try:
        when = bs.date_label(bs.data("index")["updatedAt"])
    except (OSError, ValueError, KeyError):
        when = ""
    today = bs.kst_now().date()
    item_index = {(m["m"], m["id"]): m["path"] for m in bs.ITEM_MADE}
    made = []
    for key, cfg in TOP10_MALLS.items():
        path = _page(bs, key, cfg, item_index, when, today)
        if path:
            made.append(path)
    return made
