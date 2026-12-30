"""주간 유입 리포트(마크다운).

    python3 rankingking/tools/growth/traffic_report.py

출력: growth-out/analytics/traffic_{YYYYWW}.md

1) 사이트 쪽 지표(인증 없이 저장소에서 계산): 사이트맵 URL 수, 이번 주 새로 생긴 날짜별 기록·리포트, 맞춤 이벤트 정의.
2) GA4 유입(선택): GA4_PROPERTY_ID 와 GA4_CREDENTIALS_JSON(서비스 계정 JSON, GitHub Secrets)이 있고
   google-analytics-data 패키지가 깔려 있을 때만 지난 7일 채널별 세션·참여 시간·전환(outbound_click)을 가져옵니다.
   없으면 그 칸을 비워 두고 이유를 적습니다(숫자를 지어내지 않음).
"""
from datetime import timedelta
import json
import os
import re
import tempfile

from common import OUT, SITE, log_line, now, write

import build_weekly


def site_metrics(day):
    sm = (SITE / "sitemap.xml").read_text(encoding="utf-8") if (SITE / "sitemap.xml").exists() else ""
    locs = re.findall(r"<loc>([^<]+)</loc>", sm)
    week_ago = (day - timedelta(days=7)).isoformat()
    hist = sorted(p.name for p in (SITE / "history").glob("20*") if p.name > week_ago)
    groups = {}
    for u in locs:
        m = re.match(r"https://[^/]+/rankingking/([^/]+)", u)
        k = m.group(1).split(".")[0] if m else "(홈)"
        groups[k] = groups.get(k, 0) + 1
    return {"sitemap": len(locs), "new_history": hist, "groups": sorted(groups.items(), key=lambda x: -x[1])[:10]}


def ga4(day):
    pid, cred = os.environ.get("GA4_PROPERTY_ID"), os.environ.get("GA4_CREDENTIALS_JSON")
    if not (pid and cred):
        return None, "GA4_PROPERTY_ID·GA4_CREDENTIALS_JSON 이 없어 건너뜀"
    try:
        from google.analytics.data_v1beta import BetaAnalyticsDataClient
        from google.analytics.data_v1beta.types import DateRange, Dimension, Metric, RunReportRequest
        from google.oauth2 import service_account
    except ImportError:
        return None, "google-analytics-data 패키지가 없어 건너뜀(pip install google-analytics-data)"
    with tempfile.NamedTemporaryFile("w", suffix=".json", delete=False) as f:
        f.write(cred)
        path = f.name
    try:
        creds = service_account.Credentials.from_service_account_file(path)
        client = BetaAnalyticsDataClient(credentials=creds)
        req = RunReportRequest(property=f"properties/{pid}",
                               dimensions=[Dimension(name="sessionDefaultChannelGroup")],
                               metrics=[Metric(name="sessions"), Metric(name="averageSessionDuration"),
                                        Metric(name="engagedSessions"), Metric(name="eventCount")],
                               date_ranges=[DateRange(start_date="7daysAgo", end_date="yesterday")])
        rows = []
        for r in client.run_report(req).rows:
            rows.append([r.dimension_values[0].value] + [m.value for m in r.metric_values])
        return rows, ""
    except Exception as e:  # noqa: BLE001
        return None, f"GA4 호출 실패: {str(e)[:100]}"
    finally:
        os.unlink(path)


def main():
    day = now().date()
    wid = build_weekly.week_id(day)
    s = site_metrics(day)
    rows, why = ga4(day)
    lines = [f"# 랭킹킹 주간 유입 리포트 {wid} ({day.isoformat()} 작성)", "", "## 1. 유입(GA4, 지난 7일)", ""]
    if rows:
        lines += ["| 채널 | 세션 | 평균 체류(초) | 참여 세션 | 이벤트 |", "|---|---|---|---|---|"]
        lines += [f"| {r[0]} | {r[1]} | {float(r[2]):.0f} | {r[3]} | {r[4]} |" for r in rows]
    else:
        lines += [f"- 비어 있음: {why}", "- GA4 화면에서 보기: 보고서 > 획득 > 트래픽 획득(세션 기본 채널 그룹), 기간 '지난 7일'"]
    lines += ["", "## 2. 검색(Search Console에서 손으로 확인)", "",
              "- 실적 > 검색결과: 지난 7일 vs 이전 7일, 쿼리·페이지 탭",
              "- 노출은 늘었는데 클릭이 줄어든 쿼리 → 제목·설명 수정 후보로 적기",
              "- 평균 순위 11~20위 쿼리 → 그 페이지 내용 보강 후보로 적기", "",
              "## 3. 사이트 쪽 지표(저장소에서 계산)", "",
              f"- 사이트맵 URL: {s['sitemap']}개",
              f"- 이번 주 새 날짜별 기록: {len(s['new_history'])}개 ({', '.join(s['new_history']) or '없음'})",
              "- 사이트맵 상위 폴더: " + ", ".join(f"{k} {v}" for k, v in s["groups"]), "",
              "## 4. 맞춤 이벤트(GA4 > 보고서 > 참여도 > 이벤트)", "",
              "outbound_click · search · wishlist_add · price_alert_set · report_view · archive_view · landing_view", "",
              "## 5. 다음 주에 할 일(직접 적기)", "", "- ", ""]
    out = write(OUT / "analytics" / f"traffic_{wid.replace('-W', '')}.md", "\n".join(lines))
    log_line("traffic_report", file=str(out), ga4=bool(rows), note=why)


if __name__ == "__main__":
    main()
