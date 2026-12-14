# 랭킹킹 정적 목록 갱신

몰별 JSON을 갱신하고 같은 커밋에 초기 HTML을 반영할 때 저장소 루트에서 실행합니다.

```sh
python3 rankingking/tools/build_static.py
python3 rankingking/tools/build_static.py --check
python3 rankingking/tools/build_deal_signals.py   # 가격 신호·교차 비교만 다시 만들 때
```

갱신되는 파일:

- `malls/{몰}.html` — 19개 몰 전체 정적 랭킹 페이지. 몰별 `<title>`·`<meta description>`·`og:*`·`canonical`,
  상위 상품 목록(순위·상품명·가격·공식몰 링크), 메인 앱(`/#m={몰}`)·통합랭킹(`total.html`)·다른 몰 페이지로 가는 내부 링크,
  `WebPage`+`BreadcrumbList`+`ItemList` JSON-LD를 포함합니다.
- `total.html` — `<!-- JSONLD:start -->`·`<!-- JSONLD:end -->` 사이의 구조화 데이터(몰별 1위 19개 `ItemList`)만 다시 씁니다.
- `about.html` — 몰별 원자료와 순위 기준 안내.
- `index.html` — 홈 급상승 목록(`HOME-ITEMS`·`HOME-BASIS`)과 몰별 링크(`MALL-LINKS`).
- `sitemap.xml` — 위에서 만든 정적 페이지 전체(`lastmod` 포함).

`rankingking/data/*.json`을 갱신하는 수집기(`work/daiso-ranking/build_site_data.py`)를 돌린 뒤에는 이 스크립트도 함께
실행해야 정적 페이지의 순위·관측 시각·JSON-LD가 JSON과 같은 시점이 됩니다. `--check`는 커밋된 스냅샷이 최신인지 확인합니다.
기존 랭킹 앱은 기존 JSON을 읽고, 가격·순위 분석 글(`market-notes.html`)은 관측 날짜가 고정된 편집 글이라 이 명령이 덮어쓰지 않습니다.

## 가격 신호 · 교차 비교 (`build_deal_signals.py`, 2026-12-12 추가)

`build_static.py`가 매일 데이터 갱신 뒤 자동으로 함께 실행합니다(`--check` 모드에서는 실행하지 않음).
원자료인 `data/price-history/{몰}.json`(실제 수집한 일별 판매가)과 `data/{몰}.json`만 읽으므로, 수집기가 데이터를
덮어써도 다음 실행에서 그대로 다시 만들어집니다.

- `data/deal-signals.json` — 상품별 관측 일수·최저·최고·평균·현재가와 배지 코드.
  - `lowest` 역대(관측) 최저가, `cheap` 관측 평균가보다 2% 이상 저렴, `warn` 평균가보다 5% 이상 비쌈,
    `disc` 할인율 주의(표기 할인율 20% 이상인데 관측 평균가 이상), `gouge` 거품 할인 의심(표기 할인율 30% 이상이면서
    평균가보다 5% 이상 비싸거나, 정가가 관측 최고가의 1.25배를 넘음), `day1` 관측 1일차(판정 보류),
    `flat` 관측 기간 내 가격 변동 없음.
  - 관측 2일 미만은 값을 판정하지 않고 `day1`만 남깁니다. 목록 카드는 `lowest`·`cheap`·`warn`·`disc`·`gouge`만 달고,
    `day1`·`flat`은 상세 시트에서 관측 일수와 함께 보여 줍니다.
- `data/cross-mall.json` — 19개 몰 상품명을 정규화(괄호 옵션·프로모션 문구 제거, 용량·묶음 수량 분리)해 묶은
  '같은/비슷한 상품' 그룹. `index`(상품키 → 그룹)와 `groups`(그룹별 몰·상품·가격·링크)로 이루어집니다.
  - 용량이 다르거나 묶음 수량(1+1, 2개입)이 다르면 다른 상품으로 봅니다. 식품은 용량이 같아야 비교합니다.
  - 도서는 제목 토큰이 사실상 같고(한쪽이 다른 쪽을 포함) 상·하·중권 표시가 같을 때만 묶습니다.
  - 카테고리 계열(뷰티·식품·리빙·패션·가전·도서·자동차)이 다르면 비교하지 않습니다. 그룹의 `s`는 묶은 근거 점수로,
    0.8 이상이면 '같은 상품', 그 아래는 '비슷한 상품'으로 표시합니다.

## 핫딜 투표 (Supabase)

`data/` 파일이 아니라 Supabase `product_deal_votes` 테이블과 RPC 두 개를 씁니다(로그인 없이 1탭 참여).

- `cast_deal_vote(p_key, p_device, p_vote)` — `p_vote`는 `buy`/`wait`. 기기 식별자(`rk_vid`) 기준 1인 1표,
  다시 누르면 선택이 바뀝니다. 득표 수를 jsonb로 돌려줍니다.
- `get_deal_votes(p_keys text[])` — 상품키 배열의 득표 수를 `{키: {b, w}}`로 돌려줍니다.
- 테이블은 RLS가 켜져 있고 `anon`은 직접 읽고 쓸 수 없습니다(SECURITY DEFINER RPC만 실행 권한).

## 주간 가격·순위 변동 (`build_weekly.py`, 2026-12-14 추가)

`build_static.py`가 매번 함께 만듭니다. `weekly/{YYYY}-W{주}.html`(이번 주, ISO 주 기준 월~일)과 `weekly/index.html`(주별 목록)을
쓰고, 지난 주 페이지는 건드리지 않아 주마다 한 장씩 쌓입니다. 모두 `sitemap.xml`에 들어갑니다.

- 가격 내림/오름: `data/price-history`의 최근 7일 중 가장 이른 관측가 → 최신 관측가. 3% 미만·100원 미만·50% 초과 변동은 뺍니다.
- 새로 순위에 든 상품: 최신 관측일엔 있지만 7일 전보다 앞선 관측일(3일 이상)엔 없던 상품. 몰마다 3개, 현재 순위 순.
- 순위 급상승: `data/rising.json`의 전일 대비 상승폭 순 20개.

## GA4

`/visit.js`와 `/rankingking/visit.js`의 `GA_ID`에 측정 ID(`G-…`)를 넣으면 두 스크립트를 쓰는 모든 페이지에서 GA4가 켜집니다. 비어 있으면 불러오지 않습니다.

## 주소 이전 (2026-12-14)

사이트 주소를 `/daiso/` → `/rankingking/` 으로 옮겼습니다.

- 2026-12-14 2차 정리로 **원자료도 `rankingking/data/` 로 옮겼습니다.** 수집기(`work/daiso-ranking/build_site_data.py`)의 출력 경로와 앱이 데이터를 읽는 주소(`/rankingking/data/…`)가 모두 새 경로입니다. 예전 `/daiso/data/…` 는 더 이상 없습니다.
- `daiso/tools/*.py` 는 새 위치의 스크립트를 실행하는 연결 파일이라, 예전 명령도 그대로 돕니다.
- `daiso/` 의 HTML은 새 주소로 넘기는 안내 페이지(meta refresh + canonical, `#` 뒤 상태 유지)입니다. 이 파일들은 지우지 않습니다.
- `.github/workflows/rankingking-build.yml` 이 `rankingking/data/` 가 바뀔 때마다 `rankingking/` 페이지를 다시 만들어 커밋합니다.
- 예전 주소에서 알림을 구독한 기기를 위해 `daiso/sw.js` 를 남겨 두었습니다.
- 방문 집계 `site` 값은 예전과 같은 `daiso` 입니다(`rankingking/visit.js`). 주소가 바뀌어도 누적 방문자가 두 줄로 쪼개지지 않습니다.
