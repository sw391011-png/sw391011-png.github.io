#!/usr/bin/env python3
"""로또 6/45 리얼 추첨기 — 정적 페이지 생성기 (v2).

history.json 하나로 사이트의 모든 정적 페이지를 다시 만든다.

  lotto/index.html                최신 회차·날짜·자동 반영 문구 동기화(부분 패치)
  lotto/round/<n>/index.html      1~최신 회차 당첨번호 (1,254개)
  lotto/round/index.html          회차별 당첨번호 목록(연도별)
  lotto/number/<n>/index.html     1~45 번호 통계 (45개)
  lotto/recommend/index.html      다음 회차 추천번호 5게임 (오락용)
  lotto/calculator/index.html     당첨금 실수령액 계산기
  lotto/check/index.html          용지 QR·번호 대조 + 결과 카드
  lotto/sitemap.xml               전체 URL
  robots.txt                      Sitemap 줄 보장

사용: python3 lotto/tools/build_static.py [repo_root]
"""
import json
import random
import re
import sys
from collections import Counter
from datetime import date
from pathlib import Path

BASE = "https://sw391011-png.github.io/lotto"
SITE = "https://sw391011-png.github.io"
BRAND = "로또 6/45 리얼 추첨기"
HUB = "전환의 숫자"          # 사이트 하단에 쓰는 브랜드(허브 표기)
HUB_URL = f"{SITE}/start/"     # 도구 모음

NAV = [
    ("draw", "/", "추첨기"),
    ("recommend", "/recommend/", "이번 주 추천번호"),
    ("round", "/round/", "회차별 당첨번호"),
    ("calculator", "/calculator/", "실수령액 계산기"),
    ("check", "/check/", "용지 QR 대조"),
]


# ---------------------------------------------------------------- 공통 유틸
def won(n):
    return f"{n:,}원"


def net_amount(amount):
    """실수령액: 200만원 이하 비과세, 3억까지 22%, 3억 초과분 33%."""
    if amount <= 2_000_000:
        tax = 0
    elif amount <= 300_000_000:
        tax = int(amount * 0.22)
    else:
        tax = int(300_000_000 * 0.22 + (amount - 300_000_000) * 0.33)
    return amount - tax, tax


def bclass(n):
    if n <= 10:
        return "b1"
    if n <= 20:
        return "b2"
    if n <= 30:
        return "b3"
    if n <= 40:
        return "b4"
    return "b5"


def ball(n, sm=False, href=None):
    cls = f"ball {bclass(n)}" + (" sm" if sm else "")
    txt = str(n)
    if href:
        return f'<a class="{cls} balllink" href="{href}">{txt}</a>'
    return f'<span class="{cls}">{txt}</span>'


CSS = """
:root{--pnl:rgba(255,255,255,.045);--bd:rgba(255,255,255,.09);--tx:#eaf0fb;
--mu:#93a0bd;--ac:#ffd76a;--gr:#5be2a1;--rd:#ff9b9b}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;background:#05080f;color:var(--tx);line-height:1.65;
font-family:-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Malgun Gothic","Segoe UI",system-ui,sans-serif;
-webkit-font-smoothing:antialiased;padding-bottom:24px}
body::before{content:'';position:fixed;inset:0;z-index:-1;background:
radial-gradient(120% 62% at 50% -8%,#1d2f52 0%,#0a1120 46%,#04060c 100%)}
.wrap{max-width:760px;margin:0 auto;padding:14px 16px 8px}
a{color:#8fbcff}
.hd{display:flex;align-items:center;justify-content:space-between;gap:10px;
flex-wrap:wrap;padding:4px 0 12px}
.brand{display:flex;align-items:baseline;gap:8px;text-decoration:none;color:inherit}
.brand b{font-size:17px;font-weight:900;letter-spacing:-.5px;
background:linear-gradient(180deg,#fff 10%,#ffd76a 95%);-webkit-background-clip:text;
background-clip:text;color:transparent}
.brand span{font-size:10.5px;color:#7d8aa5;font-weight:800;letter-spacing:.3px}
nav.q{display:flex;gap:6px;flex-wrap:wrap}
nav.q a{font-size:12px;font-weight:800;color:#c3cee3;text-decoration:none;
border:1px solid var(--bd);background:rgba(255,255,255,.05);padding:6px 10px;
border-radius:999px;white-space:nowrap}
nav.q a.on{color:#0a1120;background:linear-gradient(180deg,#ffe089,#f4c400);
border-color:transparent}
.crumb{font-size:12px;color:#8494b0;margin:4px 0 8px}
.crumb a{color:#8494b0;text-decoration:none}
.crumb a:hover{color:#b8c6e0}
h1{font-size:22px;line-height:1.36;letter-spacing:-.6px;margin:4px 0 6px}
h1 .dt{color:var(--mu);font-weight:700;font-size:15px}
.sub{color:var(--mu);font-size:13.5px;margin:0 0 16px}
.card{background:var(--pnl);border:1px solid var(--bd);border-radius:18px;
padding:16px;margin:0 0 14px;box-shadow:inset 0 1px 0 rgba(255,255,255,.05)}
.card h2{font-size:15.5px;margin:0 0 12px;letter-spacing:-.3px}
.card h2 small{font-size:11.5px;color:#8494b0;font-weight:800;margin-left:6px}
.balls{display:flex;align-items:center;gap:7px;flex-wrap:wrap;margin:2px 0 4px}
.ball{width:44px;height:44px;border-radius:50%;display:grid;place-items:center;
font-weight:900;font-size:16px;flex:none;
box-shadow:inset -2px -3px 7px rgba(0,0,0,.32),inset 2px 2px 5px rgba(255,255,255,.5),0 6px 14px rgba(0,0,0,.35)}
.ball.sm{width:34px;height:34px;font-size:13px}
a.balllink{text-decoration:none;transition:transform .12s}
a.balllink:hover{transform:translateY(-2px)}
.b1{background:radial-gradient(circle at 33% 27%,#ffe99a,#f7c600 56%,#b58900);color:#231a00}
.b2{background:radial-gradient(circle at 33% 27%,#c2ecff,#45a8e2 56%,#1f6c9e);color:#04121c}
.b3{background:radial-gradient(circle at 33% 27%,#ffb6b6,#ef5a5a 56%,#a52626);color:#fff}
.b4{background:radial-gradient(circle at 33% 27%,#e6ebf1,#9aa3ad 56%,#5c656f);color:#fff}
.b5{background:radial-gradient(circle at 33% 27%,#dcf59a,#8fbf3c 56%,#587f18);color:#102000}
.plus{color:#93a0bd;font-weight:900;font-size:15px;padding:0 2px}
.kpis{display:grid;grid-template-columns:repeat(2,1fr);gap:8px;margin-top:14px}
.kpi{background:rgba(0,0,0,.26);border:1px solid rgba(255,255,255,.06);
border-radius:13px;padding:10px 12px}
.kpi .l{font-size:11px;color:#8c9ab6;font-weight:800;letter-spacing:-.1px}
.kpi .v{font-size:16px;font-weight:900;margin-top:2px;letter-spacing:-.5px}
.kpi .v.gr{color:var(--gr)}
.kpi .v.ac{color:var(--ac)}
.kpi .v.rd{color:var(--rd)}
table{width:100%;border-collapse:collapse;font-size:13.5px}
th,td{padding:8px 6px;border-bottom:1px solid rgba(255,255,255,.07);text-align:right}
th:first-child,td:first-child{text-align:left}
thead th{font-size:11px;color:#8494b0;font-weight:800;
border-bottom-color:rgba(255,255,255,.14)}
tbody tr:last-child td{border-bottom:0}
td.em{color:var(--gr);font-weight:900}
.row{display:flex;gap:8px;flex-wrap:wrap;margin-top:14px}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;
border:1px solid transparent;border-radius:12px;padding:11px 16px;font-size:14px;
font-weight:900;text-decoration:none;cursor:pointer;font-family:inherit;
line-height:1.2;-webkit-appearance:none}
.btn.p{background:linear-gradient(180deg,#ffe089,#f4c400);color:#1a1400}
.btn.g{background:rgba(255,255,255,.06);border-color:var(--bd);color:#dfe7f7}
.btn.sm{padding:8px 12px;font-size:12.5px;border-radius:10px}
.btn.off{opacity:.45}
.nav2{display:flex;justify-content:space-between;gap:8px;margin:16px 0 0}
.nav2 a,.nav2 span{flex:1;text-align:center;font-size:12.5px;font-weight:800;
padding:10px 8px;border-radius:12px;border:1px solid var(--bd);
background:rgba(255,255,255,.04);color:#cfdaee;text-decoration:none}
.nav2 span{opacity:.35}
.lnk{display:flex;gap:7px;flex-wrap:wrap;margin:0}
.lnk a{font-size:12.5px;font-weight:700;color:#cfdaee;text-decoration:none;
background:rgba(255,255,255,.05);border:1px solid var(--bd);padding:6px 10px;
border-radius:999px}
.lnk a:hover{border-color:rgba(255,255,255,.25)}
.tip{font-size:12px;color:#8494b0;line-height:1.6;margin:10px 0 0}
.dis{font-size:11.5px;color:#7f8ea9;margin-top:14px;line-height:1.7}
.list{list-style:none;padding:0;margin:0;font-size:13.5px}
.list li{display:flex;justify-content:space-between;gap:10px;padding:7px 0;
border-bottom:1px solid rgba(255,255,255,.06)}
.list li:last-child{border-bottom:0}
.list a{text-decoration:none;color:#dfe7f7;font-weight:800}
.list .d{color:#8494b0;font-size:12px}
.grid45{display:grid;grid-template-columns:repeat(auto-fill,minmax(38px,1fr));gap:6px}
.grid45 a{display:grid;place-items:center;height:36px;border-radius:10px;
font-size:12.5px;font-weight:800;text-decoration:none;color:#cfdaee;
background:rgba(255,255,255,.05);border:1px solid var(--bd)}
.grid45 a.on{color:#0a1120;background:linear-gradient(180deg,#ffe089,#f4c400);
border-color:transparent}
.bar{height:8px;border-radius:6px;background:rgba(255,255,255,.09);overflow:hidden}
.bar i{display:block;height:100%;background:linear-gradient(90deg,#f4c400,#ffe089)}
.pair{display:grid;grid-template-columns:1fr auto;gap:4px 10px;align-items:center;
padding:7px 0;border-bottom:1px solid rgba(255,255,255,.06);font-size:13px}
.pair:last-child{border-bottom:0}
.pair .n{font-weight:800;color:#dfe7f7}
.pair .c{color:#8494b0;font-size:12px;font-weight:800}
.pair .b{grid-column:1/-1}
.year{margin:0 0 10px}
.year summary{cursor:pointer;font-weight:900;font-size:14px;padding:8px 0;color:#dfe7f7}
.year .ylist{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:6px}
.year .ylist a{font-size:12.5px;text-decoration:none;color:#cfdaee;
background:rgba(255,255,255,.04);border:1px solid var(--bd);border-radius:10px;
padding:7px 9px;display:block}
.year .ylist a b{font-weight:900}
.year .ylist a span{display:block;color:#8494b0;font-size:11px}
footer.ft{max-width:760px;margin:26px auto 0;padding:14px 16px 30px;
border-top:1px solid rgba(255,255,255,.08);font-size:12px;color:#8494b0}
footer.ft p{margin:0 0 6px}
footer.ft a{color:#b8c6e0;text-decoration:none}
footer.ft a:hover{text-decoration:underline}
.dark{color:#8494b0}
input[type=number],input[type=text],select,textarea{font-family:inherit;
font-size:15px;color:#eaf0fb;background:rgba(0,0,0,.3);border:1px solid var(--bd);
border-radius:11px;padding:10px 12px;width:100%}
input:focus,select:focus,textarea:focus{outline:2px solid rgba(255,215,106,.45);
outline-offset:1px}
label.fl{display:block;font-size:12px;font-weight:800;color:#93a0bd;margin:0 0 6px}
table{font-variant-numeric:tabular-nums}
table.num th,table.num td{white-space:nowrap}
table.num th:first-child,table.num td:first-child{white-space:nowrap}
@media(max-width:560px){ .c4{display:none} }
@media(max-width:480px){
 h1{font-size:19.5px}
 .ball{width:36px;height:36px;font-size:14px}
 .ball.sm{width:30px;height:30px;font-size:12px}
 .balls{gap:6px}
 .kpis{grid-template-columns:repeat(2,1fr)}
 nav.q a{font-size:11.5px;padding:5px 9px}
 table{font-size:12.5px}
 th,td{padding:7px 4px}
 .kpi .v{font-size:15px}
}
"""


def head(title, desc, path, jsonld=None, extra="",
         robots="index,follow,max-image-preview:large"):
    url = BASE + path
    ld = f'<script type="application/ld+json">{json.dumps(jsonld, ensure_ascii=False)}</script>' if jsonld else ""
    return f"""<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="google-adsense-account" content="ca-pub-1228559005793652">
<title>{title}</title>
<meta name="description" content="{desc}">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Ccircle cx='32' cy='32' r='30' fill='%23f7c600'/%3E%3Ccircle cx='32' cy='32' r='23' fill='none' stroke='%23fff' stroke-width='3' opacity='.9'/%3E%3Ctext x='32' y='41' font-size='22' font-weight='bold' text-anchor='middle' fill='%23231a00' font-family='sans-serif'%3E6/45%3C/text%3E%3C/svg%3E">
<link rel="canonical" href="{url}">
<meta name="robots" content="{robots}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="{BRAND}">
<meta property="og:locale" content="ko_KR">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{desc}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{BASE}/og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{title}">
<meta name="twitter:description" content="{desc}">
<meta name="twitter:image" content="{BASE}/og.png">
<link rel="stylesheet" href="{BASE}/assets/site.css">
{extra}
{ld}
</head>
<body>
<div class="wrap">
"""


def header(active):
    parts = []
    for key, href, label in NAV:
        cls = ' class="on"' if key == active else ""
        parts.append(f'<a href="{BASE}{href}"{cls}>{label}</a>')
    links = "".join(parts)
    return f"""<header class="hd">
  <a class="brand" href="{BASE}/"><b>로또 6/45</b> <span>리얼 추첨기</span></a>
  <nav class="q">{links}</nav>
</header>
"""


def footer(latest):
    return f"""</div>
<footer class="ft">
  <p>© {HUB} · {BRAND} — 45개 공이 실제로 굴러가는 번호 추첨기</p>
  <p class="dark">데이터: 동행복권 공식 당첨 결과(1회~{latest}회). 과거 기록은 다음 회차를 보장하지 않으며,
  이 사이트의 모든 번호·통계·금액은 <b>오락용</b>입니다.</p>
  <p><a href="{BASE}/">추첨기</a> · <a href="{BASE}/recommend/">이번 주 추천번호</a> ·
  <a href="{BASE}/round/">회차별 당첨번호</a> · <a href="{BASE}/calculator/">실수령액 계산기</a> ·
  <a href="{BASE}/check/">용지 QR 대조</a></p>
  <p><a href="{SITE}/privacy.html">개인정보 처리방침</a> ·
  <a href="{SITE}/about.html">서비스 소개</a> · <a href="{SITE}/terms.html">이용약관</a> ·
  <a href="{SITE}/contact.html">문의</a> · <a href="{HUB_URL}">도구 모음</a></p>
</footer>
</body>
</html>
"""


GUIDE_STYLE = ("max-width:760px;margin:18px auto 0;padding:20px 20px 8px;border:1px solid #e5e7eb;border-radius:14px;"
              "background:#fbfcfd;font-size:14.5px;line-height:1.75;color:#1f2937")


def guide_block(title, lead, points, faqs, source):
    items = "".join(f'<li style="margin:5px 0">{p}</li>\n' for p in points)
    det = "".join(
        f'<details style="border:1px solid #e5e7eb;border-radius:10px;padding:9px 13px;margin:6px 0;background:#fff">'
        f'<summary style="font-weight:700;cursor:pointer">{q}</summary><p style="margin:6px 0 2px">{a}</p></details>\n'
        for q, a in faqs)
    return (f'<section class="site-guide" aria-label="도구 안내" style="{GUIDE_STYLE}">\n'
            f'<h2 style="font-size:17px;margin:0 0 8px">{title}</h2>\n'
            f'<p style="margin:8px 0">{lead}</p>\n'
            f'<ul style="margin:8px 0;padding-left:20px">\n{items}</ul>\n'
            f'<h3 style="font-size:15px;margin:14px 0 6px">자주 묻는 질문</h3>\n{det}'
            f'<p style="margin:10px 0 0;font-size:13px;color:#6b7280">{source}</p>\n</section>\n\n')


GUIDE_RECOMMEND = guide_block(
    "이번 주 추천번호, 이렇게 봐요",
    "이 페이지는 1회부터 최신 회차까지 동행복권 공식 당첨번호를 모아 만든 오락용 번호 추천이에요. 로또는 매 회차 독립 시행이라 어떤 번호를 골라도 1등 확률은 약 814만 분의 1로 같아요.",
    ["핫 번호: 최근 50회에서 자주 나온 번호에 가중치를 줬어요.",
     "콜드 번호: 오래 나오지 않은 번호에 가중치를 줬어요. 오래 안 나왔다고 다음에 더 잘 나오지는 않아요.",
     "균형: 홀짝 3:3, 합계 100~175 조건을 맞춘 조합이에요.",
     "같은 조건이라도 다시 뽑기를 누르면 결과가 달라져요. 구매는 복권 판매점에서, 당첨 확인은 동행복권 공식 결과로 해 주세요.",
     "번호는 1~45 중 여섯 개를 고르면 되고, 이 페이지의 5게임은 핫 두 게임·콜드 두 게임·균형 한 게임으로 나눠 구성했어요."],
    [("자주 나온 번호가 다음에 또 나올까요?",
      "아니요. 추첨은 매번 새로 하기 때문에 과거 빈도는 다음 회차 확률에 영향을 주지 않아요. 통계는 오락용으로만 봐 주세요."),
     ("추천번호가 당첨될 확률은?",
      "어떤 조합이든 1등 확률은 같아요. 이 페이지는 번호를 고르는 참고용이지 당첨을 보장하지 않아요."),
     ("5게임을 다 사야 하나요?",
      "아니요. 5게임은 핫·콜드·균형 서로 다른 기준으로 뽑은 예시라 마음에 드는 게임만 골라도 돼요. 게임당 가격은 1,000원이고 구매는 복권 판매점에서 해요.")],
    "데이터: 동행복권 공식 당첨 결과(1~최신 회차). 모든 내용은 오락용입니다.")

GUIDE_CALCULATOR = guide_block(
    "실수령액, 이렇게 계산해요",
    "로또 당첨금 세금은 200만 원 이하, 3억 원 이하, 3억 원 초과 구간으로 나눠 붙어요. 금액을 넣으면 세금과 실수령액을 바로 계산해요.",
    ["200만 원 이하: 세금 0원.",
     "200만 원 초과 ~ 3억 원: 22%(소득세 20% + 지방소득세 2%).",
     "3억 원 초과: 3억 원까지는 22%, 넘는 부분은 33%(소득세 30% + 지방소득세 3%).",
     "예: 10억 원 → 세금 2억 9,700만 원, 실수령 7억 300만 원. 전액에 33%가 붙는 게 아니라 구간별로 나눠 계산해요."],
    [("3억 원을 넘으면 전액 33%인가요?",
      "아니요. 3억 원까지는 22%, 3억 원을 넘는 금액에만 33%를 적용해요."),
     ("세금은 언제 떼나요?",
      "당첨금을 받을 때 지급 기관이 원천징수한 뒤 지급해요. 실제 지급액은 지급 기관 안내가 기준이에요.")],
    "계산 기준: 소득세법상 기타소득 원천징수 세율(22%·33%). 참고용이며 실제 지급액은 지급 기관 안내를 따릅니다.")

GUIDE_CHECK = guide_block(
    "용지 QR 대조, 이렇게 써요",
    "용지 오른쪽 위 QR을 찍으면 회차와 번호를 읽어 당첨 번호와 바로 맞춰 봐요. QR 인식이 안 되면 번호를 직접 입력해도 돼요.",
    ["진행 순서: 1) QR 찍기 또는 번호 입력, 2) 회차와 번호 확인, 3) 대조하기 → 결과 카드 만들기.",
     "등수 기준: 6개 1등, 5개+보너스 2등, 5개 3등, 4개 4등, 3개 5등.",
     "카메라와 사진은 기기 안에서만 처리하고 서버로 보내지 않아요.",
     "번호 입력 칸에는 한 줄에 한 게임씩 6개 번호를 적으면 여러 게임을 한 번에 대조해요.",
     "이 대조기는 참고용 오락 도구예요. 실제 당첨 여부와 지급액은 복권 판매점과 동행복권 공식 확인이 기준이에요."],
    [("QR이 인식되지 않아요.",
      "QR 값 직접 붙여넣기에 QR을 읽은 값을 넣거나, 회차와 번호를 직접 입력해 대조해 보세요."),
     ("여러 게임을 한 번에 대조할 수 있나요?",
      "네. 번호 입력 칸에 한 줄에 한 게임씩 적으면 여러 게임을 한 번에 대조해요."),
     ("결과 카드는 실제 증빙인가요?",
      "아니요. 결과 카드는 오락용 이미지이고 실제 당첨 증빙으로 쓸 수 없어요.")],
    "대조 기준: 동행복권 6/45 당첨 번호와 등수 기준. 참고용입니다.")


def crumb(items):
    parts = [f'<a href="{BASE}/">추첨기</a>']
    for label, href in items:
        parts.append(f'<a href="{BASE}{href}">{label}</a>' if href else f"<span>{label}</span>")
    return '<div class="crumb">' + " › ".join(parts) + "</div>"


def webpage_ld(title, desc, path, extra_nodes=None):
    url = BASE + path
    graph = [{
        "@type": "WebPage",
        "@id": url + "#page",
        "url": url,
        "name": title,
        "description": desc,
        "inLanguage": "ko",
        "isPartOf": {"@type": "WebSite", "name": BRAND, "url": BASE + "/"},
    }]
    if extra_nodes:
        graph.extend(extra_nodes)
    return {"@context": "https://schema.org", "@graph": graph}


def breadcrumb_ld(items):
    el = []
    for i, (name, path) in enumerate(items, start=1):
        node = {"@type": "ListItem", "position": i, "name": name}
        if path:
            node["item"] = BASE + path
        el.append(node)
    return {"@type": "BreadcrumbList", "itemListElement": el}


# ---------------------------------------------------------------- 통계
def build_stats(rounds):
    hits = Counter()
    bonus_hits = Counter()
    last_seen = {}
    prev_seen = {}
    gaps = {n: [] for n in range(1, 46)}
    pairs = Counter()
    for row in rounds:
        nums = row[2:8]
        for n in nums:
            hits[n] += 1
            prev_seen[n] = last_seen.get(n)
            if prev_seen[n] is not None:
                gaps[n].append(row[0] - prev_seen[n])
            last_seen[n] = row[0]
        bonus_hits[row[8]] += 1
        for i in range(6):
            for j in range(i + 1, 6):
                pairs[(nums[i], nums[j])] += 1
    return {"hits": hits, "bonus": bonus_hits, "last": last_seen,
            "prev": prev_seen, "gaps": gaps, "pairs": pairs}


# ---------------------------------------------------------------- 회차 페이지
def round_page(row, rounds, stats, latest, idx):
    n, dt, nums, bonus = row[0], row[1], row[2:8], row[8]
    prizes, counts = row[9:14], (list(row[14:19]) + [0] * 5)[:5]
    net, tax = net_amount(prizes[0])
    odd = sum(x % 2 for x in nums)
    total = sum(nums)
    cons = sum(1 for a, b in zip(nums, nums[1:]) if b - a == 1)
    low = sum(1 for x in nums if x <= 22)

    prize_rows = ""
    for i in range(5):
        cnt = f"{counts[i]:,}명" if counts[i] else "—"
        tot = won(prizes[i] * counts[i]) if counts[i] else "—"
        prize_rows += (f"<tr><td>{i+1}등</td><td>{won(prizes[i])}</td>"
                       f"<td>{cnt}</td><td class=\"c4\">{tot}</td></tr>")
    net_cell = f"{won(net)} <span class=\"dark\">(세금 {won(tax)})</span>"

    num_links = "".join(
        ball(x, href=f"{BASE}/number/{x}/") for x in nums)
    bonus_link = ball(bonus, href=f"{BASE}/number/{bonus}/")

    prev_row = rounds[idx - 1] if idx > 0 else None
    next_row = rounds[idx + 1] if idx + 1 < len(rounds) else None
    prev_a = (f'<a href="{BASE}/round/{prev_row[0]}/">← {prev_row[0]}회 당첨번호</a>'
              if prev_row else '<span>← 이전 회차 없음</span>')
    next_a = (f'<a href="{BASE}/round/{next_row[0]}/">{next_row[0]}회 당첨번호 →</a>'
              if next_row else '<span>다음 회차 없음 →</span>')

    recent = rounds[max(0, idx - 10):idx][::-1]
    recent_html = "".join(
        f'<li><a href="{BASE}/round/{r[0]}/">{r[0]}회</a>'
        f'<span class="d">{r[1]}</span></li>' for r in recent)

    cnt1 = f"{counts[0]:,}명" if counts[0] else "—"
    title = f"{n}회 로또 당첨번호 ({dt}) — 1등 {won(prizes[0])}"
    desc = (f"로또 6/45 {n}회({dt}) 당첨번호 {' '.join(map(str, nums))} + 보너스 {bonus}. "
            f"1등 {cnt1} {won(prizes[0])}, 세후 실수령액 {won(net)}. "
            f"홀짝 {odd}:{6-odd}, 합계 {total}.")
    path = f"/round/{n}/"
    ld = webpage_ld(title, desc, path, [breadcrumb_ld([
        ("회차별 당첨번호", "/round/"), (f"{n}회", f"/round/{n}/")])])
    ld["@graph"][0]["datePublished"] = dt
    ld["@graph"][0]["dateModified"] = dt

    body = f"""{header("round")}
{crumb([("회차별 당첨번호", "/round/"), (f"{n}회", None)])}
<h1>{n}회 로또 당첨번호 <span class="dt">({dt})</span></h1>
<p class="sub">동행복권 6/45 {n}회 추첨 결과 · 1등 {cnt1} · 세후 실수령 {won(net)}</p>

<div class="card">
  <div class="balls">{num_links}<span class="plus">+</span>{bonus_link}</div>
  <div class="kpis">
    <div class="kpi"><div class="l">홀 : 짝</div><div class="v">{odd} : {6-odd}</div></div>
    <div class="kpi"><div class="l">번호 합계</div><div class="v">{total}</div></div>
    <div class="kpi"><div class="l">연속한 번호</div><div class="v">{cons}쌍</div></div>
    <div class="kpi"><div class="l">1등 실수령액</div><div class="v gr">{won(net)}</div></div>
  </div>
  <div class="row">
    <a class="btn p" href="{BASE}/check/?round={n}">내 번호 대조하기</a>
    <a class="btn g" href="{BASE}/calculator/?amount={prizes[0]}">실수령액 계산기</a>
  </div>
</div>

<div class="card">
  <h2>등수별 당첨금 · 인원 <small>1게임 기준 세전</small></h2>
  <table class="num">
    <thead><tr><th>등수</th><th>1인당 당첨금</th><th>당첨 인원</th><th class="c4">총 당첨금</th></tr></thead>
    <tbody>{prize_rows}</tbody>
  </table>
  <p class="tip">1등은 3억 원까지 22%, 3억 원 초과분 33%를 뗀 <b>{net_cell}</b>을 받습니다.
  4·5등은 200만 원 이하로 세금이 없습니다. 실제 지급액은 지급 기관 안내가 기준입니다.</p>
</div>

<div class="card">
  <h2>이 회차에 나온 번호의 역대 기록</h2>
  <p class="tip">번호를 누르면 1회~{latest}회 전체 출현 횟수와 마지막 출현 회차, 함께 나온 번호를 볼 수 있어요.</p>
  <div class="lnk" style="margin-top:10px">
    {''.join(f'<a href="{BASE}/number/{x}/">{x}번 · {stats["hits"][x]}회</a>' for x in nums)}
    <a href="{BASE}/number/{bonus}/">보너스 {bonus}번 · {stats["bonus"][bonus]}회</a>
  </div>
</div>

<div class="card">
  <h2>최근 회차 당첨번호</h2>
  <ul class="list">{recent_html}</ul>
  <div class="lnk" style="margin-top:12px"><a href="{BASE}/round/">전체 회차 목록</a></div>
</div>

<div class="nav2">{prev_a}{next_a}</div>
<p class="dis">※ 지난 회차의 기록입니다. 어떤 번호도 다음 회차의 당첨 확률을 바꾸지 않으며,
이 페이지의 모든 내용은 오락용입니다. 당첨금·인원은 동행복권 공식 발표값입니다.</p>
"""
    # 회차별 페이지는 숫자만 다른 자동 생성 페이지라 색인하지 않는다(2026-12-21, 애드센스 품질 정리)
    return head(title, desc, path, ld, robots="noindex,follow") + body + footer(latest)


# ---------------------------------------------------------------- 회차 목록
def round_index_page(rounds, latest):
    by_year = {}
    for row in rounds:
        by_year.setdefault(row[1][:4], []).append(row)
    blocks = ""
    for year in sorted(by_year, reverse=True):
        items = "".join(
            f'<a href="{BASE}/round/{r[0]}/"><b>{r[0]}회</b><span>{r[1]} · '
            f'{" ".join(map(str, r[2:8]))}</span></a>'
            for r in by_year[year][::-1])
        opened = " open" if year == sorted(by_year, reverse=True)[0] else ""
        blocks += (f'<details class="year"{opened}><summary>{year}년 '
                   f'({len(by_year[year])}회)</summary><div class="ylist">{items}</div></details>')

    title = f"로또 회차별 당첨번호 전체 목록 (1회~{latest}회)"
    desc = f"동행복권 로또 6/45 1회부터 {latest}회까지 회차별 당첨번호를 연도별로 모았습니다. 회차를 누르면 당첨번호·등수별 당첨금·실수령액을 볼 수 있습니다."
    path = "/round/"
    ld = webpage_ld(title, desc, path, [breadcrumb_ld([("회차별 당첨번호", "/round/")])])
    body = f"""{header("round")}
{crumb([("회차별 당첨번호", None)])}
<h1>회차별 당첨번호 전체 목록</h1>
<p class="sub">1회(2002-12-07)부터 {latest}회({rounds[-1][1]})까지 {len(rounds):,}회 · 연도를 눌러 펼쳐 보세요.</p>
<div class="card">{blocks}</div>
<div class="row">
  <a class="btn p" href="{BASE}/">번호 추첨기</a>
  <a class="btn g" href="{BASE}/recommend/">이번 주 추천번호</a>
  <a class="btn g" href="{BASE}/check/">내 번호 대조</a>
</div>
<p class="dis">※ 모든 회차는 오락용 기록입니다. 당첨금은 동행복권 공식 발표값이며, 실제 지급액은 지급 기관 안내가 기준입니다.</p>
"""
    return head(title, desc, path, ld) + body + footer(latest)


# ---------------------------------------------------------------- 번호 페이지
def number_page(num, rounds, stats, latest):
    hits = stats["hits"][num]
    bhits = stats["bonus"][num]
    last = stats["last"].get(num)
    gap_list = stats["gaps"][num]
    avg_gap = round(sum(gap_list) / len(gap_list), 1) if gap_list else 0
    since = latest - last if last else latest
    freq_pct = hits / len(rounds) * 100

    pair_rows = ""
    pair_list = sorted(
        ((b, c) for (a, b), c in stats["pairs"].items() if a == num),
        key=lambda x: -x[1])[:8]
    pair_list += sorted(
        ((a, c) for (a, b), c in stats["pairs"].items() if b == num),
        key=lambda x: -x[1])[:8]
    pair_list = sorted(pair_list, key=lambda x: -x[1])[:8]
    top = pair_list[0][1] if pair_list else 1
    for other, cnt in pair_list:
        pair_rows += (f'<div class="pair"><div class="n">{num} · {other}</div>'
                      f'<div class="c">{cnt}회</div>'
                      f'<div class="b"><div class="bar"><i style="width:{cnt/top*100:.0f}%"></i></div></div></div>')

    hit_rounds = [r for r in rounds if num in r[2:8]][-12:][::-1]
    recent = "".join(
        f'<li><a href="{BASE}/round/{r[0]}/">{r[0]}회</a>'
        f'<span class="d">{r[1]} · {" ".join(map(str, r[2:8]))}</span></li>' for r in hit_rounds)
    if not hit_rounds:
        recent = '<li><span class="d">출현 기록이 없습니다.</span></li>'

    grid = "".join(
        f'<a href="{BASE}/number/{x}/"' + (' class="on"' if x == num else '')
        + f'>{x}</a>' for x in range(1, 46))

    title = f"로또 {num}번 출현 횟수 {hits}회 · 마지막 {last}회 · 동반 출현 번호"
    desc = (f"로또 6/45 {num}번은 1회~{latest}회에서 당첨번호로 {hits}회, 보너스로 {bhits}회 나왔습니다. "
            f"마지막 출현은 {last}회({since}회 전), 함께 가장 많이 나온 번호는 "
            + ", ".join(f"{o}번({c}회)" for o, c in pair_list[:3]) + "입니다.")
    path = f"/number/{num}/"
    ld = webpage_ld(title, desc, path, [breadcrumb_ld([
        ("번호별 통계", None), (f"{num}번", f"/number/{num}/")])])
    body = f"""{header("round")}
{crumb([("번호별 통계", None), (f"{num}번", None)])}
<h1>로또 {num}번 통계 <span class="dt">출현 {hits}회 · 마지막 {last or '—'}회</span></h1>
<p class="sub">1회~{latest}회 {len(rounds):,}회 추첨 기준 · 번호를 눌러 다른 번호와 비교해 보세요.</p>

<div class="card">
  <div class="balls">{ball(num)}<span class="dark" style="font-size:13px;margin-left:6px">최근 {since}회 동안 나오지 않았습니다</span></div>
  <div class="kpis">
    <div class="kpi"><div class="l">당첨번호 출현</div><div class="v ac">{hits}회</div></div>
    <div class="kpi"><div class="l">보너스번호 출현</div><div class="v">{bhits}회</div></div>
    <div class="kpi"><div class="l">마지막 출현</div><div class="v">{last or '—'}회</div></div>
    <div class="kpi"><div class="l">평균 출현 간격</div><div class="v">{avg_gap}회</div></div>
  </div>
  <p class="tip">전체 {len(rounds):,}회 가운데 {freq_pct:.1f}%의 회차에서 당첨번호로 나왔습니다.
  6개 번호를 뽑는 추첨에서 한 번호가 나올 기대 비율은 약 13.3%(6/45)입니다.</p>
</div>

<div class="card">
  <h2>함께 나온 번호 <small>동반 출현 상위 8</small></h2>
  {pair_rows or '<p class="tip">기록이 없습니다.</p>'}
  <p class="tip">동반 출현은 두 번호가 같은 회차 당첨번호에 함께 들어간 횟수입니다.</p>
</div>

<div class="card">
  <h2>최근 출현 회차 <small>최대 12회</small></h2>
  <ul class="list">{recent}</ul>
</div>

<div class="card">
  <h2>번호 1~45 바로가기</h2>
  <div class="grid45">{grid}</div>
</div>

<div class="row">
  <a class="btn p" href="{BASE}/">번호 추첨기</a>
  <a class="btn g" href="{BASE}/check/">내 번호 대조</a>
  <a class="btn g" href="{BASE}/round/{latest}/">{latest}회 당첨번호</a>
</div>
<p class="dis">※ 과거 출현 기록일 뿐, 다음 회차의 당첨 확률을 바꾸지 않습니다. 모든 통계는 오락용입니다.</p>
"""
    # 번호별 통계도 숫자만 다른 자동 생성 페이지라 색인·사이트맵에서 뺀다(2026-12-21).
    return head(title, desc, path, ld, robots="noindex,follow") + body + footer(latest)


# ---------------------------------------------------------------- 추천번호
RECOMMEND_JS = r"""
(function(){
  var HOT=window.__HOT, COLD=window.__COLD;
  var OUT=document.getElementById('games');
  var label={hot:'핫',cold:'콜드',bal:'균형'};
  function pick(weights, rnd){
    var pool=[],i;for(i=1;i<=45;i++)pool.push(i);
    var out=[];
    while(out.length<6){
      var tot=0,j;for(j=0;j<pool.length;j++)tot+=weights[pool[j]];
      var r=rnd()*tot,acc=0,idx=pool.length-1;
      for(j=0;j<pool.length;j++){acc+=weights[pool[j]];if(r<=acc){idx=j;break;}}
      out.push(pool[idx]);pool.splice(idx,1);
    }
    return out.sort(function(a,b){return a-b});
  }
  function rnd(){return Math.random();}
  function balls(nums){
    return nums.map(function(n){
      var c=n<=10?'b1':n<=20?'b2':n<=30?'b3':n<=40?'b4':'b5';
      return '<span class="ball sm '+c+'">'+n+'</span>';
    }).join('');
  }
  function render(){
    var games=[['hot',pick(HOT,rnd)],['hot',pick(HOT,rnd)],
               ['cold',pick(COLD,rnd)],['cold',pick(COLD,rnd)]];
    var guard=0,g;
    do{
      g=[];while(g.length<6){var n=1+Math.floor(Math.random()*45);if(g.indexOf(n)<0)g.push(n);}
      g.sort(function(a,b){return a-b});
      var odd=g.filter(function(x){return x%2}).length;
      var sum=g.reduce(function(a,b){return a+b},0);
      guard++;
      if(odd===3&&sum>=100&&sum<=175)break;
    }while(guard<400);
    games.push(['bal',g]);
    OUT.innerHTML=games.map(function(it,i){
      return '<div class="game"><div class="gtop"><span class="gno">'+(String.fromCharCode(65+i))+'</span>'
        +'<span class="mode">'+label[it[0]]+'</span></div><div class="balls">'+balls(it[1])+'</div></div>';
    }).join('');
  }
  var btn=document.getElementById('respin');
  if(btn)btn.addEventListener('click',render);
  var copy=document.getElementById('copybtn');
  if(copy)copy.addEventListener('click',function(){
    var txt=[].map.call(OUT.querySelectorAll('.game'),function(g,i){
      var nums=[].map.call(g.querySelectorAll('.ball'),function(b){return b.textContent});
      return String.fromCharCode(65+i)+'  '+nums.join(' ');
    }).join('\n');
    if(navigator.clipboard&&navigator.clipboard.writeText){
      navigator.clipboard.writeText(txt).then(function(){
        copy.textContent='복사했어요';setTimeout(function(){copy.textContent='번호 복사';},1500);
      }).catch(function(){alert(txt)});
    }else{alert(txt)}
  });
})();
"""


def recommend_page(rounds, stats, latest):
    nxt = latest + 1
    rng = random.Random(nxt)  # 회차 시드: 같은 주에는 같은 기본 추천
    recent = Counter(x for r in rounds[-50:] for x in r[2:8])
    hot = {n: recent.get(n, 0) + 1 for n in range(1, 46)}
    cold = {n: (latest - stats["last"].get(n, 0)) + 1 for n in range(1, 46)}

    def pick(weights):
        pool = list(range(1, 46))
        out = []
        for _ in range(6):
            w = [weights[n] for n in pool]
            c = rng.choices(pool, weights=w)[0]
            out.append(c)
            pool.remove(c)
        return sorted(out)

    games = [("hot", pick(hot)), ("hot", pick(hot)),
             ("cold", pick(cold)), ("cold", pick(cold))]
    while True:
        g = sorted(rng.sample(range(1, 46), 6))
        if sum(x % 2 for x in g) == 3 and 100 <= sum(g) <= 175:
            games.append(("bal", g))
            break

    label = {"hot": "핫", "cold": "콜드", "bal": "균형"}
    game_html = "".join(
        f'<div class="game"><div class="gtop"><span class="gno">{chr(65+i)}</span>'
        f'<span class="mode">{label[k]}</span></div>'
        f'<div class="balls">{"".join(ball(x, sm=True) for x in g)}</div></div>'
        for i, (k, g) in enumerate(games))

    hot_top = ", ".join(f"{n}번({recent[n]}회)" for n, _ in recent.most_common(5))
    cold_top = ", ".join(f"{n}번({cold[n]}회 전)" for n in sorted(cold, key=lambda x: -cold[x])[:5])

    title = f"이번 주 로또 {nxt}회 추천번호 5게임 (핫·콜드·균형) — 오락용"
    desc = (f"로또 {nxt}회용으로 최근 50회 인기 번호(핫)와 오래 나오지 않은 번호(콜드), "
            f"홀짝·합 균형 모드로 뽑은 5게임을 보여 드립니다. 다시 뽑기 버튼으로 즉시 새 번호를 뽑을 수 있고, "
            f"모든 번호는 오락용입니다.")
    path = "/recommend/"
    ld = webpage_ld(title, desc, path, [breadcrumb_ld([("이번 주 추천번호", "/recommend/")])])
    extra_css = """<style>
.game{border:1px solid rgba(255,255,255,.08);border-radius:14px;padding:12px;
margin:0 0 10px;background:rgba(0,0,0,.2)}
.game:last-child{margin-bottom:0}
.gtop{display:flex;align-items:center;gap:8px;margin:0 0 8px}
.gno{width:24px;height:24px;border-radius:8px;display:grid;place-items:center;
font-size:12.5px;font-weight:900;background:rgba(255,215,106,.16);color:#ffd76a;
border:1px solid rgba(255,215,106,.3)}
.mode{font-size:11px;font-weight:800;color:#93a0bd;border:1px solid var(--bd);
padding:2px 8px;border-radius:999px}
.game .balls{gap:6px}
</style>"""
    body = f"""{header("recommend")}
{crumb([("이번 주 추천번호", None)])}
<h1>이번 주 로또 {nxt}회 추천번호</h1>
<p class="sub">{latest}회까지의 실제 당첨 데이터로 뽑은 5게임입니다. <b>오락용</b>이며 당첨을 보장하지 않습니다.</p>

<div class="card">
  <h2>추천 5게임 <small>A~E</small></h2>
  <div id="games">{game_html}</div>
  <div class="row">
    <button class="btn p" id="respin" type="button">다시 뽑기</button>
    <button class="btn g" id="copybtn" type="button">번호 복사</button>
  </div>
  <p class="tip">핫은 최근 50회에서 자주 나온 번호에, 콜드는 오래 나오지 않은 번호에 가중치를 줍니다.
  균형은 홀짝 3:3, 합계 100~175 조건을 만족하는 조합입니다. 같은 조건이라도 매번 결과가 달라집니다.</p>
</div>

<div class="card">
  <h2>어떤 기준으로 뽑았나요?</h2>
  <p class="tip">최근 50회 다빈도: {hot_top}</p>
  <p class="tip">가장 오래 나오지 않은 번호: {cold_top}</p>
  <p class="tip">번호별 자세한 기록은 <a href="{BASE}/number/1/">번호별 통계</a>에서,
  지난 회차 결과는 <a href="{BASE}/round/{latest}/">{latest}회 당첨번호</a>에서 볼 수 있어요.</p>
</div>

<div class="row">
  <a class="btn p" href="{BASE}/">추첨기에서 직접 뽑기</a>
  <a class="btn g" href="{BASE}/round/">회차별 당첨번호</a>
</div>
<p class="dis">※ 로또는 매 회차 독립 시행입니다. 어떤 번호 조합도 당첨 확률은 같고,
과거 통계는 다음 회차 확률을 바꾸지 않습니다. 이 페이지의 번호는 오락용입니다.</p>
<script>window.__HOT={json.dumps(hot)};window.__COLD={json.dumps(cold)};</script>
<script>{RECOMMEND_JS}</script>
"""
    return head(title, desc, path, ld, extra_css) + body + GUIDE_RECOMMEND + footer(latest)


# ---------------------------------------------------------------- 실수령액
TAX_JS = r"""
(function(){
  var amt=document.getElementById('amt'),out=document.getElementById('out');
  var eff=document.getElementById('eff');
  function taxOf(a){
    if(a<=2000000)return 0;
    if(a<=300000000)return Math.floor(a*0.22);
    return Math.floor(300000000*0.22+(a-300000000)*0.33);
  }
  function fmt(n){return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g,',')+'원';}
  function calc(){
    var a=Math.max(0,Math.floor(Number(amt.value)||0));
    var t=taxOf(a),net=a-t;
    if(!a){out.innerHTML='<p class="tip">당첨금을 입력하면 세금과 실수령액이 계산됩니다.</p>';
      if(eff)eff.textContent='';return;}
    var rate=a?(t/a*100):0;
    out.innerHTML='<div class="kpis" style="margin-top:0">'
      +'<div class="kpi"><div class="l">당첨금</div><div class="v">'+fmt(a)+'</div></div>'
      +'<div class="kpi"><div class="l">세금 (22% / 33%)</div><div class="v rd">-'+fmt(t)+'</div></div>'
      +'<div class="kpi"><div class="l">실수령액</div><div class="v gr">'+fmt(net)+'</div></div>'
      +'<div class="kpi"><div class="l">실효 세율</div><div class="v">'+rate.toFixed(1)+'%</div></div>'
      +'</div>';
    if(eff)eff.textContent='';
  }
  amt.addEventListener('input',calc);
  document.getElementById('calcBtn').addEventListener('click',calc);
  [].forEach.call(document.querySelectorAll('[data-amt]'),function(b){
    b.addEventListener('click',function(){amt.value=b.getAttribute('data-amt');calc();});
  });
  var q=new URLSearchParams(location.search).get('amount');
  if(q)amt.value=Math.floor(Number(q)||0);
  calc();
})();
"""


def calculator_page(rounds, latest):
    rows = rounds[-6:][::-1]
    table = ""
    for r in rows:
        net, tax = net_amount(r[9])
        cnt = f"{r[14]:,}명" if r[14] else "—"
        table += (f'<tr><td><a href="{BASE}/round/{r[0]}/">{r[0]}회</a></td>'
                  f'<td>{won(r[9])}</td><td>{cnt}</td><td class="em">{won(net)}</td></tr>')
    title = "로또 당첨금 실수령액 계산기 — 3억 이하 22% · 초과 33% 세후 계산"
    desc = ("로또 당첨금 세금을 계산합니다. 200만 원 이하 비과세, 3억 원 이하 22%, 3억 원 초과분 33%를 적용해 "
            f"실수령액과 실효 세율을 바로 보여 줍니다. {latest}회까지 실제 1등 실수령액 예시도 함께.")
    path = "/calculator/"
    ld = webpage_ld(title, desc, path, [
        breadcrumb_ld([("실수령액 계산기", "/calculator/")]),
        {"@type": "WebApplication", "name": "로또 당첨금 실수령액 계산기",
         "url": BASE + "/calculator/", "applicationCategory": "FinanceApplication",
         "operatingSystem": "Any", "inLanguage": "ko", "isAccessibleForFree": True,
         "offers": {"@type": "Offer", "price": "0", "priceCurrency": "KRW"}}])
    body = f"""{header("calculator")}
{crumb([("실수령액 계산기", None)])}
<h1>로또 당첨금 실수령액 계산기</h1>
<p class="sub">200만 원 이하 비과세 · 3억 원 이하 22% · 3억 원 초과분 33% 기준입니다.</p>

<div class="card">
  <label class="fl" for="amt">세전 당첨금 (원)</label>
  <input id="amt" type="number" inputmode="numeric" min="0" step="10000" placeholder="예: 1465062394">
  <div class="lnk" style="margin-top:10px">
    <a href="#c" data-amt="5000000">500만</a>
    <a href="#c" data-amt="50000000">5,000만</a>
    <a href="#c" data-amt="300000000">3억</a>
    <a href="#c" data-amt="1000000000">10억</a>
    <a href="#c" data-amt="3000000000">30억</a>
  </div>
  <div class="row"><button class="btn p" id="calcBtn" type="button">실수령액 계산</button></div>
  <div id="out" style="margin-top:14px"><p class="tip">당첨금을 입력하면 세금과 실수령액이 계산됩니다.</p></div>
  <p class="tip" id="eff"></p>
</div>

<div class="card">
  <h2>세금 계산 방식</h2>
  <table>
    <thead><tr><th>당첨금</th><th>세율</th><th>예시</th></tr></thead>
    <tbody>
      <tr><td>200만 원 이하</td><td>0%</td><td>5등 5,000원 → 5,000원</td></tr>
      <tr><td>200만 원 초과 ~ 3억 원</td><td>22%</td><td>1억 원 → 세금 2,200만 원, 실수령 7,800만 원</td></tr>
      <tr><td>3억 원 초과</td><td>3억까지 22% + 초과분 33%</td><td>10억 원 → 세금 2억 9,700만 원, 실수령 7억 300만 원</td></tr>
    </tbody>
  </table>
  <p class="tip">소득세 20%와 지방소득세 2%를 합친 22%, 3억 원 초과분은 소득세 30%와 지방소득세 3%를 합친 33%입니다.
  당첨금이 3억 원을 넘으면 전액에 33%가 붙는 것이 아니라, 3억 원까지는 22%, 넘는 부분만 33%가 적용됩니다.</p>
</div>

<div class="card">
  <h2>최근 회차 1등 실수령액 <small>1인당 · 세후</small></h2>
  <table class="num">
    <thead><tr><th>회차</th><th>세전 1등</th><th>당첨 인원</th><th>실수령액</th></tr></thead>
    <tbody>{table}</tbody>
  </table>
  <p class="tip">회차를 누르면 당첨번호와 등수별 당첨금을 볼 수 있습니다.</p>
</div>

<div class="row">
  <a class="btn g" href="{BASE}/round/{latest}/">{latest}회 당첨번호</a>
  <a class="btn g" href="{BASE}/round/">전체 회차</a>
  <a class="btn g" href="{BASE}/check/">내 번호 대조</a>
</div>
<p class="dis">※ 계산 결과는 참고용입니다. 실제 세금·지급액은 지급 기관(농협은행 등) 안내가 기준이며,
이 사이트의 모든 내용은 오락용입니다.</p>
<script>{TAX_JS}</script>
"""
    return head(title, desc, path, ld) + body + GUIDE_CALCULATOR + footer(latest)


# ---------------------------------------------------------------- QR 대조
CHECK_JS = r"""
(function(){
  var HIST=null, ROUND=null;
  var $=function(s){return document.querySelector(s)};
  var cardBlob=null;

  function fmt(n){return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g,',')+'원'}
  function taxOf(a){if(a<=2000000)return 0;if(a<=300000000)return Math.floor(a*0.22);
    return Math.floor(300000000*0.22+(a-300000000)*0.33)}
  function net(a){var t=taxOf(a);return a-t}

  function setStatus(msg,kind){
    var el=$('#status'); if(!el)return;
    el.textContent=msg;
    el.className='status'+(kind?(' '+kind):'');
  }

  /* ---- QR 값 파싱: v= 뒤 4자리 회차 + [문자][숫자12자리] × 게임 수 ---- */
  function parseQR(text){
    if(!text)return null;
    var t=String(text).trim();
    var m=t.match(/[?&]v=([0-9A-Za-z.]+)/);
    var v=m?m[1]:t;
    var head=v.match(/^(\d{4})([A-Za-z].*)$/);
    if(!head)return null;
    var round=parseInt(head[1],10), rest=head[2];
    var games=[],re=/([A-Za-z])(\d{12})/g,gm;
    while((gm=re.exec(rest))!==null){
      var d=gm[2],nums=[];
      for(var i=0;i<6;i++){
        var n=parseInt(d.substr(i*2,2),10);
        if(n>=1&&n<=45)nums.push(n);
      }
      if(nums.length===6&&new Set(nums).size===6)games.push(nums.sort(function(a,b){return a-b}));
    }
    if(!games.length)return null;
    return {round:round,games:games};
  }

  function parseManual(text){
    var out=[];
    String(text).split(/\n+/).forEach(function(line){
      var nums=(line.match(/\d{1,2}/g)||[]).map(Number).filter(function(n){return n>=1&&n<=45});
      if(nums.length>=6){
        var g=[]; var seen={};
        for(var i=0;i<nums.length&&g.length<6;i++){if(!seen[nums[i]]){seen[nums[i]]=1;g.push(nums[i])}}
        if(g.length===6)out.push(g.sort(function(a,b){return a-b}));
      }
    });
    return out;
  }

  function rowOf(r){
    if(!HIST)return null;
    for(var i=0;i<HIST.rounds.length;i++)if(HIST.rounds[i][0]===r)return HIST.rounds[i];
    return null;
  }

  function rankOf(game,row){
    var hit=game.filter(function(n){return row.slice(2,8).indexOf(n)>=0}).length;
    var bonus=game.indexOf(row[8])>=0;
    if(hit===6)return {rank:1,hit:hit,bonus:bonus};
    if(hit===5&&bonus)return {rank:2,hit:hit,bonus:bonus};
    if(hit===5)return {rank:3,hit:hit,bonus:bonus};
    if(hit===4)return {rank:4,hit:hit,bonus:bonus};
    if(hit===3)return {rank:5,hit:hit,bonus:bonus};
    return {rank:0,hit:hit,bonus:bonus};
  }

  function ballHtml(n,matched){
    var c=n<=10?'b1':n<=20?'b2':n<=30?'b3':n<=40?'b4':'b5';
    return '<span class="ball sm '+c+(matched?' hit':'')+'">'+n+'</span>';
  }

  function render(games,src){
    if(!HIST){setStatus('당첨 데이터를 불러오는 중입니다…','busy');return}
    var row=rowOf(ROUND);
    if(!row){setStatus(ROUND+'회 데이터가 없습니다. 회차를 확인해 주세요.','');return}
    var total=0,lines='';
    games.forEach(function(g,i){
      var r=rankOf(g,row);
      var prize=r.rank?row[8+r.rank]:0;
      total+=prize;
      lines+='<div class="gline"><div class="ghead"><span class="gno">'+String.fromCharCode(65+i)+'</span>'
        +'<span class="res '+(r.rank?'win':'lose')+'">'+(r.rank?(r.rank+'등'):'낙첨')+'</span>'
        +(r.rank?'<span class="pz">'+fmt(prize)+(r.rank===1?' · 세후 '+fmt(net(prize)):'')+'</span>':'')
        +'</div><div class="balls">'+g.map(function(n){return ballHtml(n,row.slice(2,8).indexOf(n)>=0||n===row[8])}).join('')+'</div>'
        +(r.bonus?'<p class="tip">보너스 번호 '+row[8]+' 포함</p>':'')
        +'</div>';
    });
    var head='<div class="sum"><b>'+ROUND+'회</b> '+row[1]+' 추첨 · '
      +row.slice(2,8).join(' ')+' <span class="plus">+</span> '+row[8]
      +'<br><span class="'+(total?'gr':'')+'">당첨금 합계 '+fmt(total)+'</span>'
      +' <span class="dark">('+(src==='QR'?'용지 QR':'입력한 번호')+' '+games.length+'게임)</span></div>';
    $('#out').innerHTML=head+lines;
    $('#cardBtn').disabled=false;
    setStatus('대조 완료 · '+games.length+'게임','done');
    window.__LAST={round:ROUND,games:games,total:total};
  }

  /* ---- 이미지/영상에서 QR 읽기 (jsQR 오프라인 디코더) ---- */
  function decodeImage(img){
    var max=1600,sc=Math.min(1,max/Math.max(img.width,img.height));
    var c=document.createElement('canvas');
    c.width=Math.max(1,Math.round(img.width*sc));
    c.height=Math.max(1,Math.round(img.height*sc));
    var g=c.getContext('2d');
    g.drawImage(img,0,0,c.width,c.height);
    var data=g.getImageData(0,0,c.width,c.height);
    if(typeof window.jsQR!=='function')return null;
    var res=window.jsQR(data.data,c.width,c.height,{inversionAttempts:'attemptBoth'});
    return res&&res.data?res.data:null;
  }

  function handleFile(file){
    if(!file)return;
    setStatus('사진에서 QR을 찾는 중…','busy');
    var url=URL.createObjectURL(file);
    var img=new Image();
    img.onload=function(){
      var text=decodeImage(img);
      URL.revokeObjectURL(url);
      if(!text){setStatus('사진에서 QR을 찾지 못했어요. QR이 크게 보이게 다시 찍어 주세요.','');return}
      applyQR(text,'QR');
    };
    img.onerror=function(){setStatus('사진을 읽을 수 없어요. 다른 사진으로 시도해 주세요.','')};
    img.src=url;
  }

  function applyQR(text,src){
    var p=parseQR(text);
    if(!p){
      setStatus('로또 용지 QR이 아니에요. 번호를 직접 입력해 주세요.','');
      $('#raw').value=text;
      return;
    }
    if(p.round&&p.round<=HIST.latest){ROUND=p.round;$('#roundInput').value=p.round}
    var games=p.games;
    $('#manual').value=games.map(function(g){return g.join(' ')}).join('\n');
    render(games,src);
  }

  var stream=null,scanning=false;
  function stopCam(){
    scanning=false;
    if(stream){stream.getTracks().forEach(function(t){t.stop()});stream=null}
    var v=$('#video'); if(v){v.srcObject=null;v.style.display='none'}
    $('#camBtn').textContent='카메라로 QR 찍기';
  }

  function scan(){
    if(scanning){stopCam();setStatus('카메라를 멈췄습니다.','');return}
    var v=$('#video');
    navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}}})
      .then(function(s){
        stream=s;scanning=true;v.srcObject=s;v.style.display='block';v.setAttribute('playsinline','');
        v.play();$('#camBtn').textContent='카메라 끄기';
        setStatus('QR을 화면 가운데에 맞춰 주세요…','busy');
        var detector=('BarcodeDetector' in window)?new window.BarcodeDetector({formats:['qr_code']}):null;
        var c=document.createElement('canvas'),g=c.getContext('2d');
        function tick(){
          if(!scanning)return;
          if(v.readyState===v.HAVE_ENOUGH_DATA){
            if(detector){
              detector.detect(v).then(function(codes){
                if(codes&&codes.length){stopCam();applyQR(codes[0].rawValue,'QR');return}
                requestAnimationFrame(tick);
              }).catch(function(){requestAnimationFrame(tick)});
              return;
            }
            c.width=v.videoWidth;c.height=v.videoHeight;
            g.drawImage(v,0,0,c.width,c.height);
            var d=g.getImageData(0,0,c.width,c.height);
            var res=(typeof window.jsQR==='function')?window.jsQR(d.data,c.width,c.height,{inversionAttempts:'dontInvert'}):null;
            if(res&&res.data){stopCam();applyQR(res.data,'QR');return}
          }
          requestAnimationFrame(tick);
        }
        tick();
      })
      .catch(function(){
        setStatus('카메라를 열 수 없어요. 사진으로 찍은 파일을 올려 주세요.','');
      });
  }

  /* ---- 결과 카드 (1080×1350 PNG) ---- */
  function ensureFont(){
    if(window.__fontReady)return Promise.resolve();
    if(!document.getElementById('pffont')){
      var l=document.createElement('link');
      l.id='pffont';l.rel='stylesheet';
      l.href='https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css';
      document.head.appendChild(l);
    }
    var f='900 40px "Pretendard Variable"';
    if(document.fonts&&document.fonts.load){
      return document.fonts.load(f,'가나다').then(function(){return document.fonts.ready})
        .then(function(){window.__fontReady=true}).catch(function(){window.__fontReady=true});
    }
    window.__fontReady=true;return Promise.resolve();
  }

  function roundRect(g,x,y,w,h,r){
    g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);
    g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath();
  }

  function drawCard(){
    var s=window.__LAST; if(!s)return null;
    var W=1080,H=1350;
    var c=document.createElement('canvas');c.width=W;c.height=H;
    var g=c.getContext('2d');
    var KR='"Pretendard Variable","Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR",sans-serif';
    var bg=g.createLinearGradient(0,0,0,H);
    bg.addColorStop(0,'#152340');bg.addColorStop(.45,'#0a1120');bg.addColorStop(1,'#05080f');
    g.fillStyle=bg;g.fillRect(0,0,W,H);
    g.fillStyle='#ffd76a';g.font='900 30px '+KR;
    g.fillText('로또 6/45 리얼 추첨기',60,110);
    g.fillStyle='#93a0bd';g.font='700 26px '+KR;
    g.fillText('용지 QR 당첨 대조 결과',60,158);
    g.fillStyle='#eaf0fb';g.font='900 68px '+KR;
    g.fillText(s.round+'회 대조 결과',60,258);
    var total=s.total;
    g.fillStyle=total>0?'#5be2a1':'#ff9b9b';g.font='900 52px '+KR;
    g.fillText('당첨금 합계 '+fmt(total),60,338);

    var y=400;
    s.games.slice(0,5).forEach(function(game,i){
      roundRect(g,50,y,W-100,150,26);
      g.fillStyle='rgba(255,255,255,.05)';g.fill();
      g.strokeStyle='rgba(255,255,255,.10)';g.lineWidth=2;g.stroke();
      g.fillStyle='#ffd76a';g.font='900 28px '+KR;
      g.fillText(String.fromCharCode(65+i),86,y+52);
      var row=rowOf(s.round);
      var r=rankOf(game,row);
      g.fillStyle=r.rank?'#5be2a1':'#8494b0';g.font='900 28px '+KR;
      g.textAlign='right';
      g.fillText(r.rank?(r.rank+'등'):'낙첨',W-90,y+52);
      g.textAlign='left';
      var bx=86;
      game.forEach(function(n){
        var isHit=row.slice(2,8).indexOf(n)>=0||n===row[8];
        g.beginPath();g.arc(bx+30,y+104,30,0,Math.PI*2);
        g.fillStyle=n<=10?'#f7c600':n<=20?'#45a8e2':n<=30?'#ef5a5a':n<=40?'#9aa3ad':'#8fbf3c';
        g.fill();
        if(isHit){g.strokeStyle='#ffffff';g.lineWidth=5;g.stroke()}
        g.fillStyle='#10141d';g.font='900 28px '+KR;g.textAlign='center';g.textBaseline='middle';
        g.fillText(String(n),bx+30,y+105);
        g.textAlign='left';g.textBaseline='alphabetic';
        bx+=72;
      });
      y+=170;
    });

    g.fillStyle='#8494b0';g.font='700 24px '+KR;
    g.fillText('동행복권 '+s.round+'회 당첨번호 기준 · 세전 금액',60,H-160);
    g.fillStyle='#5f6f8c';g.font='700 24px '+KR;
    g.fillText('sw391011-png.github.io/lotto',60,H-112);
    g.textAlign='right';
    g.fillText('오락용 · 실제 당첨 확인은 판매점에서',W-60,H-112);
    g.textAlign='left';
    return c;
  }

  function openCard(){
    ensureFont().then(function(){
      var c=drawCard();
      if(!c){setStatus('먼저 대조를 실행해 주세요.','');return}
      $('#cardPrev').src=c.toDataURL('image/png');
      cardBlob=null;
      if(c.toBlob)c.toBlob(function(b){cardBlob=b},'image/png');
      $('#cardModal').classList.add('on');
    });
  }

  function saveCard(){
    var img=$('#cardPrev');
    if(!img||!img.src)return;
    var a=document.createElement('a');
    a.href=img.src;a.download='lotto-check-'+ROUND+'회.png';
    document.body.appendChild(a);a.click();document.body.removeChild(a);
    setStatus('결과 카드를 PNG로 저장했어요.','done');
  }

  function shareCard(){
    if(!cardBlob){saveCard();return}
    try{
      var f=new File([cardBlob],'lotto-check-'+ROUND+'회.png',{type:'image/png'});
      if(navigator.canShare&&navigator.canShare({files:[f]})&&navigator.share){
        navigator.share({files:[f],title:'로또 '+ROUND+'회 대조 결과',text:'용지 QR 대조 결과예요'}).catch(function(){});
      }else{saveCard()}
    }catch(e){saveCard()}
  }

  fetch('../data/history.json').then(function(r){return r.json()}).then(function(h){
    HIST=h;
    var q=parseInt(new URLSearchParams(location.search).get('round')||'',10);
    ROUND=(q>=1&&q<=h.latest)?q:h.latest;
    $('#roundInput').value=ROUND;$('#roundInput').max=h.latest;
    setStatus('최신 '+h.latest+'회 기준 · QR을 찍거나 번호를 입력하세요.','');
  }).catch(function(){
    setStatus('당첨 데이터를 불러오지 못했습니다. 잠시 뒤 새로고침해 주세요.','');
  });

  $('#camBtn').addEventListener('click',scan);
  $('#fileInput').addEventListener('change',function(e){handleFile(e.target.files[0])});
  $('#fileBtn').addEventListener('click',function(){$('#fileInput').click()});
  $('#runBtn').addEventListener('click',function(){
    var g=parseManual($('#manual').value);
    if(!g.length){setStatus('번호 6개를 한 줄에 입력해 주세요. 예: 3 11 19 24 35 42','');return}
    render(g,'M');
  });
  $('#roundInput').addEventListener('change',function(){
    var v=parseInt(this.value,10);
    if(v>=1&&HIST&&v<=HIST.latest){ROUND=v}
    else if(HIST){this.value=ROUND}
  });
  $('#cardBtn').addEventListener('click',openCard);
  $('#cardClose').addEventListener('click',function(){$('#cardModal').classList.remove('on')});
  $('#cardSave').addEventListener('click',saveCard);
  $('#cardShare').addEventListener('click',shareCard);
  $('#cardModal').addEventListener('click',function(e){if(e.target===this)this.classList.remove('on')});

  var paste=$('#rawBtn');
  if(paste)paste.addEventListener('click',function(){
    var t=$('#raw').value.trim();
    if(!t){setStatus('QR 값을 붙여넣어 주세요.','');return}
    applyQR(t,'QR');
  });
})();
"""


def check_page(rounds, latest):
    title = "로또 용지 QR 당첨 확인 · 내 번호 대조기 (오프라인 동작)"
    desc = ("로또 용지의 QR 코드를 카메라로 찍거나 사진을 올리면 회차와 5게임 번호를 읽어 "
            f"동행복권 당첨번호와 바로 대조합니다. 1회~{latest}회 전체 데이터와 비교하고 등수·당첨금·1등 실수령액까지 보여 주며, "
            "사진은 서버로 전송되지 않습니다.")
    path = "/check/"
    ld = webpage_ld(title, desc, path, [
        breadcrumb_ld([("용지 QR 대조", "/check/")]),
        {"@type": "WebApplication", "name": "로또 용지 QR 당첨 확인기",
         "url": BASE + "/check/", "applicationCategory": "UtilityApplication",
         "operatingSystem": "Any", "inLanguage": "ko", "isAccessibleForFree": True,
         "offers": {"@type": "Offer", "price": "0", "priceCurrency": "KRW"}}])
    extra = """<script src="../js/jsQR.js" defer></script>
<style>
.status{font-size:12.5px;color:#93a0bd;margin:0 0 10px;font-weight:700}
.status.busy{color:#ffd76a}
.status.done{color:#5be2a1}
.video{width:100%;max-width:420px;border-radius:14px;background:#000;margin:8px 0;display:none}
.sum{background:rgba(0,0,0,.26);border:1px solid rgba(255,255,255,.07);
border-radius:13px;padding:12px;font-size:13px;line-height:1.8;margin:0 0 12px}
.sum .gr{color:#5be2a1;font-weight:900}
.gline{border:1px solid rgba(255,255,255,.08);border-radius:14px;padding:11px;
margin:0 0 9px;background:rgba(0,0,0,.18)}
.gline:last-child{margin-bottom:0}
.ghead{display:flex;align-items:center;gap:8px;margin:0 0 8px;flex-wrap:wrap}
.gno{width:22px;height:22px;border-radius:7px;display:grid;place-items:center;
font-size:12px;font-weight:900;background:rgba(255,215,106,.16);color:#ffd76a}
.res{font-size:12.5px;font-weight:900}
.res.win{color:#5be2a1}
.res.lose{color:#8494b0}
.pz{font-size:12px;color:#cfdaee;font-weight:800}
.ball.hit{box-shadow:0 0 0 3px #fff,0 0 12px rgba(255,255,255,.55)}
.modal{position:fixed;inset:0;background:rgba(2,5,11,.82);display:none;
align-items:center;justify-content:center;z-index:90;padding:16px}
.modal.on{display:flex}
.sheet{background:#0b1220;border:1px solid rgba(255,255,255,.1);border-radius:18px;
padding:14px;max-width:520px;width:100%;max-height:92vh;overflow:auto}
.sheethead{display:flex;align-items:center;justify-content:space-between;margin:0 0 10px}
.sheethead h2{font-size:15px;margin:0}
.x{background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);
color:#dfe7f7;width:32px;height:32px;border-radius:10px;font-size:15px;cursor:pointer}
.pngprev{width:100%;border-radius:12px;display:block;background:#000}
.pngbtns{display:flex;gap:8px;margin:10px 0 0;flex-wrap:wrap}
</style>"""
    body = f"""{header("check")}
{crumb([("용지 QR 대조", None)])}
<h1>로또 용지 QR로 당첨 확인</h1>
<p class="sub">용지 오른쪽 위 QR을 찍거나 사진을 올리면 회차·번호를 읽어 바로 대조합니다.
번호만 직접 입력해도 됩니다. <b>오락용</b> 대조기예요.</p>

<div class="card">
  <h2>1. QR·번호 읽기</h2>
  <p class="status" id="status">당첨 데이터를 불러오는 중…</p>
  <div class="row" style="margin-top:0">
    <button class="btn p" id="camBtn" type="button">카메라로 QR 찍기</button>
    <button class="btn g" id="fileBtn" type="button">사진에서 읽기</button>
  </div>
  <input id="fileInput" type="file" accept="image/*" style="display:none">
  <video class="video" id="video" playsinline muted></video>
  <details style="margin-top:12px">
    <summary style="cursor:pointer;font-size:12.5px;font-weight:800;color:#93a0bd">QR 값 직접 붙여넣기</summary>
    <p class="tip">용지 QR을 다른 앱으로 읽었다면 아래에 붙여넣어도 됩니다.</p>
    <input id="raw" type="text" placeholder="https://m.dhlottery.co.kr/qr.do?method=winQr&v=...">
    <div class="row"><button class="btn g sm" id="rawBtn" type="button">이 값으로 대조</button></div>
  </details>
  <p class="tip">카메라·사진은 기기 안에서만 처리되며 서버로 보내지 않습니다.
  데스크톱처럼 QR 인식을 못 하는 환경에서는 「사진에서 읽기」나 직접 입력을 써 주세요.</p>
</div>

<div class="card">
  <h2>2. 회차와 번호</h2>
  <label class="fl" for="roundInput">회차 (최신 {latest}회)</label>
  <input id="roundInput" type="number" min="1" max="{latest}" value="{latest}">
  <label class="fl" for="manual" style="margin-top:12px">번호 (한 줄에 한 게임, 6개)</label>
  <textarea id="manual" rows="5" placeholder="예)&#10;3 11 19 24 35 42&#10;7 12 22 29 33 40"></textarea>
  <div class="row">
    <button class="btn p" id="runBtn" type="button">대조하기</button>
    <button class="btn g" id="cardBtn" type="button" disabled>결과 카드 만들기</button>
  </div>
</div>

<div class="card">
  <h2>3. 대조 결과</h2>
  <div id="out"><p class="tip">아직 대조한 결과가 없습니다. QR을 찍거나 번호를 입력해 주세요.</p></div>
  <p class="tip">등수 기준: 6개 1등 · 5개+보너스 2등 · 5개 3등 · 4개 4등 · 3개 5등.
  당첨금은 해당 회차 공식 금액(1게임 세전)이며, 1등은 세후 실수령액도 함께 표시합니다.</p>
</div>

<div class="row">
  <a class="btn g" href="{BASE}/round/{latest}/">{latest}회 당첨번호</a>
  <a class="btn g" href="{BASE}/calculator/">실수령액 계산기</a>
  <a class="btn g" href="{BASE}/">번호 추첨기</a>
</div>
<p class="dis">※ 이 대조기는 참고용 오락 도구입니다. 실제 당첨 여부와 지급액은 복권 판매점·동행복권 공식 확인이 기준입니다.</p>

<div class="modal" id="cardModal" role="dialog" aria-modal="true" aria-label="결과 카드 미리보기">
  <div class="sheet">
    <div class="sheethead"><h2>결과 카드 (1080×1350)</h2>
      <button class="x" id="cardClose" aria-label="닫기">✕</button></div>
    <img class="pngprev" id="cardPrev" alt="로또 대조 결과 카드 미리보기">
    <div class="pngbtns">
      <button class="btn p sm" id="cardSave" type="button">PNG 저장</button>
      <button class="btn g sm" id="cardShare" type="button">공유</button>
    </div>
    <p class="tip">가상 대조 결과 카드입니다. 실제 당첨 증빙으로 쓸 수 없습니다.</p>
  </div>
</div>
<script>{CHECK_JS}</script>
"""
    return head(title, desc, path, ld, extra) + body + GUIDE_CHECK + footer(latest)


# ---------------------------------------------------------------- index 패치
UPDATE_SENTENCE = ("매주 토요일 추첨이 끝난 뒤 최신 회차가 반영됩니다(보통 토요일 밤). "
                   "지금은 1회부터 {latest}회({date} 추첨)까지 반영되어 있고, "
                   "새 회차가 반영되기 전에는 그 이전 회차까지로 통계가 계산됩니다.")


def patch_index(lotto_dir, hist):
    p = lotto_dir / "index.html"
    s = p.read_text(encoding="utf-8")
    latest, latest_date = hist["latest"], hist["latestDate"]

    # 1) 회차·날짜가 들어간 고정 문구를 최신 데이터로
    s = re.sub(r"1~\d+회", f"1~{latest}회", s)
    s = re.sub(r"1회부터 \d+회\(\d{4}-\d{2}-\d{2} 추첨\)",
               f"1회부터 {latest}회({latest_date} 추첨)", s)
    s = re.sub(r"최신 \d+회\(\d{4}-\d{2}-\d{2}\)",
               f"최신 {latest}회({latest_date})", s)
    s = re.sub(r'href="round/\d+/">\d+회 당첨번호',
               f'href="round/{latest}/">{latest}회 당첨번호', s)
    s = re.sub(r"이번 주 \d+회 추천번호", f"이번 주 {latest + 1}회 추천번호", s)
    s = re.sub(r'"dateModified":\s*"\d{4}-\d{2}-\d{2}"',
               f'"dateModified": "{latest_date}"', s)

    # 2) 자동 갱신 문구: 실제 운영 방식(토요일 추첨 후 반영)으로 정리
    sentence = UPDATE_SENTENCE.format(latest=latest, date=latest_date)
    old_patterns = [
        r"동행복권 공식 API에서 받은 당첨 데이터를 사이트에 내장해 제공하며, 매주[^\"<]*?통계가 계산됩니다\.",
    ]
    for pat in old_patterns:
        s = re.sub(pat,
                   "동행복권 공식 API에서 받은 당첨 데이터를 사이트에 내장해 제공하며, "
                   + sentence, s)

    # 3) 하단 푸터: 픽클 문구 대신 브랜드(허브) 표기
    s = s.replace("created by Pickle", f"© {HUB} · {BRAND}")
    s = re.sub(r"©\s*로또 번호 추첨기\s*·\s*45개 공\s*·\s*crypto\.getRandomValues 공정 추첨",
               f"© {HUB} · {BRAND} · 45개 공 · crypto.getRandomValues 공정 추첨", s)

    p.write_text(s, encoding="utf-8")


# ---------------------------------------------------------------- main
def main():
    root = Path(sys.argv[1]) if len(sys.argv) > 1 else Path.cwd()
    lotto = root / "lotto"
    hist = json.loads((lotto / "data/history.json").read_text(encoding="utf-8"))
    rounds, latest = hist["rounds"], hist["latest"]
    stats = build_stats(rounds)

    patch_index(lotto, hist)

    assets = lotto / "assets"
    assets.mkdir(parents=True, exist_ok=True)
    (assets / "site.css").write_text(CSS.strip() + "\n", encoding="utf-8")

    urls = [(f"{BASE}/", hist["latestDate"]), (f"{BASE}/recommend/", hist["latestDate"]),
            (f"{BASE}/calculator/", hist["latestDate"]), (f"{BASE}/check/", hist["latestDate"]),
            (f"{BASE}/round/", hist["latestDate"])]

    # 회차 페이지
    for i, row in enumerate(rounds):
        d = lotto / "round" / str(row[0])
        d.mkdir(parents=True, exist_ok=True)
        (d / "index.html").write_text(
            round_page(row, rounds, stats, latest, i), encoding="utf-8")
        # 회차별 페이지는 noindex 라 사이트맵에 넣지 않는다

    # 회차 목록
    (lotto / "round" / "index.html").write_text(
        round_index_page(rounds, latest), encoding="utf-8")

    # 번호 페이지
    for n in range(1, 46):
        d = lotto / "number" / str(n)
        d.mkdir(parents=True, exist_ok=True)
        (d / "index.html").write_text(
            number_page(n, rounds, stats, latest), encoding="utf-8")
        # 번호별 통계 페이지는 noindex 라 사이트맵에 넣지 않는다(2026-12-21).

    for name, html in [("recommend", recommend_page(rounds, stats, latest)),
                       ("calculator", calculator_page(rounds, latest)),
                       ("check", check_page(rounds, latest))]:
        d = lotto / name
        d.mkdir(parents=True, exist_ok=True)
        (d / "index.html").write_text(html, encoding="utf-8")

    # 사이트맵
    sm = ['<?xml version="1.0" encoding="UTF-8"?>',
          '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    seen = set()
    for u, lastmod in urls:
        if u in seen:
            continue
        seen.add(u)
        pri = "1.0" if u == f"{BASE}/" else ("0.8" if u in
              {f"{BASE}/recommend/", f"{BASE}/calculator/", f"{BASE}/check/",
               f"{BASE}/round/"} else "0.6")
        sm.append(f"<url><loc>{u}</loc><lastmod>{lastmod}</lastmod>"
                  f"<priority>{pri}</priority></url>")
    sm.append("</urlset>")
    (lotto / "sitemap.xml").write_text("\n".join(sm) + "\n", encoding="utf-8")

    # robots.txt 보장
    robots = root / "robots.txt"
    line = f"Sitemap: {BASE}/sitemap.xml"
    if robots.exists():
        txt = robots.read_text(encoding="utf-8")
        if line not in txt:
            robots.write_text(txt.rstrip() + "\n" + line + "\n", encoding="utf-8")

    print(json.dumps({"latest": latest, "round_pages": len(rounds),
                      "number_pages": 45, "sitemap_urls": len(seen)}, ensure_ascii=False))


if __name__ == "__main__":
    main()
