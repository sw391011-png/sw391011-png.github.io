"""상품 검색(search.html)의 초성 검색용 목록 두 개를 만든다.

Pagefind 색인과 같은 폴더의 페이지에서
- rankingking/pagefind/titles.json: <title> 과 canonical 주소 (초성에 맞는 낱말이 없을 때 쓰는 예비 목록)
- rankingking/pagefind/words.json: <main> 본문의 한글 낱말과 그 낱말이 나오는 페이지 수, 많은 순.
  'ㄷㅇㅅ' 처럼 초성만 치면 초성이 같은 낱말 중 가장 많이 나오는 '다이소'를 골라 그 낱말로 검색한다.
<main> 이 없는 페이지는 Pagefind 색인과 똑같이 뺀다.
.github/workflows/rankingking-search.yml 이 Pagefind 색인을 만든 바로 뒤에 돌린다.

  python3 rankingking/tools/build_search_titles.py
"""
import html
import json
import re
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]          # rankingking/
DIRS = ["item", "malls", "vs", "weekly", "compare", "daily-top1", "daiso-category", "daiso-code",
        "daiso-checklist", "season", "newyear", "car-rank", "gift", "history", "archive", "yearend"]
OUT = ROOT / "pagefind" / "titles.json"
WORDS_OUT = ROOT / "pagefind" / "words.json"

MAIN = re.compile(r"<main\b.*?</main>", re.S | re.I)
SKIP = re.compile(r"<(script|style|svg|table)\b.*?</\1>", re.S | re.I)
TAG = re.compile(r"<[^>]+>")
HANGUL_WORD = re.compile(r"[가-힣]{2,8}")
TITLE = re.compile(r"<title>(.*?)</title>", re.S | re.I)
CANON = re.compile(r'<link rel="canonical" href="([^"]+)"', re.I)


def main():
    rows = []
    df = Counter()
    for d in DIRS:
        folder = ROOT / d
        if not folder.is_dir():
            continue
        for path in sorted(folder.rglob("*.html")):
            text = path.read_text(encoding="utf-8", errors="ignore")
            m = MAIN.search(text)
            if not m:
                continue
            body = html.unescape(TAG.sub(" ", SKIP.sub(" ", m.group(0))))
            df.update(set(HANGUL_WORD.findall(body)))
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
    words = sorted(df.items(), key=lambda x: (-x[1], x[0]))
    WORDS_OUT.write_text(json.dumps(words, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"titles.json: {len(rows)}개 · words.json: {len(words)}개")


if __name__ == "__main__":
    main()
