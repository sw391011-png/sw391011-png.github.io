"""🛍️ 랭킹킹 자체 수집 몰 — 텐바이텐·ABC마트 (각 몰이 공개한 베스트 목록만).

외부 수집기가 다루지 않는 몰을 GitHub Actions 에서 하루 한 번 모은다.
몰마다 robots.txt 를 확인했고(2026-12-27), 로그인·차단 우회 없이 공개 화면이 쓰는
요청을 그대로 한 번씩만 부른다.

- 텐바이텐: gateway.10x10.co.kr/exhibition/api/v2/home/best
  (www.10x10.co.kr/best-ranking/ 화면이 쓰는 베스트 목록, robots 허용·gateway 는 robots 없음)
- ABC마트: abcmart.a-rt.com/display/ranking/list (랭킹 화면 기본 목록, robots 'Allow: /')

실패한 몰은 직전 JSON 을 그대로 둔다(가짜 데이터로 덮지 않는다).
한 몰 요청이 실패하면 잠깐 쉬었다가 두 번 더 시도한다(2026-12-31 ABC마트가 한 번 시간 초과로 하루를 놓쳤다).
끝 코드: 모두 성공 0 · 일부만 실패 2 · 모두 실패 1 (Actions 에서 빨간불로 보이게).
--skip-fresh: 오늘(KST) 이미 모은 몰은 건너뛴다(하루 여러 번 예약해 두고 한 번만 모으려고).
출력: data/{몰}.json, data/price-history/{몰}.json
"""
from datetime import datetime, timedelta, timezone
from html import unescape
import json
import re
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"
KST = timezone(timedelta(hours=9))
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36"

TENBYTEN_API = "https://gateway.10x10.co.kr/exhibition/api/v2/home/best"
TENBYTEN_PAGE = "https://www.10x10.co.kr/best-ranking/"
TRIES = 3                   # 몰마다 최대 시도 횟수
RETRY_WAIT = 20             # 재시도 전 기다림(초), 시도마다 늘어남
TENBYTEN_TOP = 100          # 베스트 응답은 500개까지 오지만 상위 100개만 둔다
ABC_LIST = "https://abcmart.a-rt.com/display/ranking/list"
ABC_PAGE = "https://abcmart.a-rt.com/display/ranking/main?searchChnnlNo=10001&tabGbn=R&searchType=V&rowsPerPage=40"


def fetch(url, referer=None, opener=urllib.request.urlopen, xhr=False):
    headers = {"User-Agent": UA, "Accept-Language": "ko-KR,ko;q=0.9"}
    if referer:
        headers["Referer"] = referer
    if xhr:
        headers["X-Requested-With"] = "XMLHttpRequest"
    with opener(urllib.request.Request(url, headers=headers), timeout=30) as r:
        return r.read().decode("utf-8", "ignore")


def to_int(v):
    try:
        return int(float(str(v).replace(",", "")))
    except (TypeError, ValueError):
        return 0


def product(pid, name, *, brand="", price=0, base=0, rate=0, image="", url="", cat="", rating=0, reviews=0,
            flags=(), specs=()):
    price, base = to_int(price), to_int(base)
    return {
        "id": str(pid), "name": name, "brand": brand, "price": price,
        "priceText": f"{price:,}" if price else "",
        "basePrice": base if base and base > price else None,
        "discountRate": to_int(rate), "image": image, "productUrl": url, "reviewUrl": url,
        "rating": float(rating or 0), "reviews": to_int(reviews),
        "category": {"large": cat, "middle": "", "small": ""}, "categoryText": cat,
        "summary": "", "use": "", "tips": [], "audience": "", "pair": "",
        "specs": [s for s in specs if s.get("value")], "official": "", "caution": "", "reviewSample": [],
        "stats": {"rating": float(rating or 0), "reviews": to_int(reviews)} if reviews else {},
        "flags": list(flags), "extra": {"상품번호": str(pid)},
    }


# ── 텐바이텐 ─────────────────────────────────────────────
def parse_tenbyten(text):
    body = json.loads(text)
    rows = ((body or {}).get("result") or {}).get("products") or []
    if not rows:
        raise ValueError("텐바이텐 베스트 목록이 비어 있음")
    out = []
    for n, r in enumerate(rows[:TENBYTEN_TOP], 1):
        pid = to_int(r.get("itemId"))
        name = str(r.get("itemName") or "").strip()
        if not pid or not name:
            continue
        badges = [b.get("name") for b in (r.get("badges") or []) if isinstance(b, dict) and b.get("name")]
        flags = (["품절"] if r.get("isSoldout") else []) + [b for b in badges if b == "무료배송"]
        review = r.get("review") or {}
        p = product(pid, name, brand=str(r.get("brandName") or ""), price=r.get("sellPrice"),
                    base=r.get("originPrice"), rate=r.get("discountRate"), image=str(r.get("basicImage") or ""),
                    url=f"https://www.10x10.co.kr/shopping/category_prd.asp?itemid={pid}",
                    cat=str(r.get("categoryName") or "디자인·문구"), rating=review.get("rating") or 0,
                    reviews=review.get("totalCount") or 0, flags=flags,
                    specs=[{"label": "브랜드", "value": str(r.get("brandName") or "")},
                           {"label": "배송", "value": " · ".join(badges)}])
        out.append((to_int(r.get("rank")) or n, p))
    return out


# ── ABC마트 ──────────────────────────────────────────────
LI_RE = re.compile(r'<li class="col-list-item prod-item([^"]*)" data-product-no="(\d+)">(.*?)(?=<li class="col-list-item prod-item|</ul>)', re.S)


def _text(pattern, chunk):
    m = re.search(pattern, chunk, re.S)
    return unescape(re.sub(r"<[^>]+>", "", m.group(1))).strip() if m else ""


def parse_abcmart(html):
    out = []
    for n, (cls, pid, chunk) in enumerate(LI_RE.findall(html), 1):
        name = _text(r'<span class="prod-name">(?:<span class="badge-gender"[^>]*>[^<]*</span>)?(.*?)</span>', chunk)
        if not name:
            continue
        gender = _text(r'<span class="badge-gender"[^>]*>([^<]*)</span>', chunk)
        img = re.search(r'<img src="([^"]+)" alt="MAIN"', chunk)
        rank = to_int(_text(r'<span class="ranking[^"]*">(\d+)</span>', chunk)) or n
        rate = re.search(r'price-sale-percent">\[(\d+)%\]', chunk)
        flags = ["품절"] if re.search(r"sold-?out", cls, re.I) else []
        p = product(pid, name, brand=_text(r'<span class="prod-brand">(.*?)</span>', chunk),
                    price=_text(r'<span class="price-cost">(.*?)</span>', chunk),
                    base=_text(r'<span class="price-normal-cost">(.*?)</span>', chunk),
                    rate=rate.group(1) if rate else 0,
                    image=img.group(1).split("?")[0] if img else "",
                    url=f"https://abcmart.a-rt.com/product?prdtNo={pid}", cat="신발·패션", flags=flags,
                    specs=[{"label": "브랜드", "value": _text(r'<span class="prod-brand">(.*?)</span>', chunk)},
                           {"label": "구분", "value": gender}])
        out.append((rank, p))
    if not out:
        raise ValueError("ABC마트 랭킹 목록이 비어 있음")
    return out


MALLS = {
    "tenbyten": dict(
        label="텐바이텐", emoji="🎀", basis="텐바이텐 공식 베스트 랭킹", source=TENBYTEN_PAGE,
        tab="best", tab_label="베스트", fetch=lambda op: fetch(TENBYTEN_API, TENBYTEN_PAGE, op),
        parse=parse_tenbyten,
        note="텐바이텐 베스트 랭킹 화면이 공개한 순서입니다. 평점·후기 수는 텐바이텐 표시 기준이에요.",
    ),
    "abcmart": dict(
        label="ABC마트", emoji="👟", basis="ABC마트 공식 랭킹 (ABC마트 채널)", source=ABC_PAGE,
        tab="ranking", tab_label="랭킹",
        fetch=lambda op: fetch(ABC_LIST + "?" + urllib.parse.urlencode(
            {"searchChnnlNo": "10001", "tabGbn": "R", "searchType": "V", "rowsPerPage": "40", "pageNumber": "1"}),
            ABC_PAGE, op, xhr=True),
        parse=parse_abcmart,
        note="ABC마트 랭킹 화면 기본 목록(ABC마트 채널 40개)의 순서입니다. 사이즈별 재고는 상품 페이지에서 확인하세요.",
    ),
}


def load(path, default):
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return default


def build(key, rows, prev, when):
    cfg = MALLS[key]
    old = {it["id"]: it["rank"] for t in ((prev or {}).get("tabs") or {}).values() for it in t.get("items", [])}
    items, products = [], {}
    for rank, p in sorted(rows, key=lambda x: x[0]):
        if p["id"] in products:
            continue
        delta, badges = None, []
        if old:
            if p["id"] in old:
                delta = old[p["id"]] - rank
            else:
                badges.append("NEW")
        items.append({"id": p["id"], "rank": rank, "delta": delta, "rise": max(delta or 0, 0), "badges": badges})
        products[p["id"]] = p
    counts = {}
    for p in products.values():
        counts[p["categoryText"]] = counts.get(p["categoryText"], 0) + 1
    return {
        "key": key, "label": cfg["label"], "emoji": cfg["emoji"],
        "meta": {
            "updatedAt": when.isoformat(),
            "updatedLabel": f"{when.year}년 {when.month}월 {when.day}일 {when:%H:%M}",
            "basis": cfg["basis"], "sourceUrl": cfg["source"],
            "categories": sorted(([k, v] for k, v in counts.items()), key=lambda x: -x[1]),
            "productCount": len(products), "itemCount": len(items), "note": cfg["note"],
        },
        "tabs": {cfg["tab"]: {"label": cfg["tab_label"], "desc": f"{cfg['label']} {cfg['tab_label']} {len(items)}",
                              "basis": cfg["basis"], "sourceUrl": cfg["source"], "count": len(items), "items": items}},
        "products": products,
    }


def update_history(key, hist, products, day):
    hist = hist if isinstance(hist, dict) and isinstance(hist.get("days"), list) else {}
    days, series = list(hist.get("days") or []), dict(hist.get("series") or {})
    if not days or days[-1] != day:
        days.append(day)
        series = {k: list(v) + [None] for k, v in series.items()}
    for pid, p in products.items():
        row = list(series.get(pid) or [])
        row += [None] * (len(days) - len(row))
        if p.get("price"):
            row[-1] = p["price"]
        series[pid] = row
    return {"version": 1, "mall": key, "days": days, "series": series}


def is_fresh(path, today):
    """오늘(KST) 이미 모은 자료인지."""
    return str(((load(path, {}) or {}).get("meta") or {}).get("updatedAt") or "")[:10] == today


def fetch_rows(cfg, opener, sleep, key):
    for attempt in range(1, TRIES + 1):
        try:
            return cfg["parse"](cfg["fetch"](opener))
        except Exception as e:  # noqa: BLE001 — 시간 초과·일시 오류는 다시 시도
            if attempt == TRIES:
                raise
            print(f"[{key}] {attempt}번째 시도 실패, {RETRY_WAIT * attempt}초 뒤 다시: {str(e)[:120]}")
            sleep(RETRY_WAIT * attempt)


def main(opener=urllib.request.urlopen, sleep=time.sleep, data_dir=None, only=None, skip_fresh=False):
    data_dir = Path(data_dir or DATA)
    ok = failed = 0
    today = datetime.now(KST).date().isoformat()
    for n, (key, cfg) in enumerate(MALLS.items()):
        if only and key not in only:
            continue
        out = data_dir / f"{key}.json"
        if skip_fresh and is_fresh(out, today):
            print(f"[{key}] 오늘 이미 모음 — 건너뜀")
            ok += 1
            continue
        if n:
            sleep(3)
        try:
            rows = fetch_rows(cfg, opener, sleep, key)
        except Exception as e:  # noqa: BLE001 — 한 몰의 실패가 다른 몰을 막지 않게
            print(f"[{key}] 실패 — 직전 자료 유지: {str(e)[:160]}")
            failed += 1
            continue
        when = datetime.now(KST).replace(microsecond=0)
        obj = build(key, rows, load(out, {}), when)
        out.write_text(json.dumps(obj, ensure_ascii=False, indent=1), encoding="utf-8")
        hpath = data_dir / "price-history" / f"{key}.json"
        hpath.parent.mkdir(parents=True, exist_ok=True)
        hist = update_history(key, load(hpath, {}), obj["products"], when.date().isoformat())
        hpath.write_text(json.dumps(hist, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        ok += 1
        print(f"[{key}] {obj['meta']['itemCount']}개 저장")
    if not failed:
        return 0
    return 2 if ok else 1


if __name__ == "__main__":
    sys.exit(main(skip_fresh="--skip-fresh" in sys.argv[1:]))
