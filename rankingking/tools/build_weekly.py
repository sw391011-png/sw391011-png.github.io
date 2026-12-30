"""주간 가격·순위 변동 자료 계산 (build_static.py가 weekly/ 페이지를 만들 때 사용).

원자료만 읽습니다.
- data/price-history/{몰}.json : 몰별 상품의 일별 관측 판매가(최근 며칠)
- data/{몰}.json               : 지금 랭킹에 있는 상품(이름·링크·순위)
- data/rising.json             : 전일 대비 순위가 오른 상품

계산하는 것
- 가격 내림/오름 : 최근 7일 안의 가장 이른 관측가 → 최신 관측가. 최신 관측일에 값이 있는 상품만 보고,
  3% 미만이나 50% 초과(옵션·표시 방식 변경일 가능성) 변동은 뺍니다.
- 새로 순위에 든 상품 : 최신 관측일에는 있지만, 7일 전보다 앞선 관측일(최소 3일)에는 한 번도 없던 상품.
- 순위 급상승 : rising.json의 전일 대비 상승폭 순.
가격·순위를 지어내지 않고, 관측이 모자라면 해당 상품을 뺍니다.
"""
from datetime import date, timedelta
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]                     # 원자료(rankingking/data)가 있는 곳
WINDOW = 7          # 최근 며칠을 비교할지
MIN_CHANGE = 0.03   # 3% 미만 변동은 빼고 본다
MAX_CHANGE = 0.5    # 50% 넘는 변동은 옵션·표시 방식이 바뀐 경우가 많아 뺀다
MIN_BEFORE = 3      # '새로 진입' 판단에 필요한 창 이전 관측일 수


def _load(path):
    return json.loads((ROOT / path).read_text())


def week_id(d):
    y, w, _ = d.isocalendar()
    return f"{y}-W{w:02d}"


def week_range(d):
    start = d - timedelta(days=d.weekday())
    return start, start + timedelta(days=6)


def _best_rank(mall, pid):
    ranks = [int(it["rank"]) for tab in mall["tabs"].values() for it in tab["items"] if it["id"] == pid]
    tab = next((k for k, t in mall["tabs"].items() for it in t["items"] if it["id"] == pid), None)
    return (min(ranks) if ranks else 9999), tab


def compute(mall_keys, window=None, until=None):
    """mall_keys: 사이트에 실린 몰 순서. 반환값은 페이지를 그리는 데 필요한 자료만 담는다.

    window: 비교 기간(일). 기본 WINDOW(7). 월간 결산은 그 달 1일까지의 일수를 넘긴다.
    until: 이 날짜까지의 관측만 쓴다(지난달 결산용). 기본은 마지막 관측일.
    """
    WINDOW_ = window or WINDOW
    latest_day = None
    drops, rises, fresh = [], [], []
    for key in mall_keys:
        hist_path = ROOT / f"data/price-history/{key}.json"
        if not hist_path.exists():
            continue
        hist = json.loads(hist_path.read_text())
        days = [date.fromisoformat(d) for d in hist["days"]]
        cut = len(days)
        if until is not None:
            cut = sum(1 for d in days if d <= until)
            days = days[:cut]
        if not days:
            continue
        mall = _load(f"data/{key}.json")
        last = days[-1]
        latest_day = max(latest_day or last, last)
        win_start = last - timedelta(days=WINDOW_)
        before = [i for i, d in enumerate(days) if d < last - timedelta(days=WINDOW_ - 1)]
        for pid, p in mall["products"].items():
            if p.get("type") == "vehicle":
                continue
            series = hist["series"].get(pid)
            if series and until is not None:
                series = series[:cut]
            if not series or len(series) != len(days) or not series[-1]:
                continue
            now = int(series[-1])
            old_idx = next((i for i, d in enumerate(days[:-1]) if d >= win_start and series[i]), None)
            rank, tab = _best_rank(mall, pid)
            row = {"mall": key, "label": mall["label"], "id": pid, "name": p["name"],
                   "url": p.get("productUrl") or "", "now": now, "rank": rank, "tab": tab}
            if old_idx is not None:
                old = int(series[old_idx])
                change = (now - old) / old if old else 0
                if MIN_CHANGE <= abs(change) <= MAX_CHANGE and abs(now - old) >= 100:
                    row = dict(row, old=old, change=change, since=days[old_idx].isoformat())
                    (drops if change < 0 else rises).append(row)
            if len(before) >= MIN_BEFORE and all(not series[i] for i in before) and rank < 9999:
                fresh.append(row)

    drops.sort(key=lambda r: (r["change"], r["rank"]))
    rises.sort(key=lambda r: (-r["change"], r["rank"]))

    fresh.sort(key=lambda r: (r["rank"], mall_keys.index(r["mall"])))
    per_mall, fresh_top = {}, []
    for r in fresh:
        if per_mall.get(r["mall"], 0) >= 3:
            continue
        per_mall[r["mall"]] = per_mall.get(r["mall"], 0) + 1
        fresh_top.append(r)

    rising = _load("data/rising.json")
    climb = [it for it in rising.get("items", []) if (it.get("d") or 0) > 0 and it.get("m") in mall_keys]
    climb.sort(key=lambda it: (-int(it["d"]), int(it["rk"])))

    return {
        "latest": latest_day,
        "window_start": (latest_day - timedelta(days=WINDOW_)) if latest_day else None,
        "drops": drops[:30], "drop_count": len(drops),
        "rises": rises[:15], "rise_count": len(rises),
        "fresh": fresh_top[:30], "fresh_count": len(fresh),
        "climb": climb[:20], "climb_date": rising.get("date"),
    }


if __name__ == "__main__":
    import sys
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    import build_static
    r = compute(list(build_static.MALLS))
    print(r["latest"], r["drop_count"], r["rise_count"], r["fresh_count"], len(r["climb"]))
    for row in r["drops"][:8]:
        print("↓", row["label"], row["name"][:30], row["old"], row["now"], f'{row["change"]:.0%}', row["rank"])
    for row in r["fresh"][:8]:
        print("+", row["label"], row["name"][:30], row["rank"], row["tab"])
