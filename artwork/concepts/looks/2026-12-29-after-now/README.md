# After pressing Now

At 6:22 pm the sun was low and the page was light. A minute later the dial said evening. The page still carried the afternoon colours, even on a fresh visit to the tab.

I could reproduce it by picking Noon in the menu and then choosing Now. Now saved the hour as if it were a preference. At the next boundary the page looked up that old hour again.

![Morning and noon across the top. Afternoon and evening below. The same map follows the clock with the control set to Now.](day.webp)

## Following the clock

Now clears the stored hour. A delayed keyboard action can no longer reinstate it. The page follows the clock even in a tab carrying the old automatic setting. Choosing a time by hand still holds it for the session.

The four views above use Chromium at 1440 by 1000 in the Los Angeles time zone. I used October 19 for the check because the boundary falls between 6:22 and 6:23 pm. The clock was fixed, and bringing the page back into view triggered the check. The evening view changed from light to dark. Reload kept evening, and the next morning and noon followed the clock. None of the four views overflowed.

Run [the capture](check.cjs) against the local preview. The optional `before` argument checks that the earlier script stays light at dusk.

```powershell
$env:OUT = Join-Path $env:TEMP "after-now"
$env:NODE_PATH = (Resolve-Path node_modules).Path
node artwork/concepts/looks/2026-12-29-after-now/check.cjs
```
