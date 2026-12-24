# -*- coding: utf-8 -*-
"""파일럿 운영 자동 체크. 실제 구조 기준(몰 21개, weekly/archive 실제 경로).
사용: python3 pilot_check.py --date YYYY-MM-DD
결과: rankingking/logs/pilot_check_{date}.json, 실패 1건 이상이면 exit 1.
"""
import argparse, datetime, glob, http.client, json, os, sys, urllib.request, urllib.error

BASE_URL = "https://sw391011-png.github.io/rankingking"
MALLS = ["aladin","aliexpress","costco","daiso","emart","hanssem","hwahae",
         "hyundai","kakao","kia","kurly","muji","musinsa","naver","nike",
         "nobrand","oliveyoung","samsung","topten","uniqlo","yes24"]
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def head(url):
    for _ in range(2):
        code = _head_once(url)
        if code: return code
    return 0

def _head_once(url):
    try:
        req = urllib.request.Request(url, method="HEAD")
        with urllib.request.urlopen(req, timeout=15) as r:
            return r.status
    except urllib.error.HTTPError as e:
        return e.code
    except Exception:
        return 0

def get_text(url):
    try:
        with urllib.request.urlopen(url, timeout=15) as r:
            try:
                return r.status, r.read().decode("utf-8", "ignore")
            except http.client.IncompleteRead as e:
                return r.status, e.partial.decode("utf-8", "ignore")
    except Exception:
        return 0, ""

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--date", default=datetime.date.today().isoformat())
    args = ap.parse_args()
    day = datetime.date.fromisoformat(args.date)
    checks, failures = [], []
    def record(name, ok, detail=""):
        checks.append({"name": name, "ok": ok, "detail": detail})
        if not ok: failures.append(name)
    for mall in MALLS:
        code = head(f"{BASE_URL}/malls/{mall}.html")
        record(f"mall:{mall}", code == 200, str(code))
    code, sitemap = get_text(f"{BASE_URL}/sitemap.xml")
    record("sitemap", code == 200 and args.date in sitemap, f"status={code}")
    code, rss = get_text(f"{BASE_URL}/rss.xml")
    record("rss", code == 200 and rss.count("<item") >= 30,
           f"status={code} items={rss.count('<item')}")
    week = (day.day - 1) // 7 + 1
    archive = f"{BASE_URL}/archive/{day:%Y-%m}-w{week}.html"
    record("archive", head(archive) == 200, archive)
    iso = day.isocalendar()
    weekly = f"{BASE_URL}/weekly/{iso[0]}-W{iso[1]:02d}.html"
    code = head(weekly)
    record("weekly", code in (200, 404), f"{weekly} status={code} (없으면 통과)")
    ymd = day.strftime("%Y%m%d")
    cards = [os.path.join(ROOT, "social", "cards", ymd, f"card_{i:02d}.png")
             for i in range(1, 8)]
    record("cards", all(os.path.exists(c) for c in cards), ymd)
    shorts = glob.glob(os.path.join(ROOT, "social", "shorts", ymd, "short_*.mp4"))
    record("shorts", len(shorts) >= 1, ymd)
    os.makedirs(os.path.join(ROOT, "logs"), exist_ok=True)
    out = os.path.join(ROOT, "logs", f"pilot_check_{args.date}.json")
    with open(out, "w", encoding="utf-8") as f:
        json.dump({"date": args.date, "checks": checks, "failures": failures},
                  f, indent=2, ensure_ascii=False)
    print(f"결과: {out}")
    if failures:
        print("실패:", ", ".join(failures)); sys.exit(1)
    print("전부 통과")

if __name__ == "__main__":
    main()
