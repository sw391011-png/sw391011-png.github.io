"""🛒 쿠팡 수집기 — 쿠팡 파트너스 Open API(카테고리별 베스트 상품)만 쓴다.

- 웹 페이지는 읽지 않는다. 쿠팡 웹은 자동 수집을 막고(Akamai 403) robots.txt 도 막혀 있다.
- 키는 환경 변수 COUPANG_ACCESS_KEY / COUPANG_SECRET_KEY 로만 받는다(GitHub Secrets).
  키가 없으면 아무것도 바꾸지 않고 조용히 끝낸다(exit 0).
- 호출 수: 하루 1회 실행, 카테고리 6개 = 6회. 파트너스 API는 시간당 호출이 많으면 계정을
  24시간 정지하므로(약 30회/시간) 재시도 반복 없이 카테고리마다 5초씩 쉬어 간다.
- API가 준 값(순위·상품명·가격·이미지·파트너스 링크·로켓/무료배송 여부)만 저장한다.
  상품 링크는 API가 준 파트너스 링크(productUrl) 그대로 쓰며, 이 링크가 보이는 페이지에는
  build_static 이 쿠팡 파트너스 대가성 문구를 붙인다.
- 실패한 카테고리는 직전 JSON 의 같은 탭을 그대로 둔다(가짜 데이터로 덮지 않는다).
  키가 있는데 모든 호출이 실패하면 exit 1 로 끝내 Actions 에서 바로 보이게 한다.

출력
- data/coupang.json               : 다른 몰과 같은 형식(meta·tabs·products)
- data/price-history/coupang.json : 날짜별 관측가(build_deal_signals·상품 기록 페이지용)
"""
from datetime import datetime, timedelta, timezone
import hashlib
import hmac
import json
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"
OUT = DATA / "coupang.json"
HIST = DATA / "price-history" / "coupang.json"
KST = timezone(timedelta(hours=9))

DOMAIN = "https://api-gateway.coupang.com"
BEST_PATH = "/v2/providers/affiliate_open_api/apis/openapi/products/bestcategories/{cid}"
LIMIT = 50            # 카테고리당 상위 50개(API 최대 100)
PAUSE_SEC = 5         # 호출 사이 쉬는 시간
SOURCE_URL = "https://www.coupang.com/"
BASIS = "쿠팡 파트너스 Open API 카테고리별 베스트 상품"
DISCLOSURE = "이 포스팅은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다."

# 탭 키 -> (쿠팡 카테고리 ID, 이름)
CATEGORIES = [
    ("living", 1014, "생활용품"),
    ("food", 1012, "식품"),
    ("beauty", 1010, "뷰티"),
    ("digital", 1016, "가전디지털"),
    ("kitchen", 1013, "주방용품"),
    ("health", 1024, "헬스/건강식품"),
]


def now_kst():
    return datetime.now(KST).replace(microsecond=0)


def label_of(dt):
    return f"{dt.year}년 {dt.month}월 {dt.day}일 {dt:%H:%M}"


def authorization(method, path, query, access_key, secret_key, when=None):
    """쿠팡 파트너스 HMAC 서명: signed-date + method + path + query 를 HmacSHA256."""
    when = when or datetime.now(timezone.utc)
    signed = when.strftime("%y%m%dT%H%M%SZ")
    message = signed + method + path + query
    sig = hmac.new(secret_key.encode("utf-8"), message.encode("utf-8"), hashlib.sha256).hexdigest()
    return f"CEA algorithm=HmacSHA256, access-key={access_key}, signed-date={signed}, signature={sig}"


def fetch_best(cid, access_key, secret_key, opener=urllib.request.urlopen):
    path = BEST_PATH.format(cid=cid)
    query = urllib.parse.urlencode({"limit": LIMIT})
    req = urllib.request.Request(
        f"{DOMAIN}{path}?{query}",
        headers={
            "Authorization": authorization("GET", path, query, access_key, secret_key),
            "Content-Type": "application/json;charset=UTF-8",
        },
    )
    with opener(req, timeout=30) as r:
        body = json.loads(r.read().decode("utf-8"))
    if str(body.get("rCode", "")) != "0" or not isinstance(body.get("data"), list):
        raise RuntimeError(f"rCode={body.get('rCode')} {body.get('rMessage') or body.get('message') or ''}".strip())
    return body["data"]


def to_int(v):
    try:
        return int(float(v))
    except (TypeError, ValueError):
        return 0


def product_of(row, tab_name):
    pid = str(row.get("productId") or "").strip()
    price = to_int(row.get("productPrice"))
    cat = str(row.get("categoryName") or tab_name)
    flags, specs = [], [{"label": "카테고리", "value": cat}]
    if row.get("isRocket"):
        flags.append("로켓배송")
        specs.append({"label": "배송", "value": "로켓배송"})
    if row.get("isFreeShipping"):
        flags.append("무료배송")
        specs.append({"label": "배송비", "value": "무료배송"})
    url = str(row.get("productUrl") or "")
    return {
        "id": pid,
        "name": str(row.get("productName") or "").strip(),
        "brand": "",
        "price": price,
        "priceText": f"{price:,}" if price else "",
        "basePrice": None,
        "discountRate": 0,
        "image": str(row.get("productImage") or ""),
        "productUrl": url,
        "reviewUrl": url,
        "rating": 0,
        "reviews": 0,
        "category": {"large": cat, "middle": "", "small": ""},
        "categoryText": cat,
        "summary": "",
        "use": "",
        "tips": ["가격과 배송 조건은 수집 시점 기준이라 쿠팡 상품 페이지에서 다시 확인하세요."],
        "audience": "",
        "pair": "",
        "specs": specs,
        "official": "",
        "caution": "",
        "reviewSample": [],
        "stats": {},
        "flags": flags,
        "extra": {"상품번호": pid},
    }


def load(path, default):
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return default


def build(results, prev, when):
    """results: {탭키: API data 목록 또는 None(실패)}. 실패한 탭은 직전 값을 쓴다."""
    prev_tabs = (prev or {}).get("tabs") or {}
    prev_products = (prev or {}).get("products") or {}
    tabs, products = {}, {}
    for key, cid, name in CATEGORIES:
        rows = results.get(key)
        if rows is None:
            old = prev_tabs.get(key)
            if old:
                tabs[key] = old
                for it in old.get("items", []):
                    if it["id"] in prev_products:
                        products[it["id"]] = prev_products[it["id"]]
            continue
        old_rank = {it["id"]: it["rank"] for it in (prev_tabs.get(key) or {}).get("items", [])}
        items = []
        for n, row in enumerate(sorted(rows, key=lambda r: to_int(r.get("rank")) or 9999), 1):
            p = product_of(row, name)
            if not p["id"] or not p["name"]:
                continue
            rank = to_int(row.get("rank")) or n
            delta, badges = None, []
            if old_rank:
                if p["id"] in old_rank:
                    delta = old_rank[p["id"]] - rank
                else:
                    badges.append("NEW")
            items.append({"id": p["id"], "rank": rank, "delta": delta,
                          "rise": max(delta or 0, 0), "badges": badges})
            products.setdefault(p["id"], p)
        tabs[key] = {
            "label": name,
            "desc": f"쿠팡 {name} 카테고리 베스트 {len(items)}",
            "basis": BASIS,
            "sourceUrl": SOURCE_URL,
            "count": len(items),
            "items": items,
        }
    counts = {}
    for p in products.values():
        counts[p["categoryText"]] = counts.get(p["categoryText"], 0) + 1
    return {
        "key": "coupang",
        "label": "쿠팡",
        "emoji": "🚀",
        "meta": {
            "updatedAt": when.isoformat(),
            "updatedLabel": label_of(when),
            "basis": BASIS,
            "sourceUrl": SOURCE_URL,
            "categories": sorted(([k, v] for k, v in counts.items()), key=lambda x: -x[1]),
            "productCount": len(products),
            "itemCount": sum(t["count"] for t in tabs.values()),
            "note": ("쿠팡 파트너스 Open API가 알려 준 카테고리별 베스트 순서입니다. 가격은 수집 시점 기준이라 "
                     "쿠팡에서 달라질 수 있어요. " + DISCLOSURE),
            "disclosure": DISCLOSURE,
        },
        "tabs": tabs,
        "products": products,
    }


def update_history(hist, products, day):
    hist = hist if isinstance(hist, dict) and isinstance(hist.get("days"), list) else {}
    days = list(hist.get("days") or [])
    series = dict(hist.get("series") or {})
    if not days or days[-1] != day:
        days.append(day)
        for sid in series:
            series[sid] = list(series[sid]) + [None]
    idx = len(days) - 1
    for pid, p in products.items():
        row = list(series.get(pid) or [])
        row += [None] * (len(days) - len(row))
        if p.get("price"):
            row[idx] = p["price"]
        series[pid] = row
    return {"version": 1, "mall": "coupang", "days": days, "series": series}


def main(opener=urllib.request.urlopen, sleep=time.sleep, env=os.environ):
    ak, sk = env.get("COUPANG_ACCESS_KEY", "").strip(), env.get("COUPANG_SECRET_KEY", "").strip()
    if not ak or not sk:
        print("[coupang] COUPANG_ACCESS_KEY·COUPANG_SECRET_KEY 가 없어 건너뜁니다.")
        return 0
    results, ok = {}, 0
    for n, (key, cid, name) in enumerate(CATEGORIES):
        if n:
            sleep(PAUSE_SEC)
        try:
            rows = fetch_best(cid, ak, sk, opener=opener)
            results[key] = rows
            ok += 1
            print(f"[coupang] {name}: {len(rows)}개")
        except (urllib.error.URLError, RuntimeError, ValueError, OSError) as e:
            results[key] = None
            # 응답 본문에 키가 섞일 일은 없지만, 오류 문구만 짧게 남긴다.
            print(f"[coupang] {name}: 실패 — {str(e)[:160]}")
    if not ok:
        print("[coupang] 모든 카테고리 호출이 실패해 직전 자료를 그대로 둡니다.")
        return 1
    when = now_kst()
    obj = build(results, load(OUT, {}), when)
    OUT.write_text(json.dumps(obj, ensure_ascii=False, indent=1), encoding="utf-8")
    HIST.parent.mkdir(parents=True, exist_ok=True)
    hist = update_history(load(HIST, {}), obj["products"], when.date().isoformat())
    HIST.write_text(json.dumps(hist, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"[coupang] 상품 {obj['meta']['productCount']}개 · 순위 {obj['meta']['itemCount']}건 저장")
    return 0


if __name__ == "__main__":
    sys.exit(main())
