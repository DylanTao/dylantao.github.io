# The four glass leaves

December 27, 2026 · [W19](../../../../docs/todo.md#w19-the-folded-eave-and-the-tea-nook-as-painted-december-11) · local main, after `09bd27d43`

On December 11 Sirui said the pavilion in [the painting](../2026-11-21/folded-eave-and-tea-garden.png) was “a lot cooler”. What I missed at the entrance was the point where the sky stops. In the first frame the rim is visible, but I can barely see the glass above my head.

![From the same spot at the entrance, the original glass, the ribbed glass, the light at five and the approaching sunset.](light.webp)

I kept the shallow pitch of the built canopy. The [55 mm lift](../2026-12-27-paper-light/README.md) stays in the model study. A bronze seam follows the length of each leaf and the finer lines fan out from one edge to the other. The glass scatters more light at the rim. The stairs, collector and rain chains stay in place.

## From the steps

![The phone view before the change, the seven looks, then the return to Photoreal and the last of the sun.](portrait.webp)

The strongest difference is in Photoreal. Silkscreen breaks the fan into patches of ink. Brushwork loses the smallest lines. Afterglow still treats the glass as a surface in the heat view.

I checked the entrance at 1280 × 800 and 390 × 840, at one device pixel per CSS pixel. The lens opens from 70° to 80° in portrait. Each Chromium visit went through all seven looks, returned to Photoreal and continued to sunset. This was desktop emulation. A physical phone could give different timings and line weights.

## What it cost

I compared clear glass and the material trial on the same 408 triangles. The first version dotted the finer lines as I approached. The [finish](../../../../assets/js/home-scene/glazing.mjs) now averages the amount of metal covering a pixel, then fades the narrowest lines to an even tint.

I alternated the two finishes in ten runs of the same camera motion at 1280 × 800 on the 3080 Ti. Each run had nine warmup steps and 40 measured steps. Both median frame intervals were 47 ms, still slow for a walk. The 175 available GPU queries per finish gave median times of 0.128 ms for clear glass and 0.125 ms for the trial. They cover the first canopy draw in a frame. I would treat those times as a tie.

The new program runs only on the glass above the entrance. Its 952 pairs of texture coordinates take 7,616 bytes in memory. The transfer estimate rose by 1,556 bytes to 4,187,765 bytes, leaving 6,539 below the 4 MiB ceiling. The [entrance test](../../../../test/coastal-entrance-light.test.mjs) checks the delivered positions, normals, indices, bounding box, walking boundary, clear-glass fallback and material disposal. The full frames, timing samples and capture scripts stay in `C:/dev/site-takeover-worktrees/tools/out/2026-12-27-paper-light/` on the PC.
