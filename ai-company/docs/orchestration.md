# AI 회사 v82 — 운영 대시보드 구축·검증 보고서

## 1. 결과 및 범위

기존 GitHub Pages 정적 사이트에 **운영** 탭을 추가한다. 기존 단톡방·결과물·업무 보드·실시간 작업실·설정·자비스 다리 경로는 그대로 유지하며, 기존 업무 승인·GitHub 기록 로직은 바꾸지 않았다. 이 PR은 검토용으로, 병합·배포하지 않는다. 총 93개 파일(신규 90개 / 수정 3개)을 대상으로 한다.

- 연결 전: 10명의 예시 텔레메트리·품질 지표 및 10개 작업. 모든 화면에 데모 표시.
- 연결 후: 기존 PAT를 활용해 동일 비공개 저장소의 `tasks.json`, 선택적 `telemetry.json`, `quality.json`만 GET으로 읽는다. 토큰 값은 화면·URL·백업에 노출하지 않는다. 신규 AI API 키 불필요.
- 실제 계측 JSON 두 파일의 조회는 404였으므로 값은 **미집계**로 남긴다. 예시 값을 연결 상태에 대체하지 않는다. 실제 비용/품질 데이터 수집기와 유료 API 연동은 이 범위에 포함되지 않는다.
- 기존 업무 원본은 읽기 전용이다. 운영 칸반의 수정, 완료/삭제 및 프리셋은 기기 내 오버레이이며 사장님의 실제 업무 승인 또는 팀 공유 변경을 대신하지 않는다. 실제 승인은 기존 업무 탭 사용.
- 조직도의 위임 관계는 데모에서만 예시이며 연결 후 실측 권한이 확인되지 않은 위임선은 표시하지 않는다.

## 2. 생성·수정 파일 및 역할

경로는 `ai-company/` 기준. 아래 소스는 개별 생성되며, 실행 시 동일 순서의 정적 번들로 묶는다.

| PHASE | JS·기타 파일 | 역할 |
|---|---|---|
| 1 | `css/variables.css`, `css/orchestration.css` | 디자인 변수, 다크 운영 탭, 모바일·기존 화면 격리 |
| 2 | `js/demo-data.js`, `js/aico-core.js` | 예시 10명·10건, 안전한 로컬 저장·실데이터 정규화·이벤트 |
| 3 | `js/render-telemetry.js` | 비용 KPI·직원 카드·7일 SVG |
| 4 | `js/render-quality.js` | 성공·재작업·사고·거버넌스 |
| 5 | `js/render-dependency.js` | 위상 레이어·순환 방어·히트맵·조직도 |
| 6 | `js/render-charts.js` | 품질 추이·도넛·상태 분포 |
| 7 | `js/render-modals.js`, `js/render-agent-charts.js` | 상세 모달·키보드 접근성·미니차트 |
| 8 | `js/render-kanban.js`, `js/kanban-excluded-panel.js` | 칸반·드래그·모바일 이동 선택·제외 복원 |
| 9 | `js/render-kanban-filters.js`, `js/filter-diff.js`, `js/preset-io.js`, `js/preset-share.js`, `js/preset-default.js`, `js/render-filter-presets.js` | 필터·프리셋 CRUD·공유·IO·기본값 |
| 10 | `js/render-task-form.js` | 생성·수정·삭제·의존성 검증 |
| 11 | `js/sound-manager.js`, `js/notifications.js`, `js/task-notifications.js` | 짧은 인터페이스 신호·토스트·선후행 알림 |
| 12 | `js/qr-share.js`, `js/share-analytics.js`, `js/vendor/qrcode.js`, `js/vendor/qrcode.LICENSE.txt`, `assets/logo.png` | 실제 QR PNG/SVG·로고·만료 파일명·공유 기록·공식 MIT 라이브러리 |
| 13 | `js/excluded-categories.js`, `js/blacklist-presets.js`, `js/blacklist-linking.js`, `js/blacklist-history.js`, `js/shared-preset-save.js` | 제외·사유·그룹 연동·이름 이력·공유 미리보기 |
| 14 | `js/excluded-stats.js`, `js/stats-export.js`, `js/stats-snapshots.js`, `js/snapshots-export.js` | 통계·52주 스냅샷·CSV/JSON |
| 15 | `js/category-colors.js`, `js/color-themes.js`, `js/themes-io.js` | 색상 편집·5종 내장·최대 6종 커스텀 테마 |
| 16 | `js/settings-backup.js`, `js/gist-backup.js`, `js/gist-history.js`, `js/backup-notifications.js` | 선택 백업·미리보기·5분 지연·리비전·알림 |
| 17 | `js/init-telemetry.js`, `js/init-dependency.js`, `js/init-charts.js`, `js/init-kanban.js`, `js/init-settings.js`, `js/init-orchestration.js` | 컨테이너·화면 초기화·데이터 변경 이벤트 |
| 18 | 아래 CSS 목록 | 반응형, 접근성, 모달·표·폼·차트·색상 |
| 19 | `index.html`, `app.js`, `sw.js`, `tools/orchestration-bundle.json`, `tools/build-orchestration-bundle.py`, `js/orchestration.bundle.js`, `css/orchestration.bundle.css` | 운영 탭·읽기 전용 연결·서비스워커·순서 보존 번들 |
| 20 | `tests/dashboard-test.html`, `tests/test-kanban.cjs`, `tests/preset-modules.cjs`, `tests/presets-browser.cjs`, `tests/stats_modules.cjs`, `tests/stats_browser.cjs`, `tests/test-backup.cjs`, `tests/orchestration-integration.cjs`, `tests/orchestration-offline.cjs`, 이 문서 | 단위/브라우저/오프라인·보안 검증 |

CSS 전체(설계 28개 및 운영 셸·번들 2개):

```text
variables.css, orchestration.css, components.css, modal.css, mini-charts.css
kanban.css, kanban-filters.css, filter-presets.css, task-form.css
notifications.css, sound-settings.css, preset-io.css, preset-share.css
share-analytics.css, qr-share.css, shared-preset-save.css, shared-preview.css
excluded-panel.css, blacklist-presets.css, blacklist-history.css
excluded-stats.css, category-colors.css, color-themes.css, themes-io.css
stats-snapshots.css, gist-backup.css, gist-history.css
settings-backup.css, backup-notifications.css, orchestration.bundle.css
```

원본 별도 보관 + 실행 번들: `orchestration-bundle.json`의 css/js 배열이 PHASE 19 순서를 정의한다. `aico-core.js`가 먼저, 기존 요청 순서대로 모듈을 실행하고 마지막에 `init-orchestration.js`가 연결된다. QR 라이브러리는 공식 npm qrcode-generator 1.4.4 소스와 MIT 라이선스를 그대로 로컬에 넣었다. PAT를 보관하는 동일 출처에서 외부 CDN 스크립트를 실행하지 않아 안전하고 오프라인에서도 QR 생성 로직이 동작한다. UI 알림음은 음악이 아닌 짧은 기능 신호를 Web Audio로 재생하며 사용자 조작·브라우저 정책에 따른다.

## 3. 실행 순서 / 의존성 그래프

```mermaid
flowchart TD
  P1[1 디자인] --> P2[2 데이터·Core]
  P2 --> P3[3 텔레메트리]
  P2 --> P4[4 품질]
  P2 --> P5[5 의존성]
  P3 --> P6[6 차트]
  P4 --> P6
  P5 --> P7[7 모달·미니차트]
  P6 --> P7
  P2 --> P8[8 칸반]
  P7 --> P8
  P8 --> P9[9 필터·프리셋]
  P8 --> P10[10 작업 폼]
  P10 --> P11[11 알림]
  P9 --> P12[12 공유·QR]
  P9 --> P13[13 제외·블랙리스트]
  P12 --> P13
  P13 --> P14[14 통계·스냅샷]
  P13 --> P15[15 색상·테마]
  P14 --> P16[16 백업]
  P15 --> P16
  P7 --> P17[17 초기화]
  P11 --> P17
  P16 --> P17
  P1 --> P18[18 CSS]
  P17 --> P19[19 번들·로드]
  P18 --> P19
  P19 --> P20[20 통합 검수]
```

로컬 실행 (저장소 루트):
```bash
python ai-company/tools/build-orchestration-bundle.py
python -m http.server 8767
# 브라우저: http://127.0.0.1:8767/ai-company/?tab=orchestration
```
원본 JS/CSS를 수정할 때마다 번들을 재생성한다. 기존 앱은 기존 URL을 계속 사용한다.

## 4. 로컬 테스트 시나리오

| 시나리오 | 방법 / 기대 결과 |
|---|---|
| 데모 | 새 브라우저, 기존 PAT 없이 운영 탭 → 10명·10 작업·3 비용 KPI·품질·의존성·모달 정상 |
| 칸반 | 카드 드래그 또는 모바일 이동 선택 → 변경·새로고침 유지, 원본 불변 |
| 프리셋 | 우선순위/담당 필터, 현재 필터 저장, 공유 URL 복사 → 공유 기록 1 증가 |
| 공유 | 다른 브라우저에서 URL → 만료/스키마 확인, 자동 적용, 쿼리 제거, 미리보기 저장 배너 |
| QR | 로고 켜기/끄기, PNG/SVG 저장 → 실제 QR 디코딩 성공, 로고 256×256 |
| 블랙리스트 | 작업 제외 사유/분류, 목록 저장, 프리셋 연결·이름 변경 → 자동 이름 동기화와 이력 |
| 통계 | 통계 → 주간 스냅샷 저장, CSV/JSON → UTF-8 BOM 및 수식 삽입 방어 |
| 테마 | 내장 테마 적용, 색상 변경, 내 테마 저장·JSON 내보내기 |
| 백업 | 실제 계정 연결 대신 모의 GitHub Gist GET/POST/PATCH, 전체/선택 복원, 버전 이력→이전 버전 복원 |
| 장애 | 선택적 계측 JSON 404, 실제 자료만 표시; 네트워크 차단 후 서비스워커 캐시, 저장 한도 거부 |
| 회귀 | 기존 5개 탭과 자비스 유지, 운영 탭 데이터 읽기 전용, 새 오케스트레이션 테스트에서 Github 쓰기 0회 |

Playwright가 설치된 환경에서 `CHROMIUM_PATH=/path/to/chromium node ai-company/tests/orchestration-integration.cjs` 실행. 같은 방식으로 `orchestration-offline.cjs`, `test-kanban.cjs`, `stats_browser.cjs`, `test-backup.cjs` 실행. 순수 검증은 `node ai-company/tests/preset-modules.cjs`, `node ai-company/tests/stats_modules.cjs`. QR 디코딩 검증은 테스트 코드에 명시한 jsQR 1.4.0 경로를 `QR_DECODER`로 제공. 브라우저 fixture에는 실제 계정과 PAT를 사용하지 않는다.

## 5. localStorage 키와 용량

논리 키는 요청 명세와 동일하고 물리 키는 `aico_orch_demo__` 또는 `aico_orch_connected__`를 앞에 붙여 데이터 격리. 기존 `aico40_...`·Gemini/기타 서비스 키 참조·변경 금지. 아래는 예상 용도별 용량(UTF-16 보수 환산, 데이터량에 따라 달라짐).

| 논리 키 | 용도 | 예산 추정 |
|---|---|---:|
| aico_kanban_overrides | 상태 오버레이 | 10–50 KB |
| aico_custom_tasks | 사용자 업무 | 50–250 KB |
| aico_task_edits | 변경 | 20–100 KB |
| aico_task_deletes | 삭제 ID | 5–30 KB |
| aico_kanban_filters | 활성 필터·제외 사유 | 5–40 KB |
| aico_filter_presets | 프리셋 | 30–300 KB |
| aico_default_preset_id | 기본 프리셋 | <1 KB |
| aico_sound_enabled | 알림음 on/off | <1 KB |
| aico_sound_volume | 볼륨 | <1 KB |
| aico_share_history | 최대 200건 공유 기록 | 20–100 KB |
| aico_blacklist_presets | 최대 12종 | 10–100 KB |
| aico_blacklist_history | 최대 100건 | 10–50 KB |
| aico_stats_snapshots | 최대 52주 | 20–300 KB |
| aico_category_colors | 색상 5종 | <1 KB |
| aico_color_themes | 사용자 최대 6개 | <10 KB |
| aico_active_theme | 활성 테마 ID | <1 KB |
| aico_gist_config | 기기 전용 Gist 설정·토큰 (백업에서 제외) | <10 KB |
| aico_backup_notifications | 알림 설정 | <1 KB |

일반 사용은 모드당 대략 0.2~1.3MB 추정(강제 보장 아님). 같은 출처 전체 localStorage의 키/값 UTF-16 바이트를 계산하고 5MiB에서 64KiB 여유를 빼 신규 쓰기를 제한한다. 다른 서비스 키는 절대 삭제하지 않는다. JSON 파일의 최대 2MiB, 한도 초과 시 기존 데이터 보존 및 내보내기 안내. `aico_from_shared_url`은 sessionStorage 내 임시 공유 미리보기이다.

## 6. 실패 시 폴백과 안전 기준

- 계측/권한 실패: —/미집계, 연결 상태 설명, 재시도 가능. 데모를 실제 숫자로 표시하지 않음.
- 의존성 순환/없는 ID: 그래프 표시·경고, 작업 폼에서 신규 순환 차단.
- 저장소 초과/실패: 기존 값 유지·경고. 외부 출처 파일은 백업하지 않는다.
- 외부 CDN 차단: QR 라이브러리 로컬, 글꼴 시스템 대체, 서비스워커 화면 캐시. 실제 GitHub API 응답을 서비스워커에 저장하지 않는다.
- 공유 URL은 암호화가 아니다. URL 복사 전 제외 ID/검색어/사유가 노출될 수 있음을 안내. 토큰/자격 증명 제외, 악성 JSON·만료·잘못된 코드 방어. 비공개 팀 지시나 업무 실행을 공유 링크가 직접 호출하지 않는다.
- secret Gist는 엄밀한 비공개 저장소가 아니다(링크를 아는 사람은 볼 수 있음). 기본 백업 범위 테마·알림 설정만. 좁은 Gist 전용 권한·명시적 사용자 동의 이후 업로드, 자동 백업 옵트인, 브라우저 열린 상태에서 5분 지연. Gist 실제 계정 연결·생성·전송·브라우저 알림 권한 부여는 미실행. 복원은 확인·미리보기 및 이전 설정 보존/롤백 경로. 백업 키 허용 목록은 신규 모듈만 포함하고 기존 PAT·API 키·Gist 토큰을 제외.
- Web Audio/브라우저 알림 차단 또는 미지원: 토스트·상태 텍스트 사용. 모바일 실제 기기에서 청취·OS 알림은 아직 미검증.
- 실시간 협업·자동 에이전트 업무 생성·초대·PWA 확대는 차후 별도 검토. 기존 PWA 서비스워커 캐시만 확장했다.

## 7. 최초 실행 체크리스트 / 측정

- [x] assets/logo.png 256×256 RGBA (기존 앱 아이콘을 규격 변경)
- [x] 데모 10명·10 작업, 로컬 저장 키 생성/모드 격리
- [x] 새 통합·모듈 브라우저 검증 중 JS 오류 0건 (모의 환경)
- [x] QR 실제 디코딩: 로고 유/무, PNG/SVG
- [x] 서비스워커 오프라인 재개 및 상태 유지, 5MiB 가드
- [x] Lighthouse Performance **91~93/100**, 모바일 로컬 데모 측정 (Chromium 158, gzip 정적 서버; 공개 원본 GitHub Pages의 gzip 응답 확인, 외부 글꼴/API 차단한 통제 환경). 변경 전 개별 로드/no-compression 비교 측정 63점. 정적 순서 보존 번들·defer·압축 전달로 개선. 1차 FCP 1.4s / LCP 3.0s / TBT 100ms / CLS 0 / Speed Index 1.4s. 최종 소스 재측정 91점: FCP 2.6s / LCP 3.0s / TBT 60ms / CLS 0 / Speed Index 2.6s. 실제 배포 후 모바일 네트워크·외부 글꼴 환경 결과는 달라질 수 있다.
- [ ] 실제 계정의 계측 공급·Gist 백업 및 알림 확인(사용자 선택·권한 승인 이후)
- [ ] PR 병합 및 운영 Pages 배포 후 최종 실기기 검수(별도 승인 필요)

### 후속 가능 범위
실시간 WebSocket 협업, 안전한 에이전트 작업 큐, 초대 링크 권한, PWA 접근성/홈 화면 개선. 통계는 실제 계측 파일 공급부터 시작해야 한다.

### 보안·개발 참고
- GitHub Gist 공식 안내: https://docs.github.com/en/get-started/writing-on-github/editing-and-sharing-content-with-gists/creating-gists
- GitHub REST Gists: https://docs.github.com/en/rest/gists/gists
- QR Code Generator 1.4.4: https://www.npmjs.com/package/qrcode-generator (MIT, vendored)

### 검수 결과의 한계 및 회귀 확인

- 통합 실제 브라우저 48개 확인, 대시보드 단독 데스크톱/모바일 각 25개, 프리셋 단위 31개·브라우저 17개, 칸반/통계/백업 브라우저 검수 통과. 외부 계정 호출은 모의.
- 기존 v70~v80 자동 검증 스위트 통과(기존 소스 기반). 오래된 기존 테스트 3종은 이전 버전 고정 기대값(v69), 과거 날짜 기반 상태, VM fixture의 location 누락 등으로 완전 통과하지 못했다. jarvis-core와 review-patch는 변경 전 v81에서도 같은 실패를 재현했다. 이 PR에서 기존 테스트 기대값을 임의로 완화하지 않았다.
- 브라우저 사운드의 실제 청취 및 안드로이드 시스템 알림, 실제 Gist 연결, 실측 비용/품질 및 병합 후 Pages 검증은 미실행.
