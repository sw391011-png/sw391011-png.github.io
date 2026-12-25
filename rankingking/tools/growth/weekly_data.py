"""주간 원고(네이버·레딧·뉴스레터)가 함께 쓰는 이번 주 자료.

모든 숫자는 build_weekly.compute(가격 관측 기록)와 data/rising.json·몰별 랭킹에서 나온다. 지어낸 값 없음.
"""
from common import load, malls, mall_top, now, rising_top

import build_weekly


def week():
    w = build_weekly.compute(list(malls()))
    latest = w["latest"] or now().date()
    start, end = build_weekly.week_range(latest)
    wid = build_weekly.week_id(latest)
    firsts = []
    for key in malls():
        try:
            t = mall_top(key, 1)
        except (OSError, ValueError, KeyError):
            continue
        if t and not t[0]["vehicle"]:
            firsts.append(t[0])
    daiso = mall_top("daiso", 5, "weekly")
    rising, rdate = rising_top(5)
    per, drops = {}, []
    for r in w["drops"]:   # 원고에서는 한 몰이 목록을 채우지 않게 몰당 2개까지
        if per.get(r["mall"], 0) < 2:
            per[r["mall"]] = per.get(r["mall"], 0) + 1
            drops.append(r)
    return {"wid": wid, "start": start, "end": end, "latest": latest, "drops": drops, "rises": w["rises"],
            "drop_count": w["drop_count"], "rise_count": w["rise_count"], "fresh_count": w["fresh_count"],
            "firsts": firsts, "daiso": daiso, "rising": rising, "rising_date": rdate}


def span(w):
    return f"{w['start'].month}월 {w['start'].day}일~{w['end'].month}월 {w['end'].day}일"
