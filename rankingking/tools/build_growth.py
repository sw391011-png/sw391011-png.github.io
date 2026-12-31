"""랭킹킹 유입 기반 — build_static.py 가 매일 함께 부르는 보조 빌드.

만드는 것(모두 지금 있는 원자료에서만 계산하고, 자료가 없으면 빈 값으로 둔다):
- data/rising-why.json      : 급상승 상품마다 '오른 이유' 한 줄(가격 하락·신규 진입·분류 동반 상승)
- data/daily/ranking-YYYY-MM-DD.json : 그날 통합 TOP 100 스냅샷(날짜별 기록 페이지가 읽는다)
- report/                   : 결산 리포트 목록(주간은 weekly/, 월간은 report/monthly/YYYY-MM.html)
- og/report-*.png           : 리포트 공유 썸네일(글자만, 타사 상품 사진 없음)

build_static 모듈을 인자로 받아 그 안의 page()·escape·data() 등을 그대로 쓴다(디자인·틀 공유).
"""
from datetime import date, timedelta
from html import escape
import json
from pathlib import Path

import build_weekly

REPORT_DIR = "report"
DAILY_DIR = "data/daily"
TOTAL_SNAPSHOT_N = 100
TOTAL_SNAPSHOT_CAP = 10      # total.js 의 CAP_TOP100 과 같게(몰당 최대 10개)
CHEAP_PCT = -3.0             # 평균보다 3% 넘게 싸야 '가격 하락' 이유로 쓴다
NEW_DAYS = 7                 # 첫 등장 7일 이내면 '신규 진입'
GROUP_MIN = 3                # 같은 몰·같은 분류에서 3개 이상 함께 오르면 '분류 상승세'


def _dump(path, obj):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(obj, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


# ── 급상승 '이유' ─────────────────────────────────
def rising_reasons(bs, write=True):
    """data/rising.json 의 상품마다 이유 문장 목록을 만든다. {"몰:상품ID": ["...", ...]}

    - 가격 하락: data/deal-signals.json 의 관측 평균 대비 현재가(관측 3일 이상).
    - 신규 진입: data/rank-history 에서 처음 순위에 든 날이 7일 이내이고, 그 몰 기록이 그보다 먼저 시작된 경우(첫 진입일을 적는다).
    - 분류 상승세: 같은 몰에서 같은 대분류 상품이 3개 이상 함께 올랐고, 그 몰이 대분류를 2개 이상 다룰 때.
    - 리뷰 급증: 리뷰 수 기록을 아직 쌓지 않아 만들지 않는다(지어내지 않음).
    """
    try:
        rising = bs.data("rising")
    except (OSError, ValueError):
        return {}
    items = [x for x in rising.get("items") or [] if x.get("m") and x.get("i") is not None]
    try:
        signals = (bs.data("deal-signals").get("items") or {})
    except (OSError, ValueError):
        signals = {}
    today = str(rising.get("date") or bs.kst_now().date().isoformat())
    try:
        today_d = date.fromisoformat(today)
    except ValueError:
        today_d = bs.kst_now().date()

    cats, mall_cat_count = {}, {}
    for x in items:
        try:
            m = bs.data(x["m"])
        except (OSError, ValueError):
            continue
        p = (m.get("products") or {}).get(str(x["i"])) or {}
        cats[(x["m"], str(x["i"]))] = ((p.get("category") or {}).get("large") or "").strip()
        if x["m"] not in mall_cat_count:
            mall_cat_count[x["m"]] = len({((q.get("category") or {}).get("large") or "").strip()
                                          for q in (m.get("products") or {}).values()} - {""})
    group = {}
    for (mk, pid), c in cats.items():
        if c:
            group[(mk, c)] = group.get((mk, c), 0) + 1

    out = {}
    for x in items:
        mk, pid = x["m"], str(x["i"])
        why = []
        s = signals.get(f"{mk}:{pid}") or {}
        if (s.get("n") or 0) >= 3 and s.get("avg") and s.get("cur") and (s.get("pct") or 0) <= CHEAP_PCT:
            why.append(f"최근 {int(s['n'])}일 평균 대비 {abs(float(s['pct'])):.0f}% 저렴 "
                       f"({int(s['avg']):,}원→{int(s['cur']):,}원)")
        rh = bs.rank_history(mk)
        seen = sorted((rh.get("ranks") or {}).get(pid, {}) or {})
        start = min(rh.get("days") or [today])
        if seen:
            first = seen[0]
            try:
                age = (today_d - date.fromisoformat(first)).days
            except ValueError:
                age = 999
            if age < NEW_DAYS and first > start:
                fd = date.fromisoformat(first)
                why.append(f"{fd.month}월 {fd.day}일 처음 순위 진입" if age else "오늘 처음 순위 진입")
        c = cats.get((mk, pid))
        if c and group.get((mk, c), 0) >= GROUP_MIN and mall_cat_count.get(mk, 0) >= 2:
            why.append(f"{c} 분류 {group[(mk, c)]}개 동반 상승")
        if why:
            out[f"{mk}:{pid}"] = why
    if write:
        _dump(bs.DATA_ROOT / "data/rising-why.json",
              {"date": today, "basis": "관측 가격 평균·순위 첫 등장일·같은 분류 동반 상승(자료 없는 이유는 비움)",
               "why": out})
    return out


# ── 날짜별 통합 TOP 100 스냅샷 ─────────────────────
def daily_snapshot(bs, index, today, write=True):
    """오늘 통합 TOP 100(total.html 과 같은 점수, 몰당 최대 10개)을 JSON으로 남기고 행 목록을 돌려준다."""
    try:
        top = bs.total_top(index, TOTAL_SNAPSHOT_N, TOTAL_SNAPSHOT_CAP)
    except Exception as e:  # 통합 점수 계산이 실패해도 날짜 페이지의 몰별 1등 표는 그대로 만든다
        print(f"[growth] 통합 스냅샷 생략: {e}")
        return []
    rows = []
    for i, it in enumerate(top, 1):
        p = it["p"]
        rows.append({"rank": i, "mall": it["m"], "mallLabel": it["ml"], "id": str(it["id"]),
                     "name": it["name"], "price": bs.num(p.get("price")) or 0,
                     "mallRank": it["rank"], "tab": it["tabLabel"], "tabKey": it["tab"], "score": round(it["score"], 1),
                     "url": p.get("productUrl") or ""})
    if write and rows:
        _dump(bs.DATA_ROOT / f"{DAILY_DIR}/ranking-{today}.json",
              {"date": today, "updatedAt": index.get("updatedAt"), "basis": "통합 점수(순위·평점·후기·상승·할인·가격 하락) · 몰당 최대 10개",
               "items": rows})
    return rows


def snapshot_html(bs, rows, pretty):
    if not rows:
        return ""
    lis = "".join(
        f'<li class="ranking-row" value="{r["rank"]}"><span class="ranking-number">{r["rank"]}</span>'
        f'<a class="ranking-name" href="{bs.app_url(r["mall"], r.get("tabKey"), r["id"])}">{escape(r["name"])}</a>'
        f'<div class="ranking-detail"><span>{escape(r["mallLabel"])} {escape(r["tab"])} {r["mallRank"]}위</span>'
        + (f' · <strong class="ranking-price">{r["price"]:,}원</strong>' if r["price"] else "")
        + '</div></li>'
        for r in rows)
    return (f'<section class="ranking-section" id="total100"><h2>{escape(pretty)} 통합 TOP {len(rows)}</h2>'
            '<p class="ranking-basis">19개 쇼핑몰 순위·평점·후기 수·순위 상승·할인율·가격 하락을 몰 안 백분위로 환산한 통합 점수 순입니다. '
            '한 몰이 목록을 채우지 않게 몰당 최대 10개까지 넣었습니다. 이날 아침 수집 기준으로 보관됩니다.</p>'
            f'<ol class="ranking-list" role="list">{lis}</ol></section>')


def link_next_day(bs, prev_day, today):
    """어제 날짜 페이지에 '다음 날 →' 링크를 한 번만 붙인다(이미 있으면 그대로)."""
    if not prev_day:
        return False
    f = bs.ROOT / bs.HISTORY_DIR / prev_day / "index.html"
    if not f.exists():
        return False
    html = f.read_text()
    if "data-next-day" in html:
        return False
    nav = (f'<nav class="ranking-jump" aria-label="다음 날짜" data-next-day>'
           f'<a href="{escape(bs.site_url(bs.HISTORY_DIR + "/" + today + "/"))}">다음 날 {escape(bs._history_pretty(today))} 기록 →</a></nav>')
    if "</main>" not in html:
        return False
    f.write_text(html.replace("</main>", nav + "\n  </main>", 1))
    return True


# ── 리포트 공유 썸네일(글자 카드) ─────────────────
def report_og(bs, name, kicker, title, lines, foot):
    """og/report-{name}.png 1200×630. Pillow·한글 폰트가 없으면 기존 og.png 를 쓴다."""
    try:
        from PIL import Image, ImageDraw
    except ImportError:
        return None
    font_path = bs._korean_font()
    if not font_path:
        return None
    w, h = bs.OG_SIZE
    img = Image.new("RGB", (w, h), "#ffffff")
    d = ImageDraw.Draw(img)
    ink, accent, muted = "#111113", "#2548bb", "#5b6070"
    d.rectangle([0, 0, 14, h], fill=accent)
    d.rectangle([0, h - 92, w, h], fill="#f2f3f7")
    f_brand, f_small = bs._load_font(font_path, 44), bs._load_font(font_path, 30)
    f_title, f_line = bs._load_font(font_path, 64), bs._load_font(font_path, 36)
    d.text((62, 44), "랭킹킹", font=f_brand, fill=ink)
    d.text((62 + d.textlength("랭킹킹", font=f_brand) + 16, 58), "· " + kicker, font=f_small, fill=muted)
    y = 126
    for line in bs._wrap(d, title, f_title, w - 124, 2):
        d.text((60, y), line, font=f_title, fill=ink)
        y += 78
    y += 10
    for line in lines[:3]:
        t = bs._wrap(d, line, f_line, w - 124, 1)[0]
        d.text((62, y), t, font=f_line, fill=accent if line is lines[0] else "#1c2233")
        y += 52
    d.text((62, h - 60), foot, font=f_small, fill=muted)
    url = "sw391011-png.github.io/rankingking"
    d.text((w - 62 - d.textlength(url, font=f_small), h - 60), url, font=f_small, fill=muted)
    out = bs.ROOT / bs.OG_DIR / f"report-{name}.png"
    out.parent.mkdir(parents=True, exist_ok=True)
    img.save(out, "PNG", optimize=True)
    return bs.BASE + f"{bs.OG_DIR}/report-{name}.png"


def share_links_html(url, text):
    from urllib.parse import quote
    u, t = quote(url, safe=""), quote(text, safe="")
    return ('<p class="ranking-links rk-sns">공유: '
            f'<a href="https://twitter.com/intent/tweet?text={t}&amp;url={u}" rel="noopener" target="_blank">X(트위터)</a> · '
            f'<a href="https://www.facebook.com/sharer/sharer.php?u={u}" rel="noopener" target="_blank">페이스북</a> · '
            '링크 복사는 아래 버튼</p>')


def article_ld(bs, url, title, desc, published, modified, image):
    return {"@type": "Article", "@id": url + "#article", "headline": title.split(" | ")[0][:110],
            "description": desc, "inLanguage": "ko-KR", "datePublished": published, "dateModified": modified,
            "image": [image], "mainEntityOfPage": url,
            "author": {"@type": "Organization", "name": bs.SITE, "url": bs.BASE},
            "publisher": {"@type": "Organization", "name": bs.SITE, "url": bs.BASE,
                          "logo": {"@type": "ImageObject", "url": bs.BASE + "icon-512.png"}}}


# ── 월간 결산 ────────────────────────────────────
def _mall_longest_first(bs, key, month_prefix):
    """그 달 rank-history 에서 1위를 가장 많은 날 지킨 상품(이름, 일수, 기록일수)."""
    rh = bs.rank_history(key)
    days = [d for d in rh.get("days") or [] if d.startswith(month_prefix)]
    if not days:
        return None
    best = None
    for pid, byday in (rh.get("ranks") or {}).items():
        if not isinstance(byday, dict):
            continue
        n = sum(1 for d in days if byday.get(d) == 1)
        if n and (best is None or n > best[1]):
            best = (pid, n)
    if not best:
        return None
    try:
        prod = (bs.data(key).get("products") or {}).get(best[0]) or {}
    except (OSError, ValueError):
        prod = {}
    return {"id": best[0], "name": prod.get("name") or "", "days": best[1], "of": len(days)}


def monthly_report(bs):
    """report/monthly/YYYY-MM.html — 이번 달 가격 많이 내린·오른 상품과 몰별 1위 최장 유지 상품."""
    today = bs.kst_now().date()
    first = today.replace(day=1)
    w = build_weekly.compute(list(bs.MALLS), window=max(1, (today - first).days))
    if not w["latest"]:
        return None
    latest = w["latest"]
    if latest.month == 12 and (bs.ROOT / "yearend" / f"{latest.year}.html").exists():
        # 12월은 연말 결산(yearend/YYYY.html)이 같은 기간·같은 목록을 이미 다룬다. 겹치는 페이지를 만들지 않고
        # 결산 목록(report/)에서 연말 결산을 12월 결산으로 잇는다.
        return None
    ym = f"{latest.year}-{latest.month:02d}"
    label = f"{latest.year}년 {latest.month}월"
    path = f"{REPORT_DIR}/monthly/{ym}.html"
    title = f"{label} 쇼핑몰 결산 — 가격 많이 내린·오른 상품 TOP 10, 몰별 1위 | 랭킹킹"
    since = w["window_start"]
    basis = f"{since.month}월 {since.day}일 이후 첫 관측가 → {latest.month}월 {latest.day}일 관측가"
    desc = (f"{label} 19개 쇼핑몰 랭킹에서 가격이 내린 상품 {w['drop_count']}개·오른 상품 {w['rise_count']}개 중 "
            "변동 폭이 큰 10개씩과 몰별로 1위를 가장 오래 지킨 상품을 정리했습니다.")
    pages = {(m["m"], str(m["id"])): m["path"] for m in bs.ITEM_MADE}

    def rows(lst):
        out = []
        for i, r in enumerate(lst[:10], 1):
            href = (escape(bs.site_url(pages[(r["mall"], str(r["id"]))])) if (r["mall"], str(r["id"])) in pages
                    else bs.app_url(r["mall"], r.get("tab"), r["id"]))
            out.append(f'<li class="ranking-row" value="{i}"><span class="ranking-number">{i}</span>'
                       f'<a class="ranking-name" href="{href}">{escape(r["name"])}</a>'
                       f'<div class="ranking-detail"><span>{escape(r["label"])}</span> · '
                       f'{r["old"]:,}원 → <strong class="ranking-price">{r["now"]:,}원</strong> '
                       f'({r["change"] * 100:+.0f}%, {escape(r["since"][5:].replace("-", "/"))}부터)</div></li>')
        return "".join(out)

    month_prefix = ym + "-"
    firsts = []
    for key in bs.MALLS:
        b = _mall_longest_first(bs, key, month_prefix)
        if b and b["name"]:
            lab = bs.data(key)["label"]
            firsts.append(f'<tr><th scope="row">{bs.link("malls/" + key + ".html", lab)}</th>'
                          f'<td>{escape(bs.short(b["name"], 44))}</td><td class="num">{b["days"]}일 / {b["of"]}일</td></tr>')
    lead = w["drops"][0] if w["drops"] else None
    existing = bs.ROOT / bs.OG_DIR / f"report-{ym}.png"
    og = (bs.BASE + f"{bs.OG_DIR}/report-{ym}.png" if existing.exists() else None) if bs.CHECK_MODE else report_og(bs, ym, "월간 결산", f"{label} 쇼핑몰 결산",
                   ([f"가장 많이 내린 상품 {lead['change'] * 100:+.0f}%", bs.short(lead["name"], 30)] if lead else [])
                   + [f"가격 내림 {w['drop_count']}개 · 오름 {w['rise_count']}개"],
                   f"{latest.month}월 {latest.day}일 기준 · 매일 갱신") or bs.OG_IMAGE
    url = bs.site_url(path)
    content = (
        f'<section class="ranking-hero"><h1>{escape(title.split(" | ")[0])}</h1><p>{escape(desc)}</p>'
        f'<p>관측 기준 <time datetime="{latest.isoformat()}">{latest.month}월 {latest.day}일</time> · 달이 끝날 때까지 매일 갱신하고, 다음 달부터는 그대로 보관합니다.</p>'
        f'<nav class="ranking-jump" aria-label="바로가기"><a href="#drops">많이 내린 10개</a><a href="#rises">많이 오른 10개</a><a href="#firsts">몰별 1위</a></nav>'
        f'<p class="ranking-links">{bs.link(REPORT_DIR + "/", "결산 리포트 모아보기")} · {bs.link("weekly/", "주간 가격·순위 변동")} · {bs.link("history/", "날짜별 1등 기록")}</p>'
        + share_links_html(url, f"{label} 쇼핑몰 결산 — 가격 많이 내린 상품 TOP 10") + '</section>'
        f'<section class="ranking-section" id="drops"><h2>{escape(label)} 가격 많이 내린 상품 TOP {min(10, len(w["drops"]))}</h2>'
        f'<p class="ranking-basis">{escape(basis)}. 3% 미만·100원 미만·50% 넘는 변동(옵션·표시 방식 변경일 수 있음)은 뺐습니다.</p>'
        + (f'<ol class="ranking-list" role="list">{rows(w["drops"])}</ol>' if w["drops"] else "<p>해당 상품이 없어요.</p>") + '</section>'
        f'<section class="ranking-section" id="rises"><h2>{escape(label)} 가격 많이 오른 상품 TOP {min(10, len(w["rises"]))}</h2>'
        f'<p class="ranking-basis">{escape(basis)}. 기준은 위와 같습니다.</p>'
        + (f'<ol class="ranking-list" role="list">{rows(w["rises"])}</ol>' if w["rises"] else "<p>해당 상품이 없어요.</p>") + '</section>'
        f'<section class="ranking-section" id="firsts"><h2>몰별로 1위를 가장 오래 지킨 상품</h2>'
        '<p class="ranking-basis">랭킹킹이 이 달에 날짜별로 남긴 순위 기록에서, 몰의 첫 번째 랭킹 1위에 오른 날이 가장 많은 상품입니다. 기록일수는 그 몰의 순위를 남긴 날 수예요.</p>'
        + (f'<div class="cmp-table"><table><thead><tr><th scope="col">쇼핑몰</th><th scope="col">상품</th><th scope="col">1위 일수</th></tr></thead><tbody>{"".join(firsts)}</tbody></table></div>'
           if firsts else "<p>아직 순위 기록이 쌓이지 않았어요.</p>") + '</section>'
        '<section><h2>읽는 법</h2><p>가격은 매일 아침 각 몰 랭킹에서 관측한 표시가이고, 쿠폰·회원 등급·옵션·배송비는 반영하지 않았습니다. 구매 전에는 판매처에서 다시 확인하세요.</p></section>'
    )
    ld = bs.ld_json({"@context": "https://schema.org", "@graph": [
        article_ld(bs, url, title, desc, first.isoformat(), latest.isoformat(), og),
        {"@type": "BreadcrumbList", "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": bs.SITE, "item": bs.BASE},
            {"@type": "ListItem", "position": 2, "name": "결산 리포트", "item": bs.BASE + REPORT_DIR + "/"},
            {"@type": "ListItem", "position": 3, "name": label + " 결산", "item": url}]}]})
    bs.page(path, title, desc, content, ranking=True, jsonld=ld, image=og, image_alt=f"{label} 쇼핑몰 결산 · 랭킹킹")
    bs.LAST_MOD[path] = latest.isoformat()
    return path


def report_index(bs):
    """report/ — 최근 12주 주간 리포트(weekly/)와 최근 6개월 월간 결산 목록."""
    weeks = sorted((p.stem for p in (bs.ROOT / "weekly").glob("*-W*.html")), reverse=True)[:12]
    months = sorted((p.stem for p in (bs.ROOT / REPORT_DIR / "monthly").glob("*.html")), reverse=True)
    made = [p.split("/")[-1][:-5] for p in bs.OUTPUT if p.startswith(REPORT_DIR + "/monthly/")]
    months = sorted(set(months) | set(made), reverse=True)[:6]
    wl = []
    for wk in weeks:
        try:
            y, n = wk.split("-W")
            a, b = build_weekly.week_range(date.fromisocalendar(int(y), int(n), 1))
            wl.append(f'<li>{bs.link(f"weekly/{wk}.html", f"{a.year}년 {a.month}월 {a.day}일~{b.month}월 {b.day}일 주간 가격·순위 변동")}</li>')
        except ValueError:
            continue
    ml = [f'<li>{bs.link(f"{REPORT_DIR}/monthly/{m}.html", m[:4] + "년 " + str(int(m[5:])) + "월 쇼핑몰 결산")}</li>' for m in months]
    for ye in sorted((bs.ROOT / "yearend").glob("*.html"), reverse=True)[:2]:
        if ye.stem.isdigit():
            ml.append(f'<li>{bs.link(f"yearend/{ye.name}", ye.stem + "년 12월·연말 결산 (몰별 1위·12월 가장 많이 내린 상품)")}</li>')
    if not weeks and not ml:
        return None
    content = (
        '<section class="ranking-hero"><h1>랭킹킹 결산 리포트</h1>'
        '<p>19개 쇼핑몰 랭킹을 매일 관측한 기록으로 주간·월간 결산을 만듭니다. 가격이 많이 내린 상품, 많이 오른 상품, 몰별 1위를 한 장으로 봅니다.</p>'
        f'<p class="ranking-links">{bs.link("total.html", "통합 랭킹 TOP 100")} · {bs.link("history/", "날짜별 1등 기록")}</p></section>'
        + (f'<section class="ranking-section"><h2>월간 결산</h2><ul>{"".join(ml)}</ul></section>' if ml else "")
        + (f'<section class="ranking-section"><h2>주간 가격·순위 변동 (최근 {len(wl)}주)</h2><ul>{"".join(wl)}</ul></section>' if wl else ""))
    path = REPORT_DIR + "/"
    bs.page(path, "랭킹킹 결산 리포트 — 주간·월간 가격 변동과 몰별 1위 | 랭킹킹",
            "19개 쇼핑몰 랭킹을 매일 관측한 기록으로 만든 주간·월간 결산 리포트 목록입니다. 가격이 내린 상품, 오른 상품, 몰별 1위를 모아 봅니다.",
            content, ranking=True, noindex=True)   # 링크 목록뿐인 얇은 페이지 → 검색 제외(2027-01-01)
    bs.LAST_MOD[path] = bs.kst_now().date().isoformat()
    return path
