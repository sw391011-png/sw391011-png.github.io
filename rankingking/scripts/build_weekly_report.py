# -*- coding: utf-8 -*-
"""주간 리포트 HTML 생성. 기존 tools/build_weekly.py와 별개(추가만).
사용: python3 build_weekly_report.py --input top5.json [--date YYYY-MM-DD]
출력: rankingking/report/weekly/{YYYY-WW}/index.html + og.png
"""
import argparse, datetime, html, json, os, sys, urllib.parse
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from report_og_image import build_og_image

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--input", required=True)
    ap.add_argument("--date", default=datetime.date.today().isoformat())
    args = ap.parse_args()
    day = datetime.date.fromisoformat(args.date)
    iso = day.isocalendar(); week = f"{iso[0]}-W{iso[1]:02d}"
    with open(args.input, encoding="utf-8") as f:
        top5 = json.load(f)
    base = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    out_dir = os.path.join(base, "report", "weekly", week)
    os.makedirs(out_dir, exist_ok=True)
    title = f"{week} 급상승 TOP {len(top5)}"
    desc = "이번 주 가장 많이 오른 상품을 모았어요."
    items = "\n".join(
        f'<li>{html.escape(str(i["name"]))} '
        f'<span class="price">{int(i["price"]):,}원</span> '
        f'({html.escape(str(i["mall"]))})</li>' for i in top5)
    with open(os.path.join(base, "templates", "weekly_report.html"), encoding="utf-8") as f:
        page = f.read()
    page = (page.replace("{{TITLE}}", html.escape(title))
                .replace("{{DESCRIPTION}}", html.escape(desc))
                .replace("{{OG_IMAGE}}", "og.png")
                .replace("{{ITEMS}}", items)
                .replace("{{SHARE_TEXT}}", urllib.parse.quote(title)))
    with open(os.path.join(out_dir, "index.html"), "w", encoding="utf-8") as f:
        f.write(page)
    build_og_image(title, os.path.join(out_dir, "og.png"))
    print(os.path.join(out_dir, "index.html"))

if __name__ == "__main__":
    main()
