/* ==========================================================================
   holders.js — 비트코인 보유 순위 데이터
   · 보유량은 각 출처의 마지막 집계값(실시간 아님)
   · 평가액은 앱의 실시간 BTC/USD 시세로 계산 (이 파일에는 금액 없음)
   · 2026-12-05 조회 · 교차 검증: CoinGecko Public Treasury / cryptoetf.today
     (발행사 공시·iShares IBIT latest-holdings.csv) / bitbo.io(BitcoinTreasuries.com)
   ========================================================================== */

export const BTC_SUPPLY_CAP = 21000000;

export const HOLDER_CATS = {
  company: {
    key: 'company',
    label: '상장사',
    unit: '개사',
    count: 181,
    total: 1282958,
    asOf: '2026-12-05',
    source: 'CoinGecko Public Treasury',
    url: 'https://www.coingecko.com/en/public-companies-bitcoin',
    totalLabel: '181개사 합계'
  },
  etf: {
    key: 'etf',
    label: '현물 ETF',
    unit: '개',
    count: 12,
    total: 1172864,
    asOf: '2026-12-04',
    source: 'cryptoetf.today · 발행사 공시',
    url: 'https://cryptoetf.today/en/bitcoin-etf-holdings',
    totalLabel: '미국 현물 ETF 12개 합계'
  },
  country: {
    key: 'country',
    label: '국가',
    unit: '곳',
    count: 10,
    total: 518526,
    asOf: '2026-12-03',
    source: 'bitbo.io (BitcoinTreasuries.com)',
    url: 'https://bitbo.io/treasuries/countries/',
    totalLabel: '10곳 합계'
  },
  other: {
    key: 'other',
    label: '비상장·기타',
    unit: '곳',
    count: null,
    total: 424048.2,
    asOf: '2026-12-03',
    source: 'bitbo.io (BitcoinTreasuries.com)',
    url: 'https://bitbo.io/treasuries/',
    totalLabel: '목록 8곳 합계'
  }
};

/* cat: 범주 / name: 표시 이름 / ticker: 상장 티커 / region: 국가
   kind: 보유 성격 / note: 짧은 설명 */
export const BTC_HOLDERS = [
  /* ---------- 상장사 (CoinGecko Public Treasury, 2026-12-05 조회) ---------- */
  { cat: 'company', name: 'Strategy', ticker: 'MSTR', region: '미국', btc: 852500, kind: '기업 자체 보유', note: '구 마이크로스트래티지 · 세계 최대 기업 보유' },
  { cat: 'company', name: 'Metaplanet', ticker: '3350.T', region: '일본', btc: 44000, kind: '기업 자체 보유', note: '일본 상장 비트코인 재무 기업' },
  { cat: 'company', name: 'Twenty One Capital', ticker: 'XXI', region: '미국', btc: 43514, kind: '기업 자체 보유', note: 'SPAC 합병으로 상장' },
  { cat: 'company', name: 'Strive', ticker: 'ASST', region: '미국', btc: 43452, kind: '기업 자체 보유', note: '' },
  { cat: 'company', name: 'Bitcoin Standard Treasury', ticker: 'CEPO', region: '미국', btc: 30021, kind: '기업 자체 보유', note: 'Cantor Equity Partners I' },
  { cat: 'company', name: 'Bullish', ticker: 'BLSH', region: '미국', btc: 23800, kind: '기업 자체 보유', note: '가상자산 거래소' },
  { cat: 'company', name: 'Galaxy Digital', ticker: 'GLXY', region: '미국', btc: 21084, kind: '기업 자체 보유', note: '' },
  { cat: 'company', name: 'MARA Holdings', ticker: 'MARA', region: '미국', btc: 20415, kind: '기업 자체 보유', note: '비트코인 채굴 기업' },
  { cat: 'company', name: 'SpaceX', ticker: 'SPCX', region: '미국', btc: 18712, kind: '기업 자체 보유', note: '재무 보유분' },
  { cat: 'company', name: 'Coinbase Global', ticker: 'COIN', region: '미국', btc: 17954, kind: '기업 자체 보유', note: '고객 예치분 제외' },
  { cat: 'company', name: 'Hut 8', ticker: 'HUT', region: '미국', btc: 13696, kind: '기업 자체 보유', note: '비트코인 채굴 기업' },
  { cat: 'company', name: 'CleanSpark', ticker: 'CLSK', region: '미국', btc: 13470, kind: '기업 자체 보유', note: '비트코인 채굴 기업' },
  { cat: 'company', name: 'Tesla', ticker: 'TSLA', region: '미국', btc: 11509, kind: '기업 자체 보유', note: '' },
  { cat: 'company', name: 'Trump Media & Technology', ticker: 'DJT', region: '미국', btc: 9542, kind: '기업 자체 보유', note: '' },
  { cat: 'company', name: 'Block', ticker: 'XYZ', region: '미국', btc: 9237, kind: '기업 자체 보유', note: '결제 기업' },

  /* ---------- 미국 현물 ETF (cryptoetf.today · 발행사 공시, 2026-12-04) ---------- */
  { cat: 'etf', name: 'iShares Bitcoin Trust', ticker: 'IBIT', region: '미국', btc: 720684, kind: '펀드 수탁 자산', note: 'BlackRock 운용 · ETF 보유분의 61%' },
  { cat: 'etf', name: 'Fidelity Wise Origin Bitcoin Fund', ticker: 'FBTC', region: '미국', btc: 166272, kind: '펀드 수탁 자산', note: 'Fidelity 운용' },
  { cat: 'etf', name: 'Grayscale Bitcoin Trust', ticker: 'GBTC', region: '미국', btc: 120291, kind: '펀드 수탁 자산', note: 'Grayscale 운용' },
  { cat: 'etf', name: 'Grayscale Bitcoin Mini Trust', ticker: 'BTC', region: '미국', btc: 60165, kind: '펀드 수탁 자산', note: 'Grayscale 운용 · 수수료 낮은 미니 트러스트' },
  { cat: 'etf', name: 'Bitwise Bitcoin ETF', ticker: 'BITB', region: '미국', btc: 34131, kind: '펀드 수탁 자산', note: 'Bitwise 운용' },
  { cat: 'etf', name: 'ARK 21Shares Bitcoin ETF', ticker: 'ARKB', region: '미국', btc: 26558, kind: '펀드 수탁 자산', note: '21Shares·ARK 운용' },
  { cat: 'etf', name: 'VanEck Bitcoin ETF', ticker: 'HODL', region: '미국', btc: 14075, kind: '펀드 수탁 자산', note: 'VanEck 운용' },
  { cat: 'etf', name: 'Morgan Stanley Bitcoin Trust', ticker: 'MSBT', region: '미국', btc: 12783, kind: '펀드 수탁 자산', note: 'Morgan Stanley 운용' },
  { cat: 'etf', name: 'CoinShares Valkyrie Bitcoin Fund', ticker: 'BRRR', region: '미국', btc: 5663, kind: '펀드 수탁 자산', note: 'CoinShares 운용' },
  { cat: 'etf', name: 'Franklin Bitcoin ETF', ticker: 'EZBC', region: '미국', btc: 5283, kind: '펀드 수탁 자산', note: 'Franklin Templeton 운용' },
  { cat: 'etf', name: 'Invesco Galaxy Bitcoin ETF', ticker: 'BTCO', region: '미국', btc: 4950, kind: '펀드 수탁 자산', note: 'Invesco·Galaxy 운용' },
  { cat: 'etf', name: 'WisdomTree Bitcoin Fund', ticker: 'BTCW', region: '미국', btc: 2011, kind: '펀드 수탁 자산', note: 'WisdomTree 운용' },

  /* ---------- 국가 (bitbo.io, 2026-12-03 갱신) ---------- */
  { cat: 'country', name: '미국', ticker: 'USA', region: '북미', btc: 198012, kind: '정부 보유', note: '법무부 등 압수·몰수 자산 중심' },
  { cat: 'country', name: '중국', ticker: 'CHN', region: '아시아', btc: 194000, kind: '정부 보유', note: '공식 발표 없이 압수 물량 추정' },
  { cat: 'country', name: '영국', ticker: 'GBR', region: '유럽', btc: 61245, kind: '정부 보유', note: '경찰 압수 물량' },
  { cat: 'country', name: '우크라이나', ticker: 'UKR', region: '유럽', btc: 46351, kind: '정부 보유', note: '전쟁 기부 모금분 포함' },
  { cat: 'country', name: '부탄', ticker: 'BTN', region: '아시아', btc: 11286, kind: '국부펀드 보유', note: 'Druk Holding 채굴분' },
  { cat: 'country', name: '엘살바도르', ticker: 'SLV', region: '중미', btc: 7475, kind: '정부 보유', note: '비트코인 법정화폐 정책' },
  { cat: 'country', name: '핀란드', ticker: 'FIN', region: '유럽', btc: 90, kind: '정부 보유', note: '세관 압수 물량' },
  { cat: 'country', name: '조지아', ticker: 'GEO', region: '아시아', btc: 66, kind: '정부 보유', note: '' },

  /* ---------- 비상장·기타 (bitbo.io, 2026-12-03 갱신) ---------- */
  { cat: 'other', name: 'Block.one', ticker: '', region: '케이맨', btc: 140000, kind: '비상장 기업 보유', note: 'EOS 개발사' },
  { cat: 'other', name: 'Tether Holdings', ticker: '', region: '엘살바도르', btc: 96185.4, kind: '비상장 기업 보유', note: 'USDT 발행사 자체 보유' },
  { cat: 'other', name: 'BitMEX', ticker: '', region: '세이셸', btc: 50017.4, kind: '거래소 보유', note: '' },
  { cat: 'other', name: 'Xapo Bank', ticker: '', region: '지브롤터', btc: 38931, kind: '커스터디 보유', note: '기관 수탁 서비스' },
  { cat: 'other', name: 'Casascius Coins', ticker: '', region: '—', btc: 37250.4, kind: '물리 코인(미사용)', note: '2011~2013년 발행 실물 비트코인' },
  { cat: 'other', name: 'Mt. Gox', ticker: '', region: '일본', btc: 34164, kind: '파산 재단 보유', note: '채권자 변제 대기 물량' },
  { cat: 'other', name: 'Tezos Foundation', ticker: '', region: '스위스', btc: 17500, kind: '재단 보유', note: '' },
  { cat: 'other', name: 'Stone Ridge Holdings', ticker: '', region: '미국', btc: 10000, kind: '자산운용사 보유', note: 'NYDIG 모회사' }
];
