# A change of lettering

December 26, 2026 · L7, H6 and Y13

## Reading through a change of style

The original Graphite noir page had a pencil drawing beside a Georgia title. The revised title is lettered in Cabin Sketch. Its big letters hold a little crosshatching. The small hand beside them is Architects Daughter. Its 1 looks like an I, so dates and counts keep Inter digits. In the phone guide Chromium counted 38 Graphite Sketch glyphs in the title, 26 Architects Daughter glyphs and seven Inter glyphs in the date line, and 122 Inter glyphs in the deck.

Each row puts the old and new home page on the left and the old and new guide on the right. Read down through Graphite noir, Cosmic cel, Brushwork and Thermal print, by day and at night.

![Four pairs of daylight and night comparisons of the home headline and the guide](lettering.webp)

| Look          | Selection from the December 8 specimens                                       | Added WOFF2 bytes on the home page |
| ------------- | ----------------------------------------------------------------------------- | ---------------------------------: |
| Graphite noir | Cabin Sketch, renamed Graphite Sketch in the subset, with Architects Daughter |                             56,148 |
| Cosmic cel    | Barlow Condensed ExtraBold Italic and Shantell Sans                           |                             41,384 |
| Brushwork     | Fraunces 600 with optical sizing                                              |                             27,708 |
| Thermal print | B612 Mono for readouts                                                        |                             18,464 |

The files came from the December 9 lettering study. The [six families](../../../../assets/fonts/) keep their original licence terms and source and output hashes. The default page makes the same requests. At 1440 and 390 pixels, in both themes, the home page made 134 and 132 local requests respectively and the guide made 111 in each case. None fetched a new face. The common finishes sheet and chooser together grew by 1,735 bytes at gzip level 6. The two paper walkthroughs loaded just their previous Inter faces in all four looks.

The first condensed title saved a line on the phone, pulling the home introduction up by 39 px. Narrowing the title measure put the introduction back. Changing the guide to Graphite noir and Brushwork previously added a line at 390 px. The old title took 105 px and the new one takes 70, matching Photoreal. Across sixteen changes of style, the largest measured sum of layout shifts fell from 0.02877 to 0.00112. This comparison excludes the initial load.

A cold visit was a separate problem. Holding the fonts back caught a 35 px jump on the tablet guide. A title in the stand-in face measured 570 px across, then grew to 600. I adjusted the stand-in and gave Cosmic cel a local italic while Inter is in flight. The ten delayed visits then held their measured title, deck, byline and action positions through the swap. One tablet CV visit had a connection error during the 144-visit sweep. A repeat with failed-request logging loaded cleanly. The sweep found no horizontal page overflow.

![Pencil outlines, offset ink, brush edges and instrument bezels in both themes](actions.png)

The keyboard check caught an outline cut off on both sides of the phone. The page now leaves eight pixels beyond its column for the outline. The label and hit area stay put. The pressed ink box sinks into its shadow. The instrument bezel cools over 1.8 seconds when motion is enabled.

## Listening to one sound

On the [sound lab](../../../../_pages/sound-lab.md) a quick Before and After during decoding used to start two records together. Both previews shared a download. They now share the download and only the current selection may start playing. The old preview fades out in 15 ms. The live lab started one record on both phone and desktop widths. The [regression test](../../../../test/site-sound-lab-switch.test.mjs) also checks retry after a failed fetch and releasing a held pour. The recordings and public player are unchanged. Sirui's listening pass remains open.

## Waiting for the house

The homepage now removes its Publications hint on losing connectivity, becoming hidden or leaving a suitable connection. A new idle turn can restore it. A past hover cannot start a download on return. Two simulated reconnects left the manifest at one transfer. Visibility and metering changes have [separate tests](../../../../test/coastal-idle.test.mjs).

The [paired visits](visits.json) used the same compiled home script on both sides with the hint guard disabled in the control. Chromium ran at 10 Mbit/s and 45 ms latency on a loopback server with its HTTP cache enabled. The two conditions alternated order. In ten pairs of clicks, the median homepage paint and contentful paint were 554 ms without hints and 540 ms with them. Median home load was 1,960 and 1,958 ms. All ten prepared navigations used the prefetched document. Publications loaded sooner in nine pairs, with medians of 690.5 and 632.5 ms.

In four separate pairs on the RTX 3080 Ti the prepared manifest took 1 ms at the median after the press, down from 124 ms. Each prepared visit transferred it once and the click read it with zero network bytes. The first shell request moved from 2,192 to 2,114 ms. Full room readiness moved from 19,822.5 to 20,004.5 ms. Only two of four openings were quicker. The saved request is real. An improvement in the wait for the room is still unproven.

## Repeating the checks

Run from the checkout root with the root site on port 8080. Use [measure.cjs](measure.cjs) with a stage name and one of `base`, `switch` or `wide`. [sheet.cjs](sheet.cjs) reads the saved stages `before`, `accepted`, `switch0`, `switch4` and `wide`. [delay.cjs](delay.cjs) holds the new font files behind a promise while measuring the words. [The loading probe](../../coastal-home/2026-12-25-idle/probe.cjs) accepts `IDLE_MATCHED=1` and pairs of arguments such as `link-base-1 link-hint-1 open-hint-1 open-base-1`. The raw visits and intermediate comparisons are in `tools/out/2026-12-26-controls` on the PC.
