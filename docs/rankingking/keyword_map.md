# 몰별 타깃 키워드 매핑

원칙: 키워드 하나에 페이지 하나. 같은 키워드를 노리는 페이지를 둘 만들면 서로 순위를 깎습니다. 그래서 `/{몰}/ranking` 같은 새 주소를 만들지 않고, 이미 색인된 `malls/{몰}.html`을 그 몰의 대표 랜딩으로 키웁니다.
검색량은 사용자 메모 기준("다이소" 월 380만, "올리브영" 월 280만, "다이소 화장품" 월 5만)이고, 나머지 롱테일은 Search Console 실제 노출로 매주 보정합니다.

| 몰 | 대표 키워드 | 롱테일(같은 페이지가 받음) | 맡는 페이지 | 보조 페이지 |
|---|---|---|---|---|
| 다이소 | 다이소 인기 상품, 다이소 인기템 | 다이소 순위, 다이소 랭킹, 다이소 추천템, 다이소 신상 | `malls/daiso.html` | `daiso-beauty/`(다이소 화장품·5천원 뷰티), `daiso-category/`, `daiso-code/`(품번), `daiso-checklist/`, `daiso-storage.html`(수납함 사이즈) |
| 올리브영 | 올리브영 랭킹, 올리브영 인기 순위 | 올리브영 1위, 올리브영 추천템, 올리브영 세일 순위 | `malls/oliveyoung.html` | `compare/oliveyoung-*`(같은 상품 몰별 가격), `vs/` |
| 무신사 | 무신사 랭킹 | 무신사 실시간 랭킹, 무신사 인기 상품 | `malls/musinsa.html` | |
| 화해 | 화해 랭킹 | 화해 1위 화장품 | `malls/hwahae.html` | |
| 네이버 | 네이버 쇼핑 인기순위 | 네이버 베스트, 많이 산 상품 | `malls/naver.html` | |
| 코스트코 | 코스트코 인기상품 | 코스트코 추천템, 코스트코 리뷰 많은 | `malls/costco.html` | |
| 마켓컬리 | 마켓컬리 인기상품 | 컬리 추천, 컬리 베스트 | `malls/kurly.html` | |
| 이마트 | 이마트몰 인기상품 | 이마트 베스트, 새벽배송 인기 | `malls/emart.html` | `cvs/`(편의점 행사) |
| 노브랜드 | 노브랜드 인기상품 | 노브랜드 추천 | `malls/nobrand.html` | |
| 카카오 | 카카오톡 선물하기 랭킹 | 선물하기 1위, 생일 선물 순위 | `malls/kakao.html` | `gift/`(예산별 선물) |
| 유니클로 | 유니클로 인기순위 | 히트텍 순위, 유니클로 추천 | `malls/uniqlo.html` | |
| 탑텐 | 탑텐 인기순위 | | `malls/topten.html` | |
| 나이키 | 나이키 인기 신발 | | `malls/nike.html` | |
| 삼성 | 삼성 인기 제품 | 삼성 세일 | `malls/samsung.html` | `samsung-sale/` |
| 예스24·알라딘 | 베스트셀러 순위 | 이번 주 베스트셀러 | `malls/yes24.html`, `malls/aladin.html` | |
| 한샘·무인양품 | 한샘 인기 가구, 무인양품 인기 | | `malls/hanssem.html`, `malls/muji.html` | |
| 알리익스프레스 | 알리 인기 상품 | 알리 추천템 | `malls/aliexpress.html` | |
| 기아·현대 | 기아 판매량 순위, 현대차 판매량 | 국산차 판매 순위 | `malls/kia.html`, `malls/hyundai.html` | `car-rank/` |

## 통합·시간 키워드

| 키워드 | 맡는 페이지 |
|---|---|
| 쇼핑몰 인기 순위, 인기 상품 순위, 통합 랭킹 | `total.html` |
| 12월 24일 다이소 순위, 오늘 1위 | `history/YYYY-MM-DD/`(날짜별 기록, 매일 1장) |
| 이번 주 가격 내린 상품 | `weekly/YYYY-Www.html` |
| 12월 쇼핑 결산, 연말 인기 상품 | `yearend/2026.html`, 1월부터 `report/monthly/YYYY-MM.html` |
| A vs B 비교(예: 토리든 vs 아누아) | `vs/` |

## 바꾸는 법
- 제목·설명: `rankingking/tools/build_static.py`의 `MALLS`. 한 번에 한 몰씩 바꾸고 14일 비교(measurement.md).
- 새 롱테일 페이지는 Search Console에서 **노출이 이미 있는데 맞는 페이지가 없는 쿼리**가 보일 때만 만듭니다(애드센스 저가치 판정 이력이 있어 미리 많이 만들지 않음).
