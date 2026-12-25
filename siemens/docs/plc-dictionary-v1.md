# 지멘스 PLC 닥터 — 기술 사전 v1 (9 PHASE)
기준: 2026-12-26 KST, main 5689b39b8e3bf70a650c8cd7d33bf07da1d063a6. 검수 전용, 운영 병합/배포하지 않음.

## 1. 기존 기능과 공존
현재 사이트에는 요청에 명시된 353개 알람 외에도 증상 진단, 상태워드, 계산기, 드라이브 표, HMI, 하드웨어, 기존 파라미터 사전, 일지 및 내 점검이 이미 있다. 기존 assets/*.js, assets/*.css, code/ 페이지 및 DB, 기존 저장 키와 URL은 변경하지 않았다. 기존 .view 라우터가 새 view-knowledge를 인식하도록 HTML에 탭을 추가하고 8개 사전 화면을 그 안에 배치했다. 새 홈에서 기존 알람 검색과 LED 진단으로 한 번에 이동한다. 기존 #c/… 및 #view=… 딥링크와 tool 쿼리, 기존 검색 입력 #q는 유지했다. 새 통합 검색은 기존 DB.cards를 직접 읽기만 하고 옛 알람 상세 화면을 그대로 연다. 별도 서버/API 키가 없다.

## 2. 생성·수정 파일 (30개)
| PHASE | 파일 | 역할 |
|---|---|---|
| 1 | css/design-system.css | 테마 변수, 16/20/24px, CSS 스코프, 공통 카드·표·모달·토스트, 반응형 |
| 1 | js/init.js | 테마/글씨/최근 검색 저장, 공통 렌더러, 안전한 HTML 이스케이프, 코드 복사 및 native dialog |
| 2 | js/data-plc-models.js | CPU 4개 패밀리, 24 모델, 비교 11행, G1/G2 구분, 판본·출처 |
| 2 | js/section-models.js | 패밀리 상세·비교표 |
| 2 | css/models.css | 모델 카드 |
| 3 | js/data-languages.js | LAD/FBD/SCL/STL, 9 예제, 비교 12행, 추천 5 |
| 3 | js/section-languages.js | 언어·지원 CPU·상세 |
| 3 | css/languages.css | 언어 레이아웃 |
| 4 | js/data-instructions.js | 명령어 30, 카테고리 7, 교육용 예제 |
| 4 | js/section-instructions.js | 아코디언, 상세·복사 |
| 4 | css/instructions.css | 분류별 카드 |
| 5 | js/data-datatypes.js | 데이터 타입 23, 분류 6, 비교 18행, 팁 6 |
| 5 | js/section-datatypes.js | 분류·범위·상세 |
| 5 | css/datatypes.css | 데이터 타입 카드 |
| 6 | js/data-communication.js | 프로토콜 4, STATUS 24, 비교 10행, 가이드5 |
| 6 | js/section-communication.js | 통신/STATUS/출처·블록별 상세 |
| 6 | css/communication.css | 통신 카드 |
| 7 | js/data-diagnostics.js | LED 4·OB 3·오류7·방법4·LED 조합5 |
| 7 | js/section-diagnostics.js | LED 상태, OB/오류 모달, 진단 표 |
| 7 | css/diagnostics.css | 상태·색상 표시 |
| 8 | js/data-tia.js | 7 흐름·2 뷰·4 블록·10 실수·10 단축키 |
| 8 | js/section-tia.js | 프로젝트 타임라인, 블록, 실수, 단축키 |
| 8 | css/tia.css | 타임라인·키보드 키 |
| 9 | js/global-search.js | 8 분류, 점수·강조·더보기·중복 방지·DB 재인덱싱 |
| 9 | js/home.js | 8 홈 카드, 섹션 전환, 기존 화면 연결 |
| 9 | css/search-home.css | 홈/검색 결과 |
| 통합 | index.html | 새 탭과 섹션, 정적 스크립트, 기존 콘텐츠 보존 |
| 통합 | sw.js | 기술 사전 정적 파일 사전 캐시, 다른 앱 캐시 보존, 코드 페이지 캐시 분리 |
| 검증 | tests/dictionary-smoke.py | Chromium 320/1440 실제 사이트 진입점 통합 검증 |
| 문서 | docs/plc-dictionary-v1.md | 변경/검증/한계 보고서 |

## 3. 로드 순서
먼저 기존 assets/style.css 및 나머지 기존 CSS, 이어 design-system → models → languages → instructions → datatypes → communication → diagnostics → tia → search-home. 웹폰트는 요청한 CDN을 선택적으로 사용하며 실패 시 시스템/모노 폰트. 기존 스크립트 data, drivecodes, v3data, app, v3, cam, hmi, hw, drive-tools 순서를 그대로 유지한다(기존 라우터/DB 초기화 필요). 그 다음:
1. init.js
2. data-plc-models.js
3. data-languages.js
4. data-instructions.js
5. data-datatypes.js
6. data-communication.js
7. data-diagnostics.js
8. data-tia.js
9. section-models.js
10. section-languages.js
11. section-instructions.js
12. section-datatypes.js
13. section-communication.js
14. section-diagnostics.js
15. section-tia.js
16. global-search.js
17. home.js
DOMContentLoaded에서 순차 초기화, 1초 뒤 기존 DB.cards 재스캔. 기존 방문/법적 안내 코드도 유지한다. 검색어·URL 문자열은 HTML 이스케이프 후 렌더링한다.

## 4. 저장 키
- siemens_theme: dark / light / high-contrast (기존 siemens.theme.v1과 호환)
- siemens_fontsize: normal / large / xlarge
- siemens_recent_searches: 최대 10개, 각각 최대 100자. Enter/입력 확정 시 저장, 지우기 가능.
기존 siemens.saved.v1, notes/checks 및 기타 기존 페이지의 localStorage 삭제/변환 없음. 새 세 키는 최악에도 수 KB, 전체 5MiB 이내 확인. 기존 알람을 통합 사전 저장소로 복제하지 않는다.

## 5. 데이터와 검색
| 분류 | 인덱스 |
|---|---:|
| 모델 | 28 (패밀리4 + 개별모델24) |
| 언어 | 4 |
| 명령어 | 30 |
| 데이터 타입 | 23 |
| 통신 | 28 (프로토콜4+STATUS24) |
| 진단 | 14 (LED4, OB3, 오류7) |
| TIA | 11 (블록4, 흐름7) |
| 기존 알람 | 353 |
| 합계 | 491 |

신규 인덱스 138개. 원문에 합계와 명시 열거 내용이 서로 달라 모델 24개+패밀리4, 데이터 타입 23개, STATUS 24개를 누락 없이 사용했다. STATUS 80A6는 해당 공식표에서 보편적 의미를 확인하지 못해 미확인으로 표시했다. 같은 코드라도 통신 블록, CPU, TIA/펌웨어에 따라 의미가 다르다. 지원 범위·자료 출처가 확인되지 않은 항목은 추정 대신 해당 제품 매뉴얼 확인을 안내한다. 매뉴얼 링크는 각 자료의 상세에서 제공하며 클릭 전 외부 문서 통신 없음. 교육 예제는 내부 모의 변수·격리 프로젝트에 한정하고 실제 설비 다운로드/운전을 자동 수행하지 않는다.

주요 공식 원문:
- [S7-1200 G1 제품 카탈로그](https://sieportal.siemens.com/en-gb/products-services/10045649)
- [S7-1200 G2 제품 카탈로그](https://sieportal.siemens.com/en-ww/products-services/10593999)
- [S7-1500 표준 CPU](https://sieportal.siemens.com/en-ww/products-services/10204208)
- [S7-1500 F-CPU](https://sieportal.siemens.com/en-ae/products-services/10215993)
- [STEP 7 V20 데이터 타입](https://docs.tia.siemens.cloud/r/en-us/v20/data-types/overview-of-the-valid-data-types)
- [STEP 7 S7-1200 기본 명령어](https://docs.tia.siemens.cloud/r/simatic_s7_1200_manual_collection_enus_20/basic-instructions/bit-logic-operations/bit-logic-instructions)
- [S7-1200 G2 세대별 차이](https://docs.tia.siemens.cloud/r/simatic_s7_1200_g2_manual_collection_enus_20/comparison-to-s7-1200/comparison-to-s7-1200)
- [TIA Portal V20 키보드 기본 명령](https://docs.tia.siemens.cloud/r/en-us/v20/introduction-to-the-tia-portal/user-interface-and-operation/keyboard-operation-in-the-tia-portal/basic-functions-of-the-tia-portal)

## 6. 테스트
로컬 저장소 루트에서 python -m http.server 8768, 다른 터미널에서 Playwright 설치 후 python siemens/tests/dictionary-smoke.py (BROWSER 환경변수로 Chromium 실행 파일 지정 가능). 실제 기존 index.html+assets와 새 파일을 동일 출처로 제공했으며 광고, 방문 통계, 외부 웹폰트 요청은 테스트에서 차단했다. 운영 데이터 변경 없음.

Chromium 143: **150개 검사 통과 (320 × 900 / 1440 × 900 각각 75)**. 8개 홈 카드, 7개 사전 모달과 출처, ESC, TON 세 항목, CPU·REAL·TIA, 더보기, 입력 이스케이프, 클립보드, 최근 검색 수, 3단 글씨, 3개 테마(다크 초기), 3키 새로고침 유지, 491 인덱스 및 353 재인덱싱, 기존 F30001/80A1/16#8001, MLFB, LED, 증상/상태워드/계산기/드라이브/HMI/하드웨어/사전/일지/내 점검 진입, 가로 페이지 넘침 없음, 앱 콘솔 오류 및 JS 예외 0건. 외부 네트워크 차단 로그는 앱 오류와 구별했다. SW 로컬 직접 등록 별도 검증: 44 캐시 자원, 오프라인 새로고침 후 491개 검색 인덱스 및 TON 3건, JS 예외 0. 실제 안드로이드 기기, 실 PLC·TIA Portal 실행 결과 및 운영 Pages 배포는 확인하지 않았다.

## 7. 이용·안전 면책
"이 도구는 공식 매뉴얼을 참고한 정리 도구입니다. 최종 판단은 지멘스 공식 문서와 현장 조건을 기준으로 하세요."
공식 문서 모델/판본 확인, 안전 절차 준수. 현재 작업은 코드 리뷰 전용, 생산 설비 연결/변경 및 GitHub Pages 배포 없음.
