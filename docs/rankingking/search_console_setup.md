# Search Console·네이버 서치어드바이저 설정

## 지금 상태(2026-12-24 확인)
- Google: 루트에 `google852ebdbf8d09fdc1.html`이 있어 **URL 접두어 속성 `https://sw391011-png.github.io/`** 소유 확인이 된 상태입니다. 랭킹킹(`/rankingking/`)도 이 속성 안에 들어갑니다.
- 네이버: 루트에 `naver0ebec547e1f3ce59c983e764e2a9ea6b.html`이 있어 소유 확인이 된 상태입니다.
- Daum: `robots.txt`에 웹마스터도구 키가 있습니다.
- `robots.txt`가 `https://sw391011-png.github.io/rankingking/sitemap.xml`을 알립니다.

## 새로 확인해야 할 때(속성을 잃었거나 다른 계정으로 옮길 때)

### Google
1. search.google.com/search-console 에서 속성 추가 > **URL 접두어** > `https://sw391011-png.github.io/` 입력. (github.io는 남의 도메인이라 "도메인" 속성은 DNS 확인이 안 됩니다.)
2. 방법 A(권장): "HTML 파일" 받아서 저장소 루트에 그대로 올리고 커밋 → 확인. 파일은 지우지 마세요.
3. 방법 B: "HTML 태그"의 `<meta name="google-site-verification" content="…">`를 받아 `index.html`(루트)의 `<head>`에 넣기. 이 방법을 원하면 content 값을 알려 주시면 넣어 드립니다.
4. 사이트맵 > `rankingking/sitemap.xml` 제출(속성이 루트라 상대 경로로 입력). 루트 `sitemap.xml`과 다른 도구 사이트맵도 같이 제출해 두면 좋습니다.
5. URL 검사로 `https://sw391011-png.github.io/rankingking/malls/daiso.html`을 넣고 "색인 생성 요청". 새 페이지 종류(예: `report/`)가 생기면 대표 1개만 요청하면 됩니다.

### 네이버 서치어드바이저
1. searchadvisor.naver.com > 웹마스터 도구 > 사이트 등록 > `https://sw391011-png.github.io`.
2. HTML 파일 확인(루트 업로드) 또는 메타 태그.
3. 요청 > 사이트맵 제출: `https://sw391011-png.github.io/rankingking/sitemap.xml`. RSS 제출: `https://sw391011-png.github.io/rankingking/rss.xml`.
4. 검증 > robots.txt에서 수집 허용 확인.
5. IndexNow는 `indexnow.yml`이 매일 보내므로 따로 할 일 없음.

## 첫 주에 볼 것
- 색인 생성 > 페이지: 몰 랭킹 21개, 날짜별 기록, 결산 리포트가 "색인됨"으로 넘어오는지
- 실적: `다이소 인기 상품`, `올리브영 랭킹`, `무신사 랭킹` 같은 쿼리의 노출 시작 여부
- 사이트맵: "성공", 발견된 URL 수가 사이트맵 URL 수와 비슷한지
