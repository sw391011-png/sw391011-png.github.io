#!/usr/bin/env python3
"""몰이 '원'이 아닌 단위로 보여 주는 가격을 바로잡는다.

한샘몰의 맞춤설계 붙박이장(바이엘 채널 등)은 가격을 '9만원대/자(30cm)'처럼 1자당 가격대로만
보여 준다. 수집기는 이 칸의 숫자만 읽어 price=9, basePrice=12로 저장하기 때문에, 그대로 두면
상품 기록·최저가·주간 변동·선물 예산 페이지에 '최저 9원' 같은 값이 나온다.

이 모듈은 그런 상품을 찾아
- data/{몰}.json: price·basePrice 를 0/None 으로 비우고, 원래 표기를 metricText('9만원대/자')와
  metricLabel('1자(30cm)당 가격대')로 옮긴다. 앱·정적 페이지는 metricText 가 있으면 그것을 가격 칸에 쓴다.
- data/price-history/{몰}.json: 같은 상품의 일별 값 중 원 단위가 아닌 값을 null 로 바꾼다.

수집기(저장소 밖)가 매일 원자료를 덮어써도 build_static.py 가 맨 먼저 이 정리를 다시 하므로
결과가 매번 같다. 이미 정리한 자료에 다시 돌려도 바뀌는 것이 없다.
"""
import json
from pathlib import Path

# 몰별 규칙: 이 값보다 작은 '가격'은 원 단위가 아니라 단위당 가격대(만원대)로 본다.
# 한샘몰에서 1,000원 미만 가구는 없고, 맞춤설계 상품만 '9'·'10'·'12' 같은 값이 들어온다.
UNIT_PRICE_RULES = {
    "hanssem": {"below": 1000, "suffix": "만원대/자", "label": "1자(30cm)당 가격대"},
}

LOW_PRICE_TIP = "가격대가 낮아"   # 수집기가 낮은 가격을 보고 붙인 안내 문구


def _is_num(v):
    return isinstance(v, (int, float)) and not isinstance(v, bool)


def _unit_value(v, rule):
    return _is_num(v) and 0 < v < rule["below"]


def clean_mall(key, obj):
    """data/{key}.json 내용(dict)을 그 자리에서 고친다. 고친 상품 id 목록을 돌려준다."""
    rule = UNIT_PRICE_RULES.get(key)
    products = obj.get("products") if isinstance(obj, dict) else None
    if not rule or not isinstance(products, dict):
        return []
    fixed = []
    for pid, p in products.items():
        if not isinstance(p, dict) or not _unit_value(p.get("price"), rule):
            continue
        price, base = p.get("price"), p.get("basePrice")
        p["metricText"] = f"{int(price)}{rule['suffix']}"
        p["metricLabel"] = rule["label"]
        p["priceText"] = p["metricText"]
        p["price"] = 0
        if _unit_value(base, rule):
            p["basePriceText"] = f"{int(base)}{rule['suffix']}"
            p["basePrice"] = None
        for spec in p.get("specs") or []:
            if isinstance(spec, dict) and spec.get("label") == "정가" and _is_num(base):
                spec["value"] = f"{int(base)}{rule['suffix']}"
        if isinstance(p.get("tips"), list):
            p["tips"] = [t for t in p["tips"] if LOW_PRICE_TIP not in str(t)]
        fixed.append(str(pid))
    return fixed


def clean_history(key, obj):
    """data/price-history/{key}.json 내용(dict)을 그 자리에서 고친다. 바꾼 값 개수를 돌려준다."""
    rule = UNIT_PRICE_RULES.get(key)
    series = obj.get("series") if isinstance(obj, dict) else None
    if not rule or not isinstance(series, dict):
        return 0
    changed = 0
    for pid, values in series.items():
        if not isinstance(values, list):
            continue
        for i, v in enumerate(values):
            if _unit_value(v, rule):
                values[i] = None
                changed += 1
    return changed


def _rewrite(path, cleaner, key):
    if not path.exists():
        return None
    text = path.read_text()
    try:
        obj = json.loads(text)
    except ValueError:
        return None
    result = cleaner(key, obj)
    if result:
        # 수집기 출력과 같은 모양(한 줄, 한글 그대로)으로 다시 쓴다.
        path.write_text(json.dumps(obj, ensure_ascii=False, separators=(",", ":")) + ("\n" if text.endswith("\n") else ""))
    return result


def fix_files(data_root):
    """rankingking/data 아래 원자료를 고쳐 쓴다. {몰: (고친 상품 수, 바꾼 기록 값 수)}."""
    data_root = Path(data_root)
    report = {}
    for key in UNIT_PRICE_RULES:
        items = _rewrite(data_root / f"{key}.json", clean_mall, key) or []
        values = _rewrite(data_root / "price-history" / f"{key}.json", clean_history, key) or 0
        if items or values:
            report[key] = (len(items), values)
    return report


if __name__ == "__main__":
    here = Path(__file__).resolve().parents[1] / "data"
    for mall, (n_items, n_values) in fix_files(here).items():
        print(f"[price-sanity] {mall}: 상품 {n_items}개 · 기록 값 {n_values}개 정리")
