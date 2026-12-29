# The study at five

Choose Graphite noir on the DesignWeaver page. Nudge the sun to five and follow the orange back home. Open the study. The person at the desk is reading. In Photoreal, at the same hour on the same Tuesday, the guide is closed and the hands are on the keyboard.

![Above, typing at five in Photoreal, reading at five in Graphite, then two shorter visits to the guide in Cosmic cel and Field notes. Below, Brushwork, Thermal print and Silkscreen, followed by a return to typing at half past five in Graphite.](study.webp)

The person stays in the chair through a change of drawing. Five bodies already fit this desk. Changing who sits there mid-gesture would have made it hard to see the difference in what they were doing. Each drawing has its own reading breaks, including the stretch after midnight. Lunch, sleep and the training calendar keep their places.

## A small change on the page

Duh used to start by turning into an apple every time. These are the first turns on the paper page, taken about a second into the new shape.

![An apple, a spark, a leaf, a pencil point, a peach, an ember and a square on seven evening backgrounds.](actual.png)

![Duh's shapes drawn against day and night backgrounds.](silhouettes.png)

Each shape returns to the dot. Switching drawings while a shape is held releases it immediately. A change of paper colour alone leaves the movement intact. The longer performances follow the hour in La Jolla. With a New York browser and a clock fixed at 1:30 pm Pacific, the 11:45 pm preview brought out the evening ballet after 72 seconds of quiet.

## Listening

I listened to six seconds from each recording through the site's player in Chromium. Pause came at 2.4 seconds and Play at 3.04. Every sample from 2.64 to 3.04 was silent. The guitar in Field notes came back most quietly. The longer bowed notes in Brushwork and Photoreal made the join easy to hear without a click. I kept the mix. The recordings here were captured before the master output. A phone speaker still needs a listen.

## Repeat the visit

From the repository root, with the local site on port 8080, run the following in PowerShell. The browser captures and sound files stay in the visual cache.

```powershell
$study = "artwork/concepts/looks/2026-12-29-beat"
$env:OUT = ".jekyll-cache/visual-qa/day-1229"
node "$study/tour.cjs" views 1280 390 768 1440
node "$study/idle.cjs"
node "$study/shape.cjs" silhouettes
node "$study/observe.cjs"
node "$study/listen.cjs"
```

All 28 visits kept the style and the chosen time on the way home. I paused motion in the larger views and used the system preference at 390 pixels. Each visit opened in silence, loaded the lighting cache and played the matching recording on request. The Graphite captures stayed grey with the music panel open. At 1280 pixels I also turned and zoomed the view, switched drawings without changing the sitter and confirmed an explicit reading request takes precedence. The [recovery checks](../../../../test/visual/desk-scene.spec.js) interrupted a drawing on first load and during a change. The fallback went back to typing until the drawing arrived.
