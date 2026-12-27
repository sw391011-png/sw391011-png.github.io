# 랭킹킹 유입 운영 플레이북(3개월)

## 우선순위
| 주차 | 할 일 | 준비물 |
|---|---|---|
| 1주차 | SEO 정비 머지, 사이트맵 재제출, Search Console·GA4 설정 확인 | PR #145, search_console_setup.md |
| 2주차 | 네이버 블로그 주간 글 시작, 카페는 규칙 확인 후 정보 글 | naver_distribution_guide.md |
| 3주차 | 인스타 카드뉴스·쇼츠 정기 게시(손으로 또는 키 연결 후 자동) | social_playbook.md |
| 4주차~ | 뉴스레터(Buttondown) 구독 폼 공개, 웹 푸시 홍보 | newsletter_form.html |

웹 푸시는 이미 있습니다(찜·목표가 알림, 매일 아침 8시쯤 발송, `features.js` + Supabase). OneSignal을 따로 붙이지 않습니다.

## 채널별 KPI(3개월 목표)
| 채널 | 목표 | 측정 | 주기 |
|---|---|---|---|
| 검색 유입 | 월 5,000 세션 | GA4 획득 > Organic Search(+ Search Console 클릭) | 주간 |
| 소셜 유입 | 주 1,000 세션 | GA4 Organic Social + `utm_source=instagram·threads·x·youtube` | 주간 |
| 뉴스레터 구독자 | 500명 | Buttondown 구독자 수 | 주간 |
| 재방문율 | 30% 이상 | GA4 사용자 > 재사용자 비율(또는 탐색에서 신규/재방문) | 월간 |
| 쇼핑몰로 보내기 | 세션당 0.3회 이상 | `outbound_click` ÷ 세션 | 주간 |

목표는 현재 기준값이 아직 없어 잡은 출발점입니다. 첫 2주 실측을 보고 다시 정하세요.

## 자동화 일정(cron)
| 워크플로 | cron(UTC) | KST | 하는 일 |
|---|---|---|---|
| (외부 수집기) | — | 매일 08시쯤 | `rankingking/data/` 푸시 |
| rankingking-self-collect | `40 23 * * *` | 매일 08:40 | 쿠팡(파트너스 API, Secrets `COUPANG_ACCESS_KEY`·`COUPANG_SECRET_KEY` 없으면 건너뜀)·텐바이텐·ABC마트 베스트 수집 + 페이지 빌드 |
| rankingking-build | 데이터 푸시 때 | 08시쯤 | 페이지·사이트맵·RSS·급상승 이유·스냅샷·결산 다시 만들기 |
| indexnow | 기존 설정 | 기존 설정 | 네이버·Bing에 새 주소 알림 |
| rankingking-social-daily | `0 0 * * *` | 매일 09:00 | 카드뉴스·쇼츠·게시 문구(기본 dry-run) |
| rankingking-weekly-growth | `0 0 * * 1` | 월 09:00 | 네이버 원고·영문 초안·뉴스레터 HTML·유입 리포트 |
| rankingking-checks | `0 1 * * 1` | 월 10:00 | 링크·Lighthouse·HTML 점검 |

요청서의 "06:30 KST 재빌드 + gh-pages 배포" 워크플로는 만들지 않았습니다. 이 저장소는 main 브랜치 루트를 그대로 배포하고, 데이터가 들어오는 순간 `rankingking-build`가 돌기 때문에 시간 예약 빌드를 더하면 데이터가 오기 전에 "오늘" 페이지를 어제 자료로 만들거나 두 번 배포하게 됩니다.

## GitHub Secrets·Variables
| 이름 | 종류 | 쓰는 곳 | 없으면 |
|---|---|---|---|
| `X_API_KEY`, `X_API_SECRET`, `X_ACCESS_TOKEN`, `X_ACCESS_SECRET` | Secret | social_post.py(X) | X 건너뜀 |
| `IG_USER_ID`, `IG_ACCESS_TOKEN` | Secret | social_post.py(인스타 캐러셀) | 인스타 건너뜀 |
| `IG_IMAGE_BASE_URL` | Variable | 인스타 API가 읽을 공개 이미지 주소 | 인스타 건너뜀 |
| `THREADS_USER_ID`, `THREADS_ACCESS_TOKEN` | Secret | social_post.py(스레드) | 스레드 건너뜀 |
| `SOCIAL_POST_ENABLED` | Variable | `true`일 때만 실제 게시 | dry-run |
| `NEWSLETTER_API_KEY` | Secret | newsletter.py(Buttondown) | 파일만 만듦 |
| `NEWSLETTER_SEND` | Variable | `draft`(임시 저장) / `send`(발송) | 파일만 만듦 |
| `GA4_PROPERTY_ID` | Variable | traffic_report.py | GA4 칸 비움 |
| `GA4_CREDENTIALS_JSON` | Secret | traffic_report.py(서비스 계정, GA4 속성에 뷰어 권한) | GA4 칸 비움 |
네이버 블로그는 공식 글쓰기 API가 없어 `NAVER_CLIENT_ID` 등은 쓰지 않습니다.

## 실패 대응
| 증상 | 확인 | 조치 |
|---|---|---|
| 새 페이지가 색인이 안 됨(2주 이상) | Search Console URL 검사 | 내부 링크(홈·목록)에서 걸려 있는지, 내용이 얇지 않은지. 대표 1개만 색인 요청. 같은 틀 페이지를 더 만들지 않기 |
| "크롤링됨-색인 안 됨" 급증 | 색인 생성 보고서 | 얇은 페이지 noindex 또는 내용 보강 |
| 빌드 실패 | Actions > rankingking-build 로그 | 원자료 형식 변경이면 수집기 확인. 실패해도 어제 페이지는 그대로 남음 |
| 소셜 API 401/403 | `logs/social_post.jsonl` | 토큰 만료(인스타·스레드 장기 토큰 60일). 새 토큰을 Secrets에 |
| 소셜 API 429(한도) | 같은 로그 | 자동 재시도 2회 후 포기. 다음 날 다시. 게시 빈도 줄이기 |
| 쇼츠 생성 실패 | 워크플로 로그 | ffmpeg·폰트 설치 단계 확인 |
| 뉴스레터 발송 실패 | `logs/newsletter.jsonl` | Buttondown 키·발신 주소 인증 확인. `draft`로 바꿔 화면에서 보내기 |
| 카페 글 삭제·경고 | 카페 쪽지 | 그 카페에는 더 올리지 않기. 규칙 다시 읽기 |

## 첫 주 개선 우선순위
1. PR #145 머지 후 다음 날 아침, 몰 페이지 설명문·날짜별 통합 TOP 100·급상승 이유가 보이는지 확인하고 Search Console에 사이트맵 재제출.
2. GA4 맞춤 측정기준 등록과 `outbound_click` 주요 이벤트 지정(이게 있어야 어느 채널이 쇼핑몰까지 보내는지 보임).
3. 홈 Lighthouse 64 → 80: 첫 화면 동기 스크립트(app.js·Supabase SDK) 지연 로딩을 실제 브라우저로 시험.
