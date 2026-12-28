# One number from the GitHub calendar

December 28, 2026 · PC · local follow-up to `802deaac5`

## What did a reader have to sort out?

![The previous view with two headlines, three date controls and a comparison table](before.webp)

It asked a reader to reconcile two different ways to count work. On a phone, the comparison table pushed the calendar below the first screen. Sirui wanted the number on GitHub.

## What stayed?

![One GitHub contribution count above the calendar](year.webp)

![The same year selector, chart and source on a phone](phone.webp)

The page opens on the latest profile year. One selector sets the year or adds all years. A single plot switches between days, weeks and the running total. The snapshot date gives way to an exact value on inspection. The GitHub link opens the selected year. The complete daily table remains available under **About the data**.

## Which number is it?

The website imports the public contribution calendar that feeds the GitHub profile. It checks every day's place and sums each year independently. For this checkpoint the public profile and the GitHub API agreed on all ten annual totals. The daily labels follow the public calendar, since the API can place a contribution on a different date. The snapshot includes activity already credited on December 28. A later visit to GitHub can show more. The existing daily refresh continues to supply the next snapshot.

The separate repository archive stays out of the page, including its embedded JSON. If the public calendar fails validation, the page keeps the profile link. The original comparison and September illustration remain in the design record.

## Reproduction

Use the Build Rhythm Playwright suite, the daily import and privacy tests, and the scoped route checks. Check an empty year, leap day, the current partial day, an interrupted change of year, a phone tap and the keyboard route from the running total to a day. The PC study folder `site-takeover-worktrees/tools/out/2026-12-28-one-contribution-count` holds the original captures, source checks and logs. Phone views are browser emulations.

## A returning reader

![The earlier calendar module left a returning reader with an unavailable message](cached.webp)

![The same browser scenario loads one calendar and the new total](returning.webp)

The first open tab still held the commit calendar in its cache. Replaying that combination of files reproduced the fallback after `3d0f64b01`. The chart and its layout now load the same version of the calendar. The original tab showed the 2026 total again on a normal reload. The replay and its request log stay in `site-takeover-worktrees/tools/out/2026-12-28-returning-calendar`.
