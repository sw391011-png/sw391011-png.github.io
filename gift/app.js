/* 선물·답례품 금액 판정소 — app.js (2026-12)
   계산 기준: 2026년 공개 통계·관행 + ChatGPT 정리표 / 선물·지뢰·멘트: Claude(EBS AI이솦 한도 소진 → claude.ai) / 공유 카피: Gemini */
(function () {
  "use strict";

  /* ── 기준 데이터 ───────────────────────────────────────── */
  var SIT = {
    birthday: { label: "생일",        emoji: "🎂", short: "생일" },
    house:    { label: "집들이",      emoji: "🏠", short: "집들이" },
    reply:    { label: "결혼·출산 답례", emoji: "🍼", short: "답례" },
    thanks:   { label: "감사·명절",   emoji: "🙏", short: "감사" },
    career:   { label: "퇴사·승진",   emoji: "🎉", short: "승진" },
    hospital: { label: "병문안·위로", emoji: "🌿", short: "병문안" }
  };
  var REL = {
    work:     { label: "직장 동료·상사", emoji: "💼", short: "직장" },
    friend:   { label: "친한 친구",     emoji: "💛", short: "친구" },
    lover:    { label: "썸·연인",       emoji: "💞", short: "연인" },
    family:   { label: "부모님·친척",   emoji: "👪", short: "가족" },
    neighbor: { label: "지인·이웃",     emoji: "🏘️", short: "지인" },
    client:   { label: "거래처·선생님", emoji: "🤝", short: "거래처" }
  };
  /* [최소, 적정, 여유] 만원 — 2026 공개 통계·관행 기준 */
  var BASE = {
    birthday: { work: [1, 3, 5],  friend: [3, 5, 10], lover: [5, 10, 20], family: [5, 10, 20], neighbor: [1, 2, 3], client: [1, 3, 5] },
    house:    { work: [2, 3, 5],  friend: [3, 5, 10], lover: [5, 10, 20], family: [5, 10, 20], neighbor: [2, 3, 5], client: [2, 3, 5] },
    reply:    { work: [1, 2, 3],  friend: [2, 3, 5],  lover: [2, 3, 5],   family: [2, 5, 10],  neighbor: [1, 2, 3], client: [1, 2, 3] },
    thanks:   { work: [2, 3, 5],  friend: [2, 5, 10], lover: [3, 5, 10],  family: [5, 10, 30], neighbor: [1, 3, 5], client: [2, 3, 5] },
    career:   { work: [2, 3, 5],  friend: [3, 5, 10], lover: [5, 10, 20], family: [3, 5, 10],  neighbor: [1, 3, 5], client: [2, 3, 5] },
    hospital: { work: [2, 3, 5],  friend: [3, 5, 10], lover: [3, 5, 10],  family: [5, 10, 20], neighbor: [2, 3, 5], client: [2, 3, 5] }
  };
  var INT = {
    far:   { label: "거의 연락 안 함", short: "1년+ 안 봄", mult: 0.70 },
    some:  { label: "가끔 안부",      short: "가끔 안부",  mult: 0.85 },
    often: { label: "평소 친한 편",    short: "친한 편",    mult: 1.00 },
    close: { label: "각별한 사이",     short: "각별함",     mult: 1.30 }
  };
  var TASTE = {
    practical: { label: "실용파",     emoji: "🧴", desc: "쓰면 없어지는 게 좋아요" },
    emotional: { label: "감성파",     emoji: "🕯️", desc: "분위기·취향을 좋아해요" },
    food:      { label: "먹거리파",   emoji: "🍰", desc: "맛있는 게 최고예요" },
    unknown:   { label: "잘 모름",    emoji: "❓", desc: "무난한 쪽으로" }
  };
  var METH = {
    cash:  { label: "현금·상품권", short: "현금·상품권", mult: 1.00 },
    thing: { label: "실물 선물",   short: "실물",        mult: 0.90 },
    group: { label: "여럿이 모아서", short: "공동",       mult: 1.00 }
  };
  var GROUP = {
    two:  { label: "2명",      n: 2, total: 1.5 },
    few:  { label: "3~5명",    n: 4, total: 2.0 },
    many: { label: "6명 이상", n: 6, total: 3.0 }
  };
  var BUD = {
    tight:    { label: "절약", short: "절약", mult: 0.75 },
    normal:   { label: "보통", short: "보통", mult: 1.00 },
    generous: { label: "넉넉", short: "넉넉", mult: 1.20 }
  };
  var PAST = [0, 3, 5, 10, 20, 30];

  /* Claude 작성 — 실패 확률 낮은 선물. t: 성향 태그 */
  var GIFT = {
    birthday: [
      [ { n: "록시땅 핸드크림 세트", w: "향 호불호가 적고 누구나 씀", t: "practical" },
        { n: "투썸플레이스 케이크 기프티콘", w: "고르는 수고 없이 바로 씀", t: "food" },
        { n: "미니 다육 화분", w: "책상 위에 부담 없는 초록", t: "emotional" },
        { n: "컬러 양말 3족 세트", w: "사이즈 없고 실패 없음", t: "practical" } ],
      [ { n: "논픽션 핸드크림·바디 미니 세트", w: "시그니처 향이라 선물 느낌이 남", t: "practical" },
        { n: "드립백 커피 스페셜티 세트", w: "매일 아침 쓰는 소모품", t: "food" },
        { n: "감성 무드등·캔들 세트", w: "방 분위기를 바꾸는 작은 조명", t: "emotional" },
        { n: "올리브영 5만 원 상품권", w: "취향 모를 때 가장 안전", t: "practical" } ],
      [ { n: "백화점 상품권 10만 원권", w: "직접 고르는 만족감", t: "practical" },
        { n: "국내 브랜드 룸 디퓨저", w: "인테리어 겸용이라 오래 남음", t: "emotional" },
        { n: "한우·수제 디저트 세트", w: "가족·친구 모두 만족", t: "food" },
        { n: "가죽 카드지갑", w: "매일 쓰는 물건", t: "emotional" } ]
    ],
    house: [
      [ { n: "세제·섬유유연제 세트", w: "어느 집이든 쓰는 소모품", t: "practical" },
        { n: "소과 과일 한 상자", w: "나눠 먹기 좋고 부담 없음", t: "food" },
        { n: "키친타월·핸드워시 세트", w: "이사 직후 가장 빨리 없어짐", t: "practical" },
        { n: "미니 화병 + 조화", w: "자리 안 가리는 작은 초록", t: "emotional" } ],
      [ { n: "호텔 수건 세트", w: "겹쳐도 소모되니 부담 없음", t: "practical" },
        { n: "드립백 커피 세트", w: "취향 안 타는 무난함", t: "food" },
        { n: "우드 트레이·코스터 세트", w: "인테리어를 안 가리는 소품", t: "emotional" },
        { n: "미니 가습기", w: "새집 건조함에 바로 씀", t: "practical" } ],
      [ { n: "르크루제 미니 꼬꼬떼", w: "주방 로망템, 새집에 어울림", t: "emotional" },
        { n: "한우 선물세트", w: "집들이 식사에 바로 활용", t: "food" },
        { n: "프리미엄 침구·수건 세트", w: "신혼집에 두루 필요", t: "practical" },
        { n: "와인 2병 + 치즈 플래터", w: "집들이 술자리에 바로", t: "food" } ]
    ],
    reply: [
      [ { n: "프리미엄 수건 2장 세트", w: "답례품 정석, 실패 없음", t: "practical" },
        { n: "개별 포장 수제 쿠키", w: "나눠 주기 편함", t: "food" },
        { n: "핸드크림·비누 미니 세트", w: "향 약하면 무난", t: "practical" },
        { n: "유리병 꿀·잼 세트", w: "유통기한 길고 호불호 적음", t: "food" } ],
      [ { n: "아기 거즈 손수건·턱받이 세트", w: "많이 써도 부족한 육아 소모품", t: "practical" },
        { n: "베이커리 구움과자 세트", w: "유통기한 여유, 호불호 적음", t: "food" },
        { n: "향 약한 룸스프레이", w: "신혼집 분위기용", t: "emotional" },
        { n: "커플 머그 2P", w: "부부가 같이 씀", t: "emotional" } ],
      [ { n: "백화점 상품권 10만 원권", w: "필요한 걸 직접 선택", t: "practical" },
        { n: "프리미엄 수건·침구 세트", w: "신혼·육아 가정에 두루 필요", t: "practical" },
        { n: "한우·갈비 세트", w: "양가 모두 만족", t: "food" },
        { n: "커플 와인잔 세트", w: "기념일에도 씀", t: "emotional" } ]
    ],
    thanks: [
      [ { n: "소포장 견과·건과일 세트", w: "개별 포장이라 부담 없음", t: "food" },
        { n: "스팸·참치 선물세트", w: "명절 정석, 보관 편함", t: "food" },
        { n: "고급 티백 세트", w: "커피 안 마셔도 무난", t: "food" },
        { n: "손편지 + 미니 선물", w: "금액보다 마음이 남음", t: "emotional" } ],
      [ { n: "참기름·들기름 세트", w: "호불호 거의 없는 명절 단골", t: "food" },
        { n: "한과 선물세트", w: "과하지 않게 명절 분위기", t: "food" },
        { n: "홍삼 스틱 10포", w: "부담 없는 건강 선물", t: "practical" },
        { n: "다이어리·볼펜 세트", w: "새해 감사 인사에 잘 맞음", t: "practical" } ],
      [ { n: "한우 선물세트", w: "어른 세대 만족도 높음", t: "food" },
        { n: "정관장 홍삼 세트", w: "부모님·어른께 안정적", t: "practical" },
        { n: "프리미엄 오일·소금 세트", w: "요리 관심층에 반응 좋음", t: "food" },
        { n: "가죽 필통·펜 세트", w: "오래 쓰는 감사 선물", t: "emotional" } ]
    ],
    career: [
      [ { n: "손편지 + 스타벅스 기프티콘", w: "마음 전달이 핵심", t: "emotional" },
        { n: "미니 화분·다육이", w: "책상 위 부담 없는 축하", t: "emotional" },
        { n: "다이어리·볼펜 세트", w: "새 자리에서 바로 씀", t: "practical" },
        { n: "디저트 기프티콘", w: "부담 없이 기분 전환", t: "food" } ],
      [ { n: "파커 조터 볼펜", w: "실용적이고 격식 있음", t: "practical" },
        { n: "보온 텀블러", w: "새 직장에서 매일 씀", t: "practical" },
        { n: "드립백 커피 + 머그", w: "새 자리 첫 커피", t: "food" },
        { n: "탁상 무드등", w: "자리 옮겨도 계속 씀", t: "emotional" } ],
      [ { n: "라미 만년필 각인", w: "오래 남는 기념품", t: "emotional" },
        { n: "로지텍 MX 마우스", w: "업무 효율템, 실용적", t: "practical" },
        { n: "오설록 티 컬렉션", w: "새 자리에서 나눠 마시기 좋음", t: "food" },
        { n: "가죽 명함지갑", w: "새 명함을 넣을 것", t: "emotional" } ]
    ],
    hospital: [
      [ { n: "본죽 기프티콘", w: "입맛 없을 때 부담 없음", t: "food" },
        { n: "무가당 두유·곡물 음료", w: "식이 제한에 덜 걸림", t: "food" },
        { n: "립밤·핸드크림 세트", w: "병실에서 바로 쓰는 소모품", t: "practical" },
        { n: "미니 꽃 한 송이", w: "부피 없이 마음만", t: "emotional" } ],
      [ { n: "수면양말·목베개 세트", w: "입원 생활 편의템", t: "practical" },
        { n: "위로 봉투 5만 원", w: "실제로 가장 쓸모 있음", t: "practical" },
        { n: "과일 컵·주스 세트", w: "손대기 편한 과일", t: "food" },
        { n: "편안한 파자마", w: "갈아입기 편한 옷", t: "emotional" } ],
      [ { n: "프리미엄 파자마·가운 세트", w: "입원 중 갈아입기 편함", t: "emotional" },
        { n: "죽·반찬 정기배송권", w: "퇴원 후 식사 걱정 해결", t: "food" },
        { n: "온열 목베개·안마기", w: "회복기에 오래 씀", t: "practical" },
        { n: "프리미엄 과일 세트", w: "문병 선물의 기본", t: "food" } ]
    ]
  };
  /* Claude 작성 — 피해야 할 지뢰 선물 */
  var MINE = {
    birthday: [
      { n: "향수", w: "취향·알레르기 차이가 커서 시향 없이는 실패 확률이 높아요" },
      { n: "사이즈 모르는 옷·신발", w: "교환하러 가는 일이 선물 기억으로 남아요" },
      { n: "직장 상사·거래처에 고가 선물", w: "대가성 오해 소지, 받는 쪽도 부담" },
      { n: "다이어트·건강 관련", w: "콤플렉스를 지적하는 뜻으로 읽혀요" }
    ],
    house: [
      { n: "향 강한 디퓨저·향초", w: "새집 냄새와 섞이면 역효과, 두통 호소도" },
      { n: "큰 액자·인테리어 소품", w: "집 분위기와 안 맞으면 처치 곤란" },
      { n: "식기·냄비 단품", w: "이미 있거나 스타일이 달라 중복되기 쉬워요" },
      { n: "관리 어려운 대형 화분", w: "식물을 안 키우는 집엔 부담" }
    ],
    reply: [
      { n: "기저귀·젖병", w: "사이즈·브랜드 선호가 확실해서 못 쓰는 경우가 많아요" },
      { n: "유통기한 짧은 생크림 케이크", w: "전달 시간에 변질 위험" },
      { n: "로고만 박힌 기념품", w: "성의 없어 보이고 대부분 안 씀" },
      { n: "계절 안 맞는 아기 옷", w: "사이즈보다 계절이 먼저 어긋나요" }
    ],
    thanks: [
      { n: "공직자에게 5만 원 초과", w: "청탁금지법 위반 소지가 있어요" },
      { n: "상사·거래처에 현금·상품권", w: "대가성 오해, 사내 윤리 규정에 걸릴 수 있어요" },
      { n: "유통기한 임박 세트", w: "마트 재고 느낌이 나서 성의 없어 보여요" },
      { n: "술", w: "안 마시는 사람도 있고 건강 상태를 모르면 실례" }
    ],
    career: [
      { n: "상사 승진에 고가 시계·명품", w: "대가성 오해, 사내 윤리 규정 대상" },
      { n: "단체 모금 강제 분담", w: "금액 부담이 인간관계 갈등으로 번져요" },
      { n: "거래처에 현금·상품권", w: "청탁으로 오해받을 수 있어요" },
      { n: "승진에서 빠진 동료 앞의 큰 선물", w: "분위기가 어색해져요" }
    ],
    hospital: [
      { n: "꽃다발", w: "병원 반입 제한, 알레르기 위험" },
      { n: "병명 모르는 음식", w: "당·염분 등 식이 제한에 걸릴 수 있어요" },
      { n: "영양제·보약", w: "복용 약과 충돌 가능, 병이 심각하다는 암시로 읽혀요" },
      { n: "강한 향수·방향제", w: "병실에서는 부담" }
    ]
  };
  /* Claude 작성 — 센스 있는 한 줄 (카톡·문자 / 가까운 사이 / 격식 / 카드) */
  var MSG = {
    birthday: [
      { k: "카톡·문자", v: "생일 축하해! 별거 아닌데 맛있게 먹어. 올해는 좀 편하게 보내자." },
      { k: "가까운 사이", v: "생일 축하해. 뭐 갖고 싶은지 몰라서 내가 좋아하는 걸로 골랐어. 마음에 들면 좋겠다." },
      { k: "격식", v: "생일 축하드립니다. 작은 선물 하나 보내요. 좋은 하루 보내세요." },
      { k: "카드용", v: "생일 축하해요. 올 한 해도 잘 지내길." }
    ],
    house: [
      { k: "카톡·문자", v: "집들이 초대 고마워! 입주 축하해. 필요한 거 하나 사 왔으니 편하게 써." },
      { k: "가까운 사이", v: "드디어 새집이네. 놀러 갈 핑계 하나 생겼다. 축하해." },
      { k: "격식", v: "새집 입주 축하드립니다. 변변치 않지만 보내드려요. 초대 감사합니다." },
      { k: "카드용", v: "새 보금자리 축하해요. 오래 편안하길." }
    ],
    reply: [
      { k: "카톡·문자", v: "축하해줘서 정말 고마웠어. 작은 마음이야. 맛있게 먹어." },
      { k: "가까운 사이", v: "와줘서 고마워. 덕분에 든든했어. 조금 지나면 같이 밥 먹자." },
      { k: "격식", v: "바쁘신 중에도 와주셔서 감사합니다. 작게나마 마음 전합니다." },
      { k: "카드용", v: "함께해 주셔서 감사합니다. 늘 건강하세요." }
    ],
    thanks: [
      { k: "카톡·문자", v: "항상 챙겨줘서 고마워. 명절 잘 보내." },
      { k: "가족", v: "엄마, 항상 고마워요. 이번 명절엔 몸 챙기면서 푹 쉬세요." },
      { k: "격식", v: "올 한 해 많이 배우고 도움 받았습니다. 작은 마음이니 편하게 받아주세요." },
      { k: "카드용", v: "감사한 마음 담아 보냅니다. 따뜻한 연휴 되세요." }
    ],
    career: [
      { k: "승진", v: "승진 축하드려요. 그동안 고생 많으셨는데 잘 맞는 자리 같아요." },
      { k: "퇴사", v: "그동안 같이 일해서 좋았어요. 어디서든 잘되실 거예요. 연락해요." },
      { k: "친한 동료", v: "고생했어. 다음 자리에서도 잘할 거 알아. 밥은 내가 살게." },
      { k: "카드용", v: "함께 일해서 즐거웠어요. 앞날을 응원합니다." }
    ],
    hospital: [
      { k: "카톡·문자", v: "소식 듣고 놀랐어. 지금은 아무 생각 말고 푹 쉬어. 필요한 거 있으면 말해." },
      { k: "가까운 사이", v: "얼굴 보니까 마음이 좀 놓인다. 천천히 나아지자. 퇴원하면 맛있는 거 먹으러 가자." },
      { k: "격식", v: "쾌유를 빕니다. 무리하지 마시고 충분히 쉬세요." },
      { k: "카드용", v: "빠른 회복을 바랍니다. 푹 쉬세요." }
    ]
  };
  /* 등급 배지 — 내 예정 금액 ÷ 적정 금액 */
  var GRADES = [
    { max: 0.60, name: "가벼운 마음", desc: "마음이 먼저인 사이, 조금 아쉬울 수 있어요", tone: "low", head: "조금 가벼운 쪽" },
    { max: 0.85, name: "알뜰한 센스", desc: "부담 없이 정성만 전하는 실속형", tone: "mid", head: "부담 없는 딱 좋은 선" },
    { max: 1.15, name: "센스 만점",   desc: "관계와 상황에 딱 맞는 정답 구간", tone: "good", head: "이 정도면 안전빵" },
    { max: 1.50, name: "넉넉한 마음", desc: "받는 분이 고마움을 크게 느끼는 금액", tone: "good", head: "센스 챙긴 적정선" },
    { max: 2.00, name: "특별한 정성", desc: "각별한 사이에서만 통하는 금액이에요", tone: "high", head: "각별함이 보이는 금액" },
    { max: Infinity, name: "과유불급 주의", desc: "받는 분이 답례 부담을 느낄 수 있어요", tone: "warn", head: "조금 과한 쪽" }
  ];

  var state = { sit: "", rel: "", intimacy: "", taste: "unknown", method: "", group: "few", planned: 0, budget: "normal", past: 0, legal: false };
  var last = null, judged = false;
  var $ = function (id) { return document.getElementById(id); };
  function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }
  function r1(n) { return Math.round(n * 10) / 10; }
  function fmtM(n) {
    var v = r1(n);
    return (Math.abs(v - Math.round(v)) < 0.05 ? String(Math.round(v)) : v.toFixed(1));
  }

  /* ── 계산 ─────────────────────────────────────────────── */
  function compute(s, planned) {
    var base = BASE[s.sit][s.rel];
    var mult = INT[s.intimacy].mult * METH[s.method].mult * BUD[s.budget].mult;
    mult = clamp(mult, 0.5, 1.8);

    var typ, min, max, perNote = 0, totalAmt = 0;
    if (s.method === "group") {
      var g = GROUP[s.group];
      typ = base[1] * mult * g.total / g.n;
      totalAmt = r1(base[1] * mult * g.total);
      min = base[0] * mult * g.total / g.n;
      max = base[2] * mult * g.total / g.n;
      perNote = g.n;
    } else {
      typ = base[1] * mult;
      min = base[0] * mult;
      max = base[2] * mult;
    }

    var pastFloor = 0;
    if (s.past > 0) {
      var blended = typ * 0.6 + s.past * 0.4;
      pastFloor = s.past;
      typ = Math.max(blended, s.past);
      min = Math.max(min, s.past * 0.8);
      max = Math.max(max, typ * 1.3);
    }

    var legalCap = 0;
    if (s.legal) {
      legalCap = 5;
      if (typ > 5) typ = 5;
      if (max > 5) max = 5;
      if (min > 5) min = 5;
    }

    var step = s.method === "group" ? 0.5 : 1;
    function rd(v) { return Math.max(step, Math.round(v / step) * step); }
    typ = rd(typ); min = rd(Math.min(min, typ * 0.8)); max = rd(Math.max(max, typ * 1.3));
    if (min > typ) min = typ;
    if (max < typ) max = typ;

    var amount = planned > 0 ? planned : typ;
    var ratio = amount / typ;
    var grade;
    if (s.legal && amount > 5) {
      grade = { name: "한도 초과", desc: "청탁금지법상 선물 한도(5만 원)를 넘어요", tone: "warn", head: "법정 한도 초과" };
    } else if (planned <= 0) {
      grade = { name: "센스 만점", desc: "관계와 상황에 딱 맞는 정답 구간", tone: "good", head: "이 정도면 안전빵" };
    } else if (amount < min * 0.7) {
      grade = GRADES[0];
    } else if (amount < min) {
      grade = GRADES[1];
    } else if (amount <= typ * 1.15) {
      grade = GRADES[2];
    } else if (amount <= max) {
      grade = GRADES[3];
    } else if (amount <= max * 1.6) {
      grade = GRADES[4];
    } else {
      grade = GRADES[5];
    }

    var sense;
    if (amount < min) {
      sense = clamp(20 + 66 * (amount / Math.max(min, 0.5)), 8, 86);
    } else if (amount <= typ) {
      sense = 86 + 14 * ((amount - min) / Math.max(typ - min, 0.1));
    } else if (amount <= max) {
      sense = 100 - 14 * ((amount - typ) / Math.max(max - typ, 0.1));
    } else {
      sense = clamp(86 - ((amount - max) / Math.max(max, 1)) * 70, 10, 86);
    }
    sense = Math.round(clamp(sense, 5, 100));
    if (s.legal && amount > 5) sense = Math.min(sense, 30);

    return {
      sit: s.sit, rel: s.rel, intimacy: s.intimacy, taste: s.taste, method: s.method, group: s.group,
      planned: planned, budget: s.budget, past: s.past, legal: s.legal,
      base: base, mult: mult, typ: typ, min: min, max: max,
      totalAmt: totalAmt, perNote: perNote, pastFloor: pastFloor, legalCap: legalCap,
      amount: amount, ratio: ratio, grade: grade, sense: sense,
      oneLine: pickLine(s, amount, typ, grade),
      gifts: pickGifts(s.sit, s.method === "group" ? totalAmt : (planned > 0 ? amount : typ), s.taste),
      mines: MINE[s.sit].slice(0, 3),
      msgs: MSG[s.sit]
    };
  }

  function pickLine(s, amount, typ, grade) {
    if (s.legal && amount > 5) return "법정 한도가 5만 원 — 금액보다 인사말이 안전해요";
    if (s.method === "group") return "한 명이 " + fmtM(amount) + "만 원씩이면 팀 선물로 딱 좋아요";
    if (s.past > 0 && amount <= s.past) return "받은 " + s.past + "만 원 그대로, 장부는 오래 기억해요";
    if (s.rel === "work" && amount >= 10) return "직장에서는 혼자 크게 튀지 않는 게 제일 안전해요";
    if (s.rel === "client") return "관계 유지가 목적인 자리, 일정한 기준을 지키세요";
    if (s.rel === "lover" && amount >= 15) return "초기 썸이라면 이 금액은 부담이 될 수 있어요";
    if (grade.tone === "warn") return "한 단계 낮춰도 마음은 충분히 전해져요";
    if (grade.tone === "low") return "조금만 올리면 훨씬 넉넉해 보여요";
    if (s.sit === "hospital") return "병문안은 20분 안에 나오는 게 가장 큰 배려예요";
    if (s.sit === "reply") return "답례는 받은 마음의 절반, 과하지 않은 게 좋아요";
    if (s.sit === "career") return "금액보다 한 줄이 오래 남아요";
    return grade.desc;
  }

  function bandOf(p) { return p <= 3 ? 0 : p <= 7 ? 1 : 2; }
  var BAND_LABEL = ["3만 원 이하", "3~7만 원", "7만 원 이상"];
  var BAND_REL = ["가볍게", "딱 맞게", "넉넉하게"];

  function pickGifts(sit, typPrice, taste) {
    var b = bandOf(typPrice);
    var seq = [];
    [b, b - 1, b + 1, b - 2, b + 2].forEach(function (x) { if (x >= 0 && x <= 2 && seq.indexOf(x) < 0) seq.push(x); });
    var used = {}, out = [];
    function take(band) {
      var list = GIFT[sit][band] || [];
      var best = null, bestScore = -1;
      list.forEach(function (it) {
        if (used[it.n]) return;
        var score = (it.t === taste ? 2 : taste === "unknown" ? 1 : 0);
        if (score > bestScore) { best = it; bestScore = score; }
      });
      if (!best) return false;
      used[best.n] = 1;
      out.push({
        n: best.n, w: best.w, band: band, price: BAND_LABEL[band],
        rel: band < b ? "가볍게" : band > b ? "넉넉하게" : "딱 맞게"
      });
      return true;
    }
    seq.forEach(function (band) { if (out.length < 3) take(band); });
    var guard = 0;
    while (out.length < 3 && guard < 12) {
      guard++;
      var before = out.length;
      for (var i = 0; i < seq.length && out.length < 3; i++) take(seq[i]);
      if (out.length === before) break;
    }
    out.sort(function (a, b) { return a.band - b.band; });
    return out;
  }

  /* ── 폼 ───────────────────────────────────────────────── */
  function bindGroup(id, key, cast) {
    var box = $(id);
    if (!box) return;
    box.addEventListener("click", function (e) {
      var chip = e.target.closest(".chip");
      if (!chip || !box.contains(chip)) return;
      box.querySelectorAll(".chip").forEach(function (c) { c.setAttribute("aria-checked", "false"); });
      chip.setAttribute("aria-checked", "true");
      state[key] = cast ? cast(chip.getAttribute("data-v")) : chip.getAttribute("data-v");
      if (key === "method") {
        var gWrap = $("groupWrap");
        if (gWrap) gWrap.hidden = state.method !== "group";
      }
      noteReset();
      syncProgress();
      if (judged) render(compute(state, state.planned), false);
    });
  }
  function noteReset() {
    var n = $("submitNote");
    if (!n) return;
    n.classList.remove("is-warn");
    n.textContent = "상황과 관계만 고르면 바로 판정돼요.";
  }
  function markChip(boxId, value) {
    var box = $(boxId);
    if (!box) return;
    box.querySelectorAll(".chip").forEach(function (c) {
      c.setAttribute("aria-checked", String(c.getAttribute("data-v")) === String(value) ? "true" : "false");
    });
  }
  function syncProgress() {
    var done = [state.sit, state.rel, state.intimacy, state.taste !== "unknown" ? state.taste : "unknown", state.method];
    var filled = 0;
    if (state.sit) filled++;
    if (state.rel) filled++;
    if (state.intimacy) filled++;
    if (state.method) filled++;
    if (judged) filled = 5;
    var msgs = ["상황부터 골라 주세요", "누구에게 주는지 알려주세요", "친밀도를 골라 주세요", "받는 분 취향(선택)을 고르면 더 정확해요", "아래 버튼을 누르면 판정!", "판정 완료 — 아래 결과를 확인하세요"];
    $("progressFill").style.width = (filled / 5 * 100) + "%";
    $("progressNum").textContent = filled;
    $("progressMsg").textContent = msgs[filled];
  }

  function initForm() {
    bindGroup("sitChips", "sit");
    bindGroup("relChips", "rel");
    bindGroup("intChips", "intimacy");
    bindGroup("tasteChips", "taste");
    bindGroup("methChips", "method");
    bindGroup("groupChips", "group");
    bindGroup("budgetChips", "budget");
    bindGroup("pastChips", "past", function (v) { return Number(v) || 0; });
    bindGroup("planChips", "planned", function (v) {
      var wrap = $("planCustomWrap"), custom = $("planCustom");
      if (v === "custom") {
        if (wrap) wrap.hidden = false;
        if (custom) { custom.focus(); return Number(custom.value) || 0; }
        return 0;
      }
      if (wrap) wrap.hidden = true;
      return Number(v) || 0;
    });
    var custom = $("planCustom");
    if (custom) custom.addEventListener("input", function () {
      var v = Number(custom.value) || 0;
      state.planned = clamp(v, 0, 500);
      if (judged) render(compute(state, state.planned), false);
    });
    var legal = $("legalSwitch");
    if (legal) legal.addEventListener("change", function () {
      state.legal = legal.checked;
      if (judged) render(compute(state, state.planned), false);
    });
    syncProgress();
  }

  function judge() {
    var missing = !state.sit ? "sitChips" : !state.rel ? "relChips" : !state.intimacy ? "intChips" : !state.method ? "methChips" : "";
    if (missing) {
      var note = $("submitNote");
      note.textContent = missing === "sitChips" ? "먼저 어떤 상황인지 골라 주세요." :
        missing === "relChips" ? "누구에게 주는지 골라 주세요." :
        missing === "intChips" ? "얼마나 가까운 사이인지 골라 주세요." : "전달 방법을 골라 주세요.";
      note.classList.add("is-warn");
      var step = $(missing).closest(".step");
      if (step) step.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    judged = true;
    render(compute(state, state.planned), true);
    syncProgress();
    $("result").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  /* ── 렌더 ─────────────────────────────────────────────── */
  function describe(r) {
    return SIT[r.sit].label + " · " + REL[r.rel].label + " · " + INT[r.intimacy].short + (r.method === "group" ? " · 공동 " + GROUP[r.group].label : "");
  }

  function render(r, animate) {
    last = r;
    $("result").hidden = false;
    $("resHeadline").textContent = r.grade.head;
    $("amountBig").textContent = fmtM(r.amount);
    $("amountRange").textContent = "최소 " + fmtM(r.min) + "만 · 적정 " + fmtM(r.typ) + "만 · 여유 " + fmtM(r.max) + "만 원";
    $("gradeName").textContent = r.grade.name;
    $("gradeDesc").textContent = r.grade.desc;
    $("gradeStampTxt").innerHTML = r.grade.name.replace(" ", "<br>");
    $("judgeCard").setAttribute("data-tone", r.grade.tone);

    $("senseNum").textContent = r.sense + "%";
    $("senseFill").style.width = "0%";
    setTimeout(function () { $("senseFill").style.width = r.sense + "%"; }, 60);
    $("senseNote").textContent = r.sense >= 85 ? "이 정도면 어디 내놔도 실례 없어요." :
      r.sense >= 65 ? "무난한 선택이에요. 한 단계 차이는 취향 문제예요." :
      r.sense >= 40 ? "애매한 금액이에요. 아래 추천 금액과 비교해 보세요." :
      "받는 분이 부담을 느낄 수 있어요. 금액을 한 번 더 보세요.";

    $("oneLine").textContent = r.oneLine;

    /* 왜 이 금액 */
    var bd = $("bdList");
    bd.innerHTML = "";
    function row(k, v, cls) {
      var li = document.createElement("li");
      if (cls) li.className = cls;
      var s1 = document.createElement("span"); s1.className = "bd-k"; s1.textContent = k;
      var s2 = document.createElement("span"); s2.className = "bd-v"; s2.textContent = v;
      li.appendChild(s1); li.appendChild(s2); bd.appendChild(li);
    }
    row("기준 금액 (" + SIT[r.sit].short + " · " + REL[r.rel].short + ")", r.base[0] + " / " + r.base[1] + " / " + r.base[2] + "만");
    row("친밀도 (" + INT[r.intimacy].short + ")", "×" + INT[r.intimacy].mult.toFixed(2));
    row("전달 방식 (" + METH[r.method].short + ")", "×" + METH[r.method].mult.toFixed(2));
    if (r.budget !== "normal") row("예산 (" + BUD[r.budget].label + ")", r.budget === "tight" ? "−25%" : "+20%");
    if (r.method === "group") row("공동 선물 (" + GROUP[r.group].label + ")", "총 " + fmtM(r.totalAmt) + "만 ÷ " + r.perNote + "명");
    if (r.past > 0) row("받은 금액 반영", "적정 " + r.past + "만 이상");
    if (r.legalCap) row("청탁금지법 한도", "최대 5만 원");
    row("최종 추천", fmtM(r.typ) + "만 원", "total");

    /* 선물 3종 */
    var gl = $("giftList");
    gl.innerHTML = "";
    r.gifts.forEach(function (g) {
      var li = document.createElement("li");
      li.className = "gift";
      var head = document.createElement("div");
      head.className = "gift-head";
      var nm = document.createElement("b"); nm.textContent = g.n;
      var tag = document.createElement("span"); tag.className = "gift-tag"; tag.textContent = g.price;
      head.appendChild(nm); head.appendChild(tag);
      var why = document.createElement("p"); why.className = "gift-why"; why.textContent = g.w;
      li.appendChild(head); li.appendChild(why);
      gl.appendChild(li);
    });
    $("giftNote").textContent = TASTE[r.taste].label + " 기준으로 가격대별로 골랐어요";

    /* 지뢰 */
    var ml = $("mineList");
    ml.innerHTML = "";
    r.mines.forEach(function (m) {
      var li = document.createElement("li");
      var b = document.createElement("b"); b.textContent = m.n;
      var p = document.createElement("span"); p.textContent = " — " + m.w;
      li.appendChild(b); li.appendChild(p);
      ml.appendChild(li);
    });

    /* 멘트 */
    var msgBox = $("msgList");
    msgBox.innerHTML = "";
    r.msgs.forEach(function (m) {
      var wrap = document.createElement("div");
      wrap.className = "msg";
      var top = document.createElement("div"); top.className = "msg-top";
      var k = document.createElement("span"); k.className = "msg-k"; k.textContent = m.k;
      var btn = document.createElement("button"); btn.type = "button"; btn.className = "msg-copy"; btn.textContent = "복사";
      btn.addEventListener("click", function () {
        copyText(m.v).then(function (ok) { toast(ok ? "문구를 복사했어요 💬" : "복사가 막혔어요."); });
      });
      top.appendChild(k); top.appendChild(btn);
      var p = document.createElement("p"); p.className = "msg-v"; p.textContent = m.v;
      wrap.appendChild(top); wrap.appendChild(p);
      msgBox.appendChild(wrap);
    });

    $("sharePreview").textContent = buildText("group");
    var sb = $("shareBtn");
    if (navigator.share) sb.hidden = false;
    if (animate) {
      var card = $("judgeCard");
      card.style.animation = "none";
      void card.offsetWidth;
      card.style.animation = "";
    }
  }

  /* ── 공유 ─────────────────────────────────────────────── */
  var SITK = Object.keys(SIT), RELK = Object.keys(REL), INTK = Object.keys(INT), METHK = Object.keys(METH), GROUPK = Object.keys(GROUP), BUDK = Object.keys(BUD), TASTEK = Object.keys(TASTE);
  function codeOf(r) {
    return [SITK.indexOf(r.sit), RELK.indexOf(r.rel), INTK.indexOf(r.intimacy), METHK.indexOf(r.method),
      GROUPK.indexOf(r.group), BUDK.indexOf(r.budget), PAST.indexOf(r.past) < 0 ? 0 : PAST.indexOf(r.past),
      r.legal ? 1 : 0, TASTEK.indexOf(r.taste)].join("");
  }
  function shareUrl() {
    if (!last) return location.origin + location.pathname;
    return location.origin + location.pathname + "?s=" + codeOf(last) + "&m=" + last.amount;
  }
  function buildText(kind) {
    var r = last;
    if (!r) return "상황·관계만 고르면 적정 선물 금액과 실패 없는 선물 3종, 지뢰 선물, 복사용 멘트까지 한 번에 나와요.";
    var url = shareUrl();
    if (kind === "kakao") {
      return "[선물 금액 판정소] " + describe(r) + " → " + fmtM(r.typ) + "만 원이 적정이래요.\n실패 없는 선물 3종이랑 지뢰 선물까지 같이 나와요 👉 " + url;
    }
    if (kind === "thread") {
      return "경조사나 집들이 선물 얼마 할지 매번 고민돼서 3초 만에 판정해 주는 거 만들어봤어 🎁\n금액만 던져주고 끝나는 게 아니라 실패 없는 추천 3종이랑 피해야 할 지뢰 선물, 복붙용 멘트까지 다 뽑아줌.\n선물 고민할 때마다 단톡방에 물어보는 친구들 이거 써봐 👉 " + url;
    }
    return "[선물 금액 판정소] " + describe(r) + "\n적정 " + fmtM(r.typ) + "만 원 (" + fmtM(r.min) + "~" + fmtM(r.max) + "만) · " + r.grade.name + "\n" + url;
  }

  function toast(m) {
    var t = $("toast");
    t.textContent = m; t.classList.add("is-on");
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { t.classList.remove("is-on"); }, 2200);
  }
  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(function () { return true; }).catch(function () { return fallbackCopy(text); });
    }
    return Promise.resolve(fallbackCopy(text));
  }
  function fallbackCopy(text) {
    var ta = document.createElement("textarea");
    ta.value = text; ta.setAttribute("readonly", "");
    ta.style.position = "fixed"; ta.style.top = "-1000px";
    document.body.appendChild(ta); ta.select();
    var ok = false;
    try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
    document.body.removeChild(ta);
    return ok;
  }

  /* ── 결과 카드 PNG (1080×1350) ─────────────────────────── */
  function wrapText(ctx, text, maxWidth, maxLines) {
    var lines = [], line = "", chars = Array.from(text);
    for (var i = 0; i < chars.length; i++) {
      var test = line + chars[i];
      if (ctx.measureText(test).width > maxWidth && line) {
        lines.push(line.trim()); line = chars[i];
        if (lines.length === maxLines - 1) break;
      } else line = test;
    }
    if (lines.length < maxLines && line.trim()) lines.push(line.trim());
    else if (lines.length === maxLines && line.trim() && lines.join("").length < chars.length) {
      var lastL = lines[lines.length - 1];
      while (ctx.measureText(lastL + "…").width > maxWidth && lastL.length > 1) lastL = lastL.slice(0, -1);
      lines[lines.length - 1] = lastL + "…";
    }
    return lines;
  }
  function rr(ctx, x, y, w, h, r) {
    if (w < 0) w = 0;
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawCard(r) {
    var W = 1080, H = 1350;
    var c = document.createElement("canvas");
    c.width = W; c.height = H;
    var ctx = c.getContext("2d");
    var F = '"Pretendard Variable", Pretendard, "Noto Sans KR", "Malgun Gothic", sans-serif';

    var g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, "#221528"); g.addColorStop(0.5, "#3a1f34"); g.addColorStop(1, "#5c2436");
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

    ctx.globalAlpha = 0.45;
    ctx.fillStyle = "rgba(255,255,255,.05)";
    for (var x = 0; x < W; x += 30) for (var y = 0; y < H; y += 30) {
      ctx.beginPath(); ctx.arc(x, y, 1.6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.textAlign = "left";
    ctx.fillStyle = "#ffd98f"; ctx.font = "700 30px " + F;
    ctx.fillText("🎁 선물 금액 판정소", 76, 106);
    ctx.fillStyle = "rgba(255,255,255,.6)"; ctx.font = "600 24px " + F; ctx.textAlign = "right";
    ctx.fillText("2026 기준", W - 76, 106);

    ctx.textAlign = "left";
    ctx.fillStyle = "rgba(255,255,255,.78)"; ctx.font = "700 30px " + F;
    ctx.fillText(describe(r), 76, 182);

    ctx.fillStyle = "rgba(255,217,143,.9)"; ctx.font = "800 34px " + F;
    ctx.fillText(r.grade.head, 78, 246);

    ctx.fillStyle = "#ffffff"; ctx.font = "900 176px " + F;
    ctx.fillText(fmtM(r.amount), 72, 412);
    var aw = ctx.measureText(fmtM(r.amount)).width;
    ctx.font = "800 52px " + F;
    ctx.fillText("만 원", 76 + aw + 18, 412);

    ctx.fillStyle = "rgba(255,255,255,.68)"; ctx.font = "600 28px " + F;
    ctx.fillText("최소 " + fmtM(r.min) + "만 · 적정 " + fmtM(r.typ) + "만 · 여유 " + fmtM(r.max) + "만", 78, 466);

    /* 등급 스탬프 */
    ctx.save();
    ctx.translate(W - 176, 268); ctx.rotate(0.16);
    ctx.beginPath(); ctx.arc(0, 0, 106, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,217,143,.10)"; ctx.fill();
    ctx.lineWidth = 5; ctx.strokeStyle = "rgba(255,217,143,.85)"; ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 92, 0, Math.PI * 2);
    ctx.lineWidth = 2; ctx.strokeStyle = "rgba(255,217,143,.55)"; ctx.stroke();
    ctx.fillStyle = "#ffd98f"; ctx.textAlign = "center";
    var gn = r.grade.name;
    ctx.font = "900 32px " + F;
    ctx.fillText(gn.slice(0, Math.ceil(gn.length / 2)), 0, -4);
    ctx.fillText(gn.slice(Math.ceil(gn.length / 2)), 0, 38);
    ctx.restore();

    /* 선물 3종 */
    var gy0 = 540;
    ctx.fillStyle = "rgba(255,255,255,.08)";
    rr(ctx, 76, gy0, W - 152, 318, 26); ctx.fill();
    ctx.fillStyle = "rgba(255,217,143,.9)"; ctx.font = "800 26px " + F; ctx.textAlign = "left";
    ctx.fillText("실패 확률 낮은 선물 3종", 108, gy0 + 48);
    r.gifts.forEach(function (it, i) {
      var y = gy0 + 104 + i * 68;
      ctx.fillStyle = "rgba(255,255,255,.55)"; ctx.font = "700 24px " + F;
      ctx.fillText("0" + (i + 1), 110, y);
      ctx.fillStyle = "#fff"; ctx.font = "700 30px " + F;
      ctx.fillText(it.n, 158, y);
      ctx.fillStyle = "rgba(255,255,255,.5)"; ctx.font = "600 22px " + F; ctx.textAlign = "right";
      ctx.fillText(it.price, W - 112, y);
      ctx.textAlign = "left";
    });

    /* 한 줄 */
    var by = 900, bh = 150;
    ctx.fillStyle = "rgba(255,255,255,.08)";
    rr(ctx, 76, by, W - 152, bh, 24); ctx.fill();
    ctx.fillStyle = "#ffd166"; rr(ctx, 76, by, 8, bh, 4); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.font = "800 36px " + F;
    var lines = wrapText(ctx, r.oneLine, W - 230, 2);
    var ly = by + (bh - lines.length * 46) / 2 + 34;
    lines.forEach(function (ln, i) { ctx.fillText(ln, 112, ly + i * 46); });

    /* 센스 지수 */
    var sy = 1106;
    ctx.fillStyle = "rgba(255,255,255,.7)"; ctx.font = "700 26px " + F;
    ctx.fillText("센스 지수", 76, sy);
    ctx.textAlign = "right"; ctx.fillStyle = "#fff"; ctx.font = "900 38px " + F;
    ctx.fillText(r.sense + "%", W - 76, sy + 2);
    ctx.textAlign = "left";
    ctx.fillStyle = "rgba(255,255,255,.16)"; rr(ctx, 76, sy + 20, W - 152, 20, 10); ctx.fill();
    var sg = ctx.createLinearGradient(76, 0, W - 76, 0);
    sg.addColorStop(0, "#ff8e84"); sg.addColorStop(0.5, "#ffd166"); sg.addColorStop(1, "#6fe0b0");
    ctx.fillStyle = sg; rr(ctx, 76, sy + 20, (W - 152) * (r.sense / 100), 20, 10); ctx.fill();

    ctx.fillStyle = "rgba(255,217,143,.9)"; ctx.font = "800 26px " + F;
    ctx.fillText("sw391011-png.github.io/gift", 76, 1224);
    ctx.fillStyle = "rgba(255,255,255,.4)"; ctx.font = "600 21px " + F;
    ctx.fillText("2026 공개 통계·관행 참고 · 상황과 관계에 따라 달라요", 76, 1266);

    return c;
  }

  function saveCard() {
    if (!last) return;
    try {
      var c = drawCard(last);
      c.toBlob(function (blob) {
        if (!blob) { toast("카드를 만들지 못했어요. 다시 시도해 주세요."); return; }
        var url = URL.createObjectURL(blob);
        var a = document.createElement("a");
        a.href = url;
        a.download = "선물-판정-" + fmtM(last.amount) + "만원.png";
        document.body.appendChild(a); a.click(); document.body.removeChild(a);
        setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
        toast("결과 카드를 저장했어요 🖼️");
      }, "image/png");
    } catch (e) { toast("카드 저장이 이 브라우저에서 막혔어요."); }
  }

  /* ── 공유 배너 (?s=) ──────────────────────────────────── */
  function decodeScenario() {
    var q = new URLSearchParams(location.search);
    var s = q.get("s");
    if (!s || !/^\d{9}$/.test(s)) return null;
    var si = +s[0], ri = +s[1], ii = +s[2], mi = +s[3], gi = +s[4], bi = +s[5], pi = +s[6], li = s[7] === "1", ti = +s[8];
    if (si >= SITK.length || ri >= RELK.length || ii >= INTK.length || mi >= METHK.length || gi >= GROUPK.length || bi >= BUDK.length || pi >= PAST.length || ti >= TASTEK.length) return null;
    var scen = { sit: SITK[si], rel: RELK[ri], intimacy: INTK[ii], method: METHK[mi], group: GROUPK[gi], budget: BUDK[bi], past: PAST[pi], legal: li, taste: TASTEK[ti] };
    var amt = Number(q.get("m"));
    return { scen: scen, amount: isFinite(amt) && amt > 0 ? Math.round(amt * 10) / 10 : null };
  }
  function showBanner(info) {
    var r = compute(info.scen, info.amount || 0);
    var friend = info.amount || r.typ;
    $("sbMain").textContent = "친구는 " + fmtM(friend) + "만 원 — " + r.grade.name;
    $("sbSub").textContent = describe(r) + " · 이 조건 추천은 " + fmtM(r.typ) + "만 원" +
      (friend === r.typ ? " (딱 맞음)" : friend > r.typ ? " (친구가 " + fmtM(friend - r.typ) + "만 원 많게)" : " (친구가 " + fmtM(r.typ - friend) + "만 원 적게)") + " · 너라면?";
    $("shareBanner").hidden = false;
    $("sbSame").addEventListener("click", function () {
      state = Object.assign({}, info.scen);
      state.planned = 0;
      markChip("sitChips", state.sit); markChip("relChips", state.rel); markChip("intChips", state.intimacy);
      markChip("tasteChips", state.taste); markChip("methChips", state.method); markChip("groupChips", state.group);
      markChip("budgetChips", state.budget); markChip("pastChips", String(state.past)); markChip("planChips", "0");
      var lg = $("legalSwitch"); if (lg) lg.checked = !!state.legal;
      $("groupWrap").hidden = state.method !== "group";
      judged = true; syncProgress();
      render(compute(state, 0), true);
      $("shareBanner").hidden = true;
      history.replaceState(null, "", location.pathname);
      $("result").scrollIntoView({ behavior: "smooth", block: "start" });
    });
    $("sbMine").addEventListener("click", function () {
      $("shareBanner").hidden = true;
      history.replaceState(null, "", location.pathname);
      $("formArea").scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  /* ── 테마 ─────────────────────────────────────────────── */
  function initTheme() {
    var btn = $("themeBtn");
    var saved = null;
    try { saved = localStorage.getItem("gift-theme"); } catch (e) {}
    if (saved === "dark" || saved === "light") document.documentElement.setAttribute("data-theme", saved);
    function sync() {
      var dark = document.documentElement.getAttribute("data-theme") === "dark" ||
        (!document.documentElement.getAttribute("data-theme") && window.matchMedia("(prefers-color-scheme: dark)").matches);
      btn.querySelector(".theme-ico").textContent = dark ? "☀️" : "🌙";
      btn.querySelector(".theme-txt").textContent = dark ? "라이트" : "다크";
      btn.setAttribute("aria-pressed", dark ? "true" : "false");
      btn.setAttribute("aria-label", dark ? "라이트 모드로 바꾸기" : "다크 모드로 바꾸기");
    }
    sync();
    btn.addEventListener("click", function () {
      var dark = document.documentElement.getAttribute("data-theme") === "dark" ||
        (!document.documentElement.getAttribute("data-theme") && window.matchMedia("(prefers-color-scheme: dark)").matches);
      document.documentElement.setAttribute("data-theme", dark ? "light" : "dark");
      try { localStorage.setItem("gift-theme", dark ? "light" : "dark"); } catch (e) {}
      sync();
    });
  }

  /* ── 시작 ─────────────────────────────────────────────── */
  function init() {
    initTheme();
    initForm();
    $("judgeBtn").addEventListener("click", judge);
    $("cardBtn").addEventListener("click", saveCard);
    $("copyLinkBtn").addEventListener("click", function () {
      copyText(buildText("group")).then(function (ok) {
        toast(ok ? "공유 문구를 복사했어요. 단톡방에 붙여넣으세요 🔗" : "복사가 막혔어요. 주소창의 링크를 복사해 주세요.");
      });
    });
    $("kakaoBtn").addEventListener("click", function () {
      copyText(buildText("kakao")).then(function (ok) { toast(ok ? "카톡용 문구를 복사했어요 💬" : "복사가 막혔어요."); });
    });
    $("threadBtn").addEventListener("click", function () {
      copyText(buildText("thread")).then(function (ok) { toast(ok ? "스레드 문구를 복사했어요 🧵" : "복사가 막혔어요."); });
    });
    $("shareBtn").addEventListener("click", function () {
      if (!last) return;
      var data = { title: "선물 금액 판정소", text: buildText("group"), url: shareUrl() };
      if (navigator.canShare && navigator.canShare({ url: shareUrl() })) {
        navigator.share(data).catch(function () {});
      } else {
        copyText(buildText("group") + "\n" + shareUrl());
        toast("공유 문구를 복사했어요.");
      }
    });
    $("againBtn").addEventListener("click", function () {
      $("formArea").scrollIntoView({ behavior: "smooth", block: "start" });
    });

    var info = decodeScenario();
    if (info) showBanner(info);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
