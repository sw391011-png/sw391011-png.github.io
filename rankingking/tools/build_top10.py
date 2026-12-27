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
    # 아래 몰은 한 탭만 쓴다. 순위 기록(가장 높은 순위)이 그 탭과 같은 기준인 몰(탭이 하나뿐인 몰)만 7일 전 순위를 견준다.
    "kakao": dict(tab="ranking", name="카카오톡 선물하기", basis="카카오톡 선물하기 공식 선물 랭킹", rank_compare=True,
                  title="카카오톡 선물하기 인기 순위 TOP 10 — 지금 많이 주는 선물 ({date}) | 랭킹킹",
                  desc=("카카오톡 선물하기 공식 선물 랭킹 1~10위를 매일 같은 주소에 정리합니다. 브랜드, 정가와 할인율, "
                        "7일 전 순위와 최근 7일 가격 변화를 함께 적어 선물 고를 때 한 번에 비교할 수 있어요."),
                  tip=("선물하기 가격은 기본 옵션 기준이라 각인·포장·용량 옵션을 고르면 달라질 수 있어요. 받는 사람이 "
                       "옵션을 바꿀 수 있는 상품인지, 교환권은 유효기간이 언제까지인지 상품 페이지에서 확인하세요.")),
    "musinsa": dict(tab="WEEKLY", name="무신사", basis="무신사 공식 랭킹(1주)", rank_compare=False,
                    title="무신사 랭킹 TOP 10 — 이번 주 많이 산 옷 ({date}) | 랭킹킹",
                    desc=("무신사 공식 1주 랭킹 1~10위를 매일 같은 주소에 정리합니다. 브랜드, 정가와 할인율, 후기, "
                          "최근 7일 가격 변화를 함께 적어 할인할 때 사도 되는지 판단하기 쉽게 했어요."),
                    tip=("무신사 표시 가격은 쿠폰·회원 등급·적립금 적용 전 값이라 실제 결제 금액과 다를 수 있어요. 옷은 "
                         "같은 사이즈도 브랜드마다 실측이 달라서, 상품 페이지의 실측표와 사이즈 후기를 먼저 보세요.")),
    "kurly": dict(tab="ranking", name="컬리", basis="마켓컬리 공식 실시간 인기 랭킹", rank_compare=True,
                  title="컬리 인기상품 TOP 10 — 지금 많이 사는 먹거리 ({date}) | 랭킹킹",
                  desc=("마켓컬리 실시간 인기 랭킹 1~10위를 매일 같은 주소에 정리합니다. 정가와 할인율, 후기 수, "
                        "7일 전 순위와 최근 7일 가격 변화를 함께 적어 장보기 전에 한 번에 확인할 수 있어요."),
                  tip=("샛별배송은 지역에 따라 안 될 수 있으니 배송지를 먼저 확인하세요. 냉장·냉동 상품은 받는 시간에 "
                       "집에 있을 수 있는지, 소비기한이 언제까지인지 상품 페이지에서 보고 고르면 좋아요.")),
    "emart": dict(tab="all", name="이마트몰", basis="이마트몰(SSG) 전체 베스트", rank_compare=False,
                  title="이마트몰 베스트 TOP 10 — 많이 산 장보기 상품 ({date}) | 랭킹킹",
                  desc=("이마트몰 전체 베스트 1~10위를 매일 같은 주소에 정리합니다. 가격, 평점·리뷰 수, 최근 7일 가격 "
                        "변화를 함께 적어 장보기 목록을 짤 때 참고할 수 있어요."),
                  tip=("이마트몰 가격은 온라인 기준이라 오프라인 매장 가격·행사와 다를 수 있어요. 무게·개수가 다른 "
                       "같은 상품은 상품 페이지의 100g당·1개당 가격으로 비교하는 게 정확해요.")),
    "costco": dict(tab="review", name="코스트코", basis="코스트코 온라인몰 리뷰 많은 순", rank_compare=False,
                   title="코스트코 추천템 TOP 10 — 리뷰 많은 상품 ({date}) | 랭킹킹",
                   desc=("코스트코 온라인몰에서 리뷰가 많은 상품 1~10위를 매일 같은 주소에 정리합니다. 가격, 평점·리뷰 수, "
                         "최근 7일 가격 변화를 함께 적어 장보러 가기 전에 확인할 수 있어요."),
                   tip=("코스트코 온라인몰 가격은 매장 가격과 다를 수 있고, 살 때 회원 카드가 필요해요. 대용량 묶음이 많아서 "
                        "보관할 자리와 다 쓸 수 있는 양인지 먼저 생각해 보세요.")),
    "hwahae": dict(tab="popular", name="화해", basis="화해 인기 랭킹", rank_compare=True,
                   title="화해 랭킹 TOP 10 — 지금 인기 있는 화장품 ({date}) | 랭킹킹",
                   desc=("화해 인기 랭킹 1~10위를 매일 같은 주소에 정리합니다. 브랜드, 가격, 평점·리뷰 수, 7일 전 순위와 "
                         "최근 7일 가격 변화를 함께 적어 화장품 고를 때 한 번에 비교할 수 있어요."),
                   tip=("화장품은 같은 제품도 피부에 따라 맞지 않을 수 있어요. 처음 쓰는 제품은 귀 뒤나 팔 안쪽에 조금 발라 "
                        "보고, 전성분과 용량(ml)을 확인한 뒤 고르세요.")),
    "nobrand": dict(tab="best", name="노브랜드", basis="노브랜드 베스트(SSG)", rank_compare=True,
                    title="노브랜드 인기상품 TOP 10 — 많이 사는 베스트 ({date}) | 랭킹킹",
                    desc=("노브랜드 베스트 1~10위를 매일 같은 주소에 정리합니다. 가격, 평점·리뷰 수, 7일 전 순위와 "
                          "최근 7일 가격 변화를 함께 적어 장보기 전에 확인할 수 있어요."),
                    tip=("노브랜드 온라인 가격은 매장 가격·행사와 다를 수 있어요. 냉동식품은 용량(g)이 상품마다 달라서 "
                         "100g당 가격으로 비교하면 실제로 싼 상품을 고르기 쉬워요.")),
    "muji": dict(tab="review", name="무인양품", basis="무인양품 온라인 리뷰 많은 순", rank_compare=True,
                 title="무인양품 추천템 TOP 10 — 리뷰 많은 상품 ({date}) | 랭킹킹",
                 desc=("무인양품 온라인몰에서 리뷰가 많은 상품 1~10위를 매일 같은 주소에 정리합니다. 가격, 평점·리뷰 수, "
                       "7일 전 순위와 최근 7일 가격 변화를 함께 적었어요."),
                 tip=("리뷰 많은 순은 오래 팔린 상품이 앞에 오기 쉬워요. 새로 나온 상품은 이 목록에 늦게 올라오니, "
                      "매장 재고와 함께 공식몰 신상품도 같이 보세요.")),
    "yes24": dict(tab="best", name="예스24", basis="예스24 종합 베스트", rank_compare=True,
                  title="예스24 베스트셀러 TOP 10 — 종합 순위 ({date}) | 랭킹킹",
                  desc=("예스24 종합 베스트셀러 1~10위를 매일 같은 주소에 정리합니다. 출판사, 정가와 할인가, 평점·리뷰 수, "
                        "7일 전 순위를 함께 적어 요즘 많이 읽는 책을 한 번에 볼 수 있어요."),
                  tip=("새 책은 도서정가제 때문에 어느 서점에서 사도 할인이 정가의 10%까지, 적립까지 합쳐 15%까지예요. "
                       "그래서 서점끼리는 쿠폰·배송비·적립 차이를 보고 고르면 돼요.")),
    "topten": dict(tab="all", name="탑텐", basis="탑텐 공식 주간 랭킹(전체)", rank_compare=False,
                   title="탑텐 인기템 TOP 10 — 이번 주 많이 산 옷 ({date}) | 랭킹킹",
                   desc=("탑텐 공식 주간 랭킹(전체) 1~10위를 매일 같은 주소에 정리합니다. 정가와 할인율, 평점·리뷰 수, "
                         "최근 7일 가격 변화를 함께 적어 할인할 때 사도 되는지 판단하기 쉽게 했어요."),
                   tip=("탑텐은 할인 행사가 자주 바뀌어서 같은 옷도 주마다 가격이 달라요. 상품 페이지의 가격 기록으로 평소 "
                        "가격을 보고, 사이즈는 실측표와 후기를 확인하세요.")),
}

# 상품 이름 앞에 붙는 몰 이름·랭킹 이름은 분류로 쓰지 않는다(정보가 없음).
NO_CATEGORY = ("랭킹", "베스트", "마켓컬리", "이마트몰", "노브랜드", "리뷰 많은 순")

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
    if any(w in cat for w in NO_CATEGORY):
        cat = ""
    brand = p.get("brand") or ""
    if brand in (cfg["name"], x["ml"]):
        brand = ""
    if brand and key != "daiso":
        facts.append(("출판사·분류" if key == "yes24" else "브랜드·분류", f'{brand} · {cat}' if cat else brand))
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
    try:
        rating_ok = float(rating or 0) > 0
    except (TypeError, ValueError):
        rating_ok = False
    shown = ((p.get("extra") or {}).get("리뷰표기") or f"{reviews:,}") if reviews else ""
    if reviews and rating_ok:
        line = f"평점 {rating} · 리뷰 {shown}개"
        if stats.get("purchaseLabel"):
            line += f' · 구매 {stats["purchaseLabel"]}'
        facts.append(("후기", line))
    elif reviews:
        facts.append(("후기", f"리뷰 {shown}개"))
    wish = bs.num(stats.get("wish"))
    if key == "kakao" and wish:
        facts.append(("위시", f"{wish:,}명이 위시에 담음"))
    if cfg["rank_compare"]:
        r7 = _rank_7d(bs, key, x["id"], today)
        if r7:
            r, d = r7
            when = f'{int(d[5:7])}월 {int(d[8:10])}일'
            if r == "out":
                facts.append(("순위 변화", f"{when} 기록에는 순위 안에 없었어요(이번 주 새로 오름)"))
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
    """10개를 한 문단으로 — 분류(또는 브랜드) 쏠림, 가격대, 할인. 수집값으로만 센다."""
    prices = [bs_num(x["p"]["price"]) for x in items]
    level = "middle" if key == "daiso" else "large"
    cats = Counter((x["p"].get("category") or {}).get(level) for x in items)
    cats.pop(None, None)
    cats.pop("", None)
    text = ""
    if len(cats) >= 2:
        top = [f"{c} {n}개" for c, n in cats.most_common(3)]
        text += f'이번 {len(items)}개는 {", ".join(top)} 순으로 많아요. '
    text += f'가격은 {min(prices):,}원부터 {max(prices):,}원까지예요. '
    brands = Counter(x["p"].get("brand") for x in items
                     if x["p"].get("brand") and x["p"].get("brand") not in (cfg["name"], x["ml"]))
    dup = [f"{b} {n}개" for b, n in brands.most_common() if n >= 2]
    if dup and key != "daiso":
        text += f'한 {"출판사" if key == "yes24" else "브랜드"}에서 여러 개 오른 곳은 {", ".join(dup[:3])}예요. '
    disc = [bs_num(x["p"].get("discountRate")) for x in items if bs_num(x["p"].get("discountRate")) > 0]
    if disc:
        rate = f"모두 {min(disc)}%" if min(disc) == max(disc) else f"{min(disc)}~{max(disc)}%"
        text += f'10개 중 {len(disc)}개가 할인 중이고 표시 할인율은 {rate}예요.'
    elif key == "daiso":
        under = sum(1 for v in prices if v <= 1000)
        if under:
            text += f"10개 중 {under}개가 1,000원 이하예요."
    return text.strip()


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
    others = bs.link(f"{TOP10_DIR}/", "다른 몰 TOP 10 모아 보기")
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


# 다이소 가격대별 인기템 — "다이소 천원템", "다이소 5000원 추천" 같은 검색용. 다이소는 가격이 몇 단계로 정해져 있다.
DAISO_BANDS = [
    ("daiso-1000", "1,000원 이하", "천원", 0, 1000),
    ("daiso-2000", "2,000원", "2천원", 1001, 2000),
    ("daiso-3000", "3,000원", "3천원", 2001, 3000),
    ("daiso-5000", "5,000원", "5천원", 3001, 5000),
]
BAND_MAX = 20
BAND_MIN = 8   # 이보다 적으면 만들지 않는다(얇은 페이지)
TAB_WORD = {"weekly": "주간", "daily": "일간", "rising": "급상승"}


def _daiso_pool(bs):
    """다이소 세 탭(주간·일간·급상승)을 합쳐 상품마다 가장 좋은 순위를 모은다. 주간 순위를 먼저 본다."""
    try:
        mall = bs.data("daiso")
    except (OSError, ValueError):
        return []
    best = {}
    for tab_key in ("weekly", "daily", "rising"):
        for it in ((mall.get("tabs") or {}).get(tab_key) or {}).get("items") or []:
            pid = str(it.get("id"))
            p = (mall.get("products") or {}).get(pid)
            if not p or bs.num(p.get("price")) <= 0:
                continue
            r = bs.num(it.get("rank"))
            x = best.setdefault(pid, {"m": "daiso", "id": pid, "p": p, "ranks": {}})
            x["ranks"][tab_key] = r
    # 정렬: 주간 순위가 있으면 그 순위, 없으면 일간·급상승 순위 + 100(주간 순위 있는 상품 뒤로)
    def order(x):
        r = x["ranks"]
        if "weekly" in r:
            return (0, r["weekly"])
        return (1, min(r.values()))
    return sorted(best.values(), key=order)


def _band_row(bs, n, x, item_index):
    p = x["p"]
    item_path = item_index.get(("daiso", x["id"]))
    tab = "weekly" if "weekly" in x["ranks"] else min(x["ranks"], key=x["ranks"].get)
    href = bs.site_url(item_path) if item_path else bs.app_url("daiso", tab, x["id"])
    ranks = " · ".join(f'{TAB_WORD[t]} {x["ranks"][t]}위' for t in ("weekly", "daily", "rising") if t in x["ranks"])
    bits = [f'{bs.num(p.get("price")):,}원', ranks]
    stats = p.get("stats") or {}
    rating, reviews = p.get("rating") or stats.get("rating"), bs.num(p.get("reviews") or stats.get("reviews"))
    if reviews:
        bits.append(f"평점 {rating} · 리뷰 {reviews:,}개")
    cat = (p.get("category") or {}).get("middle") or ""
    use = str(p.get("use") or "").strip()
    use = "" if any(g in use for g in GENERIC) else use
    code = (p.get("extra") or {}).get("품번") or x["id"]
    links = []
    if item_path:
        links.append(bs.link(item_path, "가격·순위 기록"))
    if p.get("productUrl"):
        try:
            links.append(bs.source(p["productUrl"], "다이소몰 상품"))
        except ValueError:
            pass
    return (f'<li class="top10-item"><h3><span class="top10-rank">{n}</span> '
            f'<a href="{escape(href) if item_path else href}">{escape(p["name"])}</a></h3>'
            + bs.thumb_html(p.get("image"), p["name"], emoji="🧺", kind="rk-thumb--card", rank=str(n))
            + f'<p>{escape(" · ".join(bits))}</p>'
            + (f'<p class="ranking-basis">{escape(cat + " — " if cat else "")}{escape(use)}</p>' if use else "")
            + f'<p class="ranking-basis">품번 {escape(str(code))}</p>'
            + (f'<p class="ranking-links">{" · ".join(links)}</p>' if links else "") + "</li>")


def _daiso_band_pages(bs, item_index, when, today):
    pool = _daiso_pool(bs)
    made, counts = [], {}
    for slug, label, short, lo, hi in DAISO_BANDS:
        rows = [x for x in pool if lo <= bs.num(x["p"].get("price")) <= hi][:BAND_MAX]
        counts[slug] = len(rows)
    for slug, label, short, lo, hi in DAISO_BANDS:
        rows = [x for x in pool if lo <= bs.num(x["p"].get("price")) <= hi][:BAND_MAX]
        if len(rows) < BAND_MIN:
            continue
        path = f"{TOP10_DIR}/{slug}.html"
        canonical = bs.site_url(path)
        cats = Counter((x["p"].get("category") or {}).get("large") for x in rows)
        cats.pop(None, None)
        cats.pop("", None)
        cat_line = ", ".join(f"{c} {n}개" for c, n in cats.most_common(3))
        other = " · ".join(bs.link(f"{TOP10_DIR}/{s2}.html", f"다이소 {l2}") for s2, l2, *_ in DAISO_BANDS
                           if s2 != slug and counts.get(s2, 0) >= BAND_MIN)
        desc = (f"다이소 {label} 상품 중 다이소몰 공식 랭킹(주간·일간·급상승)에 오른 인기템 {len(rows)}개를 매일 같은 주소에 "
                f"정리합니다. 순위, 평점·리뷰 수, 품번을 함께 적어 매장에서 바로 찾을 수 있어요.")
        content = (
            f'<section class="ranking-hero"><h1>🧺 다이소 {escape(short)}템 인기 순위 — {escape(label)} 인기템 {len(rows)}개'
            f' ({escape(when)} 기준)</h1><p>{escape(desc)}</p>'
            + (f'<p class="ranking-basis">이번 목록은 {escape(cat_line)} 순으로 많아요.</p>' if cat_line else "")
            + '<p>정렬: 주간 판매 랭킹에 있는 상품을 주간 순위대로 먼저 놓고, 그다음에 일간·급상승에만 있는 상품을 놓았어요. '
              '매일 아침 갱신되고 주소는 그대로예요.</p>'
            f'<p class="ranking-links">{other} · {bs.link(page_path("daiso"), "다이소 인기템 TOP 10")} · '
            f'{bs.link("malls/daiso.html", "다이소 랭킹 전체")} · {bs.link("daiso-code/", "다이소 품번 검색")}</p></section>'
            f'<section class="ranking-section"><h2>다이소 {escape(label)} 인기템</h2>'
            f'<ol class="top10-list" role="list">{"".join(_band_row(bs, n, x, item_index) for n, x in enumerate(rows, 1))}</ol></section>'
            '<section><h2>매장에서 찾을 때</h2><p>다이소는 같은 상품도 매장마다 재고가 달라요. 품번을 적어 가거나 다이소몰 앱에서 '
            '매장 재고를 확인하고 가면 헛걸음을 줄일 수 있어요. 가격은 다이소몰 랭킹에 표시된 값이에요.</p></section>'
            + STYLE)
        title = f"다이소 {short}템 인기 순위 — {label} 추천템 {len(rows)}개 ({when}) | 랭킹킹"
        bs.page(path, title, desc, content, ranking=True, jsonld=bs.ld_json({
            "@context": "https://schema.org",
            "@graph": [
                {"@type": "CollectionPage", "@id": canonical + "#page", "url": canonical,
                 "name": f"다이소 {label} 인기템", "description": desc, "inLanguage": "ko-KR", "isPartOf": bs.website_ref()},
                {"@type": "BreadcrumbList", "@id": canonical + "#breadcrumb", "itemListElement": [
                    {"@type": "ListItem", "position": 1, "name": bs.SITE, "item": bs.BASE},
                    {"@type": "ListItem", "position": 2, "name": "인기템 TOP 10", "item": bs.site_url(f"{TOP10_DIR}/")},
                    {"@type": "ListItem", "position": 3, "name": f"다이소 {label} 인기템", "item": canonical}]},
                {"@type": "ItemList", "@id": canonical + "#list", "name": f"다이소 {label} 인기템", "numberOfItems": len(rows),
                 "itemListElement": [{"@type": "ListItem", "position": n, "item": bs.product_node(x["p"], canonical)}
                                     for n, x in enumerate(rows, 1)]},
            ],
        }))
        bs.LAST_MOD[path] = today.isoformat()
        TOP10_DONE[path] = {"count": len(rows), "label": f"다이소 {label} 인기템"}
        made.append(path)
    return made


STYLE = ('<style>.top10-list{list-style:none;padding:0;margin:0;display:grid;gap:1.2rem}'
         '.top10-item{border:1px solid #e6e9f2;border-radius:12px;padding:1rem;display:grid;gap:.4rem}'
         '.top10-item h3{margin:0;font-size:1.05rem;line-height:1.4}.top10-item h3 a{color:inherit}'
         '.top10-item p{margin:0}.top10-rank{display:inline-block;min-width:2.6em;color:#2548bb}'
         '.top10-item .rk-thumb{width:96px;height:96px}'
         '.top10-facts{display:grid;grid-template-columns:max-content 1fr;gap:.25rem .8rem;margin:0;font-size:.93rem}'
         '.top10-facts dt{color:#5b6070}.top10-facts dd{margin:0}'
         '.top10-hub{list-style:none;padding:0;display:grid;gap:.6rem}</style>')


def _hub_card(bs, href_path, emoji, mall, title, sub, rows, basis):
    """top10/ 모아 보기 카드 한 장 — 상위 3개 사진, 몰 이름, 제목, 1위 상품과 가격."""
    pics = "".join(bs.thumb_html(x["p"].get("image"), x["p"].get("name"), emoji=emoji) for x in rows[:3])
    top = rows[0]["p"] if rows else None
    top_line = (f'<span class="t10-top"><small>1위</small> {escape(str(top.get("name") or ""))}</span>'
                f'<span class="t10-price">{escape(bs.money(top))}</span>') if top else ""
    return (f'<li class="t10-card"><a href="{escape(bs.site_url(href_path))}">'
            f'<span class="t10-pics">{pics}</span>'
            f'<span class="t10-body"><b class="t10-mall">{emoji} {escape(mall)}</b>'
            f'<span class="t10-title">{escape(title)}</span>'
            + (f'<span class="t10-sub">{escape(sub)}</span>' if sub else "")
            + top_line
            + (f'<span class="t10-basis">{escape(basis)}</span>' if basis else "")
            + '<span class="t10-go">보러 가기 →</span></span></a></li>')


HUB_STYLE = (
    '<style>.t10-hub{list-style:none;padding:0;margin:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:12px}'
    '.t10-card{min-width:0}'
    '.t10-card a{display:flex;flex-direction:column;height:100%;border:1px solid #e6e9f2;border-radius:14px;background:#fff;'
    'overflow:hidden;color:inherit;text-decoration:none;transition:border-color .15s,box-shadow .15s,transform .15s}'
    '.t10-card a:hover{border-color:#c9d1e6;box-shadow:0 8px 24px rgba(17,17,19,.08);transform:translateY(-1px)}'
    '.t10-card a:focus-visible{outline:3px solid #2548bb;outline-offset:2px}'
    '.t10-pics{display:grid;grid-template-columns:repeat(3,1fr);gap:1px;background:#eef0f5;border-bottom:1px solid #eef0f5}'
    '.t10-pics .rk-thumb{position:relative;display:grid;place-items:center;width:100%;height:auto;aspect-ratio:1/1;border-radius:0;'
    'background:#fff;overflow:hidden}'
    '.t10-pics .rk-thumb img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;padding:4px;background:#fff}'
    '.t10-pics .rk-thumb:not(.rk-thumb--empty) .rk-thumb-fb{visibility:hidden}'
    '.t10-body{display:flex;flex-direction:column;gap:4px;padding:10px 12px 12px;flex:1 1 auto;min-width:0}'
    '.t10-mall{font-size:.78rem;font-weight:700;color:#5b6070}'
    '.t10-title{font-size:.98rem;font-weight:800;line-height:1.35;color:#111113;word-break:keep-all}'
    '.t10-sub{font-size:.82rem;color:#5b6070;line-height:1.4}'
    '.t10-top{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;margin-top:2px;'
    'font-size:.82rem;line-height:1.45;color:#3f3f46;word-break:break-all}'
    '.t10-top small{font-size:.7rem;font-weight:800;color:#fff;background:#2548bb;border-radius:5px;padding:0 5px;margin-right:2px}'
    '.t10-price{font-size:.95rem;font-weight:800;color:#111113;font-variant-numeric:tabular-nums}'
    '.t10-basis{font-size:.74rem;color:#8a8f9c;line-height:1.4}'
    '.t10-go{margin-top:auto;padding-top:6px;font-size:.82rem;font-weight:700;color:#2548bb}'
    '@media (max-width:480px){.t10-hub{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}'
    '.t10-body{padding:8px 9px 10px}.t10-title{font-size:.88rem}.t10-basis{display:none}}</style>')


def _hub(bs, made, when, today):
    """top10/ 모아 보기. 만든 페이지만 싣는다. 몰마다 상위 3개 사진을 붙인 카드로 보여 준다."""
    path = f"{TOP10_DIR}/"
    canonical = bs.site_url(path)
    mall_rows, band_rows = [], []
    for key, cfg in TOP10_MALLS.items():
        p = page_path(key)
        if p in made:
            rows, mall = _items(bs, key, cfg)
            emoji = str((mall or {}).get("emoji") or "🛍️")
            name = cfg["title"].split(" (")[0]
            title, _, sub = name.partition(" — ")
            mall_rows.append(_hub_card(bs, p, emoji, cfg["name"], title, sub, rows, cfg["basis"]))
    pool = _daiso_pool(bs)
    for slug, label, short, lo, hi in DAISO_BANDS:
        p = f"{TOP10_DIR}/{slug}.html"
        if p in made:
            rows = [x for x in pool if lo <= bs.num(x["p"].get("price")) <= hi][:BAND_MAX]
            band_rows.append(_hub_card(bs, p, "🧺", "다이소", f"다이소 {short}템 인기 순위", label, rows,
                                       f"인기템 {len(rows)}개 · 품번 포함"))
    desc = (f"다이소·올리브영·무신사·컬리·카카오톡 선물하기 등 {len(mall_rows)}개 몰의 인기템 TOP 10과 다이소 가격대별 인기템을 "
            "한곳에 모았어요. 모두 매일 아침 공식 랭킹으로 다시 쓰고 주소는 그대로예요.")
    content = (f'<section class="ranking-hero"><h1>🔟 몰별 인기템 TOP 10 모아 보기 ({escape(when)} 기준)</h1><p>{escape(desc)}</p>'
               f'<p class="ranking-links">{bs.link("drops/", "오늘 가격 내린 상품")} · {bs.link("total.html", "통합 랭킹 TOP 100")}</p></section>'
               f'<section class="ranking-section"><h2>몰별 인기템 TOP 10</h2><ul class="t10-hub">{"".join(mall_rows)}</ul></section>'
               + (f'<section class="ranking-section"><h2>다이소 가격대별 인기템</h2><ul class="t10-hub">{"".join(band_rows)}</ul></section>'
                  if band_rows else "") + STYLE + HUB_STYLE)
    bs.page(path, f"몰별 인기템 TOP 10 모음 — 다이소·올리브영·무신사·컬리 ({when}) | 랭킹킹", desc, content, ranking=True,
            jsonld=bs.ld_json({"@context": "https://schema.org", "@type": "CollectionPage", "@id": canonical + "#page",
                               "url": canonical, "name": "몰별 인기템 TOP 10 모아 보기", "description": desc,
                               "inLanguage": "ko-KR", "isPartOf": bs.website_ref()}))
    bs.LAST_MOD[path] = today.isoformat()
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
    made += _daiso_band_pages(bs, item_index, when, today)
    if made:
        made.append(_hub(bs, made, when, today))
    return made
