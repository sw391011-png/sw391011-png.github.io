#!/usr/bin/env python3
"""로또 정적 페이지 생성기.

history.json을 읽어 다음을 만든다/고친다.
- lotto/index.html 고정 문구(회차·날짜·자동 갱신·하단 이름)를 최신 데이터에 맞춤
- lotto/round/<n>/index.html  전 회차
- lotto/number/<n>/index.html 1~45
- lotto/recommend/index.html  다음 회차 추천번호(오락용)
- lotto/calculator/index.html 실수령액 계산기
- lotto/check/index.html      용지 QR/수동 대조 + 공유 카드
- lotto/sitemap.xml, 루트 robots.txt에 사이트맵 줄 추가

사용: python3 lotto/tools/build_static.py [repo_root]
"""
import json
import random
import re
import sys
from collections import Counter
from pathlib import Path

BASE = "https://sw391011-png.github.io/lotto"
HUB_NAME = "로또 번호 추첨기"  # 허브 이름 확정 시 이 한 줄만 바꾸면 됨


def won(n):
    return f"{n:,}원"


def net_amount(amount):
    """실수령액: 200만원 이하 비과세, 3억까지 22%, 초과분 33%."""
    if amount <= 2_000_000:
        tax = 0
    elif amount <= 300_000_000:
        tax = int(amount * 0.22)
    else:
        tax = int(300_000_000 * 0.22 + (amount - 300_000_000) * 0.33)
    return amount - tax, tax


def ball(n):
    color = ("#fbc400" if n <= 10 else "#69c8f2" if n <= 20 else
             "#ff7272" if n <= 30 else "#aaa" if n <= 40 else "#b0d840")
    return (f'<span class="ball" style="background:{color}">{n}</span>')


CSS = ("body{font-family:system-ui,sans-serif;max-width:720px;margin:0 auto;"
       "padding:20px;line-height:1.6;color:#222} .ball{display:inline-flex;"
       "width:42px;height:42px;border-radius:50%;align-items:center;"
       "justify-content:center;font-weight:700;color:#fff;margin:2px;"
       "text-shadow:0 1px 2px rgba(0,0,0,.4)} table{border-collapse:collapse;"
       "width:100%} td,th{border:1px solid #ddd;padding:6px 10px;text-align:right}"
       " th{text-align:left;background:#f7f7f7} a{color:#2563eb}"
       " .note{color:#666;font-size:.9em} input{font-size:1.1em;padding:8px}"
       " button{font-size:1em;padding:8px 14px;cursor:pointer}")


def page(title, desc, canonical, body):
    return f"""<!DOCTYPE html>
<html lang="ko"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{title}</title><meta name="description" content="{desc}">
<link rel="canonical" href="{canonical}">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{desc}">
<meta property="og:url" content="{canonical}">
<style>{CSS}</style></head><body>
{body}
<footer><hr><p class="note">© {HUB_NAME} · 데이터: 동행복권 공식 API ·
과거 기록은 미래를 보장하지 않습니다. 오락용입니다.</p>
<p><a href="{BASE}/">로또 번호 추첨기</a> ·
<a href="{BASE}/recommend/">이번 주 추천번호</a> ·
<a href="{BASE}/calculator/">실수령액 계산기</a> ·
<a href="{BASE}/check/">내 번호 대조하기</a></p></footer>
</body></html>
"""


def patch_index(lotto_dir, hist):
    p = lotto_dir / "index.html"
    s = p.read_text(encoding="utf-8")
    latest, latest_date = hist["latest"], hist["latestDate"]
    # 고정 회차/날짜 문구를 최신 데이터로 (다음 갱신 때도 이 스크립트가 맞춤)
    s = re.sub(r"1~\d+회", f"1~{latest}회", s)
    s = re.sub(r"1회부터 \d+회\(\d{4}-\d{2}-\d{2} 추첨\)",
               f"1회부터 {latest}회({latest_date} 추첨)", s)
    s = re.sub(r"최신 \d+회\(\d{4}-\d{2}-\d{2}\)",
               f"최신 {latest}회({latest_date})", s)
    s = s.replace("매주 일요일 새벽에 직전 회차가 자동으로 추가됩니다",
                  "매주 토요일 추첨 후 자동화(GitHub Actions)가 새 회차를 추가합니다")
    s = s.replace("created by Pickle", f"© {HUB_NAME}")
    # 새 페이지로 가는 링크 한 줄 (중복 방지)
    if 'href="round/' not in s:
        links = (f'<p><a href="round/{latest}/">{latest}회 당첨번호</a> · '
                 f'<a href="recommend/">이번 주 추천번호</a> · '
                 f'<a href="calculator/">실수령액 계산기</a> · '
                 f'<a href="check/">용지 QR 대조</a></p>')
        s = s.replace('<section class="seo"', links + '\n<section class="seo"', 1)
    else:
        s = re.sub(r'href="round/\d+/">\d+회 당첨번호',
                   f'href="round/{latest}/">{latest}회 당첨번호', s)
    p.write_text(s, encoding="utf-8")


def round_page(row, prev_r, next_r):
    n, date, nums, bonus = row[0], row[1], row[2:8], row[8]
    prizes, counts = row[9:14], (row[14:19] + [0] * 5)[:5]
    net, tax = net_amount(prizes[0])
    odd = sum(x % 2 for x in nums)
    rows = "".join(
        f"<tr><th>{i+1}등</th><td>{won(prizes[i])}</td>"
        f"<td>{counts[i]:,}명</td></tr>" for i in range(5))
    nav = ""
    if prev_r:
        nav += f'<a href="../{prev_r}/">← {prev_r}회</a> '
    if next_r:
        nav += f'<a href="../{next_r}/">{next_r}회 →</a>'
    body = f"""<h1>로또 {n}회 당첨번호 ({date})</h1>
<p>{''.join(ball(x) for x in nums)} + {ball(bonus)} <span class="note">보너스</span></p>
<p>홀짝 {odd}:{6-odd} · 번호 합계 {sum(nums)}</p>
<table><tr><th>등수</th><th>1인당 당첨금</th><th>당첨 인원</th></tr>{rows}</table>
<p>1등 실수령액: <strong>{won(net)}</strong> (세금 {won(tax)} 공제 기준,
<a href="{BASE}/calculator/">계산기에서 확인</a>)</p>
<p><a href="{BASE}/check/?round={n}">내 번호 대조하기</a></p>
<p>{nav}</p>"""
    return page(f"로또 {n}회 당첨번호 ({date})",
                f"로또 {n}회({date}) 당첨번호 {' '.join(map(str, nums))} + 보너스 {bonus}, "
                f"1등 {won(prizes[0])} {counts[0]}명, 실수령액 {won(net)}.",
                f"{BASE}/round/{n}/", body)


def number_page(num, rounds, latest):
    hits = [r for r in rounds if num in r[2:8]]
    bonus_hits = [r for r in rounds if r[8] == num]
    last = hits[-1][0] if hits else None
    recent = ", ".join(f'<a href="{BASE}/round/{r[0]}/">{r[0]}회</a>'
                       for r in hits[-10:][::-1])
    body = f"""<h1>로또 {num}번 출현 횟수와 마지막 출현 회차</h1>
<p>{ball(num)}</p>
<ul><li>당첨번호 출현: <strong>{len(hits)}회</strong> (1~{latest}회 기준)</li>
<li>보너스번호 출현: {len(bonus_hits)}회</li>
<li>마지막 출현: {f'<a href="{BASE}/round/{last}/">{last}회</a>' if last else '없음'}
 ({latest - last}회 전)</li></ul>
<p>최근 출현 회차: {recent}</p>
<p class="note">과거 출현 기록일 뿐 다음 회차 확률을 바꾸지 않습니다.</p>"""
    return page(f"로또 {num}번 출현 횟수·마지막 출현 회차",
                f"로또 {num}번은 1~{latest}회에서 {len(hits)}회 출현했고 "
                f"마지막 출현은 {last}회입니다.",
                f"{BASE}/number/{num}/", body)


def recommend_page(rounds, latest):
    nxt = latest + 1
    rng = random.Random(nxt)  # 회차 고정 시드: 같은 주에는 같은 번호
    recent = Counter(x for r in rounds[-50:] for x in r[2:8])
    last_seen = {n: max([r[0] for r in rounds if n in r[2:8]] or [0])
                 for n in range(1, 46)}

    def pick(weights):
        pool = list(range(1, 46)); chosen = []
        for _ in range(6):
            w = [weights[n] for n in pool]
            c = rng.choices(pool, weights=w)[0]
            chosen.append(c); pool.remove(c)
        return sorted(chosen)

    hot = {n: recent.get(n, 0) + 1 for n in range(1, 46)}
    cold = {n: (latest - last_seen[n]) + 1 for n in range(1, 46)}
    games = [("핫", pick(hot)), ("핫", pick(hot)),
             ("콜드", pick(cold)), ("콜드", pick(cold))]
    while True:  # 균형: 홀짝 3:3, 합 100~175
        g = sorted(rng.sample(range(1, 46), 6))
        if sum(x % 2 for x in g) == 3 and 100 <= sum(g) <= 175:
            games.append(("균형", g)); break
    rows = "".join(f"<p>{label} {''.join(ball(x) for x in g)}</p>"
                   for label, g in games)
    body = f"""<h1>이번 주 {nxt}회 추천번호</h1>
<p>최근 50회 핫·콜드 통계와 홀짝·합 균형으로 뽑은 5게임입니다.</p>
{rows}
<p class="note">오락용입니다. 어떤 번호 조합도 당첨 확률이 같으며,
과거 통계가 다음 회차 확률을 바꾸지 않습니다.</p>"""
    return page(f"이번 주 로또 {nxt}회 추천번호 5게임",
                f"로또 {nxt}회 핫·콜드·균형 모드 추천번호 5게임 (오락용).",
                f"{BASE}/recommend/", body)


def calculator_page():
    body = """<h1>로또 당첨금 실수령액 계산기</h1>
<p>200만 원 이하 비과세, 3억 원까지 22%, 3억 원 초과분 33% 기준입니다.</p>
<p><input id="amt" type="number" placeholder="당첨금(원)" min="0">
<button onclick="calc()">계산</button></p>
<p id="out"></p>
<script>
function calc(){var a=+document.getElementById('amt').value||0,t=0;
if(a>300000000)t=300000000*0.22+(a-300000000)*0.33;
else if(a>2000000)t=a*0.22;
t=Math.floor(t);
document.getElementById('out').innerHTML=
'세금 '+t.toLocaleString()+'원 · 실수령액 <strong>'+
(a-t).toLocaleString()+'원</strong>';}
</script>"""
    return page("로또 1등 실수령액 계산기",
                "로또 당첨금 세금(200만원 이하 비과세, 3억까지 22%, 초과분 33%)과 실수령액을 계산합니다.",
                f"{BASE}/calculator/", body)


def check_page(latest):
    body = f"""<h1>내 번호 대조하기 · 용지 QR 확인</h1>
<p>최신 {latest}회 기준입니다. 용지 QR을 카메라로 찍거나 번호 6개를 입력하세요.</p>
<p><button onclick="scan()">카메라로 QR 찍기</button></p>
<video id="v" playsinline style="max-width:100%"></video>
<p><input id="nums" placeholder="예: 3 11 19 24 35 42" size="28">
<button onclick="check()">대조하기</button>
<button onclick="shareCard()">결과 공유 카드 저장</button></p>
<p id="out"></p><canvas id="card" width="800" height="500" hidden></canvas>
<script>
var HIST=null;
fetch('../data/history.json').then(r=>r.json()).then(h=>HIST=h);
function parseNums(t){{var m=(t.match(/\\d{{1,2}}/g)||[]).map(Number)
.filter(n=>n>=1&&n<=45);var out=[];for(var i=0;i+5<m.length;i++){{
var g=m.slice(i,i+6);if(new Set(g).size===6)out.push(g);}}return out;}}
function rank(g,row){{var hit=g.filter(n=>row.slice(2,8).includes(n)).length;
if(hit===6)return 1;if(hit===5&&g.includes(row[8]))return 2;
if(hit===5)return 3;if(hit===4)return 4;if(hit===3)return 5;return 0;}}
function check(){{if(!HIST)return;var row=HIST.rounds[HIST.rounds.length-1];
var gs=parseNums(document.getElementById('nums').value);
document.getElementById('out').innerHTML=gs.map(g=>{{
var r=rank(g,row);return g.join(' ')+' → '+(r?r+'등':'낙첨');}}).join('<br>')
||'번호 6개를 입력하세요.';}}
async function scan(){{if(!('BarcodeDetector' in window)){{
alert('이 브라우저는 QR 인식을 지원하지 않아요. 번호를 직접 입력하세요.');return;}}
var stream=await navigator.mediaDevices.getUserMedia({{video:{{facingMode:'environment'}}}});
var v=document.getElementById('v');v.srcObject=stream;await v.play();
var det=new BarcodeDetector({{formats:['qr_code']}});
var tick=async()=>{{var codes=await det.detect(v).catch(()=>[]);
if(codes.length){{stream.getTracks().forEach(t=>t.stop());
var gs=parseNums(codes[0].rawValue);
if(gs.length){{document.getElementById('nums').value=gs[0].join(' ');check();}}
else alert('QR에서 번호를 찾지 못했어요.');return;}}
requestAnimationFrame(tick);}};tick();}}
function shareCard(){{var c=document.getElementById('card'),g=c.getContext('2d');
g.fillStyle='#1f2937';g.fillRect(0,0,800,500);g.fillStyle='#fff';
g.font='bold 36px sans-serif';g.fillText('로또 대조 결과',40,70);
g.font='28px sans-serif';
document.getElementById('out').innerText.split('\\n').slice(0,8)
.forEach((l,i)=>g.fillText(l,40,140+i*42));
g.font='22px sans-serif';g.fillText('sw391011-png.github.io/lotto',40,460);
var a=document.createElement('a');a.download='lotto-result.png';
a.href=c.toDataURL('image/png');a.click();}}
</script>"""
    return page("로또 용지 QR 당첨 확인 · 내 번호 대조",
                "로또 용지 QR을 찍거나 번호를 입력해 최신 회차와 바로 대조합니다.",
                f"{BASE}/check/", body)


def main():
    root = Path(sys.argv[1]) if len(sys.argv) > 1 else Path.cwd()
    lotto = root / "lotto"
    hist = json.loads((lotto / "data/history.json").read_text(encoding="utf-8"))
    rounds, latest = hist["rounds"], hist["latest"]
    patch_index(lotto, hist)
    urls = [f"{BASE}/", f"{BASE}/recommend/", f"{BASE}/calculator/",
            f"{BASE}/check/"]
    for i, row in enumerate(rounds):
        d = lotto / "round" / str(row[0]); d.mkdir(parents=True, exist_ok=True)
        prev_r = rounds[i - 1][0] if i else None
        next_r = rounds[i + 1][0] if i + 1 < len(rounds) else None
        (d / "index.html").write_text(round_page(row, prev_r, next_r),
                                      encoding="utf-8")
        urls.append(f"{BASE}/round/{row[0]}/")
    for n in range(1, 46):
        d = lotto / "number" / str(n); d.mkdir(parents=True, exist_ok=True)
        (d / "index.html").write_text(number_page(n, rounds, latest),
                                      encoding="utf-8")
        urls.append(f"{BASE}/number/{n}/")
    for name, html in [("recommend", recommend_page(rounds, latest)),
                       ("calculator", calculator_page()),
                       ("check", check_page(latest))]:
        d = lotto / name; d.mkdir(parents=True, exist_ok=True)
        (d / "index.html").write_text(html, encoding="utf-8")
    lastmod = hist["latestDate"]
    sm = ['<?xml version="1.0" encoding="UTF-8"?>',
          '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    sm += [f"<url><loc>{u}</loc><lastmod>{lastmod}</lastmod></url>"
           for u in urls]
    sm.append("</urlset>")
    (lotto / "sitemap.xml").write_text("\n".join(sm) + "\n", encoding="utf-8")
    robots = root / "robots.txt"
    if robots.exists():
        txt = robots.read_text(encoding="utf-8")
        line = f"Sitemap: {BASE}/sitemap.xml"
        if line not in txt:
            robots.write_text(txt.rstrip() + "\n" + line + "\n",
                              encoding="utf-8")
    print(json.dumps({"latest": latest, "round_pages": len(rounds),
                      "number_pages": 45, "sitemap_urls": len(urls)}))


if __name__ == "__main__":
    main()
