"""인스타그램 카드뉴스(1080×1080) 7장 + 몰별 '오늘 1위' 카드(1080×1080·1080×1920).

    python3 rankingking/tools/growth/social_cards.py            # 오늘 카드뉴스 7장 + 다이소·올리브영 1위 카드
    python3 rankingking/tools/growth/social_cards.py --mall musinsa

출력: growth-out/social/cards/{YYYYMMDD}/
  01_cover.png … 07_outro.png       이번 주(오늘 기준) 급상승 TOP 5 카드뉴스
  rank_{몰}_square.png / rank_{몰}_story.png   "오늘 {몰} 1위는 이거" (인스타 피드·스토리/숏츠 표지)
  caption.txt                       게시 문구(설명란 링크에 UTM 포함)

상품 사진은 쓰지 않는다(타사 이미지). 순위·이름·가격·이유는 수집한 사실 정보만 쓴다.
"""
import argparse

from common import (BASE, OUT, font, hanji, load, log_line, logo, mall_top, now, rising_top, short, utm,
                    won, wrap, write)

INK, MUTED, ACCENT, RED = (28, 28, 32), (96, 92, 84), (37, 72, 187), (200, 54, 44)
SQ = (1080, 1080)
STORY = (1080, 1920)


def _frame(size, seed):
    from PIL import ImageDraw
    img = hanji(size, seed=seed)
    d = ImageDraw.Draw(img)
    w, h = size
    d.rectangle([40, 40, w - 40, h - 40], outline=(120, 104, 80), width=3)
    return img, d


def _foot(img, d, text="sw391011-png.github.io/rankingking"):
    w, h = img.size
    f = font(30, bold=False)
    d.text(((w - d.textlength(text, font=f)) / 2, h - 100), text, font=f, fill=MUTED)


def cover(day, items):
    img, d = _frame(SQ, 1)
    logo(img, (90, 90), 72)
    d.text((90, 300), "이번 주", font=font(64), fill=MUTED)
    d.text((90, 380), "급상승 TOP 5", font=font(120), fill=INK)
    d.text((90, 540), f"{day.month}월 {day.day}일 아침 기준", font=font(44, bold=False), fill=MUTED)
    mall_names = sorted({x["label"] for x in items})
    d.text((90, 640), "어제보다 순위가 가장 많이 오른 상품", font=font(42, bold=False), fill=INK)
    if mall_names:
        d.text((90, 700), " · ".join(mall_names[:4]) + " 랭킹", font=font(40, bold=False), fill=ACCENT)
    d.text((90, 860), "넘겨서 보기 →", font=font(44), fill=RED)
    _foot(img, d)
    return img


def item_card(n, x):
    img, d = _frame(SQ, 10 + n)
    logo(img, (90, 90), 56)
    d.text((90, 210), f"{n}", font=font(220), fill=RED)
    d.text((300, 260), f"{x['label']} · {short(x['tab'], 12)}", font=font(44, bold=False), fill=MUTED)
    d.text((300, 320), f"{x['prev']}위 → {x['rank']}위  (▲{x['up']})", font=font(52), fill=ACCENT)
    y = 520
    for line in wrap(d, x["name"], font(64), 900, 3):
        d.text((90, y), line, font=font(64), fill=INK)
        y += 84
    if x["price"]:
        d.text((90, y + 20), won(x["price"]), font=font(72), fill=INK)
        y += 110
    if x.get("why"):
        for line in wrap(d, "이유: " + x["why"], font(38, bold=False), 900, 2):
            d.text((90, y + 30), line, font=font(38, bold=False), fill=MUTED)
            y += 52
    d.text((90, 960 - 40), "관측 당시 표시가 · 쿠폰·배송비 제외", font=font(28, bold=False), fill=MUTED)
    return img


def outro():
    img, d = _frame(SQ, 99)
    logo(img, (90, 90), 72)
    d.text((90, 330), "19개 쇼핑몰 순위를", font=font(72), fill=INK)
    d.text((90, 420), "매일 아침 한곳에서", font=font(72), fill=INK)
    d.text((90, 560), "가격 변동 기록 · 몰별 최저가 비교 · 찜 가격 알림", font=font(38, bold=False), fill=MUTED)
    d.text((90, 720), "프로필 링크 → 랭킹킹", font=font(56), fill=RED)
    _foot(img, d)
    return img


def rank_card(key, size):
    tops = mall_top(key, 3, "daily")   # 일간 탭이 있으면 일간(다이소 첫 탭은 급상승이라)
    if not tops:
        return None
    t = tops[0]
    w, h = size
    img, d = _frame(size, 50 + (h > w))
    logo(img, (90, 90), 64)
    top = 260 if h == w else 420
    d.text((90, top), f"오늘 {t['label']}", font=font(84), fill=INK)
    d.text((90, top + 110), "1위는 이거", font=font(110), fill=RED)
    y = top + 290
    for line in wrap(d, t["name"], font(62), w - 180, 3):
        d.text((90, y), line, font=font(62), fill=INK)
        y += 82
    if t["price"]:
        d.text((90, y + 16), won(t["price"]), font=font(76), fill=ACCENT)
        y += 120
    if h > w:   # 스토리·숏츠 표지에는 2·3위도 한 줄씩
        y += 60
        for o in tops[1:]:
            d.text((90, y), f"{o['rank']}위  {short(o['name'], 22)}", font=font(46, bold=False), fill=INK)
            y += 70
    ts = str(t.get("updatedAt") or "")[:10]
    d.text((90, h - 170), f"{ts} 아침 · {t['label']} 공식 랭킹 기준", font=font(32, bold=False), fill=MUTED)
    _foot(img, d)
    return img


def caption(day, items, malls_done):
    lines = [f"이번 주 급상승 TOP 5 ({day.month}월 {day.day}일 아침 기준)", ""]
    for i, x in enumerate(items, 1):
        lines.append(f"{i}. [{x['label']}] {short(x['name'], 40)} — {x['prev']}위→{x['rank']}위" + (f", {won(x['price'])}" if x["price"] else ""))
    lines += ["", "순위·가격은 각 쇼핑몰 공식 랭킹에서 매일 아침 관측한 값입니다(쿠폰·배송비 제외).",
              "전체 순위와 가격 기록은 프로필 링크의 랭킹킹에서 볼 수 있어요.",
              "", "링크: " + utm(BASE, "instagram"), "", "#랭킹킹 #쇼핑랭킹 #인기상품 " + " ".join("#" + m.replace(" ", "") + "랭킹" for m in malls_done)]
    return "\n".join(lines) + "\n"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--mall", action="append", help="1위 카드를 만들 몰(여러 번 가능). 기본: daiso, oliveyoung")
    args = ap.parse_args()
    today = now().date()
    folder = OUT / "social" / "cards" / today.strftime("%Y%m%d")
    folder.mkdir(parents=True, exist_ok=True)
    items, rdate = rising_top(5)
    made = []
    if items:
        cover(today, items).save(folder / "01_cover.png", optimize=True)
        for i, x in enumerate(items, 1):
            item_card(i, x).save(folder / f"{i + 1:02d}_item{i}.png", optimize=True)
        outro().save(folder / f"{len(items) + 2:02d}_outro.png", optimize=True)
        made += sorted(p.name for p in folder.glob("0*.png"))
    malls_done = []
    for key in args.mall or ["daiso", "oliveyoung"]:
        sq, st = rank_card(key, SQ), rank_card(key, STORY)
        if sq:
            sq.save(folder / f"rank_{key}_square.png", optimize=True)
            st.save(folder / f"rank_{key}_story.png", optimize=True)
            made += [f"rank_{key}_square.png", f"rank_{key}_story.png"]
            malls_done.append(load(key)["label"])
    write(folder / "caption.txt", caption(today, items, malls_done))
    log_line("social_cards", folder=str(folder), files=made, rising_date=rdate)


if __name__ == "__main__":
    main()
