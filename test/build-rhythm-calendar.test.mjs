import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import {
  createContributionHistory,
  createCommitHistory,
  createCommitRange,
  commitViewValue,
  commitDateEvidence,
  coverageFreshness,
} from "../assets/js/build-rhythm-calendar.mjs";

const DAY_MS = 86_400_000;
const personalPoints = (source) => source.points.filter((point) => point.personal);
const sourceTotal = (source, from = "", through = "9999-12-31") =>
  personalPoints(source)
    .filter((point) => point.date >= from && point.date <= through)
    .reduce((total, point) => total + point.personal.commits, 0);
const sunday = (date) => {
  const day = new Date(`${date}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() - day.getUTCDay());
  return day.toISOString().slice(0, 10);
};
const followingDate = (date) => new Date(Date.parse(`${date}T00:00:00Z`) + DAY_MS).toISOString().slice(0, 10);
const fixture = (startsOn, completeThrough, count = () => 0) => {
  const points = [];
  for (let stamp = Date.parse(`${startsOn}T00:00:00Z`); stamp <= Date.parse(`${completeThrough}T00:00:00Z`); stamp += DAY_MS) {
    const date = new Date(stamp).toISOString().slice(0, 10);
    points.push({ date, personal: { commits: count(date) } });
  }
  return {
    sources: [{ id: "personal", starts_on: startsOn, complete_through: completeThrough, completion_timezone: "America/Los_Angeles" }],
    points,
  };
};

test("actual verified history includes 2017 and conserves every personal commit", () => {
  const source = JSON.parse(fs.readFileSync(new URL("../_data/code_activity.json", import.meta.url), "utf8"));
  const history = createCommitHistory(source);
  assert.equal(history.startsOn, "2017-08-31");
  const points = personalPoints(source),
    cutoff = points.at(-1).date,
    lastYear = Number(cutoff.slice(0, 4));
  assert.equal(history.completeThrough, cutoff);
  assert.deepEqual(
    history.years.map((row) => row.year),
    Array.from({ length: lastYear - 2017 + 1 }, (_, i) => 2017 + i)
  );
  const personalTotal = source.points.reduce((total, point) => total + (point.personal?.commits ?? 0), 0);
  assert.equal(history.total, personalTotal);
  assert.equal(history.recordedDays, points.length);
  assert.equal(history.columns, 54);
  assert.equal(history.years[0].total, 0);
  assert.equal(history.years.at(-1).total, sourceTotal(source, `${lastYear}-01-01`));
  assert.equal(
    history.years.reduce((total, year) => total + year.total, 0),
    personalTotal
  );
  for (const year of history.years) {
    assert.equal(
      year.weeks.reduce((total, week) => total + (week.commits ?? 0), 0),
      year.total
    );
    assert.equal(year.weeks.filter((week) => week.recorded).at(-1).cumulative, year.total);
  }
});

test("verified zero differs from dates before coverage and after cutoff", () => {
  const history = createCommitHistory(fixture("2017-08-31", "2017-09-02"));
  const year = history.years[0];
  const lookup = (date) => year.cells.find((day) => day.date === date);
  assert.equal(lookup("2017-08-30").commits, null);
  assert.equal(lookup("2017-08-31").commits, 0);
  assert.equal(lookup("2017-08-31").recorded, true);
  assert.equal(lookup("2017-09-03").commits, null);
  assert.equal(year.weeks.find((week) => week.startsOn === "2017-08-27").knownDays, 3);
  const unknown = year.weeks.find((week) => week.startsOn === "2017-09-03");
  assert.equal(commitViewValue(unknown, "weekly"), null);
  assert.equal(commitViewValue(unknown, "cumulative"), null);
});

test("calendar-year boundaries neither import nor double-count neighboring-year dates", () => {
  const history = createCommitHistory(fixture("2017-12-31", "2018-01-03", (date) => (date === "2017-12-31" ? 5 : 2)));
  assert.equal(history.years[0].total, 5);
  assert.equal(history.years[1].total, 6);
  assert.equal(history.total, 11);
  const first2018 = history.years[1].weeks[0];
  assert.equal(first2018.startsOn, "2017-12-31");
  assert.equal(first2018.days[0].inYear, false);
  assert.equal(first2018.days[0].commits, null);
  assert.equal(first2018.commits, 6);
  assert.equal(first2018.knownDays, 3);
  assert.equal(first2018.cumulative, 6);
});

test("leap day stays in the correct Sunday-start column and year total", () => {
  const year = createCommitHistory(fixture("2020-01-01", "2020-12-31", () => 1)).years[0];
  assert.equal(year.recordedDays, 366);
  assert.equal(year.total, 366);
  assert.equal(year.completeYear, true);
  const leapDay = year.cells.find((day) => day.date === "2020-02-29");
  assert.equal(leapDay.row, 6);
  assert.equal(year.weeks[leapDay.column].startsOn, "2020-02-23");
  assert.equal(year.weeks[leapDay.column].commits, 7);
});

test("a rare 54-column calendar is retained without clipping its last days", () => {
  const year = createCommitHistory(fixture("2028-01-01", "2028-12-31", () => 1)).years[0];
  assert.equal(year.columnCount, 54);
  assert.equal(year.total, 366);
  assert.equal(year.cells.find((day) => day.date === "2028-12-31").commits, 1);
});

test("partial current week reports only known dates and never forecasts cumulative values", () => {
  const year = createCommitHistory(fixture("2026-09-27", "2026-09-28", (date) => (date.endsWith("27") ? 401 : 569))).years[0];
  const week = year.weeks.find((row) => row.startsOn === "2026-09-27");
  assert.equal(week.commits, 970);
  assert.equal(week.knownDays, 2);
  assert.equal(week.partial, true);
  assert.equal(week.coveredThrough, "2026-09-28");
  assert.equal(week.days[2].commits, null);
  assert.equal(commitViewValue(week, "cumulative"), 970);
  assert.equal(
    commitViewValue(
      year.weeks.find((row) => row.startsOn === "2026-10-04"),
      "cumulative"
    ),
    null
  );
});

test("independent intern calendar values never enter the personal history metric", () => {
  const source = fixture("2026-09-01", "2026-09-03", () => 2);
  source.sources.push({ id: "intern" });
  source.points.forEach((point) => (point.intern = { commits: 10000 }));
  assert.equal(createCommitHistory(source).total, 6);
});

test("duplicate dates and invalid values fail rather than distorting counts", () => {
  const source = fixture("2026-09-01", "2026-09-01", () => 2);
  for (const value of [-1, 0.2, null, NaN, Infinity]) {
    const invalid = structuredClone(source);
    invalid.points[0].personal.commits = value;
    assert.throws(() => createCommitHistory(invalid));
  }
  source.points.push(structuredClone(source.points[0]));
  assert.throws(() => createCommitHistory(source));
});

test("freshness uses the source completion calendar across Pacific midnight", () => {
  const history = createCommitHistory(fixture("2026-09-28", "2026-09-28"));
  const before = coverageFreshness(history, new Date("2026-10-05T06:59:59Z"));
  const after = coverageFreshness(history, new Date("2026-10-05T07:00:00Z"));
  assert.equal(before.today, "2026-10-04");
  assert.equal(before.daysBehind, 6);
  assert.equal(after.today, "2026-10-05");
  assert.equal(after.daysBehind, 7);
  assert.equal(after.stale, true);
});

test("canonical Sunday weeks reconcile the actual source independently of split display years", () => {
  const source = JSON.parse(fs.readFileSync(new URL("../_data/code_activity.json", import.meta.url), "utf8"));
  const history = createCommitHistory(source);
  const points = personalPoints(source),
    lastWeek = points.filter((point) => point.date >= sunday(points.at(-1).date));
  assert.equal(history.canonicalWeeks.length, new Set(points.map((point) => sunday(point.date))).size);
  assert.equal(
    history.canonicalWeeks.reduce((total, week) => total + week.commits, 0),
    sourceTotal(source)
  );
  assert.equal(history.canonicalWeeks.at(-1).startsOn, sunday(points.at(-1).date));
  assert.equal(history.canonicalWeeks.at(-1).commits, sourceTotal(source, lastWeek[0].date));
  assert.equal(history.canonicalWeeks.at(-1).knownDays, lastWeek.length);
  assert.equal(history.canonicalWeeks.at(-1).partial, lastWeek.length < 7);
});

test("one cross-year canonical week reconciles both display segments without double counting", () => {
  const history = createCommitHistory(fixture("2017-12-31", "2018-01-03", (date) => (date === "2017-12-31" ? 5 : 2)));
  assert.equal(history.canonicalWeeks.length, 1);
  assert.equal(history.canonicalWeeks[0].commits, 11);
  const segments = history.years.flatMap((year) => year.weeks.filter((week) => week.startsOn === "2017-12-31"));
  assert.deepEqual(
    segments.map((week) => week.commits),
    [5, 6]
  );
  assert.equal(
    segments.reduce((sum, week) => sum + week.commits, 0),
    history.canonicalWeeks[0].commits
  );
});

test("latest-year carry-in plus within-year accumulation reconciles the exact lifetime metric", () => {
  const source = JSON.parse(fs.readFileSync(new URL("../_data/code_activity.json", import.meta.url), "utf8"));
  const history = createCommitHistory(source);
  const year = history.years.at(-1);
  assert.equal(year.carryIn, sourceTotal(source, "", `${year.year - 1}-12-31`));
  assert.equal(year.total, sourceTotal(source, `${year.year}-01-01`));
  assert.equal(year.carryIn + year.weeks.filter((week) => week.recorded).at(-1).cumulative, sourceTotal(source));
});

test("zero, precoverage, unverified, future and outside-year slots stay distinct", () => {
  const history = createCommitHistory(fixture("2017-08-31", "2017-09-02", (date) => (date.endsWith("02") ? 3 : 0)));
  const day = (date) => history.years[0].cells.find((row) => row.date === date);
  assert.equal(commitDateEvidence(day("2017-08-30"), history, "2017-09-04"), "precoverage");
  assert.equal(commitDateEvidence(day("2017-08-31"), history, "2017-09-04"), "zero");
  assert.equal(commitDateEvidence(day("2017-09-02"), history, "2017-09-04"), "recorded");
  assert.equal(commitDateEvidence(day("2017-09-03"), history, "2017-09-04"), "unverified");
  assert.equal(commitDateEvidence(day("2017-09-05"), history, "2017-09-04"), "future");
  assert.equal(commitDateEvidence(day("2018-01-01"), history, "2017-09-04"), "outside");
});

test("the full continuous range conserves dates, weeks and every lifetime checkpoint", () => {
  const source = JSON.parse(fs.readFileSync(new URL("../_data/code_activity.json", import.meta.url), "utf8"));
  const history = createCommitHistory(source),
    points = personalPoints(source),
    lastYear = Number(points.at(-1).date.slice(0, 4)),
    range = createCommitRange(history, 2017, lastYear);
  assert.equal(range.days.length, (Date.parse(`${lastYear + 1}-01-01`) - Date.parse("2017-01-01")) / DAY_MS);
  assert.equal(range.recordedDays, points.length);
  assert.equal(range.total, sourceTotal(source));
  assert.equal(range.carryIn, 0);
  assert.equal(range.lifetime, sourceTotal(source));
  assert.equal(range.coveredFrom, "2017-08-31");
  assert.equal(range.coveredThrough, points.at(-1).date);
  assert.equal(new Set(range.days.map((day) => day.date)).size, range.days.length);
  assert.equal(range.weeks.filter((week) => week.recorded).length, new Set(points.map((point) => sunday(point.date))).size);
  assert.equal(
    range.weeks.reduce((sum, week) => sum + (week.commits ?? 0), 0),
    range.total
  );
  const lookup = new Map(range.days.map((day) => [day.date, day]));
  for (let year = 2017; year < lastYear; year++) {
    const date = `${year}-12-31`;
    assert.equal(lookup.get(date).lifetime, sourceTotal(source, "", date));
  }
  assert.equal(lookup.get(points.at(-1).date).lifetime, sourceTotal(source));
  if (lookup.has(followingDate(points.at(-1).date))) assert.equal(lookup.get(followingDate(points.at(-1).date)).lifetime, null);
});

test("selected ranges distinguish range additions from earlier carry and lifetime totals", () => {
  const source = JSON.parse(fs.readFileSync(new URL("../_data/code_activity.json", import.meta.url), "utf8"));
  const history = createCommitHistory(source);
  for (const [start, end] of [
    [2026, 2026],
    [2024, 2025],
    [2024, 2026],
  ]) {
    const total = sourceTotal(source, `${start}-01-01`, `${end}-12-31`),
      carry = sourceTotal(source, "", `${start - 1}-12-31`),
      lifetime = sourceTotal(source, "", `${end}-12-31`);
    const range = createCommitRange(history, start, end);
    assert.equal(range.total, total);
    assert.equal(range.carryIn, carry);
    assert.equal(range.lifetime, lifetime);
    assert.equal(range.days.findLast((day) => day.recorded).growth, total);
    assert.equal(range.days.findLast((day) => day.recorded).lifetime, lifetime);
    assert.equal(
      range.weeks.reduce((sum, week) => sum + (week.commits ?? 0), 0),
      total
    );
  }
});

test("one range week spans a year boundary exactly once and clips only its outside dates", () => {
  const history = createCommitHistory(fixture("2017-12-31", "2018-01-03", (date) => (date === "2017-12-31" ? 5 : 2)));
  const full = createCommitRange(history, 2017, 2018);
  const joint = full.weeks.find((week) => week.startsOn === "2017-12-31");
  assert.equal(joint.commits, 11);
  assert.equal(joint.knownDays, 4);
  assert.equal(full.weeks.filter((week) => week.startsOn === joint.startsOn).length, 1);
  const clipped = createCommitRange(history, 2018, 2018);
  assert.equal(clipped.weeks[0].commits, 6);
  assert.equal(clipped.weeks[0].rangeDays, 6);
  assert.equal(clipped.weeks[0].days[0].inRange, false);
  assert.equal(clipped.weeks[0].days[0].commits, null);
  assert.equal(clipped.total, 6);
  assert.equal(clipped.carryIn, 5);
  assert.equal(clipped.lifetime, 11);
});

test("continuous range days retain leap dates, verified zero and missing or future evidence", () => {
  const source = fixture("2020-02-28", "2021-01-02", () => 1);
  source.points = source.points.filter((point) => point.date !== "2020-03-01");
  source.points[0].personal.commits = 0;
  const history = createCommitHistory(source),
    range = createCommitRange(history, 2020, 2021);
  const lookup = (date) => range.days.find((day) => day.date === date);
  assert.equal(lookup("2020-02-29").commits, 1);
  assert.equal(commitDateEvidence(lookup("2020-02-27"), history, "2021-01-04"), "precoverage");
  assert.equal(commitDateEvidence(lookup("2020-02-28"), history, "2021-01-04"), "zero");
  assert.equal(commitDateEvidence(lookup("2020-03-01"), history, "2021-01-04"), "unverified");
  assert.equal(lookup("2020-03-01").growth, null);
  assert.equal(commitDateEvidence(lookup("2021-01-03"), history, "2021-01-04"), "unverified");
  assert.equal(commitDateEvidence(lookup("2021-01-05"), history, "2021-01-04"), "future");
  assert.equal(lookup("2021-01-05").lifetime, null);
});

test("a range's last partial week stops at the exact verified source date", () => {
  const source = JSON.parse(fs.readFileSync(new URL("../_data/code_activity.json", import.meta.url), "utf8"));
  const history = createCommitHistory(source);
  const range = createCommitRange(history, 2024, history.years.at(-1).year);
  const last = range.weeks.findLast((week) => week.recorded);
  const points = personalPoints(source),
    cutoff = points.at(-1).date,
    lastWeek = points.filter((point) => point.date >= sunday(cutoff));
  assert.equal(last.startsOn, sunday(cutoff));
  assert.equal(last.commits, sourceTotal(source, lastWeek[0].date));
  assert.equal(last.knownDays, lastWeek.length);
  assert.equal(last.partial, lastWeek.length < 7);
  assert.equal(last.coveredThrough, cutoff);
  assert.equal(last.lifetime, sourceTotal(source));
  if (lastWeek.length < 7) assert.equal(last.days[lastWeek.length].lifetime, null);
  // The Sunday containing the cutoff can already be the year's final week.
  const closing = range.weeks.at(-1);
  assert.equal(closing.lifetime, closing.startsOn <= cutoff ? sourceTotal(source) : null);
  for (const day of closing.days) {
    if (day.date > cutoff) assert.equal(day.lifetime, null);
  }
});

test("the final Sunday starts a new verified week without filling in later days", () => {
  for (const [end, count] of [
    ["2026-12-26", null],
    ["2026-12-27", 625],
    ["2026-12-31", 629],
  ]) {
    const source = fixture("2026-12-25", end, (date) => (date === "2026-12-27" ? 625 : 1));
    const closing = createCommitRange(createCommitHistory(source), 2026, 2026).weeks.at(-1);
    assert.equal(closing.commits, count);
    assert.equal(closing.lifetime, count === null ? null : count + 2);
    assert.equal(closing.days.at(-1).commits, null);
  }
});

test("range bounds must be ordered whole years within the verified history", () => {
  const history = createCommitHistory(fixture("2017-08-31", "2026-09-28"));
  for (const [start, end] of [
    [2016, 2026],
    [2017, 2027],
    [2026, 2017],
    [2017.5, 2026],
    ["2017", 2026],
    [2017, NaN],
  ]) {
    assert.throws(() => createCommitRange(history, start, end), RangeError);
  }
});

const calendar = JSON.parse(fs.readFileSync(new URL("../_data/github_contributions.json", import.meta.url), "utf8"));

test("the profile calendar preserves each day, including the latest partial day, with one GitHub total", () => {
  const history = createContributionHistory(calendar);
  assert.equal(history.completeThrough, calendar.through);
  assert.equal(history.completionTimezone, "UTC");
  assert.equal(
    history.total,
    calendar.daily.reduce((a, b) => a + b, 0)
  );
  assert.deepEqual(
    history.years.map(({ year, total }) => ({ year, contributions: total })),
    calendar.yearly
  );
  const days = history.years.flatMap((year) => year.cells.filter((day) => day.recorded));
  assert.deepEqual(
    days.map((day) => day.commits),
    calendar.daily
  );
  assert.equal(days.at(-1).date, calendar.through);
  for (const year of history.years) {
    assert.equal(
      year.weeks.reduce((n, w) => n + (w.commits ?? 0), 0),
      year.total
    );
    const range = createCommitRange(history, year.year, year.year);
    assert.equal(range.days.filter((day) => day.recorded).at(-1).growth, year.total);
  }
});

test("every malformed or mismatched calendar is rejected before drawing", () => {
  const [first, ...rest] = calendar.daily;
  for (const invalid of [null, true, -1, 1.5, "1", first + 1, Number.MAX_SAFE_INTEGER + 1]) {
    assert.throws(() => createContributionHistory({ ...calendar, daily: [invalid, ...rest] }));
  }
  for (const changes of [
    { extra: 0 },
    { starts_on: "2018-01-01" },
    { through: "2024-02-31" },
    { daily: rest },
    { yearly: calendar.yearly.slice(1) },
    { yearly: [...calendar.yearly].reverse() },
  ]) {
    assert.throws(() => createContributionHistory({ ...calendar, ...changes }));
  }
  assert.throws(() => createContributionHistory(calendar, new Date("2017-01-01")));
});
