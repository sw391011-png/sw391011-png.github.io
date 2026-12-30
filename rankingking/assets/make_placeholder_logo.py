# -*- coding: utf-8 -*-
"""assets/logo.png 플레이스홀더 생성."""
import os
from PIL import Image, ImageDraw, ImageFont
here = os.path.dirname(os.path.abspath(__file__))
img = Image.new("RGBA", (240, 240), (242, 169, 59, 255))
d = ImageDraw.Draw(img)
try:
    font = ImageFont.truetype("/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc", 120)
except Exception:
    font = ImageFont.load_default()
d.text((120, 120), "랭", font=font, fill=(18, 38, 42, 255), anchor="mm")
img.save(os.path.join(here, "logo.png"))
print("logo.png 생성")
