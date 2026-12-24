# 측정 기반

## 지금 설치된 것

| 도구 | 상태 | 어디서 |
|---|---|---|
| Google Search Console | 소유 확인 끝(루트 `google852ebdbf8d09fdc1.html`, URL 접두어 `https://sw391011-png.github.io/`) | search.google.com/search-console |
| 네이버 서치어드바이저 | 소유 확인 끝(루트 `naver0ebec….html`) | searchadvisor.naver.com |
| IndexNow(네이버·Bing) | 매일 자동 제출(`indexnow.yml`) | |
| GA4 "랭킹킹 웹" | `rankingking/visit.js`가 모든 랭킹킹 페이지에서 불러옴(측정 ID `G-VT48Q4WBN4`) | analytics.google.com |
| 자체 방문 집계 | `visit.js` → Supabase `record_visit` | |
| 사이트맵·robots | `rankingking/sitemap.xml`을 매일 다시 만들고 루트 `robots.txt`가 알림 | |
| Lighthouse·링크 점검 | 매주 월요일 `rankingking-checks.yml` | Actions > rankingking-checks > Summary |

Plausible·Umami는 선택입니다. 계정을 만든 뒤 `<script defer data-domain="sw391011-png.github.io" src="https://plausible.io/js/script.tagged-events.js"></script>`를 `visit.js`의 `loadGA()` 옆에서 같은 방식으로 불러오면 되고, `window.rkTrack` 안에서 `plausible(name, {props: params})`를 함께 부르면 아래 이벤트가 그대로 갑니다. 지금은 GA4 하나로 충분합니다.

## 맞춤 이벤트(GA4)

모두 `window.rkTrack(name, params)` 한 곳에서 보냅니다(`visit.js`). 봇·`?notrack=1`·집계를 끈 기기에서는 보내지 않습니다.

| 이벤트 | 언제 | 매개변수 | 보내는 곳 |
|---|---|---|---|
| `outbound_click` | 쇼핑몰로 나가는 링크 클릭 | `mall`, `item_name`(100자), `link_domain` | visit.js(모든 페이지 클릭 위임) |
| `search` | 검색창에 입력 후 1.2초 멈춤 또는 Enter | `search_term`(40자, 이메일·전화번호처럼 보이면 안 보냄), `search_place`(app·pagefind) | visit.js |
| `wishlist_add` | 찜 추가 | `mall`, `item_id`, `item_name` | features.js |
| `price_alert_set` | 목표가 알림 저장 | `mall`, `item_id`, `item_name`, `value`, `currency` | app.js |
| `report_view` | 주간·월간·연말 결산 페이지 열람 | `report_type`(weekly·monthly·yearend·report) | visit.js |
| `archive_view` | 날짜별 기록·주간 스냅샷 열람 | `archive_type`(history·archive), `archive_date` | visit.js |
| `landing_view` | 몰별 랭킹 페이지 열람 | `mall`, `page_type` | visit.js |
| `share` | 공유 버튼(기존) | `method` | share.js |
| `ab_exposure`·`ab_click` | A/B 시험(쓸 때만) | `ab_test`, `ab_variant` | tools/growth/ab_test.js |

### GA4에서 한 번만 할 일
1. 관리 > 데이터 표시 > 맞춤 정의 > 맞춤 측정기준 만들기: `mall`, `item_name`, `search_term`, `report_type`, `archive_type`, `ab_test`, `ab_variant`(범위: 이벤트).
2. 관리 > 이벤트에서 `outbound_click`을 **주요 이벤트**(전환)로 표시.
3. 확인: 사이트를 열고 GA4 > 보고서 > 실시간에서 `landing_view`가 보이면 정상.

### 대시보드에서 매주 볼 것
- 획득 > 트래픽 획득: 채널별 세션(Organic Search·Organic Social·Referral·Direct)
- 참여도 > 이벤트: `outbound_click` 수 ÷ 세션 = 쇼핑몰로 보내는 비율
- 탐색 > 자유 형식: `search_term`별 횟수 → 많이 찾는데 페이지가 없는 말은 새 콘텐츠 후보
- `landing_view`를 `mall`별로 → 어느 몰 페이지가 유입을 받는지

## Search Console 주간 점검 루틴(월요일 15분)

1. 실적 > 검색결과, 기간 "지난 7일"과 "이전 7일" 비교, 쿼리 탭.
2. **노출↑ 클릭↓ 쿼리**(노출은 늘었는데 CTR이 떨어짐) → 그 쿼리로 뜨는 페이지의 `<title>`·설명 수정 후보. 몰 페이지 제목은 `rankingking/tools/build_static.py`의 `MALLS[...]["title"]`에서 고칩니다.
3. **클릭은 있는데 평균 순위 10위 밖(11~30위)** 쿼리 → 그 페이지에 그 말을 다루는 문단·표 보강 후보.
4. 페이지 > 색인 생성: "크롤링됨 - 현재 색인이 생성되지 않음"이 늘면 얇은 페이지가 늘어난 신호. 같은 틀의 페이지를 더 만들지 말고 내용을 채우거나 noindex.
5. 결과는 `traffic_report.py`가 만든 주간 리포트 5번 칸에 적기.

## 제목 시험은 기간을 나눠서

검색 결과의 제목은 검색엔진이 읽은 HTML의 `<title>`이라 방문자마다 다르게 보여 줄 수 없습니다. 바꾸고 싶은 제목은 한 번에 한 몰씩 바꾸고, 바꾸기 전 14일과 바꾼 뒤 14일의 같은 쿼리 CTR을 Search Console에서 비교하세요(계절·요일 영향이 있어 7일보다 14일이 낫습니다). 페이지 안 문구(버튼·소제목)는 `ab_test.js`로 방문자를 나눠 시험할 수 있습니다.
