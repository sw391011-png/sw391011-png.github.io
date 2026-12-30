# 랭킹킹 배포 도구(growth)

결과물은 저장소 루트 `growth-out/`(커밋 안 함)에 쓰고, 워크플로에서는 Actions 아티팩트로 올립니다.
게시·발송은 기본으로 꺼져 있습니다. 켜는 법과 운영 규칙은 `docs/rankingking/`에 있습니다.

| 스크립트 | 하는 일 | 외부 호출 |
|---|---|---|
| `social_cards.py` | 카드뉴스 7장(1080×1080) + 몰별 1위 카드(피드·스토리) + 게시 문구 | 없음 |
| `social_shorts.py` | 15초 세로 영상(1080×1920, ffmpeg) + 30초 대본 | 없음 |
| `social_post.py` | X·인스타·스레드 게시. 기본 dry-run | `SOCIAL_POST_ENABLED=1`과 키가 있을 때만 |
| `naver_content.py` | 네이버 블로그 주간 원고(1,500~2,000자) | 없음 |
| `naver_publish.py` | 수동 업로드 패키지(공식 글쓰기 API 없음) | 없음 |
| `reddit_post.py` | 영문 커뮤니티 초안(자동 게시 없음) | 없음 |
| `newsletter.py` | 주간 뉴스레터 HTML. Buttondown 임시 저장·발송은 선택 | `NEWSLETTER_SEND`와 키가 있을 때만 |
| `traffic_report.py` | 주간 유입 리포트(GA4는 선택) | GA4 인증이 있을 때만 |
| `ab_test.js` | 페이지 안 문구 A/B(localStorage 할당, GA4 이벤트) | 없음 |

로컬 실행 예: `python3 rankingking/tools/growth/social_cards.py` (한글 폰트 `fonts-noto-cjk`, Pillow 필요), 쇼츠는 ffmpeg 필요.
시험: `node rankingking/tools/growth/test_ab.cjs`
