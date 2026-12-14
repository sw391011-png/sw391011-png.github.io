#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""메뉴별 통일 스타일 SVG 일러스트 생성 → illus/{slug}.svg, illus/cat-{type}.svg
   같은 120x120 좌표계·같은 선 굵기·같은 팔레트를 써서 카테고리마다 장면만 다릅니다.
"""
import os, json, hashlib

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)

INK = '#3A2412'
TINT = {
    '한식': '#FFF1E2',
    '중식': '#FFF3E3',
    '일식': '#EDF3F8',
    '양식': '#FFF6E9',
    '분식·패스트': '#FFF0EC',
    '아시안': '#EFF7EC',
    '카페·간식': '#FAF0E7',
}
CAT_KEY = {
    '한식': 'hansik',
    '중식': 'jungsik',
    '일식': 'ilsik',
    '양식': 'yangsik',
    '분식·패스트': 'bunsik',
    '아시안': 'asian',
    '카페·간식': 'cafe',
}
CREAM = '#FFFDF8'
STROKE = 2.8


def shadow():
    return '<ellipse cx="60" cy="101" rx="31" ry="4.6" fill="#D9C3AC" opacity=".5"/>'


def steam(x, y, h=16, op=.8):
    return (f'<path d="M{x} {y} c -4 -5 4 -9 0 -{h}" stroke="#C9A98C" stroke-width="3" '
            f'stroke-linecap="round" fill="none" opacity="{op}"/>')


def sparkle(x, y, r=2.2, c='#FFFFFF'):
    return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{c}" opacity=".9"/>'


def bowl(rim_fill=CREAM, body_fill=CREAM, contents='soup'):
    s = []
    s.append(f'<ellipse cx="60" cy="70" rx="31" ry="9.5" fill="{rim_fill}" stroke="{INK}" stroke-width="{STROKE}"/>')
    s.append(f'<path d="M29 70 C29 88.5 43.5 99.5 60 99.5 C76.5 99.5 91 88.5 91 70 Z" fill="{body_fill}" stroke="{INK}" stroke-width="{STROKE}" stroke-linejoin="round"/>')
    s.append(f'<path d="M38 88 C44 94 52 97 60 97" stroke="#EADFD1" stroke-width="2.4" fill="none" stroke-linecap="round"/>')
    return '\n'.join(s)


def hansik(seed):
    s = [shadow()]
    s.append(steam(47, 48, 16) + steam(64, 46, 19) + steam(79, 50, 13, .6))
    s.append(bowl())
    s.append('<ellipse cx="60" cy="70" rx="25" ry="7" fill="#E2542C"/>')
    s.append('<ellipse cx="60" cy="69" rx="21" ry="5.2" fill="#EE6A3A"/>')
    # 김치·두부·파
    s.append('<path d="M43 70 q6 -4 12 -1 q-5 5 -12 1z" fill="#C93F1F"/>')
    s.append('<rect x="56" y="66" width="9" height="6" rx="2" fill="#F8ECD6"/>')
    s.append('<path d="M68 71 q5 -3 10 0" stroke="#4E9E5E" stroke-width="2.4" fill="none" stroke-linecap="round"/>')
    s.append(f'<circle cx="{50 + seed % 7}" cy="73" r="1.4" fill="#F8ECD6" opacity=".9"/>')
    s.append('<path d="M52 62 q4 -3 8 0" stroke="#FFD9AC" stroke-width="2" fill="none" opacity=".8"/>')
    return '\n'.join(s)


def jungsik(seed):
    s = [shadow()]
    s.append(steam(50, 47, 17) + steam(70, 45, 15, .7))
    s.append(bowl(rim_fill='#FFF7E8'))
    s.append('<ellipse cx="60" cy="70" rx="25" ry="7" fill="#D9541F"/>')
    # 면
    s.append('<path d="M40 68 q7 -5 14 0 t14 0" stroke="#F4C86A" stroke-width="3.4" fill="none" stroke-linecap="round"/>')
    s.append('<path d="M42 73 q8 -5 16 0 t14 0" stroke="#F7D485" stroke-width="3.2" fill="none" stroke-linecap="round"/>')
    s.append('<path d="M46 64 q6 -3 12 0" stroke="#F4C86A" stroke-width="2.6" fill="none" stroke-linecap="round"/>')
    # 고명
    s.append('<circle cx="53" cy="69" r="2.4" fill="#E2584A"/>')
    s.append('<circle cx="68" cy="72" r="2" fill="#5FA562"/>')
    # 젓가락
    s.append('<path d="M76 42 L98 66" stroke="#8A5A34" stroke-width="3" stroke-linecap="round"/>')
    s.append('<path d="M81 39 L102 62" stroke="#A06D43" stroke-width="3" stroke-linecap="round"/>')
    return '\n'.join(s)


def ilsik(seed):
    s = [shadow()]
    s.append('<ellipse cx="60" cy="78" rx="35" ry="12.5" fill="#2F3B44"/>')
    s.append('<ellipse cx="60" cy="76.5" rx="31" ry="10" fill="#3C4A55"/>')
    tops = [('#F58A5E', 40), ('#E2584A', 60), ('#F2C879', 80)]
    for i, (c, x) in enumerate(tops):
        y = 66 + (i % 2) * 3
        s.append(f'<rect x="{x-11}" y="{y}" width="22" height="11" rx="5.5" fill="{CREAM}" stroke="{INK}" stroke-width="2"/>')
        s.append(f'<path d="M{x-11} {y+3} q11 -7 22 0 l0 4 q-11 4 -22 0z" fill="{c}"/>')
        s.append(f'<path d="M{x-5} {y+2} q5 -2 10 0" stroke="#FFFFFF" stroke-width="1.6" opacity=".55" fill="none"/>')
    s.append('<circle cx="34" cy="84" r="5" fill="#9BCB52"/>')
    s.append('<path d="M88 62 q4 -6 8 0" stroke="#4E9E5E" stroke-width="2.6" fill="none" stroke-linecap="round"/>')
    return '\n'.join(s)


def yangsik(seed):
    s = [shadow()]
    s.append('<circle cx="60" cy="76" r="28" fill="' + CREAM + f'" stroke="{INK}" stroke-width="{STROKE}"/>')
    s.append('<circle cx="60" cy="76" r="21" fill="none" stroke="#EBDCCB" stroke-width="2.2"/>')
    # 스테이크
    s.append('<path d="M48 70 q6 -7 16 -5 q9 2 8 10 q-1 7 -10 8 q-11 1 -14 -6 q-2 -4 0 -7z" fill="#A8573D"/>')
    s.append('<path d="M51 72 l16 -2 M52 77 l16 -2" stroke="#7E3A26" stroke-width="2" stroke-linecap="round" opacity=".8"/>')
    s.append('<circle cx="70" cy="82" r="3.4" fill="#5FA562"/>')
    s.append('<circle cx="50" cy="84" r="2.8" fill="#E2584A"/>')
    # 포크·나이프
    s.append('<path d="M24 62 v26" stroke="#6B5A4A" stroke-width="2.6" stroke-linecap="round"/>')
    s.append('<path d="M21 62 v7 M24 62 v7 M27 62 v7" stroke="#6B5A4A" stroke-width="1.8" stroke-linecap="round"/>')
    s.append('<path d="M96 62 v26" stroke="#6B5A4A" stroke-width="2.6" stroke-linecap="round"/>')
    s.append('<path d="M96 62 q6 6 0 13" stroke="#6B5A4A" stroke-width="2.2" fill="none"/>')
    return '\n'.join(s)


def bunsik(seed):
    s = [shadow()]
    # 꼬치
    s.append('<path d="M36 92 L80 34" stroke="#C99668" stroke-width="3.6" stroke-linecap="round"/>')
    for i, (x, y) in enumerate([(44, 84), (58, 66), (72, 48)]):
        s.append(f'<g transform="rotate(-43 {x} {y})"><rect x="{x-11}" y="{y-7}" width="22" height="14" rx="7" fill="#E85D2C" stroke="{INK}" stroke-width="2"/><path d="M{x-6} {y-3} q6 -3 12 0" stroke="#FFB28C" stroke-width="2" fill="none" stroke-linecap="round"/></g>')
    # 어묵
    s.append('<path d="M40 64 q10 -10 20 0 q-10 10 -20 0z" fill="#F2C879" stroke="' + INK + '" stroke-width="2"/>')
    s.append('<path d="M84 84 q9 -4 12 4 q-8 5 -12 -4z" fill="#F2C879" stroke="' + INK + '" stroke-width="2"/>')
    # 소스
    s.append('<circle cx="34" cy="70" r="2" fill="#E2584A" opacity=".8"/>')
    s.append('<circle cx="90" cy="62" r="1.8" fill="#E2584A" opacity=".7"/>')
    return '\n'.join(s)


def asian(seed):
    s = [shadow()]
    s.append(steam(48, 48, 18) + steam(66, 46, 14, .65))
    s.append(bowl(rim_fill='#FBF6EC'))
    s.append('<ellipse cx="60" cy="70" rx="25" ry="7" fill="#E9A93D"/>')
    s.append('<path d="M41 69 q7 -5 14 0 t14 0" stroke="#FFF3D6" stroke-width="3.2" fill="none" stroke-linecap="round"/>')
    s.append('<path d="M44 74 q8 -5 16 0 t13 0" stroke="#FFEBC0" stroke-width="2.8" fill="none" stroke-linecap="round"/>')
    # 라임·허브·고추
    s.append('<path d="M74 64 a6 6 0 1 1 0 11z" fill="#9BCB52" stroke="' + INK + '" stroke-width="1.8"/>')
    s.append('<path d="M44 63 q5 -5 10 0 q-5 4 -10 0z" fill="#4E9E5E"/>')
    s.append('<path d="M65 78 q4 -3 8 0" stroke="#C93F1F" stroke-width="2.4" fill="none" stroke-linecap="round"/>')
    s.append('<path d="M78 40 L98 64" stroke="#8A5A34" stroke-width="3" stroke-linecap="round"/>')
    return '\n'.join(s)


def cafe(seed):
    s = [shadow()]
    s.append('<ellipse cx="56" cy="92" rx="30" ry="6.5" fill="#E7DCCB" stroke="' + INK + '" stroke-width="2.2"/>')
    s.append('<path d="M36 60 h36 l-4 24 q-1 5 -6 5 h-16 q-5 0 -6 -5z" fill="' + CREAM + f'" stroke="{INK}" stroke-width="{STROKE}" stroke-linejoin="round"/>')
    s.append('<path d="M72 65 q10 1 9 9 q-1 7 -9 6" fill="none" stroke="' + INK + '" stroke-width="2.6" stroke-linecap="round"/>')
    s.append('<ellipse cx="54" cy="61" rx="17" ry="4.6" fill="#7A4A2A"/>')
    s.append('<path d="M44 60 q5 -3 10 -1" stroke="#A9714A" stroke-width="2" fill="none" stroke-linecap="round"/>')
    s.append(steam(50, 52, 13) + steam(62, 50, 15, .6))
    # 크루아상
    s.append('<path d="M82 82 q6 -8 14 -2 q5 4 -1 8 q-9 5 -13 -6z" fill="#E0A24C" stroke="' + INK + '" stroke-width="2"/>')
    s.append('<path d="M86 82 q4 3 8 0" stroke="#C4812F" stroke-width="1.8" fill="none"/>')
    return '\n'.join(s)


SCENES = {
    '한식': hansik,
    '중식': jungsik,
    '일식': ilsik,
    '양식': yangsik,
    '분식·패스트': bunsik,
    '아시안': asian,
    '카페·간식': cafe,
}


def svg(menu_type, slug, name=""):
    tint = TINT.get(menu_type, '#FFF3E6')
    seed = int(hashlib.md5((slug or name).encode()).hexdigest(), 16)
    body = SCENES.get(menu_type, hansik)(seed)
    label = (name or menu_type) + ' 일러스트'
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="360" height="360" role="img" aria-label="{label}">
<rect x="6" y="6" width="108" height="108" rx="30" fill="{tint}"/>
<circle cx="60" cy="54" r="41" fill="#FFFFFF" opacity=".42"/>
<circle cx="{34 + seed % 5}" cy="{30 + seed % 7}" r="3.2" fill="#FFFFFF" opacity=".8"/>
<circle cx="{86 - seed % 6}" cy="{36 + seed % 5}" r="2.2" fill="#FFFFFF" opacity=".7"/>
{body}
</svg>
'''


def main():
    data = json.load(open(os.path.join(ROOT, 'data', 'menus.json'), encoding='utf-8'))
    out = os.path.join(ROOT, 'illus')
    os.makedirs(out, exist_ok=True)
    for m in data['menus']:
        open(os.path.join(out, m['slug'] + '.svg'), 'w', encoding='utf-8').write(svg(m['t'], m['slug'], m['n']))
    for t, key in CAT_KEY.items():
        open(os.path.join(out, 'cat-' + key + '.svg'), 'w', encoding='utf-8').write(svg(t, 'cat-' + key, t))
    # 공유 링크로 들어온 낯선 메뉴용 기본 일러스트
    open(os.path.join(out, '_default.svg'), 'w', encoding='utf-8').write(svg('한식', 'default', '메뉴'))
    print('svg:', len(data['menus']) + len(CAT_KEY) + 1, 'files')


if __name__ == '__main__':
    main()
