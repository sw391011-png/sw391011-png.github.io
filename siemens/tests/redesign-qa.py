#!/usr/bin/env python3
"""PLC 닥터 v3.4 리디자인 QA — 로컬(레포 루트 서빙) 또는 라이브 URL 검수 + after 스크린샷."""
import os, sys, json, time, threading, functools, http.server, socketserver
from playwright.sync_api import sync_playwright

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
OUT = os.environ.get("SHOT_DIR", "/tmp/plc-doctor-redesign")
SHOTS = os.environ.get("SHOTS", "") == "1"
PORT = int(os.environ.get("PORT", "8770"))
BASE = os.environ.get("BASE", f"http://127.0.0.1:{PORT}/siemens/")
IS_LIVE = BASE.startswith("https://")


class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def serve(port=PORT):
    if IS_LIVE:
        return None
    socketserver.TCPServer.allow_reuse_address = True
    h = socketserver.ThreadingTCPServer(("127.0.0.1", port), functools.partial(Q, directory=ROOT))
    threading.Thread(target=h.serve_forever, daemon=True).start()
    return h


class QA:
    def __init__(self, pg):
        self.pg = pg
        self.errors = []
        self.results = []
        pg.on("console", lambda m: self.errors.append("console:" + m.text) if m.type == "error" else None)
        pg.on("pageerror", lambda e: self.errors.append("pageerror:" + str(e)))
        pg.on("response", lambda r: self.errors.append("http%s:%s" % (r.status, r.url)) if r.status >= 400 and "/siemens/" in r.url and not r.url.endswith("favicon.ico") else None)

    def check(self, name, ok, info=""):
        self.results.append({"name": name, "ok": bool(ok), "info": str(info)[:300]})
        if not ok:
            print("  FAIL", name, info)
        return ok

    def overflow(self):
        return self.pg.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")

    def broken_imgs(self):
        return self.pg.evaluate("[...document.images].filter(i => i.complete && i.naturalWidth === 0).map(i => i.src)")

    def shot(self, name, full=False):
        os.makedirs(OUT, exist_ok=True)
        self.pg.screenshot(path=f"{OUT}/{name}.png", full_page=full)

    def goto_view(self, hub):
        self.pg.click(f'.navbtn[data-view="{hub}"]')
        self.pg.wait_for_timeout(350)

    def go_sub(self, sub):
        """data-goto 버튼으로 하위 화면 이동 (현재 보이는 view 안에서)."""
        self.pg.evaluate("""(sub) => { const b = [...document.querySelectorAll('[data-goto="'+sub+'"]')].find(x => x.offsetParent !== null); if (b) b.click(); }""", sub)
        self.pg.wait_for_timeout(350)

    def search(self, q):
        self.pg.fill("#q", q)
        self.pg.wait_for_timeout(350)


def desktop(ctx, shots):
    pg = ctx.new_page()
    qa = QA(pg)
    pg.goto(BASE, wait_until="domcontentloaded", timeout=60000)
    pg.wait_for_timeout(1800)
    # --- root ---
    qa.check("root: view-search on", pg.evaluate("!document.getElementById('view-search').hidden"))
    qa.check("root: search rows 24 (progressive)", pg.evaluate("document.querySelectorAll('#grid .row').length") == 24, pg.evaluate("document.querySelectorAll('#grid .row').length"))
    qa.check("root: resultCount 353", pg.evaluate("document.getElementById('resultCount').textContent").strip() == "353건", pg.evaluate("document.getElementById('resultCount').textContent"))
    qa.check("root: 6 equipment tiles", pg.evaluate("document.querySelectorAll('#catChips .eqtile').length") == 6)
    qa.check("root: tiles counts sum 353", pg.evaluate("[...document.querySelectorAll('#catChips .eqtile .n')].reduce((a,b)=>a+ +b.textContent,0)") == 353)
    qa.check("root: overflow 0", qa.overflow() == 0, qa.overflow())
    qa.check("root: no broken imgs", len(qa.broken_imgs()) == 0, qa.broken_imgs())
    if shots:
        qa.shot("after_desktop")
    # --- load more ---
    pg.click("#loadMore"); pg.wait_for_timeout(250)
    qa.check("load more: 48 rows", pg.evaluate("document.querySelectorAll('#grid .row').length") == 48)
    # --- category tile ---
    pg.click('#catChips [data-cat="drive"]'); pg.wait_for_timeout(350)
    qa.check("tile drive: count 251", pg.evaluate("document.getElementById('resultCount').textContent").strip() == "251건", pg.evaluate("document.getElementById('resultCount').textContent"))
    qa.check("tile drive: famRow visible", pg.evaluate("!document.getElementById('famRow').hidden"))
    qa.check("tile drive: reset button visible", pg.evaluate("!document.getElementById('resetFilters').hidden"))
    qa.check("tile: overflow 0", qa.overflow() == 0, qa.overflow())
    if shots:
        pg.evaluate("window.scrollTo(0, 560)"); pg.wait_for_timeout(250)
        qa.shot("after_desktop_category")
        pg.evaluate("window.scrollTo(0, 0)"); pg.wait_for_timeout(150)
    # family filter
    fam_before = pg.evaluate("document.getElementById('resultCount').textContent")
    pg.click('#famChips [data-fam="encoder"]'); pg.wait_for_timeout(300)
    qa.check("fam encoder filter: 32건", pg.evaluate("document.getElementById('resultCount').textContent").strip() == "32건", pg.evaluate("document.getElementById('resultCount').textContent"))
    qa.check("fam chips: 7 (or >0)", pg.evaluate("document.querySelectorAll('#famChips .chip').length") >= 6)
    # reset
    pg.click("#resetFilters"); pg.wait_for_timeout(300)
    qa.check("reset: back to 353", pg.evaluate("document.getElementById('resultCount').textContent").strip() == "353건")
    # --- searches ---
    for q, expect_in_first in [("F07801", "F07801"), ("8381", "8381"), ("OB121", "OB121"), ("BF", "BF"), ("16#8004", "8004"), ("30001", "F30001"), ("F7900", "F07900")]:
        qa.search(q)
        first = pg.evaluate("(document.querySelector('#grid .row .code-lg')||{}).textContent || ''")
        cnt = pg.evaluate("document.getElementById('resultCount').textContent")
        qa.check(f"search {q}: first code {expect_in_first}", expect_in_first.upper() in first.upper() and "0건" not in cnt, f"{first} / {cnt}")
    qa.search("F07801")
    qa.check("search F07801: overflow 0", qa.overflow() == 0, qa.overflow())
    if shots:
        qa.shot("after_desktop_search")
    # --- detail ---
    pg.click("#grid .row"); pg.wait_for_timeout(500)
    qa.check("detail open", pg.evaluate("document.getElementById('detail').classList.contains('is-open')"))
    body = pg.evaluate("document.getElementById('detailBody').innerText")
    for kw in ["우선 점검", "의미", "발생 원인", "현장 점검 순서", "출처", "내 메모"]:
        qa.check("detail section " + kw, kw in body)
    qa.check("detail: first action before meaning", body.find("우선 점검") < body.find("의미") if "우선 점검" in body and "의미" in body else False)
    qa.check("detail: recent chip added", pg.evaluate("!document.getElementById('recentRow').hidden && document.querySelectorAll('#recentCodes .qc').length >= 1"))
    qa.check("detail: hash #c/", pg.evaluate("location.hash").startswith("#c/"), pg.evaluate("location.hash"))
    qa.check("detail: overflow 0", qa.overflow() == 0, qa.overflow())
    if shots:
        qa.shot("after_code_detail")
    # save from detail
    pg.click('#detailBody [data-act="save"]'); pg.wait_for_timeout(250)
    qa.check("detail: star save works", pg.evaluate("document.getElementById('saveBadge').textContent") == "1")
    # log from detail
    pg.click('#detailBody [data-act="log"]'); pg.wait_for_timeout(200)
    pg.click("#detailClose"); pg.wait_for_timeout(300)
    qa.check("detail closed", not pg.evaluate("document.getElementById('detail').classList.contains('is-open')"))
    # 검색어 지우기 → 히어로·장비 타일 복귀
    pg.click("#qClear"); pg.wait_for_timeout(350)
    qa.check("qClear: hero & tiles return", pg.evaluate("!document.getElementById('eqBlock').hidden && !document.getElementById('view-search').classList.contains('is-searching')"))
    qa.check("qClear: 353건 복귀", pg.evaluate("document.getElementById('resultCount').textContent").strip() == "353건")
    # --- MLFB ---
    pg.click("#mlfbBox summary"); pg.wait_for_timeout(200)
    pg.fill("#mlfbIn", "6SL3210-1PE21-1UL0"); pg.wait_for_timeout(300)
    qa.check("mlfb: ok", "is-ok" in pg.evaluate("document.getElementById('mlfbOut').className"), pg.evaluate("document.getElementById('mlfbOut').textContent"))
    pg.click("#resetFilters"); pg.wait_for_timeout(250)
    pg.fill("#q", ""); pg.wait_for_timeout(300)
    pg.click("#qClear") if pg.evaluate("!document.getElementById('qClear').hidden") else None
    pg.wait_for_timeout(200)
    # --- knowledge dict ---
    qa.goto_view("knowledge"); pg.wait_for_timeout(900)
    qa.check("knowledge: 8 home cards", pg.evaluate("document.querySelectorAll('.dict-home-card').length") == 8)
    qa.check("knowledge: overflow 0", qa.overflow() == 0, qa.overflow())
    if shots:
        qa.shot("after_desktop_dictionary")
    pg.fill("#global-search-input", "TON"); pg.wait_for_timeout(500)
    qa.check("knowledge search TON: results", pg.evaluate("document.querySelectorAll('#search-results .dict-search-result').length") >= 1)
    pg.click('.dict-home-card[data-section="models-section"]') if pg.evaluate("!document.getElementById('home-section').hidden") else None
    # back to home via nav again
    qa.goto_view("knowledge"); pg.wait_for_timeout(400)
    # --- diag hub ---
    qa.goto_view("diag"); pg.wait_for_timeout(300)
    qa.check("diag hub visible", pg.evaluate("!document.getElementById('view-diag').hidden"))
    qa.check("diag hub: overflow 0", qa.overflow() == 0, qa.overflow())
    if shots:
        qa.shot("after_desktop_diag")
    pg.click('#view-diag [data-goto="led"]'); pg.wait_for_timeout(400)
    qa.check("led view visible", pg.evaluate("!document.getElementById('view-led').hidden"))
    qa.check("led tabs 5", pg.evaluate("document.querySelectorAll('#ledTabs .led-tab').length") == 5)
    # select first option in each led row
    rows = pg.evaluate("document.querySelectorAll('#ledPanel .led-row').length")
    for i in range(rows):
        pg.evaluate("(i) => { const r=document.querySelectorAll('#ledPanel .led-row')[i]; r.querySelector('.led-opt').click(); }", i)
        pg.wait_for_timeout(120)
    qa.check("led verdict shown", pg.evaluate("!!document.querySelector('#ledResult .verdict b')"))
    qa.check("led: overflow 0", qa.overflow() == 0, qa.overflow())
    if shots:
        qa.shot("after_desktop_led")
    # back to diag hub via back button
    pg.click('#view-led .backbtn'); pg.wait_for_timeout(300)
    qa.check("back to diag hub", pg.evaluate("!document.getElementById('view-diag').hidden"))
    pg.click('#view-diag [data-goto="triage"]'); pg.wait_for_timeout(350)
    qa.check("triage view visible", pg.evaluate("!document.getElementById('view-triage').hidden"))
    qa.check("triage starts 4", pg.evaluate("document.querySelectorAll('#triageStart .triage-card').length") == 4)
    pg.click("#triageStart .triage-card"); pg.wait_for_timeout(300)
    qa.check("triage question shown", pg.evaluate("!!document.querySelector('#triageBox .triage-q')"))
    qa.check("triage: overflow 0", qa.overflow() == 0, qa.overflow())
    # quick keyword chip from diag hub
    qa.goto_view("diag"); pg.wait_for_timeout(200)
    pg.click('#view-diag [data-qgo="OB86"]'); pg.wait_for_timeout(400)
    qa.check("diag keyword chip → search", pg.evaluate("!document.getElementById('view-search').hidden") and "OB86" in pg.evaluate("document.getElementById('resultCount').textContent + document.querySelector('#grid .row .code-lg').textContent"))
    pg.click("#qClear"); pg.wait_for_timeout(300)
    # --- tools hub ---
    qa.goto_view("tools"); pg.wait_for_timeout(300)
    qa.check("tools hub visible: 8 cards", pg.evaluate("!document.getElementById('view-tools').hidden && document.querySelectorAll('#view-tools .hubcard').length") == 8)
    qa.check("tools hub: saved meta", "1개 저장" in pg.evaluate("document.getElementById('toolSaved').textContent"), pg.evaluate("document.getElementById('toolSaved').textContent"))
    qa.check("tools hub: log meta", "1건 기록" in pg.evaluate("document.getElementById('toolLog').textContent"), pg.evaluate("document.getElementById('toolLog').textContent"))
    qa.check("tools hub: overflow 0", qa.overflow() == 0, qa.overflow())
    if shots:
        qa.shot("after_desktop_tools")
    # calc
    pg.click('#view-tools [data-goto="calc"]'); pg.wait_for_timeout(600)
    qa.check("calc view", pg.evaluate("!document.getElementById('view-calc').hidden"))
    qa.check("calc: mA output", "%" in pg.evaluate("document.getElementById('maOut').textContent"))
    qa.check("calc: cam panel built", pg.evaluate("!!document.querySelector('#camCalc .cam-panel')"))
    qa.check("calc: overflow 0", qa.overflow() == 0, qa.overflow())
    # zsw
    pg.click('#view-calc .backbtn'); pg.wait_for_timeout(250)
    pg.click('#view-tools [data-goto="zsw"]'); pg.wait_for_timeout(400)
    qa.check("zsw view", pg.evaluate("!document.getElementById('view-zsw').hidden"))
    qa.check("zsw: 16 bits", pg.evaluate("document.querySelectorAll('#zswBits .bit').length") == 16)
    qa.check("zsw: STW builder built", pg.evaluate("document.querySelectorAll('#stwBuild .stw-bit').length") > 5)
    pg.fill("#zswIn", "00G8"); pg.wait_for_timeout(250)
    qa.check("zsw invalid rejected (PR#112)", "입력 오류" in pg.evaluate("document.getElementById('zswFmt').textContent") and pg.evaluate("document.getElementById('zswIn').getAttribute('aria-invalid')") == "true")
    pg.fill("#zswIn", "0637"); pg.wait_for_timeout(250)
    qa.check("zsw valid 0637 decodes", "16# 0637" in pg.evaluate("document.getElementById('zswFmt').textContent"))
    qa.check("zsw: overflow 0", qa.overflow() == 0, qa.overflow())
    # drive tools
    pg.click('#view-zsw .backbtn'); pg.wait_for_timeout(250)
    pg.click('#view-tools [data-goto="drive"]'); pg.wait_for_timeout(500)
    qa.check("drive view", pg.evaluate("!document.getElementById('view-drive').hidden"))
    qa.check("drive: family table rows 6", pg.evaluate("document.querySelectorAll('#familyTable tbody tr').length") == 6)
    qa.check("drive: bitCode options", pg.evaluate("document.querySelectorAll('#bitCode option').length") > 5)
    qa.check("drive: overflow 0", qa.overflow() == 0, qa.overflow())
    # dict
    pg.click('#view-drive .backbtn'); pg.wait_for_timeout(250)
    pg.click('#view-tools [data-goto="dict"]'); pg.wait_for_timeout(400)
    qa.check("dict view: params", pg.evaluate("document.querySelectorAll('#paramList .param-row').length") >= 20)
    pg.click('#dictTabs [data-dict="gloss"]'); pg.wait_for_timeout(250)
    qa.check("dict gloss", pg.evaluate("document.querySelectorAll('#glossList .gloss-item').length") > 5)
    qa.check("dict: overflow 0", qa.overflow() == 0, qa.overflow())
    # log
    pg.click('#view-dict .backbtn'); pg.wait_for_timeout(250)
    pg.click('#view-tools [data-goto="log"]'); pg.wait_for_timeout(400)
    qa.check("log view: 1 entry from detail", pg.evaluate("document.querySelectorAll('#logList .log-item').length") >= 1)
    pg.fill("#logCode", "F30001"); pg.fill("#logMachine", "3호기"); pg.click("#logAdd"); pg.wait_for_timeout(300)
    qa.check("log add works", pg.evaluate("document.querySelectorAll('#logList .log-item').length") >= 2)
    qa.check("log: overflow 0", qa.overflow() == 0, qa.overflow())
    # save
    pg.click('#view-log .backbtn'); pg.wait_for_timeout(250)
    pg.click('#view-tools [data-goto="save"]'); pg.wait_for_timeout(400)
    qa.check("save view: saved item", pg.evaluate("document.querySelectorAll('#savedList .saved-item').length") == 1)
    qa.check("save view: checklist 8", pg.evaluate("document.querySelectorAll('#commonChecks .checkitem').length") == 8)
    qa.check("save: overflow 0", qa.overflow() == 0, qa.overflow())
    # hmi
    pg.click('#view-save .backbtn'); pg.wait_for_timeout(250)
    pg.click('#view-tools [data-goto="hmi"]'); pg.wait_for_timeout(400)
    qa.check("hmi view", pg.evaluate("!document.getElementById('view-hmi').hidden"))
    pg.click('#hmiTabs [data-hmitab="ktp"]'); pg.wait_for_timeout(250)
    qa.check("hmi ktp tab switches", pg.evaluate("!document.getElementById('hmiKtp').hidden && document.getElementById('hmiWincc').hidden"))
    qa.check("hmi: overflow 0", qa.overflow() == 0, qa.overflow())
    # hw
    pg.click('#view-hmi .backbtn'); pg.wait_for_timeout(250)
    pg.click('#view-tools [data-goto="hw"]'); pg.wait_for_timeout(400)
    qa.check("hw view", pg.evaluate("!document.getElementById('view-hw').hidden"))
    pg.click('#hwTabs [data-hwtab="drive"]'); pg.wait_for_timeout(250)
    qa.check("hw drive tab switches", pg.evaluate("!document.getElementById('hwDrive').hidden"))
    qa.check("hw: overflow 0", qa.overflow() == 0, qa.overflow())
    # header search from sub-view
    qa.search("F07011")
    qa.check("header search from sub-view → search", pg.evaluate("!document.getElementById('view-search').hidden") and "F07011" in pg.evaluate("document.querySelector('#grid .row .code-lg').textContent"))
    pg.click("#qClear"); pg.wait_for_timeout(250)
    # theme toggle
    pg.click("#themeBtn"); pg.wait_for_timeout(400)
    qa.check("theme → light", pg.evaluate("document.documentElement.getAttribute('data-theme')") == "light")
    qa.check("light: overflow 0", qa.overflow() == 0, qa.overflow())
    if shots:
        qa.shot("after_desktop_light")
    pg.click("#themeBtn"); pg.wait_for_timeout(400)
    qa.check("theme → high-contrast (init.js 3-theme cycle)", pg.evaluate("document.documentElement.getAttribute('data-theme')") == "high-contrast")
    qa.check("high-contrast: overflow 0", qa.overflow() == 0, qa.overflow())
    if shots:
        qa.shot("after_desktop_highcontrast")
    pg.click("#themeBtn"); pg.wait_for_timeout(300)
    qa.check("theme → dark", pg.evaluate("document.documentElement.getAttribute('data-theme')") == "dark")
    # deep links
    pg.goto(BASE + "#view=led", wait_until="domcontentloaded"); pg.wait_for_timeout(1400)
    qa.check("deep link #view=led", pg.evaluate("!document.getElementById('view-led').hidden"))
    pg.goto(BASE + "#c/f07801", wait_until="domcontentloaded"); pg.wait_for_timeout(1400)
    qa.check("deep link #c/f07801 opens detail", pg.evaluate("document.getElementById('detail').classList.contains('is-open')"))
    # static code page
    href = pg.evaluate("(document.querySelector('#detailBody a.btn[href*=\"./code/\"]')||{}).getAttribute && document.querySelector('#detailBody a.btn[href*=\"./code/\"]').getAttribute('href')")
    if href:
        full = BASE.rstrip('/') + '/' + href.lstrip('./')
        resp = pg.goto(full, wait_until="domcontentloaded", timeout=60000)
        qa.check("static /code/ page 200: " + href, resp.status == 200, resp.status)
        qa.check("static page h1", pg.evaluate("document.querySelectorAll('h1').length") >= 1)
    qa.check("console/http errors 0 (desktop)", len(qa.errors) == 0, qa.errors[:6])
    pg.close()
    return qa.results


def mobile(ctx, shots):
    pg = ctx.new_page()
    qa = QA(pg)
    pg.goto(BASE, wait_until="domcontentloaded", timeout=60000)
    pg.wait_for_timeout(1800)
    qa.check("m root: view-search", pg.evaluate("!document.getElementById('view-search').hidden"))
    qa.check("m: overflow 0", qa.overflow() == 0, qa.overflow())
    nav = pg.evaluate("(() => { const r=document.querySelector('.topnav').getBoundingClientRect(); return [Math.round(r.top), Math.round(r.bottom), innerHeight]; })()")
    qa.check("m: bottom tab bar fixed", nav[1] >= nav[2] - 4 and nav[0] > 500, nav)
    qa.check("m: 4 tab buttons", pg.evaluate("document.querySelectorAll('.topnav .navbtn').length") == 4)
    qa.check("m: no broken imgs", len(qa.broken_imgs()) == 0)
    if shots:
        qa.shot("after_mobile")
    # category
    pg.click('#catChips [data-cat="drive"]'); pg.wait_for_timeout(350)
    qa.check("m tile drive: 251", pg.evaluate("document.getElementById('resultCount').textContent").strip() == "251건")
    qa.check("m tile: overflow 0", qa.overflow() == 0, qa.overflow())
    pg.click("#resetFilters") if pg.evaluate("!document.getElementById('resetFilters').hidden") else None
    pg.wait_for_timeout(250)
    # search + detail (full screen)
    qa.search("F07801")
    qa.check("m search F07801: overflow 0", qa.overflow() == 0, qa.overflow())
    qa.check("m search: viewport stays 390", pg.evaluate("innerWidth") == 390, pg.evaluate("innerWidth"))
    if shots:
        qa.shot("after_mobile_search")
    pg.click("#grid .row"); pg.wait_for_timeout(500)
    d = pg.evaluate("(() => { const r=document.getElementById('detail').getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height), innerWidth, innerHeight]; })()")
    qa.check("m detail full screen 390x844", d[0] == 390 and d[1] == 844 and d[2] == 390, d)
    qa.check("m detail: overflow 0", qa.overflow() == 0, qa.overflow())
    if shots:
        qa.shot("after_mobile_detail")
    pg.click("#detailClose"); pg.wait_for_timeout(300)
    pg.click("#qClear"); pg.wait_for_timeout(250)
    # hub tabs
    for hub in ["knowledge", "diag", "tools"]:
        qa.goto_view(hub); pg.wait_for_timeout(500)
        qa.check(f"m hub {hub}: visible & overflow 0", pg.evaluate(f"!document.getElementById('view-{hub}').hidden") and qa.overflow() == 0, qa.overflow())
    # tools → calc (mobile layout)
    pg.click('#view-tools [data-goto="calc"]'); pg.wait_for_timeout(500)
    qa.check("m calc: overflow 0", qa.overflow() == 0, qa.overflow())
    qa.goto_view("diag"); pg.wait_for_timeout(250)
    pg.click('#view-diag [data-goto="led"]'); pg.wait_for_timeout(450)
    qa.check("m led: overflow 0", qa.overflow() == 0, qa.overflow())
    qa.check("console/http errors 0 (mobile)", len(qa.errors) == 0, qa.errors[:6])
    pg.close()
    return qa.results


def main():
    serve()
    out = {}
    with sync_playwright() as p:
        b = p.chromium.launch(args=["--no-sandbox", "--lang=ko-KR"])
        ctx_d = b.new_context(viewport={"width": 1440, "height": 900}, locale="ko-KR", color_scheme="dark")
        out["desktop"] = desktop(ctx_d, SHOTS)
        ctx_d.close()
        ctx_m = b.new_context(viewport={"width": 390, "height": 844}, locale="ko-KR", is_mobile=True, color_scheme="dark")
        out["mobile"] = mobile(ctx_m, SHOTS)
        ctx_m.close()
        b.close()
    fails = [r for rs in out.values() for r in rs if not r["ok"]]
    print(json.dumps({"base": BASE, "total": sum(len(v) for v in out.values()), "failed": len(fails), "fails": fails}, ensure_ascii=False)[:3000])
    json.dump(out, open(os.environ.get("QA_RESULT", "/tmp/plc-doctor-redesign-qa.json"), "w"), ensure_ascii=False, indent=1)
    sys.exit(1 if fails else 0)


if __name__ == "__main__":
    main()
