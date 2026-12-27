# 오늘 내 뇌 상태 v4 — 5단계 개선·검수 보고서

## 범위와 변경 원칙

기존 GitHub Pages 정적 사이트 `/brain/`의 게임, 점수 산정, 결과 카드, 친구 도전장, 기존 순위, 태그, 접근성, 백업 UI는 유지한다. 신규 모듈은 브라우저 저장 기록만 이용하고 새로운 네트워크 요청·API 키·백엔드를 추가하지 않는다. PWA/리포트 생성/결과 카드 변경/도전장 비교 신규 기능은 범위 밖이다. 측정 결과 및 조건별 분석은 참고용 자가 체크이며, 특정 태그·시간이 점수 변화를 일으킨다는 인과 판단이나 건강·운전·위험작업 판단을 제공하지 않는다.

기존 실제 저장 키는 사용자 예시의 `brain_history`가 아니라 `brain_state_v1` (형식 `{v:1,runs:[...]}`)이었다. 기존 규칙인 **하루 최초 기록을 대표로**, 그날의 재측정도 보존한다. 대표 점수 66, 나중 점수 99인 경우에도 대표 값은 66이다. 신규 모듈은 기존 90일/400회 한도를 유지하되 날짜별 대표 기록이 다수 재측정 때문에 사라지지 않게 우선 보존한다.

## 1. 생성·수정 파일

| 단계 | 파일 (brain/ 기준) | 역할 |
|---|---|---|
| 1 | js/brain-migrate.js | 기존 실제 runs 배열 및 요청 A/B/C/D 형태 감지, 변환, 원문 백업, 롤백, 한도, 태그·시간대·90일·스트릭 계산 |
| 1 | js/brain-history-store.js | v1 로드/저장, upsertToday, removeToday, 조회, 레거시 데이터 호환, 복원 및 명시 삭제, 변경 이벤트 |
| 2 | css/brain-theme.css, js/brain-theme.js | 기존 CSS 변수 호환 다크·라이트·고대비, 시스템 자동, 탭 가능한 4가지 옵션, OS 변경, 저장, reduced-motion |
| 3 | js/brain-radar.js | 5개 지표 SVG, 직전 7일 달력 중앙값, 실제 0과 미측정 구분, 키보드/보조기기 레이블 |
| 4 | js/brain-heatmap.js | 달력 13주×7일, 지역 날짜·등급·기호·무늬·오늘 강조, 날짜 선택 및 키보드 콜백 |
| 3·4 | css/brain-charts.css | 차트 격자·선·표식·반응형 및 범례 스타일 |
| 5 | js/brain-analysis.js, css/brain-analysis.css | 90일 대표 기록 평균, 일수 기준 태그·시간·조합 통계·가로 스크롤 표·자동 갱신 |
| 공통 | js/init-brain.js, css/brain-ui.css | 기존 화면 연결, 스트릭, 날짜 상세 dialog, 기록 미측정 상태·복원 UX, 320px 레이아웃·일본어 줄바꿈 |
| 수정 | index.html | 초기 테마 스크립트 및 스타일 링크, 설정/기록/결과/분석 컨테이너와 날짜 dialog 추가, 캐시 버전 갱신 |
| 수정 | app.js | BrainStore 연결, 기존 대표/게임/점수/공유 명세 보존, 화면·언어·접근성 연동 |
| 수정 | i18n.js | 기존 window.BRAIN_I18N 구조에 KO/EN/JA 각 88개 문자열 추가 |
| 검증 | tests/store-migration.cjs, tests/store-browser.cjs | 4종+실제 레거시, 90일, DST 지역, 데이터/백업 안전, 실제 브라우저 기록·복원 |
| 검증 | tests/theme-browser.cjs | 시스템·수동 테마, 기존 접근성·게임 신호 대비, 320px |
| 검증 | tests/charts.test.cjs, tests/charts-browser.cjs | 레이더·히트맵·0/누락/중앙값·키보드·콜백·SVG 레이아웃 |
| 검증 | tests/analysis-modules.cjs, tests/analysis-browser.cjs | 집계, 최소 일수, 형식/유니코드 및 320px 다국어 화면 |
| 검증 | tests/brain-integration.cjs | 기존 실제 UI·새 기능을 합친 모바일 테스트, 빠른/풀 게임 흐름, 업서트·공유 카드·복구 |
| 문서 | docs/brain-v4-upgrade.md | 이 보고서 |

총 23개 파일 (신규 20개, 수정 3개). 기존 `styles.css`, `manifest.json`, 아이콘/OG 이미지와 다른 서비스는 변경하지 않는다.

## 2. 구현 순서와 데이터 스키마

```text
PHASE 1 BrainMigrate → BrainStore → 기존 app.js 호환 뷰
PHASE 2 BrainTheme (초기 설정 + 기존 색상 변수)
PHASE 3 BrainRadar (현재 지표 + 직전 7일)
PHASE 4 BrainHeatmap (90일 주고받기 + 날짜 상세)
PHASE 5 BrainAnalysis (기록 변경 이벤트)
→ init-brain.js / 기존 app.js 연동 → i18n / 모바일 회귀 검증
```

- `brain_history`: `{version:1, records:{ "YYYY-MM-DD":{ts,date,score,grade,mode,metrics,tags,timeSlot,challengeId,device,timeUnknown,legacy,attempts?}},meta:{firstRecord,lastRecord,totalCount,totalRuns,streakCurrent,streakBest}}`.
- 날짜는 측정 시 로컬 날짜, 대표 기록에 추가 측정 배열을 둔다. `meta.totalCount`는 기록일 수, `totalRuns`는 재측정 포함 측정 횟수다. 날짜만 있는 기록은 정렬용 시각을 부여하되 `timeUnknown=true` 및 미확인 시간대를 유지한다. 원본에 실제 도전장 식별자가 없는 경우 `challengeId=null`이다. 원래 반응 시간(ms)은 레거시 세부값으로 보존하고 점수로 새로 추정하지 않는다.
- 90일은 오늘 포함 90개 달력 날짜이며 미래 날짜는 제외한다. 현재 스트릭은 오늘 기록이 없으면 어제부터 센다. 메타 갱신은 읽기·추가 후 수행한다.
- 마이그레이션이 필요하면 기존 원문(기존 두 키) 백업 → 새 v1 검증 저장 → 이전 키 제거 순서. 실패 시 변경 전에 저장했던 원문을 복구한다. 기존 v1은 권위 있는 원본이다. 불완전하거나 손상된 v1은 읽을 수 있는 기록만 화면에 보여주되 원본을 덮어쓰지 않는다. 보수적 5MiB 용량 가드로 같은 출처의 다른 앱 저장을 고려하고, 한도 초과 시 이전 데이터 유지.
- `upsertToday`·복원·삭제 등 성공적인 변경 후 `document.dispatchEvent(new CustomEvent("brain:history-changed"))`. 차트와 집계를 자동 갱신한다.
- 레이더: 5개 고정 축, 기준 기간은 현재 결과 날짜 직전 7개 달력 날짜의 일별 대표값이다. 없는 지표의 선과 점은 생략하고 미측정이라고 표기한다. 기존 결과 카드 PNG 렌더링과 선택 과제 점수는 그대로 유지한다.
- 히트맵: 오늘이 속한 주까지 월~일 13주(91개 위치), 미래 셀 비활성. 실제 90일 창만 표시. 색약 모드 시 4종 무늬와 5개 기호, 날짜/점수/등급 접근성 레이블. 작은 셀의 대체 수단으로 큰 날짜 선택 UI와 보기 버튼 제공.
- 분석: **일수** 기준으로 5일 미만은 안내, 태그 3일 이상, 조합 2일 이상 TOP 3. 혼합 모드의 점수는 해석 주의, 시간 미확인 기록은 시간대 집계에서 제외. 0점/기록 없음 구분, 기준선과 차이에 +/− 기호 표시.

## 3. 로드 순서 및 기존 코드 수정 지점

```text
head: brain-theme.js (FOUC 방지, DOMContentLoaded도 지원)
      기존 styles.css → brain-theme.css → brain-charts.css
      → brain-analysis.css → brain-ui.css
body: i18n.js → brain-migrate.js → brain-history-store.js
      → brain-radar.js → brain-heatmap.js → brain-analysis.js
      → init-brain.js → 기존 app.js → 기존 visit.js
```

`app.js`의 수정은 다음 지점으로 한정된다.

- `loadStore()`: `BrainStore.getRuns().map(BrainStore.toLegacy)`로 기존 평면 자료의 호환 읽기 뷰 제공. 기존 `saveStore` 및 직접 기록 키 쓰기 제거.
- `finish()`: `upsertToday(rec)` → 성공 여부에 따라 기존 저장 실패 토스트 → 기존 UI/랭킹 로직 유지.
- `streakDays()`: `BrainStore.loadHistory().meta.streakCurrent`.
- `exportJson/CSV`: 최신 호환 뷰로 기존 v3 파일 포맷 유지; `importJsonFile`: 과거/신규 포맷 검증 후 합치기.
- 전체 기록 삭제: `BrainStore.clearAll()`. 원본·마이그레이션 백업도 함께 제거해 재접속 때 삭제된 기록이 부활하지 않는다.
- `renderHome()`: 히트맵·조건 분석 표시, 0건에서도 백업 가져오기를 사용할 수 있게 하며, 이전 차트·기록 요약은 데이터 있을 때만 표시.
- `renderResult()`: 기존 화면 레이더 컨테이너를 교체하고 `BrainUI.renderRadar(rec)`. PNG 카드의 기존 캔버스 코드와 실제 점수는 동일.
- `applyPrefs()`, 기존 `setLang()` → `renderHome()`와 결과 재렌더 경로로 색약/큰글씨/왼손/언어 설정 연동.

## 4. localStorage 키 정리

| 키 | 상태/용도 |
|---|---|
| brain_history | 신규, v1 90일·최대 400 측정 |
| brain_history_backup | 신규, 최초 마이그레이션 전 원문 두 키 보존; 롤백/명시 삭제 때 처리 |
| brain_theme | 신규, auto/dark/light/high-contrast |
| brain_state_v1 | 이전 실제 기록. 성공적 변환 뒤 제거, 실패 시 유지 |
| brain_lang | 기존 언어 선택 유지 |
| brain_tags | 기존 당일 태그 선택 유지 |
| brain_nick | 기존 도전장 별명 유지 |
| brain_prefs | 기존 cb/big/sound/left 설정 (색약 권위 키) |
| brain_extras | 기존 추가 과제 선택 유지 |
| brain_colorblind | 선택적 과거 호환 읽기(기존 prefs.cb가 없을 때만), 신규 쓰기 없음 |
| rk_vid | 기존 익명 방문·랭킹 ID, 변경 없음 |

저장 한도는 같은 출처 전체 키/값의 UTF-16 바이트를 보수적으로 계산해서 5MiB 미만(64KiB 여유)을 가드한다. 사용자 측 기록 원문은 개인 브라우저 안에만 존재한다. 일반적인 400회 기록/백업 합산 수백 KB 수준으로 추정되며 실제 값은 기록량에 의존한다. 기존 키의 데이터 삭제는 명시적인 기록 지우기 또는 성공한 마이그레이션에서만 일어난다.

## 5. 다국어 및 접근성

신규 번역은 기존 `window.BRAIN_I18N.ko/en/ja`에 키별로 추가했다. 신규 키 전체는 아래 부록 참조.

- [x] 시스템 테마 / 수동 선택 우선 / 다크·라이트·고대비 / focus 3px
- [x] OS 색상 설정 변경은 auto 상태에서만 적용
- [x] 기존 색약 모드·큰글씨·왼손·소리 토글 유지 (실제 소리 청취는 미실시)
- [x] 레이더 SVG role=img 및 지표별 수치/미측정 접근성 레이블
- [x] 날짜 그리드 키보드 화살표/Enter/Space, 모달 닫기/Escape/포커스 복귀
- [x] 날짜/등급/점수 및 무늬/기호, 분석 증감 기호, 0과 미측정 구별
- [x] 44px 언어 버튼, 좁은 헤더의 브랜드·스트릭·언어 컨트롤 겹침 보정, 스크롤 가능한 분석 표
- [x] 320px / 390px에서 KO/EN/JA UI 및 접근성 모드 검증, prefers-reduced-motion 존중
- [x] 로드된 페이지에서 오프라인으로도 로컬 기록만 분석(신규 PWA/캐시 없음), 새 외부 API 없음

## 6. 로컬 테스트 포인트와 재현 명령

저장소 루트에서 `python -m http.server 8770` 실행 후 `http://127.0.0.1:8770/brain/`를 열 수 있다. 테스트가 자체 서버를 시작하는 경우 포트 8770을 비워둔다.

```bash
cd brain
TZ=Asia/Seoul node tests/store-migration.cjs
TZ=America/New_York node tests/store-migration.cjs
node tests/charts.test.cjs
node tests/analysis-modules.cjs
# Playwright + Chromium 설치 환경 (CHROMIUM_PATH는 실제 브라우저 실행 파일)
CHROMIUM_PATH=/path/to/chromium node tests/store-browser.cjs
CHROMIUM_PATH=/path/to/chromium node tests/theme-browser.cjs
CHROMIUM_PATH=/path/to/chromium node tests/charts-browser.cjs
CHROMIUM_PATH=/path/to/chromium node tests/analysis-browser.cjs
CHROMIUM_PATH=/path/to/chromium BRAIN_GAME_WIDTH=320 node tests/brain-integration.cjs
CHROMIUM_PATH=/path/to/chromium BRAIN_TEST_MODE=quick node tests/brain-integration.cjs
```

| 단계 | 검증 결과 |
|---|---|
| 1 | 한국/미국 지역 시간대 각각 10개 시나리오 통과. A~D 및 실제 v1, 원본 백업 보존, 90일/재측정, quota/rollback, 손상된 v1 보호, 이벤트, JSON 복원. 실제 360px 브라우저 JSON·CSV 다운로드/복원·삭제 및 재접속 테스트 통과. |
| 2 | Chromium 320px 33개 항목 통과. 시스템 테마 전환과 수동 유지, 색약/큰글씨/왼손, 게임 색 대비, 재접속, reduced-motion. |
| 3·4 | 단위 및 320px Chromium 통과. 5축, 과거 7일, 누락 지표 및 실제 0, 91셀, XSS, 미래 날짜, DST, 키보드·모달, 가로 넘침 및 JS 오류 없음. |
| 5 | 단위 및 320px 브라우저 검증 통과. 일자별 최대 1개 대표값, Unicode·태그 중복, 3/2/5일 경계, 미확인 시간 제외, CSV 데이터 보존, KO/EN/JA, 기록 변경 재렌더. |
| 공통 | 통합 320px 기록·3언어 + 실제 DOM을 이용한 풀 5종 게임 48개/빠른 체크 46개 검증 통과(결과 폭 320·390px), 결과 레이더 및 기존 PNG 다운로드, 기존 백업 복원, 로컬 변경·상태 유지. 외부 API/광고는 모의 응답. PC 1440px 영어·자동 라이트, 91셀과 분석 표 정상, 가로 넘침·JS 오류 없음. |

실제 게임 테스트는 가상 시간/프로그램 입력으로 동작 순서만 검증했으며 사람의 실제 반응·점수나 임상 측정이 아니다. 실제 서버 순위 제출, 개인 PII·건강기록 접근, 실제 모바일 기기의 음향·QR 스캔은 실행하지 않았다. 운영 배포 후 실제 기기 검증은 승인 뒤 별도 진행.

## 부록: 신규 i18n 키 (각 88개)


```text
analysis.avgLabel
analysis.baseline
analysis.caveat
analysis.col.avg
analysis.col.best
analysis.col.days
analysis.col.delta
analysis.col.tag
analysis.days
analysis.empty
analysis.emptyTitle
analysis.noData
analysis.pairStats
analysis.pairs.empty
analysis.pairs.hint
analysis.pairs.title
analysis.progress
analysis.progressText
analysis.slot.afternoon
analysis.slot.evening
analysis.slot.morning
analysis.slot.night
analysis.slots.hint
analysis.slots.title
analysis.tags.empty
analysis.tags.hint
analysis.tags.region
analysis.tags.title
analysis.title
brain.analysis.sub
brain.analysis.title
brain.detail.close
brain.detail.empty
brain.detail.meta
brain.detail.notMeasured
brain.detail.retests
brain.detail.score
brain.detail.tags
brain.detail.title
brain.heatmap.streak
brain.heatmap.sub
brain.heatmap.title
brain.radar.subtitle
brain.record.empty
brain.record.migrationWarning
heatmap.emptyDay
heatmap.future
heatmap.month
heatmap.month.1
heatmap.month.10
heatmap.month.11
heatmap.month.12
heatmap.month.2
heatmap.month.3
heatmap.month.4
heatmap.month.5
heatmap.month.6
heatmap.month.7
heatmap.month.8
heatmap.month.9
heatmap.noRecords
heatmap.open
heatmap.recorded
heatmap.select
heatmap.title
heatmap.weekday.fri
heatmap.weekday.mon
heatmap.weekday.sun
heatmap.weekday.wed
radar.axis.focus
radar.axis.memory
radar.axis.pattern
radar.axis.reaction
radar.axis.time
radar.current
radar.median
radar.missing
radar.noMedian
radar.summary
theme.auto
theme.autoDesc
theme.dark
theme.darkDesc
theme.highContrast
theme.highContrastDesc
theme.light
theme.lightDesc
theme.title
```
