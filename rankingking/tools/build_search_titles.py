"""상품 검색(search.html)의 초성 검색용 제목 목록을 만든다.

Pagefind 색인과 같은 폴더의 페이지에서 <title> 과 canonical 주소만 뽑아
rankingking/pagefind/titles.json 에 쓴다. <main> 이 없는 페이지는 Pagefind 색인과 똑같이 뺀다.
.github/workflows/rankingking-search.yml 이 Pagefind 색인을 만든 바로 뒤에 돌린다.

  python3 rankingking/tools/build_search_titles.py
"""
import html
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]          # rankingking/
DIRS = ["item", "malls", "vs", "weekly", "compare", "daily-top1", "daiso-category", "daiso-code",
        "daiso-checklist", "season", "newyear", "car-rank", "gift", "history", "archive", "yearend"]
OUT = ROOT / "pagefind" / "titles.json"

TITLE = re.compile(r"<title>(.*?)</title>", re.S | re.I)
CANON = re.compile(r'<link rel="canonical" href="([^"]+)"', re.I)


def main():
    rows = []
    for d in DIRS:
        folder = ROOT / d
        if not folder.is_dir():
            continue
        for path in sorted(folder.rglob("*.html")):
            text = path.read_text(encoding="utf-8", errors="ignore")
            if "<main" not in text:
                continue
            t = TITLE.search(text)
            if not t:
                continue
            title = html.unescape(t.group(1)).split(" | ")[0].strip()
            c = CANON.search(text)
            url = c.group(1) if c else "/rankingking/" + path.relative_to(ROOT).as_posix()
            url = re.sub(r"^https://sw391011-png\.github\.io", "", url)
            rows.append([title, url])
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(rows, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"titles.json: {len(rows)}개")


if __name__ == "__main__":
    main()
