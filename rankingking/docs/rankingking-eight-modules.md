# 랭킹킹 8단계 확장 — 검수 보고서 (2026-12-27 KST)

기존 GitHub Pages 정적 서비스와 실제 랭킹 자료를 확장합니다. 신규 공개 데이터 수집 서버·인증·API 키·제휴 트래킹을 추가하지 않습니다. 운영 반영은 검수 PR 병합 후 이루어집니다.

## 1. 변경 파일
| 단계 | 생성/수정 | 역할 |
|---|---|---|
| 공통 | js/rk-data-bridge.js, js/rk-init.js | 기존 data/index.json, search-index.json, 몰 JSON, price-history 접근; 안전 URL·모달·저장 한도·카드 동적 연결 |
| 1 | js/rk-compare.js, css/compare.css | 동일 조건 후보/유사 후보 분리, 비교 모달, 가격 차이 |
| 2 | js/rk-history.js, css/history.css | 몰:상품ID별 관측가, 90일 저장·30일 SVG, 통계 |
| 3 | js/rk-wishlist.js, css/wishlist.css | 기존 찜·목표가 연계, 메모·KPI·로컬 알림 |
| 4 | js/rk-reviews.js, css/reviews.css | 기존 내 후기 마이그레이션, 1~5 별점·태그·분포 |
| 5 | js/rk-recommend.js, css/recommend.css | 선택형 로컬 추천, 30일 감쇠, 초기화 |
| 6 | js/rk-community.js, css/community.css | 기기 내 딜·팁·투표·좋아요·댓글 |
| 7 | js/rk-pwa.js, css/pwa.css, manifest.json, service-worker.js, manifest.webmanifest, sw.js | 기존 설치 ID 및 푸시 경로 보존, 캐시·설치·오프라인 |
| 8 | js/rk-seo.js, css/seo-analytics.css, tools/build_seo.py, tools/build_static.py, search.html | 로컬 이벤트 집계, 기존 생성기에 SEO 통합, SearchAction 연결 |
| 통합 | index.html, total.html, app.js | 기존 홈·통합 랭킹 확장, 기존 내 후기와 동기화 |
| 생성 결과 | malls/*.html (23), 21개 몰 /ranking/index.html, archive/날짜/index.html (7), archive/index.html, sitemap.xml, sitemap-items.xml | 기존 canonical 유지, 실제 관측 자료 확장, 중복 경로 noindex |
| 검증 | docs/test-rk-eight.cjs, docs/test-rk-compare-history.cjs, docs/test-rk-pwa.cjs, tools/test_seo.py, tools/test_seo.cjs | 재현 가능한 브라우저/단위/생성물 검사 |
| 문서 | docs/rankingking-eight-modules.md | 구현/검증/운영 주의 사항 |

핵심 요청 파일 18개(8 CSS, 10 JS), 기존 파일 변경, PWA 파일, 생성된 SEO 페이지 및 검증 파일은 별도입니다. 실제 Git 변경 목록이 기준입니다.

## 2. 단계별 테스트
1. 가격 비교 탭 또는 카드 '다른 몰 가격' → 같은 이름/수량 후보, 옵션 다른 후보, 자료 없음 검사. 실제 데이터 33개 후보 그룹. '모순' YES24·알라딘 동일 조건 후보 표시가 11,700원.
2. '가격 흐름' → 다이소 상품 1029303의 23일 수집 기록 및 3일 미만 안내. 날짜 중복 제거, 90일 경계, 차트 비교 기준 확인.
3. 랭킹에서 찜·목표·메모 저장 → 기존 찜 목록과 동기화, 새로고침 유지; 알림 권한은 버튼을 눌러야 요청.
4. 리뷰 작성 → 별점/태그/분포 및 내 평점 배지, 수정/삭제. 기존 rk.reviews와 양방향 연결.
5. 추천 켜기 → 카드 조회, 찜·리뷰 변화 → 30:40:30 계산, 최대 10개. 초기화하면 비활성화.
6. 내 보드에 투표 글 생성 → 좋아요, 투표, 댓글, 중복 투표 금지. 모든 숫자는 실제 이 기기에서 누른 횟수.
7. 온라인 접속 → SW 설치 → 페이지/JSON 캐시 → 네트워크 오류 → 저장본 안내 → 재연결. 오프라인 데이터로 현재 가격 판단 금지. 기존 웹 푸시 subscription 보존.
8. 기존 23개 몰 페이지와 21개 쇼핑몰 별칭, 7개 실제 날짜 아카이브 검사. JSON-LD 실제 공개 데이터만, 허브·상세 분리 sitemap URL 합집합 유지. 네이버/구글 색인이나 순위 상승은 아직 검증되지 않음.

### 실행
저장소 루트에서 Python 정적 생성 테스트 및 브라우저 테스트:
```sh
python3 rankingking/tools/test_seo.py
node rankingking/tools/test_seo.cjs
node rankingking/docs/test-rk-compare-history.cjs
node rankingking/docs/test-rk-pwa.cjs
# Playwright와 설치된 Chromium이 필요. 일반 Playwright 브라우저 사용 가능.
node rankingking/docs/test-rk-eight.cjs
# 또는 RK_CHROMIUM_PACKAGE=/path/to/@sparticuz/chromium 지정.
# 실제 운영용 생성기는 기존 Actions에서 실행.
python3 rankingking/tools/build_static.py
```
로컬 테스트는 외부 광고·분석·이미지 요청 차단, 실서비스 데이터 복사본 사용. 동일 날짜가 아니면 신선도/최저가 시험은 고정 날짜 fixture로 검사합니다.

## 3. 로드 순서
기존 app.js / coupon / events / comments / features / visit / share / fresh 유지. 기존 설치 안내 pwa.js만 새 rk-pwa.js로 대체(동일 SW 등록 경로).
신규 순서: rk-data-bridge → rk-compare → rk-history → rk-wishlist → rk-reviews → rk-recommend → rk-community → rk-pwa → rk-seo → rk-init. 8 CSS 요청 순서대로 로드. 홈·통합 랭킹 모두 적용.

## 4. 저장소 키
신규 관리 11개(요청서의 '12개'는 열거 개수와 불일치):
- rk_compare_cache: 후보 캐시, 최대 약 300 KiB
- rk_price_history: 상품별 관측가 캐시, 최대 약 850 KiB
- rk_wishlist, rk_wishlist_notified: 찜 메타/알림 및 opt-in
- rk_reviews: 내 리뷰
- rk_user_prefs: 사용자가 동의한 로컬 관심사
- rk_community, rk_community_voted: 내 글/댓글/투표 선택
- rk_install_dismissed: 설치 배너 닫은 날짜
- rk_local_analytics, rk_local_analytics_off: 이벤트 일별 횟수/기기 집계 중단
기존 rk.fav.local, rk.favmeta, rk.targets, rk.reviews, rk.recent, rk_pwa_dismissed_at 등은 유지합니다. 요청서에 제시한 rk_theme, rk_fontsize는 현재 기존 구현에서 확인되지 않아 임의로 만들지 않았습니다. 기존 설정은 변경하지 않습니다. 공통 저장 안전 한도는 같은 origin 전체 4.5 MiB(UTF-16 기준 추정)이며 초과 시 기존 데이터를 유지하고 안내합니다. 브라우저 정책에 따른 다른 실제 quota도 오류 처리합니다.

## 5. 이름 매칭과 검증 예시
- NFKC + 소문자 + 특수문자·공백 정규화. 단위(ml/g/개·팩), 수량, 모델 코드 보존. 토큰 자카드 0.75는 후보 검색에만 사용합니다.
- 서로 다른 용량·브랜드·모델·불명확한 선택 구성, 환율환산, 오래된 자료는 가격 절감 확정 표현에서 제외합니다. 상품명을 이어붙여 전이적으로 합치지 않습니다.
- 검증 fixture: 100ml 15,000원 / 18,900원 → 후보 최저 15,000원, 차이 3,900원(26%); 200ml 9,000원은 제외.
- 이력 18,900 / 18,900 / 17,900원 → 최저 17,900원, 평균 18,567원, 현재 17,900원, 평균 대비 약 3.6% 낮음. 날짜·가격이 실제 관측됐을 때만 표시합니다.
- 찜 18,900원 → 목표 17,000원, 현재 17,000원(약 10.05% 하락) → 같은 몰 ID·당일 유효 수집·옵션 및 환율 판단 가능할 때 알림 대상. 기기 알림은 사용자가 명시적으로 활성화해야 하며 브라우저가 열려 있을 때만 체크합니다. 같은 날짜 재알림 방지.

## 6. SEO·분석 원칙
기존 canonical /malls/{mall}.html에 실제 탭별 최대 50개 상품을 보여주고 ItemList를 확장했습니다. 요청한 21개 별칭과 날짜별 /archive/는 기존 검색 결과와 중복되지 않도록 noindex 및 original canonical 링크를 사용합니다. 90일 내 실제 기록이 있는 날짜만 별칭을 생성하며 날짜/상품을 지어내지 않습니다. 구조화 Product/Offer는 실제 표시된 확실한 가격만; 재고 여부나 공개 평점은 추측하지 않습니다. 내 기기 리뷰/투표를 공개 AggregateRating/인기 수치로 노출하지 않습니다. 현재 실제 7개 날짜, 966개 구조화 항목, 368개 기존 sitemap 고유 URL(허브 113 + 상세 255, 중복 없음).
신설 분석 6종: outbound_click, search, wishlist_add, review_submit, compare_open, poll_vote. 최대 90일 일별 횟수이며 원문 검색어/후기/사용자 ID 미저장, 외부 전송 없음. 기존 GA4 설정을 임의 수정하거나 새 GA4/Plausible ID를 넣지 않습니다. 로컬 분석은 실제 전체 방문자 집계가 아닙니다.

## 7. 검증 및 면책
- 2026-12-27 저녁 main의 사진 카드 및 분리 사이트맵 변경을 병합 충돌 해결 시 유지했습니다. sitemap.xml과 sitemap-items.xml을 함께 검사합니다.
- Chromium 모바일 320×780·PC 1440×900: 통합 테스트 46개(기존 순위/급상승/쿠폰/이벤트, 통합 TOP, 신규 패널, 저장·모달·검증), 미처리 JS 오류 0건.
- 가격 비교/히스토리 21개, SW 26개, 로컬 분석 단위 테스트 및 SEO Python 4그룹 통과. 별도 실제 Chromium 오프라인/재연결/설치 배너 검증. 별도 UI 리뷰/커뮤니티 13개, 상태 테스트 46개.
- 기존 실시간 푸시 서버/구독, Android OS 알림, 검색 색인·방문자 증가가 실제로 작동하는지는 운영 배포 후 확인해야 합니다.
- "랭킹킹은 각 쇼핑몰이 공개한 랭킹을 모아 보여주는 참고 도구입니다. 실제 가격·재고·혜택은 해당 쇼핑몰에서 확인하세요." 홈과 통합 랭킹에 표시합니다.
- 배송비·쿠폰·옵션·환율·재고에 따라 실결제가는 다릅니다. 오프라인·이전 수집 데이터는 최신 가격으로 표시하지 않습니다.
- 리뷰·보드·추천은 기기 내부 기능이며 공개 커뮤니티와 별개입니다. 가짜 평점/투표 금지 및 개인정보 입력 금지 안내를 표시합니다.
