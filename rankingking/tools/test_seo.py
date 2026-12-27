"""Read-only generated landing verification: python rankingking/tools/test_seo.py."""
from pathlib import Path
from html import unescape
import json
import re
from xml.etree import ElementTree as ET
import unittest

ROOT = Path(__file__).resolve().parents[1]
BASE = "https://sw391011-png.github.io/rankingking/"
NS = "{http://www.sitemaps.org/schemas/sitemap/0.9}"
HUB_URLS = [x.text for x in ET.parse(ROOT / "sitemap.xml").iter(NS+"loc")]
DETAIL_URLS = [x.text for x in ET.parse(ROOT / "sitemap-items.xml").iter(NS+"loc")]
URLS = HUB_URLS + DETAIL_URLS

class SEOSnapshotTests(unittest.TestCase):
    def test_canonical_malls(self):
        paths = list((ROOT / "malls").glob("*.html"))
        self.assertGreaterEqual(len(paths), 23)
        for path in paths:
            with self.subTest(path=path.name):
                source = path.read_text(encoding="utf-8")
                self.assertIn(BASE+"malls/"+path.name, URLS)
                self.assertIn("실제 가격·재고·혜택은 해당 쇼핑몰에서 확인하세요.", source)
                self.assertIn("css/seo-analytics.css", source)
                graph = json.loads(re.search(r'<script type="application/ld\+json">(.*?)</script>', source, re.S)[1])["@graph"]
                listing = next(x for x in graph if x.get("@type")=="ItemList" and x.get("@id","").endswith("#ranking"))
                self.assertEqual(listing["numberOfItems"],len(listing["itemListElement"]))
                self.assertGreater(listing["numberOfItems"],0)
                self.assertLessEqual(listing["numberOfItems"],50)
                mall = json.loads((ROOT / "data" / path.with_suffix(".json").name).read_text())
                source_counts = {len(t["items"][:50]) for t in mall["tabs"].values()}
                self.assertIn(listing["numberOfItems"],source_counts)
                for item in listing["itemListElement"]:
                    p = item["item"]
                    self.assertNotIn("aggregateRating",p)
                    offer = p.get("offers", {})
                    self.assertIn(offer.get("availability"), [None, "https://schema.org/OutOfStock"])
                    if path.stem in ("amazonus","amazonjp","kia","hyundai"):
                        self.assertNotIn("offers", p)
                    if offer:
                        self.assertGreater(offer["price"],0)
                        self.assertEqual(offer["priceCurrency"],"KRW")
    def test_aliases(self):
        malls = list(ROOT.glob("*/ranking/index.html"))
        archives = list(ROOT.glob("archive/????-??-??/index.html"))
        self.assertGreaterEqual(len(malls),21)
        self.assertGreaterEqual(len(archives),1)
        for path in malls+archives:
            with self.subTest(path=path):
                source = path.read_text()
                canonical = unescape(re.search(r'<link rel="canonical" href="([^"]+)">',source)[1])
                self.assertIn(canonical,URLS)
                self.assertIn("noindex, follow",source)
                self.assertNotIn(BASE+path.parent.relative_to(ROOT).as_posix()+"/",URLS)
                relative = canonical.removeprefix(BASE)
                self.assertTrue((ROOT/(relative+"index.html" if relative.endswith("/") else relative)).is_file())
    def test_sitemap_and_archive(self):
        self.assertEqual(len(URLS),len(set(URLS)))
        self.assertTrue(HUB_URLS and DETAIL_URLS)
        self.assertFalse(set(HUB_URLS) & set(DETAIL_URLS))
        self.assertTrue(all(not any(u.startswith(BASE+p+"/") and u!=BASE+p+"/" for p in ("item","compare","history","price")) for u in HUB_URLS))
        html=(ROOT/"archive"/"index.html").read_text()
        self.assertIn('id="daily-archives"',html)
        self.assertRegex(html, r'/history/\d{4}-\d{2}-\d{2}/')
        for url in URLS:
            self.assertNotRegex(url,r'/archive/\d{4}-\d{2}-\d{2}/$')
    def test_home_search_action(self):
        html=(ROOT/"index.html").read_text()
        graph=json.loads(re.search(r'<script type="application/ld\+json">(.*?)</script>',html,re.S)[1])["@graph"]
        website=next(x for x in graph if x.get("@type")=="WebSite")
        self.assertEqual(website["potentialAction"]["target"]["urlTemplate"],BASE+"search.html?q={search_term_string}")
        self.assertIn('name="q"',(ROOT/"search.html").read_text())
if __name__=="__main__":
    unittest.main(verbosity=2)
