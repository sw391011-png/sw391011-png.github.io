/* 지원금 레이더 PRO — 공식 공고 데이터 (2026-12-20 KST 확인)
 * 수록 원칙
 *  - 기업마당(bizinfo.go.kr)·K-Startup·지자체 공식 공고에서 직접 확인한 공고만 담습니다.
 *  - 금액·마감일·자격은 원문에 적힌 값만 사용하며, 추정값을 만들지 않습니다.
 *  - 정책자금(융자·보증)은 category:"loan"으로 구분하고 화면에서 '대출'임을 함께 표시합니다.
 *  - 원문 확인일: 2026-12-20 (KST). 신청 전 원문 공고를 다시 확인해야 합니다.
 *
 * 선택 필드
 *  - until: 마감일(deadline) 없이 '예산 소진시까지'인 공고의 사업 연도 끝. 이 시각이 지나면 '마감'으로 표시합니다.
 *  - openedBefore: 공고의 개업일 기준(YYYY-MM-DD, 이 날짜 이전 개업). 개업 연차 필터는 오늘 날짜로 계산합니다.
 *  - paid: true 이면 이용료가 있는 공고라 '무상 지원' 집계에서 뺍니다.
 *  - added: 새로 추가한 공고의 추가일(YYYY-MM-DD). 추가 후 3일 동안 알림 구독자에게 '새 공고'로 알립니다.
 *    (.github/scripts/send_grantradar_push.py)
 */
window.GRANT_RADAR = {
  version: "1.0.0",
  verifiedAt: "2026-12-20",
  verifiedLabel: "2026-12-20 (KST)",
  legalLine: "공식 공고 기준 · 실제 신청 및 선정 여부는 사업 수행기관에서 판단합니다",
  categories: {
    voucher: {
      label: "바우처·현금지원",
      short: "바우처·현금",
      desc: "갚지 않아도 되는 지원금·바우처·보험료 지원",
      icon: "wallet"
    },
    digital: {
      label: "설비·디지털",
      short: "설비·디지털",
      desc: "장비·시설·온라인 판로·콘텐츠 제작 지원",
      icon: "store"
    },
    edu: {
      label: "교육·컨설팅",
      short: "교육·컨설팅",
      desc: "교육·컨설팅·공간 보육 지원",
      icon: "school"
    },
    loan: {
      label: "정책자금 융자",
      short: "융자(대출)",
      desc: "상환 의무가 있는 대출·보증 — 무상 지원금이 아닙니다",
      icon: "bank"
    }
  },
  regions: [
    { id: "all", label: "전체" },
    { id: "서울", label: "서울" },
    { id: "부산", label: "부산" },
    { id: "대구", label: "대구" },
    { id: "인천", label: "인천" },
    { id: "광주전남", label: "광주·전남" },
    { id: "대전", label: "대전" },
    { id: "울산", label: "울산" },
    { id: "세종", label: "세종" },
    { id: "경기", label: "경기" },
    { id: "강원", label: "강원" },
    { id: "충북", label: "충북" },
    { id: "충남", label: "충남" },
    { id: "전북", label: "전북" },
    { id: "경북", label: "경북" },
    { id: "경남", label: "경남" },
    { id: "제주", label: "제주" }
  ],
  industries: [
    { id: "food", label: "음식·카페" },
    { id: "retail", label: "쇼핑몰·도소매" },
    { id: "mfg", label: "제조·소공인" },
    { id: "svc", label: "서비스·프리랜서" },
    { id: "pre", label: "예비창업" }
  ],
  bizforms: [
    { id: "sole", label: "개인사업자" },
    { id: "corp", label: "법인" },
    { id: "side", label: "부업·1인" },
    { id: "pre", label: "예비창업" }
  ],
  revenueBands: [
    { id: "r1", label: "1억 400만원 미만", min: 0, max: 104000000 },
    { id: "r2", label: "1억 400만~3억원", min: 104000000, max: 300000000 },
    { id: "r3", label: "3억~10억원", min: 300000000, max: 1000000000 },
    { id: "r4", label: "10억원 이상", min: 1000000000, max: null }
  ],
  ageBands: [
    { id: "a1", label: "1년 미만", min: 0, max: 1 },
    { id: "a2", label: "1~3년", min: 1, max: 3 },
    { id: "a3", label: "3~7년", min: 3, max: 7 },
    { id: "a4", label: "7년 이상", min: 7, max: null }
  ],
  notices: [
    {
      id: "voucher-2026",
      title: "2026년 소상공인 경영안정 바우처 지원사업",
      badge: "수정공고 · 공고 제2026-673호",
      org: "중소벤처기업부",
      operator: "소상공인시장진흥공단",
      category: "voucher",
      featured: true,
      urgent: true,
      amount: 250000,
      amountLabel: "1개사당 25만원",
      amountNote: "공과금·4대 보험료·차량연료비·전통시장 화재공제료 결제 시 차감되는 바우처입니다. 현금으로 지급되지 않습니다.",
      regions: ["전국"],
      industries: ["all"],
      bizforms: ["sole", "corp", "side"],
      revMin: 1,
      revMax: 104000000,
      ageMin: null,
      openedBefore: "2025-12-31",  /* 개업일 2025.12.31. 이전 — 업력은 오늘 날짜로 계산 */
      ageMax: null,
      start: "2026-02-09T09:00:00+09:00",
      deadline: "2026-12-31T18:00:00+09:00",
      deadlineNote: "2026-12-31(목) 18시 마감 · 예산 소진 시 조기 마감될 수 있음",
      applyUrl: "https://voucher.sbiz24.kr/",
      applyLabel: "소상공인 경영안정 바우처 신청",
      applyNote: "소상공인24(sbiz24.kr) 또는 소상공인경영안정바우처.kr에서 온라인 신청",
      sourceUrl: "https://www.bizinfo.go.kr/sii/siia/selectSIIA200Detail.do?pblancId=PBLN_000000000128398",
      sourceLabel: "기업마당 공고 원문",
      contact: "소상공인 경영안정 바우처 콜센터 1533-0600",
      target: "'25년 연 매출액 0원 초과 1억 400만원 미만인 영업 중 소상공인 (개업일 2025.12.31. 이전)",
      eligibility: [
        "'25년 연 매출액 0원 초과 ~ 1억 400만원 미만 (국세청 신고 매출액 기준, '25년 개업자는 개업 이후 월평균 매출액을 12개월로 환산)",
        "사업자등록증상 개업연월일이 2025년 12월 31일 이전",
        "신청일 기준 휴업·폐업이 아닌 영업 중 소상공인",
        "소상공인 정책자금 융자제외 업종(유흥업·담배 중개업·도박·가상자산 매매·중개업 등)이 아닌 업종",
        "대표 1인이 여러 사업체를 보유해도 1곳만 신청 가능 (공동대표는 주대표 1인만)"
      ],
      benefits: [
        "소상공인 1개사당 25만원 한도 바우처",
        "사용처: 공과금, 4대 보험료, 차량연료비, 전통시장 화재공제료",
        "사용기한: 2027년 2월 26일(금)까지 — 기한 이후 잔액은 국고로 회수",
        "참여카드사(9개사): KB국민, 농협, 롯데, BC, 삼성, 신한, 우리, 하나, 현대카드"
      ],
      docs: [
        "온라인 신청서 (소상공인24 또는 소상공인경영안정바우처.kr)",
        "본인인증 수단(휴대폰·간편인증·공동인증서) 준비 · 사업자등록번호·개업일 입력",
        "원칙적으로 별도 실물 서류 없음 — 국세청 과세정보로 요건 검증",
        "면세사업자 미신고자는 매출 증빙자료(홈택스 캡처·PDF) 제출 (해당 시)"
      ],
      caution: "접수 마감일과 사용기한은 2026.12.15. 시행 수정공고 기준입니다. 바우처를 등록할 카드(카드사)는 등록 후 변경할 수 없으니 사업주 본인 명의 카드로 신중히 선택하세요."
    },
    {
      id: "detailpage-2026-6",
      title: "2026년 6차 상세페이지 제작지원사업",
      badge: "6차 모집 · 35개사 내외",
      org: "중소벤처기업부",
      operator: "한국중소벤처기업유통원",
      category: "digital",
      amount: 6000000,
      amountLabel: "기업당 최대 600만원 한도",
      amountNote: "진단·컨설팅, 사진 촬영, 제품 특장점을 반영한 상세페이지 제작 등 지원. 연간 지원한도(최대 600만원) 내에서 세부사업 단가가 합산되며 자부담이 있습니다.",
      regions: ["전국"],
      industries: ["all"],
      bizforms: ["sole", "corp", "side"],
      revMin: null,
      revMax: null,
      ageMin: null,
      ageMax: null,
      start: "2026-12-09T13:00:00+09:00",
      deadline: "2026-12-23T13:00:00+09:00",
      deadlineNote: "2026-12-23(수) 13시까지",
      applyUrl: "https://fanfandaero.kr/portal/v2/preSprtBizPbancDetail.do?sprtBizCd=202603041100&sprtBizTrgtYn=Y&groupNo=",
      applyLabel: "판판대로 신청 페이지",
      applyNote: "판판대로(fanfandaero.kr) 회원가입 후 온라인 신청",
      sourceUrl: "https://www.bizinfo.go.kr/sii/siia/selectSIIA200Detail.do?pblancId=PBLN_000000000128365",
      sourceLabel: "기업마당 공고 원문",
      contact: "온판상담소 1899-0309",
      target: "온라인 판매가 가능한 B2C 상품을 보유한 소상공인",
      eligibility: [
        "「소상공인기본법」 제2조에 따른 소상공인",
        "온라인 판매가 가능한 B2C 상품 보유 (과거 상세페이지 지원을 받은 동일 상품은 재지원 불가)",
        "휴·폐업·부도 상태이거나 국세·지방세 체납, 정부 지원사업 참여 제한 중인 경우 제외",
        "소상공인 정책자금 융자제외 업종, 해외 수입상품·대기업 제조 상품(해외 OEM은 계약서 첨부 시 가능) 제외"
      ],
      benefits: [
        "진단 및 컨설팅, 사진 촬영, 제품 특장점을 반영한 상세페이지 제작",
        "상세페이지 A/S, AI 활용 지원",
        "사업규모: 연간 총 2,035개사 · 6차 모집 35개사 내외"
      ],
      docs: [
        "사업자등록증명원 (국세청 홈택스)",
        "중소기업확인서(소상공인) — 신청일 기준 유효기간 내 (중소기업현황정보시스템)",
        "국세 납세증명서 (완납증명서만 인정)",
        "지방세 납세증명서 (완납증명서만 인정)",
        "해외 OEM 증명서 (해외 OEM일 경우 필수)"
      ],
      caution: "모든 서류는 판판대로에 온라인 제출하며, 정보제공 동의 시 일부 서류(소상공인확인서·사업자등록증명원)는 자동 확인될 수 있습니다. 선정 후 단순 변심에 의한 상품·수행기관 변경은 불가합니다."
    },
    {
      id: "content-2026-6",
      title: "2026년 6차 콘텐츠 제작 지원사업",
      badge: "6차 모집 · 20개사 내외",
      org: "중소벤처기업부",
      operator: "한국중소벤처기업유통원",
      category: "digital",
      amount: 6000000,
      amountLabel: "정부지원금 2,349,000원 · 연간 한도 최대 600만원",
      amountNote: "세부사업 기준 사업비 2,610,000원 중 정부보조금 90%(2,349,000원), 자부담 261,000원 + 부가가치세 261,000원 별도. 8개 세부사업 합산 연간 600만원 한도.",
      regions: ["전국"],
      industries: ["all"],
      bizforms: ["sole", "corp", "side"],
      revMin: null,
      revMax: null,
      ageMin: null,
      ageMax: null,
      start: "2026-12-09T13:00:00+09:00",
      deadline: "2026-12-23T13:00:00+09:00",
      deadlineNote: "2026-12-23(수) 13시까지",
      applyUrl: "https://fanfandaero.kr/",
      applyLabel: "판판대로 신청",
      applyNote: "판판대로(fanfandaero.kr) 온라인 접수",
      sourceUrl: "https://www.bizinfo.go.kr/sii/siia/selectSIIA200Detail.do?pblancId=PBLN_000000000128364",
      sourceLabel: "기업마당 공고 원문",
      contact: "온판상담소 1899-0309",
      target: "온라인으로 상품 판매 또는 서비스 예약을 제공하는 소상공인",
      eligibility: [
        "온라인으로 상품 판매 또는 서비스 예약이 가능한 소상공인",
        "과거 콘텐츠 제작 지원을 받은 소상공인의 동일 상품은 재지원 불가",
        "지원한도(최대 600만원) 내에서 선정 — 세부사업 선정일자에 따라 합산 한도 초과 시 탈락 처리",
        "동일 기업 3년 연속 참여 시 차년도부터 지원 불가"
      ],
      benefits: [
        "소구조사, 온라인 판매에 적합한 상품 홍보영상 등 콘텐츠 제작",
        "이미지컷·GIF·클린본·매체별 최적화 영상 등 콘텐츠 패키지 제공",
        "최대 3개월 A/S, 생성형 AI 프로그램 이용권 및 실습 프로그램",
        "6차 모집 규모: 20개사 내외"
      ],
      docs: [
        "판판대로(fanfandaero.kr) 회원가입 후 온라인 신청",
        "제출서류와 자부담금 납부 안내는 공고문 원문 확인"
      ],
      caution: "선정 및 자부담 납부 안내일로부터 영업일 기준 14일 이내 자부담금·부가가치세를 내지 않으면 재지원 불가이며 한도가 복구되지 않습니다."
    },
    {
      id: "policy-loan-2026",
      title: "2026년 소상공인 정책자금 융자사업",
      badge: "변경공고 · 2026.11.24",
      org: "중소벤처기업부",
      operator: "소상공인시장진흥공단",
      category: "loan",
      amount: 500000000,
      amountLabel: "운전자금 최대 5억원 · 일반경영안정자금 연 7천만원",
      amountNote: "대출(융자)입니다. 원금과 이자를 상환해야 하며, 심사를 거쳐 지원 여부·한도가 결정됩니다.",
      regions: ["전국"],
      industries: ["all"],
      bizforms: ["sole", "corp", "side"],
      revMin: null,
      revMax: null,
      ageMin: null,
      ageMax: null,
      start: null,
      deadline: null,
      until: "2026-12-31T23:59:59+09:00",  /* 2026년 사업 — 연말이 지나면 마감으로 표시 */
      deadlineNote: "예산 소진시까지 (2026년 사업)",
      applyUrl: "https://ols.semas.or.kr/ols/man/SMAN010M/page.do",
      applyLabel: "소상공인정책자금 온라인 신청",
      applyNote: "소상공인정책자금(ols.semas.or.kr) 또는 소상공인시장진흥공단 지역센터 80곳 방문",
      sourceUrl: "https://www.bizinfo.go.kr/sii/siia/selectSIIA200Detail.do?pblancId=PBLN_000000000128098",
      sourceLabel: "기업마당 공고 원문",
      contact: "중소기업통합콜센터 1357 · 소상공인통합콜센터 1533-0100",
      target: "「소상공인기본법」 제2조 및 같은 법 시행령 제3조의 소상공인 (세부사업별 지원대상 상이)",
      eligibility: [
        "「소상공인기본법」 제2조 및 같은 법 시행령 제3조의 소상공인 (업력 무관인 자금 있음)",
        "소상공인 정책자금 융자제외 업종이 아닌 업종",
        "세금 체납, 휴·폐업, 신용도판단정보 등록 등 융자제한 사유에 해당하지 않는 소상공인",
        "세부사업별 지원대상이 다르므로 공고문의 자금별 요건 확인"
      ],
      benefits: [
        "일반경영안정자금: 연간 7천만원 한도 · 5년(거치 2년) · 기준금리 + 0.6%p",
        "긴급경영안정자금: 재해 1억원(연 2.0%), 일시적 경영애로 7천만원, 홈플러스 피해 1억원(고정금리 2.5% 우대)",
        "신용취약소상공인자금 3천만원, 대환대출 5천만원(고정 4.5%), 청년고용연계자금 7천만원 등",
        "성장기반자금: 소공인특화자금·혁신성장촉진자금·민간투자연계형 매칭융자 등",
        "비수도권 소재 등 유형별 우대금리 최대 0.8%p"
      ],
      docs: [
        "소상공인정책자금 온라인 신청 또는 소진공 지역센터 방문 접수",
        "세부사업별 제출서류는 공고문 확인"
      ],
      caution: "이 공고는 융자(대출)입니다. 무상 지원금이 아닙니다. 2026.11.24. 변경공고에서 홈플러스 피해 소상공인 대상 일시적 경영애로자금 우대가 고정금리 2.5%로 추가 인하되었습니다."
    },
    {
      id: "emp-insurance-2026",
      title: "2026년 소상공인 고용보험료 지원사업",
      badge: "2026년 상시",
      org: "중소벤처기업부",
      operator: "소상공인시장진흥공단",
      category: "voucher",
      amount: null,
      amountLabel: "보험료의 50~80% · 최대 5년(60개월)",
      amountNote: "자영업자 고용보험에 가입한 소상공인(사업주)이 납부한 보험료를 환급 지원합니다.",
      regions: ["전국"],
      industries: ["all"],
      bizforms: ["sole", "corp", "side"],
      revMin: null,
      revMax: null,
      ageMin: null,
      ageMax: null,
      start: null,
      deadline: null,
      until: "2026-12-31T23:59:59+09:00",  /* 2026년 사업 — 연말이 지나면 마감으로 표시 */
      deadlineNote: "예산 소진시까지",
      applyUrl: "https://total.comwel.or.kr/",
      applyLabel: "근로복지공단 고용·산재보험 토탈서비스",
      applyNote: "고용보험 신규 가입자는 근로복지공단 토탈서비스, 기존 가입자는 소상공인24에서 신청",
      sourceUrl: "https://www.bizinfo.go.kr/sii/siia/selectSIIA200Detail.do?pblancId=PBLN_000000000117022",
      sourceLabel: "기업마당 공고 원문",
      contact: "중소기업 통합콜센터 1357 · 근로복지공단 고객센터 1588-0075 · 소상공인24 1533-0100",
      target: "'자영업자 고용보험'에 가입한 소상공인(사업주)",
      eligibility: [
        "자영업자 고용보험에 가입한 소상공인(사업주)",
        "소상공인24 또는 근로복지공단 토탈서비스에서 온라인 신청"
      ],
      benefits: [
        "소상공인이 납부한 자영업자 고용보험 보험료 중 50~80%를 최대 5년(60개월)까지 지원(환급)"
      ],
      docs: [
        "고용보험 신규 가입자: 근로복지공단 고용·산재보험 토탈서비스(total.comwel.or.kr)",
        "고용보험 기존 가입자: 소상공인24(sbiz24.kr) 온라인 접수"
      ],
      caution: "지원 비율·기간은 공고문 기준입니다. 온라인 접수만 운영되며 방문 접수는 없습니다."
    },
    {
      id: "bizplus-card-2026",
      title: "2026년 소상공인(개인사업자) 비즈플러스카드 지원사업",
      badge: "개인사업자 한정",
      org: "중소벤처기업부",
      operator: "신용보증재단중앙회",
      category: "loan",
      amount: 10000000,
      amountLabel: "카드한도 최대 1,000만원",
      amountNote: "신용보증 기반 단기 운영자금 카드 — 대출성 상품입니다. 연회비 면제, 최대 6개월 무이자 할부, 발급 후 1년간 카드 이용금액의 3%(최대 10만원) 캐시백.",
      regions: ["전국"],
      industries: ["all"],
      bizforms: ["sole"],
      revMin: null,
      revMax: null,
      ageMin: 0.5,
      ageMax: null,
      start: null,
      deadline: null,
      until: "2026-12-31T23:59:59+09:00",  /* 2026년 사업 — 연말이 지나면 마감으로 표시 */
      deadlineNote: "예산 소진시까지",
      applyUrl: null,
      applyLabel: "",
      applyNote: "1단계 지역신용보증재단에 보증 신청 → 2단계 IBK기업은행에 카드 발급 신청 (온라인 2단계)",
      sourceUrl: "https://www.bizinfo.go.kr/sii/siia/selectSIIA200Detail.do?pblancId=PBLN_000000000119801",
      sourceLabel: "기업마당 공고 원문",
      contact: "신용보증재단중앙회 종합콜센터 1588-7365 및 지역신용보증재단",
      target: "NCB 595~964점이고 업력 6개월 이상이며 매출액 기준을 충족하는 개인사업자(소상공인)",
      eligibility: [
        "개인사업자(소상공인) — 법인사업자는 별도 공고",
        "NICE 개인신용점수(NCB) 595점 ~ 964점",
        "업력 6개월 이상",
        "매출액 기준 충족 (세부 기준 공고문 확인)"
      ],
      benefits: [
        "카드한도 소상공인당 최대 1,000만원",
        "연회비 면제, 최대 6개월 무이자 할부",
        "발급 후 1년간 카드 이용금액의 3% 캐시백 (최대 10만원)",
        "사용기간 1년 (최대 5년 이내 4년 연장 가능)"
      ],
      docs: [
        "지역신용보증재단 보증 신청",
        "IBK기업은행 카드 발급 신청 (2단계 온라인 진행)"
      ],
      caution: "카드 한도 안에서 쓰는 단기 운영자금 대출성 상품입니다. 신용보증 심사를 거쳐 발급 여부가 결정됩니다."
    },
    {
      id: "hope-return-homeplus-2027",
      title: "2027년 희망리턴패키지 재기사업화(재창업) — 홈플러스 피해 소상공인",
      badge: "2027년 사업",
      org: "중소벤처기업부",
      operator: "소상공인시장진흥공단",
      category: "edu",
      amount: null,
      amountLabel: "사업화자금·멘토링 등 지원",
      amountNote: "사전교육·재창업진단·실전교육 후 사업화 단계에서 밀착멘토링·사업화자금·특화 프로그램을 지원합니다. 자금 규모는 공고문 확인.",
      regions: ["전국"],
      industries: ["all"],
      bizforms: ["sole", "corp"],
      revMin: null,
      revMax: null,
      ageMin: null,
      ageMax: null,
      start: "2026-12-09T00:00:00+09:00",
      deadline: "2026-12-23T23:59:59+09:00",
      deadlineNote: "2026-12-23 마감 (마감 시각은 공고문 확인)",
      applyUrl: "https://www.sbiz24.kr/#/pbanc/872",
      applyLabel: "소상공인24 공고·신청 페이지",
      applyNote: "소상공인24 온라인 접수",
      sourceUrl: "https://www.bizinfo.go.kr/sii/siia/selectSIIA200Detail.do?pblancId=PBLN_000000000128336",
      sourceLabel: "기업마당 공고 원문",
      contact: "소진공 통합콜센터 1533-0100 · 소상공인24 1644-5302",
      target: "홈플러스 기업회생절차 개시('25.3.4.) 이후 폐업한 홈플러스 입점 소상공인",
      eligibility: [
        "재창업(폐업 후 신규): 홈플러스 기업회생절차 개시('25.3.4.) 후 폐업하고 공고 마감일까지 사업자등록이 되지 않은 소상공인",
        "창업도약: 홈플러스 기업회생절차 개시 후 폐업하고 재창업한 소상공인",
        "세부 지원대상은 공고문 확인"
      ],
      benefits: [
        "사전교육: 재창업 사업화 방향성 제시·경영 마인드셋 기초교육",
        "재창업진단: 재창업 역량 진단 및 취약점 개선 맞춤형 솔루션",
        "실전교육: 취약분야 개선전략이 우수한 소상공인 대상 특화교육",
        "사업화: 밀착멘토링, 사업화자금, 특화 프로그램"
      ],
      docs: [
        "소상공인24 온라인 접수",
        "제출서류·증빙은 공고문 확인"
      ],
      caution: "홈플러스 입점 후 폐업한 소상공인 대상으로 한정된 공고입니다. 일반 소상공인은 대상이 아닙니다."
    },
    {
      id: "busan-energy-voucher",
      title: "[부산] 소상공인 에너지바우처 (신청기간 연장)",
      badge: "기간 연장 공고",
      org: "부산광역시",
      operator: "부산광역시 직접수행",
      category: "voucher",
      amount: 200000,
      amountLabel: "1인당 동백전 20만원",
      amountNote: "부산 지역화폐 동백전 정책지원금(에너지바우처)으로 지급됩니다. 전기요금·차량연료비 등 지정 사용처에서만 사용 가능합니다.",
      regions: ["부산"],
      industries: ["all"],
      bizforms: ["sole", "corp", "side"],
      revMin: 1,
      revMax: 300000000,
      ageMin: null,
      openedBefore: "2026-08-31",  /* 개업일 2026.8.31. 이전 — 업력은 오늘 날짜로 계산 */
      ageMax: null,
      start: "2026-09-28T09:00:00+09:00",
      deadline: "2026-12-31T23:59:59+09:00",
      deadlineNote: "2026-12-31 마감 · 예산 소진 시 조기 마감될 수 있음",
      applyUrl: null,
      applyLabel: "",
      applyNote: "동백전 앱 → 정책자금 신청 → 부산시 소상공인 에너지바우처 (방문: 시청 1층 민원센터, 12.31.까지)",
      sourceUrl: "https://www.bizinfo.go.kr/sii/siia/selectSIIA200Detail.do?pblancId=PBLN_000000000128377",
      sourceLabel: "기업마당 공고 원문",
      contact: "부산시 소상공인 에너지바우처 민원센터 1551-5301",
      target: "'25년 또는 '26년 연 매출액 0원 초과 3억원 이하 · 부산 소재 · 개업일 2026.8.31. 이전 영업 중 소상공인",
      eligibility: [
        "사업자등록증상 사업장 소재지가 부산광역시 (대표자 주소지 기준 아님)",
        "개업연월일이 2026년 8월 31일 이전 (당일 포함)",
        "신청일 기준 휴업·폐업이 아닌 영업 중 (국세청 신고 기준)",
        "'25년 또는 '26년 연 매출액 0원 초과 ~ 3억원 이하 (국세청 신고 기준)",
        "소상공인 정책자금 융자제외 업종이 아닌 업종",
        "대표자 1인당 1개 사업체만 신청 가능 (법인·개인 무관)"
      ],
      benefits: [
        "소상공인 1인당 동백전 정책지원금 20만원",
        "사용처: 동백전 가맹점 중 에너지바우처 지정 가맹점(주유소·LPG 충전소·가스판매점), 한국전력공사 전기요금",
        "사용기한: 공고문 안내 기준 (연장 공고문 확인)",
        "온라인(동백전 앱) 신청 시 공공마이데이터 동의로 서류 없이 자동 검증"
      ],
      docs: [
        "동백전 앱 정책자금 신청 (온라인 원칙)",
        "공공마이데이터 미동의·매출 확인 불가 시: 사업자등록증명원, 신분증 사본, 부가가치세 과세표준증명원 또는 매출 증빙자료"
      ],
      caution: "대표자 주소지가 아니라 사업자등록증상 사업장 소재지가 부산이어야 합니다. 지급된 동백전은 현금 인출·환급이 되지 않습니다."
    },
    {
      id: "yecheon-2027",
      title: "[경북] 예천군 2027년 소상공인 경영안정 지원사업",
      badge: "2027년 사업",
      org: "경상북도 · 예천군",
      operator: "예천군청 지역경제과",
      category: "digital",
      amount: 15000000,
      amountLabel: "시설개선 최대 1,500만원 · 장비구입 최대 300만원",
      amountNote: "시설개선(인테리어·수리 등)과 장비구입(점포 내 장비교체·포장재 제작 등)을 지원합니다.",
      regions: ["경북"],
      industries: ["all"],
      bizforms: ["sole", "corp", "side"],
      revMin: null,
      revMax: null,
      ageMin: 1,
      ageMax: null,
      start: "2026-12-07T00:00:00+09:00",
      deadline: "2026-12-31T23:59:59+09:00",
      deadlineNote: "2026-12-31 마감 (마감 시각은 공고문 확인)",
      applyUrl: null,
      applyLabel: "",
      applyNote: "예천군청 지역경제과 새마을경제팀 방문 접수",
      sourceUrl: "https://www.bizinfo.go.kr/sii/siia/selectSIIA200Detail.do?pblancId=PBLN_000000000128355",
      sourceLabel: "기업마당 공고 원문",
      contact: "예천군청 지역경제과 새마을경제팀 054-650-6853",
      target: "예천군 관내에 사업장을 두고 해당 사업을 1년 이상 영위 중인 소상공인",
      eligibility: [
        "예천군 관내에 사업장 소재",
        "2026.12.31. 기준 사업자등록증상 개업일로부터 1년 이상 해당 사업 영위",
        "세부 요건은 공고문 확인"
      ],
      benefits: [
        "시설개선: 사업장 건물·시설물 인테리어, 수리 등 (업체당 최대 1,500만원)",
        "장비구입: 영업에 필요한 점포 내 장비교체, 포장재 제작 등 (업체당 최대 300만원)"
      ],
      docs: [
        "신청서 등 서식 (공고문 첨부 양식)",
        "예천군청 지역경제과 새마을경제팀 방문 접수"
      ],
      caution: "예천군 관내 사업장이 대상입니다. 제출 서식과 지급 기준은 공고문을 확인하세요."
    },
    {
      id: "geumsan-2026",
      title: "[충남] 금산군 2026년 소상공인 노후시설 개선 사업",
      badge: "지방보조금",
      org: "충청남도 · 금산군",
      operator: "금산군 산업경제실",
      category: "digital",
      amount: 5000000,
      amountLabel: "총 사업비 50% · 업체당 최대 500만원",
      amountNote: "점포환경개선과 무인결제 키오스크·POS·서빙로봇·업소용 냉장고·냉난방기 등의 시설 교체를 지원합니다.",
      regions: ["충남"],
      industries: ["all"],
      bizforms: ["sole", "corp", "side"],
      revMin: null,
      revMax: null,
      ageMin: null,
      ageMax: null,
      start: "2026-12-17T00:00:00+09:00",
      deadline: "2026-12-24T23:59:59+09:00",
      deadlineNote: "2026-12-24 마감 (마감 시각은 공고문 확인)",
      applyUrl: null,
      applyLabel: "",
      applyNote: "금산군 산업경제실 경제정책팀 방문 접수",
      sourceUrl: "https://www.bizinfo.go.kr/sii/siia/selectSIIA200Detail.do?pblancId=PBLN_000000000128459",
      sourceLabel: "기업마당 공고 원문",
      contact: "금산군 산업경제실 경제정책팀 041-750-3012",
      target: "금산군 관내 소상공인",
      eligibility: [
        "금산군 관내 소상공인",
        "세부 대상·제외 기준은 공고문 확인"
      ],
      benefits: [
        "총 사업비의 50%, 업체당 최대 500만원 지원",
        "점포환경개선: 옥외간판 교체, 내부 인테리어 개선, 시설 교체",
        "기타: 무인결제 키오스크, POS 시스템, 서빙로봇, 업소용 냉장고, 냉·난방기 등"
      ],
      docs: [
        "신청서 및 관련 서식 (공고문 첨부, 사업자 대표 서명·날인 필수)",
        "금산군 산업경제실 경제정책팀 방문 접수"
      ],
      caution: "마감이 가까운 공고입니다(2026-12-24). 지방보조금 사업으로 세부 기준은 공고문 원문을 확인하세요."
    },
    {
      id: "suncheon-ai-saas",
      title: "[광주·전남] 순천시 AI 맞춤형 비즈니스 솔루션 보급사업",
      badge: "지원규모 50개소 내외",
      org: "전남광주통합특별시 · 순천시",
      operator: "순천시 소상공인원스톱지원센터",
      category: "digital",
      amount: 300000,
      amountLabel: "사업장당 최대 30만원 (SaaS 구독료 공급가액 100%)",
      amountNote: "경영지원 소프트웨어(SaaS) 1년 구독료의 공급가액 100%를 최대 30만원까지 지원. 부가가치세와 한도 초과 금액은 신청인 부담.",
      regions: ["광주전남"],
      industries: ["all"],
      bizforms: ["sole", "corp", "side"],
      revMin: null,
      revMax: null,
      ageMin: null,
      ageMax: null,
      start: "2026-12-09T00:00:00+09:00",
      deadline: "2026-12-31T23:59:59+09:00",
      deadlineNote: "예산 소진시까지 (공고문상 2026-12-31.까지)",
      applyUrl: null,
      applyLabel: "",
      applyNote: "순천시 소상공인 원스톱지원센터 방문 또는 이메일(skskchoi@hanmail.net)",
      sourceUrl: "https://www.bizinfo.go.kr/sii/siia/selectSIIA200Detail.do?pblancId=PBLN_000000000128290",
      sourceLabel: "기업마당 공고 원문",
      contact: "순천시 소상공인원스톱지원센터 061-752-8590~8591 · 순천시 경제진흥과 061-749-5736",
      target: "순천시에 사업장을 두고 신청일 현재 정상 영업 중인 소상공인",
      eligibility: [
        "「소상공인기본법」 제2조에 따른 소상공인으로 순천시에 사업장 소재",
        "신청일 현재 정상 영업 중인 사업자",
        "소상공인 정책자금 융자제외 업종 제외",
        "최근 3년(2024~2026년) 스마트상점 기술보급사업 S/W형 지원을 받은 소상공인 제외",
        "우선선정: 2026년 소상공인 스마트 BIZ-아카데미 교육 신청자"
      ],
      benefits: [
        "경영지원 소프트웨어(SaaS) 1년 구독료 공급가액 100%, 사업장당 최대 30만원",
        "지원기술: 고객 문의 자동응답, AI 리뷰 분석·답변, 온라인 매장 정보·홍보 관리, 매출·재고 관리 등",
        "소상공인시장진흥공단 스마트상점 홈페이지 기술현황 참고"
      ],
      docs: [
        "참여신청서, 참여확약서, 개인신용정보 수집·이용 동의서",
        "견적서 (제품명·구독기간·공급가액·부가가치세 구분)",
        "사업자등록증명원 또는 사업자등록증",
        "매출액 증명서류 (부가가치세 과세표준증명원 등 · 2026년 개업 시 생략)"
      ],
      caution: "사업비 전액을 먼저 지출한 뒤 증빙서류를 제출하면 현장 확인 후 지원금이 지급됩니다. 도입 후 1년 의무 사용(위반 시 환수)."
    },
    {
      id: "gb-saengsang-insurance",
      title: "[경북] 소상공인 상생보험(대출안심보험) 지원사업",
      badge: "보험료 무상 지원",
      org: "경상북도",
      operator: "경상북도경제진흥원",
      category: "voucher",
      amount: null,
      amountLabel: "보험료 전액 무상 지원",
      amountNote: "가입 시점 대출잔액에 따라 차등 지원합니다. (대출잔액 500만원 이상~1,000만원 미만 / 1,000만원 이상)",
      regions: ["경북"],
      industries: ["all"],
      bizforms: ["sole", "corp", "side"],
      revMin: null,
      revMax: null,
      ageMin: null,
      ageMax: null,
      start: null,
      deadline: null,
      deadlineNote: "예산 소진시까지",
      applyUrl: null,
      applyLabel: "",
      applyNote: "공고문 내 QR·온라인 개인(신용)정보 제공 동의 작성",
      sourceUrl: "https://www.bizinfo.go.kr/sii/siia/selectSIIA200Detail.do?pblancId=PBLN_000000000128280",
      sourceLabel: "기업마당 공고 원문",
      contact: "소상공인 상담센터 1800-8730 · 한화생명 고객센터 1588-6363",
      target: "경북신용보증재단 2025년 대출상품(도·시·군 특례보증)을 500만원 이상 이용 중인 20~65세 경북 소상공인",
      eligibility: [
        "경북신용보증재단 2025년 대출상품(경상북도 특례보증, 시·군 특례보증)을 500만원 이상 이용 중",
        "경북에 소재한 20~65세 소상공인",
        "제3자 정보제공동의서 및 가입동의서(계약 전 알릴의무사항) 제출"
      ],
      benefits: [
        "상생보험(대출안심보험) 보험료 전액 무상 지원",
        "가입 시점 대출잔액에 따라 차등 지원"
      ],
      docs: [
        "개인(신용)정보 제공 동의 링크(공고문 QR) 작성",
        "제3자 정보제공동의서 및 가입동의서 제출"
      ],
      caution: "2025년 경북신용보증재단 특례보증을 이용 중인 소상공인이 대상입니다."
    },
    {
      id: "gwangsan-card-fee",
      title: "[광주·전남] 광산구 임차 소상공인 카드수수료 지원사업",
      badge: "2026년 상시",
      org: "전남광주통합특별시 · 광산구",
      operator: "광산구 시민경제과",
      category: "voucher",
      amount: 300000,
      amountLabel: "2025년 카드매출액의 0.4% · 최대 30만원",
      amountNote: "2025년도 카드매출액의 0.4%를 최대 30만원까지 지원합니다.",
      regions: ["광주전남"],
      industries: ["all"],
      bizforms: ["sole", "corp", "side"],
      revMin: 1,
      revMax: 200000000,
      ageMin: null,
      ageMax: null,
      start: "2026-03-03T00:00:00+09:00",
      deadline: "2026-12-31T23:59:59+09:00",
      deadlineNote: "2026-12-31 마감",
      applyUrl: null,
      applyLabel: "",
      applyNote: "광산구청 3층 시민경제과 방문 또는 이메일(simin1@korea.kr)",
      sourceUrl: "https://www.bizinfo.go.kr/sii/siia/selectSIIA200Detail.do?pblancId=PBLN_000000000128272",
      sourceLabel: "기업마당 공고 원문",
      contact: "광산구 시민경제과 소상공인지원팀 062-960-4882",
      target: "2025년 연매출액(부가세 포함) 2억원 이하인 광산구 임차 소상공인",
      eligibility: [
        "광산구에서 임차하여 사업 중인 소상공인",
        "2025년 연매출액(부가가치세 포함) 2억원 이하"
      ],
      benefits: [
        "2025년도 카드매출액의 0.4% 지원 (최대 30만원)"
      ],
      docs: [
        "신청서 등 (공고문 첨부 양식)",
        "광산구청 3층 시민경제과 방문 또는 이메일 접수"
      ],
      caution: "임차 소상공인 대상이며, 2025년 카드매출액 기준으로 산정합니다."
    },
    {
      id: "seogwipo-birth",
      title: "[제주] 서귀포시 1인 여성 소상공인 출산급여 지원사업",
      badge: "2026년 상시",
      org: "제주특별자치도 · 서귀포시",
      operator: "서귀포시 경제일자리과",
      category: "voucher",
      amount: 900000,
      amountLabel: "월 30만원 × 3개월 · 최대 90만원",
      amountNote: "소상공인 출산 후 소득 단절에 대한 생계지원금을 월 한도 30만원 내 3개월간 지급합니다.",
      regions: ["제주"],
      industries: ["all"],
      bizforms: ["sole", "side"],
      revMin: null,
      revMax: null,
      ageMin: 0.5,
      ageMax: null,
      start: null,
      deadline: null,
      until: "2026-12-31T23:59:59+09:00",  /* 당해연도(2026년) 사업 — 연말이 지나면 마감으로 표시 */
      deadlineNote: "예산 소진시까지",
      applyUrl: null,
      applyLabel: "",
      applyNote: "주민등록 주소지 읍면사무소·동주민센터 방문 접수",
      sourceUrl: "https://www.bizinfo.go.kr/sii/siia/selectSIIA200Detail.do?pblancId=PBLN_000000000128268",
      sourceLabel: "기업마당 공고 원문",
      contact: "서귀포시 경제일자리과 064-760-3213",
      target: "당해연도 출산한 1인 여성 소상공인 (고용보험 미적용, 제주도 내 사업장 6개월 이상 운영 등)",
      eligibility: [
        "당해연도 출산한 1인 여성 소상공인",
        "고용보험 미적용",
        "제주도 내 사업장을 두고 6개월 이상 사업 운영",
        "출생 자녀 제주도 내 출생 등록",
        "전년도 매출액 1,200만원 이상 또는 최근 3개월 매출 발생"
      ],
      benefits: [
        "월 한도 30만원 내 3개월간 지급, 총 90만원 한도",
        "2025년 12월 출산 또는 2025년 1~11월 출산 후 고용보험 미적용자 출산급여 수급자는 2월 27일까지 한시적 지원 허용"
      ],
      docs: [
        "신청서 등 (공고문 확인)",
        "주민등록 주소지 읍면사무소·동주민센터 방문 접수"
      ],
      caution: "여러 요건(고용보험 미적용, 제주도 내 사업장 6개월 이상, 매출 요건 등)을 모두 충족해야 합니다."
    },
    {
      id: "yeongjong-guarantee",
      title: "[인천] 영종구 소상공인 특례보증 지원사업",
      badge: "이차보전 2.5% · 3년",
      org: "인천광역시 · 영종구",
      operator: "인천신용보증재단 영종출장소",
      category: "loan",
      amount: 30000000,
      amountLabel: "시설개선 3천만원 · 경영자금 2천만원 이내",
      amountNote: "특례보증 기반 융자(대출)입니다. 區에서 최초 3년간 2.5% 이차보전, 5년(1년 거치 4년 균등분할 상환), 금리는 개인신용도에 따라 다릅니다.",
      regions: ["인천"],
      industries: ["all"],
      bizforms: ["sole", "corp", "side"],
      revMin: null,
      revMax: null,
      ageMin: null,
      ageMax: null,
      start: null,
      deadline: null,
      deadlineNote: "예산 소진시까지",
      applyUrl: null,
      applyLabel: "",
      applyNote: "인천신용보증재단 영종출장소 사전 상담 후 방문 또는 '보증드림' 앱 신청",
      sourceUrl: "https://www.bizinfo.go.kr/sii/siia/selectSIIA200Detail.do?pblancId=PBLN_000000000128129",
      sourceLabel: "기업마당 공고 원문",
      contact: "인천신용보증재단 영종출장소 032-746-8068 · 영종구청 경제지원과 032-760-7363",
      target: "인천광역시 영종구에 사업장을 운영하는 소상공인",
      eligibility: [
        "인천광역시 영종구 소재 사업장을 운영하는 소상공인 (「소상공인기본법」 제2조)"
      ],
      benefits: [
        "시설개선자금 3천만원 이내 · 경영자금 2천만원 이내",
        "區 2.5% 이차보전 (최초 3년간)",
        "지원기간 5년 (1년 거치 4년 균등분할 상환)"
      ],
      docs: [
        "인천신용보증재단 영종출장소 사전 상담 후 구비서류 지참 방문 또는 '보증드림' 앱 신청",
        "구비서류는 공고문 확인"
      ],
      caution: "특례보증 기반 대출(융자)입니다. 상환 의무가 있으며 신용 심사를 거칩니다."
    },
    {
      id: "gwangmyeong-sangwon",
      title: "[경기] 광명시 상권친화형 도시조성 지원사업 (소상공인 분야)",
      badge: "변경공고 · 2026.12.15",
      org: "경기도 · 광명시",
      operator: "광명시 일자리경제과 · 광명시자영업지원센터",
      category: "edu",
      amount: null,
      amountLabel: "세부사업별 상이",
      amountNote: "핵점포 육성(광명노포), 메뉴개발 지원, 장인대학 2기 운영, 찾아가는 온라인 마케팅 지원으로 구성됩니다.",
      regions: ["경기"],
      industries: ["food", "retail", "svc"],
      bizforms: ["sole", "corp", "side", "pre"],
      revMin: null,
      revMax: null,
      ageMin: null,
      ageMax: null,
      start: null,
      deadline: null,
      deadlineNote: "세부사업별 상이 (공고문 확인)",
      applyUrl: null,
      applyLabel: "",
      applyNote: "광명시청 일자리경제과 소상공인지원팀 방문 또는 이메일(hyojj0902@korea.kr)",
      sourceUrl: "https://www.bizinfo.go.kr/sii/siia/selectSIIA200Detail.do?pblancId=PBLN_000000000128395",
      sourceLabel: "기업마당 공고 원문",
      contact: "광명시자영업지원센터 02-2680-6865 (핵점포) · 02-2680-6717 (메뉴개발·장인대학·온라인 마케팅)",
      target: "광명시 관내 소상공인, 예비창업자 등 (사업별 지원대상 상이)",
      eligibility: [
        "광명시 관내 소상공인, 예비창업자 등",
        "사업별 지원대상이 다르므로 공고문 확인"
      ],
      benefits: [
        "핵점포 육성사업(광명노포): 브랜드화, 환경개선",
        "메뉴개발 지원사업: 특화메뉴 개발, 기존 레시피 보완 등 메뉴 개발 컨설팅",
        "장인대학 2기 운영: 맞춤형 이론·실습 교육, 컨설팅",
        "찾아가는 온라인 마케팅: 상인회 성장·홍보에 필요한 자율사업"
      ],
      docs: [
        "제출서식 (경기도 상권친화형 도시조성 제출서식 · 공고문 첨부)",
        "광명시청 일자리경제과 소상공인지원팀 방문 또는 이메일 접수"
      ],
      caution: "세부사업별 신청 기간·자격이 다릅니다. 이메일 접수 시 메일 제목과 파일명을 '사업명_이름'으로 해야 합니다."
    },
    {
      id: "hwaseong-dongtan",
      title: "[경기] 화성시 동탄 소공인복합지원센터 인프라 지원사업 (장비·시설)",
      badge: "제조 소공인",
      org: "경기도 · 화성시",
      operator: "화성산업진흥원",
      category: "digital",
      amount: null,
      amountLabel: "센터 장비·공용시설 사용 지원",
      amountNote: "동탄 소공인복합지원센터 보유 장비 및 공용시설 이용을 지원합니다. 세부 지원내용은 공고문 확인.",
      regions: ["경기"],
      industries: ["mfg"],
      bizforms: ["sole", "corp", "side"],
      revMin: null,
      revMax: null,
      ageMin: null,
      ageMax: null,
      start: "2026-02-02T00:00:00+09:00",
      deadline: "2026-12-31T23:59:59+09:00",
      deadlineNote: "2026-12-31 마감",
      applyUrl: "https://platform.hsbiz.or.kr/business/detail/N/1101",
      applyLabel: "화성산업진흥원 신청 페이지",
      applyNote: "화성산업진흥원 온라인 접수",
      sourceUrl: "https://www.bizinfo.go.kr/sii/siia/selectSIIA200Detail.do?pblancId=PBLN_000000000118912",
      sourceLabel: "기업마당 공고 원문",
      contact: "화성산업진흥원 031-377-2093 · 031-377-2092 · 031-377-3928",
      target: "화성시 소재 도시형 소공인 (제조업 · 상시근로자 10인 미만)",
      eligibility: [
        "「도시형소공인 지원에 관한 특별법」에 따른 도시형 소공인",
        "상시 근로자 수 10인 미만의 소상공인 + 한국표준산업분류 중분류 '제조업'이 주된 사업",
        "화성시 소공인 집적지구(화성시 전역) 주요 업종 영위",
        "화성시 내 본사·공장·연구소 소재"
      ],
      benefits: [
        "동탄 소공인복합지원센터 장비 사용 및 공용시설 사용 지원",
        "전자파적합성·신호계측 장비, 스마트팩토리·부품신뢰성 장비, 검사분석장비·클린룸 등"
      ],
      docs: [
        "화성산업진흥원 온라인 접수",
        "제출서류는 공고문 확인"
      ],
      caution: "제조업을 주된 사업으로 하는 도시형 소공인만 대상입니다."
    },
    {
      id: "pocheon-furniture",
      title: "[경기] 포천시 소공인가구지원센터 운영 지원사업",
      badge: "가구제조 소공인",
      org: "경기도 · 포천시",
      operator: "경기대진테크노파크",
      category: "digital",
      amount: null,
      amountLabel: "장비·공동작업장·스튜디오 활용 지원",
      amountNote: "원목가공장비 및 공동작업장 활용, 촬영 스튜디오 활용, 공동장비활용 임가공 제작, 사업화 시작품 제작 등을 지원합니다.",
      regions: ["경기"],
      industries: ["mfg"],
      bizforms: ["sole", "corp", "side"],
      revMin: null,
      revMax: null,
      ageMin: null,
      ageMax: null,
      start: "2026-01-06T00:00:00+09:00",
      deadline: "2026-12-31T23:59:59+09:00",
      deadlineNote: "2026-12-31 마감",
      applyUrl: null,
      applyLabel: "",
      applyNote: "포천시소공인가구지원센터(2층) 방문 또는 이메일(pfsc@gdtp.or.kr)·팩스 접수",
      sourceUrl: "https://www.bizinfo.go.kr/sii/siia/selectSIIA200Detail.do?pblancId=PBLN_000000000117167",
      sourceLabel: "기업마당 공고 원문",
      contact: "경기대진테크노파크 소공인지원팀 031-539-5153",
      target: "포천시 소재 가구제조업 소공인 (상시근로자 수 10인 미만)",
      eligibility: [
        "포천시 소재 가구제조업 소공인",
        "상시근로자 수 10인 미만"
      ],
      benefits: [
        "원목가공장비 및 공동작업장 활용",
        "촬영 스튜디오 활용, 공동장비활용 임가공 제작",
        "소공인 사업화 시작품 제작 등 지원"
      ],
      docs: [
        "신청서 등 (공고문 확인)",
        "방문·이메일(pfsc@gdtp.or.kr)·팩스(031-541-5075) 접수"
      ],
      caution: "포천시 소재 가구제조업 소공인 대상입니다."
    },
    {
      id: "jongno-livecommerce",
      title: "[서울] 종로구 소상공인 라이브커머스 지원사업",
      badge: "재공고",
      org: "서울특별시 · 종로구",
      operator: "종로구청 지역경제과",
      category: "digital",
      amount: null,
      amountLabel: "업체별 1회 · 60분 이내 라이브커머스 지원",
      amountNote: "쇼호스트 섭외, 방송장비·촬영팀 지원, 방송 송출 등 라이브커머스 진행 일체와 사전교육·상품기획·컨설팅·제품 홍보물 제작을 지원합니다.",
      regions: ["서울"],
      industries: ["food", "retail", "svc"],
      bizforms: ["sole", "corp", "side"],
      revMin: null,
      revMax: null,
      ageMin: null,
      ageMax: null,
      start: "2026-08-12T00:00:00+09:00",
      deadline: "2026-12-31T23:59:59+09:00",
      deadlineNote: "2026-12-31 마감",
      applyUrl: null,
      applyLabel: "",
      applyNote: "종로구청 지역경제과 소상공인지원팀 방문 또는 이메일(lje0215@mail.jongno.go.kr)",
      sourceUrl: "https://www.bizinfo.go.kr/sii/siia/selectSIIA200Detail.do?pblancId=PBLN_000000000125511",
      sourceLabel: "기업마당 공고 원문",
      contact: "종로구청 지역경제과 소상공인지원팀 02-2148-2252",
      target: "라이브커머스 참여를 희망하는 종로구 소상공인",
      eligibility: [
        "종로구 소상공인",
        "소상공인 정책자금 융자제외 업종 제외 (공고문 붙임 참고)"
      ],
      benefits: [
        "라이브커머스 진행 일체 (업체별 1회, 60분 이내)",
        "쇼호스트 섭외, 방송장비·촬영팀 지원, 방송 송출",
        "사전교육, 상품기획·컨설팅, 제품 홍보물 제작"
      ],
      docs: [
        "참여신청서 등 (공고문 첨부 서식)",
        "종로구청 지역경제과 소상공인지원팀 방문 또는 이메일 접수"
      ],
      caution: "재공고 기준입니다. 업체별 1회 지원으로 한정됩니다."
    },
    {
      id: "sodam-square-jeonju",
      title: "2026 디지털커머스 전문기관(소담스퀘어 in 전주) 소상공인 지원 프로그램",
      badge: "2026년 상시",
      org: "중소벤처기업부",
      operator: "전주정보문화산업진흥원",
      category: "edu",
      amount: null,
      amountLabel: "교육·컨설팅·제작 지원 (무료 프로그램)",
      amountNote: "준비참여단계·실행판매단계·라이브커머스로 나누어 교육, 컨설팅, 제작, 입점을 지원합니다.",
      regions: ["전북"],
      industries: ["food", "retail", "mfg", "svc"],
      bizforms: ["sole", "corp", "side"],
      revMin: null,
      revMax: null,
      ageMin: null,
      ageMax: null,
      start: "2026-04-29T00:00:00+09:00",
      deadline: "2026-12-31T23:59:59+09:00",
      deadlineNote: "2026-12-31 마감",
      applyUrl: "https://fanfandaero.kr/portal/v2/preSprtBizPbancDetail.do?sprtBizCd=202603010500&sprtBizTrgtYn=Y&groupNo=",
      applyLabel: "판판대로 신청 페이지",
      applyNote: "판판대로 온라인 접수",
      sourceUrl: "https://www.bizinfo.go.kr/sii/siia/selectSIIA200Detail.do?pblancId=PBLN_000000000121478",
      sourceLabel: "기업마당 공고 원문",
      contact: "소담스퀘어 전주 063-281-4149",
      target: "디지털 전환이 필요한 소상공인 (소담스퀘어 전주 운영)",
      eligibility: [
        "디지털 전환이 필요한 소상공인",
        "지역·세부 자격은 공고문 확인"
      ],
      benefits: [
        "준비참여단계: AI 마케팅 콘텐츠 제작 교육, 숏폼 제작 실습, 라이브커머스 운영 교육, 1:1 컨설팅",
        "실행판매단계: 제품 상세페이지 제작, 온라인 플랫폼 입점, 맞춤형 홍보영상 제작",
        "라이브커머스: 소담스퀘어 스튜디오, 전주 맛배달 입점 연계, 지역 행사 연계"
      ],
      docs: [
        "판판대로 온라인 접수",
        "신청서 (공고문 첨부 양식)"
      ],
      caution: "소담스퀘어 전주에서 운영하는 지역 프로그램입니다. 세부 일정은 공고문을 확인하세요."
    },
    {
      id: "daejeon-market-consulting",
      title: "[대전] 소상공인 상권분석 경영컨설팅 지원사업 (하반기)",
      badge: "예비창업자도 신청 가능",
      org: "대전광역시",
      operator: "대전신용보증재단",
      category: "edu",
      amount: null,
      amountLabel: "전문가 1:1 상권분석 컨설팅 (무료)",
      amountNote: "상권 규모·경쟁 강도·접근성·유동인구 평가, 업종별 매출 추정, 공실률·과밀도 위험요인 분석을 1:1로 제공합니다.",
      regions: ["대전"],
      industries: ["food", "retail", "svc", "mfg"],
      bizforms: ["sole", "corp", "side", "pre"],
      revMin: null,
      revMax: null,
      ageMin: null,
      ageMax: null,
      start: null,
      deadline: "2026-12-31T23:59:59+09:00",
      deadlineNote: "예산 소진시까지 · 선착순 (공고문상 2026.12.31.까지)",
      applyUrl: "https://8989.daejeon.go.kr/",
      applyLabel: "대전 소상공인 상권분석 서비스",
      applyNote: "대전 소상공인 상권분석 서비스 회원가입 후 온라인 신청",
      sourceUrl: "https://www.bizinfo.go.kr/sii/siia/selectSIIA200Detail.do?pblancId=PBLN_000000000126263",
      sourceLabel: "기업마당 공고 원문",
      contact: "대전신용보증재단 고객지원부 042-380-3942, 3946",
      target: "대전광역시 소상공인 또는 대전광역시에 주민등록상 거주 중인 예비창업자 (모집 19명 내외)",
      eligibility: [
        "소상공인: 대전광역시 내 사업장을 운영 중인 자 (11명)",
        "예비창업자: 대전광역시에 주민등록상 거주 중인 자 (8명)",
        "음식업·도소매업·서비스업·제조업 등 생활밀접업종 (무점포·비접객 업종 제외)",
        "소상공인 정책자금 지원제외 업종, 비영리 개인사업자·법인·단체·조합 제외"
      ],
      benefits: [
        "분야별 전문가 1:1 상담·컨설팅 (2시간 이상)",
        "상권 규모·성장성·경쟁 강도 진단, 접근성·가시성·유동인구 평가",
        "업종별 매출 추정 시뮬레이션, 과밀도·공실률·소비 축소 등 위험요인 분석"
      ],
      docs: [
        "신청서, 개인정보 수집·이용·제공 동의서",
        "소상공인: 사업자등록증, 소상공인 확인서(유효기간 내)",
        "예비창업자: 주민등록등본(대전광역시 전입)"
      ],
      caution: "선착순 모집입니다. 컨설팅에는 사업자등록증상 대표자가 필수로 참여해야 합니다."
    },
    {
      id: "ansan-guarantee",
      title: "[경기] 안산시 소상공인 특례보증 추가 지원",
      badge: "추가 지원 계획",
      org: "경기도 · 안산시",
      operator: "경기신용보증재단 안산지점",
      category: "loan",
      amount: 50000000,
      amountLabel: "업체당 최대 5,000만원 이내",
      amountNote: "특례보증 기반 융자(대출)입니다. 상환 의무가 있으며 심사를 거쳐 지원 여부가 결정됩니다.",
      regions: ["경기"],
      industries: ["all"],
      bizforms: ["sole", "corp", "side"],
      revMin: null,
      revMax: null,
      ageMin: null,
      ageMax: null,
      start: null,
      deadline: null,
      deadlineNote: "예산 소진시까지",
      applyUrl: null,
      applyLabel: "",
      applyNote: "경기신용보증재단 안산지점 접수",
      sourceUrl: "https://www.bizinfo.go.kr/sii/siia/selectSIIA200Detail.do?pblancId=PBLN_000000000126944",
      sourceLabel: "기업마당 공고 원문",
      contact: "경기신용보증재단 안산지점 031-690-4303~4305",
      target: "안산시 관내 소재 소상공인",
      eligibility: [
        "안산시 관내 소재 소상공인"
      ],
      benefits: [
        "1개 업체당 최대 50백만원 이내 특례보증 지원"
      ],
      docs: [
        "경기신용보증재단 안산지점 접수",
        "구비서류는 공고문 확인"
      ],
      caution: "특례보증 기반 대출(융자)입니다. 무상 지원금이 아닙니다."
    },
    {
      id: "kosaf-dorm-2027",
      title: "2027년 한국장학재단 창업기숙사 입주생 모집",
      badge: "K-Startup · 195명",
      org: "한국장학재단",
      operator: "한국장학재단 청년창업지원실",
      category: "edu",
      amount: null,
      amountLabel: "입주비용 무상 · 주거+창업공간 1년",
      amountNote: "서울·부산·대구·광주·대전 5개 권역 총 195명. 입주기간 2027.2.~2028.1. 주거공간과 창업공간을 무상으로 제공합니다.",
      regions: ["전국"],
      industries: ["pre"],
      bizforms: ["pre", "sole"],
      revMin: null,
      revMax: null,
      ageMin: null,
      ageMax: null,
      start: "2026-11-27T09:00:00+09:00",
      deadline: "2026-12-22T18:00:00+09:00",
      deadlineNote: "2026-12-22(화) 18시까지",
      applyUrl: "https://www.k-startup.go.kr/web/contents/bizpbanc-ongoing.do?schM=view&pbancSn=179908",
      applyLabel: "K-Startup 공고·접수 페이지",
      applyNote: "K-Startup 온라인 접수",
      sourceUrl: "https://www.k-startup.go.kr/web/contents/bizpbanc-ongoing.do?schM=view&pbancSn=179908",
      sourceLabel: "K-Startup 공고 원문",
      contact: "한국장학재단 창업기숙사 문의 1599-2290",
      target: "국내 소재 대학(원) 입학 예정 또는 재적 중인 만 39세 이하 청년 (창업 관심자 또는 기창업자)",
      eligibility: [
        "대한민국 국적을 소지하고 국내 소재 대학(원)에 입학 예정 또는 재적 중인 대학(원)생",
        "창업에 관심이 있거나 이미 창업을 한 만 39세 이하 청년",
        "2027년 2월 졸업(예정)자, 1987년 1월 1일 이전 출생자(2027년 1월 1일 기준 만 40세 이상) 제외",
        "입주 시점 기준 학적 상태가 재적으로 증명되는 경우에만 입주 가능"
      ],
      benefits: [
        "주거공간(사생실·세탁실·공용주방) + 창업공간(임대형 사무실·세미나실·멘토링실) 무상 제공",
        "소그룹 창업자문 프로그램(7개월), 창업특강, 선후배 네트워킹",
        "창업경진대회 (총 상금 5,000만원 규모)",
        "글로벌 스타트업 캠프(싱가포르 SWITCH 참관 등), PoC·시제품 제작·판로지원·언론보도 연계"
      ],
      docs: [
        "입주신청서 및 사업계획서 (한국장학재단 창업기숙사 공고문 양식)",
        "학적증명서",
        "사업자등록증 (기창업자의 경우)"
      ],
      caution: "1차 서면심사(사업계획서) → 2차 대면심사 순으로 선정합니다. 입주비용은 무상입니다."
    },
    {
      id: "yangcheon-gonggongo-2027",
      title: "2027년 양천공공오(공공형 공유오피스) 입주기업 모집",
      badge: "변경공고 · 모집 3개 기업",
      org: "서울특별시 양천구",
      operator: "양천구청 일자리경제과",
      category: "edu",
      paid: true,
      amount: null,
      amountLabel: "독립 입주공간 제공 (유료)",
      amountNote: "월 임대료(부가세 별도): 3인실 238,200원 · 6인실 494,900원 · 8인실 563,990원. 관리비 별도.",
      regions: ["서울"],
      industries: ["all"],
      bizforms: ["sole", "corp"],
      revMin: null,
      revMax: null,
      ageMin: null,
      ageMax: null,
      start: "2026-11-26T09:00:00+09:00",
      deadline: "2026-12-21T18:00:00+09:00",
      deadlineNote: "2026-12-21(월) 18시까지",
      applyUrl: "https://www.yangcheon.go.kr/site/yangcheon/ex/seol/seolContentDeailView.do?not_ancmt_mgt_no=48791",
      applyLabel: "양천구청 변경 공고 페이지",
      applyNote: "신청서류 작성 후 이메일 제출 (hmhmh2@yangcheon.go.kr)",
      sourceUrl: "https://www.yangcheon.go.kr/site/yangcheon/ex/seol/seolContentDeailView.do?not_ancmt_mgt_no=48791",
      sourceLabel: "양천구청 고시공고 원문",
      contact: "양천구청 일자리경제과 02-2620-4806",
      target: "공고일('26.11.26.) 기준 사업자등록이 완료된 기업으로, 2개월 이내 본점 주소를 양천공공오로 이전할 수 있는 기업",
      eligibility: [
        "공고일(2026.11.26.) 기준 사업자등록이 완료된 기업",
        "입주 확정 시 공유오피스 계약 후 2개월 이내 사업자등록증 본점 주소를 양천공공오로 이전할 수 있는 기업",
        "예비창업자는 신청할 수 없음 (사업자등록 완료 기업 대상)"
      ],
      benefits: [
        "양천구 목동 515-5 지상 2~4층 공유오피스 (총 22개 호실 중 3개 호실 모집)",
        "모집 호실: 3인실 1개, 6인실 1개, 8인실 1개 (변경 공고 기준)",
        "2층 라운지, 카페테리어, 집중업무공간, 회의실, 우편실 등 편의시설"
      ],
      docs: [
        "신청서류 작성 후 이메일 제출 (hmhmh2@yangcheon.go.kr)",
        "제출서식은 양천구청 고시공고 첨부파일 확인"
      ],
      caution: "임대료가 있는 유료 공간입니다. 1차 서면평가 → 2차 대면심사를 거쳐 선정합니다."
    }
  ]
};
