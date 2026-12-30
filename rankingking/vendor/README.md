# 랭킹킹에 넣은 오픈소스 (2026-12-21)

바깥 CDN에 기대지 않도록 파일을 이 폴더에 그대로 복사해 두었습니다. 각 라이선스 전문은 같은 폴더의 LICENSE-*.txt 에 있습니다.

| 파일 | 원래 저장소 | 버전 | 라이선스 | 쓰는 곳 |
|---|---|---|---|---|
| instantpage-5.2.0.js | https://github.com/instantpage/instant.page | 5.2.0 (npm `instant.page`) | MIT | boost.js: 링크에 손이 닿으면 다음 페이지를 미리 받아 둠 |
| web-vitals-6.2.3.iife.js | https://github.com/GoogleChrome/web-vitals | 6.2.3 (npm `web-vitals`, dist/web-vitals.iife.js) | Apache-2.0 | boost.js: 실제 방문자의 LCP·INP·CLS 를 GA4 `web_vitals` 이벤트로 보냄 |
| es-hangul-2.4.0.mjs | https://github.com/toss/es-hangul | 2.4.0 (npm `es-hangul`, dist/index.mjs) | MIT | search.html: 초성 검색(ㄷㅇㅅ), 한영 오타 바꾸기(ekdlth → 다이소) |
| html2canvas-1.4.1.min.js | https://github.com/niklasvh/html2canvas | 1.4.1 (npm `html2canvas`, dist/html2canvas.min.js, shasum 7cef1888) | MIT | coupon-plus.js: '오늘의 쿠폰 카드'를 PNG로 만들 때만 불러옴 |

워크플로에서 내려받아 쓰는 도구 (저장소에 파일로 넣지 않음):

| 도구 | 원래 저장소 | 라이선스 | 워크플로 |
|---|---|---|---|
| Pagefind 1.6.0 | https://github.com/CloudCannon/pagefind | MIT | rankingking-search.yml → rankingking/pagefind/ (주 1회) |
| lychee (lychee-action v2) | https://github.com/lycheeverse/lychee-action | Apache-2.0 / MIT | rankingking-checks.yml `links` |
| Lighthouse CI (lighthouse-ci-action v13) | https://github.com/treosh/lighthouse-ci-action | MIT (Lighthouse: Apache-2.0) | rankingking-checks.yml `lighthouse` |
| Nu Html Checker (vnu-jar 26.12.17) | https://github.com/validator/validator | MIT | rankingking-checks.yml `html` |
| oxipng 10.2.1 | https://github.com/shssoichiro/oxipng | MIT | 이번 PR에서 og.png·아이콘 2장을 무손실 압축(66KB → 47KB)하는 데 한 번 씀. og/ 의 몰별 이미지는 매일 새로 구워져 빼 둠 |

버전을 올릴 때는 npm 에서 새 버전을 받아 파일 이름의 버전과 boost.js·search.html 의 경로를 함께 바꾸면 됩니다.
