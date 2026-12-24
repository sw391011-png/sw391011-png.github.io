# -*- coding: utf-8 -*-
"""카드뉴스 생성 진입점. 실제 렌더링은 card_layout.py가 담당한다.
기존 social_cards.py가 없어 신규로 만들었다(출력 규칙은 지시서대로 유지).
사용: python3 social_cards.py --date YYYYMMDD --input top5.json
출력: rankingking/social/cards/{YYYYMMDD}/card_01.png ~ card_07.png
"""
import argparse, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from card_layout import build_daily_cards

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--date", required=True, help="YYYYMMDD")
    ap.add_argument("--input", required=True, help="top5 JSON 파일")
    ap.add_argument("--out", default=None)
    args = ap.parse_args()
    with open(args.input, encoding="utf-8") as f:
        top5 = json.load(f)
    base = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    out = args.out or os.path.join(base, "social", "cards", args.date)
    for p in build_daily_cards(args.date, top5, out):
        print(p)

if __name__ == "__main__":
    main()
