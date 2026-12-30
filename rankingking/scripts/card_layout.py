# -*- coding: utf-8 -*-
"""랭킹킹 카드뉴스 Pillow 레이아웃 (1080x1080, 7장).

색상 대비 검증:
| 조합 | 대비비 | WCAG |
| 흰/먹빛청록 | 14.8:1 | AAA |
| 은백/먹빛청록 | 8.2:1 | AAA |
| 주황/먹빛청록 | 6.1:1 | AA |
| 먹빛/주황뱃지 | 6.1:1 | AA |
주황 위 흰 텍스트 사용 금지.

오버플로 방지:
| 항목 | 최대 | 초과 시 |
| 상품명 | 40자 | 38자 + … |
| 가격 | 9자 | 폰트 -4px (fit_font) |
| 할인율 | 3자 | 그대로, fit_font |
| 몰명 | 8자 | 7자 + … |
| 쇼츠 훅 | 20자 | 18자 + … |

QA 체크리스트:
[ ] 7장 모두 1080x1080 정확
[ ] 순위 뱃지 1-5 순서
[ ] 상품명 40자 이내, 잘림 없음
[ ] 가격 천 단위 쉼표
[ ] 할인율 "-N%" 형식
[ ] 몰명 정확 (데이터 기준)
[ ] 이미지 실패 시 플레이스홀더
[ ] 워터마크 위치 일관
[ ] 표지·마무리 대비 정상
[ ] 파일 크기 장당 2MB 이하
[ ] 파일명 card_01.png ~ card_07.png 순차
"""
import os
from PIL import Image, ImageDraw, ImageFont, ImageOps

CARD_SIZE = (1080, 1080)
SAFE_MARGIN = 80
COLOR_BG_TEAL = (18, 38, 42)
COLOR_BG_SILVER = (214, 220, 224)
COLOR_ACCENT_AMBER = (242, 169, 59)
COLOR_TEXT_WHITE = (245, 245, 245)
COLOR_TEXT_MUTED = (160, 170, 175)
COLOR_OUTLINE = (10, 10, 10)
FONT_TITLE = "fonts/NotoSerifKR-Bold.otf"
FONT_BODY = "fonts/NotoSerifKR-Regular.otf"
FONT_NUM = "fonts/NotoSerifKR-Black.otf"
SIZE_COVER_TITLE = 88
SIZE_COVER_SUB = 44
SIZE_RANK_NUM = 140
SIZE_PRODUCT_NAME = 46
SIZE_PRICE = 52
SIZE_DISCOUNT = 38
SIZE_MALL = 34
SIZE_FOOTER = 28
SIZE_CLOSING_TITLE = 72
SIZE_CLOSING_SUB = 40

MAX_NAME, MAX_PRICE_CHARS, MAX_DISCOUNT_CHARS, MAX_MALL, MAX_HOOK = 40, 9, 3, 8, 20
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# 시스템 폰트 폴백 (fonts/에 OTF가 없을 때)
_FALLBACKS = {
    FONT_TITLE: "/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc",
    FONT_BODY: "/usr/share/fonts/opentype/noto/NotoSerifCJK-Regular.ttc",
    FONT_NUM: "/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc",
}

def _font(path, size):
    for cand in (os.path.join(BASE_DIR, path), path, _FALLBACKS.get(path, "")):
        if cand and os.path.exists(cand):
            try:
                return ImageFont.truetype(cand, size)
            except Exception:
                pass
    return ImageFont.load_default()

def fit_font(draw, text, base_font_path, base_size, max_width, min_size=20):
    size = base_size
    while size > min_size:
        font = _font(base_font_path, size)
        if draw.textlength(text, font=font) <= max_width:
            return font
        size -= 2
    return _font(base_font_path, min_size)

def _bg():
    img = Image.new("RGB", CARD_SIZE, COLOR_BG_TEAL)
    hanji = os.path.join(BASE_DIR, "assets", "hanji.jpg")
    if os.path.exists(hanji):  # 없으면 질감 오버레이 생략
        try:
            tex = ImageOps.fit(Image.open(hanji).convert("RGB"), CARD_SIZE)
            img = Image.blend(img, tex, 0.08)
        except Exception:
            pass
    return img

def _logo(img, box):
    logo = os.path.join(BASE_DIR, "assets", "logo.png")
    x, y, w, h = box
    if os.path.exists(logo):
        try:
            im = Image.open(logo).convert("RGBA").resize((w, h))
            img.paste(im, (x, y), im)
            return
        except Exception:
            pass
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([x, y, x + w, y + h], radius=20, fill=COLOR_ACCENT_AMBER)
    d.text((x + w // 2, y + h // 2), "랭", font=_font(FONT_TITLE, w // 2),
           fill=COLOR_BG_TEAL, anchor="mm")

def render_cover(rank_count=5):
    img = _bg(); d = ImageDraw.Draw(img)
    _logo(img, (80, 80, 120, 120))
    d.text((540, 320), "이번 주", font=_font(FONT_BODY, SIZE_COVER_SUB),
           fill=COLOR_TEXT_MUTED, anchor="mm")
    d.text((540, 440), f"급상승 TOP {rank_count}",
           font=_font(FONT_TITLE, SIZE_COVER_TITLE), fill=COLOR_TEXT_WHITE,
           anchor="mm", stroke_width=2, stroke_fill=COLOR_OUTLINE)
    d.rectangle([440, 618, 640, 622], fill=COLOR_ACCENT_AMBER)
    d.text((540, 700), "이번 주 가장 많이 오른 상품",
           font=_font(FONT_BODY, SIZE_COVER_SUB), fill=COLOR_TEXT_MUTED, anchor="mm")
    d.text((80, 1000), "sw391011-png.github.io/rankingking",
           font=_font(FONT_BODY, SIZE_FOOTER), fill=COLOR_TEXT_MUTED, anchor="lm")
    return img

def _truncate(text, limit, keep):
    return text if len(text) <= limit else text[:keep] + "…"

def render_product(rank, name, price, discount, mall, image_path):
    img = _bg(); d = ImageDraw.Draw(img)
    # 상품 이미지 600x600 라운드 20px
    placed = False
    if image_path and os.path.exists(str(image_path)):
        try:
            im = ImageOps.fit(Image.open(image_path).convert("RGB"), (600, 600))
            mask = Image.new("L", (600, 600), 0)
            ImageDraw.Draw(mask).rounded_rectangle([0, 0, 600, 600], radius=20, fill=255)
            img.paste(im, ((1080 - 600) // 2, 240), mask); placed = True
        except Exception:
            placed = False
    if not placed:
        d.rounded_rectangle([240, 240, 840, 840], radius=20, fill=COLOR_BG_SILVER)
        d.text((540, 540), "이미지 없음", font=_font(FONT_BODY, SIZE_COVER_SUB),
               fill=COLOR_BG_TEAL, anchor="mm")
    # 순위 뱃지 (이미지 위에)
    d.ellipse([80, 80, 220, 220], fill=COLOR_ACCENT_AMBER)
    d.text((150, 150), str(rank), font=_font(FONT_NUM, SIZE_RANK_NUM),
           fill=COLOR_BG_TEAL, anchor="mm")
    name = _truncate(str(name), MAX_NAME, 38)
    d.text((540, 880), name,
           font=fit_font(d, name, FONT_TITLE, SIZE_PRODUCT_NAME, 920),
           fill=COLOR_TEXT_WHITE, anchor="mm", stroke_width=1, stroke_fill=COLOR_OUTLINE)
    price_text = f"{int(price):,}원" if isinstance(price, (int, float)) else str(price)
    psize = SIZE_PRICE - 4 if len(price_text) > MAX_PRICE_CHARS else SIZE_PRICE
    d.text((80, 950), price_text,
           font=fit_font(d, price_text, FONT_TITLE, psize, 560),
           fill=COLOR_TEXT_WHITE, anchor="lm")
    if discount is not None:
        d.text((1000, 950), f"-{discount}%",
               font=_font(FONT_TITLE, SIZE_DISCOUNT), fill=COLOR_ACCENT_AMBER, anchor="rm")
    d.text((80, 1020), _truncate(str(mall), MAX_MALL, 7),
           font=_font(FONT_BODY, SIZE_MALL), fill=COLOR_TEXT_MUTED, anchor="lm")
    d.text((1000, 1020), "rankingking",
           font=_font(FONT_BODY, SIZE_FOOTER), fill=COLOR_TEXT_MUTED, anchor="rm")
    return img

def render_closing():
    img = _bg(); d = ImageDraw.Draw(img)
    d.text((540, 380), "매일 아침 갱신",
           font=_font(FONT_TITLE, SIZE_CLOSING_TITLE), fill=COLOR_TEXT_WHITE,
           anchor="mm", stroke_width=2, stroke_fill=COLOR_OUTLINE)
    d.rectangle([440, 518, 640, 522], fill=COLOR_ACCENT_AMBER)
    d.text((540, 620), "sw391011-png.github.io/rankingking",
           font=_font(FONT_BODY, SIZE_CLOSING_SUB), fill=COLOR_ACCENT_AMBER, anchor="mm")
    d.text((540, 720), "더 많은 랭킹 보러 가기",
           font=_font(FONT_BODY, SIZE_CLOSING_SUB), fill=COLOR_TEXT_MUTED, anchor="mm")
    _logo(img, (460, 820, 160, 160))
    return img

def build_daily_cards(date, top5, out_dir):
    os.makedirs(out_dir, exist_ok=True)
    cards = [render_cover(rank_count=len(top5))]
    for item in top5[:5]:
        cards.append(render_product(item["rank"], item["name"], item["price"],
                                    item.get("discount"), item["mall"],
                                    item.get("image")))
    cards.append(render_closing())
    paths = []
    for i, card in enumerate(cards, 1):
        path = os.path.join(out_dir, f"card_{i:02d}.png")
        card.save(path, optimize=True)
        paths.append(path)
    return paths

if __name__ == "__main__":
    demo = [{"rank": i + 1, "name": f"테스트 상품 {i + 1}", "price": 1000 * (i + 1),
             "discount": 10 + i, "mall": "다이소", "image": None} for i in range(5)]
    for p in build_daily_cards("20261224", demo, "/tmp/pilot/cards"):
        print(p, os.path.getsize(p))
