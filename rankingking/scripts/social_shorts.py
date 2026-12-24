# -*- coding: utf-8 -*-
"""쇼츠 15초 생성. card_layout 카드 7장을 세로 1080x1920으로 합성.
타임라인: 표지 2초 + 상품 5장 각 2초 + 마무리 3초 = 15초.
사용: python3 social_shorts.py --date YYYYMMDD --input top5.json
출력: rankingking/social/shorts/{YYYYMMDD}/short_{YYYYMMDD}.mp4
기존 social_shorts.py가 없어 신규로 만들었다.
"""
import argparse, json, os, subprocess, sys, tempfile
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from card_layout import build_daily_cards, COLOR_BG_TEAL
from PIL import Image

DURATIONS = [2, 2, 2, 2, 2, 2, 3]  # 합계 15초

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--date", required=True)
    ap.add_argument("--input", required=True)
    ap.add_argument("--out", default=None)
    args = ap.parse_args()
    with open(args.input, encoding="utf-8") as f:
        top5 = json.load(f)
    base = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    out = args.out or os.path.join(base, "social", "shorts", args.date,
                                   f"short_{args.date}.mp4")
    os.makedirs(os.path.dirname(out), exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        cards = build_daily_cards(args.date, top5, tmp)
        frames = []
        for i, card in enumerate(cards):
            canvas = Image.new("RGB", (1080, 1920), COLOR_BG_TEAL)
            canvas.paste(Image.open(card), (0, 420))
            frame = os.path.join(tmp, f"frame_{i:02d}.png")
            canvas.save(frame); frames.append(frame)
        concat = os.path.join(tmp, "concat.txt")
        with open(concat, "w", encoding="utf-8") as f:
            for frame, dur in zip(frames, DURATIONS):
                f.write(f"file '{frame}'\nduration {dur}\n")
            f.write(f"file '{frames[-1]}'\n")
        subprocess.run(["ffmpeg", "-y", "-f", "concat", "-safe", "0", "-i", concat,
                        "-vf", "fps=30,format=yuv420p", "-c:v", "libx264",
                        "-t", "15", out], check=True, capture_output=True)
    print(out)

if __name__ == "__main__":
    main()
