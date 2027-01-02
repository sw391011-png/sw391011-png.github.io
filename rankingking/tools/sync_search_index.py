"""Reconcile the external compact index with local feeds after price sanitation."""
import json
from pathlib import Path
from collections import defaultdict

import price_sanity


def compact_rows(key, mall):
    """One record per ranked product, retaining tab order and original identifiers."""
    products = mall.get("products")
    tabs = mall.get("tabs")
    if not isinstance(products, dict) or not isinstance(tabs, dict) or not products or not tabs:
        return None
    ranks = defaultdict(list)
    for tab, info in tabs.items():
        if not isinstance(info, dict) or not isinstance(info.get("items"), list):
            return None
        for row in info["items"]:
            pid = str(row.get("id", ""))
            rank = row.get("rank")
            if pid not in products or not isinstance(rank, int) or rank < 1:
                return None
            if not any(t == tab for t, _ in ranks[pid]):
                ranks[pid].append([tab, rank])
    if not ranks:
        return None
    items = []
    for pid, product_ranks in ranks.items():
        p = products[pid]
        if not isinstance(p, dict) or not p.get("name"):
            return None
        row = {"i": pid, "m": key, "n": p["name"], "p": p.get("price") or 0,
               "im": p.get("image") or "", "r": p.get("rating") or 0,
               "rv": p.get("reviews") or 0, "d": p.get("discountRate") or 0,
               "f": p.get("flags") or [], "t": product_ranks}
        for field, value in (("br", p.get("brand")), ("k", p.get("type")),
                             ("cm", (p.get("category") or {}).get("middle")),
                             ("mx", p.get("metricText")), ("ml", p.get("metricLabel"))):
            if value:
                row[field] = value
        items.append(row)
    return items


def reconcile(compact, self_malls, sanitized_malls):
    """Replace only valid local feed rows; missing/malformed feeds retain existing rows."""
    if not isinstance(compact.get("items"), list):
        raise ValueError("invalid compact search index")
    replacements = {}
    for key, mall in self_malls.items():
        rows = compact_rows(key, mall)
        if rows:
            replacements[key] = rows
    out = []
    written = set()
    for row in compact["items"]:
        key = row.get("m")
        if key in replacements:
            if key not in written:
                out.extend(replacements[key])
                written.add(key)
            continue
        rule = price_sanity.UNIT_PRICE_RULES.get(key)
        if rule:
            p = (sanitized_malls.get(key, {}).get("products") or {}).get(str(row.get("i")), {})
            # Unit quotations remain searchable but are not total KRW prices.
            if p.get("metricLabel") == rule["label"] and p.get("metricText"):
                row = dict(row, p=0, d=0, mx=p["metricText"], ml=p["metricLabel"])
            elif price_sanity._unit_value(row.get("p"), rule):
                # A compact row can outlive the detail feed; do not invent a quotation.
                row = dict(row, p=0, d=0)
        out.append(row)
    for key, rows in replacements.items():
        if key not in written:
            out.extend(rows)
    return dict(compact, items=out, count=len(out))


def sync_file(data_root, local_keys, load_mall, *, check=False):
    path = Path(data_root) / "search-index.json"
    if not path.is_file():
        return False
    original = json.loads(path.read_text())

    def available(keys):
        result = {}
        for key in keys:
            if (Path(data_root) / f"{key}.json").is_file():
                try:
                    result[key] = load_mall(key)
                except (OSError, ValueError):
                    continue
        return result

    updated = reconcile(original, available(local_keys), available(price_sanity.UNIT_PRICE_RULES))
    if updated == original:
        return False
    if check:
        raise ValueError("Outdated snapshot: data/search-index.json")
    tmp = path.with_suffix(".json.tmp")
    tmp.write_text(json.dumps(updated, ensure_ascii=False, separators=(",", ":")))
    tmp.replace(path)
    print(f"[search-index] {len(original['items'])} → {len(updated['items'])} products")
    return True


def sync_totals(index):
    """Count the actual metadata sources instead of the external-only snapshot."""
    for total, member in (("totalProducts", "productCount"), ("totalItems", "itemCount")):
        index[total] = sum(m.get(member, 0) or 0 for m in index["malls"])
    return index
