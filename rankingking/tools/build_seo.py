"""Phase 8: canonical landing routes, real-date archive aliases, and WebSite search action.

The existing malls/ and history/ pages remain the only indexable versions.
Aliases never appear in the sitemap; their purpose is predictable bookmarks, not SEO page volume.
No new API or guessed archive records. All times and ranks are taken from local observations.
"""
from datetime import date, timedelta
from html import escape
import json
import re

MALL_LIMIT = 50
DISCLAIMER = "랭킹킹은 각 쇼핑몰이 공개한 랭킹을 모아 보여주는 참고 도구입니다. 실제 가격·재고·혜택은 해당 쇼핑몰에서 확인하세요."
DAY_RE = re.compile(r"\d{4}-\d{2}-\d{2}")


def day_value(value):
    try:
        value = str(value)[:10]
        return date.fromisoformat(value) if DAY_RE.fullmatch(value) else None
    except ValueError:
        return None


def recent_history_dates(bs, through=None):
    """Recent 90 calendar days, only actual canonical pages, never synthesize a missing date."""
    end = day_value(through or bs.data("index").get("updatedAt"))
    if not end:
        end = bs.kst_now().date()
    first = end - timedelta(days=89)
    actual = set()
    for path in (bs.ROOT / "history").glob("????-??-??/index.html"):
        if not path.is_file():
            continue
        d = day_value(path.parent.name)
        if d and first <= d <= end:
            actual.add(d.isoformat())
    for path in bs.OUTPUT:
        matched = re.fullmatch(r"history/(\d{4}-\d{2}-\d{2})/", path)
        if matched:
            d = day_value(matched.group(1))
            if d and first <= d <= end:
                actual.add(d.isoformat())
    return sorted(actual, reverse=True)


def alias_document(bs, canonical_path, title, desc, *, extra=''):
    """Accessible fallback link; browser navigates to the original page, crawlers do not index duplicates."""
    href = escape(bs.site_url(canonical_path), quote=True)
    return f"""<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{escape(title)} | 랭킹킹</title>
<meta name="description" content="{escape(desc, quote=True)}">
<meta name="robots" content="noindex, follow">
<link rel="canonical" href="{href}">
<meta http-equiv="refresh" content="0; url={href}">
<link rel="stylesheet" href="{escape(bs.BASE)}editorial.css?v=2">
</head>
<body><header><a href="{escape(bs.BASE)}">← 랭킹킹 홈</a></header><main>
<h1>{escape(title)}</h1>
<p>{escape(desc)}</p>
<p><a href="{href}">랭킹 기록 보기 →</a></p>
{extra}
<p>{escape(DISCLAIMER)}</p>
</main></body>
</html>
"""


def aliases(bs, index):
    count = 0
    for mall in index.get("malls", []):
        key = str(mall.get("key") or "")
        if not re.fullmatch(r"[a-z0-9-]+", key) or mall.get("cat") == "auto" or key not in bs.MALLS:
            continue
        label = str(mall.get("label") or key)
        canonical = f"malls/{key}.html"
        if canonical not in bs.OUTPUT and not (bs.ROOT / canonical).is_file():
            continue
        data = bs.data(key)
        cfg = bs.MALLS[key]
        tabs = cfg["tabs"] or tuple(data.get("tabs", {}))
        counts = [min(MALL_LIMIT, len(data["tabs"][t].get("items", []))) for t in tabs if t in data["tabs"]]
        count_line = f"첫 랭킹 목록 {counts[0]}개" if counts else "수집된 랭킹"
        observed = day_value((data.get("meta") or {}).get("updatedAt"))
        date_text = observed.isoformat() if observed else "확인 가능한 최근 기록"
        title = f"{label} 인기 순위 — {date_text}"
        desc = f"{label} 공개 순위에서 {count_line}, 가격과 공식 판매처를 확인하세요. 순위 기준과 실제 관측 시각은 원본 페이지에 표시합니다."
        bs.OUTPUT[f"{key}/ranking/"] = alias_document(bs, canonical, title, desc)
        count += 1
    days = recent_history_dates(bs, index.get("updatedAt"))
    for d in days:
        bs.OUTPUT[f"archive/{d}/"] = alias_document(
            bs, f"history/{d}/", f"{d} 랭킹 아카이브",
            f"{d} 실제 관측된 쇼핑몰 1위 기록과 해당 날짜에 남긴 통합 랭킹을 확인하세요.")
    if days:
        block = ('<section class="ranking-section" id="daily-archives"><h2>최근 90일 날짜별 랭킹 기록</h2>'
                 '<p>수집·보관된 날짜만 연결합니다. 기록이 빠진 날짜는 만들지 않으며, 통합 랭킹 스냅샷은 실제로 저장된 날만 표시됩니다.</p>'
                 '<ul>' + ''.join(f'<li>{bs.link(f"history/{d}/", d + " 관측 기록")}</li>' for d in days)
                 + '</ul></section>')
        html = bs.OUTPUT.get("archive/")
        if html:
            bs.OUTPUT["archive/"] = html.replace("</main>", block + "\n  </main>", 1)
    return count, len(days)


def search_action(bs):
    """Attach SearchAction only to the existing real HTML search function, not a placeholder."""
    path = "index.html"
    html = bs.OUTPUT.get(path) or (bs.ROOT / path).read_text(encoding="utf-8")
    pattern = re.compile(r'(<script\s+type="application/ld\+json"\s*>)(.*?)(</script>)', re.S)
    def amend(match):
        try:
            obj = json.loads(match.group(2))
        except json.JSONDecodeError:
            return match.group(0)
        nodes = obj.get("@graph", []) if isinstance(obj, dict) else []
        for node in nodes:
            if node.get("@type") == "WebSite" and node.get("url") == bs.BASE:
                node["potentialAction"] = {
                    "@type": "SearchAction",
                    "target": {"@type": "EntryPoint", "urlTemplate": bs.BASE + "search.html?q={search_term_string}"},
                    "query-input": "required name=search_term_string"
                }
                faq = next((n for n in nodes if n.get("@type") == "FAQPage"), {})
                for q in faq.get("mainEntity", []):
                    answer = (q.get("acceptedAnswer") or {}).get("text")
                    if isinstance(answer, str) and "몰별 TOP 30" in answer:
                        q["acceptedAnswer"]["text"] = answer.replace("몰별 TOP 30", "몰별 최대 TOP 50")
                text = json.dumps(obj, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
                return match.group(1) + text + match.group(3)
        return match.group(0)
    bs.OUTPUT[path] = pattern.sub(amend, html).replace("몰별 TOP 30", "몰별 최대 TOP 50")
