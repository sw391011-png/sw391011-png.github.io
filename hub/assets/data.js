/* 카탈로그 — 2026-12-08 기준 실제 배포된 서비스
   · id     : 서비스 키. 주소는 기본적으로 base + '/' + id + '/', 방문 집계도 이 값을 씁니다.
   · url    : 기본 규칙과 다른 페이지일 때 직접 지정 (예: 통합랭킹)
   · visit  : 방문 집계 site 값이 id와 다를 때 지정 (같은 사이트의 하위 페이지)
   · gh     : GitHub 폴더 이름이 id와 다를 때 지정 */
window.HUB_CATALOG = {
  updated: "2026-12-21",
  base: "https://sw391011-png.github.io",
  repos: {
    root: "https://github.com/sw391011-png/sw391011-png.github.io",
    terms: "https://github.com/sw391011-png/terms-watch",
    life: "https://github.com/sw391011-png/life-tools-kr"
  },
  blogs: {
    yu:   { name: "티스토리 유정블로그", url: "https://solve-anything.tistory.com/" },
    elec: { name: "티스토리 전기전기전기", url: "https://eeelect.tistory.com/" },
    nv:   { name: "네이버 홈즈의 생활경제 노트", url: "https://blog.naver.com/orachacha_/" }
  },
  services: [
    /* ── 금융·계산 ── */
    { id:"money", name:"돈샘체크", desc:"통신비·구독·배달·카드 연회비 절약액과 36개월 본전 그래프", cat:"fin", repo:"root", ads:true, auto:null, blog:null, added:"2026-11-30", updated:"2026-11-30" },
    { id:"kwh", name:"겨울 전기요금 계산기", desc:"한전 주택용 누진제로 난방 시 전기요금이 얼마나 오르는지 계산", cat:"fin", repo:"root", ads:true, auto:null, blog:null, added:"2026-12-06", updated:"2026-12-06" },
    { id:"heating-bill", name:"겨울 전기요금·난방비 계산기", desc:"온풍기·전기장판·라디에이터 사용 시간으로 예상 전기요금과 기기별 절약액 계산 (2026 누진제)", cat:"fin", repo:"root", ads:true, auto:null, blog:null, added:"2026-12-17", updated:"2026-12-17" },
    { id:"carcost", name:"카체크", desc:"내 차 실구매가·월 유지비 계산기 (2026 세법 기준)", cat:"fin", repo:"root", ads:true, auto:null, blog:null, added:"2026-12-06", updated:"2026-12-06" },
    { id:"car-cost", name:"중고차 월 실부담 계산기", desc:"취득세 7%·자동차세·보험·기름값·할부를 합쳐 월 실부담과 월급 대비 부담률 계산", cat:"fin", repo:"root", ads:true, auto:null, blog:null, added:"2026-12-17", updated:"2026-12-17" },
    { id:"jeonse", name:"집체크", desc:"전세·월세 비교와 계약 안전 체크", cat:"fin", repo:"root", ads:true, auto:null, blog:null, added:"2026-12-05", updated:"2026-12-05" },
    { id:"yearend", name:"13월의 월급", desc:"연말정산 역전 계산기 — 12월에 더 돌려받는 법", cat:"fin", repo:"root", ads:true, auto:null, blog:null, added:"2026-12-05", updated:"2026-12-05" },
    { id:"job-benefit", name:"실업급여 계산기", desc:"2027·2026 기준 1일 구직급여·지급일수·총액 계산", cat:"fin", repo:"root", ads:true, auto:null, blog:null, added:"2026-12-06", updated:"2026-12-06" },
    { id:"loan-interest", name:"대출이자 계산기", desc:"4가지 상환방식 비교 · 중도상환·금리변동·수수료 · DSR 한도", cat:"fin", repo:"root", ads:true, auto:null, blog:{ kind:"yu", url:"https://solve-anything.tistory.com/entry/compare-loan-interest-payment-methods" }, added:"2026-12-06", updated:"2026-12-20" },
    { id:"nbbang", name:"딱정산", desc:"1차·2차·중간합류 모임 N빵 정산기", cat:"fin", repo:"root", ads:true, auto:null, blog:null, added:"2026-12-06", updated:"2026-12-06" },
    { id:"cheongyak", name:"청약 계산기", desc:"가점 84점·특공 5종·정책대출 4종·예치금 한 번에 (무주택 기산일 자동)", cat:"fin", repo:"root", ads:true, auto:null, blog:null, added:"2026-12-09", updated:"2026-12-09" },
    { id:"percent", name:"상위 몇 %?", desc:"전국민 평균과 내 위치를 비교하는 판독기", cat:"fin", repo:"root", ads:true, auto:null, blog:null, added:"2026-12-06", updated:"2026-12-06" },
    { id:"grant-radar", name:"지원금 레이더 PRO", desc:"소상공인·예비창업자 맞춤 정부·지자체 지원사업 24건 매칭 — 무상 지원금·정책자금 융자 구분, 마감 D-Day·서류 체크리스트·관심 공고 저장 (알림 신청 중단)", cat:"fin", repo:"root", ads:true, auto:null, blog:null, added:"2026-12-20", updated:"2026-12-20" },
    { id:"bonjeon", name:"본전뽑기", desc:"산 물건의 1회당 비용과 본전 달성률 계산", cat:"fin", repo:"root", ads:true, auto:null, blog:{ kind:"nv", url:"https://blog.naver.com/orachacha_/" }, added:"2026-12-01", updated:"2026-12-03" },

    /* ── 쇼핑·혜택 ── */
    { id:"changes", name:"뭐가 바뀌었지?", desc:"OTT·배달·멤버십 요금·혜택 변경을 전후로 비교 (수록 13건·시행 예정 4건)", cat:"shop", repo:"root", gh:"changes", url:"https://sw391011-png.github.io/changes/", ads:false, auto:"매일 약관·혜택 변경 감시", blog:null, added:"2026-11-29", updated:"2026-12-21" },
    { id:"coupon", name:"쿠폰픽", desc:"오늘 바로 쓸 수 있는 할인쿠폰 모음 — 매일 06:30 자동 갱신", cat:"shop", repo:"root", ads:true, auto:"매일 아침 쿠폰픽 자동 업데이트", blog:null, added:"2026-11-30", updated:"2026-12-06" },
    { id:"free", name:"오늘 뭐 받지?", desc:"생일·멤버십·공공 무료 혜택 모아 필터링", cat:"shop", repo:"root", ads:true, auto:null, blog:{ kind:"nv", url:"https://blog.naver.com/orachacha_/" }, added:"2026-12-01", updated:"2026-12-03",
      memo:"[확인 필요] 설정 모달 '초기화' 버튼이 데스크톱에서 잘리는 문제 — 수정 여부 확인 중" },
    { id:"daiso", name:"랭킹킹", desc:"19개 몰·브랜드 인기 랭킹·오늘 급상승·할인쿠폰 통합 (매일 08:00 갱신)", cat:"shop", repo:"root", gh:"rankingking", visit:"daiso", url:"https://sw391011-png.github.io/rankingking/", ads:true, auto:"매일 랭킹킹 인기순위 갱신", blog:null, added:"2026-12-04", updated:"2026-12-14" },
    { id:"daiso-total", name:"랭킹킹 통합랭킹", desc:"17개 쇼핑몰을 한 표에서 비교하는 통합 랭킹 — 몰 안 백분위 점수·상승·평점·가격 한눈에", cat:"shop", repo:"root", gh:"rankingking", visit:"daiso", url:"https://sw391011-png.github.io/rankingking/total.html", ads:true, auto:"매일 랭킹킹 인기순위 갱신", blog:null, added:"2026-12-07", updated:"2026-12-14" },

    /* ── 생활·체크리스트 ── */
    { id:"evidence", name:"증거함", desc:"층간소음·누수·임대차 6종 템플릿, 준비율 체크, A4 서류 PDF 4종", cat:"life", repo:"root", ads:true, auto:null, blog:null, added:"2026-12-03", updated:"2026-12-03" },
    { id:"used-check", name:"중고거래 현장 체크", desc:"노트북 직거래 11가지 점검 항목과 보류 기준", cat:"life", repo:"root", ads:true, auto:null, blog:{ kind:"yu", url:"https://solve-anything.tistory.com/entry/used-laptop-in-person-check" }, added:"2026-12-06", updated:"2026-12-06" },
    { id:"quote-compare", name:"이사 견적 비교표", desc:"사다리차·추가비를 같은 조건으로 나란히 비교", cat:"life", repo:"root", ads:true, auto:null, blog:{ kind:"yu", url:"https://solve-anything.tistory.com/entry/moving-quote-extra-fees-guide" }, added:"2026-12-06", updated:"2026-12-06" },
    { id:"move-check", name:"입주 첫날 점검표", desc:"방별 하자·계량기·열쇠를 한 번에 기록", cat:"life", repo:"root", ads:true, auto:null, blog:{ kind:"yu", url:"https://solve-anything.tistory.com/entry/move-in-day-damage-checklist" }, added:"2026-12-06", updated:"2026-12-06" },
    { id:"home-manual", name:"우리집 사용설명서", desc:"수도 밸브·차단기·가전 모델·관리실 연락처 카드", cat:"life", repo:"root", ads:true, auto:null, blog:{ kind:"yu", url:"https://solve-anything.tistory.com/entry/family-home-manual" }, added:"2026-12-06", updated:"2026-12-06" },
    { id:"notice-check", name:"공고 읽어주는 체크리스트", desc:"마감일·자격·제출서류를 놓치지 않게 정리", cat:"life", repo:"root", ads:true, auto:null, blog:{ kind:"yu", url:"https://solve-anything.tistory.com/entry/notice-deadline-eligibility-documents" }, added:"2026-12-06", updated:"2026-12-06" },
    { id:"phone-help", name:"부모님 폰 설명서", desc:"카톡 사진 보내기·글씨 크게 하기 단계별 안내", cat:"life", repo:"root", ads:true, auto:null, blog:{ kind:"yu", url:"https://solve-anything.tistory.com/entry/kakao-photo-send-guide" }, added:"2026-12-06", updated:"2026-12-06" },
    { id:"visit-note", name:"진료 전에 정리", desc:"증상 변화·복용약·질문을 한 장 메모", cat:"life", repo:"root", ads:true, auto:null, blog:{ kind:"yu", url:"https://solve-anything.tistory.com/entry/prepare-symptom-note-for-appointment" }, added:"2026-12-06", updated:"2026-12-06" },
    { id:"shift-note", name:"교대 인수인계 한 장", desc:"임시조치·완료를 구분해 다음 조에 전달", cat:"life", repo:"root", ads:true, auto:null, blog:{ kind:"yu", url:"https://solve-anything.tistory.com/entry/shift-handover-one-page" }, added:"2026-12-06", updated:"2026-12-06" },
    { id:"brain", name:"오늘 내 뇌 상태", desc:"30초 3과제 → 5지표·평소 대비·친구 도전장", cat:"life", repo:"root", ads:true, auto:null, blog:null, added:"2026-12-06", updated:"2026-12-10" },
    { id:"burnout", name:"BREATHE CHECK", desc:"5문항 20초 번아웃·수면 위험 진단 — 4단계 등급·상위 %·1분 응급 회복(4-7-8 호흡·눈목 이완)·결과 카드·친구 비교 링크, 8개 언어", cat:"life", repo:"root", ads:true, auto:null, blog:null, added:"2026-12-11", updated:"2026-12-11" },
    { id:"wedding", name:"축의금 판정소", desc:"관계·식장으로 적정 축의금과 식대 충당률 판정", cat:"life", repo:"root", ads:true, auto:null, blog:null, added:"2026-12-09", updated:"2026-12-09" },
    { id:"gift", name:"선물 금액 판정소", desc:"상황·관계로 적정 선물 금액과 실패 없는 선물 3종·지뢰 선물·복사용 멘트", cat:"life", repo:"root", ads:true, auto:null, blog:null, added:"2026-12-11", updated:"2026-12-11" },
    { id:"reflex", name:"REACTION ARENA", desc:"5라운드 반응속도 배틀 — 세계 상위 %, 9티어(브론즈~미식), 1:1 도전 링크, 결과 카드, 8개 언어", cat:"life", repo:"root", ads:true, auto:null, blog:null, added:"2026-12-11", updated:"2026-12-11" },
    { id:"scamcheck", name:"사기체크 SCAMCHECK", desc:"의심 문자·링크를 붙여넣으면 사기 위험도·위험 신호·상황별 대처 3단계와 공식 신고 번호를 알려주는 8개 언어 판독기", cat:"life", repo:"root", ads:true, auto:null, blog:null, added:"2026-12-12", updated:"2026-12-12" },
    { id:"medcheck", name:"약체크 MEDCHECK", desc:"영양제·상비약 42종의 중복 성분·흡수 방해를 확인하고 5개 시간대 복용 시간표·캘린더 알람(.ics)·결과 카드를 만드는 8개 언어 도구", cat:"life", repo:"root", ads:true, auto:null, blog:null, added:"2026-12-12", updated:"2026-12-12" },
    { id:"yangsim", name:"양심 고백 테스트", desc:"20문항으로 보는 양심 점수·6단계 유형, 체크 항목은 비밀", cat:"life", repo:"root", ads:true, auto:null, blog:null, added:"2026-12-09", updated:"2026-12-09" },
    { id:"cheomyeon", name:"체면값 계산기", desc:"모임·경조사·옷·차·명절·SNS 외식·취미 모임에서 눈치 때문에 쓴 돈의 연간 합계와 6단계 등급", cat:"life", repo:"root", ads:true, auto:null, blog:null, added:"2026-12-10", updated:"2026-12-10" },
    { id:"seollal-guide", name:"설날 판정기", desc:"친척 호칭·촌수 3초 판정과 대상·형편별 세뱃돈·명절 용돈 기준", cat:"life", repo:"root", ads:true, auto:null, blog:null, added:"2026-12-17", updated:"2026-12-17" },
    { id:"friend-view", name:"친구가 보는 나", desc:"친구에게 링크를 보내 첫인상·성격·장점을 모아 보는 30초 피드백 놀이", cat:"life", repo:"root", ads:false, auto:null, blog:null, added:"2026-12-14", updated:"2026-12-14" },
    { id:"ootd", name:"오늘 뭐 입지", desc:"체감온도·일교차로 오늘 옷차림과 아침·낮·저녁 코디, 5일 예보 추천", cat:"life", repo:"root", ads:true, auto:null, blog:null, added:"2026-12-08", updated:"2026-12-08" },
    { id:"lotto", name:"로또 6/45 리얼 추첨기", desc:"유리 드럼 연출, 고정수·제외수, 생년월일 운세 (회차 자동 갱신)", cat:"life", repo:"root", ads:true, auto:"로또 회차 자동 갱신", blog:null, added:"2026-11-30", updated:"2026-12-06" },
    { id:"life-tools-kr", name:"버리기도구", desc:"전국 시·도별 폐기물 배출 안내와 지역 디렉터리", cat:"life", repo:"life", ads:false, auto:null, blog:null, added:"2026-12-06", updated:"2026-12-06" },
    { id:"lunch", name:"오늘 뭐 먹지?", desc:"상황·예산·종류 고르고 돌리는 메뉴 룰렛 (160종, 단톡방 투표·16강 월드컵)", cat:"life", repo:"root", ads:true, auto:null, blog:null, added:"2026-12-08", updated:"2026-12-15" },
    { id:"menu-maker", name:"메뉴판 만들기", desc:"사진·가격으로 A4 메뉴판 3가지 배치를 바로 인쇄", cat:"life", repo:"root", ads:true, auto:null, blog:null, added:"2026-12-07", updated:"2026-12-07" },
    { id:"start", name:"생활 도구 모음", desc:"이름으로 찾고 카톡으로 공유하는 생활 도구 목록 — 사용법 영상 1분 안내", cat:"life", repo:"root", ads:true, auto:null, blog:null, added:"2026-12-06", updated:"2026-12-06" },

    /* ── 투자·시세 ── */
    { id:"crypto", name:"코인 터미널", desc:"12종+업비트 303종, 4단 차트·김치프리미엄·공포탐욕·선물청산 (v1.0.33)", cat:"invest", repo:"root", ads:false, auto:null, blog:null, added:"2026-12-03", updated:"2026-12-05" },
    { id:"stock", name:"주식 터미널", desc:"국장·미장 전환 4단 차트·5축 진단, 장중 10분마다 시세 갱신", cat:"invest", repo:"root", ads:false, auto:"주식 터미널 시세 자동 갱신", blog:null, added:"2026-12-04", updated:"2026-12-05",
      memo:"[확인 필요] SK하이닉스 종가가 quotes.json 1,268,000원 vs 보도 1,253,000원 — 수정 여부 확인 중" },

    /* ── AI·메모·업무 ── */
    { id:"aichat", name:"AI 단체톡", desc:"전략가·비평가·실행가·기획자 4인 토론, 체험 모드 + BYOK", cat:"ai", repo:"root", ads:false, auto:null, blog:null, added:"2026-12-04", updated:"2026-12-04",
      memo:"[확인 필요] 실제 API 키로 호출되는지 사용자 기기에서 확인 필요" },
    { id:"ai-company", name:"AI 회사", desc:"내가 CEO, ChatGPT·Gemini·Claude가 직원 — 역할 회의·결론 카드, API 키 없이 채팅창으로 (PWA)", cat:"ai", repo:"root", ads:false, auto:null, blog:null, added:"2026-12-14", updated:"2026-12-15" },
    { id:"memo", name:"보이스노트", desc:"녹음·받아쓰기·핵심 요약·선택 저장 웹앱 (PWA)", cat:"ai", repo:"root", ads:true, auto:null, blog:null, added:"2026-12-03", updated:"2026-12-03",
      memo:"[확인 필요] 실기기 마이크 녹음 확인 필요 — 원격 브라우저에서는 합성 오디오로만 검증" },
    { id:"haru", name:"하루의 끝", desc:"감정 달력·일기·빗소리 힐링 앱 (PWA)", cat:"ai", repo:"root", ads:false, auto:null, blog:null, added:"2026-11-30", updated:"2026-12-05" },
    { id:"siemens", name:"PLC 닥터", desc:"지멘스 서보·통신·ET200·CPU 현장 진단 카드 117장 (PWA)", cat:"ai", repo:"root", ads:true, auto:null, blog:{ kind:"elec", url:"https://eeelect.tistory.com/" }, added:"2026-12-05", updated:"2026-12-05" },

    /* ── 관리용(대시보드 자신) ── */
    { id:"hub", name:"통합관리 대시보드", desc:"지금 보고 있는 관리 페이지 (검색 비노출)", cat:"manage", repo:"root", ads:false, auto:null, blog:null, added:"2026-12-06", updated:"2026-12-08", noindex:true }
  ],

  /* 운영 퀵독 — 자주 여는 관리·운영 페이지 */
  dock: [
    { key:"adsense",  label:"애드센스",      icon:"💰", url:"https://www.google.com/adsense/new/u/0/pub-1228559005793652/home" },
    { key:"gsc",      label:"서치콘솔",      icon:"🔎", url:"https://search.google.com/search-console" },
    { key:"naver",    label:"네이버 어드바이저", icon:"🧭", url:"https://searchadvisor.naver.com/console/board" },
    { key:"tistory1", label:"티스토리 전기",  icon:"⚡", url:"https://eeelect.tistory.com/manage" },
    { key:"tistory2", label:"티스토리 유정",  icon:"📝", url:"https://solve-anything.tistory.com/manage" },
    { key:"nblog",    label:"네이버 블로그",  icon:"🟢", url:"https://admin.blog.naver.com/orachacha_" },
    { key:"threads",  label:"스레드 @haha0.910", icon:"🧵", url:"https://www.threads.net/@haha0.910" },
    { key:"repo",     label:"GitHub 저장소",  icon:"📦", url:"https://github.com/sw391011-png/sw391011-png.github.io" },
    { key:"actions",  label:"GitHub Actions", icon:"🔄", url:"https://github.com/sw391011-png/sw391011-png.github.io/actions" }
  ]
};
