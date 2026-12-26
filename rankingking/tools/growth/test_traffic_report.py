"""Run with python rankingking/tools/growth/test_traffic_report.py (no network)."""
from datetime import datetime, timezone
from pathlib import Path
from types import SimpleNamespace as NS
import os
import unittest
from unittest.mock import patch

import traffic_report as tr


class TrafficReportTests(unittest.TestCase):
    def test_exact_dimensions_and_path_scope(self):
        for name in ("daily", "channel", "acquisition", "drops"):
            req = tr.request_for("569630574", name)
            f = req["dimension_filter"]["filter"]
            self.assertEqual(req["property"], "properties/569630574")
            self.assertEqual(req["date_ranges"], [{"start_date": "7daysAgo", "end_date": "yesterday"}])
            self.assertNotIn("fullPageUrl", str(req))
            self.assertNotIn("landingPagePlusQueryString", str(req))
            self.assertEqual(f["string_filter"]["case_sensitive"], True)
            self.assertEqual(f["field_name"], "pagePath" if name in ("daily", "drops") else "landingPage")
            self.assertEqual(f["string_filter"]["value"], tr.DROPS if name == "drops" else tr.PREFIX)
            self.assertEqual(f["string_filter"]["match_type"], "EXACT" if name == "drops" else "BEGINS_WITH")
        self.assertEqual(tr.request_for("1", "daily")["dimensions"], [{"name": "date"}])
        self.assertEqual(tr.request_for("1", "acquisition")["dimensions"],
                         [{"name": "landingPage"}, {"name": "sessionSourceMedium"}, {"name": "sessionCampaignName"}])

    def test_report_failures_and_truncation_are_independent(self):
        class MockClient:
            def run_report(self, req):
                if req["dimensions"] == [{"name": "sessionDefaultChannelGroup"}]:
                    raise RuntimeError("sensitive-credential-should-not-appear")
                row = NS(dimension_values=[NS(value="20261225")], metric_values=[NS(value="7"), NS(value="17")])
                return NS(rows=[row], row_count=2,
                          metadata=NS(subject_to_thresholding=True, data_loss_from_other_row=True, sampling_metadatas=[1]))
        reports = tr.collect_reports(MockClient(), lambda **req: req, "1")
        self.assertEqual(reports["daily"]["rows"], [["20261225", "7", "17"]])
        self.assertIn("상위 1행만 표시", reports["daily"]["note"])
        self.assertIn("임계값", reports["daily"]["note"])
        self.assertIn("표본", reports["daily"]["note"])
        self.assertIsNone(reports["channel"]["rows"])
        self.assertNotIn("sensitive", reports["channel"]["note"])
        self.assertIsNotNone(reports["drops"]["rows"])

    def test_privacy_and_grouping(self):
        rows = [
            ["/rankingking/drops/", "youtube / social", "price_drops", "5"],
            ["/rankingking/drops/", "youtube.com / social", "price_drops", "3"],
            ["/rankingking/item/arbitrary-personal-path.html", "fake@secret.example / social", "someone-private", "2"],
            ["/rankingking/item/other-name.html", "odd arbitrary string / xyz", "secret input", "4"],
            ["/rankingking/malls/daiso.html", "blog.naver.com / referral", "organic_share_malls", "1"],
            ["/rankingking/", "privateblog.tistory.com / referral", "(referral)", "9"],
        ]
        safe = tr.acquisition_rows({"rows": rows})
        self.assertIn(["/rankingking/drops/", "youtube / social", "price_drops", "8"], safe)
        self.assertIn(["/rankingking/item/…", "(기타 소스/매체)", "(기타 캠페인)", "6"], safe)
        self.assertIn(["/rankingking/malls/daiso.html", "naver / referral", "organic_share_malls", "1"], safe)
        self.assertIn(["/rankingking/", "tistory / referral", "(referral)", "9"], safe)
        self.assertNotIn("private", str(safe))
        self.assertEqual(sum(int(r[3]) for r in safe), 24)
        self.assertIsNone(tr.acquisition_rows({"rows": None}))

    def test_no_secrets_no_ga4(self):
        with patch.dict(os.environ, {}, clear=True):
            r, why = tr.ga4()
        self.assertEqual(r, {})
        self.assertIn("건너뜀", why)
        with patch.dict(os.environ, {"GA4_PROPERTY_ID": "invalid", "GA4_CREDENTIALS_JSON": "ignored"}, clear=True):
            r, why = tr.ga4()
        self.assertEqual(r, {})
        self.assertIn("형식 오류", why)

    def test_output_missing_and_complete_days(self):
        fake = {"sitemap": 1, "new_history": [], "groups": []}
        got = []
        def write(path, text):
            got.append(text)
            return path
        daily = [[f"202612{day}", str(users), "10"] for day, users in zip(range(19,26), [18,13,10,9,14,8,7])]
        with patch.object(tr, "site_metrics", return_value=fake), patch.object(tr, "write", side_effect=write), \
             patch.object(tr, "log_line"), patch.object(tr, "now", return_value=datetime(2026,12,26,tzinfo=timezone.utc)):
            with patch.object(tr, "ga4", return_value=({}, "인증 없음")):
                tr.main()
            self.assertIn("목표 달성률 계산 보류", got[-1])
            self.assertNotIn("0.0명", got[-1])
            with patch.object(tr, "ga4", return_value=({"daily": {"rows": daily, "note": ""}}, "")):
                tr.main()
            self.assertIn("11.3명", got[-1])
            self.assertIn("1.1%", got[-1])
            self.assertIn("2026-12-25", got[-1])
            self.assertIn("첫 진입 유입", got[-1])
            self.assertIn("직접 쇼핑 성향 테스트 진입은 GA4 미수집", got[-1])
            with patch.object(tr, "ga4", return_value=({"daily": {"rows": daily, "note": "표본"}}, "")):
                tr.main()
            self.assertIn("목표 달성률 계산 보류", got[-1])
            self.assertNotIn("11.3명", got[-1])


if __name__ == "__main__":
    unittest.main(verbosity=2)
