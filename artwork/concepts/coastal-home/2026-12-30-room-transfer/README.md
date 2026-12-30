# A lighter first visit

![Looking across the gym toward the bench in late afternoon](gym.webp)

A first visit can land in any room. The transfer check includes the whole house, the largest opening figure and bedding, and the heaviest set of details needed on arrival. It was 3,523 bytes over the 4 MiB limit. The same check now gives **4,174,442 bytes** with **19,862 bytes to spare**. This is a level-six gzip budget with the existing compiler allowance. A particular visitor may fetch less.

## What the room files were carrying

Six reports from the construction of the garden, terrace, fire bench, bathroom and portals were repeated in eight rooms. The shell already carried the same strings. The [packer](../../../../bin/pack_coastal_room_reports.py) leaves distinct values in place. It restores the complete original GLB in memory and checks every byte before it will write a smaller file. The [receipt](rooms.json) records the key positions, hashes and **14,591 compressed bytes** saved. The upper library and lounge retain their separate contact records.

The Blender overlap checks measured 1,454,436 native and 1,398,841 delivered triangles across 1,078 meshes. The measurements, including every reviewed pair, matched the previous audit. The native and delivered visible coplanar areas remain 0.8556 and 1.406 square metres. The remaining overlaps are still part of the architecture review.

## A repeated patch of light

The first two numbers describe the distribution of distances across nearby rays. The other two describe this ray's distance and coverage. Repetition in one pair can occur without repetition in the other. Each pair gets its own list of earlier matches, with a 16-bit address for each copy. New values retain every bit of the two original floats. No change to the rays, geometry limit or colour precision was needed.

The JSON went from 307,210 bytes to 264,289 bytes. The final rebuild matched all 47,616 transport coefficients and all 32,768 moment values at revision `31ea589da3`. The decoder accepts older versions, rejects forward references and uses the expanded words directly on little-endian machines. The release check also compares the built lighting descriptor to the source so a matching pair left over from an old build fails.

In a 1200 × 760 Chromium capture at 4:43 pm in the gym, both runs restored the cache. The camera matched. One pixel differed by one step in red. This comparison used the same figure, time, quality and reduced motion, with the old and new room, cache and decoder files served on the same local page.

Run `node artwork/concepts/coastal-home/2026-12-30-room-transfer/decode.cjs REVISION` from the site root to compare the two cache files in desktop Chromium and WebKit. Use REVISION for the commit that introduced this cache. The test alternates batches of eight decodes, discards four warmup pairs and reports the median of the next twenty. At `4576265c6d` the median fell from 2.24 to 1.52 ms in Chromium and from 1.50 to 0.88 ms in WebKit. These are decoder timings on the desktop. A cold visit on a phone still needs its own measurement.
