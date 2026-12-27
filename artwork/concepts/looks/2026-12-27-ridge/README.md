# The ridge at dusk

## What went missing

On December 7 Sirui asked us to “push each distinctive art style to its edge”. Two very different drawings of the coast had exactly the same peach patch at the upper right. Where did the hillside go?

## From the water

These pairs use the same camera, 100 metres out, at 5:46 pm on October 16. In Brushwork, follow the trees to the right and then look up.

![Brushwork before, with a plain sky and a gold wedge above the right slope](brush-before.webp)

![Brushwork after, with scrub on the slope and broad strokes above the trees](brush-after.webp)

In Cosmic cel, look for the pale tree just left of the wedge. In the second drawing it sits in the same shade as its neighbours.

![Cosmic cel before, with a bright crown to the right of the house](cel-before.webp)

![Cosmic cel after, with dots in the pink sky and a line of blue trees](cel-after.webp)

![At 31 metres the printed shadow gives way to fine outlines around the windows and railings](near.webp)

## The decision

The sky is a sphere. Its own shader sends it to the far plane. The pass that records the shape and colour of each surface drew the sphere at its actual radius, in front of the last stretch of land. That also left Brushwork with no empty sky to paint.

The first trial left the sphere out everywhere. Silkscreen lost its blue band and the thermal view lost contrast. Only Brushwork and Cosmic cel now leave it out of the view that records the surfaces. Haze over distant trees also fooled the light meter. On open ground the response to a lamp fades between 160 and 300 metres, while the sun and moon still light the trees.

My reading is that the smaller dots leave the house easier to find. The dots join into lines in deep shade. The water takes less ink, and the outlines go on last. The pattern uses the colour and surface information already in the pass.

## Where to look

Local `main`, December 27, 2026. The comparison starts at `74291ec15`. The original camera is `b2` in `tools/out/share-cards/work/r4/report.json`. The captures, intermediate masks, shader trials and comparison scripts are under `C:/dev/site-takeover-worktrees/tools/out/2026-12-27-ridge/` on the PC.
