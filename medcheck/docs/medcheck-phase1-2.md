# MEDCHECK 2.2.0 — 복용 기록 대시보드·고령자 모드

검수용 릴리스, 2026-12-25 KST. 로컬 기기의 복용 체크 기록만 처리한다. 기존 제품/성분 데이터, 의료 판단 엔진, 근거 파일, 웹 푸시 서비스 워커, Google Calendar 및 ICS 생성 코드는 수정하지 않았다. PWA·백업 UI·유연한 스케줄/복용 3선택은 범위 밖이다.

## 1. 생성·수정 파일

| 파일 | 역할 |
|---|---|
| `js/medcheck-migrate.js` | 실제 과거 프로필과 4가지 일반 레거시 형식, 백업·롤백, 90일·프로필 분리·저장한도·복용 슬롯 기록 |
| `js/medcheck-heatmap.js`, `css/medcheck-heatmap.css` | 7일/30일 SVG, 5개 상태, 기호·무늬·ARIA, 날짜 선택과 키보드 조작 |
| `js/medcheck-adherence.js`, `css/adherence.css` | 주간 KPI 3개, 전주 대비, 연속 기록, 약별 기록률, 인사이트, 상세 모달 |
| `js/medcheck-a11y.js`, `css/medcheck-accessibility.css` | 16·20·24px, 시스템/수동 고대비, 기존 다크/라이트, 큰 글씨 안내, 선택적 단순화, 터치·초점 |
| `js/init-medcheck.js` | 저장 오류 안내, 기록 변경·접근성 이벤트 연결 |
| `index.html` | 대시보드/설정 컨테이너, 안전 문구, 스크립트와 CSS 버전 |
| `app.js` | 기존 복용 체크 3개 경로, 가족 전환, 스케줄 렌더링, 초기화 연동 |
| `i18n.js` | 기존 다국어에 대시보드 레이블/안내 추가 |
| `tests/migrate.test.cjs` | 마이그레이션·가족 분리·롤백·90일·용량·중복·시간 판정 |
| `tests/heatmap.test.cjs`, `tests/heatmap-browser.cjs` | 히트맵 연산과 실제 모바일 Chromium |
| `tests/adherence-modules.cjs`, `tests/adherence-browser.cjs` | 기록률·연속 기록·인사이트·상세·렌더 |
| `tests/a11y-browser.cjs` | 접근성 47개 검사 |
| `tests/integration.cjs` | 실제 /medcheck/ 진입 페이지 기반 회귀 41개 검사 |
| `docs/medcheck-phase1-2.md` | 본 보고서 |

## 2. 구현 순서와 테스트

PHASE 1: 원본 저장소 확인 → 마이그레이션 → 히트맵 → 주간/약별/인사이트 → 기존 UI 체크 경로 연결. PHASE 2: 글씨, 고대비, 단순화, 설정 영속화 → 모바일/키보드 검증. 프로젝트 루트 아래 `medcheck/`에서 실행한다.

```sh
TZ=Asia/Seoul node tests/migrate.test.cjs
TZ=America/New_York node tests/migrate.test.cjs
node tests/heatmap.test.cjs
node tests/adherence-modules.cjs
CHROMIUM_PATH=/tmp/chromium node tests/heatmap-browser.cjs
CHROMIUM_PATH=/tmp/chromium node tests/adherence-browser.cjs
CHROMIUM_PATH=/tmp/chromium node tests/a11y-browser.cjs
CHROMIUM_PATH=/tmp/chromium node tests/integration.cjs
```

Chromium과 Playwright 설치 경로는 환경에 맞게 `CHROMIUM_PATH`, `PLAYWRIGHT_PATH`로 설정한다. 실제 entry point 테스트: 320px 모바일·1440px PC, 기존 데이터 이관/가족 전환, 약 선택·중복 경고·상한 행·출처, 스케줄 5개 슬롯, 실제 체크/취소, 모달/ESC, 리필, 붙여넣기 인식, ICS 파일 다운로드 및 반복 규칙, 인쇄 함수, 설정 저장/새로고침, KO/EN 전환, JS 오류 0개. 단위 테스트 및 47개 접근성 검사도 통과했다. 테스트는 합성 약 목록/기록이며 실제 사용자 건강 기록을 열지 않았다. 외부 요청은 차단했다. 브라우저 알림 실기기 수신, 실제 약 복용, 임상적 타당성, 전체 WCAG 인증은 이 검수 범위가 아니다.

## 3. 로드 순서

head: 기존 styles.css → 신규 a11y JS (조기 data-theme/fontsize) → heatmap/adherence/accessibility CSS.
body: 기존 data/evidence/engine/i18n → migrate → heatmap → adherence → init-medcheck → app.js. DOMContentLoaded에 마이그레이션과 대시보드 초기화, 앱이 실제 프로필/언어를 적용한 후 접근성 초기화와 대시보드 재연결. 앱 파일 및 신규 파일은 v2.2.0 쿼리로 캐시 구분. 서비스 워커 수정 없음.

## 4. 저장 키와 마이그레이션

| 종류 | 키 | 의미 |
|---|---|---|
| 기존 유지 | `medcheck_profiles` | 가족별 약, 복용 그룹 체크·시간·남은 수량·기존 일별 합계 |
| 기존 호환 | `medcheck_sel`, `medcheck_times`, `medcheck_done`, `medcheck_custom`, `medcheck_fired`, `medcheck_lang`, `medcheck_pushSyncAt`, `medcheck_big`, `medcheck_theme` | 과거 설정과 기존 기능 유지. 테마는 기존 light/dark를 지원하고 high-contrast 추가, big 키도 동기화 |
| 선택 읽기 | `medcheck_history`, `medcheck_log`, `medcheck_checks`, `medcheck_taken`, `medcheck_records` | 프로필 기록이 없을 때 이전 형식 우선순위대로 변환; 원본은 삭제하지 않음 |
| 신규 | `medcheck_doses` | `{version:1,doses:[],meta:{firstDose,lastDose,totalCount,lastPrune}}` |
| 신규 | `medcheck_doses_backup` | 최초 마이그레이션 전 사용한 원본 저장 문자열의 기기 내 백업 |
| 신규 | `medcheck_fontsize`, `medcheck_simple_mode`, `medcheck_a11y_suggested`, `medcheck_theme_previous` | 글씨·단순화·최초 안내·고대비 해제 시 이전 테마 복원 |

캐시는 사용하지 않는다. 전체 origin localStorage에 UTF-16 바이트를 보수적으로 계산해 5 MiB에서 64 KiB 여유를 둔다. 90일 범위, ID 중복 제거, 가족별 필터링, 저장 실패 시 이전 값 유지; 손상된 v1 원본은 임의로 초기화하지 않는다. 다른 서비스가 이미 한도를 사용하고 있으면 신규 저장을 멈추고 경고한다. 브라우저별 저장 정책은 다를 수 있다.

실제 이전 앱의 기록은 약별 타임스탬프가 아니라 `medcheck_profiles.list[프로필].history[날짜]={total,done}`, `done[날짜|slot]=1`이다. 과거 합계는 **시간대별 체크 단위**로 유지하고 약 이름이나 복용 시각을 새로 추정하지 않는다. 신규 기록은 실제 화면에 보이는 약별 슬롯 단위이며, 과거 합계와 신규 약별 기록을 섞어 보는 경우 단위 차이를 안내한다. 예전 오늘 완료 슬롯에는 불명확한 개별 약을 역추정하지 않는다. 원본은 유지하며 실제로 누른 체크/해제만 반영한다. 합성 검증: 나 4건(과거 완료 2, 미완료 1, 오늘 구형 체크 1), 가족 2건, 91일 이전 4건 제외, 중복 방지 및 타임스탬프 보존 확인. 일반 A 배열/B 날짜맵/C wrapper/D v1도 검증. 사용자 실기기의 실제 건수는 아직 미확인.

주간 비율 = (완료+지연)/(완료+지연+놓침). 이번 주/지난 주는 현지 월요일~일요일. 건너뜀/대기/미기록은 제외한다. 시간표에 실제 등록된 시점이 예정+30분 이전이고 그 뒤 체크가 없을 때만 미체크/놓침으로 집계한다. 처음 기록을 시작하는 시점보다 이미 지났던 일정은 임의로 놓침 처리하지 않는다. 당일 조기 완료는 실제 사용자가 눌러 기록한 경우만 포함한다. 과거 미확정일은 완전 완료 스트릭으로 판정하지 않는다. 복약을 했는지 여부를 의료적으로 검증하는 기능은 아니다.

## 5. 다국어 추가 키

기존 KO/EN/JA/ZH/ES/FR/DE/VI 선택은 유지. 신규 문구 KO/EN, 다른 언어는 기존 v2 관례에 따라 영어 폴백. 신규 키:
- `adh.title, subtitle, storageError, period, 7d, 30d, settings, fontSaved, disclaimer`
- `adh.thisWeek, previousWeek, rate, noData, count, change, streak, days, best, streakNote, missedWeek, missedCount, missedNote, period7, period30, range, byMed, byMedEmpty, lowRecord, insights, insightNeed, insightEmpty, insightSlot, insightWeekday, insightMed, insightStreak, detailTitle, close, detailEmpty, scheduled, takenTime, note, unknownName, unknownScheduled, legacyName`; `adh.status.*`, `adh.slot.*`, `adh.weekday.0..6`.
- `heatmap.title, selectDate, viewDetails, aria, today, legend, pendingNote, emptyDetail, status.*`.
- `a11y.title, fontsize, normal, large, xlarge, contrast, defaultTheme, highContrast, simple, simpleDesc, off, on, banner, dismiss, enlarge, bigToggle, restoreTheme, lightToggle, darkToggle`.

## 6. 면책과 대비 검사

- [x] 기존 성분·상한·처방·출처 및 의료 판단 상담 문구 유지.
- [x] 신규 대시보드에 기록률은 의료 판단이 아니며 약사·의사와 상담하라는 문구.
- [x] 무기록을 미복용으로 단정하지 않고, 과거 집계 단위·시간 불명확성을 고지.
- [x] 단순화 모드에서도 기존 약·상한·경고·복용 시간표·체크·리필·상담 요약·설정 유지.
- [x] 상태 색+기호+패턴+숫자, 날짜 SVG 접근성/보조 네이티브 선택, 키보드 초점, 48px 기본 터치 컨트롤.
- [x] 시스템 대비/감소된 모션, 폰트 16/20/24px 설정 저장, 첫 방문 제안.

W3C WCAG 2.2 일반 텍스트 AA ≥4.5:1, AAA ≥7:1. 지정 고대비 표본 sRGB 상대 휘도 계산(전체 페이지 WCAG 인증이 아님):

| 대상 | 전경/배경 | 대비 | AA/AAA 일반 문자 |
|---|---|---:|---|
| 본문 | #FFFFFF / #000000 | 21.00 | 통과/통과 |
| 카드 본문 | #FFFFFF / #0A0A0A | 19.80 | 통과/통과 |
| 설명 | #B0B0B0 / #0A0A0A | 9.13 | 통과/통과 |
| 강조 버튼 | #000000 / #FFB000 | 11.46 | 통과/통과 |
| 완료 상태 | #00FF7F / #0A0A0A | 14.72 | 통과/통과 |
| 주의 상태 | #FFD700 / #0A0A0A | 14.12 | 통과/통과 |
| 신규 누락 텍스트 | #FF9B9B / #0A0A0A | 9.82 | 통과/통과 |
| 링크 | #00BFFF / #0A0A0A | 9.33 | 통과/통과 |
| 기존 요청 오류 토큰 | #FF5555 / #0A0A0A | 6.30 | 통과/미달 (새 대시보드 텍스트는 더 밝은 색 사용) |

출처: [W3C Contrast (Minimum)](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum), [W3C Contrast (Enhanced)](https://www.w3.org/WAI/WCAG22/Understanding/contrast-enhanced).

## 7. 기존 코드 연동

`applyProfile`에서 활성 프로필 지정; `renderChecks`에서 실제 슬롯 스냅샷 동기화; `setSlotChecked`를 기존 체크 버튼, 카운트다운의 '지금 복용했어요', 알람 체크에 공통 적용. `compute` / 목록 비우기/마지막 항목 삭제 시 해당 날 미확정 일정 정리, 완료 기록 유지. 1분마다 시간 경과와 날짜 전환을 반영. 기존 가족 저장·UI는 그대로 두고 신규 `medcheck:doses-changed`로 대시보드 갱신. `medcheck:a11y-changed`는 표시 설정만 변경한다. 새 API/서버 호출 없음.
