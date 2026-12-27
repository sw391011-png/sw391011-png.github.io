"""가격 신호(관측 이후 최저·평균 대비·거품 할인)와 23개 몰 교차 비교 자료를 만든다.

매일 08:00 갱신 파이프라인이 `build_site_data.py`(JSON 갱신) 뒤에 이 스크립트를
`build_static.py`를 통해 실행한다. 원자료만 다시 계산하므로 데이터가 덮어써져도
결과가 유지된다.

만드는 파일
- `data/deal-signals.json` : 상품별 관측 최저·최고·평균·현재가와 배지 코드
- `data/cross-mall.json`   : 이름을 정규화해 묶은 '같은/비슷한 상품' 그룹과 색인

계산 원칙
- 실제 수집한 판매가(data/price-history/{mall}.json)만 쓴다. 추정·보간 없음.
- 관측 일수가 2일 미만이면 판정하지 않고 '관측 N일차'만 남긴다.
- 다른 몰 매칭은 상품명 토큰 유사도 + 용량/수량 일치 + 브랜드 일치로 점수를 내고,
  카테고리 계열이 다르면 아예 비교하지 않는다(예: 화장품 크림 ↔ 식품 크림).
"""
from __future__ import annotations

import json
import re
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"                # 원자료: /rankingking/data/
HIST = DATA / "price-history"

SIGNALS_PATH = DATA / "deal-signals.json"
CROSS_PATH = DATA / "cross-mall.json"

MALL_FILES = [
    "daiso", "naver", "coupang", "kakao", "aliexpress", "amazonus", "amazonjp",
    "oliveyoung", "hwahae", "costco",
    "emart", "nobrand", "kurly", "uniqlo", "topten", "musinsa", "nike", "samsung",
    "muji", "hanssem", "yes24", "aladin", "kia", "hyundai", "tenbyten", "abcmart",
]

# ── 배지 판정 기준 ───────────────────────────────────────────────
MIN_OBS_FOR_VERDICT = 2      # 이 일수 미만이면 판정하지 않는다
CHEAP_MARGIN = 0.02          # 평균가보다 2% 이상 싸면 '평균보다 저렴'
WARN_MARGIN = 0.05           # 평균가보다 5% 이상 비싸면 '가격 상승 주의'
GOUGE_DISCOUNT = 30          # 표기 할인율 30% 이상 + 평균가 대비 5% 이상 비쌀 때 '거품 할인 의심'
GOUGE_GAP_MIN = 5.0
DISCOUNT_NOTE = 20           # 표기 할인율 20% 이상인데 관측 평균가 이상이면 '할인율 주의'
GOUGE_BASE_GAP = 0.8         # '정가'가 관측 최고가의 1.25배를 넘으면 실제 판매가가 아니라고 본다

# ── 이름 정규화 · 매칭 ──────────────────────────────────────────
PROMO_WORDS = {
    "단독", "특가", "초특가", "핫딜", "역대급", "무료배송", "무료", "증정", "증정품",
    "사은품", "세일", "할인", "최대", "한정", "한정판", "기획", "기획세트", "리뉴얼",
    "행사", "쿠폰", "카드", "적립", "1+1", "2+1", "3+1", "1+2", "2+2", "세트", "택1",
    "택일", "옵션", "정품", "공식", "리퍼", "미개봉", "신상품", "신제품", "베스트",
    "베스트셀러", "오늘의딜", "골드박스", "특별가", "최저가", "균일가", "박스", "구성",
    "대용량", "소형", "중형", "대형", "미니", "컬렉션", "픽", "위크", "데이", "위클리",
    "정가", "판매", "인기", "추천", "출시", "한정기획", "어워즈", "품절대란", "재입고",
    "더블기획", "트리플기획", "더블", "트리플", "세트구성", "증정기획", "단독기획",
}
GENERIC_WORDS = {
    "상품", "용품", "제품", "세트", "구성", "개입", "매입", "박스", "팩", "정", "병",
}

BRACKET_RE = re.compile(r"\[[^\]]*\]|\([^)]*\)|\{[^}]*\}|【[^】]*】|〈[^〉]*〉")
TOKEN_SPLIT_RE = re.compile(r"[^0-9a-z가-힣]+")
SIZE_RE = re.compile(
    r"(\d+(?:[.,]\d+)?)\s*(ml|l|kg|mg|g|cm|mm|m|매입|개입|롤|매|개|입|구|팩|병|정|포|봉|장|피스|인치|호|p)",
    re.IGNORECASE,
)

UNIT_CANON = {
    "ml": "ml", "l": "l", "kg": "kg", "mg": "mg", "g": "g", "cm": "cm", "mm": "mm",
    "m": "m", "매입": "매", "개입": "개", "롤": "롤", "매": "매", "개": "개", "입": "개",
    "구": "구", "팩": "팩", "병": "병", "정": "정", "포": "포", "봉": "봉", "장": "장",
    "피스": "피스", "인치": "인치", "호": "호", "p": "p",
}

MALL_FAMILY = {
    "daiso": "etc", "naver": "etc", "coupang": "etc", "kakao": "etc", "aliexpress": "etc",
    "amazonus": "etc", "amazonjp": "etc",
    "oliveyoung": "beauty", "hwahae": "beauty", "costco": "etc",
    "emart": "food", "nobrand": "food", "kurly": "food",
    "uniqlo": "fashion", "topten": "fashion", "musinsa": "fashion", "nike": "fashion",
    "samsung": "digital", "muji": "etc", "hanssem": "home", "yes24": "book", "aladin": "book",
    "kia": "auto", "hyundai": "auto",
    "tenbyten": "etc", "abcmart": "fashion",
}

# 카테고리 문구에서 계열을 찾는다(몰 기본값보다 우선).
FAMILY_RULES = [
    ("book", ("도서",)),
    ("auto", ("자동차", "차종", "승용", "rv", "상용")),
    ("beauty", ("뷰티", "스킨", "마스크", "립", "클렌징", "헤어", "바디", "선케어",
                "메이크업", "향수", "네일", "면도", "구강", "화장", "기능성", "베이스",
                "트리트먼트", "샴푸", "세럼", "토너", "로션", "에센스", "패치", "쿠션")),
    ("digital", ("디지털", "가전", "스마트폰", "tv", "냉장고", "세탁기", "에어컨",
                 "청소기", "모니터", "노트북", "태블릿", "이어폰", "헤드폰", "케이블")),
    ("food", ("식품", "냉동", "냉장", "신선", "음료", "과자", "스낵", "커피", "주류",
              "간편식", "정육", "수산", "채소", "과일", "유제품", "김치", "쌀", "소스",
              "조미", "건강식품", "영양제", "비타민", "홍삼", "베이커리", "디저트")),
    ("home", ("주방", "수납", "청소", "욕실", "인테리어", "가구", "리빙", "침구", "조명",
              "원예", "공구", "생활", "홈", "매트", "수건", "행거", "선반", "커튼",
              "소파", "침대", "책상", "의자")),
    ("fashion", ("패션", "의류", "신발", "가방", "잡화", "아우터", "상의", "바지",
                 "속옷", "홈웨어", "모자", "양말", "스니커", "티셔츠", "니트", "팬츠",
                 "원피스", "코트", "자켓", "액세서리")),
]

STOP_SIZE_UNITS = {"m"}  # '1m' 같은 값은 오탐이 많아 수량 판정에서 뺀다


def load_json(path: Path, default=None):
    try:
        with path.open(encoding="utf-8") as f:
            return json.load(f)
    except Exception:  # noqa: BLE001
        return default


def norm_text(name: str) -> str:
    s = unicodedata.normalize("NFKC", str(name or ""))
    s = s.lower().replace("&", " ")
    s = BRACKET_RE.sub(" ", s)
    # '블루100앰플' → '블루 100 앰플' 처럼 한글·숫자 경계를 나눈다(숫자는 토큰에서 빠진다).
    s = re.sub(r"(?<=[가-힣])(?=\d)|(?<=\d)(?=[가-힣])", " ", s)
    s = TOKEN_SPLIT_RE.sub(" ", s)
    return " ".join(s.split())


def size_basis_text(name: str) -> str:
    """용량·수량 판정용 문자열 — 증정·옵션 괄호만 빼고 '(2입)' '(−1,000g)' 같은 수량 표기는 남긴다."""
    s = unicodedata.normalize("NFKC", str(name or "")).lower()

    def repl(m):
        inner = m.group(0)[1:-1].strip()
        drop = inner.startswith("+") or any(
            w in inner for w in ("증정", "사은", "택1", "택일", "옵션", "무료", "리필", "기획", "쿠폰", "어워즈"))
        return " " if drop else " " + inner + " "

    return BRACKET_RE.sub(repl, s).replace("*", " x ").replace("×", " x ")


def size_tokens(name: str) -> set[str]:
    s = size_basis_text(name)
    out = set()
    for num, unit in SIZE_RE.findall(s):
        u = UNIT_CANON.get(unit.lower(), unit.lower())
        if u in STOP_SIZE_UNITS:
            continue
        n = num.replace(",", "")
        if u == "g" and float(n) >= 1000:
            out.add(f"{float(n) / 1000:g}kg")
            continue
        out.add(f"{float(n):g}{u}")
    return out


def pack_count(name: str) -> int:
    """묶음 수량(1+1, 2개입, 3매, 30롤 …). 표기가 없으면 1로 본다."""
    s = size_basis_text(name)
    count = 1
    for num, unit in SIZE_RE.findall(s):
        u = UNIT_CANON.get(unit.lower(), unit.lower())
        if u in ("개", "매", "팩", "롤", "병", "정", "포", "봉", "장", "구", "피스", "입"):
            try:
                count = max(count, int(float(num.replace(",", ""))))
            except ValueError:
                pass
    for a, b in re.findall(r"(?<!\d)(\d{1,2})\s*\+\s*(\d{1,2})(?!\d)", s):
        count = max(count, int(a) + int(b))
    if re.search(r"더블|1\s*\+\s*1", s) and count < 2:
        count = 2
    if re.search(r"트리플", s) and count < 3:
        count = 3
    return count


def core_tokens(name: str) -> set[str]:
    tokens = []
    for t in norm_text(name).split():
        if not t or t in PROMO_WORDS or t in GENERIC_WORDS:
            continue
        if re.fullmatch(r"\d{1,4}", t):
            # 연도·권수·모델 번호는 상품을 가르는 정보라 토큰으로 남긴다(2026 vs 2027, 1권 vs 2권).
            tokens.append(t)
            continue
        if re.fullmatch(r"[\d.]+", t):
            continue
        if len(t) < 2:
            continue
        # 한국어 관형격 '~의'는 상품명이 갈리는 정보가 아니다(최태성의 ↔ 최태성).
        if len(t) >= 3 and t.endswith("의"):
            t = t[:-1]
        tokens.append(t)
    # 사이즈 표기(80ml 등)는 코어 토큰에서 뺀다 — 용량은 따로 비교한다.
    tokens = [t for t in tokens if not re.fullmatch(r"\d+(?:\.\d+)?[a-z가-힣]+", t)]
    return set(tokens)


def family_of(mall: str, p: dict) -> str:
    cat = p.get("category") or {}
    blob = " ".join(str(cat.get(k) or "") for k in ("large", "middle", "small")).lower()
    if p.get("categoryText"):
        blob += " " + str(p["categoryText"]).lower()
    if blob.strip():
        for fam, words in FAMILY_RULES:
            for w in words:
                if w in blob:
                    return fam
    return MALL_FAMILY.get(mall, "etc")


def family_ok(a: str, b: str) -> bool:
    if a == b:
        return True
    if "auto" in (a, b):
        return False
    # 'etc'(마켓플레이스·판매 계열 미상)는 상대 계열과 비교를 허용하되 점수 기준을 올린다.
    return a == "etc" or b == "etc"


def edition_tag(name: str) -> str:
    """도서 상·하·중권 같은 판본 표시(제목 끝 또는 괄호 안)."""
    s = unicodedata.normalize("NFKC", str(name or "")).strip().lower()
    m = re.search(r"([상하중])\s*[)）\]]?\s*$", s)
    return m.group(1) if m else ""


def match_score(A: dict, B: dict) -> float:
    shared = A["core"] & B["core"]
    if not shared:
        return 0.0
    strict = A["family"] == "etc" or B["family"] == "etc"
    need = 3 if strict else 2
    if len(shared) < need:
        # 이름 전체가 사실상 같은 경우(도서 제목 등)만 예외로 인정한다.
        if not (len(shared) / max(1, len(A["core"] | B["core"])) >= 0.999
                and len(shared) >= 1 and max(len(x) for x in shared) >= 3):
            return 0.0
    # 묶음 수량이 다르면 다른 상품(1개 vs 2개입, 30롤 vs 40롤)
    if A["pack"] != B["pack"]:
        return 0.0
    # 용량 표기가 둘 다 있는데 하나도 겹지지 않으면 다른 상품
    if A["size"] and B["size"] and not (A["size"] & B["size"]):
        return 0.0
    # 식품은 용량이 같아야 가격 비교가 의미 있다(10kg 쌀 vs 10kg 쌀).
    if "food" in (A["family"], B["family"]):
        if not (A["size"] and B["size"] and (A["size"] & B["size"])):
            return 0.0
    cont = len(shared) / min(len(A["core"]), len(B["core"]))
    jac = len(shared) / len(A["core"] | B["core"])
    # 도서는 제목이 사실상 같아야 한다 — 한 토큰만 빠지거나 붙는 경우만 같은 책으로 본다.
    if A["family"] == B["family"] == "book":
        if (A.get("edition") or "") != (B.get("edition") or ""):
            return 0.0
        if not (A["core"] <= B["core"] or B["core"] <= A["core"]):
            return 0.0
    score = 0.55 * cont + 0.45 * jac
    if A["size"] and B["size"] and (A["size"] & B["size"]):
        score += 0.10
    if A["brand"] and B["brand"]:
        if A["brand"] == B["brand"]:
            score += 0.08
        else:
            score -= 0.12
    if strict:
        score -= 0.05
    return score


def build_signals(malls: dict[str, dict]) -> dict:
    items, days_map, newest = {}, {}, ""
    for mall, m in malls.items():
        hist = load_json(HIST / f"{mall}.json", {}) or {}
        days = hist.get("days") or []
        series = hist.get("series") or {}
        if days:
            days_map[mall] = days
        if not series:
            continue
        products = m.get("products") or {}
        for pid, arr in series.items():
            p = products.get(pid)
            if not p or not isinstance(arr, list):
                continue
            obs = [(d, int(v)) for d, v in zip(days, arr) if isinstance(v, (int, float)) and v > 0]
            if not obs:
                continue
            vals = [v for _, v in obs]
            lo, hi = min(vals), max(vals)
            avg = round(sum(vals) / len(vals))
            cur = vals[-1]
            n = len(vals)
            rec = {"n": n, "lo": lo, "hi": hi, "avg": avg, "cur": cur, "b": []}
            if n < MIN_OBS_FOR_VERDICT:
                rec["b"] = ["day1"]
            elif lo == hi:
                rec["b"] = ["flat"]
            else:
                if cur <= lo:
                    rec["b"].append("lowest")
                elif cur <= avg * (1 - CHEAP_MARGIN):
                    rec["b"].append("cheap")
                elif cur >= avg * (1 + WARN_MARGIN):
                    rec["b"].append("warn")
                disc = p.get("discountRate") or 0
                base = p.get("basePrice") or 0
                base_gap = bool(base) and hi <= base * GOUGE_BASE_GAP
                gap = (cur - avg) / avg * 100 if avg else 0
                if "lowest" not in rec["b"] and "cheap" not in rec["b"]:
                    if cur >= avg and (base_gap or (disc >= GOUGE_DISCOUNT and gap >= GOUGE_GAP_MIN)):
                        # 표기 할인폭과 실제 관측가가 크게 어긋나는 경우만 '거품 할인 의심'
                        rec["b"].append("gouge")
                    elif cur >= avg and disc >= DISCOUNT_NOTE:
                        # 할인율은 높게 적혀 있지만 관측 평균가보다는 비싼 경우
                        rec["b"].append("disc")
            # 배지가 없는 '보통' 상품도 남긴다(앱 카드의 한 줄 판정이 싸요/보통/비싸요를 모두 쓴다).
            rec["pct"] = round((cur - avg) / avg * 100, 1) if avg else 0
            items[f"{mall}:{pid}"] = rec
        newest = max(newest, (m.get("meta") or {}).get("updatedAt") or "")

    return {"version": 1, "updatedAt": newest, "days": days_map, "count": len(items), "items": items}


def build_cross(malls: dict[str, dict]) -> dict:
    entries = []
    for mall, m in malls.items():
        if mall in ("kia", "hyundai"):
            continue
        for pid, p in (m.get("products") or {}).items():
            price = p.get("price") or 0
            if not price or not p.get("productUrl"):
                continue
            core = core_tokens(p.get("name") or "")
            if not core:
                continue
            entries.append({
                "m": mall, "i": pid, "name": p.get("name") or "",
                "p": int(price), "u": p["productUrl"],
                "core": core, "size": size_tokens(p.get("name") or ""),
                "pack": pack_count(p.get("name") or ""),
                "edition": edition_tag(p.get("name") or ""),
                "brand": (p.get("brand") or "").strip().lower(),
                "family": family_of(mall, p),
            })

    # 토큰 역색인으로 후보쌍만 만든다(전체 2,400여 개 상품).
    index: dict[str, list[int]] = {}
    for idx, e in enumerate(entries):
        for t in e["core"]:
            index.setdefault(t, []).append(idx)

    pairs: dict[tuple[int, int], float] = {}
    for token, ids in index.items():
        if len(ids) < 2 or len(ids) > 260:
            continue
        for i in range(len(ids)):
            for j in range(i + 1, len(ids)):
                a, b = ids[i], ids[j]
                A, B = entries[a], entries[b]
                if A["m"] == B["m"]:
                    continue
                key = (a, b) if a < b else (b, a)
                if key in pairs:
                    continue
                if not family_ok(A["family"], B["family"]):
                    continue
                score = match_score(A, B)
                if score >= 0.70:
                    pairs[key] = score

    # 상품별 상위 4개만 남긴다.
    best: dict[int, list[tuple[float, int]]] = {}
    for (a, b), score in pairs.items():
        best.setdefault(a, []).append((score, b))
        best.setdefault(b, []).append((score, a))

    # 연결 요소(union-find)로 그룹을 만든다 — A~B, B~C면 세 상품이 한 비교 그룹.
    parent = list(range(len(entries)))

    def find(x: int) -> int:
        while parent[x] != x:
            parent[x] = parent[parent[x]]
            x = parent[x]
        return x

    def union(x: int, y: int) -> None:
        rx, ry = find(x), find(y)
        if rx != ry:
            parent[ry] = rx

    edges = set()
    edge_score: dict[tuple, float] = {}
    for idx, lst in best.items():
        lst.sort(key=lambda t: (-t[0], entries[t[1]]["m"], entries[t[1]]["i"]))
        for score, other in lst[:4]:
            key = (idx, other) if idx < other else (other, idx)
            edges.add(key)
            edge_score[key] = max(edge_score.get(key, 0.0), score)
    for a, b in edges:
        if entries[a]["m"] != entries[b]["m"]:
            union(a, b)

    grouped: dict[int, list[int]] = {}
    for idx in range(len(entries)):
        grouped.setdefault(find(idx), []).append(idx)

    groups, index_map = [], {}
    for members in grouped.values():
        malls_in = {entries[i]["m"] for i in members}
        if len(members) < 2 or len(malls_in) < 2:
            continue
        members.sort(key=lambda i: (entries[i]["p"], entries[i]["m"]))
        inside = set(members)
        scores = [s for (x, y), s in edge_score.items() if x in inside and y in inside]
        conf = round(min(scores), 2) if scores else 0.0
        gi = len(groups)
        groups.append({
            "n": len(members), "nm": len(malls_in), "s": conf,
            "it": [[entries[i]["m"], entries[i]["i"], entries[i]["name"], entries[i]["p"], entries[i]["u"]]
                   for i in members],
        })
        for i in members:
            index_map[f"{entries[i]['m']}:{entries[i]['i']}"] = gi

    newest = ""
    for m in malls.values():
        newest = max(newest, (m.get("meta") or {}).get("updatedAt") or "")
    groups.sort(key=lambda g: (-g["nm"], -g["n"], g["it"][0][2]))
    # 정렬 뒤 색인을 다시 매긴다.
    index_map = {}
    for gi, g in enumerate(groups):
        for it in g["it"]:
            index_map[f"{it[0]}:{it[1]}"] = gi

    return {
        "version": 1, "updatedAt": newest, "products": len(entries),
        "groupCount": len(groups), "same": sum(1 for g in groups if g["s"] >= 0.8),
        "index": index_map, "groups": groups,
    }


def write_if_changed(path: Path, payload: dict) -> int:
    text = json.dumps(payload, ensure_ascii=False, separators=(",", ":"))
    old = None
    try:
        old = path.read_text(encoding="utf-8")
    except OSError:
        old = None
    if old != text:
        path.write_text(text, encoding="utf-8")
    return len(text.encode("utf-8"))


def main(verbose: bool = True) -> dict:
    malls = {}
    for key in MALL_FILES:
        d = load_json(DATA / f"{key}.json")
        if isinstance(d, dict) and d.get("products"):
            malls[key] = d
    signals = build_signals(malls)
    cross = build_cross(malls)
    s_bytes = write_if_changed(SIGNALS_PATH, signals)
    c_bytes = write_if_changed(CROSS_PATH, cross)
    stats = {
        "signals": signals["count"], "signals_bytes": s_bytes,
        "groups": cross["groupCount"], "same": cross["same"], "cross_bytes": c_bytes,
        "badge_counts": {},
    }
    for rec in signals["items"].values():
        for code in rec["b"]:
            stats["badge_counts"][code] = stats["badge_counts"].get(code, 0) + 1
    if verbose:
        print(f"  가격 신호: {signals['count']:,}개 상품 / {s_bytes:,} bytes "
              f"({', '.join(f'{k} {v}' for k, v in sorted(stats['badge_counts'].items()))})")
        print(f"  교차 비교: {cross['groupCount']:,}개 그룹(같은 상품 {cross['same']}개) / "
              f"{cross['products']:,}개 상품 비교 대상 / {c_bytes:,} bytes")
    return stats


if __name__ == "__main__":
    main()
