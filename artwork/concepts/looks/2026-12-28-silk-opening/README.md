# A third line for a second

## Where did the extra line come from?

The first [opening comparisons](../2026-12-27-opening/README.md) kept the desk switch in place at 1440 px. A cold Silkscreen visit still moved the title. At 991 px the links below it also jumped a full line.

## The first screen at 991 px

| Earlier fallback                                         | Adjusted fallback                                        | Display face loaded                                               |
| -------------------------------------------------------- | -------------------------------------------------------- | ----------------------------------------------------------------- |
| ![Three lines of title push the links down](before.webp) | ![Two lines of title with the fallback face](after.webp) | ![The same title and links in Big Shoulders Display](loaded.webp) |

![Buttons moved vertically by up to sixty pixels before and zero after across thirteen widths](positions.webp)

## Decision · December 28

At 44 px, both fonts would set the unbroken title within a pixel of 652 px. The zero differed. A width of 22ch gave the display face 361 px and the substitute only 342. Keep the width of the finished title in em, fit the short labels separately and hold space for the second card where it wraps. Keep the heading at the top while the narrower layout waits for its cards. No extra font requests.

[Positions in CSS pixels](positions.csv) compare Windows Chromium with and without the display file. The finished boxes matched to the measured tenth of a pixel across 13 widths, with no horizontal overflow. Before the change the Contact button could move sideways by 60 px. The new movement was under a pixel.

A separate cold visit used 10 Mbit/s, 40 ms latency and fourfold CPU slowdown. At 991, 992 and 1440 px, whole-page shift went from 0.0662, 0.0231 and 0.0134 to 0.0003, 0.0005 and 0.0004. At 390 it went from zero to 0.0007. These are individual loads and small differences can depend on how the page arrives. The font substitution depends on local Bahnschrift. Other systems keep the existing fallback stack.

## Reproduction

Local main following `3ed1a678a`. The rendered crops, CSS trials, cold loads and measurements are in `C:/dev/site-takeover-worktrees/tools/out/2026-12-28-silk-opening/`. The blocked-file comparison used reduced motion. The cold visits let the font load normally.
