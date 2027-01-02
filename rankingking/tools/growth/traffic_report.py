"""주간 랭킹킹 유입 리포트(마크다운): 방문과 유입을 분리해 측정합니다.

    python3 rankingking/tools/growth/traffic_report.py

출력: growth-out/analytics/traffic_{YYYYWW}.md
GA4는 기존의 읽기 전용 서비스 계정이 있을 때만 호출합니다. 모든 웹앱과
측정 ID를 공유하므로 전체 속성 수치를 랭킹킹 방문자로 표시하지 않습니다.
"""
from datetime import timedelta
import json
import os
import re

from common import OUT, SITE, log_line, now, write
import build_weekly


TARGET = 1000
PREFIX = "/rankingking/"
DROPS = "/rankingking/drops/"
ROW_LIMIT = 1000
# 페이지 방문은 이벤트 범위 경로 필터, 처음 들어온 세션은 방문 시작 페이지 필터.
# 날짜별 활성 사용자 합계를 기간 전체 고유 방문자로 더하지 않습니다.
REPORTS = {
    "daily": (("date",), ("activeUsers", "screenPageViews"), "pagePath", PREFIX, "BEGINS_WITH"),
    "channel": (("sessionDefaultChannelGroup",),
                ("sessions", "averageSessionDuration", "engagedSessions", "eventCount"),
                "landingPage", PREFIX, "BEGINS_WITH"),
    "acquisition": (("landingPage", "sessionSourceMedium", "sessionCampaignName"),
                    ("sessions",), "landingPage", PREFIX, "BEGINS_WITH"),
    "drops": (("date",), ("activeUsers", "screenPageViews"), "pagePath", DROPS, "EXACT"),
}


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


def request_for(pid, name):
    """공식 RunReportRequest 필드만 사용. 원본 URL/쿼리/유저 ID는 조회하지 않음."""
    dims, metrics, field, value, match = REPORTS[name]
    return {
        "property": f"properties/{pid}",
        "dimensions": [{"name": d} for d in dims],
        "metrics": [{"name": m} for m in metrics],
        "date_ranges": [{"start_date": "7daysAgo", "end_date": "yesterday"}],
        "dimension_filter": {
            "filter": {
                "field_name": field,
                "string_filter": {"match_type": match, "value": value, "case_sensitive": True},
            },
        },
        "order_bys": ([{"dimension": {"dimension_name": "date"}}] if name in ("daily", "drops")
                      else [{"metric": {"metric_name": "sessions"}, "desc": True}]),
        "limit": ROW_LIMIT,
    }


def collect_reports(client, Request, pid):
    reports = {}
    for name in REPORTS:
        try:
            response = client.run_report(Request(**request_for(pid, name)))
            rows = [[d.value for d in r.dimension_values] + [m.value for m in r.metric_values]
                    for r in response.rows]
            metadata = getattr(response, "metadata", None)
            caveats = []
            if getattr(response, "row_count", len(rows)) > len(rows):
                caveats.append(f"상위 {len(rows)}행만 표시(전체 행 {response.row_count}개).")
            if getattr(metadata, "subject_to_thresholding", False):
                caveats.append("GA4 개인정보 임계값 적용: 일부 행이 숨겨질 수 있음.")
            if getattr(metadata, "data_loss_from_other_row", False):
                caveats.append("높은 카디널리티로 일부 데이터가 (other)에 합쳐짐.")
            if getattr(metadata, "sampling_metadatas", None):
                caveats.append("GA4 표본 추출 정보 있음.")
            reports[name] = {"rows": rows, "note": " ".join(caveats)}
        except Exception as e:
            # API 응답·키·이메일·경로 등의 원문을 아티팩트에 남기지 않음.
            reports[name] = {"rows": None, "note": f"GA4 호출 실패({type(e).__name__})"}
    return reports


def ga4():
    pid, cred = os.environ.get("GA4_PROPERTY_ID"), os.environ.get("GA4_CREDENTIALS_JSON")
    if not (pid and cred):
        return {}, "GA4_PROPERTY_ID·GA4_CREDENTIALS_JSON 이 없어 건너뜀"
    if not re.fullmatch(r"[0-9]+", pid):
        return {}, "GA4 속성 ID 형식 오류"
    try:
        from google.analytics.data_v1beta import BetaAnalyticsDataClient
        from google.analytics.data_v1beta.types import RunReportRequest
        from google.oauth2 import service_account
    except ImportError:
        return {}, "google-analytics-data 패키지가 없어 건너뜀(pip install google-analytics-data)"
    try:
        creds = service_account.Credentials.from_service_account_info(json.loads(cred))
        client = BetaAnalyticsDataClient(credentials=creds)
        return collect_reports(client, RunReportRequest, pid), ""
    except Exception as e:
        return {}, f"GA4 인증 준비 실패({type(e).__name__})"


def cell(value):
    # 소스명/캠페인 값이 표/HTML·멘션을 삽입할 수 없게 한 줄 텍스트로 이스케이프.
    value = re.sub(r"\s+", " ", str(value or "")).strip()[:120]
    # GA4 source/campaign 차원에 외부인이 임의 태그를 넣은 경우도 있을 수 있음.
    # 이메일, 전화번호처럼 보이는 값과 제어문자를 공개 텍스트에 옮기지 않습니다.
    if re.search(r"@|\d{3,4}[-\s]?\d{3,4}[-\s]?\d{4}", value):
        return "(민감 패턴 숨김)"
    return value.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace("|", "&#124;").replace("`", "&#96;") or "—"


def table(lines, report, headers, rows=None):
    data = report.get("rows") if rows is None else rows
    if data:
        lines.extend(["| " + " | ".join(headers) + " |",
                      "|" + "|".join("---" for _ in headers) + "|"])
        lines.extend("| " + " | ".join(cell(x) for x in row) + " |" for row in data)
    elif data is not None:
        lines.append("- 반환 행 없음(미집계일 수 있으므로 임의로 0을 채우지 않음).")
    else:
        lines.append("- 측정값 없음.")
    if report.get("note"):
        lines.append("- " + report["note"])


def iso_date(s):
    return s[:4] + "-" + s[4:6] + "-" + s[6:8] if re.fullmatch(r"\d{8}", s) else s


CAMPAIGNS = set("""
daily weekly shopping_type_daily01 ranking_card price_drops daiso_storage_fit
organic_share_home organic_share_malls organic_share_test organic_share_drops
organic_share_top10 organic_share_weekly organic_share_prices organic_share_yearend
organic_share_report organic_share_gift organic_share_compare organic_share_daily-top1
organic_share_history organic_share_archive organic_share_daiso-category
organic_share_daiso-beauty organic_share_daiso-writing organic_share_item
organic_share_season organic_share_en organic_share_ja organic_share_guides
organic_share_coupon organic_share_other organic_share_rankingking
""".split()) | {"(direct)", "(none)", "(not set)", "(organic)", "(referral)"}
SOURCES = set("""
youtube naver nblog tistory instagram threads facebook x twitter
rankingking_share google bing daum kakao newsletter direct
""".split()) | {"(direct)", "(not set)", "(none)"}
MEDIUMS = {"social", "organic", "referral", "email", "(none)", "(not set)", "cpc", "direct", "organic_social"}
FIXED_LANDING = {
    "/", "/index.html", "/drops/", "/top10/", "/test/", "/daiso-storage.html",
    "/daiso-beauty/", "/daiso-writing/", "/gift/", "/compare/", "/prices/",
    "/en/", "/ja/",
}
GROUPED_LANDING = {
    "item", "malls", "weekly", "prices", "yearend", "report", "history", "archive",
    "daily-top1", "season", "guides", "daiso-category", "test", "coupon", "event",
}


def acquisition_rows(report):
    """알려진 캠페인·소스만 표시하고, 외부인이 만든 임의 UTM 문자열은 공개하지 않음."""
    rows = report.get("rows")
    if rows is None:
        return None
    groups = {}
    for path, source_medium, campaign, sessions in rows:
        rest = path[len("/rankingking"):] if path.startswith(PREFIX) else ""
        if rest in FIXED_LANDING:
            route = "/rankingking" + rest
        elif rest.startswith("/malls/") and re.fullmatch(r"/malls/[a-z0-9-]{1,25}\.html", rest):
            route = "/rankingking" + rest
        else:
            group = rest.strip("/").split("/")[0]
            route = "/rankingking/" + group + "/…" if group in GROUPED_LANDING else "(기타 시작 페이지)"
        src, sep, medium = source_medium.lower().partition(" / ")
        aliases = {"blog.naver.com": "naver", "m.blog.naver.com": "naver", "youtube.com": "youtube",
                   "m.youtube.com": "youtube", "youtu.be": "youtube", "t.co": "x", "x.com": "x",
                   "l.instagram.com": "instagram", "m.facebook.com": "facebook", "l.facebook.com": "facebook"}
        if src.endswith(".tistory.com") or src == "tistory.com":
            src = "tistory"
        else:
            src = aliases.get(src, src)
        source = src + " / " + medium if sep and src in SOURCES and medium in MEDIUMS else "(기타 소스/매체)"
        label = campaign.lower() if campaign.lower() in CAMPAIGNS else "(기타 캠페인)"
        key = (route, source, label)
        groups[key] = groups.get(key, 0) + int(sessions)
    return [list(key) + [str(n)] for key, n in sorted(groups.items(), key=lambda pair: (-pair[1], pair[0]))]


def daily_rows(report):
    rows = report.get("rows")
    return None if rows is None else [[iso_date(row[0])] + row[1:] for row in rows]


def main():
    day = now().date()
    wid = build_weekly.week_id(day)
    s = site_metrics(day)
    reports, why = ga4()
    lines = [f"# 랭킹킹 주간 유입 리포트 {wid} ({day.isoformat()} 작성)", "",
             "## 1. 일별 방문(GA4, 지난 7일)", "",
             "경로가 /rankingking/으로 시작하는 방문의 일별 활성 사용자(목표 1,000명) 및 페이지 조회수.", "",
             "- 속성 시간대의 어제까지만 집계. 일별 활성 사용자 합계는 7일 중복 제거 인원이 아님.",
             "- GA4 미수집 페이지(쇼핑 성향 테스트 등), 옵트아웃·차단 브라우저 제외. 실제 사람 수와 동일하지 않으며 자체 UV와 더하지 않음.", ""]
    daily = reports.get("daily", {})
    table(lines, daily, ("일자", "활성 사용자", "페이지 조회"), daily_rows(daily))
    if why:
        lines.append("- " + why)
    data = daily.get("rows") or []
    if len(data) == 7 and not daily.get("note"):
        avg = sum(int(r[1]) for r in data) / 7
        lines += [f"- 7일 일평균 활성 사용자: {avg:.1f}명 (일 1,000명 목표 대비 {avg / TARGET * 100:.1f}%)."]
    else:
        lines += ["- 7일 완전 집계 확인 전 일평균 및 목표 달성률 계산 보류."]
    lines += ["", "## 2. 첫 진입 유입(GA4, 지난 7일)", "",
              "- 시작 페이지(landingPage)가 /rankingking/인 세션만. 사이트 내부 다른 앱에서 넘어온 방문은 직접 유입과 구분.", ""]
    table(lines, reports.get("channel", {}), ("채널", "세션", "평균 세션(초)", "참여 세션", "이벤트"))
    lines += ["", "### 시작 페이지·소스/매체·캠페인별 세션", ""]
    acquisition = reports.get("acquisition", {})
    table(lines, acquisition, ("시작 페이지", "소스/매체", "캠페인", "세션"), acquisition_rows(acquisition))
    lines.append("- 미등록 소스·캠페인과 세부 페이지 일부는 기타 또는 그룹으로 묶어 표시. 세션 합은 상위 행만 조회됐을 때 전체 세션과 다를 수 있음.")
    lines += ["", "### 가격하락 페이지 별도 관찰", "",
              "아래는 페이지를 본 이용자(내부 링크 포함). 외부·직접 첫 진입은 위 시작 페이지 표로 확인.", ""]
    drops = reports.get("drops", {})
    table(lines, drops, ("일자", "활성 사용자", "페이지 조회"), daily_rows(drops))
    lines += ["", "## 3. 검색(Search Console에서 손으로 확인)", "",
              "- 실적 > 검색결과, 페이지 필터 /rankingking/, 지난 7일 vs 이전 7일, 쿼리·페이지 탭",
              "- 노출은 늘었는데 클릭이 줄어든 쿼리 → 제목·설명 수정 후보",
              "- 평균 순위 11~20위 쿼리 → 그 페이지 내용 보강 후보", "",
              "## 4. 사이트 쪽 지표(저장소에서 계산)", "",
              f"- 사이트맵 URL: {s['sitemap']}개",
              f"- 이번 주 새 날짜별 기록: {len(s['new_history'])}개 ({', '.join(s['new_history']) or '없음'})",
              "- 사이트맵 상위 폴더: " + ", ".join(f"{k} {v}" for k, v in s["groups"]), "",
              "## 5. 맞춤 이벤트(GA4 > 보고서 > 참여도 > 이벤트)", "",
              "outbound_click · search · wishlist_add · price_alert_set · report_view · archive_view · landing_view · quiz_entry_click", "",
              "- 직접 쇼핑 성향 테스트 진입은 GA4 미수집. quiz_entry_click은 GA4 설치 페이지에서 테스트 시작 링크를 누른 횟수이지 테스트 완료·신규 방문자 수가 아님.", "",
              "## 6. 다음 주에 할 일(직접 적기)", "", "- ", ""]
    out = write(OUT / "analytics" / f"traffic_{wid.replace('-W', '')}.md", "\n".join(lines))
    log_line("traffic_report", file=str(out), ga4=any(r.get("rows") is not None for r in reports.values()), note=why)


if __name__ == "__main__":
    main()
