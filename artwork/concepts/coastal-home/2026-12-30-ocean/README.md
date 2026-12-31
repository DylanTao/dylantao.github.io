# The ocean on WebGPU, unfinished

This trial shades the water in the same moving views as [the beach](../2026-12-30-beach/README.md). It stopped at noon on December 30, partway through the 1080p comparison. The two shader fixes it found are in the site. The site still draws everything with WebGL.

## What changed in the site's water

The ripples and the light on the seabed each read two noise fields. The second field used to add 41 to the coordinate and then look up its cell. Just below a cell boundary, single precision could round that sum into the next cell while the blend between cells still used the original position. The 41 now goes into the whole-number cell, so the cell and the blend come from the same input. This covers the surface, the view from below and the seabed caustics. `test/sea-optics.test.mjs` checks all three.

## Where the comparison stands

The counts come from the notes Codex left during the session. They were not measured again when this page was written. Both runs use WebGL's reflection, so they test only how WebGPU shades the water.

| Frame size  | Water samples | Colour samples above 1/1024         |
| ----------- | ------------: | ----------------------------------- |
| 1280 × 720  |       373,629 | 0                                   |
| 1920 × 1080 |       840,597 | 5, down to 2 after the caustics fix |

At the last two samples the renderers read neighbouring values from the seabed height map. Start there, and keep the tolerance.

- [Where the normals diverged](WAVES.md) follows the wave directions. They pass at both sizes.
- [A second camera on the water](mirror/README.md) also draws the reflection in WebGPU. That comparison fails, because the house, plants and animals are missing from the trial.
- [The capture transport](report.md) speeds up the test's own file transfer. Visitors never run it.

## Repeat

Begin with the [beach setup](../2026-12-30-beach/README.md#repeat). `native-ocean.cjs` takes the WebGL reference and `taps.cjs` adds its six diagnostic outputs. `host.cjs` runs the WebGPU side and `score.py` compares the two. [WAVES.md](WAVES.md#reproduction) has the commands for the wave directions. The commands for the full colour comparison were not written down before the session stopped.
