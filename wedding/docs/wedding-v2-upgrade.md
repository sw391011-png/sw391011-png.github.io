# 축의금 판정소 v2 — 6단계 확장·검수 안내

## 1. 변경 파일
신규 모듈 14개 + 기존 파일 2개 수정 + 검증 문서/테스트 2개(총 18개). 기존 styles.css, SEO/OG, 방문 집계, 판정기, 시세표, 장례·돌잔치 유지.

| 단계 | 파일 | 역할 |
|---|---|---|
| 공통 | js/wedding-data-dist.js | 원본 REGION·DIST 원 단위 재노출, 저장 용량 제한·PNG·문자열 이스케이프 등 |
| 1 | js/wedding-budget.js, css/budget.css | 비용/지역 프리셋, 예식 수지, 손익분기, 결과 PNG |
| 2 | js/wedding-ledger.js, css/ledger.css | 받은/낸 장부 CRUD·검색·정렬·답례 참고·올해 통계 |
| 3 | js/wedding-condition.js, css/condition.css | 선택형 조건 배율 시뮬레이션, 기존 판정 유지 |
| 4 | js/wedding-guests.js, css/guests.css | RSVP/동반/식사, 예상 축의금·좌석 및 정원, 수지 반영 |
| 5 | js/wedding-return.js, css/return.css | 답례 비용·수입 대비 평가, 장부·하객 연동, 복사/PNG |
| 6 | js/wedding-calendar.js, css/calendar.css | 일정 CRUD, D-day, 로컬 알림 켜기/끄기, ICS |
| 통합 | js/init-wedding.js | 모듈 초기화·탭·섹션 전환, 기존 장부 폴백 |
| 수정 | index.html | 탭·5개 섹션, 6 CSS 및 8 JS 로드, 면책/개인정보 경고 |
| 수정 | app.js | 원본 데이터 재노출, 선택형 조건 보정 및 원래 결과·공유 연동 |
| 검증 | docs/test-wedding-v2.cjs | 브라우저 자동 테스트 |
| 문서 | docs/wedding-v2-upgrade.md | 변경·검증·운영 가이드 |

## 2. 로드·실행 순서
CSS: 기존 styles.css → budget → ledger → condition → guests → return → calendar.
JS (defer): 기존 /visit.js → app.js → wedding-data-dist → wedding-budget → wedding-ledger → wedding-condition → wedding-guests → wedding-return → wedding-calendar → init-wedding → 기존 /bench-ux.js.
판정기의 기존 모드별 hidden 상태를 보존하고 탭은 상위 패널만 전환한다.

1. 예식 수지: 200명·8만 식대·10만 평균·기타 760만 원 → 아래 예시. 식대 이상 수입 없으면 구조적 적자 안내; PNG·비용 프리셋.
2. 장부: 레거시 받은 10만 원 기록 → v2 100,000원. 같은 이름 낸 15만 원 기록 → 답례 제안 15만 원. 검색, 편집, 삭제, 연간 통계 SVG.
3. 조건: 기존 10만 원에서 기혼·30대·서울 선택 → 16만 원. 초기화 → 10만 원. 과거 받은 금액 최소 기준 유지. 안전도·분포·PNG·공유 비교 연동.
4. 하객: 확정 1팀·동반 1명·예상 봉투 20만 → 2명, 총 20만. 예식 수지 반영 → 2명/평균 10만. 1인 정원 테이블에 배정 시 초과, 번호 변경/삭제 시 하객 연결 갱신.
5. 답례: 받은 100,000원 1건, 참석 2명, 혼합·단가 5천·답례금 50% → 110,000원(110%, 초과); 복사 및 PNG, 인원 자동/직접 및 동반 선택.
6. 캘린더: 2026-12-30 14:00 KST → DTSTART 20261230T050000Z, DTEND 060000Z, VALARM D-7/3/1/당일 선택. 미입력 시 종일 일정. 알림 켜기/끄기·중복 방지 및 일정 CRUD.

## 3. localStorage 키와 용량
신규 모듈 논리 데이터 키 9개:
- wedding_budget (v1)
- wedding_ledger_given (v2)
- wedding_ledger_received (v2)
- wedding_user_condition (v1)
- wedding_guests (v1)
- wedding_guest_tables (v1)
- wedding_return_config (v1)
- wedding_calendar_events (v1)
- wedding_calendar_notified (30일 기록; 예약어 __enabled로 앱별 알림 설정)

실제 기존 app.js는 명세의 wedding_theme, wedding_fontsize와 달리 wedding-theme 및 wedding-gift-ledger-v1을 사용한다. 두 기존 키 보존. 없는 폰트 키를 만들어 기존 기능이라고 하지 않는다. 같은 키 v1 데이터가 실제 존재할 때 wedding_ledger_received_backup / wedding_ledger_given_backup 조건부 추가(백업 덮어쓰기 없음). 모든 같은 오리진 키를 UTF-16으로 보수 추산해 4.5 MiB 초과 저장 거절(브라우저 quota 예외 처리). 실제 저장 용량은 기록 길이·수에 따라 다름.

### 마이그레이션
실제 wedding-gift-ledger-v1 배열의 {id,name,event,amt,date}: amt(만원) × 10,000 → 원 단위, name/date→personName/eventDate, 이벤트 한글→정규 코드, 확인되지 않는 관계 other. 명세의 기존 wedding_ledger_received v1 배열 또는 items 형태도 지원. ID/교차 원본 서명으로 중복 없이 변환; 기존 원본 유지. v2 재시작 중복 없음. 변환 실패/용량 부족 시 원본 유지 및 쓰기 차단/안내, 기존 장부 폴백. 동명이인은 동일 사람인지 확인해야 한다.

## 4. 계산 예시

| 구분 | 입력 | 결과 |
|---|---|---|
| 예식 수지 | 200명×80,000원 + 7,600,000원 비용, 200명×100,000원 예상 축의금 | 총지출 23,600,000원, 수입 20,000,000원, 순부담 3,600,000원, 1인 18,000원, 분기 380명 |
| 답례 예산 | 받은 10,000,000원 100건, 100명, 혼합, 단가 5,000원, 비율 0.5 | 물품 500,000 + 답례금 5,000,000 = 5,500,000원(55%, 적정), 남음 4,500,000원 |
| 조건 보정 | 100,000 × 1.3 × 1.1 × 1.1 | 157,300원 → 만 원 단위 160,000원, 조건 미선택 100,000원 유지 |

조건 계수는 **참고 시뮬레이션이며 가연·NH 통계로부터 도출된 결론이 아니다**. 가연 2026 조사 보도는 25~39세 친구 결혼식 직접 참석 시 적정 인식 조사. NH 기존 분포 유지. 답례 비율은 사회적 의무가 아니라 예산 비율. 하객 예상 금액은 한 팀당 봉투; 동반 인원에 곱하지 않고 예상 합계/확정 인원으로 수지 연동. 답례는 명세대로 받은 장부 전체(모든 행사)를 사용하고 UI 명시.

## 5. 로컬 검증 결과 및 재현
2026-12-27, 기존 main 원본 대비 분리된 로컬 소스에서 320×780 / 1440×900 Chromium 133 headless 브라우저 **83개 체크 통과**, JavaScript uncaught exception 0. 외부 광고/통계/CDN 요청을 차단해 실제 서비스 트래픽을 만들지 않았다. 합성 레거시 받은 기록 마이그레이션, 조건 변경/초기화, 안전도·NH 표시, 기존 PNG·단톡방 링크 복사 (내 조건 미포함), 장례·돌잔치, 신규 탭, 장부 CRUD·검색·통계, 좌석 초과/번호 변경/삭제, 하객→예식 수지, 답례 계산/복사/PNG, 캘린더 CRUD/ICS KST/알림 설정 모의, 새로고침 유지 및 저장 제한/면책 검증.
- 320px 신규 섹션 가로 넘침 없음, 공통 탭 터치 영역 44px 이상.
- 8 신규 JS 및 app.js node --check 통과; 각 모듈별 계산 단위 테스트 통과.
- 실제 Android/iOS OS 알림 표시, 외부 캘린더 앱 가져오기 및 카카오 공유 앱은 실기기 확인되지 않음. 브라우저 권한·앱별 켜짐·페이지 실행 중에만 알림 확인; 앱 종료/백그라운드 자동 알림 보장하지 않음.
- 실제 개인 장부는 열지 않았음; 배포 후 사용자 기기에서 마이그레이션.
- 재현: 개발용 Node 20+ Playwright 및 Chromium 설치 후 node wedding/docs/test-wedding-v2.cjs. Chromium 경로 환경변수 PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH 또는 패키지 기반 WEDDING_CHROMIUM_PACKAGE. 테스트 실행 중 임의 로컬 포트 사용. 운영 런타임은 별도 의존성 없음.

## 6. 면책·개인정보 체크
- [x] 기존 판정 참고 문구 유지 및 정확한 문안: “이 도구는 참고용이며 실제 축의금·경조사비는 관계와 상황에 따라 달라질 수 있습니다.”
- [x] 장부/하객/캘린더 최소 정보, 별명 권장, 공용 기기·암호화 없는 로컬 저장 경고.
- [x] 연락처는 선택, 민감정보 입력 권하지 않음. 신규 코드에서 기록 외부 전송 없음. 기존 사이트의 방문 집계 및 광고 스크립트 변경 없음.
- [x] 신규 PNG는 집계 값만; 공유 URL은 기존 판정 시나리오 및 금액(기혼·나이·지역 미포함); ICS는 제목/장소/메모 포함 가능성 사전 안내.
- [x] DOM 사용자 입력 이스케이프, 용량 제한, 저장 실패 원본 보호.
- [x] GitHub Pages 정적 유지. 검수용 PR이며 운영 배포는 별도 승인 후.
