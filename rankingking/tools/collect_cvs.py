"""🏪 편의점 행사상품 수집기 — 공식 홈페이지에서만 모은다.

- CU: cu.bgfretail.com /event/plusAjax.do (공식 '행사 상품' 목록, 페이지별 HTML)
- 세븐일레븐: www.7-eleven.co.kr /product/presentList.asp + /product/listMoreAjax.asp (공식 '이달의 증정할인')
- 이마트24: emart24.co.kr /goods/event?align=POPULAR (공식 '인기순' 정렬, 10페이지 중복 제거)
- GS25: 공식 웹 목록 없음(우리동네GS 앱 전용, 2026-09~) → excluded 로 기록만 한다.

주의
- 편의점 공식 페이지가 접근을 막거나 이 실행 환경의 네트워크에서 닿지 않으면,
  그 브랜드는 직전 JSON을 그대로 두고 상태만 로그로 남긴다(가짜 데이터로 덮지 않는다).
- 사진은 공식 페이지가 쓰는 주소 그대로다. 세븐일레븐은 robots.txt 가 /upload/ 를
  막아(Disallow: /upload/) 사진을 넣지 않는다.
- 타사 집계 사이트·조회수는 읽지 않는다.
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
DATA_DIR = ROOT / "data" / "cvs"
KST = timezone(timedelta(hours=9))
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36"

CU_URL = "https://cu.bgfretail.com/event/plus.do?category=event&depth2=3&sf=N"
CU_AJAX = "https://cu.bgfretail.com/event/plusAjax.do"
SEVEN_URL = "https://www.7-eleven.co.kr/product/presentList.asp"
SEVEN_AJAX = "https://www.7-eleven.co.kr/product/listMoreAjax.asp"
EMART_URL = "https://emart24.co.kr/goods/event"
GS25_URL = "https://gs25.gsretail.com/"


def now_iso():
    return datetime.now(KST).replace(microsecond=0).isoformat()


def label_now(iso):
    return iso[:16].replace("T", " ")


def fetch(url, data=None, timeout=20, referer=None):
    headers = {"User-Agent": UA, "Accept-Language": "ko-KR,ko;q=0.9"}
    if referer:
        headers["Referer"] = referer
    body = None
    if data is not None:
        body = urllib.parse.urlencode(data).encode()
        headers["Content-Type"] = "application/x-www-form-urlencoded"
    req = urllib.request.Request(url, data=body, headers=headers)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        raw = r.read()
    return raw.decode("utf-8", "ignore")


def _price(text):
    m = re.sub(r"[^0-9]", "", text or "")
    return int(m) if m else 0


# ── CU ────────────────────────────────────────────────────────────────
def parse_cu(html, offset=0):
    items = []
    for part in html.split('<li class="prod_list">')[1:]:
        m = re.search(r"view\((\d+)\)", part)
        nm = re.search(r'<div class="name"><p>(.*?)</p>', part, re.S)
        pr = re.search(r'<div class="price"><strong>([\d,]+)</strong>', part)
        if not nm:
            continue
        pm = re.search(r'<div class="badge">.*?<span[^>]*>([^<]+)</span>', part, re.S)
        promo = unescape(pm.group(1)).strip() if pm else ""
        tags = []
        tg = re.search(r'<div class="tag">(.*?)</div>', part, re.S)
        if tg:
            if 'class="new"' in tg.group(1):
                tags.append("NEW")
            if 'class="best"' in tg.group(1):
                tags.append("best")
        im = re.search(r'<img[^>]*src="([^"]+)"[^>]*class="prod_img"', part)
        if not im:
            im = re.search(r'<img[^>]*class="prod_img"[^>]*src="([^"]+)"', part)
        img = im.group(1) if im else ""
        if img.startswith("//"):
            img = "https:" + img
        items.append({"id": m.group(1) if m else "", "name": unescape(nm.group(1)).strip(),
                      "price": _price(pr.group(1) if pr else ""), "promo": promo, "tags": tags,
                      "image": img if img.startswith("https://") else ""})
    return items


def collect_cu(max_pages=3):
    out, seen = [], set()
    for page in range(1, max_pages + 1):
        html = fetch(CU_AJAX, {"listType": 0, "pageIndex": page, "searchCondition": "", "user_id": ""},
                     referer=CU_URL)
        got = parse_cu(html)
        new = [x for x in got if x["name"] and x["name"] not in seen]
        if not new:
            break
        for x in new:
            seen.add(x["name"])
        out.extend(new)
        time.sleep(0.4)
    for i, it in enumerate(out, 1):
        it["rank"] = i
    return out


# ── 세븐일레븐 ─────────────────────────────────────────────────────────
def parse_seven(html):
    items = []
    for part in re.split(r"<li[^>]*>", html):
        m = re.search(r"fncGoView\('(\d+)'\)", part)
        if not m:
            continue
        nm = re.search(r'<div class="name"[^>]*>(.*?)</div>', part, re.S)
        pr = re.search(r'<div class="price"[^>]*>.*?<span[^>]*>([\d,]+)</span>', part, re.S)
        if not nm:
            continue
        tags = []
        for t in re.findall(r"<li[^>]*>(.*?)</li>", part, re.S):
            t = unescape(t).strip()
            if t in ("PB", "NEW", "BEST"):
                tags.append(t)
        items.append({"id": m.group(1), "name": unescape(nm.group(1)).strip(),
                      "price": _price(pr.group(1) if pr else ""), "promo": "", "tags": tags, "image": ""})
    return items


def collect_seven(pages=4):
    # 공식 목록은 1+1(pTab=1) · 2+1(pTab=2) 탭이 있다. 첫 목록은 presentList.asp 에서 받는다.
    out, seen = [], set()
    for tab, promo in ((1, "1+1"), (2, "2+1")):
        html = fetch(f"{SEVEN_URL}?pTab={tab}", referer=SEVEN_URL)
        chunk = parse_seven(html)
        cur = 1
        while chunk and cur < pages:
            cur += 1
            more = fetch(SEVEN_AJAX, {"intPageSize": 10, "intCurrPage": cur, "cateCd1": "", "cateCd2": "",
                                      "cateCd3": "", "pTab": tab}, referer=SEVEN_URL)
            got = parse_seven(more)
            if not got:
                break
            chunk.extend(got)
            time.sleep(0.4)
        for x in chunk:
            x["promo"] = promo
            if x["name"] and x["name"] not in seen:
                seen.add(x["name"])
                out.append(x)
    for i, it in enumerate(out, 1):
        it["rank"] = i
    return out


# ── 이마트24 ───────────────────────────────────────────────────────────
EMART_PROMO = {"1 + 1": "1+1", "2 + 1": "2+1"}


def parse_emart(html):
    items = []
    for part in html.split('<div class="itemWrap">')[1:]:
        nm = re.search(r'<div class="itemtitle">\s*<p>\s*<a[^>]*>(.*?)</a>', part, re.S)
        if not nm:
            continue
        pr = re.search(r'class="price">(.*?)</a>', part, re.S)
        bd = re.search(r'<span class="[^"]*floatR"[^>]*>([^<]*)</span>', part, re.S)
        img = re.search(r'<img[^>]*src="([^"]+)"', part)
        nw = re.search(r'<span class="floatL"[^>]*>([^<]*)</span>', part)
        name = re.sub(r"\s+", " ", unescape(nm.group(1))).strip()
        promo = unescape(bd.group(1)).strip() if bd else ""
        items.append({"id": "", "name": name, "price": _price(pr.group(1) if pr else ""),
                      "promo": EMART_PROMO.get(promo, promo),
                      "tags": ["NEW"] if (nw and "NEW" in nw.group(1)) else [],
                      "image": img.group(1) if img else ""})
    return items


def collect_emart24(pages=10):
    out, seen = [], set()
    for page in range(1, pages + 1):
        q = urllib.parse.urlencode({"search": "", "page": page, "category_seq": "",
                                    "base_category_seq": "", "align": "POPULAR"})
        html = fetch(f"{EMART_URL}?{q}", referer=EMART_URL)
        for x in parse_emart(html):
            if x["name"] and x["name"] not in seen and x["price"] > 0:
                seen.add(x["name"])
                out.append(x)
        time.sleep(0.5)
        if len(out) >= 500:
            break
    for i, it in enumerate(out, 1):
        it["rank"] = i
    return out


# ── 저장 ───────────────────────────────────────────────────────────────
def _write(key, payload):
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    (DATA_DIR / f"{key}.json").write_text(json.dumps(payload, ensure_ascii=False, indent=1))


def _load(key):
    try:
        return json.loads((DATA_DIR / f"{key}.json").read_text())
    except (OSError, ValueError):
        return None


META = {
    "cu": dict(label="CU", source="CU 공식 홈페이지 행사 상품(증정상품)", sourceUrl=CU_URL,
               basis="CU 공식 홈페이지 '행사 상품' 목록에 공개된 순서(공식 페이지 노출순)를 그대로 순위로 옮겼습니다. 판매량·매출 순위가 아닙니다.",
               caution="일부 행사상품은 조기에 품절될 수 있으니 방문 전 점포에 문의하세요. 점포별 재고·가격·행사가 다를 수 있습니다."),
    "seven": dict(label="세븐일레븐", source="세븐일레븐 공식 홈페이지 '이달의 증정할인'", sourceUrl=SEVEN_URL,
                  basis="세븐일레븐 공식 홈페이지 이달의 증정할인 목록에 공개된 순서(공식 페이지 노출순)를 그대로 순위로 옮겼습니다. 판매량·매출 순위가 아닙니다.",
                  caution="전국 점포에서 진행하지만 일부 점포는 제외될 수 있습니다. 점포별 재고·가격이 다를 수 있습니다."),
    "emart24": dict(label="이마트24", source="이마트24 공식 홈페이지 '행사 상품' (공식 정렬: 인기순)",
                    sourceUrl=EMART_URL + "?search=&page=1&category_seq=&base_category_seq=&align=POPULAR",
                    basis="이마트24 공식 홈페이지 행사 상품 목록을 공식 '인기순' 정렬(align=POPULAR)로 본 순서입니다. 판매량·매출 순위가 아니라 공식 페이지가 보여 주는 인기순 표시 순서입니다.",
                    caution="행사 상품은 점포별 재고·가격이 다를 수 있고 조기 종료될 수 있습니다. 구매 전 점포에 확인하세요."),
}

COLLECTORS = {"cu": collect_cu, "seven": collect_seven, "emart24": collect_emart24}


def run(only=None):
    results = {}
    for key, fn in COLLECTORS.items():
        if only and key not in only:
            continue
        meta = META[key]
        try:
            items = fn()
            if not items:
                raise ValueError("수집 결과 0개")
            prev = _load(key) or {}
            notes = list(prev.get("notes") or [])
            if key == "seven":
                notes = ["세븐일레븐 robots.txt가 /upload/ 이미지 수집을 막고 있어(Disallow: /upload/) 사진 없이 상품명·가격만 표시합니다"]
            payload = {"key": key, "label": meta["label"], "emoji": "🏪", "status": "ok",
                       "source": meta["source"], "sourceUrl": meta["sourceUrl"], "basis": meta["basis"],
                       "caution": meta["caution"], "updatedAt": now_iso(),
                       "updatedLabel": label_now(now_iso()) + " 수집",
                       "collector": "공식 페이지 수집(collect_cvs.py)",
                       "notes": notes, "total": len(items),
                       "promos": sorted({x["promo"] for x in items if x.get("promo")}),
                       "items": items}
            if key == "seven":
                payload["imagePolicy"] = "no_images_robots"
            _write(key, payload)
            results[key] = {"ok": True, "total": len(items)}
            print(f"[cvs] {key}: {len(items)}개 갱신")
        except Exception as e:  # noqa: BLE001 — 한 브랜드 실패가 다른 브랜드를 막지 않는다
            old = _load(key)
            results[key] = {"ok": False, "error": f"{type(e).__name__}: {str(e)[:120]}",
                            "kept": bool(old), "total": (old or {}).get("total", 0)}
            print(f"[cvs] {key}: 수집 실패 — 직전 자료 유지 ({type(e).__name__}: {str(e)[:80]})")

    # GS25 — 공식 웹 목록 없음: 자료를 만들지 않고 제외 상태만 기록한다.
    if not only or "gs25" in only:
        gs = {"key": "gs25", "label": "GS25", "emoji": "🏪", "status": "excluded",
              "statusNote": "GS25는 2026년 9월부터 공식 홈페이지에서 행사 상품 목록을 내리고 '우리동네GS' 앱에서만 제공합니다. 공식 웹 목록이 없어 이 페이지에서는 제외했습니다. 추정·가짜 순위는 넣지 않습니다.",
              "source": "GS25 공식 홈페이지(확인) — 행사 상품 목록 없음", "sourceUrl": GS25_URL,
              "basis": "공식 웹 목록 미공개(앱 전용)", "caution": "행사 상품은 우리동네GS 앱에서 확인하세요.",
              "updatedAt": now_iso(), "updatedLabel": label_now(now_iso()) + " 확인",
              "collector": "공식 홈페이지 확인",
              "notes": ["gs25.gsretail.com → www.gsretail.com/brand/gs25 (브랜드 소개 페이지로 이동, 상품 목록 없음)"],
              "total": 0, "promos": [], "items": []}
        _write("gs25", gs)
        results["gs25"] = {"ok": True, "excluded": True}

    else:
        gs = _load("gs25") or {}

    index = {"updatedAt": now_iso(), "mallCount": 4,
             "collected": [k for k in ("cu", "seven", "emart24") if (_load(k) or {}).get("status") == "ok"],
             "excluded": ["gs25"],
             "brands": [{"key": k, "label": (META.get(k) or {}).get("label", k.upper()),
                         "status": (_load(k) or {}).get("status", "missing"),
                         "total": (_load(k) or {}).get("total", 0)} for k in ("cu", "gs25", "seven", "emart24")]}
    (DATA_DIR / "index.json").write_text(json.dumps(index, ensure_ascii=False, indent=1))
    return results


if __name__ == "__main__":
    only = set(sys.argv[1:]) or None
    res = run(only)
    if all((v.get("ok") or v.get("excluded")) for v in res.values()):
        sys.exit(0)
    sys.exit(1)
