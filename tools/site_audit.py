#!/usr/bin/env python3
"""GitHub Pages 사이트 전체 점검 — 깨진 링크·누락 meta·sitemap·404·색인 제외 원인

    python3 tools/site_audit.py                         # 기본 사이트 전체
    python3 tools/site_audit.py --first /lotto/ /siemens/   # 이 섹션부터 (Search Console 색인 제외가 뜬 곳)
    python3 tools/site_audit.py --only /terms-watch/    # 한 섹션만
    python3 tools/site_audit.py --external              # 외부 링크까지 검사 (느림)
    python3 tools/site_audit.py --csv report.csv        # 문제 목록을 CSV로도 저장

표준 라이브러리만 사용. 실제 배포된 페이지를 HTTP로 읽는다.

검사 항목 (페이지마다)
  - HTTP 상태: 404·5xx, 리다이렉트
  - <title>, meta description 누락/중복, 너무 김/짧음
  - canonical 누락 · 다른 URL을 가리킴 (→ GSC '대체 페이지(적절한 표준 태그 포함)')
  - meta robots noindex (→ GSC 'noindex 태그에 의해 제외됨')
  - viewport, html lang, og:title 누락
  - 내부 링크·이미지·스크립트 깨짐 (404)
사이트 단위
  - robots.txt 의 Sitemap 목록, sitemap.xml 파싱
  - sitemap에 있는데 404/리다이렉트/noindex/canonical 불일치인 URL (색인 제외의 흔한 원인)
  - 사이트맵에 없는 페이지(링크로만 발견), robots.txt에 없는 사이트맵
  - 없는 주소가 진짜 404를 돌려주는지 (soft 404 아님)
"""
import argparse
import collections
import concurrent.futures as cf
import csv
import gzip
import html
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from html.parser import HTMLParser

HOST = "https://sw391011-png.github.io"
# 사용자 GitHub Pages: 루트 사이트(여러 도구 섹션) + 프로젝트 사이트
DEFAULT_SITES = ["/", "/life-tools-kr/", "/terms-watch/"]
UA = "site-audit/1.0 (+self-check)"


# ------------------------------------------------------------------ HTTP
def fetch(url, method="GET", timeout=20):
    """(status, final_url, headers, body_text). 일시 오류(5xx·접속 실패)는 2초 뒤 1회 재시도."""
    r = _fetch(url, method, timeout)
    if r[0] == 0 or r[0] >= 500:
        time.sleep(2)
        r = _fetch(url, method, timeout)
    return r


def _fetch(url, method="GET", timeout=20):
    req = urllib.request.Request(url, method=method, headers={
        "User-Agent": UA, "Accept-Encoding": "gzip"})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            body = r.read() if method == "GET" else b""
            if r.headers.get("Content-Encoding") == "gzip":
                body = gzip.decompress(body)
            ctype = r.headers.get("Content-Type", "")
            text = body.decode("utf-8", "replace") if ("html" in ctype or "xml" in ctype or "text" in ctype) else ""
            return r.status, r.geturl(), r.headers, text
    except urllib.error.HTTPError as e:
        return e.code, url, e.headers, ""
    except Exception as e:  # noqa: BLE001
        return 0, url, {}, str(e)


class PageParser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.title, self.in_title = None, False
        self.meta, self.links, self.res = {}, [], []
        self.canonical, self.lang = None, None

    def handle_starttag(self, tag, attrs):
        a = {k: (v or "") for k, v in attrs}
        if tag == "html":
            self.lang = a.get("lang")
        elif tag == "title" and self.title is None:
            self.in_title, self.title = True, ""
        elif tag == "meta":
            if a.get("http-equiv", "").lower() == "refresh":
                self.meta["refresh"] = a.get("content", "")
            k = (a.get("name") or a.get("property") or "").lower()
            if k:
                self.meta[k] = a.get("content", "")
        elif tag == "link" and "canonical" in a.get("rel", "").lower().split():
            self.canonical = a.get("href")
        elif tag == "a" and a.get("href"):
            self.links.append(a["href"])
        elif tag in ("img", "script", "source", "iframe") and a.get("src"):
            self.res.append(a["src"])
        elif tag == "link" and a.get("href") and a.get("rel", "").lower() in ("stylesheet", "icon", "manifest", "apple-touch-icon"):
            self.res.append(a["href"])

    def handle_endtag(self, tag):
        if tag == "title":
            self.in_title = False

    def handle_data(self, d):
        if self.in_title:
            self.title += d


def norm(url):
    u = urllib.parse.urldefrag(url)[0]
    p = urllib.parse.urlsplit(u)
    path = p.path or "/"
    if path.endswith("/index.html"):
        path = path[:-10]
    # ?amount=... 같은 쿼리 변형은 같은 페이지로 본다 (canonical이 원본을 가리키는 게 정상)
    return urllib.parse.urlunsplit((p.scheme, p.netloc, path, "", ""))


def is_page(url):
    path = urllib.parse.urlsplit(url).path
    last = path.rsplit("/", 1)[-1]
    return path.endswith("/") or "." not in last or last.endswith((".html", ".htm"))


# ------------------------------------------------------------------ sitemap
def read_sitemaps():
    st, _, _, robots = fetch(HOST + "/robots.txt")
    listed = re.findall(r"(?im)^\s*sitemap:\s*(\S+)", robots) if st == 200 else []
    disallow = re.findall(r"(?im)^\s*disallow:\s*(\S+)", robots) if st == 200 else []
    urls, seen, queue = {}, set(), list(listed)
    sm_status = {}
    while queue:
        sm = queue.pop(0)
        if sm in seen:
            continue
        seen.add(sm)
        s, _, _, xml = fetch(sm)
        sm_status[sm] = s
        if s != 200:
            continue
        for loc in re.findall(r"<sitemap>\s*<loc>\s*(.*?)\s*</loc>", xml, re.S):
            queue.append(html.unescape(loc))
        for loc in re.findall(r"<url>\s*<loc>\s*(.*?)\s*</loc>", xml, re.S):
            urls.setdefault(norm(html.unescape(loc)), sm)
    return listed, disallow, urls, sm_status


def guess_section_sitemaps(sections):
    """robots.txt에 없지만 섹션 폴더에 있는 sitemap.xml 찾기."""
    found = []
    for sec in sections:
        u = HOST + sec + "sitemap.xml"
        s, final, _, _ = fetch(u)
        if s == 200 and norm(final) == norm(u):
            found.append(u)
    return found


# ------------------------------------------------------------------ crawl
class Audit:
    def __init__(self, a):
        self.a = a
        self.pages = {}            # url -> info
        self.issues = []           # (section, severity, kind, url, detail)
        self.link_status = {}
        self.inlinks = collections.defaultdict(set)

    def issue(self, url, sev, kind, detail=""):
        self.issues.append((section_of(url, self.sections), sev, kind, url, detail))

    def check_page(self, url):
        st, final, hdr, body = fetch(url)
        info = {"status": st, "final": norm(final), "links": [], "res": []}
        if st != 200 or not body:
            return url, info
        p = PageParser()
        try:
            p.feed(body)
        except Exception:  # noqa: BLE001
            pass
        info.update(title=(p.title or "").strip(), desc=p.meta.get("description"),
                    robots=p.meta.get("robots", "") + " " + (hdr.get("X-Robots-Tag", "") if hdr else ""),
                    canonical=p.canonical, viewport=p.meta.get("viewport"),
                    refresh=p.meta.get("refresh"),
                    og=p.meta.get("og:title"), lang=p.lang)
        info["links"] = [urllib.parse.urljoin(final, h) for h in p.links
                         if not h.startswith(("mailto:", "tel:", "javascript:", "#", "data:", "sms:", "intent:"))]
        info["res"] = [urllib.parse.urljoin(final, h) for h in p.res if not h.startswith("data:")]
        return url, info

    def in_scope(self, url):
        if not url.startswith(HOST + "/"):
            return False
        path = urllib.parse.urlsplit(url).path
        return any(path.startswith(s) for s in self.scope)

    def run(self):
        a = self.a
        listed, disallow, sm_urls, sm_status = read_sitemaps()
        self.listed, self.sm_status = listed, sm_status
        # 섹션 = 루트 1단계 폴더 (/lotto/, /siemens/, ...) + 프로젝트 사이트
        self.sections = sorted({"/" + urllib.parse.urlsplit(u).path.strip("/").split("/")[0] + "/"
                                for u in sm_urls if urllib.parse.urlsplit(u).path.strip("/")} | set(DEFAULT_SITES) - {"/"},
                               key=len, reverse=True)
        self.scope = a.only or DEFAULT_SITES
        order = (a.first or []) + [s for s in self.scope if s not in (a.first or [])]
        if a.only:
            self.scope = a.only

        start = [HOST + s for s in order] + [u for u in sm_urls if self.in_scope(u)]
        # --first 섹션의 URL이 먼저 처리되도록 정렬
        prio = lambda u: next((i for i, s in enumerate(a.first or []) if urllib.parse.urlsplit(u).path.startswith(s)), 99)  # noqa: E731
        start.sort(key=prio)

        print(f"사이트맵 {len(sm_status)}개 · 사이트맵 URL {len(sm_urls)}개 · 검사 범위 {', '.join(self.scope)}", file=sys.stderr)
        queue, seen = collections.deque(start), set()
        t0 = time.time()
        with cf.ThreadPoolExecutor(a.workers) as ex:
            futs = {}
            while queue or futs:
                while queue and len(futs) < a.workers * 2 and len(seen) < a.max_pages:
                    u = norm(queue.popleft())
                    if u in seen or not self.in_scope(u) or not is_page(u):
                        continue
                    seen.add(u)
                    futs[ex.submit(self.check_page, u)] = u
                if not futs:
                    break
                done, _ = cf.wait(futs, return_when=cf.FIRST_COMPLETED)
                for f in done:
                    futs.pop(f)
                    u, info = f.result()
                    self.pages[u] = info
                    for l in info["links"]:
                        n = norm(l)
                        self.inlinks[n].add(u)
                        if n not in seen and self.in_scope(n) and is_page(n):
                            queue.append(n)
                if len(self.pages) % 200 == 0:
                    print(f"  … {len(self.pages)}페이지 ({time.time() - t0:.0f}s)", file=sys.stderr)

        # 페이지 외 링크·리소스(내부), 범위 밖 내부 페이지, 외부 링크 상태 확인
        targets = set()
        for u, info in self.pages.items():
            for l in info["links"] + info["res"]:
                n = norm(l)
                if n in self.pages:
                    continue
                if n.startswith(HOST + "/") or (a.external and n.startswith("http")):
                    targets.add(n)
        print(f"링크·리소스 {len(targets)}개 확인 중", file=sys.stderr)
        with cf.ThreadPoolExecutor(a.workers) as ex:
            for n, (st, final, _, _) in zip(targets, ex.map(lambda x: fetch(x, "HEAD" if not is_page(x) else "GET"), targets)):
                if st in (405, 403) and not n.startswith(HOST):
                    st = fetch(n)[0]
                self.link_status[n] = st

        self.analyse(sm_urls, disallow)

    def analyse(self, sm_urls, disallow):
        a = self.a
        titles, descs = collections.defaultdict(list), collections.defaultdict(list)
        for u, p in self.pages.items():
            st = p["status"]
            if st != 200:
                srcs = sorted(self.inlinks.get(u, []))[:3]
                self.issue(u, "오류", f"HTTP {st or '접속실패'}", ("링크한 곳: " + ", ".join(srcs)) if srcs else "")
                continue
            if p["final"] != u:
                self.issue(u, "주의", "리다이렉트", "→ " + p["final"])
            if p.get("refresh") and "url=" in p["refresh"].lower():
                # 주소 이전용 리다이렉트 페이지: 색인 대상이 아니므로 meta 검사 생략
                self.issue(u, "참고", "meta refresh 리다이렉트", "→ " + p["refresh"].split("=", 1)[-1].strip())
                continue
            noidx = "noindex" in (p.get("robots") or "").lower()
            miss = "참고" if noidx else "오류"   # 일부러 noindex인 페이지는 색인 대상이 아님
            if not p.get("title"):
                self.issue(u, miss, "title 없음")
            else:
                titles[p["title"]].append(u)
            d = p.get("desc")
            if not d:
                self.issue(u, miss, "meta description 없음")
            else:
                descs[d].append(u)
                if len(d) > 160:
                    self.issue(u, "참고", "description 김", f"{len(d)}자")
                elif len(d) < 30:
                    self.issue(u, "참고", "description 짧음", f"{len(d)}자")
            if "noindex" in (p.get("robots") or "").lower():
                self.issue(u, "주의" if u not in sm_urls else "오류", "noindex",
                           "사이트맵에 있는데 noindex" if u in sm_urls else "")
            c = p.get("canonical")
            if not c and not noidx:
                self.issue(u, "주의", "canonical 없음")
            elif norm(urllib.parse.urljoin(u, c)) != p["final"]:
                self.issue(u, "주의" if u not in sm_urls else "오류", "canonical 불일치",
                           "→ " + norm(urllib.parse.urljoin(u, c)))
            if not p.get("viewport"):
                self.issue(u, "주의", "viewport 없음")
            if not p.get("lang"):
                self.issue(u, "참고", "html lang 없음")
            if not p.get("og"):
                self.issue(u, "참고", "og:title 없음")
            for l in p["links"] + p["res"]:
                n = norm(l)
                st2 = self.pages[n]["status"] if n in self.pages else self.link_status.get(n)
                if st2 is not None and (st2 == 0 or st2 >= 400):
                    ext = "" if n.startswith(HOST) else "외부 "
                    self.issue(u, "오류" if not ext else "주의", f"{ext}깨진 링크", f"{n} ({st2 or '접속실패'})")
        for t, us in titles.items():
            if len(us) > 1:
                for u in us:
                    self.issue(u, "참고", "title 중복", f"{len(us)}개 페이지: {t[:40]}")
        for d, us in descs.items():
            if len(us) > 1:
                for u in us:
                    self.issue(u, "참고", "description 중복", f"{len(us)}개 페이지")
        # 사이트맵 관련
        for u, sm in sm_urls.items():
            if not self.in_scope(u):
                continue
            p = self.pages.get(u)
            if p is None:
                st, final, _, _ = fetch(u)
                p = {"status": st, "final": norm(final)}
                self.pages[u] = p
                if st != 200:
                    self.issue(u, "오류", f"HTTP {st or '접속실패'}", "사이트맵 URL")
            if p["status"] == 200 and p["final"] != u:
                self.issue(u, "오류", "사이트맵 URL 리다이렉트", "→ " + p["final"])
            if any(urllib.parse.urlsplit(u).path.startswith(d) for d in disallow if d != "/"):
                self.issue(u, "오류", "사이트맵 URL이 robots.txt로 차단", sm)
        for u, p in self.pages.items():
            if p.get("status") == 200 and u not in sm_urls and "noindex" not in (p.get("robots") or "") \
                    and p.get("final") == u:
                self.issue(u, "참고", "사이트맵에 없음")
        for sm, st in self.sm_status.items():
            if st != 200:
                self.issue(sm, "오류", f"사이트맵 HTTP {st}")
        for sm in guess_section_sitemaps([s for s in self.sections if self.in_scope(HOST + s)]):
            if sm not in self.sm_status:
                self.issue(sm, "주의", "robots.txt에 없는 사이트맵",
                           "robots.txt에 Sitemap: 줄 추가 (프로젝트 사이트도 robots.txt는 도메인 루트 하나뿐)")
        # 진짜 404 확인
        for s in self.scope:
            u = HOST + s + "__site_audit_missing_page__/"
            st, _, _, _ = fetch(u)
            if st != 404:
                self.issue(u, "오류", "soft 404", f"없는 주소가 HTTP {st}")

    # -------------------------------------------------------------- 출력
    def report(self):
        a = self.a
        sev_rank = {"오류": 0, "주의": 1, "참고": 2}
        by_sec = collections.defaultdict(lambda: collections.Counter())
        pages_sec = collections.Counter(section_of(u, self.sections) for u in self.pages)
        for sec, sev, kind, u, d in self.issues:
            by_sec[sec][sev] += 1
        secs = sorted(set(pages_sec) | set(by_sec),
                      key=lambda s: (next((i for i, f in enumerate(a.first or []) if s == f), 99),
                                     -by_sec[s]["오류"], s))
        print("\n## 섹션별 요약\n")
        print("| 섹션 | 페이지 | 오류 | 주의 | 참고 |")
        print("|---|---:|---:|---:|---:|")
        for s in secs:
            c = by_sec[s]
            print(f"| {s} | {pages_sec[s]} | {c['오류']} | {c['주의']} | {c['참고']} |")

        kinds = collections.Counter((sev, kind) for _, sev, kind, _, _ in self.issues)
        print("\n## 문제 종류별\n")
        print("| 심각도 | 종류 | 건수 |")
        print("|---|---|---:|")
        for (sev, kind), n in sorted(kinds.items(), key=lambda x: (sev_rank[x[0][0]], -x[1])):
            print(f"| {sev} | {kind} | {n} |")

        rows = sorted(self.issues, key=lambda r: (sev_rank[r[1]], secs.index(r[0]) if r[0] in secs else 99, r[2], r[3]))
        shown = [r for r in rows if sev_rank[r[1]] <= sev_rank[a.level]]
        print(f"\n## 상세 ({a.level} 이상, 최대 {a.limit}건)\n")
        print("| 심각도 | 섹션 | 종류 | URL | 내용 |")
        print("|---|---|---|---|---|")
        for sec, sev, kind, u, d in shown[:a.limit]:
            print(f"| {sev} | {sec} | {kind} | {u.replace(HOST, '')} | {d.replace(HOST, '').replace('|', '/')} |")
        if len(shown) > a.limit:
            print(f"\n… {len(shown) - a.limit}건 더 (--limit 또는 --csv)")
        if a.csv:
            with open(a.csv, "w", newline="", encoding="utf-8-sig") as f:
                w = csv.writer(f)
                w.writerow(["심각도", "섹션", "종류", "URL", "내용"])
                for sec, sev, kind, u, d in rows:
                    w.writerow([sev, sec, kind, u, d])
            print(f"\nCSV 저장: {a.csv} ({len(rows)}건)")
        print(f"\n검사 페이지 {len(self.pages)}개 · 문제 {len(self.issues)}건 "
              f"(오류 {sum(1 for r in self.issues if r[1] == '오류')})")
        return any(r[1] == "오류" for r in self.issues)


def section_of(url, sections):
    path = urllib.parse.urlsplit(url).path
    for s in sections:
        if path.startswith(s):
            return s
    return "/"


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--first", nargs="*", help="먼저 검사·표시할 섹션 (예: /lotto/ /siemens/)")
    ap.add_argument("--only", nargs="*", help="이 섹션만 검사")
    ap.add_argument("--external", action="store_true", help="외부 링크도 검사")
    ap.add_argument("--max-pages", type=int, default=6000)
    ap.add_argument("--workers", type=int, default=16)
    ap.add_argument("--level", choices=["오류", "주의", "참고"], default="주의", help="상세 표에 보일 최소 심각도")
    ap.add_argument("--limit", type=int, default=200)
    ap.add_argument("--csv")
    a = ap.parse_args()
    au = Audit(a)
    au.run()
    sys.exit(1 if au.report() else 0)


if __name__ == "__main__":
    main()
