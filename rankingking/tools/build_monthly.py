"""📈 월별 가격 기록 (prices/YYYY-MM.html) — build_static.py 가 매일 함께 만든다.

2026년 12월은 연말 결산(yearend/2026.html)이 맡고, 2027년 1월부터 달마다 한 장씩 쌓는다.
- 이번 달(KST) 페이지만 매일 다시 쓰고, 지난 달 페이지는 건드리지 않고 보관한다(연말 결산과 같은 방식).
- 같은 몰·상품 번호의 해당 달 첫/마지막 원화 표시가를 비교한다. 현재 수집가/날짜 일치, 옵션·환율 등의
  제외 조건은 build_drops 와 동일하다. 기간 중 실제 관측한 서로 다른 날짜가 8일 이상일 때만 색인한다.
- 허브 prices/index.html 은 월 페이지가 하나라도 생기면 만들고, 색인하는 월 페이지가 생기면 사이트맵에 넣는다.
- 2027년 1월 1일 전에는 아무 페이지도, 어떤 링크도 내지 않는다(아직 없는 주소로 가는 링크를 만들지 않게).

build_static 을 다시 import 하지 않으려고 모듈 자체(bs)를 인자로 받는다(build_gift 와 같은 이유).
"""
from datetime import date, timedelta
from html import escape
import build_drops

PRICES_DIR = "prices"
HUB = f"{PRICES_DIR}/"
FIRST_MONTH = date(2027, 1, 1)
MIN_DAYS_TO_INDEX = 8
YEAREND_NEXT_MARK = "<!-- PRICES-NEXT -->"

MONTHLY_DONE = {}        # {"current": 경로, "indexed": bool, "pages": [경로…]}


def month_path(first):
    return f"{PRICES_DIR}/{first.year}-{first.month:02d}.html"


def _month_bounds(day):
    first = day.replace(day=1)
    nxt = (first + timedelta(days=32)).replace(day=1)
    return first, nxt - timedelta(days=1)


def _existing_months(bs):
    folder = bs.ROOT / PRICES_DIR
    out = []
    for f in sorted(folder.glob("20*-*.html")) if folder.exists() else []:
        try:
            y, m = (int(x) for x in f.stem.split("-"))
            out.append(date(y, m, 1))
        except ValueError:
            continue
    return out


def _per_mall(rows, n, cap=2):
    seen, out = {}, []
    for r in rows:
        if seen.get(r["mall"], 0) >= cap:
            continue
        seen[r["mall"]] = seen.get(r["mall"], 0) + 1
        out.append(r)
        if len(out) >= n:
            break
    return out


def collect_month(bs, first, last, today):
    """기간 내 실제 관측일·비교 가능한 현재 상품만 집계한다(연말 결산은 별도 유지)."""
    rows, tracked, changed, dates = [], 0, 0, set()
    for key in bs.MALLS:
        if key in build_drops.SKIP_MALLS:
            continue
        ranked, mall = build_drops._ranked(bs, key)
        day = build_drops.source_day(mall)
        if not ranked or not day or day > today or not first <= day <= last:
            continue
        for pid, (rank, tk, _) in ranked.items():
            p = (mall.get("products") or {}).get(pid)
            obs = build_drops.matched_observations(bs, key, pid, p, day)
            obs = [(d, v) for d, v in obs if first.isoformat() <= d <= last.isoformat()]
            if len(obs) < 2:
                continue
            dates.update(d for d, _ in obs)
            tracked += 1
            old, now = obs[0][1], obs[-1][1]
            changed += len({v for _, v in obs}) > 1
            change = (now - old) / old
            if not (build_drops.MIN_PCT <= abs(change) <= build_drops.MAX_PCT
                    and abs(now - old) >= build_drops.MIN_WON):
                continue
            rows.append({"mall": key, "label": mall.get("label") or key, "id": pid, "name": p["name"],
                         "url": p.get("productUrl") or "", "old": old, "now": now, "change": change,
                         "since": obs[0][0], "through": obs[-1][0], "rank": rank, "tab": tk})
    drops = sorted((r for r in rows if r["change"] < 0), key=lambda r: (r["change"], r["rank"]))
    rises = sorted((r for r in rows if r["change"] > 0), key=lambda r: (-r["change"], r["rank"]))
    return {"drops": drops, "rises": rises, "tracked": tracked, "changed": changed,
            "dates": sorted(dates)}


def _dated_row(html, r):
    """각 상품 관측 기간은 다를 수 있으므로 마지막 날짜를 따로 명시한다."""
    tag = f'<p class="ranking-basis">관측 기간: {r["since"]} ~ {r["through"]} (표시가)</p>'
    return html[:-5] + tag + "</li>" if html.endswith("</li>") else html


def render_month(bs, first, last, today):
    """한 달 페이지를 OUTPUT 에 쓴다. (경로, 색인 여부, 관측일 수)를 돌려주고, 자료가 없으면 None."""
    ch = collect_month(bs, first, last, today)
    path = month_path(first)
    canonical = bs.site_url(path)
    ym = f"{first.year}년 {first.month}월"
    if not ch["dates"]:
        # 이전 페이지가 있다면 오래된 수치를 최신 월 집계로 제시하지 않는다.
        # 최초에 확인된 비교 기록이 하나도 없다면 아직 주소를 만들지 않는다.
        if not (bs.ROOT / path).exists():
            return None
        title = f"{ym} 쇼핑몰 가격 기록 — 자료 확인 중 | 랭킹킹"
        desc = f"{ym}의 비교 가능한 원화 표시가 자료를 확인 중입니다."
        bs.page(path, title, desc, f'<section><h1>{escape(title)}</h1><p>{escape(desc)}</p>'
                '<p>기존 수치를 최신 기록으로 표시하지 않아요.</p></section>', ranking=True, noindex=True)
        bs.LAST_MOD[path] = today.isoformat()
        return path, False, 0
    latest = date.fromisoformat(ch["dates"][-1])
    start = date.fromisoformat(ch["dates"][0])
    obs_days = len(ch["dates"])
    indexed = obs_days >= MIN_DAYS_TO_INDEX
    span = f"{start.month}월 {start.day}일~{latest.month}월 {latest.day}일"
    pages = {(m["m"], str(m["id"])): m["path"] for m in bs.ITEM_MADE}
    top_drops = _per_mall(ch["drops"], 20)
    top_rises = _per_mall(ch["rises"], 20)
    labels = {}
    for r in ch["drops"]:
        labels[r["label"]] = labels.get(r["label"], 0) + 1
    by_mall = ", ".join(f"{k} {v}개" for k, v in sorted(labels.items(), key=lambda kv: -kv[1])[:8])
    pct = round(ch["changed"] / ch["tracked"] * 100) if ch["tracked"] else 0
    done = today > last
    title = f"{ym} 쇼핑몰 가격 기록 — 내린 상품·오른 상품 ({latest.month}월 {latest.day}일까지) | 랭킹킹"
    desc = (f"랭킹킹이 {ym} 수집한 비교 가능한 쇼핑몰 랭킹 표시가로, 많이 내린 상품과 오른 상품을 "
            f"정리했습니다. {span} 중 실제 {obs_days}일 관측 기준이며 " + ("이 달 기록은 끝났어요." if done else "새 관측 기록이 들어오면 갱신해요."))
    facts = [
        ("실제 관측일", f"{obs_days}일", "비교 가능한 상품들의 관측일을 중복 없이 집계"),
        ("기록한 상품", f"{ch['tracked']:,}개", f"{span} 동안 이틀 이상 관측했고 비교 조건을 충족한 상품"),
        ("한 번이라도 값이 바뀐 상품", f"{ch['changed']:,}개 ({pct}%)", "같은 몰·같은 상품 번호 기준"),
        ("3% 이상 내린 상품", f"{len(ch['drops']):,}개", "100원 미만·50% 넘는 변동은 뺐어요"),
        ("3% 이상 오른 상품", f"{len(ch['rises']):,}개", "기준은 내린 상품과 같아요"),
    ]
    fact_rows = "".join(
        f'<tr><th scope="row">{escape(a)}</th><td><strong>{escape(b)}</strong></td><td>{escape(c)}</td></tr>'
        for a, b, c in facts)
    drop_html = "".join(_dated_row(bs.drop_card(i, r, pages), r) for i, r in enumerate(top_drops, 1))
    rise_html = "".join(_dated_row(bs.weekly_row(r, n=i), r) for i, r in enumerate(top_rises, 1))
    basis = f"{span} 중 실제 {obs_days}일 관측 · 상품별 이 달 첫 표시가와 마지막 표시가"
    early = ("" if indexed else
             f'<p class="stale-badge" role="status">이 달의 비교 가능한 실제 관측일이 아직 {obs_days}일이라 숫자가 적어요. '
             f'서로 다른 관측 날짜가 {MIN_DAYS_TO_INDEX}일 이상일 때 검색에 내보내요.</p>')
    nav = '<a href="#numbers">숫자로 본 이번 달</a>'
    if top_drops:
        nav += '<a href="#drops">많이 내린 상품</a>'
    if top_rises:
        nav += '<a href="#rises">오른 상품</a>'
    content = (
        f'<section class="ranking-hero"><h1>📈 {ym} 쇼핑몰 가격 기록 — 많이 내린·오른 상품</h1>'
        f'<p>{escape(desc)}</p>{early}'
        f'<nav class="ranking-jump" aria-label="월별 가격 기록 바로가기">{nav}</nav>'
        f'<p class="ranking-links">{bs.link(HUB, "월별 가격 기록 모음")} · {bs.link("drops/", "오늘 가격 내린 상품")} · '
        f'{bs.link("weekly/", "주간 가격·순위 변동")} · {bs.link(bs.YEAREND_PATH, "2026년 12월(연말 결산)")}</p></section>'
        f'<section class="ranking-section" id="numbers"><h2>숫자로 본 {first.month}월</h2>'
        f'<p class="ranking-basis">{escape(basis)}.' + (f' 많이 내린 몰: {escape(by_mall)}.' if by_mall else "") + '</p>'
        f'<div class="table-wrap"><table><thead><tr><th scope="col">항목</th><th scope="col">값</th>'
        f'<th scope="col">기준</th></tr></thead><tbody>{fact_rows}</tbody></table></div></section>'
        + (f'<section class="ranking-section" id="drops"><h2>{first.month}월에 가장 많이 내린 {len(top_drops)}개</h2>'
           f'<p class="ranking-basis">{escape(basis)}. 내린 비율이 큰 순서이고, 몰마다 2개까지 담았어요. '
           f'조건에 맞는 전체 {len(ch["drops"]):,}개 중 일부예요.</p>'
           f'<ol class="rk-drops" role="list">{drop_html}</ol></section>' if top_drops else "")
        + (f'<section class="ranking-section" id="rises"><h2>{first.month}월에 값이 오른 {len(top_rises)}개</h2>'
           f'<p class="ranking-basis">{escape(basis)}. 오른 비율이 큰 순서이고, 몰마다 2개까지 담았어요.</p>'
           f'<ol class="ranking-list" role="list">{rise_html}</ol></section>' if top_rises else "")
        + '<section><h2>읽는 법</h2><p>가격은 랭킹킹이 매일 아침 각 몰 랭킹에서 관측한 원화 표시가예요. '
          '마지막 수집일·가격이 실제 기록과 맞는 상품만 비교합니다. 옵션 선택·가격 범위 표기, 환율 환산 가격, 마켓플레이스, 품절 상품은 뺐어요. '
          '같은 상품 번호라도 실제 옵션·결제 조건이 같다고 보장하지 않으니 판매처에서 확인하세요.</p>'
          f'<p>{bs.link("about.html", "서비스·데이터 출처")} · {bs.link("guide.html", "구매 가이드")}</p></section>'
    )
    bs.page(path, title, desc, content, ranking=True, noindex=not indexed, jsonld=bs.ld_json({
        "@context": "https://schema.org",
        "@graph": [
            {"@type": "CollectionPage", "@id": canonical + "#page", "url": canonical,
             "name": f"{ym} 쇼핑몰 가격 기록", "description": desc, "inLanguage": "ko-KR",
             "dateModified": latest.isoformat(), "isPartOf": bs.website_ref()},
            {"@type": "BreadcrumbList", "@id": canonical + "#breadcrumb", "itemListElement": [
                {"@type": "ListItem", "position": 1, "name": bs.SITE, "item": bs.BASE},
                {"@type": "ListItem", "position": 2, "name": "월별 가격 기록", "item": bs.site_url(HUB)},
                {"@type": "ListItem", "position": 3, "name": ym, "item": canonical}]},
            {"@type": "ItemList", "@id": canonical + "#drops", "name": f"{ym} 많이 내린 상품",
             "numberOfItems": len(top_drops),
             "itemListElement": [{"@type": "ListItem", "position": i, "name": r["name"],
                                  "url": r["url"] or canonical} for i, r in enumerate(top_drops, 1)]},
        ],
    }))
    bs.LAST_MOD[path] = latest.isoformat()
    return path, indexed, obs_days


def _hub(bs, months, indexed_paths):
    rows = []
    for m in sorted(months, reverse=True):
        p = month_path(m)
        rows.append(f'<li>{bs.link(p, f"{m.year}년 {m.month}월 가격 기록")}</li>')
    rows.append(f'<li>{bs.link(bs.YEAREND_PATH, "2026년 12월 — 연말 결산(가격 기록의 시작)")}</li>')
    title = "월별 쇼핑몰 가격 기록 — 달마다 많이 내린·오른 상품 | 랭킹킹"
    desc = "랭킹킹이 매일 기록한 쇼핑몰 랭킹 상품 가격을 달마다 정리한 페이지 모음이에요. 최신 달이 맨 위에 있어요."
    content = (f'<section class="ranking-hero"><h1>📈 월별 쇼핑몰 가격 기록</h1><p>{escape(desc)}</p>'
               f'<p class="ranking-links">{bs.link("drops/", "오늘 가격 내린 상품")} · {bs.link("weekly/", "주간 가격·순위 변동")}</p></section>'
               f'<section class="ranking-section"><h2>달별 기록</h2><ul>{"".join(rows)}</ul></section>')
    bs.page(HUB, title, desc, content, ranking=True, noindex=not indexed_paths)
    bs.LAST_MOD[HUB] = bs.kst_now().date().isoformat()


def _link_yearend(bs, first):
    """보관 중인 연말 결산 파일에 '1월 가격 기록 이어 보기' 한 줄을 한 번만 끼운다."""
    path = bs.YEAREND_PATH
    file = bs.ROOT / path
    html = bs.OUTPUT.get(path) or (file.read_text(encoding="utf-8") if file.exists() else "")
    if not html or YEAREND_NEXT_MARK in html or "</main>" not in html:
        return
    line = (f'{YEAREND_NEXT_MARK}<section><h2>다음 달 기록</h2><p>'
            f'{bs.link(month_path(first), f"{first.year}년 {first.month}월 가격 기록 이어 보기 →")}</p></section>\n  ')
    bs.OUTPUT[path] = html.replace("</main>", line + "</main>", 1)


def build(bs, today=None):
    """이번 달 페이지(+허브)를 만들고 사이트맵에 넣을 경로 목록을 돌려준다. 1월 1일 전에는 아무것도 안 한다."""
    MONTHLY_DONE.clear()
    today = today or bs.kst_now().date()
    if today < FIRST_MONTH:
        return []
    first, last = _month_bounds(today)
    made = render_month(bs, first, last, today)
    months = set(_existing_months(bs))
    indexed_paths = []
    for m in months:
        if m == first:
            continue
        # 지난 달 파일은 다시 만들지 않는다. 그 파일이 색인 중이면(=noindex 가 없으면) 사이트맵에 넣는다.
        p = month_path(m)
        f = bs.ROOT / p
        if f.exists() and "noindex" not in f.read_text(encoding="utf-8")[:4000]:
            indexed_paths.append(p)
            bs.LAST_MOD.setdefault(p, _month_bounds(m)[1].isoformat())
    if made:
        months.add(first)
        if made[1]:
            indexed_paths.append(made[0])
    if not months:
        return []
    _hub(bs, months, indexed_paths)
    if FIRST_MONTH in months:
        _link_yearend(bs, FIRST_MONTH)
    MONTHLY_DONE.update({"current": made[0] if made else "", "indexed": bool(indexed_paths),
                         "pages": sorted(month_path(m) for m in months)})
    return sorted(indexed_paths) + ([HUB] if indexed_paths else [])


def home_row():
    """홈 '더 보기' 목록에 넣을 줄. 색인하는 월 페이지가 생긴 뒤에만."""
    if MONTHLY_DONE.get("indexed"):
        return ("./prices/", "📈 월별 가격 기록 — 이번 달 많이 내린·오른 상품")
    return None


def drops_line(bs):
    """drops/ 하단에 붙는 한 줄. 이번 달 페이지가 있을 때만."""
    cur = MONTHLY_DONE.get("current")
    if not cur:
        return ""
    return f'<p class="ranking-links">{bs.link(cur, "이번 달 가격 기록 보기 — 이달 많이 내린·오른 상품")}</p>'
