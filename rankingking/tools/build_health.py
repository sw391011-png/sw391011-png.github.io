"""Read-only diagnostics for the published mall snapshots, not collector telemetry."""
from collections import Counter
from datetime import datetime, timedelta, timezone
import json
from pathlib import Path

KST = timezone(timedelta(hours=9))


def read(path):
    return json.loads(path.read_text(encoding="utf-8"))


def inspect(data, now):
    index = read(data / "index.json")
    today = now.date().isoformat()
    alerts, duplicates, stale = [], [], []
    total = priced = seven = finals = 0
    malls = index["malls"]
    if not malls:
        raise ValueError("Empty mall index")
    for mall in malls:
        key = mall["key"]
        snapshot = read(data / (key + ".json"))
        products = snapshot["products"]
        updated = datetime.fromisoformat(snapshot["meta"]["updatedAt"]).astimezone(KST)
        if not products or updated.date() != now.date():
            alerts.append({"code": "empty_or_outdated", "mall": key, "updatedAt": updated.isoformat()})
        names = Counter(" ".join(p["name"].split()).casefold() for p in products.values())
        duplicates.extend({"mall": key, "name": n, "count": c} for n, c in names.items() if n and c > 1)
        total += len(products)
        path = data / "price-history" / (key + ".json")
        history = read(path) if path.exists() else {"days": [], "series": {}}
        days = history["days"]
        for pid, p in products.items():
            if (p.get("price") or 0) <= 0:
                continue
            priced += 1
            finals += (p.get("final") or 0) > 0
            values = history["series"].get(pid, [])
            valid = {d for d, v in zip(days, values) if d <= today and v and v > 0}
            seven += len(valid) >= 7
            if today not in valid:
                stale.append(key + ":" + pid)
    if not total:
        raise ValueError("No products")
    if stale:
        alerts.append({"code": "missing_today_price", "count": len(stale)})
    if duplicates:
        alerts.append({"code": "duplicate_names", "count": len(duplicates)})
    missing = ["failRate", "unknownRatio", "signalDistribution", "priceJumps"]
    alerts.append({"code": "unavailable_metrics", "fields": missing})
    stats = dict.fromkeys(missing)
    stats.update(totalProducts=total, malls=len(malls), pricedProducts=priced,
                 stalePrices=len(stale), duplicateNames=len(duplicates),
                 finalCoverage=finals / priced if priced else None,
                 history7d={"atLeast7": seven, "under7": priced - seven})
    return {"checkedAt": now.isoformat(timespec="seconds"), "sourceUpdatedAt": index["updatedAt"],
            "scope": "Mall snapshots. History counts positive list-price dates for currently priced items. Names grouped within mall. No buySignal inference.",
            "stats": stats, "alerts": alerts,
            "samples": {"stalePrices": stale[:5], "duplicateNames": duplicates[:5], "priceJumps": None}}


def build(data):
    report = inspect(data, datetime.now(KST))
    (data / "health-report.json").write_text(
        json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("[health]", report["stats"], report["alerts"])


if __name__ == "__main__":
    build(Path(__file__).resolve().parents[1] / "data")
