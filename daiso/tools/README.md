# 랭킹킹 정적 목록 갱신

몰별 JSON을 갱신하고 같은 커밋에 초기 HTML을 반영할 때 저장소 루트에서 실행합니다.

```sh
python3 daiso/tools/build_static.py
python3 daiso/tools/build_static.py --check
```

갱신되는 파일:

- `malls/{몰}.html` — 19개 몰 전체 정적 랭킹 페이지. 몰별 `<title>`·`<meta description>`·`og:*`·`canonical`,
  상위 상품 목록(순위·상품명·가격·공식몰 링크), 메인 앱(`/#m={몰}`)·통합랭킹(`total.html`)·다른 몰 페이지로 가는 내부 링크,
  `WebPage`+`BreadcrumbList`+`ItemList` JSON-LD를 포함합니다.
- `total.html` — `<!-- JSONLD:start -->`·`<!-- JSONLD:end -->` 사이의 구조화 데이터(몰별 1위 19개 `ItemList`)만 다시 씁니다.
- `about.html` — 몰별 원자료와 순위 기준 안내.
- `index.html` — 홈 급상승 목록(`HOME-ITEMS`·`HOME-BASIS`)과 몰별 링크(`MALL-LINKS`).
- `sitemap.xml` — 위에서 만든 정적 페이지 전체(`lastmod` 포함).

`daiso/data/*.json`을 갱신하는 수집기(`work/daiso-ranking/build_site_data.py`)를 돌린 뒤에는 이 스크립트도 함께
실행해야 정적 페이지의 순위·관측 시각·JSON-LD가 JSON과 같은 시점이 됩니다. `--check`는 커밋된 스냅샷이 최신인지 확인합니다.
기존 랭킹 앱은 기존 JSON을 읽고, 가격·순위 분석 글(`market-notes.html`)은 관측 날짜가 고정된 편집 글이라 이 명령이 덮어쓰지 않습니다.
