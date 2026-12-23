"""🇰🇷 관광지 랭킹 수집기 — 공공데이터포털(data.go.kr) 무료 OpenAPI 전용.

필요한 환경변수
  DATA_GO_KR_SERVICE_KEY   data.go.kr 활용신청 후 발급받은 serviceKey(인코딩 키 그대로)

사용하는 공식 API (모두 무료 · 자동승인 · 이용허락범위 제한 없음)
  1) 한국관광공사_빅데이터_지역별 방문자수_GW  (data.go.kr 15101972)
     - 기초지자체: https://apis.data.go.kr/B551011/DataLabService/locgoRegnVisitrDDList
     - 광역지자체: https://apis.data.go.kr/B551011/DataLabService/metcoRegnVisitrDDList
  2) 한국관광공사_국문 관광정보 서비스_GW (15101578)
     - 지역기반 관광정보: https://apis.data.go.kr/B551011/KorService2/areaBasedList2
     - 관광지 사진·설명을 붙일 때 사용 (선택)

키가 없으면 아무것도 쓰지 않고 안내만 출력한다(가짜 데이터 금지).
한국관광 데이터랩(datalab.visitkorea.or.kr) 웹 화면은 "무단 수집 금지" 고지가 있어
화면을 긁지 않는다 — 반드시 이 OpenAPI(키)로만 받는다.
"""
from datetime import date, datetime, timedelta, timezone
from urllib.parse import urlencode
from urllib.request import Request, urlopen
import json
import os
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT_DIR = ROOT / "data" / "travel"
KST = timezone(timedelta(hours=9))
BASE = "https://apis.data.go.kr/B551011"

KEY_ENV = ("DATA_GO_KR_SERVICE_KEY", "TOUR_API_SERVICE_KEY")


def service_key():
    for k in KEY_ENV:
        v = os.environ.get(k, "").strip()
        if v:
            return v
    return ""


def get_json(url, params, timeout=25):
    q = urlencode(params, safe="")
    req = Request(f"{url}?serviceKey={service_key()}&{q}", headers={"User-Agent": "rankingking-tour/1.0"})
    with urlopen(req, timeout=timeout) as r:
        raw = r.read().decode("utf-8", "ignore")
    data = json.loads(raw)
    resp = data.get("response", {})
    header = resp.get("header", {})
    if header.get("resultCode") not in ("0000", "00", None):
        raise RuntimeError(f"{header.get('resultCode')} {header.get('resultMsg')}")
    body = resp.get("body", {})
    items = (body.get("items") or {}).get("item") or []
    if isinstance(items, dict):
        items = [items]
    return items, int(body.get("totalCount") or 0)


def _latest_day(api, days_back=45):
    """최신 집계일을 뒤에서부터 찾는다(데이터가 며칠 늦게 올라오므로)."""
    today = datetime.now(KST).date()
    for i in range(1, days_back + 1):
        d = (today - timedelta(days=i)).strftime("%Y%m%d")
        try:
            items, n = get_json(f"{BASE}/DataLabService/{api}",
                                {"numOfRows": 10, "pageNo": 1, "MobileOS": "ETC", "MobileApp": "rankingking",
                                 "startYmd": d, "endYmd": d, "_type": "json"})
        except Exception:  # noqa: BLE001
            continue
        if n > 0:
            return d
        time.sleep(0.15)
    return ""


def fetch_visitors(api, day):
    """하루치 방문자 데이터를 페이지로 모두 받는다(보통 800~1,000행)."""
    out, page = [], 1
    while True:
        items, n = get_json(f"{BASE}/DataLabService/{api}",
                            {"numOfRows": 1000, "pageNo": page, "MobileOS": "ETC", "MobileApp": "rankingking",
                             "startYmd": day, "endYmd": day, "_type": "json"})
        out.extend(items)
        if len(out) >= n or not items or page >= 10:
            break
        page += 1
        time.sleep(0.2)
    return out


def build_rank(rows, *, level):
    """외지인(b) 일자별 순방문자 수로 지역 순위를 매긴다(합산 없음 — API 정의 그대로 하루 값만)."""
    best = {}
    for r in rows:
        try:
            code = str(r.get("signguCode") or r.get("areaCode") or "")
            name = str(r.get("signguNm") or r.get("areaNm") or "")
            num = float(r.get("touNum") or 0)
        except (TypeError, ValueError):
            continue
        div = str(r.get("touDivNm") or "")
        if "외지인" not in div and str(r.get("touDivCd")) not in ("2",):
            continue
        if not code or not name:
            continue
        cur = best.get(code)
        if cur is None or num < cur["touNum"]:  # 일자별 값이므로 같은 코드가 여러 행이면 최소(보수적) 하나만
            best[code] = {"code": code, "name": name, "touNum": int(round(num)),
                          "areaNm": str(r.get("areaNm") or ""), "baseYmd": str(r.get("baseYmd") or "")}
    ranked = sorted(best.values(), key=lambda x: -x["touNum"])
    for i, x in enumerate(ranked, 1):
        x["rank"] = i
        x["level"] = level
    return ranked


def main():
    if not service_key():
        print("DATA_GO_KR_SERVICE_KEY 가 없습니다.")
        print("1) https://www.data.go.kr 로그인 → 아래 API 페이지에서 '활용신청'(무료·자동승인)")
        print("   - 한국관광공사_빅데이터_지역별 방문자수_GW : https://www.data.go.kr/data/15101972/openapi.do")
        print("   - 한국관광공사_기초지자체 중심 관광지 정보 : https://www.data.go.kr/data/15128559/openapi.do")
        print("   - 한국관광공사_국문 관광정보 서비스_GW     : https://www.data.go.kr/data/15101578/openapi.do")
        print("2) 마이페이지 → 데이터 활용 → Open API → 활용신청 현황에서 일반 인증키(Decoding/Encoding) 복사")
        print("3) 환경변수 DATA_GO_KR_SERVICE_KEY 로 넘기고 다시 실행")
        return 2

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    meta_day = _latest_day("metcoRegnVisitrDDList")
    local_day = _latest_day("locgoRegnVisitrDDList")
    result = {"updatedAt": datetime.now(KST).replace(microsecond=0).isoformat(),
              "source": "한국관광공사 빅데이터(이동통신) 지역별 방문자수 — 공공데이터포털 OpenAPI",
              "sourceUrl": "https://www.data.go.kr/data/15101972/openapi.do",
              "basis": "이동통신 데이터 기반 일자별 지역 방문자 수(외지인). 방문자는 관광객과 같은 개념이 아니며 일자별 순방문자 수입니다.",
              "metro": [], "local": []}
    if meta_day:
        result["metro"] = build_rank(fetch_visitors("metcoRegnVisitrDDList", meta_day), level="metro")
        result["metroDay"] = meta_day
    if local_day:
        result["local"] = build_rank(fetch_visitors("locgoRegnVisitrDDList", local_day), level="local")
        result["localDay"] = local_day
    (OUT_DIR / "visit.json").write_text(json.dumps(result, ensure_ascii=False, indent=1))
    print(f"[tour] 광역 {len(result['metro'])}곳({meta_day}) · 기초 {len(result['local'])}곳({local_day}) → data/travel/visit.json")
    return 0


if __name__ == "__main__":
    sys.exit(main())
