# 랭킹킹 정적 목록 갱신

몰별 JSON을 갱신하고 같은 커밋에 초기 HTML을 반영할 때 저장소 루트에서 실행합니다.

```sh
python3 rankingking/tools/build_static.py
python3 rankingking/tools/build_static.py --check
python3 rankingking/tools/build_deal_signals.py   # 가격 신호·교차 비교만 다시 만들 때
```

갱신되는 파일:

- `malls/{몰}.html` — 21개 몰 전체 정적 랭킹 페이지. 몰별 `<title>`·`<meta description>`·`og:*`·`canonical`,
  상위 상품 목록(순위·상품명·가격·공식몰 링크), 메인 앱(`/#m={몰}`)·통합랭킹(`total.html`)·다른 몰 페이지로 가는 내부 링크,
  `WebPage`+`BreadcrumbList`+`ItemList` JSON-LD를 포함합니다.
- `total.html` — `<!-- JSONLD:start -->`·`<!-- JSONLD:end -->` 사이의 구조화 데이터(몰별 1위 21개 `ItemList`)만 다시 씁니다.
- `about.html` — 몰별 원자료와 순위 기준 안내.
- `index.html` — 홈 급상승 목록(`HOME-ITEMS`·`HOME-BASIS`)과 몰별 링크(`MALL-LINKS`).
- `sitemap.xml` — 허브 페이지(홈·몰·TOP 10·선물·시즌·주간·아카이브 등, `lastmod` 포함). 서치 콘솔에는 이것을 냅니다.
- `sitemap-items.xml` — 상품별 기록(`item/`)·몰 간 비교(`compare/{슬러그}`)·날짜별 1등(`history/{날짜}/`)·가격(`price/`) 페이지. robots.txt와 IndexNow가 함께 읽습니다.
  가격 변동이 없어 `noindex` 한 `item/` 상품 페이지는 여기서 빠집니다.
- `og/{몰}.png` — 몰별 공유 썸네일(1200×630, 오늘 1위 상품명·가격·몰 이름). `malls/*.html`의 `og:image`·`twitter:image`가 이 파일을 가리킵니다.
- `archive/{YYYY}-{MM}-w{N}.html` — 달력 기준 주(1~7일=1주)의 인기상품 스냅샷. `archive/index.html`이 목록입니다.
- `price/{몰}-{상품ID}.html` — 30일 이상 관측된 상품의 가격 변동 페이지(아래 참고).
- `index.html`의 빈 섹션 — 트렌드(`data/rising.json`에 `items`·`highlights`가 모두 없음)나 할인쿠폰(`../coupon/coupons.json`에 진행 중 쿠폰 0개)에 보여 줄 자료가 없으면 모드 버튼·패널을 `hidden`으로 내보냅니다.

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
- `data/cross-mall.json` — 21개 몰 상품명을 정규화(괄호 옵션·프로모션 문구 제거, 용량·묶음 수량 분리)해 묶은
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

## 주간 아카이브 (`archive/`, 2026-12-15 추가)

`build_static.py`가 `archive/{YYYY}-{MM}-w{N}.html`(예: `archive/2026-12-w3.html` = 2026년 12월 3주, 12월 15일~21일)을
자동으로 만들고 `archive/index.html`·`sitemap.xml`에 연결합니다.

- 주 구분은 달력 기준 `(일-1)//7 + 1` 주차라 `2026-12-w3`가 12월 15일~21일이 됩니다.
- 이번 주 페이지는 빌드마다 최신 관측값으로 다시 쓰고, 지난 주 HTML은 건드리지 않아 주마다 한 장씩 쌓입니다.
- 내용: 몰별 인기 상품 TOP 5(쇼핑몰 19개) + 자동차 2개 브랜드 판매순위, 이번 주 몰별 1위, 지난 주 링크.

## 상품별 가격 변동 페이지 (`price/`, 2026-12-15 추가)

`data/price-history/{몰}.json`의 `days`·`series`만 읽어 **관측 일수 30일 이상**인 상품만 `price/{몰}-{상품ID}.html`로
만듭니다(`PRICE_MIN_DAYS = 30`). 30일 미만이면 0건이며, 빌드 로그에 `[price] … 0건 생성 · 최대 N일`을 찍습니다.
과거 가격을 지어내지 않습니다 — 관측하지 못한 날은 줄을 만들지 않습니다.

## 몰별 공유 썸네일 (`og/`, 2026-12-15 추가)

Pillow로 1200×630 PNG를 굽습니다(몰 이름·오늘 1위 상품명·가격·관측일). 한글 폰트는
`/usr/share/fonts/**`(Noto CJK·나눔), macOS, Windows 목록에서 찾습니다. Pillow나 폰트가 없으면
기존 PNG를 그대로 두고 경고만 찍습니다(빌드는 계속). GitHub Actions로 돌릴 때는 `fonts-noto-cjk`와 `pillow` 설치가 필요합니다.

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

## v3 고도화 (2026-12-16 추가) — 제휴 링크 없이

사용자 지시로 **제휴(쿠팡 파트너스·알리익스프레스·알라딘/예스24 제휴) 링크와 공정위 고지는 넣지 않았습니다.**
모든 외부 링크는 각 몰의 공식 상품 페이지입니다.

| 산출물 | 경로 | 만드는 곳 | 기준 |
| --- | --- | --- | --- |
| 몰별 최저가 비교 | `compare/index.html`, `compare/{몰}-{상품ID}.html` | `compare_pages()` | `data/cross-mall.json`의 그룹 42개. 같은 몰은 최저가 하나만, 가격 0원 제외 |
| 상품별 가격·순위 기록 | `item/index.html`, `item/{몰}-{상품ID}.html` | `item_pages()` | `data/price-history` 관측 2일 이상 → 랭킹 등장 횟수(관측 일수) 상위 300개, 몰당 최대 40개. 관측 기간 내 최저가=최고가(변동 0원)면 `noindex,follow` + `sitemap.xml` 제외, 변동이 있으면 `index` 유지·사이트맵 포함 |
| 일별 순위 기록 | `data/rank-history/{몰}.json` | `record_ranks()` | 이 빌드부터 매일 쌓음(`days` + `ranks[상품ID][날짜]`). 없는 날은 페이지에 `—` |
| 시즌 | `season/christmas.html`, `season/seollal.html` | `season_pages()` | 상품명·브랜드·카테고리 낱말 매칭. `SEASONS`의 `start`~`end` 안에서만 홈·내비·RSS·사이트맵 노출, 밖이면 `noindex` |
| RSS | `rss.xml` | `rss_feed()` | 시즌(활성)·주간 2주·아카이브·비교·가격 기록·통합 랭킹. 모든 생성 페이지 `<head>`에 `<link rel="alternate">` |
| 36시간 지연 배지 | 몰 페이지 상단·홈 목록·탭·카드 | `freshness()` / app.js `staleHours()` | `meta.updatedAt` 기준 36시간 초과 시 `⏰ 어제 기준` |

- 순위 기록은 **2026-12-16 빌드부터** 쌓입니다(그 이전 날짜의 과거 순위는 만들지 않음).
- 시즌 페이지는 `SEASONS`에 항목을 추가하면 다음 빌드부터 자동으로 생깁니다(예: `start=date(2027,1,1)`인 설날).
- `price/`(30일 이상)와 `item/`(상위 300개)는 목적이 달라 둘 다 유지합니다. 12월 현재 가격 기록은 최대 12일이라 `price/`는 0건입니다.

## v4 (2026-12-17) — 한 줄 판정 · 신선도 · 사진 · 한글 주소

기록이 2026-12-05부터라 '120일 최저가' 같은 표현은 쓰지 않고 **'기록 중 최저'**로 씁니다.

| 무엇 | 어디 | 기준 |
| --- | --- | --- |
| 홈 '오늘 급상승 TOP 5' | `index.html`의 `HOME-RISING` 블록, `home_rising()` | `data/rising.json`의 전일 대비 상승폭(`d`) 순 5개. 자료가 없으면 섹션째 뺌 |
| 빈 상태 문구 | `index.html`의 `.empty[data-empty-title]` | '찜한 상품이 없어요' 같은 문구는 HTML 본문에 넣지 않고 `app.js`·`coupon.js`가 보여 줄 때 채움 |
| availability | `stock_url()` | 몰 자료 `flags`에 '품절'이 있으면 `OutOfStock`, 아니면 `InStock`. 몰·상품·비교·시즌 페이지 모두 |
| 한 줄 판정 | `verdict()` / `app.js` `verdictOf()` | 기록 2일 이상. 기록 중 최저가면 '싸요 · 지금이 기록 중 최저가예요', 평균보다 2% 이상 싸면 싸요, 5% 이상 비싸면 비싸요, 나머지 보통. 화면 가격과 마지막 기록가가 다르면 판정 안 함 |
| 최고·지금·최저 3줄 카드 | `item/` 상품 페이지 위쪽, 앱 상세 시트 | 기록 중 최고·지금·기록 중 최저와 기록 시작일 |
| 신선도 | `fresh_html()` + `fresh.js` | 몰 `meta.updatedAt`. 정적 HTML엔 '12월 17일 8:06 기준', 보는 날짜에 맞춰 '오늘 아침 8:06 기준'으로 바뀜 |
| 상품 사진 | 몰 순위 행·홈 목록·주간 카드 | 몰 자료의 `image`(https)만. 못 불러오면 몰 이모지 |
| 한 문장 약속·오늘의 한 줄 | `HOME-INTRO` | '오늘 모두가 산 1등, 한 화면에'. 오늘 몰별 1위 중 가장 싼 것 vs 가장 비싼 것(차량 제외) |
| 주간 많이 내린 10개 | `weekly/{주}.html` 맨 위, `weekly/` | 기존 가격 내림 목록에서 내린 비율 순 10개를 사진 카드로, 11위부터는 아래 목록 |
| 한글 주소 | `item/{몰}-{ID}-{상품명 낱말}.html` | 낱말은 처음 정한 값을 `data/item-slugs.json`에 두고 계속 씀. 예전 `item/{몰}-{ID}.html`은 새 주소로 넘기는 안내 페이지(canonical + meta refresh)로 남기고 사이트맵에서는 뺌 |

`data/deal-signals.json`은 배지가 없는 '보통' 상품도 남깁니다(앱 카드의 보통 판정용).

## 단위 가격 정리 (`price_sanity.py`, 2026-12-19 추가)

한샘몰 맞춤설계 붙박이장은 가격을 '9만원대/자(30cm)'처럼 1자당 가격대로만 보여 줍니다. 수집기가 숫자만 읽어
`price: 9`로 저장하면 상품 기록·주간 변동 페이지에 '최저 9원'이 나오므로, `build_static.py`가 맨 먼저
`price_sanity.fix_files()`로 원자료를 정리합니다.

- `data/hanssem.json`: 1,000 미만 가격은 `price: 0`, `basePrice: null`로 비우고 표기를 `metricText`('9만원대/자')·
  `metricLabel`('1자(30cm)당 가격대')로 옮깁니다. 앱과 정적 페이지는 가격 칸에 이 표기를 씁니다.
- `data/price-history/hanssem.json`: 같은 값을 `null`로 바꿔 최저가·가격 신호·주간 변동에서 뺍니다.
- 예전에 만들어진 `item/hanssem-{ID}…html`은 한샘 랭킹 페이지로 넘기는 안내 페이지가 되고 사이트맵에서 빠집니다.

몰을 더하려면 `UNIT_PRICE_RULES`에 규칙을 넣으세요. 수집기(`work/daiso-ranking/build_site_data.py`, 이 저장소 밖)에서
같은 처리를 하면 더 좋지만, 하지 않아도 빌드가 매번 같은 결과를 냅니다.

## 급상승 모든 몰로 넓히기 (`mix_rising`, 2026-12-29 추가)

외부 수집기가 만드는 `data/rising.json`은 전일 대비 순위를 화해만 담아 와서, 급상승이 화해 상품으로만 채워졌습니다.
`build_static.py`가 빌드마다(`--check` 제외) 이 파일을 모든 몰로 넓혀 다시 씁니다.

- 오늘(`rising.json`의 `date`) 수집된 몰마다 **같은 탭의 어제 순위**와 비교합니다. 탭별 기록은 `data/rank-history-tabs/{몰}.json`
  (`{days, tabs: {탭: {상품ID: {날짜: 순위}}}}`, 8일 보관)이고, 탭이 하나뿐인 몰은 `data/rank-history`로도 비교합니다.
- 빼는 것: 오늘 수집되지 않은 몰, 직전 기록이 3일보다 오래된 몰, 자동차 판매순위, 다이소 '급상승' 탭, 어제 목록에 없던 상품(신규 진입),
  오늘 50위 밖, 목록 길이의 3%(최소 2계단) 미만 상승.
- 순서: 목록 길이 대비 상승폭 순으로 몰마다 번갈아(몰별 1등 → 몰별 2등 …), 한 몰 4개·전체 50개까지.
  홈 '오늘 급상승 TOP 5'와 SNS 글(`growth/common.rising_top`)은 이 순서를 그대로 씁니다(홈은 몰마다 1개).
- 수집기 원본은 `srcItems`에 남겨 같은 날 다시 빌드해도 결과가 같고, 비교할 수 없는 몰은 수집기 값을 그대로 씁니다.
- 몰 페이지의 ▲▼ 표시는 같은 탭의 급상승 값만 씁니다(다른 탭 변동이 섞이지 않게).

## 주제별 랭킹 (`topic/`, 2026-12-20 추가)

검색어 하나에 바로 답하는 페이지 3개를 `build_static.py`의 `topic_pages()`가 매일 다시 만듭니다.
몰별 공개 랭킹에 그날 오른 상품만 상품명·브랜드로 고르고, 색상만 다른 같은 상품(몰·이름·가격이 같음)은 하나로 셉니다.

- `topic/padding.html` — 겨울 패딩 순위. 상품명에 패딩·다운·푸퍼·PUFFTECH·AIRTECH·SUPER AIR·슈퍼에어가 있는 옷
  (이불·안대·부츠·플리스·스웨트 제외)을 10만 원 이하·10만~30만 원·30만 원 넘는 가격대와 아이·유아로 나눕니다.
  어른 패딩이 8개 미만이면 noindex.
- `topic/heattech.html` — 히트텍 종류 비교. 유니클로 상품명의 라인 이름으로 기본·엑스트라웜(코튼 포함)·울트라웜·소품을
  나누고 라인별 가격대·최고 순위·후기 수 표를 붙입니다. 세 라인 중 두 라인 이상에 어른 상품이 2개씩 없으면 noindex.
- `topic/torriden-vs-anua.html` — 토리든 vs 아누아. 브랜드·상품명으로 고르고 몰별 최고 순위·후기 수를 나란히 놓습니다.
  두 브랜드 모두 이름에 '세럼'이 든 상품이 랭킹에 없거나 전체가 4개 미만이면 noindex.

noindex 인 날에는 사이트맵·RSS·홈 허브에서 빠지고, 몰 페이지(무신사·탑텐·나이키·유니클로·올리브영·화해)와
`vs/` 목록의 링크만 남습니다. 제목에는 몰 페이지처럼 `(YYYY년 M월 D일)`이 붙습니다.
