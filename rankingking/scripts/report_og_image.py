# -*- coding: utf-8 -*-
"""주간 리포트 og:image 1200x630 생성 (card_layout 색상 재사용)."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from card_layout import COLOR_BG_TEAL, COLOR_ACCENT_AMBER, COLOR_TEXT_WHITE, _font, FONT_TITLE, FONT_BODY
from PIL import Image, ImageDraw

def build_og_image(title, out_path):
    img = Image.new("RGB", (1200, 630), COLOR_BG_TEAL)
    d = ImageDraw.Draw(img)
    d.rectangle([80, 470, 280, 476], fill=COLOR_ACCENT_AMBER)
    d.text((80, 180), "랭킹킹 주간 리포트", font=_font(FONT_BODY, 40),
           fill=COLOR_ACCENT_AMBER, anchor="lm")
    d.text((80, 300), title, font=_font(FONT_TITLE, 64),
           fill=COLOR_TEXT_WHITE, anchor="lm")
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    img.save(out_path, optimize=True)
    return out_path

if __name__ == "__main__":
    print(build_og_image(sys.argv[1], sys.argv[2]))
