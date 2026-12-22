"""🎁 예산별 선물 추천 페이지 (gift/) — build_static.py 가 매일 함께 만든다.

- gift/{예산}.html : 예산 5구간마다 한 장. 받는 사람(연인·부모님·친구·직장 동료·아이)별로 오늘 랭킹 상품 6개씩,
                     예산에 맞춘 고르는 법·자주 묻는 질문, 다른 예산·설 선물·선물 고르기로 가는 내부 링크.
- gift/index.html  : 손으로 만든 선물 고르기 화면은 그대로 두고, `<!-- GIFT-STATIC:start/end -->` 사이에
                     예산별 오늘의 선물 6개씩(정적 HTML)을, `<!-- GIFT-JSONLD:start/end -->` 사이에 구조화 데이터를 쓴다.
                     자바스크립트 없이도(검색엔진에도) 실제 상품 목록이 보이게 하려는 것이다.

상품 고르는 규칙은 gift/gift.js 와 같다(예산 구간, 받는 사람 낱말·몰, 선물로 어색한 소모품 제외, 몰 안 순위 점수).
다만 정적 페이지는 마켓플레이스(네이버·알리익스프레스)를 뺀다. 같은 상품도 판매자마다 이름·가격이 달라
'오늘의 선물'로 고정해 보여 주기에는 흔들리기 때문이다(build_static.BUDGET_SKIP 과 같은 이유).

build_static 의 도우미(page, season_row, data, OUTPUT …)를 그대로 쓰려고 모듈 자체를 인자로 받는다
(build_static 을 __main__ 으로 실행할 때 다시 import 하면 OUTPUT 이 둘로 갈라지기 때문이다).
"""
from html import escape
import re

GIFT_DIR = "gift"
PER_SECTION = 6
MIN_SECTION = 3          # 받는 사람 칸에 후보가 이보다 적으면 그 칸은 뺀다
MIN_INDEXABLE = 12       # 한 예산 페이지의 상품이 이보다 적으면 noindex(빈약한 페이지로 색인받지 않게)

# gift.js BUDGETS 와 같은 구간·번호(번호는 선물 고르기 화면 주소 ?b= 값이다).
BUDGETS = (
    dict(b="1", slug="under-10000", lo=0, hi=10000, label="1만 원 이하", short="1만원 이하",
         h1="1만원 이하 선물 추천",
         title="1만원 이하 선물 추천 — 연인·부모님·친구·동료별 오늘 랭킹 선물 ({date}) | 랭킹킹",
         desc=("1만원 이하로 줄 만한 선물을 다이소·올리브영·카카오 선물하기·컬리 등 쇼핑몰 랭킹에서 매일 골라 "
               "받는 사람별로 정리했습니다. 직장 동료 간식, 친구 소품, 아이 선물까지 가격·순위·판매처를 한 번에 비교하세요."),
         tips=("1만원 이하 선물은 '쓰고 없어지는 것'이 부담이 없습니다. 핸드크림·립밤·간식처럼 취향을 덜 타는 품목이 "
               "무난하고, 여러 명에게 돌릴 때는 같은 상품을 묶음으로 사면 개당 가격이 내려가는 경우가 많습니다.",
               "다이소·노브랜드 상품은 매장 재고가 지점마다 다르니, 온라인 순위만 보고 가기 전에 매장 재고를 확인하세요. "
               "모바일 쿠폰(카카오 선물하기)은 배송비가 없어 1만원 안쪽 선물에서 특히 유리합니다."),
         faq=(("1만원 이하 선물로 무엇이 가장 무난한가요?",
               "받는 사람을 잘 모를수록 간식·핸드크림·립밤처럼 누구나 쓰는 소모품이 안전합니다. 아래 '직장 동료'와 "
               "'친구' 칸이 그런 상품 위주입니다."),
              ("배송비 때문에 1만원을 넘으면 어떻게 하나요?",
               "표시 가격에는 배송비가 들어 있지 않습니다. 무료배송 기준이 있는 몰은 여러 개를 함께 사거나, "
               "배송비가 없는 모바일 쿠폰·매장 픽업을 고르면 예산 안에서 맞출 수 있습니다."))),
    dict(b="2", slug="10000-30000", lo=10001, hi=30000, label="1~3만 원", short="3만원",
         h1="3만원 선물 추천 (1~3만원대)",
         title="3만원 선물 추천 — 1~3만원대 연인·부모님·친구 선물 오늘 랭킹 ({date}) | 랭킹킹",
         desc=("2~3만원대 선물을 올리브영·무신사·카카오 선물하기·컬리 등 쇼핑몰 랭킹에서 매일 골라 받는 사람별로 "
               "정리했습니다. 연인·부모님·친구·직장 동료 선물을 가격과 몰 순위로 비교하고 판매처에서 바로 확인하세요."),
         tips=("1~3만원대는 선물 예산으로 가장 많이 쓰는 구간이라 고를 것이 많습니다. 향수·디퓨저·핸드크림 기획세트처럼 "
               "포장이 갖춰진 상품을 고르면 따로 포장할 필요가 없습니다.",
               "같은 상품이 몰마다 구성(용량·증정품)이 다르게 팔리는 경우가 많습니다. 가격만 보지 말고 구성품을 같이 비교하고, "
               "설 선물이라면 명절 직전 택배 마감일을 주문 전에 확인하세요."),
         faq=(("3만원 선물로 부모님께 드릴 만한 것이 있나요?",
               "건강식품·차·견과·주방용품이 이 예산에서 많이 팔립니다. 아래 '부모님' 칸은 컬리·이마트·코스트코 등에서 "
               "그런 상품을 몰 순위 순으로 골랐습니다."),
              ("3만원 선물은 기획세트와 단품 중 무엇이 나을까요?",
               "받는 사람이 쓰는 브랜드를 알면 단품, 모르면 여러 가지가 든 기획세트가 실패가 적습니다. "
               "기획세트는 증정품 구성이 자주 바뀌니 결제 전에 구성을 다시 확인하세요."))),
    dict(b="3", slug="30000-50000", lo=30001, hi=50000, label="3~5만 원", short="5만원",
         h1="5만원 선물 추천 (3~5만원대)",
         title="5만원 선물 추천 — 3~5만원대 부모님·연인 선물 오늘 랭킹 ({date}) | 랭킹킹",
         desc=("3~5만원대 선물을 쇼핑몰 랭킹에서 매일 골라 받는 사람별로 정리했습니다. 부모님 건강식품·선물세트, "
               "연인 향수·니트, 친구 홈카페 용품까지 가격·몰 순위·판매처를 한 번에 비교하세요."),
         tips=("3~5만원대는 설·생일처럼 격식을 갖춘 선물에 많이 쓰는 구간입니다. 선물세트는 구성품 수량과 원산지, "
               "유통기한을 확인하고, 의류는 교환이 쉬운지(사이즈 교환 기간)를 먼저 보세요.",
               "같은 예산이라면 오래 쓰는 물건(텀블러·담요·주방용품)이 기억에 남고, 먹거리는 받는 집 식구 수를 생각해 "
               "용량을 고르면 좋습니다."),
         faq=(("5만원 선물로 설 선물세트를 사도 되나요?",
               "네. 이 구간에 홍삼·견과·한과 같은 명절 선물세트가 많습니다. 더 많은 명절 상품은 설 선물세트 랭킹에서 "
               "따로 모아 볼 수 있습니다."),
              ("옷이나 신발을 선물해도 될까요?",
               "사이즈를 정확히 알 때만 권합니다. 모를 때는 머플러·장갑처럼 사이즈가 없는 패션 잡화가 안전합니다."))),
    dict(b="4", slug="50000-100000", lo=50001, hi=100000, label="5~10만 원", short="10만원",
         h1="10만원 선물 추천 (5~10만원대)",
         title="10만원 선물 추천 — 5~10만원대 부모님·연인 선물 오늘 랭킹 ({date}) | 랭킹킹",
         desc=("5~10만원대 선물을 쇼핑몰 랭킹에서 매일 골라 받는 사람별로 정리했습니다. 부모님 건강·안마 용품과 "
               "한우·과일 선물세트, 연인 향수·가방까지 가격과 몰 순위로 비교하세요."),
         tips=("5~10만원대는 가격 차이가 큰 구간이라 같은 상품도 몰마다 값이 다를 수 있습니다. 랭킹킹의 상품별 가격 기록이나 "
               "최저가 비교로 평소 가격을 확인한 뒤 사면 거품 할인을 피할 수 있습니다.",
               "가전·안마기처럼 값이 나가는 선물은 A/S 기간과 정품 여부(공식 판매처)를 확인하세요."),
         faq=(("10만원 선물로 부모님께 무엇을 많이 드리나요?",
               "건강식품, 안마·찜질 용품, 정육·과일 선물세트가 많이 팔립니다. 아래 '부모님' 칸에서 오늘 몰 순위가 "
               "높은 상품을 볼 수 있습니다."),
              ("비싼 선물은 언제 사는 것이 좋나요?",
               "명절 직전에는 택배가 밀리고 할인도 줄어드는 편입니다. 가격 기록이 있는 상품은 최근 최저가와 비교해 보고 "
               "미리 사 두는 것이 안전합니다."))),
    dict(b="5", slug="over-100000", lo=100001, hi=500000, label="10만 원 이상", short="10만원 이상",
         h1="10만원 이상 선물 추천",
         title="10만원 이상 선물 추천 — 부모님·연인 고급 선물 오늘 랭킹 ({date}) | 랭킹킹",
         desc=("10만원이 넘는 선물(50만원까지)을 쇼핑몰 랭킹에서 매일 골라 받는 사람별로 정리했습니다. 가전·건강용품·브랜드 잡화처럼 "
               "값이 나가는 선물을 몰 순위와 가격으로 비교하고 공식 판매처에서 확인하세요."),
         tips=("10만원이 넘는 선물은 공식 판매처에서 사는 것이 가장 안전합니다. 아래 카드의 '공식 상품' 링크는 각 몰의 "
               "상품 페이지로 바로 이어집니다.",
               "가전은 설치·배송 일정을, 의류·잡화는 교환·반품 조건을 결제 전에 확인하세요. 할인율이 크게 붙은 상품은 "
               "상품별 가격 기록으로 평소 가격과 비교해 보세요."),
         faq=(("10만원 이상 선물은 어디서 사는 것이 안전한가요?",
               "브랜드 공식몰이나 공식 입점 판매처가 안전합니다. 랭킹킹은 각 몰 공식 랭킹에서 상품을 고르고 공식 상품 "
               "링크를 붙여 둡니다."),
              ("가격이 자주 바뀌나요?",
               "값이 나가는 상품일수록 쿠폰·카드 할인으로 결제 가격이 자주 바뀝니다. 표시 가격은 수집 시점 기준이니 "
               "결제 전에 판매처에서 다시 확인하세요."))),
)

# gift.js PEOPLE 과 같은 낱말·몰. '나에게'는 정적 페이지에서 쓰지 않는다.
PEOPLE = (
    ("lover", "연인", ("향수", "디퓨저", "캔들", "립밤", "립스틱", "틴트", "립글로", "쿠션", "퍼퓸", "니트", "머플러",
                      "목도리", "지갑", "가방", "스카프", "귀걸이", "목걸이", "반지", "주얼리", "무드등", "핸드크림",
                      "바디", "케이크", "초콜릿", "와인"),
     ("oliveyoung", "hwahae", "musinsa", "kakao", "uniqlo", "nike"),
     "연인 선물은 향·뷰티와 겨울 패션 잡화가 많이 팔립니다. 향수·립 제품은 취향을 타니 평소 쓰는 브랜드를 알면 그 브랜드로, "
     "모르면 핸드크림·바디 기획세트처럼 무난한 쪽이 실패가 적습니다."),
    ("parents", "부모님", ("홍삼", "건강", "영양", "비타민", "유산균", "안마", "마사지", "찜질", "온열", "전기요", "이불",
                         "담요", "선물세트", "한우", "과일", "견과", "꿀", "티백", "녹차", "홍차", "주방", "냄비",
                         "프라이팬", "내복", "장갑"),
     ("kurly", "emart", "costco", "kakao", "samsung", "hanssem", "nobrand"),
     "부모님 선물은 건강식품·먹거리 선물세트·겨울 온열 용품이 많이 팔립니다. 건강식품은 복용 중인 약과 겹치지 않는지, "
     "먹거리는 유통기한과 보관 방법을 확인하세요."),
    ("friend", "친구", ("캔들", "디퓨저", "핸드크림", "텀블러", "머그", "키링", "양말", "립밤", "간식", "과자", "젤리",
                       "초콜릿", "쿠키", "무드등", "스티커", "파우치", "방향제", "입욕"),
     ("daiso", "oliveyoung", "kakao", "musinsa", "kurly"),
     "친구 선물은 캔들·디퓨저·텀블러처럼 방에 두고 쓰는 소품과 간식이 많이 팔립니다. 여러 친구에게 돌린다면 같은 상품을 "
     "묶음으로 사면 개당 가격이 내려갑니다."),
    ("coworker", "직장 동료", ("핸드크림", "텀블러", "머그", "커피", "원두", "드립", "티백", "간식", "쿠키", "초콜릿",
                             "다이어리", "노트", "펜", "립밤", "마스크팩", "방향제", "파우치"),
     ("daiso", "oliveyoung", "kakao", "kurly"),
     "직장 동료 선물은 부담 없는 가격의 커피·차·간식·핸드크림이 무난합니다. 책상에서 바로 쓰는 물건이 좋고, "
     "향이 강한 제품은 피하는 편이 안전합니다."),
    ("kid", "아이", ("완구", "장난감", "인형", "레고", "블록", "퍼즐", "보드게임", "색칠", "스티커", "문구", "키즈", "유아",
                    "어린이", "아동", "그림책", "동화", "피규어", "캐릭터", "사탕"),
     ("daiso", "kakao", "yes24", "aladin"),
     "아이 선물은 블록·퍼즐·보드게임과 그림책이 많이 팔립니다. 완구는 포장에 적힌 사용 연령과 KC 인증을 확인하고, "
     "작은 부품이 있는 제품은 어린 아이에게 주지 마세요."),
)

SKIP = ("화장지", "휴지", "물티슈", "세제", "쓰레기", "봉투", "건전지", "생수", "라면", "즉석밥", "기저귀", "생리대",
        "샴푸 리필", "리필", "티슈", "고양이", "강아지", "사료", "반려", "차량용",
        # 아래는 정적 페이지에서 더한 것: 낱말이 걸려도 선물이 아닌 세탁·청소 용품과 큰 가전·가구
        "과탄산", "표백", "세탁", "섬유유연", "락스", "수세미", "행주", "원바디", "냉장고", "건조기",
        "침대", "매트리스", "옷장", "수납장", "책장", "데이베드", "소파", "식탁",
        "니트릴", "위생", "비닐", "지퍼백", "앞치마", "퍼프", "일회용", "도시락", "리유저블백", "키친타월", "바디 네트", "샤워볼", "탈취제", "이유식")
# 짧은 낱말이 다른 낱말 속에 묻혀 걸리는 경우: 이 글자들을 지운 뒤에 낱말을 센다.
# ('유틸리티백팩'의 '티백', '블렌드립'의 '드립', '원바디'·'바디수트'의 '바디', '펜슬'의 '펜')
FALSE_HITS = ("티백팩", "블렌드립", "원바디", "바디수트", "펜슬", "트리머", "클립")
# 아기·아이 옷(유니클로 BN·BT, '유아)')은 어른에게 주는 칸에 넣지 않는다.
KIDS_ONLY = re.compile(r"^\s*(BN|BT|BABY|KIDS|유아\)|키즈|아동)|베이비삭스|유아용|어린이용")
MALL_SKIP = ("kia", "hyundai", "naver", "aliexpress")
BEAUTY_MALLS = ("oliveyoung", "hwahae")

# 예산 상관없이 '선물'로 많이 찾는 낱말 — gift/index.html 의 예산별 오늘의 선물(받는 사람 구분 없음)에 쓴다.
GIFT_WORDS = tuple(sorted({w for _, _, words, _, _ in PEOPLE for w in words}))

GIFT_DONE = {}           # 경로 -> {"count": n, "indexed": bool}


def _text(p):
    c = p.get("category")
    if isinstance(c, dict):
        ct = " ".join(str(c.get(k)) for k in ("large", "middle", "small") if c.get(k))
    else:
        ct = str(c or "")
    return " ".join([str(p.get("name") or ""), ct, str(p.get("categoryText") or "")])


def _pool(bs):
    """몰별 랭킹 상품을 한 줄씩(같은 상품은 가장 앞선 순위 하나만) — gift.js loadPool 과 같다."""
    out = {}
    for key in bs.MALLS:
        if key in MALL_SKIP:
            continue
        try:
            mall = bs.data(key)
        except (OSError, ValueError):
            continue
        products = mall.get("products") or {}
        for tab_key, tab in (mall.get("tabs") or {}).items():
            items = tab.get("items") or []
            count = bs.num(tab.get("count")) or len(items) or 100
            for it in items:
                pid = str(it.get("id"))
                p = products.get(pid)
                rank = bs.num(it.get("rank"))
                price = bs.num(p.get("price")) if p else 0
                if not p or not isinstance(p.get("name"), str) or p.get("type") == "vehicle" or price <= 0 or rank < 1:
                    continue
                prev = out.get((key, pid))
                if prev and prev["rank"] <= rank:
                    continue
                out[(key, pid)] = {
                    "m": key, "ml": mall.get("label") or key, "id": pid, "p": p, "it": it,
                    "tabKey": tab_key, "tabLabel": tab.get("label") or tab_key,
                    "rank": rank, "n": count, "price": price, "text": _text(p),
                }
    return list(out.values())


def _hit(text, words):
    for fake in FALSE_HITS:
        text = text.replace(fake, " ")
    return sum(1 for w in words if w in text)


def _in_budget(x, b):
    return b["lo"] <= x["price"] <= b["hi"]


def _name_key(name):
    """[증정]·(옵션) 같은 꾸밈말을 떼고 비교한다 — '히트텍스카프'와 '히트텍스카프(패턴)'은 한 번만."""
    return re.sub(r"\s+|\[[^\]]*\]|\([^)]*\)", "", name)


def _round_robin(scored, limit, used=()):
    """점수 순으로 놓되 몰마다 2개까지 먼저(gift.js 와 같다), 같은 상품명은 한 번만.

    used 에 든 상품(같은 페이지의 앞 칸에 이미 나온 상품)은 건너뛴다.
    """
    scored.sort(key=lambda s: (-s[0], s[1]["rank"], s[1]["price"]))
    per, first, rest, names = {}, [], [], set()
    for _, x in scored:
        name = _name_key(x["p"]["name"])
        if name in names or (x["m"], x["id"]) in used or name in used:
            continue
        names.add(name)
        per[x["m"]] = per.get(x["m"], 0) + 1
        (first if per[x["m"]] <= 2 else rest).append(x)
    return (first + rest)[:limit]


def rank_for(pool, b, who, words, malls, used=()):
    """한 예산·받는 사람의 후보 순위(gift.js rank() 를 분위기 '상관없음'으로 옮긴 것)."""
    scored = []
    for x in pool:
        if not _in_budget(x, b) or any(w in x["text"] for w in SKIP):
            continue
        ph = _hit(x["text"], words)
        if not ph and (who == "kid" or x["m"] not in malls):
            continue
        if who == "kid" and x["m"] in BEAUTY_MALLS:   # 화장품 기획세트의 '스티커' 증정품에 걸리지 않게
            continue
        if who != "kid" and KIDS_ONLY.search(x["p"]["name"]):
            continue
        # gift.js 는 받는 사람 낱말이 없어도 그 사람 몰이면 분위기 낱말로 통과시킨다.
        # 정적 페이지는 분위기를 고르지 않으므로 받는 사람 낱말이 하나라도 있는 상품만 쓴다.
        if not ph:
            continue
        s = (1 - min(x["rank"], x["n"]) / (x["n"] + 1)) * 3
        s += min(ph, 2) * 3 + (1.5 if x["m"] in malls else 0)
        if x["m"] in ("aladin", "yes24") and who != "kid":
            s -= 1.5
        scored.append((s, x))
    return _round_robin(scored, PER_SECTION, used)


def rank_any(pool, b):
    """받는 사람 구분 없이 예산 안에서 선물 낱말이 있는 상품(gift/index.html 정적 목록용)."""
    scored = []
    for x in pool:
        if not _in_budget(x, b) or any(w in x["text"] for w in SKIP):
            continue
        h = _hit(x["text"], GIFT_WORDS)
        if not h:
            continue
        s = (1 - min(x["rank"], x["n"]) / (x["n"] + 1)) * 3 + min(h, 2) * 2
        if x["m"] in ("aladin", "yes24"):
            s -= 1.5
        scored.append((s, x))
    return _round_robin(scored, PER_SECTION)


def _picker(b, who=None):
    q = f"?b={b['b']}" + (f"&r={who}&m=any" if who else "")
    return f"{GIFT_DIR}/{q}"


def _abs(bs, path_with_query):
    """쿼리가 붙은 사이트 안 주소(gift/?b=2&r=parents)를 절대 주소로."""
    path, _, query = path_with_query.partition("?")
    return bs.site_url(path) + (("?" + query) if query else "")


def _item_ld(bs, x, canonical):
    p = x["p"]
    img = bs.image_url(p.get("image"))
    return {"@type": "Product", "name": p["name"], "url": p.get("productUrl") or canonical,
            **({"image": img} if img else {}),
            "offers": {"@type": "Offer", "price": x["price"], "priceCurrency": "KRW",
                       "availability": bs.stock_url(p), "url": p.get("productUrl") or canonical}}


def budget_page(bs, b, pool, item_index, when):
    path = f"{GIFT_DIR}/{b['slug']}.html"
    canonical = bs.site_url(path)
    sections, jump, all_items, people_used, used = [], [], [], [], set()
    for who, label, words, malls, note in PEOPLE:
        picks = rank_for(pool, b, who, words, malls, used)
        if len(picks) < MIN_SECTION:
            continue
        for x in picks:   # 한 페이지 안에서 같은 상품이 여러 칸에 되풀이되지 않게
            used.add((x["m"], x["id"]))
            used.add(_name_key(x["p"]["name"]))
        people_used.append(label)
        all_items.extend(picks)
        sid = f"for-{who}"
        jump.append(f'<a href="#{sid}">{escape(label)}</a>')
        cards = "".join(bs.season_row(x, item_index) for x in picks)
        more = (f'<a href="{escape(_abs(bs, _picker(b, who)))}">{escape(label)} 선물 더 보기 (선물 고르기)</a>')
        sections.append(
            f'<section class="ranking-section" id="{sid}">'
            f'<h2>{escape(b["short"])} {escape(label)} 선물 {len(picks)}개</h2>'
            f'<p class="ranking-basis">{escape(note)}</p>'
            f'<ul class="rk-cards" role="list">{cards}</ul>'
            f'<p class="ranking-links">{more}</p></section>')
    count = len(all_items)
    indexed = count >= MIN_INDEXABLE
    others = " · ".join(link_b(bs, o) for o in BUDGETS if o["slug"] != b["slug"])
    seasons = []
    for s in bs.SEASONS:
        if bs.season_active(s) and s["key"] in ("seollal", "christmas"):
            seasons.append(bs.link(s["path"], f'{s["emoji"]} {s["name"]}'))
    yearend = getattr(bs, "YEAREND_DONE", {}).get("path")
    if yearend:
        seasons.append(bs.link(yearend, "📅 2026 연말 결산"))
    lo_hi = f"{b['lo']:,}원~{b['hi']:,}원" if b["lo"] else f"{b['hi']:,}원 이하"
    who_text = "·".join(people_used) if people_used else "받는 사람"
    tips = "".join(f"<p>{escape(t)}</p>" for t in b["tips"])
    faq = "".join(f"<details><summary>{escape(q)}</summary><p>{escape(a)}</p></details>" for q, a in b["faq"])
    empty = ("" if count else
             '<p class="stale-badge" role="status">오늘은 이 예산에 맞는 선물 후보가 충분하지 않아 목록을 비워 두었습니다. '
             '다른 예산을 골라 보세요.</p>')
    content = (
        f'<section class="ranking-hero"><h1>🎁 {escape(b["h1"])} — 받는 사람별 오늘 랭킹 선물 {count}개</h1>'
        f'<p>{escape(b["desc"])}</p>'
        f'<p>관측 {escape(when)} 기준 · 가격 {escape(lo_hi)}인 상품 가운데 상품명·분류에 {escape(who_text)} 선물로 많이 찾는 '
        f'낱말이 있는 상품을 몰 공식 랭킹 순위가 높은 순으로 골랐습니다. 한 몰에서 2개를 넘지 않게 섞었고, 화장지·세제 같은 '
        f'생활 소모품은 뺐습니다. 카드 왼쪽 위 숫자는 그 몰 랭킹 순위입니다.</p>'
        f'{empty}'
        + (f'<nav class="ranking-jump" aria-label="받는 사람 바로가기">{"".join(jump)}</nav>' if jump else "")
        + f'<p class="ranking-links"><strong><a href="{escape(_abs(bs, _picker(b)))}">🎁 분위기까지 골라 선물 6개 추천받기</a></strong></p>'
        f'<p class="ranking-links">다른 예산: {others}</p>'
        + (f'<p class="ranking-links">{" · ".join(seasons)}</p>' if seasons else "")
        + '</section>'
        + "\n    ".join(sections)
        + f'<section><h2>{escape(b["short"])} 선물 고를 때 확인할 것</h2>{tips}'
        f'<p>{bs.link("guide.html", "랭킹킹 구매 가이드")} · {bs.link(bs.COMPARE_DIR + "/", "몰별 최저가 비교")}</p></section>'
        f'<section><h2>자주 묻는 질문</h2>{faq}'
        '<details><summary>이 목록은 어떻게 정하나요?</summary><p>매일 아침 19개 쇼핑몰 공식 랭킹을 모은 뒤, 예산 구간과 '
        '받는 사람별 낱말로 거르고 몰 안 순위가 높은 상품부터 놓습니다. 광고나 협찬으로 순서를 바꾸지 않습니다. '
        '네이버·알리익스프레스처럼 판매자마다 이름·가격이 다른 마켓플레이스 상품은 이 목록에서 뺐습니다.</p></details>'
        '<details><summary>가격은 실제 결제 가격과 같나요?</summary><p>각 쇼핑몰 랭킹에 표시된 가격이며 쿠폰·카드 할인·배송비는 '
        '반영하지 않았습니다. 결제 전에 판매처에서 최종 가격을 확인하세요.</p></details></section>'
    )
    title = b["title"].format(date=when)
    bs.page(path, title, b["desc"], content, ranking=True, noindex=not indexed, jsonld=bs.ld_json({
        "@context": "https://schema.org",
        "@graph": [
            {"@type": "CollectionPage", "@id": canonical + "#page", "url": canonical, "name": b["h1"],
             "description": b["desc"], "inLanguage": "ko-KR", "isPartOf": bs.website_ref()},
            {"@type": "BreadcrumbList", "@id": canonical + "#breadcrumb", "itemListElement": [
                {"@type": "ListItem", "position": 1, "name": bs.SITE, "item": bs.BASE},
                {"@type": "ListItem", "position": 2, "name": "예산별 선물", "item": bs.site_url(GIFT_DIR + "/")},
                {"@type": "ListItem", "position": 3, "name": b["h1"], "item": canonical}]},
            {"@type": "ItemList", "@id": canonical + "#gifts", "name": f'{b["h1"]} 오늘의 후보',
             "numberOfItems": count,
             "itemListElement": [{"@type": "ListItem", "position": i, "item": _item_ld(bs, x, canonical)}
                                 for i, x in enumerate(all_items, 1)]},
        ],
    }))
    bs.LAST_MOD[path] = bs.kst_now().date().isoformat()
    GIFT_DONE[path] = {"count": count, "indexed": indexed, "label": b["label"]}


def link_b(bs, b):
    return bs.link(f"{GIFT_DIR}/{b['slug']}.html", f"{b['short']} 선물")


def _replace(html, name, value):
    start, end = f"<!-- {name}:start -->", f"<!-- {name}:end -->"
    if start not in html or end not in html:
        raise ValueError(f"gift/index.html 에 {start} … {end} 표시가 없습니다")
    before, rest = html.split(start, 1)
    _, after = rest.split(end, 1)
    return f"{before}{start}\n{value}\n{end}{after}"


def _q_card(bs, x, item_index):
    """선물 고르기 결과 카드(gift.js card())와 같은 모양의 정적 카드."""
    p = x["p"]
    item_path = item_index.get((x["m"], x["id"]))
    if item_path:
        href = bs.site_url(item_path)
    elif p.get("productUrl") and bs.urlsplit(p["productUrl"]).scheme == "https":
        href = p["productUrl"]
    else:
        href = bs.site_url(f"malls/{x['m']}.html")
    img = bs.image_url(p.get("image"))
    pic = (f'<img src="{escape(img)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" '
           "onerror=\"this.style.visibility='hidden'\">" if img
           else '<span class="q-placeholder"></span>')
    meta = " · ".join([x["ml"], x["tabLabel"], f'{x["rank"]}위', f'{x["price"]:,}원'])
    rel = "" if item_path else ' rel="noreferrer"'
    return (f'<li class="q-card"><a href="{escape(href)}"{rel}>{pic}<span><strong>{escape(p["name"])}</strong>'
            f'<small>{escape(meta)}</small></span></a></li>')


def gift_index(bs, pool, item_index, when):
    """gift/index.html 의 정적 블록(예산별 오늘의 선물 6개씩)과 구조화 데이터만 다시 쓴다."""
    path = f"{GIFT_DIR}/"
    file = bs.ROOT / GIFT_DIR / "index.html"
    html = bs.OUTPUT.get(path) or file.read_text(encoding="utf-8")
    canonical = bs.site_url(path)
    blocks, ld_items = [], []
    for b in BUDGETS:
        picks = rank_any(pool, b)
        if not picks:
            continue
        ld_items.extend(picks)
        page_path = f"{GIFT_DIR}/{b['slug']}.html"
        cards = "".join(_q_card(bs, x, item_index) for x in picks)
        blocks.append(
            f'<section class="g-band" id="band-{b["slug"]}" aria-labelledby="h-{b["slug"]}">'
            f'<h3 id="h-{b["slug"]}">{escape(b["label"])} 선물</h3>'
            f'<ul class="q-products">{cards}</ul>'
            f'<p class="g-band-more"><a href="{escape(bs.site_url(page_path))}">{escape(b["h1"])} — 연인·부모님·친구·동료별로 보기 ⟶</a></p>'
            '</section>')
    seollal = next((s for s in bs.SEASONS if s["key"] == "seollal"), None)
    extra = []
    if seollal and bs.season_active(seollal):
        extra.append(f'<a href="{escape(bs.site_url(seollal["path"]))}">🧧 설 선물세트 랭킹</a>')
    yearend = getattr(bs, "YEAREND_DONE", {}).get("path")
    if yearend:
        extra.append(f'<a href="{escape(bs.site_url(yearend))}">📅 2026 연말 결산</a>')
    budget_links = " · ".join(
        f'<a href="{escape(bs.site_url(GIFT_DIR + "/" + b["slug"] + ".html"))}">{escape(b["short"])}</a>'
        for b in BUDGETS)
    static = (
        '<section class="q-panel g-static" aria-labelledby="gStaticTitle">'
        '<h2 id="gStaticTitle">예산별 오늘의 선물</h2>'
        f'<p class="q-muted">{escape(when)} 랭킹 기준 · 예산 구간마다 선물로 많이 찾는 상품 6개씩을 몰 공식 랭킹 순위가 높은 순으로 '
        '골랐어요(한 몰에서 2개까지). 받는 사람별로 보려면 예산 페이지를 열어 보세요. 가격은 결제 전에 판매처에서 한 번 더 확인하세요.</p>'
        f'<p class="g-band-links">예산별 페이지: {budget_links}</p>'
        + (f'<p class="g-band-links">{extra[0]} — 부모님·시댁·상사·거래처별 설 선물과 선물 한도 안내</p>'
           if extra and "seollal" in extra[0] else "")
        + "".join(blocks)
        + (f'<p class="g-band-links">{" · ".join(extra)}</p>' if extra else "")
        + '</section>')
    ld = bs.ld_json({"@context": "https://schema.org", "@graph": [
        {"@type": "CollectionPage", "@id": canonical + "#page", "url": canonical, "name": "예산별 선물 추천",
         "inLanguage": "ko-KR", "isPartOf": bs.website_ref()},
        {"@type": "ItemList", "@id": canonical + "#gifts", "name": "예산별 오늘의 선물", "numberOfItems": len(ld_items),
         "itemListElement": [{"@type": "ListItem", "position": i, "item": _item_ld(bs, x, canonical)}
                             for i, x in enumerate(ld_items, 1)]}]})
    html = _replace(html, "GIFT-STATIC", static)
    html = _replace(html, "GIFT-JSONLD", ld)
    html = re.sub(r'(<p class="g-updated">).*?(</p>)', lambda m: f"{m.group(1)}{escape(when)} 랭킹으로 갱신{m.group(2)}", html)
    bs.OUTPUT[path] = html
    bs.LAST_MOD[path] = bs.kst_now().date().isoformat()


def build(bs):
    """예산별 선물 페이지 5장과 gift/index.html 정적 블록을 만든다. 사이트맵에 넣을 경로 목록을 돌려준다."""
    GIFT_DONE.clear()
    try:
        when = bs.date_label(bs.data("index")["updatedAt"])
    except (OSError, ValueError, KeyError):
        when = ""
    item_index = {(m["m"], m["id"]): m["path"] for m in bs.ITEM_MADE}
    pool = _pool(bs)
    for b in BUDGETS:
        budget_page(bs, b, pool, item_index, when)
    gift_index(bs, pool, item_index, when)
    return [p for p, v in GIFT_DONE.items() if v["indexed"]]
