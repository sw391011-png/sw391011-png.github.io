"""랭킹킹 사이트맵 주소를 IndexNow로 네이버·빙에 알린다(로그인 없이).

- 기본: 사이트맵에서 lastmod 가 오늘(KST)인 주소만 보낸다(매일 갱신된 페이지).
- --all: 사이트맵의 모든 주소를 보낸다(처음 한 번, 수동 실행용).
키 파일은 사이트 루트의 {KEY}.txt 다. 구글은 IndexNow를 받지 않는다(robots.txt 의 Sitemap 줄로 찾음).
"""
import json
import sys
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timedelta, timezone
from pathlib import Path

HOST = "sw391011-png.github.io"
KEY = "e7a11a9d2d80053b6f9103d3ede1da28"
SITEMAPS = [Path("rankingking/sitemap.xml"), Path("rankingking/sitemap-items.xml")]
ENDPOINTS = ["https://searchadvisor.naver.com/indexnow", "https://api.indexnow.org/indexnow"]
NS = {"s": "http://www.sitemaps.org/schemas/sitemap/0.9"}


def main():
    send_all = "--all" in sys.argv
    today = datetime.now(timezone(timedelta(hours=9))).date().isoformat()
    urls = []
    nodes = [n for sm in SITEMAPS if sm.exists() for n in ET.parse(sm).getroot().findall("s:url", NS)]
    for node in nodes:
        loc = node.findtext("s:loc", default="", namespaces=NS).strip()
        lastmod = node.findtext("s:lastmod", default="", namespaces=NS).strip()
        if loc.startswith(f"https://{HOST}/") and (send_all or lastmod.startswith(today)):
            urls.append(loc)
    print(f"보낼 주소 {len(urls)}개 ({'전체' if send_all else today + ' 갱신분'})")
    if not urls:
        return 0
    body = json.dumps({"host": HOST, "key": KEY, "keyLocation": f"https://{HOST}/{KEY}.txt",
                       "urlList": urls[:10000]}).encode()
    failed = 0
    for ep in ENDPOINTS:
        req = urllib.request.Request(ep, data=body, method="POST",
                                     headers={"Content-Type": "application/json; charset=utf-8"})
        try:
            with urllib.request.urlopen(req, timeout=30) as res:
                print(f"{ep} -> {res.status}")
        except urllib.error.HTTPError as e:
            print(f"{ep} -> {e.code} {e.read()[:200]!r}")
            failed += 1
        except OSError as e:
            print(f"{ep} -> 연결 실패 {e}")
            failed += 1
    return 1 if failed == len(ENDPOINTS) else 0


if __name__ == "__main__":
    sys.exit(main())
