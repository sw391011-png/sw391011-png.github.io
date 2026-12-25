# 방문자 유입·재방문 보완 (검수용)
기준: 2026-12-25 KST, 실제 데이터 최신 집계 08:43:47 KST. 기존 공개 주소·정적 GitHub Pages 유지. 배포 또는 알림 발송을 실행하지 않았다.

## 구현 범위
- A. 기존 푸시 알림 센터에 연결. 브라우저 권한, 기기 PushSubscription, Supabase push_upsert 성공, 서버 저장 재시도, 기기 해지, 서버 삭제 확인 여부를 분리했다. 권한 허용만으로 구독 성공을 표시하지 않는다. 수신 시간(06:30 또는 08:00)과 매일 1위 알림을 약속하지 않는다. 기존 발송기는 저장소 외부의 work/daiso-ranking/send_web_push.py로 주석에만 참조되어 있어 이번 검수에서는 실제 수신 및 발송 시간/대상을 확인할 수 없다.
- B. 방문자가 직접 1080×1350 PNG를 생성·저장·공유한다. 다이소 일간, 올리브영 판매, 무신사 실시간 등 실제 각 몰 랭킹 1위만 표시하고 수집일·판매가·정확한 사이트 URL을 포함한다. Canvas, 추가 CDN 없음. 기기 공유가 지원되지 않으면 다운로드와 링크 복사, 복사 실패 시 직접 복사할 수 있는 링크를 표시한다. 공유 URL은 개인 입력·기존 UTM·해시를 제거하고 고정 캠페인만 포함한다. 실제 게시하지 않는다.
- C. "오늘 뭐 사지?"는 급상승(동일 랭킹 전일 순위 비교), 1만원 이하(대표 랭킹 1위 중 가격 조건, 가성비/품질 주장 아님), 가격 하락(전일·최신 집계의 연속 실제 관측 매칭) 세 탭. 가격 하락 3~50%, 100원 이상 조건, 품절·원화환산·마켓플레이스 등 제외, 일부 몰 또는 자료 불일치/실패 명시. 날짜를 포함하며 미수집/0건은 조작하지 않음.
- D. 실제 mall + tab + product ID 기반 기존 상세 해시로 이동. 외부에서 공유 링크를 열거나 동일 페이지에서 다른 몰로 이동할 때 기존 JS가 정확한 몰 데이터 로딩을 기다린 다음 상세 모달을 열도록 수정. 과거 히스토리 이동 시 중복 항목을 생성하지 않고 잘못된 URL 인코딩은 무시한다.
- 홈 도구 영역은 기존 생성기 HOME-* 주석 범위 밖에 배치. 두 접이식 모듈은 개별 클릭 전에는 원자료를 요청하지 않고 기존 랭킹·쿠폰·이벤트·찜·트렌드 화면은 유지한다.

## 변경 파일
- index.html: 도구 영역 및 CSS/JS 로드, 기존 자산 버전 갱신
- app.js: 알림 상태·재시도 UI, 상세 해시/비동기 로딩
- features.js: 구독·RPC·해지 상태 검증
- growth-home.js / growth-home.css: 지연 마운트와 기존 알림 센터 연결
- growth-data.js: 데이터 정규화·실제 순위/가격 이력 검증
- growth-picks.js / growth-picks.css: 추천 탭
- growth-card.js / growth-card.css: Canvas 이미지와 공유
- tests/growth-data.test.cjs, growth-push.test.cjs, growth-card.test.cjs, growth-integration.test.cjs: 회귀/경계/브라우저 검수
- docs/growth-visitor-tools.md: 이 보고서

## 테스트
- Node 데이터 테스트 9/9, 실제 12/25 데이터 카드 3개·급상승 5개·1만원 이하 5개·하락 5개 및 각 상품/몰/탭의 일치 검증.
- 푸시 모의 테스트 12/12: 조회 오류, 권한 거부, 저장 실패·재시도, 구독 키 오류, 중복 처리, 해지 실패·서버 삭제 미확인 등을 검증. 실제 고객 구독/RPC/푸시 발송 없음.
- Chromium 카드 독립 테스트: 1080×1350 PNG 생성·다운로드·공유 지원/취소/폴백·복사 실패·입력 검증, 320/1440 화면.
- Chromium 실제 저장소 데이터 통합 테스트 320/1440px: 3 추천 탭; 카드 3건 실제 이름/가격; PNG 다운로드; 다른 몰 상세 클릭·뒤로/앞으로·직접 링크; 알림 센터; 쿠폰/랭킹 화면 복귀; 페이지 오류 0, 가로 넘침 0. 외부 네트워크를 차단하고 로컬 체크아웃으로만 라우팅해 집계·외부 발송 없음.
- build_static.home() 메모리 재생성으로 7개 마커가 한 번씩 보존되는지 확인. 실제 생성기 전체 실행/일일 수집 없음.
- 검수용 실제 데이터: 다이소 일간 마미케어 바다포도 스킨팩 5,000원, 올리브영 판매 고려은단 비타민C1000 600정 42,900원, 무신사 실시간 토글 후드 롱 코트 네이비 84,920원. 이 가격은 12/25 자료 기준으로 현재 실시간 가격 아님.

검수 명령(저장소 루트):
```sh
node rankingking/tests/growth-data.test.cjs
node rankingking/tests/growth-push.test.cjs
CHROMIUM_PATH=/path/to/chromium PLAYWRIGHT_PATH=/path/to/playwright node rankingking/tests/growth-card.test.cjs
CHROMIUM_PATH=/path/to/chromium PLAYWRIGHT_PATH=/path/to/playwright node rankingking/tests/growth-integration.test.cjs
```

## 배포 후에만 확인할 것
사장님 별도 승인 후 실제 Pages 신규 자산과 홈 화면을 조회한다. 실제 Android 환경의 공유 시트와 사용자가 명시적으로 허용한 테스트 구독/푸시 발송 기록을 별도로 검증해야 한다. 기존 가격하락 랜딩 유입 실험과 섞지 않고 `ranking_card` 캠페인의 실제 방문 및 공유 이벤트를 구분하여 측정한다. 신규 기능만으로 방문자 증가나 수신을 보장하지 않는다.
