# 코인 터미널 공개 시세 스냅샷

## 목적
GitHub Pages는 백엔드가 없는 정적 호스팅입니다. 브라우저에서 거래소 API를 직접 호출하면 CORS나 지역·네트워크 정책 때문에 실패할 수 있어, 별도 공개 REST 호출을 GitHub Actions에서 실행하고 공개 JSON을 생성합니다. 주문·계좌 API, 개인 API 키, 서버는 사용하지 않습니다.

- 수집 주기: UTC 기준 `*/10 * * * *` (10분마다, 하루 144회 예약). 예약 시간과 실제 실행·배포 시각은 다를 수 있습니다. GitHub 문서의 최소 예약 간격은 5분입니다. 혼잡 시 실행 지연 또는 누락이 발생하고 공개 저장소는 60일간 활동이 없으면 예약 실행이 비활성화될 수 있습니다. 사용자 저장소의 Actions/Pages 제한을 확인하세요.
- 대상: BTC, ETH, XRP, SOL, ADA, DOGE, TRX, AVAX, DOT, LINK, MATIC, LTC, BCH, ATOM, NEAR, APT, ARB, OP, SUI, SEI (20개).
- 거래 미지원·상장 종료·공급자 데이터 없음은 해당 거래소의 종목 누락으로 표시합니다. MATIC을 POL 등 다른 심볼로 임의 치환하지 않습니다.
- 각 수집원은 분리된 프로세스로 최대 30초 실행, 네트워크 일시 오류에 최초 요청 후 2회 재시도합니다. 403과 같은 영구 가능성이 높은 응답은 반복하지 않고 문서화된 별도 공개 경로가 있으면 시도합니다. 8개 수집원 병렬이라 일반 실행은 빠릅니다.
- 매번 같은 `data/crypto_snapshot.json`을 원자적으로 덮어씁니다. 부분 실패 거래소는 빈 객체 `{}`; 실패 원인은 `sources`와 로그로 남깁니다. 모든 수집원 실패 시 exit 1, 기존 JSON을 그대로 보존합니다.

## 공개 API 및 관측값
| 수집원 | 공개 엔드포인트 | 가격 통화 | 변화율 기준 |
|---|---|---|---|
| Upbit | `https://api.upbit.com/v1/ticker/all?quote_currencies=KRW` | KRW | UTC 전일 종가 대비 |
| Bithumb | `https://api.bithumb.com/public/ticker/ALL_KRW`, 실패 시 `/v1/market/all` → `/v1/ticker?markets=...` | KRW | 레거시 24시간, v1은 KST 전일 종가 대비 |
| Coinone | `https://api.coinone.co.kr/public/v2/ticker_new/KRW` | KRW | 24시간 시가 대비 |
| Korbit | `https://api.korbit.co.kr/v2/tickers` | KRW | 최근 24시간 가격 변화 |
| Binance | `https://api.binance.com/api/v3/ticker/24hr`, 실패 시 공식 공개 전용 `https://data-api.binance.vision/api/v3/ticker/24hr` | USDT | 최근 24시간 |
| OKX | `https://www.okx.com/api/v5/market/tickers?instType=SPOT` | USDT | 24시간 시가 대비 |
| FX | `https://open.er-api.com/v6/latest/USD` | KRW/USD | 공급자 고시 시각 |
| Fear & Greed | `https://api.alternative.me/fng/?limit=30` | 0~100 | 지수 공개 시각 |

일괄 API로 거래소의 목록을 한 번에 얻어 목표 종목만 남깁니다. 사용량을 줄이고 특정 미지원 종목 때문에 전체 배치가 실패하는 문제를 줄일 수 있습니다. API 문서: [Upbit](https://global-docs.upbit.com/reference/list-quote-tickers), [Bithumb](https://apidocs.bithumb.com/v1.2.0/reference/%ED%98%84%EC%9E%AC%EA%B0%80-%EC%A0%95%EB%B3%B4-%EC%A1%B0%ED%9A%8C-all), [Coinone](https://docs.coinone.co.kr/reference/tickers), [Korbit](https://docs.korbit.co.kr/index.html#REST-get-_v2_tickers), [Binance](https://developers.binance.com/en/docs/products/spot/rest-api), [GitHub 예약 작업](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule).

## JSON 스키마 (값은 예시가 아닌 타입 설명)
- `schema_version: 1`; `updated_at: ISO8601(+09:00)`: 수집 종료 시간, 거래소 개별 체결 시각과 다릅니다.
- `symbols: string[]`: 20개 요청 심볼, 거래 미지원 종목도 목록에 남습니다.
- `fx: {usd_krw:number|null, updated_at:string|null, timestamp:number|null}`: USD 기준 고시 환율, 실시간 FX 아님.
- `fear_greed: {current:number|null, classification:string|null, history:[{value:number,timestamp:number,classification:string}], updated_at:string|null}`: 최신순 최대 30개, timestamp는 Unix 초.
- `exchanges.<exchange>.<SYMBOL>`: `price:number`, `currency:"KRW"|"USDT"`, `change_24h:number|null`, `change_pct:number|null`, `change_basis:string`, `volume_24h:number|null`(기초자산 수량), `volume_unit:string`, `quote_volume_24h:number|null`(거래금액), `quote_volume_unit:string`, `timestamp_ms:number|null`(공급자 관측 또는 최근 체결 시각).
- `prices.<SYMBOL>.<exchange>:number`: 원 거래소 통화 가격, 해외 USDT를 KRW로 환산한 값이 아닙니다. `currencies` 또는 ticker의 `currency`로 반드시 통화를 표시합니다.
- `sources.<source>`: `ok:boolean, fetched_at:string, endpoints:string[], count?:number, missing?:string[], error?:string`. `partial:boolean`: 수집 실패 또는 종목 누락.
- Upbit와 Bithumb v1의 전일 종가 대비 변화율을 실제 24시간 값으로 오인하지 않도록 `change_24h`를 null 처리하고 `change_pct`, `change_basis`를 별도 기록합니다.
- 응답은 유한수만 허용; 데이터 없음은 null 또는 누락, 절대로 0원·0%로 추정하지 않습니다.

## 테스트 및 실행
표준 라이브러리만 사용하므로 별도 requirements 설치는 필요 없습니다. 저장소 루트에서:
```sh
python scripts/collect_crypto_data.py
python -m unittest discover -s scripts -p 'test_collect_crypto_data.py'
python -m json.tool data/crypto_snapshot.json
wc -c data/crypto_snapshot.json
```
실패 로그: `logs/crypto_collect_YYYY-MM-DD.log`; Actions에서는 저장소 커밋에 로그를 포함하지 않고 3일 보관 artifact를 남깁니다. 저장소 데이터는 500,000바이트 이하만 허용합니다.

검토·승인 후 `.github/workflows/collect_crypto.yml`을 main에 병합하면 예약이 등록됩니다. 권한은 snapshot 커밋(contents: write), 실패 이슈(issues: write), 같은 저장소 Pages 빌드 요청(pages: write)으로 최소화합니다. 수동 실행:
```sh
gh workflow run collect_crypto.yml --ref main
gh run list --workflow collect_crypto.yml
```
실패 이슈는 열린 동일 제목을 재사용하여 매 10분 반복 생성하지 않습니다.

**중요한 배포 조건:** 기존 Pages가 브랜치 배포 방식일 때 기본 `GITHUB_TOKEN` push만으로 Pages 빌드가 자동으로 트리거되지 않습니다. 이는 [GitHub 공식 문서](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)에서 명시합니다. 저장소 커밋 성공과 같은 도메인의 실제 배포는 분리해서 확인해야 합니다. 전체 사이트 배포 방식을 무단 변경하지 않습니다. 변경 커밋 푸시 성공 시 기본 토큰과 Pages 쓰기 권한으로 동일 저장소에 `gh api --method POST repos/.../pages/builds`를 요청하도록 했습니다 ([공식 REST 문서](https://docs.github.com/en/rest/pages/pages#request-a-github-pages-build)). 설정 변경이나 새 키는 필요하지 않습니다. 다만 현재 검토용 브랜치에서 운영 빌드를 실행하지 않았으므로 실제 권한 허용 및 배포는 미검증입니다. API 403·422·지원되지 않는 배포 방식·요청 제한은 실패로 기록하고 이미 커밋한 데이터는 유지합니다. 예약·빌드·CDN 지연 때문에 같은 도메인 10분 배포를 보장하지 않습니다. 최초 승인 후 Actions 결과와 공개 URL의 실제 `updated_at`을 대조하세요.

## 사이트 폴백 및 장애 대응
1. `/data/crypto_snapshot.json?t=...` 같은 도메인 로드 → 스키마·시각·각 거래소와 종목 확인 → 최근 스냅샷이면 가격과 관측 시각 표시.
2. 오래된 스냅샷, HTTP 오류, 파싱 오류 또는 원하는 개별 종목/지표 없음 → 기존 브라우저 공개 API 폴백.
3. 직접 API 성공 시 해당 값만 실제 관측 시각과 실시간 출처 표시. 스냅샷이 먼저 표시된 경우 실시간으로 오인하지 않습니다.
4. 둘 다 실패하면 새 시세가 아님을 표시하고 데이터 없음은 ‘—’, 김프는 ‘계산 불가’. 오래된 값은 시각을 표시할 수 있는 경우에만 지연 참고값으로 표시합니다.
5. FNG/환율 원 관측 시각은 snapshot 생성 시각보다 오래될 수 있습니다. USDT를 USD로 근사한 김프는 실제 환전·수수료·괴리율를 반영하지 않습니다.

점검 순서: Actions 실행 로그 → 수집원 HTTP 상태 및 `sources` → Git 커밋 시각 → 실제 공개 URL 200 및 `updated_at` 비교 → 서비스워커 network-first 확인 → 브라우저 콘솔. 저장소 파일 갱신만으로 공개 갱신 완료라고 판단하지 않습니다.

면책 문구: **이 데이터는 공개 API를 일반적으로 10분 간격으로 수집한 참고용 스냅샷이며, 예약·배포 지연 또는 거래소 오류로 최신 시세와 다를 수 있습니다. 실제 체결 가격은 해당 거래소에서 직접 확인하세요. 투자 조언이 아닙니다.**

## 코인 터미널 소비 경로 (추가)
- 관심종목·보유 가격은 같은 도메인 `/data/crypto_snapshot.json?t=...` 우선, 유효 데이터가 없는 종목만 기존 업비트/빗썸 직접 요청. 선호 거래소 누락 시 실제 대체 출처 표시. 20개 수집 목록으로 전체 시장 상승/하락 집계를 대체하지 않는다.
- 시세는 수집 시각과 거래소를 표시한다. 관측 20분 경과 또는 네트워크 실패 시 직접 API를 먼저 시도한다. 모두 실패한 경우 최대 24시간 전 보관 스냅샷을 지연/오프라인으로 표시하며 새 관측 시각으로 덮지 않는다. 포트폴리오의 현재가·PnL은 유효한 시세 또는 원가가 없으면 계산 불가.
- 가격 경보 및 캔들 마지막 봉 갱신은 10분 스냅샷을 실시간 가격으로 사용하지 않는다. 활성 가격 알림은 기존 직접 API로 별도 확인하며 실패 시 알림 판정 보류.
- 기존 서비스워커는 해당 JSON만 network-first + 단일 캐시 키(쿼리 무시)로 처리하며 오프라인 헤더를 붙인다. 그 외 PWA 확장은 하지 않았다.
- 공포·탐욕과 BTC 김프는 별도 기준 시각 및 USDT≈USD 근사 조건을 표시한다. 실제 매매 전 공식 거래소에서 가격·환율을 확인해야 한다.

**가격 스냅샷의 신뢰성**: 수집 성공이 실서비스 반영을 뜻하지 않습니다. Actions 실행과 Pages 요청이 실제 성공하고 해당 공개 JSON의 `updated_at`이 증가하는지 확인한 뒤 운영 완료로 표시하세요. GitHub의 10분 예약은 정확한 도착 시각을 보장하지 않습니다.
