"""Build a stable, shareable daily World Cup from the existing mall snapshots."""
from datetime import datetime
from pathlib import Path
import json
import random
import re
from urllib.parse import parse_qsl, quote, urlencode, urlsplit, urlunsplit

OFFICIAL = {
    'daiso': ('daisomall.co.kr',), 'naver': ('naver.com',), 'kakao': ('kakao.com',),
    'aliexpress': ('aliexpress.com',), 'oliveyoung': ('oliveyoung.co.kr',), 'hwahae': ('hwahae.co.kr',),
    'costco': ('costco.co.kr',), 'emart': ('ssg.com',), 'nobrand': ('ssg.com',),
    'kurly': ('kurly.com',), 'uniqlo': ('uniqlo.com',), 'musinsa': ('musinsa.com',),
    'nike': ('nike.com',), 'samsung': ('samsung.com',), 'hanssem': ('hanssem.com',),
    'yes24': ('yes24.com',), 'aladin': ('aladin.co.kr',),
}
QUERY_KEYS = {'pdno', 'goodsno', 'itemid'}
SKIP = {'hyundai', 'kia', 'ott'}

def value(root, name):
    try:
        return json.loads((root / 'data' / (name + '.json')).read_text(encoding='utf-8'))
    except (OSError, ValueError):
        return {}

def safe_link(root, key, product_id, raw, outputs):
    rel = f'item/{key}-{product_id}.html'
    if rel in outputs or (root / rel).is_file():
        return '../' + rel
    url = urlsplit(raw or '')
    host = url.hostname or ''
    if (url.scheme == 'https' and not url.username and not url.password and not url.port
            and any(host == good or host.endswith('.' + good) for good in OFFICIAL.get(key, ()))):
        query = urlencode([(k, v) for k, v in parse_qsl(url.query) if k.lower() in QUERY_KEYS])
        return urlunsplit(('https', host, quote(url.path, safe="/%:._~-"), query, ''))
    return '../malls/' + key + '.html'

def build(root, outputs=()):
    index = value(root, 'index')
    updated = index.get('updatedAt', '')
    try:
        day = datetime.fromisoformat(updated).date().isoformat()
    except (ValueError, TypeError):
        return {}
    # Keep an already-published draw intact even if the same day's data is collected again.
    archive_name = f'data/worldcup/{day}.json'
    archive = root / archive_name
    if archive.is_file():
        saved = archive.read_text(encoding='utf-8')
        return {'data/worldcup/latest.json': saved, archive_name: saved}
    winners, seconds = [], []
    for mall in index.get('malls', []):
        key = mall.get('key', '')
        if key in SKIP or not re.fullmatch(r'[a-z0-9-]{1,30}', key):
            continue
        doc = value(root, key)
        tabs = doc.get('tabs') or {}
        tab = next(iter(tabs.values()), {})
        for rank, destination in ((1, winners), (2, seconds)):
            for row in tab.get('items') or []:
                if row.get('rank') != rank:
                    continue
                pid = str(row.get('id', ''))
                p = (doc.get('products') or {}).get(pid) or {}
                if not re.fullmatch(r'[a-zA-Z0-9._-]{1,96}', pid) or not p.get('name'):
                    continue
                price, image = p.get('price'), p.get('image')
                if type(price) is not int or price <= 0 or not isinstance(image, str) or not image.startswith('https://'):
                    continue
                destination.append({'id': f'{key}:{pid}', 'name': p['name'], 'mall': mall.get('label') or key,
                                    'basis': tab.get('label') or '', 'rank': rank, 'price': price,
                                    'image': image, 'url': safe_link(root, key, pid, p.get('productUrl'), outputs)})
                break
    def shuffled(cards, scope):
        pool = sorted(cards, key=lambda c: c['id'])
        random.Random(day + scope).shuffle(pool)
        return pool
    chosen, seen = [], set()
    for card in shuffled(winners, ':first') + shuffled(seconds, ':second'):
        if card['id'] not in seen:
            seen.add(card['id'])
            chosen.append(card)
        if len(chosen) == 16:
            break
    if len(chosen) != 16:
        return {}
    snapshot = json.dumps({'date': day, 'updatedAt': updated, 'items': shuffled(chosen, ':bracket')},
                          ensure_ascii=False, separators=(',', ':')) + '\n'
    return {'data/worldcup/latest.json': snapshot, archive_name: snapshot}
