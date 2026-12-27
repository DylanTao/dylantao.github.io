#!/usr/bin/env python3
"""A read-only summary of the personal website's Google Analytics, for deciding what to improve.

Sirui, November 17, 2026: "are you able to track google analytics data for later data-driven self
improvement". This reads the GA4 property through the Data API with the read-only service account
`website-analytics-reader` and keeps aggregates only: no visitor rows, nothing personal.

Every request is filtered to the real site's host. Before November 17 the site's own test runs
reported to the same property from 127.0.0.1 and were most of the recorded users
(docs/creative-direction.md, brief 8).

The key file is never in this repository. It is found through GOOGLE_APPLICATION_CREDENTIALS, or
as the newest luminous-byway-386322-*.json in the Downloads folder. Output goes to a folder outside
the repository (by default ~/.local/share/site-analytics), because the repository is public.
The report also counts referring pages, DesignWeaver landings, 3D control clicks and sitewide look
changes. Room and look names each require a registered GA4 event dimension (room or look).
No new events are sent by this script.

    python bin/site_analytics_report.py                 # the last 28 days against the 28 before
    uv run --with google-auth --with requests python bin/site_analytics_report.py  # isolated dependencies
    python bin/site_analytics_report.py --days 90 --out D:/private/site-analytics
    python bin/site_analytics_report.py --if-older-than 7   # at the start of a session, on any machine
"""

from __future__ import annotations

import argparse
import datetime as dt
import glob
import json
import os
import sys
import time
from collections import Counter
from pathlib import Path
from urllib.parse import urlsplit

REPO = Path(__file__).resolve().parents[1]
PROPERTY = os.environ.get("GA4_PROPERTY_ID", "467687350")
HOST = os.environ.get("SITE_HOST", "dylantao.github.io")
KEY_PATTERN = "luminous-byway-386322-*.json"
SCOPE = "https://www.googleapis.com/auth/analytics.readonly"
API = "https://analyticsdata.googleapis.com/v1beta/properties/{}:runReport"
DESIGNWEAVER = "/projects/designweaver/"
ROOM_DIMENSION = "customEvent:room"
LOOK_DIMENSION = "customEvent:look"

TOTALS = ("activeUsers", "sessions", "screenPageViews", "engagementRate", "averageSessionDuration")
REPORTS = {
    "pages": {"dimensions": ("pagePath",), "metrics": ("screenPageViews", "activeUsers", "userEngagementDuration"), "order": "screenPageViews", "limit": 25},
    "landing": {"dimensions": ("landingPage",), "metrics": ("sessions", "engagementRate"), "order": "sessions", "limit": 15},
    "channels": {"dimensions": ("sessionDefaultChannelGroup",), "metrics": ("sessions", "engagementRate"), "order": "sessions"},
    "devices": {"dimensions": ("deviceCategory",), "metrics": ("activeUsers", "engagementRate", "averageSessionDuration"), "order": "activeUsers"},
    "countries": {"dimensions": ("country",), "metrics": ("activeUsers",), "order": "activeUsers", "limit": 10},
    "events": {"dimensions": ("eventName",), "metrics": ("eventCount",), "order": "eventCount", "limit": 25},
}


def host_filter(host: str = HOST) -> dict:
    return {"filter": {"fieldName": "hostName", "stringFilter": {"value": host}}}


def report_body(days, dimensions=(), metrics=(), order=None, limit=None, offset=0, host=HOST) -> dict:
    """One runReport request over `days` whole days ending yesterday, `offset` such periods back."""
    end = days * offset + 1
    body = {
        "dateRanges": [{"startDate": f"{end + days - 1}daysAgo", "endDate": "yesterday" if end == 1 else f"{end}daysAgo"}],
        "dimensions": [{"name": name} for name in dimensions],
        "metrics": [{"name": name} for name in metrics],
        "dimensionFilter": host_filter(host),
    }
    if order:
        body["orderBys"] = [{"metric": {"metricName": order}, "desc": True}]
    if limit:
        body["limit"] = limit
    return body


def rows(response: dict) -> list[dict]:
    """A runReport response as a list of dicts, with the metrics as numbers."""
    dimensions = [header["name"] for header in response.get("dimensionHeaders", [])]
    metrics = [header["name"] for header in response.get("metricHeaders", [])]
    out = []
    for row in response.get("rows", []):
        item = {name: value["value"] for name, value in zip(dimensions, row.get("dimensionValues", []))}
        item.update({name: float(value["value"]) for name, value in zip(metrics, row.get("metricValues", []))})
        out.append(item)
    return out


def collect(run, days: int) -> dict:
    """Every report, through `run` (a request body in, a response out)."""
    data = {"current": rows(run(report_body(days, metrics=TOTALS))), "previous": rows(run(report_body(days, metrics=TOTALS, offset=1)))}
    for name, spec in REPORTS.items():
        data[name] = rows(run(report_body(days, **spec)))
    return data


def filtered_report(days, field, value, **spec) -> dict:
    """Narrow a report without dropping the real-host filter."""
    body = report_body(days, **spec)
    values = [value] if isinstance(value, str) else list(value)
    match = {"filter": {"fieldName": field, "inListFilter": {"values": values}}}
    body["dimensionFilter"] = {"andGroup": {"expressions": [body["dimensionFilter"], match]}}
    return body


def page_routes(response: dict, host: str = HOST) -> dict:
    """Count referring page pairs, never sessions or inferred multi-page journeys.

    Discard raw referrers before writing anything. Don't keep incoming query strings,
    fragments or external sites, even in the private report.
    """
    paths = Counter()
    arrivals = Counter()
    for entry in rows(response):
        views = int(entry["screenPageViews"])
        destination = entry["pagePath"].split("?", 1)[0].split("#", 1)[0]
        if not views or not destination.startswith("/"):
            continue
        try:
            referrer = urlsplit(entry["pageReferrer"])
            domain = referrer.hostname if referrer.scheme in ("https", "http") else None
        except ValueError:
            domain = None
        if domain == host:
            origin = referrer.path or "/"
            if origin != destination:
                paths[origin, destination] += views
            else:
                origin = "Same page"
        else:
            origin = "External site" if domain else "No usable referrer"
        if destination == DESIGNWEAVER:
            arrivals[origin] += views
    partial = response.get("rowCount", 0) > len(response.get("rows", [])) or response.get("metadata", {}).get("dataLossFromOtherRow", False)
    return {
        "paths": [{"from": a, "to": b, "views": views} for (a, b), views in paths.most_common(3)],
        "designweaverReferrers": dict(arrivals.most_common()),
        "partial": partial,
    }


class AnalyticsError(SystemExit):
    def __init__(self, status, message):
        self.status = status
        super().__init__(f"Analytics answered {status}: {message[:200]}")


def collect_directions(run, days: int) -> dict:
    """Keep this separate from the general report so a top-events cutoff can't hide a control."""
    pages = filtered_report(
        days, "eventName", "page_view", dimensions=("pageReferrer", "pagePath"),
        metrics=("screenPageViews",), order="screenPageViews", limit=10000,
    )
    data = page_routes(run(pages))
    # GA4 can omit the trailing slash in landingPage even when pagePath includes it.
    landing = filtered_report(
        days, "landingPage", (DESIGNWEAVER, DESIGNWEAVER.rstrip("/")),
        dimensions=("sessionDefaultChannelGroup",), metrics=("sessions",), order="sessions",
    )
    data["designweaverLandings"] = rows(run(landing))
    data["controls"] = {}
    for event in ("scene_enter_3d", "room_visit", "look_change"):
        body = filtered_report(days, "eventName", event, metrics=("eventCount", "totalUsers"))
        data["controls"][event] = (rows(run(body)) or [{}])[0]
    for key, event, dimension in (("rooms", "room_visit", ROOM_DIMENSION), ("looks", "look_change", LOOK_DIMENSION)):
        body = filtered_report(days, "eventName", event, dimensions=(dimension,), metrics=("eventCount",), order="eventCount")
        try:
            data[key] = rows(run(body))
        except AnalyticsError as error:
            # GA4 registers each event dimension separately. Totals still work without it.
            if error.status != 400 or dimension not in str(error) or "not a valid dimension" not in str(error):
                raise
            data[key] = None
    return data


def direction_summary(data: dict) -> list[str]:
    def amount(value, unit):
        return f"{value:.0f} {unit}" + ("" if value == 1 else "s")

    lines = ["", "## Clicks on 3D controls", "- A click records an attempt. The room may still be loading."]
    for name, label in (("scene_enter_3d", "3D switch"), ("room_visit", "Room choices")):
        event = data["controls"][name]
        lines.append(f"- {label}: {amount(event.get('eventCount', 0), 'click')} by {amount(event.get('totalUsers', 0), 'user')}")
    if data["rooms"] is None:
        lines.append("- Room names unavailable. The property has no reportable customEvent:room dimension.")
    for room in data["rooms"] or []:
        lines.append(f"- {room[ROOM_DIMENSION]}: {amount(room['eventCount'], 'click')}")
    if "look_change" in data["controls"]:
        event = data["controls"]["look_change"]
        lines += ["", "## Sitewide look selections"]
        lines.append(f"- {amount(event.get('eventCount', 0), 'selection')} by {amount(event.get('totalUsers', 0), 'user')}")
        lines.append("- These events include look button clicks and applied slider choices across the site.")
        if data["looks"] is None:
            lines.append("- Look names unavailable. The property has no reportable customEvent:look dimension.")
        for look in data["looks"] or []:
            lines.append(f"- {look[LOOK_DIMENSION]}: {amount(look['eventCount'], 'selection')}")
    lines += ["", "## Most frequent internal referring pages (page views, excluding same-page visits)"]
    if data["partial"]:
        lines.append("Partial results. Some referring pages were omitted or grouped by Analytics.")
    for pair in data["paths"]:
        lines.append(f"- {pair['from']} → {pair['to']}: {amount(pair['views'], 'view')}")
    lines += ["", f"## How readers reach {DESIGNWEAVER} (page views by referrer)"]
    for source, count in data["designweaverReferrers"].items():
        lines.append(f"- {source}: {amount(count, 'view')}")
    lines += ["", "## Visits starting on the DesignWeaver project (sessions by channel)"]
    for channel in data["designweaverLandings"]:
        lines.append(f"- {channel['sessionDefaultChannelGroup']}: {amount(channel['sessions'], 'session')}")
    return lines


def change(now: float, before: float) -> str:
    return "new" if not before else f"{(now - before) / before * 100:+.0f}%"


def summarise(data: dict, days: int, host: str = HOST, today: str | None = None) -> str:
    """A short page an agent or Sirui reads before choosing what to improve."""
    today = today or dt.date.today().isoformat()
    now = (data.get("current") or [{}])[0]
    before = (data.get("previous") or [{}])[0]
    lines = [f"# {host}: the last {days} days, to yesterday (read {today})", ""]
    for key, label, form in (
        ("activeUsers", "Visitors", "{:.0f}"),
        ("sessions", "Visits", "{:.0f}"),
        ("screenPageViews", "Page views", "{:.0f}"),
        ("engagementRate", "Engaged visits", "{:.0%}"),
        ("averageSessionDuration", "Average visit", "{:.0f} s"),
    ):
        value = now.get(key, 0.0)
        lines.append(f"- {label}: {form.format(value)} ({change(value, before.get(key, 0.0))} on the {days} days before)")
    lines += ["", "## Pages (views, visitors, engaged seconds per visitor)"]
    for page in data.get("pages", [])[:12]:
        each = page["userEngagementDuration"] / max(page["activeUsers"], 1)
        lines.append(f"- {page['pagePath']}: {page['screenPageViews']:.0f} views, {page['activeUsers']:.0f} visitors, {each:.0f} s each")
    lines += ["", "## Where visits come from (visits, engaged)"]
    for channel in data.get("channels", []):
        lines.append(f"- {channel['sessionDefaultChannelGroup']}: {channel['sessions']:.0f}, {channel['engagementRate']:.0%}")
    lines += ["", "## Devices (visitors, engaged, average visit)"]
    for device in data.get("devices", []):
        lines.append(f"- {device['deviceCategory']}: {device['activeUsers']:.0f}, {device['engagementRate']:.0%}, {device['averageSessionDuration']:.0f} s")
    lines += ["", "## First page of a visit (visits, engaged)"]
    for page in data.get("landing", [])[:8]:
        lines.append(f"- {page['landingPage']}: {page['sessions']:.0f}, {page['engagementRate']:.0%}")
    if "directions" in data:
        lines += direction_summary(data["directions"])
    return "\n".join(lines) + "\n"


def output_dir(path: str) -> Path:
    """Where to write, refusing anywhere inside this public repository."""
    out = Path(path).expanduser().resolve()
    if out == REPO or REPO in out.parents:
        raise SystemExit(f"refusing to write visitor data inside the public repository: {out}")
    return out


def key_file() -> str:
    named = os.environ.get("GOOGLE_APPLICATION_CREDENTIALS")
    if named:
        return named
    found = sorted(glob.glob(str(Path.home() / "Downloads" / KEY_PATTERN)), key=os.path.getmtime)
    if not found:
        raise SystemExit(f"no key: set GOOGLE_APPLICATION_CREDENTIALS, or put {KEY_PATTERN} in Downloads")
    return found[-1]


def runner(key: str):
    from google.auth.transport.requests import AuthorizedSession
    from google.oauth2 import service_account

    session = AuthorizedSession(service_account.Credentials.from_service_account_file(key, scopes=[SCOPE]))

    def run(body: dict) -> dict:
        response = session.post(API.format(PROPERTY), json=body, timeout=60)
        if response.status_code != 200:
            raise AnalyticsError(response.status_code, response.json().get("error", {}).get("message", ""))
        return response.json()

    return run


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--days", type=int, default=28)
    parser.add_argument("--out", default=str(Path.home() / ".local" / "share" / "site-analytics"))
    parser.add_argument("--if-older-than", type=float, default=None, metavar="DAYS", help="print the last summary instead, if it is newer than this")
    args = parser.parse_args(argv)
    out = output_dir(args.out)
    latest = out / "latest.md"
    if args.if_older_than is not None and latest.is_file() and time.time() - latest.stat().st_mtime < args.if_older_than * 86400:
        sys.stdout.write(latest.read_text(encoding="utf-8"))
        return 0
    run = runner(key_file())
    data = collect(run, args.days)
    data["directions"] = collect_directions(run, args.days)
    today = dt.date.today().isoformat()
    summary = summarise(data, args.days, today=today)
    out.mkdir(parents=True, exist_ok=True)
    record = {"host": HOST, "property": PROPERTY, "days": args.days, "read": today, **data}
    (out / f"site-analytics-{today}-{args.days}d.json").write_text(json.dumps(record, indent=1), encoding="utf-8")
    (out / "latest.md").write_text(summary, encoding="utf-8")
    sys.stdout.write(summary)
    return 0


if __name__ == "__main__":
    # A pipe on Windows can default to cp1252. Keep arrows and page paths
    # intact when forwarding either a cached or a fresh Markdown report.
    sys.stdout.reconfigure(encoding="utf-8")
    raise SystemExit(main())
