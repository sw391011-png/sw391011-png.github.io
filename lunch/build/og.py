#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""메뉴·상황별 공유 OG 이미지(800x420 PNG) 생성 → og/{slug}.png"""
import os, json, math
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
FONT = '/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Regular.ttf'
EMOJI = '/usr/share/fonts/truetype/noto/NotoColorEmoji.ttf'
INK = (36, 26, 18)
MUTED = (125, 106, 89)
BRAND = (224, 82, 15)

W, H = 800, 420


def font(size):
    return ImageFont.truetype(FONT, size)


def emoji_image(ch, size):
    """NotoColorEmoji는 109px 비트맵만 지원해서 크게 그린 뒤 줄인다."""
    f = ImageFont.truetype(EMOJI, 109)
    tmp = Image.new('RGBA', (300, 300), (0, 0, 0, 0))
    d = ImageDraw.Draw(tmp)
    d.text((20, 20), ch, font=f, embedded_color=True)
    box = tmp.getbbox()
    if not box:
        return None
    tmp = tmp.crop(box)
    w = size
    h = max(1, int(size * tmp.height / tmp.width))
    return tmp.resize((w, h), Image.LANCZOS)


def round_rect(d, box, r, fill):
    d.rounded_rectangle(box, radius=r, fill=fill)


def gradient(d):
    top = (255, 248, 240)
    bot = (255, 227, 203)
    for y in range(H):
        t = y / (H - 1)
        c = tuple(int(top[i] + (bot[i] - top[i]) * t) for i in range(3))
        d.line([(0, y), (W, y)], fill=c)


def make(menu, path):
    img = Image.new('RGB', (W, H), (255, 248, 240))
    d = ImageDraw.Draw(img)
    gradient(d)

    # 장식 원
    d.ellipse([W - 330, -120, W + 90, 300], fill=(255, 240, 226))
    d.ellipse([W - 250, 210, W + 60, 470], fill=(255, 233, 211))
    d.ellipse([-70, H - 120, 120, H + 70], fill=(255, 238, 222))

    # 브랜드
    d.text((62, 53), '오늘 뭐 먹지?', font=font(26), fill=BRAND)

    # 제목
    name = menu['n']
    size = 52 if len(name) <= 11 else 44 if len(name) <= 15 else 36
    d.text((60, 108), name, font=font(size), fill=INK, stroke_width=1, stroke_fill=INK)

    sub = menu.get('sub', '칼로리·가격 · 점심·저녁·야식 메뉴 추천')
    d.text((62, 108 + size + 22), sub, font=font(23), fill=MUTED)

    # 정보 칩
    chips = menu.get('chips', [])
    x = 62
    y = 288 if len(chips) <= 2 else 274
    for c in chips:
        f = font(22)
        tw = d.textlength(c, font=f)
        w = int(tw) + 44
        round_rect(d, [x, y, x + w, y + 46], 23, (255, 255, 255))
        d.text((x + 22, y + 9), c, font=f, fill=INK)
        x += w + 12

    # 오른쪽 일러스트(이모지)
    d.ellipse([W - 292, 96, W - 52, 336], fill=(255, 255, 255))
    d.ellipse([W - 276, 112, W - 68, 320], fill=(255, 246, 236))
    em = emoji_image(menu.get('e', '🍽️'), 150)
    if em:
        img.paste(em, (W - 292 + (240 - em.width) // 2, 96 + (240 - em.height) // 2), em)

    # 하단
    d.text((62, H - 62), 'sw391011-png.github.io/lunch', font=font(20), fill=(163, 140, 120))
    d.text((W - 250, H - 62), '상황별 메뉴 룰렛 · 무료', font=font(20), fill=(163, 140, 120))

    img = img.quantize(colors=96, method=Image.MEDIANCUT).convert('RGB')
    img.save(path, optimize=True)


def main():
    data = json.load(open(os.path.join(ROOT, 'data', 'menus.json'), encoding='utf-8'))
    sit = json.load(open(os.path.join(ROOT, 'data', 'situations.json'), encoding='utf-8'))
    out = os.path.join(ROOT, 'og')
    os.makedirs(out, exist_ok=True)
    total = 0
    for m in data['menus']:
        p = os.path.join(out, m['slug'] + '.png')
        make({'n': m['n'], 'e': m['e'], 'sub': '%s · 점심·저녁·야식 메뉴 추천' % m['t'],
              'chips': [m['price'], '약 %dkcal' % m['k']]}, p)
        total += os.path.getsize(p)
    for s in sit:
        p = os.path.join(out, 's-' + s['slug'] + '.png')
        make({'n': s['label'], 'e': s['emoji'], 'sub': s['ogsub'],
              'chips': [s['chip1'], s['chip2']]}, p)
        total += os.path.getsize(p)
    print('og:', len(data['menus']) + len(sit), 'files, %.1f MB' % (total / 1024 / 1024))


if __name__ == '__main__':
    main()
