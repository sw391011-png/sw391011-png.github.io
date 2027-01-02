# 측정 기반

## 지금 설치된 것

| 도구 | 상태 | 어디서 |
|---|---|---|
| Google Search Console | 소유 확인 끝(루트 `google852ebdbf8d09fdc1.html`, URL 접두어 `https://sw391011-png.github.io/`) | search.google.com/search-console |
| 네이버 서치어드바이저 | 소유 확인 끝(루트 `naver0ebec….html`) | searchadvisor.naver.com |
| IndexNow(네이버·Bing) | 매일 자동 제출(`indexnow.yml`) | |
| GA4 "랭킹킹 웹" | `rankingking/visit.js`가 일반 페이지에서 불러옴(측정 ID `G-VT48Q4WBN4`, 다른 도구와 공유). 새 10문항 테스트 시작 페이지는 first-party-only, 결과 페이지는 방문 추적 스크립트 자체가 없어 GA4 미수집 | analytics.google.com |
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
| `share` | 공유 버튼(기존) | `method` | share.js → rkTrack (옵트아웃 유지) |
| `quiz_entry_click` | GA4가 설치된 일반 페이지에서 쇼핑 성향 테스트 시작 링크 클릭 | `entry`(home·other) | visit.js |
| `ab_exposure`·`ab_click` | A/B 시험(쓸 때만) | `ab_test`, `ab_variant` | tools/growth/ab_test.js |

### GA4에서 한 번만 할 일
1. 관리 > 데이터 표시 > 맞춤 정의 > 맞춤 측정기준 만들기: `mall`, `item_name`, `search_term`, `report_type`, `archive_type`, `ab_test`, `ab_variant`(범위: 이벤트).
2. 관리 > 이벤트에서 `outbound_click`을 **주요 이벤트**(전환)로 표시.
3. 확인: 사이트를 열고 GA4 > 보고서 > 실시간에서 `landing_view`가 보이면 정상.

### 대시보드에서 매주 볼 것
- 획득 > 트래픽 획득: 시작 페이지(Landing page)가 `/rankingking/`으로 시작하는 채널별 세션(Organic Search·Organic Social·Referral·Direct), `세션 소스/매체`·`세션 캠페인` 교차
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

## 실방문 1,000명 목표 기준 및 유입 링크

GA4 property 전체는 여러 웹앱이 같은 측정 ID를 사용하므로 랭킹킹 단독 UV와 다릅니다.
주간 리포트는 다음을 구분합니다.

- **일별 목표 기준(관측값)**: Page path가 `/rankingking/`으로 시작하는 일별 `activeUsers`와 `screenPageViews`. 경로 필터를 걸고 날짜만 그룹화해야 한 사람이 여러 페이지를 보는 경우 해당 날짜에 중복 합산하지 않습니다. 날짜별 수치를 합한 값은 기간 전체 중복 제거 인원과 다릅니다.
- **첫 유입**: Landing page 경로가 `/rankingking/`으로 시작하는 세션의 채널·시작 페이지·세션 소스/매체·캠페인. 내부 다른 도구에서 전입하거나 본 페이지를 처음 여는 경우를 별도 진입으로 혼동하지 않습니다.
- **가격하락 페이지**: `/rankingking/drops/` 실제 페이지를 본 활성 사용자/조회수와 처음 그 페이지에 도착한 세션을 구분. 캠페인 전후를 동일 요일/기간으로 비교합니다.
- **예외**: 새 10문항 테스트 시작 페이지(`/rankingking/test/`)는 first-party-only(자체 방문 집계만), 결과 페이지(`/rankingking/test/results/.../`)는 기존부터 방문 추적 스크립트 없음. 직접 새 퀴즈 UTM 유입은 GA4에서 관측할 수 없으며, 기존 자체 집계의 방문 페이지/외부 호스트 외에 임의 UTM·결과 유형·응답·새 식별자를 더 보내지 않습니다. 이전 상품 3개 고르기(`test/pick.html`)의 기존 GA4 동작은 이 패치에서 바꾸지 않습니다. 홈을 경유한 테스트 입구 클릭은 `quiz_entry_click`으로 집계되지만 완료/신규 방문자 수가 아님에 유의합니다.
- GA4 관측값은 광고차단·옵트아웃·GA 미설치의 영향을 받습니다. 자체 UV와 더하지 말고 별도 표로 확인합니다. 쿠키/추적 정책·DB 스키마는 변경하지 않습니다.
- 자동화 점검을 할 때는 `?notrack=1`을 넣고 프로덕션 데이터로 테스트하지 마세요.

고정 UTM 사용 예시(공개 전 검수/공유 승인 필요):

| 목적 | 링크 |
|---|---|
| 유튜브 쇼츠 → 오늘 실제 가격하락 정보 | https://sw391011-png.github.io/rankingking/drops/?utm_source=youtube&utm_medium=social&utm_campaign=price_drops |
| 티스토리 → 오늘 실제 가격하락 정보 | https://sw391011-png.github.io/rankingking/drops/?utm_source=tistory&utm_medium=referral&utm_campaign=price_drops |
| 네이버 블로그 → 다이소 정리함 치수 가이드 | https://sw391011-png.github.io/rankingking/daiso-storage.html?utm_source=nblog&utm_medium=referral&utm_campaign=daiso_storage_fit |
| 유튜브 쇼츠 → 홈 테스트 입구(경유 실험) | https://sw391011-png.github.io/rankingking/?utm_source=youtube&utm_medium=social&utm_campaign=shopping_type_daily01 |
| 퀴즈 직접 시작(편의 우선, 소스별 GA4 미측정) | https://sw391011-png.github.io/rankingking/test/ |

기기 공유·링크 복사 시 `share.js`는 기존 URL의 쿼리와 해시를 제거하고 고정 `utm_source=rankingking_share`, `utm_medium=referral`, `utm_campaign=organic_share_<고정 섹션>`만 부여합니다. 미등록 경로는 other로 묶고 개인 입력값을 캠페인에 넣지 않습니다. 이 캠페인은 수신자가 GA4 설치 페이지를 열었을 때만 관측 가능하며 공유 버튼 클릭만으로 방문을 주장할 수 없습니다.

`traffic_report.py`는 GA4 요청을 일별 활성 사용자, 랭킹킹 시작 세션 채널, 시작 페이지+소스/매체+캠페인, 가격하락 페이지 방문으로 분리합니다. 서비스 계정·속성 ID가 없으면 숫자 없음으로 남습니다. 미등록 소스와 캠페인·세부 경로 일부는 고정 분류로 묶습니다. 개인 식별·쿼리 문자열을 보고서로 내보내지 않으며 임계값/표본·상위 1,000행 제한은 명시합니다.

공식 GA4 Data API: [보고서 만들기](https://developers.google.com/analytics/devguides/reporting/data/v1/basics), [측정기준과 측정항목](https://developers.google.com/analytics/devguides/reporting/data/v1/api-schema).
