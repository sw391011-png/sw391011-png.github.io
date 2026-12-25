"""📉 오늘 가격 내린 상품 (drops/) — build_static.py 가 매일 함께 만든다.

같은 주소(drops/index.html)를 매일 다시 써서 '오늘 어제보다 싸진 랭킹 상품'을 모은다. 핫딜 모음처럼 매일 올 이유를 만든다.
주간 변동(weekly/)이 7일 단위라면, 이 페이지는 하루 단위다.

규칙(지어내지 않음):
- data/price-history/{몰}.json 의 마지막 두 관측일을 견준다. 두 날 모두 값이 있는 상품만.
- 지금 몰 랭킹에 올라 있는 상품만(순위가 없는 옛 상품은 뺀다).
- 3% 이상이면서 100원 이상 내린 상품. 50%를 넘게 내린 값은 옵션·묶음이 바뀐 경우가 많아 뺀다(weekly 와 같은 기준).
- 마켓플레이스(네이버·알리익스프레스)는 판매자마다 이름·가격이 달라 뺀다. 자동차는 가격이 없다.
- 한 몰이 행사로 한꺼번에 내리면 목록을 다 차지하므로 몰마다 최대 5개, 전체 30개까지. 몰별로 몇 개가 내렸는지는 따로 센다.
- 상품이 5개보다 적은 날은 검색에 내보내지 않는다(noindex).

build_static 을 다시 import 하지 않으려고 모듈 자체(bs)를 인자로 받는다(build_gift 와 같은 이유).
"""
from collections import Counter
from datetime import date
from html import escape
import re

DROPS_DIR = "drops"
PATH = f"{DROPS_DIR}/"
SKIP_MALLS = ("naver", "aliexpress", "kia", "hyundai")
MIN_PCT, MIN_WON, MAX_PCT = 0.03, 100, 0.5
PER_MALL, LIMIT, MIN_INDEXABLE = 5, 30, 5
LOW_MIN_DAYS = 7         # '기록 중 최저'는 기록이 7일 이상일 때만 붙인다

DROPS_DONE = {}


def _md(d):
    return f"{int(d[5:7])}월 {int(d[8:10])}일"


def _ranked(bs, key):
    """지금 몰 랭킹에 있는 상품: id -> (가장 앞선 순위, 탭 키, 탭 이름)."""
    try:
        mall = bs.data(key)
    except (OSError, ValueError):
        return {}, {}
    out = {}
    for tk, tab in (mall.get("tabs") or {}).items():
        for it in tab.get("items") or []:
            pid, rank = str(it.get("id")), bs.num(it.get("rank"))
            if rank > 0 and (pid not in out or rank < out[pid][0]):
                out[pid] = (rank, tk, tab.get("label") or tk)
    return out, mall


def collect(bs):
    rows, per_mall, last_day = [], Counter(), ""
    for key in bs.MALLS:
        if key in SKIP_MALLS:
            continue
        ranked, mall = _ranked(bs, key)
        if not ranked:
            continue
        for pid, (rank, tk, tl) in ranked.items():
            p = (mall.get("products") or {}).get(pid)
            if not p or p.get("type") == "vehicle":
                continue
            obs = bs.price_obs(key, pid)
            if len(obs) < 2:
                continue
            (d0, v0), (d1, v1) = obs[-2], obs[-1]
            # 바로 전날 기록과만 견준다(며칠 비었다가 다시 잡힌 값은 '어제보다'가 아니다).
            if (date.fromisoformat(d1) - date.fromisoformat(d0)).days != 1:
                continue
            drop = v0 - v1
            if drop < MIN_WON or not (MIN_PCT <= drop / v0 <= MAX_PCT):
                continue
            # 화면 가격이 마지막 기록과 다르면(오늘 기록이 아직 없음) 쓰지 않는다.
            if bs.num(p.get("price")) != v1:
                continue
            last_day = max(last_day, d1)
            low = len(obs) >= LOW_MIN_DAYS and v1 <= min(v for _, v in obs)
            rows.append({"m": key, "ml": mall.get("label") or key, "id": pid, "p": p, "rank": rank,
                         "tabKey": tk, "tabLabel": tl, "from": v0, "to": v1, "d0": d0, "d1": d1,
                         "pct": drop / v0, "days": len(obs), "low": low})
            per_mall[key] += 1
    # 최신 관측일이 아닌 날의 비교(그 몰 수집이 하루 밀린 경우)는 '오늘'이 아니므로 뺀다.
    rows = [r for r in rows if r["d1"] == last_day]
    per_mall = Counter(r["m"] for r in rows)
    rows.sort(key=lambda r: (-r["pct"], r["rank"]))
    picked, cnt, names = [], Counter(), set()
    for r in rows:
        # 색상·사이즈만 다른 같은 상품(이름이 같음)은 한 번만
        name = re.sub(r"\s+", "", r["p"]["name"])
        if cnt[r["m"]] >= PER_MALL or name in names:
            continue
        names.add(name)
        cnt[r["m"]] += 1
        picked.append(r)
        if len(picked) >= LIMIT:
            break
    return picked, per_mall, last_day, len(rows)


def _row(bs, r, item_index):
    p = r["p"]
    item_path = item_index.get((r["m"], r["id"]))
    href = escape(bs.site_url(item_path)) if item_path else bs.app_url(r["m"], r["tabKey"], r["id"])
    facts = [
        ("가격", f'{_md(r["d0"])} {r["from"]:,}원 → {_md(r["d1"])} {r["to"]:,}원 ({r["from"] - r["to"]:,}원, {round(r["pct"] * 100)}% 내림)'),
        ("몰 순위", f'{r["ml"]} {r["tabLabel"]} {r["rank"]}위'),
        ("가격 기록", f'{r["days"]}일 기록' + (" · 기록 중 가장 싼 값" if r["low"] else "")),
    ]
    cat = str(p.get("categoryText") or "")
    # 몰 이름·탭 이름만 들어 있는 분류('탑텐 주간 랭킹 · 공용')는 쓰지 않는다.
    if cat and "랭킹" not in cat and cat != r["ml"]:
        facts.insert(1, ("분류", cat))
    links = []
    if p.get("productUrl"):
        try:
            links.append(bs.source(p["productUrl"], f'{r["ml"]} 공식 상품'))
        except ValueError:
            pass
    if item_path:
        links.append(bs.link(item_path, "가격·순위 기록"))
    dl = "".join(f"<dt>{escape(k)}</dt><dd>{escape(v)}</dd>" for k, v in facts)
    badge = '<span class="drops-low">기록 중 최저</span> ' if r["low"] else ""
    return (f'<li class="drops-item"><h3>{badge}<a href="{href}">{escape(p["name"])}</a></h3>'
            + bs.thumb_html(p.get("image"), p["name"], emoji=bs.mall_badge(r["m"]), kind="rk-thumb--card")
            + f'<dl class="drops-facts">{dl}</dl>'
            + (f'<p class="ranking-links">{" · ".join(links)}</p>' if links else "") + "</li>")


def build(bs):
    """drops/index.html 을 만들고 사이트맵에 넣을 경로 목록(색인할 때만)을 돌려준다."""
    DROPS_DONE.clear()
    item_index = {(m["m"], m["id"]): m["path"] for m in bs.ITEM_MADE}
    picked, per_mall, last_day, total = collect(bs)
    when = _md(last_day) if last_day else ""
    indexed = len(picked) >= MIN_INDEXABLE
    canonical = bs.site_url(PATH)
    labels = {}
    for key in per_mall:
        try:
            labels[key] = bs.data(key).get("label") or key
        except (OSError, ValueError):
            labels[key] = key
    mall_line = ", ".join(f"{labels[k]} {n}개" for k, n in per_mall.most_common())
    lows = sum(1 for r in picked if r["low"])
    if picked:
        prev = _md(picked[0]["d0"])
        summary = (f"{prev}보다 {when}에 3% 이상 내린 랭킹 상품은 모두 {total}개예요({mall_line}). "
                   f"그중 내림 폭이 큰 순으로 몰마다 {PER_MALL}개까지 {len(picked)}개를 골랐고, "
                   + (f"{lows}개는 랭킹킹 기록 중 가장 싼 값이에요." if lows else "기록 중 최저가가 된 상품은 없어요."))
    else:
        summary = "오늘은 어제보다 3% 이상 내린 랭킹 상품이 없어요. 주간 변동에서 7일 동안 내린 상품을 볼 수 있어요."
    rows = "".join(_row(bs, r, item_index) for r in picked)
    title = f"오늘 가격 내린 상품 — 쇼핑몰 랭킹 상품 어제보다 싸진 것 모음 ({when}) | 랭킹킹"
    desc = ("다이소·올리브영·컬리·이마트·무신사 등 쇼핑몰 랭킹에 오른 상품 가운데 어제보다 가격이 내린 상품을 매일 같은 주소에 "
            "모읍니다. 내림 폭, 몰 순위, 기록 중 최저가 여부를 함께 보여 줘요.")
    content = (
        f'<section class="ranking-hero"><h1>📉 오늘 가격 내린 상품 — {escape(when)}</h1>'
        f'<p>{escape(desc)}</p>'
        f'<p class="ranking-basis">{escape(summary)}</p>'
        '<p>랭킹킹이 매일 아침 기록한 판매가를 어제 값과 견줬어요. 3% 이상이면서 100원 이상 내린 상품만 담고, 50%를 넘게 내린 '
        '값은 옵션·묶음이 바뀐 경우가 많아 뺐어요. 네이버·알리익스프레스처럼 판매자마다 가격이 다른 곳은 넣지 않았어요.</p>'
        f'<p class="ranking-links">{bs.link("weekly/", "이번 주(7일) 가격 내린 상품")} · '
        f'{bs.link("top10/daiso.html", "다이소 인기템 TOP 10")} · {bs.link("top10/oliveyoung.html", "올리브영 인기템 TOP 10")} · '
        f'{bs.link(bs.COMPARE_DIR + "/", "몰별 최저가 비교")}</p>'
        + (bs.build_monthly.drops_line(bs) if hasattr(bs, "build_monthly") else "")
        + '</section>'
        + (f'<section class="ranking-section"><h2>어제보다 많이 내린 순 {len(picked)}개</h2>'
           f'<ol class="drops-list" role="list">{rows}</ol></section>' if picked else "")
        + '<section><h2>살 때 확인할 것</h2><p>하루 사이 가격은 쿠폰·타임세일이 끝나면 바로 돌아가기도 해요. '
          '가격·순위 기록에서 평소 가격을 보고, 쿠폰·카드 할인·배송비는 판매처에서 결제 전에 확인하세요. '
          '\'기록 중 최저\'는 랭킹킹이 기록을 시작한 뒤(최소 7일)의 값만 견준 것이에요.</p></section>'
        '<style>.drops-list{list-style:none;padding:0;margin:0;display:grid;gap:1rem}'
        '.drops-item{border:1px solid #e6e9f2;border-radius:12px;padding:1rem;display:grid;gap:.4rem}'
        '.drops-item h3{margin:0;font-size:1.02rem;line-height:1.4}.drops-item h3 a{color:inherit}'
        '.drops-low{display:inline-block;font-size:.78rem;background:#e8f5ee;color:#166534;border-radius:6px;padding:.05rem .4rem}'
        '.drops-item .rk-thumb{width:88px;height:88px}'
        '.drops-facts{display:grid;grid-template-columns:max-content 1fr;gap:.25rem .8rem;margin:0;font-size:.93rem}'
        '.drops-facts dt{color:#5b6070}.drops-facts dd{margin:0}</style>'
    )
    bs.page(PATH, title, desc, content, ranking=True, noindex=not indexed, jsonld=bs.ld_json({
        "@context": "https://schema.org",
        "@graph": [
            {"@type": "CollectionPage", "@id": canonical + "#page", "url": canonical, "name": "오늘 가격 내린 상품",
             "description": desc, "inLanguage": "ko-KR", "isPartOf": bs.website_ref()},
            {"@type": "BreadcrumbList", "@id": canonical + "#breadcrumb", "itemListElement": [
                {"@type": "ListItem", "position": 1, "name": bs.SITE, "item": bs.BASE},
                {"@type": "ListItem", "position": 2, "name": "오늘 가격 내린 상품", "item": canonical}]},
            {"@type": "ItemList", "@id": canonical + "#drops", "name": "오늘 가격 내린 상품", "numberOfItems": len(picked),
             "itemListElement": [{"@type": "ListItem", "position": i, "item": bs.product_node(r["p"], canonical)}
                                 for i, r in enumerate(picked, 1)]},
        ],
    }))
    bs.LAST_MOD[PATH] = bs.kst_now().date().isoformat()
    DROPS_DONE.update({"count": len(picked), "total": total, "indexed": indexed})
    return [PATH] if indexed else []
