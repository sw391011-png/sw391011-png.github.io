"""📉 오늘 가격 내린 상품 (drops/) — build_static.py 가 매일 함께 만든다.

같은 주소(drops/index.html)를 매일 다시 써서 '오늘 어제보다 싸진 랭킹 상품'을 모은다. 핫딜 모음처럼 매일 올 이유를 만든다.
주간 변동(weekly/)이 7일 단위라면, 이 페이지는 하루 단위다.

규칙(지어내지 않음):
- data/price-history/{몰}.json 의 마지막 두 관측일을 견준다. 두 날 모두 값이 있는 상품만.
- 지금 몰 랭킹에 올라 있는 상품만(순위가 없는 옛 상품은 뺀다).
- 3% 이상이면서 100원 이상 내린 상품. 50%를 초과하거나 옵션 선택·가격 범위 표기가 명시된 상품은 뺀다.
- 마켓플레이스·자동차·해외 환산가 상품은 뺀다. 가격 기록에는 옵션 ID·현지 통화 관측가가 없어 같은 옵션·현지 가격 변동으로 단정할 수 없다.
- KST 오늘 수집 자료와 오늘/어제 연속 관측가가 맞는 경우에만 가격 변동을 표시한다. 최신 변동이 없어도 이전 날짜를 오늘로 제시하지 않는다.
- 한 몰이 행사로 한꺼번에 내리면 목록을 다 차지하므로 몰마다 최대 5개, 전체 30개까지. 몰별로 몇 개가 내렸는지는 따로 센다.
- 상품이 5개보다 적은 날은 검색에 내보내지 않는다(noindex).

build_static 을 다시 import 하지 않으려고 모듈 자체(bs)를 인자로 받는다(build_gift 와 같은 이유).
"""
from collections import Counter
from datetime import date, datetime, timedelta, timezone
from html import escape
import re

DROPS_DIR = "drops"
PATH = f"{DROPS_DIR}/"
SKIP_MALLS = ("naver", "aliexpress", "kia", "hyundai", "amazonus", "amazonjp")
MIN_PCT, MIN_WON, MAX_PCT = 0.03, 100, 0.5
PER_MALL, LIMIT, MIN_INDEXABLE = 5, 30, 5
LOW_MIN_DAYS = 7         # '기록 중 최저'는 기록이 7일 이상일 때만 붙인다

DROPS_DONE = {}
KST = timezone(timedelta(hours=9))

# 가격 기록 series에는 상품별 원화 숫자만 있고, 옵션/구성 ID와 현지 가격의
# 시계열은 없다. 선택 표기가 명시된 상품은 보수적으로 순위에서 제외한다.
# "6종 세트"처럼 고정 구성일 수 있는 문구는 일괄 제외하지 않는다.
OPTION_RE = re.compile(
    r"택\s*\d+|\d+\s*택\b|(?:선택|골라\s*담기|옵션|기모\s*추가)|"
    r"\d+\s*(?:colors?|컬러|색상)\b|\d+\s*종\s*(?:중|모음)",
    re.IGNORECASE,
)
PRICE_RANGE_RE = re.compile(r"\d\s*(?:원\s*)?(?:~|〜|～|–|—|-)\s*\d|\d\s*원?\s*(?:부터|이상)")


def _as_date(value):
    try:
        return date.fromisoformat(str(value))
    except (TypeError, ValueError):
        return None


def source_day(mall):
    """실제 수집 날짜(KST). 확인할 수 없으면 가격 변동 대상이 아니다."""
    try:
        dt = datetime.fromisoformat(str((mall.get("meta") or {}).get("updatedAt")))
        return (dt if dt.tzinfo else dt.replace(tzinfo=KST)).astimezone(KST).date()
    except (TypeError, ValueError):
        return None


def eligible_product(key, p):
    if key in SKIP_MALLS or not p or not p.get("name") or p.get("type") == "vehicle":
        return False
    if (str(p.get("currency") or "KRW").upper() not in ("KRW", "₩")
            or p.get("foreignPrice") is not None or p.get("fxRate") is not None or p.get("metricText")):
        return False
    flags = [str(x) for x in (p.get("flags") or [])]
    if any("품절" in x or "판매중지" in x for x in flags):
        return False
    return not (OPTION_RE.search(str(p.get("name") or ""))
                or PRICE_RANGE_RE.search(str(p.get("priceText") or "")))


def matched_observations(bs, key, pid, p, day):
    """마지막 관측가·날짜와 현재 수집가·날짜가 모두 일치한 양수 기록."""
    if not day or not eligible_product(key, p):
        return []
    obs = bs.price_obs(key, pid)
    # 날짜 중복·역순·미래 기록 또는 깨진 관측값은 비교하지 않는다.
    dates = [_as_date(d) for d, _ in obs]
    if (not dates or any(d is None or d > day for d in dates)
            or dates != sorted(set(dates)) or any(v <= 0 for _, v in obs)):
        return []
    if obs[-1][0] != day.isoformat() or obs[-1][1] != bs.num(p.get("price")):
        return []
    return obs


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


def collect(bs, today=None):
    today = today or bs.kst_now().date()
    rows, last_day = [], ""
    for key in bs.MALLS:
        if key in SKIP_MALLS:
            continue
        ranked, mall = _ranked(bs, key)
        day = source_day(mall)
        if not ranked or not day or day > today:
            continue
        for pid, (rank, tk, tl) in ranked.items():
            p = (mall.get("products") or {}).get(pid)
            if not p:
                continue
            obs = matched_observations(bs, key, pid, p, day)
            if not obs:
                continue
            last_day = max(last_day, day.isoformat())
            if day != today or len(obs) < 2:
                continue
            (d0, v0), (d1, v1) = obs[-2], obs[-1]
            if (_as_date(d1) - _as_date(d0)).days != 1 or v0 <= 0:
                continue
            drop = v0 - v1
            if drop < MIN_WON or not (MIN_PCT <= drop / v0 <= MAX_PCT):
                continue
            low = len(obs) >= LOW_MIN_DAYS and v1 <= min(v for _, v in obs)
            rows.append({"m": key, "ml": mall.get("label") or key, "id": pid, "p": p, "rank": rank,
                         "tabKey": tk, "tabLabel": tl, "from": v0, "to": v1, "d0": d0, "d1": d1,
                         "pct": drop / v0, "days": len(obs), "low": low})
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
        ("가격 기록", f'{r["days"]}일 기록' + (" · 기록 중 최저 표시가" if r["low"] else "")),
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
    badge = '<span class="drops-low">기록 중 최저 표시가</span> ' if r["low"] else ""
    return (f'<li class="drops-item"><h3>{badge}<a href="{href}">{escape(p["name"])}</a></h3>'
            + bs.thumb_html(p.get("image"), p["name"], emoji=bs.mall_badge(r["m"]), kind="rk-thumb--card")
            + f'<dl class="drops-facts">{dl}</dl>'
            + (f'<p class="ranking-links">{" · ".join(links)}</p>' if links else "") + "</li>")


def build(bs):
    """drops/index.html 을 만들고 사이트맵에 넣을 경로 목록(색인할 때만)을 돌려준다."""
    DROPS_DONE.clear()
    item_index = {(m["m"], m["id"]): m["path"] for m in bs.ITEM_MADE}
    day = bs.kst_now().date()
    picked, per_mall, last_day, total = collect(bs, day)
    today = day.isoformat()
    fresh = last_day == today
    when = _md(today)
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
                   + (f"{lows}개는 랭킹킹 기록 중 최저 표시가예요." if lows else "기록 중 최저 표시가가 된 상품은 없어요."))
    else:
        summary = (f"{when} 기록에서 비교 조건을 모두 충족한 상품이 없어요. 다른 상품의 가격이 그대로라는 뜻은 아니에요."
                   if fresh else f"{when} 수집가와 가격 기록이 일치한 자료를 아직 확인하지 못했어요. 지난 가격을 최신 값으로 표시하지 않아요.")
        if not fresh and last_day:
            summary += f" 마지막 비교 가능한 관측일: {_md(last_day)}."
    rows = "".join(_row(bs, r, item_index) for r in picked)
    title = f"{when} 가격 내린 상품 — 쇼핑몰 랭킹 하루 가격 변동 | 랭킹킹"
    desc = (f"쇼핑몰 랭킹에서 {when}과 하루 전 같은 상품 번호로 관측한 원화 표시가를 비교합니다. "
            "조건을 충족한 가격 하락 폭과 몰 순위, 기록 중 최저 표시가를 함께 보여 줘요.")
    content = (
        f'<section class="ranking-hero"><h1>📉 {escape(when)} 가격 내린 상품</h1>'
        f'<p>비교 기준 <time datetime="{today}">{today}</time></p>'
        f'<p>{escape(desc)}</p>'
        f'<p class="ranking-basis">{escape(summary)}</p>'
        '<p>기준일·직전일의 수집 표시가가 모두 있을 때만 비교했어요. 3% 이상·100원 이상·50% 이하로 내린 값 중 '
        '선택·옵션·가격 범위가 명시된 상품, 판매자가 여러 곳인 마켓플레이스와 아마존 등 환율 환산 상품은 뺐어요. '
        '같은 상품 번호라도 옵션·회원 조건이 달라질 수 있어 실제 구매가 인하를 보장하지는 않아요.</p>'
        f'<p class="ranking-links">{bs.link("weekly/", "이번 주(7일) 가격 내린 상품")} · '
        f'{bs.link("top10/daiso.html", "다이소 인기템 TOP 10")} · {bs.link("top10/oliveyoung.html", "올리브영 인기템 TOP 10")} · '
        f'{bs.link(bs.COMPARE_DIR + "/", "몰별 최저가 비교")}</p>'
        + (bs.build_monthly.drops_line(bs) if hasattr(bs, "build_monthly") else "")
        + '</section>'
        + (f'<section class="ranking-section"><h2>직전일보다 많이 내린 순 {len(picked)}개</h2>'
           f'<ol class="drops-list" role="list">{rows}</ol></section>' if picked else "")
        + '<section><h2>살 때 확인할 것</h2><p>하루 사이 가격은 쿠폰·타임세일이 끝나면 바로 돌아가기도 해요. '
          '가격·순위 기록에서 평소 가격을 보고, 쿠폰·카드 할인·배송비는 판매처에서 결제 전에 확인하세요. '
          '\'기록 중 최저 표시가\'는 랭킹킹이 기록을 시작한 뒤(최소 7일)의 값만 견준 것이에요.</p></section>'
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
            {"@type": "CollectionPage", "@id": canonical + "#page", "url": canonical, "name": f"{when} 가격 내린 상품",
             "description": desc, "dateModified": today, "inLanguage": "ko-KR", "isPartOf": bs.website_ref()},
            {"@type": "BreadcrumbList", "@id": canonical + "#breadcrumb", "itemListElement": [
                {"@type": "ListItem", "position": 1, "name": bs.SITE, "item": bs.BASE},
                {"@type": "ListItem", "position": 2, "name": "오늘 가격 내린 상품", "item": canonical}]},
            {"@type": "ItemList", "@id": canonical + "#drops", "name": "오늘 가격 내린 상품", "numberOfItems": len(picked),
             "itemListElement": [{"@type": "ListItem", "position": i, "item": bs.product_node(r["p"], canonical)}
                                 for i, r in enumerate(picked, 1)]},
        ],
    }))
    bs.LAST_MOD[PATH] = today
    DROPS_DONE.update({"count": len(picked), "total": total, "indexed": indexed})
    return [PATH] if indexed else []
