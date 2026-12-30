# 소셜 운영 플레이북

목표는 두 가지입니다. 매일 조금씩 사이트로 사람을 보내고, "랭킹킹"이라는 이름으로 찾아오는 사람(브랜드 검색)을 늘리는 것.

## 매일 자동으로 만들어지는 것
`rankingking-social-daily` 워크플로(매일 09:00 KST)가 만들고 Actions 아티팩트로 올립니다. Actions > 해당 실행 > Artifacts에서 받습니다(14일 보관).

| 파일 | 쓰는 곳 |
|---|---|
| `social/cards/{날짜}/01_cover.png`~`07_outro.png` | 인스타 카드뉴스(이번 주 급상승 TOP 5: 표지 1 + 상품 5 + 마무리 1) |
| `rank_{몰}_square.png` | 인스타·스레드 피드 "오늘 {몰} 1위는 이거" |
| `rank_{몰}_story.png` | 인스타 스토리·쇼츠 표지(1080×1920) |
| `caption.txt` | 카드뉴스 게시 문구(UTM 링크 포함) |
| `social/shorts/{날짜}/{몰}_15s.mp4` | 유튜브 쇼츠·틱톡 15초 |
| `{몰}_script_30s.txt` | 30초 쇼츠 대본과 설명란 |
| `social/posts/{날짜}/x.txt`, `threads.txt` | X·스레드 한 줄 |
| `logs/social_post.jsonl` | 게시(또는 dry-run) 기록 |

이미지에는 쇼핑몰 상품 사진을 쓰지 않습니다(글자 카드). 상품 사진을 쓰려면 그 몰의 이용 허락이 있어야 합니다.

## 채널별 리듬
- **인스타그램·스레드**: 하루 1장(1위 카드 또는 카드뉴스). 프로필 링크는 `https://sw391011-png.github.io/rankingking/?utm_source=instagram&utm_medium=social&utm_campaign=profile`.
- **유튜브 쇼츠**: 주 3회(월·수·금). 설명란 첫 줄에 해당 몰 랭킹 페이지 링크.
- **X**: 하루 1번, 통합 1위 한 줄 + 링크.
- **커뮤니티(에펨코리아·더쿠·인스티즈 등)**: 주 1회 이하, 정보 자체가 쓸모 있을 때만. 아래 규칙.

## 30초 쇼츠 템플릿(주간 "올리브영 급상승 TOP 3")
| 시간 | 화면 | 말/자막 |
|---|---|---|
| 0–3초 | "이번 주 올리브영 급상승 TOP 3" 큰 글씨 | "이번 주 올리브영에서 확 오른 거 3개" |
| 3–10초 | 3위 카드(이름·가격·몇 위→몇 위) | 상품 이름, 가격, 순위 변화 |
| 10–17초 | 2위 카드 | 〃 |
| 17–25초 | 1위 카드 + 오른 이유 한 줄(있을 때만) | 〃 |
| 25–30초 | "전체 순위는 설명란 링크" | "전체 순위랑 가격 기록은 설명란 링크에서" |
설명란: `{몰} 인기 순위와 가격 기록: https://sw391011-png.github.io/rankingking/malls/{몰}.html?utm_source=youtube&utm_medium=social&utm_campaign=shorts` + "순위·가격은 공식 랭킹에서 매일 아침 관측한 값(쿠폰·배송비 제외)". 15초 버전은 `social_shorts.py`가 자동으로 만듭니다.

## 커뮤니티 규칙(스팸 금지)
- 올리기 전에 그 게시판 공지를 읽습니다. 홍보·링크 금지인 곳이 많습니다. 금지면 링크 없이 정보만 올리거나 올리지 않습니다.
- 같은 글을 여러 곳에 동시에 올리지 않습니다.
- 글 자체로 쓸모 있어야 합니다(예: "이번 주 다이소 가격 내린 것 5개" 표). 사이트 이름은 출처로만.
- 댓글 질문에는 답합니다. 계정 하나로 꾸준히, 운영자임을 숨기지 않습니다.
- 해외(r/korea 등)는 `reddit_post.py` 초안을 쓰되, 서브레딧 규칙상 자기 사이트 링크가 막힌 곳이 대부분이라 링크 없이 요약만 올리는 쪽이 안전합니다.

## 실제 게시 켜는 법(기본은 꺼짐)
1. 각 서비스 개발자 계정·앱을 직접 만들고 토큰을 받습니다(제가 만들지 않습니다).
2. 저장소 Settings > Secrets and variables > Actions > **Secrets**에 넣기:
   `X_API_KEY`, `X_API_SECRET`, `X_ACCESS_TOKEN`, `X_ACCESS_SECRET`, `IG_USER_ID`, `IG_ACCESS_TOKEN`, `THREADS_USER_ID`, `THREADS_ACCESS_TOKEN`.
3. **Variables**에 `IG_IMAGE_BASE_URL`(카드 이미지를 공개로 올려 둔 주소. 인스타 API는 공개 주소의 이미지만 받음)과 `SOCIAL_POST_ENABLED=true`.
4. Actions > rankingking-social-daily > Run workflow로 한 번 돌려 `logs/social_post.jsonl`에서 `"ok": true`를 확인.
끄려면 `SOCIAL_POST_ENABLED`를 지우거나 `false`로.

## 브랜드 검색 키우기
- 모든 이미지·영상 하단에 같은 주소 표기, 말로는 "랭킹킹"이라고 부르기.
- Search Console에서 쿼리 "랭킹킹"의 노출·클릭을 매주 기록(traffic_report 5번 칸).
