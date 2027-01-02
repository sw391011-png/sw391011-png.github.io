#!/usr/bin/env python3
"""Regenerate Lotto pages after updating lotto/data/history.json (Python 3.10+)."""
import argparse
from collections import defaultdict
from datetime import date
from html import escape
import json
from pathlib import Path
import re

BASE = 'https://sw391011-png.github.io/lotto/'
FIELDS = ('round', 'date', 'n1', 'n2', 'n3', 'n4', 'n5', 'n6', 'bonus')


def load_history(path):
    h = json.loads(path.read_text(encoding='utf-8'))
    columns = h['format']
    if len(columns) != len(set(columns)) or not set(FIELDS) <= set(columns):
        raise ValueError('Invalid history field definitions')
    rows = []
    for source in h['rounds']:
        if len(source) != len(columns):
            raise ValueError('Invalid history row length')
        record = dict(zip(columns, source))
        n = record['round']
        ball = [record[k] for k in FIELDS[2:]]
        if (type(n) is not int or n < 1 or len(set(ball)) != 7
                or any(type(x) is not int or not 1 <= x <= 45 for x in ball)):
            raise ValueError(f'Invalid result for round {n}')
        if date.fromisoformat(record['date']).isoformat() != record['date']:
            raise ValueError(f'Invalid date for round {n}')
        for key in (f'{prefix}{i}' for prefix in ('count', 'prize') for i in range(1, 6)):
            if key in record and (type(record[key]) is not int or record[key] < 0):
                raise ValueError(f'Invalid {key} for round {n}')
        rows.append(record)
    rows.sort(key=lambda r: r['round'])
    if (not rows or [r['round'] for r in rows] != list(range(1, len(rows) + 1))
            or any(a['date'] >= b['date'] for a, b in zip(rows, rows[1:]))
            or (h['first'], h['latest'], h['latestDate']) != (1, len(rows), rows[-1]['date'])):
        raise ValueError('History metadata or round ordering does not match the draw records')
    return rows


def replace(text, pattern, value, expected):
    result, count = re.subn(pattern, lambda m: value(m) if callable(value) else value, text)
    if count != expected:
        raise ValueError(f'Expected {expected}, got {count} matches for {pattern}')
    return result


def home(text, n, day):
    for pattern, value, count in (
        (r'1~\d+회', f'1~{n}회', 6),
        (r'1회부터 \d+회\(\d{4}-\d{2}-\d{2} 추첨\)', f'1회부터 {n}회({day} 추첨)', 2),
        (r'최신 \d+회\(\d{4}-\d{2}-\d{2}\)', f'최신 {n}회({day})', 1),
        (r'("dateModified"\s*:\s*")\d{4}-\d{2}-\d{2}(")', lambda m: f'{m[1]}{day}{m[2]}', 1),
        (r'(<a href="round/)\d+/">\d+회 당첨번호</a>', lambda m: f'{m[1]}{n}/">{n}회 당첨번호</a>', 1),
    ):
        text = replace(text, pattern, value, count)
    return text


def numbers(row):
    return ' '.join(str(row[f'n{i}']) for i in range(1, 7))


def archive(text, rows):
    last = rows[-1]
    n, day = last['round'], last['date']
    text = replace(text, r'1회~\d+회', f'1회~{n}회', 5)
    text = replace(text, r'1회부터 \d+회까지', f'1회부터 {n}회까지', 4)
    text = replace(text, r'(1회\(\d{4}-\d{2}-\d{2}\)부터 )\d+회\(\d{4}-\d{2}-\d{2}\)까지 [\d,]+회',
                   lambda m: f'{m[1]}{n}회({day})까지 {n:,}회', 1)
    by_year = defaultdict(list)
    for row in reversed(rows):
        by_year[row['date'][:4]].append(row)
    blocks = []
    for i, (year, items) in enumerate(by_year.items()):
        links = ''.join(f'<a href="{BASE}round/{r["round"]}/"><b>{r["round"]}회</b>'
                        f'<span>{r["date"]} · {numbers(r)}</span></a>' for r in items)
        opened = ' open' if i == 0 else ''
        blocks.append(f'<details class="year"{opened}><summary>{year}년 ({len(items)}회)</summary>'
                      f'<div class="ylist">{links}</div></details>')
    return replace(text, r'<details class="year"(?: open)?>.*?</details>(?:\s*<details class="year"(?: open)?>.*?</details>)*',
                   ''.join(blocks), 1)


def round_page(row, latest):
    n, day = row['round'], row['date']
    balls = numbers(row)
    bonus = row['bonus']
    title = f'{n}회 로또 당첨번호 ({day})'
    desc = f'동행복권 로또 6/45 {n}회 당첨번호는 {balls}, 보너스는 {bonus}입니다.'
    tiers = ''.join(f'<tr><th scope="row">{i}등</th><td>{row[f"count{i}"]:,}명</td>'
                    f'<td>{row[f"prize{i}"]:,}원</td></tr>' for i in range(1, 6)
                    if f'count{i}' in row and f'prize{i}' in row)
    prizes = ('<table><caption>등수별 당첨 인원과 1게임당 당첨금</caption><thead>'
              '<tr><th>등수</th><th>당첨 인원</th><th>1게임당 당첨금</th></tr></thead>'
              f'<tbody>{tiers}</tbody></table>') if tiers else ''
    neighbors = ' '.join(f'<a href="../{i}/">{i}회</a>' for i in (n - 1, n + 1) if 1 <= i <= latest)
    return f'''<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title}</title>
<meta name="description" content="{escape(desc, quote=True)}">
<link rel="canonical" href="{BASE}round/{n}/">
<style>body{{font:1rem/1.65 system-ui,sans-serif;max-width:42rem;margin:2rem auto;padding:0 1rem;color:#192233}}h1{{line-height:1.25}}.balls{{display:flex;gap:.45rem;flex-wrap:wrap;list-style:none;padding:0}}.balls li{{border-radius:50%;background:#fff2a8;min-width:2.3rem;text-align:center;padding:.35rem}}table{{border-collapse:collapse;width:100%}}td,th{{padding:.45rem;border-bottom:1px solid #ddd;text-align:left}}</style>
</head>
<body><main>
<p><a href="../../">로또 번호 추첨기</a> · <a href="../">회차별 당첨번호</a></p>
<h1>{title}</h1>
<ul class="balls" aria-label="당첨번호">{''.join(f'<li>{x}</li>' for x in balls.split())}</ul>
<p>보너스 번호: <strong>{bonus}</strong></p>
{prizes}
<p>출처: <a href="https://www.dhlottery.co.kr/">동행복권</a>. 과거 추첨 결과는 다음 회차를 예측하지 못합니다.</p>
<nav aria-label="인접 회차">{neighbors}</nav>
</main></body>
</html>
'''


def sitemap(rows):
    day = rows[-1]['date']
    pages = [(slug, day, '1.0' if not slug else '0.8')
             for slug in ('', 'recommend/', 'calculator/', 'check/', 'round/')]
    pages += [(f'round/{r["round"]}/', r['date'], '0.6') for r in rows]
    return ('<?xml version="1.0" encoding="UTF-8"?>\n'
            '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
            + ''.join(f'<url><loc>{BASE}{slug}</loc><lastmod>{modified}</lastmod>'
                      f'<priority>{priority}</priority></url>\n' for slug, modified, priority in pages)
            + ''.join(f'<url><loc>{BASE}number/{num}/</loc><priority>0.6</priority></url>\n'
                      for num in range(1, 46))
            + '</urlset>\n')


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--root', type=Path, default=Path(__file__).resolve().parent)
    p.add_argument('--check', action='store_true', help='Report stale outputs without writing')
    a = p.parse_args()
    root = a.root
    rows = load_history(root / 'data/history.json')
    n, day = rows[-1]['round'], rows[-1]['date']
    updates = {
        root / 'index.html': home((root / 'index.html').read_text(encoding='utf-8'), n, day),
        root / 'round/index.html': archive((root / 'round/index.html').read_text(encoding='utf-8'), rows),
        root / 'sitemap.xml': sitemap(rows),
    }
    for r in rows:
        path = root / 'round' / str(r['round']) / 'index.html'
        # Existing hand-authored/legacy round pages are not replaced.
        if not path.exists():
            updates[path] = round_page(r, n)
    dirty = [path for path, body in updates.items()
             if not path.exists() or path.read_text(encoding='utf-8') != body]
    if not a.check:
        for path in dirty:
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(updates[path], encoding='utf-8')
    print(f'{n}회 · {day} · {len(dirty)} changed file(s)')
    return int(a.check and bool(dirty))


if __name__ == '__main__':
    raise SystemExit(main())
