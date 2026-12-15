#!/usr/bin/env python3
"""Lotto history updater (rebuilt 2026-12-12, original work/lotto/update_lotto.py lost).

Append-only: fetches rounds newer than the local history's `latest` from the
official Donghang Lottery JSON API, validates each, and appends. Existing
rounds are never overwritten (the official API sometimes returns 0 prize
amounts for old rounds).

Usage:
    python3 update_lotto.py <history.json> [--dry-run]

Prints one JSON line: {"status": "updated"|"noop"|"error", ...}
Exit code 0 on updated/noop, 1 on error (file left untouched).
"""
import json
import sys
import urllib.request
from datetime import date, timedelta

API = "https://www.dhlottery.co.kr/lt645/selectPstLt645Info.do?srchLtEpsd={}"


def fetch_round(n):
    req = urllib.request.Request(
        API.format(n),
        headers={"User-Agent": "Mozilla/5.0", "Referer": "https://www.dhlottery.co.kr/"},
    )
    with urllib.request.urlopen(req, timeout=20) as r:
        payload = json.loads(r.read().decode("utf-8"))
    rows = (payload.get("data") or {}).get("list") or []
    return rows[0] if rows else None


def to_row(api):
    ymd = str(api["ltRflYmd"])
    return [
        int(api["ltEpsd"]),
        f"{ymd[:4]}-{ymd[4:6]}-{ymd[6:8]}",
        *[int(api[f"tm{i}WnNo"]) for i in range(1, 7)],
        int(api["bnsWnNo"]),
        *[int(api[f"rnk{i}WnAmt"]) for i in range(1, 6)],
        *[int(api.get(f"rnk{i}WnNope") or 0) for i in range(1, 6)],
    ]


def validate(row, prev_date):
    nums = row[2:8]
    if nums != sorted(nums) or len(set(nums)) != 6:
        raise ValueError(f"bad numbers {nums}")
    if not all(1 <= x <= 45 for x in nums + [row[8]]):
        raise ValueError("number out of range")
    if row[8] in nums:
        raise ValueError("bonus duplicates a main number")
    d = date.fromisoformat(row[1])
    if d.weekday() != 5:  # Saturday
        raise ValueError(f"draw date {row[1]} is not a Saturday")
    if prev_date and d != prev_date + timedelta(days=7):
        raise ValueError(f"draw date {row[1]} is not 7 days after {prev_date}")
    if any(p <= 0 for p in row[9:14]):
        raise ValueError(f"non-positive prize in {row[9:14]}")


def main():
    path = sys.argv[1]
    dry = "--dry-run" in sys.argv
    with open(path, encoding="utf-8") as f:
        hist = json.load(f)
    latest = int(hist["latest"])
    prev_date = date.fromisoformat(hist["latestDate"])
    added = []
    try:
        n = latest + 1
        while True:
            api = fetch_round(n)
            if not api or int(api.get("ltEpsd", 0)) != n:
                break
            row = to_row(api)
            validate(row, prev_date)
            added.append(row)
            prev_date = date.fromisoformat(row[1])
            n += 1
            if len(added) > 4:  # sanity: never append a flood
                raise ValueError("too many new rounds at once")
    except Exception as e:
        print(json.dumps({"status": "error", "error": f"{type(e).__name__}: {e}"}))
        return 1
    if not added:
        print(json.dumps({"status": "noop", "latest": latest}))
        return 0
    if not dry:
        hist["rounds"].extend(added)
        hist["latest"] = added[-1][0]
        hist["latestDate"] = added[-1][1]
        hist["updated"] = date.today().isoformat()
        fmt = hist.get("format") or []
        for f in ("count1", "count2", "count3", "count4", "count5"):
            if f not in fmt:
                fmt.append(f)
        hist["format"] = fmt
        with open(path, "w", encoding="utf-8") as f:
            json.dump(hist, f, ensure_ascii=False, separators=(",", ":"))
    print(json.dumps({"status": "updated", "added": [r[0] for r in added],
                      "latest": added[-1][0], "dry_run": dry}))
    return 0


if __name__ == "__main__":
    sys.exit(main())
