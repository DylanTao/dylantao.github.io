# Light at nineteen stops

![The study at the same time. Sky fill at 1.0 on the left, the current 1.7 on the right.](study.webp)

At 2:15 pm the white desk lamp pools light on the near corner. I wanted to know how much of the light at the other end came from the sky. I held the sun and camera in place and changed the sky and ground fill multiplier from its existing 1.7 to 1.0 for one comparison.

| Region in the 1440 × 1000 frame  | Fill 1.0 | Fill 1.7 |
| -------------------------------- | -------: | -------: |
| Shelves, (690, 95) to (900, 390) |  0.03264 |  0.03565 |
| Desk, (670, 580) to (730, 601)   |  0.13798 |  0.14984 |

These values are means of relative luminance from the saved pixels after decoding sRGB. The broad fill reaches both patches. The comparison cannot establish the amount of direct reflected sunlight at the desk. Only the lounge has that additional term. I kept the existing multiplier. The next change should follow the opening into each room and be checked against the stair and the view out.

![Nineteen views of rooms, garden and coast in the same winter light](stops.webp)

## Replay

With Docker serving the site, run this at the repository root. The [route](route.json) names each stop. The captures use the checkout’s scene modules, a fixed December 10 clock and reduced motion.

```powershell
node bin/lab_scene.cjs .jekyll-cache/visual-qa/winter-sun/current --clock=2026-12-10T14:15:00-08:00 --w=1440 --h=1000 --reduced --live --live-paths=assets/js/home-scene --base=http://127.0.0.1:8080/ --actions=@artwork/concepts/coastal-home/2026-12-26-winter-sun/route.json
```

The paired run uses the same command with a different output prefix and a lab patch replacing `export const AMBIENT_FILL = 1.7;` with `export const AMBIENT_FILL = 1.0;` in atmosphere.mjs. No room geometry changed.
