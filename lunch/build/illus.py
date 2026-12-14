#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""메뉴별 통일 스타일 SVG 일러스트 생성 → illus/{slug}.svg, illus/cat-{type}.svg
   같은 120x120 좌표계·같은 선 굵기·같은 팔레트를 쓰고, 메뉴 이름에 따라 장면만 바꿉니다.
   (국물·면·밥·구이·초밥·파스타·피자·버거·분식·샐러드·카레·만두·치킨·김밥·카페)
"""
import os, json, hashlib

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)

INK = '#3A2412'
STROKE = 2.8
CREAM = '#FFFDF8'
TINT = {
    '한식': '#FFF1E2',
    '중식': '#FFF3E3',
    '일식': '#EDF3F8',
    '양식': '#FFF6E9',
    '분식·패스트': '#FFF0EC',
    '아시안': '#EFF7EC',
    '카페·간식': '#FAF0E7',
}
CAT_KEY = {'한식': 'hansik', '중식': 'jungsik', '일식': 'ilsik', '양식': 'yangsik',
           '분식·패스트': 'bunsik', '아시안': 'asian', '카페·간식': 'cafe'}


def pick(seq, seed, salt=0):
    return seq[(seed + salt) % len(seq)]


def shadow():
    return '<ellipse cx="60" cy="101" rx="31" ry="4.6" fill="#D9C3AC" opacity=".5"/>'


def steam(x, y, h=16, op=.8):
    return (f'<path d="M{x} {y} c -4 -5 4 -9 0 -{h}" stroke="#C9A98C" stroke-width="3" '
            f'stroke-linecap="round" fill="none" opacity="{op}"/>')


def bowl(rim_fill=CREAM, body_fill=CREAM):
    return (f'<ellipse cx="60" cy="70" rx="31" ry="9.5" fill="{rim_fill}" stroke="{INK}" stroke-width="{STROKE}"/>'
            f'<path d="M29 70 C29 88.5 43.5 99.5 60 99.5 C76.5 99.5 91 88.5 91 70 Z" fill="{body_fill}" stroke="{INK}" stroke-width="{STROKE}" stroke-linejoin="round"/>'
            '<path d="M38 88 C44 94 52 97 60 97" stroke="#EADFD1" stroke-width="2.4" fill="none" stroke-linecap="round"/>')


def plate(fill=CREAM, rx=33, ry=25):
    return (f'<ellipse cx="60" cy="78" rx="{rx}" ry="{ry}" fill="{fill}" stroke="{INK}" stroke-width="{STROKE}"/>'
            f'<ellipse cx="60" cy="77" rx="{rx-6}" ry="{ry-5}" fill="none" stroke="#EBDCCB" stroke-width="2"/>')


def soup(seed, name):
    """국물 요리 — 국물색·고명을 메뉴에 맞춰 바꾼다"""
    milky = ['곰탕', '설렁탕', '갈비탕', '순대국', '돼지국밥', '뼈해장국', '콩나물국밥', '추어탕']
    soy = ['된장찌개', '청국장']
    if any(k in name for k in milky):
        b1, b2, garnish = '#E7D9BF', '#F2E8D4', 'meat'
    elif any(k in name for k in soy):
        b1, b2, garnish = '#B98A55', '#C99A63', 'tofu'
    else:
        b1, b2 = pick([('#E2542C', '#EE6A3A'), ('#D9541F', '#E8763E'), ('#C9451F', '#DC5A2C')], seed)
        if '김치' in name:
            garnish = 'kimchi'
        elif '순두부' in name:
            garnish = 'tofu'
        elif any(k in name for k in ['부대', '육개장', '알탕']):
            garnish = 'meat'
        else:
            garnish = pick(['kimchi', 'tofu', 'egg'], seed, 1)
    s = [shadow()]
    s.append(steam(47, 48, 16) + steam(64, 46, 19) + steam(79, 50, 13, .6))
    s.append(bowl(rim_fill=pick(['#FFFDF8', '#FFF7EA', '#F7F1E6'], seed)))
    s.append(f'<ellipse cx="60" cy="70" rx="25" ry="7" fill="{b1}"/>')
    s.append(f'<ellipse cx="60" cy="69" rx="21" ry="5.2" fill="{b2}"/>')
    if garnish == 'meat':
        s.append('<path d="M44 68 q7 -4 13 0 q-6 5 -13 0z" fill="#A8573D"/>')
        s.append('<path d="M58 72 q6 -3 11 1 q-5 4 -11 -1z" fill="#C97A5A"/>')
        s.append('<path d="M68 66 q5 -2 9 1" stroke="#4E9E5E" stroke-width="2.2" fill="none" stroke-linecap="round"/>')
    elif garnish == 'tofu':
        s.append('<rect x="50" y="65" width="9" height="7" rx="2" fill="#F8ECD6"/>')
        s.append('<rect x="62" y="69" width="8" height="6" rx="2" fill="#FBF2DF"/>')
        s.append('<path d="M43 70 q5 -3 10 0" stroke="#6B9A4E" stroke-width="2.2" fill="none" stroke-linecap="round"/>')
    elif garnish == 'egg':
        s.append('<ellipse cx="60" cy="69" rx="7" ry="5" fill="#FFFDF6"/>')
        s.append('<circle cx="60" cy="69" r="2.6" fill="#F2C24C"/>')
        s.append('<path d="M44 71 q6 -3 11 0" stroke="#4E9E5E" stroke-width="2.2" fill="none" stroke-linecap="round"/>')
    else:
        s.append('<path d="M43 70 q6 -4 12 -1 q-5 5 -12 1z" fill="#C93F1F"/>')
        s.append('<rect x="56" y="66" width="9" height="6" rx="2" fill="#F8ECD6"/>')
        s.append('<path d="M68 71 q5 -3 10 0" stroke="#4E9E5E" stroke-width="2.4" fill="none" stroke-linecap="round"/>')
    s.append(f'<circle cx="{50 + seed % 7}" cy="73" r="1.4" fill="#F8ECD6" opacity=".9"/>')
    s.append('<path d="M52 62 q4 -3 8 0" stroke="#FFD9AC" stroke-width="2" fill="none" opacity=".8"/>')
    return '\n'.join(s)


def noodle(seed, name):
    """면 요리 — 라면·국수·우동·짬뽕·쌀국수"""
    clear = ['우동', '메밀소바', '쌀국수', '잔치국수', '콩국수', '막국수', '물냉면', '소바']
    brown = ['짜장면', '마제소바', '울면']
    if any(k in name for k in clear):
        base = '#E7D9BF'
    elif any(k in name for k in brown):
        base = '#8A5A34'
    else:
        base = '#D9541F'
    s = [shadow()]
    s.append(steam(50, 47, 17) + steam(70, 45, 15, .7))
    s.append(bowl(rim_fill=pick(['#FFF7E8', '#FFFDF8', '#FDF3E4'], seed)))
    s.append(f'<ellipse cx="60" cy="70" rx="25" ry="7" fill="{base}"/>')
    s.append('<path d="M40 68 q7 -5 14 0 t14 0" stroke="#F7D485" stroke-width="3.4" fill="none" stroke-linecap="round"/>')
    s.append('<path d="M42 73 q8 -5 16 0 t14 0" stroke="#F4C86A" stroke-width="3.2" fill="none" stroke-linecap="round"/>')
    s.append('<path d="M46 63 q6 -3 12 0" stroke="#F7D485" stroke-width="2.6" fill="none" stroke-linecap="round"/>')
    if seed % 2:
        s.append('<ellipse cx="55" cy="68" rx="5" ry="3.4" fill="#FFFDF6"/>')
        s.append('<circle cx="55" cy="68" r="1.8" fill="#F2C24C"/>')
    else:
        s.append('<circle cx="53" cy="69" r="2.4" fill="#E2584A"/>')
    s.append('<circle cx="68" cy="72" r="2" fill="#5FA562"/>')
    s.append('<path d="M76 42 L98 66" stroke="#8A5A34" stroke-width="3" stroke-linecap="round"/>')
    s.append('<path d="M81 39 L102 62" stroke="#A06D43" stroke-width="3" stroke-linecap="round"/>')
    return '\n'.join(s)


def rice(seed, name):
    """밥 — 볶음밥·비빔밥·덮밥·규동·카레라이스"""
    s = [shadow()]
    s.append(bowl(rim_fill='#FFFBF2'))
    s.append('<ellipse cx="60" cy="67" rx="23" ry="8" fill="#FFF4DC"/>')
    # 고명
    top = pick([('#E2542C', '#5FA562', '#A8573D'), ('#C77A22', '#4E9E5E', '#F2C879'), ('#A8573D', '#E2584A', '#5FA562')], seed)
    s.append(f'<circle cx="50" cy="66" r="3.4" fill="{top[0]}"/>')
    s.append(f'<circle cx="62" cy="64" r="3" fill="{top[1]}"/>')
    s.append(f'<path d="M68 66 q6 -3 11 1 q-5 4 -11 -1z" fill="{top[2]}"/>')
    s.append('<circle cx="57" cy="72" r="2.2" fill="#F2C879"/>')
    # 계란 지단
    s.append('<path d="M43 63 q5 -4 10 -1 q-4 5 -10 1z" fill="#FFE08A" stroke="#F2C24C" stroke-width="1.4"/>')
    # 숟가락
    s.append('<path d="M88 84 q10 -12 4 -20" stroke="#C7B7A6" stroke-width="3" stroke-linecap="round" fill="none"/>')
    s.append('<ellipse cx="91" cy="63" rx="4.2" ry="6" fill="#E4D6C7" stroke="' + INK + '" stroke-width="1.6"/>')
    return '\n'.join(s)


def grill(seed, name):
    """구이 — 삼겹살·갈비·스테이크·불고기·닭갈비"""
    s = [shadow()]
    pan = pick([('#3C3A36', '#4A4741'), ('#5A4238', '#6B5044'), ('#2F3B44', '#3C4A55')], seed)
    s.append(f'<ellipse cx="60" cy="80" rx="35" ry="20" fill="{pan[0]}"/>')
    s.append(f'<ellipse cx="60" cy="78" rx="31" ry="16.5" fill="{pan[1]}"/>')
    # 고기 조각
    meat = pick(['#A8573D', '#B4623F', '#8F4A33'], seed)
    for i, (x, y, r) in enumerate([(46, 74, -14), (62, 70, 6), (75, 78, 22), (54, 84, -4)]):
        s.append(f'<g transform="rotate({r} {x} {y})"><rect x="{x-11}" y="{y-6}" width="22" height="12" rx="5" fill="{meat}"/>'
                 f'<path d="M{x-7} {y-2} h14 M{x-7} {y+2} h14" stroke="#C97A5A" stroke-width="1.6" stroke-linecap="round" opacity=".8"/></g>')
    # 상추·마늘
    s.append('<path d="M36 66 q8 -8 14 0 q-7 7 -14 0z" fill="#5F9E4E"/>')
    s.append('<ellipse cx="84" cy="64" rx="4" ry="3" fill="#F3E7D2"/>')
    s.append(steam(48, 52, 10, .5) + steam(72, 50, 12, .45))
    return '\n'.join(s)


def sushi(seed, name):
    """초밥·회 — 초밥·카이센동·모둠회"""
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


def pasta(seed, name):
    """파스타·리조또 — 접시에 면을 돌돌 만 장면"""
    s = [shadow()]
    s.append(plate())
    # 면 뭉치
    for r in (13, 9, 5):
        s.append(f'<circle cx="58" cy="76" r="{r}" fill="none" stroke="#F2C879" stroke-width="3.4"/>')
    s.append('<circle cx="58" cy="76" r="3" fill="#F7D485"/>')
    s.append(f'<path d="M68 68 q9 -2 12 4 q-6 3 -12 -1z" fill="{pick(["#D9541F", "#E8DCC4", "#5FA562"], seed)}"/>')
    s.append('<path d="M44 66 q5 -5 10 -1 q-4 5 -10 1z" fill="#4E9E5E"/>')
    s.append('<path d="M76 84 q6 2 9 -2" stroke="#C97A5A" stroke-width="2.6" fill="none" stroke-linecap="round"/>')
    # 포크
    s.append('<path d="M88 60 v26" stroke="#6B5A4A" stroke-width="2.6" stroke-linecap="round"/>')
    s.append('<path d="M85 60 v7 M88 60 v7 M91 60 v7" stroke="#6B5A4A" stroke-width="1.6" stroke-linecap="round"/>')
    return '\n'.join(s)


def pizza(seed, name):
    """피자 — 원형 피자와 조각선"""
    s = [shadow()]
    s.append('<circle cx="60" cy="76" r="30" fill="#E8B45F" stroke="' + INK + f'" stroke-width="{STROKE}"/>')
    s.append('<circle cx="60" cy="76" r="24" fill="#E2542C"/>')
    s.append('<circle cx="60" cy="76" r="24" fill="#F2C24C" opacity=".18"/>')
    for x, y in [(52, 66), (68, 70), (56, 84), (72, 84), (60, 76)]:
        s.append(f'<circle cx="{x}" cy="{y}" r="4" fill="#C93F1F" stroke="#A8321A" stroke-width="1.2"/>')
    s.append('<path d="M60 76 L60 47 M60 76 L86 88 M60 76 L34 88" stroke="#F7E3C2" stroke-width="2.2" stroke-linecap="round"/>')
    s.append('<path d="M40 58 q6 -3 11 1" stroke="#4E9E5E" stroke-width="2.4" fill="none" stroke-linecap="round"/>')
    return '\n'.join(s)


def burger(seed, name):
    """버거·샌드위치 — 층층이 쌓은 장면"""
    s = [shadow()]
    # 아래 빵
    s.append(f'<path d="M34 86 q0 6 7 6 h38 q7 0 7 -6 v-4 h-52z" fill="#E8B45F" stroke="{INK}" stroke-width="2.4"/>')
    s.append('<path d="M34 78 h52 v4 h-52z" fill="#A8573D"/>')  # 패티
    s.append('<path d="M32 74 q9 5 15 0 q8 5 15 0 q8 5 16 0 v4 h-46z" fill="#5FA562"/>')  # 상추
    s.append('<path d="M36 68 l12 6 l12 -6 l12 6 l8 -4 v5 h-44z" fill="#F2C24C"/>')  # 치즈
    s.append(f'<path d="M32 66 q2 -16 28 -16 q26 0 28 16 q-28 6 -56 0z" fill="#E8B45F" stroke="{INK}" stroke-width="2.4"/>')
    for x, y in [(48, 58), (58, 55), (70, 58), (62, 61)]:
        s.append(f'<ellipse cx="{x}" cy="{y}" rx="1.6" ry="1.1" fill="#FFF3D2"/>')
    return '\n'.join(s)


def snack(seed, name):
    """분식 — 떡꼬치·튀김"""
    s = [shadow()]
    s.append('<path d="M36 92 L80 34" stroke="#C99668" stroke-width="3.6" stroke-linecap="round"/>')
    for i, (x, y) in enumerate([(44, 84), (58, 66), (72, 48)]):
        s.append(f'<g transform="rotate(-43 {x} {y})"><rect x="{x-11}" y="{y-7}" width="22" height="14" rx="7" fill="#E85D2C" stroke="{INK}" stroke-width="2"/>'
                 f'<path d="M{x-6} {y-3} q6 -3 12 0" stroke="#FFB28C" stroke-width="2" fill="none" stroke-linecap="round"/></g>')
    s.append('<path d="M40 64 q10 -10 20 0 q-10 10 -20 0z" fill="#F2C879" stroke="' + INK + '" stroke-width="2"/>')
    s.append('<path d="M84 84 q9 -4 12 4 q-8 5 -12 -4z" fill="#F2C879" stroke="' + INK + '" stroke-width="2"/>')
    s.append('<circle cx="34" cy="70" r="2" fill="#E2584A" opacity=".8"/>')
    s.append('<circle cx="90" cy="62" r="1.8" fill="#E2584A" opacity=".7"/>')
    return '\n'.join(s)


def salad(seed, name):
    """샐러드·포케·쌈 — 채소 그릇"""
    s = [shadow()]
    s.append(bowl(rim_fill='#F4FBF2', body_fill='#FBFFFA'))
    s.append('<ellipse cx="60" cy="69" rx="24" ry="7" fill="#DDF0D2"/>')
    for x, y, r in [(48, 66, -18), (61, 64, 12), (72, 68, 26), (55, 72, -6)]:
        s.append(f'<g transform="rotate({r} {x} {y})"><path d="M{x-8} {y} q8 -9 16 0 q-8 7 -16 0z" fill="#5FA562"/></g>')
    s.append(f'<circle cx="66" cy="73" r="4" fill="{pick(["#E2584A", "#C93F1F", "#E8763E"], seed)}"/>')
    s.append(f'<circle cx="48" cy="73" r="3" fill="{pick(["#F2C879", "#FFFDF6", "#9BCB52"], seed, 1)}"/>')
    s.append('<path d="M74 62 q5 -4 9 1 q-5 3 -9 -1z" fill="#9BCB52"/>')
    return '\n'.join(s)


def curry(seed, name):
    """카레 — 밥과 카레가 반반"""
    s = [shadow()]
    s.append(plate())
    s.append('<path d="M32 76 q2 -14 20 -14 q14 0 16 14 z" fill="#FFF6E2" stroke="' + INK + '" stroke-width="2"/>')
    s.append('<path d="M60 76 q0 -13 14 -13 q12 0 14 13 z" fill="#C77A22"/>')
    s.append('<circle cx="48" cy="72" r="2.2" fill="#FFFDF8"/>')
    s.append('<circle cx="72" cy="70" r="2.4" fill="#A8573D"/>')
    s.append('<circle cx="78" cy="75" r="1.8" fill="#E2542C"/>')
    return '\n'.join(s)


def dumpling(seed, name):
    """만두·딤섬 — 접시 위 만두"""
    s = [shadow()]
    s.append(plate(rx=32, ry=22))
    for x, y in [(44, 76), (60, 72), (76, 78)]:
        s.append(f'<path d="M{x-11} {y+6} q0 -14 11 -14 q11 0 11 14 q-11 5 -22 0z" fill="#FFF4DE" stroke="{INK}" stroke-width="2.2"/>')
        s.append(f'<path d="M{x-7} {y-2} q4 -4 7 0 M{x} {y-4} v-3 M{x+5} {y-2} q-3 -4 -7 0" stroke="#E2C79E" stroke-width="1.6" fill="none" stroke-linecap="round"/>')
    s.append('<path d="M84 70 q4 -4 8 0" stroke="#4E9E5E" stroke-width="2" fill="none" stroke-linecap="round"/>')
    return '\n'.join(s)


def chicken(seed, name):
    """치킨·닭요리 — 접시 위 닭다리"""
    s = [shadow()]
    s.append(plate(rx=32, ry=23))
    for x, y, r in [(50, 76, -20), (70, 80, 18)]:
        s.append(f'<g transform="rotate({r} {x} {y})"><path d="M{x-12} {y-4} q4 -9 14 -7 q10 2 9 11 q-1 8 -11 8 q-10 0 -12 -12z" fill="{pick(["#C97A3A", "#D98A3E", "#B4623F"], seed)}" stroke="{INK}" stroke-width="2"/>'
                 f'<path d="M{x-13} {y+4} l-7 6" stroke="#F3E7D2" stroke-width="4.4" stroke-linecap="round"/>'
                 f'<circle cx="{x-20}" cy="{y+11}" r="2.6" fill="#F3E7D2"/></g>')
    s.append('<path d="M40 66 q5 -5 10 0" stroke="#4E9E5E" stroke-width="2.2" fill="none" stroke-linecap="round"/>')
    s.append('<circle cx="82" cy="68" r="2.4" fill="#E2584A"/>')
    return '\n'.join(s)


def kimbap(seed, name):
    """김밥 — 둥글게 썬 김밥"""
    s = [shadow()]
    s.append('<ellipse cx="60" cy="80" rx="34" ry="12" fill="#EFE2CF"/>')
    for x, y in [(42, 74), (60, 70), (78, 76), (52, 86), (70, 88)]:
        s.append(f'<circle cx="{x}" cy="{y}" r="9.5" fill="#2C3A2E" stroke="{INK}" stroke-width="1.8"/>')
        s.append(f'<circle cx="{x}" cy="{y}" r="7" fill="{CREAM}"/>')
        s.append(f'<circle cx="{x}" cy="{y}" r="3" fill="#E2542C"/>')
        s.append(f'<circle cx="{x-2}" cy="{y-2}" r="1.4" fill="#F2C879"/>')
    s.append('<path d="M84 62 q5 -5 10 0" stroke="#4E9E5E" stroke-width="2" fill="none" stroke-linecap="round"/>')
    return '\n'.join(s)


def shrimp(seed, name):
    """새우 요리 — 접시 위 새우"""
    s = [shadow()]
    s.append(plate(rx=32, ry=23))
    for x, y, r in [(46, 76, -18), (62, 72, 8), (76, 80, 24)]:
        s.append(f'<g transform="rotate({r} {x} {y})"><path d="M{x-12} {y+4} q-2 -12 10 -13 q10 -1 11 8 q-1 8 -13 8 q3 -4 4 -8" fill="#F58A5E" stroke="{INK}" stroke-width="2"/>'
                 f'<path d="M{x+9} {y-6} l6 -3" stroke="#E2584A" stroke-width="2" stroke-linecap="round"/></g>')
    s.append('<path d="M38 66 q6 -5 11 0" stroke="#5FA562" stroke-width="2.4" fill="none" stroke-linecap="round"/>')
    s.append('<circle cx="84" cy="68" r="2.4" fill="#E2584A"/>')
    return '\n'.join(s)


def yogurt(seed, name):
    """요거트·그래놀라 볼"""
    s = [shadow()]
    s.append(bowl(rim_fill='#F7FBFF', body_fill='#FFFFFF'))
    s.append('<ellipse cx="60" cy="69" rx="24" ry="7" fill="#FAF4E8"/>')
    s.append('<ellipse cx="60" cy="68" rx="18" ry="5" fill="#FFFFFF"/>')
    for x, y in [(52, 67), (66, 66), (60, 71)]:
        s.append(f'<circle cx="{x}" cy="{y}" r="2.4" fill="{pick(["#C93F1F", "#6B4A8A", "#3C6E9E"], seed)}"/>')
    s.append('<path d="M44 64 q5 -3 9 1 M70 63 q5 -3 9 1" stroke="#D9B678" stroke-width="2.2" fill="none" stroke-linecap="round"/>')
    s.append('<path d="M84 56 q4 -6 8 0" stroke="#4E9E5E" stroke-width="2.2" fill="none" stroke-linecap="round"/>')
    return '\n'.join(s)


def pancake(seed, name):
    """전 — 접시 위 둥근 부침개"""
    s = [shadow()]
    s.append(plate(rx=33, ry=22))
    s.append(f'<circle cx="60" cy="76" r="22" fill="#F2C24C" stroke="{INK}" stroke-width="2.4"/>')
    s.append(f'<circle cx="60" cy="76" r="17" fill="#F7D485"/>')
    s.append('<path d="M46 70 q5 -4 10 0 M62 66 q5 -4 10 0 M50 82 q5 -4 10 0" stroke="#5FA562" stroke-width="2.6" fill="none" stroke-linecap="round"/>')
    s.append('<circle cx="68" cy="80" r="3" fill="#E2584A"/>')
    s.append('<path d="M84 62 q5 -5 9 0" stroke="#4E9E5E" stroke-width="2" fill="none" stroke-linecap="round"/>')
    return '\n'.join(s)


def fry(seed, name):
    """튀김 — 접시 위 바삭한 튀김"""
    s = [shadow()]
    s.append(plate(rx=32, ry=23))
    for x, y, r in [(46, 78, -12), (62, 72, 8), (74, 82, 24)]:
        s.append(f'<g transform="rotate({r} {x} {y})"><rect x="{x-10}" y="{y-7}" width="20" height="14" rx="6" fill="#E8B45F" stroke="{INK}" stroke-width="2"/>'
                 f'<path d="M{x-6} {y-2} q6 3 12 0" stroke="#C4812F" stroke-width="1.8" fill="none"/></g>')
    s.append('<path d="M38 66 q5 -4 10 0" stroke="#4E9E5E" stroke-width="2" fill="none" stroke-linecap="round"/>')
    return '\n'.join(s)


def cafe(seed, name):
    """카페 — 컵과 크루아상"""
    s = [shadow()]
    s.append('<ellipse cx="56" cy="92" rx="30" ry="6.5" fill="#E7DCCB" stroke="' + INK + '" stroke-width="2.2"/>')
    s.append(f'<path d="M36 60 h36 l-4 24 q-1 5 -6 5 h-16 q-5 0 -6 -5z" fill="{pick([CREAM, "#FFF1E6", "#EAF3F7"], seed)}" stroke="{INK}" stroke-width="{STROKE}" stroke-linejoin="round"/>')
    s.append('<path d="M72 65 q10 1 9 9 q-1 7 -9 6" fill="none" stroke="' + INK + '" stroke-width="2.6" stroke-linecap="round"/>')
    s.append('<ellipse cx="54" cy="61" rx="17" ry="4.6" fill="#7A4A2A"/>')
    s.append('<path d="M44 60 q5 -3 10 -1" stroke="#A9714A" stroke-width="2" fill="none" stroke-linecap="round"/>')
    s.append(steam(50, 52, 13) + steam(62, 50, 15, .6))
    s.append('<path d="M82 82 q6 -8 14 -2 q5 4 -1 8 q-9 5 -13 -6z" fill="#E0A24C" stroke="' + INK + '" stroke-width="2"/>')
    s.append('<path d="M86 82 q4 3 8 0" stroke="#C4812F" stroke-width="1.8" fill="none"/>')
    return '\n'.join(s)


SCENES = {'soup': soup, 'noodle': noodle, 'rice': rice, 'grill': grill, 'sushi': sushi,
          'pasta': pasta, 'pizza': pizza, 'burger': burger, 'snack': snack, 'salad': salad,
          'curry': curry, 'dumpling': dumpling, 'chicken': chicken, 'kimbap': kimbap, 'cafe': cafe,
          'shrimp': shrimp, 'yogurt': yogurt, 'pancake': pancake, 'fry': fry}

# 이름만으로는 규칙이 어긋나는 메뉴는 직접 지정
OVERRIDE = {
    '순대국': 'soup', '갈비탕': 'soup', '스키야키': 'soup', '낙곱새': 'soup',
    '치킨마요덮밥': 'rice', '오므라이스': 'rice', '짜장밥': 'rice',
    '마라샹궈': 'grill', '낙지볶음': 'grill', '오징어볶음': 'grill', '쭈꾸미볶음': 'grill',
    '아구찜': 'grill', '갈치조림': 'grill',
    '깐쇼새우': 'shrimp', '감바스': 'shrimp',
    '골뱅이무침': 'salad',
    '김치전': 'pancake', '해물파전': 'pancake', '반쎄오': 'pancake', '튀김': 'fry',
    '그릭요거트·그래놀라 볼': 'yogurt', '계란·바나나 콤보': 'yogurt',
    '요아정': 'cafe', '소금빵': 'cafe', '크로플': 'cafe', '두바이초콜릿': 'cafe', '브런치': 'cafe',
}

RULES = [
    (['김밥'], 'kimbap'),
    (['초밥', '카이센동', '모둠회', '물회', '육회비빔밥', '장어덮밥', '연어덮밥', '회덮밥', '스키야키'], 'sushi'),
    (['샐러드', '포케', '월남쌈', '쌈밥', '비빔밥', '돌솥비빔밥'], 'salad'),
    (['피자'], 'pizza'),
    (['버거', '샌드위치', '토스트', '핫도그', '반미', '부리또', '타코', '퀘사디아'], 'burger'),
    (['파스타', '리조또', '라자냐', '뇨끼', '오므라이스'], 'pasta'),
    (['카레'], 'curry'),
    (['만두', '딤섬', '떡만둣국'], 'dumpling'),
    (['치킨', '닭강정', '닭발', '깐풍기', '유린기', '닭갈비', '삼계탕', '닭한마리'], 'chicken'),
    (['떡볶이', '순대', '라볶이', '타코야키', '오코노미야키'], 'snack'),
    (['볶음밥', '덮밥', '규동', '필라프', '나시고랭', '짜장밥', '김치볶음밥', '곤약볶음밥', '백반정식', '비빔밥'], 'rice'),
    (['구이', '삼겹살', '갈비', '스테이크', '함박', '돈카츠', '탕수육', '꿔바로우', '제육', '불고기', '보쌈', '족발', '곱창', '양꼬치', '야키토리', '오리고기', '장어', '찜닭', '갈비찜', '닭갈비'], 'grill'),
    (['국수', '라면', '우동', '라멘', '소바', '냉면', '막국수', '밀면', '쫄면', '짬뽕', '짜장면', '울면', '마제소바', '팟타이', '쌀국수', '분짜', '콩국수', '잔치국수', '수제비', '칼국수'], 'noodle'),
    (['찌개', '탕', '국밥', '국', '전골', '마라탕', '훠궈', '샤브샤브', '어묵탕', '부대찌개', '청국장'], 'soup'),
]


def scene_kind(name, menu_type):
    if name in OVERRIDE:
        return OVERRIDE[name]
    if menu_type == '카페·간식':
        if any(k in name for k in ['요거트', '볼', '계란', '바나나']):
            return 'salad'
        return 'cafe'
    for keys, kind in RULES:
        for k in keys:
            if k in name:
                return kind
    return {'한식': 'rice', '중식': 'noodle', '일식': 'sushi', '양식': 'pasta',
            '분식·패스트': 'snack', '아시안': 'noodle'}.get(menu_type, 'rice')


def svg(menu_type, slug, name=""):
    tint = TINT.get(menu_type, '#FFF3E6')
    seed = int(hashlib.md5((slug or name).encode()).hexdigest(), 16)
    kind = scene_kind(name or slug, menu_type)
    body = SCENES[kind](seed, name or kind)
    label = (name or kind) + ' 일러스트'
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
    kinds = {}
    for m in data['menus']:
        open(os.path.join(out, m['slug'] + '.svg'), 'w', encoding='utf-8').write(svg(m['t'], m['slug'], m['n']))
        k = scene_kind(m['n'], m['t'])
        kinds[k] = kinds.get(k, 0) + 1
    for t, key in CAT_KEY.items():
        open(os.path.join(out, 'cat-' + key + '.svg'), 'w', encoding='utf-8').write(svg(t, 'cat-' + key, t))
    open(os.path.join(out, '_default.svg'), 'w', encoding='utf-8').write(svg('한식', 'default', '밥'))
    print('svg:', len(data['menus']) + len(CAT_KEY) + 1, 'files / scenes:', kinds)


if __name__ == '__main__':
    main()
