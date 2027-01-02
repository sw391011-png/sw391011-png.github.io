"""Regression tests: python rankingking/tools/test_price_claims.py."""
import unittest
from datetime import date, datetime, timedelta
from collections import Counter
import build_drops as drops
import build_monthly as monthly


D = date(2027, 1, 15)


class FakePath:
    def __init__(self, exists=False, path=""):
        self.present, self.path = exists, path

    def __truediv__(self, path):
        return FakePath(self.present, self.path + "/" + str(path))

    def exists(self):
        return self.present


class FakeBuild:
    BASE = "https://example.test/"
    SITE = "랭킹킹"
    ITEM_MADE = []
    COMPARE_DIR = "compare"
    YEAREND_PATH = "yearend/2026.html"

    def __init__(self, now=D):
        self.now = now
        self.malls = {}
        self.history = {}
        self.LAST_MOD = {}
        self.OUTPUT = {}
        self.pages = {}
        self.ROOT = FakePath()

    @property
    def MALLS(self):
        return self.malls

    def add(self, mall, pid, price, obs, *, day=D, name=None, ranked=True, **kw):
        m = self.malls.setdefault(mall, {"label": mall, "products": {},
            "tabs": {"all": {"label": "전체", "items": []}},
            "meta": {"updatedAt": str(day) + "T08:00:00+09:00"}})
        m["products"][pid] = {"name": name or pid, "price": price, "priceText": str(price), **kw}
        self.history[mall, pid] = [(str(d), v) for d, v in obs]
        if ranked:
            m["tabs"]["all"]["items"].append({"id": pid, "rank": len(m["tabs"]["all"]["items"]) + 1})

    def kst_now(self):
        return datetime.combine(self.now, datetime.min.time(), drops.KST)

    def data(self, key):
        return self.malls[key]

    def num(self, v):
        return int(v or 0)

    def price_obs(self, key, pid):
        return self.history.get((key, pid), [])

    def site_url(self, path):
        return self.BASE + path

    def app_url(self, mall, tab, pid):
        return self.BASE + str(pid)

    def link(self, path, label):
        return f'<a href="{path}">{label}</a>'

    def source(self, url, label):
        return self.link(url, label)

    def page(self, path, title, desc, content, **kw):
        self.pages[path] = (title, desc, content, kw)

    def thumb_html(self, *a, **kw):
        return ""

    def mall_badge(self, key):
        return "🛒"

    def website_ref(self):
        return {"@id": self.BASE}

    def ld_json(self, x):
        return x

    def product_node(self, p, canonical):
        return {"name": p["name"], "url": canonical}

    def drop_card(self, i, r, pages):
        return "<li>" + r["name"] + "</li>"

    def weekly_row(self, r, n):
        return "<li>" + r["name"] + "</li>"


def pair(old=1000, new=800, day=D):
    return [(day - timedelta(days=1), old), (day, new)]


class DailyClaimsTests(unittest.TestCase):
    def test_today_and_no_false_option_or_fx(self):
        bs = FakeBuild()
        bs.add("kurly", "good", 800, pair())
        bs.add("kurly", "blueberry", 5990, pair(10990, 5990), name="칠레산 생 블루베리 2종 (택1)")
        bs.add("amazonjp", "anker", 61733, pair(64500, 61733), foreignPrice=7490, currency="JPY")
        bs.add("domestic", "fx-other", 800, pair(), currency="USD")
        bs.add("domestic", "range", 800, pair(), priceText="800원~1,000원")
        bs.add("domestic", "color", 800, pair(), name="패딩_5 COLOR")
        bs.add("domestic", "fixed", 800, pair(), name="선물 6종 세트")
        bs.add("domestic", "variant", 800, pair(), name="[여름 or 기모 원단 선택] 바지")
        bs.add("domestic", "sold", 800, pair(), flags=["품절"])
        bs.add("domestic", "unranked", 800, pair(), ranked=False)
        picked, count, last, total = drops.collect(bs)
        self.assertEqual({r["id"] for r in picked}, {"good", "fixed"})
        self.assertEqual(total, 2)
        self.assertEqual(count, Counter(kurly=1, domestic=1))
        self.assertEqual(last, D.isoformat())

    def test_stale_drop_not_reported_when_fresh_unchanged(self):
        bs = FakeBuild()
        prev = D - timedelta(days=1)
        bs.add("kurly", "stale", 800, pair(day=prev), day=prev)
        bs.add("daiso", "steady", 1000, pair(1000, 1000))
        self.assertEqual(drops.collect(bs), ([], Counter(), D.isoformat(), 0))
        self.assertEqual(drops.build(bs), [])
        html = bs.pages[drops.PATH][2]
        self.assertIn("비교 조건을 모두 충족한 상품이 없어요", html)
        self.assertNotIn("stale", html)
        self.assertTrue(bs.pages[drops.PATH][3]["noindex"])

    def test_no_fresh_data_is_not_no_discounts(self):
        bs = FakeBuild()
        prev = D - timedelta(days=1)
        bs.add("kurly", "old", 800, pair(day=prev), day=prev)
        self.assertEqual(drops.build(bs), [])
        title, _, html, kw = bs.pages[drops.PATH]
        self.assertIn("1월 15일", title)
        self.assertIn("자료를 아직 확인하지 못했어요", html)
        self.assertIn("1월 14일", html)
        self.assertNotIn("조건을 모두 충족한 상품이 없어요", html)
        self.assertTrue(kw["noindex"])

    def test_date_and_price_must_match_and_consecutive(self):
        bs = FakeBuild()
        bs.add("kurly", "mismatch", 790, pair())
        bs.add("kurly", "gap", 800, [(D - timedelta(days=2), 1000), (D, 800)])
        bs.add("kurly", "future", 800, [(D, 1000), (D + timedelta(days=1), 800)])
        bs.add("kurly", "duplicate", 800, [(D, 1000), (D, 800)])
        bs.add("kurly", "too-big", 400, pair(1000, 400))
        bs.add("kurly", "too-small", 950, pair(1000, 950))
        bs.add("kurly", "too-low-percent", 9800, pair(10000, 9800))
        self.assertEqual(drops.collect(bs)[0], [])

    def test_five_real_items_and_exact_date(self):
        bs = FakeBuild()
        for i in range(5):
            bs.add("daiso", f"item{i}", 800, pair())
        self.assertEqual(drops.build(bs), [drops.PATH])
        title, _, html, kw = bs.pages[drops.PATH]
        self.assertNotIn("오늘", title)
        self.assertIn('datetime="2027-01-15"', html)
        self.assertEqual(html.count('class="drops-item"'), 5)
        self.assertFalse(kw["noindex"])
        self.assertEqual(kw["jsonld"]["@graph"][-1]["numberOfItems"], 5)

    def test_kst_date(self):
        self.assertEqual(drops.source_day({"meta": {"updatedAt": "2027-01-14T23:30:00Z"}}), D)
        self.assertIsNone(drops.source_day({"meta": {"updatedAt": "bad"}}))


class MonthlyClaimsTests(unittest.TestCase):
    FIRST, LAST = date(2027, 1, 1), date(2027, 1, 31)

    def test_dates_are_observed_not_calendar_span(self):
        bs = FakeBuild()
        bs.add("daiso", "a", 800, [(self.FIRST, 1000), (D, 800)])
        bs.add("daiso", "b", 1000, [(self.FIRST, 1000), (D, 1000)])
        bs.add("amazonus", "fx", 800, [(self.FIRST, 1000), (D, 800)], currency="USD")
        bs.add("kurly", "opt", 800, [(self.FIRST, 1000), (D, 800)], name="2종 택1")
        bs.add("daiso", "unranked", 800, [(self.FIRST, 1000), (D, 800)], ranked=False)
        bs.add("daiso", "mismatch", 700, [(self.FIRST, 1000), (D, 800)])
        ch = monthly.collect_month(bs, self.FIRST, self.LAST, D)
        self.assertEqual(ch["dates"], ["2027-01-01", "2027-01-15"])
        self.assertEqual(ch["tracked"], 2)
        self.assertEqual(ch["changed"], 1)
        self.assertEqual([r["id"] for r in ch["drops"]], ["a"])
        path, indexed, days = monthly.render_month(bs, self.FIRST, self.LAST, D)
        self.assertEqual(days, 2)
        self.assertFalse(indexed)
        self.assertIn("2027-01-01 ~ 2027-01-15", bs.pages[path][2])
        self.assertNotIn('href="#rises"', bs.pages[path][2])

    def test_eight_distinct_dates_even_if_no_change(self):
        bs = FakeBuild()
        obs = [(D - timedelta(days=i), 1000) for i in reversed(range(8))]
        bs.add("daiso", "steady", 1000, obs)
        path, indexed, days = monthly.render_month(bs, self.FIRST, self.LAST, D)
        self.assertEqual(days, 8)
        self.assertTrue(indexed)
        self.assertFalse(bs.pages[path][3]["noindex"])

    def test_existing_month_failure_overwrites_with_noindex_placeholder(self):
        bs = FakeBuild()
        bs.ROOT = FakePath(True)
        path, indexed, days = monthly.render_month(bs, self.FIRST, self.LAST, D)
        self.assertFalse(indexed)
        self.assertEqual(days, 0)
        self.assertTrue(bs.pages[path][3]["noindex"])
        self.assertIn("자료 확인 중", bs.pages[path][0])
        fresh = FakeBuild()
        self.assertIsNone(monthly.render_month(fresh, self.FIRST, self.LAST, D))


if __name__ == "__main__":
    unittest.main()
