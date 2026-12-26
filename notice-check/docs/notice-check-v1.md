# 공고 체크리스트 전면 개선 (검수용)

기존 주소와 GitHub Pages 정적 호스팅 유지. API 키·백엔드 없음. 이 변경은 공고 데이터를 다른 사이트로 전송하지 않으며, 기존 공고 추출 및 출력 기능을 유지합니다. 운영 배포 전에 PR을 검수합니다.

## 1. 파일별 역할
| 파일 | 변경 | 역할 |
|---|---|---|
| index.html | 수정 | 기존 붙여넣기·결과 UI를 편집 화면으로 이동, 대시보드/상세/알림/백업/PWA/면책 연결 |
| notice.js | 수정 | 기존 키워드 추출, 원문 줄 번호, 체크·자격·복사·인쇄 보존, 저장 버튼·날짜 후보·자동 대조표 연결 |
| css/design-system.css | 신규 | 테마 변수, 카드·버튼·배지·입력·모달·토스트 및 320px 대응 |
| css/dashboard.css | 신규 | KPI·검색/필터·카드·진행률 |
| css/deadline.css | 신규 | 마감 임박 배너 |
| css/notif-settings.css | 신규 | 알림 권한 설정 |
| css/detail.css | 신규 | 상세 편집·출력 |
| css/pwa.css | 신규 | 설치 배너·백업 드롭존 |
| js/init.js | 신규 | 테마, 토스트, 모달, 초기화 |
| js/notice-store.js | 신규 | v1 스키마, 마이그레이션, CRUD, 5MB 방어 |
| js/notice-dashboard.js | 신규 | KPI, 검색·필터·정렬, 화면 전환 |
| js/notice-deadline.js | 신규 | D-day, 배너, 알림 중복 방지, ICS |
| js/notice-notif-settings.js | 신규 | 권한·사용자 설정 |
| js/notice-detail.js | 신규 | 상세 편집, ID/source 보존, 출력 |
| js/notice-backup.js | 신규 | 데이터 검증, 병합·덮어쓰기·롤백 |
| js/notice-backup-ui.js | 신규 | 백업 모달·초기화 2단계 확인 |
| js/notice-pwa.js | 신규 | SW 등록·온라인 상태·설치 제안 |
| manifest.json | 신규 | 설치 메타데이터 |
| service-worker.js | 신규 | 현재 앱 범위만 캐시, HTML network-first, 정적 파일 cache-first |
| assets/icon-192.png, assets/icon-512.png | 신규 2개 | 기존 SVG 브랜드 아이콘 PNG 변환 |
| tests/store.test.cjs, tests/integration.cjs | 신규 2개 | 스키마/날짜/복원/실제 UI·오프라인 검증 |
| docs/notice-check-v1.md | 신규 | 구현·운영·테스트 보고서 |

기존 notice.css, assets/WantedSansVariable.woff2, 기존 PDF 예시 및 OG 그림은 그대로 둡니다.

## 2. PHASE 및 테스트
1. 디자인: 다크·라이트·시스템 자동, 44px 버튼, 320px/1440px. Pretendard 및 JetBrains Mono CDN은 스타일시트만 요청하며 차단 시 기존 내장 Wanted Sans 및 시스템 고정폭 글꼴로 폴백.
2. 대시보드: 빈 상태, 공고 붙여넣기·추출·자격 대조·저장, KPI 4개, 검색/필터 5개/정렬 3개, 복제·삭제, 데이터 재로드.
3. D-day: 7/3일 표시, 정확한 마감 시각 경과 포함, 제출·완료·보관·예시 제외. 날짜 미확정 후보 표시, 알림/ICS는 확인된 날짜만. D-3/D-1/D-0, 알림 중복 키, 1시간 간격, 첫 2초 및 포커스/가시성 재확인. 개인정보 보호상 시스템 알림 본문에는 제목이나 원문을 노출하지 않음. **앱을 열어 둔 동안만 자동 확인 가능**. 운영 브라우저/OS의 실제 알림과 설치 버튼은 해당 기기 권한에 의존하며 테스트 모형과 실제 오프라인 페이지 복원으로 검증.
4. 상세: 제목·기관·URL·상태·우선순위·날짜·시각·체크/메모/분류·자격·원문, 필터, 직접 추가·삭제, 기존 ID/source/원문 줄 번호 보존. 명시적 저장 후 상세 유지, 미저장 이탈 확인, 타 탭의 최신 수정 보호, 복사/텍스트/인쇄·ICS. 체크는 확인 기록이지 자격 판단 아님.
5. PWA·백업: 설치 가능 환경에서만 3초 후 배너, 7일 닫기, SW 및 오프라인 재로드 검증, v1 백업 JSON 2가지 복원 방식, 알림 기록 및 중첩 백업 제외, 초기화 시 해당 앱 키만 2단계 확인 후 삭제.

### 실행
저장소 루트에서 `python -m http.server 8765`, 브라우저에서 `http://127.0.0.1:8765/notice-check/`.
```sh
cd notice-check
TZ=Asia/Seoul node tests/store.test.cjs
TZ=America/New_York node tests/store.test.cjs
# Playwright + Chromium 설치 환경
CHROMIUM_PATH=/path/to/chromium node tests/integration.cjs
```
테스트는 가상 공고와 격리된 브라우저 프로필, 외부 네트워크 차단을 사용합니다. 실제 사용자 기록, 실외부 API 및 실제 OS 알림/모바일 설치는 사용하지 않았습니다.

## 3. 로드 순서
기존 notice.css → design-system → dashboard → deadline → notif-settings → detail → pwa.
notice-store → dashboard → deadline → notif-settings → detail → backup → backup-ui → pwa → init → 기존 notice.js. DOMContentLoaded에서 데이터 변환(기존 추출기 준비 후), UI 초기화. 별도 날짜 .ics 폼 및 공유 링크, PDF 예시, 기존 안내/SEO/신뢰 링크 유지.

## 4. localStorage
| 키 | 설명 |
|---|---|
| notice_check_notices | v1 공고 목록 및 meta; 데이터 크기에 비례 |
| notice_check_notices_backup | 전환 전 원본 JSON 보존, 내보내기 제외 |
| notice_check_draft | 미저장 편집 초안, 기존 UI 재개 |
| notice_check_notified | 45일 이내 알림 중복 방지 |
| notice_check_notif_enabled | 알림 설정, 복원 시 자동 켜지 않음 |
| notice_check_theme | 수동 테마 dark/light, 미설정 시 시스템 |
| notice_check_install_dismissed | 설치 제안 닫은 시각, 백업 제외 |
| notice-checklist-browser-v1 및 4개 레거시 키 | 기존 원본 그대로 보존, 초기화 때만 제거 |

같은 GitHub Pages origin 전체 localStorage의 UTF-16 키/값 크기를 보수적으로 계산하여 5MiB 미만(64KiB 여유)에서 저장하며, 실패 시 이전 값으로 복구. 공고 수에 따라 크기가 달라지므로 임의로 공고를 지우지 않음. 원본이 커서 백업까지 저장하지 못하면 기존 데이터 유지 및 경고. 실제 레거시 입력 최대 45,000자, 다른 앱 데이터는 삭제하지 않음.

## 5. 마이그레이션
실제 운영 키는 `notice-checklist-browser-v1` (rows, elig, submittedAt, sample, title, source, notice 등)입니다. 요청의 추가 4개 키도 탐지합니다. 행의 tag → category, done → checked, excerpt → text, manual → source, memo → note; 자격 result ok/check/no → met/check/na, item과 basis/mine 보호. 똑같은 원본을 여러 키에서 발견해도 중복 등록하지 않습니다. 날짜가 원래 저장되어 있지 않으면 명확한 연도와 접수 마감 문장에서만 후보 추출, 확정으로 간주하지 않음. 단일 시작일·연도 미확인·서로 다른 후보·잘못된 날짜는 미확인. 기존 제출 완료 상태도 유지. 원본 백업과 canonical 저장을 함께 처리하고 손상 JSON이나 용량 실패는 원본을 건드리지 않음. 실제 브라우저의 사용자 기록에 접근하지 않았고 가상 레거시로 검증.

## 6. 디자인
- 다크 #0F172A / #1E293B / #334155, 라이트 #FFFFFF / #F8FAFC.
- 파랑 #3B82F6, 버튼 #2563EB, 성공 #22C55E, 경고 #F59E0B, 위험 #EF4444. 다크/라이트별 읽기 쉬운 상태 글자색, 상태 문구와 기호 병행.
- 타이포: display32/h1 24/h2 20/h3 16/body14/caption12px, 표 숫자 고정폭. 색만으로 구분하지 않음.
- 카드/버튼/배지/입력/모달/토스트/빈 상태. 키보드 모달 ESC, 포커스 표시, 접근 가능한 입력 레이블, 좁은 화면 줄바꿈.

## 7. 면책/개인정보
- “이 도구는 공고 내용을 정리하는 참고 도구예요. 최종 자격 판단은 공고 기관이 하고, 서류가 빠지면 접수 자체가 반려될 수 있어요.”
- “주민등록번호·전화번호 같은 개인정보는 넣지 마세요.”
- 기존 URL 정리 보존. 기존 외부 CORS 프록시를 통한 주소 메타 조회는 이번 로컬 전용 요구에 맞춰 **주소 호스트의 기기 내 확인**으로 대체. 공고 본문·URL·자격·메모를 외부 API로 보내지 않음. 기존 공통 원격 방문 집계 스크립트는 이 앱에서 제거하여 외부 API 없는 조건을 준수 (다른 사이트 집계에는 손대지 않음). CDN 글꼴 요청만 존재하며 네트워크 없이도 기능 정상. 같은 origin의 브라우저 저장소이므로 민감한 개인정보를 보관하지 말 것.
- 실제 공고가 아닌 샘플에는 표시를 붙이고 마감 알림 제외. 마감일 원문 확인 후 calendar 및 알림 사용.
- 약 35개 기능: 7개 디자인/접근성(테마, 자동 테마, 컬러, 폰트, 반응형, 모달, 토스트) + 12개 대시보드(마이그레이션, 생성, 목록, KPI, 검색, 필터, 정렬, D-day, 진행률, 복제, 삭제, 저장) + 5개 일정(임박 배너, 권한, D-day 알림, 중복 방지, ICS) + 6개 편집(메타, 체크, 자격, 메모/원문, ID 보존, 복사/출력) + 5개 PWA/백업(설치, 오프라인, 백업, 복원, 초기화).

## 8. 이번 검수 결과
- Node 스토리지·날짜·마이그레이션·용량·롤백 검사: Asia/Seoul 및 America/New_York 모두 통과.
- Chromium 통합 시나리오: **38개 assertion 통과**. 320px 및 1440px 가로 넘침 없음, 44px 대시보드 터치 버튼 확인, 실행 중 JS 오류 0건(주 통합 시나리오). 기존 실제 저장 키의 가상 데이터, 재로드, ID/source, ICS 2개 알람, 검색·복제·편집, 백업 덮어쓰기/중복 제거, 알림 3개 및 중복 방지(권한과 OS 전달은 모형), 실제 서비스워커 오프라인 재로드, 다른 사이트 키를 보존하는 초기화 검증.
- 제한: 실제 Android OS 알림, 설치 배너의 브라우저 제공 조건, 실제 사용자의 기존 기록 및 운영 배포는 미검증. 알림이 앱 종료 중에도 실행된다고 보장하지 않습니다.
