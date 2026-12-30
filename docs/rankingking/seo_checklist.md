# SEO 점검표

빌드가 자동으로 하는 것은 ✅, 사람이 보는 것은 ☐.

## 모든 페이지
- ✅ `<title>` 60자 안팎, 몰·주제 이름이 앞쪽
- ✅ meta description(몰 페이지는 맨 앞에 "N월 N일 기준 1위는 …")
- ✅ canonical = 자기 주소(github.io 하나만 씀. 커스텀 도메인을 붙이면 `BASE`를 바꾸고 301은 GitHub Pages가 처리)
- ✅ og:title·og:description·og:image(1200×630)·twitter:card
- ✅ 모바일 viewport, 반응형 CSS
- ✅ 사이트맵 포함(noindex 페이지는 제외), lastmod = 데이터 갱신일
- ☐ Search Console URL 검사에서 "Google에서 페이지를 볼 수 있음" 확인(새 페이지 종류마다 1번)

## 종류별 구조화 데이터
| 페이지 | 구조화 데이터 | 확인 |
|---|---|---|
| 홈 | WebSite·WebApplication·FAQPage·Organization | ✅ |
| 몰 랭킹 `malls/*.html` | WebPage·BreadcrumbList·ItemList(Product·Offer)·FAQPage | ✅ |
| 날짜별 기록 `history/*/` | WebPage·BreadcrumbList·ItemList(통합 TOP 100) | ✅ |
| 상품 기록 `item/*.html` | Product·Offer(7일+ 가격 변동만 색인) | ✅ |
| 주간 `weekly/*.html` | WebPage·Article | ✅ |
| 월간 `report/monthly/*.html` | Article·BreadcrumbList | ✅ |
| 검색 `search.html` | noindex(검색 결과 페이지는 색인 안 함) | ✅ |

☐ 새 종류가 생기면 https://search.google.com/test/rich-results 에 대표 주소 1개를 넣어 오류가 없는지 봅니다.

## 내용 품질(애드센스 저가치 판정 대비)
- ☐ 같은 틀로 찍어 내는 페이지는 실제 데이터 차이가 있을 때만(상품 기록은 7일+ 가격 변동만 색인)
- ☐ 페이지마다 "읽는 법"처럼 사람이 쓴 설명과 기준이 있음
- ☐ 출처(몰 공식 랭킹)와 관측 시각을 표시
- ☐ 타사 상품 문구를 길게 옮기지 않음(이름·가격 같은 사실만)

## 성능(Core Web Vitals)
- ✅ 상품 이미지 `loading="lazy"`, 첫 화면 몇 장만 `eager`, 홈 1위 사진만 `fetchpriority="high"`
- ✅ 몰 랭킹은 정적 HTML이라 JS 없이도 내용이 보임
- ☐ Lighthouse(모바일) 목표 80점. 2026-12-24 라이브: 홈 64, 다이소 82, vs 100, 주간 100, 검색 100. 홈이 낮은 주원인은 첫 화면에서 동기로 읽는 큰 스크립트(app.js 약 200KB, Supabase SDK). 다음 단계에서 `defer`와 지연 로딩을 실제 브라우저로 시험하며 줄일 것.
