# 주식 터미널

`https://sw391011-png.github.io/stock/` — 코스피·나스닥 지연 시세와 기술적 지표를 한 화면에서 보는 PWA.

## 구성

| 경로 | 내용 |
| --- | --- |
| `index.html` · `style.css` · `app.js` | 화면 (버튼 하나로 전체 → 국장 → 미장 전환) |
| `js/chart.js` | 4단 캔버스 차트(캔들+거래량+RSI+MACD), MA·볼린저·피벗·십자선 |
| `js/indicators.js` | RSI·MACD·볼린저·ATR·스토캐스틱 RSI·피벗 계산 |
| `data/` | 수집기가 만든 시세 JSON (아래) |

## 데이터

`data/quotes.json`, `indices.json`, `fundamentals.json`, `flows.json`, `status.json`,
`candles/index.json`, `candles/{ticker}.json` (종목별 일봉).

- 국장: 네이버 금융 (시세·시총·PER/PBR·EPS·배당·52주·컨센서스·투자자별 순매수·일봉·지수)
- 미장·지수·환율: Yahoo Finance chart + quoteSummary
- 수집기: `../../work/stock-terminal/collect_stock.py` (워크스페이스 기준) — `python3 collect_stock.py gp-repo/stock/data`
- 갱신: 평일 장중 10분 주기 예약작업 `scheduled-actions/📈-주식-터미널-시세-자동-갱신/`
- 값이 바뀐 파일만 커밋합니다. 수집에 실패한 종목은 이전 값을 유지하고 `status.json`에 오류를 남깁니다.

## 표기 원칙

실시간이 아닙니다. 상단에 마지막 수집 시각과 경과 시간을 표시하고, 30분 이상 지나면 경고 배지를 띄웁니다.
장 마감 뒤에는 확정 종가가 남습니다. 모든 화면은 **지연 시세 · 참고용 지표 시각화**이며 투자 권유가 아닙니다.
