#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""로컬 서버로 페이지를 열어 콘솔 오류·링크·화면을 확인한다."""
import os, sys, threading, http.server, socketserver, functools, urllib.request
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, 'tmp')
os.makedirs(OUT, exist_ok=True)


class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def serve():
    handler = functools.partial(Handler, directory=ROOT)
    httpd = socketserver.TCPServer(('127.0.0.1', 8765), handler)
    httpd.allow_reuse_address = True
    t = threading.Thread(target=httpd.serve_forever, daemon=True)
    t.start()
    return httpd


def main():
    httpd = serve()
    errors = []
    results = []
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        ctx = b.new_context(viewport={'width': 1280, 'height': 950}, device_scale_factor=1)
        page = ctx.new_page()
        page.on('console', lambda m: errors.append(('console', page.url, m.type, m.text)) if m.type == 'error' else None)
        page.on('pageerror', lambda e: errors.append(('pageerror', page.url, str(e))))
        page.on('requestfailed', lambda r: errors.append(('requestfailed', r.url, r.failure)))

        # 1) 메인
        page.goto('http://127.0.0.1:8765/lunch/', wait_until='networkidle')
        page.wait_for_timeout(1200)
        results.append(('main title', page.title()))
        results.append(('daily cards', page.locator('.daily-card').count()))
        results.append(('vote rows', page.locator('.vote-row').count()))
        results.append(('menu index links', page.locator('.mi-group a').count()))
        page.screenshot(path=os.path.join(OUT, 'v2-main.png'), full_page=False)
        # 룰렛 돌리기
        page.click('#spinBtn2')
        page.wait_for_timeout(5200)
        results.append(('result name', page.inner_text('#resultName')))
        results.append(('share msg', page.inner_text('#shareMsg')))
        results.append(('map href', page.get_attribute('#mapLink', 'href')))
        page.screenshot(path=os.path.join(OUT, 'v2-main-result.png'), full_page=False)
        # 투표
        page.locator('.vr-add').first.click()
        page.wait_for_timeout(400)
        results.append(('vote url', page.url))
        page.screenshot(path=os.path.join(OUT, 'v2-main-vote.png'), full_page=False)
        # 월드컵 링크
        page.goto('http://127.0.0.1:8765/lunch/worldcup.html', wait_until='networkidle')
        page.click('#startBtn')
        page.wait_for_timeout(500)
        results.append(('wc round', page.inner_text('#wcRound')))
        page.screenshot(path=os.path.join(OUT, 'v2-worldcup.png'), full_page=False)
        for i in range(16):
            btns = page.locator('#wcMatch button[data-pick]')
            if btns.count() < 2:
                break
            btns.first.click()
            page.wait_for_timeout(120)
        page.wait_for_timeout(600)
        results.append(('wc result hidden', page.locator('#resultCard').is_hidden()))
        results.append(('wc champ', page.inner_text('#wcChamp')))
        page.screenshot(path=os.path.join(OUT, 'v2-worldcup-result.png'), full_page=False)
        # 정적 페이지
        page.goto('http://127.0.0.1:8765/lunch/m/gimchijjigae.html', wait_until='networkidle')
        results.append(('menu h1', page.inner_text('h1')))
        page.screenshot(path=os.path.join(OUT, 'v2-menu-page.png'), full_page=False)
        page.goto('http://127.0.0.1:8765/lunch/s/hangover.html', wait_until='networkidle')
        results.append(('sit h1', page.inner_text('h1')))
        page.screenshot(path=os.path.join(OUT, 'v2-sit-page.png'), full_page=False)

        # 모바일 메인
        m = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True)
        mp = m.new_page()
        mp.on('console', lambda msg: errors.append(('m-console', mp.url, msg.type, msg.text)) if msg.type == 'error' else None)
        mp.on('pageerror', lambda e: errors.append(('m-pageerror', mp.url, str(e))))
        mp.goto('http://127.0.0.1:8765/lunch/', wait_until='networkidle')
        mp.wait_for_timeout(1200)
        mp.screenshot(path=os.path.join(OUT, 'v2-mobile.png'), full_page=False)
        mp.goto('http://127.0.0.1:8765/lunch/worldcup.html', wait_until='networkidle')
        mp.click('#startBtn')
        mp.wait_for_timeout(500)
        mp.screenshot(path=os.path.join(OUT, 'v2-mobile-worldcup.png'), full_page=False)
        b.close()
    httpd.shutdown()
    print('\n'.join('%s: %s' % (k, v) for k, v in results))
    print('--- errors ---')
    for e in errors:
        print(e)
    print('error count:', len(errors))


if __name__ == '__main__':
    main()
