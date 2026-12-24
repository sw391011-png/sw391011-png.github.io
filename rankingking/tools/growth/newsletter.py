"""주간 뉴스레터 HTML 만들기 — 기본은 파일만 만들고 보내지 않음.

    python3 rankingking/tools/growth/newsletter.py            # growth-out/newsletter/{YYYYWW}/weekly.html
    NEWSLETTER_SEND=draft python3 ... newsletter.py          # Buttondown 에 '임시 저장'으로만 올림
    NEWSLETTER_SEND=send  python3 ... newsletter.py          # Buttondown 으로 구독자에게 발송

Buttondown API(https://api.buttondown.com/v1/emails)를 씁니다. 키는 GitHub Secrets 의 NEWSLETTER_API_KEY.
구독 확인(더블 옵트인)과 수신 거부 링크는 Buttondown 이 처리합니다. 본문 끝의 {{ unsubscribe_url }} 은
Buttondown 이 받는 사람마다 실제 수신 거부 주소로 바꿉니다.
"""
import html
import json
import os
import urllib.request

from common import BASE, OUT, log_line, short, utm, won, write
from weekly_data import span, week


def row(r, kind):
    sign = "▼" if kind == "drop" else "▲"
    color = "#1d4ed8" if kind == "drop" else "#c2410c"
    return (f'<tr><td style="padding:8px 0;border-bottom:1px solid #eee;font-size:14px;line-height:1.5">'
            f'<span style="color:#6b7280">{html.escape(r["label"])}</span><br>{html.escape(short(r["name"], 60))}</td>'
            f'<td style="padding:8px 0 8px 12px;border-bottom:1px solid #eee;text-align:right;white-space:nowrap;font-size:14px">'
            f'{r["old"]:,}원 → <b>{r["now"]:,}원</b><br><span style="color:{color}">{sign} {abs(r["change"]) * 100:.0f}%</span></td></tr>')


def build(w):
    sp = span(w)
    link = utm(BASE + "weekly/", "newsletter", "email", "weekly")
    rises = "".join(row(r, "rise") for r in w["rises"][:10])
    drops = "".join(row(r, "drop") for r in w["drops"][:10])
    firsts = "".join(f'<li style="margin:4px 0">{html.escape(t["label"])}: {html.escape(short(t["name"], 50))}'
                     + (f' ({won(t["price"])})' if t["price"] else "") + "</li>" for t in w["firsts"][:10])
    return f"""<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>랭킹킹 주간 랭킹 ({sp})</title></head>
<body style="margin:0;background:#f6f7f9;font-family:-apple-system,'Apple SD Gothic Neo','Noto Sans KR',sans-serif;color:#111">
<div style="max-width:600px;margin:0 auto;background:#fff;padding:24px 20px">
<p style="margin:0;color:#6b7280;font-size:13px">랭킹킹 주간 랭킹 · {sp}</p>
<h1 style="font-size:22px;line-height:1.35;margin:8px 0 12px">이번 주 가격이 가장 많이 오른 상품·내린 상품 TOP 10</h1>
<p style="font-size:14px;line-height:1.6;color:#374151">19개 쇼핑몰 공식 랭킹에서 매일 아침 관측한 표시가를 일주일 전과 비교했습니다.
이번 주 가격이 오른 상품은 {w['rise_count']}개, 내린 상품은 {w['drop_count']}개였어요. 쿠폰·배송비는 반영하지 않았습니다.</p>
<h2 style="font-size:17px;margin:24px 0 4px">가장 많이 오른 상품 TOP {min(10, len(w['rises']))}</h2>
<table role="presentation" style="width:100%;border-collapse:collapse">{rises or '<tr><td>이번 주에는 없어요.</td></tr>'}</table>
<h2 style="font-size:17px;margin:24px 0 4px">가장 많이 내린 상품 TOP {min(10, len(w['drops']))}</h2>
<table role="presentation" style="width:100%;border-collapse:collapse">{drops or '<tr><td>이번 주에는 없어요.</td></tr>'}</table>
<h2 style="font-size:17px;margin:24px 0 4px">쇼핑몰별 오늘 1위</h2>
<ul style="padding-left:18px;font-size:14px;line-height:1.5">{firsts}</ul>
<p style="margin:24px 0"><a href="{html.escape(link)}" style="display:inline-block;background:#2548bb;color:#fff;text-decoration:none;padding:12px 18px;border-radius:8px;font-size:15px">이번 주 전체 보기</a></p>
<p style="font-size:12px;line-height:1.6;color:#6b7280">이 메일은 랭킹킹 주간 랭킹을 구독 신청하고 확인한 분께 보냅니다.
더 받지 않으려면 <a href="{{{{ unsubscribe_url }}}}" style="color:#6b7280">수신 거부</a>를 눌러 주세요.
개인정보 처리 안내: <a href="{BASE}privacy.html" style="color:#6b7280">{BASE}privacy.html</a></p>
</div></body></html>
"""


def main():
    w = week()
    doc = build(w)
    folder = OUT / "newsletter" / w["wid"].replace("-W", "")
    out = write(folder / "weekly.html", doc)
    mode = (os.environ.get("NEWSLETTER_SEND") or "").strip().lower()
    key = os.environ.get("NEWSLETTER_API_KEY")
    if mode not in ("draft", "send") or not key:
        log_line("newsletter", mode="dry-run", file=str(out), reason="NEWSLETTER_SEND 가 draft/send 가 아니거나 키 없음")
        return
    payload = {"subject": f"랭킹킹 주간 랭킹 · {span(w)}", "body": doc, "status": "draft" if mode == "draft" else "about_to_send"}
    req = urllib.request.Request("https://api.buttondown.com/v1/emails", data=json.dumps(payload).encode(), method="POST",
                                 headers={"Authorization": f"Token {key}", "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            res = json.loads(r.read().decode() or "{}")
        log_line("newsletter", mode=mode, ok=True, id=str(res.get("id", "")))
    except Exception as e:  # noqa: BLE001 — 실패는 로그로 남기고 워크플로를 실패로 끝낸다
        log_line("newsletter", mode=mode, ok=False, error=str(getattr(e, "code", "") or e)[:120])
        raise SystemExit(1)


if __name__ == "__main__":
    main()
