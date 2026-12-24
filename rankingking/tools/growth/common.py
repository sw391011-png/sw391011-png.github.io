"""랭킹킹 배포 도구 공통 부분.

- 원자료는 rankingking/data/*.json 만 읽는다(수집기·빌드와 같은 파일).
- 결과물은 저장소 루트의 growth-out/ 에 쓴다(.gitignore 대상, 공개 사이트에 올라가지 않음).
  워크플로에서는 이 폴더를 Actions 아티팩트로 올린다.
- 이미지에는 쇼핑몰 상품 사진을 쓰지 않는다(타사 이미지 무단 사용 금지). 글자·도형·랭킹킹 자체 아이콘만 쓴다.
"""
from datetime import datetime, timedelta, timezone
import json
import os
from pathlib import Path
import random
import re
import sys

TOOLS = Path(__file__).resolve().parents[1]           # rankingking/tools
SITE = TOOLS.parent                                     # rankingking/
REPO = SITE.parent
DATA = SITE / "data"
OUT = Path(os.environ.get("GROWTH_OUT") or (REPO / "growth-out"))
BASE = "https://sw391011-png.github.io/rankingking/"
KST = timezone(timedelta(hours=9))

sys.path.insert(0, str(TOOLS))


def now():
    return datetime.now(KST)


def load(name):
    return json.loads((DATA / f"{name}.json").read_text(encoding="utf-8"))


def dump(path, obj):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(obj, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    return path


def write(path, text):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-8")
    return path


def utm(url, source, medium="social", campaign="daily"):
    sep = "&" if "?" in url else "?"
    return f"{url}{sep}utm_source={source}&utm_medium={medium}&utm_campaign={campaign}"


def short(text, n):
    text = re.sub(r"\s+", " ", str(text or "")).strip()
    return text if len(text) <= n else text[: n - 1] + "…"


def malls():
    """build_static.MALLS 순서와 몰별 첫 랭킹 탭."""
    import build_static
    return build_static.MALLS


def mall_top(key, n=5, tab_key=None):
    """몰 랭킹 탭(기본: 사이트 몰 페이지의 첫 탭) 상위 n개: [{rank, id, name, price, label, tab}]"""
    cfg = malls()[key]
    m = load(key)
    tabs = cfg["tabs"] or tuple(m["tabs"])
    tab = m["tabs"][tab_key if tab_key in m["tabs"] else tabs[0]]
    out = []
    for it in tab.get("items")[:n]:
        p = m["products"].get(str(it["id"])) or {}
        import build_static
        price = 0 if p.get("type") == "vehicle" else (build_static.num(p.get("price")) or 0)
        out.append({"rank": it.get("rank"), "id": str(it["id"]), "name": p.get("name") or "",
                    "price": price, "label": m["label"], "tab": tab.get("label") or "",
                    "updatedAt": m["meta"].get("updatedAt"), "vehicle": p.get("type") == "vehicle"})
    return out


def rising_top(n=5):
    """data/rising.json 의 전일 대비 상승폭 순 상위 n개(+ data/rising-why.json 이유)."""
    try:
        r = load("rising")
    except (OSError, ValueError):
        return [], ""
    try:
        why = load("rising-why")
        why = why.get("why", {}) if why.get("date") == r.get("date") else {}
    except (OSError, ValueError):
        why = {}
    items = [x for x in r.get("items") or [] if (x.get("d") or 0) > 0]
    items.sort(key=lambda x: (-int(x["d"]), int(x.get("rk") or 999)))
    out = []
    for x in items[:n]:
        out.append({"mall": x["m"], "label": x.get("ml") or x["m"], "name": x.get("n") or "",
                    "price": int(x.get("p") or 0), "rank": int(x["rk"]), "prev": int(x.get("prev") or x["rk"] + x["d"]),
                    "up": int(x["d"]), "tab": x.get("tl") or "", "why": (why.get(f'{x["m"]}:{x["i"]}') or [""])[0]})
    return out, r.get("date") or ""


# ── 그리기 ──────────────────────────────────────
FONT_CANDIDATES = (
    "/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc",
    "/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc",
    "/usr/share/fonts/truetype/noto/NotoSansCJK-Regular.ttc",
    "/usr/share/fonts/noto-cjk/NotoSansCJK-Regular.ttc",
)


def font_path(bold=True):
    order = FONT_CANDIDATES if bold else FONT_CANDIDATES[1:] + FONT_CANDIDATES[:1]
    for p in order:
        if Path(p).exists():
            return p
    for pattern in ("**/*CJK*", "**/*Nanum*Gothic*", "**/*NotoSansKR*"):
        for base in ("/usr/share/fonts", "/usr/local/share/fonts"):
            for hit in sorted(Path(base).glob(pattern)):
                if hit.suffix.lower() in (".ttf", ".otf", ".ttc"):
                    return str(hit)
    raise SystemExit("한글 폰트가 없습니다. Ubuntu: sudo apt-get install -y fonts-noto-cjk")


def font(size, bold=True):
    from PIL import ImageFont
    return ImageFont.truetype(font_path(bold), size)


def hanji(size, seed=7, base=(247, 242, 230)):
    """한지 느낌 배경: 따뜻한 미색 + 잔 얼룩 + 가는 섬유 결. 외부 이미지 없이 매번 같은 모양으로 그린다."""
    from PIL import Image, ImageDraw, ImageFilter
    w, h = size
    rnd = random.Random(seed)
    img = Image.new("RGB", (w, h), base)
    noise = Image.effect_noise((w // 4, h // 4), 18).resize((w, h)).filter(ImageFilter.GaussianBlur(3))
    img = Image.blend(img, Image.merge("RGB", (noise, noise, noise)).point(lambda v: v * 0.12 + 222), 0.18)
    d = ImageDraw.Draw(img, "RGBA")
    for _ in range(int(w * h / 2600)):
        x, y = rnd.uniform(0, w), rnd.uniform(0, h)
        length, ang = rnd.uniform(14, 70), rnd.uniform(0, 3.1416)
        import math
        x2, y2 = x + math.cos(ang) * length, y + math.sin(ang) * length
        tone = rnd.randint(150, 205)
        d.line([(x, y), (x2, y2)], fill=(tone, tone - 8, tone - 22, rnd.randint(18, 46)), width=1)
    return img


def wrap(draw, text, fnt, max_w, max_lines=2):
    words = re.sub(r"\s+", " ", str(text)).strip().split(" ")
    lines, cur = [], ""
    for wd in words:
        cand = (cur + " " + wd).strip()
        if not cur or draw.textlength(cand, font=fnt) <= max_w:
            cur = cand
        else:
            lines.append(cur)
            cur = wd
        if len(lines) == max_lines:
            break
    if cur and len(lines) < max_lines:
        lines.append(cur)
    used = " ".join(lines)
    if len(used) < len(re.sub(r"\s+", " ", str(text)).strip()) and lines:
        last = lines[-1]
        while last and draw.textlength(last + "…", font=fnt) > max_w:
            last = last[:-1]
        lines[-1] = last.rstrip() + "…"
    # 한 단어가 너무 길어 폭을 넘으면 글자 단위로 자른다
    fixed = []
    for ln in lines:
        while draw.textlength(ln, font=fnt) > max_w and len(ln) > 2:
            ln = ln[:-2] + "…"
        fixed.append(ln)
    return fixed or [""]


def logo(img, xy, size=64):
    """랭킹킹 자체 아이콘(icon-512.png) + 글자 로고."""
    from PIL import Image, ImageDraw
    x, y = xy
    icon = SITE / "icon-512.png"
    if icon.exists():
        ic = Image.open(icon).convert("RGBA").resize((size, size))
        img.paste(ic, (x, y), ic)
        x += size + 16
    d = ImageDraw.Draw(img)
    d.text((x, y + size * 0.08), "랭킹킹", font=font(int(size * 0.72)), fill=(28, 28, 32))
    return x


def won(v):
    return f"{int(v):,}원" if v else ""


def log_line(name, **fields):
    """growth-out/logs/{name}.jsonl 에 한 줄 기록(dry-run 포함)."""
    rec = {"at": now().isoformat(timespec="seconds"), **fields}
    p = OUT / "logs" / f"{name}.jsonl"
    p.parent.mkdir(parents=True, exist_ok=True)
    with p.open("a", encoding="utf-8") as f:
        f.write(json.dumps(rec, ensure_ascii=False) + "\n")
    print(json.dumps(rec, ensure_ascii=False))
    return rec
