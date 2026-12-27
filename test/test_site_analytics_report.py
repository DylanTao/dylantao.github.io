import contextlib
import importlib.util
import io
import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SPEC = importlib.util.spec_from_file_location("site_analytics_report", ROOT / "bin" / "site_analytics_report.py")
report = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(report)


class SiteAnalyticsReportTest(unittest.TestCase):
    def test_every_request_is_filtered_to_the_real_site_and_covers_whole_days(self) -> None:
        body = report.report_body(28, metrics=("activeUsers",), host="dylantao.github.io")
        self.assertEqual(body["dimensionFilter"]["filter"]["fieldName"], "hostName")
        self.assertEqual(body["dimensionFilter"]["filter"]["stringFilter"]["value"], "dylantao.github.io")
        self.assertEqual(body["dateRanges"], [{"startDate": "28daysAgo", "endDate": "yesterday"}])
        self.assertEqual(report.report_body(28, offset=1)["dateRanges"], [{"startDate": "56daysAgo", "endDate": "29daysAgo"}])
        ordered = report.report_body(7, dimensions=("pagePath",), metrics=("screenPageViews",), order="screenPageViews", limit=5)
        self.assertEqual(ordered["orderBys"][0]["metric"]["metricName"], "screenPageViews")
        self.assertEqual(ordered["limit"], 5)
        self.assertNotIn("limit", report.report_body(7))

    def test_a_response_becomes_rows_with_numbers(self) -> None:
        response = {
            "dimensionHeaders": [{"name": "pagePath"}],
            "metricHeaders": [{"name": "screenPageViews"}],
            "rows": [{"dimensionValues": [{"value": "/cv/"}], "metricValues": [{"value": "12"}]}],
        }
        self.assertEqual(report.rows(response), [{"pagePath": "/cv/", "screenPageViews": 12.0}])
        self.assertEqual(report.rows({}), [])

    def test_collect_asks_for_both_periods_and_every_report(self) -> None:
        asked = []

        def run(body):
            asked.append(body)
            return {}

        data = report.collect(run, 28)
        self.assertEqual(len(asked), 2 + len(report.REPORTS))
        self.assertTrue(all(body["dimensionFilter"] == report.host_filter() for body in asked))
        self.assertEqual(set(data), {"current", "previous", *report.REPORTS})

    def test_only_same_host_page_pairs_survive_and_referrer_details_are_never_saved(self) -> None:
        source = "https://example.test/"
        rows = [
            (source + "?secret=1", "/projects/designweaver/", 3),
            (source + "#section", "/projects/designweaver/", 2),
            (source + "cv/", "/", 4),
            (source + "cv/", "/cv/", 9),
            (source + "blog/", "/cv/", 3),
            (source + "news/", "/blog/", 1),
            ("https://example.test.invalid/private", "/projects/designweaver/", 6),
            ("(not set)", "/projects/designweaver/", 2),
        ]
        response = {
            "dimensionHeaders": [{"name": "pageReferrer"}, {"name": "pagePath"}],
            "metricHeaders": [{"name": "screenPageViews"}],
            "rows": [
                {"dimensionValues": [{"value": origin}, {"value": page}], "metricValues": [{"value": str(count)}]}
                for origin, page, count in rows
            ],
            "rowCount": len(rows) + 1,
        }
        result = report.page_routes(response, host="example.test")
        self.assertEqual(result["paths"], [
            {"from": "/", "to": "/projects/designweaver/", "views": 5},
            {"from": "/cv/", "to": "/", "views": 4},
            {"from": "/blog/", "to": "/cv/", "views": 3},
        ])
        self.assertEqual(result["designweaverReferrers"], {"/": 5, "External site": 6, "No usable referrer": 2})
        self.assertTrue(result["partial"])
        for marker in ("secret", "section", "private", "example.test"):
            self.assertNotIn(marker, str(result))

    def test_clicks_are_separate_from_visits_and_an_unregistered_room_is_not_zero(self) -> None:
        asked = []

        def run(body):
            asked.append(body)
            if {"name": report.ROOM_DIMENSION} in body["dimensions"]:
                raise report.AnalyticsError(400, "Field customEvent:room is not a valid dimension.")
            if body["dimensions"] == [{"name": "customEvent:look"}]:
                return {
                    "dimensionHeaders": body["dimensions"],
                    "metricHeaders": body["metrics"],
                    "rows": [
                        {"dimensionValues": [{"value": "realistic"}], "metricValues": [{"value": "2"}]},
                        {"dimensionValues": [{"value": "(not set)"}], "metricValues": [{"value": "1"}]},
                    ],
                }
            if {"name": "totalUsers"} in body["metrics"]:
                values = body["dimensionFilter"]["andGroup"]["expressions"][1]["filter"]["inListFilter"]["values"]
                count, users = ("3", "1") if values == ["look_change"] else ("13", "5")
                return {
                    "metricHeaders": body["metrics"],
                    "rows": [{"metricValues": [{"value": count}, {"value": users}]}],
                }
            return {}

        result = report.collect_directions(run, 28)
        filters = [request["dimensionFilter"]["andGroup"]["expressions"] for request in asked]
        self.assertTrue(all(report.host_filter() in group for group in filters))
        self.assertIn(["/projects/designweaver/", "/projects/designweaver"], [pair[1]["filter"]["inListFilter"]["values"] for pair in filters])
        look_filter = {"fieldName": "eventName", "inListFilter": {"values": ["look_change"]}}
        looks = [body for body, group in zip(asked, filters) if group[1]["filter"] == look_filter]
        self.assertEqual([body["dimensions"] for body in looks], [[], [{"name": "customEvent:look"}]])
        self.assertEqual([body["metrics"] for body in looks], [
            [{"name": "eventCount"}, {"name": "totalUsers"}], [{"name": "eventCount"}],
        ])
        self.assertIsNone(result["rooms"])
        summary = report.summarise({"directions": result}, 28)
        self.assertIn("3D switch: 13 clicks by 5 users", summary)
        self.assertIn("Room names unavailable", summary)
        self.assertIn("## Sitewide look selections\n- 3 selections by 1 user", summary)
        self.assertIn("- realistic: 2 selections", summary)
        self.assertIn("- (not set): 1 selection", summary)

    def test_unregistered_look_preserves_look_totals_and_room_names(self) -> None:
        def run(body):
            if {"name": "customEvent:look"} in body["dimensions"]:
                raise report.AnalyticsError(400, "Field customEvent:look is not a valid dimension.")
            if {"name": report.ROOM_DIMENSION} in body["dimensions"]:
                return {
                    "dimensionHeaders": body["dimensions"],
                    "metricHeaders": body["metrics"],
                    "rows": [{"dimensionValues": [{"value": "library"}], "metricValues": [{"value": "7"}]}],
                }
            if {"name": "totalUsers"} in body["metrics"]:
                return {
                    "metricHeaders": body["metrics"],
                    "rows": [{"metricValues": [{"value": "7"}, {"value": "2"}]}],
                }
            return {}

        result = report.collect_directions(run, 28)
        self.assertIsNone(result["looks"])
        summary = report.summarise({"directions": result}, 28)
        self.assertIn("- library: 7 clicks", summary)
        self.assertIn("## Sitewide look selections\n- 7 selections by 2 users", summary)
        self.assertIn("Look names unavailable", summary)

    def test_reports_that_predate_look_counts_do_not_imply_zero_changes(self) -> None:
        result = report.collect_directions(lambda body: {}, 28)
        summary = report.summarise({"directions": result}, 28)
        self.assertIn("## Sitewide look selections\n- 0 selections by 0 users", summary)
        self.assertNotIn("Look names unavailable", summary)
        del result["controls"]["look_change"], result["looks"]
        summary = report.summarise({"directions": result}, 28)
        self.assertIn("3D switch", summary)
        self.assertNotIn("Sitewide look selections", summary)

    def test_other_analytics_errors_are_not_treated_as_missing_dimensions(self) -> None:
        def denied(body):
            if {"name": report.ROOM_DIMENSION} in body["dimensions"]:
                raise report.AnalyticsError(403, "Insufficient access")
            return {}

        with self.assertRaisesRegex(report.AnalyticsError, "403"):
            report.collect_directions(denied, 28)

        def unrelated(body):
            if {"name": "customEvent:look"} in body["dimensions"]:
                raise report.AnalyticsError(400, "Field customEvent:room is not a valid dimension.")
            return {}

        with self.assertRaisesRegex(report.AnalyticsError, "400"):
            report.collect_directions(unrelated, 28)

    def test_the_summary_compares_with_the_period_before(self) -> None:
        data = {
            "current": [{"activeUsers": 120.0, "sessions": 150.0, "screenPageViews": 300.0, "engagementRate": 0.4, "averageSessionDuration": 150.0}],
            "previous": [{"activeUsers": 100.0, "sessions": 150.0, "screenPageViews": 200.0, "engagementRate": 0.5, "averageSessionDuration": 100.0}],
            "pages": [{"pagePath": "/cv/", "screenPageViews": 20.0, "activeUsers": 10.0, "userEngagementDuration": 1650.0}],
            "channels": [{"sessionDefaultChannelGroup": "AI Assistant", "sessions": 24.0, "engagementRate": 0.55}],
            "devices": [{"deviceCategory": "desktop", "activeUsers": 110.0, "engagementRate": 0.37, "averageSessionDuration": 140.0}],
            "landing": [{"landingPage": "/", "sessions": 90.0, "engagementRate": 0.3}],
        }
        text = report.summarise(data, 28, host="dylantao.github.io", today="2026-11-17")
        self.assertTrue(text.startswith("# dylantao.github.io: the last 28 days, to yesterday (read 2026-11-17)"))
        self.assertIn("- Visitors: 120 (+20% on the 28 days before)", text)
        self.assertIn("- Engaged visits: 40% (-20% on the 28 days before)", text)
        self.assertIn("- /cv/: 20 views, 10 visitors, 165 s each", text)
        self.assertIn("- AI Assistant: 24, 55%", text)
        self.assertIn("- desktop: 110, 37%, 140 s", text)
        self.assertEqual(report.change(5.0, 0.0), "new")
        self.assertIn("- Visitors: 0 (new on the 7 days before)", report.summarise({}, 7))

    def test_it_never_writes_visitor_data_into_the_public_repository(self) -> None:
        for inside in (ROOT, ROOT / "_data", ROOT / "assets" / "deep"):
            with self.assertRaises(SystemExit):
                report.output_dir(str(inside))
        elsewhere = ROOT.parent / "site-analytics-elsewhere"
        self.assertEqual(report.output_dir(str(elsewhere)), elsewhere.resolve())

    def test_a_recent_summary_is_reused_without_asking_analytics(self) -> None:
        with tempfile.TemporaryDirectory() as folder:
            Path(folder, "latest.md").write_text("# last week\n", encoding="utf-8")
            printed = io.StringIO()
            with contextlib.redirect_stdout(printed):
                self.assertEqual(report.main(["--out", folder, "--if-older-than", "7"]), 0)
            self.assertEqual(printed.getvalue(), "# last week\n")

    def test_cli_preserves_route_arrows_and_unicode_paths_on_a_windows_pipe(self) -> None:
        text = "- / → /projects/海/\n"
        with tempfile.TemporaryDirectory() as folder:
            Path(folder, "latest.md").write_text(text, encoding="utf-8")
            result = subprocess.run(
                [sys.executable, report.__file__, "--out", folder, "--if-older-than", "7"],
                env={**os.environ, "PYTHONIOENCODING": "cp1252"},
                capture_output=True,
                check=True,
                encoding="utf-8",
            )
        self.assertEqual(result.stdout, text)


if __name__ == "__main__":
    unittest.main()
