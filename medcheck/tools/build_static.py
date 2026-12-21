#!/usr/bin/env python3
"""약체크 정적 페이지 생성기 (조합 120+ · 성분 42 · 상황 5).

실행:  python3 medcheck/tools/build_static.py
입력:  medcheck/data.js, tools/evidence.json, tools/combos.json, tools/situations.json
출력:  medcheck/combo/*.html, medcheck/ingredient/*.html, medcheck/situation/*.html,
       medcheck/guide.html, medcheck/sitemap.xml, medcheck/static.css

원칙(YMYL): 점수·단정 표현 금지. 모든 페이지에 근거 출처·검토일·한계 안내를 넣는다.
"""
import html
import json
import os
import re
from urllib.parse import quote

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = "https://sw391011-png.github.io"
ROOT = SITE + "/medcheck/"
REVIEWED = None

SLOTS = ["emptyAM", "morning", "lunch", "dinner", "bed"]
SLOT_KO = {"emptyAM": "아침 공복", "morning": "아침 식후", "lunch": "점심 식후",
           "dinner": "저녁 식후", "bed": "취침 전"}
SLOT_TIME = {"emptyAM": "07:00", "morning": "08:30", "lunch": "13:00",
             "dinner": "19:00", "bed": "22:30"}
CAT_KO = {"vitamin": "비타민", "mineral": "미네랄", "supplement": "건강기능식품",
          "otc": "일반의약품", "rx": "처방약"}

# 성분이 아니라 '상황·음식'인 항목. 제목과 시간표에서 다르게 부른다.
FOODISH = {"alcohol", "caffeine", "dairy", "grapefruit", "empty_stomach",
           "high_fat", "meal", "vitamin_k_food"}
CTX_LABEL = {"alcohol": "음주", "caffeine": "커피·카페인", "dairy": "유제품",
             "grapefruit": "자몽", "empty_stomach": "공복 복용",
             "high_fat": "지방이 있는 식사", "meal": "식사",
             "vitamin_k_food": "비타민K가 많은 식품"}

# 화면·검색에 쓰는 익숙한 이름(성분 사전의 정식 명칭 대신).
ALIAS = {
    "omega3": "오메가3", "probiotic": "유산균", "silymarin": "밀크씨슬",
    "ginsenoside": "홍삼", "fiber": "식이섬유", "aloh": "알루미늄 제산제",
    "mgoh": "마그네슘 제산제", "maoi": "MAO 억제제", "alcohol": "음주",
    "caffeine": "커피·카페인", "dairy": "유제품", "grapefruit": "자몽",
    "empty_stomach": "공복", "apap": "아세트아미노펜", "vk2": "비타민K2",
    "propolis": "프로폴리스", "collagen": "콜라겐", "lutein": "루테인",
    "coq10": "코엔자임Q10", "creatine": "크레아틴", "glucosamine": "글루코사민",
}


def esc(s):
    return html.escape(str(s), quote=True)


def josa(word, with_batchim, without):
    """받침 유무에 따라 조사를 고른다(과/와, 을/를)."""
    w = str(word).strip()
    if not w:
        return with_batchim
    ch = w[-1]
    if not ("가" <= ch <= "힣"):
        # 라틴문자·숫자로 끝나는 이름(비타민C, K2 등)은 모음으로 읽는 경우가 많다
        return without
    return with_batchim if (ord(ch) - 0xAC00) % 28 else without


def no_index_no_ads(head):
    """조합별 자동 생성 페이지: 색인 제외 + 광고 코드 제거."""
    head = re.sub(r'<script async src="https://pagead2[^>]*></script>\n?', "", head)
    return head.replace('content="index, follow, max-image-preview:large"', 'content="noindex, follow"', 1)


def load_json(path):
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def load_db():
    with open(os.path.join(BASE, "data.js"), encoding="utf-8") as f:
        s = f.read()
    start = s.index("window.MEDCHECK_DB = ") + len("window.MEDCHECK_DB = ")
    end = s.rstrip().rfind(";")
    return json.loads(s[start:end])


def minutes(hhmm):
    h, m = hhmm.split(":")
    return int(h) * 60 + int(m)


def gap_hours(a, b):
    d = abs(minutes(a) - minutes(b))
    return round(min(d, 1440 - d) / 60, 1)


def fmt_h(h):
    return ("%g" % h) + "시간"


def pct(part, whole):
    return max(0, min(100, round(part / whole * 100))) if whole else 0


class Site:
    def __init__(self):
        self.db = load_db()
        self.ev = load_json(os.path.join(BASE, "tools", "evidence.json"))
        self.curated = load_json(os.path.join(BASE, "tools", "combos.json"))["curated"]
        self.situations = load_json(os.path.join(BASE, "tools", "situations.json"))["situations"]
        self.items = {i["id"]: i for i in self.db["items"]}
        self.ings = self.db["ingredients"]
        self.ing2item = {}
        for it in self.db["items"]:
            for g in it["ingredients"]:
                self.ing2item.setdefault(g["id"], []).append(it["id"])
        self.combos = []          # list of dicts
        self.combo_by_slug = {}
        self.build_combos()

    # ── 조합 목록 구성 ──────────────────────────────────────────
    def ing_name(self, iid):
        if iid in ALIAS:
            return ALIAS[iid]
        g = self.ings.get(iid)
        if g and g.get("name", {}).get("ko"):
            return g["name"]["ko"]
        it = self.items.get(iid)
        if it and it.get("name", {}).get("ko"):
            return it["name"]["ko"]
        return {"high_fat": "지방이 있는 식사", "meal": "식사",
                "vitamin_k_food": "비타민K가 많은 식품"}.get(iid, iid)

    def item_for(self, iid):
        cands = self.ing2item.get(iid, [])
        if iid in cands:
            return self.items[iid]
        return self.items[cands[0]] if cands else None

    def slot_of(self, iid):
        it = self.item_for(iid)
        if it and it.get("slots"):
            return it["slots"][0]
        if it and it.get("withFood"):
            return "morning"
        return "emptyAM"

    def build_combos(self):
        pairs = {}

        def put(a, b, payload):
            key = tuple(sorted([a, b]))
            if key not in pairs:
                pairs[key] = payload

        for c in self.db.get("conflicts", []):
            put(c["a"], c["b"], {"kind": "conflict", "rule": c})
        for r in self.db.get("foodRules", []):
            put(r["ingredient"], r["type"], {"kind": "food", "rule": r})
        for s in self.db.get("synergies", []):
            put(s["a"], s["b"], {"kind": "synergy", "rule": s})
        for cur in self.curated:
            key = tuple(sorted([cur["a"], cur["b"]]))
            if key in pairs:
                continue
            pairs[key] = {"kind": "curated", "rule": cur}

        for (a, b), src in pairs.items():
            slug = "%s-%s" % (a.replace("_", "-"), b.replace("_", "-"))
            c = self.compose(a, b, slug, src)
            self.combos.append(c)
            self.combo_by_slug[slug] = c
        self.combos.sort(key=lambda c: (c["order"], c["nameA"]))

    def compose(self, a, b, slug, src):
        nameA, nameB = self.ing_name(a), self.ing_name(b)
        rule = src["rule"]
        gap = rule.get("gapMin") or 0
        verdict, short, conclusion = "none", "알려진 상호작용 없음", ""
        reason, fix = "", ""
        detail_title = ""

        if src["kind"] == "conflict":
            sev = rule.get("severity", 1)
            detail_title = rule["title"]["ko"]
            reason = rule["detail"]["ko"]
            fix = rule.get("fix", {}).get("ko", "")
            if sev >= 3:
                verdict, short = "check", "약사·의사 확인 권장"
                conclusion = ("함께 먹기 전에 약사나 의사에게 확인하는 편이 안전해요. "
                              "공개 자료에서 이 조합은 주의가 필요하다고 안내되는 항목이에요.")
            elif gap >= 120:
                verdict, short = "gap", "복용 간격 %s" % fmt_h(gap / 60)
                conclusion = ("함께 먹을 수 있지만, 두 성분은 %s 정도 간격을 두는 편이 좋아요. "
                              "같은 시간에 먹으면 흡수에 영향을 줄 수 있어요." % fmt_h(gap / 60))
            else:
                verdict, short = "limit", "같이 먹을 때 확인할 점 있음"
                conclusion = ("함께 먹을 수 있지만, 겹치는 성분과 1일 합계를 먼저 확인하세요. "
                              "같은 성분이 두 제품에 들어 있으면 상한을 넘기기 쉬워요.")
        elif src["kind"] == "food":
            reason = rule["detail"]["ko"]
            fix = rule.get("fix", {}).get("ko", "")
            detail_title = rule["title"]["ko"]
            if gap >= 60:
                verdict, short = "gap", "복용 간격 %s" % fmt_h(gap / 60)
                conclusion = ("복용과 식사·음료 사이를 %s 정도 띄우는 편이 좋아요. "
                              "같은 시간에 먹으면 약의 흡수가 줄 수 있어요." % fmt_h(gap / 60))
            else:
                verdict, short = "limit", "복용 시간 참고"
                conclusion = ("함께 챙겨도 되지만, 복용 시간과 1일 합계를 함께 확인하세요. "
                              "제품 설명서의 복용 방법이 우선이에요.")
        elif src["kind"] == "synergy":
            reason = rule["detail"]["ko"]
            detail_title = rule["title"]["ko"]
            verdict, short = "none", "함께 챙기는 조합"
            conclusion = ("함께 먹는 조합으로 자주 안내돼요. 다만 추가 효과가 확립된 것은 아니며, "
                          "개인 상태에 따라 판단이 달라질 수 있어요.")
        else:  # curated
            verdict = rule.get("verdict", "none")
            reason = rule.get("note", "")
            fix = rule.get("tip", "")
            short = {"none": "알려진 상호작용 없음", "gap": "복용 간격 권장",
                     "limit": "확인할 점 있음", "check": "약사 확인 권장"}.get(verdict, "알려진 상호작용 없음")
            if verdict == "none":
                conclusion = ("공개 자료에서 두 성분의 상호작용이 확인되지 않았어요. "
                              "이는 안전을 보장하는 뜻이 아니라, 지금까지 보고된 바가 없다는 뜻이에요.")
            else:
                conclusion = "함께 먹기 전에 복용 시간과 1일 합계를 확인하세요."

        # 음식·상황 항목은 제목에서 '성분과 상황'으로 읽히게 바꾼다.
        if a in FOODISH and b not in FOODISH:
            subj, ctx = b, a
        elif b in FOODISH and a not in FOODISH:
            subj, ctx = a, b
        else:
            subj, ctx = a, b
        nameSubj = self.ing_name(subj)
        self_pair = (a == b)
        if self_pair:
            heading = "%s 중복 — 두 제품에 같이 들어 있을 때" % nameSubj
            verdict = "limit"
            short = "같은 성분 중복 확인"
            conclusion = ("같은 성분이 든 제품을 두 개 이상 먹으면 1일 상한을 넘기기 쉬워요. "
                          "제품 성분표를 나란히 놓고 합계를 계산하세요.")
        elif ctx in CTX_LABEL:
            heading = "%s%s %s — 같이 해도 될까?" % (
                nameSubj, josa(nameSubj, "과", "와"), CTX_LABEL[ctx])
        else:
            heading = "%s %s 같이 먹어도 될까?" % (nameA, nameB)

        # 시간표 배치
        rows, gap_note = self.plan_pair(a, b, gap)
        if self_pair:
            rows, gap_note = [], ("같은 성분이 여러 제품에 들어 있는지 성분표에서 확인하세요. "
                                  "하루 합계가 상한을 넘지 않게 제품 수를 조정하는 것이 우선입니다.")
        label = ("%s·%s" % (nameSubj, CTX_LABEL[ctx])) if ctx in CTX_LABEL else (
            "%s 중복" % nameSubj if self_pair else "%s·%s" % (nameA, nameB))
        return {
            "slug": slug, "a": a, "b": b, "nameA": nameA, "nameB": nameB,
            "label": label, "selfPair": self_pair,
            "subj": subj, "ctx": ctx if ctx in CTX_LABEL else None,
            "heading": heading,
            "verdict": verdict, "short": short, "conclusion": conclusion,
            "reason": reason, "fix": fix, "detailTitle": detail_title,
            "gapMin": gap, "rows": rows, "gapNote": gap_note,
            "kind": src["kind"], "order": 0 if verdict == "check" else 1 if verdict == "gap" else 2,
            "url": ROOT + "combo/%s.html" % slug,
        }

    def plan_pair(self, a, b, gap):
        # 음식·상황 항목이 있으면 성분 하나만 시간표에 넣고, 상황은 문장으로 안내한다.
        if a in CTX_LABEL or b in CTX_LABEL:
            subj, ctx = (a, b) if b in CTX_LABEL else (b, a)
            its = self.item_for(subj) or {}
            slot = self.slot_of(subj)
            t0 = SLOT_TIME[slot]
            food = "-" if subj in CTX_LABEL else (
                "식후 권장" if its.get("withFood") else "공복 권장(속쓰림 시 식후)")
            rows = [{"name": self.ing_name(subj), "slot": slot, "time": t0, "food": food}]
            label = CTX_LABEL[ctx]
            if gap:
                t1 = (minutes(t0) + gap) % 1440
                note = ("%s 복용과 %s 사이는 %s 이상 띄우세요. 예를 들어 %s에 복용했다면 "
                        "%s 이후가 됩니다." % (self.ing_name(subj), label, fmt_h(gap / 60),
                                              t0, "%02d:%02d" % (t1 // 60, t1 % 60)))
            elif ctx == "alcohol":
                note = ("음주 뒤에는 복용 시간을 앞당기지 말고, 필요하면 약사에게 복용량과 "
                        "시점을 확인하세요. 시간 간격만으로 안전이 보장되지 않습니다.")
            elif ctx == "empty_stomach":
                note = "공복 복용이 부담되면 식후로 옮길 수 있어요. 제품 설명서가 우선입니다."
            elif ctx in ("meal", "high_fat"):
                note = "식사와 함께 먹는 편이 흡수에 도움이 될 수 있어요."
            else:
                note = ("복용 시간은 제품 설명서를 따르고, %s과 가까운 시간대는 피하세요." % label)
            return rows, note

        sa = self.slot_of(a)
        ta = SLOT_TIME[sa]
        sb = self.slot_of(b)
        need_food_b = bool(self.item_for(b) and self.item_for(b).get("withFood"))
        order = [sb] + [s for s in ["morning", "lunch", "dinner", "bed", "emptyAM"] if s != sb]
        chosen_b = sb
        if gap:
            for s in order:
                if s == "emptyAM" and need_food_b:
                    continue
                if gap_hours(ta, SLOT_TIME[s]) * 60 >= gap:
                    chosen_b = s
                    break
            else:
                chosen_b = "bed" if sb != "bed" else "morning"
        tb = SLOT_TIME[chosen_b]
        def food_txt(iid, with_food):
            if iid in CTX_LABEL:
                return "-"
            return "식후 권장" if with_food else "공복 권장(속쓰림 시 식후)"

        rows = [
            {"name": self.ing_name(a), "slot": sa, "time": ta,
             "food": food_txt(a, bool((self.item_for(a) or {}).get("withFood")))},
            {"name": self.ing_name(b), "slot": chosen_b, "time": tb,
             "food": food_txt(b, need_food_b)},
        ]
        note = ""
        if gap:
            h = gap_hours(ta, tb)
            if h * 60 >= gap:
                note = ("두 성분 사이 간격은 약 %s입니다(권장 %s 이상)." % (fmt_h(h), fmt_h(gap / 60)))
            else:
                note = ("하루 시간대 안에서 %s 간격을 확보하기 어려울 수 있어요. "
                        "복용 시간을 직접 조정하거나 약사에게 문의하세요." % fmt_h(gap / 60))
        else:
            note = "두 성분 모두 같은 식사 시간대에 함께 챙겨도 괜찮은 조합으로 안내돼요."
        return rows, note

    # ── 공통 HTML ──────────────────────────────────────────────
    def sources_for(self, iid):
        if iid in FOODISH:
            return []   # 음주·카페인 같은 상황 항목은 영양소 출처를 달지 않는다
        out = []
        ods = self.ev["ods"].get(iid)
        if ods:
            out.append((ods[0] + " — NIH ODS 사실표(소비자용)", ods[1]))
        if iid in self.ev["medicine"]:
            out.append(("식약처 의약품안전나라 — %s 허가사항·DUR" % self.ev["medicine"][iid],
                        self.ev["refs"]["nedrug"]["url"]))
        elif iid in self.ings:
            out.append(("식약처 식품안전나라 — 건강기능식품 원료 정보", self.ev["refs"]["foodsafe"]["url"]))
        if not ods:
            if iid not in self.ev["medicine"]:
                out.append(("NIH ODS — 영양소 자료 목록", self.ev["refs"]["odsList"]["url"]))
        return out

    def head(self, title, desc, canonical, depth, extra_ld=None):
        up = "../" * depth
        ld = ""
        if extra_ld:
            ld = ('<script type="application/ld+json">\n' + json.dumps(extra_ld, ensure_ascii=False) + "\n</script>\n")
        return f"""<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{esc(title)}</title>
<meta name="description" content="{esc(desc)}">
<meta name="robots" content="index, follow, max-image-preview:large">
<meta name="author" content="약체크 MEDCHECK">
<meta name="theme-color" content="#F5F8FC">
<link rel="canonical" href="{canonical}">
<link rel="alternate" hreflang="ko" href="{canonical}">
<link rel="alternate" hreflang="x-default" href="{canonical}">
<meta property="og:type" content="article">
<meta property="og:title" content="{esc(title)}">
<meta property="og:description" content="{esc(desc)}">
<meta property="og:url" content="{canonical}">
<meta property="og:site_name" content="약체크 MEDCHECK">
<meta property="og:image" content="{ROOT}og.png">
<meta property="og:locale" content="ko_KR">
<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-1228559005793652" crossorigin="anonymous"></script>
<link rel="stylesheet" href="{up}medcheck/static.css?v=2.0.0">
{ld}</head>
<body>
<header class="bar"><div class="bar-in">
  <a class="brand" href="{up}medcheck/"><span class="pill">💊</span> 약체크 <small>MEDCHECK</small></a>
  <nav class="nav">
    <a href="{up}medcheck/guide.html">가이드</a>
    <a href="{up}medcheck/">내 조합 확인</a>
  </nav>
</div></header>
<main class="page">
"""

    def foot(self, up, crumbs):
        trail = " › ".join(
            ['<a href="%smedcheck/">약체크</a>' % up,
             '<a href="%smedcheck/guide.html">가이드</a>' % up] + crumbs)
        return f"""</main>
<footer class="foot">
  <p class="disclaim"><b>참고용 정보입니다.</b> 약체크는 진단·처방·복약 지시를 대신하지 않습니다. 복용 중인 처방약은 임의로 중단하거나 용량을 바꾸지 말고 약사·의사와 상담하세요. 공개 자료에서 상호작용이 확인되지 않았다는 것은 안전을 보장한다는 뜻이 아닙니다.</p>
  <p class="src">근거 자료: <a href="https://nedrug.mfds.go.kr/" target="_blank" rel="noopener">식약처 의약품안전나라</a> · <a href="https://www.foodsafetykorea.go.kr/" target="_blank" rel="noopener">식약처 식품안전나라</a> · <a href="https://ods.od.nih.gov/factsheets/list-all/" target="_blank" rel="noopener">NIH ODS</a> · 최종 검토일 {REVIEWED}</p>
  <p class="src">만든 사람: 하상욱(@sw391011-png) · 개인이 무료로 운영합니다 · <a href="{up}privacy.html">개인정보 처리방침</a> · <a href="{up}about.html">사이트 소개</a> · <a href="{up}terms.html">이용약관</a> · <a href="{up}contact.html">문의</a></p>
  <p class="crumb">{trail}</p>
</footer>
</body>
</html>
"""

    def cta(self, up, items):
        q = "?items=" + ",".join(items)
        return (f'<a class="cta" href="{ROOT}{q}">내 조합 전체 확인하기 (무료, 가입 없음) →</a>')

    def disclaimer_box(self):
        return ('<div class="notice"><b>같이 먹어도 안전하다는 뜻이 아닙니다.</b> '
                '이 페이지는 공개 자료에서 확인된 항목과 주의할 점을 정리한 참고 자료입니다. '
                '개인의 질환·신장·간 기능, 복용 중인 처방약에 따라 판단이 달라지므로 '
                '최종 결정은 약사·의사와 상담하세요.</div>')

    # ── 조합 페이지 ────────────────────────────────────────────
    def write_combo(self, c):
        up = "../../"
        title = f'{c["heading"]} {c["short"]}'
        if c.get("selfPair"):
            title = c["heading"]
        if len(title) > 82:
            title = f'{c["heading"]} {c["short"]}'[:80].rstrip() + "…"
        desc = (f'{c["nameA"]}와(과) {c["nameB"]}을 함께 먹을 때 확인할 점. {c["short"]}. '
                f'복용 시간표와 근거 출처(식약처·NIH ODS), 최종 검토일 {REVIEWED}을 함께 표시합니다.')
        jA = josa(c["nameA"], "과", "와")
        jB = josa(c["nameB"], "을", "를")
        faq = [
            (f'{c["nameA"]}{jA} {c["nameB"]}{jB} 같이 먹어도 되나요?',
             f'{c["conclusion"]} {c["reason"]}'.strip()),
        ]
        if c["gapMin"]:
            faq.append((f'두 성분의 복용 간격은 얼마나 두어야 하나요?',
                        f'이 조합은 {fmt_h(c["gapMin"] / 60)} 정도 간격이 안내됩니다. '
                        f'{c["fix"]} 제품 설명서와 처방을 우선 확인하세요.'))
        faq.append(("이 정보의 근거는 무엇인가요?",
                    f'식약처 의약품안전나라·식품안전나라의 공개 정보와 NIH Office of Dietary Supplements 자료를 대조해 정리했고, '
                    f'최종 검토일은 {REVIEWED}입니다. 제품별 함량과 개인 상태를 반영하지는 못합니다.'))
        ld = {
            "@context": "https://schema.org",
            "@graph": [
                {"@type": "MedicalWebPage", "@id": c["url"] + "#page", "url": c["url"],
                 "name": title, "description": desc, "inLanguage": "ko",
                 "datePublished": REVIEWED, "dateModified": REVIEWED, "lastReviewed": REVIEWED,
                 "publisher": {"@type": "Organization", "name": "약체크 MEDCHECK", "url": ROOT},
                 "isPartOf": {"@type": "WebSite", "name": "약체크 MEDCHECK", "url": ROOT},
                 "about": [{"@type": "DietarySupplement", "name": c["nameA"]},
                           {"@type": "DietarySupplement", "name": c["nameB"]}],
                 "citation": [{"@type": "CreativeWork", "name": lbl, "url": u}
                              for lbl, u in (self.sources_for(c["a"]) + self.sources_for(c["b"]))]},
                {"@type": "FAQPage", "@id": c["url"] + "#faq",
                 "mainEntity": [{"@type": "Question", "name": q,
                                 "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in faq]},
                {"@type": "BreadcrumbList", "itemListElement": [
                    {"@type": "ListItem", "position": 1, "name": "약체크", "item": ROOT},
                    {"@type": "ListItem", "position": 2, "name": "가이드", "item": ROOT + "guide.html"},
                    {"@type": "ListItem", "position": 3, "name": f'{c["nameA"]}·{c["nameB"]}',
                     "item": c["url"]}]},
            ],
        }
        rows = "".join(
            f'<tr><td><b>{esc(r["name"])}</b></td><td>{esc(r["time"])}</td>'
            f'<td>{esc(SLOT_KO[r["slot"]])}</td><td>{esc(r["food"])}</td></tr>' for r in c["rows"])
        if c["rows"]:            table = ('<div class="tbl-wrap"><table class="tbl"><thead><tr><th>성분</th>'
                     '<th>시간</th><th>시간대</th><th>식전·식후</th></tr></thead>'
                     f'<tbody>{rows}</tbody></table></div>')
        else:
            table = '<p class="notice">이 페이지는 같은 성분이 두 제품에 겹치는 경우를 다룹니다. 시간표 대신 제품 성분표의 합계를 확인하세요.</p>'
        src = ""
        seen = set()
        for iid in (c["a"], c["b"]):
            for lbl, u in self.sources_for(iid):
                if (lbl, u) in seen:
                    continue
                seen.add((lbl, u))
                src += f'<li><a href="{esc(u)}" target="_blank" rel="noopener">{esc(lbl)}</a></li>'

        rel = []
        for iid in (c["a"], c["b"]):
            if iid in self.items:
                rel.append((f'{self.ing_name(iid)} 복용 가이드',
                            ROOT + "ingredient/%s.html" % iid))
        others = [x for x in self.combos if x["slug"] != c["slug"] and
                  {x["a"], x["b"]} & {c["a"], c["b"]}][:6]
        rel_html = "".join(f'<li><a href="{esc(u)}">{esc(t)}</a></li>' for t, u in rel)
        rel_html += "".join(
            f'<li><a href="{x["url"]}">{esc(x["label"])} — {esc(x["short"])}</a></li>'
            for x in others)
        pre = []
        for iid in (c["a"], c["b"]):
            it = self.item_for(iid)
            if it and it["id"] not in pre:
                pre.append(it["id"])
        faq_html = "".join(
            f'<details><summary>{esc(q)}</summary><p>{esc(a)}</p></details>' for q, a in faq)

        body = f"""<article>
<nav class="crumb"><a href="{ROOT}">약체크</a> › <a href="{ROOT}guide.html">가이드</a> › 조합</nav>
<h1>{esc(c["heading"])}<span class="sub">{esc(c["short"])}</span></h1>
<p class="lead">결론부터: {esc(c["conclusion"])}</p>
<div class="verdict v-{c["verdict"]}"><b>확인 결과</b><span>{esc(c["short"])}</span></div>
{self.disclaimer_box()}
<h2>왜 그런가요?</h2>
<p>{esc(c["reason"] or "공개 자료에서 특별한 상호작용이 확인되지 않은 조합입니다. 제품별 함량과 개인 상태에 따라 달라질 수 있어요.")}</p>
{f'<p class="fix">✔ {esc(c["fix"])}</p>' if c["fix"] else ''}
<h2>추천 시간표 (참고용)</h2>
<div class="tbl-wrap">{table}</div>
<p class="hint">{esc(c["gapNote"])} 자동으로 만든 초안이며 실제 복용 지시가 아닙니다. 처방약 복용 시간은 처방을 따르세요.</p>
<h2>자주 묻는 질문</h2>
<div class="faq">{faq_html}</div>
<h2>근거·출처</h2>
<ul class="src-list">{src}</ul>
<p class="hint">최종 검토일 {REVIEWED} · 다음 검토 예정 {self.ev["nextReview"]}. 상한(UL)은 성인 기준 참고값이며, 제품 허가사항이 우선합니다.</p>
<h2>함께 볼 만한 페이지</h2>
<ul class="rel">{rel_html}</ul>
{self.cta(up, pre)}
<p class="hint small">이 앱은 개인이 만든 무료 참고 도구이며, 의료기관의 검토를 받은 자료가 아닙니다. 증상이 있거나 처방약을 복용 중이라면 약사·의사와 상담하세요.</p>
</article>
"""
        path = os.path.join(BASE, "combo", c["slug"] + ".html")
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, "w", encoding="utf-8") as f:
            f.write(no_index_no_ads(self.head(title, desc, c["url"], 2, ld)) + body +
                    self.foot(up, ['<span>%s·%s</span>' % (esc(c["nameA"]), esc(c["nameB"]))]))

    # ── 성분(제품) 페이지 ──────────────────────────────────────
    def write_ingredient(self, it):
        up = "../../"
        iid = it["id"]
        name = it["name"]["ko"]
        url = ROOT + "ingredient/%s.html" % iid
        cat = CAT_KO.get(it.get("cat"), "건강기능식품")
        slot = it["slots"][0] if it.get("slots") else ("morning" if it.get("withFood") else "emptyAM")
        when = f'{SLOT_KO[slot]} {SLOT_TIME[slot]} 무렵'
        food = "식후" if it.get("withFood") else "공복 가능(속쓰림이 있으면 식후)"
        ings = []
        ul_lines = []
        for g in it["ingredients"]:
            gid = g["id"]
            gname = self.ing_name(gid)
            unit = (self.ings.get(gid) or {}).get("unit") or ""
            ul = (self.ings.get(gid) or {}).get("ul")
            amt = g.get("amt")
            amt_txt = f'{amt:,.0f}'.replace(",", ",") + (" " + unit if unit else "") if isinstance(amt, (int, float)) else "미확인"
            ings.append(f'<li><b>{esc(gname)}</b> {esc(amt_txt)}' +
                        (f' <span class="muted">(성인 1일 상한 {ul:,} {esc(unit)})</span>' if ul else '') + '</li>')
            if ul:
                ul_lines.append((gname, ul, unit))
        cautions = [esc(x["ko"]) for x in it.get("cautions", [])
                    if not re.search(r"초안|draft|검토가 필요|검증하지 않았|est가 true", x["ko"])]
        caut_html = "".join(f"<li>{x}</li>" for x in cautions)
        combos = [x for x in self.combos if iid in self.ing2item.get(x["a"], []) + self.ing2item.get(x["b"], [])
                  or x["a"] == iid or x["b"] == iid]
        combos = sorted(combos, key=lambda x: x["order"])[:14]
        comb_html = "".join(
            f'<li><a href="{x["url"]}">{esc(x["label"])} — {esc(x["short"])}</a></li>'
            for x in combos)
        jn = josa(name, "은", "는")
        faq = [
            (f'{name} 복용 시간, 언제가 좋을까요?',
             f'일반적으로 {SLOT_KO[slot]} 무렵({SLOT_TIME[slot]})이 안내됩니다. '
             f'{"식사와 함께 먹는 편이 좋습니다." if it.get("withFood") else "공복 복용이 가능하지만 속쓰림이 있으면 식후로 옮길 수 있습니다."} '
             '제품 설명서의 복용 방법이 우선입니다.'),
            (f'{name}의 1일 상한은 얼마인가요?',
             (" , ".join(f"{n} {u:,} {un}" for n, u, un in ul_lines) + " (성인 기준)입니다. 여러 제품을 함께 먹으면 합계를 확인하세요."
              if ul_lines else "이 제품의 주요 성분에는 별도 상한이 설정되지 않은 경우가 많지만, 과량 섭취나 병용 위험은 남아 있습니다.")),
            (f'{name} 복용 시 피해야 할 조합이 있나요?',
             "아래 '함께 먹을 때 확인할 조합'을 참고하세요. 처방약(와파린·갑상선약·혈압약 등)을 복용 중이라면 추가 전에 약사·의사와 상담하세요."),
        ]
        ld = {
            "@context": "https://schema.org",
            "@graph": [
                {"@type": "MedicalWebPage", "@id": url + "#page", "url": url,
                 "name": f"{name} 복용 가이드 — 시간·상한·주의 조합", "inLanguage": "ko",
                 "datePublished": REVIEWED, "dateModified": REVIEWED, "lastReviewed": REVIEWED,
                 "publisher": {"@type": "Organization", "name": "약체크 MEDCHECK", "url": ROOT},
                 "about": {"@type": "DietarySupplement", "name": name},
                 "citation": [{"@type": "CreativeWork", "name": lbl, "url": u}
                              for lbl, u in self.sources_for(iid)]},
                {"@type": "FAQPage", "@id": url + "#faq", "mainEntity": [
                    {"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}}
                    for q, a in faq]},
                {"@type": "BreadcrumbList", "itemListElement": [
                    {"@type": "ListItem", "position": 1, "name": "약체크", "item": ROOT},
                    {"@type": "ListItem", "position": 2, "name": "가이드", "item": ROOT + "guide.html"},
                    {"@type": "ListItem", "position": 3, "name": name, "item": url}]},
            ],
        }
        src = "".join(f'<li><a href="{esc(u)}" target="_blank" rel="noopener">{esc(l)}</a></li>'
                      for l, u in self.sources_for(iid))
        faq_html = "".join(
            f'<details><summary>{esc(q)}</summary><p>{esc(a)}</p></details>' for q, a in faq)
        title = f"{name} 복용 가이드 — 언제, 얼마나, 무엇과 떨어뜨려 먹을까"
        desc = (f'{name}({cat})의 복용 시간, 공복·식후, 성인 1일 상한과 주의 조합을 정리했습니다. '
                f'근거 출처와 최종 검토일 {REVIEWED} 표시.')
        body = f"""<article>
<nav class="crumb"><a href="{ROOT}">약체크</a> › <a href="{ROOT}guide.html">가이드</a> › 성분</nav>
<h1>{esc(name)} 복용 가이드<span class="sub">{esc(cat)}</span></h1>
<p class="lead">언제 먹으면 좋은지, 공복과 식후 중 무엇이 나은지, 1일 상한과 함께 먹을 때 확인할 조합을 정리했습니다.</p>
<div class="kv">
  <div><b>권장 시간대</b><span>{esc(when)}</span></div>
  <div><b>식전·식후</b><span>{esc(food)}</span></div>
  <div><b>1회 예시</b><span>{esc(it.get("dose", {}).get("ko", "제품 표시량 기준"))}</span></div>
</div>
{self.disclaimer_box()}
<h2>주요 성분</h2>
<ul class="plain">{''.join(ings)}</ul>
<h2>1일 상한과 주의사항</h2>
<ul class="plain">{caut_html or '<li>제품 표시사항과 설명서를 확인하세요.</li>'}</ul>
<p class="hint">상한(UL)은 성인 기준 참고값입니다. 임신·수유 중이거나 신장·간 질환이 있으면 기준이 달라질 수 있어 약사 상담이 필요합니다.</p>
<h2>함께 먹을 때 확인할 조합</h2>
<ul class="rel">{comb_html}</ul>
<h2>자주 묻는 질문</h2>
<div class="faq">{faq_html}</div>
<h2>근거·출처</h2>
<ul class="src-list">{src}</ul>
<p class="hint">최종 검토일 {REVIEWED} · 다음 검토 예정 {self.ev["nextReview"]}</p>
{self.cta(up, [iid])}
</article>
"""
        path = os.path.join(BASE, "ingredient", iid + ".html")
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, "w", encoding="utf-8") as f:
            # 성분 페이지도 검증 전까지 검색 색인·광고에서 뺀다(2026-12-21).
            f.write(no_index_no_ads(self.head(title, desc, url, 2, ld)) + body + self.foot(up, [f"<span>{esc(name)}</span>"]))

    # ── 상황 페이지 ────────────────────────────────────────────
    def write_situation(self, s):
        up = "../../"
        url = ROOT + "situation/%s.html" % s["slug"]
        sections = ""
        for i, sec in enumerate(s["sections"], 1):
            sections += f"<h2>{esc(sec['h'])}</h2>"
            for p in sec.get("p", []):
                sections += f"<p>{esc(p)}</p>"
            if sec.get("list"):
                sections += "<ul class='plain'>" + "".join(f"<li>{esc(x)}</li>" for x in sec["list"]) + "</ul>"
        rel = []
        for a, b in s.get("pairs", []):
            slug = "%s-%s" % (a.replace("_", "-"), b.replace("_", "-"))
            c = self.combo_by_slug.get(slug)
            if c:
                rel.append((f'{c["nameA"]}·{c["nameB"]} — {c["short"]}', c["url"]))
        rel_html = "".join(f'<li><a href="{u}">{esc(t)}</a></li>' for t, u in rel)
        faq = s.get("faq", [])
        ld = {
            "@context": "https://schema.org",
            "@graph": [
                {"@type": "MedicalWebPage", "@id": url + "#page", "url": url, "name": s["title"],
                 "description": s["desc"], "inLanguage": "ko", "datePublished": REVIEWED,
                 "dateModified": REVIEWED, "lastReviewed": REVIEWED,
                 "publisher": {"@type": "Organization", "name": "약체크 MEDCHECK", "url": ROOT}},
                {"@type": "FAQPage", "@id": url + "#faq", "mainEntity": [
                    {"@type": "Question", "name": f["q"],
                     "acceptedAnswer": {"@type": "Answer", "text": f["a"]}} for f in faq]},
                {"@type": "BreadcrumbList", "itemListElement": [
                    {"@type": "ListItem", "position": 1, "name": "약체크", "item": ROOT},
                    {"@type": "ListItem", "position": 2, "name": "가이드", "item": ROOT + "guide.html"},
                    {"@type": "ListItem", "position": 3, "name": s["title"], "item": url}]},
            ],
        }
        faq_html = "".join(f'<details><summary>{esc(f["q"])}</summary><p>{esc(f["a"])}</p></details>'
                           for f in faq)
        body = f"""<article>
<nav class="crumb"><a href="{ROOT}">약체크</a> › <a href="{ROOT}guide.html">가이드</a> › 상황</nav>
<h1>{esc(s["title"])}</h1>
<p class="lead">{esc(s["lead"])}</p>
{self.disclaimer_box()}
{sections}
<h2>함께 보면 좋은 조합</h2>
<ul class="rel">{rel_html}</ul>
<h2>자주 묻는 질문</h2>
<div class="faq">{faq_html}</div>
<h2>근거·출처</h2>
<ul class="src-list">
  <li><a href="https://nedrug.mfds.go.kr/" target="_blank" rel="noopener">식약처 의약품안전나라 — 허가사항·DUR 병용금기</a></li>
  <li><a href="https://www.foodsafetykorea.go.kr/" target="_blank" rel="noopener">식약처 식품안전나라 — 건강기능식품 정보</a></li>
  <li><a href="https://ods.od.nih.gov/factsheets/list-all/" target="_blank" rel="noopener">NIH ODS — 영양소 사실표</a></li>
</ul>
<p class="hint">최종 검토일 {REVIEWED} · 다음 검토 예정 {self.ev["nextReview"]}</p>
{self.cta(up, s.get("items", []))}
</article>
"""
        path = os.path.join(BASE, "situation", s["slug"] + ".html")
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, "w", encoding="utf-8") as f:
            f.write(self.head(s["title"], s["desc"], url, 2, ld) + body + self.foot(up, [f"<span>{esc(s['title'])}</span>"]))

    # ── 가이드 허브 ────────────────────────────────────────────
    def write_guide(self):
        up = "../"
        url = ROOT + "guide.html"
        by_verdict = {"check": [], "gap": [], "limit": [], "none": []}
        for c in self.combos:
            by_verdict[c["verdict"]].append(c)
        blocks = ""
        titles = {"check": "약사·의사 확인이 필요한 조합",
                  "gap": "복용 간격을 두는 편이 좋은 조합",
                  "limit": "같이 먹을 때 확인할 점이 있는 조합",
                  "none": "알려진 상호작용이 확인되지 않은 조합"}
        for k in ["check", "gap", "limit", "none"]:
            lst = sorted(by_verdict[k], key=lambda x: x["nameA"])
            if not lst:
                continue
            items = "".join(
                f'<li><a href="{c["url"]}"><b>{esc(c["label"])}</b>'
                f'<span>{esc(c["short"])}</span></a></li>' for c in lst)
            blocks += f'<h2>{titles[k]} <small>{len(lst)}개</small></h2><ul class="grid">{items}</ul>'
        ings = sorted(self.db["items"], key=lambda i: i["name"]["ko"])
        ing_items = "".join(
            f'<li><a href="{ROOT}ingredient/{i["id"]}.html"><b>{esc(i["name"]["ko"])}</b>'
            f'<span>{esc(CAT_KO.get(i.get("cat"), ""))}</span></a></li>' for i in ings)
        sit_items = "".join(
            f'<li><a href="{ROOT}situation/{s["slug"]}.html"><b>{esc(s["title"])}</b>'
            f'<span>{esc(s["desc"][:60])}…</span></a></li>' for s in self.situations)
        total = len(self.combos)
        ld = {"@context": "https://schema.org", "@type": "CollectionPage", "url": url,
              "name": "약체크 가이드 — 조합·성분·상황별 복용 안내", "inLanguage": "ko",
              "dateModified": REVIEWED,
              "publisher": {"@type": "Organization", "name": "약체크 MEDCHECK", "url": ROOT},
              "hasPart": [{"@type": "WebPage", "name": c["label"], "url": c["url"]}
                          for c in self.combos[:50]]}
        title = f"약체크 가이드 — 자주 먹는 조합 {total}개·성분 42종·상황별 복용 안내"
        desc = (f'철분·칼슘·마그네슘 등 자주 함께 먹는 조합 {total}개의 결론과 복용 간격, '
                f'성분 42종의 복용 시간·상한, 임신 준비·수험생·50대·숙취·감기약 상황 안내를 근거 출처와 함께 정리했습니다.')
        body = f"""<article>
<nav class="crumb"><a href="{ROOT}">약체크</a> › 가이드</nav>
<h1>약체크 가이드<span class="sub">조합 {total}개 · 성분 42종 · 상황 5종</span></h1>
<p class="lead">자주 함께 먹는 조합과 성분별 복용 요령을 공개 자료 기준으로 정리했습니다. 각 페이지에는 결론 한 줄, 이유, 추천 시간표, 근거 출처와 최종 검토일({REVIEWED})이 들어 있습니다.</p>
{self.disclaimer_box()}
<h2>상황별 안내</h2>
<ul class="grid">{sit_items}</ul>
{blocks}
<h2>성분·제품별 복용 가이드 <small>42종</small></h2>
<ul class="grid">{ing_items}</ul>
{self.cta("", ["multi"])}
</article>
"""
        with open(os.path.join(BASE, "guide.html"), "w", encoding="utf-8") as f:
            f.write(self.head(title, desc, url, 1, ld) + body + self.foot(up, ["<span>가이드</span>"]))

    def write_evidence_js(self):
        """앱이 쓰는 근거 출처 맵(성분 id -> [{label,url}])."""
        data = {"reviewedAt": self.ev["reviewedAt"], "nextReview": self.ev["nextReview"],
                "listUrl": self.ev["refs"]["odsList"]["url"], "ingredient": {}}
        ids = list(self.db["ingredients"].keys()) + [i["id"] for i in self.db["items"]]
        for iid in ids:
            if iid in FOODISH:
                continue
            links = []
            for lbl, u in self.sources_for(iid):
                en = lbl
                if "NIH ODS" in lbl:
                    nm = lbl.split(" — ")[0]
                    en = nm + " — NIH ODS fact sheet (consumer)"
                elif "의약품안전나라" in lbl:
                    en = "MFDS DUR — " + self.ev["medicine"].get(iid, iid) + " labeling and interaction data"
                elif "식품안전나라" in lbl:
                    en = "MFDS Food Safety Korea — health functional food ingredient information"
                elif "자료 목록" in lbl:
                    en = "NIH ODS — list of nutrient fact sheets"
                links.append({"label": lbl, "labelEn": en, "url": u})
            if links:
                data["ingredient"][iid] = links
        out = ("/* 자동 생성: medcheck/tools/build_static.py → evidence.json */\n"
               "window.MEDCHECK_EVIDENCE = " + json.dumps(data, ensure_ascii=False) + ";\n")
        with open(os.path.join(BASE, "evidence.js"), "w", encoding="utf-8") as f:
            f.write(out)

    # ── 사이트맵 ──────────────────────────────────────────────
    def write_sitemap(self):
        urls = [ROOT, ROOT + "guide.html"]
        # 조합 페이지(combo/)는 noindex 라 사이트맵에 넣지 않는다(2026-12-21, 애드센스 품질 정리)
        # 성분 페이지(ingredient/)도 noindex 라 사이트맵에서 뺀다(2026-12-21).
        urls += [ROOT + "situation/%s.html" % s["slug"] for s in self.situations]
        body = ['<?xml version="1.0" encoding="UTF-8"?>',
                '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
        for u in urls:
            pri = "1.0" if u == ROOT else "0.8" if u.endswith("guide.html") else "0.7"
            body.append(f"  <url><loc>{u}</loc><lastmod>{REVIEWED}</lastmod>"
                        f"<changefreq>monthly</changefreq><priority>{pri}</priority></url>")
        body.append("</urlset>")
        with open(os.path.join(BASE, "sitemap.xml"), "w", encoding="utf-8") as f:
            f.write("\n".join(body) + "\n")
        return len(urls)

    def write_static_css(self):
        css = """/* 약체크 정적 가이드 페이지 — 결과 화면 안에는 광고를 넣지 않습니다(정적 안내 페이지 하단에만 배치) */
:root{--bg:#F5F8FC;--surface:#fff;--ink:#122033;--muted:#5A6B80;--line:#E3EBF5;--primary:#0D9488;--primary-2:#1D6FF2;--warn:#B45309;--danger:#B91C1C}
*{box-sizing:border-box}
html,body{margin:0}
body{background:var(--bg);color:var(--ink);font:16px/1.75 'Inter','Apple SD Gothic Neo','Malgun Gothic',system-ui,sans-serif;-webkit-text-size-adjust:100%}
a{color:#0B6E66;text-decoration:none}
a:hover{text-decoration:underline}
.bar{background:#fff;border-bottom:1px solid var(--line);position:sticky;top:0;z-index:5}
.bar-in{max-width:820px;margin:0 auto;padding:12px 18px;display:flex;align-items:center;justify-content:space-between;gap:12px}
.brand{font-weight:800;font-size:1.05rem;color:var(--ink);display:flex;align-items:center;gap:8px}
.brand .pill{background:var(--primary);border-radius:9px;padding:2px 6px}
.brand small{color:var(--muted);font-weight:700;font-size:.7rem;letter-spacing:.06em}
.nav{display:flex;gap:14px;font-weight:700;font-size:.9rem}
.page{max-width:820px;margin:0 auto;padding:22px 18px 60px}
.crumb{font-size:.82rem;color:var(--muted);margin-bottom:10px}
h1{font-size:1.72rem;line-height:1.32;letter-spacing:-.02em;margin:6px 0 14px}
h1 .sub{display:block;font-size:.95rem;color:var(--primary);font-weight:800;margin-top:8px}
h2{font-size:1.16rem;margin:34px 0 10px;padding-bottom:8px;border-bottom:1px solid var(--line)}
h2 small{font-weight:700;color:var(--muted);font-size:.8rem;margin-left:6px}
p{margin:10px 0}
.lead{font-size:1.02rem;background:#fff;border:1px solid var(--line);border-radius:14px;padding:14px 16px}
.verdict{display:flex;gap:10px;align-items:center;margin:14px 0;padding:12px 16px;border-radius:12px;background:#EAF6F4;border:1px solid #CBE9E4;font-weight:800}
.verdict b{font-size:.8rem;text-transform:uppercase;letter-spacing:.04em;color:var(--primary)}
.verdict.v-check{background:#FDECEC;border-color:#F6C9C9;color:#8A1C1C}
.verdict.v-gap{background:#FFF4E5;border-color:#F6DDB6;color:#7A4A05}
.verdict.v-limit{background:#FFF8E1;border-color:#F2E3AC;color:#6B5300}
.notice{margin:18px 0;padding:14px 16px;border-radius:12px;background:#FFF8E7;border:1px solid #F0DDB0;color:#5B4708;font-size:.94rem}
.tbl-wrap{overflow-x:auto}
.tbl{width:100%;border-collapse:collapse;background:#fff;border:1px solid var(--line);border-radius:12px;overflow:hidden;font-size:.94rem}
.tbl th,.tbl td{padding:10px 12px;border-bottom:1px solid var(--line);text-align:left}
.tbl th{background:#F8FBFE;font-size:.82rem;color:var(--muted)}
.tbl tr:last-child td{border-bottom:0}
.fix{margin:10px 0;padding:10px 14px;background:#F0F7FF;border-left:4px solid var(--primary-2);border-radius:8px}
.kv{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;margin:14px 0}
.kv div{background:#fff;border:1px solid var(--line);border-radius:12px;padding:12px 14px}
.kv b{display:block;font-size:.78rem;color:var(--muted);margin-bottom:4px}
.plain{margin:10px 0;padding-left:20px}
.plain li{margin:6px 0}
.src-list{margin:10px 0;padding-left:20px;font-size:.92rem}
.src-list li{margin:5px 0}
.hint{color:var(--muted);font-size:.88rem}
.hint.small{font-size:.8rem}
.muted{color:var(--muted);font-weight:400}
.rel{list-style:none;margin:10px 0;padding:0;display:grid;gap:8px}
.rel li a{display:block;background:#fff;border:1px solid var(--line);border-radius:12px;padding:11px 14px;font-weight:600}
.rel li a:hover{border-color:var(--primary)}
.grid{list-style:none;margin:10px 0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:8px}
.grid li a{display:block;background:#fff;border:1px solid var(--line);border-radius:12px;padding:11px 14px}
.grid li a b{display:block;font-size:.95rem}
.grid li a span{display:block;font-size:.8rem;color:var(--muted);margin-top:2px}
.cta{display:block;margin:26px 0 10px;text-align:center;background:linear-gradient(135deg,var(--primary),var(--primary-2));color:#fff;font-weight:800;padding:16px;border-radius:14px;font-size:1rem}
.cta:hover{text-decoration:none;filter:brightness(1.03)}
.faq{margin:10px 0}
.faq details{background:#fff;border:1px solid var(--line);border-radius:12px;padding:12px 14px;margin:8px 0}
.faq summary{font-weight:700;cursor:pointer}
.foot{max-width:820px;margin:0 auto;padding:24px 18px 50px;border-top:1px solid var(--line);color:var(--muted);font-size:.84rem}
.foot .disclaim{color:#5B4708;background:#FFF8E7;border:1px solid #F0DDB0;border-radius:12px;padding:12px 14px}
.foot .crumb{margin-top:10px}
@media (max-width:560px){h1{font-size:1.42rem}.page{padding:16px 14px 40px}}
@media print{.bar,.nav,.cta,.foot{display:none}}
"""
        with open(os.path.join(BASE, "static.css"), "w", encoding="utf-8") as f:
            f.write(css)

    def run(self):
        global REVIEWED
        REVIEWED = self.ev["reviewedAt"]
        for c in self.combos:
            self.write_combo(c)
        for it in self.db["items"]:
            self.write_ingredient(it)
        for s in self.situations:
            self.write_situation(s)
        self.write_guide()
        self.write_static_css()
        self.write_evidence_js()
        n = self.write_sitemap()
        print(f"combo={len(self.combos)} ingredient={len(self.db['items'])} "
              f"situation={len(self.situations)} sitemap_urls={n}")


if __name__ == "__main__":
    Site().run()
