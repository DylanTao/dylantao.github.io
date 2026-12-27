# In the shallows

![First and second frames compare the Surface button. The next two show the return to air.](dive.webp)

I stopped just off the sand. With my finger up, the word Surface was still dark on dark green. Touch had left the button in its hover state. The label now sits on a pale backing through both states, with a 44 px target.

The [touch replay](touch.cjs) opens the actual house in a 390 × 884 Chromium viewport with reduced motion. It starts the walk at (−6, −22) with a lab placement, holds W until Dive appears and taps the two controls. At 1 pm the camera settled 58.5 cm below the local surface. It came back 46 cm above it. The button contrast and the input path were checked on this computer, with touch emulation. A phone in the hand remains a separate check.

Run `node artwork/concepts/coastal-home/2026-12-26-shallows/touch.cjs current` from the root with the preview on port 8080. The probe reads local scene modules. The before option replaces only the two walk modules with their earlier versions. The first picture above predates the sand change as well.

## What keeps moving

A swimmer holding depth no longer keeps the input loop busy. The moving surface still changes where the eyes are. A repeated query at the same point in one step shares one water column. In a 100 ms vertical move that took 24 queries, one was enough. A horizontal slide samples its new position. The next wave time always gets a fresh sample.

The old floor sampled 16 mm square cells. The two views of the bed now share continuous bands of sand and coarser patches. A small set of grains rises with a disturbance and settles at different speeds. The calculation uses the diameter term in [Ferguson and Church’s settling equation](https://geoweb.uwyo.edu/geol5330/FergusonChurch_GrainSettling_JSR04.pdf#page=2) with 0.13–0.44 mm grains. The disturbance is an approximation near the camera. It cannot predict currents or sediment transport along the coast.

For the next pass I would check the boundary between bare sand and rock against the [San Diego kelp survey](https://www.sandiego.gov/sites/default/files/2020_rnksc_finalreport.pdf#page=30) and check species and habitat against [Hastings et al.’s La Jolla fish inventory](https://cmbc.ucsd.edu/wp-content/uploads/sites/399/2015/07/Hastings-et-al-2014-Fishes-of-La-Jolla-MPAs-.pdf#page=1). The fish and kelp models in these views are the existing ones.
