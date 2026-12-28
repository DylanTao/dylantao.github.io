# Do the years add up?

Sirui compared the total on Build rhythm with his GitHub profile. One spanned every year. The other showed the current year. Even over exactly the same dates the totals differed.

## What the reader can check

![The full commit history with the date range in the small line below the total](before.webp)

![The new view with one year selected, two totals over the same dates and the other years at right](year.webp)

![The same selection on a phone, with the year list before the chart](phone.webp)

## The decision

Keep the original commit series and the independent day and week chart. A second number reports the public GitHub calendar. Each column sums vertically. Adding across a row would count much of the same activity twice.

The annual buttons set both ends of the range. All years restores the full sum. On a narrow screen the year list comes before the line so the most recent row is visible without passing a chart. The year in the lower panel can still change independently.

## The data

The existing refresh reads the [daily commit snapshot](https://github.com/DylanTao/DylanTao/blob/main/docs/github-activity.json) and the [contribution calendar](https://github.com/DylanTao/DylanTao/blob/main/docs/github-contributions.json). It checks that all calendar dates are present, in order, and add up to GitHub’s yearly totals. The comparison then uses only dates covered by the completed commit record. The public addition contains two date labels and a number per year. It contains no repository list or split by visibility.

For January 1 through December 27, 2026, the page gives 88,842 recorded commits and 83,818 GitHub contributions. GitHub’s calendar API for those dates agreed with the second count. The live profile can move during the day. The chart waits for completed dates. The comparison disappears if its dates and the chart’s dates disagree.

## Check again

Run `python bin/import_code_activity.py --personal-repo PATH --repo-root . --check` against the public profile checkout. The importer, privacy and story tests cover the two snapshots and the date boundaries. The calendar and geometry tests check a cutoff that falls in the final week. Use `test/visual/build-rhythm-story.spec.js` with the portfolio preview for keyboard, touch, range changes and a mismatched calendar. The phone views here use Chromium emulation. The captures and checks stay in the local study folder `site-takeover-worktrees/tools/out/2026-12-28-github-by-year`.
